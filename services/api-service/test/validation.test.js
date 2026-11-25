import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ValidationError, escapeRegex, parseId, validateCustomer, validateMovie } from '../src/validation.js';

const movie = {
  title: ' Matrix ',
  genre: 'Sci-Fi',
  director: 'Lana Wachowski, Lilly Wachowski',
  durationMin: '136',
  rating: 8.7,
  actors: 'Keanu Reeves, Carrie-Anne Moss',
};

test('poprawny film jest normalizowany', () => {
  const out = validateMovie(movie);
  assert.equal(out.title, 'Matrix');
  assert.equal(out.durationMin, 136);
  assert.deepEqual(out.actors, ['Keanu Reeves', 'Carrie-Anne Moss']);
  assert.equal(out.description, '');
});

test('ocena spoza skali 1–10 jest odrzucana', () => {
  assert.throws(() => validateMovie({ ...movie, rating: 11 }), (e) => e instanceof ValidationError && 'rating' in e.errors);
  assert.throws(() => validateMovie({ ...movie, rating: 0 }), ValidationError);
});

test('brak wymaganych pól filmu', () => {
  assert.throws(
    () => validateMovie({}),
    (e) => ['title', 'genre', 'director', 'durationMin', 'rating'].every((k) => k in e.errors),
  );
});

test('aktualizacja częściowa waliduje tylko podane pola', () => {
  assert.deepEqual(validateMovie({ rating: 9 }, { partial: true }), { rating: 9 });
});

test('walidacja klienta – telefon', () => {
  const c = { firstName: 'Anna', lastName: 'Nowak', address: 'Katowice, ul. Bankowa 12', phone: '+48 600 100 200' };
  assert.equal(validateCustomer(c).phone, '+48 600 100 200');
  assert.throws(() => validateCustomer({ ...c, phone: 'abc' }), (e) => 'phone' in e.errors);
});

test('parseId odrzuca niepoprawne identyfikatory', () => {
  assert.throws(() => parseId('123'), ValidationError);
  assert.equal(String(parseId('650000000000000000000001')), '650000000000000000000001');
});

test('escapeRegex neutralizuje znaki specjalne wyszukiwania', () => {
  assert.equal(escapeRegex('a.b*(c)'), 'a\\.b\\*\\(c\\)');
});

test('brak treści zapytania daje błąd walidacji, a nie wyjątek', () => {
  assert.throws(() => validateMovie(undefined), ValidationError);
  assert.throws(() => validateCustomer(undefined), ValidationError);
  assert.deepEqual(validateMovie(undefined, { partial: true }), {});
});

test('aktorzy muszą być tekstem', () => {
  assert.throws(() => validateMovie({ ...movie, actors: ['Keanu Reeves', 5] }), (e) => 'actors' in e.errors);
  assert.deepEqual(validateMovie({ ...movie, actors: [' Keanu Reeves ', ''] }).actors, ['Keanu Reeves']);
});
