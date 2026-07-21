import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { basename, dirname } from 'path'
import { randomUUID } from 'crypto'
import type { AiConfig, AiModelEntry } from '../../shared/ai/types'

const DEFAULT_CONFIG: AiConfig = {
  activeModelId: null,
  models: []
}

export class AiConfigStore {
  constructor(private readonly path: string) {
    mkdirSync(dirname(this.path), { recursive: true })
  }

  load(): AiConfig {
    if (!existsSync(this.path)) return { ...DEFAULT_CONFIG, models: [] }
    try {
      const parsed = JSON.parse(readFileSync(this.path, 'utf-8')) as AiConfig
      return {
        activeModelId: parsed.activeModelId ?? null,
        models: Array.isArray(parsed.models) ? parsed.models : []
      }
    } catch {
      return { ...DEFAULT_CONFIG, models: [] }
    }
  }

  save(config: AiConfig): AiConfig {
    writeFileSync(this.path, JSON.stringify(config, null, 2), 'utf-8')
    return config
  }

  addModel(config: AiConfig, filePath: string, name?: string): AiConfig | { error: 'INVALID_MODEL' } {
    if (!filePath.toLowerCase().endsWith('.gguf') || !existsSync(filePath)) {
      return { error: 'INVALID_MODEL' }
    }
    const entry: AiModelEntry = {
      id: randomUUID(),
      name: name?.trim() || modelNameFromPath(filePath),
      path: filePath,
      addedAt: new Date().toISOString()
    }
    const next: AiConfig = {
      activeModelId: config.activeModelId ?? entry.id,
      models: [...config.models, entry]
    }
    return this.save(next)
  }

  removeModel(config: AiConfig, id: string): AiConfig {
    const models = config.models.filter((m) => m.id !== id)
    const activeModelId =
      config.activeModelId === id ? (models[0]?.id ?? null) : config.activeModelId
    return this.save({ activeModelId, models })
  }

  setActiveModel(config: AiConfig, id: string): AiConfig | { error: 'MODEL_NOT_FOUND' } {
    if (!config.models.some((m) => m.id === id)) {
      return { error: 'MODEL_NOT_FOUND' }
    }
    return this.save({ ...config, activeModelId: id })
  }

  getActiveModel(config: AiConfig): AiModelEntry | null {
    if (!config.activeModelId) return null
    const model = config.models.find((m) => m.id === config.activeModelId)
    if (!model) return null
    if (!existsSync(model.path)) return null
    return model
  }
}

export function modelNameFromPath(filePath: string): string {
  const base = basename(filePath)
  return base.replace(/\.gguf$/i, '')
}
