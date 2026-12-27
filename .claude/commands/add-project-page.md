# Add Interactive Project Page

Checklist for adding a new Three.js / interactive project page to this portfolio.

## Files to create

```
app/[locale]/projects/<slug>/page.tsx
app/[locale]/projects/<slug>/<Name>Loader.tsx
app/[locale]/projects/<slug>/<Name>Client.tsx
```

**page.tsx** — Server component shell, metadata via `pageMetadata()`:
```tsx
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import <Name>Loader from './<Name>Loader';
import type { Locale } from '@/i18n/config';
import { ogCardUrl, pageMetadata } from '@/lib/seo/pageMetadata';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale });
  const title = `${t('<camelSlug>.metaTitle')} | ${t('MY_NAME')}`;
  return pageMetadata({
    locale, path: '/projects/<slug>', title,
    description: t('<camelSlug>.metaDescription'),
    siteName: t('MY_NAME'),
    image: { url: ogCardUrl(locale, '<slug>'), alt: title },
  });
}

export default async function Page({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <<Name>Loader />;
}
```

**<Name>Loader.tsx** — Dynamic import with ssr:false:
```tsx
'use client';
import dynamic from 'next/dynamic';
const <Name>Client = dynamic(() => import('./<Name>Client'), { ssr: false });
export default function <Name>Loader() { return <<Name>Client />; }
```

**<Name>Client.tsx** — All Three.js logic, `'use client'`, `useEffect(setup, [])`.

## Files to update

- [ ] `public/mock/projects.json` — add project entry with `routeLink: "/projects/<slug>"`
- [ ] `public/mock/projectsCN.json` — add Chinese version
- [ ] `messages/en.json` — add namespace `"<camelSlug>": { ... }` for UI strings
- [ ] `messages/zh.json` — add same keys in Chinese
- [ ] `lib/types/projects.ts` — only if new fields needed on `Project` interface
- [ ] `lib/seo/pageMetadata.ts` — add `'<slug>'` to `OG_PAGES`
- [ ] `app/api/og/[locale]/[page]/route.tsx` — add a `case '<slug>'` returning its `siteCard`
- [ ] `app/sitemap.ts` — add the route if it should be indexed

## Checklist

- [ ] Loader uses `dynamic(..., { ssr: false })`
- [ ] Client component cleans up in `useEffect` return (animId, listeners, renderer, controls)
- [ ] Three.js vectors pre-allocated outside loops
- [ ] Full-screen layout: `position: fixed; inset: 0; z-index: 100` to cover nav
- [ ] Loading state via React state, not Three.js
- [ ] i18n strings added to both en.json and zh.json (incl. `metaTitle` / `metaDescription`)
- [ ] Share card checked: open `/api/og/en/<slug>` and `/api/og/zh/<slug>`
- [ ] Both mock JSON files updated (EN + CN)
- [ ] ProjectCard "Try It →" button links to the new route
