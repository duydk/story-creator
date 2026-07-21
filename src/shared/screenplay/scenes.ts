import {
  createScreenplayLine,
  isScreenplayContent,
  parseScreenplayContent,
  serializeScreenplayContent,
  tutorialScreenplayScene12,
  tutorialScreenplayScene5,
  tutorialScreenplayScene8
} from './serialize'
import type { ScreenplayLine } from './types'
import type { CharacterRealName } from '../types'
import { formatCharacterCueForDisplay, normalizeCharacterCueName } from './cues'
import { characterCueLabels } from './character-name'

const SLUGLINE_LOCATION_RE =
  /^(?:INT\.|EXT\.|INT\/EXT\.|EXT\/INT\.|I\/E\.)\s+(.+?)(?:\s*-\s*.+)?$/i

const TIME_SUFFIX_RE =
  /\s*-\s*(DAY|NIGHT|MORNING|EVENING|AFTERNOON|DUSK|DAWN|CONTINUOUS|LATER)\s*$/i

function titleCaseSceneLocation(text: string): string {
  return text
    .toLowerCase()
    .split(/\s+/)
    .map((word) => {
      if (word === '&') return '&'
      return word.charAt(0).toUpperCase() + word.slice(1)
    })
    .join(' ')
}

export function sceneNameFromSlugline(slugline: string): string {
  const trimmed = slugline.trim()
  if (!trimmed) return 'Untitled scene'

  const match = trimmed.match(SLUGLINE_LOCATION_RE)
  const location = match?.[1] ?? trimmed.replace(TIME_SUFFIX_RE, '').trim()
  return titleCaseSceneLocation(location || trimmed)
}

export interface ScreenplaySceneRef {
  lineId: string
  sceneNumber: number
  name: string
}

export function screenplayScenes(content: string): ScreenplaySceneRef[] {
  if (!isScreenplayContent(content)) return []
  const lines = parseScreenplayContent(content).lines
  const scenes: ScreenplaySceneRef[] = []
  let sceneNumber = 0
  for (const line of lines) {
    if (line.element !== 'scene_heading') continue
    sceneNumber += 1
    scenes.push({
      lineId: line.id,
      sceneNumber,
      name: line.text.trim() ? sceneNameFromSlugline(line.text) : `Scene ${sceneNumber}`
    })
  }
  return scenes
}

/** Strip (V.O.), (O.S.), (CONT'D), etc. from a character cue line. */
export { normalizeCharacterCueName, formatCharacterCueForDisplay } from './cues'

/** Labels used to match screenplay character cues to a bible entry. */
export { characterCueLabels } from './character-name'

/** Match a screenplay character cue to a story-bible entry by name or alias. */
export function findCharacterByCue<
  T extends { name: string; realName?: CharacterRealName; background?: { aliases?: string[] } }
