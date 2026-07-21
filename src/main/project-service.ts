import type { BrowserWindow } from 'electron'
import { dialog } from 'electron'
import { join } from 'path'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import type Database from 'better-sqlite3'
import {
  createProject,
  loadSnapshot,
  openDatabase,
  removeProjectDatabase,
  seedTutorial,
  upsertBlock,
  upsertBond,
  upsertCharacter,
  deleteBond as deleteBondFromDb,
  deleteCharacter as deleteCharacterFromDb,
  addDismissal,
  updateProjectFormat
} from './db/project-db'
import type { Character, DirectionalBondArc, NarrativeBlock, ProjectFormat, ProjectSnapshot, RecentProjectEntry, SampleProjectId } from '../shared/types'
import { normalizeCharacter } from '../shared/screenplay/character-name'
import {
  isScreenplayContent,
  migratePlainToScreenplay,
  screenplayToPlainText,
  serializeScreenplayContent
} from '../shared/screenplay/serialize'
import { isImsdbScript } from '../shared/screenplay/imsdb'
import { RecentProjectsStore } from './recent-projects'
import { ensureSampleProject } from './sample-projects'

export class ProjectService {
  private db: Database.Database | null = null
  private projectDir: string | null = null
  private readonly recents = new RecentProjectsStore()

  get isOpen(): boolean {
    return this.db !== null
  }

  getProjectPath(): string | null {
    return this.projectDir
  }

  listRecent(): RecentProjectEntry[] {
    return this.recents.list()
  }

  private rememberOpen(snapshot: ProjectSnapshot, dir: string): void {
    this.recents.touch(dir, snapshot.meta.title, snapshot.meta.format)
  }

  private openAtPath(dir: string): ProjectSnapshot | null {
    if (!existsSync(join(dir, 'project.sqlite'))) return null
    this.close()
    this.projectDir = dir
    this.db = openDatabase(dir)
    const snapshot = loadSnapshot(this.db)
    this.rememberOpen(snapshot, dir)
    return snapshot
  }

  async openProjectAtPath(dir: string): Promise<ProjectSnapshot | null> {
    return this.openAtPath(dir)
  }

  openSampleProject(id: SampleProjectId): ProjectSnapshot | null {
    const dir = ensureSampleProject(id)
    return this.openAtPath(dir)
  }

  async createProject(
    window: BrowserWindow,
    title: string,
    format: ProjectFormat
  ): Promise<ProjectSnapshot | null> {
    const { canceled, filePath } = await dialog.showSaveDialog(window, {
      title: 'Create Story Creator Project',
      defaultPath: `${title}.storycreator`,
      properties: ['createDirectory', 'showOverwriteConfirmation']
    })
    if (canceled || !filePath) return null

    const dir = filePath.endsWith('.storycreator') ? filePath : `${filePath}.storycreator`
    this.close()
    mkdirSync(dir, { recursive: true })
    removeProjectDatabase(dir)
    this.db = openDatabase(dir)
    this.projectDir = dir
    createProject(this.db, title, format)
    seedTutorial(this.db, format)
    writeFileSync(
      join(dir, 'meta.json'),
      JSON.stringify({ title, format, schemaVersion: 1 }, null, 2)
    )
    const snapshot = loadSnapshot(this.db)
    this.rememberOpen(snapshot, dir)
    return snapshot
  }

  async openProject(window: BrowserWindow): Promise<ProjectSnapshot | null> {
    const { canceled, filePaths } = await dialog.showOpenDialog(window, {
      title: 'Open Story Creator Project',
      properties: ['openDirectory']
    })
    if (canceled || !filePaths[0]) return null
    return this.openAtPath(filePaths[0])
  }

  getSnapshot(): ProjectSnapshot | null {
    if (!this.db) return null
    return loadSnapshot(this.db)
  }

  updateBlock(block: NarrativeBlock): ProjectSnapshot | null {
    if (!this.db) return null
    upsertBlock(this.db, block)
    return loadSnapshot(this.db)
  }

