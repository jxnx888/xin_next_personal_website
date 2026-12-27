import type { Metadata } from 'next';
import type { Locale } from '@/i18n/config';

// One place that builds a page's title / description / canonical / hreflang and its
// share tags (Open Graph + Twitter), so they can't drift apart.
//
// Why a helper: Next merges metadata *shallowly* — a page that sets `openGraph`
// replaces the layout's whole `openGraph`, image included, and a page that doesn't
// set `twitter` inherits the site-wide title. Every page had one or both problems.

/** Card keys served by app/api/og/[locale]/[page] (static, built at deploy). */
export const OG_PAGES = [
  'home', 'projects', 'roblox', 'magic-box', 'decal-splatter', 'christmas-tree', 'blog', 'resume', 'contact',
] as const;
export type OgPage = (typeof OG_PAGES)[number];

export const OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;

export function ogCardUrl(locale: Locale, page: OgPage): string {
  return `/api/og/${locale}/${page}`;
}

export type PageMetadataInput = {
  locale: Locale;
  /** Route without the locale prefix, e.g. '/projects'; '' for home. */
  path: string;
  /** Document title (browser tab). */
  title: string;
  description: string;
  siteName: string;
  image: { url: string; alt: string };
  /** Title for share cards, when it should differ from the document title. */
  shareTitle?: string;
  shareDescription?: string;
  /** URL the share card points at, when it isn't the canonical (e.g. carries a greeting). */
  shareUrl?: string;
  type?: 'website' | 'article';
  publishedTime?: string;
  authors?: string[];
};

export function pageMetadata(p: PageMetadataInput): Metadata {
  const canonical = `/${p.locale}${p.path}`;
  const shareTitle = p.shareTitle ?? p.title;
  const shareDescription = p.shareDescription ?? p.description;
  const image = { url: p.image.url, alt: p.image.alt, ...OG_IMAGE_SIZE };
  return {
    title: p.title,
    description: p.description,
    alternates: {
      canonical,
      languages: { 'x-default': `/en${p.path}`, en: `/en${p.path}`, zh: `/zh${p.path}` },
    },
    openGraph: {
      type: p.type ?? 'website',
      url: p.shareUrl ?? canonical,
      siteName: p.siteName,
      locale: p.locale === 'zh' ? 'zh_CN' : 'en_US',
      title: shareTitle,
      description: shareDescription,
      images: [image],
      ...(p.type === 'article' ? { publishedTime: p.publishedTime, authors: p.authors } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: shareTitle,
      description: shareDescription,
      images: [{ url: image.url, alt: image.alt }],
    },
  };
}
