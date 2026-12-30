import type { StateCreator } from 'zustand'

/**
 * The dialogues about a territory, asked for from more than one place (CARTO-246, CARTO-794, CARTO-795): `{Territories}`, its
 * contextual menu, a double-click on the map, the menu at the top. Whoever asks writes here; `TerritoryDialogs` alone shows
 * them. **Outside the undo line**, as the tool is: opening a dialogue is no step of the map's history.
 */

/** Which dialogue is asked for, and on whom. */
export interface TerritoryDialogsState {
  /**
   * The territory whose form is open, or `null` (CARTO-246). Here rather than in `{Territories}` so the list's
   * double-click and the map's ask for the same thing, and `TerritoryDialogs` — which owns the form — opens it; the
   * canvas never knows the form. Outside the undo line, like the tool and the target. It may name a territory
   * the document no longer holds (an undo): nothing opens then.
   */
  territoryForm: string | null
  /** The territory whose « Synchronize territory » is open (CARTO-794), or `null`. */
  territorySync: string | null
  /** Whether the whole map's synchronisation is open (CARTO-842). */
  mapSync: boolean
  /**
   * Whether a write to the CMS is on its way (CARTO-794). Held here, not by the dialogue that sent it: closed and opened
   * again before the answer, it would offer to create the same territory twice.
   */
  cmsSending: boolean
  /**
   * The new-territory dialogue (CARTO-795), opened by `{Territories}`' `[+]` and by the menu at the top: whether it is open, and
   * which opening it is — one dialogue an opening, so what was typed for a territory is not the next one's.
   */
  newTerritory: { readonly open: boolean; readonly opening: number }
  /** How many times the deletion of what is selected was asked for — each one opens the confirmation. */
  deletionAsked: number
}

/** Asking for a dialogue, and closing it. */
export interface TerritoryDialogsActions {
  /**
   * Open a territory's form — a double-click on its row in `{Territories}`, or in its fill on the map with the
   * white arrow (CARTO-246).
   * @param territoryId - whose form
   */
  openTerritoryForm: (territoryId: string) => void
  /** Close the form — validated or cancelled. */
  closeTerritoryForm: () => void
  /**
   * Open « Synchronize territory » on a territory, or on its suzerain from it (CARTO-794).
   * @param territoryId - whose
   */
  openTerritorySync: (territoryId: string) => void
  /** Close « Synchronize territory ». */
  closeTerritorySync: () => void
  /** Open the whole map's synchronisation (CARTO-842). */
  openMapSync: () => void
  /** Close the whole map's synchronisation. */
  closeMapSync: () => void
  /**
   * Say whether a write to the CMS is on its way.
   * @param sending - `true` from the click to the answer, a failure included
   */
  setCmsSending: (sending: boolean) => void
  /** Open the new-territory dialogue. */
  openNewTerritory: () => void
  /** Close the new-territory dialogue. */
  closeNewTerritory: () => void
  /** Ask to delete the territory selected, or the territories chosen together: the confirmation comes first (`s07`, D2). */
  askDeletion: () => void
}

/** The slice. */
export type TerritoryDialogsSlice = TerritoryDialogsState & TerritoryDialogsActions

/**
 * Open the slice: no dialogue asked for.
 * @param set - the store's setter
 * @param get - the store's getter
 * @returns the slice
 */
export const createTerritoryDialogsSlice: StateCreator<
  TerritoryDialogsSlice,
  [['zustand/subscribeWithSelector', never]],
  [],
  TerritoryDialogsSlice
> = (set, get) => ({
  territoryForm: null,
  territorySync: null,
  mapSync: false,
  cmsSending: false,
  newTerritory: { open: false, opening: 0 },
  deletionAsked: 0,
  openTerritoryForm: (territoryId): void => {
    set({ territoryForm: territoryId })
  },
  closeTerritoryForm: (): void => {
    set({ territoryForm: null })
  },
  openTerritorySync: (territoryId): void => {
    set({ territorySync: territoryId })
  },
  closeTerritorySync: (): void => {
    set({ territorySync: null })
  },
  openMapSync: (): void => {
    set({ mapSync: true })
  },
  closeMapSync: (): void => {
    set({ mapSync: false })
  },
  setCmsSending: (sending): void => {
    set({ cmsSending: sending })
  },
  openNewTerritory: (): void => {
    set({ newTerritory: { open: true, opening: get().newTerritory.opening + 1 } })
  },
  closeNewTerritory: (): void => {
    set({ newTerritory: { ...get().newTerritory, open: false } })
  },
  askDeletion: (): void => {
    set({ deletionAsked: get().deletionAsked + 1 })
  },
})
