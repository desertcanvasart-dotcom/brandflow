import type { WalkthroughSection } from '@/lib/walkthrough/types'

/**
 * The planning half of the app: where you see the state of the agency
 * (Dashboard), who the work is for (Brands), what the work is (Projects), and
 * when it lands (Content Calendar).
 */
export const PLANNING_SECTIONS: WalkthroughSection[] = [
  {
    id: 'dashboard',
    title: 'Dashboard',
    href: '/dashboard',
    icon: 'LayoutDashboard',
    summary: 'The morning read on what is due, what needs approval and who is loaded',
    messages: [
      {
        heading: 'What this page is for',
        body: 'The dashboard is where you land after signing in. It gathers tasks, projects, deadlines, meetings and team activity into one screen so you can see the state of the agency without opening anything.',
      },
      {
        heading: 'The five counters at the top',
        body: 'A row of stat cards sits under the greeting. Three of them are links, so you can jump into the list behind the number.',
        points: [
          'Active Clients, which opens Brands',
          'Active Projects, which opens Projects',
          'Tasks Due Today',
          'Overdue Tasks, which turns red once there is at least one',
          'Team Members, which opens Team',
        ],
        target: 'dashboard.counters',
      },
      {
        heading: 'Today and what is waiting on you',
        body: 'The two cards below the counters are the working lists. Pending Approvals collects everything sitting in Internal Review or Client Review, and every row opens the project the task belongs to.',
        points: [
          'Each list shows up to eight rows with a count badge beside the title',
          'A colored dot and a status badge on every task',
          'Tasks already marked Done or Published are left out',
        ],
        target: 'dashboard.today-and-approvals',
      },
      {
        heading: 'Deadlines, workload and meetings',
        body: 'Further down you get the next seven days of deadlines grouped by date, a bar per team member, any upcoming meetings, and a Recent Activity feed with a Load more button at the bottom.',
        points: [
          'Upcoming Deadlines marks today in amber and anything past in red',
          'Each workload row breaks down into in progress, done and overdue',
          'Workload bars go amber at one overdue task and red at three',
          'Bars are scaled against the busiest person, not a fixed capacity',
        ],
        target: 'dashboard.deadlines-and-workload',
      },
      {
        heading: 'It covers the whole team',
        body: 'None of these lists are filtered down to your own work. They read across every active project in the organization, which is what makes the dashboard useful for spotting work stalling on someone else.',
        tip: 'Press Cmd+K, or Ctrl+K on Windows, from anywhere in the app to open the command palette and jump straight to a brand or project by name.',
      },
    ],
  },
  {
    id: 'brands',
    title: 'Brands',
    href: '/brands',
    icon: 'Palette',
    summary: 'Your client roster, with guidelines, contacts and assets attached to each one',
    messages: [
      {
        heading: 'A brand is the client record',
        body: 'Every project, task and calendar item hangs off a brand. The record holds the logo, description, website, the platforms the client publishes on, and the guidelines your team works to.',
      },
      {
        heading: 'Getting around the list',
        body: 'Four counters run across the top, then a row of controls. Typing in the search box filters by brand name after a short pause, and the three dropdowns and the sort stack on top of each other.',
        points: [
          'Search brands box',
          'Platform filter covering Instagram through Newsletter',
          'Status filter with All Status, Active and Archived',
          'Sort by Name, Recently Updated, Most Projects or Most Tasks',
          'New Brand button in the top right',
        ],
        target: 'brands.filters',
      },
      {
        heading: 'What a card tells you',
        body: 'Each card shows the logo, or a colored initial when there is none, plus the description and three counts. Hover a count to see what it is made of.',
        points: [
          'Projects count, with the active share in its tooltip',
          'Tasks count, with completed over total in its tooltip',
          'Team members count',
          'Platform badges, each in that platform color',
          'Website and Guidelines markers once those are filled in',
        ],
        target: 'brands.list',
      },
      {
        heading: 'Archiving rather than deleting',
        body: 'Hover a card and a three-dot menu appears in its corner. Archiving does not remove the brand: the card stays on the list at reduced opacity and can be brought back at any time.',
        points: [
          'Edit Brand and View Projects',
          'Archive Brand, or Restore Brand once archived',
          'Archived brands drop out of the Total Brands counter',
          'Creating, editing and archiving brands need a manager or admin role',
        ],
      },
      {
        heading: 'Inside a single brand',
        body: 'Opening a brand gives you a tabbed page with an Edit button in the header. The Knowledge Base tab here is scoped to this brand alone and sits alongside your agency-wide knowledge base.',
        points: [
          'Overview, Contacts and Guidelines',
          'Assets for uploaded logos, images and documents',
          'Social for the brand publishing settings',
          'Knowledge Base and Client Access',
        ],
      },
      {
        heading: 'Filling in the guidelines',
        body: 'The Guidelines tab is where you add named brand colors and fonts, each with an optional usage note. A Save Guidelines button only appears once you have changed something.',
        tip: 'The first color you add on the Guidelines tab becomes that brand dot in the Calendar brand filter, so put the primary color first.',
      },
    ],
  },
  {
    id: 'projects',
    title: 'Projects',
    href: '/projects',
    icon: 'FolderKanban',
    summary: 'Every engagement, its health, and the tabs where the work actually happens',
    messages: [
      {
        heading: 'What a project holds',
        body: 'A project belongs to one brand and carries its tasks, phases, meetings, emails and chat. Its type decides what you get inside: Content Operations, Web Build or Full Service.',
      },
      {
        heading: 'Reading the list',
        body: 'Projects are a vertical list rather than a grid, one row per project, with four counters above them for Active, Completed, With Overdue and Total.',
        points: [
          'Search projects box',
          'Project type filter for Content Operations, Web Build and Full Service',
          'Status filter for Active, Draft, Paused, Completed and Archived',
          'Sort by Recently Updated, Due Date, Progress or Client Name',
        ],
        target: 'projects.filters',
      },
      {
        heading: 'What a row shows',
        body: 'Each row carries the brand logo, the project and brand names, the end date, a type badge, a status badge and a small health dot. Below that sits a progress bar and the people assigned.',
        points: [
          'Completed over total tasks, plus the percentage',
          'An overdue count in red when there are any',
          'Avatars of assignees, with a plus count past three',
        ],
        tip: 'The health dot is calculated, not set by hand. It goes red once more than a fifth of tasks are overdue or the end date has passed with work outstanding, amber if anything is overdue at all, green otherwise.',
        target: 'projects.list',
      },
      {
        heading: 'Creating one',
        body: 'New Project asks for the type first, then a brand and a name, with optional description and start and end dates. Below that you can tick service templates such as Website, SEO, Content, Social or Paid Ads, each showing how many tasks it would bring in.',
        points: [
          'Brand and project name are the only required fields',
          'Each service card shows its task count from the task library',
          'Picking any service opens the task selection drawer right after creation',
          'Creating and editing projects need a manager or admin role',
        ],
      },
      {
        heading: 'Inside a project',
        body: 'A project page is a set of tabs, with a Room button in the header and a Settings button for managers and admins. Two of the tabs only appear for certain project types.',
        points: [
          'Tasks groups work by service and phase',
          'Board is a kanban from To Do through Done, for content and full service projects',
          'Phases tracks web build stages, for web build and full service projects',
          'List, Meetings, Intake and Briefs, Emails, Team and Chat',
        ],
      },
      {
        heading: 'How it connects outward',
        body: 'Task counts and progress here are the same numbers that drive the dashboard cards, and any task with a due date shows up on the Content Calendar. The Chat tab carries an unread badge that also appears next to Projects in the sidebar.',
      },
    ],
  },
  {
    id: 'calendar',
    title: 'Content Calendar',
    href: '/calendar',
    icon: 'Calendar',
    summary: 'Tasks, content and meetings on one grid you can drag',
    messages: [
      {
        heading: 'Three sources on one grid',
        body: 'The calendar merges things that live elsewhere in the app: task due dates, content items scheduled from a task, and meetings. The header keeps a running count of each for the range you are looking at, plus a red deadline count for tasks still open.',
        target: 'calendar.counts',
      },
      {
        heading: 'Moving around',
        body: 'The arrows step by month, week or day depending on the view you are in, and Today jumps back to now. The brand filter narrows everything on the page to one client.',
        points: [
          'Month, Week and Day tabs on the right',
          'Back and forward arrows, plus a Today button',
          'All Brands filter, with a color dot per brand',
          'A legend showing which color belongs to which event type',
        ],
        target: 'calendar.toolbar',
      },
      {
        heading: 'Drag to reschedule',
        body: 'In Month and Week views you can pick an event up and drop it on another day. Tasks get a new due date, while content and meetings keep their time of day and only move the date. A toast confirms the move, and a failure puts the event back.',
        points: [
          'Drag only starts after a short movement, so a click will not move anything',
          'Day view is read-only for dragging',
        ],
        target: 'calendar.grid',
      },
      {
        heading: 'Creating something on a date',
        body: 'Hover any day cell in Month or Week view and a small plus appears in its corner. Day view has an Add Event button instead. Both open the same dialog with the date already filled in.',
        points: [
          'The Task tab needs a title and an active project',
          'The Meeting tab takes a time, duration and Internal, Client or Review type',
          'The Meeting tab is disabled unless you are a manager or admin',
        ],
      },
      {
        heading: 'When a day gets busy',
        body: 'A month cell shows three events, then a plus more link. That link and the day number both switch you into Day view, which splits the day into timed events and an All Day group with the brand and project named on each.',
        tip: 'On a wide screen an Upcoming panel sits to the right of the grid, listing the next ten events from today with Today and Tomorrow spelled out. It disappears on narrower windows.',
      },
      {
        heading: 'Where the entries come from',
        body: 'Nothing on the grid is created here except through the plus dialog. Content appears once you schedule a content item inside a task, and events on the grid are not links, so you go back through the project or the meeting to open the detail.',
      },
    ],
  },
]
