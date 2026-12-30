import type { ClipboardContent } from '@europe-historical-atlas/core/editor/clipboard'
import type { StateCreator } from 'zustand'

/**
 * What the chrome reads of the clipboard, and the two requests a territory's context menu makes of it (CARTO-345, the dev,
 * 2026-11-05: Copy and Paste the sheet in the menu of a territory, *"to understand that it is what one does"*).
 *
 * **The clipboard itself stays at the root** (`state/heldClipboard.ts`, kept in the tab): this slice holds what it
 * holds, said, so a panel deep in `{Territories}` can light a command without being handed the clipboard; and the
 * requests, a counter and a territory, which the root answers — the copy goes through the one ‹cmd+C›.
 */

/** What the clipboard holds, as the menus name it. */
export type HeldSummary =
  /** Territories, by name, and the map they came from. */
  | { kind: 'territories'; names: readonly string[]; map: string }
  /** Points of a territory, and the map they came from. */
  | { kind: 'points'; territory: string; map: string }
  /** A territory's sheet alone, by its name, and the map it came from. */
  | { kind: 'sheet'; territory: string; map: string }

/**
 * What a clipboard holds, as the menus name it — the one summary the root mirrors into the store and Édition reads.
 * @param content - the clipboard's content, or `null`
 * @returns the summary, or `null` for an empty clipboard
 */
export function summariseClipboard(content: ClipboardContent | null): HeldSummary | null {
  if (content === null) return null
  if (content.kind === 'territories') {
    return {
      kind: 'territories',
      names: content.territories.map((copied) => copied.territory.name),
      map: content.map,
    }
  }
  if (content.kind === 'sheet')
    return { kind: 'sheet', territory: content.territory.name, map: content.map }
  return { kind: 'points', territory: content.territory, map: content.map }
}

/** The slice's state. */
export interface ClipboardState {
  /** What the clipboard holds, or `null` when it is empty — mirrored by the root on each change. */
  held: HeldSummary | null
  /**
   * The last copy a territory's menu asked for — the territory whole, or its sheet alone — a new object each time so asking
   * twice is two copies; `null` until one is. The root selects the territory, then copies as ‹cmd+C› or ‹shift+cmd+C›.
   */
  copyAsked: { territory: string; what: 'all' | 'sheet' } | null
  /** The last paste a territory's menu asked for, onto it — a new object each time; the root pastes as ‹cmd+V›. */
  pasteAsked: { territory: string } | null
  /** The territory whose sheet's paste dialogue is open, or `null`. */
  sheetPasteFor: string | null
}

/** The slice's actions. */
export interface ClipboardActions {
  /**
   * Mirror what the clipboard holds — the root calls it at each change.
   * @param held - the summary, or `null` for an empty clipboard
   */
  setHeld: (held: HeldSummary | null) => void
  /**
   * Ask the root to copy a territory — its menu's « Copier » or « Copier la fiche ».
   * @param territory - the territory's id
   * @param what - the territory whole, or its sheet alone
   */
  askCopy: (territory: string, what: 'all' | 'sheet') => void
  /**
   * Ask the root to paste onto a territory — its menu's « Coller … ».
   * @param territory - the territory's id
   */
  askPaste: (territory: string) => void
  /**
   * Open the sheet's paste dialogue onto a territory — its menu's, or Édition's, « Coller la fiche… ».
   * @param territory - the territory's id
   */
  askSheetPaste: (territory: string) => void
  /** Close the sheet's paste dialogue. */
  closeSheetPaste: () => void
}

/** The slice. */
export type ClipboardSlice = ClipboardState & ClipboardActions

/**
 * Open a clipboard slice: nothing held, nothing asked.
 * @param set - the store's setter
 * @returns the slice
 */
export const createClipboardSlice: StateCreator<
  ClipboardSlice,
  [['zustand/subscribeWithSelector', never]],
  [],
  ClipboardSlice
> = (set) => ({
  held: null,
  copyAsked: null,
  pasteAsked: null,
  sheetPasteFor: null,
  setHeld: (held): void => {
    set({ held })
  },
  askCopy: (territory, what): void => {
    set({ copyAsked: { territory, what } })
  },
  askPaste: (territory): void => {
    set({ pasteAsked: { territory } })
  },
  askSheetPaste: (territory): void => {
    set({ sheetPasteFor: territory })
  },
  closeSheetPaste: (): void => {
    set({ sheetPasteFor: null })
  },
})
