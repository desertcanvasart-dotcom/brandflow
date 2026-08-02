/**
 * Seed agency-wide knowledge base documents from a directory of markdown files.
 *
 * Run with:
 *   npx tsx scripts/seed-knowledge-base.ts                 # dry run (default) — parses and reports, writes nothing
 *   npx tsx scripts/seed-knowledge-base.ts --execute       # seed + poll until every doc has chunk_count > 0
 *   npx tsx scripts/seed-knowledge-base.ts --ask "..."     # run a question through the Ask Knowledge Base path
 *
 * Ingestion path: knowledgeBase.createFromText invoked through tRPC's server-side
 * caller factory — the identical production mutation (Zod validation, scope
 * consistency guard, triggerEmbedding) without the HTTP/cookie transport.
 *
 * Idempotency: matches on (organization_id, title); existing titles are SKIPPED,
 * never updated. Delete the row first if you want it re-seeded.
 *
 * Success criterion (per docs/kb-schema-findings.md): chunk_count > 0 for every
 * document. embedding_status = 'ready' is set before embedding runs and proves
 * nothing.
 */

import { readFileSync, existsSync } from 'fs'
import { join, resolve } from 'path'

// ── Env: load .env.local before any app module is imported ──────────────────
// (provider.ts reads its API key at import time, so imports must be dynamic.)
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
    // .env.local wins over inherited shell values (e.g. an empty
    // ANTHROPIC_API_KEY exported by desktop tooling)
    if (!process.env[key] || process.env[key] === '') process.env[key] = value
  }
}

const REPO_ROOT = resolve(__dirname, '..')
const envIdx = process.argv.indexOf('--env-file')
const ENV_FILE = envIdx > -1 ? process.argv[envIdx + 1] : '.env.local'
loadEnv(join(REPO_ROOT, ENV_FILE))

// Refuse to run against anything that isn't the local stack unless
// --production is passed explicitly. Production seeding must be a
// deliberate decision every single time, never a default.
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const IS_LOCAL = /127\.0\.0\.1|localhost/.test(SUPABASE_URL)
if (!IS_LOCAL && !process.argv.includes('--production')) {
  console.error(
    `NEXT_PUBLIC_SUPABASE_URL is "${new URL(SUPABASE_URL).host}" — not a local stack. Pass --production to run against it deliberately.`
  )
  process.exit(1)
}

// ── Manifest ─────────────────────────────────────────────────────────────────
const SOURCE_DIR =
  '/Users/islamhussein/Desktop/Travel Digital marketing agency/final'

type ManifestEntry = {
  file: string
  title: string
  category:
    | 'general'
    | 'sop'
    | 'seo_research'
    | 'marketing_strategy'
    | 'brand_guidelines'
  sourceType: 'sop' | 'text_note' | 'brand_guidelines'
  /** Brand name, resolved to brand_id at runtime. Absent = agency-wide (brand_id NULL). */
  brandName?: string
}

const MANIFEST: ManifestEntry[] = [
  { file: '00-START-HERE.md', title: 'Agency Operating Model', category: 'general', sourceType: 'text_note' },
  { file: '01-HOUSE-STYLE-GUIDE.md', title: 'House Style Guide', category: 'sop', sourceType: 'sop' },
  { file: '02-SERVICE-AND-SCOPE-DEFINITIONS.md', title: 'Service & Scope Definitions', category: 'sop', sourceType: 'sop' },
  { file: '03-DELIVERY-STANDARDS.md', title: 'Delivery Standards & Definition of Done', category: 'sop', sourceType: 'sop' },
  { file: '04-CORE-SOPS.md', title: 'Core SOP Library', category: 'sop', sourceType: 'sop' },
  { file: '05-ROLES-APPROVALS-AND-CADENCE.md', title: 'Roles, Approvals & Operating Cadence', category: 'sop', sourceType: 'sop' },
  { file: '06-MEASUREMENT-FRAMEWORK.md', title: 'Measurement Framework', category: 'general', sourceType: 'text_note' },
  { file: '07-AI-AGENT-POLICY.md', title: 'AI Agent Policy', category: 'sop', sourceType: 'sop' },
  { file: '08-REUSABLE-TEMPLATES.md', title: 'Reusable Templates', category: 'sop', sourceType: 'sop' },
  { file: '11-SEARCH-TERRITORY-MAP.md', title: 'Search & Topic Territory Map', category: 'seo_research', sourceType: 'text_note' },
  { file: '12-CAPACITY-MODEL.md', title: 'Capacity Model', category: 'general', sourceType: 'text_note' },
  { file: '13-RATE-CARD.md', title: 'Rate Card & Cost-to-Serve', category: 'general', sourceType: 'text_note' },
]

