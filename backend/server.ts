import 'dotenv/config';
import express from 'express';
import type { Request, Response, RequestHandler } from 'express';
import crypto from 'node:crypto';
import { configureApp, mountVersionedApiAlias } from './server/app.ts';
import { errorHandler } from './server/middlewares/errorHandler.ts';
import { env } from './server/config/env.ts';
import { getDb, saveDb, toPublicUser, appendAudit, initializeMongoStore, flushDbWrites } from './server/store.ts';
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  revokeToken,
  checkRateLimit,
  recordFailedAuthAttempt,
  clearFailedAuthAttempts,
  issueOtpChallenge,
  verifyOtpChallenge,
  issuePasswordReset,
  consumePasswordReset,
  optionalAuth,
  requireAuth,
  requireAdminRole,
  requirePermission,
  isAdminConfigured,
  verifyAdminPasscode,
  type AuthedRequest,
} from './server/auth.ts';
import { startBackgroundScheduler, runDueAndOverdueChecks } from './server/scheduler.ts';
import type { Listing, PaymentRecord, Rental, User } from './server/types.ts';
import { isCurrencyAmount, isRefundWithinBalance, isRentalReadyForCheckout, resolveExistingCheckout } from './server/utils/paymentRules.ts';
import { hasAdminPermission } from './server/utils/permissions.ts';
import { rootRouter } from './server/routes/root.routes.ts';
import { assertEmailDeliveryConfigured, sendEmail } from './server/integrations/emailProvider.ts';
import { connectDatabase, disconnectDatabase, getDatabaseStatus } from './server/config/database.ts';
import { ensureSeededDatabase } from './server/config/seed.ts';
import { logger } from './server/config/logger.ts';

const PORT = Number(process.env.PORT) || 3000;

function asyncRoute(handler: (req: Request, res: Response) => Promise<void>): RequestHandler {
  return (req, res, next) => {
    void handler(req, res).catch(next);
  };
}

function isSafeImageUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function datesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA <= endB && endA >= startB;
}

function generateInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function sanitizeListingForPublic(listing: Listing, owner: User | undefined) {
  return {
    id: listing.id,
    code: listing.code,
    ownerId: listing.ownerId,
    title: listing.title,
    description: listing.description,
    categorySlug: listing.categorySlug,
    categoryLabel: listing.categoryLabel,
    condition: listing.condition,
    pricePerDay: listing.pricePerDay,
    securityDeposit: listing.securityDeposit,
    locality: listing.locality,
    distanceMiles: listing.distanceMiles,
    availabilityLabel: listing.availabilityLabel,
    blockedDates: listing.blockedDates,
    includedAccessories: listing.includedAccessories,
    rentalTerms: listing.rentalTerms,
    imageUrl: listing.imageUrl,
    status: listing.status,
    createdAt: listing.createdAt,
    lender: owner ? toPublicUser(owner) : null,
  };
}

