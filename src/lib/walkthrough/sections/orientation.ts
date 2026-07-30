import type { WalkthroughSection } from '@/lib/walkthrough/types'

export const ORIENTATION_SECTIONS: WalkthroughSection[] = [
  {
    id: 'orientation',
    title: 'How this fits together',
    href: '/dashboard',
    icon: 'Compass',
    overview: true,
    summary: 'The shape of the app before the tour of individual pages',
    messages: [
      {
        heading: 'What this walkthrough is',
        body: 'This panel stays open while you use the app. Each section moves you to the page it describes, so you are reading about the real thing in front of you rather than a screenshot.',
        tip: 'You can close this at any point and reopen it from Walkthrough at the bottom of the sidebar. It remembers where you stopped.',
      },
      {
        heading: 'Everything hangs off a brand',
        body: 'A brand is a client you work for. Projects belong to a brand, tasks belong to a project, and content belongs to a task. Almost every list in the app can be filtered back down to a single brand.',
        points: [
          'Brands hold logos, colours, contacts and social connections',
          'Projects hold the work you do for that brand',
          'Tasks move through a status workflow and carry the actual content',
        ],
        tip: 'Setting a brand up properly first saves repeated work later, because scheduling, publishing and knowledge retrieval all read from it.',
      },
      {
        heading: 'The sidebar is grouped by intent',
        body: 'Work is the day-to-day delivery surface. Intelligence is where you look at what happened and ask questions of your own material. Operations is the running of the agency itself.',
        points: [
          'Work covers dashboard, projects, brands, calendar, queue, meetings, messages and timeline',
          'Intelligence covers analytics, AI agents and the knowledge base',
          'Operations covers the task library, team, invoices, billing and settings',
        ],
      },
      {
        heading: 'Getting around quickly',
        body: 'Press Cmd+K on a Mac or Ctrl+K elsewhere to open the command palette. It searches your brands and projects by name and jumps straight to them.',
        tip: 'The palette is usually faster than the sidebar once you have more than a handful of brands.',
      },
    ],
  },
]
