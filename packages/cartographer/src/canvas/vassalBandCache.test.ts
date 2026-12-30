import { describe, expect, it, vi } from 'vitest'

import { moveAnchors } from '@europe-historical-atlas/core/editor/documentEdits'
import { sharedBorderDocument } from '@europe-historical-atlas/core/editor/documentFixtures'

import { TEST_BACKDROP_FRAME } from '../viewport/testFrame'

import { createVassalBandCache } from './vassalBandCache'

import type { RasterToImage } from './tribeFeatherCache'
import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'

/** The Empire made a vassal of France. */
const withVassal = (): YearDocument => {
  const doc = sharedBorderDocument()
  const hre = doc.territories.find((territory) => territory.id === 'hre')
  if (hre) hre.suzerain = 'fr-couronne'
  return doc
}

const COLOURS = new Map([
  ['fr-couronne', '#aa0000'],
  ['hre', '#204060'],
])

/**
 * A cache whose images are stand-ins, counting how many it makes.
 * @returns the cache and the counter
 */
function counting(): {
  cache: ReturnType<typeof createVassalBandCache>
  toImage: ReturnType<typeof vi.fn<RasterToImage>>
} {
  const toImage = vi.fn<RasterToImage>(() => ({}) as CanvasImageSource)
  return { cache: createVassalBandCache(TEST_BACKDROP_FRAME, toImage), toImage }
}

/**
 * A document's claim of a territory.
 * @param doc - the document
 * @param territory - the territory's id
 * @returns its claim
 */
function claimOf(doc: YearDocument, territory: string): YearDocument['claims'][number] {
  const claim = doc.claims.find((each) => each.territory === territory)
  if (claim === undefined) throw new Error(`test: the claim of ${territory}`)
  return claim
}

describe('createVassalBandCache', () => {
  describe('happy path', () => {
    // CARTO-602: every territory filled is banded, the sovereign as the vassal.
    it('makes one image per claim of a territory filled, by the claim it fills', () => {
      const { cache, toImage } = counting()
      const doc = withVassal()
      const bands = cache.bandsOf(doc, 1, COLOURS)
      expect(new Set(bands.keys())).toEqual(
        new Set([claimOf(doc, 'fr-couronne'), claimOf(doc, 'hre')])
      )
      const boxes = toImage.mock.calls.map(([raster]) => raster.box)
      expect(boxes).toContainEqual(bands.get(claimOf(doc, 'hre'))?.box)
      expect(boxes).toContainEqual(bands.get(claimOf(doc, 'fr-couronne'))?.box)
    })
  })

  describe('variants', () => {
    it('hands back the same map, made once, for repaints at one version', () => {
      const { cache, toImage } = counting()
      const doc = withVassal()
      const first = cache.bandsOf(doc, 4, COLOURS)
      for (let repaint = 0; repaint < 5; repaint++)
        expect(cache.bandsOf(doc, 4, COLOURS)).toBe(first)
      expect(toImage).toHaveBeenCalledTimes(2)
    })

    // An edit elsewhere must not measure the vassal again. Anchor 0 is France's alone.
    it('reuses the image when the edit touched nothing the territory reads, and makes it again when it did', () => {
      const { cache, toImage } = counting()
      const doc = withVassal()
      const claim = claimOf(doc, 'hre')
      const first = cache.bandsOf(doc, 4, COLOURS).get(claim)
      expect(toImage).toHaveBeenCalledTimes(2)
      moveAnchors(doc, [{ index: 0, to: [-0.5, 48] }])
      expect(cache.bandsOf(doc, 5, COLOURS).get(claim)).toBe(first)
      // France's own band, measured again: the one image made.
      expect(toImage).toHaveBeenCalledTimes(3)
      // Anchor 4 is the Empire's eastern corner.
      moveAnchors(doc, [{ index: 4, to: [4.5, 48] }])
      expect(cache.bandsOf(doc, 6, COLOURS).get(claim)).not.toBe(first)
      expect(toImage).toHaveBeenCalledTimes(4)
    })

    // The raster is a grey since CARTO-602: a colour changed leaves every band as it was.
    it('keeps the images when only a territory’s colour changes', () => {
      const { cache, toImage } = counting()
      const doc = withVassal()
      cache.bandsOf(doc, 1, COLOURS)
      cache.bandsOf(doc, 2, new Map([...COLOURS, ['hre', '#aa0000']]))
      expect(toImage).toHaveBeenCalledTimes(2)
    })
  })

  describe('managed errors', () => {
    it('answers an empty map for a year whose territories are all tribes', () => {
      const { cache, toImage } = counting()
      const doc = sharedBorderDocument()
      for (const territory of doc.territories) territory.rank = 'tribe'
      expect(cache.bandsOf(doc, 1, COLOURS).size).toBe(0)
      expect(toImage).not.toHaveBeenCalled()
    })
  })

  describe('unmanaged errors', () => {
    it('lets an image maker that throws throw, and asks again at the same version', () => {
      const toImage = vi.fn<RasterToImage>(() => {
        throw new Error('no canvas')
      })
      const cache = createVassalBandCache(TEST_BACKDROP_FRAME, toImage)
      const doc = withVassal()
      expect(() => cache.bandsOf(doc, 1, COLOURS)).toThrow(/no canvas/)
      expect(() => cache.bandsOf(doc, 1, COLOURS)).toThrow(/no canvas/)
      expect(toImage).toHaveBeenCalledTimes(2)
    })
  })

  describe('edge cases', () => {
    // Its look changes with its suzerain, so its image does.
    it('makes a new band for a vassal made sovereign again', () => {
      const { cache, toImage } = counting()
      const doc = withVassal()
      const claim = claimOf(doc, 'hre')
      const asVassal = cache.bandsOf(doc, 1, COLOURS).get(claim)
      const hre = doc.territories.find((territory) => territory.id === 'hre')
      if (hre) hre.suzerain = null
      const bands = cache.bandsOf(doc, 2, COLOURS)
      expect(bands.size).toBe(2)
      expect(bands.get(claim)).not.toBe(asVassal)
      expect(toImage).toHaveBeenCalledTimes(3)
    })
  })
})
