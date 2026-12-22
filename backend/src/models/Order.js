const mongoose = require('mongoose');
const geoPointSchema = require('./geoPointSchema');

const orderItemSchema = new mongoose.Schema(
  {
    menuItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MenuItem',
      required: true,
    },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const deliveryAddressSchema = new mongoose.Schema(
  {
    label: { type: String, required: true },
    street: { type: String, required: true },
    city: { type: String, required: true },
    pincode: {
      type: String,
      required: true,
      trim: true,
      match: [/^\d{6}$/, 'Pincode must be a 6-digit number'],
    },
    location: { type: geoPointSchema, default: undefined },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    restaurant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: true,
    },
    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: [(arr) => arr.length > 0, 'Order must contain at least one item'],
    },
    deliveryAddress: {
      type: deliveryAddressSchema,
      required: true,
    },
    subtotal: { type: Number, required: true, min: 0 },
    deliveryFee: { type: Number, required: true, min: 0 },
    tax: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ['UPI_QR', 'COD'],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['PENDING', 'PAID', 'FAILED'],
      default: 'PENDING',
    },
    paymentRef: { type: String, trim: true, default: '' },
    upiTransactionRef: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: [
        'PENDING_PAYMENT',
        'PLACED',
        'CONFIRMED',
        'PREPARING',
        'READY',
        'PICKED_UP',
        'DELIVERED',
        'CANCELLED',
      ],
      default: 'PLACED',
    },
  },
  { timestamps: true }
);

orderSchema.index(
  { upiTransactionRef: 1 },
  {
    unique: true,
    partialFilterExpression: { upiTransactionRef: { $gt: '' } },
  }
);

module.exports = mongoose.model('Order', orderSchema);
