import { index, route } from '@react-router/dev/routes'

import type { RouteConfig } from '@react-router/dev/routes'

/**
 * The site's pages, at the paths of the site's bar (`@europe-historical-atlas/ui`'s `SITE_PATHS`; `routes.test.ts` holds
 * the two in step — this file is read by React Router's build in Node, so it names the paths rather than import the
 * interface). Under Sources, the pages of sources (ATLAS-678): a year's, and each list of its cities — their addresses
 * are `sources/sourcePaths.ts`'s. The map is no route: it is the atlas's own page, at `/atlas`.
 */
export default [
  index('routes/home.tsx'),
  route('sources', 'routes/sources.tsx'),
  route('sources/oeuvre/:work', 'routes/sourcesWork.tsx'),
  route('sources/:year', 'routes/sourcesYear.tsx'),
  route('sources/:year/ouvrages', 'routes/sourcesWorks.tsx'),
  route('sources/:year/contradictions/:page?', 'routes/sourcesContradictions.tsx'),
  route('sources/:year/vassaux/:page?', 'routes/sourcesVassals.tsx'),
  route('sources/:year/villes/*', 'routes/sourcesCities.tsx'),
  route('contribuer', 'routes/contribute.tsx'),
  route('a-propos', 'routes/about.tsx'),
  route('mentions-legales', 'routes/legal.tsx'),
] satisfies RouteConfig
