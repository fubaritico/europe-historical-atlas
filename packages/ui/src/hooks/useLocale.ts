import { useSyncExternalStore } from 'react'

import { useLocaleStore } from './useLocaleStore'

import type { Locale } from '@europe-historical-atlas/core/i18n/locale'

/**
 * The language of the page (ATLAS-159), followed: when it changes, the component renders again in the new one.
 * **Outside a `LocaleProvider` it throws** ({@link useLocaleStore}).
 *
 * **Rendered on a server too** (ATLAS-615): the site's pages are rendered to HTML at the build, and React refuses a
 * subscription with no server snapshot there. The store's own language is that snapshot — the page is built in the
 * language its store was made with, and the browser then follows the store as before.
 * @returns the page's language
 */
export function useLocale(): Locale {
  // Context
  const store = useLocaleStore()

  // Return
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}
