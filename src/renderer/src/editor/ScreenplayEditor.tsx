import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, forwardRef, memo, type DragEvent, type FocusEvent, type KeyboardEvent, type MouseEvent, type MutableRefObject } from 'react'
import {
  createScreenplayLine,
  cycleElement,
  elementAfterLine,
  elementPlaceholder,
  nextElementAfter,
  parseScreenplayContent,
  serializeScreenplayContent
} from '@shared/screenplay/serialize'
import { elementForShortcutKey, type ScreenplayElement, type ScreenplayLine } from '@shared/screenplay/types'
import { sceneNumberByLineId } from '@shared/screenplay/utils'
import ScreenplayToolbar from './ScreenplayToolbar'
import ScreenplayBlockGutter from './ScreenplayBlockGutter'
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
  getSelectionText: () => string | null
  replaceSelection: (text: string) => void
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
  /** Hide the built-in toolbar (e.g. when using the script top bar). */
  showToolbar?: boolean
  scrollToLineId?: string | null
  onSceneFocus?: (lineId: string) => void
  onVisibleSceneChange?: (lineId: string) => void
  onScrollToLineHandled?: () => void
  onFocusedElementChange?: (element: ScreenplayElement | null) => void
  onFocusedCharacterCue?: (cue: string | null) => void
  onFocusedLineIdChange?: (lineId: string | null) => void
}

function sceneLineIdAtScrollAnchor(
  sceneHeadingIds: string[],
  lineElements: Map<string, HTMLTextAreaElement>,
  container: HTMLDivElement,
  anchorRatio = 0.22
): string | null {
  if (sceneHeadingIds.length === 0) return null

  const anchor = container.scrollTop + container.clientHeight * anchorRatio
  const containerTop = container.getBoundingClientRect().top
  let activeId = sceneHeadingIds[0]!

  for (const id of sceneHeadingIds) {
    const el = lineElements.get(id)
    if (!el) continue
    const lineTop = el.getBoundingClientRect().top - containerTop + container.scrollTop
    if (lineTop <= anchor + 1) {
      activeId = id
    } else {
      break
    }
  }

  return activeId
}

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
  onBlur?: (e: FocusEvent<HTMLTextAreaElement>) => void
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
      onMouseDown={() => onFocus(line.id)}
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

