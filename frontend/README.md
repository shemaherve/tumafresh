# TumaFresh frontend

Use Node 22.12+ and npm. Run `npm ci` in this directory, then `npm run dev`. The [main README](../README.md) covers API setup, inventory and fulfillment.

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
| Storefront | `/`, `/shop`, `/supply`, `/categories`, `/offers`, `/product/:id`, `/wishlist` |
| Purchase | `/cart`, `/checkout`, `/checkout/payment?orderId=:ref`, `/confirmation/:ref`, `/track`, `/track/:ref` |
| Account access | `/login`, `/register`, `/forgot-password` |
| Account | `/account`, `/account/profile`, `/account/addresses`, `/account/orders`, `/account/orders/:ref`, `/account/settings`, `/account/coupons`, `/account/transactions` |
| Administration | `/admin`, `/admin/products`, `/admin/categories`, `/admin/orders`, `/admin/delivery`, `/admin/customers` |
| Inventory | `/admin/inventory`, `/admin/stock-in`, `/admin/stock-out`, `/admin/low-stock`, `/admin/expiring`, `/admin/supply` |
| Finance | `/admin/payments`, `/admin/transactions`, `/admin/reports` |
| Admin configuration | `/admin/users`, `/admin/roles`, `/admin/settings` |

Product query parameters include `category`, `supplier`, `q`, `stock`, `min`, `max`, `sort` and `page`. Product, order and transaction pages in administration accept `?view=recordId`.

## Implementation

- Checkout and saved addresses use the repository's [Rwanda locations](../rwanda-locations.json) file. Keep it at the project root. Province, district and sector are required for delivery. Cell and village are optional, and the street or landmark is entered separately.
- `src/App.jsx` defines React Router routes, loading states and the error boundary. Layouts live in `src/layouts` and screens in `src/pages`.
- `src/components/ui` holds local shadcn-style primitives built with Radix, Tailwind and class-variance-authority. Shared controls, product cards and admin tables are under `src/components`. Theme tokens live in `src/index.css`.
- `src/hooks/useStoreData.js` loads public catalog data, staff records and customer orders through the API. `src/stores/shop.js` holds these records in memory. Browser storage retains shopping preferences, cart contents and the session token.
- `src/services/api.js` uses `/api` by default. Configure the development proxy with `API_PROXY_TARGET` or build with `VITE_API_URL` for a different API base. Use a same-site API with credentials enabled so guest orders and private receipt images can use session cookies.
- Dashboard and sales reports count successful payments. Product sales use the purchase price before delivery fees and discounts. Inventory excludes expired batches. Expiring soon covers the current Kigali date and the next three days.
- Checkout and inventory test fixtures are separate from the runtime catalog. `npm test` also checks Rwanda location selection.
