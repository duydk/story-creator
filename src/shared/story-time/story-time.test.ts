import { describe, expect, it } from 'vitest'
import { compareStoryTime, effectiveBondAttributes, effectiveBondRelationRoles } from '../story-time'
import type { DirectionalBondArc, StoryTime } from '../types'

describe('compareStoryTime', () => {
  it('orders relative days', () => {
    const d5: StoryTime = { kind: 'relative', day: 5 }
    const d8: StoryTime = { kind: 'relative', day: 8 }
    expect(compareStoryTime(d5, d8)).toBe(-1)
    expect(compareStoryTime(d8, d5)).toBe(1)
  })
})

describe('effectiveBondAttributes', () => {
  it('applies transition after story time', () => {
    const arc: DirectionalBondArc = {
      id: '1',
      fromId: 'alice',
      toId: 'bob',
      initialAttributes: ['love'],
      transitions: [
        {
          id: 't1',
          effectiveAfterStoryTime: { kind: 'relative', day: 8 },
          remove: ['love'],
          add: ['love_turned_hate', 'still_cares']
        }
      ]
    }
    const order = new Map([['s5', 0], ['s12', 1]])
    const at5: StoryTime = { kind: 'relative', day: 5 }
    const at12: StoryTime = { kind: 'relative', day: 12 }
    expect(effectiveBondAttributes(arc, at5, order, 's5')).toEqual(['love'])
    expect(effectiveBondAttributes(arc, at12, order, 's12')).toEqual(['love_turned_hate', 'still_cares'])
  })
})

describe('effectiveBondRelationRoles', () => {
  it('applies mutable role transitions after story time', () => {
    const arc: DirectionalBondArc = {
      id: '1',
      fromId: 'alice',
      toId: 'bob',
      relationRoles: ['friend', 'lover'],
      initialAttributes: [],
      transitions: [
        {
          id: 't1',
          effectiveAfterStoryTime: { kind: 'relative', day: 10 },
          removeRoles: ['lover'],
          addRoles: ['ex_lover', 'enemy']
        }
      ]
    }
    const order = new Map([['s5', 0], ['s12', 1]])
    const at5: StoryTime = { kind: 'relative', day: 5 }
    const at12: StoryTime = { kind: 'relative', day: 12 }
    expect(effectiveBondRelationRoles(arc, at5, order, 's5')).toEqual(['friend', 'lover'])
    expect(effectiveBondRelationRoles(arc, at12, order, 's12')).toEqual([
      'friend',
      'ex_lover',
      'enemy'
    ])
  })

  it('keeps biological roles through transitions', () => {
    const arc: DirectionalBondArc = {
      id: '1',
      fromId: 'alice',
      toId: 'bob',
      relationRoles: ['parent', 'guardian'],
      initialAttributes: [],
      transitions: [
        {
          id: 't1',
          effectiveAfterStoryTime: { kind: 'relative', day: 5 },
          removeRoles: ['parent', 'guardian'],
          addRoles: ['parent']
        }
      ]
    }
    const order = new Map([['s12', 0]])
    const at12: StoryTime = { kind: 'relative', day: 12 }
    expect(effectiveBondRelationRoles(arc, at12, order, 's12')).toEqual(['parent'])
  })

  it('applies transitions anchored to linked blocks', () => {
    const arc: DirectionalBondArc = {
      id: '1',
      fromId: 'alice',
      toId: 'bob',
      relationRoles: ['lover'],
      initialAttributes: ['love'],
      transitions: [
        {
          id: 't1',
          linkedBlockIds: ['scene-8'],
          removeRoles: ['lover'],
          addRoles: ['ex_lover']
        }
      ]
    }
    const order = new Map([
      ['scene-5', 1],
      ['scene-8', 2],
      ['scene-12', 3]
    ])
    expect(effectiveBondRelationRoles(arc, { kind: 'relative', day: 0 }, order, 'scene-5')).toEqual([
      'lover'
    ])
    expect(effectiveBondRelationRoles(arc, { kind: 'relative', day: 0 }, order, 'scene-12')).toEqual([
      'ex_lover'
    ])
  })
})
