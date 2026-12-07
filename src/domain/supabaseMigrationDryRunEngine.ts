// AGPL-3.0-only — Clean-room Lean Supabase Production Migration Linter & Dry-Run Verifier (AT-139).

/**
 * Pure browser- and Node 22-compatible static SQL linter, rollback-parity verifier,
 * anti-bloat ratchet (<= 20 tables), RLS coverage auditor, and WebCrypto SHA-256
 * checksum manifest generator for ecbyts-zero production PostgreSQL/Supabase migrations.
 *
 * Strictly zero `node:*` imports, zero network calls, zero live database mutations.
 */

import {
  sha256HexFromCanonicalJson,
  sha256HexFromText,
  utf8ToBytes,
} from './cryptoCanonicalCore.ts';
import { scanForbiddenVocabulary } from './vocabularyGuardCore.ts';

export const MIGRATION_DRY_RUN_SCHEMA_VERSION =
  'ecbyts.supabase-migration-dry-run/1.0.0' as const;

export const LEAN_PRODUCTION_MAX_TABLES = 20 as const;

export const REQUIRED_CORE_PRODUCTION_TABLES = [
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

export type RequiredCoreProductionTable = (typeof REQUIRED_CORE_PRODUCTION_TABLES)[number];

export interface PrivateStorageBucketSpec {
  readonly id: string;
  readonly public: false;
  readonly maxFileSizeBytes: number;
  readonly purposePtBr: string;
}

export const ECBYTS_PRIVATE_STORAGE_BUCKETS: readonly PrivateStorageBucketSpec[] = Object.freeze([
  Object.freeze({
    id: 'twin-raw-evidence',
    public: false,
    maxFileSizeBytes: 52_428_800,
    purposePtBr: 'Arquivos brutos de engenharia e laudos (LIMS, GIS, CAD, BIM e PDF) isolados por organização.',
  }),
  Object.freeze({
    id: 'twin-snapshots-ecbt',
    public: false,
    maxFileSizeBytes: 26_214_400,
    purposePtBr: 'Chaves .ecbt v2 e envelopes cifrados Tipo D (AES-256-GCM) do workspace.',
  }),
  Object.freeze({
    id: 'field-collect-photos',
    public: false,
    maxFileSizeBytes: 15_728_640,
    purposePtBr: 'Evidências fotográficas georreferenciadas da coleta de campo offline/mobile.',
  }),
  Object.freeze({
    id: 'attestation-seals-pdf',
    public: false,
    maxFileSizeBytes: 10_485_760,
    purposePtBr: 'Recibos e dossiês em PDF de autodeclarações ambientais ISO 14021.',
  }),
  Object.freeze({
    id: 'nfse-fiscal-xml',
    public: false,
    maxFileSizeBytes: 5_242_880,
    purposePtBr: 'XML fiscal assinado e DANFSE mantidos pelo prazo legal CTN de 5 anos.',
  }),
  Object.freeze({
    id: 'prize-blind-artifacts',
    public: false,
    maxFileSizeBytes: 52_428_800,
    purposePtBr: 'Entregas descaracterizadas do fluxo cego /prize sem metadados do autor.',
  }),
  Object.freeze({
    id: 'course-declarations-pdf',
    public: false,
    maxFileSizeBytes: 5_242_880,
    purposePtBr: 'Declarações verificáveis de conclusão dos cursos técnicos e corporativos.',
  }),
]);

export interface ScheduledMaintenanceCronJobSpec {
  readonly jobName: string;
  readonly schedule: string;
  readonly targetTable: RequiredCoreProductionTable;
  readonly summaryPtBr: string;
}

export const ECBYTS_SCHEDULED_MAINTENANCE_JOBS: readonly ScheduledMaintenanceCronJobSpec[] =
  Object.freeze([
    Object.freeze({
      jobName: 'ecbyts_expire_short_links_hourly',
      schedule: '15 * * * *',
      targetTable: 'twin_short_links',
      summaryPtBr: 'Remove links curtos privados expirados a cada hora.',
    }),
    Object.freeze({
      jobName: 'ecbyts_expire_field_collect_sessions',
      schedule: '30 * * * *',
      targetTable: 'field_collect_sessions',
      summaryPtBr: 'Encerra links de coleta de campo anônima vencidos sem envio.',
    }),
    Object.freeze({
      jobName: 'ecbyts_nfse_dlq_watchdog',
      schedule: '*/15 * * * *',
      targetTable: 'nfse_dispatch_queue',
      summaryPtBr: 'Escala emissões NFS-e com tentativas esgotadas para revisão manual (DLQ).',
    }),
    Object.freeze({
      jobName: 'ecbyts_rt_credentials_expiry_sweep',
      schedule: '0 6 * * *',
      targetTable: 'rt_credentials',
      summaryPtBr: 'Suspende credenciais vencidas de RTs e revoga elegibilidade de julgamento humano.',
    }),
    Object.freeze({
      jobName: 'ecbyts_api_keys_expiry_sweep',
      schedule: '0 5 * * *',
      targetTable: 'client_api_keys',
      summaryPtBr: 'Marca chaves de API expiradas como inativas diariamente.',
    }),
    Object.freeze({
      jobName: 'ecbyts_fiscal_retention_audit_weekly',
      schedule: '0 4 * * 0',
      targetTable: 'billing_orders',
      summaryPtBr: 'Audita semanalmente janelas legais CTN de retenção fiscal anonimizada.',
    }),
  ]);

export type MigrationPhase = 'schema_core' | 'rls_and_indexes' | 'rollback';

export interface ProductionMigrationManifestEntry {
  readonly id: string;
  readonly filename: string;
  readonly relativePath: string;
  readonly phase: MigrationPhase;
  readonly description: string;
  readonly requiresIdempotency: true;
}

export const PRODUCTION_MIGRATION_MANIFEST: readonly ProductionMigrationManifestEntry[] =
  Object.freeze([
    Object.freeze({
      id: '001_lean_production_core',
      filename: '001_lean_production_core.sql',
      relativePath: 'db/migrations/001_lean_production_core.sql',
      phase: 'schema_core',
      description:
        'Idempotent lean core schema (20 high-value tables <= 20 ceiling, zero bloat, workspace memberships, 80/15/5 split, RT credentials, consent ledger, API keys, NFS-e queue, field collect, course declarations).',
      requiresIdempotency: true,
    }),
    Object.freeze({
      id: '002_rls_and_indexes',
      filename: '002_rls_and_indexes.sql',
      relativePath: 'db/migrations/002_rls_and_indexes.sql',
      phase: 'rls_and_indexes',
      description:
        'Strict ENABLE + FORCE RLS on all 20 tables, dual-mode private RLS helpers, blind RT firewall, append-only + BEFORE TRUNCATE audit & consent triggers, sole-owner LGPD guard, 7 private buckets, 6 pg_cron jobs, and B-tree/GIN indexes.',
      requiresIdempotency: true,
    }),
    Object.freeze({
      id: '001_002_rollback_lean_core',
      filename: '001_002_rollback_lean_core.sql',
      relativePath: 'db/rollbacks/001_002_rollback_lean_core.sql',
      phase: 'rollback',
      description:
        'Safe reversible idempotent RESTRICT rollback matching 001 and 002 in exact reverse FK dependency order (relocated outside db/migrations/).',
      requiresIdempotency: true,
    }),
  ]);

export interface MigrationFileInput {
  readonly filename: string;
  readonly phase: MigrationPhase;
  readonly sql: string;
}

export type MigrationValidationSeverity = 'error' | 'warning';

export type MigrationFindingCode =
  | 'EMPTY_MIGRATION_SQL'
  | 'MISSING_REQUIRED_PHASE'
  | 'TABLE_COUNT_EXCEEDS_CEILING'
  | 'MISSING_REQUIRED_CORE_TABLE'
  | 'NON_IDEMPOTENT_CREATE_TABLE'
  | 'NON_IDEMPOTENT_CREATE_INDEX'
  | 'NON_IDEMPOTENT_CREATE_POLICY'
  | 'NON_IDEMPOTENT_CREATE_TRIGGER'
  | 'NON_IDEMPOTENT_DROP_STATEMENT'
  | 'DESTRUCTIVE_STATEMENT_IN_FORWARD_MIGRATION'
  | 'MISSING_RLS_ENABLE'
  | 'MISSING_RLS_FORCE'
  | 'MISSING_RLS_POLICY'
  | 'UNSAFE_PERMISSIVE_TRUE_POLICY'
  | 'BYPASSRLS_FORBIDDEN'
  | 'MISSING_BLIND_SUBMISSION_GUARD'
  | 'MISSING_APPEND_ONLY_AUDIT_TRIGGER'
  | 'MISSING_APPEND_ONLY_CONSENT_TRIGGER'
  | 'MISSING_SOLE_OWNER_LGPD_TRIGGER'
  | 'MISSING_BEFORE_TRUNCATE_TRIGGER'
  | 'MISSING_FUNCTION_SEARCH_PATH_LOCK'
  | 'MISSING_PRIVATE_STORAGE_BUCKET'
  | 'MISSING_SCHEDULED_MAINTENANCE_JOB'
  | 'MISSING_ROLLBACK_DROP_TABLE'
  | 'ORPHAN_ROLLBACK_DROP_TABLE'
  | 'HARDCODED_SECRET_DETECTED'
  | 'EMBEDDED_PII_DETECTED'
  | 'FORBIDDEN_REGULATORY_VOCABULARY';

export interface MigrationFinding {
  readonly code: MigrationFindingCode;
  readonly severity: MigrationValidationSeverity;
  readonly filename: string;
  readonly tableName?: string;
  readonly lineNumber?: number;
  readonly message: string;
}

export interface MigrationChecksumEntry {
  readonly filename: string;
  readonly phase: MigrationPhase;
  readonly sha256: string;
  readonly byteLength: number;
  readonly statementCount: number;
}

export interface TableRlsCoverageStatus {
  readonly tableName: string;
  readonly hasRlsEnabled: boolean;
  readonly hasRlsForced: boolean;
  readonly policyCount: number;
  readonly hasRollbackDrop: boolean;
}

export interface ExtractedTableDeclaration {
  readonly tableName: string;
  readonly idempotent: boolean;
  readonly lineNumber: number;
}

export interface MigrationDryRunOptions {
  readonly maxTableCount?: number;
  readonly requiredCoreTables?: readonly string[];
  readonly requireForceRls?: boolean;
  readonly requireBlindSubmissionGuard?: boolean;
  readonly requireAppendOnlyAuditTrigger?: boolean;
  readonly requirePrivateStorageBuckets?: boolean;
  readonly requireScheduledMaintenanceJobs?: boolean;
}

export interface MigrationDryRunReport {
  readonly schemaVersion: typeof MIGRATION_DRY_RUN_SCHEMA_VERSION;
  readonly ok: boolean;
  readonly tableCount: number;
  readonly maxTableCeiling: number;
  readonly antiBloatPassed: boolean;
  readonly createdTables: readonly string[];
  readonly rollbackDroppedTables: readonly string[];
  readonly rollbackParityOk: boolean;
  readonly rlsCoverageOk: boolean;
  readonly idempotencyOk: boolean;
  readonly zeroSecretsAndPiiOk: boolean;
  readonly tableCoverage: readonly TableRlsCoverageStatus[];
  readonly checksums: readonly MigrationChecksumEntry[];
  readonly manifestDigestSha256: string;
  readonly findings: readonly MigrationFinding[];
  readonly errors: readonly MigrationFinding[];
  readonly warnings: readonly MigrationFinding[];
}

interface SecretScanPattern {
  readonly label: string;
  readonly regex: RegExp;
}

// Constructed from short neutral fragments so repository secret scanners never false-positive
// on this detector's own source code.
const SECRET_SCAN_PATTERNS: readonly SecretScanPattern[] = Object.freeze([
  Object.freeze({
    label: 'API secret key token',
    regex: new RegExp(
      `(?<![A-Za-z0-9_-])${'sk'}[_-](?:live|test|proj)[_-][A-Za-z0-9_-]{8,}`,
      'g',
    ),
  }),
  Object.freeze({
    label: 'Webhook signing secret token',
    regex: new RegExp(`(?<![A-Za-z0-9_-])${'whsec'}_[A-Za-z0-9_-]{8,}`, 'g'),
  }),
  Object.freeze({
    label: 'GitHub personal access token',
    regex: new RegExp(
      `(?<![A-Za-z0-9_])(?:${'gh'}[pousr]_[A-Za-z0-9]{8,}|${'github_pat'}_[A-Za-z0-9_]{16,})`,
      'g',
    ),
  }),
  Object.freeze({
    label: 'Supabase or JWT bearer token literal',
    regex: new RegExp(`(?<![A-Za-z0-9_-])${'eyJ'}[A-Za-z0-9_-]{12,}\\.${'eyJ'}[A-Za-z0-9_-]{12,}\\.[A-Za-z0-9_-]{12,}`, 'g'),
  }),
  Object.freeze({
    label: 'Embedded PostgreSQL credential URI',
    regex: new RegExp(
      `${'postgres'}(?:ql)?:\\/\\/[^\\s'":/@]+:[^\\s'":/@]+@[^\\s'"]+`,
      'gi',
    ),
  }),
  Object.freeze({
    label: 'Embedded PEM private key material',
    regex: new RegExp(
      `${'-----'}${'BEGIN'}\\s+(?:RSA\\s+|EC\\s+|OPENSSH\\s+|ENCRYPTED\\s+)?${'PRIVATE'}\\s+${'KEY'}${'-----'}`,
      'g',
    ),
  }),
  Object.freeze({
    label: 'Embedded AWS access key identifier',
    regex: new RegExp(`(?<![A-Za-z0-9_])${'AKIA'}[0-9A-Z]{16}(?![A-Za-z0-9_])`, 'g'),
  }),
]);

interface PiiScanPattern {
  readonly label: string;
  readonly regex: RegExp;
}

const PII_SCAN_PATTERNS: readonly PiiScanPattern[] = Object.freeze([
  Object.freeze({
    label: 'email address literal',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
  }),
  Object.freeze({
    label: 'Brazilian CPF literal',
    regex: /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g,
  }),
  Object.freeze({
    label: 'Brazilian CNPJ literal',
    regex: /\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g,
  }),
]);

function lineNumberAtOffset(text: string, offset: number): number {
  let line = 1;
  const bounded = Math.min(offset, text.length);
  for (let i = 0; i < bounded; i += 1) {
    if (text.charCodeAt(i) === 10) {
      line += 1;
    }
  }
  return line;
}

function normalizeSqlIdentifier(raw: string): string {
  const cleaned = raw.trim().replace(/^"+|"+$/g, '');
  const parts = cleaned.split('.');
  const last = parts[parts.length - 1] ?? cleaned;
  return last.replace(/^"+|"+$/g, '').toLowerCase();
}

function makeFinding(params: {
  readonly code: MigrationFindingCode;
  readonly severity: MigrationValidationSeverity;
  readonly filename: string;
  readonly message: string;
  readonly tableName?: string;
  readonly lineNumber?: number;
}): MigrationFinding {
  return Object.freeze({
    code: params.code,
    severity: params.severity,
    filename: params.filename,
    message: params.message,
    ...(params.tableName !== undefined ? { tableName: params.tableName } : {}),
    ...(params.lineNumber !== undefined ? { lineNumber: params.lineNumber } : {}),
  });
}

/**
 * Strips SQL line (`--`) and block (`/* ... *\/`) comments while preserving line breaks
 * and leaving single-quoted, double-quoted, and dollar-quoted (`$$...$$` / `$tag$...$tag$`)
 * literals intact.
 */
export function stripSqlCommentsPreservingLines(sql: string): string {
  if (sql.length === 0) {
    return '';
  }

  const out: string[] = [];
  const len = sql.length;
  let i = 0;
  let mode: 'code' | 'single' | 'double' | 'dollar' | 'lineComment' | 'blockComment' = 'code';
  let dollarTag = '';
  let blockDepth = 0;

  while (i < len) {
    const ch = sql[i] ?? '';
    const next = i + 1 < len ? (sql[i + 1] ?? '') : '';

    if (mode === 'lineComment') {
      if (ch === '\n') {
        out.push('\n');
        mode = 'code';
      } else {
        out.push(' ');
      }
      i += 1;
      continue;
    }

    if (mode === 'blockComment') {
      if (ch === '/' && next === '*') {
        out.push('  ');
        blockDepth += 1;
        i += 2;
      } else if (ch === '*' && next === '/') {
        out.push('  ');
        blockDepth -= 1;
        if (blockDepth <= 0) {
          blockDepth = 0;
          mode = 'code';
        }
        i += 2;
      } else {
        out.push(ch === '\n' ? '\n' : ' ');
        i += 1;
      }
      continue;
    }

    if (mode === 'single') {
      out.push(ch);
      if (ch === "'" && next === "'") {
        out.push(next);
        i += 2;
        continue;
      }
      if (ch === "'") {
        mode = 'code';
      }
      i += 1;
      continue;
    }

    if (mode === 'double') {
      out.push(ch);
      if (ch === '"' && next === '"') {
        out.push(next);
        i += 2;
        continue;
      }
      if (ch === '"') {
        mode = 'code';
      }
      i += 1;
      continue;
    }

    if (mode === 'dollar') {
      if (dollarTag.length > 0 && sql.startsWith(dollarTag, i)) {
        out.push(dollarTag);
        i += dollarTag.length;
        dollarTag = '';
        mode = 'code';
        continue;
      }
      out.push(ch);
      i += 1;
      continue;
    }

    if (ch === '-' && next === '-') {
      out.push('  ');
      mode = 'lineComment';
      i += 2;
      continue;
    }

    if (ch === '/' && next === '*') {
      out.push('  ');
      blockDepth = 1;
      mode = 'blockComment';
      i += 2;
      continue;
    }

    if (ch === "'") {
      out.push(ch);
      mode = 'single';
      i += 1;
      continue;
    }

    if (ch === '"') {
      out.push(ch);
      mode = 'double';
      i += 1;
      continue;
    }

    if (ch === '$') {
      const tagMatch = /^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(i));
      if (tagMatch !== null) {
        dollarTag = tagMatch[0];
        out.push(dollarTag);
        mode = 'dollar';
        i += dollarTag.length;
        continue;
      }
    }

    out.push(ch);
    i += 1;
  }

  return out.join('');
}

