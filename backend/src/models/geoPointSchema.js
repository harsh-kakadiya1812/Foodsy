const mongoose = require('mongoose');
const { isValidCoords } = require('../utils/geo');

const geoPointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      required: true,
    },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: (coords) =>
          Array.isArray(coords) && coords.length === 2 && isValidCoords(coords[0], coords[1]),
        message: 'Location coordinates must be [longitude, latitude] within valid ranges',
      },
    },
  },
  { _id: false }
);

module.exports = geoPointSchema;
