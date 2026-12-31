import { supabaseAdmin } from '@/lib/supabase/admin'

/**
 * The newest migration this build of the app requires.
 *
 * **Raise this in the same commit as any migration whose columns the code
 * reads.** If it is left behind, a deploy can go out ahead of its schema and
 * fail at runtime instead of at the health check — which is the failure this
 * whole mechanism exists to prevent.
 *
 * See supabase/migrations/039_schema_version.sql for why the tracking table
 * Supabase maintains cannot be used for this.
 */
export const REQUIRED_SCHEMA_VERSION = '049'

export interface SchemaCheck {
  ok: boolean
  required: string
  applied: string | null
  detail: string
}

/**
 * Only a *passing* check is remembered.
 *
 * Once the schema is known to be current it cannot go backwards under a
 * running process, so re-querying forever would just add load and let a
 * database blip flap a healthy deployment.
 *
 * Failures are deliberately not cached. A migration applied a minute after
 * boot should make the next check pass — caching the failure would keep a
 * recovered deployment refusing traffic until someone restarted it, turning a
 * two-second fix into an outage.
 */
let cachedPass: SchemaCheck | undefined

export async function checkSchemaVersion(): Promise<SchemaCheck> {
  if (cachedPass) return cachedPass

  try {
    const { data, error } = await supabaseAdmin
      .from('schema_versions')
      .select('version')
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle<{ version: string }>()

    if (error) {
      // A missing table means the database predates 039 — which is itself
      // "behind", and the honest answer is to fail rather than assume.
      return {
        ok: false,
        required: REQUIRED_SCHEMA_VERSION,
        applied: null,
        detail: `Could not read schema_versions: ${error.message}`,
      }
    }

    const applied = data?.version ?? null
    // Zero-padded numeric strings, so lexical order is version order.
    const ok = applied !== null && applied >= REQUIRED_SCHEMA_VERSION

    const result: SchemaCheck = {
      ok,
      required: REQUIRED_SCHEMA_VERSION,
      applied,
      detail: ok
        ? 'Schema is up to date'
        : `Database is behind this build: it has ${applied ?? 'no recorded version'}, ` +
          `this build requires ${REQUIRED_SCHEMA_VERSION}. Apply the outstanding migrations.`,
    }
    if (result.ok) cachedPass = result
    return result
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return {
      ok: false,
      required: REQUIRED_SCHEMA_VERSION,
      applied: null,
      detail: `Database unreachable: ${message}`,
    }
  }
}
