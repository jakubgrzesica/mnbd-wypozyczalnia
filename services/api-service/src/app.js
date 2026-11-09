import express from 'express';
import { authenticate, errorHandler, internalOnly } from './middleware.js';
import { customersRouter, internalCustomersRouter } from './routes/customers.js';
import { moviesRouter } from './routes/movies.js';
import { rentalsRouter } from './routes/rentals.js';

export function createApp({ db, client, config, authClient }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', (req, res) => res.json({ status: 'ok', service: 'api-service' }));

  app.use('/internal/customers', internalOnly(config.internalKey), internalCustomersRouter(db));

  const auth = authenticate(config.jwtSecret);
  app.use('/api/movies', auth, moviesRouter(db));
  app.use('/api/customers', auth, customersRouter(db, authClient));
  app.use('/api/rentals', auth, rentalsRouter(db, client));

  app.use((req, res) => res.status(404).json({ error: 'Nie znaleziono' }));
  app.use(errorHandler);
  return app;
}
