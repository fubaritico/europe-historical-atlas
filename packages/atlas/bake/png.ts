/**
 * A PNG of 8-bit RGBA pixels, written by the build for the image tiles (`files/plans/atlas/image-tiles.md`): lossless —
 * a pixel holds a territory's index and distances, which a lossy picture would turn into other territories. Each row filtered
 * by « Up » (its difference with the row above: a tile's rows repeat), deflated at the strongest level.
 */

import { deflateSync } from 'node:zlib'

/** CRC-32's table, the polynomial of PNG. */
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

/**
 * CRC-32 of bytes.
 * @param bytes - the bytes
 * @returns the checksum
 */
function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (const byte of bytes) c = (CRC_TABLE[(c ^ byte) & 255] ?? 0) ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/**
 * One chunk: its length, its type, its data, its checksum.
 * @param type - four letters
 * @param data - the data
 * @returns the chunk
 */
function chunk(type: string, data: Uint8Array): Buffer {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const sum = Buffer.alloc(4)
  sum.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, sum])
}

/**
 * Encode RGBA pixels as a PNG.
 * @param rgba - the pixels, row by row from the top
 * @param width - the width
 * @param height - the height
 * @returns the file
 * @throws when the pixels are not `width × height × 4` bytes
 */
export function encodePng(rgba: Uint8Array, width: number, height: number): Buffer {
  if (rgba.length !== width * height * 4)
    throw new Error(
      `[atlas] a PNG of ${String(width)} × ${String(height)} takes ${String(width * height * 4)} bytes, not ${String(rgba.length)}`
    )
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    const out = y * (stride + 1)
    raw[out] = 2
    for (let i = 0; i < stride; i++) {
      const above = y > 0 ? (rgba[(y - 1) * stride + i] ?? 0) : 0
      raw[out + 1 + i] = ((rgba[y * stride + i] ?? 0) - above) & 255
    }
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(width, 0)
  head.writeUInt32BE(height, 4)
  head[8] = 8
  head[9] = 6
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', new Uint8Array(0)),
  ])
}
