import { memo, useMemo } from 'react'

import { PanelFoldContext } from '../../../utils/panelFold'
import { CitiesPanel } from '../../CitiesPanel'
import { EnvelopePanel } from '../../EnvelopePanel'
import { ImagesPanel } from '../../ImagesPanel'
import { LayersPanel } from '../../LayersPanel'
import { LinePanel } from '../../LinePanel'
import { OverridesPanel } from '../../OverridesPanel'
import { TerritoriesPanel } from '../../TerritoriesPanel'
import { TransformPanel } from '../../TransformPanel'

import type { PanelId } from '../../../../state/panelsSlice'
import type { CartographerStoreHook } from '../../../../state/store'
import type { TerritoryColourSource } from '../../../../state/territoryColourSource'
import type { PanelFold } from '../../../utils/panelFold'

/** What the panels need, between them. */
export interface PanelDeps {
  /** The store. */
  store: CartographerStoreHook
  /** The territories' colours. */
  colours: TerritoryColourSource
  /** The status bar's result zone, for what `{Territories}` did. */
  onResult: (message: string | null) => void
}

/** A panel, its fold, and what the panels need. */
interface DockedPanelProps extends PanelDeps {
  /** The panel. */
  id: PanelId
  /** Whether it is folded on its head; `null` for a floating panel, which never folds. */
  folded: boolean | null
  /** Open a docked panel, the others folding on their head. */
  onOpen: (id: PanelId) => void
}

/**
 * The panel a frame holds, by its id, handed its fold (CARTO-336).
 *
 * **Memoised, so moving a panel renders none of their contents**: the dock renders at each change of the layout, and
 * every panel with it — each list, each filter — blocked the page for a third of a second on the map of 1500, at each
 * panel moved, docked, floated or clicked (2026-12-29). What it is handed must therefore keep its identity across
 * renders: the store, the colours, and the two callbacks.
 * @param props - the panel's id, its fold, and what the panels need
 * @param props.id - the panel
 * @param props.folded - whether it is folded on its head; `null` for a floating panel
 * @param props.onOpen - opens it, the others folding
 * @param props.store - the store
 * @param props.colours - the territories' colours
 * @param props.onResult - says what a command did
 * @returns the panel
 */
export const DockedPanel = memo(function DockedPanel({
  id,
  folded,
  onOpen,
  store,
  colours,
  onResult,
}: DockedPanelProps) {
  // Derived
  const fold = useMemo(
    (): PanelFold | null =>
      folded === null
        ? null
        : {
            folded,
            open: () => {
              onOpen(id)
            },
          },
    [folded, id, onOpen]
  )

  // Render
  return (
    <PanelFoldContext value={fold}>{panelOf(id, { store, colours, onResult })}</PanelFoldContext>
  )
})

/**
 * The panel of an id.
 * @param id - the panel
 * @param deps - what the panels need
 * @returns the panel
 */
function panelOf(id: PanelId, deps: PanelDeps) {
  switch (id) {
    case 'territories':
      return <TerritoriesPanel {...deps} />
    case 'line':
      return <LinePanel store={deps.store} />
    case 'overrides':
      return <OverridesPanel store={deps.store} />
    case 'layers':
      return <LayersPanel store={deps.store} />
    case 'cities':
      return <CitiesPanel store={deps.store} colours={deps.colours} />
    case 'images':
      return <ImagesPanel store={deps.store} onResult={deps.onResult} />
    case 'envelope':
      return <EnvelopePanel store={deps.store} />
    case 'transform':
      return <TransformPanel store={deps.store} />
  }
}
