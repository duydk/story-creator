import { useRef, useState } from 'react'
import {
  ELEMENT_ABBREV,
  ELEMENT_LABELS,
  ELEMENT_SHORTCUT_KEYS,
  SCREENPLAY_ELEMENTS,
  type ScreenplayElement
} from '@shared/screenplay/types'

function formatElementShortcut(index: number): string {
  const digit = ELEMENT_SHORTCUT_KEYS[index] ?? String(index + 1)
  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/.test(navigator.platform)
  return isMac ? `⌘⌥${digit}` : `Ctrl+Alt+${digit}`
}

interface ScreenplayElementPickerProps {
  activeElement?: ScreenplayElement | null
  onPrepareAction: () => void
  onSetElement: (element: ScreenplayElement) => void
}

export default function ScreenplayElementPicker({
  activeElement = null,
  onPrepareAction,
  onSetElement
}: ScreenplayElementPickerProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const triggerAbbrev = activeElement ? ELEMENT_ABBREV[activeElement] : 'Tt'
  const triggerLabel = activeElement ? ELEMENT_LABELS[activeElement] : 'Format'

  const selectElement = (element: ScreenplayElement) => {
    onPrepareAction()
    onSetElement(element)
    setOpen(false)
  }

  return (
    <div className="screenplay-element-picker" ref={ref}>
      <button
        type="button"
        className={`screenplay-element-picker__trigger${open ? ' screenplay-element-picker__trigger--open' : ''}`}
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Screenplay element format"
        title="Change line format"
      >
        <span className="screenplay-element-picker__trigger-icon" aria-hidden>
          {triggerAbbrev}
        </span>
        <span className="screenplay-element-picker__trigger-label">{triggerLabel}</span>
        <span className="screenplay-element-picker__trigger-chevron" aria-hidden>
          ▾
        </span>
      </button>

      {open && (
        <>
          <button
            type="button"
            className="screenplay-element-picker__backdrop"
            aria-label="Close format menu"
            onClick={() => setOpen(false)}
          />
          <ul className="screenplay-element-picker__menu" role="listbox" aria-label="Screenplay elements">
            {SCREENPLAY_ELEMENTS.map((element, index) => {
              const isActive = activeElement === element
              return (
                <li key={element}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    className={`screenplay-element-picker__option${isActive ? ' screenplay-element-picker__option--active' : ''}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => selectElement(element)}
                  >
                    <span className="screenplay-element-picker__option-icon" aria-hidden>
                      {ELEMENT_ABBREV[element]}
                    </span>
                    <span
                      className={`screenplay-element-picker__option-label screenplay-element-picker__preview screenplay-element-picker__preview--${element}`}
                    >
                      {ELEMENT_LABELS[element]}
                    </span>
                    <kbd className="screenplay-element-picker__shortcut">
                      {formatElementShortcut(index)}
                    </kbd>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}
