import { useCallback } from 'react'

import { canvasWords } from '../../../../canvas/canvasWords'
import { rasterToCanvas } from '../../../../canvas/tribeFeatherCache'
import { MAX_SNAP_REACH_KM } from '../../../../viewport/toolReach'
import { useLocaleStore } from '../../../hooks/useLocaleStore'
import { startSurface } from '../utils/startSurface'

import type { CanvasControllerDeps } from '../../../../canvas/controller'
import type { RefObject } from 'react'

/** What the surface is made of and talks to — the controller's dependencies the component is handed. */
export type SurfaceDeps = Omit<
  CanvasControllerDeps,
  'overlay' | 'maxSnapReachKm' | 'tribeImage' | 'words'
>

/**
 * The drawing surface's ref callback, **the same across renders while what the canvas is made of is the same**.
 *
 * React calls a new ref callback's cleanup and then the new one: an inline callback stopped and restarted the whole
 * canvas — its controller, its caches, its first paint — at every render of the editor, 3.6 s each time a panel entered
 * or left the column (measured 2026-12-17, CARTO-336). Its handlers must therefore be stable themselves (`MapArea`).
 * @param deps - the store, the backdrop, the layers, the handlers and the style
 * @param overlay - the overlay canvas, mounted before the surface
 * @returns the ref callback: starts the controller on the node, hands back its teardown
 */
export function useSurface(
  deps: SurfaceDeps,
  overlay: RefObject<HTMLCanvasElement | null>
): (node: HTMLCanvasElement | null) => (() => void) | undefined {
  // Context
  const localeStore = useLocaleStore()

  // Derived
  const { store, frame, backdropImage, seaImage, vectorLayers, landMask, style } = deps
  const { onHover, onAction, onResult, onFeature, colours, history, imageDesk } = deps

  // Return
  return useCallback(
    (node: HTMLCanvasElement | null) => {
      if (node === null) return undefined
      return startSurface(node, overlay.current, {
        store,
        frame,
        backdropImage,
        seaImage,
        vectorLayers,
        landMask,
        style,
        onHover,
        onAction,
        onResult,
        onFeature,
        colours,
        history,
        imageDesk,
        maxSnapReachKm: MAX_SNAP_REACH_KM,
        tribeImage: rasterToCanvas,
        // Asked at each gesture: the canvas is started once, and the language can change under it.
        words: () => canvasWords(localeStore.get()),
      })
    },
    [
      store,
      frame,
      backdropImage,
      seaImage,
      vectorLayers,
      landMask,
      style,
      onHover,
      onAction,
      onResult,
      onFeature,
      colours,
      history,
      imageDesk,
      overlay,
      localeStore,
    ]
  )
}
