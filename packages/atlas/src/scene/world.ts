/**
 * The size of the world the map is laid in, which every other dimension follows from.
 */

import reliefMeta from '../../public/heightmaps/europe-dem-z6-1920.json'

/**
 * World units a degree of longitude spans: the scale the map was tuned at — 12 units across the 123.75° of the frame
 * until 2026-12-17 — kept, so the camera, the margins, the names, the icons and the lines keep their look on any frame.
 */
export const WORLD_UNITS_PER_DEGREE = 12 / 123.75

/**
 * World-space width of the map plane on X, which every other dimension follows from: the frame's width in degrees
 * (`heightmaps/europe-dem-z6-1920.json`, its north-west and south-east corners) at {@link WORLD_UNITS_PER_DEGREE} —
 * the dev, 2026-12-17: everything recomputed from the frame. 8.64 on the frame cut that day.
 */
export const WORLD_WIDTH = (reliefMeta.bbox.east - reliefMeta.bbox.west) * WORLD_UNITS_PER_DEGREE
