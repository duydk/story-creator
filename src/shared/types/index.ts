// Story time
export interface StoryTime {
  kind: 'relative' | 'absolute'
  day?: number
  hour?: number
  minute?: number
  iso?: string
}

export interface StoryTimelineSettings {
  mode: 'relative' | 'absolute'
  epoch?: string
  epochLabel?: string
}

export interface TimeAnchor {
  storyTime?: StoryTime
  duration?: { days?: number; hours?: number }
  linkedEventId?: string
  inheritFromParent?: boolean
}

// Entities
export type EntityType = 'character' | 'event' | 'place'
export type ProjectFormat = 'book' | 'script' | 'game'
export type Edition = 'demo' | 'full'

export type BookScriptAttribute =
  | 'love'
  | 'love_turned_hate'
  | 'hate'
  | 'still_cares'
  | 'regret'
  | 'trust'
  | 'distrust'
  | 'admiration'
  | 'pity'
  | 'jealousy'
  | 'parental'
  | 'sibling'
  | 'rivalry'
  | 'custom'

export type GameDispositionAttribute = 'ally' | 'enemy' | 'neutral'
export type RelationAttribute = BookScriptAttribute | GameDispositionAttribute

export type BondRelationCategory = 'biological' | 'legal' | 'social'

export type BondRelationRole =
  | 'parent'
  | 'child'
  | 'sibling'
  | 'half_sibling'
  | 'twin'
  | 'cousin'
  | 'grandparent'
  | 'grandchild'
  | 'aunt_uncle'
  | 'niece_nephew'
  | 'spouse'
  | 'ex_spouse'
  | 'engaged'
  | 'parent_in_law'
  | 'child_in_law'
  | 'sibling_in_law'
  | 'guardian'
  | 'ward'
  | 'friend'
  | 'best_friend'
  | 'lover'
  | 'ex_lover'
  | 'enemy'
  | 'rival'
  | 'mentor'
  | 'mentee'
  | 'colleague'
  | 'acquaintance'
  | 'neighbor'

export type BackgroundTag =
  | 'orphan'
  | 'no_parental_love'
  | 'abandoned'
  | 'bullied'
  | 'abused'
  | 'outcast'
  | 'wealthy'
  | 'noble_born'
  | 'sheltered'
  | 'naive_to_hardship'
  | 'custom'

export type EventKind = 'personal' | 'war' | 'disaster' | 'political' | 'social' | 'custom'

export interface MotiveNote {
  id: string
  summary: string
  linkedTagIds?: BackgroundTag[]
}

export interface CharacterLifecycle {
  born?: StoryTime
  deceased?: StoryTime
  storyEntrance?: StoryTime
  ageAtStoryStart?: { years: number; months?: number }
  deathEventId?: string
}

export interface CharacterRealName {
  first: string
  last: string
}

export type CharacterGender = 'female' | 'male' | 'nonbinary' | 'other'

export const CHARACTER_GENDER_LABELS: Record<CharacterGender, string> = {
  female: 'Female',
  male: 'Male',
  nonbinary: 'Non-binary',
  other: 'Other'
}

export const CHARACTER_GENDERS: CharacterGender[] = ['female', 'male', 'nonbinary', 'other']

export interface CharacterBackground {
  tags: BackgroundTag[]
  /** Alternate names (screenplay cues, nicknames, etc.). */
  aliases?: string[]
  /** Selected alias for the commonly used name. null = use real name. */
  preferredAlias?: string | null
  /** Persisted in DB JSON with background (canonical field is Character.realName). */
  realName?: CharacterRealName
  narrative?: string
  formativeEventIds?: string[]
  motives?: MotiveNote[]
}

export interface Character {
  id: string
  type: 'character'
  /** Commonly used name (selected alias, or real name if none selected). */
  name: string
  realName: CharacterRealName
  gender?: CharacterGender
  description?: string
  lifecycle: CharacterLifecycle
  background: CharacterBackground
}

