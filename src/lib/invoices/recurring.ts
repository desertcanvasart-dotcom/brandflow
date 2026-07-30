import { supabaseAdmin } from '@/lib/supabase/admin'
import { deliverInvoiceById } from '@/lib/invoices/deliver'
import type { Database } from '@/types/database'

type ScheduleRow = Database['public']['Tables']['invoice_schedules']['Row']
type ScheduleLineRow = Database['public']['Tables']['invoice_schedule_line_items']['Row']

export type Cadence = 'monthly' | 'quarterly' | 'yearly'

const MONTHS_PER_CADENCE: Record<Cadence, number> = {
  monthly: 1,
  quarterly: 3,
  yearly: 12,
}

/** YYYY-MM-DD in UTC — invoices are dated, not timestamped. */
function toDateString(d: Date): string {
  return d.toISOString().slice(0, 10)
}

/**
 * Advance a date by one period, re-anchoring to `anchorDay` rather than
 * adding to the previous day-of-month. Adding months naively drifts
 * (Jan 31 -> Feb 28 -> Mar 28); anchoring does not. anchorDay is capped
 * at 28 by the schema so the day always exists.
 */
export function advance(from: string, cadence: Cadence, anchorDay: number): string {
  const d = new Date(`${from}T00:00:00Z`)
  const next = new Date(
    Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth() + MONTHS_PER_CADENCE[cadence],
      anchorDay,
    ),
  )
  return toDateString(next)
}

/** The service period an invoice issued on `issueDate` covers. */
export function periodFor(issueDate: string, cadence: Cadence, anchorDay: number) {
  const end = new Date(`${advance(issueDate, cadence, anchorDay)}T00:00:00Z`)
  end.setUTCDate(end.getUTCDate() - 1)
  return { periodStart: issueDate, periodEnd: toDateString(end) }
}

export interface GenerationResult {
  generated: {
    scheduleId: string
    invoiceId: string
    reference: string
    /**
     * Present only for auto-send schedules. null means the client was
     * emailed; a string is why they were not, so a silent non-delivery
     * cannot look like a successful billing run.
     */
    deliveryError?: string | null
  }[]
  skipped: { scheduleId: string; reason: string }[]
}

/**
 * Issue invoices for every schedule that has come due.
 *
 * Uses the service-role client because it runs both from a cron (no
 * session at all) and from a manager's request. Callers are responsible
 * for deciding WHICH schedules to pass in — the cron passes every due
 * schedule across all orgs, the tRPC route passes only the caller's own.
 * That keeps the org boundary a decision of the caller rather than
 * something this function has to guess at.
 *
 * Safe to run twice: the partial unique index on
 * (schedule_id, period_start) rejects a duplicate period, and that
 * rejection is treated as "already billed", not an error.
 */
