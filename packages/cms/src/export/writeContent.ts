import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { splitContent } from '@europe-historical-atlas/core/data/yearContent'

import { contentFiles, contentText } from './contentFiles'

import type { ContentFile } from '@europe-historical-atlas/core/data/contentFormat'

/** Where the export is written: the atlas's `public/content/`, which the Cartographer serves too. */
export const CONTENT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../atlas/public/content'
)

/**
 * The files of an export: the atlas's, then the whole cut a file a year (CMS-676) — the register, the sources written
 * once, the sheets over several years, the « sous l'autorité de » elements with their sources and one file a year.
 */
export type ContentFileName =
  | 'atlas.json'
  | 'register.json'
  | 'sources.json'
  | 'spans.json'
  | 'elements.json'
  | `years/${string}.json`

/** How an export's file is written — the disk in the script and the CMS, a stand-in in a test. */
export type ContentWriter = (name: ContentFileName, text: string) => Promise<void>

/** What an export wrote, counted — what the script prints and the CMS's button says. */
export interface ExportSummary {
  /** The events, in both files. */
  readonly events: number
  /** The city sheets the atlas shows, in `atlas.json`. */
  readonly atlasCities: number
  /** Every city sheet, in the years' files and `spans.json`. */
  readonly cities: number
  /** The territories of the register, in `register.json`. */
  readonly territories: number
}

/**
 * The writer that puts the files in a folder of the disk, each file's own folder made first. Each file is written beside its place under a
 * hidden name, then renamed over the old one — one step on the same disk — so a reader opening it meanwhile (the
 * Cartographer, the atlas's server) reads the old file or the new, never half of one (review SEC-003 of CMS-499). A
 * failed write removes its hidden file and lets the failure through.
 * @param dir - the folder
 * @returns the writer
 */
export function folderWriter(dir: string): ContentWriter {
  return async (name, text) => {
    const target = path.join(dir, name)
    // A name that would leave the folder is a defect of the caller, refused before anything is written.
    if (!path.resolve(target).startsWith(path.resolve(dir) + path.sep))
      throw new Error(`[CMS] the export refuses to write "${name}": it is outside its folder`)
    await mkdir(path.dirname(target), { recursive: true })
    const pending = path.join(path.dirname(target), `.${path.basename(target)}.writing`)
    try {
      await writeFile(pending, text)
      await rename(pending, target)
    } catch (error: unknown) {
      await rm(pending, { force: true })
      throw error
    }
  }
}

/**
 * Write an export read out of the base as its files (CMS-223, ATLAS-295, CMS-499, CMS-676): `atlas.json`, what the
 * atlas shows, then everything cut a file a year (`splitContent`): `register.json`, `sources.json`, `spans.json`,
 * `elements.json` and `years/<year>.json`. The single file of everything, `cartographer.json`, is no longer written: it weighed 59.6 MB for
 * four maps, where GitHub refuses a file past 100 MB. Every text is made before any is written, so what can fail
 * between two writes is the disk alone: should one fail, the files are of two exports — said by the test of the
 * committed files (`committedContent.test.ts`), and mended by running the export again. **A year that no longer has a
 * sheet keeps its old file on the disk**: the register no longer lists it, so nothing reads it — said by that same
 * test, and removed by hand.
 * @param content - the content read out of the base (`readContent`), which refuses a wrong record before this
 * @param write - how each file is written
 * @returns what was written, counted
 */
export async function writeContent(
  content: ContentFile,
  write: ContentWriter
): Promise<ExportSummary> {
  const files = contentFiles(content)
  const split = splitContent(content)
  const texts: [ContentFileName, string][] = [
    ['atlas.json', contentText(files.atlas)],
    ['register.json', contentText(split.register)],
    ['sources.json', contentText(split.sources)],
    ['spans.json', contentText(split.spans)],
    ['elements.json', contentText(split.elements)],
    ...split.years.map((year): [ContentFileName, string] => [
      `years/${String(year.year)}.json`,
      contentText(year),
    ]),
  ]
  for (const [name, text] of texts) await write(name, text)
  return {
    events: content.events.length,
    atlasCities: files.atlas.cities.length,
    cities: content.cities.length,
    territories: split.register.territories.length,
  }
}
