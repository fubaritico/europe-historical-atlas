import { render, screen, within } from '@testing-library/react'
import { createRoutesStub } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'
import { LocaleProvider } from '@europe-historical-atlas/ui/components/LocaleProvider'

import type {
  BibliographyLine,
  CitiesPageData,
  ContradictionsPageData,
  DateLine,
  VassalsPageData,
  WorksPageData,
  YearPageData,
} from '../sources/pageData.server'
import type { WorkPageData } from '../sources/workPageData.server'
import type { Locale } from '@europe-historical-atlas/core/i18n/locale'
import type { ComponentType } from 'react'

// The pages' modules read the export when their loaders run; here each page is handed its data, so the reading is
// never reached — and never looked for on the disk.
vi.mock('../sources/sourcesData.server', () => ({ siteSources: vi.fn() }))

const { default: Sources } = await import('./sources')
const { default: SourcesCities } = await import('./sourcesCities')
const { default: SourcesYear } = await import('./sourcesYear')
const { default: SourcesWorks } = await import('./sourcesWorks')
const { default: SourcesContradictions } = await import('./sourcesContradictions')
const { default: SourcesVassals } = await import('./sourcesVassals')
const { default: SourcesWork } = await import('./sourcesWork')

/**
 * A page of sources alone, under a router, handed its data as its loader would.
 * @param Page - the page
 * @param data - what its loader answers
 * @param locale - the language
 * @returns the rendering
 */
function renderPage(
  Page: unknown,
  data: unknown,
  locale: Locale = 'fr'
): ReturnType<typeof render> {
  const Stub = createRoutesStub([
    {
      path: '/',
      Component: Page as ComponentType,
      loader: () => data,
      HydrateFallback: () => null,
    },
  ])
  return render(
    <LocaleProvider store={createLocaleStore(locale)}>
      <Stub initialEntries={['/']} />
    </LocaleProvider>
  )
}

const COUNTERS = { cities: 6, proofs: 4, deductions: 1, sources: 2 }

const DATES: DateLine[] = [
  { year: 1000, state: 'to-come', cities: 0, published: null },
  {
    year: 1100,
    state: 'published',
    cities: 6,
    published: { path: '/sources/1100', counters: COUNTERS },
  },
  { year: 1500, state: 'under-way', cities: 190, published: null },
]

const YEAR: YearPageData = {
  year: 1100,
  counters: COUNTERS,
  before: null,
  after: 1200,
  sovereigns: [
    { name: 'royaume de France', path: '/sources/1100/villes/royaume-de-france', cities: 4 },
  ],
  unplaced: [
    {
      name: 'comté de Foix',
      path: '/sources/1100/villes/suzerain-inconnu/comte-de-foix',
      cities: 1,
    },
  ],
  noHolder: { path: '/sources/1100/villes/sans-detenteur', cities: 1 },
  works: [
    {
      key: '30',
      path: '/sources/oeuvre/devic-1872',
      title: 'Histoire générale de Languedoc',
      author: 'Claude Devic',
      cities: 2,
    },
  ],
  contradictions: 1,
  links: 2,
}

const CITIES: CitiesPageData = {
  year: 1100,
  name: 'comté de Toulouse',
  unplaced: false,
  trail: [{ name: 'royaume de France', path: '/sources/1100/villes/royaume-de-france', cities: 4 }],
  vassals: [{ name: 'vicomté de Carcassonne', path: '/sources/1100/villes/x/y/z', cities: 1 }],
  pages: [
    { from: 'Agde', to: 'Auch', path: '/sources/1100/villes/x/y', current: true },
    { from: 'Toulouse', to: 'Toulouse', path: '/sources/1100/villes/x/y/page-2', current: false },
  ],
  cities: [
    {
      id: '3',
      name: { fr: 'Albi', en: null },
      anchor: 'albi-3',
      importance: 'city',
      chain: ['comté de Toulouse', 'royaume de France'],
      sources: 1,
      proofs: 0,
      deductions: 1,
      deduced: true,
      divergent: true,
      readings: [],
      testimonies: [
        {
          author: 'Claude Devic',
          title: 'Histoire de Languedoc',
          where: 'p. 12',
          quotation: 'in comitatu',
          deduction: true,
        },
      ],
    },
  ],
}

