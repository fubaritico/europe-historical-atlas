import { STACKING_MOVES } from '@europe-historical-atlas/core/editor/stacking'

import type { StackingMove } from '@europe-historical-atlas/core/editor/stacking'

/**
 * Run what the menu chose: a command, the menu closed first so a dialogue it opens takes the focus; or a stacking move.
 * @param value - the item's value
 * @param commands - the commands by value, `null` for one that cannot act
 * @param onMove - applies a stacking move
 * @param onClose - closes the menu
 */
export function runChosen(
  value: string,
  commands: Readonly<Record<string, (() => void) | null>>,
  onMove: (move: StackingMove) => void,
  onClose: () => void
): void {
  const command = commands[value]
  if (command !== undefined && command !== null) {
    onClose()
    command()
    return
  }
  const move = STACKING_MOVES.find((candidate) => candidate === value)
  if (move === undefined) {
    console.error(`[Cartographer] the stacking menu chose "${value}", which is no command.`)
    return
  }
  onMove(move)
  onClose()
}
