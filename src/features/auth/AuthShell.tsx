import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { SupabaseConfigBanner } from '@/components/shared/SupabaseConfigBanner';

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center text-center">
          <Link
            to="/login"
            className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl transition-transform hover:scale-105"
          >
            <img
              src="/icons/icon.svg"
              alt="MEHANA OS"
              className="h-11 w-11 rounded-xl shadow-md"
            />
          </Link>
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
            MEHANA OS // 2027
          </span>
          <h1 className="mt-2 text-xl font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
        </div>

        <SupabaseConfigBanner />

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="rounded-xl border border-border bg-card p-6"
        >
          {children}
        </motion.div>

        {footer ? (
          <div className="text-center text-xs text-muted-foreground">{footer}</div>
        ) : null}
      </div>
    </div>
  );
}
