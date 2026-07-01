import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, forwardRef, memo, type KeyboardEvent, type MutableRefObject } from 'react'
import {
  createScreenplayLine,
  cycleElement,
  elementPlaceholder,
  nextElementAfter,
  parseScreenplayContent,
  serializeScreenplayContent
} from '@shared/screenplay/serialize'
import {
  paginateScreenplay,
  paginateScreenplayByHeight,
  screenplayPagesEqual,
  type ScreenplayPage
} from '@shared/screenplay/pages'
import { SCREENPLAY_PAGE_CONTENT_HEIGHT_PX, LARGE_SCREENPLAY_LINE_COUNT, type ScreenplayElement, type ScreenplayLine } from '@shared/screenplay/types'
import { sceneNumberByLineId } from '@shared/screenplay/utils'
import ScreenplayToolbar from './ScreenplayToolbar'
import './screenplay.css'

const JOINABLE_ELEMENTS = new Set<ScreenplayElement>(['action', 'dialogue', 'parenthetical'])

function canJoinLines(a: ScreenplayElement, b: ScreenplayElement): boolean {
  return a === b && JOINABLE_ELEMENTS.has(a)
}

function joinText(left: string, right: string): { text: string; cursorAtJoin: number } {
  const needsSpace = left.length > 0 && right.length > 0 && !left.endsWith(' ') && !right.startsWith(' ')
  const joiner = needsSpace ? ' ' : ''
  return { text: left + joiner + right, cursorAtJoin: left.length + joiner.length }
}

export interface ScreenplayEditorHandle {
  setElementOnFocused: (element: ScreenplayElement) => void
  prepareToolbarAction: () => void
}

interface ScreenplayEditorProps {
  blockId: string
  value: string
  onChange: (content: string) => void
  onBlur?: () => void
  onUndo?: () => void
  onRedo?: () => void
  canUndo?: boolean
  canRedo?: boolean
  /** When true, only render paginated pages (toolbar/chrome lives in sidebar). */
  pagesOnly?: boolean
  /** Scroll the editor to this screenplay line (e.g. when selecting a scene in the outline). */
  scrollToLineId?: string | null
  onSceneFocus?: (lineId: string) => void
  /** Called after a scroll-to-line request has been handled (clears parent state). */
  onScrollToLineHandled?: () => void
  /** Fires when the focused line's element type changes. */
  onFocusedElementChange?: (element: ScreenplayElement | null) => void
}

function linesStructureKey(lines: ScreenplayLine[]): string {
  return lines.map((line) => `${line.id}\t${line.element}`).join('\n')
}

const EMIT_DEBOUNCE_MS = 300

