'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CHRISTMAS_TREE_PATH, christmasSeasonYear, dismissKey } from '@/lib/seasonal/christmas';
import { useChristmasSeason } from './useChristmasSeason';
import s from './ChristmasPromo.module.css';

// "Dismissed this season" lives in localStorage, keyed by season year, so closing
// the card hides it until next December. A tiny store lets the close button
// re-render every subscriber without a React state copy.
const listeners = new Set<() => void>();
let hiddenThisView = false;
const currentKey = () => dismissKey(christmasSeasonYear(new Date()));

function isDismissed(): boolean {
  try { return localStorage.getItem(currentKey()) === '1'; } catch { return false; }
}

function dismiss() {
  try { localStorage.setItem(currentKey(), '1'); } catch { /* still hide for this page view */ }
  hiddenThisView = true;
  listeners.forEach(l => l());
}

const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
const snapshot = () => hiddenThisView || isDismissed();

/** Small festive card in the corner of the home page during the Christmas season. */
export default function ChristmasPromo() {
  const inSeason = useChristmasSeason();
  // Server and hydration: treated as dismissed, so static HTML never contains the card.
  const dismissed = useSyncExternalStore(subscribe, snapshot, () => true);
  const t = useTranslations('christmasTree.promo');
  const locale = useLocale();

  if (!inSeason || dismissed) return null;

  return (
    <aside className={s.card} aria-label={t('label')}>
      <MiniTree />
      <div className={s.body}>
        <div className={s.label}>{t('label')}</div>
        <div className={s.title}>{t('title')}</div>
        <p className={s.text}>{t('body')}</p>
        <Link href={`/${locale}${CHRISTMAS_TREE_PATH}`} className={s.cta} onClick={dismiss}>
          {t('cta')} ›
        </Link>
      </div>
      <button className={s.close} aria-label={t('close')} onClick={dismiss}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
          <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </aside>
  );
}

/** A dotted tree in pure SVG + CSS — the home page never loads Three.js for this. */
function MiniTree() {
  const dots: { x: number; y: number; kind: 'leaf' | 'light' }[] = [];
  const rows = 7;
  for (let r = 0; r < rows; r++) {
    const n = r + 1;
    for (let i = 0; i < n; i++) {
      const x = 32 + (i - (n - 1) / 2) * 7.2;
      const y = 14 + r * 7;
      dots.push({ x, y, kind: (r * 3 + i) % 4 === 1 ? 'light' : 'leaf' });
    }
  }
  return (
    <svg className={s.tree} viewBox="0 0 64 72" aria-hidden>
      <path className={s.star} d="M32 2l2.4 4.9 5.4.8-3.9 3.8.9 5.4L32 14.4l-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z" />
      {dots.map((d, i) => (
        <circle
          key={i}
          cx={d.x}
          cy={d.y}
          r={d.kind === 'light' ? 2.1 : 2.4}
          className={d.kind === 'light' ? s.light : s.leaf}
          style={d.kind === 'light' ? { animationDelay: `${(i % 5) * 0.35}s` } : undefined}
        />
      ))}
      <rect className={s.trunk} x="29" y="64" width="6" height="6" rx="1" />
    </svg>
  );
}
