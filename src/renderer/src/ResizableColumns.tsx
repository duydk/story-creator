import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'

type DragEdge = 'left' | 'right'

interface ResizableColumnsProps {
  left: ReactNode
  center: ReactNode
  right: ReactNode
  defaultLeftWidth?: number
  defaultRightWidth?: number
  minLeftWidth?: number
  minRightWidth?: number
  minCenterWidth?: number
  storageKey?: string
  className?: string
}

function readStoredWidth(key: string, fallback: number): number {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const value = Number(raw)
    return Number.isFinite(value) && value > 0 ? value : fallback
  } catch {
    return fallback
  }
}

function ResizeHandle({ onMouseDown }: { onMouseDown: (event: MouseEvent<HTMLDivElement>) => void }) {
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize column"
      className="relative z-10 w-1 shrink-0 cursor-col-resize bg-border/70 hover:bg-accent/50 active:bg-accent"
      onMouseDown={onMouseDown}
    />
  )
}

export function ResizableColumns({
  left,
  center,
  right,
  defaultLeftWidth = 280,
  defaultRightWidth = 280,
  minLeftWidth = 200,
  minRightWidth = 200,
  minCenterWidth = 320,
  storageKey,
  className = ''
}: ResizableColumnsProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{
    edge: DragEdge
    startX: number
    startLeft: number
    startRight: number
  } | null>(null)

  const [leftWidth, setLeftWidth] = useState(() =>
    storageKey ? readStoredWidth(`${storageKey}:left`, defaultLeftWidth) : defaultLeftWidth
  )
  const [rightWidth, setRightWidth] = useState(() =>
    storageKey ? readStoredWidth(`${storageKey}:right`, defaultRightWidth) : defaultRightWidth
  )

  useEffect(() => {
    if (!storageKey) return
    localStorage.setItem(`${storageKey}:left`, String(leftWidth))
    localStorage.setItem(`${storageKey}:right`, String(rightWidth))
  }, [leftWidth, rightWidth, storageKey])

  useEffect(() => {
    const onMouseMove = (event: globalThis.MouseEvent) => {
      const drag = dragRef.current
      const container = containerRef.current
      if (!drag || !container) return

      const containerWidth = container.getBoundingClientRect().width
      const handleSpace = 8
      const delta = event.clientX - drag.startX

      if (drag.edge === 'left') {
        const maxLeft = containerWidth - drag.startRight - minCenterWidth - handleSpace
        setLeftWidth(Math.min(maxLeft, Math.max(minLeftWidth, drag.startLeft + delta)))
        return
      }

      const maxRight = containerWidth - drag.startLeft - minCenterWidth - handleSpace
      setRightWidth(Math.min(maxRight, Math.max(minRightWidth, drag.startRight - delta)))
    }

    const onMouseUp = () => {
      if (!dragRef.current) return
      dragRef.current = null
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [minCenterWidth, minLeftWidth, minRightWidth])

  const startDrag = (edge: DragEdge) => (event: MouseEvent<HTMLDivElement>) => {
    event.preventDefault()
    dragRef.current = {
      edge,
      startX: event.clientX,
      startLeft: leftWidth,
      startRight: rightWidth
    }
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }

  return (
    <div ref={containerRef} className={`flex min-h-0 flex-1 ${className}`.trim()}>
      <div className="flex min-h-0 shrink-0 flex-col overflow-hidden" style={{ width: leftWidth }}>
        {left}
      </div>
      <ResizeHandle onMouseDown={startDrag('left')} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">{center}</div>
      <ResizeHandle onMouseDown={startDrag('right')} />
      <div className="flex min-h-0 shrink-0 flex-col overflow-hidden" style={{ width: rightWidth }}>
        {right}
      </div>
    </div>
  )
}
