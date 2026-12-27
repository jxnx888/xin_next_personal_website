# Architecture

How the site is put together, and the rules that keep it that way. For *how to add*
things (projects, pages, translations) see [`CONVENTIONS.md`](./CONVENTIONS.md); for
bugs that have already bitten see [`PITFALLS.md`](./PITFALLS.md).

---

## SSR pattern (strictly follow this)

Every page = **Server Component** (data) + **Client Component** (interactivity).

```
app/[locale]/foo/page.tsx          ← Server: fetch data, generate metadata, pass as props
app/[locale]/foo/FooClient.tsx     ← Client: state, events, Three.js
```

Server data is read via `lib/utils/serverData.ts` using `fs.readFileSync` from `public/mock/`.
Never fetch data client-side for content that can be server-rendered.

---

## Content data sources

| Content | Source | Getter (`serverData.ts`) |
|---|---|---|
| Blog | Notion **or** `public/mock/blogEN.json` / `blogCN.json` | see below |
| Projects / careers | `public/mock/projects.json` / `projectsCN.json` | `getServerProjectsData` |
| Roblox games | `public/mock/robloxGames.json` / `robloxGamesCN.json` | `getServerRobloxGames` |

Projects and games have no CMS — edit the JSON and keep both locales in sync.

### Blog — two branches

`lib/utils/serverData.ts` switches source at request time based on env vars:

```
NOTION_TOKEN && NOTION_BLOG_DB_ID set?
  ├─ yes → lib/utils/notionBlog.ts  (Notion API → notion-to-md → marked → highlight.js)
  └─ no  → public/mock/blogEN.json / blogCN.json
```

Both branches return the same shapes (`lib/types/blog.ts`) — pages never know which
is active. When changing the blog shape, **update both paths**, not just one.

When testing blog changes, be explicit about which branch you are on — a change that
works against the local JSON may not work against Notion, and vice versa.

#### Notion database properties

What `notionBlog.ts` actually reads. A post's id is its Notion page id.

| Property | Type | Used for |
|---|---|---|
| (title) | Title | Fallback title when `TitleZH` is empty |
| `TitleZH` / `TitleEN` | Text | Per-locale title; `TitleEN` falls back to `TitleZH` |
| `Status` | Status | Only `Published` is shown |
| `Publish Date` | Date | Sort order; posts dated in the future stay hidden |
| `Language` | Select | `English` / `Chinese` / `Both` — which locale lists the post |
| `Tags` | Multi-select | Tag filter and `BlogPost.type` |

There is no abstract property: `abstract` is derived from the first ~160 characters of the
rendered body (see "Pick the cheapest shape" below).

#### Pick the cheapest shape

`abstract` and `readTime` are derived from the article body, so wanting either one costs
a content fetch per post. Three shapes, three `serverData.ts` entry points:

| Shape | Getter | Cost | Callers |
|---|---|---|---|
| `BlogIndexItem` | `getServerBlogIndex` | one `databases.query` | `sitemap.ts`, related posts |
| `BlogSummary` | `getServerBlogSummaries` | one content fetch per post | blog list, `BlogCard` |
| `BlogPost` | `getServerBlogBySlug` | one content fetch | blog detail |

**Always reach for the cheapest one that covers what you actually render.** Using a
heavier shape than needed is not a micro-optimisation here: the sitemap rebuilds daily
and used to pull all 60 articles' bodies to read ids and dates, and the blog list used to
ship every body to the browser — 668 KB of HTML for a page that renders excerpts.

#### Caching (`lib/utils/notionBlog.ts`)

Published posts are append-only: old articles don't change, only new ones appear. So
bodies are cached **indefinitely** per post (tagged `blog-post-<id>`) and the index sits
behind `blog-index`.

- Use Next's **Data Cache**, never a module-level `Map`. The build renders each page in a
  separate worker process and Vercel serves from separate instances — in-memory state is
  not shared between the blog list and a post opened from a search result.
- Bodies never expire on their own, so **`/api/revalidate` must purge the tags**, not just
  the paths. Purging a path alone re-renders the page from the same cached body.
- Requests are paced to ~3/s with 429 retry, matching Notion's limit. `notion-to-md`
  issues one request per nested block, so an unpaced list build fires hundreds at once.
  That pacing is why `staticPageGenerationTimeout` is raised in `next.config.ts`.

`lib/utils/notionBlog.ts` also configures `marked` with a custom renderer that injects
`id` attributes on headings (for the TOC) and wraps code blocks in
`.code-block-wrap` with highlight.js classes. `blogUtils.ts` holds the shared pure
helpers — `getTagCounts` and `filterBlogsByTag` are generic over the post shape because
they only read `type`.

### Roblox games

