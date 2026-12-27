import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import ContactClient from './ContactClient';
import type { Locale } from '@/i18n/config';
import { ogCardUrl, pageMetadata } from '@/lib/seo/pageMetadata';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale });
  const title = `${t('CONTACT')} | ${t('MY_NAME')}`;
  return pageMetadata({
    locale,
    path: '/contact',
    title,
    description: t('CONTACT_META_DESCRIPTION'),
    siteName: t('MY_NAME'),
    image: { url: ogCardUrl(locale, 'contact'), alt: title },
  });
}

export default async function ContactPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ContactClient />;
}
