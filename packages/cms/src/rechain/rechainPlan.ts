import {
  authorityElementIndex,
  elementsInForce,
} from '@europe-historical-atlas/core/data/territoryChain'

import type { EventDateFields, MomentFields } from '../fields/historicalDate'
import type { LinkNature } from '../fields/linkNature'
import type { AuthorityElement } from '@europe-historical-atlas/core/data/territoryChain'
import type { HistoricalMoment } from '@europe-historical-atlas/core/time/historicalDate'

/**
 * The rechaining's plan (CMS-776, epic CMS-772; the dev, 2026-12-22) — the titles and the hierarchical links of the base
 * turned into “under the authority of” elements, and every city's sheet put under the territory of its title. Pure: the rows in, the
 * elements, the sheets' changes and the report out; the command writes them, the proof checks them.
 *
 * 1. **A link** → an element of its vassal title's territory under its suzerain title's territory, its nature, its
 *    dates and its lines; the vassal's person a bonus. **A title ticked « souverain »** → a sovereign element over its
 *    dates.
 * 2. **One element per suzerain, never one per person**: along a territory's life, by nature, the elements that follow
 *    one another under the same suzerain — overlapping or touching — merge into one, their persons and lines kept.
 * 3. **Nothing is shown more certain than it is**: a territory an element or a sheet needs at a year, which nothing
 *    covers then, gets an « unknown » element from that year — never a sovereign one.
 * 4. **A sheet** → `underAuthorityOf` its title's territory, `holderPerson` its title's person.
 * Every case the old model could not say plainly is listed in the report, for the historian to arbitrate.
 */

/** A source line as the base stores it on a title or a link. */
export interface RowLine {
  /** The source. */
  readonly source: number
  /** Where in it. */
  readonly where?: string | null
  /** The quotation. */
  readonly quotation?: string | null
  /** The name as written. */
  readonly asWritten?: string | null
}

/** A title as the plan reads it. */
export interface TitleRow {
  /** Its id. */
  readonly id: number
  /** Its person. */
  readonly person: number | null
  /** Its territory. */
  readonly territory: number | null
  /** Its dates. */
  readonly date: EventDateFields
  /** Ticked « souverain ». */
  readonly sovereign: boolean
  /** Its source lines. */
  readonly lines: readonly RowLine[]
}

/** A hierarchical link as the plan reads it. */
export interface LinkRow {
  /** Its id. */
  readonly id: number
  /** The vassal's title. */
  readonly vassal: number | null
  /** The suzerain's title. */
  readonly suzerain: number | null
  /** Its nature. */
  readonly nature: LinkNature
  /** Its dates. */
  readonly date: EventDateFields
  /** Its source lines. */
  readonly lines: readonly RowLine[]
}

/** A city's sheet as the plan reads it. */
export interface SheetRow {
  /** Its id. */
  readonly id: number
  /** Its holder's title. */
  readonly holderTitle: number | null
  /** The year it starts. */
  readonly year: number | null
  /** Already under a territory — left as it is. */
  readonly underAuthorityOf: number | null
}

/** An “under the authority of” element the plan writes. */
export interface PlannedElement {
  /** The territory it is of. */
  readonly territory: number
  /** What is above it. */
  readonly answersTo: 'suzerain' | 'sovereign' | 'unknown'
  /** The suzerain territory, when there is one. */
  readonly suzerain: number | null
  /** Its nature. */
  readonly nature: LinkNature
  /** Its dates, as the base stores them. */
  readonly date: { readonly start: MomentFields; readonly end: MomentFields | null }
  /** The persons, as a bonus. */
  readonly persons: readonly number[]
  /** Its source lines. */
  readonly lines: readonly RowLine[]
  /** The links it comes from. */
  readonly links: readonly number[]
  /** The titles it comes from. */
  readonly titles: readonly number[]
}

/** The change a sheet gets. */
export interface SheetChange {
  /** The sheet. */
  readonly id: number
  /** The territory it is under. */
  readonly territory: number
  /** Its holder, as a bonus. */
  readonly person: number | null
}

/** Why a territory got an « unknown » element. */
export interface AddedUnknown {
  /** The territory. */
  readonly territory: number
  /** The year it starts. */
  readonly year: number
  /** An element needs it as its suzerain then, or a sheet as its territory. */
  readonly why: 'suzerain' | 'sheet'
}

/** What the plan could not say plainly — the historian's to arbitrate. */
export interface RechainReport {
  /** Links from a territory to itself: not taken. */
  readonly selfLinks: number[]
  /** Links with the same person on both sides — perhaps a personal union, read as a dependence. */
  readonly samePerson: number[]
  /** Titles ticked « souverain » whose territory also has a link up. */
  readonly sovereignWithSuzerain: number[]
  /** Links or titles whose title, territory or start year is missing: not taken. */
  readonly unreadable: { readonly kind: 'link' | 'title'; readonly id: number }[]
  /** The « unknown » elements added. */
  readonly addedUnknown: AddedUnknown[]
  /** Sheets whose title has no territory, or is gone: left without a territory. */
  readonly sheetsWithoutTerritory: number[]
}

