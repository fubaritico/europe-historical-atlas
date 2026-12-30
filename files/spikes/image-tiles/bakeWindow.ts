// Spike (image tiles, files/plans/atlas/image-tiles.md, step 3a): a year's closest tier painted into pictures over a
// window, each pixel the territory it belongs to and its distance to the nearest edge; the tiles' weight measured, and a
// preview in colours at the scale of the closest zoom, to compare with the atlas.
//
// Run from the repository root, under Node 24:
//   packages/atlas/node_modules/.bin/tsx files/spikes/image-tiles/bakeWindow.ts 1400 4.0 9.0 45.3 49.0 16
// (the year, west, east, south, north in degrees, pixels per relief cell). Writes into files/spikes/image-tiles/out/.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { deflateSync } from 'node:zlib'

import { parseHeightmapMeta } from '../../../packages/core/src/data/heightmap'
import { rasteriseRegions } from '../../../packages/core/src/data/regionRaster'
import { distanceToOutside } from '../../../packages/core/src/geo/distanceTransform'
import { latitudeToVertical, longitudeToHorizontal } from '../../../packages/core/src/geo/mercator'

import { readYearOnDisk } from '../../../packages/atlas/bake/yearOnDisk'
import { ATLAS_BAKE_PATHS } from '../../../packages/atlas/bake/yearBake'
import { meshVertexGrid } from '../../../packages/atlas/src/scene/relief/reliefMesh'

const [yearArg, westArg, eastArg, southArg, northArg, perCellArg] = process.argv.slice(2)
const year = Number(yearArg)
const perCell = Number(perCellArg ?? 16)
/** The tile's side in relief cells, the closest tier's (`tiles.md` § 0). */
const TILE_CELLS = 32
/** The widest band, in km: the distance is clamped to it, one byte. */
const BAND_KM = 12

const out = resolve('files/spikes/image-tiles/out')
mkdirSync(out, { recursive: true })
// The atlas's dev server reads the trial's tiles here (‹ i ›, `scene/political/imageTiles/imageTileTrial.ts`), ignored by git.
const trial = resolve(ATLAS_BAKE_PATHS.publicDir, 'trial/image-tiles', String(year))
mkdirSync(trial, { recursive: true })
const yearsDir = resolve(ATLAS_BAKE_PATHS.publicDir, 'years')
const bbox = JSON.parse(readFileSync(resolve(yearsDir, 'index.json'), 'utf8')).bbox
const meta = parseHeightmapMeta(JSON.parse(readFileSync(ATLAS_BAKE_PATHS.heightmapMeta, 'utf8')), 'meta')
const { segX, segY } = meshVertexGrid(meta, ATLAS_BAKE_PATHS.segments)

// The window snapped to whole tiles of the closest tier.
const tileU = TILE_CELLS / segX
const tileV = TILE_CELLS / segY
const u0 = Math.floor(longitudeToHorizontal(Number(westArg), bbox) / tileU) * tileU
const u1 = Math.ceil(longitudeToHorizontal(Number(eastArg), bbox) / tileU) * tileU
const v0 = Math.floor(latitudeToVertical(Number(northArg), bbox) / tileV) * tileV
const v1 = Math.ceil(latitudeToVertical(Number(southArg), bbox) / tileV) * tileV
const tilePx = TILE_CELLS * perCell
const width = Math.round((u1 - u0) / tileU) * tilePx
const height = Math.round((v1 - v0) / tileV) * tilePx
// A pixel's side on the ground, at the window's middle latitude: a cell is the relief's.
const kmPerCell = (((bbox.east - bbox.west) / segX) * 111.32 * Math.cos(((Number(southArg) + Number(northArg)) / 2) * (Math.PI / 180)))
const kmPerPx = kmPerCell / perCell

const t = (): number => performance.now()
let s = t()
const { regions } = readYearOnDisk(yearsDir, year, bbox)
const readMs = t() - s

// The territories in the window's own coordinates: a pixel centre at (col + 0.5) / width.
s = t()
const local = regions.map((region) => ({
  ...region,
  rings: region.rings.map((ring) =>
    ring.map(({ u, v }) => ({ u: (u - u0) / (u1 - u0), v: (v - v0) / (v1 - v0) }))
  ),
}))
const raster = rasteriseRegions(local, width, height)
const cells = raster.cells
const rasterMs = t() - s

// The distance to the nearest edge: an edge pixel is one whose neighbour belongs elsewhere.
s = t()
const mask = new Uint8Array(width * height).fill(1)
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const i = y * width + x
    const here = cells[i]
    if ((x + 1 < width && cells[i + 1] !== here) || (y + 1 < height && cells[i + width] !== here)) {
      mask[i] = 0
      if (x + 1 < width) mask[i + 1] = 0
      if (y + 1 < height) mask[i + width] = 0
    }
  }
}
const distance = mask.includes(0) ? distanceToOutside(mask, width, height) : new Float32Array(width * height).fill(1e9)
const distanceMs = t() - s

