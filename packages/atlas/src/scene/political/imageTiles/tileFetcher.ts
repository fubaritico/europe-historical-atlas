/**
 * **Fetching a year's image tiles as the frames want them** — a few at once, a tile held or in flight never asked
 * again — and what is done when one does not come (the dev, 2026-12-14): **tried again, the tier above it shown
 * meanwhile, never a hole**, each failure a `console.error`; a network failure up to {@link TILE_TRIES} times, a tile
 * that came unreadable or missing at once given up — and a tile given up is handed to `giveUp`, for the reader to be
 * told.
 */

import { tileKey } from './tileFrame'

import type { TileImage } from './tileCache'
import type { TileAt } from './tileFrame'

/** How a tile failed: the network, which may come back, or the file itself, which will not. */
export type TileFailureKind = 'network' | 'unreadable'

/** A tile that could not be had, and why. */
export class TileLoadError extends Error {
  /**
   * @param kind - the network, or the file
   * @param message - what happened
   * @param cause - what was caught, if anything
   */
  constructor(
    readonly kind: TileFailureKind,
    message: string,
    cause?: unknown
  ) {
    super(message, cause === undefined ? undefined : { cause })
    this.name = 'TileLoadError'
  }
}

/** How many times a tile is tried over the network before it is given up (the dev, 2026-12-14). */
export const TILE_TRIES = 3

/** How many tiles are fetched at once. */
export const TILES_IN_FLIGHT = 6

/**
 * How long a tile that failed over the network waits before it is tried again: one second, then two.
 * @param failures - how many times it failed
 * @returns the wait, ms
 */
export function retryAfterMs(failures: number): number {
  return 1000 * 2 ** Math.max(0, failures - 1)
}

/** What the fetcher works with. */
export interface TileFetcherDeps {
  /**
   * Fetch a tile.
   * @param at - the tile
   * @returns the tile, decoded by the browser
   * @throws a {@link TileLoadError}; anything else is read as the network's
   */
  readonly load: (at: TileAt) => Promise<TileImage>
  /**
   * Lay a tile that came — the image is the layer's from here, let go by it whatever comes of it.
   * @param at - the tile
   * @param image - the tile
   * @returns `false` when there was no room for it: tried again after a wait, never counted as a failure
   * @throws when the image is not a tile's — the file is wrong
   */
  readonly place: (at: TileAt, image: TileImage) => boolean
  /**
   * A tile given up — tried {@link TILE_TRIES} times over the network, or unreadable.
   * @param at - the tile
   * @param error - its last failure
   */
  readonly giveUp: (at: TileAt, error: TileLoadError) => void
  /**
   * The time, ms.
   * @returns now
   */
  readonly now: () => number
}

/** The fetcher of one year's tiles. */
export interface TileFetcher {
  /**
   * Ask for a tile, if it is not held, not in flight, not waiting to be tried again and not given up.
   * @param at - the tile
   * @param held - whether it is on the GPU already
   */
  readonly want: (at: TileAt, held: boolean) => void
  /**
   * Whether a tile was given up — it will not come, whatever the camera does.
   * @param key - the tile's key
   * @returns `true` once given up
   */
  readonly gaveUp: (key: string) => boolean
  /**
   * Whether a tile is asked for and not come yet.
   * @param key - the tile's key
   * @returns `true` while it is in flight
   */
  readonly flies: (key: string) => boolean
  /**
   * How many tiles are asked for and not come yet — each will want a place in the store when it comes.
   * @returns the count
   */
  readonly inFlight: () => number
  /** Stop: a tile that comes after is dropped, none is asked again. */
  readonly stop: () => void
}

/** A tile's failures so far. */
interface Failures {
  /** How many. */
  count: number
  /** When it may be tried again, ms; `Infinity` once given up. */
  until: number
}

/**
 * Read what a load threw as a tile's failure.
 * @param error - what was caught
 * @param key - the tile, for the message
 * @returns the failure
 */
function asTileError(error: unknown, key: string): TileLoadError {
  return error instanceof TileLoadError
    ? error
    : new TileLoadError('network', `image tiles: ${key} could not be fetched`, error)
}

/** A fetcher's record of the tiles that failed, or found no room, and when they may be asked again. */
interface FailureBook {
  /**
   * When a tile may be asked again.
   * @param key - the tile
   * @returns the time, ms; `0` when it never failed
   */
  readonly until: (key: string) => number
  /**
   * A tile that failed: counted, said, given up past its tries or when unreadable.
   * @param at - the tile
   * @param key - its key
   * @param error - why
   */
  readonly fail: (at: TileAt, key: string, error: TileLoadError) => void
  /**
   * A tile that came: placed, or — no room — asked again after a wait, never counted as a failure (review QUAL-001).
   * @param at - the tile
   * @param key - its key
   * @param image - the tile
   */
  readonly came: (at: TileAt, key: string, image: TileImage) => void
}

/**
 * The record of a fetcher's failures.
 * @param deps - how a tile is laid and given up, and the clock
 * @returns the record
 */
function failureBook(deps: TileFetcherDeps): FailureBook {
  const failed = new Map<string, Failures>()
  const fail = (at: TileAt, key: string, error: TileLoadError): void => {
    const so = failed.get(key) ?? { count: 0, until: 0 }
    so.count += 1
    console.error(`[atlas] image tiles: ${key} failed (${String(so.count)})`, error)
    const over = error.kind === 'unreadable' || so.count >= TILE_TRIES
    so.until = over ? Infinity : deps.now() + retryAfterMs(so.count)
    failed.set(key, so)
    if (over) deps.giveUp(at, error)
  }
  return {
    until: (key) => failed.get(key)?.until ?? 0,
    fail,
    came: (at, key, image) => {
      try {
        if (deps.place(at, image)) failed.delete(key)
        else
          failed.set(key, {
            count: failed.get(key)?.count ?? 0,
            until: deps.now() + retryAfterMs(1),
          })
      } catch (error: unknown) {
        // Pixels that are not a tile's: the file is wrong, it will not come right.
        fail(at, key, new TileLoadError('unreadable', `image tiles: ${key} is not a tile`, error))
      }
    },
  }
}

/**
 * Build the fetcher of one year's tiles.
 * @param deps - how a tile is fetched, laid and given up, and the clock
 * @returns the fetcher
 */
export function createTileFetcher(deps: TileFetcherDeps): TileFetcher {
  const flying = new Set<string>()
  const book = failureBook(deps)
  let stopped = false
  return {
    want: (at, held) => {
      const key = tileKey(...at)
      if (stopped || held || flying.has(key) || flying.size >= TILES_IN_FLIGHT) return
      if (book.until(key) > deps.now()) return
      flying.add(key)
      deps
        .load(at)
        .then(
          (image) => {
            // A tile that comes after the stop is let go, never laid.
            if (stopped) image.close()
            else book.came(at, key, image)
          },
          (error: unknown) => {
            if (!stopped) book.fail(at, key, asTileError(error, key))
          }
        )
        .finally(() => {
          flying.delete(key)
        })
    },
    gaveUp: (key) => book.until(key) === Infinity,
    flies: (key) => flying.has(key),
    inFlight: () => flying.size,
    stop: () => {
      stopped = true
    },
  }
}
