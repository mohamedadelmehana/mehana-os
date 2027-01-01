import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, Share, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'mehana-install-banner-dismissed-at';
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;
let globalListenersBound = false;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

export function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as { standalone?: boolean }).standalone === true
  );
}

export function isIosDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1)
  );
}

export function isIosSafari(): boolean {
  if (!isIosDevice()) return false;
  const ua = window.navigator.userAgent;
  const isWebKit = /WebKit/.test(ua);
  const isOtherBrowser = /CriOS|FxiOS|OPiOS|EdgiOS/.test(ua);
  return isWebKit && !isOtherBrowser;
}

export function captureInstallPrompt(): void {
  if (typeof window === 'undefined' || globalListenersBound) return;
  globalListenersBound = true;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    globalDeferredPrompt = e as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    globalDeferredPrompt = null;
    notifyListeners();
  });
}

// Bind immediately when this module is imported so early events on /login are never missed.
captureInstallPrompt();

export function useInstallApp() {
  const [deferredPrompt, setDeferredPrompt] = React.useState<BeforeInstallPromptEvent | null>(
    () => globalDeferredPrompt
  );
  const [installed, setInstalled] = React.useState<boolean>(() => isRunningStandalone());
  const [isIos, setIsIos] = React.useState<boolean>(() => isIosDevice());
  const [isSafariOnIos, setIsSafariOnIos] = React.useState<boolean>(() => isIosSafari());

  React.useEffect(() => {
    captureInstallPrompt();

    const sync = () => {
      setDeferredPrompt(globalDeferredPrompt);
      setInstalled(isRunningStandalone());
      setIsIos(isIosDevice());
      setIsSafariOnIos(isIosSafari());
    };

    sync();
    listeners.add(sync);

    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayMode = () => sync();
    mediaQuery.addEventListener?.('change', handleDisplayMode);

    return () => {
      listeners.delete(sync);
      mediaQuery.removeEventListener?.('change', handleDisplayMode);
    };
  }, []);

  const promptInstall = React.useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const promptEvent = globalDeferredPrompt ?? deferredPrompt;
    if (!promptEvent) return 'unavailable';
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    globalDeferredPrompt = null;
    if (choice.outcome === 'accepted') {
      setInstalled(true);
    }
    notifyListeners();
    return choice.outcome;
  }, [deferredPrompt]);

  return {
    installed,
    isIos,
    isSafariOnIos,
    canInstall: Boolean(deferredPrompt) && !installed,
    promptInstall,
  };
}

function wasRecentlyDismissed(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    return Date.now() - Number(raw) < DISMISS_TTL_MS;
  } catch {
    return false;
  }
}

export function InstallAppBanner() {
  const { installed, isIos, isSafariOnIos, canInstall, promptInstall } = useInstallApp();
  const [dismissed, setDismissed] = React.useState<boolean>(() => wasRecentlyDismissed());

  const showAndroid = canInstall && !installed && !dismissed;
  const showIos = !canInstall && isIos && !installed && !dismissed;
  const visible = showAndroid || showIos;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          dir="rtl"
          className="fixed bottom-20 start-4 end-4 z-30 mx-auto max-w-md rounded-2xl border border-primary/25 bg-card/95 p-3.5 shadow-xl backdrop-blur-md sm:bottom-5 sm:end-auto sm:start-5 sm:mx-0"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
              <Download className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-xs font-semibold text-foreground">
                ثبّت تطبيق MEHANA OS على جهازك
              </p>
              {showAndroid ? (
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  استخدمه كتطبيق سريع على الموبايل مع أيقونة على الشاشة الرئيسية ودعم الإشعارات التحفيزية.
                </p>
              ) : (
                <p className="flex flex-wrap items-center gap-1 text-[11px] leading-relaxed text-muted-foreground">
                  {isSafariOnIos ? null : 'افتح من Safari أو '}
                  اضغط على <Share className="inline h-3 w-3 text-primary" /> (Share) ثم{' '}
                  <span className="font-medium text-foreground">Add to Home Screen</span>.
                </p>
              )}
              {showAndroid ? (
                <div className="flex items-center gap-2 pt-1.5">
                  <Button
                    size="sm"
                    className="h-7 rounded-lg px-3 text-[11px]"
                    onClick={() => void promptInstall()}
                  >
                    تثبيت الآن
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 rounded-lg px-2 text-[11px] text-muted-foreground"
                    onClick={handleDismiss}
                  >
                    لاحقاً
                  </Button>
                </div>
              ) : null}
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="إغلاق إشعار التثبيت"
              className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-surface hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