describe('the Sources page', () => {
  describe('happy path', () => {
    it('links a published date to its page, with its counters', async () => {
      renderPage(Sources, { dates: DATES })
      const link = await screen.findByRole('link', { name: '1100' })
      expect(link.getAttribute('href')).toBe('/sources/1100')
      expect(link.closest('li')?.textContent).toContain(
        '6 villes · 4 preuves · 1 déduction · 2 sources'
      )
    })
  })

  describe('variants', () => {
    it('says a date under way with its cities entered, and is no link', async () => {
      renderPage(Sources, { dates: DATES })
      const line = (await screen.findByText('1500')).closest('li')
      expect(line?.textContent).toContain('190 villes saisies, carte en préparation')
      expect(within(line as HTMLElement).queryByRole('link')).toBeNull()
    })

    it('says a date to come, and is no link', async () => {
      renderPage(Sources, { dates: DATES })
      const line = (await screen.findByText('1000')).closest('li')
      expect(line?.textContent).toContain('à venir')
      expect(within(line as HTMLElement).queryByRole('link')).toBeNull()
    })

    it('reads in English', async () => {
      renderPage(Sources, { dates: DATES }, 'en')
      const link = await screen.findByRole('link', { name: '1100' })
      expect(link.closest('li')?.textContent).toContain(
        '6 cities · 4 proofs · 1 deduction · 2 sources'
      )
    })
  })

  describe('edge cases', () => {
    it('shows its heading over an empty stack', async () => {
      renderPage(Sources, { dates: [] })
      expect((await screen.findByRole('heading', { level: 2 })).textContent).toBe('Date par date')
      expect(screen.queryAllByRole('listitem')).toEqual([])
    })
  })

  // L3, L4: N/A — the page shows what its loader computed; a failed reading stops the build before any page.
})

describe('a year’s page', () => {
  describe('happy path', () => {
    it('reads its year without a thousands’ space, its counters, and its sections', async () => {
      renderPage(SourcesYear, YEAR)
      expect((await screen.findByRole('heading', { level: 1 })).textContent).toContain(
        "L'année 1100"
      )
      expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
        'Les villes, par souverain',
        'On ne sait pas de qui ils relèvent',
        'Villes sans détenteur',
        'Les ouvrages',
        'Les contradictions',
        'Qui relève de qui',
      ])
      expect(screen.getByText('6 villes · 4 preuves · 1 déduction · 2 sources')).toBeTruthy()
    })

    it('links each sovereign to its page, with its number of cities', async () => {
      renderPage(SourcesYear, YEAR)
      const link = await screen.findByRole('link', { name: 'royaume de France' })
      expect(link.getAttribute('href')).toBe('/sources/1100/villes/royaume-de-france')
      expect(link.closest('li')?.textContent).toContain('4 villes')
    })

    // ATLAS-618: the map opened on the year, at its address.
    it('opens the year’s map', async () => {
      renderPage(SourcesYear, YEAR)
      const link = await screen.findByRole('link', { name: 'Voir la carte de 1100' })
      expect(link.getAttribute('href')).toBe('/atlas/1100')
    })
  })

  describe('variants', () => {
    it('links the year after and all the dates, and no year before when it is the first', async () => {
      renderPage(SourcesYear, YEAR)
      expect((await screen.findByRole('link', { name: '1200 ›' })).getAttribute('href')).toBe(
        '/sources/1200'
      )
      expect(screen.getByRole('link', { name: 'Toutes les dates' }).getAttribute('href')).toBe(
        '/sources'
      )
      expect(screen.queryByRole('link', { name: /‹/ })).toBeNull()
    })

    it('leaves out the unplaced and the cities without a holder when the year has none', async () => {
      renderPage(SourcesYear, { ...YEAR, unplaced: [], noHolder: null, contradictions: 0 })
      await screen.findByRole('heading', { level: 1 })
      expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
        'Les villes, par souverain',
        'Les ouvrages',
        'Les contradictions',
        'Qui relève de qui',
      ])
      expect(screen.getByText("Aucune ville n'a deux détenteurs lus.")).toBeTruthy()
      expect(screen.queryByRole('link', { name: 'Toutes les contradictions' })).toBeNull()
    })

    it('links its whole bibliography and its contradictions', async () => {
      renderPage(SourcesYear, YEAR)
      const all = await screen.findByRole('link', { name: 'Tous les ouvrages' })
      expect(all.getAttribute('href')).toBe('/sources/1100/ouvrages')
      expect(
        screen.getByRole('link', { name: 'Toutes les contradictions' }).getAttribute('href')
      ).toBe('/sources/1100/contradictions')
      expect(
        screen.getByText("2 éléments « sous l'autorité de » lus dans les sources.")
      ).toBeTruthy()
      expect(
        screen
          .getByRole('link', { name: "Tous les éléments « sous l'autorité de »" })
          .getAttribute('href')
      ).toBe('/sources/1100/vassaux')
    })

    it('lists a work by its author, its title and the cities it proves', async () => {
      renderPage(SourcesYear, YEAR)
      const title = await screen.findByText('Histoire générale de Languedoc')
      expect(title.closest('li')?.textContent).toBe(
        'Claude Devic, Histoire générale de Languedoc prouve 2 villes'
      )
    })
  })

  // L3, L4, L5: N/A — a year whose map is not online has no page (`yearPageData`), so none is rendered.
})

