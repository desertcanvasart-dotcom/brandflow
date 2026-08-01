# Knowledge Base — Schema & Ingestion Findings

Reconnaissance report ahead of bulk content seeding. All statements below were verified
against the code at commit `34f323e` unless marked otherwise. Line numbers refer to the
files as of this commit.

---

## 1. Summary

The Knowledge Base ("Agency Intelligence Hub") is a per-organization document store backed
by a single Postgres table, `knowledge_base_documents`, whose full text lives in an
`extracted_text` column and is chunked (~1,000 chars, 100-char overlap) and embedded with
OpenAI `text-embedding-3-small` into a shared pgvector `embeddings` table. Content enters
through four tRPC mutations (`upload`, `createFromText`, `createStructured`,
`importFromUrl`); each inserts the row synchronously and then fires embedding as an
**in-process fire-and-forget promise — there is no queue, and `embedding_status = 'ready'`
means "text extracted", not "indexed"**. Retrieval (`Ask Knowledge Base` and every other AI
tool) goes through the `match_embeddings` SQL function, which isolates by `organization_id`
and by `brand_id` — a document's `brand_id` (not its `knowledge_scope` label) is what
actually controls which brands' AI can read it, with `brand_id NULL` meaning "readable for
every brand". The thing most likely to go wrong during bulk seeding is inserting rows that
*look* successful (they appear in the list and the Documents count) but were never embedded
— either because the seeding process exited before the fire-and-forget promise finished, or
because rows were inserted directly into the database, which bypasses embedding entirely;
in both cases `chunk_count` stays 0 and the AI can't see the content.

## 2. Recommended ingestion path

**Use `knowledgeBase.createFromText`** (tRPC mutation,
[knowledge-base.ts:270](src/trpc/routers/knowledge-base.ts:270)) for the ~15 markdown
documents. Reasons:

- It is the exact production path for pasted text: it validates category/scope with the
  same Zod enums and the `checkScopeConsistency` guard, computes `word_count`, sets
  `organization_id`/`uploaded_by` from the session, stores the markdown raw in
  `extracted_text`, and triggers chunking + embedding + the `chunk_count` update.
- Markdown needs no file handling — no R2 upload, no extraction round-trip, no
  `NEXT_PUBLIC_APP_URL` self-fetch (those apply only to the `upload` path).
- The scope-consistency guard is the only thing preventing the known footgun of a
  "brand"-labelled document with `brand_id NULL` silently becoming agency-wide.

Practical caveats for a script using it: the endpoint is
`POST /api/trpc/knowledgeBase.createFromText` with a superjson-wrapped body, and auth is
**cookie-based** (`@supabase/ssr` reads Supabase auth cookies in
[server.ts / init.ts:6-17](src/trpc/init.ts:6); a bare `Authorization` header is not read).
A seeding script must sign in as a real org member and present the session as cookies —
or drive the UI. Also: because embedding is fire-and-forget *server-side*, pause between
calls and verify `chunk_count > 0` per document afterwards rather than trusting the
mutation response.

**Second-best: direct DB insert (service role) + `POST /api/admin/reindex-embeddings`
with `{"sourceType": "document"}`**
([reindex-embeddings/route.ts:205-224](src/app/api/admin/reindex-embeddings/route.ts:205)).
This works — the reindex route re-embeds every document with `embedding_status='ready'`
and non-null `extracted_text`, and `upsertEmbeddings` deletes-then-reinserts so it is
idempotent and also fixes `chunk_count`. It loses because: it requires a super-admin JWT;
it re-embeds *every* existing ready document in all orgs (fine at today's scale, wasteful
later); the direct insert bypasses Zod validation entirely (any `category` string, any
inconsistent scope/brand combination would be accepted); and you must supply
`word_count`, `uploaded_by` (a real `auth.users` id), and every default yourself.

## 3. Findings

### 3.1 Stack and layout

Verified:

- **Framework**: Next.js 15.5.12, App Router, Turbopack ([package.json](package.json)).
  React 19, TypeScript 5.
- **API layer**: tRPC 11 with superjson transformer
  ([init.ts:19-21](src/trpc/init.ts:19)), plus plain Next.js route handlers under
  `src/app/api/` for streaming/AI/upload endpoints.
- **Database**: Supabase Postgres with pgvector. **No ORM** — `@supabase/supabase-js`
  query builder throughout; types generated into
  [database.ts](src/types/database.ts).
