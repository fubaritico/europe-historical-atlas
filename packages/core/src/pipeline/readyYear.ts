/**
 * **A year settled and its tribes measured by the build** (ATLAS-638, the dev, 2026-12-05: *"everything must be
 * generated ahead"*): what the worker computed at every change to a map not prepared — the year's colours, tints by
 * level, exact border lines, band depths and hatches (`settleAuthoredYear`), and each tribe's patch (`tribePatches`) —
 * written once, read instead. Measured that evening on the built site: the tribes were about half of such a change,
 * the settling an eighth.
 *
 * **Kept only when its stamp is the page's own** ({@link readyYearStamp}): the year's files, the palette, the grid and
 * the tribes' settings it was computed under. Another stamp is another map — the page computes, as before.
 *
 * Layout, little-endian: `EHAY`, the version (a byte), three bytes of nought; the stamp's length and the settled
 * year's (two `uint32`); the stamp, in ASCII; the settled year, JSON in UTF-8; then the tribes: their count
 * (`uint32`), for each its count of vertices and of indices (two `uint32`), its tint (three bytes), its style (a
 * byte) and the display levels it is drawn from and gives way at (two `uint32`, the second nought when it lasts); then each tribe's vertices (two `float32` a vertex), distances, claimed distances and land (one `float32` a
 * vertex each), and its triangles' indices, three a triangle, each written as its difference to the one before (`int32`,
 * the first to nought): neighbouring triangles name neighbouring vertices, so the differences are small and the file
 * gzips to 1.2 MB of tribes for 1400 where the indices as they are made 2.8 (measured 2026-12-15).
 */

import { fingerprint } from '../utils/fingerprint'

import type { FillGrid } from './fillTriangles'
import type { SettledYear } from './settleYear'
import type { TribePatch } from './tribePatches'
import type { TribeStyle } from '../data/tribes'

/** The file's name, in a year's folder. */
export const READY_YEAR_FILE = 'year.ready.bin'

/**
 * The format's version: a file of another one is refused, and it is part of the stamp. 2 since CARTO-665 (each group's
 * ink and weight), 3 since its opacity (2026-12-08) — a file of 2 holds inks with no opacity; 4 since the borders stop
 * at the relief's frame (ATLAS-566, 2026-12-09) — a file of 3 holds lines run out over the margin; 6 since the tribes'
 * vertices are shared and their indices written as differences (2026-12-15) — a file of 4 holds three vertices a
 * triangle, six times the vertices (5, the indices as they are, lived an hour on the coder's machine, never published);
 * 7 since a territory drawn with no fill lays an empty stripe in a hatch (CORE-486, 2026-12-17) — a file of 6 left such a
 * piece unhatched; 8 since a hatch's band depth is chosen from its painted stripes only (Copilot's review of PR #9,
 * 2026-12-20) — a file of 7 may give a piece the band of its uncoloured territory; 9 since a vassal tribe is folded into
 * its suzerain from afar (ATLAS-828, 2026-12-29) — a file of 8 holds no level a tribe is drawn from; 10 since a
 * people and its vassal peoples are one ground from afar (2026-12-29) — a file of 9 holds no level a tribe gives way at;
 * 11 since what a map draws is named a territory in the file too (CARTO-844, 2026-12-30).
 */
export const READY_YEAR_VERSION = 11

/** The four bytes that open the file. */
const MAGIC = [0x45, 0x48, 0x41, 0x59] as const

/** The header's size, in bytes. */
const HEADER_BYTES = 16

/** Each tribe's entry: its count of vertices and of indices, its tint and its style, the levels it is drawn from
 * and gives way at. */
const TRIBE_BYTES = 20

/** A tribe's styles, in the order of the byte that files them. */
const STYLES: readonly TribeStyle[] = ['band', 'outlined', 'margin', 'distant', 'wide']

