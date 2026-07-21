import { useMemo, useState } from 'react'
import type {
  AttributeTransition,
  BookScriptAttribute,
  BondRelationRole,
  DirectionalBondArc,
  ProjectSnapshot,
  RelationAttribute
} from '@shared/types'
import {
  isSceneLinked,
  listBondSceneRefs,
  sortTransitionsForTimeline,
  toggleTransitionSceneLink,
  transitionAnchorLabel,
  transitionChanges,
  transitionUsesStoryDay
} from '@shared/bonds/bond-transitions'
import {
  BOND_RELATION_GROUPS,
  bondRelationRoleLabel,
  MUTABLE_RELATION_ROLES
} from '@shared/bonds/relation-roles'

const START_NODE_ID = '__start__'

const RELATION_ATTRIBUTES: BookScriptAttribute[] = [
  'love',
  'love_turned_hate',
  'hate',
  'still_cares',
  'regret',
  'trust',
  'distrust',
  'admiration',
  'pity',
  'jealousy',
  'rivalry',
  'custom'
]

type ChangePicker = 'add-role' | 'remove-role' | 'add-feeling' | 'remove-feeling' | null

function attrLabel(attr: string): string {
  return attr.replace(/_/g, ' ')
}

function chipClass(selected: boolean): string {
  return `rounded px-2 py-0.5 text-[11px] ${
    selected ? 'bg-chip-bond text-accent' : 'bg-hover text-muted hover:text-text'
  }`
}

function changeChipClass(action: 'add' | 'remove'): string {
  return action === 'add'
    ? 'rounded-full border border-accent/30 bg-chip-bond px-2 py-0.5 text-[10px] text-accent'
    : 'rounded-full border border-danger-border/40 bg-danger/10 px-2 py-0.5 text-[10px] text-danger'
}

const btnDone =
  'shrink-0 rounded-lg border border-accent bg-accent px-2.5 py-1 text-[11px] font-semibold text-on-accent hover:opacity-90'

function StateChips({
  roles,
  attributes
}: {
  roles: BondRelationRole[]
  attributes: RelationAttribute[]
}) {
  if (roles.length === 0 && attributes.length === 0) return null
  return (
    <div className="mt-2 flex flex-wrap gap-1">
      {roles.map((role) => (
        <span key={role} className="rounded bg-chip-bond px-1.5 py-0.5 text-[10px] text-accent">
          {bondRelationRoleLabel(role)}
        </span>
      ))}
      {attributes.map((attr) => (
        <span key={attr} className="rounded bg-chip-bond px-1.5 py-0.5 text-[10px] text-accent">
          {attrLabel(attr)}
        </span>
      ))}
    </div>
  )
}

function DoneButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className={btnDone} onClick={onClick}>
      Done
    </button>
  )
}

type BondTimelinePatch = Partial<
  Pick<DirectionalBondArc, 'transitions' | 'relationRoles' | 'initialAttributes'>
>

interface BondTransitionTimelineProps {
  bond: DirectionalBondArc
  project: ProjectSnapshot
  onChange: (patch: BondTimelinePatch) => void
}

