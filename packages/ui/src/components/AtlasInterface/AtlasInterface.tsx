import { useStore } from 'zustand'

import { AnchorLink } from '../AnchorLink'
import { CenturySelector } from '../CenturySelector'
import { LoadingBar } from '../LoadingBar'
import { LoadingScreen } from '../LoadingScreen'
import { MessageDialog } from '../MessageDialog'
import { SiteNav } from '../SiteNav'
import { Timeline } from '../Timeline'

import type { InterfaceSide } from '../../state/atlasStore'

/** What the interface needs. */
export interface AtlasInterfaceProps {
  /** The atlas's store, as the interface may use it. */
  side: InterfaceSide
}

/**
 * The atlas's interface over the map (ATLAS-519, the dev, 2026-11-24: everything but the canvas is React) — the layer
 * every screen of the interface is laid in, beside the canvas, never around it.
 *
 * **The bottom column** (`files/plans/atlas/interface-integration.md`, § 2b, the dev, 2026-11-24): centred at the
 * bottom, it holds the century's selector (ATLAS-522) and, under it, the frieze — its box and its ruler, the trial of
 * ATLAS-759 (the whole frieze is ATLAS-358) — which pushes the century up. **The centre** holds the loading bar's cartouche while a map is made (the dev,
 * 2026-11-29: « au milieu, dans un cartouche »). **The top row** holds the site's bar, centred (ATLAS-614, the dev,
 * 2026-12-01), on the page « Atlas »; its menu, folded, with a veil over the map (the dev, 2026-12-02). The button bar comes with ATLAS-521.
 * **A message of the map** (ATLAS-618) opens in a window over a veil once the atlas is open (`MessageDialog`).
 * **The loading screen** (ATLAS-523) lies over all of it until the first map is laid — and all of it is `inert` meanwhile
 * (review A11Y-001): a key or a screen reader never reaches a control the screen hides.
 *
 * The layer lets the pointer through to the map where it holds nothing (`interface.css`), so the canvas keeps its
 * gestures under the interface's empty space.
 * @param props - the store's interface side
 * @param props.side - the store, read and asked
 * @returns the interface
 */
export function AtlasInterface({ side }: AtlasInterfaceProps) {
  // Store
  const opening = useStore(side.facts, (state) => state.opening)

  // Render
  return (
    <div className="atlas-interface">
      <div className="atlas-interface__top" inert={opening}>
        <SiteNav current="atlas" link={AnchorLink} veil />
      </div>
      <div className="atlas-interface__centre" inert={opening}>
        <LoadingBar side={side} />
      </div>
      <div className="atlas-interface__bottom" inert={opening}>
        <CenturySelector side={side} place="bottom" />
        <Timeline side={side} />
      </div>
      <LoadingScreen side={side} />
      <MessageDialog side={side} />
    </div>
  )
}
