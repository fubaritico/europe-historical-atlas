import { afterEach, describe, expect, it, vi } from 'vitest'

/**
 * The module of the addresses, loaded afresh under a base — its addresses are read once, at import.
 * @param base - Vite's base, as `import.meta.env.BASE_URL` gives it
 * @returns the module
 */
async function assetsUnder(base: string): Promise<typeof import('./assets')> {
  vi.stubEnv('BASE_URL', base)
  vi.resetModules()
  return import('./assets')
}

describe('assets', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  describe('happy path', () => {
    it('reads every payload from under the atlas’s base on the site, never from the root', async () => {
      const { ASSET_URLS } = await assetsUnder('/atlas/')
      expect(ASSET_URLS).toEqual({
        heightmap: '/atlas/heightmaps/europe-dem-z6-1920',
        landMask: '/atlas/masks/europe-land',
        rivers: '/atlas/rivers/europe-rivers.json',
        content: '/atlas/content/atlas.json',
        years: '/atlas/years',
        yearManifest: '/atlas/years/index.json',
        // None from the tests' build: the page bakes the bare terrain in its worker.
        bareTerrain: null,
        coast: null,
      })
    })
  })

  describe('variants', () => {
    it('reads them from the root on the dev server', async () => {
      const { ASSET_URLS, LAND_MASK_URL, RIVERS_URL } = await assetsUnder('/')
      expect(
        Object.values(ASSET_URLS).every(
          (url) => url === null || (url.startsWith('/') && !url.startsWith('//'))
        )
      ).toBe(true)
      expect(ASSET_URLS.yearManifest).toBe('/years/index.json')
      expect(LAND_MASK_URL).toBe(ASSET_URLS.landMask)
      expect(RIVERS_URL).toBe(ASSET_URLS.rivers)
    })
  })

  // L3: N/A — no refusal here: the module names addresses, its readers fail on them.
  // L4: N/A — nothing read from outside but Vite's base, set by the build.
  // L5: N/A — one base at a time, fixed for the page's life.
})
