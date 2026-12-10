// Pass 44 (PLAN_ROADMAP_V2.md C6.2d, decision 8e): a fixed-window counter in
// this process's memory - the public pay-link routes' rate limit. No
// dependency and no table: the counters belong to ONE process and reset when
// it restarts, which is exact for a single server and is the known limit to
// revisit when there is more than one (a shared store then).

export interface RateLimiter {
  /** Count one event for `key`. False when the key is already at its limit for the current window (the event is not counted). */
  consume(key: string): boolean;
  /** True when `key` has used its whole allowance for the current window. Counts nothing. */
  isExhausted(key: string): boolean;
}

export function createRateLimiter(options: { max: number; windowMs: number }): RateLimiter {
  const windows = new Map<string, { count: number; resetAt: number }>();
  let lastSweep = Date.now();

  // Forget finished windows now and then, so a stream of one-off keys cannot grow the map without bound.
  const sweep = (now: number) => {
    if (now - lastSweep < options.windowMs && windows.size < 10_000) return;
    lastSweep = now;
    windows.forEach((entry, key) => {
      if (entry.resetAt <= now) windows.delete(key);
    });
  };

  const current = (key: string, now: number) => {
    const entry = windows.get(key);
    if (entry && entry.resetAt > now) return entry;
    return null;
  };

  return {
    consume(key) {
      const now = Date.now();
      sweep(now);
      const entry = current(key, now);
      if (!entry) {
        windows.set(key, { count: 1, resetAt: now + options.windowMs });
        return options.max >= 1;
      }
      if (entry.count >= options.max) return false;
      entry.count += 1;
      return true;
    },
    isExhausted(key) {
      const entry = current(key, Date.now());
      return !!entry && entry.count >= options.max;
    },
  };
}
