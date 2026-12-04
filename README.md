# ShareThings

ShareThings is a community marketplace for borrowing and lending items.

## Project layout

- `src/`: React/Vite frontend.
- Root `server.ts`: combined frontend and legacy JSON-backed API for local development.
- `backend/`: standalone API package, suitable for Render with Root Directory set to `backend`.
- `docs/`: requirements, architecture, API contract, and migration status.

## Run the combined app

Requires Node.js 24+ and npm.

```sh
npm install
npm run dev
```

## Run the API package independently

```sh
cd backend
npm ci
npm run dev
```

The API serves `/api/*` and `/api/v1/*`, with `/api/health` as its health endpoint. Configure `CORS_ORIGINS` if the frontend is hosted separately.

## Render setup

- Root Directory: `backend`
- Build Command: `npm ci && npm run build`
- Start Command: `npm start`
- [`render.yaml`](render.yaml) configures these commands and generates `SESSION_SECRET` for Blueprint-managed services.

See [backend/README.md](backend/README.md) and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Checks

```sh
npm run lint
npm test
npm run build
```

The standalone backend has the same checks from within `backend/`.

## Persistence status

The active API handlers still use JSON file persistence. The MongoDB models and repositories are not yet wired into the running API, so deploy with persistent storage until that migration is completed.
