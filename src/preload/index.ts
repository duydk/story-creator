import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { Api } from './api'

function pathsFromFiles(files: File[]): string[] {
  const paths: string[] = []
  for (const file of files) {
    try {
      const path = webUtils.getPathForFile(file)
      if (path) paths.push(path)
    } catch {
      // skip entries that are not backed by disk (e.g. synthetic File objects)
    }
  }
  return [...new Set(paths)]
}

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
    saveCharacter: (character) => ipcRenderer.invoke('project:saveCharacter', character),
    deleteCharacter: (id) => ipcRenderer.invoke('project:deleteCharacter', id),
    saveBond: (bond) => ipcRenderer.invoke('project:saveBond', bond),
    deleteBond: (id) => ipcRenderer.invoke('project:deleteBond', id),
    export: () => ipcRenderer.invoke('project:export'),
    importScript: () => ipcRenderer.invoke('project:importScript')
  },
  context: {
    notes: (blockId) => ipcRenderer.invoke('context:notes', blockId)
  },
  ai: {
    getConfig: () => ipcRenderer.invoke('ai:getConfig'),
    getStatus: () => ipcRenderer.invoke('ai:getStatus'),
    addModel: (path, name) => ipcRenderer.invoke('ai:addModel', path, name),
    addModelsFromDrop: (files: File[]) =>
      ipcRenderer.invoke('ai:addModelsFromDrop', pathsFromFiles(files)),
    addModelsFromPaths: (paths: string[]) => ipcRenderer.invoke('ai:addModelsFromDrop', paths),
    removeModel: (id) => ipcRenderer.invoke('ai:removeModel', id),
    setActiveModel: (id) => ipcRenderer.invoke('ai:setActiveModel', id),
    pickModelFile: () => ipcRenderer.invoke('ai:pickModelFile'),
    pickModelFolder: () => ipcRenderer.invoke('ai:pickModelFolder'),
    unload: () => ipcRenderer.invoke('ai:unload'),
    cancel: () => ipcRenderer.invoke('ai:cancel'),
    rewrite: (request) => ipcRenderer.invoke('ai:rewrite', request),
    onToken: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, payload: { requestId: string; chunk: string }) => {
        callback(payload)
      }
      ipcRenderer.on('ai:token', handler)
      return () => {
        ipcRenderer.removeListener('ai:token', handler)
      }
    }
  }
}

contextBridge.exposeInMainWorld('storyCreator', api)

declare global {
  interface Window {
    storyCreator: Api
  }
}
