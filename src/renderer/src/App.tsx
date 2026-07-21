import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { Edition, EditionLimits, NarrativeBlock, ProjectFormat, ProjectSnapshot, RecentProjectEntry, SampleProjectId, SideNote, Character, DirectionalBondArc } from '@shared/types'
import { SAMPLE_PROJECTS } from '@shared/types'
import { storyTimeToLabel } from '@shared/story-time'
import { screenplayScenes, insertScreenplayScene, removeScreenplayScene, charactersByScreenplayScene, findCharacterByCue } from '@shared/screenplay/scenes'
import { parseScreenplayContent } from '@shared/screenplay/serialize'
import { type ScreenplayElement } from '@shared/screenplay/types'
import { getStoredTheme, toggleTheme, type Theme } from './theme'
import { useUndoRedo } from './hooks/useUndoRedo'
import NewProjectDialog from './NewProjectDialog'
import { formatLabel } from '@shared/project-formats'
import Home from './Home'
import ProjectLoadingOverlay from './ProjectLoadingOverlay'
import { ScriptPanelSidebar, ScriptToolsSidebar, type ScriptSidebarTab } from './ScriptSidebar'
import BibleEditor, {
  BondEditorPanel,
  CharacterEditorPanel,
  newBond,
  newCharacter
} from './BibleEditor'
import RichTextEditor, { type RichTextEditorHandle } from './editor/RichTextEditor'
import ScreenplayEditor, { type ScreenplayEditorHandle } from './editor/ScreenplayEditor'
import ScreenplayToolbar from './editor/ScreenplayToolbar'
import UndoRedoButtons from './editor/UndoRedoButtons'
import { ResizableColumns } from './ResizableColumns'
import AiSettingsDialog from './AiSettingsDialog'
import AiRewriteDialog from './AiRewriteDialog'
import AiUpgradeDialog from './AiUpgradeDialog'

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

