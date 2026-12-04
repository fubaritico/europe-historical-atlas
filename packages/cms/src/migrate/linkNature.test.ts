import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { sql } from '@payloadcms/db-sqlite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { down, up } from '../migrations/20261204_164932_link_nature'

import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-sqlite'
import type { Payload } from 'payload'

/**
 * The link's nature (CMS-620) on a real base, its foreign keys active as in the dev's: every link already entered reads
 * as an effective subjection once the column is added — what keeps the map as it was —, a link the sheet creates
 * without naming its nature is effective, a nature outside the two is refused, and the way down drops the column
 * alone, every link and its source lines kept. Never the dev's base: Payload on a temporary SQLite file.
 */

const folder = mkdtempSync(path.join(tmpdir(), 'cms-link-nature-'))
const databaseUrl = `file:${path.join(folder, 'cms.db')}`
let payload: Payload
let vassal: number
let suzerain: number
let source: number

/** The English line every territory and person needs (CMS-495) — not what this suite is about. */
const ENGLISH = [{ language: 'en' as const, form: 'An English name' }]

/**
 * One number the base answers.
 * @param query - a query answering one row of one column
 * @returns the number
 */
async function count(query: ReturnType<typeof sql>): Promise<number> {
  const rows = await payload.db.drizzle.all<Record<string, number>>(query)
  return Object.values(rows[0] ?? {})[0] ?? Number.NaN
}

/**
 * A title of a new person over a new territory, sourced.
 * @param name - the territory's name
 * @returns the title's id
 */
async function title(name: string): Promise<number> {
  const person = await payload.create({
    collection: 'people',
    data: { name: `holder of ${name}`, kind: 'person', otherNames: ENGLISH },
  })
  const territory = await payload.create({
    collection: 'territories',
    data: { name, kind: 'county', otherNames: ENGLISH },
  })
  const created = await payload.create({
    collection: 'titles',
    data: {
      person: person.id,
      territory: territory.id,
      date: { start: { year: 1084 }, end: { year: 1103 } },
      lines: [{ source }],
    },
  })
  return created.id
}

/**
 * A link from the vassal to the suzerain at a year, as the city sheet sends it: no nature named.
 * @param year - its year
 * @returns the link's id
 */
async function linkWithoutNature(year: number): Promise<number> {
  // The generated type requires `nature`; the sheet's request does not send it (`saveHierarchyLink`)
  const data = {
    vassal,
    answersTo: 'suzerain',
    suzerain,
    date: { start: { year } },
    lines: [{ source }],
  } as never
  const created = await payload.create({ collection: 'hierarchy-links', data })
  return created.id
}

beforeAll(async () => {
  process.env.DATABASE_URL = databaseUrl
  process.env.PAYLOAD_SECRET = 'test-secret-of-the-link-nature-suite'
  const { getPayload, readMigrationFiles } = await import('payload')
  const { default: config } = await import('../payload.config')
  const { migrateBase } = await import('./migrateBase')
  payload = await getPayload({ config })
  await migrateBase(
    payload,
    databaseUrl,
    new Date(),
    await readMigrationFiles({ payload }),
    () => []
  )
  source = (
    await payload.create({
      collection: 'sources',
      data: { title: 'Chédeville et Tonnerre 1987', kind: 'scholarly' },
    })
  ).id
  vassal = await title('comté de Nantes')
  suzerain = await title('duché de Bretagne')
}, 60_000)

afterAll(async () => {
  await payload.destroy()
  rmSync(folder, { recursive: true, force: true })
})

describe('link_nature', () => {
  describe('happy path', () => {
    it('makes a link the sheet creates without a nature an effective subjection', async () => {
      const id = await linkWithoutNature(1090)
      const link = await payload.findByID({ collection: 'hierarchy-links', id })
      expect(link.nature).toBe('effective')
    })
  })

  describe('variants', () => {
    it('keeps a homage alone as entered', async () => {
      const created = await payload.create({
        collection: 'hierarchy-links',
        data: {
          vassal,
          nature: 'homage',
          answersTo: 'suzerain',
          suzerain,
          date: { start: { year: 1091 } },
        },
      })
      expect(created.nature).toBe('homage')
    })
  })

  describe('managed errors', () => {
    it('refuses a nature that is neither', async () => {
      const data = {
        vassal,
        nature: 'alliance',
        answersTo: 'suzerain',
        suzerain,
        date: { start: { year: 1092 } },
      } as never
      await expect(payload.create({ collection: 'hierarchy-links', data })).rejects.toThrow()
    })
  })

  // L4: N/A — two fixed statements on one schema; their failure is SQLite's own, said by Payload's migrate.

  describe('edge cases', () => {
    // Down then up, inside a transaction as Payload runs a migration, foreign keys active: the rows entered before
    // the column existed are what the dev's base held on 2026-12-04
    it('drops the column alone on the way down, and reads every earlier link as effective on the way up', async () => {
      const earlier = await linkWithoutNature(1095)
      expect(await count(sql`PRAGMA foreign_keys`)).toBe(1)
      const links = await count(sql`SELECT count(*) FROM hierarchy_links`)
      const lines = await count(sql`SELECT count(*) FROM hierarchy_links_lines`)
      await payload.db.drizzle.transaction(async (tx) => {
        await down({ db: tx } as unknown as MigrateDownArgs)
      })
      expect([
        await count(sql`SELECT count(*) FROM hierarchy_links`),
        await count(sql`SELECT count(*) FROM hierarchy_links_lines`),
        await count(
          sql`SELECT count(*) FROM pragma_table_info('hierarchy_links') WHERE name = 'nature'`
        ),
      ]).toEqual([links, lines, 0])
      await payload.db.drizzle.transaction(async (tx) => {
        await up({ db: tx } as unknown as MigrateUpArgs)
      })
      expect(
        await count(sql`SELECT count(*) FROM hierarchy_links WHERE nature <> 'effective'`)
      ).toBe(0)
      expect(await count(sql`SELECT count(*) FROM hierarchy_links WHERE id = ${earlier}`)).toBe(1)
    })
  })
})
