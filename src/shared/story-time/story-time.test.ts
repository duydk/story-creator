import { describe, expect, it } from 'vitest'
import { compareStoryTime, effectiveBondAttributes } from '../story-time'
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
