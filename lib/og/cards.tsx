import { ImageResponse } from 'next/og';
import { ogCharset, ogFonts } from './fonts';
import { ogSafe, titleSize } from './text';

// Share cards (Open Graph / Twitter images), 1200 × 630, rendered by next/og.
// Colours are hex here because Satori draws server-side and has no CSS variables;
// they mirror the site's tokens (app/globals.css) and the Christmas page's accents.

export const OG_SIZE = { width: 1200, height: 630 } as const;

const SITE = {
  bg: '#080c18',
  accent: '#00d4ff',
  accentSoft: 'rgba(0,212,255,0.1)',
  accentBorder: 'rgba(0,212,255,0.3)',
  text: '#e2e8f0',
  muted: '#94a3b8',
  dim: '#4a5568',
};

const XMAS = {
  bg: 'linear-gradient(135deg, #0b1424 0%, #12233d 55%, #0b1424 100%)',
  gold: '#ffd166',
  text: '#f1f5f9',
  muted: '#cbd5e1',
  dim: '#94a3b8',
};

const DOMAIN = 'ning-xin.com';

async function render(node: React.ReactElement): Promise<ImageResponse> {
  return new ImageResponse(node, {
    ...OG_SIZE,
    fonts: await ogFonts(),
    // Long-lived: a card's content is fixed by its URL.
    headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=31536000, stale-while-revalidate=86400' },
  });
}

export type SiteCard = {
  eyebrow: string;
  title: string;
  subtitle?: string;
  tags?: string[];
  footer?: string;
};

/** The standard card for site pages and blog posts. */
export async function siteCard(card: SiteCard): Promise<ImageResponse> {
  const covered = await ogCharset();
  const safe = (s: string) => ogSafe(s, covered);
  const title = safe(card.title);
  const subtitle = card.subtitle ? safe(card.subtitle) : '';
  const tags = (card.tags ?? []).map(safe).filter(Boolean).slice(0, 3);
  const footer = card.footer ? safe(card.footer) : '';

  return render(
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', position: 'relative', background: SITE.bg, padding: '64px 72px', fontFamily: 'Noto Sans SC' }}>
      {/* Decoration: a fading dot grid and a cyan glow, echoing the home page's grid wave. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- Satori image, not a page <img> */}
      <img src={dotGridSvgDataUri()} width={620} height={630} alt="" style={{ position: 'absolute', right: 0, top: 0 }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 44 }}>
        <div style={{ width: 48, height: 4, background: SITE.accent, borderRadius: 2 }} />
        <span style={{ color: SITE.accent, fontSize: 20, letterSpacing: '0.08em' }}>{DOMAIN}</span>
        <span style={{ color: SITE.dim, fontSize: 20 }}>·</span>
        <span style={{ color: SITE.muted, fontSize: 20 }}>{safe(card.eyebrow)}</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
        <div style={{ display: 'block', fontSize: titleSize(title), fontWeight: 700, color: SITE.text, lineHeight: 1.25, lineClamp: 2 }}>
          {title}
        </div>
        {subtitle && (
          <div style={{ display: 'block', marginTop: 24, fontSize: 28, color: SITE.muted, lineHeight: 1.5, lineClamp: 3 }}>
            {subtitle}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: 10 }}>
          {tags.map(tag => (
            <div key={tag} style={{ display: 'flex', padding: '5px 16px', background: SITE.accentSoft, border: `1px solid ${SITE.accentBorder}`, borderRadius: 20, color: SITE.accent, fontSize: 18 }}>
              {tag}
            </div>
          ))}
        </div>
        {footer && <span style={{ color: SITE.dim, fontSize: 20 }}>{footer}</span>}
      </div>
    </div>,
  );
}

export type ChristmasCard = {
  /** "To Mia" line, already formatted; empty for the generic card. */
  to: string;
  title: string;
  message: string;
  /** "— Xin" line, already formatted; may be empty. */
  from: string;
  cta: string;
};

