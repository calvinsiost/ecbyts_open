// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-086).

/**
 * Deterministic Final Cutover Controller, Post-Publication Proof Verifier,
 * Read-Only Legacy Freeze Validator, and Instant Rollback Plan Generator
 * for `ecbyts.com`.
 *
 * Pure browser- and Node.js 22+ compatible TypeScript with zero Node-only
 * imports — all cryptographic digests use standard Web Crypto
 * (`globalThis.crypto.subtle`).
 *
 * Non-negotiable operational invariants enforced by code:
 *  1. Every pre-cutover prerequisite requires verifiable structured evidence
 *     (artifact reference + non-zero SHA-256 digest + ISO-8601 timestamp).
 *     Bare booleans without proof are unconditionally rejected.
 *  2. Owner deployment authorization requires the literal phrase
 *     `liberado deploy <expectedSha>` where `<expectedSha>` is a 40-char SHA
 *     or >= 7-char hex prefix coherent with `expectedCommitSha40`. Generic
 *     phrases such as `"seguir recomendações"` or PR release phrases never
 *     authorize a production deployment.
 *  3. Live publication is proven exclusively by `ecbyts-build-hash == SHA` +
 *     verified pixel capture from the EXACT same build + zero console errors
 *     + strict LCP/MCP/discovery checks — never by a provider `"deploy success"`
 *     status banner.
 *  4. The previous environment stays frozen in `read_only` mode for >= 72 hours
 *     with an instant, ordered, deterministic rollback plan bounded by
 *     `targetRtoSeconds <= 180`.
 */

import {
  GENESIS_SHA256_HEX,
  canonicalizeJsonDeterministic,
  isSha256Hex64,
  sha256HexFromText,
} from './cryptoCanonicalCore.ts';

export const CUTOVER_PREFLIGHT_SCHEMA_VERSION = 'ecbyts.production-cutover-preflight.v1' as const;
export const CUTOVER_PROOF_SCHEMA_VERSION = 'ecbyts.production-cutover-proof.v1' as const;
export const INSTANT_ROLLBACK_PLAN_SCHEMA_VERSION = 'ecbyts.instant-rollback-plan.v1' as const;

export const PRODUCTION_CANONICAL_HOST = 'ecbyts.com' as const;
export const PRODUCTION_CANONICAL_URL = 'https://ecbyts.com' as const;
export const FULL_COMMIT_SHA_LENGTH = 40 as const;
export const MIN_APPROVAL_SHA_PREFIX_LENGTH = 7 as const;
export const REQUIRED_PREFLIGHT_CHECK_COUNT = 10 as const;
export const MIN_CONTINGENCY_FREEZE_HOURS = 72 as const;
export const MAX_INSTANT_ROLLBACK_RTO_SECONDS = 180 as const;
export const MIN_FEASIBLE_ROLLBACK_RTO_SECONDS = 20 as const;
export const MIN_ROLLBACK_STEP_SECONDS = 5 as const;
export const MAX_CUTOVER_LCP_MS = 1500 as const;
export const MIN_VERIFIED_LOCALES_COUNT = 16 as const;

export const CUTOVER_PREREQUISITE_IDS = [
  'OWNER_DEPLOY_APPROVAL',
  'CLEAN_ROOM_ZERO_OVERLAP',
  'UNIT_AND_RATCHET_TESTS',
  'NUMERICAL_EQUIVALENCE',
  'LEGACY_COMPAT_OPEN_RATE',
  'SIXTEEN_LOCALE_VISUAL_GATE',
  'SECURITY_AUDIT_APPROVED',
  'MIGRATION_DRY_RUN_AND_ROLLBACK',
  'CANARY_100_APPROVED',
  'LEGACY_READ_ONLY_FREEZE',
] as const;

export type CutoverPrerequisiteId = (typeof CUTOVER_PREREQUISITE_IDS)[number];

export type CutoverPreflightBlockingCode =
  | 'INVALID_EXPECTED_COMMIT_SHA40'
  | 'INVALID_PRODUCTION_TARGET_HOST'
  | 'OWNER_APPROVAL_PHRASE_MISSING'
  | 'OWNER_APPROVAL_PHRASE_NEGATED'
  | 'OWNER_APPROVAL_SHA_TOO_SHORT'
  | 'OWNER_APPROVAL_SHA_AMBIGUOUS'
  | 'OWNER_APPROVAL_SHA_MISMATCH'
  | 'CLEAN_ROOM_OVERLAP_NON_ZERO'
  | 'UNIT_AND_RATCHET_TESTS_FAILED'
  | 'FAILING_TESTS_COUNT_NON_ZERO'
  | 'PASSED_TESTS_COUNT_ZERO'
  | 'NUMERICAL_EQUIVALENCE_NOT_PASSED'
  | 'LEGACY_COMPAT_OPEN_RATE_BELOW_100'
  | 'SIXTEEN_LOCALE_VISUAL_GATE_NOT_PASSED'
  | 'VERIFIED_LOCALES_COUNT_BELOW_16'
  | 'SECURITY_AUDIT_NOT_APPROVED'
  | 'MIGRATION_DRY_RUN_ZERO_LOSS_NOT_VERIFIED'
  | 'MIGRATION_ROLLBACK_NOT_VERIFIED'
  | 'CANARY_100_NOT_APPROVED'
  | 'LEGACY_READ_ONLY_FREEZE_NOT_CONFIGURED'
  | 'CONTINGENCY_FREEZE_HOURS_BELOW_72'
  | 'EVIDENCE_RECEIPT_MISSING'
  | 'EVIDENCE_RECEIPT_INVALID_ARTIFACT_REF'
  | 'EVIDENCE_RECEIPT_INVALID_DIGEST_SHA256'
  | 'EVIDENCE_RECEIPT_INVALID_TIMESTAMP';

export interface PreflightEvidenceReceipt {
  /** Artifact path, CI run identifier, or immutable URI proving the check executed. */
  readonly artifactRef: string;
  /** 64-char hex SHA-256 digest of the evidence report or receipt (all-zero rejected). */
  readonly digestSha256: string;
  /** ISO-8601 UTC/offset timestamp when the evidence artifact was recorded. */
  readonly recordedAtIso: string;
  /** Optional concise human-readable metric summary. */
  readonly summary?: string;
}

export interface CutoverPreflightEvidenceBundle {
  readonly ownerApprovalReceipt: PreflightEvidenceReceipt;
  readonly cleanRoomReceipt: PreflightEvidenceReceipt;
  readonly unitAndRatchetTestsReceipt: PreflightEvidenceReceipt;
  readonly numericalEquivalenceReceipt: PreflightEvidenceReceipt;
  readonly legacyCompatReceipt: PreflightEvidenceReceipt;
  readonly sixteenLocaleVisualGateReceipt: PreflightEvidenceReceipt;
  readonly securityAuditReceipt: PreflightEvidenceReceipt;
  readonly migrationDryRunAndRollbackReceipt: PreflightEvidenceReceipt;
  readonly canary100Receipt: PreflightEvidenceReceipt;
  readonly legacyReadOnlyFreezeReceipt: PreflightEvidenceReceipt;
}

export interface CutoverPreflightInput {
  /** Target production host (defaults to `'ecbyts.com'`). */
  readonly targetHost?: string;
  /** Exact 40-character hexadecimal Git commit SHA scheduled for cutover. */
  readonly expectedCommitSha40: string;
  /** Literal owner phrase containing `liberado deploy <expectedSha>`. */
  readonly ownerApprovalPhrase: string;
  /** Clean-room overlap percentage verified against the previous repository (must be `0`). */
  readonly cleanRoomOverlapPct: number;
  /** Unit & ratchet gate status (must be `true`). */
  readonly allUnitAndRatchetTestsPassed: boolean;
  /** Number of failing unit or ratchet tests (must be `0`). */
  readonly failingTestsCount: number;
  /** Optional count of executed passing tests (when provided, must be integer >= 1). */
  readonly passedTestsCount?: number;
  /** Numerical equivalence suite status (must be `true`). */
  readonly numericalEquivalencePassed: boolean;
  /** Legacy `.ecbt` compatibility open rate in percent (must be `100`). */
  readonly legacyCompatOpenRatePct: number;
  /** 16-locale visual regression gate status (must be `true`). */
  readonly sixteenLocaleVisualGatePassed: boolean;
  /** Optional count of visually verified locales (when provided, must be integer >= 16). */
  readonly verifiedLocalesCount?: number;
  /** Security audit approval status (must be `true`). */
  readonly securityAuditApproved: boolean;
  /** Database/state migration dry-run zero-loss verification status (must be `true`). */
  readonly migrationDryRunZeroLossVerified: boolean;
  /** Database/state migration rollback verification status (must be `true`). */
  readonly migrationRollbackVerified: boolean;
  /** 100% canary stage approval status (must be `true`). */
  readonly canary100Approved: boolean;
  /** Previous environment read-only freeze configuration status (must be `true`). */
  readonly legacyReadOnlyFreezeConfigured: boolean;
  /** Configured read-only contingency freeze duration in hours (must be >= 72). */
  readonly contingencyFreezeHours: number;
  /** Mandatory structured evidence receipts for all 10 prerequisites. */
  readonly evidence: CutoverPreflightEvidenceBundle;
  /** Optional evaluation timestamp metadata (excluded from digest unless fixed in evidence). */
  readonly evaluatedAtIso?: string;
}

export interface OwnerDeployApprovalCheck {
  readonly valid: boolean;
  readonly matchedSha: string | null;
  readonly failureCode:
    | 'INVALID_EXPECTED_COMMIT_SHA40'
    | 'OWNER_APPROVAL_PHRASE_MISSING'
    | 'OWNER_APPROVAL_PHRASE_NEGATED'
    | 'OWNER_APPROVAL_SHA_TOO_SHORT'
    | 'OWNER_APPROVAL_SHA_AMBIGUOUS'
    | 'OWNER_APPROVAL_SHA_MISMATCH'
    | null;
  readonly message: string;
}

export interface CutoverPreflightBlockingReason {
  readonly code: CutoverPreflightBlockingCode;
  readonly prerequisiteId: CutoverPrerequisiteId | 'PREFLIGHT_ENVELOPE';
  readonly field: string;
  readonly message: string;
}

