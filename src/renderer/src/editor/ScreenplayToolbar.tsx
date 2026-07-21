import { ELEMENT_LABELS, SCREENPLAY_ELEMENTS, type ScreenplayElement, type ScreenplayPageSize } from '@shared/screenplay/types'
import ScreenplayElementPicker from './ScreenplayElementPicker'
import ScreenplayFormatGuide from './ScreenplayFormatGuide'
import UndoRedoButtons from './UndoRedoButtons'

const tagBase =
  'rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors'
const tagActive = 'border-accent bg-accent-soft text-accent'
const tagIdle =
  'border-border bg-transparent text-muted hover:border-accent/50 hover:bg-hover hover:text-text'

interface ScreenplayToolbarProps {
  variant?: 'horizontal' | 'sidebar' | 'floating' | 'topbar'
  activeElement?: ScreenplayElement | null
  pageSize?: ScreenplayPageSize
  onPrepareAction: () => void
  onSetElement: (element: ScreenplayElement) => void
  canUndo?: boolean
  canRedo?: boolean
  onUndo?: () => void
  onRedo?: () => void
  onAiEdit?: () => void
  showAiButton?: boolean
}

export default function ScreenplayToolbar({
  variant = 'horizontal',
  activeElement = null,
  pageSize = 'letter',
  onPrepareAction,
  onSetElement,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onAiEdit,
  showAiButton = false
}: ScreenplayToolbarProps) {
  const isFloating = variant === 'floating'
  const isSidebar = variant === 'sidebar'
  const isTopbar = variant === 'topbar'

  if (isTopbar) {
    return (
      <div className="screenplay-script-topbar-toolbar">
        <ScreenplayElementPicker
          activeElement={activeElement}
          onPrepareAction={onPrepareAction}
          onSetElement={onSetElement}
        />
        <ScreenplayFormatGuide align="left" pageSize={pageSize} compact />
        {onUndo && onRedo && (
          <UndoRedoButtons
            iconOnly
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={onUndo}
            onRedo={onRedo}
          />
        )}
        {showAiButton && onAiEdit ? (
          <button
            type="button"
            className={`${tagBase} border-accent/40 text-accent hover:border-accent hover:bg-accent-soft`}
            title="AI edit selection"
            onClick={onAiEdit}
          >
            AI
          </button>
        ) : null}
      </div>
    )
  }

  return (
    <div
      className={
        isFloating
          ? 'screenplay-floating-toolbar'
          : isSidebar
            ? 'space-y-2'
            : 'screenplay-toolbar space-y-2'
      }
    >
      <div
        className={
          isFloating
            ? 'screenplay-floating-toolbar__tags flex flex-col gap-1'
            : isSidebar
              ? 'flex flex-wrap gap-1.5'
              : 'flex flex-wrap items-center gap-1.5'
        }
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
              className={`${tagBase} ${isActive ? tagActive : tagIdle}${isFloating ? ' screenplay-floating-tag' : ''}`}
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
          isFloating
            ? 'screenplay-floating-toolbar__footer screenplay-guide relative border-t border-border pt-2'
            : isSidebar
              ? 'screenplay-guide relative border-t border-border pt-2'
              : 'screenplay-guide flex items-center gap-2 border-t border-border pt-2'
        }
      >
        <ScreenplayFormatGuide
          align={isFloating || isSidebar ? 'left' : 'right'}
          pageSize={pageSize}
          compact={isFloating}
        />
        {!isFloating && (
          <span className="text-[10px] leading-snug text-muted">Tab · cycle · Enter · new line</span>
        )}
      </div>
    </div>
  )
}
