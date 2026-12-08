import { Input } from '@fubaritico/react/Input'
import { Slider } from '@fubaritico/react/Slider'

import { useTranslation } from '../../../hooks/useTranslation'
import { useOpacityDraft } from '../hooks/useOpacityDraft'
import { LINE_STYLE_MESSAGES } from '../i18n'

/**
 * The opacity's row (the dev, 2026-12-08: the {Layers} slider *"combiné avec un champ numérique contraint 0-100, en une
 * seule ligne"*): its label, the slider and the number in percent, laid when the change settles (`useOpacityDraft`).
 * An empty number gives the opacity back to the rule.
 * @param props - the opacity in force and the callback
 * @param props.opacity - from `0` to `1`, or `null` for the rule's
 * @param props.onOpacity - an opacity was laid, `null` for the rule's
 * @returns the row
 */
export function OpacityField({
  opacity,
  onOpacity,
}: {
  opacity: number | null
  onOpacity: (opacity: number | null) => void
}) {
  // Context
  const t = useTranslation(LINE_STYLE_MESSAGES)

  // State
  const draft = useOpacityDraft(opacity, onOpacity)

  // Render
  return (
    <>
      <span className="line-style__label" aria-hidden="true">
        {t('opacity')}
      </span>
      <div className="line-style__opacity">
        <Slider
          aria-label={t('opacity')}
          min={0}
          max={100}
          value={draft.sliderValue}
          onChange={draft.onSlide}
          onChangeComplete={draft.onSlideEnd}
          size="sm"
        />
        <Input
          className="line-style__number"
          size="sm"
          type="number"
          inputMode="numeric"
          min={0}
          max={100}
          step={1}
          aria-label={t('opacityValue')}
          placeholder={t('auto')}
          value={draft.shown}
          onChange={draft.onType}
          onBlur={draft.onBlur}
          onKeyDown={draft.onKey}
        />
        <span className="line-style__unit" aria-hidden="true">
          %
        </span>
      </div>
    </>
  )
}
