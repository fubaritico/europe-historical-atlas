import type { LiveCanvas } from './liveCanvas'

/**
 * Match both backing stores to the element's box — which clears them both.
 * @param it - the attachment
 */
export function sizeSurfaces(it: LiveCanvas): void {
  const ratio = window.devicePixelRatio
  const width = Math.max(0, Math.round(it.node.clientWidth * ratio))
  const height = Math.max(0, Math.round(it.node.clientHeight * ratio))
  // Read at every resize and never cached at mount: a window dragged to a second screen changes it.
  it.ratio = ratio
  it.size = { width, height }
  it.node.width = width
  it.node.height = height
  it.overlay.node.width = width
  it.overlay.node.height = height
}
