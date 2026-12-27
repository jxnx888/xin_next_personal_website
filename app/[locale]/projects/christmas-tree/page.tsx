import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import ChristmasTreeLoader from './ChristmasTreeLoader';
import type { Locale } from '@/i18n/config';
import { CHRISTMAS_TREE_PATH } from '@/lib/seasonal/christmas';
import { ogCardUrl, pageMetadata } from '@/lib/seo/pageMetadata';
import { greetingCardPath, greetingFromQuery, greetingQuery, hasGreeting } from './engine/share';

// The share tags follow the greeting in the link (?to=&msg=&from=): pasted into
// Teams, Slack or LinkedIn, a tree made for Mia previews as "Merry Christmas, Mia!"
// with her greeting on the card. Link unfurlers don't run JavaScript, so this has to
// be server-rendered — reading searchParams makes this page dynamic. The tree itself
// still reads the greeting on the client (ChristmasTreeClient).
export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const { locale } = await params;
  const greeting = greetingFromQuery(await searchParams);
  const t = await getTranslations({ locale });
  const pageTitle = `${t('christmasTree.metaTitle')} | ${t('MY_NAME')}`;
  const base = {
    locale,
    path: CHRISTMAS_TREE_PATH,
    siteName: t('MY_NAME'),
    description: t('christmasTree.metaDescription'),
  };

  if (!hasGreeting(greeting)) {
    return pageMetadata({ ...base, title: pageTitle, image: { url: ogCardUrl(locale, 'christmas-tree'), alt: pageTitle } });
  }

  const shareTitle = greeting.to
    ? t('christmasTree.og.titleTo', { name: greeting.to })
    : greeting.from
      ? t('christmasTree.og.titleFrom', { name: greeting.from })
      : t('christmasTree.og.titleGift');
  const shareDescription = greeting.from && greeting.to
    ? `${greeting.msg || t('christmasTree.defaultMessage')} ${t('christmasTree.from', { name: greeting.from })}`
    : greeting.msg || t('christmasTree.defaultMessage');
  // Canonical stays the plain page (no duplicate pages in search); the card points
  // at the greeting link itself.
  const shareUrl = `/${locale}${CHRISTMAS_TREE_PATH}?${greetingQuery(greeting)}`;

  return pageMetadata({
    ...base,
    title: `${shareTitle} | ${t('MY_NAME')}`,
    shareTitle,
    shareDescription,
    shareUrl,
    image: { url: greetingCardPath(locale, greeting), alt: shareTitle },
  });
}

export default async function ChristmasTreePage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ChristmasTreeLoader />;
}
