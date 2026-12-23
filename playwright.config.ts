import { defineConfig } from '@playwright/test'

// Tests run against the production build (npm run build first), like the booth.
// E2E_DIST=<folder> tests another build, so the one in dist can stay in use meanwhile.
const dist = process.env.E2E_DIST ?? 'dist'
// On Windows the canvas is drawn by the graphics card: about a quarter of the processor time.
const gpu = process.platform === 'win32' ? { channel: 'chromium', launchOptions: { args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] } } : {}

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.spec.ts',
  timeout: 90_000,
  reporter: 'list',
  use: { baseURL: 'http://localhost:5181/', viewport: { width: 1600, height: 900 }, ...gpu },
  webServer: { command: `npx vite preview --outDir "${dist}" --port 5181 --strictPort`, url: 'http://localhost:5181/', reuseExistingServer: false },
})
