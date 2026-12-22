import { attachEndpoints } from '../attach/attachHandler'

import { attachCities } from './attachCities'

/** The route of a title's cities: `POST /api/titles/:id/cities` (CMS-507). */
export const titleEndpoints = attachEndpoints(attachCities)
