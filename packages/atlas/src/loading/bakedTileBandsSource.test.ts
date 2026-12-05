import { describe, expect, it, vi } from 'vitest'

import { encodeBakedBands } from '@europe-historical-atlas/core/pipeline/bakedBands'
import { encodeBakedTileBands } from '@europe-historical-atlas/core/pipeline/bakedTileBands'

import {
  MEASURED_TILE_BANDS,
  createFetchBakedTileBandsSource,
  tileBandsOnGrid,
} from './bakedTileBandsSource'

import type { TileBandsRead } from './bakedTileBandsSource'
import type { IndexedFill } from '@europe-historical-atlas/core/pipeline/indexFill'

// ATLAS-638: the bands' distances filed by tile, read alike on the site and on the dev server; a file that is missing
// or unreadable never fails the year — measured, and told on screen (the dev, 2026-12-05).

/** The grid the file is written for: two tiles of two cells a side each way. */
const GRID = { segX: 4, segY: 4 }

/** One banded vertex, 3 km inside at level 0 and 12 km inside at level 1. */
const FILL = {
  vertices: [0.5, 0.5],
  indices: [0, 0, 0],
  levelKm: [new Float32Array([-3]), new Float32Array([-12])],
} as unknown as IndexedFill

/** The file the build writes: the first tile holding the vertex, the three others nothing. */
const BYTES = encodeBakedTileBands([encodeBakedBands([FILL], GRID), null, null, null], GRID, 2)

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

/**
 * A transport answering one response.
 * @param body - the body
 * @param init - its status
 * @returns the transport, as a spy
 */
function answering(body: BodyInit | null, init: ResponseInit) {
  return vi.fn(() => Promise.resolve(new Response(body, init)))
}

/**
 * What the console heard while a read ran, its two levels kept apart.
 * @param run - the read
 * @returns what it gave, and how many lines each level heard
 */
async function heard<T>(run: () => Promise<T>): Promise<{ out: T; warns: number; errors: number }> {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const out = await run()
  const counts = { warns: warn.mock.calls.length, errors: error.mock.calls.length }
  warn.mockRestore()
  error.mockRestore()
  return { out, ...counts }
}

describe('createFetchBakedTileBandsSource', () => {
  describe('happy path', () => {
    it('reads 1100’s distances by tile from its folder', async () => {
      const fetchFile = answering(await gzip(BYTES.slice()), { status: 200 })
      const read = await createFetchBakedTileBandsSource('/years', fetchFile).load(1100)
      if (read.kind !== 'file') throw new Error(`test: read as ${read.kind}`)
      expect([
        fetchFile.mock.calls[0],
        read.bands.grid,
        read.bands.tileCells,
        read.bands.tile(0)?.levels.map((level) => level[0]),
        read.bands.tile(1),
      ]).toEqual([['/years/1100/bands.tiles.bin'], GRID, 2, [-9, -36], null])
    })
  })

  describe('managed errors', () => {
    // The dev, 2026-12-05: the same on the site and on the dev server — never the year's failure.
    it('says a year with no file stale, missing, with a warning and no error', async () => {
      const { out, warns, errors } = await heard(() =>
        createFetchBakedTileBandsSource('/years', answering(null, { status: 404 })).load(1200)
      )
      expect([out, warns, errors]).toEqual([{ kind: 'stale', why: 'missing' }, 1, 0])
    })

    it('says a file the server fails to send stale, unreadable, with an error in the console', async () => {
      const { out, errors } = await heard(() =>
        createFetchBakedTileBandsSource('/years', answering('down', { status: 503 })).load(1200)
      )
      expect([out, errors]).toEqual([{ kind: 'stale', why: 'unreadable' }, 1])
    })
  })

  describe('unmanaged errors', () => {
    it('says a transport that throws stale, unreadable — never a rejected read', async () => {
      const failing = vi.fn(() => Promise.reject(new TypeError('network down')))
      const { out, errors } = await heard(() =>
        createFetchBakedTileBandsSource('/years', failing).load(1300)
      )
      expect([out, errors]).toEqual([{ kind: 'stale', why: 'unreadable' }, 1])
    })

    it('says bytes that are not the file stale, unreadable', async () => {
      const junk = await gzip(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]))
      const { out, errors } = await heard(() =>
        createFetchBakedTileBandsSource('/years', answering(junk, { status: 200 })).load(1300)
      )
      expect([out, errors]).toEqual([{ kind: 'stale', why: 'unreadable' }, 1])
    })

    it('says a file sent without its gzip stale, unreadable', async () => {
      const { out, errors } = await heard(() =>
        createFetchBakedTileBandsSource('/years', answering(BYTES.slice(), { status: 200 })).load(
          1300
        )
      )
      expect([out, errors]).toEqual([{ kind: 'stale', why: 'unreadable' }, 1])
    })
  })

  describe('edge cases', () => {
    it('reads nothing and says nothing where the composition measures every year', async () => {
      const { out, warns, errors } = await heard(() => MEASURED_TILE_BANDS.load(1100))
      expect([out, warns, errors]).toEqual([{ kind: 'measured' }, 0, 0])
    })
  })
})

/**
 * The file, read.
 * @returns the read
 */
async function fileRead(): Promise<TileBandsRead> {
  return createFetchBakedTileBandsSource(
    '/years',
    answering(await gzip(BYTES.slice()), { status: 200 })
  ).load(1100)
}

describe('tileBandsOnGrid', () => {
  describe('happy path', () => {
    it('keeps a file filed for the page’s grid and tiles', async () => {
      const read = await fileRead()
      expect(tileBandsOnGrid(read, { grid: GRID, tileCells: 2 }, 1100)).toBe(read)
    })
  })

  describe('variants', () => {
    it('measures, with a warning, a file of another grid or of other tiles — the panel asked for another map', async () => {
      const read = await fileRead()
      const { out, warns } = await heard(() =>
        Promise.resolve([
          tileBandsOnGrid(read, { grid: { segX: 8, segY: 4 }, tileCells: 2 }, 1100),
          tileBandsOnGrid(read, { grid: GRID, tileCells: 4 }, 1100),
        ])
      )
      expect([out, warns]).toEqual([[{ kind: 'measured' }, { kind: 'measured' }], 2])
    })

    it('hands a stale or a measured read on as it came', () => {
      const stale: TileBandsRead = { kind: 'stale', why: 'missing' }
      const measured: TileBandsRead = { kind: 'measured' }
      const page = { grid: GRID, tileCells: 2 }
      expect([tileBandsOnGrid(stale, page, 1100), tileBandsOnGrid(measured, page, 1100)]).toEqual([
        stale,
        measured,
      ])
    })
  })

  // L3, L4: N/A — a comparison of numbers; nothing is handled. L5: the two variants above are its edges.
})
