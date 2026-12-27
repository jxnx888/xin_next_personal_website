import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { Metadata } from 'next';
import { getServerRobloxGames } from '@/lib/utils/serverData';
import RobloxGamesClient from './RobloxGamesClient';
import type { Locale } from '@/i18n/config';
import { ogCardUrl, pageMetadata } from '@/lib/seo/pageMetadata';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale });
  const title = `${t('robloxGames.title')} | ${t('MY_NAME')}`;
  return pageMetadata({
    locale,
    path: '/projects/roblox',
    title,
    description: t('robloxGames.metaDescription'),
    siteName: t('MY_NAME'),
    image: { url: ogCardUrl(locale, 'roblox'), alt: title },
  });
}

export default async function RobloxGamesPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const data = getServerRobloxGames(locale);

  return <RobloxGamesClient data={data} />;
}
