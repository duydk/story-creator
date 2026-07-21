import type { AiRewriteInstruction } from './types'

const INSTRUCTION_LABELS: Record<AiRewriteInstruction, string> = {
  rewrite: 'Rewrite the selection to improve clarity and flow while preserving meaning.',
  expand: 'Expand the selection with richer detail and sensory language.',
  tighten: 'Tighten the selection — remove redundancy and sharpen the prose.',
  continue: 'Continue writing naturally from the selection.'
}

export function buildRewriteSystemPrompt(): string {
  return [
    'You are a creative writing assistant embedded in a story bible app.',
    'Respect character relationships, story time, and background context when provided.',
    'Return only the revised or continued prose — no explanations, labels, or markdown fences.'
  ].join(' ')
}

export function buildRewriteUserPrompt(input: {
  instruction: AiRewriteInstruction
  selection: string
  sceneTitle?: string
  contextNotes?: string[]
}): string {
  const parts: string[] = []
  parts.push(INSTRUCTION_LABELS[input.instruction])
  if (input.sceneTitle?.trim()) {
    parts.push(`Scene: ${input.sceneTitle.trim()}`)
  }
  if (input.contextNotes?.length) {
    parts.push('Story context:')
    for (const note of input.contextNotes) {
      parts.push(`- ${note}`)
    }
  }
  parts.push('')
  parts.push('Selection:')
  parts.push(input.selection.trim())
  return parts.join('\n')
}
