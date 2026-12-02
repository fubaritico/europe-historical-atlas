import { useEffect, useRef } from 'react'

import type { RefObject } from 'react'

/**
 * Move the focus to the page's content each time the router changes page (ATLAS-615, review A11Y-002): React Router
 * neither moves the focus nor announces a page after a navigation (read in its source, 8.5.3), so without it a
 * keyboard stays on the bar's link and a screen reader hears nothing of the new page. **Never on the first render**:
 * the reader who arrives starts at the top of the page, the bar first.
 * @param target - the content to focus, given `tabIndex={-1}`
 * @param pageKey - what changes with each navigation, the router location's `key`
 */
export function useFocusOnNavigation(target: RefObject<HTMLElement | null>, pageKey: string): void {
  // Refs
  const firstPage = useRef(pageKey)

  // Effects
  useEffect(() => {
    if (pageKey === firstPage.current) return
    target.current?.focus()
  }, [pageKey, target])
}
