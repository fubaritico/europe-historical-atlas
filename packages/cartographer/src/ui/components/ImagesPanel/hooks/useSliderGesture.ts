import { useRef } from 'react'

/** What a slider reports, and how. */
export interface SliderGestureHandlers {
  /** The slider moved to a value. */
  onMove: (value: number) => void
  /** The slider was let go. */
  onEnd: () => void
}

/**
 * The gesture of a slider that shows at once and records once: each move is a preview, and the end of the gesture
 * records — **only when the slider did move**, so a click that changes nothing leaves no step to undo.
 * @param onPreview - show a value now, record nothing
 * @param onCommit - record what the gesture did
 * @returns the two handlers of the slider
 */
export function useSliderGesture(
  onPreview: (value: number) => void,
  onCommit: () => void
): SliderGestureHandlers {
  // Refs
  const moved = useRef(false)

  // Return
  return {
    onMove: (value) => {
      moved.current = true
      onPreview(value)
    },
    onEnd: () => {
      if (!moved.current) return
      moved.current = false
      onCommit()
    },
  }
}
