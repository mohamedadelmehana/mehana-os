import * as React from 'react';
import { Bell, Database, Download, Share, Shield, Sliders, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  Panel,
  PanelBody,
  PanelDescription,
  PanelHeader,
  PanelTitle,
} from '@/components/ui/panel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/AuthContext';
import { useInstallApp } from '@/components/layout/InstallAppPrompt';
import {
  getBrowserNotificationPermission,
  isMotivationEnabled,
  pickRandomQuote,
  requestBrowserNotificationPermission,
  sendBrowserNotification,
  setMotivationEnabled,
} from '@/lib/motivation';

export function SettingsPage() {
  const { user, profile, settings, isConfigured } = useAuth();
  const { installed, isIos, isSafariOnIos, canInstall, promptInstall } = useInstallApp();
  const [motivationOn, setMotivationOn] = React.useState<boolean>(() => isMotivationEnabled());
  const [notifPermission, setNotifPermission] = React.useState<NotificationPermission | 'unsupported'>(
    () => getBrowserNotificationPermission()
  );

  const handleToggleMotivation = () => {
    const next = !motivationOn;
    setMotivationOn(next);
    setMotivationEnabled(next);
    toast.success(
      next ? 'تم تفعيل الرسائل التحفيزية اليومية' : 'تم إيقاف الرسائل التحفيزية اليومية'
    );
  };

  const handleEnableNotifications = async () => {
    const result = await requestBrowserNotificationPermission();
    setNotifPermission(result);
    if (result === 'granted') {
      toast.success('تم تفعيل إشعارات المتصفح/الموبايل');
      const quote = pickRandomQuote(false);
      await sendBrowserNotification(quote);
    } else if (result === 'denied') {
      toast.error('الإشعارات محظورة من إعدادات المتصفح', {
        description: 'يمكنك السماح بها من أيقونة القفل بجانب رابط الموقع.',
      });
    } else {
      toast.error('المتصفح لا يدعم الإشعارات حالياً');
    }
  };

  const handleSendTestMotivation = async () => {
    const quote = pickRandomQuote(false);
    toast.info(quote.title, {
      description: quote.body,
      duration: 7000,
    });
    if (notifPermission === 'granted') {
      await sendBrowserNotification(quote);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Account identity, workspace preferences, notifications, and app install status."
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-primary" />
              <PanelTitle>Profile &amp; Preferences</PanelTitle>
            </div>
            <PanelDescription>
              Active account details and regional calendar configuration.
            </PanelDescription>
          </PanelHeader>
          <PanelBody>
            <div className="divide-y divide-border/80 text-xs">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-muted-foreground">Display name</span>
                <span className="font-medium text-foreground">
                  {profile?.display_name ?? '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-muted-foreground">Email</span>
                <span className="truncate font-mono text-foreground">
                  {user?.email ?? '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-muted-foreground">Focus year</span>
                <span className="font-mono text-foreground tabular-nums">
                  {profile?.year_focus ?? 2027}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-muted-foreground">Timezone</span>
                <span className="font-mono text-foreground">
                  {settings?.timezone ?? 'Africa/Cairo'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-muted-foreground">Week start</span>
                <span className="font-mono capitalize text-foreground">
                  {settings?.week_starts_on ?? 'saturday'}
                </span>
              </div>
            </div>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-primary" />
              <PanelTitle>Security &amp; Backend</PanelTitle>
            </div>
            <PanelDescription>
              Client never stores privileged backend keys or AI API keys.
            </PanelDescription>
          </PanelHeader>
          <PanelBody>
            <div className="divide-y divide-border/80 text-xs">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <Database className="h-3.5 w-3.5" />
                  Supabase Client
                </span>
                <Badge tone={isConfigured ? 'success' : 'danger'}>
                  {isConfigured ? 'Connected' : 'Missing .env.local'}
                </Badge>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-muted-foreground">AI Daily Limit</span>
                <span className="font-mono text-foreground tabular-nums">
                  {settings?.ai_daily_request_limit ?? 20} req/day
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-muted-foreground">AI Monthly Cap</span>
                <span className="font-mono text-foreground tabular-nums">
                  ${Number(settings?.ai_monthly_cost_cap_usd ?? 10).toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-muted-foreground">Exclude Notes from AI</span>
                <span className="font-mono text-foreground">
                  {settings?.exclude_notes_from_ai ? 'Yes' : 'No'}
                </span>
              </div>
            </div>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-primary" />
              <PanelTitle>Motivational Notifications</PanelTitle>
            </div>
            <PanelDescription dir="rtl">
              رسائل تحفيزية يومية داخل التطبيق أو عبر إشعارات المتصفح/الموبايل.
            </PanelDescription>
          </PanelHeader>
          <PanelBody className="space-y-4">
            <div className="divide-y divide-border/80 text-xs">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-muted-foreground">Daily in-app boost</span>
                <Button size="sm" variant={motivationOn ? 'primary' : 'outline'} onClick={handleToggleMotivation}>
                  {motivationOn ? 'مفعّل' : 'متوقف'}
                </Button>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-muted-foreground">Browser / Mobile alerts</span>
                <Badge
                  tone={
                    notifPermission === 'granted'
                      ? 'success'
                      : notifPermission === 'denied'
                        ? 'danger'
                        : 'neutral'
                  }
                >
                  {notifPermission === 'granted'
                    ? 'مسموح'
                    : notifPermission === 'denied'
                      ? 'محظور'
                      : notifPermission === 'unsupported'
                        ? 'غير مدعوم'
                        : 'غير مفعّل'}
                </Badge>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {notifPermission !== 'granted' && notifPermission !== 'unsupported' ? (
                <Button size="sm" variant="primary" onClick={() => void handleEnableNotifications()}>
                  <Bell className="h-3.5 w-3.5" />
                  تفعيل إشعارات الجهاز
                </Button>
              ) : null}
              <Button size="sm" variant="outline" onClick={() => void handleSendTestMotivation()}>
                <Sparkles className="h-3.5 w-3.5" />
                أرسل رسالة تحفيزية الآن
              </Button>
            </div>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Download className="h-4 w-4 text-primary" />
              <PanelTitle>Install App (PWA)</PanelTitle>
            </div>
            <PanelDescription dir="rtl">
              ثبّت التطبيق على تليفونك أو الكمبيوتر لفتحه بسرعة كتطبيق مستقل.
            </PanelDescription>
          </PanelHeader>
          <PanelBody className="space-y-3 text-xs">
            <div className="flex items-center justify-between gap-3 py-1">
              <span className="text-muted-foreground">Status</span>
              <Badge tone={installed ? 'success' : canInstall ? 'accent' : 'neutral'}>
                {installed ? 'مثبّت بالفعل' : canInstall ? 'جاهز للتثبيت' : 'متاح من المتصفح'}
              </Badge>
            </div>
            {canInstall ? (
              <Button size="sm" onClick={() => void promptInstall()}>
                <Download className="h-3.5 w-3.5" />
                تثبيت MEHANA OS الآن
              </Button>
            ) : isIos && !installed ? (
              <p dir="rtl" className="rounded-lg border border-border bg-surface p-3 text-[11px] leading-relaxed text-muted-foreground">
                على iPhone/iPad: {isSafariOnIos ? '' : 'يفضّل فتح الموقع من Safari، ثم '}
                اضغط على <Share className="inline h-3 w-3 text-primary" /> (Share) ثم اختر{' '}
                <strong className="text-foreground">Add to Home Screen</strong>.
              </p>
            ) : !installed ? (
              <p dir="rtl" className="rounded-lg border border-border bg-surface p-3 text-[11px] leading-relaxed text-muted-foreground">
                لو رسالة التثبيت التلقائية مش ظاهرة، اضغط على قائمة المتصفح (⋮) واختر{' '}
                <strong className="text-foreground">Install app</strong> أو{' '}
                <strong className="text-foreground">Add to Home Screen</strong> (تثبيت التطبيق).
              </p>
            ) : null}
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}