function bibleMutationErrorMessage(error: string): string {
  switch (error) {
    case 'DEMO_LIMIT_CHARACTERS':
      return 'Demo allows up to 10 characters. Upgrade to Full for unlimited.'
    case 'DEMO_LIMIT_MOTIVES':
      return 'Demo allows up to 2 motives per character.'
    case 'DEMO_LIMIT_BONDS':
      return 'Demo allows up to 5 relationship pairs.'
    case 'INVALID_NAME':
      return 'Character name is required.'
    case 'INVALID_BOND':
      return 'Pick two different characters for a relationship.'
    default:
      return 'Could not save changes.'
  }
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
      className={`${btnSm} inline-flex items-center justify-center px-2 leading-none`}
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
  onImportScript,
  onExport,
  onUnlockFull,
  onAiSettings,
  isFull,
  disabled = false
}: {
  onHome?: () => void
  onNew: () => void
  onOpen: () => void
  onClose?: () => void
  onImportScript?: () => void
  onExport?: () => void
  onUnlockFull?: () => void
  onAiSettings?: () => void
  isFull?: boolean
  disabled?: boolean
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-1 [app-region:no-drag]">
      {onHome && (
        <button type="button" className={btnSm} onClick={onHome} disabled={disabled}>
          Home
        </button>
      )}
      <button type="button" className={btnSm} onClick={onNew} disabled={disabled}>
        New
      </button>
      <button type="button" className={btnSm} onClick={onOpen} disabled={disabled}>
        Open
      </button>
      {onImportScript && (
        <button type="button" className={btnSm} onClick={onImportScript}>
          Import script
        </button>
      )}
      {isFull && onExport ? (
        <button type="button" className={btnSm} onClick={onExport}>
          Export
        </button>
      ) : onUnlockFull ? (
        <button type="button" className={btnSm} onClick={onUnlockFull}>
          Upgrade
        </button>
      ) : null}
      {onAiSettings ? (
        <button type="button" className={btnSm} onClick={onAiSettings}>
          AI
        </button>
      ) : null}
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
  const [focusedCharacterCue, setFocusedCharacterCue] = useState<string | null>(null)
  const [focusedLineId, setFocusedLineId] = useState<string | null>(null)
  const [scriptSidebarTab, setScriptSidebarTab] = useState<ScriptSidebarTab>('outline')
  const [bibleSelectedCharacterId, setBibleSelectedCharacterId] = useState<string | null>(null)
  const [bibleSelectedBondId, setBibleSelectedBondId] = useState<string | null>(null)
  const [bibleDraftCharacter, setBibleDraftCharacter] = useState<Character | null>(null)
  const [bibleDraftBond, setBibleDraftBond] = useState<DirectionalBondArc | null>(null)
  const [projectLoading, setProjectLoading] = useState<string | null>(null)
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false)
  const [aiRewriteOpen, setAiRewriteOpen] = useState(false)
  const [aiUpgradeOpen, setAiUpgradeOpen] = useState(false)
  const [aiSelection, setAiSelection] = useState('')
  const clearBibleSelection = useCallback(() => {
    setBibleSelectedCharacterId(null)
    setBibleSelectedBondId(null)
    setBibleDraftCharacter(null)
    setBibleDraftBond(null)
  }, [])

  const handleScriptSidebarTabChange = useCallback(
    (tab: ScriptSidebarTab) => {
      setScriptSidebarTab(tab)
      if (tab !== 'bible') clearBibleSelection()
    },
    [clearBibleSelection]
  )

  const handleSelectBibleCharacter = useCallback((id: string) => {
    setBibleSelectedBondId(null)
    setBibleDraftBond(null)
    setBibleDraftCharacter(null)
    setBibleSelectedCharacterId(id)
  }, [])

  const handleSelectBibleBond = useCallback((id: string) => {
    setBibleSelectedCharacterId(null)
    setBibleDraftCharacter(null)
    setBibleDraftBond(null)
    setBibleSelectedBondId(id)
  }, [])

  const handleAddBibleCharacter = useCallback(() => {
    const draft = newCharacter()
    setBibleSelectedBondId(null)
    setBibleDraftBond(null)
    setBibleDraftCharacter(draft)
    setBibleSelectedCharacterId(draft.id)
  }, [])

  const handleAddBibleBond = useCallback(() => {
    if (!project) return
    const draft = newBond(project.characters[0]?.id ?? '', project.characters[1]?.id ?? '')
    setBibleSelectedCharacterId(null)
    setBibleDraftCharacter(null)
    setBibleDraftBond(draft)
    setBibleSelectedBondId(draft.id)
  }, [project])

  const bibleEditingActive =
    scriptSidebarTab === 'bible' && (bibleSelectedCharacterId !== null || bibleSelectedBondId !== null)

  const clearScrollToLine = useCallback(() => setScrollToLineId(null), [])
  const scriptEditorRef = useRef<ScreenplayEditorHandle>(null)
  const richTextEditorRef = useRef<RichTextEditorHandle>(null)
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

  const runWithProjectLoading = useCallback(
    async (message: string, action: () => Promise<void>) => {
      setProjectLoading(message)
      try {
        await action()
      } finally {
        setProjectLoading(null)
      }
    },
    []
  )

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
        setFocusedCharacterCue(null)
        setFocusedLineId(null)
        setScriptSidebarTab('outline')
        clearBibleSelection()
        await refreshNotes(scene.id)
      } else {
        setSelectedBlockId(null)
        resetContent('')
        setNotes([])
      }
    },
    [refreshNotes, clearBibleSelection, resetContent]
  )

  const clearProject = useCallback(() => {
    setProject(null)
    setSelectedBlockId(null)
    resetContent('')
    setNotes([])
    setSelectedSceneLineId(null)
    setScrollToLineId(null)
    setFocusedScreenplayElement(null)
    setFocusedCharacterCue(null)
    setFocusedLineId(null)
    setScriptSidebarTab('outline')
    clearBibleSelection()
    setNewProjectOpen(false)
  }, [clearBibleSelection, resetContent])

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
    setFocusedCharacterCue(null)
    setFocusedLineId(null)
    await refreshNotes(block.id)
  }

  const selectScriptScene = (lineId: string) => {
    setSelectedSceneLineId(lineId)
    setScrollToLineId(lineId)
  }

  const handleVisibleSceneChange = useCallback((lineId: string) => {
    setSelectedSceneLineId(lineId)
  }, [])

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

  const handleSaveCharacter = async (character: Character): Promise<Character | null> => {
    const result = await window.storyCreator.project.saveCharacter(character)
    if (!result) {
      alert('Could not save character. Try reopening the project.')
      return null
    }
    if ('error' in result) {
      alert(bibleMutationErrorMessage(result.error))
      return null
    }
    setProject(result.snapshot)
    return result.snapshot.characters.find((c) => c.id === character.id) ?? null
  }

  const handleDeleteCharacter = async (id: string): Promise<boolean> => {
    const result = await window.storyCreator.project.deleteCharacter(id)
    if (!result) return false
    setProject(result.snapshot)
    return true
  }

  const handleSaveBond = async (bond: DirectionalBondArc): Promise<boolean> => {
    const result = await window.storyCreator.project.saveBond(bond)
    if (!result) return false
    if ('error' in result) {
      alert(bibleMutationErrorMessage(result.error))
      return false
    }
    setProject(result.snapshot)
    return true
  }

  const handleDeleteBond = async (id: string): Promise<boolean> => {
    const result = await window.storyCreator.project.deleteBond(id)
    if (!result) return false
    setProject(result.snapshot)
    return true
  }

  const handleDeleteBibleCharacter = async (id: string): Promise<boolean> => {
    if (bibleDraftCharacter?.id === id) {
      clearBibleSelection()
      return true
    }
    const ok = await handleDeleteCharacter(id)
    if (ok && bibleSelectedCharacterId === id) clearBibleSelection()
    return ok
  }

  const handleDeleteBibleBond = async (id: string): Promise<boolean> => {
    if (bibleDraftBond?.id === id) {
      clearBibleSelection()
      return true
    }
    const ok = await handleDeleteBond(id)
    if (ok && bibleSelectedBondId === id) clearBibleSelection()
    return ok
  }

  const handleSaveBibleCharacter = async (character: Character): Promise<Character | null> => {
    const saved = await handleSaveCharacter(character)
    if (saved) setBibleDraftCharacter(null)
    return saved
  }

  const handleSaveBibleBond = async (bond: DirectionalBondArc): Promise<boolean> => {
    const ok = await handleSaveBond(bond)
    if (ok) setBibleDraftBond(null)
    return ok
  }

  const createProject = async (title: string, format: ProjectFormat) => {
    await runWithProjectLoading(`Creating ${title}…`, async () => {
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
    })
  }

  const handleOpen = async () => {
    await runWithProjectLoading('Opening project…', async () => {
      const result = await window.storyCreator.project.open()
      if (!result) return
      await applyProject(result.snapshot)
    })
  }

  const handleOpenRecent = async (entry: RecentProjectEntry) => {
    await runWithProjectLoading(`Opening ${entry.title}…`, async () => {
      const result = await window.storyCreator.project.openPath(entry.path)
      if (!result) return
      if ('error' in result) {
        alert('That project folder could not be found. It may have been moved or deleted.')
        return
      }
      await applyProject(result.snapshot)
    })
  }

  const handleOpenSample = async (id: SampleProjectId) => {
    const sampleTitle = SAMPLE_PROJECTS.find((sample) => sample.id === id)?.title ?? 'sample'
    await runWithProjectLoading(`Opening ${sampleTitle}…`, async () => {
      const result = await window.storyCreator.project.openSample(id)
      if (!result) return
      if ('error' in result) {
        alert('Movie scripts require Full edition. Try the Alice & Bob novel sample, or upgrade.')
        return
      }
      await applyProject(result.snapshot)
    })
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
  const canUseAi = isFull && (limits?.canUseAi ?? true)
  const isScript = project?.meta.format === 'script'
  const scriptScenes = useMemo(
    () => (isScript ? screenplayScenes(content) : []),
    [isScript, content]
  )
  const activeScriptScene = scriptScenes.find((s) => s.lineId === selectedSceneLineId)
  const scriptSceneCharacters = useMemo(
    () =>
      isScript && project
        ? charactersByScreenplayScene(content, project.characters)
        : new Map<string, string[]>(),
    [isScript, content, project]
  )
  const activeSceneCharacters = activeScriptScene
    ? scriptSceneCharacters.get(activeScriptScene.lineId) ?? []
    : []
  const resolvedCharacterCue = useMemo(() => {
    if (focusedScreenplayElement !== 'character') return null

    if (focusedCharacterCue !== null && focusedCharacterCue.trim()) {
      return focusedCharacterCue
    }

    if (focusedLineId) {
      const line = parseScreenplayContent(content).lines.find((l) => l.id === focusedLineId)
      if (line?.element === 'character' && line.text.trim()) {
        return line.text
      }
    }

    return focusedCharacterCue ?? ''
  }, [content, focusedCharacterCue, focusedLineId, focusedScreenplayElement])

  const activeCharacter = useMemo(() => {
    if (focusedScreenplayElement !== 'character' || !project) return null
    if (!resolvedCharacterCue?.trim()) return null
    return findCharacterByCue(resolvedCharacterCue, project.characters)
  }, [focusedScreenplayElement, project, resolvedCharacterCue])

  useEffect(() => {
    if (!isScript || scriptScenes.length === 0) return
    if (!selectedSceneLineId || !scriptScenes.some((s) => s.lineId === selectedSceneLineId)) {
      setSelectedSceneLineId(scriptScenes[0]!.lineId)
    }
  }, [isScript, scriptScenes, selectedSceneLineId])

  const projectLoadingActive = projectLoading !== null

  const aiContextNotes = useMemo(
    () => notes.map((note) => `${note.title}: ${note.body}`),
    [notes]
  )

  const openAiSettings = useCallback(() => {
    if (!canUseAi) {
      setAiUpgradeOpen(true)
      return
    }
    setAiSettingsOpen(true)
  }, [canUseAi])

  const openAiRewrite = useCallback(() => {
    if (!canUseAi) {
      setAiUpgradeOpen(true)
      return
    }
    const selection = isScript
      ? scriptEditorRef.current?.getSelectionText() ?? null
      : richTextEditorRef.current?.getSelectionText() ?? null
    if (!selection) {
      alert('Select some text to edit with AI.')
      return
    }
    setAiSelection(selection)
    setAiRewriteOpen(true)
  }, [canUseAi, isScript])

  const handleAiAccept = useCallback(
    (text: string) => {
      if (isScript) {
        scriptEditorRef.current?.replaceSelection(text)
      } else {
        richTextEditorRef.current?.replaceSelection(text)
      }
      setAiRewriteOpen(false)
    },
    [isScript]
  )

  if (!project) {
    return (
      <>
        <div className="flex h-full flex-col">
          <header className="flex items-center justify-between gap-4 border-b border-border bg-elevated px-5 py-3 [app-region:drag]">
            <div className="flex min-w-0 items-center gap-3 [app-region:drag]">
              <h1 className="m-0 truncate text-sm font-semibold tracking-wide">Story Creator</h1>
              <ProjectMenu
                disabled={projectLoadingActive}
                onNew={() => setNewProjectOpen(true)}
                onOpen={handleOpen}
                onUnlockFull={unlockFull}
                onAiSettings={openAiSettings}
                isFull={isFull}
              />
            </div>
            <TitlebarActions>
              <EditionBadge edition={edition} />
              <button type="button" className={btnSm} onClick={openAiSettings}>
                AI
              </button>
            </TitlebarActions>
          </header>
          <Home
            edition={edition}
            limits={limits}
            allowedFormats={limits?.allowedFormats ?? ['book']}
            loading={projectLoadingActive}
            newProjectOpen={newProjectOpen}
            onNewProjectOpen={setNewProjectOpen}
            onCreate={createProject}
            onOpen={handleOpen}
            onOpenRecent={handleOpenRecent}
            onOpenSample={handleOpenSample}
            onUnlockFull={unlockFull}
          />
        </div>
        {projectLoading && <ProjectLoadingOverlay message={projectLoading} />}
        <AiSettingsDialog open={aiSettingsOpen} onClose={() => setAiSettingsOpen(false)} />
        <AiUpgradeDialog
          open={aiUpgradeOpen}
          onClose={() => setAiUpgradeOpen(false)}
          onUpgrade={unlockFull}
        />
      </>
    )
  }

  return (
    <>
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
            disabled={projectLoadingActive}
            onHome={goHome}
            onNew={() => setNewProjectOpen(true)}
            onOpen={handleOpen}
            onAiSettings={openAiSettings}
            onUnlockFull={unlockFull}
            isFull={isFull}
          />
        </div>
        <TitlebarActions>
          <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted">
            {formatLabel(project.meta.format)}
          </span>
          <EditionBadge edition={edition} />
          <button type="button" className={btn} onClick={openAiSettings}>
            AI
          </button>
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
        <ResizableColumns
          storageKey="layout:script"
          defaultLeftWidth={280}
          defaultRightWidth={280}
          left={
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
              limits={limits}
              activeTab={scriptSidebarTab}
              onTabChange={handleScriptSidebarTabChange}
              bibleSelectedCharacterId={bibleSelectedCharacterId}
              bibleSelectedBondId={bibleSelectedBondId}
              onSelectBibleCharacter={handleSelectBibleCharacter}
              onSelectBibleBond={handleSelectBibleBond}
              onAddBibleCharacter={handleAddBibleCharacter}
              onAddBibleBond={handleAddBibleBond}
            />
          }
          center={
          <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-bg">
            <div className="screenplay-script-topbar [app-region:no-drag]">
              {bibleEditingActive ? (
                <div className="flex min-w-0 flex-1 items-center px-1">
                  <span className="text-[11px] font-bold tracking-widest text-muted uppercase">
                    Story Bible
                  </span>
                </div>
              ) : (
                <ScreenplayToolbar
                  variant="topbar"
                  activeElement={focusedScreenplayElement}
                  canUndo={canUndo}
                  canRedo={canRedo}
                  onUndo={undo}
                  onRedo={redo}
                  onPrepareAction={() => scriptEditorRef.current?.prepareToolbarAction()}
                  onSetElement={(element) => scriptEditorRef.current?.setElementOnFocused(element)}
                  showAiButton
                  onAiEdit={openAiRewrite}
                />
              )}
              <div className="screenplay-script-topbar__actions">
                <button type="button" className={btnSm} onClick={openAiSettings}>
                  AI
                </button>
                <ProjectMenu
                  disabled={projectLoadingActive}
                  onHome={goHome}
                  onNew={() => setNewProjectOpen(true)}
                  onOpen={handleOpen}
                  onImportScript={handleImportScript}
                  onExport={handleExport}
                  onUnlockFull={unlockFull}
                  onAiSettings={openAiSettings}
                  isFull={isFull}
                />
                <ThemeToggle />
              </div>
            </div>
            {bibleEditingActive && bibleSelectedCharacterId ? (
              <div className="min-h-0 flex-1 overflow-auto bg-bg">
                <CharacterEditorPanel
                  project={project}
                  limits={limits}
                  characterId={bibleSelectedCharacterId}
                  draftCharacter={bibleDraftCharacter}
                  onSaveCharacter={handleSaveBibleCharacter}
                  onDeleteCharacter={handleDeleteBibleCharacter}
                />
              </div>
            ) : bibleEditingActive && bibleSelectedBondId ? (
              <div className="min-h-0 flex-1 overflow-auto bg-bg">
                <BondEditorPanel
                  project={project}
                  bondId={bibleSelectedBondId}
                  draftBond={bibleDraftBond}
                  onSaveBond={handleSaveBibleBond}
                  onDeleteBond={handleDeleteBibleBond}
                />
              </div>
            ) : scriptSidebarTab === 'bible' ? (
              <div className="flex min-h-0 flex-1 items-center justify-center p-8 text-center text-[13px] text-muted">
                Select a character or relationship from the Bible sidebar, or add a new one.
              </div>
            ) : (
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
                scrollToLineId={scrollToLineId}
                onSceneFocus={setSelectedSceneLineId}
                onVisibleSceneChange={handleVisibleSceneChange}
                onScrollToLineHandled={clearScrollToLine}
                onFocusedElementChange={setFocusedScreenplayElement}
                onFocusedCharacterCue={setFocusedCharacterCue}
                onFocusedLineIdChange={setFocusedLineId}
              />
            )}
          </main>
          }
          right={
          <ScriptToolsSidebar
            projectTitle={project.meta.title}
            limits={limits}
            isFull={isFull}
            activeScriptScene={activeScriptScene}
            activeSceneCharacters={activeSceneCharacters}
            activeCharacter={activeCharacter}
            activeCharacterCue={resolvedCharacterCue}
            isCharacterFocused={focusedScreenplayElement === 'character'}
          />
          }
        />
      ) : (
      <ResizableColumns
        storageKey="layout:book"
        defaultLeftWidth={260}
        defaultRightWidth={300}
        left={
        <aside className="flex h-full min-h-0 flex-col bg-elevated">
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
            <BibleEditor
              project={project}
              limits={limits}
              showEvents={isFull}
              onSaveCharacter={handleSaveCharacter}
              onDeleteCharacter={handleDeleteCharacter}
              onSaveBond={handleSaveBond}
              onDeleteBond={handleDeleteBond}
            />
          </div>
        </aside>
        }
        center={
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
            ref={richTextEditorRef}
            blockId={selectedBlockId ?? ''}
            value={content}
            onChange={setContent}
            onBlur={saveContent}
            placeholder="Write your scene…"
            onUndo={undo}
            onRedo={redo}
            canUndo={canUndo}
            canRedo={canRedo}
            showAiButton
            onAiEdit={openAiRewrite}
          />
        </main>
        }
        right={
        <aside className="flex h-full min-h-0 flex-col bg-elevated">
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
        }
      />
      )}
    </div>
    {projectLoading && <ProjectLoadingOverlay message={projectLoading} />}
    <AiSettingsDialog open={aiSettingsOpen} onClose={() => setAiSettingsOpen(false)} />
    <AiUpgradeDialog
      open={aiUpgradeOpen}
      onClose={() => setAiUpgradeOpen(false)}
      onUpgrade={unlockFull}
    />
    {selectedBlockId && (
      <AiRewriteDialog
        open={aiRewriteOpen}
        blockId={selectedBlockId}
        sceneTitle={selected?.title}
        selection={aiSelection}
        contextNotes={aiContextNotes}
        onClose={() => setAiRewriteOpen(false)}
        onAccept={handleAiAccept}
        onOpenSettings={() => {
          setAiRewriteOpen(false)
          setAiSettingsOpen(true)
        }}
      />
    )}
    </>
  )
}
