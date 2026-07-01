interface UndoRedoButtonsProps {
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
}

const toolbarBtn =
  'min-h-8 min-w-8 rounded-md border border-transparent px-2 text-[13px] font-semibold text-muted enabled:hover:border-border enabled:hover:bg-hover enabled:hover:text-text disabled:cursor-not-allowed disabled:opacity-40'

export default function UndoRedoButtons({
  canUndo,
  canRedo,
  onUndo,
  onRedo
}: UndoRedoButtonsProps) {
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
