import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { readBatchFile } from './batchFile'
import { payloadBatchBase } from './payloadBatchBase'
import { runBatch } from './runBatch'

import type { RunBatchDeps } from './runBatch'
import type { Payload } from 'payload'

/**
 * A batch run on a base built by the migrations, as the dev's — through Payload's Local API, so the collections' own
 * hooks and checks are what is tested with it (the dev, 2026-11-28: the scripts replace the MCP).
 */

const folder = mkdtempSync(path.join(tmpdir(), 'cms-batch-'))
const databaseUrl = `file:${path.join(folder, 'cms.db')}`
let payload: Payload

/** The English line every place needs (CMS-495). */
const ENGLISH = [{ language: 'en', form: 'Liège' }]

/**
 * Run a file's operations on the test base, the lines kept.
 * @param operations - the operations
 * @param over - what to change in the run's collaborators
 * @returns the results and the lines said
 */
async function run(operations: unknown[], over: Partial<RunBatchDeps> = {}) {
  const lines: string[] = []
  const results = await runBatch(readBatchFile(JSON.stringify({ operations })), {
    base: payloadBatchBase(payload),
    now: () => Date.now(),
    say: (line) => lines.push(line),
    minIntervalMs: 0,
    sleep: () => Promise.resolve(),
    ...over,
  })
  return { results, lines }
}

beforeAll(async () => {
  process.env.DATABASE_URL = databaseUrl
  process.env.PAYLOAD_SECRET = 'test-secret-of-the-batch-suite'
  const { buildConfig, getPayload, readMigrationFiles } = await import('payload')
  const { cmsConfig } = await import('../cmsConfig')
  // As the command builds it: real transactions, one per operation
  payload = await getPayload({ config: await buildConfig(cmsConfig({ transactions: true })) })
  const { migrateBase } = await import('../migrate/migrateBase')
  await migrateBase(
    payload,
    databaseUrl,
    new Date(),
    await readMigrationFiles({ payload }),
    () => []
  )
}, 60_000)

afterAll(async () => {
  await payload.destroy()
  rmSync(folder, { recursive: true, force: true })
})

