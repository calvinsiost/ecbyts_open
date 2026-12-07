// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-063).

/**
 * Pure, deterministic, zero-leakage engine for Data Subject Rights under
 * Brazilian LGPD (Lei 13.709/2018 Art. 18) and EU GDPR (Arts. 17 & 20):
 *
 * 1. Machine-readable Full Portability Export (`buildLgpdPortabilityExport`)
 *    with strict subject + organization isolation, automatic redaction of
 *    internal technical secrets, and deterministic WebCrypto SHA-256 digest.
 * 2. Cascade Erasure with Statutory Legal Carve-Outs (`executeLgpdCascadeErasure`)
 *    covering 5-year Brazilian fiscal retention (NFS-e), irreversible SHA-256
 *    pseudonymization of sealed ISO 14021 / GAC custody attestations and
 *    Marco Civil access logs, automatic zero-residue post-verification, and
 *    PII-free cryptographic erasure receipts.
 *
 * Runtime-agnostic: uses exclusively standard Web Crypto (`globalThis.crypto.subtle`)
 * and `TextEncoder` (compatible with both Vite browser builds and Node.js 22+).
 */

import {
  CryptoCanonicalError,
  canonicalizeJsonDeterministic,
  constantTimeEqualStrings,
  isSha256Hex64,
  sha256HexFromText,
} from './cryptoCanonicalCore.ts';

export const LGPD_PORTABILITY_SCHEMA_VERSION = 'ecbt.lgpd.portability/1.0.0' as const;
export const LGPD_PORTABILITY_LEGAL_FRAMEWORK = 'LGPD_ART18_GDPR_ART20' as const;
export const LGPD_ERASURE_RECEIPT_SCHEMA_VERSION = 'ecbt.lgpd.erasure-receipt/1.0.0' as const;
export const LGPD_ERASURE_LEGAL_FRAMEWORK = 'LGPD_ART18_VI_GDPR_ART17' as const;

export const STATUTORY_FISCAL_RETENTION_DAYS = 1825 as const;
export const STATUTORY_FISCAL_RETENTION_REASON = 'STATUTORY_FISCAL_RETENTION_5Y' as const;
export const MARCO_CIVIL_LOG_RETENTION_REASON = 'MARCO_CIVIL_ACCESS_LOG_PSEUDONYMIZED' as const;
export const CUSTODY_ATTESTATION_RETENTION_REASON =
  'SEALED_CUSTODY_INTEGRITY_PSEUDONYMIZED' as const;
export const VAULT_LEGAL_CUSTODY_RETENTION_REASON = 'VAULT_DOCUMENT_UNDER_LEGAL_CUSTODY' as const;
export const PROJECT_CUSTODY_RETENTION_REASON = 'PROJECT_CUSTODY_PSEUDONYMIZED' as const;
export const CONSENT_PROOF_RETENTION_REASON = 'CONSENT_PROOF_RETENTION_LGPD_ART8' as const;

export const PSEUDONYM_PREFIX = 'anon:' as const;
export const PSEUDONYM_HEX_PREFIX_LENGTH = 24 as const;

export const REDACTED_TECHNICAL_FIELDS = [
  'passwordHash',
  'sessionSecret',
  'internalRiskFlag',
] as const;

export type RedactedTechnicalField = (typeof REDACTED_TECHNICAL_FIELDS)[number];

export const PERSONAL_DATA_TABLE_NAMES = [
  'profiles',
  'orgMemberships',
  'projectsAuthored',
  'vaultDocuments',
  'consentReceipts',
  'telemetryEvents',
  'supportTickets',
  'fiscalInvoicesNfse',
  'sealedCustodyAttestations',
  'accessAuditLogs',
] as const;

export type PersonalDataTableName = (typeof PERSONAL_DATA_TABLE_NAMES)[number];

export type MetadataMap = Readonly<Record<string, unknown>>;

export interface UserProfileRecord {
  readonly id: string;
  readonly userId: string;
  readonly organizationId: string;
  readonly email: string;
  readonly fullName: string;
  readonly phone?: string;
  readonly taxIdMasked?: string;
  readonly locale: string;
  readonly createdAtIso: string;
  readonly updatedAtIso?: string;
  readonly passwordHash?: string;
  readonly sessionSecret?: string;
  readonly internalRiskFlag?: string | boolean;
  readonly metadata?: MetadataMap;
}

export interface OrgMembershipRecord {
  readonly id: string;
  readonly userId: string;
  readonly organizationId: string;
  readonly role: string;
  readonly memberEmail?: string;
  readonly memberName?: string;
  readonly joinedAtIso: string;
  readonly invitedByUserId?: string;
  readonly sessionSecret?: string;
  readonly internalRiskFlag?: string | boolean;
}

export interface ProjectAuthoredRecord {
  readonly id: string;
  readonly userId: string;
  readonly organizationId: string;
  readonly projectCode: string;
  readonly title: string;
  readonly authorEmail?: string;
  readonly authorName?: string;
  readonly createdAtIso: string;
  readonly underLegalCustody?: boolean;
  readonly pseudonymized?: boolean;
  readonly pseudonymizedAtIso?: string;
}

export interface VaultDocumentRecord {
  readonly id: string;
  readonly userId: string;
  readonly organizationId: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly sha256Digest: string;
  readonly uploadedAtIso: string;
  readonly underLegalCustody: boolean;
  readonly custodySealId?: string;
  readonly uploaderEmail?: string;
  readonly uploaderName?: string;
  readonly pseudonymized?: boolean;
  readonly pseudonymizedAtIso?: string;
  readonly metadata?: MetadataMap;
}

export interface ConsentReceiptRecord {
  readonly id: string;
  readonly userId: string;
  readonly organizationId: string;
  readonly purpose: string;
  readonly policyVersion: string;
  readonly grantedAtIso: string;
  readonly consentHashSha256: string;
  readonly retainAsLegalProof?: boolean;
  readonly subjectEmail?: string;
  readonly subjectName?: string;
  readonly pseudonymized?: boolean;
  readonly pseudonymizedAtIso?: string;
}

export interface TelemetryEventRecord {
  readonly id: string;
  readonly userId: string;
  readonly organizationId: string;
  readonly eventType: string;
  readonly occurredAtIso: string;
  readonly sessionSecret?: string;
  readonly internalRiskFlag?: string | boolean;
  readonly metadata?: MetadataMap;
}

export interface SupportTicketRecord {
  readonly id: string;
  readonly userId: string;
  readonly organizationId: string;
  readonly subject: string;
  readonly body: string;
  readonly requesterEmail?: string;
  readonly requesterName?: string;
  readonly status: 'open' | 'pending' | 'resolved' | 'closed';
  readonly createdAtIso: string;
  readonly internalRiskFlag?: string | boolean;
  readonly metadata?: MetadataMap;
}

export interface FiscalInvoiceNfseRecord {
  readonly id: string;
  readonly userId: string;
  readonly organizationId: string;
  readonly invoiceNumber: string;
  readonly nfseVerificationCode: string;
  readonly issuedAtIso: string;
  readonly amountCents: number;
  readonly currency: string;
  readonly issuerCnpj: string;
  readonly serviceCode: string;
  readonly fiscalXmlSha256: string;
  readonly recipientTaxIdHash?: string;
  readonly recipientEmail?: string;
  readonly recipientName?: string;
  readonly contactPhone?: string;
  readonly billingNotes?: string;
  readonly pseudonymized?: boolean;
  readonly pseudonymizedAtIso?: string;
  readonly retentionReason?: string;
}

export interface SealedCustodyAttestationRecord {
  readonly id: string;
  readonly userId: string;
  readonly organizationId: string;
  readonly attestationId: string;
  readonly declarationType: 'ISO_14021_SELF_DECLARATION' | 'GAC_TECHNICAL_ATTESTATION';
  readonly sealHashSha256: string;
  readonly previousChainHashSha256: string;
  readonly artifactSha256: string;
  readonly sealedAtIso: string;
  readonly email: string;
  readonly fullName: string;
  readonly gacSiteCode?: string;
  readonly pseudonymized?: boolean;
  readonly pseudonymizedAtIso?: string;
}

