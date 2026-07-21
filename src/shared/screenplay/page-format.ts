export type ScreenplayPageSize = 'letter' | 'a4'

/** Reference US Letter width at 96dpi — margins scale from this baseline. */
const REFERENCE_WIDTH_PX = 816

export interface ScreenplayPageFormat {
  id: ScreenplayPageSize
  label: string
  sizeLabel: string
  widthRatio: number
  heightRatio: number
  widthPx: number
  heightPx: number
  marginTopPx: number
  marginBottomPx: number
  marginLeftPx: number
  marginRightPx: number
  contentHeightPx: number
  contentWidthPx: number
  characterIndentPx: number
  dialogueWidthPx: number
  dialogueIndentPx: number
}

function createPageFormat(
  id: ScreenplayPageSize,
  label: string,
  sizeLabel: string,
  widthRatio: number,
  heightRatio: number,
  widthPx: number
): ScreenplayPageFormat {
  const scale = widthPx / REFERENCE_WIDTH_PX
  const heightPx = Math.round((widthPx * heightRatio) / widthRatio)
  const marginTopPx = Math.round(96 * scale)
  const marginBottomPx = Math.round(96 * scale)
  const marginLeftPx = Math.round(144 * scale)
  const marginRightPx = Math.round(96 * scale)
  const contentHeightPx = heightPx - marginTopPx - marginBottomPx
  const contentWidthPx = widthPx - marginLeftPx - marginRightPx
  const contentScale = contentWidthPx / 576

  return {
    id,
    label,
    sizeLabel,
    widthRatio,
    heightRatio,
    widthPx,
    heightPx,
    marginTopPx,
    marginBottomPx,
    marginLeftPx,
    marginRightPx,
    contentHeightPx,
    contentWidthPx,
    characterIndentPx: Math.round(211 * contentScale),
    dialogueWidthPx: Math.round(336 * contentScale),
    dialogueIndentPx: Math.round(96 * contentScale)
  }
}

/** US Letter — 8.5″×11″ at 96dpi, standard screenplay margins. */
const LETTER = createPageFormat('letter', 'Letter', '8.5″×11″', 8.5, 11, 816)

/** ISO A4 — 210×297 mm at 96dpi, same margin proportions as Letter. */
const A4 = createPageFormat('a4', 'A4', '210×297 mm', 210, 297, 794)

export const SCREENPLAY_PAGE_FORMATS: Record<ScreenplayPageSize, ScreenplayPageFormat> = {
  letter: LETTER,
  a4: A4
}

export function getScreenplayPageFormat(size: ScreenplayPageSize): ScreenplayPageFormat {
  return SCREENPLAY_PAGE_FORMATS[size]
}

/** Rough guide for UI — not used for pagination. */
export function estimatedLinesPerPage(format: ScreenplayPageFormat, lineHeightPx = 18): number {
  return Math.max(1, Math.round(format.contentHeightPx / lineHeightPx))
}
