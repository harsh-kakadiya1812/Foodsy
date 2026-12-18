const jwt = require('jsonwebtoken');
const User = require('../models/User');

const SELF_REGISTER_ROLES = ['CUSTOMER', 'RESTAURANT', 'DRIVER'];

function signToken(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

function sanitizeUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    addresses: user.addresses || [],
    createdAt: user.createdAt,
  };
}

/**
 * POST /api/auth/register
 * Register a new Customer, Restaurant Partner, or Delivery Partner.
 */
const register = async (req, res) => {
  try {
    const { name, email, phone, password, role } = req.body;

    if (!name || !email || !phone || !password) {
      return res.status(400).json({ message: 'Name, email, phone, and password are required' });
    }

    const normalizedPhone = String(phone).trim();
    if (!/^\d{10}$/.test(normalizedPhone)) {
      return res.status(400).json({ message: 'Phone number must be exactly 10 digits' });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const assignedRole = role ? String(role).toUpperCase() : 'CUSTOMER';
    if (!SELF_REGISTER_ROLES.includes(assignedRole)) {
      return res.status(400).json({ message: 'Invalid role for self-registration' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      phone: normalizedPhone,
      password,
      role: assignedRole,
    });

    const token = signToken(user._id);
    return res.status(201).json({
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }
    return res.status(500).json({ message: 'Failed to register user' });
  }
};

/**
 * POST /api/auth/login
 * Authenticate user and return JWT + sanitized user profile.
 */
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = signToken(user._id);
    return res.status(200).json({
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to log in' });
  }
};

/**
 * GET /api/auth/me
 * Return the currently authenticated user profile.
 */
const getMe = async (req, res) => {
  try {
    return res.status(200).json({ user: sanitizeUser(req.user) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch current user' });
  }
};

module.exports = {
  register,
  login,
  getMe,
};
