import { claimLines } from '../fields/claimLines'
import { PERIOD_ANSWERS } from '../fields/dependencyPeriodOf'
import { historicalDateField } from '../fields/historicalDate'
import { FOLLOWED_NATURE, LINK_NATURES } from '../fields/linkNature'
import { relationId } from '../fields/relationId'
import { coveredAt, startYear, territoriesAtStart } from '../periods/coverage'

import { refusePeriodLoop, writePeriodLabel } from './periodHooks'
import { refuseRestoringOverBin } from './refuseRestoringOverBin'

import type { PeriodAnswer } from '../fields/dependencyPeriodOf'
import type { LinkNature } from '../fields/linkNature'
import type { CollectionConfig, Validate } from 'payload'

/** The form's label of each answer. */
const ANSWER_LABELS: Record<PeriodAnswer, string> = {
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
 * The suzerain of a period that names one: required, never the territory itself, and covered by a period in the start
 * year — the rule the list follows, held at the save too (a file of `cms:batch` has no list).
 * @param value - the suzerain chosen
 * @param options - Payload's validation options
 * @param options.data - the whole period
 * @param options.siblingData - the period's other fields
 * @param options.req - the request
 * @returns `true`, or the sentence the form shows under the field
 */
export const validatePeriodSuzerain: Validate = async (value, { data, siblingData, req }) => {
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
  return `Ce suzerain n’a aucune période en ${String(year)} : saisissez d’abord la sienne, sur sa page.`
}

/**
 * A dependency period (CMS-775, epic CMS-772; the dev, 2026-12-22) — **a stretch of a territory's life under one
 * suzerain**: what is above it (a suzerain territory · no one, it is sovereign · unknown), a start, an end when a source
 * gives one, a nature, and the persons holding it as a bonus. **One period per suzerain, never one per person**: the
 * duché de Bretagne, sovereign, then under the royaume de France, is two periods whatever the number of its dukes.
 * **Without an end, a period lasts until the next one of its nature starts**; an end before it leaves a gap — an
 * interregnum. The chain of a city is read from these, from the territory it is under up (`core/data/territoryChain`).
 */
export const TerritoryPeriods: CollectionConfig = {
  slug: 'territory-periods',
  labels: { singular: 'Période de dépendance', plural: 'Périodes de dépendance' },
  trash: true,
  admin: { useAsTitle: 'label', defaultColumns: ['label', 'nature'] },
  hooks: {
    // The label's hook first: it empties the suzerain of a period that names none, so the loop is looked for as stored
    beforeChange: [refuseRestoringOverBin, writePeriodLabel, refusePeriodLoop],
  },
  fields: [
    {
      name: 'label',
      type: 'text',
      label: 'Période',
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
      admin: { description: 'Le territoire dont c’est une période, choisi dans « Territoires ».' },
    },
    {
      name: 'answersTo',
      type: 'radio',
      label: 'Sous l’autorité de',
      required: true,
      defaultValue: 'suzerain',
      options: PERIOD_ANSWERS.map((value) => ({ value, label: ANSWER_LABELS[value] })),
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
      validate: validatePeriodSuzerain,
      filterOptions: territoriesAtStart,
      admin: {
        condition: (_data, sibling) =>
          (sibling as { answersTo?: unknown }).answersTo === 'suzerain',
        description:
          'Le territoire dont il relève ; la liste ne propose que ceux qui ont une période à la date de début.',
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
      label: 'Dates',
      description:
        'Le début, obligatoire. La fin quand une source la donne ; sans elle, la période dure jusqu’au début de la suivante.',
    }),
    // Optional (the dev, 2026-12-22: the sources condition nothing) — kept when a reading gives them, so a period says
    // where it comes from (review of the second coder, REPO-783)
    claimLines('Facultatif : la source qui dit cette période — l’ouvrage, la page, la citation.'),
    {
      name: 'persons',
      type: 'array',
      label: 'Personnes',
      admin: {
        description:
          'En bonus : qui tient le territoire pendant la période, quand un ouvrage le nomme. Elles ne coupent pas la période.',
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
