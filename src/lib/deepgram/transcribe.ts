import { getDeepgramClient } from './client'

interface TranscriptResult {
  transcript: string
  paragraphs: Array<{ text: string; start: number; end: number; speaker?: string }>
}

/**
 * What language the recording is in — a per-room choice, because Deepgram
 * has to be told and guesses badly when it is not.
 *
 * Left unset, transcription assumed English and silently DROPPED whatever
 * was not: a real 13-minute meeting held mostly in Arabic came back as 648
 * characters of its English fragments, with no error anywhere.
 *
 * 'multi' is nova-3's true code-switching mode, but its set is ten languages
 * (en/es/fr/de/hi/ru/pt/ja/it/nl) and Arabic is not among them — Arabic is a
 * monolingual model (checked against Deepgram's changelog 2026-01-27, which
 * announces exactly that). An Arabic/English meeting therefore has no
 * perfect setting today: 'ar' keeps the Arabic and mangles the English
 * islands, the reverse of the default. Whisper-class models mix the two but
 * cannot diarize, and losing speakers costs more than it buys.
 */
export type TranscriptionLanguage = 'en' | 'ar' | 'multi'

export async function transcribeAudio(
  audioUrl: string,
  language: TranscriptionLanguage = 'en',
): Promise<TranscriptResult> {
  const { result, error } = await getDeepgramClient().listen.prerecorded.transcribeUrl(
    { url: audioUrl },
    {
      model: 'nova-3',
      language,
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
