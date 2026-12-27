import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import DecalSplatterLoader from './DecalSplatterLoader';
import type { Locale } from '@/i18n/config';
import { ogCardUrl, pageMetadata } from '@/lib/seo/pageMetadata';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale });
  const title = `${t('decalSplatter.metaTitle')} | ${t('MY_NAME')}`;
  return pageMetadata({
    locale,
    path: '/projects/decal_splatter',
    title,
    description: t('decalSplatter.metaDescription'),
    siteName: t('MY_NAME'),
    image: { url: ogCardUrl(locale, 'decal-splatter'), alt: title },
  });
}

export default async function DecalSplatterPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <DecalSplatterLoader />;
}
