/**
 * `{Territories}` — the panel's public face: the panel, the dialogues about a territory that stand beside it, and their props.
 * Its hooks and its children stay inside this folder (the dev's call, 2026-10-18: one entity per file, a folder per
 * component, a barrel as its boundary).
 */
export { TerritoriesPanel } from './TerritoriesPanel'
export { TerritoryDialogs } from './internal/TerritoryDialogs'
export type { TerritoriesPanelProps } from './TerritoriesPanel'
