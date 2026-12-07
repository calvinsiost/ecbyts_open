// AGPL-3.0-only — Clean-room DR Drill (RTO/RPO) & Homologation Migration Zero-Loss Verifier (AT-123).

/**
 * Pure, deterministic Disaster Recovery (DR) Drill & Homologation Verifier.
 *
 * Strictly browser- and Node 22-compatible:
 *  - Zero Node-only imports and zero browser-only globals (globalThis + WebCrypto only).
 *  - All cryptographic digests use standard Web Crypto via `./cryptoCanonicalCore.ts`.
 *  - Produces `DrDrillEvidenceReceipt` objects structurally compatible with
 *    `PreflightEvidenceReceipt` in `./productionCutoverRunbook.ts`.
 */

import type {
  SelfDeclarationSeal,
  TwinProjectSnapshot,
  VerticalDomainId,
} from '../contracts/types.ts';
import {
  GENESIS_SHA256_HEX,
  canonicalizeJsonDeterministic,
  constantTimeEqualStrings,
  isSha256Hex64,
  sha256HexFromText,
} from './cryptoCanonicalCore.ts';
import type { PreflightEvidenceReceipt } from './productionCutoverRunbook.ts';

export const DR_SNAPSHOT_SCHEMA_VERSION = 'ecbyts.dr-snapshot/1.0.0' as const;
export const DR_DRILL_RECEIPT_SCHEMA_VERSION = 'ecbyts.dr-drill-receipt/1.0.0' as const;
export const HOMOLOGATION_MATRIX_SCHEMA_VERSION = 'ecbyts.homologation-matrix/1.0.0' as const;
export const DEFAULT_MAX_ALLOWED_RTO_MS = 180_000 as const;
export const DEFAULT_DR_DRILL_ARTIFACT_REF = '.runtime/dr-drill-report.json' as const;

export const REQUIRED_HOMOLOGATION_JOURNEY_IDS = [
  'human_studio_flow',
  'ai_agent_mcp_flow',
  'payment_and_nfse_flow',
  'cinema_3d_and_qr_flow',
  'lgpd_and_rls_isolation',
  'dr_drill_rto_rpo',
] as const;

export type RequiredHomologationJourneyId = (typeof REQUIRED_HOMOLOGATION_JOURNEY_IDS)[number];

export const HOMOLOGATION_CORE_JOURNEY_CATALOG: Readonly<
  Record<RequiredHomologationJourneyId, string>
> = Object.freeze({
  human_studio_flow:
    'Jornada Humana no Estúdio 3D (sessão autenticada, projeto, consulta e qualificação)',
  ai_agent_mcp_flow:
    'Jornada de Agente de IA via MCP (ferramentas com menor privilégio e chave de idempotência)',
  payment_and_nfse_flow:
    'Jornada Financeira e Fiscal (checkout idempotente e validação de NFS-e em centavos)',
  cinema_3d_and_qr_flow:
    'Jornada 3D e QR Code Público (Autodeclaração ambiental ISO 14021 de 1ª parte)',
  lgpd_and_rls_isolation:
    'Isolamento Multi-Inquilino (RLS no PostgreSQL) e Direitos do Titular LGPD',
  dr_drill_rto_rpo:
    'Simulado Real de Recuperação de Desastres (DR Drill — tempo de retomada RTO e perda zero RPO)',
});

export type DrConsultingTeamSize = '1-10' | '11-50' | '51-250' | '250+';

export type DrConsultingScope =
  | 'corporate_ai_course'
  | 'digital_twin_rollout'
  | 'normative_modeling'
  | 'enterprise_integration';

export interface DrBackupProjectRecord {
  readonly organizationId: string;
  readonly projectId: string;
  readonly ownerEmail?: string | null;
  readonly snapshot: TwinProjectSnapshot;
}

export interface DrBackupSealRecord {
  readonly organizationId: string;
  readonly seal: SelfDeclarationSeal;
}

export interface DrBackupConsultingIntakeRecord {
  readonly organizationId: string;
  readonly intakeId: string;
  readonly requesterName: string;
  readonly requesterEmail: string;
  readonly organizationName: string;
  readonly teamSize: DrConsultingTeamSize;
  readonly scope: DrConsultingScope;
  readonly verticals: readonly VerticalDomainId[];
  readonly notes: string;
}

