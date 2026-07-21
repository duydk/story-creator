import {
  ELEMENT_LABELS,
  SCREENPLAY_ELEMENTS,
  SCREENPLAY_VERSION,
  type ScreenplayDocument,
  type ScreenplayElement,
  type ScreenplayLine
} from './types'
import { normalizeElement } from './utils'
import { isImsdbScript, parseImsdbScript } from './imsdb'

let lineCounter = 0

export function newLineId(): string {
  lineCounter += 1
  return `sl-${Date.now()}-${lineCounter}`
}

export function createScreenplayLine(
  element: ScreenplayElement,
  text = ''
): ScreenplayLine {
  return { id: newLineId(), element, text }
}

export function emptyScreenplayDocument(): ScreenplayDocument {
  return {
    v: SCREENPLAY_VERSION,
    lines: [
      createScreenplayLine('fade_in', 'FADE IN:'),
      createScreenplayLine('scene_heading', 'INT. LOCATION - DAY')
    ]
  }
}

/** Blank content for a new script page (not the first page). */
export function blankScriptPageContent(): string {
  return serializeScreenplayContent({
    v: SCREENPLAY_VERSION,
    lines: [createScreenplayLine('action', '')]
  })
}

export function isScreenplayContent(content: string): boolean {
  const trimmed = content.trim()
  if (!trimmed.startsWith('{')) return false
  try {
    const parsed = JSON.parse(trimmed) as { v?: number; lines?: unknown }
    return parsed.v === SCREENPLAY_VERSION && Array.isArray(parsed.lines)
  } catch {
    return false
  }
}

