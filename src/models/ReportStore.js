'use strict';

const TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

class ReportStore {
  constructor() {
    this._store = new Map();
    // Cleanup expired reports every hour
    setInterval(() => this._cleanup(), 60 * 60 * 1000).unref();
  }

  /** @returns {string} generated id */
  save(data) {
    const id = crypto.randomUUID();
    this._store.set(id, { data, expiresAt: Date.now() + TTL_MS });
    console.log(`[ReportStore] saved ${id} (${this._store.size} total)`);
    return id;
  }

  /** @returns {object|null} */
  get(id) {
    const entry = this._store.get(id);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this._store.delete(id);
      return null;
    }
    return entry.data;
  }

  count() {
    return this._store.size;
  }

  _cleanup() {
    const now = Date.now();
    let removed = 0;
    for (const [id, entry] of this._store) {
      if (now > entry.expiresAt) {
        this._store.delete(id);
        removed++;
      }
    }
    if (removed > 0) console.log(`[ReportStore] cleanup: removed ${removed} expired reports`);
  }
}

module.exports = new ReportStore();
