import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.jpeg',
        'logo.jpeg',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'screenshot-wide.png',
        'screenshot-mobile.png',
      ],
      manifest: {
        id: '/',
        name: 'Hostel 1–6 Mess Manager',
        short_name: 'Mess Manager',
        description: 'Daily meal units tracker and monthly mess bill calculator PWA',
        theme_color: '#047857',
        background_color: '#f8fafc',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        screenshots: [
          {
            src: '/screenshot-wide.png',
            sizes: '1333x641',
            type: 'image/png',
            form_factor: 'wide',
            label: 'Hostel Mess Manager Desktop View',
          },
          {
            src: '/screenshot-mobile.png',
            sizes: '423x571',
            type: 'image/png',
            form_factor: 'narrow',
            label: 'Hostel Mess Manager Mobile View',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,jpeg,jpg,woff2}'],
        navigateFallback: '/index.html',
      },
    }),
  ],
});
