const mongoose = require('mongoose');
const geoPointSchema = require('./geoPointSchema');

const UPI_ID_REGEX = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;

const restaurantSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    cuisines: [{ type: String, trim: true }],
    address: { type: String, required: true, trim: true },
    location: { type: geoPointSchema, default: undefined },
    upiId: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
      select: false,
      validate: {
        validator: (value) => value === '' || UPI_ID_REGEX.test(value),
        message: 'Please enter a valid UPI ID (e.g. restaurant@upi)',
      },
    },
    image: { type: String, default: '' },
    prepTimeMins: { type: Number, default: 30, min: 1 },
    isOpen: { type: Boolean, default: true },
    isApproved: { type: Boolean, default: false },
    avgRating: { type: Number, default: 0, min: 0, max: 5 },
    totalReviews: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

restaurantSchema.index({ location: '2dsphere' }, { sparse: true });

module.exports = mongoose.model('Restaurant', restaurantSchema);
