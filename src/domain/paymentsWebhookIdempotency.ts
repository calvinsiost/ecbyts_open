// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-065).

/**
 * Pure, deterministic, browser-and-Node-22-compatible payments checkout &
 * idempotent webhook engine for Stripe and Mercado Pago.
 *
 * Uses only standard Web Crypto (`globalThis.crypto.subtle`) for SHA-256 and
 * HMAC-SHA256 verification, with constant-time digest comparison, replay-window
 * enforcement, strict `(provider, providerEventId)` deduplication, monotonic
 * state transitions, and declarative reconciliation actions.
 */

import {
  constantTimeEqualBytes as coreConstantTimeEqualBytes,
  hexToBytes,
  hmacSha256Hex as coreHmacSha256Hex,
  sha256HexFromText,
} from './cryptoCanonicalCore.ts';

export const DEFAULT_WEBHOOK_TOLERANCE_SEC = 300 as const;

export const PAYMENT_PROVIDERS = ['stripe', 'mercado_pago'] as const;
export type PaymentProvider = (typeof PAYMENT_PROVIDERS)[number];

export const PAYMENT_CURRENCIES = ['BRL', 'USD'] as const;
export type PaymentCurrency = (typeof PAYMENT_CURRENCIES)[number];

export const CHECKOUT_PRODUCT_SKUS = [
  'plan_pro_monthly',
  'plan_pro_annual',
  'plan_enterprise',
  'credits_pack',
  'course_corporate_ai',
] as const;
export type CheckoutProductSku = (typeof CHECKOUT_PRODUCT_SKUS)[number];

export type SubscriptionProductSku =
  | 'plan_pro_monthly'
  | 'plan_pro_annual'
  | 'plan_enterprise';

export type BillingMode = 'subscription' | 'one_time_credits' | 'one_time_course';

export const CANONICAL_PAYMENT_EVENT_TYPES = [
  'payment.succeeded',
  'payment.failed',
  'subscription.renewed',
  'subscription.canceled',
  'payment.refunded',
  'chargeback.opened',
] as const;
export type CanonicalPaymentEventType = (typeof CANONICAL_PAYMENT_EVENT_TYPES)[number];

export const RECONCILIATION_ACTION_TYPES = [
  'ACTIVATE_SUBSCRIPTION',
  'GRANT_CREDITS',
  'ENROLL_COURSE',
  'QUEUE_NFSE_ISSUE',
  'REVOKE_OR_HOLD_ON_CHARGEBACK',
  'RECORD_REFUND_REVERSAL',
] as const;
export type ReconciliationActionType = (typeof RECONCILIATION_ACTION_TYPES)[number];

export type PaymentRecordStatus =
  | 'pending'
  | 'failed'
  | 'paid'
  | 'refunded'
  | 'chargeback_hold'
  | 'canceled';

export type SubscriptionStatus = 'active' | 'canceled' | 'chargeback_hold';

export type CourseEnrollmentStatus = 'enrolled' | 'refunded' | 'revoked_chargeback';

export interface CheckoutProductMetadata {
  readonly sku: CheckoutProductSku;
  readonly billingMode: BillingMode;
  readonly fulfillmentAction: 'ACTIVATE_SUBSCRIPTION' | 'GRANT_CREDITS' | 'ENROLL_COURSE';
  readonly displayLabel: string;
  readonly subscriptionTier?: 'pro' | 'enterprise';
  readonly billingInterval?: 'monthly' | 'annual';
  readonly defaultCourseId?: string;
}

export const CHECKOUT_PRODUCT_CATALOG: Readonly<Record<CheckoutProductSku, CheckoutProductMetadata>> = {
  plan_pro_monthly: {
    sku: 'plan_pro_monthly',
    billingMode: 'subscription',
    fulfillmentAction: 'ACTIVATE_SUBSCRIPTION',
    displayLabel: 'Plano Pro Mensal',
    subscriptionTier: 'pro',
    billingInterval: 'monthly',
  },
  plan_pro_annual: {
    sku: 'plan_pro_annual',
    billingMode: 'subscription',
    fulfillmentAction: 'ACTIVATE_SUBSCRIPTION',
    displayLabel: 'Plano Pro Anual',
    subscriptionTier: 'pro',
    billingInterval: 'annual',
  },
  plan_enterprise: {
    sku: 'plan_enterprise',
    billingMode: 'subscription',
    fulfillmentAction: 'ACTIVATE_SUBSCRIPTION',
    displayLabel: 'Plano Enterprise',
    subscriptionTier: 'enterprise',
    billingInterval: 'annual',
  },
  credits_pack: {
    sku: 'credits_pack',
    billingMode: 'one_time_credits',
    fulfillmentAction: 'GRANT_CREDITS',
    displayLabel: 'Recarga Avulsa de Creditos',
  },
  course_corporate_ai: {
    sku: 'course_corporate_ai',
    billingMode: 'one_time_course',
    fulfillmentAction: 'ENROLL_COURSE',
    displayLabel: 'Curso de IA Corporativo',
    defaultCourseId: 'course_corporate_ai',
  },
};

export interface CheckoutIntentInput {
  readonly provider: PaymentProvider;
  readonly organizationId: string;
  readonly buyerAccountId: string;
  readonly productSku: CheckoutProductSku;
  readonly currency: PaymentCurrency;
  readonly amountCents: number;
  readonly quantity?: number;
  readonly creditsGranted?: number;
  readonly courseId?: string;
  readonly clientReferenceId?: string;
  readonly idempotencyKey?: string;
  readonly createdAtIso?: string;
}

export interface ProviderCheckoutPayload {
  readonly provider: PaymentProvider;
  readonly mode: 'subscription' | 'payment' | 'preapproval' | 'preference';
  readonly currencyCode: string;
  readonly unitAmountCents: number;
  readonly quantity: number;
  readonly totalAmountCents: number;
  readonly idempotencyHeaderName: 'Idempotency-Key' | 'X-Idempotency-Key';
  readonly idempotencyHeaderValue: string;
}

export interface CheckoutIntentRecord {
  readonly intentId: string;
  readonly idempotencyKey: string;
  readonly idempotencyKeySource: 'deterministic' | 'caller_supplied';
  readonly payloadFingerprintSha256: string;
  readonly provider: PaymentProvider;
  readonly organizationId: string;
  readonly buyerAccountId: string;
  readonly productSku: CheckoutProductSku;
  readonly billingMode: BillingMode;
  readonly currency: PaymentCurrency;
  readonly unitAmountCents: number;
  readonly quantity: number;
  readonly totalAmountCents: number;
  readonly creditsGranted?: number;
  readonly courseId?: string;
  readonly clientReferenceId?: string;
  readonly createdAtIso?: string;
  readonly providerPayload: ProviderCheckoutPayload;
}

export interface CheckoutIntentRegistry {
  readonly byIdempotencyKey: Readonly<Record<string, CheckoutIntentRecord>>;
}

export type CheckoutIntentErrorCode =
  | 'INVALID_PROVIDER'
  | 'INVALID_CURRENCY'
  | 'INVALID_PRODUCT_SKU'
  | 'INVALID_AMOUNT_CENTS'
  | 'INVALID_QUANTITY'
  | 'INVALID_CREDITS_GRANTED'
  | 'INVALID_ORGANIZATION_ID'
  | 'INVALID_BUYER_ACCOUNT_ID'
  | 'INVALID_IDEMPOTENCY_KEY'
  | 'IDEMPOTENCY_KEY_CONFLICT'
  | 'CRYPTO_UNAVAILABLE';

export type CheckoutIntentResult =
  | {
      readonly ok: true;
      readonly status: 'CREATED' | 'REUSED_EXISTING_INTENT';
      readonly intent: CheckoutIntentRecord;
      readonly registry: CheckoutIntentRegistry;
    }
  | {
      readonly ok: false;
      readonly code: CheckoutIntentErrorCode;
      readonly message: string;
      readonly existingIntentId?: string;
    };

export type WebhookVerificationErrorCode =
  | 'MISSING_SECRET'
  | 'INVALID_NOW_EPOCH'
  | 'INVALID_TOLERANCE'
  | 'MISSING_SIGNATURE_HEADER'
  | 'MALFORMED_SIGNATURE_HEADER'
  | 'MISSING_TIMESTAMP'
  | 'INVALID_TIMESTAMP'
  | 'MISSING_V1_SIGNATURE'
  | 'MISSING_DATA_ID'
  | 'MISSING_REQUEST_ID'
  | 'INVALID_MANIFEST_FIELD'
  | 'TIMESTAMP_OUT_OF_TOLERANCE'
  | 'SIGNATURE_MISMATCH'
  | 'CRYPTO_UNAVAILABLE';

