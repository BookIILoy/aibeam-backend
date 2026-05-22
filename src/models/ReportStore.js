'use strict';

const Database = require('better-sqlite3');
const path     = require('path');
const fs       = require('fs');

const TTL_MS   = 24 * 60 * 60 * 1000;
const DATA_DIR = path.join(__dirname, '../../data');
const DB_PATH  = process.env.DB_PATH || path.join(DATA_DIR, 'reports.db');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS reports (
    id         TEXT    PRIMARY KEY,
    data       TEXT    NOT NULL,
    expires_at INTEGER NOT NULL
  )
`);

const stmtInsert = db.prepare('INSERT INTO reports (id, data, expires_at) VALUES (?, ?, ?)');
const stmtGet    = db.prepare('SELECT data, expires_at FROM reports WHERE id = ?');
const stmtDelete = db.prepare('DELETE FROM reports WHERE id = ?');
const stmtClean  = db.prepare('DELETE FROM reports WHERE expires_at < ?');
const stmtCount  = db.prepare('SELECT COUNT(*) AS count FROM reports');

setInterval(() => {
  const { changes } = stmtClean.run(Date.now());
  if (changes > 0) console.log(`[ReportStore] cleanup: removed ${changes} expired reports`);
}, 60 * 60 * 1000).unref();

class ReportStore {
  /** @returns {string} generated id */
  save(data) {
    const id        = crypto.randomUUID();
    const expiresAt = Date.now() + TTL_MS;
    stmtInsert.run(id, JSON.stringify(data), expiresAt);
    console.log(`[ReportStore] saved ${id}`);
    return id;
  }

  /** @returns {object|null} */
  get(id) {
    const row = stmtGet.get(id);
    if (!row) return null;
    if (Date.now() > row.expires_at) {
      stmtDelete.run(id);
      return null;
    }
    return JSON.parse(row.data);
  }

  count() {
    return stmtCount.get().count;
  }
}

module.exports = new ReportStore();