/** What a year is settled and its tribes measured under. */
export interface ReadyYearInputs {
  /** The key of the year's files (`overlapsKey`). */
  readonly key: string
  /** The automatic palette the year's colours are chosen from. */
  readonly palette: readonly string[]
  /** The relief's subdivision the tribes are cut on. */
  readonly grid: FillGrid
  /** The tribes' reach past their outline, their neighbours' cut reach, and whether their colour spills. */
  readonly tribes: {
    readonly reachKm: number
    readonly claimReachKm: number
    readonly spill: boolean
  }
}

/** A year as the build prepared it. */
export interface ReadyYear {
  /** The stamp it was computed under. */
  readonly stamp: string
  /** The year settled. */
  readonly settled: SettledYear
  /** Its tribes' patches; empty for a year with no tribe. */
  readonly tribes: TribePatch[]
}

/**
 * Where a year prepared by the build lives under a folder of years — the one path the build writes and the page reads.
 * @param yearsBase - the folder of the years, e.g. `/years` for the page, `years` for the build's output
 * @param year - the year
 * @returns the file's path
 */
export function readyYearPath(yearsBase: string, year: number): string {
  return `${yearsBase.replace(/\/$/, '')}/${String(year)}/${READY_YEAR_FILE}`
}

/**
 * The stamp of what a year is settled and its tribes measured under — the build's and the page's, compared.
 * @param inputs - the year's key, the palette, the grid and the tribes' settings
 * @returns the stamp, in ASCII
 */
export function readyYearStamp(inputs: ReadyYearInputs): string {
  const { key, palette, grid, tribes } = inputs
  return fingerprint(
    JSON.stringify({
      version: READY_YEAR_VERSION,
      key,
      palette,
      grid: [grid.segX, grid.segY],
      tribes: [tribes.reachKm, tribes.claimReachKm, tribes.spill],
    })
  )
}

/**
 * A text's bytes when every letter is ASCII.
 * @param text - the text
 * @returns one byte a letter
 * @throws RangeError when a letter is not ASCII
 */
function ascii(text: string): number[] {
  const codes = Array.from({ length: text.length }, (_, index) => text.charCodeAt(index))
  if (codes.some((code) => code > 0x7f))
    throw new RangeError(`ready year: « ${text} » is not ASCII`)
  return codes
}

/**
 * Indices as their differences, each to the one before — the first to nought.
 * @param indices - a triangle list's indices
 * @returns the differences, signed
 */
function differences(indices: Uint32Array): Int32Array {
  const out = new Int32Array(indices.length)
  let before = 0
  // A plain loop: a call per index was 17 ms of the page for 1400's two million (2026-12-15)
  for (let at = 0; at < indices.length; at++) {
    const index = indices[at] ?? 0
    out[at] = index - before
    before = index
  }
  return out
}

/**
 * Indices from their differences — {@link differences} undone — each checked against the tribe's vertices in the
 * same pass: a file that names a vertex it does not hold is refused here, never drawn (review SEC-001, 2026-12-15).
 * @param run - the differences
 * @param vertices - the tribe's count of vertices
 * @returns the indices; `null` when they are not triangles of those vertices
 */
function sums(run: Int32Array, vertices: number): Uint32Array | null {
  if (run.length % 3 !== 0) return null
  const out = new Uint32Array(run.length)
  let index = 0
  for (let at = 0; at < run.length; at++) {
    index += run[at] ?? 0
    if (index < 0 || index >= vertices) return null
    out[at] = index
  }
  return out
}

/**
 * Write a year's tribes.
 * @param tribes - the patches
 * @returns their bytes
 * @throws when a patch's runs are not one per vertex
 */