export type WebhookSignatureVerificationResult =
  | {
      readonly ok: true;
      readonly provider: PaymentProvider;
      readonly timestampSec: number;
      readonly skewSec: number;
      readonly matchedSignatureIndex: number;
      readonly manifest?: string;
    }
  | {
      readonly ok: false;
      readonly provider: PaymentProvider;
      readonly code: WebhookVerificationErrorCode;
      readonly message: string;
      readonly timestampSec?: number;
      readonly skewSec?: number;
    };

export interface MercadoPagoWebhookVerificationParams {
  readonly dataId: string;
  readonly requestId: string;
  readonly xSignatureHeader: string;
}

export interface CanonicalPaymentWebhookEvent {
  readonly provider: PaymentProvider;
  readonly providerEventId: string;
  readonly eventType: CanonicalPaymentEventType;
  readonly occurredAtEpochSec: number;
  readonly organizationId: string;
  readonly buyerAccountId: string;
  readonly paymentIntentId: string;
  readonly productSku: CheckoutProductSku;
  readonly currency: PaymentCurrency;
  readonly amountCents: number;
  readonly subscriptionId?: string;
  readonly creditsGranted?: number;
  readonly courseId?: string;
  readonly invoiceCycleKey?: string;
  readonly reason?: string;
}

export interface ReconciliationAction {
  readonly actionId: string;
  readonly type: ReconciliationActionType;
  readonly provider: PaymentProvider;
  readonly providerEventId: string;
  readonly organizationId: string;
  readonly buyerAccountId: string;
  readonly paymentIntentId: string;
  readonly productSku: CheckoutProductSku;
  readonly currency: PaymentCurrency;
  readonly amountCents: number;
  readonly occurredAtEpochSec: number;
  readonly subscriptionId?: string;
  readonly invoiceCycleKey?: string;
  readonly creditsGranted?: number;
  readonly courseId?: string;
  readonly nfseIdempotencyKey?: string;
  readonly reason?: string;
}

export interface ProcessedWebhookEventRecord {
  readonly providerEventKey: string;
  readonly provider: PaymentProvider;
  readonly providerEventId: string;
  readonly eventType: CanonicalPaymentEventType;
  readonly paymentIntentId: string;
  readonly occurredAtEpochSec: number;
  readonly outcome: 'PROCESSED' | 'OUT_OF_ORDER_IGNORED';
  readonly emittedActionTypes: readonly ReconciliationActionType[];
}

export interface PaymentIntentLedgerRecord {
  readonly providerPaymentKey: string;
  readonly provider: PaymentProvider;
  readonly paymentIntentId: string;
  readonly organizationId: string;
  readonly buyerAccountId: string;
  readonly productSku: CheckoutProductSku;
  readonly currency: PaymentCurrency;
  readonly amountCents: number;
  readonly status: PaymentRecordStatus;
  readonly fulfillmentDispatched: boolean;
  readonly nfseQueued: boolean;
  readonly lastEventType: CanonicalPaymentEventType;
  readonly lastOccurredAtEpochSec: number;
  readonly subscriptionId?: string;
  readonly creditsGranted?: number;
  readonly courseId?: string;
  readonly disputeOrRefundReason?: string;
}

export interface SubscriptionLedgerRecord {
  readonly providerSubscriptionKey: string;
  readonly subscriptionId: string;
  readonly provider: PaymentProvider;
  readonly organizationId: string;
  readonly buyerAccountId: string;
  readonly planSku: SubscriptionProductSku;
  readonly status: SubscriptionStatus;
  readonly renewalCount: number;
  readonly lastActivatedAtEpochSec: number;
  readonly lastTransitionAtEpochSec: number;
  readonly lastPaymentIntentId: string;
  readonly lastInvoiceCycleKey?: string;
}

export interface CourseEnrollmentRecord {
  readonly enrollmentKey: string;
  readonly organizationId: string;
  readonly buyerAccountId: string;
  readonly courseId: string;
  readonly provider: PaymentProvider;
  readonly paymentIntentId: string;
  readonly status: CourseEnrollmentStatus;
  readonly updatedAtEpochSec: number;
}

export interface NfseQueueRecord {
  readonly nfseIdempotencyKey: string;
  readonly provider: PaymentProvider;
  readonly providerEventId: string;
  readonly paymentIntentId: string;
  readonly organizationId: string;
  readonly buyerAccountId: string;
  readonly productSku: CheckoutProductSku;
  readonly amountCents: number;
  readonly currency: PaymentCurrency;
  readonly queuedAtEpochSec: number;
}

export interface LedgerAuditEntry {
  readonly sequence: number;
  readonly providerEventKey: string;
  readonly provider: PaymentProvider;
  readonly providerEventId: string;
  readonly eventType: CanonicalPaymentEventType;
  readonly paymentIntentId: string;
  readonly outcome: 'PROCESSED' | 'OUT_OF_ORDER_IGNORED';
  readonly occurredAtEpochSec: number;
  readonly summary: string;
  readonly emittedActionTypes: readonly ReconciliationActionType[];
}

export interface PaymentLedgerState {
  readonly processedEvents: Readonly<Record<string, ProcessedWebhookEventRecord>>;
  readonly payments: Readonly<Record<string, PaymentIntentLedgerRecord>>;
  readonly subscriptions: Readonly<Record<string, SubscriptionLedgerRecord>>;
  readonly creditBalancesByOrg: Readonly<Record<string, number>>;
  readonly heldCreditsByOrg: Readonly<Record<string, number>>;
  readonly courseEnrollments: Readonly<Record<string, CourseEnrollmentRecord>>;
  readonly nfseQueue: Readonly<Record<string, NfseQueueRecord>>;
  readonly auditTrail: readonly LedgerAuditEntry[];
}

export type WebhookProcessOutcome =
  | 'PROCESSED'
  | 'IDEMPOTENT_DUPLICATE_IGNORED'
  | 'OUT_OF_ORDER_IGNORED'
  | 'INVALID_EVENT_REJECTED';

export type WebhookEventValidationErrorCode =
  | 'INVALID_PROVIDER'
  | 'INVALID_EVENT_ID'
  | 'INVALID_EVENT_TYPE'
  | 'INVALID_OCCURRED_AT'
  | 'INVALID_ORGANIZATION_ID'
  | 'INVALID_BUYER_ACCOUNT_ID'
  | 'INVALID_PAYMENT_INTENT_ID'
  | 'INVALID_PRODUCT_SKU'
  | 'INVALID_CURRENCY'
  | 'INVALID_AMOUNT_CENTS'
  | 'INVALID_CREDITS_GRANTED'
  | 'INCOMPATIBLE_EVENT_SKU';

export interface WebhookProcessResult {
  readonly ok: boolean;
  readonly outcome: WebhookProcessOutcome;
  readonly providerEventKey: string;
  readonly nextState: PaymentLedgerState;
  readonly reconciliationActions: readonly ReconciliationAction[];
  readonly message: string;
  readonly errorCode?: WebhookEventValidationErrorCode;
}

const IDEMPOTENCY_KEY_REGEX = /^[A-Za-z0-9:._-]{8,128}$/;
const DIGITS_ONLY_REGEX = /^\d+$/;
const FORBIDDEN_MANIFEST_CHARS_REGEX = /[;\r\n]/;

function formatUnknownError(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  return String(err);
}

function isPaymentProvider(value: unknown): value is PaymentProvider {
  return value === 'stripe' || value === 'mercado_pago';
}

function isPaymentCurrency(value: unknown): value is PaymentCurrency {
  return value === 'BRL' || value === 'USD';
}

function isCheckoutProductSku(value: unknown): value is CheckoutProductSku {
  return (
    value === 'plan_pro_monthly' ||
    value === 'plan_pro_annual' ||
    value === 'plan_enterprise' ||
    value === 'credits_pack' ||
    value === 'course_corporate_ai'
  );
}

function isSubscriptionProductSku(value: CheckoutProductSku): value is SubscriptionProductSku {
  return (
    value === 'plan_pro_monthly' ||
    value === 'plan_pro_annual' ||
    value === 'plan_enterprise'
  );
}

function isCanonicalPaymentEventType(value: unknown): value is CanonicalPaymentEventType {
  return (
    value === 'payment.succeeded' ||
    value === 'payment.failed' ||
    value === 'subscription.renewed' ||
    value === 'subscription.canceled' ||
    value === 'payment.refunded' ||
    value === 'chargeback.opened'
  );
}

function isPositiveSafeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function isNonNegativeSafeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export async function sha256Hex(payload: string): Promise<string> {
  return sha256HexFromText(payload);
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  return coreHmacSha256Hex(secret, message);
}

export function constantTimeEqualBytes(left: Uint8Array, right: Uint8Array): boolean {
  return coreConstantTimeEqualBytes(left, right);
}

export function constantTimeEqualHex(candidateHex: string, expectedHex: string): boolean {
  if (candidateHex.length === 0 || expectedHex.length === 0) {
    return false;
  }
  try {
    const candidateBytes = hexToBytes(candidateHex);
    const expectedBytes = hexToBytes(expectedHex);
    return coreConstantTimeEqualBytes(candidateBytes, expectedBytes);
  } catch (_err: unknown) {
    return false;
  }
}

