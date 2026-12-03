import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

/**
 * Vitest config for the site — jsdom and React's plugin, not React Router's: that plugin builds the application, and a
 * suite renders one piece of it, its routes handed in by a memory router.
 */
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}', 'deploy/**/*.test.ts', 'dev/**/*.test.ts'],
    setupFiles: ['./vitest.setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      reportsDirectory: 'coverage',
      include: ['src/**/*.{ts,tsx}', 'deploy/**/*.ts', 'dev/**/*.ts'],
      exclude: ['**/*.test.{ts,tsx}'],
    },
  },
})
