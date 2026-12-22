# GEMINI.md — Foodsy (Swiggy / Zomato Clone)

This file is the single source of truth for **Foodsy**, guiding architecture, conventions, security, and implementation across all sessions.

---

## 1. Project Description

**Foodsy** is a full-stack, multi-role food delivery web application inspired by Swiggy and Zomato, built with the **MERN Stack** (MongoDB, Express.js, React with Vite, Node.js). It connects **Customers**, **Restaurant Partners**, **Delivery Partners**, and **Platform Admins** through a clean React frontend and an Express REST API.

### Core Capabilities
- **Customers:** Browse restaurants, search and filter by cuisine/veg/rating, view menus, manage a single-restaurant cart, save delivery addresses, place orders (via **UPI QR Code** or **Cash on Delivery**), track order status, and leave reviews.
- **Restaurant Partners:** Manage restaurant details and open/closed status, add/edit/delete menu items and toggle availability, view incoming orders, accept/reject orders, and update kitchen status (`CONFIRMED` → `PREPARING` → `READY`).
- **Delivery Partners:** View ready/assigned delivery jobs, accept pickups, and update delivery progress (`PICKED_UP` → `DELIVERED`).
- **Admins:** Approve or suspend restaurants, manage categories/promo codes, and view platform orders.

---

## 2. Tech Stack (Beginner-Friendly MERN)

- **Frontend:** React (Vite) + JavaScript (ES6+ / JSX) + React Router + Tailwind CSS + Lucide Icons
- **HTTP Client:** Built-in `fetch` API (with a small `api.js` helper wrapper for base URL, JSON headers, and auth token)
- **Backend:** Node.js + Express.js
- **Database & ODM:** MongoDB (local or MongoDB Atlas free tier) + Mongoose
- **Auth:** JWT (`jsonwebtoken`) + Password Hashing (`bcryptjs`)
- **Real-Time Order Tracking:** Simple polling (every 5–10 seconds on the tracking page) — can optionally upgrade to Socket.io later
- **Payments:** **UPI QR Code** (dynamic QR generated per order using `qrcode.react` + UPI URI) & **Cash on Delivery (COD)** — no third-party payment gateway keys required
- **Image Storage:** Local `backend/uploads/` folder (served via Express static) or Cloudinary free tier

---

## 3. Architecture & Directory Structure

The project uses a simple, separated **`frontend/`** and **`backend/`** structure so it is easy to understand, run, and debug.

> **Note:** The repository is currently freshly initialized (`package.json`, `.git`). The structure below represents the target layout.

```text
foodsy/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js              # MongoDB connection helper
│   │   ├── models/
│   │   │   ├── User.js            # Customer, Restaurant, Driver, Admin
│   │   │   ├── Restaurant.js      # Restaurant profile, cuisines, open/approved flags
│   │   │   ├── MenuItem.js        # Dish name, price, category, veg/non-veg, available
│   │   │   ├── Order.js           # Order items snapshot, totals, status, address
│   │   │   └── Review.js          # Customer ratings & comments
│   │   ├── middleware/
│   │   │   ├── authMiddleware.js  # Verify JWT & attach req.user
│   │   │   └── roleMiddleware.js  # Restrict routes by role (CUSTOMER, RESTAURANT, etc.)
│   │   ├── controllers/
│   │   │   ├── authController.js
│   │   │   ├── restaurantController.js
│   │   │   ├── menuController.js
│   │   │   ├── orderController.js
│   │   │   └── adminController.js
│   │   ├── routes/
│   │   │   ├── authRoutes.js
│   │   │   ├── restaurantRoutes.js
│   │   │   ├── menuRoutes.js
│   │   │   ├── orderRoutes.js
│   │   │   └── adminRoutes.js
│   │   ├── utils/
│   │   │   └── orderState.js      # Valid order status transitions & price calculator
│   │   ├── seed.js                # Populates sample users, restaurants, and menu items
│   │   └── server.js              # Express app entry point
│   ├── uploads/                   # Uploaded images (dev)
│   ├── .env                       # Backend secrets (NEVER commit)
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   └── api.js             # Lightweight fetch() wrapper with base URL & auth header
│   │   ├── context/
│   │   │   ├── AuthContext.jsx    # Logged-in user state & login/logout helpers
│   │   │   └── CartContext.jsx    # Cart items, single-restaurant rule, totals
│   │   ├── components/
│   │   │   ├── common/            # Navbar, Footer, ProtectedRoute, StatusBadge
│   │   │   ├── customer/          # RestaurantCard, MenuItemCard, CartDrawer
│   │   │   ├── restaurant/        # OrderCard, MenuForm
│   │   │   └── delivery/          # DeliveryJobCard
│   │   ├── pages/
│   │   │   ├── auth/              # LoginPage, RegisterPage
│   │   │   ├── customer/          # HomePage, RestaurantPage, CartPage, CheckoutPage, OrdersPage, TrackOrderPage, ProfilePage
│   │   │   ├── restaurant/        # RestaurantDashboard, ManageMenuPage, RestaurantSettingsPage
│   │   │   ├── delivery/          # DeliveryDashboard
│   │   │   └── admin/             # AdminDashboard
│   │   ├── App.jsx                # React Router routes
│   │   └── main.jsx
│   ├── .env                       # VITE_API_URL (NEVER commit)
│   └── package.json
│
├── .agents/
│   └── skills/                    # Workspace skills (build-feature, verify-app)
├── .env.example
├── GEMINI.md
├── SPEC.md
└── package.json
```

