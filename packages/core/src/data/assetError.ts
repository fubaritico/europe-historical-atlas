/**
 * Why an asset could not be used, stated in a form the app can act on rather than only log.
 *
 * Four kinds, because they deserve four answers, and because "source invalide" on its own is exactly the
 * message this exists to replace. A cast is not a check: everything fetched arrives as `unknown` and has
 * to earn its type.
 */

import type { GeoBounds } from '../geo/mercator'

/**
 * Every asset family the taxonomy knows, as a value rather than only as a type.
 *
 * **The list is the source of truth and {@link AssetKind} is derived from it**, so nothing downstream has to
 * keep a second copy in step. That copy existed: `assetMessages.test.ts` held a hand-written array of the
 * same names to prove the policy table covered them all, and on 2026-09-27 it drifted the moment the three
 * `year*` kinds were added — a test guarding against drift, drifting. Exhaustiveness of the policy table is
 * already held by `Record<AssetKind, …>` at compile time; what was missing was a way to *enumerate* the
 * union at runtime, which is this.
 *
 * The three `year*` kinds are the Cartographer's format, one per file of a year's folder. Separate kinds
 * rather than one because a reader has to be told *which* file broke: losing the registry loses every name,
 * losing the territories loses the territory, losing the borders loses only the hand-set strokes. `content` is the
 * contribution's export: the events pinned on the map (CMS-224).
 */
export const ASSET_KINDS = [
  'heightmap',
  'landMask',
  'rivers',
  'regions',
  'yearRegistry',
  'yearTerritories',
  'yearBorders',
  'content',
] as const

/** Which asset family failed. An identifier, not a sentence — the wording belongs to whoever shows it. */
export type AssetKind = (typeof ASSET_KINDS)[number]

/**
 * How it failed.
 *
 * - `transport` — HTTP status, network, CORS. The file never arrived.
 * - `schema` — it parses as JSON but holds the wrong shape. Names the field.
 * - `consistency` — the payload disagrees with itself: a byte count that does not match the grid it
 *   declares.
 * - `semantic` — internally valid, wrong for us: a mask cropped to a different part of the world than
 *   the relief it is meant to sit on. The class that bites once files are imported by hand.
 * - `absent` — nothing failed: what was asked for does not exist. A year no map was drawn for (ATLAS-373; the dev,
 *   2026-11-18: said as what it is, « Cette année n'a pas encore de carte »).
 */
export type AssetFailure = 'transport' | 'schema' | 'consistency' | 'semantic' | 'absent'

/** An asset failure, carrying enough to tell a reader which file broke and where. */
export interface AssetError extends Error {
  /** Which asset family. */
  readonly asset: AssetKind
  /** How it failed. */
  readonly failure: AssetFailure
  /** Where it was loaded from. */
  readonly source: string
  /** What went wrong, in one clause — a field path, a byte count, a mismatched box. */
  readonly detail: string
  /** The HTTP status the server answered, for a `transport` failure it answered at all. */
  readonly status?: number
}

/**
 * Build an {@link AssetError}.
 *
 * A plain `Error` with extra fields rather than a subclass: the codebase builds everything through
 * factories, and `instanceof` on a subclass is the kind of thing that stops working the day an error
 * crosses a realm boundary.
 * @param asset - which asset family failed
 * @param failure - how it failed
 * @param source - where it was loaded from
 * @param detail - what went wrong, in one clause
 * @returns the error, ready to throw
 */
export function assetError(
  asset: AssetKind,
  failure: AssetFailure,
  source: string,
  detail: string
): AssetError {
  return Object.assign(new Error(`${asset} (${failure}) ${source}: ${detail}`), {
    asset,
    failure,
    source,
    detail,
  })
}

/**
 * Build the {@link AssetError} of a server that answered with a failure status.
 * @param asset - which asset family failed
 * @param source - where it was loaded from
 * @param status - the HTTP status
 * @returns the error, ready to throw — a `transport` failure carrying its status
 */
export function httpError(asset: AssetKind, source: string, status: number): AssetError {
  return Object.assign(assetError(asset, 'transport', source, `HTTP ${String(status)}`), { status })
}

/** The statuses a later try may get past: the server timed out, was asked too often, or failed on its side. */
const PASSING_STATUSES = new Set([408, 425, 429])

