import { useListQuery } from '../../hooks/useListQuery'
import { useTerritoryRows } from '../../hooks/useTerritoryRows'
import { useTranslation } from '../../hooks/useTranslation'
import { Panel } from '../Panel'
import { TerritoryList } from '../TerritoryList'

import { useArrangeMenu } from './hooks/useArrangeMenu'
import { useRowRestack } from './hooks/useRowRestack'
import { useTerritoryChoice } from './hooks/useTerritoryChoice'
import { TERRITORIES_PANEL_MESSAGES } from './i18n'
import { TerritoriesFoot } from './internal/TerritoriesFoot'
import { TerritoryArrangeMenu } from './internal/TerritoryArrangeMenu'

import type { CartographerStoreHook } from '../../../state/store'
import type { TerritoryColourSource } from '../../../state/territoryColourSource'

/** What the panel needs: the store, the colours its rows show, and where to say what a command did. */
export interface TerritoriesPanelProps {
  /** The store territories are created in. */
  store: CartographerStoreHook
  /** Where the territories' colours come from — the canvas reads the same source. */
  colours: TerritoryColourSource
  /** Say what a command did, in the status bar's result zone — the one live region (A11Y-003). */
  onResult: (message: string | null) => void
}

/**
 * `{Territories}` as it stands today: its title bar, the tree, and the action bar at its foot (`s07`, *The
 * panel's action bar*) — `[+]` and the trash.
 *
 * **The list follows the document**: every territory of the year as the tree of groups, front first
 * (`s16`), the one aimed at marked, those with nothing drawn marked *"no territory"* (`s02`). Choosing a
 * row aims at it and leaves the tool in hand — `next.md`'s *"we pick who, then act"*.
 * @param props - the store, the colour source and the result sink
 * @param props.store - the store the territories are read from and created in
 * @param props.colours - where the rows' colours come from, the source the canvas reads too
 * @param props.onResult - says what a command did, in the status bar's result zone
 * @returns the panel's head, the tree, and the stacking menu when open; the dialogues are `TerritoryDialogs`'
 */
export function TerritoriesPanel({ store, colours, onResult }: TerritoriesPanelProps) {
  // Store
  const year = store((state) => state.document.year)
  const rows = useTerritoryRows(store, colours)
  const search = useListQuery(store, 'territories')
  const choice = useTerritoryChoice(store)

  // Store actions
  const openForm = store((state) => state.openTerritoryForm)

  // Context
  const t = useTranslation(TERRITORIES_PANEL_MESSAGES)

  // State
  const { arranging, openMenu, closeMenu, panel } = useArrangeMenu()

  // Handlers
  const restack = useRowRestack(store, onResult)

  // Render
  return (
    // Its actions sit in the bar at the foot (`TerritoriesActions`), not in the head — the dev's request,
    // 2026-10-12.
    <Panel
      ref={panel}
      title={t('title')}
      zone="territories-panel"
      fill
      foot={<TerritoriesFoot store={store} />}
    >
      <TerritoryList
        year={year}
        rows={rows}
        {...choice}
        onMenu={openMenu}
        onEdit={openForm}
        onRestack={restack}
        search={search}
      />
      {arranging === null ? null : (
        <TerritoryArrangeMenu
          store={store}
          request={arranging}
          onClose={closeMenu}
          onResult={onResult}
          onEdit={openForm}
        />
      )}
    </Panel>
  )
}