describe('a page of cities', () => {
  describe('happy path', () => {
    it('reads its territory and its year, the way back up, its vassals and its cities', async () => {
      renderPage(SourcesCities, CITIES)
      expect((await screen.findByRole('heading', { level: 1 })).textContent).toContain(
        'comté de Toulouse en 1100'
      )
      const trail = screen.getByRole('navigation', { name: "Fil d'Ariane" })
      expect(
        within(trail)
          .getAllByRole('link')
          .map((link) => link.getAttribute('href'))
      ).toEqual(['/sources/1100', '/sources/1100/villes/royaume-de-france'])
      expect(screen.getByRole('link', { name: 'vicomté de Carcassonne' })).toBeTruthy()
    })

    it('unfolds a city on its proofs: the author, the title, the page, the quotation', async () => {
      renderPage(SourcesCities, CITIES)
      const city = (await screen.findByText('Albi')).closest('li') as HTMLElement
      expect(city.id).toBe('albi-3')
      expect(city.querySelector('summary')?.textContent).toContain(
        'Albi — comté de Toulouse › royaume de France'
      )
      expect(city.querySelector('blockquote')?.textContent).toBe('in comitatu')
      expect(city.querySelector('cite')?.textContent).toBe('Histoire de Languedoc')
    })
  })

  describe('variants', () => {
    it('marks a city deduced, of a divergent reading, and its deduction among its proofs', async () => {
      renderPage(SourcesCities, CITIES)
      const city = (await screen.findByText('Albi')).closest('li') as HTMLElement
      expect(city.querySelector('summary')?.textContent).toContain(
        '1 source · déduit de son district, jamais lu · lecture divergente'
      )
      expect(city.querySelector('ol')?.textContent).toContain('déduction')
    })

    it('names the pages of a long list by their range, the one shown marked', async () => {
      renderPage(SourcesCities, CITIES)
      const pages = await screen.findByRole('navigation', { name: 'Les pages de cette liste' })
      const links = within(pages).getAllByRole('link')
      expect(links.map((link) => [link.textContent, link.getAttribute('aria-current')])).toEqual([
        ['Agde – Auch', 'page'],
        ['Toulouse', null],
      ])
    })

    // Scenario 18, « a page sent to someone »: the address ends with the city's anchor.
    it('opens on the city its address names, unfolded', async () => {
      Element.prototype.scrollIntoView = vi.fn()
      const Stub = createRoutesStub([
        {
          path: '/villes',
          Component: SourcesCities as ComponentType,
          loader: () => CITIES,
          HydrateFallback: () => null,
        },
      ])
      render(
        <LocaleProvider store={createLocaleStore('fr')}>
          <Stub initialEntries={['/villes#albi-3']} />
        </LocaleProvider>
      )
      const city = (await screen.findByText('Albi')).closest('details')
      expect(city?.open).toBe(true)
    })

    it('titles the cities without a holder, and says what the list is', async () => {
      renderPage(SourcesCities, { ...CITIES, name: null, trail: [], vassals: [], pages: [] })
      expect((await screen.findByRole('heading', { level: 1 })).textContent).toContain(
        'Villes sans détenteur en 1100'
      )
      expect(screen.getByText(/ne nomme encore personne/)).toBeTruthy()
    })

    it('says a head no link places is not presented as a sovereign', async () => {
      renderPage(SourcesCities, { ...CITIES, unplaced: true })
      expect(await screen.findByText(/ne sont pas présentés comme souverains/)).toBeTruthy()
    })
  })

  describe('edge cases', () => {
    it('says a list has no city', async () => {
      renderPage(SourcesCities, { ...CITIES, cities: [], pages: [] })
      expect(await screen.findByText('Aucune ville.')).toBeTruthy()
    })
  })

  // L3, L4: N/A — an address that names no list has no page (`citiesPageData`), so none is rendered.
})

