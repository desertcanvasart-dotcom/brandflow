# Agency Beats

A multi-tenant platform for running a digital agency: brands and their projects,
task and content workflow through to publishing, meetings and transcripts, a
knowledge base your AI tools read from, client invoicing, and a client portal.
One deployment serves many agencies; nothing crosses between them.

Production runs at [agencybeats.com](https://agencybeats.com).

## Stack

- **Next.js 15** (App Router, Turbopack) and React 19
- **tRPC 11** for the API layer, **TanStack Query** on the client
- **Supabase** for Postgres, auth and realtime; row-level security throughout
- **Tailwind 4** with shadcn/radix components
- **Cloudflare R2** for files, **Resend** for email, **Stripe** for subscriptions
- **LiveKit** for video rooms, **Deepgram** for transcription
- **Anthropic** and **OpenAI** for the AI features and embeddings
- Deployed to **Railway** from the `Dockerfile`; pushing to `main` deploys

## Getting started

```bash
npm install
```

Copy the environment template and fill it in. `.env.example` is grouped by what
each block unlocks — only the first block is needed to boot:

```bash
cp .env.example .env.local
```

Apply the database schema. Migrations in `supabase/migrations/` are ordered and
are applied in sequence against your Supabase project:

```bash
supabase db push
```

Then run the dev server:

```bash
npm run dev
```

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on port 3000 |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint over the whole tree |
| `npx tsc --noEmit` | Type check |
| `npm run test:unit` | Unit tests (`tests/unit/`, Node's test runner) |
| `npm run test:agent-api` | Agent API cross-tenant test; needs a local Supabase stack, see `docs/AGENT-API.md` |
| `bash scripts/test-migrations.sh` | Migration and RLS harness (`tests/sql/`) |

`npx tsc --noEmit`, `npm run lint` and the tests above are the gate, and all are
expected to pass clean. CI runs every one of them.

## Layout

```
src/app/          routes, grouped by audience:
                    (marketing) public site   (auth) sign-in
                    (dashboard) the agency app  (portal) client-facing
                    (guest) meeting guests     (super-admin) platform admin
                    api/      route handlers, incl. api/cron/*
src/components/   UI, grouped by feature
src/trpc/         routers — the API surface
src/lib/          integrations and domain logic (ai, invoices, email, r2, …)
supabase/         ordered SQL migrations
pipeline/         website-creation skills; not application source, and
                  excluded from the build
docs/             user and operator documentation
```

## Scheduled jobs

Every `/api/cron/*` endpoint is a GET guarded by a `CRON_SECRET` bearer token.
They are driven by `.github/workflows/cron.yml`, not by Railway:

- every 15 minutes — publish scheduled content, deliver queued notifications, sync mailboxes
- hourly — sync calendars
- daily 08:00 — issue due retainer invoices, send digests and due-date reminders
- daily 03:00 — archive old notifications, renew mailbox watches

Each job can also be run by hand from the Actions tab.

## Learning the app

The fastest way in is the **in-app walkthrough**: sign in and open *Walkthrough*
at the bottom of the sidebar, or press `Cmd/Ctrl+K` and choose *Run the
walkthrough*. It explains the app section by section, follows you as you
navigate, and highlights the element it is describing.

Written documentation lives in `docs/`:

- `USER-WALKTHROUGH.md` — catalogue of every screen and flow
- `GETTING-STARTED-FIRST-CLIENT.md` — onboarding your first client
- `GETTING-STARTED-WEBSITE-STUDIO.md` — the six-phase website creation pipeline
- `NOTIFICATIONS.md` — notification channels, preferences and delivery

`DECISIONS.md` records why the website-build workflow and creation pipeline are
built the way they are — read it before onboarding another tenant.

## Multi-tenancy

Every table is scoped by `organization_id` and protected by row-level security;
a custom access token hook puts the caller's org and role into the JWT. Knowledge
base retrieval is additionally scoped by brand, so one client's material cannot
surface in another's context. Treat any change to those boundaries as the highest
risk change you can make here.
