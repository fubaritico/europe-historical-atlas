/**
 * A source's address on the disk (`meta.path`) as the base keeps it: a path from the disk's root (`/Volumes/…`) or a
 * link (`https://…`). A relative one (`atlas et livres/livres/…`) never equals the absolute one the base holds, so a
 * file run again would create its source a second time (the historians, 2026-12-13). Refused, never completed — the
 * CMS does not know where the disk is mounted (the coder's call while the dev was remote, 2026-12-15).
 *
 * Only what compares by equality is checked — `equals`, `in`, a bare value: those are the keys that find a source
 * again. A fragment searched with `like` or `contains` is a search, not a key.
 */

/** The operators that compare a whole address, so could miss the one the base keeps. */
const EQUALITY = new Set(['equals', 'in'])

/**
 * Whether a value is a plain object.
 * @param value - anything
 * @returns `true` for an object that is not an array
 */
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Whether an address is written as the base keeps it.
 * @param path - the value written
 * @returns `true` for an absolute path or a link
 */
export function isKeptPath(path: string): boolean {
  return path.startsWith('/') || /^[a-z][a-z0-9+.-]*:\/\//i.test(path)
}

/**
 * The strings a filter's condition on `meta.path` compares by equality.
 * @param condition - the value under the key `meta.path`: an operator object, or a bare value
 * @returns the addresses compared
 */
function comparedPaths(condition: unknown): string[] {
  const values = isObject(condition)
    ? Object.entries(condition)
        .filter(([operator]) => EQUALITY.has(operator))
        .map(([, value]) => value)
    : [condition]
  return values.flat().filter((value): value is string => typeof value === 'string')
}

/**
 * Every address a filter compares to `meta.path` by equality, however deep under `and` and `or`.
 * @param where - a filter, or anything
 * @returns the addresses compared
 */
export function filterPaths(where: unknown): string[] {
  if (Array.isArray(where)) return where.flatMap(filterPaths)
  if (!isObject(where)) return []
  return Object.entries(where).flatMap(([key, value]) =>
    key === 'meta.path' ? comparedPaths(value) : filterPaths(value)
  )
}

/**
 * What is wrong with the addresses a source's operation writes or looks for.
 * @param raw - the operation as written
 * @returns the refusal, or `null` when it is not on a source or every address is absolute or a link
 */
export function sourcePathFault(raw: Readonly<Record<string, unknown>>): string | null {
  if (raw.collection !== 'sources') return null
  const meta = isObject(raw.data) ? raw.data.meta : undefined
  const written = isObject(meta) && typeof meta.path === 'string' ? [meta.path] : []
  const relative = [...written, ...filterPaths(raw.match), ...filterPaths(raw.where)].find(
    (path) => !isKeptPath(path)
  )
  if (relative === undefined) return null
  return `\`meta.path\` « ${relative} » est relatif : écrire le chemin entier (/Volumes/Acer/atlas-historien/…) ou un lien, comme la base le garde — sinon la source serait recréée`
}
