import { afterEach, describe, expect, it, vi } from 'vitest'

import { removeBakeParts } from './bakeParts'

import type { PartsDisk } from './bakeParts'

// CARTO-648, the dev, 2026-12-05: on any problem the file being generated is deleted, the files before it kept.

/**
 * A folder in memory.
 * @param names - the files it holds, as paths relative to it
 * @param folder - where it stands
 * @returns the disk and what is left in it
 */
function folderOf(names: string[], folder = '/f') {
  const left = new Set(names)
  const disk: PartsDisk = {
    list: () => [...left],
    remove: (path) => {
      left.delete(path.slice(folder.length + 1))
    },
  }
  return { disk, left }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('removeBakeParts', () => {
  describe('happy path', () => {
    it('removes the half-written files and keeps the whole ones', () => {
      const { disk, left } = folderOf(
        ['year.ready.bin', 'year.ready.bin.part', 'names.fr.json'],
        '/baked/years/1200'
      )
      expect(removeBakeParts(disk, '/baked/years/1200')).toEqual(['year.ready.bin.part'])
      expect([...left]).toEqual(['year.ready.bin', 'names.fr.json'])
    })
  })

  describe('variants', () => {
    // Mutation: a filter on the start of the name, or on « contains », would take a whole file.
    it('takes only a name ending in the suffix', () => {
      const { disk, left } = folderOf(['part.json', 'a.partial', 'b.part'])
      removeBakeParts(disk, '/f')
      expect([...left]).toEqual(['part.json', 'a.partial'])
    })
  })

  // Review ARCH-001, 2026-12-15: the image tiles are written one folder down.
  it('removes a half-written tile in a sub-folder', () => {
    const { disk, left } = folderOf(['tiles.json', 'tiles/3/4-7.png', 'tiles/3/4-8.png.part'])
    expect(removeBakeParts(disk, '/f')).toEqual(['tiles/3/4-8.png.part'])
    expect([...left]).toEqual(['tiles.json', 'tiles/3/4-7.png'])
  })

  describe('managed errors', () => {
    it('says nothing of a folder that is not there yet', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const missing = Object.assign(new Error('no such folder'), { code: 'ENOENT' })
      const disk: PartsDisk = {
        list: () => {
          throw missing
        },
        remove: () => undefined,
      }
      expect(removeBakeParts(disk, '/f')).toEqual([])
      expect(error).not.toHaveBeenCalled()
    })

    it('says a folder that cannot be read, and a file that cannot be removed, and goes on', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const unreadable: PartsDisk = {
        list: () => {
          throw Object.assign(new Error('denied'), { code: 'EACCES' })
        },
        remove: () => undefined,
      }
      expect(removeBakeParts(unreadable, '/f')).toEqual([])
      const stuck: PartsDisk = {
        list: () => ['a.part', 'b.part'],
        remove: (path) => {
          if (path.endsWith('a.part')) throw new Error('busy')
        },
      }
      expect(removeBakeParts(stuck, '/f')).toEqual(['b.part'])
      expect(error).toHaveBeenCalledTimes(2)
    })
  })

  // L4: N/A — the disk is the only collaborator, its failures are L3; L5: an empty folder below.
  describe('edge cases', () => {
    it('removes nothing from an empty folder', () => {
      expect(removeBakeParts(folderOf([]).disk, '/f')).toEqual([])
    })
  })
})