/** The plan: the elements, the sheets' changes, the report. */
export interface RechainPlan {
  /** The elements to create. */
  readonly elements: PlannedElement[]
  /** The sheets to put under a territory. */
  readonly sheets: SheetChange[]
  /** What could not be said plainly. */
  readonly report: RechainReport
}

/** An element being built, mutable while it merges. */
interface Draft {
  territory: number
  answersTo: 'suzerain' | 'sovereign' | 'unknown'
  suzerain: number | null
  nature: LinkNature
  start: MomentFields
  end: MomentFields | null
  persons: number[]
  lines: RowLine[]
  links: number[]
  titles: number[]
}

/**
 * The year of a planned moment — every one is checked to have it before it is planned.
 * @param fields - the stored moment
 * @returns its year
 * @throws when it has none: a moment the plan did not check, a defect said loudly
 */
function yearOf(fields: MomentFields): number {
  if (typeof fields.year !== 'number')
    throw new Error('[CMS] rechain: a planned moment has no year')
  return fields.year
}

/**
 * A moment as `core` reads it — the year alone counts in a chain (`territoryChain`).
 * @param fields - the stored moment
 * @returns the moment
 */
function momentOf(fields: MomentFields): HistoricalMoment {
  return {
    year: yearOf(fields),
    month: null,
    day: null,
    calendar: null,
    circa: false,
    margin: null,
  }
}

/**
 * The end of a stored date, when it has a year.
 * @param date - the stored date
 * @returns its end, or `null`
 */
function endOf(date: EventDateFields): MomentFields | null {
  return typeof date.end?.year === 'number' ? date.end : null
}

/**
 * A draft as `core`'s chain reads it.
 * @param draft - the draft
 * @param id - its number in the plan
 * @returns the element
 */
function asElement(draft: Draft, id: number): AuthorityElement {
  const base = {
    id,
    territory: draft.territory,
    nature: draft.nature,
    start: momentOf(draft.start),
    end: draft.end === null ? null : momentOf(draft.end),
    persons: draft.persons.map((person) => ({ person, from: null })),
  }
  if (draft.answersTo !== 'suzerain') return { ...base, answersTo: draft.answersTo }
  if (draft.suzerain === null)
    throw new Error('[CMS] rechain: a planned element under a suzerain names none')
  return { ...base, answersTo: 'suzerain', suzerain: draft.suzerain }
}

/**
 * Whether two drafts of one lane say the same thing above the territory.
 * @param a - one draft
 * @param b - the next
 * @returns `true` for the same answer and the same suzerain
 */
function sameAbove(a: Draft, b: Draft): boolean {
  return a.answersTo === b.answersTo && a.suzerain === b.suzerain
}

/**
 * The end of two drafts merged: open when the later is, else the later of their ends.
 * @param first - the earlier draft
 * @param next - the one that follows it
 * @returns the merged end
 */
function mergedEnd(first: Draft, next: Draft): MomentFields | null {
  if (next.end === null) return null
  if (first.end === null) return next.end
  return yearOf(next.end) > yearOf(first.end) ? next.end : first.end
}

/**
 * Whether a draft follows another under the same suzerain, overlapping or touching it.
 * @param first - the earlier draft
 * @param next - the one that follows it
 * @returns `true` when they make one element
 */
function continues(first: Draft, next: Draft): boolean {
  if (!sameAbove(first, next)) return false
  return first.end === null || yearOf(next.start) <= yearOf(first.end) + 1
}

/**
 * Take a draft into the one it continues: its end, its persons, its lines, its origins.
 * @param into - the earlier draft, mutated
 * @param next - the one that continues it
 */
function absorb(into: Draft, next: Draft): void {
  into.end = mergedEnd(into, next)
  for (const person of next.persons) if (!into.persons.includes(person)) into.persons.push(person)
  into.lines.push(...next.lines)
  into.links.push(...next.links)
  into.titles.push(...next.titles)
}

/**
 * Merge a lane's drafts: sorted by start, a draft that follows one under the same suzerain — overlapping or touching
 * it — becomes one with it. Two readings of one start stay two.
 * @param lane - the drafts of one territory and one nature
 * @returns the merged drafts
 */
