/**
 * **The vassals' band** (ATLAS-398, the dev, 2026-11-09): a vassal's fill is drawn as a tribe's band is — Illustrator's
 * offset path inwards, a band from its outline to an inner offset, its plain colour deeper — but **regular** (no
 * undulation) and **thinner** than a tribe's.
 *
 * **Since ATLAS-597 (the dev, 2026-11-29) the band is a darker colour made from the fill's own**, no longer the colour
 * half transparent (*"instead of being semi-transparent it will be a darker colour, from the fill colour"*), and the
 * bands of vassals and sovereigns are thinner, regular, and a gradient. **The atlas's border between vassals is a
 * black line at a twentieth of its opacity** — the band parts them, the line only closes their edge; the Cartographer
 * still strokes its dotted hand.
 *
 * **Only the fill changes**: a vassal keeps its name and its picking — it is not a tribe, and nothing here
 * reads `data/tribes` but to leave a tribe to its own look (a vassal that is also a tribe stays a tribe).
 *
 * **The one home of the look, read by both applications**: the atlas's fill shader (`scene/political/fills/fillShader`,
 * its CPU mirror tested against {@link vassalBandShade}) and the Cartographer's band image
 * (`canvas/paint/vassalBands`) ask the same question of the same signed distance (`geo/signedDistance`), with **one
 * width, a constant here** — no setting in the atlas's panel (the dev, 2026-11-09: *"we don't do settings like that any
 * more — that was for starting the project"*), so the two applications cannot differ.
 *
 * **The sovereigns' band, a trial of the same evening, in the atlas only**: every filled polity is banded — a sovereign
 * at `SOVEREIGN_BAND_SHADE` over its own regular width, the realm together from afar. The Cartographer draws the vassals'
 * band alone until the trial is kept.
 */

import { clamp01 } from '../utils/math'

import { isUnfilled } from './tribes'

import type { HomageLevels } from './homageLevels'
import type { YearPolity } from './yearFormat'

/**
 * How dark a vassal's band is: what its fill colour is multiplied by inside the band — `1` would be no band. A first
 * value of ATLAS-597 was 0.8; 0.65 the same evening (*"more dark"*), then 0.75 once the shade was laid after the
 * blend and showed at its true strength (*"a little less strong"*).
 */
export const VASSAL_BAND_SHADE = 0.75

/**
 * How dark a sovereign's band is on its outline, as {@link VASSAL_BAND_SHADE}. 0.72 first, the fainter of the two; 0.6
 * when the dev asked for the kingdoms' gradient toward a dark colour (2026-11-29, ATLAS-597), 0.7 once it showed
 * (*"a little less strong"*) — a realm's edge reads
 * from afar, where its vassals wear its colour. Shown at every zoom; the vassals' comes with the zoom. The atlas only.
 */
export const SOVEREIGN_BAND_SHADE = 0.7

/**
 * The band's width, km — thinner than a tribe's 30 (the dev, 2026-11-09: *"thinner"*), and finer by ATLAS-597
 * (2026-11-29: *"affiner les bandes des vassaux et des suzerains"*; 10 before): the gradient runs out over 8 km, so
 * the band reads about half as wide as a plain one of 10 did. Read by both applications.
 */
export const VASSAL_BAND_WIDTH_KM = 8

/**
 * A sovereign's band width, km — wider than a vassal's, as in the trial of 2026-11-09 (*"deux fois plus petit que pour
 * les états souverains"*). 20 since the dev asked, on 2026-11-29, for the kingdoms' own gradient toward a dark colour:
 * at 16 it did not read on his screen. The atlas only, for the trial.
 */
export const SOVEREIGN_BAND_WIDTH_KM = 20

/**
 * How much a sovereign's band undulates: **not at all since ATLAS-597** (the dev, 2026-11-29, on the screen: *"they
 * must be regular"*), so its width is {@link SOVEREIGN_BAND_WIDTH_KM} everywhere, as a vassal's is its own. It was
 * the tribes' irregularity, 0.5, since the trial of 2026-11-09; the formula below is kept so a wave can come back by
 * this one number.
 */
export const SOVEREIGN_BAND_IRREGULARITY = 0

/** The undulation's wavelength, km — the tribes' `BAND_WAVE_KM`. */
export const SOVEREIGN_BAND_WAVE_KM = 150

/**
 * A sovereign's band width where the undulation reads `wave`: {@link SOVEREIGN_BAND_WIDTH_KM} at the crest, a third of it
 * in the trough — the tribes' proportions, scaled so the widest is today's width.
 * @param wave - the undulation at the point, `-1..1` (the tribes' `bandWave`)
 * @returns the width, km
 */
export function sovereignBandWidthKm(wave: number): number {
  return (
    (SOVEREIGN_BAND_WIDTH_KM * (1 + SOVEREIGN_BAND_IRREGULARITY * wave)) /
    (1 + SOVEREIGN_BAND_IRREGULARITY)
  )
}

