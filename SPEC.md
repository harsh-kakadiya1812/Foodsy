# SPEC.md — Foodsy Product & Technical Specification

This document defines the exact data models, user flows, API contracts, and acceptance criteria for **Foodsy** (MERN Stack + UPI QR Code / COD).

---

## 1. User Roles & Permissions

| Role | Description | Key Capabilities |
| :--- | :--- | :--- |
| `CUSTOMER` | End-user ordering food | Browse/search restaurants, manage single-restaurant cart, save addresses, pay via UPI QR or COD, track orders, leave reviews |
| `RESTAURANT` | Restaurant partner | Manage restaurant profile & open/closed status, CRUD menu items, accept/reject orders, update kitchen status (`CONFIRMED` → `PREPARING` → `READY`) |
| `DRIVER` | Delivery partner | View `READY` unassigned orders, claim delivery, update status (`PICKED_UP` → `DELIVERED`) |
| `ADMIN` | Platform administrator | Approve/suspend restaurants, view all orders & platform metrics |

---

## 2. Data Models (MongoDB / Mongoose)

### `User`
- `name`: String (required)
- `email`: String (required, unique, lowercase)
- `phone`: String (required)
- `password`: String (required, hashed with `bcryptjs`, excluded from queries by default)
- `role`: Enum `['CUSTOMER', 'RESTAURANT', 'DRIVER', 'ADMIN']` (default `'CUSTOMER'`)
- `addresses`: Array of `{ label, street, city, pincode, isDefault }`

### `Restaurant`
- `owner`: ObjectId (`User`, required)
- `name`: String (required)
- `description`: String
- `cuisines`: `[String]` (e.g., `['North Indian', 'Biryani']`)
- `address`: String (required)
- `image`: String (URL or `/uploads/...`)
- `prepTimeMins`: Number (default `30`)
- `isOpen`: Boolean (default `true`)
- `isApproved`: Boolean (default `false` — set `true` in `seed.js` or by Admin)
- `avgRating`: Number (default `0`)
- `totalReviews`: Number (default `0`)

### `MenuItem`
- `restaurant`: ObjectId (`Restaurant`, required, indexed)
- `name`: String (required)
- `description`: String
- `category`: String (e.g., `'Starters'`, `'Main Course'`, `'Beverages'`, `'Desserts'`)
- `price`: Number (required, INR, `>= 0`)
- `isVeg`: Boolean (required)
- `isAvailable`: Boolean (default `true`)
- `image`: String

### `Order`
- `customer`: ObjectId (`User`, required)
- `restaurant`: ObjectId (`Restaurant`, required)
- `driver`: ObjectId (`User`, default `null`)
- `items`: Array of `{ menuItem: ObjectId, name: String, price: Number, quantity: Number }` *(snapshot at checkout)*
- `deliveryAddress`: `{ label, street, city, pincode }` *(snapshot at checkout)*
- `subtotal`: Number (server-calculated)
- `deliveryFee`: Number (server-calculated, e.g., `40` or `0` above threshold)
- `tax`: Number (server-calculated, e.g., 5% GST)
- `total`: Number (server-calculated)
- `paymentMethod`: Enum `['UPI_QR', 'COD']`
- `paymentStatus`: Enum `['PENDING', 'PAID', 'FAILED']` (default `'PENDING'`)
- `paymentRef`: String (optional internal reference, e.g., `FSY...`)
- `upiTransactionRef`: String (optional 12-digit numeric UTR submitted by customer, partial unique index)
- `status`: Enum `['PENDING_PAYMENT', 'PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'PICKED_UP', 'DELIVERED', 'CANCELLED']` (default `'PLACED'`)
- `timestamps`: `true`

