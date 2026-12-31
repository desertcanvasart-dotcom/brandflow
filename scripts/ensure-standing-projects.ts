/**
 * Create the standing "Ongoing content" project for one or more brands of an
 * organization, through the same ensureStandingProject the app and the agent
 * API use (src/lib/projects/standing.ts). Idempotent: an existing standing
 * project is reported, never duplicated.
 *
 * Run with:
 *   npx tsx scripts/ensure-standing-projects.ts --org t2e --brands sawa-tours,autoura            # dry run
 *   npx tsx scripts/ensure-standing-projects.ts --org t2e --brands sawa-tours,autoura --execute
 *
 * Options:
 *   --actor <email>     member who becomes created_by and roster lead
 *                       (default: the org's only active admin; refuses if
 *                       there is more than one)
 *   --env-file <file>   env file to load (default .env.local)
 *   --production        required when the env points anywhere but a local stack
 *
 * Needs migration 047 applied to the target database.
 *
 * Note: the first agent batch for a brand creates its standing project on
 * its own; this script only makes that happen ahead of time.
 */

import { readFileSync, existsSync } from 'fs'
import { resolve } from 'path'

function loadEnv(file: string) {
  if (!existsSync(file)) {
    console.error(`Missing env file: ${file}`)
    process.exit(1)
  }
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/)
    if (!m) continue
    const [, key, raw] = m
    const value = raw.replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1')
    if (!process.env[key] || process.env[key] === '') process.env[key] = value
  }
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name)
  return i > -1 ? process.argv[i + 1] : undefined
}

const REPO_ROOT = resolve(__dirname, '..')
loadEnv(resolve(REPO_ROOT, arg('--env-file') ?? '.env.local'))

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const IS_LOCAL = /127\.0\.0\.1|localhost/.test(SUPABASE_URL)
if (!IS_LOCAL && !process.argv.includes('--production')) {
  console.error(
    `NEXT_PUBLIC_SUPABASE_URL is "${new URL(SUPABASE_URL).host}" — not a local stack. Pass --production to run against it deliberately.`,
  )
  process.exit(1)
}

const ORG_SLUG = arg('--org')
const BRAND_SLUGS = (arg('--brands') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
const ACTOR_EMAIL = arg('--actor')
const EXECUTE = process.argv.includes('--execute')

if (!ORG_SLUG || BRAND_SLUGS.length === 0) {
  console.error('Usage: --org <slug> --brands <slug,slug> [--actor <email>] [--execute]')
  process.exit(1)
}

async function main() {
  const { supabaseAdmin } = await import('@/lib/supabase/admin')
  const { ensureStandingProject } = await import('@/lib/projects/standing')

  const { data: org } = await supabaseAdmin.from('organizations').select('id, name').eq('slug', ORG_SLUG!).maybeSingle()
  if (!org) throw new Error(`No organization with slug "${ORG_SLUG}"`)

  const { data: members } = await supabaseAdmin
    .from('organization_members')
    .select('user_id, role, display_name')
    .eq('organization_id', org.id)
    .eq('is_active', true)

  let actorId: string
  if (ACTOR_EMAIL) {
    const { data: users } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 })
    const user = users.users.find((u) => u.email?.toLowerCase() === ACTOR_EMAIL.toLowerCase())
    if (!user || !members?.some((m) => m.user_id === user.id)) {
      throw new Error(`${ACTOR_EMAIL} is not an active member of ${ORG_SLUG}`)
    }
    actorId = user.id
  } else {
    const admins = (members ?? []).filter((m) => m.role === 'admin')
    if (admins.length !== 1) {
      throw new Error(`${ORG_SLUG} has ${admins.length} active admins; pass --actor <email> to choose one`)
    }
    actorId = admins[0].user_id
  }
  const actorName = members?.find((m) => m.user_id === actorId)?.display_name ?? actorId

  const { data: brands } = await supabaseAdmin
    .from('brands')
    .select('id, slug, name')
    .eq('organization_id', org.id)
    .in('slug', BRAND_SLUGS)
  const missing = BRAND_SLUGS.filter((s) => !brands?.some((b) => b.slug === s))
  if (missing.length) throw new Error(`Not brands of ${ORG_SLUG}: ${missing.join(', ')}`)

  console.log(`${org.name} (${ORG_SLUG}) on ${new URL(SUPABASE_URL).host}; actor ${actorName}${EXECUTE ? '' : ' — DRY RUN'}`)

  for (const brand of brands!) {
    const { data: existing } = await supabaseAdmin
      .from('projects')
      .select('id, name')
      .eq('organization_id', org.id)
      .eq('brand_id', brand.id)
      .eq('is_standing', true)
      .maybeSingle()
    if (existing) {
      console.log(`  ${brand.slug}: exists — ${existing.name} (${existing.id})`)
      continue
    }
    if (!EXECUTE) {
      console.log(`  ${brand.slug}: would create "${brand.name} — Ongoing content"`)
      continue
    }
    const { project, created } = await ensureStandingProject(supabaseAdmin, {
      orgId: org.id,
      brandId: brand.id,
      actorId,
    })
    console.log(`  ${brand.slug}: ${created ? 'created' : 'exists'} — ${project.name} (${project.id})`)
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
