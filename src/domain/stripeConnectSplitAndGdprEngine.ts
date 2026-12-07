// AGPL-3.0-only — Clean-room Canonical Billing Catalog, Stripe Connect 80/15/5 Split Engine,
// Mercado Pago Pix/Card Reconciler, LGPD Crypto-Shredding Erasure & Offline Stripe Live Update Plan (AT-140).

/**
 * Pure, deterministic, browser- and Node 22-compatible revenue, payout-split,
 * payment-reconciliation, and LGPD right-to-erasure domain engine.
 *
 * Strictly zero `node:*` imports, zero network I/O, zero live Stripe/Supabase API calls,
 * zero secret material. All financial math uses exact BigInt/safe-integer BRL centavos.
 */

import {
  constantTimeEqualStrings,
  hmacSha256Hex,
  isSha256Hex64,
  sha256HexFromCanonicalJson,
  sha256HexFromText,
} from './cryptoCanonicalCore.ts';
import { formatBrlCents } from './plansAndCreditsLedger.ts';

// ============================================================================
// 1. Canonical Billing SKUs & Pro Annual R$ 490,00 Pricing Alignment
// ============================================================================

export const BILLING_CATALOG_SCHEMA_VERSION = 'ecbyts.canonical-billing-catalog/2.0.0' as const;

export const PRO_MONTHLY_PRICE_CENTS = 4_900 as const; // R$ 49,00/mês
export const PRO_ANNUAL_PRICE_CENTS = 49_000 as const; // R$ 490,00/ano (2 meses grátis / 16.67% desconto)
export const PRO_ANNUAL_FREE_MONTHS = 2 as const;
export const PRO_ANNUAL_SAVINGS_CENTS = 9_800 as const; // 12 * 4900 - 49000 = 9800
export const PRO_ANNUAL_DISCOUNT_PCT = 16.67 as const;
export const PRO_ANNUAL_DISCOUNT_BPS = 1667 as const;
export const ISO14021_SEAL_REGISTRATION_CENTS = 2_500 as const; // R$ 25,00

export const CANONICAL_BILLING_SKU_CODES = [
  'free_local_ecbt_small',
  'pro_monthly',
  'pro_annual',
  'enterprise_cloud_13t',
  'iso14021_seal_registration',
  'course_corporate_ai_consulting',
] as const;

export type CanonicalBillingSkuCode = (typeof CANONICAL_BILLING_SKU_CODES)[number];

export type CanonicalBillingModel =
  | 'free_local'
  | 'subscription'
  | 'one_time'
  | 'custom_contract'
  | 'custom_proposal';

export type CanonicalLicenseScope = 'AGPL-3.0-only' | 'PROPRIETARY_COMMERCIAL';

export interface CanonicalBillingSkuDefinition {
  readonly skuCode: CanonicalBillingSkuCode;
  readonly displayNamePtBr: string;
  readonly category: 'plan' | 'seal' | 'consulting';
  readonly billingModel: CanonicalBillingModel;
  readonly currency: 'BRL';
  readonly amountCents: number | null;
  readonly formattedPriceBrl: string;
  readonly recurringInterval?: 'month' | 'year';
  readonly annualSavingsCents?: number;
  readonly annualDiscountPct?: number;
  readonly freeMonthsCount?: number;
  readonly unlimitedLocal: boolean;
  readonly licenseScope: CanonicalLicenseScope;
  readonly stripeProductMetadataKey: 'ecbyts_sku';
  readonly descriptionPtBr: string;
}

export const CANONICAL_BILLING_SKUS: readonly CanonicalBillingSkuDefinition[] = Object.freeze([
  Object.freeze({
    skuCode: 'free_local_ecbt_small',
    displayNamePtBr: 'Free Local (ecbt-small open-source)',
    category: 'plan',
    billingModel: 'free_local',
    currency: 'BRL',
    amountCents: 0,
    formattedPriceBrl: 'R$ 0,00',
    unlimitedLocal: true,
    licenseScope: 'AGPL-3.0-only',
    stripeProductMetadataKey: 'ecbyts_sku',
    descriptionPtBr:
      'Execução local ilimitada do modelo aberto ecbt-small sob GNU AGPL-3.0-only em CPU/GPU do usuário, sem bloqueio de projetos locais.',
  }),
  Object.freeze({
    skuCode: 'pro_monthly',
    displayNamePtBr: 'Plano Pro Mensal',
    category: 'plan',
    billingModel: 'subscription',
    currency: 'BRL',
    amountCents: PRO_MONTHLY_PRICE_CENTS,
    formattedPriceBrl: 'R$ 49,00/mês',
    recurringInterval: 'month',
    unlimitedLocal: true,
    licenseScope: 'PROPRIETARY_COMMERCIAL',
    stripeProductMetadataKey: 'ecbyts_sku',
    descriptionPtBr:
      'Sincronização em nuvem, selos públicos ISO 14021 ilimitados para a equipe, quórum de testemunhas, workspaces colaborativos e créditos mensais de computação.',
  }),
  Object.freeze({
    skuCode: 'pro_annual',
    displayNamePtBr: 'Plano Pro Anual (2 meses grátis)',
    category: 'plan',
    billingModel: 'subscription',
    currency: 'BRL',
    amountCents: PRO_ANNUAL_PRICE_CENTS,
    formattedPriceBrl: 'R$ 490,00/ano',
    recurringInterval: 'year',
    annualSavingsCents: PRO_ANNUAL_SAVINGS_CENTS,
    annualDiscountPct: PRO_ANNUAL_DISCOUNT_PCT,
    freeMonthsCount: PRO_ANNUAL_FREE_MONTHS,
    unlimitedLocal: true,
    licenseScope: 'PROPRIETARY_COMMERCIAL',
    stripeProductMetadataKey: 'ecbyts_sku',
    descriptionPtBr:
      'Plano Pro com cobrança anual de R$ 490,00 (equivalente a 10 mensalidades · 2 meses grátis / 16,67% de desconto) com selos públicos ISO 14021 ilimitados inclusos.',
  }),
  Object.freeze({
    skuCode: 'enterprise_cloud_13t',
    displayNamePtBr: 'Enterprise Cloud & Modelo 13T Dedicado',
    category: 'plan',
    billingModel: 'custom_contract',
    currency: 'BRL',
    amountCents: null,
    formattedPriceBrl: 'Sob contrato',
    unlimitedLocal: true,
    licenseScope: 'PROPRIETARY_COMMERCIAL',
    stripeProductMetadataKey: 'ecbyts_sku',
    descriptionPtBr:
      'Infraestrutura dedicada, SSO SAML 2.0, SLA contratual e acesso proprietário ao modelo fechado 13T sob licença comercial.',
  }),
  Object.freeze({
    skuCode: 'iso14021_seal_registration',
    displayNamePtBr: 'Selo / Registro de Autodeclaração ISO 14021',
    category: 'seal',
    billingModel: 'one_time',
    currency: 'BRL',
    amountCents: ISO14021_SEAL_REGISTRATION_CENTS,
    formattedPriceBrl: 'R$ 25,00',
    unlimitedLocal: true,
    licenseScope: 'PROPRIETARY_COMMERCIAL',
    stripeProductMetadataKey: 'ecbyts_sku',
    descriptionPtBr:
      'Registro público verificável avulso com QR Code e hash SHA-256 (preço fixo R$ 25,00 por projeto no Free após 20 selos grátis; ilimitado no Pro/Enterprise; Modelador, RL e Auditor convidados pagam R$ 0,00).',
  }),
  Object.freeze({
    skuCode: 'course_corporate_ai_consulting',
    displayNamePtBr: 'Curso IA Corporativo & Consultoria Técnica',
    category: 'consulting',
    billingModel: 'custom_proposal',
    currency: 'BRL',
    amountCents: null,
    formattedPriceBrl: 'Sob proposta',
    unlimitedLocal: true,
    licenseScope: 'PROPRIETARY_COMMERCIAL',
    stripeProductMetadataKey: 'ecbyts_sku',
    descriptionPtBr:
      'Capacitação corporativa in-company em IA aplicada à engenharia ambiental e consultoria sob medida de Gêmeos Digitais.',
  }),
]);

export const CANONICAL_BILLING_SKU_BY_CODE: Readonly<
  Record<CanonicalBillingSkuCode, CanonicalBillingSkuDefinition>
> = Object.freeze(
  CANONICAL_BILLING_SKUS.reduce<Record<string, CanonicalBillingSkuDefinition>>((acc, sku) => {
    acc[sku.skuCode] = sku;
    return acc;
  }, {}) as Record<CanonicalBillingSkuCode, CanonicalBillingSkuDefinition>,
);

export function isCanonicalBillingSkuCode(value: unknown): value is CanonicalBillingSkuCode {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(CANONICAL_BILLING_SKU_BY_CODE, value)
  );
}

export function resolveCanonicalBillingSku(
  code: CanonicalBillingSkuCode,
): CanonicalBillingSkuDefinition {
  return CANONICAL_BILLING_SKU_BY_CODE[code];
}

export interface ProAnnualDiscountBreakdown {
  readonly monthlyCents: number;
  readonly twelveMonthsUndiscountedCents: number;
  readonly annualCents: number;
  readonly savingsCents: number;
  readonly freeMonthsEquivalent: number;
  readonly discountPctRounded: number;
  readonly formattedAnnualBrl: string;
  readonly formattedSavingsBrl: string;
}

