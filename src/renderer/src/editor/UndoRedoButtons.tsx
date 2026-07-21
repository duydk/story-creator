interface UndoRedoButtonsProps {
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  iconOnly?: boolean
}

const toolbarBtn =
  'min-h-8 min-w-8 rounded-md border border-transparent px-2 text-[13px] font-semibold text-muted enabled:hover:border-border enabled:hover:bg-hover enabled:hover:text-text disabled:cursor-not-allowed disabled:opacity-40'

const iconBtn =
  'inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-hover p-0 text-[15px] leading-none text-text enabled:hover:border-accent disabled:cursor-not-allowed disabled:opacity-40'

export default function UndoRedoButtons({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  iconOnly = false
}: UndoRedoButtonsProps) {
  if (iconOnly) {
    return (
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          className={iconBtn}
          title="Undo (⌘Z)"
          aria-label="Undo"
          disabled={!canUndo}
          onClick={onUndo}
        >
          ↩
        </button>
        <button
          type="button"
          className={iconBtn}
          title="Redo (⌘⇧Z)"
          aria-label="Redo"
          disabled={!canRedo}
          onClick={onRedo}
        >
          ↪
        </button>
      </div>
    )
  }

  return (
    <div className="flex shrink-0 gap-1">
      <button
        type="button"
        className={toolbarBtn}
        title="Undo (⌘Z)"
        disabled={!canUndo}
        onClick={onUndo}
      >
        Undo
      </button>
      <button
        type="button"
        className={toolbarBtn}
        title="Redo (⌘⇧Z)"
        disabled={!canRedo}
        onClick={onRedo}
      >
        Redo
      </button>
    </div>
  )
}
