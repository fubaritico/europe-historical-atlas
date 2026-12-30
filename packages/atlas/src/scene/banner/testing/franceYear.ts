/**
 * The banner's tests' year: France and Aquitaine, its vassal, side by side on the grid, as the Cartographer drew them.
 */

import { franceAndAquitaine } from '@europe-historical-atlas/core/data/testing/authoredYearFixture'

import type { UvPoint } from '@europe-historical-atlas/core/data/coastlineSource'
import type { RegionSet } from '@europe-historical-atlas/core/data/regionSource'

/**
 * A rectangle's ring in grid coordinates.
 * @param u0 - its west edge
 * @param u1 - its east edge
 * @returns the ring, from north to south
 */
function band(u0: number, u1: number): UvPoint[] {
  return [
    { u: u0, v: 0 },
    { u: u1, v: 0 },
    { u: u1, v: 1 },
    { u: u0, v: 1 },
  ]
}

/**
 * France to the west of u = 0.5, Aquitaine, its vassal, to the east, as the Cartographer drew them.
 * @returns the year, made anew at each call
 */
export function franceYear(): RegionSet {
  return {
    year: 1100,
    regions: [
      {
        name: 'Reaume de France',
        subjectTo: null,
        partOf: null,
        territoryId: 'fr-couronne',
        rings: [band(0, 0.5)],
      },
      {
        name: 'Duché d’Aquitaine',
        subjectTo: null,
        partOf: null,
        territoryId: 'aquitaine',
        rings: [band(0.5, 1)],
      },
    ],
    authored: { year: franceAndAquitaine(), bbox: { west: 0, east: 2, south: 46, north: 48 } },
  }
}
