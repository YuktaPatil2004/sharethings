import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { DatabaseState, PublicUserSummary, User } from './types.ts';
import { logger } from './config/logger.ts';
import { PlatformConfigModel } from './models/PlatformConfig.model.ts';
import { UserModel } from './models/User.model.ts';
import { CategoryModel } from './models/Category.model.ts';
import { ListingModel } from './models/Listing.model.ts';
import { RentalModel } from './models/Rental.model.ts';
import { PaymentModel } from './models/Payment.model.ts';
import { PayoutModel } from './models/Payout.model.ts';
import { ReviewModel } from './models/Review.model.ts';
import { NotificationModel } from './models/Notification.model.ts';
import { SupportCaseModel } from './models/SupportCase.model.ts';
import { AuditEventModel } from './models/AuditEvent.model.ts';

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.resolve(process.cwd(), 'data'));
const DB_PATH = path.resolve(DATA_DIR, 'sharethings-db.json');

function hashSeedPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function createInitialState(): DatabaseState {
  // Initial non-privileged member demo password hash is generated safely; members sign in via
  // registration/OTP or the explicit Pilot Member Demo endpoint on the server.
  const memberHash = hashSeedPassword(crypto.randomBytes(24).toString('hex'));

  return {
    config: {
      city: 'Bengaluru Pilot Area',
      currency: 'INR',
      commissionRate: 0.1,
      commissionRuleVersion: 'v1.0-10pct-rental-subtotal',
      prohibitedKeywords: ['firearm', 'weapon', 'explosive', 'prescription', 'hazardous', 'counterfeit'],
      adminPasscodeHash: null,
    },
    users: [
      {
        id: 'usr-maya',
        displayName: 'Meera Nair',
        emailOrPhone: 'meera@neighbourhood.in',
        passwordHash: memberHash,
        verified: true,
        role: 'member',
        status: 'active',
        locality: 'Indiranagar',
        avatarInitials: 'MN',
        rating: 4.9,
        completedRentalsCount: 14,
        responseTimeLabel: 'Usually responds in 2h',
        notificationPrefs: { emailEssential: true, smsAlerts: true, inAppUpdates: true },
        deletionRequestedAt: null,
        createdAt: '2026-09-10T10:00:00.000Z',
      },
      {
        id: 'usr-daniel',
        displayName: 'Rohan Kulkarni',
        emailOrPhone: 'rohan.k@bengaluru.local',
        passwordHash: memberHash,
        verified: true,
        role: 'member',
        status: 'active',
        locality: 'Koramangala',
        avatarInitials: 'RK',
        rating: 5.0,
        completedRentalsCount: 9,
        responseTimeLabel: 'Usually responds in 1h',
        notificationPrefs: { emailEssential: true, smsAlerts: true, inAppUpdates: true },
        deletionRequestedAt: null,
        createdAt: '2026-09-14T10:00:00.000Z',
      },
      {
        id: 'usr-priya',
        displayName: 'Priya Sharma',
        emailOrPhone: 'priya.s@bengaluru.local',
        passwordHash: memberHash,
        verified: true,
        role: 'member',
        status: 'active',
        locality: 'HSR Layout',
        avatarInitials: 'PS',
        rating: 4.8,
        completedRentalsCount: 11,
        responseTimeLabel: 'Usually responds in 3h',
        notificationPrefs: { emailEssential: true, smsAlerts: false, inAppUpdates: true },
        deletionRequestedAt: null,
        createdAt: '2026-09-20T10:00:00.000Z',
      },
      {
        id: 'usr-jordan',
        displayName: 'Karthik Rao',
        emailOrPhone: 'karthik.r@bengaluru.local',
        passwordHash: memberHash,
        verified: true,
        role: 'member',
        status: 'active',
        locality: 'Jayanagar',
        avatarInitials: 'KR',
        rating: 4.9,
        completedRentalsCount: 7,
        responseTimeLabel: 'Usually responds in 2h',
        notificationPrefs: { emailEssential: true, smsAlerts: true, inAppUpdates: true },
        deletionRequestedAt: null,
        createdAt: '2026-10-01T10:00:00.000Z',
      },
      {
        id: 'usr-elena',
        displayName: 'Ananya Menon',
        emailOrPhone: 'ananya.m@bengaluru.local',
        passwordHash: memberHash,
        verified: true,
        role: 'member',
        status: 'active',
        locality: 'Whitefield',
        avatarInitials: 'AM',
        rating: 5.0,
        completedRentalsCount: 19,
        responseTimeLabel: 'Usually responds in 1h',
        notificationPrefs: { emailEssential: true, smsAlerts: true, inAppUpdates: true },
        deletionRequestedAt: null,
        createdAt: '2026-08-22T10:00:00.000Z',
      },
      {
        id: 'usr-marcus',
        displayName: 'Vikram Shetty',
        emailOrPhone: 'vikram.s@bengaluru.local',
        passwordHash: memberHash,
        verified: true,
        role: 'member',
        status: 'active',
        locality: 'Malleswaram',
        avatarInitials: 'VS',
        rating: 4.7,
        completedRentalsCount: 6,
        responseTimeLabel: 'Usually responds in 4h',
        notificationPrefs: { emailEssential: true, smsAlerts: false, inAppUpdates: true },
        deletionRequestedAt: null,
        createdAt: '2026-10-12T10:00:00.000Z',
      },
      {
        id: 'usr-alex',
        displayName: 'Arjun Verma',
        emailOrPhone: 'arjun.v@bengaluru.local',
        passwordHash: memberHash,
        verified: true,
        role: 'member',
        status: 'active',
        locality: 'Indiranagar',
        avatarInitials: 'AV',
        rating: 5.0,
        completedRentalsCount: 5,
        responseTimeLabel: 'Usually responds in 1h',
        notificationPrefs: { emailEssential: true, smsAlerts: true, inAppUpdates: true },
        deletionRequestedAt: null,
        createdAt: '2026-10-18T10:00:00.000Z',
      },
      {
        id: 'usr-ops',
        displayName: 'Operations Lead',
        emailOrPhone: 'ops@sharethings.in',
        passwordHash: memberHash,
        verified: true,
        role: 'admin',
        status: 'active',
        locality: 'Bengaluru HQ',
        avatarInitials: 'OP',
        rating: 5.0,
        completedRentalsCount: 0,
        responseTimeLabel: 'Operations team',
        notificationPrefs: { emailEssential: true, smsAlerts: true, inAppUpdates: true },
        deletionRequestedAt: null,
        createdAt: '2026-08-01T10:00:00.000Z',
      },
    ],
    categories: [
      { id: 'cat-1', slug: 'tools', label: 'Power Tools', icon: 'construction', active: true },
      { id: 'cat-2', slug: 'camping', label: 'Camping & Outdoors', icon: 'camping', active: true },
      { id: 'cat-3', slug: 'av', label: 'Cameras & AV', icon: 'photo_camera', active: true },
      { id: 'cat-4', slug: 'events', label: 'Party & Events', icon: 'celebration', active: true },
      { id: 'cat-5', slug: 'home', label: 'Home & Garden', icon: 'cleaning_services', active: true },
    ],
    listings: [
      {
        id: 'lst-01',
        code: 'LST-801',
        ownerId: 'usr-maya',
        title: 'DeWalt 20V Drill Kit',
        description:
          'Brushless 20V drill/driver with two charged lithium-ion batteries, fast charger (230V Indian plug), and 20-piece masonry/wood bit case. Please wipe down dust before return.',
        categorySlug: 'tools',
        categoryLabel: 'Power Tools',
        condition: 'Like New',
        pricePerDay: 450,
        securityDeposit: 0,
        locality: 'Indiranagar',
        exactPickupAddress: '12th Main, HAL 2nd Stage, Indiranagar, Bengaluru 560038',
        distanceMiles: 1.1,
        availabilityLabel: 'Available today',
        blockedDates: ['2026-12-24', '2026-12-25'],
        includedAccessories: [
          '2x 20V Lithium-Ion batteries',
          '230V Indian pin charger & case',
          '20-piece masonry & wood bit set',
          'Self-pickup in Indiranagar',
        ],
        rentalTerms: 'Return clean and with at least one charged battery. Indoor storage only.',
        imageUrl:
          'https://lh3.googleusercontent.com/aida/ALJJyrAa54FIN_cdceQ26XwZsIv26g6hfd4c9VfGLq6u_XEGqsPAKubU11lRkof1iH0U463vxXpLaBhzaumtgjnV5IrEfQeXCfPNEODITsXCT4uQCV51HtMAiWwLFrXT_Yqh_E_sgfJq2u_LEiqvVh707_57Vfsmg8tXD7a1chvm06ridCGbUbM2y_Cko1gUyNw0apK0qINnpghNE78POGE_b6VXcD2GK-VwGc0V8qGhhClGPJAeVWO26SFswuhvRA',
        status: 'published',
        moderationReason: 'Policy check passed',
        createdAt: '2026-11-01T12:00:00.000Z',
      },
      {
        id: 'lst-02',
        code: 'LST-802',
        ownerId: 'usr-daniel',
        title: 'Canon EOS R10 Camera',
        description:
          '24.2MP mirrorless body with 35mm f/1.8 lens, 64GB SD card, spare battery, and padded shoulder sling. Ideal for family functions, campus fests, or weekend trips.',
        categorySlug: 'av',
        categoryLabel: 'Cameras & AV',
        condition: 'Like New',
        pricePerDay: 1200,
        securityDeposit: 2500,
        locality: 'Koramangala',
        exactPickupAddress: '60 Feet Road, 4th Block, Koramangala, Bengaluru 560034',
        distanceMiles: 2.3,
        availabilityLabel: 'Available today',
        blockedDates: [],
        includedAccessories: ['35mm f/1.8 RF lens', '64GB UHS-II SD card', '2x LP-E17 batteries & charger', 'Padded camera sling'],
        rentalTerms: 'Lens cap must stay on during transit. Keep protected from monsoon/rain exposure.',
        imageUrl:
          'https://lh3.googleusercontent.com/aida/ALJJyrB2BobPhL-u8Qy_c9T7HaEVo9-7r-pf1xEbV2V9nS79muZcbJ9Ppv1iHAktVf_FoqCt6nhb7eg4VdUPrJPeKbW3M2W7nH-PX4wJ0eR5pnIqNU9aIKP5bu6dmsSszv_W8rVi2Aw2C9Sl35t9ob-eSuAm6jrinyDV6Dx65J5ePER8J050t5vBiRx5aRUMFIQnlT_52l24nzVi0WK4EMAd4A5RI7PnHSf7jL2iyDZE49is0wz9Lfue01I4iSvMMC6oMNE',
        status: 'published',
        moderationReason: 'Policy check passed',
        createdAt: '2026-11-03T12:00:00.000Z',
      },
      {
        id: 'lst-03',
        code: 'LST-803',
        ownerId: 'usr-priya',
        title: '4-Person Camping Tent',
        description:
          'Weatherproof 4-person dome tent with rainfly, aluminium poles, pegs, and groundsheet tarp. Great for Coorg, Chikmagalur, or Nandi Hills weekend treks.',
        categorySlug: 'camping',
        categoryLabel: 'Camping & Outdoors',
        condition: 'Good',
        pricePerDay: 650,
        securityDeposit: 0,
        locality: 'HSR Layout',
        exactPickupAddress: '27th Main Road, Sector 1, HSR Layout, Bengaluru 560102',
        distanceMiles: 3.4,
        availabilityLabel: 'Available this weekend',
        blockedDates: [],
        includedAccessories: ['Full-coverage rainfly', 'Aluminium pole set', '10 tent pegs & guy lines', 'Groundsheet tarp'],
        rentalTerms: 'Please shake out dust/mud and air dry if packed damp.',
        imageUrl:
          'https://lh3.googleusercontent.com/aida/ALJJyrAYUuRqyK63ujUfnNs7yxDaK6BebF89LkKaDH5kqaqAUkVZPAiS4hyVmkHS3eo0Qvdgaun5c5tlsOv9QOejzehyZxtttVN22Xf9BQS0dEI03Tv6l5YwWycgKxS8S6WAhCBy6-kT0vyAl64W61zrLNsw0sag4C8delUbLAoQguNoNq09ZydjYre6gimwlVfQKd8bjDD5cJRgNt6obR496MWmZiZTJKKDmVApBK7xB11la7ev7JwDLCQhm54',
        status: 'published',
        moderationReason: 'Policy check passed',
        createdAt: '2026-11-05T12:00:00.000Z',
      },
      {
        id: 'lst-04',
        code: 'LST-804',
        ownerId: 'usr-jordan',
        title: 'Epson Home Projector',
        description:
          'Full HD wireless projector with built-in speaker, HDMI cable, and remote. Ideal for terrace cricket screenings, movie nights, or society events.',
        categorySlug: 'av',
        categoryLabel: 'Cameras & AV',
        condition: 'Like New',
        pricePerDay: 850,
        securityDeposit: 0,
        locality: 'Jayanagar',
        exactPickupAddress: '11th Main, 4th Block, Jayanagar, Bengaluru 560011',
        distanceMiles: 4.8,
        availabilityLabel: 'Available today',
        blockedDates: [],
        includedAccessories: ['HDMI 2m cable', '230V power cord & remote', 'Soft travel carry bag'],
        rentalTerms: 'Allow 10 minutes cool-down before packing into carry bag.',
        imageUrl:
          'https://lh3.googleusercontent.com/aida/ALJJyrAu1BvU6Mf7tx8E3DpqlROzzFYd5SdYS_PvE89uDL4hxQxhtFUCFQl7CdS9GYC79uzHlSLKZyuAmZYGqKlmDSqbJ16cmdeSWDEdvK7DXCX7S9qX0Fp5dbHouYyA2_LF7914Pw12wSSnMrA7NYUNDkz1fK751xqg92eUB3NBJw_smOhlYvIoXHwuHoFOjqtXHHcEspfGdmvfDMasMwzf-mnFKEsGVLVO02T6Ud4jrbxPET_81p_tXFuZ',
        status: 'published',
        moderationReason: 'Policy check passed',
        createdAt: '2026-11-07T12:00:00.000Z',
      },
      {
        id: 'lst-05',
        code: 'LST-805',
        ownerId: 'usr-maya',
        title: '6ft Folding Tables (2x)',
        description:
          'Set of two sturdy 6-foot folding resin tables. Fits easily in most hatchback boots when folded in half—handy for housewarming or puja gatherings.',
        categorySlug: 'events',
        categoryLabel: 'Party & Events',
        condition: 'Good',
        pricePerDay: 400,
        securityDeposit: 0,
        locality: 'Indiranagar',
        exactPickupAddress: '100 Feet Road, Indiranagar, Bengaluru 560038',
        distanceMiles: 1.5,
        availabilityLabel: 'Available today',
        blockedDates: [],
        includedAccessories: ['2x 6ft fold-in-half resin tables', 'Built-in carry handles'],
        rentalTerms: 'Wipe tabletops clean after catering or craft use.',
        imageUrl:
          'https://lh3.googleusercontent.com/aida/ALJJyrDcYUWJHOd84IbCJIJeT_UgSWfhJtUPLhySQI21iqU1dCFayZHEYSNI9h7fR8_d-oSqS_wTG3kqKYCVlPyVZkZzJgpW6XhKPKPHuNFctj7Df2lhgeATlgd7geSxdkmnuezl0wLJ9bRxjG0eQgxKZjf_055Z_h8sePn0hxxeXhqcfYi_TLqJWI-PLzfFsw_GRTzIr5dg2ruaWdUdZdnvz7Mw6H4EZ1UnDmjj98COUL0HFMft2qv2my1uxGgpXAI',
        status: 'published',
        moderationReason: 'Policy check passed',
        createdAt: '2026-11-10T12:00:00.000Z',
      },
      {
        id: 'lst-06',
        code: 'LST-806',
        ownerId: 'usr-marcus',
        title: 'Sun Joe Pressure Washer',
        description:
          'Electric pressure washer with 6m high-pressure hose, 230V surge-protected plug, and 5 quick-connect spray nozzles for car wash and balcony cleaning.',
        categorySlug: 'home',
        categoryLabel: 'Home & Garden',
        condition: 'Good',
        pricePerDay: 550,
        securityDeposit: 0,
        locality: 'Malleswaram',
        exactPickupAddress: '8th Cross, Malleswaram, Bengaluru 560003',
        distanceMiles: 6.2,
        availabilityLabel: 'Available tomorrow',
        blockedDates: [],
        includedAccessories: ['6m pressure hose', '5 quick-connect spray nozzles', 'Foam cannon attachment'],
        rentalTerms: 'Never run pump dry; connect water tap and bleed air before switching on.',
        imageUrl:
          'https://lh3.googleusercontent.com/aida/ALJJyrCFdgiWOKGIJ7fgzC-8NkSOmifn4ynl2nLGQA3oJxVwtFe9PN0arVe9ADjHh9wIk-g58GcdrdwQFNbhjdxCo87U0Al4EipRE6jx1YTk0TlfIo8MBs7suBmeh3gX6TjjJDgWKut3pK5FPILgZhrU0vBzEoh_E_Ra1rBCOHVUDd9BQzjvHFxWXxO-lCI7M6aJEKexqc4jdgUnDTH92Bnc0goU6rdstIYiF-hEaRDepwstgJQ9_Jrdh4a6j_2ljiOJ',
        status: 'published',
        moderationReason: 'Policy check passed',
        createdAt: '2026-11-12T12:00:00.000Z',
      },
      {
        id: 'lst-904',
        code: 'LST-904',
        ownerId: 'usr-alex',
        title: 'Bosch Random Orbit Sander',
        description:
          '5-inch variable speed random orbit sander (230V) with dust collection canister and assorted 80/120/220 grit hook-and-loop sanding discs.',
        categorySlug: 'tools',
        categoryLabel: 'Power Tools',
        condition: 'Like New',
        pricePerDay: 500,
        securityDeposit: 0,
        locality: 'Indiranagar',
        exactPickupAddress: 'CMH Road, Indiranagar, Bengaluru 560038',
        distanceMiles: 1.4,
        availabilityLabel: 'Pending review',
        blockedDates: [],
        includedAccessories: ['Microfilter dust canister', '15x sanding discs (80-220 grit)', 'Canvas carry bag'],
        rentalTerms: 'Wear dust mask and empty canister before return.',
        imageUrl:
          'https://lh3.googleusercontent.com/aida/ALJJyrAa54FIN_cdceQ26XwZsIv26g6hfd4c9VfGLq6u_XEGqsPAKubU11lRkof1iH0U463vxXpLaBhzaumtgjnV5IrEfQeXCfPNEODITsXCT4uQCV51HtMAiWwLFrXT_Yqh_E_sgfJq2u_LEiqvVh707_57Vfsmg8tXD7a1chvm06ridCGbUbM2y_Cko1gUyNw0apK0qINnpghNE78POGE_b6VXcD2GK-VwGc0V8qGhhClGPJAeVWO26SFswuhvRA',
        status: 'review',
        moderationReason: null,
        createdAt: '2026-12-02T18:00:00.000Z',
      },
    ],
    rentals: [
      {
        id: 'rnt-4091',
        code: 'RNT-4091',
        listingId: 'lst-01',
        borrowerId: 'usr-maya',
        lenderId: 'usr-daniel',
        startDate: '2026-12-06',
        endDate: '2026-12-08',
        days: 2,
        dailyRate: 450,
        subtotal: 900,
        platformFee: 90,
        commissionRate: 0.1,
        commissionRuleVersion: 'v1.0-10pct-rental-subtotal',
        securityDeposit: 0,
        totalDue: 990,
        status: 'payment_pending',
        paymentStatus: 'unpaid',
        receiptCode: null,
        pickupBorrowerAckAt: null,
        pickupLenderAckAt: null,
        returnBorrowerAckAt: null,
        returnLenderAckAt: null,
        cancellationFee: 0,
        refundAmount: 0,
        idempotencyKey: 'seed-rnt-4091',
        flaggedForReview: false,
        dueReminderSent: false,
        overdueNoticeSent: false,
        createdAt: '2026-12-02T14:00:00.000Z',
        updatedAt: '2026-12-02T16:30:00.000Z',
      },
      {
        id: 'rnt-4074',
        code: 'RNT-4074',
        listingId: 'lst-03',
        borrowerId: 'usr-maya',
        lenderId: 'usr-priya',
        startDate: '2026-12-02',
        endDate: '2026-12-05',
        days: 3,
        dailyRate: 650,
        subtotal: 1950,
        platformFee: 195,
        commissionRate: 0.1,
        commissionRuleVersion: 'v1.0-10pct-rental-subtotal',
        securityDeposit: 0,
        totalDue: 2145,
        status: 'picked_up',
        paymentStatus: 'succeeded',
        receiptCode: 'RCP-8790',
        pickupBorrowerAckAt: '2026-12-02T10:15:00.000Z',
        pickupLenderAckAt: '2026-12-02T10:18:00.000Z',
        returnBorrowerAckAt: null,
        returnLenderAckAt: null,
        cancellationFee: 0,
        refundAmount: 0,
        idempotencyKey: 'seed-rnt-4074',
        flaggedForReview: false,
        dueReminderSent: true,
        overdueNoticeSent: false,
        createdAt: '2026-11-30T09:00:00.000Z',
        updatedAt: '2026-12-02T10:18:00.000Z',
      },
      {
        id: 'rnt-3990',
        code: 'RNT-3990',
        listingId: 'lst-04',
        borrowerId: 'usr-maya',
        lenderId: 'usr-jordan',
        startDate: '2026-11-23',
        endDate: '2026-11-24',
        days: 1,
        dailyRate: 850,
        subtotal: 850,
        platformFee: 85,
        commissionRate: 0.1,
        commissionRuleVersion: 'v1.0-10pct-rental-subtotal',
        securityDeposit: 0,
        totalDue: 935,
        status: 'completed',
        paymentStatus: 'succeeded',
        receiptCode: 'RCP-9921',
        pickupBorrowerAckAt: '2026-11-23T09:00:00.000Z',
        pickupLenderAckAt: '2026-11-23T09:05:00.000Z',
        returnBorrowerAckAt: '2026-11-24T17:30:00.000Z',
        returnLenderAckAt: '2026-11-24T17:45:00.000Z',
        cancellationFee: 0,
        refundAmount: 0,
        idempotencyKey: 'seed-rnt-3990',
        flaggedForReview: false,
        dueReminderSent: true,
        overdueNoticeSent: false,
        createdAt: '2026-11-21T12:00:00.000Z',
        updatedAt: '2026-11-24T17:45:00.000Z',
      },
      {
        id: 'req-8492',
        code: 'REQ-8492',
        listingId: 'lst-01',
        borrowerId: 'usr-alex',
        lenderId: 'usr-maya',
        startDate: '2026-12-10',
        endDate: '2026-12-12',
        days: 2,
        dailyRate: 450,
        subtotal: 900,
        platformFee: 90,
        commissionRate: 0.1,
        commissionRuleVersion: 'v1.0-10pct-rental-subtotal',
        securityDeposit: 0,
        totalDue: 990,
        status: 'requested',
        paymentStatus: 'unpaid',
        receiptCode: null,
        pickupBorrowerAckAt: null,
        pickupLenderAckAt: null,
        returnBorrowerAckAt: null,
        returnLenderAckAt: null,
        cancellationFee: 0,
        refundAmount: 0,
        idempotencyKey: 'seed-req-8492',
        flaggedForReview: false,
        dueReminderSent: false,
        overdueNoticeSent: false,
        createdAt: '2026-12-02T20:00:00.000Z',
        updatedAt: '2026-12-02T20:00:00.000Z',
      },
      {
        id: 'rnt-4012',
        code: 'RNT-4012',
        listingId: 'lst-06',
        borrowerId: 'usr-maya',
        lenderId: 'usr-marcus',
        startDate: '2026-11-28',
        endDate: '2026-11-29',
        days: 1,
        dailyRate: 550,
        subtotal: 550,
        platformFee: 55,
        commissionRate: 0.1,
        commissionRuleVersion: 'v1.0-10pct-rental-subtotal',
        securityDeposit: 0,
        totalDue: 605,
        status: 'disputed',
        paymentStatus: 'succeeded',
        receiptCode: 'RCP-8812',
        pickupBorrowerAckAt: '2026-11-28T10:00:00.000Z',
        pickupLenderAckAt: '2026-11-28T10:05:00.000Z',
        returnBorrowerAckAt: '2026-11-29T16:00:00.000Z',
        returnLenderAckAt: '2026-11-29T16:10:00.000Z',
        cancellationFee: 0,
        refundAmount: 0,
        idempotencyKey: 'seed-rnt-4012',
        flaggedForReview: true,
        dueReminderSent: true,
        overdueNoticeSent: false,
        createdAt: '2026-11-27T11:00:00.000Z',
        updatedAt: '2026-11-29T17:00:00.000Z',
      },
    ],
    payments: [
      {
        id: 'pay-8812',
        reference: 'PAY-8812',
        receiptCode: 'RCP-8812',
        rentalId: 'rnt-4012',
        payerId: 'usr-maya',
        amount: 605,
        commissionAmount: 55,
        commissionRate: 0.1,
        ruleVersion: 'v1.0-10pct-rental-subtotal',
        status: 'succeeded',
        providerCode: 'razorpay_upi_pilot',
        idempotencyKey: 'pay-seed-4012',
        refundAmount: 0,
        refundReason: null,
        createdAt: '2026-11-27T12:00:00.000Z',
      },
      {
        id: 'pay-8809',
        reference: 'PAY-8809',
        receiptCode: 'RCP-9921',
        rentalId: 'rnt-3990',
        payerId: 'usr-maya',
        amount: 935,
        commissionAmount: 85,
        commissionRate: 0.1,
        ruleVersion: 'v1.0-10pct-rental-subtotal',
        status: 'succeeded',
        providerCode: 'razorpay_upi_pilot',
        idempotencyKey: 'pay-seed-3990',
        refundAmount: 0,
        refundReason: null,
        createdAt: '2026-11-22T09:00:00.000Z',
      },
      {
        id: 'pay-8790',
        reference: 'PAY-8790',
        receiptCode: 'RCP-8790',
        rentalId: 'rnt-4074',
        payerId: 'usr-maya',
        amount: 2145,
        commissionAmount: 195,
        commissionRate: 0.1,
        ruleVersion: 'v1.0-10pct-rental-subtotal',
        status: 'succeeded',
        providerCode: 'razorpay_upi_pilot',
        idempotencyKey: 'pay-seed-4074',
        refundAmount: 0,
        refundReason: null,
        createdAt: '2026-12-01T14:00:00.000Z',
      },
    ],
    payouts: [
      {
        id: 'set-204',
        reference: 'SET-204',
        lenderId: 'usr-maya',
        rentalId: 'rnt-3990',
        netAmount: 3650,
        status: 'paid',
        createdAt: '2026-11-28T09:42:00.000Z',
      },
      {
        id: 'set-205',
        reference: 'SET-205',
        lenderId: 'usr-maya',
        rentalId: 'req-8492',
        netAmount: 900,
        status: 'pending',
        createdAt: '2026-12-02T20:00:00.000Z',
      },
    ],
    reviews: [],
    notifications: [
      {
        id: 'notif-1',
        recipientId: 'usr-maya',
        title: 'Rohan Kulkarni accepted your rental request (RNT-4091)',
        message: 'Complete itemized payment (₹990.00) via UPI or card to confirm your Dec 6–8 dates.',
        linkPath: '/checkout/rnt-4091',
        category: 'rental',
        read: false,
        deliveryStatus: 'delivered',
        createdAt: '2026-12-03T00:20:00.000Z',
      },
      {
        id: 'notif-2',
        recipientId: 'usr-maya',
        title: 'Return due tomorrow · 4-Person Camping Tent',
        message: 'Coordinate return handover with Priya Sharma and acknowledge return in My rentals.',
        linkPath: '/my-rentals',
        category: 'reminder',
        read: false,
        deliveryStatus: 'delivered',
        createdAt: '2026-12-02T22:10:00.000Z',
      },
      {
        id: 'notif-3',
        recipientId: 'usr-maya',
        title: 'Listing approved · 6ft Folding Tables (2x)',
        message: 'Your listing passed moderation and is now live in Bengaluru Pilot Area.',
        linkPath: '/my-listings',
        category: 'listing',
        read: true,
        deliveryStatus: 'delivered',
        createdAt: '2026-12-01T15:00:00.000Z',
      },
    ],
    cases: [
      {
        id: 'case-108',
        code: 'CASE-108',
        rentalId: 'rnt-4012',
        listingId: 'lst-06',
        reporterId: 'usr-maya',
        category: 'Damage or missing accessory',
        description: 'Missing 25-degree nozzle attachment noted during pickup check on Sun Joe Pressure Washer.',
        evidenceSummary: 'Evidence photo uploaded at pickup check-in',
        status: 'investigating',
        resolutionNote: null,
        refundIssued: 0,
        assignedRole: 'Operations Specialist',
        createdAt: '2026-11-29T16:30:00.000Z',
        updatedAt: '2026-11-29T16:35:00.000Z',
      },
    ],
    auditLog: [
      {
        id: 'aud-1',
        actorId: 'usr-ops',
        actorLabel: 'mod_ananya',
        action: 'listing_approved',
        targetType: 'listing',
        targetId: 'LST-805',
        reason: 'Policy check passed',
        priorState: 'review',
        newState: 'published',
        timestamp: '2026-12-02T10:14:00.000Z',
      },
      {
        id: 'aud-2',
        actorId: 'usr-ops',
        actorLabel: 'fin_iyer',
        action: 'payout_reconciled',
        targetType: 'payout',
        targetId: 'SET-204',
        reason: 'UPI/IMPS settlement batch confirmed',
        priorState: 'processing',
        newState: 'paid',
        timestamp: '2026-12-02T09:42:00.000Z',
      },
    ],
  };
}

