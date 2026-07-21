import { describe, expect, it } from 'vitest'
import { buildRewriteSystemPrompt, buildRewriteUserPrompt } from './prompt'

describe('buildRewriteUserPrompt', () => {
  it('includes instruction and selection', () => {
    const prompt = buildRewriteUserPrompt({
      instruction: 'rewrite',
      selection: 'Alice walked in.'
    })
    expect(prompt).toContain('Rewrite the selection')
    expect(prompt).toContain('Alice walked in.')
  })

  it('includes scene title and context notes', () => {
    const prompt = buildRewriteUserPrompt({
      instruction: 'tighten',
      selection: 'Bob ran.',
      sceneTitle: 'The chase',
      contextNotes: ['Bob → Alice: distrust']
    })
    expect(prompt).toContain('Scene: The chase')
    expect(prompt).toContain('Bob → Alice: distrust')
  })
})

describe('buildRewriteSystemPrompt', () => {
  it('asks for prose-only output', () => {
    expect(buildRewriteSystemPrompt()).toContain('Return only the revised')
  })
})