/**
 * Whether a load that failed may work if tried again (the dev, 2026-11-08: *"qualify the error before taking a
 * decision on screen"*) — the network, never the file.
 *
 * **Recoverable, and only these** (review QUAL-002 — a list of what passes, never of what does not):
 * - a `transport` failure with no answer from the server, or a passing status (408, 425, 429, 5xx);
 * - a fetch the browser rejected for the network — a `TypeError`, as the platform reports it;
 * - a read the server did not answer in time — `fetchWithin`'s `TimeoutError`.
 *
 * **Everything else is irreversible**: a status the server meant (404 and the other 4xx), a file that arrived and cannot
 * be read (`schema`, `consistency`, `semantic`, a body that is not JSON), any other throw. One case cannot be told: a
 * reader's own defect that throws a `TypeError` reads as the network, and is tried again — said in the console at every
 * try, never silent.
 *
 * Meant for what a load throws, never the compute: a defect of the code there is irreversible, said by the caller.
 * @param error - what the load threw
 * @returns `true` when trying again may get past it
 */
export function isRecoverableLoadFailure(error: unknown): boolean {
  if (isAssetError(error)) {
    if (error.failure !== 'transport') return false
    const { status } = error
    return status === undefined || status >= 500 || PASSING_STATUSES.has(status)
  }
  return error instanceof TypeError || (error instanceof Error && error.name === 'TimeoutError')
}

/**
 * Whether a caught value is an {@link AssetError} rather than any other failure.
 * @param value - the caught value
 * @returns `true` when it carries the asset fields
 */
export function isAssetError(value: unknown): value is AssetError {
  if (!(value instanceof Error)) return false
  const candidate = value as Partial<AssetError>
  return typeof candidate.asset === 'string' && typeof candidate.failure === 'string'
}

/**
 * Thrown by the field readers below and caught by each parser, which knows the asset and the source the
 * readers do not.
 */
class FieldError extends Error {}

/**
 * Run a payload parser, turning any field complaint into a fully-described {@link AssetError}.
 *
 * The readers stay ignorant of *which* asset they are reading so they can be shared by all four; this is
 * where that context is put back.
 * @param asset - which asset family is being parsed
 * @param source - where it was loaded from
 * @param parse - reads the payload, throwing a field complaint on the first thing that is wrong
 * @returns the parsed payload
 */
export function parseAsset<T>(asset: AssetKind, source: string, parse: () => T): T {
  try {
    return parse()
  } catch (error: unknown) {
    if (error instanceof FieldError) throw assetError(asset, 'schema', source, error.message)
    throw error
  }
}

/**
 * Fail the current parse, naming the field.
 * @param path - how the field is named in the message, as the reader built it while descending
 * @param expected - what the field should have been, phrased to follow "should be" (`'a string'`)
 * @param value - what turned up instead; only described, never echoed whole
 * @returns never; always throws a field complaint that {@link parseAsset} turns into a schema error
 */
function fail(path: string, expected: string, value: unknown): never {
  throw new FieldError(`${path} should be ${expected}, got ${describe(value)}`)
}

/**
 * A short, safe rendering of whatever turned up — never the value itself, which may be enormous.
 * @param value - the offending value, of any type
 * @returns a few words naming its kind, and its content only when it is a short scalar
 */
function describe(value: unknown): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) return `an array of ${String(value.length)}`
  if (typeof value === 'object') return 'an object'
  if (typeof value === 'string') return value.length > 20 ? 'a long string' : `"${value}"`
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint')
    return String(value)
  // A function or a symbol — nothing useful to print, and stringifying it would say `[object Object]`.
  return typeof value
}

/**
 * Read a field off an unknown value, or fail naming it.
 * @param value - the object to read from
 * @param path - how to name it in a message
 * @returns the field's value, still unknown
 */
export function field(value: unknown, path: string): (key: string) => unknown {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    fail(path, 'an object', value)
  const record = value as Record<string, unknown>
  return (key) => record[key]
}

/**
 * Require a finite number.
 * @param value - the value read
 * @param path - how to name it in a message
 * @returns the number
 */
export function expectNumber(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(path, 'a finite number', value)
  return value
}

/**
 * Require a whole number of at least `min` — a grid width, a count.
 * @param value - the value read
 * @param path - how to name it in a message
 * @param min - the smallest acceptable value
 * @returns the integer
 */
export function expectInteger(value: unknown, path: string, min = 0): number {
  const number = expectNumber(value, path)
  if (!Number.isInteger(number) || number < min)
    fail(path, `a whole number of at least ${String(min)}`, value)
  return number
}

/**
 * Require a string.
 * @param value - the value read
 * @param path - how to name it in a message
 * @returns the string
 */
export function expectString(value: unknown, path: string): string {
  if (typeof value !== 'string') fail(path, 'a string', value)
  return value
}

/**
 * Require a string or an explicit `null` — a name the dataset may genuinely not have.
 * @param value - the value read
 * @param path - how to name it in a message
 * @returns the string, or `null`
 */
export function expectNullableString(value: unknown, path: string): string | null {
  if (value === null || value === undefined) return null
  return expectString(value, path)
}

