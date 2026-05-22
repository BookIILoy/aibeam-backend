'use strict';

const Database = require('better-sqlite3');
const path     = require('path');
const fs       = require('fs');

const DATA_DIR     = path.join(__dirname, '../../data');
const DB_PATH      = process.env.DB_PATH || path.join(DATA_DIR, 'reports.db');
const MAX_DB_BYTES = parseInt(process.env.MAX_DB_BYTES || String(150 * 1024 * 1024), 10);

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS reports (
    id         TEXT    PRIMARY KEY,
    data       TEXT    NOT NULL,
    created_at INTEGER NOT NULL DEFAULT 0,
    guild_id   TEXT    NOT NULL DEFAULT '',
    name       TEXT    NOT NULL DEFAULT ''
  )
`);

// Migrations — ignore errors if column already exists
try { db.exec(`ALTER TABLE reports ADD COLUMN guild_id   TEXT    NOT NULL DEFAULT ''`); } catch {}
try { db.exec(`ALTER TABLE reports ADD COLUMN name       TEXT    NOT NULL DEFAULT ''`); } catch {}
try { db.exec(`ALTER TABLE reports ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0`);  } catch {}
// Backfill created_at from expires_at for rows created before this migration
try { db.exec(`UPDATE reports SET created_at = expires_at - ${24 * 60 * 60 * 1000} WHERE created_at = 0`); } catch {}

const stmtInsert = db.prepare(
  'INSERT INTO reports (id, data, created_at, guild_id, name) VALUES (?, ?, ?, ?, ?)'
);
const stmtGet    = db.prepare('SELECT data FROM reports WHERE id = ?');
const stmtCount  = db.prepare('SELECT COUNT(*) AS count FROM reports');
const stmtList   = db.prepare(`
  SELECT id, name, created_at
  FROM   reports
  WHERE  guild_id = ?
  ORDER  BY created_at DESC
  LIMIT  ? OFFSET ?
`);
const stmtListCount = db.prepare(
  'SELECT COUNT(*) AS count FROM reports WHERE guild_id = ?'
);
const stmtPruneOldestHalf = db.prepare(
  'DELETE FROM reports WHERE id IN (SELECT id FROM reports ORDER BY created_at ASC LIMIT ?)'
);

function pruneIfNeeded() {
  let size;
  try { size = fs.statSync(DB_PATH).size; } catch { return; }
  if (size < MAX_DB_BYTES) return;

  const total    = stmtCount.get().count;
  const toDelete = Math.ceil(total / 2);
  if (toDelete < 1) return;

  stmtPruneOldestHalf.run(toDelete);
  db.exec('VACUUM');
  console.log(
    `[ReportStore] pruned ${toDelete} oldest reports ` +
    `(DB was ${(size / 1024 / 1024).toFixed(1)} MB / limit ${(MAX_DB_BYTES / 1024 / 1024).toFixed(0)} MB)`
  );
}

class ReportStore {
  save(data, guildId = '', name = '') {
    pruneIfNeeded();
    const id = crypto.randomUUID();
    stmtInsert.run(id, JSON.stringify(data), Date.now(), guildId, name);
    console.log(`[ReportStore] saved ${id} guild:${guildId || 'none'}`);
    return id;
  }

  list(guildId, limit = 10, offset = 0, frontendUrl = '') {
    const rows  = stmtList.all(guildId, limit, offset);
    const total = stmtListCount.get(guildId).count;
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

  get(id) {
    const row = stmtGet.get(id);
    if (!row) return null;
    return JSON.parse(row.data);
  }

  count() {
    return stmtCount.get().count;
  }
}

module.exports = new ReportStore();
