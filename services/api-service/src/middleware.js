import jwt from 'jsonwebtoken';
import { ValidationError } from './validation.js';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// TODO: tokenów nie da się unieważnić – usunięty klient albo zmieniona rola działa do końca ważności tokenu (2 h)
export function authenticate(secret) {
  return (req, res, next) => {
    const [type, token] = (req.headers.authorization ?? '').split(' ');
    if (type !== 'Bearer' || !token) return res.status(401).json({ error: 'Wymagane logowanie' });
    try {
      req.user = jwt.verify(token, secret);
      next();
    } catch {
      res.status(401).json({ error: 'Nieprawidłowy lub wygasły token' });
    }
  };
}

export const requireRole = (role) => (req, res, next) =>
  req.user?.role === role ? next() : res.status(403).json({ error: 'Brak uprawnień' });

export const internalOnly = (key) => (req, res, next) =>
  req.headers['x-internal-key'] === key ? next() : res.status(403).json({ error: 'Brak dostępu' });

// Express 5 sam przekazuje tu błędy z funkcji async
export function errorHandler(err, req, res, _next) {
  // błędy odczytu treści z express.json – to błąd klienta, nie serwera
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Niepoprawny format danych (JSON)' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Za duże żądanie' });
  if (err instanceof ValidationError) {
    return res.status(400).json({ error: err.message, details: err.errors });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ error: 'Rekord o takich danych już istnieje' });
  }
  // 121 = dokument odrzucony przez walidator $jsonSchema w bazie
  if (err?.code === 121) return res.status(400).json({ error: 'Niepoprawne dane' });
  if (err?.status) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Błąd serwera' });
}
