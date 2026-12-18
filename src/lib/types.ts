/**
 * Response shapes of the /admin endpoints, as the backend actually returns
 * them (docs/API.md does not spell most of them out). Amounts are kobo
 * strings; dates are ISO strings.
 */
import type { AdminRole } from "./api";

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export type TransactionStatus =
  | "CREATED"
  | "SUBMITTED"
  | "UNKNOWN"
  | "NEEDS_REVIEW"
  | "SUCCESSFUL"
  | "FAILED"
  | "REVERSED";
export const TRANSACTION_STATUSES: TransactionStatus[] = [
  "CREATED",
  "SUBMITTED",
  "UNKNOWN",
  "NEEDS_REVIEW",
  "SUCCESSFUL",
  "FAILED",
  "REVERSED",
];
export const TRANSACTION_KINDS = [
  "DEPOSIT",
  "TRANSFER_OUT",
  "REVERSAL",
  "ADJUSTMENT",
  "BILL_PAYMENT",
  "P2P_OUT",
  "P2P_IN",
] as const;
export type TransactionKind = (typeof TRANSACTION_KINDS)[number];

/** Short names for each kind, for totals and charts. */
export const KIND_LABELS: Record<TransactionKind, string> = {
  DEPOSIT: "Deposits",
  TRANSFER_OUT: "Bank transfers",
  REVERSAL: "Reversal refunds",
  ADJUSTMENT: "Adjustments",
  BILL_PAYMENT: "Bills",
  P2P_OUT: "Vmonie sent",
  P2P_IN: "Vmonie received",
};

/** Totals for the transaction list's applied filters (first page only). */
export interface TransactionListTotals {
  /** Every row the filters match. */
  count: number;
  /** SUCCESSFUL rows' amount per currency, in minor units. */
  completedAmountMinor: Record<string, string>;
}

export interface TransactionPage extends Page<Transaction> {
  /** Null on later pages; absent from an older server. */
  totals?: TransactionListTotals | null;
}

/**
 * GET /admin/transactions/summary. Completed = SUCCESSFUL, failed = FAILED,
 * reversed = REVERSED (went through, later undone; never also completed or
 * failed), pending = still in flight, total = all of them. REVERSAL refund
 * rows are left out so a reversed payment counts once. Days are Lagos days.
 */
export interface SummaryPoint {
  date: string;
  completed: number;
  failed: number;
  reversed: number;
  total: number;
}

export interface SummaryTotals {
  counts: {
    completed: number;
    failed: number;
    reversed: number;
    pending: number;
    total: number;
  };
  /** Completed amount per currency, in minor units. */
  completedAmountMinor: Record<string, string>;
  /** Completed count per kind. */
  completedByKind: Partial<Record<TransactionKind, number>>;
}

export interface TransactionSummary {
  days: number;
  timeZone: string;
  from: string;
  series: SummaryPoint[];
  totals: { window: SummaryTotals; allTime: SummaryTotals };
}

/** What a BILL_PAYMENT bought. The token itself never reaches staff. */
export interface BillInfo {
  type: "AIRTIME" | "DATA" | "CABLE_TV" | "ELECTRICITY";
  categoryId: string;
  billerName: string;
  productCode: string | null;
  productName: string | null;
  customerIdentifier: string;
  customerName: string | null;
  vendType: string | null;
  address: string | null;
  providerBillId: string | null;
  providerFeeMinor: string | null;
  vmonieFeeMinor: string | null;
  hasToken: boolean;
}

export interface IntegrationHealth {
  webhooksLast24h: Record<string, number>;
  lastVerifiedWebhookAt: string | null;
  transfersInFlight: number;
  transfersNeedingReview: number;
  openExceptions: Record<string, number>;
}

export interface CustomerSummary {
  id: string;
  phoneNumber: string;
  firstName: string | null;
  lastName: string | null;
  status: string;
  tier: number;
  createdAt: string;
  accounts: { id: string; status: string; accountNumber: string | null }[];
  /** Their latest money movement; null if they have never moved money.
   * Absent from an older server. */
  lastActivityAt?: string | null;
  /** Money movements in the list's period. Absent from an older server. */
  transactions?: TxnStats;
}

/** How many money movements, and how much per currency (minor units). */
export interface TxnStats {
  count: number;
  volumeMinor: Record<string, string>;
}

/** The customer list: a page, its period, and every customer's total for
 * that period (on the first page only; null on later ones). */
