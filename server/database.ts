// AGPL-3.0-only — Clean-room Dual PostgreSQL Repository Layer (Supabase Cloud PG 16 Pool + Local PGlite) with FORCE RLS (AT-097 / AT-182).

import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import type { SelfDeclarationSeal, TwinProjectSnapshot, VerticalDomainId } from '../src/contracts/types.ts';
import type { PersistedServerlessTelemetryEvent } from '../src/domain/zeroPiiTelemetryAndFunnelEngine.ts';

const SCHEMA_SQL_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../db/schema.sql');

export const DEFAULT_LOCAL_ORGANIZATION_ID = 'org-local-default';

export function resolveSupabaseProjectId(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  return (env['ECBYTS_SUPABASE_PROJECT_ID'] ?? '').trim();
}

export function resolveSupabaseProjectUrl(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  const explicitUrl = (env['ECBYTS_SUPABASE_PROJECT_URL'] ?? '').trim().replace(/\/+$/, '');
  if (explicitUrl.length > 0) {
    return explicitUrl;
  }
  const projectId = resolveSupabaseProjectId(env);
  return projectId.length > 0 ? `https://${projectId}.supabase.co` : '';
}

export const SUPABASE_BRBASE_CLEAN_PROJECT_ID: string = resolveSupabaseProjectId(process.env);
export const SUPABASE_BRBASE_CLEAN_PROJECT_URL: string = resolveSupabaseProjectUrl(process.env);

export const TENANT_SCOPED_TABLES = [
  'organizations',
  'organization_members',
  'twin_projects',
  'project_revisions',
  'self_declaration_seals',
  'credit_ledger_entries',
  'course_progress',
  'consulting_intakes',
  'lgpd_audit_log',
  'api_tokens',
] as const;

export interface ConsultingIntakeInput {
  readonly requesterName: string;
  readonly requesterEmail: string;
  readonly organizationName: string;
  readonly teamSize: '1-10' | '11-50' | '51-250' | '250+';
  readonly scope: 'corporate_ai_course' | 'digital_twin_rollout' | 'normative_modeling' | 'enterprise_integration';
  readonly verticals: readonly VerticalDomainId[];
  readonly notes?: string;
}

export interface McpIdempotencyReply {
  readonly status: number;
  readonly bodyText: string;
}

export interface PersistedServerlessBillingOrder {
  readonly checkoutSessionId: string;
  readonly provider: 'stripe' | 'mercado_pago';
  readonly environmentMode: 'homolog' | 'production' | 'local_sandbox';
  readonly itemCode: string;
  readonly category: 'plan' | 'course' | 'seal' | 'community_support';
  readonly labelPtBr: string;
  readonly amountCents: number;
  readonly currency: 'BRL' | 'USD' | 'EUR';
  readonly customerEmail: string;
  readonly authenticatedBuyerEmail?: string | null;
  readonly guestCheckout?: boolean;
  readonly paidAtIso?: string | null;
  readonly organizationId: string;
  readonly idempotencyKey: string;
  readonly checkoutUrl: string | null;
  readonly status: 'pending' | 'paid' | 'refunded' | 'chargeback_hold' | 'failed';
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
  readonly lastWebhookEventId: string | null;
  readonly taxDocument?: string | null;
  readonly taxDocumentType?: 'CPF' | 'CNPJ' | null;
  readonly utm?: Readonly<Record<string, string>> | null;
  readonly consumedSealSha256?: string | null;
  readonly paymentMode?: 'subscription' | 'pix_one_time' | 'card_one_time';
  readonly stripeSubscriptionId?: string | null;
  readonly stripeCustomerId?: string | null;
  readonly subscriptionStatus?: 'active' | 'past_due' | 'canceled' | 'ended';
  readonly subscriptionCanceledAtIso?: string | null;
  readonly lastPaidInvoiceId?: string | null;
  readonly paidInvoiceIds?: readonly string[];
  readonly partialRefundCents?: number;
  readonly recipientHandle?: string | null;
  readonly supportNote?: string | null;
}

export interface PersistedServerlessSupportTicket {
  readonly ticketId: string;
  readonly organizationId: string;
  readonly requesterEmail: string | null;
  readonly summary: string;
  readonly activeRoute: string;
  readonly activeSectorId: string;
  readonly buildHash: string;
  readonly locale: string;
  readonly ticketJson: Record<string, unknown>;
  readonly createdAtIso: string;
}

export interface PersistedServerlessNfseDraft {
  readonly draftId: string;
  readonly checkoutSessionId: string;
  readonly organizationId: string;
  readonly customerEmail: string;
  readonly taxDocument: string;
  readonly taxDocumentType: 'CPF' | 'CNPJ';
  readonly itemCode: string;
  readonly amountCents: number;
  readonly currency: 'BRL';
  readonly status:
    | 'DRAFT_VALIDATED'
    | 'QUEUED_FOR_DISPATCH'
    | 'PENDING_TAX_DOC'
    | 'SUBMITTED_TO_PREFEITURA'
    | 'AUTHORIZED'
    | 'REJECTED'
    | 'CANCELLED';
  readonly payloadJson: Record<string, unknown>;
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
}

export type ServerlessNfseDraftInput = PersistedServerlessNfseDraft;

export interface PersistedServerlessUserAccount {
  readonly email: string;
  readonly accountId: string;
  readonly organizationId: string;
  readonly passwordSalt: string;
  readonly passwordHash: string;
  readonly role: string;
  readonly createdAtIso: string;
}

export interface PersistedServerlessUserSession {
  readonly sessionId: string;
  readonly familyId: string;
  readonly email: string;
  readonly organizationId: string;
  readonly role: string;
  readonly refreshTokenHash: string;
  readonly deviceLabel: string;
  readonly ipHint: string;
  readonly createdAtIso: string;
  readonly lastSeenIso: string;
  readonly expiresAtIso: string;
  readonly familyAbsoluteExpiresAtIso: string;
  readonly rotatedAtIso: string | null;
  readonly revokedAtIso: string | null;
  readonly revokedReason: string | null;
  readonly mfaVerifiedAtIso: string | null;
}

export interface PersistedServerlessMfaEnrollment {
  readonly email: string;
  readonly organizationId: string;
  readonly mfaSecretBase32: string;
  readonly mfaLastAcceptedStep?: number;
}

export interface PersistedServerlessWebhookReplay {
  readonly status: number;
  readonly payload: Record<string, unknown>;
}

export type ServerlessWebhookClaimOutcome =
  | { readonly outcome: 'claimed' }
  | { readonly outcome: 'in_progress' }
  | {
      readonly outcome: 'replay';
      readonly status: number;
      readonly payload: Record<string, unknown>;
    };

export interface PersistedPendingWebhookReconciliation {
  readonly dedupeKey: string;
  readonly provider: 'stripe' | 'mercado_pago';
  readonly eventId: string;
  readonly payload: Record<string, unknown>;
  readonly processedAtIso: string;
}

export interface ServerlessTelemetryAggregateRow {
  readonly eventCategory: 'client_js_error' | 'api_5xx_error' | 'paid_funnel_step';
  readonly eventCode: string;
  readonly utmSource: string | null;
  readonly count: number;
}

export interface ServerlessTelemetryWindowSummary {
  readonly totalEventsCount: number;
  readonly rows: readonly ServerlessTelemetryAggregateRow[];
  readonly latestEventAtIso: string | null;
}

export type ProfessionalProfileRoleId = 'MODELER' | 'RT' | 'RL' | 'AUDITOR';
export type ProfessionalCouncilScheme = 'CREA' | 'CRQ' | 'CFT' | 'CAU' | 'CRBIO' | 'NONE';

export interface PersistedProfessionalProfile {
  readonly organizationId: string;
  readonly email: string;
  readonly displayName: string;
  readonly roleId: ProfessionalProfileRoleId;
  readonly councilScheme: ProfessionalCouncilScheme;
  readonly registryCode: string;
  readonly defaultArtRef: string;
  readonly uf?: string;
  readonly specialty?: string;
  readonly updatedAtIso: string;
}

export interface PersistedProjectCollaboratorInvite {
  readonly inviteTokenSha256: string;
  readonly organizationId: string;
  readonly projectId: string;
  readonly projectTitle: string;
  readonly ownerEmail: string;
  readonly inviteeEmail: string;
  readonly roleId: string;
  readonly status: 'pending' | 'accepted' | 'revoked';
  readonly snapshot: TwinProjectSnapshot | null;
  readonly createdAtIso: string;
  readonly acceptedAtIso: string | null;
}

export interface CreateProjectInviteInput {
  readonly inviteTokenSha256: string;
  readonly organizationId: string;
  readonly projectId: string;
  readonly projectTitle: string;
  readonly ownerEmail: string;
  readonly inviteeEmail: string;
  readonly roleId: string;
  readonly status?: 'pending' | 'accepted';
  readonly snapshot?: TwinProjectSnapshot | null;
  readonly createdAtIso?: string;
}

export interface PersistedProjectCollaborationMessage {
  readonly messageId: string;
  readonly organizationId: string;
  readonly projectId: string;
  readonly authorEmail: string;
  readonly messageJson: Record<string, unknown>;
  readonly createdAtIso: string;
}

export interface AppendProjectCollaborationMessageInput {
  readonly messageId: string;
  readonly organizationId: string;
  readonly projectId: string;
  readonly authorEmail: string;
  readonly messageJson: Record<string, unknown>;
  readonly createdAtIso?: string;
}

export interface PersistedServerShortLinkRecord {
  readonly code: string;
  readonly organizationId: string;
  readonly projectId: string | null;
  readonly snapshotSha256: string;
  readonly title: string;
  readonly branch: string;
  readonly tag?: string;
  readonly scope: 'readonly_3d_viewer' | 'readonly_audit_bundle' | 'readonly_verify_seal';
  readonly createdAtIso: string;
  readonly expiresAtIso?: string;
  readonly revoked: boolean;
  readonly recordDigestSha256: string;
  readonly snapshot: TwinProjectSnapshot | null;
}

export interface SaveServerShortLinkInput {
  readonly code: string;
  readonly organizationId: string;
  readonly ownerEmail?: string | null;
  readonly projectId?: string | null;
  readonly snapshotSha256: string;
  readonly title: string;
  readonly branch: string;
  readonly tag?: string;
  readonly scope?: 'readonly_3d_viewer' | 'readonly_audit_bundle' | 'readonly_verify_seal';
  readonly createdAtIso: string;
  readonly expiresAtIso?: string;
  readonly recordDigestSha256: string;
  readonly snapshot?: TwinProjectSnapshot | null;
}

export interface LiveForceRlsTableAudit {
  readonly tableName: string;
  readonly rowSecurity: boolean;
  readonly forceRowSecurity: boolean;
}

export interface LiveForceRlsAuditSummary {
  readonly totalTables: number;
  readonly forceRlsEnabledCount: number;
  readonly tables: readonly LiveForceRlsTableAudit[];
}

export type ZeroDatabaseBackendMode = 'cloud_postgres' | 'local_pglite';

interface TenantTxOptions {
  readonly publicSealLookup?: boolean;
  readonly idempotencyLookup?: boolean;
  readonly reconciliationWorker?: boolean;
  readonly authSessionLookup?: boolean;
  readonly collabInviteLookup?: boolean;
  readonly ensureOrg?: boolean;
}

interface QueryExecutor {
  query<T = Record<string, unknown>>(query: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

interface InternalSqlDriver {
  readonly mode: ZeroDatabaseBackendMode;
  readonly runtimeSchema: 'public' | 'ecbyts_runtime';
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
  transaction<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export function resolveCloudDatabaseUrl(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string | null {
  const candidates = [
    env['DATABASE_URL'],
    env['POSTGRES_URL'],
    env['POSTGRES_URL_NON_POOLING'],
    env['SUPABASE_DB_URL'],
  ];
  for (const raw of candidates) {
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (
        trimmed.length > 0 &&
        !trimmed.startsWith('<REQUIRED_') &&
        (trimmed.startsWith('postgres://') || trimmed.startsWith('postgresql://'))
      ) {
        return trimmed;
      }
    }
  }
  return null;
}

function isLocalPostgresConnectionString(connStr: string): boolean {
  try {
    const parsed = new URL(connStr);
    const host = parsed.hostname.toLowerCase();
    return host === '127.0.0.1' || host === 'localhost' || host === '::1';
  } catch {
    return false;
  }
}

export function normalizeCloudPostgresConnectionUrl(
  connStr: string,
  allowSelfSigned: boolean,
): string {
  if (!allowSelfSigned) {
    return connStr;
  }
  try {
    const parsed = new URL(connStr);
    const sslMode = (parsed.searchParams.get('sslmode') ?? '').trim().toLowerCase();
    if (sslMode === 'require' || sslMode === 'prefer' || sslMode === 'verify-ca') {
      parsed.searchParams.delete('sslmode');
      return parsed.toString();
    }
    return connStr;
  } catch {
    return connStr;
  }
}

function normalizeOrganizationId(organizationId: string): string {
  const trimmed = organizationId.trim();
  if (trimmed.length === 0) {
    throw new Error('organizationId must be a non-empty string');
  }
  return trimmed;
}

function deriveOrganizationSlug(organizationId: string): string {
  if (organizationId === DEFAULT_LOCAL_ORGANIZATION_ID) {
    return 'local-default';
  }
  if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(organizationId)) {
    return organizationId;
  }
  const sanitized = organizationId
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const suffix = createHash('sha256').update(organizationId, 'utf8').digest('hex').slice(0, 8);
  return sanitized.length > 0 ? `${sanitized}-${suffix}` : `org-${suffix}`;
}

async function upsertOrganizationRow(
  executor: QueryExecutor,
  organizationId: string,
  displayName?: string,
): Promise<void> {
  const slug = deriveOrganizationSlug(organizationId);
  const resolvedName =
    displayName && displayName.trim().length > 0
      ? displayName.trim()
      : organizationId === DEFAULT_LOCAL_ORGANIZATION_ID
        ? 'Organização Local Padrão'
        : organizationId;
  await executor.query(
    `INSERT INTO organizations (organization_id, slug, display_name)
     VALUES ($1, $2, $3)
     ON CONFLICT (organization_id) DO NOTHING`,
    [organizationId, slug, resolvedName],
  );
}

function parsePgBool(value: unknown): boolean {
  return value === true || value === 't' || value === 'true';
}

function createPGliteDriver(pgInstance: PGlite): InternalSqlDriver {
  return {
    mode: 'local_pglite',
    runtimeSchema: 'public',
    async query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }> {
      const res = await pgInstance.query<T>(sql, params);
      return { rows: res.rows };
    },
    async transaction<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T> {
      return pgInstance.transaction(async (tx) =>
        fn({
          async query<TRow = Record<string, unknown>>(
            sql: string,
            params?: unknown[],
          ): Promise<{ rows: TRow[] }> {
            const res = await tx.query<TRow>(sql, params);
            return { rows: res.rows };
          },
        }),
      );
    },
    async close(): Promise<void> {
      await pgInstance.close();
    },
  };
}

function createPgPoolDriver(
  pool: pg.Pool,
  runtimeSchema: 'public' | 'ecbyts_runtime' = 'ecbyts_runtime',
  ownsPool = true,
): InternalSqlDriver {
  return {
    mode: 'cloud_postgres',
    runtimeSchema,
    async query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }> {
      const res = await pool.query(sql, params);
      return { rows: res.rows as T[] };
    },
    async transaction<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T> {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(
          runtimeSchema === 'ecbyts_runtime'
            ? 'SET LOCAL search_path = ecbyts_runtime, public'
            : 'SET LOCAL search_path = public',
        );
        const out = await fn({
          async query<TRow = Record<string, unknown>>(
            sql: string,
            params?: unknown[],
          ): Promise<{ rows: TRow[] }> {
            const res = await client.query(sql, params);
            return { rows: res.rows as TRow[] };
          },
        });
        await client.query('COMMIT');
        return out;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    },
    async close(): Promise<void> {
      if (ownsPool) {
        await pool.end();
      }
    },
  };
}

export class ZeroDatabase {
  readonly #driver: InternalSqlDriver;
  #serverlessSchemaInitPromise: Promise<void> | null = null;
  #sealExtendedColsInitPromise: Promise<void> | null = null;

  private constructor(driver: InternalSqlDriver) {
    this.#driver = driver;
  }

  get backendMode(): ZeroDatabaseBackendMode {
    return this.#driver.mode;
  }

