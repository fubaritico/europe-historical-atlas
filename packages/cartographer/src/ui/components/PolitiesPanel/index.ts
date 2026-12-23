/**
 * `{Polities}` — the panel's public face: the panel, the dialogues about a polity that stand beside it, and their props.
 * Its hooks and its children stay inside this folder (the dev's call, 2026-10-18: one entity per file, a folder per
 * component, a barrel as its boundary).
 */
export { PolitiesPanel } from './PolitiesPanel'
export { PolityDialogs } from './internal/PolityDialogs'
export type { PolitiesPanelProps } from './PolitiesPanel'
