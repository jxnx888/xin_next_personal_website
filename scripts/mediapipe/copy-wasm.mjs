// Copies MediaPipe's vision wasm runtime from node_modules into public/mediapipe/wasm,
// so the Christmas tree's gesture controls load it from this site (the CSP allows
// only same-origin scripts). Runs before `npm run dev` and `npm run build`; the
// copy is git-ignored, so it always matches the installed @mediapipe/tasks-vision.
//
// The classic (non-module) loaders are what FilesetResolver.forVisionTasks(basePath)
// asks for: the SIMD build, or the no-SIMD one on browsers without wasm SIMD.
//
// Pinned to 0.10.x on purpose: 1.x adds a usage logger that posts to
// odml.pa.googleapis.com with no way to turn it off (see docs/PITFALLS.md).
import { copyFileSync, mkdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(root, 'package.json'));
const FILES = [
  'vision_wasm_internal.js', 'vision_wasm_internal.wasm',
  'vision_wasm_nosimd_internal.js', 'vision_wasm_nosimd_internal.wasm',
];

const outDir = join(root, 'public', 'mediapipe', 'wasm');
mkdirSync(outDir, { recursive: true });

for (const file of FILES) {
  const from = require.resolve(`@mediapipe/tasks-vision/${file}`);
  const to = join(outDir, file);
  let same = false;
  try {
    const a = statSync(from), b = statSync(to);
    same = a.size === b.size && a.mtimeMs <= b.mtimeMs;
  } catch { /* not copied yet */ }
  if (!same) copyFileSync(from, to);
}
console.log(`[mediapipe] wasm runtime ready in public/mediapipe/wasm`);