- **Auth**: Supabase Auth. `organization_id` and `user_role` ride in the JWT
  `app_metadata` (custom access token hook, migration
  [003](supabase/migrations/003_custom_access_token_hook.sql)), read in
  [init.ts:13-14](src/trpc/init.ts:13).
- **File storage**: Cloudflare R2 via AWS S3 SDK presigned PUTs
  ([presign.ts](src/lib/r2/presign.ts)).
- **Embeddings**: OpenAI `text-embedding-3-small` (1536 dims) via Vercel AI SDK
  ([embeddings.ts:4-5](src/lib/ai/embeddings.ts:4)).
- **Hosting**: Railway ([railway.toml](railway.toml)); production is agencybeats.com on
  Supabase project `amrygvcpgeskrjaeijsr`. Local dev is a Docker Supabase stack (not
  running at the time of this report).

KB feature layout:

| Piece | Path |
|---|---|
| Page | [src/app/(dashboard)/knowledge-base/page.tsx](src/app/(dashboard)/knowledge-base/page.tsx) |
| Components | `src/components/knowledge-base/` (upload dialog, list, stats bar, ask, suggested uploads, CSV/HubSpot import, versions, sharing) |
| tRPC router | [src/trpc/routers/knowledge-base.ts](src/trpc/routers/knowledge-base.ts) |
| API routes | `src/app/api/ai/{ask-knowledge-base,extract-document-text,extract-url}`, `src/app/api/knowledge-base/{auto-fill,import-csv}`, `src/app/api/admin/reindex-embeddings`, `src/app/api/upload/presign` |
| Embedding libs | [embedding-triggers.ts](src/lib/ai/embedding-triggers.ts), [embedding-service.ts](src/lib/ai/embedding-service.ts), [embeddings.ts](src/lib/ai/embeddings.ts) |
| Migrations | [017](supabase/migrations/017_knowledge_base.sql), [018](supabase/migrations/018_knowledge_base_v2.sql), [027](supabase/migrations/027_kb_custom_forms.sql), [028](supabase/migrations/028_kb_advanced_features.sql), [032](supabase/migrations/032_embeddings_brand_scope.sql); embeddings table itself in [005](supabase/migrations/005_phase2_meetings.sql:113) |
| Types | [database.ts](src/types/database.ts), [kb-forms.ts](src/types/kb-forms.ts), [enums.ts](src/types/enums.ts) |
| Public share page | [src/app/(public)/kb/share/[slug]/page.tsx](src/app/(public)/kb/share/[slug]/page.tsx) |

### 3.2 The knowledge document model

Table **`knowledge_base_documents`**; TypeScript row type
`Database['public']['Tables']['knowledge_base_documents']['Row']`
([database.ts](src/types/database.ts)). Built up across migrations 017 → 018 → 027 → 028.
Full verbatim DDL in §4; consolidated field list:

| Field | Type | Null / default | Purpose |
|---|---|---|---|
| `id` | UUID PK | `uuid_generate_v4()` | DB-generated UUID (not cuid, not app-supplied) |
| `organization_id` | UUID FK → organizations | NOT NULL, cascade | Tenant |
| `brand_id` | UUID FK → brands | NULL, cascade | **The real scope control.** NULL = readable by every brand |
| `project_id` | UUID FK → projects | NULL, `ON DELETE SET NULL` | Project-scoped knowledge (018) |
| `title` | TEXT | NOT NULL | Display title |
| `description` | TEXT | NULL | Optional blurb |
| `file_url` / `file_name` / `file_size` / `mime_type` | TEXT/TEXT/BIGINT/TEXT | NULL | R2 file metadata; all NULL for pasted text |
| `extracted_text` | TEXT | NULL | **The document body.** Full raw text; what gets chunked |
| `word_count` | INTEGER | default 0 | App-computed at write time (`text.split(/\s+/)`) |
| `embedding_status` | TEXT + CHECK | NOT NULL, `'processing'` | `processing` \| `ready` \| `failed` \| `no_text` — see §3.4 caveat |
| `source_type` | TEXT + CHECK | NOT NULL, `'uploaded_file'` | `uploaded_file` \| `pasted_text` \| `url_import` \| `brand_guidelines` \| `sop` \| `text_note` |
| `source_url` | TEXT | NULL | Origin URL for `url_import` |
| `category` | TEXT | NOT NULL, `'general'` | Filing category — Zod-enforced only, no DB CHECK (§3.3) |
| `knowledge_scope` | TEXT | NOT NULL, `'brand'` | `agency` \| `brand` \| `project` label — Zod-enforced only, no DB CHECK |
| `chunk_count` | INTEGER | NOT NULL, 0 | Denormalized count of embedding rows; written by `upsertEmbeddings` |
| `content_type` | TEXT | NULL | Structured-form discriminator: `persona` \| `strategy` \| `competitor` \| `campaign` \| `sop` (Zod enum, [knowledge-base.ts:322](src/trpc/routers/knowledge-base.ts:322)) |
| `structured_data` | JSONB | default `'{}'` | Form field data for structured docs |
| `error_message` | TEXT | NULL | Extraction/embedding failure detail |
| `auto_fill_source` / `auto_fill_source_url` | TEXT | NULL | AI auto-fill audit trail (028) |
| `current_version` | INTEGER | default 1 | Version counter (028) |
| `last_edited_by` | UUID FK → auth.users | NULL | (028) |
| `last_edited_at` | TIMESTAMPTZ | NULL | (028) |
| `is_public`, `public_slug` (UNIQUE), `public_expires_at`, `public_password_hash`, `public_view_count` | — | see DDL | Public share links (028) |
| `uploaded_by` | UUID FK → auth.users | NOT NULL | Creator — **must be a real auth.users id** |
| `created_at` / `updated_at` | TIMESTAMPTZ | NOT NULL, `NOW()` | `updated_at` maintained by `set_updated_at` trigger ([017:48-51](supabase/migrations/017_knowledge_base.sql:48)) |

