/**
 * Crop the map's frame — the relief (both resolutions), the land mask and the rivers, and the years' manifest — to a
 * smaller box, by cutting, never by recomputing: the finesse of each asset stays the same (the dev, 2026-12-17: the
 * frame of his two screenshots, read on the land mask by `calage`).
 *
 * The box is snapped to the Cartographer's relief (z5, 1280 columns): its columns to even ones, so the atlas's relief
 * (1.5 times as wide) and the mask (4 times) are cut on whole columns; its rows to whole rows, so the mask (4 times as
 * tall) is cut on whole rows. The atlas's relief (1745 rows, not 1.5 × 1164) is read again at the z5 rows' exact
 * latitudes, linearly between its own rows.
 *
 * Run from the repository root: `node files/spikes/crop-frame/cropFrame.ts <west> <south> <east> <north>`; the rivers
 * alone, again from their uncut file: `node files/spikes/crop-frame/cropFrame.ts --rivers <uncut.json>`.
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

/** A geographic box, in degrees. */
interface Box {
  /** Western edge, longitude. */
  west: number
  /** Southern edge, latitude. */
  south: number
  /** Eastern edge, longitude. */
  east: number
  /** Northern edge, latitude. */
  north: number
}

const PUBLIC = resolve('packages/atlas/public')

/** Mercator's y of a latitude. */
const mercY = (lat: number): number => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))
/** The latitude of a Mercator y. */
const latOf = (y: number): number => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) * (180 / Math.PI)

const readJson = (path: string): Record<string, unknown> =>
  JSON.parse(readFileSync(resolve(PUBLIC, path), 'utf8')) as Record<string, unknown>
const writeJson = (path: string, value: unknown, indent = 2): void => {
  writeFileSync(resolve(PUBLIC, path), `${JSON.stringify(value, null, indent)}\n`)
}

// `--rivers <uncut.json>`: the rivers alone, cut again from their uncut file at the box the manifest already holds.
const riversOnly = process.argv[2] === '--rivers' ? process.argv[3] : undefined

const [west, south, east, north] = (
  riversOnly === undefined ? process.argv.slice(2) : ['0', '0', '0', '0']
).map(Number)
if (
  riversOnly === undefined &&
  [west, south, east, north].some((value) => value === undefined || Number.isNaN(value))
)
  throw new Error('usage: cropFrame.ts <west> <south> <east> <north>')
const wanted: Box = { west: west!, south: south!, east: east!, north: north! }

// The old frame, the z5 relief's.
const z5Meta = readJson('heightmaps/europe-dem-z5.json')
const old = z5Meta['bbox'] as Box
const z5W = z5Meta['width'] as number
const z5H = z5Meta['height'] as number
const colOf = (lon: number): number => ((lon - old.west) / (old.east - old.west)) * z5W
const rowOf = (lat: number): number =>
  ((mercY(old.north) - mercY(lat)) / (mercY(old.north) - mercY(old.south))) * z5H

// The cut on the z5 grid: columns even, rows whole, outward.
const c0 = Math.floor(colOf(wanted.west) / 2) * 2
const c1 = Math.ceil(colOf(wanted.east) / 2) * 2
const r0 = Math.floor(rowOf(wanted.north))
const r1 = Math.ceil(rowOf(wanted.south))
const lonAt = (col: number): number => old.west + (col / z5W) * (old.east - old.west)
const latAt = (row: number): number =>
  latOf(mercY(old.north) - (row / z5H) * (mercY(old.north) - mercY(old.south)))
