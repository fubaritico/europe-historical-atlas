/**
 * **A year's computations made once, ahead of its opening, on the developer's machine** (ATLAS-598, the dev,
 * 2026-11-29: *"the textures should simply exist before the map is loaded"*; *"we can add « Générer la texture » to
 * the menus"*): the names placed, the overlaps computed, the year settled with its tribes measured (ATLAS-638) and the
 * countries painted as image tiles (ATLAS-635) — the files the
 * site's build writes for every year (`mapFolders.ts`, a map at a time, kept by fingerprint), written here for one year into a
 * folder the dev server serves (`bakedYearsServe`), so the atlas opens the year without computing them again.
 *
 * Measured on 1200, 2026-11-29, under Node, before this bake: some 13 s of overlaps at each opening of the map, and
 * its names after them (and 13 s of the vassals' bands, gone since with the image tiles); 1100, 2 s and 1 s.
 *
 * **Never in the repository**: the folder is ignored by git, as the build's own files are never committed. Run by
 * `pnpm --filter @europe-historical-atlas/atlas bake:year <year>…`, with no year for every year of the manifest.
 */

import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { parseHeightmapMeta } from '@europe-historical-atlas/core/data/heightmap'
import { parseYearManifest } from '@europe-historical-atlas/core/data/yearManifest'
import { LOCALES } from '@europe-historical-atlas/core/i18n/locale'
import { bakedNamesPath } from '@europe-historical-atlas/core/pipeline/bakedNames'
import { bakedOverlapsPath } from '@europe-historical-atlas/core/pipeline/bakedOverlaps'
import {
  PART_SUFFIX,
  bakeDoneLine,
  bakeStepLine,
} from '@europe-historical-atlas/core/pipeline/bakeProgress'
import { readyYearPath } from '@europe-historical-atlas/core/pipeline/readyYear'

import { meshVertexGrid, reliefSegments } from '../src/scene/relief/reliefMesh'
import { DEFAULT_NAME_PARAMS } from '../src/tunables/params'

import { bakeYearNames, territoriesOfContent } from './bakeYearNames'
import { bakeYearOverlaps } from './bakeYearOverlaps'
import { faceMeasure } from './faceMetrics'
import { bakeYearImageTiles } from './imageTilesBake'
import { bakeReadyYear } from './readyBake'
import { YEARS_FOLDER, readJson, readYearOnDisk } from './yearOnDisk'

import type { Locale } from '@europe-historical-atlas/core/i18n/locale'
import type { BakedNames } from '@europe-historical-atlas/core/pipeline/bakedNames'
import type { YearBakeStep } from '@europe-historical-atlas/core/pipeline/bakeProgress'

export { YEARS_FOLDER } from './yearOnDisk'

/** Where the atlas's files stand on disk — what a year is baked from. */
export interface YearBakePaths {
  /** The atlas's public folder, which holds `years/`. */
  readonly publicDir: string
  /** The names' face, a `.woff2`. */
  readonly face: string
  /** The relief's sidecar, whose frame the names and the map are placed in. */
  readonly heightmapMeta: string
  /** The relief's subdivision the page cuts on — its default. */
  readonly segments: number
}

/** Who is told of each step as it runs — the script's console, a test's spy. */
export interface YearBakeSteps {
  /** Told a step as it starts — what the Cartographer's window shows (CARTO-648). */
  readonly started: (step: YearBakeStep) => void
  /** Told a step once it is done, with the time it took in ms. */
  readonly done: (step: YearBakeStep, ms: number) => void
}

/** Nobody told. */
const SILENT_STEPS: YearBakeSteps = { started: () => undefined, done: () => undefined }

/** A year's baked files, ready to be written. */
export interface YearBake {
  /** The year. */
  readonly year: number
  /** Each file's path under a folder of years' parent, and its bytes. */
  readonly files: readonly { readonly path: string; readonly bytes: Uint8Array }[]
}

/** The atlas's relief's description, whose width sets the mesh's segments and the tiles' grid. */
const HEIGHTMAP_META = fileURLToPath(
  new URL('../public/heightmaps/europe-dem-z6-1920.json', import.meta.url)
)

/** The atlas's own paths, from this file's place in the package. */
export const ATLAS_BAKE_PATHS: YearBakePaths = {
  publicDir: fileURLToPath(new URL('../public', import.meta.url)),
  face: fileURLToPath(
    new URL('../src/scene/political/names/face/fondamento.woff2', import.meta.url)
  ),
  heightmapMeta: HEIGHTMAP_META,
  // The page's own count, from the same relief's width (`terrain.loadTerrain`).
  segments: reliefSegments(
    parseHeightmapMeta(JSON.parse(readFileSync(HEIGHTMAP_META, 'utf8')) as unknown, HEIGHTMAP_META)
  ),
}

