# NovaMobiles | Backend

REST API for NovaMobiles, an individual MERN stack e-commerce portfolio project. The backend manages authentication, product inventory, orders, customer reviews and transactional emails.

[![Live API](https://img.shields.io/badge/API-Live-16a34a)](https://novamobiles-backend.onrender.com/api/health) ![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs) ![Express](https://img.shields.io/badge/Express-5-555555?logo=express) ![Docker](https://img.shields.io/badge/Docker-Enabled-2496ED?logo=docker)

**[Live storefront](https://novamobiles.vercel.app) · [Frontend repository](https://github.com/neuralstackdev0216/cbc-frontend) · [API health check](https://novamobiles-backend.onrender.com/api/health)**

## Core features

- JWT authentication, bcrypt password hashing and role-based authorization.
- Google ID token verification and email OTP password recovery.
- Product CRUD, search and inventory management.
- Server-side order pricing, transactional stock updates and idempotent order creation.
- Order status management and manual Cash on Delivery payment confirmation.
- Verified-purchase reviews, rating aggregation and administrator moderation.
- User profile updates and administrator account blocking.
- Transactional emails through the Brevo HTTPS API, including PDF invoices generated with PDFKit.
- Helmet security headers, origin-restricted CORS, authentication rate limits, health checks and graceful shutdown.

## Technology stack

| Technology | Purpose |
| --- | --- |
| Node.js 22, Express 5 | REST API runtime and framework |
| MongoDB Atlas, Mongoose | Cloud database and data models |
| JWT, bcrypt | Authentication and password hashing |
| Google Auth Library | Google ID token verification |
| Helmet, CORS, Express Rate Limit | API security controls |
| Brevo API, native fetch | Transactional email delivery |
| PDFKit | PDF invoice generation |
| Docker, Render | Containerized deployment |

## Architecture

```mermaid
flowchart TD
    A[React frontend / Vercel] -->|HTTPS REST API| B[Express / Render Docker container]
    B --> C[Authentication and controllers]
    C --> D[(MongoDB Atlas)]
    C --> E[Google token verification]
    C --> F[Email utility / Brevo API]
    C --> G[PDFKit invoice generation]
    G --> F
```

## Project structure

```text
backend/
├── controllers/     # Request handlers and business logic
├── middleware/      # Authentication and rate limiting
├── models/          # Mongoose schemas
├── routes/          # REST API routes
├── utils/           # Email and invoice utilities
├── index.js         # Server entry point
├── Dockerfile
├── .env.example
└── package.json
```

## Getting started

### Prerequisites

- Git, Node.js 22.12+ and npm
- MongoDB Atlas or another transaction-capable MongoDB replica set
- Google OAuth web client (for Google sign-in)
- Brevo API key and verified sender (for email features)

```bash
git clone https://github.com/neuralstackdev0216/cbc-backend.git
cd cbc-backend
npm ci
```

Copy `.env.example` to `.env` and configure the following variables. Add the Brevo key if it is not already listed in the example file.

```dotenv
NODE_ENV=development
PORT=5000
MONGODB_URL=your_mongodb_connection_string
SECRET_KEY=your_secure_jwt_signing_secret
FRONTEND_URL=http://localhost:5173
GOOGLE_CLIENT_ID=your_google_web_client_id
EMAIL_USER=your_verified_sender_email
SHOP_NAME=NovaMobiles
ADMIN_EMAIL=your_admin_email
BREVO_API_KEY=your_brevo_api_key
```

`EMAIL_PASS` is a legacy Gmail SMTP setting and is not needed by the Brevo mailer. Never commit actual credentials. Configure administrator access through the application's authorized account provisioning process; do not expose admin credentials in documentation.

```bash
npm run dev
```

The API runs at http://localhost:5000. Use `npm start` to run without watch mode.

## API reference

All paths below are relative to the backend base URL. Protected endpoints require `Authorization: Bearer <token>`. Admin operations require an administrator account.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Database and server health |
| GET | `/api/products` | List products |
| GET | `/api/products/:productId` | Product details |
| GET | `/api/products/search/:searchQuery` | Search products |
| POST | `/api/products` | Create product (admin) |
| PUT / DELETE | `/api/products/:productId` | Update / delete product (admin) |
| POST | `/api/users` | Register |
| POST | `/api/users/login` | Email/password login |
| POST | `/api/users/google` | Google login |
| POST | `/api/users/send-otp` | Request password reset OTP |
| POST | `/api/users/reset-password` | Reset password |
| GET | `/api/users` | Current user |
| PATCH | `/api/users/profile` | Update profile |
| PATCH | `/api/users/change-password` | Change password |
| GET | `/api/users/all` | List users (admin) |
| PUT | `/api/users/block/:email` | Manage blocking (admin) |
| POST | `/api/orders` | Create order |
| GET | `/api/orders` | Retrieve authorized orders |
| PUT | `/api/orders/:orderId/:status` | Update status (admin) |
| PUT | `/api/orders/:orderId/payment` | Confirm COD payment (admin) |
| GET | `/api/reviews/product/:productId` | Public product reviews |
| GET | `/api/reviews/my/:productId` | Current customer's review |
| PUT | `/api/reviews/product/:productId` | Create/update eligible review |
| GET | `/api/reviews/all` | List reviews (admin) |
| DELETE | `/api/reviews/:id` | Delete authorized review |

## Docker

```bash
docker build -t novamobiles-backend .
docker run --rm -p 5000:5000 --env-file .env novamobiles-backend
```

The Dockerfile installs production dependencies and starts the Express server using `npm start`.

## Production deployment

The backend is hosted on Render using the Docker runtime and the `main` branch. Set environment variables in Render, use `NODE_ENV=production`, and set `FRONTEND_URL=https://novamobiles.vercel.app`. Render supplies the server port. Configure MongoDB Atlas network access for the deployment and set the health check path to `/api/health`.

Expected healthy response:

```json
{"status":"ok","database":"connected"}
```

## Operational limitations

- This is a portfolio application with manual COD payment confirmation, not an online payment gateway.
- Free hosting may introduce cold starts.
- Email delivery depends on Brevo account limits, sender reputation and API key validity.
- The existing npm test script is a placeholder; no automated test coverage is claimed.

## Author

**Dilshan** — Individual full-stack development project.

[GitHub profile](https://github.com/neuralstackdev0216)
