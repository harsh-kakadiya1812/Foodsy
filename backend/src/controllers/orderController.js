const mongoose = require('mongoose');
const Order = require('../models/Order');
const PaymentIntent = require('../models/PaymentIntent');
const Restaurant = require('../models/Restaurant');
const MenuItem = require('../models/MenuItem');
const Review = require('../models/Review');
const {
  COD_CANCEL_WINDOW_MINS,
  calculateOrderTotals,
  canTransition,
  isWithinCodCancelWindow,
} = require('../utils/orderState');
const { syncOrderToFirestore, clearDriverLocation } = require('../config/firebase');
const { parseLocationInput } = require('../utils/geo');

const UTR_REGEX = /^\d{12}$/;
const PINCODE_REGEX = /^\d{6}$/;

function generatePaymentRef(orderId) {
  return `FSY${orderId.toString().slice(-8).toUpperCase()}`;
}

function buildUpiUri(record, restaurant) {
  const merchantUpiId = restaurant?.upiId?.trim();
  if (!merchantUpiId) {
    return '';
  }
  const payeeName = (restaurant?.name || 'Restaurant').trim();
  const ref = record.paymentRef || generatePaymentRef(record._id);
  return `upi://pay?pa=${encodeURIComponent(merchantUpiId)}&pn=${encodeURIComponent(payeeName)}&am=${record.total}&cu=INR&tr=${encodeURIComponent(ref)}&tn=${encodeURIComponent(`${payeeName} ${ref}`)}`;
}

async function validateCheckoutInput({ restaurantId, items, deliveryAddress }) {
  if (!restaurantId || !mongoose.Types.ObjectId.isValid(restaurantId)) {
    return { errorStatus: 400, errorMessage: 'Valid restaurantId is required' };
  }

  if (!Array.isArray(items) || items.length === 0) {
    return { errorStatus: 400, errorMessage: 'Order must contain at least one item' };
  }

  const { label, street, city, pincode, location } = deliveryAddress || {};
  if (!label?.trim() || !street?.trim() || !city?.trim() || !pincode?.trim()) {
    return {
      errorStatus: 400,
      errorMessage: 'Complete deliveryAddress (label, street, city, pincode) is required',
    };
  }

  if (!PINCODE_REGEX.test(String(pincode).trim())) {
    return { errorStatus: 400, errorMessage: 'Pincode must be a valid 6-digit number' };
  }

  const parsedLocation = parseLocationInput(location);
  if (parsedLocation.error) {
    return { errorStatus: 400, errorMessage: parsedLocation.error };
  }

  const restaurant = await Restaurant.findById(restaurantId).select('+upiId');
  if (!restaurant) {
    return { errorStatus: 404, errorMessage: 'Restaurant not found' };
  }
  if (!restaurant.isApproved) {
    return { errorStatus: 400, errorMessage: 'Restaurant is not approved for orders' };
  }
  if (!restaurant.isOpen) {
    return { errorStatus: 400, errorMessage: 'Restaurant is currently closed' };
  }

  const quantityByItemId = new Map();
  for (const entry of items) {
    const id = entry?.menuItemId;
    const qty = Number(entry?.quantity);
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return { errorStatus: 400, errorMessage: 'Each item must have a valid menuItemId' };
    }
    if (!Number.isInteger(qty) || qty < 1) {
      return { errorStatus: 400, errorMessage: 'Each item quantity must be an integer >= 1' };
    }
    quantityByItemId.set(id.toString(), (quantityByItemId.get(id.toString()) || 0) + qty);
  }

  const menuItemIds = Array.from(quantityByItemId.keys());
  const dbItems = await MenuItem.find({
    _id: { $in: menuItemIds },
    restaurant: restaurant._id,
  });

  if (dbItems.length !== menuItemIds.length) {
    return {
      errorStatus: 400,
      errorMessage: 'One or more menu items do not exist or do not belong to this restaurant',
    };
  }

  const orderItems = [];
  for (const dbItem of dbItems) {
    if (!dbItem.isAvailable) {
      return {
        errorStatus: 400,
        errorMessage: `Item "${dbItem.name}" is currently unavailable`,
      };
    }
    orderItems.push({
      menuItem: dbItem._id,
      name: dbItem.name,
      price: dbItem.price,
      quantity: quantityByItemId.get(dbItem._id.toString()),
    });
  }

  const totals = calculateOrderTotals(orderItems);

  return {
    restaurant,
    orderItems,
    cleanAddress: {
      label: label.trim(),
      street: street.trim(),
      city: city.trim(),
      pincode: String(pincode).trim(),
      ...(parsedLocation.location ? { location: parsedLocation.location } : {}),
    },
    totals,
  };
}

