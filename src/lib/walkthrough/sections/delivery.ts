import type { WalkthroughSection } from '@/lib/walkthrough/types'

/**
 * Delivery sections: the parts of the app where finished work leaves the
 * building — publishing, scheduling, meeting and talking to each other.
 */
export const DELIVERY_SECTIONS: WalkthroughSection[] = [
  // ─── Publishing Queue ───────────────────────────────
  {
    id: 'queue',
    title: 'Publishing Queue',
    href: '/queue',
    icon: 'ListOrdered',
    summary: 'Move approved content from review through to published',
    messages: [
      {
        heading: 'What the queue is for',
        body: 'The queue gathers every content item whose task has reached the publishing stretch of its life, so you can see what is going out, for which brand and when. The two dropdowns at the top narrow the whole board down to one brand or one platform.',
        target: 'queue.filters',
      },
      {
        heading: 'Four columns, left to right',
        body: 'A card sits in a column based on the status of the task it belongs to, and the counts beside the page title mirror those columns.',
        points: [
          'In Review — drafts still waiting on internal or client sign-off',
          'Approved — signed off but with no date yet',
          'Scheduled — has a date and time',
          'Published — already out',
        ],
        target: 'queue.pipeline',
      },
      {
        heading: 'Giving a post a date',
        body: 'Drag a card from Approved onto Scheduled, or use the Schedule button on the card. Either way the Schedule Content dialog asks for a date and a time, starting at 09:00.',
        points: [
          'Reschedule reopens the same dialog with the current date filled in',
          'Remove Schedule, or the small cross on the card, sends it back to Approved',
          'Days before today are disabled in the date picker',
        ],
      },
      {
        heading: 'What actually posts it',
        body: 'A scheduled job runs every fifteen minutes, claims anything whose time has passed and sends it to Facebook, Instagram, X or LinkedIn. A failed attempt is put back and retried up to three times before it is treated as a permanent failure, and you get a notification at every stage.',
        tip: 'If the platform token has expired the app tries to refresh it first, and only notifies you to reconnect when that also fails.',
      },
      {
        heading: 'Publish Now is not the same as Publish',
        body: 'Which button a scheduled card offers depends on whether that brand has a live connection for that platform. Publish Now really posts to the platform; the plain Publish only records the item as published inside Agency Beats.',
        points: [
          'A green or red dot beside the platform badge shows the connection state',
          'Accounts are connected per brand, under Brands then the Social tab',
          'The history icon on a card opens its publish log',
        ],
        target: 'queue.column-scheduled',
      },
      {
        heading: 'Clearing a backlog',
        body: 'Hovering a card reveals a checkbox. Tick a few and a bar appears at the bottom of the screen with Approve (for managers and admins, when anything selected is in review), Publish All, Unschedule All and Clear. In Review cards also have their own one-click Approve.',
        tip: 'Switch to the List tab when timing matters more than state — it drops the columns and groups everything under Today, Tomorrow, the weekday, and Unscheduled.',
        target: 'queue.view-toggle',
      },
    ],
  },

  // ─── Timeline ───────────────────────────────────────
  {
    id: 'timeline',
    title: 'Timeline',
    href: '/timeline',
    icon: 'GanttChart',
    summary: 'A Gantt view of every task across your active projects',
    messages: [
      {
        heading: 'One chart for everything in flight',
        body: 'Each task in an active project is drawn as a bar, grouped by brand and then by project down the left-hand side. Projects that are not active are left out entirely.',
      },
      {
        heading: 'Setting the view',
        body: 'The toolbar controls the scale and cuts down what you are looking at. When the chart loads it scrolls itself so today sits near the left.',
        points: [
          'Day, Week, Month and Quarter change how wide a day is',
          'Filter by brand, project, assignee, status and priority',
          'Clear drops every filter at once',
          'The zoom slider runs from 50% to 300%',
        ],
      },
      {
        heading: 'Moving dates by dragging',
        body: 'Drag a bar sideways to shift a task, or drag its right edge to change only the due date. The chart updates as you drag and saves when you let go, rolling back if the save fails. These are the same task records your project boards use.',
        points: [
          'Hover a bar for status, priority, assignee and both dates',
          'Overdue tasks get a red outline and turn red in the left column',
          'Click a brand or project row on the left to collapse it',
        ],
        tip: 'A task with no start or due date is still drawn — from the day it was created, for three days — so dragging its bar is the fastest way to give it real dates.',
      },
      {
        heading: 'Reading the rest of the chart',
        body: 'A blue Today line runs the full height, weekends are shaded, and dashed arrows join tasks that depend on each other. Amber diamonds sit on a project row wherever one of its phases has a milestone date.',
      },
      {
        heading: 'Adding work without leaving',
        body: 'Double-click an empty part of the chart and Quick Add Task opens against the project of the row you clicked, with that day as the start date. The due date defaults to three days later and you can assign it there and then.',
        tip: 'Your filters, zoom level and collapsed rows survive moving around the app but reset on a full page reload.',
      },
    ],
  },

  // ─── Meetings ───────────────────────────────────────
  {
    id: 'meetings',
    title: 'Meetings',
    href: '/meetings',
    icon: 'Video',
    summary: 'Schedule calls, join the video room, keep the transcript',
    messages: [
      {
        heading: 'What this page holds',
        body: 'Every meeting in the organisation, grouped by when it happens. Three counters under the title track upcoming meetings, meetings completed this week, and completed meetings that still have nothing written up.',
        points: [
          'Next Up cards at the top show only meetings you are on',
          'Groups run Today, Tomorrow, This Week, Upcoming and Earlier',
          'Filter by search, brand, type, status and a date range',
        ],
      },
      {
        heading: 'Scheduling one',
        body: 'Schedule Meeting asks for a title, a type of Internal, Client or Review, a duration between fifteen minutes and an hour and a half, a date and time, and optionally a brand and a project. Creating a meeting needs manager permissions or higher.',
        points: [
          'Whoever creates it becomes the host and is added as a participant',
          'A video room is set aside at the same time',
          'Only the host can cancel or change the status',
        ],
      },
      {
        heading: 'Joining the call',
        body: 'Open a meeting and press Join Meeting to drop into a full-screen video room. Only people on the participant list can get a way in, and anyone added as a viewer can watch and listen without publishing camera or microphone.',
        points: [
          'Invite adds people to the list without leaving the page',
          'Leave Meeting takes you back to the meeting detail',
          'The status moves to In Progress and then Completed as the room opens and closes',
        ],
      },
      {
        heading: 'The transcript tab',
        body: 'Agency Beats does not capture the words of a scheduled call for you. Paste in the transcript your meeting tool exported, or upload it as a plain text, .vtt or .srt file, and it is stored against the meeting.',
        tip: 'Leave "Also mark this meeting completed" ticked — a project’s Intake & Briefs tab only reads transcripts from meetings that are marked completed.',
      },
      {
        heading: 'Turning talk into work',
        body: 'The AI tab writes a summary from a saved transcript. Once a summary exists, the Brief Generator underneath it can turn that into a content brief, a set of project requirements, or a change request.',
      },
      {
        heading: 'Project rooms are the other half',
        body: 'Every project also has a standing room with a shareable guest link, so a client can type their name and join without an account. When one of those sessions ends the app summarises it, notifies the people who were there, and emails the summary out, guests included.',
      },
    ],
  },

  // ─── Messages ───────────────────────────────────────
  {
    id: 'messages',
    title: 'Messages',
    href: '/messages',
    icon: 'MessageCircle',
    summary: 'Org-wide channels and one-to-one direct messages',
    messages: [
      {
        heading: 'Two channels and your DMs',
        body: 'The left column lists General, Announcements and every direct message you are part of. The two channels are created for your organisation the first time anybody opens this page.',
        points: [
          'Unread conversations show a red count and a bolder name',
          'New DM opens a searchable list of your teammates',
          'Opening a conversation marks it read, and so does coming back to the tab',
        ],
      },
      {
        heading: 'Announcements is admin-only',
        body: 'Everyone can read Announcements, but only admins can post there. Anyone else sees a locked bar where the message box would be, and the server turns the message away as well.',
      },
      {
        heading: 'Writing a message',
        body: 'Enter sends and Shift with Enter adds a line. Typing @ brings up your teammates, and mentioning someone sends them a notification that links back to this conversation.',
        points: [
          'The paperclip uploads a file of up to 10MB',
          'Pending attachments show as chips you can remove before sending',
          'Linking a task or a brief is offered in project chat, not here',
        ],
      },
      {
        heading: 'Slash commands',
        body: 'Start the box with / to reach the AI commands. Each one reads the recent messages in the channel and posts its answer back into the conversation.',
        points: [
          '/ai summarize — a summary of the recent conversation',
          '/ai tasks — pulls actionable tasks out of the chat',
          '/ai decisions — picks out the decisions that were made',
        ],
      },
      {
        heading: 'What you can do to a message',
        body: 'Hovering a message reveals the emoji button and an actions menu. Replies open in a thread panel on the right instead of filling up the channel.',
        points: [
          'React from a grid of thirty emoji, and click again to take it back',
          'Pin a message — five per channel, reachable from the banner at the top',
          'Edit or delete your own messages',
        ],
        tip: 'A thread shows its reply count and the time of the last reply under the parent message, so a long side conversation stays out of everyone else’s way.',
      },
    ],
  },
]
