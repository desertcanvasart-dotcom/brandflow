import { supabaseAdmin } from '@/lib/supabase/admin'
import { resend } from '@/lib/email/client'
import { putObject } from '@/lib/r2/put'
import { renderInvoicePdf, type InvoicePdfData } from './pdf'
import { formatMoney } from '@/lib/money'
import type { Database } from '@/types/database'

type InvoiceRow = Database['public']['Tables']['invoices']['Row']
type LineItemRow = Database['public']['Tables']['invoice_line_items']['Row']

const FROM_EMAIL =
  process.env.EMAIL_FROM ?? 'Agency Beats <noreply@agencybeats.app>'

export interface DeliverResult {
  pdfUrl: string
  emailedTo: string | null
  emailError: string | null
}

function emailHtml(d: InvoicePdfData, portalUrl: string) {
  const due = d.dueDate
    ? `<p style="margin:0 0 16px">Payment is due by <strong>${d.dueDate}</strong>.</p>`
    : ''
  return `
<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;color:#111">
  <p style="margin:0 0 16px">Hi ${d.clientName},</p>
  <p style="margin:0 0 16px">
    Please find invoice <strong>${d.reference}</strong> from ${d.agencyName} attached,
    for <strong>${formatMoney(d.total, d.currency)}</strong>.
  </p>
  ${due}
  <p style="margin:0 0 24px">
    <a href="${portalUrl}" style="background:#111;color:#fff;padding:10px 18px;
       border-radius:6px;text-decoration:none;display:inline-block">View in your portal</a>
  </p>
  <p style="margin:0;color:#666;font-size:13px">
    The PDF is attached to this email for your records.
  </p>
</div>`.trim()
}

/**
 * Render the invoice, store it, and email it to the client.
 *
 * Ordering is deliberate. The PDF is generated and stored FIRST: if
 * emailing fails we still have the document of record, and the caller
 * can retry the send without producing a second, differently-rendered
 * file. The reverse order could email a PDF that was never persisted.
 *
 * Email failure is returned, not thrown. Marking an invoice sent is the
 * state change that matters — a bounced email should not roll that back
 * and leave the invoice looking like a draft. The caller records the
 * error so the UI can say so.
 */
export async function deliverInvoice(
  invoiceId: string,
  data: InvoicePdfData,
  recipient: string | null,
): Promise<DeliverResult> {
  const pdf = await renderInvoicePdf(data)

  // Keyed by id, not reference: stable if a reference is ever corrected.
  const pdfUrl = await putObject(
    `invoices/${invoiceId}.pdf`,
    pdf,
    'application/pdf',
  )

  if (!recipient) {
    return { pdfUrl, emailedTo: null, emailError: 'No client contact with an email address' }
  }

  const portalUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? 'https://agencybeats.com'}/portal`

  try {
    const { error } = await resend.emails.send({
      from: FROM_EMAIL,
      to: recipient,
      subject: `Invoice ${data.reference} from ${data.agencyName}`,
      html: emailHtml(data, portalUrl),
      attachments: [{ filename: `${data.reference}.pdf`, content: pdf }],
    })
    if (error) {
      return { pdfUrl, emailedTo: null, emailError: error.message }
    }
  } catch (err) {
    return {
      pdfUrl,
      emailedTo: null,
      emailError: err instanceof Error ? err.message : 'Failed to send email',
    }
  }

  await supabaseAdmin
    .from('invoices')
    .update({ emailed_to: recipient, emailed_at: new Date().toISOString() })
    .eq('id', invoiceId)

  return { pdfUrl, emailedTo: recipient, emailError: null }
}

/**
 * Load an invoice, build its PDF payload, deliver it, and record the
 * stored PDF against the row.
 *
 * Every path that sends an invoice to a client goes through here. When
 * this assembly lived inline in the manual send mutation, the recurring
 * generator marked auto-send invoices 'sent' without ever rendering or
 * emailing them, so retainer clients were never billed.
 *
 * Uses the service-role client because the recurring generator runs from
 * a cron with no session. Callers are responsible for having established
 * that the invoice is theirs to send.
 *
 * Returns null when the invoice cannot be loaded. Delivery problems come
 * back in `emailError` rather than throwing, for the reason described on
 * `deliverInvoice`.
 */
export async function deliverInvoiceById(
  invoiceId: string,
): Promise<DeliverResult | null> {
  const { data: invoice } = await supabaseAdmin
    .from('invoices')
    .select('*, brands(name), invoice_line_items(*)')
    .eq('id', invoiceId)
    .single<
      InvoiceRow & {
        brands: { name: string } | null
        invoice_line_items: LineItemRow[]
      }
    >()

  if (!invoice) return null

  const [{ data: org }, { data: contact }] = await Promise.all([
    supabaseAdmin
      .from('organizations')
      .select('name')
      .eq('id', invoice.organization_id)
      .single<{ name: string }>(),
    supabaseAdmin
      .from('brand_contacts')
      .select('email')
      .eq('brand_id', invoice.brand_id)
      .not('email', 'is', null)
      .order('is_primary', { ascending: false })
      .limit(1)
      .maybeSingle<{ email: string | null }>(),
  ])

  const result = await deliverInvoice(
    invoice.id,
    {
      reference: invoice.reference,
      status: invoice.status,
      currency: invoice.currency,
      issueDate: invoice.issue_date,
      dueDate: invoice.due_date,
      periodStart: invoice.period_start,
      periodEnd: invoice.period_end,
      subtotal: invoice.subtotal,
      taxRate: invoice.tax_rate,
      taxAmount: invoice.tax_amount,
      total: invoice.total,
      notes: invoice.notes,
      agencyName: org?.name ?? 'Your agency',
      clientName: invoice.brands?.name ?? 'Client',
      lineItems: [...(invoice.invoice_line_items ?? [])]
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((l) => ({
          description: l.description,
          quantity: Number(l.quantity),
          unitPrice: l.unit_price,
          amount: l.amount,
        })),
    },
    contact?.email ?? null,
  )

  await supabaseAdmin
    .from('invoices')
    .update({ pdf_url: result.pdfUrl })
    .eq('id', invoiceId)

  return result
}
