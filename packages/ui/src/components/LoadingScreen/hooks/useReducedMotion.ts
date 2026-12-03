import { useSyncExternalStore } from 'react'

/** The media query of a reader who asked the screen to move as little as possible. */
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

/**
 * Listen to the reader's motion setting.
 * @param onChange - called when it changes
 * @returns the unsubscription
 */
function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION_QUERY)
  query.addEventListener('change', onChange)
  return () => {
    query.removeEventListener('change', onChange)
  }
}

/**
 * Read the reader's motion setting.
 * @returns whether they asked for less motion
 */
function snapshot(): boolean {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches
}

/**
 * The setting when there is no reader — the screen drawn into the page at the build: motion, as most readers have it;
 * the page's own sheet still stills it for one who asked (`prefers-reduced-motion` in `loading-screen.css`, `logo.css`).
 * @returns `false`
 */
function serverSnapshot(): boolean {
  return false
}

/**
 * Whether the reader asked the screen to move as little as possible — followed as it changes, so the loading screen's
 * pictures stop turning the moment it is set (WCAG 2.2.2).
 * @returns `true` when they asked for less motion
 */
export function useReducedMotion(): boolean {
  // Return
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot)
}
