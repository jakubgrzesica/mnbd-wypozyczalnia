import assert from 'node:assert/strict';
import { test } from 'node:test';
import jwt from 'jsonwebtoken';
import { hashPassword, signToken, validateCredentials, verifyPassword } from '../src/passwords.js';

test('hasło jest przechowywane jako hash bcrypt, nie jawnym tekstem', async () => {
  const hash = await hashPassword('Tajne123', 4);
  assert.notEqual(hash, 'Tajne123');
  assert.match(hash, /^\$2[ab]\$04\$/);
  assert.equal(await verifyPassword('Tajne123', hash), true);
  assert.equal(await verifyPassword('tajne123', hash), false);
});

test('ten sam tekst daje różne hashe (sól)', async () => {
  assert.notEqual(await hashPassword('Tajne123', 4), await hashPassword('Tajne123', 4));
});

test('token JWT zawiera rolę i id klienta', () => {
  const token = signToken(
    { _id: 'u1', login: 'anna', role: 'user', customerId: 'c1' },
    { secret: 's3cret', expiresIn: '1h' },
  );
  const payload = jwt.verify(token, 's3cret');
  assert.equal(payload.sub, 'u1');
  assert.equal(payload.role, 'user');
  assert.equal(payload.customerId, 'c1');
  assert.throws(() => jwt.verify(token, 'inny-sekret'));
});

test('walidacja loginu i siły hasła', () => {
  assert.deepEqual(validateCredentials({ login: 'jan.kowalski', password: 'Haslo1234' }), {});
  assert.ok(validateCredentials({ login: 'a', password: 'Haslo1234' }).login);
  assert.ok(validateCredentials({ login: 'jan', password: 'krotkie' }).password);
  assert.ok(validateCredentials({ login: 'jan', password: 'bezcyfrhaslo' }).password);
});

test('limit hasła liczony w bajtach (bcrypt używa 72 bajtów)', () => {
  assert.deepEqual(validateCredentials({ login: 'jan', password: 'a1'.repeat(36) }), {});
  assert.ok(validateCredentials({ login: 'jan', password: 'ą1'.repeat(36) }).password, '72 znaki, ale 108 bajtów');
});
