import { useState, type ReactNode } from 'react'
import type { EditionLimits, ProjectSnapshot, SideNote } from '@shared/types'
import type { ScreenplayElement } from '@shared/screenplay/types'
import { storyTimeToLabel } from '@shared/story-time'
import type { ScreenplaySceneRef } from '@shared/screenplay/scenes'
import ScreenplayToolbar from './editor/ScreenplayToolbar'
import UndoRedoButtons from './editor/UndoRedoButtons'
import type { ScreenplayEditorHandle } from './editor/ScreenplayEditor'

const btnSm = 'rounded-lg border border-border bg-hover px-2.5 py-1 text-xs text-text hover:border-accent'

type SidebarTab = 'outline' | 'bible' | 'context'

const tabBtn =
  'flex-1 border-b-2 px-2 py-2.5 text-[11px] font-semibold tracking-wide uppercase transition-colors'
const tabActive = 'border-accent text-accent'
const tabIdle = 'border-transparent text-muted hover:text-text'

interface ScriptPanelSidebarProps {
  project: ProjectSnapshot
  isFull: boolean
  scriptScenes: ScreenplaySceneRef[]
  selectedSceneLineId: string | null
  notes: SideNote[]
  onSelectScene: (lineId: string) => void
  onAddScene: () => void
  onRemoveScene: (lineId: string) => void
  onDismissNote: (noteKey: string) => void
  characterName: (id: string) => string
}

/** Left sidebar — Outline / Bible / Context tabs. */
export function ScriptPanelSidebar({
  project,
  isFull,
  scriptScenes,
  selectedSceneLineId,
  notes,
  onSelectScene,
  onAddScene,
  onRemoveScene,
  onDismissNote,
  characterName
}: ScriptPanelSidebarProps) {
  const [tab, setTab] = useState<SidebarTab>('outline')

  return (
    <aside className="flex min-h-0 w-[280px] shrink-0 flex-col border-r border-border bg-elevated">
      <div className="flex shrink-0 border-b border-border" role="tablist">
        {(['outline', 'bible', 'context'] as const).map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`${tabBtn} ${tab === id ? tabActive : tabIdle}`}
            onClick={() => setTab(id)}
          >
            {id === 'outline' ? 'Outline' : id === 'bible' ? 'Bible' : 'Context'}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-2" role="tabpanel">
        {tab === 'outline' && (
          <OutlinePanel
            scriptScenes={scriptScenes}
            selectedSceneLineId={selectedSceneLineId}
            onSelectScene={onSelectScene}
            onAddScene={onAddScene}
            onRemoveScene={onRemoveScene}
          />
        )}
        {tab === 'bible' && (
          <BiblePanel project={project} isFull={isFull} characterName={characterName} />
        )}
        {tab === 'context' && (
          <ContextPanel notes={notes} isFull={isFull} onDismissNote={onDismissNote} />
        )}
      </div>
    </aside>
  )
}

interface ScriptToolsSidebarProps {
  projectTitle: string
  limits: EditionLimits | null
  isFull: boolean
  activeScriptScene?: ScreenplaySceneRef
  activeSceneCharacters: string[]
  focusedScreenplayElement: ScreenplayElement | null
  isLargeScript: boolean
  editorRef: React.RefObject<ScreenplayEditorHandle | null>
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onHome: () => void
  onNew: () => void
  onOpen: () => void
  onImportScript: () => void
  onExport?: () => void
  onUnlockFull?: () => void
}

