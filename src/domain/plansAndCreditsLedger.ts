// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-064).

/**
 * Deterministic plan tier catalog (Free Unlimited Local / Pro R$ 49,00 / Enterprise),
 * entitlement evaluator, and append-only tamper-evident credit ledger with strict
 * idempotency protection and Web Crypto SHA-256 hash chaining.
 *
 * Financial arithmetic uses strictly safe integers (BRL centavos and integer credits)
 * with zero floating-point operations. Compatible with both browser (Vite) and
 * Node.js 22+ runtimes using only standard Web Crypto (`globalThis.crypto.subtle`).
 */

import {
  GENESIS_SHA256_HEX,
  constantTimeEqualStrings,
  sha256HexFromCanonicalJson,
} from './cryptoCanonicalCore.ts';

export const CREDIT_LEDGER_SCHEMA_VERSION = 'ecbt-credit-ledger/1.0.0' as const;
export const GENESIS_PREV_SHA256 = GENESIS_SHA256_HEX;

export const PLAN_TIERS = ['free', 'pro', 'enterprise'] as const;
export type PlanTier = (typeof PLAN_TIERS)[number];

export type PlanPricingModel = 'free' | 'fixed' | 'contract_base';
export type BillingCycle = 'monthly' | 'annual';
export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'canceled';

export interface PlanTierDefinition {
  readonly tier: PlanTier;
  readonly displayName: string;
  readonly currency: 'BRL';
  readonly pricingModel: PlanPricingModel;
  readonly monthlyPriceCents: number;
  readonly annualPriceCents: number;
  readonly annualDiscountPercent: number;
  readonly localProjectsLimit: null;
  readonly cloudProjectsLimit: number | null;
  readonly monthlyIncludedCredits: number;
  readonly maxSeats: number | null;
  readonly samlSsoEnabled: boolean;
  readonly witnessQuorumEnabled: boolean;
  readonly customBrandingEnabled: boolean;
}

const FREE_PLAN: PlanTierDefinition = Object.freeze({
  tier: 'free',
  displayName: 'Free Local',
  currency: 'BRL',
  pricingModel: 'free',
  monthlyPriceCents: 0,
  annualPriceCents: 0,
  annualDiscountPercent: 0,
  localProjectsLimit: null,
  cloudProjectsLimit: 3,
  monthlyIncludedCredits: 10,
  maxSeats: 1,
  samlSsoEnabled: false,
  witnessQuorumEnabled: false,
  customBrandingEnabled: false,
});

const PRO_PLAN: PlanTierDefinition = Object.freeze({
  tier: 'pro',
  displayName: 'Pro',
  currency: 'BRL',
  pricingModel: 'fixed',
  monthlyPriceCents: 4900,
  annualPriceCents: 49000,
  annualDiscountPercent: 17,
  localProjectsLimit: null,
  cloudProjectsLimit: 50,
  monthlyIncludedCredits: 250,
  maxSeats: 5,
  samlSsoEnabled: false,
  witnessQuorumEnabled: true,
  customBrandingEnabled: false,
});

const ENTERPRISE_PLAN: PlanTierDefinition = Object.freeze({
  tier: 'enterprise',
  displayName: 'Enterprise',
  currency: 'BRL',
  pricingModel: 'contract_base',
  monthlyPriceCents: 49900,
  annualPriceCents: 479040,
  annualDiscountPercent: 20,
  localProjectsLimit: null,
  cloudProjectsLimit: null,
  monthlyIncludedCredits: 2500,
  maxSeats: null,
  samlSsoEnabled: true,
  witnessQuorumEnabled: true,
  customBrandingEnabled: true,
});

export const PLAN_TIER_CATALOG: Readonly<Record<PlanTier, PlanTierDefinition>> = Object.freeze({
  free: FREE_PLAN,
  pro: PRO_PLAN,
  enterprise: ENTERPRISE_PLAN,
});

export function isPlanTier(value: unknown): value is PlanTier {
  return value === 'free' || value === 'pro' || value === 'enterprise';
}

export function resolvePlanDefinition(tier: PlanTier): PlanTierDefinition {
  return PLAN_TIER_CATALOG[tier];
}

/**
 * Formats an integer BRL centavo amount using strictly integer division and remainder.
 */
export function formatBrlCents(amountCents: number): string {
  if (!Number.isSafeInteger(amountCents)) {
    throw new RangeError('amountCents must be a safe integer.');
  }
  const negative = amountCents < 0;
  const absCents = negative ? -amountCents : amountCents;
  const reais = Math.floor(absCents / 100);
  const centavos = absCents % 100;
  const reaisStr = String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const centavosStr = String(centavos).padStart(2, '0');
  return `${negative ? '-' : ''}R$ ${reaisStr},${centavosStr}`;
}

export const PLAN_ACTION_KINDS = [
  'create_local_project',
  'create_cloud_project',
  'consume_credits',
  'add_seat',
  'enable_saml_sso',
  'issue_witness_quorum',
] as const;

export type PlanActionKind = (typeof PLAN_ACTION_KINDS)[number];

export interface PlanActionRequest {
  readonly kind: PlanActionKind;
  readonly requestedUnits?: number;
}

export type PlanEntitlementAction = PlanActionKind | PlanActionRequest;

export interface PlanSubscriptionState {
  readonly organizationId: string;
  readonly tier: PlanTier;
  readonly status: SubscriptionStatus;
  readonly billingCycle?: BillingCycle;
  readonly customCloudProjectsLimit?: number | null;
  readonly customMaxSeats?: number | null;
  readonly customMonthlyIncludedCredits?: number;
}

export interface PlanUsageSnapshot {
  readonly localProjectsCount: number;
  readonly cloudProjectsCount: number;
  readonly activeSeatsCount: number;
  readonly availableCredits: number;
}

export type PlanEntitlementReasonCode =
  | 'LOCAL_PROJECTS_UNLIMITED'
  | 'ALLOWED'
  | 'ALLOWED_UNLIMITED'
  | 'CLOUD_PROJECT_LIMIT_REACHED'
  | 'SEAT_LIMIT_REACHED'
  | 'INSUFFICIENT_CREDITS'
  | 'FEATURE_REQUIRES_UPGRADE'
  | 'SUBSCRIPTION_PAST_DUE'
  | 'SUBSCRIPTION_CANCELED'
  | 'INVALID_SUBSCRIPTION'
  | 'INVALID_USAGE_SNAPSHOT'
  | 'INVALID_ACTION_REQUEST';

export interface PlanEntitlementDecision {
  readonly allowed: boolean;
  readonly action: PlanActionKind | null;
  readonly tier: PlanTier | null;
  readonly reasonCode: PlanEntitlementReasonCode;
  readonly remainingQuota: number | null;
  readonly quotaLimit: number | null;
  readonly upgradeSuggestedTier?: PlanTier;
  readonly message: string;
}

function isNonNegativeSafeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isPositiveSafeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function isValidSubscriptionStatus(value: unknown): value is SubscriptionStatus {
  return (
    value === 'active' ||
    value === 'trialing' ||
    value === 'past_due' ||
    value === 'canceled'
  );
}

function isPlanActionKind(value: unknown): value is PlanActionKind {
  return (
    value === 'create_local_project' ||
    value === 'create_cloud_project' ||
    value === 'consume_credits' ||
    value === 'add_seat' ||
    value === 'enable_saml_sso' ||
    value === 'issue_witness_quorum'
  );
}

function nextUpgradeTierForQuota(currentTier: PlanTier): PlanTier | undefined {
  if (currentTier === 'free') return 'pro';
  if (currentTier === 'pro') return 'enterprise';
  return undefined;
}

function buildDecision(params: {
  readonly allowed: boolean;
  readonly action: PlanActionKind | null;
  readonly tier: PlanTier | null;
  readonly reasonCode: PlanEntitlementReasonCode;
  readonly remainingQuota: number | null;
  readonly quotaLimit: number | null;
  readonly upgradeSuggestedTier?: PlanTier | undefined;
  readonly message: string;
}): PlanEntitlementDecision {
  const base: PlanEntitlementDecision = {
    allowed: params.allowed,
    action: params.action,
    tier: params.tier,
    reasonCode: params.reasonCode,
    remainingQuota: params.remainingQuota,
    quotaLimit: params.quotaLimit,
    message: params.message,
  };
  if (params.upgradeSuggestedTier !== undefined) {
    return {
      ...base,
      upgradeSuggestedTier: params.upgradeSuggestedTier,
    };
  }
  return base;
}

/**
 * Pure deterministic entitlement evaluator for plans and quotas.
 *
 * Product invariant: `'create_local_project'` is ALWAYS allowed on every plan
 * (including `'free'`, `'past_due'`, and `'canceled'`) so local user data is never locked.
 */
