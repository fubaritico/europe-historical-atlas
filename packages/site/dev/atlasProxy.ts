/**
 * The site's dev server sending `/atlas` to the atlas's (ATLAS-615, step 4, `files/plans/atlas/site-routing.md`): its
 * route, its target and its one rewrite — here, apart from `vite.config.ts`, so they are tested. Local and free of
 * imports: Vite bundles its config with bare imports left external.
 */

/** The requests sent to the atlas: `/atlas`, alone, under a query, or with anything under it — never `/atlasfoo`. */
export const ATLAS_ROUTE = '^/atlas(?=[/?]|$)'

/** The atlas's dev server: its fixed port (`packages/atlas/vite.config.ts`), the two kept in step by hand. */
export const ATLAS_DEV_SERVER = 'http://localhost:5173'

/**
 * Where the atlas's dev server answers: {@link ATLAS_DEV_SERVER}, or `ATLAS_DEV_URL` — an atlas started on another
 * port (`pnpm dev -- --port 5273`), a trial beside the dev's own servers.
 * @param env - the process's environment
 * @returns the target's origin
 */
export function atlasDevTarget(env: Readonly<Record<string, string | undefined>>): string {
  return env.ATLAS_DEV_URL ?? ATLAS_DEV_SERVER
}

/**
 * A request's path as the atlas's server takes it: `/atlas` is its page, as Netlify serves it on the site, and that
 * server knows only `/atlas/`; the rest as it came, its query kept.
 * @param url - the request's path, its query included
 * @returns the path to send
 */
export function atlasPath(url: string): string {
  return url.replace(/^\/atlas(?=\?|$)/, '/atlas/')
}
