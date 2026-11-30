/**
 * The stills of the map a story can be laid over, chosen in the toolbar (« Fond de carte »). Taken by the dev from the
 * atlas, interface hidden, at several levels of zoom (2026-11-30: *« des choses peuvent ressortir moins bien selon le
 * degré de zoom »*) — so a piece of the interface is judged over the colours and names it will really meet. Served
 * from `assets/` (`staticDirs`); JPEG, 1920 × 959.
 */
export const MAP_STILLS = {
  'map-1200-hre-zoom-1': 'Saint-Empire, 1200, zoom 1',
  'map-1200-hre-zoom-2': 'Saint-Empire, 1200, zoom 2',
  'map-1200-hre-zoom-3': 'Saint-Empire, 1200, zoom 3',
  'map-1200-byzance-zoom-1': 'Byzance, 1200, zoom 1',
  'map-1100': '1100, vue d’ensemble',
  none: 'Parchemin seul',
} as const

/** The name of a still, or `none` for the bare parchment. */
export type MapStill = keyof typeof MAP_STILLS

/** The still a story opens on: the one the atlas opens nearest to, the Empire seen from afar. */
export const DEFAULT_MAP_STILL: MapStill = 'map-1200-hre-zoom-1'

/**
 * The parchment under the stills, the colour of the map's sea — a copy of the atlas's `app/viewport.PARCHMENT`, which
 * its `exports` do not open (review ARCH-002); only a backdrop of the workshop rests on it.
 */
const PARCHMENT = '#efe6d2'

/**
 * Whether a value from the toolbar names a still.
 * @param value - the toolbar's value, whatever it holds
 * @returns `true` when it is one of {@link MAP_STILLS}
 */
export function isMapStill(value: unknown): value is MapStill {
  return typeof value === 'string' && Object.hasOwn(MAP_STILLS, value)
}

/**
 * The CSS background of a still, the parchment under it.
 * @param still - the still to show
 * @returns a `background` shorthand
 */
export function mapStillBackground(still: MapStill): string {
  return still === 'none'
    ? PARCHMENT
    : `center / cover no-repeat url("./${still}.jpg"), ${PARCHMENT}`
}
