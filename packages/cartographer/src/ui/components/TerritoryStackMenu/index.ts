/**
 * The stacking menu of a row of `{Territories}`, and its sibling for a row of `{Images}` (CARTO-708) — their public face: the menu and its props. Its placement and
 * dismissal hooks stay inside this folder (the dev's call, 2026-10-18: one entity per file, a folder per
 * component, a barrel as its boundary).
 */
export { TerritoryStackMenu } from './TerritoryStackMenu'
export type { TerritoryStackMenuProps } from './TerritoryStackMenu'
export { ImageStackMenu } from './internal/ImageStackMenu'
export type { ImageStackMenuProps } from './internal/ImageStackMenu'
