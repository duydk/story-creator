import godfatherDoc from './samples/godfather-screenplay.json'
import { serializeScreenplayContent } from './serialize'
import type { ScreenplayDocument } from './types'

const godfather = godfatherDoc as ScreenplayDocument

/** Default sample screenplay (The Godfather, 1972). */
export function defaultSampleScreenplay(): string {
  return serializeScreenplayContent(godfather)
}
