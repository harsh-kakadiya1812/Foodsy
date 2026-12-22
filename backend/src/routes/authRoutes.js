const express = require('express');
const {
  register,
  login,
  getMe,
  getFirebaseToken,
  updateProfile,
  addAddress,
  updateAddress,
  deleteAddress,
} = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', authMiddleware, getMe);
router.get('/firebase-token', authMiddleware, getFirebaseToken);
router.patch('/profile', authMiddleware, updateProfile);
router.post('/addresses', authMiddleware, addAddress);
router.patch('/addresses/:addressId', authMiddleware, updateAddress);
router.delete('/addresses/:addressId', authMiddleware, deleteAddress);

module.exports = router;
