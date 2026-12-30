// Bench (ATLAS-638): a year's fills cut tile by tile — the preparation, then each tile's time.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { parseHeightmapMeta } from '../../../packages/core/src/data/heightmap'
import { tileCells, tileCount, tileGrid } from '../../../packages/core/src/geo/tileGrid'
import { fillTriangles, fillTrianglesIn, prepareFill } from '../../../packages/core/src/pipeline/fillTriangles'
import { vassalBandCut } from '../../../packages/core/src/pipeline/vassalBands'

import { readYearOnDisk } from '../../../packages/atlas/bake/yearOnDisk'
import { ATLAS_BAKE_PATHS } from '../../../packages/atlas/bake/yearBake'
import { meshVertexGrid } from '../../../packages/atlas/src/scene/relief/reliefMesh'

const years = process.argv[2] as string
const bbox = JSON.parse(readFileSync(resolve(ATLAS_BAKE_PATHS.publicDir, 'years/index.json'), 'utf8')).bbox
const meta = JSON.parse(readFileSync(ATLAS_BAKE_PATHS.heightmapMeta, 'utf8'))
const grid = meshVertexGrid(parseHeightmapMeta(meta, 'meta'), ATLAS_BAKE_PATHS.segments)
const t = (): number => performance.now()
const q = (sorted: number[], p: number): number => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 0
const rows: Record<string, string | number>[] = []
for (const year of process.argv.slice(3).map(Number)) {
  const { regions, authored } = readYearOnDisk(years, year, bbox)
  const cut = vassalBandCut(regions, authored.year.registry.territories, authored.bbox)
  let s = t()
  const whole = fillTriangles(cut.regions, grid)
  const wholeMs = t() - s
  const wholeTri = whole.reduce((n, f) => n + f.length / 6, 0)
  s = t()
  const prepared = cut.regions.map((region) => prepareFill(region, grid))
  const prepMs = t() - s
  for (const size of [32, 64, 128, 256]) {
    const tiles = tileGrid(grid, size)
    const times: number[] = []
    let tri = 0
    let empty = 0
    for (let tile = 0; tile < tileCount(tiles); tile++) {
      const cells = tileCells(tiles, tile)
      const s2 = t()
      let n = 0
      for (const p of prepared) n += fillTrianglesIn(p, grid, cells).length / 6
      times.push(t() - s2)
      tri += n
      if (n === 0) empty++
    }
    times.sort((a, b) => a - b)
    rows.push({
      year, 'tile cells': size, tiles: tileCount(tiles), 'empty tiles': empty,
      'whole ms': Math.round(wholeMs), 'prepare ms': Math.round(prepMs),
      'all tiles ms': Math.round(times.reduce((a, b) => a + b, 0)),
      'median ms': +q(times, 0.5).toFixed(1), 'p95 ms': +q(times, 0.95).toFixed(1), 'max ms': +(times.at(-1) ?? 0).toFixed(1),
      'same triangles': tri === wholeTri ? 'yes' : `NO ${String(tri)} vs ${String(wholeTri)}`,
    })
  }
}
console.table(rows)
