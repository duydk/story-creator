import Database from 'better-sqlite3'
import { existsSync, mkdirSync, unlinkSync } from 'fs'
import { dirname, join } from 'path'
import { MIGRATION_001, SCHEMA_VERSION } from './migrations'
import type {
  Character,
  DirectionalBondArc,
  DismissedNote,
  NarrativeBlock,
  Place,
  ProjectFormat,
  ProjectMeta,
  ProjectSnapshot,
  StoryEvent,
  StoryTimelineSettings
} from '../../shared/types'
import { normalizeBondRelationRoles } from '../../shared/bonds/relation-roles'
import { mergeScreenplayContents, screenplayScenes } from '../../shared/screenplay/scenes'
import { normalizeCharacter } from '../../shared/screenplay/character-name'
import { defaultSampleScreenplay } from '../../shared/screenplay/sample-screenplay'
import { tutorialScreenplayScene5 } from '../../shared/screenplay/serialize'
import { v4 as uuid } from 'uuid'

export function openDatabase(projectDir: string): Database.Database {
  mkdirSync(projectDir, { recursive: true })
  const dbPath = join(projectDir, 'project.sqlite')
  const db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.exec(MIGRATION_001)
  migrateBondRelationRolesColumn(db)
  return db
}

function migrateBondRelationRolesColumn(db: Database.Database): void {
  const columns = db.prepare(`PRAGMA table_info(bond_arcs)`).all() as { name: string }[]
  if (columns.some((column) => column.name === 'relation_roles_json')) return
  db.exec(`ALTER TABLE bond_arcs ADD COLUMN relation_roles_json TEXT`)
}

/** Remove an existing project database so a new project starts from a clean slate. */
export function removeProjectDatabase(projectDir: string): void {
  const dbPath = join(projectDir, 'project.sqlite')
  for (const path of [dbPath, `${dbPath}-wal`, `${dbPath}-shm`]) {
    if (existsSync(path)) unlinkSync(path)
  }
}

export function createProject(
  db: Database.Database,
  title: string,
  format: ProjectFormat = 'book'
): ProjectMeta {
  const now = new Date().toISOString()
  const meta: ProjectMeta = {
    id: uuid(),
    schemaVersion: SCHEMA_VERSION,
    title,
    format,
    timeline: { mode: 'relative', epochLabel: 'Day 0' },
    createdAt: now,
    updatedAt: now
  }
  db.prepare(
    `INSERT INTO project (id, schema_version, title, format, timeline_json, created_at, updated_at)
     VALUES (@id, @schemaVersion, @title, @format, @timeline, @createdAt, @updatedAt)`
  ).run({
    id: meta.id,
    schemaVersion: meta.schemaVersion,
    title: meta.title,
    format: meta.format,
    timeline: JSON.stringify(meta.timeline),
    createdAt: meta.createdAt,
    updatedAt: meta.updatedAt
  })
  return meta
}

export function updateProjectFormat(db: Database.Database, format: ProjectFormat): void {
  db.prepare(`UPDATE project SET format = ?, updated_at = ?`).run(
    format,
    new Date().toISOString()
  )
}

function getProjectRow(db: Database.Database) {
  return db.prepare('SELECT * FROM project LIMIT 1').get() as
    | {
        id: string
        schema_version: number
        title: string
        format: ProjectFormat
        timeline_json: string
        created_at: string
        updated_at: string
      }
    | undefined
}

