// The greeting a tree can carry in its URL: ?to=…&msg=…&from=…
//
// Values come from whoever made the link, so they are cleaned and length-capped on
// the way in and only ever rendered as text (React escapes them).

export type Greeting = { to: string; msg: string; from: string };

export const GREETING_LIMITS = { to: 24, msg: 120, from: 24 } as const;
export const EMPTY_GREETING: Greeting = { to: '', msg: '', from: '' };

// Control characters (incl. newlines and bidi overrides) have no place in a one-line greeting.
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g;

export function cleanField(value: string | null | undefined, max: number): string {
  if (!value) return '';
  const flat = value.replace(CONTROL, ' ').replace(/\s+/g, ' ').trim();
  // Cap by code point, so an emoji is never cut in half.
  return Array.from(flat).slice(0, max).join('');
}

export function parseGreeting(search: string): Greeting {
  const q = new URLSearchParams(search);
  return {
    to: cleanField(q.get('to'), GREETING_LIMITS.to),
    msg: cleanField(q.get('msg'), GREETING_LIMITS.msg),
    from: cleanField(q.get('from'), GREETING_LIMITS.from),
  };
}

export function hasGreeting(g: Greeting): boolean {
  return Boolean(g.to || g.msg || g.from);
}

/** The query string for a greeting (no leading '?'). Empty fields are left out. */
export function greetingQuery(g: Greeting): string {
  const q = new URLSearchParams();
  (Object.keys(GREETING_LIMITS) as (keyof Greeting)[]).forEach(k => {
    const v = cleanField(g[k], GREETING_LIMITS[k]);
    if (v) q.set(k, v);
  });
  return q.toString();
}

/** The shareable URL for a greeting. Empty fields are left out. */
export function greetingUrl(baseUrl: string, g: Greeting): string {
  const url = new URL(baseUrl);
  url.search = greetingQuery(g);
  return url.toString();
}

/**
 * The same greeting from a page's `searchParams` (server side), where a key can
 * repeat (?to=a&to=b) — the first value wins, as with URLSearchParams.get().
 */
export function greetingFromQuery(query: Record<string, string | string[] | undefined>): Greeting {
  const q = new URLSearchParams();
  for (const key of Object.keys(GREETING_LIMITS)) {
    const v = query[key];
    const first = Array.isArray(v) ? v[0] : v;
    if (first) q.set(key, first);
  }
  return parseGreeting(q.toString());
}

/** The share-card image for a greeting, relative to the site root. */
export function greetingCardPath(locale: string, g: Greeting): string {
  const rest = greetingQuery(g);
  return `/api/og/christmas-tree?locale=${encodeURIComponent(locale)}${rest ? `&${rest}` : ''}`;
}
