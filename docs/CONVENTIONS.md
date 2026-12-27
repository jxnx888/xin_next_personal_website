# Conventions

How to add or change things without breaking the rules in
[`ARCHITECTURE.md`](./ARCHITECTURE.md).

---

## Adding a new project entry

Update ALL of these — they must stay in sync:

1. `public/mock/projects.json` — English content
2. `public/mock/projectsCN.json` — Chinese content
3. `lib/types/projects.ts` — only if the `Project` interface needs a new field

ProjectCard shows: **Try It →** (`routeLink`), **Visit Site** (`url`). No View Code button.

The home-page stats (years / projects / companies) are computed from `projects.json` plus
`robloxGames.json` in `app/[locale]/page.tsx` (`getHomeStats`) — don't hardcode them.
Years count from the earliest `startDate`, so keep it in `YYYY/MM` form.

Career entries store only `startDate` / `endDate` (`YYYY/MM`, or `Present` / `至今`). Don't
add a `duration` — `getServerProjectsData` computes it per locale. Newest role goes first;
the projects page and scroll menu render in file order. `projects: []` is fine for a role
with nothing public to show yet.

## Page metadata and share cards

Every page's `generateMetadata` returns `pageMetadata({...})` (`lib/seo/pageMetadata.ts`)
— never a hand-written `openGraph` / `twitter` block. For a new page:

1. Add a key to `OG_PAGES` and a `case` for it in `app/api/og/[locale]/[page]/route.tsx`
   (usually `siteCard({ eyebrow, title, subtitle })` from its own message keys).
2. Pass `image: { url: ogCardUrl(locale, '<key>'), alt: title }`.
3. Text that may contain characters outside GB2312 is fine — `ogSafe` drops them. To
   cover more characters, extend `scripts/og-fonts/subset.py` and re-run it.

## Adding a new interactive project page

1. Create `app/[locale]/projects/<slug>/page.tsx` + `<Name>Client.tsx` + `<Name>Loader.tsx`
2. Add `routeLink: "/projects/<slug>"` to `projects.json` + `projectsCN.json`
3. Add i18n strings under a new namespace in `messages/en.json` + `messages/zh.json`,
   including `metaTitle` / `metaDescription`
4. Metadata + share card: see "Page metadata and share cards" above
5. Run `/add-project-page` for a checklist

## Adding a Roblox game

1. Add the game to `games[]` in **both** `public/mock/robloxGames.json` and
   `robloxGamesCN.json`. Keep the array **newest release first** — the page renders it in
   file order.
2. Put images in `public/image/games/<slug>-*.webp`: one cover (16:9), one square icon
   (256 px), three screenshots. Compress before committing — source PNGs from Roblox
   docs are 2–3 MB each; resize to 1280 px wide and encode WebP (quality ~78).
3. Keep `features` to ~6 one-line items. The highlights card sits in a narrow column next
   to the description; long items wrap into a column much taller than the text beside it.
4. Prefer the `roblox.com/games/<placeId>/<Name>` URL for `playUrl`; a `share?code=…`
   link works but is less stable.

## Adding a Magic Box cartoon model

Models are generated, not downloaded — no third-party characters on a public site.

1. Add a builder to `MODELS` in `scripts/magic-box-models/models.mjs` (Y up, standing on
   y = 0, facing +Z, ~50 units tall; overlapping primitives are fine).
2. `node scripts/magic-box-models/build.mjs` → `public/models/stl/original/<name>.stl` and
   `public/image/3dBuilder/3dPrinting/sprint_<name>.png`.
3. Add the file to `STL_FILES` under a **new** code and the item to `CARTOON_LIST`
   (`engine/constants.ts`). Never reuse a code for a different model — saves store it.
4. Add `magicBox.shapes.<name>` to both `messages/en.json` and `zh.json`.

## Seasonal features

Anything shown only part of the year follows the Christmas pattern (ARCHITECTURE,
"Seasonal features"):

- Decide **in the browser** with a `useSyncExternalStore` hook whose server snapshot is
  "off" — never with a server-side date check on a static page.
- Keep the window and its helpers pure in `lib/seasonal/` with tests; to move the
  Christmas dates, change `CHRISTMAS_SEASON` only.
- Promotion on shared pages stays light (no Three.js, no large images), is dismissible,
  and remembers the dismissal per season year.
- Provide a preview switch (`?xmas=1`) so it can be checked out of season.

## Adding a top-nav item

Add it to `lib/constants/menuData.ts` (renumber `id`s) and add the label key to **both**
`messages/en.json` and `messages/zh.json`. Nested routes are fine — the active
highlight picks the longest match.

## Updating translations

Always update BOTH `messages/en.json` AND `messages/zh.json` together. Never leave one
missing a key the other has. When removing a component's last use of a key, remove the
key from both files too.

Edit the JSON as text (insert/remove lines). Re-serialising it with `JSON.stringify`
expands the inline arrays (`"KEEP_LEARNING": [...]`, `contact.*`) and produces a large,
noisy diff.

---

## Design system

Dark mode only. All colors via CSS custom properties — never hardcode hex values.

| Token | Use |
|---|---|
| `--bg` | Page background |
| `--bg-secondary` | Card/panel background |
| `--accent` | Cyan highlight (`#00d4ff`) |
| `--text` | Primary text |
| `--text-muted` | Secondary text |
| `--text-dim` | Tertiary / labels |
| `--border` | Card borders |
| `--border-input` | Input borders |

The full token list is at the top of `app/globals.css` (`--accent-dim`, `--accent-glow`,
`--glass-bg`, `--image-overlay`, …).

Button classes (defined in `globals.css`): `.btn-glow-primary`, `.btn-glow-outline`, `.btn-glow-purple`.
Use `GlowButton` component for external links.

No emoji in page copy — the site's visual language is the cyan accent and `›` bullets.

**Full-screen apps with their own palette** (Magic Box) define their colours as scoped
tokens on their root class in a CSS Module (`--mb-*` in `MagicBox.module.css`) and use
only those tokens below. Three.js scene colours (ground, grid, lights) are WebGL values
and stay as constants in the engine.

---

## Keeping these docs current

Every change that adds a route, a data file, a convention or a pitfall updates the doc
that owns it, and adds an entry to [`CHANGELOG.md`](./CHANGELOG.md) in the same commit.
A deferred decision goes into [`ROADMAP.md`](./ROADMAP.md) with the reason it was deferred.
