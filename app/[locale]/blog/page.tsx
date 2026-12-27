import { Suspense } from 'react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { Metadata } from 'next';
import { getServerBlogSummaries } from '@/lib/utils/serverData';

export const revalidate = 2592000; // 30 days — manually trigger /api/revalidate when content changes
import { getTagCounts } from '@/lib/utils/blogUtils';
import BlogPageClient from './BlogPageClient';
import type { Locale } from '@/i18n/config';
import { ogCardUrl, pageMetadata } from '@/lib/seo/pageMetadata';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale });
  const title = `${t('BLOG')} | ${t('MY_NAME')}`;
  return pageMetadata({
    locale,
    path: '/blog',
    title,
    description: t('BLOG_META_DESCRIPTION'),
    siteName: t('MY_NAME'),
    image: { url: ogCardUrl(locale, 'blog'), alt: title },
  });
}

export default async function BlogPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const allBlogs = await getServerBlogSummaries(locale);
  const tagCounts = getTagCounts(allBlogs);

  return (
    // BlogPageClient reads useSearchParams() for the tag/search filters. Next 16
    // requires that to sit behind a Suspense boundary, otherwise prerendering
    // this route fails instead of silently bailing out to client rendering.
    <Suspense fallback={null}>
      <BlogPageClient
        blogs={allBlogs}
        tagCounts={tagCounts}
        totalCount={allBlogs.length}
      />
    </Suspense>
  );
}
