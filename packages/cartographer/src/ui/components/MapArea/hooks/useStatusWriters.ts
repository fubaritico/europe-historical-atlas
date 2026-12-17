import { useCallback } from 'react'

import { writeAction, writeFeature, writePosition, writeResult } from '../../../utils/statusBar'

import type { RefObject } from 'react'

/** The status bar's four zones, owned by the shell. */
export interface StatusZoneRefs {
  /** The pointer's position. */
  statusRef: RefObject<HTMLElement | null>
  /** The action and its subject. */
  actionRef: RefObject<HTMLElement | null>
  /** What a gesture did. */
  resultRef: RefObject<HTMLElement | null>
  /** What is under the pointer. */
  featureRef: RefObject<HTMLElement | null>
}

/** What the canvas writes the status bar with. */
export interface StatusWriters {
  /** Write the pointer's position, or clear it off the map. */
  handleHover: (lonLat: [number, number] | null) => void
  /** Write the action and its subject, or clear it. */
  handleAction: (sentence: string | null) => void
  /** Write what a gesture did, or clear it. */
  handleResult: (message: string | null) => void
  /** Write what is under the pointer, or clear it. */
  handleFeature: (feature: string | null) => void
}

/**
 * The canvas's writers into the status bar, **the same across renders**: a new one would restart the canvas, whose ref
 * callback depends on them (`useSurface`, CARTO-336).
 * @param refs - the bar's four zones
 * @returns the four writers
 */
export function useStatusWriters(refs: StatusZoneRefs): StatusWriters {
  // Derived
  const { statusRef, actionRef, resultRef, featureRef } = refs

  // Handlers
  const handleHover = useCallback(
    (lonLat: [number, number] | null) => {
      writePosition(statusRef.current, lonLat)
    },
    [statusRef]
  )
  const handleAction = useCallback(
    (sentence: string | null) => {
      writeAction(actionRef.current, sentence)
    },
    [actionRef]
  )
  const handleResult = useCallback(
    (message: string | null) => {
      writeResult(resultRef.current, message)
    },
    [resultRef]
  )
  const handleFeature = useCallback(
    (feature: string | null) => {
      writeFeature(featureRef.current, feature)
    },
    [featureRef]
  )

  // Return
  return { handleHover, handleAction, handleResult, handleFeature }
}