/**
 * A work of a bibliography.
 * @param fields - what differs from a plain scholars' work
 * @returns the line
 */
const work = (fields: Partial<BibliographyLine>): BibliographyLine => ({
  key: '30',
  path: '/sources/oeuvre/devic-1872',
  title: 'Histoire générale de Languedoc',
  author: 'Claude Devic',
  editionYear: 1872,
  url: null,
  named: 1,
  cities: 2,
  head: false,
  ...fields,
})

const WORKS: WorksPageData = {
  year: 1100,
  head: 1,
  sections: {
    primary: [],
    scholarly: [work({ head: true, url: 'https://archive.org/details/hgl' })],
    tertiary: [
      work({
        key: 'site:wikipedia.org',
        title: 'wikipedia.org',
        author: null,
        editionYear: null,
        named: 4721,
        cities: 4325,
      }),
    ],
    unfiled: [],
  },
}

const CONTRADICTIONS: ContradictionsPageData = {
  year: 1100,
  pages: [],
  cities: [
    {
      id: '4',
      name: 'Carcassonne',
      path: '/sources/1100/villes/royaume-de-france#carcassonne-4',
      readings: [
        {
          holder: 'Carcassonne',
          sources: [{ author: 'Claude Devic', title: 'Histoire de Languedoc' }],
        },
        {
          holder: 'Toulouse',
          sources: [
            { author: 'Suger', title: 'Vita Ludovici' },
            { author: null, title: 'Annales' },
          ],
        },
      ],
    },
  ],
}

describe('a year’s bibliography', () => {
  describe('happy path', () => {
    it('says how its head was chosen, then lists the sections that have a work', async () => {
      renderPage(SourcesWorks, WORKS)
      expect((await screen.findByRole('heading', { level: 1 })).textContent).toContain(
        'Les ouvrages de 1100'
      )
      expect(screen.getByText(/Un seul ouvrage porte 80 % des preuves/)).toBeTruthy()
      expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
        'Travaux',
        'Encyclopédies et bases collaboratives',
      ])
    })

    it('lists a work by its author, its title and its year, what it proves, and where it is read', async () => {
      renderPage(SourcesWorks, WORKS)
      const line = (await screen.findByText('Histoire générale de Languedoc')).closest('li')
      expect(line?.textContent).toBe(
        'Claude Devic, Histoire générale de Languedoc, 1872 prouve 2 villes · en tête lire en ligne'
      )
      const links = within(line as HTMLElement).getAllByRole('link')
      expect(links.map((link) => link.getAttribute('href'))).toEqual([
        '/sources/oeuvre/devic-1872',
        'https://archive.org/details/hgl',
      ])
    })
  })

  describe('variants', () => {
    it('lists an encyclopaedia as one line, with its number of articles', async () => {
      renderPage(SourcesWorks, WORKS)
      const line = (await screen.findByText('wikipedia.org')).closest('li')
      // The thousands are parted by French's narrow no-break space
      expect(line?.textContent).toBe('wikipedia.org prouve 4\u202f325 villes · 4\u202f721 articles')
    })

    it('says so when nothing was read in a document nor a work', async () => {
      renderPage(SourcesWorks, { ...WORKS, head: 0 })
      expect(await screen.findByText(/Aucune preuve de cette année/)).toBeTruthy()
    })

    it('links back to the year', async () => {
      renderPage(SourcesWorks, WORKS)
      const link = await screen.findByRole('link', { name: "L'année 1100" })
      expect(link.getAttribute('href')).toBe('/sources/1100')
    })
  })

  describe('edge cases', () => {
    it('shows no section for a year with no work', async () => {
      const sections = { primary: [], scholarly: [], tertiary: [], unfiled: [] }
      renderPage(SourcesWorks, { year: 1100, head: 0, sections })
      await screen.findByRole('heading', { level: 1 })
      expect(screen.queryAllByRole('heading', { level: 2 })).toEqual([])
    })
  })

  // L3, L4: N/A — a year not online has no bibliography (`worksPageData`), so none is rendered.
})

