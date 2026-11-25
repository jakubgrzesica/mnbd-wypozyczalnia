// Limit nieudanych logowań dla pary (IP, login), trzymany w pamięci. Wystarcza przy jednym kontenerze auth-service.
// TODO: przy kilku kontenerach przenieść licznik do MongoDB/Redis (restart usługi też go zeruje)
export function createLoginLimiter({ maxFailures = 5, windowMs = 15 * 60 * 1000, now = Date.now } = {}) {
  const failures = new Map(); // klucz -> { liczba prób, kiedy wyzerować }

  const entry = (key) => {
    const e = failures.get(key);
    if (e && e.resetAt <= now()) {
      failures.delete(key);
      return null;
    }
    return e ?? null;
  };

  return {
    // ile sekund do następnej próby, 0 gdy nie ma blokady
    retryAfter(key) {
      const e = entry(key);
      return e && e.count >= maxFailures ? Math.ceil((e.resetAt - now()) / 1000) : 0;
    },
    fail(key) {
      const e = entry(key);
      if (e) e.count += 1;
      else failures.set(key, { count: 1, resetAt: now() + windowMs });
    },
    reset(key) {
      failures.delete(key);
    },
    // usuwamy wygasłe wpisy, żeby mapa nie rosła bez końca
    prune() {
      for (const [key, e] of failures) if (e.resetAt <= now()) failures.delete(key);
    },
  };
}