/**
 * Require an array.
 * @param value - the value read
 * @param path - how to name it in a message
 * @returns the array, its items still unknown
 */
export function expectArray(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) fail(path, 'an array', value)
  return value
}

/**
 * Require a geographic box whose edges are the right way round.
 *
 * The ordering check is what catches a north/south swap, which otherwise flips the whole map upside down
 * with no error anywhere.
 * @param value - the value read
 * @param path - how to name it in a message
 * @returns the bounds
 */
export function expectBounds(value: unknown, path: string): GeoBounds {
  const at = field(value, path)
  const bounds = {
    west: expectNumber(at('west'), `${path}.west`),
    south: expectNumber(at('south'), `${path}.south`),
    east: expectNumber(at('east'), `${path}.east`),
    north: expectNumber(at('north'), `${path}.north`),
  }
  if (bounds.east <= bounds.west) fail(`${path}.east`, 'east of west', bounds.east)
  if (bounds.north <= bounds.south) fail(`${path}.north`, 'north of south', bounds.north)
  return bounds
}

/**
 * Require a `[longitude, latitude]` pair.
 * @param value - the value read
 * @param path - how to name it in a message
 * @returns the pair
 */
export function expectLonLat(value: unknown, path: string): [number, number] {
  const pair = expectArray(value, path)
  if (pair.length < 2) fail(path, 'a [longitude, latitude] pair', value)
  return [expectNumber(pair[0], `${path}[0]`), expectNumber(pair[1], `${path}[1]`)]
}

/**
 * Whether two geographic boxes describe the same frame.
 *
 * The cross-asset check the roadmap calls *semantic*: a land mask cropped to a different part of the
 * world than the relief it dresses is internally valid and completely wrong, and nothing downstream
 * would ever say so — the coastline would simply be in the wrong place.
 * @param a - one box
 * @param b - the other
 * @param toleranceDeg - how far the edges may differ, in degrees
 * @returns `true` when they agree
 */
export function boundsMatch(a: GeoBounds, b: GeoBounds, toleranceDeg = 1e-6): boolean {
  return (
    Math.abs(a.west - b.west) <= toleranceDeg &&
    Math.abs(a.south - b.south) <= toleranceDeg &&
    Math.abs(a.east - b.east) <= toleranceDeg &&
    Math.abs(a.north - b.north) <= toleranceDeg
  )
}

/**
 * Write a bounding box for a message, west to north.
 * @param b - the box
 * @returns `W… S… E… N…`
 */
const box = (b: GeoBounds): string =>
  `W${String(b.west)} S${String(b.south)} E${String(b.east)} N${String(b.north)}`

/**
 * Check that an asset laid over the relief covers the same ground as the relief, and say how it does
 * not when it does not.
 *
 * **The `semantic` class of the taxonomy, as an error rather than a boolean** — {@link boundsMatch}
 * answers *whether*, this names both boxes and the file, so the reader is told which asset slid where.
 * It is the failure nothing else can see: a mask cropped to a different box still samples and simply
 * puts the coastline somewhere else; rivers projected against another box slide off the valleys they
 * run in. An author would read either as their own bad tracing.
 * @param relief - the box the relief covers
 * @param other - the box the other asset declares
 * @param asset - which asset family it is, so the error names the right file
 * @param source - where the other asset was loaded from, for the message
 * @returns the error to throw, or `null` when the two agree
 */
export function boundsDisagreement(
  relief: GeoBounds,
  other: GeoBounds,
  asset: AssetKind,
  source: string
): AssetError | null {
  if (boundsMatch(relief, other)) return null
  return assetError(
    asset,
    'semantic',
    source,
    `covers ${box(other)} while the relief covers ${box(relief)} — the two must share one coordinate space`
  )
}

/**
 * The size of a grid's `.bin`, as its metadata states it — what the loading bar counts its download against
 * (ATLAS-333). Written by the file's generator, checked against the file by the atlas's tests. **Read only when a bar
 * counts the download** (review ARCH-001): a caller that counts nothing — the Cartographer — never needs it; one that
 * counts has it refused like any field missing, or when it states no byte at all (review QUAL-001: a total of nought
 * would divide the bar into `NaN`).
 * @param asset - which asset family the metadata is of
 * @param value - the metadata, as parsed JSON
 * @param source - where it was loaded from
 * @returns the bytes the `.bin` holds, at least one
 * @throws a schema error when the field is missing or not a whole number of at least one
 */
export function parseFileBytes(asset: AssetKind, value: unknown, source: string): number {
  return parseAsset(asset, source, () =>
    expectInteger(field(value, 'meta')('bytes'), 'meta.bytes', 1)
  )
}
