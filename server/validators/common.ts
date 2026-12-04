import { ValidationError } from '../utils/errors.ts';

export function asNonEmptyString(val: unknown, field: string, minLen = 1, maxLen = 500): string {
  if (typeof val !== 'string') {
    throw new ValidationError(`${field} is required.`, field);
  }
  const trimmed = val.trim();
  if (trimmed.length < minLen) {
    throw new ValidationError(`${field} must be at least ${minLen} characters.`, field);
  }
  if (trimmed.length > maxLen) {
    throw new ValidationError(`${field} must be at most ${maxLen} characters.`, field);
  }
  return trimmed;
}

export function asOptionalString(val: unknown, maxLen = 500): string | undefined {
  if (val === undefined || val === null) return undefined;
  if (typeof val !== 'string') return undefined;
  return val.trim().slice(0, maxLen);
}

export function isValidIsoDate(val: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const parsed = new Date(`${val}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === val;
}
