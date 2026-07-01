import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { app } from 'electron'
import type { ProjectFormat, RecentProjectEntry } from '../shared/types'

const MAX_RECENT = 12

export class RecentProjectsStore {
  private readonly path: string

  constructor() {
    const dir = join(app.getPath('userData'), 'config')
    mkdirSync(dir, { recursive: true })
    this.path = join(dir, 'recent-projects.json')
  }

  list(): RecentProjectEntry[] {
    const entries = this.load()
    return entries.filter((entry) => existsSync(entry.path))
  }

  touch(path: string, title: string, format: ProjectFormat): void {
    const now = new Date().toISOString()
    const next: RecentProjectEntry = { path, title, format, openedAt: now }
    const entries = this.load().filter((entry) => entry.path !== path)
    entries.unshift(next)
    writeFileSync(this.path, JSON.stringify(entries.slice(0, MAX_RECENT), null, 2), 'utf-8')
  }

  private load(): RecentProjectEntry[] {
    if (!existsSync(this.path)) return []
    try {
      const parsed = JSON.parse(readFileSync(this.path, 'utf-8')) as RecentProjectEntry[]
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
}
