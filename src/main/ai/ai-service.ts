import { existsSync } from 'fs'
import type { BrowserWindow } from 'electron'
import { dialog } from 'electron'
import type {
  AiConfig,
  AiRewriteRequest,
  AiRewriteResult,
  AiRuntimeState,
  AiStatus
} from '../../shared/ai/types'
import { buildRewriteSystemPrompt, buildRewriteUserPrompt } from '../../shared/ai/prompt'
import { resolveGgufPathsFromDrop } from '../../shared/ai/resolve-model-path'
import { AiConfigStore } from './ai-config-store'

type LoadedRuntime = {
  modelId: string
  dispose: () => Promise<void>
  prompt: (
    userPrompt: string,
    onTextChunk?: (chunk: string) => void,
    signal?: AbortSignal
  ) => Promise<string>
}

export class AiService {
  private config: AiConfig
  private state: AiRuntimeState = 'unconfigured'
  private error: string | null = null
  private loaded: LoadedRuntime | null = null
  private activeAbort: AbortController | null = null

  constructor(private readonly store: AiConfigStore) {
    this.config = store.load()
    this.syncStateFromConfig()
  }

  getConfig(): AiConfig {
    return this.config
  }

  getStatus(): AiStatus {
    const active = this.store.getActiveModel(this.config)
    return {
      state: this.state,
      activeModelId: this.config.activeModelId,
      activeModelName: active?.name ?? null,
      loadedModelId: this.loaded?.modelId ?? null,
      error: this.error
    }
  }

  addModel(path: string, name?: string): AiConfig | { error: 'INVALID_MODEL' } {
    const result = this.store.addModel(this.config, path, name)
    if ('error' in result) return result
    this.config = result
    this.syncStateFromConfig()
    return this.config
  }

  addModelsFromDrop(
    paths: string[]
  ): AiConfig | { error: 'NOT_FOUND' | 'NO_GGUF' | 'INVALID_MODEL' } {
    const resolved = resolveGgufPathsFromDrop(paths)
    if ('error' in resolved) {
      return { error: resolved.error }
    }

    let added = 0
    for (const filePath of resolved) {
      if (this.config.models.some((m) => m.path === filePath)) continue
      const result = this.store.addModel(this.config, filePath)
      if ('error' in result) {
        if (added === 0) return { error: result.error }
        continue
      }
      this.config = result
      added++
    }

    if (added === 0) {
      return { error: 'INVALID_MODEL' }
    }

    this.syncStateFromConfig()
    return this.config
  }

  async removeModel(id: string): Promise<AiConfig> {
    if (this.loaded?.modelId === id) {
      await this.unload()
    }
    this.config = this.store.removeModel(this.config, id)
    this.syncStateFromConfig()
    return this.config
  }

  async setActiveModel(id: string): Promise<AiConfig | { error: 'MODEL_NOT_FOUND' }> {
    const result = this.store.setActiveModel(this.config, id)
    if ('error' in result) return result
    if (this.loaded && this.loaded.modelId !== id) {
      await this.unload()
    }
    this.config = result
    this.syncStateFromConfig()
    return this.config
  }

  async pickModelFile(window: BrowserWindow): Promise<string | null> {
    const result = await dialog.showOpenDialog(window, {
      title: 'Choose GGUF model',
      properties: ['openFile'],
      filters: [{ name: 'GGUF models', extensions: ['gguf'] }]
    })
    if (result.canceled || result.filePaths.length === 0) return null
    return result.filePaths[0] ?? null
  }

  async pickModelFolder(window: BrowserWindow): Promise<string | null> {
    const result = await dialog.showOpenDialog(window, {
      title: 'Choose folder containing GGUF models',
      properties: ['openDirectory']
    })
    if (result.canceled || result.filePaths.length === 0) return null
    return result.filePaths[0] ?? null
  }

  cancel(): void {
    this.activeAbort?.abort()
  }

  async unload(): Promise<void> {
    this.activeAbort?.abort()
    this.activeAbort = null
    if (this.loaded) {
      await this.loaded.dispose()
      this.loaded = null
    }
    this.error = null
    this.syncStateFromConfig()
  }

  async rewrite(
    request: AiRewriteRequest,
    onTextChunk?: (chunk: string) => void
  ): Promise<AiRewriteResult | { error: string }> {
    if (!request.selection.trim()) {
      return { error: 'EMPTY_SELECTION' }
    }

    const loadResult = await this.ensureLoaded()
    if ('error' in loadResult) {
      return loadResult
    }

    this.state = 'busy'
    this.error = null
    const controller = new AbortController()
    this.activeAbort = controller

    const userPrompt = buildRewriteUserPrompt({
      instruction: request.instruction,
      selection: request.selection,
      sceneTitle: request.sceneTitle,
      contextNotes: request.contextNotes
    })

    try {
      const text = await this.loaded!.prompt(userPrompt, onTextChunk, controller.signal)
      this.state = 'ready'
      return { requestId: request.requestId, text: text.trim() }
    } catch (err) {
      if (controller.signal.aborted) {
        this.state = this.loaded ? 'ready' : 'idle'
        return { error: 'CANCELLED' }
      }
      this.error = err instanceof Error ? err.message : 'Inference failed'
      this.state = 'error'
      return { error: 'INFERENCE_FAILED' }
    } finally {
      this.activeAbort = null
    }
  }

  private syncStateFromConfig(): void {
    const active = this.store.getActiveModel(this.config)
    if (!active) {
      if (!this.loaded) {
        this.state = 'unconfigured'
      }
      return
    }
    if (this.loaded?.modelId === active.id) {
      if (this.state !== 'busy' && this.state !== 'loading') {
        this.state = 'ready'
      }
      return
    }
    if (this.state !== 'loading' && this.state !== 'busy') {
      this.state = 'idle'
    }
  }

  private async ensureLoaded(): Promise<{ ok: true } | { error: string }> {
    const active = this.store.getActiveModel(this.config)
    if (!active) {
      return { error: 'NO_ACTIVE_MODEL' }
    }
    if (!existsSync(active.path)) {
      return { error: 'MODEL_NOT_FOUND' }
    }
    if (this.loaded?.modelId === active.id) {
      this.state = 'ready'
      return { ok: true }
    }

    await this.unload()
    this.state = 'loading'
    this.error = null

    try {
      this.loaded = await createRuntime(active.path, active.id)
      this.state = 'ready'
      return { ok: true }
    } catch (err) {
      this.error = err instanceof Error ? err.message : 'Failed to load model'
      this.state = 'error'
      this.loaded = null
      return { error: 'LOAD_FAILED' }
    }
  }
}

async function createRuntime(modelPath: string, modelId: string): Promise<LoadedRuntime> {
  const { getLlama, LlamaChatSession } = await import('node-llama-cpp')
  const llama = await getLlama()
  const model = await llama.loadModel({ modelPath })
  const context = await model.createContext({ contextSize: 4096 })
  const session = new LlamaChatSession({
    contextSequence: context.getSequence(),
    systemPrompt: buildRewriteSystemPrompt()
  })

  return {
    modelId,
    dispose: async () => {
      session.dispose({ disposeSequence: true })
      await context.dispose()
      await model.dispose()
    },
    prompt: async (userPrompt, onTextChunk, signal) =>
      session.prompt(userPrompt, {
        onTextChunk,
        signal,
        maxTokens: 1024
      })
  }
}
