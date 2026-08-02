'use client'

import { useEffect, useState } from 'react'
import { AlertTriangle, ShieldCheck, Loader2 } from 'lucide-react'
import type { VerifiedSpecific } from '@/lib/ai/draft-verifier'

/**
 * Runs the deterministic fact-invention check on a finished draft and shows
 * the result under the standing unverified-specifics notice. Specifics that
 * can't be traced to a knowledge-base document the draft was allowed to read
 * are listed individually so the operator knows exactly what to fact-check.
 */
export function DraftVerification({
  text,
  brandId,
  active,
}: {
  text: string
  brandId?: string
  /** Pass false while streaming; the check runs once when this turns true. */
  active: boolean
}) {
  const [state, setState] = useState<
    | { status: 'idle' }
    | { status: 'checking' }
    | { status: 'done'; findings: VerifiedSpecific[]; unverifiedCount: number }
    | { status: 'error' }
  >({ status: 'idle' })

  useEffect(() => {
    if (!active || !text.trim()) {
      setState({ status: 'idle' })
      return
    }
    let cancelled = false
    setState({ status: 'checking' })
    fetch('/api/ai/verify-draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, brandId }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data) => {
        if (!cancelled)
          setState({ status: 'done', findings: data.findings ?? [], unverifiedCount: data.unverifiedCount ?? 0 })
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [active, text, brandId])

  if (state.status === 'idle') return null

  if (state.status === 'checking') {
    return (
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Checking draft for unverified specifics…
      </p>
    )
  }

  if (state.status === 'error') {
    return (
      <p className="flex items-start gap-1.5 text-xs text-amber-600 dark:text-amber-500">
        <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
        Specifics check failed — fact-check this draft manually before publication.
      </p>
    )
  }

  const unverified = state.findings.filter((f) => !f.verified)

  if (state.findings.length === 0) {
    return (
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
        No checkable specifics (prices, dates, counts) detected in this draft.
      </p>
    )
  }

  if (unverified.length === 0) {
    return (
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
        All {state.findings.length} detected specific{state.findings.length === 1 ? '' : 's'} trace to
        knowledge-base documents.
      </p>
    )
  }

  return (
    <div className="rounded-md border border-amber-300 bg-amber-50 p-2.5 text-xs dark:border-amber-700 dark:bg-amber-950">
      <p className="flex items-start gap-1.5 font-medium text-amber-700 dark:text-amber-400">
        <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
        {unverified.length} specific{unverified.length === 1 ? '' : 's'} in this draft{' '}
        {unverified.length === 1 ? 'is' : 'are'} not backed by any knowledge-base document — verify or
        replace before publication:
      </p>
      <ul className="mt-1.5 ml-5 list-disc space-y-0.5 text-amber-700 dark:text-amber-400">
        {unverified.map((f, i) => (
          <li key={i}>
            &ldquo;{f.match}&rdquo; <span className="opacity-70">({f.category})</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
