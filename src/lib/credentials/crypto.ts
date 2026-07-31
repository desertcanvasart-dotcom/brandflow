import crypto from 'crypto'

/**
 * AES-256-GCM for stored client credentials.
 *
 * Deliberately a separate module and a separate key from
 * lib/email/encryption.ts, which protects OAuth tokens. Sharing one key
 * across both would mean rotating it — after a leak, a departure, anything —
 * forces re-encrypting every OAuth token and every client password in the
 * same operation. Two keys make each of those a contained job.
 *
 * The server can decrypt. That is the design, not a gap: it is what lets a
 * manager reveal a password in the app at all. It also means database access
 * plus environment access reads everything, so CREDENTIALS_ENCRYPTION_KEY
 * belongs only in the deployment environment — never in the repository, never
 * in an error message, never sent to the browser.
 */

const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 12
const TAG_LENGTH = 16
const KEY_BYTES = 32

function getKey(): Buffer {
  const key = process.env.CREDENTIALS_ENCRYPTION_KEY
  if (!key) {
    throw new Error('CREDENTIALS_ENCRYPTION_KEY is not set')
  }
  const buf = Buffer.from(key, 'hex')
  // A short key would otherwise fail deep inside createCipheriv with a
  // message that does not name the variable at fault.
  if (buf.length !== KEY_BYTES) {
    throw new Error(
      `CREDENTIALS_ENCRYPTION_KEY must be ${KEY_BYTES} bytes as hex (${KEY_BYTES * 2} characters); got ${buf.length}`
    )
  }
  return buf
}

/** True when the key is present and usable — checked before offering the feature. */
export function credentialsEncryptionAvailable(): boolean {
  try {
    getKey()
    return true
  } catch {
    return false
  }
}

/** Encrypt a secret. Returns base64 of iv + tag + ciphertext. */
export function encryptSecret(plaintext: string): string {
  const iv = crypto.randomBytes(IV_LENGTH)
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv)
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64')
}

/**
 * Decrypt a stored secret.
 *
 * Throws when the ciphertext was written under a different key — GCM's auth
 * tag catches it rather than returning plausible rubbish. Callers should let
 * that surface as "could not decrypt", never as an empty password.
 */
export function decryptSecret(encryptedBase64: string): string {
  const combined = Buffer.from(encryptedBase64, 'base64')
  if (combined.length <= IV_LENGTH + TAG_LENGTH) {
    throw new Error('Stored secret is malformed')
  }

  const iv = combined.subarray(0, IV_LENGTH)
  const tag = combined.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH)
  const ciphertext = combined.subarray(IV_LENGTH + TAG_LENGTH)

  const decipher = crypto.createDecipheriv(ALGORITHM, getKey(), iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8')
}