export function buildProviderEventKey(provider: PaymentProvider, providerEventId: string): string {
  return `${provider}::${providerEventId.trim()}`;
}

export function buildProviderPaymentKey(provider: PaymentProvider, paymentIntentId: string): string {
  return `${provider}::${paymentIntentId.trim()}`;
}

export function buildProviderSubscriptionKey(
  provider: PaymentProvider,
  subscriptionId: string,
): string {
  return `${provider}::${subscriptionId.trim()}`;
}

export function buildCourseEnrollmentKey(
  organizationId: string,
  buyerAccountId: string,
  courseId: string,
): string {
  return `${organizationId.trim()}::${buyerAccountId.trim()}::${courseId.trim()}`;
}

export function buildMercadoPagoManifest(
  dataId: string,
  requestId: string,
  tsSec: number,
): string {
  return `id:${dataId};request-id:${requestId};ts:${tsSec};`;
}

export function createEmptyCheckoutIntentRegistry(): CheckoutIntentRegistry {
  return { byIdempotencyKey: {} };
}

export async function createIdempotentCheckoutIntent(
  input: CheckoutIntentInput,
  existingRegistry?: CheckoutIntentRegistry,
): Promise<CheckoutIntentResult> {
  if (!isPaymentProvider(input.provider)) {
    return {
      ok: false,
      code: 'INVALID_PROVIDER',
      message: 'Provider must be "stripe" or "mercado_pago".',
    };
  }
  if (!isPaymentCurrency(input.currency)) {
    return {
      ok: false,
      code: 'INVALID_CURRENCY',
      message: 'Currency must be "BRL" or "USD".',
    };
  }
  if (!isCheckoutProductSku(input.productSku)) {
    return {
      ok: false,
      code: 'INVALID_PRODUCT_SKU',
      message: 'Unsupported product SKU for checkout intent.',
    };
  }

  const organizationId = typeof input.organizationId === 'string' ? input.organizationId.trim() : '';
  if (organizationId.length === 0) {
    return {
      ok: false,
      code: 'INVALID_ORGANIZATION_ID',
      message: 'organizationId must be a non-empty string.',
    };
  }

  const buyerAccountId = typeof input.buyerAccountId === 'string' ? input.buyerAccountId.trim() : '';
  if (buyerAccountId.length === 0) {
    return {
      ok: false,
      code: 'INVALID_BUYER_ACCOUNT_ID',
      message: 'buyerAccountId must be a non-empty string.',
    };
  }

  if (!isPositiveSafeInt(input.amountCents)) {
    return {
      ok: false,
      code: 'INVALID_AMOUNT_CENTS',
      message: 'amountCents must be a positive safe integer in cents (no floats, zero, or negative values).',
    };
  }

  const quantity = input.quantity ?? 1;
  if (!isPositiveSafeInt(quantity)) {
    return {
      ok: false,
      code: 'INVALID_QUANTITY',
      message: 'quantity must be a positive safe integer.',
    };
  }

  const totalAmountCents = input.amountCents * quantity;
  if (!isPositiveSafeInt(totalAmountCents)) {
    return {
      ok: false,
      code: 'INVALID_AMOUNT_CENTS',
      message: 'totalAmountCents exceeds safe integer bounds.',
    };
  }

  const productMeta = CHECKOUT_PRODUCT_CATALOG[input.productSku];
  let resolvedCreditsGranted: number | undefined;
  if (input.productSku === 'credits_pack') {
    const candidateCredits = input.creditsGranted ?? quantity * 100;
    if (!isPositiveSafeInt(candidateCredits)) {
      return {
        ok: false,
        code: 'INVALID_CREDITS_GRANTED',
        message: 'creditsGranted must be a positive safe integer for credits_pack.',
      };
    }
    resolvedCreditsGranted = candidateCredits;
  } else if (input.creditsGranted !== undefined) {
    return {
      ok: false,
      code: 'INVALID_CREDITS_GRANTED',
      message: 'creditsGranted is only valid for the credits_pack product.',
    };
  }

  let resolvedCourseId: string | undefined;
  if (input.productSku === 'course_corporate_ai') {
    const candidateCourse = input.courseId?.trim();
    resolvedCourseId =
      candidateCourse && candidateCourse.length > 0
        ? candidateCourse
        : (productMeta.defaultCourseId ?? 'course_corporate_ai');
  }

  const clientReferenceId = input.clientReferenceId?.trim();
  const normalizedClientRef =
    clientReferenceId && clientReferenceId.length > 0 ? clientReferenceId : undefined;

  let callerKey: string | undefined;
  if (input.idempotencyKey !== undefined) {
    const trimmedKey = input.idempotencyKey.trim();
    if (!IDEMPOTENCY_KEY_REGEX.test(trimmedKey)) {
      return {
        ok: false,
        code: 'INVALID_IDEMPOTENCY_KEY',
        message: 'idempotencyKey must be 8..128 ASCII chars matching [A-Za-z0-9:._-].',
      };
    }
    callerKey = trimmedKey;
  }

  const canonicalDescriptor = JSON.stringify({
    v: 1,
    provider: input.provider,
    organizationId,
    buyerAccountId,
    productSku: input.productSku,
    currency: input.currency,
    amountCents: input.amountCents,
    quantity,
    creditsGranted: resolvedCreditsGranted ?? null,
    courseId: resolvedCourseId ?? null,
    clientReferenceId: normalizedClientRef ?? null,
  });

  let payloadFingerprintSha256: string;
  let intentId: string;
  let idempotencyKey: string;
  try {
    payloadFingerprintSha256 = await sha256Hex(canonicalDescriptor);
    const providerTag = input.provider === 'stripe' ? 'str' : 'mp';
    idempotencyKey = callerKey ?? `ecbt_${providerTag}_${payloadFingerprintSha256.slice(0, 32)}`;
    const intentHash = await sha256Hex(`${idempotencyKey}:${payloadFingerprintSha256}`);
    intentId = `chk_${intentHash.slice(0, 24)}`;
  } catch (err: unknown) {
    return {
      ok: false,
      code: 'CRYPTO_UNAVAILABLE',
      message: formatUnknownError(err),
    };
  }

  const registry = existingRegistry ?? createEmptyCheckoutIntentRegistry();
  const existingIntent = registry.byIdempotencyKey[idempotencyKey];
  if (existingIntent !== undefined) {
    if (existingIntent.payloadFingerprintSha256 !== payloadFingerprintSha256) {
      return {
        ok: false,
        code: 'IDEMPOTENCY_KEY_CONFLICT',
        message: `Idempotency key "${idempotencyKey}" is already bound to a different checkout payload.`,
        existingIntentId: existingIntent.intentId,
      };
    }
    return {
      ok: true,
      status: 'REUSED_EXISTING_INTENT',
      intent: existingIntent,
      registry,
    };
  }

  const providerPayload: ProviderCheckoutPayload =
    input.provider === 'stripe'
      ? {
          provider: 'stripe',
          mode: productMeta.billingMode === 'subscription' ? 'subscription' : 'payment',
          currencyCode: input.currency.toLowerCase(),
          unitAmountCents: input.amountCents,
          quantity,
          totalAmountCents,
          idempotencyHeaderName: 'Idempotency-Key',
          idempotencyHeaderValue: idempotencyKey,
        }
      : {
          provider: 'mercado_pago',
          mode: productMeta.billingMode === 'subscription' ? 'preapproval' : 'preference',
          currencyCode: input.currency,
          unitAmountCents: input.amountCents,
          quantity,
          totalAmountCents,
          idempotencyHeaderName: 'X-Idempotency-Key',
          idempotencyHeaderValue: idempotencyKey,
        };

  const intent: CheckoutIntentRecord = {
    intentId,
    idempotencyKey,
    idempotencyKeySource: callerKey !== undefined ? 'caller_supplied' : 'deterministic',
    payloadFingerprintSha256,
    provider: input.provider,
    organizationId,
    buyerAccountId,
    productSku: input.productSku,
    billingMode: productMeta.billingMode,
    currency: input.currency,
    unitAmountCents: input.amountCents,
    quantity,
    totalAmountCents,
    ...(resolvedCreditsGranted !== undefined ? { creditsGranted: resolvedCreditsGranted } : {}),
    ...(resolvedCourseId !== undefined ? { courseId: resolvedCourseId } : {}),
    ...(normalizedClientRef !== undefined ? { clientReferenceId: normalizedClientRef } : {}),
    ...(input.createdAtIso !== undefined ? { createdAtIso: input.createdAtIso } : {}),
    providerPayload,
  };

  const nextRegistry: CheckoutIntentRegistry = {
    byIdempotencyKey: {
      ...registry.byIdempotencyKey,
      [idempotencyKey]: intent,
    },
  };

  return {
    ok: true,
    status: 'CREATED',
    intent,
    registry: nextRegistry,
  };
}

