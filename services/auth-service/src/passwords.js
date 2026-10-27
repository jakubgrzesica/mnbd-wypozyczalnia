import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export const hashPassword = (password, rounds) => bcrypt.hash(password, rounds);

export const verifyPassword = (password, hash) => bcrypt.compare(password, hash);

export function signToken(user, { secret, expiresIn }) {
  return jwt.sign(
    {
      sub: String(user._id),
      login: user.login,
      role: user.role,
      customerId: user.customerId ? String(user.customerId) : null,
    },
    secret,
    { expiresIn },
  );
}

const LOGIN_RE = /^[a-zA-Z0-9._-]{3,30}$/;

export function validateCredentials({ login, password } = {}) {
  const errors = {};
  if (typeof login !== 'string' || !LOGIN_RE.test(login)) {
    errors.login = 'Login: 3–30 znaków (litery, cyfry, . _ -)';
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
    errors.password = 'Hasło: 8–72 znaki';
  } else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    errors.password = 'Hasło musi zawierać literę i cyfrę';
  }
  return errors;
}
