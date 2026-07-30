import { resend } from './client'

/**
 * The address every outbound email is sent from.
 *
 * The domain here must be verified in Resend or the send is rejected — which
 * is silent, because failures below are logged rather than thrown. The default
 * previously pointed at agencybeats.app, a domain that is not verified and does
 * not exist in the Resend account, so every email that relied on the fallback
 * failed to leave the building.
 *
 * Exported so the routes that call Resend directly use the same value rather
 * than repeating a literal that can drift out of sync again.
 */
export const FROM_EMAIL =
  process.env.EMAIL_FROM ?? 'Agency Beats <noreply@agencybeats.com>'

export interface SendResult {
  delivered: boolean
  error: string | null
}

/**
 * Send one email.
 *
 * Never throws: a failed send must not roll back whatever the caller just did,
 * and most callers are notification side effects where that would be wrong. But
 * it does report what happened, so a caller who is telling a person "we have
 * emailed them" can tell the truth instead. Silently swallowing this is how an
 * unverified sending domain went unnoticed.
 */
export async function sendEmail(params: {
  to: string
  subject: string
  html: string
  attachments?: Array<{ filename: string; content: Buffer | string }>
}): Promise<SendResult> {
  try {
    const { error } = await resend.emails.send({
      from: FROM_EMAIL,
      to: params.to,
      subject: params.subject,
      html: params.html,
      attachments: params.attachments,
    })

    if (error) {
      console.error('[email] Rejected by provider:', error.message)
      return { delivered: false, error: error.message }
    }

    return { delivered: true, error: null }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to send email'
    console.error('[email] Failed to send:', message)
    return { delivered: false, error: message }
  }
}
