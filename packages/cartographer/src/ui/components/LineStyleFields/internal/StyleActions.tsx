import { useTranslation } from '../../../hooks/useTranslation'
import { StyleClipboard } from '../../StyleClipboard'
import { LINE_STYLE_MESSAGES } from '../i18n'

import type { CopiedLineStyle } from '../../../../state/toolSlice'

/**
 * « Actions » (the dev's mockup, 2026-12-08): its label on the left, the copy and paste of the whole style on the right.
 * @param props - the style in force, the one kept, and the callbacks
 * @param props.style - the style in force — a pattern mixed over the stretch already given as the rule's
 * @param props.copied - the style kept to paste, or `null`
 * @param props.onCopy - keep the style in force
 * @param props.onStyle - lay the kept style, as one step
 * @returns the row
 */
export function StyleActions({
  style,
  copied,
  onCopy,
  onStyle,
}: {
  style: CopiedLineStyle
  copied: CopiedLineStyle | null
  onCopy: (style: CopiedLineStyle) => void
  onStyle: (style: CopiedLineStyle) => void
}) {
  // Context
  const t = useTranslation(LINE_STYLE_MESSAGES)

  // Handlers
  const handleCopy = () => {
    onCopy(style)
  }
  const handlePaste = () => {
    if (copied !== null) onStyle(copied)
  }

  // Render
  return (
    <div className="line-style__section line-style__actions">
      <span className="line-style__label">{t('actions')}</span>
      <div className="line-style__clipboard">
        <StyleClipboard
          copyLabel={t('copy')}
          pasteLabel={t('paste')}
          nothingToPaste={t('nothingToPaste')}
          canPaste={copied !== null}
          onCopy={handleCopy}
          onPaste={handlePaste}
        />
      </div>
    </div>
  )
}
