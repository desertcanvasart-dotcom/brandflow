import type { WalkthroughSection } from '@/lib/walkthrough/types'

/**
 * Intelligence group: Analytics, AI Agents, Knowledge Base.
 *
 * None of these three pages is role-gated — every procedure behind them is an
 * `orgProcedure`, and the sidebar renders the group for anyone in the org — so
 * no section here sets `minRole`.
 */
export const INTELLIGENCE_SECTIONS: WalkthroughSection[] = [
  {
    id: 'analytics',
    title: 'Analytics',
    href: '/analytics',
    icon: 'BarChart3',
    summary: 'Charts of your task, project, and content activity, with drill-down into the tasks behind them',
    messages: [
      {
        heading: 'What this page measures',
        body: 'Analytics reports on the work that lives in this app: projects, tasks, and content items. Nothing here comes from ad platforms or social accounts, so the numbers move when your team moves work through the board.',
      },
      {
        heading: 'Two filters drive everything',
        body: 'The pair of selects at the top of the page control every card below them. Change either one and all the charts refetch together.',
        points: [
          'Brand — All Brands, or a single brand',
          'Date range — Last 7 days, 30 days, 90 days, Last year, or All time',
        ],
      },
      {
        heading: 'What is actually on the page',
        body: 'Below the filters sits a row of overview cards and then four labelled sections of charts.',
        points: [
          'Overview — Total Brands, Active Projects, Tasks Completed, Overdue Tasks',
          'Task Analytics — Tasks Over Time and Team Workload',
          'Projects & Status — Task Status Distribution and Project Progress',
          'Content Pipeline — Content by Platform and a Content Pipeline funnel',
          'Intelligence — AI Insights and Compare Periods',
        ],
      },
      {
        heading: 'Click a chart to see the tasks behind it',
        body: 'Three of the charts are clickable. Clicking one opens a sheet from the right listing the matching tasks with status, project, and due date, and each row links through to its project.',
        points: [
          'Task Status Distribution — click a slice of the donut',
          'Team Workload — click a bar for one team member',
          'Project Progress — click a project bar',
        ],
      },
      {
        heading: 'The Intelligence row at the bottom',
        body: 'AI Insights sends your task counts to the model and gets back three to five one-line observations about velocity, bottlenecks, and capacity; it shows an empty state until there are tasks in range. Compare Periods puts two ranges side by side for Tasks Created, Tasks Completed, and Overdue Tasks.',
        tip: 'Compare Periods has its own two range selects that ignore the page filter, so you can leave the page on Last 30 days while comparing Last 7 days against Last 90 days inside the card.',
      },
      {
        heading: 'Where this connects',
        body: 'The Performance Report tool on the AI Agents page reads the same task and content data and writes it up as a narrative report you can save. Use Analytics to spot the number, and that tool when you need it explained in prose.',
        tip: 'The small green or red percentage on the overview cards compares against the immediately preceding window of the same length, so switching the date range changes what the trend is measured against.',
      },
    ],
  },
  {
    id: 'ai',
    title: 'AI Agents',
    href: '/ai',
    icon: 'Bot',
    summary: 'Seven marketing tools that write from your brand context, plus the strategy editor that feeds them',
    messages: [
      {
        heading: 'A workspace of seven tools',
        body: 'The sidebar calls this AI Agents; the page itself is headed Marketing AI Workspace. It is a grid of cards, and clicking one opens its form underneath the grid. Clicking the same card again closes it.',
        points: [
          'Content Creation — Ad Copy Generator, CTA Suggestions, Content Drafter',
          'Research & Analysis — SEO Research, Competitor Analysis',
          'Performance & Strategy — Performance Report, Brand Strategy',
        ],
      },
      {
        heading: 'What each tool asks for',
        body: 'Every form starts with a brand and then asks for the few specifics that tool needs. Most take free text, so a sentence of real detail beats a keyword.',
        points: [
          'Ad Copy Generator — platform, campaign objective, target audience, desired CTA',
          'CTA Suggestions — industry context, CTA purpose, placement',
          'Content Drafter — platform and a brief, drafted in the brand voice',
          'SEO Research — an optional focus topic or focus URL',
          'Competitor Analysis — competitor names or URLs, one per line, plus an analysis focus',
          'Performance Report — date range and a focus of overview, content, or team',
        ],
      },
      {
        heading: 'Output streams in, and stacks up',
        body: 'Press the generate button and the answer streams in as formatted markdown below the form. Ad Copy, CTA Suggestions, SEO Research, Competitor Analysis, and Performance Report keep each run as a numbered variation so you can generate again and compare.',
        points: [
          'Up to five variations kept, switched with the V1, V2 tabs',
          'Copy puts the current variation on your clipboard',
          'Clear discards the variations and starts over',
        ],
      },
      {
        heading: 'What the model is given',
        body: 'Picking a brand does more than label the output. The request is assembled from the brand profile, passages retrieved from the knowledge base, that brand’s recent content items and non-internal client comments, its saved strategy, and how you rated earlier outputs.',
        tip: 'The blue "Context loaded" line under the brand select is a live check on that: it counts the content pillars, personas, tone, and platforms found for the brand. If it does not appear, the brand has no strategy saved yet.',
      },
      {
        heading: 'Rating output is not cosmetic',
        body: 'Under a finished output there is a row of actions. Saved and highly rated results are fed back to the model as examples of what worked, and discarded ones as what to avoid, matched to the same brand and the same tool.',
        points: [
          'Save or Discard the result',
          'Save to Brand appends the text to that brand’s guidelines',
          'Rate 1 to 5 stars',
        ],
        tip: 'That feedback loop is scoped per brand and per tool, so rating ad copy for one client never bends CTA suggestions or another client’s work.',
      },
      {
        heading: 'Brand Strategy is an editor, not a generator',
        body: 'The Brand Strategy card is the odd one out: it generates nothing. It opens collapsible sections where you write content pillars, audience personas, tone and voice with do and don’t lists, campaign objectives with KPIs, and competitive notes, then press Save.',
        tip: 'Fill this in first for a brand you work on often. Everything saved here is injected into every other tool on this page, so it is the cheapest way to raise the quality of all of them at once.',
      },
    ],
  },
  {
    id: 'knowledge-base',
    title: 'Knowledge Base',
    href: '/knowledge-base',
    icon: 'BookOpen',
    summary: 'The documents your AI tools read, filed by brand so one client’s material never reaches another',
    messages: [
      {
        heading: 'Everything the AI reads lives here',
        body: 'The page is headed Agency Intelligence Hub. When you add a document its text is extracted, split into segments, and each segment is embedded, which is what lets the AI tools retrieve passages by meaning rather than by keyword match.',
      },
      {
        heading: 'Eight ways to add knowledge',
        body: 'The Add Knowledge button opens a dialog with eight tabs. Three take raw material; the other five are structured forms that ask the right questions for that kind of knowledge.',
        points: [
          'Upload File, Paste Text, Import URL',
          'Customer Persona, Strategy, Competitor, Campaign, SOP / Process',
          'Every tab has an Assign to Brand select and an Agency, Brand, or Project scope',
          'Dragging a file onto the document grid opens the dialog on Upload File',
        ],
      },
      {
        heading: 'Watching a document become searchable',
        body: 'Each card carries a status badge while the text is processed, and the stats bar at the top counts Documents, Segments Indexed, and Total Words for whatever brand you have filtered to.',
        points: [
          'Processing — text is still being extracted',
          'Ready — indexed, with a segment count on the card',
          'No Text — nothing could be extracted, such as a scanned image',
          'Failed — hover the card and use the retry button',
        ],
      },
      {
        heading: 'Asking it questions',
        body: 'The purple Ask Knowledge Base card runs a semantic search over your documents and answers from the passages it finds, with four suggested questions to start from. If nothing relevant matches, it says so rather than guessing.',
      },
      {
        heading: 'Retrieval is scoped by brand',
        body: 'With a brand selected in the filter, an answer draws on that brand’s documents plus anything filed agency-wide, and never on another client’s material. The same rule governs every tool on the AI Agents page, so one client’s knowledge cannot leak into work produced for another.',
        tip: 'What enforces this is the Assign to Brand field on the document, not the Scope radio next to it. A document left as "No brand (agency-wide)" is readable in work for every client — right for your own SOPs and templates, wrong for anything a client gave you.',
      },
      {
        heading: 'Sharing and version history',
        body: 'Click a document to open it. Share generates a public link at /kb/share with an optional expiry date and password, counts views, and can be revoked at any time. Documents created through one of the structured forms also get a History button for previewing and restoring earlier versions.',
        tip: 'A share link only renders structured content, so links to Persona, Strategy, Competitor, Campaign, and SOP documents show the real thing while a link to an uploaded file shows only its title and description.',
      },
    ],
  },
]