/**
 * How deep a vassal's signed distance is computed, km — twice its band's width: deeper than this every point reads
 * `-VASSAL_BAND_REACH_KM`, past the band and so at full colour. It must exceed the width, or no point would read deeper
 * than the band; the smaller, the cheaper the distance (its edges are filed in buckets the size of the reach).
 */
export const VASSAL_BAND_REACH_KM = 2 * VASSAL_BAND_WIDTH_KM

/**
 * How deep the atlas's cut measures every filled polity, km — twice the widest band, the sovereigns' (the trial of
 * 2026-11-09): the vassals' own reach would clip a sovereign's band. The Cartographer, which draws the vassals' band alone,
 * keeps {@link VASSAL_BAND_REACH_KM} (review ARCH-003: twice the work for nothing).
 */
export const BAND_REACH_KM = 2 * SOVEREIGN_BAND_WIDTH_KM

/**
 * What an unmeasured fill's distances read, km — deeper than any band, so a polity cut with no band to measure wears its
 * colour whole (review ARCH-002: a sovereign wears a band since the trial, and a distance of nought would put the whole
 * of it in its band, with nothing said).
 */
export const UNMEASURED_BAND_KM = -1e6

/**
 * A polity's depth of homage when it wears the vassals' band, `0` otherwise — the one rule the fills' and the hatches'
 * depths are read with (review ARCH-005).
 * @param polityId - the polity, or none
 * @param banded - the ids of the polities wearing the band ({@link bandedVassalIds})
 * @param homage - the year's homage read as levels
 * @returns its depth, `0` for none
 */
export function bandDepthOf(
  polityId: string | undefined,
  banded: ReadonlySet<string>,
  homage: Pick<HomageLevels, 'chainOf'>
): number {
  return polityId !== undefined && banded.has(polityId) ? homage.chainOf(polityId).length - 1 : 0
}

/**
 * Whether a polity's fill wears the vassals' band: it owes homage (`suzerain` set — the definition `homageLevels`
 * reads) and is not a tribe, which keeps its own band (`tribeFeather`).
 * @param polity - the polity, its suzerain and rank at least
 * @returns `true` for a vassal that is not a tribe
 */
export function isBandedVassal(polity: Pick<YearPolity, 'suzerain' | 'rank'>): boolean {
  return polity.suzerain !== null && !isUnfilled(polity)
}

/**
 * The ids of every polity of a registry whose fill wears the band.
 * @param polities - the registry's polities
 * @returns the ids of the vassals that are not tribes
 */
export function bandedVassalIds(
  polities: readonly Pick<YearPolity, 'id' | 'suzerain' | 'rank'>[]
): Set<string> {
  return new Set(polities.filter(isBandedVassal).map((polity) => polity.id))
}

/**
 * Each region's band depth: its polity's depth in the homage chain when it wears the band, `0` otherwise — the atlas
 * reveals a vassal's band as it reveals its colour, between the display levels `depth − 1` and `depth`.
 * @param regions - the year's regions, each with the id of its polity, in the order the fills are laid
 * @param banded - the ids of the polities wearing the band ({@link bandedVassalIds})
 * @param homage - the year's homage read as levels
 * @returns one depth per region; `0` for a region of no polity, of a sovereign or of a tribe
 * @throws when a banded id names no polity of the year — `homage.chainOf`'s refusal, every id coming from the registry
 */
export function regionBandDepths(
  regions: readonly { readonly polityId?: string | undefined }[],
  banded: ReadonlySet<string>,
  homage: Pick<HomageLevels, 'chainOf'>
): number[] {
  return regions.map(({ polityId }) => bandDepthOf(polityId, banded, homage))
}

/**
 * What a vassal's colour is multiplied by at a signed distance from its outline — **a gradient** (ATLAS-597, the dev,
 * 2026-11-29, on the screen: *"the band should be a gradient"*): {@link VASSAL_BAND_SHADE} on the outline, lighter and
 * lighter inwards, `1` — its plain colour — from the width on.
 *
 * **Not cut at the outline**, unlike a tribe's band: a vassal is a fill, whose own edge stops the colour — the band
 * asks only how deep a point lies, and a point on the outline, or a hair past it by rounding, is at its darkest.
 * **A width of zero or less is no band**: only the outline itself is shaded, which no fill shows. A NaN distance or
 * width stays NaN, so a broken value shows rather than reading as a plausible shade.
 * @param signedKm - the distance to the vassal's outline, km, negative inside (`geo/signedDistance`)
 * @param widthKm - the band's width, km, positive — a negative one leaves no band inside the outline (only the ground
 *   past it would read the shade, and no vassal's vertex lies there)
 * @returns the multiplier of the colour, from {@link VASSAL_BAND_SHADE} to `1`
 */
export function vassalBandShade(signedKm: number, widthKm: number): number {
  if (Number.isNaN(signedKm) || Number.isNaN(widthKm)) return Number.NaN
  if (widthKm <= 0) return signedKm >= 0 ? VASSAL_BAND_SHADE : 1
  return VASSAL_BAND_SHADE + (1 - VASSAL_BAND_SHADE) * clamp01(-signedKm / widthKm)
}