const LineField = memo(function LineField({
  line,
  globalIndex,
  sceneNumber,
  lineRefs,
  onUpdate,
  onKeyDown,
  onBlur,
  onFocus,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onSceneFocus
}: {
  line: ScreenplayLine
  globalIndex: number
  sceneNumber?: number
  lineRefs: MutableRefObject<Map<string, HTMLTextAreaElement>>
  onUpdate: (id: string, patch: Partial<ScreenplayLine>) => void
  onKeyDown: (index: number, line: ScreenplayLine, e: KeyboardEvent<HTMLTextAreaElement>) => void
  onBlur?: () => void
  onFocus: (id: string) => void
  onSceneFocus?: (lineId: string) => void
  onUndo?: () => void
  onRedo?: () => void
  canUndo?: boolean
  canRedo?: boolean
}) {
  const autoResize = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }

  const field = (
    <textarea
      ref={(el) => {
        if (el) {
          lineRefs.current.set(line.id, el)
          autoResize(el)
        } else {
          lineRefs.current.delete(line.id)
        }
      }}
      className={`screenplay-line screenplay-${line.element}`}
      rows={1}
      value={line.text}
      placeholder={elementPlaceholder(line.element)}
      spellCheck={line.element !== 'character' && line.element !== 'scene_heading'}
      onFocus={() => {
        onFocus(line.id)
        if (line.element === 'scene_heading') {
          onSceneFocus?.(line.id)
        }
      }}
      onChange={(e) => {
        onUpdate(line.id, { text: e.target.value })
        autoResize(e.target)
      }}
      onBlur={onBlur}
      onKeyDown={(e) => {
        const mod = e.metaKey || e.ctrlKey
        if (mod && e.key === 'z' && !e.shiftKey) {
          if (canUndo && onUndo) {
            e.preventDefault()
            onUndo()
            return
          }
        }
        if (mod && (((e.key === 'z' || e.key === 'Z') && e.shiftKey) || e.key === 'y')) {
          if (canRedo && onRedo) {
            e.preventDefault()
            onRedo()
            return
          }
        }
        onKeyDown(globalIndex, line, e)
      }}
    />
  )

  if (line.element === 'scene_heading' && sceneNumber !== undefined) {
    return (
      <div className="screenplay-scene-heading-row">
        <span className="scene-num scene-num-left" aria-hidden="true">
          {sceneNumber}
        </span>
        {field}
        <span className="scene-num scene-num-right" aria-hidden="true">
          {sceneNumber}
        </span>
      </div>
    )
  }

  return field
}, (prev, next) =>
  prev.line.id === next.line.id &&
  prev.line.text === next.line.text &&
  prev.line.element === next.line.element &&
  prev.globalIndex === next.globalIndex &&
  prev.sceneNumber === next.sceneNumber &&
  prev.canUndo === next.canUndo &&
  prev.canRedo === next.canRedo
)

const MeasureLine = memo(function MeasureLine({
  line,
  measureRef
}: {
  line: ScreenplayLine
  measureRef: (id: string, el: HTMLDivElement | null) => void
}) {
  const text = line.text || '\u00a0'
  const className = `screenplay-measure-text screenplay-line screenplay-${line.element}`

  if (line.element === 'scene_heading') {
    return (
      <div ref={(el) => measureRef(line.id, el)}>
        <div className="screenplay-scene-heading-row">
          <div className={className}>{text}</div>
        </div>
      </div>
    )
  }

  return (
    <div ref={(el) => measureRef(line.id, el)} className={className}>
      {text}
    </div>
  )
}, (prev, next) =>
  prev.line.id === next.line.id &&
  prev.line.text === next.line.text &&
  prev.line.element === next.line.element
)

