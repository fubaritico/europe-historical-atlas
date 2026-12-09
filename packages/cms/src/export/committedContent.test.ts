import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import {
  CONTENT_FORMAT_VERSION,
  contentFileSchema,
} from '@europe-historical-atlas/core/data/contentFormat'
import {
  joinSpans,
  joinYear,
  sheetsOfYear,
  splitContent,
} from '@europe-historical-atlas/core/data/yearContent'
import { dateCoversYear } from '@europe-historical-atlas/core/time/dateOverlap'

import { contentFiles, contentText } from './contentFiles'

/** The folder the export's files are committed in — where `run.ts` writes them. */
const COMMITTED = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../atlas/public/content'
)

/**
 * Read a committed content file.
 * @param name - `atlas.json` or `cartographer.json`
 * @returns its parsed JSON
 */
function committed(name: string): unknown {
  return JSON.parse(readFileSync(path.join(COMMITTED, name), 'utf8'))
}

// The dev, 2026-11-14: a change of the content format is never committed without the export that follows it — the
// atlas and the Cartographer refuse a whole file of another version, its events and its cities alike. When this
// fails: run `pnpm export:content`, and commit the files with the code.
describe.each(['atlas.json', 'cartographer.json'])('the committed %s', (name) => {
  const content = committed(name)

  it('is of the version the code reads', () => {
    expect((content as { version?: unknown }).version).toBe(CONTENT_FORMAT_VERSION)
  })

  it('is read whole by the content schema', () => {
    const answer = contentFileSchema.safeParse(content)
    expect(answer.success ? 'read' : answer.error.issues.slice(0, 3)).toBe('read')
  })
})

// CMS-223: the two files are one export — the atlas's is the Cartographer's without the cities the atlas does not
// show. Committed apart, the map and the Cartographer would disagree on a city.
// Two whole reads of the export, which grows with every zone of the historian's (6 s alone on 2026-12-03, past the
// default 5 s once the commit hook runs the eight packages side by side — REPO-260): its own time, not a red gate on
// correct data.
describe('the two committed files', { timeout: 30_000 }, () => {
  it('are of one export: the atlas’s file is what the split makes of the Cartographer’s', () => {
    const whole = contentFileSchema.parse(committed('cartographer.json'))
    const atlas = contentFileSchema.parse(committed('atlas.json'))
    expect(atlas).toEqual(contentFiles(whole).atlas)
  })

  it('leave in the atlas’s file only cities ticked « show in the atlas »', () => {
    const atlas = contentFileSchema.parse(committed('atlas.json'))
    expect(atlas.cities.every(({ showInAtlas }) => showInAtlas)).toBe(true)
  })
})

// CMS-676: the same export cut a file a year. Proved on the committed single file, cut here in memory, while it is
// still written: nothing a reader of a year had is lost, and no file comes near what GitHub refuses (100 MB). **Not yet
// a guard of the committed cut files**: once they are committed, this reads them from the disk instead (review
// ARCH-001 · QUAL-002 of 2026-12-09).
describe('the committed export, cut a file a year', { timeout: 120_000 }, () => {
  const whole = contentFileSchema.parse(committed('cartographer.json'))
  const split = splitContent(whole)

  it('gives back each year’s sheets as the single file holds them', () => {
    const spans = joinSpans(JSON.parse(contentText(split.spans)), split.sources, 'spans.json')
    for (const year of split.years) {
      const read = joinYear(JSON.parse(contentText(year)), split.sources, String(year.year))
      expect(sheetsOfYear(read, spans, year.year)).toEqual(
        whole.cities.filter(({ date }) => dateCoversYear(date, year.year))
      )
    }
  })

  it('leaves no sheet out of the years’ files', () => {
    const files = [...split.years, split.spans]
    const filed = new Set(files.flatMap(({ cities }) => cities.map(({ id }) => id)))
    expect(filed.size).toBe(whole.cities.length)
  })

  it('writes no file over 25 MB', () => {
    const megabytes = [split.register, split.sources, split.spans, ...split.years].map(
      (file) => Buffer.byteLength(contentText(file)) / 1e6
    )
    expect(Math.max(...megabytes)).toBeLessThan(25)
  })
})
