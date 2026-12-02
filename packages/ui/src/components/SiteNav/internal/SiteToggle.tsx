import { Button } from '@fubaritico/react'

import { useTranslation } from '../../../hooks/useTranslation'
import { SITE_NAV_MESSAGES } from '../i18n'

import type { RefObject } from 'react'

/** What the Λ needs. */
export interface SiteToggleProps {
  /** Its element, which takes the focus back when the menu is closed from inside. */
  toggle: RefObject<HTMLButtonElement | null>
  /** The menu's element id. */
  menuId: string
  /** Whether the menu is open. */
  open: boolean
  /** Opens the menu. */
  onOpen: () => void
}

/**
 * The folded bar's Λ (lot B, `.lam` in a folded `.site`): the design system's Button dressed as the Λ's round, shown
 * under 900 px only (`site.css`), which opens the site's menu — said to a screen reader as the site's menu, open or not.
 * @param props - its element, the menu it opens and whether it is open
 * @param props.toggle - its element
 * @param props.menuId - the menu's id
 * @param props.open - whether the menu is open
 * @param props.onOpen - opens the menu
 * @returns the button
 */
export function SiteToggle({ toggle, menuId, open, onOpen }: Readonly<SiteToggleProps>) {
  // Context
  const t = useTranslation(SITE_NAV_MESSAGES)

  // Render
  return (
    <Button
      ref={toggle}
      type="button"
      variant="ghost"
      className="atlas-site__mark atlas-site__toggle"
      aria-label={t('menu')}
      aria-expanded={open}
      aria-controls={menuId}
      onClick={onOpen}
    >
      <span aria-hidden="true">Λ</span>
    </Button>
  )
}
