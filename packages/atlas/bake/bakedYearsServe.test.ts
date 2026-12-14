// @vitest-environment node
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { bakedAnswer, bakedYearsServe, withoutBase, writtenAt } from './bakedYearsServe'

import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Connect, ViteDevServer } from 'vite'
import type { Mock } from 'vitest'

// ATLAS-598, the dev, 2026-11-29: the dev server serves a year's baked files — never one older than the year itself.

const FOLDERS = { bakedDir: '/baked', publicDir: '/public' }

/** When each of the year's three files was written, and the baked one. */
interface Times {
  /** The baked file's time, or `null` for none. */
  readonly baked: number | null
  /** The registry's, the polities' and the borders' time, each `null` for a file not there. */
  readonly sources?: readonly [number | null, number | null, number | null]
  /** The content's file's time — the names are computed from its territories too. */
  readonly content?: number | null
}

/**
 * A clock of files: the baked file at one time, the year's three at theirs.
 * @param times - the times
 * @returns the reader `bakedAnswer` takes
 */
function clock(times: Times): (path: string) => number | null {
  const [registry, polities, borders] = times.sources ?? [10, 10, 10]
  return (path) => {
    if (path.startsWith('/baked/')) return times.baked
    if (path.endsWith('content/atlas.json')) return times.content === undefined ? 10 : times.content
    if (path.endsWith('registry.json')) return registry
    if (path.endsWith('polities.json')) return polities
    return borders
  }
}

describe('bakedAnswer', () => {
  describe('happy path', () => {
    it('serves a baked file written after the year’s files, each with its type', () => {
      expect(
        [
          'names.fr.json',
          'names.en.json',
          'overlaps.json',
          'bands.bin',
          'bands.tiles.bin',
          'fills.tiles.bin',
          'year.ready.bin',
        ].map((name) => bakedAnswer(`/years/1200/${name}`, FOLDERS, clock({ baked: 20 })))
      ).toEqual([
        { kind: 'file', path: '/baked/years/1200/names.fr.json', type: 'application/json' },
        { kind: 'file', path: '/baked/years/1200/names.en.json', type: 'application/json' },
        { kind: 'file', path: '/baked/years/1200/overlaps.json', type: 'application/json' },
        { kind: 'file', path: '/baked/years/1200/bands.bin', type: 'application/octet-stream' },
        {
          kind: 'file',
          path: '/baked/years/1200/bands.tiles.bin',
          type: 'application/octet-stream',
        },
        {
          kind: 'file',
          path: '/baked/years/1200/fills.tiles.bin',
          type: 'application/octet-stream',
        },
        {
          kind: 'file',
          path: '/baked/years/1200/year.ready.bin',
          type: 'application/octet-stream',
        },
      ])
    })
  })

  describe('variants', () => {
    it('serves the image tiles’ description and a tile, the tile as a PNG', () => {
      expect(bakedAnswer('/years/1200/tiles.json', FOLDERS, clock({ baked: 20 }))).toEqual({
        kind: 'file',
        path: '/baked/years/1200/tiles.json',
        type: 'application/json',
      })
      expect(bakedAnswer('/years/1200/tiles/3/12-7.png', FOLDERS, clock({ baked: 20 }))).toEqual({
        kind: 'file',
        path: '/baked/years/1200/tiles/3/12-7.png',
        type: 'image/png',
      })
    })

    it('leaves alone a path under the tiles that is not a tile', () => {
      for (const url of [
        '/years/1200/tiles/3/x.png',
        '/years/1200/tiles/a/1-2.png',
        '/years/1200/tiles/3/1-2.bin',
      ])
        expect(bakedAnswer(url, FOLDERS, clock({ baked: 20 }))).toEqual({ kind: 'other' })
    })

    it('reads the path whatever query the page adds', () => {
      expect(bakedAnswer('/years/1200/bands.bin?t=3', FOLDERS, clock({ baked: 20 })).kind).toBe(
        'file'
      )
    })

    it('leaves every other request alone — the year’s own files, another folder, a deeper path', () => {
      for (const url of [
        '/years/1200/polities.json',
        '/years/index.json',
        '/heightmaps/1200/bands.bin',
        '/years/1200/sub/bands.bin',
        '/years/douze/bands.bin',
        '',
      ])
        expect(bakedAnswer(url, FOLDERS, clock({ baked: 20 }))).toEqual({ kind: 'other' })
    })
  })

  describe('managed errors', () => {
    it('answers none for a year not baked', () => {
      expect(bakedAnswer('/years/1200/bands.bin', FOLDERS, clock({ baked: null }))).toEqual({
        kind: 'none',
        why: 'missing',
        year: 1200,
      })
    })

    // Mutation: a check of the polities alone lets a registry retouched since the bake through.
    it('answers none for a baked file older than any one of the year’s three files', () => {
      for (const sources of [
        [30, 10, 10],
        [10, 30, 10],
        [10, 10, 30],
      ] as const)
        expect(
          bakedAnswer('/years/1200/names.fr.json', FOLDERS, clock({ baked: 20, sources }))
        ).toEqual({ kind: 'none', why: 'stale', year: 1200 })
    })

    // ATLAS-448: a territory renamed in the base renames the country — the names of before are not served
    it('answers none for names older than the content’s file, and serves the other files', () => {
      const late = clock({ baked: 20, content: 30 })
      expect(bakedAnswer('/years/1200/names.en.json', FOLDERS, late)).toEqual({
        kind: 'none',
        why: 'stale',
        year: 1200,
      })
      expect(bakedAnswer('/years/1200/overlaps.json', FOLDERS, late).kind).toBe('file')
    })

    it('leaves alone the names of a language the page does not speak, and the old single file', () => {
      for (const url of ['/years/1200/names.xx.json', '/years/1200/names.json'])
        expect(bakedAnswer(url, FOLDERS, clock({ baked: 20 }))).toEqual({ kind: 'other' })
    })

    // A year with a file missing is the page's failure to say: nothing baked is served for it.
    it('answers none when one of the year’s files is not there', () => {
      expect(
        bakedAnswer(
          '/years/1200/names.fr.json',
          FOLDERS,
          clock({ baked: 20, sources: [10, null, 10] })
        ).kind
      ).toBe('none')
    })
  })

  describe('edge cases', () => {
    it('serves a baked file written at the very instant of the year’s last file', () => {
      expect(
        bakedAnswer('/years/1200/bands.bin', FOLDERS, clock({ baked: 10, sources: [10, 10, 10] }))
          .kind
      ).toBe('file')
    })
  })
})