export interface DrBackupSnapshotInput {
  readonly capturedAtIso: string;
  readonly projects: readonly DrBackupProjectRecord[];
  readonly seals: readonly DrBackupSealRecord[];
  readonly consultingIntakes: readonly DrBackupConsultingIntakeRecord[];
}

export interface DrBackupSnapshotBundle {
  readonly schemaVersion: typeof DR_SNAPSHOT_SCHEMA_VERSION;
  readonly capturedAtIso: string;
  readonly organizationIds: readonly string[];
  readonly projects: readonly DrBackupProjectRecord[];
  readonly seals: readonly DrBackupSealRecord[];
  readonly consultingIntakes: readonly DrBackupConsultingIntakeRecord[];
  readonly totalRecordCount: number;
  readonly bundleSha256: string;
}

export interface DrBackupSnapshotIntegrityCheck {
  readonly valid: boolean;
  readonly expectedSha256: string;
  readonly actualSha256: string;
  readonly reason: string | null;
}

export interface DrRestoreParityInput {
  readonly sourceBundle: DrBackupSnapshotBundle;
  readonly restoredProjects: readonly DrBackupProjectRecord[];
  readonly restoredSeals: readonly DrBackupSealRecord[];
  readonly restoredIntakes: readonly DrBackupConsultingIntakeRecord[];
  readonly rtoMs: number;
  readonly maxAllowedRtoMs?: number;
  readonly rlsTenantIsolationVerified: boolean;
  readonly artifactRef?: string;
  readonly verifiedAtIso?: string;
}

export type DrDrillFailureCode =
  | 'SOURCE_BUNDLE_TAMPERED'
  | 'CHECKSUM_PARITY_MISMATCH'
  | 'RPO_RECORDS_LOST'
  | 'UNEXPECTED_EXTRA_RECORDS_DETECTED'
  | 'RTO_BUDGET_EXCEEDED'
  | 'INVALID_RTO_MEASUREMENT'
  | 'RLS_TENANT_ISOLATION_NOT_VERIFIED';

export interface DrDrillEvidenceReceipt extends PreflightEvidenceReceipt {
  readonly schemaVersion: typeof DR_DRILL_RECEIPT_SCHEMA_VERSION;
  readonly passed: boolean;
  readonly rtoMs: number;
  readonly maxAllowedRtoMs: number;
  readonly rtoWithinBudget: boolean;
  readonly rpoLostRecords: number;
  readonly unexpectedExtraRecordsCount: number;
  readonly sourceRecordCount: number;
  readonly restoredRecordCount: number;
  readonly sourceSha256: string;
  readonly restoredSha256: string;
  readonly checksumMatch: boolean;
  readonly sourceBundleIntegrityValid: boolean;
  readonly rlsIsolationPassed: boolean;
  readonly organizationIds: readonly string[];
  readonly failureCodes: readonly DrDrillFailureCode[];
  readonly failureReasons: readonly string[];
  readonly receiptSha256: string;
  readonly artifactRef: string;
  readonly digestSha256: string;
  readonly recordedAtIso: string;
  readonly summary: string;
}

export interface HomologationJourneyResult {
  readonly journeyId: string;
  readonly labelPtBr: string;
  readonly passed: boolean;
  readonly durationMs: number;
  readonly detail: string;
}

export interface HomologationJourneyMatrixReport {
  readonly schemaVersion: typeof HOMOLOGATION_MATRIX_SCHEMA_VERSION;
  readonly homologationReady: boolean;
  readonly requiredJourneyCount: number;
  readonly passedRequiredCount: number;
  readonly totalExecutedCount: number;
  readonly totalDurationMs: number;
  readonly missingJourneyIds: readonly RequiredHomologationJourneyId[];
  readonly failedJourneyIds: readonly string[];
  readonly duplicateJourneyIds: readonly string[];
  readonly invalidJourneyIds: readonly string[];
  readonly journeys: readonly HomologationJourneyResult[];
  readonly summaryPtBr: string;
}

const ISO_8601_TIMESTAMP_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;

function compareCodeUnits(left: string, right: string): number {
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}

function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const trimmed = value.trim();
  if (!ISO_8601_TIMESTAMP_RE.test(trimmed)) {
    return false;
  }
  return Number.isFinite(Date.parse(trimmed));
}