---

## 4. Route Status

Status legend: `[PLANNED]` | `[IN PROGRESS]` | `[DONE]`

### Frontend Pages (React Router)

| Route | Role | Purpose | Status |
| :--- | :--- | :--- | :--- |
| `/login` | Public | User sign-in | `[DONE]` |
| `/register` | Public | User sign-up (Customer / Partner / Driver) | `[DONE]` |
| `/` | Customer | Home feed, search, veg/cuisine filters, restaurant list | `[DONE]` |
| `/restaurants/:id` | Customer | Restaurant details, menu by category, add to cart | `[DONE]` |
| `/cart` | Customer | Cart review, quantity controls, clear cart | `[DONE]` |
| `/checkout` | Customer | Select/enter delivery address, fee breakdown, UPI QR / COD payment | `[DONE]` |
| `/orders` | Customer | Order history & active orders | `[DONE]` |
| `/orders/:id` | Customer | Live order status tracker (polling) | `[DONE]` |
| `/profile` | Customer | User profile & saved addresses | `[DONE]` |
| `/restaurant/dashboard` | Restaurant | Incoming orders queue & status buttons | `[DONE]` |
| `/restaurant/menu` | Restaurant | Add/edit/delete menu items & availability toggle | `[DONE]` |
| `/restaurant/settings` | Restaurant | Restaurant profile & open/close toggle | `[DONE]` |
| `/delivery` | Delivery | Available/assigned delivery jobs & status updates | `[DONE]` |
| `/admin` | Admin | Approve/suspend restaurants & view platform stats | `[DONE]` |

### Backend API Routes (Express)

| Endpoint | Methods | Purpose | Status |
| :--- | :--- | :--- | :--- |
| `/api/health` | `GET` | Health check endpoint | `[DONE]` |
| `/api/auth/register` | `POST` | Register new user | `[DONE]` |
| `/api/auth/login` | `POST` | Login & return JWT + user info | `[DONE]` |
| `/api/auth/me` | `GET` | Get current logged-in user | `[DONE]` |
| `/api/auth/profile` | `PATCH` | Update current user's name and phone | `[DONE]` |
| `/api/auth/addresses` | `POST` | Add saved delivery address | `[DONE]` |
| `/api/auth/addresses/:addressId` | `PATCH`, `DELETE` | Update or delete a saved delivery address | `[DONE]` |
| `/api/restaurants` | `GET`, `POST` | List/search approved restaurants; create restaurant | `[DONE]` |
| `/api/restaurants/mine` | `GET` | List restaurants owned by current partner | `[DONE]` |
| `/api/restaurants/:id` | `GET`, `PATCH` | Get restaurant + menu; update restaurant settings | `[DONE]` |
| `/api/menu/mine` | `GET` | Get menu items for current partner's restaurant(s) | `[DONE]` |
| `/api/menu/:restaurantId` | `GET`, `POST` | Get menu items; add new menu item | `[DONE]` |
| `/api/menu/item/:itemId` | `PATCH`, `DELETE` | Update menu item / availability or delete item | `[DONE]` |
| `/api/orders` | `GET`, `POST` | List orders (filtered by role); place new order | `[DONE]` |
| `/api/orders/upi-intent` | `POST` | Create a UPI QR payment intent | `[DONE]` |
| `/api/orders/upi-intent/:id/confirm` | `POST` | Confirm 12-digit UTR & create paid order | `[DONE]` |
| `/api/orders/:id` | `GET` | Get single order details | `[DONE]` |
| `/api/orders/:id/payment` | `PATCH` | Submit UPI transaction ref / confirm QR or COD payment | `[DONE]` |
| `/api/orders/:id/status` | `PATCH` | Advance order status (role-checked) | `[DONE]` |
| `/api/admin/stats` | `GET` | Get platform-wide metrics (users, restaurants, orders, revenue) | `[DONE]` |
| `/api/admin/restaurants` | `GET` | List all restaurants (approved & pending) with filters | `[DONE]` |
| `/api/admin/restaurants/:id/approve` | `PATCH` | Approve or suspend a restaurant | `[DONE]` |
| `/api/admin/orders` | `GET` | List all platform orders with optional status filter | `[DONE]` |
| `/api/reviews` | `POST` | Submit rating (1–5) & comment for a delivered order | `[DONE]` |
| `/api/reviews/restaurant/:restaurantId` | `GET` | Get public reviews & rating summary for a restaurant | `[DONE]` |
| `/api/geo/reverse` | `GET` | Reverse geocode lat/lng to address via Nominatim proxy (cached) | `[DONE]` |

