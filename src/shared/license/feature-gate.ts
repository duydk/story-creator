import type { Edition } from '../types'

export interface EditionLimits {
  maxProjects: number
  maxCharacters: number
  maxEvents: number
  maxPlaces: number
  maxBondPairs: number
  maxMotivesPerCharacter: number
  maxNotesPerBlock: number
  allowedFormats: ('book' | 'script' | 'game')[]
  canExport: boolean
  canImport: boolean
  spanEvents: boolean
  absoluteTimeline: boolean
  paragraphTimeAnchors: boolean
  customAttributes: boolean
  customBackgroundTags: boolean
  canUseAi: boolean
}

const DEMO_LIMITS: EditionLimits = {
  maxProjects: 1,
  maxCharacters: 10,
  maxEvents: 5,
  maxPlaces: 5,
  maxBondPairs: 5,
  maxMotivesPerCharacter: 2,
  maxNotesPerBlock: 3,
  allowedFormats: ['book'],
  canExport: false,
  canImport: false,
  spanEvents: false,
  absoluteTimeline: false,
  paragraphTimeAnchors: false,
  customAttributes: false,
  customBackgroundTags: false,
  canUseAi: false
}

const FULL_LIMITS: EditionLimits = {
  maxProjects: Infinity,
  maxCharacters: Infinity,
  maxEvents: Infinity,
  maxPlaces: Infinity,
  maxBondPairs: Infinity,
  maxMotivesPerCharacter: Infinity,
  maxNotesPerBlock: 5,
  allowedFormats: ['book', 'script', 'game'],
  canExport: true,
  canImport: true,
  spanEvents: true,
  absoluteTimeline: true,
  paragraphTimeAnchors: true,
  customAttributes: true,
  customBackgroundTags: true,
  canUseAi: true
}

export function getEditionLimits(edition: Edition): EditionLimits {
  return edition === 'full' ? FULL_LIMITS : DEMO_LIMITS
}

export class FeatureGate {
  constructor(private edition: Edition) {}

  setEdition(edition: Edition): void {
    this.edition = edition
  }

  get limits(): EditionLimits {
    return getEditionLimits(this.edition)
  }

  canCreateProject(currentCount: number): boolean {
    return currentCount < this.limits.maxProjects
  }

  canAddCharacter(current: number): boolean {
    return current < this.limits.maxCharacters
  }

  canAddBond(current: number): boolean {
    return current < this.limits.maxBondPairs
  }

  canExport(): boolean {
    return this.limits.canExport
  }

  canUseFormat(format: 'book' | 'script' | 'game'): boolean {
    return this.limits.allowedFormats.includes(format)
  }

  canCreateSpanEvent(): boolean {
    return this.limits.spanEvents
  }

  canUseAi(): boolean {
    return this.limits.canUseAi
  }
}
