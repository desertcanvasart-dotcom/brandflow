'use client'

import { Card, CardContent } from '@/components/ui/card'
import {
  BookOpen,
  Users,
  TrendingUp,
  Target,
  Megaphone,
  PenLine,
  ClipboardCheck,
  Package,
} from 'lucide-react'

interface KBSuggestedUploadsProps {
  onSuggestionClick: (suggestion: {
    title: string
    category: string
    sourceType: string
    description: string
    scope: 'agency' | 'brand'
  }) => void
  documentCount: number
}

/**
 * Two shelves, suggested separately because they answer different questions.
 *
 * Brand knowledge answers "who is this client?" — identity, audience, history.
 * Agency knowledge answers "what does good work look like here?" — the craft
 * rules that apply whoever the client is.
 *
 * The agency suggestions are deliberately not "how we work" process documents.
 * That already lives in the app's structure (phases, task library), and a
 * document restating it becomes a second answer that drifts from the first.
 */
const BRAND_SUGGESTIONS = [
  {
    icon: BookOpen,
    title: 'Brand Guidelines',
    description: 'Voice, tone, visual identity, messaging rules',
    category: 'brand_guidelines',
    sourceType: 'brand_guidelines',
    color: 'text-blue-500 bg-blue-50 dark:bg-blue-950',
  },
  {
    icon: Users,
    title: 'Customer Personas',
    description: 'Target audience profiles, demographics, pain points',
    category: 'customer_personas',
    sourceType: 'text_note',
    color: 'text-green-500 bg-green-50 dark:bg-green-950',
  },
  {
    icon: TrendingUp,
    title: 'Marketing Strategy',
    description: 'Content pillars, channel strategy, goals',
    category: 'marketing_strategy',
    sourceType: 'text_note',
    color: 'text-purple-500 bg-purple-50 dark:bg-purple-950',
  },
  {
    icon: Target,
    title: 'Competitor Analysis',
    description: 'Competitor profiles, SWOT, market positioning',
    category: 'competitor_analysis',
    sourceType: 'text_note',
    color: 'text-red-500 bg-red-50 dark:bg-red-950',
  },
  {
    icon: Megaphone,
    title: 'Campaign History',
    description: 'Past campaigns, results, lessons learned',
    category: 'campaign_history',
    sourceType: 'text_note',
    color: 'text-orange-500 bg-orange-50 dark:bg-orange-950',
  },
]

const AGENCY_SUGGESTIONS = [
  {
    icon: PenLine,
    title: 'House Style Guide',
    description: 'How your work reads, whoever the client is — not their voice, yours',
    category: 'general',
    sourceType: 'text_note',
    color: 'text-slate-500 bg-slate-50 dark:bg-slate-900',
  },
  {
    icon: ClipboardCheck,
    title: 'Delivery Standards',
    description: 'What must be true before work goes out: QA checks, review gates',
    category: 'sop',
    sourceType: 'sop',
    color: 'text-teal-500 bg-teal-50 dark:bg-teal-950',
  },
  {
    icon: Package,
    title: 'Service & Scope Definitions',
    description: 'What each service includes and excludes, by tier',
    category: 'general',
    sourceType: 'text_note',
    color: 'text-amber-500 bg-amber-50 dark:bg-amber-950',
  },
]

export function KBSuggestedUploads({
  onSuggestionClick,
  documentCount,
}: KBSuggestedUploadsProps) {
  if (documentCount >= 3) return null

  return (
    <div className="space-y-5">
      <SuggestionGroup
        heading="About a client"
        blurb="Read only when the AI is working for that brand."
        suggestions={BRAND_SUGGESTIONS}
        scope="brand"
        onSuggestionClick={onSuggestionClick}
      />
      <SuggestionGroup
        heading="About how you work"
        blurb="Read for every brand. Your standards, not any one client's identity."
        suggestions={AGENCY_SUGGESTIONS}
        scope="agency"
        onSuggestionClick={onSuggestionClick}
      />
    </div>
  )
}

function SuggestionGroup({
  heading,
  blurb,
  suggestions,
  scope,
  onSuggestionClick,
}: {
  heading: string
  blurb: string
  suggestions: typeof BRAND_SUGGESTIONS
  scope: 'agency' | 'brand'
  onSuggestionClick: KBSuggestedUploadsProps['onSuggestionClick']
}) {
  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-medium">{heading}</h3>
        <p className="text-xs text-muted-foreground">{blurb}</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        {suggestions.map((s) => (
          <Card
            key={s.title}
            className="cursor-pointer transition-shadow hover:shadow-md"
            onClick={() =>
              onSuggestionClick({
                title: s.title,
                category: s.category,
                sourceType: s.sourceType,
                description: s.description,
                scope,
              })
            }
          >
            <CardContent className="p-3 flex items-start gap-2.5">
              <div className={`rounded-md p-1.5 flex-shrink-0 ${s.color}`}>
                <s.icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium leading-tight">{s.title}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">
                  {s.description}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