>(cue: string, characters: T[]): T | null {
  const normalized = formatCharacterCueForDisplay(cue).toLowerCase()
  if (!normalized) return null

  for (const character of characters) {
    for (const label of characterCueLabels(character)) {
      if (formatCharacterCueForDisplay(label).toLowerCase() === normalized) {
        return character
      }
    }
  }

  for (const character of characters) {
    for (const label of characterCueLabels(character)) {
      const labelLower = formatCharacterCueForDisplay(label).toLowerCase()
      if (labelLower.startsWith(`${normalized} `) || labelLower.split(' ')[0] === normalized) {
        return character
      }
    }
  }

  return null
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function resolveCharacterDisplayName(cueOrName: string, knownNames: string[]): string {
  const normalized = formatCharacterCueForDisplay(cueOrName).toLowerCase()
  const bibleMatch = knownNames.find((name) => name.toLowerCase() === normalized)
  return bibleMatch ?? formatCharacterCueForDisplay(cueOrName)
}

function resolveCharacterBibleName(
  cueOrName: string,
  knownCharacters: { name: string; realName?: CharacterRealName; background?: { aliases?: string[] } }[]
): string {
  const match = findCharacterByCue(cueOrName, knownCharacters)
  return match?.name ?? formatCharacterCueForDisplay(cueOrName)
}

function allBibleNameLabels(
  characters: { name: string; realName?: CharacterRealName; background?: { aliases?: string[] } }[]
): string[] {
  const labels: string[] = []
  for (const character of characters) {
    labels.push(...characterCueLabels(character))
  }
  return labels
}

/** Find story-bible character names mentioned in prose (word-boundary match). */
export function findMentionedCharacterNames(text: string, knownNames: string[]): string[] {
  if (!text.trim() || knownNames.length === 0) return []

  const found: string[] = []
  const seen = new Set<string>()
  const sorted = [...knownNames].sort((a, b) => b.length - a.length)

  for (const name of sorted) {
    const trimmed = name.trim()
    if (!trimmed) continue
    const pattern = new RegExp(`\\b${escapeRegExp(trimmed)}\\b`, 'i')
    if (!pattern.test(text)) continue
    const key = trimmed.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    found.push(trimmed)
  }

  return found.sort((a, b) => a.localeCompare(b))
}

function sceneCastInLineRange(
  lines: ScreenplayLine[],
  start: number,
  end: number,
  knownCharacters: { name: string; realName?: CharacterRealName; background?: { aliases?: string[] } }[] = []
): string[] {
  const speakingKeys = new Set<string>()
  const cast: string[] = []
  const knownNames = allBibleNameLabels(knownCharacters)

  for (let i = start; i < end; i++) {
    const line = lines[i]
    if (line?.element !== 'character' || !line.text.trim()) continue
    const display =
      knownCharacters.length > 0
        ? resolveCharacterBibleName(line.text, knownCharacters)
        : resolveCharacterDisplayName(line.text, knownNames)
    const key = display.toLowerCase()
    if (speakingKeys.has(key)) continue
    speakingKeys.add(key)
    cast.push(display)
  }

  const prose: string[] = []
  for (let i = start; i < end; i++) {
    const line = lines[i]
    if (!line?.text.trim()) continue
    if (
      line.element === 'action' ||
      line.element === 'dialogue' ||
      line.element === 'parenthetical'
    ) {
      prose.push(line.text)
    }
  }

  for (const name of findMentionedCharacterNames(prose.join('\n'), knownNames)) {
    const key = name.toLowerCase()
    if (speakingKeys.has(key)) continue
    speakingKeys.add(key)
    cast.push(name)
  }

  return cast
}

function sceneLineRange(
  lines: ScreenplayLine[],
  sceneLineId: string
): { start: number; end: number } | null {
  const start = lines.findIndex((line) => line.id === sceneLineId)
  if (start < 0 || lines[start]?.element !== 'scene_heading') return null

  const headings = sceneHeadingIndices(lines)
  const sceneIdx = headings.indexOf(start)
  const end = sceneIdx + 1 < headings.length ? headings[sceneIdx + 1]! : lines.length
  return { start, end }
}

/** Characters in one scene: speaking (Character cues) plus bible names mentioned in action/dialogue. */
export function charactersInScreenplayScene(
  content: string,
  sceneLineId: string,
  knownCharacters: { name: string; realName?: CharacterRealName; background?: { aliases?: string[] } }[] = []
): string[] {
  if (!isScreenplayContent(content)) return []
  const lines = parseScreenplayContent(content).lines
  const range = sceneLineRange(lines, sceneLineId)
  if (!range) return []
  return sceneCastInLineRange(lines, range.start, range.end, knownCharacters)
}

/** Map each scene heading line id to its cast (speaking + mentioned). */
export function charactersByScreenplayScene(
  content: string,
  knownCharacters: { name: string; background?: { aliases?: string[] } }[] = []
): Map<string, string[]> {
  const result = new Map<string, string[]>()
  if (!isScreenplayContent(content)) return result

  const lines = parseScreenplayContent(content).lines
  const headings = sceneHeadingIndices(lines)
  for (let i = 0; i < headings.length; i++) {
    const start = headings[i]!
    const end = i + 1 < headings.length ? headings[i + 1]! : lines.length
    const sceneLineId = lines[start]!.id
    result.set(sceneLineId, sceneCastInLineRange(lines, start, end, knownCharacters))
  }
  return result
}

function sceneHeadingIndices(lines: ScreenplayLine[]): number[] {
  return lines
    .map((line, index) => (line.element === 'scene_heading' ? index : -1))
    .filter((index) => index >= 0)
}

export interface InsertScreenplaySceneResult {
  content: string
  newSceneLineId: string
}

/** Insert a new scene after `afterSceneLineId`, or after the last scene when omitted. */
export function insertScreenplayScene(
  content: string,
  afterSceneLineId?: string | null
): InsertScreenplaySceneResult {
  const doc = parseScreenplayContent(content)
  const lines = [...doc.lines]
  const headings = sceneHeadingIndices(lines)
  const heading = createScreenplayLine('scene_heading', 'INT. LOCATION - DAY')
  const action = createScreenplayLine('action', '')

  let insertAt = lines.length
  if (afterSceneLineId) {
    const start = lines.findIndex((line) => line.id === afterSceneLineId)
    if (start >= 0 && lines[start]?.element === 'scene_heading') {
      const sceneIdx = headings.indexOf(start)
      insertAt =
        sceneIdx >= 0 && sceneIdx + 1 < headings.length ? headings[sceneIdx + 1]! : lines.length
    }
  } else if (headings.length > 0) {
    insertAt = lines.length
  }

  lines.splice(insertAt, 0, heading, action)
  return {
    content: serializeScreenplayContent({ v: doc.v, lines }),
    newSceneLineId: heading.id
  }
}

/** Remove a scene and all of its lines. Returns null if it is the only scene. */
export function removeScreenplayScene(content: string, sceneLineId: string): string | null {
  const doc = parseScreenplayContent(content)
  const lines = [...doc.lines]
  const headings = sceneHeadingIndices(lines)
  if (headings.length <= 1) return null

  const start = lines.findIndex((line) => line.id === sceneLineId)
  if (start < 0 || lines[start]?.element !== 'scene_heading') return null

  const sceneIdx = headings.indexOf(start)
  const end = sceneIdx + 1 < headings.length ? headings[sceneIdx + 1]! : lines.length
  lines.splice(start, end - start)

  return serializeScreenplayContent({ v: doc.v, lines })
}

export function mergeScreenplayContents(contents: string[]): string {
  const merged: ScreenplayLine[] = []
  for (const content of contents) {
    if (!isScreenplayContent(content)) continue
    for (const line of parseScreenplayContent(content).lines) {
      if (merged.length > 0 && line.element === 'fade_in') continue
      merged.push(line)
    }
  }
  if (merged.length === 0) {
    return serializeScreenplayContent({ v: 1, lines: [] })
  }
  return serializeScreenplayContent({ v: 1, lines: merged })
}

/** Legacy mini tutorial script (Alice & Bob), used in unit tests. */
export function legacyTutorialScreenplay(): string {
  return mergeScreenplayContents([
    tutorialScreenplayScene5(),
    tutorialScreenplayScene8(),
    tutorialScreenplayScene12()
  ])
}
