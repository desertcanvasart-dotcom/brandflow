'use client'

import { useMemo, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { MoreHorizontal, UserPlus, Users } from 'lucide-react'
import { trpc } from '@/trpc/client'
import { toast } from 'sonner'
import { ROLE_LABELS } from '@/lib/constants'
import { usePermissions } from '@/hooks/use-permissions'
import { AddProjectMemberDialog } from './add-project-member-dialog'
import type { UserRole } from '@/types/enums'

const ROLE_COLORS: Record<string, string> = {
  admin: 'bg-red-100 text-red-700',
  manager: 'bg-purple-100 text-purple-700',
  creator: 'bg-blue-100 text-blue-700',
  developer: 'bg-green-100 text-green-700',
  viewer: 'bg-gray-100 text-gray-700',
  client: 'bg-orange-100 text-orange-700',
}

const DONE_STATUSES = ['done', 'published']

export function ProjectTeam({ projectId }: { projectId: string }) {
  const utils = trpc.useUtils()
  const { canManageProjects } = usePermissions()
  const { data: roster, isLoading } = trpc.projectMember.list.useQuery({ projectId })
  const { data: tasks } = trpc.task.list.useQuery({ projectId })

  const [addOpen, setAddOpen] = useState(false)
  const [pendingRemoval, setPendingRemoval] = useState<{ userId: string; name: string } | null>(null)

  const invalidate = () => {
    utils.projectMember.list.invalidate({ projectId })
    utils.projectMember.listAssignable.invalidate({ projectId })
  }

  const updateRole = trpc.projectMember.updateRole.useMutation({
    onSuccess: () => { invalidate(); toast.success('Project role updated') },
    onError: (err) => toast.error(err.message),
  })

  const removeMember = trpc.projectMember.remove.useMutation({
    onSuccess: () => {
      invalidate()
      setPendingRemoval(null)
      toast.success('Removed from the project')
    },
    onError: (err) => toast.error(err.message),
  })

  // Task counts per person, for this project only.
  const taskCountByUser = useMemo(() => {
    const counts: Record<string, { total: number; done: number; open: number }> = {}
    for (const task of tasks ?? []) {
      if (!task.assignee_id) continue
      const entry = counts[task.assignee_id] ??= { total: 0, done: 0, open: 0 }
      entry.total++
      if (DONE_STATUSES.includes(task.status)) entry.done++
      else entry.open++
    }
    return counts
  }, [tasks])

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-muted" />
                <div>
                  <div className="h-4 w-24 rounded bg-muted" />
                  <div className="mt-1 h-3 w-16 rounded bg-muted" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  const members = roster ?? []
  const existingUserIds = members.map((m) => m.userId)
  const removalOpenTasks = pendingRemoval ? taskCountByUser[pendingRemoval.userId]?.open ?? 0 : 0

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {members.length === 0
            ? 'Nobody is staffed on this project yet.'
            : `${members.length} ${members.length === 1 ? 'person' : 'people'} on this project.`}
        </p>
        {canManageProjects && (
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <UserPlus className="mr-2 h-4 w-4" />
            Add member
          </Button>
        )}
      </div>

      {members.length === 0 ? (
        <div className="flex items-center justify-center rounded-lg border border-dashed p-12">
          <div className="text-center max-w-sm">
            <Users className="h-8 w-8 mx-auto text-muted-foreground/50" />
            <p className="text-sm font-medium mt-3">No project team yet</p>
            <p className="text-sm text-muted-foreground mt-1">
              Until someone is added, anyone in your organization can be assigned tasks
              here. Adding people narrows the assignee list to them.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {members.map((member) => {
            const stats = taskCountByUser[member.userId]
            const name = member.profile.display_name ?? 'Unknown'
            return (
              <Card key={member.id}>
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-semibold">
                      {name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{name}</p>
                      {member.profile.job_title && (
                        <p className="text-xs text-muted-foreground truncate">{member.profile.job_title}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-1 mt-1">
                        {member.projectRole === 'lead' && (
                          <Badge variant="secondary" className="text-[10px]">Lead</Badge>
                        )}
                        <Badge className={`text-[10px] ${ROLE_COLORS[member.profile.role] ?? ''}`}>
                          {ROLE_LABELS[member.profile.role as UserRole] ?? member.profile.role}
                        </Badge>
                      </div>
                    </div>
                    {canManageProjects && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() =>
                              updateRole.mutate({
                                projectId,
                                userId: member.userId,
                                projectRole: member.projectRole === 'lead' ? 'member' : 'lead',
                              })
                            }
                          >
                            {member.projectRole === 'lead' ? 'Make member' : 'Make lead'}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => setPendingRemoval({ userId: member.userId, name })}
                          >
                            Remove from project
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>

                  {stats ? (
                    <div className="mt-3 pt-3 border-t">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Tasks assigned</span>
                        <span className="font-medium">{stats.total}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm mt-1">
                        <span className="text-muted-foreground">Completed</span>
                        <span className="font-medium text-green-600">{stats.done}</span>
                      </div>
                      {stats.total > 0 && (
                        <div className="mt-2 h-1.5 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-green-500 transition-all"
                            style={{ width: `${(stats.done / stats.total) * 100}%` }}
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="mt-3 pt-3 border-t text-xs text-muted-foreground">
                      No tasks assigned in this project
                    </p>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <AddProjectMemberDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        projectId={projectId}
        existingUserIds={existingUserIds}
      />

      <AlertDialog
        open={pendingRemoval !== null}
        onOpenChange={(open) => !open && setPendingRemoval(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {pendingRemoval?.name} from this project?</AlertDialogTitle>
            <AlertDialogDescription>
              {removalOpenTasks > 0
                ? `They still have ${removalOpenTasks} open ${removalOpenTasks === 1 ? 'task' : 'tasks'} here. Those tasks stay assigned to them — reassign anything that should move.`
                : 'Any tasks already assigned to them stay assigned, so the project history is unchanged.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                pendingRemoval && removeMember.mutate({ projectId, userId: pendingRemoval.userId })
              }
              disabled={removeMember.isPending}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
