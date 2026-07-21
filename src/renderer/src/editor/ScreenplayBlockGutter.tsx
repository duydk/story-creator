import { useRef, useState } from 'react'
import {
  ELEMENT_ABBREV,
  ELEMENT_LABELS,
  SCREENPLAY_ELEMENTS,
  type ScreenplayElement
} from '@shared/screenplay/types'

interface ScreenplayBlockGutterProps {
  suggestedElement: ScreenplayElement
  onInsert: (element: ScreenplayElement) => void
  onDragStart: (event: React.DragEvent<HTMLButtonElement>) => void
  onDragEnd: () => void
}

export default function ScreenplayBlockGutter({
  suggestedElement,
  onInsert,
  onDragStart,
  onDragEnd
}: ScreenplayBlockGutterProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const pickElement = (element: ScreenplayElement) => {
    onInsert(element)
    setMenuOpen(false)
  }

  const suggestedLabel = ELEMENT_LABELS[suggestedElement]

  return (
    <div className="screenplay-block-gutter" ref={ref}>
      <button
        type="button"
        className="screenplay-block-gutter__btn screenplay-block-gutter__add"
        aria-label={`Insert ${suggestedLabel} above`}
        title={`Insert ${suggestedLabel}`}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => onInsert(suggestedElement)}
      >
        +
      </button>
      <button
        type="button"
        className="screenplay-block-gutter__btn screenplay-block-gutter__format"
        aria-label="Choose line type"
        title="Choose line type"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setMenuOpen((open) => !open)}
      >
        ▾
      </button>
      <button
        type="button"
        className="screenplay-block-gutter__btn screenplay-block-gutter__drag"
        aria-label="Drag to move"
        title="Drag to move"
        draggable
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      >
        <span className="screenplay-block-gutter__drag-icon" aria-hidden>
          {Array.from({ length: 6 }).map((_, index) => (
            <span key={index} className="screenplay-block-gutter__drag-dot" />
          ))}
        </span>
      </button>

      {menuOpen && (
        <>
          <button
            type="button"
            className="screenplay-block-gutter__backdrop"
            aria-label="Close insert menu"
            onClick={() => setMenuOpen(false)}
          />
          <ul className="screenplay-block-gutter__menu" role="listbox" aria-label="Insert line type">
            {SCREENPLAY_ELEMENTS.map((element) => {
              const isSuggested = element === suggestedElement
              return (
                <li key={element}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSuggested}
                    className={`screenplay-block-gutter__menu-item${
                      isSuggested ? ' screenplay-block-gutter__menu-item--suggested' : ''
                    }`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickElement(element)}
                  >
                    <span className="screenplay-block-gutter__menu-icon" aria-hidden>
                      {ELEMENT_ABBREV[element]}
                    </span>
                    <span className="screenplay-block-gutter__menu-label">
                      {ELEMENT_LABELS[element]}
                      {isSuggested ? ' (suggested)' : ''}
                    </span>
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