export function evaluatePlanEntitlement(
  subscription: PlanSubscriptionState,
  usage: PlanUsageSnapshot,
  action: PlanEntitlementAction,
): PlanEntitlementDecision {
  const actionKind: unknown = typeof action === 'string' ? action : action?.kind;
  const requestedUnitsRaw: unknown =
    typeof action === 'string' ? 1 : action?.requestedUnits ?? 1;

  if (!isPlanActionKind(actionKind) || !isPositiveSafeInt(requestedUnitsRaw)) {
    return buildDecision({
      allowed: false,
      action: isPlanActionKind(actionKind) ? actionKind : null,
      tier: isPlanTier(subscription?.tier) ? subscription.tier : null,
      reasonCode: 'INVALID_ACTION_REQUEST',
      remainingQuota: null,
      quotaLimit: null,
      message: 'Entitlement action kind or requestedUnits (positive safe integer) is invalid.',
    });
  }

  if (
    !subscription ||
    typeof subscription.organizationId !== 'string' ||
    subscription.organizationId.trim().length === 0 ||
    !isPlanTier(subscription.tier) ||
    !isValidSubscriptionStatus(subscription.status)
  ) {
    return buildDecision({
      allowed: false,
      action: actionKind,
      tier: isPlanTier(subscription?.tier) ? subscription.tier : null,
      reasonCode: 'INVALID_SUBSCRIPTION',
      remainingQuota: null,
      quotaLimit: null,
      message: 'Subscription state must provide a non-empty organizationId, valid tier, and valid status.',
    });
  }

  if (
    (subscription.customCloudProjectsLimit !== undefined &&
      subscription.customCloudProjectsLimit !== null &&
      !isNonNegativeSafeInt(subscription.customCloudProjectsLimit)) ||
    (subscription.customMaxSeats !== undefined &&
      subscription.customMaxSeats !== null &&
      !isNonNegativeSafeInt(subscription.customMaxSeats)) ||
    (subscription.customMonthlyIncludedCredits !== undefined &&
      !isNonNegativeSafeInt(subscription.customMonthlyIncludedCredits))
  ) {
    return buildDecision({
      allowed: false,
      action: actionKind,
      tier: subscription.tier,
      reasonCode: 'INVALID_SUBSCRIPTION',
      remainingQuota: null,
      quotaLimit: null,
      message: 'Custom subscription limits must be null or non-negative safe integers.',
    });
  }

  if (
    !usage ||
    !isNonNegativeSafeInt(usage.localProjectsCount) ||
    !isNonNegativeSafeInt(usage.cloudProjectsCount) ||
    !isNonNegativeSafeInt(usage.activeSeatsCount) ||
    !isNonNegativeSafeInt(usage.availableCredits)
  ) {
    return buildDecision({
      allowed: false,
      action: actionKind,
      tier: subscription.tier,
      reasonCode: 'INVALID_USAGE_SNAPSHOT',
      remainingQuota: null,
      quotaLimit: null,
      message: 'Usage snapshot counts and availableCredits must all be non-negative safe integers.',
    });
  }

  const plan = PLAN_TIER_CATALOG[subscription.tier];

  // Central product invariant: local projects are ALWAYS unlimited and never locked by billing status.
  if (actionKind === 'create_local_project') {
    return buildDecision({
      allowed: true,
      action: actionKind,
      tier: subscription.tier,
      reasonCode: 'LOCAL_PROJECTS_UNLIMITED',
      remainingQuota: null,
      quotaLimit: null,
      message: 'Local projects are always unlimited on every plan and billing status.',
    });
  }

  // Non-local actions require an active or trialing subscription.
  if (subscription.status === 'past_due') {
    return buildDecision({
      allowed: false,
      action: actionKind,
      tier: subscription.tier,
      reasonCode: 'SUBSCRIPTION_PAST_DUE',
      remainingQuota: 0,
      quotaLimit: null,
      message: `Action '${actionKind}' is paused while subscription billing is past due; local projects remain unlimited.`,
    });
  }

  if (subscription.status === 'canceled') {
    return buildDecision({
      allowed: false,
      action: actionKind,
      tier: subscription.tier,
      reasonCode: 'SUBSCRIPTION_CANCELED',
      remainingQuota: 0,
      quotaLimit: null,
      message: `Action '${actionKind}' is unavailable on a canceled subscription; local projects remain unlimited.`,
    });
  }

  const requestedUnits = requestedUnitsRaw;

  if (actionKind === 'create_cloud_project') {
    const cloudLimit =
      subscription.customCloudProjectsLimit !== undefined
        ? subscription.customCloudProjectsLimit
        : plan.cloudProjectsLimit;

    if (cloudLimit === null) {
      return buildDecision({
        allowed: true,
        action: actionKind,
        tier: subscription.tier,
        reasonCode: 'ALLOWED_UNLIMITED',
        remainingQuota: null,
        quotaLimit: null,
        message: 'Cloud projects are unlimited on this plan.',
      });
    }

    const currentRemaining = Math.max(0, cloudLimit - usage.cloudProjectsCount);
    if (requestedUnits <= currentRemaining) {
      const remainingAfter = currentRemaining - requestedUnits;
      return buildDecision({
        allowed: true,
        action: actionKind,
        tier: subscription.tier,
        reasonCode: 'ALLOWED',
        remainingQuota: remainingAfter,
        quotaLimit: cloudLimit,
        message: `Cloud project creation allowed (${usage.cloudProjectsCount + requestedUnits}/${cloudLimit}).`,
      });
    }

    return buildDecision({
      allowed: false,
      action: actionKind,
      tier: subscription.tier,
      reasonCode: 'CLOUD_PROJECT_LIMIT_REACHED',
      remainingQuota: currentRemaining,
      quotaLimit: cloudLimit,
      upgradeSuggestedTier: nextUpgradeTierForQuota(subscription.tier),
      message: `Cloud project limit reached (${usage.cloudProjectsCount}/${cloudLimit}); requested ${requestedUnits}.`,
    });
  }

  if (actionKind === 'add_seat') {
    const seatLimit =
      subscription.customMaxSeats !== undefined
        ? subscription.customMaxSeats
        : plan.maxSeats;

    if (seatLimit === null) {
      return buildDecision({
        allowed: true,
        action: actionKind,
        tier: subscription.tier,
        reasonCode: 'ALLOWED_UNLIMITED',
        remainingQuota: null,
        quotaLimit: null,
        message: 'Organization seats are unlimited on this plan.',
      });
    }

    const currentRemaining = Math.max(0, seatLimit - usage.activeSeatsCount);
    if (requestedUnits <= currentRemaining) {
      const remainingAfter = currentRemaining - requestedUnits;
      return buildDecision({
        allowed: true,
        action: actionKind,
        tier: subscription.tier,
        reasonCode: 'ALLOWED',
        remainingQuota: remainingAfter,
        quotaLimit: seatLimit,
        message: `Seat addition allowed (${usage.activeSeatsCount + requestedUnits}/${seatLimit}).`,
      });
    }

    return buildDecision({
      allowed: false,
      action: actionKind,
      tier: subscription.tier,
      reasonCode: 'SEAT_LIMIT_REACHED',
      remainingQuota: currentRemaining,
      quotaLimit: seatLimit,
      upgradeSuggestedTier: nextUpgradeTierForQuota(subscription.tier),
      message: `Seat limit reached (${usage.activeSeatsCount}/${seatLimit}); requested ${requestedUnits}.`,
    });
  }

  if (actionKind === 'consume_credits') {
    if (usage.availableCredits >= requestedUnits) {
      return buildDecision({
        allowed: true,
        action: actionKind,
        tier: subscription.tier,
        reasonCode: 'ALLOWED',
        remainingQuota: usage.availableCredits - requestedUnits,
        quotaLimit: usage.availableCredits,
        message: `Credit consumption of ${requestedUnits} credits allowed.`,
      });
    }

    return buildDecision({
      allowed: false,
      action: actionKind,
      tier: subscription.tier,
      reasonCode: 'INSUFFICIENT_CREDITS',
      remainingQuota: usage.availableCredits,
      quotaLimit: usage.availableCredits,
      upgradeSuggestedTier: nextUpgradeTierForQuota(subscription.tier),
      message: `Insufficient credits: available ${usage.availableCredits}, requested ${requestedUnits}.`,
    });
  }

  if (actionKind === 'enable_saml_sso') {
    if (plan.samlSsoEnabled) {
      return buildDecision({
        allowed: true,
        action: actionKind,
        tier: subscription.tier,
        reasonCode: 'ALLOWED',
        remainingQuota: null,
        quotaLimit: null,
        message: 'SAML SSO is enabled on this plan.',
      });
    }

    return buildDecision({
      allowed: false,
      action: actionKind,
      tier: subscription.tier,
      reasonCode: 'FEATURE_REQUIRES_UPGRADE',
      remainingQuota: null,
      quotaLimit: null,
      upgradeSuggestedTier: 'enterprise',
      message: `SAML SSO is not available on the '${subscription.tier}' plan; Enterprise tier required.`,
    });
  }

  // actionKind === 'issue_witness_quorum'
  if (plan.witnessQuorumEnabled) {
    return buildDecision({
      allowed: true,
      action: actionKind,
      tier: subscription.tier,
      reasonCode: 'ALLOWED',
      remainingQuota: null,
      quotaLimit: null,
      message: 'Multi-party witness quorum issuance is enabled on this plan.',
    });
  }

  return buildDecision({
    allowed: false,
    action: actionKind,
    tier: subscription.tier,
    reasonCode: 'FEATURE_REQUIRES_UPGRADE',
    remainingQuota: null,
    quotaLimit: null,
    upgradeSuggestedTier: 'pro',
    message: `Witness quorum issuance is not available on the '${subscription.tier}' plan; Pro or Enterprise tier required.`,
  });
}

// ============================================================================
// Append-Only Tamper-Evident Credit Ledger (Idempotent & Hash-Chained)
// ============================================================================

export const CREDIT_LEDGER_ENTRY_KINDS = [
  'grant_plan_monthly',
  'topup_purchase',
  'debit_seal_issue',
  'debit_ai_compute',
  'debit_ocr_page',
  'refund_reversal',
  'expiration_writeoff',
] as const;

export type CreditLedgerEntryKind = (typeof CREDIT_LEDGER_ENTRY_KINDS)[number];
export type CreditEntryDirection = 'credit' | 'debit';
export type CreditMetadataValue = string | number | boolean | null;
export type CreditEntryMetadata = Readonly<Record<string, CreditMetadataValue>>;

export interface CreditLedgerEntry {
  readonly sequence: number;
  readonly entryId: string;
  readonly organizationId: string;
  readonly idempotencyKey: string;
  readonly kind: CreditLedgerEntryKind;
  readonly direction: CreditEntryDirection;
  readonly amountCredits: number;
  readonly signedDeltaCredits: number;
  readonly balanceBefore: number;
  readonly balanceAfter: number;
  readonly occurredAtIso: string;
  readonly description: string;
  readonly referenceEntryId?: string;
  readonly priceCents?: number;
  readonly metadata?: CreditEntryMetadata;
  readonly prevEntrySha256: string;
  readonly entrySha256: string;
}

