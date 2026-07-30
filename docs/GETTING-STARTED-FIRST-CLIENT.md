# Getting Started With Your First Client

**Scenario this document covers:** you have signed up, created a brand and a project, and you are
looking at a mostly empty screen wondering what to do next. Your client has hired you to run their
social media accounts and produce content for their website.

This is a setup and verification runbook. Each step says what to put into the system, where to put
it, and how to confirm it took effect. Work top to bottom — later steps depend on earlier ones.

> Read [USER-WALKTHROUGH.md](USER-WALKTHROUGH.md) if you want a screen-by-screen reference of every
> feature. This document is the opposite: the shortest path from empty to operating.
>
> There is also a walkthrough built into the app — **Walkthrough** at the bottom of the sidebar, or
> `Run the walkthrough` in the command palette (Cmd/Ctrl+K). It opens a panel beside whatever page
> you are on and explains that page. If a step below leaves you unsure what you are looking at, open
> it there rather than hunting through this file.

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
| Video meeting rooms | `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | Join Meeting cannot get a token |

> **The app does not transcribe your calls.** There is a `DEEPGRAM_API_KEY` in the environment and a
> Deepgram client in the codebase, but nothing in the UI calls it. Transcripts get into the system
> one way only: you paste them in, or upload the file your meeting tool exported. Step 5 covers it.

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
- **Platforms** — ✅ **this is the one people miss.** A grid of checkboxes: Instagram, Facebook,
  X (Twitter), LinkedIn, TikTok, YouTube, Blog, Newsletter, Other. Tick every platform this client
  publishes on. Only four of them — Instagram, Facebook, X and LinkedIn — can actually be connected
  and published to; the rest are labels for planning and filtering.
  **The Social tab builds one connect card per ticked platform, so an unticked platform gives you
  nothing to connect.** (Publishing itself keys off the connection rather than this list, so a
  platform you untick later does not stop an existing connection from posting.)

### 1b. Contacts

**Brand → Contacts.** Add the client's real people — who approves content, who to chase for assets.
This is your record of who is who; it is separate from portal login access (Step 7).

### 1c. Guidelines

**Brand → Guidelines.** Add brand colors (name, hex, usage) and fonts (name, optional URL, usage).
The **Save Guidelines** button only appears once you have changed something, so do not go looking for
it on an untouched tab. This tab also grows a **Saved AI Notes** card as you use **Save to Brand** on
AI output, so it becomes the accumulated brand knowledge over time.

The first color you add becomes this brand's dot in the calendar's brand filter — put the primary
color first.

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

**Verify:** back on **Brand → Social**, a connected card says so. For the whole roster at once,
`/settings?section=social-media` lists every brand with a badge per platform — green with a dot for
connected, plain grey for not. That panel is **admin-only**; if you are a manager, check brand by
brand on the Social tab instead.

---

## Step 2 — Teach the system the client's voice

**Where:** `/ai` → **Brand Strategy**.

This is the highest-leverage twenty minutes in the whole setup, and it is easy to skip because
nothing forces you into it. Every AI tool reads this. Brand Strategy is the one card on `/ai` that
**generates nothing** — it is a form you fill in, with a Save button. Define:

- **Content pillars** — the 3–5 themes this client posts about, each with keywords.
- **Audience personas** — demographics, pain points, goals, preferred platforms.
- **Tone profile** — voice, tone, a do list, a don't list, and sample phrases. The sample phrases do
  most of the work in making generated copy sound like the client.
- **Objectives and KPIs** — what this engagement is being measured on.
- **Competitive notes** — who you are writing against.

**Verify:** open one of the generating tools (Ad Copy Generator, CTA Suggestions) and select the
brand. A blue **"Context loaded:"** line appears under the brand select. Read what it lists, not just
that it is there: it should name content pillars, personas and a tone. A line that says only
`4 platforms` means the brand has no strategy saved and **the AI is writing with no knowledge of your
client** — not an error, just generic output.

---

## Step 3 — Load the reference material

**Where:** **Brand → Knowledge Base**, or the global `/knowledge-base`.

Put in whatever you would otherwise have to re-explain every week: the client's existing brand book,
past campaign results, product one-pagers, tone examples, FAQs.

**Add Knowledge** opens a dialog with eight tabs. Three take raw material — **Upload File**, **Paste
Text**, **Import URL**. The other five are structured forms — **Customer Persona**, **Strategy**,
**Competitor**, **Campaign**, **SOP / Process** — which ask the right questions for that kind of
knowledge and are the only documents that a share link can render properly later.

Documents are embedded for retrieval, which powers semantic search and lets the AI answer from the
client's own material rather than from general knowledge.

### The one field that decides who can read a document

Every tab in that dialog has two controls side by side, and **only one of them matters for
isolation**:

| Control | What it actually does |
| --- | --- |
| **Assign to Brand** | **This is the boundary.** Retrieval for a brand reads that brand's documents plus anything left as *No brand (agency-wide)*, and never another client's. |
| **Scope** (Agency / Brand / Project) | A label used for filtering and organising the list. It plays **no part** in retrieval. |

So: put client material on the client's brand. Leave your own SOPs, pricing and templates as **No
brand (agency-wide)** — those are read into every client's work, which is exactly what you want for
process knowledge and exactly what you do not want for anything a client handed you.

Setting Scope to *Brand* while leaving **Assign to Brand** empty does not isolate anything. That is
the mistake to avoid.

The hub at `/knowledge-base` is the librarian's view over everything; a brand's **Knowledge Base**
tab shows only that brand's, and has its own **Add Knowledge** button that fills the brand in for you.

**Verify:** the card's status badge goes from **Processing** to **Ready** with a segment count, and
the document comes back when you ask the purple **Ask Knowledge Base** card about a phrase inside it.
**No Text** means nothing could be extracted (a scanned image, typically); **Failed** gives you a
retry button on hover. If everything sticks at Processing, `OPENAI_API_KEY` is missing.

---

## Step 4 — Set the project up correctly

**Where:** `/projects/new`. Type is the first thing it asks for.

**Project type decides which tabs exist, it is chosen at creation, and it cannot be changed
afterwards.** The Settings dialog covers name, description, status and dates — there is no type
field, and no API to change it. Getting this right is the decision most worth slowing down for.

(The creation form calls the first one **Content Ops**; everywhere else — badges, filters — it reads
**Content Operations**. Same thing.)

| Type | Gives you | Right when |
| --- | --- | --- |
| **Content Operations** | Board tab, task **Content** tab, publishing queue | Social and content only |
| **Web Build** | Phases tab, task **Files** tab (deliverables) | Website only |
| **Full Service** | Both — board, phases, content, and deliverables | Social **and** website work in one project |

Your client is social media **plus** website content. That means either:

- **Full Service** — one project covering both, or
- **two projects** on the same brand — one Content Operations for social, one Web Build for the site.

Two projects keeps reporting clean and lets the website work finish and close while social runs on.
One Full Service project keeps everything in a single room. Either works; pick deliberately.

> If you already created the project as **Content Ops** and now need phases and deliverables, you
> cannot convert it. Create a new **Full Service** or **Web Build** project and move the work across
> — which is much cheaper to do on day one than on day sixty. **Full Service is the safe default**
> when you are unsure.

The creation form also takes **description** and **start / end dates**, which is what the Timeline
view draws, plus **Service Templates** — tick Website, SEO, Content, Social Media, Paid Ads and so on
to have the task-selection drawer open on those services straight after creation (Step 5).

New projects are created **Active**. If you later set the status to `Draft` in Settings the project
looks inert, and Timeline only draws `Active` projects — so leave it Active.

---

## Step 5 — Fill the project with tasks

**Where:** project → **Tasks** tab.

An empty project is why the Overview reads 0/0/0/0. Three ways to fill it, in order of usefulness:

### From the task library (start here)

The system ships with a library of task templates across ten service types — Website, SEO, Content,
Social Media, Paid Ads, Email Marketing, Branding, CRO, Analytics, Strategy. Press **Add from
Library** on the Tasks tab to open *Add Tasks from Library*, pick **Social Media** and **Content**
(and **Website** if this project covers the site), tick the templates that fit and press **Add N
Tasks**. The footer keeps a running `N tasks selected · Nh total`.

Each template carries a phase, a task type and an estimated hours figure, and adding it creates the
phase if the project does not have it yet — so your capacity numbers work from day one.

This is the reliable path. Use it. (If you ticked services on the creation form, this drawer already
opened for you and is already filtered to them.)

You can also browse the whole catalogue at `/task-library` and use **Add to Project** there.

### Manual tasks

On an empty Tasks tab the second button is **Create Custom Task**; once there are tasks it reads
**Create Task**. Same dialog. Use it for anything the library does not cover — recurring monthly
reporting, a one-off campaign, client-specific rituals.

### From an AI-generated brief

There is a chain — meeting transcript → extracted intake → per-service briefs → generated tasks —
reachable from the project's **Intake & Briefs** tab. It turns what a client said in the kickoff call
into a task list.

To use it, the kickoff meeting needs a transcript and must be marked completed:

1. Open the meeting → **Transcript** tab → paste the transcript, or **Upload file** for the text your
   meeting tool exported (`.txt`, `.vtt`, `.srt`, `.md` — Zoom, Meet and Teams all export one of
   these). Nothing is captured automatically; this step is always manual.
2. Leave **"Also mark this meeting completed"** ticked. The Intake tab only offers you completed
   meetings that have a transcript, so an un-completed one stays invisible to it.
3. Project → **Intake & Briefs** → pick the meeting → **Extract**.
4. Review the extracted intake and approve it, then **Generate All Briefs**, and on each brief
   **Approve** followed by **Generate Tasks**.

It is worth doing when a kickoff call covered a lot of ground. For a straightforward engagement the
task library is faster.

### Then, for every task

- **Assign it.** Unassigned tasks do not appear in anyone's workload and generate no notifications.
- **Give it a due date.** Due dates drive the calendar, the timeline, the overdue counter, and the
  reminder cron.
- **Estimate hours** if you want the Team Workload panel to mean anything.

**Verify:** the project Overview now shows a real **Total Tasks** figure, **Status Breakdown** has
bars rather than "No tasks to display", and **Team Workload** lists people rather than "No tasks
assigned yet".

---

## Step 6 — Bring your team in

**Where:** `/team` → **Invite Member**.

Enter an email and a role, optionally a department and job title, and press **Send Invitation**. The
hierarchy is `admin > manager > creator > developer > viewer`. **Inviting, changing roles, removing
members and managing departments are admin-only** — a manager can run projects but cannot grow the
team, and will not see the button at all.

| Role | Can |
| --- | --- |
| **Admin** | Everything, including org settings, integrations, and social disconnects |
| **Manager** | Create and edit projects, meetings, briefs; grant client portal access |
| **Creator** | Work tasks and content; cannot change project settings |
| **Developer** | Same working access, oriented to build work |
| **Viewer** | Read only |

Project settings, deletion, invoices, and client access grants are manager-and-above — a creator will
not see the **Settings** button on a project at all.

**There is no "client" option in that role list, and that is deliberate.** Client is a real role, but
it is granted per brand from the brand's own page, not from Team. Step 7 is where that happens.

Three more things about invitations:

- The link **expires after seven days**. Sending a fresh invitation to the same address cancels the
  previous one.
- Once anything is outstanding, admins get a **Pending invitations** card above the member list
  showing each address, its role and its expiry. **Cancel** kills the link immediately.
- The invite is refused if it would take you past your plan's seat limit — three members on Starter,
  ten on Pro, unlimited on Agency.

> Analytics, the AI tools and the knowledge base are **not** role-gated. Everyone in the organization
> can open them. The real gates are the ones above, plus invoices (manager) and billing (admin).

---

## Step 7 — Give the client a way in

**Where:** **Brand → Client Access**.

The portal is what makes approvals stop happening in email. Your client signs in, sees only their own
brand, reviews what is waiting, and approves or asks for changes — and those actions move the task
in your board automatically.

Granting access is manager-and-above.

**The client must already have an account before you can grant access.** There is no client
invitation flow: `Grant Access` looks up an existing user by email address and fails with **"No user
found with that email. They must sign up first."** otherwise. So the sequence is:

1. The client creates an account at `/signup`.
2. You grant that email access under **Brand → Client Access**.
3. They sign in and land on `/portal`.

Note that `/signup` asks for an organization name and creates one for whoever signs up. Portal access
is granted per brand and works regardless, but it does mean your client's account is not a member of
your agency organization — which is what you want, and also why they cannot be invited through
`/team`.

**What the client sees:** `/portal` is a brand picker headed **My Brands**. Opening their brand gives
three tabs:

- **Content Review** — every task sitting in **Client Review** for that brand, with **Approve** and
  **Request Changes**, and any deliverables attached to the task shown alongside.
- **Project Milestones** — your phases per project, with "n of m phases complete".
- **Invoices** — the invoices you have sent them, with a PDF download.

Nothing else. They cannot see other brands, your internal comments, or your board.

---

## Step 8 — Run one post all the way through

Do this once, end to end, before you onboard the client. It exercises every dependency above and
tells you exactly where your setup is thin.

1. **Create or pick a task** in the project. On a Content Ops or Full Service project the task detail
   panel has a **Content** tab.
2. **Open the Content tab and add a content item.** Choose the platform, write the body, add hashtags
   and media. Every save is versioned: type into the **Change note (optional)** box next to **Save**,
   and **Version History** lists the earlier versions with a **Restore** button on each.
3. **Move the task to Internal Review.** Your team reviews on the board or in `/queue`.
4. **Move it to Client Review.** It now appears in the client's portal.
5. **Have the client approve.** The task flips to **Approved** and lands in the Approved column of
   `/queue`. If they request changes instead, it drops back to **In Progress** with their comment
   attached.
6. **Schedule it.** In `/queue`, drag the card from Approved onto Scheduled — or use its **Schedule**
   button — and pick a date and time. The task moves to **Scheduled** automatically.
7. **Publish.** Either wait for the publish job (every fifteen minutes), or press the button on the
   scheduled card. **Which button you get tells you whether your setup is real:** with a live
   connection for that platform you get **Publish Now**, which actually posts. Without one you get a
   plain **Publish**, which only stamps the item as published inside Agency Beats. If you are seeing
   **Publish**, go back to Step 1e.

**Verify:** the item reaches the Published column, and the history icon on the card opens **Publish
History** showing a **Success** badge with a **View post** link through to the live post. Failures
are recorded there too with the error message and a **Retry** button — that log is the first place to
look whenever a post does not appear.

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

**`/invoices`** — manager or admin. **New invoice** takes the client, currency, issue and due dates,
an optional tax percentage, line items and notes, and saves as a draft; nothing is visible to the
client until you use **Send to client**, which renders the PDF on the server, stores it, and emails
it to the brand's primary contact. Marking it **Paid** is you recording that they settled it; no
money moves through the app.

The lifecycle is deliberately strict: drafts can be edited or deleted; a sent invoice can only be
marked paid or voided; a paid invoice cannot be voided; voiding keeps the number so the sequence
never has gaps.

For a retainer, use the **Recurring** tab and **New retainer** instead of raising the same invoice by
hand. It issues monthly, quarterly or yearly. Three things to know:

- Invoices arrive as **drafts** unless you turn on **Send automatically**, so nothing reaches the
  client without you looking at it first. With it on, each one is rendered, stored and emailed
  unattended — so make sure the brand has a contact with an email address, or the run reports it as
  undelivered.
- The billing **Day** is capped at 28, so it exists in every month and never drifts.
- **Ends (optional)** closes the schedule out on a date.

The daily scheduled job issues due retainers on its own. A schedule that is due also shows an amber
banner with **Generate due invoices**, so you can always issue on demand.

---

## Verification checklist

Walk this before you tell the client you are live. Every line is something that silently does
nothing if it is missing.

**Brand**

- [ ] Brand has a description and website URL
- [ ] **Platforms are ticked** for every network you will post to
- [ ] Client contacts added, **one of them marked Primary and holding an email address** (this is who
      invoices are sent to)
- [ ] Colors, fonts, and logo/assets uploaded
- [ ] Social accounts connected — a connected card on Brand → Social for each platform

**Voice and knowledge**

- [ ] Brand Strategy has pillars, at least one persona, and a tone profile
- [ ] The "Context loaded" line in the AI tools names pillars and personas, not just platforms
- [ ] Key client documents uploaded to the Knowledge Base, **Assign to Brand set to this client**,
      and status **Ready**

**Project**

- [ ] Project type matches the work (Full Service, or two projects) — it cannot be changed later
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
- [ ] The scheduled card offered **Publish Now**, not the plain **Publish**
- [ ] Publish History shows a Success with a working **View post** link
- [ ] A scheduled item published on its own — proving the cron is actually running

---
## Current limitations

Verified against the codebase on 2026-07-30. Everything previously listed here as unwired has since
been built; what remains are genuine boundaries of what the product does, not missing plumbing.

### Nothing records or transcribes your calls

Meetings give you a video room and somewhere to keep the transcript. They do not produce one. Every
transcript in the system was pasted or uploaded by a person, which matters because the Intake &
Briefs chain in Step 5 cannot start without one.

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
