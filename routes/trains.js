const express = require('express');
const router = express.Router();
const { getStations, getTrainOptions, getTrains, getFareQuote } = require('../controllers/trainController');

// GET /api/trains — return all trains with live seat counts and row info
router.get('/', getTrains);
router.get('/stations', getStations);
router.get('/options', getTrainOptions);
router.get('/:id/quote', getFareQuote);

module.exports = router;

module.exports = router;