// Every bound checked before anything is read or written (Copilot's review of PR #5): a box outside the frame, empty
// or inverted would read neighbouring rows, or zeros, and write them over the assets. Not in the rivers' mode, which
// takes the manifest's box.
if (riversOnly === undefined) {
  const inFrame =
    wanted.west < wanted.east &&
    wanted.south < wanted.north &&
    wanted.west >= old.west &&
    wanted.east <= old.east &&
    wanted.south >= old.south &&
    wanted.north <= old.north
  const cutInGrid = c0 >= 0 && c1 <= z5W && r0 >= 0 && r1 <= z5H && c1 > c0 && r1 > r0
  if (!inFrame || !cutInGrid)
    throw new Error(
      `[crop] refused: the box ${JSON.stringify(wanted)} is not a non-empty box inside the frame ${JSON.stringify(old)}`
    )
}
const box: Box = { west: lonAt(c0), south: latAt(r1), east: lonAt(c1), north: latAt(r0) }
if (riversOnly === undefined) console.warn('[crop] z5 cut', { c0, c1, r0, r1 }, 'box', box)

/**
 * Cut a relief of signed 16-bit metres to the box, its rows read at the box's rows by a linear mix.
 * @param base - the relief's path without its extension
 * @param scale - its columns per z5 column
 */
function cropRelief(base: string, scale: number): void {
  const meta = readJson(`${base}.json`)
  const w = meta['width'] as number
  const h = meta['height'] as number
  const raw = readFileSync(resolve(PUBLIC, `${base}.bin`))
  const src = new Int16Array(raw.buffer, raw.byteOffset, w * h)
  const x0 = c0 * scale
  const nw = (c1 - c0) * scale
  // Rows: the z5 rows r0..r1 at this relief's height, as many rows as the same scale gives.
  const rowScale = h / z5H
  const nh = Math.round((r1 - r0) * rowScale)
  const out = new Int16Array(nw * nh)
  let min = Infinity
  let max = -Infinity
  for (let y = 0; y < nh; y += 1) {
    // The centre of the new row, on the old relief's rows.
    const at = r0 * rowScale + ((y + 0.5) / nh) * (r1 - r0) * rowScale - 0.5
    const ya = Math.min(h - 1, Math.max(0, Math.floor(at)))
    const yb = Math.min(h - 1, ya + 1)
    const t = Math.min(1, Math.max(0, at - ya))
    for (let x = 0; x < nw; x += 1) {
      const a = src[ya * w + x0 + x] ?? 0
      const b = src[yb * w + x0 + x] ?? 0
      const v = Math.round(a + (b - a) * t)
      out[y * nw + x] = v
      if (v < min) min = v
      if (v > max) max = v
    }
  }
  writeFileSync(resolve(PUBLIC, `${base}.bin`), Buffer.from(out.buffer))
  writeJson(`${base}.json`, { ...meta, width: nw, height: nh, bbox: box, min, max, bytes: nw * nh * 2 })
  console.warn(`[crop] ${base}: ${String(w)}×${String(h)} → ${String(nw)}×${String(nh)}`)
}

/** Cut the land mask, packed bits, most significant first, four times the z5 grid. */
function cropMask(): void {
  const meta = readJson('masks/europe-land.json')
  const w = meta['width'] as number
  const h = meta['height'] as number
  const scale = w / z5W
  if (scale !== h / z5H) throw new Error('[crop] the mask is not a whole multiple of the z5 grid')
  const raw = readFileSync(resolve(PUBLIC, 'masks/europe-land.bin'))
  const bit = (x: number, y: number): number => {
    const i = y * w + x
    return ((raw[i >> 3] ?? 0) >> (7 - (i & 7))) & 1
  }
  const x0 = c0 * scale
  const y0 = r0 * scale
  const nw = (c1 - c0) * scale
  const nh = (r1 - r0) * scale
  const out = Buffer.alloc(Math.ceil((nw * nh) / 8))
  for (let y = 0; y < nh; y += 1)
    for (let x = 0; x < nw; x += 1)
      if (bit(x0 + x, y0 + y) === 1) {
        const i = y * nw + x
        out[i >> 3] = (out[i >> 3] ?? 0) | (1 << (7 - (i & 7)))
      }
  writeFileSync(resolve(PUBLIC, 'masks/europe-land.bin'), out)
  writeFileSync(
    resolve(PUBLIC, 'masks/europe-land.json'),
    `${JSON.stringify({ ...meta, width: nw, height: nh, bbox: box, bytes: out.length }, null, 2).replace(
      /"bbox": \{\s+([^}]+?)\s+\}/,
      (_, body: string) => `"bbox": { ${body.replace(/\s+/g, ' ')} }`
    )}\n`
  )
  console.warn(`[crop] mask: ${String(w)}×${String(h)} → ${String(nw)}×${String(nh)}`)
}

