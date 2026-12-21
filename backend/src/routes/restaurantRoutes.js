const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const {
  getRestaurants,
  getMyRestaurants,
  getRestaurantById,
  createRestaurant,
  updateRestaurant,
} = require('../controllers/restaurantController');

const router = express.Router();

router.get('/', getRestaurants);
router.get('/mine', authMiddleware, authorizeRoles('RESTAURANT'), getMyRestaurants);
router.post('/', authMiddleware, authorizeRoles('RESTAURANT'), createRestaurant);
router.get('/:id', getRestaurantById);
router.patch('/:id', authMiddleware, authorizeRoles('RESTAURANT'), updateRestaurant);

module.exports = router;
