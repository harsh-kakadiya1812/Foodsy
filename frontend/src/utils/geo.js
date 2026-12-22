// Default center (Bengaluru) used when no coordinates are set yet.
export const DEFAULT_MAP_CENTER = [12.9716, 77.5946];

const EARTH_RADIUS_KM = 6371;

/**
 * Convert a MongoDB GeoJSON Point ({ type: 'Point', coordinates: [lng, lat] })
 * into a Leaflet [lat, lng] pair. Returns null if invalid or missing.
 */
export function toLeafletPos(geoPoint) {
  if (!geoPoint) return null;

  if (Array.isArray(geoPoint) && geoPoint.length === 2) {
    const [lng, lat] = geoPoint.map(Number);
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return [lat, lng];
    }
    return null;
  }

  const coords = geoPoint.coordinates;
  if (!Array.isArray(coords) || coords.length !== 2) return null;

  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null;
  }

  return [lat, lng];
}

/**
 * Convert a Leaflet [lat, lng] pair into API payload { lat, lng }.
 */
export function toApiCoords(pos) {
  if (!Array.isArray(pos) || pos.length !== 2) return null;
  const lat = Number(pos[0]);
  const lng = Number(pos[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

/**
 * Promise wrapper around browser navigator.geolocation.getCurrentPosition
 * with user-friendly error messages.
 */
export function getCurrentPosition(options = {}) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation is not supported by your browser.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy ?? null,
          heading: position.coords.heading ?? null,
        });
      },
      (error) => {
        let message = 'Unable to retrieve your current location.';
        if (error.code === error.PERMISSION_DENIED) {
          message = 'Location permission was denied. Please allow access or pick a spot on the map.';
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          message = 'Your location is currently unavailable. Please move the pin manually.';
        } else if (error.code === error.TIMEOUT) {
          message = 'Location request timed out. Please try again or pick manually.';
        }
        reject(new Error(message));
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 15000,
        ...options,
      }
    );
  });
}

function toRad(degrees) {
  return (degrees * Math.PI) / 180;
}

function toDeg(radians) {
  return (radians * 180) / Math.PI;
}

/**
 * Compute straight-line distance in km between two Leaflet [lat, lng] positions.
 */
export function haversineDistanceKm(posA, posB) {
  if (!Array.isArray(posA) || !Array.isArray(posB) || posA.length !== 2 || posB.length !== 2) {
    return null;
  }

  const [lat1, lng1] = posA;
  const [lat2, lng2] = posB;

  if (![lat1, lng1, lat2, lng2].every(Number.isFinite)) {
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

/**
 * Compute initial compass bearing (0-360 degrees) from one [lat, lng] position to another.
 */
export function computeBearing(fromPos, toPos) {
  if (!Array.isArray(fromPos) || !Array.isArray(toPos) || fromPos.length !== 2 || toPos.length !== 2) {
    return 0;
  }

  const [lat1, lng1] = fromPos.map(toRad);
  const [lat2, lng2] = toPos.map(toRad);
  const dLng = lng2 - lng1;

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);

  return Math.round((toDeg(Math.atan2(y, x)) + 360) % 360);
}

/**
 * Estimate travel ETA in minutes assuming ~20 km/h urban delivery speed.
 */
export function estimateEtaMins(distanceKm, avgSpeedKmh = 20) {
  if (distanceKm === null || distanceKm === undefined || !Number.isFinite(distanceKm)) {
    return null;
  }
  return Math.max(2, Math.round((distanceKm / avgSpeedKmh) * 60));
}

/**
 * Format a timestamp into a compact relative string ("just now", "6s ago", "2m ago").
 */
export function formatRelativeTime(timestamp) {
  if (!timestamp) return '';
  const ms = typeof timestamp === 'number' ? timestamp : new Date(timestamp).getTime();
  if (Number.isNaN(ms)) return '';

  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 3) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;

  const diffHr = Math.floor(diffMin / 60);
  return `${diffHr}h ago`;
}
