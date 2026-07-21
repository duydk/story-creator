import type { BondRelationCategory, BondRelationRole, RelationAttribute } from '../types'

export interface BondRelationGroup {
  category: BondRelationCategory
  label: string
  description: string
  roles: BondRelationRole[]
}

export const BOND_RELATION_GROUPS: BondRelationGroup[] = [
  {
    category: 'biological',
    label: 'Biological',
    description: 'Family by blood or birth — fixed for the story.',
    roles: [
      'parent',
      'child',
      'sibling',
      'half_sibling',
      'twin',
      'cousin',
      'grandparent',
      'grandchild',
      'aunt_uncle',
      'niece_nephew'
    ]
  },
  {
    category: 'legal',
    label: 'Legal',
    description: 'Recognized by law or formal obligation — can change over time.',
    roles: [
      'spouse',
      'ex_spouse',
      'engaged',
      'parent_in_law',
      'child_in_law',
      'sibling_in_law',
      'guardian',
      'ward'
    ]
  },
  {
    category: 'social',
    label: 'Social',
    description: 'Chosen or informal ties — can change over time.',
    roles: [
      'friend',
      'best_friend',
      'lover',
      'ex_lover',
      'enemy',
      'rival',
      'mentor',
      'mentee',
      'colleague',
      'acquaintance',
      'neighbor'
    ]
  }
]

export const BIOLOGICAL_RELATION_ROLES: BondRelationRole[] =
  BOND_RELATION_GROUPS.find((group) => group.category === 'biological')?.roles ?? []

const BIOLOGICAL_ROLE_SET = new Set<BondRelationRole>(BIOLOGICAL_RELATION_ROLES)

export const MUTABLE_RELATION_ROLES: BondRelationRole[] = BOND_RELATION_GROUPS.filter(
  (group) => group.category !== 'biological'
).flatMap((group) => group.roles)

const MUTABLE_ROLE_SET = new Set<BondRelationRole>(MUTABLE_RELATION_ROLES)

export function isBiologicalRelationRole(role: BondRelationRole): boolean {
  return BIOLOGICAL_ROLE_SET.has(role)
}

export function normalizeMutableRelationRoles(
  roles: BondRelationRole[] | null | undefined
): BondRelationRole[] {
  return normalizeBondRelationRoles(roles).filter((role) => MUTABLE_ROLE_SET.has(role))
}

export const BOND_RELATION_ROLE_LABELS: Record<BondRelationRole, string> = {
  parent: 'Parent',
  child: 'Child',
  sibling: 'Sibling',
  half_sibling: 'Half-sibling',
  twin: 'Twin',
  cousin: 'Cousin',
  grandparent: 'Grandparent',
  grandchild: 'Grandchild',
  aunt_uncle: 'Aunt / uncle',
  niece_nephew: 'Niece / nephew',
  spouse: 'Spouse',
  ex_spouse: 'Ex-spouse',
  engaged: 'Engaged',
  parent_in_law: 'Parent-in-law',
  child_in_law: 'Child-in-law',
  sibling_in_law: 'Sibling-in-law',
  guardian: 'Guardian',
  ward: 'Ward',
  friend: 'Friend',
  best_friend: 'Best friend',
  lover: 'Lover',
  ex_lover: 'Ex-lover',
  enemy: 'Enemy',
  rival: 'Rival',
  mentor: 'Mentor',
  mentee: 'Mentee',
  colleague: 'Colleague',
  acquaintance: 'Acquaintance',
  neighbor: 'Neighbor'
}

const VALID_ROLES = new Set<BondRelationRole>(
  BOND_RELATION_GROUPS.flatMap((group) => group.roles)
)

export function bondRelationRoleLabel(role: BondRelationRole): string {
  return BOND_RELATION_ROLE_LABELS[role]
}

export function normalizeBondRelationRoles(
  roles: BondRelationRole[] | null | undefined
): BondRelationRole[] {
  if (!roles?.length) return []
  const seen = new Set<BondRelationRole>()
  const normalized: BondRelationRole[] = []
  for (const role of roles) {
    if (!VALID_ROLES.has(role) || seen.has(role)) continue
    seen.add(role)
    normalized.push(role)
  }
  return normalized
}

export function relationRolesHint(roles: BondRelationRole[]): string {
  return normalizeBondRelationRoles(roles)
    .map((role) => bondRelationRoleLabel(role).toLowerCase())
    .join(', ')
}

export function bondCategoryLabel(category: BondRelationCategory): string {
  return BOND_RELATION_GROUPS.find((group) => group.category === category)?.label ?? category
}

export function formatBondSummary(bond: {
  relationRoles?: BondRelationRole[]
  initialAttributes: RelationAttribute[]
}): string {
  const parts: string[] = []
  const roles = normalizeBondRelationRoles(bond.relationRoles)
  if (roles.length) {
    parts.push(roles.map((role) => bondRelationRoleLabel(role)).join(', '))
  }
  if (bond.initialAttributes.length) {
    parts.push(bond.initialAttributes.map((attr) => attr.replace(/_/g, ' ')).join(', '))
  }
  return parts.join(' · ')
}
