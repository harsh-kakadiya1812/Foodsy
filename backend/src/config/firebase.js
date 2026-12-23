const fs = require('fs');
const path = require('path');
const { initializeApp, getApps, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

let firestoreDb = null;
let adminAuth = null;
let isEnabled = false;

function loadServiceAccount() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    try {
      return JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    } catch (error) {
      console.error('Invalid FIREBASE_SERVICE_ACCOUNT_JSON:', error.message);
      return null;
    }
  }

  const localKeyPath = path.join(__dirname, '../../firebase-service-account.json');
  if (fs.existsSync(localKeyPath)) {
    try {
      return JSON.parse(fs.readFileSync(localKeyPath, 'utf8'));
    } catch (error) {
      console.error('Failed to read backend/firebase-service-account.json:', error.message);
      return null;
    }
  }

  return null;
}

function initFirebase() {
  if (getApps().length > 0) {
    firestoreDb = getFirestore();
    adminAuth = getAuth();
    isEnabled = true;
    return;
  }

  const serviceAccount = loadServiceAccount();
  if (!serviceAccount) {
    console.warn(
      'Firebase Admin not configured (missing FIREBASE_SERVICE_ACCOUNT_JSON or backend/firebase-service-account.json). Live Firestore sync disabled.'
    );
    return;
  }

  try {
    initializeApp({
      credential: cert(serviceAccount),
    });
    firestoreDb = getFirestore();
    adminAuth = getAuth();
    isEnabled = true;
    console.log(`Firebase Admin initialized (project: ${serviceAccount.project_id})`);
  } catch (error) {
    console.error('Firebase Admin init failed:', error.message);
  }
}

initFirebase();

function toId(value) {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (value._id) return value._id.toString();
  return value.toString();
}

function isFirebaseEnabled() {
  return isEnabled && Boolean(firestoreDb && adminAuth);
}

/**
 * Create a Firebase Custom Token carrying Foodsy role and owned restaurantIds
 * so Firestore Security Rules can enforce per-user/per-restaurant access.
 */
async function createFirebaseCustomToken(user, restaurantIds = []) {
  if (!isFirebaseEnabled()) {
    return null;
  }

  const claims = {
    role: user.role,
    restaurantIds: restaurantIds.map((id) => id.toString()),
  };

  return adminAuth.createCustomToken(user._id.toString(), claims);
}

/**
 * Mirror minimal, non-sensitive order state to Firestore `liveOrders/{orderId}`.
 * Clients listen via onSnapshot and re-fetch authoritative data from Express.
 */
async function syncOrderToFirestore(order) {
  if (!isFirebaseEnabled() || !order) {
    return;
  }

  const orderId = toId(order._id);
  const customerId = toId(order.customer);
  const restaurantId = toId(order.restaurant);
  const driverId = toId(order.driver);

  if (!orderId || !customerId || !restaurantId) {
    return;
  }

  const restaurantCoords = order.restaurant?.location?.coordinates;
  const customerCoords = order.deliveryAddress?.location?.coordinates;

  try {
    await firestoreDb
      .collection('liveOrders')
      .doc(orderId)
      .set(
        {
          orderId,
          customerId,
          restaurantId,
          driverId: driverId || null,
          status: order.status,
          paymentStatus: order.paymentStatus,
          restaurantLat: Array.isArray(restaurantCoords) ? Number(restaurantCoords[1]) : null,
          restaurantLng: Array.isArray(restaurantCoords) ? Number(restaurantCoords[0]) : null,
          customerLat: Array.isArray(customerCoords) ? Number(customerCoords[1]) : null,
          customerLng: Array.isArray(customerCoords) ? Number(customerCoords[0]) : null,
          readyAt: order.status === 'READY' ? FieldValue.serverTimestamp() : null,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
  } catch (error) {
    console.error(`Firestore sync failed for order ${orderId}:`, error.message);
  }
}

/**
 * Remove the ephemeral live driver location doc from Firestore when an order
 * reaches a terminal state (DELIVERED or CANCELLED).
 */
async function clearDriverLocation(orderId) {
  if (!isFirebaseEnabled()) {
    return;
  }

  const cleanOrderId = toId(orderId);
  if (!cleanOrderId) {
    return;
  }

  try {
    await firestoreDb.collection('driverLocations').doc(cleanOrderId).delete();
  } catch (error) {
    console.error(`Firestore clearDriverLocation failed for order ${cleanOrderId}:`, error.message);
  }
}

module.exports = {
  isFirebaseEnabled,
  createFirebaseCustomToken,
  syncOrderToFirestore,
  clearDriverLocation,
};
