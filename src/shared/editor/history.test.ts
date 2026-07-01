import { describe, expect, it } from 'vitest'
import { historyReducer } from './history'

describe('historyReducer', () => {
  it('records edits and undoes', () => {
    let s = historyReducer({ past: [], present: 'a', future: [] }, { type: 'set', value: 'ab' })
    s = historyReducer(s, { type: 'set', value: 'abc' })
    expect(s.present).toBe('abc')
    s = historyReducer(s, { type: 'undo' })
    expect(s.present).toBe('ab')
    s = historyReducer(s, { type: 'redo' })
    expect(s.present).toBe('abc')
  })

  it('clears future on new edit after undo', () => {
    let s = historyReducer({ past: [], present: 'a', future: [] }, { type: 'set', value: 'b' })
    s = historyReducer(s, { type: 'undo' })
    s = historyReducer(s, { type: 'set', value: 'c' })
    expect(s.present).toBe('c')
    expect(s.future).toEqual([])
  })

  it('resets history', () => {
    const s = historyReducer({ past: ['a'], present: 'b', future: [] }, { type: 'reset', value: 'x' })
    expect(s).toEqual({ past: [], present: 'x', future: [] })
  })
})
