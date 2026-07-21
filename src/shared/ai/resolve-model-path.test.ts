import { describe, expect, it } from 'vitest'
import { mkdtempSync, writeFileSync, mkdirSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'
import { resolveGgufPaths, resolveGgufPathsFromDrop } from './resolve-model-path'

describe('resolveGgufPaths', () => {
  it('accepts a .gguf file path', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sc-ai-'))
    const file = join(dir, 'model.gguf')
    writeFileSync(file, 'fake')
    expect(resolveGgufPaths(file)).toEqual([file])
  })

  it('finds .gguf files in a folder', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sc-ai-'))
    writeFileSync(join(dir, 'alpha.gguf'), 'fake')
    writeFileSync(join(dir, 'readme.txt'), 'nope')
    writeFileSync(join(dir, 'beta.GGUF'), 'fake')
    expect(resolveGgufPaths(dir)).toEqual([join(dir, 'alpha.gguf'), join(dir, 'beta.GGUF')])
  })

  it('returns NO_GGUF for empty folder', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sc-ai-'))
    expect(resolveGgufPaths(dir)).toEqual({ error: 'NO_GGUF' })
  })

  it('merges drops from multiple paths', () => {
    const root = mkdtempSync(join(tmpdir(), 'sc-ai-'))
    const folder = join(root, 'models')
    mkdirSync(folder)
    const file = join(folder, 'one.gguf')
    writeFileSync(file, 'fake')
    expect(resolveGgufPathsFromDrop([folder, file])).toEqual([file])
  })
})
