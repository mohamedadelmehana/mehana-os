// Curated motivational messages + local/browser notification helpers for MEHANA OS

export interface MotivationalQuote {
  title: string;
  body: string;
}

export const MOTIVATIONAL_QUOTES: MotivationalQuote[] = [
  {
    title: 'خطوة واحدة النهارده تفرق',
    body: 'مش لازم تخلّص كل حاجة مرة واحدة. ركّز على أهم مهمة قدامك دلوقتي وابدأ فيها 15 دقيقة بس.',
  },
  {
    title: 'الاستمرارية أقوى من الكمال',
    body: 'يوم بسيط تلتزم فيه بعاداتك أحسن ألف مرة من يوم تستنى فيه الظروف المثالية.',
  },
  {
    title: 'إنت بتبني نسخة أقوى من نفسك',
    body: 'كل مهمة بتقفلها وكل ساعة بتتعلمها هي رصيد حقيقي في أهدافك للسنة الجديدة.',
  },
  {
    title: 'خلّي تركيزك في اللي تقدر تتحكم فيه',
    body: 'افتح قائمة مهامك، اختار أولويتين فقط، واديهم تركيز كامل من غير تشتيت.',
  },
  {
    title: 'النجاح عادة يومية',
    body: 'راجع عاداتك النهارده — حتى الإنجاز الصغير بيحافظ على الزخم ويمنع الانقطاع.',
  },
  {
    title: 'وقت قصير بتركيز عالي',
    body: '25 دقيقة شغل عميق من غير موبايل بتعادل ساعات من العمل المتقطع. ابدأ الآن!',
  },
  {
    title: 'متقارنش بدايتك بنهاية غيرك',
    body: 'مقارنتك الوحيدة هي نفسك إمبارح. تقدمك اليوم مهما كان بسيط، يستاهل تقديرك.',
  },
  {
    title: 'تعلّم حاجة واحدة جديدة النهارده',
    body: 'سطر واحد جديد في سجل التعلم كل يوم بيعمل فرق ضخم بعد شهور قليلة.',
  },
  {
    title: 'الطاقة بتيجي بعد البداية',
    body: 'متستناش الحماس عشان تبدأ — ابدأ أول خطوة صغيرة، والحماس هيجي لوحده.',
  },
  {
    title: 'يومك في إيدك',
    body: 'لسه فيه وقت تحوّل النهارده ليوم تفتخر بيه. افتح أهم هدف ليك وحرّكه خطوة لقدّام.',
  },
  {
    title: 'الانضباط بيصنع الحرية',
    body: 'التزامك بالخطة وقت الكسل هو اللي بيفرق بين الأمنيات والنتائج الحقيقية.',
  },
  {
    title: 'راجع أسبوعك وصحّح المسار',
    body: 'اسأل الـ AI Coach عن أولوياتك النهارده عشان تمشي بخطوات واضحة ومرتبة.',
  },
];

const ENABLED_KEY = 'mehana-motivation-enabled';
const LAST_SHOWN_KEY = 'mehana-motivation-last-date';

export function isMotivationEnabled(): boolean {
  try {
    const raw = localStorage.getItem(ENABLED_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function setMotivationEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(ENABLED_KEY, String(enabled));
  } catch {
    // Ignore storage errors
  }
}

export function pickRandomQuote(seedByDay = false): MotivationalQuote {
  if (seedByDay) {
    const dayIndex = Math.floor(Date.now() / 86_400_000) % MOTIVATIONAL_QUOTES.length;
    return MOTIVATIONAL_QUOTES[dayIndex]!;
  }
  const idx = Math.floor(Math.random() * MOTIVATIONAL_QUOTES.length);
  return MOTIVATIONAL_QUOTES[idx]!;
}

export function shouldShowDailyMotivation(): boolean {
  if (!isMotivationEnabled()) return false;
  try {
    const today = new Date().toISOString().slice(0, 10);
    return localStorage.getItem(LAST_SHOWN_KEY) !== today;
  } catch {
    return false;
  }
}

export function markDailyMotivationShown(): void {
  try {
    const today = new Date().toISOString().slice(0, 10);
    localStorage.setItem(LAST_SHOWN_KEY, today);
  } catch {
    // Ignore storage errors
  }
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function sendBrowserNotification(quote: MotivationalQuote): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const options: NotificationOptions = {
    body: quote.body,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: 'mehana-motivation',
    dir: 'rtl',
    lang: 'ar',
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(quote.title, options);
        return true;
      }
    }
    new Notification(quote.title, options);
    return true;
  } catch {
    return false;
  }
}
