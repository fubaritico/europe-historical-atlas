/**
 * **One tile's fills as the build writes them, ready to lay** (ATLAS-638, the dev, 2026-12-05: *"everything must be
 * generated ahead … every tile must exist already"*): each polity's vertices, its triangles and its band's distances
 * for the tile — what the worker cut and measured at every change of map, read instead.
 *
 * **A vertex is placed in its tile on 16 bits a side**: a tile of 128 cells is ~970 km wide, so a step is ~15 m, a
 * thirtieth of a pixel at the closest zoom. A vertex on a tile line is written at the very end of the scale, so two
 * tiles read it at the same place: no seam. **A distance is a byte**, in the steps of `bakedBands`.
 *
 * Layout, little-endian: the count of fills (`uint32`); then for each fill its region, its count of vertices, its count
 * of corners and whether it is banded (four `uint32`); then every fill's vertices in turn (`uint16`, `u` then `v`),
 * every fill's corners (`uint32`), and every banded fill's distances, level after level (`int8`).
 */

import { BAND_STEPS_PER_KM, toSteps } from './bakedBands'

import type { FillGrid } from './fillTriangles'
import type { IndexedFill } from './indexFill'
import type { CellRange } from '../geo/tileGrid'

/** The steps a tile's side is cut into: the widest number 16 bits hold. */
const SIDE_STEPS = 65535

/** Each fill's entry: its region, its vertices, its corners, its band. */
const ENTRY_BYTES = 16

/** How far past its tile a vertex may stand, in cells, before it is refused — the cut's own arithmetic, no more. */
const OVERSHOOT_CELLS = 1e-3

/** What a tile's block is written for and read with. */
export interface TileFillShape {
  /** The grid the fills were cut on. */
  readonly grid: FillGrid
  /** The tile's cells. */
  readonly cells: CellRange
  /** Whether each region wears a band, in the regions' order. */
  readonly banded: readonly boolean[]
  /** How many display levels a banded fill is measured on. */
  readonly levels: number
}

/** A fill of the block, as its entry tells it. */
interface Entry {
  /** The region's index. */
  readonly region: number
  /** Its count of vertices. */
  readonly vertices: number
  /** Its count of corners, three a triangle. */
  readonly corners: number
  /** Whether its distances follow. */
  readonly banded: boolean
}

/**
 * A coordinate's step along its tile's side.
 * @param value - `u` or `v`, over the whole grid
 * @param cells - the grid's cells along that axis
 * @param from - the tile's first cell there
 * @param to - the cell after its last
 * @returns the step, 0 on the tile's first line and {@link SIDE_STEPS} on its last
 * @throws when the vertex stands outside its tile — a fill cut for another tile, never moved onto this one
 */
function toStep(value: number, cells: number, from: number, to: number): number {
  const cell = value * cells
  if (!(cell >= from - OVERSHOOT_CELLS && cell <= to + OVERSHOOT_CELLS))
    throw new Error(
      `tile fills: a vertex at cell ${String(cell)} is outside its tile, ${String(from)} to ${String(to)}`
    )
  return Math.max(0, Math.min(SIDE_STEPS, Math.round(((cell - from) / (to - from)) * SIDE_STEPS)))
}

/**
 * The fills of a tile that hold something, with their region.
 * @param fills - one fill per region
 * @param shape - what the block is written for
 * @returns each non-empty fill's entry and the fill
 * @throws when the fills are not one per region, or a banded region's fill is not measured on the shape's levels, one
 *   distance per vertex
 */
function entriesOf(
  fills: readonly IndexedFill[],
  shape: TileFillShape
): { entry: Entry; fill: IndexedFill }[] {
  if (fills.length !== shape.banded.length)
    throw new Error(
      `tile fills: ${String(fills.length)} fills for ${String(shape.banded.length)} regions`
    )
  return fills.flatMap((fill, region) => {
    if (fill.indices.length === 0) return []
    const banded = shape.banded[region] === true
    if (banded && fill.levelKm?.length !== shape.levels)
      throw new Error(
        `tile fills: region ${String(region)} is banded and measured on ${String(fill.levelKm?.length ?? 0)} levels, ${String(shape.levels)} expected`
      )
    const vertices = Math.floor(fill.vertices.length / 2)
    // A run of another length would be filed as plausible distances: noughts at its end, or its neighbour's.
    if (banded && fill.levelKm?.some((level) => level.length !== vertices))
      throw new Error(
        `tile fills: region ${String(region)}'s distances are not one per vertex of its ${String(vertices)}`
      )
    const entry = {
      region,
      vertices,
      corners: fill.indices.length,
      banded,
    }
    return [{ entry, fill }]
  })
}

