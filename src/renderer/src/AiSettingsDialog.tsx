import { useCallback, useEffect, useState, type DragEvent } from 'react'
import type { AiConfig, AiModelEntry } from '@shared/ai/types'
import { AI_SUGGESTED_MODELS } from '@shared/ai/types'

const overlay = 'modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6'
const panel = 'max-h-[85vh] w-full max-w-xl overflow-auto rounded-xl border border-border bg-elevated shadow-xl'
const btn =
  'rounded-lg border border-border bg-hover px-3 py-1.5 text-[13px] text-text hover:border-accent'
const btnPrimary =
  'rounded-lg border border-accent bg-accent px-3 py-1.5 text-[13px] font-semibold text-on-accent'

function filesFromDataTransfer(dataTransfer: DataTransfer): File[] {
  const fromList = [...dataTransfer.files]
  if (fromList.length > 0) return fromList

  const fromItems: File[] = []
  for (const item of dataTransfer.items) {
    if (item.kind !== 'file') continue
    const file = item.getAsFile()
    if (file) fromItems.push(file)
  }
  return fromItems
}

function dropErrorMessage(error: string): string {
  switch (error) {
    case 'NO_GGUF':
      return 'No .gguf model found. Drop a model file or a folder containing .gguf files.'
    case 'NOT_FOUND':
      return 'Could not read the dropped item. Try Browse for folder instead.'
    case 'INVALID_MODEL':
      return 'That model is already added or could not be registered.'
    case 'DEMO_AI_LOCKED':
      return 'AI editing requires Full edition.'
    default:
      return 'Could not add the dropped model.'
  }
}

interface AiSettingsDialogProps {
  open: boolean
  onClose: () => void
}

