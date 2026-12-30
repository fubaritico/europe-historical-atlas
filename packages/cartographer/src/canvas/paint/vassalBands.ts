import { isUnfilled } from '@europe-historical-atlas/core/data/tribes'
import {
  BAND_REACH_KM,
  SOVEREIGN_BAND_SHADE,
  SOVEREIGN_BAND_WIDTH_KM,
  VASSAL_BAND_REACH_KM,
  VASSAL_BAND_SHADE,
  VASSAL_BAND_WIDTH_KM,
  bandShadeAt,
} from '@europe-historical-atlas/core/data/vassalBand'
import { paddedBox, signedDistanceField } from '@europe-historical-atlas/core/geo/signedDistance'

import { claimsInPaintOrder } from './scene'
import { flattenRings, pixelBoxOf, ringsOnGrid } from './tribeFeathers'

import type { FeatherSignature, GridProjection, TribeFeatherRaster } from './tribeFeathers'
import type { BackdropFrame } from '../../viewport/projection'
import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import type { GridPoint } from '@europe-historical-atlas/core/geo/signedDistance'

/**
 * Each territory's band as an image — the Cartographer's half of ATLAS-398, the same look as the atlas
 * (`core/data/vassalBand`): its colour darkened from its outline inwards in a gradient (ATLAS-597), its plain colour
 * deeper, as Illustrator's inner offset path.
 *
 * **The image is a grey multiplied over the fill, its edge left to the vector** (CARTO-602): the painter lays the fill
 * blended on the relief, then this image in `multiply`, clipped by the territory's own outline (`paintFills`) — the blend
 * darkened by the shade, as the atlas's shader does it, and the fill's edge as exact as every other fill's; only the
 * band's inner edge comes from the image, one pixel per backdrop pixel, as a tribe's band does. Each pixel's shade is
 * {@link bandShade} of the
 * signed distance at its centre (`core/geo/signedDistance`), the very rule and distance the atlas's shader reads — so
 * the two applications draw the band alike, in kilometres on the ground, at every latitude.
 *
 * **Every territory filled is banded, at every zoom** (CARTO-602, the dev, 2026-11-30: *"exactement les mêmes règles … de
 * bande"*): a vassal at `VASSAL_BAND_SHADE` over `VASSAL_BAND_WIDTH_KM`, a sovereign at `SOVEREIGN_BAND_SHADE` over
 * `SOVEREIGN_BAND_WIDTH_KM`, as the atlas draws them at its closest zoom; a tribe keeps its own band. The Cartographer
 * shows every territory in its own colour, so the band the atlas reveals by zoom is always revealed here.
 *
 * **Pure** — rings in, pixels out: the canvas that makes an image of them is the cache's collaborator
 * (`canvas/vassalBandCache`).
 */

/** One vassal's band, before it is measured: which claim, what it reads, and how to measure it. */
export interface VassalBandPlan {
  /** The vassal's id. */
  territory: string
  /** The claim the band fills — the document's own object, which the scene matches its fill by. */
  claim: YearDocument['claims'][number]
  /** What its raster reads: its colour and its rings on the grid. */
  signature: FeatherSignature
  /**
   * Measure it.
   * @returns the raster, or `null` for rings with no point, a box with no pixel, or a distance that is not a number
   *   (said once)
   */
  raster: () => TribeFeatherRaster | null
}

/**
 * Say that a vassal's band is not a number, once per raster — the vassal is then filled whole, never drawn with an
 * alpha of nought (a NaN read as `0` would erase its fill silently).
 * @param territory - the vassal, its id and name
 * @param territory.id - its id
 * @param territory.name - its name
 */
function sayNotANumber(territory: { id: string; name: string }): void {
  console.error(
    `[Cartographer] The band of the vassal "${territory.name}" (${territory.id}) is not a number — it is filled whole.`
  )
}

/** How a territory's band looks: how dark on its outline, how wide, how deep the distance is measured. */
export interface BandLook {
  /** What its colour is multiplied by on its outline. */
  shade: number
  /** Where the gradient runs out, km. */
  widthKm: number
  /** How deep the distance is computed, km — past the width. */
  reachKm: number
}

/** A vassal's band, as the atlas draws it. */
export const VASSAL_BAND_LOOK: BandLook = {
  shade: VASSAL_BAND_SHADE,
  widthKm: VASSAL_BAND_WIDTH_KM,
  reachKm: VASSAL_BAND_REACH_KM,
}

