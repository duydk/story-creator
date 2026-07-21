import { describe, expect, it } from 'vitest'
import {
  bondSnapshotAt,
  linkedBlockIds,
  listBondSceneRefs,
  sortTransitionsForTimeline,
  toggleTransitionSceneLink,
  transitionAnchorLabel,
  transitionChanges
} from './bond-transitions'
import type { AttributeTransition, DirectionalBondArc, ProjectSnapshot } from '../types'

const bookProject: ProjectSnapshot = {
  meta: {
    id: 'p1',
    schemaVersion: 1,
    title: 'Test',
    format: 'book',
    timeline: { mode: 'relative' },
    createdAt: '',
    updatedAt: ''
  },
  characters: [],
  places: [],
  events: [],
  bonds: [],
  dismissals: [],
  blocks: [
    {
      id: 'scene-5',
      type: 'scene',
      title: 'Coffee shop',
      sortOrder: 1,
      content: '',
      timeAnchor: { storyTime: { kind: 'relative', day: 5 } }
    },
    {
      id: 'scene-8',
      type: 'scene',
      title: 'The party',
      sortOrder: 2,
      content: '',
      timeAnchor: { storyTime: { kind: 'relative', day: 8 } }
    }
  ]
}

describe('bond transitions', () => {
  it('lists book scene refs in narrative order', () => {
    expect(listBondSceneRefs(bookProject).map((ref) => ref.id)).toEqual(['scene-5', 'scene-8'])
  })

  it('merges legacy effectiveAfterBlockId into linkedBlockIds', () => {
    const transition: AttributeTransition = {
      id: 't1',
      effectiveAfterBlockId: 'scene-8'
    }
    expect(linkedBlockIds(transition)).toEqual(['scene-8'])
  })

  it('labels anchors from linked scenes', () => {
    const transition: AttributeTransition = {
      id: 't1',
      linkedBlockIds: ['scene-5', 'scene-8']
    }
    const refs = listBondSceneRefs(bookProject)
    expect(transitionAnchorLabel(transition, refs)).toBe('After Coffee shop, The party')
  })

  it('summarizes transition changes', () => {
    const transition: AttributeTransition = {
      id: 't1',
      removeRoles: ['lover'],
      addRoles: ['ex_lover'],
      remove: ['love'],
      add: ['love_turned_hate']
    }
    expect(transitionChanges(transition)).toHaveLength(4)
  })

  it('sorts transitions by latest linked scene', () => {
    const early: AttributeTransition = { id: 'early', linkedBlockIds: ['scene-5'] }
    const late: AttributeTransition = { id: 'late', linkedBlockIds: ['scene-8'] }
    const refs = listBondSceneRefs(bookProject)
    const order = new Map(bookProject.blocks.map((b) => [b.id, b.sortOrder]))
    expect(sortTransitionsForTimeline([late, early], refs, order).map((t) => t.id)).toEqual([
      'early',
      'late'
    ])
  })

  it('toggles scene links and clears day anchor', () => {
    const transition: AttributeTransition = {
      id: 't1',
      effectiveAfterStoryTime: { kind: 'relative', day: 8 }
    }
    const ref = listBondSceneRefs(bookProject)[1]!
    const next = toggleTransitionSceneLink(transition, ref)
    expect(next.linkedBlockIds).toEqual(['scene-8'])
    expect(next.effectiveAfterStoryTime).toBeUndefined()
  })

  it('computes bond snapshot through a turning point', () => {
    const bond: DirectionalBondArc = {
      id: 'b1',
      fromId: 'a',
      toId: 'b',
      relationRoles: ['lover'],
      initialAttributes: ['love'],
      transitions: [
        {
          id: 't1',
          linkedBlockIds: ['scene-8'],
          removeRoles: ['lover'],
          addRoles: ['ex_lover'],
          remove: ['love'],
          add: ['love_turned_hate']
        }
      ]
    }
    const refs = listBondSceneRefs(bookProject)
    const order = new Map(bookProject.blocks.map((b) => [b.id, b.sortOrder]))
    expect(bondSnapshotAt(bond, 't1', refs, order)).toEqual({
      roles: ['ex_lover'],
      attributes: ['love_turned_hate']
    })
  })
})
