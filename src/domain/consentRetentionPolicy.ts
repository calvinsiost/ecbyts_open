// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-062).

/**
 * Pure, immutable, cryptographically auditable domain engine for:
 *  1. Versioned Consent Management (LGPD Arts. 7/8 & GDPR Art. 7) with strict
 *     privacy-by-default opt-in semantics and append-only WebCrypto SHA-256
 *     receipt chains.
 *  2. Organization Data Retention Policies with non-negotiable Brazilian legal
 *     retention floors (CTN / NFSe, Marco Civil da Internet Art. 15, ISO 14021
 *     environmental Self-Declaration / GAC evidentiary custody), configurable
 *     marketing telemetry ceilings, immediate consent-revocation purge, and
 *     absolute legal-hold preservation.
 *
 * Runtime-portable across modern browsers (Vite) and Node.js 22+ using only
 * standard Web Crypto API (`globalThis.crypto.subtle`) — zero Node-only imports.
 */

import {
  CryptoCanonicalError,
  canonicalizeJsonDeterministic,
  constantTimeEqualStrings,
  isSha256Hex64,
  sha256HexFromText,
} from './cryptoCanonicalCore.ts';

export const CONSENT_RECEIPT_SCHEMA_ID = 'ecbyts.consent-receipt.v1' as const;
const CONSENT_RECEIPT_ID_SCHEMA_ID = 'ecbyts.consent-receipt-id.v1' as const;

export const MS_PER_DAY = 86_400_000 as const;

export const CONSENT_PURPOSES = [
  'terms_of_service',
  'privacy_policy',
  'analytics_vitals',
  'ads_conversion_tracking',
  'ai_assistant_processing',
] as const;

export type ConsentPurpose = (typeof CONSENT_PURPOSES)[number];

export const MANDATORY_CONSENT_PURPOSES = [
  'terms_of_service',
  'privacy_policy',
] as const;

export type MandatoryConsentPurpose = (typeof MANDATORY_CONSENT_PURPOSES)[number];

export const OPTIONAL_CONSENT_PURPOSES = [
  'analytics_vitals',
  'ads_conversion_tracking',
  'ai_assistant_processing',
] as const;

export type OptionalConsentPurpose = (typeof OPTIONAL_CONSENT_PURPOSES)[number];

export const CONSENT_LEGAL_BASES = [
  'consent',
  'contract',
  'legal_obligation',
] as const;

export type ConsentLegalBasis = (typeof CONSENT_LEGAL_BASES)[number];

export const RETENTION_DATA_CATEGORIES = [
  'twin_project_data',
  'analytical_lab_records',
  'sealed_ecbt_custody',
  'fiscal_nfse_invoices',
  'access_audit_logs',
  'marketing_telemetry',
  'guest_ephemeral_cache',
] as const;

export type RetentionDataCategory = (typeof RETENTION_DATA_CATEGORIES)[number];

export const RETENTION_DISPOSITIONS = [
  'RETAIN_ACTIVE',
  'LEGAL_HOLD_PROTECTED',
  'ARCHIVE_COLD',
  'ELIGIBLE_FOR_PURGE',
] as const;

export type RetentionDisposition = (typeof RETENTION_DISPOSITIONS)[number];

export const MARKETING_TELEMETRY_DEFAULT_MAX_DAYS = 365 as const;
export const MARKETING_TELEMETRY_HARD_MAX_DAYS = 730 as const;
export const GUEST_CACHE_DEFAULT_MAX_DAYS = 30 as const;
export const GUEST_CACHE_HARD_MAX_DAYS = 90 as const;

export const LEGAL_RETENTION_FLOOR_DAYS: Readonly<Record<RetentionDataCategory, number>> =
  Object.freeze({
    twin_project_data: 0,
    analytical_lab_records: 0,
    sealed_ecbt_custody: 1825,
    fiscal_nfse_invoices: 1825,
    access_audit_logs: 180,
    marketing_telemetry: 0,
    guest_ephemeral_cache: 0,
  });

export type ConsentRetentionErrorCode =
  | 'WEB_CRYPTO_UNAVAILABLE'
  | 'NON_FINITE_CANONICAL_NUMBER'
  | 'UNSUPPORTED_CANONICAL_VALUE'
  | 'CIRCULAR_CANONICAL_REFERENCE'
  | 'INVALID_SUBJECT_USER_ID'
  | 'INVALID_ORGANIZATION_ID'
  | 'INVALID_CONSENT_PURPOSE'
  | 'INVALID_DOCUMENT_VERSION'
  | 'INVALID_DOCUMENT_SHA256'
  | 'INVALID_GRANTED_FLAG'
  | 'INVALID_TIMESTAMP_ISO'
  | 'INVALID_LOCALE'
  | 'INVALID_LEGAL_BASIS'
  | 'INVALID_RECEIPT_ID'
  | 'DUPLICATE_RECEIPT_ID'
  | 'OPT_IN_PURPOSE_REQUIRES_CONSENT_BASIS'
  | 'CONSENT_HISTORY_TIMESTAMP_REGRESSION'
  | 'AMBIGUOUS_MULTI_SUBJECT_HISTORY'
  | 'AMBIGUOUS_MULTI_ORGANIZATION_HISTORY'
  | 'INVALID_RECORD_ID'
  | 'INVALID_RETENTION_CATEGORY'
  | 'INVALID_LEGAL_HOLD_FLAG'
  | 'INVALID_ORG_RETENTION_POLICY'
  | 'ORGANIZATION_POLICY_MISMATCH';

export class ConsentRetentionError extends Error {
  readonly code: ConsentRetentionErrorCode;
  readonly details: Readonly<Record<string, unknown>>;

  constructor(
    code: ConsentRetentionErrorCode,
    message: string,
    details: Readonly<Record<string, unknown>> = {},
  ) {
    super(`${code}: ${message}`);
    this.name = 'ConsentRetentionError';
    this.code = code;
    this.details = Object.freeze({ ...details });
  }
}

export interface ConsentReceiptRecord {
  readonly receiptId: string;
  readonly subjectUserId: string;
  readonly organizationId: string;
  readonly purpose: ConsentPurpose;
  readonly documentVersion: string;
  readonly documentSha256: string;
  readonly granted: boolean;
  readonly recordedAtIso: string;
  readonly locale: string;
  readonly legalBasis: ConsentLegalBasis;
  readonly previousReceiptSha256: string | null;
  readonly receiptSha256: string;
}

export interface ConsentDecisionInput {
  readonly subjectUserId: string;
  readonly organizationId: string;
  readonly purpose: ConsentPurpose;
  readonly documentVersion: string;
  readonly documentSha256: string;
  readonly granted: boolean;
  readonly recordedAtIso: string;
  readonly locale: string;
  readonly legalBasis?: ConsentLegalBasis;
  readonly receiptId?: string;
}

export interface RecordConsentDecisionResult {
  readonly receipt: ConsentReceiptRecord;
  readonly history: readonly ConsentReceiptRecord[];
  readonly canonicalPayload: string;
}

export interface ConsentReceiptVerificationResult {
  readonly valid: boolean;
  readonly receiptId: string;
  readonly expectedReceiptSha256: string;
  readonly actualReceiptSha256: string;
  readonly canonicalPayload: string;
  readonly issues: readonly string[];
}

export interface ConsentLedgerIssue {
  readonly index: number;
  readonly receiptId: string;
  readonly code:
    | 'DUPLICATE_RECEIPT_ID'
    | 'INVALID_RECEIPT_STRUCTURE'
    | 'RECEIPT_DIGEST_MISMATCH'
    | 'CHAIN_PREVIOUS_HASH_MISMATCH'
    | 'CHRONOLOGY_REGRESSION';
  readonly message: string;
}

export interface ConsentLedgerVerificationResult {
  readonly valid: boolean;
  readonly totalReceipts: number;
  readonly issues: readonly ConsentLedgerIssue[];
}

export type PurposeConsentLifecycleState =
  | 'NEVER_GRANTED'
  | 'DENIED'
  | 'GRANTED'
  | 'REVOKED'
  | 'RECONSENT_REQUIRED';

export interface PurposeConsentStatus {
  readonly purpose: ConsentPurpose;
  readonly optional: boolean;
  readonly granted: boolean;
  readonly effectiveGranted: boolean;
  readonly state: PurposeConsentLifecycleState;
  readonly latestReceipt: ConsentReceiptRecord | null;
  readonly activeDocumentVersion: string | null;
  readonly recordedDocumentVersion: string | null;
  readonly activeVersionMatched: boolean | null;
  readonly decisionCount: number;
  readonly grantedAtIso: string | null;
  readonly revokedAtIso: string | null;
}

export interface PolicyDocumentDescriptor {
  readonly version: string;
  readonly documentSha256?: string;
}

export type ActivePolicyVersions = Partial<
  Record<ConsentPurpose, string | PolicyDocumentDescriptor>
>;

export interface ConsentEvaluationOptions {
  readonly subjectUserId?: string;
  readonly organizationId?: string;
  readonly activePolicyVersions?: ActivePolicyVersions;
  readonly asOfIso?: string;
}

export interface ConsentStatusEvaluation {
  readonly subjectUserId: string | null;
  readonly organizationId: string | null;
  readonly evaluatedAtIso: string | null;
  readonly totalReceiptsConsidered: number;
  readonly privacyByDefaultEnforced: true;
  readonly byPurpose: Readonly<Record<ConsentPurpose, PurposeConsentStatus>>;
  readonly grantedPurposes: readonly ConsentPurpose[];
  readonly effectivePurposes: readonly ConsentPurpose[];
  readonly allMandatoryAccepted: boolean;
}

