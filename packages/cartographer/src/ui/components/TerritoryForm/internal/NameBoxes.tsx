import { Checkbox } from '@fubaritico/react/Checkbox'
import { useId } from 'react'

import { useTranslation } from '../../../hooks/useTranslation'
import { TERRITORY_FORM_MESSAGES } from '../i18n'

import type { TerritoryFieldsProps } from '../territoryFieldsProps'
import type { ChangeEvent } from 'react'

/**
 * How the map writes the name: the box that writes it at all (CARTO-599, the dev, 2026-11-29: the names shown are chosen
 * by hand) and the box that writes the short one everywhere, even where the full one fits (the dev, 2026-10-29: *« je
 * veux pouvoir, dans certains cas, forcer le nom court »*).
 *
 * **The short name's box is greyed while the name is hidden, its value kept** — there is no name to shorten. **Nothing
 * else greys a box**: a territory folded into its suzerain keeps both free (the dev, 2026-11-29, on the greying the ticket
 * asked for: a rule that *« restreint, qui contraint »* — the box alone decides, whatever « Montrer dans l'atlas » says).
 * @param props - the draft and the two callbacks
 * @param props.draft - the form's values
 * @param props.onShowName - called with the first box's new state
 * @param props.onForceShortName - called with the second's
 * @returns the two boxes, as a fragment
 */
export function NameBoxes({
  draft,
  onShowName,
  onForceShortName,
}: Pick<TerritoryFieldsProps, 'draft' | 'onShowName' | 'onForceShortName'>) {
  // Context
  const t = useTranslation(TERRITORY_FORM_MESSAGES)

  // Ids
  const hint = useId()

  // Handlers
  const handleShow = (event: ChangeEvent<HTMLInputElement>) => {
    onShowName(event.target.checked)
  }
  const handleForce = (event: ChangeEvent<HTMLInputElement>) => {
    onForceShortName(event.target.checked)
  }

  // Render
  return (
    <>
      {/* A field's row with no label, as « Montrer dans l'atlas »: the line under the box says what unticking does. */}
      <div className="ui-field">
        <Checkbox
          size="sm"
          label={t('showName')}
          checked={draft.showName}
          aria-describedby={hint}
          onChange={handleShow}
        />
        <p id={hint} className="ui-field__message">
          {t('showNameHint')}
        </p>
      </div>
      <Checkbox
        size="sm"
        label={t('forceShortName')}
        checked={draft.forceShortName}
        disabled={!draft.showName}
        onChange={handleForce}
      />
    </>
  )
}
