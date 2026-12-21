const mongoose = require('mongoose');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const Order = require('../models/Order');

const ORDER_STATUSES = [
  'PENDING_PAYMENT',
  'PLACED',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'PICKED_UP',
  'DELIVERED',
  'CANCELLED',
];

const ACTIVE_ORDER_STATUSES = ['PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'PICKED_UP'];

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * GET /api/admin/stats
 * Return platform-wide summary metrics for the admin dashboard.
 */
const getAdminStats = async (req, res) => {
  try {
    const [
      userCountsByRole,
      totalRestaurants,
      approvedRestaurants,
      pendingRestaurants,
      orderStatsAgg,
    ] = await Promise.all([
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      Restaurant.countDocuments(),
      Restaurant.countDocuments({ isApproved: true }),
      Restaurant.countDocuments({ isApproved: false }),
      Order.aggregate([
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            active: {
              $sum: { $cond: [{ $in: ['$status', ACTIVE_ORDER_STATUSES] }, 1, 0] },
            },
            delivered: {
              $sum: { $cond: [{ $eq: ['$status', 'DELIVERED'] }, 1, 0] },
            },
            cancelled: {
              $sum: { $cond: [{ $eq: ['$status', 'CANCELLED'] }, 1, 0] },
            },
            pendingPayment: {
              $sum: { $cond: [{ $eq: ['$status', 'PENDING_PAYMENT'] }, 1, 0] },
            },
            revenue: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$paymentStatus', 'PAID'] },
                      { $ne: ['$status', 'CANCELLED'] },
                    ],
                  },
                  '$total',
                  0,
                ],
              },
            },
          },
        },
      ]),
    ]);

    const users = {
      total: 0,
      CUSTOMER: 0,
      RESTAURANT: 0,
      DRIVER: 0,
      ADMIN: 0,
    };
    for (const entry of userCountsByRole) {
      if (Object.prototype.hasOwnProperty.call(users, entry._id)) {
        users[entry._id] = entry.count;
      }
      users.total += entry.count;
    }

    const orderStats = orderStatsAgg[0] || {
      total: 0,
      active: 0,
      delivered: 0,
      cancelled: 0,
      pendingPayment: 0,
      revenue: 0,
    };

    return res.status(200).json({
      stats: {
        users,
        restaurants: {
          total: totalRestaurants,
          approved: approvedRestaurants,
          pending: pendingRestaurants,
        },
        orders: {
          total: orderStats.total,
          active: orderStats.active,
          delivered: orderStats.delivered,
          cancelled: orderStats.cancelled,
          pendingPayment: orderStats.pendingPayment,
        },
        revenue: Math.round(orderStats.revenue * 100) / 100,
      },
    });
  } catch (error) {
    console.error('getAdminStats error:', error);
    return res.status(500).json({ message: 'Failed to fetch platform stats' });
  }
};

/**
 * GET /api/admin/restaurants
 * List all restaurants (approved and unapproved) with optional status and search filters.
 */
const getAdminRestaurants = async (req, res) => {
  try {
    const { status, search } = req.query;
    const filter = {};

    if (status === 'approved') {
      filter.isApproved = true;
    } else if (status === 'pending') {
      filter.isApproved = false;
    } else if (status && status !== 'all') {
      return res.status(400).json({
        message: "Invalid status filter. Use 'all', 'approved', or 'pending'",
      });
    }

    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      filter.$or = [{ name: regex }, { cuisines: regex }, { address: regex }];
    }

    const restaurants = await Restaurant.find(filter)
      .select('+upiId')
      .populate('owner', 'name email phone')
      .sort({ isApproved: 1, createdAt: -1 });

    return res.status(200).json({
      restaurants,
      count: restaurants.length,
    });
  } catch (error) {
    console.error('getAdminRestaurants error:', error);
    return res.status(500).json({ message: 'Failed to fetch restaurants' });
  }
};

/**
 * PATCH /api/admin/restaurants/:id/approve
 * Approve or suspend a restaurant by setting isApproved.
 */
const approveRestaurant = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    const { isApproved } = req.body;
    if (typeof isApproved !== 'boolean') {
      return res.status(400).json({ message: 'isApproved must be a boolean' });
    }

    const restaurant = await Restaurant.findById(id).select('+upiId');
    if (!restaurant) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    restaurant.isApproved = isApproved;
    await restaurant.save();
    await restaurant.populate('owner', 'name email phone');

    return res.status(200).json({ restaurant });
  } catch (error) {
    console.error('approveRestaurant error:', error);
    return res.status(500).json({ message: 'Failed to update restaurant approval status' });
  }
};

/**
 * GET /api/admin/orders
 * List all platform orders with optional status filter.
 */
const getAdminOrders = async (req, res) => {
  try {
    const { status } = req.query;
    const filter = {};

    if (status && String(status).trim() && String(status).trim().toLowerCase() !== 'all') {
      const normalizedStatus = String(status).trim().toUpperCase();
      if (!ORDER_STATUSES.includes(normalizedStatus)) {
        return res.status(400).json({ message: `Invalid order status filter: ${status}` });
      }
      filter.status = normalizedStatus;
    }

    const orders = await Order.find(filter)
      .populate('restaurant', 'name address image prepTimeMins isApproved')
      .populate('customer', 'name email phone')
      .populate('driver', 'name phone')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      orders,
      count: orders.length,
    });
  } catch (error) {
    console.error('getAdminOrders error:', error);
    return res.status(500).json({ message: 'Failed to fetch platform orders' });
  }
};

module.exports = {
  getAdminStats,
  getAdminRestaurants,
  approveRestaurant,
  getAdminOrders,
};
