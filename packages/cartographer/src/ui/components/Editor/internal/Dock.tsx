import { useRef } from 'react'

import { PanelFrame } from '../../PanelFrame'
import { useDockFolds } from '../hooks/useDockFolds'
import { dockGeometry } from '../utils/dockGeometry'

import { DockEdge } from './DockEdge'
import { DockedPanel } from './DockedPanel'
import { FloatingLayer } from './FloatingLayer'

import type { PanelDeps } from './DockedPanel'
import type { PanelId } from '../../../../state/panelsSlice'
import type { DockGeometry, DropTarget } from '../../PanelFrame'

/** The panels that stay usable in the image mode: the images' own. */
const IMAGE_MODE_PANELS: readonly PanelId[] = ['images', 'envelope', 'transform']

/**
 * The panels — `{Territories}`, `{Line}`, `{Overrides}`, `{Layers}`, `{Cities}`, `{Images}` — docked in the right column in the order
 * the author left them, or floating over the window (CARTO-342). Each is in a frame that moves and resizes it; the
 * column holds the insertion line a dragged panel docks at, and its left edge widens or narrows it.
 *
 * The floating panels share one layer (`.dock-floating`), under the menus; inside it each takes its rank in the order
 * they were last handled — one never brought forward at the back (rank 1), the last clicked or focused in front
 * (CARTO-710).
 * @param props - what the panels need
 * @param props.store - the store the layout lives in
 * @returns the column's content, and the floating panels over the window
 */
export function Dock({ store, ...deps }: PanelDeps) {
  // Store
  const layout = store((state) => state.panelLayout)
  const imageMode = store((state) => state.imageMode)
  const panelFront = store((state) => state.panelFront)
  const folds = useDockFolds(store)

  // Store actions
  const floatPanel = store((state) => state.floatPanel)
  const dockPanel = store((state) => state.dockPanel)
  const setPanelHeight = store((state) => state.setPanelHeight)
  const bringPanelToFront = store((state) => state.bringPanelToFront)

  // Refs
  const stack = useRef<HTMLDivElement | null>(null)
  const line = useRef<HTMLDivElement | null>(null)

  // Handlers
  const handleDrop = (id: PanelId, target: DropTarget) => {
    if (target.kind === 'dock') dockPanel(id, target.index)
    else floatPanel(id, target.rect)
  }
  const frameOf = (id: PanelId, place: Parameters<typeof PanelFrame>[0]['place']) => {
    const folded = folds.foldedOf(id, place.kind)
    return (
      <PanelFrame
        key={id}
        id={id}
        place={place}
        inert={imageMode && !IMAGE_MODE_PANELS.includes(id)}
        folded={folded === true}
        geometry={(panel): DockGeometry => dockGeometry(stack.current, panel)}
        insertLine={line}
        onDrop={handleDrop}
        onResizeFloating={floatPanel}
        onResizeDocked={setPanelHeight}
        {...(place.kind === 'floating'
          ? { rank: panelFront.indexOf(id) + 2, onActivate: bringPanelToFront }
          : { onHeadClick: folds.open })}
      >
        <DockedPanel id={id} folded={folded} onOpen={folds.open} store={store} {...deps} />
      </PanelFrame>
    )
  }

  // Render
  return (
    <>
      <div className="dock-stack" ref={stack}>
        {layout.docked.map((id) =>
          frameOf(id, { kind: 'docked', height: layout.heights[id] ?? null })
        )}
        <div className="dock-insert" ref={line} hidden />
      </div>
      <DockEdge store={store} />
      <FloatingLayer floating={layout.floating} frameOf={frameOf} />
    </>
  )
}
