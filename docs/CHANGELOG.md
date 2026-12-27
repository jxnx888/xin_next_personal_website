# Changelog

What changed and **why**, newest first. The *what* is also in `git log`; this file is for
the reasoning that a commit subject can't hold. Add an entry in the same commit as the
change.

---

## 2026-12-27 — Christmas tree: hand-gesture control

Phase 2 of the tree. A "Gestures" button turns on the front camera: open hand bursts the
tree, fist gathers it, a pointing finger stirs the needles, waving sideways spins it. A
small mirrored preview shows what the camera sees and which pose was read.

- **MediaPipe Hand Landmarker, self-hosted.** The CSP only allows this origin, so the
  wasm is copied out of `node_modules` at `predev` / `prebuild` (git-ignored, always the
  installed version) and the 7.8 MB model is committed. All of it, and the library
  itself, loads only when the button is pressed. `script-src` gains
  `'wasm-unsafe-eval'` (WebAssembly only, not JS eval).
- **Pinned to 0.10.35, not the current 1.5.0:** 1.x sends usage logs to
  `odml.pa.googleapis.com` with no opt-out. The page promises the video never leaves the
  device; with 0.10.35 nothing at all does (checked: zero third-party requests).
- **Poses from world landmarks.** On MediaPipe's sample photo, relaxed open hands read as
  "unknown" when measured on image coordinates. World landmarks plus a
  tip-to-knuckle ratio fixed it; that photo's landmarks are now a test fixture.
- **Debounced.** A pose must hold for 4 frames before it acts, so a hand closing into a
  fist doesn't flash a burst on the way. Swipes ignore jitter and tracking jumps.
- **Verified end to end** in headless Chrome with a fake camera fed from the sample
  photo, against a production build with the real CSP: the open hand bursts the tree, no
  console errors, no external requests, and turning it off releases the camera.

## 2026-12-27 — Share cards for every page; personalised Christmas-tree links; CJK OG fonts

Prompted by "what does a shared tree look like in Teams?". The answer was: no image, and
on every page the wrong `twitter:*` tags.

- **Christmas-tree links preview personally.** Pasted into Teams / Slack / LinkedIn, a
  tree made for Mia unfurls as "Merry Christmas, Mia!" with the message as description
  and a card showing her greeting (`/api/og/christmas-tree?…`). Link unfurlers don't run
  JavaScript, so `generateMetadata` reads the greeting from `searchParams` — the page is
  now dynamic (cheap at this traffic); canonical stays the plain URL. Without a greeting
  it shows a generic festive card.
- **Every page has a correct share card.** `pageMetadata()` (`lib/seo/pageMetadata.ts`)
  builds title, canonical, hreflang and matching Open Graph + Twitter tags. Before: Next's
  shallow merge meant pages setting `openGraph.url` lost the layout's image (home, Magic
  Box, Decal Splatter, tree, resume, contact had none), every page inherited the
  site-wide `twitter:title`, the banners were 1920×561 declared as 1200×630, and Roblox
  used a WebP. Now each page gets a 1200×630 card generated at build
  (`/api/og/{locale}/{page}`).
- **Chinese share images render.** next/og only ships Latin glyphs, so Chinese blog
  titles were boxes. Noto Sans SC, subset to GB2312 (~1.8 MB per weight,
  `scripts/og-fonts/subset.py`), is bundled and read from disk. Text is filtered to the
  font's characters first (`ogSafe`): otherwise next/og fetches missing glyphs from
  Google Fonts and emoji from a CDN — with visitors' greetings in the request.
- **Decal Splatter canonical / hreflang pointed at a 404** (`decal-splatter`); fixed, and
  its metadata strings moved from an `isZh` ternary into messages.
- Tests: 79 (share-tag helper, text filter, greeting query helpers).

---

## 2026-12-25 — Particle Christmas tree, promoted each December

