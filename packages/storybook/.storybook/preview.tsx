// The atlas's own sheets, in the atlas's order: the design system's tokens and skin, the faces, the atlas's theme and
// its interface — so a story looks as the interface will once it is laid over the map.
import '@europe-historical-atlas/atlas/ui/styles/sheets'

import { LocaleProvider } from '@europe-historical-atlas/atlas/ui/components/LocaleProvider'
import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'

import {
  DEFAULT_MAP_STILL,
  MAP_STILLS,
  isMapStill,
  mapStillBackground,
} from '../stories/support/mapStills'

import type { MapStill } from '../stories/support/mapStills'
import type { Locale } from '@europe-historical-atlas/core/i18n/locale'
import type { Preview } from '@storybook/react-vite'

/**
 * Every story in the language chosen in the toolbar, through the atlas's own provider — the interface reads its texts
 * there, as it does in the application — and over the still of the map chosen beside it.
 */
const preview: Preview = {
  globalTypes: {
    locale: {
      description: 'The interface’s language',
      toolbar: { title: 'Langue', items: ['fr', 'en'], dynamicTitle: true },
    },
    mapStill: {
      description: 'The still of the map the story is laid over',
      toolbar: {
        title: 'Fond de carte',
        icon: 'photo',
        items: Object.entries(MAP_STILLS).map(([value, title]) => ({ value, title })),
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { locale: 'fr', mapStill: DEFAULT_MAP_STILL },
  parameters: {
    layout: 'centered',
    controls: { matchers: { color: /(background|color)$/i } },
  },
  decorators: [
    // Every story over a still of the map, behind it and the size of the window, whatever its layout: the interface is
    // only ever seen over the map, and what reads well over one zoom may not over another.
    (Story, context) => {
      const chosen: unknown = context.globals.mapStill
      // Only a hand-edited URL can name a still that is not offered: said, and the bare parchment shown — never a
      // still the author did not choose.
      if (!isMapStill(chosen))
        console.warn(`[Storybook] No still of the map named "${String(chosen)}"`)
      const still: MapStill = isMapStill(chosen) ? chosen : 'none'
      return (
        <>
          <div
            aria-hidden="true"
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: -1,
              background: mapStillBackground(still),
            }}
          />
          <Story />
        </>
      )
    },
    (Story, context) => {
      const locale: Locale = context.globals.locale === 'en' ? 'en' : 'fr'
      return (
        <LocaleProvider store={createLocaleStore(locale)}>
          <Story />
        </LocaleProvider>
      )
    },
  ],
}

export default preview
