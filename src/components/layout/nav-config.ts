import {
  LayoutDashboard,
  Target,
  CheckSquare,
  CalendarDays,
  Repeat,
  BookOpen,
  BarChart3,
  Sparkles,
  Settings,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  phase: string;
  group: 'core' | 'growth' | 'system';
}

export const NAV_ITEMS: NavItem[] = [
  {
    label: 'Command Center',
    to: '/dashboard',
    icon: LayoutDashboard,
    phase: 'Phase 3',
    group: 'core',
  },
  {
    label: 'Goals & Vision',
    to: '/goals',
    icon: Target,
    phase: 'Phase 3',
    group: 'core',
  },
  {
    label: 'Daily Execution',
    to: '/tasks',
    icon: CheckSquare,
    phase: 'Phase 3',
    group: 'core',
  },
  {
    label: 'Calendar',
    to: '/calendar',
    icon: CalendarDays,
    phase: 'Phase 3',
    group: 'core',
  },
  {
    label: 'Habits Tracker',
    to: '/habits',
    icon: Repeat,
    phase: 'Phase 4',
    group: 'growth',
  },
  {
    label: 'Learning Journal',
    to: '/learning',
    icon: BookOpen,
    phase: 'Phase 4',
    group: 'growth',
  },
  {
    label: 'Growth Analytics',
    to: '/analytics',
    icon: BarChart3,
    phase: 'Phase 5',
    group: 'growth',
  },
  {
    label: 'AI Personal Coach',
    to: '/ai-coach',
    icon: Sparkles,
    phase: 'Phase 6',
    group: 'growth',
  },
  {
    label: 'Settings',
    to: '/settings',
    icon: Settings,
    phase: 'Phase 2',
    group: 'system',
  },
];

export const NAV_GROUP_LABELS: Record<NavItem['group'], string> = {
  core: 'Operations',
  growth: 'Growth & Intelligence',
  system: 'System',
};
