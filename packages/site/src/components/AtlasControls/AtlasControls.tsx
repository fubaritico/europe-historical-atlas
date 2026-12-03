import { AtlasText } from '@europe-historical-atlas/ui/components/AtlasText'
import { SectionHeading } from '@europe-historical-atlas/ui/components/SectionHeading'
import { useTranslation } from '@europe-historical-atlas/ui/hooks/useTranslation'

import { SITE_MESSAGES } from '../../i18n'

/**
 * The themes the commands are told by, in their order (the dev, 2026-12-03: « avec des grands thèmes … pas de tableau,
 * on explique ») — each the `<Theme>` of `ctl<Theme>Title` and `ctl<Theme>Body` in the site's catalogue.
 */
const THEMES = ['Navigation', 'Territory', 'Century', 'Event'] as const

/**
 * The Atlas page's section on the atlas's commands: a heading, then each theme told in a short paragraph under its
 * own heading — only what the atlas does today, what is to come said so. A paragraph may write its keys as keys
 * (`<kbd>`), what is forbidden refused by `AtlasText`.
 * @returns the section
 */
export function AtlasControls() {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Render
  return (
    <section aria-labelledby="atlas-controls">
      <SectionHeading id="atlas-controls" title={t('controlsTitle')} />
      {THEMES.map((theme) => (
        <div key={theme}>
          <AtlasText variant="subsection">{t(`ctl${theme}Title`)}</AtlasText>
          <AtlasText variant="body" html={t(`ctl${theme}Body`)} />
        </div>
      ))}
    </section>
  )
}
