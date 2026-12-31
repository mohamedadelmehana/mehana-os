import type { LucideIcon } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { Badge } from '@/components/ui/badge';

interface ModulePlaceholderPageProps {
  title: string;
  description: string;
  phase: string;
  icon: LucideIcon;
  plannedFeatures: string[];
}

export function ModulePlaceholderPage({
  title,
  description,
  phase,
  icon,
  plannedFeatures,
}: ModulePlaceholderPageProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        badge={<Badge tone="accent">{phase}</Badge>}
      />

      <EmptyState
        icon={icon}
        title={`${title} module scheduled for ${phase}`}
        description="Database tables, foreign keys, indexes, and Row Level Security policies are prepared in supabase/migrations/. The interactive UI for this module will be implemented in the scheduled phase without mock data."
        action={
          <ul className="mt-2 grid gap-2 text-left text-xs text-muted-foreground sm:grid-cols-2">
            {plannedFeatures.map((feature) => (
              <li
                key={feature}
                className="rounded-md border border-border bg-surface px-3 py-1.5"
              >
                {feature}
              </li>
            ))}
          </ul>
        }
      />
    </div>
  );
}
