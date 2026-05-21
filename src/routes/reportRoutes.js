'use strict';

const { Router } = require('express');
const { requireApiKey, createReport, getReport } = require('../controllers/reportController');

const router = Router();

router.post('/', requireApiKey, createReport);
router.get('/:id', getReport);

module.exports = router;
