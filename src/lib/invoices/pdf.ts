import PDFDocument from 'pdfkit'
import { formatMoney } from '@/lib/money'

export interface InvoicePdfData {
  reference: string
  status: string
  currency: string
  issueDate: string
  dueDate: string | null
  periodStart: string | null
  periodEnd: string | null
  subtotal: number
  taxRate: number | null
  taxAmount: number
  total: number
  notes: string | null
  agencyName: string
  clientName: string
  lineItems: {
    description: string
    quantity: number
    unitPrice: number
    amount: number
  }[]
}

const PAGE_MARGIN = 50
const COL = { desc: 50, qty: 330, unit: 390, amount: 480 }
const RIGHT_EDGE = 545

function date(d: string | null): string {
  if (!d) return '—'
  return new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/**
 * Render an invoice to a PDF buffer.
 *
 * Uses pdfkit's built-in Helvetica rather than an embedded font: the
 * standard-14 PDF fonts need no font file, which keeps this working in
 * the Alpine container without shipping font assets. The tradeoff is
 * WinAnsi encoding, so non-Latin client names will not render — noted
 * in the PR rather than silently mangled.
 *
 * Deliberately server-side and headless: an HTML-to-PDF approach would
 * mean bundling Chromium into the image for one feature.
 */
export function renderInvoicePdf(data: InvoicePdfData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: PAGE_MARGIN })
    const chunks: Buffer[] = []

    doc.on('data', (c: Buffer) => chunks.push(c))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)

    // ── Header ──────────────────────────────────────────────
    doc.fontSize(20).font('Helvetica-Bold').text(data.agencyName, PAGE_MARGIN, PAGE_MARGIN)
    doc
      .fontSize(24)
      .font('Helvetica-Bold')
      .text('INVOICE', PAGE_MARGIN, PAGE_MARGIN, { align: 'right' })
    doc
      .fontSize(10)
      .font('Helvetica')
      .fillColor('#666')
      .text(data.reference, PAGE_MARGIN, PAGE_MARGIN + 28, { align: 'right' })

    if (data.status === 'paid') {
      doc.fontSize(12).font('Helvetica-Bold').fillColor('#059669')
        .text('PAID', PAGE_MARGIN, PAGE_MARGIN + 44, { align: 'right' })
    } else if (data.status === 'void') {
      doc.fontSize(12).font('Helvetica-Bold').fillColor('#DC2626')
        .text('VOID', PAGE_MARGIN, PAGE_MARGIN + 44, { align: 'right' })
    }

    doc.fillColor('#000')

    // ── Bill to / dates ─────────────────────────────────────
    let y = 130
    doc.fontSize(9).font('Helvetica').fillColor('#666').text('BILL TO', PAGE_MARGIN, y)
    doc.fontSize(12).font('Helvetica-Bold').fillColor('#000')
      .text(data.clientName, PAGE_MARGIN, y + 14)

    doc.fontSize(9).font('Helvetica').fillColor('#666')
      .text('ISSUED', 380, y)
      .text('DUE', 470, y)
    doc.fontSize(10).fillColor('#000')
      .text(date(data.issueDate), 380, y + 14)
      .text(date(data.dueDate), 470, y + 14)

    if (data.periodStart && data.periodEnd) {
      doc.fontSize(9).font('Helvetica').fillColor('#666')
        .text(
          `Service period  ${date(data.periodStart)} — ${date(data.periodEnd)}`,
          PAGE_MARGIN,
          y + 40,
        )
      y += 14
    }

    // ── Line items ──────────────────────────────────────────
    y += 70
    doc.fontSize(9).font('Helvetica-Bold').fillColor('#666')
      .text('DESCRIPTION', COL.desc, y)
      .text('QTY', COL.qty, y, { width: 40, align: 'right' })
      .text('UNIT', COL.unit, y, { width: 70, align: 'right' })
      .text('AMOUNT', COL.amount, y, { width: 65, align: 'right' })

    y += 14
    doc.moveTo(PAGE_MARGIN, y).lineTo(RIGHT_EDGE, y).strokeColor('#DDD').stroke()
    y += 10

    doc.font('Helvetica').fontSize(10).fillColor('#000')
    for (const item of data.lineItems) {
      // Description can wrap; measure it so the row height follows.
      const height = doc.heightOfString(item.description, { width: 260 })
      doc.text(item.description, COL.desc, y, { width: 260 })
      doc
        .text(String(item.quantity), COL.qty, y, { width: 40, align: 'right' })
        .text(formatMoney(item.unitPrice, data.currency), COL.unit, y, {
          width: 70,
          align: 'right',
        })
        .text(formatMoney(item.amount, data.currency), COL.amount, y, {
          width: 65,
          align: 'right',
        })
      y += Math.max(height, 14) + 8

      if (y > 700) {
        doc.addPage()
        y = PAGE_MARGIN
      }
    }

    // ── Totals ──────────────────────────────────────────────
    y += 6
    doc.moveTo(330, y).lineTo(RIGHT_EDGE, y).strokeColor('#DDD').stroke()
    y += 10

    const totalRow = (label: string, value: string, bold = false) => {
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 12 : 10)
      doc.text(label, 330, y, { width: 140, align: 'right' })
      doc.text(value, COL.amount, y, { width: 65, align: 'right' })
      y += bold ? 20 : 16
    }

    totalRow('Subtotal', formatMoney(data.subtotal, data.currency))
    if (data.taxRate) {
      totalRow(`Tax (${data.taxRate}%)`, formatMoney(data.taxAmount, data.currency))
    }
    totalRow('Total', formatMoney(data.total, data.currency), true)

    // ── Notes ───────────────────────────────────────────────
    if (data.notes) {
      y += 20
      doc.fontSize(9).font('Helvetica').fillColor('#666').text('NOTES', PAGE_MARGIN, y)
      doc.fontSize(10).fillColor('#000')
        .text(data.notes, PAGE_MARGIN, y + 14, { width: 400 })
    }

    doc.end()
  })
}