/** Where the baked files are written and served from: beside `public/`, ignored by git. */
export const BAKED_DIR = fileURLToPath(new URL('../.baked', import.meta.url))

/**
 * The years the manifest lists.
 * @param paths - where the atlas's files stand
 * @returns the years, as the manifest orders them
 * @throws when the manifest is missing or is not one
 */
export function manifestYears(paths: YearBakePaths): number[] {
  const where = resolve(paths.publicDir, YEARS_FOLDER, 'index.json')
  return [...parseYearManifest(readJson(where), where).years]
}

/**
 * Run a step, saying when it starts and what it took.
 * @param step - the step
 * @param compute - its work
 * @param steps - who is told
 * @returns what the step computed
 */
function timedStep<T>(step: YearBakeStep, compute: () => T, steps: YearBakeSteps): T {
  steps.started(step)
  const started = performance.now()
  const out = compute()
  steps.done(step, performance.now() - started)
  return out
}

/**
 * A year's names, placed once per language of the page (ATLAS-448), from the contribution's territories.
 * @param paths - where the atlas's files stand
 * @param year - the year
 * @param read - the manifest and the relief's frame, already read
 * @param read.manifestJson - `years/index.json`, parsed
 * @param read.metaJson - the relief's `.json`, parsed
 * @returns the names of each language
 */
function bakeNamesEveryLanguage(
  paths: YearBakePaths,
  year: number,
  read: { readonly manifestJson: unknown; readonly metaJson: unknown }
): { readonly locale: Locale; readonly baked: BakedNames }[] {
  const folder = resolve(paths.publicDir, YEARS_FOLDER, String(year))
  const territories = territoriesOfContent(
    readJson(resolve(paths.publicDir, 'content', 'atlas.json'))
  )
  const measure = faceMeasure(readFileSync(paths.face))
  const files = {
    registry: readJson(resolve(folder, 'registry.json')),
    territories: readJson(resolve(folder, 'territories.json')),
    borders: readJson(resolve(folder, 'borders.json')),
  }
  return LOCALES.map((locale) => ({
    locale,
    baked: bakeYearNames({
      year,
      files,
      manifest: read.manifestJson,
      heightmapMeta: read.metaJson,
      measure,
      params: { ...DEFAULT_NAME_PARAMS },
      territories,
      locale,
    }),
  }))
}

/** What a year's bake reads once and hands to its two halves. */
interface YearBakeInputs {
  /** The manifest, parsed and as read. */
  readonly manifestJson: unknown
  /** The relief's sidecar, as read. */
  readonly metaJson: unknown
  /** The step timer. */
  readonly timed: <T>(step: YearBakeStep, compute: () => T) => T
}

/**
 * What both halves of a year's bake read.
 * @param paths - where the atlas's files stand
 * @param steps - told each step
 * @returns the inputs
 */
function bakeInputs(paths: YearBakePaths, steps: YearBakeSteps): YearBakeInputs {
  return {
    manifestJson: readJson(resolve(paths.publicDir, YEARS_FOLDER, 'index.json')),
    metaJson: readJson(paths.heightmapMeta),
    timed: (step, compute) => timedStep(step, compute, steps),
  }
}

/**
 * A year's names, one file a language of the page (ATLAS-448) — the half of its bake that the content's export changes:
 * a country is written by its territory's name.
 * @param paths - where the atlas's files stand
 * @param year - the year
 * @param steps - told each step as it starts, and once it is done with the time it took
 * @returns the files, their paths relative to the folder that holds `years/`
 * @throws when a file of the year or the content is missing or does not read
 */
export function bakeYearNameFiles(
  paths: YearBakePaths,
  year: number,
  steps: YearBakeSteps = SILENT_STEPS
): YearBake {
  const { manifestJson, metaJson, timed } = bakeInputs(paths, steps)
  const text = new TextEncoder()
  const names = timed('names', () =>
    bakeNamesEveryLanguage(paths, year, { manifestJson, metaJson })
  )
  return {
    year,
    files: names.map(({ locale, baked }) => ({
      path: bakedNamesPath(YEARS_FOLDER, year, locale),
      bytes: text.encode(JSON.stringify(baked)),
    })),
  }
}

