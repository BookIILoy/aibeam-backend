'use strict';

const reportStore = require('../models/ReportStore');

function requireApiKey(req, res, next) {
  const secret = process.env.API_SECRET;
  if (!secret) return next();
  const auth = req.headers['authorization'] ?? '';
  if (auth !== `Bearer ${secret}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

async function createReport(req, res, next) {
  const { allPlayers, memberFiltered, guildItemSummary, guildId, name } = req.body;

  if (!Array.isArray(allPlayers)) {
    return res.status(400).json({ error: 'allPlayers must be an array' });
  }

  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';

  try {
    const id = await reportStore.save(
      {
        allPlayers,
        memberFiltered:   !!memberFiltered,
        guildItemSummary: guildItemSummary ?? [],
        createdAt:        Date.now(),
      },
      guildId ?? '',
      name    ?? '',
    );
    res.status(201).json({ id, url: `${frontendUrl}/report/${id}` });
  } catch (err) {
    next(err);
  }
}

async function listReports(req, res, next) {
  const guildId     = String(req.query.guild_id ?? '');
  const limit       = Math.min(parseInt(req.query.limit  ?? '10', 10), 25);
  const offset      = Math.max(parseInt(req.query.offset ?? '0',  10), 0);
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';

  if (!guildId) return res.status(400).json({ error: 'guild_id is required' });

  try {
    const result = await reportStore.list(guildId, limit, offset, frontendUrl);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function getReport(req, res, next) {
  try {
    const data = await reportStore.get(req.params.id);
    if (!data) return res.status(404).json({ error: 'Report not found' });
    res.json(data);
  } catch (err) {
    next(err);
  }
}

module.exports = { requireApiKey, createReport, getReport, listReports };