- **No soft delete.** `delete` is a hard DELETE ([knowledge-base.ts:812-827](src/trpc/routers/knowledge-base.ts:812)); embeddings are cleaned up by fire-and-forget `triggerEmbeddingDeletion`.
- **Unique constraints**: only `public_slug`. **Duplicate titles are allowed** — no constraint, no app check.
- **Indexes**: `(organization_id, brand_id)`, `embedding_status`, `created_at DESC` (017); `category`, `knowledge_scope`, partial on `project_id` (018); `content_type` (027); partial on `public_slug WHERE is_public` (028).
- **Relations inward**: `knowledge_document_versions.document_id` (cascade; UNIQUE `(document_id, version_number)`), `kb_document_locks.document_id` (cascade), and `embeddings` rows linked *logically* via `(source_type='document', source_id=id)` — no FK, cleanup is application-side.

### 3.3 Scope and categorisation

- **Scope is two things**, and they can disagree:
  1. `brand_id` (nullable FK) — the **enforced** scope. `match_embeddings` returns rows
     where `brand_id = <asking brand> OR brand_id IS NULL`
     ([032:237-241](supabase/migrations/032_embeddings_brand_scope.sql:237)). The
     embeddings row's `brand_id` is derived by a DB `BEFORE INSERT` trigger from the
     document's `brand_id` ([032:161-179](supabase/migrations/032_embeddings_brand_scope.sql:161)).
  2. `knowledge_scope` text label (`agency`/`brand`/`project`) — a **filing label**; the
     library list filter is its only consumer. The long comment at
     [knowledge-base.ts:33-47](src/trpc/routers/knowledge-base.ts:33) states this
     explicitly.
  All four create mutations run `checkScopeConsistency`
  ([knowledge-base.ts:48-84](src/trpc/routers/knowledge-base.ts:48)): `agency` must have
  no `brandId`; `brand`/`project` must have one; `project` also needs `projectId`. When no
  label is supplied, `resolveKnowledgeScope` derives it from the brand assignment
  ([knowledge-base.ts:91-93](src/trpc/routers/knowledge-base.ts:91)).
- **"All brands" stores**: `knowledge_scope = 'agency'`, `brand_id = NULL`,
  `project_id = NULL`.
- **Category** is a plain TEXT column. The permitted values are a **hardcoded Zod enum**
  ([knowledge-base.ts:12-21](src/trpc/routers/knowledge-base.ts:12)):
  `general`, `brand_guidelines`, `marketing_strategy`, `campaign_history`,
  `seo_research`, `competitor_analysis`, `customer_personas`, `sop` — duplicated as UI
  option lists in [page.tsx:23-33](src/app/(dashboard)/knowledge-base/page.tsx:23) and
  [kb-upload-dialog.tsx:84](src/components/knowledge-base/kb-upload-dialog.tsx:84). The
  DB has **no CHECK constraint on category**, so a direct insert can store anything, but
  the API rejects values outside the enum and the UI won't filter on them. Adding a
  category requires a code change (three places).
