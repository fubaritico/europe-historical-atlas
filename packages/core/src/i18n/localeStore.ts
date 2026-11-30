import type { Locale } from './locale'

/**
 * The language an application speaks, held where every part can read it and hear it change (ATLAS-159): the
 * components through each application's `LocaleProvider` and `useLocale`, a part outside React — the Cartographer's
 * canvas, the year on disk — through `get`, asked at each sentence. One store for the atlas and the Cartographer
 * (review ARCH-001 of ATLAS-522: it was copied); the React hooks over it stay in each application, `core` has no React. **It can change** — the language switch of ATLAS-266 calls `set` — so nothing keeps a word
 * made with the language it started in.
 */
export interface LocaleStore {
  /** The language now. */
  get: () => Locale
  /**
   * Speak another language from now on, and tell every listener.
   * @param locale - the new language
   */
  set: (locale: Locale) => void
  /**
   * Hear the language change.
   * @param listener - called after each change
   * @returns a function that stops the listening
   */
  subscribe: (listener: () => void) => () => void
}

/**
 * A store holding a language.
 * @param initial - the language to start in
 * @returns the store
 */
export function createLocaleStore(initial: Locale): LocaleStore {
  let locale = initial
  const listeners = new Set<() => void>()
  return {
    get: () => locale,
    set: (next) => {
      if (next === locale) return
      locale = next
      for (const listener of listeners) listener()
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
