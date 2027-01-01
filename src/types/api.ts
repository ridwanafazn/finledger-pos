export type Currency = "IDR" | "A_POIN";
export type AccountType = "ASSET" | "LIABILITY" | "REVENUE" | "EXPENSE";
export type AccountStatus = "ACTIVE" | "SUSPENDED" | "CLOSED";
export type EntryType = "DEBIT" | "CREDIT";
export type ReferenceType =
  "PAYMENT" | "REDEMPTION" | "REFUND" | "REWARD" | "SETTLEMENT";
export type VoucherStatus = "DRAFT" | "ACTIVE" | "INACTIVE" | "EXPIRED";

export interface PageMetadata {
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
  numberOfElements: number;
}

export interface SortInfo {
  field: string;
  direction: string;
}

export interface PageResponse<T> {
  content: T[];
  page: PageMetadata;
  sort: SortInfo[];
  filters: Record<string, unknown>;
}

export interface AccountResponse {
  id: string;
  ownerId: string;
  accountName: string;
  accountType: AccountType;
  currency: Currency;
  balance: number;
  openingBalance: number;
  status: AccountStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface AccountCreateRequest {
  ownerId: string;
  accountName: string;
  accountType: AccountType;
  currency: Currency;
  initialBalance?: number;
}

export interface BalanceResponse {
  accountId: string;
  ownerId: string;
  currency: Currency;
  balance: number;
  status: AccountStatus;
  asOf: string;
}

export interface MutationResponse {
  id: string;
  transactionId: string;
  accountId: string;
  entryType: EntryType;
  amount: number;
  description: string;
  createdAt: string;
}

export interface TransactionSummaryResponse {
  id: string;
  idempotencyKey: string;
  referenceType: ReferenceType;
  description: string;
  createdAt: string;
  entryCount: number;
  totalAmount: number;
  /** Whose wallet this is about; for a payout, the store. */
  ownerId?: string;
  /** Owner of the debited account; for a payment, the customer. */
  payerId?: string;
  /** The last refund journal, once all of it has been returned. */
  reversedById?: string;
  /** Returned so far; less than the total after a partial refund. */
  refundedAmount?: number;
}

export interface Entry {
  id: string;
  accountId: string;
  ownerId: string;
  accountType: AccountType;
  currency: Currency;
  entryType: EntryType;
  amount: number;
  createdAt: string;
}

export interface TransactionDetailResponse {
  id: string;
  idempotencyKey: string;
  referenceType: ReferenceType;
  description: string;
  createdAt: string;
  /** Whose wallet this is about; for a payout, the store. */
  ownerId?: string;
  totalDebit: number;
  totalCredit: number;
  balanced: boolean;
  reversedById?: string;
  entries: Entry[];
}

export interface ReversalResponse {
  originalTransactionId: string;
  reversalTransactionId: string;
  pointsRevoked?: number;
}

export interface TenderDetail {
  currency: Currency;
  amount: number;
  description: string;
}

export interface CheckoutRequest {
  ownerId: string;
  merchantId: string;
  totalAmount: number;
  tenders: TenderDetail[];
  idempotencyKey: string;
  currency: Currency;
}

export interface CheckoutResponse {
  transactionId: string;
  ownerId: string;
  merchantId: string;
  currency: Currency;
  totalAmount: number;
  balanceRemaining: number;
  /** Credited a few seconds later, once the reward event is processed. */
  pointsEarned?: number;
  processedAt: string;
  status: string;
}

export interface AuthLoginRequest {
  username: string;
  password: string;
}

export interface AuthLoginResponse {
  /** Demo account that can look at everything and change nothing. */
  readOnly?: boolean;
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  refreshToken: string;
  username: string;
  roles: string[];
}

export interface RegisterRequest {
  username: string;
  password: string;
  fullName?: string;
}

export type LocationType = "STORE" | "DC";

export interface LocationResponse {
  id: string;
  code: string;
  type: LocationType;
  name: string;
  city: string;
  address?: string | null;
  ownership: "OWNED" | "FRANCHISE";
  /** Who a payment in this store goes to; empty for a DC. */
  merchantId?: string | null;
  status: "ACTIVE" | "INACTIVE";
  version: number;
}

export type Availability = "AVAILABLE" | "LOW" | "OUT";

export interface ProductResponse {
  sku: string;
  name: string;
  category: string;
  unit: string;
  price: number;
  imageUrl: string | null;
  /** COVER fills the frame, TOP keeps the top in view, CONTAIN is not cropped. */
  imageFit: "COVER" | "TOP" | "CONTAIN";
  kind: "SIMPLE" | "BUNDLE";
  status: "ACTIVE" | "INACTIVE";
  version: number;
  /** What a bundle holds; empty for a single product. */
  components: Array<{ sku: string; name: string; unit: string; quantity: number }>;
  /** Only when a store was asked for that sells it. */
  availability?: Availability | null;
}

export interface StoreAvailability {
  location: LocationResponse;
  availability: Availability;
}

export interface StockResponse {
  sku: string;
  name: string;
  unit: string;
  onHand: number;
  reserved: number;
  available: number;
}

export interface StockMovementResponse {
  id: number;
  sku: string;
  type: string;
  quantity: number;
  balanceAfter: number;
  sourceType: string;
  sourceId: string;
  actor: string;
  createdAt: string;
}

export interface StockReconciliationResponse {
  status: "BALANCED" | "DISCREPANCY";
  balancesChecked: number;
  movementsChecked: number;
  discrepancyCount: number;
  discrepancies: Array<{
    locationId: string;
    sku: string;
    onHand: number;
    movementTotal: number;
  }>;
  /** Held stock that does not match the open orders. */
  reservedDiscrepancies: Array<{
    locationId: string;
    sku: string;
    reserved: number;
    reservedByOrders: number;
  }>;
  unknownReferences: string[];
  durationMs: number;
  completedAt: string;
}

/** Location ids per role, for roles that work at a place. */
export interface UserRolesRequest {
  roles: string[];
  locations?: Record<string, string[]>;
}

export interface UserCreateRequest extends RegisterRequest, UserRolesRequest {
}

export type SettlementStatus = "PENDING" | "PAID" | "CANCELLED";

interface SettlementAmounts {
  merchantId: string;
  currency: Currency;
  periodStart: string;
  periodEnd: string;
  grossAmount: number;
  refundAmount: number;
  feePercent: number;
  feeAmount: number;
  netAmount: number;
}

export interface SettlementPreviewResponse extends SettlementAmounts {
  paymentCount: number;
  refundCount: number;
  /** False when nothing is left to pay after refunds. */
  payable: boolean;
}

export interface SettlementResponse extends SettlementAmounts {
  id: string;
  status: SettlementStatus;
  itemCount: number;
  payoutTransactionId?: string;
}

export interface UserResponse {
  id: string;
  username: string;
  email: string;
  fullName: string;
  enabled: boolean;
  roles: string[];
  locations?: Record<string, LocationResponse[]>;
  readOnly?: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Shown once; the backend only keeps its hash. */
export interface TemporaryPasswordResponse {
  username: string;
  temporaryPassword: string;
}

export interface VoucherResponse {
  id: string;
  code: string;
  name: string;
  description: string | null;
  pointsCost: number;
  /** Rupiah off an order; 0 for a gift. */
  discountAmount?: number;
  minSpend?: number;
  totalQuota: number;
  remainingQuota: number;
  startsAt: string;
  endsAt: string;
  status: VoucherStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface VoucherRedeemRequest {
  ownerId: string;
}

export interface VoucherRedemptionResponse {
  voucherId: string;
  voucherCode: string;
  ownerId: string;
  transactionId: string;
  pointsSpent: number;
  remainingQuota: number;
  redeemedAt: string;
  status: string;
}

/**
 * Normalized RFC 7807 problem. The backend advertises
 * `application/problem+json`; the interceptor also accepts `application/json`.
 */
export interface ApiProblem {
  status: number;
  title: string;
  detail?: string;
  errorCode?: string;
  instance?: string;
  type?: string;
}

export interface ReconciliationDiscrepancy {
  id: string;
  accountId: string;
  discrepancyType: string;
  expectedBalance: number;
  actualBalance: number;
  variance: number;
  detail: string;
  createdAt: string;
}

export interface ReconciliationRunResponse {
  id: string;
  status: "BALANCED" | "DISCREPANCY";
  accountsChecked: number;
  discrepancyCount: number;
  unbalancedJournalCount: number;
  totalAbsVariance: number;
  triggeredBy: string | null;
  notes: string | null;
  startedAt: string;
  completedAt: string;
  discrepancies?: ReconciliationDiscrepancy[];
}

export interface OutboxEventResponse {
  id: string;
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  status: "PENDING" | "PUBLISHED" | "FAILED";
  attempts: number;
  lastError: string | null;
  createdAt: string;
  publishedAt: string | null;
  payload: string;
}

export interface OutboxSummaryResponse {
  pending: number;
  published: number;
  failed: number;
  total: number;
}

export interface IdempotencyInspectionResponse {
  key: string;
  entries: Array<{
    redisKey: string;
    scope: string | null;
    ttlSeconds: number;
    fingerprint: string | null;
    cachedResponse: unknown;
  }>;
}

export interface VoucherCreateRequest {
  code: string;
  name: string;
  description?: string;
  pointsCost: number;
  discountAmount?: number;
  minSpend?: number;
  totalQuota: number;
  startsAt: string;
  endsAt: string;
}

export interface VoucherStatusRequest {
  status: VoucherStatus;
}

/** Counters since the backend last started. */
export interface SystemMetrics {
  checkout: {
    count: number;
    totalSeconds: number;
    maxSeconds: number;
    avgMs: number;
  };
  http: { count: number; errorCount: number; errorRate: number };
  db: { active: number; idle: number; max: number; pending: number };
  jvm: { heapUsedMb: number; heapMaxMb: number };
  kafka: { listenerCount: number; deadLettered: number };
  reconciliation: { discrepanciesLast: number };
  fetchedAt: string;
}

export interface VoucherRaceResponse {
  voucher: VoucherResponse;
  results: Array<{
    ownerId: string;
    ok: boolean;
    status: number;
    durationMs: number;
    remainingQuota?: number | null;
    errorCode?: string | null;
  }>;
}

export type OrderStatus =
  | "PENDING_PAYMENT"
  | "PAID"
  | "PREPARING"
  | "READY"
  | "OUT_FOR_DELIVERY"
  | "COMPLETED"
  | "EXPIRED"
  | "CANCELLED"
  | "REFUNDED";

export type Fulfillment = "PICKUP" | "DELIVERY";

export interface OrderRequest {
  locationId: string;
  fulfillment: Fulfillment;
  deliveryAddress?: string;
  voucherRedemptionId?: string;
  /** The total on screen; the backend refuses the order when it differs. */
  expectedTotal: number;
  items: Array<{ sku: string; quantity: number }>;
}

export interface OrderItem {
  id: string;
  sku: string;
  name: string;
  unitPrice: number;
  quantity: number;
  /** This line's part of the voucher discount. */
  discount: number;
  refundedQuantity: number;
}

export interface RefundResponse {
  id: string;
  orderId: string;
  orderNumber: string;
  ownerId: string;
  status: "REQUESTED" | "COMPLETED" | "REJECTED";
  reason: string;
  idr: number;
  points: number;
  subsidy: number;
  pointsRevoked: number;
  transactionId: string | null;
  requestedBy: string;
  decidedBy: string | null;
  note: string | null;
  /** The buyer already has the goods, so they can go back on the shelf or not. */
  handedOver: boolean;
  createdAt: string;
  decidedAt: string | null;
  items: Array<{ sku: string; name: string; quantity: number; restock: boolean }>;
}

export interface OrderResponse {
  id: string;
  orderNumber: string;
  ownerId: string;
  status: OrderStatus;
  /** What the store does next, if anything. */
  nextStatus: OrderStatus | null;
  store: { id: string; name: string; city: string };
  fulfillment: Fulfillment;
  deliveryAddress: string | null;
  subtotal: number;
  discount: number;
  total: number;
  paidIdr: number;
  paidPoints: number;
  /** Credited a few seconds after the payment. */
  pointsEarned: number;
  paymentTransactionId: string | null;
  expiresAt: string;
  createdAt: string;
  items: OrderItem[];
  refunds: RefundResponse[];
  /** Only on the detail of one order. */
  history: Array<{
    status: OrderStatus;
    actor: string;
    note: string | null;
    at: string;
  }> | null;
  /** The last change is not settled yet, such as a payment awaiting the ledger. */
  processing?: boolean;
}

/** A voucher this buyer has already traded points for. */
export interface CouponResponse {
  id: string;
  code: string;
  name: string;
  description: string | null;
  discountAmount: number;
  minSpend: number;
  endsAt: string;
  usedOrderId: string | null;
  usable: boolean;
}

export interface SupplierResponse {
  id: string;
  code: string;
  name: string;
  contact: string | null;
  leadTimeDays: number;
  status: "ACTIVE" | "INACTIVE";
  version: number;
}

export type PurchaseOrderStatus =
  | "DRAFT"
  | "ORDERED"
  | "PARTIALLY_RECEIVED"
  | "RECEIVED"
  | "CLOSED"
  | "CANCELLED";

export interface PurchaseOrderResponse {
  id: string;
  poNumber: string;
  status: PurchaseOrderStatus;
  supplierId: string;
  supplierName: string;
  dcId: string;
  dcName: string;
  expectedOn: string | null;
  note: string | null;
  /** Empty for DC staff, who do not see what goods cost. */
  total: number | null;
  createdBy: string;
  orderedAt: string | null;
  createdAt: string;
  items: Array<{
    sku: string;
    name: string;
    quantity: number;
    unitCost: number | null;
    received: number;
  }>;
  /** Only on the detail of one order. */
  receipts: Array<{
    id: string;
    receiptNumber: string;
    deliveryNote: string | null;
    receivedBy: string;
    createdAt: string;
    lines: Array<{
      sku: string;
      lotCode: string | null;
      expiresOn: string | null;
      accepted: number;
      rejected: number;
      rejectReason: string | null;
    }>;
  }>;
}

export type TransferStatus = "REQUESTED" | "IN_TRANSIT" | "RECEIVED" | "CANCELLED";

export interface TransferResponse {
  id: string;
  transferNumber: string;
  status: TransferStatus;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  note: string | null;
  createdBy: string;
  dispatchedBy: string | null;
  dispatchedAt: string | null;
  receivedBy: string | null;
  receivedAt: string | null;
  createdAt: string;
  items: Array<{ sku: string; name: string; quantity: number; sent: number }>;
  /** What is on the truck, per batch. Only on the detail, once it has left. */
  loads: Array<{
    lineNo: number;
    sku: string;
    name: string;
    lotCode: string | null;
    expiresOn: string | null;
    quantity: number;
    received: number | null;
  }>;
}

export interface ReorderRuleResponse {
  locationId: string;
  sku: string;
  name: string;
  min: number;
  target: number;
  sourceDcId: string | null;
  supplierId: string | null;
  sourceName: string;
}

export interface SuggestionResponse {
  id: string;
  locationId: string;
  locationName: string;
  locationType: LocationType;
  sku: string;
  name: string;
  quantity: number;
  available: number;
  /** Already asked for or on its way. */
  incoming: number;
  sourceName: string;
  status: "OPEN" | "ACCEPTED" | "DISMISSED" | "OBSOLETE";
  createdAt: string;
}

export interface LotResponse {
  id: string;
  lotCode: string;
  expiresOn: string | null;
  sku: string;
  name: string;
  /** Recalled or past its date. */
  blocked: boolean;
}

export interface LotStockResponse {
  lotId: string;
  lotCode: string;
  expiresOn: string | null;
  status: "ACTIVE" | "EXPIRED" | "RECALLED";
  sku: string;
  name: string;
  onHand: number;
}

/** Already out of the stock count, and still to be taken off the shelf. */
export interface QuarantineResponse {
  locationId: string;
  lotId: string;
  lotCode: string;
  expiresOn: string | null;
  sku: string;
  name: string;
  quantity: number;
  reason: string;
  removedBy: string | null;
  removedAt: string | null;
  createdAt: string;
}

export interface RecallResponse {
  id: string;
  recallNumber: string;
  lotId: string;
  lotCode: string;
  expiresOn: string | null;
  sku: string;
  name: string;
  reason: string;
  quarantined: number;
  /** Held by orders, so it leaves the stock once those let go. */
  onShelf: number;
  places: number;
  cleared: number;
  createdBy: string;
  createdAt: string;
}

export interface LotTraceResponse {
  lotId: string;
  lotCode: string;
  expiresOn: string | null;
  sku: string;
  name: string;
  received: number;
  sold: number;
  places: Array<{
    locationId: string;
    name: string;
    onHand: number;
    quarantined: number;
    removed: boolean;
  }>;
  moving: Array<{
    transferId: string;
    transferNumber: string;
    from: string;
    to: string;
    quantity: number;
  }>;
  sales: Array<{ orderId: string; orderNumber: string; store: string; quantity: number }>;
  recall: RecallResponse | null;
}

export type CountStatus = "COUNTING" | "SUBMITTED" | "APPROVED" | "REJECTED" | "CANCELLED";

export interface StockCountResponse {
  id: string;
  countNumber: string;
  locationId: string;
  locationName: string;
  status: CountStatus;
  counted: number;
  /** Empty while still counting. */
  differences: number | null;
  createdBy: string;
  submittedBy: string | null;
  submittedAt: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  note: string | null;
  createdAt: string;
  items: Array<{
    sku: string;
    name: string;
    unit: string;
    counted: number;
    /** What the books said; hidden while still counting. */
    system: number | null;
    countedBy: string;
    countedAt: string;
  }>;
}

export type AssetKind = "LPG_3KG" | "LPG_5KG" | "LPG_12KG" | "GALON_19L";
export type AssetStatus = "FILLED" | "EMPTY" | "WITH_CUSTOMER" | "RETIRED";

export interface AssetResponse {
  serial: string;
  kind: AssetKind;
  status: AssetStatus;
  locationId: string | null;
  locationName: string | null;
  holder: string | null;
  updatedAt: string;
  events: Array<{
    type: string;
    from: string | null;
    to: string | null;
    holder: string | null;
    note: string | null;
    actor: string;
    at: string;
  }>;
}

export interface AssetSummary {
  kind: AssetKind;
  status: AssetStatus;
  count: number;
}

export interface AgreementResponse {
  id: string;
  locationId: string;
  royaltyPercent: number;
  startsOn: string;
  /** The first day it no longer applies. */
  endsOn: string | null;
  note: string | null;
  createdBy: string;
  createdAt: string;
}

export interface FranchiseStoreResponse {
  locationId: string;
  name: string;
  city: string;
  since: string;
  sales: { gross: number; refund: number; payments: number; refunds: number };
  unsettled: number;
  agreements: AgreementResponse[];
}