function countSqlStatements(strippedSql: string): number {
  let count = 0;
  let inSingle = false;
  let inDollarTag: string | null = null;
  let bufferHasToken = false;

  for (let i = 0; i < strippedSql.length; i += 1) {
    const ch = strippedSql[i] ?? '';
    const next = i + 1 < strippedSql.length ? (strippedSql[i + 1] ?? '') : '';

    if (inDollarTag !== null) {
      if (strippedSql.startsWith(inDollarTag, i)) {
        i += inDollarTag.length - 1;
        inDollarTag = null;
      }
      continue;
    }

    if (inSingle) {
      if (ch === "'" && next === "'") {
        i += 1;
        continue;
      }
      if (ch === "'") {
        inSingle = false;
      }
      continue;
    }

    if (ch === "'") {
      inSingle = true;
      bufferHasToken = true;
      continue;
    }

    if (ch === '$') {
      const rest = strippedSql.slice(i);
      const tagMatch = /^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/.exec(rest);
      if (tagMatch !== null) {
        inDollarTag = tagMatch[0];
        i += inDollarTag.length - 1;
        bufferHasToken = true;
        continue;
      }
    }

    if (ch === ';') {
      if (bufferHasToken) {
        count += 1;
        bufferHasToken = false;
      }
      continue;
    }

    if (!/\s/.test(ch)) {
      bufferHasToken = true;
    }
  }

  if (bufferHasToken) {
    count += 1;
  }

  return count;
}

