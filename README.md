# 🍽️ Foodsy

**Foodsy** is a full-stack, multi-role food delivery web application, built with the **MERN Stack** (MongoDB, Express.js, React with Vite, and Node.js).

It connects **Customers**, **Restaurant Partners**, **Delivery Partners**, and **Platform Admins** with role-based dashboards, server-side pricing, a strict order state machine, live order tracking, **per-restaurant UPI QR Code** & **Cash on Delivery (COD)** payments, and customer reviews.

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
- 📋 View categorized menus, customer reviews, and ratings
- 🛒 Single-restaurant cart with conflict confirmation prompt and persistent totals
- 📍 Manage profile details and saved delivery addresses
- 📲 Checkout with **dynamic UPI QR Code** paid directly to the restaurant (`qrcode.react` + 12-digit UTR verification) or **💵 Cash on Delivery (COD)**
- 🔄 Switch between COD and UPI on newly placed orders, or cancel eligible COD orders within 5 minutes
- ⏱️ Track live order status (auto-polling every 5 seconds)
- ⭐ Rate and review delivered orders (1–5 stars + optional comment)

### 👨‍🍳 Restaurant Partner
- 🏪 Create and manage restaurant profile, cuisines, prep time, open/closed status, and **merchant UPI ID** (for receiving customer QR payments directly)
- 🍲 Add, edit, delete menu items and toggle item availability
- 🧾 View incoming orders queue, accept or reject orders, and update kitchen status (`CONFIRMED` → `PREPARING` → `READY`)

### 🛵 Delivery Partner
- 📦 View available `READY` orders and assigned deliveries
- 🚚 Claim pickup (`PICKED_UP`) and mark orders delivered (`DELIVERED`, auto-settling COD payments)

### 🛡️ Platform Admin
- 📊 View platform-wide metrics (users by role, approved/pending restaurants, order breakdown, and revenue)
- ✅ Filter/search all restaurants (including pending approval), review each restaurant's configured UPI ID, and **Approve** or **Suspend** them
- 🧾 Monitor all platform orders with status filtering

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **🖥️ Frontend** | React 19, Vite 8, React Router 7, Tailwind CSS 4, Lucide Icons, `qrcode.react`, native `fetch` |
| **⚙️ Backend** | Node.js, Express 5, Mongoose 9, MongoDB / MongoDB Atlas, `jsonwebtoken`, `bcryptjs`, `cors`, `dotenv`, `multer` |
| **🧰 Tooling** | `nodemon`, `oxlint` |
| **☁️ Deployment** | Vercel (Frontend), Render (Backend), MongoDB Atlas (Database) |

---

## 📁 Project Structure

```text
foodsy/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js
│   │   ├── controllers/
│   │   │   ├── adminController.js
│   │   │   ├── authController.js
│   │   │   ├── menuController.js
│   │   │   ├── orderController.js
│   │   │   ├── restaurantController.js
│   │   │   └── reviewController.js
│   │   ├── middleware/
│   │   │   ├── authMiddleware.js
│   │   │   └── roleMiddleware.js
│   │   ├── models/
│   │   │   ├── MenuItem.js
│   │   │   ├── Order.js
│   │   │   ├── PaymentIntent.js
│   │   │   ├── Restaurant.js
│   │   │   ├── Review.js
│   │   │   └── User.js
│   │   ├── routes/
│   │   │   ├── adminRoutes.js
│   │   │   ├── authRoutes.js
│   │   │   ├── menuRoutes.js
│   │   │   ├── orderRoutes.js
│   │   │   ├── restaurantRoutes.js
│   │   │   └── reviewRoutes.js
│   │   ├── utils/
│   │   │   └── orderState.js
│   │   ├── seed.js
│   │   └── server.js
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   └── api.js
│   │   ├── components/
│   │   │   ├── common/          # Navbar, ProtectedRoute, StatusBadge
│   │   │   ├── customer/        # RestaurantCard, MenuItemCard, UpiPaymentPanel, ReviewModal
│   │   │   ├── delivery/        # DeliveryJobCard
│   │   │   └── restaurant/      # MenuForm, OrderCard
│   │   ├── context/
│   │   │   ├── AuthContext.jsx
│   │   │   └── CartContext.jsx
│   │   ├── pages/
│   │   │   ├── admin/           # AdminDashboard
│   │   │   ├── auth/            # LoginPage, RegisterPage
│   │   │   ├── customer/        # HomePage, RestaurantPage, CartPage, CheckoutPage, OrdersPage, TrackOrderPage, ProfilePage
│   │   │   ├── delivery/        # DeliveryDashboard
│   │   │   └── restaurant/      # RestaurantDashboard, ManageMenuPage, RestaurantSettingsPage
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── vercel.json              # SPA rewrite rule for React Router
│   └── package.json
├── .env.example
├── GEMINI.md
├── SPEC.md
└── README.md
```

---

## 🚀 Getting Started

