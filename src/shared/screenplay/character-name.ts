import type { Character, CharacterGender, CharacterRealName } from '../types'
import { formatCharacterCueForDisplay } from './cues'

export function formatRealName(realName: CharacterRealName): string {
  return [realName.first.trim(), realName.last.trim()].filter(Boolean).join(' ')
}

function isEmptyRealName(realName?: CharacterRealName): boolean {
  if (!realName) return true
  return !realName.first.trim() && !realName.last.trim()
}

function trimRealName(realName: CharacterRealName): CharacterRealName {
  return { first: realName.first.trim(), last: realName.last.trim() }
}

function isDisplayNameFromPreferredAlias(
  rawName: string,
  aliases: string[],
  preferredAlias?: string | null
): boolean {
  const preferred = preferredAlias?.trim()
  if (!preferred || !aliases.includes(preferred)) return false
  return formatCharacterCueForDisplay(preferred) === formatCharacterCueForDisplay(rawName)
}

function resolvedRealName(character: Character): CharacterRealName {
  const storedRealName = character.background.realName
  if (!isEmptyRealName(character.realName)) return trimRealName(character.realName)
  if (!isEmptyRealName(storedRealName)) return trimRealName(storedRealName!)

  const aliases = (character.background.aliases ?? []).map((alias) => alias.trim()).filter(Boolean)
  const rawName = character.name.trim()
  if (!rawName) return { first: '', last: '' }

  if (isDisplayNameFromPreferredAlias(rawName, aliases, character.background.preferredAlias)) {
    return { first: '', last: '' }
  }

  return splitNameToRealName(rawName)
}

const VALID_GENDERS = new Set<CharacterGender>(['female', 'male', 'nonbinary', 'other'])

export function normalizeCharacterGender(
  gender: CharacterGender | null | undefined
): CharacterGender | undefined {
  if (!gender || !VALID_GENDERS.has(gender)) return undefined
  return gender
}

export function splitNameToRealName(name: string): CharacterRealName {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return { first: '', last: '' }
  if (parts.length === 1) return { first: parts[0]!, last: '' }
  return { first: parts[0]!, last: parts.slice(1).join(' ') }
}

/** Commonly used display name: selected alias, or real name when none is chosen. */
export function computeCharacterDisplayName(
  realName: CharacterRealName,
  aliases: string[],
  preferredAlias?: string | null
): string {
  const preferred = preferredAlias?.trim()
  if (preferred && aliases.some((alias) => alias.trim() === preferred)) {
    return formatCharacterCueForDisplay(preferred)
  }
  return formatCharacterCueForDisplay(formatRealName(realName))
}

export function normalizeCharacter(character: Character): Character {
  const background = character.background
  const realName = resolvedRealName(character)
  const aliases = (background.aliases ?? []).map((alias) => alias.trim()).filter(Boolean)
  let preferredAlias = background.preferredAlias ?? null
  if (preferredAlias && !aliases.includes(preferredAlias)) {
    preferredAlias = null
  }

  const name = computeCharacterDisplayName(realName, aliases, preferredAlias)
  const { realName: _stored, ...backgroundRest } = background

  return {
    ...character,
    realName,
    name,
    gender: normalizeCharacterGender(character.gender),
    background: {
      ...backgroundRest,
      aliases,
      preferredAlias
    }
  }
}

export function characterHasIdentity(character: Character): boolean {
  const normalized = normalizeCharacter(character)
  return Boolean(normalized.name.trim())
}

export function characterCueLabels(character: {
  name: string
  realName?: CharacterRealName
  background?: { aliases?: string[] }
}): string[] {
  const seen = new Set<string>()
  const labels: string[] = []
  const add = (label: string) => {
    const trimmed = label.trim()
    if (!trimmed) return
    const key = trimmed.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    labels.push(trimmed)
  }

  add(character.name)
  if (character.realName) add(formatRealName(character.realName))
  for (const alias of character.background?.aliases ?? []) add(alias)
  return labels
}