# ShareThings

ShareThings is a Bengaluru pilot marketplace for borrowing and lending items in a local community.

## Current implementation

- React 19, Vite, and TypeScript frontend in `src/`.
- Express API in the root `server.ts`, currently backed by a local JSON store in `server/store.ts`.
- `server/` contains an incomplete MongoDB/Mongoose migration scaffold. It is not yet wired into the running app.
- Product requirements and target architecture are documented in `docs/`; see `docs/TODO.md` for migration status.

## Requirements

- Node.js 24+
- npm
- MongoDB is not required by the current JSON-backed runtime. It will be required once the documented migration is wired in.

## Run locally

```sh
npm install
npm run dev
```

The app serves the frontend and API at `http://localhost:3000`. Runtime settings can be supplied through a local `.env` file; never commit real secrets.

## Checks

```sh
npm run lint
npm run build
npm test
```

The test script is configured, but the test files have not been added yet; see `docs/TODO.md`.

## API and architecture

- Existing frontend API calls use `/api/*`; `/api/v1/*` aliases the same live handlers.
- API contract and compatibility details are in `docs/API_CONTRACT.md`.
- Backend target architecture and data model notes are in `docs/ARCHITECTURE.md` and `docs/DATABASE.md`.
