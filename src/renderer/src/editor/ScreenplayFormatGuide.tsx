import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { SCREENPLAY_FORMAT_GUIDE, estimatedLinesPerPage, getScreenplayPageFormat, type ScreenplayPageSize } from '@shared/screenplay/types'

const btnSm =
  'rounded-lg border border-border bg-hover px-2.5 py-1 text-xs text-text hover:border-accent'

function GuidePanelContent({ pageSize }: { pageSize: ScreenplayPageSize }) {
  const format = getScreenplayPageFormat(pageSize)

  return (
    <>
      <h3>US Screenplay Format</h3>
      <p className="screenplay-guide-intro">
        12pt Courier · {format.sizeLabel} pages · ~{estimatedLinesPerPage(format)} lines/page · 1.5″
        left margin
      </p>
      <ul>
        {SCREENPLAY_FORMAT_GUIDE.map((entry) => (
          <li key={entry.element}>
            <strong>{entry.title}</strong>
            <p>{entry.description}</p>
            <code>{entry.example}</code>
          </li>
        ))}
      </ul>
    </>
  )
}

export default function ScreenplayFormatGuide({
  align = 'right',
  pageSize = 'letter',
  compact = false
}: {
  align?: 'left' | 'right'
  pageSize?: ScreenplayPageSize
  compact?: boolean
}) {
  const [open, setOpen] = useState(false)
  const anchorRef = useRef<HTMLButtonElement>(null)
  const [portalStyle, setPortalStyle] = useState<CSSProperties>({})

  const updatePortalPosition = useCallback(() => {
    const anchor = anchorRef.current
    if (!anchor) return

    const topBar = anchor.closest('.screenplay-script-topbar')
    const toolbar = anchor.closest('.screenplay-floating-toolbar')
    const anchorRect = (topBar ?? toolbar ?? anchor).getBoundingClientRect()
    const margin = 12
    const panelWidth = Math.min(360, window.innerWidth - margin * 2)
    let left: number
    let top: number
    let maxHeight: number

    if (topBar) {
      const btnRect = anchor.getBoundingClientRect()
      left = Math.min(btnRect.left, anchorRect.left)
      top = anchorRect.bottom + margin
      maxHeight = window.innerHeight - top - margin
    } else {
      left = anchorRect.right + margin
      top = Math.max(margin, anchorRect.top)
      maxHeight = Math.min(window.innerHeight * 0.72, window.innerHeight - top - margin)
    }

    if (left + panelWidth > window.innerWidth - margin) {
      left = Math.max(margin, window.innerWidth - panelWidth - margin)
    }

    setPortalStyle({
      position: 'fixed',
      left,
      top,
      width: panelWidth,
      maxHeight,
      bottom: 'auto',
      right: 'auto'
    })
  }, [])

  useLayoutEffect(() => {
    if (!compact || !open) return
    updatePortalPosition()
  }, [compact, open, updatePortalPosition])

  useEffect(() => {
    if (!compact || !open) return

    const onLayoutChange = () => updatePortalPosition()
    window.addEventListener('resize', onLayoutChange)
    window.addEventListener('scroll', onLayoutChange, true)

    return () => {
      window.removeEventListener('resize', onLayoutChange)
      window.removeEventListener('scroll', onLayoutChange, true)
    }
  }, [compact, open, updatePortalPosition])

  const inlinePanel =
    open &&
    !compact && (
      <div
        className="screenplay-guide-panel"
        style={align === 'left' ? { left: 0, right: 'auto' } : undefined}
      >
        <GuidePanelContent pageSize={pageSize} />
      </div>
    )

  const portalPanel =
    open &&
    compact &&
    createPortal(
      <div className="screenplay-guide-panel screenplay-guide-panel--portal" style={portalStyle}>
        <GuidePanelContent pageSize={pageSize} />
      </div>,
      document.body
    )

  return (
    <div className={`screenplay-guide${compact ? ' screenplay-guide--compact' : ''}`}>
      <button
        ref={anchorRef}
        type="button"
        className={compact ? 'screenplay-guide-icon-btn' : btnSm}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? 'Hide format guide' : 'Format guide'}
        title="Format guide"
      >
        {compact ? '?' : open ? 'Hide format guide' : 'Format guide'}
      </button>
      {inlinePanel}
      {portalPanel}
    </div>
  )
}
