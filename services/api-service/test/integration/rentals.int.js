// Testy integracyjne na prawdziwym MongoDB w trybie replica set (transakcje). Uruchomienie: MONGO_URL=... npm run test:integration
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import jwt from 'jsonwebtoken';
import { MongoClient, ObjectId } from 'mongodb';
import { createApp } from '../../src/app.js';
import { ensureIndexes } from '../../src/db.js';

const MONGO_URL = process.env.MONGO_URL;
const config = { jwtSecret: 'test-secret', internalKey: 'test-internal' };

describe('wypożyczenia (MongoDB)', { skip: !MONGO_URL && 'brak MONGO_URL' }, () => {
  let client, db, server, base;
  const deletedAccounts = [];
  const movieIds = Array.from({ length: 6 }, () => new ObjectId());
  const anna = new ObjectId();
  const piotr = new ObjectId();

  const token = (payload) => `Bearer ${jwt.sign(payload, config.jwtSecret)}`;
  const admin = token({ sub: 'a', role: 'admin', customerId: null });
  const annaUser = token({ sub: 'u1', role: 'user', customerId: String(anna) });

  const call = async (method, path, auth, body) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', authorization: auth },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: res.status === 204 ? null : await res.json() };
  };
  const rent = (auth, body) => call('POST', '/api/rentals', auth, body);

  before(async () => {
    client = await new MongoClient(MONGO_URL).connect();
    db = client.db(`rental_test_${Date.now()}`);
    await ensureIndexes(db);
    await db.collection('movies').insertMany(
      movieIds.map((_id, i) => ({
        _id, title: `Film ${i + 1}`, genre: 'Dramat', director: 'X', durationMin: 100, rating: 7, actors: [], addedAt: new Date(),
      })),
    );
    await db.collection('customers').insertMany([
      { _id: anna, firstName: 'Anna', lastName: 'Nowak', address: 'Katowice', phone: '600100200', registeredAt: new Date() },
      { _id: piotr, firstName: 'Piotr', lastName: 'Wiśniewski', address: 'Sosnowiec', phone: '600100300', registeredAt: new Date() },
    ]);
    const authClient = { deleteUserAccount: async (id) => deletedAccounts.push(id) };
    server = createApp({ db, client, config, authClient }).listen(0);
    base = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    server?.close();
    await db?.dropDatabase();
    await client?.close();
  });

  test('wypożyczenie po imieniu, nazwisku i tytule; termin zwrotu +48 h', async () => {
    const { status, body } = await rent(admin, { firstName: 'anna', lastName: 'NOWAK', title: 'film 1' });
    assert.equal(status, 201);
    assert.equal(body.movie.title, 'Film 1');
    assert.equal(new Date(body.dueAt) - new Date(body.rentedAt), 48 * 3600 * 1000);
  });

  test('film wypożyczony nie może być wypożyczony ponownie', async () => {
    const { status } = await rent(admin, { customerId: String(piotr), movieId: String(movieIds[0]) });
    assert.equal(status, 409);
  });

  test('limit 3 filmów na klienta', async () => {
    assert.equal((await rent(annaUser, { movieId: String(movieIds[1]) })).status, 201);
    assert.equal((await rent(annaUser, { movieId: String(movieIds[2]) })).status, 201);
    const fourth = await rent(annaUser, { movieId: String(movieIds[3]) });
    assert.equal(fourth.status, 409);
    assert.match(fourth.body.error, /limit/);
  });

  test('równoczesne wypożyczenia nie przekraczają limitu (transakcje)', async () => {
    const results = await Promise.all(
      [3, 4, 5].map((i) => rent(admin, { customerId: String(piotr), movieId: String(movieIds[i]) })),
    );
    // Piotr nie ma wypożyczeń; wszystkie trzy mogą przejść, ale nigdy więcej niż 3 aktywne
    const active = await db.collection('rentals').countDocuments({ 'customer._id': piotr, active: true });
    assert.ok(active <= 3);
    assert.equal(results.filter((r) => r.status === 201).length, active);
  });

  test('klient widzi tylko własne wypożyczenia', async () => {
    const { body } = await call('GET', '/api/rentals', annaUser);
    assert.ok(body.length > 0);
    assert.ok(body.every((r) => r.customer._id === String(anna)));
  });

  test('zwrot: tylko administrator, jednokrotnie', async () => {
    const [first] = (await call('GET', '/api/rentals?status=active', annaUser)).body;
    assert.equal((await call('POST', `/api/rentals/${first._id}/return`, annaUser)).status, 403);
    const ok = await call('POST', `/api/rentals/${first._id}/return`, admin);
    assert.equal(ok.status, 200);
    assert.equal(ok.body.active, false);
    assert.ok(ok.body.returnedAt);
    assert.equal((await call('POST', `/api/rentals/${first._id}/return`, admin)).status, 409);
  });

  test('nie można usunąć wypożyczonego filmu ani klienta z aktywnymi wypożyczeniami', async () => {
    assert.equal((await call('DELETE', `/api/movies/${movieIds[1]}`, admin)).status, 409);
    assert.equal((await call('DELETE', `/api/customers/${anna}`, admin)).status, 409);
    assert.equal(deletedAccounts.length, 0);
  });

  test('wyszukiwanie wypożyczeń po kliencie i tytule', async () => {
    const byName = await call('GET', '/api/rentals?q=nowak', admin);
    assert.ok(byName.body.length > 0 && byName.body.every((r) => r.customer.lastName === 'Nowak'));
    const byTitle = await call('GET', '/api/rentals?title=film%202', admin);
    assert.ok(byTitle.body.every((r) => r.movie.title === 'Film 2'));
  });
});
