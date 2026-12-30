import { useEffect, useEffectEvent } from 'react'

/**
 * Scroll `{Territories}`' list to the territory aimed at (the dev, 2026-10-14) — **by its place in the list, its row drawn or
 * not**: only the rows in view are in the page. A target the filter hides, or an undo took away, has no place, and
 * nothing scrolls: ordinary, and the status bar no longer names it. The scroll follows the target, never a list
 * filtered again under it.
 * @param rows - the rows listed, in their order
 * @param targetId - the territory aimed at, or `null`
 * @param show - scroll the list to a row given by its index
 */
export function useShowTarget(
  rows: readonly { readonly id: string }[],
  targetId: string | null,
  show: (index: number) => void
): void {
  // Effects
  const showTarget = useEffectEvent((id: string) => {
    const index = rows.findIndex((row) => row.id === id)
    if (index >= 0) show(index)
  })
  useEffect(() => {
    if (targetId !== null) showTarget(targetId)
  }, [targetId])
}
