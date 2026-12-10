// @vitest-environment node
import { rmSync } from 'node:fs'

import { afterAll, describe, expect, it, vi } from 'vitest'

import { writeSampleExport } from '../sources/sampleExport'

import type { SourcesData } from '../sources/sourcesData.server'

const dir = writeSampleExport()
afterAll(() => {
  rmSync(dir, { recursive: true })
})

// The loaders read the site's own export; here the sample stands in for it, read by the real reader.
vi.mock('../sources/sourcesData.server', async (original) => {
  const real = await original<typeof import('../sources/sourcesData.server')>()
  let sample: SourcesData | undefined
  return { ...real, siteSources: () => (sample ??= real.readSourcesData(dir)) }
})

const sources = await import('./sources')
const cities = await import('./sourcesCities')
const year = await import('./sourcesYear')
const works = await import('./sourcesWorks')
const contradictions = await import('./sourcesContradictions')
const vassals = await import('./sourcesVassals')
const work = await import('./sourcesWork')

/**
 * A year's loader's arguments, as much as it reads: the path's values.
 * @param params - the path's values
 * @returns the arguments
 */
function yearArgs(params: Record<string, string>): YearArgs {
  return { params } as unknown as YearArgs
}

/**
 * A page of cities' loader's arguments, as much as it reads: the path's values.
 * @param params - the path's values
 * @returns the arguments
 */
function citiesArgs(params: Record<string, string>): CitiesArgs {
  return { params } as unknown as CitiesArgs
}

/**
 * What a call throws.
 * @param call - the call
 * @returns the thing thrown, or `undefined` when it returns
 */
function thrownBy(call: () => unknown): unknown {
  try {
    call()
  } catch (thrown: unknown) {
    return thrown
  }
  return undefined
}

type YearArgs = Parameters<typeof year.loader>[0]
type CitiesArgs = Parameters<typeof cities.loader>[0]

describe('the loaders of the pages of sources', () => {
  describe('happy path', () => {
    it('hand the Sources page the stack of dates', () => {
      const { dates } = sources.loader()
      expect(dates.find(({ state }) => state === 'published')?.year).toBe(1100)
    })

    it('hand a year’s page its summary', () => {
      expect(year.loader(yearArgs({ year: '1100' })).counters.cities).toBe(6)
    })

    it('hand a year’s bibliography and its contradictions', () => {
      const params = { year: '1100' }
      const bibliography = works.loader({ params } as unknown as Parameters<typeof works.loader>[0])
      const disagreed = contradictions.loader({ params } as unknown as Parameters<
        typeof contradictions.loader
      >[0])
      expect([bibliography.sections.unfiled.length, disagreed.cities.length]).toEqual([2, 1])
    })

    it('hand who answers to whom in a year, and refuse a year not online', () => {
      type Args = Parameters<typeof vassals.loader>[0]
      const page = vassals.loader({ params: { year: '1100' } } as unknown as Args)
      expect(page.groups.map(({ suzerain }) => suzerain)).toEqual([
        'comté de Toulouse',
        'royaume de France',
      ])
      const refused = [
        { year: '1500' },
        { year: '1100', page: 'page-9' },
        { year: '1100', page: 'deux' },
      ]
      for (const params of refused) {
        const thrown = thrownBy(() => vassals.loader({ params } as unknown as Args))
        expect(thrown).toMatchObject({ init: { status: 404 } })
      }
    })

    it('hand a work’s page, name its tab, and refuse an address that names no work', () => {
      type Args = Parameters<typeof work.loader>[0]
      const loaderData = work.loader({ params: { work: 'devic' } } as unknown as Args)
      expect(loaderData.years.map(({ year }) => year)).toEqual([1100])
      expect(work.meta({ loaderData } as Parameters<typeof work.meta>[0])).toEqual([
        { title: 'Histoire générale de Languedoc — Sources — Europe Historical Atlas' },
      ])
      const thrown = thrownBy(() =>
        work.loader({ params: { work: 'personne' } } as unknown as Args)
      )
      expect(thrown).toMatchObject({ init: { status: 404 } })
    })

    it('hand a page of cities the list its address names', () => {
      const page = cities.loader(citiesArgs({ year: '1100', '*': 'royaume-de-france' }))
      expect([page.name, page.cities.length]).toEqual(['royaume de France', 4])
    })
  })

  describe('variants', () => {
    it('read an address written with a slash at its end, or two in a row', () => {
      const page = cities.loader(citiesArgs({ year: '1100', '*': 'royaume-de-france//' }))
      expect(page.name).toBe('royaume de France')
    })

    it('name the tab of a year, and of a page of cities by its territory', () => {
      expect(
        year.meta({ params: { year: '1100' } } as unknown as Parameters<typeof year.meta>[0])
      ).toEqual([{ title: 'Sources de 1100 — Europe Historical Atlas' }])
      const loaderData = cities.loader(citiesArgs({ year: '1100', '*': 'sans-detenteur' }))
      expect(cities.meta({ loaderData } as Parameters<typeof cities.meta>[0])).toEqual([
        { title: 'Villes sans détenteur en 1100 — Sources — Europe Historical Atlas' },
      ])
    })
  })

  // No page, said as React Router reads it: a 404 thrown — never a page rendered on nothing.
  describe('managed errors', () => {
    it.each(['1500', '1200', 'mille'])('answer 404 for the year « %s »', (asked) => {
      const thrown = thrownBy(() => year.loader(yearArgs({ year: asked })))
      expect(thrown).toMatchObject({ init: { status: 404 } })
    })

    it('answer 404 for the bibliography and the contradictions of a year not online', () => {
      const params = { year: '1500' }
      const calls = [
        () => works.loader({ params } as unknown as Parameters<typeof works.loader>[0]),
        () =>
          contradictions.loader({ params } as unknown as Parameters<
            typeof contradictions.loader
          >[0]),
      ]
      for (const call of calls) expect(thrownBy(call)).toMatchObject({ init: { status: 404 } })
    })

    it.each([
      ['1100', 'royaume-de-castille'],
      ['1100', ''],
      ['1500', 'sans-detenteur'],
    ])('answer 404 for the cities of %s at « %s »', (asked, address) => {
      const thrown = thrownBy(() => cities.loader(citiesArgs({ year: asked, '*': address })))
      expect(thrown).toMatchObject({ init: { status: 404 } })
    })
  })

  // L4, L5: N/A — a reading that fails stops the build in `readSourcesData`, before any loader.
})
