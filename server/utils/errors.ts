export interface FieldErrorDetail {
  field?: string;
  message: string;
}

export class AppError extends Error {
  statusCode: number;
  code: string;
  errors: FieldErrorDetail[];
  extra?: Record<string, unknown>;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    errors: FieldErrorDetail[] = [],
    extra?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
    this.extra = extra;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, field?: string, errors: FieldErrorDetail[] = []) {
    const list = errors.length > 0 ? errors : field ? [{ field, message }] : [];
    super(400, 'VALIDATION_ERROR', message, list, field ? { field } : undefined);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required. Please sign in.') {
    super(401, 'UNAUTHORIZED', message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Access denied.', extra?: Record<string, unknown>) {
    super(403, 'FORBIDDEN', message, [], extra);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found.') {
    super(404, 'NOT_FOUND', message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, extra?: Record<string, unknown>) {
    super(409, 'CONFLICT', message, [], extra);
  }
}

export class PaymentRequiredError extends AppError {
  constructor(message: string, extra?: Record<string, unknown>) {
    super(402, 'PAYMENT_FAILED', message, [], extra);
  }
}

export class RateLimitError extends AppError {
  constructor(message: string, retryAfterSec?: number) {
    super(429, 'RATE_LIMIT_EXCEEDED', message, [], retryAfterSec !== undefined ? { retryAfterSec } : undefined);
  }
}