function encodeTribes(tribes: readonly TribePatch[]): Uint8Array {
  const counts = tribes.map((patch) => {
    const count = patch.vertices.length / 2
    if ([patch.distances, patch.claimed, patch.land].some((run) => run.length !== count))
      throw new Error(`ready year: a tribe's runs are not one per vertex of its ${String(count)}`)
    return count
  })
  const head = 4 + TRIBE_BYTES * tribes.length
  // Five floats a vertex, and one index of four bytes a corner of a triangle.
  const words = tribes.reduce(
    (sum, patch, index) => sum + 5 * (counts[index] ?? 0) + patch.indices.length,
    0
  )
  const bytes = new Uint8Array(head + 4 * words)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, tribes.length, true)
  let at = head
  tribes.forEach((patch, index) => {
    const entry = 4 + TRIBE_BYTES * index
    view.setUint32(entry, counts[index] ?? 0, true)
    view.setUint32(entry + 4, patch.indices.length, true)
    bytes.set([patch.tint.r, patch.tint.g, patch.tint.b, STYLES.indexOf(patch.style)], entry + 8)
    view.setUint32(entry + 12, patch.shownFrom, true)
    view.setUint32(entry + 16, patch.shownUntil ?? 0, true)
    for (const run of [
      patch.vertices,
      patch.distances,
      patch.claimed,
      patch.land,
      differences(patch.indices),
    ]) {
      bytes.set(new Uint8Array(run.buffer, run.byteOffset, run.byteLength), at)
      at += run.byteLength
    }
  })
  return bytes
}

/**
 * Write a year as the build prepared it.
 * @param year - the stamp, the year settled and its tribes' patches
 * @returns the file's bytes
 * @throws RangeError when the stamp is not ASCII; Error when a tribe's runs are not one per vertex
 */
export function encodeReadyYear(year: ReadyYear): Uint8Array {
  const stamp = ascii(year.stamp)
  const { patterns, levels, inks, ...plain } = year.settled
  // The three maps as their entries: JSON holds no map.
  const settled = new TextEncoder().encode(
    JSON.stringify({ ...plain, patterns: [...patterns], levels: [...levels], inks: [...inks] })
  )
  const tribes = encodeTribes(year.tribes)
  const bytes = new Uint8Array(HEADER_BYTES + stamp.length + settled.length + tribes.length)
  const view = new DataView(bytes.buffer)
  bytes.set(MAGIC, 0)
  view.setUint8(4, READY_YEAR_VERSION)
  view.setUint32(8, stamp.length, true)
  view.setUint32(12, settled.length, true)
  bytes.set(stamp, HEADER_BYTES)
  bytes.set(settled, HEADER_BYTES + stamp.length)
  bytes.set(tribes, HEADER_BYTES + stamp.length + settled.length)
  return bytes
}

/**
 * Read a year's tribes.
 * @param buffer - the file
 * @param from - where the tribes start
 * @param refuse - makes the error that names the file
 * @returns the patches
 * @throws when the tribes are cut short, run past the file's end, or name a style there is not
 */
function readTribes(
  buffer: ArrayBuffer,
  from: number,
  refuse: (why: string) => Error
): TribePatch[] {
  const view = new DataView(buffer, from)
  if (view.byteLength < 4) throw refuse('no tribes')
  const count = view.getUint32(0, true)
  if (view.byteLength < 4 + TRIBE_BYTES * count)
    throw refuse(`cut short in its ${String(count)} tribes`)
  let at = from + 4 + TRIBE_BYTES * count
  // A copy of each run, on a buffer of its own: the runs start anywhere, and a patch outlives the file.
  const words = (count: number): ArrayBuffer => {
    if (at + 4 * count > buffer.byteLength) throw refuse('a tribe runs past the end of the file')
    const copy = buffer.slice(at, at + 4 * count)
    at += 4 * count
    return copy
  }
  const run = (floats: number): Float32Array => new Float32Array(words(floats))
  const patches = Array.from({ length: count }, (_, index) => {
    const entry = 4 + TRIBE_BYTES * index
    const vertices = view.getUint32(entry, true)
    const corners = view.getUint32(entry + 4, true)
    const style = STYLES[view.getUint8(entry + 11)]
    if (style === undefined) throw refuse(`tribe ${String(index)} has a style there is not`)
    const patch = {
      tint: {
        r: view.getUint8(entry + 8),
        g: view.getUint8(entry + 9),
        b: view.getUint8(entry + 10),
      },
      vertices: run(2 * vertices),
      distances: run(vertices),
      claimed: run(vertices),
      land: run(vertices),
      indices: sums(new Int32Array(words(corners)), vertices),
      style,
      shownFrom: view.getUint32(entry + 12, true),
      // Nothing gives way at the farthest level: nought says it lasts.
      shownUntil: view.getUint32(entry + 16, true) || null,
    }
    if (patch.indices === null)
      throw refuse(`tribe ${String(index)} has indices that are not triangles of its vertices`)
    return { ...patch, indices: patch.indices }
  })
  if (at !== buffer.byteLength) throw refuse('bytes left after its tribes')
  return patches
}

