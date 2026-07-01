import type { BackgroundTag, RelationAttribute } from '../types'

const BACKGROUND_HINTS: Partial<Record<BackgroundTag, string>> = {
  orphan: 'grew up without a stable family — attachment and trust may be complicated',
  no_parental_love: 'lacked parental love — intimacy may feel precious or frightening',
  bullied: 'history of being bullied — may fight, freeze, or overcompensate under pressure',
  sheltered: 'has been sheltered from hardship — may underestimate danger',
  naive_to_hardship: 'little experience of hardship — reactions may be naive or extreme',
  wealthy: 'wealthy background — may show entitlement or disconnect from struggle'
}

const ATTRIBUTE_HINTS: Partial<Record<RelationAttribute, string>> = {
  love: 'warmth and intimacy may color their interaction',
  love_turned_hate: 'betrayed affection — bitterness mixed with history',
  still_cares: 'conflicted — hostility but not indifference',
  regret: 'guilt may show in how they speak or act',
  hate: 'open hostility or avoidance',
  ally: 'cooperative — shared goals, helpful dialogue',
  enemy: 'hostile — conflict, opposition, blocked paths',
  neutral: 'no strong allegiance — cautious or transactional'
}

export function backgroundHintForTags(tags: BackgroundTag[]): string | undefined {
  for (const tag of tags) {
    const hint = BACKGROUND_HINTS[tag]
    if (hint) return hint
  }
  return undefined
}

export function attributeHint(attrs: RelationAttribute[]): string {
  return attrs
    .map((a) => ATTRIBUTE_HINTS[a] ?? a.replace(/_/g, ' '))
    .join('; ')
}

export function matchBackgroundToContext(
  tags: BackgroundTag[],
  bondAttrs: RelationAttribute[],
  hasWarOrDisaster: boolean
): string | undefined {
  if (tags.includes('orphan') || tags.includes('no_parental_love')) {
    if (bondAttrs.includes('love') || bondAttrs.includes('still_cares')) {
      return 'This bond may feel especially precious, overwhelming, or frightening given their background.'
    }
  }
  if ((tags.includes('sheltered') || tags.includes('naive_to_hardship')) && hasWarOrDisaster) {
    return 'They have never faced real hardship — consider denial, panic, or clumsy bravery.'
  }
  if (tags.includes('bullied') && (bondAttrs.includes('hate') || bondAttrs.includes('rivalry'))) {
    return 'Past bullying may surface as fight, freeze, or overcompensation.'
  }
  return backgroundHintForTags(tags)
}