New page `/projects/christmas-tree`: a GPU particle tree (needles, ornaments, gold
garlands, a star, falling snow) that the pointer stirs and that bursts into a cloud and
gathers back (button or Space). Visitors can hang up to eight of their own photos as
baubles and write a greeting that travels in a share link — "make a tree for someone",
the reason these trees go viral every year.

- **Seasonal promotion, not a seasonal page.** From Dec 18 to Jan 2 (visitor's local
  date) the home page shows a dismissible corner card and the nav gains a "Christmas"
  entry. The check runs in the browser because the home page is static — see
  ARCHITECTURE, "Seasonal features". A modal was rejected: it interrupts, and Google
  penalises intrusive interstitials on mobile.
- **Privacy:** photos are cropped to small JPEGs and kept in localStorage only; the
  share link carries the greeting text, never photos. Greeting values are cleaned
  (control/bidi characters stripped, length-capped) and rendered as text.
- **Photo baubles are glossy 3D balls** (radius 0.54 — about 11 % of the tree's height —
  for up to three photos, then gently smaller as more go on, 0.38 at eight)
  with the photo printed over the whole outward hemisphere, edged by a gold band at the
  equator, plus a gold cap and hook. The photo is laid out by angle from the front
  (azimuthal equidistant) in a small shader: a straight projection along +Z smeared it
  near the equator. They turn with the tree: the photo wraps round the curve at the side and the
  plain coloured ball shows from behind. Two earlier versions were rejected in review —
  a camera-facing sprite looked pasted on when the tree turned, and a flat medallion
  became a sliver side-on. The balls write depth, so needles behind are hidden and
  needles in front glow over them. Each leans with the tree — hook along the slope
  towards the tip, photo along the surface normal (`surfacePose`) — rather than hanging
  plumb beside a slanted surface. They rest on the outside of the foliage (centre
  0.1 inside the cone surface): on the surface plus an offset they floated free of the
  tree, and at 75 % of the radius they looked swallowed by it.
- **Framing:** the page measures the greeting and toolbar and the engine fits the tree
  into the band between them (camera distance + view offset), so the star never sits on
  the text, whatever the screen shape or message length.
- **Engine:** `TreeEngine` follows the Magic Box pattern (plain class outside React);
  all particle animation is in shaders, the CPU only advances uniforms. Fewer particles
  on phones; calmer motion under prefers-reduced-motion; `THREE.Timer` (Clock is
  deprecated in r185) paused with the tab.
- `vitest.config.mts` added for the `@/` alias (PITFALLS). Tests: 64 (season window,
  share link, particle shapes, seasonal menu).
- Phase 2 (hand gestures, HeroWave dress-up) and a projects-page card are in ROADMAP.

---

## 2026-11-20 — Magic Box: original cartoon models replace the Pokémon

The six Pokémon STLs (fan-made models of Pikachu, Bulbasaur, …) were recognisable
third-party characters on a public portfolio. They are replaced by six original models —
cat, bunny, bear, penguin, robot, rocket — built from Three.js primitives in
`scripts/magic-box-models/models.mjs`. `build.mjs` writes the binary STLs and renders the
sidebar thumbnails with the locally installed Chrome in headless mode (`--screenshot`), so
the repo gains no dependency and the thumbnails always match the models.

They take over codes 5–10, so scenes saved with a Pokémon still load (as the new model in
that slot) instead of falling back to the T-Rex. New models get new codes from now on
(CONVENTIONS, "Adding a Magic Box cartoon model").

## 2026-11-20 — Magic Box: i18n, CSS Module, accessibility, shadows, real bounds

- **i18n.** Every UI string, toast and the page metadata now come from `magicBox.*` in
  `messages/en.json` / `zh.json` (the page was English-only, against the both-locales
  rule). The engine reports toasts as keys (`EngineToast`), the UI translates them.
