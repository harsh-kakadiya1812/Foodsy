const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const {
  getMenuByRestaurant,
  getMyMenu,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
} = require('../controllers/menuController');

const router = express.Router();

router.get('/mine', authMiddleware, authorizeRoles('RESTAURANT'), getMyMenu);
router.get('/:restaurantId', getMenuByRestaurant);
router.post('/:restaurantId', authMiddleware, authorizeRoles('RESTAURANT'), createMenuItem);
router.patch('/item/:itemId', authMiddleware, authorizeRoles('RESTAURANT'), updateMenuItem);
router.delete('/item/:itemId', authMiddleware, authorizeRoles('RESTAURANT'), deleteMenuItem);

module.exports = router;
