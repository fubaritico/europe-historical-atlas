/**
 * **The years being computed ahead** (ATLAS-396, the dev, 2026-11-10: _"it should start at once … so nothing is lost"_):
 * a map prepared in the background registers its compute here — the year read, settled and cut in the worker — so that
 * the reader's click on that map **joins it where it stands** rather than starting a load of its own beside it, both
 * then waiting on the one worker.
 *
 * **Under a stamp**: a compute is taken only under the settings and relief it was started with (`MapLayers.yearStamp`) —
 * the shelf's own rule; one started under others is let go, and the year is loaded as any year.
 *
 * **Holds promises, not results**: a compute that fails leaves the register, so a later preparation tries again; its
 * failure is the one who awaits it to say — the click tells it as the year's, the buffer qualifies it.
 *
 * **Keeps each compute's progress** (EHA-595, the dev, 2026-11-30: the bar stayed empty on a click on a map computed
 * ahead): the last step a compute said is kept, and the click that takes it **follows** it from there — the bar starts
 * where the compute stands, then moves with it.
 *
 * Holds no year and no worker of its own: what computes is handed in, so every branch runs under a test with literals.
 */

import type { ProgressReport } from '@europe-historical-atlas/core/pipeline/mapCompute'

/** A compute's progress, kept so that a reader joining late sees where it stands. */
interface Progress {
  /** The last step it said — its fraction and its phase — or `null` before its first. */
  last: Parameters<ProgressReport> | null
  /** Who follows it. */
  readonly followers: Set<ProgressReport>
}

/** A compute in the register: what it will give, the stamp it was started under, and its progress. */
interface Entry<T> {
  /** What the compute gives. */
  readonly result: Promise<T>
  /** The settings and relief it was started under. */
  readonly stamp: string
  /** Its progress. */
  readonly progress: Progress
}

/** A compute taken by the reader: what it will give, and how to follow it on the bar. */
export interface TakenCompute<T> {
  /** What the compute gives. */
  readonly result: Promise<T>
  /**
   * Follow its progress: the step it stands at now, at once, then each step it says.
   * @param report - where its progress goes
   */
  readonly follow: (report: ProgressReport) => void
}

/** The register. */
export interface ComputedYears<T> {
  /**
   * The compute of a year under a stamp — the one in flight, or a new one started now.
   * @param year - the year
   * @param stamp - the settings and relief now
   * @param compute - what computes it, run only when none is in flight under this stamp; handed where its progress goes
   * @returns what the compute gives
   */
  start: (
    year: number,
    stamp: string,
    compute: (report: ProgressReport) => Promise<T>
  ) => Promise<T>
  /**
   * Take a year's compute out of the register — the reader asked for that map.
   * @param year - the year
   * @param stamp - the settings and relief now
   * @returns what it will give and how to follow it; `null` when none is in flight, or one started under another stamp
   *   (let go)
   */
  take: (year: number, stamp: string) => TakenCompute<T> | null
  /**
   * Whether this very compute is still the register's — not taken by the reader, nor let go (Copilot's review of PR #7):
   * a compute taken is the taker's, and only its owner may lay or close what it gave.
   * @param year - the year
   * @param result - what the compute gives, as `start` returned it
   * @returns `true` while it is registered
   */
  holds: (year: number, result: Promise<T>) => boolean
  /**
   * Let go of a year's compute — its map set aside, or nothing to lay.
   * @param year - the year
   */
  forget: (year: number) => void
  /**
   * Let go of every compute but these years' — the window of maps moved.
   * @param years - the years to keep
   */
  keepOnly: (years: readonly number[]) => void
}

/**
 * Build the register.
 * @returns it, empty
 */
export function createComputedYears<T>(): ComputedYears<T> {
  const entries = new Map<number, Entry<T>>()
  return {
    start(year, stamp, compute) {
      const held = entries.get(year)
      if (held?.stamp === stamp) return held.result
      const progress: Progress = { last: null, followers: new Set() }
      const result = compute((fraction, phase) => {
        progress.last = [fraction, phase]
        for (const follower of progress.followers) follower(fraction, phase)
      })
      const entry = { result, stamp, progress }
      entries.set(year, entry)
      // A failure leaves the register — only this very entry, never a newer one set since — and stays the awaiter's.
      void result.catch(() => {
        if (entries.get(year) === entry) entries.delete(year)
      })
      return result
    },
    take(year, stamp) {
      const held = entries.get(year)
      entries.delete(year)
      if (held?.stamp !== stamp) return null
      const { progress } = held
      return {
        result: held.result,
        follow(report) {
          if (progress.last !== null) report(...progress.last)
          progress.followers.add(report)
        },
      }
    },
    holds(year, result) {
      return entries.get(year)?.result === result
    },
    forget(year) {
      entries.delete(year)
    },
    keepOnly(years) {
      for (const year of [...entries.keys()]) if (!years.includes(year)) entries.delete(year)
    },
  }
}