  async #ensureSealExtendedColumns(): Promise<void> {
    if (this.#driver.mode === 'local_pglite') {
      return;
    }
    if (this.#sealExtendedColsInitPromise !== null) {
      return this.#sealExtendedColsInitPromise;
    }
    this.#sealExtendedColsInitPromise = (async () => {
      const schema = this.#driver.runtimeSchema;
      await this.#driver.query(
        `ALTER TABLE ${schema}.self_declaration_seals
           ADD COLUMN IF NOT EXISTS technical_document_ref TEXT NOT NULL DEFAULT ''`,
      );
      await this.#driver.query(
        `ALTER TABLE ${schema}.self_declaration_seals
           ADD COLUMN IF NOT EXISTS declaration_sha256 TEXT`,
      );
      await this.#driver.query(
        `ALTER TABLE ${schema}.self_declaration_seals
           ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ`,
      );
      await this.#driver.query(
        `ALTER TABLE ${schema}.self_declaration_seals
           ADD COLUMN IF NOT EXISTS revocation_reason TEXT`,
      );
      await this.#driver.query(
        `ALTER TABLE ${schema}.self_declaration_seals
           ADD COLUMN IF NOT EXISTS superseded_by_seal_id TEXT`,
      );
      await this.#driver.query(
        `CREATE INDEX IF NOT EXISTS idx_self_declaration_seals_decl_sha256
           ON ${schema}.self_declaration_seals (declaration_sha256)`,
      );
      await this.#driver.query(
        `CREATE UNIQUE INDEX IF NOT EXISTS idx_self_declaration_seals_decl_sha256_uniq
           ON ${schema}.self_declaration_seals (declaration_sha256)
           WHERE declaration_sha256 IS NOT NULL`,
      );
    })().catch((err) => {
      this.#sealExtendedColsInitPromise = null;
      throw err;
    });
    return this.#sealExtendedColsInitPromise;
  }

  async #ensureServerlessRuntimeTables(): Promise<void> {
    return this.#ensureServerlessRuntimeAuthSchema();
  }

  async #ensureServerlessRuntimeAuthSchema(): Promise<void> {
    if (this.#serverlessSchemaInitPromise !== null) {
      return this.#serverlessSchemaInitPromise;
    }
    this.#serverlessSchemaInitPromise = this.#bootstrapServerlessRuntimeAuthSchema().catch((err) => {
      this.#serverlessSchemaInitPromise = null;
      throw err;
    });
    return this.#serverlessSchemaInitPromise;
  }

  async #bootstrapServerlessBillingSchema(): Promise<void> {
    await this.#driver.query(
      `DO $$
       BEGIN
         IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ecbyts_app_user') THEN
           CREATE ROLE ecbyts_app_user NOLOGIN NOBYPASSRLS;
         END IF;
         IF NOT pg_has_role(CURRENT_USER, 'ecbyts_app_user', 'SET') THEN
           EXECUTE format('GRANT ecbyts_app_user TO %I WITH SET TRUE', CURRENT_USER);
         END IF;
       END $$`,
    );
    await this.#driver.query(`CREATE SCHEMA IF NOT EXISTS ecbyts_billing_serverless`);
    await this.#driver.query(`GRANT USAGE ON SCHEMA ecbyts_billing_serverless TO ecbyts_app_user`);
    await this.#driver.query(
      `CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.billing_orders_state (
         checkout_session_id TEXT PRIMARY KEY CHECK (length(btrim(checkout_session_id)) > 0),
         organization_id TEXT NOT NULL DEFAULT 'org-local-default' CHECK (length(btrim(organization_id)) > 0),
         idempotency_key TEXT NOT NULL UNIQUE CHECK (length(btrim(idempotency_key)) >= 8),
         provider TEXT NOT NULL CHECK (provider IN ('stripe', 'mercado_pago')),
         status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'refunded', 'chargeback_hold', 'failed')),
         order_json JSONB NOT NULL CHECK (jsonb_typeof(order_json) = 'object'),
         updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
       )`,
    );
    await this.#driver.query(
      `CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.webhook_processed_events (
         dedupe_key TEXT PRIMARY KEY CHECK (length(btrim(dedupe_key)) > 0),
         provider TEXT NOT NULL CHECK (provider IN ('stripe', 'mercado_pago')),
         event_id TEXT NOT NULL CHECK (length(btrim(event_id)) > 0),
         status_code INTEGER NOT NULL CHECK (status_code >= 100 AND status_code <= 599),
         processing_state TEXT NOT NULL DEFAULT 'processed' CHECK (
           processing_state IN ('processing', 'processed', 'pending_reconciliation')
         ),
         payload_json JSONB NOT NULL CHECK (jsonb_typeof(payload_json) = 'object'),
         processed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
       )`,
    );
    await this.#driver.query(
      `ALTER TABLE ecbyts_billing_serverless.webhook_processed_events
         ADD COLUMN IF NOT EXISTS processing_state TEXT NOT NULL DEFAULT 'processed'
         CHECK (processing_state IN ('processing', 'processed', 'pending_reconciliation'))`,
    );
    await this.#driver.query(
      `CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.billing_side_effect_receipts (
         idempotency_key TEXT PRIMARY KEY CHECK (length(btrim(idempotency_key)) > 0),
         organization_id TEXT NOT NULL CHECK (length(btrim(organization_id)) > 0),
         checkout_session_id TEXT NOT NULL CHECK (length(btrim(checkout_session_id)) > 0),
         invoice_or_payment_key TEXT NOT NULL CHECK (length(btrim(invoice_or_payment_key)) > 0),
         recorded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
       )`,
    );
  }

  async #bootstrapServerlessRuntimeAuthSchema(): Promise<void> {
    const expectedTables = [
      'billing_orders_state',
      'webhook_processed_events',
      'billing_side_effect_receipts',
      'serverless_user_accounts',
      'serverless_user_sessions',
      'serverless_mfa_enrollments',
      'serverless_consumed_tokens',
      'serverless_support_tickets',
      'nfse_dispatch_queue',
      'serverless_password_reset_tokens',
      'serverless_professional_profiles',
      'serverless_project_collaborators',
      'serverless_project_messages',
      'serverless_telemetry_events',
    ] as const;
    const expectedPolicies = [
      'bls_orders_access',
      'bls_webhooks_access',
      'bls_side_effects_access',
      'bls_accounts_access',
      'bls_sessions_access',
      'bls_mfa_access',
      'bls_consumed_tokens_access',
      'bls_support_tickets_access',
      'bls_nfse_dispatch_queue_access',
      'bls_password_reset_tokens_access',
      'bls_prof_profiles_access',
      'bls_proj_collaborators_access',
      'bls_proj_messages_access',
      'bls_telemetry_events_access',
    ] as const;

    const precheck = await this.#driver.query<{
      ready_tables: number | string;
      ready_policies: number | string;
      nfse_pending_doc_ready?: unknown;
      msgs_composite_pk_ready?: unknown;
      strict_collab_policies_ready?: unknown;
      webhook_processing_col_ready?: unknown;
      can_set_app_user?: unknown;
    }>(
      `SELECT
         (
           SELECT COUNT(*)::int
           FROM pg_class c
           JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'ecbyts_billing_serverless'
             AND c.relkind = 'r'
             AND c.relname = ANY($1::text[])
             AND c.relrowsecurity = true
             AND c.relforcerowsecurity = true
         ) AS ready_tables,
         (
           SELECT COUNT(*)::int
           FROM pg_policies
           WHERE schemaname = 'ecbyts_billing_serverless'
             AND policyname = ANY($2::text[])
         ) AS ready_policies,
         EXISTS (
           SELECT 1
           FROM pg_constraint con
           JOIN pg_class rel ON rel.oid = con.conrelid
           JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
           WHERE nsp.nspname = 'ecbyts_billing_serverless'
             AND rel.relname = 'nfse_dispatch_queue'
             AND pg_get_constraintdef(con.oid) LIKE '%PENDING_TAX_DOC%'
         ) AS nfse_pending_doc_ready,
         EXISTS (
           SELECT 1
           FROM pg_constraint con
           JOIN pg_class rel ON rel.oid = con.conrelid
           JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
           WHERE nsp.nspname = 'ecbyts_billing_serverless'
             AND rel.relname = 'serverless_project_messages'
             AND con.contype = 'p'
             AND array_length(con.conkey, 1) = 3
         ) AS msgs_composite_pk_ready,
         EXISTS (
           SELECT 1
           FROM information_schema.columns
           WHERE table_schema = 'ecbyts_billing_serverless'
             AND table_name = 'webhook_processed_events'
             AND column_name = 'processing_state'
         ) AS webhook_processing_col_ready,
         (
           EXISTS (
             SELECT 1
             FROM pg_policies
             WHERE schemaname = 'ecbyts_billing_serverless'
               AND policyname = 'bls_orders_access'
               AND qual NOT LIKE '%billing_order_lookup%'
               AND qual LIKE '%reconciliation_worker%'
           )
           AND EXISTS (
             SELECT 1
             FROM pg_policies
             WHERE schemaname = 'ecbyts_billing_serverless'
               AND policyname = 'bls_prof_profiles_access'
               AND qual NOT LIKE '%billing_order_lookup%'
           )
           AND EXISTS (
             SELECT 1
             FROM pg_policies
             WHERE schemaname = 'ecbyts_billing_serverless'
               AND policyname = 'bls_proj_messages_access'
               AND qual NOT LIKE '%billing_order_lookup%'
           )
           AND EXISTS (
             SELECT 1
             FROM pg_policies
             WHERE schemaname = 'ecbyts_billing_serverless'
               AND policyname = 'bls_proj_collaborators_access'
               AND qual LIKE '%collab_invite_lookup%'
           )
         ) AS strict_collab_policies_ready,
         (
           CASE
             WHEN EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ecbyts_app_user')
               THEN pg_has_role(CURRENT_USER, 'ecbyts_app_user', 'SET')
             ELSE false
           END
         ) AS can_set_app_user`,
      [[...expectedTables], [...expectedPolicies]],
    );
    const readyRow = precheck.rows[0];
    if (
      readyRow !== undefined &&
      Number(readyRow.ready_tables) === expectedTables.length &&
      Number(readyRow.ready_policies) === expectedPolicies.length &&
      parsePgBool(readyRow.nfse_pending_doc_ready) &&
      parsePgBool(readyRow.msgs_composite_pk_ready) &&
      parsePgBool(readyRow.webhook_processing_col_ready) &&
      parsePgBool(readyRow.strict_collab_policies_ready) &&
      parsePgBool(readyRow.can_set_app_user)
    ) {
      return;
    }

    await this.#bootstrapServerlessBillingSchema();

    await this.#driver.query(
      `CREATE INDEX IF NOT EXISTS idx_bls_orders_org_status_updated
       ON ecbyts_billing_serverless.billing_orders_state (organization_id, status, updated_at DESC)`,
    );
    await this.#driver.query(
      `CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.serverless_user_accounts (
         email TEXT PRIMARY KEY CHECK (length(btrim(email)) > 0),
         account_id TEXT NOT NULL CHECK (length(btrim(account_id)) > 0),
         organization_id TEXT NOT NULL CHECK (length(btrim(organization_id)) > 0),
         password_salt TEXT NOT NULL DEFAULT '',
         password_hash TEXT NOT NULL CHECK (length(btrim(password_hash)) > 0),
         role TEXT NOT NULL CHECK (length(btrim(role)) > 0),
         created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
       )`,
    );
    await this.#driver.query(
      `CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.serverless_user_sessions (
         session_id TEXT PRIMARY KEY CHECK (length(btrim(session_id)) > 0),
         family_id TEXT NOT NULL CHECK (length(btrim(family_id)) > 0),
         email TEXT NOT NULL CHECK (length(btrim(email)) > 0),
         organization_id TEXT NOT NULL CHECK (length(btrim(organization_id)) > 0),
         role TEXT NOT NULL CHECK (length(btrim(role)) > 0),
         refresh_token_hash TEXT NOT NULL DEFAULT '',
         device_label TEXT NOT NULL DEFAULT 'Navegador Web',
         ip_hint TEXT NOT NULL DEFAULT '127.0.0.1',
         created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
         last_seen_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
         expires_at TIMESTAMPTZ NOT NULL,
         family_absolute_expires_at TIMESTAMPTZ NOT NULL,
         rotated_at TIMESTAMPTZ NULL,
         revoked_at TIMESTAMPTZ NULL,
         revoked_reason TEXT NULL,
         mfa_verified_at TIMESTAMPTZ NULL
       )`,
    );
    await this.#driver.query(
      `CREATE INDEX IF NOT EXISTS idx_bls_user_sessions_email_org
       ON ecbyts_billing_serverless.serverless_user_sessions (email, organization_id)`,
    );
    await this.#driver.query(
      `CREATE INDEX IF NOT EXISTS idx_bls_user_sessions_family_id
       ON ecbyts_billing_serverless.serverless_user_sessions (family_id)`,
    );
    await this.#driver.query(
      `CREATE INDEX IF NOT EXISTS idx_bls_user_sessions_refresh_hash
       ON ecbyts_billing_serverless.serverless_user_sessions (refresh_token_hash)`,
    );
    await this.#driver.query(
      `CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.serverless_mfa_enrollments (
         organization_id TEXT NOT NULL CHECK (length(btrim(organization_id)) > 0),
         email TEXT NOT NULL CHECK (length(btrim(email)) > 0),
         mfa_secret_base32 TEXT NOT NULL CHECK (length(btrim(mfa_secret_base32)) > 0),
         mfa_last_accepted_step BIGINT NULL,
         updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
         PRIMARY KEY (organization_id, email)
       )`,
    );
    await this.#driver.query(
      `CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.serverless_consumed_tokens (
         token_jti_hash TEXT PRIMARY KEY CHECK (length(btrim(token_jti_hash)) >= 16),
         token_kind TEXT NOT NULL CHECK (token_kind IN ('magic_link', 'oauth_pkce')),
         expires_at TIMESTAMPTZ NOT NULL,
         consumed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
       )`,
    );
    await this.#driver.query(
      `CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.serverless_support_tickets (
         ticket_id TEXT PRIMARY KEY CHECK (length(btrim(ticket_id)) > 0),
         organization_id TEXT NOT NULL DEFAULT 'org-local-default' CHECK (length(btrim(organization_id)) > 0),
         requester_email TEXT NULL,
         summary TEXT NOT NULL CHECK (length(btrim(summary)) >= 4),
         active_route TEXT NOT NULL DEFAULT '/',
         active_sector_id TEXT NOT NULL DEFAULT 'custom_any_sector',
         build_hash TEXT NOT NULL DEFAULT 'ecbyts-zero-local',
         locale TEXT NOT NULL DEFAULT 'pt-BR',
         ticket_json JSONB NOT NULL CHECK (jsonb_typeof(ticket_json) = 'object'),
         created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
       )`,
    );
    await this.#driver.query(
      `CREATE INDEX IF NOT EXISTS idx_bls_support_org_created
       ON ecbyts_billing_serverless.serverless_support_tickets (organization_id, created_at DESC)`,
    );
    await this.#driver.query(
      `CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.nfse_dispatch_queue (
         draft_id TEXT PRIMARY KEY CHECK (length(btrim(draft_id)) > 0),
         checkout_session_id TEXT NOT NULL UNIQUE CHECK (length(btrim(checkout_session_id)) > 0),
         organization_id TEXT NOT NULL DEFAULT 'org-local-default' CHECK (length(btrim(organization_id)) > 0),
         customer_email TEXT NOT NULL CHECK (length(btrim(customer_email)) > 0),
         tax_document TEXT NOT NULL CHECK (tax_document = '' OR tax_document ~ '^[0-9]{11}$|^[0-9]{14}$'),
         tax_document_type TEXT NOT NULL CHECK (tax_document_type IN ('CPF', 'CNPJ')),
         item_code TEXT NOT NULL CHECK (length(btrim(item_code)) > 0),
         amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
         currency TEXT NOT NULL DEFAULT 'BRL',
         status TEXT NOT NULL DEFAULT 'QUEUED_FOR_DISPATCH' CHECK (status IN ('DRAFT_VALIDATED', 'QUEUED_FOR_DISPATCH', 'PENDING_TAX_DOC', 'SUBMITTED_TO_PREFEITURA', 'AUTHORIZED', 'REJECTED', 'CANCELLED')),
         payload_json JSONB NOT NULL CHECK (jsonb_typeof(payload_json) = 'object'),
         created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
         updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
       )`,
    );
    if (readyRow !== undefined && !parsePgBool(readyRow.nfse_pending_doc_ready)) {
      await this.#driver.query(
        `DO $$
         BEGIN
           ALTER TABLE ecbyts_billing_serverless.nfse_dispatch_queue
             DROP CONSTRAINT IF EXISTS nfse_dispatch_queue_tax_document_check;
           ALTER TABLE ecbyts_billing_serverless.nfse_dispatch_queue
             ADD CONSTRAINT nfse_dispatch_queue_tax_document_check
             CHECK (tax_document = '' OR tax_document ~ '^[0-9]{11}$|^[0-9]{14}$');
           ALTER TABLE ecbyts_billing_serverless.nfse_dispatch_queue
             DROP CONSTRAINT IF EXISTS nfse_dispatch_queue_status_check;
           ALTER TABLE ecbyts_billing_serverless.nfse_dispatch_queue
             ADD CONSTRAINT nfse_dispatch_queue_status_check
             CHECK (status IN ('DRAFT_VALIDATED', 'QUEUED_FOR_DISPATCH', 'PENDING_TAX_DOC', 'SUBMITTED_TO_PREFEITURA', 'AUTHORIZED', 'REJECTED', 'CANCELLED'));
         END $$`,
      );
    }
    await this.#driver.query(
      `CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.serverless_password_reset_tokens (
         token_sha256 TEXT PRIMARY KEY CHECK (token_sha256 ~ '^[0-9a-f]{64}$'),
         email TEXT NOT NULL CHECK (length(btrim(email)) > 0),
         organization_id TEXT NOT NULL CHECK (length(btrim(organization_id)) > 0),
         expires_at TIMESTAMPTZ NOT NULL,
         consumed_at TIMESTAMPTZ NULL,
         created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
       )`,
    );
    await this.#driver.query(
      `CREATE INDEX IF NOT EXISTS idx_bls_pwreset_email_expires
       ON ecbyts_billing_serverless.serverless_password_reset_tokens (email, expires_at DESC)`,
    );
    await this.#driver.query(
      `CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.serverless_professional_profiles (
         organization_id TEXT NOT NULL CHECK (length(btrim(organization_id)) > 0),
         email TEXT NOT NULL CHECK (length(btrim(email)) > 0),
         display_name TEXT NOT NULL DEFAULT '',
         role_id TEXT NOT NULL CHECK (role_id IN ('MODELER', 'DATA_MANAGER', 'RT', 'RL', 'AUDITOR')),
         council_scheme TEXT NOT NULL DEFAULT 'NONE' CHECK (council_scheme IN ('CREA', 'CRQ', 'CFT', 'CAU', 'CRBIO', 'NONE')),
         registry_code TEXT NOT NULL DEFAULT '',
         default_art_ref TEXT NOT NULL DEFAULT '',
         updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
         PRIMARY KEY (organization_id, email)
       )`,
    );
    await this.#driver.query(
      `CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.serverless_project_collaborators (
         invite_token_sha256 TEXT PRIMARY KEY CHECK (invite_token_sha256 ~ '^[0-9a-f]{64}$'),
         organization_id TEXT NOT NULL CHECK (length(btrim(organization_id)) > 0),
         project_id TEXT NOT NULL CHECK (length(btrim(project_id)) > 0),
         project_title TEXT NOT NULL DEFAULT '',
         owner_email TEXT NOT NULL CHECK (length(btrim(owner_email)) > 0),
         invitee_email TEXT NOT NULL CHECK (length(btrim(invitee_email)) > 0),
         role_id TEXT NOT NULL CHECK (length(btrim(role_id)) > 0),
         status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked')),
         snapshot_json JSONB NULL,
         created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
         accepted_at TIMESTAMPTZ NULL
       )`,
    );
    await this.#driver.query(
      `CREATE INDEX IF NOT EXISTS idx_bls_proj_collab_proj_org
       ON ecbyts_billing_serverless.serverless_project_collaborators (project_id, organization_id)`,
    );
    await this.#driver.query(
      `CREATE INDEX IF NOT EXISTS idx_bls_proj_collab_invitee
       ON ecbyts_billing_serverless.serverless_project_collaborators (lower(invitee_email), project_id)`,
    );
    await this.#driver.query(
      `CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.serverless_project_messages (
         organization_id TEXT NOT NULL CHECK (length(btrim(organization_id)) > 0),
         project_id TEXT NOT NULL CHECK (length(btrim(project_id)) > 0),
         message_id TEXT NOT NULL CHECK (length(btrim(message_id)) > 0),
         author_email TEXT NOT NULL CHECK (length(btrim(author_email)) > 0),
         message_json JSONB NOT NULL CHECK (jsonb_typeof(message_json) = 'object'),
         created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
         PRIMARY KEY (organization_id, project_id, message_id)
       )`,
    );
    await this.#driver.query(
      `DO $$
       DECLARE
         pk_name text;
         pk_cols int;
       BEGIN
         SELECT con.conname, array_length(con.conkey, 1)
           INTO pk_name, pk_cols
         FROM pg_constraint con
         JOIN pg_class rel ON rel.oid = con.conrelid
         JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
         WHERE nsp.nspname = 'ecbyts_billing_serverless'
           AND rel.relname = 'serverless_project_messages'
           AND con.contype = 'p';
         IF pk_name IS NOT NULL AND pk_cols IS DISTINCT FROM 3 THEN
           EXECUTE format('ALTER TABLE ecbyts_billing_serverless.serverless_project_messages DROP CONSTRAINT %I', pk_name);
           ALTER TABLE ecbyts_billing_serverless.serverless_project_messages
             ADD PRIMARY KEY (organization_id, project_id, message_id);
         END IF;
       END $$`,
    );
    await this.#driver.query(
      `CREATE INDEX IF NOT EXISTS idx_bls_proj_msgs_proj_created
       ON ecbyts_billing_serverless.serverless_project_messages (organization_id, project_id, created_at ASC)`,
    );
    await this.#driver.query(
      `CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.serverless_telemetry_events (
         event_id TEXT PRIMARY KEY CHECK (length(btrim(event_id)) > 0),
         event_category TEXT NOT NULL CHECK (event_category IN ('client_js_error', 'api_5xx_error', 'paid_funnel_step')),
         surface_or_route TEXT NOT NULL CHECK (length(btrim(surface_or_route)) > 0),
         event_code TEXT NOT NULL CHECK (length(btrim(event_code)) > 0),
         http_status INTEGER NULL CHECK (http_status IS NULL OR (http_status >= 100 AND http_status <= 599)),
         utm_source TEXT NULL,
         build_hash TEXT NOT NULL DEFAULT '',
         sanitized_detail JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(sanitized_detail) = 'object'),
         created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
       )`,
    );
    await this.#driver.query(
      `CREATE INDEX IF NOT EXISTS idx_bls_telemetry_cat_created
       ON ecbyts_billing_serverless.serverless_telemetry_events (event_category, created_at DESC)`,
    );
    await this.#driver.query(
      `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ecbyts_billing_serverless TO ecbyts_app_user`,
    );

    const rlsStatusRes = await this.#driver.query<{
      relname: string;
      relrowsecurity: unknown;
      relforcerowsecurity: unknown;
    }>(
      `SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
       FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'ecbyts_billing_serverless'
         AND c.relkind = 'r'
         AND c.relname = ANY($1::text[])`,
      [[...expectedTables]],
    );
    const fullyLockedSet = new Set<string>();
    for (const row of rlsStatusRes.rows) {
      if (parsePgBool(row.relrowsecurity) && parsePgBool(row.relforcerowsecurity)) {
        fullyLockedSet.add(row.relname);
      }
    }
    for (const tableName of expectedTables) {
      if (fullyLockedSet.has(tableName)) {
        continue;
      }
      await this.#driver.query(
        `ALTER TABLE ecbyts_billing_serverless.${tableName} ENABLE ROW LEVEL SECURITY`,
      );
      await this.#driver.query(
        `ALTER TABLE ecbyts_billing_serverless.${tableName} FORCE ROW LEVEL SECURITY`,
      );
    }

    for (const [tableName, policyName] of [
      ['webhook_processed_events', 'bls_webhooks_access'],
      ['serverless_telemetry_events', 'bls_telemetry_events_access'],
    ] as const) {
      await this.#driver.query(
        `DROP POLICY IF EXISTS ${policyName} ON ecbyts_billing_serverless.${tableName}`,
      );
      await this.#driver.query(
        `CREATE POLICY ${policyName}
           ON ecbyts_billing_serverless.${tableName}
           AS PERMISSIVE
           FOR ALL
           TO ecbyts_app_user
           USING ((SELECT current_setting('app.reconciliation_worker', true)) = 'true')
           WITH CHECK ((SELECT current_setting('app.reconciliation_worker', true)) = 'true')`,
      );
    }

    for (const [tableName, policyName] of [
      ['serverless_consumed_tokens', 'bls_consumed_tokens_access'],
      ['serverless_password_reset_tokens', 'bls_password_reset_tokens_access'],
    ] as const) {
      await this.#driver.query(
        `DROP POLICY IF EXISTS ${policyName} ON ecbyts_billing_serverless.${tableName}`,
      );
      await this.#driver.query(
        `CREATE POLICY ${policyName}
           ON ecbyts_billing_serverless.${tableName}
           AS PERMISSIVE
           FOR ALL
           TO ecbyts_app_user
           USING ((SELECT current_setting('app.auth_session_lookup', true)) = 'on')
           WITH CHECK ((SELECT current_setting('app.auth_session_lookup', true)) = 'on')`,
      );
    }

    for (const [tableName, policyName] of [
      ['billing_orders_state', 'bls_orders_access'],
      ['billing_side_effect_receipts', 'bls_side_effects_access'],
      ['serverless_support_tickets', 'bls_support_tickets_access'],
      ['nfse_dispatch_queue', 'bls_nfse_dispatch_queue_access'],
    ] as const) {
      await this.#driver.query(
        `DROP POLICY IF EXISTS ${policyName} ON ecbyts_billing_serverless.${tableName}`,
      );
      await this.#driver.query(
        `CREATE POLICY ${policyName}
           ON ecbyts_billing_serverless.${tableName}
           AS PERMISSIVE
           FOR ALL
           TO ecbyts_app_user
           USING (
             (SELECT current_setting('app.reconciliation_worker', true)) = 'true'
             OR organization_id = COALESCE(
               NULLIF((SELECT current_setting('app.organization_id', true)), ''),
               NULLIF((SELECT current_setting('app.current_org_id', true)), '')
             )
           )
           WITH CHECK (
             (SELECT current_setting('app.reconciliation_worker', true)) = 'true'
             OR organization_id = COALESCE(
               NULLIF((SELECT current_setting('app.organization_id', true)), ''),
               NULLIF((SELECT current_setting('app.current_org_id', true)), '')
             )
           )`,
      );
    }

    for (const [tableName, policyName] of [
      ['serverless_user_accounts', 'bls_accounts_access'],
      ['serverless_user_sessions', 'bls_sessions_access'],
    ] as const) {
      await this.#driver.query(
        `DROP POLICY IF EXISTS ${policyName} ON ecbyts_billing_serverless.${tableName}`,
      );
      await this.#driver.query(
        `CREATE POLICY ${policyName}
           ON ecbyts_billing_serverless.${tableName}
           AS PERMISSIVE
           FOR ALL
           TO ecbyts_app_user
           USING (
             (SELECT current_setting('app.auth_session_lookup', true)) = 'on'
             OR organization_id = COALESCE(
               NULLIF((SELECT current_setting('app.organization_id', true)), ''),
               NULLIF((SELECT current_setting('app.current_org_id', true)), '')
             )
           )
           WITH CHECK (
             (SELECT current_setting('app.auth_session_lookup', true)) = 'on'
             OR organization_id = COALESCE(
               NULLIF((SELECT current_setting('app.organization_id', true)), ''),
               NULLIF((SELECT current_setting('app.current_org_id', true)), '')
             )
           )`,
      );
    }

    for (const [tableName, policyName] of [
      ['serverless_mfa_enrollments', 'bls_mfa_access'],
      ['serverless_professional_profiles', 'bls_prof_profiles_access'],
      ['serverless_project_messages', 'bls_proj_messages_access'],
    ] as const) {
      await this.#driver.query(
        `DROP POLICY IF EXISTS ${policyName} ON ecbyts_billing_serverless.${tableName}`,
      );
      await this.#driver.query(
        `CREATE POLICY ${policyName}
           ON ecbyts_billing_serverless.${tableName}
           AS PERMISSIVE
           FOR ALL
           TO ecbyts_app_user
           USING (
             organization_id = COALESCE(
               NULLIF((SELECT current_setting('app.organization_id', true)), ''),
               NULLIF((SELECT current_setting('app.current_org_id', true)), '')
             )
           )
           WITH CHECK (
             organization_id = COALESCE(
               NULLIF((SELECT current_setting('app.organization_id', true)), ''),
               NULLIF((SELECT current_setting('app.current_org_id', true)), '')
             )
           )`,
      );
    }

    await this.#driver.query(
      `DROP POLICY IF EXISTS bls_proj_collaborators_access ON ecbyts_billing_serverless.serverless_project_collaborators`,
    );
    await this.#driver.query(
      `CREATE POLICY bls_proj_collaborators_access
         ON ecbyts_billing_serverless.serverless_project_collaborators
         AS PERMISSIVE
         FOR ALL
         TO ecbyts_app_user
         USING (
           (SELECT current_setting('app.collab_invite_lookup', true)) = 'on'
           OR organization_id = COALESCE(
             NULLIF((SELECT current_setting('app.organization_id', true)), ''),
             NULLIF((SELECT current_setting('app.current_org_id', true)), '')
           )
         )
         WITH CHECK (
           (SELECT current_setting('app.collab_invite_lookup', true)) = 'on'
           OR organization_id = COALESCE(
             NULLIF((SELECT current_setting('app.organization_id', true)), ''),
             NULLIF((SELECT current_setting('app.current_org_id', true)), '')
           )
         )`,
    );
  }

  static async create(dataDir?: string): Promise<ZeroDatabase> {
    const { PGlite } = await import('@electric-sql/pglite');
    const pgInstance = dataDir ? new PGlite(dataDir) : new PGlite();
    const ddl = readFileSync(SCHEMA_SQL_PATH, 'utf8');
    await pgInstance.exec(ddl);
    return new ZeroDatabase(createPGliteDriver(pgInstance));
  }

  /**
   * Test-only. Local PGlite whose session runs as a NON-superuser, NOBYPASSRLS role that owns the
   * tables (like the production pooler login). FORCE ROW LEVEL SECURITY therefore applies to every
   * statement executed before `SET LOCAL ROLE ecbyts_app_user`, exactly as in production. Plain
   * `create()` runs as the PGlite superuser, which silently bypasses RLS and hid the P0 of 29/11.
   */
  static async createWithNonBypassLoginRoleForTest(): Promise<ZeroDatabase> {
    const { PGlite } = await import('@electric-sql/pglite');
    const pgInstance = new PGlite();
    await pgInstance.exec(readFileSync(SCHEMA_SQL_PATH, 'utf8'));
    await pgInstance.exec(`
      DO $$
      DECLARE r record;
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ecbyts_login_sim') THEN
          CREATE ROLE ecbyts_login_sim NOLOGIN NOSUPERUSER NOBYPASSRLS;
        END IF;
        EXECUTE format('GRANT CREATE ON DATABASE %I TO ecbyts_login_sim', current_database());
        ALTER SCHEMA ecbyts_billing_serverless OWNER TO ecbyts_login_sim;
        FOR r IN SELECT schemaname, tablename FROM pg_tables WHERE schemaname IN ('public', 'ecbyts_billing_serverless') LOOP
          EXECUTE format('ALTER TABLE %I.%I OWNER TO ecbyts_login_sim', r.schemaname, r.tablename);
        END LOOP;
      END
      $$;
      GRANT ecbyts_app_user TO ecbyts_login_sim;
      GRANT USAGE, CREATE ON SCHEMA public TO ecbyts_login_sim;
      GRANT USAGE, CREATE ON SCHEMA ecbyts_billing_serverless TO ecbyts_login_sim;
      SET ROLE ecbyts_login_sim;
    `);
    return new ZeroDatabase(createPGliteDriver(pgInstance));
  }

  static createFromPool(
    pool: pg.Pool,
    options?: {
      readonly runtimeSchema?: 'public' | 'ecbyts_runtime';
      readonly ownsPool?: boolean;
    },
  ): ZeroDatabase {
    return new ZeroDatabase(
      createPgPoolDriver(
        pool,
        options?.runtimeSchema ?? 'ecbyts_runtime',
        options?.ownsPool ?? false,
      ),
    );
  }

  static async createFromEnv(
    env: Readonly<Record<string, string | undefined>> = process.env,
    fallbackDataDir?: string,
  ): Promise<ZeroDatabase> {
    const cloudUrl = resolveCloudDatabaseUrl(env);
    if (cloudUrl !== null) {
      const maxConnections = Math.max(1, Math.min(20, Number(env['ECBYTS_PG_POOL_MAX'] ?? 2) || 2));
      const useSsl =
        env['ECBYTS_PG_SSL'] === 'disable' ? false : !isLocalPostgresConnectionString(cloudUrl);
      const allowSelfSigned = (env['ECBYTS_PG_SSL_ALLOW_SELF_SIGNED'] ?? '').trim() === '1';
      const rejectUnauthorized = !allowSelfSigned;
      const effectiveCloudUrl = normalizeCloudPostgresConnectionUrl(cloudUrl, allowSelfSigned);
      const pool = new pg.Pool({
        connectionString: effectiveCloudUrl,
        max: maxConnections,
        idleTimeoutMillis: 15_000,
        connectionTimeoutMillis: 10_000,
        ...(useSsl ? { ssl: { rejectUnauthorized } } : {}),
      });
      const runtimeSchema =
        env['ECBYTS_PG_RUNTIME_SCHEMA'] === 'public' ? 'public' : 'ecbyts_runtime';
      return new ZeroDatabase(createPgPoolDriver(pool, runtimeSchema, true));
    }

    const isServerlessEphemeral = env['VERCEL'] === '1' || env['AWS_LAMBDA_FUNCTION_NAME'] !== undefined;
    const resolvedDir =
      fallbackDataDir ??
      (isServerlessEphemeral ? path.join(os.tmpdir(), 'ecbyts-zero-pglite') : undefined);
    if (resolvedDir !== undefined) {
      mkdirSync(resolvedDir, { recursive: true });
    }
    return ZeroDatabase.create(resolvedDir);
  }

  async close(): Promise<void> {
    await this.#driver.close();
  }

  async ping(): Promise<{
    readonly ok: boolean;
    readonly latencyMs: number;
    readonly measuredAtIso: string;
  }> {
    const startMs = performance.now();
    try {
      const res = await this.#driver.query<{ ok: number }>('SELECT 1 AS ok');
      const elapsed = Math.max(0, Math.round((performance.now() - startMs) * 100) / 100);
      return {
        ok: Array.isArray(res.rows) && res.rows.length > 0,
        latencyMs: elapsed,
        measuredAtIso: new Date().toISOString(),
      };
    } catch {
      const elapsed = Math.max(0, Math.round((performance.now() - startMs) * 100) / 100);
      return {
        ok: false,
        latencyMs: elapsed,
        measuredAtIso: new Date().toISOString(),
      };
    }
  }

  async ensureOrganization(organizationId: string, displayName?: string): Promise<void> {
    const orgId = normalizeOrganizationId(organizationId);
    await this.#runInTenantTx(orgId, async (tx) => {
      await upsertOrganizationRow(tx, orgId, displayName);
    });
  }

  async #runInTenantTx<T>(
    organizationId: string | null,
    fn: (tx: QueryExecutor) => Promise<T>,
    opts?: TenantTxOptions,
  ): Promise<T> {
    const resolvedOrgId =
      organizationId !== null && organizationId.trim().length > 0 ? organizationId.trim() : null;

    return this.#driver.transaction(async (tx) => {
      await tx.query('SET LOCAL ROLE ecbyts_app_user');
      await tx.query(
        `SELECT
           set_config('app.current_org_id', $1, true),
           set_config('app.organization_id', $1, true),
           set_config('app.public_seal_lookup', $2, true),
           set_config('app.idempotency_lookup', $3, true),
           set_config('app.reconciliation_worker', $4, true),
           set_config('app.auth_session_lookup', $5, true),
           set_config('app.collab_invite_lookup', $6, true)`,
        [
          resolvedOrgId ?? '',
          opts?.publicSealLookup ? 'on' : 'off',
          opts?.idempotencyLookup ? 'on' : 'off',
          opts?.reconciliationWorker ? 'true' : 'false',
          opts?.authSessionLookup ? 'on' : 'off',
          opts?.collabInviteLookup ? 'on' : 'off',
        ],
      );

      if (opts?.ensureOrg && resolvedOrgId !== null) {
        await upsertOrganizationRow(tx, resolvedOrgId);
      }

      return fn(tx);
    });
  }

  async saveProject(
    snapshot: TwinProjectSnapshot,
    ownerEmail?: string,
    organizationId = DEFAULT_LOCAL_ORGANIZATION_ID,
  ): Promise<void> {
    const orgId = normalizeOrganizationId(organizationId);
    const snapshotJson = JSON.stringify(snapshot);
    const snapshotSha256 = createHash('sha256').update(snapshotJson, 'utf8').digest('hex');
    const revisionId = `rev-${globalThis.crypto.randomUUID()}`;
    const scopedProjectId = `${orgId}::${snapshot.projectId}`;

    await this.#runInTenantTx(
      orgId,
      async (tx) => {
        const existingOwnedRes = await tx.query<{ project_id: string }>(
          `SELECT project_id
           FROM twin_projects
           WHERE project_id = $1 OR project_id = $2
           LIMIT 2`,
          [scopedProjectId, snapshot.projectId],
        );
        const ownedIds = new Set(existingOwnedRes.rows.map((r) => r.project_id));
        let storageProjectId = ownedIds.has(scopedProjectId)
          ? scopedProjectId
          : snapshot.projectId;

        const upsertTwinProject = async (targetProjectId: string): Promise<void> => {
          await tx.query(
            `INSERT INTO twin_projects (
               project_id, organization_id, owner_email, title, vertical, crs_epsg, snapshot, updated_at
             ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::timestamptz)
             ON CONFLICT (project_id) DO UPDATE
               SET owner_email = COALESCE(EXCLUDED.owner_email, twin_projects.owner_email),
                   title = EXCLUDED.title,
                   vertical = EXCLUDED.vertical,
                   crs_epsg = EXCLUDED.crs_epsg,
                   snapshot = EXCLUDED.snapshot,
                   updated_at = EXCLUDED.updated_at`,
            [
              targetProjectId,
              orgId,
              ownerEmail ?? null,
              snapshot.title,
              snapshot.vertical,
              snapshot.crsEpsg,
              snapshotJson,
              snapshot.updatedAtIso,
            ],
          );
        };

        const alreadyOwned = ownedIds.has(scopedProjectId) || ownedIds.has(snapshot.projectId);
        if (!alreadyOwned && orgId !== 'default') {
          await tx.query('SAVEPOINT ecbyts_save_project_sp');
          try {
            await upsertTwinProject(storageProjectId);
            await tx.query('RELEASE SAVEPOINT ecbyts_save_project_sp');
          } catch (err) {
            const pgCode =
              typeof err === 'object' && err !== null && 'code' in err
                ? String((err as { code?: unknown }).code ?? '')
                : '';
            const errMsg = err instanceof Error ? err.message : String(err);
            const isCrossTenantIdCollision =
              pgCode === '42501' ||
              pgCode === '23505' ||
              /row-level security|duplicate key/i.test(errMsg);
            if (!isCrossTenantIdCollision) {
              throw err;
            }
            await tx.query('ROLLBACK TO SAVEPOINT ecbyts_save_project_sp');
            storageProjectId = scopedProjectId;
            await upsertTwinProject(storageProjectId);
            await tx.query('RELEASE SAVEPOINT ecbyts_save_project_sp');
          }
        } else {
          await upsertTwinProject(storageProjectId);
        }

        await tx.query(
          `INSERT INTO project_revisions (
             revision_id, project_id, organization_id, actor_email, snapshot_sha256, snapshot
           ) VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
          [revisionId, storageProjectId, orgId, ownerEmail ?? null, snapshotSha256, snapshotJson],
        );
      },
      { ensureOrg: true },
    );
  }

  async listProjects(organizationId = DEFAULT_LOCAL_ORGANIZATION_ID): Promise<readonly TwinProjectSnapshot[]> {
    const orgId = normalizeOrganizationId(organizationId);
    return this.#runInTenantTx(orgId, async (tx) => {
      const res = await tx.query<{ snapshot: TwinProjectSnapshot }>(
        `SELECT snapshot FROM twin_projects ORDER BY updated_at DESC`,
      );
      return res.rows.map((r) => r.snapshot);
    });
  }

  async getProject(
    projectId: string,
    organizationId = DEFAULT_LOCAL_ORGANIZATION_ID,
  ): Promise<TwinProjectSnapshot | null> {
    const orgId = normalizeOrganizationId(organizationId);
    const scopedProjectId = `${orgId}::${projectId}`;
    return this.#runInTenantTx(orgId, async (tx) => {
      const res = await tx.query<{ snapshot: TwinProjectSnapshot }>(
        `SELECT snapshot FROM twin_projects
         WHERE project_id = $1 OR project_id = $2
         ORDER BY updated_at DESC
         LIMIT 1`,
        [projectId, scopedProjectId],
      );
      return res.rows[0]?.snapshot ?? null;
    });
  }

  async countOrganizationProjects(
    organizationId = DEFAULT_LOCAL_ORGANIZATION_ID,
  ): Promise<number> {
    const orgId = normalizeOrganizationId(organizationId);
    return this.#runInTenantTx(orgId, async (tx) => {
      const res = await tx.query<{ cnt: number | string }>(
        `SELECT COUNT(*)::int AS cnt FROM twin_projects`,
      );
      return Number(res.rows[0]?.cnt ?? 0);
    });
  }

  async getOrganizationActivePlan(
    organizationId = DEFAULT_LOCAL_ORGANIZATION_ID,
  ): Promise<'starter' | 'professional' | 'enterprise'> {
    const orgId = normalizeOrganizationId(organizationId);
    return this.#runInTenantTx(orgId, async (tx) => {
      const res = await tx.query<{ active_plan: string }>(
        `SELECT active_plan FROM organizations WHERE organization_id = $1 LIMIT 1`,
        [orgId],
      );
      const raw = res.rows[0]?.active_plan;
      if (raw === 'enterprise' || raw === 'professional') {
        return raw;
      }
      return 'starter';
    });
  }

  async saveSeal(
    seal: SelfDeclarationSeal,
    organizationId = DEFAULT_LOCAL_ORGANIZATION_ID,
  ): Promise<{ readonly saved: boolean; readonly conflictCrossTenant: boolean }> {
    await this.#ensureSealExtendedColumns();
    const orgId = normalizeOrganizationId(organizationId);
    const cleanPayloadSha = seal.payloadSha256.trim().toLowerCase();
    const cleanDeclSha =
      typeof seal.declarationSha256 === 'string' && /^[0-9a-f]{64}$/i.test(seal.declarationSha256.trim())
        ? seal.declarationSha256.trim().toLowerCase()
        : null;
    const cleanTechDocRef =
      typeof seal.technicalDocumentRef === 'string' ? seal.technicalDocumentRef.trim() : '';
    const cleanRevokedAt =
      typeof seal.revokedAtIso === 'string' && seal.revokedAtIso.trim().length > 0
        ? seal.revokedAtIso.trim()
        : null;
    const cleanRevocationReason =
      typeof seal.revocationReason === 'string' && seal.revocationReason.trim().length > 0
        ? seal.revocationReason.trim()
        : null;
    const cleanSupersededBy =
      typeof seal.supersededBySealId === 'string' && seal.supersededBySealId.trim().length > 0
        ? seal.supersededBySealId.trim()
        : null;

    const cleanSealId = seal.sealId.trim();
    const existingRows = await this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{
          organization_id: string;
          seal_id: string;
          payload_sha256: string;
        }>(
          `SELECT organization_id, seal_id, payload_sha256
           FROM self_declaration_seals
           WHERE payload_sha256 = $1
              OR ($2::text IS NOT NULL AND payload_sha256 = $2)
              OR declaration_sha256 = $1
              OR ($2::text IS NOT NULL AND declaration_sha256 = $2)`,
          [cleanPayloadSha, cleanDeclSha],
        );
        return res.rows;
      },
      { publicSealLookup: true },
    );
    for (const existingRow of existingRows) {
      if (
        existingRow.organization_id !== orgId ||
        existingRow.seal_id !== cleanSealId ||
        existingRow.payload_sha256 !== cleanPayloadSha
      ) {
        return { saved: false, conflictCrossTenant: true };
      }
    }

    const txOutcome = await this.#runInTenantTx(
      orgId,
      async (tx) => {
        await tx.query(
          `INSERT INTO self_declaration_seals (
             seal_id, organization_id, partition_id, project_title, claim_standard,
             declarant_name, technical_registry_code, payload_sha256, verification_path, issued_at,
             technical_document_ref, declaration_sha256, revoked_at, revocation_reason, superseded_by_seal_id
           ) VALUES (
             $1, $2, $3, $4, $5,
             $6, $7, $8, $9, $10::timestamptz,
             $11, $12, $13::timestamptz, $14, $15
           )
           ON CONFLICT (payload_sha256) DO UPDATE
             SET technical_document_ref = COALESCE(NULLIF(EXCLUDED.technical_document_ref, ''), self_declaration_seals.technical_document_ref),
                 declaration_sha256 = COALESCE(EXCLUDED.declaration_sha256, self_declaration_seals.declaration_sha256),
                 superseded_by_seal_id = COALESCE(EXCLUDED.superseded_by_seal_id, self_declaration_seals.superseded_by_seal_id)`,
          [
            seal.sealId,
            orgId,
            seal.partitionId,
            seal.projectTitle,
            seal.claimStandard,
            seal.declarantName,
            seal.technicalRegistryCode,
            cleanPayloadSha,
            seal.verificationPath,
            seal.issuedAtIso,
            cleanTechDocRef,
            cleanDeclSha,
            cleanRevokedAt,
            cleanRevocationReason,
            cleanSupersededBy,
          ],
        );
      },
      { ensureOrg: true },
    ).catch((err: unknown) => {
      const code = (err as { code?: string })?.code;
      if (code === '23505') {
        return 'UNIQUE_CONFLICT' as const;
      }
      throw err;
    });
    if (txOutcome === 'UNIQUE_CONFLICT') {
      return { saved: false, conflictCrossTenant: true };
    }
    return { saved: true, conflictCrossTenant: false };
  }

  #mapSealRow(row: {
    seal_id: string;
    partition_id: string;
    project_title: string;
    declarant_name: string;
    technical_registry_code: string;
    payload_sha256: string;
    verification_path: string;
    issued_at: string | Date;
    technical_document_ref?: string | null;
    declaration_sha256?: string | null;
    revoked_at?: string | Date | null;
    revocation_reason?: string | null;
    superseded_by_seal_id?: string | null;
  }): SelfDeclarationSeal {
    const issuedIso =
      row.issued_at instanceof Date
        ? row.issued_at.toISOString()
        : new Date(row.issued_at).toISOString();
    const revokedIso =
      row.revoked_at === null || row.revoked_at === undefined
        ? null
        : row.revoked_at instanceof Date
          ? row.revoked_at.toISOString()
          : new Date(row.revoked_at).toISOString();
    return {
      sealId: row.seal_id,
      partitionId: row.partition_id,
      projectTitle: row.project_title,
      claimStandard: 'ISO-14021-Self-Declared',
      declarantName: row.declarant_name,
      technicalRegistryCode: row.technical_registry_code,
      payloadSha256: row.payload_sha256,
      verificationPath: row.verification_path,
      issuedAtIso: issuedIso,
      ...(typeof row.technical_document_ref === 'string' && row.technical_document_ref.length > 0
        ? { technicalDocumentRef: row.technical_document_ref }
        : {}),
      ...(typeof row.declaration_sha256 === 'string' && row.declaration_sha256.length > 0
        ? { declarationSha256: row.declaration_sha256 }
        : {}),
      ...(revokedIso !== null ? { revokedAtIso: revokedIso } : {}),
      ...(typeof row.revocation_reason === 'string' && row.revocation_reason.length > 0
        ? { revocationReason: row.revocation_reason }
        : {}),
      ...(typeof row.superseded_by_seal_id === 'string' && row.superseded_by_seal_id.length > 0
        ? { supersededBySealId: row.superseded_by_seal_id }
        : {}),
    };
  }

  async findSealByHash(hash: string): Promise<SelfDeclarationSeal | null> {
    await this.#ensureSealExtendedColumns();
    const cleanHash = hash.trim().toLowerCase();
    if (cleanHash.length === 0) return null;
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{
          seal_id: string;
          partition_id: string;
          project_title: string;
          declarant_name: string;
          technical_registry_code: string;
          payload_sha256: string;
          verification_path: string;
          issued_at: string | Date;
          technical_document_ref: string | null;
          declaration_sha256: string | null;
          revoked_at: string | Date | null;
          revocation_reason: string | null;
          superseded_by_seal_id: string | null;
        }>(
          `SELECT seal_id, partition_id, project_title, declarant_name,
                  technical_registry_code, payload_sha256, verification_path, issued_at,
                  technical_document_ref, declaration_sha256, revoked_at, revocation_reason, superseded_by_seal_id
           FROM self_declaration_seals
           WHERE payload_sha256 = $1 OR declaration_sha256 = $1
           LIMIT 1`,
          [cleanHash],
        );
        const row = res.rows[0];
        if (!row) return null;
        return this.#mapSealRow(row);
      },
      { publicSealLookup: true },
    );
  }

  async revokeSeal(
    sealId: string,
    reason: string,
    organizationId = DEFAULT_LOCAL_ORGANIZATION_ID,
    supersededBySealId?: string | null,
  ): Promise<{
    readonly found: boolean;
    readonly forbiddenCrossTenant: boolean;
    readonly revoked: boolean;
    readonly seal: SelfDeclarationSeal | null;
  }> {
    await this.#ensureSealExtendedColumns();
    const cleanId = sealId.trim();
    const orgId = normalizeOrganizationId(organizationId);
    const cleanReason = reason.trim() || 'Revogado pelo declarante';
    const cleanSuperseded =
      typeof supersededBySealId === 'string' && supersededBySealId.trim().length > 0
        ? supersededBySealId.trim()
        : null;
    if (cleanId.length === 0) {
      return { found: false, forbiddenCrossTenant: false, revoked: false, seal: null };
    }

    const ownerRow = await this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{ organization_id: string }>(
          `SELECT organization_id
           FROM self_declaration_seals
           WHERE seal_id = $1
           LIMIT 1`,
          [cleanId],
        );
        return res.rows[0] ?? null;
      },
      { publicSealLookup: true },
    );
    if (!ownerRow) {
      return { found: false, forbiddenCrossTenant: false, revoked: false, seal: null };
    }
    if (ownerRow.organization_id !== orgId) {
      return { found: true, forbiddenCrossTenant: true, revoked: false, seal: null };
    }

    return this.#runInTenantTx(orgId, async (tx) => {
      const res = await tx.query<{
        seal_id: string;
        partition_id: string;
        project_title: string;
        declarant_name: string;
        technical_registry_code: string;
        payload_sha256: string;
        verification_path: string;
        issued_at: string | Date;
        technical_document_ref: string | null;
        declaration_sha256: string | null;
        revoked_at: string | Date | null;
        revocation_reason: string | null;
        superseded_by_seal_id: string | null;
      }>(
        `UPDATE self_declaration_seals
         SET revoked_at = COALESCE(revoked_at, NOW()),
             revocation_reason = $2,
             superseded_by_seal_id = COALESCE($3, superseded_by_seal_id)
         WHERE seal_id = $1 AND organization_id = $4
         RETURNING seal_id, partition_id, project_title, declarant_name,
                   technical_registry_code, payload_sha256, verification_path, issued_at,
                   technical_document_ref, declaration_sha256, revoked_at, revocation_reason, superseded_by_seal_id`,
        [cleanId, cleanReason, cleanSuperseded, orgId],
      );
      const row = res.rows[0];
      if (!row) {
        return { found: false, forbiddenCrossTenant: false, revoked: false, seal: null };
      }
      return {
        found: true,
        forbiddenCrossTenant: false,
        revoked: true,
        seal: this.#mapSealRow(row),
      };
    });
  }

  async createConsultingIntake(
    input: ConsultingIntakeInput,
    organizationId = DEFAULT_LOCAL_ORGANIZATION_ID,
  ): Promise<{ intakeId: string }> {
    const orgId = normalizeOrganizationId(organizationId);
    const intakeId = `intake-${globalThis.crypto.randomUUID()}`;
    const normalizedEmail = input.requesterEmail.trim().toLowerCase();

    await this.#runInTenantTx(
      orgId,
      async (tx) => {
        await tx.query(
          `INSERT INTO consulting_intakes (
             intake_id, organization_id, requester_name, requester_email, organization_name,
             team_size, scope, verticals, notes
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::text[], $9)`,
          [
            intakeId,
            orgId,
            input.requesterName.trim(),
            normalizedEmail,
            input.organizationName.trim(),
            input.teamSize,
            input.scope,
            [...input.verticals],
            (input.notes ?? '').trim(),
          ],
        );

        await tx.query(
          `INSERT INTO lgpd_audit_log (
             audit_id, organization_id, subject_email, event_type, legal_basis, details
           ) VALUES ($1, $2, $3, 'consent_granted', 'contract_execution', $4::jsonb)`,
          [
            `lgpd-${globalThis.crypto.randomUUID()}`,
            orgId,
            normalizedEmail,
            JSON.stringify({ intakeId, scope: input.scope }),
          ],
        );
      },
      { ensureOrg: true },
    );

    return { intakeId };
  }

  async exportSubjectData(
    email: string,
    organizationId = DEFAULT_LOCAL_ORGANIZATION_ID,
  ): Promise<{
    subjectEmail: string;
    exportedAtIso: string;
    consultingIntakes: readonly Record<string, unknown>[];
    auditEvents: readonly Record<string, unknown>[];
  }> {
    const orgId = normalizeOrganizationId(organizationId);
    const normalizedEmail = email.trim().toLowerCase();

    return this.#runInTenantTx(
      orgId,
      async (tx) => {
        await tx.query(
          `INSERT INTO lgpd_audit_log (
             audit_id, organization_id, subject_email, event_type, legal_basis, details
           ) VALUES ($1, $2, $3, 'data_exported', 'data_subject_right', '{}'::jsonb)`,
          [`lgpd-${globalThis.crypto.randomUUID()}`, orgId, normalizedEmail],
        );

        const intakes = await tx.query<Record<string, unknown>>(
          `SELECT intake_id, requester_name, organization_name, team_size, scope, verticals, created_at
           FROM consulting_intakes
           WHERE lower(requester_email) = $1
           ORDER BY created_at DESC`,
          [normalizedEmail],
        );

        const audits = await tx.query<Record<string, unknown>>(
          `SELECT audit_id, event_type, legal_basis, details, recorded_at
           FROM lgpd_audit_log
           WHERE lower(subject_email) = $1
           ORDER BY recorded_at DESC`,
          [normalizedEmail],
        );

        return {
          subjectEmail: normalizedEmail,
          exportedAtIso: new Date().toISOString(),
          consultingIntakes: intakes.rows,
          auditEvents: audits.rows,
        };
      },
      { ensureOrg: true },
    );
  }

  async getMcpIdempotencyReply(
    cacheKey: string,
    organizationId?: string,
  ): Promise<McpIdempotencyReply | null> {
    const useTenantScope = organizationId !== undefined;
    const resolvedOrg = useTenantScope ? normalizeOrganizationId(organizationId) : null;

    return this.#runInTenantTx(
      resolvedOrg,
      async (tx) => {
        const res = await tx.query<{ status_code: number; body_text: string }>(
          `SELECT status_code, body_text
           FROM mcp_idempotency_cache
           WHERE cache_key = $1
           LIMIT 1`,
          [cacheKey],
        );
        const row = res.rows[0];
        if (!row) return null;
        return {
          status: row.status_code,
          bodyText: row.body_text,
        };
      },
      useTenantScope ? undefined : { idempotencyLookup: true },
    );
  }

  async saveMcpIdempotencyReply(
    cacheKey: string,
    agentId: string,
    status: number,
    bodyText: string,
    organizationId = DEFAULT_LOCAL_ORGANIZATION_ID,
  ): Promise<void> {
    const orgId = normalizeOrganizationId(organizationId);
    await this.#runInTenantTx(
      orgId,
      async (tx) => {
        await tx.query(
          `INSERT INTO mcp_idempotency_cache (
             cache_key, organization_id, agent_id, status_code, body_text
           ) VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (cache_key) DO NOTHING`,
          [cacheKey, orgId, agentId, status, bodyText],
        );
      },
      { ensureOrg: true },
    );
  }

  async saveServerlessBillingOrder(order: PersistedServerlessBillingOrder): Promise<void> {
    await this.#ensureServerlessRuntimeAuthSchema();
    const orgId = normalizeOrganizationId(order.organizationId || DEFAULT_LOCAL_ORGANIZATION_ID);
    await this.#runInTenantTx(
      orgId,
      async (tx) => {
        await tx.query(
          `INSERT INTO ecbyts_billing_serverless.billing_orders_state (
             checkout_session_id, organization_id, idempotency_key, provider, status, order_json, updated_at
           ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::timestamptz)
           ON CONFLICT (checkout_session_id) DO UPDATE
             SET status = EXCLUDED.status,
                 order_json = EXCLUDED.order_json,
                 updated_at = EXCLUDED.updated_at`,
          [
            order.checkoutSessionId,
            orgId,
            order.idempotencyKey,
            order.provider,
            order.status,
            JSON.stringify(order),
            order.updatedAtIso,
          ],
        );
      },
    );
  }

  async findServerlessBillingOrder(
    sessionIdOrEmpty: string,
    idempotencyKeyOrEmpty = '',
  ): Promise<PersistedServerlessBillingOrder | null> {
    const cleanId = sessionIdOrEmpty.trim();
    const cleanKey = idempotencyKeyOrEmpty.trim();
    if (cleanId.length === 0 && cleanKey.length === 0) {
      return null;
    }
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{ order_json: PersistedServerlessBillingOrder }>(
          `SELECT order_json
           FROM ecbyts_billing_serverless.billing_orders_state
           WHERE ($1 <> '' AND checkout_session_id = $1)
              OR ($2 <> '' AND idempotency_key = $2)
           LIMIT 1`,
          [cleanId, cleanKey],
        );
        return res.rows[0]?.order_json ?? null;
      },
      { reconciliationWorker: true },
    );
  }

  async findServerlessBillingOrderBySubscriptionId(
    subscriptionId: string,
  ): Promise<PersistedServerlessBillingOrder | null> {
    const cleanSub = subscriptionId.trim();
    if (cleanSub.length === 0) {
      return null;
    }
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{ order_json: PersistedServerlessBillingOrder }>(
          `SELECT order_json
           FROM ecbyts_billing_serverless.billing_orders_state
           WHERE order_json->>'stripeSubscriptionId' = $1
           ORDER BY updated_at DESC
           LIMIT 1`,
          [cleanSub],
        );
        return res.rows[0]?.order_json ?? null;
      },
      { reconciliationWorker: true },
    );
  }

  async listPaidServerlessOrdersByBuyerEmail(
    buyerEmail: string,
  ): Promise<readonly PersistedServerlessBillingOrder[]> {
    const cleanEmail = buyerEmail.trim().toLowerCase();
    if (cleanEmail.length === 0) {
      return [];
    }
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{ order_json: PersistedServerlessBillingOrder }>(
          `SELECT order_json
           FROM ecbyts_billing_serverless.billing_orders_state
           WHERE status = 'paid'
             AND LOWER(COALESCE(order_json->>'customerEmail', order_json->>'buyerEmail', '')) = $1
           ORDER BY updated_at DESC
           LIMIT 50`,
          [cleanEmail],
        );
        return res.rows.map((r) => r.order_json);
      },
      { reconciliationWorker: true },
    );
  }

  async listPaidServerlessOrdersForTenantAccount(
    organizationId: string,
    authenticatedEmail: string,
  ): Promise<readonly PersistedServerlessBillingOrder[]> {
    const cleanOrg = organizationId.trim();
    const cleanEmail = authenticatedEmail.trim().toLowerCase();
    if (cleanOrg.length === 0 || cleanEmail.length === 0) {
      return [];
    }
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      cleanOrg,
      async (tx) => {
        const res = await tx.query<{ order_json: PersistedServerlessBillingOrder }>(
          `SELECT order_json
           FROM ecbyts_billing_serverless.billing_orders_state
           WHERE status = 'paid'
             AND organization_id = $1
             AND COALESCE((order_json->>'guestCheckout')::boolean, false) = false
             AND LOWER(COALESCE(order_json->>'authenticatedBuyerEmail', '')) = $2
           ORDER BY updated_at DESC
           LIMIT 100`,
          [cleanOrg, cleanEmail],
        );
        return res.rows.map((r) => r.order_json);
      },
    );
  }

  async createServerlessUserAccount(
    account: PersistedServerlessUserAccount,
  ): Promise<{ readonly created: boolean; readonly account: PersistedServerlessUserAccount | null }> {
    const cleanEmail = account.email.trim().toLowerCase();
    const orgId = normalizeOrganizationId(account.organizationId);
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      orgId,
      async (tx) => {
        const mapAcctRow = (r: {
          email: string;
          account_id: string;
          organization_id: string;
          password_salt: string;
          password_hash: string;
          role: string;
          created_at: string | Date;
        }): PersistedServerlessUserAccount => ({
          email: r.email,
          accountId: r.account_id,
          organizationId: r.organization_id,
          passwordSalt: r.password_salt,
          passwordHash: r.password_hash,
          role: r.role,
          createdAtIso:
            r.created_at instanceof Date
              ? r.created_at.toISOString()
              : new Date(r.created_at).toISOString(),
        });
        const res = await tx.query<{
          email: string;
          account_id: string;
          organization_id: string;
          password_salt: string;
          password_hash: string;
          role: string;
          created_at: string | Date;
        }>(
          `INSERT INTO ecbyts_billing_serverless.serverless_user_accounts (
             email, account_id, organization_id, password_salt, password_hash, role, created_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7::timestamptz)
           ON CONFLICT (email) DO NOTHING
           RETURNING email, account_id, organization_id, password_salt, password_hash, role, created_at`,
          [
            cleanEmail,
            account.accountId,
            orgId,
            account.passwordSalt,
            account.passwordHash,
            account.role,
            account.createdAtIso,
          ],
        );
        const row = res.rows[0];
        if (!row) {
          const existingRes = await tx.query<{
            email: string;
            account_id: string;
            organization_id: string;
            password_salt: string;
            password_hash: string;
            role: string;
            created_at: string | Date;
          }>(
            `SELECT email, account_id, organization_id, password_salt, password_hash, role, created_at
             FROM ecbyts_billing_serverless.serverless_user_accounts
             WHERE email = $1
             LIMIT 1`,
            [cleanEmail],
          );
          const existingRow = existingRes.rows[0];
          return {
            created: false,
            account: existingRow ? mapAcctRow(existingRow) : null,
          };
        }
        return {
          created: true,
          account: mapAcctRow(row),
        };
      },
      { authSessionLookup: true },
    );
  }

  async findServerlessUserAccount(email: string): Promise<PersistedServerlessUserAccount | null> {
    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail.length === 0) return null;
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{
          email: string;
          account_id: string;
          organization_id: string;
          password_salt: string;
          password_hash: string;
          role: string;
          created_at: string | Date;
        }>(
          `SELECT email, account_id, organization_id, password_salt, password_hash, role, created_at
           FROM ecbyts_billing_serverless.serverless_user_accounts
           WHERE email = $1
           LIMIT 1`,
          [cleanEmail],
        );
        const row = res.rows[0];
        if (!row) return null;
        return {
          email: row.email,
          accountId: row.account_id,
          organizationId: row.organization_id,
          passwordSalt: row.password_salt,
          passwordHash: row.password_hash,
          role: row.role,
          createdAtIso:
            row.created_at instanceof Date
              ? row.created_at.toISOString()
              : new Date(row.created_at).toISOString(),
        };
      },
      { authSessionLookup: true },
    );
  }

  async deleteServerlessUserAccount(email: string, organizationId: string): Promise<void> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanOrg = organizationId.trim();
    if (cleanEmail.length === 0 || cleanOrg.length === 0) return;
    await this.#ensureServerlessRuntimeAuthSchema();
    await this.#runInTenantTx(
      cleanOrg,
      async (tx) => {
        await tx.query(
          `DELETE FROM ecbyts_billing_serverless.serverless_mfa_enrollments
           WHERE email = $1 AND organization_id = $2`,
          [cleanEmail, cleanOrg],
        );
        await tx.query(
          `DELETE FROM ecbyts_billing_serverless.serverless_user_accounts
           WHERE email = $1 AND organization_id = $2`,
          [cleanEmail, cleanOrg],
        );
      },
    );
  }

  async saveServerlessUserSession(session: PersistedServerlessUserSession): Promise<void> {
    const orgId = normalizeOrganizationId(session.organizationId || DEFAULT_LOCAL_ORGANIZATION_ID);
    await this.#ensureServerlessRuntimeAuthSchema();
    await this.#runInTenantTx(
      orgId,
      async (tx) => {
        await tx.query(
          `INSERT INTO ecbyts_billing_serverless.serverless_user_sessions (
             session_id, family_id, email, organization_id, role, refresh_token_hash,
             device_label, ip_hint, created_at, last_seen_at, expires_at,
             family_absolute_expires_at, rotated_at, revoked_at, revoked_reason, mfa_verified_at
           ) VALUES (
             $1, $2, $3, $4, $5, $6,
             $7, $8, $9::timestamptz, $10::timestamptz, $11::timestamptz,
             $12::timestamptz, $13::timestamptz, $14::timestamptz, $15, $16::timestamptz
           )
           ON CONFLICT (session_id) DO UPDATE
             SET last_seen_at = EXCLUDED.last_seen_at,
                 expires_at = EXCLUDED.expires_at,
                 rotated_at = COALESCE(EXCLUDED.rotated_at, ecbyts_billing_serverless.serverless_user_sessions.rotated_at),
                 revoked_at = COALESCE(EXCLUDED.revoked_at, ecbyts_billing_serverless.serverless_user_sessions.revoked_at),
                 revoked_reason = COALESCE(EXCLUDED.revoked_reason, ecbyts_billing_serverless.serverless_user_sessions.revoked_reason),
                 mfa_verified_at = COALESCE(EXCLUDED.mfa_verified_at, ecbyts_billing_serverless.serverless_user_sessions.mfa_verified_at)`,
          [
            session.sessionId,
            session.familyId,
            session.email.trim().toLowerCase(),
            orgId,
            session.role,
            session.refreshTokenHash,
            session.deviceLabel,
            session.ipHint,
            session.createdAtIso,
            session.lastSeenIso,
            session.expiresAtIso,
            session.familyAbsoluteExpiresAtIso,
            session.rotatedAtIso,
            session.revokedAtIso,
            session.revokedReason,
            session.mfaVerifiedAtIso,
          ],
        );
      },
    );
  }

  #mapSessionRow(row: {
    session_id: string;
    family_id: string;
    email: string;
    organization_id: string;
    role: string;
    refresh_token_hash: string;
    device_label: string;
    ip_hint: string;
    created_at: string | Date;
    last_seen_at: string | Date;
    expires_at: string | Date;
    family_absolute_expires_at: string | Date;
    rotated_at: string | Date | null;
    revoked_at: string | Date | null;
    revoked_reason: string | null;
    mfa_verified_at: string | Date | null;
  }): PersistedServerlessUserSession {
    const toIso = (val: string | Date): string =>
      val instanceof Date ? val.toISOString() : new Date(val).toISOString();
    const toNullableIso = (val: string | Date | null): string | null =>
      val === null || val === undefined ? null : toIso(val);
    return {
      sessionId: row.session_id,
      familyId: row.family_id,
      email: row.email,
      organizationId: row.organization_id,
      role: row.role,
      refreshTokenHash: row.refresh_token_hash,
      deviceLabel: row.device_label,
      ipHint: row.ip_hint,
      createdAtIso: toIso(row.created_at),
      lastSeenIso: toIso(row.last_seen_at),
      expiresAtIso: toIso(row.expires_at),
      familyAbsoluteExpiresAtIso: toIso(row.family_absolute_expires_at),
      rotatedAtIso: toNullableIso(row.rotated_at),
      revokedAtIso: toNullableIso(row.revoked_at),
      revokedReason: row.revoked_reason ?? null,
      mfaVerifiedAtIso: toNullableIso(row.mfa_verified_at),
    };
  }

  async isServerlessSessionActive(
    sessionId: string,
    expectedEmail?: string,
    expectedOrganizationId?: string,
    expectedFamilyId?: string,
  ): Promise<{ readonly active: boolean; readonly mfaVerifiedAtIso: string | null }> {
    const cleanSid = sessionId.trim();
    if (cleanSid.length === 0) {
      return { active: false, mfaVerifiedAtIso: null };
    }
    const scopedOrg =
      expectedOrganizationId !== undefined && expectedOrganizationId.trim().length > 0
        ? normalizeOrganizationId(expectedOrganizationId)
        : null;
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      scopedOrg,
      async (tx) => {
        const res = await tx.query<{
          email: string;
          organization_id: string;
          family_id: string;
          expires_at: string | Date;
          family_absolute_expires_at: string | Date;
          revoked_at: string | Date | null;
          mfa_verified_at: string | Date | null;
        }>(
          `SELECT email, organization_id, family_id, expires_at, family_absolute_expires_at, revoked_at, mfa_verified_at
           FROM ecbyts_billing_serverless.serverless_user_sessions
           WHERE session_id = $1
           LIMIT 1`,
          [cleanSid],
        );
        const row = res.rows[0];
        if (!row) {
          return { active: false, mfaVerifiedAtIso: null };
        }
        if (row.revoked_at !== null && row.revoked_at !== undefined) {
          return { active: false, mfaVerifiedAtIso: null };
        }
        const nowMs = Date.now();
        const expMs =
          row.expires_at instanceof Date ? row.expires_at.getTime() : Date.parse(String(row.expires_at));
        const famExpMs =
          row.family_absolute_expires_at instanceof Date
            ? row.family_absolute_expires_at.getTime()
            : Date.parse(String(row.family_absolute_expires_at));
        if (!Number.isFinite(expMs) || expMs <= nowMs || !Number.isFinite(famExpMs) || famExpMs <= nowMs) {
          return { active: false, mfaVerifiedAtIso: null };
        }
        if (expectedEmail !== undefined && row.email !== expectedEmail.trim().toLowerCase()) {
          return { active: false, mfaVerifiedAtIso: null };
        }
        if (expectedOrganizationId !== undefined && row.organization_id !== expectedOrganizationId) {
          return { active: false, mfaVerifiedAtIso: null };
        }
        if (expectedFamilyId !== undefined && row.family_id !== expectedFamilyId) {
          return { active: false, mfaVerifiedAtIso: null };
        }
        const mfaIso =
          row.mfa_verified_at === null || row.mfa_verified_at === undefined
            ? null
            : row.mfa_verified_at instanceof Date
              ? row.mfa_verified_at.toISOString()
              : new Date(row.mfa_verified_at).toISOString();
        return { active: true, mfaVerifiedAtIso: mfaIso };
      },
      { authSessionLookup: true },
    );
  }

  async findServerlessUserSessionByRefreshHash(
    refreshTokenHash: string,
  ): Promise<PersistedServerlessUserSession | null> {
    const cleanHash = refreshTokenHash.trim();
    if (cleanHash.length === 0) return null;
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{
          session_id: string;
          family_id: string;
          email: string;
          organization_id: string;
          role: string;
          refresh_token_hash: string;
          device_label: string;
          ip_hint: string;
          created_at: string | Date;
          last_seen_at: string | Date;
          expires_at: string | Date;
          family_absolute_expires_at: string | Date;
          rotated_at: string | Date | null;
          revoked_at: string | Date | null;
          revoked_reason: string | null;
          mfa_verified_at: string | Date | null;
        }>(
          `SELECT session_id, family_id, email, organization_id, role, refresh_token_hash,
                  device_label, ip_hint, created_at, last_seen_at, expires_at,
                  family_absolute_expires_at, rotated_at, revoked_at, revoked_reason, mfa_verified_at
           FROM ecbyts_billing_serverless.serverless_user_sessions
           WHERE refresh_token_hash = $1
           LIMIT 1`,
          [cleanHash],
        );
        const row = res.rows[0];
        return row ? this.#mapSessionRow(row) : null;
      },
      { authSessionLookup: true },
    );
  }

  async listServerlessSessionsByFamily(
    familyId: string,
  ): Promise<readonly PersistedServerlessUserSession[]> {
    const cleanFam = familyId.trim();
    if (cleanFam.length === 0) return [];
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{
          session_id: string;
          family_id: string;
          email: string;
          organization_id: string;
          role: string;
          refresh_token_hash: string;
          device_label: string;
          ip_hint: string;
          created_at: string | Date;
          last_seen_at: string | Date;
          expires_at: string | Date;
          family_absolute_expires_at: string | Date;
          rotated_at: string | Date | null;
          revoked_at: string | Date | null;
          revoked_reason: string | null;
          mfa_verified_at: string | Date | null;
        }>(
          `SELECT session_id, family_id, email, organization_id, role, refresh_token_hash,
                  device_label, ip_hint, created_at, last_seen_at, expires_at,
                  family_absolute_expires_at, rotated_at, revoked_at, revoked_reason, mfa_verified_at
           FROM ecbyts_billing_serverless.serverless_user_sessions
           WHERE family_id = $1`,
          [cleanFam],
        );
        return res.rows.map((r) => this.#mapSessionRow(r));
      },
      { authSessionLookup: true },
    );
  }

  async listActiveServerlessUserSessions(
    email: string,
    organizationId: string,
  ): Promise<readonly PersistedServerlessUserSession[]> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanOrg = organizationId.trim();
    if (cleanEmail.length === 0 || cleanOrg.length === 0) return [];
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      cleanOrg,
      async (tx) => {
        const res = await tx.query<{
          session_id: string;
          family_id: string;
          email: string;
          organization_id: string;
          role: string;
          refresh_token_hash: string;
          device_label: string;
          ip_hint: string;
          created_at: string | Date;
          last_seen_at: string | Date;
          expires_at: string | Date;
          family_absolute_expires_at: string | Date;
          rotated_at: string | Date | null;
          revoked_at: string | Date | null;
          revoked_reason: string | null;
          mfa_verified_at: string | Date | null;
        }>(
          `SELECT session_id, family_id, email, organization_id, role, refresh_token_hash,
                  device_label, ip_hint, created_at, last_seen_at, expires_at,
                  family_absolute_expires_at, rotated_at, revoked_at, revoked_reason, mfa_verified_at
           FROM ecbyts_billing_serverless.serverless_user_sessions
           WHERE email = $1
             AND organization_id = $2
             AND session_id NOT LIKE 'mcp_tok:%'
             AND revoked_at IS NULL
             AND rotated_at IS NULL
             AND expires_at > NOW()
             AND family_absolute_expires_at > NOW()
           ORDER BY last_seen_at DESC`,
          [cleanEmail, cleanOrg],
        );
        return res.rows.map((r) => this.#mapSessionRow(r));
      },
    );
  }

  async revokeServerlessSessionById(
    sessionId: string,
    expectedEmail: string,
    expectedOrganizationId: string,
    reason = 'user_single_logout',
  ): Promise<{ readonly found: boolean; readonly forbiddenIdor: boolean; readonly revoked: boolean }> {
    const cleanSid = sessionId.trim();
    const cleanEmail = expectedEmail.trim().toLowerCase();
    if (cleanSid.length === 0) {
      return { found: false, forbiddenIdor: false, revoked: false };
    }
    const scopedOrg =
      expectedOrganizationId.trim().length > 0
        ? normalizeOrganizationId(expectedOrganizationId)
        : null;
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      scopedOrg,
      async (tx) => {
        const lookup = await tx.query<{
          email: string;
          organization_id: string;
          revoked_at: string | Date | null;
        }>(
          `SELECT email, organization_id, revoked_at
           FROM ecbyts_billing_serverless.serverless_user_sessions
           WHERE session_id = $1
           LIMIT 1`,
          [cleanSid],
        );
        const row = lookup.rows[0];
        if (!row) {
          return { found: false, forbiddenIdor: false, revoked: false };
        }
        if (row.email !== cleanEmail || row.organization_id !== expectedOrganizationId) {
          return { found: true, forbiddenIdor: true, revoked: false };
        }
        if (row.revoked_at !== null && row.revoked_at !== undefined) {
          return { found: true, forbiddenIdor: false, revoked: false };
        }
        await tx.query(
          `UPDATE ecbyts_billing_serverless.serverless_user_sessions
           SET revoked_at = NOW(),
               revoked_reason = $2
           WHERE session_id = $1`,
          [cleanSid, reason],
        );
        return { found: true, forbiddenIdor: false, revoked: true };
      },
      { authSessionLookup: true },
    );
  }

  async revokeServerlessUserOrgSessions(
    email: string,
    organizationId: string,
    reason = 'user_revoke_all_devices',
  ): Promise<number> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanOrg = organizationId.trim();
    if (cleanEmail.length === 0 || cleanOrg.length === 0) return 0;
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      cleanOrg,
      async (tx) => {
        const res = await tx.query<{ session_id: string }>(
          `UPDATE ecbyts_billing_serverless.serverless_user_sessions
           SET revoked_at = NOW(),
               revoked_reason = $3
           WHERE email = $1
             AND organization_id = $2
             AND revoked_at IS NULL
           RETURNING session_id`,
          [cleanEmail, cleanOrg, reason],
        );
        return res.rows.length;
      },
    );
  }

  async revokeServerlessSessionFamily(
    familyId: string,
    reason = 'refresh_token_reuse_detected',
  ): Promise<number> {
    const cleanFam = familyId.trim();
    if (cleanFam.length === 0) return 0;
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{ session_id: string }>(
          `UPDATE ecbyts_billing_serverless.serverless_user_sessions
           SET revoked_at = NOW(),
               revoked_reason = $2
           WHERE family_id = $1
             AND revoked_at IS NULL
           RETURNING session_id`,
          [cleanFam, reason],
        );
        return res.rows.length;
      },
      { authSessionLookup: true },
    );
  }

  async isServerlessMcpTokenRevoked(jtiKey: string): Promise<boolean> {
    const cleanKey = jtiKey.trim();
    if (cleanKey.length === 0) return false;
    const sessionId = `mcp_tok:${cleanKey}`;
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{ revoked_at: string | Date | null }>(
          `SELECT revoked_at
           FROM ecbyts_billing_serverless.serverless_user_sessions
           WHERE session_id = $1
           LIMIT 1`,
          [sessionId],
        );
        const row = res.rows[0];
        return row !== undefined && row.revoked_at !== null && row.revoked_at !== undefined;
      },
      { authSessionLookup: true },
    );
  }

  async getServerlessMcpTokenOwner(
    jtiKey: string,
  ): Promise<{
    readonly email: string;
    readonly organizationId: string;
    readonly revokedAtIso: string | null;
  } | null> {
    const cleanKey = jtiKey.trim();
    if (cleanKey.length === 0) return null;
    const sessionId = `mcp_tok:${cleanKey}`;
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{
          email: string;
          organization_id: string;
          revoked_at: string | Date | null;
        }>(
          `SELECT email, organization_id, revoked_at
           FROM ecbyts_billing_serverless.serverless_user_sessions
           WHERE session_id = $1
           LIMIT 1`,
          [sessionId],
        );
        const row = res.rows[0];
        if (!row) return null;
        const revokedAtIso =
          row.revoked_at === null || row.revoked_at === undefined
            ? null
            : row.revoked_at instanceof Date
              ? row.revoked_at.toISOString()
              : new Date(row.revoked_at).toISOString();
        return {
          email: row.email,
          organizationId: row.organization_id,
          revokedAtIso,
        };
      },
      { authSessionLookup: true },
    );
  }

  async revokeServerlessMcpToken(input: {
    readonly jtiKey: string;
    readonly organizationId: string;
    readonly email: string;
    readonly role: string;
    readonly agentId?: string;
    readonly reason?: string;
    readonly expiresAtIso?: string;
  }): Promise<{
    readonly found: boolean;
    readonly forbiddenCrossTenant: boolean;
    readonly revoked: boolean;
  }> {
    const cleanKey = input.jtiKey.trim();
    const orgId = normalizeOrganizationId(input.organizationId || DEFAULT_LOCAL_ORGANIZATION_ID);
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanReason = (input.reason ?? 'mcp_token_revoked').trim() || 'mcp_token_revoked';
    if (cleanKey.length === 0 || cleanEmail.length === 0) {
      return { found: false, forbiddenCrossTenant: false, revoked: false };
    }
    const sessionId = `mcp_tok:${cleanKey}`;
    const familyId = `mcp_agent:${(input.agentId ?? 'revoked-agent').trim() || 'revoked-agent'}`;
    const nowIso = new Date().toISOString();
    const expIso =
      typeof input.expiresAtIso === 'string' && Number.isFinite(Date.parse(input.expiresAtIso))
        ? input.expiresAtIso
        : new Date(Date.now() + 86_400_000).toISOString();
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      orgId,
      async (tx) => {
        const lookup = await tx.query<{
          organization_id: string;
          revoked_at: string | Date | null;
        }>(
          `SELECT organization_id, revoked_at
           FROM ecbyts_billing_serverless.serverless_user_sessions
           WHERE session_id = $1
           LIMIT 1`,
          [sessionId],
        );
        const existing = lookup.rows[0];
        if (existing) {
          if (existing.organization_id !== orgId) {
            return { found: true, forbiddenCrossTenant: true, revoked: false };
          }
          await tx.query(
            `UPDATE ecbyts_billing_serverless.serverless_user_sessions
             SET revoked_at = COALESCE(revoked_at, NOW()),
                 revoked_reason = $2
             WHERE session_id = $1 AND organization_id = $3`,
            [sessionId, cleanReason, orgId],
          );
          return { found: true, forbiddenCrossTenant: false, revoked: true };
        }
        await tx.query(
          `INSERT INTO ecbyts_billing_serverless.serverless_user_sessions (
             session_id, family_id, email, organization_id, role, refresh_token_hash,
             device_label, ip_hint, created_at, last_seen_at, expires_at,
             family_absolute_expires_at, rotated_at, revoked_at, revoked_reason, mfa_verified_at
           ) VALUES (
             $1, $2, $3, $4, $5, '',
             $6, 'mcp', $7::timestamptz, $7::timestamptz, $8::timestamptz,
             $8::timestamptz, NULL, NOW(), $9, NULL
           )
           ON CONFLICT (session_id) DO UPDATE
             SET revoked_at = COALESCE(ecbyts_billing_serverless.serverless_user_sessions.revoked_at, NOW()),
                 revoked_reason = EXCLUDED.revoked_reason`,
          [
            sessionId,
            familyId,
            cleanEmail,
            orgId,
            input.role || 'analyst',
            `MCP Agent: ${(input.agentId ?? 'revoked-agent').trim() || 'revoked-agent'}`,
            nowIso,
            expIso,
            cleanReason,
          ],
        );
        return { found: false, forbiddenCrossTenant: false, revoked: true };
      },
      { authSessionLookup: true },
    );
  }

  async listServerlessMcpTokens(
    organizationId: string,
  ): Promise<readonly PersistedServerlessUserSession[]> {
    const orgId = normalizeOrganizationId(organizationId || DEFAULT_LOCAL_ORGANIZATION_ID);
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      orgId,
      async (tx) => {
        const res = await tx.query<{
          session_id: string;
          family_id: string;
          email: string;
          organization_id: string;
          role: string;
          refresh_token_hash: string;
          device_label: string;
          ip_hint: string;
          created_at: string | Date;
          last_seen_at: string | Date;
          expires_at: string | Date;
          family_absolute_expires_at: string | Date;
          rotated_at: string | Date | null;
          revoked_at: string | Date | null;
          revoked_reason: string | null;
          mfa_verified_at: string | Date | null;
        }>(
          `SELECT session_id, family_id, email, organization_id, role, refresh_token_hash,
                  device_label, ip_hint, created_at, last_seen_at, expires_at,
                  family_absolute_expires_at, rotated_at, revoked_at, revoked_reason, mfa_verified_at
           FROM ecbyts_billing_serverless.serverless_user_sessions
           WHERE organization_id = $1
             AND session_id LIKE 'mcp_tok:%'
           ORDER BY created_at DESC
           LIMIT 100`,
          [orgId],
        );
        return res.rows.map((r) => this.#mapSessionRow(r));
      },
    );
  }

  async getServerlessMfaEnrollment(
    email: string,
    organizationId: string,
  ): Promise<PersistedServerlessMfaEnrollment | null> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanOrg = organizationId.trim();
    if (cleanEmail.length === 0 || cleanOrg.length === 0) return null;
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      cleanOrg,
      async (tx) => {
        const res = await tx.query<{
          email: string;
          organization_id: string;
          mfa_secret_base32: string;
          mfa_last_accepted_step: string | number | null;
        }>(
          `SELECT email, organization_id, mfa_secret_base32, mfa_last_accepted_step
           FROM ecbyts_billing_serverless.serverless_mfa_enrollments
           WHERE organization_id = $1 AND email = $2
           LIMIT 1`,
          [cleanOrg, cleanEmail],
        );
        const row = res.rows[0];
        if (!row) return null;
        const parsedStep =
          row.mfa_last_accepted_step !== null && row.mfa_last_accepted_step !== undefined
            ? Number(row.mfa_last_accepted_step)
            : undefined;
        return {
          email: row.email,
          organizationId: row.organization_id,
          mfaSecretBase32: row.mfa_secret_base32,
          ...(parsedStep !== undefined && Number.isFinite(parsedStep)
            ? { mfaLastAcceptedStep: parsedStep }
            : {}),
        };
      },
    );
  }

  async saveServerlessMfaEnrollment(enrollment: PersistedServerlessMfaEnrollment): Promise<void> {
    const cleanEmail = enrollment.email.trim().toLowerCase();
    const orgId = normalizeOrganizationId(enrollment.organizationId);
    await this.#ensureServerlessRuntimeAuthSchema();
    await this.#runInTenantTx(
      orgId,
      async (tx) => {
        await tx.query(
          `INSERT INTO ecbyts_billing_serverless.serverless_mfa_enrollments (
             organization_id, email, mfa_secret_base32, mfa_last_accepted_step, updated_at
           ) VALUES ($1, $2, $3, $4, NOW())
           ON CONFLICT (organization_id, email) DO UPDATE
             SET mfa_secret_base32 = EXCLUDED.mfa_secret_base32,
                 mfa_last_accepted_step = EXCLUDED.mfa_last_accepted_step,
                 updated_at = NOW()`,
          [
            orgId,
            cleanEmail,
            enrollment.mfaSecretBase32,
            enrollment.mfaLastAcceptedStep ?? null,
          ],
        );
      },
    );
  }

  async getServerlessWebhookReplay(
    dedupeKey: string,
  ): Promise<PersistedServerlessWebhookReplay | null> {
    const cleanKey = dedupeKey.trim();
    if (cleanKey.length === 0) return null;
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{ status_code: number; payload_json: Record<string, unknown> }>(
          `SELECT status_code, payload_json
           FROM ecbyts_billing_serverless.webhook_processed_events
           WHERE dedupe_key = $1
             AND processing_state = 'processed'
           LIMIT 1`,
          [cleanKey],
        );
        const row = res.rows[0];
        if (!row) return null;
        return {
          status: row.status_code,
          payload: row.payload_json,
        };
      },
      { reconciliationWorker: true },
    );
  }

  async claimServerlessWebhookEvent(
    dedupeKey: string,
    provider: 'stripe' | 'mercado_pago',
    eventId: string,
    nowIso = new Date().toISOString(),
  ): Promise<ServerlessWebhookClaimOutcome> {
    const cleanKey = dedupeKey.trim();
    const cleanEventId = eventId.trim();
    if (cleanKey.length === 0 || cleanEventId.length === 0) {
      return { outcome: 'claimed' };
    }
    await this.#ensureServerlessRuntimeAuthSchema();
    const nowMs = Number.isFinite(Date.parse(nowIso)) ? Date.parse(nowIso) : Date.now();
    const resolvedNowIso = new Date(nowMs).toISOString();
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const ins = await tx.query<{ processing_state: string }>(
          `INSERT INTO ecbyts_billing_serverless.webhook_processed_events (
             dedupe_key, provider, event_id, status_code, processing_state, payload_json, processed_at
           ) VALUES ($1, $2, $3, 102, 'processing', '{"status":"processing"}'::jsonb, $4::timestamptz)
           ON CONFLICT (dedupe_key) DO NOTHING
           RETURNING processing_state`,
          [cleanKey, provider, cleanEventId, resolvedNowIso],
        );
        if (ins.rows.length > 0) {
          return { outcome: 'claimed' } as const;
        }
        const existing = await tx.query<{
          status_code: number;
          processing_state: 'processing' | 'processed' | 'pending_reconciliation';
          payload_json: Record<string, unknown>;
          processed_at: string | Date;
        }>(
          `SELECT status_code, processing_state, payload_json, processed_at
           FROM ecbyts_billing_serverless.webhook_processed_events
           WHERE dedupe_key = $1
           FOR UPDATE`,
          [cleanKey],
        );
        const row = existing.rows[0];
        if (!row) {
          return { outcome: 'claimed' } as const;
        }
        if (row.processing_state === 'processed') {
          return {
            outcome: 'replay',
            status: row.status_code,
            payload: row.payload_json,
          } as const;
        }
        if (row.processing_state === 'processing') {
          const claimedAtMs =
            row.processed_at instanceof Date
              ? row.processed_at.getTime()
              : Date.parse(String(row.processed_at));
          if (Number.isFinite(claimedAtMs) && nowMs - claimedAtMs < 90_000) {
            return { outcome: 'in_progress' } as const;
          }
        }
        await tx.query(
          `UPDATE ecbyts_billing_serverless.webhook_processed_events
           SET status_code = 102,
               processing_state = 'processing',
               processed_at = $2::timestamptz
           WHERE dedupe_key = $1`,
          [cleanKey, resolvedNowIso],
        );
        return { outcome: 'claimed' } as const;
      },
      { reconciliationWorker: true },
    );
  }

  async releaseServerlessWebhookClaim(dedupeKey: string): Promise<void> {
    const cleanKey = dedupeKey.trim();
    if (cleanKey.length === 0) return;
    await this.#ensureServerlessRuntimeAuthSchema();
    await this.#runInTenantTx(
      null,
      async (tx) => {
        await tx.query(
          `DELETE FROM ecbyts_billing_serverless.webhook_processed_events
           WHERE dedupe_key = $1
             AND processing_state = 'processing'`,
          [cleanKey],
        );
      },
      { reconciliationWorker: true },
    );
  }

  async saveServerlessPendingWebhookReconciliation(
    dedupeKey: string,
    provider: 'stripe' | 'mercado_pago',
    eventId: string,
    payload: Record<string, unknown>,
    nowIso = new Date().toISOString(),
  ): Promise<void> {
    await this.#ensureServerlessRuntimeAuthSchema();
    await this.#runInTenantTx(
      null,
      async (tx) => {
        await tx.query(
          `INSERT INTO ecbyts_billing_serverless.webhook_processed_events (
             dedupe_key, provider, event_id, status_code, processing_state, payload_json, processed_at
           ) VALUES ($1, $2, $3, 409, 'pending_reconciliation', $4::jsonb, $5::timestamptz)
           ON CONFLICT (dedupe_key) DO UPDATE
             SET status_code = 409,
                 processing_state = 'pending_reconciliation',
                 payload_json = EXCLUDED.payload_json,
                 processed_at = EXCLUDED.processed_at
           WHERE ecbyts_billing_serverless.webhook_processed_events.processing_state <> 'processed'`,
          [dedupeKey, provider, eventId, JSON.stringify(payload), nowIso],
        );
      },
      { reconciliationWorker: true },
    );
  }

  async listPendingServerlessWebhookReconciliations(): Promise<
    readonly PersistedPendingWebhookReconciliation[]
  > {
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{
          dedupe_key: string;
          provider: 'stripe' | 'mercado_pago';
          event_id: string;
          payload_json: Record<string, unknown>;
          processed_at: string | Date;
        }>(
          `SELECT dedupe_key, provider, event_id, payload_json, processed_at
           FROM ecbyts_billing_serverless.webhook_processed_events
           WHERE processing_state = 'pending_reconciliation'
           ORDER BY processed_at ASC
           LIMIT 100`,
        );
        return res.rows.map((r) => ({
          dedupeKey: r.dedupe_key,
          provider: r.provider,
          eventId: r.event_id,
          payload: r.payload_json,
          processedAtIso:
            r.processed_at instanceof Date
              ? r.processed_at.toISOString()
              : new Date(r.processed_at).toISOString(),
        }));
      },
      { reconciliationWorker: true },
    );
  }

  async saveServerlessWebhookReplay(
    dedupeKey: string,
    provider: 'stripe' | 'mercado_pago',
    eventId: string,
    status: number,
    payload: Record<string, unknown>,
  ): Promise<void> {
    await this.#ensureServerlessRuntimeAuthSchema();
    await this.#runInTenantTx(
      null,
      async (tx) => {
        await tx.query(
          `INSERT INTO ecbyts_billing_serverless.webhook_processed_events (
             dedupe_key, provider, event_id, status_code, processing_state, payload_json, processed_at
           ) VALUES ($1, $2, $3, $4, 'processed', $5::jsonb, NOW())
           ON CONFLICT (dedupe_key) DO UPDATE
             SET status_code = EXCLUDED.status_code,
                 processing_state = 'processed',
                 payload_json = EXCLUDED.payload_json,
                 processed_at = NOW()`,
          [dedupeKey, provider, eventId, status, JSON.stringify(payload)],
        );
      },
      { reconciliationWorker: true },
    );
  }

  async claimServerlessSideEffectOnce(params: {
    readonly idempotencyKey: string;
    readonly organizationId: string;
    readonly checkoutSessionId: string;
    readonly invoiceOrPaymentKey: string;
    readonly recordedAtIso?: string;
  }): Promise<boolean> {
    const cleanKey = params.idempotencyKey.trim();
    const orgId = normalizeOrganizationId(params.organizationId || DEFAULT_LOCAL_ORGANIZATION_ID);
    const cleanSession = params.checkoutSessionId.trim();
    const cleanInv = params.invoiceOrPaymentKey.trim() || 'initial';
    if (cleanKey.length === 0 || cleanSession.length === 0) {
      return false;
    }
    const recordedIso = params.recordedAtIso ?? new Date().toISOString();
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      orgId,
      async (tx) => {
        const res = await tx.query<{ idempotency_key: string }>(
          `INSERT INTO ecbyts_billing_serverless.billing_side_effect_receipts (
             idempotency_key, organization_id, checkout_session_id, invoice_or_payment_key, recorded_at
           ) VALUES ($1, $2, $3, $4, $5::timestamptz)
           ON CONFLICT (idempotency_key) DO NOTHING
           RETURNING idempotency_key`,
          [cleanKey, orgId, cleanSession, cleanInv, recordedIso],
        );
        return res.rows.length > 0;
      },
      { reconciliationWorker: true },
    );
  }

  async consumeServerlessOneTimeToken(
    tokenJtiHash: string,
    tokenKind: 'magic_link' | 'oauth_pkce',
    expiresAtIso: string,
  ): Promise<boolean> {
    const cleanHash = tokenJtiHash.trim();
    if (cleanHash.length < 16) {
      return false;
    }
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      null,
      async (tx) => {
        await tx.query(
          `DELETE FROM ecbyts_billing_serverless.serverless_consumed_tokens
           WHERE expires_at < NOW()`,
        );
        const res = await tx.query<{ token_jti_hash: string }>(
          `INSERT INTO ecbyts_billing_serverless.serverless_consumed_tokens (
             token_jti_hash, token_kind, expires_at
           ) VALUES ($1, $2, $3::timestamptz)
           ON CONFLICT (token_jti_hash) DO NOTHING
           RETURNING token_jti_hash`,
          [cleanHash, tokenKind, expiresAtIso],
        );
        return res.rows.length > 0;
      },
      { authSessionLookup: true },
    );
  }

  async saveServerlessSupportTicket(ticket: PersistedServerlessSupportTicket): Promise<void> {
    const orgId = normalizeOrganizationId(ticket.organizationId || DEFAULT_LOCAL_ORGANIZATION_ID);
    await this.#ensureServerlessRuntimeAuthSchema();
    await this.#runInTenantTx(
      orgId,
      async (tx) => {
        await tx.query(
          `INSERT INTO ecbyts_billing_serverless.serverless_support_tickets (
             ticket_id, organization_id, requester_email, summary,
             active_route, active_sector_id, build_hash,
             locale, ticket_json, created_at
           ) VALUES (
             $1, $2, $3, $4,
             $5, $6, $7,
             $8, $9::jsonb, $10::timestamptz
           )
           ON CONFLICT (ticket_id) DO UPDATE
             SET ticket_json = EXCLUDED.ticket_json`,
          [
            ticket.ticketId,
            orgId,
            ticket.requesterEmail,
            ticket.summary,
            ticket.activeRoute,
            ticket.activeSectorId,
            ticket.buildHash,
            ticket.locale,
            JSON.stringify(ticket.ticketJson),
            ticket.createdAtIso,
          ],
        );
      },
    );
  }

  async listServerlessSupportTickets(
    organizationId?: string,
  ): Promise<readonly PersistedServerlessSupportTicket[]> {
    await this.#ensureServerlessRuntimeAuthSchema();
    const cleanOrg = organizationId !== undefined ? normalizeOrganizationId(organizationId) : null;
    return this.#runInTenantTx(
      cleanOrg,
      async (tx) => {
        const res = await tx.query<{
          ticket_id: string;
          organization_id: string;
          requester_email: string | null;
          summary: string;
          active_route: string;
          active_sector_id: string;
          build_hash: string;
          locale: string;
          ticket_json: Record<string, unknown>;
          created_at: string | Date;
        }>(
          cleanOrg !== null
            ? `SELECT ticket_id, organization_id, requester_email, summary,
                      active_route, active_sector_id, build_hash,
                      locale, ticket_json, created_at
               FROM ecbyts_billing_serverless.serverless_support_tickets
               WHERE organization_id = $1
               ORDER BY created_at DESC
               LIMIT 100`
            : `SELECT ticket_id, organization_id, requester_email, summary,
                      active_route, active_sector_id, build_hash,
                      locale, ticket_json, created_at
               FROM ecbyts_billing_serverless.serverless_support_tickets
               ORDER BY created_at DESC
               LIMIT 100`,
          cleanOrg !== null ? [cleanOrg] : [],
        );
        return res.rows.map((r) => ({
          ticketId: r.ticket_id,
          organizationId: r.organization_id,
          requesterEmail: r.requester_email,
          summary: r.summary,
          activeRoute: r.active_route,
          activeSectorId: r.active_sector_id,
          buildHash: r.build_hash,
          locale: r.locale,
          ticketJson: r.ticket_json,
          createdAtIso:
            r.created_at instanceof Date
              ? r.created_at.toISOString()
              : new Date(r.created_at).toISOString(),
        }));
      },
      cleanOrg === null ? { reconciliationWorker: true } : undefined,
    );
  }

  async enqueueServerlessNfseDraft(draft: PersistedServerlessNfseDraft): Promise<boolean> {
    const orgId = normalizeOrganizationId(draft.organizationId || DEFAULT_LOCAL_ORGANIZATION_ID);
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      orgId,
      async (tx) => {
        const res = await tx.query<{ draft_id: string }>(
          `INSERT INTO ecbyts_billing_serverless.nfse_dispatch_queue (
             draft_id, checkout_session_id, organization_id, customer_email,
             tax_document, tax_document_type, item_code, amount_cents,
             currency, status, payload_json, created_at, updated_at
           ) VALUES (
             $1, $2, $3, $4,
             $5, $6, $7, $8,
             $9, $10, $11::jsonb, $12::timestamptz, $13::timestamptz
           )
           ON CONFLICT (checkout_session_id) DO NOTHING
           RETURNING draft_id`,
          [
            draft.draftId,
            draft.checkoutSessionId,
            orgId,
            draft.customerEmail,
            draft.taxDocument,
            draft.taxDocumentType,
            draft.itemCode,
            draft.amountCents,
            draft.currency,
            draft.status,
            JSON.stringify(draft.payloadJson),
            draft.createdAtIso,
            draft.updatedAtIso,
          ],
        );
        return res.rows.length > 0;
      },
    );
  }

  async listServerlessNfseDrafts(
    checkoutSessionId?: string,
  ): Promise<readonly PersistedServerlessNfseDraft[]> {
    await this.#ensureServerlessRuntimeAuthSchema();
    const cleanSessionId = checkoutSessionId?.trim() ?? '';
    const escapedLikePrefix = cleanSessionId.replace(/[!%_]/g, '!$&');
    const renewalLikePattern = `${escapedLikePrefix}::inv:%`;
    const legacyRenewalLikePattern = `${escapedLikePrefix}:inv:%`;
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{
          draft_id: string;
          checkout_session_id: string;
          organization_id: string;
          customer_email: string;
          tax_document: string;
          tax_document_type: 'CPF' | 'CNPJ';
          item_code: string;
          amount_cents: number;
          currency: 'BRL';
          status: PersistedServerlessNfseDraft['status'];
          payload_json: Record<string, unknown>;
          created_at: string | Date;
          updated_at: string | Date;
        }>(
          cleanSessionId.length > 0
            ? `SELECT draft_id, checkout_session_id, organization_id, customer_email,
                      tax_document, tax_document_type, item_code, amount_cents,
                      currency, status, payload_json, created_at, updated_at
               FROM ecbyts_billing_serverless.nfse_dispatch_queue
               WHERE checkout_session_id = $1
                  OR checkout_session_id LIKE $2 ESCAPE '!'
                  OR checkout_session_id LIKE $3 ESCAPE '!'
               ORDER BY created_at DESC`
            : `SELECT draft_id, checkout_session_id, organization_id, customer_email,
                      tax_document, tax_document_type, item_code, amount_cents,
                      currency, status, payload_json, created_at, updated_at
               FROM ecbyts_billing_serverless.nfse_dispatch_queue
               ORDER BY created_at DESC
               LIMIT 100`,
          cleanSessionId.length > 0 ? [cleanSessionId, renewalLikePattern, legacyRenewalLikePattern] : [],
        );
        return res.rows.map((r) => ({
          draftId: r.draft_id,
          checkoutSessionId: r.checkout_session_id,
          organizationId: r.organization_id,
          customerEmail: r.customer_email,
          taxDocument: r.tax_document,
          taxDocumentType: r.tax_document_type,
          itemCode: r.item_code,
          amountCents: Number(r.amount_cents),
          currency: 'BRL',
          status: r.status,
          payloadJson: r.payload_json,
          createdAtIso:
            r.created_at instanceof Date
              ? r.created_at.toISOString()
              : new Date(r.created_at).toISOString(),
          updatedAtIso:
            r.updated_at instanceof Date
              ? r.updated_at.toISOString()
              : new Date(r.updated_at).toISOString(),
        }));
      },
      { reconciliationWorker: true },
    );
  }

  async updateServerlessUserAccountPassword(
    email: string,
    organizationId: string,
    passwordSalt: string,
    passwordHash: string,
  ): Promise<boolean> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanOrg = normalizeOrganizationId(organizationId);
    if (cleanEmail.length === 0 || passwordHash.trim().length === 0) {
      return false;
    }
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      cleanOrg,
      async (tx) => {
        const res = await tx.query<{ email: string }>(
          `UPDATE ecbyts_billing_serverless.serverless_user_accounts
           SET password_salt = $1,
               password_hash = $2
           WHERE email = $3 AND organization_id = $4
           RETURNING email`,
          [passwordSalt, passwordHash, cleanEmail, cleanOrg],
        );
        return res.rows.length > 0;
      },
    );
  }

  async saveServerlessPasswordResetToken(params: {
    readonly tokenSha256: string;
    readonly email: string;
    readonly organizationId: string;
    readonly expiresAtIso: string;
  }): Promise<void> {
    const cleanHash = params.tokenSha256.trim().toLowerCase();
    const cleanEmail = params.email.trim().toLowerCase();
    const cleanOrg = normalizeOrganizationId(params.organizationId);
    if (!/^[0-9a-f]{64}$/.test(cleanHash) || cleanEmail.length === 0) {
      return;
    }
    await this.#ensureServerlessRuntimeAuthSchema();
    await this.#runInTenantTx(
      null,
      async (tx) => {
        await tx.query(
          `DELETE FROM ecbyts_billing_serverless.serverless_password_reset_tokens
           WHERE expires_at < NOW() OR (consumed_at IS NOT NULL AND consumed_at < NOW() - INTERVAL '1 day')`,
        );
        await tx.query(
          `INSERT INTO ecbyts_billing_serverless.serverless_password_reset_tokens (
             token_sha256, email, organization_id, expires_at
           ) VALUES ($1, $2, $3, $4::timestamptz)
           ON CONFLICT (token_sha256) DO NOTHING`,
          [cleanHash, cleanEmail, cleanOrg, params.expiresAtIso],
        );
      },
      { authSessionLookup: true },
    );
  }

  async consumeServerlessPasswordResetToken(
    tokenSha256: string,
  ): Promise<{ readonly email: string; readonly organizationId: string } | null> {
    const cleanHash = tokenSha256.trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(cleanHash)) {
      return null;
    }
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{ email: string; organization_id: string }>(
          `UPDATE ecbyts_billing_serverless.serverless_password_reset_tokens
           SET consumed_at = NOW()
           WHERE token_sha256 = $1
             AND consumed_at IS NULL
             AND expires_at > NOW()
           RETURNING email, organization_id`,
          [cleanHash],
        );
        const row = res.rows[0];
        if (!row) {
          return null;
        }
        return {
          email: row.email,
          organizationId: row.organization_id,
        };
      },
      { authSessionLookup: true },
    );
  }

  async cancelServerlessNfseDraftsByCheckoutSession(
    checkoutSessionId: string,
    reason: string,
    specificInvoiceId?: string,
  ): Promise<number> {
    const cleanSessionId = checkoutSessionId.trim();
    if (cleanSessionId.length === 0) {
      return 0;
    }
    const cleanInvoiceId = specificInvoiceId?.trim() ?? '';
    const escapedSessionLike = cleanSessionId.replace(/[!%_]/g, '!$&');
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{ draft_id: string }>(
          cleanInvoiceId.length > 0
            ? `UPDATE ecbyts_billing_serverless.nfse_dispatch_queue
               SET status = 'CANCELLED',
                   payload_json = payload_json || jsonb_build_object('cancelledReason', $2::text, 'cancelledAtIso', NOW()::text),
                   updated_at = NOW()
               WHERE (checkout_session_id = ($1 || '::inv:' || $3)
                      OR checkout_session_id = ($1 || ':inv:' || $3)
                      OR (checkout_session_id = $1 AND COALESCE(payload_json->>'stripeInvoiceId', '') = $3))
                 AND status IN ('DRAFT_VALIDATED', 'QUEUED_FOR_DISPATCH', 'PENDING_TAX_DOC')
               RETURNING draft_id`
            : `UPDATE ecbyts_billing_serverless.nfse_dispatch_queue
               SET status = 'CANCELLED',
                   payload_json = payload_json || jsonb_build_object('cancelledReason', $2::text, 'cancelledAtIso', NOW()::text),
                   updated_at = NOW()
               WHERE (checkout_session_id = $1
                      OR checkout_session_id LIKE $3 ESCAPE '!'
                      OR checkout_session_id LIKE $4 ESCAPE '!')
                 AND status IN ('DRAFT_VALIDATED', 'QUEUED_FOR_DISPATCH', 'PENDING_TAX_DOC')
               RETURNING draft_id`,
          cleanInvoiceId.length > 0
            ? [cleanSessionId, reason, cleanInvoiceId]
            : [cleanSessionId, reason, `${escapedSessionLike}::inv:%`, `${escapedSessionLike}:inv:%`],
        );
        return res.rows.length;
      },
      { reconciliationWorker: true },
    );
  }

  async getProfessionalProfile(
    email: string,
    organizationId = DEFAULT_LOCAL_ORGANIZATION_ID,
  ): Promise<PersistedProfessionalProfile | null> {
    const cleanEmail = email.trim().toLowerCase();
    const orgId = normalizeOrganizationId(organizationId);
    if (cleanEmail.length === 0) return null;
    await this.#ensureServerlessRuntimeTables();
    return this.#runInTenantTx(
      orgId,
      async (tx) => {
        const res = await tx.query<{
          organization_id: string;
          email: string;
          display_name: string;
          role_id: ProfessionalProfileRoleId;
          council_scheme: ProfessionalCouncilScheme;
          registry_code: string;
          default_art_ref: string;
          updated_at: string | Date;
        }>(
          `SELECT organization_id, email, display_name, role_id, council_scheme, registry_code, default_art_ref, updated_at
           FROM ecbyts_billing_serverless.serverless_professional_profiles
           WHERE organization_id = $1 AND email = $2
           LIMIT 1`,
          [orgId, cleanEmail],
        );
        const row = res.rows[0];
        if (!row) return null;
        const metaRes = await tx.query<{ message_json: Record<string, unknown> }>(
          `SELECT message_json
           FROM ecbyts_billing_serverless.serverless_project_messages
           WHERE organization_id = $1
             AND project_id = '__account_prof_meta__'
             AND message_id = $2
           LIMIT 1`,
          [orgId, cleanEmail],
        );
        const metaJson = metaRes.rows[0]?.message_json;
        const uf =
          typeof metaJson?.['uf'] === 'string' && metaJson['uf'].trim().length > 0
            ? metaJson['uf'].trim()
            : undefined;
        const specialty =
          typeof metaJson?.['specialty'] === 'string' && metaJson['specialty'].trim().length > 0
            ? metaJson['specialty'].trim()
            : undefined;
        return {
          organizationId: row.organization_id,
          email: row.email,
          displayName: row.display_name,
          roleId: row.role_id,
          councilScheme: row.council_scheme,
          registryCode: row.registry_code,
          defaultArtRef: row.default_art_ref,
          ...(uf ? { uf } : {}),
          ...(specialty ? { specialty } : {}),
          updatedAtIso:
            row.updated_at instanceof Date
              ? row.updated_at.toISOString()
              : new Date(row.updated_at).toISOString(),
        };
      },
    );
  }

  async saveProfessionalProfile(
    profile: PersistedProfessionalProfile,
  ): Promise<PersistedProfessionalProfile> {
    const cleanEmail = profile.email.trim().toLowerCase();
    const orgId = normalizeOrganizationId(profile.organizationId);
    const nowIso = profile.updatedAtIso || new Date().toISOString();
    const cleanUf = typeof profile.uf === 'string' ? profile.uf.trim().toUpperCase().slice(0, 8) : '';
    const cleanSpec =
      typeof profile.specialty === 'string' ? profile.specialty.trim().slice(0, 120) : '';
    await this.#ensureServerlessRuntimeTables();
    return this.#runInTenantTx(
      orgId,
      async (tx) => {
        const res = await tx.query<{
          organization_id: string;
          email: string;
          display_name: string;
          role_id: ProfessionalProfileRoleId;
          council_scheme: ProfessionalCouncilScheme;
          registry_code: string;
          default_art_ref: string;
          updated_at: string | Date;
        }>(
          `INSERT INTO ecbyts_billing_serverless.serverless_professional_profiles (
             organization_id, email, display_name, role_id, council_scheme, registry_code, default_art_ref, updated_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::timestamptz)
           ON CONFLICT (organization_id, email) DO UPDATE
             SET display_name = EXCLUDED.display_name,
                 role_id = EXCLUDED.role_id,
                 council_scheme = EXCLUDED.council_scheme,
                 registry_code = EXCLUDED.registry_code,
                 default_art_ref = EXCLUDED.default_art_ref,
                 updated_at = EXCLUDED.updated_at
           RETURNING organization_id, email, display_name, role_id, council_scheme, registry_code, default_art_ref, updated_at`,
          [
            orgId,
            cleanEmail,
            profile.displayName.trim(),
            profile.roleId,
            profile.councilScheme,
            profile.registryCode.trim(),
            profile.defaultArtRef.trim(),
            nowIso,
          ],
        );
        if (cleanUf || cleanSpec) {
          await tx.query(
            `INSERT INTO ecbyts_billing_serverless.serverless_project_messages (
               organization_id, project_id, message_id, author_email, message_json, created_at
             ) VALUES ($1, '__account_prof_meta__', $2, $2, $3::jsonb, $4::timestamptz)
             ON CONFLICT (organization_id, project_id, message_id) DO UPDATE
               SET message_json = EXCLUDED.message_json,
                   created_at = EXCLUDED.created_at`,
            [
              orgId,
              cleanEmail,
              JSON.stringify({
                ...(cleanUf ? { uf: cleanUf } : {}),
                ...(cleanSpec ? { specialty: cleanSpec } : {}),
              }),
              nowIso,
            ],
          );
        }
        const row = res.rows[0]!;
        return {
          organizationId: row.organization_id,
          email: row.email,
          displayName: row.display_name,
          roleId: row.role_id,
          councilScheme: row.council_scheme,
          registryCode: row.registry_code,
          defaultArtRef: row.default_art_ref,
          ...(cleanUf ? { uf: cleanUf } : {}),
          ...(cleanSpec ? { specialty: cleanSpec } : {}),
          updatedAtIso:
            row.updated_at instanceof Date
              ? row.updated_at.toISOString()
              : new Date(row.updated_at).toISOString(),
        };
      },
      { ensureOrg: true },
    );
  }

  #mapProjectInviteRow(row: {
    invite_token_sha256: string;
    organization_id: string;
    project_id: string;
    project_title: string;
    owner_email: string;
    invitee_email: string;
    role_id: string;
    status: 'pending' | 'accepted' | 'revoked';
    snapshot_json: TwinProjectSnapshot | null;
    created_at: string | Date;
    accepted_at: string | Date | null;
  }): PersistedProjectCollaboratorInvite {
    return {
      inviteTokenSha256: row.invite_token_sha256,
      organizationId: row.organization_id,
      projectId: row.project_id,
      projectTitle: row.project_title,
      ownerEmail: row.owner_email,
      inviteeEmail: row.invitee_email,
      roleId: row.role_id,
      status: row.status,
      snapshot: row.snapshot_json ?? null,
      createdAtIso:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : new Date(row.created_at).toISOString(),
      acceptedAtIso:
        row.accepted_at === null || row.accepted_at === undefined
          ? null
          : row.accepted_at instanceof Date
            ? row.accepted_at.toISOString()
            : new Date(row.accepted_at).toISOString(),
    };
  }

  async createProjectInvite(
    input: CreateProjectInviteInput,
  ): Promise<PersistedProjectCollaboratorInvite> {
    const cleanHash = input.inviteTokenSha256.trim().toLowerCase();
    const orgId = normalizeOrganizationId(input.organizationId);
    const createdAtIso = input.createdAtIso ?? new Date().toISOString();
    await this.#ensureServerlessRuntimeTables();
    return this.#runInTenantTx(
      orgId,
      async (tx) => {
        const res = await tx.query<{
          invite_token_sha256: string;
          organization_id: string;
          project_id: string;
          project_title: string;
          owner_email: string;
          invitee_email: string;
          role_id: string;
          status: 'pending' | 'accepted' | 'revoked';
          snapshot_json: TwinProjectSnapshot | null;
          created_at: string | Date;
          accepted_at: string | Date | null;
        }>(
          `INSERT INTO ecbyts_billing_serverless.serverless_project_collaborators (
             invite_token_sha256, organization_id, project_id, project_title,
             owner_email, invitee_email, role_id, status, snapshot_json, created_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::timestamptz)
           ON CONFLICT (invite_token_sha256) DO UPDATE
             SET snapshot_json = COALESCE(EXCLUDED.snapshot_json, ecbyts_billing_serverless.serverless_project_collaborators.snapshot_json)
           RETURNING invite_token_sha256, organization_id, project_id, project_title,
                     owner_email, invitee_email, role_id, status, snapshot_json, created_at, accepted_at`,
          [
            cleanHash,
            orgId,
            input.projectId.trim(),
            input.projectTitle.trim() || input.projectId.trim(),
            input.ownerEmail.trim().toLowerCase(),
            input.inviteeEmail.trim().toLowerCase(),
            input.roleId.trim(),
            input.status ?? 'pending',
            input.snapshot ? JSON.stringify(input.snapshot) : null,
            createdAtIso,
          ],
        );
        return this.#mapProjectInviteRow(res.rows[0]!);
      },
      { ensureOrg: true },
    );
  }

  async getProjectInviteByTokenHash(
    inviteTokenSha256: string,
  ): Promise<PersistedProjectCollaboratorInvite | null> {
    const cleanHash = inviteTokenSha256.trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(cleanHash)) return null;
    await this.#ensureServerlessRuntimeTables();
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{
          invite_token_sha256: string;
          organization_id: string;
          project_id: string;
          project_title: string;
          owner_email: string;
          invitee_email: string;
          role_id: string;
          status: 'pending' | 'accepted' | 'revoked';
          snapshot_json: TwinProjectSnapshot | null;
          created_at: string | Date;
          accepted_at: string | Date | null;
        }>(
          `SELECT invite_token_sha256, organization_id, project_id, project_title,
                  owner_email, invitee_email, role_id, status, snapshot_json, created_at, accepted_at
           FROM ecbyts_billing_serverless.serverless_project_collaborators
           WHERE invite_token_sha256 = $1
           LIMIT 1`,
          [cleanHash],
        );
        const row = res.rows[0];
        return row ? this.#mapProjectInviteRow(row) : null;
      },
      { collabInviteLookup: true },
    );
  }

  async acceptProjectInviteByTokenHash(
    inviteTokenSha256: string,
    acceptorEmail?: string,
  ): Promise<PersistedProjectCollaboratorInvite | null> {
    const cleanHash = inviteTokenSha256.trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(cleanHash)) return null;
    const cleanAcceptor = typeof acceptorEmail === 'string' ? acceptorEmail.trim().toLowerCase() : '';
    await this.#ensureServerlessRuntimeTables();
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{
          invite_token_sha256: string;
          organization_id: string;
          project_id: string;
          project_title: string;
          owner_email: string;
          invitee_email: string;
          role_id: string;
          status: 'pending' | 'accepted' | 'revoked';
          snapshot_json: TwinProjectSnapshot | null;
          created_at: string | Date;
          accepted_at: string | Date | null;
        }>(
          `UPDATE ecbyts_billing_serverless.serverless_project_collaborators
           SET status = 'accepted',
               accepted_at = COALESCE(accepted_at, NOW()),
               invitee_email = CASE
                 WHEN btrim(invitee_email) = '' AND $2 <> '' THEN $2
                 ELSE invitee_email
               END
           WHERE invite_token_sha256 = $1
             AND status <> 'revoked'
             AND (btrim(invitee_email) = '' OR ($2 <> '' AND lower(invitee_email) = $2))
           RETURNING invite_token_sha256, organization_id, project_id, project_title,
                     owner_email, invitee_email, role_id, status, snapshot_json, created_at, accepted_at`,
          [cleanHash, cleanAcceptor],
        );
        const row = res.rows[0];
        return row ? this.#mapProjectInviteRow(row) : null;
      },
      { collabInviteLookup: true },
    );
  }

  async listProjectCollaborators(
    projectId: string,
    organizationId?: string,
  ): Promise<readonly PersistedProjectCollaboratorInvite[]> {
    const cleanProj = projectId.trim();
    if (cleanProj.length === 0) return [];
    const cleanOrg =
      organizationId !== undefined && organizationId.trim().length > 0
        ? normalizeOrganizationId(organizationId)
        : null;
    await this.#ensureServerlessRuntimeTables();
    return this.#runInTenantTx(
      cleanOrg,
      async (tx) => {
        const res = await tx.query<{
          invite_token_sha256: string;
          organization_id: string;
          project_id: string;
          project_title: string;
          owner_email: string;
          invitee_email: string;
          role_id: string;
          status: 'pending' | 'accepted' | 'revoked';
          snapshot_json: TwinProjectSnapshot | null;
          created_at: string | Date;
          accepted_at: string | Date | null;
        }>(
          cleanOrg !== null
            ? `SELECT invite_token_sha256, organization_id, project_id, project_title,
                      owner_email, invitee_email, role_id, status, snapshot_json, created_at, accepted_at
               FROM ecbyts_billing_serverless.serverless_project_collaborators
               WHERE project_id = $1 AND organization_id = $2
               ORDER BY created_at ASC`
            : `SELECT invite_token_sha256, organization_id, project_id, project_title,
                      owner_email, invitee_email, role_id, status, snapshot_json, created_at, accepted_at
               FROM ecbyts_billing_serverless.serverless_project_collaborators
               WHERE project_id = $1
               ORDER BY created_at ASC`,
          cleanOrg !== null ? [cleanProj, cleanOrg] : [cleanProj],
        );
        return res.rows.map((r) => this.#mapProjectInviteRow(r));
      },
      cleanOrg !== null ? undefined : { collabInviteLookup: true },
    );
  }

  async listAcceptedProjectInvitesForEmail(
    inviteeEmail: string,
  ): Promise<readonly PersistedProjectCollaboratorInvite[]> {
    const cleanEmail = inviteeEmail.trim().toLowerCase();
    if (cleanEmail.length === 0) return [];
    await this.#ensureServerlessRuntimeTables();
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{
          invite_token_sha256: string;
          organization_id: string;
          project_id: string;
          project_title: string;
          owner_email: string;
          invitee_email: string;
          role_id: string;
          status: 'pending' | 'accepted' | 'revoked';
          snapshot_json: TwinProjectSnapshot | null;
          created_at: string | Date;
          accepted_at: string | Date | null;
        }>(
          `SELECT invite_token_sha256, organization_id, project_id, project_title,
                  owner_email, invitee_email, role_id, status, snapshot_json, created_at, accepted_at
           FROM ecbyts_billing_serverless.serverless_project_collaborators
           WHERE lower(invitee_email) = $1
             AND status = 'accepted'
           ORDER BY accepted_at DESC NULLS LAST, created_at DESC`,
          [cleanEmail],
        );
        return res.rows.map((r) => this.#mapProjectInviteRow(r));
      },
      { collabInviteLookup: true },
    );
  }

  async revokeProjectCollaboratorInvite(input: {
    readonly organizationId: string;
    readonly projectId: string;
    readonly inviteTokenSha256?: string;
    readonly inviteeEmail?: string;
    readonly roleId?: string;
  }): Promise<readonly string[]> {
    const cleanOrg = normalizeOrganizationId(input.organizationId);
    const cleanProj = input.projectId.trim();
    const cleanHash = typeof input.inviteTokenSha256 === 'string' ? input.inviteTokenSha256.trim().toLowerCase() : '';
    const cleanEmail = typeof input.inviteeEmail === 'string' ? input.inviteeEmail.trim().toLowerCase() : '';
    const cleanRole = typeof input.roleId === 'string' ? input.roleId.trim().toUpperCase() : '';
    if (!cleanProj || (!cleanHash && !cleanEmail && !cleanRole)) {
      return [];
    }
    await this.#ensureServerlessRuntimeTables();
    return this.#runInTenantTx(cleanOrg, async (tx) => {
      const res = await tx.query<{ invite_token_sha256: string }>(
        `UPDATE ecbyts_billing_serverless.serverless_project_collaborators
         SET status = 'revoked'
         WHERE organization_id = $1
           AND project_id = $2
           AND status <> 'revoked'
           AND ($3 = '' OR invite_token_sha256 = $3)
           AND ($4 = '' OR lower(invitee_email) = $4)
           AND ($5 = '' OR upper(role_id) = $5)
         RETURNING invite_token_sha256`,
        [cleanOrg, cleanProj, cleanHash, cleanEmail, cleanRole],
      );
      return res.rows.map((r) => r.invite_token_sha256);
    });
  }

  async appendProjectCollaborationMessage(
    input: AppendProjectCollaborationMessageInput,
  ): Promise<PersistedProjectCollaborationMessage> {
    const orgId = normalizeOrganizationId(input.organizationId);
    const createdAtIso = input.createdAtIso ?? new Date().toISOString();
    const cleanAuthor = input.authorEmail.trim().toLowerCase();
    const cleanMsgId = input.messageId.trim();
    const cleanProjId = input.projectId.trim();
    await this.#ensureServerlessRuntimeTables();
    return this.#runInTenantTx(
      orgId,
      async (tx) => {
        const res = await tx.query<{
          message_id: string;
          organization_id: string;
          project_id: string;
          author_email: string;
          message_json: Record<string, unknown>;
          created_at: string | Date;
        }>(
          `INSERT INTO ecbyts_billing_serverless.serverless_project_messages (
             organization_id, project_id, message_id, author_email, message_json, created_at
           ) VALUES ($1, $2, $3, $4, $5::jsonb, $6::timestamptz)
           ON CONFLICT (organization_id, project_id, message_id) DO NOTHING
           RETURNING message_id, organization_id, project_id, author_email, message_json, created_at`,
          [
            orgId,
            cleanProjId,
            cleanMsgId,
            cleanAuthor,
            JSON.stringify(input.messageJson),
            createdAtIso,
          ],
        );
        let row = res.rows[0];
        if (!row) {
          const existing = await tx.query<{
            message_id: string;
            organization_id: string;
            project_id: string;
            author_email: string;
            message_json: Record<string, unknown>;
            created_at: string | Date;
          }>(
            `SELECT message_id, organization_id, project_id, author_email, message_json, created_at
             FROM ecbyts_billing_serverless.serverless_project_messages
             WHERE organization_id = $1 AND project_id = $2 AND message_id = $3
             LIMIT 1`,
            [orgId, cleanProjId, cleanMsgId],
          );
          row = existing.rows[0];
        }
        if (!row) {
          return {
            messageId: cleanMsgId,
            organizationId: orgId,
            projectId: cleanProjId,
            authorEmail: cleanAuthor,
            messageJson: input.messageJson,
            createdAtIso,
          };
        }
        return {
          messageId: row.message_id,
          organizationId: row.organization_id,
          projectId: row.project_id,
          authorEmail: row.author_email,
          messageJson: row.message_json,
          createdAtIso:
            row.created_at instanceof Date
              ? row.created_at.toISOString()
              : new Date(row.created_at).toISOString(),
        };
      },
      { ensureOrg: true },
    );
  }

  async listProjectCollaborationMessages(
    projectId: string,
    organizationId = DEFAULT_LOCAL_ORGANIZATION_ID,
  ): Promise<readonly PersistedProjectCollaborationMessage[]> {
    const cleanProj = projectId.trim();
    if (cleanProj.length === 0) return [];
    const cleanOrg =
      organizationId !== undefined && organizationId.trim().length > 0
        ? normalizeOrganizationId(organizationId)
        : DEFAULT_LOCAL_ORGANIZATION_ID;
    await this.#ensureServerlessRuntimeTables();
    return this.#runInTenantTx(
      cleanOrg,
      async (tx) => {
        const res = await tx.query<{
          message_id: string;
          organization_id: string;
          project_id: string;
          author_email: string;
          message_json: Record<string, unknown>;
          created_at: string | Date;
        }>(
          `SELECT message_id, organization_id, project_id, author_email, message_json, created_at
           FROM ecbyts_billing_serverless.serverless_project_messages
           WHERE organization_id = $1 AND project_id = $2
           ORDER BY created_at ASC
           LIMIT 500`,
          [cleanOrg, cleanProj],
        );
        return res.rows.map((row) => ({
          messageId: row.message_id,
          organizationId: row.organization_id,
          projectId: row.project_id,
          authorEmail: row.author_email,
          messageJson: row.message_json,
          createdAtIso:
            row.created_at instanceof Date
              ? row.created_at.toISOString()
              : new Date(row.created_at).toISOString(),
        }));
      },
    );
  }

  async saveServerlessTelemetryEvent(event: PersistedServerlessTelemetryEvent): Promise<void> {
    await this.#ensureServerlessRuntimeTables();
    await this.#runInTenantTx(
      null,
      async (tx) => {
        await tx.query(
          `INSERT INTO ecbyts_billing_serverless.serverless_telemetry_events (
             event_id, event_category, surface_or_route, event_code, http_status,
             utm_source, build_hash, sanitized_detail, created_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::timestamptz)
           ON CONFLICT (event_id) DO NOTHING`,
          [
            event.eventId,
            event.eventCategory,
            event.surfaceOrRoute,
            event.eventCode,
            event.httpStatus,
            event.utmSource,
            event.buildHash,
            JSON.stringify(event.sanitizedDetail),
            event.createdAtIso,
          ],
        );
      },
      { reconciliationWorker: true },
    );
  }

  async listServerlessTelemetryEvents(
    limit = 200,
  ): Promise<readonly PersistedServerlessTelemetryEvent[]> {
    const safeLimit = Math.max(1, Math.min(500, Math.floor(limit)));
    await this.#ensureServerlessRuntimeTables();
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const res = await tx.query<{
          event_id: string;
          event_category: PersistedServerlessTelemetryEvent['eventCategory'];
          surface_or_route: string;
          event_code: string;
          http_status: number | null;
          utm_source: string | null;
          build_hash: string;
          sanitized_detail: Record<string, string | number | boolean | null>;
          created_at: string | Date;
        }>(
          `SELECT event_id, event_category, surface_or_route, event_code, http_status,
                  utm_source, build_hash, sanitized_detail, created_at
           FROM ecbyts_billing_serverless.serverless_telemetry_events
           ORDER BY created_at DESC
           LIMIT $1`,
          [safeLimit],
        );
        return res.rows.map((row) => ({
          eventId: row.event_id,
          eventCategory: row.event_category,
          surfaceOrRoute: row.surface_or_route,
          eventCode: row.event_code,
          httpStatus: row.http_status,
          utmSource: row.utm_source,
          buildHash: row.build_hash,
          sanitizedDetail: row.sanitized_detail ?? {},
          createdAtIso:
            row.created_at instanceof Date
              ? row.created_at.toISOString()
              : new Date(row.created_at).toISOString(),
        }));
      },
      { reconciliationWorker: true },
    );
  }

  async countServerlessTelemetrySummary(
    sinceIso?: string,
  ): Promise<ServerlessTelemetryWindowSummary> {
    const cleanSince =
      typeof sinceIso === 'string' && Number.isFinite(Date.parse(sinceIso))
        ? new Date(Date.parse(sinceIso)).toISOString()
        : null;
    await this.#ensureServerlessRuntimeTables();
    return this.#runInTenantTx(
      null,
      async (tx) => {
        const aggRes = await tx.query<{
          event_category: ServerlessTelemetryAggregateRow['eventCategory'];
          event_code: string;
          utm_source: string | null;
          cnt: number | string;
        }>(
          cleanSince !== null
            ? `SELECT event_category, event_code, utm_source, COUNT(*)::int AS cnt
               FROM ecbyts_billing_serverless.serverless_telemetry_events
               WHERE created_at >= $1::timestamptz
               GROUP BY event_category, event_code, utm_source`
            : `SELECT event_category, event_code, utm_source, COUNT(*)::int AS cnt
               FROM ecbyts_billing_serverless.serverless_telemetry_events
               GROUP BY event_category, event_code, utm_source`,
          cleanSince !== null ? [cleanSince] : [],
        );
        const latestRes = await tx.query<{ latest_at: string | Date | null }>(
          cleanSince !== null
            ? `SELECT MAX(created_at) AS latest_at
               FROM ecbyts_billing_serverless.serverless_telemetry_events
               WHERE created_at >= $1::timestamptz`
            : `SELECT MAX(created_at) AS latest_at
               FROM ecbyts_billing_serverless.serverless_telemetry_events`,
          cleanSince !== null ? [cleanSince] : [],
        );
        const rows: ServerlessTelemetryAggregateRow[] = aggRes.rows.map((r) => ({
          eventCategory: r.event_category,
          eventCode: r.event_code,
          utmSource: r.utm_source,
          count: Number(r.cnt) || 0,
        }));
        const totalEventsCount = rows.reduce((acc, r) => acc + r.count, 0);
        const latestRaw = latestRes.rows[0]?.latest_at ?? null;
        const latestEventAtIso =
          latestRaw === null || latestRaw === undefined
            ? null
            : latestRaw instanceof Date
              ? latestRaw.toISOString()
              : new Date(latestRaw).toISOString();
        return {
          totalEventsCount,
          rows,
          latestEventAtIso,
        };
      },
      { reconciliationWorker: true },
    );
  }

  async auditLiveForceRlsTables(): Promise<LiveForceRlsAuditSummary> {
    const res = await this.#driver.query<{
      table_name: string;
      row_security: unknown;
      force_row_security: unknown;
    }>(
      `SELECT c.relname AS table_name,
              c.relrowsecurity AS row_security,
              c.relforcerowsecurity AS force_row_security
       FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public'
         AND c.relkind = 'r'
       ORDER BY c.relname ASC`,
    );

    const tables: LiveForceRlsTableAudit[] = res.rows.map((row) => ({
      tableName: row.table_name,
      rowSecurity: parsePgBool(row.row_security),
      forceRowSecurity: parsePgBool(row.force_row_security),
    }));

    const forceRlsEnabledCount = tables.filter((t) => t.rowSecurity && t.forceRowSecurity).length;

    return {
      totalTables: tables.length,
      forceRlsEnabledCount,
      tables,
    };
  }

  /** Test-only: reproduces the pre-fix pattern (organization write outside tenant context). */
  async ensureOrganizationOutsideTenantContextForTest(organizationId: string): Promise<void> {
    const orgId = normalizeOrganizationId(organizationId);
    await this.#driver.transaction(async (tx) => {
      await upsertOrganizationRow(tx, orgId);
    });
  }

  async queryAsTenantForTest<T = Record<string, unknown>>(
    organizationId: string | null,
    sql: string,
    params?: unknown[],
    options?: { readonly reconciliationWorker?: boolean },
  ): Promise<readonly T[]> {
    await this.#ensureServerlessRuntimeAuthSchema();
    return this.#runInTenantTx(
      organizationId,
      async (tx) => {
        const res = await tx.query<T>(sql, params);
        return res.rows;
      },
      options?.reconciliationWorker ? { reconciliationWorker: true } : undefined,
    );
  }

  async queryAsWorkspaceForTest<T = Record<string, unknown>>(
    workspaceId: string,
    sql: string,
    params?: unknown[],
  ): Promise<readonly T[]> {
    const cleanWs = normalizeOrganizationId(workspaceId);
    await this.#ensureLocalConsentLedgerTablesIfNeeded();
    return this.#driver.transaction(async (tx) => {
      await tx.query('SET LOCAL ROLE ecbyts_app_user');
      await tx.query(`SELECT set_config('app.current_workspace_id', $1, true)`, [cleanWs]);
      const res = await tx.query<T>(sql, params);
      return res.rows;
    });
  }

  #localConsentLedgerReady = false;

  async #ensureLocalConsentLedgerTablesIfNeeded(): Promise<void> {
    if (this.backendMode === 'cloud_postgres' || this.#localConsentLedgerReady) {
      return;
    }
    await this.#driver.transaction(async (tx) => {
      await tx.query(`CREATE SCHEMA IF NOT EXISTS private`);
      await tx.query(`GRANT USAGE ON SCHEMA private TO ecbyts_app_user`);
      await tx.query(`
        CREATE OR REPLACE FUNCTION private.ecbyts_current_workspace_id()
        RETURNS TEXT LANGUAGE sql STABLE SET search_path = '' AS $$
          SELECT NULLIF(pg_catalog.btrim(pg_catalog.current_setting('app.current_workspace_id', true)), '');
        $$
      `);
      await tx.query(`GRANT EXECUTE ON FUNCTION private.ecbyts_current_workspace_id() TO ecbyts_app_user`);
      await tx.query(`
        CREATE TABLE IF NOT EXISTS public.workspaces (
          workspace_id TEXT PRIMARY KEY CHECK (length(btrim(workspace_id)) > 0),
          slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
          display_name TEXT NOT NULL CHECK (length(btrim(display_name)) > 0),
          tax_document_hash TEXT CHECK (tax_document_hash IS NULL OR tax_document_hash ~ '^[0-9a-f]{64}$'),
          country_code TEXT NOT NULL DEFAULT 'BR' CHECK (country_code ~ '^[A-Z]{2}$'),
          active_plan TEXT NOT NULL DEFAULT 'free_local' CHECK (
            active_plan IN ('free_local', 'pro_monthly', 'pro_annual', 'enterprise')
          ),
          primary_owner_pseudonym TEXT,
          active_owner_count INTEGER NOT NULL DEFAULT 1 CHECK (active_owner_count >= 1),
          stripe_customer_id TEXT,
          mp_customer_id TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await tx.query(`
        CREATE TABLE IF NOT EXISTS public.consent_ledger (
          consent_id TEXT PRIMARY KEY CHECK (length(btrim(consent_id)) > 0),
          workspace_id TEXT NOT NULL REFERENCES public.workspaces(workspace_id) ON DELETE RESTRICT,
          subject_pseudonym TEXT NOT NULL CHECK (length(btrim(subject_pseudonym)) > 0),
          consent_category TEXT NOT NULL CHECK (
            consent_category IN (
              'terms_of_service',
              'privacy_policy',
              'cookies_essential',
              'cookies_analytics',
              'marketing_ads',
              'dpa_enterprise'
            )
          ),
          policy_version TEXT NOT NULL CHECK (length(btrim(policy_version)) > 0),
          policy_digest_sha256 TEXT NOT NULL CHECK (policy_digest_sha256 ~ '^[0-9a-f]{64}$'),
          decision TEXT NOT NULL CHECK (decision IN ('granted', 'revoked')),
          ip_hash_sha256 TEXT NOT NULL CHECK (ip_hash_sha256 ~ '^[0-9a-f]{64}$'),
          user_agent_hash_sha256 TEXT NOT NULL CHECK (user_agent_hash_sha256 ~ '^[0-9a-f]{64}$'),
          recorded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await tx.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspaces TO ecbyts_app_user`);
      await tx.query(`GRANT SELECT, INSERT ON public.consent_ledger TO ecbyts_app_user`);
      await tx.query(`ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY`);
      await tx.query(`ALTER TABLE public.workspaces FORCE ROW LEVEL SECURITY`);
      await tx.query(`ALTER TABLE public.consent_ledger ENABLE ROW LEVEL SECURITY`);
      await tx.query(`ALTER TABLE public.consent_ledger FORCE ROW LEVEL SECURITY`);
      await tx.query(`DROP POLICY IF EXISTS workspaces_tenant_isolation ON public.workspaces`);
      await tx.query(`
        CREATE POLICY workspaces_tenant_isolation ON public.workspaces
        AS PERMISSIVE FOR ALL TO ecbyts_app_user
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
        WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
      `);
      await tx.query(`DROP POLICY IF EXISTS consent_ledger_tenant_select ON public.consent_ledger`);
      await tx.query(`
        CREATE POLICY consent_ledger_tenant_select ON public.consent_ledger
        AS PERMISSIVE FOR SELECT TO ecbyts_app_user
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
      `);
      await tx.query(`DROP POLICY IF EXISTS consent_ledger_tenant_insert ON public.consent_ledger`);
      await tx.query(`
        CREATE POLICY consent_ledger_tenant_insert ON public.consent_ledger
        AS PERMISSIVE FOR INSERT TO ecbyts_app_user
        WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
      `);
      await tx.query(`
        CREATE OR REPLACE FUNCTION public.ecbyts_prevent_consent_ledger_mutation()
        RETURNS TRIGGER LANGUAGE plpgsql SET search_path = '' AS $$
        BEGIN
          RAISE EXCEPTION 'consent_ledger is strictly append-only'
            USING ERRCODE = 'P0001';
        END;
        $$
      `);
      await tx.query(`DROP TRIGGER IF EXISTS trg_consent_ledger_append_only ON public.consent_ledger`);
      await tx.query(`
        CREATE TRIGGER trg_consent_ledger_append_only
        BEFORE UPDATE OR DELETE ON public.consent_ledger
        FOR EACH ROW EXECUTE FUNCTION public.ecbyts_prevent_consent_ledger_mutation()
      `);
    });
    this.#localConsentLedgerReady = true;
  }

  async recordAdvertisingConsentDecision(input: {
    readonly workspaceId: string;
    readonly subjectPseudonym: string;
    readonly decision: 'granted' | 'revoked';
    readonly policyVersion: string;
    readonly policyDigestSha256: string;
    readonly ipHashSha256: string;
    readonly userAgentHashSha256: string;
  }): Promise<{ readonly consentIds: readonly string[]; readonly recordedAtIso: string }> {
    const cleanWs = normalizeOrganizationId(input.workspaceId);
    await this.#ensureLocalConsentLedgerTablesIfNeeded();
    const wsSlug = `ws-${createHash('sha256').update(cleanWs, 'utf8').digest('hex').slice(0, 28)}`;
    const recordedAtIso = new Date().toISOString();
    const idMarketing = `cns_${globalThis.crypto.randomUUID()}`;
    const idAnalytics = `cns_${globalThis.crypto.randomUUID()}`;

    await this.#driver.transaction(async (tx) => {
      await tx.query('SET LOCAL ROLE ecbyts_app_user');
      await tx.query(`SELECT set_config('app.current_workspace_id', $1, true)`, [cleanWs]);
      await tx.query(
        `INSERT INTO public.workspaces (workspace_id, slug, display_name, country_code, active_plan)
         VALUES ($1, $2, $3, 'BR', 'free_local')
         ON CONFLICT (workspace_id) DO NOTHING`,
        [cleanWs, wsSlug, `Workspace ${cleanWs}`],
      );
      for (const [cid, category] of [
        [idMarketing, 'marketing_ads'],
        [idAnalytics, 'cookies_analytics'],
      ] as const) {
        try {
          await tx.query(
            `INSERT INTO public.consent_ledger (
               consent_id, workspace_id, subject_pseudonym, consent_category,
               policy_version, policy_digest_sha256, decision,
               ip_hash_sha256, user_agent_hash_sha256, recorded_at
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz)
             ON CONFLICT (consent_id) DO NOTHING`,
            [
              cid,
              cleanWs,
              input.subjectPseudonym,
              category,
              input.policyVersion,
              input.policyDigestSha256,
              input.decision,
              input.ipHashSha256,
              input.userAgentHashSha256,
              recordedAtIso,
            ],
          );
        } catch (err) {
          const code = typeof err === 'object' && err !== null ? (err as { code?: string }).code : undefined;
          if (code === '23505') {
            continue;
          }
          throw err;
        }
      }
    });

    return {
      consentIds: Object.freeze([idMarketing, idAnalytics]),
      recordedAtIso,
    };
  }

  async getAdvertisingConsentStatus(input: {
    readonly workspaceId: string;
    readonly subjectPseudonym?: string;
  }): Promise<{
    readonly marketingAds: 'granted' | 'revoked';
    readonly cookiesAnalytics: 'granted' | 'revoked';
    readonly policyVersion: string | null;
    readonly recordedAtIso: string | null;
  }> {
    const cleanWs = normalizeOrganizationId(input.workspaceId);
    await this.#ensureLocalConsentLedgerTablesIfNeeded();

    return this.#driver.transaction(async (tx) => {
      await tx.query('SET LOCAL ROLE ecbyts_app_user');
      await tx.query(`SELECT set_config('app.current_workspace_id', $1, true)`, [cleanWs]);
      const res = await tx.query<{
        consent_category: string;
        decision: 'granted' | 'revoked';
        policy_version: string;
        recorded_at: string | Date;
      }>(
        input.subjectPseudonym
          ? `SELECT consent_category, decision, policy_version, recorded_at
             FROM public.consent_ledger
             WHERE workspace_id = $1
               AND subject_pseudonym = $2
               AND consent_category IN ('marketing_ads', 'cookies_analytics')
             ORDER BY recorded_at DESC
             LIMIT 10`
          : `SELECT consent_category, decision, policy_version, recorded_at
             FROM public.consent_ledger
             WHERE workspace_id = $1
               AND consent_category IN ('marketing_ads', 'cookies_analytics')
             ORDER BY recorded_at DESC
             LIMIT 10`,
        input.subjectPseudonym ? [cleanWs, input.subjectPseudonym] : [cleanWs],
      );

      let marketingAds: 'granted' | 'revoked' | null = null;
      let cookiesAnalytics: 'granted' | 'revoked' | null = null;
      let policyVersion: string | null = null;
      let recordedAtIso: string | null = null;

      for (const row of res.rows) {
        if (row.consent_category === 'marketing_ads' && marketingAds === null) {
          marketingAds = row.decision === 'granted' ? 'granted' : 'revoked';
          policyVersion = row.policy_version;
          recordedAtIso =
            row.recorded_at instanceof Date
              ? row.recorded_at.toISOString()
              : new Date(row.recorded_at).toISOString();
        } else if (row.consent_category === 'cookies_analytics' && cookiesAnalytics === null) {
          cookiesAnalytics = row.decision === 'granted' ? 'granted' : 'revoked';
        }
        if (marketingAds !== null && cookiesAnalytics !== null) {
          break;
        }
      }

      return {
        marketingAds: marketingAds ?? 'revoked',
        cookiesAnalytics: cookiesAnalytics ?? 'revoked',
        policyVersion,
        recordedAtIso,
      };
    });
  }

  async recordLegalTermsConsentDecision(input: {
    readonly workspaceId: string;
    readonly subjectPseudonym: string;
    readonly decision: 'granted' | 'revoked';
    readonly policyVersion: string;
    readonly policyDigestSha256: string;
    readonly ipHashSha256: string;
    readonly userAgentHashSha256: string;
  }): Promise<{ readonly consentIds: readonly string[]; readonly recordedAtIso: string }> {
    const cleanWs = normalizeOrganizationId(input.workspaceId);
    await this.#ensureLocalConsentLedgerTablesIfNeeded();
    const wsSlug = `ws-${createHash('sha256').update(cleanWs, 'utf8').digest('hex').slice(0, 28)}`;
    const recordedAtIso = new Date().toISOString();
    const idTerms = `cns_${globalThis.crypto.randomUUID()}`;
    const idPrivacy = `cns_${globalThis.crypto.randomUUID()}`;

    await this.#driver.transaction(async (tx) => {
      await tx.query('SET LOCAL ROLE ecbyts_app_user');
      await tx.query(`SELECT set_config('app.current_workspace_id', $1, true)`, [cleanWs]);
      await tx.query(
        `INSERT INTO public.workspaces (workspace_id, slug, display_name, country_code, active_plan)
         VALUES ($1, $2, $3, 'BR', 'free_local')
         ON CONFLICT (workspace_id) DO NOTHING`,
        [cleanWs, wsSlug, `Workspace ${cleanWs}`],
      );
      for (const [cid, category] of [
        [idTerms, 'terms_of_service'],
        [idPrivacy, 'privacy_policy'],
      ] as const) {
        try {
          await tx.query(
            `INSERT INTO public.consent_ledger (
               consent_id, workspace_id, subject_pseudonym, consent_category,
               policy_version, policy_digest_sha256, decision,
               ip_hash_sha256, user_agent_hash_sha256, recorded_at
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz)
             ON CONFLICT (consent_id) DO NOTHING`,
            [
              cid,
              cleanWs,
              input.subjectPseudonym,
              category,
              input.policyVersion,
              input.policyDigestSha256,
              input.decision,
              input.ipHashSha256,
              input.userAgentHashSha256,
              recordedAtIso,
            ],
          );
        } catch (err) {
          const code =
            typeof err === 'object' && err !== null ? (err as { code?: string }).code : undefined;
          if (code === '23505') {
            continue;
          }
          throw err;
        }
      }
    });

    return {
      consentIds: Object.freeze([idTerms, idPrivacy]),
      recordedAtIso,
    };
  }

  async getLegalTermsConsentStatus(input: {
    readonly workspaceId: string;
    readonly subjectPseudonym?: string;
  }): Promise<{
    readonly termsOfService: 'granted' | 'revoked';
    readonly privacyPolicy: 'granted' | 'revoked';
    readonly accepted: boolean;
    readonly policyVersion: string | null;
    readonly recordedAtIso: string | null;
  }> {
    const cleanWs = normalizeOrganizationId(input.workspaceId);
    await this.#ensureLocalConsentLedgerTablesIfNeeded();

    return this.#driver.transaction(async (tx) => {
      await tx.query('SET LOCAL ROLE ecbyts_app_user');
      await tx.query(`SELECT set_config('app.current_workspace_id', $1, true)`, [cleanWs]);
      const res = await tx.query<{
        consent_category: string;
        decision: 'granted' | 'revoked';
        policy_version: string;
        recorded_at: string | Date;
      }>(
        input.subjectPseudonym
          ? `SELECT consent_category, decision, policy_version, recorded_at
             FROM public.consent_ledger
             WHERE workspace_id = $1
               AND subject_pseudonym = $2
               AND consent_category IN ('terms_of_service', 'privacy_policy')
             ORDER BY recorded_at DESC
             LIMIT 10`
          : `SELECT consent_category, decision, policy_version, recorded_at
             FROM public.consent_ledger
             WHERE workspace_id = $1
               AND consent_category IN ('terms_of_service', 'privacy_policy')
             ORDER BY recorded_at DESC
             LIMIT 10`,
        input.subjectPseudonym ? [cleanWs, input.subjectPseudonym] : [cleanWs],
      );

      let termsOfService: 'granted' | 'revoked' | null = null;
      let privacyPolicy: 'granted' | 'revoked' | null = null;
      let policyVersion: string | null = null;
      let recordedAtIso: string | null = null;

      for (const row of res.rows) {
        if (row.consent_category === 'terms_of_service' && termsOfService === null) {
          termsOfService = row.decision === 'granted' ? 'granted' : 'revoked';
          policyVersion = row.policy_version;
          recordedAtIso =
            row.recorded_at instanceof Date
              ? row.recorded_at.toISOString()
              : new Date(row.recorded_at).toISOString();
        } else if (row.consent_category === 'privacy_policy' && privacyPolicy === null) {
          privacyPolicy = row.decision === 'granted' ? 'granted' : 'revoked';
        }
        if (termsOfService !== null && privacyPolicy !== null) {
          break;
        }
      }

      const resolvedTerms = termsOfService ?? 'revoked';
      const resolvedPrivacy = privacyPolicy ?? 'revoked';
      return {
        termsOfService: resolvedTerms,
        privacyPolicy: resolvedPrivacy,
        accepted: resolvedTerms === 'granted' && resolvedPrivacy === 'granted',
        policyVersion,
        recordedAtIso,
      };
    });
  }

  #localShortLinksReady = false;

  async #ensureLocalShortLinkTablesIfNeeded(): Promise<void> {
    if (this.backendMode === 'cloud_postgres' || this.#localShortLinksReady) {
      return;
    }
    await this.#ensureLocalConsentLedgerTablesIfNeeded();
    await this.#driver.transaction(async (tx) => {
      await tx.query(`
        CREATE TABLE IF NOT EXISTS public.twin_keys (
          key_id TEXT PRIMARY KEY CHECK (length(btrim(key_id)) > 0),
          workspace_id TEXT NOT NULL REFERENCES public.workspaces(workspace_id) ON DELETE CASCADE,
          originator_account_id TEXT NOT NULL CHECK (length(btrim(originator_account_id)) > 0),
          key_slug TEXT NOT NULL UNIQUE CHECK (key_slug ~ '^[a-z0-9][a-z0-9._-]{1,96}$'),
          title TEXT NOT NULL CHECK (length(btrim(title)) > 0),
          vertical_code TEXT NOT NULL CHECK (length(btrim(vertical_code)) > 0),
          crs_epsg INTEGER NOT NULL DEFAULT 4674 CHECK (crs_epsg > 0),
          ecbt_format_version TEXT NOT NULL DEFAULT '2.0' CHECK (length(btrim(ecbt_format_version)) > 0),
          is_open_source BOOLEAN NOT NULL DEFAULT TRUE,
          open_source_license TEXT NOT NULL DEFAULT 'AGPL-3.0-only' CHECK (
            open_source_license IN ('AGPL-3.0-only', 'PROPRIETARY_COMMERCIAL')
          ),
          active_commit_id TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await tx.query(`
        CREATE TABLE IF NOT EXISTS public.twin_commits (
          commit_id TEXT PRIMARY KEY CHECK (length(btrim(commit_id)) > 0),
          workspace_id TEXT NOT NULL REFERENCES public.workspaces(workspace_id) ON DELETE CASCADE,
          key_id TEXT NOT NULL REFERENCES public.twin_keys(key_id) ON DELETE CASCADE,
          parent_commit_id TEXT REFERENCES public.twin_commits(commit_id) ON DELETE SET NULL,
          author_pseudonym TEXT NOT NULL CHECK (length(btrim(author_pseudonym)) > 0),
          payload_sha256 TEXT NOT NULL CHECK (payload_sha256 ~ '^[0-9a-f]{64}$'),
          payload_sha3_256 TEXT NOT NULL CHECK (payload_sha3_256 ~ '^[0-9a-f]{64}$'),
          l1_invariants_passed BOOLEAN NOT NULL DEFAULT FALSE,
          snapshot_json JSONB NOT NULL CHECK (jsonb_typeof(snapshot_json) = 'object'),
          created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await tx.query(`
        CREATE TABLE IF NOT EXISTS public.twin_short_links (
          short_slug TEXT PRIMARY KEY CHECK (short_slug ~ '^[A-Za-z0-9_-]{4,64}$'),
          workspace_id TEXT NOT NULL REFERENCES public.workspaces(workspace_id) ON DELETE CASCADE,
          key_id TEXT NOT NULL REFERENCES public.twin_keys(key_id) ON DELETE CASCADE,
          target_commit_id TEXT REFERENCES public.twin_commits(commit_id) ON DELETE SET NULL,
          visibility TEXT NOT NULL DEFAULT 'private' CHECK (
            visibility IN ('private', 'public_demo', 'public_verified')
          ),
          expires_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await tx.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON public.twin_keys TO ecbyts_app_user`);
      await tx.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON public.twin_commits TO ecbyts_app_user`);
      await tx.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON public.twin_short_links TO ecbyts_app_user`);
      await tx.query(`ALTER TABLE public.twin_keys ENABLE ROW LEVEL SECURITY`);
      await tx.query(`ALTER TABLE public.twin_keys FORCE ROW LEVEL SECURITY`);
      await tx.query(`ALTER TABLE public.twin_commits ENABLE ROW LEVEL SECURITY`);
      await tx.query(`ALTER TABLE public.twin_commits FORCE ROW LEVEL SECURITY`);
      await tx.query(`ALTER TABLE public.twin_short_links ENABLE ROW LEVEL SECURITY`);
      await tx.query(`ALTER TABLE public.twin_short_links FORCE ROW LEVEL SECURITY`);
      await tx.query(`DROP POLICY IF EXISTS twin_keys_tenant_isolation ON public.twin_keys`);
      await tx.query(`
        CREATE POLICY twin_keys_tenant_isolation ON public.twin_keys
        AS PERMISSIVE FOR ALL TO ecbyts_app_user
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
        WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
      `);
      await tx.query(`DROP POLICY IF EXISTS twin_commits_tenant_isolation ON public.twin_commits`);
      await tx.query(`
        CREATE POLICY twin_commits_tenant_isolation ON public.twin_commits
        AS PERMISSIVE FOR ALL TO ecbyts_app_user
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
        WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
      `);
      await tx.query(`DROP POLICY IF EXISTS twin_short_links_select_unified ON public.twin_short_links`);
      await tx.query(`
        CREATE POLICY twin_short_links_select_unified ON public.twin_short_links
        AS PERMISSIVE FOR SELECT TO ecbyts_app_user
        USING (
          workspace_id = (SELECT private.ecbyts_current_workspace_id())
          OR (
            visibility IN ('public_demo', 'public_verified')
            AND (SELECT pg_catalog.current_setting('app.public_short_link_lookup', true)) = 'on'
            AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)
          )
        )
      `);
      await tx.query(`DROP POLICY IF EXISTS twin_short_links_insert ON public.twin_short_links`);
      await tx.query(`
        CREATE POLICY twin_short_links_insert ON public.twin_short_links
        AS PERMISSIVE FOR INSERT TO ecbyts_app_user
        WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
      `);
      await tx.query(`DROP POLICY IF EXISTS twin_short_links_update ON public.twin_short_links`);
      await tx.query(`
        CREATE POLICY twin_short_links_update ON public.twin_short_links
        AS PERMISSIVE FOR UPDATE TO ecbyts_app_user
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
        WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
      `);
      await tx.query(`DROP POLICY IF EXISTS twin_short_links_delete ON public.twin_short_links`);
      await tx.query(`
        CREATE POLICY twin_short_links_delete ON public.twin_short_links
        AS PERMISSIVE FOR DELETE TO ecbyts_app_user
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
      `);
    });
    this.#localShortLinksReady = true;
  }

  async saveServerShortLink(
    input: SaveServerShortLinkInput,
  ): Promise<PersistedServerShortLinkRecord> {
    const cleanCode = input.code.trim();
    const orgId = normalizeOrganizationId(input.organizationId);
    const cleanOwner = (input.ownerEmail ?? 'shortlink@ecbyts.local').trim().toLowerCase() || 'shortlink@ecbyts.local';
    const cleanProjectId =
      typeof input.projectId === 'string' && input.projectId.trim().length > 0
        ? input.projectId.trim()
        : input.snapshot?.projectId?.trim() || null;
    const scope = input.scope ?? 'readonly_3d_viewer';
    const createdAtIso = input.createdAtIso || new Date().toISOString();
    const expiresAtIso =
      typeof input.expiresAtIso === 'string' && input.expiresAtIso.trim().length > 0
        ? input.expiresAtIso.trim()
        : undefined;

    await this.#ensureLocalShortLinkTablesIfNeeded();
    await this.#ensureServerlessRuntimeTables();

    const wsSlug = `ws-${createHash('sha256').update(orgId, 'utf8').digest('hex').slice(0, 28)}`;
    const keySeed = `${orgId}::${cleanProjectId ?? cleanCode}`;
    const keyHex = createHash('sha256').update(keySeed, 'utf8').digest('hex').slice(0, 28);
    const keyId = `key-${keyHex}`;
    const keySlug = `k-${keyHex}`;
    const originatorId = `acct-${createHash('sha256').update(cleanOwner, 'utf8').digest('hex').slice(0, 16)}`;
    const commitId =
      input.snapshot !== undefined && input.snapshot !== null
        ? `cmt-${cleanCode.toLowerCase()}-${input.snapshotSha256.slice(0, 12)}`
        : null;

    await this.#driver.transaction(async (tx) => {
      await tx.query('SET LOCAL ROLE ecbyts_app_user');
      await tx.query(`SELECT set_config('app.current_workspace_id', $1, true)`, [orgId]);
      await tx.query(
        `INSERT INTO public.workspaces (workspace_id, slug, display_name, country_code, active_plan)
         VALUES ($1, $2, $3, 'BR', 'free_local')
         ON CONFLICT (workspace_id) DO NOTHING`,
        [orgId, wsSlug, `Workspace ${orgId}`],
      );
      await tx.query(
        `INSERT INTO public.twin_keys (
           key_id, workspace_id, originator_account_id, key_slug, title, vertical_code, crs_epsg
         ) VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (key_id) DO NOTHING`,
        [
          keyId,
          orgId,
          originatorId,
          keySlug,
          input.title.trim() || 'Modelo 3D .ecbt',
          input.snapshot?.vertical ?? 'contaminated_sites',
          input.snapshot?.crsEpsg ?? 4674,
        ],
      );
      if (commitId !== null && input.snapshot) {
        const snapJson = JSON.stringify(input.snapshot);
        const sha3Hex = createHash('sha3-256').update(snapJson, 'utf8').digest('hex');
        await tx.query(
          `INSERT INTO public.twin_commits (
             commit_id, workspace_id, key_id, author_pseudonym,
             payload_sha256, payload_sha3_256, l1_invariants_passed, snapshot_json, created_at
           ) VALUES ($1, $2, $3, $4, $5, $6, true, $7::jsonb, $8::timestamptz)
           ON CONFLICT (commit_id) DO NOTHING`,
          [
            commitId,
            orgId,
            keyId,
            originatorId,
            input.snapshotSha256,
            sha3Hex,
            snapJson,
            createdAtIso,
          ],
        );
      }
      await tx.query(
        `INSERT INTO public.twin_short_links (
           short_slug, workspace_id, key_id, target_commit_id, visibility, expires_at, created_at
         ) VALUES ($1, $2, $3, $4, 'public_demo', $5::timestamptz, $6::timestamptz)
         ON CONFLICT (short_slug) DO UPDATE
           SET target_commit_id = COALESCE(EXCLUDED.target_commit_id, public.twin_short_links.target_commit_id),
               visibility = 'public_demo',
               expires_at = EXCLUDED.expires_at`,
        [cleanCode, orgId, keyId, commitId, expiresAtIso ?? null, createdAtIso],
      );
    });

    const persistedPayload = {
      code: cleanCode,
      organizationId: orgId,
      projectId: cleanProjectId,
      snapshotSha256: input.snapshotSha256,
      title: input.title,
      branch: input.branch,
      ...(input.tag ? { tag: input.tag } : {}),
      scope,
      createdAtIso,
      ...(expiresAtIso ? { expiresAtIso } : {}),
      revoked: false,
      recordDigestSha256: input.recordDigestSha256,
      snapshot: input.snapshot ?? null,
    };

    await this.#runInTenantTx(
      orgId,
      async (tx) => {
        await tx.query(
          `INSERT INTO ecbyts_billing_serverless.serverless_project_messages (
             organization_id, project_id, message_id, author_email, message_json, created_at
           ) VALUES ($1, '__short_link_payload__', $2, $3, $4::jsonb, $5::timestamptz)
           ON CONFLICT (organization_id, project_id, message_id) DO UPDATE
             SET message_json = EXCLUDED.message_json,
                 created_at = EXCLUDED.created_at`,
          [orgId, cleanCode, cleanOwner, JSON.stringify(persistedPayload), createdAtIso],
        );
      },
      { ensureOrg: true },
    );

    return persistedPayload;
  }

  async getServerShortLinkByCode(code: string): Promise<PersistedServerShortLinkRecord | null> {
    const cleanCode = code.trim();
    if (!/^[A-Za-z0-9_-]{4,64}$/.test(cleanCode)) {
      return null;
    }
    await this.#ensureLocalShortLinkTablesIfNeeded();
    await this.#ensureServerlessRuntimeTables();

    const linkRow = await this.#driver.transaction(async (tx) => {
      await tx.query('SET LOCAL ROLE ecbyts_app_user');
      await tx.query(
        `SELECT
           set_config('app.current_workspace_id', '', true),
           set_config('app.public_short_link_lookup', 'on', true)`,
      );
      const res = await tx.query<{
        short_slug: string;
        workspace_id: string;
        key_id: string;
        target_commit_id: string | null;
        visibility: string;
        expires_at: string | Date | null;
        created_at: string | Date;
      }>(
        `SELECT short_slug, workspace_id, key_id, target_commit_id, visibility, expires_at, created_at
         FROM public.twin_short_links
         WHERE short_slug = $1
         LIMIT 1`,
        [cleanCode],
      );
      return res.rows[0] ?? null;
    });

    if (!linkRow || linkRow.visibility === 'private') {
      return null;
    }

    const wsId = linkRow.workspace_id;
    const metaJson = await this.#runInTenantTx(wsId, async (tx) => {
      const mRes = await tx.query<{ message_json: Record<string, unknown> }>(
        `SELECT message_json
         FROM ecbyts_billing_serverless.serverless_project_messages
         WHERE organization_id = $1
           AND project_id = '__short_link_payload__'
           AND message_id = $2
         LIMIT 1`,
        [wsId, cleanCode],
      );
      return mRes.rows[0]?.message_json ?? null;
    });

    if (metaJson?.['revoked'] === true) {
      return null;
    }

    const projectId =
      typeof metaJson?.['projectId'] === 'string' && metaJson['projectId'].trim().length > 0
        ? metaJson['projectId'].trim()
        : null;
    let snapshot: TwinProjectSnapshot | null =
      typeof metaJson?.['snapshot'] === 'object' &&
      metaJson['snapshot'] !== null &&
      !Array.isArray(metaJson['snapshot'])
        ? (metaJson['snapshot'] as TwinProjectSnapshot)
        : null;

    if (snapshot === null && linkRow.target_commit_id) {
      const commitSnap = await this.#driver.transaction(async (tx) => {
        await tx.query('SET LOCAL ROLE ecbyts_app_user');
        await tx.query(`SELECT set_config('app.current_workspace_id', $1, true)`, [wsId]);
        const cRes = await tx.query<{ snapshot_json: TwinProjectSnapshot }>(
          `SELECT snapshot_json FROM public.twin_commits WHERE commit_id = $1 LIMIT 1`,
          [linkRow.target_commit_id],
        );
        return cRes.rows[0]?.snapshot_json ?? null;
      });
      snapshot = commitSnap;
    }

    if (snapshot === null && projectId !== null) {
      snapshot = await this.getProject(projectId, wsId).catch(() => null);
    }

    const createdAtIso =
      typeof metaJson?.['createdAtIso'] === 'string' && metaJson['createdAtIso'].trim().length > 0
        ? metaJson['createdAtIso'].trim()
        : linkRow.created_at instanceof Date
          ? linkRow.created_at.toISOString()
          : new Date(linkRow.created_at).toISOString();
    const expiresAtIso =
      typeof metaJson?.['expiresAtIso'] === 'string' && metaJson['expiresAtIso'].trim().length > 0
        ? metaJson['expiresAtIso'].trim()
        : linkRow.expires_at instanceof Date
          ? linkRow.expires_at.toISOString()
          : typeof linkRow.expires_at === 'string'
            ? new Date(linkRow.expires_at).toISOString()
            : undefined;
    const snapshotSha256 =
      typeof metaJson?.['snapshotSha256'] === 'string' && /^[0-9a-f]{64}$/.test(metaJson['snapshotSha256'])
        ? metaJson['snapshotSha256']
        : snapshot !== null
          ? createHash('sha256').update(JSON.stringify(snapshot), 'utf8').digest('hex')
          : '0'.repeat(64);
    const title =
      typeof metaJson?.['title'] === 'string' && metaJson['title'].trim().length > 0
        ? metaJson['title'].trim()
        : snapshot?.title ?? 'Modelo 3D Compartilhado';
    const branch =
      typeof metaJson?.['branch'] === 'string' && metaJson['branch'].trim().length > 0
        ? metaJson['branch'].trim()
        : 'main';
    const tag =
      typeof metaJson?.['tag'] === 'string' && metaJson['tag'].trim().length > 0
        ? metaJson['tag'].trim()
        : undefined;
    const rawScope = metaJson?.['scope'];
    const scope =
      rawScope === 'readonly_audit_bundle' || rawScope === 'readonly_verify_seal'
        ? rawScope
        : 'readonly_3d_viewer';
    const recordDigestSha256 =
      typeof metaJson?.['recordDigestSha256'] === 'string' &&
      /^[0-9a-f]{64}$/.test(metaJson['recordDigestSha256'])
        ? metaJson['recordDigestSha256']
        : snapshotSha256;

    return {
      code: cleanCode,
      organizationId: wsId,
      projectId: projectId ?? snapshot?.projectId ?? null,
      snapshotSha256,
      title,
      branch,
      ...(tag ? { tag } : {}),
      scope,
      createdAtIso,
      ...(expiresAtIso ? { expiresAtIso } : {}),
      revoked: false,
      recordDigestSha256,
      snapshot,
    };
  }

  async revokeServerShortLink(code: string, organizationId: string): Promise<boolean> {
    const cleanCode = code.trim();
    const orgId = normalizeOrganizationId(organizationId);
    if (!/^[A-Za-z0-9_-]{4,64}$/.test(cleanCode)) {
      return false;
    }
    await this.#ensureLocalShortLinkTablesIfNeeded();
    await this.#ensureServerlessRuntimeTables();

    const updatedInPublic = await this.#driver.transaction(async (tx) => {
      await tx.query('SET LOCAL ROLE ecbyts_app_user');
      await tx.query(`SELECT set_config('app.current_workspace_id', $1, true)`, [orgId]);
      const res = await tx.query<{ short_slug: string }>(
        `UPDATE public.twin_short_links
         SET visibility = 'private',
             expires_at = NOW()
         WHERE short_slug = $1
           AND workspace_id = $2
         RETURNING short_slug`,
        [cleanCode, orgId],
      );
      return res.rows.length > 0;
    });

    await this.#runInTenantTx(orgId, async (tx) => {
      await tx.query(
        `UPDATE ecbyts_billing_serverless.serverless_project_messages
         SET message_json = message_json || jsonb_build_object('revoked', true, 'revokedAtIso', NOW()::text)
         WHERE organization_id = $1
           AND project_id = '__short_link_payload__'
           AND message_id = $2`,
        [orgId, cleanCode],
      );
    });

    return updatedInPublic;
  }
}
