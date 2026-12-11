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
- Express.js *(planned)*
- TypeScript *(planned)*

### Database
- To be finalized

### Integrations
- WhatsApp integration
- Telegram Bot API for supplier notifications *(planned)*
- AI services for inventory insights *(planned)*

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

*Some directories represent the planned architecture and will be added as development progresses.*

## Getting Started

### Prerequisites

Make sure you have installed:

- Node.js (22.13 or newer)
- pnpm
- Git
- Expo Go (for testing on a physical device)

### 1. Clone the Repository

```bash
git clone https://github.com/Atif-Shahbaz-Ahmad/ezbiz.git
```

### 2. Navigate to the Mobile Application

```bash
cd ezbiz/frontend/mobile
```

### 3. Install Dependencies

```bash
pnpm install
```

### 4. Start the Development Server

```bash
pnpm exec expo start
```

To clear the Metro bundler cache:

```bash
pnpm exec expo start --clear
```

You can then:
- Press `w` to run the application in a web browser.
- Scan the QR code using Expo Go to run it on your mobile device.

## Development Workflow

The project follows a collaborative development approach using Git and GitHub.

1. Each team member works on an assigned feature or task.
2. Development takes place on individual branches.
3. Completed changes are submitted through Pull Requests.
4. Changes are reviewed and merged into the main branch.
5. Features are integrated and tested incrementally.

### Branch Naming Convention

```text
main
develop
feature/dashboard
feature/inventory
feature/voice-assistant
feature/whatsapp-orders
feature/backend-api
```

## Project Goals

- Digitize everyday operations of small local businesses.
- Reduce manual inventory tracking and record-keeping.
- Minimize stock shortages through intelligent monitoring.
- Make business management easier through voice-based interaction.
- Improve communication between shopkeepers, customers, and suppliers.
- Introduce affordable AI-powered tools to local businesses.

## Project Status

**Currently in Development – Final Year Project (FYP)**

The project is being developed incrementally, beginning with the mobile application foundation and core business management features.

## Future Enhancements

- Advanced AI-based demand forecasting.
- Improved business analytics and reporting.
- Offline-first functionality.
- Additional regional language support, including Punjabi, Pashto, and Sindhi.
- Expanded payment and business integrations.

## Team

Developed as a Final Year Project by a team of three students at the **University of Central Punjab (UCP), Lahore, Pakistan**.

## License

This project is currently developed for academic purposes. Licensing and distribution terms will be determined by the project team.