- **Styles → `ui/MagicBox.module.css`.** The ~170-line inline style object is gone; the
  app's own light palette is a set of `--mb-*` tokens on `.root` (CONVENTIONS). Toolbar
  label colour darkened from `#79c2de` to `#4a9fc2` — the old one was ~2:1 on white.
- **Emoji → SVG icons** (`ui/icons.tsx`), per the no-emoji convention; also renders the
  same on every OS.
  The sidebar toggle's `public/image/3dBuilder/arrow.png` became an SVG chevron and the
  unused image was deleted afterwards.
- **Accessibility.** Dialogs move focus in, trap Tab, close on Esc and return focus to
  the opener; sidebar items can be placed from the keyboard (Enter/Space drops the shape
  in the middle of the view); toolbar is a `role="toolbar"` with pressed/expanded states
  and shortcut hints; colour swatches are labelled.
- **Shortcuts:** W / E / R move · rotate · scale, Ctrl/⌘+Z undo, Ctrl/⌘+Shift+Z or
  Ctrl+Y redo, Ctrl/⌘+D duplicate, Del delete, Esc cancel. Listed in the welcome guide.
- **Real shadows.** The light now casts shadows onto a transparent shadow catcher (the
  ground is unlit `MeshBasicMaterial`, so it can't receive them itself). Previously
  `shadowMap` was enabled but nothing cast a shadow — pure overhead.
- **Bounds from the real bounding box** (`engine/bounds.ts`). Clamping assumed every object
  was a 20-unit cube, so cartoon models, text and rotated objects were clamped wrongly.
  Objects resting on the ground stay grounded while scaled or rotated.
- **Cartoon models centred and grounded.** The STL files have origins up to ~15 units off
  (the "lying" figure floated 16 units above the ground). They are centred on load and
  placed on the surface they're dropped on. Saves are now schema v3 (`centered: true` on
  STL items); older STL positions are migrated on restore so existing scenes don't move.
- **Real loading progress.** The fixed 1-second fake progress bar is gone. An overlay
  shows only while saved cartoon models download, with done/total.
- **On-demand rendering** instead of a permanent 60 fps loop.
- The "rotate your device" screen shows only on phones (coarse pointer, ≤ 820 px), not on
  narrow desktop windows or tablets.
- Tests: 40 (bounds and v3 migration added).

## 2026-11-20 — Magic Box: engine extracted, command-based undo, tests

`MagicBoxClient.tsx` was 1,600 lines of ~40 refs and flags. Its Three.js side now lives
in `magic-box/engine/` as a plain class (`MagicBoxEngine`) and the UI in `magic-box/ui/`;
the client component is ~300 lines of composition. See ARCHITECTURE, "Three.js
interactive pages".

- **Undo/redo rewritten as commands** (`history.ts`, `commands.ts`). The old version kept
  parallel per-object snapshot lists: redo applied the wrong snapshot after two steps,
  the redo branch was never cleared, the 5-step cap was bypassed by some paths and
  flooded by the color picker. Now each command has before/after, one stack, 50 steps;
  the custom color picker records one step per pick, not one per value.
- **Clear Scene is undoable** (one remove command for all objects); the toolbar stays up
  while there is something to undo.
- **Orbit-drag no longer counts as a click** — releasing a camera drag used to deselect
  or place the armed shape (see PITFALLS).
- **Memory:** meshes are disposed once history can't bring them back; unmount disposes
  the whole scene and the WebGL context. STLs are parsed once per session and cloned.
- **Saves are schema v2** (`{ v, items }`) with per-item validation; v1 arrays still load.
- **Lint:** the three React Compiler rules downgraded for MagicBoxClient (immutability /
  purity / refs) are back to their defaults — nothing trips them anymore.
- **Tests:** Vitest added (`npm test`), 27 tests for history, commands, persistence and
  text-outline tracing.