export default forwardRef<ScreenplayEditorHandle, ScreenplayEditorProps>(function ScreenplayEditor(
  {
    blockId,
    value,
    onChange,
    onBlur,
    onUndo,
    onRedo,
    canUndo,
    canRedo,
    onSceneFocus,
    scrollToLineId,
    onScrollToLineHandled,
    onFocusedElementChange,
    pagesOnly = false
  },
  ref
) {
  const [lines, setLines] = useState<ScreenplayLine[]>(() => parseScreenplayContent(value).lines)
  const useHeightPagination = lines.length <= LARGE_SCREENPLAY_LINE_COUNT
  const linesRef = useRef(lines)
  linesRef.current = lines
  const lineRefs = useRef<Map<string, HTMLTextAreaElement>>(new Map())
  const measureRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const lineHeightsRef = useRef<Map<string, number>>(new Map())
  const dirtyMeasureLineIds = useRef(new Set<string>())
  const linesStructureRef = useRef('')
  const focusedLineRef = useRef<string | null>(null)
  const restoreFocusLineId = useRef<string | null>(null)
  const lastScrolledToLineId = useRef<string | null>(null)
  const pagesContainerRef = useRef<HTMLDivElement>(null)
  const lastEmittedRef = useRef(value)
  const pendingEmitRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingLinesRef = useRef<ScreenplayLine[] | null>(null)
  const [pages, setPages] = useState<ScreenplayPage[]>(() =>
    paginateScreenplay(parseScreenplayContent(value).lines)
  )
  const [focusedElement, setFocusedElement] = useState<ScreenplayElement | null>(null)

  const emitFocusedElement = useCallback((element: ScreenplayElement | null) => {
    setFocusedElement(element)
    onFocusedElementChange?.(element)
  }, [onFocusedElementChange])

  const flushEmit = useCallback(() => {
    if (pendingEmitRef.current) {
      clearTimeout(pendingEmitRef.current)
      pendingEmitRef.current = null
    }
    const pending = pendingLinesRef.current
    if (!pending) return
    pendingLinesRef.current = null
    const serialized = serializeScreenplayContent({ v: 1, lines: pending })
    lastEmittedRef.current = serialized
    onChange(serialized)
  }, [onChange])

  const emitLines = useCallback(
    (next: ScreenplayLine[], immediate = false) => {
      pendingLinesRef.current = next
      if (immediate) {
        if (pendingEmitRef.current) {
          clearTimeout(pendingEmitRef.current)
          pendingEmitRef.current = null
        }
        const serialized = serializeScreenplayContent({ v: 1, lines: next })
        pendingLinesRef.current = null
        lastEmittedRef.current = serialized
        onChange(serialized)
        return
      }
      if (pendingEmitRef.current) clearTimeout(pendingEmitRef.current)
      pendingEmitRef.current = setTimeout(flushEmit, EMIT_DEBOUNCE_MS)
    },
    [flushEmit, onChange]
  )

  const markAllLinesDirtyForMeasure = useCallback((next: ScreenplayLine[]) => {
    dirtyMeasureLineIds.current = new Set(next.map((line) => line.id))
  }, [])

  const registerMeasureRef = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) measureRefs.current.set(id, el)
    else measureRefs.current.delete(id)
  }, [])

  const handleLineFocus = useCallback((id: string) => {
    focusedLineRef.current = id
    const line = linesRef.current.find((l) => l.id === id)
    emitFocusedElement(line?.element ?? null)
  }, [emitFocusedElement])

  const captureActiveLineId = (): string | null => {
    for (const [id, el] of lineRefs.current.entries()) {
      if (el === document.activeElement) return id
    }
    return focusedLineRef.current
  }

  const restoreFocus = (lineId: string) => {
    const el = lineRefs.current.get(lineId)
    if (!el) return
    const end = el.value.length
    el.focus({ preventScroll: true })
    el.setSelectionRange(end, end)
    focusedLineRef.current = lineId
  }

  useEffect(() => {
    const parsed = parseScreenplayContent(value).lines
    setLines(parsed)
    setPages(paginateScreenplay(parsed))
    lastEmittedRef.current = value
    linesStructureRef.current = linesStructureKey(parsed)
    measureRefs.current.clear()
    lineHeightsRef.current.clear()
    dirtyMeasureLineIds.current = new Set(parsed.map((line) => line.id))
    if (pendingEmitRef.current) {
      clearTimeout(pendingEmitRef.current)
      pendingEmitRef.current = null
    }
    pendingLinesRef.current = null
  }, [blockId])

  useEffect(() => {
    if (value === lastEmittedRef.current) return
    if (pendingEmitRef.current) {
      clearTimeout(pendingEmitRef.current)
      pendingEmitRef.current = null
    }
    pendingLinesRef.current = null
    const parsed = parseScreenplayContent(value).lines
    setLines(parsed)
    linesStructureRef.current = ''
    markAllLinesDirtyForMeasure(parsed)
    lastEmittedRef.current = value
  }, [value, markAllLinesDirtyForMeasure])

  useEffect(() => () => flushEmit(), [flushEmit])

  const sceneNumbers = useMemo(() => sceneNumberByLineId(lines), [lines])
  const lineIndexById = useMemo(() => {
    const map = new Map<string, number>()
    lines.forEach((line, index) => map.set(line.id, index))
    return map
  }, [lines])

  const scrollLineIntoView = (lineId: string) => {
    const el = lineRefs.current.get(lineId)
    const container = pagesContainerRef.current
    if (!el || !container) return false

    const containerRect = container.getBoundingClientRect()
    const elRect = el.getBoundingClientRect()
    const targetTop =
      elRect.top - containerRect.top + container.scrollTop - container.clientHeight / 3
    container.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' })
    return true
  }

  useEffect(() => {
    const container = pagesContainerRef.current
    if (!container) return

    const onWheel = (e: WheelEvent) => {
      const target = e.target
      if (!(target instanceof HTMLTextAreaElement)) return
      if (target.scrollHeight > target.clientHeight) return
      container.scrollTop += e.deltaY
      e.preventDefault()
    }

    container.addEventListener('wheel', onWheel, { passive: false })
    return () => container.removeEventListener('wheel', onWheel)
  }, [])

  useLayoutEffect(() => {
    if (!useHeightPagination) {
      const structureKey = linesStructureKey(lines)
      if (structureKey === linesStructureRef.current) return
      linesStructureRef.current = structureKey
      setPages(paginateScreenplay(lines))
      return
    }

    const dirty = dirtyMeasureLineIds.current
    const heights = lines.map((line) => {
      if (dirty.size > 0 && !dirty.has(line.id)) {
        return lineHeightsRef.current.get(line.id) ?? 18
      }
      const el = measureRefs.current.get(line.id)
      const height = el?.getBoundingClientRect().height ?? lineHeightsRef.current.get(line.id) ?? 18
      lineHeightsRef.current.set(line.id, height)
      return height
    })
    dirtyMeasureLineIds.current.clear()

    const structureKey = linesStructureKey(lines)
    if (structureKey !== linesStructureRef.current) {
      linesStructureRef.current = structureKey
    }

    const next = paginateScreenplayByHeight(lines, heights, SCREENPLAY_PAGE_CONTENT_HEIGHT_PX)
    setPages((prev) => (screenplayPagesEqual(prev, next) ? prev : next))

    const focusId = restoreFocusLineId.current
    if (focusId) {
      restoreFocusLineId.current = null
      requestAnimationFrame(() => restoreFocus(focusId))
      return
    }

    const editingId = focusedLineRef.current
    if (!editingId) return
    const editingEl = lineRefs.current.get(editingId)
    if (editingEl && document.activeElement !== editingEl) {
      requestAnimationFrame(() => restoreFocus(editingId))
    }
  }, [lines, useHeightPagination])

  useLayoutEffect(() => {
    if (!scrollToLineId) {
      lastScrolledToLineId.current = null
      return
    }
    // Only scroll once per target — don't steal focus on every keystroke.
    if (lastScrolledToLineId.current === scrollToLineId) return

    const scrolled = scrollLineIntoView(scrollToLineId)
    if (!scrolled) return

    lastScrolledToLineId.current = scrollToLineId
    onScrollToLineHandled?.()
  }, [scrollToLineId, pages, lines, onScrollToLineHandled])

  const handleBlur = useCallback(() => {
    flushEmit()
    if (onBlur) queueMicrotask(() => onBlur())
  }, [flushEmit, onBlur])

  const handleUndo = useCallback(() => {
    flushEmit()
    queueMicrotask(() => onUndo?.())
  }, [flushEmit, onUndo])

  const handleRedo = useCallback(() => {
    flushEmit()
    queueMicrotask(() => onRedo?.())
  }, [flushEmit, onRedo])

  const updateLine = useCallback((id: string, patch: Partial<ScreenplayLine>) => {
    let nextFocusedElement: ScreenplayElement | null | undefined
    const isTextOnly = Object.keys(patch).length === 1 && patch.text !== undefined

    setLines((current) => {
      const next = current.map((line) => (line.id === id ? { ...line, ...patch } : line))
      emitLines(next, !isTextOnly)
      if (isTextOnly) {
        dirtyMeasureLineIds.current.add(id)
      } else {
        markAllLinesDirtyForMeasure(next)
      }
      if (id === focusedLineRef.current && patch.element !== undefined) {
        nextFocusedElement = next.find((l) => l.id === id)?.element ?? null
      }
      return next
    })

    if (nextFocusedElement !== undefined) {
      emitFocusedElement(nextFocusedElement)
    }
  }, [emitFocusedElement, emitLines, markAllLinesDirtyForMeasure])

  const insertLineAfter = useCallback((index: number, element: ScreenplayElement, text = '') => {
    setLines((current) => {
      const next = [...current]
      const newLine = createScreenplayLine(element, text)
      next.splice(index + 1, 0, newLine)
      emitLines(next, true)
      markAllLinesDirtyForMeasure(next)
      requestAnimationFrame(() => {
        lineRefs.current.get(newLine.id)?.focus()
        handleLineFocus(newLine.id)
      })
      return next
    })
  }, [emitLines, handleLineFocus, markAllLinesDirtyForMeasure])

  const splitLineAt = useCallback((index: number, line: ScreenplayLine, cursor: number, text: string) => {
    const before = text.slice(0, cursor)
    const after = text.slice(cursor)
    const newLine = createScreenplayLine(line.element, after)

    setLines((current) => {
      const next = [...current]
      next[index] = { ...line, text: before }
      next.splice(index + 1, 0, newLine)
      emitLines(next, true)
      markAllLinesDirtyForMeasure(next)
      requestAnimationFrame(() => {
        const el = lineRefs.current.get(newLine.id)
        if (!el) return
        el.focus({ preventScroll: true })
        el.setSelectionRange(0, 0)
        handleLineFocus(newLine.id)
      })
      return next
    })
  }, [emitLines, handleLineFocus, markAllLinesDirtyForMeasure])

  const joinWithPrevious = useCallback((index: number, line: ScreenplayLine, text: string) => {
    const prev = linesRef.current[index - 1]
    if (!prev || !canJoinLines(prev.element, line.element)) return

    const { text: mergedText, cursorAtJoin } = joinText(prev.text, text)

    setLines((current) => {
      const next = [...current]
      next[index - 1] = { ...prev, text: mergedText }
      next.splice(index, 1)
      emitLines(next, true)
      markAllLinesDirtyForMeasure(next)
      requestAnimationFrame(() => {
        const el = lineRefs.current.get(prev.id)
        if (!el) return
        el.focus({ preventScroll: true })
        el.setSelectionRange(cursorAtJoin, cursorAtJoin)
        handleLineFocus(prev.id)
      })
      return next
    })
  }, [emitLines, handleLineFocus, markAllLinesDirtyForMeasure])

  const joinWithNext = useCallback((index: number, line: ScreenplayLine, text: string) => {
    const nextLine = linesRef.current[index + 1]
    if (!nextLine || !canJoinLines(line.element, nextLine.element)) return

    const { text: mergedText, cursorAtJoin } = joinText(text, nextLine.text)

    setLines((current) => {
      const next = [...current]
      next[index] = { ...line, text: mergedText }
      next.splice(index + 1, 1)
      emitLines(next, true)
      markAllLinesDirtyForMeasure(next)
      requestAnimationFrame(() => {
        const el = lineRefs.current.get(line.id)
        if (!el) return
        el.focus({ preventScroll: true })
        el.setSelectionRange(cursorAtJoin, cursorAtJoin)
        handleLineFocus(line.id)
      })
      return next
    })
  }, [emitLines, handleLineFocus, markAllLinesDirtyForMeasure])

  const removeLine = useCallback((index: number) => {
    setLines((current) => {
      if (current.length <= 1) {
        const fallback = parseScreenplayContent('').lines
        emitLines(fallback, true)
        markAllLinesDirtyForMeasure(fallback)
        return fallback
      }
      const prev = current[index - 1]
      const next = current.filter((_, i) => i !== index)
      emitLines(next, true)
      markAllLinesDirtyForMeasure(next)
      if (prev) {
        requestAnimationFrame(() => {
          lineRefs.current.get(prev.id)?.focus()
          handleLineFocus(prev.id)
        })
      }
      return next
    })
  }, [emitLines, handleLineFocus, markAllLinesDirtyForMeasure])

  const handleKeyDown = useCallback((index: number, line: ScreenplayLine, e: KeyboardEvent<HTMLTextAreaElement>) => {
    const lines = linesRef.current
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      const text = e.currentTarget.value
      const cursor = e.currentTarget.selectionStart ?? text.length
      if (line.element === 'action' || line.element === 'dialogue' || line.element === 'parenthetical') {
        splitLineAt(index, line, cursor, text)
      } else {
        insertLineAfter(index, nextElementAfter(line.element))
      }
    } else if (e.key === 'Tab') {
      e.preventDefault()
      updateLine(line.id, { element: cycleElement(line.element) })
    } else if (e.key === 'Backspace') {
      const text = e.currentTarget.value
      const cursor = e.currentTarget.selectionStart ?? 0
      const selEnd = e.currentTarget.selectionEnd ?? cursor
      if (cursor !== selEnd) return

      if (!text && lines.length > 1) {
        e.preventDefault()
        removeLine(index)
      } else if (cursor === 0 && index > 0) {
        const prev = lines[index - 1]
        if (prev && canJoinLines(prev.element, line.element)) {
          e.preventDefault()
          joinWithPrevious(index, line, text)
        }
      }
    } else if (e.key === 'Delete') {
      const text = e.currentTarget.value
      const cursor = e.currentTarget.selectionStart ?? 0
      const selEnd = e.currentTarget.selectionEnd ?? cursor
      if (cursor !== selEnd) return

      if (cursor === text.length && index < lines.length - 1) {
        const nextLine = lines[index + 1]
        if (nextLine && canJoinLines(line.element, nextLine.element)) {
          e.preventDefault()
          joinWithNext(index, line, text)
        }
      }
    }
  }, [insertLineAfter, joinWithNext, joinWithPrevious, removeLine, splitLineAt, updateLine])

  const setElementOnFocused = (element: ScreenplayElement) => {
    const targetId = captureActiveLineId()
    if (!targetId) return
    restoreFocusLineId.current = targetId
    updateLine(targetId, { element })
  }

  const prepareToolbarAction = () => {
    const activeId = captureActiveLineId()
    if (activeId) focusedLineRef.current = activeId
  }

  useImperativeHandle(ref, () => ({
    setElementOnFocused,
    prepareToolbarAction
  }))

  const isLargeScript = !useHeightPagination && lines.length > LARGE_SCREENPLAY_LINE_COUNT

  return (
    <div
      className={`screenplay-editor${useHeightPagination ? '' : ' screenplay-editor--fast-pagination'}${pagesOnly ? ' screenplay-editor--pages-only' : ''}`}
    >
      {useHeightPagination && (
      <div className="screenplay-measure-layer" aria-hidden>
        <div className="screenplay-page-body">
          {lines.map((line) => (
            <MeasureLine key={line.id} line={line} measureRef={registerMeasureRef} />
          ))}
        </div>
      </div>
      )}

      {!pagesOnly && isLargeScript && (
        <div className="screenplay-large-script-hint" role="status">
          Large script — using fast pagination. Scroll to read; height layout is simplified.
        </div>
      )}

      {!pagesOnly && (
        <ScreenplayToolbar
          activeElement={focusedElement}
          onPrepareAction={prepareToolbarAction}
          onSetElement={setElementOnFocused}
        />
      )}

      <div className="screenplay-pages" ref={pagesContainerRef}>
        {pages.map((page) => (
          <section key={page.pageNumber} className="screenplay-page">
            <div className="screenplay-page-body">
              {page.lines.map((pageLine) => {
                const globalIndex = lineIndexById.get(pageLine.id)
                if (globalIndex === undefined) return null
                const line = lines[globalIndex]!
                return (
                  <LineField
                    key={line.id}
                    line={line}
                    globalIndex={globalIndex}
                    sceneNumber={sceneNumbers.get(line.id)}
                    lineRefs={lineRefs}
                    onUpdate={updateLine}
                    onKeyDown={handleKeyDown}
                    onBlur={handleBlur}
                    onFocus={handleLineFocus}
                    onSceneFocus={onSceneFocus}
                    onUndo={handleUndo}
                    onRedo={handleRedo}
                    canUndo={canUndo}
                    canRedo={canRedo}
                  />
                )
              })}
            </div>
            <footer className="screenplay-page-number">{page.pageNumber}.</footer>
          </section>
        ))}
      </div>
    </div>
  )
})