export interface AccessAuditLogRecord {
  readonly id: string;
  readonly userId: string;
  readonly organizationId: string;
  readonly action: string;
  readonly resourceId: string;
  readonly occurredAtIso: string;
  readonly sourceIp: string;
  readonly logEntrySha256: string;
  readonly email?: string;
  readonly fullName?: string;
  readonly retentionLaw?: string;
  readonly sessionSecret?: string;
  readonly internalRiskFlag?: string | boolean;
  readonly pseudonymized?: boolean;
  readonly pseudonymizedAtIso?: string;
  readonly metadata?: MetadataMap;
}

export interface PersonalDataRepositorySnapshot {
  readonly profiles: readonly UserProfileRecord[];
  readonly orgMemberships: readonly OrgMembershipRecord[];
  readonly projectsAuthored: readonly ProjectAuthoredRecord[];
  readonly vaultDocuments: readonly VaultDocumentRecord[];
  readonly consentReceipts: readonly ConsentReceiptRecord[];
  readonly telemetryEvents: readonly TelemetryEventRecord[];
  readonly supportTickets: readonly SupportTicketRecord[];
  readonly fiscalInvoicesNfse: readonly FiscalInvoiceNfseRecord[];
  readonly sealedCustodyAttestations: readonly SealedCustodyAttestationRecord[];
  readonly accessAuditLogs: readonly AccessAuditLogRecord[];
}

export type RedactedUserProfileRecord = Omit<UserProfileRecord, RedactedTechnicalField>;
export type RedactedOrgMembershipRecord = Omit<OrgMembershipRecord, RedactedTechnicalField>;
export type RedactedTelemetryEventRecord = Omit<TelemetryEventRecord, RedactedTechnicalField>;
export type RedactedSupportTicketRecord = Omit<SupportTicketRecord, RedactedTechnicalField>;
export type RedactedAccessAuditLogRecord = Omit<AccessAuditLogRecord, RedactedTechnicalField>;

export interface RedactedPortabilityDatasets {
  readonly profiles: readonly RedactedUserProfileRecord[];
  readonly orgMemberships: readonly RedactedOrgMembershipRecord[];
  readonly projectsAuthored: readonly ProjectAuthoredRecord[];
  readonly vaultDocuments: readonly VaultDocumentRecord[];
  readonly consentReceipts: readonly ConsentReceiptRecord[];
  readonly telemetryEvents: readonly RedactedTelemetryEventRecord[];
  readonly supportTickets: readonly RedactedSupportTicketRecord[];
  readonly fiscalInvoicesNfse: readonly FiscalInvoiceNfseRecord[];
  readonly sealedCustodyAttestations: readonly SealedCustodyAttestationRecord[];
  readonly accessAuditLogs: readonly RedactedAccessAuditLogRecord[];
}

export type TableRecordCounts = {
  readonly [K in PersonalDataTableName]: number;
};

export interface LgpdPortabilityRequest {
  readonly subjectUserId: string;
  readonly organizationId: string;
  readonly requestedAtIso: string;
  readonly requestId?: string;
}

export type LgpdPortabilityErrorCode =
  | 'INVALID_SUBJECT_ID'
  | 'INVALID_ORGANIZATION_ID'
  | 'INVALID_TIMESTAMP';

export interface RedactionSummary {
  readonly policyFields: readonly RedactedTechnicalField[];
  readonly strippedOccurrences: number;
}

export interface LgpdPortabilityBundlePayload {
  readonly schemaVersion: typeof LGPD_PORTABILITY_SCHEMA_VERSION;
  readonly legalFramework: typeof LGPD_PORTABILITY_LEGAL_FRAMEWORK;
  readonly requestId: string;
  readonly organizationId: string;
  readonly subjectUserId: string;
  readonly exportedAtIso: string;
  readonly recordCountsByTable: TableRecordCounts;
  readonly totalRecords: number;
  readonly redactionSummary: RedactionSummary;
  readonly datasets: RedactedPortabilityDatasets;
}

export interface LgpdPortabilityBundle extends LgpdPortabilityBundlePayload {
  readonly bundleSha256: string;
}

export type LgpdPortabilityExportResult =
  | {
      readonly ok: true;
      readonly bundle: LgpdPortabilityBundle;
      readonly serializedJson: string;
    }
  | {
      readonly ok: false;
      readonly errorCode: LgpdPortabilityErrorCode;
      readonly errorMessage: string;
      readonly bundle: null;
      readonly serializedJson: null;
    };

export type LegalCarveOutReason =
  | typeof STATUTORY_FISCAL_RETENTION_REASON
  | typeof MARCO_CIVIL_LOG_RETENTION_REASON
  | typeof CUSTODY_ATTESTATION_RETENTION_REASON
  | typeof VAULT_LEGAL_CUSTODY_RETENTION_REASON
  | typeof PROJECT_CUSTODY_RETENTION_REASON
  | typeof CONSENT_PROOF_RETENTION_REASON;

export type LegalCarveOutAction =
  | 'RETAINED_WITH_NON_FISCAL_PSEUDONYMIZATION'
  | 'PSEUDONYMIZED_AND_RETAINED';

export interface LegalCarveOutEntry {
  readonly table: PersonalDataTableName;
  readonly recordId: string;
  readonly reason: LegalCarveOutReason;
  readonly legalBasis: string;
  readonly action: LegalCarveOutAction;
  readonly retainedUntilIso?: string;
}

export interface ZeroResidueVerificationCriteria {
  readonly subjectUserId: string;
  readonly organizationId: string;
  readonly evaluatedAtIso: string;
  readonly forbiddenCleartextTokens: readonly string[];
  readonly fiscalRetentionDays?: number;
}

export type ResidueFindingKind = 'ERASABLE_RECORD_SURVIVED' | 'CLEARTEXT_PII_SURVIVED';

export interface ResidueFinding {
  readonly table: PersonalDataTableName;
  readonly recordId: string;
  readonly kind: ResidueFindingKind;
  readonly fieldPath: string;
  readonly detail: string;
}

export interface ZeroResidueVerificationReport {
  readonly verified: boolean;
  readonly checkedAtIso: string;
  readonly scannedRecordCount: number;
  readonly survivingErasableCount: number;
  readonly survivingCleartextCount: number;
  readonly findings: readonly ResidueFinding[];
}

export interface SubjectPseudonymIdentity {
  readonly subjectPseudonymHash: string;
  readonly pseudonymTag: string;
}

export interface LgpdCascadeErasureRequest {
  readonly subjectUserId: string;
  readonly organizationId: string;
  readonly requestedAtIso: string;
  readonly confirmationToken: string;
  readonly identityVerified: boolean;
  readonly legalHoldActive: boolean;
  readonly legalHoldReason?: string;
  readonly subjectEmail?: string;
  readonly subjectFullName?: string;
  readonly expectedSubjectEmail?: string;
  readonly pseudonymSalt?: string;
  readonly fiscalRetentionDays?: number;
}

export type LgpdErasureErrorCode =
  | 'INVALID_SUBJECT_ID'
  | 'INVALID_ORGANIZATION_ID'
  | 'INVALID_TIMESTAMP'
  | 'LEGAL_HOLD_BLOCKS_ERASURE'
  | 'IDENTITY_NOT_VERIFIED'
  | 'MISSING_CONFIRMATION_TOKEN'
  | 'SUBJECT_IDENTITY_MISMATCH'
  | 'INVALID_RETENTION_POLICY';

export interface CryptographicErasureReceiptPayload {
  readonly schemaVersion: typeof LGPD_ERASURE_RECEIPT_SCHEMA_VERSION;
  readonly legalFramework: typeof LGPD_ERASURE_LEGAL_FRAMEWORK;
  readonly receiptId: string;
  readonly organizationId: string;
  readonly subjectPseudonymHash: string;
  readonly pseudonymTag: string;
  readonly erasedAtIso: string;
  readonly deletedCountsByTable: TableRecordCounts;
  readonly totalDeletedRecords: number;
  readonly pseudonymizedCountsByTable: TableRecordCounts;
  readonly totalPseudonymizedRecords: number;
  readonly retainedUnderLegalCarveOut: readonly LegalCarveOutEntry[];
  readonly zeroResidueVerified: boolean;
  readonly residueFindingsCount: number;
}