const EMIT_DEBOUNCE_MS = 300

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
    onVisibleSceneChange,
    scrollToLineId,
    onScrollToLineHandled,
    onFocusedElementChange,
    onFocusedCharacterCue,
    onFocusedLineIdChange,
    showToolbar = false
  },
  ref
) {
  const [lines, setLines] = useState<ScreenplayLine[]>(() => parseScreenplayContent(value).lines)
  const linesRef = useRef(lines)
  linesRef.current = lines
  const lineRefs = useRef<Map<string, HTMLTextAreaElement>>(new Map())
  const focusedLineRef = useRef<string | null>(null)
  const restoreFocusLineId = useRef<string | null>(null)
  const lastScrolledToLineId = useRef<string | null>(null)
  const scrollSpyPausedRef = useRef(false)
  const visibleSceneLineIdRef = useRef<string | null>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const lastEmittedRef = useRef(value)
  const pendingEmitRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingLinesRef = useRef<ScreenplayLine[] | null>(null)
  const [focusedElement, setFocusedElement] = useState<ScreenplayElement | null>(null)
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null)
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null)
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
  const draggedIndexRef = useRef<number | null>(null)
  const ephemeralLineIds = useRef(new Set<string>())

  const markEphemeralLine = useCallback((lineId: string) => {
    ephemeralLineIds.current.add(lineId)
  }, [])

  const commitEphemeralLine = useCallback((lineId: string) => {
    ephemeralLineIds.current.delete(lineId)
  }, [])

  const emitFocusedElement = useCallback((element: ScreenplayElement | null) => {
    setFocusedElement(element)
    onFocusedElementChange?.(element)
  }, [onFocusedElementChange])

  const emitFocusedCharacterCue = useCallback((cue: string | null) => {
    onFocusedCharacterCue?.(cue)
  }, [onFocusedCharacterCue])

  const emitFocusedLineId = useCallback((lineId: string | null) => {
    onFocusedLineIdChange?.(lineId)
  }, [onFocusedLineIdChange])

  const lineTextFromEditor = useCallback((id: string, fallback = ''): string => {
    const el = lineRefs.current.get(id)
    if (el) return el.value
    return linesRef.current.find((l) => l.id === id)?.text ?? fallback
  }, [])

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

  const handleLineFocus = useCallback((id: string) => {
    focusedLineRef.current = id
    const line = linesRef.current.find((l) => l.id === id)
    const text = lineTextFromEditor(id, line?.text ?? '')
    const element = line?.element ?? null
    emitFocusedLineId(id)
    emitFocusedElement(element)
    emitFocusedCharacterCue(element === 'character' ? text : null)
  }, [emitFocusedCharacterCue, emitFocusedElement, emitFocusedLineId, lineTextFromEditor])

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
    handleLineFocus(lineId)
  }

  useEffect(() => {
    const parsed = parseScreenplayContent(value).lines
    setLines(parsed)
    lastEmittedRef.current = value
    ephemeralLineIds.current.clear()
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
    lastEmittedRef.current = value
    ephemeralLineIds.current.clear()
  }, [value])

  useEffect(() => () => flushEmit(), [flushEmit])

  const sceneNumbers = useMemo(() => sceneNumberByLineId(lines), [lines])
  const sceneHeadingLineIds = useMemo(
    () => lines.filter((line) => line.element === 'scene_heading').map((line) => line.id),
    [lines]
  )
  const sceneHeadingLineIdsRef = useRef(sceneHeadingLineIds)
  sceneHeadingLineIdsRef.current = sceneHeadingLineIds

  const reportVisibleScene = useCallback(() => {
    if (scrollSpyPausedRef.current || !onVisibleSceneChange) return
    const container = scrollContainerRef.current
    if (!container) return

    const sceneId = sceneLineIdAtScrollAnchor(
      sceneHeadingLineIdsRef.current,
      lineRefs.current,
      container
    )
    if (!sceneId || sceneId === visibleSceneLineIdRef.current) return

    visibleSceneLineIdRef.current = sceneId
    onVisibleSceneChange(sceneId)
  }, [onVisibleSceneChange])

  useEffect(() => {
    const container = scrollContainerRef.current
    if (!container) return

    let frame = 0
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(reportVisibleScene)
    }

    container.addEventListener('scroll', onScroll, { passive: true })
    frame = requestAnimationFrame(reportVisibleScene)

    return () => {
      container.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [reportVisibleScene, lines.length])

  useEffect(() => {
    if (!scrollToLineId) return
    scrollSpyPausedRef.current = true
    visibleSceneLineIdRef.current = scrollToLineId
  }, [scrollToLineId])

  const handleSceneFocus = useCallback(
    (lineId: string) => {
      visibleSceneLineIdRef.current = lineId
      onSceneFocus?.(lineId)
    },
    [onSceneFocus]
  )

  const scrollLineIntoView = (lineId: string) => {
    const el = lineRefs.current.get(lineId)
    const container = scrollContainerRef.current
    if (!el || !container) return false

    const containerRect = container.getBoundingClientRect()
    const elRect = el.getBoundingClientRect()
    const targetTop =
      elRect.top - containerRect.top + container.scrollTop - container.clientHeight / 3
    container.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' })
    return true
  }

  useEffect(() => {
    const container = scrollContainerRef.current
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
  }, [lines])

  useLayoutEffect(() => {
    if (!scrollToLineId) {
      lastScrolledToLineId.current = null
      return
    }
    if (lastScrolledToLineId.current === scrollToLineId) return

    const scrolled = scrollLineIntoView(scrollToLineId)
    if (!scrolled) return

    lastScrolledToLineId.current = scrollToLineId
    scrollSpyPausedRef.current = false
    requestAnimationFrame(reportVisibleScene)
    onScrollToLineHandled?.()
  }, [scrollToLineId, lines, onScrollToLineHandled, reportVisibleScene])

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
    let nextCharacterCue: string | null | undefined
    const isTextOnly = Object.keys(patch).length === 1 && patch.text !== undefined

    if (patch.text !== undefined && patch.text.trim()) {
      commitEphemeralLine(id)
    }

    setLines((current) => {
      const next = current.map((line) => (line.id === id ? { ...line, ...patch } : line))
      emitLines(next, !isTextOnly)
      if (id === focusedLineRef.current) {
        const line = next.find((l) => l.id === id)
        if (patch.element !== undefined) {
          nextFocusedElement = line?.element ?? null
        }
        if (line?.element === 'character' && (patch.element !== undefined || patch.text !== undefined)) {
          nextCharacterCue = lineTextFromEditor(id, line.text)
        } else if (patch.element !== undefined && line?.element !== 'character') {
          nextCharacterCue = null
        }
      }
      return next
    })

    if (nextFocusedElement !== undefined) {
      emitFocusedElement(nextFocusedElement)
    }
    if (nextCharacterCue !== undefined) {
      emitFocusedCharacterCue(nextCharacterCue)
    }
  }, [commitEphemeralLine, emitFocusedCharacterCue, emitFocusedElement, emitLines, lineTextFromEditor])

  const insertLineBefore = useCallback((index: number, element: ScreenplayElement, text = '') => {
    const newLine = createScreenplayLine(element, text)
    if (!text.trim()) markEphemeralLine(newLine.id)
    setLines((current) => {
      const next = [...current]
      next.splice(index, 0, newLine)
      emitLines(next, true)
      restoreFocusLineId.current = newLine.id
      return next
    })
  }, [emitLines, markEphemeralLine])

  const insertLineAfter = useCallback((index: number, element: ScreenplayElement, text = '') => {
    const newLine = createScreenplayLine(element, text)
    if (!text.trim()) markEphemeralLine(newLine.id)
    setLines((current) => {
      const next = [...current]
      next.splice(index + 1, 0, newLine)
      emitLines(next, true)
      requestAnimationFrame(() => {
        lineRefs.current.get(newLine.id)?.focus()
        handleLineFocus(newLine.id)
      })
      return next
    })
  }, [emitLines, handleLineFocus, markEphemeralLine])

  const appendLine = useCallback((element?: ScreenplayElement) => {
    const lines = linesRef.current
    const last = lines[lines.length - 1]
    const nextElement = element ?? elementAfterLine(last?.element ?? null)
    const newLine = createScreenplayLine(nextElement, '')
    markEphemeralLine(newLine.id)
    setLines((current) => {
      const next = [...current]
      next.push(newLine)
      emitLines(next, true)
      restoreFocusLineId.current = newLine.id
      return next
    })
  }, [emitLines, markEphemeralLine])

  const moveLine = useCallback((fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return
    setLines((current) => {
      const next = [...current]
      const [item] = next.splice(fromIndex, 1)
      if (!item) return current
      const insertAt = fromIndex < toIndex ? toIndex - 1 : toIndex
      next.splice(insertAt, 0, item)
      emitLines(next, true)
      return next
    })
  }, [emitLines])

  const splitLineAt = useCallback((index: number, line: ScreenplayLine, cursor: number, text: string) => {
    const before = text.slice(0, cursor)
    const after = text.slice(cursor)
    const newLine = createScreenplayLine(line.element, after)
    if (!after.trim()) markEphemeralLine(newLine.id)

    setLines((current) => {
      const next = [...current]
      next[index] = { ...line, text: before }
      next.splice(index + 1, 0, newLine)
      emitLines(next, true)
      requestAnimationFrame(() => {
        const el = lineRefs.current.get(newLine.id)
        if (!el) return
        el.focus({ preventScroll: true })
        el.setSelectionRange(0, 0)
        handleLineFocus(newLine.id)
      })
      return next
    })
  }, [emitLines, handleLineFocus, markEphemeralLine])

  const joinWithPrevious = useCallback((index: number, line: ScreenplayLine, text: string) => {
    const prev = linesRef.current[index - 1]
    if (!prev || !canJoinLines(prev.element, line.element)) return

    const { text: mergedText, cursorAtJoin } = joinText(prev.text, text)

    setLines((current) => {
      const next = [...current]
      next[index - 1] = { ...prev, text: mergedText }
      next.splice(index, 1)
      emitLines(next, true)
      requestAnimationFrame(() => {
        const el = lineRefs.current.get(prev.id)
        if (!el) return
        el.focus({ preventScroll: true })
        el.setSelectionRange(cursorAtJoin, cursorAtJoin)
        handleLineFocus(prev.id)
      })
      return next
    })
  }, [emitLines, handleLineFocus])

  const joinWithNext = useCallback((index: number, line: ScreenplayLine, text: string) => {
    const nextLine = linesRef.current[index + 1]
    if (!nextLine || !canJoinLines(line.element, nextLine.element)) return

    const { text: mergedText, cursorAtJoin } = joinText(text, nextLine.text)

    setLines((current) => {
      const next = [...current]
      next[index] = { ...line, text: mergedText }
      next.splice(index + 1, 1)
      emitLines(next, true)
      requestAnimationFrame(() => {
        const el = lineRefs.current.get(line.id)
        if (!el) return
        el.focus({ preventScroll: true })
        el.setSelectionRange(cursorAtJoin, cursorAtJoin)
        handleLineFocus(line.id)
      })
      return next
    })
  }, [emitLines, handleLineFocus])

  const removeLineById = useCallback(
    (lineId: string, options?: { restoreFocus?: boolean }) => {
      const restoreFocus = options?.restoreFocus ?? true
      setLines((current) => {
        const index = current.findIndex((line) => line.id === lineId)
        if (index === -1) return current
        if (current.length <= 1) {
          const fallback = parseScreenplayContent('').lines
          ephemeralLineIds.current.clear()
          emitLines(fallback, true)
          return fallback
        }
        const prev = current[index - 1]
        const next = current.filter((line) => line.id !== lineId)
        ephemeralLineIds.current.delete(lineId)
        emitLines(next, true)
        if (restoreFocus && prev) {
          requestAnimationFrame(() => {
            lineRefs.current.get(prev.id)?.focus()
            handleLineFocus(prev.id)
          })
        }
        return next
      })
    },
    [emitLines, handleLineFocus]
  )

  const removeLine = useCallback(
    (index: number, options?: { restoreFocus?: boolean }) => {
      const lineId = linesRef.current[index]?.id
      if (!lineId) return
      removeLineById(lineId, options)
    },
    [removeLineById]
  )

  const handleLineBlur = useCallback(
    (lineId: string, e: FocusEvent<HTMLTextAreaElement>) => {
      const related = e.relatedTarget
      const editorRoot = scrollContainerRef.current?.closest('.screenplay-editor')
      const focusStaysInEditor =
        related instanceof Node && editorRoot?.contains(related) === true

      const shouldDiscard =
        ephemeralLineIds.current.has(lineId) && !lineTextFromEditor(lineId).trim()

      if (shouldDiscard) {
        ephemeralLineIds.current.delete(lineId)
        removeLineById(lineId, { restoreFocus: false })
      }

      if (!focusStaysInEditor) {
        handleBlur()
      }
    },
    [handleBlur, lineTextFromEditor, removeLineById]
  )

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
    } else if ((e.metaKey || e.ctrlKey) && e.altKey && !e.shiftKey) {
      const element = elementForShortcutKey(e.key)
      if (element) {
        e.preventDefault()
        updateLine(line.id, { element })
      }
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
    emitFocusedElement(element)
    emitFocusedLineId(targetId)
    emitFocusedCharacterCue(
      element === 'character' ? lineTextFromEditor(targetId, linesRef.current.find((l) => l.id === targetId)?.text ?? '') : null
    )
  }

  const prepareToolbarAction = () => {
    const activeId = captureActiveLineId()
    if (activeId) focusedLineRef.current = activeId
  }

  useImperativeHandle(ref, () => ({
    setElementOnFocused,
    prepareToolbarAction,
    getSelectionText: () => {
      const lineId = focusedLineRef.current
      if (!lineId) return null
      const el = lineRefs.current.get(lineId)
      if (!el) return null
      const { selectionStart, selectionEnd, value } = el
      if (selectionStart !== selectionEnd) {
        const selected = value.slice(selectionStart, selectionEnd).trim()
        return selected || null
      }
      return value.trim() || null
    },
    replaceSelection: (text: string) => {
      const lineId = focusedLineRef.current
      if (!lineId) return
      const el = lineRefs.current.get(lineId)
      if (!el) return
      const { selectionStart, selectionEnd, value } = el
      const nextText = value.slice(0, selectionStart) + text + value.slice(selectionEnd)
      updateLine(lineId, { text: nextText })
      queueMicrotask(() => {
        const updated = lineRefs.current.get(lineId)
        if (!updated) return
        const cursor = selectionStart + text.length
        updated.focus()
        updated.setSelectionRange(cursor, cursor)
      })
    }
  }))

  const handleDragStart = (index: number) => (event: DragEvent<HTMLButtonElement>) => {
    draggedIndexRef.current = index
    setDraggedIndex(index)
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', String(index))
  }

  const handleDragEnd = () => {
    draggedIndexRef.current = null
    setDraggedIndex(null)
    setDropTargetIndex(null)
  }

  const handleDragOver = (index: number) => (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    if (draggedIndexRef.current !== index) {
      setDropTargetIndex(index)
    }
  }

  const handleDrop = (index: number) => (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    const fromIndex = draggedIndexRef.current
    if (fromIndex === null || fromIndex === index) {
      handleDragEnd()
      return
    }
    moveLine(fromIndex, index)
    handleDragEnd()
  }

  const suggestedElementBefore = useCallback((index: number): ScreenplayElement => {
    return elementAfterLine(linesRef.current[index - 1]?.element ?? null)
  }, [])

  const handleDocumentBodyClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return
    appendLine()
  }

  return (
    <div className="screenplay-editor">
      {showToolbar && (
        <ScreenplayToolbar
          activeElement={focusedElement}
          onPrepareAction={prepareToolbarAction}
          onSetElement={setElementOnFocused}
        />
      )}

      <div className="screenplay-document" ref={scrollContainerRef}>
        <div className="screenplay-document-body" onClick={handleDocumentBodyClick}>
          <div className="screenplay-blocks">
            {lines.map((line, index) => (
              <div
                key={line.id}
                className={`screenplay-block-row${
                  draggedIndex === index ? ' screenplay-block-row--dragging' : ''
                }${dropTargetIndex === index ? ' screenplay-block-row--drop-before' : ''}${
                  hoveredIndex === index ? ' screenplay-block-row--hovered' : ''
                }`}
                onMouseEnter={() => setHoveredIndex(index)}
                onMouseLeave={() => setHoveredIndex((current) => (current === index ? null : current))}
                onDragOver={handleDragOver(index)}
                onDrop={handleDrop(index)}
                onDragLeave={() => {
                  if (dropTargetIndex === index) setDropTargetIndex(null)
                }}
              >
                <ScreenplayBlockGutter
                  suggestedElement={suggestedElementBefore(index)}
                  onInsert={(element) => insertLineBefore(index, element)}
                  onDragStart={handleDragStart(index)}
                  onDragEnd={handleDragEnd}
                />
                <div className="screenplay-block-content">
                  <LineField
                    line={line}
                    globalIndex={index}
                    sceneNumber={sceneNumbers.get(line.id)}
                    lineRefs={lineRefs}
                    onUpdate={updateLine}
                    onKeyDown={handleKeyDown}
                    onBlur={(e) => handleLineBlur(line.id, e)}
                    onFocus={handleLineFocus}
                    onSceneFocus={handleSceneFocus}
                    onUndo={handleUndo}
                    onRedo={handleRedo}
                    canUndo={canUndo}
                    canRedo={canRedo}
                  />
                </div>
              </div>
            ))}
            <button
              type="button"
              className={`screenplay-block-append${
                dropTargetIndex === lines.length ? ' screenplay-block-append--drop-target' : ''
              }`}
              aria-label="Add line"
              onClick={() => appendLine()}
              onDragOver={(event) => {
                event.preventDefault()
                event.dataTransfer.dropEffect = 'move'
                setDropTargetIndex(lines.length)
              }}
              onDrop={(event) => {
                event.preventDefault()
                const fromIndex = draggedIndexRef.current
                if (fromIndex !== null) {
                  moveLine(fromIndex, lines.length)
                }
                handleDragEnd()
              }}
              onDragLeave={() => {
                if (dropTargetIndex === lines.length) setDropTargetIndex(null)
              }}
            />
          </div>
        </div>
      </div>
    </div>
  )
})
