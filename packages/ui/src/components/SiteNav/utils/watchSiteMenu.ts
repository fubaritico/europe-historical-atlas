import { SITE_FOLDED_QUERY } from '../sitePages'

import type { RefObject } from 'react'

/** What the open menu's watch needs: its box, and the two ways to close it. */
export interface SiteMenuWatch {
  /** The menu's box: what is inside it never closes it, but a page chosen in it. */
  panel: RefObject<HTMLDivElement | null>
  /** Closes the menu, the focus left where it is. */
  close: () => void
  /** Closes the menu and gives the focus back to the Λ. */
  closeAndRefocus: () => void
}

/**
 * Watches the open menu (lot B, plates 19 and 22): **a press or the focus outside it closes it**, and so does **a page
 * chosen in it** — the link is the application's, and its contract carries no handler; Enter on a link fires a click
 * too; **Escape closes it** and gives the focus back to the Λ, and goes no further — the map listens to Escape on the
 * window (its focus mode); **the window widening past the folded bar closes it** (`SITE_FOLDED_QUERY`), the Λ then
 * hidden and given no focus.
 * @param watch - the box and how to close the menu
 * @param watch.panel - the box
 * @param watch.close - closes it
 * @param watch.closeAndRefocus - closes it, the focus back to the Λ
 * @returns what stops the watch
 */
export function watchSiteMenu({ panel, close, closeAndRefocus }: SiteMenuWatch): () => void {
  const isOutside = (target: EventTarget | null): boolean =>
    !(target instanceof Node && panel.current?.contains(target) === true)
  const onPress = (event: PointerEvent): void => {
    if (isOutside(event.target)) close()
  }
  const onChoose = (event: MouseEvent): void => {
    const target = event.target
    if (!isOutside(target) && target instanceof Element && target.closest('a[href]') !== null) {
      close()
    }
  }
  const onFocus = (event: FocusEvent): void => {
    if (isOutside(event.target)) close()
  }
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return
    event.stopPropagation()
    closeAndRefocus()
  }
  const onUnfold = (event: MediaQueryListEvent): void => {
    if (!event.matches) close()
  }
  const folded = window.matchMedia(SITE_FOLDED_QUERY)
  document.addEventListener('pointerdown', onPress)
  document.addEventListener('click', onChoose)
  document.addEventListener('focusin', onFocus)
  document.addEventListener('keydown', onKey)
  folded.addEventListener('change', onUnfold)
  return () => {
    document.removeEventListener('pointerdown', onPress)
    document.removeEventListener('click', onChoose)
    document.removeEventListener('focusin', onFocus)
    document.removeEventListener('keydown', onKey)
    folded.removeEventListener('change', onUnfold)
  }
}
