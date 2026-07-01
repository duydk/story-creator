import { createScreenplayLine } from './serialize'
import { SCREENPLAY_VERSION, type ScreenplayDocument, type ScreenplayElement, type ScreenplayLine } from './types'

const SLUGLINE_RE = /^(INT\.|EXT\.|INT\/EXT\.|EXT\/INT\.|I\/E\.)/i
const FADE_IN_RE = /^FADE IN:/i
const TRANSITION_RE = /^(CUT TO:|FADE OUT\.|DISSOLVE TO:|MATCH CUT TO:)/i
const SUBHEADER_RE = /^(ANGLE:|BEGIN |SONG |END |MONTAGE|TITLE CARD|SUPER:)/i

/** Detect IMSDb markdown-style script exports (e.g. Toy Story). */
export function isImsdbScript(content: string): boolean {
  const sample = content.slice(0, 8000)
  return (
    /imsdb\.com/i.test(sample) ||
    /\*\*FADE IN:/i.test(sample) ||
    (/\*\*INT\./i.test(sample) && /\*\*[A-Z][A-Z0-9 .'()-]*(\([^)]+\))?\*\*/.test(sample))
  )
}

function isCharacterCue(segment: string): boolean {
  const text = segment.trim()
  if (!text || text.length > 52) return false
  if (SLUGLINE_RE.test(text) || FADE_IN_RE.test(text) || TRANSITION_RE.test(text)) return false
  if (SUBHEADER_RE.test(text)) return false
  if (/^TOY STORY$/i.test(text) || /^FINAL DRAFT$/i.test(text)) return false
  if (/[!?]{2,}/.test(text) && !/\([^)]+\)/.test(text)) return false

  const withoutParens = text.replace(/\([^)]*\)/g, '').trim()
  if (!withoutParens || !/^[A-Z0-9 .'-]+$/.test(withoutParens)) return false
  return true
}

function isLikelyActionChunk(text: string): boolean {
  const t = text.trim()
  if (!t) return false
  if (/^\([^)]+\)$/.test(t)) return false
  return /^(A |An |The |Andy|Molly|Woody|Buzz|Mr\.|Mrs\.|Ms\.|One |Next,|Meanwhile|He |She |They |It |We |Woody,|Buzz,|Rex |Hamm |Lenny |Slink|Potato|GROUP |TOY |SMASH|SONG |ANGLE|INT\.|EXT\.|\\--)/i.test(
    t
  )
}

function normalizeSpaces(text: string): string {
  return text.replace(/\s{2,}/g, ' ').trim()
}

function pushLine(lines: ScreenplayLine[], element: ScreenplayElement, text: string): void {
  const normalized = normalizeSpaces(text)
  if (!normalized) return
  lines.push(createScreenplayLine(element, normalized))
}

function splitInlineParentheticals(text: string, lines: ScreenplayLine[], defaultElement: 'dialogue' | 'action'): void {
  const pattern = /\(([^)]+)\)/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = pattern.exec(text)) !== null) {
    const before = text.slice(lastIndex, match.index).trim()
    if (before) pushLine(lines, defaultElement, before)
    pushLine(lines, 'parenthetical', `(${match[1]!.trim()})`)
    lastIndex = match.index + match[0].length
  }

  const tail = text.slice(lastIndex).trim()
  if (tail) pushLine(lines, defaultElement, tail)
}

function processProseBlock(text: string, lines: ScreenplayLine[], afterCharacter: boolean): void {
  const trimmed = text.trim()
  if (!trimmed) return

  if (!afterCharacter) {
    for (const paragraph of trimmed.split(/\n{2,}/)) {
      const block = paragraph.trim()
      if (!block) continue
      if (SUBHEADER_RE.test(block) && block.length < 80) {
        pushLine(lines, 'subheader', block)
      } else {
        pushLine(lines, 'action', block)
      }
    }
    return
  }

  const chunks = trimmed
    .split(/\s{10,}|\n+/)
    .map((part) => part.trim())
    .filter(Boolean)

  let inDialogue = true
  for (const chunk of chunks) {
    if (/^\([^)]+\)$/.test(chunk)) {
      pushLine(lines, 'parenthetical', chunk)
      continue
    }

    if (inDialogue && !isLikelyActionChunk(chunk)) {
      splitInlineParentheticals(chunk, lines, 'dialogue')
      continue
    }

    inDialogue = false
    splitInlineParentheticals(chunk, lines, 'action')
  }
}

function findScriptBody(raw: string): string {
  const fade = raw.search(/\*\*FADE IN:/i)
  if (fade >= 0) return raw.slice(fade)
  const slug = raw.search(/\*\*INT\./i)
  if (slug >= 0) return raw.slice(slug)
  return raw
}

/** Extract title from IMSDb export header when present. */
export function imsdbScriptTitle(raw: string): string | null {
  const titled = raw.match(/^Title:\s*(.+)$/im)
  if (titled?.[1]) return titled[1].trim()

  const bold = raw.match(/\*\*([A-Z][A-Z0-9 '&:.-]{2,})\*\*/)
  if (bold?.[1] && !/^FADE IN/i.test(bold[1])) return bold[1].trim()

  return null
}

/** Parse an IMSDb HTML/markdown script export into screenplay lines. */
export function parseImsdbScript(raw: string): ScreenplayDocument {
  const body = findScriptBody(raw)
  const segments = body.split(/\*\*/).map((part) => part.trim()).filter(Boolean)
  const lines: ScreenplayLine[] = []
  let afterCharacter = false

  for (const segment of segments) {
    if (FADE_IN_RE.test(segment)) {
      pushLine(lines, 'fade_in', 'FADE IN:')
      afterCharacter = false
      continue
    }

    if (SLUGLINE_RE.test(segment)) {
      pushLine(lines, 'scene_heading', segment)
      afterCharacter = false
      continue
    }

    if (TRANSITION_RE.test(segment)) {
      pushLine(lines, 'transition', segment)
      afterCharacter = false
      continue
    }

    if (SUBHEADER_RE.test(segment) && segment.length < 100) {
      pushLine(lines, 'subheader', segment)
      afterCharacter = false
      continue
    }

    if (isCharacterCue(segment)) {
      pushLine(lines, 'character', segment)
      afterCharacter = true
      continue
    }

    processProseBlock(segment, lines, afterCharacter)
    afterCharacter = false
  }

  return {
    v: SCREENPLAY_VERSION,
    lines: lines.length ? lines : [createScreenplayLine('fade_in', 'FADE IN:')]
  }
}
