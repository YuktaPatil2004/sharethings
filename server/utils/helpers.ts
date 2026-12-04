import crypto from 'node:crypto';
import type { PublicUserSummary, User } from '../types.ts';

export function isSafeImageUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function datesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA <= endB && endA >= startB;
}

export function generateInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function generateId(prefix: string, bytes = 4): string {
  return `${prefix}-${crypto.randomBytes(bytes).toString('hex')}`;
}

export function toPublicUser(user: User): PublicUserSummary {
  return {
    id: user.id,
    displayName: user.displayName,
    verified: user.verified,
    locality: user.locality,
    avatarInitials: user.avatarInitials,
    rating: user.rating,
    completedRentalsCount: user.completedRentalsCount,
    responseTimeLabel: user.responseTimeLabel,
  };
}

export function sanitizeUserSelf(user: User) {
  return {
    id: user.id,
    displayName: user.displayName,
    emailOrPhone: user.emailOrPhone,
    verified: user.verified,
    role: user.role,
    status: user.status,
    locality: user.locality,
    avatarInitials: user.avatarInitials,
    rating: user.rating,
    completedRentalsCount: user.completedRentalsCount,
    responseTimeLabel: user.responseTimeLabel,
    notificationPrefs: user.notificationPrefs,
    deletionRequestedAt: user.deletionRequestedAt,
    createdAt: user.createdAt,
  };
}
