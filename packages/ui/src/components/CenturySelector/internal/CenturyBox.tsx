import { Frame } from '../../Frame'

import type { CenturyListState } from '../hooks/useCenturyList'
import type { AnimationEvent, ReactNode } from 'react'

/** What the box needs. */
export interface CenturyBoxProps {
  /** The list's state: shown or not, open or on its way out, and the end of its way out. */
  list: CenturyListState
  /** The list. */
  children: ReactNode
}

/**
 * The frame the list of the centuries opens in — « Palmette » for now (the dev, 2026-11-30, ATLAS-609) — sliding in
 * from off screen, and back out when it closes (`ui/styles/interface.css`, `.atlas-century__box`). On its way out it is
 * `inert` and hidden from assistive technology: the list is closed, only its picture is still moving.
 * @param props - the list's state and the list
 * @param props.list - the list's state
 * @param props.children - the list
 * @returns the box; nothing while the list is closed
 */
export function CenturyBox({ list, children }: Readonly<CenturyBoxProps>) {
  // Derived
  const closing = !list.open

  // Handlers
  const onAnimationEnd = (event: AnimationEvent<HTMLDivElement>): void => {
    if (closing && event.target === event.currentTarget) list.settled()
  }

  // Render
  if (!list.shown) return null
  return (
    <div
      className="atlas-century__box"
      data-closing={closing}
      inert={closing}
      aria-hidden={closing || undefined}
      onAnimationEnd={onAnimationEnd}
    >
      <Frame variant="palmette">{children}</Frame>
    </div>
  )
}
