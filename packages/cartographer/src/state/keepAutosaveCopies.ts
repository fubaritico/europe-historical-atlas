import type { CartographerStoreHook } from './store'
import type { PageStorage } from '../persistence/guardedStorage'

/** Where in the page's storage the choice of the autosave copies is kept. */
export const AUTOSAVE_COPIES_KEY = 'cartographer:autosave-copies'

/** The two values written under {@link AUTOSAVE_COPIES_KEY}. */
const KEPT = { on: 'on', off: 'off' } as const

/**
 * Keep the choice of the autosave copies from one session to the next (the dev, 2026-11-28): put back in the store at
 * opening, written at each change. Nothing kept opens on the slice's default, the copies off. **A value it cannot read
 * opens on that default too, said in the console** — the choice of the panels' layout (`panelLayoutStorage.ts`): a
 * comfort, not the map.
 * @param store - the store the choice lives in
 * @param storage - the page's storage, guarded
 * @returns the unsubscription
 */
export function keepAutosaveCopies(store: CartographerStoreHook, storage: PageStorage): () => void {
  const kept = storage.getItem(AUTOSAVE_COPIES_KEY)
  if (kept === KEPT.on) store.getState().setKeepAutosaveCopies(true)
  else if (kept !== null && kept !== KEPT.off)
    console.warn(
      `[Cartographer] the choice of the autosave copies kept as ${JSON.stringify(kept)} cannot be read: copies off`
    )
  return store.subscribe(
    (state) => state.keepAutosaveCopies,
    (keep) => {
      storage.setItem(AUTOSAVE_COPIES_KEY, keep ? KEPT.on : KEPT.off)
    }
  )
}