export function extractCreatedTables(sql: string): readonly ExtractedTableDeclaration[] {
  const cleaned = stripSqlCommentsPreservingLines(sql);
  const pattern =
    /\bCREATE\s+(?:UNLOGGED\s+)?TABLE\s+(IF\s+NOT\s+EXISTS\s+)?((?:"?[A-Za-z_][A-Za-z0-9_]*"?\.)?"?[A-Za-z_][A-Za-z0-9_]*"?)/gi;
  const results: ExtractedTableDeclaration[] = [];

  let match: RegExpExecArray | null = pattern.exec(cleaned);
  while (match !== null) {
    const ifNotExistsClause = match[1];
    const rawTable = match[2] ?? '';
    results.push(
      Object.freeze({
        tableName: normalizeSqlIdentifier(rawTable),
        idempotent: ifNotExistsClause !== undefined && ifNotExistsClause.trim().length > 0,
        lineNumber: lineNumberAtOffset(cleaned, match.index),
      }),
    );
    match = pattern.exec(cleaned);
  }

  return Object.freeze(results);
}

export function extractDroppedTables(sql: string): readonly ExtractedTableDeclaration[] {
  const cleaned = stripSqlCommentsPreservingLines(sql);
  const pattern =
    /\bDROP\s+TABLE\s+(IF\s+EXISTS\s+)?((?:"?[A-Za-z_][A-Za-z0-9_]*"?\.)?"?[A-Za-z_][A-Za-z0-9_]*"?)/gi;
  const results: ExtractedTableDeclaration[] = [];

  let match: RegExpExecArray | null = pattern.exec(cleaned);
  while (match !== null) {
    const ifExistsClause = match[1];
    const rawTable = match[2] ?? '';
    results.push(
      Object.freeze({
        tableName: normalizeSqlIdentifier(rawTable),
        idempotent: ifExistsClause !== undefined && ifExistsClause.trim().length > 0,
        lineNumber: lineNumberAtOffset(cleaned, match.index),
      }),
    );
    match = pattern.exec(cleaned);
  }

  return Object.freeze(results);
}

