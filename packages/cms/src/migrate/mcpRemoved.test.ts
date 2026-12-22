import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { sql } from '@payloadcms/db-sqlite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { down, up } from '../migrations/20261128_150311_mcp_removed'

import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-sqlite'
import type { Payload } from 'payload'

/**
 * The MCP's removal (CMS-592) on a real base, its foreign keys active as in the dev's: the keys' table dropped, and the
 * two relation tables it rebuilds keep every row — a column forgotten in their copy would lose a lock or a preference
 * without a word (review QUAL-004 of 2026-11-28). The base is built up to the migration before it, so `up` is the step
 * tested, not a replay.
 */

const folder = mkdtempSync(path.join(tmpdir(), 'cms-mcp-removed-'))
const databaseUrl = `file:${path.join(folder, 'cms.db')}`
let payload: Payload

/**
 * One number a query gives.
 * @param query - a query of one row, one column
 * @returns the number
 */
async function count(query: ReturnType<typeof sql>): Promise<number> {
  const rows = await payload.db.drizzle.all<Record<string, number>>(query)
  return Object.values(rows[0] ?? {})[0] ?? Number.NaN
}

/**
 * Whether a table exists.
 * @param name - the table
 * @returns 1 when it does, 0 otherwise
 */
function tableCount(name: string): Promise<number> {
  return count(
    sql.raw(`SELECT count(*) FROM sqlite_master WHERE type = 'table' AND name = '${name}'`)
  )
}

beforeAll(async () => {
  process.env.DATABASE_URL = databaseUrl
  process.env.PAYLOAD_SECRET = 'test-secret-of-the-mcp-removed-suite'
  const { getPayload, readMigrationFiles } = await import('payload')
  const { default: config } = await import('../payload.config')
  const { migrateBase } = await import('./migrateBase')
  payload = await getPayload({ config })
  await migrateBase(
    payload,
    databaseUrl,
    new Date(),
    // The titles' removal (CMS-784) left out too: it takes away columns of the locks' table this step copies
    (await readMigrationFiles({ payload })).filter(
      ({ name }) =>
        !['20261128_150311_mcp_removed', '20261222_154228_titles_removed'].includes(name)
    ),
    () => []
  )
  // A preference of the admin, and a lock, with their relation lines — what the rebuild must keep
  await payload.db.drizzle.run(
    sql.raw(`INSERT INTO users (id, email, hash, salt) VALUES (1, 'a@b.c', 'h', 's')`)
  )
  await payload.db.drizzle.run(
    sql.raw(`INSERT INTO payload_preferences (id, key) VALUES (1, 'nav')`)
  )
  await payload.db.drizzle.run(
    sql.raw(
      `INSERT INTO payload_preferences_rels (id, "order", parent_id, path, users_id) VALUES (1, 1, 1, 'user', 1)`
    )
  )
  await payload.db.drizzle.run(sql.raw(`INSERT INTO payload_locked_documents (id) VALUES (1)`))
  await payload.db.drizzle.run(
    sql.raw(
      `INSERT INTO payload_locked_documents_rels (id, "order", parent_id, path, users_id) VALUES (1, 1, 1, 'user', 1)`
    )
  )
}, 60_000)

afterAll(async () => {
  await payload.destroy()
  rmSync(folder, { recursive: true, force: true })
})

describe('the MCP removed', () => {
  describe('happy path', () => {
    it('drops the keys’ table and keeps every lock and preference line, foreign keys active', async () => {
      expect(await count(sql`PRAGMA foreign_keys`)).toBe(1)
      await payload.db.drizzle.transaction(async (tx) => {
        await up({ db: tx } as unknown as MigrateUpArgs)
      })

      expect([
        await tableCount('payload_mcp_api_keys'),
        await count(sql`SELECT count(*) FROM payload_preferences_rels WHERE users_id = 1`),
        await count(sql`SELECT count(*) FROM payload_locked_documents_rels WHERE users_id = 1`),
        await count(
          sql`SELECT count(*) FROM pragma_table_info('payload_preferences_rels') WHERE name = 'payload_mcp_api_keys_id'`
        ),
        await count(sql`SELECT count(*) FROM pragma_foreign_key_check`),
      ]).toEqual([0, 1, 1, 0, 0])
    })
  })

  // L2, L3: N/A — one way up, nothing it refuses.

  describe('unmanaged errors', () => {
    it('goes down again, the keys’ table back and the lines kept', async () => {
      await payload.db.drizzle.transaction(async (tx) => {
        await down({ db: tx } as unknown as MigrateDownArgs)
      })

      expect([
        await tableCount('payload_mcp_api_keys'),
        await count(sql`SELECT count(*) FROM payload_preferences_rels WHERE users_id = 1`),
        await count(sql`SELECT count(*) FROM pragma_foreign_key_check`),
      ]).toEqual([1, 1, 0])
    })
  })

  // L5: N/A — a base, one migration.
})