export function loadSnapshot(db: Database.Database): ProjectSnapshot {
  consolidateScriptBlocks(db)
  repairCharacterProfiles(db)
  const row = getProjectRow(db)
  if (!row) throw new Error('Project not initialized')

  const meta: ProjectMeta = {
    id: row.id,
    schemaVersion: row.schema_version,
    title: row.title,
    format: row.format,
    timeline: JSON.parse(row.timeline_json) as StoryTimelineSettings,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }

  const characters = db.prepare('SELECT * FROM characters').all() as {
    id: string
    name: string
    description: string | null
    lifecycle_json: string
    background_json: string
  }[]

  const places = db.prepare('SELECT * FROM places').all() as {
    id: string
    name: string
    description: string | null
  }[]

  const events = db.prepare('SELECT * FROM events').all() as {
    id: string
    name: string
    description: string | null
    kind: string
    start_time_json: string
    end_time_json: string | null
    place_ids_json: string | null
    participant_ids_json: string | null
    impacts_json: string | null
  }[]

  const bonds = db.prepare('SELECT * FROM bond_arcs').all() as {
    id: string
    from_id: string
    to_id: string
    initial_attributes_json: string
    transitions_json: string
    note_template: string | null
    relation_roles_json: string | null
  }[]

  const blocks = db.prepare('SELECT * FROM narrative_blocks ORDER BY sort_order').all() as {
    id: string
    parent_id: string | null
    type: string
    title: string | null
    sort_order: number
    time_anchor_json: string | null
    entity_refs_json: string | null
    content: string
  }[]

  const dismissals = db.prepare('SELECT block_id, note_key FROM dismissals').all() as {
    block_id: string
    note_key: string
  }[]

  return {
    meta,
    characters: characters.map((c) => {
      const backgroundJson = JSON.parse(c.background_json) as Character['background'] & {
        gender?: Character['gender'] | null
      }
      const { realName: persistedRealName, gender: persistedGender, ...background } = backgroundJson
      return normalizeCharacter({
        id: c.id,
        type: 'character',
        name: c.name,
        realName: persistedRealName ?? { first: '', last: '' },
        gender: persistedGender ?? undefined,
        description: c.description ?? undefined,
        lifecycle: JSON.parse(c.lifecycle_json),
        background
      })
    }),
    places: places.map(
      (p): Place => ({
        id: p.id,
        type: 'place',
        name: p.name,
        description: p.description ?? undefined
      })
    ),
    events: events.map(
      (e): StoryEvent => ({
        id: e.id,
        type: 'event',
        name: e.name,
        description: e.description ?? undefined,
        kind: e.kind as StoryEvent['kind'],
        startTime: JSON.parse(e.start_time_json),
        endTime: e.end_time_json ? JSON.parse(e.end_time_json) : undefined,
        placeIds: e.place_ids_json ? JSON.parse(e.place_ids_json) : undefined,
        participantIds: e.participant_ids_json ? JSON.parse(e.participant_ids_json) : undefined,
        impacts: e.impacts_json ? JSON.parse(e.impacts_json) : undefined
      })
    ),
    bonds: bonds.map(
      (b): DirectionalBondArc => ({
        id: b.id,
        fromId: b.from_id,
        toId: b.to_id,
        relationRoles: normalizeBondRelationRoles(
          b.relation_roles_json ? JSON.parse(b.relation_roles_json) : []
        ),
        initialAttributes: JSON.parse(b.initial_attributes_json),
        transitions: JSON.parse(b.transitions_json),
        noteTemplate: b.note_template ?? undefined
      })
    ),
    blocks: blocks.map(
      (b): NarrativeBlock => ({
        id: b.id,
        type: b.type as NarrativeBlock['type'],
        parentId: b.parent_id ?? undefined,
        title: b.title ?? undefined,
        sortOrder: b.sort_order,
        timeAnchor: b.time_anchor_json ? JSON.parse(b.time_anchor_json) : undefined,
        entityRefs: b.entity_refs_json ? JSON.parse(b.entity_refs_json) : undefined,
        content: b.content
      })
    ),
    dismissals: dismissals.map(
      (d): DismissedNote => ({ blockId: d.block_id, noteKey: d.note_key })
    )
  }
}

