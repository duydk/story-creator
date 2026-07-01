import { useState } from 'react'
import { SCREENPLAY_FORMAT_GUIDE } from '@shared/screenplay/types'

const btnSm =
  'rounded-lg border border-border bg-hover px-2.5 py-1 text-xs text-text hover:border-accent'

export default function ScreenplayFormatGuide({ align = 'right' }: { align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="screenplay-guide">
      <button
        type="button"
        className={btnSm}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        {open ? 'Hide format guide' : 'Format guide'}
      </button>
      {open && (
        <div
          className="screenplay-guide-panel"
          style={align === 'left' ? { left: 0, right: 'auto' } : undefined}
        >
          <h3>US Screenplay Format</h3>
          <p className="screenplay-guide-intro">
            12pt Courier · 8.5″×11″ pages · ~54 lines/page · 1.5″ left margin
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
        </div>
      )}
    </div>
  )
}
