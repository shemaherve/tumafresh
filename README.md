# TumaFresh

A Phase 1 grocery marketplace for Rwanda. The storefront, checkout, customer accounts and administration dashboard share a browser-local demo dataset. The catalog starts with 32 products priced in Rwandan francs. All payments, accounts and messages are simulations.

## Start the app

Use Node.js 22.12 or newer in the Node 22 line and npm. From the project root, run

```sh
cd frontend
npm ci
npm run dev
```

Open the URL printed by Vite, normally [the storefront](http://localhost:5173/). Open [administration](http://localhost:5173/admin) in another tab of the same browser profile to manage the same orders. No environment file, external service or database is required.

## Explore the demo

| Account | Username | Email | Demo password |
| --- | --- | --- | --- |
| Customer | customer | customer@tumafresh.test | Fresh123 |
| Administrator | admin | admin@tumafresh.test | Fresh123 |
| Store clerk | store | store@tumafresh.test | Fresh123 |

The [sign-in drawer](http://localhost:5173/login) accepts a username or a listed email. The [sign-up drawer](http://localhost:5173/register) collects sample profile details, previews an optional photo and checks that the two password entries match. The profile and a small copy of the photo are saved in this browser. Passwords are discarded. Use the chosen username with `Fresh123` for future demo sign-ins.

Open [Profile](http://localhost:5173/account/profile) from the account menu to edit personal details and an optional emergency contact. The camera button lets you change or remove your photo. Use the tabs for saved addresses, orders and settings. Transaction history is under My orders. Coupons and sign out are in Settings and the account menu.

The clerk sees commerce and inventory navigation. The admin route opens a demo administrator view by default, so you can manage an order without signing out of the storefront.

Try ordering two kilos of Vine Tomatoes with **FRESH10**. The starting price is 1,200 RWF per kilogram. Delivery at 1,500 RWF brings the discounted total to 3,660 RWF. Pickup is free. Delivery is free from 25,000 RWF before discounts. These settings can be changed in administration.

1. Place the order and open its tracking link. Guests can track by reference. Sign in before checkout to also see an order under My orders.
2. In the admin tab, open Orders and click the new reference. Confirm, pack and dispatch the order. Watch the tracking tab update. A seeded reference is [TF-1033](http://localhost:5173/track/TF-1033).
3. Inspect Stock overview to see batch movements. Confirmation deducts the earliest usable stock once. Cancellation restores the original allocations. Fulfillment never deducts stock twice.
4. Manage the payment separately in Payments. Mobile money starts as simulated success, cash starts as pending. No PIN is requested. Record any refund manually. Export the filtered transaction list or sales report as CSV.

## Project map

| Path | Purpose |
| --- | --- |
| [frontend](frontend/README.md) | Vite app, route list, commands, mock data and REST migration notes |
| [frontend/src](frontend/src) | React components, layouts, pages, Zustand store, data and services |
| [frontend/public/images](frontend/public/images) | Locally hosted WebP assets, with [image prompts](frontend/IMAGES.md) |
| [backend](backend/README.md) | Reserved for Phase 2 |

Use sample information only. Demo roles control the interface and provide no security. The app stores data in localStorage. Other devices, browser profiles and ports have separate datasets. To restart with the seed data, close other demo tabs, remove the `tumafresh-demo-v1` localStorage key for this site in browser developer tools, and reload. This clears all local demo changes, including uploaded images.
