import type { Request, Response, NextFunction } from 'express';
import { STAFF_ROLES } from '../constants/index.ts';
import { securityRepository } from '../repositories/security.repository.ts';
import { userRepository } from '../repositories/user.repository.ts';
import type { User, UserRole } from '../types.ts';
import { verifySessionTokenSignature, type SessionPayload } from '../utils/crypto.ts';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.ts';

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

async function resolveSession(token: string): Promise<{ user: User; payload: SessionPayload } | null> {
  const payload = verifySessionTokenSignature(token);
  if (!payload) return null;
  const revoked = await securityRepository.isTokenRevoked(payload.jti);
  if (revoked) return null;
  const user = await userRepository.findById(payload.sub);
  if (!user || user.status === 'deactivated') return null;
  return { user, payload };
}

export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    next();
    return;
  }
  resolveSession(token)
    .then((resolved) => {
      if (resolved) {
        req.authUser = resolved.user;
        req.authPayload = resolved.payload;
        req.rawToken = token;
      }
      next();
    })
    .catch(next);
}

export function requireAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    next(new UnauthorizedError('Authentication required. Please sign in.'));
    return;
  }
  resolveSession(token)
    .then((resolved) => {
      if (!resolved) {
        next(new UnauthorizedError('Session expired or invalid. Please sign in again.'));
        return;
      }
      const { user, payload } = resolved;
      if (!user.verified && !payload.isAdminSession) {
        next(new ForbiddenError('Please verify your email or phone before performing transactions.'));
        return;
      }
      if (user.status === 'suspended' && req.method !== 'GET') {
        next(new ForbiddenError('Your account is currently suspended for operational review.'));
        return;
      }
      req.authUser = user;
      req.authPayload = payload;
      req.rawToken = token;
      next();
    })
    .catch(next);
}

export function requireRoles(...allowedRoles: UserRole[]) {
  const effectiveRoles = allowedRoles.length > 0 ? allowedRoles : [...STAFF_ROLES];

  return (req: AuthedRequest, _res: Response, next: NextFunction): void => {
    const token = extractBearerToken(req);
    if (!token) {
      next(new UnauthorizedError('Admin authentication required.'));
      return;
    }
    resolveSession(token)
      .then((resolved) => {
        if (!resolved) {
          next(new UnauthorizedError('Admin session expired or invalid.'));
          return;
        }
        const { user, payload } = resolved;
        const effectiveRole: UserRole = user.role;
        const hasStaffRole = effectiveRoles.includes(effectiveRole) || effectiveRole === 'super_admin';
        const isConsoleAdmin = Boolean(payload.isAdminSession && effectiveRole === 'admin');

        if (!hasStaffRole && !isConsoleAdmin) {
          next(new ForbiddenError('Access denied. Insufficient role permissions.'));
          return;
        }
        if (user.status !== 'active') {
          next(new ForbiddenError('Staff account is not active.'));
          return;
        }
        req.authUser = user;
        req.authPayload = payload;
        req.rawToken = token;
        next();
      })
      .catch(next);
  };
}
