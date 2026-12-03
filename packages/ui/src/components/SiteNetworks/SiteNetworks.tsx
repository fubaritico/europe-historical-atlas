import { useTranslation } from '../../hooks/useTranslation'

import { SITE_NETWORKS_MESSAGES } from './i18n'
import { SocialButton } from './internal/SocialButton'
import { SITE_NETWORKS } from './socialNetworks'

/**
 * The three networks in their round buttons (lot B, `.soc`), a list named for a screen reader — in the site's bar after
 * its rule, at the foot of its menu, and in the site's footer (ATLAS-616): one piece, wherever the networks are shown.
 * @returns the list
 */
export function SiteNetworks() {
  // Context
  const t = useTranslation(SITE_NETWORKS_MESSAGES)

  // Render
  return (
    // `role="list"`: Safari drops a list's role once its markers are removed (`list-style: none`).
    <ul className="atlas-site-networks" role="list" aria-label={t('social')}>
      {SITE_NETWORKS.map((network) => (
        <li key={network}>
          <SocialButton network={network} label={t(network)} />
        </li>
      ))}
    </ul>
  )
}