export function computeProAnnualDiscountBreakdown(): ProAnnualDiscountBreakdown {
  const twelveMonths = PRO_MONTHLY_PRICE_CENTS * 12;
  const savings = twelveMonths - PRO_ANNUAL_PRICE_CENTS;
  const discountPctRounded = Math.round((savings / twelveMonths) * 10000) / 100;
  return Object.freeze({
    monthlyCents: PRO_MONTHLY_PRICE_CENTS,
    twelveMonthsUndiscountedCents: twelveMonths,
    annualCents: PRO_ANNUAL_PRICE_CENTS,
    savingsCents: savings,
    freeMonthsEquivalent: Math.floor(savings / PRO_MONTHLY_PRICE_CENTS),
    discountPctRounded,
    formattedAnnualBrl: formatBrlCents(PRO_ANNUAL_PRICE_CENTS),
    formattedSavingsBrl: formatBrlCents(savings),
  });
}

// ============================================================================
// 2. Stripe Connect 80 / 15 / 5 Split Payload Engine (0% Platform Fee)
// ============================================================================

export const STRIPE_CONNECT_80155_SCHEMA_VERSION =
  'ecbyts.stripe-connect-80155/1.0.0' as const;

export const PRIZE_SPLIT_MODELER_BPS = 8_000 as const; // 80.00%
export const PRIZE_SPLIT_ORIGINATOR_BPS = 1_500 as const; // 15.00%
export const PRIZE_SPLIT_NGO_BPS = 500 as const; // 5.00%
export const PRIZE_SPLIT_PLATFORM_FEE_BPS = 0 as const; // 0.00% (zero platform fee)
export const PRIZE_SPLIT_TOTAL_BPS = 10_000 as const;

export type ConnectSplitRecipientRole = 'modeler' | 'originator' | 'ngo';

export interface ConnectAccountKycStatus {
  readonly chargesEnabled: boolean;
  readonly payoutsEnabled: boolean;
}

export interface ConnectSplitRecipientInput {
  readonly recipientId: string;
  readonly displayName: string;
  readonly connectAccountId: string;
  readonly weight: number;
  readonly kyc: ConnectAccountKycStatus;
}

export interface StripeConnect80155SplitInput {
  readonly bountyId: string;
  readonly workspaceId: string;
  readonly currency: 'BRL' | 'brl';
  readonly grossAmountCents: number;
  readonly settlementReceiptSha256: string;
  readonly sourceTransactionId?: string;
  readonly modelers: readonly ConnectSplitRecipientInput[];
  readonly keyOriginators: readonly ConnectSplitRecipientInput[];
  readonly environmentalNgos: readonly ConnectSplitRecipientInput[];
}

export interface StripeConnectTransferMetadata {
  readonly ecbyts_bounty_id: string;
  readonly ecbyts_workspace_id: string;
  readonly ecbyts_recipient_role: ConnectSplitRecipientRole;
  readonly ecbyts_recipient_id: string;
  readonly ecbyts_split_model: '80_15_5_zero_platform_fee';
  readonly ecbyts_settlement_sha256: string;
}

export interface StripeConnectTransferIntent {
  readonly role: ConnectSplitRecipientRole;
  readonly recipientId: string;
  readonly displayName: string;
  readonly idempotencyKey: string;
  readonly amount: number;
  readonly currency: 'brl';
  readonly destination: string;
  readonly transfer_group: string;
  readonly application_fee_amount: 0;
  readonly source_transaction?: string;
  readonly description: string;
  readonly metadata: StripeConnectTransferMetadata;
}

export interface BlockedConnectKycRecipient {
  readonly role: ConnectSplitRecipientRole;
  readonly recipientId: string;
  readonly connectAccountId: string;
  readonly chargesEnabled: boolean;
  readonly payoutsEnabled: boolean;
}

export type StripeConnect80155ErrorCode =
  | 'INVALID_BOUNTY_OR_WORKSPACE_ID'
  | 'INVALID_GROSS_AMOUNT_CENTS'
  | 'INVALID_CURRENCY'
  | 'INVALID_SETTLEMENT_DIGEST'
  | 'EMPTY_RECIPIENT_POOL'
  | 'INVALID_RECIPIENT_INPUT'
  | 'DUPLICATE_RECIPIENT'
  | 'RECIPIENT_KYC_INCOMPLETE';

export type StripeConnect80155SplitResult =
  | {
      readonly ok: true;
      readonly schemaVersion: typeof STRIPE_CONNECT_80155_SCHEMA_VERSION;
      readonly bountyId: string;
      readonly workspaceId: string;
      readonly currency: 'brl';
      readonly transferGroup: string;
      readonly grossAmountCents: number;
      readonly modelerPoolCents: number;
      readonly originatorPoolCents: number;
      readonly ngoPoolCents: number;
      readonly platformFeeCents: 0;
      readonly applicationFeeAmount: 0;
      readonly conservedExactCents: true;
      readonly transfers: readonly StripeConnectTransferIntent[];
      readonly planSha256: string;
    }
  | {
      readonly ok: false;
      readonly errorCode: StripeConnect80155ErrorCode;
      readonly message: string;
      readonly blockedRecipients?: readonly BlockedConnectKycRecipient[];
    };

const STRIPE_CONNECT_ACCT_RE = /^acct_[A-Za-z0-9]{8,64}$/;
const SAFE_ID_SEGMENT_RE = /^[A-Za-z0-9._:-]{2,96}$/;

function isPositiveSafeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function isNonNegativeSafeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

interface WeightedAllocationItem {
  readonly key: string;
  readonly weight: bigint;
  readonly tieOrder: number;
}

/**
 * Largest-remainder (Hamilton) exact BigInt integer-cent allocator.
 * Guarantees sum(allocated) === totalCents with deterministic tie-breaking.
 */
function allocateExactCentsByWeight(
  totalCents: number,
  items: readonly WeightedAllocationItem[],
): ReadonlyMap<string, number> {
  const result = new Map<string, number>();
  if (items.length === 0) {
    return result;
  }
  const totalBig = BigInt(totalCents);
  let weightSum = 0n;
  for (const item of items) {
    weightSum += item.weight;
  }
  if (weightSum <= 0n || totalBig === 0n) {
    for (const item of items) {
      result.set(item.key, 0);
    }
    return result;
  }

  interface FloorRow {
    readonly key: string;
    readonly tieOrder: number;
    floorCents: bigint;
    readonly remainder: bigint;
  }

  const rows: FloorRow[] = [];
  let sumFloor = 0n;
  for (const item of items) {
    const num = totalBig * item.weight;
    const floorCents = num / weightSum;
    const remainder = num % weightSum;
    sumFloor += floorCents;
    rows.push({
      key: item.key,
      tieOrder: item.tieOrder,
      floorCents,
      remainder,
    });
  }

  let leftover = totalBig - sumFloor;
  const sortedForRemainder = [...rows].sort((left, right) => {
    if (left.remainder > right.remainder) return -1;
    if (left.remainder < right.remainder) return 1;
    if (left.tieOrder !== right.tieOrder) return left.tieOrder - right.tieOrder;
    return left.key < right.key ? -1 : left.key > right.key ? 1 : 0;
  });

  let cursor = 0;
  while (leftover > 0n && sortedForRemainder.length > 0) {
    const target = sortedForRemainder[cursor % sortedForRemainder.length];
    if (target !== undefined) {
      target.floorCents += 1n;
      leftover -= 1n;
    }
    cursor += 1;
  }

  for (const row of rows) {
    result.set(row.key, Number(row.floorCents));
  }
  return result;
}

/**
 * Builds deterministic, idempotency-keyed Stripe Connect transfer payloads for
 * the /prize 80% Modelers / 15% Open-Source .ecbt Key Originators / 5% Environmental
 * Open-Source NGOs split with 0% Ecbyts platform fee (`application_fee_amount: 0`),
 * exact cent conservation, and mandatory KYC pre-check.
 */