`/projects/roblox` (`app/[locale]/projects/roblox/`) is a plain Server + Client page, not
a Three.js app. Its JSON (`lib/types/games.ts` → `RobloxGamesData`) holds two things:

- `games[]` — rendered on the games page (**newest release first**) and, as icon + tagline
  cards, in the home page's Games section
- `intro` + `learnings` — the "currently learning Roblox" block on the **projects** page.
  The home page reuses `intro[0]` alone as a one-line summary.

Three pages read this JSON, so `getServerRobloxGames` is called from `page.tsx` in each:
home, projects and the games page itself. All three handle `null` — a missing or
malformed JSON file degrades to hiding the block, never a crash.

The Discord invite is a module constant in `RobloxGamesClient.tsx`, not in the JSON: it is
server-wide and locale-independent, so putting it in the data would mean keeping the same
URL in sync across both locale files.

Screenshots live in `public/image/games/` as compressed `.webp` (≤ ~200 KB each).

---

## Navigation

- Top nav items: `lib/constants/menuData.ts`, labels are keys in `messages/*.json`.
  `Navigation.tsx` highlights only the **longest** matching route, so a nested item
  (`/projects/roblox` → Games) doesn't also light up its parent (Projects).
- Seasonal items: `seasonalMenu()` in `menuData.ts` adds the Christmas entry during the
  season (see "Seasonal features" below). It is merged into the same list the
  active-route check uses, so the nested-route rule above still holds.
- Projects-page side menu: `components/projects/ScrollMenu.tsx`. Items come from
  `projects/page.tsx` (`Roblox` first, then one per career); each key maps to an element
  `id` with spaces stripped.

---

## API routes

| Route | Purpose |
|---|---|
| `app/api/contact/route.ts` | `POST` — contact form → Elastic Email HTTP API. Needs `ELASTIC_EMAIL_API_KEY`. Silently drops bots (`Origin` missing or not this host, or `elapsedMs` missing or < 3s) with a fake 200; HTML-escapes fields into the email body. |
| `app/api/revalidate/route.ts` | `GET`/`POST` — on-demand ISR purge, guarded by `?secret=<REVALIDATE_SECRET>`. See the file's header comment for usage. |
| `app/api/og/[locale]/[page]/route.tsx` | `GET` — share-card PNG per page (`OG_PAGES`), all generated at build; unknown keys 404. |
| `app/api/og/christmas-tree/route.tsx` | `GET` — personalised Christmas-tree card from `?locale=&to=&msg=&from=`, rendered per request, CDN-cached. |

---

## Share cards (Open Graph / Twitter)

Every page builds its metadata with **`pageMetadata()`** (`lib/seo/pageMetadata.ts`):
title, description, canonical + hreflang, and matching `openGraph` + `twitter` tags with
a 1200×630 image. Next merges metadata **shallowly**, so a page that set only
`openGraph.url` used to drop the layout's image, and every page inherited the site-wide
`twitter:title` — the helper always sets both.

- Images come from `app/api/og/[locale]/[page]` (built at deploy) — cards drawn by
  `lib/og/cards.tsx` (`siteCard`, `christmasCard`). Blog posts keep their per-post
  `blog/[id]/opengraph-image.tsx`, now on the same card.
- **Fonts:** next/og ships Latin only. `lib/og/fonts/` holds Noto Sans SC subset to
  GB2312 (`scripts/og-fonts/subset.py`, ~1.8 MB per weight), read from disk and listed in
  `outputFileTracingIncludes`. Text is filtered through `ogSafe()` against
  `charset.txt` first: for a missing glyph next/og would fetch it from Google Fonts
  (and emoji from a CDN), sending visitors' text to a third party.
- **Christmas tree:** `generateMetadata` reads the greeting from `searchParams`, so a link
  made for Mia unfurls as "Merry Christmas, Mia!" with her greeting on the card. That
  makes the page dynamic; canonical stays the plain URL.

---

## i18n

Two concerns — keep them separate:

| | Where |
|---|---|
| UI strings (buttons, labels, nav, hints) | `messages/en.json` + `messages/zh.json` |
| Content data (projects, games, blog posts, career) | `public/mock/*.json` (EN) + `public/mock/*CN.json` (ZH) |

Access UI strings with `useTranslations('namespace')` or `getTranslations('namespace')` (server).
Never put project descriptions or blog content into `messages/`.

Locale routing (`/en`, `/zh`) is `proxy.ts` — the Next 16 name for `middleware.ts`.

---

## Three.js interactive pages

Pages that are full Three.js apps (Magic Box, Decal Splatter) use a Loader pattern:

```
page.tsx           ← Server shell + Suspense
FooLoader.tsx      ← dynamic import with ssr:false
FooClient.tsx      ← entire Three.js logic ('use client', useEffect)
```

