import { TRIBE_4_ROUND_KM } from '../data/tribes'

/**
 * A tribe's **limit** — how its colour meets the edge of its ground, with no stroke (ATLAS-258, the dev's option A of
 * 2026-10-18: the dashed outline *« ça fonctionne pas. C'est pas beau »*; a people's limit is vague).
 *
 * **The default since 2026-11-02 is the band** (ATLAS-344): Illustrator's offset path inwards — half the colour from the
 * outline — from its bare rim, when it has one (`innerKm`, since 2026-12-29) — to an inner offset whose width undulates
 * ({@link bandWidthKm}), the full colour deeper, no fade. The dev: *"we
 * have created a cartographic language — the notion of uncertainty is well represented"*. It stays inside the outline,
 * so no neighbour's ground is measured for it.
 *
 * **Before it, one ramp in two placements**, the dev's *« Essayons les deux »*, kept as choices:
 * - **inset** — full colour `widthKm` inside the outline, nothing at the outline: it fades out before the edge;
 * - **outset** — full colour at the outline, nothing `widthKm` outside: it spills past the edge and fades.
 *
 * **The one home of the look, read by both applications** — the atlas's shader and the Cartographer's alpha
 * image ask this module the same question with the same signed distance (`geo/signedDistance`), so the two
 * cannot drift — as long as both read the default. **The trial is the atlas's alone** (ARCH-004): its dev
 * panel overrides mode and width live, and the Cartographer, which has no such panel, keeps following
 * {@link TRIBE_FEATHER}. While a trial value differs, the two applications differ; **the value the dev
 * chooses is copied into `TRIBE_FEATHER`**, which is what restores the parity.
 *
 * **Written as one formula**: `ease((shift − d) / w)`, the shift `0` for inset and `w` for outset, the ease a
 * smoothstep — so a shader gets the same curve from GLSL's own `smoothstep(0, 1, t)` and a `shift` uniform
 * computed here, never a second copy of the mode's meaning.
 */

/**
 * How a tribe meets its limit: a fade inside or outside the outline — or, since 2026-11-02, **the band** — or, for an
 * outlined tribe, **the band inside out** (`outlined`, CARTO-439: full at the limit, half further in, nothing at the
 * heart): Illustrator's
 * offset path drawn inwards (the dev: *"the shape drawn, and inside it an inner offset; the full colour, and the
 * offset band at half"*), two flat tones and no fade. Nothing spills past the outline in `inset` or `band`, so no
 * neighbour's ground is ever measured — what made the Kimek-Kipchak cost 5 s on the dev's 1100. Since 2026-11-15 the band
 * is a confederation's, and a tribe's is **the margin** (`margin`, CARTO-447): bare along the limit, half further in,
 * full at the heart.
 */
export type FeatherMode = 'band' | 'inset' | 'outset' | 'outlined' | 'margin'

/** The placements, in the order a dev-panel dropdown lists them — the band, the default, first. */
export const FEATHER_MODES: readonly FeatherMode[] = ['band', 'inset', 'outset']

/** The band's share of the full colour, between the outline — its bare rim, when it has one — and the inner offset (the dev, 2026-11-02: "half"). */
export const BAND_SHARE = 0.5

/** How a tribe's edge dissolves. */
export interface TribeFeather {
  /** Inside or outside the outline. */
  mode: FeatherMode
  /** How wide the fade is, in kilometres on the ground — the band's mean width. */
  widthKm: number
  /**
   * How much the band's width undulates along the outline, `0` even, `1` from nothing to twice the mean (the dev,
   * 2026-11-02: *"sometimes wider, sometimes thicker, to show the variation"*). The band only; a fade ignores it.
   * **Absent, the band is even** — what it means, not a value standing in for one that failed to arrive.
   */
  irregularity?: number
  /** The undulation's wavelength, in kilometres on the ground — roughly; a decoration. Absent: {@link BAND_WAVE_KM}. */
  waveKm?: number
  /**
   * The rim, in kilometres inside the outline — full colour for an outlined tribe (CARTO-439), bare for a tribe's margin
   * (CARTO-447) and for the band (2026-12-29); `widthKm` is then where the half colour stops. Undulates as the band does. **Absent: no rim**, what every other mode means.
   */
  innerKm?: number
  /**
   * The length the inner limit's corners are rounded over, km (`geo/roundedDistance`) — tribe 4's. **Absent:
   * the outline's own corners**, what every other look means.
   */
  roundKm?: number
}