describe('a year’s contradictions', () => {
  describe('happy path', () => {
    it('lists a city, its readings side by side, each with its sources — and links it to its line', async () => {
      renderPage(SourcesContradictions, CONTRADICTIONS)
      const link = await screen.findByRole('link', { name: 'Carcassonne' })
      expect(link.getAttribute('href')).toBe('/sources/1100/villes/royaume-de-france#carcassonne-4')
      const readings = within(link.closest('li') as HTMLElement).getAllByRole('listitem')
      expect(readings.map((reading) => reading.textContent)).toEqual([
        'Carcassonne — Claude Devic, Histoire de Languedoc',
        'Toulouse — Suger, Vita Ludovici ; Annales',
      ])
    })

    it('says that nothing tells which reading is right', async () => {
      renderPage(SourcesContradictions, CONTRADICTIONS)
      expect(await screen.findByText(/rien ici ne dit laquelle a raison/)).toBeTruthy()
    })
  })

  describe('variants', () => {
    it('names the pages of a list too long for one, the one shown marked', async () => {
      const pages = [
        { from: 'Abbeville', to: 'Lyon', path: '/sources/1100/contradictions', current: false },
        { from: 'Mâcon', to: 'Zara', path: '/sources/1100/contradictions/page-2', current: true },
      ]
      renderPage(SourcesContradictions, { ...CONTRADICTIONS, pages })
      const nav = await screen.findByRole('navigation', { name: 'Les pages de cette liste' })
      const links = within(nav).getAllByRole('link')
      expect(links.map((link) => [link.textContent, link.getAttribute('aria-current')])).toEqual([
        ['Abbeville – Lyon', null],
        ['Mâcon – Zara', 'page'],
      ])
    })
  })

  describe('edge cases', () => {
    it('says a year has no contradiction', async () => {
      renderPage(SourcesContradictions, { year: 1100, pages: [], cities: [] })
      expect(await screen.findByText("Aucune ville n'a deux détenteurs lus.")).toBeTruthy()
    })
  })

  // L3, L4: N/A — a year not online has no such page (`contradictionsPageData`).
})

const VASSALS: VassalsPageData = {
  year: 1100,
  pages: [],
  groups: [
    {
      suzerain: 'comté de Toulouse',
      links: [
        {
          id: '1',
          vassal: 'vicomté de Carcassonne',
          persons: ['Bernard Aton IV'],
          homage: false,
          contested: true,
          proofs: [
            {
              author: 'Claude Devic',
              title: 'Histoire de Languedoc',
              where: 'p. 40',
              quotation: 'hominium fecit',
              asWritten: 'Bernardus vicecomes',
            },
          ],
        },
      ],
    },
    {
      suzerain: null,
      links: [
        {
          id: '2',
          vassal: 'royaume de France',
          persons: ['Philippe Ier'],
          homage: true,
          contested: false,
          proofs: [],
        },
      ],
    },
  ],
}

