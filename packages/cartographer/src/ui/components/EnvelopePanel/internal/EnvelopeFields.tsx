import { Dropdown } from '@fubaritico/react/Dropdown'

import { PERCENT_RANGE } from '@europe-historical-atlas/core/editor/imageWarp'

import { useTranslation } from '../../../hooks/useTranslation'
import { SliderField } from '../../SliderField'
import { ENVELOPE_PANEL_MESSAGES } from '../i18n'
import { ENVELOPE_MODES, curvatureOf, modeOf } from '../utils/envelope'

import { EnvelopeButtons } from './EnvelopeButtons'

import type { EnvelopeActions } from '../hooks/useEnvelopeActions'
import type { EnvelopePanelMessageKey } from '../i18n'
import type { EnvelopeMode } from '../utils/envelope'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/** The name of each mode in the list. */
const MODE_LABEL: Readonly<Record<EnvelopeMode, EnvelopePanelMessageKey>> = {
  none: 'modeNone',
  arc: 'modeArc',
  cone: 'modeCone',
}

/**
 * The envelope of the image selected, as the dev's mockup draws it (2026-12-11): its **Mode**, its **Curvature**, the button
 * that merges the transformation — greyed once it is merged — and the one that resets the image, greyed while there is
 * nothing to reset.
 * @param props - the image and what the controls do
 * @param props.image - the image selected
 * @param props.actions - the callbacks
 * @returns the fields
 */
export function EnvelopeFields({
  image,
  actions,
}: {
  image: ReferenceImage
  actions: EnvelopeActions
}) {
  // Context
  const t = useTranslation(ENVELOPE_PANEL_MESSAGES)

  // Derived
  const { warp } = image
  const mode = modeOf(warp)

  // Handlers
  const handleMode = (chosen: string) => {
    const next = ENVELOPE_MODES.find((each) => each === chosen)
    if (next !== undefined && next !== mode) actions.onMode(image, next)
  }
  const handleCurve = (curvature: number): boolean =>
    warp !== undefined && actions.onCurve(image, warp, curvature)
  const handleEnd = () => {
    actions.onCurveEnd(image)
  }

  // Render
  return (
    <div className="image-fields">
      <div className="image-fields__row">
        <span className="image-fields__label" aria-hidden="true">
          {t('mode')}
        </span>
        <Dropdown
          aria-label={t('mode')}
          selectedValue={mode}
          onSelect={handleMode}
          options={ENVELOPE_MODES.map((each) => ({ value: each, label: t(MODE_LABEL[each]) }))}
        />
      </div>
      {warp !== undefined && (
        <SliderField
          label={t('curvature')}
          value={curvatureOf(warp)}
          {...PERCENT_RANGE}
          unit="%"
          onLive={handleCurve}
          onSettle={handleEnd}
        />
      )}
      <EnvelopeButtons image={image} actions={actions} />
    </div>
  )
}
