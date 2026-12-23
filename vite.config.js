import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxyTarget = env.VITE_ERPNEXT_PROXY_TARGET || 'http://localhost:18081';

  return {
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'fonts/InterVariable.woff2',
          'fonts/InterVariable-Italic.woff2',
          'icons/akuren-icon.png',
          'icons/akuren-logo.png',
          'icons/akuren-icon.svg',
          'icons/apple-touch-icon.png',
          'icons/akuren-app-192.png',
          'icons/akuren-app-512.png',
          'icons/akuren-maskable-512.png',
          'icons/icon-192.png',
          'icons/icon-512.png',
        ],
        manifest: {
          name: 'Akuren ERP',
          short_name: 'Akuren ERP',
          description: 'Full Mobile & Desk PWA for Akuren Crane Manufacturing',
          theme_color: '#9c2f2a',
          background_color: '#ffffff',
          display: 'standalone',
          orientation: 'portrait',
          scope: '/',
          start_url: '/',
          icons: [
            {
              src: '/icons/akuren-app-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icons/akuren-app-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icons/akuren-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          cleanupOutdatedCaches: true,
          skipWaiting: true,
          clientsClaim: true,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/files\//, /^\/assets\//, /^\/frappe-home/, /^\/frappe-desk/, /^\/printview/],
          runtimeCaching: [
            {
              urlPattern: /^\/files\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'erpnext-files-cache',
                expiration: {
                  maxEntries: 150,
                  maxAgeSeconds: 60 * 60 * 24 * 7,
                },
              },
            },
          ],
        },
      }),
    ],
    server: {
      port: 5173,
      strictPort: true,
      host: true,
      proxy: {
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
          secure: true,
          cookieDomainRewrite: 'localhost',
        },
        '/files': {
          target: proxyTarget,
          changeOrigin: true,
          secure: true,
        },
        '/assets': {
          target: proxyTarget,
          changeOrigin: true,
          secure: true,
        },
        '/printview': {
          target: proxyTarget,
          changeOrigin: true,
          secure: true,
        },
        '/frappe-home': {
          target: proxyTarget,
          changeOrigin: true,
          secure: true,
          rewrite: () => '/',
        },
        '/frappe-desk': {
          target: proxyTarget,
          changeOrigin: true,
          secure: true,
          rewrite: () => '/desk',
        },
      },
    },
    preview: {
      port: 5173,
      strictPort: true,
    },
  };
});
