import { ValidationError } from '../utils/errors.ts';

export function validateUpdateProfileBody(body: Record<string, unknown>) {
  const result: {
    displayName?: string;
    locality?: string;
    notificationPrefs?: { emailEssential: boolean; smsAlerts: boolean; inAppUpdates: boolean };
  } = {};

  if (body.displayName !== undefined) {
    if (typeof body.displayName !== 'string' || body.displayName.trim().length < 2) {
      throw new ValidationError('Display name must be at least 2 characters.', 'displayName');
    }
    result.displayName = body.displayName.trim().slice(0, 80);
  }

  if (body.locality !== undefined) {
    if (typeof body.locality !== 'string' || body.locality.trim().length < 2) {
      throw new ValidationError('Approximate neighbourhood is required.', 'locality');
    }
    result.locality = body.locality.trim().slice(0, 80);
  }

  if (body.notificationPrefs && typeof body.notificationPrefs === 'object') {
    const prefs = body.notificationPrefs as Record<string, unknown>;
    result.notificationPrefs = {
      emailEssential: true,
      smsAlerts: Boolean(prefs.smsAlerts),
      inAppUpdates: Boolean(prefs.inAppUpdates),
    };
  }

  return result;
}