/** Right sidebar — project menu, scene info, undo/redo, format toolbar. */
export function ScriptToolsSidebar({
  projectTitle,
  limits,
  isFull,
  activeScriptScene,
  activeSceneCharacters,
  focusedScreenplayElement,
  isLargeScript,
  editorRef,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onHome,
  onNew,
  onOpen,
  onImportScript,
  onExport,
  onUnlockFull
}: ScriptToolsSidebarProps) {
  return (
    <aside className="flex min-h-0 w-[280px] shrink-0 flex-col border-l border-border bg-elevated">
      <div className="min-h-0 flex-1 space-y-3 overflow-auto p-3">
        <div className="space-y-2 border-b border-border pb-3">
          <h2 className="m-0 text-sm font-semibold tracking-wide text-text">{projectTitle}</h2>
          <div className="flex flex-wrap gap-1">
            <button type="button" className={btnSm} onClick={onHome}>
              Home
            </button>
            <button type="button" className={btnSm} onClick={onNew}>
              New
            </button>
            <button type="button" className={btnSm} onClick={onOpen}>
              Open
            </button>
            <button type="button" className={btnSm} onClick={onImportScript}>
              Import script
            </button>
            {isFull && onExport ? (
              <button type="button" className={btnSm} onClick={onExport}>
                Export
              </button>
            ) : onUnlockFull ? (
              <button type="button" className={btnSm} onClick={onUnlockFull}>
                Upgrade
              </button>
            ) : null}
          </div>
        </div>

        <div className="space-y-1">
          {activeScriptScene ? (
            <>
              <p className="m-0 text-[13px] font-semibold leading-snug text-text">
                {activeScriptScene.name}
              </p>
              <p className="m-0 text-[11px] leading-snug text-muted">
                Scene {activeScriptScene.sceneNumber}
                {activeSceneCharacters.length > 0 ? ` · ${activeSceneCharacters.join(', ')}` : ''}
              </p>
            </>
          ) : (
            <p className="m-0 text-[13px] text-muted">No scene selected</p>
          )}
          {isFull && limits && (
            <p className="m-0 text-[10px] text-success">Up to {limits.maxNotesPerBlock} notes</p>
          )}
        </div>

        <UndoRedoButtons canUndo={canUndo} canRedo={canRedo} onUndo={onUndo} onRedo={onRedo} />

        {isLargeScript && (
          <p className="m-0 rounded-md bg-hover px-2 py-1.5 text-[10px] leading-snug text-muted">
            Large script — fast pagination. Height layout is simplified.
          </p>
        )}

        <ScreenplayToolbar
          variant="sidebar"
          activeElement={focusedScreenplayElement}
          onPrepareAction={() => editorRef.current?.prepareToolbarAction()}
          onSetElement={(element) => editorRef.current?.setElementOnFocused(element)}
        />
      </div>
    </aside>
  )
}

function OutlinePanel({
  scriptScenes,
  selectedSceneLineId,
  onSelectScene,
  onAddScene,
  onRemoveScene
}: {
  scriptScenes: ScreenplaySceneRef[]
  selectedSceneLineId: string | null
  onSelectScene: (lineId: string) => void
  onAddScene: () => void
  onRemoveScene: (lineId: string) => void
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <span className="text-[10px] font-bold tracking-widest text-muted uppercase">Scenes</span>
        <button type="button" className={btnSm} onClick={onAddScene} title="Add scene after current">
          + Scene
        </button>
      </div>

      {scriptScenes.map((scene) => (
          <div key={scene.lineId} className="group mb-1 flex items-stretch gap-1">
            <button
              type="button"
              className={`min-w-0 flex-1 rounded-app px-3 py-2.5 text-left ${
                selectedSceneLineId === scene.lineId
                  ? 'bg-accent-soft text-accent'
                  : 'border-none bg-transparent text-text hover:bg-hover'
              }`}
              title={scene.name}
              onClick={() => onSelectScene(scene.lineId)}
            >
              {scene.name}
              <small className="mt-1 block text-[11px] text-muted">
                Scene {scene.sceneNumber}
              </small>
            </button>
            {scriptScenes.length > 1 && (
              <button
                type="button"
                className="rounded-md border border-transparent px-2 text-muted opacity-0 group-hover:opacity-100 hover:border-border hover:bg-hover hover:text-text"
                title={`Remove ${scene.name}`}
                aria-label={`Remove ${scene.name}`}
                onClick={() => onRemoveScene(scene.lineId)}
              >
                ×
              </button>
            )}
          </div>
        ))}
    </div>
  )
}

