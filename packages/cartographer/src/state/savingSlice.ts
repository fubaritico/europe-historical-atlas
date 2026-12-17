import type { StateCreator } from 'zustand'

/**
 * How the Cartographer saves, as the author chose it — out of the undo line, like the layers: a choice of the tool,
 * never a step of the year.
 *
 * **The autosave copies, off by default** (the dev, 2026-11-28: « il faut couper ce truc de snapshot, ça ne nous sert
 * à rien dans notre cas », then « tu peux rendre activable, désactivable »): the map open is still saved two seconds
 * after each gesture; only the extra folder `<map>.autosave.<date>` is written when the author ticks
 * *Fichier › Garder une copie à chaque ouverture*.
 *
 * **And whether the map is still opening** (CARTO-600, the dev, 2026-12-17: « tant que c'est en train de s'ouvrir, tu
 * peux pas utiliser les menus de la barre du haut »): its file read and its backdrop prepared, the menus greyed until
 * both are settled, well or not.
 */
export interface SavingSlice {
  /** Whether the automatic save also writes the copy `<map>.autosave.<date>` — `false` until the author ticks it. */
  keepAutosaveCopies: boolean
  /**
   * Tick or untick the autosave copies.
   * @param keep - whether to write them
   */
  setKeepAutosaveCopies: (keep: boolean) => void
  /** Whether the map is still opening — its file being read, its backdrop prepared: `false` until one opens. */
  mapOpening: boolean
  /**
   * Say the map opening, or settled — opened, or failed and said.
   * @param opening - whether it is still opening
   */
  setMapOpening: (opening: boolean) => void
}

/**
 * Open a saving slice, the autosave copies off, no map opening.
 * @param set - the store's setter
 * @returns the slice
 */
export const createSavingSlice: StateCreator<
  SavingSlice,
  [['zustand/subscribeWithSelector', never]],
  [],
  SavingSlice
> = (set) => ({
  keepAutosaveCopies: false,
  setKeepAutosaveCopies: (keep): void => {
    set({ keepAutosaveCopies: keep })
  },
  mapOpening: false,
  setMapOpening: (opening): void => {
    set({ mapOpening: opening })
  },
})