/**
 * Where each part of a block starts, from its entries.
 * @param entries - the block's entries
 * @param levels - the levels a banded fill is measured on
 * @returns the offsets of the vertices, the corners and the distances, and the block's size
 */
function layout(
  entries: readonly Entry[],
  levels: number
): { vertices: number; corners: number; distances: number; size: number } {
  const count = (pick: (entry: Entry) => number): number =>
    entries.reduce((sum, entry) => sum + pick(entry), 0)
  const vertices = 4 + ENTRY_BYTES * entries.length
  // The corners are 32-bit: they start on a multiple of four.
  const corners = Math.ceil((vertices + 4 * count((entry) => entry.vertices)) / 4) * 4
  const distances = corners + 4 * count((entry) => entry.corners)
  const size = distances + levels * count((entry) => (entry.banded ? entry.vertices : 0))
  return { vertices, corners, distances, size }
}

/**
 * Write a fill's distances, level after level.
 * @param fill - the fill, measured
 * @param out - the block's distances
 * @param at - where the fill's run starts
 * @returns where the next fill's starts
 * @throws when a distance is not a number — a broken measure, never written as a plausible one
 */
function writeDistances(fill: IndexedFill, out: Int8Array, at: number): number {
  let next = at
  for (const level of fill.levelKm ?? []) {
    for (const km of level) {
      if (Number.isNaN(km)) throw new Error('tile fills: a distance is not a number')
      out[next++] = toSteps(km)
    }
  }
  return next
}

/**
 * Write a tile's fills.
 * @param fills - one fill per region, in the regions' order, as the tile's cut gives them (`cutTile`)
 * @param shape - the grid, the tile's cells, who is banded and on how many levels
 * @returns the block's bytes; `null` for a tile no polity reaches
 * @throws when the fills are not one per region, a banded one is not measured, a vertex stands outside the tile, or a
 *   distance is not a number
 */
export function encodeTileFills(
  fills: readonly IndexedFill[],
  shape: TileFillShape
): Uint8Array | null {
  const parts = entriesOf(fills, shape)
  if (parts.length === 0) return null
  const { grid, cells } = shape
  const at = layout(
    parts.map((part) => part.entry),
    shape.levels
  )
  const bytes = new Uint8Array(at.size)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, parts.length, true)
  let vertex = at.vertices
  let corner = at.corners
  let distance = 0
  const distances = new Int8Array(bytes.buffer, at.distances)
  parts.forEach(({ entry, fill }, index) => {
    const head = 4 + ENTRY_BYTES * index
    view.setUint32(head, entry.region, true)
    view.setUint32(head + 4, entry.vertices, true)
    view.setUint32(head + 8, entry.corners, true)
    view.setUint32(head + 12, entry.banded ? 1 : 0, true)
    for (let i = 0; i < entry.vertices; i++) {
      // Indices the loop keeps in range (`noUncheckedIndexedAccess`): a `NaN` is refused by `toStep`.
      const u = toStep(fill.vertices[2 * i] ?? Number.NaN, grid.segX, cells.x0, cells.x1)
      const v = toStep(fill.vertices[2 * i + 1] ?? Number.NaN, grid.segY, cells.y0, cells.y1)
      view.setUint16(vertex, u, true)
      view.setUint16(vertex + 2, v, true)
      vertex += 4
    }
    for (const index32 of fill.indices) {
      view.setUint32(corner, index32, true)
      corner += 4
    }
    if (entry.banded) distance = writeDistances(fill, distances, distance)
  })
  return bytes
}

/**
 * Read a block's entries.
 * @param view - the block
 * @param shape - what it is read with
 * @param refuse - makes the error that names the block
 * @returns its entries
 * @throws when the block is cut short, names a region the year has not, or disagrees with the year on who is banded
 */
