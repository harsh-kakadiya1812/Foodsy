const EARTH_RADIUS_KM = 6371;

/**
 * Validate longitude and latitude bounds.
 * Note: GeoJSON order is [lng, lat].
 */
function isValidCoords(lng, lat) {
  return (
    typeof lng === 'number' &&
    typeof lat === 'number' &&
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -90 &&
    lat <= 90
  );
}

/**
 * Build a MongoDB GeoJSON Point from longitude and latitude.
 */
function toGeoPoint(lng, lat) {
  return {
    type: 'Point',
    coordinates: [Number(lng), Number(lat)],
  };
}

/**
 * Parse and validate an optional location input.
 * Accepts:
 *   - undefined        -> { location: undefined } (not provided / unchanged)
 *   - null             -> { location: null }      (explicitly clear)
 *   - { lat, lng }     -> { location: { type: 'Point', coordinates: [lng, lat] } }
 *   - { type: 'Point', coordinates: [lng, lat] }
 * Returns { error } when input is present but invalid.
 */
function parseLocationInput(input) {
  if (input === undefined) {
    return { location: undefined };
  }
  if (input === null) {
    return { location: null };
  }
  if (typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'Location must be an object with lat/lng or GeoJSON Point coordinates' };
  }

  let lng;
  let lat;

  if (input.coordinates !== undefined) {
    if (input.type !== undefined && input.type !== 'Point') {
      return { error: 'Location GeoJSON type must be "Point"' };
    }
    if (!Array.isArray(input.coordinates) || input.coordinates.length !== 2) {
      return { error: 'Location coordinates must be a [longitude, latitude] array' };
    }
    lng = Number(input.coordinates[0]);
    lat = Number(input.coordinates[1]);
  } else if (input.lat !== undefined || input.lng !== undefined) {
    if (input.lat === undefined || input.lng === undefined) {
      return { error: 'Both lat and lng are required for location' };
    }
    lat = Number(input.lat);
    lng = Number(input.lng);
  } else {
    return { error: 'Location must include { lat, lng } or GeoJSON { type: "Point", coordinates: [lng, lat] }' };
  }

  if (!isValidCoords(lng, lat)) {
    return { error: 'Location coordinates are out of range (lng: -180..180, lat: -90..90)' };
  }

  return { location: toGeoPoint(lng, lat) };
}

function toRad(degrees) {
  return (degrees * Math.PI) / 180;
}

/**
 * Compute straight-line distance in km between two GeoJSON Points
 * (or raw [lng, lat] coordinate arrays).
 */
function haversineDistanceKm(pointA, pointB) {
  const coordsA = Array.isArray(pointA) ? pointA : pointA?.coordinates;
  const coordsB = Array.isArray(pointB) ? pointB : pointB?.coordinates;

  if (
    !Array.isArray(coordsA) ||
    coordsA.length !== 2 ||
    !Array.isArray(coordsB) ||
    coordsB.length !== 2
  ) {
    return null;
  }

  const [lng1, lat1] = coordsA;
  const [lng2, lat2] = coordsB;

  if (!isValidCoords(lng1, lat1) || !isValidCoords(lng2, lat2)) {
    return null;
  }

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

module.exports = {
  isValidCoords,
  toGeoPoint,
  parseLocationInput,
  haversineDistanceKm,
};
