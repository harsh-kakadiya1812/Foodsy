const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

async function request(endpoint, options = {}) {
  const token = localStorage.getItem('foodsy_token');

  const headers = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || `Request failed with status ${response.status}`);
  }

  return data;
}

export const api = {
  get: (endpoint) => request(endpoint),
  post: (endpoint, body) =>
    request(endpoint, {
      method: 'POST',
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),
  patch: (endpoint, body) =>
    request(endpoint, {
      method: 'PATCH',
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),
  delete: (endpoint) => request(endpoint, { method: 'DELETE' }),
};

function buildQuery(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  });
  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

export function fetchRestaurants(params = {}) {
  return api.get(`/restaurants${buildQuery(params)}`);
}

export function fetchRestaurantById(id) {
  return api.get(`/restaurants/${id}`);
}

export function fetchMenuByRestaurant(restaurantId, params = {}) {
  return api.get(`/menu/${restaurantId}${buildQuery(params)}`);
}

export function createOrder(payload) {
  return api.post('/orders', payload);
}

export function createUpiIntent(payload) {
  return api.post('/orders/upi-intent', payload);
}

export function confirmUpiIntent(id, payload) {
  return api.post(`/orders/upi-intent/${id}/confirm`, payload);
}

export function fetchOrders() {
  return api.get('/orders');
}

export function fetchOrderById(id) {
  return api.get(`/orders/${id}`);
}

export function updateOrderPayment(id, payload) {
  return api.patch(`/orders/${id}/payment`, payload);
}

export function updateOrderStatus(id, status) {
  return api.patch(`/orders/${id}/status`, { status });
}

export function fetchMyRestaurants() {
  return api.get('/restaurants/mine');
}

export function createRestaurant(payload) {
  return api.post('/restaurants', payload);
}

export function updateRestaurant(id, payload) {
  return api.patch(`/restaurants/${id}`, payload);
}

export function fetchMyMenu(restaurantId) {
  return api.get(`/menu/mine${buildQuery({ restaurantId })}`);
}

export function createMenuItem(restaurantId, payload) {
  return api.post(`/menu/${restaurantId}`, payload);
}

export function updateMenuItem(itemId, payload) {
  return api.patch(`/menu/item/${itemId}`, payload);
}

export function deleteMenuItem(itemId) {
  return api.delete(`/menu/item/${itemId}`);
}

export function updateProfile(payload) {
  return api.patch('/auth/profile', payload);
}

export function addAddress(payload) {
  return api.post('/auth/addresses', payload);
}

export function updateAddress(addressId, payload) {
  return api.patch(`/auth/addresses/${addressId}`, payload);
}

export function deleteAddress(addressId) {
  return api.delete(`/auth/addresses/${addressId}`);
}

export function fetchAdminStats() {
  return api.get('/admin/stats');
}

export function fetchAdminRestaurants(params = {}) {
  return api.get(`/admin/restaurants${buildQuery(params)}`);
}

export function approveRestaurant(id, isApproved) {
  return api.patch(`/admin/restaurants/${id}/approve`, { isApproved });
}

export function fetchAdminOrders(params = {}) {
  return api.get(`/admin/orders${buildQuery(params)}`);
}

export function createReview(payload) {
  return api.post('/reviews', payload);
}

export function fetchRestaurantReviews(restaurantId) {
  return api.get(`/reviews/restaurant/${restaurantId}`);
}

export function fetchFirebaseToken() {
  return api.get('/auth/firebase-token');
}

export function reverseGeocode(lat, lng) {
  return api.get(`/geo/reverse${buildQuery({ lat, lng })}`);
}
