// Bench (ATLAS-638): what a year's fills weigh when the build writes them ready to lay — every vertex's place on the
// map, its band's distances at every level, the triangles — so the page computes nothing but each vertex's height.
// Two encodings of a vertex's place: two floats, or two 16-bit steps of the map's width and depth.
import { readFileSync } from 'node:fs'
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
const gz = (a: ArrayBufferView): number => gzipSync(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)).length
const rows: Record<string, string | number>[] = []
for (const year of process.argv.slice(3).map(Number)) {
  const { regions, authored } = readYearOnDisk(years, year, bbox)
  const cut = vassalBandCut(regions, authored.year.registry.territories, authored.bbox)
  const start = performance.now()
  const fills = cutYearFills(cut.regions, { segX, segY }, cut.band)
  const buildMs = performance.now() - start
  let vertices = 0
  let corners = 0
  let levels = 0
  for (const f of fills) {
    vertices += f.vertices.length / 2
    corners += f.indices.length
    levels = Math.max(levels, f.levelKm?.length ?? 0)
  }
  const uv = new Float32Array(vertices * 2)
  const uv16 = new Uint16Array(vertices * 2)
  const km = new Float32Array(vertices * levels)
  // Distances in steps of 100 m, capped: the band is a few tens of km wide.
  const km16 = new Int16Array(vertices * levels)
  const indices = new Uint32Array(corners)
  let at = 0
  let corner = 0
  for (const f of fills) {
    const count = f.vertices.length / 2
    for (const index of f.indices) indices[corner++] = at + index
    uv.set(f.vertices, at * 2)
    for (let i = 0; i < count * 2; i++) uv16[at * 2 + i] = Math.round((f.vertices[i] ?? 0) * 65535)
    f.levelKm?.forEach((level, l) => {
      km.set(level, l * vertices + at)
      for (let i = 0; i < count; i++)
        km16[l * vertices + at + i] = Math.max(-32768, Math.min(32767, Math.round((level[i] ?? 0) * 10)))
    })
    at += count
  }
  const raw = uv.byteLength + km.byteLength + indices.byteLength
  rows.push({
    year,
    'build s': +(buildMs / 1000).toFixed(1),
    'k vertices': Math.round(vertices / 1000),
    'k triangles': Math.round(corners / 3000),
    levels,
    'MB raw': +(raw / 1e6).toFixed(1),
    'MB gzip, floats': +((gz(uv) + gz(km) + gz(indices)) / 1e6).toFixed(2),
    'MB gzip, 16 bits': +((gz(uv16) + gz(km16) + gz(indices)) / 1e6).toFixed(2),
    'of which triangles': +(gz(indices) / 1e6).toFixed(2),
  })
}
console.table(rows)
