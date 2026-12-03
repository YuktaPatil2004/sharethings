export type UserRole = 'member' | 'moderator' | 'support' | 'finance' | 'admin';

export interface NotificationPreferences {
  emailEssential: boolean;
  smsAlerts: boolean;
  inAppUpdates: boolean;
}

export interface UserProfile {
  id: string;
  displayName: string;
  emailOrPhone: string;
  verified: boolean;
  role: UserRole;
  status: 'active' | 'suspended' | 'deactivated';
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

export interface CategoryItem {
  id: string;
  slug: string;
  label: string;
  icon: string;
  active: boolean;
}

export interface ListingItem {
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
  exactPickupAddress?: string;
  distanceMiles: number;
  availabilityLabel: string;
  blockedDates: string[];
  includedAccessories: string[];
  rentalTerms: string;
  imageUrl: string;
  status: 'draft' | 'review' | 'published' | 'paused' | 'rejected' | 'removed';
  moderationReason?: string | null;
  ownerName?: string;
  createdAt: string;
  lender: PublicUserSummary | null;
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

export interface RentalItem {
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
  paymentStatus: string;
  receiptCode: string | null;
  pickupBorrowerAckAt: string | null;
  pickupLenderAckAt: string | null;
  returnBorrowerAckAt: string | null;
  returnLenderAckAt: string | null;
  cancellationFee: number;
  refundAmount: number;
  listingTitle: string;
  listingImage: string;
  listingLocality: string;
  exactPickupAddress: string | null;
  lenderSummary: PublicUserSummary | null;
  borrowerSummary: PublicUserSummary | null;
  myRole?: 'borrower' | 'lender';
  hasReviewed?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationRecord {
  id: string;
  recipientId: string;
  title: string;
  message: string;
  linkPath: string;
  category: 'rental' | 'payment' | 'reminder' | 'listing' | 'support';
  read: boolean;
  deliveryStatus: string;
  createdAt: string;
}

export interface SupportCaseItem {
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
  reporterName?: string;
  rentalCode?: string;
  listingTitle?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecordItem {
  id: string;
  reference: string;
  receiptCode: string;
  rentalId: string;
  payerId: string;
  amount: number;
  commissionAmount: number;
  commissionRate: number;
  ruleVersion: string;
  status: string;
  providerCode: string;
  refundAmount: number;
  refundReason: string | null;
  createdAt: string;
}

export interface AuditEventItem {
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