export function upsertCharacter(db: Database.Database, c: Character): void {
  const character = normalizeCharacter(c)
  const realName = {
    first: character.realName.first.trim(),
    last: character.realName.last.trim()
  }
  db.prepare(
    `INSERT INTO characters (id, name, description, lifecycle_json, background_json)
     VALUES (@id, @name, @description, @lifecycle, @background)
     ON CONFLICT(id) DO UPDATE SET
       name = @name, description = @description,
       lifecycle_json = @lifecycle, background_json = @background`
  ).run({
    id: character.id,
    name: character.name,
    description: character.description ?? null,
    lifecycle: JSON.stringify(character.lifecycle),
    background: JSON.stringify({ ...character.background, realName, gender: character.gender ?? null })
  })
  touchProject(db)
}

export function deleteCharacter(db: Database.Database, id: string): void {
  db.prepare('DELETE FROM bond_arcs WHERE from_id = ? OR to_id = ?').run(id, id)
  db.prepare('DELETE FROM characters WHERE id = ?').run(id)

  const blocks = db
    .prepare('SELECT id, entity_refs_json FROM narrative_blocks WHERE entity_refs_json IS NOT NULL')
    .all() as { id: string; entity_refs_json: string }[]

  for (const block of blocks) {
    const refs = JSON.parse(block.entity_refs_json) as { characterIds?: string[] }
    if (!refs.characterIds?.includes(id)) continue
    refs.characterIds = refs.characterIds.filter((cid) => cid !== id)
    db.prepare('UPDATE narrative_blocks SET entity_refs_json = ? WHERE id = ?').run(
      JSON.stringify(refs),
      block.id
    )
  }

  const events = db
    .prepare('SELECT id, participant_ids_json FROM events WHERE participant_ids_json IS NOT NULL')
    .all() as { id: string; participant_ids_json: string }[]

  for (const event of events) {
    const participants = JSON.parse(event.participant_ids_json) as string[]
    if (!participants.includes(id)) continue
    db.prepare('UPDATE events SET participant_ids_json = ? WHERE id = ?').run(
      JSON.stringify(participants.filter((pid) => pid !== id)),
      event.id
    )
  }

  touchProject(db)
}

export function upsertBlock(db: Database.Database, b: NarrativeBlock): void {
  db.prepare(
    `INSERT INTO narrative_blocks (id, parent_id, type, title, sort_order, time_anchor_json, entity_refs_json, content)
     VALUES (@id, @parentId, @type, @title, @sortOrder, @timeAnchor, @entityRefs, @content)
     ON CONFLICT(id) DO UPDATE SET
       parent_id = @parentId, type = @type, title = @title, sort_order = @sortOrder,
       time_anchor_json = @timeAnchor, entity_refs_json = @entityRefs, content = @content`
  ).run({
    id: b.id,
    parentId: b.parentId ?? null,
    type: b.type,
    title: b.title ?? null,
    sortOrder: b.sortOrder,
    timeAnchor: b.timeAnchor ? JSON.stringify(b.timeAnchor) : null,
    entityRefs: b.entityRefs ? JSON.stringify(b.entityRefs) : null,
    content: b.content
  })
  touchProject(db)
}

export function deleteBlock(db: Database.Database, id: string): void {
  db.prepare('DELETE FROM narrative_blocks WHERE id = ?').run(id)
  db.prepare('DELETE FROM dismissals WHERE block_id = ?').run(id)
  touchProject(db)
}

function touchProject(db: Database.Database): void {
  db.prepare(`UPDATE project SET updated_at = ?`).run(new Date().toISOString())
}

function scriptSceneBlockRows(db: Database.Database) {
  return db
    .prepare(`SELECT * FROM narrative_blocks WHERE type = 'scene' ORDER BY sort_order`)
    .all() as {
    id: string
    parent_id: string | null
    title: string | null
    sort_order: number
    time_anchor_json: string | null
    entity_refs_json: string | null
    content: string
  }[]
}

