import { choiceKeysOf } from '../../../../state/territoryChoice'

import type { ChoiceKeys } from '../../../../state/territoryChoice'
import type { ViewportPoint } from '../../../../viewport/viewport'
import type { MouseEvent } from 'react'

/**
 * A row's three pointer gestures: a click aims at its territory — with ‹ctrl›, ‹cmd› or ‹shift› it changes the choice of
 * several (`s26`), the keys handed on — a double-click opens its dialogue (`s07`),
 * a right-click its menu (`s16`).
 * @param id - the row's territory
 * @param onChoose - aim at it, given the keys the click was made with
 * @param onMenu - open its menu at the pointer
 * @param onEdit - open its dialogue
 * @returns the row's handlers
 */
export function rowGestures(
  id: string,
  onChoose: (id: string, keys: ChoiceKeys) => void,
  onMenu: (id: string, at: ViewportPoint) => void,
  onEdit: (id: string) => void
) {
  return {
    onClick: (event: MouseEvent) => {
      onChoose(id, choiceKeysOf(event))
    },
    onDoubleClick: () => {
      onEdit(id)
    },
    onContextMenu: (event: MouseEvent) => {
      event.preventDefault()
      onMenu(id, { x: event.clientX, y: event.clientY })
    },
  }
}