export type ReconsentReasonCode =
  | 'SATISFIED_CURRENT_VERSION'
  | 'MANDATORY_NEVER_ACCEPTED'
  | 'MANDATORY_REVOKED_OR_DENIED'
  | 'DOCUMENT_VERSION_SUPERSEDED'
  | 'DOCUMENT_DIGEST_CHANGED'
  | 'OPTIONAL_NOT_GRANTED'
  | 'OPTIONAL_REVOKED_OR_DENIED';

export interface PurposeReconsentAssessment {
  readonly purpose: ConsentPurpose;
  readonly optional: boolean;
  readonly requiresReconsent: boolean;
  readonly reason: ReconsentReasonCode;
  readonly activeVersion: string;
  readonly activeDocumentSha256: string | null;
  readonly recordedVersion: string | null;
  readonly recordedDocumentSha256: string | null;
  readonly lastDecisionGranted: boolean | null;
}

export interface ReconsentEvaluationResult {
  readonly requiresReconsent: boolean;
  readonly purposesRequiringReconsent: readonly ConsentPurpose[];
  readonly mandatoryPurposesPending: readonly ConsentPurpose[];
  readonly optionalPurposesSuspended: readonly ConsentPurpose[];
  readonly assessments: readonly PurposeReconsentAssessment[];
}

export interface RetentionCategoryRule {
  readonly category: RetentionDataCategory;
  readonly activeRetentionDays: number;
  readonly totalRetentionDays: number;
  readonly legalFloorDays: number;
  readonly maxRetentionDays: number | null;
  readonly purgeOnConsentRevocation: boolean;
  readonly linkedConsentPurposes: readonly ConsentPurpose[];
  readonly legalBasisSummary: string;
}

export interface OrgRetentionCategoryOverride {
  readonly activeRetentionDays?: number;
  readonly totalRetentionDays?: number;
  readonly maxRetentionDays?: number | null;
}

export interface OrgRetentionPolicyInput {
  readonly organizationId: string;
  readonly policyVersion?: string;
  readonly updatedAtIso?: string | null;
  readonly rules?: Partial<Record<RetentionDataCategory, OrgRetentionCategoryOverride>>;
}

export interface OrgRetentionPolicy {
  readonly organizationId: string;
  readonly policyVersion: string;
  readonly updatedAtIso: string | null;
  readonly rules: Readonly<Record<RetentionDataCategory, RetentionCategoryRule>>;
}

export type RetentionPolicyViolationCode =
  | 'INVALID_ORGANIZATION_ID'
  | 'INVALID_POLICY_VERSION'
  | 'INVALID_UPDATED_AT_ISO'
  | 'UNKNOWN_RETENTION_CATEGORY'
  | 'INVALID_ACTIVE_RETENTION_DAYS'
  | 'INVALID_TOTAL_RETENTION_DAYS'
  | 'INVALID_MAX_RETENTION_DAYS'
  | 'UNBOUNDED_MARKETING_RETENTION_FORBIDDEN'
  | 'UNBOUNDED_GUEST_CACHE_RETENTION_FORBIDDEN'
  | 'MAX_CEILING_EXCEEDS_HARD_CAP'
  | 'MAX_CEILING_BELOW_LEGAL_FLOOR'
  | 'RETENTION_BELOW_LEGAL_FLOOR'
  | 'RETENTION_EXCEEDS_MAX_CEILING'
  | 'ACTIVE_EXCEEDS_TOTAL_RETENTION';

export interface RetentionPolicyViolation {
  readonly code: RetentionPolicyViolationCode;
  readonly category: RetentionDataCategory | null;
  readonly field: string;
  readonly configuredValue: unknown;
  readonly requiredMinimumDays: number | null;
  readonly allowedMaximumDays: number | null;
  readonly legalReference: string | null;
  readonly message: string;
}

export interface OrgRetentionPolicyValidationResult {
  readonly valid: boolean;
  readonly organizationId: string;
  readonly policy: OrgRetentionPolicy | null;
  readonly violations: readonly RetentionPolicyViolation[];
}

export type RetentionDispositionReasonCode =
  | 'LEGAL_HOLD_ACTIVE'
  | 'CONSENT_REVOKED_IMMEDIATE_PURGE'
  | 'CONSENT_MISSING_OR_DENIED_PURGE'
  | 'WITHIN_ACTIVE_RETENTION_WINDOW'
  | 'ACTIVE_WINDOW_ELAPSED_ARCHIVE_COLD'
  | 'RETENTION_WINDOW_EXPIRED';

export interface RetentionRecordInput {
  readonly recordId: string;
  readonly organizationId: string;
  readonly category: RetentionDataCategory;
  readonly createdAtIso: string;
  readonly retentionAnchorIso?: string;
  readonly legalHoldActive: boolean;
  readonly legalHoldReason?: string;
  readonly subjectUserId?: string;
  readonly consentRevoked?: boolean;
  readonly consentHistory?: readonly ConsentReceiptRecord[];
  readonly consentPurpose?: ConsentPurpose;
}

export interface RecordRetentionDispositionResult {
  readonly recordId: string;
  readonly organizationId: string;
  readonly category: RetentionDataCategory;
  readonly disposition: RetentionDisposition;
  readonly purgeAllowed: boolean;
  readonly legalHoldActive: boolean;
  readonly reasonCode: RetentionDispositionReasonCode;
  readonly explanation: string;
  readonly evaluatedAtIso: string;
  readonly anchorIso: string;
  readonly ageDays: number;
  readonly activeRetentionDays: number;
  readonly totalRetentionDays: number;
  readonly legalFloorDays: number;
  readonly activeUntilIso: string;
  readonly retainUntilIso: string;
  readonly daysUntilPurgeEligibility: number | null;
  readonly consentTriggeredPurge: boolean;
  readonly clockSkewFuture: boolean;
}

const CONSENT_PURPOSE_SET: ReadonlySet<string> = new Set(CONSENT_PURPOSES);
const OPTIONAL_PURPOSE_SET: ReadonlySet<string> = new Set(OPTIONAL_CONSENT_PURPOSES);
const CONSENT_LEGAL_BASIS_SET: ReadonlySet<string> = new Set(CONSENT_LEGAL_BASES);
const RETENTION_CATEGORY_SET: ReadonlySet<string> = new Set(RETENTION_DATA_CATEGORIES);

const VERSION_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const LOCALE_PATTERN = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;
const STRICT_ISO_TIMESTAMP_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|[+-]\d{2}:\d{2})$/;

function freezeRule(rule: RetentionCategoryRule): RetentionCategoryRule {
  return Object.freeze({
    ...rule,
    linkedConsentPurposes: Object.freeze([...rule.linkedConsentPurposes]),
  });
}

export const DEFAULT_RETENTION_SCHEDULE: Readonly<
  Record<RetentionDataCategory, RetentionCategoryRule>
> = Object.freeze({
  twin_project_data: freezeRule({
    category: 'twin_project_data',
    activeRetentionDays: 730,
    totalRetentionDays: 1825,
    legalFloorDays: LEGAL_RETENTION_FLOOR_DAYS.twin_project_data,
    maxRetentionDays: null,
    purgeOnConsentRevocation: false,
    linkedConsentPurposes: [],
    legalBasisSummary: 'Execucao de contrato e historico operacional do gemeo digital (LGPD Art. 7 V).',
  }),
  analytical_lab_records: freezeRule({
    category: 'analytical_lab_records',
    activeRetentionDays: 730,
    totalRetentionDays: 1825,
    legalFloorDays: LEGAL_RETENTION_FLOOR_DAYS.analytical_lab_records,
    maxRetentionDays: null,
    purgeOnConsentRevocation: false,
    linkedConsentPurposes: [],
    legalBasisSummary: 'Rastreabilidade tecnica de laudos laboratoriais ambientais e GAC.',
  }),
  sealed_ecbt_custody: freezeRule({
    category: 'sealed_ecbt_custody',
    activeRetentionDays: 365,
    totalRetentionDays: 1825,
    legalFloorDays: LEGAL_RETENTION_FLOOR_DAYS.sealed_ecbt_custody,
    maxRetentionDays: null,
    purgeOnConsentRevocation: false,
    linkedConsentPurposes: [],
    legalBasisSummary:
      'Trilha de custodia de Autodeclaracao ISO 14021 / prova pericial GAC — piso legal minimo de 5 anos (1825 dias).',
  }),
  fiscal_nfse_invoices: freezeRule({
    category: 'fiscal_nfse_invoices',
    activeRetentionDays: 365,
    totalRetentionDays: 1825,
    legalFloorDays: LEGAL_RETENTION_FLOOR_DAYS.fiscal_nfse_invoices,
    maxRetentionDays: null,
    purgeOnConsentRevocation: false,
    linkedConsentPurposes: [],
    legalBasisSummary:
      'CTN Arts. 173-174 e legislacao fiscal brasileira (NFSe) — piso legal minimo inegociavel de 5 anos (1825 dias).',
  }),
  access_audit_logs: freezeRule({
    category: 'access_audit_logs',
    activeRetentionDays: 90,
    totalRetentionDays: 365,
    legalFloorDays: LEGAL_RETENTION_FLOOR_DAYS.access_audit_logs,
    maxRetentionDays: null,
    purgeOnConsentRevocation: false,
    linkedConsentPurposes: [],
    legalBasisSummary:
      'Lei 12.965/2014 (Marco Civil da Internet, Art. 15) — piso legal minimo inegociavel de 180 dias.',
  }),
  marketing_telemetry: freezeRule({
    category: 'marketing_telemetry',
    activeRetentionDays: 90,
    totalRetentionDays: MARKETING_TELEMETRY_DEFAULT_MAX_DAYS,
    legalFloorDays: LEGAL_RETENTION_FLOOR_DAYS.marketing_telemetry,
    maxRetentionDays: MARKETING_TELEMETRY_DEFAULT_MAX_DAYS,
    purgeOnConsentRevocation: true,
    linkedConsentPurposes: ['ads_conversion_tracking', 'analytics_vitals'],
    legalBasisSummary:
      'LGPD Arts. 7 I, 8 e 15-16 / GDPR Art. 7 — teto configuravel (padrao 365 dias) e purga imediata apos revogacao.',
  }),
  guest_ephemeral_cache: freezeRule({
    category: 'guest_ephemeral_cache',
    activeRetentionDays: 1,
    totalRetentionDays: 7,
    legalFloorDays: LEGAL_RETENTION_FLOOR_DAYS.guest_ephemeral_cache,
    maxRetentionDays: GUEST_CACHE_DEFAULT_MAX_DAYS,
    purgeOnConsentRevocation: false,
    linkedConsentPurposes: [],
    legalBasisSummary:
      'Minimizacao de dados para sessoes efemeras de visitante (padrao 7 dias, teto padrao 30 dias).',
  }),
});