function readEntries(
  view: DataView,
  shape: TileFillShape,
  refuse: (why: string) => Error
): Entry[] {
  if (view.byteLength < 4) throw refuse(`${String(view.byteLength)} bytes`)
  const count = view.getUint32(0, true)
  if (view.byteLength < 4 + ENTRY_BYTES * count)
    throw refuse(`cut short in its ${String(count)} fills`)
  return Array.from({ length: count }, (_, index) => {
    const head = 4 + ENTRY_BYTES * index
    const region = view.getUint32(head, true)
    const banded = view.getUint32(head + 12, true) === 1
    if (region >= shape.banded.length)
      throw refuse(`region ${String(region)} of ${String(shape.banded.length)}`)
    if (banded !== (shape.banded[region] === true))
      throw refuse(
        `region ${String(region)} is banded in one of the file and the year, not the other`
      )
    return {
      region,
      vertices: view.getUint32(head + 4, true),
      corners: view.getUint32(head + 8, true),
      banded,
    }
  })
}

/**
 * A fill that holds nothing, as a tile's cut gives one for a region it does not reach.
 * @param banded - whether the region wears a band
 * @param levels - the levels a banded fill is measured on
 * @returns the empty fill, measured when banded
 */
function emptyFill(banded: boolean, levels: number): IndexedFill {
  const fill = { vertices: new Float32Array(0), indices: new Uint32Array(0) }
  return banded
    ? { ...fill, levelKm: Array.from({ length: levels }, () => new Float32Array(0)) }
    : fill
}

/**
 * A tile's fills where it holds nothing: one empty fill per region.
 * @param shape - who is banded and on how many levels
 * @returns the fills
 */
export function emptyTileFills(shape: Pick<TileFillShape, 'banded' | 'levels'>): IndexedFill[] {
  return shape.banded.map((banded) => emptyFill(banded, shape.levels))
}

/**
 * Read a tile's fills.
 * @param buffer - the block's bytes
 * @param shape - the grid, the tile's cells, who is banded and on how many levels — the year's own
 * @param where - the block, for the message
 * @returns one fill per region, in the regions' order — empty for a region the tile does not reach — as the tile's
 *   cut would give them
 * @throws when the bytes are not a tile's fills for this year — never used half-read
 */
export function decodeTileFills(
  buffer: ArrayBuffer,
  shape: TileFillShape,
  where: string
): IndexedFill[] {
  const refuse = (why: string): Error => new Error(`${where} is not a tile's fills: ${why}`)
  const view = new DataView(buffer)
  const entries = readEntries(view, shape, refuse)
  const at = layout(entries, shape.levels)
  if (at.size !== buffer.byteLength)
    throw refuse(`${String(buffer.byteLength)} bytes, ${String(at.size)} told by its fills`)
  const { grid, cells } = shape
  const stepU = (cells.x1 - cells.x0) / SIDE_STEPS
  const stepV = (cells.y1 - cells.y0) / SIDE_STEPS
  const fills = emptyTileFills(shape)
  let vertex = at.vertices
  let corner = at.corners
  let distance = at.distances
  for (const entry of entries) {
    const vertices = new Float32Array(2 * entry.vertices)
    for (let i = 0; i < entry.vertices; i++) {
      vertices[2 * i] = (cells.x0 + view.getUint16(vertex, true) * stepU) / grid.segX
      vertices[2 * i + 1] = (cells.y0 + view.getUint16(vertex + 2, true) * stepV) / grid.segY
      vertex += 4
    }
    // A copy, so the fill does not hold the whole block: the corners start on a multiple of four.
    const indices = new Uint32Array(buffer.slice(corner, corner + 4 * entry.corners))
    corner += 4 * entry.corners
    if (indices.some((index) => index >= entry.vertices))
      throw refuse(`region ${String(entry.region)} has a corner past its vertices`)
    if (!entry.banded) {
      fills[entry.region] = { vertices, indices }
      continue
    }
    const levelKm = Array.from({ length: shape.levels }, () => {
      const steps = new Int8Array(buffer, distance, entry.vertices)
      distance += entry.vertices
      return Float32Array.from(steps, (step) => step / BAND_STEPS_PER_KM)
    })
    fills[entry.region] = { vertices, indices, levelKm }
  }
  return fills
}