function mergeLane(lane: readonly Draft[]): Draft[] {
  const sorted = [...lane].sort(
    (a, b) =>
      yearOf(a.start) - yearOf(b.start) ||
      `${a.answersTo}${String(a.suzerain)}`.localeCompare(`${b.answersTo}${String(b.suzerain)}`)
  )
  const out: Draft[] = []
  for (const draft of sorted) {
    const last = out.at(-1)
    if (last !== undefined && continues(last, draft)) absorb(last, draft)
    else
      out.push({
        ...draft,
        persons: [...draft.persons],
        lines: [...draft.lines],
        links: [...draft.links],
        titles: [...draft.titles],
      })
  }
  return out
}

/** A link's two ends, read through their titles. */
interface LinkEnds {
  /** The vassal's territory. */
  readonly below: number
  /** The suzerain's territory. */
  readonly above: number
  /** The vassal's person. */
  readonly person: number | null
  /** Whether the suzerain's person is the vassal's. */
  readonly samePerson: boolean
  /** When it starts. */
  readonly start: MomentFields
}

/**
 * A link's two ends, or `null` when a title, a territory or the start year is missing.
 * @param link - the link
 * @param titleById - the titles, by id
 * @returns its ends
 */
function linkEnds(link: LinkRow, titleById: ReadonlyMap<number, TitleRow>): LinkEnds | null {
  const vassal = titleById.get(link.vassal ?? Number.NaN)
  const suzerain = titleById.get(link.suzerain ?? Number.NaN)
  const start = link.date.start
  if (vassal === undefined || suzerain === undefined) return null
  if (vassal.territory === null || suzerain.territory === null) return null
  if (typeof start?.year !== 'number') return null
  return {
    below: vassal.territory,
    above: suzerain.territory,
    person: vassal.person,
    samePerson: vassal.person !== null && vassal.person === suzerain.person,
    start,
  }
}

/**
 * The draft a link gives, or why it gives none — listed in the report.
 * @param link - the link
 * @param titleById - the titles, by id
 * @param report - where the cases are listed
 * @returns the draft, or `null`
 */
function linkDraft(
  link: LinkRow,
  titleById: ReadonlyMap<number, TitleRow>,
  report: RechainReport
): Draft | null {
  const ends = linkEnds(link, titleById)
  if (ends === null) {
    report.unreadable.push({ kind: 'link', id: link.id })
    return null
  }
  if (ends.below === ends.above) {
    report.selfLinks.push(link.id)
    return null
  }
  if (ends.samePerson) report.samePerson.push(link.id)
  return {
    territory: ends.below,
    answersTo: 'suzerain',
    suzerain: ends.above,
    nature: link.nature,
    start: ends.start,
    end: endOf(link.date),
    persons: ends.person === null ? [] : [ends.person],
    lines: [...link.lines],
    links: [link.id],
    titles: [],
  }
}

/**
 * The draft a title ticked « souverain » gives, or why it gives none.
 * @param title - the title, ticked
 * @param report - where the cases are listed
 * @returns the draft, or `null`
 */
function sovereignDraft(title: TitleRow, report: RechainReport): Draft | null {
  const start = title.date.start
  if (title.territory === null || typeof start?.year !== 'number') {
    report.unreadable.push({ kind: 'title', id: title.id })
    return null
  }
  return {
    territory: title.territory,
    answersTo: 'sovereign',
    suzerain: null,
    nature: 'effective',
    start,
    end: endOf(title.date),
    persons: title.person === null ? [] : [title.person],
    lines: [...title.lines],
    links: [],
    titles: [title.id],
  }
}

/**
 * The drafts the links and the sovereign titles give, before they merge.
 * @param titles - the titles
 * @param links - the links
 * @param report - where the cases are listed
 * @returns the drafts
 */
function draftsOf(
  titles: readonly TitleRow[],
  links: readonly LinkRow[],
  report: RechainReport
): Draft[] {
  const titleById = new Map(titles.map((title) => [title.id, title]))
  const fromLinks = links
    .map((link) => linkDraft(link, titleById, report))
    .filter((d): d is Draft => d !== null)
  const linked = new Set(fromLinks.map((draft) => draft.territory))
  const fromTitles = titles
    .filter((title) => title.sovereign)
    .map((title) => {
      if (title.territory !== null && linked.has(title.territory))
        report.sovereignWithSuzerain.push(title.id)
      return sovereignDraft(title, report)
    })
    .filter((d): d is Draft => d !== null)
  return [...fromLinks, ...fromTitles]
}

/**
 * Give a territory an « unknown » element from a year where nothing covers it then.
 * @param drafts - the elements so far, by territory, mutated
 * @param territory - the territory
 * @param year - the year it is needed at
 * @param why - who needs it
 * @param report - where it is listed
 */
function coverAt(
  drafts: Map<number, Draft[]>,
  territory: number,
  year: number,
  why: AddedUnknown['why'],
  report: RechainReport
): void {
  const own = drafts.get(territory) ?? []
  const index = authorityElementIndex(own.map((draft, at) => asElement(draft, at)))
  if (elementsInForce(index, territory, year).length > 0) return
  own.push({
    territory,
    answersTo: 'unknown',
    suzerain: null,
    nature: 'effective',
    start: { year },
    end: null,
    persons: [],
    lines: [],
    links: [],
    titles: [],
  })
  drafts.set(territory, own)
  report.addedUnknown.push({ territory, year, why })
}

