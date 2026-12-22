const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { reverseGeocode } = require('../controllers/geoController');

const router = express.Router();

router.get('/reverse', authMiddleware, reverseGeocode);

module.exports = router;
