# Getting Started With Your First Client

**Scenario this document covers:** you have signed up, created a brand and a project, and you are
looking at a mostly empty screen wondering what to do next. Your client has hired you to run their
social media accounts and produce content for their website.

This is a setup and verification runbook. Each step says what to put into the system, where to put
it, and how to confirm it took effect. Work top to bottom — later steps depend on earlier ones.

> Read [USER-WALKTHROUGH.md](USER-WALKTHROUGH.md) if you want a screen-by-screen reference of every
> feature. This document is the opposite: the shortest path from empty to operating.

---

## Table of contents

1. [The mental model](#1-the-mental-model)
2. [Before you start: what the platform needs from your admin](#2-before-you-start-what-the-platform-needs-from-your-admin)
3. [Step 1 — Finish the brand](#step-1--finish-the-brand)
4. [Step 2 — Teach the system the client's voice](#step-2--teach-the-system-the-clients-voice)
5. [Step 3 — Load the reference material](#step-3--load-the-reference-material)
6. [Step 4 — Set the project up correctly](#step-4--set-the-project-up-correctly)
7. [Step 5 — Fill the project with tasks](#step-5--fill-the-project-with-tasks)
8. [Step 6 — Bring your team in](#step-6--bring-your-team-in)
9. [Step 7 — Give the client a way in](#step-7--give-the-client-a-way-in)
10. [Step 8 — Run one post all the way through](#step-8--run-one-post-all-the-way-through)
11. [The weekly rhythm once you are live](#the-weekly-rhythm-once-you-are-live)
12. [Verification checklist](#verification-checklist)
13. [Current limitations](#current-limitations)

---

## 1. The mental model

Four objects carry everything. Get these straight and the rest of the app explains itself.

| Object | What it represents | Where it lives |
| --- | --- | --- |
| **Brand** | The client themselves — one brand per client company. Holds identity, voice, assets, social connections, and who from the client side can log in. | `/brands` |
| **Project** | One engagement for that brand. Has a type that decides which tabs and workflows appear. | `/projects` |
| **Task** | One unit of work. Carries an assignee, a due date, a status, and — on content projects — the actual post. | Project → Tasks / Board |
| **Content item** | The post itself: body, hashtags, media, platform, schedule. Always attached to a task. | Task detail → Content tab |

The chain is always the same: **Brand → Project → Task → Content item → published post.**

Everything a task does is driven by its **status**, which is also the approval workflow:

```
Backlog → To Do → In Progress → Internal Review → Client Review
       → Approved → Scheduled → Publishing → Published
```

`Blocked` and `Done` sit outside that line. Three of these transitions are not manual — the system
moves the task for you:

- Scheduling a content item moves its task to **Scheduled**.
- The publish cron claims **Scheduled** tasks and moves them to **Publishing**, then **Published**.
- A client approving in the portal moves the task from **Client Review** to **Approved**; requesting
  changes moves it back to **In Progress**.

That is the machine. The rest of this document is about giving it the inputs it needs.

---

## 2. Before you start: what the platform needs from your admin

These are organization-wide and set once. If you are on the hosted version at agencybeats.com most
are already done, but every one of them is a silent failure if missing — the feature simply does
nothing rather than showing an error.

| Capability | Requirement | Symptom when missing |
| --- | --- | --- |
| AI features (briefs, ad copy, SEO, reports) | `ANTHROPIC_API_KEY` | AI tools error or return nothing |
| Semantic search + knowledge base recall | `OPENAI_API_KEY` (embeddings) | Documents upload but never become searchable |
| **Scheduled publishing, digests, reminders, recurring invoices** | `CRON_SECRET` in Railway **and** the same value as a `CRON_SECRET` GitHub repository secret | Posts sit in Scheduled forever; digests and reminders never arrive |
| Invoice + notification email | `RESEND_API_KEY` and `EMAIL_FROM` set to a sender on a Resend-verified domain | Emails are rejected; the app reports the failure |
| Social publishing | `META_APP_ID`/`SECRET`, `TWITTER_CLIENT_ID`/`SECRET`, `LINKEDIN_CLIENT_ID`/`SECRET` | The connect buttons fail at the OAuth step |
| Email in the project Emails tab | `GOOGLE_CLIENT_ID`/`SECRET` or `MICROSOFT_CLIENT_ID`/`SECRET`, plus `EMAIL_ENCRYPTION_KEY` | No mailbox can be connected |
| Meeting recording → transcript | `DEEPGRAM_API_KEY`, `LIVEKIT_*` | Meetings work, transcripts never appear |

> **On the scheduler.** Everything time-based runs from a GitHub Actions workflow
> (`.github/workflows/cron.yml`) that calls the app's cron endpoints — publishing every 15 minutes,
> digests and recurring invoices daily. It authenticates with `CRON_SECRET`, so if that repository
> secret is missing or does not match Railway's, every run fails. They fail *visibly* in the Actions
> tab rather than silently, which is where to look if scheduled posts stop going out.

---

## Step 1 — Finish the brand

**Where:** `/brands/{brand}/edit`, then the tabs on `/brands/{brand}`.

The brand is the single most load-bearing record in the system. A thin brand produces thin AI output
and blocks publishing outright.

### 1a. Brand basics — required

Go to **Edit** and fill in:

- **Name** and **description** — the description is fed to the AI tools as context.
- **Website URL** — needed for competitor and SEO analysis, and it is where the website content
  work points.
- **Platforms** — ✅ **this is the one people miss.** Tick every platform this client publishes on:
  Instagram, Facebook, X (Twitter), LinkedIn. **A platform that is not ticked here cannot be
  connected and cannot be published to.** The social connection cards are generated from this list.

### 1b. Contacts

**Brand → Contacts.** Add the client's real people — who approves content, who to chase for assets.
This is your record of who is who; it is separate from portal login access (Step 7).

### 1c. Guidelines

**Brand → Guidelines.** Add brand colors (name, hex, usage) and fonts (name, usage). This tab also
collects notes you save out of the AI tools, so it becomes the accumulated brand knowledge over time.

### 1d. Assets

**Brand → Assets.** Upload the logo, product photography, and any recurring creative. These are what
your team attaches to posts; without them every task stalls waiting on a file from the client.

### 1e. Connect the social accounts

This is what turns the platform from a planner into a publisher.

**Brand → Social.** You get one card per platform you ticked in step 1a. Each is a normal OAuth
handshake: click Connect and authorize on the platform.

- **Facebook / Instagram** — if your Meta account manages one Page it is selected automatically. If
  it manages several, you are returned to this tab with a picker listing them; choose the Page for
  this brand. A linked Instagram business account is connected at the same time.
- **X (Twitter)** — connects directly.
- **LinkedIn** — a single company page connects automatically, and administering none falls back to
  personal-profile posting. If you administer several, you are returned to this tab with a picker;
  choose the organization for this brand.

**Verify:** `/settings?section=social-media` lists every brand with a green dot against each
connected platform. Anything grey is not connected and will not publish.

---

## Step 2 — Teach the system the client's voice

**Where:** `/ai` → **Brand Strategy**.

This is the highest-leverage twenty minutes in the whole setup, and it is easy to skip because
nothing forces you into it. Every AI tool reads this. Define:

- **Content pillars** — the 3–5 themes this client posts about, each with keywords.
- **Audience personas** — demographics, pain points, goals, preferred platforms.
- **Tone profile** — voice, tone, a do list, a don't list, and sample phrases. The sample phrases do
  most of the work in making generated copy sound like the client.
- **Objectives and KPIs** — what this engagement is being measured on.

**Verify:** open any AI tool (Ad Copy Generator, CTA Suggestions) and select the brand. A blue
**"Context loaded"** banner appears listing your pillars, personas, and tone. **No banner means the
AI is writing with no knowledge of your client** — it is not an error, just generic output.

---

## Step 3 — Load the reference material

**Where:** **Brand → Knowledge Base**, or the global `/knowledge-base`.

Put in whatever you would otherwise have to re-explain every week: the client's existing brand book,
past campaign results, product one-pagers, tone examples, FAQs. You can upload files, paste text, or
import from a URL.

Documents are embedded for retrieval, which powers semantic search and lets the AI answer from the
client's own material rather than from general knowledge.

### Which shelf a document goes on

Every document is filed at one of three scopes, chosen when you add it:

| Scope | Holds | Who reads it |
| --- | --- | --- |
| **agency** | How *you* work — SOPs, pricing, templates, process | **Every** client's work |
| **brand** | One client's material — voice, personas, competitors | Only that client |
| **project** | One engagement's material | Only that engagement |

This is enforced, not advisory. When an AI tool produces work for a brand, retrieval reads **that
brand's documents plus your agency-wide documents, and never another client's**. So your own process
knowledge improves every client's output while one client's material can never surface in another's.

The hub at `/knowledge-base` is the librarian's view over all three shelves; a brand's **Knowledge
Base** tab shows only that brand's, and has its own **Add Knowledge** button.

**Verify:** the document's status turns to processed and it comes back when you search for a phrase
that appears inside it. If it uploads but never becomes searchable, `OPENAI_API_KEY` is missing.

---

## Step 4 — Set the project up correctly

**Where:** `/projects/{project}` → **Settings**, or `/projects/new` for the next one.

**Project type decides which tabs exist, and it is the decision most worth getting right.**

| Type | Gives you | Right when |
| --- | --- | --- |
| **Content Operations** | Kanban board, task **Content** tab, publishing queue | Social and content only |
| **Web Build** | Phase tracker, task **Deliverable** tab | Website only |
| **Full Service** | Both — board, phases, content, and deliverables | Social **and** website work in one project |

Your client is social media **plus** website content. That means either:

- **Full Service** — one project covering both, or
- **two projects** on the same brand — one Content Operations for social, one Web Build for the site.

Two projects keeps reporting clean and lets the website work finish and close while social runs on.
One Full Service project keeps everything in a single room. Either works; pick one deliberately,
because switching later means re-homing tasks.

> If your project is currently Content Operations and the website work needs deliverables and
> phases, change the type now — before you have tasks to move.

Also set, in the same dialog: **description**, **status** (`Active` — not `Draft`, which is the state
that makes a project look inert), and **start / end dates**, which is what the Timeline view draws.

---

## Step 5 — Fill the project with tasks

**Where:** project → **Tasks** tab.

An empty project is why the Overview reads 0/0/0/0. Three ways to fill it, in order of usefulness:

### From the task library (start here)

The system ships with a library of task templates across ten service types — social, content,
website, SEO, paid ads, email, branding, CRO, analytics, and strategy. Open the task drawer from the
Tasks tab, pick **Social** and **Content** (and **Website** if this project covers the site), and add
the templates that fit. Each template carries a phase, a type, and an estimated hours figure, so your
capacity numbers work from day one.

This is the reliable path. Use it.

### Manual tasks

**Create Custom Task** for anything the library does not cover — recurring monthly reporting, a
one-off campaign, client-specific rituals.

### From an AI-generated brief

There is a chain — meeting transcript → extracted intake → per-service briefs → generated tasks —
reachable from the project's **Intake & Briefs** tab. It turns what a client said in the kickoff call
into a task list.

To use it, the kickoff meeting needs a transcript and must be marked completed:

1. Open the meeting → **Transcript** tab → paste the transcript, or upload the text file your
   meeting tool exported (`.txt`, `.vtt`, `.srt` — Zoom, Meet and Teams all export one of these).
2. Leave **"Also mark this meeting completed"** ticked. Intake only reads transcripts from completed
   meetings, so an un-completed one stays invisible to it.
3. Project → **Intake & Briefs** → pick the meeting → **Extract**.
4. Review the extracted intake, approve it, generate a brief per service, then generate tasks from
   each approved brief.

It is worth doing when a kickoff call covered a lot of ground. For a straightforward engagement the
task library is faster.

### Then, for every task

- **Assign it.** Unassigned tasks do not appear in anyone's workload and generate no notifications.
- **Give it a due date.** Due dates drive the calendar, the timeline, the overdue counter, and the
  reminder cron.
- **Estimate hours** if you want the Team Workload panel to mean anything.

**Verify:** the project Overview now shows a real task count, the Status Breakdown has bars, and Team
Workload lists people rather than "No tasks assigned yet."

---

## Step 6 — Bring your team in

**Where:** `/team` → **Invite**.

Invite by email with a role. The hierarchy is `admin > manager > creator > developer > viewer`.
**Inviting, changing roles, and removing members are admin-only** — a manager can run projects but
cannot grow the team.

| Role | Can |
| --- | --- |
| **Admin** | Everything, including org settings, integrations, and social disconnects |
| **Manager** | Create and edit projects, meetings, briefs; grant client portal access |
| **Creator** | Work tasks and content; cannot change project settings |
| **Developer** | Same working access, oriented to build work |
| **Viewer** | Read only |

Project settings, deletion, and client access grants are manager-and-above — a creator will not see
the **Settings** button on a project at all.

Pending invitations are listed on the same page, and can be cancelled there.

---

## Step 7 — Give the client a way in

**Where:** **Brand → Client Access**.

The portal is what makes approvals stop happening in email. Your client signs in, sees only their own
brand, reviews what is waiting, and approves or asks for changes — and those actions move the task
in your board automatically.

**The client must already have an account before you can grant access.** There is no client
invitation flow: `Grant Access` looks up an existing user by email address and fails with "No user
found with that email" otherwise. So the sequence is:

1. The client creates an account at `/signup`.
2. You grant that email access under **Brand → Client Access**.
3. They land on the portal at `/portal` and see the brand.

Note that `/signup` also creates an organization for whoever signs up. Portal access is granted per
brand and works regardless, but it does mean your client's account is not a member of your agency
organization — which is what you want, and also why they cannot be invited through `/team`.

**What the client sees:** content sitting in **Client Review** for their brand, with Approve and
Request Changes on each item, plus project milestones for active projects. Nothing else. They cannot
see other brands, your internal comments, or your board.

---

## Step 8 — Run one post all the way through

Do this once, end to end, before you onboard the client. It exercises every dependency above and
tells you exactly where your setup is thin.

1. **Create or pick a task** in the project. On a Content Operations or Full Service project the task
   detail panel has a **Content** tab.
2. **Open the Content tab and add a content item.** Choose the platform, write the body, add hashtags
   and media. Edits are versioned, so you can add a change note and roll back.
3. **Move the task to Internal Review.** Your team reviews on the board or in `/queue`.
4. **Move it to Client Review.** It now appears in the client's portal.
5. **Have the client approve.** The task flips to **Approved** and lands in the Approved column of
   `/queue`. If they request changes instead, it drops back to **In Progress** with their comment
   attached.
6. **Schedule it.** In `/queue`, drag from Approved to Scheduled and pick a time — or set the
   schedule on the content item directly. The task moves to **Scheduled** automatically.
7. **Publish.** Either wait for `/api/cron/publish-scheduled` to fire, or use **Publish Now** to push
   it immediately.

**Verify:** the item reaches the Published column, and the publish log on the item shows a success
with the platform's post ID. A failure is recorded there too, with a retry action — that log is the
first place to look whenever a post does not appear.

---

## The weekly rhythm once you are live

Once the above is in place, the app is designed around a weekly loop:

| Cadence | Where | What |
| --- | --- | --- |
| Daily | `/dashboard` | What is due, what is overdue, what needs review |
| Daily | `/queue` | Move approved work into scheduled slots |
| Weekly | `/calendar` | Look at the coming fortnight of content across platforms |
| Weekly | Project → **Chat** | Decisions logged in chat surface on the project Overview |
| Monthly | `/analytics` | Throughput, workload, content by platform and status |
| Monthly | `/ai` → Performance Report | AI narrative over that analytics data |
| Monthly | `/invoices` | Bill the client — see below |

One expectation to set now: **`/analytics` reports on your delivery, not on the client's social
performance.** It counts tasks, projects, and content items in this system. It does not pull
impressions, reach, or engagement back from Instagram or LinkedIn. For those numbers you still go to
the platforms' own dashboards.

### Billing the client

**`/invoices`.** Create an invoice, add line items, set currency and tax, and send it — the client
gets a PDF by email and sees it in their portal. Marking it **Paid** is you recording that they
settled it; no money moves through the app.

For a retainer, use the **Recurring** tab instead of raising the same invoice by hand every month.
A schedule issues it every period automatically. Two things to know:

- Invoices arrive as **drafts** unless you turn on **Send automatically**, so nothing reaches the
  client without you looking at it first.
- The billing day is capped at the 28th, so it exists in every month and never drifts.

A schedule that is due shows a banner with **Generate due invoices**, so you can always issue on
demand rather than waiting for the scheduler.

---

## Verification checklist

Walk this before you tell the client you are live. Every line is something that silently does
nothing if it is missing.

**Brand**

- [ ] Brand has a description and website URL
- [ ] **Platforms are ticked** for every network you will post to
- [ ] Client contacts added
- [ ] Colors, fonts, and logo/assets uploaded
- [ ] Social accounts connected — green dots at `/settings?section=social-media`

**Voice and knowledge**

- [ ] Brand Strategy has pillars, at least one persona, and a tone profile
- [ ] "Context loaded" banner appears in the AI tools for this brand
- [ ] Key client documents uploaded to the Knowledge Base and searchable

**Project**

- [ ] Project type matches the work (Full Service, or two projects)
- [ ] Status is **Active**, with start and end dates set
- [ ] Tasks added from the library, not an empty board
- [ ] Every task has an assignee and a due date
- [ ] Overview shows real numbers and a populated Team Workload

**People**

- [ ] Team invited with correct roles
- [ ] Client has an account and appears under Brand → Client Access
- [ ] Client has logged into `/portal` once and can see the brand

**The loop**

- [ ] One content item taken from draft to Published
- [ ] Publish log shows a success with a platform post ID
- [ ] A scheduled item published on its own — proving the cron is actually running

---
## Current limitations

Verified against the codebase on 2026-07-25. Everything previously listed here as unwired has since
been built; what remains are genuine boundaries of what the product does, not missing plumbing.

### Analytics is your delivery data, not social performance

`/analytics` counts tasks, projects and content items in this system. It does **not** pull
impressions, reach, engagement or follower growth back from Instagram, Facebook, X or LinkedIn. For
those numbers you still go to each platform, or to whatever reporting tool you already use.

This shapes what you can promise a client: this app can tell you *what you shipped and when*, not
*how it performed*.

### Invoicing records, it does not collect

Invoices are a record, a PDF and an audit trail. Money does not move through the platform — there is
no card payment, no Stripe Connect, no payout account. Marking an invoice **Paid** is you recording
that the client settled it however they normally do.

### Invoice PDFs are Latin-script only

The PDF renderer uses the standard PDF fonts, which are WinAnsi-encoded. Accented Latin is fine
(*Sillage Égypte* renders correctly); Arabic or other non-Latin scripts will not. If you need to
invoice a client whose legal name is in Arabic, put a Latin transliteration in the brand name.

### Email needs a verified sender

Invoice emails — and every other email this app sends — go out through Resend as `EMAIL_FROM`. If
that is unset or points at a domain Resend has not verified for you, they are rejected. The app
reports the failure rather than pretending it sent, but the invoice itself still saves and appears in
the client portal.

### Scheduled work depends on the scheduler

Publishing, notification delivery, digests, due-date reminders and recurring invoices all run from
GitHub Actions on a schedule. If the `CRON_SECRET` repository secret is missing or wrong, those runs
fail visibly in the Actions tab — worth a glance if scheduled posts stop going out.
