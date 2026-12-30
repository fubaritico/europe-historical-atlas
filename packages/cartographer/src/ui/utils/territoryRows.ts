import { effectiveSuzerains } from '@europe-historical-atlas/core/data/paintOrder'
import { territoriesWithExtent } from '@europe-historical-atlas/core/editor/extent'

import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'

/** One row of `{Territories}`, as the list shows it. */
export interface TerritoryRow {
  /** The territory's id — what choosing the row aims at. */
  id: string
  /** Its name, verbatim. */
  name: string
  /** Its rank, or `''` when none is set. */
  rank: string
  /** Its dates as `s02` writes them — `"987–"`, `"962–1806"` — or `''` when neither is known. */
  dates: string
  /**
   * The colour it is painted in — its own when pinned, its palette slot otherwise — or `null` when the
   * colour source has none for it, which the list shows as a struck swatch rather than a blank one
   * (QUAL-001): the source colours every territory of the document but an uncoloured one (CARTO-445) — for which the
   * struck swatch stands until the design system gives « no colour » its own; for any other, `null` is a defect made
   * visible.
   */
  colour: string | null
  /**
   * Whether its **extent** holds a ring — its own or a vassal's at any depth (the dev, 2026-10-15: a suzerain
   * made of its vassals has territory). `s02`'s *"marked 'no territory'"* when not.
   */
  hasGround: boolean
  /** How deep in the tree of groups: 0 for a territory owing nobody, 1 for its vassals… — the indent. */
  depth: number
  /** Its suzerain's name, verbatim — what the tree says to assistive tech — or `null` at the top. */
  suzerainName: string | null
  /** Its Wikidata id, or `null` — what `{Cities}`' advanced filters match the sources' holders by (CARTO-370). */
  wikidata: string | null
  /** The number of its CMS territory, when tied to one — what the filters match by where an id is missing (CARTO-591). */
  cmsId?: number
}

/**
 * The territories of a year as `{Territories}` lists them — **the tree of groups** (`s16`, the dev's layer
 * model of 2026-10-11): each territory followed by its vassals, indented, and **the front first at every
 * level**, as Illustrator's Layers panel lists them. So the list *is* the stack: what a Bring to Front
 * does is seen in it, not only on the canvas. Replaces `s01`'s sort by name (`H-33`).
 *
 * Each row shows the swatch, the name and the rank (`s01`), the dates and the *"no territory"* mark
 * (`s02`). Territories caught in a loop of homage come last, at the top level — `documentFaults` says so.
 *
 * Pure: the document and the colours in, rows out, so the list is a literal in its own tests.
 * @param document - the year
 * @param colours - each territory's colour, by id (`core/editor/territoryColours`)
 * @returns one row per territory, in the tree's order
 */
export function territoryRows(
  document: YearDocument,
  colours: ReadonlyMap<string, string>
): TerritoryRow[] {
  const suzerains = effectiveSuzerains(document.territories)
  const children = new Map<string | null, YearTerritory[]>()
  for (const territory of document.territories) {
    const group = suzerains.get(territory.id) ?? null
    const siblings = children.get(group)
    if (siblings === undefined) children.set(group, [territory])
    else siblings.push(territory)
  }
  const withExtent = territoriesWithExtent(document)
  const rows: TerritoryRow[] = []
  const listed = new Set<string>()
  const walk = (territory: YearTerritory, depth: number, suzerainName: string | null): void => {
    if (listed.has(territory.id)) return
    listed.add(territory.id)
    rows.push({
      id: territory.id,
      name: territory.name,
      rank: territory.rank ?? '',
      dates: datesOf(territory.existsFrom, territory.existsTo),
      colour: colours.get(territory.id) ?? null,
      hasGround: withExtent.has(territory.id),
      depth,
      suzerainName,
      wikidata: territory.wikidata,
      ...(territory.cmsId === undefined ? {} : { cmsId: territory.cmsId }),
    })
    // Front first: the list order is back to front, so each level is read backwards.
    for (const vassal of [...(children.get(territory.id) ?? [])].reverse()) {
      walk(vassal, depth + 1, territory.name)
    }
  }
  for (const territory of [...(children.get(null) ?? [])].reverse()) walk(territory, 0, null)
  for (const territory of document.territories) walk(territory, 0, null)
  return rows
}

/**
 * A territory's dates as `s02` writes them.
 * @param from - when it began, or `null`
 * @param to - when it ended, or `null`
 * @returns `"987–"`, `"–1806"`, `"962–1806"`, or `''` when neither is known
 */
function datesOf(from: number | null, to: number | null): string {
  if (from === null && to === null) return ''
  return `${from === null ? '' : String(from)}–${to === null ? '' : String(to)}`
}