export interface CryptographicErasureReceipt extends CryptographicErasureReceiptPayload {
  readonly receiptSha256: string;
}

export type LgpdCascadeErasureResult =
  | {
      readonly ok: true;
      readonly status: 'ERASED';
      readonly updatedSnapshot: PersonalDataRepositorySnapshot;
      readonly receipt: CryptographicErasureReceipt;
      readonly residueVerification: ZeroResidueVerificationReport;
    }
  | {
      readonly ok: false;
      readonly status: 'BLOCKED';
      readonly errorCode: LgpdErasureErrorCode;
      readonly errorMessage: string;
      readonly updatedSnapshot: PersonalDataRepositorySnapshot;
      readonly receipt: null;
      readonly residueVerification: null;
    };

export interface CryptographicIntegrityResult {
  readonly valid: boolean;
  readonly expectedSha256: string;
  readonly actualSha256: string;
  readonly reason?: string;
}

const MS_PER_DAY = 86_400_000;
const DEFAULT_PSEUDONYM_PEPPER = 'ecbt-lgpd-default-pepper-v1';
const ISO_TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;
const REDACTED_KEY_SET: ReadonlySet<string> = new Set<string>(REDACTED_TECHNICAL_FIELDS);

function compareCodeUnits(left: string, right: string): number {
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}

function isValidIsoTimestamp(value: string): boolean {
  if (!ISO_TIMESTAMP_PATTERN.test(value)) {
    return false;
  }
  return !Number.isNaN(Date.parse(value));
}

export function canonicalizeLgpdJson(value: unknown): string {
  try {
    return canonicalizeJsonDeterministic(value, {
      nonFinite: 'throw',
      bigInt: 'throw',
      unsupported: 'throw',
      detectCycles: true,
    });
  } catch (err: unknown) {
    if (err instanceof CryptoCanonicalError) {
      if (err.code === 'NON_FINITE_NUMBER' || err.code === 'CIRCULAR_REFERENCE') {
        throw new RangeError(err.message);
      }
      if (err.code === 'UNSUPPORTED_VALUE') {
        throw new TypeError(err.message);
      }
    }
    throw err;
  }
}

export async function computeWebCryptoSha256Hex(input: string): Promise<string> {
  return sha256HexFromText(input);
}

export async function deriveSubjectPseudonym(
  organizationId: string,
  subjectUserId: string,
  salt?: string,
): Promise<SubjectPseudonymIdentity> {
  const effectiveSalt = salt !== undefined && salt.trim().length > 0 ? salt.trim() : DEFAULT_PSEUDONYM_PEPPER;
  const material = `ecbt:lgpd:subject-pseudonym:v1|${organizationId}|${subjectUserId}|${effectiveSalt}`;
  const subjectPseudonymHash = await computeWebCryptoSha256Hex(material);
  const pseudonymTag = `${PSEUDONYM_PREFIX}${subjectPseudonymHash.slice(0, PSEUDONYM_HEX_PREFIX_LENGTH)}`;
  return { subjectPseudonymHash, pseudonymTag };
}

export function isWithinStatutoryFiscalRetention(
  issuedAtIso: string,
  referenceAtIso: string,
  retentionDays: number = STATUTORY_FISCAL_RETENTION_DAYS,
): boolean {
  const issuedMs = Date.parse(issuedAtIso);
  const refMs = Date.parse(referenceAtIso);
  if (Number.isNaN(issuedMs) || Number.isNaN(refMs)) {
    // Fail-safe: never drop a fiscal record when timestamps are unparseable.
    return true;
  }
  const ageDays = (refMs - issuedMs) / MS_PER_DAY;
  return ageDays <= retentionDays;
}

function deepCloneUnknown(value: unknown): unknown {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => deepCloneUnknown(item));
  }
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value as Record<string, unknown>)) {
    const prop = (value as Record<string, unknown>)[key];
    if (prop !== undefined) {
      out[key] = deepCloneUnknown(prop);
    }
  }
  return out;
}

function cloneMetadata(metadata: MetadataMap): MetadataMap {
  return deepCloneUnknown(metadata) as MetadataMap;
}

function cloneSnapshot(repo: PersonalDataRepositorySnapshot): PersonalDataRepositorySnapshot {
  return {
    profiles: repo.profiles.map((r) => ({
      ...r,
      ...(r.metadata !== undefined ? { metadata: cloneMetadata(r.metadata) } : {}),
    })),
    orgMemberships: repo.orgMemberships.map((r) => ({ ...r })),
    projectsAuthored: repo.projectsAuthored.map((r) => ({ ...r })),
    vaultDocuments: repo.vaultDocuments.map((r) => ({
      ...r,
      ...(r.metadata !== undefined ? { metadata: cloneMetadata(r.metadata) } : {}),
    })),
    consentReceipts: repo.consentReceipts.map((r) => ({ ...r })),
    telemetryEvents: repo.telemetryEvents.map((r) => ({
      ...r,
      ...(r.metadata !== undefined ? { metadata: cloneMetadata(r.metadata) } : {}),
    })),
    supportTickets: repo.supportTickets.map((r) => ({
      ...r,
      ...(r.metadata !== undefined ? { metadata: cloneMetadata(r.metadata) } : {}),
    })),
    fiscalInvoicesNfse: repo.fiscalInvoicesNfse.map((r) => ({ ...r })),
    sealedCustodyAttestations: repo.sealedCustodyAttestations.map((r) => ({ ...r })),
    accessAuditLogs: repo.accessAuditLogs.map((r) => ({
      ...r,
      ...(r.metadata !== undefined ? { metadata: cloneMetadata(r.metadata) } : {}),
    })),
  };
}

interface SanitizedMetadataOutcome {
  readonly sanitized: MetadataMap;
  readonly strippedCount: number;
}

function sanitizeUnknownNodeForExport(value: unknown): { readonly value: unknown; readonly stripped: number } {
  if (value === null || typeof value !== 'object') {
    return { value, stripped: 0 };
  }
  if (Array.isArray(value)) {
    let stripped = 0;
    const out: unknown[] = [];
    for (const item of value) {
      const res = sanitizeUnknownNodeForExport(item);
      stripped += res.stripped;
      out.push(res.value);
    }
    return { value: out, stripped };
  }
  let stripped = 0;
  const out: Record<string, unknown> = {};
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record).sort(compareCodeUnits)) {
    const prop = record[key];
    if (prop === undefined) {
      continue;
    }
    if (REDACTED_KEY_SET.has(key)) {
      stripped += 1;
      continue;
    }
    const res = sanitizeUnknownNodeForExport(prop);
    stripped += res.stripped;
    out[key] = res.value;
  }
  return { value: out, stripped };
}

function sanitizeMetadataForExport(metadata: MetadataMap): SanitizedMetadataOutcome {
  const res = sanitizeUnknownNodeForExport(metadata);
  return {
    sanitized: res.value as MetadataMap,
    strippedCount: res.stripped,
  };
}

function sortByRecordId<T extends { readonly id: string }>(records: readonly T[]): T[] {
  return [...records].sort((a, b) => compareCodeUnits(a.id, b.id));
}

function countTableRecords(counts: TableRecordCounts): number {
  let total = 0;
  for (const table of PERSONAL_DATA_TABLE_NAMES) {
    total += counts[table];
  }
  return total;
}

function createZeroCounts(): Record<PersonalDataTableName, number> {
  return {
    profiles: 0,
    orgMemberships: 0,
    projectsAuthored: 0,
    vaultDocuments: 0,
    consentReceipts: 0,
    telemetryEvents: 0,
    supportTickets: 0,
    fiscalInvoicesNfse: 0,
    sealedCustodyAttestations: 0,
    accessAuditLogs: 0,
  };
}

