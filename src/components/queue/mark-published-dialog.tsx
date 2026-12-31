'use client'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

/** Says plainly that marking a post as published sends nothing. */
export function MarkPublishedDialog({ count, onConfirm, onClose }: {
  count: number
  onConfirm: () => void
  onClose: () => void
}) {
  const many = count > 1
  return (
    <AlertDialog open={count > 0} onOpenChange={(open) => { if (!open) onClose() }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{many ? `Mark ${count} posts as published?` : 'Mark this post as published?'}</AlertDialogTitle>
          <AlertDialogDescription>
            Nothing will be sent. Do this only if {many ? 'these posts are' : 'the post is'} already live.
            To send a post, connect the account and use Publish Now.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{many ? 'They are already live' : 'It is already live'}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
