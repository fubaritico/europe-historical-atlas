/**
 * Make the loading screen's pictures (ATLAS-523): `pnpm interstitial:images`, run by hand after a picture is added to
 * the pool (`packages/atlas/interstitial/`), its output committed. Each picture in three widths, AVIF and WebP, light
 * enough for a first visit (the dev, 2026-12-03: « que ça charge vite »): AVIF at quality 50, WebP at 72, their
 * metadata dropped; and the manifest beside them. A file the plan no longer names is removed, one by one.
 */

import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import sharp from 'sharp'

import { planInterstitial } from './interstitialPlan'

import type { PoolImage } from './interstitialPlan'

/** The pool: the originals and `pool.json`. */
const POOL_DIR = fileURLToPath(new URL('../interstitial/', import.meta.url))

/** Where the made pictures and their manifest are served from, under the atlas's base. */
const OUT_DIR = fileURLToPath(new URL('../public/images/interstitial/', import.meta.url))

/** How hard each format compresses: the lightest that keeps a face and a map's lettering clean. */
const ENCODING = { avif: { quality: 50, effort: 6 }, webp: { quality: 72, effort: 6 } } as const

/**
 * Make every file of the plan, write the manifest, and remove what the plan no longer names.
 * @returns how many files were written
 */
async function makeInterstitial(): Promise<number> {
  const pool = (
    JSON.parse(readFileSync(join(POOL_DIR, 'pool.json'), 'utf8')) as { images: PoolImage[] }
  ).images
  const widths = new Map<string, number>()
  for (const picture of pool) {
    const { width } = await sharp(join(POOL_DIR, picture.file)).metadata()
    widths.set(picture.file, width)
  }
  // Every width was read above, before a file is written: a missing one is a defect of this script, said and stopped.
  const plan = planInterstitial(pool, (file) => {
    const width = widths.get(file)
    if (width === undefined) throw new Error(`[Atlas] the width of ${file} was not read`)
    return width
  })
  mkdirSync(OUT_DIR, { recursive: true })
  for (const made of plan.files) {
    const image = sharp(join(POOL_DIR, made.source)).resize({
      width: made.width,
      withoutEnlargement: true,
    })
    const encoded = made.format === 'avif' ? image.avif(ENCODING.avif) : image.webp(ENCODING.webp)
    await encoded.toFile(join(OUT_DIR, made.file))
  }
  writeFileSync(join(OUT_DIR, 'manifest.json'), `${JSON.stringify(plan.manifest, null, 2)}\n`)
  const kept = new Set([...plan.files.map((made) => made.file), 'manifest.json'])
  for (const stale of readdirSync(OUT_DIR).filter((file) => !kept.has(file)))
    rmSync(join(OUT_DIR, stale))
  return plan.files.length
}

/** Run as a script. */
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const written = await makeInterstitial()
  console.warn(`[Atlas] ${String(written)} pictures made for the loading screen in ${OUT_DIR}`)
}
