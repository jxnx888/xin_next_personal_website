import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { defaultLocale, locales } from '@/i18n/config';
import { christmasCard } from '@/lib/og/cards';
import { hasGreeting, parseGreeting } from '@/app/[locale]/projects/christmas-tree/engine/share';

// The personalised share card for a Christmas-tree link:
//   /api/og/christmas-tree?locale=zh&to=…&msg=…&from=…
// Rendered per request (the text comes from the link) and cached hard by the CDN,
// since the same URL always gives the same image. Greeting values go through the
// same cleaning and length caps as the page itself, then ogSafe() in the card.
export async function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  const requested = query.get('locale');
  const locale = hasLocale(locales, requested) ? requested : defaultLocale;
  const greeting = parseGreeting(query.toString());
  const t = await getTranslations({ locale, namespace: 'christmasTree' });

  return christmasCard({
    to: greeting.to ? t('to', { name: greeting.to }) : '',
    title: t('defaultTitle'),
    message: greeting.msg || t('defaultMessage'),
    from: greeting.from ? t('from', { name: greeting.from }) : '',
    cta: hasGreeting(greeting) ? t('og.ctaOpen') : t('og.ctaMake'),
  });
}
