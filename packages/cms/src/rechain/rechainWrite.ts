import { sql } from '@payloadcms/db-sqlite'

import {
  authorityElementIndex,
  elementsInForce,
} from '@europe-historical-atlas/core/data/territoryChain'

import { matchOf } from '../batch/batchMatch'

import { plannedAsElements } from './rechainPlan'

import type { PlannedElement, RechainPlan, SheetChange } from './rechainPlan'
import type { Payload, Where } from 'payload'

/**
 * The rechaining written (CMS-776, `pnpm rechain ecrire`): the planned elements created through Payload, every rule of
 * the CMS holding — the name written, a loop refused, a suzerain uncovered refused — from the sovereigns down, each
 * after the elements its suzerain stands on; then the sheets put under their territory.
 *
 * **An element the CMS refuses is listed, and the next one is written** — as `cms:batch` does an operation (the
 * historian's brief of 2026-11-28, the dev's order): one refusal never leaves the rest of the base half rechained. A
 * element already in the base, found by the key `cms:batch` uses, is not created twice: the command run again finishes
 * what was left.
 *
 * **The sheets are written in SQL, the rule of their list held by the plan**: the plan gives every territory a sheet
 * names an element at its year (« unknown » where nothing covered it); the command reads the sheets and the elements
 * again from the base after the write, counts the sheets that landed and runs the proof on what the base holds. Through Payload, twenty-nine thousand sheets would each run the hooks of a sheet — its
 * title, its overlaps — for two columns of ids.
 */

/** What the write did. */
export interface RechainWritten {
  /** Elements created. */
  readonly created: number
  /** Elements already in the base, left as they were. */
  readonly found: number
  /** Elements the CMS refused, with its reason. */
  readonly refused: {
    readonly territory: number
    readonly start: number
    readonly reason: string
  }[]
  /** Sheets sent to be put under a territory — the proof counts the ones that landed. */
  readonly sheets: number
}

/** What of Payload's SQLite adapter a write needs. */
interface SqliteWriter {
  /** Drizzle, on the base. */
  readonly drizzle: { readonly run: (query: ReturnType<typeof sql>) => Promise<unknown> }
}

/**
 * A planned element's start year — the plan never plans one without it.
 * @param element - the planned element
 * @returns the year
 * @throws when it has none: an element the plan did not check, a defect said loudly
 */
function startOf(element: PlannedElement): number {
  const year = element.date.start.year
  if (typeof year !== 'number')
    throw new Error('[CMS] rechain: a planned element has no start year')
  return year
}

/** How many sheets one statement writes. */
const SHEETS_PER_STATEMENT = 500

/**
 * A planned element as the collection's data.
 * @param element - the planned element
 * @returns the data
 */
function dataOf(element: PlannedElement): Record<string, unknown> {
  return {
    territory: element.territory,
    answersTo: element.answersTo,
    ...(element.suzerain === null ? {} : { suzerain: element.suzerain }),
    nature: element.nature,
    date: element.date.end === null ? { start: element.date.start } : element.date,
    persons: element.persons.map((person) => ({ person })),
    lines: element.lines,
  }
}

/**
 * The planned elements an element stands on: its suzerain's elements in force at its start.
 * @param elements - the plan's elements
 * @returns for each element's place in the plan, the places of the ones it stands on
 */
function footings(elements: readonly PlannedElement[]): number[][] {
  const index = authorityElementIndex(plannedAsElements(elements))
  return elements.map((element) =>
    element.suzerain === null
      ? []
      : elementsInForce(index, element.suzerain, startOf(element)).map((p) => p.id)
  )
}

/**
 * Create one planned element, unless the base holds it already.
 * @param payload - Payload, on the base
 * @param element - the planned element
 * @returns `created`, `found`, or the reason it was refused
 */
