import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLoginLimiter } from '../src/rateLimit.js';

const clock = (t = 0) => ({ now: () => t, advance: (ms) => (t += ms) });

test('blokada po 5 nieudanych próbach', () => {
  const c = clock();
  const l = createLoginLimiter({ now: c.now });
  for (let i = 0; i < 4; i++) l.fail('ip|anna');
  assert.equal(l.retryAfter('ip|anna'), 0);
  l.fail('ip|anna');
  assert.equal(l.retryAfter('ip|anna'), 15 * 60);
});

test('blokada wygasa po 15 minutach', () => {
  const c = clock();
  const l = createLoginLimiter({ now: c.now });
  for (let i = 0; i < 5; i++) l.fail('k');
  c.advance(15 * 60 * 1000);
  assert.equal(l.retryAfter('k'), 0);
  l.fail('k');
  assert.equal(l.retryAfter('k'), 0, 'po wygaśnięciu licznik zaczyna od nowa');
});

test('udane logowanie zeruje licznik, inne klucze są niezależne', () => {
  const l = createLoginLimiter({ now: clock().now });
  for (let i = 0; i < 4; i++) l.fail('ip|anna');
  l.reset('ip|anna');
  for (let i = 0; i < 4; i++) l.fail('ip|anna');
  assert.equal(l.retryAfter('ip|anna'), 0);
  for (let i = 0; i < 5; i++) l.fail('ip|piotr');
  assert.ok(l.retryAfter('ip|piotr') > 0);
  assert.equal(l.retryAfter('ip2|anna'), 0);
});
