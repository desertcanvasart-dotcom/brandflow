import type { CreateEmailOptions, RequireAtLeastOne } from 'resend'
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
 * An email needs a body, and either form of body will do — the same contract
 * Resend itself enforces, so callers that only want a one-line plain-text note
 * do not have to invent an HTML wrapper for it.
 */
type EmailBody = RequireAtLeastOne<{ html: string; text: string }>

export type SendEmailParams = {
  to: string
  subject: string
  /**
   * Overrides {@link FROM_EMAIL} for tenant-branded mail.
   *
   * Must be an address on a domain verified in Resend, or the send is
   * rejected — resolve it from the org rather than constructing it inline,
   * so an unverified domain can never reach this. Omit for platform mail:
   * password reset and the marketing forms deliberately stay on the platform
   * address. See docs/SPEC-tenant-sending-domains.md.
   */
  from?: string
  /** Where a human reply should go, when that is not the sending address. */
  replyTo?: string
  attachments?: Array<{ filename: string; content: Buffer | string }>
} & EmailBody

/**
 * Send one email.
 *
 * Never throws: a failed send must not roll back whatever the caller just did,
 * and most callers are notification side effects where that would be wrong. But
 * it does report what happened, so a caller who is telling a person "we have
 * emailed them" can tell the truth instead. Silently swallowing this is how an
 * unverified sending domain went unnoticed.
 *
 * Every outbound email goes through here. Calling `resend.emails.send()`
 * directly is the mistake this function exists to prevent: the SDK reports a
 * rejected send by returning an `error` rather than throwing, so a bare
 * try/catch around it sees success and reports success while nothing is sent.
 */
export async function sendEmail(params: SendEmailParams): Promise<SendResult> {
  try {
    const { error } = await resend.emails.send({
      from: params.from ?? FROM_EMAIL,
      to: params.to,
      subject: params.subject,
      replyTo: params.replyTo,
      html: params.html,
      text: params.text,
      attachments: params.attachments,
      // Destructuring `EmailBody` loses the "at least one of these is set"
      // correlation that the parameter type already guarantees at every call
      // site, so restate it here rather than making callers prove it again.
    } as CreateEmailOptions)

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
