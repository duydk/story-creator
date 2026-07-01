import { app, BrowserWindow, ipcMain } from 'electron'
import { join } from 'path'
import { ProjectService } from './project-service'
import { LicenseService } from './license-service'
import { generateContextNotes } from '../shared/context/context-engine'
import type { NarrativeBlock, ProjectFormat, SampleProjectId } from '../shared/types'

const projectService = new ProjectService()
let licenseService: LicenseService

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

  ipcMain.handle('project:setFormat', (_e, format: ProjectFormat) => {
    if (!licenseService.gate.canUseFormat(format)) {
      return { error: 'DEMO_FORMAT_LOCKED' as const }
    }
    const snapshot = projectService.setProjectFormat(format)
    return snapshot ? { snapshot } : null
  })

  ipcMain.handle('project:get', () => projectService.getSnapshot())

  ipcMain.handle('project:updateBlock', (_e, block: NarrativeBlock) => {
    return projectService.updateBlock(block)
  })

  ipcMain.handle('project:dismissNote', (_e, blockId: string, noteKey: string) => {
    return projectService.dismissNote(blockId, noteKey)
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
}

app.whenReady().then(() => {
  licenseService = new LicenseService()
  const mainWindow = createWindow()
  registerIpc(mainWindow)

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  projectService.close()
  if (process.platform !== 'darwin') app.quit()
})
