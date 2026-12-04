export const USER_ROLES = ['member', 'moderator', 'support', 'finance', 'admin', 'super_admin'] as const;
export const STAFF_ROLES = ['moderator', 'support', 'finance', 'admin', 'super_admin'] as const;
export const USER_STATUSES = ['active', 'suspended', 'deactivated'] as const;

export const LISTING_CONDITIONS = ['Like New', 'Good', 'Well-Used'] as const;
export const LISTING_STATUSES = ['draft', 'review', 'published', 'paused', 'rejected', 'removed'] as const;

export const RENTAL_STATUSES = [
  'requested',
  'accepted',
  'payment_pending',
  'confirmed',
  'ready_for_pickup',
  'picked_up',
  'due',
  'overdue',
  'returned',
  'completed',
  'declined',
  'cancelled',
  'disputed',
] as const;

export const ACTIVE_BOOKING_STATUSES = [
  'accepted',
  'payment_pending',
  'confirmed',
  'ready_for_pickup',
  'picked_up',
  'due',
  'overdue',
] as const;

export const ACTIVE_RENTAL_RETENTION_STATUSES = [
  'confirmed',
  'ready_for_pickup',
  'picked_up',
  'due',
  'overdue',
  'disputed',
] as const;

export const ADDRESS_VISIBLE_STATUSES = [
  'confirmed',
  'ready_for_pickup',
  'picked_up',
  'due',
  'overdue',
  'returned',
  'completed',
  'disputed',
] as const;

export const CANCELLABLE_STATUSES = [
  'requested',
  'accepted',
  'payment_pending',
  'confirmed',
  'ready_for_pickup',
] as const;

export const PAYMENT_STATUSES = [
  'unpaid',
  'pending',
  'succeeded',
  'failed',
  'refunded',
  'partially_refunded',
] as const;

export const PAYOUT_STATUSES = ['pending', 'processing', 'paid', 'failed'] as const;
export const CASE_STATUSES = ['open', 'investigating', 'resolved', 'escalated', 'closed'] as const;

export const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
export const OTP_TTL_MS = 1000 * 60 * 10; // 10 minutes
export const OTP_RESEND_COOLDOWN_MS = 25_000;
export const OTP_MAX_ATTEMPTS = 5;
export const RESET_TTL_MS = 1000 * 60 * 15; // 15 minutes
export const AUTH_RATE_LIMIT_MAX = 5;
export const AUTH_RATE_LIMIT_WINDOW_MS = 60_000;

export const DEFAULT_FALLBACK_IMAGE =
  'https://lh3.googleusercontent.com/aida/ALJJyrAa54FIN_cdceQ26XwZsIv26g6hfd4c9VfGLq6u_XEGqsPAKubU11lRkof1iH0U463vxXpLaBhzaumtgjnV5IrEfQeXCfPNEODITsXCT4uQCV51HtMAiWwLFrXT_Yqh_E_sgfJq2u_LEiqvVh707_57Vfsmg8tXD7a1chvm06ridCGbUbM2y_Cko1gUyNw0apK0qINnpghNE78POGE_b6VXcD2GK-VwGc0V8qGhhClGPJAeVWO26SFswuhvRA';
