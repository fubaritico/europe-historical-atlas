import globals from 'globals'
import tseslint from 'typescript-eslint'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'

import rootEslintConfig from '../../eslint.config.js'

/**
 * The stories' ESLint config — the root config, plus React, as the atlas's: flat config has no cascade, so the root is
 * re-imported and this package's rules stacked on top. A story is not a component of the application, so the atlas's
 * folder rules (`eha/component-folder-layout`, one component a file) do not apply here.
 */
export default tseslint.config(
  rootEslintConfig,

  { ignores: ['storybook-static'] },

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
  }
)
