const mongoose = require('mongoose');
const Restaurant = require('../models/Restaurant');
const MenuItem = require('../models/MenuItem');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * GET /api/restaurants
 * List approved restaurants with optional search, cuisine, veg, isOpen, and sort filters.
 */
const getRestaurants = async (req, res) => {
  try {
    const { search, cuisine, veg, isOpen, sort } = req.query;
    const filter = { isApproved: true };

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

    return res.status(200).json({
      restaurants,
      count: restaurants.length,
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

module.exports = {
  getRestaurants,
  getRestaurantById,
};