function isValidNonZeroSha256(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const normalized = value.trim().toLowerCase();
  return isSha256Hex64(normalized) && normalized !== GENESIS_SHA256_HEX;
}

function normalizeIsoInstantPreservingInvalid(value: string): string {
  const trimmed = value.trim();
  if (!ISO_8601_TIMESTAMP_RE.test(trimmed)) {
    return trimmed;
  }
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : trimmed;
}

function normalizeOrganizationId(raw: string): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (trimmed.length === 0) {
    throw new Error('INVALID_DR_ORGANIZATION_ID: organizationId must be a non-empty string.');
  }
  return trimmed;
}

function normalizeProjectRecord(record: DrBackupProjectRecord): DrBackupProjectRecord {
  const organizationId = normalizeOrganizationId(record.organizationId);
  const projectId =
    typeof record.projectId === 'string' && record.projectId.trim().length > 0
      ? record.projectId.trim()
      : record.snapshot.projectId.trim();
  const normalizedOwner =
    typeof record.ownerEmail === 'string' && record.ownerEmail.trim().length > 0
      ? record.ownerEmail.trim().toLowerCase()
      : null;

  return {
    organizationId,
    projectId,
    ownerEmail: normalizedOwner,
    snapshot: record.snapshot,
  };
}

function normalizeSealRecord(record: DrBackupSealRecord): DrBackupSealRecord {
  const organizationId = normalizeOrganizationId(record.organizationId);
  const seal = record.seal;

  return {
    organizationId,
    seal: {
      sealId: seal.sealId.trim(),
      partitionId: seal.partitionId.trim(),
      projectTitle: seal.projectTitle.trim(),
      claimStandard: seal.claimStandard,
      issuedAtIso: normalizeIsoInstantPreservingInvalid(seal.issuedAtIso),
      declarantName: seal.declarantName.trim(),
      technicalRegistryCode: seal.technicalRegistryCode.trim(),
      payloadSha256: seal.payloadSha256.trim().toLowerCase(),
      verificationPath: seal.verificationPath.trim(),
    },
  };
}

function normalizeIntakeRecord(
  record: DrBackupConsultingIntakeRecord,
): DrBackupConsultingIntakeRecord {
  const organizationId = normalizeOrganizationId(record.organizationId);
  return {
    organizationId,
    intakeId: record.intakeId.trim(),
    requesterName: record.requesterName.trim(),
    requesterEmail: record.requesterEmail.trim().toLowerCase(),
    organizationName: record.organizationName.trim(),
    teamSize: record.teamSize,
    scope: record.scope,
    verticals: [...record.verticals],
    notes: (record.notes ?? '').trim(),
  };
}

function sortProjectsDeterministically(
  records: readonly DrBackupProjectRecord[],
): readonly DrBackupProjectRecord[] {
  const decorated = records.map((rec) => {
    const normalized = normalizeProjectRecord(rec);
    return {
      record: normalized,
      canonical: canonicalizeJsonDeterministic(normalized),
    };
  });
  decorated.sort((a, b) => {
    const byOrg = compareCodeUnits(a.record.organizationId, b.record.organizationId);
    if (byOrg !== 0) return byOrg;
    const byProject = compareCodeUnits(a.record.projectId, b.record.projectId);
    if (byProject !== 0) return byProject;
    return compareCodeUnits(a.canonical, b.canonical);
  });
  return decorated.map((item) => item.record);
}

function sortSealsDeterministically(
  records: readonly DrBackupSealRecord[],
): readonly DrBackupSealRecord[] {
  const decorated = records.map((rec) => {
    const normalized = normalizeSealRecord(rec);
    return {
      record: normalized,
      canonical: canonicalizeJsonDeterministic(normalized),
    };
  });
  decorated.sort((a, b) => {
    const byOrg = compareCodeUnits(a.record.organizationId, b.record.organizationId);
    if (byOrg !== 0) return byOrg;
    const bySealId = compareCodeUnits(a.record.seal.sealId, b.record.seal.sealId);
    if (bySealId !== 0) return bySealId;
    const byHash = compareCodeUnits(a.record.seal.payloadSha256, b.record.seal.payloadSha256);
    if (byHash !== 0) return byHash;
    return compareCodeUnits(a.canonical, b.canonical);
  });
  return decorated.map((item) => item.record);
}

