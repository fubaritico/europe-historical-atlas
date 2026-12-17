import type { DropTarget, PageBox } from './utils/panelGeometry'
import type { PanelId, PanelRect } from '../../../state/panelsSlice'
import type { ReactNode, RefObject } from 'react'

/*
 * The frame's props, apart from its component, so the dock that renders frames can name them without importing the
 * component's file twice.
 */

/** What the frame reads off the page when a drag begins: the column and the other docked panels. */
export interface DockGeometry {
  /** The column's box, or `null` when it is hidden. */
  readonly dock: PageBox | null
  /** The other docked panels' boxes, top to bottom. */
  readonly slots: readonly PageBox[]
}

/** What a frame needs. */
export interface PanelFrameProps {
  /** Its panel. */
  id: PanelId
  /** Docked in the column, or floating at a rectangle. */
  place:
    | { readonly kind: 'docked'; readonly height: number | null }
    | { readonly kind: 'floating'; readonly rect: PanelRect }
  /**
   * Whether the panel is set aside — no click, no focus, no key, no drag — and dimmed: the images' mode (CARTO-697). It is
   * the frame that is inert, not a wrapper around the panel, so `.panel-frame > .panel` still holds.
   */
  inert?: boolean
  /**
   * Whether the docked panel is folded on its head (CARTO-336): it then takes its head's height alone, whatever height
   * the author dragged it to — kept for when it opens again.
   */
  folded?: boolean
  /**
   * A press on the panel's head released without moving — a click, not a drag (CARTO-336: it opens a docked panel).
   * @param id - the panel
   */
  onHeadClick?: (id: PanelId) => void
  /** The column and the other docked panels, read when a drag begins. */
  geometry: (id: PanelId) => DockGeometry
  /** The column's insertion line, shown where a panel would dock. */
  insertLine: RefObject<HTMLElement | null>
  /** The panel was released: dock it or float it. */
  onDrop: (id: PanelId, target: DropTarget) => void
  /** A floating panel was resized. */
  onResizeFloating: (id: PanelId, rect: PanelRect) => void
  /** A docked panel was given a height. */
  onResizeDocked: (id: PanelId, height: number) => void
  /**
   * A floating panel's place among the floating panels, from the back (1) to the front (CARTO-710); left out, it lies
   * level with the others, in the page's order.
   */
  rank?: number
  /** The panel was clicked or took the focus: it is the one the author is handling (CARTO-710). */
  onActivate?: (id: PanelId) => void
  /** The panel. */
  children: ReactNode
}