/** A point of a river, longitude then latitude. */
type Point = [number, number]

/**
 * Clip a segment to the box (Liang–Barsky, in degrees: a river's segments are a few kilometres long, so a straight line
 * in degrees and in Mercator part by less than the drawing's width).
 * @param a - its start
 * @param b - its end
 * @param frame - the box
 * @returns the share of the segment inside it, `t0` to `t1` along it; `null` when none is
 */
function clipSegment(a: Point, b: Point, frame: Box): [number, number] | null {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  let t0 = 0
  let t1 = 1
  const sides: [number, number][] = [
    [-dx, a[0] - frame.west],
    [dx, frame.east - a[0]],
    [-dy, a[1] - frame.south],
    [dy, frame.north - a[1]],
  ]
  for (const [p, q] of sides) {
    if (p === 0) {
      if (q < 0) return null
      continue
    }
    const t = q / p
    if (p < 0) t0 = Math.max(t0, t)
    else t1 = Math.min(t1, t)
    if (t0 > t1) return null
  }
  return [t0, t1]
}

/** A point along a segment, rounded to the file's precision. */
const along = (a: Point, b: Point, t: number, precision: number): Point => {
  const round = (v: number): number => Number(v.toFixed(precision))
  return [round(a[0] + (b[0] - a[0]) * t), round(a[1] + (b[1] - a[1]) * t)]
}

/**
 * Cut the rivers at the box, **each segment clipped at its edge** (Copilot's review of PR #5: filtering the points
 * dropped the stretch between the edge and the first point inside, and a segment crossing the box with both ends out):
 * a line leaving the box is split, its pieces of one point dropped.
 * @param doc - the rivers' file, uncut
 * @param frame - the box
 * @returns the file cut
 */
function cutRivers(doc: Record<string, unknown>, frame: Box): Record<string, unknown> {
  const precision = (doc['precision'] as number | undefined) ?? 4
  const rivers: unknown[] = []
  for (const river of doc['rivers'] as { points: Point[] }[]) {
    let piece: Point[] = []
    const flush = (): void => {
      if (piece.length >= 2) rivers.push({ ...river, points: piece })
      piece = []
    }
    for (let i = 1; i < river.points.length; i += 1) {
      const a = river.points[i - 1]!
      const b = river.points[i]!
      const kept = clipSegment(a, b, frame)
      if (kept === null) {
        flush()
        continue
      }
      const [t0, t1] = kept
      // Entering from outside: a new piece, from the edge.
      if (t0 > 0) flush()
      if (piece.length === 0) piece.push(t0 > 0 ? along(a, b, t0, precision) : a)
      piece.push(t1 < 1 ? along(a, b, t1, precision) : b)
      // Leaving: the piece ends on the edge.
      if (t1 < 1) flush()
    }
    flush()
  }
  console.warn(`[crop] rivers: ${String((doc['rivers'] as unknown[]).length)} → ${String(rivers.length)}`)
  return { ...doc, bbox: frame, rivers }
}

if (riversOnly === undefined) {
  cropRelief('heightmaps/europe-dem-z6-1920', 1.5)
  cropRelief('heightmaps/europe-dem-z5', 1)
  cropMask()
  writeJson('rivers/europe-rivers.json', cutRivers(readJson('rivers/europe-rivers.json'), box))
  const manifest = readJson('years/index.json')
  writeJson('years/index.json', { ...manifest, bbox: box })
  console.warn('[crop] years/index.json: the box set')
} else {
  const frame = readJson('years/index.json')['bbox'] as Box
  const uncut = JSON.parse(readFileSync(resolve(riversOnly), 'utf8')) as Record<string, unknown>
  writeJson('rivers/europe-rivers.json', cutRivers(uncut, frame))
}
