import process from 'node:process'
import { reactRouter } from '@react-router/dev/vite'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

const requiredVariables = ['VITE_LANDING_URL', 'VITE_APP_URL']

export default defineConfig(({ mode }) => {
  // The addresses end up in the static HTML: without them, the build would contain broken links
  const env = loadEnv(mode, process.cwd())
  const missing = requiredVariables.filter(name => !env[name])
  if (missing.length > 0)
    throw new Error(`Missing environment variables: ${missing.join(', ')} (see apps/landing/.env.example)`)

  return {
    plugins: [tailwindcss(), reactRouter()],
    server: {
      port: 5175,
    },
  }
})
