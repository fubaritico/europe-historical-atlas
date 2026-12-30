/**
 * **A map's files asked for together** (the dev, 2026-12-14: a map not prepared took 1.3 s on the site). A change of
 * year read its files in three waves, each waiting for the last: the year's territories, then the files the build prepared
 * (`year.ready.bin`, and then `fills.tiles.bin`, gone since 2026-12-15), then its names once the map was laid — three round trips to the host, measured
 * at 210 to 330 ms each. They depend on the year alone, so they are started together the moment a map is asked for, and
 * each step takes its own when it comes to it.
 *
 * A file started and never taken — the reader asked for another year meanwhile — is dropped once
 * {@link EARLY_FILES_KEPT} more recent ones wait: nothing is lost but the bytes.
 */

import type { MapAssetSources } from './assets'
import type { Locale } from '@europe-historical-atlas/core/i18n/locale'

/**
 * How many years' files one read keeps waiting for their step, at most — each read its own: the year asked, a year being
 * prepared beside it, and room for the reader's quick changes.
 */
export const EARLY_FILES_KEPT = 6

/** A read that can be started before its step asks for it. */
export interface EarlyRead<A extends readonly unknown[], R> {
  /**
   * Read: the read started early for these arguments, taken once, or a read of its own.
   * @param args - the read's arguments
   * @returns what the read gives
   */
  load: (...args: A) => Promise<R>
  /**
   * Start the read now, for its step to take.
   * @param args - the read's arguments
   */
  start: (...args: A) => void
  /** Let go of every read started and not taken. */
  clear: () => void
}

/**
 * A read made startable early.
 * @param load - the read
 * @param keyOf - what tells two reads apart
 * @returns the read and its early start
 */
export function earlyRead<A extends readonly unknown[], R>(
  load: (...args: A) => Promise<R>,
  keyOf: (...args: A) => string
): EarlyRead<A, R> {
  const started = new Map<string, Promise<R>>()
  return {
    load: (...args) => {
      const key = keyOf(...args)
      const early = started.get(key)
      if (early === undefined) return load(...args)
      started.delete(key)
      return early
    },
    start: (...args) => {
      const key = keyOf(...args)
      if (started.has(key)) return
      const read = load(...args)
      // A failure belongs to the step that takes the read: it gets this very promise, rejected, and says it as it would
      // have. Until it is taken, the browser must not report it as unhandled — nor at all if the year is left: that
      // year was not shown, and asked again it takes this read, or reads anew once it was dropped.
      read.catch(() => undefined)
      started.set(key, read)
      // The oldest dropped first: a Map keeps its keys in the order they were set.
      for (const old of started.keys()) {
        if (started.size <= EARLY_FILES_KEPT) break
        started.delete(old)
      }
    },
    clear: () => {
      started.clear()
    },
  }
}

/** The map's sources, three of them startable early, and the start of a year's files. */
export interface EarlyFiles {
  /** The sources, the year's prepared files and names taken from their early start when there is one. */
  readonly assets: MapAssetSources
  /**
   * Start every file a map is laid from but its territories: the year the build prepared, its image tiles' description,
   * its names.
   * @param year - the map's year
   */
  readonly startYear: (year: number) => void
  /** Let go of the files started and not taken — at the pipeline's teardown. */
  readonly clear: () => void
}

/**
 * The sources whose year files can be started together.
 * @param assets - the map's sources
 * @param locale - the language the names are read in
 * @returns the sources and the start of a year's files
 */
export function withEarlyFiles(assets: MapAssetSources, locale: Locale): EarlyFiles {
  const ready = earlyRead((year: number) => assets.readyYear.load(year), String)
  const tiles = earlyRead((year: number) => assets.imageTiles.meta(year), String)
  const names = earlyRead(
    (year: number, language: Locale) => assets.bakedNames.load(year, language),
    (year, language) => `${String(year)} ${language}`
  )
  return {
    assets: {
      ...assets,
      readyYear: { load: ready.load },
      imageTiles: { ...assets.imageTiles, meta: tiles.load },
      bakedNames: { load: names.load },
    },
    startYear: (year) => {
      ready.start(year)
      tiles.start(year)
      names.start(year, locale)
    },
    clear: () => {
      ready.clear()
      tiles.clear()
      names.clear()
    },
  }
}
