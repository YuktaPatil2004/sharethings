# DEPLOYMENT.md

## Environment Variables (see `.env.example`)
- `PORT`: HTTP port (default `3000`)
- `NODE_ENV`: `development` | `test` | `production`
- `MONGODB_URI`: MongoDB connection URI (default `mongodb://127.0.0.1:27017/sharethings`)
- `SESSION_SECRET`: 32+ byte random hex/base64 secret for signing Bearer tokens (required in production)
- `ADMIN_PASSCODE`: Optional server-side passcode for Admin Console access
- `PAYMENT_WEBHOOK_SECRET`: HMAC secret for payment webhook signature verification
- `ENABLE_DEMO_AUTH`: `'true'` to expose `/api/auth/demo-member` (defaults to `true` in non-production, `false` in production)
- `APP_URL`: Public application URL
- `GEMINI_API_KEY`: AI Studio / Gemini key if used

## Commands
- Install: `npm install`
- Development (Express + Vite HMR): `npm run dev`
- Typecheck: `npm run lint`
- Build frontend: `npm run build`
- Start production: `NODE_ENV=production npm start`
- Run tests: `npm test`

## Health & Monitoring
- `GET /api/health` and `GET /api/v1/health`: verifies server + MongoDB readiness (`status: 'ok'`, `db: 'connected'`).
- Structured JSON logs to stdout with `timestamp`, `level`, `requestId`, `method`, `path`, `status`, `durationMs`.
- Background due/overdue scheduler runs on startup and every `60s` (`server/jobs/rentalScheduler.ts`).
