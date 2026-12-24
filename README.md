# AE TOP UP
A responsive gaming top-up storefront inspired by the user-provided reference video. Includes product catalogue, customer order submission, manual payment-reference collection, support links, and a password-protected admin area.

## Run locally
1. Install Node.js 20 or newer.
2. In this folder run `npm install`.
3. Copy `.env.example` to `.env` and set a strong `ADMIN_PASSWORD`.
4. Optional but recommended: set `DATABASE_URL` to a PostgreSQL database. Without it, the app uses temporary in-memory data; orders/products are lost when the server restarts.
5. Run `npm start` and open `http://localhost:3000`.

## Deploy on GitHub + Render
1. Create a GitHub repository and upload the contents of this folder (not the outer ZIP folder).
2. On Render choose **New + → Blueprint**, connect the repository, and approve `render.yaml`.
3. Set the secret `ADMIN_PASSWORD` in the Render service environment. Optional: set `TELEGRAM_URL` and `WHATSAPP_URL` in Render if you later create username-based support links. The displayed contact numbers are configured in the storefront.
4. Render Blueprint creates a PostgreSQL database and connects `DATABASE_URL`. Deploy the service and open its `onrender.com` URL.

## Admin
Open the website → Profile → Admin Panel. Sign in using the `ADMIN_PASSWORD` environment variable. Manage orders and product packages there. Do not share the password or commit `.env` to GitHub.

## Important before accepting real payments
- This starter collects the sender's number and transaction reference for manual verification. It does **not** automatically verify bKash/Nagad/Rocket payments and does not move money.
- For automated payments, apply for an official merchant/payment-gateway account and implement its server-side API/webhook after approval. Never ask customers for a payment PIN, OTP, or account password.
- Add customer authentication and a proper customer order-history API before making personal order records accessible to customers. The current My Orders page is a starter placeholder.
- Update package prices, support links, legal/refund policy, and brand artwork to match your business.

## Included
- `public/` — responsive customer website and admin UI
- `src/server.js` — Express API and PostgreSQL schema
- `render.yaml` — Render Blueprint configuration
- `.env.example` — environment variable template
