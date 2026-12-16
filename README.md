# ezBiz Mobile Starter

A shared React Native + Expo starter for the ezBiz FYP.

## Current starter features

- ezBiz Growth Arrow-inspired branding (navy, green, white)
- Expo Router navigation
- Dashboard starter screen
- Products, Inventory, Orders and More tabs
- Reusable UI components
- Mock data only (no real backend or authentication yet)
- Login and signup starter screens

## Requirements

- Node.js LTS
- npm
- Expo Go on a physical phone, or Android Studio emulator

## Run locally

```bash
npm install
npx expo install --fix
npx expo start
```

Scan the QR code using Expo Go, or press `a` to open an Android emulator.

If dependency versions are adjusted by `npx expo install --fix`, commit the updated `package-lock.json` so all teammates use the same resolved dependencies.

## Important

This is the UI and navigation foundation, not a completed authentication/backend implementation.
The dashboard figures and product list are mock data. Do not use them as real business records.

Before Sprint 1 development, the team must agree whether authentication/database will use Supabase or a custom Node.js API with MongoDB. Do not implement two competing authentication systems.

## Suggested team workflow

1. One person creates this repository and pushes the starter to `main`.
2. Everyone clones the repository.
3. Each person creates a feature branch from the latest `main`.
4. Work in assigned folders/modules and open pull requests.
5. Review and test pull requests before merging to `main`.

Example:

```bash
git clone https://github.com/YOUR-ORG/ezbiz-mobile.git
cd ezbiz-mobile
npm install
git checkout -b feature/member-name-sprint-1
```

Keep `main` stable. Do not push unfinished work directly to `main`.

## Suggested ownership

- Backend/auth member: later owns API/backend repository or `backend/` workspace.
- Mobile UI member: `app/` and `src/components/`.
- Integration/testing member: `src/services/`, validation, integration and tests.

The exact ownership can change by sprint. Agree on API contracts before connecting frontend and backend.

## Suggested next steps

- Sprint 1: authentication screens, auth provider, API integration, protected routes and tests.
- Sprint 2: business onboarding and product CRUD.
- Sprint 3: inventory, low-stock alerts and customer management.
