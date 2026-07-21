import type { AttributeTransition, BondRelationRole, StoryTime } from '../types'
import { linkedBlockIds, linkedSceneLineIds } from '../bonds/bond-transitions'
import { normalizeBondRelationRoles, normalizeMutableRelationRoles } from '../bonds/relation-roles'

function relativeMinutes(t: StoryTime): number | null {
  if (t.kind !== 'relative' || t.day === undefined) return null
  const h = t.hour ?? 0
  const m = t.minute ?? 0
  return t.day * 1440 + h * 60 + m
}

/** Compare story times. Returns -1 if a<b, 0 if equal/unknown, 1 if a>b */
export function compareStoryTime(a?: StoryTime, b?: StoryTime): number {
  if (!a || !b) return 0
  if (a.kind === 'relative' && b.kind === 'relative') {
    const ma = relativeMinutes(a)
    const mb = relativeMinutes(b)
    if (ma === null || mb === null) return 0
    return ma < mb ? -1 : ma > mb ? 1 : 0
  }
  if (a.kind === 'absolute' && b.kind === 'absolute' && a.iso && b.iso) {
    const da = new Date(a.iso).getTime()
    const db = new Date(b.iso).getTime()
    return da < db ? -1 : da > db ? 1 : 0
  }
  return 0
}

export function storyTimeToLabel(t?: StoryTime): string {
  if (!t) return 'unspecified'
  if (t.kind === 'relative') {
    const parts = [`Day ${t.day ?? 0}`]
    if (t.hour !== undefined) parts.push(`${t.hour}:${String(t.minute ?? 0).padStart(2, '0')}`)
    return parts.join(' ')
  }
  return t.iso ?? 'absolute'
}

export function isTimeWithinSpan(
  time: StoryTime | undefined,
  start: StoryTime,
  end?: StoryTime
): boolean {
  if (!time) return false
  if (compareStoryTime(time, start) < 0) return false
  if (end && compareStoryTime(time, end) > 0) return false
  return true
}

export function resolveBlockStoryTime(
  blockId: string,
  blocks: { id: string; parentId?: string; timeAnchor?: { storyTime?: StoryTime; linkedEventId?: string; inheritFromParent?: boolean } }[],
  eventStartById: Map<string, StoryTime>
): StoryTime | undefined {
  const byId = new Map(blocks.map((b) => [b.id, b]))
  let current = byId.get(blockId)
  const visited = new Set<string>()

  while (current && !visited.has(current.id)) {
    visited.add(current.id)
    const anchor = current.timeAnchor
    if (anchor?.storyTime) return anchor.storyTime
    if (anchor?.linkedEventId) {
      const eventTime = eventStartById.get(anchor.linkedEventId)
      if (eventTime) return eventTime
    }
    if (anchor?.inheritFromParent === false) break
    current = current.parentId ? byId.get(current.parentId) : undefined
  }
  return undefined
}

export function computeAgeAtTime(
  lifecycle: { born?: StoryTime; ageAtStoryStart?: { years: number; months?: number } },
  at: StoryTime
): string | undefined {
  if (lifecycle.born && at.kind === 'relative' && lifecycle.born.kind === 'relative') {
    const bornDay = lifecycle.born.day ?? 0
    const atDay = at.day ?? 0
    const years = Math.floor((atDay - bornDay) / 365)
    return `${years} years old`
  }
  if (lifecycle.ageAtStoryStart && at.kind === 'relative') {
    const elapsedDays = at.day ?? 0
    const years = lifecycle.ageAtStoryStart.years + Math.floor(elapsedDays / 365)
    return `${years} years old`
  }
  return undefined
}

export function characterAvailabilityAt(
  lifecycle: {
    born?: StoryTime
    deceased?: StoryTime
    storyEntrance?: StoryTime
  },
  at: StoryTime
): { alive: boolean; inStory: boolean; available: boolean } {
  const alive =
    (!lifecycle.born || compareStoryTime(lifecycle.born, at) <= 0) &&
    (!lifecycle.deceased || compareStoryTime(at, lifecycle.deceased) < 0)
  const inStory = !lifecycle.storyEntrance || compareStoryTime(lifecycle.storyEntrance, at) <= 0
  return { alive, inStory, available: alive && inStory }
}

type BondTransition = Pick<
  AttributeTransition,
  | 'effectiveAfterStoryTime'
  | 'effectiveAfterBlockId'
  | 'linkedBlockIds'
  | 'linkedSceneLineIds'
  | 'add'
  | 'remove'
  | 'addRoles'
  | 'removeRoles'
>

function transitionBlockAnchorOrder(
  tr: BondTransition,
  blockOrderById: Map<string, number>
): number {
  const blockIds = linkedBlockIds(tr)
  if (blockIds.length) {
    return Math.max(...blockIds.map((id) => blockOrderById.get(id) ?? 0))
  }
  if (tr.effectiveAfterBlockId) {
    return blockOrderById.get(tr.effectiveAfterBlockId) ?? 0
  }
  return -1
}

