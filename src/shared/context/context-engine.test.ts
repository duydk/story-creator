import { describe, expect, it } from 'vitest'
import { generateContextNotes } from './context-engine'
import type { Character, ContextInput, DirectionalBondArc, NarrativeBlock } from '../types'

const alice: Character = {
  id: 'alice',
  type: 'character',
  name: 'Alice',
  realName: { first: 'Alice', last: '' },
  lifecycle: { ageAtStoryStart: { years: 22 }, storyEntrance: { kind: 'relative', day: 0 } },
  background: { tags: ['orphan', 'no_parental_love'], motives: [] }
}

const bob: Character = {
  id: 'bob',
  type: 'character',
  name: 'Bob',
  realName: { first: 'Bob', last: '' },
  lifecycle: { ageAtStoryStart: { years: 24 }, storyEntrance: { kind: 'relative', day: 0 } },
  background: { tags: [], motives: [] }
}

const scene5: NarrativeBlock = {
  id: 'scene-5',
  type: 'scene',
  sortOrder: 0,
  content: '',
  timeAnchor: { storyTime: { kind: 'relative', day: 5 } },
  entityRefs: { characterIds: ['alice', 'bob'], eventIds: [] }
}

const bondAliceBob: DirectionalBondArc = {
  id: 'a-b',
  fromId: 'alice',
  toId: 'bob',
  initialAttributes: ['love'],
  transitions: []
}

const bondBobAlice: DirectionalBondArc = {
  id: 'b-a',
  fromId: 'bob',
  toId: 'alice',
  initialAttributes: ['love'],
  transitions: []
}

function baseInput(overrides: Partial<ContextInput> = {}): ContextInput {
  return {
    block: scene5,
    blocks: [scene5],
    characters: [alice, bob],
    places: [],
    events: [],
    bonds: [bondAliceBob, bondBobAlice],
    dismissedKeys: new Set(),
    maxNotes: 5,
    isFlashback: false,
    ...overrides
  }
}

describe('generateContextNotes', () => {
  it('emits directional bond notes for co-occurring characters', () => {
    const notes = generateContextNotes(baseInput())
    const bondNotes = notes.filter((n) => n.category === 'bond')
    expect(bondNotes.length).toBeGreaterThanOrEqual(2)
    expect(bondNotes.some((n) => n.title.includes('Alice → Bob'))).toBe(true)
  })

  it('respects maxNotes cap', () => {
    const notes = generateContextNotes(baseInput({ maxNotes: 2 }))
    expect(notes.length).toBeLessThanOrEqual(2)
  })

  it('reflects role transitions at the current story time', () => {
    const sceneBefore: NarrativeBlock = {
      ...scene5,
      id: 'scene-3',
      timeAnchor: { storyTime: { kind: 'relative', day: 3 } }
    }
    const sceneAfter: NarrativeBlock = {
      ...scene5,
      id: 'scene-12',
      timeAnchor: { storyTime: { kind: 'relative', day: 12 } }
    }
    const bond: DirectionalBondArc = {
      id: 'a-b',
      fromId: 'alice',
      toId: 'bob',
      relationRoles: ['lover'],
      initialAttributes: ['love'],
      transitions: [
        {
          id: 't1',
          effectiveAfterStoryTime: { kind: 'relative', day: 8 },
          removeRoles: ['lover'],
          addRoles: ['ex_lover']
        }
      ]
    }
    const before = generateContextNotes(
      baseInput({
        block: sceneBefore,
        blocks: [sceneBefore],
        bonds: [bond]
      })
    )
    const after = generateContextNotes(
      baseInput({
        block: sceneAfter,
        blocks: [sceneAfter],
        bonds: [bond]
      })
    )
    expect(before.find((n) => n.category === 'bond')?.body).toContain('lover')
    expect(after.find((n) => n.category === 'bond')?.body).toContain('ex-lover')
  })
})
