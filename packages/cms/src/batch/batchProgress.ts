/**
 * What `pnpm cms:batch` says at each operation (the dev's rule of 2026-11-28, through the historian: « des journaux
 * mesurés partout »): its rank on the total, what it did, how long it took, and how long the rest should take at the
 * pace so far — `[CMS] 12/340 · create places · créé n° 457 · 0,21 s · reste ~1 min 10 s`.
 */

/**
 * A duration, in French, as short as it reads.
 * @param ms - the duration, in milliseconds
 * @returns « 0,21 s », « 14 s », « 3 min 05 s », « 1 h 02 min »; « NaN s » for a value that is no duration
 */
export function frenchDuration(ms: number): string {
  // A clock gone wrong shows as « NaN s », never as a plausible time (`rules/error-handling.md`)
  if (!(ms >= 10_000)) return `${(ms / 1000).toFixed(2).replace('.', ',')} s`
  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return `${String(seconds)} s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${String(minutes)} min ${String(seconds % 60).padStart(2, '0')} s`
  return `${String(Math.floor(minutes / 60))} h ${String(minutes % 60).padStart(2, '0')} min`
}

/** One operation's line. */
export interface ProgressLine {
  /** Its rank, from 1. */
  readonly rank: number
  /** How many operations the file holds. */
  readonly total: number
  /** The gesture and its collection: « create places ». */
  readonly what: string
  /** What came of it: « créé n° 457 », « refusé : … ». */
  readonly outcome: string
  /** How long it took, in milliseconds. */
  readonly ms: number
  /** How long every operation so far took, in milliseconds. */
  readonly elapsedMs: number
}

/**
 * The line said after an operation, the time left reckoned on the average so far.
 * @param line - the operation's rank, what it did and the times
 * @returns the line
 */
export function progressLine(line: ProgressLine): string {
  const left = line.total - line.rank
  const remaining =
    left === 0 ? 'fini' : `reste ~${frenchDuration((line.elapsedMs / line.rank) * left)}`
  return `[CMS] ${String(line.rank)}/${String(line.total)} · ${line.what} · ${line.outcome} · ${frenchDuration(line.ms)} · ${remaining}`
}
