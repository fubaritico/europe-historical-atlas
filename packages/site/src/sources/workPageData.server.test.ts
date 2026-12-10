// @vitest-environment node
import { rmSync } from 'node:fs'

import { afterAll, describe, expect, it } from 'vitest'

import { writeSampleExport } from './sampleExport'
import { readSourcesData } from './sourcesData.server'
import { workPageData, workPaths } from './workPageData.server'

const dirs = [
  writeSampleExport([1100], { filed: true }),
  writeSampleExport([1100, 1500]),
  writeSampleExport([]),
]
afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true })
})

/** The sample, its sources filed: Devic a scholars' work, Suger a document of the time. */
const filed = readSourcesData(dirs[0] ?? '')

describe('workPageData', () => {
  describe('happy path', () => {
    it('shows a work: who wrote it, its kind, and what it proves in each year it serves', () => {
      expect(workPageData(filed, 'devic')).toEqual({
        title: 'Histoire générale de Languedoc',
        author: 'Claude Devic',
        editionYear: null,
        kind: 'scholarly',
        licence: null,
        url: null,
        sources: 1,
        years: [
          {
            year: 1100,
            path: '/sources/1100/ouvrages',
            named: 1,
            cities: 2,
            proofs: 2,
            deductions: 1,
          },
        ],
      })
    })
  })

  describe('variants', () => {
    it('lists the years a work serves in ascending order, a year that does not name it left out', () => {
      const two = readSourcesData(dirs[1] ?? '')
      expect(workPageData(two, 'devic')?.years.map(({ year }) => year)).toEqual([1100])
    })

    it('says no kind for a work the contribution has not filed', () => {
      expect(workPageData(readSourcesData(dirs[1] ?? ''), 'suger')?.kind).toBeNull()
    })
  })

  describe('managed errors', () => {
    it('has no page for an address that names no work', () => {
      expect(workPageData(filed, 'sisic-1925')).toBeNull()
    })

    it('has no page for a work no year online names', () => {
      expect(workPageData(readSourcesData(dirs[2] ?? ''), 'devic')).toBeNull()
    })
  })

  // L4, L5: N/A — a work is of the register `worksOf` built; a testimony naming a source it lacks stops `worksIndex`.
})

describe('workPaths', () => {
  describe('happy path', () => {
    it('lists a page for each work that serves a year online', () => {
      expect(workPaths(filed).sort()).toEqual(['/sources/oeuvre/devic', '/sources/oeuvre/suger'])
    })
  })

  describe('variants', () => {
    // The pages the build lists are the pages the loader answers.
    it('lists only pages that exist', () => {
      const pages = workPaths(filed).map((path) =>
        workPageData(filed, path.replace('/sources/oeuvre/', ''))
      )
      expect(pages).not.toContain(null)
    })
  })

  describe('edge cases', () => {
    it('lists no page while no map is online', () => {
      expect(workPaths(readSourcesData(dirs[2] ?? ''))).toEqual([])
    })
  })

  // L3, L4: N/A — a list read from an index already built.
})
