/**
 * How a year's overlaps are laid on the relief as hatches (ATLAS-399), and when: with the fills and the tribes, on the
 * same relief and the same texture (`rebuildFills`, which has disposed the last).
 */

import { hatchStripeWorld } from '@europe-historical-atlas/core/data/hatchStripes'
import { homageLevels } from '@europe-historical-atlas/core/data/homageLevels'
import { BAND_REACH_KM } from '@europe-historical-atlas/core/data/vassalBand'
import { hatchBuffers } from '@europe-historical-atlas/core/pipeline/hatchBuffers'

import { landTexturesOf } from '../../landMask'
import { releaseAfterUpload } from '../../layers/releaseAfterUpload'
import { meshNodeHeights, meshWorldDepth } from '../../relief/reliefMesh'
import { WORLD_WIDTH } from '../../world'

import { createHatchLayer } from './hatchLayer'

import type { LayerContext } from '../../layers/layerContext'

/**
 * Lay the year's hatches on the relief.
 * @param context - the layers and what they read; the fills' preconditions already checked
 * @param grid - the relief's subdivision
 * @param grid.segX - cells across
 * @param grid.segY - cells down
 * @returns nothing
 */
export function rebuildHatches(context: LayerContext, grid: { segX: number; segY: number }): void {
  const { scene, dev, sources, handles } = context
  const authored = sources.regionSet?.authored
  const relief = handles.relief
  const texture = handles.texture
  // A year with no overlap draws none — the common case, not a refusal.
  if (sources.hatches.length === 0 || !authored || !relief || !texture || !sources.heightmap) return
  const bounds = authored.bbox
  const worldDepth = meshWorldDepth(sources.heightmap.meta, WORLD_WIDTH)
  const arrays = hatchBuffers(
    sources.hatches,
    { grid, nodes: meshNodeHeights(relief), worldWidth: WORLD_WIDTH, worldDepth },
    (message) => {
      console.warn(message)
    },
    { bounds, reachKm: BAND_REACH_KM, homage: homageLevels(authored.year.registry.territories) }
  )
  handles.hatches = createHatchLayer({
    arrays,
    worldWidth: WORLD_WIDTH,
    worldDepth,
    stripeWorld: hatchStripeWorld(bounds, WORLD_WIDTH),
    map: texture,
    land: landTexturesOf(context),
    mode: dev.texture.politicalMode,
    strength: dev.texture.politicalStrength,
  })
  handles.hatches.object.scale.setY(relief.scale.y)
  scene.add(handles.hatches.object)
  releaseAfterUpload(handles.hatches.object)
}
