import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import {
  getSendingDomain,
  verifySendingDomain,
  formatFromAddress,
} from '@/lib/email/domains'
import { sendEmail } from '@/lib/email/send'
import type { Database, Json } from '@/types/database'

type DomainRow = Database['public']['Tables']['organization_sending_domains']['Row']

/**
 * Re-checks every tenant sending domain once a day.
 *
 * Verified rows are re-checked too, not only pending ones. A tenant can
 * delete or edit the DNS records after verifying — deliberately or while
 * tidying up their zone — and the first symptom would otherwise be Resend
 * refusing their mail. Catching it here turns a silent outage into a
 * fallback to the platform address plus an email that says so.
 *
 * See docs/SPEC-tenant-sending-domains.md §5, §9.
 */

/**
 * The account's API rate limit is 10 req/s and each row costs up to two
 * calls, so rows are paced rather than fanned out. Deliberately well under
 * the ceiling: this job has all day, and sharing the limit with live sending
 * matters more than finishing quickly.
 */
const PACE_MS = 400

/** Bounds one run, so a large account cannot run past the request timeout. */
const MAX_PER_RUN = 200

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Tells the org's admins their domain stopped verifying.
 *
 * Sent from the platform address on purpose: the tenant's own domain is
 * precisely what has just failed, so it is the one address that must not be
 * used to deliver this news.
 */
async function notifyAdmins(row: DomainRow): Promise<void> {
  const { data: admins } = await supabaseAdmin
    .from('organization_members')
    .select('user_id')
    .eq('organization_id', row.organization_id)
    .eq('role', 'admin')
    .eq('is_active', true)

  if (!admins?.length) return

  const from = formatFromAddress({
    localPart: row.from_local_part,
    domain: row.domain,
    displayName: row.from_display_name,
  })

  for (const admin of admins) {
    const { data } = await supabaseAdmin.auth.admin.getUserById(admin.user_id)
    const email = data?.user?.email
    if (!email) continue

    await sendEmail({
      to: email,
      subject: `Action needed: ${row.domain} is no longer verified`,
      html: `
        <h2>Your sending domain stopped verifying</h2>
        <p>We re-checked <strong>${row.domain}</strong> today and its DNS records
        no longer pass verification. This usually means a record was changed or
        removed at your DNS provider.</p>
        <p><strong>Your email is still being delivered.</strong> Until the domain
        verifies again, messages send from Agency Beats instead of
        <code>${from}</code>. Nothing is queued or lost.</p>
        <p>To fix it, open Settings → Sending Domain, re-add the records shown
        there, and choose "Check now".</p>
      `,
    })
  }
}

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    // Least-recently-checked first, so a run that hits MAX_PER_RUN still
    // makes progress across the whole set rather than re-checking the same
    // rows every day.
    const { data: rows } = await supabaseAdmin
      .from('organization_sending_domains')
      .select('*')
      .order('last_checked_at', { ascending: true, nullsFirst: true })
      .limit(MAX_PER_RUN)
      .returns<DomainRow[]>()

    if (!rows?.length) {
      return NextResponse.json({ checked: 0, message: 'No sending domains configured' })
    }

    let checked = 0
    let verified = 0
    let broke = 0
    let errors = 0

    for (const row of rows) {
      try {
        // Read first, nudge second. `POST /verify` restarts verification, so
        // a domain that is already verified reports `pending` immediately
        // afterwards. Verifying before reading meant a row could never be
        // promoted to verified: every sweep reset the state it was reading.
        const current = await getSendingDomain(row.resend_domain_id)
        checked++

        if (!current.ok) {
          // A provider error is not evidence the domain is bad. Leave the
          // stored status alone rather than flipping a working tenant to
          // failed because Resend had a bad minute.
          errors++
          await sleep(PACE_MS)
          continue
        }

        const status = current.status ?? row.status
        const wasVerified = row.status === 'verified'
        const isVerified = status === 'verified'
        const now = new Date().toISOString()

        await supabaseAdmin
          .from('organization_sending_domains')
          .update({
            status,
            dns_records: current.records as unknown as Json,
            last_checked_at: now,
            verified_at: isVerified ? (row.verified_at ?? now) : null,
          })
          .eq('id', row.id)

        if (isVerified) verified++

        // Only the transition is worth an email. A domain that has been
        // failing for a week should not generate a daily reminder.
        if (wasVerified && !isVerified) {
          broke++
          await notifyAdmins(row)
        }

        // Ask Resend to re-read DNS for anything not passing, so the next
        // sweep has a fresh answer. Deliberately after the read and the
        // write above: this resets the provider's status to pending, and
        // must never be what this run reports.
        if (!isVerified) {
          await sleep(PACE_MS)
          await verifySendingDomain(row.resend_domain_id)
        }
      } catch (error) {
        errors++
        console.error(`[verify-domains] ${row.domain} failed:`, error)
      }

      await sleep(PACE_MS)
    }

    return NextResponse.json({ checked, verified, broke, errors })
  } catch (error) {
    console.error('[verify-domains] Run failed:', error)
    return NextResponse.json({ error: 'Verification sweep failed' }, { status: 500 })
  }
}
