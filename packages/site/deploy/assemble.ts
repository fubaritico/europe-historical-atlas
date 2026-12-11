import { createHash } from 'node:crypto'
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * The site's deploy folder, assembled from two builds (ATLAS-615, `files/plans/atlas/site-routing.md` § 2b and step 3):
 * the site's pages at the root (React Router, pre-rendered), the atlas under `/atlas/` (its own Vite build, its base
 * `/atlas/`), and `_headers`, which Netlify reads at the root only.
 *
 * **No `_redirects`**: every route of the site is pre-rendered, so every page is a file, and a path no file answers is
 * a real 404 — never the site's shell sent with a 200 in place of a missing year or script, which the atlas would read
 * as a broken file instead of an absent one. A route the browser draws alone (`/atlas/:year`, ATLAS-618) brings its own
 * rewrite with it.
 *
 * Run after `pnpm build`, by the CI and by hand: `pnpm assemble:site`.
 */

/** Where the atlas is served on the site — the base of its build (`packages/atlas/vite.config.ts`). */
export const ATLAS_PATH = '/atlas'

/**
 * Whether a file of the atlas's build is a map's reference images — `years/<map>/images.json` or a file under
 * `years/<map>/images/`, where the Cartographer keeps the plates a map is traced from (CARTO-697). The atlas's
 * `public/` is copied whole into its build, so they would ship: a plate is rarely the dev's to publish, and weighs tens
 * of megabytes. The layout is `core/editor/referenceImageFile`'s (`imagesManifestPath`, `imageFilePath`), which this
 * script cannot import — run by Node alone — and a test holds the two together.
 * @param file - the file's path in the build, `/` between folders
 * @returns `true` when the deploy must leave it out
 */
export function isReferenceImageFile(file: string): boolean {
  return /^years\/[^/]+\/(images\.json|images(\/.*)?)$/.test(file)
}

/** A page of the site's build: its file, relative to the build, and its HTML. */
export interface SiteHtmlFile {
  /** Its file, with `/` between folders. */
  file: string
  /** Its HTML, its inline scripts included. */
  html: string
}

/** An inline script's opening tag and its content: a `<script>` with no `src`. */
const INLINE_SCRIPT = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g

/**
 * The hashes of a page's inline scripts, as a Content-Security-Policy source names them (`'sha256-…'`): the text
 * between the tags, as the browser hashes it — a script is raw text, no entity in it is decoded. A script with a `src`
 * is the site's own file, allowed by `'self'`.
 * @param html - the page
 * @returns one source per inline script, in the page's order, each once
 */
export function inlineScriptHashes(html: string): string[] {
  const hashes = [...html.matchAll(INLINE_SCRIPT)].map(
    ([, text]) =>
      `'sha256-${createHash('sha256')
        .update(text ?? '')
        .digest('base64')}'`
  )
  return [...new Set(hashes)]
}

/**
 * The domain's Content-Security-Policy — one for the site's pages and the atlas alike, because Netlify joins the values
 * of two rules matching one path and a browser enforces every policy it is sent: a page under two would get their
 * intersection. It is the atlas's (REPO-275, the dev's call of 2026-10-23), **the site's inline scripts allowed one by
 * one by their hash** (the dev, 2026-12-02: no `'unsafe-inline'` for scripts) — React Router writes its context and
 * its scroll restoration into each pre-rendered page. Nothing is loaded from another origin; two exceptions, each for a
 * reason: `style-src 'unsafe-inline'` — the atlas's `<style>` block, the dev panel's injected sheet, the interface's
 * inline styles; `img-src data:` — the atlas's compass rose, title and frame labels are SVG strings loaded as data URLs.
 * A new origin (fonts, an event's image, a tile server) must be added here, or the browser refuses it.
 * @param hashes - the inline scripts' sources of every page of the site
 * @returns the policy
 */
