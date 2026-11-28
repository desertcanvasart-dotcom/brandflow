import crypto from 'crypto'

/**
 * Key format: `ab_live_` + 64 hex chars (32 random bytes). Only the SHA-256
 * hash is stored; the first 16 characters are kept as a display prefix.
 * Settings (key creation) and src/lib/agent-auth.ts (key checking) must hash
 * identically, so both go through this file.
 */
export const API_KEY_PREFIX = 'ab_live_'
export const API_KEY_PATTERN = /^ab_live_[0-9a-f]{64}$/

export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex')
}

export function generateApiKey(): { rawKey: string; keyPrefix: string; keyHash: string } {
  const rawKey = `${API_KEY_PREFIX}${crypto.randomBytes(32).toString('hex')}`
  return { rawKey, keyPrefix: rawKey.substring(0, 16), keyHash: hashApiKey(rawKey) }
}
