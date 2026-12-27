import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { Metadata } from 'next';
import { getServerProjectsData, getServerRobloxGames } from '@/lib/utils/serverData';
import ProjectsPageClient from './ProjectsPageClient';
import type { Locale } from '@/i18n/config';
import { ogCardUrl, pageMetadata } from '@/lib/seo/pageMetadata';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale });
  const title = `${t('projects.title')} | ${t('MY_NAME')}`;
  return pageMetadata({
    locale,
    path: '/projects',
    title,
    description: t('projects.topInfo'),
    siteName: t('MY_NAME'),
    image: { url: ogCardUrl(locale, 'projects'), alt: title },
  });
}

export default async function ProjectsPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const projectsData = getServerProjectsData(locale);
  const robloxGames = getServerRobloxGames(locale);

  // The Roblox section sits above the careers, so it leads the scroll menu too
  const menuItems: Record<string, string> = robloxGames ? { Roblox: 'Roblox' } : {};
  Object.entries(projectsData).forEach(([key, career]) => {
    menuItems[key] = career.companySC;
  });

  return <ProjectsPageClient projectsData={projectsData} menuItems={menuItems} robloxGames={robloxGames} />;
}
