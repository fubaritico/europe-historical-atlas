/**
 * The banner's settings (ATLAS-611): the numbers the dev tunes on his map, in one place — its height on screen, its
 * size by degree, its mast's share, its letters, its lights. The finials' own scales stay with them
 * (`meshes/finials`), the model's measures with the model (`meshes/bannerModel`).
 */

import type { IconLighting } from '../events/icons/light/lighting'
import type { BannerDegree } from '@europe-historical-atlas/core/data/bannerName'

/**
 * How tall the empire's banner stands on screen, in pixels — the first value, to tune once seen on the map (the dev,
 * 2026-12-01: *"we'll set the size once it is shown"*).
 */
export const BANNER_SCREEN_HEIGHT = 150

/**
 * How tall each degree's mast stands beside the empire's, which is 1 — its finial over it at its own height — **the order of the ranks' scale** (the
 * dev, 2026-12-01: kept for the sizes, whatever the finial).
 */
export const BANNER_SIZES: Readonly<Record<BannerDegree, number>> = {
  6: 1,
  5: 0.88,
  4: 0.84,
  3: 0.8,
  2: 0.58,
  1: 0.52,
}

/**
 * The mast's share of a banner's height on screen at its degree's size (`BANNER_SIZES`): the banner is sized by its
 * mast, its finial standing over it at its own height (the dev, 2026-12-01) — about the empire's banner's share.
 */
export const MAST_SHARE = 0.85

/**
 * The name's letters on screen, in CSS pixels — **one size for every banner**, whatever its degree and however its name
 * is laid (the dev, 2026-12-01: « pourquoi ça fait une taille différente de texte sur le nom principal »; « le texte
 * doit avoir une taille minimum »). The degree shows in the mast, the cloth and the finial, never in the letters.
 */
export const NAME_LETTER_PX = 14

/** The title's capitals on screen, in CSS pixels, over the name: one size for every banner. */
export const TITLE_LETTER_PX = 8

/**
 * The cloth of a people known by its name alone, whose colour is « none » (`yearFormat.NO_COLOUR`): undyed linen, near
 * the bare land it is written on (ATLAS-815). Before it the cloth kept the colour of the banner shown last.
 */
export const UNCOLOURED_CLOTH = '#b3a684'

/**
 * The banner's own lights (the dev, 2026-12-01: *"the banners should have their own lighting, it is dark"*): the
 * icons' rig made brighter — a key and a sky that light its faces, a counter-light from the camera itself, as the
 * buildings have — in the overlay's scene, so they light the banner alone. First values, to tune on sight.
 */
export const BANNER_LIGHTING: IconLighting = {
  rim: 3,
  key: 2.6,
  sky: 1.1,
  counter: 1,
  counterFrom: [0, 1, 10],
}
