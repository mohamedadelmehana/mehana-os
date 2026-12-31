import * as React from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  LogOut,
  ChevronRight,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { formatLongDate, getTodayInTimezone } from '@/lib/dates';
import { cn, getInitials } from '@/lib/utils';
import { useAuth } from '@/features/auth/AuthContext';
import { NAV_ITEMS, NAV_GROUP_LABELS, type NavItem } from './nav-config';
import { CommandPalette } from './CommandPalette';
import { FloatingAiChat } from './FloatingAiChat';
import { InstallAppBanner } from './InstallAppPrompt';
import {
  markDailyMotivationShown,
  pickRandomQuote,
  sendBrowserNotification,
  shouldShowDailyMotivation,
} from '@/lib/motivation';

const GROUP_ORDER: NavItem['group'][] = ['core', 'growth', 'system'];

export function AppShell() {
  const { user, profile, settings, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [commandOpen, setCommandOpen] = React.useState(false);

  const timezone = settings?.timezone ?? 'Africa/Cairo';
  const todayLabel = React.useMemo(
    () => formatLongDate(getTodayInTimezone(timezone)),
    [timezone]
  );

  const displayName =
    profile?.display_name ||
    (typeof user?.user_metadata?.display_name === 'string'
      ? user.user_metadata.display_name
      : user?.email?.split('@')[0] ?? 'Operator');

  React.useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  React.useEffect(() => {
    if (!shouldShowDailyMotivation()) return;
    const timer = window.setTimeout(() => {
      if (!shouldShowDailyMotivation()) return;
      const quote = pickRandomQuote(true);
      markDailyMotivationShown();
      toast.info(quote.title, {
        description: quote.body,
        duration: 8000,
      });
      void sendBrowserNotification(quote);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, []);

  const handleSignOut = async () => {
    const { error } = await signOut();
    if (error) {
      toast.error('Sign out failed', { description: error });
      return;
    }
    toast.success('Signed out');
    navigate('/login', { replace: true });
  };

  const currentNav = NAV_ITEMS.find((item) => item.to === location.pathname);
  const CurrentNavIcon = currentNav?.icon;

  const renderNavLinks = (isCollapsed: boolean) =>
    GROUP_ORDER.map((group) => {
      const items = NAV_ITEMS.filter((n) => n.group === group);
      return (
        <div key={group} className="space-y-1">
          {!isCollapsed ? (
            <div className="px-2.5 pb-1 pt-3 text-[11px] font-medium text-muted-subtle">
              {NAV_GROUP_LABELS[group]}
            </div>
          ) : (
            <Separator className="my-2 opacity-60" />
          )}
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={isCollapsed ? item.label : undefined}
                aria-label={isCollapsed ? item.label : undefined}
                className={({ isActive }) =>
                  cn(
                    'group relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60',
                    isCollapsed && 'justify-center px-0',
                    isActive
                      ? 'bg-primary/[0.08] text-foreground'
                      : 'text-muted-foreground hover:bg-surface-elevated hover:text-foreground'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && !isCollapsed ? (
                      <span
                        aria-hidden="true"
                        className="absolute start-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-primary"
                      />
                    ) : null}
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0 transition-colors',
                        isActive
                          ? 'text-primary'
                          : 'text-muted-foreground group-hover:text-foreground'
                      )}
                    />
                    {!isCollapsed ? (
                      <span className="truncate">{item.label}</span>
                    ) : null}
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      );
    });

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop collapsible sidebar */}
      <aside
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 flex-col border-e border-border bg-surface transition-[width] duration-200 ease-out md:flex',
          collapsed ? 'md:w-[68px]' : 'md:w-[248px]'
        )}
      >
        <div
          className={cn(
            'flex h-14 items-center border-b border-border px-3',
            collapsed ? 'justify-center' : 'justify-between'
          )}
        >
          <div className="flex items-center gap-2.5 overflow-hidden">
            <img
              src="/icons/icon.svg"
              alt="MEHANA OS"
              className="h-8 w-8 shrink-0 rounded-lg shadow-sm"
            />
            {!collapsed ? (
              <div className="leading-tight">
                <div className="text-sm font-semibold tracking-tight text-foreground">
                  MEHANA OS
                </div>
                <div className="font-mono text-[10px] tracking-wider text-muted-foreground">
                  2027 EDITION
                </div>
              </div>
            ) : null}
          </div>
          {!collapsed ? (
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </Button>
          ) : null}
        </div>

        <nav
          aria-label="Primary navigation"
          className="flex-1 space-y-1.5 overflow-y-auto px-2.5 py-2"
        >
          {renderNavLinks(collapsed)}
        </nav>

        <div className="space-y-2 border-t border-border p-2.5">
          {collapsed ? (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-full text-muted-foreground hover:text-foreground"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </Button>
          ) : null}

          <div
            className={cn(
              'flex items-center gap-2.5 rounded-lg border border-border bg-card p-2',
              collapsed && 'flex-col gap-1.5 p-1.5'
            )}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border/80 bg-secondary font-mono text-[11px] font-semibold text-foreground">
              {getInitials(displayName)}
            </div>
            {!collapsed ? (
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-medium text-foreground">
                  {displayName}
                </div>
                <div className="truncate text-[10px] text-muted-foreground">
                  {user?.email}
                </div>
              </div>
            ) : null}
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground"
              onClick={handleSignOut}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile slide-over navigation */}
      <AnimatePresence>
        {mobileOpen ? (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-40 bg-neutral-900/25 backdrop-blur-sm md:hidden"
            />
            <motion.aside
              initial={{ x: -272 }}
              animate={{ x: 0 }}
              exit={{ x: -272 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="fixed inset-y-0 start-0 z-50 flex w-[272px] flex-col border-e border-border bg-surface shadow-2xl md:hidden"
            >
              <div className="flex h-14 items-center justify-between border-b border-border px-4">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/icons/icon.svg"
                    alt="MEHANA OS"
                    className="h-8 w-8 shrink-0 rounded-lg shadow-sm"
                  />
                  <div className="leading-tight">
                    <div className="text-sm font-semibold tracking-tight text-foreground">
                      MEHANA OS
                    </div>
                    <div className="font-mono text-[10px] text-muted-foreground">
                      2027 EDITION
                    </div>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <nav
                aria-label="Mobile navigation"
                className="flex-1 space-y-1.5 overflow-y-auto px-3 py-2"
              >
                {renderNavLinks(false)}
              </nav>
              <div className="space-y-2.5 border-t border-border p-3">
                <div className="flex items-center gap-2.5 rounded-lg border border-border bg-card p-2">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border/80 bg-secondary font-mono text-[11px] font-semibold text-foreground">
                    {getInitials(displayName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-foreground">
                      {displayName}
                    </div>
                    <div className="truncate text-[10px] text-muted-foreground">
                      {user?.email}
                    </div>
                  </div>
                </div>
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={handleSignOut}
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </Button>
              </div>
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </Button>

            <div className="flex min-w-0 items-center gap-1.5 text-xs">
              <span className="hidden text-muted-foreground/70 sm:inline">
                MEHANA OS
              </span>
              <ChevronRight className="hidden h-3.5 w-3.5 text-muted-foreground/45 sm:inline rtl:rotate-180" />
              {CurrentNavIcon ? (
                <CurrentNavIcon className="h-3.5 w-3.5 shrink-0 text-primary" />
              ) : null}
              <span className="truncate font-medium text-foreground">
                {currentNav?.label ?? 'Workspace'}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="inline-flex h-8 items-center gap-2 rounded-md border border-border bg-surface px-2.5 text-xs text-muted-foreground transition-colors hover:border-border/90 hover:text-foreground"
              aria-label="Open command palette"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Jump to...</span>
              <kbd className="hidden rounded border border-border bg-surface-elevated px-1 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline">
                ⌘K
              </kbd>
            </button>
            <span className="hidden rounded-md border border-border/70 bg-surface px-2.5 py-1 font-mono text-[11px] text-muted-foreground tabular-nums md:inline">
              {todayLabel}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />
      <InstallAppBanner />
      <FloatingAiChat />
    </div>
  );
}