/** The Christmas-tree card: greeting on the left, a dotted tree on the right. */
export async function christmasCard(card: ChristmasCard): Promise<ImageResponse> {
  const covered = await ogCharset();
  const safe = (s: string) => ogSafe(s, covered);
  const to = safe(card.to), message = safe(card.message), from = safe(card.from);

  return render(
    <div style={{ display: 'flex', width: '100%', height: '100%', background: XMAS.bg, fontFamily: 'Noto Sans SC' }}>
      <div style={{ display: 'flex', flexDirection: 'column', width: 720, padding: '64px 0 56px 72px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 40 }}>
          <div style={{ width: 40, height: 4, background: XMAS.gold, borderRadius: 2 }} />
          <span style={{ color: XMAS.gold, fontSize: 20, letterSpacing: '0.08em' }}>{DOMAIN}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center' }}>
          {to && <div style={{ display: 'flex', color: XMAS.gold, fontSize: 34, marginBottom: 14 }}>{to}</div>}
          <div style={{ display: 'flex', color: XMAS.text, fontSize: 76, fontWeight: 700, lineHeight: 1.15 }}>{safe(card.title)}</div>
          <div style={{ display: 'block', marginTop: 22, color: XMAS.muted, fontSize: message.length > 60 ? 28 : 32, lineHeight: 1.5, lineClamp: 3 }}>
            {message}
          </div>
          {from && <div style={{ display: 'flex', marginTop: 18, color: XMAS.dim, fontSize: 28 }}>{from}</div>}
        </div>
        <div style={{ display: 'flex', color: XMAS.gold, fontSize: 22 }}>{safe(card.cta)} ›</div>
      </div>
      <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Satori image, not a page <img> */}
        <img src={treeSvgDataUri()} width={400} height={500} alt="" />
      </div>
    </div>,
  );
}

/** A dotted Christmas tree with a star, as an SVG data URI (Satori draws <img> reliably). */
function treeSvgDataUri(): string {
  const greens = ['#2fb36a', '#1f8a4c', '#4ad08a'];
  const lights = ['#ffd166', '#ff5d73', '#7cc8ff', '#f7f7ff'];
  let dots = '';
  const rows = 11;
  for (let r = 0; r < rows; r++) {
    const n = r + 2;
    for (let i = 0; i < n; i++) {
      const x = 200 + (i - (n - 1) / 2) * 30 + (r % 2 ? 6 : -6);
      const y = 132 + r * 28;
      const light = (r * 7 + i * 3) % 5 === 0;
      const fill = light ? lights[(r + i) % lights.length] : greens[(r * 2 + i) % greens.length];
      dots += `<circle cx="${x.toFixed(1)}" cy="${y}" r="${light ? 9 : 10}" fill="${fill}"${light ? ' opacity="0.95"' : ''}/>`;
    }
  }
  const star = 'M200 26l14 30 33 5-24 23 6 33-29-16-29 16 6-33-24-23 33-5z';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500">
    <ellipse cx="200" cy="462" rx="170" ry="18" fill="#ffd166" opacity="0.18"/>
    <path d="${star}" fill="#ffd166"/>
    ${dots}
    <rect x="184" y="426" width="32" height="30" rx="4" fill="#8a5a2b"/>
  </svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

/** Faint dots fading in towards the bottom-right, plus a soft cyan glow there. */
function dotGridSvgDataUri(): string {
  let dots = '';
  for (let y = 0; y < 21; y++) {
    for (let x = 0; x < 21; x++) {
      const fade = Math.max(0, (x / 20) * 0.6 + (y / 20) * 0.6 - 0.35);
      if (fade <= 0) continue;
      dots += `<circle cx="${x * 30 + 12}" cy="${y * 30 + 12}" r="2" fill="#00d4ff" opacity="${(fade * 0.45).toFixed(3)}"/>`;
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 630">
    <defs><radialGradient id="g" cx="85%" cy="95%" r="60%">
      <stop offset="0" stop-color="#00d4ff" stop-opacity="0.22"/>
      <stop offset="1" stop-color="#00d4ff" stop-opacity="0"/>
    </radialGradient></defs>
    <rect width="620" height="630" fill="url(#g)"/>
    ${dots}
  </svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}
