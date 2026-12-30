import { describe, expect, it, vi } from 'vitest'

import { mapFileUrl, routeMapFiles } from './mapRoutes'

import type { MapFolderTable } from './mapRoutes'

const FOLDERS: MapFolderTable = { '1100': { map: 'maps/1100-k3f', names: 'maps/1100-nq7a' } }

describe('mapRoutes', () => {
  describe('happy path', () => {
    it('routes a map’s file to its map’s folder', () => {
      expect(mapFileUrl('/atlas/years/1100/tiles/3/12-7.png', '/atlas/', FOLDERS)).toBe(
        '/atlas/maps/1100-k3f/tiles/3/12-7.png'
      )
    })

    it('routes a map’s names to their own folder', () => {
      expect(mapFileUrl('/atlas/years/1100/names.fr.json', '/atlas/', FOLDERS)).toBe(
        '/atlas/maps/1100-nq7a/names.fr.json'
      )
    })
  })

  describe('variants', () => {
    it('leaves the manifest, another asset and a year the table does not hold as asked', () => {
      for (const url of [
        '/atlas/years/index.json',
        '/atlas/masks/europe-land.bin',
        '/atlas/years/1200/territories.json',
      ])
        expect(mapFileUrl(url, '/atlas/', FOLDERS)).toBe(url)
    })

    it('fetches through the transport underneath, at the routed address', async () => {
      const fetchFile = vi.fn(() => Promise.resolve(new Response('{}')))
      await routeMapFiles(fetchFile, '/atlas/', FOLDERS)('/atlas/years/1100/year.ready.bin')
      expect(fetchFile).toHaveBeenCalledWith('/atlas/maps/1100-k3f/year.ready.bin', undefined)
    })
  })

  // L3, L4: N/A — routing refuses nothing: an address it does not know passes as asked, and the source says its 404.

  describe('edge cases', () => {
    it('routes nothing on the dev server, whose table is empty', () => {
      expect(mapFileUrl('/atlas/years/1100/names.fr.json', '/atlas/', {})).toBe(
        '/atlas/years/1100/names.fr.json'
      )
    })

    it('leaves an address outside the base as asked', () => {
      expect(mapFileUrl('/years/1100/territories.json', '/atlas/', FOLDERS)).toBe(
        '/years/1100/territories.json'
      )
    })

    it('reads a file named like the names but deeper as the map’s', () => {
      expect(mapFileUrl('/atlas/years/1100/tiles/names.fr.json', '/atlas/', FOLDERS)).toBe(
        '/atlas/maps/1100-k3f/tiles/names.fr.json'
      )
    })
  })
})
