import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import apiRouter from './routes/index.js';
import { errorHandler, notFound } from './middleware/error.js';

/**
 * Build the Express app. `beforeRoutes` is an optional list of middleware that
 * runs before the API routes. The Vercel entry (src/index.js) uses it to open
 * the database connection on the first request.
 */
export function createApp({ beforeRoutes = [] } = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin: env.clientOrigin.split(',').map((origin) => origin.trim()),
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  if (env.nodeEnv !== 'test') {
    app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
  }

  for (const middleware of beforeRoutes) app.use(middleware);
  app.use('/api', apiRouter);

  // Single-server hosting (for example Render): after `npm run build`, serve
  // the React app and its client-side routes from this server too. On Vercel
  // the client is a separate service, and tests run without a build, so this
  // block does nothing there.
  const clientDist = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../client/dist',
  );
  const indexHtml = path.join(clientDist, 'index.html');
  if (env.nodeEnv !== 'test' && fs.existsSync(indexHtml)) {
    app.use(express.static(clientDist, { index: false }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
      res.sendFile(indexHtml);
    });
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