/**
 * A PNG of 8-bit RGBA rows, each row filtered by « Up » (its difference with the row above), deflated.
 * @param rgba - the pixels
 * @param w - width
 * @param h - height
 * @returns the file
 */
function png(rgba: Uint8Array, w: number, h: number): Buffer {
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 2
    for (let i = 0; i < w * 4; i++) {
      const above = y > 0 ? (rgba[(y - 1) * w * 4 + i] ?? 0) : 0
      raw[y * (w * 4 + 1) + 1 + i] = ((rgba[y * w * 4 + i] ?? 0) - above) & 255
    }
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    return c >>> 0
  })
  const crc = (buf: Buffer): number => {
    let c = 0xffffffff
    for (const b of buf) c = (crcTable[(c ^ b) & 255] ?? 0) ^ (c >>> 8)
    return (c ^ 0xffffffff) >>> 0
  }
  const chunk = (type: string, data: Buffer): Buffer => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const sum = Buffer.alloc(4)
    sum.writeUInt32BE(crc(body))
    return Buffer.concat([len, body, sum])
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(w, 0)
  head.writeUInt32BE(h, 4)
  head[8] = 8
  head[9] = 6
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// The tiles as the build would write them: R, G the territory's index plus one (0 = no one), B the distance.
s = t()
const tilesX = width / tilePx
const tilesY = height / tilePx
const sizes: number[] = []
const files: (string | null)[] = []
for (let ty = 0; ty < tilesY; ty++) {
  for (let tx = 0; tx < tilesX; tx++) {
    const rgba = new Uint8Array(tilePx * tilePx * 4)
    for (let y = 0; y < tilePx; y++) {
      for (let x = 0; x < tilePx; x++) {
        const i = (ty * tilePx + y) * width + tx * tilePx + x
        const index = (cells[i] ?? -1) + 1
        const km = (distance[i] ?? 0) * kmPerPx
        const o = (y * tilePx + x) * 4
        rgba[o] = index & 255
        rgba[o + 1] = index >> 8
        rgba[o + 2] = Math.min(255, Math.round((km / BAND_KM) * 255))
        rgba[o + 3] = 255
      }
    }
    const file = png(rgba, tilePx, tilePx)
    sizes.push(file.length)
    const name = `tile-${String(tx)}-${String(ty)}.png`
    writeFileSync(resolve(trial, name), file)
    files.push(name)
  }
}
const tilesMs = t() - s
writeFileSync(
  resolve(trial, 'meta.json'),
  JSON.stringify({ year, u0, v0, tileU, tileV, tilesX, tilesY, tilePx, bandKm: BAND_KM, files })
)

// The preview: each territory a colour from its index, darker toward its edge over the band (the vassals' shade, 0.74),
// a thin dark line where the distance is under a pixel — what the shader would draw.
const preview = new Uint8Array(width * height * 4)
for (let i = 0; i < width * height; i++) {
  const index = cells[i] ?? -1
  const o = i * 4
  if (index < 0) {
    preview.set([236, 226, 200, 255], o)
    continue
  }
  const hue = ((index * 137.508) % 360) / 360
  const [r, g, b] = [0, 1 / 3, 2 / 3].map((shift) => 0.55 + 0.3 * Math.cos(2 * Math.PI * (hue + shift))) as [number, number, number]
  const km = (distance[i] ?? 0) * kmPerPx
  const shade = km < kmPerPx * 0.75 ? 0.45 : 0.74 + 0.26 * Math.min(1, km / BAND_KM)
  preview.set([r * shade * 255, g * shade * 255, b * shade * 255, 255], o)
}
writeFileSync(resolve(out, `preview-${String(year)}.png`), png(preview, width, height))

const total = sizes.reduce((n, x) => n + x, 0)
console.table({
  year,
  window: `${String(width)} × ${String(height)} px, ${String(tilesX)} × ${String(tilesY)} tiles of ${String(tilePx)} px`,
  'km a pixel': +kmPerPx.toFixed(3),
  'read ms': Math.round(readMs),
  'raster ms': Math.round(rasterMs),
  'distance ms': Math.round(distanceMs),
  'tiles ms': Math.round(tilesMs),
  'kB a tile, median': Math.round((sizes.sort((a, b) => a - b)[sizes.length >> 1] ?? 0) / 1024),
  'kB a tile, max': Math.round((sizes.at(-1) ?? 0) / 1024),
  'kB the window': Math.round(total / 1024),
})
