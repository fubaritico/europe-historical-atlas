import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { beforeAll, describe, expect, it } from 'vitest'

import {
  CONTENT_FORMAT_VERSION,
  contentFileSchema,
} from '@europe-historical-atlas/core/data/contentFormat'
import {
  joinSpans,
  joinYear,
  parseContentSources,
  sheetsOfYear,
  splitContent,
} from '@europe-historical-atlas/core/data/yearContent'
import { dateCoversYear } from '@europe-historical-atlas/core/time/dateOverlap'

import { contentFiles, contentText } from './contentFiles'

import type { ContentFile } from '@europe-historical-atlas/core/data/contentFormat'
import type { SplitContent } from '@europe-historical-atlas/core/data/yearContent'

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

// CMS-676: the same export cut a file a year, read from the disk as committed. While the single file is still written,
// the cut files are what the cut makes of it — committed apart, a year's reader and the single file's would disagree on
// a city; a year's file the register does not list, left behind by an older export, is said too.
describe('the committed files of the export cut a file a year', { timeout: 120_000 }, () => {
  // Read and cut once, inside the block's own time: at collection, a failure would name no test and take the whole
  // file down (review QUAL-002 of 2026-12-09).
  let whole: ContentFile
  let split: SplitContent
  beforeAll(() => {
    whole = contentFileSchema.parse(committed('cartographer.json'))
    split = splitContent(whole)
  }, 120_000)

  it('are what the cut makes of the single file', () => {
    expect(committed('register.json')).toEqual(split.register)
    expect(committed('sources.json')).toEqual(split.sources)
    expect(committed('spans.json')).toEqual(split.spans)
    for (const year of split.years)
      expect(committed(`years/${String(year.year)}.json`)).toEqual(JSON.parse(contentText(year)))
  })

  it('hold a file for each year of the register, and no other', () => {
    const files = readdirSync(path.join(COMMITTED, 'years')).sort()
    expect(files).toEqual(split.register.years.map((year) => `${String(year)}.json`).sort())
  })

  it('give back each year’s sheets as the single file holds them', () => {
    const sources = parseContentSources(committed('sources.json'), 'sources.json')
    const spans = joinSpans(committed('spans.json'), sources, 'spans.json')
    for (const year of split.register.years) {
      const read = joinYear(committed(`years/${String(year)}.json`), sources, String(year))
      expect(sheetsOfYear(read, spans, year)).toEqual(
        whole.cities.filter(({ date }) => dateCoversYear(date, year))
      )
    }
  })

  it('leave no sheet out', () => {
    const files = [...split.years, split.spans]
    const filed = new Set(files.flatMap(({ cities }) => cities.map(({ id }) => id)))
    expect(filed.size).toBe(whole.cities.length)
  })

  it('are each under 25 MB', () => {
    const names = ['register.json', 'sources.json', 'spans.json'].concat(
      split.register.years.map((year) => `years/${String(year)}.json`)
    )
    const megabytes = names.map((name) => statSync(path.join(COMMITTED, name)).size / 1e6)
    expect(Math.max(...megabytes)).toBeLessThan(25)
  })
})
