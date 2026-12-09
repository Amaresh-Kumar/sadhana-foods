# Sadhana Foods – Expo Mobile App

A polished React Native / Expo starter app for Sadhana Foods with customer ordering and an operations/admin dashboard.

## Included features

### Customer app
- Sadhana Foods branded home screen and store open/closed indicator
- Browse the supplied menu, category filters, search
- Add/remove dishes, cart quantity controls and total calculation
- Customer name/mobile capture, dine-in or takeaway selection
- Place order and view order status
- Ownly online ordering link (Ownly URL provided by the business)

### Admin / business dashboard
- Switch Customer/Admin mode using the top-right toggle (demo access; no authentication yet)
- Dashboard cards: order count, revenue, menu count, cart sessions
- Toggle store accepting-orders state
- Toggle menu availability / sold-out status
- View incoming customer orders and update status: Received, Preparing, Ready, Completed, Cancelled
- Local persistence via AsyncStorage (data persists on the same device)

### Current menu
Hyderabadi Dum Biryani, Chicken Kabab, Chicken Curry, Egg Curry, Tandoori Chicken, Tandoori Roti, Chicken Fried Rice, Egg Fried Rice, Chilli Gobi, Chicken Noodles, Egg Noodles. Initial prices are sample values and can be adjusted in source.

## Run locally

1. Install Node.js LTS and Android Studio (Android SDK + emulator) or Expo Go on a phone.
2. In this project folder:
   ```bash
   npm install
   npx expo start
   ```
3. Scan the QR using Expo Go, or press `a` to launch an Android emulator.

## Create an installable Android APK (EAS cloud build)

APK build requires an Expo account and EAS cloud build. From this folder:

```bash
npm install
npx eas-cli login
npx eas-cli build:configure
npx eas-cli build -p android --profile preview
```

The `preview` profile in `eas.json` requests an APK (internal distribution). EAS will provide a download URL after the cloud build completes. You can then install that APK on Android devices.

## Important production notes

- This is a functioning UI prototype with device-local data. Multiple staff/customer phones do **not** share orders yet.
- Production rollout should add a secured API (Node.js/Express), database (PostgreSQL/MySQL), customer/admin authentication and role permissions, server-side pricing/order validation, payment gateway, push notifications, order receipts, backups, audit logs, and deployment.
- Demo admin switch is intentionally not secured. Do not use for live business operations before backend/authentication work.
- Online Ownly ordering opens the supplied Ownly brand page; payment is handled outside this app.
