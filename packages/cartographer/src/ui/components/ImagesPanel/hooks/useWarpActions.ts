import { useTranslation } from '../../../hooks/useTranslation'
import { IMAGES_PANEL_MESSAGES } from '../i18n'

import type { CartographerStoreHook } from '../../../../state/store'
import type { ArcWarp, ImageWarp } from '@europe-historical-atlas/core/editor/imageWarp'

/** The envelope styles the panel offers; `none` flattens the image. */
export type WarpStyle = 'none' | ImageWarp['style']

/** What the envelope controls do to an image. */
export interface WarpActions {
  /** A slider moved: show the envelope now, record nothing. */
  onPreview: (id: string, warp: ImageWarp) => void
  /** A slider was let go: record what it did. */
  onCommit: (id: string, name: string) => void
  /** A style was chosen: lay its neutral envelope and record the change at once. */
  onStyle: (id: string, name: string, style: WarpStyle) => void
  /** An axis was chosen for an arc: bend it that way and record the change at once. */
  onAxis: (id: string, name: string, warp: ArcWarp, axis: ArcWarp['axis']) => void
}

/** An envelope that changes nothing, of each style — what choosing a style lays, for the sliders to bend. */
const NEUTRAL: Readonly<Record<ImageWarp['style'], ImageWarp>> = {
  arc: { style: 'arc', axis: 'horizontal', bend: 0, horizontal: 0, vertical: 0 },
  cone: { style: 'cone', curvature: 0, centre: 0 },
}

/**
 * The binding of the envelope controls to the store: previews are the store's, each recorded as one step named for the
 * image, in the language of the moment.
 * @param store - the store the images live in
 * @returns the four callbacks
 */
export function useWarpActions(store: CartographerStoreHook): WarpActions {
  // Store actions
  const previewImageWarp = store((state) => state.previewImageWarp)
  const commit = store((state) => state.commit)

  // Context
  const t = useTranslation(IMAGES_PANEL_MESSAGES)

  // Return
  return {
    onPreview: (id, warp) => {
      previewImageWarp(id, warp)
    },
    onCommit: (_id, name) => {
      commit({ kind: 'image-warp', label: t('warpStep', { name }) })
    },
    onAxis: (id, name, warp, axis) => {
      if (!previewImageWarp(id, { ...warp, axis })) return
      commit({ kind: 'image-warp-style', label: t('warpStyleStep', { name }) })
    },
    onStyle: (id, name, style) => {
      if (!previewImageWarp(id, style === 'none' ? null : NEUTRAL[style])) return
      commit({ kind: 'image-warp-style', label: t('warpStyleStep', { name }) })
    },
  }
}
