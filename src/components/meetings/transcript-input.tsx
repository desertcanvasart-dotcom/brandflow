'use client'

import { useRef, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { FileUp, Loader2, Sparkles } from 'lucide-react'
import { trpc } from '@/trpc/client'
import { toast } from 'sonner'

interface TranscriptInputProps {
  meetingId: string
  status: string
  hasTranscript: boolean
}

/**
 * Paste or upload a meeting transcript.
 *
 * `meeting.update` has always accepted a transcript, but nothing in the
 * UI ever sent one — so the whole intake chain (transcript → intake →
 * service briefs → generated tasks) could never be started. The Intake
 * tab filters on `transcript && status === 'completed'`, which is why
 * the completed checkbox is here too: a transcript on a still-scheduled
 * meeting would save and then remain invisible to the feature it exists
 * to feed.
 */
export function TranscriptInput({
  meetingId,
  status,
  hasTranscript,
}: TranscriptInputProps) {
  const utils = trpc.useUtils()
  const fileRef = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [markCompleted, setMarkCompleted] = useState(status !== 'completed')

  const updateMutation = trpc.meeting.update.useMutation({
    onSuccess: async () => {
      if (markCompleted && status !== 'completed') {
        await statusMutation.mutateAsync({ id: meetingId, status: 'completed' })
      }
      utils.meeting.getById.invalidate({ id: meetingId })
      utils.meeting.list.invalidate()
      utils.intake.getIntake.invalidate()
      setText('')
      toast.success('Transcript saved — Intake & Briefs can now use it')
    },
    onError: (err) => toast.error(err.message),
  })

  const statusMutation = trpc.meeting.updateStatus.useMutation()

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const content = await file.text()
      setText(content)
      toast.success(`Loaded ${file.name}`)
    } catch {
      toast.error('Could not read that file — plain text (.txt, .vtt, .srt) works best')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-purple-500" />
          {hasTranscript ? 'Replace transcript' : 'Add a transcript'}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Paste it, or upload the text file your meeting tool exported. Once saved,
          the project&apos;s <strong>Intake &amp; Briefs</strong> tab can extract
          structured intake from it.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <Textarea
          rows={8}
          className="resize-y font-mono text-xs"
          placeholder="Paste the meeting transcript here…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.vtt,.srt,.md,text/plain"
              className="hidden"
              onChange={handleFile}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileRef.current?.click()}
            >
              <FileUp className="mr-2 h-4 w-4" />
              Upload file
            </Button>

            {status !== 'completed' && (
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={markCompleted}
                  onCheckedChange={(v) => setMarkCompleted(v === true)}
                />
                <Label className="text-xs font-normal cursor-pointer">
                  Also mark this meeting completed
                </Label>
              </label>
            )}
          </div>

          <Button
            size="sm"
            disabled={!text.trim() || updateMutation.isPending}
            onClick={() =>
              updateMutation.mutate({ id: meetingId, transcript: text.trim() })
            }
          >
            {updateMutation.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            Save transcript
          </Button>
        </div>

        {status !== 'completed' && !markCompleted && (
          <p className="text-xs text-amber-600 dark:text-amber-500">
            Intake only reads transcripts from completed meetings — this one will
            stay invisible to it until the meeting is marked completed.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
