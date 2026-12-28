import { defineConfig } from 'vitest/config'

// Separate from vite.config.ts: the React Router plugin does not run in Vitest
export default defineConfig({
  test: {
    include: ['{app,scripts}/**/*.test.{ts,tsx}'],
    env: {
      VITE_LANDING_URL: 'https://landing.example',
      VITE_APP_URL: 'https://app.example/',
    },
  },
})
