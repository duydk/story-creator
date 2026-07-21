interface ProjectLoadingOverlayProps {
  message: string
}

export default function ProjectLoadingOverlay({ message }: ProjectLoadingOverlayProps) {
  return (
    <div
      className="modal-overlay fixed inset-0 z-200 flex items-center justify-center"
      style={{ background: 'var(--modal-overlay)' }}
      aria-busy="true"
      aria-live="polite"
      role="status"
    >
      <div className="flex flex-col items-center gap-4 rounded-app border border-border bg-elevated px-8 py-6 shadow-lg">
        <div
          className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-accent"
          aria-hidden
        />
        <p className="m-0 text-[13px] font-medium text-text">{message}</p>
      </div>
    </div>
  )
}
