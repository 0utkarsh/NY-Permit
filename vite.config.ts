import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

const REQUIRED_SETTINGS = ['VITE_MERCHANT_SHORT_ID', 'VITE_PERMIT_CITY']

export default defineConfig(({ mode, isPreview }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // `vite preview` serves an existing build, which already has the settings baked in.
  const missing = isPreview ? [] : REQUIRED_SETTINGS.filter((name) => !env[name])
  if (missing.length > 0) {
    throw new Error(`Missing settings: ${missing.join(', ')}. Copy .env.example to .env.local.`)
  }

  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        '/ui': env.PERMIT_DEV_PROXY_TARGET || 'http://localhost:8116',
      },
    },
  }
})
