// AGPL-3.0-only — Clean-room typed PostgreSQL 16 repository for the 20-table lean production core (AT-175).

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import {
  GENESIS_SHA256_HEX,
  isSha256Hex64,
  sha256HexFromCanonicalJson,
  sha256HexFromText,
} from '../src/domain/cryptoCanonicalCore.ts';
import { jcsCanonicalize, sha3_256Hex } from '../src/domain/custodyV2.ts';

const SERVER_DIR = path.dirname(fileURLToPath(import.meta.url));
const MIGRATION_001_PATH = path.resolve(SERVER_DIR, '../db/migrations/001_lean_production_core.sql');
const MIGRATION_002_PATH = path.resolve(SERVER_DIR, '../db/migrations/002_rls_and_indexes.sql');

export const TWIN_ATTACHMENTS_MAX_BYTES = 524_288_000 as const;

export const LEAN_CORE_20_TABLES = [
  'workspaces',
  'workspace_memberships',
  'twin_keys',
  'twin_commits',
  'twin_short_links',
  'attestation_seals',
  'licenses_entitlements',
  'billing_orders',
  'prize_bounties',
  'prize_submissions_sealed',
  'verified_ngos',
  'prize_payout_ledger',
  'audit_hash_chain',
  'gdpr_erasure_requests',
  'rt_credentials',
  'consent_ledger',
  'client_api_keys',
  'nfse_dispatch_queue',
  'field_collect_sessions',
  'course_declarations',
] as const;

export type LeanCoreTableName = (typeof LEAN_CORE_20_TABLES)[number];

export type WorkspacePlanCode = 'free_local' | 'pro_monthly' | 'pro_annual' | 'enterprise';

export type WorkspaceMemberRole =
  | 'owner'
  | 'admin'
  | 'technical_responsible'
  | 'analyst'
  | 'auditor'
  | 'viewer';

export type TenantActorRole = WorkspaceMemberRole | 'platform_admin' | 'rt_reviewer';

export type MembershipStatus = 'active' | 'invited' | 'suspended' | 'revoked';

export type ShortLinkVisibility = 'private' | 'public_demo' | 'public_verified';

export type SealVisibility = 'private_workspace' | 'public_verified';

export type SealSignatureProvenance = 'native_ed25519' | 'legacy_custody_countersigned';

export type BillingProviderCode = 'stripe' | 'mercado_pago';

export type BillingPaymentMethod = 'card' | 'pix' | 'boleto' | 'invoice';

export type BillingCurrencyCode = 'BRL' | 'USD';

export type BillingOrderStatus = 'pending' | 'approved' | 'failed' | 'refunded' | 'chargeback';

export type TechnicalCouncilType = 'CREA' | 'CRQ' | 'CFT' | 'CAU' | 'CRBIO' | 'CRMV' | 'CRN';

export type RtVerificationStatus = 'pending' | 'verified' | 'suspended' | 'expired';

export type ConsentCategoryCode =
  | 'terms_of_service'
  | 'privacy_policy'
  | 'cookies_essential'
  | 'cookies_analytics'
  | 'marketing_ads'
  | 'dpa_enterprise';

export type ConsentDecision = 'granted' | 'revoked';

export type CourseSkuCode =
  | 'course_excel_ambiental'
  | 'course_python_geo'
  | 'course_bi_esg'
  | 'course_corporate_ai_consulting';

export interface TenantTransactionContext {
  readonly workspaceId: string;
  readonly actorRole?: TenantActorRole;
}

export interface Pg16QueryResult<TRow> {
  readonly rows: readonly TRow[];
}

export interface Pg16TransactionExecutor {
  query<TRow = Record<string, unknown>>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<Pg16QueryResult<TRow>>;
  exec?(sql: string): Promise<unknown>;
}

export interface Pg16DriverAdapter {
  exec(sql: string): Promise<unknown>;
  query<TRow = Record<string, unknown>>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<Pg16QueryResult<TRow>>;
  transaction<TResult>(fn: (tx: Pg16TransactionExecutor) => Promise<TResult>): Promise<TResult>;
  close(): Promise<void>;
}

export interface CreateLeanCoreRepoOptions {
  readonly dataDir?: string;
  readonly provisionLocalStorageSchema?: boolean;
}

export interface WorkspaceRecord {
  readonly workspaceId: string;
  readonly slug: string;
  readonly displayName: string;
  readonly taxDocumentHash: string | null;
  readonly countryCode: string;
  readonly activePlan: WorkspacePlanCode;
  readonly primaryOwnerPseudonym: string | null;
  readonly activeOwnerCount: number;
  readonly stripeCustomerId: string | null;
  readonly mpCustomerId: string | null;
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
}

export interface UpsertWorkspaceInput {
  readonly workspaceId: string;
  readonly slug?: string;
  readonly displayName: string;
  readonly taxDocumentHash?: string | null;
  readonly countryCode?: string;
  readonly activePlan?: WorkspacePlanCode;
  readonly primaryOwnerPseudonym?: string | null;
  readonly activeOwnerCount?: number;
  readonly stripeCustomerId?: string | null;
  readonly mpCustomerId?: string | null;
  readonly createdAtIso?: string;
}

export interface WorkspaceMembershipRecord {
  readonly membershipId: string;
  readonly workspaceId: string;
  readonly authUserId: string;
  readonly memberPseudonym: string;
  readonly memberRole: WorkspaceMemberRole;
  readonly status: MembershipStatus;
  readonly createdAtIso: string;
  readonly revokedAtIso: string | null;
}

export interface UpsertWorkspaceMembershipInput {
  readonly membershipId: string;
  readonly authUserId: string;
  readonly memberPseudonym: string;
  readonly memberRole: WorkspaceMemberRole;
  readonly status?: MembershipStatus;
  readonly createdAtIso?: string;
  readonly revokedAtIso?: string | null;
}

export interface TwinKeyRecord {
  readonly keyId: string;
  readonly workspaceId: string;
  readonly originatorAccountId: string;
  readonly keySlug: string;
  readonly title: string;
  readonly verticalCode: string;
  readonly crsEpsg: number;
  readonly ecbtFormatVersion: string;
  readonly isOpenSource: boolean;
  readonly openSourceLicense: 'AGPL-3.0-only' | 'PROPRIETARY_COMMERCIAL';
  readonly activeCommitId: string | null;
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
}

export interface UpsertTwinKeyInput {
  readonly keyId: string;
  readonly originatorAccountId: string;
  readonly keySlug: string;
  readonly title: string;
  readonly verticalCode: string;
  readonly crsEpsg?: number;
  readonly ecbtFormatVersion?: string;
  readonly isOpenSource?: boolean;
  readonly activeCommitId?: string | null;
  readonly createdAtIso?: string;
  readonly updatedAtIso?: string;
}

export interface TwinCommitRecord {
  readonly commitId: string;
  readonly workspaceId: string;
  readonly keyId: string;
  readonly parentCommitId: string | null;
  readonly authorPseudonym: string;
  readonly payloadSha256: string;
  readonly payloadSha3_256: string;
  readonly l1InvariantsPassed: boolean;
  readonly snapshotJson: Readonly<Record<string, unknown>>;
  readonly createdAtIso: string;
}

export interface AppendTwinCommitInput {
  readonly commitId: string;
  readonly keyId: string;
  readonly parentCommitId?: string | null;
  readonly authorPseudonym: string;
  readonly payloadSha256?: string;
  readonly payloadSha3_256?: string;
  readonly l1InvariantsPassed?: boolean;
  readonly snapshotJson: Readonly<Record<string, unknown>>;
  readonly createdAtIso?: string;
  readonly setAsActiveCommit?: boolean;
}

export interface TwinShortLinkRecord {
  readonly shortSlug: string;
  readonly workspaceId: string;
  readonly keyId: string;
  readonly targetCommitId: string | null;
  readonly visibility: ShortLinkVisibility;
  readonly expiresAtIso: string | null;
  readonly createdAtIso: string;
}

export interface UpsertShortLinkInput {
  readonly shortSlug: string;
  readonly keyId: string;
  readonly targetCommitId?: string | null;
  readonly visibility?: ShortLinkVisibility;
  readonly expiresAtIso?: string | null;
  readonly createdAtIso?: string;
}

export interface AttestationSealRecord {
  readonly sealId: string;
  readonly workspaceId: string;
  readonly keyId: string;
  readonly commitId: string;
  readonly claimStandard: 'ISO-14021-Self-Declared';
  readonly declarantDisplayName: string;
  readonly technicalRegistryCode: string;
  readonly payloadSha256: string;
  readonly ed25519SignatureHex: string | null;
  readonly ed25519PublicKeyHex: string | null;
  readonly signatureProvenance: SealSignatureProvenance;
  readonly verificationPath: string;
  readonly visibility: SealVisibility;
  readonly issuedAtIso: string;
}

export interface IssueAttestationSealInput {
  readonly sealId: string;
  readonly keyId: string;
  readonly commitId: string;
  readonly declarantDisplayName: string;
  readonly technicalRegistryCode: string;
  readonly payloadSha256: string;
  readonly ed25519SignatureHex?: string | null;
  readonly ed25519PublicKeyHex?: string | null;
  readonly signatureProvenance?: SealSignatureProvenance;
  readonly verificationPath: string;
  readonly visibility?: SealVisibility;
  readonly issuedAtIso?: string;
}

export interface LicenseEntitlementRecord {
  readonly entitlementId: string;
  readonly workspaceId: string;
  readonly accountId: string;
  readonly skuCode: string;
  readonly planTier: 'free_local' | 'pro' | 'enterprise' | 'addon_seal' | 'addon_course';
  readonly billingInterval: 'none' | 'monthly' | 'annual' | 'one_time' | 'contract';
  readonly status: 'active' | 'trialing' | 'past_due' | 'canceled' | 'revoked_chargeback';
  readonly cloudProjectsLimit: number | null;
  readonly maxSeats: number | null;
  readonly currentPeriodStartIso: string | null;
  readonly currentPeriodEndIso: string | null;
  readonly updatedAtIso: string;
}

export interface UpsertLicenseEntitlementInput {
  readonly entitlementId: string;
  readonly accountId: string;
  readonly skuCode: string;
  readonly planTier: 'free_local' | 'pro' | 'enterprise' | 'addon_seal' | 'addon_course';
  readonly billingInterval: 'none' | 'monthly' | 'annual' | 'one_time' | 'contract';
  readonly status: 'active' | 'trialing' | 'past_due' | 'canceled' | 'revoked_chargeback';
  readonly cloudProjectsLimit?: number | null;
  readonly maxSeats?: number | null;
  readonly currentPeriodStartIso?: string | null;
  readonly currentPeriodEndIso?: string | null;
  readonly updatedAtIso?: string;
}

