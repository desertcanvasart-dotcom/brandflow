import {
  BarChart3,
  BookOpen,
  Bot,
  Calendar,
  Compass,
  CreditCard,
  FolderKanban,
  GanttChart,
  LayoutDashboard,
  Library,
  ListOrdered,
  MessageCircle,
  Palette,
  Receipt,
  Settings,
  Users,
  Video,
  type LucideIcon,
} from 'lucide-react'

/**
 * Sections carry an icon name rather than a component so the content files stay
 * plain data and can be imported from server components.
 */
export const WALKTHROUGH_ICONS: Record<string, LucideIcon> = {
  BarChart3,
  BookOpen,
  Bot,
  Calendar,
  Compass,
  CreditCard,
  FolderKanban,
  GanttChart,
  LayoutDashboard,
  Library,
  ListOrdered,
  MessageCircle,
  Palette,
  Receipt,
  Settings,
  Users,
  Video,
}

export function walkthroughIcon(name: string): LucideIcon {
  return WALKTHROUGH_ICONS[name] ?? Compass
}
