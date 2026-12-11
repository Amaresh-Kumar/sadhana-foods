# Sadhana Foods

Full-stack restaurant storefront, direct online ordering system, diner guestbook, and kitchen operations dashboard for **Sadhana Foods** — a South & North Indian kitchen located in **Doddathoguru, Electronic City Phase 1, Bengaluru**.

Built with **React 19**, **TypeScript**, **Tailwind CSS v4**, **Vite**, and an **Express** backend with JSON file persistence (`.data/`).

---

## Features

### Customer Storefront
- **Official Printed Menu & Interactive Catalog**: 17 dishes across 6 categories (**Biryani**, **Tandoori**, **Starters**, **Breads**, **Curries**, and **Rice & Noodles**) with INR (`₹`) pricing, dietary indicators (`Veg`, `Egg`, `Non-Veg`), spice levels, prep times, and distinct dish photography.
- **Printed Menu Lightbox**: View, zoom, and download the official Sadhana Foods printed menu card directly from the storefront.
- **Dish Detail Modal & Slide-Over Order Bag**: Inspect dish descriptions, adjust quantities, choose **Takeaway** or **Dine-in**, add kitchen notes, and submit orders directly to the kitchen.
- **Delivery Partner Links**: Direct ordering links for **Ownly** (zero-commission storefront), **Swiggy**, and **Zomato** across the hero, delivery/visit section, dish modal, order bag, and footer.
- **Customer Testimonials & Ratings**: Diners can view the overall rating average, 5★–1★ rating distribution, filter testimonials by dish, and submit new 1–5 star dish reviews (`Dine-in`, `Takeaway`, or `Delivery`). Signed-in customers receive a `Verified diner` indicator automatically.
- **Customer Accounts & Order Tracking (`/orders`)**: Customers can register or sign in (phone/email + password) to place orders and track live kitchen status updates (`Received` → `Preparing` → `Ready` → `Completed`) with print-friendly receipts.

### Kitchen Operations Dashboard (`/admin`)
- **Hidden Admin Route**: Not exposed in the public top navigation bar; accessible at `/admin` (or via the subtle footer Staff link).
- **First-Run Setup or Env Credentials**: Supports claiming the initial admin account on first visit when `ADMIN_EMAIL` / `ADMIN_PASSCODE` are not set, or authenticating against configured environment credentials.
- **Order Queue Management**: Filter orders (`All`, `Active`, or by status), update kitchen status in real time, and remove cancelled/test orders.
- **Menu Control**: Toggle dish availability (`Available` / `Sold out`), inline-edit INR prices, add/edit/remove dishes, or restore the default 17-item menu.
- **Review Moderation**: Inspect diner testimonials and remove inappropriate entries with inline two-step confirmation.
- **Store Settings**: Toggle `Store Open / Closed`, update phone number, address, hours, hero copy, and Ownly / Swiggy / Zomato URLs.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React
- **Backend**: Node.js, Express 4, Zod validation, `jsonwebtoken`
- **Security**: `crypto.scryptSync` password hashing with timing-safe verification, Bearer token sessions held in browser memory (not `localStorage`), server-side role scoping (`customer` vs `admin`), and in-memory rate limiting on authentication and review endpoints
- **Persistence**: Atomic JSON storage under `.data/sadhana-foods-state.json` and `.data/sadhana-auth.json`
- **Mobile Wrapper**: Capacitor Android configuration (`capacitor.config.ts`, `android/`)

---

## Project Structure

```text
├── server.ts                  # Express API server + Vite dev middleware / static serving
├── src/
│   ├── App.tsx                # Main SPA shell, routing (/ , /orders, /admin), and state sync
│   ├── components/
│   │   ├── TopBar.tsx         # Brand header, navigation, customer sign-in, and bag trigger
│   │   ├── StorefrontHero.tsx # Storefront hero, live open status, and delivery platform CTAs
│   │   ├── MenuCatalogSection.tsx
│   │   ├── MenuCardLightbox.tsx
│   │   ├── DishDetailModal.tsx
│   │   ├── DishImage.tsx
│   │   ├── DietaryMark.tsx
│   │   ├── ReviewsSection.tsx # Rating summary, dish filter, review composer, testimonials grid
│   │   ├── OwnlyAndVisitSection.tsx
│   │   ├── CartDrawer.tsx     # Slide-over order bag and checkout form
│   │   ├── OrdersView.tsx     # Customer order history and live status tracking
│   │   ├── CustomerAuthModal.tsx
│   │   ├── AdminLoginView.tsx
│   │   ├── AdminDashboard.tsx # Orders, Menu, Reviews, and Store Info tabs
│   │   └── SiteFooter.tsx
│   ├── data/defaultSadhana.ts # Default settings, 17 official menu items, starter reviews
│   ├── lib/
│   │   ├── dishImages.ts      # 1:1 dish photo asset mapping
│   │   └── sadhanaApi.ts      # Typed API client & public state/cart local caching
│   └── types/sadhana.ts       # Shared TypeScript interfaces
├── public/                    # Brand logo, dish imagery, printed menu image, favicon
├── scripts/                   # App icon generation utilities
├── capacitor.config.ts        # Capacitor configuration (com.sadhanafoods.app)
└── .env.example               # Environment variable template
```

