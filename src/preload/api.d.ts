import type {
  Edition,
  EditionLimits,
  NarrativeBlock,
  ProjectFormat,
  ProjectSnapshot,
  RecentProjectEntry,
  SampleProjectId,
  SideNote
} from '../shared/types'

export interface Api {
  license: {
    get: () => Promise<{ edition: Edition; limits: EditionLimits }>
    unlockFull: () => Promise<Edition>
  }
  project: {
    create: (
      title: string,
      format: ProjectFormat
    ) => Promise<
      | { snapshot: ProjectSnapshot }
      | { error: 'DEMO_LIMIT_PROJECTS' | 'DEMO_FORMAT_LOCKED' }
      | null
    >
    open: () => Promise<{ snapshot: ProjectSnapshot } | null>
    openPath: (path: string) => Promise<{ snapshot: ProjectSnapshot } | { error: 'NOT_FOUND' } | null>
    openSample: (
      id: SampleProjectId
    ) => Promise<{ snapshot: ProjectSnapshot } | { error: 'DEMO_FORMAT_LOCKED' } | null>
    listRecent: () => Promise<RecentProjectEntry[]>
    close: () => Promise<void>
    setFormat: (
      format: ProjectFormat
    ) => Promise<{ snapshot: ProjectSnapshot } | { error: 'DEMO_FORMAT_LOCKED' } | null>
    get: () => Promise<ProjectSnapshot | null>
    updateBlock: (block: NarrativeBlock) => Promise<ProjectSnapshot | null>
    dismissNote: (blockId: string, noteKey: string) => Promise<ProjectSnapshot | null>
    export: () => Promise<{ ok: true } | { error: 'DEMO_NO_EXPORT' } | null>
    importScript: () =>
      Promise<{ snapshot: ProjectSnapshot; content: string } | { error: 'DEMO_FORMAT_LOCKED' } | null>
  }
  context: {
    notes: (blockId: string) => Promise<SideNote[]>
  }
}

declare global {
  interface Window {
    storyCreator: Api
  }
}

export {}
