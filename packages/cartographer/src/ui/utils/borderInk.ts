import { hexToRgba, hsvaToHex, rgbaToHsva } from '@fubaritico/behaviors'

import type { HsvaColor } from '@fubaritico/behaviors'

/*
 * A border's ink and weight between the file and the chrome (CARTO-665) — `{Line}` sets them, `{Overrides}` lists them.
 */

/** The word each weight the author may give is named by in the messages (`weightName`, `weightButton`). */
const WEIGHT_KEYS: ReadonlyMap<number, string> = new Map([
  [0.5, 'thin'],
  [1, 'normal'],
  [1.5, 'heavy'],
  [2, 'veryHeavy'],
])

/**
 * The key a weight is worded by: `auto` for the rule's, its step's word, or the number itself for a weight no button
 * offers — written by hand in the file, worded `×1.25` rather than refused.
 * @param weight - the multiplier, or `null` for the rule's
 * @returns the key
 */
export function weightKey(weight: number | null): string {
  if (weight === null) return 'auto'
  return WEIGHT_KEYS.get(weight) ?? String(weight)
}

/**
 * A stored ink as the picker holds it.
 *
 * **An ink that does not read as hex is said, and shows as automatic.** The schema takes `#rrggbb` only, so it cannot
 * come from a file; reaching it is a defect — the same answer as a territory's colour (`territoryColourValue.pickedColour`).
 * @param ink - the stored `#rrggbb`, or `null`
 * @returns the HSVA, or `null` for automatic
 */
export function inkToPicker(ink: string | null): HsvaColor | null {
  if (ink === null) return null
  const rgba = hexToRgba(ink)
  if (rgba === null) {
    console.error(`[Cartographer] a border carries the ink "${ink}", which is no hex.`)
    return null
  }
  return rgbaToHsva(rgba)
}

/**
 * The file's `#rrggbb` for a picked ink — opaque: a border's ink has no alpha in the format.
 * @param picked - the picked colour, or `null` for automatic
 * @returns the lowercase six-digit hex, or `null`
 */
export function pickerToInk(picked: HsvaColor | null): string | null {
  return picked === null ? null : hsvaToHex({ ...picked, a: 1 })
}
