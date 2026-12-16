# TumaFresh Backend

Express + Prisma + PostgreSQL (Neon) + Cloudinary backend.

## Scripts

- `npm run dev` — Start Express server with file watching (`http://localhost:5000`)
- `npm start` — Start Express server
- `npm run prisma:generate` — Generate Prisma Client
- `npm run prisma:push` — Push Prisma schema to PostgreSQL
- `npm run prisma:seed` — Seed initial admin, clerk, and customer accounts

## Endpoints

- `GET /api/health` — Database health check
- `POST /api/auth/signup` — Register a customer account (supports profile photo upload to Cloudinary)
- `POST /api/auth/signin` — Sign in with username or email and password
- `GET /api/auth/me` — Fetch the authenticated user
- `POST /api/auth/signout` — Clear session cookie
- `PATCH /api/auth/profile` — Update user profile and Cloudinary photo
- `POST /api/uploads/image` — Upload an image to Cloudinary