/**
 * A year's map — its overlaps, the year settled with its tribes, its image tiles: the half of its bake that only the
 * map's own files change.
 * @param paths - where the atlas's files stand
 * @param year - the year
 * @param steps - told each step as it starts, and once it is done with the time it took
 * @returns the files, their paths relative to the folder that holds `years/`
 * @throws when a file of the year is missing or does not read — nothing is half computed
 */
export function bakeYearMap(
  paths: YearBakePaths,
  year: number,
  steps: YearBakeSteps = SILENT_STEPS
): YearBake {
  const { manifestJson, metaJson, timed } = bakeInputs(paths, steps)
  const years = resolve(paths.publicDir, YEARS_FOLDER)
  const manifest = parseYearManifest(manifestJson, '/years/index.json')
  const overlaps = timed('overlaps', () =>
    bakeYearOverlaps(readYearOnDisk(years, year, manifest.bbox).authored.year)
  )
  const { segX, segY } = meshVertexGrid(
    parseHeightmapMeta(metaJson, paths.heightmapMeta),
    paths.segments
  )
  const frame = { bbox: manifest.bbox, grid: { segX, segY } }
  // The year settled and its tribes measured, the overlaps computed above handed on, so they are not computed twice.
  const ready = {
    path: readyYearPath(YEARS_FOLDER, year),
    bytes: timed('ready', () => bakeReadyYear(paths.publicDir, year, frame, overlaps)),
  }
  // The countries in pictures, a pyramid of tiles (`files/plans/atlas/image-tiles.md`), the overlaps handed on.
  const images = timed('images', () => bakeYearImageTiles(paths.publicDir, year, frame, overlaps))
  return {
    year,
    files: [
      {
        path: bakedOverlapsPath(YEARS_FOLDER, year),
        bytes: new TextEncoder().encode(JSON.stringify(overlaps)),
      },
      ready,
      ...images,
    ],
  }
}

/**
 * Compute a year's baked files, as the site's build does: its names, then its map.
 * @param paths - where the atlas's files stand
 * @param year - the year
 * @param steps - told each step as it starts, and once it is done with the time it took
 * @returns the files, their paths relative to the folder that holds `years/`
 * @throws when a file of the year is missing or does not read — nothing is half computed
 */
export function bakeYear(
  paths: YearBakePaths,
  year: number,
  steps: YearBakeSteps = SILENT_STEPS
): YearBake {
  return {
    year,
    files: [
      ...bakeYearNameFiles(paths, year, steps).files,
      ...bakeYearMap(paths, year, steps).files,
    ],
  }
}

/**
 * Write a year's baked files under a folder — each under a temporary name, renamed once whole (CARTO-648): a generation
 * stopped while it writes leaves no half file under a name the atlas reads, only a `.part` the Cartographer's dev
 * server removes, and the files of the generation before stay as they were.
 * @param outDir - the folder that will hold `years/<year>/…`
 * @param bake - the year's files
 * @returns where each file was written
 */
export function writeYearBake(outDir: string, bake: YearBake): string[] {
  return bake.files.map(({ path, bytes }) => {
    const where = resolve(outDir, path)
    mkdirSync(dirname(where), { recursive: true })
    writeFileSync(`${where}${PART_SUFFIX}`, bytes)
    renameSync(`${where}${PART_SUFFIX}`, where)
    return where
  })
}

/**
 * The years a command line asks for.
 * @param args - the arguments after the script's name
 * @param all - every year of the manifest, baked when none is named
 * @returns the years, in the order given
 * @throws when an argument is not a year of the manifest — said with the years it holds
 */
export function yearsAsked(args: readonly string[], all: readonly number[]): number[] {
  if (args.length === 0) return [...all]
  return args.map((arg) => {
    const year = Number(arg)
    if (!Number.isInteger(year) || !all.includes(year))
      throw new Error(`bake:year — "${arg}" is not a year of the manifest (${all.join(', ')})`)
    return year
  })
}

/** Run as a script: bake the years named, or every year, and say what each step took. */
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const year of yearsAsked(process.argv.slice(2), manifestYears(ATLAS_BAKE_PATHS))) {
    const started = performance.now()
    // The start of each step is read by the Cartographer's dev server, line by line (`core/pipeline/bakeProgress`).
    const bake = bakeYear(ATLAS_BAKE_PATHS, year, {
      started: (step) => {
        console.warn(bakeStepLine(year, step))
      },
      done: (step, ms) => {
        console.warn(bakeDoneLine(year, step, ms))
      },
    })
    writeYearBake(BAKED_DIR, bake)
    console.warn(
      `[bake] ${String(year)}: written under ${BAKED_DIR} in ${((performance.now() - started) / 1000).toFixed(1)} s`
    )
  }
}
