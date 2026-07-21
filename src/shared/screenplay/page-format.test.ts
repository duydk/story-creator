import { describe, expect, it } from 'vitest'
import { estimatedLinesPerPage, getScreenplayPageFormat, SCREENPLAY_PAGE_FORMATS } from './page-format'

describe('screenplay page format', () => {
  it('derives US Letter height from width and paper ratio', () => {
    const letter = getScreenplayPageFormat('letter')
    expect(letter.widthPx).toBe(816)
    expect(letter.heightPx).toBe(Math.round((816 * 11) / 8.5))
    expect(letter.contentHeightPx).toBe(letter.heightPx - letter.marginTopPx - letter.marginBottomPx)
  })

  it('derives A4 height from width and paper ratio', () => {
    const a4 = getScreenplayPageFormat('a4')
    expect(a4.widthPx).toBe(794)
    expect(a4.heightPx).toBe(Math.round((794 * 297) / 210))
    expect(a4.contentHeightPx).toBe(a4.heightPx - a4.marginTopPx - a4.marginBottomPx)
  })

  it('scales dialogue layout from content width ratio', () => {
    const letter = SCREENPLAY_PAGE_FORMATS.letter
    const a4 = SCREENPLAY_PAGE_FORMATS.a4
    expect(a4.dialogueWidthPx).toBeLessThan(letter.dialogueWidthPx)
    expect(a4.contentWidthPx).toBeLessThan(letter.contentWidthPx)
  })

  it('estimates lines per page from content height, not a fixed count', () => {
    const letter = getScreenplayPageFormat('letter')
    const a4 = getScreenplayPageFormat('a4')
    expect(estimatedLinesPerPage(letter)).toBe(Math.round(letter.contentHeightPx / 18))
    expect(estimatedLinesPerPage(a4)).toBeGreaterThan(estimatedLinesPerPage(letter))
  })
})
