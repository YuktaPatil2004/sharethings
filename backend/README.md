# ShareThings API

Standalone API service for deployment with `backend/` as the service root.

## Local development

Requirements: Node.js 24+ and npm.

```sh
npm ci
npm run dev
```

The API listens on Render's `PORT` (local default `3000`), binds to `0.0.0.0`, and exposes `/api/*` and `/api/v1/*` routes. The service root `/` returns a small JSON status response. Configure `CORS_ORIGINS` with the exact frontend origin when the frontend is hosted separately.

When the frontend and API are deployed as separate Render services, add `VITE_API_BASE_URL` to the frontend service and set it to the backend's origin (for example `https://your-api.onrender.com`, without `/api`). Add the frontend's exact origin to the backend's comma-separated `CORS_ORIGINS`. Since Vite embeds `VITE_*` values at build time, redeploy the frontend after changing it.

## Deploying on Render

- Root Directory: `backend`
- Build Command: `npm ci && npm run build`
- Start Command: `npm start`
- Health Check Path: `/api/health`

Set `NODE_ENV=production` and a stable `SESSION_SECRET` with at least 32 characters. Set `ENABLE_DEMO_AUTH=false` in production. Render supplies `PORT`. See `.env.example` for the complete backend environment inventory.
The repository's root `render.yaml` generates `SESSION_SECRET` for Blueprint-managed services. For an existing dashboard-managed service, open **Environment**, add `SESSION_SECRET`, and set it to a stable random value of at least 32 characters (generate one locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`); save and redeploy. Do not paste the secret into source files or commit it.

## Persistence

In production, set `MONGODB_URI`. The backend connects to MongoDB before accepting requests, seeds the Mongo collections when the database is empty, loads the active application state from MongoDB, and persists state changes to MongoDB. The collections include users, categories, listings, rentals, payments, payouts, reviews, notifications, support cases, audit events, and platform configuration. If MongoDB is unavailable or `MONGODB_URI` is missing in production, the backend fails to start instead of silently using local files.

For local development, leaving `MONGODB_URI` empty keeps the JSON file store enabled. When the Atlas database is empty, startup imports a valid legacy JSON store from `DATA_DIR` if one exists; otherwise it seeds the pilot dataset. Configure Atlas Network Access to allow the Render backend's outbound IP ranges and use an Atlas database user in the URI.

Verification codes and password-reset tokens are sent through Resend when `RESEND_API_KEY` and `EMAIL_FROM` are configured. In production both are required. Create a Resend API key, verify your sending domain with Resend, then add both variables under the Render service's **Environment** settings. Set `EMAIL_FROM` to an address on that verified domain, such as `ShareThings <no-reply@your-domain.example>`, and redeploy. In development without those settings, the preview fields remain available. The payment integration is still a pilot simulation rather than a live payment gateway.

## Checks

```sh
npm run lint
npm test
npm run build
```
