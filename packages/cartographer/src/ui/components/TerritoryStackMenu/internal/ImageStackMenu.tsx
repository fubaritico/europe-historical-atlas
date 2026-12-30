import { Menu } from '@fubaritico/react/Menu'

import { STACKING_MOVES } from '@europe-historical-atlas/core/editor/stacking'

import { useShortcut } from '../../../hooks/useShortcut'
import { useTranslation } from '../../../hooks/useTranslation'
import { ACTION_MESSAGES } from '../../../i18n/actions'
import { useDismiss } from '../hooks/useDismiss'
import { useInsideWindow } from '../hooks/useInsideWindow'
import { TERRITORY_STACK_MENU_MESSAGES } from '../i18n'
import { stackItem } from '../utils/stackItem'

import type { ViewportPoint } from '../../../../viewport/viewport'
import type { StackingMove } from '@europe-historical-atlas/core/editor/stacking'

/** The value of the lock's item. */
const LOCK = 'lock'

/** What the menu of a reference image shows and reports. Never the store: `ImagesPanel` reads it and hands literals. */
export interface ImageStackMenuProps {
  /** The image's file name — the menu's accessible name. */
  name: string
  /** Where it opens, in viewport pixels — the right-click on the image's row. */
  at: ViewportPoint
  /** Whether the image is locked: the first item unlocks it then. */
  locked: boolean
  /** Which moves would change anything; the others are disabled. */
  moves: Record<StackingMove, boolean>
  /** A stacking command was chosen. */
  onChoose: (move: StackingMove) => void
  /** « Verrouiller l'image » or « Déverrouiller l'image » was chosen. */
  onToggleLock: () => void
  /** ‹escape›, a press outside, or a command chosen. */
  onClose: () => void
}

/**
 * The context menu of a row of `{Images}` (CARTO-708, the dev, 2026-12-13: « comme pour les États »): the lock, then the
 * four stacking commands with their keys — the territories' menu (`TerritoryStackMenu`), its placement and its dismissal.
 * @param props - the image, the point, its lock, the enabled moves and the callbacks
 * @param props.name - the image's file name
 * @param props.at - where the menu opens, kept inside the window
 * @param props.locked - whether the image is locked
 * @param props.moves - which stacking commands would change anything
 * @param props.onChoose - applies the stacking command chosen
 * @param props.onToggleLock - locks or unlocks the image
 * @param props.onClose - closes the menu
 * @returns the menu
 */
export function ImageStackMenu({
  name,
  at,
  locked,
  moves,
  onChoose,
  onToggleLock,
  onClose,
}: ImageStackMenuProps) {
  // Context
  const t = useTranslation(TERRITORY_STACK_MENU_MESSAGES)
  const action = useTranslation(ACTION_MESSAGES)
  const shortcut = useShortcut()

  // Refs
  const shell = useInsideWindow(at)

  // Handlers
  const handleSelect = (value: string) => {
    if (value === LOCK) {
      onClose()
      onToggleLock()
      return
    }
    const move = STACKING_MOVES.find((candidate) => candidate === value)
    if (move === undefined) {
      console.error(`[Cartographer] the image menu chose "${value}", which is no command.`)
      return
    }
    onChoose(move)
    onClose()
  }

  // Effects
  useDismiss(shell, onClose)

  // Render
  return (
    <div ref={shell} className="territory-stack-menu" style={{ left: at.x, top: at.y }}>
      <Menu
        variant="dark"
        aria-label={t('menuLabel', { name })}
        onClose={onClose}
        onSelect={handleSelect}
      >
        <Menu.Item index={0} value={LOCK}>
          <span className="territory-stack-menu__label">
            {action(locked ? 'unlockImage' : 'lockImage')}
          </span>
        </Menu.Item>
        {STACKING_MOVES.map((move, index) =>
          stackItem(move, action(move), index + 1, moves[move], shortcut(move))
        )}
      </Menu>
    </div>
  )
}
