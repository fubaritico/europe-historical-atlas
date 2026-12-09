/**
 * The bound of a list of the pages of sources (ATLAS-617, `files/plans/atlas/sources-pages.md` § 3): a list too long
 * for a page is cut into pages by the alphabet, each saying its range — the kingdom of Germany in 1400 holds 3 256
 * cities under one vassal. A rule of the index, not of the page that shows it.
 */

/** The most lines a page of a list holds. */
export const PAGE_LIMIT = 200

/** One page of a list cut by the alphabet. */
export interface AlphabetPage<T> {
  /** The name of its first line — where its range begins. */
  readonly from: string
  /** The name of its last line — where its range ends. */
  readonly to: string
  /** Its lines, in the alphabet's order. */
  readonly items: readonly T[]
}

/** French order: accents and case do not part two names. */
const COLLATOR = new Intl.Collator('fr', { sensitivity: 'base', numeric: true })

/**
 * Order two names as every list of the pages of sources does.
 * @param a - one name
 * @param b - another
 * @returns negative, zero or positive, as `Array.prototype.sort` asks
 */
export function compareNames(a: string, b: string): number {
  return COLLATOR.compare(a, b)
}

/**
 * The first letter a name is filed under.
 * @param name - the name
 * @returns its first character, without accent, in upper case
 */
function initial(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .slice(0, 1)
    .toUpperCase()
}

/**
 * The name at an index the caller knows is inside the list.
 * @param names - the names
 * @param at - the index
 * @returns the name
 * @throws {RangeError} when the index is outside the list — a defect of this module, never a line's
 */
function nameAt(names: readonly string[], at: number): string {
  const name = names[at]
  if (name === undefined) throw new RangeError(`[core] no line ${String(at)} in a list being paged`)
  return name
}

/**
 * Where a page starting at `start` ends: at the limit, moved back to the last change of letter inside the page when
 * there is one — so a letter is not cut in two unless it fills a page alone.
 * @param names - every name, sorted
 * @param start - the page's first index
 * @param limit - the most lines a page holds
 * @returns the index after the page's last line
 */
function pageEnd(names: readonly string[], start: number, limit: number): number {
  const end = start + limit
  if (end >= names.length) return names.length
  for (let at = end; at > start + 1; at--) {
    if (initial(nameAt(names, at)) !== initial(nameAt(names, at - 1))) return at
  }
  return end
}

/**
 * Cut a list into pages by the alphabet. Nothing is left out and nothing is listed twice: the pages, joined, are the
 * list sorted.
 * @param items - the lines, in any order
 * @param nameOf - the name a line is sorted and filed by
 * @param limit - the most lines a page holds
 * @returns the pages, in the alphabet's order — none for an empty list, one for a list within the limit
 * @throws {RangeError} when the limit is not a whole number of at least one
 */
export function alphabetPages<T>(
  items: readonly T[],
  nameOf: (item: T) => string,
  limit: number = PAGE_LIMIT
): AlphabetPage<T>[] {
  if (!Number.isInteger(limit) || limit < 1)
    throw new RangeError(
      `[core] a page holds a whole number of lines, at least one: ${String(limit)}`
    )
  const sorted = [...items].sort((a, b) => compareNames(nameOf(a), nameOf(b)))
  const names = sorted.map(nameOf)
  const pages: AlphabetPage<T>[] = []
  for (let start = 0; start < sorted.length;) {
    const end = pageEnd(names, start, limit)
    pages.push({
      from: nameAt(names, start),
      to: nameAt(names, end - 1),
      items: sorted.slice(start, end),
    })
    start = end
  }
  return pages
}