/**
 * Read the settled year's JSON back into its shape.
 * @param text - the JSON
 * @param refuse - makes the error that names the file
 * @returns the year settled, its two maps rebuilt
 * @throws when the text is not JSON, or lacks one of the settled year's lists
 */
function readSettled(text: string, refuse: (why: string) => Error): SettledYear {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw refuse('its settled year is not JSON')
  }
  if (typeof value !== 'object' || value === null)
    throw refuse('its settled year lacks one of its lists')
  const settled = value as Record<keyof SettledYear, unknown> & {
    borders?: { between?: unknown; frontier?: unknown }
  }
  const lists = [
    settled.tints,
    settled.tintLevels,
    settled.tribes,
    settled.bandDepths,
    settled.hatches,
    settled.hatchRefusals,
    settled.patterns,
    settled.levels,
    settled.inks,
    settled.borders?.between,
    settled.borders?.frontier,
  ]
  if (!lists.every((list) => Array.isArray(list)))
    throw refuse('its settled year lacks one of its lists')
  const plain = value as Omit<SettledYear, 'patterns' | 'levels' | 'inks'> & {
    patterns: [string, SettledYear['patterns'] extends ReadonlyMap<string, infer P> ? P : never][]
    levels: [string, number][]
    inks: [string, SettledYear['inks'] extends ReadonlyMap<string, infer I> ? I : never][]
  }
  return {
    ...plain,
    patterns: new Map(plain.patterns),
    levels: new Map(plain.levels),
    inks: new Map(plain.inks),
  }
}

/**
 * Read a year as the build prepared it.
 * @param buffer - the file's bytes
 * @param where - the file, for the message
 * @returns the stamp, the year settled and its tribes' patches
 * @throws when the bytes are not a year prepared by the build, of this version, whole — never used half-read
 */
export function readReadyYear(buffer: ArrayBuffer, where: string): ReadyYear {
  const refuse = (why: string): Error =>
    new Error(`${where} is not a year prepared by the build: ${why}`)
  const view = new DataView(buffer)
  if (view.byteLength < HEADER_BYTES) throw refuse(`${String(view.byteLength)} bytes`)
  if (MAGIC.some((byte, index) => view.getUint8(index) !== byte))
    throw refuse('not its opening bytes')
  if (view.getUint8(4) !== READY_YEAR_VERSION)
    throw refuse(`version ${String(view.getUint8(4))}, ${String(READY_YEAR_VERSION)} expected`)
  const stampLength = view.getUint32(8, true)
  const settledLength = view.getUint32(12, true)
  const tribesAt = HEADER_BYTES + stampLength + settledLength
  if (tribesAt > buffer.byteLength) throw refuse(`${String(buffer.byteLength)} bytes, cut short`)
  // Decoded, not spread into a call: a stamp of a broken file's length would pass the engine's arguments (SEC-002)
  const stamp = new TextDecoder().decode(new Uint8Array(buffer, HEADER_BYTES, stampLength))
  const text = new TextDecoder().decode(
    new Uint8Array(buffer, HEADER_BYTES + stampLength, settledLength)
  )
  return {
    stamp,
    settled: readSettled(text, refuse),
    tribes: readTribes(buffer, tribesAt, refuse),
  }
}