export interface BillingOrderRecord {
  readonly orderId: string;
  readonly workspaceId: string;
  readonly buyerAccountPseudonym: string;
  readonly provider: BillingProviderCode;
  readonly providerPaymentId: string;
  readonly providerEventId: string | null;
  readonly idempotencyKey: string;
  readonly skuCode: string;
  readonly paymentMethod: BillingPaymentMethod;
  readonly currency: BillingCurrencyCode;
  readonly amountCents: bigint;
  readonly status: BillingOrderStatus;
  readonly fiscalRetentionUntilIso: string;
  readonly anonymizedTaxHash: string | null;
  readonly fiscalAnonymized: boolean;
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
}

export interface RecordBillingOrderInput {
  readonly orderId: string;
  readonly buyerAccountPseudonym: string;
  readonly provider: BillingProviderCode;
  readonly providerPaymentId: string;
  readonly providerEventId?: string | null;
  readonly idempotencyKey: string;
  readonly skuCode: string;
  readonly paymentMethod: BillingPaymentMethod;
  readonly currency?: BillingCurrencyCode;
  readonly amountCents: bigint | number;
  readonly status: BillingOrderStatus;
  readonly fiscalRetentionUntilIso: string;
  readonly anonymizedTaxHash?: string | null;
  readonly fiscalAnonymized?: boolean;
  readonly createdAtIso?: string;
}

export interface RtCredentialRecord {
  readonly credentialId: string;
  readonly workspaceId: string;
  readonly accountPseudonym: string;
  readonly councilType: TechnicalCouncilType;
  readonly councilUf: string;
  readonly registryNumberHash: string;
  readonly artTrtRrtReference: string | null;
  readonly verificationStatus: RtVerificationStatus;
  readonly humanJudgmentEligible: boolean;
  readonly verifiedAtIso: string | null;
  readonly expiresAtIso: string | null;
  readonly updatedAtIso: string;
}

export interface UpsertRtCredentialInput {
  readonly credentialId: string;
  readonly accountPseudonym: string;
  readonly councilType: TechnicalCouncilType;
  readonly councilUf: string;
  readonly registryNumberHash: string;
  readonly artTrtRrtReference?: string | null;
  readonly verificationStatus?: RtVerificationStatus;
  readonly humanJudgmentEligible?: boolean;
  readonly verifiedAtIso?: string | null;
  readonly expiresAtIso?: string | null;
}

export interface ConsentLedgerRecord {
  readonly consentId: string;
  readonly workspaceId: string;
  readonly subjectPseudonym: string;
  readonly consentCategory: ConsentCategoryCode;
  readonly policyVersion: string;
  readonly policyDigestSha256: string;
  readonly decision: ConsentDecision;
  readonly ipHashSha256: string;
  readonly userAgentHashSha256: string;
  readonly recordedAtIso: string;
}

export interface AppendConsentInput {
  readonly consentId: string;
  readonly subjectPseudonym: string;
  readonly consentCategory: ConsentCategoryCode;
  readonly policyVersion: string;
  readonly policyDigestSha256: string;
  readonly decision: ConsentDecision;
  readonly ipHashSha256: string;
  readonly userAgentHashSha256: string;
  readonly recordedAtIso?: string;
}

export interface CourseDeclarationRecord {
  readonly declarationId: string;
  readonly workspaceId: string;
  readonly learnerPseudonym: string;
  readonly courseSkuCode: CourseSkuCode;
  readonly verificationCode: string;
  readonly completionDigestSha256: string;
  readonly workloadHours: number;
  readonly visibility: SealVisibility;
  readonly issuedAtIso: string;
  readonly revokedAtIso: string | null;
}

export interface IssueCourseDeclarationInput {
  readonly declarationId: string;
  readonly learnerPseudonym: string;
  readonly courseSkuCode: CourseSkuCode;
  readonly verificationCode: string;
  readonly completionDigestSha256: string;
  readonly workloadHours: number;
  readonly visibility?: SealVisibility;
  readonly issuedAtIso?: string;
  readonly revokedAtIso?: string | null;
}

export interface AuditHashChainRecord {
  readonly eventId: string;
  readonly workspaceId: string;
  readonly sequenceNo: bigint;
  readonly actorPseudonym: string;
  readonly eventType: string;
  readonly resourceTable: string;
  readonly resourceId: string;
  readonly payloadDigestSha256: string;
  readonly prevEntrySha256: string;
  readonly entrySha256: string;
  readonly cryptoShredKeyId: string | null;
  readonly recordedAtIso: string;
}

export interface AppendAuditChainInput {
  readonly eventId: string;
  readonly actorPseudonym: string;
  readonly eventType: string;
  readonly resourceTable: string;
  readonly resourceId: string;
  readonly payloadDigestSha256: string;
  readonly cryptoShredKeyId?: string | null;
  readonly recordedAtIso?: string;
}

export interface StorageObjectMetadataRecord {
  readonly id: string;
  readonly bucketId: string;
  readonly name: string;
  readonly sizeBytes: bigint;
  readonly mimeType: string;
  readonly checksumSha256: string | null;
}

export interface UpsertStorageObjectInput {
  readonly id: string;
  readonly bucketId: string;
  readonly name: string;
  readonly sizeBytes: bigint | number;
  readonly mimeType: string;
  readonly checksumSha256?: string | null;
}

export interface LeanCoreSchemaAuditSummary {
  readonly publicTableCount: number;
  readonly forceRlsTableCount: number;
  readonly appRoleNoBypassRls: boolean;
  readonly rtRoleNoBypassRls: boolean;
  readonly twinAttachmentsBucketLimitBytes: bigint | null;
  readonly tables: readonly {
    readonly tableName: string;
    readonly rlsEnabled: boolean;
    readonly forceRlsEnabled: boolean;
  }[];
}

interface InternalTxFlags {
  readonly dbRole?: 'ecbyts_app_user' | 'ecbyts_rt_reviewer';
  readonly actorRole?: TenantActorRole;
  readonly publicShortLinkLookup?: boolean;
  readonly publicSealLookup?: boolean;
  readonly publicCourseVerify?: boolean;
  readonly blindReviewProjection?: boolean;
  readonly fieldCollectTokenHash?: string;
}

const LOCAL_STORAGE_BOOTSTRAP_SQL = `
CREATE SCHEMA IF NOT EXISTS storage;

CREATE TABLE IF NOT EXISTS storage.buckets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  public BOOLEAN NOT NULL DEFAULT FALSE,
  file_size_limit BIGINT,
  allowed_mime_types TEXT[]
);

CREATE TABLE IF NOT EXISTS storage.objects (
  id TEXT PRIMARY KEY,
  bucket_id TEXT NOT NULL REFERENCES storage.buckets(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  size_bytes BIGINT NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  checksum_sha256 TEXT CHECK (checksum_sha256 IS NULL OR checksum_sha256 ~ '^[0-9a-f]{64}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (bucket_id, name)
);

ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
ALTER TABLE storage.objects FORCE ROW LEVEL SECURITY;
`;

const LOCAL_STORAGE_GRANTS_SQL = `
GRANT USAGE ON SCHEMA storage TO ecbyts_app_user;
GRANT SELECT ON storage.buckets TO ecbyts_app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO ecbyts_app_user;
`;

function requireNonEmptyTrimmed(raw: string, fieldName: string): string {
  if (typeof raw !== 'string') {
    throw new TypeError(`${fieldName} must be a string.`);
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    throw new RangeError(`${fieldName} must be a non-empty string.`);
  }
  return trimmed;
}

export function toExactBigInt(raw: unknown, fieldName: string): bigint {
  if (typeof raw === 'bigint') {
    return raw;
  }
  if (typeof raw === 'number') {
    if (!Number.isSafeInteger(raw)) {
      throw new RangeError(`${fieldName} must be an exact safe integer or bigint.`);
    }
    return BigInt(raw);
  }
  if (typeof raw === 'string' && /^-?\d+$/.test(raw.trim())) {
    return BigInt(raw.trim());
  }
  throw new TypeError(`${fieldName} could not be parsed as an exact integer bigint.`);
}

function toIsoTimestampString(raw: unknown): string {
  if (raw instanceof Date) {
    return raw.toISOString();
  }
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? raw : parsed.toISOString();
  }
  return new Date(0).toISOString();
}

function toNullableIsoTimestamp(raw: unknown): string | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  return toIsoTimestampString(raw);
}

function parsePgBool(value: unknown): boolean {
  return value === true || value === 't' || value === 'true';
}

export async function deriveWorkspaceSlug(workspaceId: string, explicitSlug?: string): Promise<string> {
  if (typeof explicitSlug === 'string' && /^[a-z0-9][a-z0-9-]{1,62}$/.test(explicitSlug.trim())) {
    return explicitSlug.trim();
  }
  const normalized = workspaceId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (/^[a-z0-9][a-z0-9-]{1,62}$/.test(normalized)) {
    return normalized;
  }
  const suffix = (await sha256HexFromText(workspaceId)).slice(0, 10);
  const prefix = normalized.length > 0 ? normalized.slice(0, 48) : 'ws';
  return `${prefix}-${suffix}`.replace(/^-+/, 'w');
}

function wrapPgliteDriver(pg: PGlite): Pg16DriverAdapter {
  return {
    exec: (sql: string) => pg.exec(sql),
    query: <TRow = Record<string, unknown>>(sql: string, params?: readonly unknown[]) =>
      pg.query<TRow>(sql, params ? [...params] : undefined),
    transaction: <TResult>(fn: (tx: Pg16TransactionExecutor) => Promise<TResult>) =>
      pg.transaction(async (tx) =>
        fn({
          query: <TRow = Record<string, unknown>>(sql: string, params?: readonly unknown[]) =>
            tx.query<TRow>(sql, params ? [...params] : undefined),
          exec: (sql: string) => tx.exec(sql),
        }),
      ),
    close: () => pg.close(),
  };
}

export class PgLeanCoreRepository {
  readonly #driver: Pg16DriverAdapter;

  private constructor(driver: Pg16DriverAdapter) {
    this.#driver = driver;
  }

  static async createPglite(options?: string | CreateLeanCoreRepoOptions): Promise<PgLeanCoreRepository> {
    const resolved: CreateLeanCoreRepoOptions =
      typeof options === 'string' ? { dataDir: options } : (options ?? {});
    const pg = resolved.dataDir ? new PGlite(resolved.dataDir) : new PGlite();
    return PgLeanCoreRepository.fromPglite(pg, resolved);
  }

  static async fromPglite(
    pg: PGlite,
    options?: Omit<CreateLeanCoreRepoOptions, 'dataDir'>,
  ): Promise<PgLeanCoreRepository> {
    const driver = wrapPgliteDriver(pg);
    return PgLeanCoreRepository.fromDriver(driver, {
      applyMigrations: true,
      provisionLocalStorageSchema: options?.provisionLocalStorageSchema ?? true,
    });
  }

