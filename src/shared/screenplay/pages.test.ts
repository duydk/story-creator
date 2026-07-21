import { describe, expect, it } from 'vitest'
import { createScreenplayLine } from './serialize'
import { paginateScreenplay, paginateScreenplayByHeight } from './pages'
import { LINES_PER_PAGE, SCREENPLAY_PAGE_CONTENT_HEIGHT_PX } from './types'

describe('paginateScreenplay', () => {
  it('paginates at industry line count', () => {
    const lines = Array.from({ length: LINES_PER_PAGE + 3 }, (_, i) =>
      createScreenplayLine('action', `Line ${i}`)
    )
    const pages = paginateScreenplay(lines)
    expect(pages).toHaveLength(2)
    expect(pages[0]!.lines).toHaveLength(LINES_PER_PAGE)
    expect(pages[1]!.pageNumber).toBe(2)
  })

  it('paginates by measured height', () => {
    const lines = [
      createScreenplayLine('action', 'A'),
      createScreenplayLine('action', 'B'),
      createScreenplayLine('action', 'C')
    ]
    const pages = paginateScreenplayByHeight(lines, [200, 100, 100], [200, 100, 100], 250)
    expect(pages).toHaveLength(2)
    expect(pages[0]!.lines.map((l) => l.text)).toEqual(['A'])
    expect(pages[1]!.lines.map((l) => l.text)).toEqual(['B', 'C'])
  })

  it('uses full page content height constant', () => {
    expect(SCREENPLAY_PAGE_CONTENT_HEIGHT_PX).toBe(864)
  })

  it('starts each new scene heading on a fresh page', () => {
    const lines = [
      createScreenplayLine('scene_heading', 'INT. A - DAY'),
      createScreenplayLine('action', 'Short'),
      createScreenplayLine('scene_heading', 'INT. B - NIGHT'),
      createScreenplayLine('action', 'Also short')
    ]
    const pages = paginateScreenplayByHeight(
      lines,
      [50, 50, 50, 50],
      [50, 50, 50, 50],
      10_000
    )
    expect(pages).toHaveLength(2)
    expect(pages[0]!.lines.map((l) => l.text)).toEqual(['INT. A - DAY', 'Short'])
    expect(pages[1]!.lines[0]?.text).toBe('INT. B - NIGHT')
  })

  it('keeps fade in on the same page as the opening scene', () => {
    const lines = [
      createScreenplayLine('fade_in', 'FADE IN:'),
      createScreenplayLine('scene_heading', 'INT. A - DAY'),
      createScreenplayLine('action', 'Open')
    ]
    const pages = paginateScreenplayByHeight(lines, [40, 40, 40], [40, 40, 40], 10_000)
    expect(pages).toHaveLength(1)
    expect(pages[0]!.lines.map((l) => l.element)).toEqual([
      'fade_in',
      'scene_heading',
      'action'
    ])
  })

  it('uses block height when a line starts a page after overflow', () => {
    const lines = [
      createScreenplayLine('action', 'A'),
      createScreenplayLine('action', 'B'),
      createScreenplayLine('action', 'C')
    ]
    const pages = paginateScreenplayByHeight(
      lines,
      [60, 50, 50],
      [60, 30, 50],
      112
    )
    expect(pages).toHaveLength(2)
    expect(pages[0]!.lines.map((l) => l.text)).toEqual(['A'])
    expect(pages[1]!.lines.map((l) => l.text)).toEqual(['B', 'C'])
  })
})
