import { territoriesOfYear } from '@europe-historical-atlas/core/content/territoriesOfYear'
import { territorySuzerains } from '@europe-historical-atlas/core/content/territorySuzerains'
import { cityName } from '@europe-historical-atlas/core/data/cityName'

import type {
  ContentCity,
  ContentTerritory,
} from '@europe-historical-atlas/core/data/contentFormat'
import type { YearContentSource } from '@europe-historical-atlas/core/data/yearContentSource'

/**
 * The cities `{Cities}` lists (CARTO-193), read from the contribution's export — `content/years/<year>.json`, the
 * city sheets of the map's year (CMS-676), beside the atlas's own `atlas.json` in the public folder the two share (CMS-223). The CMS's server need not run while the author draws.
 */

/**
 * A city as the Cartographer holds it — declared here, structurally, so this loader never reaches into the store;
 * the store's `CityMark` has the same shape.
 */
export interface LoadedCity {
  /** The sheet's id in the contribution — one city at one date. */
  readonly id: string
  /** The name the map writes it by, in French: its name of the time, or its place's name (`core/data/cityName`). */
  readonly name: string
  /** Longitude, WGS84 degrees. */
  readonly lon: number
  /** Latitude, WGS84 degrees. */
  readonly lat: number
  /** When the sheet holds. */
  readonly date: ContentCity['date']
  /** The territory holding it by the sources, or `null` while nobody has entered it. */
  readonly holder: ContentCity['holder']
  /** Its hierarchical chain at its sheet's year, or `null` while its sheet is under no territory (CARTO-435). */
  readonly chain: ContentCity['chain']
  /** The person holding it, by name — a bonus (CARTO-780) —, or `null`. */
  readonly person: string | null
  /** The sources that say who held it. */
  readonly holderSources: readonly {
    readonly title: string
    readonly where: string | null
    readonly holder: NonNullable<ContentCity['holder']>
  }[]
}

/**
 * Where the export is, under the public folder the Cartographer shares with the atlas — its register, its sources and
 * a file a year (CMS-676).
 */
export const CONTENT_BASE = '/content/'

/** Where the cities go once read, or the reason they could not be. */
export interface CitySink {
  /**
   * The cities, read.
   * @param cities - the cities of the map's year
   */
  setCities: (cities: readonly LoadedCity[]) => void
  /**
   * The CMS's territories, read (CARTO-450).
   * @param territories - every territory of the export
   */
  setCmsTerritories: (territories: readonly ContentTerritory[]) => void
  /**
   * The territories each territory answers to at the map's year, by the CMS's links (CARTO-736).
   * @param suzerains - by territory number, its suzerains' numbers
   */
  setTerritorySuzerains: (suzerains: ReadonlyMap<number, readonly number[]>) => void
  /**
   * The territories present at the map's year (CARTO-736).
   * @param present - their numbers
   */
  setCmsTerritoriesOfYear: (present: ReadonlySet<number>) => void
  /**
   * The export could not be read.
   * @param reason - what went wrong
   */
  setCitiesFailed: (reason: string) => void
}

/**
 * A city of the export as the Cartographer holds it.
 * @param city - the export's city
 * @returns its id, the name the map writes it by, its position, its date, its holder by the sources and the lines saying so
 */
export function toLoadedCity(city: ContentCity): LoadedCity {
  return {
    id: city.id,
    name: cityName(city, 'fr'),
    lon: city.place.lon,
    lat: city.place.lat,
    date: city.date,
    holder: city.holder,
    chain: city.chain,
    person: city.person?.name ?? null,
    holderSources: city.testimonies.flatMap((testimony) =>
      testimony.subject === 'holder'
        ? [{ title: testimony.source.title, where: testimony.where, holder: testimony.holder }]
        : []
    ),
  }
}

/**
 * Say the suzerains the year's links name that the export does not list among its territories — a defect of the
 * export, which writes every title's territory; « Importer des territoires » shows them by their number. Said once per load,
 * never at each render of the dialogue.
 * @param suzerains - by territory, the territories it answers to at the year
 * @param territories - the territories the export lists
 * @param year - the year
 */
function sayUnlistedSuzerains(
  suzerains: ReadonlyMap<number, readonly number[]>,
  territories: readonly ContentTerritory[],
  year: number
): void {
  const listed = new Set(territories.map(({ id }) => id))
  const unlisted = [...new Set([...suzerains.values()].flat())].filter((id) => !listed.has(id))
  if (unlisted.length === 0) return
  console.error(
    `[Cartographer] the links of ${String(year)} name territories the export does not list: ${unlisted.join(', ')}`
  )
}

/**
 * Read the cities of the map's year and hand them to the store (CMS-676: the year's own file, no longer every city of
 * every map). A failure is said twice and replaced by nothing: in the panel, which shows it in place of the list, and
 * in the console with its detail — the rest of the Cartographer works without them.
 * @param source - where the export is read from
 * @param year - the year of the map open
 * @param sink - the store's five actions
 * @returns once the cities are in, or the failure said
 */
export async function loadCities(
  source: YearContentSource,
  year: number,
  sink: CitySink
): Promise<void> {
  try {
    const content = await source.load(year)
    sink.setCities(content.cities.map(toLoadedCity))
    sink.setCmsTerritories(content.territories)
    const suzerains = territorySuzerains(content.elements, year)
    sayUnlistedSuzerains(suzerains, content.territories, year)
    sink.setTerritorySuzerains(suzerains)
    sink.setCmsTerritoriesOfYear(territoriesOfYear(content, year))
  } catch (error: unknown) {
    console.error('[Cartographer] the cities could not be read', error)
    sink.setCitiesFailed(error instanceof Error ? error.message : String(error))
  }
}

/** What the cities' loading reads of the store, and writes to it. */
export interface CityLoadStore {
  /** The state of the moment: the year of the map open, and the actions the cities are handed to. */
  getState: () => CitySink & { readonly document: { readonly year: number } }
}

/**
 * The loading of the cities of the map open, to run once its year is known (CMS-676): the page holds an empty 1100
 * until its map is read, and the cities are read a year at a time — read before, they would be another year's.
 * @param source - where the export is read from
 * @param store - the store
 * @param now - whether to load at once: the start screen, where no map is to be read
 * @returns the loading, to run when the map is read — or refused: the year the page then holds is the one shown
 */
export function citiesOnceOpen(
  source: YearContentSource,
  store: CityLoadStore,
  now: boolean
): () => void {
  const load = (): void => {
    const state = store.getState()
    void loadCities(source, state.document.year, state)
  }
  if (now) load()
  return load
}
