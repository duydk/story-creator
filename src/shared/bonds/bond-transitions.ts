import { storyTimeToLabel } from '../story-time'
import { bondRelationRoleLabel, normalizeBondRelationRoles } from './relation-roles'
import type {
  AttributeTransition,
  BondRelationRole,
  DirectionalBondArc,
  NarrativeBlock,
  ProjectSnapshot,
  RelationAttribute,
  StoryTime
} from '../types'
import { screenplayScenes } from '../screenplay/scenes'

export interface BondSceneRef {
  id: string
  label: string
  kind: 'block' | 'scene_line'
  sortOrder: number
  storyTime?: StoryTime
}

export type TransitionChangeKind = 'role' | 'feeling'
export type TransitionChangeAction = 'add' | 'remove'

export interface TransitionChange {
  action: TransitionChangeAction
  kind: TransitionChangeKind
  value: string
  label: string
}

export interface TransitionAnchor {
  effectiveAfterBlockId?: string
  linkedBlockIds?: string[]
  linkedSceneLineIds?: string[]
  effectiveAfterStoryTime?: StoryTime
}

export function linkedBlockIds(transition: TransitionAnchor): string[] {
  const ids = [...(transition.linkedBlockIds ?? [])]
  if (transition.effectiveAfterBlockId && !ids.includes(transition.effectiveAfterBlockId)) {
    ids.push(transition.effectiveAfterBlockId)
  }
  return ids
}

export function linkedSceneLineIds(transition: TransitionAnchor): string[] {
  return transition.linkedSceneLineIds ?? []
}

export function listBondSceneRefs(project: ProjectSnapshot): BondSceneRef[] {
  const refs: BondSceneRef[] = []

  if (project.meta.format === 'script') {
    const scriptBlock = project.blocks.find((b) => b.id === 'script-main') ?? project.blocks[0]
    if (scriptBlock) {
      for (const scene of screenplayScenes(scriptBlock.content)) {
        refs.push({
          id: scene.lineId,
          label: `${scene.sceneNumber}. ${scene.name}`,
          kind: 'scene_line',
          sortOrder: scene.sceneNumber
        })
      }
    }
    return refs
  }

  const scenes = project.blocks
    .filter((b) => b.type === 'scene')
    .sort((a, b) => a.sortOrder - b.sortOrder)

  for (const block of scenes) {
    refs.push({
      id: block.id,
      label: sceneBlockLabel(block),
      kind: 'block',
      sortOrder: block.sortOrder,
      storyTime: block.timeAnchor?.storyTime
    })
  }
  return refs
}

function sceneBlockLabel(block: NarrativeBlock): string {
  const title = block.title?.trim()
  if (title) return title
  const day = block.timeAnchor?.storyTime?.day
  return day !== undefined ? `Scene (day ${day})` : 'Untitled scene'
}

function attrLabel(attr: string): string {
  return attr.replace(/_/g, ' ')
}

export function transitionChanges(transition: AttributeTransition): TransitionChange[] {
  const changes: TransitionChange[] = []
  for (const role of transition.removeRoles ?? []) {
    changes.push({
      action: 'remove',
      kind: 'role',
      value: role,
      label: bondRelationRoleLabel(role)
    })
  }
  for (const role of transition.addRoles ?? []) {
    changes.push({
      action: 'add',
      kind: 'role',
      value: role,
      label: bondRelationRoleLabel(role)
    })
  }
  for (const attr of transition.remove ?? []) {
    changes.push({
      action: 'remove',
      kind: 'feeling',
      value: attr,
      label: attrLabel(attr)
    })
  }
  for (const attr of transition.add ?? []) {
    changes.push({
      action: 'add',
      kind: 'feeling',
      value: attr,
      label: attrLabel(attr)
    })
  }
  return changes
}

export function transitionHasChanges(transition: AttributeTransition): boolean {
  return transitionChanges(transition).length > 0
}

export function transitionAnchorLabel(
  transition: AttributeTransition,
  sceneRefs: BondSceneRef[]
): string {
  const blockIds = linkedBlockIds(transition)
  const sceneLineIds = linkedSceneLineIds(transition)
  const labels: string[] = []

  for (const ref of sceneRefs) {
    if (ref.kind === 'block' && blockIds.includes(ref.id)) labels.push(ref.label)
    if (ref.kind === 'scene_line' && sceneLineIds.includes(ref.id)) labels.push(ref.label)
  }

  if (labels.length) return `After ${labels.join(', ')}`
  if (transition.effectiveAfterStoryTime) {
    return `After ${storyTimeToLabel(transition.effectiveAfterStoryTime)}`
  }
  return 'Turning point'
}

