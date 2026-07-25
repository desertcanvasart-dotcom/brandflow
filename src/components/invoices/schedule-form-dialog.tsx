'use client'

import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { trpc } from '@/trpc/client'
import { toast } from 'sonner'
import { formatMoney } from '@/lib/money'
import type { InvoiceCadence } from '@/types/enums'

interface DraftLine {
  description: string
  quantity: string
  unitPrice: string
}

const EMPTY_LINE: DraftLine = { description: '', quantity: '1', unitPrice: '' }
const CURRENCIES = ['USD', 'EUR', 'GBP', 'EGP', 'AED', 'SAR']
const CADENCES: { value: InvoiceCadence; label: string }[] = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
]

interface ScheduleFormDialogProps {
  scheduleId?: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ScheduleFormDialog({
  scheduleId,
  open,
  onOpenChange,
}: ScheduleFormDialogProps) {
  const utils = trpc.useUtils()
  const { data: brands } = trpc.brand.list.useQuery()
  const { data: schedules } = trpc.invoiceSchedule.list.useQuery(undefined, {
    enabled: !!scheduleId && open,
  })
  const existing = schedules?.find((s) => s.id === scheduleId)

  const [brandId, setBrandId] = useState('')
  const [name, setName] = useState('')
  const [cadence, setCadence] = useState<InvoiceCadence>('monthly')
  const [currency, setCurrency] = useState('USD')
  const [anchorDay, setAnchorDay] = useState('1')
  const [firstIssueDate, setFirstIssueDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [taxRate, setTaxRate] = useState('')
  const [autoSend, setAutoSend] = useState(false)
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState<DraftLine[]>([{ ...EMPTY_LINE }])

  useEffect(() => {
    if (!open) return
    if (existing) {
      setBrandId(existing.brand_id)
      setName(existing.name)
      setCadence(existing.cadence as InvoiceCadence)
      setCurrency(existing.currency)
      setAnchorDay(String(existing.anchor_day))
      setFirstIssueDate(existing.next_issue_date)
      setEndDate(existing.end_date ?? '')
      setTaxRate(existing.tax_rate != null ? String(existing.tax_rate) : '')
      setAutoSend(existing.auto_send)
      setNotes(existing.notes ?? '')
      setLines(
        existing.invoice_schedule_line_items?.length
          ? [...existing.invoice_schedule_line_items]
              .sort((a, b) => a.sort_order - b.sort_order)
              .map((l) => ({
                description: l.description,
                quantity: String(l.quantity),
                unitPrice: (l.unit_price / 100).toFixed(2),
              }))
          : [{ ...EMPTY_LINE }],
      )
    } else if (!scheduleId) {
      const today = new Date().toISOString().slice(0, 10)
      setBrandId('')
      setName('')
      setCadence('monthly')
      setCurrency('USD')
      setAnchorDay('1')
      setFirstIssueDate(today)
      setEndDate('')
      setTaxRate('')
      setAutoSend(false)
      setNotes('')
      setLines([{ ...EMPTY_LINE }])
    }
  }, [open, existing, scheduleId])

  const done = () => {
    utils.invoiceSchedule.list.invalidate()
    utils.invoiceSchedule.due.invalidate()
    onOpenChange(false)
  }

  const createMutation = trpc.invoiceSchedule.create.useMutation({
    onSuccess: () => {
      toast.success('Retainer created')
      done()
    },
    onError: (e) => toast.error(e.message),
  })
  const updateMutation = trpc.invoiceSchedule.update.useMutation({
    onSuccess: () => {
      toast.success('Retainer updated')
      done()
    },
    onError: (e) => toast.error(e.message),
  })
  const isSaving = createMutation.isPending || updateMutation.isPending

  const parsed = lines.map((l) => ({
    description: l.description.trim(),
    quantity: Number(l.quantity) || 0,
    unitPrice: Math.round((Number(l.unitPrice) || 0) * 100),
  }))
  const subtotal = parsed.reduce((s, l) => s + Math.round(l.quantity * l.unitPrice), 0)
  const rate = taxRate ? Number(taxRate) : 0
  const total = subtotal + (rate ? Math.round(subtotal * (rate / 100)) : 0)

  function updateLine(i: number, patch: Partial<DraftLine>) {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const lineItems = parsed.filter((l) => l.description)
    if (!lineItems.length) return toast.error('Add at least one line item')
    if (!name.trim()) return toast.error('Give the retainer a name')

    if (scheduleId) {
      updateMutation.mutate({
        id: scheduleId,
        name: name.trim(),
        cadence,
        currency,
        taxRate: taxRate ? Number(taxRate) : null,
        notes: notes.trim() || null,
        anchorDay: Number(anchorDay),
        nextIssueDate: firstIssueDate,
        endDate: endDate || null,
        autoSend,
        lineItems,
      })
    } else {
      if (!brandId) return toast.error('Choose a client')
      createMutation.mutate({
        brandId,
        name: name.trim(),
        cadence,
        currency,
        taxRate: taxRate ? Number(taxRate) : undefined,
        notes: notes.trim() || undefined,
        anchorDay: Number(anchorDay),
        firstIssueDate,
        endDate: endDate || undefined,
        autoSend,
        lineItems,
      })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[720px] max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{scheduleId ? 'Edit retainer' : 'New retainer'}</DialogTitle>
            <DialogDescription>
              Issues an invoice every period. Editing changes what happens next — invoices
              already issued keep the amounts they were issued with.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>
                  Client <span className="text-destructive">*</span>
                </Label>
                <Select value={brandId} onValueChange={setBrandId} disabled={!!scheduleId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a client" />
                  </SelectTrigger>
                  <SelectContent>
                    {(brands ?? []).map((b: { id: string; name: string }) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="sch-name">
                  Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="sch-name"
                  placeholder="e.g. Social media retainer"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label>Every</Label>
                <Select
                  value={cadence}
                  onValueChange={(v) => setCadence(v as InvoiceCadence)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CADENCES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="sch-day">Day</Label>
                <Input
                  id="sch-day"
                  type="number"
                  min={1}
                  max={28}
                  value={anchorDay}
                  onChange={(e) => setAnchorDay(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Currency</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="sch-tax">Tax %</Label>
                <Input
                  id="sch-tax"
                  type="number"
                  min={0}
                  max={100}
                  step={0.01}
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                />
              </div>
            </div>
            <p className="-mt-2 text-xs text-muted-foreground">
              Billing day is capped at 28 so it exists in every month and never drifts.
            </p>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="sch-first">
                  {scheduleId ? 'Next invoice on' : 'First invoice on'}
                </Label>
                <Input
                  id="sch-first"
                  type="date"
                  value={firstIssueDate}
                  onChange={(e) => setFirstIssueDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sch-end">Ends (optional)</Label>
                <Input
                  id="sch-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Line items</Label>
              {lines.map((line, i) => (
                <div key={i} className="grid grid-cols-[1fr_80px_110px_36px] gap-2">
                  <Input
                    placeholder="Description"
                    value={line.description}
                    onChange={(e) => updateLine(i, { description: e.target.value })}
                  />
                  <Input
                    type="number"
                    min={0}
                    step={0.25}
                    value={line.quantity}
                    onChange={(e) => updateLine(i, { quantity: e.target.value })}
                  />
                  <Input
                    type="number"
                    min={0}
                    step={0.01}
                    placeholder="Unit price"
                    value={line.unitPrice}
                    onChange={(e) => updateLine(i, { unitPrice: e.target.value })}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setLines((prev) =>
                        prev.length === 1
                          ? [{ ...EMPTY_LINE }]
                          : prev.filter((_, idx) => idx !== i),
                      )
                    }
                  >
                    <Trash2 className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLines((prev) => [...prev, { ...EMPTY_LINE }])}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add line
              </Button>
            </div>

            <div className="rounded-lg border p-3 text-sm">
              <div className="flex justify-between font-semibold">
                <span>Each invoice</span>
                <span>{formatMoney(total, currency)}</span>
              </div>
            </div>

            <div className="flex items-start justify-between gap-4 rounded-lg border p-3">
              <div>
                <Label htmlFor="sch-auto" className="text-sm font-medium">
                  Send automatically
                </Label>
                <p className="text-xs text-muted-foreground">
                  Off by default. Leave off and each invoice waits as a draft for you to
                  review before the client sees it.
                </p>
              </div>
              <Switch id="sch-auto" checked={autoSend} onCheckedChange={setAutoSend} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="sch-notes">Notes on every invoice</Label>
              <Textarea
                id="sch-notes"
                rows={2}
                className="resize-none"
                placeholder="Payment terms, bank details…"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {scheduleId ? 'Save' : 'Create retainer'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
