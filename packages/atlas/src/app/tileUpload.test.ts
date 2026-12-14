import { DataArrayTexture, Texture, Vector3 } from 'three'
import { describe, expect, it, vi } from 'vitest'

import { fakeTile } from '../scene/political/imageTiles/testing/tileStandIns'

import { tileUpload } from './tileUpload'

import type { TileCopyRenderer } from './tileUpload'

/**
 * A renderer that records its copies, or refuses them.
 * @param refuse - whether the copy throws
 * @returns the renderer and its copies
 */
function renderer(refuse = false) {
  const copies: { source: Texture; target: DataArrayTexture; region: null; at: Vector3 }[] = []
  const copy: TileCopyRenderer = {
    copyTextureToTexture: (source, target, region, at) => {
      copies.push({ source, target, region, at })
      if (refuse) throw new Error('the GPU said no')
    },
  }
  return { copy, copies }
}

describe('tileUpload', () => {
  describe('happy path', () => {
    it('copies the whole picture into the layer asked, then lets the picture go', () => {
      const { copy, copies } = renderer()
      const tiles = new DataArrayTexture(null, 4, 4, 8)
      const image = fakeTile()
      tileUpload(copy)(tiles, 5, image)
      const [sent] = copies
      expect([sent?.target, sent?.region, sent?.at.toArray(), sent?.source.image]).toEqual([
        tiles,
        null,
        [0, 0, 5],
        image,
      ])
      expect(image.close.mock.calls).toHaveLength(1)
    })
  })

  describe('variants', () => {
    it('frees the wrapper the picture was copied through', () => {
      const { copy, copies } = renderer()
      tileUpload(copy)(new DataArrayTexture(null, 4, 4, 1), 0, fakeTile())
      const disposed = vi.fn()
      // A second copy, its wrapper watched before it is freed.
      const watching: TileCopyRenderer = {
        copyTextureToTexture: (source, ...rest) => {
          source.addEventListener('dispose', disposed)
          copy.copyTextureToTexture(source, ...rest)
        },
      }
      tileUpload(watching)(new DataArrayTexture(null, 4, 4, 1), 0, fakeTile())
      expect([copies.length, disposed.mock.calls.length]).toEqual([2, 1])
    })
  })

  // L3: N/A — the upload refuses nothing itself; a picture of the wrong size is the store's to refuse.

  describe('unmanaged errors', () => {
    // Review QUAL-002: a copy that throws still lets the picture go, and says the failure.
    it('lets the picture go and throws on when the copy fails', () => {
      const image = fakeTile()
      expect(() => {
        tileUpload(renderer(true).copy)(new DataArrayTexture(null, 4, 4, 1), 0, image)
      }).toThrow('the GPU said no')
      expect(image.close.mock.calls).toHaveLength(1)
    })
  })

  // L5: N/A — one call, one picture; the layer's bounds are the store's.
})
