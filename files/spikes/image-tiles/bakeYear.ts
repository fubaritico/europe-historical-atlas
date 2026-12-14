// Spike (image tiles, files/plans/atlas/image-tiles.md): a whole year painted into the four tiers, through core's
// `paintImageTile` — the time and the weight, tier by tier. Writes the tiles under
// packages/atlas/public/trial/image-tiles/<year>/<tier>/ (ignored by git) with a meta.json the trial reads.
//
//   packages/atlas/node_modules/.bin/tsx files/spikes/image-tiles/bakeYear.ts 1400
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { parseHeightmapMeta } from '../../../packages/core/src/data/heightmap'
import { verticalToLatitude } from '../../../packages/core/src/geo/mercator'
import {
  IMAGE_BAND_KM,
  IMAGE_TIERS,
  paintImageTile,
  tierSize,
} from '../../../packages/core/src/pipeline/imageTiles'
import { settleAuthoredYear } from '../../../packages/core/src/pipeline/settleYear'

import { bakeYearOverlaps } from '../../../packages/atlas/bake/bakeYearOverlaps'
import { encodePng } from '../../../packages/atlas/bake/png'
import { landMaskOnDisk } from '../../../packages/atlas/bake/readyBake'
import { ATLAS_BAKE_PATHS } from '../../../packages/atlas/bake/yearBake'
import { readYearOnDisk } from '../../../packages/atlas/bake/yearOnDisk'
import { meshVertexGrid } from '../../../packages/atlas/src/scene/relief/reliefMesh'
import { DEFAULT_POLITICAL_PARAMS, politicalPalette } from '../../../packages/atlas/src/tunables/params'

const year = Number(process.argv[2])
const yearsDir = resolve(ATLAS_BAKE_PATHS.publicDir, 'years')
const bbox = JSON.parse(readFileSync(resolve(yearsDir, 'index.json'), 'utf8')).bbox
const meta = parseHeightmapMeta(JSON.parse(readFileSync(ATLAS_BAKE_PATHS.heightmapMeta, 'utf8')), 'meta')
const grid = meshVertexGrid(meta, ATLAS_BAKE_PATHS.segments)
const degPerCell = (bbox.east - bbox.west) / grid.segX

let s = performance.now()
const { regions, authored } = readYearOnDisk(yearsDir, year, bbox)
const settled = settleAuthoredYear(
  {
    year: authored.year,
    bbox: authored.bbox,
    regions,
    palette: politicalPalette(DEFAULT_POLITICAL_PARAMS),
    baked: bakeYearOverlaps(authored.year),
  },
  landMaskOnDisk(ATLAS_BAKE_PATHS.publicDir)
)
console.warn(`read and settled in ${String(Math.round(performance.now() - s))} ms, ${String(settled.tintLevels.length)} levels`)

const input = {
  regions,
  tintLevels: settled.tintLevels,
  grid,
  kmPerCell: (v: number) => degPerCell * 111.32 * Math.cos((verticalToLatitude(v, bbox) * Math.PI) / 180),
}
const out = resolve(ATLAS_BAKE_PATHS.publicDir, 'trial/image-tiles', String(year))
rmSync(out, { recursive: true, force: true })
const tiers = IMAGE_TIERS.map((tier, index) => {
  mkdirSync(resolve(out, String(index)), { recursive: true })
  const { tilesX, tilesY } = tierSize(tier, grid)
  const files: (string | null)[] = []
  let bytes = 0
  let held = 0
  s = performance.now()
  for (let ty = 0; ty < tilesY; ty++) {
    for (let tx = 0; tx < tilesX; tx++) {
      const pixels = paintImageTile(input, { tier: index, tx, ty })
      if (pixels === null) {
        files.push(null)
        continue
      }
      const file = encodePng(pixels, tier.tilePx, tier.tilePx)
      const name = `${String(index)}/${String(tx)}-${String(ty)}.png`
      writeFileSync(resolve(out, name), file)
      files.push(name)
      bytes += file.length
      held += 1
    }
  }
  const ms = performance.now() - s
  console.warn(
    `tier ${String(index)}: ${String(tilesX)} × ${String(tilesY)}, ${String(held)} held, ${String(Math.round(bytes / 1024))} kB, ${String(Math.round(ms))} ms`
  )
  return { ...tier, tilesX, tilesY, files }
})
writeFileSync(
  resolve(out, 'meta.json'),
  JSON.stringify({ year, cellU: 1 / grid.segX, cellV: 1 / grid.segY, bandKm: IMAGE_BAND_KM, tiers })
)
