import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const googleMapsKey = (env.VITE_GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const hasValidMapsKey = Boolean(googleMapsKey && googleMapsKey !== 'YOUR_GOOGLE_MAPS_API_KEY');

  return {
    base: '/',
    plugins: [
      react(),
      {
        name: 'inject-google-maps-script',
        transformIndexHtml(html) {
          if (!hasValidMapsKey) return html;
          return html.replace(
            '</head>',
            `  <script src="https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(googleMapsKey)}&libraries=places" async defer></script>\n</head>`
          );
        }
      }
    ],
    build: {
      outDir: 'dist',
      emptyOutDir: true
    },
    server: {
      port: 3000,
      proxy: {
        '/api': {
          target: 'http://localhost:5000',
          changeOrigin: true
        }
      }
    }
  };
});