- Smaller: `preserveDrawingBuffer` dropped (screenshots render-then-read in one task);
  resize via `ResizeObserver` instead of window resize + a sidebar `setTimeout`; Esc drops
  the armed shape / deselects; dialogs close on Esc; Delete is disabled without a
  selection; STL export no longer mutates the live scene (proxies in a temp group).

## 2026-11-20 — Magic Box: system-font text, persistence and STL load fixes

- **37 MB font removed.** 3D text needed `public/font/SimHei_Regular.json` (a typeface
  JSON of a commercial font), fetched on every visit whether or not text was used; until
  it arrived, "Confirm" in the text dialog silently did nothing. Text is now drawn with the
  visitor's system fonts on a canvas, its outline traced and extruded
  (`magic-box/textGeometry.ts`). The dialog offers four font stacks (Sans / Serif / Kai /
  Round), each previewed in its own font. Trade-off: the same word can look a little
  different per OS, depending on installed fonts. Saved text items now carry `font`; old
  saves fall back to Sans.
- **Autosave no longer drops models still loading** from the last visit (see PITFALLS).
- **Exporting STL no longer clears the scene.** It is a download; the scene stays (and
  stays autosaved) and is only marked exported for the leave prompt. The object URL is
  revoked after a delay, since revoking in the same tick can cancel the download in Safari.
- **Late STL responses are ignored** via a request token. Dropping a model on the canvas
  before it loaded used to show "try again" and then silently arm it, so the next click
  placed it unexpectedly; it now lands where it was dropped once loaded.
- Duplicate now autosaves; Clear frees the removed meshes' GPU memory.

## 2026-10-29 — Home-page stats computed from data

"8+ Years Exp. / 10+ Projects / 4 Companies" were string literals in `HomeClient`, so the
year count would have frozen at 8. They are now derived in `page.tsx` (`getHomeStats`):

- **Years** — whole years since the earliest career `startDate` (2018/05), not the sum of
  each role's length. Sums would read 7+ because of the 2018/09–2019/05 gap; counting from
  career start is how a résumé reads, and was the owner's call.
- **Projects** — career projects plus Roblox games (8 + 2 today), shown with a "+" as
  before, at the owner's request.
- **Companies** — number of career entries.

The page is statically built, so the values update on deploy, not on the anniversary day.

## 2026-10-29 — Sengo role added; career durations computed

Left LCI Education on 2026/10/16 and joined Sengo on 2026/10/19 as Technical Director |
Head of Frontend | Composable Architecture. Sengo is the first career entry with
`projects: []` until there is public work to show; LCI got an end date and its
responsibilities moved to past tense. Companies on the home page now reads 5.

The stored `duration` strings had drifted ("3 yrs+" for a five-year role) and didn't even
agree on whether the end month counts. They were removed from both JSON files and are now
computed in `getServerProjectsData` as end month minus start month, per locale.

The projects page had never shown dates or durations at all, so each role now gets a
line under the company name: `2021/10 – 2026/10 · 5 yrs`.

---

## 2026-10-29 — Contact form drops bot submissions

Bot submissions started arriving: random-letter name, subject and message, a dotted Gmail
address (Gmail ignores dots, so spammers vary them to dodge blocklists). The form had no
protection, so a zero-config check went in first. Turnstile was deferred: it needs keys
and a server-side verify call, and this may be enough.

- **Fill time** — the client sends `elapsedMs` since mount; under 3s is a bot. A missing
  value also counts, which catches scripts that POST to `/api/contact` directly — the
  likely source here, since these submissions pass the client-side validation anyway.
- **Origin** — the `Origin` header must match the request's own host (`x-forwarded-host`
  or `host`). Browsers always send it on a POST; many scripts don't. Matching the host
  instead of hardcoding `ning-xin.com` keeps localhost, `www` and preview deploys working.
  Trivially forged, but free.

Both checks are spoofable by a bot that bothers. If spam keeps coming, the next step is
Turnstile, not more homemade checks.