export interface CutoverPrerequisiteEvaluation {
  readonly id: CutoverPrerequisiteId;
  readonly index: number;
  readonly title: string;
  readonly passed: boolean;
  readonly observedMetric: string;
  readonly evidenceVerified: boolean;
  readonly artifactRef: string | null;
  readonly evidenceDigestSha256: string | null;
  readonly evidenceRecordedAtIso: string | null;
  readonly failureCodes: readonly CutoverPreflightBlockingCode[];
}

export interface CutoverPreflightVerdict {
  readonly schemaVersion: typeof CUTOVER_PREFLIGHT_SCHEMA_VERSION;
  readonly targetHost: string;
  readonly expectedCommitSha40: string;
  readonly readyForCutover: boolean;
  readonly passedPrerequisitesCount: number;
  readonly totalPrerequisitesCount: typeof REQUIRED_PREFLIGHT_CHECK_COUNT;
  readonly approvedShaMatched: string | null;
  readonly prerequisites: readonly CutoverPrerequisiteEvaluation[];
  readonly blockingReasons: readonly CutoverPreflightBlockingReason[];
  readonly evaluatedAtIso: string;
  readonly preflightDigestSha256: string;
}

export type LegacySnapshotAccessMode = 'read_only' | 'read_write' | 'offline' | 'unknown';

export type CutoverProofViolationCode =
  | 'INVALID_EXPECTED_COMMIT_SHA40'
  | 'INVALID_LIVE_PRODUCTION_URL'
  | 'LIVE_BUILD_HASH_MISSING'
  | 'LIVE_BUILD_HASH_MISMATCH'
  | 'PIXEL_PROOF_BUILD_HASH_MISSING'
  | 'STALE_BUILD_SCREENSHOT_REJECTED'
  | 'PIXEL_PROOF_ARTIFACT_REF_MISSING'
  | 'PIXEL_PROOF_IMAGE_SHA256_INVALID'
  | 'CONSOLE_ERRORS_COUNT_INVALID'
  | 'LIVE_CONSOLE_ERRORS_DETECTED'
  | 'LCP_OBSERVED_INVALID'
  | 'LCP_BUDGET_EXCEEDED'
  | 'LLMS_TXT_UNREACHABLE'
  | 'AGENT_CARD_UNREACHABLE'
  | 'MCP_INITIALIZE_FAILED'
  | 'LEGACY_SNAPSHOT_URL_INVALID'
  | 'LEGACY_SNAPSHOT_UNREACHABLE'
  | 'LEGACY_SNAPSHOT_NOT_READ_ONLY'
  | 'LEGACY_SNAPSHOT_WRITES_NOT_BLOCKED';

export interface LiveProductionCutoverProofInput {
  /** Expected 40-char Git commit SHA published to `ecbyts.com`. */
  readonly expectedCommitSha40: string;
  /** Live HTTPS production URL audited (defaults to `'https://ecbyts.com'`). */
  readonly liveUrl?: string;
  /** Observed `<meta name="ecbyts-build-hash" content="...">` value from live production HTML. */
  readonly observedMetaBuildHash: string;
  /** Optional provider banner text (e.g. `"deploy success"`); explicitly NEVER treated as proof. */
  readonly deployStatusBanner?: string;
  /** Build hash observed inside the live viewport screenshot/pixel proof capture. */
  readonly pixelProofCapturedAtBuildHash: string;
  /** Non-empty artifact path or URI for the captured visual pixel proof. */
  readonly pixelProofArtifactRef: string;
  /** 64-char hex SHA-256 digest of the captured screenshot bytes. */
  readonly pixelProofImageSha256: string;
  /** Observed runtime browser console error count on the live page (must be `0`). */
  readonly consoleErrorsCount: number;
  /** Observed Largest Contentful Paint in milliseconds on the live page (must be `<= 1500`). */
  readonly lcpObservedMs: number;
  /** Whether `/llms.txt` responded reachable and valid. */
  readonly llmsTxtReachable: boolean;
  /** Whether `/.well-known/agent.json` agent card responded reachable and valid. */
  readonly agentCardReachable: boolean;
  /** Whether the live MCP `initialize` handshake succeeded. */
  readonly mcpInitializeOk: boolean;
  /** HTTPS URL of the frozen read-only snapshot of the previous environment. */
  readonly legacyReadOnlySnapshotUrl: string;
  /** Whether the frozen legacy snapshot URL responded reachable for reads. */
  readonly legacyReadOnlySnapshotReachable: boolean;
  /** Observed access mode of the frozen legacy snapshot (must be `'read_only'`). */
  readonly legacySnapshotMode: LegacySnapshotAccessMode;
  /** Whether mutating write probes against the frozen legacy snapshot were blocked. */
  readonly legacyWriteBlocked: boolean;
  /** Optional ISO-8601 timestamp metadata for report presentation. */
  readonly verifiedAtIso?: string;
}

export interface CutoverProofViolation {
  readonly code: CutoverProofViolationCode;
  readonly field: string;
  readonly message: string;
  readonly expected: string;
  readonly observed: string;
}

export interface ProductionCutoverProofChecks {
  readonly buildHashMatched: boolean;
  readonly pixelProofFreshAndValid: boolean;
  readonly zeroConsoleErrors: boolean;
  readonly lcpWithinBudget: boolean;
  readonly agentDiscoveryReady: boolean;
  readonly legacyReadOnlyVerified: boolean;
}

export interface ProductionCutoverProofReport {
  readonly schemaVersion: typeof CUTOVER_PROOF_SCHEMA_VERSION;
  readonly liveUrl: string;
  readonly expectedCommitSha40: string;
  readonly observedMetaBuildHash: string;
  readonly pixelProofCapturedAtBuildHash: string;
  readonly cutoverVerified: boolean;
  readonly deployBannerIgnoredAsProof: true;
  readonly checks: ProductionCutoverProofChecks;
  readonly violations: readonly CutoverProofViolation[];
  readonly verifiedAtIso: string;
  readonly proofAttestationSha256: string;
}

export const ROLLBACK_STEP_IDS = [
  'DIVERT_ROUTING_DNS',
  'REENABLE_LEGACY_WRITES_WITH_DELTA_RECONCILIATION',
  'PRESERVE_INCIDENT_LOGS_AND_FORENSICS',
  'NOTIFY_OWNER_AND_PUBLISH_INCIDENT_RECEIPT',
] as const;

export type RollbackStepId = (typeof ROLLBACK_STEP_IDS)[number];

export type RollbackPhase =
  | 'traffic_diversion'
  | 'data_reconciliation'
  | 'forensic_preservation'
  | 'owner_notification';

export type RollbackPlanValidationErrorCode =
  | 'INVALID_PRODUCTION_TARGET_HOST'
  | 'INVALID_ACTIVE_CUTOVER_SHA40'
  | 'LEGACY_FROZEN_RELEASE_REF_MISSING'
  | 'LEGACY_SNAPSHOT_URL_INVALID'
  | 'ROUTING_CONTROL_PLANE_MISSING'
  | 'FREEZE_WINDOW_BELOW_72_HOURS'
  | 'TARGET_RTO_INVALID'
  | 'TARGET_RTO_EXCEEDS_MAX_180S'
  | 'TARGET_RTO_BELOW_MIN_FEASIBLE'
  | 'STEP_BUDGET_OVERRIDE_INVALID'
  | 'ESTIMATED_RTO_EXCEEDS_TARGET'
  | 'INCIDENT_ID_MISSING'
  | 'TRIGGER_REASON_MISSING'
  | 'OWNER_NOTIFICATION_CHANNEL_MISSING';

export interface RollbackPlanValidationError {
  readonly code: RollbackPlanValidationErrorCode;
  readonly field: string;
  readonly message: string;
}

export interface InstantRollbackPlanInput {
  /** Production domain being reverted (defaults to `'ecbyts.com'`). */
  readonly productionHost?: string;
  /** 40-char commit SHA of the active cutover build being rolled back. */
  readonly activeCutoverCommitSha40: string;
  /** Stable commit SHA, release tag, or immutable identifier of the frozen legacy build. */
  readonly legacyFrozenReleaseRef: string;
  /** Accessible HTTPS URL of the frozen read-only legacy environment. */
  readonly legacyReadOnlySnapshotUrl: string;
  /** DNS/edge routing control plane identifier (e.g. `'cloudflare-dns-edge'`). */
  readonly routingControlPlane: string;
  /** Configured read-only contingency freeze window in hours (must be >= 72). */
  readonly freezeWindowHours: number;
  /** Target Recovery Time Objective in seconds (defaults to 180; must be 20..180). */
  readonly targetRtoSeconds?: number;
  /** Unique incident identifier for traceability and forensic preservation. */
  readonly incidentId: string;
  /** Concrete operational reason triggering the rollback. */
  readonly triggerReason: string;
  /** Target owner notification channel identifier (no secrets or PII). */
  readonly ownerNotificationChannel: string;
  /** Optional explicit per-step duration budgets in seconds. */
  readonly stepBudgetOverridesSeconds?: Readonly<Partial<Record<RollbackStepId, number>>>;
}

export interface RollbackStep {
  readonly order: number;
  readonly id: RollbackStepId;
  readonly title: string;
  readonly phase: RollbackPhase;
  readonly estimatedDurationSeconds: number;
  readonly cumulativeRtoSeconds: number;
  readonly dependsOnStepIds: readonly RollbackStepId[];
  readonly idempotent: boolean;
  readonly actionSummary: string;
  readonly verificationCriterion: string;
  readonly abortSafetyNote: string;
}

export interface InstantRollbackPlan {
  readonly schemaVersion: typeof INSTANT_ROLLBACK_PLAN_SCHEMA_VERSION;
  readonly productionHost: string;
  readonly activeCutoverCommitSha40: string;
  readonly legacyFrozenReleaseRef: string;
  readonly legacyReadOnlySnapshotUrl: string;
  readonly routingControlPlane: string;
  readonly incidentId: string;
  readonly triggerReason: string;
  readonly ownerNotificationChannel: string;
  readonly freezeWindowHours: number;
  readonly minRequiredFreezeHours: typeof MIN_CONTINGENCY_FREEZE_HOURS;
  readonly targetRtoSeconds: number;
  readonly maxAllowedRtoSeconds: typeof MAX_INSTANT_ROLLBACK_RTO_SECONDS;
  readonly estimatedTotalRtoSeconds: number;
  readonly rtoCompliant: boolean;
  readonly freezeWindowCompliant: boolean;
  readonly planValid: boolean;
  readonly requiresNewOwnerDeployApprovalForRetry: true;
  readonly steps: readonly RollbackStep[];
  readonly validationErrors: readonly RollbackPlanValidationError[];
  readonly rollbackPlanSha256: string;
}

