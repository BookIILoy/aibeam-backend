'use strict';

const { Router } = require('express');
const { requireApiKey, createReport, getReport, listReports } = require('../controllers/reportController');

const router = Router();

router.get('/',    listReports);
router.post('/',   requireApiKey, createReport);
router.get('/:id', getReport);

module.exports = router;