export async function buildLgpdPortabilityExport(
  repo: PersonalDataRepositorySnapshot,
  request: LgpdPortabilityRequest,
): Promise<LgpdPortabilityExportResult> {
  const subjectUserId = request.subjectUserId.trim();
  const organizationId = request.organizationId.trim();
  const exportedAtIso = request.requestedAtIso.trim();

  if (subjectUserId.length === 0) {
    return {
      ok: false,
      errorCode: 'INVALID_SUBJECT_ID',
      errorMessage: 'subjectUserId must be a non-empty identifier.',
      bundle: null,
      serializedJson: null,
    };
  }
  if (organizationId.length === 0) {
    return {
      ok: false,
      errorCode: 'INVALID_ORGANIZATION_ID',
      errorMessage: 'organizationId must be a non-empty tenant identifier.',
      bundle: null,
      serializedJson: null,
    };
  }
  if (!isValidIsoTimestamp(exportedAtIso)) {
    return {
      ok: false,
      errorCode: 'INVALID_TIMESTAMP',
      errorMessage: 'requestedAtIso must be a valid ISO-8601 timestamp.',
      bundle: null,
      serializedJson: null,
    };
  }

  let strippedOccurrences = 0;

  const belongsToSubject = <T extends { readonly userId: string; readonly organizationId: string }>(
    record: T,
  ): boolean => record.userId === subjectUserId && record.organizationId === organizationId;

  const profiles: RedactedUserProfileRecord[] = sortByRecordId(
    repo.profiles.filter(belongsToSubject),
  ).map((record) => {
    if (record.passwordHash !== undefined) strippedOccurrences += 1;
    if (record.sessionSecret !== undefined) strippedOccurrences += 1;
    if (record.internalRiskFlag !== undefined) strippedOccurrences += 1;
    let sanitizedMeta: MetadataMap | undefined;
    if (record.metadata !== undefined) {
      const metaRes = sanitizeMetadataForExport(record.metadata);
      strippedOccurrences += metaRes.strippedCount;
      sanitizedMeta = metaRes.sanitized;
    }
    return {
      id: record.id,
      userId: record.userId,
      organizationId: record.organizationId,
      email: record.email,
      fullName: record.fullName,
      locale: record.locale,
      createdAtIso: record.createdAtIso,
      ...(record.phone !== undefined ? { phone: record.phone } : {}),
      ...(record.taxIdMasked !== undefined ? { taxIdMasked: record.taxIdMasked } : {}),
      ...(record.updatedAtIso !== undefined ? { updatedAtIso: record.updatedAtIso } : {}),
      ...(sanitizedMeta !== undefined ? { metadata: sanitizedMeta } : {}),
    };
  });

  const orgMemberships: RedactedOrgMembershipRecord[] = sortByRecordId(
    repo.orgMemberships.filter(belongsToSubject),
  ).map((record) => {
    if (record.sessionSecret !== undefined) strippedOccurrences += 1;
    if (record.internalRiskFlag !== undefined) strippedOccurrences += 1;
    return {
      id: record.id,
      userId: record.userId,
      organizationId: record.organizationId,
      role: record.role,
      joinedAtIso: record.joinedAtIso,
      ...(record.memberEmail !== undefined ? { memberEmail: record.memberEmail } : {}),
      ...(record.memberName !== undefined ? { memberName: record.memberName } : {}),
      ...(record.invitedByUserId !== undefined ? { invitedByUserId: record.invitedByUserId } : {}),
    };
  });

  const projectsAuthored: ProjectAuthoredRecord[] = sortByRecordId(
    repo.projectsAuthored.filter(belongsToSubject),
  ).map((record) => ({ ...record }));

  const vaultDocuments: VaultDocumentRecord[] = sortByRecordId(
    repo.vaultDocuments.filter(belongsToSubject),
  ).map((record) => {
    let sanitizedMeta: MetadataMap | undefined;
    if (record.metadata !== undefined) {
      const metaRes = sanitizeMetadataForExport(record.metadata);
      strippedOccurrences += metaRes.strippedCount;
      sanitizedMeta = metaRes.sanitized;
    }
    return {
      id: record.id,
      userId: record.userId,
      organizationId: record.organizationId,
      fileName: record.fileName,
      mimeType: record.mimeType,
      sha256Digest: record.sha256Digest,
      uploadedAtIso: record.uploadedAtIso,
      underLegalCustody: record.underLegalCustody,
      ...(record.custodySealId !== undefined ? { custodySealId: record.custodySealId } : {}),
      ...(record.uploaderEmail !== undefined ? { uploaderEmail: record.uploaderEmail } : {}),
      ...(record.uploaderName !== undefined ? { uploaderName: record.uploaderName } : {}),
      ...(record.pseudonymized !== undefined ? { pseudonymized: record.pseudonymized } : {}),
      ...(record.pseudonymizedAtIso !== undefined
        ? { pseudonymizedAtIso: record.pseudonymizedAtIso }
        : {}),
      ...(sanitizedMeta !== undefined ? { metadata: sanitizedMeta } : {}),
    };
  });

  const consentReceipts: ConsentReceiptRecord[] = sortByRecordId(
    repo.consentReceipts.filter(belongsToSubject),
  ).map((record) => ({ ...record }));

  const telemetryEvents: RedactedTelemetryEventRecord[] = sortByRecordId(
    repo.telemetryEvents.filter(belongsToSubject),
  ).map((record) => {
    if (record.sessionSecret !== undefined) strippedOccurrences += 1;
    if (record.internalRiskFlag !== undefined) strippedOccurrences += 1;
    let sanitizedMeta: MetadataMap | undefined;
    if (record.metadata !== undefined) {
      const metaRes = sanitizeMetadataForExport(record.metadata);
      strippedOccurrences += metaRes.strippedCount;
      sanitizedMeta = metaRes.sanitized;
    }
    return {
      id: record.id,
      userId: record.userId,
      organizationId: record.organizationId,
      eventType: record.eventType,
      occurredAtIso: record.occurredAtIso,
      ...(sanitizedMeta !== undefined ? { metadata: sanitizedMeta } : {}),
    };
  });

  const supportTickets: RedactedSupportTicketRecord[] = sortByRecordId(
    repo.supportTickets.filter(belongsToSubject),
  ).map((record) => {
    if (record.internalRiskFlag !== undefined) strippedOccurrences += 1;
    let sanitizedMeta: MetadataMap | undefined;
    if (record.metadata !== undefined) {
      const metaRes = sanitizeMetadataForExport(record.metadata);
      strippedOccurrences += metaRes.strippedCount;
      sanitizedMeta = metaRes.sanitized;
    }
    return {
      id: record.id,
      userId: record.userId,
      organizationId: record.organizationId,
      subject: record.subject,
      body: record.body,
      status: record.status,
      createdAtIso: record.createdAtIso,
      ...(record.requesterEmail !== undefined ? { requesterEmail: record.requesterEmail } : {}),
      ...(record.requesterName !== undefined ? { requesterName: record.requesterName } : {}),
      ...(sanitizedMeta !== undefined ? { metadata: sanitizedMeta } : {}),
    };
  });

  const fiscalInvoicesNfse: FiscalInvoiceNfseRecord[] = sortByRecordId(
    repo.fiscalInvoicesNfse.filter(belongsToSubject),
  ).map((record) => ({ ...record }));

  const sealedCustodyAttestations: SealedCustodyAttestationRecord[] = sortByRecordId(
    repo.sealedCustodyAttestations.filter(belongsToSubject),
  ).map((record) => ({ ...record }));

  const accessAuditLogs: RedactedAccessAuditLogRecord[] = sortByRecordId(
    repo.accessAuditLogs.filter(belongsToSubject),
  ).map((record) => {
    if (record.sessionSecret !== undefined) strippedOccurrences += 1;
    if (record.internalRiskFlag !== undefined) strippedOccurrences += 1;
    let sanitizedMeta: MetadataMap | undefined;
    if (record.metadata !== undefined) {
      const metaRes = sanitizeMetadataForExport(record.metadata);
      strippedOccurrences += metaRes.strippedCount;
      sanitizedMeta = metaRes.sanitized;
    }
    return {
      id: record.id,
      userId: record.userId,
      organizationId: record.organizationId,
      action: record.action,
      resourceId: record.resourceId,
      occurredAtIso: record.occurredAtIso,
      sourceIp: record.sourceIp,
      logEntrySha256: record.logEntrySha256,
      ...(record.email !== undefined ? { email: record.email } : {}),
      ...(record.fullName !== undefined ? { fullName: record.fullName } : {}),
      ...(record.retentionLaw !== undefined ? { retentionLaw: record.retentionLaw } : {}),
      ...(record.pseudonymized !== undefined ? { pseudonymized: record.pseudonymized } : {}),
      ...(record.pseudonymizedAtIso !== undefined
        ? { pseudonymizedAtIso: record.pseudonymizedAtIso }
        : {}),
      ...(sanitizedMeta !== undefined ? { metadata: sanitizedMeta } : {}),
    };
  });

  const datasets: RedactedPortabilityDatasets = {
    profiles,
    orgMemberships,
    projectsAuthored,
    vaultDocuments,
    consentReceipts,
    telemetryEvents,
    supportTickets,
    fiscalInvoicesNfse,
    sealedCustodyAttestations,
    accessAuditLogs,
  };

  // Defense-in-depth invariant check: prove zero cross-subject or cross-tenant leakage.
  for (const table of PERSONAL_DATA_TABLE_NAMES) {
    for (const row of datasets[table]) {
      if (row.userId !== subjectUserId || row.organizationId !== organizationId) {
        throw new Error(
          `Isolation invariant breach detected in table ${table} for record ${row.id}.`,
        );
      }
    }
  }

  const recordCountsByTable: TableRecordCounts = {
    profiles: profiles.length,
    orgMemberships: orgMemberships.length,
    projectsAuthored: projectsAuthored.length,
    vaultDocuments: vaultDocuments.length,
    consentReceipts: consentReceipts.length,
    telemetryEvents: telemetryEvents.length,
    supportTickets: supportTickets.length,
    fiscalInvoicesNfse: fiscalInvoicesNfse.length,
    sealedCustodyAttestations: sealedCustodyAttestations.length,
    accessAuditLogs: accessAuditLogs.length,
  };

  const requestId =
    request.requestId !== undefined && request.requestId.trim().length > 0
      ? request.requestId.trim()
      : `portability:${organizationId}:${subjectUserId}:${exportedAtIso}`;

  const payload: LgpdPortabilityBundlePayload = {
    schemaVersion: LGPD_PORTABILITY_SCHEMA_VERSION,
    legalFramework: LGPD_PORTABILITY_LEGAL_FRAMEWORK,
    requestId,
    organizationId,
    subjectUserId,
    exportedAtIso,
    recordCountsByTable,
    totalRecords: countTableRecords(recordCountsByTable),
    redactionSummary: {
      policyFields: REDACTED_TECHNICAL_FIELDS,
      strippedOccurrences,
    },
    datasets,
  };

  const canonicalPayload = canonicalizeLgpdJson(payload);
  const bundleSha256 = await computeWebCryptoSha256Hex(canonicalPayload);
  const bundle: LgpdPortabilityBundle = {
    ...payload,
    bundleSha256,
  };

  return {
    ok: true,
    bundle,
    serializedJson: canonicalizeLgpdJson(bundle),
  };
}

