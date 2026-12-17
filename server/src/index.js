import { createApp } from './app.js';
import { connectDb } from './config/db.js';
import { env } from './config/env.js';

// Entry point for Vercel (services mode, Express framework). Vercel runs this
// app as one function. The database connection is opened on the first request
// and then reused by later requests on the same function instance.
let databaseReady = null;

function ensureDatabase(_req, _res, next) {
  if (!databaseReady) {
    databaseReady = connectDb(env.mongoUri).catch((err) => {
      // Let the next request try again instead of keeping the failed attempt.
      databaseReady = null;
      throw err;
    });
  }
  databaseReady.then(
    () => next(),
    (err) => next(err),
  );
}

const app = createApp({ beforeRoutes: [ensureDatabase] });

export default app;
