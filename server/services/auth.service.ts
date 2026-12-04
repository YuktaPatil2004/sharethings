import crypto from 'node:crypto';
import { env } from '../config/env.ts';
import { OTP_MAX_ATTEMPTS, OTP_RESEND_COOLDOWN_MS, OTP_TTL_MS, RESET_TTL_MS } from '../constants/index.ts';
import { messagingProvider } from '../integrations/messagingProvider.ts';
import { checkAuthRateLimit, clearFailedAuthAttempts, recordFailedAuthAttempt } from '../middlewares/rateLimit.ts';
import { auditRepository } from '../repositories/audit.repository.ts';
import { securityRepository } from '../repositories/security.repository.ts';
import { userRepository } from '../repositories/user.repository.ts';
import type { User } from '../types.ts';
import { hashSecret, signSessionToken, verifySecret, verifySessionTokenSignature } from '../utils/crypto.ts';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  UnauthorizedError,
  ValidationError,
} from '../utils/errors.ts';
import { generateId, generateInitials, sanitizeUserSelf } from '../utils/helpers.ts';

async function issueOtpChallenge(
  userId: string,
  identifier: string
): Promise<{ code: string } | { cooldownError: string }> {
  const cleanId = identifier.toLowerCase();
  const existing = await securityRepository.getOtpChallenge(cleanId);
  const now = Date.now();
  if (existing && !existing.used && now - existing.lastSentAt < OTP_RESEND_COOLDOWN_MS) {
    const wait = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
    return { cooldownError: `Please wait ${wait}s before requesting a new verification code.` };
  }

  const code = String(crypto.randomInt(100000, 999999));
  await securityRepository.upsertOtpChallenge({
    identifier: cleanId,
    userId,
    codeHash: hashSecret(code),
    expiresAt: new Date(now + OTP_TTL_MS),
    attempts: 0,
    lastSentAt: now,
    used: false,
  });
  return { code };
}

