/**
 * **An image tile sent to its layer on the GPU as the browser decoded it** (`files/plans/atlas/image-tiles.md`, the
 * dev, 2026-12-14): the page decodes nothing and keeps no copy — the picture goes from the browser's decoder to a layer
 * of the tiles' texture (`scene/political/imageTiles/tileCache`), by three's own copy (`WebGLRenderer
 * .copyTextureToTexture`, three r186: a source never uploaded is written with `texSubImage3D` into the layer asked).
 *
 * A tile's pixels carry nothing in their alpha, which is full: a browser that multiplies the colour by the alpha
 * (Safari, measured on the dev's Mac) leaves them as they are.
 */

import { Texture, Vector3 } from 'three'

import type { TileImage } from '../scene/political/imageTiles/tileCache'
import type { DataArrayTexture } from 'three'

/** The slice of the renderer an upload uses — a real `WebGLRenderer` has it; a test stands one up. */
export interface TileCopyRenderer {
  /**
   * Copy a texture into another, at a position — here, the whole of a picture into a layer.
   * @param source - the picture, wrapped
   * @param target - the tiles' texture
   * @param region - the part of the source, `null` for all of it
   * @param at - where in the target: the layer on `z`
   */
  copyTextureToTexture(source: Texture, target: DataArrayTexture, region: null, at: Vector3): void
}

/**
 * How a tile is sent to a layer of the tiles' texture.
 * @param renderer - the map's renderer
 * @returns the upload: the picture is let go once sent
 */
export function tileUpload(
  renderer: TileCopyRenderer
): (tiles: DataArrayTexture, layer: number, image: TileImage) => void {
  return (tiles, layer, image) => {
    const source = new Texture(image)
    try {
      // The texture's own flags are the target's (three reads `flipY` and `premultiplyAlpha` off it): rows from the
      // top, nothing multiplied — as the build wrote them.
      renderer.copyTextureToTexture(source, tiles, null, new Vector3(0, 0, layer))
    } finally {
      // Sent or not, the wrapper and the picture are let go (review QUAL-002).
      source.dispose()
      image.close()
    }
  }
}
