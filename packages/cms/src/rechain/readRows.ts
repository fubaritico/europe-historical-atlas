import { sql } from '@payloadcms/db-sqlite'

import type { LinkRow, RowLine, SheetRow, TitleRow } from './rechainPlan'
import type { MomentFields } from '../fields/historicalDate'
import type { LinkNature } from '../fields/linkNature'
import type { Payload } from 'payload'

/**
 * The rows the rechaining reads (CMS-776) — straight from the tables, out of the bin: forty thousand sheets read through
 * Payload's API with every relation would take minutes for four columns. Read only, never a write.
 */

/** A query, as the adapter's `sql` builds it. */
type SQL = ReturnType<typeof sql>

/** What of Payload's SQLite adapter a read needs. */
interface SqliteReader {
  /** Drizzle, on the base. */
  readonly drizzle: { readonly all: (query: SQL) => Promise<unknown[]> }
}

/** A row as SQLite answers it. */
type Row = Record<string, unknown>

/**
 * Read a query's rows.
 * @param payload - Payload, on the base
 * @param query - the query
 * @returns its rows
 */
async function rows(payload: Payload, query: SQL): Promise<Row[]> {
  return (await (payload.db as unknown as SqliteReader).drizzle.all(query)) as Row[]
}

/**
 * A number column, or `null`.
 * @param value - the column's value
 * @returns the number
 */
function num(value: unknown): number | null {
  return typeof value === 'number' ? value : null
}

/**
 * A text column, or `null`.
 * @param value - the column's value
 * @returns the text
 */
function text(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

/**
 * A calendar column: Julian or Gregorian, or `null`.
 * @param value - the column's value
 * @returns the calendar
 */
function calendarOf(value: unknown): 'julian' | 'gregorian' | null {
  return value === 'julian' || value === 'gregorian' ? value : null
}

/**
 * One end of a date from its columns: `date_start_year`, `date_start_month`…
 * @param row - the row
 * @param end - `start` or `end`
 * @returns the moment, as the base stores it
 */
function moment(row: Row, end: 'start' | 'end'): MomentFields {
  const at = (part: string): unknown => row[`date_${end}_${part}`]
  return {
    year: num(at('year')),
    month: num(at('month')),
    day: num(at('day')),
    circa: at('circa') === 1,
    margin: num(at('margin')),
    calendar: calendarOf(at('calendar')),
  }
}

/** The date columns of a claim, both ends. */
const DATE_COLUMNS = sql.raw(
  ['start', 'end']
    .flatMap((end) =>
      ['year', 'month', 'day', 'circa', 'margin', 'calendar'].map((part) => `date_${end}_${part}`)
    )
    .join(', ')
)

/**
 * The source lines of a claims' table, by their record.
 * @param payload - Payload, on the base
 * @param table - `titles_lines` or `hierarchy_links_lines`
 * @returns the lines, by the record they are of, in their order
 */
async function linesOf(
  payload: Payload,
  table: 'titles_lines' | 'hierarchy_links_lines'
): Promise<Map<number, RowLine[]>> {
  const found = await rows(
    payload,
    sql.raw(
      `SELECT _parent_id, source_id, "where", quotation, as_written FROM ${table} ORDER BY _parent_id, _order`
    )
  )
  const byParent = new Map<number, RowLine[]>()
  for (const row of found) {
    const parent = num(row._parent_id)
    const source = num(row.source_id)
    if (parent === null || source === null) continue
    const line = {
      source,
      where: text(row.where),
      quotation: text(row.quotation),
      asWritten: text(row.as_written),
    }
    byParent.set(parent, [...(byParent.get(parent) ?? []), line])
  }
  return byParent
}

/**
 * Every title out of the bin.
 * @param payload - Payload, on the base
 * @returns the titles
 */
export async function readTitles(payload: Payload): Promise<TitleRow[]> {
  const lines = await linesOf(payload, 'titles_lines')
  const found = await rows(
    payload,
    sql`SELECT id, person_id, territory_id, sovereign, ${DATE_COLUMNS} FROM titles WHERE deleted_at IS NULL`
  )
  return found.map((row) => ({
    id: Number(row.id),
    person: num(row.person_id),
    territory: num(row.territory_id),
    date: { start: moment(row, 'start'), end: moment(row, 'end') },
    sovereign: row.sovereign === 1,
    lines: lines.get(Number(row.id)) ?? [],
  }))
}

/**
 * A link's nature, as the base stores it.
 * @param row - the link's row
 * @returns `effective` or `homage`
 * @throws on any other value: the column holds only these two (CMS-620), another one is a defect, said loudly
 */
function natureOf(row: Row): LinkNature {
  if (row.nature === 'effective' || row.nature === 'homage') return row.nature
  throw new Error(
    `[CMS] rechain: the link ${String(row.id)} has the nature « ${String(row.nature)} »`
  )
}

/**
 * Every hierarchical link out of the bin.
 * @param payload - Payload, on the base
 * @returns the links
 */
export async function readLinks(payload: Payload): Promise<LinkRow[]> {
  const lines = await linesOf(payload, 'hierarchy_links_lines')
  const found = await rows(
    payload,
    sql`SELECT id, vassal_id, suzerain_id, nature, ${DATE_COLUMNS} FROM hierarchy_links WHERE deleted_at IS NULL`
  )
  return found.map((row) => ({
    id: Number(row.id),
    vassal: num(row.vassal_id),
    suzerain: num(row.suzerain_id),
    nature: natureOf(row),
    date: { start: moment(row, 'start'), end: moment(row, 'end') },
    lines: lines.get(Number(row.id)) ?? [],
  }))
}

/**
 * Every city's sheet out of the bin, as much as the rechaining needs.
 * @param payload - Payload, on the base
 * @returns the sheets
 */
export async function readSheets(payload: Payload): Promise<SheetRow[]> {
  const found = await rows(
    payload,
    sql`SELECT id, holder_title_id, date_start_year, under_authority_of_id FROM place_periods WHERE deleted_at IS NULL`
  )
  return found.map((row) => ({
    id: Number(row.id),
    holderTitle: num(row.holder_title_id),
    year: num(row.date_start_year),
    underAuthorityOf: num(row.under_authority_of_id),
  }))
}