export function isOptionalConsentPurpose(
  purpose: ConsentPurpose,
): purpose is OptionalConsentPurpose {
  return OPTIONAL_PURPOSE_SET.has(purpose);
}

function isConsentPurpose(value: unknown): value is ConsentPurpose {
  return typeof value === 'string' && CONSENT_PURPOSE_SET.has(value);
}

function isConsentLegalBasis(value: unknown): value is ConsentLegalBasis {
  return typeof value === 'string' && CONSENT_LEGAL_BASIS_SET.has(value);
}

function isRetentionDataCategory(value: unknown): value is RetentionDataCategory {
  return typeof value === 'string' && RETENTION_CATEGORY_SET.has(value);
}

function daysInCalendarMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return leap ? 29 : 28;
  }
  if (month === 4 || month === 6 || month === 9 || month === 11) {
    return 30;
  }
  return 31;
}

function parseStrictIsoTimestampMs(rawIso: string): number | null {
  if (typeof rawIso !== 'string') {
    return null;
  }
  const match = STRICT_ISO_TIMESTAMP_PATTERN.exec(rawIso);
  if (match === null) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const tzPart = match[8];

  if (month < 1 || month > 12) {
    return null;
  }
  if (day < 1 || day > daysInCalendarMonth(year, month)) {
    return null;
  }
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
    return null;
  }
  if (tzPart !== undefined && tzPart !== 'Z') {
    const tzHours = Number(tzPart.slice(1, 3));
    const tzMinutes = Number(tzPart.slice(4, 6));
    if (tzHours > 23 || tzMinutes > 59) {
      return null;
    }
  }

  const parsedMs = Date.parse(rawIso);
  return Number.isFinite(parsedMs) ? parsedMs : null;
}

function requireStrictIsoTimestamp(rawIso: string, fieldName: string): {
  readonly iso: string;
  readonly ms: number;
} {
  const ms = parseStrictIsoTimestampMs(rawIso);
  if (ms === null) {
    throw new ConsentRetentionError(
      'INVALID_TIMESTAMP_ISO',
      `Field "${fieldName}" must be a valid ISO-8601 timestamp with explicit timezone offset or "Z".`,
      { field: fieldName, value: rawIso },
    );
  }
  return { iso: rawIso, ms };
}

function requireNonEmptyIdentifier(
  value: string,
  code: ConsentRetentionErrorCode,
  fieldName: string,
): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ConsentRetentionError(code, `Field "${fieldName}" must be a non-empty string.`, {
      field: fieldName,
    });
  }
  return value.trim();
}

function requireDocumentVersion(version: string, fieldName: string): string {
  if (typeof version !== 'string' || !VERSION_PATTERN.test(version.trim())) {
    throw new ConsentRetentionError(
      'INVALID_DOCUMENT_VERSION',
      `Field "${fieldName}" must be a valid policy version token (e.g. "2026.11").`,
      { field: fieldName, value: version },
    );
  }
  return version.trim();
}

function requireSha256Hex(digest: string, fieldName: string): string {
  if (typeof digest !== 'string' || !isSha256Hex64(digest.trim(), { caseInsensitive: true })) {
    throw new ConsentRetentionError(
      'INVALID_DOCUMENT_SHA256',
      `Field "${fieldName}" must be a valid 64-character hexadecimal SHA-256 digest.`,
      { field: fieldName, value: digest },
    );
  }
  return digest.trim().toLowerCase();
}

function requireLocale(locale: string): string {
  if (typeof locale !== 'string' || !LOCALE_PATTERN.test(locale.trim())) {
    throw new ConsentRetentionError(
      'INVALID_LOCALE',
      'Field "locale" must be a valid BCP-47 language tag (e.g. "pt-BR", "en-US").',
      { value: locale },
    );
  }
  return locale.trim();
}

export function serializeCanonicalJson(value: unknown): string {
  try {
    return canonicalizeJsonDeterministic(value, {
      nonFinite: 'throw',
      bigInt: 'throw',
      unsupported: 'throw',
      detectCycles: true,
    });
  } catch (err: unknown) {
    if (err instanceof CryptoCanonicalError) {
      if (err.code === 'NON_FINITE_NUMBER') {
        throw new ConsentRetentionError(
          'NON_FINITE_CANONICAL_NUMBER',
          'Canonical JSON serialization does not permit NaN or Infinity values.',
        );
      }
      if (err.code === 'CIRCULAR_REFERENCE') {
        throw new ConsentRetentionError(
          'CIRCULAR_CANONICAL_REFERENCE',
          'Circular reference detected during canonical JSON serialization.',
        );
      }
      if (err.code === 'UNSUPPORTED_VALUE') {
        throw new ConsentRetentionError('UNSUPPORTED_CANONICAL_VALUE', err.message);
      }
    }
    throw err;
  }
}

export async function computeTextSha256Hex(utf8Text: string): Promise<string> {
  try {
    return await sha256HexFromText(utf8Text);
  } catch (err: unknown) {
    if (err instanceof CryptoCanonicalError && err.code === 'WEB_CRYPTO_UNAVAILABLE') {
      throw new ConsentRetentionError(
        'WEB_CRYPTO_UNAVAILABLE',
        'Web Crypto API (globalThis.crypto.subtle) is required to compute SHA-256 digests.',
      );
    }
    throw err;
  }
}

export async function computeCanonicalSha256Hex(payload: unknown): Promise<{
  readonly canonicalJson: string;
  readonly sha256Hex: string;
}> {
  const canonicalJson = serializeCanonicalJson(payload);
  const sha256Hex = await computeTextSha256Hex(canonicalJson);
  return Object.freeze({ canonicalJson, sha256Hex });
}

function buildReceiptDigestPayload(
  receipt: Omit<ConsentReceiptRecord, 'receiptSha256'>,
): Readonly<Record<string, unknown>> {
  return {
    schema: CONSENT_RECEIPT_SCHEMA_ID,
    receiptId: receipt.receiptId,
    subjectUserId: receipt.subjectUserId,
    organizationId: receipt.organizationId,
    purpose: receipt.purpose,
    documentVersion: receipt.documentVersion,
    documentSha256: receipt.documentSha256,
    granted: receipt.granted,
    recordedAtIso: receipt.recordedAtIso,
    locale: receipt.locale,
    legalBasis: receipt.legalBasis,
    previousReceiptSha256: receipt.previousReceiptSha256,
  };
}

function resolveDefaultLegalBasis(purpose: ConsentPurpose): ConsentLegalBasis {
  if (purpose === 'terms_of_service') {
    return 'contract';
  }
  return 'consent';
}

