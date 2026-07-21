import { describe, expect, it } from 'vitest'
import {
  createScreenplayLine,
  isScreenplayContent,
  migratePlainToScreenplay,
  nextElementAfter,
  elementAfterLine,
  parseScreenplayContent,
  serializeScreenplayContent
} from './serialize'
import { paginateScreenplay } from './pages'
import { LINES_PER_PAGE } from './types'

describe('screenplay serialize', () => {
  it('round-trips screenplay JSON', () => {
    const doc = {
      v: 1 as const,
      lines: [createScreenplayLine('scene_heading', 'INT. ROOM - DAY')]
    }
    const raw = serializeScreenplayContent(doc)
    expect(isScreenplayContent(raw)).toBe(true)
    expect(parseScreenplayContent(raw).lines[0].text).toBe('INT. ROOM - DAY')
  })

  it('migrates sluglines from plain text', () => {
    const doc = migratePlainToScreenplay('INT. BAR - NIGHT\n\nBob enters.')
    expect(doc.lines[0].element).toBe('scene_heading')
    expect(doc.lines[1].element).toBe('action')
  })

  it('paginates at industry line count', () => {
    const lines = Array.from({ length: LINES_PER_PAGE + 3 }, (_, i) =>
      createScreenplayLine('action', `Line ${i}`)
    )
    const pages = paginateScreenplay(lines)
    expect(pages).toHaveLength(2)
    expect(pages[0].lines).toHaveLength(LINES_PER_PAGE)
    expect(pages[1].pageNumber).toBe(2)
  })

  it('follows screenplay element flow after Enter', () => {
    expect(nextElementAfter('character')).toBe('dialogue')
    expect(nextElementAfter('scene_heading')).toBe('action')
    expect(nextElementAfter('action')).toBe('character')
    expect(nextElementAfter('dialogue')).toBe('character')
    expect(nextElementAfter('fade_in')).toBe('scene_heading')
    expect(elementAfterLine()).toBe('scene_heading')
    expect(elementAfterLine('scene_heading')).toBe('action')
  })
})