function sortIntakesDeterministically(
  records: readonly DrBackupConsultingIntakeRecord[],
): readonly DrBackupConsultingIntakeRecord[] {
  const decorated = records.map((rec) => {
    const normalized = normalizeIntakeRecord(rec);
    return {
      record: normalized,
      canonical: canonicalizeJsonDeterministic(normalized),
    };
  });
  decorated.sort((a, b) => {
    const byOrg = compareCodeUnits(a.record.organizationId, b.record.organizationId);
    if (byOrg !== 0) return byOrg;
    const byIntakeId = compareCodeUnits(a.record.intakeId, b.record.intakeId);
    if (byIntakeId !== 0) return byIntakeId;
    const byEmail = compareCodeUnits(a.record.requesterEmail, b.record.requesterEmail);
    if (byEmail !== 0) return byEmail;
    return compareCodeUnits(a.canonical, b.canonical);
  });
  return decorated.map((item) => item.record);
}

function collectSortedOrganizationIds(
  projects: readonly DrBackupProjectRecord[],
  seals: readonly DrBackupSealRecord[],
  consultingIntakes: readonly DrBackupConsultingIntakeRecord[],
): readonly string[] {
  const orgSet = new Set<string>();
  for (const item of projects) {
    orgSet.add(item.organizationId);
  }
  for (const item of seals) {
    orgSet.add(item.organizationId);
  }
  for (const item of consultingIntakes) {
    orgSet.add(item.organizationId);
  }
  return Array.from(orgSet).sort(compareCodeUnits);
}

async function computeCanonicalBundleSha256(payload: {
  readonly schemaVersion: typeof DR_SNAPSHOT_SCHEMA_VERSION;
  readonly capturedAtIso: string;
  readonly organizationIds: readonly string[];
  readonly projects: readonly DrBackupProjectRecord[];
  readonly seals: readonly DrBackupSealRecord[];
  readonly consultingIntakes: readonly DrBackupConsultingIntakeRecord[];
}): Promise<string> {
  const canonicalJson = canonicalizeJsonDeterministic({
    schemaVersion: payload.schemaVersion,
    capturedAtIso: payload.capturedAtIso,
    organizationIds: payload.organizationIds,
    projects: payload.projects,
    seals: payload.seals,
    consultingIntakes: payload.consultingIntakes,
  });
  return sha256HexFromText(canonicalJson);
}

function countCanonicalMultisetDiff(
  sourceRecords: readonly unknown[],
  restoredRecords: readonly unknown[],
): { readonly lostCount: number; readonly extraCount: number } {
  const restoredCounts = new Map<string, number>();
  for (const item of restoredRecords) {
    const key = canonicalizeJsonDeterministic(item);
    restoredCounts.set(key, (restoredCounts.get(key) ?? 0) + 1);
  }

  let lostCount = 0;
  for (const item of sourceRecords) {
    const key = canonicalizeJsonDeterministic(item);
    const available = restoredCounts.get(key) ?? 0;
    if (available > 0) {
      restoredCounts.set(key, available - 1);
    } else {
      lostCount += 1;
    }
  }

  let extraCount = 0;
  for (const remaining of restoredCounts.values()) {
    if (remaining > 0) {
      extraCount += remaining;
    }
  }

  return { lostCount, extraCount };
}

function roundMs(value: number): number {
  return Math.round(value * 100) / 100;
}

function resolveArtifactRef(raw: string | undefined): string {
  if (typeof raw === 'string' && raw.trim().length >= 3) {
    return raw.trim();
  }
  return DEFAULT_DR_DRILL_ARTIFACT_REF;
}

function resolveRecordedAtIso(verifiedAtIso: string | undefined, capturedAtIso: string): string {
  if (isValidIsoTimestamp(verifiedAtIso)) {
    return verifiedAtIso.trim();
  }
  if (isValidIsoTimestamp(capturedAtIso)) {
    return capturedAtIso.trim();
  }
  return new Date().toISOString();
}

