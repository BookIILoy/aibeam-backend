'use strict';

const reportStore = require('../models/ReportStore');

function requireApiKey(req, res, next) {
  const secret = process.env.API_SECRET;
  if (!secret) return next(); // no secret set → open (dev mode)
  const auth = req.headers['authorization'] ?? '';
  if (auth !== `Bearer ${secret}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

function createReport(req, res) {
  const { allPlayers, memberFiltered, guildItemSummary } = req.body;

  if (!Array.isArray(allPlayers)) {
    return res.status(400).json({ error: 'allPlayers must be an array' });
  }

  const id = reportStore.save({
    allPlayers,
    memberFiltered: !!memberFiltered,
    guildItemSummary: guildItemSummary ?? [],
    createdAt: Date.now(),
  });

  const frontendUrl = process.env.FRONTEND_URL || `http://localhost:5173`;
  res.status(201).json({ id, url: `${frontendUrl}/report/${id}` });
}

function getReport(req, res) {
  const data = reportStore.get(req.params.id);
  if (!data) return res.status(404).json({ error: 'Report not found or expired' });
  res.json(data);
}

module.exports = { requireApiKey, createReport, getReport };
