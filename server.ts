import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import checkoutHandler from './api/checkout.ts';
import dailyCaseHandler from './api/daily-case.ts';
import interrogateHandler from './api/interrogate.ts';
import webhookHandler, { type WebhookRequest } from './api/webhook.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('trust proxy', 1);

// Mount Polar webhook BEFORE express.json() so raw payload bytes are preserved for signature verification
app.all('/api/webhook', express.raw({ type: '*/*', limit: '1mb' }), (req, res) => {
  void webhookHandler(req as unknown as WebhookRequest, res);
});

app.use(express.json({ limit: '1mb' }));

app.all('/api/daily-case', (req, res) => {
  void dailyCaseHandler(req, res);
});

app.all('/api/interrogate', (req, res) => {
  void interrogateHandler(req, res);
});

app.all('/api/checkout', (req, res) => {
  void checkoutHandler(req, res);
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CASE OF THE DAY server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