export interface CreditLedgerState {
  readonly schemaVersion: typeof CREDIT_LEDGER_SCHEMA_VERSION;
  readonly organizationId: string;
  readonly entries: readonly CreditLedgerEntry[];
  readonly currentBalanceCredits: number;
  readonly headSha256: string;
  readonly idempotencyIndex: Readonly<Record<string, number>>;
}

export interface CreditTransactionInput {
  readonly organizationId?: string;
  readonly idempotencyKey: string;
  readonly kind: CreditLedgerEntryKind;
  readonly amountCredits: number;
  readonly occurredAtIso: string;
  readonly description?: string;
  readonly referenceEntryId?: string;
  readonly priceCents?: number;
  readonly metadata?: CreditEntryMetadata;
}

export type CreditLedgerErrorCode =
  | 'INVALID_ORGANIZATION_ID'
  | 'ORGANIZATION_MISMATCH'
  | 'INVALID_IDEMPOTENCY_KEY'
  | 'INVALID_ENTRY_KIND'
  | 'INVALID_AMOUNT'
  | 'INVALID_PRICE_CENTS'
  | 'INVALID_TIMESTAMP'
  | 'INVALID_METADATA'
  | 'IDEMPOTENCY_KEY_CONFLICT'
  | 'INSUFFICIENT_CREDITS'
  | 'BALANCE_OVERFLOW'
  | 'MISSING_REFERENCE_ENTRY'
  | 'REFERENCE_ENTRY_NOT_FOUND'
  | 'INVALID_REVERSAL_TARGET'
  | 'REFUND_EXCEEDS_ORIGINAL_DEBIT';

export interface CreditLedgerAppendSuccess {
  readonly ok: true;
  readonly idempotentReplay: boolean;
  readonly entry: CreditLedgerEntry;
  readonly ledger: CreditLedgerState;
  readonly balanceCredits: number;
}

export interface CreditLedgerAppendFailure {
  readonly ok: false;
  readonly idempotentReplay: false;
  readonly errorCode: CreditLedgerErrorCode;
  readonly message: string;
  readonly ledger: CreditLedgerState;
  readonly balanceCredits: number;
  readonly conflictingEntry?: CreditLedgerEntry;
}

export type CreditLedgerAppendResult =
  | CreditLedgerAppendSuccess
  | CreditLedgerAppendFailure;

export interface CreditLedgerBalanceSummary {
  readonly organizationId: string;
  readonly balanceCredits: number;
  readonly totalGrantedCredits: number;
  readonly totalTopupCredits: number;
  readonly totalRefundedCredits: number;
  readonly totalCreditedCredits: number;
  readonly totalDebitedCredits: number;
  readonly totalExpiredCredits: number;
  readonly entryCount: number;
  readonly headSha256: string;
}

export type CreditLedgerIntegrityViolationCode =
  | 'INVALID_SCHEMA_VERSION'
  | 'INVALID_ORGANIZATION_ID'
  | 'ENTRY_ORGANIZATION_MISMATCH'
  | 'SEQUENCE_GAP_OR_ORDER'
  | 'INVALID_AMOUNT_VALUE'
  | 'INVALID_DIRECTION_OR_DELTA'
  | 'INVALID_PRICE_CENTS_VALUE'
  | 'INVALID_TIMESTAMP_VALUE'
  | 'DUPLICATE_ENTRY_ID'
  | 'DUPLICATE_IDEMPOTENCY_KEY'
  | 'NEGATIVE_RUNNING_BALANCE'
  | 'BALANCE_BEFORE_MISMATCH'
  | 'BALANCE_AFTER_MISMATCH'
  | 'INVALID_REVERSAL_REFERENCE'
  | 'REFUND_EXCEEDS_ORIGINAL_DEBIT'
  | 'PREV_HASH_CHAIN_BROKEN'
  | 'ENTRY_HASH_MISMATCH'
  | 'HEAD_HASH_MISMATCH'
  | 'STORED_BALANCE_MISMATCH'
  | 'IDEMPOTENCY_INDEX_MISMATCH';

export interface CreditLedgerIntegrityViolation {
  readonly code: CreditLedgerIntegrityViolationCode;
  readonly entryIndex: number | null;
  readonly entryId: string | null;
  readonly message: string;
}

export interface CreditLedgerIntegrityReport {
  readonly valid: boolean;
  readonly organizationId: string;
  readonly entryCount: number;
  readonly computedBalanceCredits: number;
  readonly storedBalanceCredits: number;
  readonly expectedHeadSha256: string;
  readonly storedHeadSha256: string;
  readonly violations: readonly CreditLedgerIntegrityViolation[];
}

const ISO_8601_TIMESTAMP_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(Z|[+-](\d{2}):(\d{2}))$/;
const CONTROL_CHAR_REGEX = /[\u0000-\u001f\u007f]/;
const MAX_IDEMPOTENCY_KEY_LENGTH = 256;

function isCreditLedgerEntryKind(value: unknown): value is CreditLedgerEntryKind {
  return (
    value === 'grant_plan_monthly' ||
    value === 'topup_purchase' ||
    value === 'debit_seal_issue' ||
    value === 'debit_ai_compute' ||
    value === 'debit_ocr_page' ||
    value === 'refund_reversal' ||
    value === 'expiration_writeoff'
  );
}

export function getCreditEntryDirection(kind: CreditLedgerEntryKind): CreditEntryDirection {
  switch (kind) {
    case 'grant_plan_monthly':
    case 'topup_purchase':
    case 'refund_reversal':
      return 'credit';
    case 'debit_seal_issue':
    case 'debit_ai_compute':
    case 'debit_ocr_page':
    case 'expiration_writeoff':
      return 'debit';
  }
}

function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = ISO_8601_TIMESTAMP_REGEX.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  if (hour > 23 || minute > 59 || second > 59) return false;

  const tz = match[7];
  if (tz !== 'Z') {
    const tzHour = Number(match[8]);
    const tzMinute = Number(match[9]);
    if (tzHour > 23 || tzMinute > 59) return false;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return false;
  }

  return Number.isFinite(Date.parse(value));
}

function validateAndCloneMetadata(
  raw: unknown,
): { readonly ok: true; readonly value: CreditEntryMetadata | undefined } | { readonly ok: false } {
  if (raw === undefined) {
    return { ok: true, value: undefined };
  }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false };
  }
  const cloned: Record<string, CreditMetadataValue> = {};
  const entries = Object.entries(raw as Record<string, unknown>);
  for (const [key, val] of entries) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      return { ok: false };
    }
    if (val === null || typeof val === 'string' || typeof val === 'boolean') {
      cloned[key] = val;
    } else if (typeof val === 'number' && Number.isFinite(val)) {
      cloned[key] = val;
    } else {
      return { ok: false };
    }
  }
  return { ok: true, value: Object.freeze(cloned) };
}

