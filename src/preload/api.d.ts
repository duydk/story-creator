import type {
  AiConfig,
  AiErrorCode,
  AiRewriteRequest,
  AiRewriteResult,
  AiStatus
} from '../shared/ai/types'
import type {
  Edition,
  EditionLimits,
  NarrativeBlock,
  ProjectFormat,
  ProjectSnapshot,
  RecentProjectEntry,
  SampleProjectId,
  SideNote,
  Character,
  DirectionalBondArc
} from '../shared/types'

export type ProjectMutationError =
  | 'DEMO_LIMIT_CHARACTERS'
  | 'DEMO_LIMIT_MOTIVES'
  | 'DEMO_LIMIT_BONDS'
  | 'INVALID_NAME'
  | 'INVALID_BOND'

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
    ) => Promise<{ snapshot: ProjectSnapshot } | { error: 'FORMAT_LOCKED' } | null>
    get: () => Promise<ProjectSnapshot | null>
    updateBlock: (block: NarrativeBlock) => Promise<ProjectSnapshot | null>
    dismissNote: (blockId: string, noteKey: string) => Promise<ProjectSnapshot | null>
    saveCharacter: (
      character: Character
    ) => Promise<{ snapshot: ProjectSnapshot } | { error: ProjectMutationError } | null>
    deleteCharacter: (id: string) => Promise<{ snapshot: ProjectSnapshot } | null>
    saveBond: (
      bond: DirectionalBondArc
    ) => Promise<{ snapshot: ProjectSnapshot } | { error: ProjectMutationError } | null>
    deleteBond: (id: string) => Promise<{ snapshot: ProjectSnapshot } | null>
    export: () => Promise<{ ok: true } | { error: 'DEMO_NO_EXPORT' } | null>
    importScript: () =>
      Promise<{ snapshot: ProjectSnapshot; content: string } | { error: 'DEMO_FORMAT_LOCKED' } | null>
  }
  context: {
    notes: (blockId: string) => Promise<SideNote[]>
  }
  ai: {
    getConfig: () => Promise<AiConfig | { error: 'DEMO_AI_LOCKED' }>
    getStatus: () => Promise<AiStatus | { error: 'DEMO_AI_LOCKED' }>
    addModel: (path: string, name?: string) => Promise<AiConfig | { error: 'DEMO_AI_LOCKED' | 'INVALID_MODEL' }>
    addModelsFromDrop: (files: File[]) => Promise<AiConfig | { error: 'DEMO_AI_LOCKED' | 'NOT_FOUND' | 'NO_GGUF' | 'INVALID_MODEL' }>
    addModelsFromPaths: (paths: string[]) => Promise<AiConfig | { error: 'DEMO_AI_LOCKED' | 'NOT_FOUND' | 'NO_GGUF' | 'INVALID_MODEL' }>
    removeModel: (id: string) => Promise<AiConfig | { error: 'DEMO_AI_LOCKED' }>
    setActiveModel: (id: string) => Promise<AiConfig | { error: 'DEMO_AI_LOCKED' | 'MODEL_NOT_FOUND' }>
    pickModelFile: () => Promise<{ path: string } | null | { error: 'DEMO_AI_LOCKED' }>
    pickModelFolder: () => Promise<{ path: string } | null | { error: 'DEMO_AI_LOCKED' }>
    unload: () => Promise<AiStatus | { error: 'DEMO_AI_LOCKED' }>
    cancel: () => Promise<void>
    rewrite: (request: AiRewriteRequest) => Promise<AiRewriteResult | { error: AiErrorCode }>
    onToken: (callback: (payload: { requestId: string; chunk: string }) => void) => () => void
  }
}

declare global {
  interface Window {
    storyCreator: Api
  }
}

export {}
