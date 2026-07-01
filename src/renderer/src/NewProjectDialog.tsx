import { useEffect, useState, type FormEvent } from 'react'
import type { ProjectFormat } from '@shared/types'
import { PROJECT_FORMAT_OPTIONS, inferFormatFromTitle } from '@shared/project-formats'

interface NewProjectDialogProps {
  open: boolean
  allowedFormats: ProjectFormat[]
  onCancel: () => void
  onCreate: (title: string, format: ProjectFormat) => void
}

const btn =
  'rounded-lg border border-border bg-hover px-3 py-1.5 text-[13px] text-text hover:border-accent'
const btnPrimary =
  'rounded-lg border border-accent bg-accent px-3 py-1.5 text-[13px] font-semibold text-on-accent'

export default function NewProjectDialog({
  open,
  allowedFormats,
  onCancel,
  onCreate
}: NewProjectDialogProps) {
  const [format, setFormat] = useState<ProjectFormat>('book')
  const [title, setTitle] = useState('My Novel')

  useEffect(() => {
    if (!open) return
    setFormat('book')
    setTitle('My Novel')
  }, [open])

  if (!open) return null

  const selectFormat = (next: ProjectFormat) => {
    if (!allowedFormats.includes(next)) return
    setFormat(next)
    const option = PROJECT_FORMAT_OPTIONS.find((o) => o.format === next)
    if (option) setTitle(option.defaultTitle)
  }

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle)
    const inferred = inferFormatFromTitle(nextTitle)
    if (inferred && allowedFormats.includes(inferred)) {
      setFormat(inferred)
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = title.trim()
    if (!trimmed || !allowedFormats.includes(format)) return
    onCreate(trimmed, format)
  }

  return (
    <div
      className="modal-overlay fixed inset-0 z-[100] flex items-center justify-center p-6"
      style={{ background: 'var(--modal-overlay)' }}
      onClick={onCancel}
    >
      <div
        className="w-full max-w-[520px] rounded-[14px] border border-border bg-elevated p-6"
        style={{ boxShadow: 'var(--modal-shadow)' }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-project-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="new-project-title" className="m-0 mb-1 text-xl">
          New project
        </h2>
        <p className="m-0 mb-4 text-sm text-muted">What are you writing?</p>

        <div className="mb-5 grid gap-2.5">
          {PROJECT_FORMAT_OPTIONS.map((option) => {
            const locked = !allowedFormats.includes(option.format)
            const active = format === option.format
            return (
              <button
                key={option.format}
                type="button"
                className={`flex flex-col items-start gap-1 rounded-app border px-4 py-3.5 text-left transition-colors ${
                  active
                    ? 'border-accent bg-accent-soft text-text'
                    : 'border-border bg-bg text-text enabled:hover:border-accent enabled:hover:bg-hover'
                } ${locked ? 'cursor-not-allowed opacity-55' : ''}`}
                onClick={() => selectFormat(option.format)}
                disabled={locked}
              >
                <span className="text-[15px] font-semibold">{option.label}</span>
                <span className="text-[13px] leading-snug text-muted">{option.description}</span>
                {locked && (
                  <span className="mt-1 text-[10px] font-bold tracking-wide text-accent uppercase">
                    Full edition
                  </span>
                )}
              </button>
            )
          })}
        </div>

        <form onSubmit={handleSubmit}>
          <label className="mb-1.5 block text-xs font-semibold text-muted" htmlFor="project-title">
            Project title
          </label>
          <input
            id="project-title"
            className="mb-5 w-full rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text focus:border-accent focus:outline-none"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            autoFocus
          />

          <div className="flex justify-end gap-2">
            <button type="button" className={btn} onClick={onCancel}>
              Cancel
            </button>
            <button type="submit" className={btnPrimary}>
              Create project
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
