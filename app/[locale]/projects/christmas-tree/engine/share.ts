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

/** The shareable URL for a greeting. Empty fields are left out. */
export function greetingUrl(baseUrl: string, g: Greeting): string {
  const url = new URL(baseUrl);
  url.search = '';
  (Object.keys(GREETING_LIMITS) as (keyof Greeting)[]).forEach(k => {
    const v = cleanField(g[k], GREETING_LIMITS[k]);
    if (v) url.searchParams.set(k, v);
  });
  return url.toString();
}
