import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { Edition, EditionLimits, NarrativeBlock, ProjectFormat, ProjectSnapshot, SampleProjectId, SideNote } from '@shared/types'
import { storyTimeToLabel } from '@shared/story-time'
import { screenplayScenes, insertScreenplayScene, removeScreenplayScene, charactersByScreenplayScene } from '@shared/screenplay/scenes'
import { parseScreenplayContent } from '@shared/screenplay/serialize'
import { LARGE_SCREENPLAY_LINE_COUNT, type ScreenplayElement } from '@shared/screenplay/types'
import { getStoredTheme, toggleTheme, type Theme } from './theme'
import { useUndoRedo } from './hooks/useUndoRedo'
import NewProjectDialog from './NewProjectDialog'
import FormatSwitcher from './FormatSwitcher'
import Home from './Home'
import { ScriptPanelSidebar, ScriptToolsSidebar } from './ScriptSidebar'
import RichTextEditor from './editor/RichTextEditor'
import ScreenplayEditor, { type ScreenplayEditorHandle } from './editor/ScreenplayEditor'
import UndoRedoButtons from './editor/UndoRedoButtons'

const btn =
  'rounded-lg border border-border bg-hover px-3 py-1.5 text-[13px] text-text hover:border-accent'
const btnSm = 'rounded-lg border border-border bg-hover px-2.5 py-1 text-xs text-text hover:border-accent'
const btnPrimary =
  'rounded-lg border border-accent bg-accent px-3 py-1.5 text-[13px] font-semibold text-on-accent'

function mainScriptBlock(blocks: NarrativeBlock[]): NarrativeBlock | undefined {
  return blocks
    .filter((b) => b.type === 'scene')
    .sort((a, b) => a.sortOrder - b.sortOrder)[0]
}

function firstSceneBlock(snapshot: ProjectSnapshot): NarrativeBlock | undefined {
  if (snapshot.meta.format === 'script') {
    return mainScriptBlock(snapshot.blocks)
  }
  return snapshot.blocks.find((b) => b.type === 'scene')
}

function characterName(project: ProjectSnapshot, id: string): string {
  return project.characters.find((c) => c.id === id)?.name ?? id
}

function EditionBadge({ edition }: { edition: Edition }) {
  if (edition === 'full') {
    return (
      <span className="rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-success uppercase">
        Full
      </span>
    )
  }
  return (
    <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent uppercase">
      Demo
    </span>
  )
}

function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => getStoredTheme())

  const onToggle = () => {
    setTheme(toggleTheme())
  }

  return (
    <button
      type="button"
      className={`${btn} flex h-8 w-8 items-center justify-center p-0 text-[15px] leading-none`}
      onClick={onToggle}
      title={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
      aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
    >
      {theme === 'light' ? '☾' : '☀'}
    </button>
  )
}

function ProjectMenu({
  onHome,
  onNew,
  onOpen,
  onClose,
  onImportScript
}: {
  onHome?: () => void
  onNew: () => void
  onOpen: () => void
  onClose?: () => void
  onImportScript?: () => void
}) {
  return (
    <div className="flex gap-1 [app-region:no-drag]">
      {onHome && (
        <button type="button" className={btnSm} onClick={onHome}>
          Home
        </button>
      )}
      <button type="button" className={btnSm} onClick={onNew}>
        New
      </button>
      <button type="button" className={btnSm} onClick={onOpen}>
        Open
      </button>
      {onImportScript && (
        <button type="button" className={btnSm} onClick={onImportScript}>
          Import script
        </button>
      )}
      {onClose && !onHome && (
        <button type="button" className={btnSm} onClick={onClose}>
          Close
        </button>
      )}
    </div>
  )
}
function TitlebarActions({ children }: { children: ReactNode }) {
  return (
    <div className="flex gap-2 [app-region:no-drag]">
      <ThemeToggle />
      {children}
    </div>
  )
}

