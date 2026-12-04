// Bench: the cut of 1100 on coarse grids (the known issue of 2026-10-18).
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { parseHeightmapMeta } from '../../../packages/core/src/data/heightmap'
import { fillTriangles } from '../../../packages/core/src/pipeline/fillTriangles'

import { readYearOnDisk } from '../../../packages/atlas/bake/yearOnDisk'
import { ATLAS_BAKE_PATHS } from '../../../packages/atlas/bake/yearBake'
import { meshVertexGrid } from '../../../packages/atlas/src/scene/relief/reliefMesh'

const years = process.argv[2] as string
const bbox = JSON.parse(readFileSync(resolve(ATLAS_BAKE_PATHS.publicDir, 'years/index.json'), 'utf8')).bbox
const meta = parseHeightmapMeta(JSON.parse(readFileSync(ATLAS_BAKE_PATHS.heightmapMeta, 'utf8')), 'meta')
for (const year of [1100, 1300]) {
  const { regions } = readYearOnDisk(years, year, bbox)
  for (const segments of [1280, 640, 320, 128, 32]) {
    const { segX, segY } = meshVertexGrid(meta, segments)
    const s = performance.now()
    const tri = fillTriangles(regions, { segX, segY }).reduce((n, f) => n + f.length / 6, 0)
    console.warn(`${String(year)} at ${String(segments)}: ${(performance.now() - s).toFixed(0)} ms, ${String(Math.round(tri / 1000))} k triangles`)
  }
}