describe('a year’s vassals', () => {
  describe('happy path', () => {
    it('lists the links under the territory answered to, each unfolding on its sources', async () => {
      renderPage(SourcesVassals, VASSALS)
      expect((await screen.findByRole('heading', { level: 1 })).textContent).toContain(
        'Qui relève de qui en 1100'
      )
      const line = screen.getByText('vicomté de Carcassonne').closest('li') as HTMLElement
      expect(line.querySelector('summary')?.textContent).toBe(
        'vicomté de Carcassonne Bernard Aton IV · élément contesté · 1 source'
      )
      expect(line.querySelector('ol')?.textContent).toBe(
        'Claude Devic, Histoire de Languedoc, p. 40 — dans la source : Bernardus vicecomeshominium fecit'
      )
    })
  })

  describe('variants', () => {
    it('heads apart the links a source states answer to no one', async () => {
      renderPage(SourcesVassals, VASSALS)
      await screen.findByRole('heading', { level: 1 })
      expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
        'comté de Toulouse',
        "Ne relèvent de personne, d'après une source",
      ])
    })

    it('names the pages of a year whose links do not fit one, a page of no suzerain by its heading', async () => {
      const pages = [
        { from: 'Aragon', to: 'Bavière', path: '/sources/1100/vassaux', current: true },
        { from: null, to: null, path: '/sources/1100/vassaux/page-2', current: false },
      ]
      renderPage(SourcesVassals, { ...VASSALS, groups: [], pages })
      const nav = await screen.findByRole('navigation', { name: 'Les pages de cette liste' })
      expect(
        within(nav)
          .getAllByRole('link')
          .map((link) => link.textContent)
      ).toEqual(['Aragon – Bavière', "Ne relèvent de personne, d'après une source"])
    })

    it('marks a homage alone, and a link entered before its source', async () => {
      renderPage(SourcesVassals, VASSALS)
      const line = (await screen.findByText('royaume de France')).closest('li') as HTMLElement
      expect(line.querySelector('summary')?.textContent).toBe(
        'royaume de France Philippe Ier · hommage seul · saisi sans source'
      )
    })
  })

  describe('edge cases', () => {
    it('says a year has no link', async () => {
      renderPage(SourcesVassals, { year: 1100, pages: [], groups: [] })
      expect(
        await screen.findByText(
          "Aucun élément « sous l'autorité de » n'est saisi pour cette année."
        )
      ).toBeTruthy()
    })
  })

  // L3, L4: N/A — a year not online has no such page (`vassalsPageData`).
})

const WORK: WorkPageData = {
  title: 'Povijest Hrvata',
  author: 'Ferdo Šišić',
  editionYear: 1925,
  kind: 'scholarly',
  licence: 'public-domain',
  url: 'https://archive.org/details/povijest',
  sources: 1,
  years: [
    { year: 1100, path: '/sources/1100/ouvrages', named: 1, cities: 61, proofs: 80, deductions: 0 },
    { year: 1200, path: '/sources/1200/ouvrages', named: 1, cities: 1, proofs: 1, deductions: 4 },
  ],
}

describe('a work’s page', () => {
  describe('happy path', () => {
    it('reads its title, who wrote it and when, its kind and its licence, and where it is read', async () => {
      renderPage(SourcesWork, WORK)
      expect((await screen.findByRole('heading', { level: 1 })).textContent).toContain(
        'Povijest Hrvata'
      )
      expect(
        screen.getByText("Ferdo Šišić · 1925 · travail d'historien · domaine public")
      ).toBeTruthy()
      expect(screen.getByRole('link', { name: 'lire en ligne' }).getAttribute('href')).toBe(
        'https://archive.org/details/povijest'
      )
    })

    it('lists the years it serves, each with what it proves and the way to that year’s works', async () => {
      renderPage(SourcesWork, WORK)
      const link = await screen.findByRole('link', { name: '1100' })
      expect(link.getAttribute('href')).toBe('/sources/1100/ouvrages')
      expect(link.closest('li')?.textContent).toBe(
        '1100 61 villes prouvées · 80 preuves · aucune déduction'
      )
      expect(screen.getByRole('link', { name: '1200' }).closest('li')?.textContent).toBe(
        '1200 1 ville prouvée · 1 preuve · 4 déductions'
      )
    })
  })

  describe('variants', () => {
    it('says a kind and a licence not filed, never guesses them', async () => {
      renderPage(SourcesWork, {
        ...WORK,
        kind: null,
        licence: null,
        author: null,
        editionYear: null,
      })
      expect(await screen.findByText('nature non renseignée · licence non renseignée')).toBeTruthy()
    })

    it('reads an encyclopaedia as one work, with its number of articles and no link of its own', async () => {
      const wikipedia = {
        ...WORK,
        title: 'wikipedia.org',
        author: null,
        editionYear: null,
        url: null,
      }
      renderPage(SourcesWork, {
        ...wikipedia,
        kind: 'encyclopaedia',
        licence: 'cc-by-sa',
        sources: 5695,
      })
      // The thousands' narrow space is folded by the query's own reading of spaces: matched as any character
      expect(await screen.findByText(/^encyclopédie · CC BY-SA · 5.695 articles$/)).toBeTruthy()
      expect(screen.queryByRole('link', { name: 'lire en ligne' })).toBeNull()
    })
  })

  // L3, L4, L5: N/A — a work no year online names has no page (`workPageData`), so none is rendered.
})
