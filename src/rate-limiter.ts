/** Limits how often something is allowed per key, for example per user. Remembers nothing longer than needed. */
export class RateLimiter {
  readonly #limit: number;
  readonly #period: number;
  readonly #uses = new Map<string, number[]>();

  /** Allows a number of uses per period in milliseconds. */
  constructor(limit: number, period: number) {
    this.#limit = limit;
    this.#period = period;
  }

  allow(key: string): boolean {
    const now = Date.now();
    for (const [other, times] of this.#uses) {
      const recent = times.filter(time => now - time < this.#period);
      if (recent.length) this.#uses.set(other, recent);
      else this.#uses.delete(other);
    }

    const times = this.#uses.get(key) ?? [];
    if (times.length >= this.#limit) return false;
    this.#uses.set(key, [...times, now]);
    return true;
  }
}
