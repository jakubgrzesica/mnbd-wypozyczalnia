// In-memory limit of failed logins per (IP, login). Good enough for a single auth-service instance;
// TODO: move to MongoDB/Redis if auth-service is ever scaled to more than one container.
export function createLoginLimiter({ maxFailures = 5, windowMs = 15 * 60 * 1000, now = Date.now } = {}) {
  const failures = new Map(); // key -> { count, resetAt }

  const entry = (key) => {
    const e = failures.get(key);
    if (e && e.resetAt <= now()) {
      failures.delete(key);
      return null;
    }
    return e ?? null;
  };

  return {
    // seconds until the next attempt is allowed, 0 when not blocked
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
    // drop expired entries so the map does not grow forever
    prune() {
      for (const [key, e] of failures) if (e.resetAt <= now()) failures.delete(key);
    },
  };
}
