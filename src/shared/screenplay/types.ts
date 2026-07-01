export const SCREENPLAY_VERSION = 1

export type ScreenplayElement =
  | 'fade_in'
  | 'scene_heading'
  | 'subheader'
  | 'action'
  | 'character'
  | 'parenthetical'
  | 'dialogue'
  | 'transition'
  | 'intercut'
  | 'shot'

export interface ScreenplayLine {
  id: string
  element: ScreenplayElement
  text: string
}

export interface ScreenplayDocument {
  v: typeof SCREENPLAY_VERSION
  lines: ScreenplayLine[]
}

/** Toolbar order — most-used first. */
export const SCREENPLAY_ELEMENTS: ScreenplayElement[] = [
  'fade_in',
  'scene_heading',
  'subheader',
  'action',
  'character',
  'parenthetical',
  'dialogue',
  'transition',
  'intercut',
  'shot'
]

export const ELEMENT_LABELS: Record<ScreenplayElement, string> = {
  fade_in: 'Fade In',
  scene_heading: 'Scene',
  subheader: 'Subheader',
  action: 'Action',
  character: 'Character',
  parenthetical: 'Parenthetical',
  dialogue: 'Dialogue',
  transition: 'Transition',
  intercut: 'Intercut',
  shot: 'Shot'
}

export interface FormatGuideEntry {
  element: ScreenplayElement
  title: string
  description: string
  example: string
}

/** Industry-standard element reference (US feature screenplay). */
export const SCREENPLAY_FORMAT_GUIDE: FormatGuideEntry[] = [
  {
    element: 'fade_in',
    title: 'Fade In',
    description: 'Opens the screenplay. Appears once at the top of page 1, right-aligned.',
    example: 'FADE IN:'
  },
  {
    element: 'scene_heading',
    title: 'Scene Heading (Slugline)',
    description:
      'One line: INT. or EXT., location, dash, time of day. Starts every new scene. Production scripts add scene numbers in the margins.',
    example: 'EXT. SUBURBAN HOME - NIGHT'
  },
  {
    element: 'subheader',
    title: 'Subheader',
    description: 'Marks a smaller location change within an existing scene (e.g. moving to a hallway).',
    example: 'HALLWAY'
  },
  {
    element: 'action',
    title: 'Action',
    description: 'Present-tense description of what the audience sees and hears. Full width.',
    example: 'A dark figure emerges from the shadows.'
  },
  {
    element: 'transition',
    title: 'Transition',
    description: 'Editing direction between scenes. Right-aligned, uppercase.',
    example: 'CUT TO:'
  },
  {
    element: 'character',
    title: 'Character',
    description:
      "Speaking character name, centered and uppercase. Add extensions on the same line: (V.O.) voice-over, (O.S.) off-screen, (CONT'D) continued.",
    example: 'FILBERT (V.O.)'
  },
  {
    element: 'parenthetical',
    title: 'Parenthetical (Wryly)',
    description: 'Brief delivery note or small action under the character name, in parentheses.',
    example: '(whispering)'
  },
  {
    element: 'dialogue',
    title: 'Dialogue',
    description: 'What the character says. Narrower column, centered on the page.',
    example: "I don't think we're in Kansas anymore."
  },
  {
    element: 'intercut',
    title: 'Intercut',
    description: 'Cross-cutting between two locations (phone calls, parallel action).',
    example: 'INTERCUT - PHONE CONVERSATION'
  },
  {
    element: 'shot',
    title: 'Shot',
    description: 'Specific camera angle or POV. Use sparingly — directors prefer action lines.',
    example: "FILBERT'S POV"
  }
]

/** US letter screenplay: ~54 lines per page at 12pt Courier. */
export const LINES_PER_PAGE = 54

/** US Letter at 96dpi — matches `.screenplay-page` in the renderer. */
export const SCREENPLAY_PAGE_HEIGHT_PX = 1056
export const SCREENPLAY_PAGE_MARGIN_TOP_PX = 96
export const SCREENPLAY_PAGE_MARGIN_BOTTOM_PX = 96
export const SCREENPLAY_PAGE_CONTENT_HEIGHT_PX =
  SCREENPLAY_PAGE_HEIGHT_PX - SCREENPLAY_PAGE_MARGIN_TOP_PX - SCREENPLAY_PAGE_MARGIN_BOTTOM_PX

/** Above this line count, skip DOM height measurement for pagination (keeps UI responsive). */
export const LARGE_SCREENPLAY_LINE_COUNT = 400