/**
 * POST /api/orders
 * Customer places a COD order. UPI orders must use /api/orders/upi-intent and confirm payment first.
 */
const createOrder = async (req, res) => {
  try {
    const { restaurantId, items, deliveryAddress, paymentMethod } = req.body;

    if (paymentMethod !== 'COD') {
      return res.status(400).json({
        message: 'UPI orders cannot be placed before payment. Please complete UPI payment first.',
      });
    }

    const validated = await validateCheckoutInput({ restaurantId, items, deliveryAddress });
    if (validated.errorStatus) {
      return res.status(validated.errorStatus).json({ message: validated.errorMessage });
    }

    const { restaurant, orderItems, cleanAddress, totals } = validated;

    const order = await Order.create({
      customer: req.user._id,
      restaurant: restaurant._id,
      items: orderItems,
      deliveryAddress: cleanAddress,
      ...totals,
      paymentMethod: 'COD',
      paymentStatus: 'PENDING',
      paymentRef: '',
      status: 'PLACED',
    });

    const populatedOrder = await Order.findById(order._id)
      .populate('restaurant', 'name address image prepTimeMins location')
      .populate('customer', 'name phone');

    await syncOrderToFirestore(populatedOrder);
    return res.status(201).json({ order: populatedOrder });
  } catch (error) {
    console.error('createOrder error:', error);
    return res.status(500).json({ message: 'Server error while creating order' });
  }
};

/**
 * POST /api/orders/upi-intent
 * Create a temporary UPI payment intent without creating an Order yet.
 */
const createUpiIntent = async (req, res) => {
  try {
    const { restaurantId, items, deliveryAddress } = req.body;

    const validated = await validateCheckoutInput({ restaurantId, items, deliveryAddress });
    if (validated.errorStatus) {
      return res.status(validated.errorStatus).json({ message: validated.errorMessage });
    }

    const { restaurant, orderItems, cleanAddress, totals } = validated;

    if (!restaurant.upiId || !restaurant.upiId.trim()) {
      return res.status(400).json({
        message:
          'This restaurant has not configured a UPI ID for online payments yet. Please choose Cash on Delivery.',
      });
    }

    const intentId = new mongoose.Types.ObjectId();

    const intent = await PaymentIntent.create({
      _id: intentId,
      customer: req.user._id,
      restaurant: restaurant._id,
      items: orderItems,
      deliveryAddress: cleanAddress,
      ...totals,
      paymentRef: generatePaymentRef(intentId),
      status: 'PENDING',
    });

    return res.status(201).json({
      intent,
      upiUri: buildUpiUri(intent, restaurant),
      payee: {
        name: restaurant.name,
        upiId: restaurant.upiId,
      },
    });
  } catch (error) {
    console.error('createUpiIntent error:', error);
    return res.status(500).json({ message: 'Server error while initiating UPI payment' });
  }
};

/**
 * POST /api/orders/upi-intent/:id/confirm
 * Verify UTR against a UPI payment intent and create the Order as PLACED & PAID.
 */
const confirmUpiIntent = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid payment intent id' });
    }

    const intent = await PaymentIntent.findById(id);
    if (!intent) {
      return res.status(404).json({ message: 'Payment session not found or expired' });
    }

    if (intent.customer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Forbidden: you can only confirm your own payment' });
    }

    if (intent.status === 'COMPLETED' && intent.order) {
      return res.status(409).json({ message: 'Payment has already been confirmed for this session' });
    }

    if (intent.status !== 'PENDING' || intent.expiresAt <= new Date()) {
      return res.status(400).json({ message: 'Payment session has expired. Please try checkout again.' });
    }

    const { upiTransactionRef, paymentRef } = req.body;
    const trimmedRef = typeof upiTransactionRef === 'string' ? upiTransactionRef.trim() : '';

    if (!UTR_REGEX.test(trimmedRef)) {
      return res.status(400).json({
        message: 'Please enter a valid 12-digit numeric UPI Transaction Reference (UTR)',
      });
    }

    if (paymentRef !== undefined && String(paymentRef).trim() !== intent.paymentRef) {
      return res.status(400).json({ message: 'Payment reference ID does not match this session' });
    }

    const duplicateOrder = await Order.findOne({ upiTransactionRef: trimmedRef }).select('_id');
    if (duplicateOrder) {
      return res.status(409).json({
        message: 'This UPI Transaction Reference (UTR) has already been used for another order',
      });
    }

    const restaurant = await Restaurant.findById(intent.restaurant);
    if (!restaurant || !restaurant.isApproved || !restaurant.isOpen) {
      return res.status(400).json({ message: 'Restaurant is no longer accepting orders' });
    }

    const order = await Order.create({
      customer: intent.customer,
      restaurant: intent.restaurant,
      items: intent.items,
      deliveryAddress: intent.deliveryAddress,
      subtotal: intent.subtotal,
      deliveryFee: intent.deliveryFee,
      tax: intent.tax,
      total: intent.total,
      paymentMethod: 'UPI_QR',
      paymentStatus: 'PAID',
      paymentRef: intent.paymentRef,
      upiTransactionRef: trimmedRef,
      status: 'PLACED',
    });

    intent.status = 'COMPLETED';
    intent.order = order._id;
    await intent.save();

    const populatedOrder = await Order.findById(order._id)
      .populate('restaurant', 'name address image prepTimeMins location')
      .populate('customer', 'name phone');

    await syncOrderToFirestore(populatedOrder);
    return res.status(201).json({ order: populatedOrder });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'This UPI Transaction Reference (UTR) has already been used for another order',
      });
    }
    console.error('confirmUpiIntent error:', error);
    return res.status(500).json({ message: 'Server error while confirming UPI payment' });
  }
};

