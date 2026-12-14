// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { YEARS_FOLDER, mapsFolder, moveYears, versionedMaps } from './mapsFolder'

describe('mapsFolder', () => {
  let out = ''

  beforeEach(() => {
    out = mkdtempSync(join(tmpdir(), 'maps-folder-'))
  })

  afterEach(() => {
    rmSync(out, { recursive: true, force: true })
  })

  /**
   * A build's years' folder: the manifest and one map's file.
   */
  function writeYears(): void {
    mkdirSync(join(out, YEARS_FOLDER, '1400'), { recursive: true })
    writeFileSync(join(out, YEARS_FOLDER, 'index.json'), '{"years":[1400]}')
    writeFileSync(join(out, YEARS_FOLDER, '1400', 'polities.json'), '[]')
  }

  describe('happy path', () => {
    it('names the built maps folder after the build', () => {
      expect(mapsFolder('build', 'mj4k2')).toBe('maps/mj4k2')
    })

    it('moves the manifest and every map under the maps folder', () => {
      writeYears()
      moveYears(out, 'maps/mj4k2')
      expect(readFileSync(join(out, 'maps/mj4k2/index.json'), 'utf8')).toBe('{"years":[1400]}')
      expect(readFileSync(join(out, 'maps/mj4k2/1400/polities.json'), 'utf8')).toBe('[]')
      expect(existsSync(join(out, YEARS_FOLDER))).toBe(false)
    })
  })

  describe('the plugin', () => {
    it('moves the years of the build folder its config names, once the bundle is closed', () => {
      mkdirSync(join(out, 'dist', YEARS_FOLDER), { recursive: true })
      writeFileSync(join(out, 'dist', YEARS_FOLDER, 'index.json'), '{}')
      const plugin = versionedMaps('maps/mj4k2')
      const hooks = plugin as unknown as {
        configResolved: (config: { root: string; build: { outDir: string } }) => void
        closeBundle: () => void
      }
      hooks.configResolved({ root: out, build: { outDir: 'dist' } })
      hooks.closeBundle()
      expect(existsSync(join(out, 'dist/maps/mj4k2/index.json'))).toBe(true)
      expect(plugin.apply).toBe('build')
    })
  })

  describe('variants', () => {
    it('keeps the years folder on the dev server, whatever the build', () => {
      expect(mapsFolder('serve', 'mj4k2')).toBe(YEARS_FOLDER)
    })

    it('gives two builds two folders', () => {
      expect(mapsFolder('build', 'a')).not.toBe(mapsFolder('build', 'b'))
    })
  })

  describe('managed errors', () => {
    it('refuses a build that holds no years folder', () => {
      expect(() => {
        moveYears(out, 'maps/mj4k2')
      }).toThrow(/no years\/ to move/)
    })
  })

  // L4: N/A — a rename that fails throws as Node throws it, and fails the build.

  describe('edge cases', () => {
    it('moves into a maps folder whose parent already exists', () => {
      writeYears()
      mkdirSync(join(out, 'maps'))
      moveYears(out, 'maps/mj4k2')
      expect(existsSync(join(out, 'maps/mj4k2/1400/polities.json'))).toBe(true)
    })
  })
})
