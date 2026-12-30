import { NO_COLOUR } from '@europe-historical-atlas/core/data/yearFormat'

import type { TextField } from 'payload'

/** A colour as a map writes it: six hexadecimal digits. */
const HEX_COLOUR = /^#[0-9a-fA-F]{6}$/

/**
 * Say whether a value is a colour a map can hold — what the picker always gives; a file of `cms:batch` has no picker.
 * @param value - what the field holds
 * @returns `true`, or the sentence the form shows under the field
 */
export function validateColour(value: string | null | undefined): true | string {
  if (value === null || value === undefined || value === '') return true
  return value === NO_COLOUR || HEX_COLOUR.test(value)
    ? true
    : 'Une couleur s’écrit # suivi de six chiffres hexadécimaux : #1976d2.'
}

/**
 * A territory's own colour, on every map where no period gives it another (CMS-796; CMS-832), picked with the design
 * system's colour field, as in the Cartographer. Optional: empty, the maps choose; « Aucune », it is drawn unfilled.
 */
export const colourField: TextField = {
  name: 'colour',
  type: 'text',
  label: 'Couleur',
  admin: {
    description:
      'La couleur par défaut de ce territoire sur les cartes. Sur une période où il en porte une autre, elle se choisit dans l’élément « sous l’autorité de » de cette période.',
    components: { Field: '/components/ColourField/ColourField#ColourField' },
  },
  validate: (value: string | null | undefined) => validateColour(value),
}

/**
 * The colour a territory wears over one element of its sequence (CMS-832; the dev, 2026-12-29: _“sur une durée, quand il
 * est vassal et n'a pas sa couleur d'origine”_) — on a sovereign's element too: Moscow changes colour under no one.
 * Optional: empty, the territory wears its own.
 */
export const periodColourField: TextField = {
  ...colourField,
  label: 'Couleur sur cette période',
  admin: {
    ...colourField.admin,
    description:
      'Facultative : la couleur du territoire pendant cette durée, quand ce n’est pas la sienne. « Automatique » : il garde sa couleur par défaut. Pour changer de couleur sans changer de suzerain, ajoutez un second élément sous le même suzerain, à la date du changement.',
  },
}
