import { useEffect } from 'react'

/**
 * End a drag when the window is left (Copilot's review of PR #8): its release goes elsewhere and never comes back, so
 * the drag would hang and refuse the next press. Listened again at each render, so the end reads the props of now.
 * @param dragging - whether a drag is in progress
 * @param end - what ends it, the cursor left at rest
 */
export function useEndOnBlur(dragging: () => boolean, end: () => void): void {
  // Effects
  useEffect(() => {
    const onBlur = (): void => {
      if (dragging()) end()
    }
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('blur', onBlur)
    }
  })
}
