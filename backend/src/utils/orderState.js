const FREE_DELIVERY_THRESHOLD = 499;
const STANDARD_DELIVERY_FEE = 40;
const GST_RATE = 0.05;
const COD_CANCEL_WINDOW_MINS = 5;
const COD_CANCEL_WINDOW_MS = COD_CANCEL_WINDOW_MINS * 60 * 1000;

const ALLOWED_TRANSITIONS = {
  PENDING_PAYMENT: ['PLACED', 'CANCELLED'],
  PLACED: ['PENDING_PAYMENT', 'CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY'],
  READY: ['PICKED_UP'],
  PICKED_UP: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

function roundCurrency(amount) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

/**
 * Calculate order subtotal, delivery fee, 5% GST tax, and final total
 * from verified server-side menu item prices and quantities.
 * @param {Array<{ price: number, quantity: number }>} items
 */
function calculateOrderTotals(items) {
  const subtotal = roundCurrency(
    items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  );
  const deliveryFee = subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_FEE;
  const tax = roundCurrency(subtotal * GST_RATE);
  const total = roundCurrency(subtotal + deliveryFee + tax);

  return {
    subtotal,
    deliveryFee,
    tax,
    total,
  };
}

/**
 * Check whether an order status transition is valid per the state machine.
 * @param {string} currentStatus
 * @param {string} nextStatus
 */
function canTransition(currentStatus, nextStatus) {
  const allowed = ALLOWED_TRANSITIONS[currentStatus] || [];
  return allowed.includes(nextStatus);
}

/**
 * Check whether a COD order is still within the customer cancellation window.
 * @param {Date|string|number} createdAt
 * @param {number} [now]
 */
function isWithinCodCancelWindow(createdAt, now = Date.now()) {
  const createdMs = new Date(createdAt).getTime();
  if (Number.isNaN(createdMs)) return false;
  return now - createdMs <= COD_CANCEL_WINDOW_MS;
}

module.exports = {
  FREE_DELIVERY_THRESHOLD,
  STANDARD_DELIVERY_FEE,
  GST_RATE,
  COD_CANCEL_WINDOW_MINS,
  COD_CANCEL_WINDOW_MS,
  ALLOWED_TRANSITIONS,
  calculateOrderTotals,
  canTransition,
  isWithinCodCancelWindow,
};