let cachedDb: DatabaseState | null = null;
let mongoPersistenceEnabled = false;
let persistenceQueue: Promise<void> = Promise.resolve();
let persistenceFailure: unknown = null;

function withoutMongoFields<T>(record: Record<string, unknown>): T {
  const { _id: _mongoId, __v: _version, ...data } = record;
  return data as T;
}

export async function initializeMongoStore(): Promise<void> {
  const configRecord = await PlatformConfigModel.collection.findOne({ key: 'default' });
  if (!configRecord) {
    throw new Error('MongoDB application data has not been initialized.');
  }

  const loadRecords = async <T>(model: { collection: { find: (filter: object) => { toArray: () => Promise<Record<string, unknown>[]> } } }): Promise<T[]> => {
    const records = await model.collection.find({}).toArray();
    return records.map((record) => withoutMongoFields<T>(record));
  };

  cachedDb = {
    config: withoutMongoFields(configRecord) as DatabaseState['config'],
    users: await loadRecords<User>(UserModel),
    categories: await loadRecords<DatabaseState['categories'][number]>(CategoryModel),
    listings: await loadRecords<DatabaseState['listings'][number]>(ListingModel),
    rentals: await loadRecords<DatabaseState['rentals'][number]>(RentalModel),
    payments: await loadRecords<DatabaseState['payments'][number]>(PaymentModel),
    payouts: await loadRecords<DatabaseState['payouts'][number]>(PayoutModel),
    reviews: await loadRecords<DatabaseState['reviews'][number]>(ReviewModel),
    notifications: await loadRecords<DatabaseState['notifications'][number]>(NotificationModel),
    cases: await loadRecords<DatabaseState['cases'][number]>(SupportCaseModel),
    auditLog: await loadRecords<DatabaseState['auditLog'][number]>(AuditEventModel),
  };
  mongoPersistenceEnabled = true;
}