/** A sovereign's band, as the atlas draws it at its closest zoom. */
export const SOVEREIGN_BAND_LOOK: BandLook = {
  shade: SOVEREIGN_BAND_SHADE,
  widthKm: SOVEREIGN_BAND_WIDTH_KM,
  reachKm: BAND_REACH_KM,
}

/**
 * A band's gradient in a look: core's one formula (`bandShadeAt`), so a sovereign's reads as the atlas's shader reads it.
 * @param signedKm - the distance to the outline, km, negative inside
 * @param look - the band's look
 * @returns the multiplier of the colour; NaN for a NaN distance
 */
export function bandShade(signedKm: number, look: BandLook): number {
  return bandShadeAt(look.shade, signedKm, look.widthKm)
}

/**
 * One territory's band over its box, in whole backdrop pixels, one more on each side so the outline's own pixels are in.
 * @param territory - the territory, named in a refusal
 * @param territory.id - its id
 * @param territory.name - its name
 * @param rings - its rings, on the backdrop's grid
 * @param frame - the backdrop's coordinate system
 * @param look - its band's look, a vassal's or a sovereign's
 * @returns the raster, or `null` for rings with no point, a box with no pixel, or a band that is not a number
 */
export function vassalBandRaster(
  territory: { id: string; name: string },
  rings: readonly (readonly GridPoint[])[],
  frame: BackdropFrame,
  look: BandLook = VASSAL_BAND_LOOK
): TribeFeatherRaster | null {
  const { width: W, height: H } = frame.size
  // The rings' own box: a band stays inside the outline, so nothing past it is measured.
  const grid = paddedBox(rings, frame.bounds, 0)
  if (grid === null) return null
  if (![grid.u0, grid.v0, grid.u1, grid.v1].every(Number.isFinite)) {
    sayNotANumber(territory)
    return null
  }
  const box = pixelBoxOf(grid, frame)
  if (box === null) return null
  const distance = signedDistanceField(rings, frame.bounds, look.reachKm)
  const pixels = new Uint8ClampedArray(box.width * box.height * 4)
  for (let row = 0; row < box.height; row++) {
    const v = (box.y + row + 0.5) / H
    for (let col = 0; col < box.width; col++) {
      const shade = bandShade(distance((box.x + col + 0.5) / W, v), look)
      if (Number.isNaN(shade)) {
        sayNotANumber(territory)
        return null
      }
      const at = 4 * (row * box.width + col)
      // The shade as a grey, laid in `multiply` over the blended fill (CARTO-602): the result times the shade, as the
      // atlas's shader darkens the tint once it is blended on the relief (`tinted *= bandShade`).
      const grey = Math.round(255 * shade)
      pixels[at] = grey
      pixels[at + 1] = grey
      pixels[at + 2] = grey
      pixels[at + 3] = 255
    }
  }
  return { box, pixels }
}

/**
 * Every territory's band, in painting order — one plan per claim of a territory filled (not a tribe, which keeps its own
 * band), a vassal's look or a sovereign's by its suzerain, nothing measured yet. A claim whose territory has no colour is skipped, as its fill is (`projectedFills`).
 * @param document - the document to read
 * @param colours - each territory's colour, by id
 * @param frame - the backdrop's coordinate system
 * @param projection - where an anchor falls on the grid, kept across versions by the caller
 * @returns the plans, back to front
 */
export function vassalBandPlans(
  document: YearDocument,
  colours: ReadonlyMap<string, string>,
  frame: BackdropFrame,
  projection: GridProjection
): VassalBandPlan[] {
  const byId = new Map(document.territories.map((territory) => [territory.id, territory]))
  const out: VassalBandPlan[] = []
  for (const claim of claimsInPaintOrder(document)) {
    const colour = colours.get(claim.territory)
    const vassal = byId.get(claim.territory)
    if (colour === undefined || vassal === undefined || isUnfilled(vassal)) continue
    const look = vassal.suzerain === null ? SOVEREIGN_BAND_LOOK : VASSAL_BAND_LOOK
    const rings = ringsOnGrid(claim.rings, document.anchors, projection)
    const named = { id: vassal.id, name: vassal.name }
    out.push({
      territory: claim.territory,
      claim,
      // A grey since CARTO-602: no colour in its signature, so a territory recoloured keeps its band; its look is its mode.
      signature: {
        colour: '',
        mode: look === SOVEREIGN_BAND_LOOK ? 'sovereign-band' : 'vassal-band',
        numbers: flattenRings([rings]),
      },
      raster: () => vassalBandRaster(named, rings, frame, look),
    })
  }
  return out
}
