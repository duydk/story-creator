const overlay = 'modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6'
const panel = 'w-full max-w-md rounded-xl border border-border bg-elevated p-6 shadow-xl'
const btn =
  'rounded-lg border border-border bg-hover px-3 py-1.5 text-[13px] text-text hover:border-accent'
const btnPrimary =
  'rounded-lg border border-accent bg-accent px-3 py-1.5 text-[13px] font-semibold text-on-accent'

interface AiUpgradeDialogProps {
  open: boolean
  onClose: () => void
  onUpgrade: () => void
}

export default function AiUpgradeDialog({ open, onClose, onUpgrade }: AiUpgradeDialogProps) {
  if (!open) return null

  return (
    <div className={overlay} onMouseDown={onClose}>
      <div className={panel} onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <h2 className="text-base font-semibold text-text">Local AI editing</h2>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">
          Local AI runs entirely on your machine with models you provide. It is included in the Full
          edition — download a GGUF model, point to its path, and rewrite prose with story-bible
          context.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={btn} onClick={onClose}>
            Not now
          </button>
          <button
            type="button"
            className={btnPrimary}
            onClick={() => {
              onUpgrade()
              onClose()
            }}
          >
            Upgrade to Full
          </button>
        </div>
      </div>
    </div>
  )
}
