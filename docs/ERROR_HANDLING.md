# ERROR_HANDLING.md

## Standard Error Format
Every error response is emitted by the centralized Express error middleware (`server/middlewares/errorHandler.ts`):
```json
{
  "success": false,
  "message": "Human-readable explanation",
  "error": "Human-readable explanation",
  "code": "ERROR_CODE",
  "errors": [
    { "field": "emailOrPhone", "message": "Enter a valid email address or phone number." }
  ]
}
```
(`error` duplicates `message` for `src/lib/api.ts` compatibility.)

## Error Classes (`server/utils/errors.ts`)
- `AppError(statusCode, code, message, errors?, extra?)`
  - `ValidationError` (`400`, `VALIDATION_ERROR`)
  - `UnauthorizedError` (`401`, `UNAUTHORIZED`)
  - `ForbiddenError` (`403`, `FORBIDDEN`)
  - `NotFoundError` (`404`, `NOT_FOUND`)
  - `ConflictError` (`409`, `CONFLICT`)
  - `PaymentRequiredError` (`402`, `PAYMENT_FAILED`)
  - `RateLimitError` (`429`, `RATE_LIMIT_EXCEEDED`)

## Rules
- Controllers wrap async calls with `asyncHandler` and throw `AppError` subclasses (or let services throw them); controllers never craft ad-hoc error JSON.
- Unhandled `Error` / Mongoose `CastError` / `MongoServerError (11000)` are mapped cleanly in `errorHandler.ts`.
- In `production`, `500` responses return generic `"Internal server error."` without stack traces; full details + `X-Request-Id` are written to structured logs.
