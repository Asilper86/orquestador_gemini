import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';

async function readRequestBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function localApiPlugin(): Plugin {
  return {
    name: 'local-netlify-functions-bridge',
    configureServer(server: ViteDevServer) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      for (const [key, value] of Object.entries(env)) {
        if (!process.env[key]) {
          process.env[key] = value;
        }
      }

      const routes: Record<string, string> = {
        '/api/orchestrate': '/netlify/functions/orchestrate.ts',
        '/api/generate-sprite': '/netlify/functions/generate-sprite.ts',
        '/api/claude-step': '/netlify/functions/claude-step.ts',
      };

      server.middlewares.use(
        async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
          const urlPath = (req.url || '').split('?')[0];
          const modulePath = routes[urlPath];
          if (!modulePath) {
            next();
            return;
          }

          try {
            const latestEnv = loadEnv(server.config.mode, process.cwd(), '');
            for (const [key, value] of Object.entries(latestEnv)) {
              process.env[key] = value;
            }

            const mod = (await server.ssrLoadModule(modulePath)) as {
              default: (request: Request) => Promise<Response>;
            };

            const method = req.method || 'GET';
            const bodyText =
              method === 'GET' || method === 'HEAD'
                ? undefined
                : await readRequestBody(req);

            const headers = new Headers();
            for (const [k, v] of Object.entries(req.headers)) {
              if (typeof v === 'string') headers.set(k, v);
              else if (Array.isArray(v)) headers.set(k, v.join(', '));
            }

            const webRequest = new Request(`http://localhost${req.url || urlPath}`, {
              method,
              headers,
              body: bodyText,
            });

            const webResponse = await mod.default(webRequest);

            res.statusCode = webResponse.status;
            webResponse.headers.forEach((value, key) => {
              res.setHeader(key, value);
            });

            if (!webResponse.body) {
              res.end();
              return;
            }

            const nodeStream = Readable.fromWeb(
              webResponse.body as unknown as import('node:stream/web').ReadableStream
            );
            nodeStream.on('error', () => {
              if (!res.writableEnded) res.end();
            });
            nodeStream.pipe(res);
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                error:
                  err instanceof Error
                    ? err.message
                    : 'Error ejecutando función local.',
              })
            );
          }
        }
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), localApiPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-supabase': ['@supabase/supabase-js'],
        },
      },
    },
  },
});
