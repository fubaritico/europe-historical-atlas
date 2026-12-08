import { useTranslation } from '../../../hooks/useTranslation'
import { LINE_STYLE_MESSAGES } from '../i18n'

import { StyleChoice } from './StyleChoice'

/** The one choice besides « everywhere »: from the second level of detail on. */
const CLOSE = 'close'

/**
 * « Visible » (the dev, 2026-12-08): where the atlas lays the dressing — everywhere, or close up only, from the second
 * level of detail on, the rule's line kept from afar. The Cartographer always draws it.
 * @param props - the choice in force and the callback
 * @param props.closeUpOnly - whether it is laid close up only, `null` at every level
 * @param props.onCloseUpOnly - a choice was made, `null` at every level
 * @returns the row
 */
export function ReachChoice({
  closeUpOnly,
  onCloseUpOnly,
}: {
  closeUpOnly: boolean | null
  onCloseUpOnly: (closeUpOnly: boolean | null) => void
}) {
  // Context
  const t = useTranslation(LINE_STYLE_MESSAGES)

  // Handlers
  const handleChoose = (reach: typeof CLOSE | null) => {
    onCloseUpOnly(reach === CLOSE ? true : null)
  }

  // Render
  return (
    <StyleChoice
      label={t('reach')}
      options={[
        { value: null, label: t('reachAll') },
        { value: CLOSE, label: t('reachClose') },
      ]}
      value={closeUpOnly === true ? CLOSE : null}
      onChoose={handleChoose}
    />
  )
}
