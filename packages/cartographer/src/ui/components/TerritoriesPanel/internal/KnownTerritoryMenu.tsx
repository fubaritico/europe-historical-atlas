import { useLocale } from '../../../hooks/useLocale'
import { arrangeTerritory, arrangeWords } from '../../../utils/arrange'
import { ErrorBoundary } from '../../ErrorBoundary'
import { TerritoryStackMenu } from '../../TerritoryStackMenu'

import type { ViewportPoint } from '../../../../viewport/viewport'
import type { Restack } from '../../../utils/arrange'
import type { PasteCommand } from '../../../utils/pasteCommand'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'
import type { StackingMove } from '@europe-historical-atlas/core/editor/stacking'

/** What the menu of a territory known to exist needs. */
interface KnownTerritoryMenuProps {
  /** The territory, resolved by the binding: it exists for as long as this menu does. */
  territory: YearTerritory
  /** Where the menu opens, in viewport pixels. */
  at: ViewportPoint
  /** Which moves change something, read from the document. */
  moves: Record<StackingMove, boolean>
  /** Record a move as one step; `false` when the document refuses it. */
  restack: Restack
  /** Say what the command did. */
  onResult: (message: string | null) => void
  /** Open the territory's dialogue. */
  onEdit: (id: string) => void
  /** Open « Synchronize territory » on this territory, or `null` online. */
  onSync: (() => void) | null
  /** Copy a territory — whole, or its sheet alone. */
  onCopy: (id: string, what: 'all' | 'sheet') => void
  /** The paste onto this territory, named after what the clipboard holds. */
  paste: PasteCommand
  /** Paste onto a territory. */
  onPaste: (id: string) => void
  /** Close the menu. */
  onClose: () => void
}

/**
 * The menu of a territory that exists — split from the binding so its handlers are declared in its body,
 * with the territory already resolved: the binding returns nothing when an undo has taken it away.
 * @param props - the territory, the moves, and what each command does
 * @param props.territory - the territory the menu acts on, already resolved by the binding
 * @param props.at - where the menu opens, in viewport pixels
 * @param props.moves - which stacking moves change something, so which are enabled
 * @param props.restack - records a move as one step, `false` when the document refuses it
 * @param props.onResult - says what the command did
 * @param props.onEdit - opens the territory's dialogue, given its id
 * @param props.onSync - opens « Synchronize territory » on this territory, or `null` online
 * @param props.onCopy - copies a territory, whole or its sheet alone, given its id
 * @param props.paste - the paste onto this territory, named after what the clipboard holds
 * @param props.onPaste - pastes onto a territory, given its id
 * @param props.onClose - closes the menu
 * @returns the menu
 */
export function KnownTerritoryMenu({
  territory,
  at,
  moves,
  restack,
  onResult,
  onEdit,
  onSync,
  onCopy,
  paste,
  onPaste,
  onClose,
}: KnownTerritoryMenuProps) {
  // Context
  const locale = useLocale()

  // Derived
  const words = arrangeWords(locale)

  // Handlers
  const handleChoose = (move: StackingMove) => {
    // The menu offers only the moves that change something; `arrangeTerritory` says a refusal loudly.
    arrangeTerritory(restack, territory, move, onResult, words)
  }
  const handleEdit = () => {
    onEdit(territory.id)
  }
  const handleCopy = () => {
    onCopy(territory.id, 'all')
  }
  const handleCopySheet = () => {
    onCopy(territory.id, 'sheet')
  }
  const handlePaste = () => {
    onPaste(territory.id)
  }

  // Render
  return (
    <ErrorBoundary zone="stacking-menu" onDismiss={onClose}>
      <TerritoryStackMenu
        name={territory.name}
        at={at}
        moves={moves}
        onChoose={handleChoose}
        onEdit={handleEdit}
        onSync={onSync}
        onCopy={handleCopy}
        onCopySheet={handleCopySheet}
        paste={paste}
        onPaste={handlePaste}
        onClose={onClose}
      />
    </ErrorBoundary>
  )
}
