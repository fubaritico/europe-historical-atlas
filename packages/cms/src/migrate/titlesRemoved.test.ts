import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { sql } from '@payloadcms/db-sqlite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { down, up } from '../migrations/20261222_154228_titles_removed'

import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-sqlite'
import type { Payload } from 'payload'

/**
 * The titles' and the hierarchy links' removal (CMS-784) on a real base, its foreign keys active as in the dev's: the
 * four tables and the sheets' column go, and every sheet keeps its source lines — the generator's own way rebuilt
 * `place_periods` through a DROP TABLE, which erases them in cascade (`known-issues/cms.md`). The base is built up to
 * the migration before it, so `up` is the step tested, not a replay. Never the dev's base.
 */

const folder = mkdtempSync(path.join(tmpdir(), 'cms-titles-removed-'))
const databaseUrl = `file:${path.join(folder, 'cms.db')}`
let payload: Payload

/** The tables the migration removes, as a list SQL reads. */
const REMOVED = `('titles', 'titles_lines', 'hierarchy_links', 'hierarchy_links_lines')`

/**
 * One number a query gives.
 * @param query - a query of one row, one column
 * @returns the number
 */
async function count(query: string): Promise<number> {
  const rows = await payload.db.drizzle.all<Record<string, number>>(sql.raw(query))
  return Object.values(rows[0] ?? {})[0] ?? Number.NaN
}

/**
 * What must outlive the migration, both ways: the sheet, its source line, the lock's line, no key left dangling.
 * @returns the four counts, in that order
 */
async function kept(): Promise<number[]> {
  return [
    await count(`SELECT count(*) FROM place_periods WHERE holder_name = 'Jean IV'`),
    await count('SELECT count(*) FROM place_periods_testimonies'),
    await count('SELECT count(*) FROM payload_locked_documents_rels WHERE users_id = 1'),
    await count('SELECT count(*) FROM pragma_foreign_key_check'),
  ]
}

beforeAll(async () => {
  process.env.DATABASE_URL = databaseUrl
  process.env.PAYLOAD_SECRET = 'test-secret-of-the-titles-removed-suite'
  const { getPayload, readMigrationFiles } = await import('payload')
  const { default: config } = await import('../payload.config')
  const { migrateBase } = await import('./migrateBase')
  payload = await getPayload({ config })
  await migrateBase(
    payload,
    databaseUrl,
    new Date(),
    (await readMigrationFiles({ payload })).filter(
      ({ name }) => name !== '20261222_154228_titles_removed'
    ),
    () => []
  )
  const english = [{ language: 'en' as const, form: 'An English name' }]
  const source = await payload.create({
    collection: 'sources',
    data: { title: 'Chédeville et Tonnerre 1987', kind: 'scholarly' },
  })
  const person = await payload.create({
    collection: 'people',
    data: { name: 'Jean IV', kind: 'person', otherNames: english },
  })
  const territory = await payload.create({
    collection: 'territories',
    data: { name: 'duché de Bretagne', kind: 'duchy', otherNames: english },
  })
  const place = await payload.create({
    collection: 'places',
    data: { name: 'Nantes', otherNames: english, location: [-1.55, 47.22] },
  })
  const sheet = await payload.create({
    collection: 'place-periods',
    data: {
      place: place.id,
      date: { start: { year: 1400 } },
      importance: 'city',
      holderName: 'Jean IV',
      testimonies: [{ source: source.id, subject: 'importance', importance: 'city' }],
    },
  })
  // The collections are gone from the code, so their records are written as SQL: a vassal, its suzerain, the link
  for (const statement of [
    `INSERT INTO titles (id, person_id, territory_id, date_start_year) VALUES (1, ${String(person.id)}, ${String(territory.id)}, 1365), (2, ${String(person.id)}, ${String(territory.id)}, 1380)`,
    `INSERT INTO titles_lines (_order, _parent_id, id, source_id) VALUES (1, 1, 'a', ${String(source.id)})`,
    `INSERT INTO hierarchy_links (id, vassal_id, suzerain_id, date_start_year) VALUES (1, 1, 2, 1381)`,
    `INSERT INTO hierarchy_links_lines (_order, _parent_id, id, source_id) VALUES (1, 1, 'b', ${String(source.id)})`,
    `UPDATE place_periods SET holder_title_id = 1 WHERE id = ${String(sheet.id)}`,
    `INSERT INTO users (id, email, hash, salt) VALUES (1, 'a@b.c', 'h', 's')`,
    `INSERT INTO payload_locked_documents (id) VALUES (1)`,
    `INSERT INTO payload_locked_documents_rels (id, "order", parent_id, path, users_id) VALUES (1, 1, 1, 'user', 1)`,
  ])
    await payload.db.drizzle.run(sql.raw(statement))
}, 60_000)

afterAll(async () => {
  await payload.destroy()
  rmSync(folder, { recursive: true, force: true })
})

describe('the titles and the hierarchy links removed', () => {
  describe('happy path', () => {
    it('drops the four tables and the sheets’ column, and keeps every sheet, source line and lock, foreign keys active', async () => {
      expect(await count('PRAGMA foreign_keys')).toBe(1)
      // Inside a transaction, as Payload runs a migration: there `PRAGMA foreign_keys=OFF` does nothing
      await payload.db.drizzle.transaction(async (tx) => {
        await up({ db: tx } as unknown as MigrateUpArgs)
      })

      expect(await kept()).toEqual([1, 1, 1, 0])
      expect([
        await count(`SELECT count(*) FROM sqlite_master WHERE name IN ${REMOVED}`),
        await count(
          `SELECT count(*) FROM pragma_table_info('place_periods') WHERE name = 'holder_title_id'`
        ),
        await count(
          `SELECT count(*) FROM pragma_table_info('payload_locked_documents_rels') WHERE name IN ('titles_id', 'hierarchy_links_id')`
        ),
      ]).toEqual([0, 0, 0])
    })
  })

  // L2, L3: N/A — one way up, nothing it refuses.

  describe('unmanaged errors', () => {
    it('goes down again: the tables back, empty, and nothing else lost', async () => {
      await payload.db.drizzle.transaction(async (tx) => {
        await down({ db: tx } as unknown as MigrateDownArgs)
      })

      expect(await kept()).toEqual([1, 1, 1, 0])
      expect([
        await count(`SELECT count(*) FROM sqlite_master WHERE name IN ${REMOVED}`),
        await count('SELECT count(*) FROM titles'),
        await count(
          `SELECT count(*) FROM pragma_table_info('place_periods') WHERE name = 'holder_title_id'`
        ),
        await count(
          `SELECT count(*) FROM pragma_table_info('payload_locked_documents_rels') WHERE name IN ('titles_id', 'hierarchy_links_id')`
        ),
      ]).toEqual([4, 0, 1, 2])
    })
  })

  // L5: N/A — a base, one migration.
})
