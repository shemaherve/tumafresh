# TumaFresh

TumaFresh is a grocery storefront and administration app for Rwanda. The React client uses an Express API backed by PostgreSQL and Prisma. Prices are in Rwandan francs.

## API documentation

Open [Swagger UI](http://localhost:5000/api-docs) once the API starts. The same reference is available through the [Vite proxy](http://localhost:5173/api/docs/). Download the [OpenAPI document](http://localhost:5000/api/openapi.json) or see the [backend guide](backend/README.md) for authentication, test commands and a demonstration workflow.

## Vercel

The storefront and API use separate Vercel projects in this repository. The current public links are [TumaFresh](https://tumafresh.vercel.app/), [Swagger UI](https://tmfbackend.vercel.app/api-docs) and [database health](https://tmfbackend.vercel.app/api/health).

- Set the backend root to `backend`. Configure `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, the three Cloudinary variables and `CLIENT_URL` in the backend environment. Use the storefront origin for `CLIENT_URL`. Keep secrets out of the Vite project.
- Set the Vite project root to `frontend`, build with `npm run build` and publish `dist`. Keep [source files outside the root directory](https://vercel.com/docs/monorepos/monorepo-faq) enabled so checkout can import the Rwanda location file.
- Leave `VITE_API_URL` unset or set it to `/api`. The [API rewrite](frontend/vercel.json) precedes the storefront fallback so the browser sends cookies on the storefront origin. Update its destination if the backend domain changes. See [Vercel external rewrites](https://vercel.com/docs/routing/rewrites).
- After publishing, check `/api/health` on both origins for JSON, refresh `/shop` and open the API documentation. Use a test account to check sign-in and guest checkout in separate browser profiles. Keep raw multipart uploads within the [function payload limits](https://vercel.com/docs/functions/limitations). The storefront compresses large profile photos before sending them.

## Run locally

Use Node.js 22.12 or newer in the Node 22 line and npm. Configure `backend/.env` using [the environment template](backend/.env.example). Keep the database URL, JWT secret and Cloudinary credentials private.

In the first terminal, install the [backend](backend/README.md) and generate its client.

```sh
cd backend
npm ci
npm run prisma:generate
```

For an empty development database, run `npm run prisma:push`. For a database that has the previous catalog schema, apply [commerce.sql](backend/prisma/commerce.sql) once if the order tables are missing. An up-to-date database needs neither step. The API does not add sample records at startup.

Start the API with `npm run dev`. In a second terminal from the project root, run the [frontend](frontend/README.md).

```sh
cd frontend
npm ci
npm run dev
```

Vite serves [the storefront](http://localhost:5173/) and proxies `/api` to port 5000. [Product](http://localhost:5173/shop) opens the full catalog. [Shop](http://localhost:5173/supply) lists suppliers and links to each supplier’s products.

## Store setup and fulfillment

1. Sign in with a staff account. Administrators can set delivery fees, the pickup address and merchant details in [Store settings](http://localhost:5173/admin/settings). Replace all sample payment destinations and verify the codes on the intended phones before accepting payments.
2. Create products in [Catalog](http://localhost:5173/admin/products). Enter opening stock with an expiration date or receive batches through [Stock in](http://localhost:5173/admin/stock-in). Only unexpired units are available to shoppers. Archive products to keep stock history. Deleting one product by ID permanently removes its batches and stock movements.
3. At checkout, choose delivery or pickup, review the total and select a payment method. Customers scan the QR code or tap to open the dialer, complete the payment with their provider and send a receipt. The store does not initiate a transfer or request a PIN.
4. Verify the receipt against the merchant’s records before approving in [Orders](http://localhost:5173/admin/orders). Approval records the payment and deducts stock from the earliest expiring batches in a single transaction. Cancellation returns allocated units to their original batches. Record any provider refund separately in Payments.
5. For delivery, assign a moto number and optional rider phone in [Delivery & Moto](http://localhost:5173/admin/delivery). The customer can report delivery or a missed delivery on the tracking page. Staff can redispatch a missed order. For pickup, move through packing and ready for pickup before recording collection.
6. A guest can see the full receipt and confirm delivery in the browser that placed the order. Signed-in customers can also use My Orders. A reference alone shows limited tracking information.

Use separate browser profiles to test staff and customer sessions simultaneously. Run `npm test` in each project and `npm run lint` and `npm run build` in the frontend.
