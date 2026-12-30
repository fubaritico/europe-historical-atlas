/**
 * The atlas's files on disk for a bake's test: the fixture's year as 1100, a land mask of four cells by four all dry, an
 * empty content file, the relief's metadata — what `bake:year` and the build's plugins read.
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { CONTENT_FORMAT_VERSION } from '@europe-historical-atlas/core/data/contentFormat'

import { AUTHORED_FILES, META } from '../../src/loading/testing/yearFixtures'

/** Where the files stand. */
export interface AtlasFolder {
  /** The public folder, holding `years/`, `masks/` and `content/`. */
  readonly publicDir: string
  /** The relief's metadata. */
  readonly heightmapMeta: string
}

/**
 * Write the atlas's files under a folder.
 * @param root - the folder, the test's own
 * @param years - the years the manifest lists
 * @returns where they stand
 */
export function writeAtlasFolder(root: string, years: readonly number[] = [1100]): AtlasFolder {
  const year = join(root, 'public', 'years', '1100')
  mkdirSync(year, { recursive: true })
  writeFileSync(
    join(root, 'public', 'years', 'index.json'),
    JSON.stringify({ version: 1, bbox: META.bbox, years })
  )
  writeFileSync(join(year, 'registry.json'), JSON.stringify(AUTHORED_FILES.registry))
  writeFileSync(join(year, 'territories.json'), JSON.stringify(AUTHORED_FILES.territories))
  writeFileSync(join(year, 'borders.json'), JSON.stringify(AUTHORED_FILES.borders))
  writeFileSync(join(root, 'meta.json'), JSON.stringify(META))
  mkdirSync(join(root, 'public', 'content'))
  writeFileSync(
    join(root, 'public', 'content', 'atlas.json'),
    JSON.stringify({ version: CONTENT_FORMAT_VERSION, events: [], cities: [], territories: [] })
  )
  // A land mask of four cells by four, all dry, over the same frame: the year is settled against it.
  mkdirSync(join(root, 'public', 'masks'))
  writeFileSync(
    join(root, 'public', 'masks', 'europe-land.json'),
    JSON.stringify({ width: 4, height: 4, scale: 1, bbox: META.bbox, source: 'test' })
  )
  writeFileSync(join(root, 'public', 'masks', 'europe-land.bin'), new Uint8Array([0xff, 0xff]))
  return { publicDir: join(root, 'public'), heightmapMeta: join(root, 'meta.json') }
}