**No honeypot — tried and removed.** An off-screen hidden input dropped real manual
submissions twice: first named `website`, then renamed to `hp_extra` with no label and
the `data-lpignore`/`data-1p-ignore`/`data-bwignore` attributes. Both times the browser's
autocomplete put the email (`test@test.com`) into it — autofill does not go by field name
alone, and real visitors use autofill too. A check that silently discards real messages
costs more than the bots it stops, so don't re-add one without testing against real
browser autofill.

Dropped submissions still get a 200 `{ success: true }` so the bot has nothing to tune
against; they are only logged with `console.warn`.

Also fixed while in there: fields were interpolated raw into the email HTML, so anyone
could inject markup or links into mail that arrives from our own domain. They are now
HTML-escaped (the plain-text subject line and `replyTo` keep the raw values).

---

## 2026-10-11 — Hero and bio mention game development; job title does not

With the games now surfaced on the home page, the copy above them still described only
web work. Two of the three obvious places were widened; the third deliberately was not.

`MY_TITLE` stays "Full-Stack Developer". That string feeds the hero, the bio card, the
resume page **and** `jobTitle` in the Person JSON-LD, so widening it to "Full-Stack
Developer & Game Developer" would have put an overclaim into structured data — the games
are a month old and the site itself labels them "currently learning", against eight years
and four companies of web work. It would also blur the positioning a recruiter reads in
the first two seconds.

Instead:

- a third `INTRODUCTION` line ("Currently Building Games on Roblox.") — visible in the
  hero, but phrased as current activity rather than identity. `useTypewriter` cycles
  `words[loopNum % words.length]`, so a third entry needed no code change.
- one sentence appended to `HOME_ABOUT`, which until now described only *how* he works
  (clean code, performance, teamwork) and never what he is working on. It also bridges
  into the Games section directly below it.

---

## 2026-10-11 — Discord invite on the games page

One compact row above the games list. Not next to either Play button — one server covers
both games, and per-game placement would have implied otherwise. Not below the list
either, which is where it started: the page is roughly 2600px of covers and screenshots
on desktop and five or six screens on mobile, so almost nobody reached it. A full-height
card at the top would have pushed the "My Games" heading off the first screen, hence the
single-row form.

It uses the `purple` variant, which existed in `globals.css` as `.btn-glow-purple` but was
missing from `GlowButton`'s prop type, so `ProjectCard` reaches for the raw class instead.
Added `'purple'` to the union. `ProjectCard` was left alone — switching it over is
unrelated to this change.

---

## 2026-10-11 — Games on the home page

The Roblox games shipped on 2026-10-08 were reachable from the top nav and the projects
page, but the home page — the page most visitors actually land on — said nothing about
them. The `robloxGames.ctaTitle` / `ctaButton` strings already existed and were only wired
into the projects page, so the home section reuses them rather than adding near-duplicate
copy.

Placed between Featured Work and Keep Learning: professional work first, then the side
project, then the closing quote — and the Roblox block reads as the setup for a section
about learning. The home card shows icon, tagline, genre and release for each game and
deep-links to `#<id>` on the games page; it deliberately does not repeat `learnings`,
which stays on the projects page.

`HomeClient` now takes a `robloxGames` prop — the first data it has ever received. Home
previously rendered entirely from i18n and hardcoded arrays.

---

## 2026-10-08 — Docs moved into `docs/`

Project knowledge was split across `README.md`, `CLAUDE.md`, a root-level `SEO_AUDIT.md`
and notes that lived only in the AI assistant's private memory (the roadmap and the
"why we deferred this" list — invisible to anyone reading the repo). Consolidated into
`docs/`:

- `ARCHITECTURE.md`, `CONVENTIONS.md`, `PITFALLS.md` — split out of `CLAUDE.md`, which is
  now collaboration rules + a doc map. `CLAUDE.md` is loaded into every AI session in full,
  so it should hold what every session needs, not every detail.