- **Discrepancy with the UI description in the brief**: the eight tiles you see
  ("Brand Guidelines … Service & Scope Definitions") are **suggested-upload cards**, not
  the category list ([kb-suggested-uploads.tsx:37-105](src/components/knowledge-base/kb-suggested-uploads.tsx:37)).
  They map onto the real enum: House Style Guide → `general`, Delivery Standards → `sop`,
  Service & Scope Definitions → `general`; the five brand tiles map 1:1 to their
  same-named categories. The cards disappear once an org has ≥ 3 documents
  ([kb-suggested-uploads.tsx:111](src/components/knowledge-base/kb-suggested-uploads.tsx:111)).
  `seo_research` exists as a category but has no tile. Trust the enum.
- **Taxonomy not exposed in the main list UI**: `content_type` + `structured_data`
  (structured forms with per-field embedding), version history (`current_version`,
  versions table), public-sharing fields, auto-fill audit fields, `source_url`. There are
  no tags, no status/review-date workflow, no owner beyond `uploaded_by`.

### 3.4 Content storage and the ingestion pipeline

- **Body lives in `extracted_text`** on the document row itself. Uploaded originals live
  in R2 (URL only in `file_url`); pasted/URL/structured content has no file at all.
- **Format**: plain text. Markdown is stored **raw** and never rendered as markdown in the
  KB UI; it is chunked as-is, so markdown is fine (headings even help chunk boundaries).
  Accepted uploads: `.pdf,.txt,.md,.csv`
  ([kb-upload-dialog.tsx:74](src/components/knowledge-base/kb-upload-dialog.tsx:74));
  extraction supports `application/pdf` (pdf-parse), `text/plain`, `text/markdown`,
  `text/csv` ([extract-document-text/route.ts:33-49](src/app/api/ai/extract-document-text/route.ts:33)).
  Structured docs flatten JSONB to `"label: value"` lines via `stringifyForEmbedding`
  ([embedding-triggers.ts:89-124](src/lib/ai/embedding-triggers.ts:89)).
- **Full path for "Add Knowledge" (text tab)** — every step verified:
  1. Dialog calls `trpc.knowledgeBase.createFromText`
     ([kb-upload-dialog.tsx:287](src/components/knowledge-base/kb-upload-dialog.tsx:287)).
  2. Mutation computes `word_count`, INSERTs the row with `embedding_status: 'ready'`
     ([knowledge-base.ts:286-305](src/trpc/routers/knowledge-base.ts:286)).
  3. `triggerEmbedding(orgId, 'document', id, text)` — **fire-and-forget `void` promise**,
     errors only logged ([embedding-triggers.ts:9-21](src/lib/ai/embedding-triggers.ts:9)).
  4. `upsertEmbeddings` deletes old rows for the source, `chunkText`s, calls OpenAI
     `embedMany`, bulk-inserts into `embeddings`, then updates the document's
     `chunk_count` ([embedding-service.ts:14-57](src/lib/ai/embedding-service.ts:14)).
  5. DB trigger `trg_set_embedding_brand` stamps each embedding row's `brand_id` from the
     document ([032:175-179](supabase/migrations/032_embeddings_brand_scope.sql:175)).
  For file uploads the same flow is preceded by: presign
  ([upload/presign/route.ts](src/app/api/upload/presign/route.ts)) → browser PUTs to R2 →
  `knowledgeBase.upload` inserts with `embedding_status: 'processing'`, then server
  fetches `/api/ai/extract-document-text` (a self-call via `NEXT_PUBLIC_APP_URL`,
  [knowledge-base.ts:211-215](src/trpc/routers/knowledge-base.ts:211)), updates the row to
  `ready`, then triggers embedding.
- **Synchronous vs queued**: the insert is synchronous; embedding is neither — it is an
  untracked in-process promise. **There is no queue, no job table, no retry.** Two
  consequences, both verified in code:
  - `embedding_status = 'ready'` is set **before** embedding runs and is never touched by
    the embedding step. "Ready" means "text extracted", not "indexed".
  - The only failure signals are a server console log and `chunk_count` remaining 0. The
    `retry` mutation only accepts `embedding_status = 'failed'`
    ([knowledge-base.ts:464](src/trpc/routers/knowledge-base.ts:464)), which embedding
    failures never set — so a silently-failed embed can't be retried through the UI; the
    super-admin reindex route is the recovery tool.
- **Chunking** ([embeddings.ts:20-47](src/lib/ai/embeddings.ts:20)): split on blank lines
  (`\n\n+`), pack paragraphs up to **1,000 characters**, carry the **last 100 characters**
  of the previous chunk as overlap. Text ≤ 1,000 chars = single chunk. No token awareness;
  a single paragraph longer than 1,000 chars becomes one oversized chunk (no hard split).
