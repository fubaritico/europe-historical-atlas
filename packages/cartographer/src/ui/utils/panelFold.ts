import { createContext } from 'react'

/** How a docked panel folds (CARTO-336): whether it is folded on its head, and the gesture that opens it. */
export interface PanelFold {
  /** Whether only its head shows, its body hidden — still mounted, so a search or a scroll is kept. */
  readonly folded: boolean
  /** Open it, the other docked panels folding on their head. */
  readonly open: () => void
}

/**
 * The fold of the panel inside it, handed by the dock to each docked panel (CARTO-336): its title says whether it is
 * open and opens it from the keyboard — the pointer opens it through its frame, a press on the head released without
 * moving (`PanelFrame`). `null` outside the column — a floating panel, a panel tried alone — which never folds.
 */
export const PanelFoldContext = createContext<PanelFold | null>(null)
