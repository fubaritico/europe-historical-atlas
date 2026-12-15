/**
 * **The coast traced once, in a file** (ATLAS-430): the shoreline of the land mask — 215,812 segments on the mask of
 * 5 120 × 4 656, ~2 s to trace (measured under Node, 2026-12-15) — written by the build and read by the page, or traced
 * by the worker on the dev server, both in this one format so the page reads it one way.
 *
 * **Exact, and small**: the mask's coast runs on the half steps of its grid (its coverage is a cell's land or water, so
 * every crossing falls mid-edge — measured on every point, the gap under 2e-12), so each end is a whole number of half
 * steps. A segment is written as its start's step from the previous start and its end's step from its start — the
 * latter is one of five, so the file gzips to ~0.25 MB (1.7 MB raw; 21 MB as the page's objects). A coast with a point
 * off the half steps is refused at the writing, never rounded.
 *
 * Layout, little-endian: a header of five 32-bit integers — {@link COAST_FILE_MAGIC}, {@link COAST_FILE_VERSION}, the
 * grid's width and height, the segments' count — then four 16-bit integers a segment: the start's step in x and in y
 * from the previous start (from 0, 0 for the first), the end's step in x and in y from the start.
 */

import { createMaskCoastlineSource } from './coastlineSource'

import type { CoastlineSegment, UvPoint } from './coastlineSource'
import type { LandMask } from './landMask'

/** The file's first four bytes, `COST` read little-endian: what tells a coast file from any other. */
export const COAST_FILE_MAGIC = 0x54534f43

/** The format's version: a file of another is refused. */
export const COAST_FILE_VERSION = 1

/** The header's size in bytes: five 32-bit integers. */
const HEADER_BYTES = 20

/** A segment's size in bytes: four 16-bit integers. */
const SEGMENT_BYTES = 8

/** The grid the coast was traced on: its corners at `u = x / (width - 1)`, `v = y / (height - 1)`. */
export interface CoastGrid {
  /** Its columns. */
  readonly width: number
  /** Its rows. */
  readonly height: number
}

/**
 * The grid the mask's coast is traced on — `createMaskCoastlineSource`'s, at the mask's full width.
 * @param mask - the land mask
 * @returns its grid
 */
export function maskCoastGrid(mask: LandMask): CoastGrid {
  const width = Math.max(2, mask.meta.width)
  return { width, height: Math.max(2, Math.round((width * mask.meta.height) / mask.meta.width)) }
}

/**
 * A coordinate as a whole number of half steps.
 * @param value - the coordinate, in `[0, 1]`
 * @param steps - the grid's steps on that axis (`width - 1` or `height - 1`)
 * @returns the half steps
 * @throws when the coordinate is not on a half step: the format would move it
 */
function halfSteps(value: number, steps: number): number {
  const exact = value * steps * 2
  const whole = Math.round(exact)
  if (Math.abs(exact - whole) > 1e-6) {
    throw new Error(
      `coast file: ${String(value)} is not on a half step of a grid of ${String(steps)} steps`
    )
  }
  return whole
}

/**
 * A step between two ends, as the file holds it.
 * @param value - the step, in half steps
 * @returns the same step
 * @throws when it does not fit in 16 bits: written, it would wrap into another step
 */
function step(value: number): number {
  if (value < -32_768 || value > 32_767) {
    throw new Error(`coast file: a step of ${String(value)} half steps does not fit in 16 bits`)
  }
  return value
}

/**
 * Write a coast in the file's format.
 * @param segments - the coast, every end on a half step of the grid
 * @param grid - the grid it was traced on
 * @returns the file's bytes
 * @throws when an end is off the grid's half steps, or a step does not fit in 16 bits
 */
export function encodeCoast(segments: readonly CoastlineSegment[], grid: CoastGrid): Uint8Array {
  const columns = grid.width - 1
  const rows = grid.height - 1
  const bytes = new Uint8Array(HEADER_BYTES + segments.length * SEGMENT_BYTES)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, COAST_FILE_MAGIC, true)
  view.setUint32(4, COAST_FILE_VERSION, true)
  view.setUint32(8, grid.width, true)
  view.setUint32(12, grid.height, true)
  view.setUint32(16, segments.length, true)
  let lastX = 0
  let lastY = 0
  let at = HEADER_BYTES
  for (const [from, to] of segments) {
    const x = halfSteps(from.u, columns)
    const y = halfSteps(from.v, rows)
    // Steps of at most the grid's own size, twice: within 16 bits for any grid under 16 384 cells a side — checked.
    view.setInt16(at, step(x - lastX), true)
    view.setInt16(at + 2, step(y - lastY), true)
    view.setInt16(at + 4, step(halfSteps(to.u, columns) - x), true)
    view.setInt16(at + 6, step(halfSteps(to.v, rows) - y), true)
    lastX = x
    lastY = y
    at += SEGMENT_BYTES
  }
  return bytes
}

/**
 * Read a coast written by {@link encodeCoast}.
 * @param bytes - the file's bytes
 * @returns the segments, in the order written
 * @throws when the bytes are not a coast file of this version, or are cut short
 */
export function decodeCoast(bytes: Uint8Array): CoastlineSegment[] {
  if (bytes.byteLength < HEADER_BYTES) throw new Error('coast file: shorter than its header')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (view.getUint32(0, true) !== COAST_FILE_MAGIC) throw new Error('coast file: not a coast file')
  const version = view.getUint32(4, true)
  if (version !== COAST_FILE_VERSION) {
    throw new Error(
      `coast file: version ${String(version)}, ${String(COAST_FILE_VERSION)} expected`
    )
  }
  const width = view.getUint32(8, true)
  const height = view.getUint32(12, true)
  const count = view.getUint32(16, true)
  if (width < 2 || height < 2) throw new Error('coast file: a grid under two cells a side')
  if (bytes.byteLength !== HEADER_BYTES + count * SEGMENT_BYTES) {
    throw new Error(`coast file: ${String(bytes.byteLength)} bytes for ${String(count)} segments`)
  }
  const uOf = 1 / (2 * (width - 1))
  const vOf = 1 / (2 * (height - 1))
  const point = (x: number, y: number): UvPoint => ({ u: x * uOf, v: y * vOf })
  const segments: CoastlineSegment[] = new Array<CoastlineSegment>(count)
  let x = 0
  let y = 0
  for (let i = 0, at = HEADER_BYTES; i < count; i++, at += SEGMENT_BYTES) {
    x += view.getInt16(at, true)
    y += view.getInt16(at + 2, true)
    segments[i] = [
      point(x, y),
      point(x + view.getInt16(at + 4, true), y + view.getInt16(at + 6, true)),
    ]
  }
  return segments
}

/**
 * Trace the land mask's coast and write it in the file's format — what the build and the worker both do.
 * @param mask - the land mask
 * @returns the file's bytes
 */
export function traceMaskCoast(mask: LandMask): Uint8Array {
  const grid = maskCoastGrid(mask)
  return encodeCoast(createMaskCoastlineSource(mask, grid.width).load(), grid)
}
