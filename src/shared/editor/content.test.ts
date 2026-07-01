import { describe, expect, it } from 'vitest'
import { isHtmlContent, normalizeEditorHtml, toEditorHtml } from './content'

describe('editor content', () => {
  it('wraps plain text in paragraphs', () => {
    expect(toEditorHtml('Hello world')).toBe('<p>Hello world</p>')
  })

  it('preserves existing HTML', () => {
    expect(toEditorHtml('<p><strong>Bold</strong></p>')).toBe('<p><strong>Bold</strong></p>')
  })

  it('normalizes empty editor output', () => {
    expect(normalizeEditorHtml('<p><br></p>')).toBe('')
  })

  it('detects HTML content', () => {
    expect(isHtmlContent('<p>x</p>')).toBe(true)
    expect(isHtmlContent('plain')).toBe(false)
  })
})
