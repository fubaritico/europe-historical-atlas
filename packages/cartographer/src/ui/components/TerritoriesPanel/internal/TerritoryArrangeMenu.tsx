import { useEffect } from 'react'

import { availableMoves } from '@europe-historical-atlas/core/editor/stacking'

import { useCmsChannel } from '../../../hooks/useCmsChannel'
import { useTranslation } from '../../../hooks/useTranslation'
import { ACTION_MESSAGES } from '../../../i18n/actions'
import { pasteCommand } from '../../../utils/pasteCommand'

import { KnownTerritoryMenu } from './KnownTerritoryMenu'

import type { CartographerStoreHook } from '../../../../state/store'
import type { ViewportPoint } from '../../../../viewport/viewport'

/** Which row's menu is open, and where. */
export interface ArrangeRequest {
  /** The territory it acts on. */
  id: string
  /** Where it opens, in viewport pixels. */
  at: ViewportPoint
}

/** What the wiring needs: the store, the request, and how to close. */
export interface TerritoryArrangeMenuProps {
  /** The store the move is recorded in. */
  store: CartographerStoreHook
  /** The open request. */
  request: ArrangeRequest
  /** Close the menu — after a command, ‹escape›, or a press outside. */
  onClose: () => void
  /** Say what the command did — the focus goes back to the list, so the move would pass in silence. */
  onResult: (message: string | null) => void
  /** Open the territory's dialogue — *Edit properties…*. */
  onEdit: (id: string) => void
}

/**
 * The stacking menu wired to the document: the enabled moves read from it, the chosen one recorded as
 * one step named as `s16` names it — *"bring to front — Duchy of Normandy"*.
 *
 * **Resolved on every render**: an undo can take the territory away while its menu is open, and then
 * there is nothing to arrange — the menu closes, and says so.
 * @param props - the store, the request and the close
 * @param props.store - the store the territory is read from and the move recorded in
 * @param props.request - which territory's menu is open, and where
 * @param props.onClose - closes the menu, after a command, ‹escape› or a press outside, or when the territory is gone
 * @param props.onResult - says what the command did
 * @param props.onEdit - opens the territory's dialogue, given its id
 * @returns the menu, or nothing when the territory is gone
 */
export function TerritoryArrangeMenu({
  store,
  request,
  onClose,
  onResult,
  onEdit,
}: TerritoryArrangeMenuProps) {
  // Store
  // The document is mutated in place: the version is what changes when the order does.
  store((state) => state.version)

  // What the clipboard holds, as the root says it — the paste is named after it.
  const held = store((state) => state.held)

  // Store actions
  const restackTerritory = store((state) => state.restackTerritory)
  const askCopy = store((state) => state.askCopy)
  const askPaste = store((state) => state.askPaste)
  const openTerritorySync = store((state) => state.openTerritorySync)

  // Context
  const action = useTranslation(ACTION_MESSAGES)
  const cms = useCmsChannel()

  // Derived
  const { document } = store.getState()
  const territory = document.territories.find((held) => held.id === request.id)
  const gone = territory === undefined

  // Handlers
  const handleSync = () => {
    openTerritorySync(request.id)
  }

  // Effects
  // An undo took the territory away: the menu closes — said once, and the focus handed back — rather
  // than staying open on nothing, to reappear if a redo brings the territory back (ARCH-002).
  useEffect(() => {
    if (!gone) return
    console.warn(`[Cartographer] the territory "${request.id}" is gone; its menu was closed.`)
    onClose()
  }, [gone, request.id, onClose])

  // Render
  if (territory === undefined) return null
  return (
    <KnownTerritoryMenu
      territory={territory}
      at={request.at}
      moves={availableMoves(document, territory.id)}
      restack={restackTerritory}
      onResult={onResult}
      onEdit={onEdit}
      onSync={cms.mode === 'offline' ? handleSync : null}
      onCopy={askCopy}
      paste={pasteCommand(held, territory.name, action)}
      onPaste={askPaste}
      onClose={onClose}
    />
  )
}
