# TumaFresh frontend

Use Node 22.12+ and npm. Run `npm ci` in this directory, then `npm run dev`. The [main README](../README.md) includes a purchase walkthrough, demo credentials and reset instructions.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local Vite development server |
| `npm test` | Run the Node tests for checkout, inventory and order transitions |
| `npm run lint` | Check React source with ESLint |
| `npm run build` | Produce static assets in `dist/` |
| `npm run preview` | Serve the built app locally |

Deploying the static files requires an SPA fallback to `index.html` for client routes. The development and preview servers handle it automatically.

## Routes

| Area | Paths |
| --- | --- |
| Storefront | `/`, `/shop`, `/categories`, `/offers`, `/product/:id`, `/wishlist` |
| Purchase | `/cart`, `/checkout`, `/confirmation/:ref`, `/track`, `/track/:ref` |
| Demo identity | `/login`, `/register`, `/forgot-password` |
| Account | `/account`, `/account/profile`, `/account/addresses`, `/account/orders`, `/account/orders/:ref`, `/account/settings`, `/account/coupons`, `/account/transactions` |
| Administration | `/admin`, `/admin/products`, `/admin/categories`, `/admin/orders`, `/admin/customers` |
| Inventory | `/admin/inventory`, `/admin/stock-in`, `/admin/stock-out`, `/admin/low-stock`, `/admin/expiring`, `/admin/suppliers` |
| Finance | `/admin/payments`, `/admin/transactions`, `/admin/reports` |
| Admin configuration | `/admin/users`, `/admin/roles`, `/admin/settings` |

Shop query parameters include `category`, `q`, `stock`, `min`, `max`, `sort` and `page`. Product, order and transaction pages in administration accept `?view=recordId`.

## Implementation

- Checkout and saved addresses use the repository's [Rwanda locations](../rwanda-locations.json) file. Keep it at the project root. Province, district and sector are required for delivery. Cell and village are optional, and the street or landmark is entered separately.
- `src/App.jsx` defines React Router routes, loading states and the error boundary. Layouts live in `src/layouts` and screens in `src/pages`.
- `src/components/ui` holds local shadcn-style primitives built with Radix, Tailwind and class-variance-authority. Shared controls, product cards and admin tables are under `src/components`. Theme tokens live in `src/index.css`.
- `src/data` seeds products, categories, batches, suppliers, customers, users, roles, orders, transactions and notifications. Dates are relative to the first session. Expiring soon covers the current Kigali date and the next three days. Stock is measured in whole sale units, such as a bunch or a 250 g package.
- `src/services` contains catalog, inventory, pricing, order and login logic. `src/stores/shop.js` is the shared Zustand store. The browser storage event refreshes other tabs on the same origin. Changes are local and simultaneous edits can overwrite each other. Uploaded photos are compressed in the browser and share the browser storage quota.
- The dashboard uses Recharts and derives revenue from successful payments. Category totals use item prices before delivery and discounts. Orders keep the purchase price even if catalog prices change. The starting stock balances already include historical sales.
- `test/commerce.test.js` checks inventory allocation, payment separation, delivery fees, discounts and invalid orders.

## Replacing local data with REST

`src/services/api.js` defines an unused Axios client. Set `VITE_API_URL` using `.env.example` when the future API is available. No network requests are sent to this endpoint in Phase 1.

Start by replacing seed reads with async service calls for the same record shapes. Load results into Zustand and adapt save, checkout and status actions to await service responses. Use the existing skeleton, error and empty states while requests resolve. Replace base64 image previews with stored image URLs after upload. Keep server-owned records out of localStorage once those endpoints exist.

The future server must enforce identity, permissions, prices, discounts, payment verification and atomic inventory updates. Use idempotent order transitions and return the updated order, movement and batch records. Replace the same-browser storage listener with server refreshes or subscriptions for cross-device updates. The mock password, reset simulation and direct administration access are for demonstrations only.
