# ezBiz – Smart Business Management System

**Simplifying Business. Empowering Shopkeepers.**

ezBiz is an AI-powered business management application designed to help small and local businesses manage their daily operations efficiently. It aims to simplify inventory management, sales tracking, customer orders, and supplier communication through an accessible mobile application.

The platform focuses on local shopkeepers in Pakistan, particularly grocery stores, hardware shops, and garment shops, including business owners who may have limited experience with digital tools.

## Key Features

- **Smart Inventory Management:** Manage products, monitor stock levels, and track inventory.
- **AI-Powered Insights:** Provide intelligent inventory suggestions and business insights.
- **Voice Commands:** Simplify everyday operations through voice-based interaction.
- **Low-Stock Notifications:** Automatically identify products that reach their minimum stock levels.
- **Supplier Management:** Manage supplier information and automate reorder notifications.
- **WhatsApp Ordering:** Enable customers to place orders through WhatsApp integration.
- **Sales Management:** Record and monitor daily sales and business transactions.
- **Online Payments:** Support digital payment workflows.
- **Multilingual Interface:** Initial support for Urdu and English.

## Target Users

ezBiz is designed primarily for:

- Grocery store owners
- Hardware shop owners
- Garment shop owners

The goal is to make digital business management accessible to small business owners through a simple and user-friendly experience.

## Technology Stack

### Frontend

- React Native
- Expo SDK 58
- TypeScript
- Expo Router
- React Native Reanimated

### Backend

- Node.js
- Express.js _(planned)_
- TypeScript _(planned)_

### Database

- To be finalized

### Integrations

- WhatsApp integration
- Telegram Bot API for supplier notifications _(planned)_
- AI services for inventory insights _(planned)_

> The technology stack and integrations may evolve during development.

## Project Structure

```text
ezbiz/
│
├── frontend/
│   └── mobile/
│       ├── src/
│       │   ├── app/
│       │   ├── components/
│       │   ├── constants/
│       │   ├── hooks/
│       │   ├── services/
│       │   └── types/
│       ├── assets/
│       ├── package.json
│       └── tsconfig.json
│
├── backend/
│   └── api/
│       ├── src/
│       │   ├── config/
│       │   ├── controllers/
│       │   ├── middleware/
│       │   ├── models/
│       │   ├── routes/
│       │   ├── services/
│       │   └── utils/
│       └── package.json
│
├── shared/
│   └── types/
│
├── docs/
│
├── README.md
└── .gitignore
```
