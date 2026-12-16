import type { ManifestOptions } from 'vite-plugin-pwa';

/** Web app manifest, shared by vite.config.ts and its test. */
export const manifest: Partial<ManifestOptions> = {
  id: '/',
  name: 'Diabetes Tracker',
  short_name: 'Tracker',
  description: 'Personal diabetes log for blood glucose, insulin and meals.',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#F2F5F6',
  theme_color: '#14212B',
  icons: [
    { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
    { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
    { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};
