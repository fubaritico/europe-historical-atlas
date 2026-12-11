import { Slider } from '@fubaritico/react/Slider'

import { useSliderGesture } from '../hooks/useSliderGesture'

import type { ImageWarp } from '@europe-historical-atlas/core/editor/imageWarp'

/**
 * One slider of the envelope (EHA-699): its name, the slider and its figure. It shows at once and records once.
 * @param props - the row and what it reports
 * @param props.label - the slider's name
 * @param props.value - its value, from −100 to 100
 * @param props.next - the envelope the slider makes of a new value
 * @param props.onPreview - the slider moved: the envelope with the new value
 * @param props.onCommit - the slider was let go
 * @returns the three cells of the row
 */
export function WarpSlider({
  label,
  value,
  next,
  onPreview,
  onCommit,
}: {
  label: string
  value: number
  next: (value: number) => ImageWarp
  onPreview: (next: ImageWarp) => void
  onCommit: () => void
}) {
  // Handlers
  const handlePreview = (moved: number) => {
    onPreview(next(moved))
  }
  const gesture = useSliderGesture(handlePreview, onCommit)

  // Render
  return (
    <div className="image-warp__row">
      <span className="image-warp__label">{label}</span>
      <Slider
        aria-label={label}
        min={-100}
        max={100}
        value={value}
        onChange={gesture.onMove}
        onChangeComplete={gesture.onEnd}
        size="sm"
      />
      <span className="layer-row__figure">{value}%</span>
    </div>
  )
}
