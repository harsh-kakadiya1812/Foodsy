const mongoose = require('mongoose');
const Restaurant = require('../models/Restaurant');
const MenuItem = require('../models/MenuItem');
const { isValidCoords, parseLocationInput, haversineDistanceKm } = require('../utils/geo');

const UPI_ID_REGEX = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeCuisines(cuisines) {
  if (Array.isArray(cuisines)) {
    return cuisines.map((c) => String(c).trim()).filter(Boolean);
  }
  if (typeof cuisines === 'string') {
    return cuisines
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
  }
  return [];
}

function parsePrepTime(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 1) {
    return null;
  }
  return Math.round(num);
}

/**
 * GET /api/restaurants
 * List approved restaurants with optional search, cuisine, veg, isOpen, and sort filters.
 */
const getRestaurants = async (req, res) => {
  try {
    const { search, cuisine, veg, isOpen, sort, lat, lng, maxDistanceKm } = req.query;
    const filter = { isApproved: true };

    const hasLat = lat !== undefined && String(lat).trim() !== '';
    const hasLng = lng !== undefined && String(lng).trim() !== '';
    const hasMaxDistance =
      maxDistanceKm !== undefined && String(maxDistanceKm).trim() !== '';
    let referencePoint = null;
    let parsedMaxDistanceKm = null;

    if (hasLat !== hasLng) {
      return res.status(400).json({
        message: 'Both lat and lng query parameters are required together',
      });
    }

    if (hasMaxDistance && !(hasLat && hasLng)) {
      return res.status(400).json({
        message: 'lat and lng query parameters are required when filtering by maxDistanceKm',
      });
    }

    if (hasMaxDistance) {
      parsedMaxDistanceKm = Number(maxDistanceKm);
      if (!Number.isFinite(parsedMaxDistanceKm) || parsedMaxDistanceKm <= 0) {
        return res.status(400).json({
          message: 'maxDistanceKm must be a positive number',
        });
      }
    }

    if (hasLat && hasLng) {
      const parsedLat = Number(lat);
      const parsedLng = Number(lng);
      if (!isValidCoords(parsedLng, parsedLat)) {
        return res.status(400).json({
          message: 'Query coordinates are out of range (lng: -180..180, lat: -90..90)',
        });
      }
      referencePoint = [parsedLng, parsedLat];
    }

    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      filter.$or = [{ name: regex }, { cuisines: regex }];
    }

    if (cuisine && String(cuisine).trim() && String(cuisine).trim().toLowerCase() !== 'all') {
      filter.cuisines = new RegExp(`^${escapeRegex(String(cuisine).trim())}$`, 'i');
    }

    if (isOpen === 'true') {
      filter.isOpen = true;
    } else if (isOpen === 'false') {
      filter.isOpen = false;
    }

    if (veg === 'true') {
      const vegRestaurantIds = await MenuItem.distinct('restaurant', { isVeg: true });
      filter._id = { $in: vegRestaurantIds };
    }

    let sortOption = { avgRating: -1, totalReviews: -1, createdAt: -1 };
    if (sort === 'prepTime') {
      sortOption = { prepTimeMins: 1, avgRating: -1 };
    } else if (sort === 'newest') {
      sortOption = { createdAt: -1 };
    }

    const restaurants = await Restaurant.find(filter).sort(sortOption);

    let result = restaurants;
    let meta = {
      totalBeforeRange: restaurants.length,
      filteredOutByRange: 0,
      maxDistanceKm: parsedMaxDistanceKm,
    };

    if (referencePoint) {
      result = restaurants.map((restaurant) => {
        const obj = restaurant.toObject();
        obj.distanceKm = haversineDistanceKm(referencePoint, obj.location);
        return obj;
      });

      const totalBeforeRange = result.length;
      if (parsedMaxDistanceKm !== null) {
        result = result.filter(
          (r) => r.distanceKm !== null && r.distanceKm <= parsedMaxDistanceKm
        );
      }

      meta = {
        totalBeforeRange,
        filteredOutByRange: totalBeforeRange - result.length,
        maxDistanceKm: parsedMaxDistanceKm,
      };

      if (sort === 'nearest') {
        result.sort((a, b) => {
          const distA = a.distanceKm ?? Number.POSITIVE_INFINITY;
          const distB = b.distanceKm ?? Number.POSITIVE_INFINITY;
          if (distA !== distB) return distA - distB;
          return (b.avgRating || 0) - (a.avgRating || 0);
        });
      }
    }

    return res.status(200).json({
      restaurants: result,
      count: result.length,
      meta,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch restaurants' });
  }
};

/**
 * GET /api/restaurants/:id
 * Fetch a single approved restaurant along with its menu items.
 */
const getRestaurantById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    const restaurant = await Restaurant.findOne({ _id: id, isApproved: true });
    if (!restaurant) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    const menuItems = await MenuItem.find({ restaurant: restaurant._id }).sort({
      category: 1,
      name: 1,
    });

    return res.status(200).json({
      restaurant,
      menuItems,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch restaurant details' });
  }
};

/**
 * GET /api/restaurants/mine
 * List all restaurants owned by the authenticated RESTAURANT partner.
 */
const getMyRestaurants = async (req, res) => {
  try {
    const restaurants = await Restaurant.find({ owner: req.user._id })
      .select('+upiId')
      .sort({ createdAt: 1 });
    return res.status(200).json({
      restaurants,
      count: restaurants.length,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch your restaurants' });
  }
};

/**
 * POST /api/restaurants
 * Create a new restaurant profile for the authenticated RESTAURANT partner.
 */
const createRestaurant = async (req, res) => {
  try {
    const {
      name,
      description,
      cuisines,
      address,
      location,
      upiId,
      image,
      prepTimeMins,
      isOpen,
    } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: 'Restaurant name is required' });
    }
    if (!address || !String(address).trim()) {
      return res.status(400).json({ message: 'Restaurant address is required' });
    }

    const cleanUpiId = upiId !== undefined ? String(upiId).trim().toLowerCase() : '';
    if (!cleanUpiId || !UPI_ID_REGEX.test(cleanUpiId)) {
      return res.status(400).json({
        message: 'A valid restaurant UPI ID is required (e.g. restaurant@okhdfcbank)',
      });
    }

    let parsedPrepTime = 30;
    if (prepTimeMins !== undefined && prepTimeMins !== '') {
      parsedPrepTime = parsePrepTime(prepTimeMins);
      if (parsedPrepTime === null) {
        return res.status(400).json({ message: 'Preparation time must be at least 1 minute' });
      }
    }

    const parsedLocation = parseLocationInput(location);
    if (parsedLocation.error) {
      return res.status(400).json({ message: parsedLocation.error });
    }

    const restaurant = await Restaurant.create({
      owner: req.user._id,
      name: String(name).trim(),
      description: description ? String(description).trim() : '',
      cuisines: normalizeCuisines(cuisines),
      address: String(address).trim(),
      ...(parsedLocation.location ? { location: parsedLocation.location } : {}),
      upiId: cleanUpiId,
      image: image ? String(image).trim() : '',
      prepTimeMins: parsedPrepTime,
      isOpen: typeof isOpen === 'boolean' ? isOpen : true,
      isApproved: false,
    });

    return res.status(201).json({ restaurant });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to create restaurant' });
  }
};

