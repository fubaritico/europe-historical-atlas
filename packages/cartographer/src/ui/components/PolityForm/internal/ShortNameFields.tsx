import { Checkbox } from '@fubaritico/react/Checkbox'
import { Input } from '@fubaritico/react/Input'
import { useId } from 'react'

import { shortNameOf } from '@europe-historical-atlas/core/data/shortName'

import { useTranslation } from '../../../hooks/useTranslation'
import { POLITY_FORM_MESSAGES } from '../i18n'
import { textField } from '../utils/textField'

import type { PolityFieldsProps } from '../polityFieldsProps'
import type { ChangeEvent } from 'react'

/**
 * The names the map writes where the full one does not fit (CARTO-307), one a language — the French, the English
 * (CARTO-840) —, the box that writes it at all (CARTO-599, the dev, 2026-11-29: the names shown
 * are chosen by hand) and the box that writes the short one everywhere, even where the full one fits (the dev,
 * 2026-10-29: *« je veux pouvoir, dans certains cas, forcer le nom court »*).
 *
 * **The short name's box is greyed while the name is hidden, its value kept** — there is no name to shorten. **Nothing
 * else greys a box**: a polity folded into its suzerain keeps both free (the dev, 2026-11-29, on the greying the ticket
 * asked for: a rule that *« restreint, qui contraint »* — the box alone decides, whatever « Montrer dans l'atlas » says).
 * @param props - the form's props: the draft read, `onField`, `onShowName` and `onForceShortName` called
 * @returns the two fields and their boxes, as a fragment
 */
export function ShortNameFields(props: PolityFieldsProps) {
  // Context
  const t = useTranslation(POLITY_FORM_MESSAGES)

  // Ids
  const hint = useId()

  // Handlers
  const handleShow = (event: ChangeEvent<HTMLInputElement>) => {
    props.onShowName(event.target.checked)
  }
  const handleForce = (event: ChangeEvent<HTMLInputElement>) => {
    props.onForceShortName(event.target.checked)
  }

  // Render
  return (
    <>
      {/* Left empty, it shows greyed the last fallback, the name without its title — the CMS's own short name passes before it. */}
      <Input
        label={t('shortName')}
        placeholder={shortNameOf({
          name: props.draft.name,
          ...(props.draft.forceShortName ? { forceShortName: true } : {}),
        })}
        message={t('shortNameHint')}
        {...textField('shortName', props)}
      />
      <Input
        label={t('shortNameEn')}
        message={t('shortNameEnHint')}
        {...textField('shortNameEn', props)}
      />
      {/* A field's row with no label, as « Montrer dans l'atlas »: the line under the box says what unticking does. */}
      <div className="ui-field">
        <Checkbox
          size="sm"
          label={t('showName')}
          checked={props.draft.showName}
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
        checked={props.draft.forceShortName}
        disabled={!props.draft.showName}
        onChange={handleForce}
      />
    </>
  )
}
