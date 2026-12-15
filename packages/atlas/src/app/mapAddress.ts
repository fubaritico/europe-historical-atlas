/**
 * **The map's address** (ATLAS-618; the dev, 2026-12-14: _« pourquoi c'est pas `/atlas/1100` ? »_): the year is the
 * path's last segment — `/atlas/1200`. The atlas opens on it, and the address follows the year shown, never filling the
 * browser's history. **No year in the address opens the oldest map** (the dev, 2026-12-15: _« ça doit être toujours la
 * date la plus ancienne … même si c'est 500, même si c'est la moins finie »_); a year with no map, the nearest. **No view
 * in the address** (the dev, the same evening): the view is kept in the tab, and the year's change keeps it; the share
 * link's parameters are a ticket of their own, read once at the arrival, never kept in step. Pure: strings in, values out.
 */

/**
 * The year an address asks the atlas for.
 * @param pathname - the address's path, `/atlas/1200`
 * @param base - where the atlas is served, `/atlas/` (`/` on a bench or in a test)
 * @returns the year; `null` when the path names none, `'unreadable'` when its last segment is not a year
 */
export function yearOfAddress(pathname: string, base: string): number | null | 'unreadable' {
  const rest = pathname.startsWith(base) ? pathname.slice(base.length) : ''
  const segment = rest.replace(/\/$/, '')
  // The atlas's page named by its file is the atlas with no year (review ARCH-002).
  if (segment === '' || segment === 'index.html') return null
  return /^\d{1,4}$/.test(segment) ? Number(segment) : 'unreadable'
}

/**
 * The address of a map, its query kept as it is (a bench's `?icons=…`).
 * @param base - where the atlas is served, `/atlas/`
 * @param year - the year shown
 * @param search - the address's query now, `?…` or empty
 * @returns the path and its query, `/atlas/1200`
 */
export function mapAddressOf(base: string, year: number, search = ''): string {
  return `${base}${String(year)}${search}`
}

/** The year the atlas opens on, and what of the address it could not follow. */
export interface FirstYear {
  /** The year opened. */
  readonly year: number
  /** The year the address named that the atlas has no map for; `null` when it had one or named none. */
  readonly missing: number | null
}

/**
 * The year the atlas opens on: the one the address names when the atlas has its map; **the nearest in date** when it has
 * none — the older of two as near (the dev, 2026-12-15: _« la carte la plus proche en date, ou si égale en écart, la plus
 * ancienne »_); the oldest when the address names no year.
 * @param asked - the year the address names, `null` for none
 * @param years - the years the atlas has maps for, at least one
 * @returns the year, and the year asked that has no map
 * @throws when the atlas has no map at all — its manifest is read and refused before this
 */
export function firstYearOf(asked: number | null, years: readonly number[]): FirstYear {
  if (years.length === 0) throw new Error('the atlas has no map: its manifest lists no year')
  const sorted = [...years].sort((a, b) => a - b)
  if (asked === null) return { year: Math.min(...sorted), missing: null }
  if (sorted.includes(asked)) return { year: asked, missing: null }
  // Ascending, so the first of two as near is the older.
  const nearest = sorted.reduce((best, year) =>
    Math.abs(year - asked) < Math.abs(best - asked) ? year : best
  )
  return { year: nearest, missing: asked }
}