The client component mounts the Three.js renderer into a `containerRef` div and cleans up
in the useEffect return. All Three.js state lives in closure variables inside the effect,
not in React state.

**Magic Box goes one step further** and keeps its Three.js state in a plain class outside
React, so the client component is only DOM chrome:

```
magic-box/
  MagicBoxClient.tsx     creates the engine in an effect, forwards input, renders EngineState
  engine/
    MagicBoxEngine.ts    scene, controls, placing, selection, autosave, export
    history.ts           undo/redo command stack (no Three.js — unit-tested)
    commands.ts          StateCommand (transform/color), PresenceCommand (add/remove)
    persistence.ts       localStorage schema v3 + validation (unit-tested)
    bounds.ts            placement, workspace clamping, legacy STL migration (unit-tested)
    geometry.ts          shape factory, createMesh, STL cache (models centred on load)
    textGeometry.ts      3D text from system fonts (canvas → traced outline → extrude)
    constants.ts         sizes, catalogue, palette
  ui/
    Sidebar / Toolbar / Modals.tsx   all strings from messages `magicBox.*`
    MagicBox.module.css  styles; its own light palette as --mb-* tokens on .root
    icons.tsx            inline SVG icon set
```

The engine reports UI state through one `onState(EngineState)` callback; React never
reads engine internals during render. Every mutation goes through a command pushed onto
`History`, then `changed()` (version bump → autosave → emit). Meshes removed from the
scene are disposed when history can no longer bring them back (`Command.discard`).
Rendering is on demand — `requestRender()` from camera/gizmo changes and every `emit()` —
so an idle page draws nothing.

---

## Seasonal features

The Christmas tree page (`/projects/christmas-tree`) exists all year. What is seasonal
is only its promotion: a card on the home page (`components/seasonal/ChristmasPromo`)
and a nav entry, both shown from **Dec 18 to Jan 2 in the visitor's local time**
(`lib/seasonal/christmas.ts`).

- The decision is made **in the browser** (`useChristmasSeason`, a
  `useSyncExternalStore` that is always `false` on the server). The home page is
  statically built, so a server-side date check would freeze at deploy time — and the
  server's UTC clock is a day off for half the world.
- Both entries render nothing in the static HTML and appear right after hydration, so
  there is no hydration mismatch and no layout shift in the hero.
- The home card never loads Three.js: it is an SVG + CSS tree. The particle scene only
  loads on the tree page itself.
- Closing the card stores `xmas_promo_dismissed_<seasonYear>` in localStorage; the
  season year is the December it starts in, so the card returns next year.
- `?xmas=1` / `?xmas=0` force the season on / off for the current tab (kept in
  sessionStorage), for checking it outside December.

The tree page's greeting travels in the URL (`?to=&msg=&from=`), read on the client so
the page stays static; values are cleaned, capped and rendered as text only. Photos
never leave the browser (centre-cropped JPEGs in localStorage) and are not part of the
link.

### Gesture controls (Christmas tree)

The "Gestures" button turns on hand tracking with the front camera: open hand bursts the
tree, fist gathers it, a pointing finger stirs the needles, waving sideways spins it.

- **Nothing loads until it is switched on.** `engine/handTracker.ts` and
  `@mediapipe/tasks-vision` are dynamic imports; the wasm runtime (~11 MB) and the hand
  model (`public/mediapipe/hand_landmarker.task`, 7.8 MB) are fetched on first use.
- **Everything is same-origin.** The CSP allows only `'self'`, so MediaPipe's CDN
  defaults can't be used: the wasm is copied from `node_modules` into
  `public/mediapipe/wasm/` by `scripts/mediapipe/copy-wasm.mjs` (`predev` / `prebuild`,
  git-ignored) and the model is committed. `script-src` has `'wasm-unsafe-eval'` so
  WebAssembly can compile (it does not allow JS `eval`). Camera frames are processed in
  the browser and never sent anywhere.
- **Pinned to `@mediapipe/tasks-vision` 0.10.35** — see PITFALLS before upgrading.
- `HandTracker` runs `detectForVideo` at most ~30 times a second on new video frames
  (GPU delegate, CPU fallback). `engine/gestures.ts` turns landmarks into actions and
  is pure and tested: poses come from the *world* landmarks, a pose must hold for 4
  frames (`PoseFilter`) before it acts, and swipes are mirrored palm movement with a
  dead zone (`SwipeTracker`).
- The engine side is three methods: `setScatter(on)`, `setPointerNdc(x, y)` and
  `spin(rad/s)` (an impulse that coasts to a stop; the camera orbits, so OrbitControls
  keeps working). Turning gestures off, or leaving the page, stops the camera.

---

## File map

