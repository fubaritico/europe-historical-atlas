# The site and its routes — the atlas becomes one page of a site

> Asked by the dev on 2026-12-02: React Router or Next, micro-frontends or not, and where it is hosted — after the
> site bar (ATLAS-614) gave the atlas links to pages that do not exist yet. **Approach validated by the dev on 2026-12-02** (R-1 to R-4; R-5 and R-6 still open, § 5).

## 1. The pages — the inventory, from Claude Design's lot B

| path (proposed) | what | plates | content | rendered |
| --- | --- | --- | --- | --- |
| `/` | **the Atlas page**: what the map shows, the legend, what it does not show yet, « Ouvrir l'atlas » | 16 | text + a still of the map | static |
| `/atlas` | **the map itself**, full screen — the three.js canvas and its interface | 2, 6, 14, 15, 21–32 | the map | client only |
| `/atlas/:year` | the same map opened on a year; a share link carries the view (s16, no plate yet) | — | — | client only |
| `/sources` | the stack of dates — every year drawn and what it rests on | 17, 26 | the content export | static |
| `/sources/:year` | the page of a year (1100: its works, its readings) | 36, 37 | the content export | static, one page per year |
| `/sources/oeuvre/:slug` | the page of a work (Šišić 1925) | 38, 39 | the content export | static, one page per work |
| `/a-propos` | about | 18 | text | static |
| **later** | the contribution (accounts), the Cartographer online | — | the CMS (CMS-228, REPO-533) | **another application**, not this site |

Two kinds of page, and the whole choice follows from them: **text pages built from our files**, which want to be read
fast and found by a search engine (the sourced mass is what sets the atlas apart — memory
`the-difference-is-sourced-mass`), and **one heavy client page**, the map, which no server can render.

## 2. The options

| | what it costs | what it gives | verdict |
| --- | --- | --- | --- |
| **Next** (App Router, `output: 'export'`) | leaving Vite for the atlas: the worker chunk shared with the Cartographer at the same hash (checked by the CI) is a Vite build; the atlas's `vite.config`, its bake steps, its dev server serving baked years (ATLAS-598) all move | static pages, file routing | **no** — it rebuilds the build for what React Router gives on Vite. Next stays where it already is: the CMS (Payload) |
| **React Router, framework mode**, `ssr: false` + `prerender` | its Vite plugin and `react-router.config.ts`; the atlas's entry becomes a route | the text pages pre-rendered to HTML at the build, the rest an SPA fallback; one code chunk per route (automatic in this mode); **still a static site** | **recommended for the site's pages** (§ 2b) |
| React Router, data mode (`createBrowserRouter`) | least change | routes and lazy loading; **no pre-rendering** — every page is blank until its JavaScript runs | second best: fine for the map, poor for the sources |
| Two pages (Vite multi-page): the site in one entry, the atlas untouched in another | nothing in the atlas moves | the atlas exactly as today | **recommended since the dev's objection** (§ 2b), with React Router for the site's entry; leaving the map reloads it |
| **Micro-frontends** (Module Federation) | one React shared at runtime across bundles, versions aligned by hand, a remote that fails to load is a new error case (`rules/error-handling.md`) | separate deploys for separate teams | **no** — one developer, one deploy, one design system. The « progressive loading » it promises is the per-route chunk of React Router: the text pages never download three.js, the map downloads it when opened |

