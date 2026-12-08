/** What a typed or slid opacity settles to. */
export interface SettledOpacity {
  /** The opacity to lay, from `0` to `1`; `null` gives it back to the rule; `undefined` lays nothing. */
  opacity: number | null | undefined
  /** The percent kept when the typed one fell outside 0–100 — to be said — else `null`, a rounding included. */
  clampedTo: number | null
}

/**
 * Read a typed or slid opacity, in percent (the dev, 2026-12-08: *"un champ numérique contraint 0-100"*): empty gives
 * the opacity back to the rule, a number is rounded and brought inside 0–100 — the clamp reported so it is said —, what
 * is not a number lays nothing.
 * @param typed - the field's text, in percent
 * @returns the opacity to lay and whether it was brought inside
 */
export function settledOpacity(typed: string): SettledOpacity {
  if (typed.trim() === '') return { opacity: null, clampedTo: null }
  const value = Number(typed)
  if (!Number.isFinite(value)) return { opacity: undefined, clampedTo: null }
  const kept = Math.min(100, Math.max(0, Math.round(value)))
  // Only a number outside 0–100 is said; one rounded to a whole percent is not.
  return { opacity: kept / 100, clampedTo: value < 0 || value > 100 ? kept : null }
}