/** The look of a style every width of which is written down, its rounding aside. */
export type FixedFeather = Readonly<
  Required<Pick<TribeFeather, 'mode' | 'widthKm' | 'irregularity' | 'waveKm' | 'innerKm'>>
>

/** The undulation's wavelength when a feather names none, km — and the default's. */
export const BAND_WAVE_KM = 150

/**
 * **The default: the band, 30 km on average, undulating by half over about 150 km** (the dev, 2026-11-02). **Before it,
 * inset at 30 km — the dev's call of 2026-10-18**, on seeing the first fade in the atlas, and what follows measured it:
 * *« il faudrait que le dégradé du flou soit deux fois plus étalé »*, twice Claude's 15 km.
 *
 * What it costs, measured on the thirteen tribes of 1100 by their deepest point (the farthest any of their
 * ground lies from their outline): 22 km for the Semigallians and 26 for the Curonians, the two narrowest,
 * 44 to 89 for the other Baltic peoples, 51 to 148 for the Vlachs, the Pechenegs, the Cumans and the Khazars.
 * In inset a tribe is at full colour only deeper than the width, so at 30 km those two never reach it — they
 * peak at 0.83 and 0.95 — while the others keep 12 % (the Obotrites) to 69 % (the Khazars) of their ground at full colour. Claude's 15 km, the first default, kept every
 * tribe at full colour somewhere; the dev chose the softer edge. Inset first because then a tribe's colour
 * never lies on a neighbour's; outset is the trial's other half.
 *
 * At 30 km the fade spans about five DEM cells at the Baltic's latitude (6 km a cell) and four at 45°N — the
 * atlas has several vertices across it, and the Cartographer several backdrop pixels.
 */
export const TRIBE_FEATHER: FixedFeather = {
  mode: 'band',
  widthKm: 30,
  irregularity: 0.5,
  waveKm: BAND_WAVE_KM,
  // Bare along the limit, as wide as a tribe's: two peoples side by side never touch (the dev, 2026-12-29).
  innerKm: 3,
}

/**
 * **An outlined tribe** (CARTO-439, the dev, 2026-11-13): the colour full from its outline to 10 km inside, half from 10
 * to 20 km, nothing deeper — the band turned inside out, its two limits undulating as the band's does. 15 and 30 km the
 * first evening; *« 10 km, 10 km »* on seeing it in the atlas.
 */
export const TRIBE_OUTLINED_FEATHER: FixedFeather = {
  mode: 'outlined',
  widthKm: 20,
  innerKm: 10,
  irregularity: 0.5,
  waveKm: BAND_WAVE_KM,
}

/**
 * **A distant country** (CARTO-447, the dev, 2026-11-15): the outlined tribe's look, its bands *« un petit peu plus
 * larges »* — full from its outline to 15 km inside, half from 15 to 30 km, nothing deeper — and **even**: *« les deux
 * couleurs de bord… pas irrégulières »*. Its wavelength stays the outlined tribe's: the atlas's shader lays the two by one
 * rim, their widths and irregularities mixed by the style.
 */
export const TRIBE_DISTANT_FEATHER: FixedFeather = {
  mode: 'outlined',
  widthKm: 30,
  innerKm: 15,
  irregularity: 0,
  waveKm: BAND_WAVE_KM,
}

/**
 * **A tribe** (CARTO-447, the dev, 2026-11-15): from its outline inward, 3 km bare, 14 km at half its colour, then its
 * colour full — both limits undulating as the band's do. 7 km bare and 7 at half the first evening; on seeing them, the
 * half band *« plus épaisse »*, 14, and the bare one *« disons à 3, ou 2,5 km »*: 3.
 */
export const TRIBE_MARGIN_FEATHER: FixedFeather = {
  mode: 'margin',
  widthKm: 17,
  innerKm: 3,
  irregularity: 0.5,
  waveKm: BAND_WAVE_KM,
}

