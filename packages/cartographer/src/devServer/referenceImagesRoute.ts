/**
 * The route the dev server's reference images endpoint is mounted on (CARTO-697) — the one contract the browser and the
 * server share. A module of its own, importing nothing, as `yearWriteRoute.ts` is: the application names the route without
 * pulling the endpoint's validation into its bundle.
 */
export const REFERENCE_IMAGES_ROUTE = '/__images'
