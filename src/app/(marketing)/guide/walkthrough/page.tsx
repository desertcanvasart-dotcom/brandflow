import type { Metadata } from 'next'
import type { LucideIcon } from 'lucide-react'
import {
  LogIn,
  Compass,
  LayoutDashboard,
  Palette,
  FolderKanban,
  Kanban,
  CalendarDays,
  GanttChart,
  Send,
  Video,
  MessageCircle,
  Bot,
  BarChart3,
  Bell,
  Users,
  Settings,
  Receipt,
  CreditCard,
  ExternalLink,
  Shield,
  ClipboardList,
  Info,
  Lightbulb,
  AlertTriangle,
  Check,
  Minus,
  Megaphone,
  Search,
  Target,
  Sparkles,
  PenTool,
  BookOpen,
  Library,
  Mail,
  MousePointerClick,
  ShieldCheck,
} from 'lucide-react'

/* Icon lookup used by SectionHeading (server-safe — icons stay in this file) */
const iconMap: Record<string, LucideIcon> = {
  LogIn, Compass, LayoutDashboard, Palette, FolderKanban, Kanban,
  CalendarDays, GanttChart, Send, Video, MessageCircle, Bot, BookOpen,
  BarChart3, Bell, Users, Settings, Receipt, CreditCard, ExternalLink,
  Shield, ClipboardList, Library, Mail, ShieldCheck,
}
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table'
import {
  WalkthroughLayout,
  type WalkthroughSection,
} from '@/components/marketing/walkthrough-layout'

/* ------------------------------------------------------------------ */
/*  Metadata                                                           */
/* ------------------------------------------------------------------ */

export const metadata: Metadata = {
  title: 'User Walkthrough',
  description:
    'Complete guide to every feature in Agency Beats — from sign-up to project delivery, publishing, AI tools, client invoicing and the client portal.',
  alternates: { canonical: '/guide/walkthrough' },
}

/* ------------------------------------------------------------------ */
/*  Section registry                                                   */
/* ------------------------------------------------------------------ */

const sections: WalkthroughSection[] = [
  { id: 'authentication', title: 'Authentication & Onboarding', icon: 'LogIn' },
  { id: 'walkthrough', title: 'The In-App Walkthrough', icon: 'Compass' },
  { id: 'dashboard', title: 'Dashboard Home', icon: 'LayoutDashboard' },
  { id: 'brands', title: 'Brand Management', icon: 'Palette' },
  { id: 'projects', title: 'Project Management', icon: 'FolderKanban' },
  { id: 'tasks', title: 'Tasks, Board & Phases', icon: 'Kanban' },
  { id: 'calendar', title: 'Content Calendar', icon: 'CalendarDays' },
  { id: 'timeline', title: 'Project Timeline', icon: 'GanttChart' },
  { id: 'queue', title: 'Publishing Queue', icon: 'Send' },
  { id: 'meetings', title: 'Meetings & Video Rooms', icon: 'Video' },
  { id: 'messages', title: 'Messages', icon: 'MessageCircle' },
  { id: 'intake', title: 'Intake & Service Briefs', icon: 'ClipboardList' },
  { id: 'ai-agents', title: 'AI Agents', icon: 'Bot' },
  { id: 'knowledge-base', title: 'Knowledge Base & RAG', icon: 'BookOpen' },
  { id: 'task-library', title: 'Task Library', icon: 'Library' },
  { id: 'email-integration', title: 'Email Integration', icon: 'Mail' },
  { id: 'calendar-sync', title: 'Calendar Sync', icon: 'CalendarDays' },
  { id: 'analytics', title: 'Analytics Dashboard', icon: 'BarChart3' },
  { id: 'notifications', title: 'Notifications', icon: 'Bell' },
  { id: 'team', title: 'Team Management', icon: 'Users' },
  { id: 'settings', title: 'Settings & Integrations', icon: 'Settings' },
  { id: 'invoices', title: 'Client Invoicing', icon: 'Receipt' },
  { id: 'billing', title: 'Billing & Subscription', icon: 'CreditCard' },
  { id: 'client-portal', title: 'Client Portal', icon: 'ExternalLink' },
  { id: 'super-admin', title: 'Super Admin', icon: 'ShieldCheck' },
  { id: 'roles', title: 'User Roles & Permissions', icon: 'Shield' },
]

/* ------------------------------------------------------------------ */
/*  Helper components                                                  */
/* ------------------------------------------------------------------ */

function SectionHeading({
  index,
  icon: iconName,
  title,
}: {
  index: number
  icon: string
  title: string
}) {
  const Icon = iconMap[iconName]
  return (
    <h2 className="text-xl font-bold flex items-start gap-3">
      <span className="text-indigo-500 font-mono text-sm mt-1">
        {String(index).padStart(2, '0')}
      </span>
      <span className="flex items-center gap-2">
        {Icon && <Icon className="h-5 w-5 text-indigo-500" />}
        {title}
      </span>
    </h2>
  )
}

function SubHeading({ children }: { children: React.ReactNode }) {
  return <h3 className="text-lg font-semibold mt-8 mb-3">{children}</h3>
}

function RouteBadge({ children }: { children: string }) {
  return (
    <Badge variant="secondary" className="font-mono text-xs">
      {children}
    </Badge>
  )
}

