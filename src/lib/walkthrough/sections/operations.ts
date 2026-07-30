import type { WalkthroughSection } from '@/lib/walkthrough/types'

export const OPERATIONS_SECTIONS: WalkthroughSection[] = [
  {
    id: 'task-library',
    title: 'Task Library',
    href: '/task-library',
    icon: 'Library',
    summary: 'The standard task list for each service, ready to drop into a project',
    messages: [
      {
        heading: 'A catalogue of standard work',
        body: 'The task library holds ready-made task templates for the ten service types the app knows about. It is a reference you read from and copy into projects, not a place where work is tracked.',
        points: [
          'Ten services in the left sidebar, from Strategy to CRO',
          'Each one shows how many tasks it has',
          'Templates are read-only here',
        ],
      },
      {
        heading: 'Picking a service',
        body: 'Choosing a service in the sidebar loads its templates and puts a summary under the title: the number of tasks and the total estimated hours across all of them.',
        points: [
          'Website, SEO, Content, Social Media, Paid Ads',
          'Email Marketing, Branding, CRO, Analytics, Strategy',
        ],
      },
      {
        heading: 'Tasks are grouped by phase',
        body: 'Within a service the templates are grouped under phase headings such as Discovery, and each group is a small table. A row gives you the task name, its description, a type badge and an hours estimate.',
        points: [
          'Task, Type and Est. columns per phase group',
          'A dash in Est. means that template carries no estimate',
        ],
      },
      {
        heading: 'Narrowing down a long service',
        body: 'The Search tasks box matches on task name and description. The chips underneath filter by task type, and only the types that actually appear in the current service are offered.',
        tip: 'Switching to a different service clears both the search box and the active type chip, so you always start a service from its full list.',
      },
      {
        heading: 'Getting these into a project',
        body: 'Add to Project asks which project you want, then Open Task Drawer takes you to that project with the task tab open and the drawer already filtered to the service you were browsing.',
        points: [
          'Choose a project from the dropdown',
          'Open Task Drawer jumps to the project and opens the picker',
        ],
        tip: 'The same drawer opens automatically right after you create a project with services attached, so most of the time you never have to come here first.',
      },
    ],
  },

  {
    id: 'team',
    title: 'Team',
    href: '/team',
    icon: 'Users',
    summary: 'Who is in the organization, what they are carrying, and how to add people',
    messages: [
      {
        heading: 'Team and workload in one view',
        body: 'This page lists everyone in your organization grouped by department, and shows what each person currently has on. It is the page to open when you are deciding who can take something on.',
        points: [
          'Stats along the top: Team Members, Departments, Active Tasks',
          'Members grouped by department, with an Unassigned group at the end',
        ],
      },
      {
        heading: 'What a member card tells you',
        body: 'Each card carries the person\'s name, job title, skills and role badge, plus a live workload read from their assigned tasks. Overdue work is called out in red.',
        points: [
          'Counts for active tasks and the projects they span',
          'An overdue count when any assigned task is past its due date',
          'A capacity bar with a workload label beside it',
        ],
        tip: 'The capacity bar treats twelve active tasks as full, so anyone sitting at the end of the bar has twelve or more open.',
      },
      {
        heading: 'Finding people',
        body: 'The search box matches on name, job title and skills, which makes it the quickest way to find who has done a particular kind of work before. The dropdown next to it narrows to one department or to Unassigned.',
      },
      {
        heading: 'Inviting someone',
        body: 'Admins get an Invite Member button. You enter an email address and a role, and optionally a department and job title, and the app emails an invitation link that expires in seven days.',
        points: [
          'Roles offered here are Admin, Manager, Creator, Developer and Viewer',
          'Inviting the same address again cancels the previous invitation',
          'The invite is refused if it would take you past your plan\'s seat limit',
        ],
        tip: 'Client is a real role but it is not offered here. Client access is granted per brand from that brand\'s page, so a client only ever sees the portal.',
      },
      {
        heading: 'Invitations you have already sent',
        body: 'Once there is at least one outstanding invitation, admins see a Pending invitations card above the member list showing each address, the role it was sent for, and either its expiry date or the word Expired.',
        points: [
          'Cancel revokes the invitation and the link stops working immediately',
          'You can always send a fresh one afterwards',
        ],
      },
      {
        heading: 'Departments and changes',
        body: 'Admins can open Departments to add, rename, recolour or delete departments, and can edit any member\'s role, department and job title from the menu on their card. Deleting a department moves its members to Unassigned rather than removing them.',
        tip: 'Department colours are the same ones used to tint the grouping headers here, so picking distinct colours makes a large team much easier to scan.',
      },
    ],
  },

  {
    id: 'invoices',
    title: 'Invoices',
    href: '/invoices',
    icon: 'Receipt',
    summary: 'Billing your own clients, from draft through to a sent PDF',
    minRole: 'manager',
    messages: [
      {
        heading: 'This is you billing your clients',
        body: 'Invoices are the ones you raise against your own clients. They are records and documents: the app numbers them, renders the PDF and emails it, but it never takes a payment. Your own subscription to this platform lives on the Billing page instead.',
        points: [
          'Nothing is visible to a client until you send it',
          'Mark paid is you recording that the money arrived',
        ],
      },
      {
        heading: 'What the page shows',
        body: 'Two tabs sit under the title: Invoices for one-off bills, and Recurring for retainers. On the Invoices tab you get a status filter and, when anything is outstanding, a running total of everything currently sent but unpaid.',
        points: [
          'Filter by All invoices, Drafts, Sent, Paid or Void',
          'Each row shows the reference, status, client, issue and due dates, and total',
        ],
      },
      {
        heading: 'Building a draft',
        body: 'New invoice opens a form for the client, currency, issue and due dates, an optional tax percentage, line items and free-text notes. Totals are recalculated from the line items as you type, and the invoice saves as a draft.',
        points: [
          'Line items take a description, quantity and unit price',
          'Subtotal, tax and total are computed for you',
          'Notes are a good home for payment terms or bank details',
        ],
      },
      {
        heading: 'Sending it',
        body: 'Send to client flips the invoice to sent, renders the PDF on the server, stores it, and emails it to the client\'s primary contact with the PDF attached and a link to their portal. A Download PDF entry then appears in the row menu.',
        tip: 'If the client has no contact with an email address, or the send bounces, the app tells you so in the toast rather than pretending it arrived. The invoice is still sent and still visible in the portal.',
      },
      {
        heading: 'What can still be changed',
        body: 'An issued invoice is a document of record, so the app is deliberately strict about it. Drafts can be edited or deleted; once sent, an invoice can only be marked paid or voided; a paid invoice cannot be voided at all.',
        points: [
          'Edit draft and Delete draft only appear on drafts',
          'Mark paid and Void only appear on sent invoices',
          'Voiding keeps the number, so the sequence never has gaps',
        ],
      },
      {
        heading: 'Retainers on the Recurring tab',
        body: 'A retainer is a schedule that issues the same invoice every month, quarter or year. You set the client, cadence, billing day, first issue date, optional end date and the line items once, and each period produces an invoice from them.',
        points: [
          'New retainer to create one, then Pause, Resume, Edit or Delete',
          'A banner appears when schedules are due, with Generate due invoices',
          'Deleting a schedule keeps every invoice it has already issued',
        ],
        tip: 'With Send automatically on, each generated invoice is rendered, stored and emailed to the brand’s primary contact without you touching it. Give that contact an email address first, or the invoice is issued with nowhere to send it and the run reports it as undelivered.',
      },
    ],
  },

  {
    id: 'billing',
    title: 'Billing',
    href: '/billing',
    icon: 'CreditCard',
    summary: 'Your agency\'s own subscription, plan limits and Stripe details',
    minRole: 'admin',
    messages: [
      {
        heading: 'Your subscription to this platform',
        body: 'Billing is about what your agency pays for Agency Beats. It is separate from the Invoices page, which is what your clients pay you. Everything here is backed by Stripe.',
      },
      {
        heading: 'Where you stand right now',
        body: 'The bar across the top gives your plan name, subscription status, next billing date and current member count, and counts down the remaining days if you are still in a trial.',
        points: [
          'A past due warning appears above everything if a payment failed',
          'Status covers free, trialing, active and past due',
        ],
      },
      {
        heading: 'Usage against your limits',
        body: 'The Usage card tracks the two things the plans actually cap: team members and brands. Each has a progress bar against the limit, or reads unlimited on the Agency plan.',
        points: [
          'Starter allows three members and three brands',
          'Pro allows ten of each',
          'Agency is unlimited on both',
        ],
        tip: 'These limits are enforced, not advisory. Once you are at the seat cap, the Invite Member button on the Team page starts refusing new invitations.',
      },
      {
        heading: 'Changing plan',
        body: 'The three plan cards at the bottom list what each tier includes and give admins an Upgrade button. That hands you to Stripe Checkout and returns you here afterwards with a confirmation.',
        points: [
          'Your current plan shows a disabled Current Plan button',
          'Checkout charges the plan price plus a per-seat line for your current member count',
        ],
        tip: 'When you pass about seventy percent of a limit, a small inline prompt appears under that usage bar with the next plan and what it would give you.',
      },
      {
        heading: 'Card and receipts',
        body: 'Payment Method shows the card on file, its expiry and the next charge date. Billing history lists your recent Stripe invoices with links to download the PDF or open the hosted copy.',
        tip: 'Update Payment Method opens the Stripe customer portal, which is also where you change the card, cancel, or pull older receipts than the ones listed here.',
      },
    ],
  },

  {
    id: 'settings',
    title: 'Settings & Integrations',
    href: '/settings',
    icon: 'Settings',
    summary: 'Workspace defaults, your own account, and the connections to outside tools',
    messages: [
      {
        heading: 'One page, many panels',
        body: 'Settings is a single page with a searchable nav down the left. Picking a panel swaps the content on the right and writes the choice into the address bar, so any panel can be linked to or bookmarked.',
        points: [
          'Groups for Workspace, Users & Permissions, Integrations, Notifications, Automation and Security',
          'The search box at the top filters the nav by panel name',
        ],
        tip: 'You only see the panels your role allows. Several are admin-only, and the nav hides them rather than showing something you cannot use.',
      },
      {
        heading: 'Workspace and your account',
        body: 'General holds the defaults that scheduling reads: default task duration, working days and the organization timezone. Organization is where an admin sets the name and logo. Account is yours alone.',
        points: [
          'General is visible to everyone but only editable by an admin',
          'Organization also shows a read-only Organization ID for API use',
          'Account covers avatar, name, personal timezone, email and password',
        ],
        tip: 'Setting a personal timezone in Account overrides the organization one for you, which matters if part of the team works from somewhere else.',
      },
      {
        heading: 'Integrations that need your credentials',
        body: 'The Integrations group is where outside tools get connected. Email and Calendar are open to everyone; Apps, Social Media and Webhooks are admin-only. Most need something you supply from the other service.',
        points: [
          'Email connects Gmail or Outlook by OAuth, and can disconnect them again',
          'Calendar connects Google Calendar read-only and never writes to it',
          'Apps holds Figma and a Slack incoming webhook URL you paste in',
          'Webhooks takes your endpoint URL and a signing secret the app generates',
        ],
      },
      {
        heading: 'Testing before you trust it',
        body: 'Both outbound integrations can be checked without waiting for a real event. Slack has a Test Connection button, and the webhook panel sends a test payload and reports the status code it got back.',
        points: [
          'Webhook payloads are signed with HMAC-SHA256',
          'The webhook panel keeps a delivery log underneath it',
        ],
        tip: 'Leaving the webhook event list empty subscribes you to everything. Tick specific events only when you want to narrow it.',
      },
      {
        heading: 'Notifications',
        body: 'Preferences is a grid of event types against delivery channels: In-App, Email, Push, Slack and Webhook. Quiet Hours lets you set a window and the days it applies to, so nothing reaches you outside it.',
        points: [
          'Events include task assigned, comments, due dates and content published',
          'An email digest frequency sits below the grid',
        ],
        tip: 'The Slack and Webhook columns only do anything once the matching integration is configured under Apps or Webhooks.',
      },
      {
        heading: 'Automation and security',
        body: 'Auto-Assignment lets managers and admins write rules that route new tasks by project type, platform, task type or service type, either to one person, round robin across several, or to a department. API Keys and Audit Log are admin-only.',
        points: [
          'Generate Key shows the key once, then only its metadata and Revoke',
          'Audit Log records the time, actor, action and entity for what happened',
        ],
        tip: 'The Social Media panel is an overview rather than a control: it shows which platforms each brand has connected, and links you to that brand to change anything.',
      },
    ],
  },
]
