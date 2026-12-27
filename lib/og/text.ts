// Text preparation for generated share images. Pure, so it is unit-tested.

/**
 * Keeps only characters the bundled fonts can draw, and tidies whitespace.
 *
 * Not cosmetic: when a glyph is missing, next/og fetches it from Google Fonts (and
 * emoji from a CDN), sending the text — visitors' names and greetings — to a third
 * party at render time. Dropping uncovered characters keeps rendering local.
 */
export function ogSafe(text: string, covered: ReadonlySet<string>): string {
  let out = '';
  for (const ch of text) {
    if (/\s/.test(ch)) out += ' ';
    else if (covered.has(ch)) out += ch;
  }
  return out.replace(/ {2,}/g, ' ').trim();
}

/** Font size that keeps a title on about two lines of a 1200 px wide card. */
export function titleSize(text: string, { max = 64, min = 40 } = {}): number {
  // CJK glyphs are roughly twice as wide as Latin ones.
  const units = Array.from(text).reduce((n, ch) => n + (/[　-鿿＀-￯]/.test(ch) ? 2 : 1), 0);
  if (units <= 24) return max;
  if (units >= 70) return min;
  return Math.round(max - ((units - 24) / (70 - 24)) * (max - min));
}
