import { existsSync, mkdirSync, writeFileSync } from 'fs'
import { join } from 'path'
import { app } from 'electron'
import {
  createProject,
  openDatabase,
  seedAliceBobSample,
  seedGodfatherSample
} from './db/project-db'
import type { SampleProjectId } from '../shared/types'

const SAMPLE_DIRS: Record<SampleProjectId, string> = {
  godfather: 'the-godfather.storycreator',
  'tutorial-novel': 'alice-and-bob.storycreator'
}

export function sampleProjectPath(id: SampleProjectId): string {
  return join(app.getPath('userData'), 'samples', SAMPLE_DIRS[id])
}

export function ensureSampleProject(id: SampleProjectId): string {
  const dir = sampleProjectPath(id)
  const dbPath = join(dir, 'project.sqlite')
  if (existsSync(dbPath)) return dir

  mkdirSync(dir, { recursive: true })
  const db = openDatabase(dir)

  if (id === 'godfather') {
    createProject(db, 'The Godfather', 'script')
    seedGodfatherSample(db)
    writeFileSync(
      join(dir, 'meta.json'),
      JSON.stringify({ title: 'The Godfather', format: 'script', schemaVersion: 1 }, null, 2)
    )
  } else {
    createProject(db, 'Alice & Bob', 'book')
    seedAliceBobSample(db)
    writeFileSync(
      join(dir, 'meta.json'),
      JSON.stringify({ title: 'Alice & Bob', format: 'book', schemaVersion: 1 }, null, 2)
    )
  }

  db.close()
  return dir
}
