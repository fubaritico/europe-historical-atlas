/** What a territory's CMS name is made of. */
export interface DatedTerritory {
  /** Its name, « royaume de Pologne ». */
  readonly name: string
  /** The year it exists from, or nothing. */
  readonly existsFrom?: number | null | undefined
  /** The year it exists to, or nothing. */
  readonly existsTo?: number | null | undefined
}

/**
 * A year of the span: « 1386 », « 44 av. J.-C. », « ? » when it is not known.
 * @param year - the year, or nothing
 * @returns the text
 */
function yearText(year: number | null | undefined): string {
  if (year === null || year === undefined) return '?'
  return year < 0 ? `${String(-year)} av. J.-C.` : String(year)
}

/**
 * The name that tells a territory from its namesakes in the CMS's lists and in the Cartographer's search (CMS-804; the
 * dev, 2026-12-25): « royaume de Pologne 1386-1569 » beside « royaume de Pologne 1138-1320 ». **Never
 * written on a map**, which writes the name. The CMS stores it at each save; the Cartographer computes the same one.
 * @param territory - its name and its years
 * @returns the whole name, then the years; the name alone when no year is known
 */
export function cmsNameOf(territory: DatedTerritory): string {
  const { existsFrom, existsTo } = territory
  const name = territory.name.trim()
  if ((existsFrom ?? null) === null && (existsTo ?? null) === null) return name
  return `${name} ${yearText(existsFrom)}-${yearText(existsTo)}`
}
