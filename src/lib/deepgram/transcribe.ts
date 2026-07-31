import { getDeepgramClient } from './client'

interface TranscriptResult {
  transcript: string
  paragraphs: Array<{ text: string; start: number; end: number; speaker?: string }>
}

export async function transcribeAudio(audioUrl: string): Promise<TranscriptResult> {
  const { result, error } = await getDeepgramClient().listen.prerecorded.transcribeUrl(
    { url: audioUrl },
    {
      model: 'nova-2',
      smart_format: true,
      paragraphs: true,
      diarize: true,
    }
  )

  if (error) throw new Error(`Transcription failed: ${error.message}`)

  const transcript = result.results?.channels?.[0]?.alternatives?.[0]?.transcript ?? ''
  const paragraphData = result.results?.channels?.[0]?.alternatives?.[0]?.paragraphs?.paragraphs ?? []

  const paragraphs = paragraphData.map((p) => ({
    text: p.sentences?.map((s) => s.text).join(' ') ?? '',
    start: p.start ?? 0,
    end: p.end ?? 0,
    // diarize:true is already set above, and the transcript viewer renders a
    // speaker label per segment — dropping this field left that label blank.
    speaker: typeof p.speaker === 'number' ? `Speaker ${p.speaker + 1}` : undefined,
  }))

  return { transcript, paragraphs }
}
