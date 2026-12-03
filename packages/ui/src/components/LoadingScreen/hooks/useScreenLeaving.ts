import { useEffect, useState } from 'react'

/** How long the loading screen takes to fade out over the map, in milliseconds (the splash's, before ATLAS-523). */
export const SCREEN_FADE_MS = 420

/** Where the loading screen is in its life: up, fading out over the map, or gone. */
export type ScreenPhase = 'up' | 'leaving' | 'gone'

/**
 * The loading screen's life: up while the atlas is opening, then fading out for `SCREEN_FADE_MS` — at once when the
 * reader asked for less motion — then gone, unmounted, so nothing of it is left over the map or for a screen reader.
 * @param opening - whether the atlas is still opening
 * @param still - whether the reader asked for less motion
 * @returns the screen's phase
 */
export function useScreenLeaving(opening: boolean, still: boolean): ScreenPhase {
  // State
  const [gone, setGone] = useState(!opening)

  // Effects
  useEffect(() => {
    if (opening) return
    const timer = window.setTimeout(
      () => {
        setGone(true)
      },
      still ? 0 : SCREEN_FADE_MS
    )
    return () => {
      window.clearTimeout(timer)
    }
  }, [opening, still])

  // Return
  if (opening) return 'up'
  return gone ? 'gone' : 'leaving'
}