export async function verifyPortabilityBundleIntegrity(
  bundle: LgpdPortabilityBundle,
): Promise<CryptographicIntegrityResult> {
  if (!isSha256Hex64(bundle.bundleSha256)) {
    return {
      valid: false,
      expectedSha256: '',
      actualSha256: bundle.bundleSha256,
      reason: 'bundleSha256 is not a valid 64-character lowercase SHA-256 hex digest.',
    };
  }
  const { bundleSha256: actualSha256, ...payload } = bundle;
  const expectedSha256 = await computeWebCryptoSha256Hex(canonicalizeLgpdJson(payload));
  const valid = constantTimeEqualStrings(expectedSha256, actualSha256);
  return {
    valid,
    expectedSha256,
    actualSha256,
    ...(valid ? {} : { reason: 'Recomputed SHA-256 digest does not match bundleSha256.' }),
  };
}

function collectNormalizedTokens(candidates: readonly (string | undefined)[]): string[] {
  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const raw of candidates) {
    if (raw === undefined) {
      continue;
    }
    const trimmed = raw.trim();
    if (trimmed.length < 3) {
      continue;
    }
    const lower = trimmed.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      tokens.push(lower);
    }
  }
  return tokens.sort((a, b) => b.length - a.length || compareCodeUnits(a, b));
}

function scrubCleartextString(
  text: string,
  normalizedTokens: readonly string[],
  replacement: string,
): string {
  let current = text;
  for (const token of normalizedTokens) {
    let searchFrom = 0;
    let lower = current.toLowerCase();
    let idx = lower.indexOf(token, searchFrom);
    while (idx !== -1) {
      current = current.slice(0, idx) + replacement + current.slice(idx + token.length);
      searchFrom = idx + replacement.length;
      lower = current.toLowerCase();
      idx = lower.indexOf(token, searchFrom);
    }
  }
  return current;
}

function scrubMetadataForPseudonymization(
  metadata: MetadataMap,
  normalizedTokens: readonly string[],
  replacement: string,
): MetadataMap {
  const scrubNode = (value: unknown): unknown => {
    if (typeof value === 'string') {
      return scrubCleartextString(value, normalizedTokens, replacement);
    }
    if (value === null || typeof value !== 'object') {
      return value;
    }
    if (Array.isArray(value)) {
      return value.map((item) => scrubNode(item));
    }
    const out: Record<string, unknown> = {};
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      const prop = record[key];
      if (prop === undefined) {
        continue;
      }
      if (REDACTED_KEY_SET.has(key)) {
        continue;
      }
      out[key] = scrubNode(prop);
    }
    return out;
  };
  return scrubNode(metadata) as MetadataMap;
}

function scanObjectForCleartextTokens(
  value: unknown,
  normalizedTokens: readonly string[],
  table: PersonalDataTableName,
  recordId: string,
  currentPath: string,
  findings: ResidueFinding[],
): void {
  if (typeof value === 'string') {
    const lowerVal = value.toLowerCase();
    for (const token of normalizedTokens) {
      if (lowerVal.includes(token)) {
        findings.push({
          table,
          recordId,
          kind: 'CLEARTEXT_PII_SURVIVED',
          fieldPath: currentPath,
          detail: `Cleartext personal identifier token matched at ${table}[${recordId}].${currentPath}.`,
        });
        break;
      }
    }
    return;
  }
  if (value === null || typeof value !== 'object') {
    return;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      scanObjectForCleartextTokens(
        value[i],
        normalizedTokens,
        table,
        recordId,
        `${currentPath}[${i}]`,
        findings,
      );
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record).sort(compareCodeUnits)) {
    const prop = record[key];
    if (prop === undefined) {
      continue;
    }
    const nextPath = currentPath.length > 0 ? `${currentPath}.${key}` : key;
    scanObjectForCleartextTokens(prop, normalizedTokens, table, recordId, nextPath, findings);
  }
}

