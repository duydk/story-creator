import type { ScreenplayPageSize } from '@shared/screenplay/page-format'

const STORAGE_KEY = 'story-creator-screenplay-page-size'

export function getStoredScreenplayPageSize(): ScreenplayPageSize {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored === 'letter' || stored === 'a4') return stored
  return 'letter'
}

export function storeScreenplayPageSize(size: ScreenplayPageSize): void {
  localStorage.setItem(STORAGE_KEY, size)
}
