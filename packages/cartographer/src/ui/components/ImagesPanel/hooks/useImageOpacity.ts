import { useRef } from 'react'

/** What an opacity slider reports, and how. */
export interface ImageOpacityHandlers {
  /** The slider moved to a value. */
  onMove: (value: number) => void
  /** The slider was let go. */
  onEnd: () => void
}

/**
 * The gesture of an image's opacity slider: each move is a preview, and the end of the gesture records — **only when
 * the opacity did move**, so a click that changes nothing leaves no step to undo.
 * @param id - the image's id
 * @param onPreview - show an opacity now, record nothing
 * @param onCommit - record what the gesture did
 * @returns the two handlers of the slider
 */
export function useImageOpacity(
  id: string,
  onPreview: (id: string, opacity: number) => void,
  onCommit: (id: string) => void
): ImageOpacityHandlers {
  // Refs
  const moved = useRef(false)

  // Return
  return {
    onMove: (value) => {
      moved.current = true
      onPreview(id, value)
    },
    onEnd: () => {
      if (!moved.current) return
      moved.current = false
      onCommit(id)
    },
  }
}
