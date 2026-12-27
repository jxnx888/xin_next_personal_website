import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

// Server only (node:fs). Noto Sans SC, subset to GB2312 + Latin by scripts/og-fonts/subset.py. Read from
// disk (not bundled): next.config.ts lists lib/og/fonts in outputFileTracingIncludes
// for the image routes, so the files ship with those functions.
const DIR = join(process.cwd(), 'lib/og/fonts');

export type OgFont = { name: string; data: Buffer; weight: 400 | 700; style: 'normal' };

let fonts: Promise<OgFont[]> | null = null;
let charset: Promise<ReadonlySet<string>> | null = null;

/** Loaded once per server instance. */
export function ogFonts(): Promise<OgFont[]> {
  fonts ??= Promise.all([
    readFile(join(DIR, 'NotoSansSC-Regular.subset.otf')),
    readFile(join(DIR, 'NotoSansSC-Bold.subset.otf')),
  ]).then(([regular, bold]) => [
    { name: 'Noto Sans SC', data: regular, weight: 400, style: 'normal' },
    { name: 'Noto Sans SC', data: bold, weight: 700, style: 'normal' },
  ]);
  return fonts;
}

/** Every character both font weights can draw (see ogSafe). */
export function ogCharset(): Promise<ReadonlySet<string>> {
  charset ??= readFile(join(DIR, 'charset.txt'), 'utf8').then(s => new Set(Array.from(s)));
  return charset;
}
