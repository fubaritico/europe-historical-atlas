import { getPayload, readMigrationFiles } from 'payload'

import { contentFileSchema } from '@europe-historical-atlas/core/data/contentFormat'

import { assertMigrated } from '../migrate/migrateBase'

import { toRegisteredSource } from './docRecords'
import { toContent, toSiegeEnginePeriods } from './toContent'
import { chainRegister } from './toContentChain'
import { toContentElements } from './toContentElements'
import { toContentTerritories } from './toContentTerritory'

import type { DocSource } from './docRecords'
import type { DocEvent } from './toContent'
import type { ContentFile } from '@europe-historical-atlas/core/data/contentFormat'
import type { Payload, SanitizedConfig } from 'payload'

/**
 * What the chains are computed from beside the territories, read once (CMS-779): every « sous l'autorité de » element
 * and every person, the persons by their French name.
 * @param payload - the CMS
 * @returns the records
 */
async function readChainRecords(payload: Payload) {
  const elements = await payload.find({
    collection: 'authority-elements',
    depth: 0,
    pagination: false,
  })
  const persons = await payload.find({
    collection: 'people',
    locale: 'fr',
    depth: 0,
    pagination: false,
  })
  return { elements: elements.docs, persons: persons.docs }
}

/**
 * Read every event and every city at a date out of the base, as the atlas and the Cartographer read them (CMS-223,
 * ATLAS-295): through Payload's Local API with every locale and every relation resolved, and every siege engin's
 * period; turned into the content format — each city sheet first checked by the schema the form and the server check
 * it by, and given its chain of territories computed from the « sous l'autorité de » elements — and the result checked against
 * `core`'s content schema. Shared by the export, which writes it for the atlas, and by the city alerts (CARTO-456),
 * which print it for the Cartographer's verdict without writing anything.
 * Anything wrong throws and names the event — nothing half-read goes on.
 * @param config - the CMS's configuration — the print gives it a logger on the standard error
 * @param warn - where a sheet the export leaves out is said
 * @returns the content, checked
 */
export async function readContent(
  config: SanitizedConfig,
  warn: (message: string) => void
): Promise<ContentFile> {
  const payload = await getPayload({ config })
  // A base behind the collections would fail mid-way on a missing column: refused first, the way out said (CMS-276)
  await assertMigrated(payload, await readMigrationFiles({ payload }))
  // The engins first: each siege is given the newest in use at its date.
  const engines = await payload.find({
    collection: 'siege-engines',
    depth: 0,
    pagination: false,
  })
  const periods = toSiegeEnginePeriods(engines.docs)
  const { docs } = await payload.find({
    collection: 'events',
    locale: 'all',
    depth: 2,
    pagination: false,
    sort: 'date.start.year',
  })
  const cities = await payload.find({
    collection: 'place-periods',
    locale: 'all',
    depth: 2,
    pagination: false,
    sort: 'date.start.year',
  })
  // Every territory, for a territory of the map to be tied to one where it has no Wikidata id (CARTO-450)
  const territories = await payload.find({
    collection: 'territories',
    locale: 'fr',
    depth: 0,
    pagination: false,
    sort: 'name',
  })
  const { elements, persons } = await readChainRecords(payload)
  const register = chainRegister(territories.docs, elements, persons)
  // Every source, with what its own page says of it — the register of sources of the export (CMS-676).
  const sources = await payload.find({ collection: 'sources', depth: 0, pagination: false })
  const registered = (sources.docs as unknown as DocSource[]).map(toRegisteredSource)
  return contentFileSchema.parse({
    ...toContent(
      { events: docs as unknown as DocEvent[], cities: cities.docs },
      { periods, warn, register }
    ),
    territories: toContentTerritories(territories.docs),
    sources: registered,
    // Every element with the sources that say it — the same elements the chains were computed from (CMS-779).
    elements: toContentElements(elements, register, new Set(registered.map(({ id }) => id))),
  })
}
