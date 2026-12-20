import globals from 'globals'
import tseslint from 'typescript-eslint'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'

import rootEslintConfig, { layerBoundary, UI_IS_A_RESOURCE } from '../../eslint.config.js'

/** Where the interface's components live, from this package's root — read by the `eha` rules that police their folders. */
const COMPONENTS_DIR = 'src/components'

/**
 * The shared interface's ESLint config (2026-12-02: the atlas's interface moved here, so the site and the atlas show
 * the same pieces) — the root config, plus React, as the atlas's: flat config has no cascade, so the root is
 * re-imported and this package's rules stacked on top; the React plugins are this package's own devDependencies.
 */
export default tseslint.config(
  rootEslintConfig,

  { ignores: ['dist', 'coverage'] },

  // React, after the root so it wins where the two disagree.
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      react.configs.flat.recommended,
      // `"jsx": "react-jsx"`: the runtime injects the import, so `import React` would be dead code.
      react.configs.flat['jsx-runtime'],
      reactHooks.configs.flat.recommended,
      jsxA11y.flatConfigs.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: { globals: globals.browser },
    settings: { react: { version: 'detect' } },
    rules: {
      // Prop types are the types.
      'react/prop-types': 'off',
      // A list with its markers removed (`list-style: none`) loses its role in Safari, so a `ul` the screen reader must
      // still read as a list says `role="list"` (review A11Y-001, 2026-12-03). The rule's own default kept for `nav`.
      'jsx-a11y/no-redundant-roles': ['error', { nav: ['navigation'], ul: ['list'] }],
    },
  },

  // Where each declaration sits in a component or a hook, and no handler written in the markup — the Cartographer's
  // two rules. `hooks` gives every custom hook the group of what it returns; a new hook stops the lint until it has one.
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'eha/component-body-order': [
        'error',
        {
          stores: ['store'],
          hooks: {
            useCenturyList: 'state',
            useCenturyView: 'derived',
            useCursorDrag: 'state',
            useEndOnBlur: 'effect',
            useSiteMenu: 'state',
            useLocale: 'context',
            useLocaleStore: 'context',
            useHeroTurn: 'state',
            useHeroReady: 'handler',
            useReducedMotion: 'context',
            useScreenLeaving: 'state',
            useStore: 'store',
            useTranslation: 'context',
          },
        },
      ],
      'eha/no-inline-event-handlers': 'error',
    },
  },

  // One entity per file, in a folder per component behind its barrel (the dev, 2026-10-18).
  {
    files: ['src/components/*/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'react/no-multi-comp': 'error',
      'eha/one-hook-per-file': 'error',
      'eha/component-folder-layout': ['error', { componentsDir: COMPONENTS_DIR }],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: { 'eha/no-reach-into-component': ['error', { componentsDir: COMPONENTS_DIR }] },
  },

  // Last, so nothing replaces the single `no-restricted-imports` rule after it — the root's table, with this package's
  // own glob (a `files` glob resolves against the config ESLint loaded).
  layerBoundary({ files: ['src/**/*.{ts,tsx}'], paths: UI_IS_A_RESOURCE })
)