/**
 * GET /api/orders
 * List orders filtered by the authenticated user's role.
 */
const getOrders = async (req, res) => {
  try {
    let filter = {};

    if (req.user.role === 'CUSTOMER') {
      filter = { customer: req.user._id };
    } else if (req.user.role === 'RESTAURANT') {
      const ownedRestaurants = await Restaurant.find({ owner: req.user._id }).select('_id');
      const restaurantIds = ownedRestaurants.map((r) => r._id);
      filter = {
        restaurant: { $in: restaurantIds },
        status: { $ne: 'PENDING_PAYMENT' },
      };
    } else if (req.user.role === 'DRIVER') {
      filter = {
        $or: [{ driver: req.user._id }, { status: 'READY', driver: null }],
      };
    }

    const orders = await Order.find(filter)
      .populate('restaurant', 'name address image prepTimeMins location')
      .populate('customer', 'name phone')
      .populate('driver', 'name phone')
      .sort({ createdAt: -1 });

    if (req.user.role === 'CUSTOMER' && orders.length > 0) {
      const reviews = await Review.find({
        order: { $in: orders.map((o) => o._id) },
      }).select('order rating comment createdAt');

      const reviewByOrderId = new Map(
        reviews.map((review) => [review.order.toString(), review])
      );

      const ordersWithReviews = orders.map((order) => ({
        ...order.toObject(),
        review: reviewByOrderId.get(order._id.toString()) || null,
      }));

      return res.status(200).json({ orders: ordersWithReviews });
    }

    return res.status(200).json({ orders });
  } catch (error) {
    console.error('getOrders error:', error);
    return res.status(500).json({ message: 'Server error while fetching orders' });
  }
};

/**
 * GET /api/orders/:id
 * Get single order details with strict role/ownership checks.
 */
const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid order id' });
    }

    const order = await Order.findById(id)
      .populate('restaurant', 'name address image prepTimeMins location owner')
      .populate('customer', 'name phone')
      .populate('driver', 'name phone');

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const userId = req.user._id.toString();
    const isCustomerOwner = order.customer?._id?.toString() === userId;
    const isRestaurantOwner = order.restaurant?.owner?.toString() === userId;
    const isAssignedDriver = order.driver?._id?.toString() === userId;
    const isClaimableReadyOrder =
      req.user.role === 'DRIVER' && order.status === 'READY' && !order.driver;
    const isAdmin = req.user.role === 'ADMIN';

    if (
      !isCustomerOwner &&
      !isRestaurantOwner &&
      !isAssignedDriver &&
      !isClaimableReadyOrder &&
      !isAdmin
    ) {
      return res.status(403).json({ message: 'Forbidden: you cannot access this order' });
    }

    const orderPayload = order.toObject();
    if (isCustomerOwner || isAdmin) {
      const review = await Review.findOne({ order: order._id }).select(
        'order rating comment createdAt'
      );
      orderPayload.review = review || null;
    }

    const response = { order: orderPayload };
    if (order.paymentMethod === 'UPI_QR' && order.paymentStatus === 'PENDING') {
      const restaurantForUpi = await Restaurant.findById(order.restaurant._id).select('+upiId');
      if (restaurantForUpi?.upiId?.trim()) {
        response.upiUri = buildUpiUri(order, restaurantForUpi);
        response.payee = {
          name: restaurantForUpi.name,
          upiId: restaurantForUpi.upiId,
        };
      } else {
        response.upiUri = '';
        response.payee = null;
      }
    }

    return res.status(200).json(response);
  } catch (error) {
    console.error('getOrderById error:', error);
    return res.status(500).json({ message: 'Server error while fetching order' });
  }
};

