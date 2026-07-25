import { supabaseAdmin } from '@/lib/supabase/admin'
import { resend } from '@/lib/email/client'
import { putObject } from '@/lib/r2/put'
import { renderInvoicePdf, type InvoicePdfData } from './pdf'
import { formatMoney } from '@/lib/money'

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
