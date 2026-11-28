import type { StateCreator } from 'zustand'

/**
 * How the Cartographer saves, as the author chose it — out of the undo line, like the layers: a choice of the tool,
 * never a step of the year.
 *
 * **The autosave copies, off by default** (the dev, 2026-11-28: « il faut couper ce truc de snapshot, ça ne nous sert
 * à rien dans notre cas », then « tu peux rendre activable, désactivable »): the map open is still saved two seconds
 * after each gesture; only the extra folder `<map>.autosave.<date>` is written when the author ticks
 * *Fichier › Garder une copie à chaque ouverture*.
 */
export interface SavingSlice {
  /** Whether the automatic save also writes the copy `<map>.autosave.<date>` — `false` until the author ticks it. */
  keepAutosaveCopies: boolean
  /**
   * Tick or untick the autosave copies.
   * @param keep - whether to write them
   */
  setKeepAutosaveCopies: (keep: boolean) => void
}

/**
 * Open a saving slice, the autosave copies off.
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
})
