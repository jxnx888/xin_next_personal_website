// When the Christmas tree page is promoted on the site (home-page card + nav item).
//
// The check runs in the browser against the visitor's own local date: the home page
// is statically built, so a server-side check would freeze at deploy time, and the
// server's clock (UTC on Vercel) is a day off for some visitors anyway.

export const CHRISTMAS_TREE_PATH = '/projects/christmas-tree';

type MonthDay = { month: number; day: number }; // month 1–12

/** Inclusive, in the visitor's local time. Crosses the new year. */
export const CHRISTMAS_SEASON: { start: MonthDay; end: MonthDay } = {
  start: { month: 12, day: 18 },
  end: { month: 1, day: 2 },
};

/** `?xmas=1` forces the season on, `?xmas=0` off — for checking it outside December. */
export const PREVIEW_PARAM = 'xmas';

const ord = (month: number, day: number) => month * 100 + day;

export function isChristmasSeason(date: Date, season = CHRISTMAS_SEASON): boolean {
  const today = ord(date.getMonth() + 1, date.getDate());
  const start = ord(season.start.month, season.start.day);
  const end = ord(season.end.month, season.end.day);
  // A window like Dec 18 – Jan 2 wraps past the new year.
  return start <= end ? today >= start && today <= end : today >= start || today <= end;
}

/**
 * The year a season "belongs to": the December it starts in. 2 Jan 2027 is still
 * the 2026 season, so a card dismissed on 20 Dec 2026 stays dismissed until 2027's.
 */
export function christmasSeasonYear(date: Date, season = CHRISTMAS_SEASON): number {
  const wraps = ord(season.start.month, season.start.day) > ord(season.end.month, season.end.day);
  const inTail = wraps && ord(date.getMonth() + 1, date.getDate()) <= ord(season.end.month, season.end.day);
  return inTail ? date.getFullYear() - 1 : date.getFullYear();
}

export type PreviewOverride = 'on' | 'off' | null;

/** Reads `?xmas=` from a query string: '1' → on, '0' → off, anything else → no override. */
export function parsePreview(search: string): PreviewOverride {
  const v = new URLSearchParams(search).get(PREVIEW_PARAM);
  return v === '1' ? 'on' : v === '0' ? 'off' : null;
}

export function dismissKey(seasonYear: number): string {
  return `xmas_promo_dismissed_${seasonYear}`;
}
