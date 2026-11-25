import { ObjectId } from 'mongodb';

export class ValidationError extends Error {
  constructor(errors) {
    super('Niepoprawne dane');
    this.errors = errors;
  }
}

const str = (v) => (typeof v === 'string' ? v.trim() : v);

export function parseId(id) {
  if (!ObjectId.isValid(id) || String(new ObjectId(id)) !== id) {
    throw new ValidationError({ id: 'Niepoprawny identyfikator' });
  }
  return new ObjectId(id);
}

export function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// partial = true przy edycji: sprawdzamy i zwracamy tylko przesłane pola
export function validateMovie(body, { partial = false } = {}) {
  body ??= {}; // zapytanie bez treści: Express 5 zostawia req.body jako undefined
  const errors = {};
  const out = {};
  const has = (k) => body[k] !== undefined;

  for (const field of ['title', 'genre', 'director', 'description']) {
    if (has(field)) {
      const v = str(body[field]);
      if (typeof v !== 'string' || (v.length === 0 && field !== 'description')) errors[field] = 'Pole nie może być puste';
      else if (v.length > (field === 'description' ? 2000 : 200)) errors[field] = 'Za długi tekst';
      else out[field] = v;
    } else if (!partial && field !== 'description') {
      errors[field] = 'Pole wymagane';
    }
  }

  if (has('durationMin')) {
    const v = Number(body.durationMin);
    if (!Number.isInteger(v) || v < 1 || v > 600) errors.durationMin = 'Czas trwania 1–600 minut';
    else out.durationMin = v;
  } else if (!partial) errors.durationMin = 'Pole wymagane';

  if (has('rating')) {
    const v = Number(body.rating);
    if (Number.isNaN(v) || v < 1 || v > 10) errors.rating = 'Ocena w skali 1–10';
    else out.rating = Math.round(v * 10) / 10;
  } else if (!partial) errors.rating = 'Pole wymagane';

  if (has('actors')) {
    const list = Array.isArray(body.actors) ? body.actors : String(body.actors).split(',');
    // tylko napisy – inaczej dokument odrzuciłby dopiero walidator w bazie, a użytkownik dostałby błąd 500
    if (list.some((a) => typeof a !== 'string')) errors.actors = 'Aktorzy muszą być tekstem';
    else out.actors = list.map(str).filter(Boolean);
  } else if (!partial) out.actors = [];

  if (!partial && !has('description')) out.description = '';

  if (Object.keys(errors).length) throw new ValidationError(errors);
  return out;
}

const PHONE_RE = /^\+?[0-9 ()-]{7,20}$/;

export function validateCustomer(body, { partial = false } = {}) {
  body ??= {};
  const errors = {};
  const out = {};
  const has = (k) => body[k] !== undefined;

  for (const field of ['firstName', 'lastName', 'address', 'phone']) {
    if (has(field)) {
      const v = str(body[field]);
      if (typeof v !== 'string' || v.length === 0) errors[field] = 'Pole nie może być puste';
      else if (v.length > 200) errors[field] = 'Za długi tekst';
      else if (field === 'phone' && !PHONE_RE.test(v)) errors.phone = 'Niepoprawny numer telefonu';
      else out[field] = v;
    } else if (!partial) {
      errors[field] = 'Pole wymagane';
    }
  }

  if (Object.keys(errors).length) throw new ValidationError(errors);
  return out;
}