/** Merge legacy per-page scene blocks into one continuous screenplay. */
export function consolidateScriptBlocks(db: Database.Database): void {
  const row = getProjectRow(db)
  if (!row || row.format !== 'script') return

  const sceneBlocks = scriptSceneBlockRows(db)
  if (sceneBlocks.length <= 1) return

  const primary = sceneBlocks[0]!
  const mergedContent = mergeScreenplayContents(sceneBlocks.map((b) => b.content))
  const characterIds = new Set<string>()
  const eventIds = new Set<string>()
  for (const block of sceneBlocks) {
    if (!block.entity_refs_json) continue
    const refs = JSON.parse(block.entity_refs_json) as {
      characterIds?: string[]
      eventIds?: string[]
    }
    refs.characterIds?.forEach((id) => characterIds.add(id))
    refs.eventIds?.forEach((id) => eventIds.add(id))
  }

  upsertBlock(db, {
    id: primary.id,
    type: 'scene',
    parentId: primary.parent_id ?? undefined,
    title: 'Screenplay',
    sortOrder: primary.sort_order,
    content: mergedContent,
    timeAnchor: primary.time_anchor_json ? JSON.parse(primary.time_anchor_json) : undefined,
    entityRefs: {
      characterIds: [...characterIds],
      eventIds: [...eventIds]
    }
  })

  for (let i = 1; i < sceneBlocks.length; i++) {
    deleteBlock(db, sceneBlocks[i]!.id)
  }
}

function godfatherCharacterTemplates(): Character[] {
  return [
    {
      id: 'vito',
      type: 'character',
      name: '',
      realName: { first: 'Vito', last: 'Corleone' },
      description: 'The Godfather',
      lifecycle: { ageAtStoryStart: { years: 60 }, storyEntrance: { kind: 'relative', day: 0 } },
      background: {
        tags: [],
        aliases: ['DON CORLEONE', 'VITO'],
        preferredAlias: 'DON CORLEONE',
        motives: [{ id: 'm1', summary: 'Protect the family at all costs' }]
      }
    },
    {
      id: 'michael',
      type: 'character',
      name: '',
      realName: { first: 'Michael', last: 'Corleone' },
      lifecycle: { ageAtStoryStart: { years: 25 }, storyEntrance: { kind: 'relative', day: 0 } },
      background: {
        tags: ['sheltered'],
        motives: [{ id: 'm2', summary: 'Stay out of the family business' }]
      }
    },
    {
      id: 'sonny',
      type: 'character',
      name: '',
      realName: { first: 'Sonny', last: 'Corleone' },
      lifecycle: { ageAtStoryStart: { years: 28 }, storyEntrance: { kind: 'relative', day: 0 } },
      background: { tags: [], motives: [] }
    },
    {
      id: 'tom',
      type: 'character',
      name: '',
      realName: { first: 'Tom', last: 'Hagen' },
      lifecycle: { ageAtStoryStart: { years: 35 }, storyEntrance: { kind: 'relative', day: 0 } },
      background: { tags: [], motives: [] }
    },
    {
      id: 'kay',
      type: 'character',
      name: '',
      realName: { first: 'Kay', last: 'Adams' },
      lifecycle: { ageAtStoryStart: { years: 24 }, storyEntrance: { kind: 'relative', day: 0 } },
      background: { tags: ['naive_to_hardship'], motives: [] }
    },
    {
      id: 'connie',
      type: 'character',
      name: '',
      realName: { first: 'Connie', last: 'Corleone' },
      lifecycle: { ageAtStoryStart: { years: 22 }, storyEntrance: { kind: 'relative', day: 0 } },
      background: { tags: [], motives: [] }
    },
    {
      id: 'clemenza',
      type: 'character',
      name: '',
      realName: { first: 'Peter', last: 'Clemenza' },
      lifecycle: { ageAtStoryStart: { years: 45 }, storyEntrance: { kind: 'relative', day: 0 } },
      background: { tags: [], aliases: ['CLEMENZA'], preferredAlias: 'CLEMENZA', motives: [] }
    }
  ]
}

