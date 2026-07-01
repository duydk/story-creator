import type { ScreenplayElement } from './types'
import { SCREENPLAY_ELEMENTS } from './types'

/** Map legacy or unknown stored element names to a valid type. */
export function normalizeElement(element: string): ScreenplayElement {
  if (SCREENPLAY_ELEMENTS.includes(element as ScreenplayElement)) {
    return element as ScreenplayElement
  }
  return 'action'
}

/** Scene numbers for production-style margin labels (count scene headings only). */
export function sceneNumberByLineId(
  lines: { id: string; element: ScreenplayElement }[]
): Map<string, number> {
  const map = new Map<string, number>()
  let n = 0
  for (const line of lines) {
    if (line.element === 'scene_heading') {
      n += 1
      map.set(line.id, n)
    }
  }
  return map
}
