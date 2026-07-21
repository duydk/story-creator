import { useEffect, useState } from 'react'
import type { AiRewriteInstruction } from '@shared/ai/types'

const overlay = 'modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6'
const panel = 'flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border bg-elevated shadow-xl'
const btn =
  'rounded-lg border border-border bg-hover px-3 py-1.5 text-[13px] text-text hover:border-accent'
const btnPrimary =
  'rounded-lg border border-accent bg-accent px-3 py-1.5 text-[13px] font-semibold text-on-accent'

const INSTRUCTIONS: { id: AiRewriteInstruction; label: string }[] = [
  { id: 'rewrite', label: 'Rewrite' },
  { id: 'expand', label: 'Expand' },
  { id: 'tighten', label: 'Tighten' },
  { id: 'continue', label: 'Continue' }
]

function aiErrorMessage(error: string): string {
  switch (error) {
    case 'DEMO_AI_LOCKED':
      return 'AI editing requires Full edition.'
    case 'NO_ACTIVE_MODEL':
      return 'Choose an active model in AI settings first.'
    case 'MODEL_NOT_FOUND':
      return 'The active model file could not be found. Update AI settings.'
    case 'INVALID_MODEL':
      return 'Invalid model file.'
    case 'EMPTY_SELECTION':
      return 'Select some text to edit with AI.'
    case 'LOAD_FAILED':
      return 'Failed to load the model. Check the file path and available RAM.'
    case 'INFERENCE_FAILED':
      return 'AI generation failed. Try again or choose a smaller model.'
    case 'CANCELLED':
      return 'Cancelled.'
    default:
      return 'Something went wrong.'
  }
}

interface AiRewriteDialogProps {
  open: boolean
  blockId: string
  sceneTitle?: string
  selection: string
  contextNotes: string[]
  onClose: () => void
  onAccept: (text: string) => void
  onOpenSettings: () => void
}

export default function AiRewriteDialog({
  open,
  blockId,
  sceneTitle,
  selection,
  contextNotes,
  onClose,
  onAccept,
  onOpenSettings
}: AiRewriteDialogProps) {
  const [instruction, setInstruction] = useState<AiRewriteInstruction>('rewrite')
  const [output, setOutput] = useState('')
  const [phase, setPhase] = useState<'idle' | 'loading' | 'streaming' | 'done' | 'error'>('idle')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      setOutput('')
      setPhase('idle')
      setError(null)
      setInstruction('rewrite')
    }
  }, [open])

  const runRewrite = async () => {
    setOutput('')
    setError(null)
    setPhase('loading')

    const requestId = crypto.randomUUID()
    const unsubscribe = window.storyCreator.ai.onToken(({ requestId: id, chunk }) => {
      if (id !== requestId) return
      setPhase('streaming')
      setOutput((prev) => prev + chunk)
    })

    try {
      const result = await window.storyCreator.ai.rewrite({
        requestId,
        blockId,
        selection,
        instruction,
        sceneTitle,
        contextNotes
      })
      if ('error' in result) {
        setError(aiErrorMessage(result.error))
        setPhase('error')
        return
      }
      setOutput(result.text)
      setPhase('done')
    } catch {
      setError('AI request failed.')
      setPhase('error')
    } finally {
      unsubscribe()
    }
  }

  const handleCancelGeneration = () => {
    window.storyCreator.ai.cancel()
  }

  if (!open) return null

  const busy = phase === 'loading' || phase === 'streaming'

  return (
    <div className={overlay} onMouseDown={busy ? undefined : onClose}>
      <div className={panel} onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-base font-semibold text-text">AI edit</h2>
          <p className="mt-1 text-[13px] text-muted">
            The model loads on first use. Story bible context is included when available.
          </p>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-auto px-5 py-4">
          <div className="flex flex-wrap gap-2">
            {INSTRUCTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`rounded-full border px-3 py-1 text-[12px] font-semibold ${
                  instruction === item.id
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-border bg-bg text-muted hover:border-accent/40'
                }`}
                onClick={() => setInstruction(item.id)}
                disabled={busy}
              >
                {item.label}
              </button>
            ))}
          </div>

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold tracking-widest text-muted uppercase">
              Selection
            </span>
            <div className="max-h-32 overflow-auto rounded-lg border border-border bg-bg p-3 text-[13px] leading-relaxed text-text whitespace-pre-wrap">
              {selection}
            </div>
          </label>

          {(output || busy) && (
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold tracking-widest text-muted uppercase">
                Result
              </span>
              <div className="min-h-24 rounded-lg border border-border bg-bg p-3 text-[13px] leading-relaxed text-text whitespace-pre-wrap">
                {output}
                {phase === 'loading' && !output && (
                  <span className="text-muted">Loading model and generating…</span>
                )}
                {phase === 'streaming' && <span className="animate-pulse text-muted">▍</span>}
              </div>
            </label>
          )}

          {error && (
            <p className="rounded-lg border border-danger-border bg-danger/10 px-3 py-2 text-[13px] text-danger">
              {error}
              {(error.includes('model') || error.includes('Model')) && (
                <>
                  {' '}
                  <button type="button" className="underline" onClick={onOpenSettings}>
                    Open AI settings
                  </button>
                </>
              )}
            </p>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-border px-5 py-4">
          <button type="button" className={btn} onClick={onOpenSettings} disabled={busy}>
            AI settings
          </button>
          {busy ? (
            <button type="button" className={btn} onClick={handleCancelGeneration}>
              Stop
            </button>
          ) : (
            <>
              <button type="button" className={btn} onClick={onClose}>
                Close
              </button>
              {phase === 'idle' || phase === 'error' ? (
                <button type="button" className={btnPrimary} onClick={runRewrite}>
                  Generate
                </button>
              ) : (
                <>
                  <button type="button" className={btn} onClick={runRewrite}>
                    Regenerate
                  </button>
                  <button
                    type="button"
                    className={btnPrimary}
                    onClick={() => onAccept(output)}
                    disabled={!output.trim()}
                  >
                    Accept
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export { aiErrorMessage }
