import { useEffect, useId, useState } from 'react'

import { watchSiteMenu } from '../utils/watchSiteMenu'

import type { RefObject } from 'react'

/** The two elements the menu's behaviour reads. */
export interface SiteMenuElements {
  /** The folded bar's Λ, which opens the menu: the focus comes back to it when the menu is closed from inside. */
  readonly toggle: RefObject<HTMLButtonElement | null>
  /** The menu's box: its first link takes the focus when it opens; a press or the focus outside it closes it. */
  readonly panel: RefObject<HTMLDivElement | null>
}

/** The folded bar's menu, as {@link useSiteMenu} keeps it. */
export interface SiteMenuState {
  /** The menu's element id, named by the Λ (`aria-controls`). */
  readonly id: string
  /** Whether the menu is open. */
  readonly open: boolean
  /** Opens the menu. */
  show: () => void
  /**
   * Closes the menu.
   * @param refocus - `true` when the reader closed it from inside (its ×, Escape): the focus goes back to the Λ;
   *   `false` when they went elsewhere (a link, a press outside, the focus leaving it), where the focus already is
   */
  hide: (refocus: boolean) => void
}

/** Open or closed, and whether closing gives the focus back to the Λ. */
interface MenuPhase {
  /** Whether the menu is open. */
  readonly open: boolean
  /** Whether the Λ takes the focus back once the menu is closed. */
  readonly refocus: boolean
}

/** The menu at rest: closed, the focus where it is. */
const CLOSED: MenuPhase = { open: false, refocus: false }

/**
 * The folded bar's menu (lot B, plates 19 and 22): open or closed. **Its first link takes the focus when it opens**;
 * closed from inside (its ×, Escape) **the Λ takes it back**. While it is open, `watchSiteMenu` closes it on a press, the
 * focus or a page chosen, on Escape, and when the window widens past the folded bar.
 * @param elements - the Λ and the menu's box
 * @param elements.toggle - the Λ
 * @param elements.panel - the box
 * @returns the menu's id, whether it is open, and how to open and close it
 */
export function useSiteMenu({ toggle, panel }: SiteMenuElements): SiteMenuState {
  // Ids
  const id = useId()

  // State
  const [phase, setPhase] = useState<MenuPhase>(CLOSED)

  // Derived
  const { open } = phase

  // Handlers
  const show = (): void => {
    setPhase({ open: true, refocus: false })
  }
  const hide = (refocus: boolean): void => {
    setPhase({ open: false, refocus })
  }

  // Effects
  useEffect(() => {
    // After the render: the Λ is hidden while the menu is open, and a hidden element takes no focus.
    if (phase.open) panel.current?.querySelector<HTMLElement>('a[href]')?.focus()
    else if (phase.refocus) toggle.current?.focus()
  }, [phase, panel, toggle])
  useEffect(() => {
    if (!open) return undefined
    return watchSiteMenu({
      panel,
      close: () => {
        setPhase(CLOSED)
      },
      closeAndRefocus: () => {
        setPhase({ open: false, refocus: true })
      },
    })
  }, [open, panel])

  // Return
  return { id, open, show, hide }
}