export async function generateDueInvoices(
  schedules: (ScheduleRow & { invoice_schedule_line_items: ScheduleLineRow[] })[],
  today = toDateString(new Date()),
): Promise<GenerationResult> {
  const result: GenerationResult = { generated: [], skipped: [] }

  for (const schedule of schedules) {
    const cadence = schedule.cadence as Cadence

    if (schedule.end_date && schedule.next_issue_date > schedule.end_date) {
      await supabaseAdmin
        .from('invoice_schedules')
        .update({ is_active: false })
        .eq('id', schedule.id)
      result.skipped.push({ scheduleId: schedule.id, reason: 'ended' })
      continue
    }

    const lines = [...(schedule.invoice_schedule_line_items ?? [])].sort(
      (a, b) => a.sort_order - b.sort_order,
    )
    if (!lines.length) {
      result.skipped.push({ scheduleId: schedule.id, reason: 'no line items' })
      continue
    }

    const issueDate = schedule.next_issue_date
    const { periodStart, periodEnd } = periodFor(issueDate, cadence, schedule.anchor_day)

    const priced = lines.map((l) => ({
      ...l,
      amount: Math.round(Number(l.quantity) * l.unit_price),
    }))
    const subtotal = priced.reduce((sum, l) => sum + l.amount, 0)
    const taxAmount = schedule.tax_rate
      ? Math.round(subtotal * (Number(schedule.tax_rate) / 100))
      : 0

    const { data: number, error: numErr } = await supabaseAdmin.rpc(
      'next_invoice_number' as never,
      { p_org: schedule.organization_id } as never,
    )
    if (numErr || typeof number !== 'number') {
      result.skipped.push({ scheduleId: schedule.id, reason: 'could not allocate a number' })
      continue
    }

    const { data: invoice, error } = await supabaseAdmin
      .from('invoices')
      .insert({
        organization_id: schedule.organization_id,
        brand_id: schedule.brand_id,
        project_id: schedule.project_id,
        schedule_id: schedule.id,
        period_start: periodStart,
        period_end: periodEnd,
        number,
        reference: `INV-${String(number).padStart(4, '0')}`,
        status: schedule.auto_send ? ('sent' as const) : ('draft' as const),
        sent_at: schedule.auto_send ? new Date().toISOString() : null,
        currency: schedule.currency,
        issue_date: issueDate,
        tax_rate: schedule.tax_rate,
        subtotal,
        tax_amount: taxAmount,
        total: subtotal + taxAmount,
        notes: schedule.notes,
        created_by: schedule.created_by,
      })
      .select('id, reference')
      .single<{ id: string; reference: string }>()

    if (error || !invoice) {
      // 23505 = the period guard fired: this period is already billed.
      // Still advance the schedule so it does not retry forever.
      const alreadyBilled = (error as { code?: string } | null)?.code === '23505'
      result.skipped.push({
        scheduleId: schedule.id,
        reason: alreadyBilled ? 'already billed for this period' : (error?.message ?? 'insert failed'),
      })
      if (alreadyBilled) {
        await supabaseAdmin
          .from('invoice_schedules')
          .update({ next_issue_date: advance(issueDate, cadence, schedule.anchor_day) })
          .eq('id', schedule.id)
      }
      continue
    }

    await supabaseAdmin.from('invoice_line_items').insert(
      priced.map((l, i) => ({
        invoice_id: invoice.id,
        description: l.description,
        quantity: l.quantity,
        unit_price: l.unit_price,
        amount: l.amount,
        sort_order: i,
      })),
    )

    const nextDate = advance(issueDate, cadence, schedule.anchor_day)
    await supabaseAdmin
      .from('invoice_schedules')
      .update({
        next_issue_date: nextDate,
        last_generated_at: new Date().toISOString(),
        ...(schedule.end_date && nextDate > schedule.end_date ? { is_active: false } : {}),
      })
      .eq('id', schedule.id)

    // An auto-send schedule promises the client actually receives the
    // invoice. Inserting it as 'sent' is only half of that: without this
    // the PDF is never rendered and no email goes out, while the agency
    // sees a sent invoice. Delivery failure is recorded, not thrown —
    // the invoice exists and the schedule has moved on, so retrying the
    // whole generation would double-bill.
    let deliveryError: string | null | undefined
    if (schedule.auto_send) {
      try {
        const delivery = await deliverInvoiceById(invoice.id)
        deliveryError = delivery
          ? delivery.emailError
          : 'Invoice could not be loaded for delivery'
      } catch (err) {
        deliveryError =
          err instanceof Error ? err.message : 'Failed to deliver invoice'
      }
      if (deliveryError) {
        console.error(
          `[recurring-invoices] ${invoice.reference} was not delivered:`,
          deliveryError,
        )
      }
    }

    result.generated.push({
      scheduleId: schedule.id,
      invoiceId: invoice.id,
      reference: invoice.reference,
      ...(schedule.auto_send ? { deliveryError: deliveryError ?? null } : {}),
    })

    // A schedule can be behind by more than one period if nothing ran for
    // a while. Loop rather than waiting for the next tick to catch up.
    if (nextDate <= today) {
      const { data: refreshed } = await supabaseAdmin
        .from('invoice_schedules')
        .select('*, invoice_schedule_line_items(*)')
        .eq('id', schedule.id)
        .single<ScheduleRow & { invoice_schedule_line_items: ScheduleLineRow[] }>()

      if (refreshed?.is_active) {
        const catchUp = await generateDueInvoices([refreshed], today)
        result.generated.push(...catchUp.generated)
        result.skipped.push(...catchUp.skipped)
      }
    }
  }

  return result
}
