/**
 * The banner's warm-up (ATLAS-611): what a hover would otherwise wait for, prepared ahead in small pieces while the
 * page is idle — the scheduler handed in (`app/pageIdle`), so a test runs the pieces one by one.
 */

import { FINIALS } from './meshes/finials'

import type { ReadYear } from './bannerYear'
import type { FinialName } from './meshes/finials'
import type { TerritoryBanner } from './territoryBanner'
import type { RegionSet } from '@europe-historical-atlas/core/data/regionSource'

/** Run something when the page has time — the page's idle moments (`app/pageIdle`), or a test's queue. */
export type Idle = (run: () => void) => void

/** The pieces of warm-up run in one idle moment, at most: each is a model or a centre, a few milliseconds at most. */
export const WARM_PIECES = 4

/**
 * Prepare ahead what a hover would otherwise wait for (the dev, 2026-12-01: *"it must be immediate"*): every
 * finial's banner, up to 150 ms each the first time, and the centre of every territory at every level of the year,
 * 30 ms at most each and 0.8 s in all for 1100 — measured — in small pieces when the page is idle.
 * @param banner - the banner, whose models are built
 * @param year - the year's reading and its regions
 * @param year.read - its territories and homage
 * @param year.regions - its regions, whose territories are the territories to centre
 * @param run - the scheduler, and whether the warm-up is still wanted
 * @param run.idle - runs a piece when the page has time
 * @param run.wanted - `false` once the layer is gone or another year is read
 */
export function warmUp(
  banner: Pick<TerritoryBanner, 'prepare'>,
  year: { read: ReadYear; regions: RegionSet },
  run: { idle: Idle; wanted: () => boolean }
): void {
  const { locator, homage } = year.read
  const pieces: (() => void)[] = (Object.keys(FINIALS) as FinialName[]).map((finial) => () => {
    banner.prepare(finial)
  })
  for (let level = 0; level <= homage.deepest; level++) {
    const shown = new Set(
      year.regions.regions.flatMap(({ territoryId }) =>
        territoryId === undefined ? [] : [homage.ancestorAt(territoryId, level)]
      )
    )
    for (const id of shown) pieces.push(() => locator.centreOf(id, level))
  }
  const next = (): void => {
    if (!run.wanted()) return
    for (const piece of pieces.splice(0, WARM_PIECES)) piece()
    if (pieces.length > 0) run.idle(next)
  }
  run.idle(next)
}
