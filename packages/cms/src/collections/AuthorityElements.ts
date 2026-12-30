import { authorityEndpoints } from '../authorityElements/authorityEndpoints'
import { coveredAt, startYear, territoriesAtStart } from '../authorityElements/coverage'
import { ELEMENT_ANSWERS } from '../fields/authorityElementOf'
import { claimLines } from '../fields/claimLines'
import { periodColourField } from '../fields/colour'
import { historicalDateField } from '../fields/historicalDate'
import { FOLLOWED_NATURE, LINK_NATURES } from '../fields/linkNature'
import { relationId } from '../fields/relationId'
import { trimmedText } from '../fields/trimmedText'

import { refuseElementLoop, writeElementLabel } from './authorityElementHooks'
import { refuseRestoringOverBin } from './refuseRestoringOverBin'

import type { ElementAnswer } from '../fields/authorityElementOf'
import type { LinkNature } from '../fields/linkNature'
import type { CollectionConfig, Validate } from 'payload'

/** The form's label of each answer. */
const ANSWER_LABELS: Record<ElementAnswer, string> = {
  suzerain: 'Un territoire — son suzerain',
  sovereign: 'Aucun — il est souverain',
  unknown: 'Inconnu — aucune lecture ne le dit',
}

/** The form's label of each nature. */
const NATURE_LABELS: Record<LinkNature, string> = {
  effective: 'Sujétion effective — la chaîne la suit',
  homage: 'Hommage ou tribut seul — suivi seulement sans sujétion effective',
}

/**
 * The suzerain of an element that names one: required, never the territory itself, and covered by an element in the start
 * year — the rule the list follows, held at the save too (a file of `cms:batch` has no list).
 * @param value - the suzerain chosen
 * @param options - Payload's validation options
 * @param options.data - the whole element
 * @param options.siblingData - the element's other fields
 * @param options.req - the request
 * @returns `true`, or the sentence the form shows under the field
 */
export const validateElementSuzerain: Validate = async (value, { data, siblingData, req }) => {
  const sibling = siblingData as { territory?: unknown; answersTo?: unknown }
  if (sibling.answersTo !== 'suzerain') return true
  const suzerain = relationId(value)
  if (suzerain === null) {
    return 'Choisissez le territoire dont il relève — ou « Aucun » s’il est souverain, « Inconnu » si aucune lecture ne le dit.'
  }
  if (suzerain === relationId(sibling.territory)) {
    return 'Un territoire ne peut pas relever de lui-même : choisissez un autre suzerain.'
  }
  const year = startYear(data)
  if (year === null || typeof suzerain !== 'number') return true
  if (await coveredAt(req, suzerain, year)) return true
  return `Aucun élément « sous l’autorité de » de ce suzerain ne couvre ${String(year)} : saisissez-le d’abord, sur sa page.`
}

/**
 * An “under the authority of” element (CMS-775, epic CMS-772; the dev, 2026-12-22) — **a stretch of a territory's life under one
 * suzerain**: what is above it (a suzerain territory · no one, it is sovereign · unknown), a start, an end when a source
 * gives one, a nature, and the persons holding it as a bonus. **One element per suzerain, never one per person** (a second one under the same suzerain only where its colour changes, CMS-832): the
 * duché de Bretagne, sovereign, then under the royaume de France, is two elements whatever the number of its dukes.
 * **Without an end, an element lasts until the next one of its nature starts**; an end before it leaves a gap — an
 * interregnum. The chain of a city is read from these, from the territory it is under up (`core/data/territoryChain`).
 */
