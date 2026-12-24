/**
 * In-memory attempt counter (single-container deployment, so process memory is
 * enough). An attempt is counted before the password is checked, so parallel
 * requests can't slip past the limit; refund() takes it back on success.
 */
const MAX_KEYS = 10_000;

export class AttemptLimiter {
  private entries = new Map<string, { count: number; since: number }>();

  constructor(private max: number, private windowMs: number) {}

  /** Counts an attempt. Returns 0 if allowed, otherwise the milliseconds left until the block ends. */
  take(key: string, now = Date.now()): number {
    let e = this.entries.get(key);
    if (e && now - e.since >= this.windowMs) {
      this.entries.delete(key);
      e = undefined;
    }
    if (e && e.count >= this.max) return this.windowMs - (now - e.since);
    if (e) e.count++;
    else {
      if (this.entries.size >= MAX_KEYS) this.prune(now);
      this.entries.set(key, { count: 1, since: now });
    }
    return 0;
  }

  refund(key: string): void {
    const e = this.entries.get(key);
    if (e && --e.count <= 0) this.entries.delete(key);
  }

  /** Drops expired entries, then the oldest ones if the map is still full. */
  private prune(now: number): void {
    for (const [k, e] of this.entries) if (now - e.since >= this.windowMs) this.entries.delete(k);
    for (const k of this.entries.keys()) {
      if (this.entries.size < MAX_KEYS) break;
      this.entries.delete(k);
    }
  }
}