export async function recordConsentDecision(
  existingHistory: readonly ConsentReceiptRecord[],
  input: ConsentDecisionInput,
): Promise<RecordConsentDecisionResult> {
  const subjectUserId = requireNonEmptyIdentifier(
    input.subjectUserId,
    'INVALID_SUBJECT_USER_ID',
    'subjectUserId',
  );
  const organizationId = requireNonEmptyIdentifier(
    input.organizationId,
    'INVALID_ORGANIZATION_ID',
    'organizationId',
  );
  if (!isConsentPurpose(input.purpose)) {
    throw new ConsentRetentionError(
      'INVALID_CONSENT_PURPOSE',
      `Unknown consent purpose "${String(input.purpose)}".`,
      { purpose: input.purpose },
    );
  }
  const purpose = input.purpose;
  const documentVersion = requireDocumentVersion(input.documentVersion, 'documentVersion');
  const documentSha256 = requireSha256Hex(input.documentSha256, 'documentSha256');
  if (typeof input.granted !== 'boolean') {
    throw new ConsentRetentionError(
      'INVALID_GRANTED_FLAG',
      'Field "granted" must be an explicit boolean.',
    );
  }
  const recorded = requireStrictIsoTimestamp(input.recordedAtIso, 'recordedAtIso');
  const locale = requireLocale(input.locale);

  const legalBasis: ConsentLegalBasis =
    input.legalBasis !== undefined ? input.legalBasis : resolveDefaultLegalBasis(purpose);
  if (!isConsentLegalBasis(legalBasis)) {
    throw new ConsentRetentionError(
      'INVALID_LEGAL_BASIS',
      `Unsupported legalBasis "${String(legalBasis)}".`,
      { legalBasis },
    );
  }
  if (isOptionalConsentPurpose(purpose) && legalBasis !== 'consent') {
    throw new ConsentRetentionError(
      'OPT_IN_PURPOSE_REQUIRES_CONSENT_BASIS',
      `Optional purpose "${purpose}" enforces strict opt-in privacy-by-default and requires legalBasis "consent".`,
      { purpose, legalBasis },
    );
  }

  let latestSameStream: ConsentReceiptRecord | null = null;
  let latestSameStreamMs = -Infinity;
  const existingIds = new Set<string>();

  for (let i = 0; i < existingHistory.length; i += 1) {
    const entry = existingHistory[i];
    if (entry === undefined) {
      continue;
    }
    existingIds.add(entry.receiptId);
    if (
      entry.subjectUserId === subjectUserId &&
      entry.organizationId === organizationId &&
      entry.purpose === purpose
    ) {
      const entryMs = parseStrictIsoTimestampMs(entry.recordedAtIso);
      if (entryMs !== null && entryMs >= latestSameStreamMs) {
        latestSameStream = entry;
        latestSameStreamMs = entryMs;
      } else if (latestSameStream === null) {
        latestSameStream = entry;
      }
    }
  }

  if (latestSameStream !== null && recorded.ms < latestSameStreamMs) {
    throw new ConsentRetentionError(
      'CONSENT_HISTORY_TIMESTAMP_REGRESSION',
      `New consent decision at ${recorded.iso} precedes prior receipt ${latestSameStream.receiptId} (${latestSameStream.recordedAtIso}) for purpose "${purpose}".`,
      {
        purpose,
        previousReceiptId: latestSameStream.receiptId,
        previousRecordedAtIso: latestSameStream.recordedAtIso,
        attemptedRecordedAtIso: recorded.iso,
      },
    );
  }

  const previousReceiptSha256 =
    latestSameStream !== null ? latestSameStream.receiptSha256 : null;

  let receiptId: string;
  if (input.receiptId !== undefined) {
    receiptId = requireNonEmptyIdentifier(input.receiptId, 'INVALID_RECEIPT_ID', 'receiptId');
  } else {
    const idSeed = await computeCanonicalSha256Hex({
      schema: CONSENT_RECEIPT_ID_SCHEMA_ID,
      sequenceIndex: existingHistory.length,
      subjectUserId,
      organizationId,
      purpose,
      documentVersion,
      documentSha256,
      granted: input.granted,
      recordedAtIso: recorded.iso,
      locale,
      legalBasis,
      previousReceiptSha256,
    });
    receiptId = `rcpt_${idSeed.sha256Hex.slice(0, 24)}`;
  }

  if (existingIds.has(receiptId)) {
    throw new ConsentRetentionError(
      'DUPLICATE_RECEIPT_ID',
      `Consent receiptId "${receiptId}" already exists in append-only history.`,
      { receiptId },
    );
  }

  const unsignedReceipt: Omit<ConsentReceiptRecord, 'receiptSha256'> = {
    receiptId,
    subjectUserId,
    organizationId,
    purpose,
    documentVersion,
    documentSha256,
    granted: input.granted,
    recordedAtIso: recorded.iso,
    locale,
    legalBasis,
    previousReceiptSha256,
  };

  const digest = await computeCanonicalSha256Hex(buildReceiptDigestPayload(unsignedReceipt));

  const receipt: ConsentReceiptRecord = Object.freeze({
    ...unsignedReceipt,
    receiptSha256: digest.sha256Hex,
  });

  const history: readonly ConsentReceiptRecord[] = Object.freeze([...existingHistory, receipt]);

  return Object.freeze({
    receipt,
    history,
    canonicalPayload: digest.canonicalJson,
  });
}

export async function verifyConsentReceiptIntegrity(
  receipt: ConsentReceiptRecord,
): Promise<ConsentReceiptVerificationResult> {
  const issues: string[] = [];

  if (typeof receipt.receiptId !== 'string' || receipt.receiptId.trim().length === 0) {
    issues.push('Missing or empty receiptId.');
  }
  if (typeof receipt.subjectUserId !== 'string' || receipt.subjectUserId.trim().length === 0) {
    issues.push('Missing or empty subjectUserId.');
  }
  if (typeof receipt.organizationId !== 'string' || receipt.organizationId.trim().length === 0) {
    issues.push('Missing or empty organizationId.');
  }
  if (!isConsentPurpose(receipt.purpose)) {
    issues.push(`Invalid consent purpose "${String(receipt.purpose)}".`);
  }
  if (!VERSION_PATTERN.test(receipt.documentVersion)) {
    issues.push(`Invalid documentVersion "${String(receipt.documentVersion)}".`);
  }
  if (!isSha256Hex64(receipt.documentSha256, { caseInsensitive: true })) {
    issues.push('Invalid documentSha256 format.');
  }
  if (typeof receipt.granted !== 'boolean') {
    issues.push('Field granted must be boolean.');
  }
  if (parseStrictIsoTimestampMs(receipt.recordedAtIso) === null) {
    issues.push(`Invalid recordedAtIso "${String(receipt.recordedAtIso)}".`);
  }
  if (!LOCALE_PATTERN.test(receipt.locale)) {
    issues.push(`Invalid locale "${String(receipt.locale)}".`);
  }
  if (!isConsentLegalBasis(receipt.legalBasis)) {
    issues.push(`Invalid legalBasis "${String(receipt.legalBasis)}".`);
  }
  if (
    receipt.previousReceiptSha256 !== null &&
    !isSha256Hex64(receipt.previousReceiptSha256, { caseInsensitive: true })
  ) {
    issues.push('Invalid previousReceiptSha256 digest format.');
  }
  if (!isSha256Hex64(receipt.receiptSha256, { caseInsensitive: true })) {
    issues.push('Invalid receiptSha256 digest format.');
  }

  const unsignedReceipt: Omit<ConsentReceiptRecord, 'receiptSha256'> = {
    receiptId: receipt.receiptId,
    subjectUserId: receipt.subjectUserId,
    organizationId: receipt.organizationId,
    purpose: receipt.purpose,
    documentVersion: receipt.documentVersion,
    documentSha256: receipt.documentSha256,
    granted: receipt.granted,
    recordedAtIso: receipt.recordedAtIso,
    locale: receipt.locale,
    legalBasis: receipt.legalBasis,
    previousReceiptSha256: receipt.previousReceiptSha256,
  };

  const recomputed = await computeCanonicalSha256Hex(buildReceiptDigestPayload(unsignedReceipt));
  const actualNormalized =
    typeof receipt.receiptSha256 === 'string' ? receipt.receiptSha256.toLowerCase() : '';
  if (!constantTimeEqualStrings(recomputed.sha256Hex, actualNormalized)) {
    issues.push('Recomputed canonical SHA-256 digest does not match receiptSha256.');
  }

  return Object.freeze({
    valid: issues.length === 0,
    receiptId: receipt.receiptId,
    expectedReceiptSha256: recomputed.sha256Hex,
    actualReceiptSha256: receipt.receiptSha256,
    canonicalPayload: recomputed.canonicalJson,
    issues: Object.freeze(issues),
  });
}

export async function verifyConsentHistoryLedger(
  history: readonly ConsentReceiptRecord[],
): Promise<ConsentLedgerVerificationResult> {
  const issues: ConsentLedgerIssue[] = [];
  const seenIds = new Set<string>();
  const lastByStream = new Map<string, { readonly sha256: string; readonly ms: number }>();

  for (let i = 0; i < history.length; i += 1) {
    const receipt = history[i];
    if (receipt === undefined) {
      continue;
    }

    if (seenIds.has(receipt.receiptId)) {
      issues.push({
        index: i,
        receiptId: receipt.receiptId,
        code: 'DUPLICATE_RECEIPT_ID',
        message: `Duplicate receiptId "${receipt.receiptId}" at index ${i}.`,
      });
    } else {
      seenIds.add(receipt.receiptId);
    }

    const integrity = await verifyConsentReceiptIntegrity(receipt);
    if (!integrity.valid) {
      const digestMismatch = !constantTimeEqualStrings(
        integrity.expectedReceiptSha256,
        receipt.receiptSha256.toLowerCase(),
      );
      issues.push({
        index: i,
        receiptId: receipt.receiptId,
        code: digestMismatch ? 'RECEIPT_DIGEST_MISMATCH' : 'INVALID_RECEIPT_STRUCTURE',
        message: integrity.issues.join(' '),
      });
    }

    const streamKey = `${receipt.organizationId}::${receipt.subjectUserId}::${receipt.purpose}`;
    const prev = lastByStream.get(streamKey);
    const expectedPrevSha = prev !== undefined ? prev.sha256 : null;
    const actualPrevSha =
      receipt.previousReceiptSha256 !== null ? receipt.previousReceiptSha256.toLowerCase() : null;
    const prevMatches =
      expectedPrevSha === null
        ? actualPrevSha === null
        : actualPrevSha !== null && constantTimeEqualStrings(actualPrevSha, expectedPrevSha);
    if (!prevMatches) {
      issues.push({
        index: i,
        receiptId: receipt.receiptId,
        code: 'CHAIN_PREVIOUS_HASH_MISMATCH',
        message: `Receipt "${receipt.receiptId}" previousReceiptSha256 mismatch (expected ${String(expectedPrevSha)}, found ${String(receipt.previousReceiptSha256)}).`,
      });
    }

    const receiptMs = parseStrictIsoTimestampMs(receipt.recordedAtIso);
    if (prev !== undefined && receiptMs !== null && receiptMs < prev.ms) {
      issues.push({
        index: i,
        receiptId: receipt.receiptId,
        code: 'CHRONOLOGY_REGRESSION',
        message: `Receipt "${receipt.receiptId}" timestamp ${receipt.recordedAtIso} regresses before previous stream entry.`,
      });
    }

    if (receiptMs !== null) {
      lastByStream.set(streamKey, {
        sha256: receipt.receiptSha256.toLowerCase(),
        ms: receiptMs,
      });
    }
  }

  return Object.freeze({
    valid: issues.length === 0,
    totalReceipts: history.length,
    issues: Object.freeze(issues),
  });
}

