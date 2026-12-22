import { validateDepictsFrom, validateDepictsTo } from '../fields/depictedYears'
import { trimmedText } from '../fields/trimmedText'

import { refuseDeletingCited, refuseTrashingCited } from './claimDependants'
import { refuseRestoringOverBin } from './refuseRestoringOverBin'

import type { CollectionConfig } from 'payload'

/**
 * Everything that cites a source: the collection, the field that points at it, and what it is called in a refusal.
 * Held against the collections themselves by `deleteGuards.test.ts`: a field added later that points at a source and
 * is missing here fails there.
 */
export const SOURCE_CITERS = [
  { collection: 'place-periods', field: 'testimonies.source', what: 'fiche(s) de ville' },
  { collection: 'titles', field: 'lines.source', what: 'titre(s)' },
  { collection: 'hierarchy-links', field: 'lines.source', what: 'maillon(s)' },
  {
    collection: 'authority-elements',
    field: 'lines.source',
    what: 'élément(s) « sous l’autorité de »',
  },
  { collection: 'period-names', field: 'lines.source', what: 'nom(s) d’époque' },
  { collection: 'events', field: 'sources', what: 'événement(s)' },
  { collection: 'siege-engines', field: 'sources', what: 'engin(s) de siège' },
  { collection: 'sources', field: 'copyOf', what: 'source(s) qui la reprennent' },
] as const

/**
 * The source register: each source written once, then chosen from a list by every event that cites it — so one
 * chronicle is one record, however many events it supports. Fields from `files/plans/contribution/payload-check.md`
 * (the dev, 2026-10-23); only the title is required.
 */
export const Sources: CollectionConfig = {
  slug: 'sources',
  labels: { singular: 'Source', plural: 'Sources' },
  // CMS-508: a source removed goes to the bin, and comes back from it with « Restaurer »
  trash: true,
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'author', 'kind'] },
  hooks: {
    // A source something still cites is never deleted from under it (CMS-454): a line would keep its quotation and
    // lose where it comes from. What cites it is changed or deleted first.
    beforeDelete: SOURCE_CITERS.map(({ collection, field, what }) =>
      refuseDeletingCited({
        collection,
        fields: [field],
        subject: 'Cette source',
        cited: 'citée',
        what,
      })
    ),
    // Nor put in the bin from under it (CMS-508)
    beforeChange: [
      refuseRestoringOverBin,
      ...SOURCE_CITERS.map(({ collection, field, what }) =>
        refuseTrashingCited({
          collection,
          fields: [field],
          subject: 'Cette source',
          cited: 'citée',
          what,
        })
      ),
    ],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'Titre',
      required: true,
      hooks: { beforeValidate: [trimmedText] },
    },
    { name: 'author', type: 'text', label: 'Auteur' },
    {
      type: 'row',
      fields: [
        { name: 'publisher', type: 'text', label: 'Éditeur' },
        { name: 'editionYear', type: 'number', label: 'Année d’édition' },
      ],
    },
    {
      name: 'kind',
      type: 'select',
      label: 'Genre',
      options: [
        { label: 'Document d’époque', value: 'primary' },
        { label: 'Atlas d’historien', value: 'historian-atlas' },
        { label: 'Ouvrage savant', value: 'scholarly' },
        { label: 'Encyclopédie', value: 'encyclopaedia' },
        { label: 'Base collaborative', value: 'crowd-database' },
        // CMS-701: a map on its own — a file of Commons, a plate taken out of its atlas
        { label: 'Carte', value: 'map' },
      ],
    },
    // CMS-701: the year a map shows, apart from the year it was drawn (`editionYear`)
    {
      type: 'row',
      fields: [
        {
          name: 'depictsFrom',
          type: 'number',
          label: 'Année représentée',
          admin: {
            step: 1,
            description: 'L’année que montre une carte (476), ou le début de sa période.',
          },
          validate: validateDepictsFrom,
        },
        {
          name: 'depictsTo',
          type: 'number',
          label: 'Année de fin',
          admin: {
            step: 1,
            description: 'La fin de sa période (1337 à 1453) ; vide pour une seule année.',
          },
          validate: validateDepictsTo,
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'licence',
          type: 'select',
          label: 'Licence',
          options: [
            { label: 'Domaine public', value: 'public-domain' },
            { label: 'CC0', value: 'cc0' },
            { label: 'CC BY', value: 'cc-by' },
            { label: 'CC BY-SA', value: 'cc-by-sa' },
            // CMS-701: what forbids commercial use or changes — read, never traced
            { label: 'CC BY-NC', value: 'cc-by-nc' },
            { label: 'CC BY-NC-SA', value: 'cc-by-nc-sa' },
            { label: 'CC BY-ND', value: 'cc-by-nd' },
            { label: 'CC BY-NC-ND', value: 'cc-by-nc-nd' },
            { label: 'Tous droits réservés', value: 'all-rights-reserved' },
          ],
        },
        {
          name: 'licenceVersion',
          type: 'text',
          label: 'Version de la licence',
          admin: { description: 'Comme la page de la source l’écrit : « 4.0 », « 3.0 ».' },
          hooks: { beforeValidate: [trimmedText] },
        },
      ],
    },
    // CMS-711 (the dev, 2026-12-13): what the reader is shown — where to find the information, nothing of ours
    {
      name: 'citation',
      type: 'text',
      label: 'Référence pour le lecteur',
      admin: {
        description:
          'L’ouvrage et la page où trouver l’information : « The Penguin Atlas of Ancient History (Penguin Books, 1967), p. 79 ».',
      },
      hooks: { beforeValidate: [trimmedText] },
    },
    // CMS-711 (the dev, 2026-12-13): the link the reader is given — filled from `meta.path` when that is a URL
    { name: 'url', type: 'text', label: 'Lien pour le lecteur' },
    // CMS-711: what is ours alone — « ça ne regarde pas les gens » (the dev, 2026-12-13); never published
    {
      name: 'meta',
      type: 'group',
      label: 'Méta (pour nous)',
      admin: {
        description:
          'Pour nous seuls, jamais montré au lecteur : où est le fichier, comment on l’a trouvé.',
      },
      fields: [
        { name: 'path', type: 'text', label: 'Chemin ou URL' },
        // CMS-701: how we know where a map comes from — the provenance chain of `/research-create-data-mention`
        {
          name: 'provenance',
          type: 'textarea',
          label: 'Provenance',
          admin: {
            description:
              'Ce que la source déclare reprendre, son historique, un tracé disputé. L’œuvre reprise se choisit aussi dans « Copie de ».',
          },
        },
      ],
    },
    {
      name: 'copyOf',
      type: 'relationship',
      relationTo: 'sources',
      hasMany: true,
      label: 'Copie de',
      admin: {
        description: 'Les sources qu’elle reprend : une carte redessinée d’après un atlas.',
      },
    },
  ],
}
