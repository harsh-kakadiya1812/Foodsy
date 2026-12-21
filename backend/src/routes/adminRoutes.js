const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const {
  getAdminStats,
  getAdminRestaurants,
  approveRestaurant,
  getAdminOrders,
} = require('../controllers/adminController');

const router = express.Router();

router.use(authMiddleware, authorizeRoles('ADMIN'));

router.get('/stats', getAdminStats);
router.get('/restaurants', getAdminRestaurants);
router.patch('/restaurants/:id/approve', approveRestaurant);
router.get('/orders', getAdminOrders);

module.exports = router;
