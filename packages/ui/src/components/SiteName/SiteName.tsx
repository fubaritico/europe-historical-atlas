import clsx from 'clsx'

import { useTranslation } from '../../hooks/useTranslation'

import { SITE_NAME_MESSAGES } from './i18n'

/** The atlas's name as lot B draws it: its « A » written « λ », which Cinzel's capitals turn into the atlas's « Λ ». */
const DRAWN_NAME = 'Europe Historicλl λtlλs'

/** What the name takes. */
export interface SiteNameProps {
  /** A class for its place's styling — the bar's, the menu's, the foot's. */
  className?: string
}

/**
 * The atlas's name, in the bar, its menu and the site's foot (ATLAS-614, ATLAS-616): drawn with lot B's « λ » for a
 * sighted reader and hidden from a screen reader, which reads its plain spelling instead. One place for both
 * spellings; its look is its place's.
 * @param props - its place's class
 * @param props.className - its place's class
 * @returns the name
 */
export function SiteName({ className }: Readonly<SiteNameProps>) {
  // Context
  const t = useTranslation(SITE_NAME_MESSAGES)

  // Render
  return (
    <span className={clsx('atlas-site-name', className)}>
      <span className="atlas-visually-hidden">{t('name')}</span>
      <span aria-hidden="true">{DRAWN_NAME}</span>
    </span>
  )
}
