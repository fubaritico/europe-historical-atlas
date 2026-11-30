import { defineConfig } from 'vitest/config'

/**
 * Vitest config for the stories' helpers (`stories/support/`) — the **node** environment: they compute values and
 * build no DOM; the stories themselves are judged in Storybook, by eye. Its own config, so a test run never boots
 * Storybook's Vite plugins (review QUAL-001).
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['stories/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      reportsDirectory: 'coverage',
      include: ['stories/support/**/*.ts'],
      exclude: ['**/*.test.ts'],
    },
  },
})
