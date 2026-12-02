import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

/**
 * Vitest config for the shared interface — jsdom, the DOM being the subject, and the React plugin, without which a
 * `.tsx` suite fails to parse at its first tag (the Cartographer's lesson).
 *
 * **The interface's stylesheet is loaded for real** (`css.include`, 2026-12-01, moved here from the atlas with the
 * components on 2026-12-02): a test that renders inside `.atlas-interface` then gets its `pointer-events`, and
 * `user-event` refuses a click on what the sheet leaves unclickable — how a list that let its clicks fall through to the
 * map went unseen (ATLAS-609). Every other sheet stays out, as Vitest's default.
 */
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./vitest.setup.ts'],
    css: { include: [/src\/styles\/interface\.css$/] },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      reportsDirectory: 'coverage',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['**/*.test.{ts,tsx}', '**/testing/**'],
    },
  },
})