interface NormalizedPolicyDescriptor {
  readonly version: string;
  readonly documentSha256: string | null;
}

function normalizeActivePolicyEntry(
  purpose: ConsentPurpose,
  rawEntry: string | PolicyDocumentDescriptor,
): NormalizedPolicyDescriptor {
  if (typeof rawEntry === 'string') {
    return {
      version: requireDocumentVersion(rawEntry, `activePolicyVersions.${purpose}`),
      documentSha256: null,
    };
  }
  const version = requireDocumentVersion(
    rawEntry.version,
    `activePolicyVersions.${purpose}.version`,
  );
  const documentSha256 =
    rawEntry.documentSha256 !== undefined
      ? requireSha256Hex(rawEntry.documentSha256, `activePolicyVersions.${purpose}.documentSha256`)
      : null;
  return { version, documentSha256 };
}

function filterAndValidateConsentScope(
  history: readonly ConsentReceiptRecord[],
  options?: ConsentEvaluationOptions,
): {
  readonly filtered: readonly ConsentReceiptRecord[];
  readonly resolvedSubjectUserId: string | null;
  readonly resolvedOrganizationId: string | null;
  readonly evaluatedAtIso: string | null;
} {
  const subjectFilter =
    options?.subjectUserId !== undefined
      ? requireNonEmptyIdentifier(
          options.subjectUserId,
          'INVALID_SUBJECT_USER_ID',
          'subjectUserId',
        )
      : null;
  const organizationFilter =
    options?.organizationId !== undefined
      ? requireNonEmptyIdentifier(
          options.organizationId,
          'INVALID_ORGANIZATION_ID',
          'organizationId',
        )
      : null;
  const asOf =
    options?.asOfIso !== undefined
      ? requireStrictIsoTimestamp(options.asOfIso, 'asOfIso')
      : null;

  const filtered: ConsentReceiptRecord[] = [];
  const distinctSubjects = new Set<string>();
  const distinctOrgs = new Set<string>();

  for (let i = 0; i < history.length; i += 1) {
    const entry = history[i];
    if (entry === undefined) {
      continue;
    }
    if (subjectFilter !== null && entry.subjectUserId !== subjectFilter) {
      continue;
    }
    if (organizationFilter !== null && entry.organizationId !== organizationFilter) {
      continue;
    }
    if (asOf !== null) {
      const entryMs = parseStrictIsoTimestampMs(entry.recordedAtIso);
      if (entryMs === null) {
        throw new ConsentRetentionError(
          'INVALID_TIMESTAMP_ISO',
          `Consent receipt "${entry.receiptId}" contains invalid recordedAtIso "${entry.recordedAtIso}".`,
          { receiptId: entry.receiptId, recordedAtIso: entry.recordedAtIso },
        );
      }
      if (entryMs > asOf.ms) {
        continue;
      }
    }
    distinctSubjects.add(entry.subjectUserId);
    distinctOrgs.add(entry.organizationId);
    filtered.push(entry);
  }

  if (subjectFilter === null && distinctSubjects.size > 1) {
    throw new ConsentRetentionError(
      'AMBIGUOUS_MULTI_SUBJECT_HISTORY',
      'Consent history contains multiple subjects; pass options.subjectUserId to isolate evaluation.',
      { distinctSubjectCount: distinctSubjects.size },
    );
  }
  if (organizationFilter === null && distinctOrgs.size > 1) {
    throw new ConsentRetentionError(
      'AMBIGUOUS_MULTI_ORGANIZATION_HISTORY',
      'Consent history contains multiple organizations; pass options.organizationId to isolate evaluation.',
      { distinctOrganizationCount: distinctOrgs.size },
    );
  }

  const firstSubject = distinctSubjects.values().next();
  const singleSubject: string | null =
    subjectFilter !== null ? subjectFilter : firstSubject.done ? null : firstSubject.value;
  const firstOrg = distinctOrgs.values().next();
  const singleOrg: string | null =
    organizationFilter !== null ? organizationFilter : firstOrg.done ? null : firstOrg.value;

  return {
    filtered,
    resolvedSubjectUserId: singleSubject,
    resolvedOrganizationId: singleOrg,
    evaluatedAtIso: asOf !== null ? asOf.iso : null,
  };
}

export function evaluateCurrentConsentStatus(
  history: readonly ConsentReceiptRecord[],
  options?: ConsentEvaluationOptions,
): ConsentStatusEvaluation {
  const scope = filterAndValidateConsentScope(history, options);

  const activePolicyMap = new Map<ConsentPurpose, NormalizedPolicyDescriptor>();
  if (options?.activePolicyVersions !== undefined) {
    const entries = Object.entries(options.activePolicyVersions);
    for (let i = 0; i < entries.length; i += 1) {
      const pair = entries[i];
      if (pair === undefined) {
        continue;
      }
      const [rawPurpose, rawDescriptor] = pair;
      if (rawDescriptor === undefined) {
        continue;
      }
      if (!isConsentPurpose(rawPurpose)) {
        throw new ConsentRetentionError(
          'INVALID_CONSENT_PURPOSE',
          `Unknown consent purpose "${rawPurpose}" in activePolicyVersions.`,
          { purpose: rawPurpose },
        );
      }
      activePolicyMap.set(rawPurpose, normalizeActivePolicyEntry(rawPurpose, rawDescriptor));
    }
  }

  const orderedByPurpose = new Map<
    ConsentPurpose,
    Array<{ readonly receipt: ConsentReceiptRecord; readonly ms: number; readonly order: number }>
  >();

  for (let i = 0; i < CONSENT_PURPOSES.length; i += 1) {
    const purpose = CONSENT_PURPOSES[i];
    if (purpose !== undefined) {
      orderedByPurpose.set(purpose, []);
    }
  }

  for (let i = 0; i < scope.filtered.length; i += 1) {
    const receipt = scope.filtered[i];
    if (receipt === undefined) {
      continue;
    }
    const bucket = orderedByPurpose.get(receipt.purpose);
    if (bucket === undefined) {
      continue;
    }
    const ms = parseStrictIsoTimestampMs(receipt.recordedAtIso);
    if (ms === null) {
      throw new ConsentRetentionError(
        'INVALID_TIMESTAMP_ISO',
        `Consent receipt "${receipt.receiptId}" contains invalid recordedAtIso "${receipt.recordedAtIso}".`,
        { receiptId: receipt.receiptId, recordedAtIso: receipt.recordedAtIso },
      );
    }
    bucket.push({ receipt, ms, order: i });
  }

  const mutableStatus: Partial<Record<ConsentPurpose, PurposeConsentStatus>> = {};
  const grantedPurposes: ConsentPurpose[] = [];
  const effectivePurposes: ConsentPurpose[] = [];

  for (let i = 0; i < CONSENT_PURPOSES.length; i += 1) {
    const purpose = CONSENT_PURPOSES[i];
    if (purpose === undefined) {
      continue;
    }
    const bucket = orderedByPurpose.get(purpose) ?? [];
    bucket.sort((left, right) =>
      left.ms !== right.ms ? left.ms - right.ms : left.order - right.order,
    );

    const optional = isOptionalConsentPurpose(purpose);
    const activeDescriptor = activePolicyMap.get(purpose) ?? null;

    let everGranted = false;
    let lastGrantedAtIso: string | null = null;
    let lastRevokedAtIso: string | null = null;

    for (let j = 0; j < bucket.length; j += 1) {
      const item = bucket[j];
      if (item === undefined) {
        continue;
      }
      if (item.receipt.granted) {
        everGranted = true;
        lastGrantedAtIso = item.receipt.recordedAtIso;
        lastRevokedAtIso = null;
      } else if (everGranted) {
        lastRevokedAtIso = item.receipt.recordedAtIso;
      }
    }

    const latestItem = bucket.length > 0 ? bucket[bucket.length - 1] : undefined;
    const latestReceipt = latestItem !== undefined ? latestItem.receipt : null;

    let state: PurposeConsentLifecycleState;
    let granted: boolean;
    let effectiveGranted: boolean;
    let activeVersionMatched: boolean | null;

    if (latestReceipt === null) {
      state = 'NEVER_GRANTED';
      granted = false;
      effectiveGranted = false;
      activeVersionMatched = activeDescriptor !== null ? false : null;
    } else if (!latestReceipt.granted) {
      state = everGranted ? 'REVOKED' : 'DENIED';
      granted = false;
      effectiveGranted = false;
      activeVersionMatched =
        activeDescriptor !== null
          ? latestReceipt.documentVersion === activeDescriptor.version &&
            (activeDescriptor.documentSha256 === null ||
              latestReceipt.documentSha256.toLowerCase() === activeDescriptor.documentSha256)
          : null;
    } else {
      granted = true;
      if (activeDescriptor !== null) {
        const versionMatches = latestReceipt.documentVersion === activeDescriptor.version;
        const digestMatches =
          activeDescriptor.documentSha256 === null ||
          latestReceipt.documentSha256.toLowerCase() === activeDescriptor.documentSha256;
        activeVersionMatched = versionMatches && digestMatches;
        if (activeVersionMatched) {
          state = 'GRANTED';
          effectiveGranted = true;
        } else {
          state = 'RECONSENT_REQUIRED';
          effectiveGranted = false;
        }
      } else {
        activeVersionMatched = null;
        state = 'GRANTED';
        effectiveGranted = true;
      }
    }

    if (granted) {
      grantedPurposes.push(purpose);
    }
    if (effectiveGranted) {
      effectivePurposes.push(purpose);
    }

    mutableStatus[purpose] = Object.freeze({
      purpose,
      optional,
      granted,
      effectiveGranted,
      state,
      latestReceipt,
      activeDocumentVersion: activeDescriptor !== null ? activeDescriptor.version : null,
      recordedDocumentVersion: latestReceipt !== null ? latestReceipt.documentVersion : null,
      activeVersionMatched,
      decisionCount: bucket.length,
      grantedAtIso: lastGrantedAtIso,
      revokedAtIso: lastRevokedAtIso,
    });
  }

  const byPurpose = Object.freeze(
    mutableStatus as Record<ConsentPurpose, PurposeConsentStatus>,
  );

  let allMandatoryAccepted = true;
  for (let i = 0; i < MANDATORY_CONSENT_PURPOSES.length; i += 1) {
    const mandatoryPurpose = MANDATORY_CONSENT_PURPOSES[i];
    if (mandatoryPurpose !== undefined && !byPurpose[mandatoryPurpose].effectiveGranted) {
      allMandatoryAccepted = false;
      break;
    }
  }

  return Object.freeze({
    subjectUserId: scope.resolvedSubjectUserId,
    organizationId: scope.resolvedOrganizationId,
    evaluatedAtIso: scope.evaluatedAtIso,
    totalReceiptsConsidered: scope.filtered.length,
    privacyByDefaultEnforced: true,
    byPurpose,
    grantedPurposes: Object.freeze(grantedPurposes),
    effectivePurposes: Object.freeze(effectivePurposes),
    allMandatoryAccepted,
  });
}

