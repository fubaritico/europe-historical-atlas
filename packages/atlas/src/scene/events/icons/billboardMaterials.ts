/**
 * The materials of the icons' flat drawings (`billboards`), shared: one per kind for the map seen from afar — each rasterised once, however many icons show it. Unlit and see-through, as a
 * sprite's are, and writing no depth. The halos have their own material (`light/haloSquares`).
 */

import { LinearFilter, MeshBasicMaterial } from 'three'

import { eventIconSvg } from '@europe-historical-atlas/core/data/eventIcons/flat/eventIconSvg'

import type { EventIconKind } from '@europe-historical-atlas/core/data/eventIcons/kinds'
import type { Texture } from 'three'

/** Rasterise an SVG into a texture — `svgToTexture` on the map, a stub in the tests. */
export type LoadSvgTexture = (svg: string) => Texture

/** The flat drawings' materials, shared: one per kind. */
export interface BillboardMaterials {
  /**
   * Fade the flat drawings, all kinds at once.
   * @param opacity - 0 gone, 1 solid
   * @returns nothing
   */
  setFlatOpacity: (opacity: number) => void
  /**
   * The flat drawing of a kind, rasterised the first time it is asked for.
   * @param kind - which icon
   * @returns its material
   */
  flat: (kind: EventIconKind) => MeshBasicMaterial
  /** Free every texture and material. */
  dispose(): void
}

/**
 * A material that draws a texture as a sprite does: unlit, see-through, writing no depth — and sharp from afar.
 * @param map - the texture, which is set to be read without mipmaps
 * @returns the material
 */
function spriteLike(map: Texture): MeshBasicMaterial {
  // Read at its own pixels, with no smaller copies blended in: drawn 128 wide and shown at 20 to 40, a drawing read
  // through its mipmaps had every edge softened (the dev, 2026-11-17, of the flat drawings from afar: « le flou est
  // gênant », then « là, c'est bon, c'est net »). The cities' names are read the same way, for the same reason.
  map.generateMipmaps = false
  map.minFilter = LinearFilter
  return new MeshBasicMaterial({ map, transparent: true, depthWrite: false })
}

/**
 * The squares' materials.
 * @param loadTexture - how a flat icon's SVG becomes a texture
 * @returns them, built as they are asked for
 */
export function billboardMaterials(loadTexture: LoadSvgTexture): BillboardMaterials {
  // The flat drawings, one per kind, made as they are asked for.
  const flats = new Map<EventIconKind, MeshBasicMaterial>()
  return {
    setFlatOpacity(opacity: number): void {
      for (const material of flats.values()) material.opacity = opacity
    },
    flat(kind: EventIconKind): MeshBasicMaterial {
      let material = flats.get(kind)
      if (material === undefined) {
        // The first icon of this kind: its drawing rasterised once, then shared by every icon of the kind.
        material = spriteLike(loadTexture(eventIconSvg(kind)))
        flats.set(kind, material)
      }
      return material
    },
    dispose(): void {
      for (const material of flats.values()) {
        material.map?.dispose()
        material.dispose()
      }
    },
  }
}
