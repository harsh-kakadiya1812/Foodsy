const { isValidCoords } = require('../utils/geo');

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/reverse';
const USER_AGENT = 'FoodsyApp/1.0 (https://localhost)';
const REQUEST_TIMEOUT_MS = 6000;
const CACHE_MAX_SIZE = 500;
const PINCODE_REGEX = /^\d{6}$/;

const reverseCache = new Map();

function buildCacheKey(lat, lng) {
  return `${lat.toFixed(4)},${lng.toFixed(4)}`;
}

function setCache(key, value) {
  if (reverseCache.size >= CACHE_MAX_SIZE) {
    const oldestKey = reverseCache.keys().next().value;
    reverseCache.delete(oldestKey);
  }
  reverseCache.set(key, value);
}

function formatNominatimAddress(data) {
  const addr = data?.address || {};

  const streetParts = [
    addr.house_number,
    addr.road || addr.pedestrian || addr.residential,
    addr.suburb || addr.neighbourhood || addr.quarter,
  ]
    .map((part) => (part ? String(part).trim() : ''))
    .filter(Boolean);

  const city = String(
    addr.city || addr.town || addr.village || addr.state_district || addr.county || ''
  ).trim();

  const rawPostcode = addr.postcode ? String(addr.postcode).replace(/\s+/g, '') : '';
  const pincode = PINCODE_REGEX.test(rawPostcode) ? rawPostcode : '';

  const fallbackStreet = data?.display_name
    ? String(data.display_name).split(',').slice(0, 2).join(',').trim()
    : '';

  return {
    street: streetParts.join(', ') || fallbackStreet,
    city,
    pincode,
    displayName: data?.display_name ? String(data.display_name) : '',
  };
}

/**
 * GET /api/geo/reverse?lat=...&lng=...
 * Proxy reverse geocoding through OpenStreetMap Nominatim with caching
 * and a compliant User-Agent header.
 */
const reverseGeocode = async (req, res) => {
  try {
    const { lat, lng } = req.query;

    if (lat === undefined || lng === undefined || String(lat).trim() === '' || String(lng).trim() === '') {
      return res.status(400).json({ message: 'Both lat and lng query parameters are required' });
    }

    const parsedLat = Number(lat);
    const parsedLng = Number(lng);

    if (!isValidCoords(parsedLng, parsedLat)) {
      return res.status(400).json({
        message: 'Coordinates are out of range (lng: -180..180, lat: -90..90)',
      });
    }

    const cacheKey = buildCacheKey(parsedLat, parsedLng);
    if (reverseCache.has(cacheKey)) {
      return res.status(200).json({
        ...reverseCache.get(cacheKey),
        cached: true,
      });
    }

    const url = `${NOMINATIM_URL}?format=jsonv2&lat=${encodeURIComponent(parsedLat)}&lon=${encodeURIComponent(parsedLng)}&addressdetails=1`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      return res.status(502).json({
        message: 'Unable to look up address for this location right now. Please enter it manually.',
      });
    }

    const data = await response.json();
    const result = formatNominatimAddress(data);
    setCache(cacheKey, result);

    return res.status(200).json({
      ...result,
      cached: false,
    });
  } catch (error) {
    console.error('reverseGeocode error:', error.message);
    return res.status(502).json({
      message: 'Address lookup timed out or is unavailable. Please enter your address manually.',
    });
  }
};

module.exports = {
  reverseGeocode,
  formatNominatimAddress,
};
