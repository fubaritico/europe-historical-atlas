import { hexToRgba, hsvaToHex, rgbaToHsva } from '@fubaritico/behaviors'

import { NO_COLOUR, isUncoloured } from '@europe-historical-atlas/core/data/yearFormat'

import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'
import type { HistoryStep } from '@europe-historical-atlas/core/editor/history'
import type { ColorValue, HsvaColor } from '@fubaritico/behaviors'

/*
 * A territory's colour between the file and the pickers — `#rrggbb`, `null` ("automatic", the palette's choice) or `none`
 * (« no colour », CARTO-445) on one side; HSVA, `null` or « no colour » on the other. Shared by the territory form and
 * the rail's swatch (2026-10-13), so the two cannot read or write a colour differently: the form holds the three
 * states (`formColour`, CARTO-484), the swatch a colour or "automatic" (`pickedColour`).
 */

/**
 * A territory's colour as the rail's swatch holds it, or `null` for "automatic" — and for a territory with no colour at all
 * (CARTO-445), which the swatch's picker is not given: it keeps that state itself (`recolouring`). The form shows the
 * three states ({@link formColour}).
 *
 * **A colour that does not read as hex is said, and opens as automatic.** It cannot come from the
 * readers (the schema takes `#rrggbb` only) nor from the picker; reaching it is a defect. Validating the
 * form then would write the palette's colour in its place — the one cost of not refusing to open.
 * @param territory - the territory
 * @returns the HSVA, or `null`
 */
export function pickedColour(territory: YearTerritory): HsvaColor | null {
  if (territory.colour === null || isUncoloured(territory.colour)) return null
  const rgba = hexToRgba(territory.colour)
  if (rgba === null) {
    console.error(
      `[Cartographer] "${territory.id}" has the colour "${territory.colour}", which is no hex.`
    )
    return null
  }
  return rgbaToHsva(rgba)
}

/**
 * A territory's colour as the form's field holds it (CARTO-484): its colour, `null` for "automatic", or « no colour » —
 * the people known by its name alone, the country whose history the atlas does not tell.
 * @param territory - the territory
 * @returns the picker's value
 */
export function formColour(territory: YearTerritory): ColorValue {
  return isUncoloured(territory.colour) ? NO_COLOUR : pickedColour(territory)
}

/**
 * The file's `#rrggbb` for a picked colour.
 *
 * **The alpha is set to opaque, and that is the format speaking, not a fallback**: a territory's colour has
 * no alpha channel — the atlas lays it over the relief itself — and the file's schema accepts six digits
 * only. The form never offers alpha, so this changes nothing a picker produced; it stops an eight-digit
 * hex, which the reader would refuse at the next open, from ever being written.
 * @param colour - the picked colour, `null` for "automatic", or « no colour »
 * @returns the lowercase six-digit hex, `null` — the file's own "the palette decides" — or the file's « no colour »
 */
export function toFileColour(colour: ColorValue): string | null {
  if (colour === null || colour === NO_COLOUR) return colour
  return hsvaToHex({ ...colour, a: 1 })
}

/** A recolouring ready for the document: the territory as it will be, and how the history names the step. */
export interface Recolouring {
  /** The territory, its colour replaced. */
  territory: YearTerritory
  /** The step — *"colour Reaume de France"*. */
  step: HistoryStep
}

/**
 * What a gesture in the swatch's picker asks of the document, or nothing.
 *
 * **A gesture that ends where it began is no step**: a click in the picker that lands on the same colour,
 * or "automatic" pressed on a territory that already has none, would otherwise put a row in `{History}` that
 * ‹ctrl+Z› takes back to no visible effect.
 *
 * **"Automatic" on a territory with no colour changes nothing** (CARTO-445): the swatch's picker is not given « no
 * colour », so it cannot tell the two apart — the uncoloured territory keeps its state until a colour is picked, or the
 * form's field changes it (CARTO-484).
 * @param territory - the territory aimed at
 * @param picked - where the gesture ended, or `null` for "automatic"
 * @param label - how the history names the step, in the page's language
 * @returns the recolouring, or `null` when the colour does not change
 */
export function recolouring(
  territory: YearTerritory,
  picked: HsvaColor | null,
  label: string
): Recolouring | null {
  if (picked === null && isUncoloured(territory.colour)) return null
  const colour = toFileColour(picked)
  if (colour === territory.colour) return null
  return {
    territory: { ...territory, colour },
    step: { kind: 'colour-territory', label },
  }
}
