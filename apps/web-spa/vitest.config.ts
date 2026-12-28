import { defineConfig } from 'vitest/config'

// Separate from vite.config.ts: the React Router plugin does not run in Vitest
export default defineConfig({
  test: {
    include: ['app/**/*.test.ts'],
  },
})