const COMMIT_SHA40_RE = /^[0-9a-f]{40}$/i;
const ISO_8601_TIMESTAMP_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;
const PLACEHOLDER_ARTIFACT_REFS = new Set([
  'none',
  'null',
  'undefined',
  'n/a',
  'na',
  'todo',
  'tbd',
  'fake',
  'dummy',
  'placeholder',
  'pending',
  '-',
]);
const NEGATION_BEFORE_APPROVAL_RE =
  /(?:^|[\s"'`(\[:,-])(?:n[aã]o|not|sem|cancelado|revogado)$/u;

const DEFAULT_ROLLBACK_STEP_BUDGETS: Readonly<Record<RollbackStepId, number>> = Object.freeze({
  DIVERT_ROUTING_DNS: 45,
  REENABLE_LEGACY_WRITES_WITH_DELTA_RECONCILIATION: 60,
  PRESERVE_INCIDENT_LOGS_AND_FORENSICS: 30,
  NOTIFY_OWNER_AND_PUBLISH_INCIDENT_RECEIPT: 15,
});

const DEFAULT_ROLLBACK_TOTAL_SECONDS = 150;

export function isValidCommitSha40(value: unknown): value is string {
  return typeof value === 'string' && COMMIT_SHA40_RE.test(value.trim());
}

export function isValidSha256Hex(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const normalized = value.trim().toLowerCase();
  return isSha256Hex64(normalized) && normalized !== GENESIS_SHA256_HEX;
}

function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const trimmed = value.trim();
  if (!ISO_8601_TIMESTAMP_RE.test(trimmed)) {
    return false;
  }
  const parsedMs = Date.parse(trimmed);
  return Number.isFinite(parsedMs);
}

function isValidArtifactRef(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const trimmed = value.trim();
  if (trimmed.length < 3) {
    return false;
  }
  return !PLACEHOLDER_ARTIFACT_REFS.has(trimmed.toLowerCase());
}

function parseHttpsUrl(raw: unknown): { readonly url: URL | null; readonly errorMessage: string | null } {
  if (typeof raw !== 'string') {
    return { url: null, errorMessage: 'URL must be a non-empty string.' };
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { url: null, errorMessage: 'URL is empty.' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return { url: null, errorMessage: `Expected https: protocol, received ${parsed.protocol}.` };
    }
    if (parsed.hostname.trim().length === 0) {
      return { url: null, errorMessage: 'URL hostname is empty.' };
    }
    return { url: parsed, errorMessage: null };
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : String(err);
    return { url: null, errorMessage: `Malformed URL: ${detail}` };
  }
}

function normalizeHost(raw: string | undefined): string {
  if (raw === undefined) {
    return PRODUCTION_CANONICAL_HOST;
  }
  return raw.trim().toLowerCase();
}

export function canonicalizeCutoverPayload(value: unknown): string {
  return canonicalizeJsonDeterministic(value);
}

export async function computeWebCryptoSha256Hex(inputUtf8: string): Promise<string> {
  return sha256HexFromText(inputUtf8);
}

export function parseOwnerDeployApproval(
  phrase: string,
  expectedCommitSha40: string,
): OwnerDeployApprovalCheck {
  if (!isValidCommitSha40(expectedCommitSha40)) {
    return {
      valid: false,
      matchedSha: null,
      failureCode: 'INVALID_EXPECTED_COMMIT_SHA40',
      message: 'expectedCommitSha40 must be a valid 40-character hexadecimal Git commit SHA.',
    };
  }

  const normalizedExpected = expectedCommitSha40.trim().toLowerCase();
  if (typeof phrase !== 'string' || phrase.trim().length === 0) {
    return {
      valid: false,
      matchedSha: null,
      failureCode: 'OWNER_APPROVAL_PHRASE_MISSING',
      message:
        'Owner approval phrase is empty. Literal phrase `liberado deploy <SHA>` is mandatory.',
    };
  }

  const approvalPattern =
    /(?:^|[\s"'`(\[:,-])liberado deploy ([A-Za-z0-9]+)(?=$|[\s"'`),.;:!?\]])/g;
  const distinctCandidateTokens = new Set<string>();
  let foundNegated = false;

  let match = approvalPattern.exec(phrase);
  while (match !== null) {
    const token = match[1];
    const matchIndex = match.index;
    const prefixBeforeMatch = phrase.slice(0, matchIndex).trimEnd().toLowerCase();
    if (NEGATION_BEFORE_APPROVAL_RE.test(prefixBeforeMatch)) {
      foundNegated = true;
    } else if (token !== undefined) {
      distinctCandidateTokens.add(token.toLowerCase());
    }
    match = approvalPattern.exec(phrase);
  }

  if (foundNegated) {
    return {
      valid: false,
      matchedSha: null,
      failureCode: 'OWNER_APPROVAL_PHRASE_NEGATED',
      message: 'Owner approval phrase contains a negated deployment directive and is rejected.',
    };
  }

  if (distinctCandidateTokens.size === 0) {
    return {
      valid: false,
      matchedSha: null,
      failureCode: 'OWNER_APPROVAL_PHRASE_MISSING',
      message:
        'Literal phrase `liberado deploy <SHA>` was not found. Generic approvals such as "seguir recomendações" or PR release phrases do not authorize deployment.',
    };
  }

  if (distinctCandidateTokens.size > 1) {
    return {
      valid: false,
      matchedSha: null,
      failureCode: 'OWNER_APPROVAL_SHA_AMBIGUOUS',
      message:
        'Owner approval phrase references multiple distinct SHAs; exactly one unambiguous SHA matching expectedCommitSha40 is required.',
    };
  }

  const candidateSha = Array.from(distinctCandidateTokens)[0] ?? '';
  if (/^[0-9a-f]+$/.test(candidateSha) && candidateSha.length < MIN_APPROVAL_SHA_PREFIX_LENGTH) {
    return {
      valid: false,
      matchedSha: null,
      failureCode: 'OWNER_APPROVAL_SHA_TOO_SHORT',
      message: `Approved SHA prefix "${candidateSha}" has length ${candidateSha.length}; minimum required prefix length is ${MIN_APPROVAL_SHA_PREFIX_LENGTH} hex chars.`,
    };
  }

  if (
    !/^[0-9a-f]{7,40}$/.test(candidateSha) ||
    !normalizedExpected.startsWith(candidateSha)
  ) {
    return {
      valid: false,
      matchedSha: null,
      failureCode: 'OWNER_APPROVAL_SHA_MISMATCH',
      message: `Approved SHA "${candidateSha}" does not match expectedCommitSha40 "${normalizedExpected}".`,
    };
  }

  return {
    valid: true,
    matchedSha: candidateSha,
    failureCode: null,
    message: `Literal owner deploy approval verified for SHA "${candidateSha}".`,
  };
}

function validateEvidenceReceipt(
  receipt: PreflightEvidenceReceipt | undefined,
  prerequisiteId: CutoverPrerequisiteId,
  evidenceFieldName: string,
  blockingReasons: CutoverPreflightBlockingReason[],
  failureCodes: CutoverPreflightBlockingCode[],
): {
  readonly verified: boolean;
  readonly artifactRef: string | null;
  readonly digestSha256: string | null;
  readonly recordedAtIso: string | null;
} {
  if (!receipt || typeof receipt !== 'object') {
    const code: CutoverPreflightBlockingCode = 'EVIDENCE_RECEIPT_MISSING';
    failureCodes.push(code);
    blockingReasons.push({
      code,
      prerequisiteId,
      field: `evidence.${evidenceFieldName}`,
      message: `Missing structured evidence receipt for ${prerequisiteId}; bare booleans without proof are rejected.`,
    });
    return { verified: false, artifactRef: null, digestSha256: null, recordedAtIso: null };
  }

  let verified = true;
  let artifactRef: string | null = null;
  let digestSha256: string | null = null;
  let recordedAtIso: string | null = null;

  if (!isValidArtifactRef(receipt.artifactRef)) {
    verified = false;
    const code: CutoverPreflightBlockingCode = 'EVIDENCE_RECEIPT_INVALID_ARTIFACT_REF';
    failureCodes.push(code);
    blockingReasons.push({
      code,
      prerequisiteId,
      field: `evidence.${evidenceFieldName}.artifactRef`,
      message: `Evidence receipt artifactRef for ${prerequisiteId} must be a concrete non-placeholder path, run ID, or URI.`,
    });
  } else {
    artifactRef = receipt.artifactRef.trim();
  }

  if (!isValidSha256Hex(receipt.digestSha256)) {
    verified = false;
    const code: CutoverPreflightBlockingCode = 'EVIDENCE_RECEIPT_INVALID_DIGEST_SHA256';
    failureCodes.push(code);
    blockingReasons.push({
      code,
      prerequisiteId,
      field: `evidence.${evidenceFieldName}.digestSha256`,
      message: `Evidence receipt digestSha256 for ${prerequisiteId} must be a non-zero 64-char hexadecimal SHA-256 hash.`,
    });
  } else {
    digestSha256 = receipt.digestSha256.trim().toLowerCase();
  }

  if (!isValidIsoTimestamp(receipt.recordedAtIso)) {
    verified = false;
    const code: CutoverPreflightBlockingCode = 'EVIDENCE_RECEIPT_INVALID_TIMESTAMP';
    failureCodes.push(code);
    blockingReasons.push({
      code,
      prerequisiteId,
      field: `evidence.${evidenceFieldName}.recordedAtIso`,
      message: `Evidence receipt recordedAtIso for ${prerequisiteId} must be a valid ISO-8601 timestamp with timezone.`,
    });
  } else {
    recordedAtIso = receipt.recordedAtIso.trim();
  }

  return { verified, artifactRef, digestSha256, recordedAtIso };
}

export async function evaluateCutoverPreflight(
  input: CutoverPreflightInput,
): Promise<CutoverPreflightVerdict> {
  const targetHost = normalizeHost(input.targetHost);
  const normalizedExpectedSha =
    typeof input.expectedCommitSha40 === 'string'
      ? input.expectedCommitSha40.trim().toLowerCase()
      : '';
  const evaluatedAtIso =
    input.evaluatedAtIso !== undefined && isValidIsoTimestamp(input.evaluatedAtIso)
      ? input.evaluatedAtIso.trim()
      : new Date().toISOString();

  const blockingReasons: CutoverPreflightBlockingReason[] = [];
  const prerequisites: CutoverPrerequisiteEvaluation[] = [];

  if (targetHost !== PRODUCTION_CANONICAL_HOST) {
    blockingReasons.push({
      code: 'INVALID_PRODUCTION_TARGET_HOST',
      prerequisiteId: 'PREFLIGHT_ENVELOPE',
      field: 'targetHost',
      message: `Production cutover preflight targets "${PRODUCTION_CANONICAL_HOST}" exclusively; received "${targetHost}".`,
    });
  }

  const expectedShaValid = isValidCommitSha40(normalizedExpectedSha);
  if (!expectedShaValid) {
    blockingReasons.push({
      code: 'INVALID_EXPECTED_COMMIT_SHA40',
      prerequisiteId: 'PREFLIGHT_ENVELOPE',
      field: 'expectedCommitSha40',
      message: `expectedCommitSha40 must be a 40-character hexadecimal Git commit SHA; received "${normalizedExpectedSha}".`,
    });
  }

  const evidenceBundle = input.evidence;

  // 1. Owner literal deploy approval (`liberado deploy <expectedSha>`)
  let approvedShaMatched: string | null = null;
  {
    const id: CutoverPrerequisiteId = 'OWNER_DEPLOY_APPROVAL';
    const failures: CutoverPreflightBlockingCode[] = [];
    const approvalCheck = parseOwnerDeployApproval(input.ownerApprovalPhrase, normalizedExpectedSha);
    if (!approvalCheck.valid) {
      const code = approvalCheck.failureCode ?? 'OWNER_APPROVAL_PHRASE_MISSING';
      if (code !== 'INVALID_EXPECTED_COMMIT_SHA40' || expectedShaValid) {
        failures.push(code);
        blockingReasons.push({
          code,
          prerequisiteId: id,
          field: 'ownerApprovalPhrase',
          message: approvalCheck.message,
        });
      } else {
        failures.push('INVALID_EXPECTED_COMMIT_SHA40');
      }
    } else {
      approvedShaMatched = approvalCheck.matchedSha;
    }

    const ev = validateEvidenceReceipt(
      evidenceBundle?.ownerApprovalReceipt,
      id,
      'ownerApprovalReceipt',
      blockingReasons,
      failures,
    );

    prerequisites.push({
      id,
      index: 1,
      title: 'Literal owner approval phrase `liberado deploy <expectedSha>`',
      passed: failures.length === 0 && ev.verified && expectedShaValid,
      observedMetric: approvedShaMatched !== null ? `matchedSha=${approvedShaMatched}` : 'matchedSha=none',
      evidenceVerified: ev.verified,
      artifactRef: ev.artifactRef,
      evidenceDigestSha256: ev.digestSha256,
      evidenceRecordedAtIso: ev.recordedAtIso,
      failureCodes: failures,
    });
  }

  // 2. Clean-room 0% overlap
  {
    const id: CutoverPrerequisiteId = 'CLEAN_ROOM_ZERO_OVERLAP';
    const failures: CutoverPreflightBlockingCode[] = [];
    if (
      typeof input.cleanRoomOverlapPct !== 'number' ||
      !Number.isFinite(input.cleanRoomOverlapPct) ||
      input.cleanRoomOverlapPct !== 0
    ) {
      const code: CutoverPreflightBlockingCode = 'CLEAN_ROOM_OVERLAP_NON_ZERO';
      failures.push(code);
      blockingReasons.push({
        code,
        prerequisiteId: id,
        field: 'cleanRoomOverlapPct',
        message: `Clean-room overlap must be strictly 0%; observed ${String(input.cleanRoomOverlapPct)}%.`,
      });
    }

    const ev = validateEvidenceReceipt(
      evidenceBundle?.cleanRoomReceipt,
      id,
      'cleanRoomReceipt',
      blockingReasons,
      failures,
    );

    prerequisites.push({
      id,
      index: 2,
      title: 'Clean-room zero-copy verifier (0% overlap)',
      passed: failures.length === 0 && ev.verified,
      observedMetric: `overlapPct=${String(input.cleanRoomOverlapPct)}`,
      evidenceVerified: ev.verified,
      artifactRef: ev.artifactRef,
      evidenceDigestSha256: ev.digestSha256,
      evidenceRecordedAtIso: ev.recordedAtIso,
      failureCodes: failures,
    });
  }

  // 3. All unit & ratchet tests passing with 0 failures
  {
    const id: CutoverPrerequisiteId = 'UNIT_AND_RATCHET_TESTS';
    const failures: CutoverPreflightBlockingCode[] = [];
    if (input.allUnitAndRatchetTestsPassed !== true) {
      const code: CutoverPreflightBlockingCode = 'UNIT_AND_RATCHET_TESTS_FAILED';
      failures.push(code);
      blockingReasons.push({
        code,
        prerequisiteId: id,
        field: 'allUnitAndRatchetTestsPassed',
        message: 'All unit and ratchet tests must pass before cutover.',
      });
    }
    if (
      typeof input.failingTestsCount !== 'number' ||
      !Number.isInteger(input.failingTestsCount) ||
      input.failingTestsCount !== 0
    ) {
      const code: CutoverPreflightBlockingCode = 'FAILING_TESTS_COUNT_NON_ZERO';
      failures.push(code);
      blockingReasons.push({
        code,
        prerequisiteId: id,
        field: 'failingTestsCount',
        message: `failingTestsCount must be strictly 0; observed ${String(input.failingTestsCount)}.`,
      });
    }
    if (
      input.passedTestsCount !== undefined &&
      (!Number.isInteger(input.passedTestsCount) || input.passedTestsCount < 1)
    ) {
      const code: CutoverPreflightBlockingCode = 'PASSED_TESTS_COUNT_ZERO';
      failures.push(code);
      blockingReasons.push({
        code,
        prerequisiteId: id,
        field: 'passedTestsCount',
        message: `passedTestsCount must be an integer >= 1 when supplied; observed ${String(input.passedTestsCount)}.`,
      });
    }

    const ev = validateEvidenceReceipt(
      evidenceBundle?.unitAndRatchetTestsReceipt,
      id,
      'unitAndRatchetTestsReceipt',
      blockingReasons,
      failures,
    );

    const passedCountSuffix =
      input.passedTestsCount !== undefined ? `;passedTests=${String(input.passedTestsCount)}` : '';
    prerequisites.push({
      id,
      index: 3,
      title: 'All unit and ratchet tests passed with zero failures',
      passed: failures.length === 0 && ev.verified,
      observedMetric: `allPassed=${String(input.allUnitAndRatchetTestsPassed)};failingTests=${String(input.failingTestsCount)}${passedCountSuffix}`,
      evidenceVerified: ev.verified,
      artifactRef: ev.artifactRef,
      evidenceDigestSha256: ev.digestSha256,
      evidenceRecordedAtIso: ev.recordedAtIso,
      failureCodes: failures,
    });
  }

  // 4. Numerical equivalence verified
  {
    const id: CutoverPrerequisiteId = 'NUMERICAL_EQUIVALENCE';
    const failures: CutoverPreflightBlockingCode[] = [];
    if (input.numericalEquivalencePassed !== true) {
      const code: CutoverPreflightBlockingCode = 'NUMERICAL_EQUIVALENCE_NOT_PASSED';
      failures.push(code);
      blockingReasons.push({
        code,
        prerequisiteId: id,
        field: 'numericalEquivalencePassed',
        message: 'Numerical equivalence verification suite must pass prior to cutover.',
      });
    }

    const ev = validateEvidenceReceipt(
      evidenceBundle?.numericalEquivalenceReceipt,
      id,
      'numericalEquivalenceReceipt',
      blockingReasons,
      failures,
    );

    prerequisites.push({
      id,
      index: 4,
      title: 'Numerical equivalence verification passed',
      passed: failures.length === 0 && ev.verified,
      observedMetric: `passed=${String(input.numericalEquivalencePassed)}`,
      evidenceVerified: ev.verified,
      artifactRef: ev.artifactRef,
      evidenceDigestSha256: ev.digestSha256,
      evidenceRecordedAtIso: ev.recordedAtIso,
      failureCodes: failures,
    });
  }

  // 5. Legacy compatibility 100% open rate
  {
    const id: CutoverPrerequisiteId = 'LEGACY_COMPAT_OPEN_RATE';
    const failures: CutoverPreflightBlockingCode[] = [];
    if (
      typeof input.legacyCompatOpenRatePct !== 'number' ||
      !Number.isFinite(input.legacyCompatOpenRatePct) ||
      input.legacyCompatOpenRatePct !== 100
    ) {
      const code: CutoverPreflightBlockingCode = 'LEGACY_COMPAT_OPEN_RATE_BELOW_100';
      failures.push(code);
      blockingReasons.push({
        code,
        prerequisiteId: id,
        field: 'legacyCompatOpenRatePct',
        message: `Legacy .ecbt compatibility open rate must be strictly 100%; observed ${String(input.legacyCompatOpenRatePct)}%.`,
      });
    }

    const ev = validateEvidenceReceipt(
      evidenceBundle?.legacyCompatReceipt,
      id,
      'legacyCompatReceipt',
      blockingReasons,
      failures,
    );

    prerequisites.push({
      id,
      index: 5,
      title: 'Legacy compatibility open rate at 100%',
      passed: failures.length === 0 && ev.verified,
      observedMetric: `openRatePct=${String(input.legacyCompatOpenRatePct)}`,
      evidenceVerified: ev.verified,
      artifactRef: ev.artifactRef,
      evidenceDigestSha256: ev.digestSha256,
      evidenceRecordedAtIso: ev.recordedAtIso,
      failureCodes: failures,
    });
  }

  // 6. 16-locale visual gate passed
  {
    const id: CutoverPrerequisiteId = 'SIXTEEN_LOCALE_VISUAL_GATE';
    const failures: CutoverPreflightBlockingCode[] = [];
    if (input.sixteenLocaleVisualGatePassed !== true) {
      const code: CutoverPreflightBlockingCode = 'SIXTEEN_LOCALE_VISUAL_GATE_NOT_PASSED';
      failures.push(code);
      blockingReasons.push({
        code,
        prerequisiteId: id,
        field: 'sixteenLocaleVisualGatePassed',
        message: '16-locale visual regression gate must pass before cutover.',
      });
    }
    if (
      input.verifiedLocalesCount !== undefined &&
      (!Number.isInteger(input.verifiedLocalesCount) ||
        input.verifiedLocalesCount < MIN_VERIFIED_LOCALES_COUNT)
    ) {
      const code: CutoverPreflightBlockingCode = 'VERIFIED_LOCALES_COUNT_BELOW_16';
      failures.push(code);
      blockingReasons.push({
        code,
        prerequisiteId: id,
        field: 'verifiedLocalesCount',
        message: `verifiedLocalesCount must be >= ${MIN_VERIFIED_LOCALES_COUNT}; observed ${String(input.verifiedLocalesCount)}.`,
      });
    }

    const ev = validateEvidenceReceipt(
      evidenceBundle?.sixteenLocaleVisualGateReceipt,
      id,
      'sixteenLocaleVisualGateReceipt',
      blockingReasons,
      failures,
    );

    const localesSuffix =
      input.verifiedLocalesCount !== undefined
        ? `;verifiedLocales=${String(input.verifiedLocalesCount)}`
        : '';
    prerequisites.push({
      id,
      index: 6,
      title: '16-locale visual gate passed',
      passed: failures.length === 0 && ev.verified,
      observedMetric: `passed=${String(input.sixteenLocaleVisualGatePassed)}${localesSuffix}`,
      evidenceVerified: ev.verified,
      artifactRef: ev.artifactRef,
      evidenceDigestSha256: ev.digestSha256,
      evidenceRecordedAtIso: ev.recordedAtIso,
      failureCodes: failures,
    });
  }

  // 7. Security audit approved
  {
    const id: CutoverPrerequisiteId = 'SECURITY_AUDIT_APPROVED';
    const failures: CutoverPreflightBlockingCode[] = [];
    if (input.securityAuditApproved !== true) {
      const code: CutoverPreflightBlockingCode = 'SECURITY_AUDIT_NOT_APPROVED';
      failures.push(code);
      blockingReasons.push({
        code,
        prerequisiteId: id,
        field: 'securityAuditApproved',
        message: 'Security audit approval is mandatory prior to production cutover.',
      });
    }

    const ev = validateEvidenceReceipt(
      evidenceBundle?.securityAuditReceipt,
      id,
      'securityAuditReceipt',
      blockingReasons,
      failures,
    );

    prerequisites.push({
      id,
      index: 7,
      title: 'Security audit approved',
      passed: failures.length === 0 && ev.verified,
      observedMetric: `approved=${String(input.securityAuditApproved)}`,
      evidenceVerified: ev.verified,
      artifactRef: ev.artifactRef,
      evidenceDigestSha256: ev.digestSha256,
      evidenceRecordedAtIso: ev.recordedAtIso,
      failureCodes: failures,
    });
  }

  // 8. Migration dry-run zero-loss + rollback verified
  {
    const id: CutoverPrerequisiteId = 'MIGRATION_DRY_RUN_AND_ROLLBACK';
    const failures: CutoverPreflightBlockingCode[] = [];
    if (input.migrationDryRunZeroLossVerified !== true) {
      const code: CutoverPreflightBlockingCode = 'MIGRATION_DRY_RUN_ZERO_LOSS_NOT_VERIFIED';
      failures.push(code);
      blockingReasons.push({
        code,
        prerequisiteId: id,
        field: 'migrationDryRunZeroLossVerified',
        message: 'Migration dry-run zero-loss verification must be confirmed.',
      });
    }
    if (input.migrationRollbackVerified !== true) {
      const code: CutoverPreflightBlockingCode = 'MIGRATION_ROLLBACK_NOT_VERIFIED';
      failures.push(code);
      blockingReasons.push({
        code,
        prerequisiteId: id,
        field: 'migrationRollbackVerified',
        message: 'Migration rollback rehearsal verification must be confirmed.',
      });
    }

    const ev = validateEvidenceReceipt(
      evidenceBundle?.migrationDryRunAndRollbackReceipt,
      id,
      'migrationDryRunAndRollbackReceipt',
      blockingReasons,
      failures,
    );

    prerequisites.push({
      id,
      index: 8,
      title: 'Migration dry-run zero-loss and rollback verified',
      passed: failures.length === 0 && ev.verified,
      observedMetric: `dryRunZeroLoss=${String(input.migrationDryRunZeroLossVerified)};rollbackVerified=${String(input.migrationRollbackVerified)}`,
      evidenceVerified: ev.verified,
      artifactRef: ev.artifactRef,
      evidenceDigestSha256: ev.digestSha256,
      evidenceRecordedAtIso: ev.recordedAtIso,
      failureCodes: failures,
    });
  }

  // 9. Canary 100% approved
  {
    const id: CutoverPrerequisiteId = 'CANARY_100_APPROVED';
    const failures: CutoverPreflightBlockingCode[] = [];
    if (input.canary100Approved !== true) {
      const code: CutoverPreflightBlockingCode = 'CANARY_100_NOT_APPROVED';
      failures.push(code);
      blockingReasons.push({
        code,
        prerequisiteId: id,
        field: 'canary100Approved',
        message: '100% canary rollout stage must be approved before final DNS cutover.',
      });
    }

    const ev = validateEvidenceReceipt(
      evidenceBundle?.canary100Receipt,
      id,
      'canary100Receipt',
      blockingReasons,
      failures,
    );

    prerequisites.push({
      id,
      index: 9,
      title: 'Canary 100% stage approved',
      passed: failures.length === 0 && ev.verified,
      observedMetric: `approved=${String(input.canary100Approved)}`,
      evidenceVerified: ev.verified,
      artifactRef: ev.artifactRef,
      evidenceDigestSha256: ev.digestSha256,
      evidenceRecordedAtIso: ev.recordedAtIso,
      failureCodes: failures,
    });
  }

  // 10. Legacy read-only freeze configured >= 72 hours
  {
    const id: CutoverPrerequisiteId = 'LEGACY_READ_ONLY_FREEZE';
    const failures: CutoverPreflightBlockingCode[] = [];
    if (input.legacyReadOnlyFreezeConfigured !== true) {
      const code: CutoverPreflightBlockingCode = 'LEGACY_READ_ONLY_FREEZE_NOT_CONFIGURED';
      failures.push(code);
      blockingReasons.push({
        code,
        prerequisiteId: id,
        field: 'legacyReadOnlyFreezeConfigured',
        message: 'Previous environment read-only freeze must be configured before cutover.',
      });
    }
    if (
      typeof input.contingencyFreezeHours !== 'number' ||
      !Number.isFinite(input.contingencyFreezeHours) ||
      input.contingencyFreezeHours < MIN_CONTINGENCY_FREEZE_HOURS
    ) {
      const code: CutoverPreflightBlockingCode = 'CONTINGENCY_FREEZE_HOURS_BELOW_72';
      failures.push(code);
      blockingReasons.push({
        code,
        prerequisiteId: id,
        field: 'contingencyFreezeHours',
        message: `contingencyFreezeHours must be >= ${MIN_CONTINGENCY_FREEZE_HOURS} hours; observed ${String(input.contingencyFreezeHours)}.`,
      });
    }

    const ev = validateEvidenceReceipt(
      evidenceBundle?.legacyReadOnlyFreezeReceipt,
      id,
      'legacyReadOnlyFreezeReceipt',
      blockingReasons,
      failures,
    );

    prerequisites.push({
      id,
      index: 10,
      title: 'Legacy environment read-only freeze configured (>= 72 hours)',
      passed: failures.length === 0 && ev.verified,
      observedMetric: `configured=${String(input.legacyReadOnlyFreezeConfigured)};freezeHours=${String(input.contingencyFreezeHours)}`,
      evidenceVerified: ev.verified,
      artifactRef: ev.artifactRef,
      evidenceDigestSha256: ev.digestSha256,
      evidenceRecordedAtIso: ev.recordedAtIso,
      failureCodes: failures,
    });
  }

  let passedPrerequisitesCount = 0;
  for (let i = 0; i < prerequisites.length; i += 1) {
    const item = prerequisites[i];
    if (item !== undefined && item.passed) {
      passedPrerequisitesCount += 1;
    }
  }

  const readyForCutover =
    blockingReasons.length === 0 && passedPrerequisitesCount === REQUIRED_PREFLIGHT_CHECK_COUNT;

  const deterministicCore = {
    schemaVersion: CUTOVER_PREFLIGHT_SCHEMA_VERSION,
    targetHost,
    expectedCommitSha40: normalizedExpectedSha,
    readyForCutover,
    passedPrerequisitesCount,
    totalPrerequisitesCount: REQUIRED_PREFLIGHT_CHECK_COUNT,
    approvedShaMatched,
    prerequisites,
    blockingReasons,
  };

  const preflightDigestSha256 = await computeWebCryptoSha256Hex(
    canonicalizeCutoverPayload(deterministicCore),
  );

  return {
    schemaVersion: CUTOVER_PREFLIGHT_SCHEMA_VERSION,
    targetHost,
    expectedCommitSha40: normalizedExpectedSha,
    readyForCutover,
    passedPrerequisitesCount,
    totalPrerequisitesCount: REQUIRED_PREFLIGHT_CHECK_COUNT,
    approvedShaMatched,
    prerequisites,
    blockingReasons,
    evaluatedAtIso,
    preflightDigestSha256,
  };
}

export async function verifyLiveProductionCutoverProof(
  input: LiveProductionCutoverProofInput,
): Promise<ProductionCutoverProofReport> {
  const normalizedExpectedSha =
    typeof input.expectedCommitSha40 === 'string'
      ? input.expectedCommitSha40.trim().toLowerCase()
      : '';
  const normalizedObservedBuildHash =
    typeof input.observedMetaBuildHash === 'string'
      ? input.observedMetaBuildHash.trim().toLowerCase()
      : '';
  const normalizedPixelBuildHash =
    typeof input.pixelProofCapturedAtBuildHash === 'string'
      ? input.pixelProofCapturedAtBuildHash.trim().toLowerCase()
      : '';
  const rawLiveUrl =
    input.liveUrl !== undefined ? input.liveUrl.trim() : PRODUCTION_CANONICAL_URL;
  const verifiedAtIso =
    input.verifiedAtIso !== undefined && isValidIsoTimestamp(input.verifiedAtIso)
      ? input.verifiedAtIso.trim()
      : new Date().toISOString();

  const violations: CutoverProofViolation[] = [];

  // 1. Validate expectedCommitSha40 and liveUrl
  const expectedShaValid = isValidCommitSha40(normalizedExpectedSha);
  if (!expectedShaValid) {
    violations.push({
      code: 'INVALID_EXPECTED_COMMIT_SHA40',
      field: 'expectedCommitSha40',
      message: 'expectedCommitSha40 must be a valid 40-character hexadecimal Git commit SHA.',
      expected: '40-char hex SHA',
      observed: normalizedExpectedSha || '<empty>',
    });
  }

  const parsedLiveUrl = parseHttpsUrl(rawLiveUrl);
  const liveUrlValid =
    parsedLiveUrl.url !== null &&
    parsedLiveUrl.url.hostname.toLowerCase() === PRODUCTION_CANONICAL_HOST;
  if (!liveUrlValid) {
    violations.push({
      code: 'INVALID_LIVE_PRODUCTION_URL',
      field: 'liveUrl',
      message: `liveUrl must be a valid HTTPS URL on "${PRODUCTION_CANONICAL_HOST}". ${parsedLiveUrl.errorMessage ?? ''}`.trim(),
      expected: PRODUCTION_CANONICAL_URL,
      observed: rawLiveUrl || '<empty>',
    });
  }

  // 2. Validate observed `<meta name="ecbyts-build-hash">` == expectedCommitSha40
  //    (deployStatusBanner such as "deploy success" is explicitly ignored as proof!)
  let buildHashMatched = false;
  if (normalizedObservedBuildHash.length === 0) {
    violations.push({
      code: 'LIVE_BUILD_HASH_MISSING',
      field: 'observedMetaBuildHash',
      message:
        'Live <meta name="ecbyts-build-hash"> value is missing. Provider deploy status banners never prove live publication.',
      expected: normalizedExpectedSha || '40-char hex SHA',
      observed: '<empty>',
    });
  } else if (
    !expectedShaValid ||
    !isValidCommitSha40(normalizedObservedBuildHash) ||
    normalizedObservedBuildHash !== normalizedExpectedSha
  ) {
    violations.push({
      code: 'LIVE_BUILD_HASH_MISMATCH',
      field: 'observedMetaBuildHash',
      message:
        'Observed live `ecbyts-build-hash` does not match expectedCommitSha40. Publication is unverified regardless of deploy banner.',
      expected: normalizedExpectedSha || '40-char hex SHA',
      observed: normalizedObservedBuildHash,
    });
  } else {
    buildHashMatched = true;
  }

  // 3. Validate pixel proof captured at the EXACT expectedCommitSha40 (stale screenshots rejected!)
  let pixelBuildFresh = false;
  if (normalizedPixelBuildHash.length === 0) {
    violations.push({
      code: 'PIXEL_PROOF_BUILD_HASH_MISSING',
      field: 'pixelProofCapturedAtBuildHash',
      message: 'Pixel proof capture must carry the exact build hash rendered in the screenshot.',
      expected: normalizedExpectedSha || '40-char hex SHA',
      observed: '<empty>',
    });
  } else if (
    !expectedShaValid ||
    !isValidCommitSha40(normalizedPixelBuildHash) ||
    normalizedPixelBuildHash !== normalizedExpectedSha
  ) {
    violations.push({
      code: 'STALE_BUILD_SCREENSHOT_REJECTED',
      field: 'pixelProofCapturedAtBuildHash',
      message:
        'Screenshot captured from an older or divergent build is unconditionally rejected (`STALE_BUILD_SCREENSHOT_REJECTED`).',
      expected: normalizedExpectedSha || '40-char hex SHA',
      observed: normalizedPixelBuildHash,
    });
  } else {
    pixelBuildFresh = true;
  }

  const pixelArtifactRefValid = isValidArtifactRef(input.pixelProofArtifactRef);
  if (!pixelArtifactRefValid) {
    violations.push({
      code: 'PIXEL_PROOF_ARTIFACT_REF_MISSING',
      field: 'pixelProofArtifactRef',
      message: 'pixelProofArtifactRef must reference a concrete screenshot artifact.',
      expected: 'non-placeholder artifact path or URI',
      observed: typeof input.pixelProofArtifactRef === 'string' ? input.pixelProofArtifactRef : '<invalid>',
    });
  }

  const pixelImageShaValid = isValidSha256Hex(input.pixelProofImageSha256);
  if (!pixelImageShaValid) {
    violations.push({
      code: 'PIXEL_PROOF_IMAGE_SHA256_INVALID',
      field: 'pixelProofImageSha256',
      message: 'pixelProofImageSha256 must be a non-zero 64-char hexadecimal SHA-256 hash.',
      expected: 'non-zero 64-char hex SHA-256',
      observed:
        typeof input.pixelProofImageSha256 === 'string' ? input.pixelProofImageSha256 : '<invalid>',
    });
  }

  const pixelProofFreshAndValid = pixelBuildFresh && pixelArtifactRefValid && pixelImageShaValid;

  // 4. Zero console errors
  let zeroConsoleErrors = false;
  if (
    typeof input.consoleErrorsCount !== 'number' ||
    !Number.isInteger(input.consoleErrorsCount) ||
    input.consoleErrorsCount < 0
  ) {
    violations.push({
      code: 'CONSOLE_ERRORS_COUNT_INVALID',
      field: 'consoleErrorsCount',
      message: 'consoleErrorsCount must be a non-negative integer.',
      expected: '0',
      observed: String(input.consoleErrorsCount),
    });
  } else if (input.consoleErrorsCount > 0) {
    violations.push({
      code: 'LIVE_CONSOLE_ERRORS_DETECTED',
      field: 'consoleErrorsCount',
      message: `Live production build emitted ${input.consoleErrorsCount} console error(s); strictly 0 allowed.`,
      expected: '0',
      observed: String(input.consoleErrorsCount),
    });
  } else {
    zeroConsoleErrors = true;
  }

  // 5. LCP <= 1500 ms
  let lcpWithinBudget = false;
  if (
    typeof input.lcpObservedMs !== 'number' ||
    !Number.isFinite(input.lcpObservedMs) ||
    input.lcpObservedMs <= 0
  ) {
    violations.push({
      code: 'LCP_OBSERVED_INVALID',
      field: 'lcpObservedMs',
      message: 'lcpObservedMs must be a positive finite number in milliseconds.',
      expected: `> 0 and <= ${MAX_CUTOVER_LCP_MS} ms`,
      observed: String(input.lcpObservedMs),
    });
  } else if (input.lcpObservedMs > MAX_CUTOVER_LCP_MS) {
    violations.push({
      code: 'LCP_BUDGET_EXCEEDED',
      field: 'lcpObservedMs',
      message: `Observed LCP (${input.lcpObservedMs} ms) exceeds strict Ecbyts production budget (${MAX_CUTOVER_LCP_MS} ms).`,
      expected: `<= ${MAX_CUTOVER_LCP_MS} ms`,
      observed: `${input.lcpObservedMs} ms`,
    });
  } else {
    lcpWithinBudget = true;
  }

  // 6. Agent & Machine Discovery (`/llms.txt`, `/.well-known/agent.json`, MCP `initialize`)
  if (input.llmsTxtReachable !== true) {
    violations.push({
      code: 'LLMS_TXT_UNREACHABLE',
      field: 'llmsTxtReachable',
      message: '/llms.txt endpoint must be reachable on the live cutover build.',
      expected: 'true',
      observed: String(input.llmsTxtReachable),
    });
  }
  if (input.agentCardReachable !== true) {
    violations.push({
      code: 'AGENT_CARD_UNREACHABLE',
      field: 'agentCardReachable',
      message: '/.well-known/agent.json agent card must be reachable on the live cutover build.',
      expected: 'true',
      observed: String(input.agentCardReachable),
    });
  }
  if (input.mcpInitializeOk !== true) {
    violations.push({
      code: 'MCP_INITIALIZE_FAILED',
      field: 'mcpInitializeOk',
      message: 'Live MCP `initialize` handshake must succeed after cutover.',
      expected: 'true',
      observed: String(input.mcpInitializeOk),
    });
  }
  const agentDiscoveryReady =
    input.llmsTxtReachable === true &&
    input.agentCardReachable === true &&
    input.mcpInitializeOk === true;

  // 7. Legacy frozen snapshot reachable strictly in `read_only` mode with writes blocked
  const parsedLegacyUrl = parseHttpsUrl(input.legacyReadOnlySnapshotUrl);
  const legacyUrlDistinctAndValid =
    parsedLegacyUrl.url !== null &&
    !(
      parsedLiveUrl.url !== null &&
      parsedLegacyUrl.url.origin.toLowerCase() === parsedLiveUrl.url.origin.toLowerCase() &&
      parsedLegacyUrl.url.pathname === parsedLiveUrl.url.pathname
    );
  if (!legacyUrlDistinctAndValid) {
    violations.push({
      code: 'LEGACY_SNAPSHOT_URL_INVALID',
      field: 'legacyReadOnlySnapshotUrl',
      message: `legacyReadOnlySnapshotUrl must be a valid HTTPS URL distinct from the live root URL. ${parsedLegacyUrl.errorMessage ?? ''}`.trim(),
      expected: 'valid distinct https:// snapshot URL',
      observed:
        typeof input.legacyReadOnlySnapshotUrl === 'string'
          ? input.legacyReadOnlySnapshotUrl
          : '<invalid>',
    });
  }
  if (input.legacyReadOnlySnapshotReachable !== true) {
    violations.push({
      code: 'LEGACY_SNAPSHOT_UNREACHABLE',
      field: 'legacyReadOnlySnapshotReachable',
      message: 'Frozen read-only legacy snapshot URL must remain reachable during contingency window.',
      expected: 'true',
      observed: String(input.legacyReadOnlySnapshotReachable),
    });
  }
  if (input.legacySnapshotMode !== 'read_only') {
    violations.push({
      code: 'LEGACY_SNAPSHOT_NOT_READ_ONLY',
      field: 'legacySnapshotMode',
      message: `Frozen legacy snapshot must operate in "read_only" mode; observed "${String(input.legacySnapshotMode)}".`,
      expected: 'read_only',
      observed: String(input.legacySnapshotMode),
    });
  }
  if (input.legacyWriteBlocked !== true) {
    violations.push({
      code: 'LEGACY_SNAPSHOT_WRITES_NOT_BLOCKED',
      field: 'legacyWriteBlocked',
      message: 'Write probes against the frozen legacy snapshot must be actively blocked to prevent split-brain.',
      expected: 'true',
      observed: String(input.legacyWriteBlocked),
    });
  }

  const legacyReadOnlyVerified =
    legacyUrlDistinctAndValid &&
    input.legacyReadOnlySnapshotReachable === true &&
    input.legacySnapshotMode === 'read_only' &&
    input.legacyWriteBlocked === true;

  const checks: ProductionCutoverProofChecks = {
    buildHashMatched,
    pixelProofFreshAndValid,
    zeroConsoleErrors,
    lcpWithinBudget,
    agentDiscoveryReady,
    legacyReadOnlyVerified,
  };

  const cutoverVerified =
    violations.length === 0 &&
    liveUrlValid &&
    checks.buildHashMatched &&
    checks.pixelProofFreshAndValid &&
    checks.zeroConsoleErrors &&
    checks.lcpWithinBudget &&
    checks.agentDiscoveryReady &&
    checks.legacyReadOnlyVerified;

  const deterministicCore = {
    schemaVersion: CUTOVER_PROOF_SCHEMA_VERSION,
    liveUrl: rawLiveUrl,
    expectedCommitSha40: normalizedExpectedSha,
    observedMetaBuildHash: normalizedObservedBuildHash,
    pixelProofCapturedAtBuildHash: normalizedPixelBuildHash,
    pixelProofArtifactRef:
      typeof input.pixelProofArtifactRef === 'string' ? input.pixelProofArtifactRef.trim() : '',
    pixelProofImageSha256:
      typeof input.pixelProofImageSha256 === 'string'
        ? input.pixelProofImageSha256.trim().toLowerCase()
        : '',
    consoleErrorsCount: input.consoleErrorsCount,
    lcpObservedMs: input.lcpObservedMs,
    llmsTxtReachable: input.llmsTxtReachable,
    agentCardReachable: input.agentCardReachable,
    mcpInitializeOk: input.mcpInitializeOk,
    legacyReadOnlySnapshotUrl:
      typeof input.legacyReadOnlySnapshotUrl === 'string'
        ? input.legacyReadOnlySnapshotUrl.trim()
        : '',
    legacyReadOnlySnapshotReachable: input.legacyReadOnlySnapshotReachable,
    legacySnapshotMode: input.legacySnapshotMode,
    legacyWriteBlocked: input.legacyWriteBlocked,
    deployBannerIgnoredAsProof: true as const,
    cutoverVerified,
    checks,
    violations,
  };

  const proofAttestationSha256 = await computeWebCryptoSha256Hex(
    canonicalizeCutoverPayload(deterministicCore),
  );

  return {
    schemaVersion: CUTOVER_PROOF_SCHEMA_VERSION,
    liveUrl: rawLiveUrl,
    expectedCommitSha40: normalizedExpectedSha,
    observedMetaBuildHash: normalizedObservedBuildHash,
    pixelProofCapturedAtBuildHash: normalizedPixelBuildHash,
    cutoverVerified,
    deployBannerIgnoredAsProof: true,
    checks,
    violations,
    verifiedAtIso,
    proofAttestationSha256,
  };
}

function allocateStepDurationsSeconds(
  effectiveTargetRtoSeconds: number,
  overrides: Readonly<Partial<Record<RollbackStepId, number>>> | undefined,
  validationErrors: RollbackPlanValidationError[],
): Readonly<Record<RollbackStepId, number>> {
  const allocated: Record<RollbackStepId, number> = {
    DIVERT_ROUTING_DNS: DEFAULT_ROLLBACK_STEP_BUDGETS.DIVERT_ROUTING_DNS,
    REENABLE_LEGACY_WRITES_WITH_DELTA_RECONCILIATION:
      DEFAULT_ROLLBACK_STEP_BUDGETS.REENABLE_LEGACY_WRITES_WITH_DELTA_RECONCILIATION,
    PRESERVE_INCIDENT_LOGS_AND_FORENSICS:
      DEFAULT_ROLLBACK_STEP_BUDGETS.PRESERVE_INCIDENT_LOGS_AND_FORENSICS,
    NOTIFY_OWNER_AND_PUBLISH_INCIDENT_RECEIPT:
      DEFAULT_ROLLBACK_STEP_BUDGETS.NOTIFY_OWNER_AND_PUBLISH_INCIDENT_RECEIPT,
  };

  if (
    overrides === undefined &&
    effectiveTargetRtoSeconds >= MIN_FEASIBLE_ROLLBACK_RTO_SECONDS &&
    effectiveTargetRtoSeconds < DEFAULT_ROLLBACK_TOTAL_SECONDS
  ) {
    const scale = effectiveTargetRtoSeconds / DEFAULT_ROLLBACK_TOTAL_SECONDS;
    let sum = 0;
    for (let i = 0; i < ROLLBACK_STEP_IDS.length; i += 1) {
      const stepId = ROLLBACK_STEP_IDS[i];
      if (stepId === undefined) {
        continue;
      }
      const base = DEFAULT_ROLLBACK_STEP_BUDGETS[stepId];
      const scaled = Math.max(MIN_ROLLBACK_STEP_SECONDS, Math.floor(base * scale));
      allocated[stepId] = scaled;
      sum += scaled;
    }

    // Rebalance rounding drift deterministically on step 2 (largest phase) while preserving >= MIN_ROLLBACK_STEP_SECONDS
    if (sum > effectiveTargetRtoSeconds) {
      let excess = sum - effectiveTargetRtoSeconds;
      const reductionOrder: readonly RollbackStepId[] = [
        'REENABLE_LEGACY_WRITES_WITH_DELTA_RECONCILIATION',
        'DIVERT_ROUTING_DNS',
        'PRESERVE_INCIDENT_LOGS_AND_FORENSICS',
        'NOTIFY_OWNER_AND_PUBLISH_INCIDENT_RECEIPT',
      ];
      for (let i = 0; i < reductionOrder.length && excess > 0; i += 1) {
        const stepId = reductionOrder[i];
        if (stepId === undefined) {
          continue;
        }
        const headroom = allocated[stepId] - MIN_ROLLBACK_STEP_SECONDS;
        if (headroom > 0) {
          const cut = Math.min(headroom, excess);
          allocated[stepId] -= cut;
          excess -= cut;
        }
      }
    } else if (sum < effectiveTargetRtoSeconds) {
      allocated.REENABLE_LEGACY_WRITES_WITH_DELTA_RECONCILIATION +=
        effectiveTargetRtoSeconds - sum;
    }
  }

  if (overrides !== undefined) {
    for (let i = 0; i < ROLLBACK_STEP_IDS.length; i += 1) {
      const stepId = ROLLBACK_STEP_IDS[i];
      if (stepId === undefined) {
        continue;
      }
      const candidate = overrides[stepId];
      if (candidate === undefined) {
        continue;
      }
      if (
        typeof candidate !== 'number' ||
        !Number.isInteger(candidate) ||
        candidate < 1
      ) {
        validationErrors.push({
          code: 'STEP_BUDGET_OVERRIDE_INVALID',
          field: `stepBudgetOverridesSeconds.${stepId}`,
          message: `Step budget override for ${stepId} must be a positive integer in seconds; received ${String(candidate)}.`,
        });
      } else {
        allocated[stepId] = candidate;
      }
    }
  }

  return allocated;
}

export async function buildInstantRollbackPlan(
  input: InstantRollbackPlanInput,
): Promise<InstantRollbackPlan> {
  const productionHost = normalizeHost(input.productionHost);
  const activeCutoverCommitSha40 =
    typeof input.activeCutoverCommitSha40 === 'string'
      ? input.activeCutoverCommitSha40.trim().toLowerCase()
      : '';
  const legacyFrozenReleaseRef =
    typeof input.legacyFrozenReleaseRef === 'string'
      ? input.legacyFrozenReleaseRef.trim()
      : '';
  const legacyReadOnlySnapshotUrl =
    typeof input.legacyReadOnlySnapshotUrl === 'string'
      ? input.legacyReadOnlySnapshotUrl.trim()
      : '';
  const routingControlPlane =
    typeof input.routingControlPlane === 'string' ? input.routingControlPlane.trim() : '';
  const incidentId = typeof input.incidentId === 'string' ? input.incidentId.trim() : '';
  const triggerReason = typeof input.triggerReason === 'string' ? input.triggerReason.trim() : '';
  const ownerNotificationChannel =
    typeof input.ownerNotificationChannel === 'string'
      ? input.ownerNotificationChannel.trim()
      : '';
  const targetRtoSeconds =
    input.targetRtoSeconds !== undefined
      ? input.targetRtoSeconds
      : MAX_INSTANT_ROLLBACK_RTO_SECONDS;

  const validationErrors: RollbackPlanValidationError[] = [];

  if (productionHost !== PRODUCTION_CANONICAL_HOST) {
    validationErrors.push({
      code: 'INVALID_PRODUCTION_TARGET_HOST',
      field: 'productionHost',
      message: `Instant rollback plan targets "${PRODUCTION_CANONICAL_HOST}" exclusively; received "${productionHost}".`,
    });
  }

  if (!isValidCommitSha40(activeCutoverCommitSha40)) {
    validationErrors.push({
      code: 'INVALID_ACTIVE_CUTOVER_SHA40',
      field: 'activeCutoverCommitSha40',
      message: 'activeCutoverCommitSha40 must be a valid 40-character hexadecimal Git commit SHA.',
    });
  }

  if (legacyFrozenReleaseRef.length < 3) {
    validationErrors.push({
      code: 'LEGACY_FROZEN_RELEASE_REF_MISSING',
      field: 'legacyFrozenReleaseRef',
      message: 'legacyFrozenReleaseRef must identify the frozen previous release (>= 3 chars).',
    });
  }

  const parsedLegacyUrl = parseHttpsUrl(legacyReadOnlySnapshotUrl);
  if (parsedLegacyUrl.url === null) {
    validationErrors.push({
      code: 'LEGACY_SNAPSHOT_URL_INVALID',
      field: 'legacyReadOnlySnapshotUrl',
      message: `legacyReadOnlySnapshotUrl must be a valid HTTPS URL. ${parsedLegacyUrl.errorMessage ?? ''}`.trim(),
    });
  }

  if (routingControlPlane.length < 2) {
    validationErrors.push({
      code: 'ROUTING_CONTROL_PLANE_MISSING',
      field: 'routingControlPlane',
      message: 'routingControlPlane must identify the DNS/edge traffic control plane.',
    });
  }

  const freezeWindowCompliant =
    typeof input.freezeWindowHours === 'number' &&
    Number.isFinite(input.freezeWindowHours) &&
    input.freezeWindowHours >= MIN_CONTINGENCY_FREEZE_HOURS;
  if (!freezeWindowCompliant) {
    validationErrors.push({
      code: 'FREEZE_WINDOW_BELOW_72_HOURS',
      field: 'freezeWindowHours',
      message: `freezeWindowHours must be >= ${MIN_CONTINGENCY_FREEZE_HOURS} hours; observed ${String(input.freezeWindowHours)}.`,
    });
  }

  let targetRtoValid = true;
  if (
    typeof targetRtoSeconds !== 'number' ||
    !Number.isFinite(targetRtoSeconds) ||
    targetRtoSeconds <= 0
  ) {
    targetRtoValid = false;
    validationErrors.push({
      code: 'TARGET_RTO_INVALID',
      field: 'targetRtoSeconds',
      message: `targetRtoSeconds must be a positive finite number; observed ${String(targetRtoSeconds)}.`,
    });
  } else if (targetRtoSeconds > MAX_INSTANT_ROLLBACK_RTO_SECONDS) {
    targetRtoValid = false;
    validationErrors.push({
      code: 'TARGET_RTO_EXCEEDS_MAX_180S',
      field: 'targetRtoSeconds',
      message: `targetRtoSeconds (${targetRtoSeconds}s) exceeds maximum instant rollback ceiling (${MAX_INSTANT_ROLLBACK_RTO_SECONDS}s).`,
    });
  } else if (targetRtoSeconds < MIN_FEASIBLE_ROLLBACK_RTO_SECONDS) {
    targetRtoValid = false;
    validationErrors.push({
      code: 'TARGET_RTO_BELOW_MIN_FEASIBLE',
      field: 'targetRtoSeconds',
      message: `targetRtoSeconds (${targetRtoSeconds}s) is below minimum physically feasible 4-step rollback duration (${MIN_FEASIBLE_ROLLBACK_RTO_SECONDS}s).`,
    });
  }

  if (incidentId.length < 3) {
    validationErrors.push({
      code: 'INCIDENT_ID_MISSING',
      field: 'incidentId',
      message: 'incidentId must be a non-empty incident tracking identifier (>= 3 chars).',
    });
  }

  if (triggerReason.length < 5) {
    validationErrors.push({
      code: 'TRIGGER_REASON_MISSING',
      field: 'triggerReason',
      message: 'triggerReason must document the operational failure triggering rollback (>= 5 chars).',
    });
  }

  if (ownerNotificationChannel.length < 2) {
    validationErrors.push({
      code: 'OWNER_NOTIFICATION_CHANNEL_MISSING',
      field: 'ownerNotificationChannel',
      message: 'ownerNotificationChannel must specify the owner notification destination.',
    });
  }

  const effectiveTargetForAllocation =
    targetRtoValid ? targetRtoSeconds : MAX_INSTANT_ROLLBACK_RTO_SECONDS;

  const budgets = allocateStepDurationsSeconds(
    effectiveTargetForAllocation,
    input.stepBudgetOverridesSeconds,
    validationErrors,
  );

  const d1 = budgets.DIVERT_ROUTING_DNS;
  const d2 = budgets.REENABLE_LEGACY_WRITES_WITH_DELTA_RECONCILIATION;
  const d3 = budgets.PRESERVE_INCIDENT_LOGS_AND_FORENSICS;
  const d4 = budgets.NOTIFY_OWNER_AND_PUBLISH_INCIDENT_RECEIPT;

  const steps: readonly RollbackStep[] = [
    {
      order: 1,
      id: 'DIVERT_ROUTING_DNS',
      title: 'Divert production routing/DNS back to frozen previous environment',
      phase: 'traffic_diversion',
      estimatedDurationSeconds: d1,
      cumulativeRtoSeconds: d1,
      dependsOnStepIds: [],
      idempotent: true,
      actionSummary: `Switch "${productionHost}" ingress on "${routingControlPlane || 'unset-control-plane'}" away from cutover build "${activeCutoverCommitSha40 || 'invalid-sha'}" back to frozen release "${legacyFrozenReleaseRef || 'unset-release'}" (${legacyReadOnlySnapshotUrl || 'unset-url'}) while holding writes paused until ingress confirms switchover.`,
      verificationCriterion: `Live HTTPS probe to https://${productionHost} serves release "${legacyFrozenReleaseRef || 'unset-release'}" with HTTP 200 and zero traffic reaching cutover build "${activeCutoverCommitSha40.slice(0, 7) || 'invalid'}".`,
      abortSafetyNote:
        'Do not lift the read_only lock on the previous environment before traffic diversion is confirmed across edge PoPs.',
    },
    {
      order: 2,
      id: 'REENABLE_LEGACY_WRITES_WITH_DELTA_RECONCILIATION',
      title: 'Re-enable writes on previous environment with deterministic delta reconciliation',
      phase: 'data_reconciliation',
      estimatedDurationSeconds: d2,
      cumulativeRtoSeconds: d1 + d2,
      dependsOnStepIds: ['DIVERT_ROUTING_DNS'],
      idempotent: true,
      actionSummary: `Freeze cutover write ingress on "${activeCutoverCommitSha40 || 'invalid-sha'}", export any cutover-window write delta journal for incident "${incidentId || 'unset-incident'}", lift the read_only freeze guard on "${legacyFrozenReleaseRef || 'unset-release'}", and replay/reconcile idempotent delta records with zero data loss.`,
      verificationCriterion:
        'Legacy environment accepts authenticated writes again, cutover write path is sealed read_only, and delta reconciliation count equals exported cutover journal entries with zero orphan writes.',
      abortSafetyNote:
        'If delta reconciliation reports a conflict, hold conflicting records in append-only quarantine queue rather than dropping mutations.',
    },
    {
      order: 3,
      id: 'PRESERVE_INCIDENT_LOGS_AND_FORENSICS',
      title: 'Preserve incident logs, telemetry, and cryptographic forensic bundle',
      phase: 'forensic_preservation',
      estimatedDurationSeconds: d3,
      cumulativeRtoSeconds: d1 + d2 + d3,
      dependsOnStepIds: ['REENABLE_LEGACY_WRITES_WITH_DELTA_RECONCILIATION'],
      idempotent: true,
      actionSummary: `Archive immutable HTTP edge logs, browser console traces, observed ecbyts-build-hash, LCP/MCP probes, and cutover delta checksums under incident "${incidentId || 'unset-incident'}" (trigger: "${triggerReason || 'unset-reason'}") prior to any container teardown or cache purge.`,
      verificationCriterion:
        'Append-only forensic archive exists with verified SHA-256 manifest and retains full incident evidence for post-mortem audit.',
      abortSafetyNote:
        'Never delete or overwrite failed cutover build artifacts or logs while incident post-mortem remains open.',
    },
    {
      order: 4,
      id: 'NOTIFY_OWNER_AND_PUBLISH_INCIDENT_RECEIPT',
      title: 'Notify owner with verifiable rollback receipt and lock re-cutover gate',
      phase: 'owner_notification',
      estimatedDurationSeconds: d4,
      cumulativeRtoSeconds: d1 + d2 + d3 + d4,
      dependsOnStepIds: ['PRESERVE_INCIDENT_LOGS_AND_FORENSICS'],
      idempotent: true,
      actionSummary: `Send structured rollback completion receipt for incident "${incidentId || 'unset-incident'}" to "${ownerNotificationChannel || 'unset-channel'}" summarizing restored release "${legacyFrozenReleaseRef || 'unset-release'}", reverted SHA "${activeCutoverCommitSha40 || 'invalid-sha'}", elapsed RTO, and forensic archive reference; require a fresh literal "liberado deploy <newSha>" approval for any subsequent cutover.`,
      verificationCriterion:
        'Owner notification delivery receipt logged and production cutover gate reset to blocked state awaiting new literal deployment authorization.',
      abortSafetyNote:
        'Re-cutover remains unconditionally blocked until root cause is resolved and a new literal owner approval phrase is issued.',
    },
  ];

  const estimatedTotalRtoSeconds = d1 + d2 + d3 + d4;
  if (
    targetRtoValid &&
    (estimatedTotalRtoSeconds > targetRtoSeconds ||
      estimatedTotalRtoSeconds > MAX_INSTANT_ROLLBACK_RTO_SECONDS)
  ) {
    validationErrors.push({
      code: 'ESTIMATED_RTO_EXCEEDS_TARGET',
      field: 'stepBudgetOverridesSeconds',
      message: `Estimated total rollback duration (${estimatedTotalRtoSeconds}s) exceeds target RTO (${targetRtoSeconds}s) or max allowed ceiling (${MAX_INSTANT_ROLLBACK_RTO_SECONDS}s).`,
    });
  }

  const rtoCompliant =
    targetRtoValid &&
    estimatedTotalRtoSeconds <= targetRtoSeconds &&
    estimatedTotalRtoSeconds <= MAX_INSTANT_ROLLBACK_RTO_SECONDS;

  const planValid = validationErrors.length === 0 && rtoCompliant && freezeWindowCompliant;

  const deterministicPlanCore = {
    schemaVersion: INSTANT_ROLLBACK_PLAN_SCHEMA_VERSION,
    productionHost,
    activeCutoverCommitSha40,
    legacyFrozenReleaseRef,
    legacyReadOnlySnapshotUrl,
    routingControlPlane,
    incidentId,
    triggerReason,
    ownerNotificationChannel,
    freezeWindowHours: input.freezeWindowHours,
    minRequiredFreezeHours: MIN_CONTINGENCY_FREEZE_HOURS,
    targetRtoSeconds,
    maxAllowedRtoSeconds: MAX_INSTANT_ROLLBACK_RTO_SECONDS,
    estimatedTotalRtoSeconds,
    rtoCompliant,
    freezeWindowCompliant,
    planValid,
    requiresNewOwnerDeployApprovalForRetry: true as const,
    steps,
    validationErrors,
  };

  const rollbackPlanSha256 = await computeWebCryptoSha256Hex(
    canonicalizeCutoverPayload(deterministicPlanCore),
  );

  return {
    ...deterministicPlanCore,
    rollbackPlanSha256,
  };
}