export function verifyZeroErasableResidue(
  snapshot: PersonalDataRepositorySnapshot,
  criteria: ZeroResidueVerificationCriteria,
): ZeroResidueVerificationReport {
  const { subjectUserId, organizationId, evaluatedAtIso } = criteria;
  const retentionDays = criteria.fiscalRetentionDays ?? STATUTORY_FISCAL_RETENTION_DAYS;
  const normalizedTokens = collectNormalizedTokens(criteria.forbiddenCleartextTokens);
  const findings: ResidueFinding[] = [];
  let scannedRecordCount = 0;

  const inspectTable = <T extends { readonly id: string; readonly userId: string; readonly organizationId: string }>(
    table: PersonalDataTableName,
    rows: readonly T[],
    classifySubjectRow: (row: T) => 'ERASABLE' | 'MUST_BE_PSEUDONYMIZED',
  ): void => {
    for (const row of rows) {
      if (row.organizationId !== organizationId) {
        continue;
      }
      scannedRecordCount += 1;

      if (row.userId === subjectUserId) {
        const expectedDisposition = classifySubjectRow(row);
        if (expectedDisposition === 'ERASABLE') {
          findings.push({
            table,
            recordId: row.id,
            kind: 'ERASABLE_RECORD_SURVIVED',
            fieldPath: 'userId',
            detail: `Erasable record ${row.id} for subject still exists in ${table}.`,
          });
        } else {
          findings.push({
            table,
            recordId: row.id,
            kind: 'CLEARTEXT_PII_SURVIVED',
            fieldPath: 'userId',
            detail: `Retained record ${row.id} in ${table} still exposes raw subject userId instead of pseudonym.`,
          });
        }
      }

      if (normalizedTokens.length > 0) {
        scanObjectForCleartextTokens(row, normalizedTokens, table, row.id, '', findings);
      }
    }
  };

  inspectTable('profiles', snapshot.profiles, () => 'ERASABLE');
  inspectTable('orgMemberships', snapshot.orgMemberships, () => 'ERASABLE');
  inspectTable('telemetryEvents', snapshot.telemetryEvents, () => 'ERASABLE');
  inspectTable('supportTickets', snapshot.supportTickets, () => 'ERASABLE');
  inspectTable('vaultDocuments', snapshot.vaultDocuments, (row) =>
    row.underLegalCustody ? 'MUST_BE_PSEUDONYMIZED' : 'ERASABLE',
  );
  inspectTable('projectsAuthored', snapshot.projectsAuthored, (row) =>
    row.underLegalCustody === true ? 'MUST_BE_PSEUDONYMIZED' : 'ERASABLE',
  );
  inspectTable('consentReceipts', snapshot.consentReceipts, (row) =>
    row.retainAsLegalProof === true ? 'MUST_BE_PSEUDONYMIZED' : 'ERASABLE',
  );
  inspectTable('fiscalInvoicesNfse', snapshot.fiscalInvoicesNfse, (row) =>
    isWithinStatutoryFiscalRetention(row.issuedAtIso, evaluatedAtIso, retentionDays)
      ? 'MUST_BE_PSEUDONYMIZED'
      : 'ERASABLE',
  );
  inspectTable('sealedCustodyAttestations', snapshot.sealedCustodyAttestations, () => 'MUST_BE_PSEUDONYMIZED');
  inspectTable('accessAuditLogs', snapshot.accessAuditLogs, () => 'MUST_BE_PSEUDONYMIZED');

  let survivingErasableCount = 0;
  let survivingCleartextCount = 0;
  for (const finding of findings) {
    if (finding.kind === 'ERASABLE_RECORD_SURVIVED') {
      survivingErasableCount += 1;
    } else {
      survivingCleartextCount += 1;
    }
  }

  return {
    verified: findings.length === 0,
    checkedAtIso: evaluatedAtIso,
    scannedRecordCount,
    survivingErasableCount,
    survivingCleartextCount,
    findings,
  };
}

function collectSubjectCleartextTokens(
  repo: PersonalDataRepositorySnapshot,
  subjectUserId: string,
  organizationId: string,
  request: LgpdCascadeErasureRequest,
): string[] {
  const candidates: Array<string | undefined> = [
    request.subjectEmail,
    request.subjectFullName,
    request.expectedSubjectEmail,
  ];

  const isMatch = (row: { readonly userId: string; readonly organizationId: string }): boolean =>
    row.userId === subjectUserId && row.organizationId === organizationId;

  for (const row of repo.profiles) {
    if (isMatch(row)) {
      candidates.push(row.email, row.fullName);
      if (row.phone !== undefined && row.phone.trim().length >= 7) {
        candidates.push(row.phone);
      }
    }
  }
  for (const row of repo.orgMemberships) {
    if (isMatch(row)) {
      candidates.push(row.memberEmail, row.memberName);
    }
  }
  for (const row of repo.projectsAuthored) {
    if (isMatch(row)) {
      candidates.push(row.authorEmail, row.authorName);
    }
  }
  for (const row of repo.vaultDocuments) {
    if (isMatch(row)) {
      candidates.push(row.uploaderEmail, row.uploaderName);
    }
  }
  for (const row of repo.consentReceipts) {
    if (isMatch(row)) {
      candidates.push(row.subjectEmail, row.subjectName);
    }
  }
  for (const row of repo.supportTickets) {
    if (isMatch(row)) {
      candidates.push(row.requesterEmail, row.requesterName);
    }
  }
  for (const row of repo.fiscalInvoicesNfse) {
    if (isMatch(row)) {
      candidates.push(row.recipientEmail, row.recipientName);
      if (row.contactPhone !== undefined && row.contactPhone.trim().length >= 7) {
        candidates.push(row.contactPhone);
      }
    }
  }
  for (const row of repo.sealedCustodyAttestations) {
    if (isMatch(row)) {
      candidates.push(row.email, row.fullName);
    }
  }
  for (const row of repo.accessAuditLogs) {
    if (isMatch(row)) {
      candidates.push(row.email, row.fullName);
    }
  }

  return collectNormalizedTokens(candidates);
}

