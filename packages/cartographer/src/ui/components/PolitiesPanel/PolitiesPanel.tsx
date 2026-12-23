import { useListQuery } from '../../hooks/useListQuery'
import { useTranslation } from '../../hooks/useTranslation'
import { polityRows } from '../../utils/polityRows'
import { Panel } from '../Panel'
import { PolityList } from '../PolityList'

import { useArrangeMenu } from './hooks/useArrangeMenu'
import { usePolityChoice } from './hooks/usePolityChoice'
import { useRowRestack } from './hooks/useRowRestack'
import { POLITIES_PANEL_MESSAGES } from './i18n'
import { PolitiesFoot } from './internal/PolitiesFoot'
import { PolityArrangeMenu } from './internal/PolityArrangeMenu'

import type { PolityColourSource } from '../../../state/polityColourSource'
import type { CartographerStoreHook } from '../../../state/store'

/** What the panel needs: the store, the colours its rows show, and where to say what a command did. */
export interface PolitiesPanelProps {
  /** The store polities are created in. */
  store: CartographerStoreHook
  /** Where the polities' colours come from — the canvas reads the same source. */
  colours: PolityColourSource
  /** Say what a command did, in the status bar's result zone — the one live region (A11Y-003). */
  onResult: (message: string | null) => void
}

/**
 * `{Polities}` as it stands today: its title bar, the tree, and the action bar at its foot (`s07`, *The
 * panel's action bar*) — `[+]` and the trash.
 *
 * **The list follows the document**: every polity of the year as the tree of groups, front first
 * (`s16`), the one aimed at marked, those with nothing drawn marked *"no territory"* (`s02`). Choosing a
 * row aims at it and leaves the tool in hand — `next.md`'s *"we pick who, then act"*.
 * @param props - the store, the colour source and the result sink
 * @param props.store - the store the polities are read from and created in
 * @param props.colours - where the rows' colours come from, the source the canvas reads too
 * @param props.onResult - says what a command did, in the status bar's result zone
 * @returns the panel's head, the tree, and the stacking menu when open; the dialogues are `PolityDialogs`'
 */
export function PolitiesPanel({ store, colours, onResult }: PolitiesPanelProps) {
  // Store
  // The document is mutated in place: the version is what changes when a polity is added or drawn.
  const version = store((state) => state.version)
  const search = useListQuery(store, 'polities')
  const choice = usePolityChoice(store)

  // Store actions
  const openForm = store((state) => state.openPolityForm)

  // Context
  const t = useTranslation(POLITIES_PANEL_MESSAGES)

  // State
  const { arranging, openMenu, closeMenu, panel } = useArrangeMenu()

  // Derived
  const { document } = store.getState()

  // Handlers
  const restack = useRowRestack(store, onResult)

  // Render
  return (
    // Its actions sit in the bar at the foot (`PolitiesActions`), not in the head — the dev's request,
    // 2026-10-12.
    <Panel
      ref={panel}
      title={t('title')}
      zone="polities-panel"
      fill
      foot={<PolitiesFoot store={store} />}
    >
      <PolityList
        year={document.year}
        rows={polityRows(document, colours.coloursOf(document, version))}
        {...choice}
        onMenu={openMenu}
        onEdit={openForm}
        onRestack={restack}
        search={search}
      />
      {arranging === null ? null : (
        <PolityArrangeMenu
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
