/**
 * How the borders look, the one definition the atlas and the Cartographer both read (CARTO-602).
 *
 * **Why it lives in `core`**, as `riverDisplay` does: the dev, 2026-11-30, *"il faut appliquer exactement les mêmes
 * règles de bord, de bande, de remplissage, de frontières dans le cartographeur"*. Two applications drawing the same
 * borders from two sets of numbers drift; one module both import cannot. The atlas's panel may still move its own
 * copy of the states' and the frontier's values while the dev tunes on screen; what it opens with is this.
 *
 * Three strokes, as the atlas draws them at its closest zoom:
 * - **between states** — a limit against another lineage (`sovereign` in `borderHands`): a cream core inside a brown
 *   casing, faint;
 * - **between vassals** — a vassal against its lord or against a peer under that lord: one thin black line, barely
 *   there, the bands parting them;
 * - **the frontier** — against ground nobody claims: one brown stroke.
 *
 * Widths are in screen (CSS) pixels.
 */

/** A border between states. */
export interface StateBorderDisplay {
  /** The core's colour. */
  readonly coreColor: string
  /** The core's width. */
  readonly coreWidth: number
  /** The casing's colour, drawn beneath the core and showing either side of it. */
  readonly edgeColor: string
  /** The casing's width. */
  readonly edgeWidth: number
  /** The opacity of the core and its casing. */
  readonly opacity: number
}

/** A single stroke: a border between vassals, or the frontier. */
export interface LineDisplay {
  /** The stroke's colour. */
  readonly color: string
  /** The stroke's width. */
  readonly width: number
  /** The stroke's opacity. */
  readonly opacity: number
}

/** The three strokes of the political line work. */
export interface BorderDisplay {
  /** Between states. */
  readonly state: StateBorderDisplay
  /** Between vassals. */
  readonly vassal: LineDisplay
  /** Against unclaimed ground. */
  readonly frontier: LineDisplay
}

/**
 * The borders' look, as both applications open it. The values are the dev's, set on his screen in the atlas:
 * - the states' opacity — 0.9 until ATLAS-597, then *"a transparency on the borders between suzerains / states"*: 0.6,
 *   then *"more transparency"* twice, 0.4 and 0.25 (2026-11-29);
 * - the vassals' line — white at 75 %, black at 50, 25 and 12.5 %, none, then *"put the vassals' borders back,
 *   opacity 0.05"* (2026-11-29), then *"0.05 zoomed out and 0.1 zoomed in"* (2026-12-01): `opacity` is the close-up
 *   one, {@link VASSAL_BORDER_FAR_OPACITY} the one seen from afar;
 * - the frontier — thinned twice on sight, *"le trait marron, il est trop épais en zoomé"* (2026-10-29).
 */
export const BORDER_DISPLAY: BorderDisplay = {
  state: {
    coreColor: '#f3e7cd',
    coreWidth: 2,
    edgeColor: '#5c3a2e',
    edgeWidth: 4,
    opacity: 0.25,
  },
  vassal: { color: '#000000', width: 1, opacity: 0.1 },
  frontier: { color: '#5c3a2e', width: 1, opacity: 0.75 },
}

/**
 * The vassals' line seen from afar (the dev, 2026-12-01: *"0.05 dézoomé et 0.1 zoomé"*): the atlas eases it to
 * `BORDER_DISPLAY.vassal.opacity` as the camera nears. The Cartographer, which shows the map close up, keeps the
 * close-up one.
 */
export const VASSAL_BORDER_FAR_OPACITY = 0.05
