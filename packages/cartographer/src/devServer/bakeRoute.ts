/**
 * The route the dev server's « Générer la texture » endpoint is mounted on (ATLAS-598) — the one contract the browser
 * and the server share. A module of its own, importing nothing, as `yearWriteRoute.ts`.
 */
export const YEAR_BAKE_ROUTE = '/__bake'
