import { TERRITORY_RANKS } from '@europe-historical-atlas/core/data/ranks'

import { territoryEndpoints } from '../authorityElements/territoryEndpoints'
import { colourField } from '../fields/colour'
import { groupAt, momentGroup } from '../fields/historicalDate'
import { otherNamesField } from '../fields/otherNames'
import { trimmedText } from '../fields/trimmedText'
import { wikidataField } from '../fields/wikidata'
import { syncEndpoints } from '../sync/syncEndpoints'
import { territoryWikidataEndpoints } from '../wikidata/territoryWikidataEndpoints'

import { refreshElementsOfTerritory } from './claimDependants'
import { registerRefusals } from './refuseRemovingCited'
import { refuseRestoringOverBin } from './refuseRestoringOverBin'
import { writeCmsName } from './writeCmsName'

import type { CollectionConfig } from 'payload'

/** A territory an element or a city's sheet still names is neither put in the bin nor erased from under it (CMS-509). */
const REFUSALS = registerRefusals({ subject: 'Ce territoire', cited: 'cité' })

/**
 * What a territory of the register is: a land held — from an empire to a lordship — or an office exercised. The kind
 * is **indicative, never a rule** (the dev, 2026-11-16): no code decides on it. The ranks of the three worlds (the
 * caliphate, the emirate, the imamate…) and the temporal power of a cleric — an episcopal or archiepiscopal lordship,
 * a patriarchate — are kinds of their own (the dev, 2026-11-16); a city's episcopal or archiepiscopal see is one of
 * its importance reasons, its function, never the rank of its holder
 * (`files/plans/contribution/vassals/saisie-et-exploitation-des-chaines-de-vassalité.md`). `bishopric` stays until
 * the historian has reclassed the sheets that carry it.
 */
export const TERRITORY_KINDS = [
  // The ranks of a territory: core's one list, which the Cartographer's form offers too (CARTO-487, the dev, 2026-11-20).
  ...TERRITORY_RANKS,
  // What only the register holds: a cleric's other powers, a city, an abbey, an office.
  'patriarchate',
  'episcopal_lordship',
  'bishopric',
  'abbey',
  'city',
  'office',
] as const

/** A territory's kind. */
export type TerritoryKind = (typeof TERRITORY_KINDS)[number]

/** The form's label of each kind. */
const KIND_LABELS: Record<TerritoryKind, string> = {
  empire: 'Empire',
  caliphate: 'Califat',
  kingdom: 'Royaume',
  sultanate: 'Sultanat',
  duchy: 'Duché',
  republic: 'République',
  imamate: 'Imamat',
  // The dev's words, the Cartographer's too (CARTO-843)
  archiepiscopal_lordship: 'Archevêché souverain',
  khanate: 'Khanat',
  despotate: 'Despotat',
  principality: 'Principauté',
  province: 'Province',
  county: 'Comté',
  emirate: 'Émirat',
  lordship: 'Seigneurie',
  march: 'Marche',
  viscounty: 'Vicomté',
  confederation: 'Tribu 1',
  tribe: 'Tribu 2',
  tribe_outlined: 'Tribu 3',
  tribe_4: 'Tribu 4',
  people: 'Peuple',
  distant: 'Pays lointain',
  patriarchate: 'Patriarcat',
  episcopal_lordship: 'Seigneurie épiscopale',
  bishopric: 'Évêché (à reclasser)',
  abbey: 'Abbaye',
  city: 'Cité',
  office: 'Charge',
}

/**
 * The register of territories (CMS-422 step 2, the dev, 2026-11-15) — **what is held**: a land (the county of Nantes,
 * the march of Austria) or an office (marshal of France), never a point on the map — a place has a position, a
 * territory an extent, an office none. What it is under, and when, is its dated sequence of
 * “under the authority of” elements (`AuthorityElements`, CMS-775), a person holding it a bonus of an element.
 */