export async function buildStripeConnect80155Transfers(
  input: StripeConnect80155SplitInput,
): Promise<StripeConnect80155SplitResult> {
  const bountyId = input.bountyId.trim();
  const workspaceId = input.workspaceId.trim();
  if (!SAFE_ID_SEGMENT_RE.test(bountyId) || !SAFE_ID_SEGMENT_RE.test(workspaceId)) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_BOUNTY_OR_WORKSPACE_ID',
      message: 'bountyId and workspaceId must be valid non-empty identifier tokens.',
    });
  }

  if (input.currency !== 'BRL' && input.currency !== 'brl') {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_CURRENCY',
      message: 'Stripe Connect 80/15/5 prize transfers strictly require BRL currency.',
    });
  }

  if (!isPositiveSafeInt(input.grossAmountCents)) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_GROSS_AMOUNT_CENTS',
      message: 'grossAmountCents must be a positive safe integer in centavos.',
    });
  }

  if (!isSha256Hex64(input.settlementReceiptSha256)) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_SETTLEMENT_DIGEST',
      message: 'settlementReceiptSha256 must be a lowercase 64-character SHA-256 hex digest.',
    });
  }

  if (
    input.modelers.length === 0 ||
    input.keyOriginators.length === 0 ||
    input.environmentalNgos.length === 0
  ) {
    return Object.freeze({
      ok: false,
      errorCode: 'EMPTY_RECIPIENT_POOL',
      message:
        'All three recipient pools (modelers 80%, keyOriginators 15%, environmentalNgos 5%) must have at least one recipient.',
    });
  }

  const pools: readonly {
    readonly role: ConnectSplitRecipientRole;
    readonly recipients: readonly ConnectSplitRecipientInput[];
  }[] = [
    { role: 'modeler', recipients: input.modelers },
    { role: 'originator', recipients: input.keyOriginators },
    { role: 'ngo', recipients: input.environmentalNgos },
  ];

  const seenRoleRecipient = new Set<string>();
  const blockedKyc: BlockedConnectKycRecipient[] = [];

  for (const pool of pools) {
    for (const recipient of pool.recipients) {
      const recId = recipient.recipientId.trim();
      const displayName = recipient.displayName.trim();
      const acctId = recipient.connectAccountId.trim();
      if (
        !SAFE_ID_SEGMENT_RE.test(recId) ||
        displayName.length === 0 ||
        !STRIPE_CONNECT_ACCT_RE.test(acctId) ||
        !isPositiveSafeInt(recipient.weight)
      ) {
        return Object.freeze({
          ok: false,
          errorCode: 'INVALID_RECIPIENT_INPUT',
          message: `Invalid recipient configuration in "${pool.role}" pool for "${recipient.recipientId}".`,
        });
      }

      const dedupKey = `${pool.role}::${recId}`;
      if (seenRoleRecipient.has(dedupKey)) {
        return Object.freeze({
          ok: false,
          errorCode: 'DUPLICATE_RECIPIENT',
          message: `Duplicate recipient "${recId}" in "${pool.role}" pool.`,
        });
      }
      seenRoleRecipient.add(dedupKey);

      if (!recipient.kyc.chargesEnabled || !recipient.kyc.payoutsEnabled) {
        blockedKyc.push(
          Object.freeze({
            role: pool.role,
            recipientId: recId,
            connectAccountId: acctId,
            chargesEnabled: recipient.kyc.chargesEnabled,
            payoutsEnabled: recipient.kyc.payoutsEnabled,
          }),
        );
      }
    }
  }

  if (blockedKyc.length > 0) {
    return Object.freeze({
      ok: false,
      errorCode: 'RECIPIENT_KYC_INCOMPLETE',
      message: `Transfer plan blocked: ${blockedKyc.length} recipient account(s) do not have both charges_enabled and payouts_enabled.`,
      blockedRecipients: Object.freeze(blockedKyc),
    });
  }

  // Exact BigInt 80/15/5 pool split with 0% Ecbyts platform fee.
  const poolAllocations = allocateExactCentsByWeight(input.grossAmountCents, [
    { key: 'modeler', weight: BigInt(PRIZE_SPLIT_MODELER_BPS), tieOrder: 0 },
    { key: 'originator', weight: BigInt(PRIZE_SPLIT_ORIGINATOR_BPS), tieOrder: 1 },
    { key: 'ngo', weight: BigInt(PRIZE_SPLIT_NGO_BPS), tieOrder: 2 },
  ]);

  const modelerPoolCents = poolAllocations.get('modeler') ?? 0;
  const originatorPoolCents = poolAllocations.get('originator') ?? 0;
  const ngoPoolCents = poolAllocations.get('ngo') ?? 0;

  const transferGroup = `ecbyts_prize_${bountyId.replace(/[^A-Za-z0-9_-]/g, '_')}`;
  const trimmedSourceTx = input.sourceTransactionId?.trim();
  const validSourceTx =
    trimmedSourceTx !== undefined && trimmedSourceTx.length > 0 ? trimmedSourceTx : undefined;

  const transfers: StripeConnectTransferIntent[] = [];
  const poolCentsByRole: Readonly<Record<ConnectSplitRecipientRole, number>> = {
    modeler: modelerPoolCents,
    originator: originatorPoolCents,
    ngo: ngoPoolCents,
  };

  for (const pool of pools) {
    const poolTotal = poolCentsByRole[pool.role];
    const sortedRecipients = [...pool.recipients].sort((a, b) =>
      a.recipientId.trim() < b.recipientId.trim()
        ? -1
        : a.recipientId.trim() > b.recipientId.trim()
          ? 1
          : 0,
    );
    const weightedItems: WeightedAllocationItem[] = sortedRecipients.map((r, idx) => ({
      key: r.recipientId.trim(),
      weight: BigInt(r.weight),
      tieOrder: idx,
    }));
    const recipientAlloc = allocateExactCentsByWeight(poolTotal, weightedItems);

    for (const recipient of sortedRecipients) {
      const recId = recipient.recipientId.trim();
      const amount = recipientAlloc.get(recId) ?? 0;
      if (amount <= 0) {
        continue;
      }

      const idempDigest = await sha256HexFromCanonicalJson({
        v: 1,
        transferGroup,
        bountyId,
        workspaceId,
        role: pool.role,
        recipientId: recId,
        destination: recipient.connectAccountId.trim(),
        amount,
        settlementReceiptSha256: input.settlementReceiptSha256,
      });
      const idempotencyKey = `tr_80155_${idempDigest.slice(0, 32)}`;

      const roleLabelPtBr =
        pool.role === 'modeler'
          ? 'Rateio Prêmio Modelador (80%)'
          : pool.role === 'originator'
            ? 'Royalty Originador Chave .ecbt Open-Source (15%)'
            : 'Repasse ONG Ambiental Open-Source (5%)';

      const metadata: StripeConnectTransferMetadata = Object.freeze({
        ecbyts_bounty_id: bountyId,
        ecbyts_workspace_id: workspaceId,
        ecbyts_recipient_role: pool.role,
        ecbyts_recipient_id: recId,
        ecbyts_split_model: '80_15_5_zero_platform_fee',
        ecbyts_settlement_sha256: input.settlementReceiptSha256,
      });

      transfers.push(
        Object.freeze({
          role: pool.role,
          recipientId: recId,
          displayName: recipient.displayName.trim(),
          idempotencyKey,
          amount,
          currency: 'brl',
          destination: recipient.connectAccountId.trim(),
          transfer_group: transferGroup,
          application_fee_amount: 0,
          ...(validSourceTx !== undefined ? { source_transaction: validSourceTx } : {}),
          description: `${roleLabelPtBr} — ${bountyId}`,
          metadata,
        }),
      );
    }
  }

  const totalTransferredCents = transfers.reduce((acc, item) => acc + item.amount, 0);
  if (
    totalTransferredCents !== input.grossAmountCents ||
    modelerPoolCents + originatorPoolCents + ngoPoolCents !== input.grossAmountCents
  ) {
    throw new Error('Internal invariant breach: exact cent conservation violated.');
  }

  const planPayload = {
    schemaVersion: STRIPE_CONNECT_80155_SCHEMA_VERSION,
    bountyId,
    workspaceId,
    currency: 'brl' as const,
    transferGroup,
    grossAmountCents: input.grossAmountCents,
    modelerPoolCents,
    originatorPoolCents,
    ngoPoolCents,
    platformFeeCents: 0 as const,
    applicationFeeAmount: 0 as const,
    transfers,
  };
  const planSha256 = await sha256HexFromCanonicalJson(planPayload);

  return Object.freeze({
    ok: true,
    ...planPayload,
    conservedExactCents: true,
    planSha256,
  });
}

// ============================================================================
// 3. Mercado Pago Pix & Card Webhook Reconciler
// ============================================================================

export const MERCADO_PAGO_DEFAULT_TOLERANCE_SEC = 300 as const;

export type MercadoPagoPaymentStatus = 'approved' | 'pending' | 'refunded' | 'chargeback';
export type MercadoPagoPaymentMethod = 'pix' | 'credit_card' | 'debit_card';

export interface MercadoPagoPaymentNotification {
  readonly notificationId: string;
  readonly paymentId: string;
  readonly workspaceId: string;
  readonly buyerAccountId: string;
  readonly skuCode: CanonicalBillingSkuCode;
  readonly paymentMethod: MercadoPagoPaymentMethod;
  readonly status: MercadoPagoPaymentStatus;
  readonly currency: 'BRL';
  readonly amountCents: number;
  readonly occurredAtIso: string;
  readonly sealId?: string;
  readonly pixEndToEndId?: string;
}

export interface ReconcileMercadoPagoPaymentInput {
  readonly webhookSecret: string;
  readonly xSignatureHeader: string;
  readonly xRequestId: string;
  readonly nowEpochSec: number;
  readonly toleranceSec?: number;
  /**
   * Required positive safe integer (in BRL centavos) from authoritative server-side order state
   * when reconciling custom-contract/custom-proposal SKUs (`sku.amountCents === null`, e.g.
   * `enterprise_cloud_13t` or `course_corporate_ai_consulting`).
   */
  readonly expectedOrderAmountCents?: number;
  readonly notification: MercadoPagoPaymentNotification;
}

export interface MercadoPagoProcessedEvent {
  readonly notificationId: string;
  readonly paymentId: string;
  readonly status: MercadoPagoPaymentStatus;
  readonly occurredAtIso: string;
  readonly outcome: 'APPLIED' | 'OUT_OF_ORDER_IGNORED';
}

export interface MercadoPagoOrderRecord {
  readonly paymentId: string;
  readonly workspaceId: string;
  readonly buyerAccountId: string;
  readonly skuCode: CanonicalBillingSkuCode;
  readonly paymentMethod: MercadoPagoPaymentMethod;
  readonly currency: 'BRL';
  readonly amountCents: number;
  readonly status: MercadoPagoPaymentStatus;
  readonly pixEndToEndId?: string;
  readonly lastNotificationId: string;
  readonly updatedAtIso: string;
}

