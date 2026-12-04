# ShareThings API

Standalone API service for deployment with `backend/` as the service root.

## Local development

Requirements: Node.js 24+ and npm.

```sh
npm ci
npm run dev
```

The API listens on `PORT` (default `3000`) and exposes both `/api/*` and `/api/v1/*` routes. Configure `CORS_ORIGINS` when the frontend is hosted on another origin.

## Deploying on Render

- Root Directory: `backend`
- Build Command: `npm ci && npm run build`
- Start Command: `npm start`
- Health Check Path: `/api/health`

Set `NODE_ENV=production` and a stable `SESSION_SECRET` with at least 32 characters. Set `ENABLE_DEMO_AUTH=false` in production. See `.env.example` for settings.

## Current persistence status

The active API handlers still use the JSON store in `server/store.ts`. That store is suitable for local/pilot use only and requires persistent disk storage to retain data across deployments. MongoDB models and repositories exist in `server/` but are not yet connected to these handlers.

## Checks

```sh
npm run lint
npm test
npm run build
```