function transitionSceneAnchorOrder(
  tr: BondTransition,
  sceneOrderById: Map<string, number>
): number {
  const sceneIds = linkedSceneLineIds(tr)
  if (!sceneIds.length) return -1
  return Math.max(...sceneIds.map((id) => sceneOrderById.get(id) ?? 0))
}

function sortBondTransitions(
  transitions: BondTransition[],
  blockOrderById: Map<string, number>,
  sceneOrderById?: Map<string, number>
): BondTransition[] {
  return [...transitions].sort((a, b) => {
    const aBlocks = linkedBlockIds(a)
    const bBlocks = linkedBlockIds(b)
    const aScenes = linkedSceneLineIds(a)
    const bScenes = linkedSceneLineIds(b)
    const aUsesTime =
      a.effectiveAfterStoryTime && aBlocks.length === 0 && aScenes.length === 0
    const bUsesTime =
      b.effectiveAfterStoryTime && bBlocks.length === 0 && bScenes.length === 0

    if (aUsesTime && bUsesTime && a.effectiveAfterStoryTime && b.effectiveAfterStoryTime) {
      return compareStoryTime(a.effectiveAfterStoryTime, b.effectiveAfterStoryTime)
    }

    const aOrder = Math.max(
      transitionBlockAnchorOrder(a, blockOrderById),
      sceneOrderById ? transitionSceneAnchorOrder(a, sceneOrderById) : -1
    )
    const bOrder = Math.max(
      transitionBlockAnchorOrder(b, blockOrderById),
      sceneOrderById ? transitionSceneAnchorOrder(b, sceneOrderById) : -1
    )
    if (aOrder >= 0 || bOrder >= 0) return aOrder - bOrder
    if (a.effectiveAfterStoryTime && b.effectiveAfterStoryTime) {
      return compareStoryTime(a.effectiveAfterStoryTime, b.effectiveAfterStoryTime)
    }
    return 0
  })
}

function transitionAppliesAt(
  tr: BondTransition,
  at: StoryTime,
  blockOrderById: Map<string, number>,
  currentBlockId: string,
  sceneOrderById?: Map<string, number>,
  currentSceneLineId?: string
): boolean {
  const blockIds = linkedBlockIds(tr)
  const sceneIds = linkedSceneLineIds(tr)

  if (blockIds.length) {
    const currentOrder = blockOrderById.get(currentBlockId) ?? 0
    const anchorOrder = Math.max(...blockIds.map((id) => blockOrderById.get(id) ?? 0))
    return currentOrder >= anchorOrder
  }

  if (sceneIds.length && sceneOrderById && currentSceneLineId) {
    const currentOrder = sceneOrderById.get(currentSceneLineId) ?? 0
    const anchorOrder = Math.max(...sceneIds.map((id) => sceneOrderById.get(id) ?? 0))
    return currentOrder >= anchorOrder
  }

  if (tr.effectiveAfterStoryTime && blockIds.length === 0 && sceneIds.length === 0) {
    return compareStoryTime(at, tr.effectiveAfterStoryTime) >= 0
  }

  if (tr.effectiveAfterBlockId) {
    const currentOrder = blockOrderById.get(currentBlockId) ?? 0
    return currentOrder >= (blockOrderById.get(tr.effectiveAfterBlockId) ?? 0)
  }

  return false
}

export function effectiveBondAttributes(
  arc: {
    initialAttributes: string[]
    transitions: BondTransition[]
  },
  at: StoryTime,
  blockOrderById: Map<string, number>,
  currentBlockId: string,
  sceneOrderById?: Map<string, number>,
  currentSceneLineId?: string
): string[] {
  const attrs = new Set(arc.initialAttributes)

  for (const tr of sortBondTransitions(arc.transitions, blockOrderById, sceneOrderById)) {
    if (!transitionAppliesAt(tr, at, blockOrderById, currentBlockId, sceneOrderById, currentSceneLineId)) {
      continue
    }
    tr.remove?.forEach((r) => attrs.delete(r))
    tr.add?.forEach((a) => attrs.add(a))
  }
  return [...attrs]
}

export function effectiveBondRelationRoles(
  arc: {
    relationRoles?: BondRelationRole[]
    transitions: BondTransition[]
  },
  at: StoryTime,
  blockOrderById: Map<string, number>,
  currentBlockId: string,
  sceneOrderById?: Map<string, number>,
  currentSceneLineId?: string
): BondRelationRole[] {
  const roles = new Set(normalizeBondRelationRoles(arc.relationRoles))

  for (const tr of sortBondTransitions(arc.transitions, blockOrderById, sceneOrderById)) {
    if (!transitionAppliesAt(tr, at, blockOrderById, currentBlockId, sceneOrderById, currentSceneLineId)) {
      continue
    }
    normalizeMutableRelationRoles(tr.removeRoles).forEach((role) => roles.delete(role))
    normalizeMutableRelationRoles(tr.addRoles).forEach((role) => roles.add(role))
  }
  return normalizeBondRelationRoles([...roles])
}