export function BondTransitionTimeline({ bond, project, onChange }: BondTransitionTimelineProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [picker, setPicker] = useState<ChangePicker>(null)

  const sceneRefs = useMemo(() => listBondSceneRefs(project), [project])
  const blockOrderById = useMemo(
    () => new Map(project.blocks.map((b, i) => [b.id, b.sortOrder ?? i])),
    [project.blocks]
  )
  const sortedTransitions = useMemo(
    () => sortTransitionsForTimeline(bond.transitions, sceneRefs, blockOrderById),
    [bond.transitions, sceneRefs, blockOrderById]
  )

  const roles = bond.relationRoles ?? []
  const attributes = bond.initialAttributes
  const startExpanded = expandedId === START_NODE_ID
  const hasStartState = roles.length > 0 || attributes.length > 0

  const updateTransition = (id: string, patch: Partial<AttributeTransition>) => {
    onChange({
      transitions: bond.transitions.map((tr) => (tr.id === id ? { ...tr, ...patch } : tr))
    })
  }

  const removeTransition = (id: string) => {
    onChange({ transitions: bond.transitions.filter((tr) => tr.id !== id) })
    if (expandedId === id) setExpandedId(null)
  }

  const addTransition = () => {
    const transition: AttributeTransition = { id: crypto.randomUUID() }
    onChange({ transitions: [...bond.transitions, transition] })
    setExpandedId(transition.id)
    setPicker(null)
  }

  const toggleStartRole = (role: BondRelationRole) => {
    const next = roles.includes(role) ? roles.filter((r) => r !== role) : [...roles, role]
    onChange({ relationRoles: next })
  }

  const toggleStartAttribute = (attr: RelationAttribute) => {
    const next = attributes.includes(attr)
      ? attributes.filter((a) => a !== attr)
      : [...attributes, attr]
    onChange({ initialAttributes: next })
  }

  const collapseEditing = () => {
    setExpandedId(null)
    setPicker(null)
  }

  const openEditing = (id: string) => {
    setExpandedId(id)
    setPicker(null)
  }

  const toggleChange = (
    transition: AttributeTransition,
    action: 'add' | 'remove',
    kind: 'role' | 'feeling',
    value: string
  ) => {
    if (kind === 'role') {
      const field = action === 'add' ? 'addRoles' : 'removeRoles'
      const current = (transition[field] ?? []) as BondRelationRole[]
      const next = current.includes(value as BondRelationRole)
        ? current.filter((r) => r !== value)
        : [...current, value as BondRelationRole]
      updateTransition(transition.id, { [field]: next })
      return
    }

    const field = action === 'add' ? 'add' : 'remove'
    const current = (transition[field] ?? []) as BookScriptAttribute[]
    const next = current.includes(value as BookScriptAttribute)
      ? current.filter((a) => a !== value)
      : [...current, value as BookScriptAttribute]
    updateTransition(transition.id, { [field]: next })
  }

  const removeChange = (
    transition: AttributeTransition,
    action: 'add' | 'remove',
    kind: 'role' | 'feeling',
    value: string
  ) => {
    if (kind === 'role') {
      const field = action === 'add' ? 'addRoles' : 'removeRoles'
      const current = (transition[field] ?? []) as BondRelationRole[]
      updateTransition(transition.id, { [field]: current.filter((r) => r !== value) })
      return
    }
    const field = action === 'add' ? 'add' : 'remove'
    const current = (transition[field] ?? []) as BookScriptAttribute[]
    updateTransition(transition.id, { [field]: current.filter((a) => a !== value) })
  }

  const pickerOptions = (mode: ChangePicker) => {
    if (!mode) return []
    if (mode === 'add-role' || mode === 'remove-role') {
      return MUTABLE_RELATION_ROLES.map((role) => ({
        value: role,
        label: bondRelationRoleLabel(role)
      }))
    }
    return RELATION_ATTRIBUTES.map((attr) => ({
      value: attr,
      label: attrLabel(attr)
    }))
  }

  const pickerAction = picker?.startsWith('add') ? 'add' : 'remove'
  const pickerKind = picker?.includes('role') ? 'role' : 'feeling'

  return (
    <div className="space-y-3">
      <div>
        <span className="mb-1 block text-[10px] font-semibold tracking-wide text-muted uppercase">
          Relationship timeline
        </span>
        <p className="m-0 text-[11px] leading-snug text-muted">
          Tap a point to edit, then Done to hide the picker. Legal and social ties can shift after
          scenes; biological roles stay fixed at the start.
        </p>
      </div>

      <div className="relative space-y-0 pl-5">
        <div className="absolute top-2 bottom-2 left-[7px] w-px bg-border" aria-hidden />

        <div className="relative pb-3">
          <div className="absolute top-3 -left-5 h-2.5 w-2.5 rounded-full bg-accent" />

          {startExpanded ? (
            <div className="overflow-hidden rounded-lg border border-accent bg-bg">
              <div className="flex items-center justify-between gap-2 border-b border-border bg-chip-bond/40 px-3 py-2">
                <div className="text-[12px] font-medium text-text">At the start</div>
                <DoneButton onClick={collapseEditing} />
              </div>
              <div className="space-y-3 p-3">
                <p className="m-0 text-[11px] text-muted">
                  Directional — e.g. parent means &quot;from&quot; is the parent of &quot;to&quot;.
                </p>

                {BOND_RELATION_GROUPS.map((group) => (
                  <div key={group.category}>
                    <span className="mb-1 block text-[10px] font-semibold tracking-wide text-muted uppercase">
                      {group.label}
                    </span>
                    <p className="m-0 mb-1.5 text-[10px] text-muted">{group.description}</p>
                    <div className="flex flex-wrap gap-1">
                      {group.roles.map((role) => (
                        <button
                          key={role}
                          type="button"
                          className={chipClass(roles.includes(role))}
                          onClick={() => toggleStartRole(role)}
                        >
                          {bondRelationRoleLabel(role)}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}

                <div>
                  <span className="mb-1 block text-[10px] font-semibold tracking-wide text-muted uppercase">
                    How they feel
                  </span>
                  <p className="m-0 mb-1.5 text-[10px] text-muted">
                    Emotional tone — love, trust, rivalry, and so on.
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {RELATION_ATTRIBUTES.map((attr) => (
                      <button
                        key={attr}
                        type="button"
                        className={chipClass(attributes.includes(attr))}
                        onClick={() => toggleStartAttribute(attr)}
                      >
                        {attrLabel(attr)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-left transition-colors hover:border-accent/50"
              onClick={() => openEditing(START_NODE_ID)}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-[12px] font-medium text-text">At the start</div>
                <span className="shrink-0 text-[10px] text-muted">
                  {hasStartState ? 'Edit' : 'Set up'}
                </span>
              </div>

              {hasStartState ? (
                <StateChips roles={roles} attributes={attributes} />
              ) : (
                <p className="m-0 mt-1 text-[10px] text-muted">Tap to set initial roles and feelings</p>
              )}
            </button>
          )}
        </div>

        {sortedTransitions.map((transition) => {
          const expanded = expandedId === transition.id
          const changes = transitionChanges(transition)

          return (
            <div key={transition.id} className="relative pb-3">
              <div className="absolute top-3 -left-5 h-2.5 w-2.5 rounded-full border-2 border-accent bg-bg" />

              {expanded ? (
                <div className="overflow-hidden rounded-lg border border-accent bg-bg">
                  <div className="flex items-start justify-between gap-2 border-b border-border bg-chip-bond/40 px-3 py-2">
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium text-text">
                        {transitionAnchorLabel(transition, sceneRefs)}
                      </div>
                      {transition.authorNote?.trim() && (
                        <div className="mt-0.5 truncate text-[10px] text-muted">{transition.authorNote}</div>
                      )}
                    </div>
                    <DoneButton onClick={collapseEditing} />
                  </div>
                  <div className="space-y-3 p-3">
                  {sceneRefs.length > 0 ? (
                    <div>
                      <span className="mb-1.5 block text-[10px] font-semibold tracking-wide text-muted uppercase">
                        Linked scenes
                      </span>
                      <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
                        {sceneRefs.map((ref) => (
                          <label
                            key={ref.id}
                            className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-[11px] hover:bg-hover"
                          >
                            <input
                              type="checkbox"
                              checked={isSceneLinked(transition, ref)}
                              onChange={() =>
                                updateTransition(transition.id, toggleTransitionSceneLink(transition, ref))
                              }
                            />
                            <span className="text-text">{ref.label}</span>
                          </label>
                        ))}
                      </div>
                      <p className="mt-1.5 text-[10px] text-muted">
                        Select one or more scenes. Changes take effect after the latest linked scene.
                      </p>
                    </div>
                  ) : (
                    <p className="m-0 text-[11px] text-muted">Add scenes to your project to link turning points.</p>
                  )}

                  {sceneRefs.length === 0 || transitionUsesStoryDay(transition) ? (
                    <label className="flex items-center gap-2 text-[11px] text-text">
                      <span className="text-muted">Or after day</span>
                      <input
                        type="number"
                        min={0}
                        className="w-20 rounded border border-border bg-bg px-2 py-1 text-[12px]"
                        value={transition.effectiveAfterStoryTime?.day ?? ''}
                        placeholder="—"
                        onChange={(e) => {
                          const raw = e.target.value
                          if (!raw) {
                            updateTransition(transition.id, { effectiveAfterStoryTime: undefined })
                            return
                          }
                          updateTransition(transition.id, {
                            effectiveAfterStoryTime: { kind: 'relative', day: Number(raw) || 0 },
                            linkedBlockIds: [],
                            linkedSceneLineIds: []
                          })
                        }}
                      />
                    </label>
                  ) : null}

                  <div>
                    <span className="mb-1.5 block text-[10px] font-semibold tracking-wide text-muted uppercase">
                      What changes
                    </span>
                    {changes.length > 0 ? (
                      <div className="mb-2 flex flex-wrap gap-1.5">
                        {changes.map((change) => (
                          <button
                            key={`${change.action}-${change.kind}-${change.value}`}
                            type="button"
                            className={`${changeChipClass(change.action)} hover:opacity-80`}
                            onClick={() =>
                              removeChange(transition, change.action, change.kind, change.value)
                            }
                            title="Remove change"
                          >
                            {change.action === 'add' ? '+' : '−'} {change.label} ×
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="m-0 mb-2 text-[11px] text-muted">No changes yet — add roles or feelings below.</p>
                    )}

                    <div className="flex flex-wrap gap-1">
                      {(
                        [
                          ['add-role', '+ Role'],
                          ['remove-role', '− Role'],
                          ['add-feeling', '+ Feeling'],
                          ['remove-feeling', '− Feeling']
                        ] as const
                      ).map(([mode, label]) => (
                        <button
                          key={mode}
                          type="button"
                          className={chipClass(picker === mode)}
                          onClick={() => setPicker(picker === mode ? null : mode)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {picker && expandedId === transition.id && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {pickerOptions(picker).map((option) => {
                          const field =
                            pickerKind === 'role'
                              ? pickerAction === 'add'
                                ? 'addRoles'
                                : 'removeRoles'
                              : pickerAction === 'add'
                                ? 'add'
                                : 'remove'
                          const selected = ((transition[field] ?? []) as string[]).includes(option.value)
                          return (
                            <button
                              key={option.value}
                              type="button"
                              className={chipClass(selected)}
                              onClick={() =>
                                toggleChange(transition, pickerAction, pickerKind, option.value)
                              }
                            >
                              {option.label}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  <label className="block">
                    <span className="mb-1 block text-[10px] font-semibold tracking-wide text-muted uppercase">
                      Note
                    </span>
                    <input
                      className="w-full rounded-lg border border-border bg-bg px-2 py-1.5 text-[12px] text-text outline-none focus:border-accent"
                      placeholder="What happened? (optional)"
                      value={transition.authorNote ?? ''}
                      onChange={(e) => updateTransition(transition.id, { authorNote: e.target.value })}
                    />
                  </label>

                  <button
                    type="button"
                    className="text-[11px] text-danger hover:underline"
                    onClick={() => removeTransition(transition.id)}
                  >
                    Delete turning point
                  </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-left transition-colors hover:border-accent/50"
                  onClick={() => openEditing(transition.id)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium text-text">
                        {transitionAnchorLabel(transition, sceneRefs)}
                      </div>
                      {transition.authorNote?.trim() && (
                        <div className="mt-0.5 truncate text-[10px] text-muted">{transition.authorNote}</div>
                      )}
                    </div>
                    <span className="shrink-0 text-[10px] text-muted">
                      {changes.length ? `${changes.length} change${changes.length === 1 ? '' : 's'}` : 'Edit'}
                    </span>
                  </div>

                  {changes.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {changes.map((change) => (
                        <span
                          key={`${change.action}-${change.kind}-${change.value}`}
                          className={changeChipClass(change.action)}
                        >
                          {change.action === 'add' ? '+' : '−'} {change.label}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="m-0 mt-1 text-[10px] text-muted">Tap to link scenes and set changes</p>
                  )}
                </button>
              )}
            </div>
          )
        })}

        <button
          type="button"
          className="relative ml-0 rounded-lg border border-dashed border-border px-3 py-2 text-[11px] text-muted hover:border-accent hover:text-text"
          onClick={addTransition}
        >
          + Add turning point
        </button>
      </div>
    </div>
  )
}
