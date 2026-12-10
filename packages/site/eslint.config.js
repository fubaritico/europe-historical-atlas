import globals from 'globals'
import tseslint from 'typescript-eslint'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'

import rootEslintConfig, { layerBoundary } from '../../eslint.config.js'

/**
 * What the site's pages may never import (ATLAS-615): three.js — a page of the site downloads no renderer, the map
 * being the atlas's own page — and the atlas itself, reached by a plain link, never by an import.
 */
const SITE_HAS_NO_MAP = [
  {
    name: 'three',
    message:
      'Package boundary: the site’s pages carry no renderer. The map is the atlas’s own page, reached by a plain link to /atlas.',
  },
  ...['atlas', 'cartographer', 'cms'].map((app) => ({
    name: `@europe-historical-atlas/${app}`,
    message:
      'Package boundary: the site reads the shared interface (@europe-historical-atlas/ui) and core, never another application.',
  })),
]

/**
 * The site's ESLint config — the root config, plus React, as the interface's. React Router's route modules export a
 * component and its conventions side by side (`meta`, `Layout`, `ErrorBoundary`), so the folder rules of a component
 * do not apply to `src/routes` and `src/root.tsx`.
 */
export default tseslint.config(
  rootEslintConfig,

  { ignores: ['build', '.react-router', 'coverage'] },

  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      react.configs.flat.recommended,
      react.configs.flat['jsx-runtime'],
      reactHooks.configs.flat.recommended,
      jsxA11y.flatConfigs.recommended,
    ],
    languageOptions: { globals: globals.browser },
    settings: { react: { version: 'detect' } },
    rules: {
      // Prop types are the types.
      'react/prop-types': 'off',
    },
  },

  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'eha/component-body-order': [
        'error',
        {
          hooks: {
            useFocusOnNavigation: 'effect',
            useLocation: 'context',
            useOpenAnchored: 'effect',
            useRouteError: 'context',
            useTranslation: 'context',
          },
        },
      ],
      'eha/no-inline-event-handlers': 'error',
    },
  },

  // Last, so nothing replaces the single `no-restricted-imports` rule after it.
  layerBoundary({ files: ['src/**/*.{ts,tsx}'], paths: SITE_HAS_NO_MAP })
)
