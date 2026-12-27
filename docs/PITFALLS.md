# Known Pitfalls

Bugs that have already happened once. Each entry says what breaks and what to do instead.

---

## Three.js Decal orientation on non-front faces

`_tempObj.lookAt()` extracts Euler Z ≠ 0 for back/side faces (e.g., `π` for back face).
**Never do** `orientation.z = userRot` — it overwrites the base Euler-Z and flips the sticker.
**Always do** `orientation.z += userRot` (add, not replace). Store `baseZ` separately in `decalsPR`.

## Magic Box: async restore vs. autosave

STL models are restored from `localStorage` asynchronously. Saving writes whatever is in
the scene, so a save that ran before the STLs arrived (placing a shape right after the page
opened) used to erase them from storage for good. Items still loading live in
`MagicBoxEngine.pendingRestore` and are appended on every save — keep that if you touch
persistence.

Same family: STL picks are async. The load callback only applies if `this.armed` is still
the same object it was started for; anything else (a newer pick, text, Clear, unmount)
means it must do nothing — otherwise a late response arms or places the wrong model.

## Magic Box: a click after a drag is not a click

The browser fires `click` after an orbit drag that started and ended on the canvas. The
old code treated it as a real click, so releasing an orbit over empty ground deselected
the object — or placed the armed shape. `MagicBoxEngine.click` ignores it when the pointer
moved more than `CLICK_SLOP` px since `pointerDown`, and when the press began on the gizmo
(`tc.dragging`, already set because TransformControls sees pointerdown before React).

## Magic Box dialogs: no `autoFocus` on inputs

`Modal` records the element that had focus when it opened and gives focus back on close.
React applies `autoFocus` during commit — before the effect runs — so with `autoFocus` the
"previous" element was the dialog's own input, and closing dropped focus on `<body>`. The
effect focuses the first input itself instead.

## Magic Box CSS: reset rules must not out-rank classes

`.root button { font: inherit }` (specificity 0,1,1) silently beat `.sectionHeader`
(0,1,0) and blew every button's font-size up to the page default. Resets in
`MagicBox.module.css` go through `:where(.root)` so they have zero specificity.

## Photo ornaments: neither sprites nor flat discs

On the Christmas tree, a camera-facing `Sprite` bauble kept facing the viewer when the
tree turned (it looked pasted on), and a flat disc facing outward turned into a thin
sliver at the sides. What reads as an ornament from every angle is a ball: the photo is
projected onto its outward hemisphere in `BAUBLE_FRAG`, and the ball is posed along the
cone's slope (`surfacePose`), hook towards the tip. Check orientation with an
asymmetric test image ("UP" + arrow), and check side-on views, not just the front.

## Page `openGraph` silently dropped the share image

Next merges metadata shallowly: a page returning `openGraph: { url }` replaced the
layout's whole `openGraph`, image included, so most pages shared with no picture; and
no page set `twitter`, so all of them carried the site-wide `twitter:title`. Use
`pageMetadata()`, which always sets both.

## next/og fetches missing glyphs from Google Fonts

For any character not in the supplied fonts, next/og requests it from
`fonts.googleapis.com/css2?text=…` (and emoji from jsDelivr) at render time — the
Christmas card would have sent visitors' names to Google. Card text goes through
`ogSafe()` against `lib/og/fonts/charset.txt` first; keep it that way, and regenerate
`charset.txt` with the fonts (`scripts/og-fonts/subset.py` does both).

## MediaPipe 1.x phones home — stay on 0.10.x

`@mediapipe/tasks-vision` 1.x creates a usage logger for every task that POSTs to
`odml.pa.googleapis.com/v1/log` every minute and on close; there is no option to turn
it off. The CSP blocks it (as console errors), but the tree's privacy note says nothing
leaves the device, so the package is pinned to **0.10.35**, which has no logger. Before
upgrading, grep the new `vision_bundle.mjs` for `googleapis`. (1.x also drops the
no-SIMD wasm, so `scripts/mediapipe/copy-wasm.mjs` would need its file list changed.)

## Hand poses from image landmarks misread open hands

MediaPipe's image landmarks are normalised separately to width and height, and a finger
pointing at the camera is foreshortened, so ratios measured on them made relaxed open
hands look half-closed. Poses are read from `worldLandmarks` (metres, 3D);
image landmarks are only used for *where* the hand is. The thresholds were tuned on
MediaPipe's own sample photo, kept as `engine/openHands.fixture.json`.

## WebAssembly needs `'wasm-unsafe-eval'` in the CSP

