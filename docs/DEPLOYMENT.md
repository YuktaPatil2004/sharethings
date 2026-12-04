# Deployment

## Render service root
- Leave the Render **Root Directory** blank so the service runs from the repository root. This repository has no `backend/` directory; `package.json`, `server.ts`, `src/`, and `vite.config.ts` are at the root.
- If using a Render Blueprint, omit `rootDir` (or set it to `.`) and use `npm ci && npm run build` for the build command and `npm start` for the start command.
- Setting the root to `backend` excludes the files this app needs and causes Render's “Root directory `backend` does not exist” failure.

## Current runtime
- Node.js 24+, npm, and the variables listed in the root `.env.example`.
- `npm run dev` starts the Express API in `server.ts` with Vite middleware.
- `npm run build` builds the frontend. The production branch in `server.ts` serves `dist/`.
- The current store is a local JSON file under `data/`; it is suitable only for the existing pilot prototype and is not a production database.

## Planned MongoDB runtime
The MongoDB environment settings and connection helpers in `server/config/` belong to the migration scaffold and are not consumed by the running app yet. Do not treat the Mongo health check, migrations, graceful shutdown, or production database setup as implemented until bootstrap is wired and verified.

## Secrets and operations
- Never commit `.env` or real credentials; `.env.example` contains placeholders.
- Before deployment, configure strong production session and webhook secrets, a restricted admin credential, and explicit origins if cross-origin hosting is introduced.
- `TRUST_PROXY` is unset by default. Configure a numeric hop count or trusted subnet only when running behind a known reverse proxy.
- The live API applies Helmet security headers and a process-local limit of 120 requests per IP per minute. The limit is not shared across instances.
- Current `/api/health` reports application/pilot data and does not verify MongoDB readiness.
- Structured production logging and operational monitoring remain migration work.
