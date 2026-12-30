// Bench (ATLAS-638): where the cut's time goes — the cells holding the most edges, and their territories.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { parseHeightmapMeta } from '../../../packages/core/src/data/heightmap'
import { fillTrianglesIn, prepareFill } from '../../../packages/core/src/pipeline/fillTriangles'
import { vassalBandCut } from '../../../packages/core/src/pipeline/vassalBands'

import { readYearOnDisk } from '../../../packages/atlas/bake/yearOnDisk'
import { ATLAS_BAKE_PATHS } from '../../../packages/atlas/bake/yearBake'
import { meshVertexGrid } from '../../../packages/atlas/src/scene/relief/reliefMesh'

const years = process.argv[2] as string
const year = Number(process.argv[3])
const bbox = JSON.parse(readFileSync(resolve(ATLAS_BAKE_PATHS.publicDir, 'years/index.json'), 'utf8')).bbox
const meta = JSON.parse(readFileSync(ATLAS_BAKE_PATHS.heightmapMeta, 'utf8'))
const grid = meshVertexGrid(parseHeightmapMeta(meta, 'meta'), ATLAS_BAKE_PATHS.segments)
const { regions, authored } = readYearOnDisk(years, year, bbox)
const cut = vassalBandCut(regions, authored.year.registry.territories, authored.bbox)
const names = new Map(authored.year.registry.territories.map((p) => [p.id, p.name]))
const cells: { ms: number; edges: number; ix: number; iy: number; who: string }[] = []
let total = 0
cut.regions.forEach((region, index) => {
  const prepared = prepareFill(region, grid)
  for (const [key, edges] of prepared.boundary) {
    if (edges.length < 12) continue
    const ix = key % grid.segX
    const iy = Math.floor(key / grid.segX)
    const s = performance.now()
    fillTrianglesIn(prepared, grid, { x0: ix, y0: iy, x1: ix + 1, y1: iy + 1 })
    const ms = performance.now() - s
    total += ms
    const id = (regions[index] as { territoryId?: string }).territoryId ?? '?'
    cells.push({ ms: +ms.toFixed(1), edges: edges.length, ix, iy, who: names.get(id) ?? id })
  }
})
cells.sort((a, b) => b.ms - a.ms)
const lon = (ix: number): string => (bbox.west + ((ix + 0.5) / grid.segX) * (bbox.east - bbox.west)).toFixed(2)
console.warn(`cells with 12 edges or more: ${String(cells.length)}, ${String(Math.round(total))} ms in all`)
console.table(cells.slice(0, 12).map((c) => ({ ...c, lon: lon(c.ix), 'v': +(c.iy / grid.segY).toFixed(3) })))
