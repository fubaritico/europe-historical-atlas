import type { StorybookConfig } from '@storybook/react-vite'

/**
 * Storybook for the atlas's interface (the dev, 2026-11-30: *« chaque composant de l'interface aura sa story
 * indépendante avec showcase, playground »*, and one screen gathering everything, *« la vision la plus proche possible
 * du produit fini »*). The design system's convention (`fubaritico-ds`, `apps/storybook-react`): stories live in this
 * package under `stories/`, not beside the components; the interface's components are imported through `@europe-historical-atlas/ui`'s `exports`.
 */
const config: StorybookConfig = {
  stories: ['../stories/**/*.stories.@(ts|tsx)'],
  addons: ['@storybook/addon-docs'],
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
  // The still of the map the screen story lays the interface over.
  staticDirs: [
    '../assets',
    // The loading screen's pictures, as the atlas's bake made them (ATLAS-523): read where they are, never copied.
    { from: '../../atlas/public/images/interstitial', to: '/interstitial' },
  ],
  // Nothing of this machine leaves it: Storybook's usage statistics are off.
  core: { disableTelemetry: true },
}

export default config