/**
 * PATCH /api/restaurants/:id
 * Update restaurant settings/details for the owning RESTAURANT partner.
 */
const updateRestaurant = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    const restaurant = await Restaurant.findById(id).select('+upiId');
    if (!restaurant) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    if (restaurant.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Forbidden: you do not own this restaurant' });
    }

    const {
      name,
      description,
      cuisines,
      address,
      location,
      upiId,
      image,
      prepTimeMins,
      isOpen,
    } = req.body;

    if (name !== undefined) {
      if (!String(name).trim()) {
        return res.status(400).json({ message: 'Restaurant name cannot be empty' });
      }
      restaurant.name = String(name).trim();
    }

    if (address !== undefined) {
      if (!String(address).trim()) {
        return res.status(400).json({ message: 'Restaurant address cannot be empty' });
      }
      restaurant.address = String(address).trim();
    }

    if (location !== undefined) {
      const parsedLocation = parseLocationInput(location);
      if (parsedLocation.error) {
        return res.status(400).json({ message: parsedLocation.error });
      }
      restaurant.location = parsedLocation.location === null ? undefined : parsedLocation.location;
    }

    if (upiId !== undefined) {
      const cleanUpiId = String(upiId).trim().toLowerCase();
      if (!cleanUpiId || !UPI_ID_REGEX.test(cleanUpiId)) {
        return res.status(400).json({
          message: 'Please enter a valid UPI ID (e.g. restaurant@okhdfcbank)',
        });
      }
      restaurant.upiId = cleanUpiId;
    }

    if (description !== undefined) {
      restaurant.description = String(description).trim();
    }

    if (cuisines !== undefined) {
      restaurant.cuisines = normalizeCuisines(cuisines);
    }

    if (image !== undefined) {
      restaurant.image = String(image).trim();
    }

    if (prepTimeMins !== undefined) {
      const parsedPrepTime = parsePrepTime(prepTimeMins);
      if (parsedPrepTime === null) {
        return res.status(400).json({ message: 'Preparation time must be at least 1 minute' });
      }
      restaurant.prepTimeMins = parsedPrepTime;
    }

    if (isOpen !== undefined) {
      if (typeof isOpen !== 'boolean') {
        return res.status(400).json({ message: 'isOpen must be a boolean' });
      }
      restaurant.isOpen = isOpen;
    }

    await restaurant.save();
    return res.status(200).json({ restaurant });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update restaurant' });
  }
};

module.exports = {
  getRestaurants,
  getMyRestaurants,
  getRestaurantById,
  createRestaurant,
  updateRestaurant,
};