- **Embedding**: OpenAI `text-embedding-3-small`, 1536 dims, requires `OPENAI_API_KEY`.
  Vectors stored in `embeddings.embedding vector(1536)`, HNSW cosine index
  ([005:127-129](supabase/migrations/005_phase2_meetings.sql:127)).
- **Dashboard stats** (`getStats`, [knowledge-base.ts:140-166](src/trpc/routers/knowledge-base.ts:140)):
  live query. Documents = exact row count; Total Words = `SUM(word_count)`; Segments
  Indexed = `SUM(chunk_count)`. So a direct DB insert **does** appear in the Documents
  count immediately, shows whatever `word_count` you supplied (0 if omitted), and shows 0
  segments until something actually embeds it.

### 3.5 Write paths

| # | Path | Auth | Triggers indexing? |
|---|---|---|---|
| 1 | tRPC `knowledgeBase.createFromText` — `{ title, text, brandId?, description?, sourceType?, category?, knowledgeScope?, projectId? }` | org member (cookie session) | **Yes** (fire-and-forget) |
| 2 | tRPC `knowledgeBase.upload` — file already in R2, `{ fileUrl, fileName, fileSize, mimeType, title, … }` | org member | **Yes**, after extraction self-call |
| 3 | tRPC `knowledgeBase.createStructured` — `{ contentType, structuredData, title, … }` | org member | **Yes** — per-field text via `triggerStructuredEmbedding` |
| 4 | tRPC `knowledgeBase.importFromUrl` — `{ url, title, … }` | org member | **Yes**, after `/api/ai/extract-url` |
| 5 | `POST /api/knowledge-base/import-csv` (multipart) | any authed user | **No — parse/preview only.** Rows are committed by the dialog calling `createStructured` per row ([csv-import-dialog.tsx:141,297](src/components/knowledge-base/import/csv-import-dialog.tsx:141)), which does index. Persona/competitor content types only |
| 6 | `POST /api/knowledge-base/auto-fill` | authed | **No insert at all** — AI drafts `structuredData` for the dialog; saving goes through path 3 |
| 7 | `POST /api/admin/reindex-embeddings` `{ sourceType: 'document' }` | **super_admin JWT** | Re-embeds every `ready` doc with text; fixes `chunk_count`; idempotent (delete-then-insert per source) |
| 8 | Direct DB insert (service role / SQL) | n/a | **No.** Rows are listed in the UI but invisible to every AI feature until path 7 (or an update that re-triggers embedding) runs |

There are **no seed scripts, import CLIs, or KB fixtures**: `package.json` has only
`dev/build/start/lint`; [scripts/](scripts/) contains a service health check and a
website-workflow smoke test; [supabase/seeds/website_build_example_org.sql](supabase/seeds/website_build_example_org.sql)
contains no knowledge rows.

**The single most important fact**: only the four tRPC mutations (and updates through
`updateStructured`/`restoreVersion`) trigger embedding. Anything that inserts rows any
other way produces documents the AI cannot read, while the Documents count still goes up.

### 3.6 Validation and limits

- Required by Zod: `title` (min 1 char), and per-path: `text` (min 1), `fileUrl` (URL) +
  `fileName`/`fileSize`/`mimeType`, `url` (URL), or `contentType`+`structuredData`.
  `checkScopeConsistency` as described in §3.3.
- **No length limits anywhere** — DB columns are unbounded TEXT; no Zod `.max()` on title
  or body. Practical ceiling is the OpenAI embed call and request body size, not the app.
- File uploads: UI accepts `.pdf,.txt,.md,.csv` (the auto-fill sub-flow separately accepts
  `.pdf,.docx`, [kb-upload-dialog.tsx:577](src/components/knowledge-base/kb-upload-dialog.tsx:577)).
  **No size limit is enforced anywhere I could find** — the R2 presign sets only
  bucket/key/content-type ([presign.ts:14-18](src/lib/r2/presign.ts:14)), and the
  extraction route downloads whatever the URL serves.
- **No rate limiting** on any create path (checked router and middleware).
- **Duplicate titles**: allowed, no upsert, no warning. Re-running a naive seeding script
  will create duplicate documents (each fully indexed — retrieval would then surface
  near-identical chunks).

### 3.7 Multi-tenancy and auth

