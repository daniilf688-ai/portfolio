import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const base = process.env.VITE_BASE || '/'
const fromBase = (path: string) => `${base.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Мой Планер',
        short_name: 'Планер',
        description: 'Личный планер: дела, финансы, дневник, привычки',
        theme_color: '#4f7cff',
        background_color: '#f6f7fb',
        display: 'standalone',
        lang: 'ru',
        start_url: base,
        scope: base,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Новая задача', short_name: 'Задача', description: 'Быстро добавить задачу на сегодня', url: fromBase('/?new=1'), icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
          { name: 'Дневник', short_name: 'Дневник', description: 'Запись дня', url: fromBase('/diary'), icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
          { name: 'Финансы', short_name: 'Финансы', description: 'Доходы и расходы', url: fromBase('/finance'), icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
          { name: 'Планы', short_name: 'Планы', description: 'Календарь и задачи', url: fromBase('/planner'), icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
        ],
        share_target: {
          action: fromBase('/share'),
          method: 'GET',
          params: { title: 'title', text: 'text', url: 'url' },
        },
      },
    }),
  ],
})
