import { createHash } from 'node:crypto'
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * The site's deploy folder, assembled from two builds (ATLAS-615, `files/plans/atlas/site-routing.md` § 2b and step 3):
 * the site's pages at the root (React Router, pre-rendered), the atlas under `/atlas/` (its own Vite build, its base
 * `/atlas/`), and `_headers` and `_redirects`, which Netlify reads at the root only.
 *
 * **One rewrite, and one only**: every route of the site is pre-rendered, so every page is a file, and a path no file
 * answers is a real 404 — never the site's shell sent with a 200 in place of a missing year or script, which the atlas
 * would read as a broken file instead of an absent one. The map's address is the exception (ATLAS-618): `/atlas/1200`
 * is the atlas's page, which reads its year from the address — a single segment under `/atlas`, and only where no file
 * answers (a rule without `!` never shadows a file), so a missing file deeper down stays a 404.
 *
 * Run after `pnpm build`, by the CI and by hand: `pnpm assemble:site`.
 */

/** Where the atlas is served on the site — the base of its build (`packages/atlas/vite.config.ts`). */
export const ATLAS_PATH = '/atlas'

/** The deploy folder's `_redirects`: the map's address, `/atlas/<year>`, answered by the atlas's page (ATLAS-618). */
export const REDIRECTS = `${ATLAS_PATH}/:year  ${ATLAS_PATH}/index.html  200\n`

/**
 * Whether a file of the atlas's build is a map's reference images — `<maps>/<map>/images.json` or a file under
 * `<maps>/<map>/images/`, `<maps>/<map>` being `years/<map>` or a map's own folder, `maps/<year>-<fingerprint>`
 * (`packages/atlas/bake/mapFolders.ts`) — where the Cartographer keeps the plates a map is traced from (CARTO-697). The atlas's
 * `public/` is copied whole into its build, so they would ship: a plate is rarely the dev's to publish, and weighs tens
 * of megabytes. The layout is `core/editor/referenceImageFile`'s (`imagesManifestPath`, `imageFilePath`), which this
 * script cannot import — run by Node alone — and a test holds the two together.
 * @param file - the file's path in the build, `/` between folders
 * @returns `true` when the deploy must leave it out
 */