export interface WorkspaceEntitlementRecord {
  readonly entitlementKey: string;
  readonly workspaceId: string;
  readonly buyerAccountId: string;
  readonly skuCode: CanonicalBillingSkuCode;
  readonly status: 'pending_payment' | 'active' | 'canceled' | 'revoked_chargeback';
  readonly sourcePaymentId: string;
  readonly updatedAtIso: string;
}

export interface SealEntitlementGrant {
  readonly orderPaymentId: string;
  readonly workspaceId: string;
  readonly sealId: string;
  readonly status: 'pending_payment' | 'issued_entitled' | 'revoked_refund' | 'revoked_chargeback';
  readonly updatedAtIso: string;
}

export interface MercadoPagoReconciliationState {
  readonly processedNotificationIds: Readonly<Record<string, MercadoPagoProcessedEvent>>;
  readonly ordersByPaymentId: Readonly<Record<string, MercadoPagoOrderRecord>>;
  readonly entitlementsByKey: Readonly<Record<string, WorkspaceEntitlementRecord>>;
  readonly sealGrantsByOrderId: Readonly<Record<string, SealEntitlementGrant>>;
}

export type MercadoPagoReconcileErrorCode =
  | 'INVALID_WEBHOOK_SECRET'
  | 'INVALID_SIGNATURE_STRUCTURE'
  | 'SIGNATURE_TIMESTAMP_EXPIRED'
  | 'SIGNATURE_MISMATCH'
  | 'INVALID_NOTIFICATION_PAYLOAD'
  | 'CUSTOM_SKU_EXPECTED_AMOUNT_REQUIRED'
  | 'SKU_PRICE_MISMATCH';

export type MercadoPagoReconcileOutcome =
  | 'APPLIED'
  | 'IDEMPOTENT_REPLAY'
  | 'OUT_OF_ORDER_IGNORED';

export type MercadoPagoReconcileResult =
  | {
      readonly ok: true;
      readonly outcome: MercadoPagoReconcileOutcome;
      readonly paymentId: string;
      readonly status: MercadoPagoPaymentStatus;
      readonly state: MercadoPagoReconciliationState;
      readonly entitlementUpdated: boolean;
      readonly reconciliationDigestSha256: string;
      readonly message: string;
    }
  | {
      readonly ok: false;
      readonly errorCode: MercadoPagoReconcileErrorCode;
      readonly state: MercadoPagoReconciliationState;
      readonly message: string;
    };

export function createEmptyMercadoPagoReconciliationState(): MercadoPagoReconciliationState {
  return Object.freeze({
    processedNotificationIds: Object.freeze({}),
    ordersByPaymentId: Object.freeze({}),
    entitlementsByKey: Object.freeze({}),
    sealGrantsByOrderId: Object.freeze({}),
  });
}

function buildMercadoPagoSignatureManifest(
  dataId: string,
  requestId: string,
  timestampSec: number,
): string {
  return `id:${dataId};request-id:${requestId};ts:${timestampSec};`;
}

/**
 * Generates an official Mercado Pago `x-signature` header (`ts=<epoch>,v1=<hmac_hex>`)
 * using WebCrypto HMAC-SHA256 for deterministic verification and testing.
 */
export async function signMercadoPagoNotificationHeader(params: {
  readonly dataId: string;
  readonly requestId: string;
  readonly timestampSec: number;
  readonly secret: string;
}): Promise<string> {
  const manifest = buildMercadoPagoSignatureManifest(
    params.dataId.trim(),
    params.requestId.trim(),
    params.timestampSec,
  );
  const digest = await hmacSha256Hex(params.secret, manifest);
  return `ts=${params.timestampSec},v1=${digest}`;
}

interface ParsedMpHeader {
  readonly ok: true;
  readonly timestampSec: number;
  readonly v1Hex: string;
}

function parseMercadoPagoXSignatureHeader(
  header: string,
): ParsedMpHeader | { readonly ok: false; readonly message: string } {
  const trimmed = header.trim();
  if (trimmed.length === 0) {
    return { ok: false, message: 'x-signature header is empty.' };
  }
  const parts = trimmed.split(',');
  let tsRaw: string | null = null;
  let v1Hex: string | null = null;

  for (const rawPart of parts) {
    const part = rawPart.trim();
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0 || eqIndex === part.length - 1) {
      return { ok: false, message: 'x-signature header must use key=value comma-separated pairs.' };
    }
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    if (key === 'ts') {
      tsRaw = val;
    } else if (key === 'v1') {
      v1Hex = val.toLowerCase();
    }
  }

  if (tsRaw === null || !/^\d{9,13}$/.test(tsRaw)) {
    return { ok: false, message: 'x-signature header missing valid numeric ts field.' };
  }
  if (v1Hex === null || !isSha256Hex64(v1Hex)) {
    return { ok: false, message: 'x-signature header missing valid 64-hex v1 HMAC digest.' };
  }

  const timestampSec = Number(tsRaw);
  if (!Number.isSafeInteger(timestampSec) || timestampSec <= 0) {
    return { ok: false, message: 'x-signature ts is out of safe integer bounds.' };
  }
  return { ok: true, timestampSec, v1Hex };
}

function isValidMpStatus(value: unknown): value is MercadoPagoPaymentStatus {
  return (
    value === 'approved' ||
    value === 'pending' ||
    value === 'refunded' ||
    value === 'chargeback'
  );
}

function isValidMpMethod(value: unknown): value is MercadoPagoPaymentMethod {
  return value === 'pix' || value === 'credit_card' || value === 'debit_card';
}

const MP_STATUS_PRECEDENCE: Readonly<Record<MercadoPagoPaymentStatus, number>> = Object.freeze({
  pending: 1,
  approved: 2,
  refunded: 3,
  chargeback: 4,
});

/**
 * Validates Mercado Pago HMAC `x-signature` structure + replay tolerance, enforces
 * strict notification idempotency and monotonic status transitions, and updates
 * workspace license or ISO 14021 seal entitlements deterministically.
 */