function Callout({
  variant = 'tip',
  children,
}: {
  variant?: 'info' | 'tip' | 'warning'
  children: React.ReactNode
}) {
  const styles = {
    info: {
      bg: 'bg-blue-50 dark:bg-blue-500/10',
      border: 'border-blue-200 dark:border-blue-500/20',
      icon: Info,
      iconColor: 'text-blue-500',
    },
    tip: {
      bg: 'bg-indigo-50 dark:bg-indigo-500/10',
      border: 'border-indigo-200 dark:border-indigo-500/20',
      icon: Lightbulb,
      iconColor: 'text-indigo-500',
    },
    warning: {
      bg: 'bg-amber-50 dark:bg-amber-500/10',
      border: 'border-amber-200 dark:border-amber-500/20',
      icon: AlertTriangle,
      iconColor: 'text-amber-500',
    },
  }
  const s = styles[variant]
  const Icon = s.icon
  return (
    <div
      className={`rounded-xl border ${s.border} ${s.bg} p-4 flex items-start gap-3`}
    >
      <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${s.iconColor}`} />
      <div className="text-sm leading-relaxed">{children}</div>
    </div>
  )
}

function AsciiDiagram({
  title,
  children,
}: {
  title?: string
  children: string
}) {
  return (
    <div className="rounded-xl border border-border bg-muted/30 overflow-hidden">
      {title && (
        <div className="px-4 py-2 border-b border-border bg-muted/50">
          <span className="text-xs font-medium text-muted-foreground">
            {title}
          </span>
        </div>
      )}
      <pre className="p-4 text-xs leading-relaxed font-mono text-foreground overflow-x-auto">
        {children}
      </pre>
    </div>
  )
}

function StepList({
  items,
}: {
  items: { label: string; description: string }[]
}) {
  return (
    <div className="space-y-3">
      {items.map((step, i) => (
        <div key={i} className="flex items-start gap-3">
          <span className="h-6 w-6 rounded-full bg-indigo-500 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
            {i + 1}
          </span>
          <div>
            <p className="text-sm font-medium">{step.label}</p>
            <p className="text-sm text-muted-foreground mt-0.5">
              {step.description}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}

function BulletList({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item, i) => (
        <li
          key={i}
          className="flex items-start gap-2.5 text-sm text-muted-foreground leading-relaxed"
        >
          <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-indigo-500 shrink-0" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}

function P({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-sm text-muted-foreground leading-relaxed">{children}</p>
  )
}

function PermCheck() {
  return <Check className="h-4 w-4 text-green-500 mx-auto" />
}

function PermDash() {
  return <Minus className="h-4 w-4 text-muted-foreground/40 mx-auto" />
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function WalkthroughPage() {
  return (
    <WalkthroughLayout
      title="User Walkthrough"
      badge="Complete Guide"
      subtitle="A step-by-step catalog of every feature and user flow in the Agency Beats platform."
      lastUpdated="July 30, 2026"
      sections={sections}
    >
      <div className="space-y-16">
        {/* ============================================================ */}
        {/*  1. Authentication & Onboarding                               */}
        {/* ============================================================ */}
        <section id="authentication">
          <SectionHeading index={1} icon="LogIn" title="Authentication & Onboarding" />
          <div className="space-y-6 mt-6">
            <SubHeading>1.1 Sign Up <RouteBadge>/signup</RouteBadge></SubHeading>
            <StepList
              items={[
                { label: 'Enter your name', description: 'e.g., "Jane Doe"' },
                { label: 'Enter organization name', description: 'e.g., "Acme Agency" — this becomes your workspace' },
                { label: 'Enter email address', description: 'Must be a valid email' },
                { label: 'Set password', description: 'Minimum 6 characters' },
                { label: 'Click Sign up', description: 'The organization is created, you become its admin, and you land on /projects' },
              ]}
            />
            <Callout variant="info">
              Behind the scenes: a Supabase Auth user is created and confirmed, an organization record is created with a slug derived from the name, you are inserted as an admin, and your JWT claims are set with organization_id and user_role. If the slug is already taken the sign-up is refused and you are pointed at an invitation instead.
            </Callout>

            <SubHeading>1.2 Sign In <RouteBadge>/login</RouteBadge></SubHeading>
            <P><strong>Option A — Email and password:</strong> enter your credentials and sign in.</P>
            <P><strong>Option B — Google:</strong> click Continue with Google, complete the consent screen, and you are returned through /auth/callback.</P>
            <Callout variant="tip">
              Opening a protected page while signed out sends you to /login?redirect=/original-page, and you are returned there once you sign in.
            </Callout>

            <SubHeading>1.3 Team Invitation <RouteBadge>/invite/[token]</RouteBadge></SubHeading>
            <P><strong>Admin side — sending the invite:</strong></P>
            <StepList
              items={[
                { label: 'Open the Team page', description: 'Invitations are admin-only' },
                { label: 'Click Invite Member', description: 'Opens the invite dialog' },
                { label: 'Enter details', description: 'Email, role, and optionally a department and job title' },
                { label: 'Send the invite', description: 'An email goes out with a unique link that expires after 7 days' },
              ]}
            />
            <P><strong>Invitee side — accepting:</strong></P>
            <StepList
              items={[
                { label: 'Open the invite link', description: 'The page is public — no sign-in required to view it' },
                { label: 'Already have an account?', description: 'Sign in and click Accept Invitation. The link only works for the address it was sent to.' },
                { label: 'New to Agency Beats?', description: 'Set a name and password directly on the invite page — no separate sign-up needed' },
                { label: 'You land in the workspace', description: 'You are added with the role, department and job title from the invitation' },
              ]}
            />
            <Callout variant="info">
              Re-inviting the same address cancels the previous invitation. Admins can also cancel a pending invitation at any time, which revokes the link immediately.
            </Callout>
          </div>
        </section>

        {/* ============================================================ */}
        {/*  2. The In-App Walkthrough                                    */}
        {/* ============================================================ */}
        <section id="walkthrough">
          <SectionHeading index={2} icon="Compass" title="The In-App Walkthrough" />
          <div className="space-y-6 mt-6">
            <P>
              Everything on this page also exists inside the product. Agency Beats ships a guided
              walkthrough that runs in a panel beside the real application — not a video, not a
              screenshot tour, but the actual workspace with your own data in it.
            </P>

            <SubHeading>Opening it</SubHeading>
            <BulletList
              items={[
                <><strong>Walkthrough</strong> at the bottom of the sidebar, next to your avatar</>,
                <><strong>Run the walkthrough</strong> in the command palette — press <code className="text-xs bg-muted px-1.5 py-0.5 rounded">Cmd+K</code> on a Mac or <code className="text-xs bg-muted px-1.5 py-0.5 rounded">Ctrl+K</code> elsewhere</>,
              ]}
            />

            <SubHeading>How it behaves</SubHeading>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Behaviour</TableHead>
                  <TableHead>What it means in practice</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['17 sections', 'One per major surface, opening with an overview of how brands, projects, tasks and content fit together'],
                  ['It moves the app', 'Stepping into a section navigates to the page that section describes, so you are always reading about what is on screen'],
                  ['It follows you', 'Navigate somewhere yourself and the panel jumps to that page’s section, expanded in full — it answers "what is this page?" without making you click through'],
                  ['Paced reading', 'Continue reveals one message at a time; Next section moves on once you reach the end of one'],
                  ['Element highlighting', 'Messages marked with a crosshair ring the exact element they describe on Dashboard, Brands, Projects, Calendar and Queue. Hovering a message you have already read re-points the ring at it.'],
                  ['Section index', 'The list button in the panel header shows all sections with a one-line summary and a tick against the ones you have finished'],
                  ['Progress is remembered', 'Kept in your browser, so closing the panel and coming back tomorrow resumes where you stopped. Start over resets it.'],
                  ['Role-aware', 'Sections describing pages your role cannot open — Invoices, Billing — are skipped rather than shown and blocked'],
                ].map(([behaviour, meaning]) => (
                  <TableRow key={behaviour}>
                    <TableCell className="font-medium whitespace-normal">{behaviour}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{meaning}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <Callout variant="tip">
              It is built to be re-run, not dismissed once. The launcher stays in the sidebar
              permanently and shows how many sections you have left, which makes it a reasonable
              way to onboard a new hire on their first morning.
            </Callout>
          </div>
        </section>

        {/* ============================================================ */}
        {/*  3. Dashboard Home                                            */}
        {/* ============================================================ */}
        <section id="dashboard">
          <SectionHeading index={3} icon="LayoutDashboard" title="Dashboard Home" />
          <div className="space-y-6 mt-6">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Route:</span>
              <RouteBadge>/dashboard</RouteBadge>
            </div>
            <P>The morning read on the agency: what is due, what is waiting on someone, and who is loaded.</P>

            <SubHeading>The five counters</SubHeading>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Counter</TableHead>
                  <TableHead>Links to</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['Active Clients', 'Brands'],
                  ['Active Projects', 'Projects'],
                  ['Tasks Due Today', '—'],
                  ['Overdue Tasks', '— (turns red once there is at least one)'],
                  ['Team Members', 'Team'],
                ].map(([counter, link]) => (
                  <TableRow key={counter}>
                    <TableCell className="font-medium whitespace-normal">{counter}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{link}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <SubHeading>The panels below</SubHeading>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Panel</TableHead>
                  <TableHead>Content</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['Today’s Tasks', 'Everything due today, with a status badge and colour dot per row'],
                  ['Pending Approvals', 'Everything sitting in Internal Review or Client Review — each row opens the project it belongs to'],
                  ['Upcoming Deadlines', 'The next seven days grouped by date; today is amber and anything past is red'],
                  ['Team Workload', 'A bar per member broken into in progress, done and overdue'],
                  ['Upcoming Meetings', 'Your next scheduled calls with time and type'],
                  ['Recent Activity', 'A chronological feed of team actions, with Load more at the bottom'],
                ].map(([panel, content]) => (
                  <TableRow key={panel}>
                    <TableCell className="font-medium whitespace-normal">{panel}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{content}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <BulletList
              items={[
                'Both task lists show up to eight rows with a count badge beside the title',
                'Tasks already marked Done or Published are left out',
                'Workload bars go amber at one overdue task and red at three, and are scaled against the busiest person rather than a fixed capacity',
              ]}
            />

            <Callout variant="info">
              None of these lists are filtered to your own work — they read across every active
              project in the organization. That is what makes the dashboard useful for spotting
              work stalling on someone else.
            </Callout>
          </div>
        </section>

        {/* ============================================================ */}
        {/*  4. Brand Management                                          */}
        {/* ============================================================ */}
        <section id="brands">
          <SectionHeading index={4} icon="Palette" title="Brand Management" />
          <div className="space-y-6 mt-6">
            <SubHeading>4.1 Brands List <RouteBadge>/brands</RouteBadge></SubHeading>
            <P>
              A brand is the client record, and everything else hangs off it — projects, tasks,
              content, knowledge and social connections all trace back to a brand. Four counters
              run across the top, then a row of controls, then the cards.
            </P>
            <BulletList
              items={[
                <><strong>Search brands</strong> — filters by name after a short pause</>,
                <><strong>Platform filter</strong> — Instagram through Newsletter</>,
                <><strong>Status filter</strong> — All Status, Active or Archived</>,
                <><strong>Sort</strong> — Name, Recently Updated, Most Projects or Most Tasks</>,
                <><strong>New Brand</strong> — top right, for managers and admins</>,
              ]}
            />
            <P>Each card carries the logo (or a coloured initial), the description, platform badges in each platform&apos;s colour, Website and Guidelines markers, and three counts — projects, tasks and team members. Hover a count for its breakdown.</P>

            <SubHeading>4.2 Create a Brand <RouteBadge>/brands/new</RouteBadge></SubHeading>
            <StepList
              items={[
                { label: 'Brand name', description: 'The only required field' },
                { label: 'Description', description: 'A short summary of the client' },
                { label: 'Website URL', description: 'Optional' },
                { label: 'Logo', description: 'Upload an image, or leave it and get a coloured initial' },
                { label: 'Active platforms', description: 'Instagram, Facebook, X (Twitter), LinkedIn, TikTok, YouTube, Blog, Newsletter, Other' },
                { label: 'Create Brand', description: 'You are taken to the new brand’s detail page' },
              ]}
            />
            <Callout variant="info">
              Guidelines, contacts and assets are not part of the creation form — they live on
              tabs inside the brand, so you can create the record first and fill it in as the
              engagement gets going.
            </Callout>

            <SubHeading>4.3 Brand Detail <RouteBadge>/brands/[id]</RouteBadge></SubHeading>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tab</TableHead>
                  <TableHead>Contents</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['Overview', 'Brand summary and key figures'],
                  ['Contacts', 'The client-side people, including the primary contact invoices are emailed to'],
                  ['Guidelines', 'Named brand colours and fonts, each with an optional usage note'],
                  ['Assets', 'Uploaded logos, images and documents'],
                  ['Social', 'Per-platform publishing connections for this brand'],
                  ['Knowledge Base', 'Documents scoped to this brand, alongside the agency-wide library'],
                  ['Client Access', 'Grant a client account access to this brand’s portal'],
                ].map(([tab, content]) => (
                  <TableRow key={tab}>
                    <TableCell className="font-medium whitespace-nowrap">{tab}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{content}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Callout variant="tip">
              The first colour you add on the Guidelines tab becomes that brand&apos;s dot in the
              Calendar brand filter, so put the primary colour first.
            </Callout>

            <SubHeading>4.4 Archiving</SubHeading>
            <P>
              Hover a card for a three-dot menu with Edit Brand, View Projects and Archive Brand.
              Archiving is not deletion: the card stays on the list at reduced opacity, drops out
              of the Total Brands counter, and can be restored at any time.
            </P>
          </div>
        </section>

        {/* ============================================================ */}
        {/*  5. Project Management                                        */}
        {/* ============================================================ */}
        <section id="projects">
          <SectionHeading index={5} icon="FolderKanban" title="Project Management" />
          <div className="space-y-6 mt-6">
            <SubHeading>5.1 Projects List <RouteBadge>/projects</RouteBadge></SubHeading>
            <P>
              Projects are a vertical list rather than a grid — one row each, with four counters
              above them for Active, Completed, With Overdue and Total.
            </P>
            <BulletList
              items={[
                <><strong>Search projects</strong> — filter by name</>,
                <><strong>Type filter</strong> — Content Operations, Web Build, Full Service</>,
                <><strong>Status filter</strong> — Active, Draft, Paused, Completed, Archived</>,
                <><strong>Sort</strong> — Recently Updated, Due Date, Progress or Client Name</>,
              ]}
            />
            <P>
              A row carries the brand logo, the project and brand names, the end date, type and
              status badges, and a health dot. Below that sits a progress bar with completed over
              total tasks, an overdue count in red when there is one, and the assignees&apos; avatars.
            </P>
            <Callout variant="tip">
              The health dot is calculated, not set by hand. It goes red once more than a fifth of
              tasks are overdue or the end date has passed with work outstanding, amber if anything
              is overdue at all, and green otherwise.
            </Callout>

            <SubHeading>5.2 Create a Project <RouteBadge>/projects/new</RouteBadge></SubHeading>
            <StepList
              items={[
                { label: 'Pick the project type', description: 'Content Operations, Web Build or Full Service — this decides which tabs the project gets' },
                { label: 'Choose a brand and name it', description: 'These two are the only required fields' },
                { label: 'Description and dates', description: 'Optional start and end dates' },
                { label: 'Tick service templates', description: 'Website, SEO, Content, Social, Paid Ads and more — each card shows how many tasks it would bring in from the task library' },
                { label: 'Create Project', description: 'If you picked any services, the task selection drawer opens straight away so you can choose what to import' },
              ]}
            />
            <Callout variant="info">
              Creating and editing brands and projects requires a manager or admin role.
            </Callout>

            <SubHeading>5.3 Project Detail <RouteBadge>/projects/[id]</RouteBadge></SubHeading>
            <P>A project page is a set of tabs, with a Room button in the header and a Settings button for managers and admins. Two tabs only appear for certain project types.</P>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tab</TableHead>
                  <TableHead>Shown For</TableHead>
                  <TableHead>Purpose</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['Overview', 'All', 'Project summary, key dates, description'],
                  ['Tasks', 'All', 'Work grouped by service and phase, with the task selection drawer'],
                  ['Board', 'Content Ops, Full Service', 'Kanban board with drag-and-drop between status columns'],
                  ['Phases', 'Web Build, Full Service', 'Web build stage tracker with milestone dates'],
                  ['List', 'All', 'Flat task list with sorting'],
                  ['Meetings', 'All', 'Project-specific meetings'],
                  ['Intake & Briefs', 'All', 'Turn a meeting transcript into structured service briefs and tasks'],
                  ['Emails', 'All', 'Email threads linked to this project'],
                  ['Team', 'All', 'Assigned team members'],
                  ['Chat', 'All', 'Project conversation, with an unread badge that also shows in the sidebar'],
                ].map(([tab, shown, purpose]) => (
                  <TableRow key={tab}>
                    <TableCell className="font-medium whitespace-nowrap">{tab}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{shown}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{purpose}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>

        {/* ============================================================ */}
        {/*  6. Tasks, Board & Phases                                     */}
        {/* ============================================================ */}
        <section id="tasks">
          <SectionHeading index={6} icon="Kanban" title="Tasks, Board & Phases" />
          <div className="space-y-6 mt-6">
            <SubHeading>6.1 Task Statuses</SubHeading>
            <AsciiDiagram title="The content pipeline">
{`Backlog → To Do → In Progress → Internal Review → Client Review → Approved
                                                                      ↓
                                        Done ← Published ← Publishing ← Scheduled

Blocked can be set on any task at any point.`}
            </AsciiDiagram>
            <P>
              Eleven statuses in total. The later ones — Scheduled, Publishing, Published — are what
              put a content item on the Publishing Queue, so a task&apos;s status is also its position
              in the publishing pipeline.
            </P>

            <SubHeading>6.2 The Board <span className="text-sm font-normal text-muted-foreground">(Content Ops and Full Service)</span></SubHeading>
            <P>Six columns — To Do, In Progress, Internal Review, Client Review, Approved, Done. Cards drag between them.</P>
            <BulletList
              items={[
                'Task title, assignee avatar, due date and priority on every card',
                'A purple sparkle on tasks the AI generated from a brief, with its reasoning in the tooltip',
                'Drag a card to change status',
                'Click a card to open the task detail panel',
              ]}
            />

            <SubHeading>6.3 Task Detail</SubHeading>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tab</TableHead>
                  <TableHead>What is there</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['Details', 'Title, description, status, priority, assignee, due date, service and phase'],
                  ['Content', 'The draft body for content tasks, with version history and scheduling'],
                  ['Files', 'Deliverables — uploads and Figma links, versioned, with pin-on-image annotation'],
                  ['Comments', 'The discussion thread, with a Mark internal toggle that hides a comment from the client portal'],
                ].map(([tab, what]) => (
                  <TableRow key={tab}>
                    <TableCell className="font-medium whitespace-nowrap">{tab}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{what}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Callout variant="tip">
              Internal comments are the mechanism that lets you run client review inside the same
              thread as your own notes — anything not marked internal is what the client sees.
            </Callout>

            <SubHeading>6.4 Phases <span className="text-sm font-normal text-muted-foreground">(Web Build and Full Service)</span></SubHeading>
            <AsciiDiagram title="Default web build phases">
{`Discovery → Wireframe → Design → Development → Testing → Launch`}
            </AsciiDiagram>
            <BulletList
              items={[
                'Phase name, description and completion status',
                'An optional milestone date, which draws a diamond on the Project Timeline',
                'The tasks that belong to each phase',
              ]}
            />
          </div>
        </section>

        {/* ============================================================ */}
        {/*  7. Content Calendar                                          */}
        {/* ============================================================ */}
        <section id="calendar">
          <SectionHeading index={7} icon="CalendarDays" title="Content Calendar" />
          <div className="space-y-6 mt-6">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Route:</span>
              <RouteBadge>/calendar</RouteBadge>
            </div>
            <P>
              The calendar merges three things that live elsewhere in the app: task due dates,
              content items scheduled from a task, and meetings. The header keeps a running count
              of each for the range you are looking at, plus a red deadline count for tasks still open.
            </P>

            <SubHeading>Moving around</SubHeading>
            <BulletList
              items={[
                <><strong>Month, Week and Day</strong> tabs on the right</>,
                <><strong>Back and forward arrows</strong> — they step by whichever view you are in — plus a Today button</>,
                <><strong>Brand filter</strong> — narrows the whole page to one client, with a colour dot per brand</>,
                <><strong>Legend</strong> showing which colour belongs to which event type</>,
              ]}
            />

            <SubHeading>Drag to reschedule</SubHeading>
            <P>
              In Month and Week views you can pick an event up and drop it on another day. Tasks get
              a new due date; content and meetings keep their time of day and only move the date.
              A toast confirms the move, and a failure puts the event back. Dragging only starts
              after a short movement, so a click never moves anything. Day view is read-only for dragging.
            </P>

            <SubHeading>Creating something on a date</SubHeading>
            <P>
              Hover any day cell in Month or Week view and a small plus appears in its corner; Day
              view has an Add Event button instead. Both open the same dialog with the date filled in.
            </P>
            <BulletList
              items={[
                'The Task tab needs a title and an active project',
                'The Meeting tab takes a time, duration and Internal, Client or Review type',
                'The Meeting tab is disabled unless you are a manager or admin',
              ]}
            />

            <SubHeading>When a day gets busy</SubHeading>
            <P>
              A month cell shows three events, then a &quot;+N more&quot; link. That link and the day
              number both switch you into Day view, which splits the day into timed events and an
              All Day group with the brand and project named on each. On a wide screen an Upcoming
              panel sits to the right listing the next ten events, with Today and Tomorrow spelled out.
            </P>

            <Callout variant="info">
              Events on the grid are not links. Nothing is created here except through the plus
              dialog, and to open a task or meeting in full you go back through its project or the
              Meetings page.
            </Callout>
          </div>
        </section>

        {/* ============================================================ */}
        {/*  8. Project Timeline                                          */}
        {/* ============================================================ */}
        <section id="timeline">
          <SectionHeading index={8} icon="GanttChart" title="Project Timeline" />
          <div className="space-y-6 mt-6">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Route:</span>
              <RouteBadge>/timeline</RouteBadge>
            </div>
            <P>
              A Gantt chart of every task in your active projects, drawn as bars and grouped by
              brand and then by project down the left-hand side. Projects that are not active are
              left out entirely. When the chart loads it scrolls itself so today sits near the left.
            </P>

            <SubHeading>Controls</SubHeading>
            <BulletList
              items={[
                <><strong>Scale</strong> — Day, Week, Month and Quarter change how wide a day is</>,
                <><strong>Filters</strong> — brand, project, assignee, status and priority, plus Clear to drop them all at once</>,
                <><strong>Zoom</strong> — a slider from 50% to 300%</>,
                <><strong>Collapse</strong> — click a brand or project row on the left to fold it away</>,
              ]}
            />

            <SubHeading>Editing by dragging</SubHeading>
            <P>
              Drag a bar sideways to shift a task, or drag its right edge to change only the due
              date. The chart updates as you drag and saves when you let go, rolling back if the
              save fails. These are the same task records your project boards use, so the change is
              immediately visible everywhere else.
            </P>
            <BulletList
              items={[
                'Hover a bar for status, priority, assignee and both dates',
                'Overdue tasks get a red outline and turn red in the left-hand column',
                'Double-click empty chart space to open Quick Add Task against that row’s project, starting on the day you clicked and due three days later',
              ]}
            />

            <SubHeading>Reading the chart</SubHeading>
            <BulletList
              items={[
                'A blue Today line runs the full height',
                'Weekends are shaded',
                'Dashed arrows join tasks that depend on each other',
                'Amber diamonds sit on a project row wherever one of its phases has a milestone date',
              ]}
            />

            <Callout variant="tip">
              A task with no start or due date is still drawn — from the day it was created, for
              three days — so dragging its bar is the fastest way to give it real dates. Filters,
              zoom and collapsed rows survive moving around the app but reset on a full page reload.
            </Callout>
          </div>
        </section>

        {/* ============================================================ */}
        {/*  9. Publishing Queue                                          */}
        {/* ============================================================ */}
        <section id="queue">
          <SectionHeading index={9} icon="Send" title="Publishing Queue" />
          <div className="space-y-6 mt-6">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Route:</span>
              <RouteBadge>/queue</RouteBadge>
            </div>
            <P>
              The queue gathers every content item whose task has reached the publishing stretch of
              its life. Two dropdowns at the top — brand and platform — narrow the whole board.
              A Pipeline / List toggle switches between the columns and a flat view grouped by date.
            </P>

            <SubHeading>Four columns</SubHeading>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Column</TableHead>
                  <TableHead>Holds</TableHead>
                  <TableHead>Drag</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['In Review', 'Drafts still waiting on internal or client sign-off', 'Neither'],
                  ['Approved', 'Signed off, but with no date yet', 'Drag from'],
                  ['Scheduled', 'Has a date and time', 'Drag from and to'],
                  ['Published', 'Already out', 'Drop target'],
                ].map(([column, holds, drag]) => (
                  <TableRow key={column}>
                    <TableCell className="font-medium whitespace-nowrap">{column}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{holds}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-nowrap">{drag}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <SubHeading>Scheduling</SubHeading>
            <P>
              Drag a card from Approved onto Scheduled, or use the Schedule button on the card.
              Either way the Schedule Content dialog asks for a date and time, starting at 09:00.
              Reschedule reopens it with the current date filled in, and the small cross — or
              Remove Schedule — sends the item back to Approved. Past days are disabled in the picker.
            </P>

            <SubHeading>Publish Now and Mark as published</SubHeading>
            <P>
              Which button a scheduled card offers depends on whether that brand has a live
              connection for that platform, shown as a green or red dot beside the platform badge.
            </P>
            <BulletList
              items={[
                <><strong>Publish Now</strong> — really posts to Facebook, Instagram, X or LinkedIn through the brand&apos;s connected account</>,
                <><strong>Mark as published</strong> — records a post that is already live; nothing is sent, and you are asked to confirm</>,
                'Accounts are connected per brand, under Brands then the Social tab',
                'The history icon on a card opens its publish log',
              ]}
            />

            <SubHeading>What actually posts it</SubHeading>
            <P>
              The app checks every minute for posts whose time has passed and sends them out. A
              failed attempt is tried again after 5 and then 15 minutes. After the third, the post
              goes back to Approved without a date and you are notified once. If the platform
              token has expired the app tries to refresh it first, and only asks you to reconnect
              when that also fails.
            </P>

            <Callout variant="tip">
              Hovering a card reveals a checkbox. Tick a few and a bar appears at the bottom of the
              screen with Approve (managers and admins, for items in review), Mark as published, Unschedule
              All and Clear — the fastest way to clear a backlog. In Review cards also carry a
              one-click Approve, and the List view can select everything in review at once.
            </Callout>
          </div>
        </section>

        {/* ============================================================ */}
        {/*  10. Meetings & Video Rooms                                   */}
        {/* ============================================================ */}
        <section id="meetings">
          <SectionHeading index={10} icon="Video" title="Meetings & Video Rooms" />
          <div className="space-y-6 mt-6">
            <SubHeading>10.1 Meetings List <RouteBadge>/meetings</RouteBadge></SubHeading>
            <P>
              Every meeting in the organization, grouped by when it happens — Today, Tomorrow, This
              Week, Upcoming and Earlier. Three counters under the title track upcoming meetings,
              meetings completed this week, and completed meetings that still have nothing written up.
            </P>
            <BulletList
              items={[
                'Next Up cards at the top show only the meetings you are on',
                <><strong>Filters</strong> — search, brand, type, status and a date range</>,
                <><strong>Schedule Meeting</strong> — title, an Internal, Client or Review type, a duration from 15 to 90 minutes, date and time, and optionally a brand and project</>,
              ]}
            />
            <Callout variant="info">
              Creating a meeting requires a manager role or higher. Whoever creates it becomes the
              host, is added as a participant, and is the only person who can cancel it or change
              its status.
            </Callout>

            <SubHeading>10.2 Meeting Detail <RouteBadge>/meetings/[meetingId]</RouteBadge></SubHeading>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tab</TableHead>
                  <TableHead>What is there</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['Details', 'Meeting type, status and duration'],
                  ['Transcript', 'The stored transcript, and the box you paste or upload one into'],
                  ['AI', 'Summarise the transcript, then turn the summary into a brief'],
                  ['Participants', 'The participant list, with an Invite button'],
                ].map(([tab, what]) => (
                  <TableRow key={tab}>
                    <TableCell className="font-medium whitespace-nowrap">{tab}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{what}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <SubHeading>10.3 Transcripts</SubHeading>
            <Callout variant="warning">
              Agency Beats does not listen to your calls. There is no live transcription. You bring
              the transcript your meeting tool already produced — paste it in, or upload it as a
              .txt, .vtt, .srt or .md file — and it is stored against the meeting.
            </Callout>
            <P>
              Leave &quot;Also mark this meeting completed&quot; ticked when you save one. A project&apos;s
              Intake &amp; Briefs tab only offers meetings that are marked completed and have a
              transcript, so an untidied meeting is invisible to the intake pipeline.
            </P>
            <P>
              Once a transcript exists, the AI tab writes a summary from it. With a summary in
              place, the Brief Generator underneath can turn that into a content brief, a set of
              project requirements, or a change request.
            </P>

            <SubHeading>10.4 Joining the Call</SubHeading>
            <P>
              Press Join Meeting to drop into a full-screen video room powered by LiveKit — camera,
              microphone and screen sharing. Only people on the participant list can get a way in,
              and anyone added as a viewer can watch and listen without publishing camera or
              microphone. The status moves to In Progress and then Completed as the room opens and closes.
            </P>

            <SubHeading>10.5 Project Rooms <RouteBadge>/projects/[id]/room</RouteBadge></SubHeading>
            <P>
              Every project also has a standing room, which is the richer of the two surfaces. Start
              Session opens the video room with a side panel beside it.
            </P>
            <BulletList
              items={[
                <><strong>Five side panels</strong> — Participants, Transcript, Notes, Chat and an AI panel that answers questions about the project&apos;s transcripts</>,
                <><strong>Session history</strong> — the ten most recent sessions with duration, participant count and a Transcript badge where one exists</>,
                <><strong>Copy Guest Link</strong> — a shareable URL that needs no account</>,
                'Managers can import an external transcript against the room, tagged Zoom, Google Meet, Teams or upload',
              ]}
            />
            <Callout variant="info">
              When a room session ends and the session has a transcript, the app generates a
              summary, indexes the transcript for search, notifies the people who were there and
              emails the summary out — guests included, if they left an address.
            </Callout>

            <SubHeading>10.6 Guest Rooms <RouteBadge>/meet/[slug]</RouteBadge></SubHeading>
            <StepList
              items={[
                { label: 'Copy the guest link', description: 'From the project room lobby' },
                { label: 'The guest opens it', description: 'A pre-join screen asks for a name, and optionally an email so they can be sent the notes afterwards' },
                { label: 'Room check', description: 'The link is refused if the room has been made inactive' },
                { label: 'Join', description: 'They enter the video room with camera and microphone — no account, no sign-up' },
              ]}
            />
            <P>Guests take part in the call itself and nothing more — they never reach the dashboard, and the side panels are for signed-in team members.</P>
          </div>
        </section>

        {/* ============================================================ */}
        {/*  11. Messages                                                 */}
        {/* ============================================================ */}
        <section id="messages">
          <SectionHeading index={11} icon="MessageCircle" title="Messages" />
          <div className="space-y-6 mt-6">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Route:</span>
              <RouteBadge>/messages</RouteBadge>
            </div>
            <P>
              Two organization-wide channels — General and Announcements — plus direct messages,
              created for your organization the first time anybody opens the page. Project-specific
              conversation lives on each project&apos;s Chat tab instead.
            </P>
            <BulletList
              items={[
                'Unread conversations show a red count and a bolder name',
                'New DM opens a searchable list of your teammates',
                'Everyone can read Announcements, but only admins can post there',
                'Enter sends, Shift+Enter adds a line, and typing @ mentions a teammate and notifies them',
                'The paperclip attaches a file of up to 10 MB',
              ]}
            />

            <SubHeading>Slash commands</SubHeading>
            <P>Start the message box with <code className="text-xs bg-muted px-1.5 py-0.5 rounded">/</code> to reach the AI commands. Each reads the recent messages in the channel and posts its answer back into the conversation.</P>
            <BulletList
              items={[
                <><code className="text-xs bg-muted px-1.5 py-0.5 rounded">/ai summarize</code> — a summary of the recent conversation</>,
                <><code className="text-xs bg-muted px-1.5 py-0.5 rounded">/ai tasks</code> — pulls actionable tasks out of the chat</>,
                <><code className="text-xs bg-muted px-1.5 py-0.5 rounded">/ai decisions</code> — picks out the decisions that were made</>,
              ]}
            />

            <SubHeading>Per-message actions</SubHeading>
            <BulletList
              items={[
                'React from a grid of emoji, and click again to take it back',
                'Reply in a thread, which opens in a panel on the right rather than filling the channel',
                'Pin a message — five per channel, reachable from the banner at the top',
                'Edit or delete your own messages',
              ]}
            />
          </div>
        </section>

        {/* ============================================================ */}
        {/*  12. Intake & Service Briefs                                  */}
        {/* ============================================================ */}
        <section id="intake">
          <SectionHeading index={12} icon="ClipboardList" title="Intake & Service Briefs" />
          <div className="space-y-6 mt-6">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Route:</span>
              <RouteBadge>/projects/[id]</RouteBadge>
              <span className="text-xs text-muted-foreground">(Intake &amp; Briefs tab)</span>
            </div>
            <P>
              The intake pipeline turns a kickoff transcript into structured service briefs, and
              those briefs into a real task list. It is the bridge between the conversation you had
              with the client and the work you are about to do.
            </P>

            <AsciiDiagram title="Intake flow">
{`Completed meeting with a transcript
        ↓  Extract
Intake record (draft) → review and edit → Approve
        ↓  Generate briefs
One brief per service discussed → Approve → Complete
        ↓  Generate Tasks
Tasks in the project, each with the AI's reason attached`}
            </AsciiDiagram>

            <SubHeading>12.1 Creating an Intake</SubHeading>
            <StepList
              items={[
                { label: 'Pick a meeting', description: 'The dropdown only offers meetings that are marked completed and have a transcript saved' },
                { label: 'Click Extract', description: 'The AI reads the transcript and fills in a structured record' },
                { label: 'Review what it found', description: 'Client and company name, industry, goals, services requested, target audience, competitors, budget range, timeline, start date, pain points and existing assets' },
                { label: 'Approve the intake', description: 'You can edit the key fields first, or Re-extract if the transcript was thin' },
              ]}
            />
            <Callout variant="info">
              Every extraction carries a confidence rating. Low and medium confidence raises a
              visible banner on the review screen rather than quietly presenting a guess as fact.
            </Callout>

            <SubHeading>12.2 Service Briefs</SubHeading>
            <P>
              Once the intake is approved, Generate Briefs writes one brief per service the meeting
              discussed. Each brief has fields built for that service.
            </P>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service Type</TableHead>
                  <TableHead>Key Brief Fields</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['Website', 'Page count, CMS requirement, responsive needs, integrations, design style'],
                  ['SEO', 'Target keywords, competitor URLs, local SEO, technical audit scope'],
                  ['Content', 'Content types, frequency, tone, target audience, distribution channels'],
                  ['Social Media', 'Platforms, posting frequency, content pillars, engagement goals'],
                  ['Paid Ads', 'Platforms, budget, target audiences, campaign types, KPIs'],
                  ['Email Marketing', 'List size, campaign types, automation flows, ESP requirements'],
                  ['Branding', 'Deliverables, brand personality, competitor positioning, style preferences'],
                  ['CRO', 'Conversion goals, testing scope, analytics tools, landing page count'],
                  ['Analytics', 'Platforms, KPIs, reporting frequency, attribution model'],
                  ['Strategy', 'Goals, market position, competitive landscape, budget allocation'],
                ].map(([service, fields]) => (
                  <TableRow key={service}>
                    <TableCell className="font-medium whitespace-nowrap">{service}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{fields}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <P>
              A brief starts as a <strong>draft</strong> you can edit freely, becomes
              <strong> approved</strong> when it is signed off, and <strong>complete</strong> when it
              is final. Only a complete brief can generate tasks.
            </P>

            <SubHeading>12.3 AI Task Generation</SubHeading>
            <StepList
              items={[
                { label: 'Click Generate Tasks', description: 'Available on complete briefs only' },
                { label: 'The AI reads the task library', description: 'It compares the brief against every template for that service type' },
                { label: 'Include or exclude, with a reason', description: 'Each template gets a decision and an explanation — for example "CMS setup excluded — no CMS required per brief"' },
                { label: 'Included tasks land in the project', description: 'With their phase, estimated hours and the AI’s reasoning stored on the task' },
              ]}
            />
            <P>
              Afterwards a collapsible panel shows the full decision log: included tasks with a green
              border and a check, excluded ones with a red border, an X and an <strong>Add</strong>
              button so a project manager can pull any of them back in with one click.
            </P>
            <BulletList
              items={[
                <>Generated tasks carry a purple <Sparkles className="h-3.5 w-3.5 text-purple-500 inline" /> icon on the project List view and the Board, with the reason as a tooltip</>,
                'Tasks you add back manually from the excluded list are ordinary tasks — they carry no AI reason and no sparkle',
              ]}
            />
          </div>
        </section>

        {/* ============================================================ */}
        {/*  13. AI Agents                                                */}
        {/* ============================================================ */}
        <section id="ai-agents">
          <SectionHeading index={13} icon="Bot" title="AI Agents" />
          <div className="space-y-6 mt-6">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Route:</span>
              <RouteBadge>/ai</RouteBadge>
            </div>
            <P>
              The sidebar calls it AI Agents; the page is headed Marketing AI Workspace. It is a
              grid of seven cards in three groups — click one to open its form underneath, click it
              again to close. Output streams in as formatted markdown, using the Anthropic Claude
              API through the Vercel AI SDK.
            </P>

            <SubHeading>Content Creation</SubHeading>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tool</TableHead>
                  <TableHead>What it does and what it asks for</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  [<><Megaphone className="h-4 w-4 inline mr-1.5 text-indigo-500" />Ad Copy Generator</>, 'Platform-specific ad copy. Asks for platform, campaign objective, target audience and the CTA you want.'],
                  [<><MousePointerClick className="h-4 w-4 inline mr-1.5 text-indigo-500" />CTA Suggestions</>, 'High-converting call-to-action variations. Asks for industry context, the CTA’s purpose and where it sits.'],
                  [<><PenTool className="h-4 w-4 inline mr-1.5 text-indigo-500" />Content Drafter</>, 'Drafts a post from a brief, per platform, in the brand’s voice.'],
                ].map(([agent, desc], i) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium whitespace-nowrap">{agent}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{desc}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <SubHeading>Research &amp; Analysis</SubHeading>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tool</TableHead>
                  <TableHead>What it does and what it asks for</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  [<><Search className="h-4 w-4 inline mr-1.5 text-indigo-500" />SEO Research</>, 'Keyword opportunities, search intent and content gaps. Asks for an optional focus topic or URL.'],
                  [<><Target className="h-4 w-4 inline mr-1.5 text-indigo-500" />Competitor Analysis</>, 'Positioning, content approach and market stance. Asks for competitor names or URLs, one per line, plus an analysis focus.'],
                ].map(([agent, desc], i) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium whitespace-nowrap">{agent}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{desc}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Callout variant="info">
              SEO Research is a reasoning tool, not a data provider. It works from your brand
              context and what you give it — it does not connect to a keyword tool, so it returns
              intent, angles and gaps rather than search volumes.
            </Callout>

            <SubHeading>Performance &amp; Strategy</SubHeading>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tool</TableHead>
                  <TableHead>What it does and what it asks for</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  [<><BarChart3 className="h-4 w-4 inline mr-1.5 text-indigo-500" />Performance Report</>, 'Writes up your own task and content data as a narrative report. Asks for a date range and a focus of overview, content or team.'],
                  [<><Lightbulb className="h-4 w-4 inline mr-1.5 text-indigo-500" />Brand Strategy</>, 'An editor, not a generator. Collapsible sections for content pillars, audience personas, tone and voice with do and don’t lists, campaign objectives with KPIs, and competitive notes.'],
                ].map(([agent, desc], i) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium whitespace-nowrap">{agent}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{desc}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Callout variant="tip">
              Brand Strategy generates nothing on its own — it is where you write the strategy down.
              Fill it in first for a brand you work on often: everything saved there is injected
              into every other tool on the page, which makes it the cheapest way to raise the
              quality of all of them at once.
            </Callout>

            <SubHeading>What the model is given</SubHeading>
            <P>Picking a brand does more than label the output. Each request is assembled from:</P>
            <BulletList
              items={[
                'The brand profile — platforms, description, guidelines',
                'Passages retrieved from the knowledge base for that brand',
                'That brand’s recent content items and non-internal client comments',
                'Its saved brand strategy',
                'How you rated earlier outputs for the same brand and the same tool',
              ]}
            />
            <Callout variant="info">
              The blue &quot;Context loaded&quot; line under the brand select is a live check on
              that — it counts the content pillars, personas, tone and platforms found. If it does
              not appear, that brand has no strategy saved yet.
            </Callout>

            <SubHeading>Variations and feedback</SubHeading>
            <BulletList
              items={[
                'Ad Copy, CTA Suggestions, SEO Research, Competitor Analysis and Performance Report keep each run as a numbered variation — up to five, switched with the V1 / V2 tabs',
                'Copy puts the current variation on your clipboard; Clear discards them and starts over',
                'Under a finished output: Save or Discard, Save to Brand (which appends the text to that brand’s guidelines), and a 1-to-5 star rating',
                'Saved and highly rated results are fed back as examples of what worked, discarded ones as what to avoid — scoped per brand and per tool, so rating one client’s ad copy never bends another client’s work',
              ]}
            />

            <SubHeading>AI elsewhere in the product</SubHeading>
            <BulletList items={[
              <><strong>Meeting summariser and brief generator</strong> — on a meeting&apos;s AI tab (see Meetings)</>,
              <><strong>Intake extraction and task generation</strong> — on a project&apos;s Intake &amp; Briefs tab</>,
              <><strong>Ask Knowledge Base</strong> — semantic Q&amp;A over your indexed documents</>,
              <><strong>Transcript Q&amp;A</strong> — in the project room side panel, across that project&apos;s transcripts</>,
              <><strong>Chat slash commands</strong> — summarise a conversation, or pull tasks and decisions out of it</>,
              <><strong>AI Insights</strong> — short observations on velocity and capacity on the Analytics page</>,
            ]} />
          </div>
        </section>

        {/* ============================================================ */}
        {/*  14. Knowledge Base & RAG                                     */}
        {/* ============================================================ */}
        <section id="knowledge-base">
          <SectionHeading index={14} icon="BookOpen" title="Knowledge Base & RAG" />
          <div className="space-y-6 mt-6">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Route:</span>
              <RouteBadge>/knowledge-base</RouteBadge>
            </div>

            <P>
              Headed Agency Intelligence Hub, this is the material the AI tools read. Add a
              document and its text is extracted, split into segments and embedded, which is what
              lets the tools retrieve passages by meaning rather than by keyword match.
            </P>

            <Callout variant="tip">
              Documents are embedded with OpenAI text-embedding-3-small (1536 dimensions) and stored
              in pgvector with an HNSW index. AI agents query this context before generating anything.
            </Callout>

            <SubHeading>Eight ways to add knowledge</SubHeading>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tab</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['Upload File', 'PDF, TXT, Markdown, CSV. Text is extracted and indexed. Dragging a file onto the document grid opens the dialog here.'],
                  ['Paste Text', 'Any text content — meeting notes, briefs, research'],
                  ['Import URL', 'A web page is fetched, cleaned and indexed'],
                  ['Customer Persona', 'Name, role, demographics, goals, pain points, preferred channels, quotes'],
                  ['Strategy', 'Mission, vision, target audience, pillars, competitive advantages'],
                  ['Competitor', 'Company, positioning, strengths, weaknesses, market share, key products'],
                  ['Campaign', 'Name, objective, channels, budget, timeline, KPIs, creative notes'],
                  ['SOP / Process', 'Title, objective, scope, steps with substeps, tools, review schedule'],
                ].map(([method, details], i) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium whitespace-nowrap">{method}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{details}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <P>
              Every tab has an <strong>Assign to Brand</strong> select and an Agency / Brand /
              Project scope. Fields on the five structured forms are embedded individually, so an
              AI tool can pull one persona&apos;s goals rather than a whole document.
            </P>

            <SubHeading>Retrieval is scoped by brand</SubHeading>
            <Callout variant="warning">
              What enforces separation is the <strong>Assign to Brand</strong> field, not the Scope
              radio beside it. An answer draws on that brand&apos;s documents plus anything filed
              agency-wide, and never on another client&apos;s material. A document left as &quot;No
              brand (agency-wide)&quot; is readable in work for every client — right for your own
              SOPs and templates, wrong for anything a client gave you.
            </Callout>

            <SubHeading>AI Auto-Fill</SubHeading>
            <P>Any structured form can be populated from existing material instead of typed out.</P>
            <StepList items={[
              { label: 'Open a structured form', description: 'Click the auto-fill button (sparkles icon) at the top of the form' },
              { label: 'Choose a source', description: 'A file, a URL, or raw pasted text' },
              { label: 'Extract with AI', description: 'Fields populate with an amber highlight marking AI-filled values, so you know what to check. Editing a field clears the highlight, and the source filename or URL is kept on the document.' },
            ]} />

            <SubHeading>Watching a document become searchable</SubHeading>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Status</TableHead>
                  <TableHead>Meaning</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['Processing', 'Text is still being extracted and embedded'],
                  ['Ready', 'Indexed, with a segment count on the card'],
                  ['No Text', 'Nothing could be extracted — a scanned image, for example'],
                  ['Failed', 'Extraction or embedding error; hover the card for the retry button'],
                ].map(([status, meaning], i) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium">{status}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{meaning}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <P>A stats bar at the top counts Documents, Segments Indexed and Total Words for whichever brand you have filtered to.</P>

            <SubHeading>Asking it questions</SubHeading>
            <P>
              The purple Ask Knowledge Base card runs a semantic search across your documents and
              answers from the passages it finds, with four suggested questions to start from. When
              nothing relevant matches it says so rather than guessing.
            </P>

            <SubHeading>Version history and sharing</SubHeading>
            <BulletList items={[
              'Documents created through a structured form get a History button — browse earlier versions, preview the differences, and restore one (restoring is non-destructive: it creates a new version)',
              'Share generates a public link at /kb/share with an optional password and expiry date, counts views, and can be revoked at any time',
              'Presence avatars show who else has a document open at the same time',
            ]} />
            <Callout variant="info">
              A share link only renders structured content, so links to Persona, Strategy,
              Competitor, Campaign and SOP documents show the real thing, while a link to an
              uploaded file shows only its title and description.
            </Callout>

            <SubHeading>What else gets indexed</SubHeading>
            <P>Uploaded documents are only one of six sources the RAG index draws on:</P>
            <BulletList items={[
              'Knowledge base documents',
              'Brand guidelines and saved brand strategy',
              'Meeting transcripts',
              'Content items',
              'Service briefs generated from intake',
              'Comments',
            ]} />

            <AsciiDiagram>{`Upload / Paste / URL / Form → Text extraction → Segmenting → Embedding (1536-dim) → pgvector
                                                                                       ↓
Structured forms → per-field embedding ──────────────────────────────────────────────→ ↓
                                          AI request → semantic search (brand-scoped) → context → response`}</AsciiDiagram>
          </div>
        </section>

        {/* ============================================================ */}
        {/*  15. Task Library                                              */}
        {/* ============================================================ */}
        <section id="task-library">
          <SectionHeading index={15} icon="Library" title="Task Library" />
          <div className="space-y-6 mt-6">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Route:</span>
              <RouteBadge>/task-library</RouteBadge>
            </div>
            <P>
              126 ready-made task templates covering the ten service types the app knows about. It
              is a catalogue you read from and copy into projects — templates are read-only here,
              and no work is tracked on this page.
            </P>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service</TableHead>
                  <TableHead>Templates</TableHead>
                  <TableHead>Example Phases</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['Website', '16', 'Discovery, Design, Development, Launch'],
                  ['Paid Ads', '15', 'Setup, Campaign Build, Launch, Reporting'],
                  ['SEO', '14', 'Audit, On-Page, Off-Page, Reporting'],
                  ['Content', '13', 'Strategy, Production, Review, Publishing'],
                  ['Social Media', '13', 'Setup, Content, Engagement, Reporting'],
                  ['Branding', '13', 'Discovery, Strategy, Design, Delivery'],
                  ['Strategy', '12', 'Discovery, Planning, Documentation, Alignment'],
                  ['Email Marketing', '11', 'Setup, Automation, Campaigns, Reporting'],
                  ['CRO', '10', 'Audit, Research, Testing, Reporting'],
                  ['Analytics', '9', 'Audit, Implementation, Reporting'],
                ].map(([service, count, phases]) => (
                  <TableRow key={service}>
                    <TableCell className="font-medium whitespace-nowrap">{service}</TableCell>
                    <TableCell className="text-muted-foreground">{count}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{phases}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <SubHeading>Using it</SubHeading>
            <BulletList items={[
              'Choosing a service in the left sidebar loads its templates and shows the task count and total estimated hours',
              'Templates are grouped under phase headings, each group a small table of task, type and estimate',
              'Search matches on task name and description; the chips underneath filter by task type, and only types present in the current service are offered',
              <><strong>Add to Project</strong> — pick a project, then Open Task Drawer takes you there with the picker already filtered to the service you were browsing</>,
            ]} />

            <Callout variant="tip">
              The same drawer opens automatically right after you create a project with services
              attached, so most of the time you never need to come here first. This library is also
              the reference the AI evaluates when generating tasks from a completed brief.
            </Callout>
          </div>
        </section>

        {/* ============================================================ */}
        {/*  16. Email Integration                                         */}
        {/* ============================================================ */}
        <section id="email-integration">
          <SectionHeading index={16} icon="Mail" title="Email Integration" />
          <div className="space-y-6 mt-6">
            <P>
              Connect Gmail or Outlook and project-related threads land inside the project, so the
              client conversation sits next to the work it is about.
            </P>

            <SubHeading>Connecting</SubHeading>
            <StepList
              items={[
                { label: 'Open Settings, then Email Connections', description: 'Linkable directly at /settings?section=email' },
                { label: 'Choose a provider', description: 'Gmail, or Outlook via Microsoft Graph' },
                { label: 'Authorize via OAuth', description: 'Tokens are encrypted at rest' },
                { label: 'Connected', description: 'The account is listed with its address and last-synced time' },
              ]}
            />

            <SubHeading>Inside a project</SubHeading>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Feature</TableHead>
                  <TableHead>Description</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['Thread list', 'Every thread linked to the project, with search and All / Unread / Starred / Archived filters'],
                  ['Thread viewer', 'Full conversations with sender, timestamps and attachments'],
                  ['Compose', 'Send a new email from the project, choosing which connected account it goes from'],
                  ['Reply', 'Reply straight into an existing thread'],
                  ['Link', 'Attach an already-synced thread that is not yet tied to any project'],
                ].map(([feature, desc]) => (
                  <TableRow key={feature}>
                    <TableCell className="font-medium whitespace-nowrap">{feature}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{desc}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <SubHeading>How syncing works</SubHeading>
            <BulletList items={[
              'Provider push notifications deliver new mail as it arrives',
              'A scheduled job also sweeps every active mailbox each fifteen minutes, with mailbox watches renewed nightly',
              'One Gmail and one Outlook account can be connected per organization',
              'Disconnect asks for confirmation, and only the person who connected an account can disconnect it',
            ]} />

            <Callout variant="warning">
              Disconnecting removes the connection and the threads that came with it. Nothing is
              changed in your actual mailbox — but the copy held in Agency Beats goes with the
              connection, so export anything you want to keep first.
            </Callout>
          </div>
        </section>

        {/* ============================================================ */}
        {/*  17. Calendar Sync                                             */}
        {/* ============================================================ */}
        <section id="calendar-sync">
          <SectionHeading index={17} icon="CalendarDays" title="Calendar Sync" />
          <div className="space-y-6 mt-6">
            <P>
              Connect Google Calendar so your organization&apos;s event data is available to Agency
              Beats without anyone re-entering it.
            </P>

            <StepList
              items={[
                { label: 'Open Settings, then Calendar', description: 'Linkable directly at /settings?section=calendar' },
                { label: 'Click Connect Google Calendar', description: 'Starts the OAuth flow' },
                { label: 'Grant read-only access', description: 'The app never asks for write permission' },
                { label: 'Connected', description: 'Shows the account, a last-synced time, and a disconnect option' },
              ]}
            />

            <SubHeading>What it does</SubHeading>
            <BulletList items={[
              'Events are pulled hourly by a scheduled job and stored against your organization',
              'The sync is strictly read-only — Agency Beats never creates, modifies or deletes anything in your Google Calendar',
              'Disconnecting stops the sync; events already pulled in remain until removed',
            ]} />

            <Callout variant="info">
              To be precise about where these show up: the Content Calendar at /calendar plots task
              due dates, scheduled content and Agency Beats meetings. Synced Google events are held
              separately and are not merged onto that grid.
            </Callout>
          </div>
        </section>

        {/* ============================================================ */}
        {/*  18. Analytics Dashboard                                      */}
        {/* ============================================================ */}
        <section id="analytics">
          <SectionHeading index={18} icon="BarChart3" title="Analytics Dashboard" />
          <div className="space-y-6 mt-6">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Route:</span>
              <RouteBadge>/analytics</RouteBadge>
            </div>
            <P>
              Analytics reports on the work that lives in this app — projects, tasks and content
              items. Nothing here comes from ad platforms or social accounts, so the numbers move
              when your team moves work through the board. Charts are built with Recharts.
            </P>

            <SubHeading>Two filters drive everything</SubHeading>
            <BulletList
              items={[
                <><strong>Brand</strong> — All Brands, or a single brand</>,
                <><strong>Date range</strong> — Last 7 days, Last 30 days, Last 90 days, Last year, All time</>,
              ]}
            />

            <SubHeading>What is on the page</SubHeading>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Section</TableHead>
                  <TableHead>Cards</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['Overview', 'Total Brands, Active Projects, Tasks Completed, Overdue Tasks'],
                  ['Task Analytics', 'Tasks Over Time, Team Workload'],
                  ['Projects & Status', 'Task Status Distribution, Project Progress'],
                  ['Content Pipeline', 'Content by Platform, Content Pipeline funnel'],
                  ['Intelligence', 'AI Insights, Compare Periods'],
                ].map(([section, metrics]) => (
                  <TableRow key={section}>
                    <TableCell className="font-medium whitespace-normal">{section}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{metrics}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <SubHeading>Drill down to the tasks behind a chart</SubHeading>
            <P>Three of the charts are clickable. Clicking one opens a sheet from the right listing the matching tasks with status, project and due date, each row linking through to its project.</P>
            <BulletList
              items={[
                <><strong>Task Status Distribution</strong> — click a slice of the donut</>,
                <><strong>Team Workload</strong> — click a bar for one team member</>,
                <><strong>Project Progress</strong> — click a project bar</>,
              ]}
            />

            <SubHeading>The Intelligence row</SubHeading>
            <P>
              AI Insights sends your task counts to the model and returns three to five one-line
              observations about velocity, bottlenecks and capacity; it shows an empty state until
              there are tasks in range. Compare Periods puts two ranges side by side for Tasks
              Created, Tasks Completed and Overdue Tasks.
            </P>
            <Callout variant="tip">
              Compare Periods has its own two range selects that ignore the page filter, so you can
              leave the page on Last 30 days while comparing Last 7 days against Last 90 days inside
              the card. The small green or red percentage on the overview cards compares against the
              immediately preceding window of the same length.
            </Callout>
          </div>
        </section>

        {/* ============================================================ */}
        {/*  19. Notifications                                            */}
        {/* ============================================================ */}
        <section id="notifications">
          <SectionHeading index={19} icon="Bell" title="Notifications" />
          <div className="space-y-6 mt-6">
            <SubHeading>19.1 The Bell</SubHeading>
            <P>In the top bar on every dashboard page. An unread count badge, a popover with recent notifications grouped for compactness, and a View All link through to the full page.</P>

            <SubHeading>19.2 Notifications Page <RouteBadge>/notifications</RouteBadge></SubHeading>
            <P>Full-text search across titles and bodies, a filter by event type with an active-filter count, and three tabs:</P>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tab</TableHead>
                  <TableHead>Shows</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow><TableCell className="font-medium">All</TableCell><TableCell className="text-muted-foreground">Every notification</TableCell></TableRow>
                <TableRow><TableCell className="font-medium">Unread</TableCell><TableCell className="text-muted-foreground">Only unread, with a red count badge</TableCell></TableRow>
                <TableRow><TableCell className="font-medium">Archived</TableCell><TableCell className="text-muted-foreground">Manually archived, plus older items swept nightly</TableCell></TableRow>
              </TableBody>
            </Table>
            <P>Each row carries an icon, title, body preview, relative timestamp, group badge, action buttons and archive or delete controls, with Load more pagination at the bottom.</P>

            <SubHeading>19.3 Channels</SubHeading>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Channel</TableHead>
                  <TableHead>Delivery</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['In-App', 'Real-time via Supabase Realtime, in the bell and on the notifications page'],
                  ['Email', 'Individual emails via Resend, or batched into a daily or weekly digest'],
                  ['Web Push', 'Native browser notifications (VAPID — requires permission)'],
                  ['Slack', 'Block Kit messages to a configured incoming webhook'],
                  ['Webhook', 'HMAC-SHA256-signed HTTP POST to your own endpoint'],
                ].map(([channel, delivery]) => (
                  <TableRow key={channel}>
                    <TableCell className="font-medium">{channel}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{delivery}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <SubHeading>19.4 Events you can tune</SubHeading>
            <P>Seven event types have per-channel switches in Settings:</P>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Event</TableHead>
                  <TableHead>When it fires</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['Task Assigned', 'A task is assigned to you'],
                  ['Status Changed', 'A task you are involved with changes status'],
                  ['New Comment', 'Someone comments on a task you are on'],
                  ['Due Date Approaching', 'A daily job flags due dates coming up'],
                  ['Content Scheduled', 'Content is given a publish date'],
                  ['Content Published', 'Content goes live'],
                  ['Meeting Starting', 'A meeting you are invited to is about to begin'],
                ].map(([event, when]) => (
                  <TableRow key={event}>
                    <TableCell className="font-medium whitespace-normal">{event}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{when}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Callout variant="info">
              The platform raises more notification types than these seven — social publish success
              and failure, meeting ended and summary ready, chat mentions, direct messages and
              thread replies all appear in the bell. The seven above are the ones with their own
              channel switches.
            </Callout>
          </div>
        </section>

        {/* ============================================================ */}
        {/*  20. Team Management                                          */}
        {/* ============================================================ */}
        <section id="team">
          <SectionHeading index={20} icon="Users" title="Team Management" />
          <div className="space-y-6 mt-6">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Route:</span>
              <RouteBadge>/team</RouteBadge>
            </div>
            <P>
              Everyone in the organization, grouped by department with an Unassigned group at the
              end, and what each person is currently carrying. Stats along the top count Team
              Members, Departments and Active Tasks.
            </P>

            <SubHeading>Member cards</SubHeading>
            <BulletList
              items={[
                'Name, job title, skills and a colour-coded role badge',
                'Active task count and the number of projects they span',
                'An overdue count in red when any assigned task is past due',
                'A capacity bar with a workload label beside it',
              ]}
            />
            <Callout variant="tip">
              The capacity bar treats twelve active tasks as full, so anyone at the end of the bar
              has twelve or more open. Search matches on name, job title and skills, which makes it
              the quickest way to find who has done a particular kind of work before.
            </Callout>

            <SubHeading>Inviting someone <span className="text-sm font-normal text-muted-foreground">(admin only)</span></SubHeading>
            <StepList
              items={[
                { label: 'Click Invite Member', description: 'Admins only' },
                { label: 'Enter the email address', description: 'The invitation link is bound to this address' },
                { label: 'Choose a role', description: 'Admin, Manager, Creator, Developer or Viewer' },
                { label: 'Optionally set department and job title', description: 'Applied automatically when they accept' },
                { label: 'Send', description: 'The link expires after 7 days' },
              ]}
            />
            <Callout variant="warning">
              Client is a real role but it is not offered here. Client access is granted per brand
              from that brand&apos;s Client Access tab, so a client only ever sees the portal.
              Invitations are also refused once you are at your plan&apos;s seat limit.
            </Callout>

            <SubHeading>Pending invitations</SubHeading>
            <P>
              Once there is at least one outstanding invitation, admins see a Pending invitations
              card above the member list with each address, the role it was sent for, and either its
              expiry date or the word Expired. Cancel revokes it and the link stops working
              immediately; you can always send a fresh one.
            </P>

            <SubHeading>Departments</SubHeading>
            <P>
              Admins can open Departments to add, rename, recolour or delete departments, and can
              edit any member&apos;s role, department and job title from the menu on their card.
              Deleting a department moves its members to Unassigned rather than removing them.
            </P>

            <SubHeading>Role badges</SubHeading>
            <div className="flex flex-wrap gap-2">
              {[
                ['Admin', 'bg-red-100 text-red-700 dark:bg-red-500/10 dark:text-red-400'],
                ['Manager', 'bg-purple-100 text-purple-700 dark:bg-purple-500/10 dark:text-purple-400'],
                ['Creator', 'bg-blue-100 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400'],
                ['Developer', 'bg-green-100 text-green-700 dark:bg-green-500/10 dark:text-green-400'],
                ['Viewer', 'bg-gray-100 text-gray-700 dark:bg-gray-500/10 dark:text-gray-400'],
              ].map(([role, cls]) => (
                <span key={role} className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${cls}`}>
                  {role}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* ============================================================ */}
        {/*  21. Settings & Integrations                                  */}
        {/* ============================================================ */}
        <section id="settings">
          <SectionHeading index={21} icon="Settings" title="Settings & Integrations" />
          <div className="space-y-6 mt-6">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Route:</span>
              <RouteBadge>/settings</RouteBadge>
            </div>
            <P>
              Settings is a single page with a searchable nav down the left. Picking a panel swaps
              the content on the right and writes the choice into the address bar, so every panel is
              linkable and bookmarkable.
            </P>
            <Callout variant="tip">
              You only see the panels your role allows — several are admin-only, and the nav hides
              them rather than showing something you cannot use.
            </Callout>

            <SubHeading>The panels</SubHeading>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Panel</TableHead>
                  <TableHead>Who</TableHead>
                  <TableHead>What is in it</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['General', 'Everyone (admin edits)', 'Default task duration, working days, organization timezone — the defaults scheduling reads'],
                  ['Organization', 'Admin', 'Organization name and logo, plus a read-only Organization ID for API use'],
                  ['Account', 'Everyone', 'Your avatar, name, personal timezone, email and password'],
                  ['Notification Preferences', 'Everyone', 'Seven event types against five channels, plus email digest frequency'],
                  ['Quiet Hours', 'Everyone', 'A start and end time, a timezone, and the days it applies to'],
                  ['Email Connections', 'Everyone', 'Connect and disconnect Gmail or Outlook'],
                  ['Calendar', 'Everyone', 'Connect Google Calendar, read-only'],
                  ['Apps & Integrations', 'Admin', 'Figma, and the Slack incoming webhook URL with a Test Connection button'],
                  ['Social Media', 'Admin', 'An overview of which platforms each brand has connected, linking through to the brand'],
                  ['Webhooks', 'Admin', 'Your endpoint URL, a generated signing secret, event subscriptions, a test payload and a delivery log'],
                  ['Auto-Assignment Rules', 'Manager and admin', 'Route new tasks automatically (see below)'],
                  ['API Keys', 'Admin', 'Generate a key — shown once — then metadata, last-used and Revoke'],
                  ['Audit Log', 'Admin', 'Time, actor, action and entity for everything that happened'],
                ].map(([panel, who, what]) => (
                  <TableRow key={panel}>
                    <TableCell className="font-medium whitespace-normal">{panel}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-nowrap">{who}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{what}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <SubHeading>Auto-assignment rules</SubHeading>
            <P>A rule matches on what kind of work it is, and then routes it.</P>
            <BulletList items={[
              <><strong>Conditions</strong> — project type, platform, task type, service type</>,
              <><strong>Actions</strong> — assign to a specific member, round robin across several, or assign to a department</>,
            ]} />

            <SubHeading>Webhooks</SubHeading>
            <BulletList items={[
              'Payloads are signed with HMAC-SHA256 — verify the signature header before trusting a request',
              'The panel sends a test payload and reports the status code it got back',
              'A delivery log sits underneath the configuration',
              'Leaving the event list empty subscribes you to everything; tick specific events only when you want to narrow it',
            ]} />

            <Callout variant="info">
              Quiet hours queue non-in-app notifications during the window and deliver them once it
              ends. The Slack and Webhook columns in Notification Preferences only do anything once
              the matching integration is configured.
            </Callout>
          </div>
        </section>

        {/* ============================================================ */}
        {/*  22. Client Invoicing                                         */}
        {/* ============================================================ */}
        <section id="invoices">
          <SectionHeading index={22} icon="Receipt" title="Client Invoicing" />
          <div className="space-y-6 mt-6">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Route:</span>
              <RouteBadge>/invoices</RouteBadge>
              <span className="text-xs text-muted-foreground">(manager and admin)</span>
            </div>
            <Callout variant="warning">
              Two different things, deliberately kept apart. <strong>Invoices</strong> are what you
              bill your clients. <strong>Billing</strong> is your agency&apos;s own subscription to
              Agency Beats. Invoices are records and documents — the app numbers them, renders the
              PDF and emails it, but it does not take payment. &quot;Mark paid&quot; is you
              recording that the money arrived.
            </Callout>

            <SubHeading>22.1 The Page</SubHeading>
            <P>
              Two tabs under the title: Invoices for one-off bills, Recurring for retainers. The
              Invoices tab has a status filter and, when anything is outstanding, a running total of
              everything sent but unpaid. Each row shows the reference, status, client, issue and due
              dates, and total.
            </P>

            <SubHeading>22.2 Building a Draft</SubHeading>
            <StepList
              items={[
                { label: 'New invoice', description: 'Choose the client, currency, issue and due dates, and an optional tax percentage' },
                { label: 'Add line items', description: 'Description, quantity and unit price — subtotal, tax and total recalculate as you type' },
                { label: 'Add notes', description: 'A good home for payment terms or bank details' },
                { label: 'Save', description: 'It saves as a draft, and nothing is visible to the client until you send it' },
              ]}
            />

            <SubHeading>22.3 Sending</SubHeading>
            <P>
              Send to client flips the invoice to sent, renders the PDF on the server, stores it,
              and emails it to the brand&apos;s primary contact with the PDF attached and a link to
              their portal. A Download PDF entry then appears in the row menu.
            </P>
            <Callout variant="info">
              If the client has no contact with an email address, or the send bounces, the app tells
              you so rather than pretending it arrived. The invoice is still issued and still
              visible in the client portal.
            </Callout>

            <SubHeading>22.4 What Can Still Change</SubHeading>
            <P>An issued invoice is a document of record, so the lifecycle is deliberately strict.</P>
            <AsciiDiagram title="Invoice lifecycle">
{`Draft ──edit / delete──▶ Draft
  │
  └─send─▶ Sent ──▶ Paid   (final)
             │
             └────▶ Void   (number retained)`}
            </AsciiDiagram>
            <BulletList items={[
              'Edit and Delete only appear on drafts',
              'Mark paid and Void only appear on sent invoices',
              'A paid invoice cannot be voided',
              'Voiding keeps the number, so the sequence never has gaps',
            ]} />

            <SubHeading>22.5 Retainers</SubHeading>
            <P>
              A retainer is a schedule that issues the same invoice every month, quarter or year.
              Set the client, cadence, billing day, first issue date, optional end date and the line
              items once, and each period produces an invoice from them.
            </P>
            <BulletList items={[
              'New retainer to create one, then Pause, Resume, Edit or Delete',
              'A banner appears when schedules are due, with Generate due invoices',
              'A daily job also issues anything that has come due',
              'Deleting a schedule keeps every invoice it has already issued',
            ]} />
            <Callout variant="tip">
              With Send automatically on, each generated invoice is rendered, stored and emailed to
              the brand&apos;s primary contact without you touching it — and the run reports an
              undelivered count for any client with no contact address, so a silent failure is not
              possible. Give that contact an email address first.
            </Callout>
          </div>
        </section>

        {/* ============================================================ */}
        {/*  23. Billing & Subscription                                   */}
        {/* ============================================================ */}
        <section id="billing">
          <SectionHeading index={23} icon="CreditCard" title="Billing & Subscription" />
          <div className="space-y-6 mt-6">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Route:</span>
              <RouteBadge>/billing</RouteBadge>
              <span className="text-xs text-muted-foreground">(admin)</span>
            </div>
            <P>
              What your agency pays for Agency Beats. Everything here is backed by Stripe. The bar
              across the top gives your plan name, subscription status, next billing date and
              current member count, and counts down the remaining days of a trial.
            </P>

            <SubHeading>Plan limits</SubHeading>
            <P>Two things are actually capped — team members and brands — and both are enforced, not advisory.</P>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Limit</TableHead>
                  <TableHead>Starter</TableHead>
                  <TableHead>Pro</TableHead>
                  <TableHead>Agency</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['Team members', '10', '10', 'Unlimited'],
                  ['Brands', '4', '10', 'Unlimited'],
                ].map(([feature, starter, pro, agency]) => (
                  <TableRow key={feature}>
                    <TableCell className="font-medium">{feature}</TableCell>
                    <TableCell className="text-muted-foreground">{starter}</TableCell>
                    <TableCell className="text-muted-foreground">{pro}</TableCell>
                    <TableCell className="text-muted-foreground">{agency}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Callout variant="info">
              Once you are at the seat cap the Invite Member button on the Team page starts refusing
              new invitations. Projects, tasks and AI usage are not metered.
            </Callout>

            <SubHeading>On the page</SubHeading>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Section</TableHead>
                  <TableHead>Content</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['Status bar', 'Plan, status (free, trialing, active, past due), next billing date, member count'],
                  ['Usage', 'A progress bar for members and one for brands, or "unlimited" on Agency'],
                  ['Plan cards', 'The three tiers with what each includes, and an Upgrade button'],
                  ['Payment Method', 'The card on file, its expiry and the next charge date'],
                  ['Billing history', 'Recent Stripe invoices, with links to the PDF or the hosted copy'],
                ].map(([section, content]) => (
                  <TableRow key={section}>
                    <TableCell className="font-medium whitespace-normal">{section}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">{content}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <SubHeading>Changing plan</SubHeading>
            <P>
              Upgrade hands you to Stripe Checkout and returns you here with a confirmation. Checkout
              charges the plan price plus a per-seat line for your current member count. Update
              Payment Method opens the Stripe customer portal, which is also where you change the
              card, cancel, or pull older receipts.
            </P>
            <Callout variant="tip">
              Pass about seventy percent of a limit and a small inline prompt appears under that
              usage bar with the next plan and what it would give you. A failed payment raises a
              past-due warning above everything else.
            </Callout>
          </div>
        </section>

        {/* ============================================================ */}
        {/*  24. Client Portal                                            */}
        {/* ============================================================ */}
        <section id="client-portal">
          <SectionHeading index={24} icon="ExternalLink" title="Client Portal" />
          <div className="space-y-6 mt-6">
            <P>A separate, stripped-down surface for your clients — no sidebar, no dashboard, just the brands they have been given access to.</P>

            <SubHeading>24.1 Granting Access</SubHeading>
            <StepList
              items={[
                { label: 'The client creates an account', description: 'Access is granted to an existing account, so they sign up first' },
                { label: 'Open the brand, then Client Access', description: 'Managers and admins only' },
                { label: 'Grant Access by email', description: 'Access is per brand — a client sees only the brands they have been added to' },
                { label: 'Revoke any time', description: 'Removing access takes effect immediately' },
              ]}
            />

            <SubHeading>24.2 Portal Home <RouteBadge>/portal</RouteBadge></SubHeading>
            <P>A grid of the brands the client can see, each card showing the logo or initials, name and description, linking into that brand&apos;s portal.</P>

            <SubHeading>24.3 Brand Portal <RouteBadge>/portal/[brandId]</RouteBadge></SubHeading>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tab</TableHead>
                  <TableHead>Content</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow><TableCell className="font-medium whitespace-nowrap">Content Review</TableCell><TableCell className="text-muted-foreground whitespace-normal">Everything sitting in Client Review — the draft body, platform badge and every attached deliverable with its version. Approve, or Request Changes with a comment (required).</TableCell></TableRow>
                <TableRow><TableCell className="font-medium whitespace-nowrap">Project Milestones</TableCell><TableCell className="text-muted-foreground whitespace-normal">Read-only. Active and completed projects, each with a progress bar and a numbered phase list showing milestone names, dates and status.</TableCell></TableRow>
                <TableRow><TableCell className="font-medium whitespace-nowrap">Invoices</TableCell><TableCell className="text-muted-foreground whitespace-normal">Read-only. Outstanding balance, then every issued invoice with its reference, status, dates, total and a PDF download. Drafts are never shown.</TableCell></TableRow>
              </TableBody>
            </Table>

            <SubHeading>What the client can do</SubHeading>
            <BulletList
              items={[
                'Read content drafts and view attached deliverables',
                'Leave pin-on-image annotations on image deliverables',
                'Approve a piece of content, which moves the task to Approved',
                'Request changes with a comment, which sends the task back to In Progress',
                'Track project phase progress and download issued invoices',
              ]}
            />

            <SubHeading>What the client cannot do</SubHeading>
            <BulletList
              items={[
                'Reach the dashboard, projects, brands or any internal page',
                'See comments your team marked internal',
                'See invoice drafts, or pay online — the portal shows the document, not a checkout',
                'Create or manage anything: projects, tasks, team, AI tools, brand settings',
              ]}
            />
          </div>
        </section>

        {/* ============================================================ */}
        {/*  25. Super Admin                                              */}
        {/* ============================================================ */}
        <section id="super-admin">
          <SectionHeading index={25} icon="ShieldCheck" title="Super Admin" />
          <div className="space-y-6 mt-6">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Route:</span>
              <RouteBadge>/super-admin</RouteBadge>
            </div>
            <P>
              Platform-level administration, for whoever operates the platform rather than for
              agencies using it. It has its own sidebar — Overview, Organizations, Subscriptions,
              Platform Admins — and a link back to the dashboard.
            </P>

            <SubHeading>25.1 Overview</SubHeading>
            <BulletList items={[
              'Three stat cards: Organizations, Active Users, Active Subscriptions',
              'The ten most recent organizations with member count, plan and creation date',
            ]} />

            <SubHeading>25.2 Organizations <RouteBadge>/super-admin/organizations</RouteBadge></SubHeading>
            <BulletList items={[
              'Search by name, with a total count',
              'Per row: slug, member count, plan, active or disabled state, created date',
              'Disable or enable an organization in one click',
            ]} />
            <P>
              Opening one gives member, brand and project counts, a subscription card that can
              override the plan between Starter, Pro and Agency, a member list where individual
              accounts can be banned or re-enabled, and the brands on the account.
            </P>

            <SubHeading>25.3 Subscriptions <RouteBadge>/super-admin/subscriptions</RouteBadge></SubHeading>
            <P>A searchable table of organization, members, plan, status and a plan override select, for support and testing.</P>

            <SubHeading>25.4 Platform Admins <RouteBadge>/super-admin/admins</RouteBadge></SubHeading>
            <BulletList items={[
              'Add a platform admin by user ID, with optional notes',
              'List current admins with the date granted',
              'Remove admin rights — you cannot remove yourself',
            ]} />

            <SubHeading>25.5 Impersonation</SubHeading>
            <P>
              From an organization&apos;s detail page, Impersonate switches your context into that
              organization so you see exactly what they see. An amber banner across the top of every
              dashboard page reads &quot;You are viewing this organization as a Super Admin&quot;
              with a Return to Super Admin button, so the state is never ambiguous.
            </P>

            <Callout variant="warning">
              Super Admin is a platform-level flag, entirely separate from organization roles. The
              sidebar entry only appears for accounts that carry it, and anyone else who types the
              URL is sent back to their dashboard.
            </Callout>
          </div>
        </section>

        {/* ============================================================ */}
        {/*  26. User Roles & Permissions                                 */}
        {/* ============================================================ */}
        <section id="roles">
          <SectionHeading index={26} icon="Shield" title="User Roles & Permissions" />
          <div className="space-y-6 mt-6">
            <SubHeading>Role Hierarchy</SubHeading>
            <AsciiDiagram title="Role hierarchy">
{`Admin > Manager > Creator > Developer > Viewer > Client`}
            </AsciiDiagram>

            <Callout variant="info">
              Permissions in Agency Beats are deliberately coarse. A small number of capabilities
              are gated by role — the ones below — and everything else in the shared workspace is
              open to every member of the organization. The table shows what is actually enforced,
              not an aspirational matrix.
            </Callout>

            <SubHeading>What is enforced</SubHeading>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Capability</TableHead>
                  <TableHead className="text-center">Admin</TableHead>
                  <TableHead className="text-center">Manager</TableHead>
                  <TableHead className="text-center">Creator</TableHead>
                  <TableHead className="text-center">Developer</TableHead>
                  <TableHead className="text-center">Viewer</TableHead>
                  <TableHead className="text-center">Client</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['View the workspace',              true,  true,  true,  true,  true,  false],
                  ['Create and edit tasks',           true,  true,  true,  true,  true,  false],
                  ['Comment and upload deliverables', true,  true,  true,  true,  true,  false],
                  ['Schedule and publish content',    true,  true,  true,  true,  true,  false],
                  ['Use AI agents',                   true,  true,  true,  true,  true,  false],
                  ['Use the knowledge base',          true,  true,  true,  true,  true,  false],
                  ['View analytics',                  true,  true,  true,  true,  true,  false],
                  ['Create and edit brands',          true,  true,  false, false, false, false],
                  ['Create and edit projects',        true,  true,  false, false, false, false],
                  ['Schedule meetings',               true,  true,  false, false, false, false],
                  ['Client invoicing',                true,  true,  false, false, false, false],
                  ['Auto-assignment rules',           true,  true,  false, false, false, false],
                  ['Invite and manage team',          true,  false, false, false, false, false],
                  ['Manage departments',              true,  false, false, false, false, false],
                  ['Edit organization settings',      true,  false, false, false, false, false],
                  ['Manage integrations & webhooks',  true,  false, false, false, false, false],
                  ['Manage API keys',                 true,  false, false, false, false, false],
                  ['View the audit log',              true,  false, false, false, false, false],
                  ['Manage billing',                  true,  false, false, false, false, false],
                  ['Post in Announcements',           true,  false, false, false, false, false],
                  ['Access the client portal',        false, false, false, false, false, true],
                  ['Approve content in the portal',   false, false, false, false, false, true],
                ].map(([cap, admin, manager, creator, dev, viewer, client]) => (
                  <TableRow key={cap as string}>
                    <TableCell className="font-medium whitespace-normal text-sm">{cap as string}</TableCell>
                    <TableCell>{admin ? <PermCheck /> : <PermDash />}</TableCell>
                    <TableCell>{manager ? <PermCheck /> : <PermDash />}</TableCell>
                    <TableCell>{creator ? <PermCheck /> : <PermDash />}</TableCell>
                    <TableCell>{dev ? <PermCheck /> : <PermDash />}</TableCell>
                    <TableCell>{viewer ? <PermCheck /> : <PermDash />}</TableCell>
                    <TableCell>{client ? <PermCheck /> : <PermDash />}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <BulletList
              items={[
                'A meeting host is the only person who can cancel their meeting or change its status, whatever their role',
                'Participants added to a meeting as viewers can watch and listen but cannot publish camera or microphone',
                'Client is granted per brand from the brand’s Client Access tab, never from the Team page',
                'Super Admin is a separate platform-level flag, outside this hierarchy entirely',
              ]}
            />
          </div>
        </section>

        {/* ============================================================ */}
        {/*  Application Summary                                          */}
        {/* ============================================================ */}
        <section className="mt-16 pt-12 border-t border-border">
          <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-indigo-500" />
            Application Summary
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <h3 className="text-base font-semibold mb-3">By the Numbers</h3>
              <Table>
                <TableBody>
                  {[
                    ['Dashboard pages', '24'],
                    ['Marketing pages', '10'],
                    ['Portal pages', '2'],
                    ['Super Admin pages', '5'],
                    ['API routes', '62'],
                    ['tRPC routers', '40'],
                    ['Sidebar items', '16'],
                    ['In-app walkthrough sections', '17'],
                    ['Notification channels', '5'],
                    ['Tunable notification events', '7'],
                    ['AI tools on the AI page', '7'],
                    ['RAG source types', '6'],
                    ['Knowledge form types', '5'],
                    ['Service types', '10'],
                    ['Task templates', '126'],
                    ['User roles', '6 + Super Admin'],
                    ['Task statuses', '11'],
                    ['Project types', '3'],
                    ['Default web build phases', '6'],
                    ['Social publishing targets', '4 (Facebook, Instagram, X, LinkedIn)'],
                  ].map(([metric, count]) => (
                    <TableRow key={metric}>
                      <TableCell className="text-muted-foreground">{metric}</TableCell>
                      <TableCell className="font-bold text-right">{count}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div>
              <h3 className="text-base font-semibold mb-3">Tech Stack</h3>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Layer</TableHead>
                    <TableHead>Technology</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[
                    ['Frontend', 'Next.js 15, TypeScript, TailwindCSS, shadcn/ui'],
                    ['API', 'tRPC (end-to-end type safe)'],
                    ['Database', 'Supabase (PostgreSQL + RLS + Realtime)'],
                    ['Auth', 'Supabase Auth (email/password + Google OAuth)'],
                    ['Video', 'LiveKit'],
                    ['AI', 'Anthropic Claude via the Vercel AI SDK'],
                    ['RAG', 'pgvector (HNSW) + OpenAI text-embedding-3-small'],
                    ['Email delivery', 'Resend'],
                    ['Email sync', 'Gmail API + Microsoft Graph (OAuth)'],
                    ['Calendar', 'Google Calendar API (read-only sync)'],
                    ['Push', 'Web Push (VAPID)'],
                    ['Charts', 'Recharts'],
                    ['Timeline', 'Purpose-built Gantt renderer'],
                    ['Editor', 'Tiptap (rich text)'],
                    ['Storage', 'Cloudflare R2'],
                    ['Payments', 'Stripe'],
                    ['Scheduled jobs', 'GitHub Actions cron against guarded endpoints'],
                  ].map(([layer, tech]) => (
                    <TableRow key={layer}>
                      <TableCell className="font-medium">{layer}</TableCell>
                      <TableCell className="text-muted-foreground whitespace-normal">{tech}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </section>
      </div>
    </WalkthroughLayout>
  )
}
