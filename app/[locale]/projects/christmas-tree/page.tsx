import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import ChristmasTreeLoader from './ChristmasTreeLoader';
import type { Locale } from '@/i18n/config';
import { CHRISTMAS_TREE_PATH } from '@/lib/seasonal/christmas';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale });
  const title = `${t('christmasTree.metaTitle')} | ${t('MY_NAME')}`;
  const description = t('christmasTree.metaDescription');
  return {
    title,
    description,
    alternates: {
      canonical: `/${locale}${CHRISTMAS_TREE_PATH}`,
      languages: {
        'x-default': `/en${CHRISTMAS_TREE_PATH}`,
        en: `/en${CHRISTMAS_TREE_PATH}`,
        zh: `/zh${CHRISTMAS_TREE_PATH}`,
      },
    },
    openGraph: { url: `/${locale}${CHRISTMAS_TREE_PATH}`, title, description },
  };
}

export default async function ChristmasTreePage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  // The greeting in ?to=&msg=&from= is read on the client, so this page stays static.
  return <ChristmasTreeLoader />;
}
