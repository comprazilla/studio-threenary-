import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import express, { type Request, type Response } from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const ATLAS_DIR = path.resolve(ROOT, 'atlas');
const DIST_DIR = path.resolve(ROOT, 'dist');
const PORT = Number(process.env.PORT ?? 3000) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  const app = express();
  app.use(compression());

  // Serve Atlas standalone studies, modules, proofs, and 3D assets directly
  app.use(
    '/atlas',
    express.static(ATLAS_DIR, {
      setHeaders(res: Response, filePath: string) {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-store');
        }
      },
    })
  );

  // Serve lightweight cropped Atlas head thumbnails
  app.use('/thumbs', express.static(path.resolve(ROOT, 'public', 'thumbs')));

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexFile = path.join(DIST_DIR, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[atlas-studio] listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err: unknown) => {
  console.error('[atlas-studio] failed to start:', err);
  process.exit(1);
});
