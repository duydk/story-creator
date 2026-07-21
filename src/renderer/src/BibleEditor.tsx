import { useEffect, useState } from 'react'
import type {
  BackgroundTag,
  Character,
  DirectionalBondArc,
  EditionLimits,
  ProjectSnapshot
} from '@shared/types'
import { CHARACTER_GENDER_LABELS, CHARACTER_GENDERS } from '@shared/types'
import { formatBondSummary } from '@shared/bonds/relation-roles'
import {
  computeCharacterDisplayName,
  characterHasIdentity,
  formatRealName,
  normalizeCharacter
} from '@shared/screenplay/character-name'
import { BondTransitionTimeline } from './BondTransitionTimeline'

const btnSm =
  'rounded-lg border border-border bg-hover px-2.5 py-1 text-xs text-text hover:border-accent disabled:cursor-not-allowed disabled:opacity-50'
const btnPrimary =
  'rounded-lg border border-accent bg-accent px-2.5 py-1 text-xs font-semibold text-on-accent hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50'
const btnDanger =
  'rounded-lg border border-border px-2.5 py-1 text-xs text-danger hover:border-danger-border'
const fieldLabel = 'mb-1 block text-[10px] font-semibold tracking-wide text-muted uppercase'
const fieldInput =
  'w-full rounded-lg border border-border bg-bg px-2 py-1.5 text-[13px] text-text outline-none focus:border-accent'
const fieldTextarea = `${fieldInput} min-h-[56px] resize-y`

const BACKGROUND_TAGS: BackgroundTag[] = [
  'orphan',
  'no_parental_love',
  'abandoned',
  'bullied',
  'abused',
  'outcast',
  'wealthy',
  'noble_born',
  'sheltered',
  'naive_to_hardship'
]

function tagLabel(tag: string): string {
  return tag.replace(/_/g, ' ')
}

export function newCharacter(): Character {
  return {
    id: crypto.randomUUID(),
    type: 'character',
    name: '',
    realName: { first: '', last: '' },
    lifecycle: { storyEntrance: { kind: 'relative', day: 0 } },
    background: { tags: [], aliases: [], preferredAlias: null, motives: [] }
  }
}

export function newBond(fromId = '', toId = ''): DirectionalBondArc {
  return {
    id: crypto.randomUUID(),
    fromId,
    toId,
    initialAttributes: [],
    transitions: []
  }
}

export type BibleSidebarSubtab = 'characters' | 'events' | 'relationships'

export interface BibleSidebarListsProps {
  project: ProjectSnapshot
  limits: EditionLimits | null
  showEvents?: boolean
  selectedCharacterId: string | null
  selectedBondId: string | null
  onSelectCharacter: (id: string) => void
  onSelectBond: (id: string) => void
  onAddCharacter: () => void
  onAddBond: () => void
}

const bibleSubTabBtn =
  'flex-1 border-b-2 px-1 py-2 text-[10px] font-semibold tracking-wide uppercase transition-colors'
const bibleSubTabActive = 'border-accent text-accent'
const bibleSubTabIdle = 'border-transparent text-muted hover:text-text'

