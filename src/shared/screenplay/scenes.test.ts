import { describe, expect, it } from 'vitest'
import { createScreenplayLine, serializeScreenplayContent } from './serialize'
import { defaultSampleScreenplay } from './sample-screenplay'
import {
  charactersByScreenplayScene,
  charactersInScreenplayScene,
  findMentionedCharacterNames,
  findCharacterByCue,
  insertScreenplayScene,
  mergeScreenplayContents,
  normalizeCharacterCueName,
  removeScreenplayScene,
  sceneNameFromSlugline,
  screenplayScenes,
  legacyTutorialScreenplay
} from './scenes'

describe('screenplay scenes', () => {
  it('lists scenes from scene headings', () => {
    const content = serializeScreenplayContent({
      v: 1,
      lines: [
        createScreenplayLine('scene_heading', 'INT. COFFEE SHOP - DAY'),
        createScreenplayLine('action', 'Quiet morning.'),
        createScreenplayLine('scene_heading', 'EXT. STREET - NIGHT')
      ]
    })
    const scenes = screenplayScenes(content)
    expect(scenes).toHaveLength(2)
    expect(scenes[0]).toMatchObject({ sceneNumber: 1, name: 'Coffee Shop' })
    expect(scenes[1]).toMatchObject({ sceneNumber: 2, name: 'Street' })
  })

  it('merges multiple screenplay documents', () => {
    const a = serializeScreenplayContent({
      v: 1,
      lines: [
        createScreenplayLine('fade_in', 'FADE IN:'),
        createScreenplayLine('scene_heading', 'INT. A - DAY')
      ]
    })
    const b = serializeScreenplayContent({
      v: 1,
      lines: [
        createScreenplayLine('fade_in', 'FADE IN:'),
        createScreenplayLine('scene_heading', 'INT. B - NIGHT')
      ]
    })
    const merged = screenplayScenes(mergeScreenplayContents([a, b]))
    expect(merged).toHaveLength(2)
    expect(merged.map((s) => s.name)).toEqual(['A', 'B'])
  })

  it('formats sluglines and tutorial script', () => {
    expect(sceneNameFromSlugline('INT. COFFEE SHOP - DAY')).toBe('Coffee Shop')
    expect(sceneNameFromSlugline("INT. DON CORLEONE'S HOME OFFICE - DAY")).toBe(
      "Don Corleone's Home Office"
    )
    expect(sceneNameFromSlugline("CONNIE'S WEDDING RECEPTION - DAY")).toBe(
      "Connie's Wedding Reception"
    )
    expect(screenplayScenes(defaultSampleScreenplay()).length).toBeGreaterThan(10)
    expect(screenplayScenes(legacyTutorialScreenplay())).toHaveLength(3)
  })

  it('inserts a scene after the selected scene', () => {
    const content = serializeScreenplayContent({
      v: 1,
      lines: [
        createScreenplayLine('scene_heading', 'INT. A - DAY'),
        createScreenplayLine('action', 'One'),
        createScreenplayLine('scene_heading', 'INT. B - NIGHT'),
        createScreenplayLine('action', 'Two')
      ]
    })
    const first = screenplayScenes(content)[0]!
    const result = insertScreenplayScene(content, first.lineId)
    const scenes = screenplayScenes(result.content)
    expect(scenes).toHaveLength(3)
    expect(scenes[1]!.lineId).toBe(result.newSceneLineId)
    expect(scenes.map((s) => s.name)).toEqual(['A', 'Location', 'B'])
  })

  it('removes a scene and keeps at least one', () => {
    const content = serializeScreenplayContent({
      v: 1,
      lines: [
        createScreenplayLine('scene_heading', 'INT. A - DAY'),
        createScreenplayLine('action', 'One'),
        createScreenplayLine('scene_heading', 'INT. B - NIGHT'),
        createScreenplayLine('action', 'Two')
      ]
    })
    const second = screenplayScenes(content)[1]!
    const next = removeScreenplayScene(content, second.lineId)
    expect(next).not.toBeNull()
    expect(screenplayScenes(next!)).toHaveLength(1)
    expect(removeScreenplayScene(next!, screenplayScenes(next!)[0]!.lineId)).toBeNull()
  })

  it('strips extensions from character cue names', () => {
    expect(normalizeCharacterCueName("BOB (CONT'D)")).toBe('BOB')
    expect(normalizeCharacterCueName('ALICE (V.O.)')).toBe('ALICE')
  })

  it('finds bible characters from screenplay cues', () => {
    const cast = [
      { name: 'Michael', realName: { first: 'Michael', last: '' }, background: {} },
      {
        name: 'Don Corleone',
        realName: { first: 'Vito', last: 'Corleone' },
        background: { aliases: ['DON CORLEONE', 'VITO'], preferredAlias: 'DON CORLEONE' }
      },
      { name: 'Tom Hagen', realName: { first: 'Tom', last: 'Hagen' }, background: {} }
    ]
    expect(findCharacterByCue('MICHAEL', cast)?.name).toBe('Michael')
    expect(findCharacterByCue('VITO', cast)?.name).toBe('Don Corleone')
    expect(findCharacterByCue('VITO CORLEONE', cast)?.name).toBe('Don Corleone')
    expect(findCharacterByCue('DON CORLEONE', cast)?.name).toBe('Don Corleone')
    expect(findCharacterByCue("SONNY (CONT'D)", cast)).toBeNull()
  })

  it('lists speaking characters per scene from character cues', () => {
    const content = legacyTutorialScreenplay()
    const scenes = screenplayScenes(content)
    const byScene = charactersByScreenplayScene(content)

    expect(charactersInScreenplayScene(content, scenes[0]!.lineId)).toEqual(['Alice', 'Bob'])
    expect(charactersInScreenplayScene(content, scenes[1]!.lineId)).toEqual(['Alice'])
    expect(charactersInScreenplayScene(content, scenes[2]!.lineId)).toEqual(['Alice', 'Bob'])
    expect(byScene.get(scenes[0]!.lineId)).toEqual(['Alice', 'Bob'])

    expect(charactersInScreenplayScene(content, scenes[1]!.lineId, [
      { name: 'Alice', realName: { first: 'Alice', last: '' }, background: {} },
      { name: 'Bob', realName: { first: 'Bob', last: '' }, background: {} },
      { name: 'Carol', realName: { first: 'Carol', last: '' }, background: {} }
    ])).toEqual([
      'Alice',
      'Bob',
      'Carol'
    ])
  })

  it('matches bible names with word boundaries', () => {
    expect(findMentionedCharacterNames('Bob pulls Carol close.', ['Alice', 'Bob', 'Carol'])).toEqual([
      'Bob',
      'Carol'
    ])
    expect(findMentionedCharacterNames('Bobby arrives.', ['Bob'])).toEqual([])
  })
})