export function isReferenceImageFile(file: string): boolean {
  return /^(years\/[^/]+|maps\/[^/]+)\/(images\.json|images(\/.*)?)$/.test(file)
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
 * The largest `Content-Security-Policy` header the deploy may carry. On 2026-12-14 the domain's policy listed the
 * hashes of every page's scripts — 3 514 of them, ~190 KB once the Sources pages were built (ATLAS-678) — and Netlify
 * answered **502 on every path of the site**, the deploy itself « ready ». Netlify does not publish its limit; 8 KB is
 * the usual bound of a server's header line, and the policy below is ~300 characters.
 */
export const MAX_POLICY_HEADER = 8192

/**
 * The domain's Content-Security-Policy, sent on every path — the site's pages and the atlas alike, because Netlify joins
 * the values of two rules matching one path. It is the atlas's (REPO-275, the dev's call of 2026-10-23). **Its
 * `script-src` says `'unsafe-inline'` only to let each page's own policy decide** (`pagePolicy`): a browser enforces
 * every policy it is sent, so a page runs a script only if both allow it — the page's lists `'self'` and the hashes of
 * that page's scripts, never `'unsafe-inline'`, and an inline script whose hash it does not list is refused. The dev's
 * rule of 2026-12-02 (no `'unsafe-inline'` for scripts) holds in effect; the hashes left the header on 2026-12-14
 * (`MAX_POLICY_HEADER`). Nothing is loaded from another origin; two exceptions, each for a reason:
 * `style-src 'unsafe-inline'` — the atlas's `<style>` block, the dev panel's injected sheet, the interface's inline
 * styles; `img-src data:` — the atlas's compass rose, title and frame labels are SVG strings loaded as data URLs.
 * `frame-ancestors` stays here: a `<meta>` policy cannot carry it. A new origin (fonts, an event's image, a tile server)
 * must be added here and in `pagePolicy` if it is a script's, or the browser refuses it.
 * @returns the policy
 */
export function domainPolicy(): string {
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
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
 * A policy checked before it becomes a header: one past `MAX_POLICY_HEADER` would have the host answer 502 on every
 * path, and the deploy would still say « ready » — so the assembly stops, said, instead.
 * @param policy - the policy
 * @returns the same policy
 * @throws {Error} when it is longer than `MAX_POLICY_HEADER`
 */
export function policyHeader(policy: string): string {
  if (policy.length > MAX_POLICY_HEADER) {
    throw new Error(
      `[Site] the Content-Security-Policy header is ${String(policy.length)} characters, over ${String(MAX_POLICY_HEADER)}: the host would refuse every response`
    )
  }
  return policy
}

/**
 * A page's own policy: its scripts from the site's origin, and its inline scripts one by one by their hash — the
 * scripts of this page alone. With the domain's (`domainPolicy`), the effective rule is: the origin, plus these hashes.
 * @param hashes - the page's inline scripts' sources (`inlineScriptHashes`)
 * @returns the policy, for a `<meta http-equiv>`
 */
export function pagePolicy(hashes: readonly string[]): string {
  return `script-src ${["'self'", ...hashes].join(' ')}`
}

/** A page's `<head>` opening tag, else its `<html>` one. */
const HEAD_OPENING = /<head(?:\s[^>]*)?>/i
const HTML_OPENING = /<html(?:\s[^>]*)?>/i
/** A `<meta charset>` right where the policy would go — kept first: a browser looks for it in the first 1 024 bytes. */
const CHARSET_FIRST = /^\s*<meta\s+charset=[^>]*>/i

/**
 * A page with its own policy laid at the top of its `<head>`, before any script — a `<meta>` policy governs only what
 * the parser meets after it — and after its `<meta charset>` if the head opens with one, which must stay within the
 * page's first 1 024 bytes. A page without a `<head>` gets it after `<html>`, else at its start: the parser opens the
 * head there. The page's scripts are untouched, so their hashes are those it lists.
 * @param html - the page as built
 * @returns the page with its `<meta http-equiv="Content-Security-Policy">`
 */
export function withPagePolicy(html: string): string {
  const meta = `<meta http-equiv="Content-Security-Policy" content="${pagePolicy(inlineScriptHashes(html))}">`
  const opening = HEAD_OPENING.exec(html) ?? HTML_OPENING.exec(html)
  let at = opening ? opening.index + opening[0].length : 0
  at += CHARSET_FIRST.exec(html.slice(at))?.[0].length ?? 0
  return html.slice(0, at) + meta + html.slice(at)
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
 * included, has that one header policy and no other; each page adds its own in a `<meta>` (`withPagePolicy`) —, then
 * the atlas's caching rules under `/atlas`, then the site's fingerprinted assets cached for good.
 * @param atlas - the atlas's rules, its paths from its own base, no policy among them
 * @returns the file
 * @throws {Error} when the policy header would pass `MAX_POLICY_HEADER` (`policyHeader`)
 */
export function headersFile(atlas: string): string {
  const policy = policyHeader(domainPolicy())
  return [
    '# Assembled by packages/site/deploy/assemble.ts (ATLAS-615) — written at each build, never by hand.',
    '',
    '# — the domain: one policy for every path; each page lists its own inline scripts in a <meta> —',
    '/*',
    `  Content-Security-Policy: ${policy}`,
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
 * every HTML page given its own policy (`withPagePolicy`), `_headers` and `_redirects` written. **A build missing is refused**: a site
 * without its map, or a map without its site, is never deployed.
 * @param paths - the two builds, the atlas's rules and the folder to write
 * @param paths.siteBuild
 * @param paths.atlasBuild
 * @param paths.atlasHeaders
 * @param paths.out
 * @returns the number of HTML files — the site's and the atlas's page — given their own policy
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
  // **Every** HTML file of the folder gets its own policy — the site's pages, the atlas's page (its inline script draws
  // the loading screen's pictures since ATLAS-523, `packages/atlas/bake/loadingShell.tsx`), and any page a build adds
  // later: the header's `'unsafe-inline'` relies on it, and a page left without its `<meta>` would run any inline script.
  const pages = readdirSync(out, { recursive: true, encoding: 'utf8' }).filter((file) =>
    file.endsWith('.html')
  )
  for (const file of pages) {
    const path = join(out, file)
    writeFileSync(path, withPagePolicy(readFileSync(path, 'utf8')))
  }
  writeFileSync(join(out, '_headers'), headersFile(readFileSync(atlasHeaders, 'utf8')))
  writeFileSync(join(out, '_redirects'), REDIRECTS)
  return pages.length
}

/* Run as a script, from anywhere: the paths from the repository's root. */
if (import.meta.main) {
  const root = fileURLToPath(new URL('../../../', import.meta.url))
  const paths = defaultPaths(root)
  const count = assemble(paths)
  console.warn(
    `[Site] deploy folder assembled: ${relative(root, paths.out)}, ${String(count)} pages given their own script policy`
  )
}