export async function reconcileMercadoPagoPayment(
  input: ReconcileMercadoPagoPaymentInput,
  currentState?: MercadoPagoReconciliationState,
): Promise<MercadoPagoReconcileResult> {
  const state = currentState ?? createEmptyMercadoPagoReconciliationState();

  if (typeof input.webhookSecret !== 'string' || input.webhookSecret.trim().length < 8) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_WEBHOOK_SECRET',
      state,
      message: 'Mercado Pago webhookSecret must be a non-empty string (>= 8 characters).',
    });
  }

  const toleranceSec = input.toleranceSec ?? MERCADO_PAGO_DEFAULT_TOLERANCE_SEC;
  if (!isPositiveSafeInt(input.nowEpochSec) || !isNonNegativeSafeInt(toleranceSec)) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_NOTIFICATION_PAYLOAD',
      state,
      message: 'nowEpochSec must be a positive safe integer and toleranceSec non-negative.',
    });
  }

  const n = input.notification;
  const notificationId = n.notificationId.trim();
  const paymentId = n.paymentId.trim();
  const requestId = input.xRequestId.trim();
  const workspaceId = n.workspaceId.trim();
  const buyerAccountId = n.buyerAccountId.trim();

  if (
    notificationId.length < 4 ||
    paymentId.length < 3 ||
    requestId.length < 3 ||
    /[;\r\n]/.test(paymentId) ||
    /[;\r\n]/.test(requestId) ||
    workspaceId.length === 0 ||
    buyerAccountId.length === 0 ||
    n.currency !== 'BRL' ||
    !isValidMpStatus(n.status) ||
    !isValidMpMethod(n.paymentMethod) ||
    !isCanonicalBillingSkuCode(n.skuCode) ||
    !isPositiveSafeInt(n.amountCents)
  ) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_NOTIFICATION_PAYLOAD',
      state,
      message: 'Mercado Pago notification payload failed structural validation.',
    });
  }

  const parsedHeader = parseMercadoPagoXSignatureHeader(input.xSignatureHeader);
  if (!parsedHeader.ok) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_SIGNATURE_STRUCTURE',
      state,
      message: parsedHeader.message,
    });
  }

  const skewSec = Math.abs(input.nowEpochSec - parsedHeader.timestampSec);
  if (skewSec > toleranceSec) {
    return Object.freeze({
      ok: false,
      errorCode: 'SIGNATURE_TIMESTAMP_EXPIRED',
      state,
      message: `x-signature timestamp skew (${skewSec}s) exceeds tolerance (${toleranceSec}s).`,
    });
  }

  const manifest = buildMercadoPagoSignatureManifest(
    paymentId,
    requestId,
    parsedHeader.timestampSec,
  );
  const expectedV1 = await hmacSha256Hex(input.webhookSecret, manifest);
  if (!constantTimeEqualStrings(parsedHeader.v1Hex, expectedV1)) {
    return Object.freeze({
      ok: false,
      errorCode: 'SIGNATURE_MISMATCH',
      state,
      message: 'Mercado Pago HMAC-SHA256 signature verification failed.',
    });
  }

  // Enforce canonical SKU fixed-price parity (including R$ 0,00 free-tier SKU rejection on paid webhooks)
  // AND fail closed on custom-contract/custom-proposal SKUs (amountCents === null) unless a positive safe
  // integer expectedOrderAmountCents from authoritative order state is supplied and matches amountCents.
  const skuDef = CANONICAL_BILLING_SKU_BY_CODE[n.skuCode];
  if (skuDef.amountCents === null) {
    if (!isPositiveSafeInt(input.expectedOrderAmountCents)) {
      return Object.freeze({
        ok: false,
        errorCode: 'CUSTOM_SKU_EXPECTED_AMOUNT_REQUIRED',
        state,
        message: `Custom-contract SKU "${n.skuCode}" requires a positive safe integer expectedOrderAmountCents before automated webhook reconciliation.`,
      });
    }
    if (n.amountCents !== input.expectedOrderAmountCents) {
      return Object.freeze({
        ok: false,
        errorCode: 'SKU_PRICE_MISMATCH',
        state,
        message: `Amount ${n.amountCents} cents does not match expectedOrderAmountCents ${input.expectedOrderAmountCents} cents for custom SKU "${n.skuCode}".`,
      });
    }
  } else if (
    n.amountCents !== skuDef.amountCents ||
    (input.expectedOrderAmountCents !== undefined &&
      (!isPositiveSafeInt(input.expectedOrderAmountCents) ||
        n.amountCents !== input.expectedOrderAmountCents))
  ) {
    return Object.freeze({
      ok: false,
      errorCode: 'SKU_PRICE_MISMATCH',
      state,
      message: `Amount ${n.amountCents} cents does not match canonical price ${skuDef.amountCents} cents for SKU "${n.skuCode}".`,
    });
  }

  // Strict idempotency replay check by notificationId.
  if (Object.prototype.hasOwnProperty.call(state.processedNotificationIds, notificationId)) {
    const replayDigest = await sha256HexFromCanonicalJson({
      outcome: 'IDEMPOTENT_REPLAY',
      notificationId,
      paymentId,
      status: n.status,
    });
    return Object.freeze({
      ok: true,
      outcome: 'IDEMPOTENT_REPLAY',
      paymentId,
      status: state.ordersByPaymentId[paymentId]?.status ?? n.status,
      state,
      entitlementUpdated: false,
      reconciliationDigestSha256: replayDigest,
      message: `Notification "${notificationId}" was already reconciled; duplicate skipped idempotently.`,
    });
  }

  const existingOrder = state.ordersByPaymentId[paymentId];
  const existingPrecedence =
    existingOrder !== undefined ? MP_STATUS_PRECEDENCE[existingOrder.status] : 0;
  const incomingPrecedence = MP_STATUS_PRECEDENCE[n.status];

  // Monotonic transition guard: ignore stale transitions (e.g. approved arriving after chargeback/refund).
  if (existingOrder !== undefined && incomingPrecedence <= existingPrecedence) {
    const ignoredEvent: MercadoPagoProcessedEvent = Object.freeze({
      notificationId,
      paymentId,
      status: n.status,
      occurredAtIso: n.occurredAtIso,
      outcome: 'OUT_OF_ORDER_IGNORED',
    });
    const nextState: MercadoPagoReconciliationState = Object.freeze({
      processedNotificationIds: Object.freeze({
        ...state.processedNotificationIds,
        [notificationId]: ignoredEvent,
      }),
      ordersByPaymentId: state.ordersByPaymentId,
      entitlementsByKey: state.entitlementsByKey,
      sealGrantsByOrderId: state.sealGrantsByOrderId,
    });
    const digest = await sha256HexFromCanonicalJson({
      outcome: 'OUT_OF_ORDER_IGNORED',
      notificationId,
      paymentId,
      existingStatus: existingOrder.status,
      incomingStatus: n.status,
    });
    return Object.freeze({
      ok: true,
      outcome: 'OUT_OF_ORDER_IGNORED',
      paymentId,
      status: existingOrder.status,
      state: nextState,
      entitlementUpdated: false,
      reconciliationDigestSha256: digest,
      message: `Ignored out-of-order transition "${existingOrder.status}" -> "${n.status}" for payment "${paymentId}".`,
    });
  }

  const trimmedPixE2e = n.pixEndToEndId?.trim();
  const nextOrder: MercadoPagoOrderRecord = Object.freeze({
    paymentId,
    workspaceId,
    buyerAccountId,
    skuCode: n.skuCode,
    paymentMethod: n.paymentMethod,
    currency: 'BRL',
    amountCents: n.amountCents,
    status: n.status,
    ...(trimmedPixE2e !== undefined && trimmedPixE2e.length > 0
      ? { pixEndToEndId: trimmedPixE2e }
      : {}),
    lastNotificationId: notificationId,
    updatedAtIso: n.occurredAtIso,
  });

  const nextEntitlements: Record<string, WorkspaceEntitlementRecord> = {
    ...state.entitlementsByKey,
  };
  const nextSealGrants: Record<string, SealEntitlementGrant> = {
    ...state.sealGrantsByOrderId,
  };

  let entitlementUpdated = false;
  if (n.skuCode === 'iso14021_seal_registration') {
    const sealId = (n.sealId ?? `seal_${paymentId}`).trim();
    const sealStatus: SealEntitlementGrant['status'] =
      n.status === 'approved'
        ? 'issued_entitled'
        : n.status === 'pending'
          ? 'pending_payment'
          : n.status === 'refunded'
            ? 'revoked_refund'
            : 'revoked_chargeback';
    nextSealGrants[paymentId] = Object.freeze({
      orderPaymentId: paymentId,
      workspaceId,
      sealId,
      status: sealStatus,
      updatedAtIso: n.occurredAtIso,
    });
    entitlementUpdated = true;
  } else {
    const entitlementKey = `${workspaceId}::${buyerAccountId}::${n.skuCode}`;
    const entStatus: WorkspaceEntitlementRecord['status'] =
      n.status === 'approved'
        ? 'active'
        : n.status === 'pending'
          ? 'pending_payment'
          : n.status === 'refunded'
            ? 'canceled'
            : 'revoked_chargeback';
    nextEntitlements[entitlementKey] = Object.freeze({
      entitlementKey,
      workspaceId,
      buyerAccountId,
      skuCode: n.skuCode,
      status: entStatus,
      sourcePaymentId: paymentId,
      updatedAtIso: n.occurredAtIso,
    });
    entitlementUpdated = true;
  }

  const appliedEvent: MercadoPagoProcessedEvent = Object.freeze({
    notificationId,
    paymentId,
    status: n.status,
    occurredAtIso: n.occurredAtIso,
    outcome: 'APPLIED',
  });

  const nextState: MercadoPagoReconciliationState = Object.freeze({
    processedNotificationIds: Object.freeze({
      ...state.processedNotificationIds,
      [notificationId]: appliedEvent,
    }),
    ordersByPaymentId: Object.freeze({
      ...state.ordersByPaymentId,
      [paymentId]: nextOrder,
    }),
    entitlementsByKey: Object.freeze(nextEntitlements),
    sealGrantsByOrderId: Object.freeze(nextSealGrants),
  });

  const reconciliationDigestSha256 = await sha256HexFromCanonicalJson({
    outcome: 'APPLIED',
    notificationId,
    paymentId,
    workspaceId,
    skuCode: n.skuCode,
    status: n.status,
    amountCents: n.amountCents,
    paymentMethod: n.paymentMethod,
  });

  return Object.freeze({
    ok: true,
    outcome: 'APPLIED',
    paymentId,
    status: n.status,
    state: nextState,
    entitlementUpdated,
    reconciliationDigestSha256,
    message: `Mercado Pago ${n.paymentMethod} payment "${paymentId}" reconciled to "${n.status}" for SKU "${n.skuCode}".`,
  });
}

// ============================================================================
// 4. LGPD `gdpr-delete` Cascade & Crypto-Shredding Engine (Art. 18 + CTN 5y)
// ============================================================================

export const GDPR_ERASURE_ENGINE_SCHEMA_VERSION = 'ecbyts.gdpr-crypto-shred/1.0.0' as const;
export const FISCAL_RETENTION_YEARS_CTN = 5 as const;

export interface GdprUserPiiRecord {
  readonly tableName: string;
  readonly recordId: string;
  readonly workspaceId: string;
  readonly accountId: string;
  readonly email: string | null;
  readonly name: string | null;
  readonly taxId: string | null;
  readonly ipAddress: string | null;
  readonly phone?: string | null;
  readonly userAgent?: string | null;
  readonly erased?: boolean;
  readonly anonymizedSubjectRef?: string;
}

export interface GdprFiscalLedgerRecord {
  readonly orderId: string;
  readonly workspaceId: string;
  readonly accountId: string;
  readonly nfseNumber: string;
  readonly issuedAtIso: string;
  readonly amountCents: number;
  readonly currency: 'BRL' | 'USD';
  readonly fiscalXmlSha256: string;
  readonly buyerEmail: string | null;
  readonly buyerName: string | null;
  readonly buyerTaxId: string | null;
  readonly buyerIpAddress?: string | null;
  readonly fiscalAnonymized?: boolean;
  readonly anonymizedBuyerRef?: string;
  readonly retentionUntilIso?: string;
}

export interface GdprAuditChainEntry {
  readonly eventId: string;
  readonly workspaceId: string;
  readonly sequenceNo: number;
  readonly actorPseudonym: string;
  readonly eventType: string;
  readonly payloadDigestSha256: string;
  readonly prevEntrySha256: string;
  readonly entrySha256: string;
  readonly cryptoShredKeyId?: string | null;
  readonly recordedAtIso: string;
}

export interface GdprWorkspaceOwnerGuardContext {
  readonly isWorkspaceOwner: boolean;
  readonly remainingOtherOwnersCount: number;
  readonly workspaceDissolutionConfirmed?: boolean;
  readonly successorOwnerAccountId?: string;
}