export async function buildSignedDrBackupSnapshot(
  data: DrBackupSnapshotInput,
): Promise<DrBackupSnapshotBundle> {
  if (!isValidIsoTimestamp(data.capturedAtIso)) {
    throw new Error(
      'INVALID_CAPTURED_AT_ISO: capturedAtIso must be a valid ISO-8601 timestamp with timezone.',
    );
  }

  const capturedAtIso = data.capturedAtIso.trim();
  const projects = sortProjectsDeterministically(data.projects);
  const seals = sortSealsDeterministically(data.seals);
  const consultingIntakes = sortIntakesDeterministically(data.consultingIntakes);
  const organizationIds = collectSortedOrganizationIds(projects, seals, consultingIntakes);

  const bundleSha256 = await computeCanonicalBundleSha256({
    schemaVersion: DR_SNAPSHOT_SCHEMA_VERSION,
    capturedAtIso,
    organizationIds,
    projects,
    seals,
    consultingIntakes,
  });

  return {
    schemaVersion: DR_SNAPSHOT_SCHEMA_VERSION,
    capturedAtIso,
    organizationIds,
    projects,
    seals,
    consultingIntakes,
    totalRecordCount: projects.length + seals.length + consultingIntakes.length,
    bundleSha256,
  };
}

export async function verifyDrBackupSnapshotIntegrity(
  bundle: DrBackupSnapshotBundle,
): Promise<DrBackupSnapshotIntegrityCheck> {
  const claimedSha =
    typeof bundle?.bundleSha256 === 'string' ? bundle.bundleSha256.trim().toLowerCase() : '';

  if (bundle?.schemaVersion !== DR_SNAPSHOT_SCHEMA_VERSION) {
    return {
      valid: false,
      expectedSha256: claimedSha,
      actualSha256: '',
      reason: `Schema inválido no pacote de backup DR (esperado "${DR_SNAPSHOT_SCHEMA_VERSION}").`,
    };
  }

  if (!isValidIsoTimestamp(bundle.capturedAtIso)) {
    return {
      valid: false,
      expectedSha256: claimedSha,
      actualSha256: '',
      reason: 'Timestamp capturedAtIso ausente ou inválido no pacote de backup DR.',
    };
  }

  if (!isValidNonZeroSha256(claimedSha)) {
    return {
      valid: false,
      expectedSha256: claimedSha,
      actualSha256: '',
      reason: 'Hash SHA-256 (bundleSha256) ausente, malformado ou zerado.',
    };
  }

  let projects: readonly DrBackupProjectRecord[];
  let seals: readonly DrBackupSealRecord[];
  let consultingIntakes: readonly DrBackupConsultingIntakeRecord[];
  try {
    projects = sortProjectsDeterministically(bundle.projects);
    seals = sortSealsDeterministically(bundle.seals);
    consultingIntakes = sortIntakesDeterministically(bundle.consultingIntakes);
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : String(err);
    return {
      valid: false,
      expectedSha256: claimedSha,
      actualSha256: '',
      reason: `Registro inválido ao canonizar pacote de backup DR: ${detail}`,
    };
  }

  const derivedOrgIds = collectSortedOrganizationIds(projects, seals, consultingIntakes);
  const declaredOrgIds = Array.isArray(bundle.organizationIds)
    ? bundle.organizationIds.map((id) => (typeof id === 'string' ? id.trim() : ''))
    : [];

  const orgIdsMatch =
    declaredOrgIds.length === derivedOrgIds.length &&
    declaredOrgIds.every((orgId, idx) => orgId === derivedOrgIds[idx]);

  const actualSha256 = await computeCanonicalBundleSha256({
    schemaVersion: DR_SNAPSHOT_SCHEMA_VERSION,
    capturedAtIso: bundle.capturedAtIso.trim(),
    organizationIds: declaredOrgIds,
    projects,
    seals,
    consultingIntakes,
  });

  if (!orgIdsMatch) {
    return {
      valid: false,
      expectedSha256: claimedSha,
      actualSha256,
      reason:
        'Lista de organizationIds declarada no pacote DR diverge das organizações presentes nos registros.',
    };
  }

  if (!constantTimeEqualStrings(claimedSha, actualSha256)) {
    return {
      valid: false,
      expectedSha256: claimedSha,
      actualSha256,
      reason:
        'Divergência de SHA-256 no pacote de backup DR: o conteúdo foi alterado após a assinatura.',
    };
  }

  return {
    valid: true,
    expectedSha256: claimedSha,
    actualSha256,
    reason: null,
  };
}

