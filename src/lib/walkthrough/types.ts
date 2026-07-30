import type { UserRole } from '@/types/enums'

/**
 * One message in a section's walkthrough thread. Messages are revealed one at
 * a time, so each should stand on its own and stay short enough to read in the
 * side panel without scrolling.
 */
export interface WalkthroughMessage {
  /** Short heading, sentence case, no trailing punctuation. */
  heading: string
  /** One to three plain-language sentences describing what this part does. */
  body: string
  /** Concrete things the user can actually see or click on the page. */
  points?: string[]
  /** A non-obvious way to get more out of this area. */
  tip?: string
  /**
   * The `data-walkthrough` value of the element this message is about.
   * When set, that element is outlined on the page while the message is
   * being read. Optional: a message that describes the page as a whole
   * has nothing to point at, and an unmatched target simply does not
   * highlight (it warns in development).
   */
  target?: string
}

export interface WalkthroughSection {
  id: string
  title: string
  /** Route opened when the walkthrough reaches this section. */
  href: string
  /** Key into ICON_MAP in `@/lib/walkthrough/icons`. */
  icon: string
  /**
   * Set on sections that describe the product rather than a single page.
   * Route-following skips them, so landing on /dashboard resolves to the
   * Dashboard section instead of the opening overview that shares its href.
   */
  overview?: boolean
  /** One line shown in the section index. */
  summary: string
  /**
   * Minimum role needed to reach this part of the app. Sections the current
   * user outranks are skipped so the walkthrough never describes a page they
   * cannot open.
   */
  minRole?: UserRole
  messages: WalkthroughMessage[]
}