/**
 * **Tribe 4** (the dev, 2026-12-27, CARTO-808): tribe 2's margin, wider and from thin to thick along one very long wave —
 * 6 km bare on average, half its colour to 40 km, full deeper —, its heart of colour rounded over
 * {@link TRIBE_4_ROUND_KM}. A first trial, two waves to 160 km, was *« trop de variations … on comprend pas »*. A people
 * too narrow for a heart is at half colour throughout: what is known of its ground. **The bare margin stays under
 * `geo/roundedDistance.KEPT_EDGE_KM`**, or the rounding would eat into it.
 */
export const TRIBE_WIDE_FEATHER: FixedFeather & Readonly<Required<Pick<TribeFeather, 'roundKm'>>> =
  {
    mode: 'margin',
    widthKm: 40,
    irregularity: 0.6,
    waveKm: 500,
    innerKm: 6,
    roundKm: TRIBE_4_ROUND_KM,
  }

/**
 * The farthest a fade may reach, in kilometres — the most the dev panel's width slider allows, and so how
 * far from its outline a tribe's signed distance is worth computing and how far past it the atlas's mesh and
 * the Cartographer's image extend.
 */
export const TRIBE_FEATHER_REACH_KM = 60

/**
 * Kilometres across one unit of the frame's `u` and `v` — about the width of the atlas's frame at 50° N (124° of
 * longitude). **Only the undulation reads it**, a decoration: being a little off moves where the band widens, never
 * whether the drawing is right.
 */
export const BAND_KM_PER_UNIT = 8000

/**
 * The band's undulation at a point of the frame, `-1..1`: three waves of three directions and lengths around
 * `waveKm`, summed — smooth, fixed (the same map at each opening), and with no visible repeat. **Written again in GLSL**
 * by the atlas's tribe shader, term for term (`BAND_WAVE_GLSL`); the atlas's test compares the two at fixed points.
 * @param u - across the frame, `0..1`
 * @param v - down the frame, `0..1`
 * @param waveKm - the wavelength, km
 * @returns the undulation
 */
export function bandWave(u: number, v: number, waveKm: number): number {
  const k = (2 * Math.PI) / Math.max(1, waveKm)
  const x = u * BAND_KM_PER_UNIT
  const y = v * BAND_KM_PER_UNIT
  return (
    (Math.sin(k * (0.83 * x + 0.56 * y) + 1.3) +
      Math.sin(1.37 * k * (-0.41 * x + 0.91 * y) + 4.1) +
      Math.sin(0.71 * k * (0.97 * x - 0.24 * y) + 2.7)) /
    3
  )
}

/**
 * The band's width at a point: the mean width, undulating by the irregularity, never below nought nor past the reach
 * the distances are computed to.
 * @param feather - the width, the irregularity and the wavelength
 * @param u - across the frame, `0..1`
 * @param v - down the frame, `0..1`
 * @returns the width there, km
 */
export function bandWidthKm(feather: TribeFeather, u: number, v: number): number {
  return undulatedKm(feather.widthKm, feather, u, v)
}

/**
 * The rim at a point — the outlined tribe's or the margin's: {@link TribeFeather.innerKm}, undulating by the same wave as the width, so the
 * two limits move together.
 * @param feather - the rim, the irregularity and the wavelength
 * @param u - across the frame, `0..1`
 * @param v - down the frame, `0..1`
 * @returns the rim there, km — `0` with no rim
 */
export function rimWidthKm(feather: TribeFeather, u: number, v: number): number {
  return undulatedKm(feather.innerKm ?? 0, feather, u, v)
}

/**
 * A width at a point: undulating by the feather's irregularity, never below nought nor past the reach.
 * @param km - the mean width
 * @param feather - the irregularity and the wavelength
 * @param u - across the frame, `0..1`
 * @param v - down the frame, `0..1`
 * @returns the width there, km
 */
function undulatedKm(km: number, feather: TribeFeather, u: number, v: number): number {
  const irregularity = feather.irregularity ?? 0
  if (irregularity === 0) return Math.min(TRIBE_FEATHER_REACH_KM, Math.max(0, km))
  const width = km * (1 + irregularity * bandWave(u, v, feather.waveKm ?? BAND_WAVE_KM))
  return Math.min(TRIBE_FEATHER_REACH_KM, Math.max(0, width))
}

