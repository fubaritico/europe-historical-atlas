import { useTranslation } from '../../../hooks/useTranslation'
import { IMAGES_PANEL_MESSAGES } from '../i18n'
import { warpRows } from '../utils/warpRows'

import { WarpSlider } from './WarpSlider'

import type { ImageWarp } from '@europe-historical-atlas/core/editor/imageWarp'

/**
 * The sliders of an envelope's style: three for the arc, two for the cone.
 * @param props - the envelope and what its sliders report
 * @param props.warp - the envelope
 * @param props.onPreview - a slider moved: the envelope with the new value
 * @param props.onCommit - a slider was let go
 * @returns the rows
 */
export function WarpSliders({
  warp,
  onPreview,
  onCommit,
}: {
  warp: ImageWarp
  onPreview: (next: ImageWarp) => void
  onCommit: () => void
}) {
  // Context
  const t = useTranslation(IMAGES_PANEL_MESSAGES)

  // Render
  return (
    <>
      {warpRows(warp).map(({ key, label, value, next }) => (
        <WarpSlider
          key={key}
          label={t(label)}
          value={value}
          next={next}
          onPreview={onPreview}
          onCommit={onCommit}
        />
      ))}
    </>
  )
}
