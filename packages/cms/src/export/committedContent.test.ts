import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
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
  parseContentElements,
  parseContentRegister,
  parseContentSources,
} from '@europe-historical-atlas/core/data/yearContent'

import { contentFiles } from './contentFiles'

import type { ContentCity, ContentFile } from '@europe-historical-atlas/core/data/contentFormat'
import type {
  ContentElements,
  ContentRegister,
} from '@europe-historical-atlas/core/data/yearContent'

/** The folder the export's files are committed in. */
const COMMITTED = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../atlas/public/content'
)

/**
 * Read a committed content file.
 * @param name - its name under the folder: `atlas.json`, `register.json`, `years/1100.json`…
 * @returns its parsed JSON
 */
function committed(name: string): unknown {
  return JSON.parse(readFileSync(path.join(COMMITTED, name), 'utf8'))
}

/**
 * Order sheets by their id — the years' files hold them year by year, the atlas's in the base's order.
 * @param cities - the sheets
 * @returns them, by id
 */
function byId(cities: readonly ContentCity[]): ContentCity[] {
  return [...cities].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

// The dev, 2026-11-14: a change of the content format is never committed without the export that follows it — the
// atlas refuses a whole file of another version, its events and its cities alike. When this fails: run
// `pnpm export:content`, and commit the files with the code.
describe('the committed atlas.json', () => {
  const content = committed('atlas.json')

  it('is of the version the code reads', () => {
    expect((content as { version?: unknown }).version).toBe(CONTENT_FORMAT_VERSION)
  })

  it('is read whole by the content schema', () => {
    const answer = contentFileSchema.safeParse(content)
    expect(answer.success ? 'read' : answer.error.issues.slice(0, 3)).toBe('read')
  })
})

// CMS-676: everything, cut a file a year — the register, the sources once each, the sheets over several years and a
// file a year. Read from the disk as committed, each by the reader the Cartographer reads it with: a file of another
// version, a sheet naming a source the sources lack or a year's file left behind by an older export fails here, before
// it fails in front of the author. The whole export is read once, inside the block's own time (REPO-260: it grows
// with every zone of the historian's, and the commit hook runs the eight packages side by side).
describe('the committed files of the export cut a file a year', { timeout: 120_000 }, () => {
  let register: ContentRegister
  let sheets: ContentCity[]
  let elements: ContentElements
  beforeAll(() => {
    register = parseContentRegister(committed('register.json'), 'register.json')
    const sources = parseContentSources(committed('sources.json'), 'sources.json')
    sheets = [
      ...register.years.flatMap((year) => {
        const name = `years/${String(year)}.json`
        return joinYear(committed(name), sources, name)
      }),
      ...joinSpans(committed('spans.json'), sources, 'spans.json'),
    ]
    elements = parseContentElements(committed('elements.json'), register, sources, 'elements.json')
  }, 120_000)

  it('are read whole, every sheet with its sources', () => {
    expect(sheets.length).toBeGreaterThan(0)
  })

  it('hold a file for each year of the register, and no other', () => {
    const files = readdirSync(path.join(COMMITTED, 'years')).sort()
    expect(files).toEqual(register.years.map((year) => `${String(year)}.json`).sort())
  })

  // What a page of sources shows under a step of a chain: the element the step is reached by (CMS-779). A chain
  // naming an element the elements' file does not know would show a step without its proof. The base may hold none
  // (the dev, 2026-12-22: every element is researched again, territory by territory).
  it('hold the elements, every step of a sheet’s chain reached by an element the file names', () => {
    const known = new Set(elements.elements.map(({ id }) => id))
    const steps = sheets.flatMap(({ chain }) =>
      (chain ?? []).flatMap((path) => path.territories.slice(1))
    )
    expect(steps.filter(({ via }) => via === null || !known.has(via))).toEqual([])
  })

  it('hold each sheet once', () => {
    expect(new Set(sheets.map(({ id }) => id)).size).toBe(sheets.length)
  })

  // CMS-223: the atlas's file and the years' are one export — the atlas's is the whole without the cities the atlas
  // does not show. Committed apart, the map and the Cartographer would disagree on a city.
  it('are of one export with atlas.json: its cities are the sheets ticked « show in the atlas »', () => {
    const atlas = contentFileSchema.parse(committed('atlas.json'))
    const whole: ContentFile = {
      version: CONTENT_FORMAT_VERSION,
      events: atlas.events,
      cities: sheets,
      territories: register.territories,
    }
    const expected = contentFiles(whole).atlas
    expect(byId(atlas.cities)).toEqual(byId(expected.cities))
    expect(atlas.territories).toEqual(expected.territories)
    expect(atlas.cities.every(({ showInAtlas }) => showInAtlas)).toBe(true)
  })

  // GitHub warns past 50 MB and refuses a file past 100: the reason the single file was cut.
  it('are each under 25 MB', () => {
    const names = ['register.json', 'sources.json', 'spans.json', 'elements.json'].concat(
      register.years.map((year) => `years/${String(year)}.json`)
    )
    const megabytes = names.map((name) => statSync(path.join(COMMITTED, name)).size / 1e6)
    expect(Math.max(...megabytes)).toBeLessThan(25)
  })

  it('no longer sit beside the single file of everything', () => {
    expect(existsSync(path.join(COMMITTED, 'cartographer.json'))).toBe(false)
  })
})