export const Territories: CollectionConfig = {
  slug: 'territories',
  labels: { singular: 'Territoire', plural: 'Territoires' },
  admin: {
    // CMS-804: « royaume de Pologne 1138-1320 », in every list and wherever a territory is chosen
    useAsTitle: 'cmsName',
    defaultColumns: ['cmsName', 'name', 'kind', 'wikidata'],
    listSearchableFields: ['cmsName', 'name'],
  },
  // CMS-509: a territory removed goes to the bin — a duplicate merged away too — and comes back from it with « Restaurer »
  trash: true,
  // CMS-777: the cities under its authority, attached at a year from its page
  // CARTO-794: read and written by the Cartographer's « Synchronize territory »
  // CMS-803: what Wikidata says of a territory's id
  endpoints: [...territoryEndpoints, ...syncEndpoints, ...territoryWikidataEndpoints],
  hooks: {
    afterChange: [refreshElementsOfTerritory],
    beforeChange: [refuseRestoringOverBin, REFUSALS.beforeChange, writeCmsName],
    beforeDelete: [REFUSALS.beforeDelete],
  },
  // CARTO-843: the fields the Cartographer's form has too stand first, in its order and under its words
  // (`territorySync.SYNC_FIELDS`); what only the CMS has comes after.
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'name',
          type: 'text',
          label: 'Nom français',
          required: true,
          // The column's default, which SQLite needs to add a required column to a filled table (migration
          // `plain_french_names`); never saved — the field is required, and an empty name is refused.
          defaultValue: '',
          hooks: { beforeValidate: [trimmedText] },
          admin: {
            width: '50%',
            description:
              'Le nom français du territoire. Son nom dans les autres langues, l’anglais compris, se saisit dans le tableau ci-dessous.',
          },
        },
        // CMS-803: the search of a place's form, beside the name as there
        {
          name: 'wikidataSearch',
          type: 'ui',
          admin: {
            components: { Field: '/components/TerritoryWikidata/TerritorySearch#TerritorySearch' },
          },
        },
      ],
    },
    // CARTO-794: what a map writes where the name does not fit; synchronised with the Cartographer's « Nom court »
    {
      name: 'shortName',
      type: 'text',
      label: 'Nom court français',
      hooks: { beforeValidate: [trimmedText] },
      admin: {
        description:
          'Le nom court français, écrit sur la carte là où le nom complet ne tient pas : « Aquitaine ». Le nom court anglais se saisit à côté du nom anglais, dans le tableau ci-dessous.',
      },
    },
    // CMS-495: one name a language (the dev, 2026-11-22) — the French one is the field above, which the elements and
    // the chains read; the others stand in this table, shared with the places.
    otherNamesField('pour le comté de Champagne : anglais « County of Champagne »', true),
    {
      name: 'kind',
      type: 'select',
      label: 'Rang',
      required: true,
      options: TERRITORY_KINDS.map((value) => ({ value, label: KIND_LABELS[value] })),
      admin: {
        description: 'Une terre tenue — d’un empire à une seigneurie — ou une charge exercée.',
      },
    },
    {
      type: 'row',
      fields: [
        momentGroup({
          name: 'existsFrom',
          label: 'Existe depuis',
          description: 'Sa création, ou sa première mention.',
        }),
        momentGroup({
          name: 'existsTo',
          label: 'Existe jusqu’à',
          description: 'Vide : on ne sait pas, ou il existe encore.',
          earlier: (data) => groupAt(data, 'existsFrom'),
        }),
      ],
    },
    { ...wikidataField, label: 'Identifiant Wikidata' },
    // CMS-803: a block of the page, no column — what Wikidata says of that id, as in the Cartographer
    {
      name: 'wikidataItem',
      type: 'ui',
      admin: {
        components: { Field: '/components/TerritoryWikidata/TerritoryWikidata#TerritoryWikidata' },
      },
    },
    // CMS-777: a block of the page, no column — its dated sequence « sous l’autorité de » and the cities under it
    {
      name: 'authoritySequence',
      type: 'ui',
      admin: {
        components: { Field: '/components/TerritorySequence/TerritorySequence#TerritorySequence' },
      },
    },
    colourField,
    {
      name: 'cmsName',
      type: 'text',
      label: 'CMS name',
      admin: {
        readOnly: true,
        description:
          'Écrit à l’enregistrement, à partir du nom et des années de « Existe depuis » et « Existe jusqu’à » : « royaume de Pologne 1138-1320 ». Il distingue les territoires de même nom dans le CMS ; les cartes écrivent le nom.',
      },
    },
  ],
}
