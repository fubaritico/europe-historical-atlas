import { imageModeTakes } from './imageGestures'

import type { LiveCanvas } from './liveCanvas'

/**
 * How the surface's listeners are added: each with its removal recorded in the same call, so the two lists cannot
 * differ — and the presses on a reference image taken by the images' mode before the tools see them (CARTO-697).
 * @param it - the attachment, whose surface listens
 * @param removers - where each listener's removal is recorded
 * @returns the function that adds a listener
 */
export function listener(
  it: LiveCanvas,
  removers: (() => void)[]
): <K extends keyof HTMLElementEventMap>(
  type: K,
  handler: (event: HTMLElementEventMap[K]) => void,
  options?: AddEventListenerOptions
) => void {
  return (type, handler, options) => {
    const gated = (event: Event): void => {
      if (!imageModeTakes(it, type, event)) handler(event as HTMLElementEventMap[typeof type])
    }
    it.node.addEventListener(type, gated, options)
    removers.push(() => {
      it.node.removeEventListener(type, gated, options)
    })
  }
}
