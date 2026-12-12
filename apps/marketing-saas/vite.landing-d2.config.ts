import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
// Dedicated loopback-only concept server. No API proxy, credentials or production route.
export default defineConfig({
  root: dirname(fileURLToPath(import.meta.url)),
  define: { __LANDING_D2_LOCAL_PREVIEW__: JSON.stringify(process.env.MARKETING_LANDING_D2_PREVIEW === '1') },
  plugins: [react(), { name: 'local-direction-d2-gate', configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const path = req.url?.split('?')[0];
      if (path === '/design/landing-d2' || path === '/landing-d2.html') {
        if (process.env.MARKETING_LANDING_D2_PREVIEW !== '1') { res.statusCode = 404; res.end('Preview disabled'); return; }
        req.url = '/landing-d2.html';
      }
      if (path?.startsWith('/api/')) { res.statusCode = 403; res.end('No API in design preview'); return; }
      next();
    });
  }}],
  server: { host: '127.0.0.1', port: 3198, strictPort: true, fs: { deny: ['**/.env*', '**/.git/**', '**/.qa-creative-media/**'] } },
  build: { outDir: 'dist/landing-d2', rollupOptions: { input: fileURLToPath(new URL('./landing-d2.html', import.meta.url)) } },
});