interface EntryHashPreimage {
  readonly sequence: number;
  readonly entryId: string;
  readonly organizationId: string;
  readonly idempotencyKey: string;
  readonly kind: CreditLedgerEntryKind;
  readonly direction: CreditEntryDirection;
  readonly amountCredits: number;
  readonly signedDeltaCredits: number;
  readonly balanceBefore: number;
  readonly balanceAfter: number;
  readonly occurredAtIso: string;
  readonly description: string;
  readonly referenceEntryId?: string;
  readonly priceCents?: number;
  readonly metadata?: CreditEntryMetadata;
  readonly prevEntrySha256: string;
}

async function computeEntrySha256(entry: EntryHashPreimage): Promise<string> {
  const canonicalPayload = {
    schemaVersion: CREDIT_LEDGER_SCHEMA_VERSION,
    sequence: entry.sequence,
    entryId: entry.entryId,
    organizationId: entry.organizationId,
    idempotencyKey: entry.idempotencyKey,
    kind: entry.kind,
    direction: entry.direction,
    amountCredits: entry.amountCredits,
    signedDeltaCredits: entry.signedDeltaCredits,
    balanceBefore: entry.balanceBefore,
    balanceAfter: entry.balanceAfter,
    occurredAtIso: entry.occurredAtIso,
    description: entry.description,
    referenceEntryId: entry.referenceEntryId ?? null,
    priceCents: entry.priceCents ?? null,
    metadata: entry.metadata ?? null,
    prevEntrySha256: entry.prevEntrySha256,
  };
  return sha256HexFromCanonicalJson(canonicalPayload);
}

function findEntryByIdempotencyKey(
  ledger: CreditLedgerState,
  idempotencyKey: string,
): CreditLedgerEntry | undefined {
  if (Object.prototype.hasOwnProperty.call(ledger.idempotencyIndex, idempotencyKey)) {
    const idx = ledger.idempotencyIndex[idempotencyKey];
    if (typeof idx === 'number' && Number.isSafeInteger(idx) && idx >= 0) {
      const indexedEntry = ledger.entries[idx];
      if (indexedEntry && indexedEntry.idempotencyKey === idempotencyKey) {
        return indexedEntry;
      }
    }
  }
  return ledger.entries.find((entry) => entry.idempotencyKey === idempotencyKey);
}

function buildAppendFailure(params: {
  readonly errorCode: CreditLedgerErrorCode;
  readonly message: string;
  readonly ledger: CreditLedgerState;
  readonly balanceCredits: number;
  readonly conflictingEntry?: CreditLedgerEntry;
}): CreditLedgerAppendFailure {
  const base: CreditLedgerAppendFailure = {
    ok: false,
    idempotentReplay: false,
    errorCode: params.errorCode,
    message: params.message,
    ledger: params.ledger,
    balanceCredits: params.balanceCredits,
  };
  if (params.conflictingEntry !== undefined) {
    return {
      ...base,
      conflictingEntry: params.conflictingEntry,
    };
  }
  return base;
}

/**
 * Creates an empty append-only credit ledger anchored at the genesis SHA-256 hash.
 */
export function createCreditLedger(organizationId: string): CreditLedgerState {
  if (typeof organizationId !== 'string' || organizationId.trim().length === 0) {
    throw new Error('organizationId must be a non-empty string.');
  }
  const normalizedOrgId = organizationId.trim();
  const emptyEntries: readonly CreditLedgerEntry[] = Object.freeze([]);
  const emptyIndex: Readonly<Record<string, number>> = Object.freeze({});
  return Object.freeze({
    schemaVersion: CREDIT_LEDGER_SCHEMA_VERSION,
    organizationId: normalizedOrgId,
    entries: emptyEntries,
    currentBalanceCredits: 0,
    headSha256: GENESIS_PREV_SHA256,
    idempotencyIndex: emptyIndex,
  });
}

/**
 * Recomputes the exact integer credit balance and category totals directly from
 * the append-only entries in the ledger.
 */
export function computeLedgerBalance(ledger: CreditLedgerState): CreditLedgerBalanceSummary {
  let balanceCredits = 0;
  let totalGrantedCredits = 0;
  let totalTopupCredits = 0;
  let totalRefundedCredits = 0;
  let totalCreditedCredits = 0;
  let totalDebitedCredits = 0;
  let totalExpiredCredits = 0;

  for (let i = 0; i < ledger.entries.length; i += 1) {
    const entry = ledger.entries[i];
    if (!entry) continue;
    const amount = entry.amountCredits;
    switch (entry.kind) {
      case 'grant_plan_monthly':
        totalGrantedCredits += amount;
        totalCreditedCredits += amount;
        balanceCredits += amount;
        break;
      case 'topup_purchase':
        totalTopupCredits += amount;
        totalCreditedCredits += amount;
        balanceCredits += amount;
        break;
      case 'refund_reversal':
        totalRefundedCredits += amount;
        totalCreditedCredits += amount;
        balanceCredits += amount;
        break;
      case 'debit_seal_issue':
      case 'debit_ai_compute':
      case 'debit_ocr_page':
        totalDebitedCredits += amount;
        balanceCredits -= amount;
        break;
      case 'expiration_writeoff':
        totalExpiredCredits += amount;
        totalDebitedCredits += amount;
        balanceCredits -= amount;
        break;
    }
  }

  const lastEntry =
    ledger.entries.length > 0 ? ledger.entries[ledger.entries.length - 1] : undefined;

  return {
    organizationId: ledger.organizationId,
    balanceCredits,
    totalGrantedCredits,
    totalTopupCredits,
    totalRefundedCredits,
    totalCreditedCredits,
    totalDebitedCredits,
    totalExpiredCredits,
    entryCount: ledger.entries.length,
    headSha256: lastEntry ? lastEntry.entrySha256 : GENESIS_PREV_SHA256,
  };
}

/**
 * Appends a credit or debit transaction to the append-only ledger with strict:
 * - integer exactness validation (rejects NaN, floats, zero, negatives, unsafe ints),
 * - idempotency replay and conflict detection per organization,
 * - pre-write balance enforcement (zero negative balance possible),
 * - reversal linkage and anti-over-refund guards,
 * - Web Crypto SHA-256 hash chaining (`prevEntrySha256` -> `entrySha256`).
 */