export interface GdprErasureRequestInput {
  readonly requestId: string;
  readonly workspaceId: string;
  readonly subjectAccountId: string;
  readonly subjectEmail: string;
  readonly subjectName: string;
  readonly subjectTaxId?: string;
  readonly requestedAtIso: string;
  readonly userCryptoKeyId: string;
  readonly userCryptoSaltHex: string;
  readonly userRecords: readonly GdprUserPiiRecord[];
  readonly fiscalLedgerRecords: readonly GdprFiscalLedgerRecord[];
  readonly auditChainEntries: readonly GdprAuditChainEntry[];
  readonly receiptSigningSecret?: string;
  readonly workspaceOwnerContext?: GdprWorkspaceOwnerGuardContext;
}

export interface CryptoShreddedKeyRecord {
  readonly keyId: string;
  readonly status: 'destroyed_crypto_shredded';
  readonly originalSaltRetained: false;
  readonly preDestructionKeyFingerprintSha256: string;
  readonly destroyedAtIso: string;
}

export interface GdprErasureReceiptPayload {
  readonly schemaVersion: typeof GDPR_ERASURE_ENGINE_SCHEMA_VERSION;
  readonly receiptId: string;
  readonly requestId: string;
  readonly workspaceId: string;
  readonly subjectPseudonym: string;
  readonly legalBasis: 'LGPD_ART18_VI_CTN_5Y_FISCAL_CARVEOUT';
  readonly executedAtIso: string;
  readonly shreddedKeyId: string;
  readonly preDestructionKeyFingerprintSha256: string;
  readonly erasedUserRecordCount: number;
  readonly anonymizedFiscalRecordCount: number;
  readonly fiscalRetentionYears: typeof FISCAL_RETENTION_YEARS_CTN;
  readonly maxFiscalRetentionUntilIso: string;
  readonly affectedTables: readonly string[];
  readonly auditChainEntriesPreserved: number;
  readonly cryptoShreddedAuditEntriesCount: number;
  readonly auditChainIntact: true;
  readonly zeroPiiResidueVerified: true;
}

export interface GdprErasureReceipt extends GdprErasureReceiptPayload {
  readonly receiptSha256: string;
  readonly signatureAlgorithm: 'HMAC-SHA256' | 'SHA-256-DIGEST-ONLY';
  readonly receiptSignatureHmacSha256?: string;
}

export interface GdprErasurePlanAndExecutionResult {
  readonly ok: true;
  readonly shreddedKeyRecord: CryptoShreddedKeyRecord;
  readonly scrubbedUserRecords: readonly GdprUserPiiRecord[];
  readonly preservedFiscalLedgerRecords: readonly GdprFiscalLedgerRecord[];
  readonly preservedAuditChainEntries: readonly GdprAuditChainEntry[];
  readonly auditChainIntact: true;
  readonly mutatedAuditHashCount: 0;
  readonly zeroPiiResidueVerified: true;
  readonly receipt: GdprErasureReceipt;
}

function addYearsUtcIso(isoTimestamp: string, years: number): string {
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) {
    throw new RangeError(`Invalid ISO-8601 timestamp: "${isoTimestamp}".`);
  }
  const target = new Date(
    Date.UTC(
      parsed.getUTCFullYear() + years,
      parsed.getUTCMonth(),
      parsed.getUTCDate(),
      parsed.getUTCHours(),
      parsed.getUTCMinutes(),
      parsed.getUTCSeconds(),
      parsed.getUTCMilliseconds(),
    ),
  );
  return target.toISOString();
}

function verifyAuditChainContinuity(entries: readonly GdprAuditChainEntry[]): boolean {
  for (let i = 0; i < entries.length; i += 1) {
    const curr = entries[i];
    if (curr === undefined) continue;
    if (!isSha256Hex64(curr.prevEntrySha256) || !isSha256Hex64(curr.entrySha256)) {
      return false;
    }
    if (i > 0) {
      const prev = entries[i - 1];
      if (prev === undefined) return false;
      if (!constantTimeEqualStrings(curr.prevEntrySha256, prev.entrySha256)) {
        return false;
      }
      if (curr.sequenceNo <= prev.sequenceNo) {
        return false;
      }
    }
  }
  return true;
}

function containsRawPiiToken(serialized: string, rawTokens: readonly string[]): boolean {
  const lowered = serialized.toLowerCase();
  for (const token of rawTokens) {
    const trimmed = token.trim().toLowerCase();
    if (trimmed.length >= 3 && lowered.includes(trimmed)) {
      return true;
    }
    const digitsOnly = trimmed.replace(/\D/g, '');
    if (digitsOnly.length >= 9 && lowered.replace(/\D/g, '').includes(digitsOnly)) {
      return true;
    }
  }
  return false;
}

/**
 * Plans and executes LGPD Art. 18 (`gdpr-delete`) erasure:
 *  - Erases/anonymizes personal PII (`email`, `name`, `tax_id`, IP logs) across user tables.
 *  - Preserves 5-year CTN/NFS-e fiscal records strictly anonymized (zero PII).
 *  - Crypto-shreds per-user salt/key material while leaving immutable audit chain hashes
 *    100% byte-for-byte intact (zero broken hash chains).
 *  - Emits a PII-free, cryptographically attested `GdprErasureReceipt`.
 */
