import { Button } from '@fubaritico/react/Button'

import { useTranslation } from '../../../hooks/useTranslation'
import { IMAGES_PANEL_MESSAGES } from '../i18n'

import type { WarpStyle } from '../hooks/useWarpActions'
import type { ImagesPanelMessageKey } from '../i18n'

/** The button's label of each style. */
const STYLE_LABEL: Readonly<Record<WarpStyle, ImagesPanelMessageKey>> = {
  none: 'warpNone',
  arc: 'warpArc',
  cone: 'warpCone',
}

/**
 * One style's button: pressed when it is the image's.
 * @param props - the style and what it does
 * @param props.style - the style
 * @param props.pressed - whether it is the image's
 * @param props.onChoose - the button was pressed
 * @returns the button
 */
export function StyleButton({
  style,
  pressed,
  onChoose,
}: {
  style: WarpStyle
  pressed: boolean
  onChoose: (style: WarpStyle) => void
}) {
  // Context
  const t = useTranslation(IMAGES_PANEL_MESSAGES)

  // Handlers
  const handleChoose = () => {
    onChoose(style)
  }

  // Render
  return (
    <Button
      type="button"
      size="sm"
      variant={pressed ? 'primary' : 'secondary'}
      aria-pressed={pressed}
      onClick={handleChoose}
    >
      {t(STYLE_LABEL[style])}
    </Button>
  )
}
