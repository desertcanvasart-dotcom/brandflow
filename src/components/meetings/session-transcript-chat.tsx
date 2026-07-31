'use client'

import { useMemo, useState } from 'react'
import { FileText, MessageSquare, Users } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { trpc } from '@/trpc/client'
import { toast } from 'sonner'
import { TranscriptChat } from './transcript-chat'

export interface TranscriptSegment {
  text: string
  start: number
  /** Diarized label, e.g. "Speaker 1". Never rewritten — names map over it. */
  speaker?: string
}

interface SessionTranscriptChatProps {
  sessionId: string
  projectId?: string
  transcriptText?: string | null
  summary?: string | null
  /** Structured transcript. When present it replaces the plain-text rendering. */
  segments?: TranscriptSegment[] | null
  /** Stored "Speaker N" -> human name mapping. */
  speakerMap?: Record<string, string> | null
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

/**
 * Lets whoever was in the meeting say which voice is which.
 *
 * Diarization separates voices; it cannot name them, and nothing automatic
 * can — the mapping between "Speaker 1" and a person exists only in the
 * memory of someone who attended. Names apply at render over segments whose
 * stored labels never change, so a wrong assignment is fixed by saving
 * again, not by re-transcribing.
 */
function RenameSpeakers({
  sessionId,
  speakers,
  speakerMap,
}: {
  sessionId: string
  speakers: string[]
  speakerMap: Record<string, string>
}) {
  const utils = trpc.useUtils()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Record<string, string>>(speakerMap)

  const rename = trpc.meetingRoom.renameSpeakers.useMutation({
    onSuccess: () => {
      toast.success('Speaker names saved')
      setOpen(false)
      utils.meetingRoom.getSession.invalidate({ sessionId })
    },
    onError: (err) => toast.error(err.message),
  })

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) setDraft(speakerMap)
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="h-7 text-xs">
          <Users className="mr-1.5 h-3 w-3" />
          Name speakers
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            // Drop cleared entries so the label falls back to "Speaker N".
            const cleaned = Object.fromEntries(
              Object.entries(draft)
                .map(([k, v]) => [k, v.trim()])
                .filter(([, v]) => v !== '')
            )
            rename.mutate({ sessionId, speakerMap: cleaned })
          }}
        >
          <p className="text-xs text-muted-foreground">
            Who was each voice? Names apply to this session&apos;s transcript.
          </p>
          {speakers.map((speaker) => (
            <div key={speaker} className="space-y-1">
              <Label htmlFor={`speaker-${speaker}`} className="text-xs">
                {speaker}
              </Label>
              <Input
                id={`speaker-${speaker}`}
                className="h-8 text-sm"
                placeholder="Name"
                value={draft[speaker] ?? ''}
                onChange={(e) => setDraft((d) => ({ ...d, [speaker]: e.target.value }))}
              />
            </div>
          ))}
          <Button type="submit" size="sm" className="w-full" disabled={rename.isPending}>
            {rename.isPending ? 'Saving…' : 'Save names'}
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  )
}

/**
 * Per-session chat wrapper — shows transcript on the left, chat on the right.
 * For use in the session detail page or expanded sidebar view.
 */
export function SessionTranscriptChat({
  sessionId,
  projectId,
  transcriptText,
  summary,
  segments,
  speakerMap,
}: SessionTranscriptChatProps) {
  const map = useMemo(() => speakerMap ?? {}, [speakerMap])
  const speakers = useMemo(
    () =>
      Array.from(
        new Set((segments ?? []).map((s) => s.speaker).filter((s): s is string => !!s))
      ),
    [segments]
  )
  const hasSegments = !!segments && segments.length > 0
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[600px]">
      {/* Left: Transcript & Summary */}
      <div className="border rounded-lg overflow-hidden flex flex-col">
        <Tabs defaultValue={transcriptText ? 'transcript' : 'summary'} className="flex flex-col h-full">
          <div className="border-b px-3">
            <TabsList className="h-9 bg-transparent">
              {transcriptText && (
                <TabsTrigger value="transcript" className="text-xs">
                  <FileText className="mr-1.5 h-3 w-3" />
                  Transcript
                </TabsTrigger>
              )}
              {summary && (
                <TabsTrigger value="summary" className="text-xs">
                  <MessageSquare className="mr-1.5 h-3 w-3" />
                  Summary
                </TabsTrigger>
              )}
            </TabsList>
          </div>
          {transcriptText && (
            <TabsContent value="transcript" className="flex-1 overflow-hidden m-0 flex flex-col">
              {hasSegments && speakers.length > 0 && (
                <div className="flex justify-end border-b px-2 py-1">
                  <RenameSpeakers sessionId={sessionId} speakers={speakers} speakerMap={map} />
                </div>
              )}
              <ScrollArea className="flex-1">
                {hasSegments ? (
                  <div className="p-4 space-y-3">
                    {segments!.map((segment, i) => (
                      <div key={i} className="text-sm">
                        <div className="flex items-center gap-2 mb-0.5">
                          {segment.speaker && (
                            <span className="font-medium text-xs text-primary">
                              {map[segment.speaker] ?? segment.speaker}
                            </span>
                          )}
                          <span className="text-[10px] text-muted-foreground">
                            {formatTime(segment.start)}
                          </span>
                        </div>
                        <p className="text-muted-foreground leading-relaxed">{segment.text}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 text-sm whitespace-pre-wrap text-muted-foreground leading-relaxed">
                    {transcriptText}
                  </div>
                )}
              </ScrollArea>
            </TabsContent>
          )}
          {summary && (
            <TabsContent value="summary" className="flex-1 overflow-hidden m-0">
              <ScrollArea className="h-full">
                <div className="p-4 text-sm whitespace-pre-wrap prose prose-sm dark:prose-invert max-w-none">
                  {summary}
                </div>
              </ScrollArea>
            </TabsContent>
          )}
          {!transcriptText && !summary && (
            <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
              No transcript or summary available yet.
            </div>
          )}
        </Tabs>
      </div>

      {/* Right: AI Chat */}
      <div className="border rounded-lg overflow-hidden">
        <TranscriptChat sessionId={sessionId} projectId={projectId} />
      </div>
    </div>
  )
}
