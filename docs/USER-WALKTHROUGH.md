# Agency Beats - User Walkthrough

A step-by-step catalog of every feature and user flow in the Agency Beats platform.

---

## Table of Contents

1. [Marketing Site & Public Pages](#1-marketing-site--public-pages)
2. [Authentication & Onboarding](#2-authentication--onboarding)
3. [Dashboard Home](#3-dashboard-home)
4. [Brand Management](#4-brand-management)
5. [Project Management](#5-project-management)
6. [Task Workflow & Boards](#6-task-workflow--boards)
7. [Content Calendar](#7-content-calendar)
8. [Timeline](#8-timeline)
9. [Publishing Queue](#9-publishing-queue)
10. [Meetings & Video Rooms](#10-meetings--video-rooms)
11. [Messages](#11-messages)
12. [AI Agents](#12-ai-agents)
13. [Knowledge Base](#13-knowledge-base)
14. [Analytics Dashboard](#14-analytics-dashboard)
15. [Notifications](#15-notifications)
16. [Task Library](#16-task-library)
17. [Team Management](#17-team-management)
18. [Invoices](#18-invoices)
19. [Billing & Subscription](#19-billing--subscription)
20. [Settings & Integrations](#20-settings--integrations)
21. [Client Portal](#21-client-portal)
22. [In-App Walkthrough](#22-in-app-walkthrough)
23. [User Roles & Permissions](#23-user-roles--permissions)

---

## 1. Marketing Site & Public Pages

**Route:** `/`

The public-facing website introduces Agency Beats to prospective users.

### Pages

| Route | Purpose |
|-------|---------|
| `/` | Homepage |
| `/about` | Company story and capabilities |
| `/contact` | Contact details and a contact form (posts to `/api/contact`) |
| `/docs` | Documentation hub: nine category cards |
| `/docs/api` | API reference |
| `/guide/client-portal` | Client Portal Guide - how an agency sets up and runs the portal for its clients |
| `/guide/walkthrough` | User Walkthrough - the web rendering of this document, with a sticky section sidebar |
| `/privacy` | Privacy policy |
| `/terms` | Terms of service |
| `/cookies` | Cookie policy |

On `/docs`, only the four **API Reference** links are live; every other card link is rendered as inert text marked *(coming soon)*. The search bar at the top of `/docs` is decorative - it is not an input.

### Homepage Sections (top to bottom)

1. **Marketing Header** - logo, five anchor links, **Login** and **Start Free Trial**
2. **Hero**
3. **Stats Bar**
4. **Product Preview** (`#product-preview`)
5. **Problem Section**
6. **Solution Section** (`#solutions`)
7. **Workflow Section** (`#workflow`)
8. **Features Grid** (`#features`)
9. **AI Showcase** (`#ai-agents`)
10. **Analytics Preview** (`#analytics`)
11. **Portal Docs** (`#portal`)
12. **Integrations** (`#integrations`)
13. **Testimonials**
14. **Pricing** (`#pricing`) - Starter, Pro, Agency, driven by the same plan config the Billing page uses
15. **CTA Section**
16. **Marketing Footer** - Product / Resources / Company / Legal columns, plus a newsletter signup

The header links are all anchors into the homepage (`Product`, `Solutions`, `Integrations`, `Pricing`, `Resources`). The footer's Resources column is where the two guides live.

---

## 2. Authentication & Onboarding

### 2.1 Sign Up

**Route:** `/signup`

**Steps:**
1. Enter **Your name**
2. Enter **Organization name**
3. Enter **Email**
4. Set **Password** (minimum 6 characters)
5. Click **Create account**

There is no Google option on signup - email and password only.

**What happens behind the scenes:**
- A Supabase Auth user is created and auto-confirmed; no verification email is sent
- An organization record is created with a slug
- The user is added as the organization's **admin**
- JWT claims are set with `organization_id` and `user_role`
- The user is signed in and redirected to `/projects`

If an organization with the same slug already exists, signup is refused with a message telling you to ask an admin there for an invite instead.

### 2.2 Sign In

**Route:** `/login`

**Option A - Email/Password:**
1. Enter **Email** and **Password**
2. Click **Sign in**
3. Redirected to the page you originally requested, or `/projects`

**Option B - Google OAuth:**
1. Click **Continue with Google**
2. Complete the Google consent screen
3. Redirected back via `/auth/callback`

**Redirect behavior:** If you request a protected page while logged out, you are sent to `/login?redirect=/original-page` and returned there after signing in. If you are already signed in and visit `/login` or `/signup`, you are sent to `/dashboard`.

### 2.3 Forgotten Passwords

| Route | What it does |
|-------|--------------|
| `/forgot-password` | Enter your email, click **Send reset link**. The confirmation reads "If an account exists for {email}, a link to choose a new password is on its way. It expires in an hour." |
| `/reset-password` | **Choose a new password** - new password and confirmation, both minimum 6 characters. You are signed in once it is saved and sent to `/projects`. An expired link shows "This link has expired". |

### 2.4 Team Invitation

**Route:** `/invite/[token]`

**Admin side (sending the invite):**
1. Go to the Team page
2. Click **Invite Member**
3. Enter an email address and a role, optionally a department and job title
4. Send the invite - an email goes out with a unique link that expires in **7 days**

**Invitee side (accepting):** the page adapts to whether you already have an account.

| Situation | What you see |
|-----------|--------------|
| Already signed in | A single **Accept Invitation** button, plus a *Switch account* link |
| Not signed in | **Your name** and **Choose a password** (minimum 6 characters), then **Accept & create account**. The email address is fixed by the invitation. |

Either path lands you on `/projects`. An invalid or used token shows "Invitation not valid".

---

## 3. Dashboard Home

**Route:** `/dashboard`

The page you land on after signing in. Every list here reads across the **whole organization's active projects** - nothing is filtered down to your own work, which is what makes it useful for spotting work stalling on someone else.

### What You See

| Section | Content |
|---------|---------|
| **Greeting banner** | Time-of-day greeting with your first name, and a one-line summary of tasks due today, overdue count and active project count |
| **Stats grid** (5 cards) | Active Clients, Active Projects, Tasks Due Today, Overdue Tasks, Team Members |
| **Today's Tasks** | Tasks due today, with a count badge |
| **Pending Approvals** | Everything sitting in Internal Review or Client Review, with a count badge |
| **Active Projects** | Per-project progress bars with completed/total task counts and a **View all** link |
| **Upcoming Deadlines** | The next seven days grouped by date, with a **Calendar** link |
| **Team Workload** | A bar per team member, broken down into in progress, done and overdue |
| **Upcoming Meetings** | Meetings coming up |
| **Recent Activity** | A chronological feed with a **Load more** button |

There is no digital clock, no task-breakdown panel and no "recent tasks" list on this page.

### Details worth knowing

- Only **Active Clients**, **Active Projects** and **Team Members** are links. Tasks Due Today and Overdue Tasks are read-outs.
- The Overdue Tasks card turns red once there is at least one.
- Today's Tasks and Pending Approvals each show at most **8** rows and exclude anything already Done or Published. Each row opens the project the task belongs to.
- Upcoming Deadlines marks today in amber and anything past in red.
- Workload bars are scaled against the busiest person, not against a fixed capacity.

---

## 4. Brand Management

### 4.1 Brands List

**Route:** `/brands`

**What you see:** four counters, a control row, then a responsive grid of brand cards (up to 3 columns).

**Counters:** Total Brands (active only), Active Projects, Total Tasks, Team Members.

**Controls:**

| Control | Options |
|---------|---------|
| **Search brands** | Filters by name, debounced |
| **Platform** | All Platforms, Instagram, Facebook, X (Twitter), LinkedIn, TikTok, YouTube, Blog, Newsletter, Other |
| **Status** | All Status, Active, Archived |
| **Sort** | Name, Recently Updated, Most Projects, Most Tasks |
| **New Brand** | Opens the creation form |

**Each card shows:** the logo (or a colour-hashed initial), the name, a two-line description, three tooltipped counts (projects, tasks, team members), platform badges in each platform's colour, and markers for Website and Guidelines once those are filled in.

**Archiving, not deleting:** hovering a card reveals a three-dot menu with **Edit Brand**, **View Projects** and **Archive Brand** (or **Restore Brand**). Archiving is a soft flag: the card stays on the list at reduced opacity and drops out of the Total Brands counter. There is no hard delete in this UI.

### 4.2 Create Brand

**Route:** `/brands/new`

| Field | Notes |
|-------|-------|
| **Brand Name** | Required |
| **Description** | Free text |
| **Website URL** | Free text |
| **Logo** | Upload, replace or remove. PNG or JPG up to 5MB |
| **Platforms** | Nine checkboxes |

Click **Create Brand** to land on the new brand's page. Colours and fonts are not set here - they live on the Guidelines tab.

### 4.3 Brand Detail

**Route:** `/brands/[id]`

**Header:** logo, name, description, and an **Edit** button.

**7 Tabs:**

| Tab | Contents |
|-----|----------|
| **Overview** | Read-only Details, Platforms, Brand Colors and Brand Fonts cards |
| **Contacts** | Contact list plus an add form: name, job title, email, phone, notes, and a primary-contact checkbox |
| **Guidelines** | Editable brand colours and fonts, each with an optional usage note, plus a Saved AI Notes card |
| **Assets** | Asset library with a type filter and an **Upload Asset** dialog |
| **Social** | Social media connections for this brand - this is where accounts are actually connected |
| **Knowledge Base** | Documents scoped to this brand, with an **Add Knowledge** button |
| **Client Access** | Grant or revoke portal access by email |

The tab can be preselected with `?tab=`.

The primary contact set on the **Contacts** tab is the address invoices are emailed to, and the first colour added on **Guidelines** becomes that brand's dot in the Calendar brand filter.

### 4.4 Edit Brand

**Route:** `/brands/[id]/edit`

The same form as creation, pre-populated.

### 4.5 Ongoing content project

Each brand can have one **standing project** called *<Brand> — Ongoing content*: a permanent Content Ops project for recurring social content, so weekly posts don't need a new project every month. It is created the first time an agent sends that brand a content batch (see [Publishing Queue](#9-publishing-queue)), or ahead of time with `scripts/ensure-standing-projects.ts`.

A standing project is **always Active**. It cannot be completed, paused or archived (the database refuses it), and its Settings dialog shows a note instead of a status picker. It is hidden from the Timeline and, by default, from the Projects list, but it appears normally on the Kanban, Calendar and Queue. Deleting it still works and removes its posts; the next agent batch creates a fresh one.

Agents propose content into this project through the [agent API](AGENT-API.md); people approve, schedule and publish it exactly as any other content.

---

## 5. Project Management

### 5.1 Projects List

**Route:** `/projects`

**What you see:** four counters, a control row, then a **single-column list** - one full-width row per project. It is not a card grid.

**Counters:** Active, Completed, With Overdue, Total.

**Controls:**

| Control | Options |
|---------|---------|
| **Search projects** | Filters by name, debounced |
| **Type** | All Types, Content Operations, Web Build, Full Service |
| **Status** | All Status, Active, Draft, Paused, Completed, Archived |
| **Sort** | Recently Updated, Due Date, Progress, Client Name |
| **Show ongoing content** | Off by default. Turn on to include each brand's standing *Ongoing content* project (see [4.5](#45-ongoing-content-project)), marked with an **Ongoing** badge |

**Each row shows:** brand logo, project and brand names, end date, a type badge, a status badge, and a health dot; below that a progress bar, "X/Y tasks" with a percentage, a red overdue count when there is one, and up to three assignee avatars with a `+N` overflow.

The health dot is calculated, not set by hand: **On Track** (green), **At Risk** (amber) or **Off Track** (red), driven by how much work is overdue and whether the end date has passed with work outstanding.

### 5.2 Create Project

**Route:** `/projects/new`

| Step | Field |
|------|-------|
| 1 | **Project Type** - Content Ops, Web Build or Full Service (Full Service is the default) |
| 2 | **Brand** (required) |
| 3 | **Project Name** (required) |
| 4 | **Description** |
| 5 | **Start Date** and **End Date** |
| 6 | **Service Templates** - optional multi-select |

The ten service templates are **Website, SEO, Content, Social Media, Paid Ads, Email Marketing, Branding, CRO, Analytics, Strategy**. Each tile shows a live task count drawn from the Task Library.

Creating a project needs a **manager or admin** role. On creation the app also attaches a workflow template, creates phases for web build and full service projects, sets aside a meeting room, and opens a `#project-name` chat channel.

If you picked any services, you are taken to the new project's Tasks tab with the task selection drawer already open; otherwise straight to the project.

### 5.3 Project Detail

**Route:** `/projects/[id]`

**Header:** brand logo, project name, type badge, health badge, and the brand name. Two buttons sit on the right: **Room**, and **Settings** for managers and admins.

**Tabs:**

| Tab | Shown For | Purpose |
|-----|-----------|---------|
| **Overview** | All | Project summary and key dates |
| **Tasks** | All | Work grouped by service, then by phase, with collapsible sections and summed estimates |
| **Board** | Content Ops, Full Service | Kanban board |
| **Phases** | Web Build, Full Service | Phase tracker with milestones |
| **List** | All | Flat task list |
| **Meetings** | All | Project-specific meetings |
| **Intake & Briefs** | All | AI extraction of structured intake from a completed meeting transcript, then per-service briefs |
| **Emails** | All | Threads from a connected Gmail or Outlook account, linked to this project |
| **Team** | All | Assigned team members |
| **Chat** | All | Realtime project channel, with an unread badge |

The tab can be preselected with `?tab=`.

### 5.4 Project Room

**Route:** `/projects/[id]/room`

Every project has a standing video room, created with the project. The lobby offers:

- **Copy Guest Link** - a `/meet/{slug}` URL a client can open without an account
- **Start Session** - opens the LiveKit room with the participants/notes/chat/AI sidebar
- **Session History** - the last ten sessions with duration, participant count, and a Transcript badge where one exists

When a session ends the app summarises it, notifies the people who were there, and emails the summary out, guests included.

---

## 6. Task Workflow & Boards

### 6.1 Task Statuses

There are **eleven** task statuses:

| Value | Label |
|-------|-------|
| `backlog` | Backlog |
| `todo` | To Do |
| `in_progress` | In Progress |
| `in_review` | Internal Review |
| `client_review` | Client Review |
| `approved` | Approved |
| `scheduled` | Scheduled |
| `publishing` | Publishing |
| `published` | Published |
| `blocked` | Blocked |
| `done` | Done |

**Publishing** is a machine-only status. The scheduled publisher claims a task by moving it into Publishing and reverts it if the post fails; no picker in the app offers it.

Priorities are a 0-4 scale shown as **None, Low, Medium, High, Urgent**. A task at priority None shows no badge on a board card.

### 6.2 Kanban Board (Content Ops and Full Service)

The Board tab shows **six** of the eleven statuses as columns:

```
To Do → In Progress → Internal Review → Client Review → Approved → Done
```

Tasks in Backlog, Scheduled, Publishing, Published or Blocked do not appear on this board.

**Each column header** carries a status colour dot, the title, a count, and a `+` button that creates a task already set to that status.

**A task card shows:** the title; a sparkle icon when the task was AI-generated; a priority badge when priority is above None; up to two tags plus a `+N`; the due date; and a single-letter assignee avatar.

**Drag and drop** moves a card between columns and saves the new status, rolling back with a "Failed to move task" toast if the save fails. Reordering within a column is not persisted.

### 6.3 Task Detail

Clicking a task opens a **panel that slides in from the right**. There is no standalone task page.

| Sub-tab | Shown for | Contents |
|---------|-----------|----------|
| **Details** | Always | Title, description, status, priority, assignee, due date, a read-only tag list, and - on content projects - a Scheduling block with a **Schedule**/**Change** button |
| **Content** | Content Ops, Full Service | The rich-text content editor. Items that came with a production brief (agent batches) show a collapsed, read-only **Production brief** above the copy: media brief, numbered shot list and notes |
| **Files** | Web Build, Full Service | Deliverables: upload files, **Import from Figma**, per-deliverable status, change notes and version history |
| **Comments** | Always | Threaded comments, one level of replies, an **Internal** toggle that hides a comment from the client, and **Resolve** |

Comments do **not** support @mentions - mentions exist in chat only. Files attach to deliverables rather than directly to tasks, so they are available on web build and full service projects.

### 6.4 Phase Tracker (Web Build and Full Service)

Phases are copied from a workflow template when the project is created. The web build template has **six** phases:

```
Discovery → Wireframe → Design → Development → Testing → Launch
```

Each phase has a status of **Not started / In progress / Completed / Skipped**, and each row shows the phase name, the status (a dropdown for managers and admins, a static badge for everyone else), a task count, and a thin progress bar. Progress counts tasks that are Done or Approved.

Managers and admins get a **Milestone** button per phase, which sets a milestone name and a target date. Those dates are what draw the amber diamonds on the Timeline and what the client sees on the portal's Project Milestones tab.

---

## 7. Content Calendar

**Route:** `/calendar`

Three sources are merged onto one grid: **task due dates**, **content items scheduled from a task**, and **meetings**. The header keeps a running count of each for the range in view, plus a red **Deadlines** count of tasks still open.

### Views and navigation

| Control | Behaviour |
|---------|-----------|
| **Month / Week / Day** | Tabs on the right |
| **Back / forward arrows** | Step by month, week or day depending on the view |
| **Today** | Jumps back to now |
| **Brand filter** | Narrows the whole page to one client, with a colour dot per brand |
| **Legend** | Shows which colour belongs to which event type |

### Actions

- **Drag to reschedule** works in **Month and Week** views. Tasks get a new due date; content and meetings keep their time of day and only move the date. A toast confirms the move and a failure puts the event back. Day view has no dragging.
- **Quick create**: hover any day cell in Month or Week and a small `+` appears in the corner; Day view has an **Add Event** button instead. Both open the same **Create Event** dialog with the date pre-filled.
  - **Task** tab: Title, Project (active projects only), Due Date
  - **Meeting** tab: Title, Date, Time, Duration, Type (Internal / Client / Review). This tab is **disabled unless you are a manager or admin**.
- A month cell shows three events, then a **+N more** link. That link and the day number both switch you into Day view.

### Two things the calendar does not do

- **Grid events are not clickable.** They are read-outs; go back through the project or the meeting to open the detail. What *is* clickable is the day number, the "+N more" link, and the hover `+`.
- **Google Calendar events are not merged onto the grid.** The legend includes a green **Calendar** entry, but no event of that type is ever produced. Connecting Google Calendar in Settings syncs events into the database; the Calendar page does not read them.

On a wide screen (1280px and up) an **Upcoming** panel sits to the right of the grid listing the next ten events from today, with Today and Tomorrow spelled out. It is hidden on narrower windows, and its rows are not links either.

---

## 8. Timeline

**Route:** `/timeline`

A Gantt chart of every task in your **active** projects, grouped by brand and then by project down the left-hand side. Projects that are not active are left out entirely, and so are the brands' standing *Ongoing content* projects, which have no start or end. When the chart loads it scrolls itself so today sits near the left.

The chart is built in-house. It is not a third-party Gantt widget.

### Controls

| Control | Options |
|---------|---------|
| **View mode** | Day, Week, Month, Quarter (Month is the default) |
| **Filters** | Brand, Project, Assignee, Status, Priority |
| **Clear** | Drops every filter at once; only appears when a filter is set |
| **Zoom** | A slider from **50% to 300%**, with buttons either side and a live percentage |

Brand and project rows in the left column collapse when clicked.

### Interacting with bars

- **Drag a bar sideways** to shift the start and due date together.
- **Drag the right edge** to change only the due date. There is no left-edge handle.
- Both save on release and roll back with a toast if the save fails. These are the same task records the project boards use.
- **Hover a bar** for status, priority, assignee and both dates.
- **Double-click empty chart space** to open **Quick Add Task** against the project of the row you clicked, with that day as the start date and the due date three days later.

A task with no start or due date is still drawn - from the day it was created, for three days - so dragging its bar is the quickest way to give it real dates.

### What is drawn

- A blue **Today** line running the full height, with a label pill
- Weekend shading, and a tint on today's column
- Bars coloured by status, dimmed when done, outlined red when overdue
- **Dashed grey arrows** joining tasks that depend on each other
- **Amber diamonds** on a project row wherever one of its phases has a milestone date

Zoom, filters and collapsed rows survive moving around the app but reset on a full page reload. The view mode is not persisted at all.

---

## 9. Publishing Queue

**Route:** `/queue`

Every content item whose task has reached the publishing stretch of its life. Two filters at the top - **All Brands** and **All Platforms** - narrow the whole board.

Two address parameters preset the page, and the **New content batch** notification uses both: `?brand=<id>` selects that brand, and `?status=in_review` opens the **List** view showing only In Review items, with a **Showing In Review only ✕** chip to clear it.

### Pipeline view

Four columns, with live counts beside the page title:

| Column | Task statuses | Drag from | Drop onto |
|--------|---------------|-----------|-----------|
| **In Review** | Internal Review, Client Review | No | No |
| **Approved** | Approved | Yes | No |
| **Scheduled** | Scheduled | Yes | Yes |
| **Published** | Published | No | Yes |

So the legal drags are Approved → Scheduled and Approved or Scheduled → Published. Dropping onto Scheduled opens the Schedule dialog; dropping onto Published asks you to confirm that the post is already live, because nothing is sent.

### Card buttons

| Column | Buttons |
|--------|---------|
| In Review | **Approve** for managers and admins (moves the task to Approved in one click); static **Awaiting Review** text for everyone else |
| Approved | **Schedule** |
| Scheduled | **Publish Now** *or* **Mark as published**, plus **Reschedule** and an **X** that unschedules |
| Published | **View** when there is a URL, otherwise static **Published** text |

Hovering also reveals a history icon (**View publish log**) and an **Open task** link.

Items proposed by an agent carry an **Agent** badge and their **batch label** (for example *Sawa — week of 8 Dec*) under the brand name.

**Approve** only moves items that are still in review. If someone else has already approved, scheduled or sent an item back, it is skipped and a toast says how many were left as they were. Approving is recorded in the activity log and notifies the task's assignee and reviewer, exactly like a status change on the Kanban.

### Publish Now and Mark as published

Which of the two a scheduled card offers depends on whether that brand has a live, active connection for that platform:

- **Publish Now** really posts to Facebook, Instagram, X or LinkedIn.
- **Mark as published** only records the item as published inside Agency Beats. It does not post anywhere, and asks you to confirm that the post is already live.

A post needs a **platform** before it can be approved from the Queue or scheduled. In content projects you choose it when creating the task (**Not a post** for anything that will not be published); change it later in the task's **Content** tab. TikTok, YouTube, blog and newsletter items can be scheduled as a plan, but you post them yourself.

A green or red dot beside the platform badge shows the connection state. Accounts are connected per brand, on the brand's **Social** tab.

### Nothing goes out without approval

A post must be **Approved** before it can be scheduled, published with **Publish Now**, retried, or marked as published. Anyone who tries earlier is told it needs approval. Only managers and admins can approve; the database enforces this on every screen, so a creator dragging their own post to Approved on the Kanban is refused. Once a post is approved, creators can schedule and publish it. Viewers cannot publish.

If a creator changes the copy, media, hashtags or platform of an approved post, it goes **back to In Review** and its scheduled date is cleared; the editor says so, and managers are notified. Edits by managers and admins keep the approval.

A post in **Client Review** can also be approved by the client in their portal. They see the text, hashtags and media, never the internal notes. Their decision and comment are saved on the task, and its assignee, its reviewer and every manager and admin are notified. *Request Changes* moves it back to In Progress.

### Images and hashtags

Both are added under the copy in the task's **Content** tab and saved with it. A post can have up to 10 images: JPG, PNG or GIF, 10 MB each. The arrow on an image moves it earlier, and the first one leads the post. Hashtags are typed with or without the `#` and are added after the copy when it is published, leaving out any the copy already contains.

| Platform | Images | Hashtags |
|---|---|---|
| Facebook | Up to 10 in one post | Yes |
| LinkedIn | Up to 10 | Yes |
| Instagram (not enabled yet) | One | Yes |
| X | Not supported: publishing is refused rather than dropping them | Yes |

Videos cannot be published yet.

### Scheduling and automatic publishing

The **Schedule Content** dialog asks for a date and a time, starting at 09:00; days before today are disabled. **Reschedule** reopens it with the current date filled in.

A scheduled job runs **every fifteen minutes**, claims anything whose time has passed, and posts it. A failed attempt is put back and retried up to **three** times before it is treated as a permanent failure, and you get a notification at every stage. If the platform token has expired the app tries to refresh it first, and only asks you to reconnect when that also fails. Tasks are claimed atomically, so a double-firing job cannot double-post.

### Bulk actions and the List view

Hovering a card reveals a checkbox. Tick a few and a bar appears at the bottom of the screen: **N selected**, **Approve N** (managers and admins, when any selected item is in review), **Mark as published**, **Unschedule All**, **Clear**. In the List view, **Select all N in review** ticks every In Review item at once, so a whole batch can be approved in two clicks.

The **List** tab drops the columns and groups everything by scheduled date instead - **Today**, **Tomorrow**, then the weekday, and finally **Unscheduled**. Drag and drop is Pipeline-only.

---

## 10. Meetings & Video Rooms

### 10.1 Meetings List

**Route:** `/meetings`

Every meeting in the organization, grouped by when it happens. Three counters under the title track upcoming meetings, meetings completed this week, and completed meetings that still have nothing written up.

- **Next Up** cards at the top show only meetings you are on
- Groups run **Today, Tomorrow, This Week, Upcoming, Earlier**
- Filter by search, brand, type, status, and a date range

**Schedule Meeting** asks for a title, a type of **Internal / Client / Review**, a duration between fifteen and ninety minutes, a date and time, and optionally a brand and a project. **Creating a meeting requires a manager or admin role.** Whoever creates it becomes the host and is added as a participant, and a video room is set aside at the same time.

### 10.2 Meeting Detail

**Route:** `/meetings/[meetingId]`

**Header:** title, status badge, type badge, date, time, duration and description, with **Join Meeting** and, for the host, edit and invite controls.

**4 Tabs:**

| Tab | Contents |
|-----|----------|
| **Details** | Meeting Type, Status and Duration cards |
| **Transcript** | The stored transcript and summary, plus the paste/upload panel |
| **AI** | Meeting Summarizer, and - once a summary exists - the Brief Generator |
| **Participants** | Participant list with an **Add Participant** button |

**Only the host** can cancel a meeting or change its status. Only people on the participant list can get a token for the room, and anyone added as a **viewer** can watch and listen without publishing camera or microphone.

### 10.3 Transcripts are pasted or uploaded

Agency Beats does **not** capture the words of a scheduled call for you. There is no live transcription sidebar and nothing in the app streams audio to a transcription service.

Instead, on the **Transcript** tab you paste the transcript your meeting tool exported, or upload it as a file - `.txt`, `.vtt`, `.srt` or `.md`. Leave **Also mark this meeting completed** ticked: a project's **Intake & Briefs** tab only reads transcripts from meetings that are marked completed.

### 10.4 Turning talk into work

The **AI** tab writes a summary from a saved transcript. Once a summary exists, the Brief Generator underneath it turns that into a content brief, a set of project requirements, or a change request.

### 10.5 Video Room

Joining a meeting opens a full-screen LiveKit room with video, audio, screen sharing, a participant grid, and mute and camera controls. **Leave Meeting** returns you to the meeting detail. The status moves to In Progress and then Completed as the room opens and closes.

The richer sidebar - participants, transcript, notes, chat and AI - belongs to **project rooms** (`/projects/[id]/room`), not to the meeting detail page.

---

## 11. Messages

**Route:** `/messages`

Organization-wide channels and one-to-one direct messages. The left column lists **General**, **Announcements**, and every DM you are part of. The two channels are created for your organization the first time anybody opens the page.

- Unread conversations show a red count and a bolder name, mirrored by the badge next to **Messages** in the sidebar
- **New DM** opens a searchable list of your teammates
- Opening a conversation marks it read, and so does returning to the tab

**Announcements is admin-only to post in.** Everyone can read it; anyone who is not an admin sees a locked bar where the message box would be, and the server refuses the message as well.

### Writing a message

Enter sends, Shift+Enter adds a line. Typing `@` brings up your teammates, and mentioning someone sends them a notification linking back to the conversation. The paperclip uploads a file of up to 10MB, shown as a removable chip before you send.

### Slash commands

Start the box with `/` to reach the AI commands. Each reads the recent messages in the channel and posts its answer back into the conversation.

| Command | Result |
|---------|--------|
| `/ai summarize` | A summary of the recent conversation |
| `/ai tasks` | Actionable tasks pulled out of the chat |
| `/ai decisions` | The decisions that were made |

### Reactions, pins and threads

Hovering a message reveals an emoji button and an actions menu. You can react from a grid of thirty emoji (click again to take it back), **pin** a message - five per channel, reachable from the banner at the top - and edit or delete your own messages. Replies open in a thread panel on the right, and the parent message shows a reply count and the time of the last reply.

Linking a task or a brief is offered in **project** chat, not here.

---

## 12. AI Agents

**Route:** `/ai`

The sidebar calls this **AI Agents**; the page itself is headed **Marketing AI Workspace**. It is a grid of cards - click one to open its form underneath the grid, click it again to close. Only one tool is open at a time.

### The seven tools

| Group | Tool | What it does |
|-------|------|--------------|
| **Content Creation** | **Ad Copy Generator** | Ad copy for any platform, with brand context |
| | **CTA Suggestions** | High-converting call-to-action variations |
| | **Content Drafter** | Drafts a post from a brief, in the brand's voice, per platform |
| **Research & Analysis** | **SEO Research** | Keyword opportunities and content gap analysis |
| | **Competitor Analysis** | Positioning, content and strategy against named competitors |
| **Performance & Strategy** | **Performance Report** | A narrative report from the same task and content data Analytics charts |
| | **Brand Strategy** | An editor for pillars, personas, tone and objectives - see below |

### What each tool asks for

Every form starts with a brand and then asks for the few specifics that tool needs. Most fields take free text, so a sentence of real detail beats a keyword.

| Tool | Inputs | Button |
|------|--------|--------|
| Ad Copy Generator | Brand, Platform, Campaign Objective, Target Audience, Desired CTA | **Generate Ad Copy** |
| CTA Suggestions | Brand, Industry / Context, CTA Purpose, Placement | **Generate CTAs** |
| Content Drafter | Brand, Platform, Brief / Instructions | **Generate Draft** |
| SEO Research | Brand (required), Focus Topic, Focus URL | **Run SEO Research** |
| Competitor Analysis | Your Brand (required), Competitors one per line (required), Analysis Focus | **Run Competitor Analysis** |
| Performance Report | Brand, Date Range, Report Focus | **Generate Report** |

SEO Research classifies **search intent** - informational, navigational, transactional - for the keywords it proposes. It does not report search volume, and there is no keyword-data source behind it.

### Output stacks up

Answers stream in as formatted markdown below the form. **Ad Copy Generator, CTA Suggestions, SEO Research, Competitor Analysis and Performance Report** keep each run as a numbered variation, so you can generate again and compare: up to **five** are kept, switched with **V1 / V2** tabs, with **Copy** and **Clear** above them. The Content Drafter has a Copy button only, and Brand Strategy produces no output at all.

### What the model is given

Picking a brand does more than label the output. The request is assembled from the brand profile, passages retrieved from the knowledge base, that brand's recent content items and non-internal client comments, its saved strategy, and how you rated earlier outputs.

The blue **Context loaded:** line under the brand select is a live check on that - it counts the content pillars, personas, tone and platforms found for the brand. If it does not appear, the brand has no strategy saved yet.

### Rating output is not cosmetic

Under a finished output sits a row of actions:

| Action | Effect |
|--------|--------|
| **Save** | Kept as an example of what worked |
| **Discard** | Kept as an example of what to avoid |
| **Save to Brand** | Appends the text to that brand's guidelines. Disabled until a brand is selected |
| **Rate:** 1-5 stars | Feeds the same loop |

That feedback loop is scoped per brand *and* per tool, so rating ad copy for one client never bends CTA suggestions or another client's work.

### Brand Strategy is an editor, not a generator

The Brand Strategy card is the odd one out: **it generates nothing.** It is a form whose contents are injected into every other tool on this page. It opens collapsible sections for:

1. **Content Pillars** - name, description, keywords
2. **Audience Personas** - name, demographics, pain points, goals, preferred platforms
3. **Tone & Voice** - voice, tone, do's, don'ts, sample phrases, **Visual Rules** (photography, video, colour and layout do's and don'ts) and **Language & Locale** (for example *British English*). The last two reach every AI tool and the agent API under their own headings, even when voice and tone are blank
4. **Campaign Objectives** - objective, KPIs, target date, status
5. **Competitive Notes** - free text

Press **Save Strategy** when you are done. Saving re-indexes the whole strategy for retrieval, whichever section changed. Filling this in for a brand you work on often is the cheapest way to raise the quality of all the other tools at once.

Generation runs on Anthropic Claude through the Vercel AI SDK, streamed.

---

## 13. Knowledge Base

**Route:** `/knowledge-base`

The page is headed **Agency Intelligence Hub**. It holds the documents your AI tools read. When you add a document its text is extracted, split into segments, and each segment is embedded - which is what lets the AI tools retrieve passages by meaning rather than by keyword match.

### Adding knowledge

**Add Knowledge** opens a dialog with **eight** tabs. Three take raw material; the other five are structured forms that ask the right questions for that kind of knowledge.

| Raw | Structured |
|-----|------------|
| Upload File | Customer Persona |
| Paste Text | Strategy |
| Import URL | Competitor |
| | Campaign |
| | SOP / Process |

Every tab has a category select, an **Assign to Brand** select, and an Agency / Brand / Project scope radio. Dragging a file onto the document grid opens the dialog on Upload File.

### Watching a document become searchable

Each card carries a status badge while the text is processed, and a stats bar at the top counts **Documents**, **Segments Indexed** and **Total Words** for whatever brand you have filtered to.

| Status | Meaning |
|--------|---------|
| **Processing** | Text is still being extracted |
| **Ready** | Indexed, with a segment count on the card |
| **No Text** | Nothing could be extracted - a scanned image, for example |
| **Failed** | Hover the card and use the retry button |

### Asking it questions

The purple **Ask Knowledge Base** card runs a semantic search over your documents and answers from the passages it finds, with four suggested questions to start from. If nothing relevant matches, it says so rather than guessing.

### Retrieval is scoped by brand

With a brand selected in the filter, an answer draws on that brand's documents plus anything filed agency-wide, and never on another client's material. The same rule governs every tool on the AI Agents page, so one client's knowledge cannot leak into work produced for another.

**What enforces this is the Assign to Brand field, not the Scope radio next to it.** The scope radio is a list filter only. A document left as *No brand (agency-wide)* is readable in work for every client - right for your own SOPs and templates, wrong for anything a client gave you.

### Sharing and version history

Click a document to open it. **Share** generates a link at `/kb/share/...` with an optional expiry date and password, counts views, and can be revoked at any time. Documents created through one of the structured forms also get a **History** button for previewing and restoring earlier versions.

A share link only renders **structured** content, so links to Persona, Strategy, Competitor, Campaign and SOP documents show the real thing, while a link to an uploaded file shows only its title and description.

---

## 14. Analytics Dashboard

**Route:** `/analytics`

Analytics reports on the work that lives in this app: projects, tasks and content items. Nothing here comes from ad platforms or social accounts, so the numbers move when your team moves work through the board.

### Filters

Two selects at the top control every card below them; change either and all the charts refetch together.

- **Brand** - All Brands, or a single brand
- **Date range** - Last 7 days, Last 30 days, Last 90 days, Last year, All time

### Overview cards

**Total Brands**, **Active Projects**, **Tasks Completed** (shown as completed over total), **Overdue Tasks**.

All but Total Brands carry a small green or red percentage comparing against the immediately preceding window of the same length - so switching the date range changes what the trend is measured against. When there is no previous window to compare with, the badge reads **New**. On Overdue Tasks the colour is inverted, so a decrease is green.

### Sections and charts

| Section | Charts | Drill-down |
|---------|--------|------------|
| **Task Analytics** | Tasks Over Time (area) | - |
| | Team Workload (stacked bar) | **Yes** |
| **Projects & Status** | Task Status Distribution (donut) | **Yes** |
| | Project Progress (horizontal bar) | **Yes** |
| **Content Pipeline** | Content by Platform (bar) | - |
| | Content Pipeline (funnel) | - |
| **Intelligence** | AI Insights, Compare Periods | - |

**Three of the six charts drill down.** Clicking a workload bar, a donut slice or a project bar opens a sheet from the right listing the matching tasks with priority, status, project and due date - and each row links through to its project. The other three charts take no click.

### The Intelligence row

**AI Insights** sends your task counts to the model and gets back three to five one-line observations about velocity, bottlenecks, capacity and deadlines. It shows "Not enough data to generate insights" until there are tasks in range.

**Compare Periods** puts two ranges side by side for **Tasks Created**, **Tasks Completed** and **Overdue Tasks**, with a Change column that inverts colour on overdue. It has **its own two range selects, which ignore the page date filter** - so you can leave the page on Last 30 days while comparing Last 7 days against Last 90 days inside the card. It does still respect the page brand filter.

### Where this connects

The **Performance Report** tool on the AI Agents page reads the same task and content data and writes it up as prose. Use Analytics to spot the number, and that tool when you need it explained.

Charts are built with Recharts.

---

## 15. Notifications

### 15.1 Notification Bell

**Location:** the top bar, on the right, on every dashboard page.

- A bell icon with an unread badge, capped at **99+**, refreshed every 30 seconds
- Clicking it opens a popover with the **latest 10** notifications
- **Mark all as read** appears in the popover header when there is anything unread
- **View all** at the bottom goes to `/notifications`

The popover is read-only: archive, restore and delete controls appear on the full page, not in the bell.

### 15.2 Notifications Page

**Route:** `/notifications`

**Header:** a bell tile, the title, either "You have N unread notifications" or **"You're all caught up"**, and a **Mark all as read** button when there is anything unread.

**Search and filter:**
- A **Search notifications...** box, debounced, matching notification titles and bodies
- A **Filter** popover headed **Filter by type**, with a checkbox per event type and a **Clear filters** action, plus a count badge on the trigger

**3 Tabs:** **All**, **Unread** (with a red count badge), **Archived**.

**Each notification shows** an icon coloured by type, the title (bold if unread), a body preview, a relative timestamp, and a count chip when several of the same kind have been grouped. Hovering reveals **Archive** (or **Restore** on the Archived tab) and a delete button. Clicking the row marks it read and follows its link.

Pagination is a **Load more** button, twenty at a time. Note that grouping only applies to the unfiltered list, so the group chips disappear as soon as you type in the search box or tick a filter.

### 15.3 Notification Channels

Five channels, configurable per event type in Settings:

| Channel | Delivery |
|---------|----------|
| **In-App** | Realtime, shown in the bell and on the notifications page |
| **Email** | Individual emails via Resend, or batched into a digest |
| **Push** | Native browser notifications (requires permission) |
| **Slack** | Messages to the incoming webhook configured under Settings → Apps |
| **Webhook** | HMAC-SHA256 signed HTTP POST to your endpoint |

### 15.4 Event Types

Fifteen event types exist in the system:

| Event | Configurable |
|-------|--------------|
| Task Assigned | Yes |
| Status Changed | Yes |
| New Comment | Yes |
| Due Date Approaching | Yes |
| Content Scheduled | Yes |
| Content Published | Yes |
| New Content Batch | Yes |
| Meeting Starting | Yes |
| Meeting Ended | No |
| Meeting Summary Ready | No |
| Chat Mention | No |
| Direct Message | No |
| Thread Reply | No |
| Published to Social | No |
| Social Publish Failed | No |

The eight marked **Yes** are the ones the preference grid, the type filter and the webhook event picker offer. **New Content Batch** goes to every active manager and admin when an agent's batch lands in In Review, and links to the Queue filtered to that brand. The other seven still fire and still arrive in-app; they simply cannot be filtered or routed per channel from the UI.

Several of these are driven on a schedule - due-date reminders, digests and queued deliveries all run from the platform's scheduled jobs (see [Settings & Integrations](#20-settings--integrations)).

---

## 16. Task Library

**Route:** `/task-library`

A catalogue of ready-made task templates for the ten service types the app knows about. It is a reference you read from and copy into projects, not a place where work is tracked - templates here are read-only.

**Ten services** in the left sidebar, each showing its task count: **Website, SEO, Content, Social Media, Paid Ads, Email Marketing, Branding, CRO, Analytics, Strategy**.

Choosing a service loads its templates and puts a summary under the title: the number of tasks and the total estimated hours across all of them.

**Templates are grouped by phase.** Each group is a small table with **Task**, **Type** and **Est.** columns; a dash in Est. means that template carries no estimate.

**Narrowing a long service:** the **Search tasks** box matches on task name and description, and the chips underneath filter by task type - only the types that actually appear in the current service are offered. Switching to a different service clears both.

**Getting these into a project:** **Add to Project** asks which project you want, then **Open Task Drawer** takes you to that project with the Tasks tab open and the drawer already filtered to the service you were browsing. The same drawer opens automatically right after you create a project with services attached, so most of the time you never need to come here first.

---

## 17. Team Management

**Route:** `/team`

Everyone in your organization, grouped by department, with what each person is currently carrying. Stats along the top: **Team Members**, **Departments**, **Active Tasks**. Members without a department appear in an **Unassigned** group at the end.

### What a member card shows

Name, job title, skills and a role badge, plus a live workload read from their assigned tasks:

- Counts for active tasks and the projects they span
- An overdue count in red when any assigned task is past its due date
- A capacity bar with a workload label. The bar treats **twelve active tasks as full**, so anyone at the end of the bar has twelve or more open

### Finding people

The search box matches on **name, job title and skills** - the quickest way to find who has done a particular kind of work before. The dropdown next to it narrows to one department or to Unassigned.

### Inviting someone (admin only)

1. Click **Invite Member**
2. Enter an email address and a role
3. Optionally choose a department and a job title
4. The app emails an invitation link that expires in **7 days**

Roles offered here are **Admin, Manager, Creator, Developer and Viewer**. **Client is deliberately not on that list** - client access is granted per brand from that brand's **Client Access** tab, so a client only ever sees the portal.

Inviting the same address again cancels the previous invitation. The invite is refused if it would take you past your plan's seat limit.

### Pending invitations (admin only)

Once there is at least one outstanding invitation, a **Pending invitations** card appears above the member list showing each address, the role it was sent for, and either its expiry date or the word **Expired**. **Cancel** revokes the invitation and the link stops working immediately; you can always send a fresh one afterwards.

### Departments and changes (admin only)

**Departments** opens a dialog to add, rename, recolour or delete departments. Deleting one moves its members to Unassigned rather than removing them. Department colours tint the grouping headers on this page, so picking distinct colours makes a large team much easier to scan.

Admins can also edit any member's role, department and job title from the menu on their card, or remove them from the organization.

### Role Badges

| Role | Colour |
|------|--------|
| Admin | Red |
| Manager | Purple |
| Creator | Blue |
| Developer | Green |
| Viewer | Gray |

---

## 18. Invoices

**Route:** `/invoices`

Invoices are the bills **you raise against your own clients**. They are records and documents: the app numbers them, renders the PDF and emails it, but **it never takes a payment**. Your agency's own subscription to this platform is a different thing entirely, and lives on the [Billing](#19-billing--subscription) page.

Nothing is visible to a client until you send it, and **Mark paid** is you recording that the money arrived - not a payment being collected.

**Every action on this page requires a manager or admin role.** Anyone can open the page, but creating, sending, editing, marking paid and voiding are all hidden and refused below manager.

### 18.1 The Invoices tab

A status filter (**All invoices / Drafts / Sent / Paid / Void**) and, when anything is outstanding, a running total of everything currently sent but unpaid. Each row shows the reference, status, client, issue and due dates, and total.

**New invoice** opens a form for the client, currency, issue and due dates, an optional tax percentage, line items and free-text notes. Line items take a description, quantity and unit price; subtotal, tax and total are recalculated as you type. The invoice saves as a **draft**.

**Send to client** flips the invoice to sent, renders the PDF on the server, stores it, and emails it to the client's **primary contact** with the PDF attached and a link to their portal. A **Download PDF** entry then appears in the row menu. If the client has no contact with an email address, or the send bounces, the toast says so rather than pretending it arrived - the invoice is still sent and still visible in the portal.

### 18.2 The lifecycle is strict

An issued invoice is a document of record, so the app is deliberately inflexible about it:

| State | What you can do |
|-------|-----------------|
| **Draft** | Edit or delete |
| **Sent** | Mark paid, or void |
| **Paid** | Nothing - a paid invoice cannot be voided |
| **Void** | Nothing |

Voiding keeps the number, so the sequence never has gaps.

### 18.3 The Recurring tab

A retainer is a schedule that issues the same invoice every **month, quarter or year**. You set the client, cadence, billing day, first issue date, optional end date and the line items once, and each period produces an invoice from them. The billing day is capped at 28 so every month can honour it.

- **New retainer** creates one; existing schedules can be **Paused**, **Resumed**, **Edited** or **Deleted**
- A banner appears when schedules are due, with a **Generate due invoices** action
- Deleting a schedule keeps every invoice it has already issued

With **Send automatically** on, each generated invoice is rendered, stored and emailed to the brand's primary contact without you touching it. Give that contact an email address first - otherwise the invoice is issued with nowhere to send it, and the generation run reports it in an **undelivered** count.

A scheduled job issues due retainer invoices once a day.

### 18.4 What the client sees

Sent, paid and void invoices appear on the **Invoices** tab of that brand's client portal, with an outstanding-balance banner and a **PDF** download. Drafts never appear. **The client cannot pay from the portal** - there is no payment action there.

---

## 19. Billing & Subscription

**Route:** `/billing`

Billing is what **your agency pays for Agency Beats**. It is separate from the [Invoices](#18-invoices) page, which is what your clients pay you. Everything here is backed by Stripe.

### What You See

| Section | Content |
|---------|---------|
| **Status bar** | Plan name, subscription status, next billing date, current member count, and a countdown of remaining days while you are in a trial |
| **Past due warning** | Appears above everything if a payment failed |
| **Usage** | Progress bars for the two things the plans cap - team members and brands |
| **Plan cards** | The three tiers, with an **Upgrade** button for admins |
| **Payment Method** | The card on file, its expiry, and the next charge date |
| **Billing history** | Recent Stripe invoices with links to download the PDF or open the hosted copy |

Subscription status covers **free, trialing, active and past due**.

### Plan Tiers

| | Starter | Pro | Agency |
|---|---------|-----|--------|
| **Base price** | $0 | $49 / month | $149 / month |
| **Per additional seat** | - | $10 | $8 |
| **Included seats** | 3 | 1 | 1 |
| **Team members** | 3 | 10 | Unlimited |
| **Brands** | 3 | 10 | Unlimited |

**These limits are enforced, not advisory.** Once you are at the seat cap, the Invite Member button on the Team page starts refusing new invitations.

When you pass about **70%** of either limit, a small inline prompt appears under that usage bar naming the next plan and what it would give you. The prompt is admin-only.

### Actions

| Action | Who | Description |
|--------|-----|-------------|
| **Upgrade** | Admin | Hands you to Stripe Checkout and returns you here with a confirmation. Your current plan shows a disabled **Current Plan** button instead. |
| **Update Payment Method** | Admin | Opens the Stripe customer portal, which is also where you change the card, cancel, or pull older receipts than the ones listed here |

Checkout charges the plan's base price **plus a per-seat line priced at your current member count**.

---

## 20. Settings & Integrations

**Route:** `/settings`

Settings is a single page with a searchable nav down the left. Picking a panel swaps the content on the right and writes `?section=` into the address bar, so **any panel can be linked to or bookmarked**. The search box at the top filters the nav by panel name.

You only see the panels your role allows - the nav hides the rest rather than showing something you cannot use.

### 20.1 The panels

| Group | Panel | Heading | Who |
|-------|-------|---------|-----|
| **Workspace** | General | General | Everyone can view; only admins can edit |
| | Organization | Organization | Admin |
| | Account | Account | Everyone |
| **Users & Permissions** | Team Members | *(link to `/team`)* | Manager+ |
| | Departments | *(link to `/team`)* | Manager+ |
| **Integrations** | Email | Email Connections | Everyone |
| | Calendar | Calendar | Everyone |
| | Apps | Apps & Integrations | Admin |
| | Social Media | Social Media | Admin |
| | Webhooks | Webhooks | Admin |
| **Notifications** | Preferences | Notification Preferences | Everyone |
| | Quiet Hours | Quiet Hours | Everyone |
| **Automation** | Auto-Assignment | Auto-Assignment Rules | Manager+ |
| **Security** | API Keys | API Keys | Admin |
| | Audit Log | Audit Log | Admin |

The two entries under **Users & Permissions** are not panels - they are links that navigate away from Settings to the Team page.

### 20.2 Workspace and your account

**General** holds the defaults scheduling reads: **Default Task Duration** (0.5, 1, 2, 4 or 8 hours), **Working Days** (seven toggles, Mon-Fri by default) and **Organization Timezone**. Non-admins see it as a read-only view - the controls are disabled and the save button is hidden.

**Organization** is where an admin sets the organization logo and name, and reads the **Organization ID** for API use.

**Account** is yours alone: avatar, full name, a read-only role, and a **Personal Timezone** that overrides the organization one for you - which matters if part of the team works from somewhere else. A second card handles **Change Email** (a confirmation is sent to the new address) and **Change Password**.

### 20.3 Integrations

| Panel | What it connects |
|-------|------------------|
| **Email** | Gmail or Outlook by OAuth, read and write. Connected accounts list their last sync and can be disconnected; existing threads stay visible |
| **Calendar** | Google Calendar, **read-only - the app never writes to your calendar**. Google Calendar is the only provider offered |
| **Apps** | Two cards: **Figma Integration** (OAuth, plus a Figma team ID list) and **Slack Integration** (an incoming webhook URL you paste in, an Active switch, and **Test Connection**) |
| **Social Media** | An **overview only**. It shows which platforms each brand has connected and links you to that brand to change anything. Connecting and disconnecting happens on the brand's Social tab |
| **Webhooks** | Your endpoint URL and a signing secret the app generates |

**Slack does not have its own settings panel.** It lives inside **Apps**.

### 20.4 Testing before you trust it

Both outbound integrations can be checked without waiting for a real event. Slack has a **Test Connection** button; the webhook panel has **Send Test** and reports the status code it got back.

Webhook payloads are signed with HMAC-SHA256 - verify the `X-AgencyBeats-Signature` header. Leaving the event list empty subscribes you to everything; tick specific events only when you want to narrow it.

The **Delivery Log** sits at the bottom of the Webhooks panel - it is not a separate panel - and appears once a webhook has been saved. It lists **Time, Event, Status, Duration** and per-row actions: an eye icon opening the request payload, and a retry that appears only on failed deliveries.

### 20.5 Notifications

**Preferences** is a grid of the eight configurable event types against the five delivery channels - one toggle per cell. Below the grid, **Email Digest** offers **Off**, **Daily Digest** or **Weekly Digest**.

The Slack and Webhook columns only do anything once the matching integration is configured under Apps or Webhooks.

**Quiet Hours** pauses push, email, Slack and webhook notifications during a window you set; in-app notifications still appear. You configure a start and end hour (hourly granularity), an **Active Days** row of seven day toggles, and a timezone. The default is 22:00-08:00, Monday to Friday, UTC.

### 20.6 Automation

**Auto-Assignment Rules** route new tasks automatically. Each rule has a name, a set of IF conditions, a THEN action, and a numeric priority.

**Conditions** - four, all optional, all defaulting to *Any*:

| Condition | Options |
|-----------|---------|
| **Project Type** | Content Operations, Web Build, Full Service |
| **Platform** | Instagram, Facebook, X (Twitter), LinkedIn, TikTok, YouTube, Blog, Newsletter |
| **Task Type** | The sixteen task types |
| **Service Type** | The ten service types |

**Actions** - three:

| Action | Extra field |
|--------|-------------|
| **Assign to member** | The member to assign to |
| **Round robin** | A checklist of members; at least two are required |
| **Assign to department** | The department. The task goes to whichever member of it has the fewest active tasks |

There is no skill or workload condition. Rules can be created, toggled active or inactive, and deleted - **they cannot be edited** once created.

### 20.7 Security

**API Keys** issues keys for the [agent API](AGENT-API.md). **Generate Key** asks for a name and at least one **scope** - *Read content* (`content:read`), *Propose content* (`content:write`), *Read brands* (`brand:read`), *Read knowledge base* (`kb:read`) - each with a one-line description; **Generate** stays disabled until one is ticked. The key is shown exactly once - copy it there and then, because afterwards only the prefix, scopes, creation date and last-used date are visible.

The list shows each key's scopes. Two labels mean a key no longer works: **No scopes — inactive** (made before scopes existed; create a new one) and **Creator removed — inactive** (the admin who created it has left the organization). Revoked keys are not deleted; they move to a struck-through **Revoked Keys** list. Keys do not expire. No key can approve, schedule or publish content, or touch social connections.

**Audit Log** is a read-only chronological record with **Time, Actor, Action, Entity** columns, paginated by a **Load More** button. There is no filtering, search or export.

### 20.8 Scheduled jobs

A set of platform jobs runs on a schedule via GitHub Actions. They are live, not dormant.

| Frequency | Jobs |
|-----------|------|
| **Every 15 minutes** | Publish scheduled content; deliver queued notifications; sync mailboxes |
| **Hourly** | Sync calendars |
| **Daily, 08:00 UTC** | Issue due retainer invoices; send digests; send due-date reminders |
| **Daily, 03:00 UTC** | Archive old notifications; renew mailbox watches |

---

## 21. Client Portal

A stripped-down, client-facing view. The portal has its own header - the Agency Beats logo, a **Client Portal** badge, a **My Brands** button and **Sign Out** - and none of the main sidebar.

### 21.1 Portal Home

**Route:** `/portal`

Headed **My Brands**. A grid of cards for the brands the client has been given access to, each showing the logo (or initials), name and description. Clicking one enters that brand's portal. With no access yet: "Your agency will grant you access to brands for review."

Access is granted per brand, by email, from that brand's **Client Access** tab.

### 21.2 Brand Portal

**Route:** `/portal/[brandId]`

**3 Tabs:**

| Tab | Content |
|-----|---------|
| **Content Review** | Tasks sitting in Client Review for this brand's projects, with their content item and deliverables |
| **Project Milestones** | Read-only. Active and completed projects with a progress bar and a numbered phase list showing milestone names and due dates |
| **Invoices** | Sent, paid and void invoices with an outstanding-balance banner and a **PDF** download. Drafts never appear |

### 21.3 What a client can do

| Action | Detail |
|--------|--------|
| **Approve** | Opens a dialog with an optional comment. Moves the task to Approved |
| **Request Changes** | Opens a dialog where **a comment is required**. Moves the task back to In Progress |
| **Comment on a design** | For image deliverables, a **Comment** button opens the annotator: click the design to drop a pin where a change is wanted, then write the comment. Your agency sees these against the exact spot |
| **View a deliverable** | **Open** for Figma files, **View** to download others |

Comments a client leaves are never internal, so your team sees them on the task. Clients **cannot resolve** annotations.

### 21.4 What clients cannot do

- Access the main dashboard, projects, brands, team, AI tools or analytics
- Create or edit anything beyond approving, requesting changes, and commenting
- Pay an invoice from the portal
- See draft invoices, internal comments, or any brand they have not been granted access to

---

## 22. In-App Walkthrough

A guided tour that lives inside the app, in a panel down the right-hand side. It is meant to be re-runnable, not a one-time onboarding wizard.

### How to open it

| Entry point | Where |
|-------------|-------|
| **Walkthrough** | At the bottom of the sidebar, above your user menu. It shows an "N left" count once you have started |
| **Run the walkthrough** | Under **Help** in the command palette (Cmd+K on a Mac, Ctrl+K elsewhere) |

### What it is

**Seventeen sections**, one per page of the app, in reading order: an opening orientation, then Dashboard, Brands, Projects, Content Calendar, Publishing Queue, Timeline, Meetings, Messages, Analytics, AI Agents, Knowledge Base, Task Library, Team, Invoices, Billing and Settings & Integrations.

The panel header shows the current section's title and **Section N of M**, with a progress bar beneath it.

### Two ways to read it

- **Step through it.** **Continue** reveals one message at a time. When you reach the end of a section the button becomes **Next section**, which moves you to the next page *and* navigates the app there, so you are always reading about the thing in front of you. **Back** walks it in reverse.
- **Navigate yourself.** If you open a page on your own while the panel is open, the walkthrough follows you and expands that page's section in full - arriving somewhere yourself is a "what is this page" question, not a guided step.

The list icon in the header opens the **section index**: every section with its one-line summary, a tick against the ones you have finished, and a click to jump straight there.

### Messages that point at things

A message marked with a crosshair is about a specific element on the page, and that element gets a ring drawn around it while the message is being read. Hovering an earlier message re-points the ring at whatever it describes.

Targeted messages exist on **Dashboard, Brands, Projects, Calendar and Queue**. If an element a message names is not on screen, nothing is highlighted and the message reads normally.

Messages can also carry a **tip** - a lightbulb block with a non-obvious way to get more out of that area.

### Progress and roles

Progress is kept in your browser's local storage, so it survives a reload and picks up where you stopped. The panel itself does not reopen on its own - you always launch it deliberately.

**Sections above your role are skipped entirely**, so the walkthrough never describes a page you would be bounced out of. In practice that means the Invoices section is hidden below manager, and Billing below admin.

At the end you get a **Start over** button, which forgets all progress and returns to the first section.

Separately from the in-app panel, there is a web rendering of this same catalog at `/guide/walkthrough` on the marketing site, for reading outside the app.

---

## 23. User Roles & Permissions

### Role Hierarchy

Roles are ranked numerically. Note that **Developer sits below Creator**.

| Role | Level |
|------|-------|
| Admin | 50 |
| Manager | 40 |
| Creator | 30 |
| Developer | 25 |
| Viewer | 10 |
| Client | 5 |

### Where roles actually gate things

Most of the app is open to everyone in the organization. The real gates are these:

| Capability | Minimum role |
|------------|--------------|
| Create, edit or archive brands | Manager |
| Create or edit projects; open project Settings | Manager |
| Schedule a meeting; change a meeting's status | Manager (status changes are host-only) |
| Create a meeting from the Calendar quick-create dialog | Manager |
| Set a phase status or a phase milestone | Manager |
| Auto-assignment rules | Manager |
| **Invoices - every action: create, send, mark paid, void, retainers** | Manager |
| Invite, edit or remove team members; manage departments | Admin |
| Edit organization settings, General settings, Apps, Social Media, Webhooks | Admin |
| API Keys, Audit Log | Admin |
| **Billing - upgrading, payment method** | Admin |
| Post in the Announcements channel | Admin |
| Client portal | Client, per brand |

**Analytics, AI Agents and the Knowledge Base are not role-gated.** Every procedure behind them is open to anyone in the organization, and the sidebar does no role filtering. Middleware only guards `/portal` and `/super-admin`; everything else is enforced in the API layer and by row-level security.

The **Client** role is not offered when inviting a team member. It is granted per brand from that brand's **Client Access** tab, and a client only ever sees the portal.

### Super Admin

Platform operators - not organization admins - get an extra **Platform** group in the sidebar leading to `/super-admin`. It requires a super-admin flag on the user account, checked both in middleware and on every procedure; a signed-in user without it is redirected to `/dashboard`.

It covers a platform overview, an organization list with enable/disable and an impersonation action, a subscriptions table with a per-organization plan override, and a list of platform admins.

---

## Sidebar Navigation

The sidebar is grouped by intent. All authenticated dashboard users see the same **16** items:

| Group | # | Item | Route |
|-------|---|------|-------|
| **Work** | 1 | Dashboard | `/dashboard` |
| | 2 | Projects | `/projects` |
| | 3 | Brands | `/brands` |
| | 4 | Calendar | `/calendar` |
| | 5 | Queue | `/queue` |
| | 6 | Meetings | `/meetings` |
| | 7 | Messages | `/messages` |
| | 8 | Timeline | `/timeline` |
| **Intelligence** | 9 | Analytics | `/analytics` |
| | 10 | AI Agents | `/ai` |
| | 11 | Knowledge Base | `/knowledge-base` |
| **Operations** | 12 | Task Library | `/task-library` |
| | 13 | Team | `/team` |
| | 14 | Invoices | `/invoices` |
| | 15 | Billing | `/billing` |
| | 16 | Settings | `/settings` |

- **Work** is the day-to-day delivery surface. **Intelligence** is where you look at what happened and ask questions of your own material. **Operations** is the running of the agency itself.
- **Projects** and **Messages** carry unread badges.
- Super admins see an extra **Platform** group.
- **Sidebar header:** the Agency Beats logo, linking to `/dashboard`
- **Sidebar footer:** the **Walkthrough** launcher, then a user dropdown with **Settings** and **Sign out**

### Command Palette

**Cmd+K** on a Mac, **Ctrl+K** elsewhere, from anywhere in the app. This is the only global keyboard shortcut.

It searches your brands and projects by name and jumps straight to them, and also offers direct entries for **Projects, Brands, Calendar, Timeline, Team, Settings**, plus **Run the walkthrough** under a Help heading. It is usually faster than the sidebar once you have more than a handful of brands.

---

## Application Summary

### By the Numbers

| Metric | Count |
|--------|-------|
| Dashboard pages | 24 |
| Marketing pages | 10 |
| Auth pages | 5 |
| Super admin pages | 5 |
| Portal pages | 2 |
| Guest / public pages | 2 |
| **Total pages** | **48** |
| API routes | 62 |
| Sidebar items | 16 |
| Walkthrough sections | 17 |
| Settings panels | 13 |
| AI tools | 7 |
| Notification channels | 5 |
| Notification event types | 14 (7 configurable) |
| User roles | 6 |
| Task statuses | 11 |
| Kanban columns | 6 |
| Project types | 3 |
| Web build phases | 6 |
| Service types | 10 |

### Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 15, React 19, TypeScript, TailwindCSS, Shadcn UI |
| API | tRPC (type-safe) |
| Database | Supabase (PostgreSQL + RLS + Realtime) |
| Auth | Supabase Auth (email/password + Google OAuth) |
| Video | LiveKit |
| AI | Anthropic Claude via the Vercel AI SDK |
| Embeddings | OpenAI |
| Email | Resend |
| Push | Web Push (VAPID) |
| Charts | Recharts |
| Timeline | Hand-built, no Gantt library |
| Drag and drop | dnd-kit |
| Editor | Tiptap (rich text) |
| Storage | Cloudflare R2 |
| PDF | PDFKit (invoice rendering) |
| Payments | Stripe |
| Scheduled jobs | GitHub Actions |
| Integrations | Figma, Slack, Gmail, Outlook, Google Calendar, Meta, X, LinkedIn, custom webhooks |
