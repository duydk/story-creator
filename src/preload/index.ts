import { contextBridge, ipcRenderer } from 'electron'
import type { Api } from './api'

const api: Api = {
  license: {
    get: () => ipcRenderer.invoke('license:get'),
    unlockFull: () => ipcRenderer.invoke('license:unlockFull')
  },
  project: {
    create: (title, format) => ipcRenderer.invoke('project:create', title, format),
    open: () => ipcRenderer.invoke('project:open'),
    openPath: (path) => ipcRenderer.invoke('project:openPath', path),
    openSample: (id) => ipcRenderer.invoke('project:openSample', id),
    listRecent: () => ipcRenderer.invoke('project:listRecent'),
    close: () => ipcRenderer.invoke('project:close'),
    setFormat: (format) => ipcRenderer.invoke('project:setFormat', format),
    get: () => ipcRenderer.invoke('project:get'),
    updateBlock: (block) => ipcRenderer.invoke('project:updateBlock', block),
    dismissNote: (blockId, noteKey) => ipcRenderer.invoke('project:dismissNote', blockId, noteKey),
    export: () => ipcRenderer.invoke('project:export'),
    importScript: () => ipcRenderer.invoke('project:importScript')
  },
  context: {
    notes: (blockId) => ipcRenderer.invoke('context:notes', blockId)
  }
}

contextBridge.exposeInMainWorld('storyCreator', api)

declare global {
  interface Window {
    storyCreator: Api
  }
}