interface ParsedSignatureHeader {
  readonly ok: true;
  readonly timestampSec: number;
  readonly v1Signatures: readonly string[];
}

interface ParsedSignatureHeaderError {
  readonly ok: false;
  readonly code:
    | 'MISSING_SIGNATURE_HEADER'
    | 'MALFORMED_SIGNATURE_HEADER'
    | 'MISSING_TIMESTAMP'
    | 'INVALID_TIMESTAMP'
    | 'MISSING_V1_SIGNATURE';
  readonly message: string;
}

function parseTimestampedV1Header(
  headerValue: string,
  timestampKey: 't' | 'ts',
): ParsedSignatureHeader | ParsedSignatureHeaderError {
  const trimmed = headerValue.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      code: 'MISSING_SIGNATURE_HEADER',
      message: 'Webhook signature header is empty.',
    };
  }

  const segments = trimmed.split(',');
  let timestampRaw: string | null = null;
  const v1Signatures: string[] = [];

  for (let i = 0; i < segments.length; i += 1) {
    const rawSegment = segments[i];
    if (rawSegment === undefined) continue;
    const segment = rawSegment.trim();
    if (segment.length === 0) {
      return {
        ok: false,
        code: 'MALFORMED_SIGNATURE_HEADER',
        message: 'Signature header contains an empty segment.',
      };
    }

    const eqIdx = segment.indexOf('=');
    if (eqIdx <= 0 || eqIdx === segment.length - 1) {
      return {
        ok: false,
        code: 'MALFORMED_SIGNATURE_HEADER',
        message: 'Signature header segment must follow key=value syntax.',
      };
    }

    const key = segment.slice(0, eqIdx).trim();
    const val = segment.slice(eqIdx + 1).trim();
    if (key.length === 0 || val.length === 0) {
      return {
        ok: false,
        code: 'MALFORMED_SIGNATURE_HEADER',
        message: 'Signature header contains empty key or value.',
      };
    }

    if (key === timestampKey) {
      if (timestampRaw !== null && timestampRaw !== val) {
        return {
          ok: false,
          code: 'MALFORMED_SIGNATURE_HEADER',
          message: `Conflicting duplicate "${timestampKey}" timestamp values in signature header.`,
        };
      }
      timestampRaw = val;
    } else if (key === 'v1') {
      v1Signatures.push(val);
    }
  }

  if (timestampRaw === null) {
    return {
      ok: false,
      code: 'MISSING_TIMESTAMP',
      message: `Signature header is missing required "${timestampKey}" timestamp.`,
    };
  }

  if (!DIGITS_ONLY_REGEX.test(timestampRaw)) {
    return {
      ok: false,
      code: 'INVALID_TIMESTAMP',
      message: `Signature header timestamp "${timestampKey}" must be an unsigned integer epoch in seconds.`,
    };
  }

  const parsedTs = Number(timestampRaw);
  if (!Number.isSafeInteger(parsedTs) || parsedTs < 0) {
    return {
      ok: false,
      code: 'INVALID_TIMESTAMP',
      message: 'Parsed signature timestamp is outside safe integer range.',
    };
  }

  if (v1Signatures.length === 0) {
    return {
      ok: false,
      code: 'MISSING_V1_SIGNATURE',
      message: 'Signature header does not contain any v1 HMAC signature.',
    };
  }

  return {
    ok: true,
    timestampSec: parsedTs,
    v1Signatures,
  };
}

export async function signStripeWebhookHeader(
  rawBody: string,
  timestampSec: number,
  secret: string,
  additionalSecrets?: readonly string[],
): Promise<string> {
  if (!isNonNegativeSafeInt(timestampSec)) {
    throw new RangeError('INVALID_TIMESTAMP: timestampSec must be a non-negative safe integer.');
  }
  if (secret.length === 0) {
    throw new Error('MISSING_SECRET: Stripe webhook signing secret must be non-empty.');
  }

  const signedPayload = `${timestampSec}.${rawBody}`;
  const secretsToSign: string[] = [secret];
  if (additionalSecrets !== undefined) {
    for (let i = 0; i < additionalSecrets.length; i += 1) {
      const extra = additionalSecrets[i];
      if (extra !== undefined && extra.length > 0) {
        secretsToSign.push(extra);
      }
    }
  }

  const sigParts: string[] = [];
  for (let i = 0; i < secretsToSign.length; i += 1) {
    const currentSecret = secretsToSign[i];
    if (currentSecret === undefined) continue;
    const digestHex = await hmacSha256Hex(currentSecret, signedPayload);
    sigParts.push(`v1=${digestHex}`);
  }

  return `t=${timestampSec},${sigParts.join(',')}`;
}

export async function verifyStripeWebhookSignature(
  rawBody: string,
  stripeSignatureHeader: string,
  secret: string,
  nowEpochSec: number,
  toleranceSec: number = DEFAULT_WEBHOOK_TOLERANCE_SEC,
): Promise<WebhookSignatureVerificationResult> {
  if (secret.length === 0) {
    return {
      ok: false,
      provider: 'stripe',
      code: 'MISSING_SECRET',
      message: 'Stripe webhook secret is required.',
    };
  }
  if (typeof nowEpochSec !== 'number' || !Number.isFinite(nowEpochSec) || nowEpochSec <= 0) {
    return {
      ok: false,
      provider: 'stripe',
      code: 'INVALID_NOW_EPOCH',
      message: 'nowEpochSec must be a positive finite Unix epoch in seconds.',
    };
  }
  if (typeof toleranceSec !== 'number' || !Number.isFinite(toleranceSec) || toleranceSec < 0) {
    return {
      ok: false,
      provider: 'stripe',
      code: 'INVALID_TOLERANCE',
      message: 'toleranceSec must be a non-negative finite number of seconds.',
    };
  }

  const parsed = parseTimestampedV1Header(stripeSignatureHeader, 't');
  if (!parsed.ok) {
    return {
      ok: false,
      provider: 'stripe',
      code: parsed.code,
      message: parsed.message,
    };
  }

  const skewSec = nowEpochSec - parsed.timestampSec;
  if (Math.abs(skewSec) > toleranceSec) {
    return {
      ok: false,
      provider: 'stripe',
      code: 'TIMESTAMP_OUT_OF_TOLERANCE',
      message: `Stripe webhook timestamp skew (${skewSec}s) exceeds tolerance (${toleranceSec}s).`,
      timestampSec: parsed.timestampSec,
      skewSec,
    };
  }

  let expectedHex: string;
  try {
    expectedHex = await hmacSha256Hex(secret, `${parsed.timestampSec}.${rawBody}`);
  } catch (err: unknown) {
    return {
      ok: false,
      provider: 'stripe',
      code: 'CRYPTO_UNAVAILABLE',
      message: formatUnknownError(err),
      timestampSec: parsed.timestampSec,
      skewSec,
    };
  }

  let matchedIndex = -1;
  for (let i = 0; i < parsed.v1Signatures.length; i += 1) {
    const candidate = parsed.v1Signatures[i];
    if (candidate === undefined) continue;
    const isMatch = constantTimeEqualHex(candidate, expectedHex);
    if (isMatch && matchedIndex === -1) {
      matchedIndex = i;
    }
  }

  if (matchedIndex === -1) {
    return {
      ok: false,
      provider: 'stripe',
      code: 'SIGNATURE_MISMATCH',
      message: 'Stripe HMAC-SHA256 signature verification failed.',
      timestampSec: parsed.timestampSec,
      skewSec,
    };
  }

  return {
    ok: true,
    provider: 'stripe',
    timestampSec: parsed.timestampSec,
    skewSec,
    matchedSignatureIndex: matchedIndex,
  };
}

export async function signMercadoPagoWebhookHeader(
  dataId: string,
  requestId: string,
  tsSec: number,
  secret: string,
): Promise<string> {
  const trimmedDataId = dataId.trim();
  const trimmedRequestId = requestId.trim();
  if (trimmedDataId.length === 0) {
    throw new Error('MISSING_DATA_ID: Mercado Pago dataId must be non-empty.');
  }
  if (trimmedRequestId.length === 0) {
    throw new Error('MISSING_REQUEST_ID: Mercado Pago requestId must be non-empty.');
  }
  if (
    FORBIDDEN_MANIFEST_CHARS_REGEX.test(trimmedDataId) ||
    FORBIDDEN_MANIFEST_CHARS_REGEX.test(trimmedRequestId)
  ) {
    throw new Error('INVALID_MANIFEST_FIELD: dataId and requestId must not contain ";", CR, or LF.');
  }
  if (!isNonNegativeSafeInt(tsSec)) {
    throw new RangeError('INVALID_TIMESTAMP: tsSec must be a non-negative safe integer.');
  }
  if (secret.length === 0) {
    throw new Error('MISSING_SECRET: Mercado Pago webhook signing secret must be non-empty.');
  }

  const manifest = buildMercadoPagoManifest(trimmedDataId, trimmedRequestId, tsSec);
  const signatureHex = await hmacSha256Hex(secret, manifest);
  return `ts=${tsSec},v1=${signatureHex}`;
}

