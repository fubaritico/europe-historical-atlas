// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { mapFolderTable, mapFoldersBake, moveYearFiles, placedIn } from './mapFolders'
import { writeAtlasFolder } from './testing/atlasFolder'
import { ATLAS_BAKE_PATHS } from './yearBake'

import type { BakeStore, StoredFile } from './bakeStore'
import type { YearBakePaths } from './yearBake'

const folders: string[] = []

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true })
})

/**
 * A folder of its own, removed after the test.
 * @returns the folder
 */
function folderOfItsOwn(): string {
  const root = mkdtempSync(join(tmpdir(), 'map-folders-'))
  folders.push(root)
  return root
}

/**
 * The fixture's atlas on disk.
 * @returns where its files stand
 */
function pathsOf(): YearBakePaths {
  return {
    ...writeAtlasFolder(folderOfItsOwn()),
    face: ATLAS_BAKE_PATHS.face,
    segments: 8,
    tileCells: 4,
  }
}

/**
 * A store in memory, counting what it is asked.
 * @returns the store and its counts
 */
function memoryStore(): BakeStore & { writes: string[] } {
  const kept = new Map<string, StoredFile[]>()
  const writes: string[] = []
  return {
    writes,
    read: (key) => kept.get(key) ?? null,
    write: (key, files) => {
      writes.push(key)
      kept.set(key, [...files])
    },
    keepOnly: (keep) => {
      for (const key of kept.keys()) if (!keep.has(key)) kept.delete(key)
    },
  }
}

/**
 * Run the plugin's bundle hook as the build would, recording what it emits and says.
 * @param bake - the atlas's files, the table and the store
 * @returns the context the hook ran on
 */
function emitWith(bake: Parameters<typeof mapFoldersBake>[0]) {
  const hook = mapFoldersBake(bake).generateBundle
  if (typeof hook !== 'function') throw new Error('test: the bundle hook is not a function')
  const context = { emitFile: vi.fn(), info: vi.fn(), warn: vi.fn() }
  void hook.call(
    context as unknown as ThisParameterType<typeof hook>,
    ...([{}, {}, false] as unknown as Parameters<typeof hook>)
  )
  return context
}

describe('mapFolders', () => {
  describe('happy path', () => {
    it('names each map’s two folders after its year and its fingerprints', () => {
      const table = mapFolderTable(pathsOf())
      expect(Object.keys(table)).toEqual(['1100'])
      expect(table['1100']?.map).toMatch(/^maps\/1100-[\w.]+$/)
      expect(table['1100']?.names).toMatch(/^maps\/1100-n[\w.]+$/)
    })

    it('bakes a map the store does not hold, keeps it, and takes it from the store the next build', () => {
      const paths = pathsOf()
      const table = mapFolderTable(paths)
      const store = memoryStore()
      const first = emitWith({ paths, folders: table, store })
      const second = emitWith({ paths, folders: table, store })
      // Kept once each, the map and its names: the second build baked nothing.
      expect(store.writes).toHaveLength(2)
      expect(second.emitFile.mock.calls.length).toBe(first.emitFile.mock.calls.length)
      expect(second.info).toHaveBeenCalledWith(
        expect.stringMatching(/^1100: map from the store, names from the store/)
      )
    }, 30_000)
  })

  describe('variants', () => {
    it('places a baked file in its map’s folder, without the year’s folder it was baked under', () => {
      expect(placedIn('maps/1100-k3f', 1100, 'years/1100/tiles/3/1-2.png')).toBe(
        'maps/1100-k3f/tiles/3/1-2.png'
      )
    })

    it('runs at the build only', () => {
      expect(
        mapFoldersBake({ paths: ATLAS_BAKE_PATHS, folders: {}, store: memoryStore() }).apply
      ).toBe('build')
    })
  })

  describe('managed errors', () => {
    it('refuses a file baked outside its year’s folder', () => {
      expect(() => placedIn('maps/1100-k3f', 1100, 'years/1200/polities.json')).toThrow(
        /not a file of 1100/
      )
    })

    it('refuses to place a year the build does not hold', () => {
      expect(() => {
        moveYearFiles(folderOfItsOwn(), '1100', 'maps/1100-k3f')
      }).toThrow(/no years\/1100\//)
    })
  })

  // L4: N/A — a file that does not read throws as Node throws it, and stops the build.

  describe('edge cases', () => {
    it('after the build, places each year’s files and keeps in the store only the maps and names published', () => {
      const out = folderOfItsOwn()
      mkdirSync(join(out, 'years', '1100'), { recursive: true })
      writeFileSync(join(out, 'years', '1100', 'polities.json'), '{}')
      const store = memoryStore()
      const files = [{ path: 'years/1100/x', bytes: new Uint8Array() }]
      for (const key of ['1100-k3f', '1100-nq7a', '1100-old']) store.write(key, files)
      const plugin = mapFoldersBake({
        paths: ATLAS_BAKE_PATHS,
        folders: { '1100': { map: 'maps/1100-k3f', names: 'maps/1100-nq7a' } },
        store,
      })
      const hooks = plugin as unknown as {
        configResolved: (config: { root: string; build: { outDir: string } }) => void
        closeBundle: () => void
      }
      hooks.configResolved({ root: out, build: { outDir: '.' } })
      hooks.closeBundle()
      expect(
        [store.read('1100-k3f'), store.read('1100-nq7a'), store.read('1100-old')].map(
          (set) => set !== null
        )
      ).toEqual([true, true, false])
      expect(existsSync(join(out, 'maps/1100-k3f/polities.json'))).toBe(true)
    })

    it('moves a year’s own files into its map’s folder, its reference images left out', () => {
      const out = folderOfItsOwn()
      const year = join(out, 'years', '1100')
      mkdirSync(join(year, 'images'), { recursive: true })
      for (const file of ['polities.json', 'images.json', 'images/a.png'])
        writeFileSync(join(year, file), '{}')
      moveYearFiles(out, '1100', 'maps/1100-k3f')
      expect(existsSync(join(out, 'maps/1100-k3f/polities.json'))).toBe(true)
      expect(existsSync(join(out, 'maps/1100-k3f/images.json'))).toBe(false)
      expect(existsSync(join(year, 'images/a.png'))).toBe(true)
    })
  })
})