export async function appendCreditTransaction(
  ledger: CreditLedgerState,
  input: CreditTransactionInput,
): Promise<CreditLedgerAppendResult> {
  const currentBalance = computeLedgerBalance(ledger).balanceCredits;

  if (typeof ledger.organizationId !== 'string' || ledger.organizationId.trim().length === 0) {
    return buildAppendFailure({
      errorCode: 'INVALID_ORGANIZATION_ID',
      message: 'Ledger organizationId must be a non-empty string.',
      ledger,
      balanceCredits: currentBalance,
    });
  }

  if (input.organizationId !== undefined) {
    if (typeof input.organizationId !== 'string' || input.organizationId.trim().length === 0) {
      return buildAppendFailure({
        errorCode: 'INVALID_ORGANIZATION_ID',
        message: 'Input organizationId, when provided, must be a non-empty string.',
        ledger,
        balanceCredits: currentBalance,
      });
    }
    if (input.organizationId.trim() !== ledger.organizationId) {
      return buildAppendFailure({
        errorCode: 'ORGANIZATION_MISMATCH',
        message: `Input organizationId '${input.organizationId.trim()}' does not match ledger organizationId '${ledger.organizationId}'.`,
        ledger,
        balanceCredits: currentBalance,
      });
    }
  }

  if (
    typeof input.idempotencyKey !== 'string' ||
    input.idempotencyKey.trim().length === 0 ||
    input.idempotencyKey.trim().length > MAX_IDEMPOTENCY_KEY_LENGTH ||
    CONTROL_CHAR_REGEX.test(input.idempotencyKey)
  ) {
    return buildAppendFailure({
      errorCode: 'INVALID_IDEMPOTENCY_KEY',
      message: 'idempotencyKey must be a non-empty printable string of at most 256 characters.',
      ledger,
      balanceCredits: currentBalance,
    });
  }
  const normalizedIdempotencyKey = input.idempotencyKey.trim();

  if (!isCreditLedgerEntryKind(input.kind)) {
    return buildAppendFailure({
      errorCode: 'INVALID_ENTRY_KIND',
      message: `Unsupported credit ledger entry kind '${String(input.kind)}'.`,
      ledger,
      balanceCredits: currentBalance,
    });
  }

  if (!isPositiveSafeInt(input.amountCredits)) {
    return buildAppendFailure({
      errorCode: 'INVALID_AMOUNT',
      message: 'amountCredits must be a strictly positive safe integer (> 0, no decimals/NaN/Infinity).',
      ledger,
      balanceCredits: currentBalance,
    });
  }

  if (input.priceCents !== undefined && !isNonNegativeSafeInt(input.priceCents)) {
    return buildAppendFailure({
      errorCode: 'INVALID_PRICE_CENTS',
      message: 'priceCents, when provided, must be a non-negative safe integer.',
      ledger,
      balanceCredits: currentBalance,
    });
  }

  if (!isValidIsoTimestamp(input.occurredAtIso)) {
    return buildAppendFailure({
      errorCode: 'INVALID_TIMESTAMP',
      message: 'occurredAtIso must be a valid ISO-8601 timestamp with timezone offset or Z.',
      ledger,
      balanceCredits: currentBalance,
    });
  }

  const metadataCheck = validateAndCloneMetadata(input.metadata);
  if (!metadataCheck.ok) {
    return buildAppendFailure({
      errorCode: 'INVALID_METADATA',
      message: 'metadata must be a plain object containing only strings, booleans, null, or finite numbers.',
      ledger,
      balanceCredits: currentBalance,
    });
  }

  const normalizedReferenceEntryId =
    typeof input.referenceEntryId === 'string' && input.referenceEntryId.trim().length > 0
      ? input.referenceEntryId.trim()
      : undefined;

  // Idempotency check runs BEFORE balance or reversal mutations so safe retries never fail or double-charge.
  const existingEntry = findEntryByIdempotencyKey(ledger, normalizedIdempotencyKey);
  if (existingEntry !== undefined) {
    const sameKind = existingEntry.kind === input.kind;
    const sameAmount = existingEntry.amountCredits === input.amountCredits;
    const sameReference =
      (existingEntry.referenceEntryId ?? null) === (normalizedReferenceEntryId ?? null);
    const samePrice = (existingEntry.priceCents ?? null) === (input.priceCents ?? null);

    if (sameKind && sameAmount && sameReference && samePrice) {
      return {
        ok: true,
        idempotentReplay: true,
        entry: existingEntry,
        ledger,
        balanceCredits: currentBalance,
      };
    }

    return buildAppendFailure({
      errorCode: 'IDEMPOTENCY_KEY_CONFLICT',
      message: `idempotencyKey '${normalizedIdempotencyKey}' was already committed with a different transaction payload.`,
      ledger,
      balanceCredits: currentBalance,
      conflictingEntry: existingEntry,
    });
  }

  // Reversal entries must reference an existing debit and cannot exceed its original amount.
  if (input.kind === 'refund_reversal') {
    if (normalizedReferenceEntryId === undefined) {
      return buildAppendFailure({
        errorCode: 'MISSING_REFERENCE_ENTRY',
        message: 'refund_reversal transactions must specify referenceEntryId pointing to the original debit entry.',
        ledger,
        balanceCredits: currentBalance,
      });
    }

    const originalEntry = ledger.entries.find(
      (entry) => entry.entryId === normalizedReferenceEntryId,
    );
    if (originalEntry === undefined) {
      return buildAppendFailure({
        errorCode: 'REFERENCE_ENTRY_NOT_FOUND',
        message: `Referenced entry '${normalizedReferenceEntryId}' was not found in this organization's ledger.`,
        ledger,
        balanceCredits: currentBalance,
      });
    }

    if (originalEntry.direction !== 'debit') {
      return buildAppendFailure({
        errorCode: 'INVALID_REVERSAL_TARGET',
        message: `Referenced entry '${normalizedReferenceEntryId}' has direction '${originalEntry.direction}'; only debit entries can be reversed.`,
        ledger,
        balanceCredits: currentBalance,
      });
    }

    let alreadyRefundedCredits = 0;
    for (let i = 0; i < ledger.entries.length; i += 1) {
      const candidate = ledger.entries[i];
      if (
        candidate &&
        candidate.kind === 'refund_reversal' &&
        candidate.referenceEntryId === normalizedReferenceEntryId
      ) {
        alreadyRefundedCredits += candidate.amountCredits;
      }
    }

    if (alreadyRefundedCredits + input.amountCredits > originalEntry.amountCredits) {
      return buildAppendFailure({
        errorCode: 'REFUND_EXCEEDS_ORIGINAL_DEBIT',
        message: `Refund of ${input.amountCredits} credits exceeds remaining refundable amount (${originalEntry.amountCredits - alreadyRefundedCredits} of ${originalEntry.amountCredits}) for entry '${normalizedReferenceEntryId}'.`,
        ledger,
        balanceCredits: currentBalance,
      });
    }
  }

  const direction = getCreditEntryDirection(input.kind);
  const signedDeltaCredits =
    direction === 'credit' ? input.amountCredits : -input.amountCredits;

  if (direction === 'debit') {
    if (currentBalance < input.amountCredits) {
      return buildAppendFailure({
        errorCode: 'INSUFFICIENT_CREDITS',
        message: `Insufficient credit balance: available ${currentBalance}, requested debit ${input.amountCredits}.`,
        ledger,
        balanceCredits: currentBalance,
      });
    }
  } else if (input.amountCredits > Number.MAX_SAFE_INTEGER - currentBalance) {
    return buildAppendFailure({
      errorCode: 'BALANCE_OVERFLOW',
      message: 'Transaction would overflow Number.MAX_SAFE_INTEGER credit balance.',
      ledger,
      balanceCredits: currentBalance,
    });
  }

  const balanceAfter = currentBalance + signedDeltaCredits;
  const sequence = ledger.entries.length + 1;
  const entryId = `cle_${ledger.organizationId}_${String(sequence).padStart(6, '0')}`;
  const lastEntry =
    ledger.entries.length > 0 ? ledger.entries[ledger.entries.length - 1] : undefined;
  const prevEntrySha256 = lastEntry ? lastEntry.entrySha256 : GENESIS_PREV_SHA256;
  const description =
    typeof input.description === 'string' && input.description.trim().length > 0
      ? input.description.trim()
      : `${input.kind} (${input.amountCredits} credits)`;

  const preimage: EntryHashPreimage = {
    sequence,
    entryId,
    organizationId: ledger.organizationId,
    idempotencyKey: normalizedIdempotencyKey,
    kind: input.kind,
    direction,
    amountCredits: input.amountCredits,
    signedDeltaCredits,
    balanceBefore: currentBalance,
    balanceAfter,
    occurredAtIso: input.occurredAtIso,
    description,
    prevEntrySha256,
    ...(normalizedReferenceEntryId !== undefined
      ? { referenceEntryId: normalizedReferenceEntryId }
      : {}),
    ...(input.priceCents !== undefined ? { priceCents: input.priceCents } : {}),
    ...(metadataCheck.value !== undefined ? { metadata: metadataCheck.value } : {}),
  };

  const entrySha256 = await computeEntrySha256(preimage);

  const committedEntry: CreditLedgerEntry = Object.freeze({
    ...preimage,
    entrySha256,
  });

  const nextEntries = Object.freeze([...ledger.entries, committedEntry]);
  const nextIndex: Record<string, number> = {
    ...ledger.idempotencyIndex,
    [normalizedIdempotencyKey]: nextEntries.length - 1,
  };

  const nextLedger: CreditLedgerState = Object.freeze({
    schemaVersion: CREDIT_LEDGER_SCHEMA_VERSION,
    organizationId: ledger.organizationId,
    entries: nextEntries,
    currentBalanceCredits: balanceAfter,
    headSha256: entrySha256,
    idempotencyIndex: Object.freeze(nextIndex),
  });

  return {
    ok: true,
    idempotentReplay: false,
    entry: committedEntry,
    ledger: nextLedger,
    balanceCredits: balanceAfter,
  };
}

