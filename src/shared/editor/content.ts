const HTML_TAG = /<[a-z][\s\S]*>/i

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/** Convert stored plain text or HTML into editor HTML. */
export function toEditorHtml(content: string): string {
  if (!content) return ''
  if (HTML_TAG.test(content)) return content
  return content
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br>')}</p>`)
    .join('')
}

/** Normalize empty editor output back to an empty string. */
export function normalizeEditorHtml(html: string): string {
  const trimmed = html.trim()
  if (!trimmed || trimmed === '<br>' || trimmed === '<p><br></p>' || trimmed === '<p></p>') {
    return ''
  }
  return html
}

export function isHtmlContent(content: string): boolean {
  return HTML_TAG.test(content)
}

/** Strip HTML tags to plain text for prompts and previews. */
export function htmlToPlainText(html: string): string {
  if (!html) return ''
  if (!HTML_TAG.test(html)) return html.trim()
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