export const AuthorityElements: CollectionConfig = {
  slug: 'authority-elements',
  labels: { singular: 'Élément « sous l’autorité de »', plural: 'Sous l’autorité de' },
  trash: true,
  admin: { useAsTitle: 'label', defaultColumns: ['label', 'nature'] },
  // CMS-778: what a city's sheet reads at its year — the territories covered, the chain of the one chosen
  endpoints: authorityEndpoints,
  hooks: {
    // The label's hook first: it empties the suzerain of an element that names none, so the loop is looked for as stored
    beforeChange: [refuseRestoringOverBin, writeElementLabel, refuseElementLoop],
  },
  fields: [
    {
      name: 'label',
      type: 'text',
      label: 'Élément',
      admin: {
        readOnly: true,
        description:
          'Écrit seul à l’enregistrement : le territoire → son suzerain, la nature et les années.',
      },
    },
    {
      name: 'territory',
      type: 'relationship',
      relationTo: 'territories',
      label: 'Territoire',
      required: true,
      admin: {
        description:
          'Le territoire dont c’est un élément de la séquence « sous l’autorité de », choisi dans « Territoires ».',
      },
    },
    {
      name: 'answersTo',
      type: 'radio',
      label: 'Sous l’autorité de',
      required: true,
      defaultValue: 'suzerain',
      options: ELEMENT_ANSWERS.map((value) => ({ value, label: ANSWER_LABELS[value] })),
      admin: {
        description:
          '« Aucun » demande une lecture qui le dise souverain ; sans lecture, c’est « Inconnu », jamais « Aucun ».',
      },
    },
    {
      name: 'suzerain',
      type: 'relationship',
      relationTo: 'territories',
      label: 'Suzerain',
      validate: validateElementSuzerain,
      filterOptions: territoriesAtStart,
      admin: {
        condition: (_data, sibling) =>
          (sibling as { answersTo?: unknown }).answersTo === 'suzerain',
        description:
          'Le territoire dont il relève ; la liste ne propose que ceux qu’un élément couvre à la date de début.',
      },
    },
    {
      name: 'nature',
      type: 'radio',
      label: 'Nature du lien',
      required: true,
      defaultValue: FOLLOWED_NATURE,
      options: LINK_NATURES.map((value) => ({ value, label: NATURE_LABELS[value] })),
      admin: {
        description:
          'Effective quand le suzerain lève l’impôt, convoque l’ost, juge ou investit le successeur. Un hommage ou un tribut seul est dû de jure.',
      },
    },
    historicalDateField({
      name: 'date',
      label: 'Durée datée',
      description:
        'La durée datée : le début, obligatoire ; la fin quand une source la donne — sans elle, l’élément dure jusqu’au début du suivant.',
    }),
    periodColourField,
    // CARTO-794 (the dev, 2026-12-23): a suzerain drawn on a map enters as a proposal — followed by the chain only where no
    // element read is in force (`core/data/territoryChain`)
    {
      name: 'proposed',
      type: 'checkbox',
      label: 'Proposé, à vérifier',
      defaultValue: false,
      admin: {
        description:
          'Coché : le suzerain vient d’une carte, aucune lecture ne le dit encore. À décocher quand une source le confirme.',
      },
    },
    {
      name: 'proposedBy',
      type: 'text',
      label: 'La carte qui le propose',
      hooks: { beforeValidate: [trimmedText] },
      admin: {
        condition: (_data, sibling) => (sibling as { proposed?: unknown }).proposed === true,
        description: 'Le nom de la carte du Cartographe : « 1300 ».',
      },
    },
    // Optional (the dev, 2026-12-22: the sources condition nothing) — kept when a reading gives them, so an element says
    // where it comes from (review of the second coder, REPO-783)
    claimLines('Facultatif : la source qui dit cet élément — l’ouvrage, la page, la citation.'),
    {
      name: 'persons',
      type: 'array',
      label: 'Personnes',
      admin: {
        description:
          'En bonus : qui tient le territoire pendant cette durée, quand un ouvrage le nomme. Elles ne coupent pas l’élément.',
      },
      fields: [
        {
          name: 'person',
          type: 'relationship',
          relationTo: 'people',
          label: 'Personne',
          required: true,
        },
      ],
    },
  ],
}
