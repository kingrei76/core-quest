/* global process */
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// One codebase, two sites. Built normally it is CORE Quest. Built with VITE_APP=household
// (set on the second Vercel project) it is the Household board on its own address: its own
// name, icon and home-screen app, and every path shows Household. See src/main.jsx.

const questManifest = {
  name: 'CORE Quest',
  short_name: 'CORE Quest',
  description: 'RPG-themed task management',
  theme_color: '#1a1a2e',
  background_color: '#1a1a2e',
  display: 'standalone',
  orientation: 'portrait',
  scope: '/',
  start_url: '/',
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}

const householdManifest = {
  name: 'Team MLP',
  short_name: 'Team MLP',
  description: 'Team MLP money board',
  theme_color: '#05281f',
  background_color: '#05281f',
  display: 'standalone',
  orientation: 'portrait',
  scope: '/',
  start_url: '/',
  icons: [
    { src: 'household/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'household/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'household/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}

/** Swap the page's name, colour and icons in index.html for the Household site. */
const householdHtml = () => ({
  name: 'household-html',
  transformIndexHtml: (html) =>
    html
      .replace('<title>CORE Quest</title>', '<title>Team MLP</title>')
      .replace('name="apple-mobile-web-app-title" content="CORE Quest"', 'name="apple-mobile-web-app-title" content="Team MLP"')
      .replace('href="/icons/apple-touch-icon.png"', 'href="/household/apple-touch-icon.png"')
      .replace('href="/favicon.svg"', 'href="/household/icon.svg"')
      .replace('name="apple-mobile-web-app-status-bar-style" content="black-translucent"', 'name="apple-mobile-web-app-status-bar-style" content="black-translucent"')
      .replace('name="theme-color" content="#1a1a2e"', 'name="theme-color" content="#05281f"'),
})

export default defineConfig(({ mode }) => {
  const household = (process.env.VITE_APP || loadEnv(mode, process.cwd(), 'VITE_').VITE_APP) === 'household'
  return {
    // Shown in the board's settings so a person can tell which release they are on.
    define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
    plugins: [
      react(),
      household && householdHtml(),
      VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.js',
        registerType: 'autoUpdate',
        includeAssets: household ? ['household/*'] : ['favicon.svg', 'icons/*.png'],
        manifest: household ? householdManifest : questManifest,
        injectManifest: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          // The Household site never shows the game, so it doesn't need the game's art offline.
          globIgnores: household ? ['sprites/**', 'cruise/**', 'prototypes/**', 'reports/**', 'icons/**', 'fonts/**'] : [],
        },
      }),
    ],
  }
})
