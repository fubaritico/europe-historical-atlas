// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { readImageTilesMeta } from '@europe-historical-atlas/core/pipeline/imageTiles'

import { imageTilesBake } from './imageTilesBake'
import { writeAtlasFolder } from './testing/atlasFolder'

const folders: string[] = []

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true })
})

/**
 * Run the plugin's bundle hook as the build would, on the fixture's atlas, recording what it emits and says.
 * @param years - the years the manifest lists
 * @returns the context the hook ran on
 */
function build(years: number[] = [1100]) {
  const root = mkdtempSync(join(tmpdir(), 'image-tiles-bake-'))
  folders.push(root)
  const plugin = imageTilesBake({ ...writeAtlasFolder(root, years), segments: 8 })
  const hook = plugin.generateBundle
  if (typeof hook !== 'function') throw new Error('test: the bundle hook is not a function')
  const context = { emitFile: vi.fn(), info: vi.fn(), warn: vi.fn() }
  void hook.call(
    context as unknown as ThisParameterType<typeof hook>,
    ...([{}, {}, false] as unknown as Parameters<typeof hook>)
  )
  return { plugin, context }
}

describe('imageTilesBake', () => {
  describe('happy path', () => {
    it('emits each tile the description lists, and the description', () => {
      const { context } = build()
      const emitted = context.emitFile.mock.calls.map(
        ([file]) => file as { fileName: string; source: Uint8Array }
      )
      const description = emitted.find(({ fileName }) => fileName === 'years/1100/tiles.json')
      const meta = readImageTilesMeta(
        JSON.parse(new TextDecoder().decode(description?.source)),
        'tiles.json'
      )
      const listed = meta.tiers.flatMap((tier, index) =>
        tier.held.map(
          (at) =>
            `years/1100/tiles/${String(index)}/${String(at % tier.tilesX)}-${String(Math.floor(at / tier.tilesX))}.png`
        )
      )
      expect(emitted.map(({ fileName }) => fileName).sort()).toEqual(
        [...listed, 'years/1100/tiles.json'].sort()
      )
    }, 20_000)
  })

  describe('variants', () => {
    it('runs at the build only, never on the dev server', () => {
      expect(imageTilesBake({ publicDir: '', heightmapMeta: '', segments: 8 }).apply).toBe('build')
    })

    it('says how many tiles each year has, as information', () => {
      const { context } = build()
      expect(context.info).toHaveBeenCalledWith(
        expect.stringMatching(/^1100: \d+ image tiles in \d+ ms, \d+ kB$/)
      )
      expect(context.warn).not.toHaveBeenCalled()
    }, 20_000)
  })

  describe('managed errors', () => {
    it('stops the build on a year the manifest lists and the folder does not hold', () => {
      expect(() => build([1100, 1200])).toThrow()
    }, 20_000)
  })

  // L4: N/A — a file that does not read throws as Node throws it, and stops the build.
  // L5: N/A — an empty manifest is refused by its reader, tested in core.
})
