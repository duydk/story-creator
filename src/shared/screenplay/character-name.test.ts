import { describe, expect, it } from 'vitest'
import type { Character } from '../types'
import {
  computeCharacterDisplayName,
  formatRealName,
  normalizeCharacter,
  splitNameToRealName
} from './character-name'

describe('character-name', () => {
  it('formats real names', () => {
    expect(formatRealName({ first: 'Vito', last: 'Corleone' })).toBe('Vito Corleone')
    expect(formatRealName({ first: 'Michael', last: '' })).toBe('Michael')
  })

  it('uses preferred alias as display name', () => {
    expect(
      computeCharacterDisplayName(
        { first: 'Vito', last: 'Corleone' },
        ['DON CORLEONE', 'VITO'],
        'DON CORLEONE'
      )
    ).toBe('Don Corleone')
  })

  it('falls back to real name when no alias is selected', () => {
    expect(
      computeCharacterDisplayName({ first: 'Vito', last: 'Corleone' }, ['DON CORLEONE'], null)
    ).toBe('Vito Corleone')
  })

  it('migrates legacy characters with only name', () => {
    const legacy: Character = {
      id: 'vito',
      type: 'character',
      name: 'Vito Corleone',
      realName: { first: '', last: '' },
      lifecycle: { storyEntrance: { kind: 'relative', day: 0 } },
      background: { tags: [], aliases: ['DON CORLEONE'], preferredAlias: 'DON CORLEONE' }
    }

    const normalized = normalizeCharacter(legacy)
    expect(normalized.realName).toEqual({ first: 'Vito', last: 'Corleone' })
    expect(normalized.name).toBe('Don Corleone')
  })

  it('resolves legal name from legacy name column when it is not the alias display name', () => {
    const character = normalizeCharacter({
      id: 'vito',
      type: 'character',
      name: 'Vito Corleone',
      realName: { first: '', last: '' },
      lifecycle: { storyEntrance: { kind: 'relative', day: 0 } },
      background: { tags: [], aliases: ['DON CORLEONE'], preferredAlias: 'DON CORLEONE' }
    } as Character)

    expect(character.realName).toEqual({ first: 'Vito', last: 'Corleone' })
    expect(character.name).toBe('Don Corleone')
  })

  it('does not split alias display names into legal first and last names', () => {
    const character = normalizeCharacter({
      id: 'vito',
      type: 'character',
      name: 'Don Corleone',
      realName: { first: '', last: '' },
      lifecycle: { storyEntrance: { kind: 'relative', day: 0 } },
      background: { tags: [], aliases: ['DON CORLEONE'], preferredAlias: 'DON CORLEONE' }
    } as Character)

    expect(character.realName).toEqual({ first: '', last: '' })
    expect(character.name).toBe('Don Corleone')
  })

  it('keeps edited legal names separate from alias display names', () => {
    const saved = normalizeCharacter({
      id: 'vito',
      type: 'character',
      name: 'Don Corleone',
      realName: { first: 'Vitto', last: 'Corleone' },
      lifecycle: { storyEntrance: { kind: 'relative', day: 0 } },
      background: { tags: [], aliases: ['DON CORLEONE'], preferredAlias: 'DON CORLEONE' }
    } as Character)

    const reloaded = normalizeCharacter({
      id: saved.id,
      type: 'character',
      name: saved.name,
      realName: saved.realName,
      lifecycle: saved.lifecycle,
      background: saved.background
    })

    expect(reloaded.realName).toEqual({ first: 'Vitto', last: 'Corleone' })
    expect(reloaded.name).toBe('Don Corleone')
  })

  it('normalizes character gender', () => {
    const character = normalizeCharacter({
      id: 'alice',
      type: 'character',
      name: 'Alice',
      realName: { first: 'Alice', last: '' },
      gender: 'female',
      lifecycle: { storyEntrance: { kind: 'relative', day: 0 } },
      background: { tags: [] }
    })

    expect(character.gender).toBe('female')

    const invalid = normalizeCharacter({
      ...character,
      gender: 'invalid' as Character['gender']
    })
    expect(invalid.gender).toBeUndefined()
  })
})
