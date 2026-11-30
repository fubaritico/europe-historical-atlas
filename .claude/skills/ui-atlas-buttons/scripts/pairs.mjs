#!/usr/bin/env node
/**
 * Pairs each lot B planche of Claude Design (its HTML) with its PNG export, and — given a CSS class — lists only the
 * planches whose HTML uses it, with how many times.
 *
 * The names do not match (`CenturyB.dc.html` is « 6 · Le siècle, liste ouverte — v2 — lot B, contraste.png »): the
 * link is the planche's number, read from `canvas.json`'s title, else from the README's table for the ornament
 * planches. A planche with no PNG is said, never skipped.
 *
 * Usage: node pairs.mjs [class]      e.g.  node pairs.mjs btn   ·   node pairs.mjs vbtn   ·   node pairs.mjs capsule
 * Read-only. Paths are relative to the repository root, found from this file.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../../..')
const DESIGN = join(ROOT, 'files/resources/claude-design')
const HTML_DIR = join(DESIGN, 'atlas-html/planches-lot-b')
const PNG_DIRS = [
  join(DESIGN, 'atlas-png/Europe Historical Atlas — Interface-png LOT2'),
  join(DESIGN, 'atlas-png/Europe Historical Atlas — boites-png'),
]

if (!existsSync(HTML_DIR)) {
  console.error(`[ui-atlas-buttons] no planches at ${HTML_DIR} — files/resources/ is git-ignored, ask the dev for it`)
  process.exit(1)
}

/**
 * The ornament planches are not on `canvas.json`, so their titles carry no number: their numbers, from the table of
 * `atlas-html/README.md` (« Les ornements du lot B »). A matching of titles was tried and paired 50 with 49 on three
 * common words (« le cartouche des ») — a number or nothing.
 */
const ORNAMENT_NUMBERS = {
  'OrnamentsB.dc.html': '40',
  'OrnamentFramesB.dc.html': '41',
  'OrnamentVariationsB.dc.html': '42',
  'OrnamentWeightsB.dc.html': '43',
  'OrnamentButtonB.dc.html': '44',
  'OrnamentPiecesB.dc.html': '45',
  'OrnamentAstrideB.dc.html': '46',
  'OrnamentMoreB.dc.html': '47',
  'OrnamentLambdaB.dc.html': '49',
  'OrnamentPrintB.dc.html': '50',
}

const boards = JSON.parse(readFileSync(join(HTML_DIR, 'canvas.json'), 'utf8')).boards ?? {}
const pngs = PNG_DIRS.filter(existsSync).flatMap((dir) =>
  readdirSync(dir)
    .filter((f) => f.endsWith('.png'))
    .map((f) => ({ path: join(dir, f), num: f.split(' · ')[0] })),
)

const wanted = process.argv[2]
const classRe = wanted ? new RegExp(`class="([^"]*\\s)?${wanted.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s[^"]*)?"`, 'g') : null

const rows = []
for (const file of readdirSync(HTML_DIR).filter((f) => f.endsWith('B.dc.html')).sort()) {
  const html = readFileSync(join(HTML_DIR, file), 'utf8')
  const uses = classRe ? (html.match(classRe) ?? []).length : null
  if (classRe && uses === 0) continue
  const title = boards[file]?.title ?? html.match(/<title>([^<]*)/)?.[1] ?? file
  const num = /^\d+[a-z]?(?= · )/.exec(title)?.[0] ?? ORNAMENT_NUMBERS[file]
  const png = num ? pngs.find((p) => p.num === num) : undefined
  rows.push({ file, title: num && !title.startsWith(num) ? `${num} · ${title}` : title, uses, png })
}

for (const r of rows) {
  const count = r.uses === null ? '' : ` ×${r.uses}`
  console.warn(`${r.file}${count}  —  ${r.title}`)
  console.warn(`    ${r.png ? r.png.path.slice(ROOT.length + 1) : 'NO PNG — say it to the dev, read the HTML alone'}`)
}
if (rows.length === 0) console.warn(`no lot B planche uses the class « ${wanted} »`)
