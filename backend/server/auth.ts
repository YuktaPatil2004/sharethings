import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { User, UserRole } from './types.ts';
import { getDb, saveDb, appendAudit } from './store.ts';
import { hasAdminPermission, type AdminPermission } from './utils/permissions.ts';

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

const revokedTokens = new Set<string>();

interface AuthAttemptRecord {
  count: number;
  blockedUntil: number;
}
const authAttempts = new Map<string, AuthAttemptRecord>();

interface OtpChallenge {
  userId: string;
  identifier: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  lastSentAt: number;
  used: boolean;
}
const otpChallenges = new Map<string, OtpChallenge>();

interface ResetChallenge {
  userId: string;
  tokenHash: string;
  expiresAt: number;
  used: boolean;
}
const resetChallenges = new Map<string, ResetChallenge>();

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(plain: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(plain, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export interface SessionPayload {
  sub: string;
  role: UserRole;
  isAdminSession: boolean;
  jti: string;
  exp: number;
}

export function signSessionToken(user: User, isAdminSession = false): string {
  const payload: SessionPayload = {
    sub: user.id,
    role: user.role,
    isAdminSession,
    jti: crypto.randomBytes(12).toString('hex'),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token || revokedTokens.has(token)) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp || revokedTokens.has(parsed.jti)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function revokeToken(token: string): void {
  const payload = verifySessionToken(token);
  if (payload) {
    revokedTokens.add(payload.jti);
  }
  revokedTokens.add(token);
}

export function checkRateLimit(key: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const rec = authAttempts.get(key);
  if (!rec) return { allowed: true, retryAfterSec: 0 };
  if (rec.blockedUntil > now) {
    return { allowed: false, retryAfterSec: Math.ceil((rec.blockedUntil - now) / 1000) };
  }
  if (rec.blockedUntil > 0 && rec.blockedUntil <= now) {
    authAttempts.delete(key);
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function recordFailedAuthAttempt(key: string): void {
  const now = Date.now();
  const rec = authAttempts.get(key) || { count: 0, blockedUntil: 0 };
  rec.count += 1;
  if (rec.count >= 5) {
    rec.blockedUntil = now + 60_000;
  }
  authAttempts.set(key, rec);
}

export function clearFailedAuthAttempts(key: string): void {
  authAttempts.delete(key);
}

export function issueOtpChallenge(userId: string, identifier: string): { code: string; cooldownRemaining: number } | { error: string; cooldownRemaining: number } {
  const existing = otpChallenges.get(identifier.toLowerCase());
  const now = Date.now();
  if (existing && !existing.used && now - existing.lastSentAt < 25_000) {
    const wait = Math.ceil((25_000 - (now - existing.lastSentAt)) / 1000);
    return { error: `Please wait ${wait}s before requesting a new verification code.`, cooldownRemaining: wait };
  }
  const code = String(crypto.randomInt(100000, 999999));
  otpChallenges.set(identifier.toLowerCase(), {
    userId,
    identifier: identifier.toLowerCase(),
    codeHash: hashPassword(code),
    expiresAt: now + 10 * 60 * 1000,
    attempts: 0,
    lastSentAt: now,
    used: false,
  });
  return { code, cooldownRemaining: 25 };
}

export function verifyOtpChallenge(identifier: string, code: string): { ok: true; userId: string } | { ok: false; error: string } {
  const key = identifier.toLowerCase();
  const challenge = otpChallenges.get(key);
  if (!challenge) {
    return { ok: false, error: 'No active verification challenge found. Request a new code.' };
  }
  if (challenge.used) {
    return { ok: false, error: 'This verification code has already been used.' };
  }
  if (Date.now() > challenge.expiresAt) {
    return { ok: false, error: 'Verification code expired. Please request a new code.' };
  }
  if (challenge.attempts >= 5) {
    return { ok: false, error: 'Too many invalid code attempts. Request a fresh verification code.' };
  }
  challenge.attempts += 1;
  if (!verifyPassword(code.trim(), challenge.codeHash)) {
    return { ok: false, error: 'Invalid verification code. Please check and try again.' };
  }
  challenge.used = true;
  return { ok: true, userId: challenge.userId };
}

export function issuePasswordReset(identifier: string): { token: string; userId: string } | null {
  const db = getDb();
  const user = db.users.find((u) => u.emailOrPhone.toLowerCase() === identifier.trim().toLowerCase());
  if (!user) return null;
  const token = crypto.randomBytes(16).toString('hex');
  resetChallenges.set(token, {
    userId: user.id,
    tokenHash: hashPassword(token),
    expiresAt: Date.now() + 15 * 60 * 1000,
    used: false,
  });
  return { token, userId: user.id };
}

export function consumePasswordReset(token: string, newPassword: string): { ok: true } | { ok: false; error: string } {
  const challenge = resetChallenges.get(token);
  if (!challenge || challenge.used || Date.now() > challenge.expiresAt) {
    return { ok: false, error: 'Reset link is invalid or expired.' };
  }
  if (newPassword.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters.' };
  }
  const db = getDb();
  const user = db.users.find((u) => u.id === challenge.userId);
  if (!user) return { ok: false, error: 'Account not found.' };
  user.passwordHash = hashPassword(newPassword);
  challenge.used = true;
  saveDb();
  appendAudit(user.id, user.displayName, 'password_reset_completed', 'user', user.id, 'User reset password via recovery token', null, 'reset');
  return { ok: true };
}

export interface AuthedRequest extends Request {
  authUser?: User;
  authPayload?: SessionPayload;
  rawToken?: string;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (token) {
    const payload = verifySessionToken(token);
    if (payload) {
      const db = getDb();
      const user = db.users.find((u) => u.id === payload.sub);
      if (user && user.status !== 'deactivated') {
        req.authUser = user;
        req.authPayload = payload;
        req.rawToken = token;
      }
    }
  }
  next();
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  const db = getDb();
  const user = db.users.find((u) => u.id === payload.sub);
  if (!user || user.status === 'deactivated') {
    res.status(401).json({ error: 'Account is unavailable.' });
    return;
  }
  if (!user.verified && !payload.isAdminSession) {
    res.status(403).json({ error: 'Please verify your email or phone before performing transactions.' });
    return;
  }
  if (user.status === 'suspended' && req.method !== 'GET') {
    res.status(403).json({ error: 'Your account is currently suspended for operational review.' });
    return;
  }
  req.authUser = user;
  req.authPayload = payload;
  req.rawToken = token;
  next();
}

export function isAdminConfigured(): { envConfigured: boolean; claimed: boolean } {
  const db = getDb();
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  return {
    envConfigured: envPasscode.length > 0,
    claimed: Boolean(db.config.adminPasscodeHash),
  };
}

export function verifyAdminPasscode(passcode: string): boolean {
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPasscode.length > 0) {
    const a = Buffer.from(passcode, 'utf8');
    const b = Buffer.from(envPasscode, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const db = getDb();
  if (!db.config.adminPasscodeHash) return false;
  return verifyPassword(passcode, db.config.adminPasscodeHash);
}

export function requireAdminRole(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Admin session expired or invalid.' });
    return;
  }
  const db = getDb();
  const user = db.users.find((u) => u.id === payload.sub);
  const privilegedRoles: UserRole[] = ['admin', 'moderator', 'support', 'finance', 'super_admin'];
  if (!user || user.status !== 'active' || (!privilegedRoles.includes(user.role) && !payload.isAdminSession)) {
    res.status(403).json({ error: 'Access denied. Privileged operations role required.' });
    return;
  }
  req.authUser = user;
  req.authPayload = payload;
  req.rawToken = token;
  next();
}

export function requirePermission(permission: AdminPermission) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    requireAdminRole(req, res, (error?: unknown) => {
      if (error) {
        next(error);
        return;
      }
      if (!req.authUser || !hasAdminPermission(req.authUser.role, permission)) {
        res.status(403).json({ error: 'Access denied. Insufficient role permissions.' });
        return;
      }
      next();
    });
  };
}
