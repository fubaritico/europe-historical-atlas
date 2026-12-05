import type { LocaleStore } from './localeStore'

/**
 * Keep the page saying the language the Cartographer speaks (the dev, 2026-10-21), so a screen reader pronounces it
 * right — at once, and again whenever the store changes (ATLAS-266). Moved out of `main.tsx` (CARTO-648), wiring a
 * composition root need not hold.
 * @param store - the language store
 * @param root - the element whose `lang` says it — the page's `<html>`
 * @param root.lang - the language it says
 * @returns a function that stops following the store
 */
export function keepPageLanguage(
  store: Pick<LocaleStore, 'get' | 'subscribe'>,
  root: { lang: string }
): () => void {
  root.lang = store.get()
  return store.subscribe(() => {
    root.lang = store.get()
  })
}
