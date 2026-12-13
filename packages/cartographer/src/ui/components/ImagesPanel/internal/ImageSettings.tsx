import { useTranslation } from '../../../hooks/useTranslation'
import { IMAGES_PANEL_MESSAGES } from '../i18n'

import type { ReactNode } from 'react'

/**
 * The settings of an image opened under its row by its gear: a group named for the image, so its « Width » or its
 * « Reset » is told apart from another image's.
 * @param props - the image's name and the settings
 * @param props.name - the image's file name
 * @param props.children - the envelope and the transformation
 * @returns the list item
 */
export function ImageSettings({ name, children }: { name: string; children: ReactNode }) {
  // Context
  const t = useTranslation(IMAGES_PANEL_MESSAGES)

  // Render
  return (
    <li className="image-settings">
      <div role="group" aria-label={t('settings', { name })}>
        {children}
      </div>
    </li>
  )
}