export async function planAndExecuteGdprErasure(
  input: GdprErasureRequestInput,
): Promise<GdprErasurePlanAndExecutionResult> {
  const requestId = input.requestId.trim();
  const workspaceId = input.workspaceId.trim();
  const subjectAccountId = input.subjectAccountId.trim();
  const userCryptoKeyId = input.userCryptoKeyId.trim();
  const userCryptoSaltHex = input.userCryptoSaltHex.trim();

  if (
    requestId.length === 0 ||
    workspaceId.length === 0 ||
    subjectAccountId.length === 0 ||
    userCryptoKeyId.length === 0 ||
    userCryptoSaltHex.length < 16
  ) {
    throw new Error(
      'Invalid LGPD erasure request: requestId, workspaceId, subjectAccountId, userCryptoKeyId, and userCryptoSaltHex (>= 16 chars) are required.',
    );
  }

  if (!verifyAuditChainContinuity(input.auditChainEntries)) {
    throw new Error('Pre-erasure audit hash chain continuity check failed.');
  }

  // AT-149 / AT-151 Sole-Owner Guard (fail-closed): never leave a workspace orphaned without an active owner.
  const ownerCtx = input.workspaceOwnerContext;
  if (ownerCtx === undefined) {
    throw new Error(
      'SOLE_OWNER_CONTEXT_REQUIRED: workspaceOwnerContext must be explicitly provided before LGPD account erasure.',
    );
  }
  if (
    !Number.isSafeInteger(ownerCtx.remainingOtherOwnersCount) ||
    ownerCtx.remainingOtherOwnersCount < 0
  ) {
    throw new Error(
      'SOLE_OWNER_CONTEXT_INVALID: remainingOtherOwnersCount must be a non-negative safe integer.',
    );
  }
  const trimmedSuccessor =
    typeof ownerCtx.successorOwnerAccountId === 'string'
      ? ownerCtx.successorOwnerAccountId.trim()
      : '';
  if (trimmedSuccessor.length > 0 && trimmedSuccessor === subjectAccountId) {
    throw new Error(
      'SOLE_OWNER_SELF_SUCCESSION_BLOCKED: successorOwnerAccountId cannot match subjectAccountId.',
    );
  }
  if (ownerCtx.isWorkspaceOwner) {
    const hasAnotherOwner = ownerCtx.remainingOtherOwnersCount > 0;
    const hasSuccessor = trimmedSuccessor.length > 0;
    const confirmedDissolution = ownerCtx.workspaceDissolutionConfirmed === true;
    if (!hasAnotherOwner && !hasSuccessor && !confirmedDissolution) {
      throw new Error(
        'SOLE_OWNER_DELETION_BLOCKED: transfer workspace ownership to a distinct successor or explicitly confirm workspace dissolution before LGPD account erasure.',
      );
    }
  }

  // 1. Derive irreversible pseudonym (does NOT retain raw salt) & crypto-shred key material.
  const pseudonymDigest = await sha256HexFromText(
    `ecbyts:lgpd:anon:${workspaceId}:${subjectAccountId}:${requestId}`,
  );
  const subjectPseudonym = `anon_${pseudonymDigest.slice(0, 24)}`;

  const preDestructionKeyFingerprintSha256 = await sha256HexFromText(
    `shred_commitment:${workspaceId}:${userCryptoKeyId}:${userCryptoSaltHex}`,
  );
  const shreddedKeyRecord: CryptoShreddedKeyRecord = Object.freeze({
    keyId: userCryptoKeyId,
    status: 'destroyed_crypto_shredded',
    originalSaltRetained: false,
    preDestructionKeyFingerprintSha256,
    destroyedAtIso: input.requestedAtIso,
  });

  // 2. Cascade erase PII across user records belonging strictly to (workspaceId, subjectAccountId).
  const affectedTablesSet = new Set<string>();
  let erasedUserRecordCount = 0;

  const scrubbedUserRecords: GdprUserPiiRecord[] = input.userRecords.map((rec) => {
    if (rec.workspaceId !== workspaceId || rec.accountId !== subjectAccountId) {
      return Object.freeze({ ...rec });
    }
    erasedUserRecordCount += 1;
    affectedTablesSet.add(rec.tableName);
    return Object.freeze({
      tableName: rec.tableName,
      recordId: rec.recordId,
      workspaceId: rec.workspaceId,
      accountId: subjectPseudonym,
      email: null,
      name: null,
      taxId: null,
      ipAddress: null,
      ...(rec.phone !== undefined ? { phone: null } : {}),
      ...(rec.userAgent !== undefined ? { userAgent: null } : {}),
      erased: true,
      anonymizedSubjectRef: subjectPseudonym,
    });
  });

  // 3. Anonymize fiscal ledger records while strictly retaining 5-year CTN/NFS-e accounting facts.
  let anonymizedFiscalRecordCount = 0;
  let maxFiscalRetentionUntilIso = addYearsUtcIso(input.requestedAtIso, FISCAL_RETENTION_YEARS_CTN);

  const preservedFiscalLedgerRecords: GdprFiscalLedgerRecord[] = input.fiscalLedgerRecords.map(
    (rec) => {
      if (rec.workspaceId !== workspaceId || rec.accountId !== subjectAccountId) {
        return Object.freeze({ ...rec });
      }
      anonymizedFiscalRecordCount += 1;
      affectedTablesSet.add('billing_orders');
      const retentionUntilIso = addYearsUtcIso(rec.issuedAtIso, FISCAL_RETENTION_YEARS_CTN);
      if (retentionUntilIso > maxFiscalRetentionUntilIso) {
        maxFiscalRetentionUntilIso = retentionUntilIso;
      }
      return Object.freeze({
        orderId: rec.orderId,
        workspaceId: rec.workspaceId,
        accountId: subjectPseudonym,
        nfseNumber: rec.nfseNumber,
        issuedAtIso: rec.issuedAtIso,
        amountCents: rec.amountCents,
        currency: rec.currency,
        fiscalXmlSha256: rec.fiscalXmlSha256,
        buyerEmail: null,
        buyerName: null,
        buyerTaxId: null,
        ...(rec.buyerIpAddress !== undefined ? { buyerIpAddress: null } : {}),
        fiscalAnonymized: true,
        anonymizedBuyerRef: subjectPseudonym,
        retentionUntilIso,
      });
    },
  );

  // 4. Preserve immutable cryptographic audit hash chain verbatim (0 mutated hashes!).
  let cryptoShreddedAuditEntriesCount = 0;
  const preservedAuditChainEntries: GdprAuditChainEntry[] = input.auditChainEntries.map((entry) => {
    if (entry.workspaceId === workspaceId && entry.cryptoShredKeyId === userCryptoKeyId) {
      cryptoShreddedAuditEntriesCount += 1;
      affectedTablesSet.add('audit_hash_chain');
    }
    return Object.freeze({ ...entry });
  });

  if (!verifyAuditChainContinuity(preservedAuditChainEntries)) {
    throw new Error('Post-erasure audit hash chain continuity invariant breached.');
  }

  const affectedTables = Object.freeze([...affectedTablesSet].sort((a, b) => a.localeCompare(b)));

  // 5. Post-erasure zero-PII-residue scan across subject's scrubbed user + fiscal records.
  const piiTokensToCheck: string[] = [input.subjectEmail, input.subjectName];
  if (input.subjectTaxId !== undefined && input.subjectTaxId.trim().length > 0) {
    piiTokensToCheck.push(input.subjectTaxId);
  }

  const subjectScrubbedSlice = scrubbedUserRecords.filter(
    (r) => r.workspaceId === workspaceId && r.erased === true,
  );
  const subjectFiscalSlice = preservedFiscalLedgerRecords.filter(
    (r) => r.workspaceId === workspaceId && r.fiscalAnonymized === true,
  );
  const residueProbe = JSON.stringify({
    subjectScrubbedSlice,
    subjectFiscalSlice,
    shreddedKeyRecord,
  });
  if (containsRawPiiToken(residueProbe, piiTokensToCheck)) {
    throw new Error('Zero-PII-residue post-verification failed: raw subject PII detected.');
  }

  // 6. Emit signed/attested PII-free GdprErasureReceipt.
  const receiptPayload: GdprErasureReceiptPayload = Object.freeze({
    schemaVersion: GDPR_ERASURE_ENGINE_SCHEMA_VERSION,
    receiptId: `gdpr_rcpt_${pseudonymDigest.slice(0, 16)}`,
    requestId,
    workspaceId,
    subjectPseudonym,
    legalBasis: 'LGPD_ART18_VI_CTN_5Y_FISCAL_CARVEOUT',
    executedAtIso: input.requestedAtIso,
    shreddedKeyId: userCryptoKeyId,
    preDestructionKeyFingerprintSha256,
    erasedUserRecordCount,
    anonymizedFiscalRecordCount,
    fiscalRetentionYears: FISCAL_RETENTION_YEARS_CTN,
    maxFiscalRetentionUntilIso,
    affectedTables,
    auditChainEntriesPreserved: preservedAuditChainEntries.length,
    cryptoShreddedAuditEntriesCount,
    auditChainIntact: true,
    zeroPiiResidueVerified: true,
  });

  if (containsRawPiiToken(JSON.stringify(receiptPayload), piiTokensToCheck)) {
    throw new Error('GDPR erasure receipt must never embed raw subject PII.');
  }

  const receiptSha256 = await sha256HexFromCanonicalJson(receiptPayload);
  const signingSecret = input.receiptSigningSecret?.trim();
  let receipt: GdprErasureReceipt;
  if (signingSecret !== undefined && signingSecret.length >= 8) {
    const sig = await hmacSha256Hex(signingSecret, receiptSha256);
    receipt = Object.freeze({
      ...receiptPayload,
      receiptSha256,
      signatureAlgorithm: 'HMAC-SHA256',
      receiptSignatureHmacSha256: sig,
    });
  } else {
    receipt = Object.freeze({
      ...receiptPayload,
      receiptSha256,
      signatureAlgorithm: 'SHA-256-DIGEST-ONLY',
    });
  }

  return Object.freeze({
    ok: true,
    shreddedKeyRecord,
    scrubbedUserRecords: Object.freeze(scrubbedUserRecords),
    preservedFiscalLedgerRecords: Object.freeze(preservedFiscalLedgerRecords),
    preservedAuditChainEntries: Object.freeze(preservedAuditChainEntries),
    auditChainIntact: true,
    mutatedAuditHashCount: 0,
    zeroPiiResidueVerified: true,
    receipt,
  });
}

export async function verifyGdprErasureReceipt(
  receipt: GdprErasureReceipt,
  signingSecret?: string,
): Promise<boolean> {
  const {
    receiptSha256,
    signatureAlgorithm,
    receiptSignatureHmacSha256,
    ...payloadRest
  } = receipt;
  const recomputed = await sha256HexFromCanonicalJson(payloadRest);
  if (!constantTimeEqualStrings(recomputed, receiptSha256)) {
    return false;
  }
  if (signatureAlgorithm === 'HMAC-SHA256') {
    if (
      signingSecret === undefined ||
      signingSecret.trim().length < 8 ||
      receiptSignatureHmacSha256 === undefined
    ) {
      return false;
    }
    const expectedHmac = await hmacSha256Hex(signingSecret.trim(), receiptSha256);
    return constantTimeEqualStrings(expectedHmac, receiptSignatureHmacSha256);
  }
  return true;
}

// ============================================================================
// 5. Offline Stripe Live Update Dry-Run Plan Builder (Zero Live Mutations!)
// ============================================================================

export const STRIPE_LIVE_PLAN_SCHEMA_VERSION = 'ecbyts.stripe-live-update-plan/1.0.0' as const;
export const STRIPE_LIVE_ACCOUNT_ID = 'acct_configured_via_env' as const;
export const STRIPE_DRY_RUN_MODE = 'dry_run_requires_explicit_owner_approval' as const;

export interface StripeObservedPriceSnapshot {
  readonly priceId: string;
  readonly productId: string;
  readonly active: boolean;
  readonly currency: 'brl';
  readonly unitAmountCents: number;
  readonly recurringInterval?: 'month' | 'year';
  readonly ecbytsSkuMetadata?: string;
  readonly nickname?: string;
}

export interface StripeLiveUpdatePlanInput {
  readonly targetStripeAccountId?: string;
  readonly generatedAtIso: string;
  readonly observedActivePrices?: readonly StripeObservedPriceSnapshot[];
  readonly connectDestinationTransfersConfigured?: boolean;
}

export type StripeLiveDiffActionKind =
  | 'CREATE_CANONICAL_PRICE'
  | 'ARCHIVE_LEGACY_OR_DUPLICATE_PRICE'
  | 'ATTACH_ECBYTS_SKU_METADATA'
  | 'CONFIGURE_CONNECT_80155_TRANSFERS';

export interface StripeLiveDiffAction {
  readonly actionId: string;
  readonly kind: StripeLiveDiffActionKind;
  readonly skuCode?: CanonicalBillingSkuCode;
  readonly targetObjectId?: string;
  readonly summaryPtBr: string;
  readonly desiredPayload: Readonly<Record<string, unknown>>;
}

export interface StripeLiveUpdateDryRunPlan {
  readonly schemaVersion: typeof STRIPE_LIVE_PLAN_SCHEMA_VERSION;
  readonly mode: typeof STRIPE_DRY_RUN_MODE;
  readonly executesLiveMutations: false;
  readonly targetStripeAccountId: string;
  readonly ownerApprovalRequiredPhrase: string;
  readonly generatedAtIso: string;
  readonly actions: readonly StripeLiveDiffAction[];
  readonly summaryCounts: {
    readonly totalActions: number;
    readonly priceCreates: number;
    readonly priceArchives: number;
    readonly metadataUpdates: number;
    readonly connectConfigs: number;
  };
  readonly planDigestSha256: string;
}

