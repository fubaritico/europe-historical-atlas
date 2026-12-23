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
 * The colour a territory is drawn in, the same on every map (CMS-796; the dev, 2026-12-23), picked with the design
 * system's colour field, as in the Cartographer. Optional: empty, the maps choose; « Aucune », it is drawn unfilled.
 */
export const colourField: TextField = {
  name: 'colour',
  type: 'text',
  label: 'Couleur',
  admin: {
    description:
      'La couleur de ce territoire sur les cartes, la même d’une carte à l’autre. Elle se synchronise dans le Cartographe.',
    components: { Field: '/components/ColourField/ColourField#ColourField' },
  },
  validate: (value: string | null | undefined) => validateColour(value),
}