---

## 5. Code Style & Guidelines

- **Keep It Simple & Readable:** Write clean modern JavaScript (ES6+ with `async/await`). Avoid over-engineering or unnecessary abstractions.
- **Folder & File Naming:**
  - React components & pages: `PascalCase` (`RestaurantCard.jsx`, `HomePage.jsx`)
  - Backend controllers/routes/models: `camelCase` for utils/controllers (`orderController.js`), `PascalCase` for Mongoose models (`Restaurant.js`)
- **Backend Pattern (Routes → Controllers → Models):**
  - Keep route files thin (just URL paths + middleware + controller call).
  - Put business logic inside `controllers/` and wrap async handlers in `try/catch`.
  - Always return consistent JSON responses with clear status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`).
- **Frontend Pattern:**
  - Use Tailwind CSS utility classes for styling.
  - Keep API calls in `frontend/src/api/` or context providers, not scattered inside every UI component.
  - Always handle loading spinners, empty states (e.g., "No restaurants found"), and user-friendly error messages.

---

## 6. Auth & Security

- **Password Hashing:** Always hash passwords with `bcryptjs` (salt rounds ≥ 10). Never store or return `passwordHash` in API responses (use `.select('-password')`).
- **JWT & Route Protection:**
  - Sign JWTs with `JWT_SECRET` from `.env` and set an expiration (e.g., `7d`).
  - Protect private backend routes with `authMiddleware` (verifies token) and `roleMiddleware` (checks `req.user.role`).
- **Ownership Checks (CRITICAL):**
  - A `RESTAURANT` user may only edit menus or update orders belonging to **their own** restaurant.
  - A `CUSTOMER` may only view or cancel **their own** orders.
  - A `DRIVER` may only update deliveries assigned to them (or claim an unassigned `READY` order).
  - Only `ADMIN` may approve/suspend restaurants.
- **Server-Side Price Calculation:**
  - **Never trust prices or totals sent from the frontend.** On `POST /api/orders`, look up each `MenuItem` price directly from MongoDB and calculate `subtotal`, `deliveryFee`, `tax`, and `total` on the server.
- **Secrets Hygiene:**
  - Never commit `.env` files, MongoDB connection strings, or JWT secrets. Document required keys in `.env.example`.

---

## 7. Warnings & Constraints

1. **Single-Restaurant Cart Rule:** A customer's cart can only hold items from **one restaurant at a time**. If they add an item from a different restaurant, ask them to confirm clearing the current cart first.
2. **Strict Order State Machine:** Validate status transitions on the backend (`backend/src/utils/orderState.js`). Reject invalid jumps (e.g., `PLACED` → `DELIVERED`) with `409 Conflict`.
   - Allowed flow: `PLACED` → `CONFIRMED` → `PREPARING` → `READY` → `PICKED_UP` → `DELIVERED` (`CANCELLED` only allowed before `PICKED_UP`).
3. **Order Item Snapshots:** Store item `name` and `price` directly inside `Order.items` at checkout time so future menu price edits never change past order receipts.
4. **Availability Checks:** Block order placement if the restaurant is closed (`isOpen === false`), unapproved (`isApproved === false`), or any ordered item has `isAvailable === false`.
5. **Keep Seed Data Working:** Whenever a Mongoose model changes, update `backend/src/seed.js` so anyone can populate test data with one command.
6. **Verify Before Finishing:** After each feature, test the API endpoint (e.g., with `curl`/Postman or frontend flow) and check that `frontend` builds cleanly (`npm run build` in `frontend/`) without console or syntax errors.
7. **Build Step by Step:** Follow the vertical slice order: `Foundation + Seed` → `Customer Discovery & Menu` → `Cart & Checkout` → `Restaurant Dashboard` → `Delivery & Tracking` → `Admin`.
