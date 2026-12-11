import { afterEach, describe, expect, it, vi } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import { placeReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'
import { manifestOf } from '@europe-historical-atlas/core/editor/referenceImageFile'

import { openEmptyYear } from '../state/openEmptyYear'
import { createCartographerStore } from '../state/store'
import { UNFRAMED } from '../viewport/viewport'

import { persistenceWords } from './persistenceWords'
import { startReferenceImages } from './referenceImageKeeper'

import type { ReferenceImageClient } from './referenceImageClient'
import type { ReferenceImageKeeperDeps } from './referenceImageKeeper'

afterEach(() => {
  vi.restoreAllMocks()
})

const STEP = { kind: 'add-image', label: 'open' }

/**
 * The image placed at the origin.
 * @param id - its id
 * @returns the image
 */
function image(id: string) {
  return placeReferenceImage(id, `${id}.png`, { width: 100, height: 50 }, [0, 0], 1)
}

/**
 * A file of a type.
 * @param name - its name
 * @returns the file
 */
function file(name = 'plate.png') {
  return new File(['x'], name, { type: 'image/png' })
}

/**
 * Everything a keeper needs, with a manual clock and a client that records.
 * @param kept - the images already kept for the map, by id
 * @param overrides - what the test changes
 * @returns the deps, the store and the recorders
 */
function setup(kept: string[] = [], overrides: Partial<ReferenceImageKeeperDeps> = {}) {
  const store = createCartographerStore({
    edition: { document: openEmptyYear(1400), clone: cloneYearDocument },
    viewport: { viewport: UNFRAMED },
  })
  const files = new Map<string, Blob>()
  const calls: string[] = []
  const client: ReferenceImageClient = {
    readManifest: () => {
      calls.push('readManifest')
      return Promise.resolve(
        kept.length === 0 ? null : manifestOf(kept.map(image), () => 'image/png')
      )
    },
    readFile: (_map, id) => {
      calls.push(`readFile ${id}`)
      return Promise.resolve(file())
    },
    writeFile: (map, id) => {
      calls.push(`writeFile ${map}/${id}`)
      return Promise.resolve()
    },
    writeManifest: (map, manifest) => {
      calls.push(`writeManifest ${map} ${manifest.images.map((each) => each.id).join(',')}`)
      return Promise.resolve()
    },
  }
  let due: (() => void) | null = null
  let name: string | null = '1400'
  const listeners = new Set<() => void>()
  const report = vi.fn()
  const deps: ReferenceImageKeeperDeps = {
    store,
    desk: {
      set: (id, _source, blob) => {
        files.set(id, blob)
      },
      fileOf: (id) => files.get(id) ?? null,
    },
    client,
    mapName: {
      get: () => name,
      subscribe: (listener) => {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
    },
    decode: () => Promise.resolve({ width: 100, height: 50 } as unknown as ImageBitmap),
    timers: {
      set: (run) => {
        due = run
        return 1
      },
      clear: () => {
        due = null
      },
    },
    report,
    words: () => persistenceWords('fr'),
    delayMs: 500,
    ...overrides,
  }
  return {
    deps,
    store,
    files,
    calls,
    report,
    /** Let the delay pass: run what is waiting, and what it set going. */
    pass: async () => {
      due?.()
      await vi.waitFor(() => {
        expect(true).toBe(true)
      })
      await new Promise((resolve) => setTimeout(resolve, 0))
    },
    rename: (next: string) => {
      name = next
      listeners.forEach((listener) => {
        listener()
      })
    },
  }
}

/**
 * Add an image the way opening one does: the file on the desk, the image in the store.
 * @param shared - the setup
 * @param id - the image's id
 */
function lay(shared: ReturnType<typeof setup>, id: string): void {
  shared.files.set(id, file())
  shared.store.getState().addImage(image(id), STEP)
}

describe('startReferenceImages', () => {
  describe('happy path', () => {
    it('puts back the images kept for the map, the line starting from them', async () => {
      const shared = setup(['a', 'b'])
      startReferenceImages(shared.deps)
      await shared.pass()

      expect(shared.store.getState().images.map((each) => each.id)).toEqual(['a', 'b'])
      expect(shared.store.getState().canUndo).toBe(false)
      expect([...shared.files.keys()]).toEqual(['a', 'b'])
    })

    it('writes an image’s file, then the manifest, after the delay', async () => {
      const shared = setup()
      startReferenceImages(shared.deps)
      await shared.pass()
      lay(shared, 'a')
      await shared.pass()

      expect(shared.calls.filter((call) => call.startsWith('write'))).toEqual([
        'writeFile 1400/a',
        'writeManifest 1400 a',
      ])
    })
  })

  describe('variants', () => {
    it('writes nothing for a map that has no image', async () => {
      const shared = setup()
      startReferenceImages(shared.deps)
      await shared.pass()

      expect(shared.calls).toEqual(['readManifest'])
    })

    it('does not write again what it just put back', async () => {
      const shared = setup(['a'])
      startReferenceImages(shared.deps)
      await shared.pass()
      await shared.pass()

      expect(shared.calls.filter((call) => call.startsWith('write'))).toEqual([])
    })

    it('writes the manifest alone for a change that adds no file — an opacity', async () => {
      const shared = setup(['a'])
      startReferenceImages(shared.deps)
      await shared.pass()
      shared.store.getState().previewImageOpacity('a', 40)
      await shared.pass()

      expect(shared.calls.filter((call) => call.startsWith('write'))).toEqual([
        'writeManifest 1400 a',
      ])
    })

    it('writes an image’s file once, however many changes follow', async () => {
      const shared = setup()
      startReferenceImages(shared.deps)
      await shared.pass()
      lay(shared, 'a')
      await shared.pass()
      shared.store.getState().previewImageOpacity('a', 40)
      await shared.pass()

      expect(shared.calls.filter((call) => call === 'writeFile 1400/a')).toHaveLength(1)
    })

    it('writes an image taken off as a shorter manifest', async () => {
      const shared = setup(['a', 'b'])
      startReferenceImages(shared.deps)
      await shared.pass()
      shared.store.getState().removeImage('a', { kind: 'remove-image', label: 'remove' })
      await shared.pass()

      expect(shared.calls.at(-1)).toBe('writeManifest 1400 b')
    })

    it('follows the map to its new name, files and manifest both', async () => {
      const shared = setup(['a'])
      startReferenceImages(shared.deps)
      await shared.pass()
      shared.rename('1400-copy')
      await shared.pass()

      expect(shared.calls.filter((call) => call.startsWith('write'))).toEqual([
        'writeFile 1400-copy/a',
        'writeManifest 1400-copy a',
      ])
    })
  })

  describe('managed errors', () => {
    it('writes nothing, and says so, when the kept manifest cannot be read', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const shared = setup()
      shared.deps.client.readManifest = () => Promise.reject(new Error('boom'))
      startReferenceImages(shared.deps)
      await shared.pass()
      lay(shared, 'a')
      await shared.pass()

      expect(shared.calls.filter((call) => call.startsWith('write'))).toEqual([])
      expect(shared.report).toHaveBeenCalledOnce()
      expect(error).toHaveBeenCalled()
    })

    it('says an image that cannot be reopened, keeps the others, and writes nothing this session', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const shared = setup(['a', 'b'])
      const reading = shared.deps.client.readFile
      shared.deps.client.readFile = (map, id) =>
        id === 'a' ? Promise.reject(new Error('gone')) : reading(map, id)
      startReferenceImages(shared.deps)
      await shared.pass()
      lay(shared, 'c')
      await shared.pass()

      expect(shared.store.getState().images.map((each) => each.id)).toEqual(['b', 'c'])
      expect(shared.calls.filter((call) => call.startsWith('write'))).toEqual([])
      expect(shared.report).toHaveBeenCalledWith(
        expect.objectContaining({ tone: 'alarm', topic: 'image' })
      )
    })

    it('says every image that cannot be reopened in one alarm, the dialogue keeping one a topic', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const shared = setup(['a', 'b', 'c'])
      const reading = shared.deps.client.readFile
      shared.deps.client.readFile = (map, id) =>
        id === 'c' ? reading(map, id) : Promise.reject(new Error('gone'))
      startReferenceImages(shared.deps)
      await shared.pass()

      expect(shared.report).toHaveBeenCalledOnce()
      expect(shared.report).toHaveBeenCalledWith(
        expect.objectContaining({ text: expect.stringMatching(/a.*b/) as string })
      )
      expect(error).toHaveBeenCalledTimes(2)
    })

    it('says a write that fails once for a run of failures, and tries again at the next change', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const shared = setup()
      let broken = true
      shared.deps.client.writeManifest = () =>
        broken ? Promise.reject(new Error('disk')) : Promise.resolve()
      startReferenceImages(shared.deps)
      await shared.pass()
      lay(shared, 'a')
      await shared.pass()
      shared.store.getState().previewImageOpacity('a', 40)
      await shared.pass()

      expect(shared.report).toHaveBeenCalledOnce()
      broken = false
      shared.store.getState().previewImageOpacity('a', 50)
      await shared.pass()
      expect(shared.report).toHaveBeenCalledOnce()
    })

    it('says an image whose file is not held, and keeps nothing of it', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const shared = setup()
      startReferenceImages(shared.deps)
      await shared.pass()
      shared.store.getState().addImage(image('a'), STEP)
      await shared.pass()

      expect(shared.calls.filter((call) => call.startsWith('write'))).toEqual([])
      expect(shared.report).toHaveBeenCalledOnce()
    })
  })

  describe('edge cases', () => {
    it('does nothing on the start screen, where no map is open', async () => {
      const shared = setup()
      shared.rename('x')
      const nameless = {
        ...shared.deps,
        mapName: { get: () => null, subscribe: () => () => undefined },
      }
      startReferenceImages(nameless)
      await shared.pass()

      expect(shared.calls).toEqual([])
    })

    it('stops writing once stopped', async () => {
      const shared = setup()
      const stop = startReferenceImages(shared.deps)
      await shared.pass()
      stop()
      lay(shared, 'a')
      await shared.pass()

      expect(shared.calls.filter((call) => call.startsWith('write'))).toEqual([])
    })
  })
})
