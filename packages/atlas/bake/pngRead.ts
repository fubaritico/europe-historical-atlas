/**
 * A PNG's bytes read exactly as they are written (`bake/png.ts`) — 8-bit RGBA, not interlaced: the build's own reader,
 * which proves what it writes (`png.test.ts`, `mapKeys.test.ts`). The page no longer reads tiles this way: the browser
 * decodes them (`app/tileUpload`), their alpha full so that nothing is multiplied (the dev, 2026-12-14 — Safari, measured,
 * multiplies the colour by the alpha, and a canvas keeps its pixels so). The rows are inflated by the platform's own
 * `DecompressionStream`, then unfiltered here.
 */

/** The PNG signature's eight bytes. */
const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10] as const

/** A PNG's size and its compressed rows. */
interface PngParts {
  /** Its width in pixels. */
  readonly width: number
  /** Its height in pixels. */
  readonly height: number
  /** Its `IDAT` chunks, joined: the zlib stream of its filtered rows. */
  readonly data: Uint8Array
}

/**
 * Split a PNG into its size and its compressed rows.
 * @param bytes - the file
 * @param where - named in a refusal
 * @returns the parts
 * @throws when it is not a PNG of 8-bit RGBA rows, not interlaced
 */
export function pngParts(bytes: Uint8Array, where: string): PngParts {
  if (SIGNATURE.some((byte, i) => bytes[i] !== byte)) throw new Error(`${where}: not a PNG`)
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let at = 8
  let width = 0
  let height = 0
  const chunks: Uint8Array[] = []
  while (at + 8 <= bytes.length) {
    const length = view.getUint32(at)
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8))
    const body = bytes.subarray(at + 8, at + 8 + length)
    if (type === 'IHDR') {
      width = view.getUint32(at + 8)
      height = view.getUint32(at + 12)
      if (body[8] !== 8 || body[9] !== 6 || body[12] !== 0)
        throw new Error(`${where}: not 8-bit RGBA, not interlaced`)
    }
    if (type === 'IDAT') chunks.push(body)
    if (type === 'IEND') break
    at += 12 + length
  }
  const data = new Uint8Array(chunks.reduce((n, chunk) => n + chunk.length, 0))
  let offset = 0
  for (const chunk of chunks) {
    data.set(chunk, offset)
    offset += chunk.length
  }
  return { width, height, data }
}

/**
 * The Paeth predictor of PNG's filter 4.
 * @param a - the byte to the left
 * @param b - the byte above
 * @param c - the byte above to the left
 * @returns the nearest of the three to `a + b - c`
 */
function paeth(a: number, b: number, c: number): number {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  if (pa <= pb && pa <= pc) return a
  return pb <= pc ? b : c
}

/**
 * Undo PNG's five row filters, four bytes a pixel.
 * @param raw - the inflated rows, each led by its filter's byte
 * @param width - the width
 * @param height - the height
 * @param where - named in a refusal
 * @returns the pixels, RGBA row by row
 * @throws when the rows are not `height × (1 + width × 4)` bytes, or a row names no filter
 */
export function unfilterRgba(
  raw: Uint8Array,
  width: number,
  height: number,
  where: string
): Uint8Array {
  const stride = width * 4
  if (raw.length !== height * (stride + 1))
    throw new Error(
      `${where}: ${String(raw.length)} bytes of rows, not ${String(height * (stride + 1))}`
    )
  const out = new Uint8Array(stride * height)
  for (let y = 0; y < height; y++) unfilterRow(raw, out, { y, stride, where })
  return out
}

/**
 * Undo one row's filter, in place in the pixels.
 * @param raw - the inflated rows
 * @param out - the pixels, the rows above already undone
 * @param row - which row, its length in bytes, and what to name in a refusal
 * @param row.y - the row
 * @param row.stride - its bytes, four a pixel
 * @param row.where - named in a refusal
 */
function unfilterRow(
  raw: Uint8Array,
  out: Uint8Array,
  row: { y: number; stride: number; where: string }
): void {
  const { y, stride, where } = row
  const filter = raw[y * (stride + 1)]
  const start = y * stride
  for (let i = 0; i < stride; i++) {
    const x = raw[y * (stride + 1) + 1 + i] ?? 0
    const a = i >= 4 ? (out[start + i - 4] ?? 0) : 0
    const b = y > 0 ? (out[start - stride + i] ?? 0) : 0
    const c = i >= 4 && y > 0 ? (out[start - stride + i - 4] ?? 0) : 0
    out[start + i] = (x + predictor(filter, a, b, c, where)) & 255
  }
}

/**
 * What a filter adds back to a byte.
 * @param filter - the row's filter, 0 to 4
 * @param a - the byte to the left
 * @param b - the byte above
 * @param c - the byte above to the left
 * @param where - named in a refusal
 * @returns the prediction
 * @throws when the filter is none of the five
 */
function predictor(
  filter: number | undefined,
  a: number,
  b: number,
  c: number,
  where: string
): number {
  switch (filter) {
    case 0:
      return 0
    case 1:
      return a
    case 2:
      return b
    case 3:
      return (a + b) >> 1
    case 4:
      return paeth(a, b, c)
    default:
      throw new Error(`${where}: a row names filter ${String(filter)}`)
  }
}

/**
 * Inflate a zlib stream with the browser's own decompression.
 * @param data - the stream
 * @returns the bytes
 */
async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([new Uint8Array(data)])
    .stream()
    .pipeThrough(new DecompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/**
 * Read a PNG's pixels exactly as written.
 * @param bytes - the file
 * @param where - named in a refusal
 * @returns its size and its RGBA pixels
 * @throws when it is not a PNG this reads, or its rows do not inflate to its size
 */
export async function pngRgba(
  bytes: Uint8Array,
  where: string
): Promise<{ width: number; height: number; pixels: Uint8Array }> {
  const { width, height, data } = pngParts(bytes, where)
  return { width, height, pixels: unfilterRgba(await inflate(data), width, height, where) }
}