describe('runBatch', () => {
  describe('happy path', () => {
    it('creates a source and a place, cites them by name, reads, changes, then bins the place', async () => {
      const { results, lines } = await run([
        {
          op: 'create',
          collection: 'sources',
          ref: 'kupper',
          data: {
            title: 'Kupper, Liège',
            kind: 'scholarly',
            meta: { url: 'https://ex.org/kupper' },
          },
        },
        {
          op: 'create',
          collection: 'places',
          ref: 'liege',
          data: { name: 'Liège', location: [5.57, 50.63], otherNames: ENGLISH, wikidata: 'Q3463' },
        },
        { op: 'find', collection: 'places', where: { id: { equals: { $ref: 'liege' } } } },
        {
          op: 'update',
          collection: 'places',
          id: { $ref: 'liege' },
          data: { name: 'Liège (cité)' },
        },
        { op: 'trash', collection: 'places', id: { $ref: 'liege' } },
      ])

      expect(results.map((each) => each.status)).toEqual([
        'created',
        'created',
        'read',
        'updated',
        'trashed',
      ])
      const place = results[1]?.id ?? 0
      const binned = await payload.find({
        collection: 'places',
        where: { id: { equals: place } },
        trash: true,
      })
      expect(binned.docs[0]?.deletedAt).toBeTruthy()
      expect(lines[0]).toMatch(/^\[CMS\] 1\/5 · create sources « kupper » · créé n° \d+ · /)
    })
  })

  describe('variants', () => {
    it('finds a source already there by its address, and creates nothing', async () => {
      const data = {
        title: 'Brunel, Ponthieu',
        kind: 'scholarly',
        meta: { url: 'https://ex.org/brunel' },
      }
      const first = await run([{ op: 'create', collection: 'sources', data }])
      const again = await run([{ op: 'create', collection: 'sources', data }])

      expect(again.results[0]).toMatchObject({ status: 'found', id: first.results[0]?.id })
    })

    it('waits between two operations to keep the pace', async () => {
      const sleep = vi.fn(() => Promise.resolve())
      const clock = 0
      await run(
        [
          { op: 'find', collection: 'sources' },
          { op: 'find', collection: 'sources' },
        ],
        { minIntervalMs: 50, now: () => clock, sleep }
      )

      expect(sleep).toHaveBeenCalledWith(50)
    })
  })

  describe('managed errors', () => {
    it('refuses a misspelt field, which Payload would drop in silence, and runs the next', async () => {
      const { results } = await run([
        {
          op: 'create',
          collection: 'sources',
          data: { title: 'X', kind: 'scholarly', auhtor: 'Y' },
        },
        { op: 'find', collection: 'sources', limit: 1 },
      ])

      expect(results[0]).toMatchObject({
        status: 'refused',
        reason: expect.stringContaining('auhtor') as unknown,
      })
      expect(results[1]?.status).toBe('read')
    })

    it('refuses what the collection refuses — a place without its English line — and names the field', async () => {
      const { results } = await run([
        {
          op: 'create',
          collection: 'places',
          data: { name: 'Huy', location: [5.24, 50.52] },
          match: false,
        },
      ])

      expect(results[0]).toMatchObject({
        status: 'refused',
        reason: expect.stringContaining('otherNames') as unknown,
      })
    })

    it('refuses an operation citing one refused, naming it', async () => {
      const { results } = await run([
        {
          op: 'create',
          collection: 'sources',
          ref: 'bad',
          data: { kind: 'scholarly' },
          match: false,
        },
        { op: 'update', collection: 'sources', id: { $ref: 'bad' }, data: { title: 'Z' } },
      ])

      expect(results[1]).toMatchObject({
        status: 'refused',
        reason: expect.stringContaining('« bad » a été refusée') as unknown,
      })
    })

    // CMS-593: Payload 3.92 swallows a failed COMMIT and hands back the id its rollback freed
    it('refuses a creation the base did not keep, though Payload announced its id, and runs the next', async () => {
      const base = payloadBatchBase(payload)
      const { results, lines } = await run(
        [
          {
            op: 'create',
            collection: 'sources',
            ref: 'lost',
            data: { title: 'Perdue', kind: 'scholarly' },
          },
          { op: 'find', collection: 'sources', limit: 1 },
        ],
        { base: { ...base, create: () => Promise.resolve({ id: 987_654 }) } }
      )

      expect(results[0]).toMatchObject({
        status: 'refused',
        reason: expect.stringContaining('n° 987654, introuvable à la relecture') as unknown,
      })
      expect(results[0]?.id).toBeUndefined()
      expect(lines[0]).toContain('REFUSÉ')
      expect(results[1]?.status).toBe('read')
    })

    it('counts a record created and gone to the bin at once as kept: the read-back searches the bin', async () => {
      const base = payloadBatchBase(payload)
      const { results } = await run(
        [
          {
            op: 'create',
            collection: 'sources',
            data: { title: 'À la corbeille', kind: 'scholarly' },
            match: false,
          },
        ],
        {
          base: {
            ...base,
            create: async (args) => {
              const created = await base.create(args)
              await payload.update({
                collection: 'sources',
                id: created.id,
                data: { deletedAt: new Date().toISOString() },
              })
              return created
            },
          },
        }
      )

      expect(results[0]?.status).toBe('created')
    })

    it('refuses what cites a creation the base did not keep, naming it', async () => {
      const base = payloadBatchBase(payload)
      const { results } = await run(
        [
          {
            op: 'create',
            collection: 'sources',
            ref: 'lost',
            data: { title: 'Perdue', kind: 'scholarly' },
          },
          { op: 'update', collection: 'sources', id: { $ref: 'lost' }, data: { title: 'Z' } },
        ],
        { base: { ...base, create: () => Promise.resolve({ id: 987_654 }) } }
      )

      expect(results[1]).toMatchObject({
        status: 'refused',
        reason: expect.stringContaining('« lost » a été refusée') as unknown,
      })
    })

    it('refuses writing the bin date by hand: a record goes to the bin by « trash »', async () => {
      const { results } = await run([
        { op: 'update', collection: 'sources', id: 1, data: { deletedAt: '2026-11-28T00:00:00Z' } },
      ])

      expect(results[0]).toMatchObject({
        status: 'refused',
        reason: expect.stringContaining('trash') as unknown,
      })
    })
  })

  describe('unmanaged errors', () => {
    it('refuses an update of a record that does not exist, and goes on', async () => {
      const { results } = await run([
        { op: 'update', collection: 'sources', id: 999_999, data: { title: 'Z' } },
        { op: 'find', collection: 'sources', limit: 1 },
      ])

      expect(results.map((each) => each.status)).toEqual(['refused', 'read'])
    })
  })

  describe('edge cases', () => {
    it('refuses to create when two records answer the search, naming them', async () => {
      await run([
        {
          op: 'create',
          collection: 'sources',
          data: { title: 'Twin A', kind: 'scholarly' },
          match: false,
        },
        {
          op: 'create',
          collection: 'sources',
          data: { title: 'Twin B', kind: 'scholarly' },
          match: false,
        },
      ])
      const { results } = await run([
        {
          op: 'create',
          collection: 'sources',
          data: { title: 'Twin C', kind: 'scholarly' },
          match: { title: { like: 'Twin' } },
        },
      ])

      expect(results[0]).toMatchObject({
        status: 'refused',
        reason: expect.stringContaining('plusieurs fiches') as unknown,
      })
    })

    it('says « fini » at the last line', async () => {
      const { lines } = await run([{ op: 'find', collection: 'sources', limit: 1 }])

      expect(lines.at(-1)).toMatch(/· fini$/)
    })
  })
})
