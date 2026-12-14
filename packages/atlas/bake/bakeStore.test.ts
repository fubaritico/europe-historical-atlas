// @vitest-environment node
import { existsSync, mkdtempSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { createFolderStore } from './bakeStore'

const folders: string[] = []

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true })
})

/**
 * A store in a folder of its own.
 * @returns the store and its folder
 */
function store(): { root: string; store: ReturnType<typeof createFolderStore> } {
  const root = mkdtempSync(join(tmpdir(), 'bake-store-'))
  folders.push(root)
  return { root, store: createFolderStore(root) }
}

const FILES = [
  { path: 'years/1100/tiles.json', bytes: new Uint8Array([123, 125]) },
  { path: 'years/1100/tiles/0/0-0.png', bytes: new Uint8Array([1, 2, 3]) },
]

describe('bakeStore', () => {
  describe('happy path', () => {
    it('gives back the files kept under a key, as they were', () => {
      const { store: kept } = store()
      kept.write('1100-k3f', FILES)
      expect(kept.read('1100-k3f')).toEqual(FILES)
    })
  })

  describe('variants', () => {
    it('reads nothing under a key never written', () => {
      expect(store().store.read('1100-k3f')).toBeNull()
    })

    it('replaces what a key held', () => {
      const { store: kept } = store()
      kept.write('1100-k3f', FILES)
      kept.write('1100-k3f', [FILES[0] ?? { path: '', bytes: new Uint8Array() }])
      expect(kept.read('1100-k3f')?.map(({ path }) => path)).toEqual(['years/1100/tiles.json'])
    })
  })

  describe('pruning', () => {
    it('lets go of every key but those kept', () => {
      const { store: kept } = store()
      kept.write('1100-old', FILES)
      kept.write('1100-new', FILES)
      kept.keepOnly(new Set(['1100-new']))
      expect([kept.read('1100-old'), kept.read('1100-new')?.length]).toEqual([null, 2])
    })

    it('lets go of nothing that has not a set’s name — a store pointed at the wrong folder', () => {
      const { root, store: kept } = store()
      writeFileSync(join(root, 'notes.txt'), 'mine')
      kept.keepOnly(new Set())
      expect(existsSync(join(root, 'notes.txt'))).toBe(true)
    })

    it('prunes a store never written without failing', () => {
      expect(() => {
        store().store.keepOnly(new Set())
      }).not.toThrow()
    })
  })

  describe('managed errors', () => {
    it('reads a set missing one of its files as absent, to be baked again', () => {
      const { root, store: kept } = store()
      kept.write('1100-k3f', FILES)
      unlinkSync(join(root, '1100-k3f', 'years/1100/tiles/0/0-0.png'))
      expect(kept.read('1100-k3f')).toBeNull()
    })
  })

  describe('unmanaged errors', () => {
    it('names the set whose mark is not JSON', () => {
      const { root, store: kept } = store()
      kept.write('1100-k3f', FILES)
      writeFileSync(join(root, '1100-k3f', '.whole.json'), '["years/1100/til')
      expect(() => kept.read('1100-k3f')).toThrow(/set 1100-k3f has a broken mark/)
    })

    it('reads a set whose mark is no list as absent', () => {
      const { root, store: kept } = store()
      kept.write('1100-k3f', FILES)
      rmSync(join(root, '1100-k3f', '.whole.json'))
      expect(kept.read('1100-k3f')).toBeNull()
    })
  })

  describe('edge cases', () => {
    it('leaves no temporary folder behind a write', () => {
      const { root, store: kept } = store()
      kept.write('1100-k3f', FILES)
      expect(existsSync(join(root, '1100-k3f.part'))).toBe(false)
    })

    it('keeps an empty set', () => {
      const { store: kept } = store()
      kept.write('1100-k3f', [])
      expect(kept.read('1100-k3f')).toEqual([])
    })
  })
})