- Tenant column: `organization_id`, set server-side from `ctx.orgId` =
  JWT `app_metadata.organization_id` ([init.ts:13](src/trpc/init.ts:13),
  [knowledge-base.ts:188](src/trpc/routers/knowledge-base.ts:188)). A script never
  supplies it on the tRPC paths; a direct-DB script must.
- `orgProcedure` requires a session *and* an org claim
  ([init.ts:41-59](src/trpc/init.ts:41)). Role needed: any org member can create
  (RLS INSERT policy, [017:69-76](supabase/migrations/017_knowledge_base.sql:69));
  delete needs admin/manager ([017:89-97](supabase/migrations/017_knowledge_base.sql:89)).
- RLS: enabled on `knowledge_base_documents` (membership-based, 017),
  `knowledge_document_versions` and `kb_document_locks` (`organization_id = public.org_id()`,
  028). The `embeddings` table is written via `supabaseAdmin` (service role, bypasses RLS)
  in [embedding-service.ts](src/lib/ai/embedding-service.ts).
- Wrong/missing values on a direct insert: wrong `organization_id` → the document and its
  embeddings belong to another tenant (RLS hides it from you; retrieval serves it to
  them). `brand_id` NULL when a brand was intended → **agency-wide: every brand's AI
  retrieves it** (the exact leak migration 032 exists to prevent). `uploaded_by` must be a
  real `auth.users` id (NOT NULL FK) — there is no service/system user, so pick a real
  admin's id.

### 3.8 Brands

- Table `brands` ([001:109-127](supabase/migrations/001_initial_schema.sql:109)): `id`,
  `organization_id` (NOT NULL), `name`, `slug` (UNIQUE per org), `description`,
  `logo_url`, `website_url`, `guidelines JSONB`, `colors`, `fonts`, `platforms`,
  `settings`, `is_active`, timestamps.
- Created via tRPC `brand.create` (manager+ role, plan-limit check `canAddBrand`,
  slug auto-generated, [brand.ts:132-183](src/trpc/routers/brand.ts:132)).
- A brand-scoped document needs only an existing brand row in the same org (`brand_id` FK);
  project scope additionally needs a `projects` row.
- **Current brand count/list: could not determine** — see §6.

### 3.9 Retrieval side

- "Ask Knowledge Base": `POST /api/ai/ask-knowledge-base`
  ([route.ts](src/app/api/ai/ask-knowledge-base/route.ts)) → `searchSimilar` with
  `sourceType: 'document'`, **limit 8, threshold 0.6**, optional `brandId`
  ([route.ts:25-35](src/app/api/ai/ask-knowledge-base/route.ts:25)) → RPC
  `match_embeddings` (cosine similarity, org filter, brand filter =
  `brand_id = filter OR brand_id IS NULL`).
