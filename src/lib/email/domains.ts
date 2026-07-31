import type { DomainRecords, DomainStatus } from 'resend'
import { resend } from './client'

/**
 * Resend's domains API, wrapped the same way `sendEmail` wraps sends: the SDK
 * reports failure by returning an `error` rather than throwing, so every call
 * here checks that field. A caller who acts on an unchecked result will record
 * a domain as configured when Resend never accepted it.
 *
 * Nothing calls this yet — see docs/SPEC-tenant-sending-domains.md, phase 1.
 */

/** Matches the account's existing sending region so tenant mail follows the same path as platform mail. */
const REGION = 'eu-west-1' as const

export type SendingDomainStatus = DomainStatus

export interface DomainResult {
  ok: boolean
  error: string | null
}

export interface CreatedDomain extends DomainResult {
  resendDomainId: string | null
  status: SendingDomainStatus | null
  /** The records the tenant must publish. Cached by the caller for display. */
  records: DomainRecords[]
}

export interface DomainStatusResult extends DomainResult {
  status: SendingDomainStatus | null
  records: DomainRecords[]
}

function message(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

/**
 * Register a domain for sending and return the DNS records that prove control
 * of it. Does not verify — the tenant must publish the records first.
 */
export async function createSendingDomain(domain: string): Promise<CreatedDomain> {
  try {
    const { data, error } = await resend.domains.create({ name: domain, region: REGION })

    if (error) {
      console.error('[email/domains] Create rejected:', error.message)
      return { ok: false, error: error.message, resendDomainId: null, status: null, records: [] }
    }

    return {
      ok: true,
      error: null,
      resendDomainId: data?.id ?? null,
      status: data?.status ?? null,
      records: data?.records ?? [],
    }
  } catch (err) {
    const msg = message(err, 'Failed to create sending domain')
    console.error('[email/domains] Create failed:', msg)
    return { ok: false, error: msg, resendDomainId: null, status: null, records: [] }
  }
}

/**
 * Ask Resend to re-read the tenant's DNS.
 *
 * The response reports that the check was *accepted*, not that it passed —
 * read the status separately with `getSendingDomain` rather than inferring
 * success from this call.
 */
export async function verifySendingDomain(resendDomainId: string): Promise<DomainResult> {
  try {
    const { error } = await resend.domains.verify(resendDomainId)

    if (error) {
      console.error('[email/domains] Verify rejected:', error.message)
      return { ok: false, error: error.message }
    }

    return { ok: true, error: null }
  } catch (err) {
    const msg = message(err, 'Failed to verify sending domain')
    console.error('[email/domains] Verify failed:', msg)
    return { ok: false, error: msg }
  }
}

/** Current status and records. Used by the setup screen and the daily sweep. */
export async function getSendingDomain(resendDomainId: string): Promise<DomainStatusResult> {
  try {
    const { data, error } = await resend.domains.get(resendDomainId)

    if (error) {
      console.error('[email/domains] Get rejected:', error.message)
      return { ok: false, error: error.message, status: null, records: [] }
    }

    return {
      ok: true,
      error: null,
      status: data?.status ?? null,
      records: data?.records ?? [],
    }
  } catch (err) {
    const msg = message(err, 'Failed to read sending domain')
    console.error('[email/domains] Get failed:', msg)
    return { ok: false, error: msg, status: null, records: [] }
  }
}

/**
 * Remove a domain from the Resend account.
 *
 * Must run whenever a tenant drops their domain. Abandoned domains count
 * against the account's plan quota, and a quota exhausted by dead entries
 * fails the next tenant's setup for no visible reason.
 */
export async function removeSendingDomain(resendDomainId: string): Promise<DomainResult> {
  try {
    const { error } = await resend.domains.remove(resendDomainId)

    if (error) {
      console.error('[email/domains] Remove rejected:', error.message)
      return { ok: false, error: error.message }
    }

    return { ok: true, error: null }
  } catch (err) {
    const msg = message(err, 'Failed to remove sending domain')
    console.error('[email/domains] Remove failed:', msg)
    return { ok: false, error: msg }
  }
}

/**
 * Build the From header from the stored parts.
 *
 * Kept here, next to the code that owns the domain, so the one place that
 * assembles `Name <local@domain>` is also the place that knows the format.
 * A missing angle bracket in this string is what took production email down
 * on 2026-07-30 — see docs/EMAIL-DNS.md.
 */
export function formatFromAddress(params: {
  localPart: string
  domain: string
  displayName?: string | null
}): string {
  const address = `${params.localPart}@${params.domain}`
  return params.displayName ? `${params.displayName} <${address}>` : address
}