function BiblePanel({
  project,
  isFull,
  characterName
}: {
  project: ProjectSnapshot
  isFull: boolean
  characterName: (id: string) => string
}) {
  return (
    <>
      <Section title="Characters">
        <ul className="m-0 list-none p-0">
          {project.characters.map((c) => (
            <li key={c.id} className="border-b border-border px-2 py-2 text-[13px]">
              <strong>{c.name}</strong>
              {c.lifecycle.ageAtStoryStart && (
                <span className="text-[11px] text-muted">
                  {' '}
                  · age {c.lifecycle.ageAtStoryStart.years} at Day 0
                </span>
              )}
              <div>
                {c.background.tags.map((t) => (
                  <span
                    key={t}
                    className="mt-1 mr-1 inline-block rounded bg-hover px-1.5 py-0.5 text-[10px]"
                  >
                    {t}
                  </span>
                ))}
              </div>
              {c.background.motives?.map((m) => (
                <p key={m.id} className="mt-1.5 text-xs text-muted italic">
                  {m.summary}
                </p>
              ))}
            </li>
          ))}
        </ul>
      </Section>

      {isFull && project.events.length > 0 && (
        <Section title="Events">
          <ul className="m-0 list-none p-0">
            {project.events.map((e) => (
              <li key={e.id} className="border-b border-border px-2 py-2 text-[13px]">
                <strong>{e.name}</strong>
                <span className="text-[11px] text-muted">
                  {' '}
                  · {e.kind} · {e.startTime ? storyTimeToLabel(e.startTime) : 'unscheduled'}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {isFull && project.bonds.length > 0 && (
        <Section title="Relationships">
          <ul className="m-0 list-none p-0">
            {project.bonds.map((b) => (
              <li key={b.id} className="border-b border-border px-2 py-2 text-[13px]">
                <strong>
                  {characterName(b.fromId)} → {characterName(b.toId)}
                </strong>
                <div>
                  {b.initialAttributes.map((a) => (
                    <span
                      key={a}
                      className="mt-1 mr-1 inline-block rounded bg-chip-bond px-1.5 py-0.5 text-[10px] text-accent"
                    >
                      {a}
                    </span>
                  ))}
                  {b.transitions.length > 0 && (
                    <span className="text-[11px] text-muted">
                      {' '}
                      · {b.transitions.length} turning point(s)
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  )
}

function ContextPanel({
  notes,
  isFull,
  onDismissNote
}: {
  notes: SideNote[]
  isFull: boolean
  onDismissNote: (noteKey: string) => void
}) {
  if (notes.length === 0) {
    return (
      <p className="p-2 text-[13px] leading-normal text-muted">
        Select a scene with tagged characters to see relationship and background notes.
        {isFull ? ' Try the opening wedding sequence in The Godfather sample.' : ''}
      </p>
    )
  }

  return (
    <>
      {notes.map((note) => (
        <div
          key={note.id}
          className={`mb-2 rounded-app border bg-bg p-3 ${
            note.severity === 'warning' ? 'border-warning-border' : 'border-border'
          }`}
        >
          <span className="mb-1 inline-block text-[9px] font-bold tracking-widest text-accent uppercase">
            {note.category}
          </span>
          <h4 className="m-0 mb-1.5 text-xs font-semibold">{note.title}</h4>
          <p className="m-0 text-[13px] leading-normal text-muted">{note.body}</p>
          <button
            type="button"
            className="mt-2 rounded-md border border-border bg-elevated px-2 py-1 text-[11px] text-muted"
            onClick={() => onDismissNote(note.noteKey)}
          >
            Dismiss
          </button>
        </div>
      ))}
    </>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-3">
      <h3 className="m-0 mb-1.5 px-1 text-[10px] font-bold tracking-widest text-muted uppercase">
        {title}
      </h3>
      {children}
    </section>
  )
}
