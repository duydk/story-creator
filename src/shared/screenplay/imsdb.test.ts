import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { isImsdbScript, parseImsdbScript } from './imsdb'
import { migratePlainToScreenplay, serializeScreenplayContent } from './serialize'
import { screenplayScenes } from './scenes'

const TOY_STORY_FIXTURE = join(
  process.cwd(),
  '../.cursor/projects/Users-duydang-Work-Stash-story-creator/uploads/Toy-Story-0.html'
)

describe('imsdb script parser', () => {
  it('detects IMSDb format', () => {
    expect(isImsdbScript('**FADE IN:** **INT. ROOM - DAY**')).toBe(true)
    expect(isImsdbScript('INT. ROOM - DAY\n\nAction.')).toBe(false)
  })

  it('parses Toy Story opening beats', () => {
    const sample = `**FADE IN:** **INT. ANDY'S BEDROOM** A row of moving boxes lie on the floor. **ANDY (AS POTATO HEAD)**             Alright everyone, this is a stick-up! **WOODY (VOICE BOX)**             Reach for the sky. **INT. STAIRWELL** Andy slides Woody downstairs.`

    const doc = parseImsdbScript(sample)
    expect(doc.lines.map((l: { element: string }) => l.element)).toEqual([
      'fade_in',
      'scene_heading',
      'action',
      'character',
      'dialogue',
      'character',
      'dialogue',
      'scene_heading',
      'action'
    ])
    expect(doc.lines[1]?.text).toBe("INT. ANDY'S BEDROOM")
    expect(doc.lines[3]?.text).toBe('ANDY (AS POTATO HEAD)')
  })

  it('imports full Toy Story fixture when available', () => {
    let raw: string
    try {
      raw = readFileSync(TOY_STORY_FIXTURE, 'utf8')
    } catch {
      return
    }

    const doc = migratePlainToScreenplay(raw)
    const content = serializeScreenplayContent(doc)
    const scenes = screenplayScenes(content)

    expect(doc.lines.length).toBeGreaterThan(500)
    expect(scenes.length).toBeGreaterThan(10)
    expect(doc.lines.some((l) => l.element === 'character' && l.text.includes('WOODY'))).toBe(true)
    expect(doc.lines[0]?.element).toBe('fade_in')
  })
})
