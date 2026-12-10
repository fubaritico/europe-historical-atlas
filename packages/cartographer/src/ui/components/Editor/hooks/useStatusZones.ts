import { useRef } from 'react'

import type { RefObject } from 'react'

/** The status bar's four zones, written into imperatively — never React state. */
export interface StatusZones {
  /** The pointer's position. */
  status: RefObject<HTMLElement | null>
  /** The action and its subject. */
  action: RefObject<HTMLElement | null>
  /** What a gesture did. */
  result: RefObject<HTMLElement | null>
  /** What is under the pointer. */
  feature: RefObject<HTMLElement | null>
}

/**
 * The status bar's four zones, owned by the shell and written on every pointer sample (`MapArea`).
 * @returns one ref per zone
 */
export function useStatusZones(): StatusZones {
  // Refs
  const status = useRef<HTMLElement | null>(null)
  const action = useRef<HTMLElement | null>(null)
  const result = useRef<HTMLElement | null>(null)
  const feature = useRef<HTMLElement | null>(null)

  // Return
  return { status, action, result, feature }
}
