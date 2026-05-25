import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'youtube-sync-api',
      configureServer(server) {
        let nowPlayingState = null;

        server.middlewares.use((req, res, next) => {
          // Set CORS headers so standard fetch from youtube.com works
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

          if (req.method === 'OPTIONS') {
            res.statusCode = 204;
            res.end();
            return;
          }

          // POST /api/sync -> Receives playback state from Tampermonkey
          if (req.url === '/api/sync' && req.method === 'POST') {
            let body = '';
            req.on('data', chunk => {
              body += chunk.toString();
            });
            req.on('end', () => {
              try {
                const parsed = JSON.parse(body);
                console.log(`[Sync API] Received from YouTube: "${parsed.title}" by "${parsed.author}" [${parsed.currentTime}s / ${parsed.duration}s] (Playing: ${parsed.isPlaying})`);
                nowPlayingState = {
                  ...parsed,
                  timestamp: Date.now()
                };
                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: true }));
              } catch (e) {
                res.statusCode = 400;
                res.end('Invalid JSON');
              }
            });
            return;
          }

          // GET /api/sync -> Returns playback state to dashboard/widget
          if (req.url === '/api/sync' && req.method === 'GET') {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(nowPlayingState || {}));
            return;
          }

          next();
        });
      }
    }
  ],
})
