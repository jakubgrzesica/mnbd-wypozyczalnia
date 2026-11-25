import express from 'express';
import jwt from 'jsonwebtoken';
import { ObjectId } from 'mongodb';
import { UpstreamError } from './apiClient.js';
import { hashPassword, signToken, validateCredentials, verifyPassword } from './passwords.js';
import { createLoginLimiter } from './rateLimit.js';

const CI = { locale: 'pl', strength: 2 };

export function createApp({ db, config, apiClient, limiter = createLoginLimiter() }) {
  const users = db.collection('users');
  const app = express();
  app.disable('x-powered-by');
  // żądania przechodzą przez Caddy i nginx w prywatnej sieci Dockera; ufamy im,
  // żeby req.ip był prawdziwym adresem klienta z X-Forwarded-For
  app.set('trust proxy', 'loopback, uniquelocal');
  setInterval(() => limiter.prune(), 10 * 60 * 1000).unref();
  app.use(express.json({ limit: '20kb' }));

  app.get('/health', (req, res) => res.json({ status: 'ok', service: 'auth-service' }));

  app.post('/auth/register', async (req, res) => {
    const { login, password, firstName, lastName, address, phone } = req.body ?? {};
    const errors = validateCredentials({ login, password });
    if (Object.keys(errors).length) return res.status(400).json({ error: 'Niepoprawne dane', details: errors });

    if (await users.findOne({ login }, { collation: CI })) {
      return res.status(409).json({ error: 'Login jest już zajęty' });
    }

    let customerId;
    try {
      customerId = await apiClient.createCustomer({ firstName, lastName, address, phone });
    } catch (err) {
      if (err instanceof UpstreamError && err.status === 400) return res.status(400).json(err.body);
      throw err;
    }

    const user = {
      login,
      passwordHash: await hashPassword(password, config.bcryptRounds),
      role: 'user',
      customerId: new ObjectId(customerId),
      createdAt: new Date(),
    };
    try {
      user._id = (await users.insertOne(user)).insertedId;
    } catch (err) {
      await apiClient.deleteCustomer(customerId);
      if (err?.code === 11000) return res.status(409).json({ error: 'Login jest już zajęty' });
      throw err;
    }

    res.status(201).json({ token: signToken(user, tokenOpts(config)), user: publicUser(user) });
  });

  app.post('/auth/login', async (req, res) => {
    const { login, password } = req.body ?? {};
    if (typeof login !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Podaj login i hasło' });
    }
    const key = `${req.ip}|${login.toLowerCase()}`;
    const wait = limiter.retryAfter(key);
    if (wait) {
      res.set('Retry-After', String(wait));
      return res.status(429).json({ error: `Zbyt wiele nieudanych prób logowania – spróbuj za ${Math.ceil(wait / 60)} min` });
    }
    const user = await users.findOne({ login }, { collation: CI });
    // ten sam komunikat dla złego loginu i hasła – nie da się sprawdzić, czy login istnieje
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      limiter.fail(key);
      return res.status(401).json({ error: 'Nieprawidłowy login lub hasło' });
    }
    limiter.reset(key);
    res.json({ token: signToken(user, tokenOpts(config)), user: publicUser(user) });
  });

  app.get('/auth/me', (req, res) => {
    const [type, token] = (req.headers.authorization ?? '').split(' ');
    try {
      if (type !== 'Bearer') throw new Error();
      res.json(jwt.verify(token, config.jwtSecret));
    } catch {
      res.status(401).json({ error: 'Nieprawidłowy lub wygasły token' });
    }
  });

  // wywoływane przez api-service, gdy admin usuwa klienta
  app.delete('/internal/users/by-customer/:customerId', async (req, res) => {
    if (req.headers['x-internal-key'] !== config.internalKey) return res.status(403).json({ error: 'Brak dostępu' });
    if (!ObjectId.isValid(req.params.customerId)) return res.status(400).json({ error: 'Niepoprawny identyfikator' });
    const { deletedCount } = await users.deleteMany({ customerId: new ObjectId(req.params.customerId) });
    res.status(deletedCount ? 204 : 404).end();
  });

  app.use((req, res) => res.status(404).json({ error: 'Nie znaleziono' }));
  app.use((err, req, res, _next) => {
    // błędy odczytu treści z express.json – to błąd klienta, nie serwera
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Niepoprawny format danych (JSON)' });
    if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Za duże żądanie' });
    console.error(err);
    res.status(err instanceof UpstreamError ? 502 : 500).json({ error: 'Błąd serwera' });
  });
  return app;
}

const tokenOpts = (config) => ({ secret: config.jwtSecret, expiresIn: config.jwtExpiresIn });

const publicUser = (u) => ({ id: String(u._id), login: u.login, role: u.role, customerId: u.customerId ?? null });