// Explicitly excluded, never seed: 09-BRAND-KNOWLEDGE-TEMPLATE.md (blank
// placeholder form), 10-KB-UPLOAD-MAP.md (meta-doc), README.md (meta-doc).

const PORTFOLIO_DIR =
  '/Users/islamhussein/Desktop/Travel Digital marketing agency/finals 2'

// Portfolio documents, seeded in two deliberately separate sets: the three
// agency-wide documents first, then the first-ever brand-scoped document on
// its own so a failure in the brand path stays isolated.
const PORTFOLIO_AGENCY: ManifestEntry[] = [
  { file: '01-PORTFOLIO-ARCHITECTURE.md', title: 'Portfolio Architecture', category: 'marketing_strategy', sourceType: 'text_note' },
  { file: '02-TERRITORY-REGISTER.md', title: 'Territory Register', category: 'seo_research', sourceType: 'text_note' },
  { file: '03-CROSS-BRAND-ATTRIBUTION.md', title: 'Cross-Brand Referral & Attribution', category: 'general', sourceType: 'text_note' },
]

const PORTFOLIO_SAWA: ManifestEntry[] = [
  { file: '00-SAWA-CLAIMS-CORRECTION.md', title: 'Sawa Tours — Claims Correction', category: 'brand_guidelines', sourceType: 'brand_guidelines', brandName: 'Sawa Tours' },
]

const BRANDS_DIR =
  '/Users/islamhussein/Desktop/Travel Digital marketing agency/brands'

// One brand-knowledge document per brand. Seed ONE AT A TIME (--only): four
// brand_id values in one batch is how a mis-assignment gets buried in three
// successes. The documents' [to be recorded] placeholders are deliberate
// content — no product data exists yet, and inventing it is the failure the
// draft checker exists to catch.
const BRAND_KNOWLEDGE: ManifestEntry[] = [
  { file: '04-SILLAGE-BRAND-KNOWLEDGE.md', title: 'Sillage Égypte — Brand Knowledge', category: 'brand_guidelines', sourceType: 'brand_guidelines', brandName: 'Sillage Égypte' },
  { file: '05-AFFORDEGYPT-BRAND-KNOWLEDGE.md', title: 'AffordEgypt — Brand Knowledge', category: 'brand_guidelines', sourceType: 'brand_guidelines', brandName: 'AffordEgypt' },
  { file: '06-SAWA-BRAND-KNOWLEDGE.md', title: 'Sawa Tours — Brand Knowledge', category: 'brand_guidelines', sourceType: 'brand_guidelines', brandName: 'Sawa Tours' },
  { file: '07-TRAVEL2EGYPT-BRAND-KNOWLEDGE.md', title: 'Travel2Egypt — Brand Knowledge', category: 'brand_guidelines', sourceType: 'brand_guidelines', brandName: 'Travel2Egypt' },
]

const CATALOGUE_DIR =
  '/Users/islamhussein/Desktop/Travel Digital marketing agency/catalogue'

// Product catalogues become each brand's tier-1 source of truth — the corpus
// the fact-invention checker verifies drafts against. They are seedable ONLY
// once the operator has filled them: seeding a skeleton would put
// "[to be recorded]" into the checker's reference corpus and into retrieval.
// The placeholder guard below refuses to execute while any collection
// placeholder remains.
const PRODUCT_CATALOGUE: ManifestEntry[] = [
  { file: '08-AFFORDEGYPT-PRODUCT-CATALOGUE.md', title: 'AffordEgypt — Product Catalogue', category: 'general', sourceType: 'text_note', brandName: 'AffordEgypt' },
  { file: '09-SILLAGE-PRODUCT-CATALOGUE.md', title: 'Sillage Égypte — Product Catalogue', category: 'general', sourceType: 'text_note', brandName: 'Sillage Égypte' },
  { file: '10-SAWA-PRODUCT-CATALOGUE.md', title: 'Sawa Tours — Product Catalogue', category: 'general', sourceType: 'text_note', brandName: 'Sawa Tours' },
  { file: '11-TRAVEL2EGYPT-PRODUCT-CATALOGUE.md', title: 'Travel2Egypt — Product Catalogue', category: 'general', sourceType: 'text_note', brandName: 'Travel2Egypt' },
]