export default function App() {
  const [edition, setEdition] = useState<Edition>('demo')
  const [limits, setLimits] = useState<EditionLimits | null>(null)
  const [project, setProject] = useState<ProjectSnapshot | null>(null)
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null)
  const [notes, setNotes] = useState<SideNote[]>([])
  const [newProjectOpen, setNewProjectOpen] = useState(false)
  const [selectedSceneLineId, setSelectedSceneLineId] = useState<string | null>(null)
  const [scrollToLineId, setScrollToLineId] = useState<string | null>(null)
  const [focusedScreenplayElement, setFocusedScreenplayElement] = useState<ScreenplayElement | null>(
    null
  )
  const clearScrollToLine = useCallback(() => setScrollToLineId(null), [])
  const scriptEditorRef = useRef<ScreenplayEditorHandle>(null)
  const {
    value: content,
    set: setContent,
    reset: resetContent,
    undo,
    redo,
    canUndo,
    canRedo
  } = useUndoRedo('')

  const refreshNotes = useCallback(async (blockId: string) => {
    const n = await window.storyCreator.context.notes(blockId)
    setNotes(n)
  }, [])

  useEffect(() => {
    if (!window.storyCreator) {
      console.error('Preload bridge missing — storyCreator API not exposed')
      return
    }
    window.storyCreator.license.get().then((l) => {
      setEdition(l.edition)
      setLimits(l.limits)
    })
    window.storyCreator.project.get().then((p) => {
      if (p) {
        setProject(p)
        const firstScene = firstSceneBlock(p)
        if (firstScene) {
          setSelectedBlockId(firstScene.id)
          resetContent(firstScene.content)
          const scenes = screenplayScenes(firstScene.content)
          setSelectedSceneLineId(scenes[0]?.lineId ?? null)
          refreshNotes(firstScene.id)
        }
      }
    })
  }, [refreshNotes])

  const applyProject = useCallback(
    async (snapshot: ProjectSnapshot) => {
      setProject(snapshot)
      const scene = firstSceneBlock(snapshot)
      if (scene) {
        setSelectedBlockId(scene.id)
        resetContent(scene.content)
        const scenes = screenplayScenes(scene.content)
        setSelectedSceneLineId(scenes[0]?.lineId ?? null)
        setScrollToLineId(null)
        setFocusedScreenplayElement(null)
        await refreshNotes(scene.id)
      } else {
        setSelectedBlockId(null)
        resetContent('')
        setNotes([])
      }
    },
    [refreshNotes]
  )

  const clearProject = useCallback(() => {
    setProject(null)
    setSelectedBlockId(null)
    resetContent('')
    setNotes([])
    setSelectedSceneLineId(null)
    setScrollToLineId(null)
    setFocusedScreenplayElement(null)
    setNewProjectOpen(false)
  }, [])

  const handleClose = async () => {
    await window.storyCreator.project.close()
    clearProject()
  }

  const selectBlock = async (block: NarrativeBlock) => {
    setSelectedBlockId(block.id)
    resetContent(block.content)
    setSelectedSceneLineId(null)
    setScrollToLineId(null)
    setFocusedScreenplayElement(null)
    await refreshNotes(block.id)
  }

  const selectScriptScene = (lineId: string) => {
    setSelectedSceneLineId(lineId)
    setScrollToLineId(lineId)
  }

  const handleAddScene = () => {
    if (!isScript) return
    const result = insertScreenplayScene(content, selectedSceneLineId)
    setContent(result.content)
    setSelectedSceneLineId(result.newSceneLineId)
    setScrollToLineId(result.newSceneLineId)
  }

  const handleRemoveScene = (sceneLineId: string) => {
    if (!isScript || scriptScenes.length <= 1) return
    const next = removeScreenplayScene(content, sceneLineId)
    if (!next) return
    const removedIndex = scriptScenes.findIndex((s) => s.lineId === sceneLineId)
    setContent(next)
    const remaining = screenplayScenes(next)
    const nextScene = remaining[Math.min(removedIndex, remaining.length - 1)] ?? remaining[0]
    if (nextScene) {
      setSelectedSceneLineId(nextScene.lineId)
      setScrollToLineId(nextScene.lineId)
    }
  }

  const saveContent = async () => {
    if (!project || !selectedBlockId) return
    const block = project.blocks.find((b) => b.id === selectedBlockId)
    if (!block) return
    const updated = { ...block, content }
    const snapshot = await window.storyCreator.project.updateBlock(updated)
    if (snapshot) setProject(snapshot)
  }

  const createProject = async (title: string, format: ProjectFormat) => {
    const result = await window.storyCreator.project.create(title, format)
    if (!result) return
    if ('error' in result) {
      if (result.error === 'DEMO_LIMIT_PROJECTS') {
        alert('Demo allows one project. Upgrade to Full for unlimited projects.')
      } else if (result.error === 'DEMO_FORMAT_LOCKED') {
        alert('Movie and game scripts require Full edition.')
      }
      return
    }
    setNewProjectOpen(false)
    await applyProject(result.snapshot)
  }

  const handleOpen = async () => {
    const result = await window.storyCreator.project.open()
    if (!result) return
    await applyProject(result.snapshot)
  }

  const handleOpenRecent = async (path: string) => {
    const result = await window.storyCreator.project.openPath(path)
    if (!result) return
    if ('error' in result) {
      alert('That project folder could not be found. It may have been moved or deleted.')
      return
    }
    await applyProject(result.snapshot)
  }

  const handleOpenSample = async (id: SampleProjectId) => {
    const result = await window.storyCreator.project.openSample(id)
    if (!result) return
    if ('error' in result) {
      alert('Movie scripts require Full edition. Try the Alice & Bob novel sample, or upgrade.')
      return
    }
    await applyProject(result.snapshot)
  }

  const goHome = async () => {
    await handleClose()
  }

  const dismissNote = async (noteKey: string) => {
    if (!selectedBlockId) return
    const snapshot = await window.storyCreator.project.dismissNote(selectedBlockId, noteKey)
    if (snapshot) {
      setProject(snapshot)
      await refreshNotes(selectedBlockId)
    }
  }

  const unlockFull = async () => {
    const e = await window.storyCreator.license.unlockFull()
    setEdition(e)
    const l = await window.storyCreator.license.get()
    setLimits(l.limits)
  }

  const handleExport = async () => {
    const result = await window.storyCreator.project.export()
    if (!result) return
    if ('error' in result) {
      alert('Export is a Full edition feature. Upgrade to export your project.')
      return
    }
  }

  const handleImportScript = async () => {
    const result = await window.storyCreator.project.importScript()
    if (!result) return
    if ('error' in result) {
      alert('Movie scripts require Full edition.')
      return
    }
    setProject(result.snapshot)
    resetContent(result.content)
    const scenes = screenplayScenes(result.content)
    setSelectedSceneLineId(scenes[0]?.lineId ?? null)
    setScrollToLineId(scenes[0]?.lineId ?? null)
    if (selectedBlockId) await refreshNotes(selectedBlockId)
  }

  const handleFormatChange = async (format: ProjectFormat) => {
    if (format === project?.meta.format) return
    const result = await window.storyCreator.project.setFormat(format)
    if (!result) return
    if ('error' in result) {
      alert('Movie and game scripts require Full edition.')
      return
    }
    await applyProject(result.snapshot)
    const block = result.snapshot.blocks.find((b) => b.id === selectedBlockId)
    if (block) resetContent(block.content)
  }

  useEffect(() => {
    if (!project || newProjectOpen) return

    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey
      if (!mod || e.altKey) return
      const target = e.target as HTMLElement | null
      if (target?.closest('.modal-overlay')) return

      if (e.key === 'z' && !e.shiftKey && canUndo) {
        e.preventDefault()
        undo()
      } else if (((e.key === 'z' || e.key === 'Z') && e.shiftKey) || e.key === 'y') {
        if (!canRedo) return
        e.preventDefault()
        redo()
      }
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [project, newProjectOpen, undo, redo, canUndo, canRedo])

  const scenes = project?.blocks.filter((b) => b.type === 'scene') ?? []
  const selected = project?.blocks.find((b) => b.id === selectedBlockId)
  const isFull = edition === 'full'
  const isScript = project?.meta.format === 'script'
  const scriptScenes = useMemo(
    () => (isScript ? screenplayScenes(content) : []),
    [isScript, content]
  )
  const activeScriptScene = scriptScenes.find((s) => s.lineId === selectedSceneLineId)
  const bibleCharacterNames = useMemo(
    () => project?.characters.map((c) => c.name) ?? [],
    [project?.characters]
  )
  const scriptSceneCharacters = useMemo(
    () =>
      isScript ? charactersByScreenplayScene(content, bibleCharacterNames) : new Map<string, string[]>(),
    [isScript, content, bibleCharacterNames]
  )
  const activeSceneCharacters = activeScriptScene
    ? scriptSceneCharacters.get(activeScriptScene.lineId) ?? []
    : []
  const isLargeScript =
    isScript && parseScreenplayContent(content).lines.length > LARGE_SCREENPLAY_LINE_COUNT

  useEffect(() => {
    if (!isScript || scriptScenes.length === 0) return
    if (!selectedSceneLineId || !scriptScenes.some((s) => s.lineId === selectedSceneLineId)) {
      setSelectedSceneLineId(scriptScenes[0]!.lineId)
    }
  }, [isScript, scriptScenes, selectedSceneLineId])

  if (!project) {
    return (
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-border bg-elevated px-5 py-3 [app-region:drag]">
          <div className="flex min-w-0 items-center gap-3 [app-region:drag]">
            <h1 className="m-0 truncate text-sm font-semibold tracking-wide">Story Creator</h1>
            <ProjectMenu onNew={() => setNewProjectOpen(true)} onOpen={handleOpen} />
          </div>
          <TitlebarActions>
            <EditionBadge edition={edition} />
          </TitlebarActions>
        </header>
        <Home
          edition={edition}
          limits={limits}
          allowedFormats={limits?.allowedFormats ?? ['book']}
          newProjectOpen={newProjectOpen}
          onNewProjectOpen={setNewProjectOpen}
          onCreate={createProject}
          onOpen={handleOpen}
          onOpenRecent={handleOpenRecent}
          onOpenSample={handleOpenSample}
          onUnlockFull={unlockFull}
        />
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <NewProjectDialog
        open={newProjectOpen}
        allowedFormats={limits?.allowedFormats ?? ['book']}
        onCancel={() => setNewProjectOpen(false)}
        onCreate={createProject}
      />
      {!isScript && (
      <header className="flex items-center justify-between gap-4 border-b border-border bg-elevated px-5 py-3 [app-region:drag]">
        <div className="flex min-w-0 items-center gap-3 [app-region:drag]">
          <h1 className="m-0 truncate text-sm font-semibold tracking-wide">{project.meta.title}</h1>
          <ProjectMenu
            onHome={goHome}
            onNew={() => setNewProjectOpen(true)}
            onOpen={handleOpen}
          />
        </div>
        <TitlebarActions>
          <FormatSwitcher
            current={project.meta.format}
            allowedFormats={limits?.allowedFormats ?? ['book']}
            onChange={handleFormatChange}
          />
          <EditionBadge edition={edition} />
          {isFull ? (
            <button className={btn} onClick={handleExport}>
              Export
            </button>
          ) : (
            <button className={btnPrimary} onClick={unlockFull}>
              Upgrade to Full
            </button>
          )}
        </TitlebarActions>
      </header>
      )}

      {isFull && !isScript && (
        <div className="flex items-center gap-3 border-b border-border bg-elevated px-5 py-2 text-xs text-muted [app-region:no-drag]">
          <span className="text-[10px] font-bold tracking-widest text-muted uppercase">
            Story clock
          </span>
          <span>
            {project.meta.timeline.mode === 'absolute'
              ? `Starts ${project.meta.timeline.epochLabel ?? project.meta.timeline.epoch ?? '—'}`
              : 'Day 0 relative timeline'}
          </span>
          <span className="ml-auto flex gap-1.5">
            {scenes.map((scene) => (
              <button
                key={scene.id}
                className={`cursor-pointer rounded-full border px-2 py-1 text-[10px] ${
                  selectedBlockId === scene.id
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-border bg-hover text-muted'
                }`}
                title={scene.title ?? scene.id}
                onClick={() => selectBlock(scene)}
              >
                {scene.timeAnchor?.storyTime
                  ? storyTimeToLabel(scene.timeAnchor.storyTime)
                  : '?'}
              </button>
            ))}
          </span>
        </div>
      )}

      {isScript ? (
        <div className="flex min-h-0 flex-1">
          <ScriptPanelSidebar
            project={project}
            isFull={isFull}
            scriptScenes={scriptScenes}
            selectedSceneLineId={selectedSceneLineId}
            notes={notes}
            onSelectScene={selectScriptScene}
            onAddScene={handleAddScene}
            onRemoveScene={handleRemoveScene}
            onDismissNote={dismissNote}
            characterName={(id) => characterName(project, id)}
          />
          <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-bg">
            <div className="pointer-events-none absolute top-3 right-3 z-10 [app-region:no-drag]">
              <div className="pointer-events-auto">
                <ThemeToggle />
              </div>
            </div>
            <ScreenplayEditor
              ref={scriptEditorRef}
              blockId={selectedBlockId ?? ''}
              value={content}
              onChange={setContent}
              onBlur={saveContent}
              onUndo={undo}
              onRedo={redo}
              canUndo={canUndo}
              canRedo={canRedo}
              pagesOnly
              scrollToLineId={scrollToLineId}
              onSceneFocus={setSelectedSceneLineId}
              onScrollToLineHandled={clearScrollToLine}
              onFocusedElementChange={setFocusedScreenplayElement}
            />
          </main>
          <ScriptToolsSidebar
            projectTitle={project.meta.title}
            limits={limits}
            isFull={isFull}
            activeScriptScene={activeScriptScene}
            activeSceneCharacters={activeSceneCharacters}
            focusedScreenplayElement={focusedScreenplayElement}
            isLargeScript={isLargeScript}
            editorRef={scriptEditorRef}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={undo}
            onRedo={redo}
            onHome={goHome}
            onNew={() => setNewProjectOpen(true)}
            onOpen={handleOpen}
            onImportScript={handleImportScript}
            onExport={handleExport}
            onUnlockFull={unlockFull}
          />
        </div>
      ) : (
      <div className="grid min-h-0 flex-1 grid-cols-[260px_1fr_300px]">
        <aside className="flex min-h-0 flex-col border-r border-border bg-elevated">
          <div className="flex items-center justify-between border-b border-border bg-bg px-4 py-3">
            <span className="text-[11px] font-bold tracking-widest text-muted uppercase">
              Outline
            </span>
          </div>
          <div className="flex-1 overflow-auto p-2">
            {scenes.map((scene) => (
              <button
                key={scene.id}
                className={`mb-1 w-full rounded-app px-3 py-2.5 text-left ${
                  selectedBlockId === scene.id
                    ? 'bg-accent-soft text-accent'
                    : 'border-none bg-transparent text-text hover:bg-hover'
                }`}
                onClick={() => selectBlock(scene)}
              >
                {scene.title ?? scene.id}
                <small className="mt-1 block text-[11px] text-muted">
                  {scene.timeAnchor?.storyTime
                    ? storyTimeToLabel(scene.timeAnchor.storyTime)
                    : 'No time'}
                </small>
              </button>
            ))}
          </div>

          <div className="border-b border-border bg-bg px-4 py-3 text-[11px] font-bold tracking-widest text-muted uppercase">
            Story Bible
          </div>
          <div className="flex-1 overflow-auto p-2">
            <section className="mb-3">
              <h3 className="m-0 mb-1.5 px-1 text-[10px] font-bold tracking-widest text-muted uppercase">
                Characters
              </h3>
              <ul className="m-0 list-none p-0">
                {project.characters.map((c) => (
                  <li key={c.id} className="border-b border-border px-3 py-2 text-[13px]">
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
            </section>

            {isFull && project.events.length > 0 && (
              <section className="mb-3">
                <h3 className="m-0 mb-1.5 px-1 text-[10px] font-bold tracking-widest text-muted uppercase">
                  Events
                </h3>
                <ul className="m-0 list-none p-0">
                  {project.events.map((e) => (
                    <li key={e.id} className="border-b border-border px-3 py-2 text-[13px]">
                      <strong>{e.name}</strong>
                      <span className="text-[11px] text-muted">
                        {' '}
                        · {e.kind} ·{' '}
                        {e.startTime ? storyTimeToLabel(e.startTime) : 'unscheduled'}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {isFull && project.bonds.length > 0 && (
              <section className="mb-3">
                <h3 className="m-0 mb-1.5 px-1 text-[10px] font-bold tracking-widest text-muted uppercase">
                  Relationships
                </h3>
                <ul className="m-0 list-none p-0">
                  {project.bonds.map((b) => (
                    <li key={b.id} className="border-b border-border px-3 py-2 text-[13px]">
                      <strong>
                        {characterName(project, b.fromId)} → {characterName(project, b.toId)}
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
              </section>
            )}
          </div>
        </aside>

        <main className="flex min-h-0 flex-col overflow-hidden bg-bg">
          <div className="flex items-center gap-3 border-b border-border bg-elevated px-5 py-3 text-xs text-muted">
            <span className="min-w-0 flex-1">
              {selected?.title}
              {' '}
              ·{' '}
              {selected?.timeAnchor?.storyTime
                ? storyTimeToLabel(selected.timeAnchor.storyTime)
                : 'Unscheduled'}
              {selected?.entityRefs?.characterIds?.length ? (
                <>
                  {' '}
                  ·{' '}
                  {selected.entityRefs.characterIds
                    .map((id) => characterName(project, id))
                    .join(', ')}
                </>
              ) : null}
              {isFull && limits && (
                <span className="text-success"> · up to {limits.maxNotesPerBlock} notes</span>
              )}
            </span>
            <UndoRedoButtons
              canUndo={canUndo}
              canRedo={canRedo}
              onUndo={undo}
              onRedo={redo}
            />
          </div>
          <RichTextEditor
            blockId={selectedBlockId ?? ''}
            value={content}
            onChange={setContent}
            onBlur={saveContent}
            placeholder="Write your scene…"
            onUndo={undo}
            onRedo={redo}
            canUndo={canUndo}
            canRedo={canRedo}
          />
        </main>

        <aside className="flex min-h-0 flex-col border-l border-border bg-elevated">
          <div className="border-b border-border bg-bg px-4 py-3 text-[11px] font-bold tracking-widest text-muted uppercase">
            Context
          </div>
          <div className="flex-1 overflow-auto p-2">
            {notes.length === 0 ? (
              <p className="p-2 text-[13px] leading-normal text-muted">
                Select a scene with tagged characters to see relationship and background notes.
                {isFull ? ' Try the opening wedding sequence in The Godfather sample.' : ''}
              </p>
            ) : (
              notes.map((note) => (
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
                    className="mt-2 rounded-md border border-border bg-elevated px-2 py-1 text-[11px] text-muted"
                    onClick={() => dismissNote(note.noteKey)}
                  >
                    Dismiss
                  </button>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
      )}
    </div>
  )
}