export function requiresReconsent(
  history: readonly ConsentReceiptRecord[],
  activePolicyVersions: ActivePolicyVersions,
  options?: Omit<ConsentEvaluationOptions, 'activePolicyVersions'>,
): ReconsentEvaluationResult {
  const baseEval = evaluateCurrentConsentStatus(history, options);

  const assessments: PurposeReconsentAssessment[] = [];
  const purposesRequiringReconsent: ConsentPurpose[] = [];
  const mandatoryPurposesPending: ConsentPurpose[] = [];
  const optionalPurposesSuspended: ConsentPurpose[] = [];

  const entries = Object.entries(activePolicyVersions);
  for (let i = 0; i < entries.length; i += 1) {
    const pair = entries[i];
    if (pair === undefined) {
      continue;
    }
    const [rawPurpose, rawDescriptor] = pair;
    if (rawDescriptor === undefined) {
      continue;
    }
    if (!isConsentPurpose(rawPurpose)) {
      throw new ConsentRetentionError(
        'INVALID_CONSENT_PURPOSE',
        `Unknown consent purpose "${rawPurpose}" in activePolicyVersions.`,
        { purpose: rawPurpose },
      );
    }

    const purpose = rawPurpose;
    const normalized = normalizeActivePolicyEntry(purpose, rawDescriptor);
    const current = baseEval.byPurpose[purpose];
    const optional = isOptionalConsentPurpose(purpose);
    const latest = current.latestReceipt;

    let needsReconsent = false;
    let reason: ReconsentReasonCode;

    if (latest === null) {
      if (optional) {
        needsReconsent = false;
        reason = 'OPTIONAL_NOT_GRANTED';
      } else {
        needsReconsent = true;
        reason = 'MANDATORY_NEVER_ACCEPTED';
      }
    } else if (!latest.granted) {
      if (optional) {
        needsReconsent = false;
        reason = 'OPTIONAL_REVOKED_OR_DENIED';
      } else {
        needsReconsent = true;
        reason = 'MANDATORY_REVOKED_OR_DENIED';
      }
    } else if (latest.documentVersion !== normalized.version) {
      needsReconsent = true;
      reason = 'DOCUMENT_VERSION_SUPERSEDED';
    } else if (
      normalized.documentSha256 !== null &&
      latest.documentSha256.toLowerCase() !== normalized.documentSha256
    ) {
      needsReconsent = true;
      reason = 'DOCUMENT_DIGEST_CHANGED';
    } else {
      needsReconsent = false;
      reason = 'SATISFIED_CURRENT_VERSION';
    }

    if (needsReconsent) {
      purposesRequiringReconsent.push(purpose);
      if (optional) {
        optionalPurposesSuspended.push(purpose);
      } else {
        mandatoryPurposesPending.push(purpose);
      }
    }

    assessments.push(
      Object.freeze({
        purpose,
        optional,
        requiresReconsent: needsReconsent,
        reason,
        activeVersion: normalized.version,
        activeDocumentSha256: normalized.documentSha256,
        recordedVersion: latest !== null ? latest.documentVersion : null,
        recordedDocumentSha256: latest !== null ? latest.documentSha256 : null,
        lastDecisionGranted: latest !== null ? latest.granted : null,
      }),
    );
  }

  return Object.freeze({
    requiresReconsent: purposesRequiringReconsent.length > 0,
    purposesRequiringReconsent: Object.freeze(purposesRequiringReconsent),
    mandatoryPurposesPending: Object.freeze(mandatoryPurposesPending),
    optionalPurposesSuspended: Object.freeze(optionalPurposesSuspended),
    assessments: Object.freeze(assessments),
  });
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && Number.isFinite(value) && value >= 0;
}

function resolveHardMaxCapForCategory(category: RetentionDataCategory): number | null {
  if (category === 'marketing_telemetry') {
    return MARKETING_TELEMETRY_HARD_MAX_DAYS;
  }
  if (category === 'guest_ephemeral_cache') {
    return GUEST_CACHE_HARD_MAX_DAYS;
  }
  return null;
}

export function buildDefaultOrgRetentionPolicy(
  organizationId: string,
  policyVersion = '1.0.0',
  updatedAtIso: string | null = null,
): OrgRetentionPolicy {
  const result = validateOrgRetentionPolicy({
    organizationId,
    policyVersion,
    updatedAtIso,
  });
  if (!result.valid || result.policy === null) {
    const firstViolation = result.violations[0];
    throw new ConsentRetentionError(
      'INVALID_ORG_RETENTION_POLICY',
      firstViolation !== undefined
        ? firstViolation.message
        : 'Unable to construct default organization retention policy.',
      { violations: result.violations },
    );
  }
  return result.policy;
}