```
app/
  layout.tsx                   Root layout (html shell)
  global-error.tsx             Root error boundary
  not-found.tsx                404 page
  sitemap.ts                   All routes + every blog post, per locale
  robots.ts                    Points at the sitemap
  manifest.ts                  PWA manifest (icon-192 / icon-512)
  globals.css                  CSS custom properties + .btn-glow-* classes

  api/contact/route.ts         POST — contact form → Elastic Email
  api/revalidate/route.ts      GET/POST — on-demand ISR, ?secret= guarded
  api/og/[locale]/[page]/      Share-card images per page (static)
  api/og/christmas-tree/       Personalised Christmas-tree share card (dynamic)

  [locale]/
    layout.tsx                 Locale layout — metadata, providers, <html lang>
    error.tsx                  Locale-level error boundary
    page.tsx / HomeClient      Home — reads Roblox games for the Games section
    projects/page.tsx          Projects (Server) — careers + Roblox learning block
    projects/ProjectsPageClient  Projects (Client)
    projects/roblox/           Roblox games page (Server + RobloxGamesClient)
    projects/magic-box/        Magic Box Three.js app — engine/ (Three.js, tests) + ui/
    projects/decal_splatter/   Decal Splatter Three.js app
    projects/christmas-tree/   Particle Christmas tree — engine/ (TreeEngine, shapes, share link, photos, gestures + hand tracker; tests)
    blog/page.tsx              Blog list (Server)
    blog/[id]/page.tsx         Blog detail (Server) — JSON-LD + BreadcrumbList
    blog/[id]/opengraph-image.tsx   Dynamic per-post OG image
    contact/page.tsx           Contact form
    resume/page.tsx            PDF viewer

components/
  ThemeProvider.tsx            Stub — hard-coded dark, no toggle UI
  AntdProvider.tsx             Ant Design locale + registry
  layout/Navigation.tsx        Nav (uses lib/constants/menuData.ts)
  layout/Footer.tsx            Social links (icons use aria-label, alt="")
  layout/PageBanner.tsx
  home/HeroWave.tsx            Three.js wave (desktop only)
  home/AnimatedName.tsx
  blog/                        BlogCard, BlogCoverImage, BlogSidebar, TagBadge
  projects/                    ProjectCard, ScrollMenu
  resume/MobilePdfViewer.tsx
  ui/                          GlowButton, SectionCard, GridBackground, SectionHeader
  seasonal/                    useChristmasSeason (client-only date check), ChristmasPromo (home card)

lib/
  utils/serverData.ts          fs.readFileSync helpers + Notion/JSON branch
  utils/notionBlog.ts          Notion API → notion-to-md → marked → highlight.js
  utils/blogUtils.ts           Client-side blog cache (Promise cache) + AbortSignal
  constants/menuData.ts        Nav items + seasonalMenu()
  seasonal/christmas.ts        Season window, season year, ?xmas= preview (pure, tested)
  seo/pageMetadata.ts          pageMetadata() + OG_PAGES — every page's title/canonical/share tags
  og/cards.tsx                 Share-card designs (next/og); og/fonts.ts + og/fonts/ CJK subset; og/text.ts ogSafe
  hooks/useTypewriter.ts
  types/projects.ts            Project, Career, ProjectsData, ProjectsResponse
  types/blog.ts                BlogPost, TagCount, TocHeading
  types/games.ts               RobloxGame, RobloxGamesData
  threejs/TransformControls.js Vendored Three.js control

i18n/config.ts + request.ts   next-intl locales + request config
proxy.ts                      Locale routing (/en, /zh) — renamed from middleware.ts in Next 16
eslint.config.mjs             ESLint flat config (`next lint` was removed in Next 16)
vitest.config.mts             Vitest — only the `@/` alias (mirrors tsconfig paths)
messages/en.json + zh.json    UI strings — keys must stay 1:1
public/mock/*.json            Content data — projects(.CN), robloxGames(.CN), blogEN/blogCN
public/models/stl/ascii/      STL models for Three.js pages (binary STL despite the folder name)
public/models/stl/original/   Magic Box's original cartoon models — generated, see scripts/
scripts/magic-box-models/     models.mjs (shapes from primitives) + build.mjs (STL + sidebar thumbnails)
scripts/og-fonts/subset.py    Rebuilds lib/og/fonts (Noto Sans SC → GB2312 subset + charset.txt)
scripts/mediapipe/copy-wasm.mjs  Copies MediaPipe's wasm into public/mediapipe/wasm (predev / prebuild)
public/mediapipe/             Hand-tracking model (committed) + wasm/ (generated, git-ignored)
public/image/decals/          54 built-in decal stickers
public/image/games/           Roblox game covers, icons and screenshots (.webp)
docs/                         This documentation
```

There is no Zustand store in use — `store/` was removed. Add one back only if a real
cross-page client state need appears.