**Hosting: Netlify stays.** A static site needs no server — no Express. React Router's fallback (`/*
/__spa-fallback.html 200` in `_redirects`, from its docs) is needed only by a route that is not pre-rendered — none
yet (step 3, 2026-12-03). A server arrives only with the CMS online, and it is the
CMS's (Payload on Next), on its own address.

**Which version: React Router 8.5.3** (the dev, 2026-12-02: _« pars sur la 8 »_). Read in the npm registry that day:
8 asks Node ≥ 22.22, React ≥ 19.2.7, Vite 7 or 8, TypeScript 5 to 7 — all met (Node 24, React 19.3, Vite 8.3,
TypeScript 5). **In 8, `react-router-dom` is gone** (its last version is 7.18.7): everything is `react-router`. The
design system's `LinkButton` imports `react-router-dom`, so in an application on 8 it would bring a second router of
version 7, whose `Link` never sees the site's — the atlas does not use it (`SiteNav` is handed the site's link), and the
design system is asked to move to `react-router`
(`fubaritico-ds/files/REQUEST-react-router-8-from-europe-historical-atlas.md`, the dev's call). Every API is re-read in
8's own docs and installed source before the first line, never from a memory of 7: `ssr: false` with a `prerender`
list or function, the fallback file `__spa-fallback.html` when `/` is pre-rendered, no `loader` on a route that is not
pre-rendered (a `clientLoader` instead), code split per route.

## 2b. The dev's objection, 2026-12-02 — and the recommendation it changes

> _« La page de l'Atlas, elle n'est pas full React. C'est ça qu'il ne faut pas oublier »_ — why he had thought of
> Express: the atlas is a three.js canvas with a React interface beside it, not a React page.

He is right, and it moves the recommendation to **two documents**: the atlas stays its own HTML page, its own Vite
build, its `main.ts` untouched; the site's pages are a React Router application (framework mode, pre-rendered) in a
package of their own (`packages/site`). **No Express for that**: what a server would do — send `/atlas/…` one HTML
file and the rest another — Netlify does with two lines of `_redirects`, both builds laid in one deploy folder. A
server would add a process to host, pay for and secure, in a public repository, for no page that needs one.

| | one application (§ 3) | **two documents (recommended now)** |
| --- | --- | --- |
| the atlas | hosted by a route; `architecture.md`'s « beside, never around » changes | **untouched** |
| atlas → Sources → atlas | instant, if kept alive | the map starts again (the files from the cache; the startup measured at ~2.2 s plus the relief) |
| the site bar | one component | the same component (`ui/components/SiteNav`) in both, its links plain `<a href>` |
| three.js on the text pages | absent (per-route chunk) | absent (another build) |
| risk to what works | the composition root under React, StrictMode, keep-alive | **none to the atlas** |

The cost is the reload on the way back to the map. If it is felt, the one-application path (§ 3) stays open, and the
site's pages do not change for it.

## 3. The one-application path — kept for reference

The map is built today by `main.ts`, the composition root, which mounts the React interface **beside** the canvas
(architecture, 2026-11-24: « a root mounted beside the canvas, never around it »). Under a router, the router is the
root: **the atlas's route hosts a `<div>` and calls the composition root on it in an effect** — the canvas is still
never a React component, React only owns the box it lives in. That is a change to a decided line of
`rules/architecture.md`, so it is his.

Then **leaving `/atlas` for `/sources` and coming back**: two ways, and they are not equivalent.

- **Keep the map alive** — mounted once, hidden, its frame loop stopped while away. Coming back is instant; the GPU
  memory (a year weighs 54 to 84 MB, `known-issues/atlas.md`) stays held while the reader reads a source page.
- **Tear it down** — every `dispose()` already exists; coming back costs the startup again (2.2 s of fills and borders
  measured, plus the relief), the files from the browser's cache.

Recommended: **keep it alive** — the reader goes back and forth between a year's map and its sources, and a reload
each time would be the slowness the atlas is built against. A StrictMode double effect must not build two maps (memory
`strictmode-one-shot-holds-the-promise`).

## 4. The order, ticket by ticket

1. **The shell** (ATLAS-615): `packages/site` with React Router (8, framework mode, `ssr: false`), its root layout with the site
   bar (ATLAS-614, shared with the atlas); the atlas built under `/atlas/`, untouched; one deploy folder holding both
   and its `_redirects`. Proof: the map served as today at `/atlas`, the site at `/`, three.js absent from the site.
   **Built on 2026-12-03**: the atlas's base `/atlas/` at the build only (its dev server stays at `/`), its payloads read
   from under it (`loading/assets.ts`); `pnpm assemble:site` (`packages/site/deploy/assemble.ts`) lays both builds in
   `site-dist/` and writes `_headers` — **one policy for the whole domain on `/*`**, the atlas's, **the site's inline
   scripts allowed by their hash** (the dev's call, 2026-12-02: no `'unsafe-inline'` for scripts; one policy because
   Netlify joins two rules matching a path and the browser enforces both), and the atlas's caching rules under `/atlas`.
   **No `_redirects`** (review of 2026-12-03): every route is pre-rendered, so a path no file answers is a real 404 —
   the site's shell with a 200 would have hidden a missing year from the atlas; `/atlas/:year` (ATLAS-618) brings its
   own rewrite. **Changed on 2026-12-14** (proposed by the coder after the site went down): with the Sources pages
   (ATLAS-678) the one header listed ~3 500 hashes, ~190 KB, and Netlify answered **502 on every path**. Now `_headers`
   carries one small fixed policy (`script-src 'self' 'unsafe-inline'`, the rest unchanged, `frame-ancestors` kept there)
   and **every HTML file** carries its own `<meta http-equiv="Content-Security-Policy">`, `script-src 'self'` plus the hashes
   of its own inline scripts, right after its `<meta charset>`; the browser enforces both, so only the listed scripts run —
   the rule of 2026-12-02 holds in effect. The assembly stops if the header passes 8 KB (`MAX_POLICY_HEADER`).
   The CI builds, assembles, checks and deploys that folder. Proved on the assembled folder served with its
   headers: the three pages hydrate under the policy, the atlas reads every file from `/atlas/`.
   **Development on one address, built on 2026-12-03** (step 4, proved — the fallback of two ports not needed): the atlas's
   dev server serves under `/atlas/` too, fixed on 5173 (a second one refused, not moved); `pnpm dev:site` (5190, fixed)
   sends `/atlas` and everything under it to it, hot reload included (`packages/site/vite.config.ts`, `ATLAS_DEV_URL` to
   point elsewhere); the baked years' server takes the base off (`bake/bakedYearsServe.ts`, `withoutBase`); the
   Cartographer prefers 5174, so it never takes the atlas's port. Proved with both servers: every request of the site
   and of the map on the site's port, the atlas's hot reload connected through it.
2. **The text pages** (ATLAS-616): `/` and `/a-propos`, pre-rendered, from plates 16 and 18.
3. **The sources** (ATLAS-617): `/sources`, `/sources/:year`, `/sources/oeuvre/:slug`, pre-rendered from the content export
   (the `prerender` function lists the years and the works).
4. **The share link** (s16, ATLAS-618): the year and the view in the URL of `/atlas/:year`.

## 4b. The shared interface — `packages/ui` (the dev, 2026-12-02: validated)

> _« Ce serait bien de tout avoir au même endroit, dans UI … il y aura plein de petites choses en commun … qu'une chose
> ne serve qu'à l'Atlas n'est pas un motif suffisant. Le tout, c'est d'avoir les choses bien rangées. »_ — the dev,
> 2026-12-02, replacing my first proposal (the site bar alone).

**Every component of the interface moves to `ui`**: `ui/components/*` (AtlasInterface, AtlasLogo, CenturySelector,
Frame, LoadingBar, LocaleProvider, SiteNav), `ui/hooks`, `ui/i18n`, `ui/styles`, `ui/svg`. `ui` is a resource like
`core`: read by the applications, forbidden three.js, and never importing an application. **What stays in the atlas is
its wiring**: `mountInterface` (the root mounted beside the canvas, handed the atlas's store), the splash, the notices
and the error net (plain DOM of the loading, `rules/error-handling.md`), and the store itself.

**One seam to turn round**: three components import the type `InterfaceSide` from the atlas's store
(`state/atlasStore`), and the loading bar reads the store through `zustand`'s `useStore`. In `ui` the component
declares the shape it reads; the atlas's store satisfies it — the store is handed in, never imported (dependency
inversion, `rules/modular-architecture.md`). The bar is handed how to make a link: the atlas gives a plain `<a>`, the
site gives the router's link — except « Atlas », always a plain link.

**Left open on purpose (review ARCH-003, 2026-12-02)**: the store (`ui/src/state/atlasStore`) moved with the
components, so the shared package carries the map's loading lifecycle (`started`, `loadingBegan`…, written by the
map). The components read only its `InterfaceSide`. Splitting it — the contract in `ui`, `createAtlasStore` back in
the atlas, a test double in `ui` for the suites and the stories — is worth doing **when the site first imports a
component**: until then nothing outside the atlas loads the store module (a module is bundled only when imported).

**Before the site is published (review A11Y-001, 2026-12-02)**: under 900 px the bar folds to its Λ and hides the
three pages (`site.css`, ATLAS-614's folded state), and the menu the Λ opens (lot B, plate 19) is not built — on a
phone, or a desktop zoomed to 400 %, the site's pages cannot be reached. Harmless while the pages were words; now
they are links. **Blocking for step 3's deploy** — **closed on 2026-12-02**: the Λ menu first (the dev's call), built
the same evening — the folded Λ a button opening the site's menu in its place, framed by the frame « Entrelacs », a veil
over the map and none on the site's pages (`ui/components/SiteNav`, `SiteMenu`, `useSiteMenu`).

## 4c. The Cartographer and the CMS online — later, the same rule (asked by the dev, 2026-12-02)

**The site's router owns the reading pages only. Each tool is its own document or its own server, reached by a plain
link.**

- **The Cartographer** (React + Zustand on a 2D canvas, a Vite app): its own page at `/cartographe/`, built with that
  base and laid in the same deploy folder, exactly as the atlas. It is React, so it *could* be a route of the site — it
  is not: it is a whole application with its own store, its own error boundaries and its own bundle, and a route would
  tie its release and its React tree to the site's for nothing. What it lacks to go online is not a route but saving
  without its dev server (`devServer/` writes the year to disk) — through the CMS's account (s23, REPO-533).
- **The CMS** (Payload on Next): **on Netlify too, as a site of its own** at `cms.<domain>` (the dev, 2026-12-02 —
  Netlify runs Next on its functions, as his `nextjs-multizone-tmdb` does, `apps/*/netlify.toml`), not in the static
  site's deploy folder. What Payload asks beyond Next, to verify with CMS-228: a database reachable from a function
  (`architecture.md`: libSQL / Turso or Postgres — a SQLite file does not survive a function), the uploaded media in a
  store of their own, and its admin within the functions' size and time limits. A plain link from the site's bar or
  footer. A Netlify rewrite to keep one domain is possible but asks Payload for a base path, and its
  cookie follows the host (`known-issues/cms.md`) — to decide with CMS-228, together with how the Cartographer signs in
  against the CMS from another address.

## 5. Decisions

| # | decision | proposed | by |
| --- | --- | --- | --- |
| R-1 | React Router, not Next; no micro-frontends | yes | the dev, 2026-12-02 |
| R-2 | framework mode with pre-rendering, not data mode; SSR stays a switch for later (`ssr: true` + Netlify's adapter) | yes | the dev, 2026-12-02 |
| R-7 | React Router 8, the design system asked to move `LinkButton` to `react-router` | yes | the dev, 2026-12-02 |
| R-3 | two documents: the atlas its own page, untouched; the site a React Router app in `packages/site` (§ 2b) | yes | the dev, 2026-12-02 |
| R-4 | no Express: Netlify's `_redirects` send each path to its document | yes | the dev, 2026-12-02 |
| R-5 | the paths, in French (`/a-propos`, `/sources/oeuvre/…`) — and the language in the path or not (ATLAS-266) | French, no prefix until ATLAS-266 | proposed, not decided |
| R-6 | `/` is the Atlas page, the map at `/atlas` (plate 16's « Ouvrir l'atlas ») — or the map at `/` | the page at `/` | proposed, not decided |
