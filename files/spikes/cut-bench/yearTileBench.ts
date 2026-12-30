// Bench (ATLAS-638): a year's fills cut and measured for their bands tile by tile — the preparation, the tiles around
// a place (what a reader zoomed in waits for), then every tile.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { parseHeightmapMeta } from '../../../packages/core/src/data/heightmap'
import { tileCells, tileCount, tileGrid, tilesInBox } from '../../../packages/core/src/geo/tileGrid'
import { cutYearFills, prepareYearFills, vassalBandCut } from '../../../packages/core/src/pipeline/vassalBands'

import { readYearOnDisk } from '../../../packages/atlas/bake/yearOnDisk'
import { ATLAS_BAKE_PATHS } from '../../../packages/atlas/bake/yearBake'
import { meshVertexGrid } from '../../../packages/atlas/src/scene/relief/reliefMesh'

const [years, sizeArg = '128', ...yearArgs] = process.argv.slice(2)
if (years === undefined || yearArgs.length === 0) {
  console.error('usage: yearTileBench.ts <folder of years> <cells along a tile> <year>…')
  process.exit(1)
}
const size = Number(sizeArg)
const bbox = JSON.parse(readFileSync(resolve(ATLAS_BAKE_PATHS.publicDir, 'years/index.json'), 'utf8')).bbox
const meta = JSON.parse(readFileSync(ATLAS_BAKE_PATHS.heightmapMeta, 'utf8'))
const grid = meshVertexGrid(parseHeightmapMeta(meta, 'meta'), ATLAS_BAKE_PATHS.segments)
const tiles = tileGrid(grid, size)
// A frame about 1,500 km wide and 1,000 deep around Lyon, in cells (a cell is ~7.6 km at 45° N).
const lyon = { x: ((4.84 - bbox.west) / (bbox.east - bbox.west)) * grid.segX, y: 0.59 * grid.segY }
const frame = tilesInBox(tiles, { west: lyon.x - 100, east: lyon.x + 100, north: lyon.y - 65, south: lyon.y + 65 })
const t = (): number => performance.now()
const rows: Record<string, string | number>[] = []
for (const year of yearArgs.map(Number)) {
  const { regions, authored } = readYearOnDisk(years, year, bbox)
  const cut = vassalBandCut(regions, authored.year.registry.territories, authored.bbox)
  let s = t()
  cutYearFills(cut.regions, grid, cut.band)
  const wholeMs = t() - s
  s = t()
  const prepared = prepareYearFills(cut.regions, grid, cut.band)
  const prepareMs = t() - s
  s = t()
  for (const tile of frame) prepared.cutTile(tileCells(tiles, tile))
  const frameMs = t() - s
  s = t()
  for (const tile of frame) prepared.cutTile(tileCells(tiles, tile))
  const againMs = t() - s
  s = t()
  for (let tile = 0; tile < tileCount(tiles); tile++) if (!frame.includes(tile)) prepared.cutTile(tileCells(tiles, tile))
  const restMs = t() - s
  rows.push({
    year, 'tile cells': size, 'tiles in frame': frame.length, 'whole ms': Math.round(wholeMs),
    'prepare ms': Math.round(prepareMs), 'frame ms': Math.round(frameMs), 'frame again ms': Math.round(againMs),
    'the rest ms': Math.round(restMs),
  })
}
console.table(rows)
