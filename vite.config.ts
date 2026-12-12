import path from 'path';
import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * 本地開發環境專用：在 Vite dev server 內提供 /api/ai 伺服器端代理，
 * 讓本地 npm run dev 不必把 DEEPSEEK_API_KEY 打包進前端瀏覽器。
 * 正式環境由 Vercel Serverless Function (api/ai.ts) 或 Supabase Edge Function 處理。
 */
function localAiProxyPlugin(deepseekApiKey: string): Plugin {
  return {
    name: 'local-ai-proxy',
    configureServer(server) {
      server.middlewares.use('/api/ai', async (req, res, next) => {
        if (req.method !== 'POST') {
          if (req.method === 'OPTIONS') {
            res.statusCode = 204;
            res.end();
            return;
          }
          return next();
        }
        if (!deepseekApiKey) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'DEEPSEEK_API_KEY not configured in .env / .env.local' }));
          return;
        }
        try {
          const chunks: Buffer[] = [];
          for await (const chunk of req) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          const upstream = await fetch('https://api.deepseek.com/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${deepseekApiKey}`,
            },
            body: JSON.stringify({
              model: 'deepseek-chat',
              messages: body.messages,
              temperature: body.temperature ?? 0.8,
              max_tokens: Math.min(body.max_tokens ?? 2048, 4096),
              stream: Boolean(body.stream),
            }),
          });

          if (!upstream.ok) {
            res.statusCode = upstream.status;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Upstream AI request failed' }));
            return;
          }

          if (body.stream && upstream.body) {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
            const reader = upstream.body.getReader();
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              res.write(Buffer.from(value));
            }
            res.end();
            return;
          }

          const data = await upstream.text();
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(data);
        } catch (err) {
          console.error('[local-ai-proxy] error:', err);
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Local AI proxy error' }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const isMobileBuild = process.env.BUILD_TARGET === 'mobile';

  return {
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    plugins: [
      react(),
      localAiProxyPlugin(env.DEEPSEEK_API_KEY || ''),
    ],
    build: {
      rollupOptions: {
        // 行動端打包僅輸出主 App，排除 admin 後台與 SEO 靜態頁以縮小 APK 體積並提升安全性
        input: isMobileBuild
          ? {
              main: path.resolve(__dirname, 'index.html'),
            }
          : {
              main: path.resolve(__dirname, 'index.html'),
              admin: path.resolve(__dirname, 'admin.html'),
              cards: path.resolve(__dirname, 'cards.html'),
            },
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return;
            if (id.includes('react-dom') || id.includes('/react/') || id.includes('scheduler')) return 'vendor-react';
            if (id.includes('@supabase')) return 'vendor-supabase';
            if (id.includes('i18next') || id.includes('react-i18next')) return 'vendor-i18n';
            if (id.includes('recharts') || id.includes('d3-')) return 'vendor-charts';
            if (id.includes('lucide-react')) return 'vendor-icons';
            if (id.includes('marked') || id.includes('dompurify') || id.includes('html-to-image')) return 'vendor-utils';
          },
        },
      },
    },
    // 安全強化：嚴禁透過 define 將任何 AI API Key 寫入前端 JS bundle
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
  };
});
