import { describe, expect, it, vi } from 'vitest'

import { encodeReadyYear } from '@europe-historical-atlas/core/pipeline/readyYear'

import { COMPUTED_YEARS, createFetchReadyYearSource, readyYearOfPage } from './readyYearSource'

import type { ReadyYearRead } from './readyYearSource'
import type { SettledYear } from '@europe-historical-atlas/core/pipeline/settleYear'

// ATLAS-638: what the build generated for a year — the year settled and its tribes — read alike on
// the site and on the dev server; a file missing or unreadable never fails the year (the dev, 2026-12-05).

/**
 * Bytes gzipped, as the build gzips — by the browser's own stream, the page's test having no Node.
 * @param bytes - the bytes
 * @returns them gzipped
 */
async function gzip(bytes: Uint8Array): Promise<Uint8Array> {
  const body = new Response(bytes.slice()).body
  if (body === null) throw new Error('test: no body to gzip')
  return new Uint8Array(
    await new Response(body.pipeThrough(new CompressionStream('gzip'))).arrayBuffer()
  )
}

/**
 * A transport answering one response.
 * @param body - the body
 * @param status - its status
 * @returns the transport, as a spy
 */
function answering(body: Uint8Array | null, status: number) {
  return vi.fn(() => Promise.resolve(new Response(body?.slice() ?? null, { status })))
}

/**
 * What the console heard while a read ran, its two levels kept apart.
 * @param run - the read
 * @returns what it gave, and how many lines each level heard
 */
async function heard<T>(
  run: () => Promise<T> | T
): Promise<{ out: T; warns: number; errors: number }> {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const out = await run()
  const counts = { out, warns: warn.mock.calls.length, errors: error.mock.calls.length }
  warn.mockRestore()
  error.mockRestore()
  return counts
}

/** A settled year holding nothing, enough for the file to read. */
const SETTLED = {
  tints: [],
  tintLevels: [],
  homageDepth: 0,
  borders: { between: [], frontier: [] },
  patterns: new Map(),
  levels: new Map(),
  inks: new Map(),
  tribes: [],
  bandDepths: [],
  hatches: [],
  hatchRefusals: [],
  overlapsFrom: 'build',
} as unknown as SettledYear

describe('a year settled by the build', () => {
  describe('happy path', () => {
    it('reads 1100’s prepared year from its folder, inflated', async () => {
      const bytes = await gzip(encodeReadyYear({ stamp: 's1', settled: SETTLED, tribes: [] }))
      const fetchFile = answering(bytes, 200)
      const read = await createFetchReadyYearSource('/years', fetchFile).load(1100)
      expect([
        fetchFile.mock.calls,
        read.kind === 'file' && [read.ready.stamp, read.ready.settled.overlapsFrom],
      ]).toEqual([[['/years/1100/year.ready.bin']], ['s1', 'build']])
    })

    it('keeps a file computed under the page’s stamp, the land mask in', () => {
      const read = { kind: 'file', ready: { stamp: 's1' } } as ReadyYearRead
      expect(readyYearOfPage(read, { stamp: () => 's1', hasLandMask: true }, 1100)).toBe(read)
    })
  })

  describe('variants', () => {
    it('computes, with a warning and nothing told, under another stamp or with no land mask', async () => {
      const read = { kind: 'file', ready: { stamp: 's1' } } as ReadyYearRead
      const pages = [
        { stamp: () => 's2', hasLandMask: true },
        { stamp: () => 's1', hasLandMask: false },
      ]
      const { out, warns } = await heard(() => pages.map((p) => readyYearOfPage(read, p, 1100)))
      expect([out, warns]).toEqual([[{ kind: 'computed' }, { kind: 'computed' }], 2])
    })

    it('makes no stamp for a read that brought no file', () => {
      const stamp = vi.fn(() => 's')
      const stale: ReadyYearRead = { kind: 'stale', why: 'missing' }
      expect([
        readyYearOfPage(stale, { stamp, hasLandMask: true }, 1100),
        stamp.mock.calls,
      ]).toEqual([stale, []])
    })

    it('reads nothing and says nothing where the composition computes every year', async () => {
      const { out, warns, errors } = await heard(() => COMPUTED_YEARS.load(1100))
      expect([out, warns, errors]).toEqual([{ kind: 'computed' }, 0, 0])
    })
  })

  describe('managed errors', () => {
    it('says a year with no file stale, missing, with a warning and no error', async () => {
      const source = createFetchReadyYearSource('/years', answering(null, 404))
      const { out, warns, errors } = await heard(() => source.load(1100))
      expect([out, warns, errors]).toEqual([{ kind: 'stale', why: 'missing' }, 1, 0])
    })

    it('says stale, unreadable, a server failure, a transport that throws, a file sent without its gzip', async () => {
      const throwing = vi.fn(() => Promise.reject(new Error('offline')))
      const plain = encodeReadyYear({ stamp: 's1', settled: SETTLED, tribes: [] })
      const sources = [answering(null, 500), throwing, answering(plain, 200)]
      const { out, errors } = await heard(() =>
        Promise.all(sources.map((f) => createFetchReadyYearSource('/years', f).load(1100)))
      )
      expect([out, errors]).toEqual([Array(3).fill({ kind: 'stale', why: 'unreadable' }), 3])
    })
  })

  // L4: N/A — a read never rejects, every failure is a managed `stale` above. L5: N/A — no boundary of its own.
})