Without it, compiling MediaPipe's wasm fails under the site's CSP even though the file is
same-origin. `'wasm-unsafe-eval'` allows only WebAssembly compilation, not JS `eval` —
don't swap it for `'unsafe-eval'`.

## Share images declared a size they weren't

`banner1/2/3.png` are 1920×561 but metadata declared them 1200×630, so platforms
cropped them unpredictably. Generated cards are exactly `OG_IMAGE_SIZE`; if a real image
is ever used again, check its pixels against the declared size.

## Vitest does not read tsconfig `paths`

A test importing a module that uses `@/…` failed with "Cannot find package
'@/lib/…'": Vitest resolves imports through Vite, which ignores tsconfig `paths`.
`vitest.config.mts` declares the same `@` alias — keep the two in step.

## A `<label>` must not wrap a button

The tree page's share-link `<label>` wrapped both the input and its "Copy link" button,
so the input's accessible name became "Share link Copy link" (and a button inside a
label is invalid HTML). Use `<label htmlFor>` when a control sits next to other
interactive elements.

## Three.js HeroWave theme toggle

HeroWave uses two separate effects: `[]` for setup (creates WebGL renderer once), `[theme]`
for color updates (uses refs). Never merge into one effect — it tears down the WebGL
context on theme toggle.

The site is dark-only today and `components/ThemeProvider.tsx` is a stub that provides a
hard-coded `{ theme: 'dark' }` with no toggle UI, so this bug cannot fire right now. Keep
the two-effect split anyway — merging it would silently re-introduce the bug the moment a
theme switch is added.

## ScrollMenu highlighted the previous item after a click

`ScrollMenu` scrolls to `section top − offset` on click, and marks a section active when
`scrollY ≥ section top − offset`. Landing exactly on that boundary, sub-pixel rounding left
it a fraction short and the **previous** item stayed highlighted. On mobile it was always
wrong, because the click offset (nav + bar height) was larger than the hard-coded 120 used
for detection.

It went unnoticed for months because the first item was also the default highlight. It
surfaced when the Roblox section was added above the careers.

**Rule:** click and detection share `getScrollOffset()`, and detection adds
`ACTIVE_TOLERANCE`. Don't reintroduce a separate offset in either place.

## `.next/trace` EPERM on Windows

Kill all Node processes → delete `.next/` → restart dev server.

## `next dev` rewrites `CLAUDE.md`

Next 16's `next dev` appends a `nextjs-agent-rules` block to `CLAUDE.md`
(`node_modules/next/dist/server/lib/generate-agent-files.js`). Deleting it from a diff only
brings it back on the next `next dev`. It is committed (2026-10-08) and kept at the end of
`CLAUDE.md` — leave it there when editing that file. To stop it instead, set
`agentRules: false` in `next.config.ts` and delete the block.

## Another `next dev` is already running

Next 16 refuses to start a second dev server for the same directory and prints the PID of
the existing one (usually on `:3000`). Use that server instead of killing it — it may be the
user's own session.

## Mock data has no trailing `code` field anymore

`projects.json` / `projectsCN.json` no longer have a `code` field per project. Don't add it
back. The `Project` type in `lib/types/projects.ts` does not include it.

There used to be a second, stale `lib/types/project.ts` (singular) whose `Project` still had
`code: number`, plus an unused `lib/utils/projectUtils.ts` that imported it. Both were
deleted. **The only project types file is `lib/types/projects.ts` (plural)** — if you see an
import from `types/project`, it is wrong.

## Repeated local builds drain the Notion quota

Notion's rate limit (~3 req/s average) is **per integration token**, and local development
and Vercel use the same token. Several full `npm run build` passes in a row against live
Notion exhaust the burst allowance, and then **Vercel's builds start failing too** — 429,
then 502 from Cloudflare — on a different machine, minutes to hours later.

This happened on 2026-09-22: about a dozen verification builds during the Next 16 upgrade
put the integration into sustained rate limiting, and the resulting Vercel preview failure
looked like a bug in the upgrade. It was not.

- For repeated verification, run `NOTION_TOKEN= NOTION_BLOG_DB_ID= npm run build` — the
  blog falls back to the local JSON and touches Notion zero times. Save one build against
  live Notion for the end.
- Bodies are cached indefinitely in `.next/cache`, so a rebuild that keeps it costs almost
  no Notion requests. `rm -rf .next` wipes it and goes back to a full cold fetch — delete
  only `.next/server` if the cache should survive.
- If Notion is already rate limited, waiting ~60 s is not enough; give it several minutes.
