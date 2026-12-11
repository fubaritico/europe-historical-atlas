import { useTranslation } from '../../../hooks/useTranslation'
import { IMAGES_PANEL_MESSAGES } from '../i18n'

import { AxisButton } from './AxisButton'
import { StyleButton } from './StyleButton'
import { WarpSliders } from './WarpSliders'

import type { WarpActions, WarpStyle } from '../hooks/useWarpActions'
import type { ArcWarp, ImageWarp } from '@europe-historical-atlas/core/editor/imageWarp'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/** The axes of an arc, in the order of their buttons. */
const AXES: readonly ArcWarp['axis'][] = ['horizontal', 'vertical']

/** The styles, in the order of their buttons. */
const STYLES: readonly WarpStyle[] = ['none', 'arc', 'cone']

/**
 * The envelope of the image selected (EHA-699): its style — none, the arc of Illustrator, or the plate's cone — and the
 * sliders of that style.
 * @param props - the image and what the controls do
 * @param props.image - the image selected
 * @param props.actions - the three callbacks
 * @returns the group of controls
 */
export function WarpFields({ image, actions }: { image: ReferenceImage; actions: WarpActions }) {
  // Context
  const t = useTranslation(IMAGES_PANEL_MESSAGES)

  // Derived
  const { id, name, warp } = image
  const current: WarpStyle = warp === undefined ? 'none' : warp.style

  // Handlers
  const handlePreview = (next: ImageWarp) => {
    actions.onPreview(id, next)
  }
  const handleCommit = () => {
    actions.onCommit(id, name)
  }
  // A button already pressed changes nothing, so it records nothing.
  const handleStyle = (style: WarpStyle) => {
    if (style !== current) actions.onStyle(id, name, style)
  }
  const handleAxis = (axis: ArcWarp['axis']) => {
    if (warp?.style === 'arc' && warp.axis !== axis) actions.onAxis(id, name, warp, axis)
  }

  // Render
  return (
    <div className="image-warp" role="group" aria-label={t('warpFor', { name })}>
      <div className="image-warp__styles" role="group" aria-label={t('styleFor')}>
        {STYLES.map((style) => (
          <StyleButton
            key={style}
            style={style}
            pressed={current === style}
            onChoose={handleStyle}
          />
        ))}
      </div>
      {warp?.style === 'arc' && (
        <div className="image-warp__styles" role="group" aria-label={t('axisFor')}>
          {AXES.map((axis) => (
            <AxisButton key={axis} axis={axis} pressed={warp.axis === axis} onChoose={handleAxis} />
          ))}
        </div>
      )}
      {warp !== undefined && (
        <WarpSliders warp={warp} onPreview={handlePreview} onCommit={handleCommit} />
      )}
    </div>
  )
}
