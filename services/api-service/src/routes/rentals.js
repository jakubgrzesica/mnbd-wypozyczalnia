import { Router } from 'express';
import { PL_CI } from '../db.js';
import { HttpError, requireRole } from '../middleware.js';
import { MAX_ACTIVE_RENTALS, canRentMore, computeDueDate } from '../rules.js';
import { ValidationError, escapeRegex, parseId } from '../validation.js';

const SORTABLE = {
  customer: { 'customer.lastName': 1, 'customer.firstName': 1 },
  rentedAt: { rentedAt: 1 },
  dueAt: { dueAt: 1 },
  title: { 'movie.title': 1 },
};

const STATUS_FILTER = {
  active: { active: true },
  returned: { active: false },
  overdue: { active: true, $expr: { $lt: ['$dueAt', '$$NOW'] } },
};

export function rentalsRouter(db, client) {
  const rentals = db.collection('rentals');
  const movies = db.collection('movies');
  const customers = db.collection('customers');
  const router = Router();

  // admin widzi wszystkie wypożyczenia, klient tylko swoje
  // TODO: brak stronicowania, a historia wypożyczeń będzie rosła
  router.get('/', async (req, res) => {
    const { q, movieId, title, date, status, sort = 'rentedAt', order = 'desc' } = req.query;
    const match = { ...(STATUS_FILTER[status] ?? {}) };

    if (req.user.role !== 'admin') match['customer._id'] = parseId(req.user.customerId);
    if (q) {
      const re = { $regex: escapeRegex(String(q)), $options: 'i' };
      match.$or = [{ 'customer.firstName': re }, { 'customer.lastName': re }, { 'customer.phone': re }];
      if (/^[0-9a-f]{24}$/i.test(String(q))) match.$or.push({ 'customer._id': parseId(String(q)) });
    }
    if (movieId) match['movie._id'] = parseId(String(movieId));
    if (title) match['movie.title'] = { $regex: escapeRegex(String(title)), $options: 'i' };
    if (date) {
      const from = new Date(`${date}T00:00:00`);
      if (Number.isNaN(from.getTime())) throw new ValidationError({ date: 'Data w formacie RRRR-MM-DD' });
      match.rentedAt = { $gte: from, $lt: new Date(from.getTime() + 24 * 3600 * 1000) };
    }

    const dir = order === 'asc' ? 1 : -1;
    const sortSpec = Object.fromEntries(Object.keys(SORTABLE[sort] ?? SORTABLE.rentedAt).map((k) => [k, dir]));

    const list = await rentals
      .aggregate(
        [
          { $match: match },
          { $addFields: { overdue: { $and: ['$active', { $lt: ['$dueAt', '$$NOW'] }] } } },
          { $sort: { ...sortSpec, _id: 1 } },
        ],
        { collation: PL_CI },
      )
      .toArray();
    res.json(list);
  });

  // wypożyczenie filmu: po id albo tytule, dla klienta podanego przez id albo imię i nazwisko
  router.post('/', async (req, res) => {
    const body = req.body ?? {};
    const isAdmin = req.user.role === 'admin';

    const customerFilter = isAdmin ? customerQuery(body) : { _id: parseId(req.user.customerId) };
    const movieFilter = movieQuery(body);

    const now = new Date();
    let rental;
    const session = client.startSession();
    try {
      await session.withTransaction(async () => {
        const found = await customers.find(customerFilter, { session, collation: PL_CI }).limit(2).toArray();
        if (found.length === 0) throw new HttpError(404, 'Nie znaleziono klienta');
        if (found.length > 1) throw new HttpError(409, 'Kilku klientów o tym imieniu i nazwisku – podaj id klienta');
        const customer = found[0];

        const movie = await movies.findOne(movieFilter, { session, collation: PL_CI });
        if (!movie) throw new HttpError(404, 'Nie znaleziono filmu');

        // najpierw zapis w dokumencie klienta: dwa równoczesne wypożyczenia tego samego klienta
        // zderzą się tutaj, MongoDB powtórzy jedną transakcję i ta zobaczy już nową liczbę
        await customers.updateOne({ _id: customer._id }, { $set: { lastRentalAt: now } }, { session });

        const active = await rentals.countDocuments({ 'customer._id': customer._id, active: true }, { session });
        if (!canRentMore(active)) {
          throw new HttpError(409, `Klient ma już ${MAX_ACTIVE_RENTALS} wypożyczone filmy – limit osiągnięty`);
        }
        if (await rentals.findOne({ 'movie._id': movie._id, active: true }, { session })) {
          throw new HttpError(409, `Film "${movie.title}" jest aktualnie wypożyczony`);
        }

        rental = {
          customer: { _id: customer._id, firstName: customer.firstName, lastName: customer.lastName, phone: customer.phone },
          movie: { _id: movie._id, title: movie.title },
          rentedAt: now,
          dueAt: computeDueDate(now),
          returnedAt: null,
          active: true,
        };
        // unikalny indeks częściowy na movie._id to ostatnia blokada przed podwójnym wypożyczeniem
        rental._id = (await rentals.insertOne(rental, { session })).insertedId;
      });
    } catch (err) {
      if (err?.code === 11000) throw new HttpError(409, 'Film jest aktualnie wypożyczony');
      throw err;
    } finally {
      await session.endSession();
    }
    res.status(201).json(rental);
  });

  router.post('/:id/return', requireRole('admin'), async (req, res) => {
    const _id = parseId(req.params.id);
    const updated = await rentals.findOneAndUpdate(
      { _id, active: true },
      { $set: { active: false, returnedAt: new Date() } },
      { returnDocument: 'after' },
    );
    if (!updated) {
      const exists = await rentals.findOne({ _id });
      throw new HttpError(exists ? 409 : 404, exists ? 'Film został już zwrócony' : 'Nie znaleziono wypożyczenia');
    }
    res.json(updated);
  });

  return router;
}

function customerQuery({ customerId, firstName, lastName }) {
  if (customerId) return { _id: parseId(String(customerId)) };
  if (typeof firstName === 'string' && typeof lastName === 'string' && firstName.trim() && lastName.trim()) {
    return { firstName: firstName.trim(), lastName: lastName.trim() };
  }
  throw new ValidationError({ customer: 'Podaj id klienta albo imię i nazwisko' });
}

function movieQuery({ movieId, title }) {
  if (movieId) return { _id: parseId(String(movieId)) };
  if (typeof title === 'string' && title.trim()) return { title: title.trim() };
  throw new ValidationError({ movie: 'Podaj id filmu albo tytuł' });
}
