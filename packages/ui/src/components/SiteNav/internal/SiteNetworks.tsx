import { useTranslation } from '../../../hooks/useTranslation'
import { SITE_NAV_MESSAGES } from '../i18n'
import { SITE_NETWORKS } from '../sitePages'

import { SocialButton } from './SocialButton'

/**
 * The three networks in their round buttons (lot B, `.soc`), a list named for a screen reader — in the bar, after its
 * rule, and at the foot of the menu.
 * @returns the list
 */
export function SiteNetworks() {
  // Context
  const t = useTranslation(SITE_NAV_MESSAGES)

  // Render
  return (
    <ul className="atlas-site__social" aria-label={t('social')}>
      {SITE_NETWORKS.map((network) => (
        <li key={network}>
          <SocialButton network={network} label={t(network)} />
        </li>
      ))}
    </ul>
  )
}