export default function AiSettingsDialog({ open, onClose }: AiSettingsDialogProps) {
  const [config, setConfig] = useState<AiConfig | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [success, setSuccess] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const result = await window.storyCreator.ai.getConfig()
    if ('error' in result) {
      setError('AI editing requires Full edition.')
      setConfig(null)
      return
    }
    setConfig(result)
    setError(null)
  }, [])

  useEffect(() => {
    if (!open) return
    void refresh()
  }, [open, refresh])

  const registerModels = async (
    action: () => Promise<AiConfig | { error: string }>,
    previousCount: number
  ) => {
    setLoading(true)
    setError(null)
    setSuccess(null)
    try {
      const result = await action()
      if ('error' in result) {
        setError(dropErrorMessage(result.error))
        return
      }
      setConfig(result)
      const added = result.models.length - previousCount
      if (added > 0) {
        setSuccess(`Added ${added} model${added === 1 ? '' : 's'}.`)
      } else {
        setSuccess('Model list updated.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add model. Restart the app and try again.')
    } finally {
      setLoading(false)
    }
  }

  const addFromFiles = async (files: File[]) => {
    if (files.length === 0) {
      setSuccess(null)
      setError('Drop a .gguf file or a folder that contains one.')
      return
    }
    await registerModels(
      () => window.storyCreator.ai.addModelsFromDrop(files),
      config?.models.length ?? 0
    )
  }

  const addFromPaths = async (paths: string[]) => {
    if (paths.length === 0) return
    await registerModels(
      () => window.storyCreator.ai.addModelsFromPaths(paths),
      config?.models.length ?? 0
    )
  }

  const handlePickFile = async () => {
    const picked = await window.storyCreator.ai.pickModelFile()
    if (!picked || 'error' in picked) {
      if (picked && 'error' in picked) setError('AI editing requires Full edition.')
      return
    }
    await addFromPaths([picked.path])
  }

  const handlePickFolder = async () => {
    const picked = await window.storyCreator.ai.pickModelFolder()
    if (!picked || 'error' in picked) {
      if (picked && 'error' in picked) setError('AI editing requires Full edition.')
      return
    }
    await addFromPaths([picked.path])
  }

  const handleDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setDragOver(false)
    await addFromFiles(filesFromDataTransfer(event.dataTransfer))
  }

  const handleSetActive = async (id: string) => {
    setLoading(true)
    try {
      const result = await window.storyCreator.ai.setActiveModel(id)
      if ('error' in result) {
        setError('Could not switch model.')
        return
      }
      setConfig(result)
      await window.storyCreator.ai.unload()
    } finally {
      setLoading(false)
    }
  }

  const handleRemove = async (id: string) => {
    setLoading(true)
    try {
      const result = await window.storyCreator.ai.removeModel(id)
      if ('error' in result) {
        setError('Could not remove model.')
        return
      }
      setConfig(result)
    } finally {
      setLoading(false)
    }
  }

  if (!open) return null

  return (
    <div
      className={overlay}
      onMouseDown={onClose}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => e.preventDefault()}
    >
      <div className={panel} onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-text">Local AI models</h2>
            <p className="mt-1 text-[13px] text-muted">
              Drop a .gguf file or a folder containing models, or browse to add one. Models load on
              demand when you use AI.
            </p>
          </div>
          <button type="button" className={btn} onClick={onClose}>
            Close
          </button>
        </div>

        <div className="space-y-5 px-5 py-4">
          {error && (
            <p className="rounded-lg border border-danger-border bg-danger/10 px-3 py-2 text-[13px] text-danger">
              {error}
            </p>
          )}
          {success && (
            <p className="rounded-lg border border-success/30 bg-success-soft px-3 py-2 text-[13px] text-success">
              {success}
            </p>
          )}

          <div
            className={`rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
              dragOver
                ? 'border-accent bg-accent-soft'
                : 'border-border bg-bg hover:border-accent/40'
            }`}
            onDragEnter={(e) => {
              e.preventDefault()
              e.stopPropagation()
              setDragOver(true)
            }}
            onDragOver={(e) => {
              e.preventDefault()
              e.stopPropagation()
              e.dataTransfer.dropEffect = 'copy'
              setDragOver(true)
            }}
            onDragLeave={(e) => {
              e.preventDefault()
              e.stopPropagation()
              if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
              setDragOver(false)
            }}
            onDrop={handleDrop}
          >
            <p className="text-[13px] font-semibold text-text">
              Drop model file or folder here
            </p>
            <p className="mt-1 text-[12px] text-muted">
              Folders are scanned for .gguf files. All matches are added to your list.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button type="button" className={btnPrimary} onClick={handlePickFile} disabled={loading}>
                Browse for file…
              </button>
              <button type="button" className={btn} onClick={handlePickFolder} disabled={loading}>
                Browse for folder…
              </button>
            </div>
          </div>

          {config && config.models.length === 0 ? (
            <p className="text-[13px] text-muted">No models configured yet.</p>
          ) : (
            <ul className="space-y-2">
              {config?.models.map((model) => (
                <ModelRow
                  key={model.id}
                  model={model}
                  active={config.activeModelId === model.id}
                  disabled={loading}
                  onActivate={() => handleSetActive(model.id)}
                  onRemove={() => handleRemove(model.id)}
                />
              ))}
            </ul>
          )}

          <div>
            <h3 className="mb-2 text-[11px] font-bold tracking-widest text-muted uppercase">
              Suggested models
            </h3>
            <ul className="space-y-2">
              {AI_SUGGESTED_MODELS.map((model) => (
                <li
                  key={model.name}
                  className="rounded-lg border border-border bg-bg px-3 py-2 text-[13px]"
                >
                  <div className="font-semibold text-text">{model.name}</div>
                  <div className="text-muted">{model.description}</div>
                  <div className="mt-1 text-[11px] text-muted">≈ {model.minRamGb} GB RAM</div>
                  <a
                    className="mt-1 inline-block text-accent hover:underline"
                    href={model.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Find on Hugging Face
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

function ModelRow({
  model,
  active,
  disabled,
  onActivate,
  onRemove
}: {
  model: AiModelEntry
  active: boolean
  disabled: boolean
  onActivate: () => void
  onRemove: () => void
}) {
  return (
    <li className="rounded-lg border border-border bg-bg px-3 py-2">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-text">{model.name}</span>
            {active && (
              <span className="rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-semibold text-success uppercase">
                Active
              </span>
            )}
          </div>
          <div className="mt-1 truncate text-[11px] text-muted" title={model.path}>
            {model.path}
          </div>
        </div>
        <div className="flex shrink-0 gap-1">
          {!active && (
            <button type="button" className={btn} onClick={onActivate} disabled={disabled}>
              Use
            </button>
          )}
          <button type="button" className={btn} onClick={onRemove} disabled={disabled}>
            Remove
          </button>
        </div>
      </div>
    </li>
  )
}