function sanitizeUserSelf(user: User) {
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

async function startServer() {
  const app = configureApp(express());
  mountVersionedApiAlias(app);
  app.use('/', rootRouter);

  // Production requires MongoDB. Local development may continue using the JSON store
  // when MONGODB_URI is not configured.
  if (env.isProduction && !env.mongodbUriConfigured) {
    throw new Error('MONGODB_URI must be configured in production.');
  }
  if (env.mongodbUriConfigured) {
    await connectDatabase();
    await ensureSeededDatabase();
    await initializeMongoStore();
    logger.info('Application data loaded from MongoDB');
  } else {
    getDb();
    logger.warn('MONGODB_URI is not set; using the local JSON store.');
  }
  const schedulerTimer = startBackgroundScheduler();

  // ===========================================================================
  // 1. HEALTH & PLATFORM PUBLIC CONFIG
  // ===========================================================================
  app.get('/api/health', (_req, res) => {
    const db = getDb();
    const mongoConnected = !env.mongodbUriConfigured || getDatabaseStatus() === 'connected';
    res.status(mongoConnected ? 200 : 503).json({
      status: mongoConnected ? 'ok' : 'unavailable',
      persistence: env.mongodbUriConfigured ? 'mongodb' : 'json',
      database: env.mongodbUriConfigured ? getDatabaseStatus() : 'not-configured',
      city: db.config.city,
      currency: db.config.currency,
      commissionRate: db.config.commissionRate,
      activeListings: db.listings.filter((l) => l.status === 'published').length,
    });
  });

  app.get('/api/categories', (_req, res) => {
    const db = getDb();
    res.json({ categories: db.categories.filter((c) => c.active) });
  });

  // ===========================================================================
  // 2. AUTHENTICATION & ONBOARDING (FR-AUTH-01 .. FR-AUTH-05)
  // ===========================================================================
  app.post('/api/auth/register', asyncRoute(async (req, res) => {
    const ipKey = `reg:${req.ip}`;
    const rate = checkRateLimit(ipKey);
    if (!rate.allowed) {
      res.status(429).json({ error: `Too many attempts. Retry in ${rate.retryAfterSec}s.` });
      return;
    }

    const { displayName, emailOrPhone, password, locality } = req.body || {};
    const cleanName = typeof displayName === 'string' ? displayName.trim() : '';
    const cleanId = typeof emailOrPhone === 'string' ? emailOrPhone.trim().toLowerCase() : '';
    const cleanPass = typeof password === 'string' ? password : '';
    const cleanLocality = typeof locality === 'string' && locality.trim() ? locality.trim() : 'Indiranagar';

    if (!cleanName || cleanName.length < 2) {
      res.status(400).json({ error: 'Display name must be at least 2 characters.', field: 'displayName' });
      return;
    }
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanId);
    if (!isEmail) {
      res.status(400).json({ error: 'Enter a valid email address. Verification codes are sent by email.', field: 'emailOrPhone' });
      return;
    }
    if (cleanPass.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.', field: 'password' });
      return;
    }

    assertEmailDeliveryConfigured();

    const db = getDb();
    const existing = db.users.find((u) => u.emailOrPhone.toLowerCase() === cleanId);
    if (existing) {
      recordFailedAuthAttempt(ipKey);
      res.status(409).json({ error: 'An account with this email or phone already exists. Sign in or recover your account.', field: 'emailOrPhone' });
      return;
    }

    const user: User = {
      id: `usr-${crypto.randomBytes(4).toString('hex')}`,
      displayName: cleanName,
      emailOrPhone: cleanId,
      passwordHash: hashPassword(cleanPass),
      verified: false,
      role: 'member',
      status: 'active',
      locality: cleanLocality,
      avatarInitials: generateInitials(cleanName),
      rating: 5.0,
      completedRentalsCount: 0,
      responseTimeLabel: 'New community member',
      notificationPrefs: { emailEssential: true, smsAlerts: true, inAppUpdates: true },
      deletionRequestedAt: null,
      createdAt: new Date().toISOString(),
    };

    db.users.push(user);
    saveDb();

    const otpResult = issueOtpChallenge(user.id, cleanId);
    if ('code' in otpResult) {
      await sendEmail(cleanId, 'Your ShareThings verification code', `Your verification code is ${otpResult.code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`);
    }
    appendAudit(user.id, user.displayName, 'user_registered', 'user', user.id, 'New member account created in unverified state', null, 'unverified');

    res.status(201).json({
      message: 'Account created. Enter the 6-digit verification code to activate rentals.',
      emailOrPhone: cleanId,
      verificationPreviewCode: !env.isProduction && 'code' in otpResult ? otpResult.code : undefined,
    });
  }));

  app.post('/api/auth/verify-otp', (req, res) => {
    const { emailOrPhone, code } = req.body || {};
    const cleanId = typeof emailOrPhone === 'string' ? emailOrPhone.trim().toLowerCase() : '';
    const cleanCode = typeof code === 'string' ? code.trim() : '';

    if (!cleanId || !cleanCode) {
      res.status(400).json({ error: 'Identifier and 6-digit verification code are required.' });
      return;
    }

    const result = verifyOtpChallenge(cleanId, cleanCode);
    if (result.ok === false) {
      recordFailedAuthAttempt(`otp:${cleanId}`);
      res.status(400).json({ error: result.error });
      return;
    }

    const db = getDb();
    const user = db.users.find((u) => u.id === result.userId);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    user.verified = true;
    saveDb();
    clearFailedAuthAttempts(`otp:${cleanId}`);

    const token = signSessionToken(user);
    appendAudit(user.id, user.displayName, 'user_verified', 'user', user.id, 'Identifier verified via OTP', 'unverified', 'verified');
    res.json({ token, user: sanitizeUserSelf(user) });
  });

  app.post('/api/auth/resend-otp', asyncRoute(async (req, res) => {
    const { emailOrPhone } = req.body || {};
    const cleanId = typeof emailOrPhone === 'string' ? emailOrPhone.trim().toLowerCase() : '';
    const db = getDb();
    const user = db.users.find((u) => u.emailOrPhone.toLowerCase() === cleanId);
    if (!user) {
      res.json({ message: 'If an unverified account exists, a code has been sent.' });
      return;
    }
    assertEmailDeliveryConfigured();
    const otpResult = issueOtpChallenge(user.id, cleanId);
    if ('error' in otpResult) {
      res.status(429).json({ error: otpResult.error });
      return;
    }
    await sendEmail(cleanId, 'Your ShareThings verification code', `Your verification code is ${otpResult.code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`);
    res.json({
      message: 'A new 6-digit verification code has been issued.',
      verificationPreviewCode: env.isProduction ? undefined : otpResult.code,
    });
  }));

  app.post('/api/auth/login', asyncRoute(async (req, res) => {
    const { emailOrPhone, password } = req.body || {};
    const cleanId = typeof emailOrPhone === 'string' ? emailOrPhone.trim().toLowerCase() : '';
    const cleanPass = typeof password === 'string' ? password : '';
    const rateKey = `login:${req.ip}:${cleanId}`;

    const rate = checkRateLimit(rateKey);
    if (!rate.allowed) {
      appendAudit('anonymous', cleanId || 'unknown', 'login_throttled', 'auth', rateKey, 'Rate limit exceeded', null, 'throttled');
      res.status(429).json({ error: `Too many failed sign-in attempts. Retry in ${rate.retryAfterSec}s.` });
      return;
    }

    const db = getDb();
    const user = db.users.find((u) => u.emailOrPhone.toLowerCase() === cleanId);
    if (!user || !verifyPassword(cleanPass, user.passwordHash)) {
      recordFailedAuthAttempt(rateKey);
      appendAudit('anonymous', cleanId || 'unknown', 'login_failed', 'auth', cleanId, 'Invalid credentials', null, 'rejected');
      res.status(401).json({ error: 'Invalid credentials. Please check your email/phone and password.' });
      return;
    }

    if (user.status === 'deactivated') {
      res.status(403).json({ error: 'This account has been deactivated.' });
      return;
    }

    clearFailedAuthAttempts(rateKey);
    if (!user.verified) {
      assertEmailDeliveryConfigured();
      const otpResult = issueOtpChallenge(user.id, cleanId);
      if ('code' in otpResult) {
        await sendEmail(cleanId, 'Your ShareThings verification code', `Your verification code is ${otpResult.code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`);
      }
      res.status(403).json({
        error: 'Account verification required before sign-in.',
        requiresVerification: true,
        emailOrPhone: cleanId,
        verificationPreviewCode: !env.isProduction && 'code' in otpResult ? otpResult.code : undefined,
      });
      return;
    }

    const token = signSessionToken(user);
    appendAudit(user.id, user.displayName, 'login_succeeded', 'auth', user.id, 'Authenticated session issued', null, 'active');
    res.json({ token, user: sanitizeUserSelf(user) });
  }));

  // Non-privileged Pilot Member quick session so reviewers can test seeded Maya Rivera rentals/listings immediately
  app.post('/api/auth/demo-member', (_req, res) => {
    const db = getDb();
    const maya = db.users.find((u) => u.id === 'usr-maya' && u.role === 'member');
    if (!maya) {
      res.status(404).json({ error: 'Pilot member profile unavailable.' });
      return;
    }
    const token = signSessionToken(maya, false);
    res.json({ token, user: sanitizeUserSelf(maya) });
  });

  app.post('/api/auth/request-reset', asyncRoute(async (req, res) => {
    const { emailOrPhone } = req.body || {};
    const cleanId = typeof emailOrPhone === 'string' ? emailOrPhone.trim().toLowerCase() : '';
    const reset = issuePasswordReset(cleanId);
    if (reset) {
      assertEmailDeliveryConfigured();
      await sendEmail(cleanId, 'Reset your ShareThings password', `Use this password reset token in the ShareThings app: ${reset.token}\n\nIt expires in 15 minutes. If you did not request this, you can ignore this email.`);
    }
    res.json({
      message: 'If a matching account exists, a password recovery link has been issued.',
      resetPreviewToken: !env.isProduction ? reset?.token : undefined,
    });
  }));

  app.post('/api/auth/reset-password', (req, res) => {
    const { token, newPassword } = req.body || {};
    const resReset = consumePasswordReset(String(token || ''), String(newPassword || ''));
    if (resReset.ok === false) {
      res.status(400).json({ error: resReset.error });
      return;
    }
    res.json({ message: 'Password updated. You can now sign in.' });
  });

  app.post('/api/auth/logout', optionalAuth, (req: AuthedRequest, res) => {
    if (req.rawToken) {
      revokeToken(req.rawToken);
      if (req.authUser) {
        appendAudit(req.authUser.id, req.authUser.displayName, 'logout', 'auth', req.authUser.id, 'User signed out', 'active', 'revoked');
      }
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', optionalAuth, (req: AuthedRequest, res) => {
    if (!req.authUser) {
      res.json({ user: null, isAdminSession: false });
      return;
    }
    res.json({
      user: sanitizeUserSelf(req.authUser),
      isAdminSession: Boolean(req.authPayload?.isAdminSession),
    });
  });

  // ===========================================================================
  // 3. USER & PROFILE MANAGEMENT (FR-USER-01 .. FR-USER-04, NFR-PRIV-02)
  // ===========================================================================
  app.get('/api/users/:id/public', (req, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.params.id);
    if (!user || user.status === 'deactivated') {
      res.status(404).json({ error: 'Community member not found.' });
      return;
    }
    const reviews = db.reviews
      .filter((r) => r.revieweeId === user.id && r.visible)
      .map((r) => {
        const author = db.users.find((u) => u.id === r.reviewerId);
        return {
          id: r.id,
          rating: r.rating,
          comment: r.comment,
          reviewerRole: r.reviewerRole,
          reviewerName: author?.displayName || 'Community Member',
          createdAt: r.createdAt,
        };
      });
    const publicListings = db.listings
      .filter((l) => l.ownerId === user.id && l.status === 'published')
      .map((l) => sanitizeListingForPublic(l, user));

    res.json({
      profile: toPublicUser(user),
      reviews,
      listings: publicListings,
    });
  });

  app.patch('/api/users/me', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const { displayName, locality, notificationPrefs } = req.body || {};

    if (typeof displayName === 'string') {
      const trimmed = displayName.trim();
      if (trimmed.length < 2) {
        res.status(400).json({ error: 'Display name must be at least 2 characters.' });
        return;
      }
      user.displayName = trimmed;
      user.avatarInitials = generateInitials(trimmed);
    }

    if (typeof locality === 'string') {
      const trimmedLoc = locality.trim();
      if (trimmedLoc.length < 2) {
        res.status(400).json({ error: 'Approximate neighbourhood is required.' });
        return;
      }
      user.locality = trimmedLoc;
    }

    if (notificationPrefs && typeof notificationPrefs === 'object') {
      user.notificationPrefs = {
        emailEssential: true, // critical transaction & safety notices always stay active
        smsAlerts: Boolean(notificationPrefs.smsAlerts),
        inAppUpdates: Boolean(notificationPrefs.inAppUpdates),
      };
    }

    saveDb();
    res.json({ user: sanitizeUserSelf(user) });
  });

  app.post('/api/users/me/export', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const db = getDb();
    const myRentals = db.rentals.filter((r) => r.borrowerId === user.id || r.lenderId === user.id);
    const myListings = db.listings.filter((l) => l.ownerId === user.id);
    const myCases = db.cases.filter((c) => c.reporterId === user.id);
    appendAudit(user.id, user.displayName, 'data_export_requested', 'user', user.id, 'User requested personal data export', null, 'exported');
    res.json({
      exportedAt: new Date().toISOString(),
      profile: sanitizeUserSelf(user),
      listingsCount: myListings.length,
      rentalsCount: myRentals.length,
      casesCount: myCases.length,
    });
  });

  app.post('/api/users/me/delete-request', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const db = getDb();
    const openDispute = db.cases.find(
      (c) =>
        (c.reporterId === user.id ||
          db.rentals.some((r) => r.id === c.rentalId && (r.borrowerId === user.id || r.lenderId === user.id))) &&
        c.status !== 'resolved' &&
        c.status !== 'closed'
    );
    const activeRental = db.rentals.find(
      (r) =>
        (r.borrowerId === user.id || r.lenderId === user.id) &&
        ['confirmed', 'ready_for_pickup', 'picked_up', 'due', 'overdue', 'disputed'].includes(r.status)
    );

    if (openDispute || activeRental) {
      res.status(409).json({
        error:
          'Account deletion is paused under retention rules while an active rental or open dispute case exists. Financial & dispute records are retained until closure.',
        holdReason: openDispute ? `Open case ${openDispute.code}` : `Active rental ${activeRental?.code}`,
      });
      return;
    }

    user.deletionRequestedAt = new Date().toISOString();
    user.status = 'deactivated';
    saveDb();
    if (req.rawToken) revokeToken(req.rawToken);
    appendAudit(user.id, user.displayName, 'account_deactivated', 'user', user.id, 'User requested account deletion', 'active', 'deactivated');
    res.json({ message: 'Account deactivated and scheduled for deletion under retention policy.' });
  });

  // ===========================================================================
  // 4. DISCOVERY, SEARCH & LISTING MANAGEMENT (FR-SRCH-01..05, FR-LIST-01..06)
  // ===========================================================================
  app.get('/api/listings', (req, res) => {
    const db = getDb();
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : 'all';
    const locality = typeof req.query.locality === 'string' ? req.query.locality.trim().toLowerCase() : 'all';
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : 999999;
    const maxDistance = req.query.maxDistance ? Number(req.query.maxDistance) : 999;
    const conditionsParam = typeof req.query.conditions === 'string' ? req.query.conditions : '';
    const allowedConditions = conditionsParam ? conditionsParam.split(',').map((s) => s.trim()) : [];
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'relevance';
    const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : '';
    const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : '';

    let items = db.listings.filter((l) => {
      if (l.status !== 'published') return false;
      const owner = db.users.find((u) => u.id === l.ownerId);
      if (!owner || owner.status !== 'active') return false;
      if (category !== 'all' && l.categorySlug !== category) return false;
      if (locality && locality !== 'all' && !l.locality.toLowerCase().includes(locality)) return false;
      if (l.pricePerDay > maxPrice) return false;
      if (l.distanceMiles > maxDistance) return false;
      if (allowedConditions.length > 0 && !allowedConditions.includes(l.condition)) return false;
      if (q) {
        const hay = `${l.title} ${l.description} ${l.locality} ${l.categoryLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (startDate && endDate) {
        const hasBlocked = l.blockedDates.some((d) => d >= startDate && d <= endDate);
        if (hasBlocked) return false;
        const hasBookingOverlap = db.rentals.some(
          (r) =>
            r.listingId === l.id &&
            ['accepted', 'payment_pending', 'confirmed', 'ready_for_pickup', 'picked_up', 'due', 'overdue'].includes(r.status) &&
            datesOverlap(startDate, endDate, r.startDate, r.endDate)
        );
        if (hasBookingOverlap) return false;
      }
      return true;
    });

    if (sort === 'price-asc') items = [...items].sort((a, b) => a.pricePerDay - b.pricePerDay);
    else if (sort === 'distance-asc') items = [...items].sort((a, b) => a.distanceMiles - b.distanceMiles);
    else if (sort === 'newest') items = [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const payload = items.map((l) => sanitizeListingForPublic(l, db.users.find((u) => u.id === l.ownerId)));
    const availableLocalities = Array.from(
      new Set(db.listings.filter((l) => l.status === 'published').map((l) => l.locality))
    );
    res.json({ listings: payload, total: payload.length, city: db.config.city, availableLocalities });
  });

  app.get('/api/listings/:id', (req, res) => {
    const db = getDb();
    const listing = db.listings.find((l) => l.id === req.params.id);
    if (!listing || listing.status === 'removed') {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }
    const owner = db.users.find((u) => u.id === listing.ownerId);
    const bookedRanges = db.rentals
      .filter(
        (r) =>
          r.listingId === listing.id &&
          ['accepted', 'payment_pending', 'confirmed', 'ready_for_pickup', 'picked_up', 'due', 'overdue'].includes(r.status)
      )
      .map((r) => ({ startDate: r.startDate, endDate: r.endDate }));

    const reviews = db.reviews
      .filter((rv) => rv.revieweeId === listing.ownerId && rv.visible)
      .slice(0, 4)
      .map((rv) => {
        const author = db.users.find((u) => u.id === rv.reviewerId);
        return {
          id: rv.id,
          rating: rv.rating,
          comment: rv.comment,
          reviewerName: author?.displayName || 'Neighbour',
          createdAt: rv.createdAt,
        };
      });

    res.json({
      listing: sanitizeListingForPublic(listing, owner),
      bookedRanges,
      lenderReviews: reviews,
      commissionRate: db.config.commissionRate,
    });
  });

  app.get('/api/my-listings', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const myListings = db.listings.filter((l) => l.ownerId === user.id && l.status !== 'removed');
    const incomingRequests = db.rentals
      .filter((r) => r.lenderId === user.id)
      .map((r) => {
        const listing = db.listings.find((l) => l.id === r.listingId);
        const borrower = db.users.find((u) => u.id === r.borrowerId);
        return {
          ...r,
          listingTitle: listing?.title || 'Item',
          listingImage: listing?.imageUrl || '',
          borrowerSummary: borrower ? toPublicUser(borrower) : null,
        };
      });

    const eligiblePayout = db.payouts
      .filter((p) => p.lenderId === user.id && p.status === 'paid')
      .reduce((acc, p) => acc + p.netAmount, 0);
    const pendingSettlement = db.payouts
      .filter((p) => p.lenderId === user.id && (p.status === 'pending' || p.status === 'processing'))
      .reduce((acc, p) => acc + p.netAmount, 0);

    res.json({
      listings: myListings,
      incomingRequests,
      earnings: {
        eligiblePayout,
        pendingSettlement,
        completedRentals: user.completedRentalsCount,
      },
    });
  });

  app.post('/api/listings', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const {
      title,
      description,
      categorySlug,
      condition,
      pricePerDay,
      securityDeposit,
      locality,
      exactPickupAddress,
      includedAccessories,
      rentalTerms,
      imageUrl,
      blockedDates,
    } = req.body || {};

    const cleanTitle = typeof title === 'string' ? title.trim() : '';
    const cleanDesc = typeof description === 'string' ? description.trim() : '';
    const cleanLocality = typeof locality === 'string' ? locality.trim() : '';
    const rate = Number(pricePerDay);
    const deposit = Number(securityDeposit || 0);

    if (!cleanTitle || cleanTitle.length < 3) {
      res.status(400).json({ error: 'Item title is required (min 3 characters).' });
      return;
    }
    if (!cleanDesc || cleanDesc.length < 10) {
      res.status(400).json({ error: 'Please include a description and included accessories (min 10 characters).' });
      return;
    }
    if (!Number.isFinite(rate) || rate < 50 || rate > 150000) {
      res.status(400).json({ error: 'Daily rental rate must be between ₹50 and ₹1,50,000.' });
      return;
    }
    if (!cleanLocality) {
      res.status(400).json({ error: 'Approximate neighbourhood is required.' });
      return;
    }

    const cat = db.categories.find((c) => c.slug === categorySlug && c.active);
    if (!cat) {
      res.status(400).json({ error: 'Please select an active item category.' });
      return;
    }

    const combinedText = `${cleanTitle} ${cleanDesc}`.toLowerCase();
    const flaggedWord = db.config.prohibitedKeywords.find((kw) => combinedText.includes(kw));

    const validConditions = ['Like New', 'Good', 'Well-Used'] as const;
    const safeCondition = validConditions.includes(condition) ? condition : 'Good';

    const fallbackImage =
      'https://lh3.googleusercontent.com/aida/ALJJyrAa54FIN_cdceQ26XwZsIv26g6hfd4c9VfGLq6u_XEGqsPAKubU11lRkof1iH0U463vxXpLaBhzaumtgjnV5IrEfQeXCfPNEODITsXCT4uQCV51HtMAiWwLFrXT_Yqh_E_sgfJq2u_LEiqvVh707_57Vfsmg8tXD7a1chvm06ridCGbUbM2y_Cko1gUyNw0apK0qINnpghNE78POGE_b6VXcD2GK-VwGc0V8qGhhClGPJAeVWO26SFswuhvRA';
    const finalImage = typeof imageUrl === 'string' && isSafeImageUrl(imageUrl.trim()) ? imageUrl.trim() : fallbackImage;

    const numCode = Math.floor(905 + Math.random() * 890);
    const newListing: Listing = {
      id: `lst-${crypto.randomBytes(3).toString('hex')}`,
      code: `LST-${numCode}`,
      ownerId: user.id,
      title: cleanTitle,
      description: cleanDesc,
      categorySlug: cat.slug,
      categoryLabel: cat.label,
      condition: safeCondition,
      pricePerDay: Math.round(rate * 100) / 100,
      securityDeposit: Number.isFinite(deposit) && deposit >= 0 ? Math.round(deposit * 100) / 100 : 0,
      locality: cleanLocality,
      exactPickupAddress:
        typeof exactPickupAddress === 'string' && exactPickupAddress.trim()
          ? exactPickupAddress.trim()
          : `${cleanLocality} Pickup Point (Shared on confirmation)`,
      distanceMiles: 1.1,
      availabilityLabel: 'Pending moderation',
      blockedDates: Array.isArray(blockedDates) ? blockedDates.filter((d) => typeof d === 'string') : [],
      includedAccessories: Array.isArray(includedAccessories)
        ? includedAccessories.filter((s) => typeof s === 'string' && s.trim()).slice(0, 8)
        : ['Inspected before handover', `Self-pickup in ${cleanLocality}`],
      rentalTerms: typeof rentalTerms === 'string' && rentalTerms.trim() ? rentalTerms.trim() : 'Return clean and on time.',
      imageUrl: finalImage,
      status: 'review',
      moderationReason: flaggedWord ? `Flagged keyword: ${flaggedWord}` : null,
      createdAt: new Date().toISOString(),
    };

    db.listings.unshift(newListing);
    saveDb();
    appendAudit(user.id, user.displayName, 'listing_created', 'listing', newListing.code, 'Submitted for moderation review', null, 'review');

    res.status(201).json({ listing: newListing });
  });

  app.patch('/api/listings/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const listing = db.listings.find((l) => l.id === req.params.id);
    if (!listing) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }
    if (listing.ownerId !== user.id && user.role !== 'admin') {
      res.status(403).json({ error: 'You do not have permission to edit this listing.' });
      return;
    }

    const activeBooking = db.rentals.find(
      (r) =>
        r.listingId === listing.id &&
        ['confirmed', 'ready_for_pickup', 'picked_up', 'due', 'overdue'].includes(r.status)
    );

    const { status, pricePerDay, blockedDates, title, description, locality, exactPickupAddress, availabilityLabel } = req.body || {};

    if (typeof pricePerDay === 'number' && pricePerDay !== listing.pricePerDay && activeBooking) {
      res.status(409).json({ error: 'Cannot change rental price while an active booking exists.' });
      return;
    }

    if (typeof locality === 'string' && locality.trim() && locality.trim() !== listing.locality && activeBooking) {
      res.status(409).json({ error: 'Cannot change pickup neighbourhood while an active booking exists.' });
      return;
    }

    if (typeof status === 'string') {
      if (status === 'paused' || status === 'published' || status === 'removed') {
        if (status === 'removed' && activeBooking) {
          res.status(409).json({ error: 'Cannot remove a listing with an active booking.' });
          return;
        }
        if (status === 'published' && (listing.status === 'review' || listing.status === 'rejected')) {
          res.status(403).json({ error: 'Listings in review must be approved by a moderator.' });
          return;
        }
        listing.status = status;
        if (status === 'paused' && typeof availabilityLabel !== 'string') {
          listing.availabilityLabel = 'Paused by owner';
        } else if (status === 'published' && listing.availabilityLabel === 'Paused by owner' && typeof availabilityLabel !== 'string') {
          listing.availabilityLabel = 'Available today';
        }
      }
    }

    if (typeof title === 'string' && title.trim().length >= 3) listing.title = title.trim();
    if (typeof description === 'string' && description.trim().length >= 10) listing.description = description.trim();
    if (typeof locality === 'string' && locality.trim().length >= 2) listing.locality = locality.trim();
    if (typeof exactPickupAddress === 'string' && exactPickupAddress.trim().length >= 4) {
      listing.exactPickupAddress = exactPickupAddress.trim();
    }
    if (typeof availabilityLabel === 'string' && availabilityLabel.trim().length >= 2) {
      listing.availabilityLabel = availabilityLabel.trim();
    }
    if (typeof pricePerDay === 'number' && pricePerDay >= 50) listing.pricePerDay = pricePerDay;
    if (Array.isArray(blockedDates)) {
      listing.blockedDates = blockedDates.filter((d) => typeof d === 'string');
    }

    // Notify pending borrowers if material terms changed
    if (typeof pricePerDay === 'number' || typeof description === 'string' || typeof locality === 'string') {
      const pendingReqs = db.rentals.filter((r) => r.listingId === listing.id && r.status === 'requested');
      for (const reqItem of pendingReqs) {
        db.notifications.unshift({
          id: `notif-${crypto.randomBytes(4).toString('hex')}`,
          recipientId: reqItem.borrowerId,
          title: `Listing updated · ${listing.title}`,
          message: `The owner updated details on ${listing.title}. Please review terms before payment.`,
          linkPath: `/listings/${listing.id}`,
          category: 'listing',
          read: false,
          deliveryStatus: 'delivered',
          createdAt: new Date().toISOString(),
        });
      }
    }

    saveDb();
    res.json({ listing });
  });

  // ===========================================================================
  // 5. RENTAL REQUEST, LIFECYCLE, PICKUP & RETURN (FR-RENT-01 .. FR-RENT-07)
  // ===========================================================================
  app.get('/api/rentals', requireAuth, (req: AuthedRequest, res) => {
    runDueAndOverdueChecks();
    const db = getDb();
    const user = req.authUser!;
    const myRentals = db.rentals
      .filter((r) => r.borrowerId === user.id || r.lenderId === user.id)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((r) => {
        const listing = db.listings.find((l) => l.id === r.listingId);
        const lender = db.users.find((u) => u.id === r.lenderId);
        const borrower = db.users.find((u) => u.id === r.borrowerId);
        const canSeeAddress = [
          'confirmed',
          'ready_for_pickup',
          'picked_up',
          'due',
          'overdue',
          'returned',
          'completed',
          'disputed',
        ].includes(r.status);
        const hasReviewed = db.reviews.some((rv) => rv.rentalId === r.id && rv.reviewerId === user.id);

        return {
          ...r,
          listingTitle: listing?.title || 'Item',
          listingImage: listing?.imageUrl || '',
          listingLocality: listing?.locality || '',
          exactPickupAddress: canSeeAddress ? listing?.exactPickupAddress || null : null,
          lenderSummary: lender ? toPublicUser(lender) : null,
          borrowerSummary: borrower ? toPublicUser(borrower) : null,
          myRole: r.borrowerId === user.id ? 'borrower' : 'lender',
          hasReviewed,
        };
      });

    res.json({ rentals: myRentals });
  });

  app.get('/api/rentals/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const rental = db.rentals.find((r) => r.id === req.params.id);
    if (!rental) {
      res.status(404).json({ error: 'Rental not found.' });
      return;
    }
    const isAdmin = ['admin', 'moderator', 'support', 'finance'].includes(user.role) || req.authPayload?.isAdminSession;
    if (rental.borrowerId !== user.id && rental.lenderId !== user.id && !isAdmin) {
      res.status(403).json({ error: 'You are not a participant in this rental.' });
      return;
    }

    const listing = db.listings.find((l) => l.id === rental.listingId);
    const lender = db.users.find((u) => u.id === rental.lenderId);
    const borrower = db.users.find((u) => u.id === rental.borrowerId);
    const canSeeAddress = [
      'confirmed',
      'ready_for_pickup',
      'picked_up',
      'due',
      'overdue',
      'returned',
      'completed',
      'disputed',
    ].includes(rental.status);
    const payment = db.payments.find((p) => p.rentalId === rental.id) || null;

    res.json({
      rental: {
        ...rental,
        listingTitle: listing?.title || 'Item',
        listingImage: listing?.imageUrl || '',
        listingLocality: listing?.locality || '',
        exactPickupAddress: canSeeAddress ? listing?.exactPickupAddress || null : null,
        lenderSummary: lender ? toPublicUser(lender) : null,
        borrowerSummary: borrower ? toPublicUser(borrower) : null,
      },
      payment,
    });
  });

  app.post('/api/rentals', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const { listingId, startDate, days, idempotencyKey } = req.body || {};

    if (typeof idempotencyKey === 'string' && idempotencyKey.trim()) {
      const existing = db.rentals.find((r) => r.idempotencyKey === idempotencyKey.trim() && r.borrowerId === user.id);
      if (existing) {
        res.status(200).json({ rental: existing, deduplicated: true });
        return;
      }
    }

    const listing = db.listings.find((l) => l.id === listingId);
    if (!listing || listing.status !== 'published') {
      res.status(400).json({ error: 'This listing is not currently available for requests.' });
      return;
    }
    if (listing.ownerId === user.id) {
      res.status(400).json({ error: 'You cannot request to rent your own listing.' });
      return;
    }

    const cleanDays = Number(days);
    if (!Number.isInteger(cleanDays) || cleanDays < 1 || cleanDays > 30) {
      res.status(400).json({ error: 'Duration must be between 1 and 30 days.' });
      return;
    }

    const cleanStart = typeof startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(startDate) ? startDate : new Date().toISOString().slice(0, 10);
    const startDt = new Date(`${cleanStart}T12:00:00Z`);
    const endDt = new Date(startDt.getTime() + cleanDays * 86_400_000);
    const cleanEnd = endDt.toISOString().slice(0, 10);

    const blockedConflict = listing.blockedDates.some((d) => d >= cleanStart && d <= cleanEnd);
    if (blockedConflict) {
      res.status(409).json({ error: 'Selected dates include dates blocked by the owner.' });
      return;
    }

    const bookingConflict = db.rentals.some(
      (r) =>
        r.listingId === listing.id &&
        ['accepted', 'payment_pending', 'confirmed', 'ready_for_pickup', 'picked_up', 'due', 'overdue'].includes(r.status) &&
        datesOverlap(cleanStart, cleanEnd, r.startDate, r.endDate)
    );
    if (bookingConflict) {
      res.status(409).json({ error: 'Those dates are already reserved by another accepted booking.' });
      return;
    }

    const subtotal = Math.round(listing.pricePerDay * cleanDays * 100) / 100;
    const rate = db.config.commissionRate;
    const platformFee = Math.round(subtotal * rate * 100) / 100;
    const deposit = listing.securityDeposit || 0;
    const totalDue = Math.round((subtotal + platformFee + deposit) * 100) / 100;
    const reqNum = Math.floor(8500 + Math.random() * 1400);

    const newRental: Rental = {
      id: `rnt-${crypto.randomBytes(3).toString('hex')}`,
      code: `REQ-${reqNum}`,
      listingId: listing.id,
      borrowerId: user.id,
      lenderId: listing.ownerId,
      startDate: cleanStart,
      endDate: cleanEnd,
      days: cleanDays,
      dailyRate: listing.pricePerDay,
      subtotal,
      platformFee,
      commissionRate: rate,
      commissionRuleVersion: db.config.commissionRuleVersion,
      securityDeposit: deposit,
      totalDue,
      status: 'requested',
      paymentStatus: 'unpaid',
      receiptCode: null,
      pickupBorrowerAckAt: null,
      pickupLenderAckAt: null,
      returnBorrowerAckAt: null,
      returnLenderAckAt: null,
      cancellationFee: 0,
      refundAmount: 0,
      idempotencyKey: typeof idempotencyKey === 'string' ? idempotencyKey.trim() : null,
      flaggedForReview: false,
      dueReminderSent: false,
      overdueNoticeSent: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    db.rentals.unshift(newRental);
    db.notifications.unshift({
      id: `notif-${crypto.randomBytes(4).toString('hex')}`,
      recipientId: listing.ownerId,
      title: `New rental request · ${listing.title} (${newRental.code})`,
      message: `${user.displayName} requested ${cleanStart} to ${cleanEnd} (${cleanDays} days) · ₹${subtotal.toFixed(2)} payout.`,
      linkPath: '/my-listings',
      category: 'rental',
      read: false,
      deliveryStatus: 'delivered',
      createdAt: new Date().toISOString(),
    });

    saveDb();
    appendAudit(user.id, user.displayName, 'rental_requested', 'rental', newRental.code, 'Borrower submitted rental request', null, 'requested');

    res.status(201).json({ rental: newRental });
  });

  app.post('/api/rentals/:id/decision', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const rental = db.rentals.find((r) => r.id === req.params.id);
    if (!rental) {
      res.status(404).json({ error: 'Rental request not found.' });
      return;
    }
    if (rental.lenderId !== user.id) {
      res.status(403).json({ error: 'Only the item lender can accept or decline this request.' });
      return;
    }
    if (rental.status !== 'requested') {
      res.status(409).json({ error: `Request is already ${rental.status}.` });
      return;
    }

    const decision = req.body?.decision;
    if (decision !== 'accept' && decision !== 'decline') {
      res.status(400).json({ error: 'Decision must be "accept" or "decline".' });
      return;
    }

    const listing = db.listings.find((l) => l.id === rental.listingId);

    if (decision === 'accept') {
      // Atomic overlap check before accepting (FR-RENT-03)
      const conflictingAccepted = db.rentals.find(
        (other) =>
          other.id !== rental.id &&
          other.listingId === rental.listingId &&
          ['accepted', 'payment_pending', 'confirmed', 'ready_for_pickup', 'picked_up', 'due', 'overdue'].includes(other.status) &&
          datesOverlap(rental.startDate, rental.endDate, other.startDate, other.endDate)
      );
      if (conflictingAccepted) {
        res.status(409).json({
          error: `Availability conflict: dates overlap with accepted booking ${conflictingAccepted.code}.`,
        });
        return;
      }

      rental.status = 'payment_pending';
      rental.updatedAt = new Date().toISOString();

      db.notifications.unshift({
        id: `notif-${crypto.randomBytes(4).toString('hex')}`,
        recipientId: rental.borrowerId,
        title: `${user.displayName} accepted your rental request (${rental.code})`,
        message: `Complete itemized payment (₹${rental.totalDue.toFixed(2)}) for ${listing?.title || 'item'} to confirm pickup.`,
        linkPath: `/checkout/${rental.id}`,
        category: 'rental',
        read: false,
        deliveryStatus: 'delivered',
        createdAt: new Date().toISOString(),
      });
      appendAudit(user.id, user.displayName, 'rental_accepted', 'rental', rental.code, 'Lender accepted dates', 'requested', 'payment_pending');
    } else {
      rental.status = 'declined';
      rental.updatedAt = new Date().toISOString();
      db.notifications.unshift({
        id: `notif-${crypto.randomBytes(4).toString('hex')}`,
        recipientId: rental.borrowerId,
        title: `Request declined (${rental.code})`,
        message: `${user.displayName} could not accept those dates for ${listing?.title || 'item'}. Browse nearby alternatives.`,
        linkPath: '/',
        category: 'rental',
        read: false,
        deliveryStatus: 'delivered',
        createdAt: new Date().toISOString(),
      });
      appendAudit(user.id, user.displayName, 'rental_declined', 'rental', rental.code, 'Lender declined request', 'requested', 'declined');
    }

    saveDb();
    res.json({ rental });
  });

  app.post('/api/rentals/:id/cancel', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const rental = db.rentals.find((r) => r.id === req.params.id);
    if (!rental) {
      res.status(404).json({ error: 'Rental not found.' });
      return;
    }
    if (rental.borrowerId !== user.id && rental.lenderId !== user.id) {
      res.status(403).json({ error: 'Not authorized to cancel this rental.' });
      return;
    }
    if (['picked_up', 'due', 'overdue', 'returned', 'completed', 'cancelled', 'declined'].includes(rental.status)) {
      res.status(409).json({ error: `Rental cannot be cancelled in "${rental.status}" state.` });
      return;
    }

    const prior = rental.status;
    let cancellationFee = 0;
    let refundAmount = 0;
    if (rental.paymentStatus === 'succeeded') {
      // Configurable pilot policy: full refund minus platform fee if cancelled before pickup
      cancellationFee = rental.platformFee;
      refundAmount = Math.round((rental.totalDue - cancellationFee) * 100) / 100;
      const payment = db.payments.find((p) => p.rentalId === rental.id && p.status === 'succeeded');
      if (payment) {
        payment.status = refundAmount === payment.amount ? 'refunded' : 'partially_refunded';
        payment.refundAmount = refundAmount;
        payment.refundReason = 'Cancelled prior to handover';
      }
      rental.paymentStatus = refundAmount === rental.totalDue ? 'refunded' : 'partially_refunded';
    }

    rental.status = 'cancelled';
    rental.cancellationFee = cancellationFee;
    rental.refundAmount = refundAmount;
    rental.updatedAt = new Date().toISOString();

    const counterpartyId = user.id === rental.borrowerId ? rental.lenderId : rental.borrowerId;
    db.notifications.unshift({
      id: `notif-${crypto.randomBytes(4).toString('hex')}`,
      recipientId: counterpartyId,
      title: `Rental cancelled · ${rental.code}`,
      message: `${user.displayName} cancelled ${rental.code}. Refund outcome: ₹${refundAmount.toFixed(2)}.`,
      linkPath: '/my-rentals',
      category: 'rental',
      read: false,
      deliveryStatus: 'delivered',
      createdAt: new Date().toISOString(),
    });

    saveDb();
    appendAudit(user.id, user.displayName, 'rental_cancelled', 'rental', rental.code, 'Cancelled under policy', prior, 'cancelled');
    res.json({ rental });
  });

  app.post('/api/rentals/:id/pickup', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const rental = db.rentals.find((r) => r.id === req.params.id);
    if (!rental) {
      res.status(404).json({ error: 'Rental not found.' });
      return;
    }
    if (rental.borrowerId !== user.id && rental.lenderId !== user.id) {
      res.status(403).json({ error: 'Only rental participants can acknowledge pickup.' });
      return;
    }
    if (!['confirmed', 'ready_for_pickup', 'picked_up'].includes(rental.status)) {
      res.status(409).json({ error: 'Payment confirmation is required before pickup acknowledgement.' });
      return;
    }

    const exceptionNote = typeof req.body?.exceptionNote === 'string' ? req.body.exceptionNote.trim() : '';
    if (exceptionNote) {
      const caseNum = Math.floor(110 + Math.random() * 880);
      const newCase = {
        id: `case-${caseNum}`,
        code: `CASE-${caseNum}`,
        rentalId: rental.id,
        listingId: rental.listingId,
        reporterId: user.id,
        category: 'Condition discrepancy at pickup',
        description: exceptionNote,
        evidenceSummary: 'Logged during pickup inspection',
        status: 'open' as const,
        resolutionNote: null,
        refundIssued: 0,
        assignedRole: 'Operations Specialist',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      rental.status = 'disputed';
      rental.flaggedForReview = true;
      rental.updatedAt = new Date().toISOString();
      db.cases.unshift(newCase);
      saveDb();
      appendAudit(user.id, user.displayName, 'pickup_exception_opened', 'case', newCase.code, exceptionNote, 'confirmed', 'disputed');
      res.json({ rental, supportCase: newCase });
      return;
    }

    const now = new Date().toISOString();
    const prior = rental.status;
    if (user.id === rental.borrowerId) rental.pickupBorrowerAckAt = now;
    if (user.id === rental.lenderId) rental.pickupLenderAckAt = now;
    rental.status = 'picked_up';
    rental.updatedAt = now;

    const counterpartyId = user.id === rental.borrowerId ? rental.lenderId : rental.borrowerId;
    db.notifications.unshift({
      id: `notif-${crypto.randomBytes(4).toString('hex')}`,
      recipientId: counterpartyId,
      title: `Pickup acknowledged · ${rental.code}`,
      message: `${user.displayName} confirmed item handover. Due back ${rental.endDate}.`,
      linkPath: '/my-rentals',
      category: 'rental',
      read: false,
      deliveryStatus: 'delivered',
      createdAt: now,
    });

    saveDb();
    appendAudit(user.id, user.displayName, 'pickup_acknowledged', 'rental', rental.code, 'Handover recorded', prior, 'picked_up');
    res.json({ rental });
  });

  app.post('/api/rentals/:id/return', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const rental = db.rentals.find((r) => r.id === req.params.id);
    if (!rental) {
      res.status(404).json({ error: 'Rental not found.' });
      return;
    }
    if (rental.borrowerId !== user.id && rental.lenderId !== user.id) {
      res.status(403).json({ error: 'Only rental participants can acknowledge return.' });
      return;
    }
    if (!['picked_up', 'due', 'overdue', 'returned'].includes(rental.status)) {
      res.status(409).json({ error: 'Item must be picked up before recording return.' });
      return;
    }

    const now = new Date().toISOString();
    const prior = rental.status;
    if (user.id === rental.borrowerId) rental.returnBorrowerAckAt = now;
    if (user.id === rental.lenderId) rental.returnLenderAckAt = now;

    if (rental.returnBorrowerAckAt && rental.returnLenderAckAt) {
      rental.status = 'completed';
      const borrower = db.users.find((u) => u.id === rental.borrowerId);
      const lender = db.users.find((u) => u.id === rental.lenderId);
      if (borrower) borrower.completedRentalsCount += 1;
      if (lender) lender.completedRentalsCount += 1;

      // Mark lender payout eligible
      const payout = db.payouts.find((p) => p.rentalId === rental.id);
      if (payout) {
        payout.status = 'paid';
      } else {
        db.payouts.unshift({
          id: `set-${crypto.randomBytes(3).toString('hex')}`,
          reference: `SET-${Math.floor(210 + Math.random() * 780)}`,
          lenderId: rental.lenderId,
          rentalId: rental.id,
          netAmount: rental.subtotal,
          status: 'paid',
          createdAt: now,
        });
      }
    } else {
      rental.status = 'returned';
    }
    rental.updatedAt = now;

    const counterpartyId = user.id === rental.borrowerId ? rental.lenderId : rental.borrowerId;
    db.notifications.unshift({
      id: `notif-${crypto.randomBytes(4).toString('hex')}`,
      recipientId: counterpartyId,
      title: rental.status === 'completed' ? `Rental completed · ${rental.code}` : `Return recorded · ${rental.code}`,
      message:
        rental.status === 'completed'
          ? 'Both parties confirmed return. You can now leave a community review.'
          : `${user.displayName} recorded item return. Please confirm receipt to close the rental.`,
      linkPath: rental.borrowerId === counterpartyId ? '/my-rentals' : '/my-listings',
      category: 'rental',
      read: false,
      deliveryStatus: 'delivered',
      createdAt: now,
    });

    saveDb();
    appendAudit(user.id, user.displayName, 'return_acknowledged', 'rental', rental.code, 'Return acknowledgement recorded', prior, rental.status);
    res.json({ rental });
  });

  // ===========================================================================
  // 6. PAYMENTS & COMMISSION (FR-PAY-01 .. FR-PAY-07)
  // ===========================================================================
  app.post('/api/payments/checkout', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const { rentalId, idempotencyKey, simulateOutcome } = req.body || {};

    const rental = db.rentals.find((r) => r.id === rentalId);
    if (!rental) {
      res.status(404).json({ error: 'Rental not found.' });
      return;
    }
    if (rental.borrowerId !== user.id) {
      res.status(403).json({ error: 'Only the borrower on this rental can initiate payment.' });
      return;
    }
    if (rental.paymentStatus === 'succeeded') {
      const existingPay = db.payments.find((p) => p.rentalId === rental.id && p.status === 'succeeded');
      res.json({ rental, payment: existingPay, deduplicated: true });
      return;
    }

    const cleanKey = typeof idempotencyKey === 'string' && idempotencyKey.trim() ? idempotencyKey.trim() : `pay-${rental.id}`;
    const existingCheckout = resolveExistingCheckout(
      db.payments as PaymentRecord[],
      rental.id,
      user.id,
      cleanKey
    );
    if (existingCheckout.kind === 'conflict') {
      res.status(409).json({ error: 'Idempotency key cannot be reused for a different checkout.' });
      return;
    }
    if (existingCheckout.kind === 'replay') {
      res.json({ rental, payment: existingCheckout.payment, deduplicated: true });
      return;
    }
    if (!isRentalReadyForCheckout(rental)) {
      res.status(409).json({ error: 'Rental is not ready for payment.' });
      return;
    }
    if (env.isProduction) {
      res.status(503).json({ error: 'Payment provider is not configured for production checkout.' });
      return;
    }

    if (simulateOutcome === 'failed') {
      const failedPay = {
        id: `pay-${crypto.randomBytes(3).toString('hex')}`,
        reference: `PAY-${Math.floor(8820 + Math.random() * 1100)}`,
        receiptCode: '',
        rentalId: rental.id,
        payerId: user.id,
        amount: rental.totalDue,
        commissionAmount: rental.platformFee,
        commissionRate: rental.commissionRate,
        ruleVersion: rental.commissionRuleVersion,
        status: 'failed' as const,
        providerCode: 'razorpay_upi_pilot',
        idempotencyKey: `${cleanKey}-fail-${Date.now()}`,
        refundAmount: 0,
        refundReason: null,
        createdAt: new Date().toISOString(),
      };
      rental.paymentStatus = 'failed';
      rental.updatedAt = new Date().toISOString();
      db.payments.unshift(failedPay);
      saveDb();
      appendAudit(user.id, user.displayName, 'payment_failed', 'payment', failedPay.reference, 'Provider declined authorization', 'unpaid', 'failed');
      res.status(402).json({ error: 'Payment authorization failed. No amount was debited. You may safely retry.', payment: failedPay });
      return;
    }

    const receiptCode = `RCP-${Math.floor(8840 + Math.random() * 1100)}`;
    const payRef = `PAY-${Math.floor(8820 + Math.random() * 1100)}`;
    const payment = {
      id: `pay-${crypto.randomBytes(3).toString('hex')}`,
      reference: payRef,
      receiptCode,
      rentalId: rental.id,
      payerId: user.id,
      amount: rental.totalDue,
      commissionAmount: rental.platformFee,
      commissionRate: rental.commissionRate,
      ruleVersion: rental.commissionRuleVersion,
      status: 'succeeded' as const,
      providerCode: 'razorpay_upi_pilot',
      idempotencyKey: cleanKey,
      refundAmount: 0,
      refundReason: null,
      createdAt: new Date().toISOString(),
    };

    rental.paymentStatus = 'succeeded';
    rental.status = 'confirmed';
    rental.receiptCode = receiptCode;
    rental.updatedAt = new Date().toISOString();
    db.payments.unshift(payment);

    db.payouts.unshift({
      id: `set-${crypto.randomBytes(3).toString('hex')}`,
      reference: `SET-${Math.floor(210 + Math.random() * 780)}`,
      lenderId: rental.lenderId,
      rentalId: rental.id,
      netAmount: rental.subtotal,
      status: 'pending',
      createdAt: new Date().toISOString(),
    });

    const listing = db.listings.find((l) => l.id === rental.listingId);
    db.notifications.unshift({
      id: `notif-${crypto.randomBytes(4).toString('hex')}`,
      recipientId: rental.lenderId,
      title: `Payment confirmed · ${rental.code}`,
      message: `${user.displayName} paid ₹${rental.totalDue.toFixed(2)} for ${listing?.title || 'your item'}. Ready for pickup coordination.`,
      linkPath: '/my-listings',
      category: 'payment',
      read: false,
      deliveryStatus: 'delivered',
      createdAt: new Date().toISOString(),
    });

    saveDb();
    appendAudit(user.id, user.displayName, 'payment_captured', 'payment', payRef, `Receipt ${receiptCode} issued`, 'payment_pending', 'confirmed');
    res.json({
      rental: {
        ...rental,
        exactPickupAddress: listing?.exactPickupAddress || null,
      },
      payment,
    });
  });

  // ===========================================================================
  // 7. NOTIFICATIONS (FR-NOTIF-01 .. FR-NOTIF-03)
  // ===========================================================================
  app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const items = db.notifications
      .filter((n) => n.recipientId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ notifications: items, unreadCount: items.filter((n) => !n.read).length });
  });

  app.post('/api/notifications/mark-all-read', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    for (const n of db.notifications) {
      if (n.recipientId === user.id) n.read = true;
    }
    saveDb();
    res.json({ ok: true });
  });

  app.patch('/api/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const item = db.notifications.find((n) => n.id === req.params.id && n.recipientId === user.id);
    if (!item) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    item.read = true;
    saveDb();
    res.json({ notification: item });
  });

  // ===========================================================================
  // 8. REVIEWS & SUPPORT / DISPUTES (FR-TRUST-01 .. FR-TRUST-04)
  // ===========================================================================
  app.post('/api/reviews', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const { rentalId, rating, comment } = req.body || {};

    const rental = db.rentals.find((r) => r.id === rentalId);
    if (!rental) {
      res.status(404).json({ error: 'Rental not found.' });
      return;
    }
    if (rental.status !== 'completed') {
      res.status(409).json({ error: 'Reviews can only be submitted after a rental is completed.' });
      return;
    }
    if (rental.borrowerId !== user.id && rental.lenderId !== user.id) {
      res.status(403).json({ error: 'Only participants in this rental can submit a review.' });
      return;
    }

    const existing = db.reviews.find((rv) => rv.rentalId === rental.id && rv.reviewerId === user.id);
    if (existing) {
      res.status(409).json({ error: 'You have already submitted a review for this rental.' });
      return;
    }

    const numRating = Number(rating);
    if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
      return;
    }

    const reviewerRole = rental.borrowerId === user.id ? 'borrower' : 'lender';
    const revieweeId = reviewerRole === 'borrower' ? rental.lenderId : rental.borrowerId;
    const review = {
      id: `rev-${crypto.randomBytes(3).toString('hex')}`,
      rentalId: rental.id,
      reviewerId: user.id,
      revieweeId,
      reviewerRole: reviewerRole as 'borrower' | 'lender',
      rating: numRating,
      comment: typeof comment === 'string' ? comment.trim().slice(0, 600) : '',
      visible: true,
      createdAt: new Date().toISOString(),
    };

    db.reviews.unshift(review);

    const reviewee = db.users.find((u) => u.id === revieweeId);
    if (reviewee) {
      const allForUser = db.reviews.filter((rv) => rv.revieweeId === revieweeId && rv.visible);
      const avg = allForUser.reduce((s, r) => s + r.rating, 0) / Math.max(1, allForUser.length);
      reviewee.rating = Math.round(((reviewee.rating + avg) / 2) * 10) / 10;
    }

    saveDb();
    res.status(201).json({ review });
  });

  app.get('/api/cases', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const myCases = db.cases.filter(
      (c) =>
        c.reporterId === user.id ||
        db.rentals.some((r) => r.id === c.rentalId && (r.borrowerId === user.id || r.lenderId === user.id))
    );
    res.json({ cases: myCases });
  });

  app.post('/api/cases', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const { rentalId, listingId, category, description, evidenceSummary } = req.body || {};

    const cleanCat = typeof category === 'string' && category.trim() ? category.trim() : 'General issue';
    const cleanDesc = typeof description === 'string' ? description.trim() : '';
    if (cleanDesc.length < 10) {
      res.status(400).json({ error: 'Please provide at least 10 characters describing the issue.' });
      return;
    }

    const rental = typeof rentalId === 'string' ? db.rentals.find((r) => r.id === rentalId || r.code === rentalId) : undefined;
    const listing =
      typeof listingId === 'string'
        ? db.listings.find((l) => l.id === listingId)
        : rental
          ? db.listings.find((l) => l.id === rental.listingId)
          : undefined;

    const caseNum = Math.floor(112 + Math.random() * 880);
    const newCase = {
      id: `case-${caseNum}`,
      code: `CASE-${caseNum}`,
      rentalId: rental?.id || null,
      listingId: listing?.id || null,
      reporterId: user.id,
      category: cleanCat,
      description: cleanDesc,
      evidenceSummary: typeof evidenceSummary === 'string' && evidenceSummary.trim() ? evidenceSummary.trim() : 'Submitted via Trust & Safety intake form',
      status: 'open' as const,
      resolutionNote: null,
      refundIssued: 0,
      assignedRole: 'Operations Specialist',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (rental && !['completed', 'cancelled', 'declined'].includes(rental.status)) {
      rental.status = 'disputed';
      rental.flaggedForReview = true;
      rental.updatedAt = new Date().toISOString();
    }

    db.cases.unshift(newCase);
    db.notifications.unshift({
      id: `notif-${crypto.randomBytes(4).toString('hex')}`,
      recipientId: user.id,
      title: `Support case opened · ${newCase.code}`,
      message: `Your ${cleanCat.toLowerCase()} report has been routed to Operations.`,
      linkPath: '/my-rentals',
      category: 'support',
      read: false,
      deliveryStatus: 'delivered',
      createdAt: new Date().toISOString(),
    });

    saveDb();
    appendAudit(user.id, user.displayName, 'support_case_opened', 'case', newCase.code, cleanCat, null, 'open');
    res.status(201).json({ supportCase: newCase });
  });

  // ===========================================================================
  // 9. ADMIN & OPERATIONS CONSOLE (FR-ADM-01 .. FR-ADM-06)
  // ===========================================================================
  app.get('/api/admin/bootstrap-status', (_req, res) => {
    res.json(isAdminConfigured());
  });

  app.post('/api/admin/bootstrap', (req, res) => {
    const status = isAdminConfigured();
    if (status.envConfigured || status.claimed) {
      res.status(409).json({ error: 'Operations Console passcode is already configured.' });
      return;
    }
    const { passcode } = req.body || {};
    if (typeof passcode !== 'string' || passcode.trim().length < 8) {
      res.status(400).json({ error: 'Choose an operations passcode of at least 8 characters.' });
      return;
    }
    const db = getDb();
    db.config.adminPasscodeHash = hashPassword(passcode.trim());
    saveDb();

    const opsUser = db.users.find((u) => u.id === 'usr-ops')!;
    const token = signSessionToken(opsUser, true);
    appendAudit(opsUser.id, opsUser.displayName, 'admin_console_claimed', 'config', 'admin_passcode', 'First-run operations console passcode configured', null, 'claimed');
    res.json({ token, user: sanitizeUserSelf(opsUser), isAdminSession: true });
  });

  app.post('/api/admin/login', (req, res) => {
    const rateKey = `admin:${req.ip}`;
    const rate = checkRateLimit(rateKey);
    if (!rate.allowed) {
      res.status(429).json({ error: `Too many failed attempts. Retry in ${rate.retryAfterSec}s.` });
      return;
    }
    const { passcode } = req.body || {};
    if (typeof passcode !== 'string' || !verifyAdminPasscode(passcode.trim())) {
      recordFailedAuthAttempt(rateKey);
      appendAudit('anonymous', 'ops_attempt', 'admin_login_failed', 'auth', 'ops_console', 'Invalid operations passcode', null, 'denied');
      res.status(401).json({ error: 'Invalid operations passcode.' });
      return;
    }
    clearFailedAuthAttempts(rateKey);
    const db = getDb();
    const opsUser = db.users.find((u) => u.id === 'usr-ops')!;
    const token = signSessionToken(opsUser, true);
    appendAudit(opsUser.id, opsUser.displayName, 'admin_login_succeeded', 'auth', 'ops_console', 'Privileged operations session started', null, 'active');
    res.json({ token, user: sanitizeUserSelf(opsUser), isAdminSession: true });
  });

  app.get('/api/admin/overview', requireAdminRole, (_req, res) => {
    runDueAndOverdueChecks();
    const db = getDb();
    const moderationQueue = db.listings
      .filter((l) => l.status === 'review' || l.status === 'rejected')
      .map((l) => {
        const owner = db.users.find((u) => u.id === l.ownerId);
        return { ...l, ownerName: owner?.displayName || 'Member' };
      });
    const allListings = db.listings.map((l) => {
      const owner = db.users.find((u) => u.id === l.ownerId);
      return { ...l, ownerName: owner?.displayName || 'Member' };
    });
    const cases = db.cases.map((c) => {
      const reporter = db.users.find((u) => u.id === c.reporterId);
      const rental = db.rentals.find((r) => r.id === c.rentalId);
      const listing = db.listings.find((l) => l.id === c.listingId);
      return {
        ...c,
        reporterName: reporter?.displayName || 'Member',
        rentalCode: rental?.code || 'N/A',
        listingTitle: listing?.title || 'Listing',
      };
    });
    const users = db.users
      .filter((u) => u.role === 'member')
      .map((u) => ({
        id: u.id,
        displayName: u.displayName,
        locality: u.locality,
        verified: u.verified,
        status: u.status,
        completedRentalsCount: u.completedRentalsCount,
        rating: u.rating,
      }));

    res.json({
      kpis: {
        monthlyCompletedRentals: 84 + db.rentals.filter((r) => r.status === 'completed').length,
        pendingListingReviews: db.listings.filter((l) => l.status === 'review').length,
        openDisputes: db.cases.filter((c) => c.status === 'open' || c.status === 'investigating').length,
        totalCommission: Math.round(db.payments.filter((p) => p.status === 'succeeded').reduce((s, p) => s + p.commissionAmount, 0) * 100) / 100,
      },
      moderationQueue,
      allListings,
      cases,
      payments: db.payments,
      users,
      categories: db.categories,
      config: {
        city: db.config.city,
        currency: db.config.currency,
        commissionRate: db.config.commissionRate,
        commissionRuleVersion: db.config.commissionRuleVersion,
      },
      auditLog: db.auditLog,
    });
  });

  app.post('/api/admin/listings/:id/moderate', requirePermission('moderateListings'), (req: AuthedRequest, res) => {
    const db = getDb();
    const actor = req.authUser!;
    const listing = db.listings.find((l) => l.id === req.params.id);
    if (!listing) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }

    const { decision, reason } = req.body || {};
    const cleanReason = typeof reason === 'string' && reason.trim() ? reason.trim() : 'Moderation decision recorded';
    const prior = listing.status;

    if (decision === 'approve') {
      listing.status = 'published';
      listing.availabilityLabel = 'Available today';
      listing.moderationReason = cleanReason;
    } else if (decision === 'reject') {
      listing.status = 'rejected';
      listing.moderationReason = cleanReason;
    } else if (decision === 'suspend') {
      listing.status = 'paused';
      listing.moderationReason = cleanReason;
    } else {
      res.status(400).json({ error: 'Invalid moderation decision.' });
      return;
    }

    db.notifications.unshift({
      id: `notif-${crypto.randomBytes(4).toString('hex')}`,
      recipientId: listing.ownerId,
      title: `Listing ${listing.status === 'published' ? 'approved' : listing.status} · ${listing.title}`,
      message: `${listing.title} (${listing.code}): ${cleanReason}`,
      linkPath: '/my-listings',
      category: 'listing',
      read: false,
      deliveryStatus: 'delivered',
      createdAt: new Date().toISOString(),
    });

    saveDb();
    appendAudit(actor.id, 'mod_admin', `listing_${decision}`, 'listing', listing.code, cleanReason, prior, listing.status);
    res.json({ listing });
  });

  app.post('/api/admin/cases/:id/resolve', requirePermission('resolveCases'), (req: AuthedRequest, res) => {
    const db = getDb();
    const actor = req.authUser!;
    const supportCase = db.cases.find((c) => c.id === req.params.id);
    if (!supportCase) {
      res.status(404).json({ error: 'Support case not found.' });
      return;
    }

    const { resolutionNote, refundAmount } = req.body || {};
    const cleanNote = typeof resolutionNote === 'string' && resolutionNote.trim() ? resolutionNote.trim() : 'Resolved by Operations';
    const refund = Number(refundAmount || 0);
    if (!isCurrencyAmount(refund)) {
      res.status(400).json({ error: 'Refund amount must be a non-negative amount with at most two decimal places.' });
      return;
    }
    if (refund > 0 && !hasAdminPermission(actor.role, 'issueRefunds')) {
      res.status(403).json({ error: 'Only finance operators or administrators can issue refunds.' });
      return;
    }
    const linkedRental = supportCase.rentalId
      ? db.rentals.find((r) => r.id === supportCase.rentalId)
      : undefined;
    const linkedPayment = linkedRental
      ? db.payments.find((p) => p.rentalId === linkedRental.id && ['succeeded', 'partially_refunded'].includes(p.status))
      : undefined;
    if (refund > 0 && (!linkedPayment || !linkedRental)) {
      res.status(409).json({ error: 'A captured payment is required before issuing a refund.' });
      return;
    }
    if (refund > 0 && linkedPayment && !isRefundWithinBalance(linkedPayment.amount, linkedPayment.refundAmount, refund)) {
      res.status(400).json({ error: 'Refund amount exceeds the remaining refundable balance.' });
      return;
    }
    const prior = supportCase.status;

    supportCase.status = 'resolved';
    supportCase.resolutionNote = cleanNote;
    supportCase.refundIssued = Math.round(refund * 100) / 100;
    supportCase.updatedAt = new Date().toISOString();

    if (supportCase.rentalId) {
      const rental = db.rentals.find((r) => r.id === supportCase.rentalId);
      if (rental) {
        rental.status = 'completed';
        rental.refundAmount = Math.min(rental.totalDue, rental.refundAmount + supportCase.refundIssued);
        rental.updatedAt = new Date().toISOString();
        const payment = db.payments.find((p) => p.rentalId === rental.id && ['succeeded', 'partially_refunded'].includes(p.status));
        if (payment && supportCase.refundIssued > 0) {
          payment.refundAmount = Math.min(payment.amount, payment.refundAmount + supportCase.refundIssued);
          payment.refundReason = cleanNote;
          payment.status = payment.refundAmount >= payment.amount ? 'refunded' : 'partially_refunded';
        }
        for (const pid of [rental.borrowerId, rental.lenderId]) {
          db.notifications.unshift({
            id: `notif-${crypto.randomBytes(4).toString('hex')}`,
            recipientId: pid,
            title: `Case resolved · ${supportCase.code}`,
            message: `${cleanNote}${supportCase.refundIssued > 0 ? ` (₹${supportCase.refundIssued.toFixed(2)} refund issued)` : ''}`,
            linkPath: '/my-rentals',
            category: 'support',
            read: false,
            deliveryStatus: 'delivered',
            createdAt: new Date().toISOString(),
          });
        }
      }
    }

    saveDb();
    appendAudit(
      actor.id,
      'ops_admin',
      'dispute_resolved',
      'case',
      supportCase.code,
      `${cleanNote}${supportCase.refundIssued > 0 ? ` · Refund ₹${supportCase.refundIssued.toFixed(2)}` : ''}`,
      prior,
      'resolved'
    );
    res.json({ supportCase });
  });

  app.post('/api/admin/users/:id/status', requirePermission('manageUsers'), (req: AuthedRequest, res) => {
    const db = getDb();
    const actor = req.authUser!;
    const target = db.users.find((u) => u.id === req.params.id && u.role === 'member');
    if (!target) {
      res.status(404).json({ error: 'Member account not found.' });
      return;
    }
    const { status, reason } = req.body || {};
    if (status !== 'active' && status !== 'suspended') {
      res.status(400).json({ error: 'Status must be "active" or "suspended".' });
      return;
    }
    const cleanReason = typeof reason === 'string' && reason.trim() ? reason.trim() : 'Administrative action';
    const prior = target.status;
    target.status = status;

    if (status === 'suspended') {
      for (const r of db.rentals) {
        if ((r.borrowerId === target.id || r.lenderId === target.id) && ['confirmed', 'picked_up', 'due', 'overdue'].includes(r.status)) {
          r.flaggedForReview = true;
        }
      }
    }

    saveDb();
    appendAudit(actor.id, 'ops_admin', `user_${status}`, 'user', target.id, cleanReason, prior, status);
    res.json({ user: toPublicUser(target), status: target.status });
  });

  app.post('/api/admin/config', requireAdminRole, (req: AuthedRequest, res) => {
    const db = getDb();
    const actor = req.authUser!;
    const { commissionRate, categoryId, categoryActive, city } = req.body || {};

    const changesCity = city !== undefined;
    const changesCommission = commissionRate !== undefined;
    const changesCategory = categoryId !== undefined || categoryActive !== undefined;
    if (!changesCity && !changesCommission && !changesCategory) {
      res.status(400).json({ error: 'Provide at least one supported configuration change.' });
      return;
    }
    if ((changesCity || changesCategory) && !hasAdminPermission(actor.role, 'manageConfig')) {
      res.status(403).json({ error: 'Only administrators can change the city or categories.' });
      return;
    }
    if (changesCommission && !hasAdminPermission(actor.role, 'manageCommission')) {
      res.status(403).json({ error: 'Only finance operators or administrators can change commission.' });
      return;
    }
    if (changesCity && (typeof city !== 'string' || city.trim().length < 2 || city.trim().length > 80)) {
      res.status(400).json({ error: 'City must be between 2 and 80 characters.' });
      return;
    }
    if (changesCommission && (typeof commissionRate !== 'number' || commissionRate < 0 || commissionRate > 0.3)) {
      res.status(400).json({ error: 'Commission rate must be between 0 and 0.3.' });
      return;
    }
    if (changesCategory && (typeof categoryId !== 'string' || typeof categoryActive !== 'boolean')) {
      res.status(400).json({ error: 'Provide a category ID and active state together.' });
      return;
    }
    if (changesCategory && !db.categories.some((category) => category.id === categoryId)) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }

    if (typeof city === 'string' && city.trim().length >= 2 && city.trim() !== db.config.city) {
      const priorCity = db.config.city;
      db.config.city = city.trim();
      appendAudit(actor.id, 'ops_admin', 'pilot_city_updated', 'config', 'city', 'Updated active service area location', priorCity, db.config.city);
    }

    if (typeof commissionRate === 'number' && commissionRate >= 0 && commissionRate <= 0.3) {
      const priorRate = String(db.config.commissionRate);
      db.config.commissionRate = Math.round(commissionRate * 1000) / 1000;
      db.config.commissionRuleVersion = `v1.${Math.round(commissionRate * 100)}-${Date.now().toString().slice(-4)}`;
      appendAudit(actor.id, 'ops_admin', 'commission_config_updated', 'config', 'commissionRate', 'Updated platform commission rate', priorRate, String(db.config.commissionRate));
    }

    if (typeof categoryId === 'string' && typeof categoryActive === 'boolean') {
      const cat = db.categories.find((c) => c.id === categoryId);
      if (cat) {
        const prior = String(cat.active);
        cat.active = categoryActive;
        appendAudit(actor.id, 'ops_admin', 'category_toggled', 'category', cat.slug, `Category ${cat.label} updated`, prior, String(cat.active));
      }
    }

    saveDb();
    res.json({ config: { city: db.config.city, currency: db.config.currency, commissionRate: db.config.commissionRate, commissionRuleVersion: db.config.commissionRuleVersion }, categories: db.categories });
  });

  app.get('/api/admin/ledger/export', requirePermission('exportLedger'), (req: AuthedRequest, res) => {
    const db = getDb();
    const actor = req.authUser!;
    const safeCsvCell = (val: string) => {
      const s = String(val ?? '');
      const neutralized = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${neutralized.replace(/"/g, '""')}"`;
    };
    const header = 'Reference,ReceiptCode,RentalId,AmountINR,CommissionINR,RuleVersion,Status,RefundAmountINR,CreatedAt\n';
    const rows = db.payments
      .map((p) =>
        [
          safeCsvCell(p.reference),
          safeCsvCell(p.receiptCode),
          safeCsvCell(p.rentalId),
          p.amount.toFixed(2),
          p.commissionAmount.toFixed(2),
          safeCsvCell(p.ruleVersion),
          safeCsvCell(p.status),
          p.refundAmount.toFixed(2),
          safeCsvCell(p.createdAt),
        ].join(',')
      )
      .join('\n');
    appendAudit(actor.id, 'fin_admin', 'ledger_csv_exported', 'ledger', 'payments', 'Exported permitted financial ledger fields', null, 'exported');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="sharethings-ledger.csv"');
    res.send(header + rows);
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({
      success: false,
      message: 'API endpoint not found.',
      error: 'API endpoint not found.',
      code: 'NOT_FOUND',
      errors: [],
    });
  });

  app.use(errorHandler);

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`ShareThings API listening on http://0.0.0.0:${PORT}`);
  });

  const shutdown = (signal: string) => {
    logger.info('Shutting down API server', { signal });
    clearInterval(schedulerTimer);
    httpServer.close(() => {
      void (async () => {
        try {
          await flushDbWrites();
          if (env.mongodbUriConfigured) await disconnectDatabase();
        } catch (error) {
          logger.error('Could not flush application data during shutdown', {
            errorMessage: error instanceof Error ? error.message : String(error),
          });
          process.exitCode = 1;
        }
      })();
    });
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((error: unknown) => {
  logger.error('API server failed to start', {
    errorMessage: error instanceof Error ? error.message : String(error),
  });
  process.exitCode = 1;
});