- `ROADMAP.md`, `CHANGELOG.md` — new; seeded from git history and the memory notes.
- `SEO_AUDIT.md` — moved from the repo root.

Dropped from the roadmap: rebasing `feat/new-design` — that branch no longer exists
locally or on the remote.

## 2026-10-08 — Roblox games page (`6e50c5a`, `abe35fb`)

- New `/projects/roblox` page for **Spinning Slayers** and **Spinning Survivors**, the two
  Roblox games built while learning Roblox development. Newest release first.
- The "currently learning Roblox" intro lives on the **projects** page, not the games page
  — it's part of the portfolio story; the games page is just the games.
- New **Games** top-nav item. `Navigation.isActive` now picks the longest matching route;
  plain prefix matching lit up both Projects and Games on `/projects/roblox`.
- Slayers highlights were cut from 9 to 6 one-liners: the highlights card is a narrow
  column, and long items made it far taller than the description beside it.
- Projects side menu got a `Roblox` item, which exposed an old `ScrollMenu` bug: after a
  click the **previous** item stayed highlighted (always on mobile). See
  [`PITFALLS.md`](./PITFALLS.md).

## 2026-09-22 — Next.js 16 and blog caching (PR #12)

- Upgraded to Next.js 16; `middleware.ts` → `proxy.ts`; `next lint` removed, so linting
  moved to the ESLint CLI with a flat config. `next build` no longer lints — `/pre-commit`
  must run `npm run lint` explicitly.
- Blog data split into three shapes (`BlogIndexItem` / `BlogSummary` / `BlogPost`) so each
  caller pays only for what it renders. The sitemap had been fetching all 60 article bodies
  to read ids and dates; the blog list shipped every body to the browser (668 KB HTML).
- Notion bodies cached indefinitely in Next's Data Cache (tagged per post);
  `/api/revalidate` purges tags. Requests paced to ~3/s with 429 retry.
- A dozen verification builds that day rate-limited the shared Notion token and broke a
  Vercel preview — see [`PITFALLS.md`](./PITFALLS.md).

## 2026-09-21 — Cleanup

Removed dead code: the stale singular `lib/types/project.ts`, `lib/utils/projectUtils.ts`,
the never-wired `store/` (Zustand), GitHub Pages leftovers (`public/404.html`,
`public/CNAME`) and 4 orphaned mock JSONs. Uninstalled 10 unused deps (axios,
fireworks-js, lodash, moment, moment-timezone, qs, video.js, zustand, @types/lodash,
@types/qs). Upgraded next-intl to 4.14.6. README and CLAUDE.md rewritten.

## 2026-08 — SEO, analytics, branding

- SEO pass (2026-08-07): sitemap now includes Chinese-only posts, fuller `BlogPosting`
  JSON-LD, OG `publishedTime`/`authors`, PWA icons. Tracked in
  [`SEO_AUDIT.md`](./SEO_AUDIT.md).
- Vercel Analytics + Speed Insights.
- Blog: per-locale abstract derived from rendered content; Notion posts with a future
  publish date are hidden.
- Logo images; profile avatar on the home About Me card.

## 2026-07 — Rebuild on Next.js

- Migrated from the Vue 2 site (`xin_vue_personal_website`) to Next.js + TypeScript with a
  full visual redesign.
- Blog and projects converted to SSR (Server Components); 7 rounds of audit fixes
  (accessibility, CSP/HSTS headers, error boundaries, FOUC, image optimisation).
- Light mode removed — dark-only design (2026-07-10).
- Contact form wired to Elastic Email via a server-side API route, with field validation.
- **Magic Box** 3D builder (2026-07-13) and **Luggage Decal Splatter** (2026-07-17) Three.js
  pages. The decal orientation fix is in [`PITFALLS.md`](./PITFALLS.md).
- Notion as the blog CMS with local-JSON fallback (2026-07-18); syntax highlighting, TOC,
  search, dynamic OG images.
