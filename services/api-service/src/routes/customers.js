import { Router } from 'express';
import { PL_CI } from '../db.js';
import { HttpError, requireRole } from '../middleware.js';
import { escapeRegex, parseId, validateCustomer } from '../validation.js';

export function customersRouter(db, authClient) {
  const customers = db.collection('customers');
  const rentals = db.collection('rentals');
  const router = Router();

  router.get('/me', async (req, res) => {
    if (!req.user.customerId) throw new HttpError(404, 'Konto nie ma profilu klienta');
    const customer = await customers.findOne({ _id: parseId(req.user.customerId) });
    if (!customer) throw new HttpError(404, 'Nie znaleziono klienta');
    res.json(customer);
  });

  router.use(requireRole('admin'));

  router.get('/', async (req, res) => {
    const filter = {};
    if (req.query.q) {
      const re = { $regex: escapeRegex(String(req.query.q)), $options: 'i' };
      filter.$or = [{ firstName: re }, { lastName: re }, { phone: re }, { address: re }];
    }
    const list = await customers
      .aggregate(
        [
          { $match: filter },
          {
            $lookup: {
              from: 'rentals',
              let: { id: '$_id' },
              pipeline: [
                { $match: { $expr: { $and: [{ $eq: ['$customer._id', '$$id'] }, { $eq: ['$active', true] }] } } },
              ],
              as: 'active',
            },
          },
          { $addFields: { activeRentals: { $size: '$active' } } },
          { $project: { active: 0 } },
          { $sort: { lastName: 1, firstName: 1 } },
        ],
        { collation: PL_CI },
      )
      .toArray();
    res.json(list);
  });

  router.get('/:id', async (req, res) => {
    const customer = await customers.findOne({ _id: parseId(req.params.id) });
    if (!customer) throw new HttpError(404, 'Nie znaleziono klienta');
    res.json(customer);
  });

  router.post('/', async (req, res) => {
    const doc = { ...validateCustomer(req.body), registeredAt: new Date() };
    const { insertedId } = await customers.insertOne(doc);
    res.status(201).json({ _id: insertedId, ...doc });
  });

  router.put('/:id', async (req, res) => {
    const _id = parseId(req.params.id);
    const data = validateCustomer(req.body, { partial: true });
    const updated = await customers.findOneAndUpdate({ _id }, { $set: data }, { returnDocument: 'after' });
    if (!updated) throw new HttpError(404, 'Nie znaleziono klienta');
    // keep the customer snapshot embedded in active rentals in sync
    const snapshot = Object.fromEntries(Object.entries(data).map(([k, v]) => [`customer.${k}`, v]));
    if (Object.keys(snapshot).length) {
      await rentals.updateMany({ 'customer._id': _id, active: true }, { $set: snapshot });
    }
    res.json(updated);
  });

  router.delete('/:id', async (req, res) => {
    const _id = parseId(req.params.id);
    if (await rentals.findOne({ 'customer._id': _id, active: true })) {
      throw new HttpError(409, 'Nie można usunąć klienta, który ma aktywne wypożyczenia');
    }
    const customer = await customers.findOne({ _id });
    if (!customer) throw new HttpError(404, 'Nie znaleziono klienta');
    await authClient.deleteUserAccount(String(_id));
    await customers.deleteOne({ _id });
    res.status(204).end();
  });

  return router;
}

// Called by auth-service during registration
export function internalCustomersRouter(db) {
  const customers = db.collection('customers');
  const router = Router();

  router.post('/', async (req, res) => {
    const doc = { ...validateCustomer(req.body), registeredAt: new Date() };
    const { insertedId } = await customers.insertOne(doc);
    res.status(201).json({ _id: insertedId });
  });

  // compensation when user creation fails after the customer was created
  router.delete('/:id', async (req, res) => {
    await customers.deleteOne({ _id: parseId(req.params.id) });
    res.status(204).end();
  });

  return router;
}
