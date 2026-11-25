import { Router } from 'express';
import { PL_CI } from '../db.js';
import { HttpError, requireRole } from '../middleware.js';
import { escapeRegex, parseId, validateMovie } from '../validation.js';

const SORTABLE = ['title', 'genre', 'director', 'durationMin', 'rating', 'addedAt'];

const withAvailability = [
  {
    $lookup: {
      from: 'rentals',
      let: { id: '$_id' },
      pipeline: [
        { $match: { $expr: { $and: [{ $eq: ['$movie._id', '$$id'] }, { $eq: ['$active', true] }] } } },
        { $project: { dueAt: 1 } },
      ],
      as: 'activeRental',
    },
  },
  {
    $addFields: {
      available: { $eq: [{ $size: '$activeRental' }, 0] },
      dueAt: { $first: '$activeRental.dueAt' },
    },
  },
  { $project: { activeRental: 0 } },
];

export function moviesRouter(db) {
  const movies = db.collection('movies');
  const rentals = db.collection('rentals');
  const router = Router();

  router.get('/', async (req, res) => {
    const { q, genre, sort = 'title', order = 'asc', onlyAvailable } = req.query;
    // $regex nie zawęża indeksu tytułu (indeks ma collation, regex jej nie używa), więc baza przechodzi wszystkie klucze
    // i dokumenty – sprawdzone explain(): 12/12 dla jednego wyniku; przy tej skali to nie problem
    const match = {};
    if (q) match.title = { $regex: escapeRegex(String(q)), $options: 'i' };
    if (genre) match.genre = { $regex: escapeRegex(String(genre)), $options: 'i' };
    const field = SORTABLE.includes(sort) ? sort : 'title';

    const pipeline = [
      { $match: match },
      ...withAvailability,
      ...(onlyAvailable === 'true' ? [{ $match: { available: true } }] : []),
      { $sort: { [field]: order === 'desc' ? -1 : 1, _id: 1 } },
      { $project: { title: 1, genre: 1, director: 1, durationMin: 1, rating: 1, available: 1, dueAt: 1 } },
    ];
    // TODO: brak stronicowania – cały katalog idzie w jednej odpowiedzi; przy tysiącach filmów dodać skip/limit
    const list = await movies.aggregate(pipeline, { collation: PL_CI }).toArray();
    res.json(list.map((m, i) => ({ lp: i + 1, ...m })));
  });

  router.get('/:id', async (req, res) => {
    const [movie] = await movies.aggregate([{ $match: { _id: parseId(req.params.id) } }, ...withAvailability]).toArray();
    if (!movie) throw new HttpError(404, 'Nie znaleziono filmu');
    res.json(movie);
  });

  router.post('/', requireRole('admin'), async (req, res) => {
    const data = validateMovie(req.body);
    const exists = await movies.findOne({ title: data.title }, { collation: PL_CI });
    if (exists) throw new HttpError(409, `Film o tytule "${data.title}" już istnieje`);
    const doc = { ...data, addedAt: new Date() };
    const { insertedId } = await movies.insertOne(doc);
    res.status(201).json({ _id: insertedId, ...doc });
  });

  router.put('/:id', requireRole('admin'), async (req, res) => {
    const _id = parseId(req.params.id);
    const data = validateMovie(req.body, { partial: true });
    if (data.title) {
      const clash = await movies.findOne({ title: data.title, _id: { $ne: _id } }, { collation: PL_CI });
      if (clash) throw new HttpError(409, `Film o tytule "${data.title}" już istnieje`);
    }
    const updated = await movies.findOneAndUpdate({ _id }, { $set: data }, { returnDocument: 'after' });
    if (!updated) throw new HttpError(404, 'Nie znaleziono filmu');
    // tytuł jest skopiowany do aktywnych wypożyczeń – aktualizujemy go razem
    if (data.title) {
      await rentals.updateMany({ 'movie._id': _id, active: true }, { $set: { 'movie.title': data.title } });
    }
    res.json(updated);
  });

  router.delete('/:id', requireRole('admin'), async (req, res) => {
    const _id = parseId(req.params.id);
    if (await rentals.findOne({ 'movie._id': _id, active: true })) {
      throw new HttpError(409, 'Nie można usunąć filmu, który jest aktualnie wypożyczony');
    }
    const { deletedCount } = await movies.deleteOne({ _id });
    if (!deletedCount) throw new HttpError(404, 'Nie znaleziono filmu');
    res.status(204).end();
  });

  return router;
}
