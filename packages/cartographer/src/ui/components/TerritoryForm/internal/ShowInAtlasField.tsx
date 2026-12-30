import { Checkbox } from '@fubaritico/react/Checkbox'
import { useId } from 'react'

import { useTranslation } from '../../../hooks/useTranslation'
import { TERRITORY_FORM_MESSAGES } from '../i18n'

import type { AtlasBox } from '../../../utils/atlasBox'
import type { ChangeEvent } from 'react'

/**
 * The box « Montrer dans l'atlas » (CARTO-588, the dev, 2026-11-28): unticked, the atlas's general map folds the territory
 * into its suzerain; it stays drawn here. Shown for every territory that owes homage — a sovereign is always shown and
 * has no box (a direct vassal has it since 2026-11-29).
 * @param props - the box and where its change goes
 * @param props.box - whether it is ticked, or `null` when the territory has no box
 * @param props.onChange - called with the box's new state
 * @returns the box and what it does, or nothing
 */
export function ShowInAtlasField({
  box,
  onChange,
}: {
  box: AtlasBox | null
  onChange: (show: boolean) => void
}) {
  // Context
  const t = useTranslation(TERRITORY_FORM_MESSAGES)

  // Ids
  const hint = useId()

  // Handlers
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange(event.target.checked)
  }

  // Render
  if (box === null) return null
  return (
    // A field's row with no label: the box and its line sit in the controls' column, the line at a message's type.
    <div className="ui-field">
      {/* The line under the box is read with it: the label alone does not say what unticking does. */}
      <Checkbox
        size="sm"
        label={t('showInAtlas')}
        checked={box.shown}
        aria-describedby={hint}
        onChange={handleChange}
      />
      <p id={hint} className="ui-field__message">
        {t('showInAtlasHint')}
      </p>
    </div>
  )
}
