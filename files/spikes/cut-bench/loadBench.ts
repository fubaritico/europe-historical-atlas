// Bench (ATLAS-635): what a year's load computes, per step, and what it lays.
import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'

import { parseHeightmapMeta } from '../../../packages/core/src/data/heightmap'
import { cutYearFills, vassalBandCut } from '../../../packages/core/src/pipeline/vassalBands'

import { readYearOnDisk } from '../../../packages/atlas/bake/yearOnDisk'
import { ATLAS_BAKE_PATHS } from '../../../packages/atlas/bake/yearBake'
import { meshVertexGrid } from '../../../packages/atlas/src/scene/relief/reliefMesh'

const years = process.argv[2] as string
const bbox = JSON.parse(readFileSync(resolve(ATLAS_BAKE_PATHS.publicDir, 'years/index.json'), 'utf8')).bbox
const meta = JSON.parse(readFileSync(ATLAS_BAKE_PATHS.heightmapMeta, 'utf8'))
const { segX, segY } = meshVertexGrid(parseHeightmapMeta(meta, 'meta'), ATLAS_BAKE_PATHS.segments)
const grid = { segX, segY }
const t = (): number => performance.now()
const rows: Record<string, string | number>[] = []
for (const year of process.argv.slice(3).map(Number)) {
  const files = ['registry.json', 'territories.json', 'borders.json'].map((f) => resolve(years, String(year), f))
  const raw = files.reduce((n, f) => n + statSync(f).size, 0)
  const gz = files.reduce((n, f) => n + gzipSync(readFileSync(f)).length, 0)
  let s = t()
  for (const f of files) JSON.parse(readFileSync(f, 'utf8'))
  const parseMs = t() - s
  s = t()
  const { regions, authored } = readYearOnDisk(years, year, bbox)
  const settleMs = t() - s
  const cut = vassalBandCut(regions, authored.year.registry.territories, authored.bbox)
  s = t()
  const plain = cutYearFills(cut.regions, grid, null)
  const cutMs = t() - s
  s = t()
  const banded = cutYearFills(cut.regions, grid, cut.band)
  const bandMs = t() - s - cutMs
  let tri = 0, bytes = 0
  for (const f of banded) {
    tri += f.indices.length / 3
    bytes += f.vertices.byteLength + f.indices.byteLength + (f.levelKm ?? []).reduce((n, a) => n + a.byteLength, 0)
  }
  void plain
  rows.push({
    year, territories: authored.year.registry.territories.length,
    'MB disk': +(raw / 1e6).toFixed(1), 'MB gzip': +(gz / 1e6).toFixed(2),
    'parse ms': Math.round(parseMs), 'settle ms': Math.round(settleMs),
    'cut ms': Math.round(cutMs), 'bands ms': Math.round(bandMs),
    'k triangles': Math.round(tri / 1000), 'MB laid (fills)': +(bytes / 1e6).toFixed(1),
  })
  console.warn(JSON.stringify(rows.at(-1)))
}
console.table(rows)
