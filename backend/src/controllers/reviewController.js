const mongoose = require('mongoose');
const Review = require('../models/Review');
const Order = require('../models/Order');
const Restaurant = require('../models/Restaurant');

async function recalculateRestaurantRating(restaurantId) {
  const objectId =
    restaurantId instanceof mongoose.Types.ObjectId
      ? restaurantId
      : new mongoose.Types.ObjectId(restaurantId);

  const [stats] = await Review.aggregate([
    { $match: { restaurant: objectId } },
    {
      $group: {
        _id: null,
        avgRating: { $avg: '$rating' },
        totalReviews: { $sum: 1 },
      },
    },
  ]);

  const avgRating = stats ? Math.round(stats.avgRating * 10) / 10 : 0;
  const totalReviews = stats ? stats.totalReviews : 0;

  return Restaurant.findByIdAndUpdate(
    objectId,
    { avgRating, totalReviews },
    { new: true }
  ).select('avgRating totalReviews');
}

/**
 * POST /api/reviews
 * Submit a rating (1-5) and optional comment for a delivered order (CUSTOMER only).
 */
const createReview = async (req, res) => {
  try {
    const { orderId, rating, comment } = req.body;

    if (!orderId || !mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({ message: 'Valid orderId is required' });
    }

    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ message: 'Rating must be an integer between 1 and 5' });
    }

    if (comment !== undefined && typeof comment !== 'string') {
      return res.status(400).json({ message: 'Comment must be a string' });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (order.customer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Forbidden: you can only review your own order' });
    }

    if (order.status !== 'DELIVERED') {
      return res.status(409).json({ message: 'Only delivered orders can be reviewed' });
    }

    const existingReview = await Review.findOne({ order: order._id }).select('_id');
    if (existingReview) {
      return res.status(409).json({ message: 'You have already reviewed this order' });
    }

    const review = await Review.create({
      order: order._id,
      customer: req.user._id,
      restaurant: order.restaurant,
      rating: numericRating,
      comment: comment ? comment.trim() : '',
    });

    const updatedRestaurant = await recalculateRestaurantRating(order.restaurant);
    await review.populate('customer', 'name');

    return res.status(201).json({
      review,
      restaurant: updatedRestaurant
        ? {
            _id: updatedRestaurant._id,
            avgRating: updatedRestaurant.avgRating,
            totalReviews: updatedRestaurant.totalReviews,
          }
        : null,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'You have already reviewed this order' });
    }
    console.error('createReview error:', error);
    return res.status(500).json({ message: 'Failed to submit review' });
  }
};

/**
 * GET /api/reviews/restaurant/:restaurantId
 * Fetch public reviews for an approved restaurant, sorted newest first.
 */
const getRestaurantReviews = async (req, res) => {
  try {
    const { restaurantId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(restaurantId)) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    const restaurant = await Restaurant.findOne({
      _id: restaurantId,
      isApproved: true,
    }).select('avgRating totalReviews');

    if (!restaurant) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    const reviews = await Review.find({ restaurant: restaurant._id })
      .populate('customer', 'name')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      reviews,
      count: reviews.length,
      avgRating: restaurant.avgRating,
      totalReviews: restaurant.totalReviews,
    });
  } catch (error) {
    console.error('getRestaurantReviews error:', error);
    return res.status(500).json({ message: 'Failed to fetch restaurant reviews' });
  }
};

module.exports = {
  createReview,
  getRestaurantReviews,
  recalculateRestaurantRating,
};