describe('writtenAt', () => {
  const folders: string[] = []
  afterEach(() => {
    for (const folder of folders.splice(0)) rmSync(folder, { recursive: true })
  })

  it('reads when a file was written, and answers null for none', () => {
    const root = mkdtempSync(join(tmpdir(), 'baked-serve-'))
    folders.push(root)
    const file = join(root, 'bands.bin')
    writeFileSync(file, 'x')
    utimesSync(file, 1000, 1000)
    expect([writtenAt(file), writtenAt(join(root, 'none.bin'))]).toEqual([1_000_000, null])
  })
})

describe('withoutBase', () => {
  describe('happy path', () => {
    it('takes the atlas’s base off a request, so a year’s file is recognised under /atlas/', () => {
      expect(withoutBase('/atlas/years/1200/bands.bin?t=3', '/atlas/')).toBe(
        '/years/1200/bands.bin?t=3'
      )
    })
  })

  describe('variants', () => {
    it('leaves a request as it came at the root base', () => {
      expect(withoutBase('/years/1200/bands.bin', '/')).toBe('/years/1200/bands.bin')
    })

    it('leaves a request outside the base as it came, someone else’s', () => {
      expect(withoutBase('/sources', '/atlas/')).toBe('/sources')
    })
  })

  // L3: N/A — nothing refused: a path is the atlas's or not.
  // L4: N/A — a path and a base, both strings from Vite.

  describe('edge cases', () => {
    it('makes the base alone the atlas’s root', () => {
      expect(withoutBase('/atlas/', '/atlas/')).toBe('/')
    })
  })
})

/**
 * The plugin's middleware on a dev server whose base is the atlas's, the server faked: its base, its logger and the
 * one middleware the plugin hands it.
 * @returns the middleware and the logger's warning
 */
function middlewareUnderAtlasBase(): {
  handle: Connect.NextHandleFunction
  warn: ReturnType<typeof vi.fn>
} {
  const handlers: Connect.NextHandleFunction[] = []
  const warn = vi.fn()
  const server = {
    config: { base: '/atlas/', logger: { warn } },
    middlewares: { use: (handler: Connect.NextHandleFunction) => handlers.push(handler) },
  }
  const plugin = bakedYearsServe({ bakedDir: '/nowhere/baked', publicDir: '/nowhere/public' })
  const hook = plugin.configureServer
  if (typeof hook !== 'function') throw new Error('the plugin has no server hook')
  void hook.call({} as never, server as unknown as ViteDevServer)
  const [handle] = handlers
  if (handle === undefined) throw new Error('the plugin hands the server no middleware')
  return { handle, warn }
}

/**
 * A request and its answer, faked as far as the middleware reads and writes them.
 * @param url - the request's path
 * @returns the request, the answer and what the middleware calls when the request is not its own
 */
function exchange(url: string): {
  req: IncomingMessage
  res: ServerResponse & { statusCode: number }
  next: Mock<() => void>
} {
  const res = { statusCode: 200, end: vi.fn(), setHeader: vi.fn() }
  return {
    req: { url } as IncomingMessage,
    res: res as unknown as ServerResponse & { statusCode: number },
    next: vi.fn<() => void>(),
  }
}

describe('bakedYearsServe', () => {
  describe('happy path', () => {
    it('answers a year’s baked file asked under /atlas/ itself — here none, a 404 the page reads as « compute »', () => {
      const { handle, warn } = middlewareUnderAtlasBase()
      const { req, res, next } = exchange('/atlas/years/1200/bands.bin')
      handle(req, res, next)
      expect(res.statusCode).toBe(404)
      expect(next).not.toHaveBeenCalled()
      expect(warn).toHaveBeenCalledTimes(1)
    })
  })

  describe('variants', () => {
    it('hands every other request on, the atlas’s page and its modules included', () => {
      const { handle } = middlewareUnderAtlasBase()
      for (const url of ['/atlas/', '/atlas/src/main.ts', '/atlas/years/index.json']) {
        const { req, res, next } = exchange(url)
        handle(req, res, next)
        expect(next).toHaveBeenCalledTimes(1)
      }
    })
  })
})
