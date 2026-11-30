// Trace a corner pixel for pixel from its rendering at the size it is shown, as 1 px rectangles, and prove the trace
// renders the same. A geometric corner (rules, squares) is traced this way; an ornament is the dev's to draw.
//
//   node trace-corner.mjs <corner.svg> <size_px> <out.svg> [comment]
//
// Needs playwright-core: the one under fubaritico-ds (path below) — change PLAYWRIGHT if it moved.
import { readFileSync, writeFileSync } from 'node:fs'

const PLAYWRIGHT =
  '/Users/stephanecottereau/Desktop/WebstormProjects/fubaritico-ds/node_modules/.pnpm/playwright-core@1.63.0/node_modules/playwright-core/index.mjs'
const { chromium } = await import(PLAYWRIGHT)

const [, , input, sizeArg, output, comment = 'traced pixel for pixel from its rendering'] = process.argv
const size = Number(sizeArg)

/** The rendering of an SVG at `size` px, as rows of '#' (ink) and '.' — '+' for a pixel half inked. */
async function pixels(page, svgText) {
  const url = 'data:image/svg+xml;base64,' + Buffer.from(svgText).toString('base64')
  return page.evaluate(
    async ({ url, size }) => {
      const img = new Image()
      img.src = url
      await img.decode()
      const c = document.createElement('canvas')
      c.width = size
      c.height = size
      const g = c.getContext('2d')
      g.drawImage(img, 0, 0, size, size)
      const d = g.getImageData(0, 0, size, size).data
      const rows = []
      for (let y = 0; y < size; y++) {
        let r = ''
        for (let x = 0; x < size; x++) {
          const a = d[(y * size + x) * 4 + 3]
          r += a > 170 ? '#' : a > 70 ? '+' : '.'
        }
        rows.push(r)
      }
      return rows
    },
    { url, size }
  )
}

/** The ink of rows as rectangles: runs per row, merged down where the same run repeats. */
function rectangles(rows) {
  const runs = new Map()
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      if (row[x] !== '#') { x++; continue }
      const x0 = x
      while (x < row.length && row[x] === '#') x++
      const key = `${x0}:${x}`
      runs.set(key, [...(runs.get(key) ?? []), y])
    }
  })
  const rects = []
  for (const [key, ys] of runs) {
    const [x0, x1] = key.split(':').map(Number)
    let start = ys[0]
    let prev = start
    for (const y of [...ys.slice(1), null]) {
      if (y !== null && y === prev + 1) { prev = y; continue }
      rects.push({ x: x0, y: start, w: x1 - x0, h: prev - start + 1 })
      if (y !== null) start = prev = y
    }
  }
  return rects.sort((a, b) => a.y - b.y || a.x - b.x)
}

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage()
// Claude Design shows its corners with shape-rendering="crispEdges": render them as it does.
const source = await pixels(page, readFileSync(input, 'utf8').replace('<svg ', '<svg shape-rendering="crispEdges" '))
const halves = source.join('').split('').filter((p) => p === '+').length
const rects = rectangles(source)
const svg = `<!-- ${comment}. A mask: its shape matters, not its colour. The other three corners are this one mirrored. -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" fill="#000" shape-rendering="crispEdges">
${rects.map((r) => `  <rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" />`).join('\n')}
</svg>
`
writeFileSync(output, svg)
const traced = await pixels(page, svg)
await browser.close()
const same = traced.every((row, y) => row === source[y].replaceAll('+', '.'))
console.warn(source.join('\n'))
console.warn(`${rects.length} rectangles — ${same ? 'identical to the pixel' : 'DIFFERENT, look again'}` +
  (halves > 0 ? ` — ${halves} half-inked pixel(s) dropped: check the piece is drawn on whole pixels` : ''))
process.exitCode = same ? 0 : 1