/**
 * How deep a tribe's signed distance must be computed for its limit to be drawn right: the band's widest where it
 * undulates, the fade's width otherwise — never past {@link TRIBE_FEATHER_REACH_KM}. **The one place this is worked
 * out**: {@link bandWidthKm} never returns more (its test holds the two together).
 * @param feather - the mode, the width and the undulation
 * @returns the depth, km
 */
export function featherReachKm(feather: TribeFeather): number {
  const widest = isBanded(feather.mode)
    ? feather.widthKm * (1 + (feather.irregularity ?? 0))
    : feather.widthKm
  return Math.min(TRIBE_FEATHER_REACH_KM, Math.max(0, widest))
}

/**
 * The shift of a mode: how far outside the outline the ramp is full, in kilometres.
 * @param mode - inside or outside the outline
 * @param widthKm - the fade's width
 * @returns `widthKm` for outset, `0` for inset and the band, which stay inside
 */
export function featherShiftKm(mode: FeatherMode, widthKm: number): number {
  return mode === 'outset' ? widthKm : 0
}

/**
 * A banded mode's flat tone at a distance — nothing on or past the outline. **The band**: nothing within
 * the rim, half the colour to the width, the full colour deeper. **The outlined tribe**, the band inside out (CARTO-439): full within the rim, half to
 * the width, nothing deeper. **The tribe's margin** (CARTO-447): nothing within the rim, half to the width, full deeper.
 * @param signedKm - the distance to the outline in km, negative inside
 * @param widthKm - the width, km
 * @param mode - the band, the outlined tribe or the margin
 * @param innerKm - the rim: the outlined tribe's full, the band's and the margin's bare, km
 * @returns the opacity: `0`, {@link BAND_SHARE} or `1`
 */
function flatTone(signedKm: number, widthKm: number, mode: FeatherMode, innerKm: number): number {
  if (signedKm >= 0) return 0
  const depth = -signedKm
  if (mode === 'band' || mode === 'margin')
    return depth < innerKm ? 0 : depth < widthKm ? BAND_SHARE : 1
  return depth < innerKm ? 1 : depth < widthKm ? BAND_SHARE : 0
}

/**
 * Whether a mode is drawn in flat tones at undulating widths — the band, the outlined tribe or the margin — rather than a
 * fade.
 * @param mode - the mode
 * @returns `true` for the band, the outlined tribe and the margin
 */
export function isBanded(mode: FeatherMode): boolean {
  return mode === 'band' || mode === 'outlined' || mode === 'margin'
}

/**
 * The colour's opacity at a signed distance from a tribe's outline.
 *
 * **A width of zero or less is a hard edge**: full inside (and on the outline in outset), nothing outside.
 * A NaN distance or width stays NaN, so a broken value shows rather than reading as a plausible opacity. **The band**
 * is no fade: {@link BAND_SHARE} from the outline, or from its bare rim, to the width inside it, `1` deeper, `0` within the rim, on
 * the outline and past it.
 * @param signedKm - the distance to the outline in km, negative inside (`geo/signedDistance`)
 * @param widthKm - the fade's width in km
 * @param mode - inside or outside the outline
 * @param innerKm - the rim of the outlined tribe (full), of the band and of the margin (bare), km; a fade ignores it
 * @returns the opacity, `0..1`
 */
export function featherOpacity(
  signedKm: number,
  widthKm: number,
  mode: FeatherMode,
  innerKm = 0
): number {
  if (Number.isNaN(signedKm) || Number.isNaN(widthKm)) return Number.NaN
  if (isBanded(mode)) return flatTone(signedKm, widthKm, mode, innerKm)
  if (widthKm <= 0) return (mode === 'outset' ? signedKm <= 0 : signedKm < 0) ? 1 : 0
  const t = Math.min(1, Math.max(0, (featherShiftKm(mode, widthKm) - signedKm) / widthKm))
  return t * t * (3 - 2 * t)
}

