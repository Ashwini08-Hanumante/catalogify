import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function vercelApiDevPlugin() {
  return {
    name: 'vercel-api-dev-middleware',
    configureServer(server) {
      dotenv.config({ path: path.resolve(__dirname, '.env.local') });
      dotenv.config({ path: path.resolve(__dirname, '.env') });

      server.middlewares.use('/api', async (req, res, next) => {
        try {
          const urlPath = (req.url || '/').split('?')[0].replace(/^\/+/, '');
          const routeName = urlPath.replace(/[^a-zA-Z0-9_-]/g, '');
          if (!routeName) {
            return next();
          }

          const mod = await server.ssrLoadModule(`/api/${routeName}.js`);
          if (typeof mod.default !== 'function') {
            return next();
          }

          await mod.default(req, res);
        } catch (err) {
          console.error('Local API dev error:', err);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: err.message || 'Local API error' }));
          }
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), vercelApiDevPlugin()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.js'],
  },
});