const DEFAULT_OBSERVED_LIVE_PRICES: readonly StripeObservedPriceSnapshot[] = Object.freeze([
  Object.freeze({
    priceId: 'price_observed_pro_monthly_01',
    productId: 'prod_observed_pro',
    active: true,
    currency: 'brl',
    unitAmountCents: 4_900,
    recurringInterval: 'month',
    nickname: 'Pro Mensal',
  }),
  Object.freeze({
    priceId: 'price_observed_pro_annual_legacy_01',
    productId: 'prod_observed_pro',
    active: true,
    currency: 'brl',
    unitAmountCents: 47_040,
    recurringInterval: 'year',
    nickname: 'Pro Anual (valor anterior 470,40)',
  }),
  Object.freeze({
    priceId: 'price_observed_pro_annual_dup_02',
    productId: 'prod_observed_pro',
    active: true,
    currency: 'brl',
    unitAmountCents: 47_040,
    recurringInterval: 'year',
    nickname: 'Pro Anual duplicado',
  }),
]);

/**
 * Generates an offline, read-only dry-run diff plan describing every update needed
 * on the target Stripe account (supplied via environment configuration) ONLY AFTER explicit operator approval.
 * Never executes any HTTP or Stripe API call.
 */
export async function buildStripeLiveUpdateDryRunPlan(
  input: StripeLiveUpdatePlanInput,
): Promise<StripeLiveUpdateDryRunPlan> {
  const targetAccountId = (input.targetStripeAccountId ?? STRIPE_LIVE_ACCOUNT_ID).trim();
  if (
    targetAccountId !== STRIPE_LIVE_ACCOUNT_ID &&
    !STRIPE_CONNECT_ACCT_RE.test(targetAccountId)
  ) {
    throw new Error(`Invalid Stripe account ID "${targetAccountId}".`);
  }

  const observedPrices = input.observedActivePrices ?? DEFAULT_OBSERVED_LIVE_PRICES;
  const connectConfigured = input.connectDestinationTransfersConfigured ?? false;

  const actions: StripeLiveDiffAction[] = [];
  let actionSeq = 0;
  const nextActionId = (prefix: string): string => {
    actionSeq += 1;
    return `${prefix}_${String(actionSeq).padStart(2, '0')}`;
  };

  // Fixed-price billable SKUs that must exist in Stripe live with exact cent amount + ecbyts_sku metadata.
  const stripeBillableSkus = CANONICAL_BILLING_SKUS.filter(
    (sku) => sku.amountCents !== null && sku.amountCents > 0,
  );

  for (const sku of stripeBillableSkus) {
    const expectedAmount = sku.amountCents as number;
    const activeMatchesBySkuOrInterval = observedPrices.filter((p) => {
      if (!p.active) return false;
      if (p.ecbytsSkuMetadata === sku.skuCode) return true;
      if (
        sku.skuCode === 'pro_monthly' &&
        p.recurringInterval === 'month' &&
        p.ecbytsSkuMetadata === undefined
      ) {
        return true;
      }
      if (
        sku.skuCode === 'pro_annual' &&
        p.recurringInterval === 'year' &&
        p.ecbytsSkuMetadata === undefined
      ) {
        return true;
      }
      return false;
    });

    const exactAmountMatches = activeMatchesBySkuOrInterval.filter(
      (p) =>
        p.unitAmountCents === expectedAmount &&
        p.currency === 'brl' &&
        (sku.recurringInterval === undefined
          ? p.recurringInterval === undefined
          : p.recurringInterval === sku.recurringInterval),
    );

    const mismatchedPrices = activeMatchesBySkuOrInterval.filter(
      (p) => !exactAmountMatches.includes(p),
    );

    // Archive every mismatched price (e.g. legacy Pro Annual != R$ 490,00).
    for (const badPrice of mismatchedPrices) {
      actions.push(
        Object.freeze({
          actionId: nextActionId('archive_price'),
          kind: 'ARCHIVE_LEGACY_OR_DUPLICATE_PRICE',
          skuCode: sku.skuCode,
          targetObjectId: badPrice.priceId,
          summaryPtBr: `Arquivar preço divergente "${badPrice.priceId}" (${formatBrlCents(badPrice.unitAmountCents)}) para "${sku.skuCode}" (canônico: ${sku.formattedPriceBrl}).`,
          desiredPayload: Object.freeze({
            active: false,
            metadata: Object.freeze({
              archived_reason: 'aligned_to_canonical_ecbyts_catalog',
              superseded_by_sku: sku.skuCode,
            }),
          }),
        }),
      );
    }

    // If multiple active exact matches exist, keep the first and archive duplicates.
    if (exactAmountMatches.length > 1) {
      for (let i = 1; i < exactAmountMatches.length; i += 1) {
        const dup = exactAmountMatches[i];
        if (dup === undefined) continue;
        actions.push(
          Object.freeze({
            actionId: nextActionId('archive_dup'),
            kind: 'ARCHIVE_LEGACY_OR_DUPLICATE_PRICE',
            skuCode: sku.skuCode,
            targetObjectId: dup.priceId,
            summaryPtBr: `Arquivar preço duplicado "${dup.priceId}" para "${sku.skuCode}".`,
            desiredPayload: Object.freeze({
              active: false,
              metadata: Object.freeze({
                archived_reason: 'duplicate_active_price_cleanup',
                ecbyts_sku: sku.skuCode,
              }),
            }),
          }),
        );
      }
    }

    const keeper = exactAmountMatches[0];
    if (keeper === undefined) {
      // Create canonical Stripe Price with ecbyts_sku metadata.
      actions.push(
        Object.freeze({
          actionId: nextActionId('create_price'),
          kind: 'CREATE_CANONICAL_PRICE',
          skuCode: sku.skuCode,
          summaryPtBr: `Criar preço canônico "${sku.displayNamePtBr}" por ${sku.formattedPriceBrl} (${expectedAmount} centavos BRL) com metadata ecbyts_sku="${sku.skuCode}".`,
          desiredPayload: Object.freeze({
            currency: 'brl',
            unit_amount: expectedAmount,
            ...(sku.recurringInterval !== undefined
              ? { recurring: Object.freeze({ interval: sku.recurringInterval }) }
              : {}),
            metadata: Object.freeze({
              ecbyts_sku: sku.skuCode,
              license_scope: sku.licenseScope,
            }),
          }),
        }),
      );
    } else if (keeper.ecbytsSkuMetadata !== sku.skuCode) {
      // Attach missing ecbyts_sku metadata on existing keeper price/product.
      actions.push(
        Object.freeze({
          actionId: nextActionId('attach_meta'),
          kind: 'ATTACH_ECBYTS_SKU_METADATA',
          skuCode: sku.skuCode,
          targetObjectId: keeper.priceId,
          summaryPtBr: `Anexar metadata ecbyts_sku="${sku.skuCode}" ao preço ativo "${keeper.priceId}" (${formatBrlCents(keeper.unitAmountCents)}).`,
          desiredPayload: Object.freeze({
            metadata: Object.freeze({
              ecbyts_sku: sku.skuCode,
              license_scope: sku.licenseScope,
            }),
          }),
        }),
      );
    }
  }

  // Ensure Stripe Connect destination transfers / transfer_group config for /prize 80/15/5 (0% fee).
  if (!connectConfigured) {
    actions.push(
      Object.freeze({
        actionId: nextActionId('connect_80155'),
        kind: 'CONFIGURE_CONNECT_80155_TRANSFERS',
        summaryPtBr:
          'Habilitar Stripe Connect Separate Charges & Transfers com transfer_group para /prize (80% modeladores / 15% originadores .ecbt open-source / 5% ONGs ambientais / 0% taxa Ecbyts) com gate KYC (charges_enabled + payouts_enabled).',
        desiredPayload: Object.freeze({
          connect_flow: 'separate_charges_and_transfers',
          transfer_group_prefix: 'ecbyts_prize_',
          split_bps: Object.freeze({
            modelers: PRIZE_SPLIT_MODELER_BPS,
            open_source_key_originators: PRIZE_SPLIT_ORIGINATOR_BPS,
            environmental_ngos: PRIZE_SPLIT_NGO_BPS,
            platform_fee: PRIZE_SPLIT_PLATFORM_FEE_BPS,
          }),
          application_fee_amount: 0,
          require_kyc_charges_enabled: true,
          require_kyc_payouts_enabled: true,
        }),
      }),
    );
  }

  const summaryCounts = Object.freeze({
    totalActions: actions.length,
    priceCreates: actions.filter((a) => a.kind === 'CREATE_CANONICAL_PRICE').length,
    priceArchives: actions.filter((a) => a.kind === 'ARCHIVE_LEGACY_OR_DUPLICATE_PRICE').length,
    metadataUpdates: actions.filter((a) => a.kind === 'ATTACH_ECBYTS_SKU_METADATA').length,
    connectConfigs: actions.filter((a) => a.kind === 'CONFIGURE_CONNECT_80155_TRANSFERS').length,
  });

  const planBody = {
    schemaVersion: STRIPE_LIVE_PLAN_SCHEMA_VERSION,
    mode: STRIPE_DRY_RUN_MODE,
    executesLiveMutations: false as const,
    targetStripeAccountId: targetAccountId,
    ownerApprovalRequiredPhrase: 'EXPLICIT_OPERATOR_APPROVAL_REQUIRED',
    generatedAtIso: input.generatedAtIso,
    actions: Object.freeze(actions),
    summaryCounts,
  };

  const planDigestSha256 = await sha256HexFromCanonicalJson(planBody);

  return Object.freeze({
    ...planBody,
    planDigestSha256,
  });
}