export async function verifyDrRestoreParity(
  input: DrRestoreParityInput,
): Promise<DrDrillEvidenceReceipt> {
  const {
    sourceBundle,
    restoredProjects,
    restoredSeals,
    restoredIntakes,
    rtoMs,
    maxAllowedRtoMs = DEFAULT_MAX_ALLOWED_RTO_MS,
    rlsTenantIsolationVerified,
  } = input;

  const failureCodes: DrDrillFailureCode[] = [];
  const failureReasons: string[] = [];

  const sourceIntegrity = await verifyDrBackupSnapshotIntegrity(sourceBundle);
  if (!sourceIntegrity.valid) {
    failureCodes.push('SOURCE_BUNDLE_TAMPERED');
    failureReasons.push(
      sourceIntegrity.reason ??
        'Pacote de origem do backup DR falhou na verificação de integridade SHA-256.',
    );
  }

  const normalizedSourceProjects = sortProjectsDeterministically(sourceBundle.projects);
  const normalizedSourceSeals = sortSealsDeterministically(sourceBundle.seals);
  const normalizedSourceIntakes = sortIntakesDeterministically(sourceBundle.consultingIntakes);

  const normalizedRestoredProjects = sortProjectsDeterministically(restoredProjects);
  const normalizedRestoredSeals = sortSealsDeterministically(restoredSeals);
  const normalizedRestoredIntakes = sortIntakesDeterministically(restoredIntakes);

  const restoredOrganizationIds = collectSortedOrganizationIds(
    normalizedRestoredProjects,
    normalizedRestoredSeals,
    normalizedRestoredIntakes,
  );

  const restoredSha256 = await computeCanonicalBundleSha256({
    schemaVersion: DR_SNAPSHOT_SCHEMA_VERSION,
    capturedAtIso:
      typeof sourceBundle.capturedAtIso === 'string' ? sourceBundle.capturedAtIso.trim() : '',
    organizationIds: restoredOrganizationIds,
    projects: normalizedRestoredProjects,
    seals: normalizedRestoredSeals,
    consultingIntakes: normalizedRestoredIntakes,
  });

  const projectDiff = countCanonicalMultisetDiff(
    normalizedSourceProjects,
    normalizedRestoredProjects,
  );
  const sealDiff = countCanonicalMultisetDiff(normalizedSourceSeals, normalizedRestoredSeals);
  const intakeDiff = countCanonicalMultisetDiff(normalizedSourceIntakes, normalizedRestoredIntakes);

  const rpoLostRecords = projectDiff.lostCount + sealDiff.lostCount + intakeDiff.lostCount;
  const unexpectedExtraRecordsCount =
    projectDiff.extraCount + sealDiff.extraCount + intakeDiff.extraCount;

  const sourceRecordCount =
    normalizedSourceProjects.length + normalizedSourceSeals.length + normalizedSourceIntakes.length;
  const restoredRecordCount =
    normalizedRestoredProjects.length +
    normalizedRestoredSeals.length +
    normalizedRestoredIntakes.length;

  const sourceSha256 =
    typeof sourceBundle.bundleSha256 === 'string'
      ? sourceBundle.bundleSha256.trim().toLowerCase()
      : '';

  const checksumMatch =
    sourceIntegrity.valid &&
    isValidNonZeroSha256(sourceSha256) &&
    constantTimeEqualStrings(sourceSha256, restoredSha256);

  if (rpoLostRecords > 0) {
    failureCodes.push('RPO_RECORDS_LOST');
    failureReasons.push(
      `Perda de dados detectada no simulado DR (RPO > 0): ${rpoLostRecords} registro(s) não restaurado(s) integralmente.`,
    );
  }

  if (unexpectedExtraRecordsCount > 0) {
    failureCodes.push('UNEXPECTED_EXTRA_RECORDS_DETECTED');
    failureReasons.push(
      `Foram encontrados ${unexpectedExtraRecordsCount} registro(s) inesperados ou alterados na base restaurada.`,
    );
  }

  if (!checksumMatch) {
    failureCodes.push('CHECKSUM_PARITY_MISMATCH');
    failureReasons.push(
      'Hash SHA-256 canônico da base restaurada não confere com o backup assinado de origem.',
    );
  }

  const validRtoInput = typeof rtoMs === 'number' && Number.isFinite(rtoMs) && rtoMs >= 0;
  const validMaxRtoInput =
    typeof maxAllowedRtoMs === 'number' && Number.isFinite(maxAllowedRtoMs) && maxAllowedRtoMs > 0;

  let rtoWithinBudget = false;
  if (!validRtoInput || !validMaxRtoInput) {
    failureCodes.push('INVALID_RTO_MEASUREMENT');
    failureReasons.push(
      `Medição de tempo de recuperação (RTO) ou limite máximo inválido (rtoMs=${String(rtoMs)}, maxAllowedRtoMs=${String(maxAllowedRtoMs)}).`,
    );
  } else if (rtoMs > maxAllowedRtoMs) {
    failureCodes.push('RTO_BUDGET_EXCEEDED');
    failureReasons.push(
      `Tempo de recuperação medido (RTO=${roundMs(rtoMs)}ms) excedeu o teto permitido (${roundMs(maxAllowedRtoMs)}ms).`,
    );
  } else {
    rtoWithinBudget = true;
  }

  const rlsIsolationPassed = rlsTenantIsolationVerified === true;
  if (!rlsIsolationPassed) {
    failureCodes.push('RLS_TENANT_ISOLATION_NOT_VERIFIED');
    failureReasons.push(
      'Isolamento multi-inquilino (RLS — Row Level Security no PostgreSQL) não foi comprovado após a restauração.',
    );
  }

  const passed =
    sourceIntegrity.valid &&
    checksumMatch &&
    rpoLostRecords === 0 &&
    unexpectedExtraRecordsCount === 0 &&
    rtoWithinBudget &&
    rlsIsolationPassed;

  const normalizedRtoMs = validRtoInput ? roundMs(rtoMs) : -1;
  const normalizedMaxRtoMs = validMaxRtoInput ? roundMs(maxAllowedRtoMs) : DEFAULT_MAX_ALLOWED_RTO_MS;
  const artifactRef = resolveArtifactRef(input.artifactRef);
  const recordedAtIso = resolveRecordedAtIso(input.verifiedAtIso, sourceBundle.capturedAtIso);

  const summary = passed
    ? `DR Drill aprovado: RTO real ${normalizedRtoMs}ms (teto ${normalizedMaxRtoMs}ms), RPO 0 registros perdidos (${restoredRecordCount}/${sourceRecordCount}), paridade SHA-256 intacta e RLS multi-inquilino validado.`
    : `DR Drill reprovado: RTO ${normalizedRtoMs}ms (teto ${normalizedMaxRtoMs}ms), RPO ${rpoLostRecords} perdido(s), paridade SHA-256=${checksumMatch ? 'OK' : 'FALHA'}, RLS=${rlsIsolationPassed ? 'OK' : 'FALHA'}.`;

  const receiptSha256 = await sha256HexFromText(
    canonicalizeJsonDeterministic({
      schemaVersion: DR_DRILL_RECEIPT_SCHEMA_VERSION,
      passed,
      rtoMs: normalizedRtoMs,
      maxAllowedRtoMs: normalizedMaxRtoMs,
      rtoWithinBudget,
      rpoLostRecords,
      unexpectedExtraRecordsCount,
      sourceRecordCount,
      restoredRecordCount,
      sourceSha256,
      restoredSha256,
      checksumMatch,
      sourceBundleIntegrityValid: sourceIntegrity.valid,
      rlsIsolationPassed,
      organizationIds: restoredOrganizationIds,
      failureCodes,
      failureReasons,
      artifactRef,
      recordedAtIso,
    }),
  );

  return {
    schemaVersion: DR_DRILL_RECEIPT_SCHEMA_VERSION,
    passed,
    rtoMs: normalizedRtoMs,
    maxAllowedRtoMs: normalizedMaxRtoMs,
    rtoWithinBudget,
    rpoLostRecords,
    unexpectedExtraRecordsCount,
    sourceRecordCount,
    restoredRecordCount,
    sourceSha256,
    restoredSha256,
    checksumMatch,
    sourceBundleIntegrityValid: sourceIntegrity.valid,
    rlsIsolationPassed,
    organizationIds: restoredOrganizationIds,
    failureCodes,
    failureReasons,
    receiptSha256,
    artifactRef,
    digestSha256: receiptSha256,
    recordedAtIso,
    summary,
  };
}

