# Deployment

## Render service root
- `backend/` is now a self-contained API package; set Render **Root Directory** to `backend`.
- Use `npm ci && npm run build` for the build command, `npm start` for the start command, and `/api/health` for the health check.
- The root [`render.yaml`](../render.yaml) sets `rootDir: backend` and asks Render to generate `SESSION_SECRET` for Blueprint-managed services.
- For an existing manually configured service, add `SESSION_SECRET` in Render's Environment settings as a stable random value of at least 32 characters, then redeploy. Generate one locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`; never put the value in Git.

## Combined local runtime
- Node.js 24+, npm, and the variables listed in the root `.env.example`.
- Root `npm run dev` starts the combined Express API and Vite frontend in `server.ts`.
- `npm run build` builds the frontend. The production branch in `server.ts` serves `dist/`.

## Standalone backend runtime
- Run `npm ci`, `npm run build`, and `npm start` from `backend/`.
- Set `NODE_ENV=production`, a stable `SESSION_SECRET` of at least 32 characters, `ENABLE_DEMO_AUTH=false`, and `CORS_ORIGINS` when the frontend uses a different origin.
- The API currently persists to a JSON file under `backend/data/`. Attach a persistent disk and set `DATA_DIR` to its mount path (for example `/var/data`) to retain data across deployments. This remains single-instance persistence; MongoDB migration is still required for horizontal scaling.

## Planned MongoDB runtime
The MongoDB environment settings and connection helpers in `server/config/` belong to the migration scaffold and are not consumed by the running app yet. Do not treat the Mongo health check, migrations, graceful shutdown, or production database setup as implemented until bootstrap is wired and verified.

## Secrets and operations
- Never commit `.env` or real credentials; `.env.example` contains placeholders.
- Before deployment, configure strong production session and webhook secrets, a restricted admin credential, and explicit origins if cross-origin hosting is introduced.
- `TRUST_PROXY` is unset by default. Configure a numeric hop count or trusted subnet only when running behind a known reverse proxy.
- The live API applies Helmet security headers and a process-local limit of 120 requests per IP per minute. The limit is not shared across instances.
- Current `/api/health` reports application/pilot data and does not verify MongoDB readiness.
- Structured production logging and operational monitoring remain migration work.
