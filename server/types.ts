export type UserRole = 'member' | 'moderator' | 'support' | 'finance' | 'admin' | 'super_admin';
export type UserStatus = 'active' | 'suspended' | 'deactivated';

export interface NotificationPreferences {
  emailEssential: boolean;
  smsAlerts: boolean;
  inAppUpdates: boolean;
}

export interface User {
  id: string;
  displayName: string;
  emailOrPhone: string;
  passwordHash: string;
  verified: boolean;
  role: UserRole;
  status: UserStatus;
  locality: string;
  avatarInitials: string;
  rating: number;
  completedRentalsCount: number;
  responseTimeLabel: string;
  notificationPrefs: NotificationPreferences;
  deletionRequestedAt: string | null;
  createdAt: string;
}

export interface PublicUserSummary {
  id: string;
  displayName: string;
  verified: boolean;
  locality: string;
  avatarInitials: string;
  rating: number;
  completedRentalsCount: number;
  responseTimeLabel: string;
}

export interface Category {
  id: string;
  slug: string;
  label: string;
  icon: string;
  active: boolean;
}

export type ListingStatus = 'draft' | 'review' | 'published' | 'paused' | 'rejected' | 'removed';

export interface Listing {
  id: string;
  code: string;
  ownerId: string;
  title: string;
  description: string;
  categorySlug: string;
  categoryLabel: string;
  condition: 'Like New' | 'Good' | 'Well-Used';
  pricePerDay: number;
  securityDeposit: number;
  locality: string;
  exactPickupAddress: string;
  distanceMiles: number;
  availabilityLabel: string;
  blockedDates: string[];
  includedAccessories: string[];
  rentalTerms: string;
  imageUrl: string;
  status: ListingStatus;
  moderationReason: string | null;
  createdAt: string;
}

export type RentalStatus =
  | 'requested'
  | 'accepted'
  | 'payment_pending'
  | 'confirmed'
  | 'ready_for_pickup'
  | 'picked_up'
  | 'due'
  | 'overdue'
  | 'returned'
  | 'completed'
  | 'declined'
  | 'cancelled'
  | 'disputed';

export type PaymentStatus = 'unpaid' | 'pending' | 'succeeded' | 'failed' | 'refunded' | 'partially_refunded';

export interface Rental {
  id: string;
  code: string;
  listingId: string;
  borrowerId: string;
  lenderId: string;
  startDate: string;
  endDate: string;
  days: number;
  dailyRate: number;
  subtotal: number;
  platformFee: number;
  commissionRate: number;
  commissionRuleVersion: string;
  securityDeposit: number;
  totalDue: number;
  status: RentalStatus;
  paymentStatus: PaymentStatus;
  receiptCode: string | null;
  pickupBorrowerAckAt: string | null;
  pickupLenderAckAt: string | null;
  returnBorrowerAckAt: string | null;
  returnLenderAckAt: string | null;
  cancellationFee: number;
  refundAmount: number;
  idempotencyKey: string | null;
  flaggedForReview: boolean;
  dueReminderSent: boolean;
  overdueNoticeSent: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  reference: string;
  receiptCode: string;
  rentalId: string;
  payerId: string;
  amount: number;
  commissionAmount: number;
  commissionRate: number;
  ruleVersion: string;
  status: PaymentStatus;
  providerCode: string;
  idempotencyKey: string;
  refundAmount: number;
  refundReason: string | null;
  createdAt: string;
}

export interface PayoutRecord {
  id: string;
  reference: string;
  lenderId: string;
  rentalId: string;
  netAmount: number;
  status: 'pending' | 'processing' | 'paid' | 'failed';
  createdAt: string;
}

export interface Review {
  id: string;
  rentalId: string;
  reviewerId: string;
  revieweeId: string;
  reviewerRole: 'borrower' | 'lender';
  rating: number;
  comment: string;
  visible: boolean;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  title: string;
  message: string;
  linkPath: string;
  category: 'rental' | 'payment' | 'reminder' | 'listing' | 'support';
  read: boolean;
  deliveryStatus: 'delivered' | 'retrying';
  createdAt: string;
}

export interface SupportCase {
  id: string;
  code: string;
  rentalId: string | null;
  listingId: string | null;
  reporterId: string;
  category: string;
  description: string;
  evidenceSummary: string;
  status: 'open' | 'investigating' | 'resolved' | 'escalated' | 'closed';
  resolutionNote: string | null;
  refundIssued: number;
  assignedRole: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditEvent {
  id: string;
  actorId: string;
  actorLabel: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string;
  priorState: string | null;
  newState: string | null;
  timestamp: string;
}

export interface PlatformConfig {
  key?: string;
  city: string;
  currency: string;
  commissionRate: number;
  commissionRuleVersion: string;
  prohibitedKeywords: string[];
  adminPasscodeHash: string | null;
}

export interface DatabaseState {
  config: PlatformConfig;
  users: User[];
  categories: Category[];
  listings: Listing[];
  rentals: Rental[];
  payments: PaymentRecord[];
  payouts: PayoutRecord[];
  reviews: Review[];
  notifications: NotificationItem[];
  cases: SupportCase[];
  auditLog: AuditEvent[];
}
