import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { defaultLocale, locales } from '@/i18n/config';
import { getServerBlogBySlug } from '@/lib/utils/serverData';
import { OG_SIZE, siteCard } from '@/lib/og/cards';

export const runtime = 'nodejs';
export const revalidate = 2592000;
export const size = OG_SIZE;
export const contentType = 'image/png';

// Per-post share card. Uses the shared card (lib/og/cards), which bundles the CJK
// font: without it, Chinese titles rendered as empty boxes.
export default async function OGImage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: requested, id } = await params;
  const locale = hasLocale(locales, requested) ? requested : defaultLocale;
  const [blog, t] = await Promise.all([
    getServerBlogBySlug(id, locale).catch(() => null),
    getTranslations({ locale }),
  ]);
  return siteCard({
    eyebrow: t('BLOG'),
    title: blog?.title ?? t('BLOG'),
    tags: blog?.type ?? [],
    footer: blog?.time ?? '',
  });
}
