// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { decodeCoast } from '@europe-historical-atlas/core/data/coastFile'
import { createMaskCoastlineSource } from '@europe-historical-atlas/core/data/coastlineSource'

import { META } from '../src/loading/testing/yearFixtures'

import { bakeCoast } from './coastBake'
import { landMaskOnDisk } from './readyBake'
import { bakeStartupFiles, startupFileNames, startupFilesBake } from './startupFiles'
import { writeAtlasFolder } from './testing/atlasFolder'

import type { StartupFiles } from './startupFiles'

const roots: string[] = []

/**
 * The atlas's files under a folder of the test's own, the relief beside them.
 * @returns the public folder
 */
function publicFolder(): string {
  const root = mkdtempSync(join(tmpdir(), 'startup-files-'))
  roots.push(root)
  const { publicDir } = writeAtlasFolder(root)
  mkdirSync(join(publicDir, 'heightmaps'))
  writeFileSync(join(publicDir, 'heightmaps', 'europe-dem-z6-1920.json'), JSON.stringify(META))
  writeFileSync(
    join(publicDir, 'heightmaps', 'europe-dem-z6-1920.bin'),
    new Uint8Array(new Int16Array(16).fill(300).buffer)
  )
  return publicDir
}

/** Two files standing for the startup's, their bytes told apart. */
const FILES: StartupFiles = {
  bareTerrain: { fileName: 'terrain/bare-a.webp', bytes: new Uint8Array([1]) },
  coast: { fileName: 'coast/coast-b.bin', bytes: new Uint8Array([2]) },
}

/**
 * Run a plugin's `generateBundle` against a watched `emitFile`.
 * @param files - the files the plugin is handed
 * @returns the watched `emitFile`
 */
function emitted(files: StartupFiles | null): ReturnType<typeof vi.fn> {
  const emitFile = vi.fn()
  const plugin = startupFilesBake(files)
  const generate = plugin.generateBundle as unknown as (this: { emitFile: typeof emitFile }) => void
  generate.call({ emitFile })
  return emitFile
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe('bakeCoast', () => {
  describe('happy path', () => {
    it("writes the mask's coast as the page traces it, gzipped", () => {
      const publicDir = publicFolder()
      const file = bakeCoast(publicDir)
      const read = decodeCoast(new Uint8Array(gunzipSync(file.bytes)))
      expect(read).toHaveLength(createMaskCoastlineSource(landMaskOnDisk(publicDir)).load().length)
      expect(file.fileName).toMatch(/^coast\/coast-[0-9a-f]{12}\.bin$/)
    })
  })

  // L2, L3, L4, L5: the format's and the mask's own suites (coastFile.test.ts, readyBake.test.ts).
})

describe('bakeStartupFiles', () => {
  describe('happy path', () => {
    it('bakes the bare terrain and the coast, each under its folder', async () => {
      const files = await bakeStartupFiles(publicFolder())
      expect(files.bareTerrain.fileName).toMatch(/^terrain\//)
      expect(files.coast.fileName).toMatch(/^coast\//)
    })
  })

  // L2, L3, L4, L5: each file's own suite (terrainImage.test.ts, bakeCoast above).
})

describe('startupFileNames', () => {
  describe('happy path', () => {
    it('names each file to the page', () => {
      expect(startupFileNames(FILES)).toEqual({
        bareTerrain: 'terrain/bare-a.webp',
        coast: 'coast/coast-b.bin',
      })
    })
  })

  describe('variants', () => {
    it('names none on the dev server', () => {
      expect(startupFileNames(null)).toEqual({ bareTerrain: null, coast: null })
    })
  })

  // L3, L4, L5: N/A — a mapping.
})

describe('startupFilesBake', () => {
  describe('happy path', () => {
    it('writes each file into the bundle under its name, at the build only', () => {
      const emitFile = emitted(FILES)
      expect(emitFile.mock.calls).toEqual([
        [{ type: 'asset', fileName: 'terrain/bare-a.webp', source: new Uint8Array([1]) }],
        [{ type: 'asset', fileName: 'coast/coast-b.bin', source: new Uint8Array([2]) }],
      ])
      expect(startupFilesBake(FILES).apply).toBe('build')
    })
  })

  describe('variants', () => {
    it('writes nothing without files', () => {
      expect(emitted(null)).not.toHaveBeenCalled()
    })
  })

  // L3, L4, L5: N/A — files handed to Rollup.
})