export async function executeLgpdCascadeErasure(
  repo: PersonalDataRepositorySnapshot,
  request: LgpdCascadeErasureRequest,
): Promise<LgpdCascadeErasureResult> {
  const subjectUserId = request.subjectUserId.trim();
  const organizationId = request.organizationId.trim();
  const erasedAtIso = request.requestedAtIso.trim();

  const block = (
    errorCode: LgpdErasureErrorCode,
    errorMessage: string,
  ): LgpdCascadeErasureResult => ({
    ok: false,
    status: 'BLOCKED',
    errorCode,
    errorMessage,
    updatedSnapshot: cloneSnapshot(repo),
    receipt: null,
    residueVerification: null,
  });

  if (subjectUserId.length === 0) {
    return block('INVALID_SUBJECT_ID', 'subjectUserId must be a non-empty identifier.');
  }
  if (organizationId.length === 0) {
    return block('INVALID_ORGANIZATION_ID', 'organizationId must be a non-empty tenant identifier.');
  }
  if (!isValidIsoTimestamp(erasedAtIso)) {
    return block('INVALID_TIMESTAMP', 'requestedAtIso must be a valid ISO-8601 timestamp.');
  }
  if (request.legalHoldActive) {
    const reasonDetail =
      request.legalHoldReason !== undefined && request.legalHoldReason.trim().length > 0
        ? ` Reason: ${request.legalHoldReason.trim()}`
        : '';
    return block(
      'LEGAL_HOLD_BLOCKS_ERASURE',
      `Erasure blocked because an active legal hold applies to the subject.${reasonDetail}`,
    );
  }
  if (!request.identityVerified) {
    return block(
      'IDENTITY_NOT_VERIFIED',
      'Subject identity verification must succeed before executing cascade erasure.',
    );
  }
  if (request.confirmationToken.trim().length === 0) {
    return block(
      'MISSING_CONFIRMATION_TOKEN',
      'Explicit non-empty confirmationToken is required for irreversible erasure.',
    );
  }
  const retentionDays = request.fiscalRetentionDays ?? STATUTORY_FISCAL_RETENTION_DAYS;
  if (!Number.isFinite(retentionDays) || retentionDays < 0) {
    return block(
      'INVALID_RETENTION_POLICY',
      'fiscalRetentionDays must be a finite non-negative number.',
    );
  }

  if (request.expectedSubjectEmail !== undefined) {
    const expectedLower = request.expectedSubjectEmail.trim().toLowerCase();
    const matchedProfile = repo.profiles.find(
      (p) => p.userId === subjectUserId && p.organizationId === organizationId,
    );
    if (matchedProfile !== undefined && matchedProfile.email.trim().toLowerCase() !== expectedLower) {
      return block(
        'SUBJECT_IDENTITY_MISMATCH',
        'Provided expectedSubjectEmail does not match the subject profile on record.',
      );
    }
  }

  const { subjectPseudonymHash, pseudonymTag } = await deriveSubjectPseudonym(
    organizationId,
    subjectUserId,
    request.pseudonymSalt,
  );

  const normalizedPiiTokens = collectSubjectCleartextTokens(
    repo,
    subjectUserId,
    organizationId,
    request,
  );

  const deletedCounts = createZeroCounts();
  const pseudonymizedCounts = createZeroCounts();
  const carveOuts: LegalCarveOutEntry[] = [];

  const isTargetSubject = (row: { readonly userId: string; readonly organizationId: string }): boolean =>
    row.userId === subjectUserId && row.organizationId === organizationId;

  // 1. profiles — 100% erasable
  const nextProfiles: UserProfileRecord[] = [];
  for (const row of repo.profiles) {
    if (isTargetSubject(row)) {
      deletedCounts.profiles += 1;
      continue;
    }
    nextProfiles.push({
      ...row,
      ...(row.metadata !== undefined ? { metadata: cloneMetadata(row.metadata) } : {}),
    });
  }

  // 2. orgMemberships — 100% erasable
  const nextOrgMemberships: OrgMembershipRecord[] = [];
  for (const row of repo.orgMemberships) {
    if (isTargetSubject(row)) {
      deletedCounts.orgMemberships += 1;
      continue;
    }
    nextOrgMemberships.push({ ...row });
  }

  // 3. telemetryEvents — 100% erasable
  const nextTelemetryEvents: TelemetryEventRecord[] = [];
  for (const row of repo.telemetryEvents) {
    if (isTargetSubject(row)) {
      deletedCounts.telemetryEvents += 1;
      continue;
    }
    nextTelemetryEvents.push({
      ...row,
      ...(row.metadata !== undefined ? { metadata: cloneMetadata(row.metadata) } : {}),
    });
  }

  // 4. supportTickets — 100% erasable
  const nextSupportTickets: SupportTicketRecord[] = [];
  for (const row of repo.supportTickets) {
    if (isTargetSubject(row)) {
      deletedCounts.supportTickets += 1;
      continue;
    }
    nextSupportTickets.push({
      ...row,
      ...(row.metadata !== undefined ? { metadata: cloneMetadata(row.metadata) } : {}),
    });
  }

  // 5. vaultDocuments — personal deleted; legal custody retained & pseudonymized
  const nextVaultDocuments: VaultDocumentRecord[] = [];
  for (const row of repo.vaultDocuments) {
    if (!isTargetSubject(row)) {
      nextVaultDocuments.push({
        ...row,
        ...(row.metadata !== undefined ? { metadata: cloneMetadata(row.metadata) } : {}),
      });
      continue;
    }
    if (!row.underLegalCustody) {
      deletedCounts.vaultDocuments += 1;
      continue;
    }
    pseudonymizedCounts.vaultDocuments += 1;
    const scrubbedMeta =
      row.metadata !== undefined
        ? scrubMetadataForPseudonymization(row.metadata, normalizedPiiTokens, pseudonymTag)
        : undefined;
    nextVaultDocuments.push({
      id: row.id,
      userId: pseudonymTag,
      organizationId: row.organizationId,
      fileName: scrubCleartextString(row.fileName, normalizedPiiTokens, pseudonymTag),
      mimeType: row.mimeType,
      sha256Digest: row.sha256Digest,
      uploadedAtIso: row.uploadedAtIso,
      underLegalCustody: true,
      ...(row.custodySealId !== undefined ? { custodySealId: row.custodySealId } : {}),
      ...(row.uploaderEmail !== undefined ? { uploaderEmail: pseudonymTag } : {}),
      ...(row.uploaderName !== undefined ? { uploaderName: pseudonymTag } : {}),
      pseudonymized: true,
      pseudonymizedAtIso: erasedAtIso,
      ...(scrubbedMeta !== undefined ? { metadata: scrubbedMeta } : {}),
    });
    carveOuts.push({
      table: 'vaultDocuments',
      recordId: row.id,
      reason: VAULT_LEGAL_CUSTODY_RETENTION_REASON,
      legalBasis: 'LGPD Art. 16 I / Custody Chain Preservation',
      action: 'PSEUDONYMIZED_AND_RETAINED',
    });
  }

  // 6. projectsAuthored — unsealed deleted; underLegalCustody retained & pseudonymized
  const nextProjectsAuthored: ProjectAuthoredRecord[] = [];
  for (const row of repo.projectsAuthored) {
    if (!isTargetSubject(row)) {
      nextProjectsAuthored.push({ ...row });
      continue;
    }
    if (row.underLegalCustody !== true) {
      deletedCounts.projectsAuthored += 1;
      continue;
    }
    pseudonymizedCounts.projectsAuthored += 1;
    nextProjectsAuthored.push({
      id: row.id,
      userId: pseudonymTag,
      organizationId: row.organizationId,
      projectCode: row.projectCode,
      title: scrubCleartextString(row.title, normalizedPiiTokens, pseudonymTag),
      createdAtIso: row.createdAtIso,
      underLegalCustody: true,
      ...(row.authorEmail !== undefined ? { authorEmail: pseudonymTag } : {}),
      ...(row.authorName !== undefined ? { authorName: pseudonymTag } : {}),
      pseudonymized: true,
      pseudonymizedAtIso: erasedAtIso,
    });
    carveOuts.push({
      table: 'projectsAuthored',
      recordId: row.id,
      reason: PROJECT_CUSTODY_RETENTION_REASON,
      legalBasis: 'LGPD Art. 16 I / Technical Project Custody Preservation',
      action: 'PSEUDONYMIZED_AND_RETAINED',
    });
  }

  // 7. consentReceipts — erasable unless marked retainAsLegalProof
  const nextConsentReceipts: ConsentReceiptRecord[] = [];
  for (const row of repo.consentReceipts) {
    if (!isTargetSubject(row)) {
      nextConsentReceipts.push({ ...row });
      continue;
    }
    if (row.retainAsLegalProof !== true) {
      deletedCounts.consentReceipts += 1;
      continue;
    }
    pseudonymizedCounts.consentReceipts += 1;
    nextConsentReceipts.push({
      id: row.id,
      userId: pseudonymTag,
      organizationId: row.organizationId,
      purpose: row.purpose,
      policyVersion: row.policyVersion,
      grantedAtIso: row.grantedAtIso,
      consentHashSha256: row.consentHashSha256,
      retainAsLegalProof: true,
      ...(row.subjectEmail !== undefined ? { subjectEmail: pseudonymTag } : {}),
      ...(row.subjectName !== undefined ? { subjectName: pseudonymTag } : {}),
      pseudonymized: true,
      pseudonymizedAtIso: erasedAtIso,
    });
    carveOuts.push({
      table: 'consentReceipts',
      recordId: row.id,
      reason: CONSENT_PROOF_RETENTION_REASON,
      legalBasis: 'LGPD Art. 8 §2º / GDPR Art. 7(1)',
      action: 'PSEUDONYMIZED_AND_RETAINED',
    });
  }

  // 8. fiscalInvoicesNfse — 5-year (1825-day) statutory carve-out; expired invoices deleted
  const nextFiscalInvoices: FiscalInvoiceNfseRecord[] = [];
  for (const row of repo.fiscalInvoicesNfse) {
    if (!isTargetSubject(row)) {
      nextFiscalInvoices.push({ ...row });
      continue;
    }
    const withinWindow = isWithinStatutoryFiscalRetention(
      row.issuedAtIso,
      erasedAtIso,
      retentionDays,
    );
    if (!withinWindow) {
      deletedCounts.fiscalInvoicesNfse += 1;
      continue;
    }
    pseudonymizedCounts.fiscalInvoicesNfse += 1;
    const issuedMs = Date.parse(row.issuedAtIso);
    const retainedUntilIso = Number.isNaN(issuedMs)
      ? undefined
      : new Date(issuedMs + retentionDays * MS_PER_DAY).toISOString();

    nextFiscalInvoices.push({
      id: row.id,
      userId: pseudonymTag,
      organizationId: row.organizationId,
      invoiceNumber: row.invoiceNumber,
      nfseVerificationCode: row.nfseVerificationCode,
      issuedAtIso: row.issuedAtIso,
      amountCents: row.amountCents,
      currency: row.currency,
      issuerCnpj: row.issuerCnpj,
      serviceCode: row.serviceCode,
      fiscalXmlSha256: row.fiscalXmlSha256,
      ...(row.recipientTaxIdHash !== undefined
        ? { recipientTaxIdHash: row.recipientTaxIdHash }
        : {}),
      ...(row.recipientEmail !== undefined ? { recipientEmail: pseudonymTag } : {}),
      ...(row.recipientName !== undefined ? { recipientName: pseudonymTag } : {}),
      ...(row.billingNotes !== undefined ? { billingNotes: '[PSEUDONYMIZED_NON_FISCAL]' } : {}),
      pseudonymized: true,
      pseudonymizedAtIso: erasedAtIso,
      retentionReason: STATUTORY_FISCAL_RETENTION_REASON,
    });

    carveOuts.push({
      table: 'fiscalInvoicesNfse',
      recordId: row.id,
      reason: STATUTORY_FISCAL_RETENTION_REASON,
      legalBasis: 'CTN Art. 173 / LGPD Art. 16 I (5-year statutory fiscal retention)',
      action: 'RETAINED_WITH_NON_FISCAL_PSEUDONYMIZATION',
      ...(retainedUntilIso !== undefined ? { retainedUntilIso } : {}),
    });
  }

  // 9. sealedCustodyAttestations — always pseudonymized, custody chain hashes preserved intact
  const nextSealedAttestations: SealedCustodyAttestationRecord[] = [];
  for (const row of repo.sealedCustodyAttestations) {
    if (!isTargetSubject(row)) {
      nextSealedAttestations.push({ ...row });
      continue;
    }
    pseudonymizedCounts.sealedCustodyAttestations += 1;
    nextSealedAttestations.push({
      id: row.id,
      userId: pseudonymTag,
      organizationId: row.organizationId,
      attestationId: row.attestationId,
      declarationType: row.declarationType,
      sealHashSha256: row.sealHashSha256,
      previousChainHashSha256: row.previousChainHashSha256,
      artifactSha256: row.artifactSha256,
      sealedAtIso: row.sealedAtIso,
      email: pseudonymTag,
      fullName: pseudonymTag,
      ...(row.gacSiteCode !== undefined ? { gacSiteCode: row.gacSiteCode } : {}),
      pseudonymized: true,
      pseudonymizedAtIso: erasedAtIso,
    });
    carveOuts.push({
      table: 'sealedCustodyAttestations',
      recordId: row.id,
      reason: CUSTODY_ATTESTATION_RETENTION_REASON,
      legalBasis: 'LGPD Art. 16 I / ISO 14021 Self-Declaration Custody Chain Integrity',
      action: 'PSEUDONYMIZED_AND_RETAINED',
    });
  }

  // 10. accessAuditLogs — always pseudonymized, minimal Marco Civil access trail preserved
  const nextAccessLogs: AccessAuditLogRecord[] = [];
  for (const row of repo.accessAuditLogs) {
    if (!isTargetSubject(row)) {
      nextAccessLogs.push({
        ...row,
        ...(row.metadata !== undefined ? { metadata: cloneMetadata(row.metadata) } : {}),
      });
      continue;
    }
    pseudonymizedCounts.accessAuditLogs += 1;
    const scrubbedMeta =
      row.metadata !== undefined
        ? scrubMetadataForPseudonymization(row.metadata, normalizedPiiTokens, pseudonymTag)
        : undefined;
    nextAccessLogs.push({
      id: row.id,
      userId: pseudonymTag,
      organizationId: row.organizationId,
      action: row.action,
      resourceId: row.resourceId,
      occurredAtIso: row.occurredAtIso,
      sourceIp: row.sourceIp,
      logEntrySha256: row.logEntrySha256,
      ...(row.email !== undefined ? { email: pseudonymTag } : {}),
      ...(row.fullName !== undefined ? { fullName: pseudonymTag } : {}),
      ...(row.retentionLaw !== undefined ? { retentionLaw: row.retentionLaw } : {}),
      pseudonymized: true,
      pseudonymizedAtIso: erasedAtIso,
      ...(scrubbedMeta !== undefined ? { metadata: scrubbedMeta } : {}),
    });
    carveOuts.push({
      table: 'accessAuditLogs',
      recordId: row.id,
      reason: MARCO_CIVIL_LOG_RETENTION_REASON,
      legalBasis: 'Marco Civil da Internet (Lei 12.965/2014 Art. 15) / LGPD Art. 16 I',
      action: 'PSEUDONYMIZED_AND_RETAINED',
    });
  }

  const updatedSnapshot: PersonalDataRepositorySnapshot = {
    profiles: nextProfiles,
    orgMemberships: nextOrgMemberships,
    projectsAuthored: nextProjectsAuthored,
    vaultDocuments: nextVaultDocuments,
    consentReceipts: nextConsentReceipts,
    telemetryEvents: nextTelemetryEvents,
    supportTickets: nextSupportTickets,
    fiscalInvoicesNfse: nextFiscalInvoices,
    sealedCustodyAttestations: nextSealedAttestations,
    accessAuditLogs: nextAccessLogs,
  };

  // Automatic zero-residue post-verification sweep.
  const residueVerification = verifyZeroErasableResidue(updatedSnapshot, {
    subjectUserId,
    organizationId,
    evaluatedAtIso: erasedAtIso,
    forbiddenCleartextTokens: normalizedPiiTokens,
    fiscalRetentionDays: retentionDays,
  });

  const sortedCarveOuts = [...carveOuts].sort(
    (a, b) => compareCodeUnits(a.table, b.table) || compareCodeUnits(a.recordId, b.recordId),
  );

  const eventNonceDigest = await computeWebCryptoSha256Hex(
    `ecbt:lgpd:erasure-receipt-id:v1|${organizationId}|${subjectPseudonymHash}|${erasedAtIso}`,
  );
  const receiptId = `erasure-${subjectPseudonymHash.slice(0, 12)}-${eventNonceDigest.slice(0, 12)}`;

  const deletedCountsByTable: TableRecordCounts = { ...deletedCounts };
  const pseudonymizedCountsByTable: TableRecordCounts = { ...pseudonymizedCounts };

  const receiptPayload: CryptographicErasureReceiptPayload = {
    schemaVersion: LGPD_ERASURE_RECEIPT_SCHEMA_VERSION,
    legalFramework: LGPD_ERASURE_LEGAL_FRAMEWORK,
    receiptId,
    organizationId,
    subjectPseudonymHash,
    pseudonymTag,
    erasedAtIso,
    deletedCountsByTable,
    totalDeletedRecords: countTableRecords(deletedCountsByTable),
    pseudonymizedCountsByTable,
    totalPseudonymizedRecords: countTableRecords(pseudonymizedCountsByTable),
    retainedUnderLegalCarveOut: sortedCarveOuts,
    zeroResidueVerified: residueVerification.verified,
    residueFindingsCount: residueVerification.findings.length,
  };

  const receiptSha256 = await computeWebCryptoSha256Hex(canonicalizeLgpdJson(receiptPayload));
  const receipt: CryptographicErasureReceipt = {
    ...receiptPayload,
    receiptSha256,
  };

  return {
    ok: true,
    status: 'ERASED',
    updatedSnapshot,
    receipt,
    residueVerification,
  };
}

export async function verifyErasureReceiptIntegrity(
  receipt: CryptographicErasureReceipt,
): Promise<CryptographicIntegrityResult> {
  if (!isSha256Hex64(receipt.receiptSha256)) {
    return {
      valid: false,
      expectedSha256: '',
      actualSha256: receipt.receiptSha256,
      reason: 'receiptSha256 is not a valid 64-character lowercase SHA-256 hex digest.',
    };
  }
  const { receiptSha256: actualSha256, ...payload } = receipt;
  const expectedSha256 = await computeWebCryptoSha256Hex(canonicalizeLgpdJson(payload));
  const valid = constantTimeEqualStrings(expectedSha256, actualSha256);
  return {
    valid,
    expectedSha256,
    actualSha256,
    ...(valid ? {} : { reason: 'Recomputed SHA-256 digest does not match receiptSha256.' }),
  };
}
