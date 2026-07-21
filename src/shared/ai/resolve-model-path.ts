import { existsSync, readdirSync, statSync } from 'fs'
import { extname, join } from 'path'

export type ResolveGgufError = 'NOT_FOUND' | 'NO_GGUF' | 'INVALID_MODEL'

/** Resolve a dropped file or folder path to one or more .gguf model files. */
export function resolveGgufPaths(inputPath: string): string[] | { error: ResolveGgufError } {
  if (!inputPath.trim() || !existsSync(inputPath)) {
    return { error: 'NOT_FOUND' }
  }

  const stat = statSync(inputPath)
  if (stat.isFile()) {
    if (extname(inputPath).toLowerCase() !== '.gguf') {
      return { error: 'NO_GGUF' }
    }
    return [inputPath]
  }

  if (stat.isDirectory()) {
    const ggufs = readdirSync(inputPath)
      .filter((name) => extname(name).toLowerCase() === '.gguf')
      .map((name) => join(inputPath, name))
      .sort((a, b) => a.localeCompare(b))

    if (ggufs.length === 0) {
      return { error: 'NO_GGUF' }
    }
    return ggufs
  }

  return { error: 'NOT_FOUND' }
}

export function resolveGgufPathsFromDrop(paths: string[]): string[] | { error: ResolveGgufError } {
  const unique = [...new Set(paths.map((p) => p.trim()).filter(Boolean))]
  if (unique.length === 0) {
    return { error: 'NOT_FOUND' }
  }

  const resolved: string[] = []
  for (const inputPath of unique) {
    const result = resolveGgufPaths(inputPath)
    if ('error' in result) {
      if (resolved.length > 0) continue
      return result
    }
    for (const gguf of result) {
      if (!resolved.includes(gguf)) resolved.push(gguf)
    }
  }

  if (resolved.length === 0) {
    return { error: 'NO_GGUF' }
  }
  return resolved
}