export interface CustomerPage extends Page<CustomerSummary> {
  period?: TxnPeriod;
  totals?: TxnStats | null;
}

/** `period` on the customer list: the window for transaction count and volume. */
export const TXN_PERIODS = [
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 3 months" },
  { value: "180", label: "Last 6 months" },
  { value: "all", label: "All time" },
] as const;
export type TxnPeriod = (typeof TXN_PERIODS)[number]["value"];

/** `active` on the customer list: moved money in the last N days, or ever. */
export const ACTIVE_FILTERS = [
  { value: "7", label: "Active in last 7 days" },
  { value: "30", label: "Active in last 30 days" },
  { value: "90", label: "Active in last 90 days" },
  { value: "ever", label: "Ever moved money" },
] as const;

/** Distinct customers who moved money in each window, and ever. */
export interface ActiveCustomers {
  last7Days: number;
  last30Days: number;
  last90Days: number;
  allTime: number;
}

export interface Account {
  id: string;
  status: string;
  accountNumber: string | null;
  accountName: string | null;
  bankName: string | null;
  bankCode: string | null;
  providerCode: string;
  currency: string;
  lastError: string | null;
  attempts: number;
  createdAt: string;
  ledgerBalanceMinor: string | null;
}

/** A referral code (GET /admin/referrals). Tracking only. */
export interface ReferralCode {
  id: string;
  code: string;
  /** The customer it belongs to; null for an agent or campaign code. */
  owner: {
    id: string;
    name: string | null;
    phoneNumber: string;
    email: string | null;
  } | null;
  label: string | null;
  active: boolean;
  signups: number;
  createdAt: string;
}

export interface CustomerDetail {
  id: string;
  phoneNumber: string;
  firstName: string | null;
  middleName: string | null;
  lastName: string | null;
  dateOfBirth: string | null;
  email: string | null;
  status: string;
  tier: number;
  pinFailures: number;
  pinLockedUntil: string | null;
  /** Staff forced a PIN reset; cleared when the customer resets it. */
  pinResetRequired?: boolean;
  dutchmanCustomerId?: string | null;
  dutchmanKycStatus?: string | null;
  termsVersion: string;
  privacyVersion: string;
  consentedAt: string;
  createdAt: string;
  /** The referral code entered at sign-up, with its owner or its label. */
  referredByCode?: {
    id: string;
    code: string;
    label: string | null;
    owner: { id: string; firstName: string | null; lastName: string | null } | null;
  } | null;
  kycRecords: {
    id: string;
    checkType: string;
    provider: string;
    status: string;
    outcome: unknown;
    /** Staff let the customer retry: no longer counts towards manual review. */
    reviewedAt: string | null;
    createdAt: string;
  }[];
  accounts: Account[];
  devices: {
    id: string;
    name: string | null;
    boundAt: string;
    revokedAt: string | null;
    lastSeenAt: string | null;
    /** Live sign-ins on the device. */
    sessions?: {
      id: string;
      createdAt: string;
      lastRefreshedAt: string | null;
      expiresAt: string;
    }[];
  }[];
}

