import { describe, expect, it, vi } from 'vitest'

import { homageLevels } from '@europe-historical-atlas/core/data/homageLevels'
import { createTerritoryLocator } from '@europe-historical-atlas/core/data/territoryAt'

import { FINIALS } from './meshes/finials'
import { franceYear } from './testing/franceYear'
import { WARM_PIECES, warmUp } from './warmUp'

import type { ReadYear } from './bannerYear'
import type { RegionSet } from '@europe-historical-atlas/core/data/regionSource'

/**
 * The year read as the banner reads it, its centres counted.
 * @returns the year, its regions, and the centres asked
 */
function readFrance(): { read: ReadYear; regions: RegionSet; centres: string[] } {
  const regions = franceYear()
  const territories = regions.authored?.year.registry.territories ?? []
  const homage = homageLevels(territories)
  const locator = createTerritoryLocator({ regions: regions.regions, homage, aspect: 1 })
  const centres: string[] = []
  const counted = {
    ...locator,
    centreOf: (id: string, level: number) => {
      centres.push(`${id}@${String(level)}`)
      return locator.centreOf(id, level)
    },
  }
  return { read: { locator: counted, peoples: [], homage }, regions, centres }
}

describe('warmUp', () => {
  describe('happy path', () => {
    it('builds every finial’s banner, then centres every territory at every level, a few pieces at a time', () => {
      const queue: (() => void)[] = []
      const prepare = vi.fn()
      const { read, regions, centres } = readFrance()
      warmUp({ prepare }, { read, regions }, { idle: (run) => queue.push(run), wanted: () => true })
      // Nothing runs before the page has time.
      expect(prepare).not.toHaveBeenCalled()
      queue.shift()?.()
      expect(prepare).toHaveBeenCalledTimes(WARM_PIECES)
      while (queue.length > 0) queue.shift()?.()
      expect(prepare).toHaveBeenCalledTimes(Object.keys(FINIALS).length)
      // From afar the realm is France alone; close up, France and Aquitaine.
      expect(centres).toEqual(['fr-couronne@0', 'fr-couronne@1', 'aquitaine@1'])
    })
  })

  describe('variants', () => {
    it('stops at the next piece once it is no longer wanted', () => {
      const queue: (() => void)[] = []
      const prepare = vi.fn()
      let wanted = true
      const { read, regions } = readFrance()
      warmUp(
        { prepare },
        { read, regions },
        { idle: (run) => queue.push(run), wanted: () => wanted }
      )
      queue.shift()?.()
      wanted = false
      queue.shift()?.()
      expect(prepare).toHaveBeenCalledTimes(WARM_PIECES)
      expect(queue).toHaveLength(0)
    })
  })

  // L3, L4: N/A — it prepares what the year already read holds; a centre the year lacks is `null`, asked for nothing.
  // L5: N/A — a year of no region still builds the finials, the same path.
})