### 📋 Prerequisites
- Node.js (v20+ / v22 LTS recommended)
- MongoDB (local instance or MongoDB Atlas cluster)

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
```

**`frontend/.env`**
```env
VITE_API_URL=http://localhost:5000/api
```

> 📲 **Note:** Each restaurant sets its own **merchant UPI ID** in `/restaurant/settings`, so no global merchant UPI ID env variable is required.

### 3. Install dependencies
```bash
cd backend && npm install
cd ../frontend && npm install
```

### 4. Seed the database
Populates sample users, 4 restaurants (3 approved, 1 pending admin approval, all with demo UPI IDs), 13 menu items, 3 delivered orders, and 2 reviews:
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
| 🛍️ `CUSTOMER` | `customer@foodsy.dev` | `password123` | Has 2 saved addresses, 2 reviewed orders, and 1 unreviewed delivered order |
| 👨‍🍳 `RESTAURANT` | `restaurant1@foodsy.dev` | `password123` | Owns *Spice Route Kitchen* (`spiceroute@upi`) & *Green Bowl Express* (`greenbowl@upi`) |
| 👨‍🍳 `RESTAURANT` | `restaurant2@foodsy.dev` | `password123` | Owns *Napoli Woodfire Pizza* (`napolipizza@upi`) & *Bombay Burger Co.* (`bombayburger@upi`, pending approval) |
| 🛵 `DRIVER` | `driver@foodsy.dev` | `password123` | Delivery partner account |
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

## 🧭 Routes & API Reference

### 🖥️ Frontend Routes
| Route | Access | Purpose |
| :--- | :--- | :--- |
| `/` | Public | 🍽️ Home feed, search, cuisine/veg filters |
| `/restaurants/:id` | Public | 🏪 Restaurant details, menu, customer reviews |
| `/cart` | Public | 🛒 Cart management (single-restaurant rule) |
| `/login`, `/register` | Public | 🔑 Authentication |
| `/checkout` | `CUSTOMER` | 📲 Address selection, fee breakdown, UPI QR / COD |
| `/orders` | `CUSTOMER` | 🧾 Order history, payment switching, cancel, review |
| `/orders/:id` | `CUSTOMER` | ⏱️ Live order status tracker (5s polling) & review |
| `/profile` | `CUSTOMER` | 📍 Profile & saved delivery addresses |
| `/restaurant/dashboard` | `RESTAURANT` | 👨‍🍳 Incoming orders queue & kitchen transitions |
| `/restaurant/menu` | `RESTAURANT` | 🍲 Menu CRUD & availability toggles |
| `/restaurant/settings` | `RESTAURANT` | 🏪 Restaurant profile, merchant UPI ID & open/closed status |
| `/delivery` | `DRIVER` | 🛵 Claim `READY` jobs & update delivery status |
| `/admin` | `ADMIN` | 🛡️ Platform stats, restaurant approvals, UPI ID review & all orders |

### 🔌 Backend API Endpoints
| Group | Endpoint | Method(s) | Access |
| :--- | :--- | :--- | :--- |
| **💓 Health** | `/api/health` | `GET` | Public |
| **🔑 Auth** | `/api/auth/register`, `/api/auth/login` | `POST` | Public |
| **🔑 Auth** | `/api/auth/me` | `GET` | Authenticated |
| **🔑 Auth** | `/api/auth/profile` | `PATCH` | Authenticated |
| **📍 Auth** | `/api/auth/addresses` | `POST` | Authenticated |
| **📍 Auth** | `/api/auth/addresses/:addressId` | `PATCH`, `DELETE` | Authenticated |
| **🏪 Restaurants** | `/api/restaurants`, `/api/restaurants/:id` | `GET` | Public *(excludes `upiId`)* |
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
2. **Backend — Render (Web Service):**
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Env Vars:** `MONGO_URI`, `JWT_SECRET`, `NODE_ENV=production`, `NODE_VERSION=22`, `FRONTEND_URL=https://foodsy-sepia.vercel.app`
3. **Frontend — Vercel:**
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite` (`npm run build`, output `dist`)
   - **Env Var:** `VITE_API_URL=https://foodsy-9i0n.onrender.com/api`
   - [`frontend/vercel.json`](frontend/vercel.json) rewrites all paths to `/index.html` so refreshing nested React Router routes works without 404s.

---

## 🔒 Security Highlights
- Passwords hashed with `bcryptjs` and excluded from queries by default (`select: false`)
- Restaurant merchant `upiId` excluded from public APIs (`select: false`) and only returned to the owning partner, admins, or the authorized paying customer
- CORS origin allowlist controlled via `FRONTEND_URL` in `backend/src/server.js` (supports comma-separated origins + `http://localhost:5173`)
- JWT authentication (`authMiddleware`) and role enforcement (`roleMiddleware`)
- Strict ownership checks on restaurants, menu items, orders, addresses, and reviews
- Server-side price, delivery fee, and GST calculation with order item snapshots
- Never commit `.env` files (use `.env.example` as a template)

---

## 📚 Documentation
- [SPEC.md](SPEC.md) — Product & technical specification (data models, order state machine, UPI flow)
- [GEMINI.md](GEMINI.md) — Architecture guide, route status, conventions, and constraints

## 📄 License
ISC