export const authService = {
  async register(
    input: { displayName: string; emailOrPhone: string; password: string; locality: string },
    ip: string
  ) {
    const ipKey = `reg:${ip}`;
    const rate = await checkAuthRateLimit(ipKey);
    if (!rate.allowed) {
      throw new RateLimitError(`Too many attempts. Retry in ${rate.retryAfterSec}s.`, rate.retryAfterSec);
    }

    const existing = await userRepository.findByEmailOrPhone(input.emailOrPhone);
    if (existing) {
      await recordFailedAuthAttempt(ipKey);
      throw new ConflictError(
        'An account with this email or phone already exists. Sign in or recover your account.',
        { field: 'emailOrPhone' }
      );
    }

    const user: User = {
      id: generateId('usr', 4),
      displayName: input.displayName,
      emailOrPhone: input.emailOrPhone,
      passwordHash: hashSecret(input.password),
      verified: false,
      role: 'member',
      status: 'active',
      locality: input.locality,
      avatarInitials: generateInitials(input.displayName),
      rating: 5.0,
      completedRentalsCount: 0,
      responseTimeLabel: 'New community member',
      notificationPrefs: { emailEssential: true, smsAlerts: true, inAppUpdates: true },
      deletionRequestedAt: null,
      createdAt: new Date().toISOString(),
    };

    await userRepository.create(user);
    const otpResult = await issueOtpChallenge(user.id, input.emailOrPhone);
    let previewCode: string | undefined;
    if ('code' in otpResult) {
      const delivery = await messagingProvider.sendVerificationOtp(input.emailOrPhone, otpResult.code);
      previewCode = delivery.previewCode;
    }

    await auditRepository.append({
      actorId: user.id,
      actorLabel: user.displayName,
      action: 'user_registered',
      targetType: 'user',
      targetId: user.id,
      reason: 'New member account created in unverified state',
      priorState: null,
      newState: 'unverified',
    });

    return {
      message: 'Account created. Enter the 6-digit verification code to activate rentals.',
      emailOrPhone: input.emailOrPhone,
      verificationPreviewCode: previewCode,
    };
  },

  async verifyOtp(input: { emailOrPhone: string; code: string }) {
    const cleanId = input.emailOrPhone.toLowerCase();
    const challenge = await securityRepository.getOtpChallenge(cleanId);

    if (!challenge) {
      await recordFailedAuthAttempt(`otp:${cleanId}`);
      throw new ValidationError('No active verification challenge found. Request a new code.');
    }
    if (challenge.used) {
      throw new ValidationError('This verification code has already been used.');
    }
    if (Date.now() > challenge.expiresAt.getTime()) {
      throw new ValidationError('Verification code expired. Please request a new code.');
    }
    if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
      throw new ValidationError('Too many invalid code attempts. Request a fresh verification code.');
    }

    await securityRepository.incrementOtpAttempts(cleanId);
    if (!verifySecret(input.code.trim(), challenge.codeHash)) {
      await recordFailedAuthAttempt(`otp:${cleanId}`);
      throw new ValidationError('Invalid verification code. Please check and try again.');
    }

    await securityRepository.markOtpUsed(cleanId);
    const user = await userRepository.updateById(challenge.userId, { verified: true });
    if (!user) {
      throw new NotFoundError('Account not found.');
    }
    await clearFailedAuthAttempts(`otp:${cleanId}`);

    const token = signSessionToken(user.id, user.role, false);
    await auditRepository.append({
      actorId: user.id,
      actorLabel: user.displayName,
      action: 'user_verified',
      targetType: 'user',
      targetId: user.id,
      reason: 'Identifier verified via OTP',
      priorState: 'unverified',
      newState: 'verified',
    });

    return { token, user: sanitizeUserSelf(user) };
  },

  async resendOtp(emailOrPhoneRaw: string) {
    const cleanId = emailOrPhoneRaw.trim().toLowerCase();
    const user = await userRepository.findByEmailOrPhone(cleanId);
    if (!user) {
      return { message: 'If an unverified account exists, a code has been sent.' };
    }
    const otpResult = await issueOtpChallenge(user.id, cleanId);
    if ('cooldownError' in otpResult) {
      throw new RateLimitError(otpResult.cooldownError);
    }
    const delivery = await messagingProvider.sendVerificationOtp(cleanId, otpResult.code);
    return {
      message: 'A new 6-digit verification code has been issued.',
      verificationPreviewCode: delivery.previewCode,
    };
  },

  async login(input: { emailOrPhone: string; password: string }, ip: string) {
    const cleanId = input.emailOrPhone;
    const rateKey = `login:${ip}:${cleanId}`;
    const rate = await checkAuthRateLimit(rateKey);
    if (!rate.allowed) {
      await auditRepository.append({
        actorId: 'anonymous',
        actorLabel: cleanId || 'unknown',
        action: 'login_throttled',
        targetType: 'auth',
        targetId: rateKey,
        reason: 'Rate limit exceeded',
        priorState: null,
        newState: 'throttled',
      });
      throw new RateLimitError(`Too many failed sign-in attempts. Retry in ${rate.retryAfterSec}s.`, rate.retryAfterSec);
    }

    const user = await userRepository.findByEmailOrPhone(cleanId);
    if (!user || !verifySecret(input.password, user.passwordHash)) {
      await recordFailedAuthAttempt(rateKey);
      await auditRepository.append({
        actorId: 'anonymous',
        actorLabel: cleanId || 'unknown',
        action: 'login_failed',
        targetType: 'auth',
        targetId: cleanId,
        reason: 'Invalid credentials',
        priorState: null,
        newState: 'rejected',
      });
      throw new UnauthorizedError('Invalid credentials. Please check your email/phone and password.');
    }

    if (user.status === 'deactivated') {
      throw new ForbiddenError('This account has been deactivated.');
    }

    await clearFailedAuthAttempts(rateKey);
    if (!user.verified) {
      const otpResult = await issueOtpChallenge(user.id, cleanId);
      let previewCode: string | undefined;
      if ('code' in otpResult) {
        const delivery = await messagingProvider.sendVerificationOtp(cleanId, otpResult.code);
        previewCode = delivery.previewCode;
      }
      throw new ForbiddenError('Account verification required before sign-in.', {
        requiresVerification: true,
        emailOrPhone: cleanId,
        verificationPreviewCode: previewCode,
      });
    }

    const token = signSessionToken(user.id, user.role, false);
    await auditRepository.append({
      actorId: user.id,
      actorLabel: user.displayName,
      action: 'login_succeeded',
      targetType: 'auth',
      targetId: user.id,
      reason: 'Authenticated session issued',
      priorState: null,
      newState: 'active',
    });

    return { token, user: sanitizeUserSelf(user) };
  },

  async loginDemoMember() {
    if (!env.enableDemoAuth) {
      throw new ForbiddenError('Demo member sign-in is disabled in this environment.');
    }
    const maya = await userRepository.findById('usr-maya');
    if (!maya || maya.role !== 'member' || maya.status === 'deactivated') {
      throw new NotFoundError('Pilot member profile unavailable.');
    }
    const token = signSessionToken(maya.id, maya.role, false);
    return { token, user: sanitizeUserSelf(maya) };
  },

  async requestPasswordReset(emailOrPhoneRaw: string) {
    const cleanId = emailOrPhoneRaw.trim().toLowerCase();
    const user = await userRepository.findByEmailOrPhone(cleanId);
    if (!user || user.status === 'deactivated') {
      return { message: 'If a matching account exists, a password recovery link has been issued.' };
    }
    const rawToken = crypto.randomBytes(16).toString('hex');
    const tokenId = crypto.createHash('sha256').update(rawToken).digest('hex');
    await securityRepository.createResetChallenge({
      tokenId,
      userId: user.id,
      tokenHash: hashSecret(rawToken),
      expiresAt: new Date(Date.now() + RESET_TTL_MS),
      used: false,
    });
    const delivery = await messagingProvider.sendPasswordReset(cleanId, rawToken);
    return {
      message: 'If a matching account exists, a password recovery link has been issued.',
      resetPreviewToken: delivery.previewToken,
    };
  },

  async resetPassword(input: { token: string; newPassword: string }) {
    const tokenId = crypto.createHash('sha256').update(input.token).digest('hex');
    const challenge = await securityRepository.getResetChallenge(tokenId);
    if (!challenge || challenge.used || Date.now() > challenge.expiresAt.getTime()) {
      throw new ValidationError('Reset link is invalid or expired.');
    }
    if (!verifySecret(input.token, challenge.tokenHash)) {
      throw new ValidationError('Reset link is invalid or expired.');
    }

    const user = await userRepository.updateById(challenge.userId, {
      passwordHash: hashSecret(input.newPassword),
    });
    if (!user) {
      throw new NotFoundError('Account not found.');
    }
    await securityRepository.markResetUsed(tokenId);
    await auditRepository.append({
      actorId: user.id,
      actorLabel: user.displayName,
      action: 'password_reset_completed',
      targetType: 'user',
      targetId: user.id,
      reason: 'User reset password via recovery token',
      priorState: null,
      newState: 'reset',
    });

    return { message: 'Password updated. You can now sign in.' };
  },

  async logout(rawToken?: string, authUser?: User) {
    if (rawToken) {
      const payload = verifySessionTokenSignature(rawToken);
      if (payload) {
        await securityRepository.revokeToken(payload.jti, new Date(payload.exp));
      }
      if (authUser) {
        await auditRepository.append({
          actorId: authUser.id,
          actorLabel: authUser.displayName,
          action: 'logout',
          targetType: 'auth',
          targetId: authUser.id,
          reason: 'User signed out',
          priorState: 'active',
          newState: 'revoked',
        });
      }
    }
    return { ok: true };
  },
};
