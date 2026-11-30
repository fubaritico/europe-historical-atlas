// Cut the top middle piece out of the dev's template once he has joined it: measure his drawing, settle the cell
// (whole pixels, centred on the template's centre, wide enough for every rule end he drew), write the piece.
//
//   node cut-middle.mjs <his template.svg> <out top.svg> <frame edge y> [comment]
//
// His drawing is everything outside the layers « reperes » and « coins ». The rules he left plain run to the corners;
// the cell starts where the first of them stops — and holds the whole palmette, or whatever he drew.
import { readFileSync, writeFileSync } from 'node:fs'

const PLAYWRIGHT =
  '/Users/stephanecottereau/Desktop/WebstormProjects/fubaritico-ds/node_modules/.pnpm/playwright-core@1.63.0/node_modules/playwright-core/index.mjs'
const { chromium } = await import(PLAYWRIGHT)

const [, , input, output, edgeArg, comment = 'the middle of the top edge, cut from the dev’s drawing'] = process.argv
const edge = Number(edgeArg)
const text = readFileSync(input, 'utf8')

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage()
await page.goto('data:image/svg+xml;base64,' + Buffer.from(text).toString('base64'))
const found = await page.evaluate(() => {
  const svg = document.documentElement
  const [, , width] = svg.getAttribute('viewBox').split(/[\s,]+/).map(Number)
  const centre = width / 2
  const drawn = [...svg.children].filter(
    (el) => !['reperes', 'coins', 'defs'].includes(el.id) && el.tagName !== 'defs' && el.tagName !== 'style'
  )
  // The cell starts where the first rule leaves its straight run: the rule end farthest from the centre, on each side —
  // and holds whatever straddles the centre (the palmette), whole.
  let left = centre
  let right = centre
  let top = Infinity
  let bottom = -Infinity
  for (const el of drawn) {
    const b = el.getBBox()
    top = Math.min(top, b.y)
    bottom = Math.max(bottom, b.y + b.height)
    if (b.x + b.width < centre) left = Math.min(left, b.x + b.width)
    else if (b.x > centre) right = Math.max(right, b.x)
    else { left = Math.min(left, b.x); right = Math.max(right, b.x + b.width) }
  }
  const body = drawn.map((el) => el.outerHTML).join('\n')
  return { width, centre, left, right, top, bottom, body }
})
await browser.close()

// The cell: from the farthest rule end, whole pixels, symmetric about the centre.
const half = Math.ceil(Math.max(found.centre - Math.floor(found.left), Math.ceil(found.right) - found.centre))
const x0 = found.centre - half
const y0 = Math.floor(found.top)
const h = Math.ceil(found.bottom) - y0
const body = found.body.replace(/\sclass="st\d+"/g, '').replace(/\sxmlns="[^"]*"/g, '')
writeFileSync(
  output,
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${2 * half} ${h}" width="${2 * half}" height="${h}" fill="#000">
  <!-- ${comment}: the cell from x ${x0} to ${x0 + 2 * half} of his template, the frame's outer edge at y ${edge}, ${edge - y0} px under
       this piece's top. A mask: its shape matters, not its colour. -->
  ${body}
</svg>
`
)
console.warn(JSON.stringify({ cell: [x0, x0 + 2 * half], width: 2 * half, height: h, rise: edge - y0, drawn: found }, (k, v) => (k === 'body' ? undefined : v)))
