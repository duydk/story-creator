import type { ProjectFormat } from './types'

export interface ProjectFormatOption {
  format: ProjectFormat
  label: string
  description: string
  defaultTitle: string
}

export const PROJECT_FORMAT_OPTIONS: ProjectFormatOption[] = [
  {
    format: 'book',
    label: 'Novel',
    description: 'Chapters and scenes for long-form prose.',
    defaultTitle: 'My Novel'
  },
  {
    format: 'script',
    label: 'Movie Script',
    description: 'Acts, scenes, sluglines, and screenplay structure.',
    defaultTitle: 'My Script'
  },
  {
    format: 'game',
    label: 'Game Script',
    description: 'Linear dialogue nodes with character dispositions.',
    defaultTitle: 'My Game'
  }
]

export function formatLabel(format: ProjectFormat): string {
  return PROJECT_FORMAT_OPTIONS.find((o) => o.format === format)?.label ?? format
}

export function defaultTitleForFormat(format: ProjectFormat): string {
  return PROJECT_FORMAT_OPTIONS.find((o) => o.format === format)?.defaultTitle ?? 'My Project'
}

/** Guess project type from title so "My Movie Script" selects Movie Script. */
export function inferFormatFromTitle(title: string): ProjectFormat | null {
  const t = title.toLowerCase()
  if (/\b(screenplay|movie\s*script|film\s*script|tv\s*script)\b/.test(t)) return 'script'
  if (/\b(game\s*script|visual\s*novel)\b/.test(t)) return 'game'
  if (/\b(novel|novella|book)\b/.test(t)) return 'book'
  return null
}
