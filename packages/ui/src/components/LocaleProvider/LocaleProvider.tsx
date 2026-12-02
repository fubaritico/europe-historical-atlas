import { LocaleContext } from '../../i18n/localeContext'

import type { LocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'
import type { ReactNode } from 'react'

/** What the provider needs. */
export interface LocaleProviderProps {
  /** The language store — built at the composition root. Only the interface follows it today; the map's texts are made once from the language it starts in (the atlas's `main.ts`). */
  store: LocaleStore
  /** The application. */
  children: ReactNode
}

/**
 * Make the page's language reach every component below (ATLAS-159), and follow it when it changes.
 * @param props - the store and the tree
 * @param props.store - the language store
 * @param props.children - the tree that speaks it
 * @returns the tree, with its language
 */
export function LocaleProvider({ store, children }: LocaleProviderProps) {
  // Render
  return <LocaleContext value={store}>{children}</LocaleContext>
}