export function evaluateHomologationJourneyMatrix(
  results: readonly HomologationJourneyResult[],
): HomologationJourneyMatrixReport {
  const seenIds = new Set<string>();
  const duplicateSet = new Set<string>();
  const failedSet = new Set<string>();
  const invalidSet = new Set<string>();
  const validPassingById = new Map<string, HomologationJourneyResult>();
  const normalizedJourneys: HomologationJourneyResult[] = [];
  let totalDurationMs = 0;

  for (const item of results) {
    const journeyId = typeof item?.journeyId === 'string' ? item.journeyId.trim() : '';
    const labelPtBr = typeof item?.labelPtBr === 'string' ? item.labelPtBr.trim() : '';
    const detail = typeof item?.detail === 'string' ? item.detail.trim() : '';
    const validDuration =
      typeof item?.durationMs === 'number' &&
      Number.isFinite(item.durationMs) &&
      item.durationMs >= 0;
    const passed = item?.passed === true;

    const normalized: HomologationJourneyResult = {
      journeyId,
      labelPtBr,
      passed: passed && validDuration && journeyId.length > 0 && labelPtBr.length > 0 && detail.length > 0,
      durationMs: validDuration ? roundMs(item.durationMs) : -1,
      detail,
    };
    normalizedJourneys.push(normalized);

    if (validDuration) {
      totalDurationMs += item.durationMs;
    }

    if (journeyId.length === 0) {
      invalidSet.add('(empty_journey_id)');
      continue;
    }

    if (seenIds.has(journeyId)) {
      duplicateSet.add(journeyId);
    } else {
      seenIds.add(journeyId);
    }

    if (!validDuration || labelPtBr.length === 0 || detail.length === 0) {
      invalidSet.add(journeyId);
      failedSet.add(journeyId);
      continue;
    }

    if (!passed) {
      failedSet.add(journeyId);
      continue;
    }

    if (!duplicateSet.has(journeyId)) {
      validPassingById.set(journeyId, normalized);
    }
  }

  // If a journeyId was duplicated, it cannot be counted as a clean unambiguous pass.
  for (const dupId of duplicateSet) {
    validPassingById.delete(dupId);
  }

  const missingJourneyIds: RequiredHomologationJourneyId[] = [];
  let passedRequiredCount = 0;

  for (const requiredId of REQUIRED_HOMOLOGATION_JOURNEY_IDS) {
    if (!seenIds.has(requiredId)) {
      missingJourneyIds.push(requiredId);
    } else if (validPassingById.has(requiredId)) {
      passedRequiredCount += 1;
    }
  }

  const failedJourneyIds = Array.from(failedSet).sort(compareCodeUnits);
  const duplicateJourneyIds = Array.from(duplicateSet).sort(compareCodeUnits);
  const invalidJourneyIds = Array.from(invalidSet).sort(compareCodeUnits);

  const homologationReady =
    missingJourneyIds.length === 0 &&
    failedJourneyIds.length === 0 &&
    duplicateJourneyIds.length === 0 &&
    invalidJourneyIds.length === 0 &&
    passedRequiredCount === REQUIRED_HOMOLOGATION_JOURNEY_IDS.length;

  const roundedTotalDurationMs = roundMs(totalDurationMs);
  const summaryPtBr = homologationReady
    ? `Homologação aprovada: todas as ${REQUIRED_HOMOLOGATION_JOURNEY_IDS.length}/${REQUIRED_HOMOLOGATION_JOURNEY_IDS.length} jornadas obrigatórias passaram em ${roundedTotalDurationMs}ms.`
    : `Homologação bloqueada: ${passedRequiredCount}/${REQUIRED_HOMOLOGATION_JOURNEY_IDS.length} jornadas obrigatórias aprovadas (ausentes=${missingJourneyIds.length}, falhas=${failedJourneyIds.length}, duplicadas=${duplicateJourneyIds.length}, inválidas=${invalidJourneyIds.length}).`;

  return {
    schemaVersion: HOMOLOGATION_MATRIX_SCHEMA_VERSION,
    homologationReady,
    requiredJourneyCount: REQUIRED_HOMOLOGATION_JOURNEY_IDS.length,
    passedRequiredCount,
    totalExecutedCount: normalizedJourneys.length,
    totalDurationMs: roundedTotalDurationMs,
    missingJourneyIds,
    failedJourneyIds,
    duplicateJourneyIds,
    invalidJourneyIds,
    journeys: normalizedJourneys,
    summaryPtBr,
  };
}
