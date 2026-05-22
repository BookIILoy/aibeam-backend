'use strict';

const { createClient } = require('@libsql/client');

const MAX_REPORTS = parseInt(process.env.MAX_REPORTS || '5000', 10);

const db = createClient({
  url:       process.env.TURSO_DATABASE_URL || 'file:data/reports.db',
  authToken: process.env.TURSO_AUTH_TOKEN,
});

const initPromise = db.execute(`
  CREATE TABLE IF NOT EXISTS reports (
    id         TEXT    PRIMARY KEY,
    data       TEXT    NOT NULL,
    created_at INTEGER NOT NULL DEFAULT 0,
    guild_id   TEXT    NOT NULL DEFAULT '',
    name       TEXT    NOT NULL DEFAULT ''
  )
`);

async function pruneIfNeeded() {
  const result = await db.execute('SELECT COUNT(*) AS count FROM reports');
  const total  = Number(result.rows[0].count);
  if (total < MAX_REPORTS) return;

  const toDelete = Math.ceil(total / 2);
  await db.execute({
    sql:  'DELETE FROM reports WHERE id IN (SELECT id FROM reports ORDER BY created_at ASC LIMIT ?)',
    args: [toDelete],
  });
  console.log(`[ReportStore] pruned ${toDelete} oldest reports (was ${total} / limit ${MAX_REPORTS})`);
}

class ReportStore {
  async save(data, guildId = '', name = '') {
    await initPromise;
    await pruneIfNeeded();
    const id = crypto.randomUUID();
    await db.execute({
      sql:  'INSERT INTO reports (id, data, created_at, guild_id, name) VALUES (?, ?, ?, ?, ?)',
      args: [id, JSON.stringify(data), Date.now(), guildId, name],
    });
    console.log(`[ReportStore] saved ${id} guild:${guildId || 'none'}`);
    return id;
  }

  async list(guildId, limit = 10, offset = 0, frontendUrl = '') {
    await initPromise;
    const [rows, countResult] = await Promise.all([
      db.execute({
        sql:  'SELECT id, name, created_at FROM reports WHERE guild_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?',
        args: [guildId, limit, offset],
      }),
      db.execute({
        sql:  'SELECT COUNT(*) AS count FROM reports WHERE guild_id = ?',
        args: [guildId],
      }),
    ]);
    return {
      data: rows.rows.map(r => ({
        id:         r.id,
        name:       r.name,
        created_at: r.created_at,
        url:        `${frontendUrl}/report/${r.id}`,
      })),
      total: Number(countResult.rows[0].count),
    };
  }

  async get(id) {
    await initPromise;
    const result = await db.execute({
      sql:  'SELECT data FROM reports WHERE id = ?',
      args: [id],
    });
    if (!result.rows.length) return null;
    return JSON.parse(result.rows[0].data);
  }

  async count() {
    await initPromise;
    const result = await db.execute('SELECT COUNT(*) AS count FROM reports');
    return Number(result.rows[0].count);
  }
}

module.exports = new ReportStore();
