import { AUTH_RATE_LIMIT_MAX, AUTH_RATE_LIMIT_WINDOW_MS } from '../constants/index.ts';
import { securityRepository } from '../repositories/security.repository.ts';

export async function checkAuthRateLimit(key: string): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const now = Date.now();
  const rec = await securityRepository.getRateLimit(key);
  if (!rec) return { allowed: true, retryAfterSec: 0 };

  if (rec.blockedUntil && rec.blockedUntil.getTime() > now) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((rec.blockedUntil.getTime() - now) / 1000),
    };
  }
  if (rec.blockedUntil && rec.blockedUntil.getTime() <= now) {
    await securityRepository.clearRateLimit(key);
  }
  return { allowed: true, retryAfterSec: 0 };
}

export async function recordFailedAuthAttempt(key: string): Promise<void> {
  const now = Date.now();
  const existing = await securityRepository.getRateLimit(key);
  const count = (existing?.count || 0) + 1;
  const blockedUntil = count >= AUTH_RATE_LIMIT_MAX ? new Date(now + AUTH_RATE_LIMIT_WINDOW_MS) : null;
  const expiresAt = new Date(now + AUTH_RATE_LIMIT_WINDOW_MS * 2);
  await securityRepository.saveRateLimit(key, count, blockedUntil, expiresAt);
}

export async function clearFailedAuthAttempts(key: string): Promise<void> {
  await securityRepository.clearRateLimit(key);
}