### `PaymentIntent`
- `customer`: ObjectId (`User`, required)
- `restaurant`: ObjectId (`Restaurant`, required)
- `items`: Array of `{ menuItem, name, price, quantity }` *(snapshot at checkout)*
- `deliveryAddress`: `{ label, street, city, pincode }` *(snapshot at checkout)*
- `subtotal`, `deliveryFee`, `tax`, `total`: Number (server-calculated)
- `paymentRef`: String (required, unique)
- `status`: Enum `['PENDING', 'COMPLETED', 'CANCELLED']` (default `'PENDING'`)
- `order`: ObjectId (`Order`, default `null`)
- `expiresAt`: Date (default `+30` mins, MongoDB TTL index)

### `Review`
- `order`: ObjectId (`Order`, unique, required)
- `customer`: ObjectId (`User`, required)
- `restaurant`: ObjectId (`Restaurant`, required)
- `rating`: Number (`1` to `5`, required)
- `comment`: String

---

## 3. Order State Machine

Allowed transitions (`backend/src/utils/orderState.js`):

- `PENDING_PAYMENT` → `PLACED` | `CANCELLED`
- `PLACED` → `PENDING_PAYMENT` | `CONFIRMED` (Restaurant) | `CANCELLED` (Customer within 5-min window for COD, or Restaurant)
- `CONFIRMED` → `PREPARING` (Restaurant) | `CANCELLED` (Restaurant)
- `PREPARING` → `READY` (Restaurant)
- `READY` → `PICKED_UP` (Driver — claims order if `driver === null`)
- `PICKED_UP` → `DELIVERED` (Driver)
- `DELIVERED` → *(terminal)*
- `CANCELLED` → *(terminal)*

Any invalid transition must return `409 Conflict`.

---

## 4. UPI QR Payment & COD Flow

1. Customer selects **UPI QR Code** on `/checkout`.
2. Frontend calls `POST /api/orders/upi-intent` with `{ restaurantId, items: [{ menuItemId, quantity }], deliveryAddress }`.
3. Backend validates restaurant (`isOpen && isApproved`), validates every item (`isAvailable`), computes `subtotal`, `deliveryFee` (`₹40`, free at `>= ₹499`), `tax` (`5%` GST), and `total` from DB prices, saves a `PaymentIntent` (30-min expiry), and returns the intent + a UPI URI:
   `upi://pay?pa=<MERCHANT_UPI_ID>&pn=Foodsy&am=<total>&cu=INR&tr=<paymentRef>&tn=Foodsy%20<paymentRef>`
4. Frontend renders the UPI URI as a QR code using `qrcode.react`.
5. Customer submits their 12-digit numeric UTR (`POST /api/orders/upi-intent/:id/confirm`), which checks uniqueness and creates the `Order` as `status: 'PLACED'` and `paymentStatus: 'PAID'`.
6. For **Cash on Delivery (`COD`)**, `POST /api/orders` creates the `Order` directly (`status: 'PLACED'`, `paymentStatus: 'PENDING'`). Customers can switch a newly placed COD order to UPI via `PATCH /api/orders/:id/payment` or cancel within 5 minutes. When a driver marks a COD order `DELIVERED`, payment is settled.

---

## 5. Build Phases (Vertical Slices)

1. **Phase 1 — Foundation & Seed:** `backend/` Express server, MongoDB connection, Mongoose models, JWT auth (`/api/auth/*`), `seed.js`, and `frontend/` Vite + React + Tailwind + AuthContext.
2. **Phase 2 — Customer Discovery & Menu:** `HomePage` (search, cuisine/veg filters), `RestaurantPage` (categorized menu).
3. **Phase 3 — Cart & UPI QR Checkout:** `CartContext` (single-restaurant rule), `CartPage`, `CheckoutPage` with `qrcode.react` + COD.
4. **Phase 4 — Restaurant Partner Dashboard:** `RestaurantDashboard` (incoming orders, accept/reject, status updates), `ManageMenuPage`, `RestaurantSettingsPage`.
5. **Phase 5 — Delivery & Live Tracking:** `DeliveryDashboard` (claim `READY` orders, mark `PICKED_UP` / `DELIVERED`), `TrackOrderPage` (polling every 5s).
6. **Phase 6 — Admin & Reviews:** `AdminDashboard` (approve/suspend restaurants), customer order reviews.
