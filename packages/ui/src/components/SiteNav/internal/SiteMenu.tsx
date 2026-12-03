import { useTranslation } from '../../../hooks/useTranslation'
import { Frame } from '../../Frame'
import { SiteNetworks } from '../../SiteNetworks'
import { SITE_NAV_MESSAGES } from '../i18n'

import { SiteMenuHead } from './SiteMenuHead'
import { SiteMenuPages } from './SiteMenuPages'
import { SiteOrnament } from './SiteOrnament'

import type { SiteLink, SitePage } from '../sitePages'
import type { RefObject } from 'react'

/** What the menu needs. */
export interface SiteMenuProps {
  /** Its element's id, named by the Λ that opens it. */
  id: string
  /** Whether it is open: closed, it is still there, inert and hidden, so it can fade out. */
  open: boolean
  /** The page the reader is on, said « vous êtes ici »; `null` on a page that is none of the three. */
  current: SitePage | null
  /** How a page's link is made. */
  link: SiteLink
  /** The box, read by the menu's behaviour (`useSiteMenu`): the focus, a press outside it. */
  panel: RefObject<HTMLDivElement | null>
  /**
   * Closes it.
   * @param refocus - whether the focus goes back to the Λ
   */
  onClose: (refocus: boolean) => void
}

/**
 * The site's menu, opened by a touch on the folded bar's Λ (lot B, plates 19 and 22): **it replaces the Λ, at the same
 * place** — the atlas's window frame, its variant « Entrelacs » (the dev, 2026-12-02); its head (the Λ, the name, the ×); the ornament between two
 * rules; the three pages; « Suivre l'atlas » and the three networks. Its ×, Escape, a page chosen, a press or the focus
 * outside it close it (`useSiteMenu`).
 * @param props - its id, whether it is open, the page, the links and how to close it
 * @param props.id - its element's id
 * @param props.open - whether it is open
 * @param props.current - the page the reader is on
 * @param props.link - how a page's link is made
 * @param props.panel - the box's ref
 * @param props.onClose - closes it
 * @returns the menu
 */
export function SiteMenu({ id, open, current, link, panel, onClose }: Readonly<SiteMenuProps>) {
  // Context
  const t = useTranslation(SITE_NAV_MESSAGES)

  // Handlers
  const handleClose = (): void => {
    onClose(true)
  }

  // Render
  return (
    <div
      ref={panel}
      id={id}
      className="atlas-site__menu"
      data-open={open}
      inert={!open}
      aria-hidden={!open}
    >
      <Frame variant="entrelacs" className="atlas-site__menu-frame">
        <div className="atlas-site__menu-inner">
          <SiteMenuHead onClose={handleClose} />
          <div className="atlas-site__menu-rule" aria-hidden="true">
            <span />
            <SiteOrnament />
            <span />
          </div>
          <SiteMenuPages current={current} link={link} />
          <div className="atlas-site__follow">
            <span className="atlas-site__follow-label">{t('follow')}</span>
            <SiteNetworks />
          </div>
        </div>
      </Frame>
    </div>
  )
}
