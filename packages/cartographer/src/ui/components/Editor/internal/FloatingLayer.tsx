import { createPortal } from 'react-dom'

import { PANEL_IDS } from '../../../../state/panelsSlice'

import type { PanelId, PanelLayout, PanelRect } from '../../../../state/panelsSlice'
import type { ReactNode } from 'react'

/** What the floating layer needs. */
export interface FloatingLayerProps {
  /** Each floating panel's rectangle; a panel not listed is docked. */
  floating: PanelLayout['floating']
  /** A panel in its frame, floating at its rectangle — the dock's, so docked and floating frames are made alike. */
  frameOf: (
    id: PanelId,
    place: { readonly kind: 'floating'; readonly rect: PanelRect }
  ) => ReactNode
}

/**
 * The floating panels over the window, in one layer of their own (CARTO-710): the layer lies under the menus
 * (`.dock-floating`, `editor-chrome.css`), and inside it each frame takes its rank. The frames keep the panels' opening
 * order in the page whatever their rank — moving a node would take the focus out of the field just clicked.
 * @param props - the rectangles and the frame maker
 * @param props.floating
 * @param props.frameOf
 * @returns the layer, in a portal on the page's body
 */
export function FloatingLayer({ floating, frameOf }: FloatingLayerProps) {
  return createPortal(
    <div className="dock-floating">
      {PANEL_IDS.map((id) => {
        const rect = floating[id]
        return rect === undefined ? null : frameOf(id, { kind: 'floating', rect })
      })}
    </div>,
    document.body
  )
}
