import { AlertTriangle } from 'lucide-react'

/**
 * Standing notice on customer-facing draft surfaces. Drafts can state
 * specifics — prices, inclusions, dates, availability — that exist nowhere
 * in the knowledge base (see docs/tier1-variance-report.md). Until the
 * post-generation fact checker exists, Delivery Standards Gate 2 (human
 * factual verification before publish) is carried by this notice alone.
 */
export function UnverifiedSpecificsNotice() {
  return (
    <p className="flex items-start gap-1.5 text-xs text-amber-600 dark:text-amber-500">
      <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
      <span>
        Drafts may contain unverified specifics — prices, inclusions, dates,
        availability. Fact-check against approved sources before publication.
      </span>
    </p>
  )
}