/** Left sidebar — bible subtabs for characters, events, and relationships. */
export function BibleSidebarLists({
  project,
  limits,
  showEvents = true,
  selectedCharacterId,
  selectedBondId,
  onSelectCharacter,
  onSelectBond,
  onAddCharacter,
  onAddBond
}: BibleSidebarListsProps) {
  const canAddCharacter = !limits || project.characters.length < limits.maxCharacters
  const canAddBond = !limits || project.bonds.length < limits.maxBondPairs

  const [subtab, setSubtab] = useState<BibleSidebarSubtab>(() => {
    if (selectedBondId) return 'relationships'
    return 'characters'
  })

  useEffect(() => {
    if (selectedBondId) setSubtab('relationships')
    else if (selectedCharacterId) setSubtab('characters')
  }, [selectedBondId, selectedCharacterId])

  const subtabs: { id: BibleSidebarSubtab; label: string }[] = [
    { id: 'characters', label: 'Character' },
    ...(showEvents ? [{ id: 'events' as const, label: 'Events' }] : []),
    { id: 'relationships', label: 'Relationship' }
  ]

  return (
    <div className="flex min-h-0 flex-col">
      <div className="mb-2 flex shrink-0 border-b border-border" role="tablist" aria-label="Bible sections">
        {subtabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={subtab === tab.id}
            className={`${bibleSubTabBtn} ${subtab === tab.id ? bibleSubTabActive : bibleSubTabIdle}`}
            onClick={() => setSubtab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1" role="tabpanel">
        {subtab === 'characters' && (
          <div>
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                className={btnSm}
                disabled={!canAddCharacter}
                onClick={onAddCharacter}
                title="Add character"
              >
                +
              </button>
            </div>
            <ul className="m-0 list-none p-0">
              {project.characters.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    className={`w-full border-b border-border px-2 py-2 text-left text-[13px] ${
                      selectedCharacterId === c.id && !selectedBondId
                        ? 'bg-accent-soft text-accent'
                        : 'hover:bg-hover'
                    }`}
                    onClick={() => onSelectCharacter(c.id)}
                  >
                    <strong>{c.name}</strong>
                    {formatRealName(c.realName) && formatRealName(c.realName) !== c.name && (
                      <span className="mt-0.5 block text-[10px] text-muted">
                        Legal: {formatRealName(c.realName)}
                      </span>
                    )}
                    {c.lifecycle.ageAtStoryStart && (
                      <span className="text-[11px] text-muted">
                        {' '}
                        · age {c.lifecycle.ageAtStoryStart.years}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {subtab === 'events' && showEvents && (
          <div>
            {project.events.length === 0 ? (
              <p className="m-0 px-1 text-[12px] text-muted">No events yet.</p>
            ) : (
              <ul className="m-0 list-none p-0">
                {project.events.map((e) => (
                  <li key={e.id} className="border-b border-border px-2 py-2 text-[13px]">
                    <strong>{e.name}</strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {subtab === 'relationships' && (
          <div>
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                className={btnSm}
                disabled={project.characters.length < 2 || !canAddBond}
                onClick={onAddBond}
                title="Add relationship"
              >
                +
              </button>
            </div>
            {project.characters.length < 2 && (
              <p className="m-0 mb-2 px-1 text-[12px] text-muted">Add at least two characters first.</p>
            )}
            <ul className="m-0 list-none p-0">
              {project.bonds.map((b) => {
                const from = project.characters.find((c) => c.id === b.fromId)?.name ?? '?'
                const to = project.characters.find((c) => c.id === b.toId)?.name ?? '?'
                return (
                  <li key={b.id}>
                    <button
                      type="button"
                      className={`w-full border-b border-border px-2 py-2 text-left text-[13px] ${
                        selectedBondId === b.id ? 'bg-accent-soft text-accent' : 'hover:bg-hover'
                      }`}
                      onClick={() => onSelectBond(b.id)}
                    >
                      <strong>
                        {from} → {to}
                      </strong>
                      {formatBondSummary(b) && (
                        <span className="mt-1 block text-[10px] text-muted">{formatBondSummary(b)}</span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}

export interface CharacterEditorPanelProps {
  project: ProjectSnapshot
  limits: EditionLimits | null
  characterId: string
  draftCharacter?: Character | null
  onSaveCharacter: (character: Character) => Promise<Character | null>
  onDeleteCharacter: (id: string) => Promise<boolean>
  compact?: boolean
}

/** Center pane — full character editor. */
export function CharacterEditorPanel({
  project,
  limits,
  characterId,
  draftCharacter,
  onSaveCharacter,
  onDeleteCharacter,
  compact = false
}: CharacterEditorPanelProps) {
  const [characterDraft, setCharacterDraft] = useState<Character | null>(null)
  const [saving, setSaving] = useState(false)
  const maxMotives = limits?.maxMotivesPerCharacter ?? 2

  useEffect(() => {
    if (draftCharacter?.id === characterId) {
      setCharacterDraft(structuredClone(draftCharacter))
      return
    }
    const existing = project.characters.find((c) => c.id === characterId)
    setCharacterDraft(existing ? structuredClone(existing) : null)
  }, [characterId, draftCharacter])

  const toggleTag = (tag: BackgroundTag) => {
    if (!characterDraft) return
    const tags = characterDraft.background.tags
    const next = tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag]
    setCharacterDraft({ ...characterDraft, background: { ...characterDraft.background, tags: next } })
  }

  const addMotive = () => {
    if (!characterDraft) return
    const motives = characterDraft.background.motives ?? []
    if (motives.length >= maxMotives) return
    setCharacterDraft({
      ...characterDraft,
      background: {
        ...characterDraft.background,
        motives: [...motives, { id: crypto.randomUUID(), summary: '' }]
      }
    })
  }

  const updateMotive = (id: string, summary: string) => {
    if (!characterDraft) return
    setCharacterDraft({
      ...characterDraft,
      background: {
        ...characterDraft.background,
        motives: (characterDraft.background.motives ?? []).map((m) =>
          m.id === id ? { ...m, summary } : m
        )
      }
    })
  }

  const removeMotive = (id: string) => {
    if (!characterDraft) return
    setCharacterDraft({
      ...characterDraft,
      background: {
        ...characterDraft.background,
        motives: (characterDraft.background.motives ?? []).filter((m) => m.id !== id)
      }
    })
  }

  const addAlias = () => {
    if (!characterDraft) return
    setCharacterDraft({
      ...characterDraft,
      background: {
        ...characterDraft.background,
        aliases: [...(characterDraft.background.aliases ?? []), '']
      }
    })
  }

  const updateAlias = (index: number, value: string) => {
    if (!characterDraft) return
    const aliases = [...(characterDraft.background.aliases ?? [])]
    const previous = aliases[index]
    aliases[index] = value
    let preferredAlias = characterDraft.background.preferredAlias ?? null
    if (preferredAlias === previous) {
      preferredAlias = value.trim() || null
    }
    setCharacterDraft({
      ...characterDraft,
      background: { ...characterDraft.background, aliases, preferredAlias }
    })
  }

  const removeAlias = (index: number) => {
    if (!characterDraft) return
    const aliases = [...(characterDraft.background.aliases ?? [])]
    const removed = aliases[index]
    aliases.splice(index, 1)
    let preferredAlias = characterDraft.background.preferredAlias ?? null
    if (preferredAlias === removed) preferredAlias = null
    setCharacterDraft({
      ...characterDraft,
      background: { ...characterDraft.background, aliases, preferredAlias }
    })
  }

  const setPreferredAlias = (alias: string | null) => {
    if (!characterDraft) return
    setCharacterDraft({
      ...characterDraft,
      background: { ...characterDraft.background, preferredAlias: alias }
    })
  }

  const saveCharacter = async () => {
    if (!characterDraft) return
    const { realName: _storedRealName, ...backgroundRest } = characterDraft.background
    const prepared = normalizeCharacter({
      ...characterDraft,
      realName: {
        first: characterDraft.realName.first.trim(),
        last: characterDraft.realName.last.trim()
      },
      background: {
        ...backgroundRest,
        aliases: (characterDraft.background.aliases ?? []).filter((alias) => alias.trim()),
        motives: (characterDraft.background.motives ?? []).filter((m) => m.summary.trim())
      }
    })
    if (!characterHasIdentity(prepared)) {
      alert('Enter a first or last name before saving.')
      return
    }
    setSaving(true)
    const saved = await onSaveCharacter(prepared)
    if (saved) setCharacterDraft(structuredClone(saved))
    setSaving(false)
  }

  const deleteCharacter = async () => {
    if (!characterDraft) return
    const isNew = !project.characters.some((c) => c.id === characterDraft.id)
    if (isNew) {
      await onDeleteCharacter(characterDraft.id)
      return
    }
    if (!confirm(`Delete ${characterDraft.name}? Relationships involving this character will also be removed.`)) {
      return
    }
    setSaving(true)
    await onDeleteCharacter(characterDraft.id)
    setSaving(false)
  }

  if (!characterDraft) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-[13px] text-muted">
        Character not found.
      </div>
    )
  }

  const relatedBonds = project.bonds.filter(
    (b) => b.fromId === characterDraft.id || b.toId === characterDraft.id
  )
  const displayName = computeCharacterDisplayName(
    characterDraft.realName,
    characterDraft.background.aliases ?? [],
    characterDraft.background.preferredAlias
  )
  const legalName = formatRealName(characterDraft.realName)

  return (
    <div className={`mx-auto w-full space-y-4 ${compact ? 'p-0' : 'max-w-2xl space-y-5 p-8'}`}>
      {!compact && (
        <div className="border-b border-border pb-4">
          <span className="text-[10px] font-bold tracking-widest text-muted uppercase">Story Bible</span>
          <h1 className="m-0 mt-1 text-xl font-semibold text-text">
            {displayName || 'New character'}
          </h1>
          {legalName && legalName !== displayName && (
            <p className="m-0 mt-1 text-[13px] text-muted">Legal name: {legalName}</p>
          )}
          {characterDraft.gender && (
            <p className="m-0 mt-1 text-[13px] text-muted">
              {CHARACTER_GENDER_LABELS[characterDraft.gender]}
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className={fieldLabel}>First name</span>
          <input
            className={fieldInput}
            value={characterDraft.realName.first}
            onChange={(e) =>
              setCharacterDraft({
                ...characterDraft,
                realName: { ...characterDraft.realName, first: e.target.value }
              })
            }
            placeholder="First name"
          />
        </label>
        <label className="block">
          <span className={fieldLabel}>Last name</span>
          <input
            className={fieldInput}
            value={characterDraft.realName.last}
            onChange={(e) =>
              setCharacterDraft({
                ...characterDraft,
                realName: { ...characterDraft.realName, last: e.target.value }
              })
            }
            placeholder="Last name"
          />
        </label>
      </div>
      <label className="block">
        <span className={fieldLabel}>Gender</span>
        <select
          className={fieldInput}
          value={characterDraft.gender ?? ''}
          onChange={(e) =>
            setCharacterDraft({
              ...characterDraft,
              gender: e.target.value ? (e.target.value as Character['gender']) : undefined
            })
          }
        >
          <option value="">Not specified</option>
          {CHARACTER_GENDERS.map((gender) => (
            <option key={gender} value={gender}>
              {CHARACTER_GENDER_LABELS[gender]}
            </option>
          ))}
        </select>
      </label>
      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className={fieldLabel}>Alias names</span>
          <button type="button" className={btnSm} onClick={addAlias}>
            + Alias
          </button>
        </div>
        <p className="m-0 mb-2 text-[11px] leading-snug text-muted">
          Pick which name is usually used. If none is selected, the real name is used.
        </p>
        <label className="mb-2 flex items-center gap-2 rounded-app border border-border bg-elevated px-2 py-1.5 text-[13px]">
          <input
            type="radio"
            name={`preferred-name-${characterDraft.id}`}
            checked={!characterDraft.background.preferredAlias}
            onChange={() => setPreferredAlias(null)}
          />
          <span>
            Real name
            {legalName ? `: ${legalName}` : ''}
          </span>
        </label>
        {(characterDraft.background.aliases ?? []).map((alias, index) => (
          <div key={index} className="mb-2 flex items-center gap-2">
            <input
              type="radio"
              name={`preferred-name-${characterDraft.id}`}
              checked={characterDraft.background.preferredAlias === alias}
              onChange={() => setPreferredAlias(alias)}
              disabled={!alias.trim()}
            />
            <input
              className={fieldInput}
              value={alias}
              onChange={(e) => updateAlias(index, e.target.value)}
              placeholder="Alternate name or screenplay cue"
            />
            <button
              type="button"
              className={btnDanger}
              onClick={() => removeAlias(index)}
              aria-label="Remove alias"
            >
              ×
            </button>
          </div>
        ))}
        <p className="m-0 text-[12px] text-muted">
          Usually called: <strong className="text-text">{displayName || '—'}</strong>
        </p>
      </div>
      <label className="block">
        <span className={fieldLabel}>Description</span>
        <textarea
          className={fieldTextarea}
          value={characterDraft.description ?? ''}
          onChange={(e) =>
            setCharacterDraft({ ...characterDraft, description: e.target.value || undefined })
          }
          placeholder="Short role summary"
          rows={2}
        />
      </label>
      <label className="block">
        <span className={fieldLabel}>Age at Day 0</span>
        <input
          className={`${fieldInput} max-w-[120px]`}
          type="number"
          min={0}
          value={characterDraft.lifecycle.ageAtStoryStart?.years ?? ''}
          onChange={(e) => {
            const years = e.target.value === '' ? undefined : Number(e.target.value)
            setCharacterDraft({
              ...characterDraft,
              lifecycle: {
                ...characterDraft.lifecycle,
                ageAtStoryStart: years !== undefined ? { years } : undefined
              }
            })
          }}
        />
      </label>
      <div>
        <span className={fieldLabel}>Background tags</span>
        <div className="flex flex-wrap gap-1.5">
          {BACKGROUND_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              className={`rounded px-2 py-1 text-[11px] ${
                characterDraft.background.tags.includes(tag)
                  ? 'bg-accent-soft text-accent'
                  : 'bg-hover text-muted'
              }`}
              onClick={() => toggleTag(tag)}
            >
              {tagLabel(tag)}
            </button>
          ))}
        </div>
      </div>
      <label className="block">
        <span className={fieldLabel}>Backstory</span>
        <textarea
          className={fieldTextarea}
          value={characterDraft.background.narrative ?? ''}
          onChange={(e) =>
            setCharacterDraft({
              ...characterDraft,
              background: {
                ...characterDraft.background,
                narrative: e.target.value || undefined
              }
            })
          }
          placeholder="Background notes"
          rows={5}
        />
      </label>
      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className={fieldLabel}>Motives</span>
          <button
            type="button"
            className={btnSm}
            disabled={(characterDraft.background.motives?.length ?? 0) >= maxMotives}
            onClick={addMotive}
          >
            + Motive
          </button>
        </div>
        {(characterDraft.background.motives ?? []).map((motive) => (
          <div key={motive.id} className="mb-2 flex gap-2">
            <input
              className={fieldInput}
              value={motive.summary}
              onChange={(e) => updateMotive(motive.id, e.target.value)}
              placeholder="What drives this character?"
            />
            <button
              type="button"
              className={btnDanger}
              onClick={() => removeMotive(motive.id)}
              aria-label="Remove motive"
            >
              ×
            </button>
          </div>
        ))}
      </div>

      {relatedBonds.length > 0 && (
        <div>
          <span className={fieldLabel}>Relationships</span>
          <ul className="m-0 list-none space-y-1 p-0">
            {relatedBonds.map((b) => {
              const from = project.characters.find((c) => c.id === b.fromId)?.name ?? '?'
              const to = project.characters.find((c) => c.id === b.toId)?.name ?? '?'
              return (
                <li key={b.id} className="rounded-app border border-border bg-elevated px-3 py-2 text-[13px]">
                  <strong>
                    {from} → {to}
                  </strong>
                  {formatBondSummary(b) && (
                    <span className="mt-1 block text-[11px] text-muted">{formatBondSummary(b)}</span>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}

      <div className="flex gap-2 border-t border-border pt-4">
        <button
          type="button"
          className={btnPrimary}
          disabled={saving || !displayName.trim()}
          onClick={saveCharacter}
        >
          Save
        </button>
        <button type="button" className={btnDanger} disabled={saving} onClick={deleteCharacter}>
          Delete
        </button>
      </div>
    </div>
  )
}

export interface BondEditorPanelProps {
  project: ProjectSnapshot
  bondId: string
  draftBond?: DirectionalBondArc | null
  onSaveBond: (bond: DirectionalBondArc) => Promise<boolean>
  onDeleteBond: (id: string) => Promise<boolean>
  compact?: boolean
}

/** Center pane — relationship editor. */
export function BondEditorPanel({
  project,
  bondId,
  draftBond,
  onSaveBond,
  onDeleteBond,
  compact = false
}: BondEditorPanelProps) {
  const [bondDraft, setBondDraft] = useState<DirectionalBondArc | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (draftBond?.id === bondId) {
      setBondDraft(structuredClone(draftBond))
      return
    }
    const existing = project.bonds.find((b) => b.id === bondId)
    setBondDraft(existing ? structuredClone(existing) : null)
  }, [bondId, draftBond])

  const saveBond = async () => {
    if (!bondDraft || !bondDraft.fromId || !bondDraft.toId || bondDraft.fromId === bondDraft.toId) return
    setSaving(true)
    const ok = await onSaveBond(bondDraft)
    if (ok) setBondDraft(structuredClone(bondDraft))
    setSaving(false)
  }

  const deleteBond = async () => {
    if (!bondDraft) return
    const isNew = !project.bonds.some((b) => b.id === bondDraft.id)
    if (isNew) {
      await onDeleteBond(bondDraft.id)
      return
    }
    if (!confirm('Delete this relationship?')) return
    setSaving(true)
    await onDeleteBond(bondDraft.id)
    setSaving(false)
  }

  if (!bondDraft) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-[13px] text-muted">
        Relationship not found.
      </div>
    )
  }

  const fromName = project.characters.find((c) => c.id === bondDraft.fromId)?.name
  const toName = project.characters.find((c) => c.id === bondDraft.toId)?.name

  return (
    <div className={`mx-auto w-full space-y-4 ${compact ? 'p-0' : 'max-w-2xl space-y-5 p-8'}`}>
      {!compact && (
        <div className="border-b border-border pb-4">
          <span className="text-[10px] font-bold tracking-widest text-muted uppercase">Story Bible</span>
          <h1 className="m-0 mt-1 text-xl font-semibold text-text">
            {fromName && toName ? `${fromName} → ${toName}` : 'New relationship'}
          </h1>
        </div>
      )}

      <label className="block">
        <span className={fieldLabel}>From</span>
        <select
          className={fieldInput}
          value={bondDraft.fromId}
          onChange={(e) => setBondDraft({ ...bondDraft, fromId: e.target.value })}
        >
          <option value="">Select character</option>
          {project.characters.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className={fieldLabel}>To</span>
        <select
          className={fieldInput}
          value={bondDraft.toId}
          onChange={(e) => setBondDraft({ ...bondDraft, toId: e.target.value })}
        >
          <option value="">Select character</option>
          {project.characters.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>

      <BondTransitionTimeline
        bond={bondDraft}
        project={project}
        onChange={(patch) => setBondDraft({ ...bondDraft, ...patch })}
      />

      <div className="flex gap-2 border-t border-border pt-4">
        <button
          type="button"
          className={btnPrimary}
          disabled={
            saving || !bondDraft.fromId || !bondDraft.toId || bondDraft.fromId === bondDraft.toId
          }
          onClick={saveBond}
        >
          Save
        </button>
        <button type="button" className={btnDanger} disabled={saving} onClick={deleteBond}>
          Delete
        </button>
      </div>
    </div>
  )
}

export interface BibleEditorProps {
  project: ProjectSnapshot
  limits: EditionLimits | null
  showEvents?: boolean
  onSaveCharacter: (character: Character) => Promise<Character | null>
  onDeleteCharacter: (id: string) => Promise<boolean>
  onSaveBond: (bond: DirectionalBondArc) => Promise<boolean>
  onDeleteBond: (id: string) => Promise<boolean>
}

/** Inline bible editor for book mode sidebar. */
export default function BibleEditor(props: BibleEditorProps) {
  const { project, limits, showEvents = true, onSaveCharacter, onDeleteCharacter, onSaveBond, onDeleteBond } =
    props
  const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(null)
  const [draftCharacter, setDraftCharacter] = useState<Character | null>(null)
  const [selectedBondId, setSelectedBondId] = useState<string | null>(null)
  const [draftBond, setDraftBond] = useState<DirectionalBondArc | null>(null)

  const handleAddCharacter = () => {
    const draft = newCharacter()
    setDraftBond(null)
    setSelectedBondId(null)
    setDraftCharacter(draft)
    setSelectedCharacterId(draft.id)
  }

  const handleAddBond = () => {
    const draft = newBond(project.characters[0]?.id ?? '', project.characters[1]?.id ?? '')
    setDraftCharacter(null)
    setSelectedCharacterId(null)
    setDraftBond(draft)
    setSelectedBondId(draft.id)
  }

  const handleDeleteCharacter = async (id: string) => {
    const isNew = draftCharacter?.id === id
    if (isNew) {
      setDraftCharacter(null)
      setSelectedCharacterId(null)
      return true
    }
    const ok = await onDeleteCharacter(id)
    if (ok) {
      if (selectedCharacterId === id) {
        setSelectedCharacterId(null)
        setDraftCharacter(null)
      }
    }
    return ok
  }

  const handleDeleteBond = async (id: string) => {
    const isNew = draftBond?.id === id
    if (isNew) {
      setDraftBond(null)
      setSelectedBondId(null)
      return true
    }
    const ok = await onDeleteBond(id)
    if (ok && selectedBondId === id) {
      setSelectedBondId(null)
      setDraftBond(null)
    }
    return ok
  }

  return (
    <div className="space-y-3">
      <BibleSidebarLists
        project={project}
        limits={limits}
        showEvents={showEvents}
        selectedCharacterId={selectedCharacterId}
        selectedBondId={selectedBondId}
        onSelectCharacter={(id) => {
          setDraftBond(null)
          setSelectedBondId(null)
          setDraftCharacter(null)
          setSelectedCharacterId(id)
        }}
        onSelectBond={(id) => {
          setDraftCharacter(null)
          setSelectedCharacterId(null)
          setDraftBond(null)
          setSelectedBondId(id)
        }}
        onAddCharacter={handleAddCharacter}
        onAddBond={handleAddBond}
      />
      {selectedCharacterId && (
        <div className="rounded-app border border-border bg-bg p-2">
          <CharacterEditorPanel
            project={project}
            limits={limits}
            characterId={selectedCharacterId}
            draftCharacter={draftCharacter}
            onSaveCharacter={onSaveCharacter}
            onDeleteCharacter={handleDeleteCharacter}
            compact
          />
        </div>
      )}
      {selectedBondId && (
        <div className="rounded-app border border-border bg-bg p-2">
          <BondEditorPanel
            project={project}
            bondId={selectedBondId}
            draftBond={draftBond}
            onSaveBond={onSaveBond}
            onDeleteBond={handleDeleteBond}
            compact
          />
        </div>
      )}
    </div>
  )
}
