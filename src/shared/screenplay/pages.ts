import {
  LINES_PER_PAGE,
  SCREENPLAY_PAGE_CONTENT_HEIGHT_PX,
  type ScreenplayLine
} from './types'

export interface ScreenplayPage {
  pageNumber: number
  lines: ScreenplayLine[]
}

/** Each new scene starts on a fresh page (except the first heading right after FADE IN). */
function shouldStartNewPageBeforeLine(line: ScreenplayLine, bucket: ScreenplayLine[]): boolean {
  if (line.element !== 'scene_heading' || bucket.length === 0) return false
  const onlyFadeIn = bucket.length === 1 && bucket[0]?.element === 'fade_in'
  return !onlyFadeIn
}

function flushPage(pages: ScreenplayPage[], bucket: ScreenplayLine[]): ScreenplayLine[] {
  if (bucket.length > 0) {
    pages.push({ pageNumber: pages.length + 1, lines: bucket })
  }
  return []
}

/** Split by element count (~54 lines/page on Letter). Used as a fallback before layout measurement. */
export function paginateScreenplay(
  lines: ScreenplayLine[],
  linesPerPage = LINES_PER_PAGE
): ScreenplayPage[] {
  if (lines.length === 0) {
    return [{ pageNumber: 1, lines: [] }]
  }

  const pages: ScreenplayPage[] = []
  for (let i = 0; i < lines.length; i += linesPerPage) {
    pages.push({
      pageNumber: pages.length + 1,
      lines: lines.slice(i, i + linesPerPage)
    })
  }
  return pages
}

/** Small buffer so textarea rendering does not clip the last line at page bottom. */
export const SCREENPLAY_PAGINATION_HEIGHT_BUFFER_PX = 12

function blockHeightAtPageStart(line: ScreenplayLine, blockHeight: number): number {
  // Measure layer includes top margins that are removed when a line is first on a page.
  if (line.element === 'scene_heading') {
    return Math.max(1, blockHeight - 24)
  }
  if (line.element === 'subheader') {
    return Math.max(1, blockHeight - 18)
  }
  return blockHeight
}

/** Split lines across pages based on rendered height (Word-style auto page breaks). */
export function paginateScreenplayByHeight(
  lines: ScreenplayLine[],
  stackHeights: number[],
  blockHeights: number[],
  maxHeight = SCREENPLAY_PAGE_CONTENT_HEIGHT_PX
): ScreenplayPage[] {
  if (lines.length === 0) {
    return [{ pageNumber: 1, lines: [] }]
  }

  const pageLimit = Math.max(1, maxHeight - SCREENPLAY_PAGINATION_HEIGHT_BUFFER_PX)
  const pages: ScreenplayPage[] = []
  let bucket: ScreenplayLine[] = []
  let used = 0

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    const heightForLine = (firstOnPage: boolean) =>
      Math.max(
        firstOnPage
          ? blockHeightAtPageStart(line, blockHeights[i] ?? 1)
          : (stackHeights[i] ?? 1),
        1
      )

    if (shouldStartNewPageBeforeLine(line, bucket)) {
      bucket = flushPage(pages, bucket)
      used = 0
    }

    let height = heightForLine(bucket.length === 0)

    if (used + height > pageLimit && bucket.length > 0) {
      bucket = flushPage(pages, bucket)
      used = 0
      height = heightForLine(true)
    }

    bucket.push(line)
    used += height
  }

  flushPage(pages, bucket)
  return pages
}

export function screenplayPagesEqual(a: ScreenplayPage[], b: ScreenplayPage[]): boolean {
  if (a.length !== b.length) return false
  return a.every((page, index) => {
    const other = b[index]!
    if (page.pageNumber !== other.pageNumber) return false
    if (page.lines.length !== other.lines.length) return false
    return page.lines.every((line, lineIndex) => line.id === other.lines[lineIndex]!.id)
  })
}
