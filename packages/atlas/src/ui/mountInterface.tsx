import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { AtlasInterface } from '@europe-historical-atlas/ui/components/AtlasInterface'
import { LocaleProvider } from '@europe-historical-atlas/ui/components/LocaleProvider'

import type { LocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'
import type { AtlasInterfaceProps } from '@europe-historical-atlas/ui/components/AtlasInterface'

/** What the interface is mounted with: what it needs, and the language it speaks. */
export interface InterfaceMount extends AtlasInterfaceProps {
  /** The page's language — every text of the interface follows it. */
  locale: LocaleStore
}

/** A mounted interface. */
export interface MountedInterface {
  /** Unmount it, and take its element off the page. */
  dispose(): void
}

/**
 * Mount the atlas's React interface beside the canvas, in an element of its own appended to the host — never around
 * the canvas, which is not a React component (the dev, 2026-11-01). `StrictMode` stays on in development, so an effect
 * whose cleanup leaves something behind shows at once.
 * @param host - where the interface's element goes — the document body
 * @param mount - what the interface needs, and its language
 * @returns its teardown
 */
export function mountInterface(host: HTMLElement, mount: InterfaceMount): MountedInterface {
  const { locale, ...props } = mount
  const element = document.createElement('div')
  element.className = 'atlas-interface-root'
  host.append(element)
  const root = createRoot(element)
  root.render(
    <StrictMode>
      <LocaleProvider store={locale}>
        <AtlasInterface {...props} />
      </LocaleProvider>
    </StrictMode>
  )
  return {
    dispose(): void {
      root.unmount()
      element.remove()
    },
  }
}