/**
 * PATCH /api/orders/:id/payment
 * Customer submits UPI transaction ref or confirms demo UPI QR payment.
 */
const updateOrderPayment = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid order id' });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (order.customer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Forbidden: you can only pay for your own order' });
    }

    if (order.status === 'CANCELLED') {
      return res.status(400).json({ message: 'Cannot confirm payment for a cancelled order' });
    }

    if (order.paymentStatus === 'PAID') {
      return res.status(409).json({ message: 'Payment has already been confirmed for this order' });
    }

    const { upiTransactionRef, paymentRef, paymentMethod: requestedMethod } = req.body;

    if (requestedMethod === 'UPI_QR') {
      if (order.paymentMethod !== 'COD' || order.status !== 'PLACED') {
        return res.status(409).json({
          message: 'Only newly placed COD orders can be switched to UPI payment',
        });
      }

      const restaurantForUpi = await Restaurant.findById(order.restaurant).select('+upiId');
      if (!restaurantForUpi?.upiId?.trim()) {
        return res.status(400).json({
          message:
            'This restaurant has not configured a UPI ID for online payments yet. Please continue with Cash on Delivery.',
        });
      }

      if (!order.paymentRef) {
        order.paymentRef = generatePaymentRef(order._id);
        await order.save();
      }

      const populatedOrder = await Order.findById(order._id)
        .populate('restaurant', 'name address image prepTimeMins location')
        .populate('customer', 'name phone');

      return res.status(200).json({
        order: populatedOrder,
        upiUri: buildUpiUri(populatedOrder, restaurantForUpi),
        payee: {
          name: restaurantForUpi.name,
          upiId: restaurantForUpi.upiId,
        },
      });
    }

    if (order.status === 'PENDING_PAYMENT' && order.paymentMethod === 'UPI_QR' && requestedMethod === 'COD') {
      if (!canTransition(order.status, 'PLACED')) {
        return res.status(409).json({ message: 'Invalid order state transition' });
      }
      order.paymentMethod = 'COD';
      order.paymentStatus = 'PENDING';
      order.paymentRef = '';
      order.upiTransactionRef = '';
      order.status = 'PLACED';
      await order.save();

      const populatedOrder = await Order.findById(order._id)
        .populate('restaurant', 'name address image prepTimeMins location')
        .populate('customer', 'name phone');

      await syncOrderToFirestore(populatedOrder);
      return res.status(200).json({ order: populatedOrder });
    }

    if (!['PENDING_PAYMENT', 'PLACED'].includes(order.status)) {
      return res.status(409).json({ message: `Order is in ${order.status} state and cannot accept payment` });
    }

    const trimmedRef = typeof upiTransactionRef === 'string' ? upiTransactionRef.trim() : '';

    if (!UTR_REGEX.test(trimmedRef)) {
      return res.status(400).json({
        message: 'Please enter a valid 12-digit numeric UPI Transaction Reference (UTR)',
      });
    }

    if (paymentRef !== undefined && order.paymentRef && String(paymentRef).trim() !== order.paymentRef) {
      return res.status(400).json({
        message: 'Payment reference ID does not match this order',
      });
    }

    const duplicateOrder = await Order.findOne({
      upiTransactionRef: trimmedRef,
      _id: { $ne: order._id },
    }).select('_id');

    if (duplicateOrder) {
      return res.status(409).json({
        message: 'This UPI Transaction Reference (UTR) has already been used for another order',
      });
    }

    order.paymentMethod = 'UPI_QR';
    order.upiTransactionRef = trimmedRef;
    order.paymentStatus = 'PAID';
    order.status = 'PLACED';

    await order.save();

    const populatedOrder = await Order.findById(order._id)
      .populate('restaurant', 'name address image prepTimeMins location')
      .populate('customer', 'name phone');

    await syncOrderToFirestore(populatedOrder);
    if (nextStatus === 'DELIVERED' || nextStatus === 'CANCELLED') {
      await clearDriverLocation(order._id);
    }
    return res.status(200).json({ order: populatedOrder });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'This UPI Transaction Reference (UTR) has already been used for another order',
      });
    }
    console.error('updateOrderPayment error:', error);
    return res.status(500).json({ message: 'Server error while updating payment' });
  }
};

