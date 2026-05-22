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
    expires_at INTEGER NOT NULL,
    guild_id   TEXT    NOT NULL DEFAULT '',
    name       TEXT    NOT NULL DEFAULT ''
  )
`);
// Migrate existing DB — ignore errors if columns already exist
try { db.exec(`ALTER TABLE reports ADD COLUMN guild_id TEXT NOT NULL DEFAULT ''`); } catch {}
try { db.exec(`ALTER TABLE reports ADD COLUMN name TEXT NOT NULL DEFAULT ''`); } catch {}

const stmtInsert = db.prepare('INSERT INTO reports (id, data, expires_at, guild_id, name) VALUES (?, ?, ?, ?, ?)');
const stmtGet    = db.prepare('SELECT data, expires_at FROM reports WHERE id = ?');
const stmtDelete = db.prepare('DELETE FROM reports WHERE id = ?');
const stmtClean  = db.prepare('DELETE FROM reports WHERE expires_at < ?');
const stmtCount  = db.prepare('SELECT COUNT(*) AS count FROM reports');
const stmtList   = db.prepare(`
  SELECT id, name, expires_at - ${24 * 60 * 60 * 1000} AS created_at
  FROM reports
  WHERE guild_id = ? AND expires_at > ?
  ORDER BY created_at DESC
  LIMIT ? OFFSET ?
`);
const stmtListCount = db.prepare(`
  SELECT COUNT(*) AS count FROM reports WHERE guild_id = ? AND expires_at > ?
`);

setInterval(() => {
  const { changes } = stmtClean.run(Date.now());
  if (changes > 0) console.log(`[ReportStore] cleanup: removed ${changes} expired reports`);
}, 60 * 60 * 1000).unref();

class ReportStore {
  /**
   * @param {object} data
   * @param {string} [guildId]
   * @param {string} [name]
   * @returns {string} generated id
   */
  save(data, guildId = '', name = '') {
    const id        = crypto.randomUUID();
    const expiresAt = Date.now() + TTL_MS;
    stmtInsert.run(id, JSON.stringify(data), expiresAt, guildId, name);
    console.log(`[ReportStore] saved ${id} guild:${guildId || 'none'}`);
    return id;
  }

  /**
   * @param {string} guildId
   * @param {number} limit
   * @param {number} offset
   * @param {string} frontendUrl
   * @returns {{ data: object[], total: number }}
   */
  list(guildId, limit = 10, offset = 0, frontendUrl = '') {
    const now   = Date.now();
    const rows  = stmtList.all(guildId, now, limit, offset);
    const total = stmtListCount.get(guildId, now).count;
    return {
      data: rows.map(r => ({
        id:         r.id,
        name:       r.name,
        created_at: r.created_at,
        url:        `${frontendUrl}/report/${r.id}`,
      })),
      total,
    };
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