export interface Place {
  id: string
  type: 'place'
  name: string
  description?: string
}

export interface EventImpact {
  kind: 'relationship_transition' | 'character_death' | 'place_note' | 'disposition_shift'
  targetId: string
  note?: string
}

export interface StoryEvent {
  id: string
  type: 'event'
  name: string
  description?: string
  kind: EventKind
  startTime: StoryTime
  endTime?: StoryTime
  placeIds?: string[]
  participantIds?: string[]
  impacts?: EventImpact[]
}

export interface AttributeTransition {
  id: string
  effectiveAfterStoryTime?: StoryTime
  /** @deprecated Prefer linkedBlockIds */
  effectiveAfterBlockId?: string
  add?: RelationAttribute[]
  remove?: RelationAttribute[]
  /** Legal/social roles gained after this point (biological roles cannot be added here). */
  addRoles?: BondRelationRole[]
  /** Legal/social roles lost after this point (biological roles cannot be removed). */
  removeRoles?: BondRelationRole[]
  /** Book scenes / narrative blocks that anchor this turning point (after the latest). */
  linkedBlockIds?: string[]
  /** Screenplay scene heading line ids — for script format. */
  linkedSceneLineIds?: string[]
  triggerEventId?: string
  authorNote?: string
}

export interface DirectionalBondArc {
  id: string
  fromId: string
  toId: string
  /** Structural tie (parent, spouse, friend, …) — directional from → to. */
  relationRoles?: BondRelationRole[]
  initialAttributes: RelationAttribute[]
  transitions: AttributeTransition[]
  noteTemplate?: string
}

export interface SceneEntityRefs {
  characterIds: string[]
  placeId?: string
  eventIds?: string[]
}

export type NarrativeBlockType = 'part' | 'chapter' | 'scene' | 'paragraph' | 'game_node'

export interface NarrativeBlock {
  id: string
  type: NarrativeBlockType
  parentId?: string
  title?: string
  sortOrder: number
  timeAnchor?: TimeAnchor
  entityRefs?: SceneEntityRefs
  content: string
}

export interface ProjectMeta {
  id: string
  schemaVersion: number
  title: string
  format: ProjectFormat
  timeline: StoryTimelineSettings
  createdAt: string
  updatedAt: string
}

export interface ProjectSnapshot {
  meta: ProjectMeta
  characters: Character[]
  places: Place[]
  events: StoryEvent[]
  bonds: DirectionalBondArc[]
  blocks: NarrativeBlock[]
  dismissals: DismissedNote[]
}

export interface RecentProjectEntry {
  path: string
  title: string
  format: ProjectFormat
  openedAt: string
}

export type SampleProjectId = 'godfather' | 'tutorial-novel'

export interface SampleProjectInfo {
  id: SampleProjectId
  title: string
  format: ProjectFormat
  description: string
}

export const SAMPLE_PROJECTS: SampleProjectInfo[] = [
  {
    id: 'godfather',
    title: 'The Godfather',
    format: 'script',
    description: 'Classic screenplay sample with story bible — 78 scenes.'
  },
  {
    id: 'tutorial-novel',
    title: 'Alice & Bob',
    format: 'book',
    description: 'Short novel tutorial with relationships and turning points.'
  }
]

export interface DismissedNote {
  blockId: string
  noteKey: string
}

export type SideNoteCategory = 'lifecycle' | 'bond' | 'event' | 'background' | 'timeline'
export type SideNoteSeverity = 'info' | 'warning'

export interface SideNote {
  id: string
  category: SideNoteCategory
  severity: SideNoteSeverity
  title: string
  body: string
  noteKey: string
}

export interface ContextInput {
  block: NarrativeBlock
  blocks: NarrativeBlock[]
  characters: Character[]
  places: Place[]
  events: StoryEvent[]
  bonds: DirectionalBondArc[]
  dismissedKeys: Set<string>
  maxNotes: number
  isFlashback: boolean
}

export type { EditionLimits } from '../license/feature-gate'
