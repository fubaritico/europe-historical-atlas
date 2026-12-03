import { Button } from '@fubaritico/react'

import { useTranslation } from '../../../hooks/useTranslation'
import { SiteName } from '../../SiteName'
import { SITE_NAV_MESSAGES } from '../i18n'

/** What the menu's head needs. */
export interface SiteMenuHeadProps {
  /** Closes the menu, the focus back to the Λ. */
  onClose: () => void
}

/**
 * The menu's head (lot B, plates 19 and 22): the Λ in its round and the atlas's name, drawn — the menu is in the bar's
 * navigation, already named —, and the round × that closes it (lot B's `.vbtn`).
 * @param props - how to close the menu
 * @param props.onClose - closes it
 * @returns the head
 */
export function SiteMenuHead({ onClose }: Readonly<SiteMenuHeadProps>) {
  // Context
  const t = useTranslation(SITE_NAV_MESSAGES)

  // Render
  return (
    <div className="atlas-site__menu-head">
      <span className="atlas-site__brand" aria-hidden="true">
        <span className="atlas-site__mark">Λ</span>
        <SiteName className="atlas-site__name" />
      </span>
      <Button
        type="button"
        variant="ghost"
        className="atlas-site__close"
        aria-label={t('close')}
        onClick={onClose}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </Button>
    </div>
  )
}