export async function verifyMercadoPagoWebhookSignature(
  params: MercadoPagoWebhookVerificationParams,
  secret: string,
  nowEpochSec: number,
  toleranceSec: number = DEFAULT_WEBHOOK_TOLERANCE_SEC,
): Promise<WebhookSignatureVerificationResult> {
  if (secret.length === 0) {
    return {
      ok: false,
      provider: 'mercado_pago',
      code: 'MISSING_SECRET',
      message: 'Mercado Pago webhook secret is required.',
    };
  }
  if (typeof nowEpochSec !== 'number' || !Number.isFinite(nowEpochSec) || nowEpochSec <= 0) {
    return {
      ok: false,
      provider: 'mercado_pago',
      code: 'INVALID_NOW_EPOCH',
      message: 'nowEpochSec must be a positive finite Unix epoch in seconds.',
    };
  }
  if (typeof toleranceSec !== 'number' || !Number.isFinite(toleranceSec) || toleranceSec < 0) {
    return {
      ok: false,
      provider: 'mercado_pago',
      code: 'INVALID_TOLERANCE',
      message: 'toleranceSec must be a non-negative finite number of seconds.',
    };
  }

  const dataId = params.dataId.trim();
  const requestId = params.requestId.trim();
  if (dataId.length === 0) {
    return {
      ok: false,
      provider: 'mercado_pago',
      code: 'MISSING_DATA_ID',
      message: 'Mercado Pago dataId is required.',
    };
  }
  if (requestId.length === 0) {
    return {
      ok: false,
      provider: 'mercado_pago',
      code: 'MISSING_REQUEST_ID',
      message: 'Mercado Pago requestId is required.',
    };
  }
  if (
    FORBIDDEN_MANIFEST_CHARS_REGEX.test(dataId) ||
    FORBIDDEN_MANIFEST_CHARS_REGEX.test(requestId)
  ) {
    return {
      ok: false,
      provider: 'mercado_pago',
      code: 'INVALID_MANIFEST_FIELD',
      message: 'Mercado Pago dataId and requestId must not contain ";", CR, or LF.',
    };
  }

  const parsed = parseTimestampedV1Header(params.xSignatureHeader, 'ts');
  if (!parsed.ok) {
    return {
      ok: false,
      provider: 'mercado_pago',
      code: parsed.code,
      message: parsed.message,
    };
  }

  const skewSec = nowEpochSec - parsed.timestampSec;
  if (Math.abs(skewSec) > toleranceSec) {
    return {
      ok: false,
      provider: 'mercado_pago',
      code: 'TIMESTAMP_OUT_OF_TOLERANCE',
      message: `Mercado Pago webhook timestamp skew (${skewSec}s) exceeds tolerance (${toleranceSec}s).`,
      timestampSec: parsed.timestampSec,
      skewSec,
    };
  }

  const manifest = buildMercadoPagoManifest(dataId, requestId, parsed.timestampSec);
  let expectedHex: string;
  try {
    expectedHex = await hmacSha256Hex(secret, manifest);
  } catch (err: unknown) {
    return {
      ok: false,
      provider: 'mercado_pago',
      code: 'CRYPTO_UNAVAILABLE',
      message: formatUnknownError(err),
      timestampSec: parsed.timestampSec,
      skewSec,
    };
  }

  let matchedIndex = -1;
  for (let i = 0; i < parsed.v1Signatures.length; i += 1) {
    const candidate = parsed.v1Signatures[i];
    if (candidate === undefined) continue;
    const isMatch = constantTimeEqualHex(candidate, expectedHex);
    if (isMatch && matchedIndex === -1) {
      matchedIndex = i;
    }
  }

  if (matchedIndex === -1) {
    return {
      ok: false,
      provider: 'mercado_pago',
      code: 'SIGNATURE_MISMATCH',
      message: 'Mercado Pago HMAC-SHA256 signature verification failed.',
      timestampSec: parsed.timestampSec,
      skewSec,
    };
  }

  return {
    ok: true,
    provider: 'mercado_pago',
    timestampSec: parsed.timestampSec,
    skewSec,
    matchedSignatureIndex: matchedIndex,
    manifest,
  };
}

export function createEmptyPaymentLedgerState(): PaymentLedgerState {
  return {
    processedEvents: {},
    payments: {},
    subscriptions: {},
    creditBalancesByOrg: {},
    heldCreditsByOrg: {},
    courseEnrollments: {},
    nfseQueue: {},
    auditTrail: [],
  };
}

function validateCanonicalEvent(
  event: CanonicalPaymentWebhookEvent,
): { readonly valid: true } | { readonly valid: false; readonly code: WebhookEventValidationErrorCode; readonly message: string } {
  if (!isPaymentProvider(event.provider)) {
    return { valid: false, code: 'INVALID_PROVIDER', message: 'Invalid payment provider.' };
  }
  if (typeof event.providerEventId !== 'string' || event.providerEventId.trim().length === 0) {
    return { valid: false, code: 'INVALID_EVENT_ID', message: 'providerEventId must be non-empty.' };
  }
  if (!isCanonicalPaymentEventType(event.eventType)) {
    return { valid: false, code: 'INVALID_EVENT_TYPE', message: 'Unsupported canonical event type.' };
  }
  if (
    typeof event.occurredAtEpochSec !== 'number' ||
    !Number.isFinite(event.occurredAtEpochSec) ||
    event.occurredAtEpochSec <= 0
  ) {
    return {
      valid: false,
      code: 'INVALID_OCCURRED_AT',
      message: 'occurredAtEpochSec must be a positive finite timestamp.',
    };
  }
  if (typeof event.organizationId !== 'string' || event.organizationId.trim().length === 0) {
    return {
      valid: false,
      code: 'INVALID_ORGANIZATION_ID',
      message: 'organizationId must be non-empty.',
    };
  }
  if (typeof event.buyerAccountId !== 'string' || event.buyerAccountId.trim().length === 0) {
    return {
      valid: false,
      code: 'INVALID_BUYER_ACCOUNT_ID',
      message: 'buyerAccountId must be non-empty.',
    };
  }
  if (typeof event.paymentIntentId !== 'string' || event.paymentIntentId.trim().length === 0) {
    return {
      valid: false,
      code: 'INVALID_PAYMENT_INTENT_ID',
      message: 'paymentIntentId must be non-empty.',
    };
  }
  if (!isCheckoutProductSku(event.productSku)) {
    return { valid: false, code: 'INVALID_PRODUCT_SKU', message: 'Unsupported product SKU.' };
  }
  if (!isPaymentCurrency(event.currency)) {
    return { valid: false, code: 'INVALID_CURRENCY', message: 'Currency must be BRL or USD.' };
  }

  if (event.eventType === 'subscription.canceled') {
    if (!isNonNegativeSafeInt(event.amountCents)) {
      return {
        valid: false,
        code: 'INVALID_AMOUNT_CENTS',
        message: 'amountCents for subscription.canceled must be a non-negative safe integer.',
      };
    }
  } else if (!isPositiveSafeInt(event.amountCents)) {
    return {
      valid: false,
      code: 'INVALID_AMOUNT_CENTS',
      message: 'amountCents must be a positive safe integer in cents.',
    };
  }

  if (
    (event.eventType === 'subscription.renewed' || event.eventType === 'subscription.canceled') &&
    !isSubscriptionProductSku(event.productSku)
  ) {
    return {
      valid: false,
      code: 'INCOMPATIBLE_EVENT_SKU',
      message: `Event "${event.eventType}" requires a subscription product SKU.`,
    };
  }

  if (event.creditsGranted !== undefined) {
    if (event.productSku !== 'credits_pack' || !isPositiveSafeInt(event.creditsGranted)) {
      return {
        valid: false,
        code: 'INVALID_CREDITS_GRANTED',
        message: 'creditsGranted must be a positive safe integer on credits_pack events.',
      };
    }
  }

  return { valid: true };
}

