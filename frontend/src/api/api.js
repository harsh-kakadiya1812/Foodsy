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