async function syncRecords(model: { collection: any }, records: Array<{ id: string }>): Promise<void> {
  const collection = model.collection;
  if (records.length > 0) {
    await collection.bulkWrite(
      records.map((record) => ({
        updateOne: {
          filter: { id: record.id },
          update: { $set: record },
          upsert: true,
        },
      })),
      { ordered: false }
    );
    await collection.deleteMany({ id: { $nin: records.map((record) => record.id) } });
  } else {
    await collection.deleteMany({});
  }
}

async function persistMongoSnapshot(snapshot: DatabaseState): Promise<void> {
  await PlatformConfigModel.updateOne(
    { key: 'default' },
    { $set: { ...snapshot.config, key: 'default' } },
    { upsert: true }
  );
  await Promise.all([
    syncRecords(UserModel, snapshot.users),
    syncRecords(CategoryModel, snapshot.categories),
    syncRecords(ListingModel, snapshot.listings),
    syncRecords(RentalModel, snapshot.rentals),
    syncRecords(PaymentModel, snapshot.payments),
    syncRecords(PayoutModel, snapshot.payouts),
    syncRecords(ReviewModel, snapshot.reviews),
    syncRecords(NotificationModel, snapshot.notifications),
    syncRecords(SupportCaseModel, snapshot.cases),
    syncRecords(AuditEventModel, snapshot.auditLog),
  ]);
}

