import { describe, expect, it } from 'vitest';
import { OG_IMAGE_SIZE, ogCardUrl, pageMetadata } from './pageMetadata';

const base = {
  locale: 'zh' as const,
  path: '/projects',
  title: '项目 | 宁鑫',
  description: '描述',
  siteName: '宁鑫',
  image: { url: ogCardUrl('zh', 'projects'), alt: '项目 | 宁鑫' },
};

describe('pageMetadata', () => {
  it('always ships an image on both Open Graph and Twitter (shallow merge would otherwise drop it)', () => {
    const m = pageMetadata(base);
    const og = m.openGraph as { images: { url: string; width: number; height: number }[] };
    expect(og.images[0]).toMatchObject({ url: '/api/og/zh/projects', ...OG_IMAGE_SIZE });
    expect((m.twitter as { images: { url: string }[] }).images[0].url).toBe('/api/og/zh/projects');
  });

  it('keeps Twitter title/description in step with the page (not the site default)', () => {
    const m = pageMetadata(base);
    expect((m.twitter as { title: string }).title).toBe('项目 | 宁鑫');
    expect((m.openGraph as { title: string }).title).toBe('项目 | 宁鑫');
  });

  it('builds canonical + hreflang from the path, home included', () => {
    expect(pageMetadata(base).alternates).toEqual({
      canonical: '/zh/projects',
      languages: { 'x-default': '/en/projects', en: '/en/projects', zh: '/zh/projects' },
    });
    expect(pageMetadata({ ...base, path: '' }).alternates?.canonical).toBe('/zh');
  });

  it('lets a share card differ from the canonical page (personalised links)', () => {
    const m = pageMetadata({ ...base, shareTitle: '小美，圣诞快乐！', shareUrl: '/zh/x?to=a' });
    expect(m.title).toBe('项目 | 宁鑫');
    expect((m.openGraph as { title: string; url: string }).title).toBe('小美，圣诞快乐！');
    expect((m.openGraph as { url: string }).url).toBe('/zh/x?to=a');
    expect(m.alternates?.canonical).toBe('/zh/projects');
  });

  it('adds article fields only for articles', () => {
    const article = pageMetadata({ ...base, type: 'article', publishedTime: '2026-01-01', authors: ['宁鑫'] });
    expect(article.openGraph).toMatchObject({ type: 'article', publishedTime: '2026-01-01', authors: ['宁鑫'] });
    expect(pageMetadata(base).openGraph).not.toHaveProperty('publishedTime');
  });
});
