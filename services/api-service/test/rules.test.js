import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_ACTIVE_RENTALS, canRentMore, computeDueDate, isOverdue } from '../src/rules.js';

test('termin zwrotu to dokładnie 2 doby od wypożyczenia', () => {
  const rentedAt = new Date('2026-10-27T18:30:00Z');
  assert.equal(computeDueDate(rentedAt).toISOString(), '2026-10-29T18:30:00.000Z');
});

test('klient może mieć maksymalnie 3 aktywne wypożyczenia', () => {
  assert.equal(MAX_ACTIVE_RENTALS, 3);
  assert.equal(canRentMore(0), true);
  assert.equal(canRentMore(2), true);
  assert.equal(canRentMore(3), false);
});

test('przeterminowanie liczone tylko dla niezwróconych', () => {
  const now = new Date('2026-11-01T00:00:00Z');
  const dueAt = new Date('2026-10-30T00:00:00Z');
  assert.equal(isOverdue({ dueAt, returnedAt: null }, now), true);
  assert.equal(isOverdue({ dueAt, returnedAt: new Date('2026-10-29T00:00:00Z') }, now), false);
  assert.equal(isOverdue({ dueAt: new Date('2026-11-02T00:00:00Z'), returnedAt: null }, now), false);
});