export async function flushDbWrites(): Promise<void> {
  await persistenceQueue;
  if (persistenceFailure) {
    const failure = persistenceFailure;
    persistenceFailure = null;
    throw failure;
  }
}

export function getDb(): DatabaseState {
  if (mongoPersistenceEnabled && !cachedDb) {
    throw new Error('MongoDB state has not been loaded.');
  }
  if (cachedDb) return cachedDb;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseState;
      if (parsed.config?.currency === 'USD') {
        cachedDb = createInitialState();
        saveDb();
        return cachedDb;
      }
      cachedDb = parsed;
      return cachedDb;
    } catch {
      cachedDb = createInitialState();
      saveDb();
      return cachedDb;
    }
  }
  cachedDb = createInitialState();
  saveDb();
  return cachedDb;
}

export function saveDb(): void {
  if (!cachedDb) return;
  if (mongoPersistenceEnabled) {
    const snapshot = structuredClone(cachedDb);
    persistenceQueue = persistenceQueue.then(async () => {
      await persistMongoSnapshot(snapshot);
      persistenceFailure = null;
    }).catch((error: unknown) => {
      persistenceFailure = error;
      logger.error('Could not persist application data to MongoDB', {
        errorMessage: error instanceof Error ? error.message : String(error),
      });
    });
    return;
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(cachedDb, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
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

export function appendAudit(
  actorId: string,
  actorLabel: string,
  action: string,
  targetType: string,
  targetId: string,
  reason: string,
  priorState: string | null,
  newState: string | null
): void {
  const db = getDb();
  db.auditLog.unshift({
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    actorId,
    actorLabel,
    action,
    targetType,
    targetId,
    reason,
    priorState,
    newState,
    timestamp: new Date().toISOString(),
  });
  if (db.auditLog.length > 500) {
    db.auditLog = db.auditLog.slice(0, 500);
  }
  saveDb();
}
