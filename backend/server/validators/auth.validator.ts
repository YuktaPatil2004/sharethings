import { ValidationError } from '../utils/errors.ts';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9\-\s()]{7,18}$/;

export function validateRegisterBody(body: Record<string, unknown>) {
  const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
  const emailOrPhone = typeof body.emailOrPhone === 'string' ? body.emailOrPhone.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const locality =
    typeof body.locality === 'string' && body.locality.trim() ? body.locality.trim().slice(0, 80) : 'Indiranagar';

  if (!displayName || displayName.length < 2 || displayName.length > 80) {
    throw new ValidationError('Display name must be between 2 and 80 characters.', 'displayName');
  }
  if (!EMAIL_RE.test(emailOrPhone) && !PHONE_RE.test(emailOrPhone)) {
    throw new ValidationError('Enter a valid email address or phone number.', 'emailOrPhone');
  }
  if (password.length < 6 || password.length > 128) {
    throw new ValidationError('Password must be between 6 and 128 characters.', 'password');
  }

  return { displayName, emailOrPhone, password, locality };
}

export function validateVerifyOtpBody(body: Record<string, unknown>) {
  const emailOrPhone = typeof body.emailOrPhone === 'string' ? body.emailOrPhone.trim().toLowerCase() : '';
  const code = typeof body.code === 'string' ? body.code.trim() : '';
  if (!emailOrPhone || !code) {
    throw new ValidationError('Identifier and 6-digit verification code are required.');
  }
  return { emailOrPhone, code };
}

export function validateLoginBody(body: Record<string, unknown>) {
  const emailOrPhone = typeof body.emailOrPhone === 'string' ? body.emailOrPhone.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!emailOrPhone || !password) {
    throw new ValidationError('Email/phone and password are required.');
  }
  return { emailOrPhone, password };
}

export function validateResetPasswordBody(body: Record<string, unknown>) {
  const token = typeof body.token === 'string' ? body.token.trim() : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  if (!token) {
    throw new ValidationError('Recovery token is required.', 'token');
  }
  if (newPassword.length < 6 || newPassword.length > 128) {
    throw new ValidationError('Password must be between 6 and 128 characters.', 'newPassword');
  }
  return { token, newPassword };
}
