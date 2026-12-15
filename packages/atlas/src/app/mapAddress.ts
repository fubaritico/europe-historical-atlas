/**
 * **The map's address** (ATLAS-618, scenario s16; the dev, 2026-12-14: _« pourquoi c'est pas `/atlas/1100` ? »_): the
 * year is the path's last segment — `/atlas/1200` — and the view rides in the query — `?vue=<x>,<z>,<zoom>`. The atlas
 * opens on what the address says, and the address follows the year shown and the view, never filling the browser's
 * history. **No year in the address opens the oldest map** (the dev, 2026-12-15: _« ça doit être toujours la date la
 * plus ancienne … même si c'est 500, même si c'est la moins finie »_); a year with no map, the nearest. Pure: strings in,
 * values out.
 */

import type { MapCameraState } from '../controls/mapCameraStore'

/** The query's key for the view. */
export const VIEW_PARAM = 'vue'

/** Decimals a view's coordinates and zoom are written with: a ten-thousandth of the plane, far under a pixel. */
const VIEW_DECIMALS = 4

/** What the address asks for: each part absent, read, or present and unreadable. */
export interface AskedMap {
  /** The year: `null` when the path names none, `'unreadable'` when its last segment is not a year. */
  readonly year: number | null | 'unreadable'
  /** The view: `null` when the query has none, `'unreadable'` when it is not three finite numbers. */
  readonly view: MapCameraState | null | 'unreadable'
}

/**
 * Read what an address asks the atlas for.
 * @param pathname - the address's path, `/atlas/1200`
 * @param search - its query, `?vue=0.5,-1.2,0.65`, or empty
 * @param base - where the atlas is served, `/atlas/` (`/` on a bench or in a test)
 * @returns the year and the view asked
 */
export function readMapAddress(pathname: string, search: string, base: string): AskedMap {
  const rest = pathname.startsWith(base) ? pathname.slice(base.length) : ''
  const segment = rest.replace(/\/$/, '')
  // The atlas's page named by its file is the atlas with no year (review ARCH-002).
  const year =
    segment === '' || segment === 'index.html'
      ? null
      : /^\d{1,4}$/.test(segment)
        ? Number(segment)
        : 'unreadable'
  const raw = new URLSearchParams(search).get(VIEW_PARAM)
  return { year, view: raw === null ? null : viewOf(raw) }
}

/**
 * A view written in the query.
 * @param raw - `<x>,<z>,<zoom>`
 * @returns the view, or `'unreadable'` when it is not three finite numbers, the zoom within `[0, 1]`
 */
function viewOf(raw: string): MapCameraState | 'unreadable' {
  const parts = raw.split(',')
  if (parts.length !== 3 || parts.some((part) => part.trim() === '')) return 'unreadable'
  const [x, z, zoom] = parts.map(Number) as [number, number, number]
  if (![x, z, zoom].every(Number.isFinite) || zoom < 0 || zoom > 1) return 'unreadable'
  return { target: [x, 0, z], zoom }
}

/**
 * The address of a map and a view, the query's other keys kept (a bench's `?icons=…`).
 * @param base - where the atlas is served, `/atlas/`
 * @param year - the year shown
 * @param view - the view, or `null` to write none
 * @param search - the address's query now
 * @returns the path and its query, `/atlas/1200?vue=0.5,-1.2,0.65`
 */
export function mapAddressOf(
  base: string,
  year: number,
  view: MapCameraState | null,
  search = ''
): string {
  const params = new URLSearchParams(search)
  if (view === null) params.delete(VIEW_PARAM)
  else {
    const [x, , z] = view.target
    params.set(VIEW_PARAM, [x, z, view.zoom].map((n) => trimmed(n)).join(','))
  }
  // The commas kept as they are: the address stays readable.
  const query = params.toString().replaceAll('%2C', ',')
  return `${base}${String(year)}${query === '' ? '' : `?${query}`}`
}

/**
 * A number with at most {@link VIEW_DECIMALS} decimals, no trailing zero, never `-0`.
 * @param n - the number
 * @returns its text
 */
function trimmed(n: number): string {
  const rounded = Number(n.toFixed(VIEW_DECIMALS))
  return String(Object.is(rounded, -0) ? 0 : rounded)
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
