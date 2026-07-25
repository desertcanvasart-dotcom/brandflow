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
import { Loader2 } from 'lucide-react'
import { trpc } from '@/trpc/client'
import { toast } from 'sonner'

interface MilestoneDialogProps {
  projectId: string
  phase: {
    id: string
    name: string
    milestone_name: string | null
    milestone_date: string | null
  } | null
  onOpenChange: (open: boolean) => void
}

/**
 * Set the milestone a phase represents. `phase.update` has always
 * accepted these two fields; nothing called them, so the milestone line
 * in the client portal was permanently blank.
 */
export function MilestoneDialog({
  projectId,
  phase,
  onOpenChange,
}: MilestoneDialogProps) {
  const utils = trpc.useUtils()
  const [name, setName] = useState('')
  const [date, setDate] = useState('')

  useEffect(() => {
    if (phase) {
      setName(phase.milestone_name ?? '')
      setDate(phase.milestone_date ?? '')
    }
  }, [phase])

  const mutation = trpc.phase.update.useMutation({
    onSuccess: () => {
      utils.phase.list.invalidate({ projectId })
      utils.phase.listMilestones.invalidate()
      toast.success('Milestone saved')
      onOpenChange(false)
    },
    onError: (err) => toast.error(err.message),
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!phase) return
    mutation.mutate({
      id: phase.id,
      // Empty clears it — the procedure maps '' to null.
      milestoneName: name.trim(),
      milestoneDate: date,
    })
  }

  return (
    <Dialog open={!!phase} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Milestone for {phase?.name}</DialogTitle>
            <DialogDescription>
              Shown to your client on the project milestones view. Leave blank to
              remove it.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="ms-name">Milestone</Label>
              <Input
                id="ms-name"
                placeholder="e.g. Homepage design approved"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ms-date">Target date</Label>
              <Input
                id="ms-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