  static async fromDriver(
    driver: Pg16DriverAdapter,
    options?: {
      readonly applyMigrations?: boolean;
      readonly provisionLocalStorageSchema?: boolean;
    },
  ): Promise<PgLeanCoreRepository> {
    const applyMigrations = options?.applyMigrations ?? true;
    const provisionStorage = options?.provisionLocalStorageSchema ?? false;

    if (provisionStorage) {
      await driver.exec(LOCAL_STORAGE_BOOTSTRAP_SQL);
    }

    if (applyMigrations) {
      const m001 = readFileSync(MIGRATION_001_PATH, 'utf8');
      const m002 = readFileSync(MIGRATION_002_PATH, 'utf8');
      await driver.exec(m001);
      await driver.exec(m002);
    }

    if (provisionStorage) {
      await driver.exec(LOCAL_STORAGE_GRANTS_SQL);
    }

    return new PgLeanCoreRepository(driver);
  }

  async close(): Promise<void> {
    await this.#driver.close();
  }

  async runInTenantTransaction<TResult>(
    workspaceId: string | null,
    fn: (tx: Pg16TransactionExecutor) => Promise<TResult>,
    flags?: InternalTxFlags,
  ): Promise<TResult> {
    const normalizedWs =
      workspaceId !== null && workspaceId.trim().length > 0 ? workspaceId.trim() : '';
    const dbRole = flags?.dbRole ?? 'ecbyts_app_user';
    const actorRole = flags?.actorRole ?? 'owner';

    return this.#driver.transaction(async (tx) => {
      if (dbRole === 'ecbyts_rt_reviewer') {
        await tx.query('SET LOCAL ROLE ecbyts_rt_reviewer');
      } else {
        await tx.query('SET LOCAL ROLE ecbyts_app_user');
      }

      await tx.query(`SELECT set_config('app.current_workspace_id', $1, true)`, [normalizedWs]);
      await tx.query(`SELECT set_config('app.actor_role', $1, true)`, [actorRole]);
      await tx.query(`SELECT set_config('app.public_short_link_lookup', $1, true)`, [
        flags?.publicShortLinkLookup ? 'on' : 'off',
      ]);
      await tx.query(`SELECT set_config('app.public_seal_lookup', $1, true)`, [
        flags?.publicSealLookup ? 'on' : 'off',
      ]);
      await tx.query(`SELECT set_config('app.public_course_verify', $1, true)`, [
        flags?.publicCourseVerify ? 'on' : 'off',
      ]);
      await tx.query(`SELECT set_config('app.blind_review_projection', $1, true)`, [
        flags?.blindReviewProjection ? 'sanitized_only' : 'off',
      ]);
      await tx.query(`SELECT set_config('app.field_collect_token_hash', $1, true)`, [
        flags?.fieldCollectTokenHash ?? '',
      ]);

      return fn(tx);
    });
  }

  async auditLiveLeanCoreSchema(): Promise<LeanCoreSchemaAuditSummary> {
    const tablesRes = await this.#driver.query<{
      relname: string;
      relrowsecurity: unknown;
      relforcerowsecurity: unknown;
    }>(`
      SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relkind = 'r'
      ORDER BY c.relname ASC;
    `);

    const rolesRes = await this.#driver.query<{
      rolname: string;
      rolbypassrls: unknown;
      rolsuper: unknown;
    }>(`
      SELECT rolname, rolbypassrls, rolsuper
      FROM pg_roles
      WHERE rolname IN ('ecbyts_app_user', 'ecbyts_rt_reviewer');
    `);

    let twinAttachmentsBucketLimitBytes: bigint | null = null;
    const storageRegRes = await this.#driver.query<{ reg: string | null }>(
      `SELECT to_regclass('storage.buckets')::text AS reg;`,
    );
    if (storageRegRes.rows[0]?.reg) {
      const bucketRes = await this.#driver.query<{ file_size_limit: unknown }>(
        `SELECT file_size_limit FROM storage.buckets WHERE id = 'twin-attachments' LIMIT 1;`,
      );
      const rawLimit = bucketRes.rows[0]?.file_size_limit;
      if (rawLimit !== null && rawLimit !== undefined) {
        twinAttachmentsBucketLimitBytes = toExactBigInt(rawLimit, 'file_size_limit');
      }
    }

    const tables = tablesRes.rows.map((row) => ({
      tableName: row.relname,
      rlsEnabled: parsePgBool(row.relrowsecurity),
      forceRlsEnabled: parsePgBool(row.relforcerowsecurity),
    }));

    const appRole = rolesRes.rows.find((r) => r.rolname === 'ecbyts_app_user');
    const rtRole = rolesRes.rows.find((r) => r.rolname === 'ecbyts_rt_reviewer');

    return {
      publicTableCount: tables.length,
      forceRlsTableCount: tables.filter((t) => t.rlsEnabled && t.forceRlsEnabled).length,
      appRoleNoBypassRls:
        appRole !== undefined && !parsePgBool(appRole.rolbypassrls) && !parsePgBool(appRole.rolsuper),
      rtRoleNoBypassRls:
        rtRole !== undefined && !parsePgBool(rtRole.rolbypassrls) && !parsePgBool(rtRole.rolsuper),
      twinAttachmentsBucketLimitBytes,
      tables,
    };
  }

  async upsertWorkspace(input: UpsertWorkspaceInput): Promise<WorkspaceRecord> {
    const workspaceId = requireNonEmptyTrimmed(input.workspaceId, 'workspaceId');
    const displayName = requireNonEmptyTrimmed(input.displayName, 'displayName');
    const slug = await deriveWorkspaceSlug(workspaceId, input.slug);
    const countryCode = (input.countryCode ?? 'BR').trim().toUpperCase();
    const activePlan: WorkspacePlanCode = input.activePlan ?? 'free_local';
    const activeOwnerCount = input.activeOwnerCount ?? 1;
    const createdIso = input.createdAtIso ?? new Date().toISOString();

    return this.runInTenantTransaction(
      workspaceId,
      async (tx) => {
        const res = await tx.query<{
          workspace_id: string;
          slug: string;
          display_name: string;
          tax_document_hash: string | null;
          country_code: string;
          active_plan: WorkspacePlanCode;
          primary_owner_pseudonym: string | null;
          active_owner_count: number;
          stripe_customer_id: string | null;
          mp_customer_id: string | null;
          created_at: unknown;
          updated_at: unknown;
        }>(
          `INSERT INTO public.workspaces (
             workspace_id, slug, display_name, tax_document_hash, country_code,
             active_plan, primary_owner_pseudonym, active_owner_count,
             stripe_customer_id, mp_customer_id, created_at, updated_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::timestamptz, $11::timestamptz)
           ON CONFLICT (workspace_id) DO UPDATE
             SET display_name = EXCLUDED.display_name,
                 tax_document_hash = COALESCE(EXCLUDED.tax_document_hash, public.workspaces.tax_document_hash),
                 country_code = EXCLUDED.country_code,
                 active_plan = EXCLUDED.active_plan,
                 primary_owner_pseudonym = COALESCE(EXCLUDED.primary_owner_pseudonym, public.workspaces.primary_owner_pseudonym),
                 active_owner_count = EXCLUDED.active_owner_count,
                 stripe_customer_id = COALESCE(EXCLUDED.stripe_customer_id, public.workspaces.stripe_customer_id),
                 mp_customer_id = COALESCE(EXCLUDED.mp_customer_id, public.workspaces.mp_customer_id),
                 updated_at = CURRENT_TIMESTAMP
           RETURNING *`,
          [
            workspaceId,
            slug,
            displayName,
            input.taxDocumentHash ?? null,
            countryCode,
            activePlan,
            input.primaryOwnerPseudonym ?? null,
            activeOwnerCount,
            input.stripeCustomerId ?? null,
            input.mpCustomerId ?? null,
            createdIso,
          ],
        );
        const row = res.rows[0];
        if (!row) {
          throw new Error(`Failed to upsert workspace "${workspaceId}".`);
        }
        return {
          workspaceId: row.workspace_id,
          slug: row.slug,
          displayName: row.display_name,
          taxDocumentHash: row.tax_document_hash,
          countryCode: row.country_code,
          activePlan: row.active_plan,
          primaryOwnerPseudonym: row.primary_owner_pseudonym,
          activeOwnerCount: Number(row.active_owner_count),
          stripeCustomerId: row.stripe_customer_id,
          mpCustomerId: row.mp_customer_id,
          createdAtIso: toIsoTimestampString(row.created_at),
          updatedAtIso: toIsoTimestampString(row.updated_at),
        };
      },
      { actorRole: 'owner' },
    );
  }

  async getWorkspace(workspaceId: string): Promise<WorkspaceRecord | null> {
    const wsId = requireNonEmptyTrimmed(workspaceId, 'workspaceId');
    return this.runInTenantTransaction(wsId, async (tx) => {
      const res = await tx.query<{
        workspace_id: string;
        slug: string;
        display_name: string;
        tax_document_hash: string | null;
        country_code: string;
        active_plan: WorkspacePlanCode;
        primary_owner_pseudonym: string | null;
        active_owner_count: number;
        stripe_customer_id: string | null;
        mp_customer_id: string | null;
        created_at: unknown;
        updated_at: unknown;
      }>(`SELECT * FROM public.workspaces WHERE workspace_id = $1 LIMIT 1`, [wsId]);
      const row = res.rows[0];
      if (!row) return null;
      return {
        workspaceId: row.workspace_id,
        slug: row.slug,
        displayName: row.display_name,
        taxDocumentHash: row.tax_document_hash,
        countryCode: row.country_code,
        activePlan: row.active_plan,
        primaryOwnerPseudonym: row.primary_owner_pseudonym,
        activeOwnerCount: Number(row.active_owner_count),
        stripeCustomerId: row.stripe_customer_id,
        mpCustomerId: row.mp_customer_id,
        createdAtIso: toIsoTimestampString(row.created_at),
        updatedAtIso: toIsoTimestampString(row.updated_at),
      };
    });
  }

  async upsertWorkspaceMembership(
    ctx: TenantTransactionContext,
    input: UpsertWorkspaceMembershipInput,
  ): Promise<WorkspaceMembershipRecord> {
    const wsId = requireNonEmptyTrimmed(ctx.workspaceId, 'workspaceId');
    const membershipId = requireNonEmptyTrimmed(input.membershipId, 'membershipId');
    const authUserId = requireNonEmptyTrimmed(input.authUserId, 'authUserId');
    const memberPseudonym = requireNonEmptyTrimmed(input.memberPseudonym, 'memberPseudonym');
    const status: MembershipStatus = input.status ?? 'active';
    const createdIso = input.createdAtIso ?? new Date().toISOString();

    return this.runInTenantTransaction(
      wsId,
      async (tx) => {
        const res = await tx.query<{
          membership_id: string;
          workspace_id: string;
          auth_user_id: string;
          member_pseudonym: string;
          member_role: WorkspaceMemberRole;
          status: MembershipStatus;
          created_at: unknown;
          revoked_at: unknown;
        }>(
          `INSERT INTO public.workspace_memberships (
             membership_id, workspace_id, auth_user_id, member_pseudonym,
             member_role, status, created_at, revoked_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7::timestamptz, $8::timestamptz)
           ON CONFLICT (workspace_id, auth_user_id) DO UPDATE
             SET member_pseudonym = EXCLUDED.member_pseudonym,
                 member_role = EXCLUDED.member_role,
                 status = EXCLUDED.status,
                 revoked_at = EXCLUDED.revoked_at
           RETURNING *`,
          [
            membershipId,
            wsId,
            authUserId,
            memberPseudonym,
            input.memberRole,
            status,
            createdIso,
            input.revokedAtIso ?? null,
          ],
        );
        const row = res.rows[0];
        if (!row) {
          throw new Error(`Failed to upsert membership "${membershipId}".`);
        }
        return {
          membershipId: row.membership_id,
          workspaceId: row.workspace_id,
          authUserId: row.auth_user_id,
          memberPseudonym: row.member_pseudonym,
          memberRole: row.member_role,
          status: row.status,
          createdAtIso: toIsoTimestampString(row.created_at),
          revokedAtIso: toNullableIsoTimestamp(row.revoked_at),
        };
      },
      { actorRole: ctx.actorRole ?? 'owner' },
    );
  }

  async listWorkspaceMemberships(
    ctx: TenantTransactionContext,
  ): Promise<readonly WorkspaceMembershipRecord[]> {
    const wsId = requireNonEmptyTrimmed(ctx.workspaceId, 'workspaceId');
    return this.runInTenantTransaction(
      wsId,
      async (tx) => {
        const res = await tx.query<{
          membership_id: string;
          workspace_id: string;
          auth_user_id: string;
          member_pseudonym: string;
          member_role: WorkspaceMemberRole;
          status: MembershipStatus;
          created_at: unknown;
          revoked_at: unknown;
        }>(
          `SELECT * FROM public.workspace_memberships ORDER BY created_at ASC, membership_id ASC`,
        );
        return res.rows.map((row) => ({
          membershipId: row.membership_id,
          workspaceId: row.workspace_id,
          authUserId: row.auth_user_id,
          memberPseudonym: row.member_pseudonym,
          memberRole: row.member_role,
          status: row.status,
          createdAtIso: toIsoTimestampString(row.created_at),
          revokedAtIso: toNullableIsoTimestamp(row.revoked_at),
        }));
      },
      { actorRole: ctx.actorRole ?? 'viewer' },
    );
  }

  async upsertTwinKey(
    ctx: TenantTransactionContext,
    input: UpsertTwinKeyInput,
  ): Promise<TwinKeyRecord> {
    const wsId = requireNonEmptyTrimmed(ctx.workspaceId, 'workspaceId');
    const keyId = requireNonEmptyTrimmed(input.keyId, 'keyId');
    const originatorAccountId = requireNonEmptyTrimmed(
      input.originatorAccountId,
      'originatorAccountId',
    );
    const keySlug = requireNonEmptyTrimmed(input.keySlug, 'keySlug');
    const title = requireNonEmptyTrimmed(input.title, 'title');
    const verticalCode = requireNonEmptyTrimmed(input.verticalCode, 'verticalCode');
    const crsEpsg = input.crsEpsg ?? 4674;
    const ecbtFormatVersion = input.ecbtFormatVersion ?? '2.0';
    const isOpenSource = input.isOpenSource ?? true;
    const openSourceLicense = isOpenSource ? 'AGPL-3.0-only' : 'PROPRIETARY_COMMERCIAL';
    const createdIso = input.createdAtIso ?? new Date().toISOString();
    const updatedIso = input.updatedAtIso ?? createdIso;

    return this.runInTenantTransaction(
      wsId,
      async (tx) => {
        const res = await tx.query<{
          key_id: string;
          workspace_id: string;
          originator_account_id: string;
          key_slug: string;
          title: string;
          vertical_code: string;
          crs_epsg: number;
          ecbt_format_version: string;
          is_open_source: unknown;
          open_source_license: 'AGPL-3.0-only' | 'PROPRIETARY_COMMERCIAL';
          active_commit_id: string | null;
          created_at: unknown;
          updated_at: unknown;
        }>(
          `INSERT INTO public.twin_keys (
             key_id, workspace_id, originator_account_id, key_slug, title,
             vertical_code, crs_epsg, ecbt_format_version, is_open_source,
             open_source_license, active_commit_id, created_at, updated_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::timestamptz, $13::timestamptz)
           ON CONFLICT (key_id) DO UPDATE
             SET title = EXCLUDED.title,
                 vertical_code = EXCLUDED.vertical_code,
                 crs_epsg = EXCLUDED.crs_epsg,
                 ecbt_format_version = EXCLUDED.ecbt_format_version,
                 is_open_source = EXCLUDED.is_open_source,
                 open_source_license = EXCLUDED.open_source_license,
                 active_commit_id = COALESCE(EXCLUDED.active_commit_id, public.twin_keys.active_commit_id),
                 updated_at = EXCLUDED.updated_at
           RETURNING *`,
          [
            keyId,
            wsId,
            originatorAccountId,
            keySlug,
            title,
            verticalCode,
            crsEpsg,
            ecbtFormatVersion,
            isOpenSource,
            openSourceLicense,
            input.activeCommitId ?? null,
            createdIso,
            updatedIso,
          ],
        );
        const row = res.rows[0];
        if (!row) {
          throw new Error(`Failed to upsert twin key "${keyId}".`);
        }
        return {
          keyId: row.key_id,
          workspaceId: row.workspace_id,
          originatorAccountId: row.originator_account_id,
          keySlug: row.key_slug,
          title: row.title,
          verticalCode: row.vertical_code,
          crsEpsg: Number(row.crs_epsg),
          ecbtFormatVersion: row.ecbt_format_version,
          isOpenSource: parsePgBool(row.is_open_source),
          openSourceLicense: row.open_source_license,
          activeCommitId: row.active_commit_id,
          createdAtIso: toIsoTimestampString(row.created_at),
          updatedAtIso: toIsoTimestampString(row.updated_at),
        };
      },
      { actorRole: ctx.actorRole ?? 'owner' },
    );
  }

  async listTwinKeys(ctx: TenantTransactionContext): Promise<readonly TwinKeyRecord[]> {
    const wsId = requireNonEmptyTrimmed(ctx.workspaceId, 'workspaceId');
    return this.runInTenantTransaction(
      wsId,
      async (tx) => {
        const res = await tx.query<{
          key_id: string;
          workspace_id: string;
          originator_account_id: string;
          key_slug: string;
          title: string;
          vertical_code: string;
          crs_epsg: number;
          ecbt_format_version: string;
          is_open_source: unknown;
          open_source_license: 'AGPL-3.0-only' | 'PROPRIETARY_COMMERCIAL';
          active_commit_id: string | null;
          created_at: unknown;
          updated_at: unknown;
        }>(`SELECT * FROM public.twin_keys ORDER BY updated_at DESC, key_id ASC`);
        return res.rows.map((row) => ({
          keyId: row.key_id,
          workspaceId: row.workspace_id,
          originatorAccountId: row.originator_account_id,
          keySlug: row.key_slug,
          title: row.title,
          verticalCode: row.vertical_code,
          crsEpsg: Number(row.crs_epsg),
          ecbtFormatVersion: row.ecbt_format_version,
          isOpenSource: parsePgBool(row.is_open_source),
          openSourceLicense: row.open_source_license,
          activeCommitId: row.active_commit_id,
          createdAtIso: toIsoTimestampString(row.created_at),
          updatedAtIso: toIsoTimestampString(row.updated_at),
        }));
      },
      { actorRole: ctx.actorRole ?? 'viewer' },
    );
  }

  async appendTwinCommit(
    ctx: TenantTransactionContext,
    input: AppendTwinCommitInput,
  ): Promise<TwinCommitRecord> {
    const wsId = requireNonEmptyTrimmed(ctx.workspaceId, 'workspaceId');
    const commitId = requireNonEmptyTrimmed(input.commitId, 'commitId');
    const keyId = requireNonEmptyTrimmed(input.keyId, 'keyId');
    const authorPseudonym = requireNonEmptyTrimmed(input.authorPseudonym, 'authorPseudonym');
    const canonicalPayload = jcsCanonicalize(input.snapshotJson);
    const payloadSha256 = input.payloadSha256 ?? (await sha256HexFromText(canonicalPayload));
    const payloadSha3 = input.payloadSha3_256 ?? sha3_256Hex(canonicalPayload);
    const createdIso = input.createdAtIso ?? new Date().toISOString();
    const setAsActive = input.setAsActiveCommit ?? true;

    return this.runInTenantTransaction(
      wsId,
      async (tx) => {
        const res = await tx.query<{
          commit_id: string;
          workspace_id: string;
          key_id: string;
          parent_commit_id: string | null;
          author_pseudonym: string;
          payload_sha256: string;
          payload_sha3_256: string;
          l1_invariants_passed: unknown;
          snapshot_json: Readonly<Record<string, unknown>>;
          created_at: unknown;
        }>(
          `INSERT INTO public.twin_commits (
             commit_id, workspace_id, key_id, parent_commit_id, author_pseudonym,
             payload_sha256, payload_sha3_256, l1_invariants_passed, snapshot_json, created_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::timestamptz)
           ON CONFLICT (commit_id) DO UPDATE
             SET l1_invariants_passed = EXCLUDED.l1_invariants_passed
           RETURNING *`,
          [
            commitId,
            wsId,
            keyId,
            input.parentCommitId ?? null,
            authorPseudonym,
            payloadSha256,
            payloadSha3,
            input.l1InvariantsPassed ?? false,
            canonicalPayload,
            createdIso,
          ],
        );

        if (setAsActive) {
          await tx.query(
            `UPDATE public.twin_keys
             SET active_commit_id = $1, updated_at = $2::timestamptz
             WHERE key_id = $3 AND workspace_id = $4`,
            [commitId, createdIso, keyId, wsId],
          );
        }

        const row = res.rows[0];
        if (!row) {
          throw new Error(`Failed to append twin commit "${commitId}".`);
        }
        return {
          commitId: row.commit_id,
          workspaceId: row.workspace_id,
          keyId: row.key_id,
          parentCommitId: row.parent_commit_id,
          authorPseudonym: row.author_pseudonym,
          payloadSha256: row.payload_sha256,
          payloadSha3_256: row.payload_sha3_256,
          l1InvariantsPassed: parsePgBool(row.l1_invariants_passed),
          snapshotJson: row.snapshot_json,
          createdAtIso: toIsoTimestampString(row.created_at),
        };
      },
      { actorRole: ctx.actorRole ?? 'analyst' },
    );
  }

  async listTwinCommits(
    ctx: TenantTransactionContext,
    keyId?: string,
  ): Promise<readonly TwinCommitRecord[]> {
    const wsId = requireNonEmptyTrimmed(ctx.workspaceId, 'workspaceId');
    return this.runInTenantTransaction(
      wsId,
      async (tx) => {
        const res = keyId
          ? await tx.query<{
              commit_id: string;
              workspace_id: string;
              key_id: string;
              parent_commit_id: string | null;
              author_pseudonym: string;
              payload_sha256: string;
              payload_sha3_256: string;
              l1_invariants_passed: unknown;
              snapshot_json: Readonly<Record<string, unknown>>;
              created_at: unknown;
            }>(
              `SELECT * FROM public.twin_commits WHERE key_id = $1 ORDER BY created_at DESC, commit_id ASC`,
              [keyId],
            )
          : await tx.query<{
              commit_id: string;
              workspace_id: string;
              key_id: string;
              parent_commit_id: string | null;
              author_pseudonym: string;
              payload_sha256: string;
              payload_sha3_256: string;
              l1_invariants_passed: unknown;
              snapshot_json: Readonly<Record<string, unknown>>;
              created_at: unknown;
            }>(`SELECT * FROM public.twin_commits ORDER BY created_at DESC, commit_id ASC`);

        return res.rows.map((row) => ({
          commitId: row.commit_id,
          workspaceId: row.workspace_id,
          keyId: row.key_id,
          parentCommitId: row.parent_commit_id,
          authorPseudonym: row.author_pseudonym,
          payloadSha256: row.payload_sha256,
          payloadSha3_256: row.payload_sha3_256,
          l1InvariantsPassed: parsePgBool(row.l1_invariants_passed),
          snapshotJson: row.snapshot_json,
          createdAtIso: toIsoTimestampString(row.created_at),
        }));
      },
      { actorRole: ctx.actorRole ?? 'viewer' },
    );
  }

  async upsertShortLink(
    ctx: TenantTransactionContext,
    input: UpsertShortLinkInput,
  ): Promise<TwinShortLinkRecord> {
    const wsId = requireNonEmptyTrimmed(ctx.workspaceId, 'workspaceId');
    const shortSlug = requireNonEmptyTrimmed(input.shortSlug, 'shortSlug');
    const keyId = requireNonEmptyTrimmed(input.keyId, 'keyId');
    const visibility: ShortLinkVisibility = input.visibility ?? 'private';
    const createdIso = input.createdAtIso ?? new Date().toISOString();

    return this.runInTenantTransaction(
      wsId,
      async (tx) => {
        const res = await tx.query<{
          short_slug: string;
          workspace_id: string;
          key_id: string;
          target_commit_id: string | null;
          visibility: ShortLinkVisibility;
          expires_at: unknown;
          created_at: unknown;
        }>(
          `INSERT INTO public.twin_short_links (
             short_slug, workspace_id, key_id, target_commit_id, visibility, expires_at, created_at
           ) VALUES ($1, $2, $3, $4, $5, $6::timestamptz, $7::timestamptz)
           ON CONFLICT (short_slug) DO UPDATE
             SET target_commit_id = EXCLUDED.target_commit_id,
                 visibility = EXCLUDED.visibility,
                 expires_at = EXCLUDED.expires_at
           RETURNING *`,
          [
            shortSlug,
            wsId,
            keyId,
            input.targetCommitId ?? null,
            visibility,
            input.expiresAtIso ?? null,
            createdIso,
          ],
        );
        const row = res.rows[0];
        if (!row) {
          throw new Error(`Failed to upsert short link "${shortSlug}".`);
        }
        return {
          shortSlug: row.short_slug,
          workspaceId: row.workspace_id,
          keyId: row.key_id,
          targetCommitId: row.target_commit_id,
          visibility: row.visibility,
          expiresAtIso: toNullableIsoTimestamp(row.expires_at),
          createdAtIso: toIsoTimestampString(row.created_at),
        };
      },
      { actorRole: ctx.actorRole ?? 'owner' },
    );
  }

  async resolvePublicShortLink(shortSlug: string): Promise<TwinShortLinkRecord | null> {
    const slug = requireNonEmptyTrimmed(shortSlug, 'shortSlug');
    return this.runInTenantTransaction(
      null,
      async (tx) => {
        const res = await tx.query<{
          short_slug: string;
          workspace_id: string;
          key_id: string;
          target_commit_id: string | null;
          visibility: ShortLinkVisibility;
          expires_at: unknown;
          created_at: unknown;
        }>(`SELECT * FROM public.twin_short_links WHERE short_slug = $1 LIMIT 1`, [slug]);
        const row = res.rows[0];
        if (!row) return null;
        return {
          shortSlug: row.short_slug,
          workspaceId: row.workspace_id,
          keyId: row.key_id,
          targetCommitId: row.target_commit_id,
          visibility: row.visibility,
          expiresAtIso: toNullableIsoTimestamp(row.expires_at),
          createdAtIso: toIsoTimestampString(row.created_at),
        };
      },
      { publicShortLinkLookup: true, actorRole: 'viewer' },
    );
  }

  async issueAttestationSeal(
    ctx: TenantTransactionContext,
    input: IssueAttestationSealInput,
  ): Promise<AttestationSealRecord> {
    const wsId = requireNonEmptyTrimmed(ctx.workspaceId, 'workspaceId');
    const sealId = requireNonEmptyTrimmed(input.sealId, 'sealId');
    const keyId = requireNonEmptyTrimmed(input.keyId, 'keyId');
    const commitId = requireNonEmptyTrimmed(input.commitId, 'commitId');
    const declarantDisplayName = requireNonEmptyTrimmed(
      input.declarantDisplayName,
      'declarantDisplayName',
    );
    const technicalRegistryCode = requireNonEmptyTrimmed(
      input.technicalRegistryCode,
      'technicalRegistryCode',
    );
    const payloadSha256 = input.payloadSha256.trim().toLowerCase();
    if (!isSha256Hex64(payloadSha256)) {
      throw new RangeError('payloadSha256 must be a lowercase 64-hex SHA-256 digest.');
    }
    const verificationPath = requireNonEmptyTrimmed(input.verificationPath, 'verificationPath');
    const visibility: SealVisibility = input.visibility ?? 'public_verified';
    const provenance: SealSignatureProvenance = input.signatureProvenance ?? 'native_ed25519';
    const issuedIso = input.issuedAtIso ?? new Date().toISOString();

    return this.runInTenantTransaction(
      wsId,
      async (tx) => {
        const res = await tx.query<{
          seal_id: string;
          workspace_id: string;
          key_id: string;
          commit_id: string;
          claim_standard: 'ISO-14021-Self-Declared';
          declarant_display_name: string;
          technical_registry_code: string;
          payload_sha256: string;
          ed25519_signature_hex: string | null;
          ed25519_public_key_hex: string | null;
          signature_provenance: SealSignatureProvenance;
          verification_path: string;
          visibility: SealVisibility;
          issued_at: unknown;
        }>(
          `INSERT INTO public.attestation_seals (
             seal_id, workspace_id, key_id, commit_id, claim_standard,
             declarant_display_name, technical_registry_code, payload_sha256,
             ed25519_signature_hex, ed25519_public_key_hex, signature_provenance,
             verification_path, visibility, issued_at
           ) VALUES (
             $1, $2, $3, $4, 'ISO-14021-Self-Declared',
             $5, $6, $7,
             $8, $9, $10,
             $11, $12, $13::timestamptz
           )
           ON CONFLICT (seal_id) DO UPDATE
             SET ed25519_signature_hex = COALESCE(EXCLUDED.ed25519_signature_hex, public.attestation_seals.ed25519_signature_hex),
                 ed25519_public_key_hex = COALESCE(EXCLUDED.ed25519_public_key_hex, public.attestation_seals.ed25519_public_key_hex),
                 signature_provenance = EXCLUDED.signature_provenance,
                 visibility = EXCLUDED.visibility
           RETURNING *`,
          [
            sealId,
            wsId,
            keyId,
            commitId,
            declarantDisplayName,
            technicalRegistryCode,
            payloadSha256,
            input.ed25519SignatureHex ?? null,
            input.ed25519PublicKeyHex ?? null,
            provenance,
            verificationPath,
            visibility,
            issuedIso,
          ],
        );
        const row = res.rows[0];
        if (!row) {
          throw new Error(`Failed to issue attestation seal "${sealId}".`);
        }
        return {
          sealId: row.seal_id,
          workspaceId: row.workspace_id,
          keyId: row.key_id,
          commitId: row.commit_id,
          claimStandard: row.claim_standard,
          declarantDisplayName: row.declarant_display_name,
          technicalRegistryCode: row.technical_registry_code,
          payloadSha256: row.payload_sha256,
          ed25519SignatureHex: row.ed25519_signature_hex,
          ed25519PublicKeyHex: row.ed25519_public_key_hex,
          signatureProvenance: row.signature_provenance,
          verificationPath: row.verification_path,
          visibility: row.visibility,
          issuedAtIso: toIsoTimestampString(row.issued_at),
        };
      },
      { actorRole: ctx.actorRole ?? 'technical_responsible' },
    );
  }

  async verifyPublicSealByHash(payloadSha256: string): Promise<AttestationSealRecord | null> {
    const normalizedSha = payloadSha256.trim().toLowerCase();
    if (!isSha256Hex64(normalizedSha)) {
      return null;
    }
    return this.runInTenantTransaction(
      null,
      async (tx) => {
        const res = await tx.query<{
          seal_id: string;
          workspace_id: string;
          key_id: string;
          commit_id: string;
          claim_standard: 'ISO-14021-Self-Declared';
          declarant_display_name: string;
          technical_registry_code: string;
          payload_sha256: string;
          ed25519_signature_hex: string | null;
          ed25519_public_key_hex: string | null;
          signature_provenance: SealSignatureProvenance;
          verification_path: string;
          visibility: SealVisibility;
          issued_at: unknown;
        }>(`SELECT * FROM public.attestation_seals WHERE payload_sha256 = $1 LIMIT 1`, [
          normalizedSha,
        ]);
        const row = res.rows[0];
        if (!row) return null;
        return {
          sealId: row.seal_id,
          workspaceId: row.workspace_id,
          keyId: row.key_id,
          commitId: row.commit_id,
          claimStandard: row.claim_standard,
          declarantDisplayName: row.declarant_display_name,
          technicalRegistryCode: row.technical_registry_code,
          payloadSha256: row.payload_sha256,
          ed25519SignatureHex: row.ed25519_signature_hex,
          ed25519PublicKeyHex: row.ed25519_public_key_hex,
          signatureProvenance: row.signature_provenance,
          verificationPath: row.verification_path,
          visibility: row.visibility,
          issuedAtIso: toIsoTimestampString(row.issued_at),
        };
      },
      { publicSealLookup: true, actorRole: 'viewer' },
    );
  }

  async upsertLicenseEntitlement(
    ctx: TenantTransactionContext,
    input: UpsertLicenseEntitlementInput,
  ): Promise<LicenseEntitlementRecord> {
    const wsId = requireNonEmptyTrimmed(ctx.workspaceId, 'workspaceId');
    const entitlementId = requireNonEmptyTrimmed(input.entitlementId, 'entitlementId');
    const accountId = requireNonEmptyTrimmed(input.accountId, 'accountId');
    const skuCode = requireNonEmptyTrimmed(input.skuCode, 'skuCode');
    const updatedIso = input.updatedAtIso ?? new Date().toISOString();

    return this.runInTenantTransaction(
      wsId,
      async (tx) => {
        const res = await tx.query<{
          entitlement_id: string;
          workspace_id: string;
          account_id: string;
          sku_code: string;
          plan_tier: LicenseEntitlementRecord['planTier'];
          billing_interval: LicenseEntitlementRecord['billingInterval'];
          status: LicenseEntitlementRecord['status'];
          cloud_projects_limit: number | null;
          max_seats: number | null;
          current_period_start: unknown;
          current_period_end: unknown;
          updated_at: unknown;
        }>(
          `INSERT INTO public.licenses_entitlements (
             entitlement_id, workspace_id, account_id, sku_code, plan_tier,
             billing_interval, status, cloud_projects_limit, max_seats,
             current_period_start, current_period_end, updated_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz, $11::timestamptz, $12::timestamptz)
           ON CONFLICT (entitlement_id) DO UPDATE
             SET status = EXCLUDED.status,
                 cloud_projects_limit = EXCLUDED.cloud_projects_limit,
                 max_seats = EXCLUDED.max_seats,
                 current_period_start = EXCLUDED.current_period_start,
                 current_period_end = EXCLUDED.current_period_end,
                 updated_at = EXCLUDED.updated_at
           RETURNING *`,
          [
            entitlementId,
            wsId,
            accountId,
            skuCode,
            input.planTier,
            input.billingInterval,
            input.status,
            input.cloudProjectsLimit ?? null,
            input.maxSeats ?? null,
            input.currentPeriodStartIso ?? null,
            input.currentPeriodEndIso ?? null,
            updatedIso,
          ],
        );
        const row = res.rows[0];
        if (!row) {
          throw new Error(`Failed to upsert entitlement "${entitlementId}".`);
        }
        return {
          entitlementId: row.entitlement_id,
          workspaceId: row.workspace_id,
          accountId: row.account_id,
          skuCode: row.sku_code,
          planTier: row.plan_tier,
          billingInterval: row.billing_interval,
          status: row.status,
          cloudProjectsLimit:
            row.cloud_projects_limit === null ? null : Number(row.cloud_projects_limit),
          maxSeats: row.max_seats === null ? null : Number(row.max_seats),
          currentPeriodStartIso: toNullableIsoTimestamp(row.current_period_start),
          currentPeriodEndIso: toNullableIsoTimestamp(row.current_period_end),
          updatedAtIso: toIsoTimestampString(row.updated_at),
        };
      },
      { actorRole: ctx.actorRole ?? 'owner' },
    );
  }

  async recordBillingOrder(
    ctx: TenantTransactionContext,
    input: RecordBillingOrderInput,
  ): Promise<BillingOrderRecord> {
    const wsId = requireNonEmptyTrimmed(ctx.workspaceId, 'workspaceId');
    const orderId = requireNonEmptyTrimmed(input.orderId, 'orderId');
    const buyerAccountPseudonym = requireNonEmptyTrimmed(
      input.buyerAccountPseudonym,
      'buyerAccountPseudonym',
    );
    const providerPaymentId = requireNonEmptyTrimmed(input.providerPaymentId, 'providerPaymentId');
    const idempotencyKey = requireNonEmptyTrimmed(input.idempotencyKey, 'idempotencyKey');
    const skuCode = requireNonEmptyTrimmed(input.skuCode, 'skuCode');
    const amountCents = toExactBigInt(input.amountCents, 'amountCents');
    if (amountCents < 0n) {
      throw new RangeError('amountCents must be non-negative.');
    }
    const currency: BillingCurrencyCode = input.currency ?? 'BRL';
    const createdIso = input.createdAtIso ?? new Date().toISOString();

    return this.runInTenantTransaction(
      wsId,
      async (tx) => {
        const res = await tx.query<{
          order_id: string;
          workspace_id: string;
          buyer_account_pseudonym: string;
          provider: BillingProviderCode;
          provider_payment_id: string;
          provider_event_id: string | null;
          idempotency_key: string;
          sku_code: string;
          payment_method: BillingPaymentMethod;
          currency: BillingCurrencyCode;
          amount_cents: unknown;
          status: BillingOrderStatus;
          fiscal_retention_until: unknown;
          anonymized_tax_hash: string | null;
          fiscal_anonymized: unknown;
          created_at: unknown;
          updated_at: unknown;
        }>(
          `INSERT INTO public.billing_orders (
             order_id, workspace_id, buyer_account_pseudonym, provider,
             provider_payment_id, provider_event_id, idempotency_key,
             sku_code, payment_method, currency, amount_cents, status,
             fiscal_retention_until, anonymized_tax_hash, fiscal_anonymized,
             created_at, updated_at
           ) VALUES (
             $1, $2, $3, $4,
             $5, $6, $7,
             $8, $9, $10, $11::bigint, $12,
             $13::timestamptz, $14, $15,
             $16::timestamptz, $16::timestamptz
           )
           ON CONFLICT (idempotency_key) DO UPDATE
             SET status = EXCLUDED.status,
                 provider_event_id = COALESCE(EXCLUDED.provider_event_id, public.billing_orders.provider_event_id),
                 updated_at = CURRENT_TIMESTAMP
           RETURNING *`,
          [
            orderId,
            wsId,
            buyerAccountPseudonym,
            input.provider,
            providerPaymentId,
            input.providerEventId ?? null,
            idempotencyKey,
            skuCode,
            input.paymentMethod,
            currency,
            amountCents.toString(),
            input.status,
            input.fiscalRetentionUntilIso,
            input.anonymizedTaxHash ?? null,
            input.fiscalAnonymized ?? false,
            createdIso,
          ],
        );
        const row = res.rows[0];
        if (!row) {
          throw new Error(`Failed to record billing order "${orderId}".`);
        }
        return {
          orderId: row.order_id,
          workspaceId: row.workspace_id,
          buyerAccountPseudonym: row.buyer_account_pseudonym,
          provider: row.provider,
          providerPaymentId: row.provider_payment_id,
          providerEventId: row.provider_event_id,
          idempotencyKey: row.idempotency_key,
          skuCode: row.sku_code,
          paymentMethod: row.payment_method,
          currency: row.currency,
          amountCents: toExactBigInt(row.amount_cents, 'amount_cents'),
          status: row.status,
          fiscalRetentionUntilIso: toIsoTimestampString(row.fiscal_retention_until),
          anonymizedTaxHash: row.anonymized_tax_hash,
          fiscalAnonymized: parsePgBool(row.fiscal_anonymized),
          createdAtIso: toIsoTimestampString(row.created_at),
          updatedAtIso: toIsoTimestampString(row.updated_at),
        };
      },
      { actorRole: ctx.actorRole ?? 'owner' },
    );
  }

  async listBillingOrders(ctx: TenantTransactionContext): Promise<readonly BillingOrderRecord[]> {
    const wsId = requireNonEmptyTrimmed(ctx.workspaceId, 'workspaceId');
    return this.runInTenantTransaction(
      wsId,
      async (tx) => {
        const res = await tx.query<{
          order_id: string;
          workspace_id: string;
          buyer_account_pseudonym: string;
          provider: BillingProviderCode;
          provider_payment_id: string;
          provider_event_id: string | null;
          idempotency_key: string;
          sku_code: string;
          payment_method: BillingPaymentMethod;
          currency: BillingCurrencyCode;
          amount_cents: unknown;
          status: BillingOrderStatus;
          fiscal_retention_until: unknown;
          anonymized_tax_hash: string | null;
          fiscal_anonymized: unknown;
          created_at: unknown;
          updated_at: unknown;
        }>(`SELECT * FROM public.billing_orders ORDER BY created_at DESC, order_id ASC`);
        return res.rows.map((row) => ({
          orderId: row.order_id,
          workspaceId: row.workspace_id,
          buyerAccountPseudonym: row.buyer_account_pseudonym,
          provider: row.provider,
          providerPaymentId: row.provider_payment_id,
          providerEventId: row.provider_event_id,
          idempotencyKey: row.idempotency_key,
          skuCode: row.sku_code,
          paymentMethod: row.payment_method,
          currency: row.currency,
          amountCents: toExactBigInt(row.amount_cents, 'amount_cents'),
          status: row.status,
          fiscalRetentionUntilIso: toIsoTimestampString(row.fiscal_retention_until),
          anonymizedTaxHash: row.anonymized_tax_hash,
          fiscalAnonymized: parsePgBool(row.fiscal_anonymized),
          createdAtIso: toIsoTimestampString(row.created_at),
          updatedAtIso: toIsoTimestampString(row.updated_at),
        }));
      },
      { actorRole: ctx.actorRole ?? 'viewer' },
    );
  }

  async upsertRtCredential(
    ctx: TenantTransactionContext,
    input: UpsertRtCredentialInput,
  ): Promise<RtCredentialRecord> {
    const wsId = requireNonEmptyTrimmed(ctx.workspaceId, 'workspaceId');
    const credentialId = requireNonEmptyTrimmed(input.credentialId, 'credentialId');
    const accountPseudonym = requireNonEmptyTrimmed(input.accountPseudonym, 'accountPseudonym');
    const councilUf = input.councilUf.trim().toUpperCase();
    const registryNumberHash = input.registryNumberHash.trim().toLowerCase();
    const verificationStatus: RtVerificationStatus = input.verificationStatus ?? 'pending';
    const humanJudgmentEligible = input.humanJudgmentEligible ?? false;

    return this.runInTenantTransaction(
      wsId,
      async (tx) => {
        const res = await tx.query<{
          credential_id: string;
          workspace_id: string;
          account_pseudonym: string;
          council_type: TechnicalCouncilType;
          council_uf: string;
          registry_number_hash: string;
          art_trt_rrt_reference: string | null;
          verification_status: RtVerificationStatus;
          human_judgment_eligible: unknown;
          verified_at: unknown;
          expires_at: unknown;
          updated_at: unknown;
        }>(
          `INSERT INTO public.rt_credentials (
             credential_id, workspace_id, account_pseudonym, council_type, council_uf,
             registry_number_hash, art_trt_rrt_reference, verification_status,
             human_judgment_eligible, verified_at, expires_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz, $11::timestamptz)
           ON CONFLICT (credential_id) DO UPDATE
             SET art_trt_rrt_reference = EXCLUDED.art_trt_rrt_reference,
                 verification_status = EXCLUDED.verification_status,
                 human_judgment_eligible = EXCLUDED.human_judgment_eligible,
                 verified_at = EXCLUDED.verified_at,
                 expires_at = EXCLUDED.expires_at,
                 updated_at = CURRENT_TIMESTAMP
           RETURNING *`,
          [
            credentialId,
            wsId,
            accountPseudonym,
            input.councilType,
            councilUf,
            registryNumberHash,
            input.artTrtRrtReference ?? null,
            verificationStatus,
            humanJudgmentEligible,
            input.verifiedAtIso ?? null,
            input.expiresAtIso ?? null,
          ],
        );
        const row = res.rows[0];
        if (!row) {
          throw new Error(`Failed to upsert RT credential "${credentialId}".`);
        }
        return {
          credentialId: row.credential_id,
          workspaceId: row.workspace_id,
          accountPseudonym: row.account_pseudonym,
          councilType: row.council_type,
          councilUf: row.council_uf,
          registryNumberHash: row.registry_number_hash,
          artTrtRrtReference: row.art_trt_rrt_reference,
          verificationStatus: row.verification_status,
          humanJudgmentEligible: parsePgBool(row.human_judgment_eligible),
          verifiedAtIso: toNullableIsoTimestamp(row.verified_at),
          expiresAtIso: toNullableIsoTimestamp(row.expires_at),
          updatedAtIso: toIsoTimestampString(row.updated_at),
        };
      },
      { actorRole: ctx.actorRole ?? 'technical_responsible' },
    );
  }

  async listRtCredentials(ctx: TenantTransactionContext): Promise<readonly RtCredentialRecord[]> {
    const wsId = requireNonEmptyTrimmed(ctx.workspaceId, 'workspaceId');
    return this.runInTenantTransaction(
      wsId,
      async (tx) => {
        const res = await tx.query<{
          credential_id: string;
          workspace_id: string;
          account_pseudonym: string;
          council_type: TechnicalCouncilType;
          council_uf: string;
          registry_number_hash: string;
          art_trt_rrt_reference: string | null;
          verification_status: RtVerificationStatus;
          human_judgment_eligible: unknown;
          verified_at: unknown;
          expires_at: unknown;
          updated_at: unknown;
        }>(`SELECT * FROM public.rt_credentials ORDER BY updated_at DESC, credential_id ASC`);
        return res.rows.map((row) => ({
          credentialId: row.credential_id,
          workspaceId: row.workspace_id,
          accountPseudonym: row.account_pseudonym,
          councilType: row.council_type,
          councilUf: row.council_uf,
          registryNumberHash: row.registry_number_hash,
          artTrtRrtReference: row.art_trt_rrt_reference,
          verificationStatus: row.verification_status,
          humanJudgmentEligible: parsePgBool(row.human_judgment_eligible),
          verifiedAtIso: toNullableIsoTimestamp(row.verified_at),
          expiresAtIso: toNullableIsoTimestamp(row.expires_at),
          updatedAtIso: toIsoTimestampString(row.updated_at),
        }));
      },
      { actorRole: ctx.actorRole ?? 'viewer' },
    );
  }

  async appendConsentRecord(
    ctx: TenantTransactionContext,
    input: AppendConsentInput,
  ): Promise<ConsentLedgerRecord> {
    const wsId = requireNonEmptyTrimmed(ctx.workspaceId, 'workspaceId');
    const consentId = requireNonEmptyTrimmed(input.consentId, 'consentId');
    const subjectPseudonym = requireNonEmptyTrimmed(input.subjectPseudonym, 'subjectPseudonym');
    const policyVersion = requireNonEmptyTrimmed(input.policyVersion, 'policyVersion');
    const recordedIso = input.recordedAtIso ?? new Date().toISOString();

    return this.runInTenantTransaction(
      wsId,
      async (tx) => {
        const existing = await tx.query<{
          consent_id: string;
          workspace_id: string;
          subject_pseudonym: string;
          consent_category: ConsentCategoryCode;
          policy_version: string;
          policy_digest_sha256: string;
          decision: ConsentDecision;
          ip_hash_sha256: string;
          user_agent_hash_sha256: string;
          recorded_at: unknown;
        }>(`SELECT * FROM public.consent_ledger WHERE consent_id = $1 LIMIT 1`, [consentId]);

        let row = existing.rows[0];
        if (!row) {
          const res = await tx.query<{
            consent_id: string;
            workspace_id: string;
            subject_pseudonym: string;
            consent_category: ConsentCategoryCode;
            policy_version: string;
            policy_digest_sha256: string;
            decision: ConsentDecision;
            ip_hash_sha256: string;
            user_agent_hash_sha256: string;
            recorded_at: unknown;
          }>(
            `INSERT INTO public.consent_ledger (
               consent_id, workspace_id, subject_pseudonym, consent_category,
               policy_version, policy_digest_sha256, decision,
               ip_hash_sha256, user_agent_hash_sha256, recorded_at
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz)
             RETURNING *`,
            [
              consentId,
              wsId,
              subjectPseudonym,
              input.consentCategory,
              policyVersion,
              input.policyDigestSha256.trim().toLowerCase(),
              input.decision,
              input.ipHashSha256.trim().toLowerCase(),
              input.userAgentHashSha256.trim().toLowerCase(),
              recordedIso,
            ],
          );
          row = res.rows[0];
        }
        if (!row) {
          throw new Error(`Failed to append consent record "${consentId}".`);
        }
        return {
          consentId: row.consent_id,
          workspaceId: row.workspace_id,
          subjectPseudonym: row.subject_pseudonym,
          consentCategory: row.consent_category,
          policyVersion: row.policy_version,
          policyDigestSha256: row.policy_digest_sha256,
          decision: row.decision,
          ipHashSha256: row.ip_hash_sha256,
          userAgentHashSha256: row.user_agent_hash_sha256,
          recordedAtIso: toIsoTimestampString(row.recorded_at),
        };
      },
      { actorRole: ctx.actorRole ?? 'owner' },
    );
  }

  async listConsentRecords(
    ctx: TenantTransactionContext,
    subjectPseudonym?: string,
  ): Promise<readonly ConsentLedgerRecord[]> {
    const wsId = requireNonEmptyTrimmed(ctx.workspaceId, 'workspaceId');
    return this.runInTenantTransaction(
      wsId,
      async (tx) => {
        const res = subjectPseudonym
          ? await tx.query<{
              consent_id: string;
              workspace_id: string;
              subject_pseudonym: string;
              consent_category: ConsentCategoryCode;
              policy_version: string;
              policy_digest_sha256: string;
              decision: ConsentDecision;
              ip_hash_sha256: string;
              user_agent_hash_sha256: string;
              recorded_at: unknown;
            }>(
              `SELECT * FROM public.consent_ledger WHERE subject_pseudonym = $1 ORDER BY recorded_at ASC, consent_id ASC`,
              [subjectPseudonym],
            )
          : await tx.query<{
              consent_id: string;
              workspace_id: string;
              subject_pseudonym: string;
              consent_category: ConsentCategoryCode;
              policy_version: string;
              policy_digest_sha256: string;
              decision: ConsentDecision;
              ip_hash_sha256: string;
              user_agent_hash_sha256: string;
              recorded_at: unknown;
            }>(`SELECT * FROM public.consent_ledger ORDER BY recorded_at ASC, consent_id ASC`);

        return res.rows.map((row) => ({
          consentId: row.consent_id,
          workspaceId: row.workspace_id,
          subjectPseudonym: row.subject_pseudonym,
          consentCategory: row.consent_category,
          policyVersion: row.policy_version,
          policyDigestSha256: row.policy_digest_sha256,
          decision: row.decision,
          ipHashSha256: row.ip_hash_sha256,
          userAgentHashSha256: row.user_agent_hash_sha256,
          recordedAtIso: toIsoTimestampString(row.recorded_at),
        }));
      },
      { actorRole: ctx.actorRole ?? 'viewer' },
    );
  }

  async issueCourseDeclaration(
    ctx: TenantTransactionContext,
    input: IssueCourseDeclarationInput,
  ): Promise<CourseDeclarationRecord> {
    const wsId = requireNonEmptyTrimmed(ctx.workspaceId, 'workspaceId');
    const declarationId = requireNonEmptyTrimmed(input.declarationId, 'declarationId');
    const learnerPseudonym = requireNonEmptyTrimmed(input.learnerPseudonym, 'learnerPseudonym');
    const verificationCode = requireNonEmptyTrimmed(input.verificationCode, 'verificationCode');
    const completionDigestSha256 = input.completionDigestSha256.trim().toLowerCase();
    const visibility: SealVisibility = input.visibility ?? 'public_verified';
    const issuedIso = input.issuedAtIso ?? new Date().toISOString();

    return this.runInTenantTransaction(
      wsId,
      async (tx) => {
        const res = await tx.query<{
          declaration_id: string;
          workspace_id: string;
          learner_pseudonym: string;
          course_sku_code: CourseSkuCode;
          verification_code: string;
          completion_digest_sha256: string;
          workload_hours: number;
          visibility: SealVisibility;
          issued_at: unknown;
          revoked_at: unknown;
        }>(
          `INSERT INTO public.course_declarations (
             declaration_id, workspace_id, learner_pseudonym, course_sku_code,
             verification_code, completion_digest_sha256, workload_hours,
             visibility, issued_at, revoked_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::timestamptz, $10::timestamptz)
           ON CONFLICT (declaration_id) DO UPDATE
             SET visibility = EXCLUDED.visibility,
                 revoked_at = EXCLUDED.revoked_at
           RETURNING *`,
          [
            declarationId,
            wsId,
            learnerPseudonym,
            input.courseSkuCode,
            verificationCode,
            completionDigestSha256,
            input.workloadHours,
            visibility,
            issuedIso,
            input.revokedAtIso ?? null,
          ],
        );
        const row = res.rows[0];
        if (!row) {
          throw new Error(`Failed to issue course declaration "${declarationId}".`);
        }
        return {
          declarationId: row.declaration_id,
          workspaceId: row.workspace_id,
          learnerPseudonym: row.learner_pseudonym,
          courseSkuCode: row.course_sku_code,
          verificationCode: row.verification_code,
          completionDigestSha256: row.completion_digest_sha256,
          workloadHours: Number(row.workload_hours),
          visibility: row.visibility,
          issuedAtIso: toIsoTimestampString(row.issued_at),
          revokedAtIso: toNullableIsoTimestamp(row.revoked_at),
        };
      },
      { actorRole: ctx.actorRole ?? 'owner' },
    );
  }

  async verifyPublicCourseDeclaration(
    verificationCode: string,
  ): Promise<CourseDeclarationRecord | null> {
    const code = requireNonEmptyTrimmed(verificationCode, 'verificationCode');
    return this.runInTenantTransaction(
      null,
      async (tx) => {
        const res = await tx.query<{
          declaration_id: string;
          workspace_id: string;
          learner_pseudonym: string;
          course_sku_code: CourseSkuCode;
          verification_code: string;
          completion_digest_sha256: string;
          workload_hours: number;
          visibility: SealVisibility;
          issued_at: unknown;
          revoked_at: unknown;
        }>(`SELECT * FROM public.course_declarations WHERE verification_code = $1 LIMIT 1`, [code]);
        const row = res.rows[0];
        if (!row) return null;
        return {
          declarationId: row.declaration_id,
          workspaceId: row.workspace_id,
          learnerPseudonym: row.learner_pseudonym,
          courseSkuCode: row.course_sku_code,
          verificationCode: row.verification_code,
          completionDigestSha256: row.completion_digest_sha256,
          workloadHours: Number(row.workload_hours),
          visibility: row.visibility,
          issuedAtIso: toIsoTimestampString(row.issued_at),
          revokedAtIso: toNullableIsoTimestamp(row.revoked_at),
        };
      },
      { publicCourseVerify: true, actorRole: 'viewer' },
    );
  }

  async appendAuditChainEvent(
    ctx: TenantTransactionContext,
    input: AppendAuditChainInput,
  ): Promise<AuditHashChainRecord> {
    const wsId = requireNonEmptyTrimmed(ctx.workspaceId, 'workspaceId');
    const eventId = requireNonEmptyTrimmed(input.eventId, 'eventId');
    const actorPseudonym = requireNonEmptyTrimmed(input.actorPseudonym, 'actorPseudonym');
    const eventType = requireNonEmptyTrimmed(input.eventType, 'eventType');
    const resourceTable = requireNonEmptyTrimmed(input.resourceTable, 'resourceTable');
    const resourceId = requireNonEmptyTrimmed(input.resourceId, 'resourceId');
    const payloadDigestSha256 = input.payloadDigestSha256.trim().toLowerCase();
    const recordedIso = input.recordedAtIso ?? new Date().toISOString();

    return this.runInTenantTransaction(
      wsId,
      async (tx) => {
        const existing = await tx.query<{
          event_id: string;
          workspace_id: string;
          sequence_no: unknown;
          actor_pseudonym: string;
          event_type: string;
          resource_table: string;
          resource_id: string;
          payload_digest_sha256: string;
          prev_entry_sha256: string;
          entry_sha256: string;
          crypto_shred_key_id: string | null;
          recorded_at: unknown;
        }>(`SELECT * FROM public.audit_hash_chain WHERE event_id = $1 LIMIT 1`, [eventId]);

        const found = existing.rows[0];
        if (found) {
          return {
            eventId: found.event_id,
            workspaceId: found.workspace_id,
            sequenceNo: toExactBigInt(found.sequence_no, 'sequence_no'),
            actorPseudonym: found.actor_pseudonym,
            eventType: found.event_type,
            resourceTable: found.resource_table,
            resourceId: found.resource_id,
            payloadDigestSha256: found.payload_digest_sha256,
            prevEntrySha256: found.prev_entry_sha256,
            entrySha256: found.entry_sha256,
            cryptoShredKeyId: found.crypto_shred_key_id,
            recordedAtIso: toIsoTimestampString(found.recorded_at),
          };
        }

        const headRes = await tx.query<{
          sequence_no: unknown;
          entry_sha256: string;
        }>(
          `SELECT sequence_no, entry_sha256
           FROM public.audit_hash_chain
           WHERE workspace_id = $1
           ORDER BY sequence_no DESC
           LIMIT 1`,
          [wsId],
        );

        const prevHead = headRes.rows[0];
        const nextSeq = prevHead ? toExactBigInt(prevHead.sequence_no, 'sequence_no') + 1n : 1n;
        const prevSha = prevHead ? prevHead.entry_sha256 : GENESIS_SHA256_HEX;
        const entrySha = await sha256HexFromCanonicalJson({
          actorPseudonym,
          eventId,
          eventType,
          payloadDigestSha256,
          prevEntrySha256: prevSha,
          recordedAtIso: recordedIso,
          resourceId,
          resourceTable,
          sequenceNo: nextSeq.toString(),
          workspaceId: wsId,
        });

        const insRes = await tx.query<{
          event_id: string;
          workspace_id: string;
          sequence_no: unknown;
          actor_pseudonym: string;
          event_type: string;
          resource_table: string;
          resource_id: string;
          payload_digest_sha256: string;
          prev_entry_sha256: string;
          entry_sha256: string;
          crypto_shred_key_id: string | null;
          recorded_at: unknown;
        }>(
          `INSERT INTO public.audit_hash_chain (
             event_id, workspace_id, sequence_no, actor_pseudonym, event_type,
             resource_table, resource_id, payload_digest_sha256, prev_entry_sha256,
             entry_sha256, crypto_shred_key_id, recorded_at
           ) VALUES ($1, $2, $3::bigint, $4, $5, $6, $7, $8, $9, $10, $11, $12::timestamptz)
           RETURNING *`,
          [
            eventId,
            wsId,
            nextSeq.toString(),
            actorPseudonym,
            eventType,
            resourceTable,
            resourceId,
            payloadDigestSha256,
            prevSha,
            entrySha,
            input.cryptoShredKeyId ?? null,
            recordedIso,
          ],
        );
        const row = insRes.rows[0];
        if (!row) {
          throw new Error(`Failed to append audit chain event "${eventId}".`);
        }
        return {
          eventId: row.event_id,
          workspaceId: row.workspace_id,
          sequenceNo: toExactBigInt(row.sequence_no, 'sequence_no'),
          actorPseudonym: row.actor_pseudonym,
          eventType: row.event_type,
          resourceTable: row.resource_table,
          resourceId: row.resource_id,
          payloadDigestSha256: row.payload_digest_sha256,
          prevEntrySha256: row.prev_entry_sha256,
          entrySha256: row.entry_sha256,
          cryptoShredKeyId: row.crypto_shred_key_id,
          recordedAtIso: toIsoTimestampString(row.recorded_at),
        };
      },
      { actorRole: ctx.actorRole ?? 'owner' },
    );
  }

  async upsertStorageObject(
    ctx: TenantTransactionContext,
    input: UpsertStorageObjectInput,
  ): Promise<StorageObjectMetadataRecord> {
    const wsId = requireNonEmptyTrimmed(ctx.workspaceId, 'workspaceId');
    const objectId = requireNonEmptyTrimmed(input.id, 'id');
    const bucketId = requireNonEmptyTrimmed(input.bucketId, 'bucketId');
    const name = requireNonEmptyTrimmed(input.name, 'name');
    const sizeBytes = toExactBigInt(input.sizeBytes, 'sizeBytes');
    if (sizeBytes < 0n || sizeBytes > BigInt(TWIN_ATTACHMENTS_MAX_BYTES)) {
      throw new RangeError(
        `Storage object "${name}" size (${sizeBytes.toString()} B) exceeds ceiling ${TWIN_ATTACHMENTS_MAX_BYTES} B.`,
      );
    }

    return this.runInTenantTransaction(
      wsId,
      async (tx) => {
        const res = await tx.query<{
          id: string;
          bucket_id: string;
          name: string;
          size_bytes: unknown;
          mime_type: string;
          checksum_sha256: string | null;
        }>(
          `INSERT INTO storage.objects (
             id, bucket_id, name, size_bytes, mime_type, checksum_sha256
           ) VALUES ($1, $2, $3, $4::bigint, $5, $6)
           ON CONFLICT (id) DO UPDATE
             SET name = EXCLUDED.name,
                 size_bytes = EXCLUDED.size_bytes,
                 mime_type = EXCLUDED.mime_type,
                 checksum_sha256 = EXCLUDED.checksum_sha256
           RETURNING id, bucket_id, name, size_bytes, mime_type, checksum_sha256`,
          [
            objectId,
            bucketId,
            name,
            sizeBytes.toString(),
            input.mimeType.trim() || 'application/octet-stream',
            input.checksumSha256 ?? null,
          ],
        );
        const row = res.rows[0];
        if (!row) {
          throw new Error(`Failed to upsert storage object "${objectId}".`);
        }
        return {
          id: row.id,
          bucketId: row.bucket_id,
          name: row.name,
          sizeBytes: toExactBigInt(row.size_bytes, 'size_bytes'),
          mimeType: row.mime_type,
          checksumSha256: row.checksum_sha256,
        };
      },
      { actorRole: ctx.actorRole ?? 'owner' },
    );
  }

  async listWorkspaceStorageObjects(
    ctx: TenantTransactionContext,
    bucketId?: string,
  ): Promise<readonly StorageObjectMetadataRecord[]> {
    const wsId = requireNonEmptyTrimmed(ctx.workspaceId, 'workspaceId');
    return this.runInTenantTransaction(
      wsId,
      async (tx) => {
        const res = bucketId
          ? await tx.query<{
              id: string;
              bucket_id: string;
              name: string;
              size_bytes: unknown;
              mime_type: string;
              checksum_sha256: string | null;
            }>(
              `SELECT id, bucket_id, name, size_bytes, mime_type, checksum_sha256
               FROM storage.objects
               WHERE bucket_id = $1
               ORDER BY name ASC`,
              [bucketId],
            )
          : await tx.query<{
              id: string;
              bucket_id: string;
              name: string;
              size_bytes: unknown;
              mime_type: string;
              checksum_sha256: string | null;
            }>(
              `SELECT id, bucket_id, name, size_bytes, mime_type, checksum_sha256
               FROM storage.objects
               ORDER BY bucket_id ASC, name ASC`,
            );

        return res.rows.map((row) => ({
          id: row.id,
          bucketId: row.bucket_id,
          name: row.name,
          sizeBytes: toExactBigInt(row.size_bytes, 'size_bytes'),
          mimeType: row.mime_type,
          checksumSha256: row.checksum_sha256,
        }));
      },
      { actorRole: ctx.actorRole ?? 'viewer' },
    );
  }
}
