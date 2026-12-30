import { useState } from 'react'

import { describeDrawingTarget } from '../../../state/drawingTarget'
import { useLineDress } from '../../hooks/useLineDress'
import { useTranslation } from '../../hooks/useTranslation'
import { Panel } from '../Panel'

import { LINE_PANEL_MESSAGES } from './i18n'
import { LineView } from './internal/LineView'
import { dressingInForce } from './utils/dressingInForce'
import { readLineSelection } from './utils/lineSelection'

import type { LineScope } from './lineScope'
import type { CartographerStoreHook } from '../../../state/store'

/**
 * `{Line}` — the style of the selected stretch (`s13`, *give a line a pattern*; the dev, 2026-09-27: *"tu
 * sélectionnes un trait, tu lui donnes un style, comme dans Illustrator"*).
 *
 * The white arrow's marquee selects anchors of the outline it shows — the aimed territory's, or a suzerain's extent —
 * and its click an edge of it; the segments between consecutive selected anchors, on whatever ring, or the edge,
 * are the stretch (the dev, 2026-12-07: *"quel qu'il soit"*). A pattern, an ink or a weight (CARTO-665) dresses **this stretch** (a run override) or,
 * when the stretch runs against one neighbour only, **the whole border** with it (a pair override). *Auto* gives it
 * back to the rule. Each choice is one undoable step.
 */

/**
 * `{Line}`, bound to the store.
 * @param props - the store
 * @param props.store - the store
 * @returns the panel
 */
export function LinePanel({ store }: { store: CartographerStoreHook }) {
  // Store
  const anchors = store((state) => state.selectedAnchors)
  const edge = store((state) => state.selectedEdge)
  store((state) => state.target)
  store((state) => state.version)
  const copied = store((state) => state.copiedLineStyle)

  // Store actions
  const copyLineStyle = store((state) => state.copyLineStyle)

  // Context
  const t = useTranslation(LINE_PANEL_MESSAGES)

  // State
  const [scope, setScope] = useState<LineScope>('stretch')

  // Derived
  const { document, target } = store.getState()
  const aimed = describeDrawingTarget(document, target)
  // A selection is points or an edge, never both (CARTO-397): a clicked edge is its two anchors.
  const selected = anchors.length > 0 || edge === null ? anchors : edge
  const selection = readLineSelection(document, aimed?.id ?? null, selected)
  const between = [aimed?.id, selection.neighbour]
    .filter((id): id is string => id !== undefined && id !== null)
    .map((id) => document.territories.find((territory) => territory.id === id)?.name ?? id)
    .join(' – ')
  const effectiveScope = selection.neighbour === null ? 'stretch' : scope
  const pair: [string, string] | null =
    effectiveScope === 'border' && aimed !== null && selection.neighbour !== null
      ? [aimed.id, selection.neighbour]
      : null
  const inForce = dressingInForce(document, pair, selection)

  // Handlers
  const dress = useLineDress(store, { segments: selection.segments, pair, between })

  // Render
  return (
    <Panel title={t('title')} zone="line-panel">
      <LineView
        segments={selection.segments.length}
        between={between}
        canDressBorder={selection.neighbour !== null}
        scope={effectiveScope}
        onScope={setScope}
        {...inForce}
        {...dress}
        copied={copied}
        onCopy={copyLineStyle}
      />
    </Panel>
  )
}
