# 🍽️ Foodsy

**Foodsy** is a full-stack, multi-role food delivery web application, built with the **MERN Stack** (MongoDB, Express.js, React with Vite, and Node.js).

It connects **Customers**, **Restaurant Partners**, **Delivery Partners**, and **Platform Admins** with role-based dashboards, server-side pricing, a strict order state machine, **real-time order & live GPS delivery tracking via Firebase Firestore + Leaflet**, **location-based restaurant discovery**, **expanding wave dispatch with pickup alerts**, **per-restaurant UPI QR Code** & **Cash on Delivery (COD)** payments, and customer reviews.

---

## 🌐 Live Demo

| Service | URL |
| :--- | :--- |
| **🖥️ Frontend (Vercel)** | [https://foodsy-sepia.vercel.app](https://foodsy-sepia.vercel.app) |
| **⚙️ Backend API (Render)** | [https://foodsy-9i0n.onrender.com](https://foodsy-9i0n.onrender.com) |
| **💓 Health Check** | [https://foodsy-9i0n.onrender.com/api/health](https://foodsy-9i0n.onrender.com/api/health) |

> ⏱️ **Note:** The backend runs on Render's free tier, so the first request after ~15 minutes of inactivity may take 30–60 seconds to wake up.

---

## ✨ Features

### 🛍️ Customer
- 🔎 Browse approved restaurants, search by name or cuisine, and filter by cuisine, veg-only, and open status
- 📍 **Location-based discovery:** pick a delivery area (Current Location, saved pinned address, or interactive map pin), filter by distance (`3 km`, `5 km`, `10 km`, `All`), sort by **Nearest**, and view distance badges (`X.X km`) and combined prep + travel ETAs
- 📋 View categorized menus, customer reviews, and ratings
- 🛒 Single-restaurant cart with conflict confirmation prompt and persistent totals
- 🗺️ Save delivery addresses with optional interactive **Leaflet + OpenStreetMap pin** and auto-filled street/city/pincode via reverse geocoding
- 📲 Checkout with **dynamic UPI QR Code** paid directly to the restaurant (`qrcode.react` + 12-digit UTR verification) or **💵 Cash on Delivery (COD)**
- 🔄 Switch between COD and UPI on newly placed orders, or cancel eligible COD orders within 5 minutes
- ⏱️ Track live order status in **real time via Firebase Cloud Firestore** (`Live` badge, with 30s fallback polling when disconnected)
- 🛵 **Live Delivery Map:** watch the assigned driver move in real time on an interactive Leaflet map with route polyline, remaining distance, ETA, `Driver Live` / `Signal Stale` / `Simulated` indicators, and relative update timestamps
- ⭐ Rate and review delivered orders (1–5 stars + optional comment)

### 👨‍🍳 Restaurant Partner
- 🏪 Create and manage restaurant profile, cuisines, prep time, open/closed status, **map location pin**, and **merchant UPI ID** (for receiving customer QR payments directly)
- 🍲 Add, edit, delete menu items and toggle item availability
- 🧾 View incoming orders queue in real time, accept or reject orders, and update kitchen status (`CONFIRMED` → `PREPARING` → `READY`)

### 🛵 Delivery Partner
- 🟢 **Online / Offline mode** with saved driver preferences and GPS or map-pinned location
- 🌊 **Smart Dispatch Modes:**
  - **Wave Dispatch** (default): Wave 1 (`3 km`, first 30s) → Wave 2 (`6 km`, 30–60s) → Open to All (60s+)
  - **Strict Radius Filter:** filter jobs within `3 km`, `5 km`, `10 km`, or `All`
- 🔔 **Zero-asset Pickup Alerts:** Web Audio 2-tone chime and native browser notifications when a new `READY` order enters range while online, plus `NEW` badges and Pass/Restore support
- 📏 View pickup distance, trip distance, wave label, and payment collection status (prepaid UPI vs. collect cash COD)
- 📦 Claim pickups atomically (`PICKED_UP`) and mark orders delivered (`DELIVERED`, auto-settling COD payments)
- 📡 **Live GPS Broadcasting:** stream real device GPS (`navigator.geolocation.watchPosition`, throttled at 8s / 15m) straight to Firestore, or use **Simulate Movement** on desktop to test live map tracking with zero backend hits

### 🛡️ Platform Admin
- 📊 View platform-wide metrics (users by role, approved/pending restaurants, order breakdown, and revenue)
- ✅ Filter/search all restaurants (including pending approval), review each restaurant's configured UPI ID, and **Approve** or **Suspend** them
- 🧾 Monitor all platform orders with status filtering

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **🖥️ Frontend** | React 19, Vite 8, React Router 7, Tailwind CSS 4, Lucide Icons, `leaflet` + `react-leaflet` (OpenStreetMap), `qrcode.react`, `firebase` (Auth & Firestore), native `fetch` |
| **⚙️ Backend** | Node.js, Express 5, Mongoose 9, MongoDB / MongoDB Atlas, `firebase-admin` (v14), `jsonwebtoken`, `bcryptjs`, `cors`, `dotenv`, `multer` *(installed)* |
| **🔥 Real-Time** | Firebase Cloud Firestore (`liveOrders` & `driverLocations`) + Firebase Custom Token Auth |
| **🗺️ Maps & Geo** | OpenStreetMap tiles, Leaflet, Nominatim reverse-geocoding proxy (cached in-memory), Haversine distance & MongoDB `2dsphere` index |
| **🧰 Tooling** | `nodemon`, `oxlint` |
| **☁️ Deployment** | Vercel (Frontend), Render (Backend), MongoDB Atlas (Database), Firebase (Real-Time) |

---

## 📁 Project Structure

```text
foodsy/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js                  # MongoDB connection helper
│   │   │   └── firebase.js            # Firebase Admin init, Custom Tokens, Firestore order mirror & driver location cleanup
│   │   ├── controllers/
│   │   │   ├── adminController.js
│   │   │   ├── authController.js
│   │   │   ├── geoController.js       # Nominatim reverse-geocoding proxy with in-memory cache
│   │   │   ├── menuController.js
│   │   │   ├── orderController.js
│   │   │   ├── restaurantController.js
│   │   │   └── reviewController.js
│   │   ├── middleware/
│   │   │   ├── authMiddleware.js
│   │   │   └── roleMiddleware.js
│   │   ├── models/
│   │   │   ├── geoPointSchema.js      # Reusable GeoJSON Point [lng, lat] sub-schema
│   │   │   ├── MenuItem.js
│   │   │   ├── Order.js
│   │   │   ├── PaymentIntent.js
│   │   │   ├── Restaurant.js          # Includes sparse 2dsphere location index & hidden upiId
│   │   │   ├── Review.js
│   │   │   └── User.js
│   │   ├── routes/
│   │   │   ├── adminRoutes.js
│   │   │   ├── authRoutes.js
│   │   │   ├── geoRoutes.js
│   │   │   ├── menuRoutes.js
│   │   │   ├── orderRoutes.js
│   │   │   ├── restaurantRoutes.js
│   │   │   └── reviewRoutes.js
│   │   ├── utils/
│   │   │   ├── geo.js                 # Coordinate validation, GeoJSON parsing & Haversine distance
│   │   │   └── orderState.js          # State machine transitions & server-side price calculator
│   │   ├── seed.js
│   │   └── server.js
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   └── api.js                 # fetch() wrapper & typed API helpers
│   │   ├── config/
│   │   │   └── firebase.js            # Firebase Web SDK init (Auth & Firestore)
│   │   ├── components/
│   │   │   ├── common/                # LocationPicker, Navbar, ProtectedRoute, StatusBadge
│   │   │   ├── customer/              # MenuItemCard, OrderTrackingMap, RestaurantCard, ReviewModal, UpiPaymentPanel
│   │   │   ├── delivery/              # DeliveryJobCard
│   │   │   └── restaurant/            # MenuForm, OrderCard
│   │   ├── context/
│   │   │   ├── AuthContext.jsx
│   │   │   ├── CartContext.jsx
│   │   │   └── FirebaseContext.jsx    # Custom Token sign-in & live readiness state
│   │   ├── hooks/
│   │   │   └── useDriverLocationBroadcast.js # Direct-to-Firestore GPS & desktop simulation hook
│   │   ├── pages/
│   │   │   ├── admin/                 # AdminDashboard
│   │   │   ├── auth/                  # LoginPage, RegisterPage
│   │   │   ├── customer/              # HomePage, RestaurantPage, CartPage, CheckoutPage, OrdersPage, TrackOrderPage, ProfilePage
│   │   │   ├── delivery/              # DeliveryDashboard
│   │   │   └── restaurant/            # RestaurantDashboard, ManageMenuPage, RestaurantSettingsPage
│   │   ├── utils/
│   │   │   ├── alerts.js              # Web Audio pickup chime & browser notification helpers
│   │   │   └── geo.js                 # Leaflet/GeoJSON conversion, geolocation, Haversine, bearing & ETA
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── vercel.json                    # SPA rewrite rule for React Router
│   └── package.json
├── .env.example
├── firestore.rules                    # Firestore Security Rules for liveOrders & driverLocations
├── FIRESTORE_LIVE_TRACKING_PLAN.md
├── GEMINI.md
├── ROADMAP.txt
├── SPEC.md
└── README.md
```

---

## 🚀 Getting Started

### 📋 Prerequisites
- Node.js (**v22 LTS recommended** — required by `firebase-admin` v14)
- MongoDB (local instance or MongoDB Atlas cluster)
- Firebase project with **Cloud Firestore** & **Authentication** enabled (enable one sign-in provider such as *Anonymous* so Custom Token auth is active) and [`firestore.rules`](firestore.rules) deployed

### 1. Clone the repository
```bash
git clone https://github.com/harsh-kakadiya1812/Foodsy.git
cd Foodsy
```

### 2. Configure environment variables
Create `backend/.env` and `frontend/.env` based on [`.env.example`](.env.example):

**`backend/.env`**
```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/foodsy?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_strong_secret
FRONTEND_URL=http://localhost:5173
# Optional locally if backend/firebase-service-account.json is present; required on Render
FIREBASE_SERVICE_ACCOUNT_JSON=
```

**`frontend/.env`**
```env
VITE_API_URL=http://localhost:5000/api
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_APP_ID=your_firebase_app_id
```

> 📲 **Note:** Each restaurant sets its own **merchant UPI ID** in `/restaurant/settings`, so no global merchant UPI ID env variable is required.
>
> 🔥 **Note:** For local development, place your Firebase Admin private key at `backend/firebase-service-account.json` (already ignored by `.gitignore`). On Render, paste its minified single-line JSON into `FIREBASE_SERVICE_ACCOUNT_JSON`.

### 3. Install dependencies
```bash
cd backend && npm install
cd ../frontend && npm install
```

### 4. Seed the database
Populates sample users (with Bengaluru map coordinates on saved addresses), 4 restaurants (3 approved, 1 pending admin approval — all with demo UPI IDs and coordinates), 13 menu items, 3 delivered orders, and 2 reviews:
```bash
cd backend
npm run seed
```

### 5. Run the application
Start the backend (port `5000`):
```bash
cd backend
npm run dev
```

In a separate terminal, start the frontend (Vite dev server):
```bash
cd frontend
npm run dev
```

---

## 🔑 Demo Accounts

| Role | Email | Password | Notes |
| :--- | :--- | :--- | :--- |
| 🛍️ `CUSTOMER` | `customer@foodsy.dev` | `password123` | Has 2 pinned Bengaluru addresses, 2 reviewed orders, and 1 unreviewed delivered order |
| 👨‍🍳 `RESTAURANT` | `restaurant1@foodsy.dev` | `password123` | Owns *Spice Route Kitchen* (`spiceroute@upi`) & *Green Bowl Express* (`greenbowl@upi`) |
| 👨‍🍳 `RESTAURANT` | `restaurant2@foodsy.dev` | `password123` | Owns *Napoli Woodfire Pizza* (`napolipizza@upi`) & *Bombay Burger Co.* (`bombayburger@upi`, pending approval) |
| 🛵 `DRIVER` | `driver@foodsy.dev` | `password123` | Delivery partner account (test live GPS or Simulate Movement on `PICKED_UP` orders) |
| 🛡️ `ADMIN` | `admin@foodsy.dev` | `123456` | Access `/admin` via the navbar or URL |

---

## 🔄 Order State Machine & Payments

- **Allowed Status Transitions** (`backend/src/utils/orderState.js`):
  `PENDING_PAYMENT` → `PLACED` → `CONFIRMED` → `PREPARING` → `READY` → `PICKED_UP` → `DELIVERED`
  *(Invalid jumps return `409 Conflict`. `CANCELLED` is only allowed before `PICKED_UP`, with a 5-minute window for customer-cancelled COD orders.)*
- **Server-Side Pricing:** Totals are always calculated on the server from MongoDB menu item prices:
  - 🛵 Delivery fee: `₹40` (free on orders `≥ ₹499`)
  - 🧾 Tax: `5%` GST
- **📲 Per-Restaurant UPI QR Flow:**
  - Restaurant partners configure their own `upiId` in `/restaurant/settings` (required when creating a restaurant, and shown to admins during approval).
  - `POST /api/orders/upi-intent` creates a 30-minute expiring `PaymentIntent` and returns a `upi://pay?...` URI using **that restaurant's `upiId` and `name`** (`pa` & `pn`), plus `payee: { name, upiId }` displayed below the QR code rendered with `qrcode.react`.
  - If a restaurant has not configured a `upiId`, initiating UPI payment (or switching COD → UPI) returns `400` and prompts the customer to use Cash on Delivery.
  - Submitting a unique 12-digit numeric UTR (`POST /api/orders/upi-intent/:id/confirm`) creates the order as `PLACED` and `PAID`.

---

## 🔥 Real-Time Sync & Live GPS Tracking (Firebase Firestore)

Foodsy uses a **hybrid MongoDB + Firebase** architecture so MongoDB stays the single source of truth while status updates and driver GPS ticks push instantly:

### Order Status Mirror (`liveOrders/{orderId}`)
1. Express validates every write (JWT, ownership, pricing, state machine, atomic driver claim) and saves it to **MongoDB Atlas**.
2. `syncOrderToFirestore` mirrors minimal, non-sensitive tracking data to **`liveOrders/{orderId}`**: `orderId`, `customerId`, `restaurantId`, `driverId`, `status`, `paymentStatus`, `restaurantLat`, `restaurantLng`, `customerLat`, `customerLng`, `readyAt`, and `updatedAt` (never `password` or `upiId`).
3. Logged-in clients fetch a **Firebase Custom Token** (`GET /api/auth/firebase-token`) carrying `{ role, restaurantIds }` claims and sign in with `signInWithCustomToken`.
4. `TrackOrderPage`, `OrdersPage`, `RestaurantDashboard`, `DeliveryDashboard`, and `AdminDashboard` listen with `onSnapshot` and re-fetch fresh data from Express whenever an order changes (with a `Live` / `Fallback` badge and 30s fallback polling only if disconnected).

### Direct-to-Firestore Driver Location (`driverLocations/{orderId}`)
1. While an order is `PICKED_UP`, the assigned driver streams `{ lat, lng, bearing, accuracy, isSimulated, updatedAt }` **directly to Firestore** via `useDriverLocationBroadcast` — zero Express API load during delivery.
2. On desktop without GPS movement, drivers can click **Simulate Movement** to smoothly interpolate from restaurant → customer every 3 seconds (clearly badged `Simulated` on the customer map).
3. `OrderTrackingMap` subscribes to `driverLocations/{orderId}` via `onSnapshot` and computes live remaining distance, ETA (~20 km/h urban average), and staleness (>60s).
4. When an order reaches `DELIVERED` or `CANCELLED`, the backend removes the ephemeral `driverLocations/{orderId}` document via `clearDriverLocation`.
5. [`firestore.rules`](firestore.rules) blocks all client writes to `liveOrders`, restricts `driverLocations` writes strictly to the assigned `DRIVER` while `status == 'PICKED_UP'` with coordinate/range/server-timestamp validation, and blocks client deletes.

---

## 🧭 Routes & API Reference

### 🖥️ Frontend Routes
| Route | Access | Purpose |
| :--- | :--- | :--- |
| `/` | Public | 🍽️ Home feed, search, cuisine/veg/open filters, delivery area picker & range filter |
| `/restaurants/:id` | Public | 🏪 Restaurant details, menu, customer reviews |
| `/cart` | Public | 🛒 Cart management (single-restaurant rule) |
| `/login`, `/register` | Public | 🔑 Authentication |
| `/checkout` | `CUSTOMER` | 📲 Address selection (with map pin), fee breakdown, UPI QR / COD |
| `/orders` | `CUSTOMER` | 🧾 Order history, payment switching, cancel, review |
| `/orders/:id` | `CUSTOMER` | ⏱️ Live order status tracker, real-time Leaflet delivery map & review |
| `/profile` | `CUSTOMER` | 📍 Profile & saved delivery addresses with interactive map pin picker |
| `/restaurant/dashboard` | `RESTAURANT` | 👨‍🍳 Incoming orders queue & kitchen transitions |
| `/restaurant/menu` | `RESTAURANT` | 🍲 Menu CRUD & availability toggles |
| `/restaurant/settings` | `RESTAURANT` | 🏪 Restaurant profile, map pin, merchant UPI ID & open/closed status |
| `/delivery` | `DRIVER` | 🛵 Online mode, wave/radius dispatch, pickup alerts, live GPS broadcast & delivery updates |
| `/admin` | `ADMIN` | 🛡️ Platform stats, restaurant approvals, UPI ID review & all orders |

### 🔌 Backend API Endpoints
| Group | Endpoint | Method(s) | Access |
| :--- | :--- | :--- | :--- |
| **💓 Health** | `/api/health` | `GET` | Public |
| **🔑 Auth** | `/api/auth/register`, `/api/auth/login` | `POST` | Public |
| **🔑 Auth** | `/api/auth/me` | `GET` | Authenticated |
| **🔥 Auth** | `/api/auth/firebase-token` | `GET` | Authenticated |
| **🔑 Auth** | `/api/auth/profile` | `PATCH` | Authenticated |
| **📍 Auth** | `/api/auth/addresses` | `POST` | Authenticated |
| **📍 Auth** | `/api/auth/addresses/:addressId` | `PATCH`, `DELETE` | Authenticated |
| **🗺️ Geo** | `/api/geo/reverse?lat=&lng=` | `GET` | Authenticated *(cached Nominatim proxy)* |
| **🏪 Restaurants** | `/api/restaurants` | `GET` | Public *(supports `search`, `cuisine`, `veg`, `isOpen`, `sort`, `lat`, `lng`, `maxDistanceKm`; excludes `upiId`)* |
| **🏪 Restaurants** | `/api/restaurants/:id` | `GET` | Public *(excludes `upiId`)* |
| **🏪 Restaurants** | `/api/restaurants/mine` | `GET` | `RESTAURANT` *(includes `upiId`)* |
| **🏪 Restaurants** | `/api/restaurants` | `POST` | `RESTAURANT` *(requires `upiId`)* |
| **🏪 Restaurants** | `/api/restaurants/:id` | `PATCH` | `RESTAURANT` (owner) |
| **🍲 Menu** | `/api/menu/:restaurantId` | `GET` | Public |
| **🍲 Menu** | `/api/menu/mine` | `GET` | `RESTAURANT` |
| **🍲 Menu** | `/api/menu/:restaurantId` | `POST` | `RESTAURANT` (owner) |
| **🍲 Menu** | `/api/menu/item/:itemId` | `PATCH`, `DELETE` | `RESTAURANT` (owner) |
| **🧾 Orders** | `/api/orders` | `POST` | `CUSTOMER` (COD) |
| **📲 Orders** | `/api/orders/upi-intent` | `POST` | `CUSTOMER` |
| **📲 Orders** | `/api/orders/upi-intent/:id/confirm` | `POST` | `CUSTOMER` |
| **🧾 Orders** | `/api/orders`, `/api/orders/:id` | `GET` | Role / owner checked |
| **💳 Orders** | `/api/orders/:id/payment` | `PATCH` | `CUSTOMER` (owner) |
| **🔄 Orders** | `/api/orders/:id/status` | `PATCH` | Role & state checked |
| **🛡️ Admin** | `/api/admin/stats` | `GET` | `ADMIN` |
| **🛡️ Admin** | `/api/admin/restaurants` | `GET` | `ADMIN` *(includes `upiId`)* |
| **🛡️ Admin** | `/api/admin/restaurants/:id/approve` | `PATCH` | `ADMIN` |
| **🛡️ Admin** | `/api/admin/orders` | `GET` | `ADMIN` |
| **⭐ Reviews** | `/api/reviews/restaurant/:restaurantId` | `GET` | Public |
| **⭐ Reviews** | `/api/reviews` | `POST` | `CUSTOMER` (delivered order, once) |

---

## 📜 Available Scripts

**Backend (`backend/`)**
- `npm run dev` — Start Express server with `nodemon`
- `npm start` — Start Express server with `node`
- `npm run seed` — Reset and seed sample data in MongoDB

**Frontend (`frontend/`)**
- `npm run dev` — Start Vite dev server
- `npm run build` — Build production bundle
- `npm run lint` — Run `oxlint`
- `npm run preview` — Preview production build locally

---

## ☁️ Deployment

Foodsy is deployed with a split frontend/backend setup:

1. **Database — MongoDB Atlas:** Allow network access (`0.0.0.0/0`) and include `/foodsy?retryWrites=true&w=majority` at the end of `MONGO_URI`.
2. **Firebase — Firestore Rules:** Publish [`firestore.rules`](firestore.rules) to your Firebase project so `liveOrders` and `driverLocations` access control is enforced.
3. **Backend — Render (Web Service):**
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Env Vars:** `MONGO_URI`, `JWT_SECRET`, `NODE_ENV=production`, `NODE_VERSION=22`, `FRONTEND_URL=https://foodsy-sepia.vercel.app`, `FIREBASE_SERVICE_ACCOUNT_JSON` (minified single-line JSON)
4. **Frontend — Vercel:**
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite` (`npm run build`, output `dist`)
   - **Env Vars:** `VITE_API_URL=https://foodsy-9i0n.onrender.com/api`, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`
   - [`frontend/vercel.json`](frontend/vercel.json) rewrites all paths to `/index.html` so refreshing nested React Router routes works without 404s.

---

## 🔒 Security Highlights
- Passwords hashed with `bcryptjs` and excluded from queries by default (`select: false`)
- Restaurant merchant `upiId` excluded from public APIs (`select: false`) and only returned to the owning partner, admins, or the authorized paying customer
- CORS origin allowlist controlled via `FRONTEND_URL` in `backend/src/server.js` (supports comma-separated origins + `http://localhost:5173`)
- JWT authentication (`authMiddleware`) and role enforcement (`roleMiddleware`)
- Strict ownership checks on restaurants, menu items, orders, addresses, and reviews
- Server-side price, delivery fee, and GST calculation with order item snapshots
- Reverse geocoding proxied through Express (`GET /api/geo/reverse`, authenticated) with coordinate validation, timeout, and caching
- Firestore Security Rules block client writes to `liveOrders`, validate `driverLocations` schema/bounds/`request.time`, restrict GPS writes to the assigned `DRIVER` while `PICKED_UP`, and block client deletes (never mirrors `password` or `upiId`)
- Never commit `.env` files or Firebase service account JSON keys (use `.env.example` as a template; `firebase-service-account*.json` is gitignored)

---

## 📚 Documentation
- [SPEC.md](SPEC.md) — Product & technical specification (data models, order state machine, UPI flow)
- [GEMINI.md](GEMINI.md) — Architecture guide, route status, conventions, and constraints
- [FIRESTORE_LIVE_TRACKING_PLAN.md](FIRESTORE_LIVE_TRACKING_PLAN.md) — Architecture plan for Firestore live driver GPS tracking & maps
- [firestore.rules](firestore.rules) — Cloud Firestore security rules for `liveOrders` and `driverLocations`

## 📄 License
ISC
