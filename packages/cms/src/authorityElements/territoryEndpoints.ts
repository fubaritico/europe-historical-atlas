import { attachEndpoints } from '../attach/attachHandler'

import { attachCitiesUnder } from './attachCitiesUnder'

/** The route of the cities under a territory's authority: `POST /api/territories/:id/cities` (CMS-777). */
export const territoryEndpoints = attachEndpoints(attachCitiesUnder)
