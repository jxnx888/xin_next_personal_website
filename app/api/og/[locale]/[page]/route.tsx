import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { locales } from '@/i18n/config';
import { christmasCard, siteCard } from '@/lib/og/cards';
import { OG_PAGES, type OgPage } from '@/lib/seo/pageMetadata';

// Share-card images for the site's pages: /api/og/{locale}/{page}.
// Every combination is generated at build time; anything else is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return locales.flatMap(locale => OG_PAGES.map(page => ({ locale, page })));
}

export async function GET(_req: Request, { params }: { params: Promise<{ locale: string; page: string }> }) {
  const { locale, page } = await params;
  if (!hasLocale(locales, locale) || !(OG_PAGES as readonly string[]).includes(page)) notFound();
  const t = await getTranslations({ locale });
  const byline = `${t('MY_NAME')} · ${t('MY_TITLE')}`;

  switch (page as OgPage) {
    case 'home':
      return siteCard({ eyebrow: t('HOME'), title: t('MY_NAME'), subtitle: `${t('MY_TITLE')} — ${t('META_DESCRIPTION')}` });
    case 'projects':
      return siteCard({ eyebrow: t('PROJECTS'), title: t('projects.title'), subtitle: t('projects.topInfo'), footer: byline });
    case 'roblox':
      return siteCard({ eyebrow: t('GAMES'), title: t('robloxGames.title'), subtitle: t('robloxGames.metaDescription'), footer: byline });
    case 'magic-box':
      return siteCard({ eyebrow: t('PROJECTS'), title: t('magicBox.metaTitle'), subtitle: t('magicBox.metaDescription'), tags: ['Three.js'], footer: byline });
    case 'decal-splatter':
      return siteCard({ eyebrow: t('PROJECTS'), title: t('decalSplatter.metaTitle'), subtitle: t('decalSplatter.metaDescription'), tags: ['Three.js'], footer: byline });
    case 'christmas-tree':
      return christmasCard({
        to: '',
        title: t('christmasTree.defaultTitle'),
        message: t('christmasTree.metaDescription'),
        from: '',
        cta: t('christmasTree.og.ctaMake'),
      });
    case 'blog':
      return siteCard({ eyebrow: t('BLOG'), title: t('BLOG'), subtitle: t('BLOG_META_DESCRIPTION'), footer: byline });
    case 'resume':
      return siteCard({ eyebrow: t('RESUME'), title: t('RESUME'), subtitle: t('RESUME_META_DESCRIPTION'), footer: byline });
    case 'contact':
      return siteCard({ eyebrow: t('CONTACT'), title: t('GET_IN_TOUCH'), subtitle: t('CONTACT_META_DESCRIPTION'), footer: byline });
  }
}
