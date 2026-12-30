/**
 * The hatches' geometry (ATLAS-399): every piece of common ground cut on the relief's planes, as a fill is, its
 * vertices laid at the relief's height — each carrying the colours of the territories covering it and how many there are,
 * so the shader picks one per stripe.
 *
 * The cut and the laying are the fills' own (`cutYearFills`, `fillBuffers`), so a hatched piece covers exactly the ground
 * the two fills overlapped on. A handful of small pieces a year (25 in 1100), so it is cut where it is asked for.
 */

import { HATCH_MAX_COLOURS } from '../data/hatchStripes'

import { fillBuffers } from './fillBuffers'
import { cutYearFills } from './vassalBands'

import type { FillSurface } from './fillBuffers'
import type { FillBand } from './vassalBands'
import type { HomageLevels } from '../data/homageLevels'
import type { OverlapHatch } from '../data/overlapHatches'
import type { RgbColor } from '../utils/color'

/** What the hatches' bands are measured with: the fills' frame and reach, and the homage their pieces are joined by. */
export interface HatchBand extends FillBand {
  /** The year's homage: the block each territory is part of at a display level, and the deepest level. */
  readonly homage: Pick<HomageLevels, 'blockAt' | 'deepest'>
}

/** The hatches' geometry, ready to be wrapped in buffers. */
export interface HatchArrays {
  /** Each vertex's band depth — its piece's vassal's depth of homage, `0` for none (ATLAS-398) — one byte a vertex. */
  bandDepth: Uint8Array
  /**
   * One array per display level, level 0 first: each vertex's signed distance, km, to the outline of the pieces the same
   * realms contest there ({@link hatchGroups}). One level when no band is measured.
   */
  bandKm: Float32Array[]
  /** Three floats per vertex, in world space. */
  positions: Float32Array
  /** Three bytes per vertex for each of the {@link HATCH_MAX_COLOURS} colours, the first territory's first. */
  colours: Uint8Array[]
  /**
   * Four bytes per vertex, one per stripe: `255` where it is painted, `0` where its territory has no fill and the stripe is
   * left empty — the relief bare between the others' (CORE-486).
   */
  presence: Uint8Array
  /** How many colours take turns on each vertex's piece, `2` to {@link HATCH_MAX_COLOURS} — one byte a vertex. */
  counts: Uint8Array
  /** Three indices per triangle. */
  indices: Uint32Array
}

/**
 * Write one colour over a run of vertices, three bytes each.
 * @param bytes - the colour's buffer
 * @param colour - the colour
 * @param from - the first vertex
 * @param count - how many vertices
 */
function paint(bytes: Uint8Array, colour: RgbColor, from: number, count: number): void {
  for (let vertex = from; vertex < from + count; vertex++) {
    bytes[3 * vertex] = colour.r
    bytes[3 * vertex + 1] = colour.g
    bytes[3 * vertex + 2] = colour.b
  }
}

/**
 * Write a piece's stripes over its run of vertices: each painted one's colour, and which are painted — an empty stripe
 * keeps its colour and its presence at nought, so the shader lays nothing there (CORE-486).
 * @param buffers - the colours' buffers and the presence buffer
 * @param buffers.colours - one buffer per stripe, three bytes a vertex
 * @param buffers.presence - four bytes a vertex
 * @param taken - the piece's colours, {@link HATCH_MAX_COLOURS} at most, `null` for an empty stripe
 * @param from - the first vertex
 * @param count - how many vertices
 */
function paintStripes(
  buffers: { colours: Uint8Array[]; presence: Uint8Array },
  taken: readonly (RgbColor | null)[],
  from: number,
  count: number
): void {
  taken.forEach((colour, k) => {
    const bytes = buffers.colours[k]
    if (bytes === undefined || colour === null) return
    paint(bytes, colour, from, count)
    for (let vertex = from; vertex < from + count; vertex++)
      buffers.presence[HATCH_MAX_COLOURS * vertex + k] = 255
  })
}

/**
 * Who contests a piece at each display level: the territories covering it, each read as the block it is part of there,
 * the fills' own (`imageTiles.groupLevelsOf`).
 * Two pieces with one answer are measured against their outline together, so the limits between a suzerain's vassals
 * vanish from afar under the hatches as they do in the fills (ATLAS-603's rule).
 * @param territories - the territories covering the piece
 * @param homage - the year's homage read as levels
 * @returns one key per level, level 0 first; the territories' order does not change it
 */
export function hatchGroups(
  territories: readonly string[],
  homage: Pick<HomageLevels, 'blockAt' | 'deepest'>
): string[] {
  return Array.from({ length: homage.deepest + 1 }, (_, level) =>
    JSON.stringify([...new Set(territories.map((id) => homage.blockAt(id, level)))].sort())
  )
}

/**
 * Lay a year's hatches on the relief.
 * @param hatches - the pieces of common ground, in their territories' colours
 * @param surface - the relief they are laid on
 * @param warn - where a piece of more than {@link HATCH_MAX_COLOURS} territories is said: its first ones take turns
 * @param band - the frame, the reach and the homage the pieces are measured with — at each level against the outline of
 *   the pieces the same realms contest there, so a contested vassal's own outline once its colour is shown; `null`
 *   measures none
 * @returns the hatches' arrays
 */
export function hatchBuffers(
  hatches: readonly OverlapHatch[],
  surface: FillSurface,
  warn: (message: string) => void,
  band: HatchBand | null
): HatchArrays {
  const fills = cutYearFills(
    // Every piece measured: a sovereigns' piece wears the sovereigns' band, a vassal's the vassals' (the dev's trial).
    hatches.map(({ rings, territories }) =>
      band === null
        ? { rings }
        : { rings, banded: true, groups: hatchGroups(territories, band.homage) }
    ),
    surface.grid,
    band
  )
  // The fills' own laying, every piece in one placeholder tint, so the positions and indices are the fills' exactly.
  const placeholder = hatches.map(() => ({ r: 0, g: 0, b: 0 }))
  // As many levels of tints as of distances (`fillBuffers` refuses another count); with no hatch, each is empty.
  const levels = band === null ? 1 : band.homage.deepest + 1
  const { positions, indices, bandDepth, bandKm } = fillBuffers({
    ...surface,
    fills,
    tintLevels: Array.from({ length: levels }, () => placeholder),
    bandDepths: band === null ? hatches.map(() => 0) : hatches.map(({ bandDepth }) => bandDepth),
  })
  const vertices = positions.length / 3
  const colours = Array.from({ length: HATCH_MAX_COLOURS }, () => new Uint8Array(vertices * 3))
  const counts = new Uint8Array(vertices)
  const presence = new Uint8Array(vertices * HATCH_MAX_COLOURS)
  let at = 0
  hatches.forEach((hatch, i) => {
    // One fill per piece, cut from the pieces themselves: a missing one is a defect, never an empty run (review QUAL-002).
    const fill = fills[i]
    if (fill === undefined) throw new Error(`[atlas] hatch ${String(i)} was cut into no fill`)
    const run = Math.floor(fill.vertices.length / 2)
    if (hatch.colours.length > HATCH_MAX_COLOURS)
      warn(
        `[atlas] ${String(hatch.colours.length)} territories overlap on one piece (${hatch.territories.join(', ')}): only the first ${String(HATCH_MAX_COLOURS)} are striped`
      )
    const taken = hatch.colours.slice(0, HATCH_MAX_COLOURS)
    paintStripes({ colours, presence }, taken, at, run)
    counts.fill(taken.length, at, at + run)
    at += run
  })
  return { positions, colours, presence, counts, bandDepth, bandKm, indices }
}
