const mongoose = require('mongoose');
const Restaurant = require('../models/Restaurant');
const MenuItem = require('../models/MenuItem');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * GET /api/menu/:restaurantId
 * Fetch menu items for an approved restaurant with optional category, isVeg, and available filters.
 */
const getMenuByRestaurant = async (req, res) => {
  try {
    const { restaurantId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(restaurantId)) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    const restaurant = await Restaurant.findOne({ _id: restaurantId, isApproved: true });
    if (!restaurant) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    const { category, isVeg, available } = req.query;
    const filter = { restaurant: restaurantId };

    if (category && String(category).trim() && String(category).trim().toLowerCase() !== 'all') {
      filter.category = new RegExp(`^${escapeRegex(String(category).trim())}$`, 'i');
    }

    if (isVeg === 'true') {
      filter.isVeg = true;
    } else if (isVeg === 'false') {
      filter.isVeg = false;
    }

    if (available === 'true') {
      filter.isAvailable = true;
    }

    const menuItems = await MenuItem.find(filter).sort({ category: 1, name: 1 });

    return res.status(200).json({
      menuItems,
      count: menuItems.length,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch menu items' });
  }
};

module.exports = {
  getMenuByRestaurant,
};