export interface Transaction {
  id: string;
  reference: string;
  customerId: string | null;
  accountId: string | null;
  kind: string;
  direction: "CREDIT" | "DEBIT";
  status: TransactionStatus;
  amountMinor: string;
  feeMinor: string;
  currency: string;
  narration: string | null;
  counterpartyName: string | null;
  counterpartyBank: string | null;
  counterpartyBankCode: string | null;
  counterpartyAccount: string | null;
  /** Only on BILL_PAYMENT. */
  bill?: BillInfo | null;
  /** Who it belongs to. Absent from an older server. */
  customer?: TransactionCustomer | null;
  providerCode: string;
  providerReference: string | null;
  originalId: string | null;
  failureReason: string | null;
  submittedAt: string | null;
  completedAt: string | null;
  statusChecks: number;
  nextStatusCheckAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionCustomer {
  id: string;
  firstName: string | null;
  lastName: string | null;
  phoneNumber: string;
  email: string | null;
}

export interface TransactionDetail extends Transaction {
  events: {
    id: string;
    fromStatus: string | null;
    toStatus: string;
    source: string;
    detail: unknown;
    createdAt: string;
  }[];
  journals: {
    id: string;
    idempotencyKey: string;
    description: string;
    createdAt: string;
    entries: {
      id: string;
      side: "DEBIT" | "CREDIT";
      amountMinor: string;
      ledgerAccount: { code: string };
    }[];
  }[];
}

export interface ReconciliationRecord {
  id: string;
  kind: string;
  status: "OPEN" | "RESOLVED";
  providerCode: string;
  providerReference: string | null;
  transactionId: string | null;
  amountMinor: string | null;
  details: Record<string, unknown> | null;
  resolution: string | null;
  resolvedById: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface Adjustment {
  id: string;
  accountId: string;
  direction: "CREDIT" | "DEBIT";
  amountMinor: string;
  counterLedgerCode: string;
  reason: string;
  reconciliationId: string | null;
  status: "PENDING_APPROVAL" | "APPROVED" | "REJECTED";
  requestedById: string;
  decidedById: string | null;
  decidedAt: string | null;
  transactionId: string | null;
  createdAt: string;
}

export interface WebhookEvent {
  id: string;
  providerCode: string;
  eventType: string | null;
  status: string;
  signatureOk: boolean;
  attempts: number;
  lastError: string | null;
  receivedAt: string;
  processedAt: string | null;
}

export const SUPPORT_STATUSES = [
  "OPEN",
  "IN_PROGRESS",
  "AWAITING_CUSTOMER",
  "ESCALATED",
  "RESOLVED",
  "CLOSED",
] as const;

export interface SupportCase {
  id: string;
  reference: string;
  customerId: string;
  type: string;
  status: string;
  subject: string;
  transactionId: string | null;
  details: unknown;
  assignedToId: string | null;
  createdAt: string;
  updatedAt: string;
  customer: {
    id?: string;
    firstName: string | null;
    lastName: string | null;
    phoneNumber: string;
  };
}

export interface SupportCaseDetail extends SupportCase {
  events: {
    id: string;
    actorType: string;
    actorId: string | null;
    message: string | null;
    internal: boolean;
    fromStatus: string | null;
    toStatus: string | null;
    createdAt: string;
  }[];
}

export interface DailyReport {
  date: string;
  registrations: number;
  verifications: number;
  transactions: {
    kind: string;
    status: string;
    count: number;
    amountMinor: string;
    feeMinor: string;
  }[];
}

export interface AuditEntry {
  id: string;
  sequence: string;
  actorType: string;
  actorId: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  detail: unknown;
  ip: string | null;
  createdAt: string;
}

export interface LedgerAccount {
  id: string;
  code: string;
  type: string;
  balanceMinor: string;
}

export interface LedgerIntegrity {
  balanced: boolean;
  debits: string;
  credits: string;
  drift: { code: string; stored: string; computed: string }[];
}

export interface ComplianceSummary {
  pendingReviews: number;
  openHolds: number;
  failedLast24h: number;
  neverScreened: number;
}

/** A matched profile, or a group of adverse-media articles. */
export interface ScreeningHit {
  sourceType?: string;
  name?: string | string[];
  dateOfBirth?: string;
  country?: string | string[];
  positions?: unknown;
  mediaCategory?: string;
  articles?: { timestamp?: string; headline?: string; source?: string }[];
}

export interface ComplianceCustomer {
  id: string;
  firstName: string | null;
  lastName: string | null;
  phoneNumber: string;
}

export interface AmlScreening {
  id: string;
  customerId: string;
  subjectName: string;
  trigger: string;
  provider: string;
  status: "CLEAR" | "POTENTIAL_MATCH" | "FAILED";
  matchStatus: string | null;
  riskLevel: string | null;
  resultCount: number;
  results: ScreeningHit[] | null;
  error: string | null;
  reviewStatus: "PENDING" | "FALSE_POSITIVE" | "CONFIRMED_MATCH";
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
  customer: ComplianceCustomer;
}

export interface ComplianceHold {
  id: string;
  customerId: string;
  source: "SCREENING" | "MONITORING" | "MANUAL";
  sourceId: string | null;
  reason: string;
  createdBy: string | null;
  createdAt: string;
  releasedAt: string | null;
  releasedBy: string | null;
  releaseNote: string | null;
  customer: ComplianceCustomer;
}

// ─── Feature flags (GET /admin/features) ─────────────────────────────────

export type FeatureStatus = "LIVE" | "COMING_SOON" | "OFF";

export const FEATURE_STATUSES: FeatureStatus[] = ["LIVE", "COMING_SOON", "OFF"];

/** What each state means for a customer, shown under the selector. */
export const FEATURE_STATUS_HINTS: Record<FeatureStatus, string> = {
  LIVE: "Customers can use it.",
  COMING_SOON: "Shown as not launched yet. Requests are refused.",
  OFF: "Paused. Requests are refused with the message below.",
};

export interface FeatureFlag {
  key: string;
  label: string;
  status: FeatureStatus;
  /** Only LIVE is usable. */
  enabled: boolean;
  message: string | null;
  /** Admin id of whoever last changed it; null if never changed. */
  updatedBy: string | null;
  updatedByName: string | null;
  updatedAt: string | null;
}

// ─── Fees (GET /admin/fees), read live from the payments partner ────────

export interface FeeRule {
  flow: string;
  label: string;
  /** ISO code, or `*` for every currency. */
  currency: string;
  feeBps: number;
  /** Naira, decimal strings. */
  feeFlat: string;
  feeMin: string | null;
  feeMax: string | null;
  active: boolean;
  /**
   * False when no rule is set yet: under the partner it charges nothing;
   * when Vmonie charges its own fees it charges `defaultFee`.
   */
  configured: boolean;
  defaultFee: string | null;
  updatedAt: string | null;
  updatedByName: string | null;
  lastReason: string | null;
}

export interface FeeEarning {
  currency: string;
  /** Decimal strings. */
  amount: string;
  held: string;
}

// ─── Admins (GET /admin/users) ───────────────────────────────────────────

export interface AdminAccount {
  id: string;
  email: string;
  name: string;
  roles: AdminRole[];
  active: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

// ─── KYC queue (GET /admin/kyc) ──────────────────────────────────────────

export type KycQueueStatus =
  | "MANUAL_REVIEW"
  | "PENDING"
  | "MISMATCH"
  | "ERROR"
  | "VERIFIED"
  | "NONE";

export const KYC_QUEUE_STATUSES: KycQueueStatus[] = [
  "MANUAL_REVIEW",
  "PENDING",
  "MISMATCH",
  "ERROR",
  "NONE",
  "VERIFIED",
];

export const KYC_QUEUE_HINTS: Record<KycQueueStatus, string> = {
  MANUAL_REVIEW: "The provider could not decide: someone has to look at these.",
  PENDING: "Checks sent and not answered yet.",
  MISMATCH: "The registry answered, but the details did not match what the customer entered.",
  ERROR: "The provider could not answer (outage or timeout). Safe to retry.",
  NONE: "Signed up, no identity check yet.",
  VERIFIED: "Identity verified.",
};

export interface KycQueueItem {
  id: string;
  firstName: string | null;
  lastName: string | null;
  phoneNumber: string;
  status: string;
  tier: number;
  bridgeKycStatus: string | null;
  createdAt: string;
  kycStatus: KycQueueStatus;
  latestCheck: { checkType: string; provider: string; at: string } | null;
  waitingSince: string;
}

// ─── Overview (GET /admin/stats) ─────────────────────────────────────────

export interface OverviewStats {
  customers: {
    total: number;
    byStatus: Record<string, number>;
    byTier: Record<string, number>;
    newLast7Days: number;
    /** Absent from an older server. */
    active?: ActiveCustomers;
  };
  accounts: { open: number; openedToday: number };
  today: {
    since: string;
    deposits: { count: number; volumeMinor: string };
    transfers: { count: number; volumeMinor: string; feesMinor: string; failed: number };
  };
  pendingTransfers: number;
  transfersNeedingReview: number;
  openComplianceHolds: number;
  openSupportCases: number;
}

// ─── Business API accounts (/admin/businesses) ────────────────────────────

export const BUSINESS_STATUSES = [
  "PENDING",
  "ACTIVE",
  "SUSPENDED",
  "CLOSED",
] as const;
export type BusinessStatus = (typeof BUSINESS_STATUSES)[number];

export const BILL_TYPES = [
  "AIRTIME",
  "DATA",
  "CABLE_TV",
  "ELECTRICITY",
] as const;
export type BillType = (typeof BILL_TYPES)[number];

/** The most a business discount can be, in basis points (MAX_DISCOUNT_BPS). */
export const MAX_DISCOUNT_BPS = 5000;

export interface BusinessSummary {
  id: string;
  name: string;
  rcNumber: string | null;
  contactName: string | null;
  contactEmail: string;
  contactPhone: string | null;
  status: BusinessStatus;
  /** The owner's KYB in the business dashboard; approval needs SUBMITTED. */
  kybStatus: KybStatus;
  createdById: string;
  approvedById: string | null;
  approvedAt: string | null;
  createdAt: string;
}

/** A row of GET /admin/businesses: the summary and the wallet balance (kobo). */
export interface BusinessListItem extends BusinessSummary {
  balanceMinor: string;
}

/** An API key as staff see it: never the key itself, only its prefix. */
export interface BusinessApiKey {
  id: string;
  prefix: string;
  label: string | null;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface BusinessDiscount {
  billType: BillType;
  discountBps: number;
  updatedAt?: string;
}

export type KybStatus = "NOT_STARTED" | "COMPANY_FOUND" | "SUBMITTED";

/** The business's KYB: its CAC record (Dojah) and the director whose BVN matched. */
export interface BusinessKyb {
  status: KybStatus;
  companyType: string | null;
  company: {
    name: string;
    rcNumber: string;
    type: string;
    address?: string;
    registeredOn?: string;
    natureOfBusiness?: string;
    /** On the CAC register, e.g. "Active"; absent when CAC gave none. */
    status?: string;
    email?: string;
    affiliates: { firstName: string; lastName: string; role: string }[];
    /** True when CAC answered without the company's people (the detailed lookup was down). */
    peopleUnavailable?: boolean;
  } | null;
  director: {
    firstName: string;
    lastName: string;
    role: string;
    /** Absent when the director came from documents the owner uploaded. */
    bvnLast4?: string;
    /** The name the BVN is registered to (absent on older KYBs). */
    bvnName?: string;
    /** False when the BVN name did not match the CAC person. */
    nameMatched?: boolean;
    /** False when the name is not among the people on the CAC record. */
    onCacRecord?: boolean;
    /** True when the owner uploaded the CAC document and the director's ID card instead of a BVN. */
    fromDocuments?: boolean;
  } | null;
  /** What the approver must check: the owner was let through, not stopped.
   *  Absent from a backend older than the flags. */
  flags?: ("CAC_NOT_ACTIVE" | "NAME_MISMATCH" | "DIRECTOR_NOT_ON_CAC" | "DOCUMENTS_TO_CHECK")[];
  lookupsLeft: number;
  submittedAt: string | null;
  /** The RC or BN number the owner submitted (absent from an older backend). */
  rcNumber?: string | null;
  /** Submitted, and the server is still checking it with Dojah (CAC and BVN). */
  checking?: boolean;
  /** Server check tries so far (more than one: Dojah was down). */
  checkAttempts?: number;
  /** Why the check sent it back to the owner; status is NOT_STARTED again. */
  returnedReason?: "COMPANY_NOT_FOUND" | "BVN_NOT_FOUND" | null;
  /** Vmonie staff approved it from documents they uploaded, without the owner's KYB. */
  verifiedByStaff?: boolean;
}

/** A file staff keep on a business (GET /admin/businesses/:id/documents). */
export interface BusinessDocument {
  id: string;
  label: string;
  fileName: string;
  mimeType: string;
  size: number;
  uploadedById: string;
  createdAt: string;
}

export interface BusinessDetail extends BusinessListItem {
  kyb: BusinessKyb;
  /** IPs or CIDR ranges API calls may come from. Empty = any address. */
  ipAllowlist: string[];
  /** The API services it may use; its wallet is always on. */
  services?: BusinessService[];
  webhookUrl: string | null;
  hasWebhookSecret: boolean;
  apiKeys: BusinessApiKey[];
  discounts: BusinessDiscount[];
  /** The pay-in fee on its deposits and top-ups. Absent from an older backend. */
  topUpFee?: BusinessTopUpFee;
}

/** What a business pays on money in: its own rate and cap, or the default. */
export interface BusinessTopUpFee {
  /** False: the default (0.7%, at most ₦200). */
  custom: boolean;
  feeBps: number;
  /** Kobo: the most one deposit is charged. */
  maxMinor: string;
}

/** 10%: the backend refuses a pay-in fee above it. */
export const MAX_TOP_UP_FEE_BPS = 1000;

/** POST /:id/keys. `key` is returned this once; only its hash is kept. */
export interface CreatedBusinessKey {
  id: string;
  prefix: string;
  label: string | null;
  key: string;
}

/** PUT /:id/webhook. `secret` only the first time a URL is set. */
export interface BusinessWebhookResult {
  webhookUrl: string | null;
  secret: string | null;
}

export interface BusinessWebhookDelivery {
  id: string;
  /** bill.successful, bill.failed, bill.reversed */
  event: string;
  status: "PENDING" | "DELIVERED" | "FAILED";
  attempts: number;
  lastStatusCode: number | null;
  lastError: string | null;
  nextAttemptAt: string;
  deliveredAt: string | null;
  createdAt: string;
  payload?: unknown;
}

export type TopUpStatus = "PENDING_APPROVAL" | "APPROVED" | "REJECTED";

export type SalesLeadStatus = "NEW" | "CONTACTED" | "ONBOARDED" | "NOT_A_FIT";

/** A "Talk to sales" enquiry. */
export interface SalesLead {
  id: string;
  businessName: string;
  contactName: string;
  email: string;
  phone: string | null;
  website: string | null;
  /** BILLS, VIRTUAL_ACCOUNTS */
  interests: string[];
  /** UNDER_1M, 1M_10M, 10M_50M, 50M_PLUS */
  monthlyVolume: string | null;
  message: string | null;
  status: SalesLeadStatus;
  notes: string | null;
  /** The business it was onboarded as, by "Invite to onboard". */
  businessId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** An account number a business opened for one of its users. */
export interface BusinessVirtualAccount {
  id: string;
  customerReference: string;
  firstName: string;
  lastName: string;
  accountNumber: string | null;
  accountName: string | null;
  bankName: string | null;
  providerCode: string;
  status: "PENDING" | "FAILED" | "ACTIVE" | "FROZEN" | "CLOSED";
  /** The bank's reason, when opening it failed. */
  lastError: string | null;
  createdAt: string;
  /** Successful deposits into it. */
  deposits: number;
  /** What senders paid in, before the fee. */
  paidInMinor: string;
  feesMinor: string;
}

export interface BusinessTopUp {
  id: string;
  businessId: string;
  /** What the business sent. */
  amountMinor: string;
  /** Top-up fee (0.7%, at most ₦200): charged on approval, due if pending, 0 if rejected. */
  feeMinor: string;
  /** What reaches the wallet: amount − fee. */
  creditMinor: string;
  bankReference: string;
  note: string | null;
  status: TopUpStatus;
  requestedById: string;
  decidedById: string | null;
  decidedAt: string | null;
  transactionId: string | null;
  createdAt: string;
  /** On the list; absent from the record response. */
  business?: { name: string };
}

/** The bill a business bought, as stored. The token never reaches staff. */
export interface BusinessBill {
  type: BillType;
  billerName: string;
  productName: string | null;
  customerIdentifier: string;
  customerName: string | null;
  providerFeeMinor: string | null;
  vmonieFeeMinor: string | null;
  /** The reseller discount taken off the fee. */
  discountMinor: string | null;
}

/** GET /:id/transactions: newest first, 50 a page, cursor = last row's id. */
export interface BusinessTransaction {
  id: string;
  reference: string;
  businessId: string | null;
  kind: string;
  direction: "CREDIT" | "DEBIT";
  status: TransactionStatus;
  amountMinor: string;
  feeMinor: string;
  currency: string;
  narration: string | null;
  failureReason: string | null;
  createdAt: string;
  completedAt: string | null;
  bill: BusinessBill | null;
}

export const BUSINESS_USER_ROLES = ["OWNER", "DEVELOPER", "VIEWER"] as const;
export type BusinessUserRole = (typeof BUSINESS_USER_ROLES)[number];

/** Someone who signs in to the business's Vmonie Business dashboard. */
export interface BusinessUser {
  id: string;
  email: string;
  name: string;
  role: BusinessUserRole;
  status: "INVITED" | "ACTIVE" | "DISABLED";
  lastSignInAt: string | null;
  createdAt: string;
}

/** POST /:id/webhook/test. */
export interface BusinessWebhookTestResult {
  delivered: boolean;
  statusCode: number | null;
  error: string | null;
}

/** GET /admin/bills/commission: provider commission on successful bills. */
export interface BillCommissionRow {
  type: string;
  billerName: string;
  bills: number;
  commissionMinor: string;
  businessShareMinor: string;
  keptMinor: string;
}
export interface BillCommissionReport {
  from: string;
  days: number;
  totals: {
    bills: number;
    commissionMinor: string;
    businessShareMinor: string;
    keptMinor: string;
  };
  byBiller: BillCommissionRow[];
}

/** An API service staff switch on or off per business. */
export type BusinessService = "BILLS" | "VIRTUAL_ACCOUNTS";