---

## Getting Started

### Prerequisites
- Node.js 20+ and npm

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env` if needed:
```bash
cp .env.example .env
```

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | Server port (defaults to `3000`) |
| `APP_URL` | No | Public URL where the app is hosted |
| `ADMIN_EMAIL` | No | Pre-configured Kitchen Admin email (if omitted, first admin can be set up via `/admin`) |
| `ADMIN_PASSCODE` | No | Pre-configured Kitchen Admin password (minimum 6 characters) |
| `SESSION_SECRET` / `JWT_SECRET` | Recommended in prod | Secret used to sign JWT session tokens (falls back to a random per-boot secret in dev) |
| `VITE_API_URL` | No | Optional backend base URL when building a standalone mobile client |
| `VITE_GOOGLE_MAPS_API_KEY` | No | Optional Google Maps Platform key |

### 3. Run in development
```bash
npm run dev
```
The Express + Vite app starts on `http://localhost:3000`.

### 4. Type-check and build for production
```bash
npm run lint
npm run build
npm start
```

### 5. Deploy on Render
This repository includes a `render.yaml` Blueprint ready for Render:
1. Push your repository to GitHub (`https://github.com/Amaresh-Kumar`).
2. Open [Render Dashboard](https://dashboard.render.com) → **New +** → **Blueprint** (or **Web Service**).
3. Connect the GitHub repository (`buildCommand`: `npm install && npm run build`, `startCommand`: `npm start`, `healthCheckPath`: `/api/health`).
4. Set `ADMIN_EMAIL` and `ADMIN_PASSCODE` in Render Environment Variables (or leave them unset to configure the admin account on first visit to `/admin`).
5. Click **Deploy** — Render automatically provisions `PORT` and `SESSION_SECRET`. *(Note: On Render's free tier, local `.data/` JSON state resets on service restarts; attach a Render Persistent Disk mounted at `/opt/render/project/src/.data` if you want persistent disk storage across deploys.)*

Live Render deployment: `https://sadhana-foods-web.onrender.com`

### 6. Android Mobile App (Capacitor APK)
Sadhana Foods (Doddathoguru, Electronic City Phase 1, Bengaluru) is also packaged as an Android mobile app (`com.sadhanafoods.app`) using Capacitor (`capacitor.config.ts`, `android/`):
- **GitHub Actions APK Build**: Every push to `main` runs `.github/workflows/build-apk.yml` and uploads the `sadhana-foods-debug-apk` artifact (`app-debug.apk`) pre-configured with `VITE_API_URL=https://sadhana-foods-web.onrender.com`.
- **Build Locally**:
  ```bash
  VITE_API_URL=https://sadhana-foods-web.onrender.com npm run build
  npx cap sync android
  cd android && ./gradlew assembleDebug
  ```
  The generated APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

---

## API Overview

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Service health check |
| `GET` | `/api/auth/status` | Public / Optional Bearer | Current session info and whether admin is configured |
| `POST` | `/api/auth/customer/register` | Public (rate-limited) | Register a customer account |
| `POST` | `/api/auth/customer/login` | Public (rate-limited) | Sign in as a customer |
| `POST` | `/api/auth/admin/setup` | Public (first-run only) | Claim initial Kitchen Admin credentials |
| `POST` | `/api/auth/admin/login` | Public (rate-limited) | Sign in as Kitchen Admin |
| `GET` | `/api/state` | Role-scoped | Menu, reviews, store settings, and scoped orders |
| `POST` | `/api/orders` | Customer / Admin | Place a takeaway or dine-in order (prices computed server-side) |
| `PATCH` | `/api/orders/:id/status` | Admin | Update order kitchen status |
| `DELETE` | `/api/orders/:id` | Admin | Remove an order |
| `POST` | `/api/menu` | Admin | Add a new dish |
| `PATCH` | `/api/menu/:id` | Admin | Update dish details, price, or availability |
| `DELETE` | `/api/menu/:id` | Admin | Delete a dish |
| `POST` | `/api/menu/reset` | Admin | Restore default 17-item Sadhana Foods menu |
| `POST` | `/api/reviews` | Public / Optional Bearer | Post a diner rating & testimonial |
| `DELETE` | `/api/reviews/:id` | Admin | Remove a diner review |
| `PATCH` | `/api/settings` | Admin | Update store hours, contact info, and delivery URLs |

---

## Kitchen Location

- **Address**: Govindaraju Building, near Icon School of Excellence, Doddathoguru, Electronic City, Bengaluru
- **Hours**: Open daily · 11:30 AM – 10:30 PM
- **Phone**: `8073 978 595`
