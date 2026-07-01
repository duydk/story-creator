import { useRef, useState } from 'react'
import type { ProjectFormat } from '@shared/types'
import { formatLabel, PROJECT_FORMAT_OPTIONS } from '@shared/project-formats'

interface FormatSwitcherProps {
  current: ProjectFormat
  allowedFormats: ProjectFormat[]
  onChange: (format: ProjectFormat) => void
}

export default function FormatSwitcher({
  current,
  allowedFormats,
  onChange
}: FormatSwitcherProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="cursor-pointer rounded-full border border-border bg-transparent px-2 py-0.5 text-[11px] capitalize text-muted"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title="Change project type"
      >
        {formatLabel(current)} ▾
      </button>
      {open && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 border-none bg-transparent"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          />
          <ul
            className="absolute top-[calc(100%+4px)] right-0 z-50 m-0 min-w-40 list-none rounded-lg border border-border bg-elevated p-1 shadow-lg"
            role="listbox"
          >
            {PROJECT_FORMAT_OPTIONS.map((option) => {
              const locked = !allowedFormats.includes(option.format)
              const active = option.format === current
              return (
                <li key={option.format}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    disabled={locked || active}
                    className={`flex w-full items-center justify-between rounded-md border-none px-2.5 py-2 text-left text-[13px] ${
                      active
                        ? 'font-semibold text-accent'
                        : 'bg-transparent text-text enabled:hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50'
                    }`}
                    onClick={() => {
                      onChange(option.format)
                      setOpen(false)
                    }}
                  >
                    <span>{option.label}</span>
                    {locked && <small className="text-[10px] text-muted">Full edition</small>}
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
