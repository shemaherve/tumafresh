# [![TumaFresh — Fresh groceries across Rwanda](docs/tumafresh.svg)](https://tumafresh.vercel.app/)

<p align="center">
  <a href="https://tumafresh.vercel.app/shop"><strong>Shop</strong></a> &nbsp;·&nbsp;
  <a href="https://tumafresh.vercel.app/login"><strong>Sign in</strong></a> &nbsp;·&nbsp;
  <a href="#administrator-access"><strong>Admin demo</strong></a> &nbsp;·&nbsp;
  <a href="#local-setup"><strong>Setup</strong></a>
</p>

**TumaFresh** lets shoppers in Rwanda order groceries for delivery or pickup. Staff track stock by expiry date, verify payments in Rwandan francs (RWF) and dispatch moto deliveries.

| [Frontend ↗](https://tumafresh.vercel.app/) | [Backend ↗](https://tmfbackend.vercel.app/) |
| :---: | :---: |
| [![Storefront with fresh produce and grocery categories](docs/storefront.png)](https://tumafresh.vercel.app/) | [![Swagger UI with API health and authentication operations](docs/swagger.png)](https://tmfbackend.vercel.app/api-docs) |
| [Suppliers](https://tumafresh.vercel.app/supply) · [Offers](https://tumafresh.vercel.app/offers) · [Track an order](https://tumafresh.vercel.app/track) | [Swagger UI](https://tmfbackend.vercel.app/api-docs) · [OpenAPI JSON](https://tmfbackend.vercel.app/api/openapi.json) · [Health](https://tmfbackend.vercel.app/api/health) |

## Administrator access

[Sign in](https://tumafresh.vercel.app/login) with your staff account to open the [admin dashboard](https://tumafresh.vercel.app/admin). After [local setup](#local-setup), use the demo account at [localhost:5173/login](http://localhost:5173/login).

| Username | Password |
| :--- | :--- |
| `admin` | `Rwanda@123` |

> [!WARNING]
> The [seed script](backend/prisma/seed.js) resets the administrator password to this public value. Run it only on an isolated development database. If a deployed store uses this password, change it immediately.

## Explore the store

| Area | What you can do |
| :--- | :--- |
| [Shopping](https://tumafresh.vercel.app/categories) | Browse by category or supplier, save favorites and check out as a guest or customer. |
| [Inventory](https://tumafresh.vercel.app/admin/inventory) | Receive batches, record stock movements and spot low stock or products nearing expiry. |
| [Orders](https://tumafresh.vercel.app/admin/orders) | Review receipts, approve payments and prepare orders for delivery or collection. |
| [Delivery & Moto](https://tumafresh.vercel.app/admin/delivery) | Assign a moto, add a rider phone number and redispatch a missed delivery. |
| [Sales reports](https://tumafresh.vercel.app/admin/reports) | Review revenue from successful payments and compare product sales. |
| [Users](https://tumafresh.vercel.app/admin/users) | Manage staff access. Administrators can also set delivery fees, pickup details and merchant codes in [store settings](https://tumafresh.vercel.app/admin/settings). |

## Local setup

Use **Node.js 22** (22.12 or later), **npm**, a **PostgreSQL** development database and **Cloudinary** credentials for uploads. Start both terminals at the repository root.

### 1. Configure the backend

Copy [`backend/.env.example`](backend/.env.example) to `backend/.env` and fill in the values below. Keep this file private.

- Set `DATABASE_URL` to the connection string for your development database.
- Give `JWT_SECRET` a unique random value and set `JWT_EXPIRES_IN` to a duration such as `7d`.
- Fill in `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`.
- Use `5000` for `PORT` and `http://localhost:5173` for `CLIENT_URL`.

### 2. Start the API

For an **empty development database**, run these commands in the first terminal. Installation generates the Prisma client. The seed adds demo accounts, products and stock batches.

**Existing database?** Skip the push and seed commands. If the older catalog schema lacks order tables, follow the [backend upgrade instructions](backend/README.md#scripts) for [`commerce.sql`](backend/prisma/commerce.sql).

```sh
cd backend
npm ci
npm run prisma:push
npm run prisma:seed
npm run dev
```

Open the [local health check](http://localhost:5000/api/health). A working connection returns `{"ok":true,"database":"connected"}`.

### 3. Start the storefront

In the second terminal, run the React app.

```sh
cd frontend
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173/). Vite forwards `/api` to Express on port `5000`, so the default setup works without a frontend environment file.

## Try a local order

Use separate browser profiles for the shopper and administrator so both sessions stay signed in.

1. **Prepare the store.** In [Settings](http://localhost:5173/admin/settings), review delivery fees, the pickup address and payment destinations. Verify merchant codes before accepting real payments. Check [Products](http://localhost:5173/admin/products) and use [Stock in](http://localhost:5173/admin/stock-in) to receive a batch if needed. Only unexpired units are available.
2. **Place an order.** In the shopper profile, choose an item from [Products](http://localhost:5173/shop), select delivery or pickup at checkout and keep the order reference.
3. **Submit payment proof.** Choose MTN Mobile Money, Airtel Money or Bank of Kigali. For the demo, upload a sample receipt and skip the transfer. For a real order, shoppers scan the QR code or open the dialer and pay through their provider. TumaFresh never asks for a payment PIN.
4. **Review the order.** In [Orders](http://localhost:5173/admin/orders), check the receipt against the merchant’s records before approving a real payment. Approval deducts stock from the batches that expire first.
5. **Complete fulfillment.** For delivery, assign a moto in [Delivery & Moto](http://localhost:5173/admin/delivery). The shopper can [track the order](http://localhost:5173/track) and report a successful or missed delivery. For pickup, pack the order, mark it ready and record collection.

<details>
<summary><strong>Guest receipts, cancellations and inventory history</strong></summary>

- Guests need the original checkout browser to view a full receipt or confirm delivery. A reference alone gives limited tracking details. Signed-in customers can open [My Orders](http://localhost:5173/account/orders).
- Cancellation returns allocated units to their original batches. Record provider refunds separately in [Payments](http://localhost:5173/admin/payments).
- Archive a product to keep its stock history. Deleting a product by ID permanently removes its batches and stock movements.

</details>

## API reference

The Express API uses Prisma with PostgreSQL. Open [local Swagger UI](http://localhost:5000/api-docs) or [Swagger through Vite](http://localhost:5173/api/docs/). You can also import the [local OpenAPI document](http://localhost:5000/api/openapi.json) into a REST client.

| Public request | Live response |
| :--- | :--- |
| `GET /api/health` | [Database connectivity](https://tmfbackend.vercel.app/api/health) |
| `GET /api/products` | [Product catalog](https://tmfbackend.vercel.app/api/products) |
| `GET /api/categories` | [Grocery categories](https://tmfbackend.vercel.app/api/categories) |
| `GET /api/suppliers` | [Suppliers](https://tmfbackend.vercel.app/api/suppliers) |

For protected operations, sign in with `POST /api/auth/signin` and check your session with `GET /api/auth/me`. Swagger sends requests to the selected server. Use the local API for tests that change records.

## Development checks

Run each command from the directory in the first column.

| Project | Commands |
| :--- | :--- |
| [Frontend](frontend/README.md) · React 19, Vite, Tailwind CSS | `npm test` · `npm run lint` · `npm run build` |
| [Backend](backend/README.md) · Express 5, Prisma, PostgreSQL | `npm test` · `npm run test:api` · `npm run docs:export` |

The API integration test uses the configured database and rolls back its writes. The export writes the OpenAPI specification to `backend/dist/tumafresh.openapi.json`.

## Deploy to Vercel

Use two Vercel projects from this repository.

- **Backend** — Set the root to [`backend`](backend/vercel.json). Configure the database, JWT and Cloudinary variables there. Set `CLIENT_URL` to the storefront origin, currently [https://tumafresh.vercel.app](https://tumafresh.vercel.app/).
- **Frontend** — Set the root to [`frontend`](frontend/vercel.json), build with `npm run build` and publish `dist`. Allow [files outside the project root](https://vercel.com/docs/monorepos/monorepo-faq) so checkout can import [Rwanda locations](rwanda-locations.json).
- **Routing** — Leave `VITE_API_URL` unset or use `/api`. The [API rewrite](frontend/vercel.json) forwards requests to [https://tmfbackend.vercel.app](https://tmfbackend.vercel.app/). Keep it before the storefront fallback so guest order cookies work on the storefront domain. Update the destination if the backend domain changes.

After deployment, check the [API](https://tmfbackend.vercel.app/api/health) and [storefront proxy](https://tumafresh.vercel.app/api/health) for the same health response. Refresh [the catalog](https://tumafresh.vercel.app/shop), open [Swagger UI](https://tmfbackend.vercel.app/api-docs) and test sign-in and guest checkout in separate profiles. Keep uploads within [Vercel’s function limits](https://vercel.com/docs/functions/limitations).
