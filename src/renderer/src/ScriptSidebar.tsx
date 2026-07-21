import { useEffect, useRef } from 'react'
import type { Character, EditionLimits, ProjectSnapshot, SideNote } from '@shared/types'
import { storyTimeToLabel } from '@shared/story-time'
import type { ScreenplaySceneRef } from '@shared/screenplay/scenes'
import { formatCharacterCueForDisplay } from '@shared/screenplay/scenes'
import { formatRealName } from '@shared/screenplay/character-name'
import { BibleSidebarLists } from './BibleEditor'

const btnSm = 'rounded-lg border border-border bg-hover px-2.5 py-1 text-xs text-text hover:border-accent'

export type ScriptSidebarTab = 'outline' | 'bible' | 'context'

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
  limits: EditionLimits | null
  activeTab: ScriptSidebarTab
  onTabChange: (tab: ScriptSidebarTab) => void
  bibleSelectedCharacterId: string | null
  bibleSelectedBondId: string | null
  onSelectBibleCharacter: (id: string) => void
  onSelectBibleBond: (id: string) => void
  onAddBibleCharacter: () => void
  onAddBibleBond: () => void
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
  limits,
  activeTab,
  onTabChange,
  bibleSelectedCharacterId,
  bibleSelectedBondId,
  onSelectBibleCharacter,
  onSelectBibleBond,
  onAddBibleCharacter,
  onAddBibleBond
}: ScriptPanelSidebarProps) {
  return (
    <aside className="flex h-full min-h-0 w-full flex-col bg-elevated">
      <div className="flex shrink-0 border-b border-border" role="tablist">
        {(['outline', 'bible', 'context'] as const).map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            className={`${tabBtn} ${activeTab === id ? tabActive : tabIdle}`}
            onClick={() => onTabChange(id)}
          >
            {id === 'outline' ? 'Outline' : id === 'bible' ? 'Bible' : 'Context'}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-2" role="tabpanel">
        {activeTab === 'outline' && (
          <OutlinePanel
            scriptScenes={scriptScenes}
            selectedSceneLineId={selectedSceneLineId}
            onSelectScene={onSelectScene}
            onAddScene={onAddScene}
            onRemoveScene={onRemoveScene}
          />
        )}
        {activeTab === 'bible' && (
          <BibleSidebarLists
            project={project}
            limits={limits}
            showEvents={isFull}
            selectedCharacterId={bibleSelectedCharacterId}
            selectedBondId={bibleSelectedBondId}
            onSelectCharacter={onSelectBibleCharacter}
            onSelectBond={onSelectBibleBond}
            onAddCharacter={onAddBibleCharacter}
            onAddBond={onAddBibleBond}
          />
        )}
        {activeTab === 'context' && (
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
  activeCharacter?: Character | null
  activeCharacterCue?: string | null
  isCharacterFocused?: boolean
}

/** Right sidebar — project info, scene info, focused character. */
export function ScriptToolsSidebar({
  projectTitle,
  limits,
  isFull,
  activeScriptScene,
  activeSceneCharacters,
  activeCharacter,
  activeCharacterCue,
  isCharacterFocused = false
}: ScriptToolsSidebarProps) {
  return (
    <aside className="flex h-full min-h-0 w-full flex-col bg-elevated">
      <div className="min-h-0 flex-1 space-y-3 overflow-auto p-3">
        <div className="border-b border-border pb-3">
          <h2 className="m-0 text-sm font-semibold tracking-wide text-text">{projectTitle}</h2>
        </div>

        {isCharacterFocused && (
          <CharacterDetailPanel character={activeCharacter} cue={activeCharacterCue ?? ''} />
        )}

        <div className="space-y-1 border-t border-border pt-3">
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
      </div>
    </aside>
  )
}

function CharacterDetailPanel({
  character,
  cue
}: {
  character?: Character | null
  cue: string
}) {
  const displayName = formatCharacterCueForDisplay(cue) || cue.trim() || 'Unnamed character'

  return (
    <div className="space-y-2 border-t border-border pt-3">
      <span className="text-[10px] font-bold tracking-widest text-muted uppercase">Character</span>
      {character ? (
        <div className="rounded-app border border-border bg-bg p-3">
          <p className="m-0 text-[13px] font-semibold text-text">{character.name}</p>
          {formatRealName(character.realName) &&
            formatRealName(character.realName) !== character.name && (
              <p className="m-0 mt-1 text-[11px] text-muted">
                Legal name: {formatRealName(character.realName)}
              </p>
            )}
          {character.description && (
            <p className="m-0 mt-1 text-[12px] leading-snug text-muted">{character.description}</p>
          )}
          {(character.background.aliases?.length ?? 0) > 0 && (
            <p className="m-0 mt-1 text-[11px] text-muted">
              Aliases: {character.background.aliases!.join(', ')}
            </p>
          )}
          {character.lifecycle.ageAtStoryStart && (
            <p className="m-0 mt-1.5 text-[11px] text-muted">
              Age {character.lifecycle.ageAtStoryStart.years} at Day 0
            </p>
          )}
          {character.background.tags.length > 0 && (
            <div className="mt-2">
              {character.background.tags.map((tag) => (
                <span
                  key={tag}
                  className="mt-1 mr-1 inline-block rounded bg-hover px-1.5 py-0.5 text-[10px]"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
          {character.background.motives?.map((motive) => (
            <p key={motive.id} className="m-0 mt-2 text-xs leading-snug text-muted italic">
              {motive.summary}
            </p>
          ))}
          {character.background.narrative && (
            <p className="m-0 mt-2 text-[12px] leading-normal text-muted">
              {character.background.narrative}
            </p>
          )}
        </div>
      ) : (
        <div className="rounded-app border border-border bg-bg p-3">
          <p className="m-0 text-[13px] font-semibold text-text">{displayName}</p>
          <p className="m-0 mt-1 text-[12px] leading-snug text-muted">
            Not in the story bible yet.
          </p>
        </div>
      )}
    </div>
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
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!selectedSceneLineId || !listRef.current) return
    const selected = listRef.current.querySelector<HTMLElement>(
      `[data-scene-line-id="${selectedSceneLineId}"]`
    )
    selected?.scrollIntoView({ block: 'nearest' })
  }, [selectedSceneLineId])

  return (
    <div ref={listRef}>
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
              data-scene-line-id={scene.lineId}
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
