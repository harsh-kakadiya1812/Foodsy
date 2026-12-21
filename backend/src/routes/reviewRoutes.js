const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const { createReview, getRestaurantReviews } = require('../controllers/reviewController');

const router = express.Router();

router.get('/restaurant/:restaurantId', getRestaurantReviews);
router.post('/', authMiddleware, authorizeRoles('CUSTOMER'), createReview);

module.exports = router;