async function writeElement(
  payload: Payload,
  element: PlannedElement
): Promise<'created' | 'found' | { reason: string }> {
  const data = dataOf(element)
  const where = matchOf({ op: 'create', collection: 'authority-elements', data })
  if (where !== null) {
    // A filter `matchOf` builds from the collection's own fields, as `cms:batch` hands it to Payload
    const { totalDocs } = await payload.count({
      collection: 'authority-elements',
      where: where as Where,
    })
    if (totalDocs > 0) return 'found'
  }
  try {
    const { id } = await payload.create({
      collection: 'authority-elements',
      data: data as never,
      depth: 0,
    })
    // Read back at once (CMS-593): Payload can announce a record its COMMIT gave back, as `cms:batch` met it
    const { totalDocs } = await payload.count({
      collection: 'authority-elements',
      where: { id: { equals: id } },
      trash: true,
    })
    if (totalDocs === 1) return 'created'
    return {
      reason: `la base n’a pas gardé la période : n° ${String(id)} introuvable à la relecture (CMS-593)`,
    }
  } catch (error: unknown) {
    // Listed and the next one written: a refusal of the CMS's rules, said in the report (see the module's doc)
    return { reason: error instanceof Error ? error.message : String(error) }
  }
}

/**
 * Create the planned elements, each after the ones it stands on.
 * @param payload - Payload, on the base
 * @param elements - the plan's elements
 * @returns what was created, found and refused
 */
async function writeElements(
  payload: Payload,
  elements: readonly PlannedElement[]
): Promise<Omit<RechainWritten, 'sheets'>> {
  const stands = footings(elements)
  const done = new Set<number>()
  const refused: RechainWritten['refused'] = []
  let created = 0
  let found = 0
  let pending = elements.map((_, at) => at)
  while (pending.length > 0) {
    const ready = pending.filter((at) =>
      (stands[at] ?? []).every((under) => done.has(under) || under === at)
    )
    // What stands on nothing written can only be a loop the plan holds: each is tried, and refused by the CMS
    const round = ready.length > 0 ? ready : pending
    for (const at of round) {
      const element = elements[at]
      if (element === undefined) continue
      const answer = await writeElement(payload, element)
      if (answer === 'created') created += 1
      else if (answer === 'found') found += 1
      else {
        // No refusal is silent (`rules/error-handling.md`): the console says it as the report lists it
        console.warn(
          `[CMS] rechain: the element of ${String(element.territory)} from ${String(startOf(element))} refused — ${answer.reason}`
        )
        refused.push({
          territory: element.territory,
          start: startOf(element),
          reason: answer.reason,
        })
      }
      done.add(at)
    }
    pending = pending.filter((at) => !done.has(at))
  }
  return { created, found, refused }
}

/**
 * Put the sheets under their territory, their person a bonus — never a sheet already under one.
 * @param payload - Payload, on the base
 * @param changes - the plan's sheets
 * @param perStatement - how many sheets one statement writes
 * @returns how many sheets were sent — the proof counts the ones that landed
 */
async function writeSheets(
  payload: Payload,
  changes: readonly SheetChange[],
  perStatement: number
): Promise<number> {
  const { drizzle } = payload.db as unknown as SqliteWriter
  for (let from = 0; from < changes.length; from += perStatement) {
    const values = changes
      .slice(from, from + perStatement)
      .map(({ id, territory, person }) => sql`(${id}, ${territory}, ${person})`)
    await drizzle.run(sql`UPDATE place_periods
      SET under_authority_of_id = v.column2, holder_person_id = v.column3
      FROM (VALUES ${sql.join(values, sql`, `)}) AS v
      WHERE place_periods.id = v.column1 AND place_periods.under_authority_of_id IS NULL`)
  }
  return changes.length
}

/**
 * Write the plan: the elements, then the sheets.
 * @param payload - Payload, on the base
 * @param plan - the plan
 * @param perStatement - how many sheets one statement writes — a test lowers it to cross a statement's edge
 * @returns what was written
 */
export async function rechainWrite(
  payload: Payload,
  plan: RechainPlan,
  perStatement = SHEETS_PER_STATEMENT
): Promise<RechainWritten> {
  const elements = await writeElements(payload, plan.elements)
  const sheets = await writeSheets(payload, plan.sheets, perStatement)
  return { ...elements, sheets }
}