  dismissNote(blockId: string, noteKey: string): ProjectSnapshot | null {
    if (!this.db) return null
    addDismissal(this.db, blockId, noteKey)
    return loadSnapshot(this.db)
  }

  saveCharacter(character: Character): ProjectSnapshot | null {
    if (!this.db) return null
    upsertCharacter(this.db, normalizeCharacter(character))
    return loadSnapshot(this.db)
  }

  deleteCharacter(id: string): ProjectSnapshot | null {
    if (!this.db) return null
    deleteCharacterFromDb(this.db, id)
    return loadSnapshot(this.db)
  }

  saveBond(bond: DirectionalBondArc): ProjectSnapshot | null {
    if (!this.db) return null
    upsertBond(this.db, bond)
    return loadSnapshot(this.db)
  }

  deleteBond(id: string): ProjectSnapshot | null {
    if (!this.db) return null
    deleteBondFromDb(this.db, id)
    return loadSnapshot(this.db)
  }

  async importScript(
    window: BrowserWindow
  ): Promise<{ snapshot: ProjectSnapshot; content: string } | null> {
    if (!this.db) return null
    const snapshot = loadSnapshot(this.db)
    if (snapshot.meta.format !== 'script') return null

    const { canceled, filePaths } = await dialog.showOpenDialog(window, {
      title: 'Import Screenplay (IMSDb)',
      filters: [
        { name: 'Screenplay', extensions: ['html', 'htm', 'txt'] },
        { name: 'All Files', extensions: ['*'] }
      ],
      properties: ['openFile']
    })
    if (canceled || !filePaths[0]) return null

    const raw = readFileSync(filePaths[0], 'utf8')
    if (!isImsdbScript(raw) && !isScreenplayContent(raw) && !raw.trim()) return null

    const content = isScreenplayContent(raw)
      ? raw
      : serializeScreenplayContent(migratePlainToScreenplay(raw))
    const scriptBlock = snapshot.blocks.find((b) => b.id === 'script-main')
    if (!scriptBlock) return null

    upsertBlock(this.db, { ...scriptBlock, content })
    return { snapshot: loadSnapshot(this.db)!, content }
  }

  async exportArchive(window: BrowserWindow): Promise<boolean> {
    const snapshot = this.getSnapshot()
    if (!snapshot) return false

    const safeTitle = snapshot.meta.title.replace(/[^\w.-]+/g, '-')
    const { canceled, filePath } = await dialog.showSaveDialog(window, {
      title: 'Export Project Archive',
      defaultPath: `${safeTitle}.storycreator.json`,
      filters: [{ name: 'Story Creator Archive', extensions: ['json'] }]
    })
    if (canceled || !filePath) return false

    writeFileSync(filePath, JSON.stringify(snapshot, null, 2), 'utf-8')
    return true
  }

  setProjectFormat(format: ProjectFormat): ProjectSnapshot | null {
    if (!this.db || !this.projectDir) return null

    const snapshot = loadSnapshot(this.db)
    updateProjectFormat(this.db, format)

    for (const block of snapshot.blocks) {
      if (block.type !== 'scene') continue
      let nextContent = block.content
      if (format === 'script' && !isScreenplayContent(block.content)) {
        nextContent = serializeScreenplayContent(migratePlainToScreenplay(block.content))
      } else if (format !== 'script' && isScreenplayContent(block.content)) {
        nextContent = screenplayToPlainText(block.content)
      }
      if (nextContent !== block.content) {
        upsertBlock(this.db, { ...block, content: nextContent })
      }
    }

    const updated = loadSnapshot(this.db)
    writeFileSync(
      join(this.projectDir, 'meta.json'),
      JSON.stringify(
        { title: updated.meta.title, format: updated.meta.format, schemaVersion: 1 },
        null,
        2
      )
    )
    return updated
  }

  closeProject(): void {
    this.close()
  }

  close(): void {
    this.db?.close()
    this.db = null
    this.projectDir = null
  }
}
