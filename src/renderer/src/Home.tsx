import { useEffect, useState } from 'react'
import type { Edition, EditionLimits, ProjectFormat, RecentProjectEntry, SampleProjectId } from '@shared/types'
import { SAMPLE_PROJECTS } from '@shared/types'
import { formatLabel } from '@shared/project-formats'
import NewProjectDialog from './NewProjectDialog'

const btn =
  'rounded-lg border border-border bg-hover px-3 py-1.5 text-[13px] text-text hover:border-accent'
const btnPrimary =
  'rounded-lg border border-accent bg-accent px-3 py-1.5 text-[13px] font-semibold text-on-accent'
const btnGhost =
  'rounded-lg border border-transparent bg-transparent px-3 py-1.5 text-[13px] text-muted hover:border-transparent hover:text-accent'

function formatOpenedAt(iso: string): string {
  const then = new Date(iso).getTime()
  const diffMs = Date.now() - then
  const minutes = Math.floor(diffMs / 60_000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(iso).toLocaleDateString()
}

function projectFolderName(path: string): string {
  const parts = path.replace(/\/$/, '').split(/[/\\]/)
  return parts[parts.length - 1] ?? path
}

interface HomeProps {
  edition: Edition
  limits: EditionLimits | null
  allowedFormats: ('book' | 'script' | 'game')[]
  loading?: boolean
  newProjectOpen: boolean
  onNewProjectOpen: (open: boolean) => void
  onCreate: (title: string, format: ProjectFormat) => void
  onOpen: () => void
  onOpenRecent: (entry: RecentProjectEntry) => void
  onOpenSample: (id: SampleProjectId) => void
  onUnlockFull: () => void
}

export default function Home({
  edition,
  limits,
  allowedFormats,
  loading = false,
  newProjectOpen,
  onNewProjectOpen,
  onCreate,
  onOpen,
  onOpenRecent,
  onOpenSample,
  onUnlockFull
}: HomeProps) {
  const [recent, setRecent] = useState<RecentProjectEntry[]>([])
  const isFull = edition === 'full'

  useEffect(() => {
    window.storyCreator.project.listRecent().then(setRecent)
  }, [])

  const isSampleLocked = (format: ProjectFormat) => !allowedFormats.includes(format)

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-auto bg-bg">
      <div className="mx-auto w-full max-w-3xl px-8 py-10">
        <div className="mb-10">
          <p className="m-0 text-[11px] font-bold tracking-widest text-muted uppercase">Home</p>
          <h2 className="mt-2 mb-2 text-[28px] font-bold">Write with a living story bible</h2>
          <p className="m-0 max-w-xl leading-relaxed text-muted">
            Directional relationships, story time, and contextual side notes — open a sample, pick up
            a recent project, or start something new.
          </p>
        </div>

        <section className="mb-10">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="m-0 text-sm font-semibold">Sample projects</h3>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {SAMPLE_PROJECTS.map((sample) => {
              const locked = isSampleLocked(sample.format)
              return (
                <button
                  key={sample.id}
                  type="button"
                  disabled={locked || loading}
                  className={`rounded-app border px-4 py-4 text-left transition-colors ${
                    locked || loading
                      ? 'cursor-not-allowed border-border bg-elevated opacity-60'
                      : 'cursor-pointer border-border bg-elevated hover:border-accent hover:bg-accent-soft/30'
                  }`}
                  onClick={() => onOpenSample(sample.id)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-text">{sample.title}</span>
                    <span className="shrink-0 rounded-full bg-hover px-2 py-0.5 text-[10px] font-semibold text-muted uppercase">
                      {formatLabel(sample.format)}
                    </span>
                  </div>
                  <p className="mt-2 mb-0 text-[13px] leading-relaxed text-muted">
                    {sample.description}
                  </p>
                  {locked && (
                    <p className="mt-2 mb-0 text-[11px] text-accent">Full edition required</p>
                  )}
                </button>
              )
            })}
          </div>
        </section>

        {recent.length > 0 && (
          <section className="mb-10">
            <h3 className="mb-3 text-sm font-semibold">Recent projects</h3>
            <ul className="m-0 list-none divide-y divide-border rounded-app border border-border bg-elevated p-0">
              {recent.map((entry) => (
                <li key={entry.path}>
                  <button
                    type="button"
                    disabled={loading}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-hover disabled:cursor-not-allowed disabled:opacity-60"
                    onClick={() => onOpenRecent(entry)}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-text">{entry.title}</div>
                      <div className="truncate text-[11px] text-muted">
                        {formatLabel(entry.format)} · {projectFolderName(entry.path)}
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] text-muted">
                      {formatOpenedAt(entry.openedAt)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className={btnPrimary}
            disabled={loading}
            onClick={() => onNewProjectOpen(true)}
          >
            New project
          </button>
          <button type="button" className={btn} disabled={loading} onClick={onOpen}>
            Open from disk…
          </button>
          {edition === 'demo' && (
            <button type="button" className={btnGhost} disabled={loading} onClick={onUnlockFull}>
              Try Full edition
            </button>
          )}
        </section>

        {isFull && limits && (
          <p className="mt-6 text-sm text-success">
            Full edition — unlimited projects, all formats, export, and up to{' '}
            {limits.maxNotesPerBlock} context notes per scene.
          </p>
        )}
      </div>

      <NewProjectDialog
        open={newProjectOpen}
        allowedFormats={allowedFormats}
        onCancel={() => onNewProjectOpen(false)}
        onCreate={onCreate}
      />
    </div>
  )
}
