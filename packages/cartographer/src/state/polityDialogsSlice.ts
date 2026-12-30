import type { StateCreator } from 'zustand'

/**
 * The dialogues about a polity, asked for from more than one place (CARTO-246, CARTO-794, CARTO-795): `{Polities}`, its
 * contextual menu, a double-click on the map, the menu at the top. Whoever asks writes here; `PolityDialogs` alone shows
 * them. **Outside the undo line**, as the tool is: opening a dialogue is no step of the map's history.
 */

/** Which dialogue is asked for, and on whom. */
export interface PolityDialogsState {
  /**
   * The polity whose form is open, or `null` (CARTO-246). Here rather than in `{Polities}` so the list's
   * double-click and the map's ask for the same thing, and `PolityDialogs` — which owns the form — opens it; the
   * canvas never knows the form. Outside the undo line, like the tool and the target. It may name a polity
   * the document no longer holds (an undo): nothing opens then.
   */
  polityForm: string | null
  /** The polity whose « Synchronize territory » is open (CARTO-794), or `null`. */
  politySync: string | null
  /** Whether the whole map's synchronisation is open (CARTO-842). */
  mapSync: boolean
  /**
   * Whether a write to the CMS is on its way (CARTO-794). Held here, not by the dialogue that sent it: closed and opened
   * again before the answer, it would offer to create the same territory twice.
   */
  cmsSending: boolean
  /**
   * The new-polity dialogue (CARTO-795), opened by `{Polities}`' `[+]` and by the menu at the top: whether it is open, and
   * which opening it is — one dialogue an opening, so what was typed for a polity is not the next one's.
   */
  newPolity: { readonly open: boolean; readonly opening: number }
  /** How many times the deletion of what is selected was asked for — each one opens the confirmation. */
  deletionAsked: number
}

/** Asking for a dialogue, and closing it. */
export interface PolityDialogsActions {
  /**
   * Open a polity's form — a double-click on its row in `{Polities}`, or in its fill on the map with the
   * white arrow (CARTO-246).
   * @param polityId - whose form
   */
  openPolityForm: (polityId: string) => void
  /** Close the form — validated or cancelled. */
  closePolityForm: () => void
  /**
   * Open « Synchronize territory » on a polity, or on its suzerain from it (CARTO-794).
   * @param polityId - whose
   */
  openPolitySync: (polityId: string) => void
  /** Close « Synchronize territory ». */
  closePolitySync: () => void
  /** Open the whole map's synchronisation (CARTO-842). */
  openMapSync: () => void
  /** Close the whole map's synchronisation. */
  closeMapSync: () => void
  /**
   * Say whether a write to the CMS is on its way.
   * @param sending - `true` from the click to the answer, a failure included
   */
  setCmsSending: (sending: boolean) => void
  /** Open the new-polity dialogue. */
  openNewPolity: () => void
  /** Close the new-polity dialogue. */
  closeNewPolity: () => void
  /** Ask to delete the polity selected, or the polities chosen together: the confirmation comes first (`s07`, D2). */
  askDeletion: () => void
}

/** The slice. */
export type PolityDialogsSlice = PolityDialogsState & PolityDialogsActions

/**
 * Open the slice: no dialogue asked for.
 * @param set - the store's setter
 * @param get - the store's getter
 * @returns the slice
 */
export const createPolityDialogsSlice: StateCreator<
  PolityDialogsSlice,
  [['zustand/subscribeWithSelector', never]],
  [],
  PolityDialogsSlice
> = (set, get) => ({
  polityForm: null,
  politySync: null,
  mapSync: false,
  cmsSending: false,
  newPolity: { open: false, opening: 0 },
  deletionAsked: 0,
  openPolityForm: (polityId): void => {
    set({ polityForm: polityId })
  },
  closePolityForm: (): void => {
    set({ polityForm: null })
  },
  openPolitySync: (polityId): void => {
    set({ politySync: polityId })
  },
  closePolitySync: (): void => {
    set({ politySync: null })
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
  openNewPolity: (): void => {
    set({ newPolity: { open: true, opening: get().newPolity.opening + 1 } })
  },
  closeNewPolity: (): void => {
    set({ newPolity: { ...get().newPolity, open: false } })
  },
  askDeletion: (): void => {
    set({ deletionAsked: get().deletionAsked + 1 })
  },
})