/**
 * How far from the other territories' ground the cut needs their signed distance, in km — a little over a DEM
 * cell's diagonal at the map's south edge, so a triangle or a pixel straddling a neighbour's outline has its
 * true distance at both ends and the cut falls on the outline, not a cell off it.
 */
export const CLAIM_CUT_REACH_KM = 20

/** What decides a tribe's opacity at one point. */
export interface TribePoint {
  /** The signed distance to the tribe's own outline, km, negative inside (`geo/signedDistance`). */
  signedKm: number
  /** The signed distance to every other territory's ground, km, negative inside any of it (`unionDistanceField`). */
  claimedKm: number
  /** Whether the point is land. */
  land: boolean
}

/**
 * How far past its outline a point must lie to count as beyond it, in km — a millimetre: the atlas's shader
 * cuts at the same threshold (`step(BEYOND_OUTLINE_KM, d)`, its GLSL written from this constant), so a vertex
 * on the outline whose interpolated distance drifts a hair above zero is still read as on it, and the two
 * applications cut at the same place.
 */
export const BEYOND_OUTLINE_KM = 1e-6

/**
 * A tribe's opacity at a point: the ramp, **cut beyond its outline wherever the ground is another territory's
 * or the sea** (the dev, 2026-10-18: *« si ça déborde, c'est pas bon »* — a tribe's colour never covers
 * another territory's ground, sovereign or not).
 *
 * Inside its own outline the tribe is coloured as a fill would be — lakes included, as a fill paints them;
 * beyond it, an outset fade lies only on land nobody claims, as a fill never paints the sea. Inset never
 * reaches beyond the outline, so the cut changes nothing there.
 * @param at - the distances and the land at the point
 * @param feather - inset or outset, and the width
 * @returns the opacity, `0..1`; NaN when the distance or the width is NaN, or a neighbour's distance is NaN
 *   where it is read
 */
export function tribeOpacity(at: TribePoint, feather: TribeFeather): number {
  return tribeOpacityAt(at.signedKm, feather, () => at)
}

/**
 * A feather's widths at a point: undulating for a banded mode, the mean widths for a fade or a point not given.
 * @param feather - the mode, the widths and the undulation
 * @param at - where the point is in the frame, or `undefined`
 * @param at.u - across the frame, `0..1`
 * @param at.v - down the frame, `0..1`
 * @returns the width and the rim, km
 */
function widthsAt(
  feather: TribeFeather,
  at: { readonly u: number; readonly v: number } | undefined
): { width: number; inner: number } {
  if (!isBanded(feather.mode) || at === undefined) {
    return { width: feather.widthKm, inner: feather.innerKm ?? 0 }
  }
  return { width: bandWidthKm(feather, at.u, at.v), inner: rimWidthKm(feather, at.u, at.v) }
}

/**
 * {@link tribeOpacity}, asking for the neighbours' distance and the land **only where they decide**: beyond
 * the outline, where the ramp is not already nothing — so in inset never, and in outset only within the
 * width past the outline (QUAL-003: a raster measures them once per pixel, and most pixels do not need them).
 * @param signedKm - the distance to the tribe's own outline, km, negative inside
 * @param feather - the people's look — a confederation's band, an outlined tribe's rim, a tribe's margin — or a fade,
 *   inset or outset, and the width
 * @param beyond - the neighbours' distance and the land at the point, asked for at most once
 * @param at - where the point is in the frame, for the band's undulating width; without it, the mean width
 * @param at.u - across the frame, `0..1`
 * @param at.v - down the frame, `0..1`
 * @returns the opacity, as {@link tribeOpacity}'s
 */
export function tribeOpacityAt(
  signedKm: number,
  feather: TribeFeather,
  beyond: () => Pick<TribePoint, 'claimedKm' | 'land'>,
  at?: { readonly u: number; readonly v: number }
): number {
  const { width, inner } = widthsAt(feather, at)
  const ramp = featherOpacity(signedKm, width, feather.mode, inner)
  if (Number.isNaN(ramp) || !(signedKm >= BEYOND_OUTLINE_KM) || ramp === 0) return ramp
  const { claimedKm, land } = beyond()
  if (Number.isNaN(claimedKm)) return Number.NaN
  return claimedKm < 0 || !land ? 0 : ramp
}