function buildReconciliationAction(
  event: CanonicalPaymentWebhookEvent,
  type: ReconciliationActionType,
  extras?: {
    readonly subscriptionId?: string;
    readonly invoiceCycleKey?: string;
    readonly creditsGranted?: number;
    readonly courseId?: string;
    readonly nfseIdempotencyKey?: string;
    readonly reason?: string;
  },
): ReconciliationAction {
  return {
    actionId: `${event.provider}::${event.providerEventId.trim()}::${type}`,
    type,
    provider: event.provider,
    providerEventId: event.providerEventId.trim(),
    organizationId: event.organizationId.trim(),
    buyerAccountId: event.buyerAccountId.trim(),
    paymentIntentId: event.paymentIntentId.trim(),
    productSku: event.productSku,
    currency: event.currency,
    amountCents: event.amountCents,
    occurredAtEpochSec: event.occurredAtEpochSec,
    ...(extras?.subscriptionId !== undefined ? { subscriptionId: extras.subscriptionId } : {}),
    ...(extras?.invoiceCycleKey !== undefined ? { invoiceCycleKey: extras.invoiceCycleKey } : {}),
    ...(extras?.creditsGranted !== undefined ? { creditsGranted: extras.creditsGranted } : {}),
    ...(extras?.courseId !== undefined ? { courseId: extras.courseId } : {}),
    ...(extras?.nfseIdempotencyKey !== undefined
      ? { nfseIdempotencyKey: extras.nfseIdempotencyKey }
      : {}),
    ...(extras?.reason !== undefined ? { reason: extras.reason } : {}),
  };
}

function recordOutOfOrderIgnored(
  ledgerState: PaymentLedgerState,
  event: CanonicalPaymentWebhookEvent,
  providerEventKey: string,
  reasonMessage: string,
): WebhookProcessResult {
  const processedRecord: ProcessedWebhookEventRecord = {
    providerEventKey,
    provider: event.provider,
    providerEventId: event.providerEventId.trim(),
    eventType: event.eventType,
    paymentIntentId: event.paymentIntentId.trim(),
    occurredAtEpochSec: event.occurredAtEpochSec,
    outcome: 'OUT_OF_ORDER_IGNORED',
    emittedActionTypes: [],
  };

  const auditEntry: LedgerAuditEntry = {
    sequence: ledgerState.auditTrail.length + 1,
    providerEventKey,
    provider: event.provider,
    providerEventId: event.providerEventId.trim(),
    eventType: event.eventType,
    paymentIntentId: event.paymentIntentId.trim(),
    outcome: 'OUT_OF_ORDER_IGNORED',
    occurredAtEpochSec: event.occurredAtEpochSec,
    summary: reasonMessage,
    emittedActionTypes: [],
  };

  const nextState: PaymentLedgerState = {
    ...ledgerState,
    processedEvents: {
      ...ledgerState.processedEvents,
      [providerEventKey]: processedRecord,
    },
    auditTrail: [...ledgerState.auditTrail, auditEntry],
  };

  return {
    ok: true,
    outcome: 'OUT_OF_ORDER_IGNORED',
    providerEventKey,
    nextState,
    reconciliationActions: [],
    message: reasonMessage,
  };
}

function resolveCreditsForPack(event: CanonicalPaymentWebhookEvent): number {
  if (event.creditsGranted !== undefined) {
    return event.creditsGranted;
  }
  return Math.max(1, Math.floor(event.amountCents / 100));
}

function resolveCourseId(event: CanonicalPaymentWebhookEvent): string {
  const trimmed = event.courseId?.trim();
  if (trimmed && trimmed.length > 0) {
    return trimmed;
  }
  return CHECKOUT_PRODUCT_CATALOG.course_corporate_ai.defaultCourseId ?? 'course_corporate_ai';
}

function resolveSubscriptionId(event: CanonicalPaymentWebhookEvent): string {
  const trimmed = event.subscriptionId?.trim();
  if (trimmed && trimmed.length > 0) {
    return trimmed;
  }
  return `sub_${event.paymentIntentId.trim()}`;
}

