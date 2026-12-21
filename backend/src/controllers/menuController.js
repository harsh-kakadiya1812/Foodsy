const mongoose = require('mongoose');
const Restaurant = require('../models/Restaurant');
const MenuItem = require('../models/MenuItem');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parsePrice(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    return null;
  }
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

async function verifyMenuItemOwnership(itemId, userId) {
  if (!mongoose.Types.ObjectId.isValid(itemId)) {
    return { errorStatus: 404, errorMessage: 'Menu item not found' };
  }

  const menuItem = await MenuItem.findById(itemId);
  if (!menuItem) {
    return { errorStatus: 404, errorMessage: 'Menu item not found' };
  }

  const restaurant = await Restaurant.findById(menuItem.restaurant).select('owner');
  if (!restaurant) {
    return { errorStatus: 404, errorMessage: 'Restaurant not found' };
  }

  if (restaurant.owner.toString() !== userId.toString()) {
    return { errorStatus: 403, errorMessage: 'Forbidden: you do not own this restaurant' };
  }

  return { menuItem };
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

/**
 * GET /api/menu/mine
 * Fetch menu items for the authenticated RESTAURANT owner (optionally filtered by restaurantId).
 */
const getMyMenu = async (req, res) => {
  try {
    const { restaurantId } = req.query;

    if (restaurantId) {
      if (!mongoose.Types.ObjectId.isValid(restaurantId)) {
        return res.status(404).json({ message: 'Restaurant not found' });
      }
      const restaurant = await Restaurant.findById(restaurantId).select('owner');
      if (!restaurant) {
        return res.status(404).json({ message: 'Restaurant not found' });
      }
      if (restaurant.owner.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Forbidden: you do not own this restaurant' });
      }

      const menuItems = await MenuItem.find({ restaurant: restaurant._id }).sort({
        category: 1,
        name: 1,
      });
      return res.status(200).json({ menuItems, count: menuItems.length });
    }

    const ownedRestaurants = await Restaurant.find({ owner: req.user._id }).select('_id');
    const restaurantIds = ownedRestaurants.map((r) => r._id);
    const menuItems = await MenuItem.find({ restaurant: { $in: restaurantIds } }).sort({
      category: 1,
      name: 1,
    });

    return res.status(200).json({
      menuItems,
      count: menuItems.length,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch your menu items' });
  }
};

/**
 * POST /api/menu/:restaurantId
 * Create a new menu item for a restaurant owned by the authenticated RESTAURANT partner.
 */
const createMenuItem = async (req, res) => {
  try {
    const { restaurantId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(restaurantId)) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    const restaurant = await Restaurant.findById(restaurantId).select('owner');
    if (!restaurant) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }
    if (restaurant.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Forbidden: you do not own this restaurant' });
    }

    const { name, description, category, price, isVeg, isAvailable, image } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: 'Menu item name is required' });
    }

    const parsedPrice = parsePrice(price);
    if (price === undefined || price === '' || parsedPrice === null) {
      return res.status(400).json({ message: 'Valid non-negative price is required' });
    }

    if (isVeg !== undefined && typeof isVeg !== 'boolean') {
      return res.status(400).json({ message: 'isVeg must be a boolean' });
    }

    if (isAvailable !== undefined && typeof isAvailable !== 'boolean') {
      return res.status(400).json({ message: 'isAvailable must be a boolean' });
    }

    const menuItem = await MenuItem.create({
      restaurant: restaurant._id,
      name: String(name).trim(),
      description: description ? String(description).trim() : '',
      category: category && String(category).trim() ? String(category).trim() : 'Main Course',
      price: parsedPrice,
      isVeg: typeof isVeg === 'boolean' ? isVeg : true,
      isAvailable: typeof isAvailable === 'boolean' ? isAvailable : true,
      image: image ? String(image).trim() : '',
    });

    return res.status(201).json({ menuItem });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to create menu item' });
  }
};

/**
 * PATCH /api/menu/item/:itemId
 * Update a menu item or toggle its availability for the owning RESTAURANT partner.
 */
const updateMenuItem = async (req, res) => {
  try {
    const check = await verifyMenuItemOwnership(req.params.itemId, req.user._id);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({ message: check.errorMessage });
    }

    const { menuItem } = check;
    const { name, description, category, price, isVeg, isAvailable, image } = req.body;

    if (name !== undefined) {
      if (!String(name).trim()) {
        return res.status(400).json({ message: 'Menu item name cannot be empty' });
      }
      menuItem.name = String(name).trim();
    }

    if (description !== undefined) {
      menuItem.description = String(description).trim();
    }

    if (category !== undefined) {
      if (!String(category).trim()) {
        return res.status(400).json({ message: 'Category cannot be empty' });
      }
      menuItem.category = String(category).trim();
    }

    if (price !== undefined) {
      const parsedPrice = parsePrice(price);
      if (price === '' || parsedPrice === null) {
        return res.status(400).json({ message: 'Price must be a valid non-negative number' });
      }
      menuItem.price = parsedPrice;
    }

    if (isVeg !== undefined) {
      if (typeof isVeg !== 'boolean') {
        return res.status(400).json({ message: 'isVeg must be a boolean' });
      }
      menuItem.isVeg = isVeg;
    }

    if (isAvailable !== undefined) {
      if (typeof isAvailable !== 'boolean') {
        return res.status(400).json({ message: 'isAvailable must be a boolean' });
      }
      menuItem.isAvailable = isAvailable;
    }

    if (image !== undefined) {
      menuItem.image = String(image).trim();
    }

    await menuItem.save();
    return res.status(200).json({ menuItem });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update menu item' });
  }
};

/**
 * DELETE /api/menu/item/:itemId
 * Delete a menu item for the owning RESTAURANT partner.
 */
const deleteMenuItem = async (req, res) => {
  try {
    const check = await verifyMenuItemOwnership(req.params.itemId, req.user._id);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({ message: check.errorMessage });
    }

    await check.menuItem.deleteOne();
    return res.status(200).json({
      message: 'Menu item deleted',
      deletedId: check.menuItem._id,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to delete menu item' });
  }
};

module.exports = {
  getMenuByRestaurant,
  getMyMenu,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
};
