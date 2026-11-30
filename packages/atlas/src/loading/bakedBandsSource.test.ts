import { afterEach, describe, expect, it, vi } from 'vitest'

import { encodeBakedBands } from '@europe-historical-atlas/core/pipeline/bakedBands'

import { bandsSource } from './assets'
import { MEASURED_BANDS, bandsOnGrid, createFetchBakedBandsSource } from './bakedBandsSource'

import type { IndexedFill } from '@europe-historical-atlas/core/pipeline/indexFill'

// ATLAS-407: the bands' distances the build measured, read by the built site, where a file that does not arrive fails
// the year (the dev, 2026-11-10). ATLAS-598 (the dev, 2026-11-29): the dev server reads those of a year baked ahead,
// and the worker measures a year that has none.

/** One banded vertex, at level 0 3 km inside its realm's outline, at level 1 12 km inside its own (ATLAS-603). */
const FILL = {
  vertices: [0.5, 0.5],
  indices: [],
  levelKm: [new Float32Array([-3]), new Float32Array([-12])],
} as unknown as IndexedFill

/**
 * Bytes gzipped, as the build gzips its file — by the browser's own stream, the page's test having no Node.
 * @param bytes - the bytes
 * @returns them gzipped
 */
function gzip(bytes: BodyInit): Promise<ArrayBuffer> {
  const body = new Response(bytes).body
  if (body === null) throw new Error('test: no body to gzip')
  return new Response(body.pipeThrough(new CompressionStream('gzip'))).arrayBuffer()
}

/** The file the build writes for it, before its gzip. */
const BYTES = encodeBakedBands([FILL], { segX: 4, segY: 4 })

/**
 * A transport answering one response.
 * @param body - the body
 * @param init - its status
 * @returns the transport, as a spy
 */
function answering(body: BodyInit | null, init: ResponseInit) {
  return vi.fn(() => Promise.resolve(new Response(body, init)))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('createFetchBakedBandsSource', () => {
  describe('happy path', () => {
    it('reads 1100’s distances from its folder', async () => {
      const fetchFile = answering(await gzip(BYTES.slice()), { status: 200 })
      const read = await createFetchBakedBandsSource('/years', fetchFile).load(1100)
      expect([fetchFile.mock.calls[0], read?.grid, read?.levels.map((level) => level[0])]).toEqual([
        ['/years/1100/bands.bin'],
        { segX: 4, segY: 4 },
        [-9, -36],
      ])
    })
  })

  describe('variants', () => {
    // Review QUAL-002: the built site's side of the choice — inverted, the site would measure again with nothing failing.
    it('reads the build’s file of the year on the built site', async () => {
      const fetchFile = answering(await gzip(BYTES.slice()), { status: 200 })
      vi.stubGlobal('fetch', fetchFile)
      const read = await bandsSource(true).load(1100)
      expect([
        String((fetchFile.mock.calls[0] as unknown[] | undefined)?.[0]),
        read?.levels[1]?.[0],
      ]).toEqual(['/years/1100/bands.bin', -36])
    })

    it('reads the file of a year baked ahead on the dev server', async () => {
      vi.stubGlobal('fetch', answering(await gzip(BYTES.slice()), { status: 200 }))
      expect((await bandsSource(false).load(1100))?.levels[1]?.[0]).toBe(-36)
    })

    // Mutation: the built site's failure on the dev server would stop every year not baked ahead.
    it('reads nothing on the dev server for a year with no file, said: the worker measures', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      vi.stubGlobal('fetch', answering('', { status: 404 }))
      expect(await bandsSource(false).load(1200)).toBeNull()
      expect(warn).toHaveBeenCalledWith('[atlas] 1200: no bands measured ahead — measured here.')
      warn.mockRestore()
    })

    it('keeps a source that reads none, for a composition that measures every year', async () => {
      expect(await MEASURED_BANDS.load(1100)).toBeNull()
    })
  })

  describe('managed errors', () => {
    // A server answering an error is not a year with no file: it fails the year on the dev server too.
    it('fails the year on the dev server when the server answers an error', async () => {
      const source = createFetchBakedBandsSource(
        '/years',
        answering('', { status: 500 }),
        'measure'
      )
      await expect(source.load(1200)).rejects.toThrow('/years/1200/bands.bin: HTTP 500')
    })

    it('fails the year when the built site holds no file for it — never measured instead', async () => {
      const source = createFetchBakedBandsSource('/years', answering('', { status: 404 }))
      await expect(source.load(1200)).rejects.toThrow('/years/1200/bands.bin: HTTP 404')
    })

    it('fails the year on bytes that are not distances, naming the file', async () => {
      const source = createFetchBakedBandsSource(
        '/years',
        answering(await gzip('<!doctype html>'), { status: 200 })
      )
      await expect(source.load(1100)).rejects.toThrow(
        /^\/years\/1100\/bands\.bin is not a year's baked distances/
      )
    })

    it('fails the year on an answer with no body, naming the file', async () => {
      const source = createFetchBakedBandsSource('/years', answering(null, { status: 200 }))
      await expect(source.load(1100)).rejects.toThrow('/years/1100/bands.bin: no body')
    })
  })

  describe('unmanaged errors', () => {
    it('lets a body that is not gzipped through, as the inflating stream refuses it', async () => {
      const raw = encodeBakedBands([FILL], { segX: 4, segY: 4 })
      await expect(
        createFetchBakedBandsSource('/years', answering(raw, { status: 200 })).load(1100)
      ).rejects.toThrow()
    })

    it('lets a broken transport through', async () => {
      const fetchFile = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')))
      await expect(createFetchBakedBandsSource('/years', fetchFile).load(1100)).rejects.toThrow(
        'Failed to fetch'
      )
    })
  })

  // L5: N/A — the file's own edges (a clamped distance, a short file) are core's, bakedBands.test.ts.
})

// ATLAS-598: distances measured ahead on another grid than the page's belong to another cut.
describe('bandsOnGrid', () => {
  const baked = {
    grid: { segX: 4, segY: 4 },
    polities: [],
    levels: [new Int8Array()],
  }

  it('keeps the distances measured on the page’s own grid', () => {
    expect(bandsOnGrid(baked, { segX: 4, segY: 4 }, 1200)).toBe(baked)
  })

  it('answers none when there are none', () => {
    expect(bandsOnGrid(null, { segX: 4, segY: 4 }, 1200)).toBeNull()
  })

  // Mutation: a check of the width alone lets a grid of another height through.
  it('drops distances measured on another grid, across or down, and says so', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    expect([
      bandsOnGrid(baked, { segX: 8, segY: 4 }, 1200),
      bandsOnGrid(baked, { segX: 4, segY: 8 }, 1200),
    ]).toEqual([null, null])
    expect(warn).toHaveBeenCalledTimes(2)
    expect(String(warn.mock.calls[0]?.[0])).toContain('4 × 4, the relief is cut on 8 × 4')
    warn.mockRestore()
  })
})
