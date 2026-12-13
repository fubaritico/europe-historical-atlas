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
 * records — **only when a preview was taken**, so a click that changes nothing, or a drag the store refused all along,
 * leaves no step to undo.
 * @param onPreview - show a value now, record nothing; `false` when the value was refused
 * @param onCommit - record what the gesture did
 * @returns the two handlers of the slider
 */
export function useSliderGesture(
  onPreview: (value: number) => boolean,
  onCommit: () => void
): SliderGestureHandlers {
  // Refs
  const moved = useRef(false)

  // Return
  return {
    onMove: (value) => {
      if (onPreview(value)) moved.current = true
    },
    onEnd: () => {
      if (!moved.current) return
      moved.current = false
      onCommit()
    },
  }
}
