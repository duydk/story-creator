import { ELEMENT_LABELS, SCREENPLAY_ELEMENTS, type ScreenplayElement } from '@shared/screenplay/types'
import ScreenplayFormatGuide from './ScreenplayFormatGuide'

const tagBase =
  'rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors'
const tagActive = 'border-accent bg-accent-soft text-accent'
const tagIdle =
  'border-border bg-transparent text-muted hover:border-accent/50 hover:bg-hover hover:text-text'

interface ScreenplayToolbarProps {
  variant?: 'horizontal' | 'sidebar'
  activeElement?: ScreenplayElement | null
  onPrepareAction: () => void
  onSetElement: (element: ScreenplayElement) => void
}

export default function ScreenplayToolbar({
  variant = 'horizontal',
  activeElement = null,
  onPrepareAction,
  onSetElement
}: ScreenplayToolbarProps) {
  const isSidebar = variant === 'sidebar'

  return (
    <div className={isSidebar ? 'space-y-2' : 'screenplay-toolbar space-y-2'}>
      <div
        className={isSidebar ? 'flex flex-wrap gap-1.5' : 'flex flex-wrap items-center gap-1.5'}
        role="toolbar"
        aria-label="Screenplay element tags"
      >
        {SCREENPLAY_ELEMENTS.map((element) => {
          const isActive = activeElement === element
          return (
            <button
              key={element}
              type="button"
              role="radio"
              aria-checked={isActive}
              className={`${tagBase} ${isActive ? tagActive : tagIdle}`}
              title={`Convert line to ${ELEMENT_LABELS[element]}`}
              onMouseDown={(e) => {
                e.preventDefault()
                onPrepareAction()
              }}
              onClick={() => onSetElement(element)}
            >
              {ELEMENT_LABELS[element]}
            </button>
          )
        })}
      </div>
      <div
        className={
          isSidebar
            ? 'screenplay-guide relative border-t border-border pt-2'
            : 'screenplay-guide flex items-center gap-2 border-t border-border pt-2'
        }
      >
        <ScreenplayFormatGuide align={isSidebar ? 'left' : 'right'} />
        <span className="text-[10px] leading-snug text-muted">Tab · cycle · Enter · new line</span>
      </div>
    </div>
  )
}