/** Restore default names for Godfather sample characters saved with empty identity fields. */
function repairCharacterProfiles(db: Database.Database): void {
  const templates = new Map(godfatherCharacterTemplates().map((character) => [character.id, character]))
  const rows = db.prepare('SELECT * FROM characters').all() as {
    id: string
    name: string
    description: string | null
    lifecycle_json: string
    background_json: string
  }[]

  for (const row of rows) {
    const template = templates.get(row.id)
    if (!template) continue

    const lifecycle = JSON.parse(row.lifecycle_json)
    const backgroundJson = JSON.parse(row.background_json) as Character['background'] & {
      gender?: Character['gender'] | null
    }
    const { realName: persistedRealName, gender: _persistedGender, ...background } = backgroundJson
    const current = normalizeCharacter({
      id: row.id,
      type: 'character',
      name: row.name,
      realName: persistedRealName ?? { first: '', last: '' },
      gender: _persistedGender ?? undefined,
      description: row.description ?? undefined,
      lifecycle,
      background: { ...background, tags: background.tags ?? [], motives: background.motives ?? [] }
    })

    if (current.realName.first.trim() || current.realName.last.trim()) continue

    const repaired = normalizeCharacter({
      ...template,
      description: row.description ?? template.description,
      lifecycle,
      background: {
        ...template.background,
        ...background,
        tags: background.tags?.length ? background.tags : (template.background.tags ?? []),
        motives: background.motives?.length ? background.motives : (template.background.motives ?? []),
        aliases: background.aliases?.length ? background.aliases : template.background.aliases,
        preferredAlias:
          background.preferredAlias !== undefined
            ? background.preferredAlias
            : template.background.preferredAlias
      }
    })

    if (
      row.name === repaired.name &&
      persistedRealName?.first === repaired.realName.first &&
      persistedRealName?.last === repaired.realName.last
    ) {
      continue
    }

    upsertCharacter(db, repaired)
  }
}

function applyGodfatherBible(db: Database.Database): void {
  for (const character of godfatherCharacterTemplates()) upsertCharacter(db, character)

  db.prepare(
    `INSERT INTO events (id, name, description, kind, start_time_json, end_time_json, place_ids_json, participant_ids_json, impacts_json)
     VALUES (@id, @name, @description, @kind, @start, NULL, NULL, @participants, NULL)`
  ).run({
    id: 'connie-wedding',
    name: "Connie's wedding",
    description: 'Opening sequence',
    kind: 'personal',
    start: JSON.stringify({ kind: 'relative', day: 0 }),
    participants: JSON.stringify(['vito', 'connie', 'michael', 'sonny', 'tom', 'kay', 'clemenza'])
  })
}

export function upsertBond(db: Database.Database, arc: DirectionalBondArc): void {
  const relationRoles = normalizeBondRelationRoles(arc.relationRoles)
  db.prepare(
    `INSERT INTO bond_arcs (id, from_id, to_id, initial_attributes_json, transitions_json, note_template, relation_roles_json)
     VALUES (@id, @fromId, @toId, @initialAttributes, @transitions, @noteTemplate, @relationRoles)
     ON CONFLICT(id) DO UPDATE SET
       from_id = @fromId, to_id = @toId,
       initial_attributes_json = @initialAttributes,
       transitions_json = @transitions, note_template = @noteTemplate,
       relation_roles_json = @relationRoles`
  ).run({
    id: arc.id,
    fromId: arc.fromId,
    toId: arc.toId,
    initialAttributes: JSON.stringify(arc.initialAttributes),
    transitions: JSON.stringify(arc.transitions),
    noteTemplate: arc.noteTemplate ?? null,
    relationRoles: JSON.stringify(relationRoles)
  })
  touchProject(db)
}

export function deleteBond(db: Database.Database, id: string): void {
  db.prepare('DELETE FROM bond_arcs WHERE id = ?').run(id)
  touchProject(db)
}

export function addDismissal(db: Database.Database, blockId: string, noteKey: string): void {
  db.prepare(
    `INSERT OR IGNORE INTO dismissals (block_id, note_key) VALUES (?, ?)`
  ).run(blockId, noteKey)
  touchProject(db)
}

