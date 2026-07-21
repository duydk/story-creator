import { describe, expect, it } from 'vitest'
import {
  formatBondSummary,
  isBiologicalRelationRole,
  normalizeBondRelationRoles,
  normalizeMutableRelationRoles,
  relationRolesHint
} from './relation-roles'

describe('bond relation roles', () => {
  it('normalizes and deduplicates roles', () => {
    expect(normalizeBondRelationRoles(['friend', 'friend', 'invalid' as 'friend'])).toEqual(['friend'])
  })

  it('formats role hints for context notes', () => {
    expect(relationRolesHint(['spouse', 'friend'])).toBe('spouse, friend')
  })

  it('summarizes roles and feelings for display', () => {
    expect(
      formatBondSummary({
        relationRoles: ['lover'],
        initialAttributes: ['love', 'trust']
      })
    ).toBe('Lover · love, trust')
  })

  it('identifies biological roles', () => {
    expect(isBiologicalRelationRole('parent')).toBe(true)
    expect(isBiologicalRelationRole('friend')).toBe(false)
  })

  it('filters mutable roles for transitions', () => {
    expect(normalizeMutableRelationRoles(['parent', 'lover', 'parent'])).toEqual(['lover'])
  })
})