const SETS: Record<string, { dir: string; entries: ManifestEntry[] }> = {
  core: { dir: SOURCE_DIR, entries: MANIFEST },
  portfolio: { dir: PORTFOLIO_DIR, entries: PORTFOLIO_AGENCY },
  sawa: { dir: PORTFOLIO_DIR, entries: PORTFOLIO_SAWA },
  brands: { dir: BRANDS_DIR, entries: BRAND_KNOWLEDGE },
  catalogue: { dir: CATALOGUE_DIR, entries: PRODUCT_CATALOGUE },
}

const PLACEHOLDER_RE = /\[to be (?:recorded|set|confirmed)[^\]]*\]/gi

const POLL_INTERVAL_MS = 2000
const POLL_TIMEOUT_MS = 120_000

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

async function main() {
  const mode = process.argv.includes('--execute')
    ? 'execute'
    : process.argv.includes('--ask')
      ? 'ask'
      : 'dry-run'

  // Dynamic imports so loadEnv above runs first.
  const { createClient } = await import('@supabase/supabase-js')
  const { chunkText } = await import('../src/lib/ai/embeddings')

  const admin = createClient(
    SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  // ── Preflight mode: read-only survey, then exit ───────────────────────────
  if (process.argv.includes('--preflight')) {
    console.log(`Host: ${new URL(SUPABASE_URL).host}`)

    const { data: allOrgs, error } = await admin
      .from('organizations')
      .select('id, name, created_at')
      .order('created_at')
    if (error) throw new Error(`organizations query failed: ${error.message}`)
    console.log(`\nOrganizations (${allOrgs?.length ?? 0}):`)
    for (const o of allOrgs ?? []) {
      const { count } = await admin
        .from('knowledge_base_documents')
        .select('id', { count: 'exact', head: true })
        .eq('organization_id', o.id)
      const { data: admins } = await admin
        .from('organization_members')
        .select('user_id, role')
        .eq('organization_id', o.id)
        .eq('role', 'admin')
      const adminLabels: string[] = []
      for (const a of admins ?? []) {
        const { data: u } = await admin.auth.admin.getUserById(a.user_id)
        adminLabels.push(u?.user?.email ?? a.user_id)
      }
      console.log(
        `  ${o.id}  "${o.name}"  kb_docs=${count ?? 0}  admins=[${adminLabels.join(', ')}]`
      )
    }

    // Structural migration checks — a select naming a column fails if the
    // migration that added it is missing.
    const checks: [string, () => PromiseLike<{ error: { message: string } | null }>][] = [
      ['017 kb table', () => admin.from('knowledge_base_documents').select('id').limit(1)],
      ['018 category/scope/chunk_count', () => admin.from('knowledge_base_documents').select('category, knowledge_scope, chunk_count, project_id, source_url').limit(1)],
      ['027 content_type/structured_data', () => admin.from('knowledge_base_documents').select('content_type, structured_data').limit(1)],
      ['028 versions/current_version', () => admin.from('knowledge_document_versions').select('id').limit(1)],
      ['032 embeddings.brand_id', () => admin.from('embeddings').select('brand_id').limit(1)],
      ['032 match_embeddings(6 args)', () => admin.rpc('match_embeddings', {
        query_embedding: JSON.stringify(new Array(1536).fill(0)),
        match_org_id: '00000000-0000-0000-0000-000000000000',
        match_threshold: 1.1,
        match_count: 1,
        filter_source_type: 'document',
        filter_brand_id: null,
      })],
    ]
    console.log('\nMigration structure:')
    for (const [label, fn] of checks) {
      const { error: e } = await fn()
      console.log(`  ${e ? 'FAIL' : 'ok  '} ${label}${e ? ` — ${e.message}` : ''}`)
    }
    const { data: sv } = await admin
      .from('schema_versions')
      .select('version')
      .order('version', { ascending: false })
      .limit(1)
    console.log(`  schema_versions max: ${sv?.[0]?.version ?? 'TABLE MISSING (pre-039)'}`)
    process.exit(0)
  }

  // ── Resolve org + user ────────────────────────────────────────────────────
  const { data: orgs, error: orgErr } = await admin
    .from('organizations')
    .select('id, name')
  if (orgErr) throw new Error(`organizations query failed: ${orgErr.message}`)
  const orgIdx = process.argv.indexOf('--org')
  const orgOverride = orgIdx > -1 ? process.argv[orgIdx + 1] : undefined
  let orgList = orgs ?? []
  if (orgOverride) orgList = orgList.filter((o) => o.id === orgOverride)
  if (orgList.length !== 1) {
    console.error(
      orgOverride
        ? `--org ${orgOverride} matched ${orgList.length} organizations. Aborting.`
        : `Expected exactly 1 organization, found ${orgs?.length ?? 0}. Re-run with --org <uuid> to pick one.`
    )
    process.exit(1)
  }
  const org = orgList[0]

  const { data: members, error: memErr } = await admin
    .from('organization_members')
    .select('user_id, role')
    .eq('organization_id', org.id)
    .eq('role', 'admin')
  if (memErr) throw new Error(`members query failed: ${memErr.message}`)
  if (!members?.length) {
    console.error('No admin member found in the org — need a real auth.users id for uploaded_by.')
    process.exit(1)
  }
  const userId = members[0].user_id

  console.log(`Target: ${SUPABASE_URL}`)
  console.log(`Org:    ${org.name} (${org.id})`)
  console.log(`User:   ${userId} (admin)\n`)

  // ── Draft mode: replicate /api/ai/draft-content (the copy surface) ────────
  if (process.argv.includes('--draft')) {
    const brief = process.argv[process.argv.indexOf('--draft') + 1]
    if (!brief) {
      console.error('Usage: --draft "brief"')
      process.exit(1)
    }
    const { streamText } = await import('ai')
    const { defaultModel } = await import('../src/lib/ai/provider')
    const { CONTENT_DRAFTER_PROMPT } = await import('../src/lib/ai/prompts')
    const { withTier1, getTier1Block, isTier1Enabled } = await import('../src/lib/ai/tier1-context')

    const t0 = Date.now()
    const block = await getTier1Block(org.id)
    const coldMs = Date.now() - t0
    const t1 = Date.now()
    await getTier1Block(org.id)
    const warmMs = Date.now() - t1
    console.log(
      `Tier 1: ${isTier1Enabled() ? 'ON' : 'OFF'}${block ? ` — ${block.length} chars (~${Math.round(block.length / 4)} tokens), fetch ${coldMs}ms cold / ${warmMs}ms cached` : ''}`
    )

    // Same shape as src/app/api/ai/draft-content/route.ts
    const genStart = Date.now()
    const result = streamText({
      model: defaultModel,
      system: await withTier1(CONTENT_DRAFTER_PROMPT, org.id),
      prompt: `Platform: general\nBrand Voice: professional\nBrand Guidelines: N/A\n\nBrief:\n${brief}`,
    })
    let out = ''
    for await (const part of result.textStream) out += part
    const usage = await result.usage
    console.log('\n--- GENERATED ---\n' + out)
    console.log(
      `\n[usage] input=${usage.inputTokens} output=${usage.outputTokens} elapsed=${Date.now() - genStart}ms`
    )
    process.exit(0)
  }

  // ── Ask mode: replicate /api/ai/ask-knowledge-base exactly ────────────────
  if (mode === 'ask') {
    const q = process.argv[process.argv.indexOf('--ask') + 1]
    if (!q) {
      console.error('Usage: --ask "question"')
      process.exit(1)
    }
    const { searchSimilar, MATCH_THRESHOLD } = await import('../src/lib/ai/embedding-service')
    const { streamText } = await import('ai')
    const { defaultModel } = await import('../src/lib/ai/provider')
    const { KB_QA_PROMPT } = await import('../src/lib/ai/prompts')
    const { getTier1Block, isTier1Enabled } = await import('../src/lib/ai/tier1-context')

    // Same parameters as src/app/api/ai/ask-knowledge-base/route.ts
    // (--threshold overrides the route's 0.6 for diagnosis only;
    //  --brand <uuid> applies the same brand filter the route passes:
    //  that brand's rows PLUS agency rows with brand_id NULL)
    const thIdx = process.argv.indexOf('--threshold')
    const threshold = thIdx > -1 ? Number(process.argv[thIdx + 1]) : MATCH_THRESHOLD
    const brIdx = process.argv.indexOf('--brand')
    const askBrand = brIdx > -1 ? process.argv[brIdx + 1] : undefined
    const results = await searchSimilar({
      orgId: org.id,
      query: q,
      sourceType: 'document',
      limit: 8,
      threshold,
      brandId: askBrand,
    })
    console.log(`Brand filter: ${askBrand ?? 'none (org-wide)'}`)

    const t0 = Date.now()
    const tier1 = await getTier1Block(org.id)
    const coldMs = Date.now() - t0
    const t1 = Date.now()
    await getTier1Block(org.id)
    const warmMs = Date.now() - t1

    console.log(`Question: ${q}`)
    console.log(
      `Tier 1: ${isTier1Enabled() ? 'ON' : 'OFF'}${tier1 ? ` — ${tier1.length} chars (~${Math.round(tier1.length / 4)} tokens), fetch ${coldMs}ms cold / ${warmMs}ms cached` : ''}`
    )
    console.log(`Matched chunks: ${results.length}`)
    if (results.length === 0 && !tier1) {
      console.log(
        'ROUTE WOULD RETURN: "I couldn\'t find any relevant information in your knowledge base…"'
      )
      process.exit(0)
    }

    const { data: docs } = await admin
      .from('knowledge_base_documents')
      .select('id, title')
      .in('id', [...new Set(results.map((r) => r.source_id))])
    const titleOf = new Map((docs ?? []).map((d) => [d.id, d.title]))

    for (const [i, r] of results.entries()) {
      console.log(
        `\n  [${i + 1}] ${titleOf.get(r.source_id) ?? '?'} — ${(r.similarity * 100).toFixed(0)}% match:\n${r.chunk_text.split('\n').map((l) => '  | ' + l).join('\n')}`
      )
    }

    const contextChunks =
      results.length > 0
        ? results
            .map((r, i) => {
              const title = titleOf.get(r.source_id) ?? 'Unknown Document'
              return `[Source ${i + 1}] "${title}" (${Math.round(r.similarity * 100)}% match):\n${r.chunk_text}`
            })
            .join('\n\n---\n\n')
        : 'No knowledge base passages matched this query.'

    let streamError: string | null = null
    const genStart = Date.now()
    const result = streamText({
      model: defaultModel,
      system: tier1 ? `${KB_QA_PROMPT}\n\n${tier1}` : KB_QA_PROMPT,
      prompt: `--- KNOWLEDGE BASE CONTEXT ---\n${contextChunks}\n\n--- USER QUESTION ---\n${q}`,
      onError: ({ error }) => {
        streamError = error instanceof Error ? error.message : String(error)
      },
    })
    let answer = ''
    for await (const part of result.textStream) answer += part
    if (streamError) {
      console.log(`\n--- ANSWER SYNTHESIS FAILED (retrieval above still valid) ---\n${streamError}`)
    } else {
      const usage = await result.usage
      console.log('\n--- ANSWER ---\n' + answer)
      console.log(
        `\n[usage] input=${usage.inputTokens} output=${usage.outputTokens} elapsed=${Date.now() - genStart}ms`
      )
    }
    process.exit(0)
  }

  // ── Select document set, resolve brands, read + validate files ────────────
  const setIdx = process.argv.indexOf('--set')
  const setName = setIdx > -1 ? process.argv[setIdx + 1] : 'core'
  const baseSet = SETS[setName]
  if (!baseSet) {
    console.error(`Unknown --set "${setName}". Valid: ${Object.keys(SETS).join(', ')}`)
    process.exit(1)
  }
  // --only <file-substring> narrows a set to a single document for
  // one-at-a-time runs.
  const onlyIdx = process.argv.indexOf('--only')
  const only = onlyIdx > -1 ? process.argv[onlyIdx + 1] : undefined
  const docSet = only
    ? { dir: baseSet.dir, entries: baseSet.entries.filter((e) => e.file.includes(only)) }
    : baseSet
  if (only && docSet.entries.length !== 1) {
    console.error(`--only "${only}" matched ${docSet.entries.length} entries in set "${setName}". Aborting.`)
    process.exit(1)
  }

  // Resolve brand names to UUIDs within the target org. Exact-name match,
  // exactly one row, or abort — a guessed brand is a broken scope boundary.
  const brandIds = new Map<string, string>()
  for (const name of new Set(docSet.entries.flatMap((e) => (e.brandName ? [e.brandName] : [])))) {
    const { data: bs, error: bErr } = await admin
      .from('brands')
      .select('id, name')
      .eq('organization_id', org.id)
      .eq('name', name)
    if (bErr) throw new Error(`brand lookup failed: ${bErr.message}`)
    if (!bs || bs.length !== 1) {
      console.error(`Brand "${name}": expected exactly 1 match in org, found ${bs?.length ?? 0}. Aborting.`)
      process.exit(1)
    }
    brandIds.set(name, bs[0].id)
    console.log(`Brand "${name}" resolved to ${bs[0].id}`)
  }

  const docs = docSet.entries.map((m) => {
    const path = join(docSet.dir, m.file)
    if (!existsSync(path)) {
      console.error(`MISSING FILE: ${path} — stopping, no substitutions.`)
      process.exit(1)
    }
    const text = readFileSync(path, 'utf8') // verbatim — no reformatting
    return { ...m, text, chars: text.length, estChunks: chunkText(text).length }
  })

  // Placeholder guard: catalogue documents are collection instruments until
  // filled. Executing with placeholders present would seed "[to be recorded]"
  // as tier-1 reference content. --allow-gaps overrides deliberately (e.g. a
  // partially-complete catalogue whose completion gate has been consciously
  // waived) — never by default.
  if (setName === 'catalogue' && mode === 'execute' && !process.argv.includes('--allow-gaps')) {
    for (const d of docs) {
      const placeholders = d.text.match(PLACEHOLDER_RE) ?? []
      if (placeholders.length > 0) {
        console.error(
          `REFUSING to seed "${d.title}": ${placeholders.length} collection placeholder(s) remain (first: ${placeholders[0]}). Fill the catalogue or pass --allow-gaps deliberately.`
        )
        process.exit(1)
      }
    }
  }

  console.log(`Mode: ${mode.toUpperCase()}  Set: ${setName}\n`)
  console.log(
    'File'.padEnd(42) + 'Title'.padEnd(42) + 'Category'.padEnd(20) + 'Scope'.padEnd(14) + 'Chars'.padStart(7) + 'Chunks'.padStart(8)
  )
  for (const d of docs) {
    console.log(
      d.file.padEnd(42) + d.title.padEnd(42) + d.category.padEnd(20) + (d.brandName ?? 'agency').padEnd(14) + String(d.chars).padStart(7) + String(d.estChunks).padStart(8)
    )
  }
  console.log(
    `\n${docs.length} documents, ${docs.reduce((s, d) => s + d.chars, 0)} chars, ~${docs.reduce((s, d) => s + d.estChunks, 0)} chunks total`
  )

  if (mode === 'dry-run') {
    console.log('\nDry run — nothing written. Re-run with --execute to seed.')
    process.exit(0)
  }

  // ── Execute: build the production tRPC caller ─────────────────────────────
  const { createCallerFactory } = await import('../src/trpc/init')
  const { knowledgeBaseRouter } = await import('../src/trpc/routers/knowledge-base')

  const { data: userData, error: userErr } =
    await admin.auth.admin.getUserById(userId)
  if (userErr || !userData?.user) {
    throw new Error(`Could not load auth user ${userId}: ${userErr?.message}`)
  }

  // Context shaped like createTRPCContext's return. ctx.supabase here is the
  // service-role client (bypasses RLS); the acting member is an org admin, so
  // effective permissions are not wider than the real route grants them.
  const ctx = {
    supabase: admin,
    user: userData.user,
    orgId: org.id,
    userRole: 'admin',
    isSuperAdmin: false,
  }
  const caller = createCallerFactory(knowledgeBaseRouter)(
    ctx as never
  )

  // Idempotency: existing titles in this org are skipped.
  const { data: existing } = await admin
    .from('knowledge_base_documents')
    .select('title')
    .eq('organization_id', org.id)
  const existingTitles = new Set((existing ?? []).map((r) => r.title))

  const failures: { title: string; reason: string }[] = []
  const seeded: string[] = []
  const skipped: string[] = []

  for (const d of docs) {
    if (existingTitles.has(d.title)) {
      console.log(`SKIP  ${d.title} — already exists`)
      skipped.push(d.title)
      continue
    }
    const brandId = d.brandName ? brandIds.get(d.brandName) : undefined
    try {
      const row = await caller.createFromText({
        title: d.title,
        text: d.text,
        sourceType: d.sourceType,
        category: d.category,
        // Brand entries go through the same checkScopeConsistency guard the
        // UI uses: scope 'brand' requires brandId, 'agency' forbids it.
        knowledgeScope: brandId ? 'brand' : 'agency',
        ...(brandId ? { brandId } : {}),
      })

      // Embedding is fire-and-forget in-process; poll this doc's chunk_count
      // before moving on so failures are attributable and nothing races.
      const deadline = Date.now() + POLL_TIMEOUT_MS
      let chunks = 0
      while (Date.now() < deadline) {
        const { data: check } = await admin
          .from('knowledge_base_documents')
          .select('chunk_count')
          .eq('id', row.id)
          .single()
        chunks = check?.chunk_count ?? 0
        if (chunks > 0) break
        await sleep(POLL_INTERVAL_MS)
      }

      if (chunks > 0) {
        console.log(`OK    ${d.title} — ${chunks} chunks`)
        seeded.push(d.title)
        // Brand-scoped docs: every embeddings row must carry the same
        // brand_id (stamped by the trg_set_embedding_brand DB trigger). A
        // NULL brand_id on any row is a broken scope boundary — that chunk
        // would surface in every brand's retrieval.
        if (brandId) {
          const { data: embRows, error: embErr } = await admin
            .from('embeddings')
            .select('brand_id')
            .eq('source_type', 'document')
            .eq('source_id', row.id)
          if (embErr) {
            failures.push({ title: d.title, reason: `embeddings check query failed: ${embErr.message}` })
          } else {
            const total = embRows?.length ?? 0
            const mismatched = (embRows ?? []).filter((r) => r.brand_id !== brandId).length
            console.log(`      embeddings brand check: ${total} rows, ${mismatched} with wrong/NULL brand_id`)
            if (mismatched > 0 || total === 0) {
              failures.push({ title: d.title, reason: `scope boundary broken: ${mismatched}/${total} embedding rows lack brand_id ${brandId}` })
            }
          }
        }
      } else {
        console.log(`FAIL  ${d.title} — chunk_count still 0 after ${POLL_TIMEOUT_MS / 1000}s`)
        failures.push({ title: d.title, reason: `chunk_count 0 after ${POLL_TIMEOUT_MS / 1000}s (embedding never landed)` })
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err)
      console.log(`FAIL  ${d.title} — ${reason}`)
      failures.push({ title: d.title, reason })
    }
  }

  // ── Verification ──────────────────────────────────────────────────────────
  console.log('\n── Verification ──')
  const { data: rows, error: verErr } = await admin
    .from('knowledge_base_documents')
    .select('title, category, brand_id, extracted_text, word_count, chunk_count, embedding_status')
    .eq('organization_id', org.id)
    .order('created_at')
  if (verErr) throw new Error(`verification query failed: ${verErr.message}`)

  console.log(
    'Title'.padEnd(42) + 'Category'.padEnd(16) + 'brand_id'.padEnd(10) + 'Chars'.padStart(7) + 'Chunks'.padStart(8) + '  status'
  )
  for (const r of rows ?? []) {
    console.log(
      r.title.padEnd(42) +
        r.category.padEnd(20) +
        (r.brand_id === null ? 'NULL' : r.brand_id.slice(0, 8)).padEnd(10) +
        String(r.extracted_text?.length ?? 0).padStart(7) +
        String(r.chunk_count).padStart(8) +
        `  ${r.embedding_status}`
    )
  }

  const withChunks = (rows ?? []).filter((r) => r.chunk_count > 0).length
  const nonNullBrand = (rows ?? []).filter((r) => r.brand_id !== null).length
  const stats = await caller.getStats()

  const expectedBrandRows = docSet.entries.filter((e) => e.brandName).length
  console.log(`\nDocuments in table: ${rows?.length ?? 0} (this set: ${docs.length})`)
  console.log(`Documents with chunk_count > 0: ${withChunks} of ${rows?.length ?? 0}`)
  console.log(`Rows with non-NULL brand_id: ${nonNullBrand} (this set adds: ${expectedBrandRows})`)
  console.log(`Dashboard getStats(): docs=${stats.totalDocs} words=${stats.totalWords} segments=${stats.totalChunks}`)
  if (skipped.length) console.log(`Skipped (already existed): ${skipped.join(', ')}`)

  if (failures.length) {
    console.log(`\nFAILED RUN — ${failures.length} document(s) did not index:`)
    for (const f of failures) console.log(`  - ${f.title}: ${f.reason}`)
    process.exit(1)
  }
  console.log('\nAll seeded documents indexed successfully.')
  process.exit(0)
}

main().catch((err) => {
  console.error('Fatal:', err)
  process.exit(1)
})