/**
 * PATCH /api/orders/:id/status
 * Advance or cancel order status with strict role, ownership, and state-machine checks.
 */
const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid order id' });
    }

    const { status: nextStatus } = req.body;
    if (!nextStatus || typeof nextStatus !== 'string') {
      return res.status(400).json({ message: 'Target status is required' });
    }

    const order = await Order.findById(id).populate('restaurant', 'owner');
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const userId = req.user._id.toString();
    const role = req.user.role;

    if (role === 'CUSTOMER') {
      if (order.customer.toString() !== userId) {
        return res.status(403).json({ message: 'Forbidden: you can only update your own order' });
      }
      if (nextStatus !== 'CANCELLED') {
        return res.status(403).json({ message: 'Customers can only cancel orders' });
      }
      if (order.status === 'PENDING_PAYMENT') {
        // Unpaid UPI draft can be cancelled before payment
      } else if (order.status === 'PLACED') {
        if (order.paymentMethod !== 'COD') {
          return res.status(403).json({
            message: 'Paid UPI orders cannot be cancelled once placed',
          });
        }
        if (!isWithinCodCancelWindow(order.createdAt)) {
          return res.status(409).json({
            message: `COD orders can only be cancelled within ${COD_CANCEL_WINDOW_MINS} minutes of placing`,
          });
        }
      } else {
        return res.status(403).json({
          message: 'Order can no longer be cancelled at this stage',
        });
      }
    } else if (role === 'RESTAURANT') {
      if (order.restaurant?.owner?.toString() !== userId) {
        return res.status(403).json({ message: 'Forbidden: you do not own this restaurant' });
      }
      if (!['CONFIRMED', 'PREPARING', 'READY', 'CANCELLED'].includes(nextStatus)) {
        return res.status(403).json({
          message: `Restaurants cannot transition orders to ${nextStatus}`,
        });
      }
    } else if (role === 'DRIVER') {
      if (!['PICKED_UP', 'DELIVERED'].includes(nextStatus)) {
        return res.status(403).json({
          message: `Drivers cannot transition orders to ${nextStatus}`,
        });
      }
      if (nextStatus === 'PICKED_UP' && !order.driver) {
        if (!canTransition(order.status, nextStatus)) {
          return res.status(409).json({
            message: `Cannot transition order from ${order.status} to ${nextStatus}`,
          });
        }

        const claimedOrder = await Order.findOneAndUpdate(
          { _id: order._id, status: 'READY', driver: null },
          { $set: { driver: req.user._id, status: 'PICKED_UP' } },
          { new: true }
        )
          .populate('restaurant', 'name address image prepTimeMins location')
          .populate('customer', 'name phone')
          .populate('driver', 'name phone');

        if (!claimedOrder) {
          return res.status(409).json({
            message: 'Order was already claimed by another driver or is no longer ready',
          });
        }

        await syncOrderToFirestore(claimedOrder);
        return res.status(200).json({ order: claimedOrder });
      } else if (order.driver?.toString() !== userId) {
        return res.status(403).json({ message: 'Forbidden: this delivery is not assigned to you' });
      }
    } else if (role !== 'ADMIN') {
      return res.status(403).json({ message: 'Forbidden: invalid role for status update' });
    }

    if (!canTransition(order.status, nextStatus)) {
      return res.status(409).json({
        message: `Cannot transition order from ${order.status} to ${nextStatus}`,
      });
    }

    order.status = nextStatus;
    if (
      nextStatus === 'DELIVERED' &&
      order.paymentMethod === 'COD' &&
      order.paymentStatus === 'PENDING'
    ) {
      order.paymentStatus = 'PAID';
    }
    await order.save();

    const populatedOrder = await Order.findById(order._id)
      .populate('restaurant', 'name address image prepTimeMins location')
      .populate('customer', 'name phone')
      .populate('driver', 'name phone');

    await syncOrderToFirestore(populatedOrder);
    if (nextStatus === 'DELIVERED' || nextStatus === 'CANCELLED') {
      await clearDriverLocation(order._id);
    }
    return res.status(200).json({ order: populatedOrder });
  } catch (error) {
    console.error('updateOrderStatus error:', error);
    return res.status(500).json({ message: 'Server error while updating order status' });
  }
};

module.exports = {
  createOrder,
  createUpiIntent,
  confirmUpiIntent,
  getOrders,
  getOrderById,
  updateOrderPayment,
  updateOrderStatus,
};
