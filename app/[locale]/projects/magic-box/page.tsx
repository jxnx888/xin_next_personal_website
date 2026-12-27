import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import MagicBoxLoader from './MagicBoxLoader';
import type { Locale } from '@/i18n/config';
import { ogCardUrl, pageMetadata } from '@/lib/seo/pageMetadata';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale });
  const title = `${t('magicBox.metaTitle')} | ${t('MY_NAME')}`;
  return pageMetadata({
    locale,
    path: '/projects/magic-box',
    title,
    description: t('magicBox.metaDescription'),
    siteName: t('MY_NAME'),
    image: { url: ogCardUrl(locale, 'magic-box'), alt: title },
  });
}

export default async function MagicBoxPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <MagicBoxLoader />;
}