export function validateOrgRetentionPolicy(
  input: OrgRetentionPolicyInput,
): OrgRetentionPolicyValidationResult {
  const violations: RetentionPolicyViolation[] = [];

  const orgIdValid =
    typeof input.organizationId === 'string' && input.organizationId.trim().length > 0;
  const organizationId = orgIdValid ? input.organizationId.trim() : '';
  if (!orgIdValid) {
    violations.push(
      Object.freeze({
        code: 'INVALID_ORGANIZATION_ID',
        category: null,
        field: 'organizationId',
        configuredValue: input.organizationId,
        requiredMinimumDays: null,
        allowedMaximumDays: null,
        legalReference: null,
        message: 'Field "organizationId" must be a non-empty string.',
      }),
    );
  }

  const rawPolicyVersion = input.policyVersion ?? '1.0.0';
  const policyVersionValid =
    typeof rawPolicyVersion === 'string' && VERSION_PATTERN.test(rawPolicyVersion.trim());
  const policyVersion = policyVersionValid ? rawPolicyVersion.trim() : '';
  if (!policyVersionValid) {
    violations.push(
      Object.freeze({
        code: 'INVALID_POLICY_VERSION',
        category: null,
        field: 'policyVersion',
        configuredValue: rawPolicyVersion,
        requiredMinimumDays: null,
        allowedMaximumDays: null,
        legalReference: null,
        message: 'Field "policyVersion" must be a valid version token.',
      }),
    );
  }

  let normalizedUpdatedAtIso: string | null = null;
  if (input.updatedAtIso !== undefined && input.updatedAtIso !== null) {
    if (parseStrictIsoTimestampMs(input.updatedAtIso) === null) {
      violations.push(
        Object.freeze({
          code: 'INVALID_UPDATED_AT_ISO',
          category: null,
          field: 'updatedAtIso',
          configuredValue: input.updatedAtIso,
          requiredMinimumDays: null,
          allowedMaximumDays: null,
          legalReference: null,
          message: 'Field "updatedAtIso" must be a valid ISO-8601 timestamp with timezone.',
        }),
      );
    } else {
      normalizedUpdatedAtIso = input.updatedAtIso;
    }
  }

  if (input.rules !== undefined) {
    const providedKeys = Object.keys(input.rules);
    for (let i = 0; i < providedKeys.length; i += 1) {
      const key = providedKeys[i];
      if (key !== undefined && !isRetentionDataCategory(key)) {
        violations.push(
          Object.freeze({
            code: 'UNKNOWN_RETENTION_CATEGORY',
            category: null,
            field: `rules.${key}`,
            configuredValue: key,
            requiredMinimumDays: null,
            allowedMaximumDays: null,
            legalReference: null,
            message: `Unknown retention data category "${key}".`,
          }),
        );
      }
    }
  }

  const resolvedRules: Partial<Record<RetentionDataCategory, RetentionCategoryRule>> = {};

  for (let i = 0; i < RETENTION_DATA_CATEGORIES.length; i += 1) {
    const category = RETENTION_DATA_CATEGORIES[i];
    if (category === undefined) {
      continue;
    }
    const baseRule = DEFAULT_RETENTION_SCHEDULE[category];
    const override = input.rules !== undefined ? input.rules[category] : undefined;
    const legalFloorDays = LEGAL_RETENTION_FLOOR_DAYS[category];
    const hardMaxCap = resolveHardMaxCapForCategory(category);

    let effectiveMaxDays: number | null = baseRule.maxRetentionDays;
    if (override !== undefined && override.maxRetentionDays !== undefined) {
      if (override.maxRetentionDays === null) {
        if (category === 'marketing_telemetry') {
          violations.push(
            Object.freeze({
              code: 'UNBOUNDED_MARKETING_RETENTION_FORBIDDEN',
              category,
              field: `rules.${category}.maxRetentionDays`,
              configuredValue: null,
              requiredMinimumDays: null,
              allowedMaximumDays: hardMaxCap,
              legalReference: baseRule.legalBasisSummary,
              message:
                'Category "marketing_telemetry" requires a finite upper retention ceiling under LGPD data minimization.',
            }),
          );
        } else if (category === 'guest_ephemeral_cache') {
          violations.push(
            Object.freeze({
              code: 'UNBOUNDED_GUEST_CACHE_RETENTION_FORBIDDEN',
              category,
              field: `rules.${category}.maxRetentionDays`,
              configuredValue: null,
              requiredMinimumDays: null,
              allowedMaximumDays: hardMaxCap,
              legalReference: baseRule.legalBasisSummary,
              message:
                'Category "guest_ephemeral_cache" requires a finite upper retention ceiling.',
            }),
          );
        } else {
          effectiveMaxDays = null;
        }
      } else if (!isNonNegativeInteger(override.maxRetentionDays)) {
        violations.push(
          Object.freeze({
            code: 'INVALID_MAX_RETENTION_DAYS',
            category,
            field: `rules.${category}.maxRetentionDays`,
            configuredValue: override.maxRetentionDays,
            requiredMinimumDays: legalFloorDays,
            allowedMaximumDays: hardMaxCap,
            legalReference: baseRule.legalBasisSummary,
            message: `Category "${category}" maxRetentionDays must be a non-negative integer or null.`,
          }),
        );
      } else {
        effectiveMaxDays = override.maxRetentionDays;
        if (hardMaxCap !== null && effectiveMaxDays > hardMaxCap) {
          violations.push(
            Object.freeze({
              code: 'MAX_CEILING_EXCEEDS_HARD_CAP',
              category,
              field: `rules.${category}.maxRetentionDays`,
              configuredValue: effectiveMaxDays,
              requiredMinimumDays: legalFloorDays,
              allowedMaximumDays: hardMaxCap,
              legalReference: baseRule.legalBasisSummary,
              message: `Category "${category}" maxRetentionDays (${effectiveMaxDays}) exceeds the platform minimization cap of ${hardMaxCap} days.`,
            }),
          );
        }
        if (effectiveMaxDays < legalFloorDays) {
          violations.push(
            Object.freeze({
              code: 'MAX_CEILING_BELOW_LEGAL_FLOOR',
              category,
              field: `rules.${category}.maxRetentionDays`,
              configuredValue: effectiveMaxDays,
              requiredMinimumDays: legalFloorDays,
              allowedMaximumDays: hardMaxCap,
              legalReference: baseRule.legalBasisSummary,
              message: `Category "${category}" maxRetentionDays (${effectiveMaxDays}) cannot be shorter than the legal floor of ${legalFloorDays} days.`,
            }),
          );
        }
      }
    }

    let effectiveTotalDays: number;
    if (override !== undefined && override.totalRetentionDays !== undefined) {
      if (!isNonNegativeInteger(override.totalRetentionDays)) {
        violations.push(
          Object.freeze({
            code: 'INVALID_TOTAL_RETENTION_DAYS',
            category,
            field: `rules.${category}.totalRetentionDays`,
            configuredValue: override.totalRetentionDays,
            requiredMinimumDays: legalFloorDays,
            allowedMaximumDays: effectiveMaxDays,
            legalReference: baseRule.legalBasisSummary,
            message: `Category "${category}" totalRetentionDays must be a non-negative integer.`,
          }),
        );
        effectiveTotalDays = baseRule.totalRetentionDays;
      } else {
        effectiveTotalDays = override.totalRetentionDays;
      }
    } else if (effectiveMaxDays !== null) {
      effectiveTotalDays = Math.min(baseRule.totalRetentionDays, effectiveMaxDays);
    } else {
      effectiveTotalDays = baseRule.totalRetentionDays;
    }

    if (effectiveTotalDays < legalFloorDays) {
      violations.push(
        Object.freeze({
          code: 'RETENTION_BELOW_LEGAL_FLOOR',
          category,
          field: `rules.${category}.totalRetentionDays`,
          configuredValue: effectiveTotalDays,
          requiredMinimumDays: legalFloorDays,
          allowedMaximumDays: effectiveMaxDays,
          legalReference: baseRule.legalBasisSummary,
          message: `Category "${category}" cannot configure totalRetentionDays (${effectiveTotalDays}) below the Brazilian legal floor of ${legalFloorDays} days (${baseRule.legalBasisSummary}).`,
        }),
      );
    }

    if (effectiveMaxDays !== null && effectiveTotalDays > effectiveMaxDays) {
      violations.push(
        Object.freeze({
          code: 'RETENTION_EXCEEDS_MAX_CEILING',
          category,
          field: `rules.${category}.totalRetentionDays`,
          configuredValue: effectiveTotalDays,
          requiredMinimumDays: legalFloorDays,
          allowedMaximumDays: effectiveMaxDays,
          legalReference: baseRule.legalBasisSummary,
          message: `Category "${category}" totalRetentionDays (${effectiveTotalDays}) exceeds the configured ceiling of ${effectiveMaxDays} days.`,
        }),
      );
    }

    let effectiveActiveDays: number;
    if (override !== undefined && override.activeRetentionDays !== undefined) {
      if (!isNonNegativeInteger(override.activeRetentionDays)) {
        violations.push(
          Object.freeze({
            code: 'INVALID_ACTIVE_RETENTION_DAYS',
            category,
            field: `rules.${category}.activeRetentionDays`,
            configuredValue: override.activeRetentionDays,
            requiredMinimumDays: 0,
            allowedMaximumDays: effectiveTotalDays,
            legalReference: baseRule.legalBasisSummary,
            message: `Category "${category}" activeRetentionDays must be a non-negative integer.`,
          }),
        );
        effectiveActiveDays = Math.min(baseRule.activeRetentionDays, effectiveTotalDays);
      } else {
        effectiveActiveDays = override.activeRetentionDays;
      }
    } else {
      effectiveActiveDays = Math.min(baseRule.activeRetentionDays, effectiveTotalDays);
    }

    if (effectiveActiveDays > effectiveTotalDays) {
      violations.push(
        Object.freeze({
          code: 'ACTIVE_EXCEEDS_TOTAL_RETENTION',
          category,
          field: `rules.${category}.activeRetentionDays`,
          configuredValue: effectiveActiveDays,
          requiredMinimumDays: 0,
          allowedMaximumDays: effectiveTotalDays,
          legalReference: baseRule.legalBasisSummary,
          message: `Category "${category}" activeRetentionDays (${effectiveActiveDays}) cannot exceed totalRetentionDays (${effectiveTotalDays}).`,
        }),
      );
    }

    resolvedRules[category] = freezeRule({
      category,
      activeRetentionDays: effectiveActiveDays,
      totalRetentionDays: effectiveTotalDays,
      legalFloorDays,
      maxRetentionDays: effectiveMaxDays,
      purgeOnConsentRevocation: baseRule.purgeOnConsentRevocation,
      linkedConsentPurposes: baseRule.linkedConsentPurposes,
      legalBasisSummary: baseRule.legalBasisSummary,
    });
  }

  const valid = violations.length === 0;
  const policy: OrgRetentionPolicy | null = valid
    ? Object.freeze({
        organizationId,
        policyVersion,
        updatedAtIso: normalizedUpdatedAtIso,
        rules: Object.freeze(resolvedRules as Record<RetentionDataCategory, RetentionCategoryRule>),
      })
    : null;

  return Object.freeze({
    valid,
    organizationId,
    policy,
    violations: Object.freeze(violations),
  });
}