export function seedTutorial(db: Database.Database, format: ProjectFormat = 'book'): void {
  const existing = db.prepare('SELECT COUNT(*) as c FROM characters').get() as { c: number }
  if (existing.c > 0) return
  seedDefaultProject(db, format)
}

function seedDefaultProject(db: Database.Database, format: ProjectFormat): void {
  const alice: Character = {
    id: 'alice',
    type: 'character',
    name: '',
    realName: { first: 'Alice', last: '' },
    description: 'Protagonist',
    lifecycle: { ageAtStoryStart: { years: 22 }, storyEntrance: { kind: 'relative', day: 0 } },
    background: { tags: [], motives: [{ id: 'm1', summary: 'Find their place in the story' }] }
  }
  const bob: Character = {
    id: 'bob',
    type: 'character',
    name: '',
    realName: { first: 'Bob', last: '' },
    lifecycle: { ageAtStoryStart: { years: 24 }, storyEntrance: { kind: 'relative', day: 0 } },
    background: { tags: [], motives: [] }
  }

  upsertCharacter(db, alice)
  upsertCharacter(db, bob)

  db.prepare(
    `INSERT INTO events (id, name, description, kind, start_time_json, end_time_json, place_ids_json, participant_ids_json, impacts_json)
     VALUES (@id, @name, @description, @kind, @start, NULL, NULL, @participants, NULL)`
  ).run({
    id: 'coffee-shop',
    name: 'Coffee shop meeting',
    description: 'Alice and Bob meet for coffee',
    kind: 'personal',
    start: JSON.stringify({ kind: 'relative', day: 5 }),
    participants: JSON.stringify(['alice', 'bob'])
  })

  const chapter: NarrativeBlock = {
    id: 'ch-1',
    type: 'chapter',
    title: format === 'script' ? 'Screenplay' : 'Chapter 1',
    sortOrder: 0,
    content: '',
    timeAnchor: { storyTime: { kind: 'relative', day: 0 }, duration: { days: 20 } }
  }

  const scene: NarrativeBlock = {
    id: 'scene-1',
    type: 'scene',
    parentId: 'ch-1',
    title: 'Scene 1 — Coffee shop',
    sortOrder: 1,
    content:
      format === 'script'
        ? tutorialScreenplayScene5()
        : 'Alice and Bob share a quiet morning.',
    timeAnchor: { storyTime: { kind: 'relative', day: 5 } },
    entityRefs: { characterIds: ['alice', 'bob'], eventIds: ['coffee-shop'] }
  }

  upsertBlock(db, chapter)
  upsertBlock(db, scene)
}

export function seedGodfatherSample(db: Database.Database): void {
  applyGodfatherBible(db)

  const ch1: NarrativeBlock = {
    id: 'ch-1',
    type: 'chapter',
    title: 'THE GODFATHER',
    sortOrder: 0,
    content: '',
    timeAnchor: { storyTime: { kind: 'relative', day: 0 }, duration: { days: 365 } }
  }

  const scriptMain: NarrativeBlock = {
    id: 'script-main',
    type: 'scene',
    parentId: 'ch-1',
    title: 'Screenplay',
    sortOrder: 1,
    content: defaultSampleScreenplay(),
    timeAnchor: { storyTime: { kind: 'relative', day: 0 } },
    entityRefs: {
      characterIds: ['vito', 'michael', 'sonny', 'tom', 'kay', 'connie', 'clemenza'],
      eventIds: ['connie-wedding']
    }
  }

  upsertBlock(db, ch1)
  upsertBlock(db, scriptMain)
}

