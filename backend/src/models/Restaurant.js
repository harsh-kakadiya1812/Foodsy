const mongoose = require('mongoose');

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
    image: { type: String, default: '' },
    prepTimeMins: { type: Number, default: 30, min: 1 },
    isOpen: { type: Boolean, default: true },
    isApproved: { type: Boolean, default: false },
    avgRating: { type: Number, default: 0, min: 0, max: 5 },
    totalReviews: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Restaurant', restaurantSchema);
