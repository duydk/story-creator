export interface AiModelEntry {
  id: string
  name: string
  path: string
  addedAt: string
}

export interface AiConfig {
  activeModelId: string | null
  models: AiModelEntry[]
}

export type AiRuntimeState =
  | 'unconfigured'
  | 'idle'
  | 'loading'
  | 'ready'
  | 'busy'
  | 'error'

export interface AiStatus {
  state: AiRuntimeState
  activeModelId: string | null
  activeModelName: string | null
  loadedModelId: string | null
  error: string | null
}

export type AiRewriteInstruction = 'rewrite' | 'expand' | 'tighten' | 'continue'

export interface AiRewriteRequest {
  requestId: string
  blockId: string
  selection: string
  instruction: AiRewriteInstruction
  sceneTitle?: string
  contextNotes?: string[]
}

export interface AiRewriteResult {
  requestId: string
  text: string
}

export type AiErrorCode =
  | 'DEMO_AI_LOCKED'
  | 'NO_ACTIVE_MODEL'
  | 'MODEL_NOT_FOUND'
  | 'INVALID_MODEL'
  | 'NOT_FOUND'
  | 'NO_GGUF'
  | 'EMPTY_SELECTION'
  | 'LOAD_FAILED'
  | 'INFERENCE_FAILED'
  | 'CANCELLED'

export interface AiSuggestedModel {
  name: string
  description: string
  minRamGb: number
  url: string
}

export const AI_SUGGESTED_MODELS: AiSuggestedModel[] = [
  {
    name: 'Llama 3.2 3B Instruct (Q4)',
    description: 'Fast drafts and rewrites on modest hardware.',
    minRamGb: 4,
    url: 'https://huggingface.co/models?search=llama-3.2-3b-instruct-gguf'
  },
  {
    name: 'Mistral 7B Instruct (Q4)',
    description: 'Stronger prose quality; needs more RAM.',
    minRamGb: 8,
    url: 'https://huggingface.co/models?search=mistral-7b-instruct-gguf'
  },
  {
    name: 'Qwen 2.5 7B Instruct (Q4)',
    description: 'Good dialogue and instruction following.',
    minRamGb: 8,
    url: 'https://huggingface.co/models?search=qwen2.5-7b-instruct-gguf'
  }
]
