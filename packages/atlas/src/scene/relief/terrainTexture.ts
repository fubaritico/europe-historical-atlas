/**
 * The GPU side of the terrain bake: everything that knows about three.js, and nothing else.
 *
 * The pixels themselves come from `pipeline/terrainCompose`, which is deliberately three-free so a worker
 * can run it. Keep this file a wrapper — any logic added here is logic a worker can no longer reach.
 */

import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
  SRGBColorSpace,
  Texture,
  UnsignedByteType,
} from 'three'

/**
 * Wrap an already-composited RGBA buffer as a {@link DataTexture} ready to drop onto an unlit material's
 * `map`. This is the seam a worker bake returns through: the worker produces the bytes, the renderer owns
 * the texture. `flipY` is set so the buffer's north-first rows align with `PlaneGeometry` UVs.
 * @param rgba - the composited `RGBA` bytes, of length `width * height * 4`
 * @param width - the buffer's width in pixels
 * @param height - the buffer's height in pixels
 * @returns the terrain texture (sRGB, mipmapped); the caller disposes it
 */
export function wrapTerrainTexture(rgba: Uint8Array, width: number, height: number): DataTexture {
  // The bytes wrapped as an 8-bit RGBA texture, read as sRGB colour.
  const texture = new DataTexture(rgba, width, height, RGBAFormat, UnsignedByteType)
  texture.flipY = true // buffer row 0 = north; UV v=1 (north vertex) must sample it
  return sampledAsTerrain(texture)
}

/**
 * Wrap the bare terrain baked by the build (`bake/terrainImage.ts`) as a texture sampled exactly as
 * {@link wrapTerrainTexture}'s. The picture's rows are already south first: three uploads an `ImageBitmap` as it is
 * and ignores `flipY` (`WebGLTextures.js`), so none is set.
 *
 * **The picture is let go once on the GPU** — about 54 MB the page would hold for nothing, as the year's buffers are
 * (`known-issues/atlas.md`, the lost context): three calls `onUpdate` after the upload and its mipmaps; and when the
 * texture is disposed, uploaded or not (closing twice does nothing).
 * @param image - the decoded picture
 * @returns the terrain texture (sRGB, mipmapped); the caller disposes it
 */
export function wrapBareTerrainImage(image: ImageBitmap): Texture {
  const texture = new Texture(image)
  texture.flipY = false // the build wrote the rows south first: row 0 = v 0
  const release = (): void => {
    image.close()
  }
  texture.onUpdate = release
  texture.addEventListener('dispose', release)
  return sampledAsTerrain(texture)
}

/**
 * Set how the terrain is sampled, the same for a baked buffer and for the build's picture.
 * @param texture - the texture to set
 * @returns the same texture, marked for upload
 */
function sampledAsTerrain<T extends Texture>(texture: T): T {
  texture.colorSpace = SRGBColorSpace
  texture.magFilter = LinearFilter
  // Mipmapped minification: zoomed out, one screen pixel covers many texels, and sampling a single one
  // of them makes the grain and the coastline shimmer as the camera moves.
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  // The map is looked at from a low angle, where a mipmap chosen for the steepest axis blurs one
  // direction and aliases the other. three clamps this to whatever the GPU actually offers.
  texture.anisotropy = 16
  texture.needsUpdate = true
  return texture
}
