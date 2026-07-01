import { useCallback, useEffect, useRef, type KeyboardEvent } from 'react'
import { normalizeEditorHtml, toEditorHtml } from '@shared/editor/content'

interface RichTextEditorProps {
  blockId: string
  value: string
  onChange: (html: string) => void
  onBlur?: () => void
  placeholder?: string
  onUndo?: () => void
  onRedo?: () => void
  canUndo?: boolean
  canRedo?: boolean
}

type FormatCommand = {
  label: string
  title: string
  command: string
  value?: string
}

const FORMAT_COMMANDS: FormatCommand[] = [
  { label: 'B', title: 'Bold (⌘B)', command: 'bold' },
  { label: 'I', title: 'Italic (⌘I)', command: 'italic' },
  { label: 'U', title: 'Underline (⌘U)', command: 'underline' },
  { label: 'H2', title: 'Heading', command: 'formatBlock', value: 'h2' },
  { label: 'H3', title: 'Subheading', command: 'formatBlock', value: 'h3' },
  { label: '•', title: 'Bullet list', command: 'insertUnorderedList' },
  { label: '¶', title: 'Paragraph', command: 'formatBlock', value: 'p' }
]

const toolbarBtn =
  'min-h-8 min-w-8 rounded-md border border-transparent px-2 text-[13px] font-semibold text-muted hover:border-border hover:bg-hover hover:text-text'

export default function RichTextEditor({
  blockId,
  value,
  onChange,
  onBlur,
  placeholder = 'Write your scene…',
  onUndo,
  onRedo,
  canUndo,
  canRedo
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null)
  const lastEmittedRef = useRef(value)

  useEffect(() => {
    const el = editorRef.current
    if (!el) return
    const html = toEditorHtml(value)
    if (el.innerHTML !== html) {
      el.innerHTML = html
    }
    lastEmittedRef.current = value
  }, [blockId])

  useEffect(() => {
    if (value === lastEmittedRef.current) return
    const el = editorRef.current
    if (!el) return
    const html = toEditorHtml(value)
    if (el.innerHTML !== html) {
      el.innerHTML = html
    }
    lastEmittedRef.current = value
  }, [value])

  const syncContent = useCallback(() => {
    const el = editorRef.current
    if (!el) return
    const normalized = normalizeEditorHtml(el.innerHTML)
    lastEmittedRef.current = normalized
    onChange(normalized)
  }, [onChange])

  const runCommand = (command: string, commandValue?: string) => {
    const el = editorRef.current
    if (!el) return
    el.focus()
    document.execCommand(command, false, commandValue)
    syncContent()
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const mod = e.metaKey || e.ctrlKey
    if (mod && e.key === 'z' && !e.shiftKey) {
      if (canUndo && onUndo) {
        e.preventDefault()
        onUndo()
        return
      }
    }
    if (mod && (((e.key === 'z' || e.key === 'Z') && e.shiftKey) || e.key === 'y')) {
      if (canRedo && onRedo) {
        e.preventDefault()
        onRedo()
        return
      }
    }
    if (!mod) return
    if (e.key === 'b') {
      e.preventDefault()
      runCommand('bold')
    } else if (e.key === 'i') {
      e.preventDefault()
      runCommand('italic')
    } else if (e.key === 'u') {
      e.preventDefault()
      runCommand('underline')
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        className="flex flex-wrap items-center gap-1 border-b border-border bg-elevated px-3 py-2"
        role="toolbar"
        aria-label="Text formatting"
      >
        {FORMAT_COMMANDS.map((item) => (
          <button
            key={`${item.command}-${item.value ?? item.label}`}
            type="button"
            className={toolbarBtn}
            title={item.title}
            aria-label={item.title}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand(item.command, item.value)}
          >
            {item.label}
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-border" />
        <button
          type="button"
          className={toolbarBtn}
          title="Clear formatting"
          aria-label="Clear formatting"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runCommand('removeFormat')}
        >
          ✕
        </button>
      </div>

      <div
        ref={editorRef}
        className="rich-editor min-h-0 flex-1 overflow-auto bg-bg p-5 text-[15px] leading-relaxed text-text outline-none"
        contentEditable
        role="textbox"
        aria-multiline="true"
        data-placeholder={placeholder}
        suppressContentEditableWarning
        onInput={syncContent}
        onBlur={() => {
          syncContent()
          onBlur?.()
        }}
        onKeyDown={handleKeyDown}
      />
    </div>
  )
}
