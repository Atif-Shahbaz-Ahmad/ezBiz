# ezBiz — Sprint 1 Handover (Foundation & Authentication)

## 1. Architecture Overview
- **Monorepo (`pnpm-workspace.yaml`):**
  - `shared/types` (`@ezbiz/types`): Shared TypeScript contracts (`User`, `AuthUser`, `RegisterRequest`, `LoginRequest`, `GoogleAuthRequest`, `AuthResponse`, `ApiResponse`, `ApiError`).
  - `backend/api` (`@ezbiz/api`): Express + TypeScript + Mongoose REST API.
  - `frontend/mobile` (`mobile`): Expo SDK 58 + React Native 0.88 + React 19.3 + Expo Router app.

## 2. Authentication & Session Design
- **Single JWT Access Token:** Issued on `POST /api/auth/register`, `POST /api/auth/login`, and `POST /api/auth/google`.
- **Client Storage:**
  - Native (iOS/Android): `expo-secure-store` (`SecureStore.setItemAsync` / `getItemAsync` / `deleteItemAsync`).
  - Web: `window.sessionStorage` with in-memory fallback.
- **Stateless JWT Logout:** `POST /api/auth/logout` returns a confirmation, and the mobile app clears the stored token and user state. **Note:** Stateless JWT logout clears the client session rather than performing server-side token revocation unless a token blocklist/revocation store is added in a future sprint.

## 3. PowerShell Setup & Run Commands

### Install dependencies
```powershell
pnpm install
```

### Start Backend API (`backend/api`)
1. Copy `backend/api/.env.example` to `backend/api/.env` and fill in `MONGODB_URI` and `JWT_SECRET`.
2. Run:
```powershell
cd backend\api
pnpm dev
```

### Run Backend Tests (`backend/api`)
```powershell
cd backend\api
pnpm test
```
By default, `vitest` uses `mongodb-memory-server` (600s `hookTimeout` for first-time binary download). To run against a dedicated test database instead, set `TEST_MONGODB_URI` in `backend/api/.env`.

### Start Mobile App (`frontend/mobile`)
1. Copy `frontend/mobile/.env.example` to `frontend/mobile/.env` and set `EXPO_PUBLIC_API_URL`.
2. Run:
```powershell
cd frontend\mobile
pnpm start
```
Or for web:
```powershell
cd frontend\mobile
pnpm web
```

## 4. API URLs & CORS Notes
- **Android Emulator:** `EXPO_PUBLIC_API_URL=http://10.0.2.2:5000/api`
- **iOS Simulator / Web:** `EXPO_PUBLIC_API_URL=http://localhost:5000/api`
- **Physical Device on LAN:** `EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:5000/api`
- **CORS:** Configure `CORS_ORIGINS` in `backend/api/.env` as a comma-separated list of allowed web origins (native mobile requests without an `Origin` header are permitted).

## 5. Online MongoDB Atlas Setup & Security
- Set `MONGODB_URI` in `backend/api/.env` (never commit `.env` or real credentials).
- Create a dedicated Atlas database user with least-privilege read/write access to the `ezbiz` database.
- Under **Network Access**, prefer adding your specific development IP address. If you temporarily allow `0.0.0.0/0` (e.g., for dynamic IPs or cloud testing), understand that it exposes the cluster endpoint to the public internet—always use a strong, unique database password and remove `0.0.0.0/0` when no longer needed.

## 6. Known Limitations (Sprint 1)
- **Google OAuth:** `POST /api/auth/google` and `GoogleSignInButton` are wired and configurable via `GOOGLE_CLIENT_ID` / `EXPO_PUBLIC_GOOGLE_CLIENT_ID`, but live Google Sign-In requires configuring real Google Cloud OAuth client IDs.
- **Forgot Password Email:** `POST /api/auth/forgot-password` and `POST /api/auth/reset-password` are implemented with 6-digit HMAC-hashed codes, 15-minute expiry, 5-attempt lockout, and JWT `tokenVersion` invalidation. Sending the email requires `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM` in `backend/api/.env` (otherwise returns `503 EMAIL_NOT_CONFIGURED`).
- **Sprint 2 & 3 Modules:** Home dashboard onboarding/quick actions/snapshots, Products, and Inventory tabs are Sprint 1 UI placeholders only.
