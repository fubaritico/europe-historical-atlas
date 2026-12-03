import { StrictMode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'

import { AtlasInterface } from '@europe-historical-atlas/ui/components/AtlasInterface'
import { LocaleProvider } from '@europe-historical-atlas/ui/components/LocaleProvider'

import type { LocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'
import type { AtlasInterfaceProps } from '@europe-historical-atlas/ui/components/AtlasInterface'

/** What the interface is mounted with: what it needs, and the language it speaks. */
export interface InterfaceMount extends AtlasInterfaceProps {
  /** The page's language — every text of the interface follows it. */
  locale: LocaleStore
  /**
   * The loading screen drawn into the page at the build (`bake/loadingShell.tsx`, ATLAS-523), taken off the moment the
   * interface has drawn its own over it; none on the dev server.
   */
  shell?: Element | null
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
 * @param mount - what the interface needs, its language, and the page's own loading screen to take over
 * @returns its teardown
 */
export function mountInterface(host: HTMLElement, mount: InterfaceMount): MountedInterface {
  const { locale, shell, ...props } = mount
  const element = document.createElement('div')
  element.className = 'atlas-interface-root'
  host.append(element)
  const root = createRoot(element)
  // Drawn at once rather than at React's next turn, so the page's own screen goes the moment this one is there — no
  // frame without either.
  flushSync(() => {
    root.render(
      <StrictMode>
        <LocaleProvider store={locale}>
          <AtlasInterface {...props} />
        </LocaleProvider>
      </StrictMode>
    )
  })
  shell?.remove()
  return {
    dispose(): void {
      root.unmount()
      element.remove()
    },
  }
}