export function domainPolicy(hashes: readonly string[]): string {
  return [
    "default-src 'self'",
    `script-src ${["'self'", ...hashes].join(' ')}`,
    "worker-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ')
}

/**
 * The atlas's header rules laid under its path on the site: each path line of its file (`packages/atlas/deploy/headers`)
 * prefixed, the rest as written.
 * @param rules - the atlas's file, its paths from its own base
 * @returns the same rules, their paths under `/atlas`
 */
export function atlasRules(rules: string): string {
  return rules
    .split('\n')
    .map((line) => (line.startsWith('/') ? `${ATLAS_PATH}${line}` : line))
    .join('\n')
}

/**
 * The deploy folder's `_headers`: the domain's policy and its two security headers on `/*` — every path, the atlas's
 * included, has that one policy and no other —, then the atlas's caching rules under `/atlas`, then the site's
 * fingerprinted assets cached for good.
 * @param atlas - the atlas's rules, its paths from its own base, no policy among them
 * @param pages - every HTML file of the site's build, whose inline scripts the policy allows
 * @returns the file
 */
export function headersFile(atlas: string, pages: readonly SiteHtmlFile[]): string {
  const hashes = [...new Set(pages.flatMap(({ html }) => inlineScriptHashes(html)))]
  return [
    '# Assembled by packages/site/deploy/assemble.ts (ATLAS-615) — written at each build, never by hand.',
    '',
    '# — the domain: one policy for every path, the site’s inline scripts allowed by their hash —',
    '/*',
    `  Content-Security-Policy: ${domainPolicy(hashes)}`,
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '',
    '# — the atlas, under /atlas (packages/atlas/deploy/headers) —',
    atlasRules(atlas).trimEnd(),
    '',
    '# — the site: React Router fingerprints its assets —',
    '/assets/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
  ].join('\n')
}

/**
 * Every HTML file of the site's build — its pages and React Router's fallback page — with its HTML; its assets aside.
 * @param siteBuild - the site's `build/client`
 * @returns the files
 */
export function readSiteHtml(siteBuild: string): SiteHtmlFile[] {
  return readdirSync(siteBuild, { recursive: true, encoding: 'utf8' })
    .map((file) => file.split(sep).join('/'))
    .filter((file) => file.endsWith('.html') && !file.startsWith('assets/'))
    .map((file) => ({ file, html: readFileSync(join(siteBuild, file), 'utf8') }))
}

/** The three inputs and the output of an assembly. */
export interface AssemblyPaths {
  /** The site's build, `packages/site/build/client`. */
  siteBuild: string
  /** The atlas's build, `packages/atlas/dist`. */
  atlasBuild: string
  /** The atlas's header rules, `packages/atlas/deploy/headers`. */
  atlasHeaders: string
  /** The deploy folder, emptied and written. */
  out: string
}

/**
 * The assembly's paths in the repository — the CI's and `pnpm assemble:site`'s.
 * @param root - the repository's root
 * @returns the two builds, the atlas's rules and `site-dist/`
 */
export function defaultPaths(root: string): AssemblyPaths {
  return {
    siteBuild: join(root, 'packages/site/build/client'),
    atlasBuild: join(root, 'packages/atlas/dist'),
    atlasHeaders: join(root, 'packages/atlas/deploy/headers'),
    out: join(root, 'site-dist'),
  }
}

/**
 * Assembles the deploy folder: emptied first, as Vite empties its own output; the site's build at its root, the
 * atlas's under `/atlas` — without the reference images a map keeps beside its files (`isReferenceImageFile`) —
 * `_headers` written. **A build missing is refused**: a site without its map, or a map without
 * its site, is never deployed.
 * @param paths - the two builds, the atlas's rules and the folder to write
 * @param paths.siteBuild
 * @param paths.atlasBuild
 * @param paths.atlasHeaders
 * @param paths.out
 * @returns the number of HTML files — the site's and the atlas's page — whose inline scripts the policy allows
 */
export function assemble({ siteBuild, atlasBuild, atlasHeaders, out }: AssemblyPaths): number {
  for (const input of [siteBuild, atlasBuild, atlasHeaders]) {
    if (!existsSync(input)) {
      throw new Error(`[Site] cannot assemble the deploy folder: ${input} is missing`)
    }
  }
  rmSync(out, { recursive: true, force: true })
  cpSync(siteBuild, out, { recursive: true })
  cpSync(atlasBuild, join(out, ATLAS_PATH), {
    recursive: true,
    filter: (source) => !isReferenceImageFile(relative(atlasBuild, source).split(sep).join('/')),
  })
  // The atlas's page has its inline script too since ATLAS-523 — the one that draws the loading screen's pictures and
  // preloads the first (`packages/atlas/bake/loadingShell.tsx`): allowed by its hash like the site's.
  const pages = [
    ...readSiteHtml(siteBuild),
    { file: 'atlas/index.html', html: readFileSync(join(atlasBuild, 'index.html'), 'utf8') },
  ]
  writeFileSync(join(out, '_headers'), headersFile(readFileSync(atlasHeaders, 'utf8'), pages))
  return pages.length
}

/* Run as a script, from anywhere: the paths from the repository's root. */
if (import.meta.main) {
  const root = fileURLToPath(new URL('../../../', import.meta.url))
  const paths = defaultPaths(root)
  const count = assemble(paths)
  console.warn(
    `[Site] deploy folder assembled: ${relative(root, paths.out)}, the inline scripts of ${String(count)} pages allowed`
  )
}
