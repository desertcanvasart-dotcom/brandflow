'use client'

import { Suspense, use, useState } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { TopBar } from '@/components/layout/top-bar'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { trpc } from '@/trpc/client'
import { toast } from 'sonner'
import { Video, Copy, Users, Clock, FileText, ExternalLink, ArrowLeft, RefreshCw, Languages } from 'lucide-react'
import { VideoRoom } from '@/components/meetings/video-room'
import { MeetingSidebar } from '@/components/meetings/meeting-sidebar'
import { SessionTranscriptChat, type TranscriptSegment } from '@/components/meetings/session-transcript-chat'
import { formatRelative } from '@/lib/utils'
import Link from 'next/link'

export default function ProjectRoomPage({ params }: { params: Promise<{ id: string }> }) {
  // useSearchParams needs a Suspense boundary — same pattern as the settings
  // page, and the reason the session-history links were dead until now: the
  // list has always linked to ?session=<id>, and nothing ever read it.
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
        </div>
      }
    >
      <ProjectRoomContent params={params} />
    </Suspense>
  )
}

function ProjectRoomContent({ params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = use(params)
  const searchParams = useSearchParams()
  const router = useRouter()
  const selectedSessionId = searchParams.get('session')
  const { data: room, isLoading } = trpc.meetingRoom.getByProjectId.useQuery({ projectId })
  const { data: sessionsData } = trpc.meetingRoom.listSessions.useQuery(
    { roomId: room?.id ?? '', limit: 10 },
    { enabled: !!room?.id }
  )

  const { data: selectedSession } = trpc.meetingRoom.getSession.useQuery(
    { sessionId: selectedSessionId ?? '' },
    { enabled: !!selectedSessionId }
  )

  const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [serverUrl, setServerUrl] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)

  const createSession = trpc.meetingRoom.createSession.useMutation({
    onSuccess: (data) => {
      setActiveSessionId(data.session.id)
      setToken(data.token)
      setServerUrl(data.serverUrl)
      toast.success('Session started')
    },
    onError: (err) => toast.error(err.message),
  })

  const handleStartSession = () => {
    if (!room) return
    createSession.mutate({ roomId: room.id })
  }

  const handleCopyGuestLink = () => {
    if (!room) return
    const url = `${window.location.origin}/meet/${room.slug}`
    navigator.clipboard.writeText(url)
    toast.success('Guest link copied to clipboard')
  }

  const utils = trpc.useUtils()
  const setLanguage = trpc.meetingRoom.setRoomLanguage.useMutation({
    onSuccess: () => {
      toast.success('Transcription language saved')
      utils.meetingRoom.getByProjectId.invalidate({ projectId })
    },
    onError: (err) => toast.error(err.message),
  })

  const reTranscribe = trpc.meetingRoom.reTranscribeSession.useMutation({
    onSuccess: () => {
      toast.success('Re-transcription queued — refresh in a minute or two')
      utils.meetingRoom.getSession.invalidate()
    },
    onError: (err) => toast.error(err.message),
  })

  const roomLanguage =
    ((room?.settings as { language?: string } | null)?.language as 'en' | 'ar' | 'multi') ?? 'en'

  const handleLeave = () => {
    setToken(null)
    setServerUrl(null)
    setActiveSessionId(null)
  }

  if (isLoading) {
    return (
      <>
        <TopBar title="Meeting Room" />
        <div className="p-6 animate-pulse space-y-4">
          <div className="h-8 w-48 rounded bg-muted" />
          <div className="h-4 w-96 rounded bg-muted" />
        </div>
      </>
    )
  }

  if (!room) {
    return (
      <>
        <TopBar title="Meeting Room" />
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Video className="h-12 w-12 text-muted-foreground/40 mb-4" />
          <h3 className="text-lg font-semibold mb-1">No Meeting Room</h3>
          <p className="text-sm text-muted-foreground mb-4">
            This project doesn&apos;t have a meeting room yet.
          </p>
        </div>
      </>
    )
  }

  // Active video session
  if (token && serverUrl && activeSessionId) {
    return (
      <div className="flex h-[calc(100vh-4rem)]">
        <div className={`flex-1 min-w-0 ${sidebarOpen ? '' : ''}`}>
          <VideoRoom
            token={token}
            serverUrl={serverUrl}
            onDisconnect={handleLeave}
          />
        </div>
        {sidebarOpen && (
          <MeetingSidebar
            sessionId={activeSessionId}
            roomId={room.id}
            projectId={projectId}
            onClose={() => setSidebarOpen(false)}
          />
        )}
        {!sidebarOpen && (
          <Button
            variant="ghost"
            size="sm"
            className="fixed right-4 top-20 z-50"
            onClick={() => setSidebarOpen(true)}
          >
            <Users className="h-4 w-4" />
          </Button>
        )}
      </div>
    )
  }

  // Past-session detail — where the "Transcript" badge in the history list
  // has always pointed. Takes priority over the lobby, never over a live call.
  if (selectedSessionId && selectedSession) {
    const durationMin = selectedSession.duration_seconds
      ? Math.round(selectedSession.duration_seconds / 60)
      : null

    return (
      <>
        <TopBar title={selectedSession.title ?? 'Session'} />
        <div className="flex flex-col gap-4 p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.replace(`/projects/${projectId}/room`)}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to room
              </Button>
              <div>
                <h2 className="text-lg font-semibold">{selectedSession.title ?? 'Session'}</h2>
                <p className="text-xs text-muted-foreground">
                  {formatRelative(selectedSession.started_at)}
                  {durationMin !== null && <> · {durationMin} min</>}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {selectedSession.transcript_status === 'processing' && (
                <Badge variant="secondary">Transcribing…</Badge>
              )}
              {selectedSession.transcript_status === 'failed' && (
                <Badge variant="destructive">Transcription failed</Badge>
              )}
              {selectedSession.recording_url &&
                selectedSession.transcript_status !== 'processing' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => reTranscribe.mutate({ sessionId: selectedSession.id })}
                    disabled={reTranscribe.isPending}
                    title="Runs transcription again using the room's current language setting"
                  >
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Re-transcribe
                  </Button>
                )}
            </div>
          </div>

          {selectedSession.transcript_text ? (
            <SessionTranscriptChat
              sessionId={selectedSession.id}
              projectId={projectId}
              transcriptText={selectedSession.transcript_text}
              summary={selectedSession.summary}
              segments={selectedSession.transcript_segments as TranscriptSegment[] | null}
              speakerMap={selectedSession.speaker_map as Record<string, string> | null}
            />
          ) : (
            <div className="flex items-center justify-center rounded-lg border border-dashed p-12">
              <div className="text-center">
                <FileText className="h-8 w-8 mx-auto text-muted-foreground/50" />
                <p className="text-sm text-muted-foreground mt-2">
                  {selectedSession.transcript_status === 'processing'
                    ? 'Transcript is being generated — it appears here within about 15 minutes of the meeting ending.'
                    : selectedSession.transcript_status === 'failed'
                      ? `Transcription failed: ${selectedSession.transcript_error ?? 'unknown error'}`
                      : 'No transcript for this session.'}
                </p>
              </div>
            </div>
          )}
        </div>
      </>
    )
  }

  // Room lobby
  const sessions = sessionsData?.items ?? []

  return (
    <>
      <TopBar title={room.name} />
      <div className="flex flex-col gap-6 p-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">{room.name}</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Persistent meeting room for this project
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleCopyGuestLink}>
              <Copy className="mr-2 h-4 w-4" />
              Copy Guest Link
            </Button>
            <Button onClick={handleStartSession} disabled={createSession.isPending}>
              <Video className="mr-2 h-4 w-4" />
              {createSession.isPending ? 'Starting...' : 'Start Session'}
            </Button>
          </div>
        </div>

        {/* Guest Link Info */}
        <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm">
            <ExternalLink className="h-4 w-4 text-muted-foreground" />
            <span className="text-muted-foreground">Guest link:</span>
            <code className="text-xs bg-muted px-2 py-0.5 rounded font-mono">
              {typeof window !== 'undefined' ? `${window.location.origin}/meet/${room.slug}` : `/meet/${room.slug}`}
            </code>
            <span className="text-xs text-muted-foreground">
              — Share this with anyone to join without an account
            </span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Languages className="h-4 w-4 text-muted-foreground" />
            <span className="text-muted-foreground">Meetings are held in:</span>
            <Select
              value={roomLanguage}
              onValueChange={(v) =>
                setLanguage.mutate({ roomId: room.id, language: v as 'en' | 'ar' | 'multi' })
              }
            >
              <SelectTrigger className="h-7 w-56 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en">English</SelectItem>
                <SelectItem value="ar">Arabic (العربية)</SelectItem>
                <SelectItem value="multi">Mixed — 10 languages, no Arabic</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-xs text-muted-foreground">
              — Transcription drops speech in other languages. For Arabic/English meetings,
              pick the language most of the meeting is held in.
            </span>
          </div>
        </div>

        {/* Session History */}
        <div>
          <h3 className="text-lg font-semibold mb-3">Session History</h3>
          {sessions.length > 0 ? (
            <div className="space-y-2">
              {sessions.map((session) => (
                <Link
                  key={session.id}
                  href={`/projects/${projectId}/room?session=${session.id}`}
                  className="block"
                >
                  <div className="flex items-center gap-4 rounded-lg border p-4 transition-colors hover:bg-accent/50">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-50">
                      <Video className="h-5 w-5 text-violet-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">
                        {session.title ?? 'Untitled Session'}
                      </p>
                      <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatRelative(session.started_at)}
                        </span>
                        {session.duration_seconds && (
                          <span>
                            {Math.round(session.duration_seconds / 60)} min
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          {session.session_participants?.length ?? 0}
                        </span>
                        {session.transcript_text && (
                          <Badge variant="outline" className="text-[10px]">
                            <FileText className="mr-1 h-3 w-3" />
                            Transcript
                          </Badge>
                        )}
                      </div>
                    </div>
                    <Badge
                      variant={session.ended_at ? 'secondary' : 'default'}
                      className="text-[10px]"
                    >
                      {session.ended_at ? 'Completed' : 'Active'}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="flex items-center justify-center rounded-lg border border-dashed p-12">
              <div className="text-center">
                <Video className="h-8 w-8 mx-auto text-muted-foreground/50" />
                <p className="text-sm text-muted-foreground mt-2">
                  No sessions yet. Start one to begin meeting.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
