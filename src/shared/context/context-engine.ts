import { matchBackgroundToContext, attributeHint } from './background-registry'
import { relationRolesHint } from '../bonds/relation-roles'
import {
  characterAvailabilityAt,
  computeAgeAtTime,
  effectiveBondAttributes,
  effectiveBondRelationRoles,
  isTimeWithinSpan,
  resolveBlockStoryTime,
  storyTimeToLabel
} from '../story-time'
import type { Character, ContextInput, SideNote, StoryEvent } from '../types'

const PRIORITY: Record<SideNote['category'], number> = {
  lifecycle: 0,
  timeline: 1,
  event: 2,
  bond: 3,
  background: 4
}

function blockOrderMap(blocks: { id: string; sortOrder: number }[]): Map<string, number> {
  const sorted = [...blocks].sort((a, b) => a.sortOrder - b.sortOrder)
  return new Map(sorted.map((b, i) => [b.id, i]))
}

function detectFlashback(block: ContextInput['block'], blocks: ContextInput['blocks']): boolean {
  const blockTime = resolveBlockStoryTime(
    block.id,
    blocks,
    new Map(blocks.length ? [] : [])
  )
  if (!block.timeAnchor?.storyTime || !block.parentId) return false
  const parent = blocks.find((b) => b.id === block.parentId)
  if (!parent) return false
  const parentTime = parent.timeAnchor?.storyTime
  if (!parentTime) return false
  return false // simplified: explicit flag via time anchor day < parent would need compare
}

function activeSpanEvents(events: StoryEvent[], at: ContextInput['block']['timeAnchor']): StoryEvent[] {
  const time = at?.storyTime
  if (!time) return []
  return events.filter((e) => e.endTime && isTimeWithinSpan(time, e.startTime, e.endTime))
}

export function generateContextNotes(input: ContextInput): SideNote[] {
  const {
    block,
    blocks,
    characters,
    events,
    bonds,
    dismissedKeys,
    maxNotes,
    isFlashback
  } = input

  const eventStartById = new Map(events.map((e) => [e.id, e.startTime]))
  const storyTime = resolveBlockStoryTime(block.id, blocks, eventStartById)
  const orderMap = blockOrderMap(blocks)
  const notes: SideNote[] = []

  const charById = new Map(characters.map((c) => [c.id, c]))
  const refs = block.entityRefs ?? { characterIds: [], eventIds: [] }
  const taggedChars = refs.characterIds.map((id) => charById.get(id)).filter(Boolean) as Character[]

  let hasWarOrDisaster = false
  if (storyTime) {
    for (const e of events) {
      if ((e.kind === 'war' || e.kind === 'disaster') && isTimeWithinSpan(storyTime, e.startTime, e.endTime)) {
        hasWarOrDisaster = true
        const key = `event:span:${e.id}`
        if (!dismissedKeys.has(key)) {
          notes.push({
            id: key,
            noteKey: key,
            category: 'event',
            severity: 'info',
            title: e.name,
            body: `${e.name} is ongoing (${storyTimeToLabel(e.startTime)}–${storyTimeToLabel(e.endTime)}) — consider danger, scarcity, and tone.`
          })
        }
      }
    }
  }

  for (const char of taggedChars) {
    if (storyTime) {
      const avail = characterAvailabilityAt(char.lifecycle, storyTime)
      if (!avail.available && !isFlashback) {
        const key = `lifecycle:${char.id}`
        if (!dismissedKeys.has(key)) {
          let body = `${char.name} may not be available at this story time.`
          if (!avail.inStory) body = `${char.name} hasn't entered the story yet.`
          else if (!avail.alive) body = `${char.name} is deceased before this moment — unless this is a flashback.`
          notes.push({
            id: key,
            noteKey: key,
            category: 'lifecycle',
            severity: 'warning',
            title: char.name,
            body
          })
        }
      } else {
        const age = computeAgeAtTime(char.lifecycle, storyTime)
        if (age) {
          const key = `lifecycle:age:${char.id}`
          if (!dismissedKeys.has(key)) {
            notes.push({
              id: key,
              noteKey: key,
              category: 'lifecycle',
              severity: 'info',
              title: char.name,
              body: `${char.name} is ${age} (${storyTimeToLabel(storyTime)}).`
            })
          }
        }
      }

      const bgHint = matchBackgroundToContext(
        char.background.tags,
        [],
        hasWarOrDisaster
      )
      if (bgHint) {
        const key = `background:${char.id}`
        if (!dismissedKeys.has(key)) {
          notes.push({
            id: key,
            noteKey: key,
            category: 'background',
            severity: 'info',
            title: `${char.name} — background`,
            body: bgHint
          })
        }
      }

      for (const m of char.background.motives ?? []) {
        const key = `motive:${char.id}:${m.id}`
        if (!dismissedKeys.has(key)) {
          notes.push({
            id: key,
            noteKey: key,
            category: 'background',
            severity: 'info',
            title: `${char.name} — motive`,
            body: m.summary
          })
        }
      }
    }
  }

  if (storyTime && taggedChars.length >= 2) {
    for (let i = 0; i < taggedChars.length; i++) {
      for (let j = 0; j < taggedChars.length; j++) {
        if (i === j) continue
        const from = taggedChars[i]
        const to = taggedChars[j]
        const arc = bonds.find((b) => b.fromId === from.id && b.toId === to.id)
        if (!arc) continue
        const attrs = effectiveBondAttributes(arc, storyTime, orderMap, block.id) as typeof arc.initialAttributes
        const roles = effectiveBondRelationRoles(arc, storyTime, orderMap, block.id)
        const roleHint = roles.length ? relationRolesHint(roles) : ''
        if (attrs.length === 0 && !roleHint) continue
        const key = `bond:${from.id}:${to.id}`
        if (dismissedKeys.has(key)) continue
        const feelingHint = attrs.length ? attributeHint(attrs) : ''
        const bodyParts = [roleHint, feelingHint].filter(Boolean)
        notes.push({
          id: key,
          noteKey: key,
          category: 'bond',
          severity: 'info',
          title: `${from.name} → ${to.name}`,
          body: `${bodyParts.join(' · ')} (as of ${storyTimeToLabel(storyTime)}).`
        })
      }
    }
  }

  if (isFlashback) {
    const key = 'timeline:flashback'
    if (!dismissedKeys.has(key)) {
      notes.push({
        id: key,
        noteKey: key,
        category: 'timeline',
        severity: 'info',
        title: 'Flashback',
        body: 'Relationship and lifecycle notes reflect this earlier story time.'
      })
    }
  }

  notes.sort((a, b) => PRIORITY[a.category] - PRIORITY[b.category])
  return notes.slice(0, maxNotes)
}