- Brand filtering is applied **in the SQL function**, driven by the embeddings row's
  `brand_id` (stamped at insert by the DB trigger from the document's `brand_id`).
  With no brand selected the search is org-wide.
- What the caller receives: not raw segments — the route builds a context block of the
  matched chunks (`[Source N] "title" (NN% match): chunk`) and streams a **synthesized
  answer** from `defaultModel` under `KB_QA_PROMPT`
  ([prompts.ts:313-324](src/lib/ai/prompts.ts:313)), with a Sources section. Zero matches
  short-circuits to a canned "couldn't find anything" reply. Other AI tools (ad copy, CTA,
  SEO research, etc. — 18 `triggerEmbedding`/`searchSimilar` call sites per the migration
  032 header) consume `searchSimilar` results directly as context chunks.
- **Surfacing implications for seeded docs**: a chunk must clear 0.6 cosine similarity and
  rank in the top 8 (default threshold is 0.7 / top 10 for other tools calling
  `searchSimilar` without overrides). Short generic chunks may miss the threshold; that is
  tuning, not a seeding blocker.

### 3.10 Current state

- **Row counts: could not verify.** The local Docker Supabase stack (the dev environment)
  is not running, and my attempt to run read-only count queries against production via
  PostgREST was blocked by this session's permission policy. The dashboard showing
  0 documents is consistent with an empty table but is unconfirmed by me.
- Seed data/fixtures: none for the KB (checked `supabase/seeds/`, `scripts/`,
  `package.json`).
- Tests: **there is no test suite in this repo at all** — no test runner, no test script,
  nothing covering create-and-index. The pipeline's behaviour documented above is from
  code reading, not from executed tests.

## 4. Schema reference (verbatim)

### knowledge_base_documents — base table ([017](supabase/migrations/017_knowledge_base.sql))

```sql
CREATE TABLE IF NOT EXISTS knowledge_base_documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  brand_id UUID REFERENCES brands(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  file_url TEXT,             -- R2 URL (NULL for pasted text)
  file_name TEXT,            -- original filename (NULL for pasted text)
  file_size BIGINT,          -- bytes
  mime_type TEXT,             -- application/pdf, text/plain, text/markdown
  extracted_text TEXT,        -- full extracted text
  word_count INTEGER DEFAULT 0,
  embedding_status TEXT NOT NULL DEFAULT 'processing'
    CHECK (embedding_status IN ('processing', 'ready', 'failed', 'no_text')),
  source_type TEXT NOT NULL DEFAULT 'uploaded_file'
    CHECK (source_type IN ('uploaded_file', 'pasted_text')),
  error_message TEXT,         -- if extraction/embedding fails
  uploaded_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### Additions — [018](supabase/migrations/018_knowledge_base_v2.sql)

```sql
ALTER TABLE knowledge_base_documents
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'general';
ALTER TABLE knowledge_base_documents
  ADD COLUMN IF NOT EXISTS knowledge_scope text NOT NULL DEFAULT 'brand';
ALTER TABLE knowledge_base_documents
  ADD COLUMN IF NOT EXISTS project_id uuid REFERENCES projects(id) ON DELETE SET NULL;
ALTER TABLE knowledge_base_documents
  ADD COLUMN IF NOT EXISTS source_url text;
ALTER TABLE knowledge_base_documents
  ADD COLUMN IF NOT EXISTS chunk_count integer NOT NULL DEFAULT 0;

ALTER TABLE knowledge_base_documents
  ADD CONSTRAINT knowledge_base_documents_source_type_check
  CHECK (source_type IN ('uploaded_file', 'pasted_text', 'url_import',
                         'brand_guidelines', 'sop', 'text_note'));
```

### Additions — [027](supabase/migrations/027_kb_custom_forms.sql)

```sql
ALTER TABLE knowledge_base_documents
  ADD COLUMN IF NOT EXISTS content_type TEXT,
  ADD COLUMN IF NOT EXISTS structured_data JSONB DEFAULT '{}';
```

### Additions — [028](supabase/migrations/028_kb_advanced_features.sql)

```sql
ALTER TABLE knowledge_base_documents
  ADD COLUMN IF NOT EXISTS auto_fill_source TEXT,
  ADD COLUMN IF NOT EXISTS auto_fill_source_url TEXT;

ALTER TABLE knowledge_base_documents
  ADD COLUMN IF NOT EXISTS current_version INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS last_edited_by UUID REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS last_edited_at TIMESTAMPTZ;

ALTER TABLE knowledge_base_documents
  ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS public_slug TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS public_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS public_password_hash TEXT,
  ADD COLUMN IF NOT EXISTS public_view_count INTEGER DEFAULT 0;

CREATE TABLE IF NOT EXISTS knowledge_document_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES knowledge_base_documents(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  structured_data JSONB DEFAULT '{}',
  extracted_text TEXT,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  change_summary TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (document_id, version_number)
);

CREATE TABLE IF NOT EXISTS kb_document_locks (
  document_id UUID REFERENCES knowledge_base_documents(id) ON DELETE CASCADE,
  field_name TEXT NOT NULL,
  locked_by UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  locked_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ DEFAULT (now() + INTERVAL '30 seconds'),
  PRIMARY KEY (document_id, field_name)
);
```

### embeddings — [005](supabase/migrations/005_phase2_meetings.sql:113) + [032](supabase/migrations/032_embeddings_brand_scope.sql)

```sql
CREATE TABLE embeddings (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  source_type     embedding_source_type NOT NULL,
  source_id       UUID NOT NULL,
  chunk_index     INTEGER NOT NULL DEFAULT 0,
  chunk_text      TEXT NOT NULL,
  embedding       vector(1536) NOT NULL,
  metadata        JSONB NOT NULL DEFAULT '{}',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- 032:
ALTER TABLE embeddings
  ADD COLUMN IF NOT EXISTS brand_id UUID REFERENCES brands(id) ON DELETE CASCADE;
-- BEFORE INSERT trigger trg_set_embedding_brand derives brand_id from the source
-- (for 'document': knowledge_base_documents.brand_id).
```

`embedding_source_type` enum: `('brand_guidelines', 'meeting_transcript', 'content_item',
'brief', 'comment')` created in 005, `'document'` added in
[017:6](supabase/migrations/017_knowledge_base.sql:6).

`match_embeddings(query_embedding, match_org_id, match_threshold = 0.7, match_count = 10,
filter_source_type = NULL, filter_brand_id = NULL)` — full body at
[032:213-246](supabase/migrations/032_embeddings_brand_scope.sql:213).

### brands — [001:109](supabase/migrations/001_initial_schema.sql:109)

```sql
CREATE TABLE brands (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  slug            TEXT NOT NULL,
  description     TEXT,
  logo_url        TEXT,
  website_url     TEXT,
  guidelines      JSONB NOT NULL DEFAULT '{}',
  colors          JSONB NOT NULL DEFAULT '[]',
  fonts           JSONB NOT NULL DEFAULT '[]',
  platforms       content_platform[] DEFAULT '{}',
  settings        JSONB NOT NULL DEFAULT '{}',
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(organization_id, slug)
);
```

## 5. Field map for seeding one markdown document (via `createFromText`)

| Field | Type | Required | Where the value comes from |
|---|---|---|---|
| `title` | string | **yes** (min 1) | You |
| `text` | string | **yes** (min 1) | The markdown body, verbatim |
| `brandId` | UUID | required iff scope is `brand`/`project` | An existing `brands.id` in the org; omit for agency-wide |
| `knowledgeScope` | `'agency' \| 'brand' \| 'project'` | no — derived from `brandId` if omitted | You; must be consistent with `brandId` or Zod rejects |
| `category` | enum (8 values, §3.3) | no (default `general`) | You — must be one of the enum values exactly |
| `sourceType` | `'pasted_text' \| 'brand_guidelines' \| 'sop' \| 'text_note'` | no (default `pasted_text`) | You; cosmetic (icon/labeling) |
| `description` | string | no | You |
| `projectId` | UUID | only for `project` scope | Existing `projects.id` |
| `organization_id` | UUID | auto | Session JWT — do not supply |
| `uploaded_by` | UUID | auto | Session user — do not supply |
| `word_count`, `embedding_status`, `chunk_count`, `id`, timestamps, version fields | — | auto | Computed/defaulted server-side |

For a **direct DB insert** (fallback path) you must additionally supply:
`organization_id`, `uploaded_by` (a real `auth.users.id`), `extracted_text` (the body —
note the column name differs from the API's `text`), `word_count`
(`text.split(/\s+/).length`), `embedding_status = 'ready'`, `source_type`, `category`,
`knowledge_scope`, `brand_id` — and then run the reindex route, without which nothing is
retrievable.

## 6. Blockers and unknowns

1. **Which environment gets seeded?** Local dev DB (Docker) was not running and production
   could not be queried from this session (the read-only PostgREST count query was blocked
   by the session's permission policy). I could therefore verify **no live state**: not
   the 0-document assumption, not the brand list, not whether migrations 017–042 are all
   applied to the target. Decide the target environment and I'd re-verify counts there
   first.
2. **Brand rows must exist before brand-scoped docs.** I could not enumerate current
   brands. Any of the ~15 documents meant to be brand-scoped needs its brand's UUID up
   front; documents seeded with `brandId` omitted become permanently agency-wide (until
   edited) and will surface in *every* client's AI context.
3. **Script authentication for the recommended path.** tRPC auth is cookie-based Supabase
   session; there is no API-key or header-token path, and no server-side seeding
   entrypoint exists today. The seeding script needs either (a) a sign-in step that
   converts a session into the cookie format `@supabase/ssr` expects, or (b) acceptance of
   the fallback (direct insert + super-admin reindex). This choice is yours before the
   script is written.
4. **Verification must be explicit.** Because embedding is fire-and-forget and
   `embedding_status` lies (see §3.4), the script must end with a check that every seeded
   document has `chunk_count > 0` (or matching `embeddings` rows), and the seeding process
   must not exit immediately after the last call. Note the UI `retry` button cannot
   recover silently-failed embeds.
5. **`OPENAI_API_KEY` must be configured in the environment that performs embedding** (the
   Next.js server for the tRPC path). It exists in both `.env.local` and
   `.env.production.local` by name; I did not verify the keys work.
6. **No tests exist** covering create-and-index; behaviour above is from code reading.
   Unknowns I could not settle without a running system: whether `pdf-parse` extraction
   works in the deployed runtime, and actual retrieval quality at the 0.6/0.7 thresholds
   for your seeded content.
7. Minor: migration numbering skips `030`; `category`/`knowledge_scope` have no DB CHECK
   constraints (Zod-only) — both worth knowing, neither a blocker.
