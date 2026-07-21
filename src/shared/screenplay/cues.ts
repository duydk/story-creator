/** Strip (V.O.), (O.S.), (CONT'D), etc. from a character cue line. */
export function normalizeCharacterCueName(text: string): string {
  return text
    .trim()
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Title-case a character cue for UI (ALICE → Alice). */
export function formatCharacterCueForDisplay(text: string): string {
  const base = normalizeCharacterCueName(text)
  if (!base) return ''
  return base
    .toLowerCase()
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}