const SLUGLINE_RE = /^(INT\.|EXT\.|INT\/EXT\.|EXT\/INT\.|I\/E\.)/i
const TRANSITION_RE = /^(CUT TO:|FADE IN:|FADE OUT\.|DISSOLVE TO:)/i
const INTERCUT_RE = /^INTERCUT/i
const SHOT_RE = /(POV|'S POV)$/i

function guessElement(text: string, previous?: ScreenplayElement): ScreenplayElement {
  const trimmed = text.trim()
  if (!trimmed) return previous === 'character' ? 'dialogue' : 'action'
  if (trimmed === 'FADE IN:') return 'fade_in'
  if (SLUGLINE_RE.test(trimmed)) return 'scene_heading'
  if (INTERCUT_RE.test(trimmed)) return 'intercut'
  if (TRANSITION_RE.test(trimmed)) return trimmed === 'FADE IN:' ? 'fade_in' : 'transition'
  if (SHOT_RE.test(trimmed) && trimmed === trimmed.toUpperCase()) return 'shot'
  if (trimmed.startsWith('(') && trimmed.endsWith(')')) return 'parenthetical'
  if (
    previous === 'character' ||
    (previous === 'parenthetical' && /^[A-Z0-9 .'-]+$/.test(trimmed))
  ) {
    return previous === 'character' ? 'dialogue' : 'parenthetical'
  }
  if (
    /^[A-Z0-9 .'()-]{2,}$/.test(trimmed) &&
    trimmed.length < 45 &&
    !SLUGLINE_RE.test(trimmed) &&
    !INTERCUT_RE.test(trimmed)
  ) {
    if (previous === 'action' || previous === 'dialogue' || previous === 'scene_heading') {
      return 'character'
    }
    if (trimmed.length < 24 && !trimmed.includes('.')) return 'subheader'
    return 'character'
  }
  return 'action'
}

function stripHtml(content: string): string {
  return content
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim()
}

export function migratePlainToScreenplay(content: string): ScreenplayDocument {
  if (isImsdbScript(content)) return parseImsdbScript(content)

  const plain = stripHtml(content)
  if (!plain) return emptyScreenplayDocument()

  const paragraphs = plain.split(/\n{2,}/).flatMap((p) => p.split('\n'))
  let previous: ScreenplayElement | undefined
  const lines = paragraphs
    .map((p) => p.trim())
    .filter(Boolean)
    .map((text) => {
      const element = guessElement(text, previous)
      previous = element
      return createScreenplayLine(element, text)
    })

  return { v: SCREENPLAY_VERSION, lines: lines.length ? lines : emptyScreenplayDocument().lines }
}

export function parseScreenplayContent(content: string): ScreenplayDocument {
  if (!content.trim()) return emptyScreenplayDocument()
  if (!isScreenplayContent(content)) return migratePlainToScreenplay(content)
  try {
    const parsed = JSON.parse(content) as ScreenplayDocument
    if (!Array.isArray(parsed.lines)) return emptyScreenplayDocument()
    return {
      v: SCREENPLAY_VERSION,
      lines: parsed.lines.map((line) => ({
        id: line.id || newLineId(),
        element: normalizeElement(line.element),
        text: line.text ?? ''
      }))
    }
  } catch {
    return migratePlainToScreenplay(content)
  }
}

export function serializeScreenplayContent(doc: ScreenplayDocument): string {
  return JSON.stringify({ v: SCREENPLAY_VERSION, lines: doc.lines })
}

/** Flatten screenplay JSON to plain prose (when switching to novel). */
export function screenplayToPlainText(content: string): string {
  if (!isScreenplayContent(content)) return content
  return parseScreenplayContent(content)
    .lines.map((line) => line.text.trim())
    .filter(Boolean)
    .join('\n\n')
}

export function nextElementAfter(current: ScreenplayElement): ScreenplayElement {
  switch (current) {
    case 'fade_in':
      return 'scene_heading'
    case 'scene_heading':
      return 'action'
    case 'subheader':
      return 'action'
    case 'action':
      return 'character'
    case 'character':
      return 'dialogue'
    case 'parenthetical':
      return 'dialogue'
    case 'dialogue':
      return 'character'
    case 'transition':
      return 'scene_heading'
    case 'intercut':
      return 'scene_heading'
    case 'shot':
      return 'action'
    default:
      return 'action'
  }
}

/** Suggested element when inserting after `previous` (start of script when omitted). */
export function elementAfterLine(previous?: ScreenplayElement | null): ScreenplayElement {
  if (!previous) return 'scene_heading'
  return nextElementAfter(previous)
}

export function cycleElement(current: ScreenplayElement): ScreenplayElement {
  const index = SCREENPLAY_ELEMENTS.indexOf(current)
  return SCREENPLAY_ELEMENTS[(index + 1) % SCREENPLAY_ELEMENTS.length]
}

export function elementPlaceholder(element: ScreenplayElement): string {
  switch (element) {
    case 'fade_in':
      return 'FADE IN:'
    case 'scene_heading':
      return 'INT. COFFEE SHOP - DAY'
    case 'subheader':
      return 'HALLWAY'
    case 'action':
      return 'Action description…'
    case 'character':
      return 'CHARACTER (V.O.)'
    case 'parenthetical':
      return '(whispering)'
    case 'dialogue':
      return 'Dialogue…'
    case 'transition':
      return 'CUT TO:'
    case 'intercut':
      return 'INTERCUT - PHONE CONVERSATION'
    case 'shot':
      return "CHARACTER'S POV"
    default:
      return ELEMENT_LABELS[element]
  }
}

export function tutorialScreenplayScene5(): string {
  return serializeScreenplayContent({
    v: SCREENPLAY_VERSION,
    lines: [
      createScreenplayLine('scene_heading', 'INT. COFFEE SHOP - DAY'),
      createScreenplayLine(
        'action',
        'Alice and Bob share a quiet corner table. Morning light filters through the window.'
      ),
      createScreenplayLine('character', 'ALICE'),
      createScreenplayLine('dialogue', 'I thought we had something real.'),
      createScreenplayLine('character', 'BOB (CONT\'D)'),
      createScreenplayLine('dialogue', 'We do. This is real.')
    ]
  })
}

export function tutorialScreenplayScene8(): string {
  return serializeScreenplayContent({
    v: SCREENPLAY_VERSION,
    lines: [
      createScreenplayLine('scene_heading', 'INT. HOUSE PARTY - NIGHT'),
      createScreenplayLine(
        'action',
        'Music pulses. Bob pulls Carol close and kisses her. Alice watches from the doorway.'
      ),
      createScreenplayLine('character', 'ALICE'),
      createScreenplayLine('parenthetical', '(quietly)'),
      createScreenplayLine('dialogue', 'Bob...'),
      createScreenplayLine('transition', 'CUT TO:')
    ]
  })
}

export function tutorialScreenplayScene12(): string {
  return serializeScreenplayContent({
    v: SCREENPLAY_VERSION,
    lines: [
      createScreenplayLine('scene_heading', 'EXT. CITY STREET - DAY'),
      createScreenplayLine('action', 'Alice and Bob meet on the sidewalk. Traffic hums behind them.'),
      createScreenplayLine('character', 'ALICE'),
      createScreenplayLine('dialogue', "I can't pretend I didn't see it."),
      createScreenplayLine('character', 'BOB'),
      createScreenplayLine('parenthetical', '(ashamed)'),
      createScreenplayLine('dialogue', "I'm sorry. I never meant to hurt you.")
    ]
  })
}
