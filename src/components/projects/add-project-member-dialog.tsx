'use client'

import { useMemo, useState } from 'react'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { UserPlus } from 'lucide-react'
import { trpc } from '@/trpc/client'
import { toast } from 'sonner'

interface AddProjectMemberDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId: string
  /** user_ids already on the roster, so they are not offered twice. */
  existingUserIds: string[]
}

export function AddProjectMemberDialog({
  open, onOpenChange, projectId, existingUserIds,
}: AddProjectMemberDialogProps) {
  const utils = trpc.useUtils()
  const { data: members } = trpc.member.list.useQuery(undefined, { enabled: open })
  const [selectedUserId, setSelectedUserId] = useState('')
  const [projectRole, setProjectRole] = useState<'lead' | 'member'>('member')

  // The whole org is the candidate pool — this dialog is where someone joins a
  // project, so it cannot itself be scoped to the project.
  const availableMembers = useMemo(
    () => (members ?? []).filter((m) => m.is_active && !existingUserIds.includes(m.user_id)),
    [members, existingUserIds]
  )

  const addMutation = trpc.projectMember.add.useMutation({
    onSuccess: () => {
      utils.projectMember.list.invalidate({ projectId })
      utils.projectMember.listAssignable.invalidate({ projectId })
      toast.success('Added to the project')
      setSelectedUserId('')
      setProjectRole('member')
      onOpenChange(false)
    },
    onError: (err) => toast.error(err.message),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Add to project</DialogTitle>
          <DialogDescription>
            Pick someone from your organization. This sets who the project is staffed
            with — it does not change who can open it.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {availableMembers.length > 0 ? (
            <div className="flex items-end gap-2">
              <div className="flex-1 space-y-1">
                <Label className="text-xs">Team member</Label>
                <Select
                  value={selectedUserId || 'pick'}
                  onValueChange={(v) => setSelectedUserId(v === 'pick' ? '' : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a member" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pick" disabled>Select a member</SelectItem>
                    {availableMembers.map((m) => (
                      <SelectItem key={m.user_id} value={m.user_id}>
                        {m.display_name || m.user_id.slice(0, 8)}
                        {m.job_title ? ` — ${m.job_title}` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Role</Label>
                <Select value={projectRole} onValueChange={(v) => setProjectRole(v as 'lead' | 'member')}>
                  <SelectTrigger className="w-[120px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="member">Member</SelectItem>
                    <SelectItem value="lead">Lead</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button
                type="button"
                size="icon"
                onClick={() => selectedUserId && addMutation.mutate({ projectId, userId: selectedUserId, projectRole })}
                disabled={!selectedUserId || addMutation.isPending}
              >
                <UserPlus className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-2">
              Everyone in your organization is already on this project.
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
