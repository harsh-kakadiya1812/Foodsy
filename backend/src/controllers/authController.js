const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const { isFirebaseEnabled, createFirebaseCustomToken } = require('../config/firebase');
const { parseLocationInput } = require('../utils/geo');

const SELF_REGISTER_ROLES = ['CUSTOMER', 'RESTAURANT', 'DRIVER'];
const PHONE_REGEX = /^\d{10}$/;
const PINCODE_REGEX = /^\d{6}$/;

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
    if (!PHONE_REGEX.test(normalizedPhone)) {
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

/**
 * GET /api/auth/firebase-token
 * Mint a Firebase Custom Token containing the user's Foodsy role and owned restaurantIds.
 */
const getFirebaseToken = async (req, res) => {
  try {
    if (!isFirebaseEnabled()) {
      return res.status(503).json({ message: 'Firebase real-time sync is not configured' });
    }

    let restaurantIds = [];
    if (req.user.role === 'RESTAURANT') {
      const ownedRestaurants = await Restaurant.find({ owner: req.user._id }).select('_id');
      restaurantIds = ownedRestaurants.map((r) => r._id.toString());
    }

    const token = await createFirebaseCustomToken(req.user, restaurantIds);
    return res.status(200).json({
      token,
      restaurantIds,
    });
  } catch (error) {
    console.error('getFirebaseToken error:', error);
    return res.status(500).json({ message: 'Failed to create Firebase auth token' });
  }
};

/**
 * PATCH /api/auth/profile
 * Update the authenticated user's name and/or 10-digit phone number.
 */
const updateProfile = async (req, res) => {
  try {
    const { name, phone } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (name !== undefined) {
      if (!String(name).trim()) {
        return res.status(400).json({ message: 'Name cannot be empty' });
      }
      user.name = String(name).trim();
    }

    if (phone !== undefined) {
      const normalizedPhone = String(phone).trim();
      if (!PHONE_REGEX.test(normalizedPhone)) {
        return res.status(400).json({ message: 'Phone number must be exactly 10 digits' });
      }
      user.phone = normalizedPhone;
    }

    await user.save();
    return res.status(200).json({ user: sanitizeUser(user) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update profile' });
  }
};

/**
 * POST /api/auth/addresses
 * Add a saved delivery address to the authenticated user's profile.
 */
const addAddress = async (req, res) => {
  try {
    const { label, street, city, pincode, isDefault, location } = req.body;

    if (!label?.trim() || !street?.trim() || !city?.trim() || !pincode?.trim()) {
      return res.status(400).json({
        message: 'Label, street, city, and pincode are required',
      });
    }

    const cleanPincode = String(pincode).trim();
    if (!PINCODE_REGEX.test(cleanPincode)) {
      return res.status(400).json({ message: 'Pincode must be a valid 6-digit number' });
    }

    const parsedLocation = parseLocationInput(location);
    if (parsedLocation.error) {
      return res.status(400).json({ message: parsedLocation.error });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const shouldBeDefault = Boolean(isDefault) || user.addresses.length === 0;
    if (shouldBeDefault) {
      user.addresses.forEach((addr) => {
        addr.isDefault = false;
      });
    }

    user.addresses.push({
      label: label.trim(),
      street: street.trim(),
      city: city.trim(),
      pincode: cleanPincode,
      isDefault: shouldBeDefault,
      ...(parsedLocation.location ? { location: parsedLocation.location } : {}),
    });

    await user.save();
    return res.status(201).json({ user: sanitizeUser(user) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to add address' });
  }
};

/**
 * PATCH /api/auth/addresses/:addressId
 * Update a saved address or mark it as default.
 */
const updateAddress = async (req, res) => {
  try {
    const { addressId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(addressId)) {
      return res.status(404).json({ message: 'Address not found' });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const address = user.addresses.id(addressId);
    if (!address) {
      return res.status(404).json({ message: 'Address not found' });
    }

    const { label, street, city, pincode, isDefault, location } = req.body;

    if (label !== undefined) {
      if (!String(label).trim()) {
        return res.status(400).json({ message: 'Address label cannot be empty' });
      }
      address.label = String(label).trim();
    }

    if (street !== undefined) {
      if (!String(street).trim()) {
        return res.status(400).json({ message: 'Street address cannot be empty' });
      }
      address.street = String(street).trim();
    }

    if (city !== undefined) {
      if (!String(city).trim()) {
        return res.status(400).json({ message: 'City cannot be empty' });
      }
      address.city = String(city).trim();
    }

    if (pincode !== undefined) {
      const cleanPincode = String(pincode).trim();
      if (!PINCODE_REGEX.test(cleanPincode)) {
        return res.status(400).json({ message: 'Pincode must be a valid 6-digit number' });
      }
      address.pincode = cleanPincode;
    }

    if (location !== undefined) {
      const parsedLocation = parseLocationInput(location);
      if (parsedLocation.error) {
        return res.status(400).json({ message: parsedLocation.error });
      }
      address.location = parsedLocation.location === null ? undefined : parsedLocation.location;
    }

    if (isDefault === true) {
      user.addresses.forEach((addr) => {
        addr.isDefault = addr._id.toString() === addressId;
      });
    } else if (isDefault === false) {
      address.isDefault = false;
    }

    await user.save();
    return res.status(200).json({ user: sanitizeUser(user) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update address' });
  }
};

/**
 * DELETE /api/auth/addresses/:addressId
 * Remove a saved delivery address from the authenticated user's profile.
 */
const deleteAddress = async (req, res) => {
  try {
    const { addressId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(addressId)) {
      return res.status(404).json({ message: 'Address not found' });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const address = user.addresses.id(addressId);
    if (!address) {
      return res.status(404).json({ message: 'Address not found' });
    }

    const wasDefault = Boolean(address.isDefault);
    address.deleteOne();

    if (wasDefault && user.addresses.length > 0) {
      user.addresses[0].isDefault = true;
    }

    await user.save();
    return res.status(200).json({ user: sanitizeUser(user) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to delete address' });
  }
};

module.exports = {
  register,
  login,
  getMe,
  getFirebaseToken,
  updateProfile,
  addAddress,
  updateAddress,
  deleteAddress,
};