export function seedAliceBobSample(db: Database.Database): void {
  const alice: Character = {
    id: 'alice',
    type: 'character',
    name: '',
    realName: { first: 'Alice', last: '' },
    description: 'Protagonist',
    lifecycle: { ageAtStoryStart: { years: 22 }, storyEntrance: { kind: 'relative', day: 0 } },
    background: {
      tags: ['orphan', 'no_parental_love'],
      motives: [{ id: 'm1', summary: 'Prove she deserves love' }]
    }
  }
  const bob: Character = {
    id: 'bob',
    type: 'character',
    name: '',
    realName: { first: 'Bob', last: '' },
    lifecycle: { ageAtStoryStart: { years: 24 }, storyEntrance: { kind: 'relative', day: 0 } },
    background: { tags: [], motives: [] }
  }
  const carol: Character = {
    id: 'carol',
    type: 'character',
    name: '',
    realName: { first: 'Carol', last: '' },
    lifecycle: { ageAtStoryStart: { years: 23 }, storyEntrance: { kind: 'relative', day: 0 } },
    background: { tags: [], motives: [] }
  }

  upsertCharacter(db, alice)
  upsertCharacter(db, bob)
  upsertCharacter(db, carol)

  upsertBond(db, {
    id: 'alice-bob',
    fromId: 'alice',
    toId: 'bob',
    initialAttributes: ['love'],
    transitions: [
      {
        id: 't1',
        linkedBlockIds: ['scene-8'],
        remove: ['love'],
        add: ['love_turned_hate', 'still_cares'],
        triggerEventId: 'betrayal',
        authorNote: 'Alice witnessed Bob kiss Carol'
      }
    ]
  })
  upsertBond(db, {
    id: 'bob-alice',
    fromId: 'bob',
    toId: 'alice',
    initialAttributes: ['love'],
    transitions: [
      {
        id: 't2',
        linkedBlockIds: ['scene-8'],
        add: ['regret'],
        triggerEventId: 'betrayal'
      }
    ]
  })

  db.prepare(
    `INSERT INTO events (id, name, description, kind, start_time_json, end_time_json, place_ids_json, participant_ids_json, impacts_json)
     VALUES (@id, @name, @description, @kind, @start, NULL, NULL, @participants, NULL)`
  ).run({
    id: 'betrayal',
    name: 'Bob kisses Carol',
    description: 'Turning point',
    kind: 'personal',
    start: JSON.stringify({ kind: 'relative', day: 8 }),
    participants: JSON.stringify(['bob', 'carol', 'alice'])
  })

  const ch1: NarrativeBlock = {
    id: 'ch-1',
    type: 'chapter',
    title: 'Chapter 1',
    sortOrder: 0,
    content: '',
    timeAnchor: { storyTime: { kind: 'relative', day: 0 }, duration: { days: 20 } }
  }

  const scene5: NarrativeBlock = {
    id: 'scene-5',
    type: 'scene',
    parentId: 'ch-1',
    title: 'Scene 5 — Coffee shop',
    sortOrder: 1,
    content: 'Alice and Bob share a quiet morning.',
    timeAnchor: { storyTime: { kind: 'relative', day: 5 } },
    entityRefs: { characterIds: ['alice', 'bob'], eventIds: [] }
  }
  const scene8: NarrativeBlock = {
    id: 'scene-8',
    type: 'scene',
    parentId: 'ch-1',
    title: 'Scene 8 — The party',
    sortOrder: 2,
    content: 'Bob kisses Carol. Alice sees everything.',
    timeAnchor: { storyTime: { kind: 'relative', day: 8 } },
    entityRefs: { characterIds: ['alice', 'bob', 'carol'], eventIds: ['betrayal'] }
  }
  const scene12: NarrativeBlock = {
    id: 'scene-12',
    type: 'scene',
    parentId: 'ch-1',
    title: 'Scene 12 — Confrontation',
    sortOrder: 3,
    content: 'Alice and Bob meet again.',
    timeAnchor: { storyTime: { kind: 'relative', day: 12 } },
    entityRefs: { characterIds: ['alice', 'bob'], eventIds: [] }
  }

  upsertBlock(db, ch1)
  upsertBlock(db, scene5)
  upsertBlock(db, scene8)
  upsertBlock(db, scene12)
}