export function transitionSortKey(
  transition: AttributeTransition,
  sceneRefs: BondSceneRef[],
  blockOrderById: Map<string, number>
): number {
  const blockIds = linkedBlockIds(transition)
  if (blockIds.length) {
    return Math.max(...blockIds.map((id) => blockOrderById.get(id) ?? 0))
  }

  const sceneLineIds = linkedSceneLineIds(transition)
  if (sceneLineIds.length) {
    const orders = sceneLineIds
      .map((id) => sceneRefs.find((ref) => ref.id === id)?.sortOrder ?? 0)
    return Math.max(...orders) * 1000
  }

  if (transition.effectiveAfterStoryTime) {
    const day = transition.effectiveAfterStoryTime.day ?? 0
    const hour = transition.effectiveAfterStoryTime.hour ?? 0
    const minute = transition.effectiveAfterStoryTime.minute ?? 0
    return day * 10000 + hour * 60 + minute
  }

  if (transition.effectiveAfterBlockId) {
    return blockOrderById.get(transition.effectiveAfterBlockId) ?? 0
  }

  return 0
}

export function sortTransitionsForTimeline(
  transitions: AttributeTransition[],
  sceneRefs: BondSceneRef[],
  blockOrderById: Map<string, number>
): AttributeTransition[] {
  return [...transitions].sort(
    (a, b) => transitionSortKey(a, sceneRefs, blockOrderById) - transitionSortKey(b, sceneRefs, blockOrderById)
  )
}

export function bondSnapshotAt(
  bond: Pick<DirectionalBondArc, 'relationRoles' | 'initialAttributes' | 'transitions'>,
  throughTransitionId: string | null,
  sceneRefs: BondSceneRef[],
  blockOrderById: Map<string, number>
): { roles: BondRelationRole[]; attributes: RelationAttribute[] } {
  const roles = new Set(normalizeBondRelationRoles(bond.relationRoles))
  const attrs = new Set(bond.initialAttributes)
  const ordered = sortTransitionsForTimeline(bond.transitions, sceneRefs, blockOrderById)

  for (const transition of ordered) {
    for (const role of transition.removeRoles ?? []) roles.delete(role)
    for (const role of transition.addRoles ?? []) roles.add(role)
    for (const attr of transition.remove ?? []) attrs.delete(attr)
    for (const attr of transition.add ?? []) attrs.add(attr)
    if (transition.id === throughTransitionId) break
  }

  return {
    roles: normalizeBondRelationRoles([...roles]),
    attributes: [...attrs]
  }
}

export function toggleTransitionSceneLink(
  transition: AttributeTransition,
  ref: BondSceneRef
): AttributeTransition {
  if (ref.kind === 'block') {
    const ids = linkedBlockIds(transition)
    const next = ids.includes(ref.id) ? ids.filter((id) => id !== ref.id) : [...ids, ref.id]
    return {
      ...transition,
      linkedBlockIds: next,
      effectiveAfterBlockId: undefined,
      effectiveAfterStoryTime: next.length ? undefined : transition.effectiveAfterStoryTime
    }
  }

  const ids = linkedSceneLineIds(transition)
  const next = ids.includes(ref.id) ? ids.filter((id) => id !== ref.id) : [...ids, ref.id]
  return {
    ...transition,
    linkedSceneLineIds: next,
    effectiveAfterStoryTime: next.length ? undefined : transition.effectiveAfterStoryTime
  }
}

export function isSceneLinked(transition: AttributeTransition, ref: BondSceneRef): boolean {
  if (ref.kind === 'block') return linkedBlockIds(transition).includes(ref.id)
  return linkedSceneLineIds(transition).includes(ref.id)
}

export function transitionUsesStoryDay(transition: TransitionAnchor): boolean {
  return (
    linkedBlockIds(transition).length === 0 &&
    linkedSceneLineIds(transition).length === 0 &&
    Boolean(transition.effectiveAfterStoryTime)
  )
}
