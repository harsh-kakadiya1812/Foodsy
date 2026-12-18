const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const {
  createOrder,
  createUpiIntent,
  confirmUpiIntent,
  getOrders,
  getOrderById,
  updateOrderPayment,
  updateOrderStatus,
} = require('../controllers/orderController');

const router = express.Router();

router.use(authMiddleware);

router.post('/', authorizeRoles('CUSTOMER'), createOrder);
router.post('/upi-intent', authorizeRoles('CUSTOMER'), createUpiIntent);
router.post('/upi-intent/:id/confirm', authorizeRoles('CUSTOMER'), confirmUpiIntent);
router.get('/', getOrders);
router.get('/:id', getOrderById);
router.patch('/:id/payment', authorizeRoles('CUSTOMER'), updateOrderPayment);
router.patch('/:id/status', updateOrderStatus);

module.exports = router;