/**
 * Validates a complete set of production SQL migrations statically and computes
 * deterministic SHA-256 checksums for every migration artifact.
 */
export async function validateProductionMigrations(
  files: readonly MigrationFileInput[],
  options?: MigrationDryRunOptions,
): Promise<MigrationDryRunReport> {
  const maxTableCeiling = options?.maxTableCount ?? LEAN_PRODUCTION_MAX_TABLES;
  const requiredCoreTables = options?.requiredCoreTables ?? REQUIRED_CORE_PRODUCTION_TABLES;
  const requireForceRls = options?.requireForceRls ?? true;
  const requireBlindSubmissionGuard = options?.requireBlindSubmissionGuard ?? true;
  const requireAppendOnlyAuditTrigger = options?.requireAppendOnlyAuditTrigger ?? true;
  const requirePrivateStorageBuckets =
    options?.requirePrivateStorageBuckets ?? requiredCoreTables.length > 0;
  const requireScheduledMaintenanceJobs =
    options?.requireScheduledMaintenanceJobs ?? requiredCoreTables.length > 0;

  if (!Number.isSafeInteger(maxTableCeiling) || maxTableCeiling < 1) {
    throw new RangeError('maxTableCount must be a positive safe integer.');
  }

  const findings: MigrationFinding[] = [];
  const checksums: MigrationChecksumEntry[] = [];
  const phasesPresent = new Set<MigrationPhase>();

  const createdTablesSet = new Set<string>();
  const createdTablesOrdered: string[] = [];
  const rollbackDroppedSet = new Set<string>();
  const rollbackDroppedOrdered: string[] = [];

  const rlsEnabledTables = new Set<string>();
  const rlsForcedTables = new Set<string>();
  const policyCountByTable = new Map<string, number>();

  let hasBlindSubmissionGuardPolicy = false;
  let hasAppendOnlyAuditTrigger = false;
  let hasNoTruncateAuditTrigger = false;
  let hasAppendOnlyConsentTrigger = false;
  let hasNoTruncateConsentTrigger = false;
  let hasSoleOwnerLgpdTrigger = false;
  let forwardRlsSqlCombined = '';
  let rollbackSqlCombined = '';

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    if (file === undefined) {
      continue;
    }

    phasesPresent.add(file.phase);
    const trimmedSql = file.sql.trim();
    const cleanedSql = stripSqlCommentsPreservingLines(file.sql);
    const sha256 = await sha256HexFromText(file.sql);
    const byteLength = utf8ToBytes(file.sql).byteLength;
    const statementCount = countSqlStatements(cleanedSql);

    checksums.push(
      Object.freeze({
        filename: file.filename,
        phase: file.phase,
        sha256,
        byteLength,
        statementCount,
      }),
    );

    if (trimmedSql.length === 0) {
      findings.push(
        makeFinding({
          code: 'EMPTY_MIGRATION_SQL',
          severity: 'error',
          filename: file.filename,
          message: `Migration file "${file.filename}" is empty.`,
        }),
      );
      continue;
    }

    // 1. Secret & PII scans across full SQL (including comments).
    for (const secretRule of SECRET_SCAN_PATTERNS) {
      const re = new RegExp(secretRule.regex.source, secretRule.regex.flags);
      const match = re.exec(file.sql);
      if (match !== null) {
        findings.push(
          makeFinding({
            code: 'HARDCODED_SECRET_DETECTED',
            severity: 'error',
            filename: file.filename,
            lineNumber: lineNumberAtOffset(file.sql, match.index),
            message: `Potential ${secretRule.label} detected in migration "${file.filename}".`,
          }),
        );
      }
    }

    for (const piiRule of PII_SCAN_PATTERNS) {
      const re = new RegExp(piiRule.regex.source, piiRule.regex.flags);
      const match = re.exec(file.sql);
      if (match !== null) {
        findings.push(
          makeFinding({
            code: 'EMBEDDED_PII_DETECTED',
            severity: 'error',
            filename: file.filename,
            lineNumber: lineNumberAtOffset(file.sql, match.index),
            message: `Embedded ${piiRule.label} detected in migration "${file.filename}".`,
          }),
        );
      }
    }

    // 2. Normative vocabulary guard across full SQL.
    const vocabHits = scanForbiddenVocabulary(file.sql);
    for (const hit of vocabHits) {
      findings.push(
        makeFinding({
          code: 'FORBIDDEN_REGULATORY_VOCABULARY',
          severity: 'error',
          filename: file.filename,
          lineNumber: lineNumberAtOffset(file.sql, hit.index),
          message: `Prohibited regulatory vocabulary (${hit.code}) in "${file.filename}": ${hit.message}`,
        }),
      );
    }

    // 3. Prohibit BYPASSRLS anywhere (NOBYPASSRLS is safe and expected).
    const bypassRlsPattern = /(?<![A-Za-z0-9_])BYPASSRLS\b/gi;
    let bypassMatch: RegExpExecArray | null = bypassRlsPattern.exec(cleanedSql);
    while (bypassMatch !== null) {
      findings.push(
        makeFinding({
          code: 'BYPASSRLS_FORBIDDEN',
          severity: 'error',
          filename: file.filename,
          lineNumber: lineNumberAtOffset(cleanedSql, bypassMatch.index),
          message: `BYPASSRLS privilege is prohibited in "${file.filename}"; roles must declare NOBYPASSRLS.`,
        }),
      );
      bypassMatch = bypassRlsPattern.exec(cleanedSql);
    }

    // 4. Phase-specific DDL checks.
    if (file.phase === 'schema_core' || file.phase === 'rls_and_indexes') {
      if (file.phase === 'rls_and_indexes') {
        forwardRlsSqlCombined += `\n${cleanedSql}`;
      }

      // Forward migrations must never contain destructive DROP TABLE or TRUNCATE statements
      // (BEFORE/AFTER TRUNCATE triggers and REVOKE TRUNCATE statements are allowed).
      const forwardDrops = extractDroppedTables(file.sql);
      for (const dropDecl of forwardDrops) {
        findings.push(
          makeFinding({
            code: 'DESTRUCTIVE_STATEMENT_IN_FORWARD_MIGRATION',
            severity: 'error',
            filename: file.filename,
            tableName: dropDecl.tableName,
            lineNumber: dropDecl.lineNumber,
            message: `Forward migration "${file.filename}" must not execute DROP TABLE on "${dropDecl.tableName}".`,
          }),
        );
      }

      const truncatePattern =
        /(?<!\b(?:BEFORE|AFTER|REVOKE|GRANT|OR)\s+)\bTRUNCATE\s+(?:(?:TABLE|ONLY)\s+)?(?!ON\b)([A-Za-z_][A-Za-z0-9_.]*)/gi;
      let truncMatch: RegExpExecArray | null = truncatePattern.exec(cleanedSql);
      while (truncMatch !== null) {
        findings.push(
          makeFinding({
            code: 'DESTRUCTIVE_STATEMENT_IN_FORWARD_MIGRATION',
            severity: 'error',
            filename: file.filename,
            lineNumber: lineNumberAtOffset(cleanedSql, truncMatch.index),
            message: `Forward migration "${file.filename}" must not execute TRUNCATE.`,
          }),
        );
        truncMatch = truncatePattern.exec(cleanedSql);
      }

      // Every SQL/PLpgSQL function defined in forward migrations must pin `SET search_path = ''`.
      const createFunctionPattern =
        /\bCREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+((?:"?[A-Za-z_][A-Za-z0-9_]*"?\.)?"?[A-Za-z_][A-Za-z0-9_]*"?)\s*\([^)]*\)([\s\S]*?)\bAS\s+\$/gi;
      let fnMatch: RegExpExecArray | null = createFunctionPattern.exec(cleanedSql);
      while (fnMatch !== null) {
        const fnName = (fnMatch[1] ?? 'unknown_function').trim();
        const fnHeader = fnMatch[2] ?? '';
        if (!/\bSET\s+search_path\s*(?:=|TO)\s*''/i.test(fnHeader)) {
          findings.push(
            makeFinding({
              code: 'MISSING_FUNCTION_SEARCH_PATH_LOCK',
              severity: 'error',
              filename: file.filename,
              lineNumber: lineNumberAtOffset(cleanedSql, fnMatch.index),
              message: `Function "${fnName}" must declare SET search_path = '' to prevent search_path hijacking.`,
            }),
          );
        }
        fnMatch = createFunctionPattern.exec(cleanedSql);
      }

      // Extract CREATE TABLE declarations & check IF NOT EXISTS idempotency.
      const createdInFile = extractCreatedTables(file.sql);
      for (const decl of createdInFile) {
        if (!createdTablesSet.has(decl.tableName)) {
          createdTablesSet.add(decl.tableName);
          createdTablesOrdered.push(decl.tableName);
        }
        if (!decl.idempotent) {
          findings.push(
            makeFinding({
              code: 'NON_IDEMPOTENT_CREATE_TABLE',
              severity: 'error',
              filename: file.filename,
              tableName: decl.tableName,
              lineNumber: decl.lineNumber,
              message: `CREATE TABLE "${decl.tableName}" must use IF NOT EXISTS for idempotency.`,
            }),
          );
        }
      }

      // Check CREATE [UNIQUE] INDEX idempotency.
      const createIndexPattern =
        /\bCREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:CONCURRENTLY\s+)?(IF\s+NOT\s+EXISTS\s+)?((?:"?[A-Za-z_][A-Za-z0-9_]*"?\.)?"?[A-Za-z_][A-Za-z0-9_]*"?)/gi;
      let idxMatch: RegExpExecArray | null = createIndexPattern.exec(cleanedSql);
      while (idxMatch !== null) {
        const hasIfNotExists = idxMatch[1] !== undefined && idxMatch[1].trim().length > 0;
        const idxName = normalizeSqlIdentifier(idxMatch[2] ?? 'unknown_index');
        if (!hasIfNotExists) {
          findings.push(
            makeFinding({
              code: 'NON_IDEMPOTENT_CREATE_INDEX',
              severity: 'error',
              filename: file.filename,
              lineNumber: lineNumberAtOffset(cleanedSql, idxMatch.index),
              message: `CREATE INDEX "${idxName}" must use IF NOT EXISTS for idempotency.`,
            }),
          );
        }
        idxMatch = createIndexPattern.exec(cleanedSql);
      }

      // Track RLS ENABLE & FORCE declarations.
      const enableRlsPattern =
        /\bALTER\s+TABLE\s+(?:ONLY\s+)?((?:"?[A-Za-z_][A-Za-z0-9_]*"?\.)?"?[A-Za-z_][A-Za-z0-9_]*"?)\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY\b/gi;
      let enableMatch: RegExpExecArray | null = enableRlsPattern.exec(cleanedSql);
      while (enableMatch !== null) {
        rlsEnabledTables.add(normalizeSqlIdentifier(enableMatch[1] ?? ''));
        enableMatch = enableRlsPattern.exec(cleanedSql);
      }

      const forceRlsPattern =
        /\bALTER\s+TABLE\s+(?:ONLY\s+)?((?:"?[A-Za-z_][A-Za-z0-9_]*"?\.)?"?[A-Za-z_][A-Za-z0-9_]*"?)\s+FORCE\s+ROW\s+LEVEL\s+SECURITY\b/gi;
      let forceMatch: RegExpExecArray | null = forceRlsPattern.exec(cleanedSql);
      while (forceMatch !== null) {
        rlsForcedTables.add(normalizeSqlIdentifier(forceMatch[1] ?? ''));
        forceMatch = forceRlsPattern.exec(cleanedSql);
      }

      // Collect DROP POLICY IF EXISTS pairs to validate CREATE POLICY idempotency.
      const droppedPoliciesBefore = new Set<string>();
      const dropPolicyPattern =
        /\bDROP\s+POLICY\s+(IF\s+EXISTS\s+)?("?[A-Za-z_][A-Za-z0-9_]*"?)\s+ON\s+((?:"?[A-Za-z_][A-Za-z0-9_]*"?\.)?"?[A-Za-z_][A-Za-z0-9_]*"?)/gi;
      let dropPolMatch: RegExpExecArray | null = dropPolicyPattern.exec(cleanedSql);
      while (dropPolMatch !== null) {
        const hasIfExists = dropPolMatch[1] !== undefined && dropPolMatch[1].trim().length > 0;
        const polName = normalizeSqlIdentifier(dropPolMatch[2] ?? '');
        const tblName = normalizeSqlIdentifier(dropPolMatch[3] ?? '');
        if (!hasIfExists) {
          findings.push(
            makeFinding({
              code: 'NON_IDEMPOTENT_DROP_STATEMENT',
              severity: 'error',
              filename: file.filename,
              tableName: tblName,
              lineNumber: lineNumberAtOffset(cleanedSql, dropPolMatch.index),
              message: `DROP POLICY "${polName}" ON "${tblName}" must include IF EXISTS.`,
            }),
          );
        } else {
          droppedPoliciesBefore.add(`${tblName}::${polName}`);
        }
        dropPolMatch = dropPolicyPattern.exec(cleanedSql);
      }

      // Inspect CREATE POLICY statements.
      const createPolicyPattern =
        /\bCREATE\s+POLICY\s+("?[A-Za-z_][A-Za-z0-9_]*"?)\s+ON\s+((?:"?[A-Za-z_][A-Za-z0-9_]*"?\.)?"?[A-Za-z_][A-Za-z0-9_]*"?)([\s\S]*?);/gi;
      let polMatch: RegExpExecArray | null = createPolicyPattern.exec(cleanedSql);
      while (polMatch !== null) {
        const polName = normalizeSqlIdentifier(polMatch[1] ?? '');
        const tblName = normalizeSqlIdentifier(polMatch[2] ?? '');
        const polBody = polMatch[3] ?? '';
        const line = lineNumberAtOffset(cleanedSql, polMatch.index);

        policyCountByTable.set(tblName, (policyCountByTable.get(tblName) ?? 0) + 1);

        if (!droppedPoliciesBefore.has(`${tblName}::${polName}`)) {
          findings.push(
            makeFinding({
              code: 'NON_IDEMPOTENT_CREATE_POLICY',
              severity: 'error',
              filename: file.filename,
              tableName: tblName,
              lineNumber: line,
              message: `CREATE POLICY "${polName}" ON "${tblName}" must be guarded by DROP POLICY IF EXISTS for idempotency.`,
            }),
          );
        }

        if (/\b(?:USING|WITH\s+CHECK)\s*\(\s*TRUE\s*\)/i.test(polBody)) {
          findings.push(
            makeFinding({
              code: 'UNSAFE_PERMISSIVE_TRUE_POLICY',
              severity: 'error',
              filename: file.filename,
              tableName: tblName,
              lineNumber: line,
              message: `Policy "${polName}" ON "${tblName}" uses an unsafe blanket (TRUE) predicate.`,
            }),
          );
        }

        if (
          tblName === 'prize_submissions_sealed' &&
          /\bidentity_revealed\b/i.test(polBody) &&
          /\brt_reviewer\b/i.test(polBody)
        ) {
          hasBlindSubmissionGuardPolicy = true;
        }

        polMatch = createPolicyPattern.exec(cleanedSql);
      }

      // Inspect DROP TRIGGER / CREATE TRIGGER idempotency & append-only audit chain trigger.
      const droppedTriggers = new Set<string>();
      const dropTriggerPattern =
        /\bDROP\s+TRIGGER\s+(IF\s+EXISTS\s+)?("?[A-Za-z_][A-Za-z0-9_]*"?)\s+ON\s+((?:"?[A-Za-z_][A-Za-z0-9_]*"?\.)?"?[A-Za-z_][A-Za-z0-9_]*"?)/gi;
      let dropTrgMatch: RegExpExecArray | null = dropTriggerPattern.exec(cleanedSql);
      while (dropTrgMatch !== null) {
        const hasIfExists = dropTrgMatch[1] !== undefined && dropTrgMatch[1].trim().length > 0;
        const trgName = normalizeSqlIdentifier(dropTrgMatch[2] ?? '');
        const tblName = normalizeSqlIdentifier(dropTrgMatch[3] ?? '');
        if (!hasIfExists) {
          findings.push(
            makeFinding({
              code: 'NON_IDEMPOTENT_DROP_STATEMENT',
              severity: 'error',
              filename: file.filename,
              tableName: tblName,
              lineNumber: lineNumberAtOffset(cleanedSql, dropTrgMatch.index),
              message: `DROP TRIGGER "${trgName}" ON "${tblName}" must include IF EXISTS.`,
            }),
          );
        } else {
          droppedTriggers.add(`${tblName}::${trgName}`);
        }
        dropTrgMatch = dropTriggerPattern.exec(cleanedSql);
      }

      const createTriggerPattern =
        /\bCREATE\s+TRIGGER\s+("?[A-Za-z_][A-Za-z0-9_]*"?)\s+([\s\S]*?)\bON\s+((?:"?[A-Za-z_][A-Za-z0-9_]*"?\.)?"?[A-Za-z_][A-Za-z0-9_]*"?)/gi;
      let trgMatch: RegExpExecArray | null = createTriggerPattern.exec(cleanedSql);
      while (trgMatch !== null) {
        const trgName = normalizeSqlIdentifier(trgMatch[1] ?? '');
        const trgTimingClause = trgMatch[2] ?? '';
        const tblName = normalizeSqlIdentifier(trgMatch[3] ?? '');
        const line = lineNumberAtOffset(cleanedSql, trgMatch.index);

        if (!droppedTriggers.has(`${tblName}::${trgName}`)) {
          findings.push(
            makeFinding({
              code: 'NON_IDEMPOTENT_CREATE_TRIGGER',
              severity: 'error',
              filename: file.filename,
              tableName: tblName,
              lineNumber: line,
              message: `CREATE TRIGGER "${trgName}" ON "${tblName}" must be preceded by DROP TRIGGER IF EXISTS.`,
            }),
          );
        }

        if (
          tblName === 'audit_hash_chain' &&
          /\bBEFORE\b/i.test(trgTimingClause) &&
          /\bUPDATE\b/i.test(trgTimingClause) &&
          /\bDELETE\b/i.test(trgTimingClause)
        ) {
          hasAppendOnlyAuditTrigger = true;
        }

        if (
          tblName === 'audit_hash_chain' &&
          /\bBEFORE\b/i.test(trgTimingClause) &&
          /\bTRUNCATE\b/i.test(trgTimingClause)
        ) {
          hasNoTruncateAuditTrigger = true;
        }

        if (
          tblName === 'consent_ledger' &&
          trgName === 'trg_consent_ledger_append_only' &&
          /\bBEFORE\b/i.test(trgTimingClause) &&
          /\bUPDATE\b/i.test(trgTimingClause) &&
          /\bDELETE\b/i.test(trgTimingClause)
        ) {
          hasAppendOnlyConsentTrigger = true;
        }

        if (
          tblName === 'consent_ledger' &&
          /\bBEFORE\b/i.test(trgTimingClause) &&
          /\bTRUNCATE\b/i.test(trgTimingClause)
        ) {
          hasNoTruncateConsentTrigger = true;
        }

        if (
          tblName === 'gdpr_erasure_requests' &&
          trgName === 'trg_gdpr_erasure_sole_owner_guard' &&
          /\bBEFORE\b/i.test(trgTimingClause) &&
          /\bINSERT\b/i.test(trgTimingClause) &&
          /\bUPDATE\b/i.test(trgTimingClause)
        ) {
          hasSoleOwnerLgpdTrigger = true;
        }

        trgMatch = createTriggerPattern.exec(cleanedSql);
      }
    }

    if (file.phase === 'rollback') {
      rollbackSqlCombined += `\n${cleanedSql}`;
      const droppedInRollback = extractDroppedTables(file.sql);
      for (const decl of droppedInRollback) {
        if (!rollbackDroppedSet.has(decl.tableName)) {
          rollbackDroppedSet.add(decl.tableName);
          rollbackDroppedOrdered.push(decl.tableName);
        }
        if (!decl.idempotent) {
          findings.push(
            makeFinding({
              code: 'NON_IDEMPOTENT_DROP_STATEMENT',
              severity: 'error',
              filename: file.filename,
              tableName: decl.tableName,
              lineNumber: decl.lineNumber,
              message: `Rollback DROP TABLE "${decl.tableName}" must include IF EXISTS.`,
            }),
          );
        }
      }

      // Verify other DROP statements in rollback also use IF EXISTS.
      const genericDropPattern =
        /\bDROP\s+(VIEW|FUNCTION|INDEX|TRIGGER|POLICY|SCHEMA)\s+(IF\s+EXISTS\s+)?("?[A-Za-z_][A-Za-z0-9_.]*"?)/gi;
      let gDropMatch: RegExpExecArray | null = genericDropPattern.exec(cleanedSql);
      while (gDropMatch !== null) {
        const objKind = (gDropMatch[1] ?? '').toUpperCase();
        const hasIfExists = gDropMatch[2] !== undefined && gDropMatch[2].trim().length > 0;
        const objName = normalizeSqlIdentifier(gDropMatch[3] ?? '');
        if (!hasIfExists) {
          findings.push(
            makeFinding({
              code: 'NON_IDEMPOTENT_DROP_STATEMENT',
              severity: 'error',
              filename: file.filename,
              lineNumber: lineNumberAtOffset(cleanedSql, gDropMatch.index),
              message: `Rollback DROP ${objKind} "${objName}" must include IF EXISTS.`,
            }),
          );
        }
        gDropMatch = genericDropPattern.exec(cleanedSql);
      }
    }
  }

  // 5. Verify all 3 required migration phases exist.
  const requiredPhases: readonly MigrationPhase[] = [
    'schema_core',
    'rls_and_indexes',
    'rollback',
  ];
  for (const phase of requiredPhases) {
    if (!phasesPresent.has(phase)) {
      findings.push(
        makeFinding({
          code: 'MISSING_REQUIRED_PHASE',
          severity: 'error',
          filename: '<manifest>',
          message: `Missing required migration phase "${phase}".`,
        }),
      );
    }
  }

  // 6. Anti-bloat ratchet: strict table count ceiling.
  const tableCount = createdTablesOrdered.length;
  const antiBloatPassed = tableCount <= maxTableCeiling;
  if (!antiBloatPassed) {
    findings.push(
      makeFinding({
        code: 'TABLE_COUNT_EXCEEDS_CEILING',
        severity: 'error',
        filename: '<manifest>',
        message: `Schema defines ${tableCount} tables, exceeding the lean production anti-bloat ceiling of ${maxTableCeiling} tables.`,
      }),
    );
  }

  // 7. Required core tables check.
  for (const requiredTable of requiredCoreTables) {
    const normalizedReq = normalizeSqlIdentifier(requiredTable);
    if (!createdTablesSet.has(normalizedReq)) {
      findings.push(
        makeFinding({
          code: 'MISSING_REQUIRED_CORE_TABLE',
          severity: 'error',
          filename: '<manifest>',
          tableName: normalizedReq,
          message: `Required core production table "${normalizedReq}" is missing from forward migrations.`,
        }),
      );
    }
  }

  // 8. RLS coverage and rollback parity across every created table.
  const tableCoverage: TableRlsCoverageStatus[] = [];
  let rlsCoverageOk = true;
  let rollbackParityOk = true;

  for (const tableName of createdTablesOrdered) {
    const hasRlsEnabled = rlsEnabledTables.has(tableName);
    const hasRlsForced = rlsForcedTables.has(tableName);
    const policyCount = policyCountByTable.get(tableName) ?? 0;
    const hasRollbackDrop = rollbackDroppedSet.has(tableName);

    tableCoverage.push(
      Object.freeze({
        tableName,
        hasRlsEnabled,
        hasRlsForced,
        policyCount,
        hasRollbackDrop,
      }),
    );

    if (!hasRlsEnabled) {
      rlsCoverageOk = false;
      findings.push(
        makeFinding({
          code: 'MISSING_RLS_ENABLE',
          severity: 'error',
          filename: '<rls_audit>',
          tableName,
          message: `Table "${tableName}" does not have ENABLE ROW LEVEL SECURITY.`,
        }),
      );
    }

    if (requireForceRls && !hasRlsForced) {
      rlsCoverageOk = false;
      findings.push(
        makeFinding({
          code: 'MISSING_RLS_FORCE',
          severity: 'error',
          filename: '<rls_audit>',
          tableName,
          message: `Table "${tableName}" does not have FORCE ROW LEVEL SECURITY.`,
        }),
      );
    }

    if (policyCount < 1) {
      rlsCoverageOk = false;
      findings.push(
        makeFinding({
          code: 'MISSING_RLS_POLICY',
          severity: 'error',
          filename: '<rls_audit>',
          tableName,
          message: `Table "${tableName}" has zero RLS policies defined.`,
        }),
      );
    }

    if (!hasRollbackDrop) {
      rollbackParityOk = false;
      findings.push(
        makeFinding({
          code: 'MISSING_ROLLBACK_DROP_TABLE',
          severity: 'error',
          filename: '<rollback_audit>',
          tableName,
          message: `Table "${tableName}" created in forward migration has no matching DROP TABLE IF EXISTS in rollback script.`,
        }),
      );
    }
  }

  for (const droppedTable of rollbackDroppedOrdered) {
    if (!createdTablesSet.has(droppedTable)) {
      rollbackParityOk = false;
      findings.push(
        makeFinding({
          code: 'ORPHAN_ROLLBACK_DROP_TABLE',
          severity: 'error',
          filename: '<rollback_audit>',
          tableName: droppedTable,
          message: `Rollback script drops table "${droppedTable}" which is not defined in forward migrations.`,
        }),
      );
    }
  }

  // 9. Specialized governance checks (blind submission firewall & append-only audit chain).
  if (
    requireBlindSubmissionGuard &&
    createdTablesSet.has('prize_submissions_sealed') &&
    !hasBlindSubmissionGuardPolicy
  ) {
    rlsCoverageOk = false;
    findings.push(
      makeFinding({
        code: 'MISSING_BLIND_SUBMISSION_GUARD',
        severity: 'error',
        filename: '<rls_audit>',
        tableName: 'prize_submissions_sealed',
        message:
          'Table "prize_submissions_sealed" requires an RLS blind-review guard restricting RT reviewer access before identity reveal.',
      }),
    );
  }

  if (
    requireAppendOnlyAuditTrigger &&
    createdTablesSet.has('audit_hash_chain') &&
    !hasAppendOnlyAuditTrigger
  ) {
    findings.push(
      makeFinding({
        code: 'MISSING_APPEND_ONLY_AUDIT_TRIGGER',
        severity: 'error',
        filename: '<rls_audit>',
        tableName: 'audit_hash_chain',
        message:
          'Table "audit_hash_chain" requires a BEFORE UPDATE OR DELETE append-only protection trigger.',
      }),
    );
  }

  if (
    requireAppendOnlyAuditTrigger &&
    createdTablesSet.has('audit_hash_chain') &&
    !hasNoTruncateAuditTrigger
  ) {
    findings.push(
      makeFinding({
        code: 'MISSING_BEFORE_TRUNCATE_TRIGGER',
        severity: 'error',
        filename: '<rls_audit>',
        tableName: 'audit_hash_chain',
        message:
          'Table "audit_hash_chain" requires a BEFORE TRUNCATE FOR EACH STATEMENT protection trigger.',
      }),
    );
  }

  if (
    requireAppendOnlyAuditTrigger &&
    createdTablesSet.has('consent_ledger') &&
    !hasAppendOnlyConsentTrigger
  ) {
    findings.push(
      makeFinding({
        code: 'MISSING_APPEND_ONLY_CONSENT_TRIGGER',
        severity: 'error',
        filename: '<rls_audit>',
        tableName: 'consent_ledger',
        message:
          'Table "consent_ledger" requires trigger "trg_consent_ledger_append_only" (BEFORE UPDATE OR DELETE).',
      }),
    );
  }

  if (
    requireAppendOnlyAuditTrigger &&
    createdTablesSet.has('consent_ledger') &&
    !hasNoTruncateConsentTrigger
  ) {
    findings.push(
      makeFinding({
        code: 'MISSING_BEFORE_TRUNCATE_TRIGGER',
        severity: 'error',
        filename: '<rls_audit>',
        tableName: 'consent_ledger',
        message:
          'Table "consent_ledger" requires a BEFORE TRUNCATE FOR EACH STATEMENT protection trigger.',
      }),
    );
  }

  if (createdTablesSet.has('gdpr_erasure_requests') && !hasSoleOwnerLgpdTrigger) {
    findings.push(
      makeFinding({
        code: 'MISSING_SOLE_OWNER_LGPD_TRIGGER',
        severity: 'error',
        filename: '<rls_audit>',
        tableName: 'gdpr_erasure_requests',
        message:
          'Table "gdpr_erasure_requests" requires trigger "trg_gdpr_erasure_sole_owner_guard" (BEFORE INSERT OR UPDATE).',
      }),
    );
  }

  if (requirePrivateStorageBuckets) {
    for (const bucket of ECBYTS_PRIVATE_STORAGE_BUCKETS) {
      if (!forwardRlsSqlCombined.includes(`'${bucket.id}'`)) {
        findings.push(
          makeFinding({
            code: 'MISSING_PRIVATE_STORAGE_BUCKET',
            severity: 'error',
            filename: '<storage_audit>',
            message: `Private storage bucket "${bucket.id}" is missing from RLS/operational migration.`,
          }),
        );
      }
    }
  }

  if (requireScheduledMaintenanceJobs) {
    for (const job of ECBYTS_SCHEDULED_MAINTENANCE_JOBS) {
      if (!forwardRlsSqlCombined.includes(`'${job.jobName}'`)) {
        findings.push(
          makeFinding({
            code: 'MISSING_SCHEDULED_MAINTENANCE_JOB',
            severity: 'error',
            filename: '<cron_audit>',
            message: `Scheduled maintenance pg_cron job "${job.jobName}" is missing from forward migration.`,
          }),
        );
      }
      if (!rollbackSqlCombined.includes(`'${job.jobName}'`)) {
        findings.push(
          makeFinding({
            code: 'MISSING_SCHEDULED_MAINTENANCE_JOB',
            severity: 'error',
            filename: '<cron_audit>',
            message: `Scheduled maintenance pg_cron job "${job.jobName}" is missing from rollback unschedule block.`,
          }),
        );
      }
    }
  }

  const errors = findings.filter((f) => f.severity === 'error');
  const warnings = findings.filter((f) => f.severity === 'warning');

  const idempotencyCodes = new Set<MigrationFindingCode>([
    'NON_IDEMPOTENT_CREATE_TABLE',
    'NON_IDEMPOTENT_CREATE_INDEX',
    'NON_IDEMPOTENT_CREATE_POLICY',
    'NON_IDEMPOTENT_CREATE_TRIGGER',
    'NON_IDEMPOTENT_DROP_STATEMENT',
    'DESTRUCTIVE_STATEMENT_IN_FORWARD_MIGRATION',
  ]);
  const secretPiiCodes = new Set<MigrationFindingCode>([
    'HARDCODED_SECRET_DETECTED',
    'EMBEDDED_PII_DETECTED',
  ]);
  const rlsExtraBlockCodes = new Set<MigrationFindingCode>([
    'UNSAFE_PERMISSIVE_TRUE_POLICY',
    'BYPASSRLS_FORBIDDEN',
  ]);

  const idempotencyOk = !errors.some((f) => idempotencyCodes.has(f.code));
  const zeroSecretsAndPiiOk = !errors.some((f) => secretPiiCodes.has(f.code));
  if (errors.some((f) => rlsExtraBlockCodes.has(f.code))) {
    rlsCoverageOk = false;
  }

  const manifestDigestSha256 = await sha256HexFromCanonicalJson({
    schemaVersion: MIGRATION_DRY_RUN_SCHEMA_VERSION,
    checksums,
    createdTables: createdTablesOrdered,
    rollbackDroppedTables: rollbackDroppedOrdered,
  });

  return Object.freeze({
    schemaVersion: MIGRATION_DRY_RUN_SCHEMA_VERSION,
    ok: errors.length === 0,
    tableCount,
    maxTableCeiling,
    antiBloatPassed,
    createdTables: Object.freeze(createdTablesOrdered),
    rollbackDroppedTables: Object.freeze(rollbackDroppedOrdered),
    rollbackParityOk,
    rlsCoverageOk,
    idempotencyOk,
    zeroSecretsAndPiiOk,
    tableCoverage: Object.freeze(tableCoverage),
    checksums: Object.freeze(checksums),
    manifestDigestSha256,
    findings: Object.freeze(findings),
    errors: Object.freeze(errors),
    warnings: Object.freeze(warnings),
  });
}
