import { PanelFoldContext } from '../../../utils/panelFold'
import { CitiesPanel } from '../../CitiesPanel'
import { EnvelopePanel } from '../../EnvelopePanel'
import { ImagesPanel } from '../../ImagesPanel'
import { LayersPanel } from '../../LayersPanel'
import { LinePanel } from '../../LinePanel'
import { OverridesPanel } from '../../OverridesPanel'
import { PolitiesPanel } from '../../PolitiesPanel'
import { TransformPanel } from '../../TransformPanel'

import type { PanelId } from '../../../../state/panelsSlice'
import type { PolityColourSource } from '../../../../state/polityColourSource'
import type { CartographerStoreHook } from '../../../../state/store'
import type { WikidataSource } from '../../../../wikidata/wikidataSource'
import type { PanelFold } from '../../../utils/panelFold'

/** What the panels need, between them. */
export interface PanelDeps {
  /** The store. */
  store: CartographerStoreHook
  /** The polities' colours. */
  colours: PolityColourSource
  /** The status bar's result zone, for what `{Polities}` did. */
  onResult: (message: string | null) => void
  /** Where the polity form reads Wikidata from. */
  wikidata: WikidataSource
}

/**
 * The panel a frame holds, by its id, handed its fold (CARTO-336).
 * @param props - the panel's id, its fold, and what the panels need
 * @param props.id - the panel
 * @param props.fold - whether it is folded on its head and how it opens; `null` for a floating panel, which never folds
 * @returns the panel
 */
export function DockedPanel({
  id,
  fold,
  ...deps
}: PanelDeps & { id: PanelId; fold: PanelFold | null }) {
  // Render
  return <PanelFoldContext value={fold}>{panelOf(id, deps)}</PanelFoldContext>
}

/**
 * The panel of an id.
 * @param id - the panel
 * @param deps - what the panels need
 * @returns the panel
 */
function panelOf(id: PanelId, deps: PanelDeps) {
  switch (id) {
    case 'polities':
      return <PolitiesPanel {...deps} />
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
