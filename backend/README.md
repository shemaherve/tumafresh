# TumaFresh Backend

Express + Prisma + PostgreSQL (Neon) + Cloudinary backend.

The API and its integration test allow 15 seconds to connect to PostgreSQL and 20 seconds to wait for a pooled connection. Set `connect_timeout` or `pool_timeout` in `DATABASE_URL` to override these defaults.

## Scripts

- `npm run dev` — Start Express server with file watching (`http://localhost:5000`)
- `npm start` — Start Express server
- `npm run prisma:generate` — Generate Prisma Client
- `npm run prisma:push` — Push Prisma schema to PostgreSQL
- `npm run prisma:seed` — Populate an isolated development database with sample accounts and catalog data
- `npm test` — Check inventory logic, example schemas, route coverage and anonymous access without database writes
- `npm run test:api` — Exercise the HTTP operations against the configured PostgreSQL database in a rollback-only transaction
- `npm run docs:export` — Write the current specification to `dist/tumafresh.openapi.json`

For existing databases with the previous catalog schema only, run `npx prisma db execute --schema prisma/schema.prisma --file prisma/commerce.sql` once to add commerce tables. Skip this on a database that already contains them.

## Interactive API reference

[Swagger UI](http://localhost:5000/api-docs) serves the complete API reference. The [OpenAPI 3.0 JSON](http://localhost:5000/api/openapi.json) can also be imported into a REST client. The path definitions include `/api`. Use the origin of the Express server as the host, for example `http://localhost:5000`. Both the UI and its assets also work through [Vite](http://localhost:5173/api/docs/).

1. Open **System**, select **GET /api/health**, then choose **Try it out** and **Execute**. A working connection returns HTTP 200 and `{"ok":true,"database":"connected"}`.
2. Use **POST /api/auth/signin** with your own username or email and password. The browser keeps the HttpOnly session cookie. Swagger UI automatically sets the Bearer token after sign-in or registration for the current page. To use an existing JWT, open **Bearer auth** or **Authorize → bearerAuth** and paste it without the Bearer prefix. A bearer token takes precedence over the session cookie.
3. Check your identity with **GET /api/auth/me**. Use **POST /api/auth/signout** to clear the session cookie and Swagger UI’s Bearer token before switching accounts. Use separate browser profiles for a simultaneous customer and staff demonstration.
4. In **Try it out**, replace example IDs, credentials and payment details. Select **Execute** to see a success or error message at the top right and the full response below the operation. Executing a write changes the connected store. Use a test database for a demonstration. The examples are illustrative and contain no customer data.

### Edit a record by ID

Open the update operation for a user, product, category, supplier or delivery address and select **Try it out**. Choose JSON or an available file upload format, then enter the record ID. Swagger UI loads the current editable values using your authorization. Review the record name, edit the values and select **Execute** to save. **Reload** discards local changes. Switching the ID or request format also loads a fresh copy.

Only administrators can edit users. Leave the password empty to keep it unchanged. Use multipart form data to upload a new photo. The server derives role identifiers and keeps password hashes and file storage keys private.

### Access

| Caller | Capabilities |
| --- | --- |
| Visitor | Read store settings, public catalog, products, categories and suppliers. Check out and track an order by reference. |
| Original guest browser | Keep the checkout cookie to see the full order, submit proof, retrieve a receipt or report delivery. |
| Signed-in customer | Manage personal details and addresses, view order history and act on owned orders. |
| Clerk | Manage catalog and inventory, verify payments, assign deliveries and access staff orders. |
| Administrator | All staff operations, user management and checkout settings. |

### Delete a product by ID

Sign in as an administrator or clerk. Copy the product ID from `GET /api/admin/products`, then execute `DELETE /api/products/{id}` with that ID. No request body or stock adjustment is required. Success returns HTTP 200 and `{"ok":true,"id":"P-EXAMPLE"}`. An unknown ID returns HTTP 404.

This permanently removes the product, its batches and its stock movements. Existing orders retain their item details. Archive a product to keep inventory history. Bulk deletion still rejects products with stock movements.

### Demonstrate a complete order

- **Catalog and inventory** — Use `GET /api/products?inStock=true` to find a product ID and price. Staff can create an item with `POST /api/products` and receive a batch with `POST /api/stock`. Stock adjustments use signed quantities. Products with stock history can be archived.
- **Checkout** — Choose the delivery or pickup example under `POST /api/orders`. Set the cart IDs, quantities and total from current prices and `GET /api/settings`. Money uses whole Rwandan francs. Keep the resulting order ID.
- **Payment** — Use `POST /api/orders/{id}/payment` with the payer phone, method and a receipt image data URL. The included pixel shows the encoding only. Use the private receipt route for payment proof. The general Cloudinary upload route returns a public image URL.
- **Review** — As staff, open `GET /api/orders/{id}/receipt`. Verify the payment with the provider. Use the **Approve** example in `PATCH /api/admin/orders/{id}` to record confirmation and deduct stock. Choose **Dispatch** for delivery and enter the moto number. For pickup, choose **Pack**, **Ready** and **Complete pickup** in sequence.
- **Tracking** — In the customer session, open `GET /api/orders/{id}` and report receipt or a missed delivery through `POST /api/orders/{id}/delivery`. The dashboard and sales reports use staff order and catalog responses. Totals are calculated by the frontend.

### Verification and maintenance

The integration check starts an isolated HTTP server on a loopback port. It creates temporary accounts, verifies success and error responses against the published schemas, and rolls back all writes, including temporary settings. It substitutes the Cloudinary SDK upload and removal calls locally. It checks request parsing and response handling without publishing images or moving funds. It does not simulate concurrent transactions.

`src/docs/openapi.js` defines operations and examples. `src/docs/schemas.js` converts the shared Zod request validators and describes response fields. Register new API routers in `src/app.js` and add matching operations and tests. The test suite reports missing or extra operations, duplicate operation IDs and invalid examples.