export function processPaymentWebhookEvent(
  ledgerState: PaymentLedgerState,
  event: CanonicalPaymentWebhookEvent,
): WebhookProcessResult {
  const validation = validateCanonicalEvent(event);
  if (!validation.valid) {
    const safeKey =
      isPaymentProvider(event.provider) && typeof event.providerEventId === 'string'
        ? buildProviderEventKey(event.provider, event.providerEventId)
        : 'invalid::unknown';
    return {
      ok: false,
      outcome: 'INVALID_EVENT_REJECTED',
      providerEventKey: safeKey,
      nextState: ledgerState,
      reconciliationActions: [],
      message: validation.message,
      errorCode: validation.code,
    };
  }

  const organizationId = event.organizationId.trim();
  const buyerAccountId = event.buyerAccountId.trim();
  const paymentIntentId = event.paymentIntentId.trim();
  const providerEventId = event.providerEventId.trim();
  const providerEventKey = buildProviderEventKey(event.provider, providerEventId);
  const providerPaymentKey = buildProviderPaymentKey(event.provider, paymentIntentId);

  // Strict idempotency check by (provider, providerEventId): return exact prior state unchanged.
  const duplicateRecord = ledgerState.processedEvents[providerEventKey];
  if (duplicateRecord !== undefined) {
    return {
      ok: true,
      outcome: 'IDEMPOTENT_DUPLICATE_IGNORED',
      providerEventKey,
      nextState: ledgerState,
      reconciliationActions: [],
      message: `Duplicate webhook (${providerEventKey}) ignored idempotently without state mutation.`,
    };
  }

  const existingPayment = ledgerState.payments[providerPaymentKey];
  const actions: ReconciliationAction[] = [];

  let nextPayments = ledgerState.payments;
  let nextSubscriptions = ledgerState.subscriptions;
  let nextCreditBalances = ledgerState.creditBalancesByOrg;
  let nextHeldCredits = ledgerState.heldCreditsByOrg;
  let nextEnrollments = ledgerState.courseEnrollments;
  let nextNfseQueue = ledgerState.nfseQueue;
  let summary = '';

  if (event.eventType === 'payment.succeeded' || event.eventType === 'subscription.renewed') {
    if (
      existingPayment !== undefined &&
      (existingPayment.status === 'paid' ||
        existingPayment.status === 'refunded' ||
        existingPayment.status === 'chargeback_hold')
    ) {
      return recordOutOfOrderIgnored(
        ledgerState,
        event,
        providerEventKey,
        `Payment ${providerPaymentKey} is already in terminal/settled state "${existingPayment.status}"; ignoring ${event.eventType}.`,
      );
    }

    const nfseIdempotencyKey = `nfse::${providerPaymentKey}`;
    const alreadyHasNfse = ledgerState.nfseQueue[nfseIdempotencyKey] !== undefined;

    let subIdForPayment: string | undefined;
    let creditsForPayment: number | undefined;
    let courseIdForPayment: string | undefined;

    if (isSubscriptionProductSku(event.productSku)) {
      const subscriptionId = resolveSubscriptionId(event);
      const providerSubscriptionKey = buildProviderSubscriptionKey(event.provider, subscriptionId);
      const existingSub = ledgerState.subscriptions[providerSubscriptionKey];

      if (existingSub !== undefined && existingSub.status === 'chargeback_hold') {
        return recordOutOfOrderIgnored(
          ledgerState,
          event,
          providerEventKey,
          `Subscription ${providerSubscriptionKey} is under chargeback_hold; ignoring ${event.eventType}.`,
        );
      }

      if (
        event.eventType === 'subscription.renewed' &&
        existingSub !== undefined &&
        event.occurredAtEpochSec < existingSub.lastActivatedAtEpochSec
      ) {
        return recordOutOfOrderIgnored(
          ledgerState,
          event,
          providerEventKey,
          `Stale subscription.renewed (${event.occurredAtEpochSec}) older than last activation (${existingSub.lastActivatedAtEpochSec}).`,
        );
      }

      const nextRenewalCount =
        event.eventType === 'subscription.renewed'
          ? (existingSub?.renewalCount ?? 0) + 1
          : (existingSub?.renewalCount ?? 0);

      const updatedSub: SubscriptionLedgerRecord = {
        providerSubscriptionKey,
        subscriptionId,
        provider: event.provider,
        organizationId,
        buyerAccountId,
        planSku: event.productSku,
        status: 'active',
        renewalCount: nextRenewalCount,
        lastActivatedAtEpochSec: Math.max(
          event.occurredAtEpochSec,
          existingSub?.lastActivatedAtEpochSec ?? 0,
        ),
        lastTransitionAtEpochSec: event.occurredAtEpochSec,
        lastPaymentIntentId: paymentIntentId,
        ...(event.invoiceCycleKey !== undefined
          ? { lastInvoiceCycleKey: event.invoiceCycleKey }
          : existingSub?.lastInvoiceCycleKey !== undefined
            ? { lastInvoiceCycleKey: existingSub.lastInvoiceCycleKey }
            : {}),
      };

      nextSubscriptions = {
        ...ledgerState.subscriptions,
        [providerSubscriptionKey]: updatedSub,
      };
      subIdForPayment = subscriptionId;

      actions.push(
        buildReconciliationAction(event, 'ACTIVATE_SUBSCRIPTION', {
          subscriptionId,
          ...(event.invoiceCycleKey !== undefined
            ? { invoiceCycleKey: event.invoiceCycleKey }
            : {}),
        }),
      );
      summary =
        event.eventType === 'subscription.renewed'
          ? `Subscription ${subscriptionId} renewed (${event.productSku}) and NFS-e queued.`
          : `Subscription ${subscriptionId} activated (${event.productSku}) and NFS-e queued.`;
    } else if (event.productSku === 'credits_pack') {
      const credits = resolveCreditsForPack(event);
      creditsForPayment = credits;
      const previousBalance = ledgerState.creditBalancesByOrg[organizationId] ?? 0;
      nextCreditBalances = {
        ...ledgerState.creditBalancesByOrg,
        [organizationId]: previousBalance + credits,
      };

      actions.push(
        buildReconciliationAction(event, 'GRANT_CREDITS', {
          creditsGranted: credits,
        }),
      );
      summary = `Granted ${credits} credits to org ${organizationId} and queued NFS-e.`;
    } else {
      const courseId = resolveCourseId(event);
      courseIdForPayment = courseId;
      const enrollmentKey = buildCourseEnrollmentKey(organizationId, buyerAccountId, courseId);
      const updatedEnrollment: CourseEnrollmentRecord = {
        enrollmentKey,
        organizationId,
        buyerAccountId,
        courseId,
        provider: event.provider,
        paymentIntentId,
        status: 'enrolled',
        updatedAtEpochSec: event.occurredAtEpochSec,
      };
      nextEnrollments = {
        ...ledgerState.courseEnrollments,
        [enrollmentKey]: updatedEnrollment,
      };

      actions.push(
        buildReconciliationAction(event, 'ENROLL_COURSE', {
          courseId,
        }),
      );
      summary = `Enrolled account ${buyerAccountId} in course ${courseId} and queued NFS-e.`;
    }

    if (!alreadyHasNfse) {
      const nfseRecord: NfseQueueRecord = {
        nfseIdempotencyKey,
        provider: event.provider,
        providerEventId,
        paymentIntentId,
        organizationId,
        buyerAccountId,
        productSku: event.productSku,
        amountCents: event.amountCents,
        currency: event.currency,
        queuedAtEpochSec: event.occurredAtEpochSec,
      };
      nextNfseQueue = {
        ...ledgerState.nfseQueue,
        [nfseIdempotencyKey]: nfseRecord,
      };
      actions.push(
        buildReconciliationAction(event, 'QUEUE_NFSE_ISSUE', {
          nfseIdempotencyKey,
        }),
      );
    }

    const updatedPayment: PaymentIntentLedgerRecord = {
      providerPaymentKey,
      provider: event.provider,
      paymentIntentId,
      organizationId,
      buyerAccountId,
      productSku: event.productSku,
      currency: event.currency,
      amountCents: event.amountCents,
      status: 'paid',
      fulfillmentDispatched: true,
      nfseQueued: true,
      lastEventType: event.eventType,
      lastOccurredAtEpochSec: event.occurredAtEpochSec,
      ...(subIdForPayment !== undefined ? { subscriptionId: subIdForPayment } : {}),
      ...(creditsForPayment !== undefined ? { creditsGranted: creditsForPayment } : {}),
      ...(courseIdForPayment !== undefined ? { courseId: courseIdForPayment } : {}),
    };

    nextPayments = {
      ...ledgerState.payments,
      [providerPaymentKey]: updatedPayment,
    };
  } else if (event.eventType === 'payment.failed') {
    if (
      existingPayment !== undefined &&
      (existingPayment.status === 'paid' ||
        existingPayment.status === 'refunded' ||
        existingPayment.status === 'chargeback_hold')
    ) {
      return recordOutOfOrderIgnored(
        ledgerState,
        event,
        providerEventKey,
        `Delayed payment.failed ignored because payment ${providerPaymentKey} is already "${existingPayment.status}".`,
      );
    }

    if (isSubscriptionProductSku(event.productSku)) {
      const subscriptionId = resolveSubscriptionId(event);
      const providerSubscriptionKey = buildProviderSubscriptionKey(event.provider, subscriptionId);
      const existingSub = ledgerState.subscriptions[providerSubscriptionKey];
      if (
        existingSub !== undefined &&
        existingSub.status === 'active' &&
        event.occurredAtEpochSec <= existingSub.lastActivatedAtEpochSec
      ) {
        return recordOutOfOrderIgnored(
          ledgerState,
          event,
          providerEventKey,
          `Delayed payment.failed (${event.occurredAtEpochSec}) ignored to protect active subscription ${providerSubscriptionKey}.`,
        );
      }
    }

    const failedPayment: PaymentIntentLedgerRecord = {
      providerPaymentKey,
      provider: event.provider,
      paymentIntentId,
      organizationId,
      buyerAccountId,
      productSku: event.productSku,
      currency: event.currency,
      amountCents: event.amountCents,
      status: 'failed',
      fulfillmentDispatched: existingPayment?.fulfillmentDispatched ?? false,
      nfseQueued: existingPayment?.nfseQueued ?? false,
      lastEventType: event.eventType,
      lastOccurredAtEpochSec: event.occurredAtEpochSec,
      ...(event.subscriptionId !== undefined ? { subscriptionId: event.subscriptionId.trim() } : {}),
      ...(event.reason !== undefined ? { disputeOrRefundReason: event.reason } : {}),
    };

    nextPayments = {
      ...ledgerState.payments,
      [providerPaymentKey]: failedPayment,
    };
    summary = `Recorded payment.failed for ${providerPaymentKey} without altering paid entitlements.`;
  } else if (event.eventType === 'subscription.canceled') {
    const subscriptionId = resolveSubscriptionId(event);
    const providerSubscriptionKey = buildProviderSubscriptionKey(event.provider, subscriptionId);
    const existingSub = ledgerState.subscriptions[providerSubscriptionKey];

    if (existingSub !== undefined) {
      if (existingSub.status === 'chargeback_hold') {
        return recordOutOfOrderIgnored(
          ledgerState,
          event,
          providerEventKey,
          `Subscription ${providerSubscriptionKey} is under chargeback_hold; ignoring subscription.canceled.`,
        );
      }
      if (existingSub.status === 'canceled') {
        return recordOutOfOrderIgnored(
          ledgerState,
          event,
          providerEventKey,
          `Subscription ${providerSubscriptionKey} is already canceled.`,
        );
      }
      if (event.occurredAtEpochSec < existingSub.lastActivatedAtEpochSec) {
        return recordOutOfOrderIgnored(
          ledgerState,
          event,
          providerEventKey,
          `Delayed subscription.canceled (${event.occurredAtEpochSec}) older than latest activation (${existingSub.lastActivatedAtEpochSec}).`,
        );
      }
    }

    const planSku: SubscriptionProductSku = isSubscriptionProductSku(event.productSku)
      ? event.productSku
      : 'plan_pro_monthly';

    const canceledSub: SubscriptionLedgerRecord = {
      providerSubscriptionKey,
      subscriptionId,
      provider: event.provider,
      organizationId,
      buyerAccountId,
      planSku: existingSub?.planSku ?? planSku,
      status: 'canceled',
      renewalCount: existingSub?.renewalCount ?? 0,
      lastActivatedAtEpochSec: existingSub?.lastActivatedAtEpochSec ?? 0,
      lastTransitionAtEpochSec: event.occurredAtEpochSec,
      lastPaymentIntentId: existingSub?.lastPaymentIntentId ?? paymentIntentId,
      ...(existingSub?.lastInvoiceCycleKey !== undefined
        ? { lastInvoiceCycleKey: existingSub.lastInvoiceCycleKey }
        : {}),
    };

    nextSubscriptions = {
      ...ledgerState.subscriptions,
      [providerSubscriptionKey]: canceledSub,
    };
    summary = `Subscription ${subscriptionId} marked as canceled.`;
  } else if (event.eventType === 'payment.refunded') {
    if (
      existingPayment !== undefined &&
      (existingPayment.status === 'failed' ||
        existingPayment.status === 'refunded' ||
        existingPayment.status === 'chargeback_hold')
    ) {
      return recordOutOfOrderIgnored(
        ledgerState,
        event,
        providerEventKey,
        `Cannot apply payment.refunded to payment ${providerPaymentKey} in state "${existingPayment.status}".`,
      );
    }

    const effectiveSku = existingPayment?.productSku ?? event.productSku;
    const creditsToReverse =
      effectiveSku === 'credits_pack'
        ? (existingPayment?.creditsGranted ?? resolveCreditsForPack(event))
        : undefined;

    if (creditsToReverse !== undefined) {
      const currentBalance = ledgerState.creditBalancesByOrg[organizationId] ?? 0;
      nextCreditBalances = {
        ...ledgerState.creditBalancesByOrg,
        [organizationId]: Math.max(0, currentBalance - creditsToReverse),
      };
    }

    if (effectiveSku === 'course_corporate_ai') {
      const courseId = existingPayment?.courseId ?? resolveCourseId(event);
      const enrollmentKey = buildCourseEnrollmentKey(organizationId, buyerAccountId, courseId);
      const existingEnrollment = ledgerState.courseEnrollments[enrollmentKey];
      if (
        existingEnrollment !== undefined &&
        existingEnrollment.paymentIntentId === paymentIntentId &&
        existingEnrollment.provider === event.provider
      ) {
        nextEnrollments = {
          ...ledgerState.courseEnrollments,
          [enrollmentKey]: {
            ...existingEnrollment,
            status: 'refunded',
            updatedAtEpochSec: event.occurredAtEpochSec,
          },
        };
      }
    }

    const refundedPayment: PaymentIntentLedgerRecord = {
      providerPaymentKey,
      provider: event.provider,
      paymentIntentId,
      organizationId,
      buyerAccountId,
      productSku: effectiveSku,
      currency: existingPayment?.currency ?? event.currency,
      amountCents: existingPayment?.amountCents ?? event.amountCents,
      status: 'refunded',
      fulfillmentDispatched: existingPayment?.fulfillmentDispatched ?? false,
      nfseQueued: existingPayment?.nfseQueued ?? false,
      lastEventType: event.eventType,
      lastOccurredAtEpochSec: event.occurredAtEpochSec,
      ...(existingPayment?.subscriptionId !== undefined
        ? { subscriptionId: existingPayment.subscriptionId }
        : event.subscriptionId !== undefined
          ? { subscriptionId: event.subscriptionId.trim() }
          : {}),
      ...(creditsToReverse !== undefined ? { creditsGranted: creditsToReverse } : {}),
      ...(existingPayment?.courseId !== undefined ? { courseId: existingPayment.courseId } : {}),
      ...(event.reason !== undefined ? { disputeOrRefundReason: event.reason } : {}),
    };

    nextPayments = {
      ...ledgerState.payments,
      [providerPaymentKey]: refundedPayment,
    };

    actions.push(
      buildReconciliationAction(event, 'RECORD_REFUND_REVERSAL', {
        ...(creditsToReverse !== undefined ? { creditsGranted: creditsToReverse } : {}),
        ...(refundedPayment.subscriptionId !== undefined
          ? { subscriptionId: refundedPayment.subscriptionId }
          : {}),
        ...(refundedPayment.courseId !== undefined ? { courseId: refundedPayment.courseId } : {}),
        ...(event.reason !== undefined ? { reason: event.reason } : {}),
      }),
    );
    summary = `Recorded refund reversal for payment ${providerPaymentKey}.`;
  } else {
    // event.eventType === 'chargeback.opened'
    if (
      existingPayment !== undefined &&
      (existingPayment.status === 'failed' || existingPayment.status === 'chargeback_hold')
    ) {
      return recordOutOfOrderIgnored(
        ledgerState,
        event,
        providerEventKey,
        `Ignoring chargeback.opened for payment ${providerPaymentKey} in state "${existingPayment.status}".`,
      );
    }

    const effectiveSku = existingPayment?.productSku ?? event.productSku;
    let resolvedSubId = existingPayment?.subscriptionId;
    let resolvedCredits: number | undefined;
    let resolvedCourse = existingPayment?.courseId;

    if (isSubscriptionProductSku(effectiveSku)) {
      const subscriptionId = resolvedSubId ?? resolveSubscriptionId(event);
      resolvedSubId = subscriptionId;
      const providerSubscriptionKey = buildProviderSubscriptionKey(event.provider, subscriptionId);
      const existingSub = ledgerState.subscriptions[providerSubscriptionKey];

      const heldSub: SubscriptionLedgerRecord = {
        providerSubscriptionKey,
        subscriptionId,
        provider: event.provider,
        organizationId,
        buyerAccountId,
        planSku: existingSub?.planSku ?? effectiveSku,
        status: 'chargeback_hold',
        renewalCount: existingSub?.renewalCount ?? 0,
        lastActivatedAtEpochSec: existingSub?.lastActivatedAtEpochSec ?? 0,
        lastTransitionAtEpochSec: event.occurredAtEpochSec,
        lastPaymentIntentId: paymentIntentId,
        ...(existingSub?.lastInvoiceCycleKey !== undefined
          ? { lastInvoiceCycleKey: existingSub.lastInvoiceCycleKey }
          : {}),
      };
      nextSubscriptions = {
        ...ledgerState.subscriptions,
        [providerSubscriptionKey]: heldSub,
      };
    } else if (effectiveSku === 'credits_pack') {
      const creditsToHold = existingPayment?.creditsGranted ?? resolveCreditsForPack(event);
      resolvedCredits = creditsToHold;
      const currentBalance = ledgerState.creditBalancesByOrg[organizationId] ?? 0;
      const currentHeld = ledgerState.heldCreditsByOrg[organizationId] ?? 0;
      const deductedFromBalance = Math.min(currentBalance, creditsToHold);
      nextCreditBalances = {
        ...ledgerState.creditBalancesByOrg,
        [organizationId]: currentBalance - deductedFromBalance,
      };
      nextHeldCredits = {
        ...ledgerState.heldCreditsByOrg,
        [organizationId]: currentHeld + creditsToHold,
      };
    } else {
      const courseId = resolvedCourse ?? resolveCourseId(event);
      resolvedCourse = courseId;
      const enrollmentKey = buildCourseEnrollmentKey(organizationId, buyerAccountId, courseId);
      const existingEnrollment = ledgerState.courseEnrollments[enrollmentKey];
      if (
        existingEnrollment === undefined ||
        (existingEnrollment.paymentIntentId === paymentIntentId &&
          existingEnrollment.provider === event.provider)
      ) {
        nextEnrollments = {
          ...ledgerState.courseEnrollments,
          [enrollmentKey]: {
            enrollmentKey,
            organizationId,
            buyerAccountId,
            courseId,
            provider: event.provider,
            paymentIntentId,
            status: 'revoked_chargeback',
            updatedAtEpochSec: event.occurredAtEpochSec,
          },
        };
      }
    }

    const disputedPayment: PaymentIntentLedgerRecord = {
      providerPaymentKey,
      provider: event.provider,
      paymentIntentId,
      organizationId,
      buyerAccountId,
      productSku: effectiveSku,
      currency: existingPayment?.currency ?? event.currency,
      amountCents: existingPayment?.amountCents ?? event.amountCents,
      status: 'chargeback_hold',
      fulfillmentDispatched: existingPayment?.fulfillmentDispatched ?? false,
      nfseQueued: existingPayment?.nfseQueued ?? false,
      lastEventType: event.eventType,
      lastOccurredAtEpochSec: event.occurredAtEpochSec,
      ...(resolvedSubId !== undefined ? { subscriptionId: resolvedSubId } : {}),
      ...(resolvedCredits !== undefined ? { creditsGranted: resolvedCredits } : {}),
      ...(resolvedCourse !== undefined ? { courseId: resolvedCourse } : {}),
      ...(event.reason !== undefined ? { disputeOrRefundReason: event.reason } : {}),
    };

    nextPayments = {
      ...ledgerState.payments,
      [providerPaymentKey]: disputedPayment,
    };

    actions.push(
      buildReconciliationAction(event, 'REVOKE_OR_HOLD_ON_CHARGEBACK', {
        ...(resolvedSubId !== undefined ? { subscriptionId: resolvedSubId } : {}),
        ...(resolvedCredits !== undefined ? { creditsGranted: resolvedCredits } : {}),
        ...(resolvedCourse !== undefined ? { courseId: resolvedCourse } : {}),
        ...(event.reason !== undefined ? { reason: event.reason } : {}),
      }),
    );
    summary = `Placed payment ${providerPaymentKey} and associated entitlement on chargeback_hold.`;
  }

  const emittedActionTypes = actions.map((action) => action.type);
  const processedRecord: ProcessedWebhookEventRecord = {
    providerEventKey,
    provider: event.provider,
    providerEventId,
    eventType: event.eventType,
    paymentIntentId,
    occurredAtEpochSec: event.occurredAtEpochSec,
    outcome: 'PROCESSED',
    emittedActionTypes,
  };

  const auditEntry: LedgerAuditEntry = {
    sequence: ledgerState.auditTrail.length + 1,
    providerEventKey,
    provider: event.provider,
    providerEventId,
    eventType: event.eventType,
    paymentIntentId,
    outcome: 'PROCESSED',
    occurredAtEpochSec: event.occurredAtEpochSec,
    summary,
    emittedActionTypes,
  };

  const nextState: PaymentLedgerState = {
    processedEvents: {
      ...ledgerState.processedEvents,
      [providerEventKey]: processedRecord,
    },
    payments: nextPayments,
    subscriptions: nextSubscriptions,
    creditBalancesByOrg: nextCreditBalances,
    heldCreditsByOrg: nextHeldCredits,
    courseEnrollments: nextEnrollments,
    nfseQueue: nextNfseQueue,
    auditTrail: [...ledgerState.auditTrail, auditEntry],
  };

  return {
    ok: true,
    outcome: 'PROCESSED',
    providerEventKey,
    nextState,
    reconciliationActions: actions,
    message: summary,
  };
}
