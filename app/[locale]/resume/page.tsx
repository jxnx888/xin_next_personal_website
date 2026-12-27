import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import ResumeClient from './ResumeClient';
import type { Locale } from '@/i18n/config';
import { ogCardUrl, pageMetadata } from '@/lib/seo/pageMetadata';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale });
  const title = `${t('RESUME')} | ${t('MY_NAME')}`;
  return pageMetadata({
    locale,
    path: '/resume',
    title,
    description: t('RESUME_META_DESCRIPTION'),
    siteName: t('MY_NAME'),
    image: { url: ogCardUrl(locale, 'resume'), alt: title },
  });
}

export default async function ResumePage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ResumeClient />;
}
