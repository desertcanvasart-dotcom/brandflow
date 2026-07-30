import { ROLE_HIERARCHY } from '@/lib/constants'
import type { UserRole } from '@/types/enums'
import type { WalkthroughSection } from './types'
import { ORIENTATION_SECTIONS } from './sections/orientation'
import { PLANNING_SECTIONS } from './sections/planning'
import { DELIVERY_SECTIONS } from './sections/delivery'
import { INTELLIGENCE_SECTIONS } from './sections/intelligence'
import { OPERATIONS_SECTIONS } from './sections/operations'

export type { WalkthroughSection, WalkthroughMessage } from './types'

/** Reading order of the walkthrough. */
export const WALKTHROUGH_SECTIONS: WalkthroughSection[] = [
  ...ORIENTATION_SECTIONS,
  ...PLANNING_SECTIONS,
  ...DELIVERY_SECTIONS,
  ...INTELLIGENCE_SECTIONS,
  ...OPERATIONS_SECTIONS,
]

/**
 * Sections the given role can actually reach. A walkthrough that describes a
 * page the reader gets bounced out of is worse than no walkthrough.
 */
export function visibleSections(role: UserRole | null | undefined): WalkthroughSection[] {
  return WALKTHROUGH_SECTIONS.filter((section) => {
    if (!section.minRole) return true
    if (!role) return false
    return ROLE_HIERARCHY[role] >= ROLE_HIERARCHY[section.minRole]
  })
}

/**
 * The section describing the page at `pathname`, or null if none does.
 *
 * Matches on prefix so detail routes resolve to their list section —
 * /projects/<id>/room is still the Projects section. The longest match
 * wins, which keeps /task-library from being claimed by a shorter href.
 */
export function sectionForRoute(
  pathname: string,
  sections: WalkthroughSection[],
): WalkthroughSection | null {
  let best: WalkthroughSection | null = null

  for (const section of sections) {
    if (section.overview) continue
    const matches =
      pathname === section.href || pathname.startsWith(`${section.href}/`)
    if (matches && (!best || section.href.length > best.href.length)) {
      best = section
    }
  }

  return best
}
