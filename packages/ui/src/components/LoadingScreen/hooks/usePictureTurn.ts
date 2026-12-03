import { useEffect, useState } from 'react'

/** How long a picture of the loading screen stays before the next fades in, in milliseconds. */
export const PICTURE_TURN_MS = 5000

/**
 * Which picture of the loading screen is shown: each in turn, `PICTURE_TURN_MS` apart, back to the first after the
 * last. **Still when the reader asked for less motion**: the first picture stays.
 * @param count - how many pictures there are
 * @param still - whether the pictures stay still
 * @returns the index of the picture shown, `0` when there is none
 */
export function usePictureTurn(count: number, still: boolean): number {
  // State
  const [turn, setTurn] = useState(0)

  // Effects
  useEffect(() => {
    if (still || count < 2) return
    const timer = window.setInterval(() => {
      setTurn((current) => current + 1)
    }, PICTURE_TURN_MS)
    return () => {
      window.clearInterval(timer)
    }
  }, [count, still])

  // Return
  return count === 0 || still ? 0 : turn % count
}