function evaluateConsentDrivenPurge(
  record: RetentionRecordInput,
  rule: RetentionCategoryRule,
  nowIso: string,
): {
  readonly shouldPurgeImmediately: boolean;
  readonly reasonCode: 'CONSENT_REVOKED_IMMEDIATE_PURGE' | 'CONSENT_MISSING_OR_DENIED_PURGE' | null;
  readonly detail: string | null;
} {
  if (!rule.purgeOnConsentRevocation) {
    return { shouldPurgeImmediately: false, reasonCode: null, detail: null };
  }

  if (record.consentRevoked === true) {
    return {
      shouldPurgeImmediately: true,
      reasonCode: 'CONSENT_REVOKED_IMMEDIATE_PURGE',
      detail: `Consent revoked for "${record.category}"; immediate purge required under LGPD Art. 16 / GDPR Art. 17.`,
    };
  }

  if (record.consentHistory !== undefined) {
    const evalOptions: ConsentEvaluationOptions = {
      organizationId: record.organizationId,
      asOfIso: nowIso,
      ...(record.subjectUserId !== undefined ? { subjectUserId: record.subjectUserId } : {}),
    };
    const status = evaluateCurrentConsentStatus(record.consentHistory, evalOptions);

    if (record.consentPurpose !== undefined) {
      if (!isConsentPurpose(record.consentPurpose)) {
        throw new ConsentRetentionError(
          'INVALID_CONSENT_PURPOSE',
          `Unknown consentPurpose "${String(record.consentPurpose)}" on retention record "${record.recordId}".`,
          { recordId: record.recordId, consentPurpose: record.consentPurpose },
        );
      }
      const purposeStatus = status.byPurpose[record.consentPurpose];
      if (purposeStatus.state === 'REVOKED') {
        return {
          shouldPurgeImmediately: true,
          reasonCode: 'CONSENT_REVOKED_IMMEDIATE_PURGE',
          detail: `Consent for purpose "${record.consentPurpose}" was revoked; immediate purge required.`,
        };
      }
      if (!purposeStatus.effectiveGranted) {
        return {
          shouldPurgeImmediately: true,
          reasonCode: 'CONSENT_MISSING_OR_DENIED_PURGE',
          detail: `Consent for purpose "${record.consentPurpose}" is not actively granted (${purposeStatus.state}); immediate purge required.`,
        };
      }
      return { shouldPurgeImmediately: false, reasonCode: null, detail: null };
    }

    let anyRevoked = false;
    let anyGranted = false;
    for (let i = 0; i < rule.linkedConsentPurposes.length; i += 1) {
      const linkedPurpose = rule.linkedConsentPurposes[i];
      if (linkedPurpose === undefined) {
        continue;
      }
      const purposeStatus = status.byPurpose[linkedPurpose];
      if (purposeStatus.state === 'REVOKED') {
        anyRevoked = true;
      }
      if (purposeStatus.effectiveGranted) {
        anyGranted = true;
      }
    }

    if (anyRevoked) {
      return {
        shouldPurgeImmediately: true,
        reasonCode: 'CONSENT_REVOKED_IMMEDIATE_PURGE',
        detail: `Linked marketing consent was revoked for category "${record.category}"; immediate purge required.`,
      };
    }
    if (!anyGranted) {
      return {
        shouldPurgeImmediately: true,
        reasonCode: 'CONSENT_MISSING_OR_DENIED_PURGE',
        detail: `No active marketing consent found in history for category "${record.category}"; immediate purge required.`,
      };
    }
  }

  return { shouldPurgeImmediately: false, reasonCode: null, detail: null };
}

export function evaluateRecordRetentionDisposition(
  record: RetentionRecordInput,
  policy: OrgRetentionPolicy,
  nowIso: string,
): RecordRetentionDispositionResult {
  const recordId = requireNonEmptyIdentifier(record.recordId, 'INVALID_RECORD_ID', 'recordId');
  const recordOrgId = requireNonEmptyIdentifier(
    record.organizationId,
    'INVALID_ORGANIZATION_ID',
    'organizationId',
  );
  if (!isRetentionDataCategory(record.category)) {
    throw new ConsentRetentionError(
      'INVALID_RETENTION_CATEGORY',
      `Unknown retention category "${String(record.category)}".`,
      { recordId, category: record.category },
    );
  }
  if (typeof record.legalHoldActive !== 'boolean') {
    throw new ConsentRetentionError(
      'INVALID_LEGAL_HOLD_FLAG',
      'Field "legalHoldActive" must be an explicit boolean.',
      { recordId },
    );
  }

  const created = requireStrictIsoTimestamp(record.createdAtIso, 'createdAtIso');
  const anchor =
    record.retentionAnchorIso !== undefined
      ? requireStrictIsoTimestamp(record.retentionAnchorIso, 'retentionAnchorIso')
      : created;
  const now = requireStrictIsoTimestamp(nowIso, 'nowIso');

  const policyCheck = validateOrgRetentionPolicy(policy);
  if (!policyCheck.valid || policyCheck.policy === null) {
    throw new ConsentRetentionError(
      'INVALID_ORG_RETENTION_POLICY',
      'Retention policy failed legal floor or ceiling validation.',
      { violations: policyCheck.violations },
    );
  }

  if (policyCheck.policy.organizationId !== recordOrgId) {
    throw new ConsentRetentionError(
      'ORGANIZATION_POLICY_MISMATCH',
      `Record "${recordId}" belongs to organization "${recordOrgId}", but supplied retention policy belongs to "${policyCheck.policy.organizationId}".`,
      {
        recordId,
        recordOrganizationId: recordOrgId,
        policyOrganizationId: policyCheck.policy.organizationId,
      },
    );
  }

  const rule = policyCheck.policy.rules[record.category];
  const rawAgeMs = now.ms - anchor.ms;
  const clockSkewFuture = rawAgeMs < 0;
  const clampedAgeMs = Math.max(0, rawAgeMs);
  const ageDays = Number((clampedAgeMs / MS_PER_DAY).toFixed(6));

  const activeUntilMs = anchor.ms + rule.activeRetentionDays * MS_PER_DAY;
  const retainUntilMs = anchor.ms + rule.totalRetentionDays * MS_PER_DAY;
  const activeUntilIso = new Date(activeUntilMs).toISOString();
  const retainUntilIso = new Date(retainUntilMs).toISOString();

  if (record.legalHoldActive) {
    const holdSuffix =
      record.legalHoldReason !== undefined && record.legalHoldReason.trim().length > 0
        ? ` (${record.legalHoldReason.trim()})`
        : '';
    return Object.freeze({
      recordId,
      organizationId: recordOrgId,
      category: record.category,
      disposition: 'LEGAL_HOLD_PROTECTED',
      purgeAllowed: false,
      legalHoldActive: true,
      reasonCode: 'LEGAL_HOLD_ACTIVE',
      explanation: `Legal hold is active on record "${recordId}"${holdSuffix}; purge and destructive disposal are strictly blocked regardless of expiration.`,
      evaluatedAtIso: now.iso,
      anchorIso: anchor.iso,
      ageDays,
      activeRetentionDays: rule.activeRetentionDays,
      totalRetentionDays: rule.totalRetentionDays,
      legalFloorDays: rule.legalFloorDays,
      activeUntilIso,
      retainUntilIso,
      daysUntilPurgeEligibility: null,
      consentTriggeredPurge: false,
      clockSkewFuture,
    });
  }

  const consentCheck = evaluateConsentDrivenPurge(record, rule, now.iso);
  if (consentCheck.shouldPurgeImmediately && consentCheck.reasonCode !== null) {
    return Object.freeze({
      recordId,
      organizationId: recordOrgId,
      category: record.category,
      disposition: 'ELIGIBLE_FOR_PURGE',
      purgeAllowed: true,
      legalHoldActive: false,
      reasonCode: consentCheck.reasonCode,
      explanation: consentCheck.detail ?? 'Immediate purge required due to consent revocation.',
      evaluatedAtIso: now.iso,
      anchorIso: anchor.iso,
      ageDays,
      activeRetentionDays: rule.activeRetentionDays,
      totalRetentionDays: rule.totalRetentionDays,
      legalFloorDays: rule.legalFloorDays,
      activeUntilIso,
      retainUntilIso,
      daysUntilPurgeEligibility: 0,
      consentTriggeredPurge: true,
      clockSkewFuture,
    });
  }

  if (clampedAgeMs >= rule.totalRetentionDays * MS_PER_DAY) {
    return Object.freeze({
      recordId,
      organizationId: recordOrgId,
      category: record.category,
      disposition: 'ELIGIBLE_FOR_PURGE',
      purgeAllowed: true,
      legalHoldActive: false,
      reasonCode: 'RETENTION_WINDOW_EXPIRED',
      explanation: `Record "${recordId}" reached or exceeded its ${rule.totalRetentionDays}-day retention window (age ${ageDays} days) and is eligible for purge.`,
      evaluatedAtIso: now.iso,
      anchorIso: anchor.iso,
      ageDays,
      activeRetentionDays: rule.activeRetentionDays,
      totalRetentionDays: rule.totalRetentionDays,
      legalFloorDays: rule.legalFloorDays,
      activeUntilIso,
      retainUntilIso,
      daysUntilPurgeEligibility: 0,
      consentTriggeredPurge: false,
      clockSkewFuture,
    });
  }

  const remainingMs = retainUntilMs - (clockSkewFuture ? anchor.ms : now.ms);
  const daysUntilPurgeEligibility = Number(Math.max(0, remainingMs / MS_PER_DAY).toFixed(6));

  if (clampedAgeMs >= rule.activeRetentionDays * MS_PER_DAY) {
    return Object.freeze({
      recordId,
      organizationId: recordOrgId,
      category: record.category,
      disposition: 'ARCHIVE_COLD',
      purgeAllowed: false,
      legalHoldActive: false,
      reasonCode: 'ACTIVE_WINDOW_ELAPSED_ARCHIVE_COLD',
      explanation: `Record "${recordId}" passed its ${rule.activeRetentionDays}-day active window and must remain in cold archive until ${retainUntilIso}.`,
      evaluatedAtIso: now.iso,
      anchorIso: anchor.iso,
      ageDays,
      activeRetentionDays: rule.activeRetentionDays,
      totalRetentionDays: rule.totalRetentionDays,
      legalFloorDays: rule.legalFloorDays,
      activeUntilIso,
      retainUntilIso,
      daysUntilPurgeEligibility,
      consentTriggeredPurge: false,
      clockSkewFuture,
    });
  }

  return Object.freeze({
    recordId,
    organizationId: recordOrgId,
    category: record.category,
    disposition: 'RETAIN_ACTIVE',
    purgeAllowed: false,
    legalHoldActive: false,
    reasonCode: 'WITHIN_ACTIVE_RETENTION_WINDOW',
    explanation: `Record "${recordId}" is within its ${rule.activeRetentionDays}-day active retention window (active until ${activeUntilIso}).`,
    evaluatedAtIso: now.iso,
    anchorIso: anchor.iso,
    ageDays,
    activeRetentionDays: rule.activeRetentionDays,
    totalRetentionDays: rule.totalRetentionDays,
    legalFloorDays: rule.legalFloorDays,
    activeUntilIso,
    retainUntilIso,
    daysUntilPurgeEligibility,
    consentTriggeredPurge: false,
    clockSkewFuture,
  });
}
