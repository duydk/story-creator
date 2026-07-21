import { app, BrowserWindow, ipcMain } from 'electron'
import { join } from 'path'
import { ProjectService } from './project-service'
import { LicenseService } from './license-service'
import { AiService } from './ai/ai-service'
import { AiConfigStore } from './ai/ai-config-store'
import { generateContextNotes } from '../shared/context/context-engine'
import type { AiRewriteRequest } from '../shared/ai/types'
import type { NarrativeBlock, ProjectFormat, SampleProjectId, Character, DirectionalBondArc } from '../shared/types'
import { characterHasIdentity, normalizeCharacter } from '../shared/screenplay/character-name'

const projectService = new ProjectService()
let licenseService: LicenseService
let aiService: AiService

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    show: false,
    backgroundColor: '#f8f9fc',
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  win.webContents.on('did-fail-load', (_event, code, description, url) => {
    console.error('[renderer] did-fail-load', { code, description, url })
  })

  win.once('ready-to-show', () => {
    win.show()
  })

  // Dropping files onto the window can navigate to file:// URLs — block that only.
  win.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith('file://')) {
      event.preventDefault()
    }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return win
}

function registerIpc(mainWindow: BrowserWindow): void {
  ipcMain.handle('license:get', () => ({
    edition: licenseService.getEdition(),
    limits: licenseService.gate.limits
  }))

  ipcMain.handle('license:unlockFull', () => {
    licenseService.unlockFull()
    return licenseService.getEdition()
  })

  ipcMain.handle('project:create', async (_e, title: string, format: ProjectFormat) => {
    if (projectService.isOpen) {
      projectService.closeProject()
    }
    if (!licenseService.gate.canCreateProject(0)) {
      return { error: 'DEMO_LIMIT_PROJECTS' as const }
    }
    if (!licenseService.gate.canUseFormat(format)) {
      return { error: 'DEMO_FORMAT_LOCKED' as const }
    }
    const snapshot = await projectService.createProject(mainWindow, title, format)
    return snapshot ? { snapshot } : null
  })

  ipcMain.handle('project:open', async () => {
    const snapshot = await projectService.openProject(mainWindow)
    return snapshot ? { snapshot } : null
  })

  ipcMain.handle('project:openPath', async (_e, path: string) => {
    const snapshot = await projectService.openProjectAtPath(path)
    if (!snapshot) return { error: 'NOT_FOUND' as const }
    return { snapshot }
  })

  ipcMain.handle('project:openSample', (_e, id: SampleProjectId) => {
    if (id === 'godfather' && !licenseService.gate.canUseFormat('script')) {
      return { error: 'DEMO_FORMAT_LOCKED' as const }
    }
    const snapshot = projectService.openSampleProject(id)
    return snapshot ? { snapshot } : null
  })

  ipcMain.handle('project:listRecent', () => projectService.listRecent())

  ipcMain.handle('project:close', () => {
    projectService.closeProject()
  })

  ipcMain.handle('project:setFormat', () => {
    return { error: 'FORMAT_LOCKED' as const }
  })

  ipcMain.handle('project:get', () => projectService.getSnapshot())

  ipcMain.handle('project:updateBlock', (_e, block: NarrativeBlock) => {
    return projectService.updateBlock(block)
  })

  ipcMain.handle('project:dismissNote', (_e, blockId: string, noteKey: string) => {
    return projectService.dismissNote(blockId, noteKey)
  })

  ipcMain.handle('project:saveCharacter', (_e, character: Character) => {
    const snapshot = projectService.getSnapshot()
    if (!snapshot) return null
    const normalized = normalizeCharacter(character)
    if (!characterHasIdentity(normalized)) return { error: 'INVALID_NAME' as const }
    const exists = snapshot.characters.some((c) => c.id === character.id)
    if (!exists && !licenseService.gate.canAddCharacter(snapshot.characters.length)) {
      return { error: 'DEMO_LIMIT_CHARACTERS' as const }
    }
    const motiveCount = character.background.motives?.length ?? 0
    if (motiveCount > licenseService.gate.limits.maxMotivesPerCharacter) {
      return { error: 'DEMO_LIMIT_MOTIVES' as const }
    }
    const saved = projectService.saveCharacter(normalized)
    return saved ? { snapshot: saved } : null
  })

  ipcMain.handle('project:deleteCharacter', (_e, id: string) => {
    const saved = projectService.deleteCharacter(id)
    return saved ? { snapshot: saved } : null
  })

  ipcMain.handle('project:saveBond', (_e, bond: DirectionalBondArc) => {
    const snapshot = projectService.getSnapshot()
    if (!snapshot) return null
    if (!bond.fromId || !bond.toId || bond.fromId === bond.toId) {
      return { error: 'INVALID_BOND' as const }
    }
    const exists = snapshot.bonds.some((b) => b.id === bond.id)
    if (!exists && !licenseService.gate.canAddBond(snapshot.bonds.length)) {
      return { error: 'DEMO_LIMIT_BONDS' as const }
    }
    const saved = projectService.saveBond(bond)
    return saved ? { snapshot: saved } : null
  })

  ipcMain.handle('project:deleteBond', (_e, id: string) => {
    const saved = projectService.deleteBond(id)
    return saved ? { snapshot: saved } : null
  })

  ipcMain.handle('project:export', async () => {
    if (!licenseService.gate.canExport()) {
      return { error: 'DEMO_NO_EXPORT' as const }
    }
    const ok = await projectService.exportArchive(mainWindow)
    return ok ? { ok: true as const } : null
  })

  ipcMain.handle('project:importScript', async () => {
    if (!licenseService.gate.canUseFormat('script')) {
      return { error: 'DEMO_FORMAT_LOCKED' as const }
    }
    return projectService.importScript(mainWindow)
  })

  ipcMain.handle('context:notes', (_e, blockId: string) => {
    const snapshot = projectService.getSnapshot()
    if (!snapshot) return []
    const block = snapshot.blocks.find((b) => b.id === blockId)
    if (!block) return []
    const dismissed = new Set(
      snapshot.dismissals.filter((d) => d.blockId === blockId).map((d) => d.noteKey)
    )
    return generateContextNotes({
      block,
      blocks: snapshot.blocks,
      characters: snapshot.characters,
      places: snapshot.places,
      events: snapshot.events,
      bonds: snapshot.bonds,
      dismissedKeys: dismissed,
      maxNotes: licenseService.gate.limits.maxNotesPerBlock,
      isFlashback: false
    })
  })

  ipcMain.handle('ai:getConfig', () => {
    if (!licenseService.gate.canUseAi()) {
      return { error: 'DEMO_AI_LOCKED' as const }
    }
    return aiService.getConfig()
  })

  ipcMain.handle('ai:getStatus', () => {
    if (!licenseService.gate.canUseAi()) {
      return { error: 'DEMO_AI_LOCKED' as const }
    }
    return aiService.getStatus()
  })

  ipcMain.handle('ai:addModel', (_e, path: string, name?: string) => {
    if (!licenseService.gate.canUseAi()) {
      return { error: 'DEMO_AI_LOCKED' as const }
    }
    return aiService.addModel(path, name)
  })

  ipcMain.handle('ai:addModelsFromDrop', (_e, paths: string[]) => {
    if (!licenseService.gate.canUseAi()) {
      return { error: 'DEMO_AI_LOCKED' as const }
    }
    return aiService.addModelsFromDrop(paths)
  })

  ipcMain.handle('ai:removeModel', async (_e, id: string) => {
    if (!licenseService.gate.canUseAi()) {
      return { error: 'DEMO_AI_LOCKED' as const }
    }
    return aiService.removeModel(id)
  })

  ipcMain.handle('ai:setActiveModel', async (_e, id: string) => {
    if (!licenseService.gate.canUseAi()) {
      return { error: 'DEMO_AI_LOCKED' as const }
    }
    return aiService.setActiveModel(id)
  })

  ipcMain.handle('ai:pickModelFolder', async () => {
    if (!licenseService.gate.canUseAi()) {
      return { error: 'DEMO_AI_LOCKED' as const }
    }
    const path = await aiService.pickModelFolder(mainWindow)
    return path ? { path } : null
  })

  ipcMain.handle('ai:pickModelFile', async () => {
    if (!licenseService.gate.canUseAi()) {
      return { error: 'DEMO_AI_LOCKED' as const }
    }
    const path = await aiService.pickModelFile(mainWindow)
    return path ? { path } : null
  })

  ipcMain.handle('ai:unload', async () => {
    if (!licenseService.gate.canUseAi()) {
      return { error: 'DEMO_AI_LOCKED' as const }
    }
    await aiService.unload()
    return aiService.getStatus()
  })

  ipcMain.handle('ai:cancel', () => {
    if (!licenseService.gate.canUseAi()) return
    aiService.cancel()
  })

  ipcMain.handle('ai:rewrite', async (event, request: AiRewriteRequest) => {
    if (!licenseService.gate.canUseAi()) {
      return { error: 'DEMO_AI_LOCKED' as const }
    }
    return aiService.rewrite(request, (chunk) => {
      event.sender.send('ai:token', { requestId: request.requestId, chunk })
    })
  })
}

app.whenReady().then(() => {
  licenseService = new LicenseService()
  const configDir = join(app.getPath('userData'), 'config')
  aiService = new AiService(new AiConfigStore(join(configDir, 'ai-models.json')))
  const mainWindow = createWindow()
  registerIpc(mainWindow)

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  projectService.close()
  aiService?.unload().catch(() => {})
  if (process.platform !== 'darwin') app.quit()
})