/**
 * The drafts merged, by territory.
 * @param drafts - the drafts of the links and the sovereign titles
 * @returns the merged drafts, by territory
 */
function mergedByTerritory(drafts: readonly Draft[]): Map<number, Draft[]> {
  const lanes = new Map<string, Draft[]>()
  for (const draft of drafts) {
    const key = `${String(draft.territory)}|${draft.nature}`
    lanes.set(key, [...(lanes.get(key) ?? []), draft])
  }
  const byTerritory = new Map<number, Draft[]>()
  for (const lane of lanes.values())
    for (const draft of mergeLane(lane))
      byTerritory.set(draft.territory, [...(byTerritory.get(draft.territory) ?? []), draft])
  return byTerritory
}

/**
 * The sheets put under their title's territory, each territory covered at the sheet's year.
 * @param sheets - the sheets
 * @param titles - the titles
 * @param byTerritory - the elements so far, by territory, mutated
 * @param report - where the cases are listed
 * @returns the sheets' changes
 */
function sheetChanges(
  sheets: readonly SheetRow[],
  titles: readonly TitleRow[],
  byTerritory: Map<number, Draft[]>,
  report: RechainReport
): SheetChange[] {
  const titleById = new Map(titles.map((title) => [title.id, title]))
  const changes: SheetChange[] = []
  // By year, so an « unknown » added for a sheet covers the later sheets of its territory too
  const byYear = [...sheets].sort(
    (a, b) => (a.year ?? Number.NEGATIVE_INFINITY) - (b.year ?? Number.NEGATIVE_INFINITY)
  )
  for (const sheet of byYear) {
    if (sheet.holderTitle === null || sheet.underAuthorityOf !== null) continue
    const title = titleById.get(sheet.holderTitle)
    const territory = title?.territory ?? null
    if (territory === null || sheet.year === null) {
      report.sheetsWithoutTerritory.push(sheet.id)
      continue
    }
    coverAt(byTerritory, territory, sheet.year, 'sheet', report)
    changes.push({ id: sheet.id, territory, person: title?.person ?? null })
  }
  return changes
}

/**
 * The rechaining's plan.
 * @param titles - every title of the base out of the bin
 * @param links - every link of the base out of the bin
 * @param sheets - every city's sheet out of the bin
 * @returns the elements, the sheets' changes and the report
 */
export function rechainPlan(
  titles: readonly TitleRow[],
  links: readonly LinkRow[],
  sheets: readonly SheetRow[]
): RechainPlan {
  const report: RechainReport = {
    selfLinks: [],
    samePerson: [],
    sovereignWithSuzerain: [],
    unreadable: [],
    addedUnknown: [],
    sheetsWithoutTerritory: [],
  }
  const byTerritory = mergedByTerritory(draftsOf(titles, links, report))
  for (const { suzerain, start } of [...byTerritory.values()].flat())
    if (suzerain !== null) coverAt(byTerritory, suzerain, yearOf(start), 'suzerain', report)
  const changes = sheetChanges(sheets, titles, byTerritory, report)
  const elements = [...byTerritory.values()].flat().map((draft) => ({
    territory: draft.territory,
    answersTo: draft.answersTo,
    suzerain: draft.suzerain,
    nature: draft.nature,
    date: { start: draft.start, end: draft.end },
    persons: draft.persons,
    lines: draft.lines,
    links: draft.links,
    titles: draft.titles,
  }))
  return { elements, sheets: changes, report }
}

/**
 * The planned elements as `core`'s chain reads them, numbered by their place in the plan.
 * @param elements - the planned elements
 * @returns the elements
 */
export function plannedAsElements(elements: readonly PlannedElement[]): AuthorityElement[] {
  return elements.map((element, at) =>
    asElement(
      {
        ...element,
        start: element.date.start,
        end: element.date.end,
        persons: [...element.persons],
        lines: [...element.lines],
        links: [...element.links],
        titles: [...element.titles],
      },
      at
    )
  )
}

/**
 * The planned sheets' changes the base holds after the write: each sheet read again, kept when it is under the
 * territory planned — a sheet a person put elsewhere in between is not counted as written.
 * @param planned - the plan's sheets
 * @param read - the sheets read again from the base
 * @returns the changes that landed
 */
export function landedChanges(
  planned: readonly SheetChange[],
  read: readonly SheetRow[]
): SheetChange[] {
  const now = new Map(read.map((sheet) => [sheet.id, sheet.underAuthorityOf]))
  return planned.filter((change) => now.get(change.id) === change.territory)
}
