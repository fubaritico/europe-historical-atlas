import { Button } from '@fubaritico/react/Button'

import { useTranslation } from '../../../hooks/useTranslation'
import { IMAGES_PANEL_MESSAGES } from '../i18n'

import type { ArcWarp } from '@europe-historical-atlas/core/editor/imageWarp'

/**
 * One axis' button of the arc: pressed when the arc bends that way.
 * @param props - the axis and what it does
 * @param props.axis - the axis
 * @param props.pressed - whether the arc bends that way
 * @param props.onChoose - the button was pressed
 * @returns the button
 */
export function AxisButton({
  axis,
  pressed,
  onChoose,
}: {
  axis: ArcWarp['axis']
  pressed: boolean
  onChoose: (axis: ArcWarp['axis']) => void
}) {
  // Context
  const t = useTranslation(IMAGES_PANEL_MESSAGES)

  // Handlers
  const handleChoose = () => {
    onChoose(axis)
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
      {t(axis === 'horizontal' ? 'axisHorizontal' : 'axisVertical')}
    </Button>
  )
}
