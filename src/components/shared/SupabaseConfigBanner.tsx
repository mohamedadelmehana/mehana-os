import { DatabaseZap } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';

export function SupabaseConfigBanner() {
  if (isSupabaseConfigured) return null;

  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-lg border border-primary/25 bg-primary/10 px-3.5 py-2.5 text-xs text-foreground/90"
    >
      <DatabaseZap className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
      <p className="leading-relaxed">
        <span className="font-semibold text-foreground">
          Supabase not connected yet.
        </span>{' '}
        Add <code className="font-mono text-[11px] text-primary">VITE_SUPABASE_URL</code>{' '}
        and{' '}
        <code className="font-mono text-[11px] text-primary">VITE_SUPABASE_ANON_KEY</code>{' '}
        to <code className="font-mono text-[11px]">.env.local</code>, then apply
        the SQL migrations in <code className="font-mono text-[11px]">supabase/migrations/</code>.
      </p>
    </div>
  );
}