/**
 * Audits an entire credit ledger end-to-end: recomputes cumulative integer balance,
 * reversal bounds, idempotency uniqueness, sequence monotonicity, and every Web Crypto
 * SHA-256 hash link in the append-only chain to prove absence of retroactive tampering.
 */
export async function verifyCreditLedgerIntegrity(
  ledger: CreditLedgerState,
): Promise<CreditLedgerIntegrityReport> {
  const violations: CreditLedgerIntegrityViolation[] = [];

  if (ledger.schemaVersion !== CREDIT_LEDGER_SCHEMA_VERSION) {
    violations.push({
      code: 'INVALID_SCHEMA_VERSION',
      entryIndex: null,
      entryId: null,
      message: `Unexpected ledger schemaVersion '${String(ledger.schemaVersion)}'; expected '${CREDIT_LEDGER_SCHEMA_VERSION}'.`,
    });
  }

  if (typeof ledger.organizationId !== 'string' || ledger.organizationId.trim().length === 0) {
    violations.push({
      code: 'INVALID_ORGANIZATION_ID',
      entryIndex: null,
      entryId: null,
      message: 'Ledger organizationId must be a non-empty string.',
    });
  }

  let runningBalance = 0;
  let expectedPrevSha256: string = GENESIS_PREV_SHA256;
  const seenEntriesById = new Map<string, CreditLedgerEntry>();
  const seenIdempotencyKeys = new Set<string>();
  const refundedByDebitId = new Map<string, number>();

  for (let i = 0; i < ledger.entries.length; i += 1) {
    const entry = ledger.entries[i];
    if (!entry) continue;

    if (entry.organizationId !== ledger.organizationId) {
      violations.push({
        code: 'ENTRY_ORGANIZATION_MISMATCH',
        entryIndex: i,
        entryId: entry.entryId,
        message: `Entry organizationId '${entry.organizationId}' does not match ledger organizationId '${ledger.organizationId}'.`,
      });
    }

    if (entry.sequence !== i + 1) {
      violations.push({
        code: 'SEQUENCE_GAP_OR_ORDER',
        entryIndex: i,
        entryId: entry.entryId,
        message: `Entry sequence ${String(entry.sequence)} out of order; expected ${i + 1}.`,
      });
    }

    if (typeof entry.entryId !== 'string' || entry.entryId.length === 0 || seenEntriesById.has(entry.entryId)) {
      violations.push({
        code: 'DUPLICATE_ENTRY_ID',
        entryIndex: i,
        entryId: typeof entry.entryId === 'string' ? entry.entryId : null,
        message: `Entry id '${String(entry.entryId)}' is empty or duplicated.`,
      });
    }

    if (
      typeof entry.idempotencyKey !== 'string' ||
      entry.idempotencyKey.trim().length === 0 ||
      seenIdempotencyKeys.has(entry.idempotencyKey)
    ) {
      violations.push({
        code: 'DUPLICATE_IDEMPOTENCY_KEY',
        entryIndex: i,
        entryId: entry.entryId,
        message: `Idempotency key '${String(entry.idempotencyKey)}' is empty or duplicated in ledger.`,
      });
    }

    const kindValid = isCreditLedgerEntryKind(entry.kind);
    const amountValid = isPositiveSafeInt(entry.amountCredits);

    if (!amountValid) {
      violations.push({
        code: 'INVALID_AMOUNT_VALUE',
        entryIndex: i,
        entryId: entry.entryId,
        message: `Entry amountCredits '${String(entry.amountCredits)}' is not a positive safe integer.`,
      });
    }

    let expectedDelta = 0;
    if (!kindValid) {
      violations.push({
        code: 'INVALID_DIRECTION_OR_DELTA',
        entryIndex: i,
        entryId: entry.entryId,
        message: `Entry kind '${String(entry.kind)}' is unsupported.`,
      });
    } else if (amountValid) {
      const expectedDirection = getCreditEntryDirection(entry.kind);
      expectedDelta =
        expectedDirection === 'credit' ? entry.amountCredits : -entry.amountCredits;
      if (
        entry.direction !== expectedDirection ||
        entry.signedDeltaCredits !== expectedDelta
      ) {
        violations.push({
          code: 'INVALID_DIRECTION_OR_DELTA',
          entryIndex: i,
          entryId: entry.entryId,
          message: `Entry direction/signedDeltaCredits mismatch for kind '${entry.kind}' and amount ${entry.amountCredits}.`,
        });
      }
    }

    if (entry.priceCents !== undefined && !isNonNegativeSafeInt(entry.priceCents)) {
      violations.push({
        code: 'INVALID_PRICE_CENTS_VALUE',
        entryIndex: i,
        entryId: entry.entryId,
        message: `Entry priceCents '${String(entry.priceCents)}' is not a non-negative safe integer.`,
      });
    }

    if (!isValidIsoTimestamp(entry.occurredAtIso)) {
      violations.push({
        code: 'INVALID_TIMESTAMP_VALUE',
        entryIndex: i,
        entryId: entry.entryId,
        message: `Entry occurredAtIso '${String(entry.occurredAtIso)}' is not a valid ISO-8601 timestamp.`,
      });
    }

    if (entry.kind === 'refund_reversal') {
      const refId = entry.referenceEntryId;
      const original = refId !== undefined ? seenEntriesById.get(refId) : undefined;
      if (!refId || !original || original.direction !== 'debit') {
        violations.push({
          code: 'INVALID_REVERSAL_REFERENCE',
          entryIndex: i,
          entryId: entry.entryId,
          message: `Reversal entry '${entry.entryId}' must reference a prior debit entry in this ledger.`,
        });
      } else if (amountValid) {
        const nextRefundedTotal = (refundedByDebitId.get(refId) ?? 0) + entry.amountCredits;
        if (nextRefundedTotal > original.amountCredits) {
          violations.push({
            code: 'REFUND_EXCEEDS_ORIGINAL_DEBIT',
            entryIndex: i,
            entryId: entry.entryId,
            message: `Cumulative refunds (${nextRefundedTotal}) exceed original debit (${original.amountCredits}) for entry '${refId}'.`,
          });
        }
        refundedByDebitId.set(refId, nextRefundedTotal);
      }
    }

    if (entry.balanceBefore !== runningBalance) {
      violations.push({
        code: 'BALANCE_BEFORE_MISMATCH',
        entryIndex: i,
        entryId: entry.entryId,
        message: `Entry balanceBefore (${String(entry.balanceBefore)}) does not match running balance (${runningBalance}).`,
      });
    }

    const expectedBalanceAfter = runningBalance + expectedDelta;
    if (expectedBalanceAfter < 0) {
      violations.push({
        code: 'NEGATIVE_RUNNING_BALANCE',
        entryIndex: i,
        entryId: entry.entryId,
        message: `Running balance dropped below zero (${expectedBalanceAfter}) at entry '${entry.entryId}'.`,
      });
    }

    if (entry.balanceAfter !== expectedBalanceAfter) {
      violations.push({
        code: 'BALANCE_AFTER_MISMATCH',
        entryIndex: i,
        entryId: entry.entryId,
        message: `Entry balanceAfter (${String(entry.balanceAfter)}) does not match recomputed balance (${expectedBalanceAfter}).`,
      });
    }

    if (
      typeof entry.prevEntrySha256 !== 'string' ||
      !constantTimeEqualStrings(entry.prevEntrySha256, expectedPrevSha256)
    ) {
      violations.push({
        code: 'PREV_HASH_CHAIN_BROKEN',
        entryIndex: i,
        entryId: entry.entryId,
        message: `Entry prevEntrySha256 does not match expected predecessor digest at index ${i}.`,
      });
    }

    const recomputedHash = await computeEntrySha256(entry);
    if (
      typeof entry.entrySha256 !== 'string' ||
      !constantTimeEqualStrings(entry.entrySha256, recomputedHash)
    ) {
      violations.push({
        code: 'ENTRY_HASH_MISMATCH',
        entryIndex: i,
        entryId: entry.entryId,
        message: `Entry SHA-256 digest mismatch at index ${i}; entry payload was tampered.`,
      });
    }

    if (typeof entry.entryId === 'string' && entry.entryId.length > 0 && !seenEntriesById.has(entry.entryId)) {
      seenEntriesById.set(entry.entryId, entry);
    }
    if (typeof entry.idempotencyKey === 'string' && entry.idempotencyKey.trim().length > 0) {
      seenIdempotencyKeys.add(entry.idempotencyKey);
    }

    runningBalance = expectedBalanceAfter;
    expectedPrevSha256 = recomputedHash;
  }

  if (
    typeof ledger.headSha256 !== 'string' ||
    !constantTimeEqualStrings(ledger.headSha256, expectedPrevSha256)
  ) {
    violations.push({
      code: 'HEAD_HASH_MISMATCH',
      entryIndex: null,
      entryId: null,
      message: 'Ledger headSha256 does not match recomputed tip of the entry hash chain.',
    });
  }

  if (ledger.currentBalanceCredits !== runningBalance) {
    violations.push({
      code: 'STORED_BALANCE_MISMATCH',
      entryIndex: null,
      entryId: null,
      message: `Ledger currentBalanceCredits (${String(ledger.currentBalanceCredits)}) does not match recomputed balance (${runningBalance}).`,
    });
  }

  const indexKeys = Object.keys(ledger.idempotencyIndex);
  let indexConsistent = indexKeys.length === ledger.entries.length;
  if (indexConsistent) {
    for (let i = 0; i < ledger.entries.length; i += 1) {
      const entry = ledger.entries[i];
      if (!entry) {
        indexConsistent = false;
        break;
      }
      if (
        !Object.prototype.hasOwnProperty.call(ledger.idempotencyIndex, entry.idempotencyKey) ||
        ledger.idempotencyIndex[entry.idempotencyKey] !== i
      ) {
        indexConsistent = false;
        break;
      }
    }
  }
  if (!indexConsistent) {
    violations.push({
      code: 'IDEMPOTENCY_INDEX_MISMATCH',
      entryIndex: null,
      entryId: null,
      message: 'Ledger idempotencyIndex does not exactly match the committed entries.',
    });
  }

  return {
    valid: violations.length === 0,
    organizationId: ledger.organizationId,
    entryCount: ledger.entries.length,
    computedBalanceCredits: runningBalance,
    storedBalanceCredits: ledger.currentBalanceCredits,
    expectedHeadSha256: expectedPrevSha256,
    storedHeadSha256: ledger.headSha256,
    violations,
  };
}
