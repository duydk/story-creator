import {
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

/** Split by element count (~54 lines/page). Used as a fallback before layout measurement. */
export function paginateScreenplay(lines: ScreenplayLine[]): ScreenplayPage[] {
  if (lines.length === 0) {
    return [{ pageNumber: 1, lines: [] }]
  }

  const pages: ScreenplayPage[] = []
  const linesPerPage = 54
  for (let i = 0; i < lines.length; i += linesPerPage) {
    pages.push({
      pageNumber: pages.length + 1,
      lines: lines.slice(i, i + linesPerPage)
    })
  }
  return pages
}

/** Split lines across pages based on rendered height (Word-style auto page breaks). */
export function paginateScreenplayByHeight(
  lines: ScreenplayLine[],
  heights: number[],
  maxHeight = SCREENPLAY_PAGE_CONTENT_HEIGHT_PX
): ScreenplayPage[] {
  if (lines.length === 0) {
    return [{ pageNumber: 1, lines: [] }]
  }

  const pages: ScreenplayPage[] = []
  let bucket: ScreenplayLine[] = []
  let used = 0

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    const height = Math.max(heights[i] ?? 0, 1)

    if (shouldStartNewPageBeforeLine(line, bucket)) {
      bucket = flushPage(pages, bucket)
      used = 0
    }

    if (used + height > maxHeight && bucket.length > 0) {
      bucket = flushPage(pages, bucket)
      used = 0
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
