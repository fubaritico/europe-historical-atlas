import { useTranslation } from '../../../hooks/useTranslation'
import { LINE_PANEL_MESSAGES } from '../i18n'

import { ScopeButton } from './ScopeButton'

import type { LineScope } from '../lineScope'

/**
 * « Sélection » (the dev's mockup, 2026-12-08): its label, then the two scopes as one segmented control — this stretch,
 * or the whole border with its one neighbour.
 * @param props - the scope chosen, whether the whole border can be dressed, and the callback
 * @param props.scope - the scope chosen
 * @param props.canDressBorder - whether the stretch runs against exactly one neighbour
 * @param props.onScope - a scope was chosen
 * @returns the section
 */
export function ScopeSection({
  scope,
  canDressBorder,
  onScope,
}: {
  scope: LineScope
  canDressBorder: boolean
  onScope: (scope: LineScope) => void
}) {
  // Context
  const t = useTranslation(LINE_PANEL_MESSAGES)

  // Render
  return (
    <div className="line-style__section">
      <span className="line-style__label" aria-hidden="true">
        {t('scope')}
      </span>
      <div className="line-panel__scope" role="radiogroup" aria-label={t('scope')}>
        {(['stretch', 'border'] as const).map((value) => (
          <ScopeButton
            key={value}
            value={value}
            scope={scope}
            canDressBorder={canDressBorder}
            onScope={onScope}
          />
        ))}
      </div>
    </div>
  )
}
