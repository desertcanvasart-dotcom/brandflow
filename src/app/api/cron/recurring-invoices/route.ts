import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { generateDueInvoices } from '@/lib/invoices/recurring'
import type { Database } from '@/types/database'

type ScheduleRow = Database['public']['Tables']['invoice_schedules']['Row']
type ScheduleLineRow = Database['public']['Tables']['invoice_schedule_line_items']['Row']

const MAX_BATCH = 200

/**
 * Issue invoices for every retainer schedule that has come due, across
 * all organizations.
 *
 * Shares generateDueInvoices() with invoiceSchedule.runDue so the
 * automated and manual paths cannot drift apart — the difference is only
 * which schedules get passed in.
 *
 * Safe to run repeatedly: the partial unique index on
 * (schedule_id, period_start) means a schedule can never be billed twice
 * for the same period, whatever the cadence of this endpoint.
 *
 * Driven daily by .github/workflows/cron.yml. Schedules with auto-send
 * on are emailed to the client as part of generation; `undelivered` in
 * the response counts the ones that were issued but did not reach anyone.
 */
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const today = new Date().toISOString().slice(0, 10)

    const { data: schedules, error } = await supabaseAdmin
      .from('invoice_schedules')
      .select('*, invoice_schedule_line_items(*)')
      .eq('is_active', true)
      .lte('next_issue_date', today)
      .limit(MAX_BATCH)
      .returns<(ScheduleRow & { invoice_schedule_line_items: ScheduleLineRow[] })[]>()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    if (!schedules?.length) {
      return NextResponse.json({ due: 0, generated: 0, skipped: 0 })
    }

    const result = await generateDueInvoices(schedules, today)

    return NextResponse.json({
      due: schedules.length,
      generated: result.generated.length,
      skipped: result.skipped.length,
      undelivered: result.generated.filter((g) => g.deliveryError).length,
      details: result,
    })
  } catch (err) {
    console.error('[cron/recurring-invoices]', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to generate invoices' },
      { status: 500 },
    )
  }
}
