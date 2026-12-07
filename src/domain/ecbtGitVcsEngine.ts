// AGPL-3.0-only — Clean-room Git VCS Engine for `.ecbt` Keys (AT-146).
// Pure browser + Node 22 TypeScript (runtime-agnostic, uses globalThis WebCrypto only).
// Implements immutable SHA-256 commit DAG, engineering scenario branches, Lowest Common Ancestor (LCA),
// 3-way semantic merge with mandatory L1 Physical Integrity Gate, entity blame, ISO 14021 seal tags,
// cherry-pick, audit-preserving revert, anti-spam squash, binary-search bisect, field stash,
// and verified free open-source `.ecbt` dependency lineage feeding the 15% `/prize` split.

import type {
  AnalyticalObservation,
  LicenseConditionItem,
  TwinElement,
  VerticalDomainId,
} from '../contracts/types.ts';
import {
  canonicalizeJsonDeterministic,
  isSha256Hex64,
  sha256HexFromCanonicalJson,
} from './cryptoCanonicalCore.ts';

export const ECBT_GIT_VCS_SCHEMA_VERSION = 'ecbt.git-vcs/1.0.0' as const;
export const DEFAULT_ECBT_MAIN_BRANCH = 'main' as const;

export const ALLOWED_OPEN_SOURCE_KEY_LICENSES = [
  'AGPL-3.0-only',
  'CC-BY-4.0',
  'CC0-1.0',
  'MIT',
] as const;

export type EcbtOpenSourceLicense = (typeof ALLOWED_OPEN_SOURCE_KEY_LICENSES)[number];

export const ALLOWED_OPEN_SOURCE_CHANNELS = [
  'marketplace_free',
  'library_free',
] as const;

export type EcbtDependencySourceChannel = (typeof ALLOWED_OPEN_SOURCE_CHANNELS)[number];

export type EcbtCommitAuthorRole =
  | 'rt'
  | 'data_modeler'
  | 'field_engineer'
  | 'ngo_contributor'
  | 'ai_assisted';

export interface EcbtCommitAuthor {
  readonly id: string;
  readonly name: string;
  readonly role?: EcbtCommitAuthorRole;
}

export interface EcbtVcsLayer {
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  readonly visible: boolean;
  readonly opacity?: number;
  readonly attributes?: Readonly<Record<string, string | number | boolean>>;
}

export interface EcbtVcsPreset {
  readonly id: string;
  readonly name: string;
  readonly domain: string;
  readonly version: string;
  readonly parameters: Readonly<Record<string, string | number | boolean>>;
}

export interface EcbtMassBalanceCheckInput {
  readonly id: string;
  readonly partitionId: string;
  readonly substanceKey: string;
  readonly initialKg: number;
  readonly inflowKg: number;
  readonly outflowKg: number;
  readonly decayKg: number;
  readonly finalKg: number;
  readonly relativeTolerance?: number;
}

export interface EcbtDependencyRef {
  readonly keySha256: string;
  readonly originatorAccountId: string;
  readonly originatorDisplayName?: string;
  readonly title?: string;
  readonly license: EcbtOpenSourceLicense;
  readonly sourceChannel: EcbtDependencySourceChannel;
  readonly elementsAdoptedCount: number;
  readonly verifiedFreeOpenSource: boolean;
  readonly importedAtIso?: string;
  readonly upstreamTag?: string;
  readonly usefulStructuralBits?: number;
  readonly modelResidueBloatBits?: number;
  readonly verifiedImpactGainBps?: number;
}

export interface EcbtVcsSnapshot {
  readonly projectId: string;
  readonly title: string;
  readonly vertical: VerticalDomainId;
  readonly crsEpsg: number;
  readonly updatedAtIso: string;
  readonly elements: readonly TwinElement[];
  readonly observations: readonly AnalyticalObservation[];
  readonly conditions?: readonly LicenseConditionItem[];
  readonly layers: readonly EcbtVcsLayer[];
  readonly presets: readonly EcbtVcsPreset[];
  readonly ecbtDependencies: readonly EcbtDependencyRef[];
  readonly massBalances?: readonly EcbtMassBalanceCheckInput[];
}

export type EcbtCommitKind =
  | 'initial'
  | 'standard'
  | 'merge'
  | 'cherry_pick'
  | 'revert'
  | 'squash';

export interface EcbtCommit {
  readonly commitId: string;
  readonly treeSha256: string;
  readonly parentIds: readonly string[];
  readonly author: EcbtCommitAuthor;
  readonly timestampIso: string;
  readonly message: string;
  readonly dependencies: readonly EcbtDependencyRef[];
  readonly snapshot: EcbtVcsSnapshot;
  readonly kind: EcbtCommitKind;
  readonly metadata?: Readonly<Record<string, string | number | boolean>>;
}

export interface EcbtTag {
  readonly name: string;
  readonly commitId: string;
  readonly tagger: EcbtCommitAuthor;
  readonly createdAtIso: string;
  readonly annotation: string;
  readonly sealSha256?: string;
  readonly tagDigestSha256: string;
}

export interface EcbtStashEntry {
  readonly stashId: string;
  readonly branchName: string;
  readonly baseCommitId: string;
  readonly message: string;
  readonly createdAtIso: string;
  readonly workingSnapshot: EcbtVcsSnapshot;
}

export type EcbtEntityCollectionName =
  | 'elements'
  | 'observations'
  | 'layers'
  | 'presets'
  | 'ecbtDependencies';

export interface EcbtMergeConflict {
  readonly conflictId: string;
  readonly entityType: EcbtEntityCollectionName | 'project';
  readonly entityId: string;
  readonly field: string;
  readonly base: unknown;
  readonly ours: unknown;
  readonly theirs: unknown;
}

export interface EcbtConflictResolution {
  readonly conflictId: string;
  readonly choice: 'ours' | 'theirs' | 'base' | 'custom';
  readonly customValue?: unknown;
}

export type EcbtL1GateViolationCode =
  | 'L1_INVALID_EPSG'
  | 'L1_INVALID_COORDINATES'
  | 'L1_INVALID_DIMENSIONS'
  | 'L1_NON_FINITE_CONCENTRATION'
  | 'L1_NEGATIVE_CONCENTRATION'
  | 'L1_MASS_CONSERVATION_VIOLATED'
  | 'L1_CUSTOM_VIOLATION';

export interface EcbtL1GateViolation {
  readonly code: EcbtL1GateViolationCode;
  readonly entityId: string;
  readonly field: string;
  readonly message: string;
}

export interface EcbtL1GateResult {
  readonly ok: boolean;
  readonly violations: readonly EcbtL1GateViolation[];
}

export type EcbtL1GateChecker = (snapshot: EcbtVcsSnapshot) => EcbtL1GateResult;

export interface EcbtPendingMergeState {
  readonly mode: 'merge' | 'cherry_pick' | 'revert';
  readonly sourceLabel: string;
  readonly oursCommitId: string;
  readonly theirsCommitId: string;
  readonly lcaCommitId: string | null;
  readonly candidateSnapshot: EcbtVcsSnapshot;
  readonly conflicts: readonly EcbtMergeConflict[];
  readonly mergeParentIds: readonly string[];
}

export interface EcbtRepositoryState {
  readonly schemaVersion: typeof ECBT_GIT_VCS_SCHEMA_VERSION;
  readonly repoId: string;
  readonly headBranch: string;
  readonly branches: Readonly<Record<string, string>>;
  readonly commits: Readonly<Record<string, EcbtCommit>>;
  readonly tags: Readonly<Record<string, EcbtTag>>;
  readonly stashStack: readonly EcbtStashEntry[];
  readonly workingTree: EcbtVcsSnapshot;
  readonly pendingMerge?: EcbtPendingMergeState;
}

export interface EcbtBranchInfo {
  readonly name: string;
  readonly headCommitId: string;
  readonly isHead: boolean;
  readonly latestMessage: string;
  readonly latestTimestampIso: string;
}

export interface EcbtBlameEntry {
  readonly entityType: EcbtEntityCollectionName;
  readonly entityId: string;
  readonly commitId: string;
  readonly author: EcbtCommitAuthor;
  readonly timestampIso: string;
  readonly message: string;
  readonly changeKind: 'created' | 'modified';
  readonly entitySnapshot: unknown;
}

export type EcbtMergeOutcome =
  | Readonly<{
      readonly status: 'already_up_to_date';
      readonly lcaCommitId: string | null;
      readonly repo: EcbtRepositoryState;
    }>
  | Readonly<{
      readonly status: 'merged';
      readonly lcaCommitId: string | null;
      readonly mergeCommit: EcbtCommit;
      readonly l1GateResult: EcbtL1GateResult;
      readonly repo: EcbtRepositoryState;
    }>
  | Readonly<{
      readonly status: 'conflicts';
      readonly lcaCommitId: string | null;
      readonly conflicts: readonly EcbtMergeConflict[];
      readonly candidateSnapshot: EcbtVcsSnapshot;
      readonly repo: EcbtRepositoryState;
    }>
  | Readonly<{
      readonly status: 'l1_gate_blocked';
      readonly lcaCommitId: string | null;
      readonly l1GateResult: EcbtL1GateResult;
      readonly candidateSnapshot: EcbtVcsSnapshot;
      readonly repo: EcbtRepositoryState;
    }>;

export interface EcbtBisectStep {
  readonly stepIndex: number;
  readonly commitId: string;
  readonly passed: boolean;
}

export type EcbtBisectResult =
  | Readonly<{
      readonly status: 'found';
      readonly firstBadCommitId: string;
      readonly firstBadCommit: EcbtCommit;
      readonly lastGoodCommitId: string;
      readonly stepsCount: number;
      readonly totalRangeCommits: number;
      readonly testedSteps: readonly EcbtBisectStep[];
    }>
  | Readonly<{
      readonly status: 'invalid_bounds';
      readonly reason: string;
      readonly testedSteps: readonly EcbtBisectStep[];
    }>;

export interface OpenSourceLineageWeightEntry {
  readonly originatorAccountId: string;
  readonly originatorDisplayName: string;
  readonly keySha256s: readonly string[];
  readonly licenses: readonly EcbtOpenSourceLicense[];
  readonly sourceChannels: readonly EcbtDependencySourceChannel[];
  readonly totalElementsAdopted: number;
  readonly weightUnits: number;
  readonly effectiveMetaWeightUnits: number;
  readonly residuePenaltyApplied: boolean;
  readonly shareRatioPct: number;
}

export interface OpenSourceLineageWeightOptions {
  readonly useMetaComplexityFairness?: boolean;
}

export interface OpenSourceLineageWeightReport {
  readonly eligibleDependenciesCount: number;
  readonly rejectedDependenciesCount: number;
  readonly totalWeightUnits: number;
  readonly entries: readonly OpenSourceLineageWeightEntry[];
}

export interface EcbtDagIntegrityReport {
  readonly ok: boolean;
  readonly verifiedCommitCount: number;
  readonly errors: readonly string[];
}

const VALID_REF_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,127}$/;
const ALLOWED_LICENSES_SET: ReadonlySet<string> = new Set(ALLOWED_OPEN_SOURCE_KEY_LICENSES);
const ALLOWED_CHANNELS_SET: ReadonlySet<string> = new Set(ALLOWED_OPEN_SOURCE_CHANNELS);

const EPSG_MIN = 1024;
const EPSG_MAX = 99999;
const MAX_XY_METERS = 100_000_000;
const MIN_Z_METERS = -15_000;
const MAX_Z_METERS = 10_000;
const DEFAULT_MASS_REL_TOL = 0.001;

function compareAscii(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function deepCloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function assertValidRefName(name: string, label: string): string {
  const trimmed = name.trim();
  if (
    !VALID_REF_NAME_RE.test(trimmed) ||
    trimmed.includes('..') ||
    trimmed.endsWith('/') ||
    trimmed.endsWith('.lock') ||
    trimmed.includes('//')
  ) {
    throw new Error(`INVALID_${label.toUpperCase()}_NAME: "${name}" is not a valid Git ref name.`);
  }
  return trimmed;
}

function assertValidAuthor(author: EcbtCommitAuthor): EcbtCommitAuthor {
  const id = author.id.trim();
  const name = author.name.trim();
  if (id.length === 0 || name.length === 0) {
    throw new Error('INVALID_COMMIT_AUTHOR: author id and name are required.');
  }
  return Object.freeze({
    id,
    name,
    ...(author.role !== undefined ? { role: author.role } : {}),
  });
}

function normalizeSnapshot(snapshot: EcbtVcsSnapshot): EcbtVcsSnapshot {
  const cloned = deepCloneJson(snapshot);
  const elements = [...cloned.elements].sort((a, b) => compareAscii(a.id, b.id));
  const observations = [...cloned.observations].sort((a, b) => compareAscii(a.id, b.id));
  const layers = [...cloned.layers].sort((a, b) => compareAscii(a.id, b.id));
  const presets = [...cloned.presets].sort((a, b) => compareAscii(a.id, b.id));
  const ecbtDependencies = [...cloned.ecbtDependencies].sort((a, b) =>
    compareAscii(a.keySha256, b.keySha256),
  );
  const conditions =
    cloned.conditions !== undefined
      ? [...cloned.conditions].sort((a, b) => compareAscii(a.id, b.id))
      : undefined;
  const massBalances =
    cloned.massBalances !== undefined
      ? [...cloned.massBalances].sort((a, b) => compareAscii(a.id, b.id))
      : undefined;

  return Object.freeze({
    projectId: cloned.projectId,
    title: cloned.title,
    vertical: cloned.vertical,
    crsEpsg: cloned.crsEpsg,
    updatedAtIso: cloned.updatedAtIso,
    elements: Object.freeze(elements),
    observations: Object.freeze(observations),
    ...(conditions !== undefined ? { conditions: Object.freeze(conditions) } : {}),
    layers: Object.freeze(layers),
    presets: Object.freeze(presets),
    ecbtDependencies: Object.freeze(ecbtDependencies),
    ...(massBalances !== undefined ? { massBalances: Object.freeze(massBalances) } : {}),
  });
}

function canonicalEqual(a: unknown, b: unknown): boolean {
  return canonicalizeJsonDeterministic(a) === canonicalizeJsonDeterministic(b);
}

/**
 * Built-in L1 Physical Integrity Gate executed before finalizing any merge,
 * cherry-pick, revert, squash, or gated commit. Rejects negative/non-finite
 * concentrations, invalid CRS/coordinates/dimensions, and mass-conservation breaches.
 */
export function evaluateEcbtVcsL1Gate(snapshot: EcbtVcsSnapshot): EcbtL1GateResult {
  const violations: EcbtL1GateViolation[] = [];

  if (!Number.isInteger(snapshot.crsEpsg) || snapshot.crsEpsg < EPSG_MIN || snapshot.crsEpsg > EPSG_MAX) {
    violations.push(
      Object.freeze({
        code: 'L1_INVALID_EPSG',
        entityId: snapshot.projectId,
        field: 'crsEpsg',
        message: `CRS EPSG:${String(snapshot.crsEpsg)} fora da faixa válida [${EPSG_MIN}, ${EPSG_MAX}].`,
      }),
    );
  }

  for (const el of snapshot.elements) {
    const { x, y, z } = el.position;
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(z) ||
      Math.abs(x) > MAX_XY_METERS ||
      Math.abs(y) > MAX_XY_METERS ||
      z < MIN_Z_METERS ||
      z > MAX_Z_METERS
    ) {
      violations.push(
        Object.freeze({
          code: 'L1_INVALID_COORDINATES',
          entityId: el.id,
          field: 'position',
          message: `Coordenadas 3D inválidas no elemento "${el.id}" (${String(x)}, ${String(y)}, ${String(z)}).`,
        }),
      );
    }

    const { width, depth, height } = el.dimensions;
    if (
      !Number.isFinite(width) ||
      !Number.isFinite(depth) ||
      !Number.isFinite(height) ||
      width < 0 ||
      depth < 0 ||
      height < 0
    ) {
      violations.push(
        Object.freeze({
          code: 'L1_INVALID_DIMENSIONS',
          entityId: el.id,
          field: 'dimensions',
          message: `Dimensões físicas inválidas no elemento "${el.id}".`,
        }),
      );
    }
  }

  for (const obs of snapshot.observations) {
    if (!Number.isFinite(obs.concentration)) {
      violations.push(
        Object.freeze({
          code: 'L1_NON_FINITE_CONCENTRATION',
          entityId: obs.id,
          field: 'concentration',
          message: `Concentração não finita na observação "${obs.id}".`,
        }),
      );
    } else if (obs.concentration < 0) {
      violations.push(
        Object.freeze({
          code: 'L1_NEGATIVE_CONCENTRATION',
          entityId: obs.id,
          field: 'concentration',
          message: `Concentração negativa (${String(obs.concentration)} ${obs.unit}) bloqueada na observação "${obs.id}".`,
        }),
      );
    }
  }

  if (snapshot.massBalances !== undefined) {
    for (const mb of snapshot.massBalances) {
      const terms = [mb.initialKg, mb.inflowKg, mb.outflowKg, mb.decayKg, mb.finalKg];
      const tol = mb.relativeTolerance ?? DEFAULT_MASS_REL_TOL;
      const allFinite = terms.every((t) => Number.isFinite(t)) && Number.isFinite(tol) && tol >= 0;
      if (!allFinite || mb.initialKg < 0 || mb.finalKg < 0) {
        violations.push(
          Object.freeze({
            code: 'L1_MASS_CONSERVATION_VIOLATED',
            entityId: mb.id,
            field: 'massBalances',
            message: `Termos inválidos ou estoques negativos no balanço de massa "${mb.id}".`,
          }),
        );
        continue;
      }
      const expectedFinal = mb.initialKg + mb.inflowKg - mb.outflowKg - mb.decayKg;
      const residual = Math.abs(expectedFinal - mb.finalKg);
      const scale = Math.max(
        1,
        Math.abs(mb.initialKg),
        Math.abs(mb.inflowKg),
        Math.abs(mb.outflowKg),
        Math.abs(mb.decayKg),
        Math.abs(mb.finalKg),
      );
      if (residual > tol * scale + 1e-12) {
        violations.push(
          Object.freeze({
            code: 'L1_MASS_CONSERVATION_VIOLATED',
            entityId: mb.id,
            field: 'massBalances',
            message: `Violação de conservação de massa em "${mb.id}": resíduo ${residual.toFixed(4)} kg excede tolerância.`,
          }),
        );
      }
    }
  }

  return Object.freeze({
    ok: violations.length === 0,
    violations: Object.freeze(violations),
  });
}

function runCombinedL1Gate(
  snapshot: EcbtVcsSnapshot,
  customGate?: EcbtL1GateChecker,
): EcbtL1GateResult {
  const builtin = evaluateEcbtVcsL1Gate(snapshot);
  if (customGate === undefined) {
    return builtin;
  }
  const custom = customGate(snapshot);
  const combined = [...builtin.violations, ...custom.violations];
  return Object.freeze({
    ok: builtin.ok && custom.ok && combined.length === 0,
    violations: Object.freeze(combined),
  });
}

async function buildCommitObject(params: {
  readonly snapshot: EcbtVcsSnapshot;
  readonly parentIds: readonly string[];
  readonly author: EcbtCommitAuthor;
  readonly timestampIso: string;
  readonly message: string;
  readonly kind: EcbtCommitKind;
  readonly metadata?: Readonly<Record<string, string | number | boolean>>;
}): Promise<EcbtCommit> {
  const normalizedSnapshot = normalizeSnapshot(params.snapshot);
  const safeAuthor = assertValidAuthor(params.author);
  const trimmedMessage = params.message.trim();
  if (trimmedMessage.length === 0) {
    throw new Error('EMPTY_COMMIT_MESSAGE: commit message must be non-empty.');
  }
  const trimmedTimestamp = params.timestampIso.trim();
  if (trimmedTimestamp.length === 0) {
    throw new Error('INVALID_COMMIT_TIMESTAMP: timestampIso must be non-empty.');
  }

  const treeSha256 = await sha256HexFromCanonicalJson(normalizedSnapshot);
  const parentIdsFrozen = Object.freeze([...params.parentIds]);
  const dependenciesFrozen = normalizedSnapshot.ecbtDependencies;

  const commitId = await sha256HexFromCanonicalJson({
    domain: 'ecbt.git-commit/v1',
    treeSha256,
    parentIds: parentIdsFrozen,
    author: safeAuthor,
    timestampIso: trimmedTimestamp,
    message: trimmedMessage,
    dependencies: dependenciesFrozen,
  });

  return Object.freeze({
    commitId,
    treeSha256,
    parentIds: parentIdsFrozen,
    author: safeAuthor,
    timestampIso: trimmedTimestamp,
    message: trimmedMessage,
    dependencies: dependenciesFrozen,
    snapshot: normalizedSnapshot,
    kind: params.kind,
    ...(params.metadata !== undefined ? { metadata: Object.freeze({ ...params.metadata }) } : {}),
  });
}

export async function initEcbtRepo(params: {
  readonly repoId?: string;
  readonly initialBranch?: string;
  readonly initialSnapshot: EcbtVcsSnapshot;
  readonly author: EcbtCommitAuthor;
  readonly message?: string;
  readonly timestampIso: string;
  readonly l1GateCheck?: EcbtL1GateChecker;
}): Promise<EcbtRepositoryState> {
  const branchName = assertValidRefName(params.initialBranch ?? DEFAULT_ECBT_MAIN_BRANCH, 'branch');
  const normalizedSnapshot = normalizeSnapshot(params.initialSnapshot);

  if (params.l1GateCheck !== undefined) {
    const gate = runCombinedL1Gate(normalizedSnapshot, params.l1GateCheck);
    if (!gate.ok) {
      throw new Error(
        `L1_GATE_BLOCKED_INIT: ${gate.violations.map((v) => `${v.code}:${v.entityId}`).join(', ')}`,
      );
    }
  }

  const rootCommit = await buildCommitObject({
    snapshot: normalizedSnapshot,
    parentIds: [],
    author: params.author,
    timestampIso: params.timestampIso,
    message: params.message ?? 'Initial .ecbt repository commit',
    kind: 'initial',
  });

  const repoId = (params.repoId ?? '').trim() || `repo-${normalizedSnapshot.projectId}`;

  return Object.freeze({
    schemaVersion: ECBT_GIT_VCS_SCHEMA_VERSION,
    repoId,
    headBranch: branchName,
    branches: Object.freeze({ [branchName]: rootCommit.commitId }),
    commits: Object.freeze({ [rootCommit.commitId]: rootCommit }),
    tags: Object.freeze({}),
    stashStack: Object.freeze([]),
    workingTree: rootCommit.snapshot,
  });
}

export async function commitEcbtSnapshot(
  repo: EcbtRepositoryState,
  params: {
    readonly snapshot: EcbtVcsSnapshot;
    readonly author: EcbtCommitAuthor;
    readonly message: string;
    readonly timestampIso: string;
    readonly extraParentIds?: readonly string[];
    readonly kind?: EcbtCommitKind;
    readonly metadata?: Readonly<Record<string, string | number | boolean>>;
    readonly l1GateCheck?: EcbtL1GateChecker;
  },
): Promise<{ readonly repo: EcbtRepositoryState; readonly commit: EcbtCommit }> {
  if (repo.pendingMerge !== undefined) {
    throw new Error('PENDING_MERGE_ACTIVE: resolve merge conflicts before creating a standard commit.');
  }
  const headCommitId = repo.branches[repo.headBranch];
  if (headCommitId === undefined) {
    throw new Error(`DETACHED_OR_UNKNOWN_BRANCH: "${repo.headBranch}" not found.`);
  }

  const normalizedSnapshot = normalizeSnapshot(params.snapshot);
  if (params.l1GateCheck !== undefined) {
    const gate = runCombinedL1Gate(normalizedSnapshot, params.l1GateCheck);
    if (!gate.ok) {
      throw new Error(
        `L1_GATE_BLOCKED_COMMIT: ${gate.violations.map((v) => `${v.code}:${v.entityId}`).join(', ')}`,
      );
    }
  }

  const parentIds: string[] = [headCommitId];
  if (params.extraParentIds !== undefined) {
    for (const extra of params.extraParentIds) {
      if (repo.commits[extra] === undefined) {
        throw new Error(`UNKNOWN_PARENT_COMMIT: "${extra}" does not exist in repository DAG.`);
      }
      if (!parentIds.includes(extra)) {
        parentIds.push(extra);
      }
    }
  }

  const commit = await buildCommitObject({
    snapshot: normalizedSnapshot,
    parentIds,
    author: params.author,
    timestampIso: params.timestampIso,
    message: params.message,
    kind: params.kind ?? (parentIds.length > 1 ? 'merge' : 'standard'),
    ...(params.metadata !== undefined ? { metadata: params.metadata } : {}),
  });

  const nextRepo: EcbtRepositoryState = Object.freeze({
    schemaVersion: repo.schemaVersion,
    repoId: repo.repoId,
    headBranch: repo.headBranch,
    branches: Object.freeze({
      ...repo.branches,
      [repo.headBranch]: commit.commitId,
    }),
    commits: Object.freeze({
      ...repo.commits,
      [commit.commitId]: commit,
    }),
    tags: repo.tags,
    stashStack: repo.stashStack,
    workingTree: commit.snapshot,
  });

  return Object.freeze({ repo: nextRepo, commit });
}

export async function verifyCommitDagIntegrity(
  repo: EcbtRepositoryState,
): Promise<EcbtDagIntegrityReport> {
  const errors: string[] = [];
  const commitIds = Object.keys(repo.commits).sort(compareAscii);

  for (const id of commitIds) {
    const commit = repo.commits[id];
    if (commit === undefined) continue;
    const expectedTree = await sha256HexFromCanonicalJson(commit.snapshot);
    if (expectedTree !== commit.treeSha256) {
      errors.push(`TREE_SHA_MISMATCH:${id}`);
    }
    const expectedCommitId = await sha256HexFromCanonicalJson({
      domain: 'ecbt.git-commit/v1',
      treeSha256: commit.treeSha256,
      parentIds: commit.parentIds,
      author: commit.author,
      timestampIso: commit.timestampIso,
      message: commit.message,
      dependencies: commit.dependencies,
    });
    if (expectedCommitId !== commit.commitId || commit.commitId !== id) {
      errors.push(`COMMIT_ID_MISMATCH:${id}`);
    }
    for (const parentId of commit.parentIds) {
      if (repo.commits[parentId] === undefined) {
        errors.push(`MISSING_PARENT:${id}->${parentId}`);
      }
    }
  }

  // Acyclicity check via 3-color DFS
  const color = new Map<string, 0 | 1 | 2>();
  const visit = (cid: string): void => {
    const c = color.get(cid) ?? 0;
    if (c === 1) {
      errors.push(`CYCLE_DETECTED:${cid}`);
      return;
    }
    if (c === 2) return;
    color.set(cid, 1);
    const node = repo.commits[cid];
    if (node !== undefined) {
      for (const p of node.parentIds) {
        visit(p);
      }
    }
    color.set(cid, 2);
  };
  for (const cid of commitIds) {
    visit(cid);
  }

  return Object.freeze({
    ok: errors.length === 0,
    verifiedCommitCount: commitIds.length,
    errors: Object.freeze(errors),
  });
}

export function createBranch(
  repo: EcbtRepositoryState,
  branchName: string,
  fromCommitId?: string,
): EcbtRepositoryState {
  const safeName = assertValidRefName(branchName, 'branch');
  if (repo.branches[safeName] !== undefined) {
    throw new Error(`BRANCH_ALREADY_EXISTS: branch "${safeName}" already exists.`);
  }
  const baseCommitId = fromCommitId ?? repo.branches[repo.headBranch];
  if (baseCommitId === undefined || repo.commits[baseCommitId] === undefined) {
    throw new Error(`UNKNOWN_BASE_COMMIT: commit "${String(baseCommitId)}" not found.`);
  }

  return Object.freeze({
    ...repo,
    branches: Object.freeze({
      ...repo.branches,
      [safeName]: baseCommitId,
    }),
  });
}

export function checkoutBranch(
  repo: EcbtRepositoryState,
  branchName: string,
): EcbtRepositoryState {
  if (repo.pendingMerge !== undefined) {
    throw new Error('PENDING_MERGE_ACTIVE: resolve or abort pending merge before switching branches.');
  }
  const safeName = assertValidRefName(branchName, 'branch');
  const headCommitId = repo.branches[safeName];
  if (headCommitId === undefined) {
    throw new Error(`BRANCH_NOT_FOUND: branch "${safeName}" does not exist.`);
  }
  const commit = repo.commits[headCommitId];
  if (commit === undefined) {
    throw new Error(`CORRUPT_BRANCH_HEAD: commit "${headCommitId}" missing from DAG.`);
  }

  return Object.freeze({
    schemaVersion: repo.schemaVersion,
    repoId: repo.repoId,
    headBranch: safeName,
    branches: repo.branches,
    commits: repo.commits,
    tags: repo.tags,
    stashStack: repo.stashStack,
    workingTree: commit.snapshot,
  });
}

export function listBranches(repo: EcbtRepositoryState): readonly EcbtBranchInfo[] {
  const names = Object.keys(repo.branches).sort(compareAscii);
  const infos: EcbtBranchInfo[] = [];
  for (const name of names) {
    const headCommitId = repo.branches[name];
    if (headCommitId === undefined) continue;
    const headCommit = repo.commits[headCommitId];
    infos.push(
      Object.freeze({
        name,
        headCommitId,
        isHead: name === repo.headBranch,
        latestMessage: headCommit?.message ?? '',
        latestTimestampIso: headCommit?.timestampIso ?? '',
      }),
    );
  }
  return Object.freeze(infos);
}

export function deleteBranch(
  repo: EcbtRepositoryState,
  branchName: string,
  options?: { readonly force?: boolean },
): EcbtRepositoryState {
  const safeName = assertValidRefName(branchName, 'branch');
  if (safeName === repo.headBranch) {
    throw new Error(`CANNOT_DELETE_HEAD_BRANCH: checkout another branch before deleting "${safeName}".`);
  }
  if (safeName === DEFAULT_ECBT_MAIN_BRANCH && options?.force !== true) {
    throw new Error('CANNOT_DELETE_MAIN_BRANCH: main branch deletion requires force=true.');
  }
  if (repo.branches[safeName] === undefined) {
    throw new Error(`BRANCH_NOT_FOUND: branch "${safeName}" does not exist.`);
  }

  const nextBranches: Record<string, string> = {};
  for (const [k, v] of Object.entries(repo.branches)) {
    if (k !== safeName) {
      nextBranches[k] = v;
    }
  }

  return Object.freeze({
    ...repo,
    branches: Object.freeze(nextBranches),
  });
}

function collectAncestorDistances(
  repo: EcbtRepositoryState,
  startCommitId: string,
): ReadonlyMap<string, number> {
  const dist = new Map<string, number>();
  const queue: { readonly id: string; readonly d: number }[] = [{ id: startCommitId, d: 0 }];
  dist.set(startCommitId, 0);

  let headIdx = 0;
  while (headIdx < queue.length) {
    const current = queue[headIdx];
    headIdx += 1;
    if (current === undefined) break;
    const commit = repo.commits[current.id];
    if (commit === undefined) continue;
    for (const parentId of commit.parentIds) {
      const nextDist = current.d + 1;
      const existing = dist.get(parentId);
      if (existing === undefined || nextDist < existing) {
        dist.set(parentId, nextDist);
        queue.push({ id: parentId, d: nextDist });
      }
    }
  }
  return dist;
}

export function findLowestCommonAncestor(
  repo: EcbtRepositoryState,
  commitIdA: string,
  commitIdB: string,
): string | null {
  if (repo.commits[commitIdA] === undefined || repo.commits[commitIdB] === undefined) {
    return null;
  }
  if (commitIdA === commitIdB) {
    return commitIdA;
  }

  const distA = collectAncestorDistances(repo, commitIdA);
  const distB = collectAncestorDistances(repo, commitIdB);

  const common: string[] = [];
  for (const cid of distA.keys()) {
    if (distB.has(cid)) {
      common.push(cid);
    }
  }
  if (common.length === 0) {
    return null;
  }

  // Filter out common ancestors that are strict ancestors of another common ancestor (true DAG merge-base)
  const dominated = new Set<string>();
  for (const candidate of common) {
    const ancestorsOfCandidate = collectAncestorDistances(repo, candidate);
    for (const other of common) {
      if (other !== candidate && ancestorsOfCandidate.has(other)) {
        dominated.add(other);
      }
    }
  }

  const maximal = common.filter((cid) => !dominated.has(cid));
  const pool = maximal.length > 0 ? maximal : common;
  pool.sort((left, right) => {
    const scoreLeft = (distA.get(left) ?? Number.MAX_SAFE_INTEGER) + (distB.get(left) ?? Number.MAX_SAFE_INTEGER);
    const scoreRight = (distA.get(right) ?? Number.MAX_SAFE_INTEGER) + (distB.get(right) ?? Number.MAX_SAFE_INTEGER);
    if (scoreLeft !== scoreRight) return scoreLeft - scoreRight;
    return compareAscii(left, right);
  });

  return pool[0] ?? null;
}

function getEntityId<T extends object>(item: T, collection: EcbtEntityCollectionName): string {
  const rec = item as Readonly<Record<string, unknown>>;
  if (collection === 'ecbtDependencies') {
    return String(rec['keySha256'] ?? '');
  }
  return String(rec['id'] ?? '');
}

function indexCollection<T extends object>(
  items: readonly T[],
  collection: EcbtEntityCollectionName,
): ReadonlyMap<string, T> {
  const map = new Map<string, T>();
  for (const item of items) {
    map.set(getEntityId(item, collection), item);
  }
  return map;
}

function mergeEntityCollection<T extends object>(params: {
  readonly collection: EcbtEntityCollectionName;
  readonly baseItems: readonly T[];
  readonly oursItems: readonly T[];
  readonly theirsItems: readonly T[];
  readonly conflictsOut: EcbtMergeConflict[];
}): readonly T[] {
  const baseMap = indexCollection(params.baseItems, params.collection);
  const oursMap = indexCollection(params.oursItems, params.collection);
  const theirsMap = indexCollection(params.theirsItems, params.collection);

  const allIds = new Set<string>();
  for (const k of baseMap.keys()) allIds.add(k);
  for (const k of oursMap.keys()) allIds.add(k);
  for (const k of theirsMap.keys()) allIds.add(k);

  const sortedIds = [...allIds].sort(compareAscii);
  const merged: T[] = [];

  for (const entityId of sortedIds) {
    const baseItem = baseMap.get(entityId);
    const oursItem = oursMap.get(entityId);
    const theirsItem = theirsMap.get(entityId);

    if (canonicalEqual(oursItem, theirsItem)) {
      if (oursItem !== undefined) {
        merged.push(deepCloneJson(oursItem));
      }
      continue;
    }

    if (canonicalEqual(oursItem, baseItem)) {
      if (theirsItem !== undefined) {
        merged.push(deepCloneJson(theirsItem));
      }
      continue;
    }

    if (canonicalEqual(theirsItem, baseItem)) {
      if (oursItem !== undefined) {
        merged.push(deepCloneJson(oursItem));
      }
      continue;
    }

    // Both sides modified/added/deleted differently
    if (oursItem === undefined || theirsItem === undefined || baseItem === undefined) {
      params.conflictsOut.push(
        Object.freeze({
          conflictId: `${params.collection}:${entityId}:*`,
          entityType: params.collection,
          entityId,
          field: '*',
          base: baseItem !== undefined ? deepCloneJson(baseItem) : null,
          ours: oursItem !== undefined ? deepCloneJson(oursItem) : null,
          theirs: theirsItem !== undefined ? deepCloneJson(theirsItem) : null,
        }),
      );
      if (oursItem !== undefined) {
        merged.push(deepCloneJson(oursItem));
      } else if (theirsItem !== undefined) {
        merged.push(deepCloneJson(theirsItem));
      }
      continue;
    }

    // Field-level 3-way merge when both sides modified the same existing entity
    const baseRec = baseItem as Readonly<Record<string, unknown>>;
    const oursRec = oursItem as Readonly<Record<string, unknown>>;
    const theirsRec = theirsItem as Readonly<Record<string, unknown>>;

    const fieldSet = new Set<string>([
      ...Object.keys(baseRec),
      ...Object.keys(oursRec),
      ...Object.keys(theirsRec),
    ]);
    const sortedFields = [...fieldSet].sort(compareAscii);
    const mergedRec: Record<string, unknown> = {};

    for (const field of sortedFields) {
      const bVal = baseRec[field];
      const oVal = oursRec[field];
      const tVal = theirsRec[field];

      if (canonicalEqual(oVal, tVal)) {
        if (oVal !== undefined) mergedRec[field] = deepCloneJson(oVal);
      } else if (canonicalEqual(oVal, bVal)) {
        if (tVal !== undefined) mergedRec[field] = deepCloneJson(tVal);
      } else if (canonicalEqual(tVal, bVal)) {
        if (oVal !== undefined) mergedRec[field] = deepCloneJson(oVal);
      } else {
        params.conflictsOut.push(
          Object.freeze({
            conflictId: `${params.collection}:${entityId}:${field}`,
            entityType: params.collection,
            entityId,
            field,
            base: bVal !== undefined ? deepCloneJson(bVal) : null,
            ours: oVal !== undefined ? deepCloneJson(oVal) : null,
            theirs: tVal !== undefined ? deepCloneJson(tVal) : null,
          }),
        );
        // Placeholder keeps ours until resolution is applied
        if (oVal !== undefined) mergedRec[field] = deepCloneJson(oVal);
      }
    }

    merged.push(mergedRec as T);
  }

  return Object.freeze(merged);
}

function mergeScalarField<T>(
  field: string,
  projectId: string,
  baseVal: T,
  oursVal: T,
  theirsVal: T,
  conflictsOut: EcbtMergeConflict[],
): T {
  if (canonicalEqual(oursVal, theirsVal)) return oursVal;
  if (canonicalEqual(oursVal, baseVal)) return theirsVal;
  if (canonicalEqual(theirsVal, baseVal)) return oursVal;
  conflictsOut.push(
    Object.freeze({
      conflictId: `project:${projectId}:${field}`,
      entityType: 'project',
      entityId: projectId,
      field,
      base: baseVal,
      ours: oursVal,
      theirs: theirsVal,
    }),
  );
  return oursVal;
}

function performThreeWaySnapshotMerge(
  base: EcbtVcsSnapshot,
  ours: EcbtVcsSnapshot,
  theirs: EcbtVcsSnapshot,
  mergedTimestampIso: string,
): { readonly candidateSnapshot: EcbtVcsSnapshot; readonly conflicts: readonly EcbtMergeConflict[] } {
  const conflicts: EcbtMergeConflict[] = [];

  const title = mergeScalarField('title', ours.projectId, base.title, ours.title, theirs.title, conflicts);
  const crsEpsg = mergeScalarField('crsEpsg', ours.projectId, base.crsEpsg, ours.crsEpsg, theirs.crsEpsg, conflicts);

  const elements = mergeEntityCollection({
    collection: 'elements',
    baseItems: base.elements,
    oursItems: ours.elements,
    theirsItems: theirs.elements,
    conflictsOut: conflicts,
  });

  const observations = mergeEntityCollection({
    collection: 'observations',
    baseItems: base.observations,
    oursItems: ours.observations,
    theirsItems: theirs.observations,
    conflictsOut: conflicts,
  });

  const layers = mergeEntityCollection({
    collection: 'layers',
    baseItems: base.layers,
    oursItems: ours.layers,
    theirsItems: theirs.layers,
    conflictsOut: conflicts,
  });

  const presets = mergeEntityCollection({
    collection: 'presets',
    baseItems: base.presets,
    oursItems: ours.presets,
    theirsItems: theirs.presets,
    conflictsOut: conflicts,
  });

  const ecbtDependencies = mergeEntityCollection({
    collection: 'ecbtDependencies',
    baseItems: base.ecbtDependencies,
    oursItems: ours.ecbtDependencies,
    theirsItems: theirs.ecbtDependencies,
    conflictsOut: conflicts,
  });

  // Merge massBalances deterministically by id
  const massBalanceMap = new Map<string, EcbtMassBalanceCheckInput>();
  for (const item of ours.massBalances ?? []) massBalanceMap.set(item.id, deepCloneJson(item));
  const baseMbMap = new Map<string, EcbtMassBalanceCheckInput>();
  for (const item of base.massBalances ?? []) baseMbMap.set(item.id, item);
  for (const item of theirs.massBalances ?? []) {
    const bItem = baseMbMap.get(item.id);
    const oItem = massBalanceMap.get(item.id);
    if (canonicalEqual(oItem, bItem)) {
      massBalanceMap.set(item.id, deepCloneJson(item));
    }
  }
  const mergedMassBalances = [...massBalanceMap.values()].sort((a, b) => compareAscii(a.id, b.id));

  const conditionsMap = new Map<string, LicenseConditionItem>();
  for (const item of ours.conditions ?? []) conditionsMap.set(item.id, deepCloneJson(item));
  const baseCondMap = new Map<string, LicenseConditionItem>();
  for (const item of base.conditions ?? []) baseCondMap.set(item.id, item);
  for (const item of theirs.conditions ?? []) {
    const bItem = baseCondMap.get(item.id);
    const oItem = conditionsMap.get(item.id);
    if (canonicalEqual(oItem, bItem)) {
      conditionsMap.set(item.id, deepCloneJson(item));
    }
  }
  const mergedConditions = [...conditionsMap.values()].sort((a, b) => compareAscii(a.id, b.id));

  const candidateSnapshot = normalizeSnapshot({
    projectId: ours.projectId,
    title,
    vertical: ours.vertical,
    crsEpsg,
    updatedAtIso: mergedTimestampIso,
    elements,
    observations,
    ...(mergedConditions.length > 0 ? { conditions: mergedConditions } : {}),
    layers,
    presets,
    ecbtDependencies,
    ...(mergedMassBalances.length > 0 ? { massBalances: mergedMassBalances } : {}),
  });

  return Object.freeze({
    candidateSnapshot,
    conflicts: Object.freeze(conflicts),
  });
}

function emptyBaseSnapshotLike(template: EcbtVcsSnapshot): EcbtVcsSnapshot {
  return normalizeSnapshot({
    projectId: template.projectId,
    title: template.title,
    vertical: template.vertical,
    crsEpsg: template.crsEpsg,
    updatedAtIso: template.updatedAtIso,
    elements: [],
    observations: [],
    layers: [],
    presets: [],
    ecbtDependencies: [],
  });
}

export async function threeWayMergeEcbt(
  repo: EcbtRepositoryState,
  params: {
    readonly sourceBranch: string;
    readonly author: EcbtCommitAuthor;
    readonly message?: string;
    readonly timestampIso: string;
    readonly l1GateCheck?: EcbtL1GateChecker;
  },
): Promise<EcbtMergeOutcome> {
  if (repo.pendingMerge !== undefined) {
    throw new Error('PENDING_MERGE_ACTIVE: resolve existing conflicts before starting another merge.');
  }
  const sourceBranch = assertValidRefName(params.sourceBranch, 'branch');
  const oursCommitId = repo.branches[repo.headBranch];
  const theirsCommitId = repo.branches[sourceBranch];
  if (oursCommitId === undefined) {
    throw new Error(`HEAD_BRANCH_NOT_FOUND: "${repo.headBranch}".`);
  }
  if (theirsCommitId === undefined) {
    throw new Error(`SOURCE_BRANCH_NOT_FOUND: "${sourceBranch}".`);
  }

  const oursCommit = repo.commits[oursCommitId];
  const theirsCommit = repo.commits[theirsCommitId];
  if (oursCommit === undefined || theirsCommit === undefined) {
    throw new Error('CORRUPT_DAG: branch head commit missing.');
  }

  if (oursCommitId === theirsCommitId) {
    return Object.freeze({
      status: 'already_up_to_date',
      lcaCommitId: oursCommitId,
      repo,
    });
  }

  const lcaCommitId = findLowestCommonAncestor(repo, oursCommitId, theirsCommitId);
  const baseSnapshot =
    lcaCommitId !== null && repo.commits[lcaCommitId] !== undefined
      ? repo.commits[lcaCommitId].snapshot
      : emptyBaseSnapshotLike(oursCommit.snapshot);

  const { candidateSnapshot, conflicts } = performThreeWaySnapshotMerge(
    baseSnapshot,
    oursCommit.snapshot,
    theirsCommit.snapshot,
    params.timestampIso,
  );

  const mergeParentIds = Object.freeze([oursCommitId, theirsCommitId]);

  if (conflicts.length > 0) {
    const pendingMerge: EcbtPendingMergeState = Object.freeze({
      mode: 'merge',
      sourceLabel: sourceBranch,
      oursCommitId,
      theirsCommitId,
      lcaCommitId,
      candidateSnapshot,
      conflicts,
      mergeParentIds,
    });
    const repoWithPending: EcbtRepositoryState = Object.freeze({
      ...repo,
      pendingMerge,
    });
    return Object.freeze({
      status: 'conflicts',
      lcaCommitId,
      conflicts,
      candidateSnapshot,
      repo: repoWithPending,
    });
  }

  const l1GateResult = runCombinedL1Gate(candidateSnapshot, params.l1GateCheck);
  if (!l1GateResult.ok) {
    return Object.freeze({
      status: 'l1_gate_blocked',
      lcaCommitId,
      l1GateResult,
      candidateSnapshot,
      repo,
    });
  }

  const mergeCommit = await buildCommitObject({
    snapshot: candidateSnapshot,
    parentIds: mergeParentIds,
    author: params.author,
    timestampIso: params.timestampIso,
    message: params.message ?? `Merge branch '${sourceBranch}' into '${repo.headBranch}'`,
    kind: 'merge',
    metadata: {
      sourceBranch,
      lcaCommitId: lcaCommitId ?? 'none',
    },
  });

  const nextRepo: EcbtRepositoryState = Object.freeze({
    schemaVersion: repo.schemaVersion,
    repoId: repo.repoId,
    headBranch: repo.headBranch,
    branches: Object.freeze({
      ...repo.branches,
      [repo.headBranch]: mergeCommit.commitId,
    }),
    commits: Object.freeze({
      ...repo.commits,
      [mergeCommit.commitId]: mergeCommit,
    }),
    tags: repo.tags,
    stashStack: repo.stashStack,
    workingTree: mergeCommit.snapshot,
  });

  return Object.freeze({
    status: 'merged',
    lcaCommitId,
    mergeCommit,
    l1GateResult,
    repo: nextRepo,
  });
}

function applyConflictResolutionToSnapshot(
  snapshot: EcbtVcsSnapshot,
  conflict: EcbtMergeConflict,
  resolution: EcbtConflictResolution,
): EcbtVcsSnapshot {
  const chosenValue =
    resolution.choice === 'ours'
      ? conflict.ours
      : resolution.choice === 'theirs'
        ? conflict.theirs
        : resolution.choice === 'base'
          ? conflict.base
          : resolution.customValue;

  const mutable = deepCloneJson(snapshot) as unknown as Record<string, unknown>;

  if (conflict.entityType === 'project') {
    mutable[conflict.field] = deepCloneJson(chosenValue);
    return normalizeSnapshot(mutable as unknown as EcbtVcsSnapshot);
  }

  const collectionKey = conflict.entityType;
  const currentList = (mutable[collectionKey] as Record<string, unknown>[]) ?? [];
  const idField = collectionKey === 'ecbtDependencies' ? 'keySha256' : 'id';
  const idx = currentList.findIndex((item) => String(item[idField] ?? '') === conflict.entityId);

  if (conflict.field === '*') {
    if (chosenValue === null || chosenValue === undefined) {
      if (idx >= 0) currentList.splice(idx, 1);
    } else if (idx >= 0) {
      currentList[idx] = deepCloneJson(chosenValue as Record<string, unknown>);
    } else {
      currentList.push(deepCloneJson(chosenValue as Record<string, unknown>));
    }
  } else if (idx >= 0) {
    const target = currentList[idx];
    if (target !== undefined) {
      if (chosenValue === undefined) {
        delete target[conflict.field];
      } else {
        target[conflict.field] = deepCloneJson(chosenValue);
      }
    }
  }

  mutable[collectionKey] = currentList;
  return normalizeSnapshot(mutable as unknown as EcbtVcsSnapshot);
}

export async function resolveMergeConflicts(
  repo: EcbtRepositoryState,
  params: {
    readonly resolutions: readonly EcbtConflictResolution[];
    readonly author: EcbtCommitAuthor;
    readonly message?: string;
    readonly timestampIso: string;
    readonly l1GateCheck?: EcbtL1GateChecker;
  },
): Promise<EcbtMergeOutcome> {
  const pending = repo.pendingMerge;
  if (pending === undefined) {
    throw new Error('NO_PENDING_MERGE: repository has no unresolved merge conflicts.');
  }

  const resMap = new Map<string, EcbtConflictResolution>();
  for (const r of params.resolutions) {
    resMap.set(r.conflictId, r);
  }

  let resolvedSnapshot = pending.candidateSnapshot;
  const unresolved: EcbtMergeConflict[] = [];

  for (const conflict of pending.conflicts) {
    const res = resMap.get(conflict.conflictId);
    if (res === undefined) {
      unresolved.push(conflict);
      continue;
    }
    resolvedSnapshot = applyConflictResolutionToSnapshot(resolvedSnapshot, conflict, res);
  }

  if (unresolved.length > 0) {
    return Object.freeze({
      status: 'conflicts',
      lcaCommitId: pending.lcaCommitId,
      conflicts: Object.freeze(unresolved),
      candidateSnapshot: resolvedSnapshot,
      repo,
    });
  }

  // Mandatory L1 Physical Integrity Gate before completing merge!
  const l1GateResult = runCombinedL1Gate(resolvedSnapshot, params.l1GateCheck);
  if (!l1GateResult.ok) {
    return Object.freeze({
      status: 'l1_gate_blocked',
      lcaCommitId: pending.lcaCommitId,
      l1GateResult,
      candidateSnapshot: resolvedSnapshot,
      repo,
    });
  }

  const commitKind: EcbtCommitKind =
    pending.mode === 'cherry_pick'
      ? 'cherry_pick'
      : pending.mode === 'revert'
        ? 'revert'
        : 'merge';

  const mergeCommit = await buildCommitObject({
    snapshot: resolvedSnapshot,
    parentIds: pending.mergeParentIds,
    author: params.author,
    timestampIso: params.timestampIso,
    message:
      params.message ??
      `Resolved merge (${pending.mode}) of '${pending.sourceLabel}' into '${repo.headBranch}'`,
    kind: commitKind,
    metadata: {
      resolvedConflictsCount: pending.conflicts.length,
      sourceLabel: pending.sourceLabel,
    },
  });

  const nextRepo: EcbtRepositoryState = Object.freeze({
    schemaVersion: repo.schemaVersion,
    repoId: repo.repoId,
    headBranch: repo.headBranch,
    branches: Object.freeze({
      ...repo.branches,
      [repo.headBranch]: mergeCommit.commitId,
    }),
    commits: Object.freeze({
      ...repo.commits,
      [mergeCommit.commitId]: mergeCommit,
    }),
    tags: repo.tags,
    stashStack: repo.stashStack,
    workingTree: mergeCommit.snapshot,
  });

  return Object.freeze({
    status: 'merged',
    lcaCommitId: pending.lcaCommitId,
    mergeCommit,
    l1GateResult,
    repo: nextRepo,
  });
}

function resolveRefToCommitId(repo: EcbtRepositoryState, branchOrCommitId?: string): string {
  if (branchOrCommitId === undefined) {
    const headId = repo.branches[repo.headBranch];
    if (headId === undefined) {
      throw new Error(`HEAD_BRANCH_NOT_FOUND: "${repo.headBranch}".`);
    }
    return headId;
  }
  const byBranch = repo.branches[branchOrCommitId];
  if (byBranch !== undefined) return byBranch;
  const byTag = repo.tags[branchOrCommitId];
  if (byTag !== undefined) return byTag.commitId;
  if (repo.commits[branchOrCommitId] !== undefined) return branchOrCommitId;
  throw new Error(`UNKNOWN_REF: "${branchOrCommitId}" not found as branch, tag, or commitId.`);
}

export function getCommitLog(
  repo: EcbtRepositoryState,
  options?: { readonly branchOrCommitId?: string; readonly maxCount?: number },
): readonly EcbtCommit[] {
  const startId = resolveRefToCommitId(repo, options?.branchOrCommitId);
  const visited = new Set<string>();
  const collected: EcbtCommit[] = [];

  const queue: string[] = [startId];
  visited.add(startId);
  let idx = 0;
  while (idx < queue.length) {
    const cid = queue[idx];
    idx += 1;
    if (cid === undefined) break;
    const commit = repo.commits[cid];
    if (commit === undefined) continue;
    collected.push(commit);
    for (const parentId of commit.parentIds) {
      if (!visited.has(parentId)) {
        visited.add(parentId);
        queue.push(parentId);
      }
    }
  }

  // Deterministic topological-respecting sort (newest timestamp first, tie-break commitId)
  collected.sort((a, b) => {
    if (a.commitId === startId) return -1;
    if (b.commitId === startId) return 1;
    const cmpTime = compareAscii(b.timestampIso, a.timestampIso);
    if (cmpTime !== 0) return cmpTime;
    return compareAscii(a.commitId, b.commitId);
  });

  const limit = options?.maxCount;
  if (limit !== undefined && limit >= 0 && collected.length > limit) {
    return Object.freeze(collected.slice(0, limit));
  }
  return Object.freeze(collected);
}

function getEntityFromSnapshot(
  snapshot: EcbtVcsSnapshot,
  entityType: EcbtEntityCollectionName,
  entityId: string,
): unknown {
  if (entityType === 'elements') {
    return snapshot.elements.find((e) => e.id === entityId);
  }
  if (entityType === 'observations') {
    return snapshot.observations.find((o) => o.id === entityId);
  }
  if (entityType === 'layers') {
    return snapshot.layers.find((l) => l.id === entityId);
  }
  if (entityType === 'presets') {
    return snapshot.presets.find((p) => p.id === entityId);
  }
  return snapshot.ecbtDependencies.find((d) => d.keySha256 === entityId);
}

export function blameEcbtEntity(
  repo: EcbtRepositoryState,
  params: {
    readonly entityType: EcbtEntityCollectionName;
    readonly entityId: string;
    readonly branchOrCommitId?: string;
  },
): EcbtBlameEntry | null {
  const startId = resolveRefToCommitId(repo, params.branchOrCommitId);
  const startCommit = repo.commits[startId];
  if (startCommit === undefined) return null;

  const targetValue = getEntityFromSnapshot(startCommit.snapshot, params.entityType, params.entityId);
  if (targetValue === undefined) {
    return null;
  }

  // Walk DAG backwards along parents carrying identical entity value until finding the commit where it changed or was created
  let cursor: EcbtCommit = startCommit;
  const visited = new Set<string>([cursor.commitId]);

  while (true) {
    const matchingParent = cursor.parentIds
      .map((pid) => repo.commits[pid])
      .find((parent) => {
        if (parent === undefined || visited.has(parent.commitId)) return false;
        const parentVal = getEntityFromSnapshot(parent.snapshot, params.entityType, params.entityId);
        return parentVal !== undefined && canonicalEqual(parentVal, targetValue);
      });

    if (matchingParent !== undefined) {
      visited.add(matchingParent.commitId);
      cursor = matchingParent;
      continue;
    }

    const existedInAnyParent = cursor.parentIds.some((pid) => {
      const parent = repo.commits[pid];
      if (parent === undefined) return false;
      return getEntityFromSnapshot(parent.snapshot, params.entityType, params.entityId) !== undefined;
    });

    return Object.freeze({
      entityType: params.entityType,
      entityId: params.entityId,
      commitId: cursor.commitId,
      author: cursor.author,
      timestampIso: cursor.timestampIso,
      message: cursor.message,
      changeKind: existedInAnyParent ? 'modified' : 'created',
      entitySnapshot: deepCloneJson(targetValue),
    });
  }
}

export async function createEcbtTag(
  repo: EcbtRepositoryState,
  params: {
    readonly tagName: string;
    readonly commitId?: string;
    readonly tagger: EcbtCommitAuthor;
    readonly annotation: string;
    readonly timestampIso: string;
    readonly sealSha256?: string;
  },
): Promise<{ readonly repo: EcbtRepositoryState; readonly tag: EcbtTag }> {
  const safeName = assertValidRefName(params.tagName, 'tag');
  if (repo.tags[safeName] !== undefined) {
    throw new Error(`TAG_ALREADY_EXISTS: immutable tag "${safeName}" cannot be overwritten.`);
  }
  const targetCommitId = params.commitId ?? repo.branches[repo.headBranch];
  if (targetCommitId === undefined || repo.commits[targetCommitId] === undefined) {
    throw new Error(`UNKNOWN_TAG_COMMIT: commit "${String(targetCommitId)}" not found.`);
  }
  if (params.sealSha256 !== undefined && !isSha256Hex64(params.sealSha256)) {
    throw new Error('INVALID_SEAL_SHA256: ISO 14021 sealSha256 must be a valid 64-char lowercase hex SHA-256.');
  }

  const safeTagger = assertValidAuthor(params.tagger);
  const annotation = params.annotation.trim();
  const createdAtIso = params.timestampIso.trim();
  if (annotation.length === 0 || createdAtIso.length === 0) {
    throw new Error('INVALID_TAG_INPUT: annotation and timestampIso are required.');
  }

  const tagDigestSha256 = await sha256HexFromCanonicalJson({
    domain: 'ecbt.git-tag/v1',
    name: safeName,
    commitId: targetCommitId,
    tagger: safeTagger,
    createdAtIso,
    annotation,
    ...(params.sealSha256 !== undefined ? { sealSha256: params.sealSha256 } : {}),
  });

  const tag: EcbtTag = Object.freeze({
    name: safeName,
    commitId: targetCommitId,
    tagger: safeTagger,
    createdAtIso,
    annotation,
    ...(params.sealSha256 !== undefined ? { sealSha256: params.sealSha256 } : {}),
    tagDigestSha256,
  });

  const nextRepo: EcbtRepositoryState = Object.freeze({
    ...repo,
    tags: Object.freeze({
      ...repo.tags,
      [safeName]: tag,
    }),
  });

  return Object.freeze({ repo: nextRepo, tag });
}

export async function cherryPickCommit(
  repo: EcbtRepositoryState,
  params: {
    readonly commitId: string;
    readonly author: EcbtCommitAuthor;
    readonly message?: string;
    readonly timestampIso: string;
    readonly l1GateCheck?: EcbtL1GateChecker;
  },
): Promise<EcbtMergeOutcome> {
  if (repo.pendingMerge !== undefined) {
    throw new Error('PENDING_MERGE_ACTIVE: resolve existing merge conflicts before cherry-picking.');
  }
  const headCommitId = repo.branches[repo.headBranch];
  if (headCommitId === undefined) {
    throw new Error(`HEAD_BRANCH_NOT_FOUND: "${repo.headBranch}".`);
  }
  const oursCommit = repo.commits[headCommitId];
  const targetCommit = repo.commits[params.commitId];
  if (oursCommit === undefined || targetCommit === undefined) {
    throw new Error(`UNKNOWN_COMMIT: cannot cherry-pick "${params.commitId}".`);
  }

  const firstParentId = targetCommit.parentIds[0];
  const baseSnapshot =
    firstParentId !== undefined && repo.commits[firstParentId] !== undefined
      ? repo.commits[firstParentId].snapshot
      : emptyBaseSnapshotLike(targetCommit.snapshot);

  const { candidateSnapshot, conflicts } = performThreeWaySnapshotMerge(
    baseSnapshot,
    oursCommit.snapshot,
    targetCommit.snapshot,
    params.timestampIso,
  );

  const mergeParentIds = Object.freeze([headCommitId]);

  if (conflicts.length > 0) {
    const pendingMerge: EcbtPendingMergeState = Object.freeze({
      mode: 'cherry_pick',
      sourceLabel: targetCommit.commitId,
      oursCommitId: headCommitId,
      theirsCommitId: targetCommit.commitId,
      lcaCommitId: firstParentId ?? null,
      candidateSnapshot,
      conflicts,
      mergeParentIds,
    });
    return Object.freeze({
      status: 'conflicts',
      lcaCommitId: firstParentId ?? null,
      conflicts,
      candidateSnapshot,
      repo: Object.freeze({ ...repo, pendingMerge }),
    });
  }

  const l1GateResult = runCombinedL1Gate(candidateSnapshot, params.l1GateCheck);
  if (!l1GateResult.ok) {
    return Object.freeze({
      status: 'l1_gate_blocked',
      lcaCommitId: firstParentId ?? null,
      l1GateResult,
      candidateSnapshot,
      repo,
    });
  }

  const cherryCommit = await buildCommitObject({
    snapshot: candidateSnapshot,
    parentIds: mergeParentIds,
    author: params.author,
    timestampIso: params.timestampIso,
    message: params.message ?? `Cherry-pick ${targetCommit.commitId.slice(0, 8)}: ${targetCommit.message}`,
    kind: 'cherry_pick',
    metadata: {
      cherryPickedFrom: targetCommit.commitId,
    },
  });

  const nextRepo: EcbtRepositoryState = Object.freeze({
    schemaVersion: repo.schemaVersion,
    repoId: repo.repoId,
    headBranch: repo.headBranch,
    branches: Object.freeze({
      ...repo.branches,
      [repo.headBranch]: cherryCommit.commitId,
    }),
    commits: Object.freeze({
      ...repo.commits,
      [cherryCommit.commitId]: cherryCommit,
    }),
    tags: repo.tags,
    stashStack: repo.stashStack,
    workingTree: cherryCommit.snapshot,
  });

  return Object.freeze({
    status: 'merged',
    lcaCommitId: firstParentId ?? null,
    mergeCommit: cherryCommit,
    l1GateResult,
    repo: nextRepo,
  });
}

export async function revertCommit(
  repo: EcbtRepositoryState,
  params: {
    readonly commitId: string;
    readonly author: EcbtCommitAuthor;
    readonly message?: string;
    readonly timestampIso: string;
    readonly l1GateCheck?: EcbtL1GateChecker;
  },
): Promise<EcbtMergeOutcome> {
  if (repo.pendingMerge !== undefined) {
    throw new Error('PENDING_MERGE_ACTIVE: resolve existing merge conflicts before reverting.');
  }
  const headCommitId = repo.branches[repo.headBranch];
  if (headCommitId === undefined) {
    throw new Error(`HEAD_BRANCH_NOT_FOUND: "${repo.headBranch}".`);
  }
  const oursCommit = repo.commits[headCommitId];
  const targetCommit = repo.commits[params.commitId];
  if (oursCommit === undefined || targetCommit === undefined) {
    throw new Error(`UNKNOWN_COMMIT: cannot revert "${params.commitId}".`);
  }

  const firstParentId = targetCommit.parentIds[0];
  const inverseTargetSnapshot =
    firstParentId !== undefined && repo.commits[firstParentId] !== undefined
      ? repo.commits[firstParentId].snapshot
      : emptyBaseSnapshotLike(targetCommit.snapshot);

  // Inverse patch: base = targetCommit, theirs = targetCommit's parent
  const { candidateSnapshot, conflicts } = performThreeWaySnapshotMerge(
    targetCommit.snapshot,
    oursCommit.snapshot,
    inverseTargetSnapshot,
    params.timestampIso,
  );

  const mergeParentIds = Object.freeze([headCommitId]);

  if (conflicts.length > 0) {
    const pendingMerge: EcbtPendingMergeState = Object.freeze({
      mode: 'revert',
      sourceLabel: targetCommit.commitId,
      oursCommitId: headCommitId,
      theirsCommitId: firstParentId ?? targetCommit.commitId,
      lcaCommitId: targetCommit.commitId,
      candidateSnapshot,
      conflicts,
      mergeParentIds,
    });
    return Object.freeze({
      status: 'conflicts',
      lcaCommitId: targetCommit.commitId,
      conflicts,
      candidateSnapshot,
      repo: Object.freeze({ ...repo, pendingMerge }),
    });
  }

  const l1GateResult = runCombinedL1Gate(candidateSnapshot, params.l1GateCheck);
  if (!l1GateResult.ok) {
    return Object.freeze({
      status: 'l1_gate_blocked',
      lcaCommitId: targetCommit.commitId,
      l1GateResult,
      candidateSnapshot,
      repo,
    });
  }

  const revertObj = await buildCommitObject({
    snapshot: candidateSnapshot,
    parentIds: mergeParentIds,
    author: params.author,
    timestampIso: params.timestampIso,
    message: params.message ?? `Revert "${targetCommit.message}" (${targetCommit.commitId.slice(0, 8)})`,
    kind: 'revert',
    metadata: {
      revertedCommitId: targetCommit.commitId,
    },
  });

  const nextRepo: EcbtRepositoryState = Object.freeze({
    schemaVersion: repo.schemaVersion,
    repoId: repo.repoId,
    headBranch: repo.headBranch,
    branches: Object.freeze({
      ...repo.branches,
      [repo.headBranch]: revertObj.commitId,
    }),
    commits: Object.freeze({
      ...repo.commits,
      [revertObj.commitId]: revertObj,
    }),
    tags: repo.tags,
    stashStack: repo.stashStack,
    workingTree: revertObj.snapshot,
  });

  return Object.freeze({
    status: 'merged',
    lcaCommitId: targetCommit.commitId,
    mergeCommit: revertObj,
    l1GateResult,
    repo: nextRepo,
  });
}

function collectFirstParentPath(
  repo: EcbtRepositoryState,
  fromAncestorId: string,
  toDescendantId: string,
): readonly string[] | null {
  const reversed: string[] = [];
  let cursor: string | undefined = toDescendantId;
  const seen = new Set<string>();

  while (cursor !== undefined) {
    if (seen.has(cursor)) return null;
    seen.add(cursor);
    reversed.push(cursor);
    if (cursor === fromAncestorId) {
      return Object.freeze(reversed.reverse());
    }
    const node: EcbtCommit | undefined = repo.commits[cursor];
    if (node === undefined) return null;
    cursor = node.parentIds[0];
  }
  return null;
}

export async function squashBranchCommits(
  repo: EcbtRepositoryState,
  params: {
    readonly sourceBranch: string;
    readonly baseCommitId?: string;
    readonly author: EcbtCommitAuthor;
    readonly message: string;
    readonly timestampIso: string;
    readonly l1GateCheck?: EcbtL1GateChecker;
  },
): Promise<{
  readonly repo: EcbtRepositoryState;
  readonly squashCommit: EcbtCommit;
  readonly squashedCommitIds: readonly string[];
  readonly l1GateResult: EcbtL1GateResult;
}> {
  if (repo.pendingMerge !== undefined) {
    throw new Error('PENDING_MERGE_ACTIVE: resolve merge conflicts before squashing.');
  }
  const sourceBranch = assertValidRefName(params.sourceBranch, 'branch');
  const sourceHeadId = repo.branches[sourceBranch];
  const targetHeadId = repo.branches[repo.headBranch];
  if (sourceHeadId === undefined || targetHeadId === undefined) {
    throw new Error(`UNKNOWN_BRANCH: cannot squash "${sourceBranch}" onto "${repo.headBranch}".`);
  }

  const sourceHead = repo.commits[sourceHeadId];
  const targetHead = repo.commits[targetHeadId];
  if (sourceHead === undefined || targetHead === undefined) {
    throw new Error('CORRUPT_DAG: missing commit for squash.');
  }

  if (sourceBranch === repo.headBranch) {
    // In-branch squash from explicit baseCommitId..HEAD into 1 clean commit
    const baseId = params.baseCommitId;
    if (baseId === undefined || repo.commits[baseId] === undefined) {
      throw new Error('SQUASH_BASE_REQUIRED: baseCommitId is required when squashing the active branch in-place.');
    }
    const chain = collectFirstParentPath(repo, baseId, sourceHeadId);
    if (chain === null || chain.length < 2) {
      throw new Error('INVALID_SQUASH_RANGE: baseCommitId must be a strict ancestor of branch HEAD.');
    }
    const squashedCommitIds = Object.freeze(chain.slice(1));
    const l1GateResult = runCombinedL1Gate(sourceHead.snapshot, params.l1GateCheck);
    if (!l1GateResult.ok) {
      throw new Error(
        `L1_GATE_BLOCKED_SQUASH: ${l1GateResult.violations.map((v) => `${v.code}:${v.entityId}`).join(', ')}`,
      );
    }

    const squashCommit = await buildCommitObject({
      snapshot: sourceHead.snapshot,
      parentIds: [baseId],
      author: params.author,
      timestampIso: params.timestampIso,
      message: params.message,
      kind: 'squash',
      metadata: {
        squashedCommitCount: squashedCommitIds.length,
        sourceBranch,
      },
    });

    const nextRepo: EcbtRepositoryState = Object.freeze({
      schemaVersion: repo.schemaVersion,
      repoId: repo.repoId,
      headBranch: repo.headBranch,
      branches: Object.freeze({
        ...repo.branches,
        [repo.headBranch]: squashCommit.commitId,
      }),
      commits: Object.freeze({
        ...repo.commits,
        [squashCommit.commitId]: squashCommit,
      }),
      tags: repo.tags,
      stashStack: repo.stashStack,
      workingTree: squashCommit.snapshot,
    });

    return Object.freeze({ repo: nextRepo, squashCommit, squashedCommitIds, l1GateResult });
  }

  // Cross-branch squash (like `git merge --squash <sourceBranch>`)
  const lcaId = params.baseCommitId ?? findLowestCommonAncestor(repo, targetHeadId, sourceHeadId);
  if (lcaId === null || repo.commits[lcaId] === undefined) {
    throw new Error('SQUASH_LCA_NOT_FOUND: branches share no common ancestor.');
  }
  const chain = collectFirstParentPath(repo, lcaId, sourceHeadId);
  const squashedCommitIds = Object.freeze(chain !== null ? chain.slice(1) : [sourceHeadId]);

  const { candidateSnapshot, conflicts } = performThreeWaySnapshotMerge(
    repo.commits[lcaId].snapshot,
    targetHead.snapshot,
    sourceHead.snapshot,
    params.timestampIso,
  );
  if (conflicts.length > 0) {
    throw new Error(
      `SQUASH_CONFLICTS_DETECTED: ${conflicts.map((c) => c.conflictId).join(', ')}; use threeWayMergeEcbt to resolve.`,
    );
  }

  const l1GateResult = runCombinedL1Gate(candidateSnapshot, params.l1GateCheck);
  if (!l1GateResult.ok) {
    throw new Error(
      `L1_GATE_BLOCKED_SQUASH: ${l1GateResult.violations.map((v) => `${v.code}:${v.entityId}`).join(', ')}`,
    );
  }

  const squashCommit = await buildCommitObject({
    snapshot: candidateSnapshot,
    parentIds: [targetHeadId],
    author: params.author,
    timestampIso: params.timestampIso,
    message: params.message,
    kind: 'squash',
    metadata: {
      squashedCommitCount: squashedCommitIds.length,
      sourceBranch,
    },
  });

  const nextRepo: EcbtRepositoryState = Object.freeze({
    schemaVersion: repo.schemaVersion,
    repoId: repo.repoId,
    headBranch: repo.headBranch,
    branches: Object.freeze({
      ...repo.branches,
      [repo.headBranch]: squashCommit.commitId,
    }),
    commits: Object.freeze({
      ...repo.commits,
      [squashCommit.commitId]: squashCommit,
    }),
    tags: repo.tags,
    stashStack: repo.stashStack,
    workingTree: squashCommit.snapshot,
  });

  return Object.freeze({ repo: nextRepo, squashCommit, squashedCommitIds, l1GateResult });
}

function findShortestAncestorPath(
  repo: EcbtRepositoryState,
  goodCommitId: string,
  badCommitId: string,
): readonly string[] | null {
  const firstParent = collectFirstParentPath(repo, goodCommitId, badCommitId);
  if (firstParent !== null) return firstParent;

  // Fallback BFS over all parent edges for merge-heavy DAGs
  const prevInSearch = new Map<string, string | null>();
  prevInSearch.set(badCommitId, null);
  const queue: string[] = [badCommitId];
  let idx = 0;

  while (idx < queue.length) {
    const cur = queue[idx];
    idx += 1;
    if (cur === undefined) break;
    if (cur === goodCommitId) {
      const pathFromGoodToBad: string[] = [];
      let walk: string | null = goodCommitId;
      while (walk !== null) {
        pathFromGoodToBad.push(walk);
        walk = prevInSearch.get(walk) ?? null;
      }
      return Object.freeze(pathFromGoodToBad);
    }
    const commit = repo.commits[cur];
    if (commit === undefined) continue;
    for (const parentId of commit.parentIds) {
      if (!prevInSearch.has(parentId)) {
        prevInSearch.set(parentId, cur);
        queue.push(parentId);
      }
    }
  }
  return null;
}

export async function runEcbtBisect(
  repo: EcbtRepositoryState,
  params: {
    readonly goodCommitId: string;
    readonly badCommitId: string;
    readonly predicate: (commit: EcbtCommit) => boolean | Promise<boolean>;
  },
): Promise<EcbtBisectResult> {
  const goodCommit = repo.commits[params.goodCommitId];
  const badCommit = repo.commits[params.badCommitId];
  if (goodCommit === undefined || badCommit === undefined) {
    return Object.freeze({
      status: 'invalid_bounds',
      reason: 'goodCommitId or badCommitId does not exist in repository DAG.',
      testedSteps: Object.freeze([]),
    });
  }

  const range = findShortestAncestorPath(repo, params.goodCommitId, params.badCommitId);
  if (range === null || range.length < 2) {
    return Object.freeze({
      status: 'invalid_bounds',
      reason: 'goodCommitId must be a strict ancestor of badCommitId.',
      testedSteps: Object.freeze([]),
    });
  }

  const testedSteps: EcbtBisectStep[] = [];
  const goodOk = await params.predicate(goodCommit);
  testedSteps.push(Object.freeze({ stepIndex: 1, commitId: goodCommit.commitId, passed: goodOk }));
  if (!goodOk) {
    return Object.freeze({
      status: 'invalid_bounds',
      reason: 'goodCommitId already fails predicate.',
      testedSteps: Object.freeze(testedSteps),
    });
  }

  const badOk = await params.predicate(badCommit);
  testedSteps.push(Object.freeze({ stepIndex: 2, commitId: badCommit.commitId, passed: badOk }));
  if (badOk) {
    return Object.freeze({
      status: 'invalid_bounds',
      reason: 'badCommitId passes predicate; no regression detected.',
      testedSteps: Object.freeze(testedSteps),
    });
  }

  let low = 0; // known good
  let high = range.length - 1; // known bad

  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    const midId = range[mid];
    if (midId === undefined) break;
    const midCommit = repo.commits[midId];
    if (midCommit === undefined) break;

    const passed = await params.predicate(midCommit);
    testedSteps.push(
      Object.freeze({
        stepIndex: testedSteps.length + 1,
        commitId: midId,
        passed,
      }),
    );

    if (passed) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const firstBadId = range[high] ?? params.badCommitId;
  const lastGoodId = range[low] ?? params.goodCommitId;
  const firstBadCommit = repo.commits[firstBadId] ?? badCommit;

  return Object.freeze({
    status: 'found',
    firstBadCommitId: firstBadId,
    firstBadCommit,
    lastGoodCommitId: lastGoodId,
    stepsCount: testedSteps.length,
    totalRangeCommits: range.length,
    testedSteps: Object.freeze(testedSteps),
  });
}

export async function stashWorkingChanges(
  repo: EcbtRepositoryState,
  params: {
    readonly workingSnapshot: EcbtVcsSnapshot;
    readonly message: string;
    readonly timestampIso: string;
  },
): Promise<{ readonly repo: EcbtRepositoryState; readonly stash: EcbtStashEntry }> {
  const headCommitId = repo.branches[repo.headBranch];
  if (headCommitId === undefined) {
    throw new Error(`HEAD_BRANCH_NOT_FOUND: "${repo.headBranch}".`);
  }
  const headCommit = repo.commits[headCommitId];
  if (headCommit === undefined) {
    throw new Error('CORRUPT_DAG: missing HEAD commit.');
  }

  const normalizedWorking = normalizeSnapshot(params.workingSnapshot);
  const message = params.message.trim() || `WIP on ${repo.headBranch}`;
  const createdAtIso = params.timestampIso.trim();
  const stashHash = await sha256HexFromCanonicalJson({
    domain: 'ecbt.git-stash/v1',
    branchName: repo.headBranch,
    baseCommitId: headCommitId,
    message,
    createdAtIso,
    workingSnapshot: normalizedWorking,
  });

  const stash: EcbtStashEntry = Object.freeze({
    stashId: `stash-${stashHash.slice(0, 12)}`,
    branchName: repo.headBranch,
    baseCommitId: headCommitId,
    message,
    createdAtIso,
    workingSnapshot: normalizedWorking,
  });

  const nextRepo: EcbtRepositoryState = Object.freeze({
    ...repo,
    stashStack: Object.freeze([...repo.stashStack, stash]),
    workingTree: headCommit.snapshot,
  });

  return Object.freeze({ repo: nextRepo, stash });
}

export function popEcbtStash(
  repo: EcbtRepositoryState,
  stashIndex?: number,
): { readonly repo: EcbtRepositoryState; readonly poppedStash: EcbtStashEntry } {
  if (repo.stashStack.length === 0) {
    throw new Error('EMPTY_STASH_STACK: no stashed working changes available.');
  }
  const idx = stashIndex ?? repo.stashStack.length - 1;
  if (!Number.isInteger(idx) || idx < 0 || idx >= repo.stashStack.length) {
    throw new RangeError(`INVALID_STASH_INDEX: ${String(idx)} out of bounds.`);
  }
  const poppedStash = repo.stashStack[idx];
  if (poppedStash === undefined) {
    throw new Error('EMPTY_STASH_STACK: target stash entry missing.');
  }

  const nextStack = [
    ...repo.stashStack.slice(0, idx),
    ...repo.stashStack.slice(idx + 1),
  ];

  const nextRepo: EcbtRepositoryState = Object.freeze({
    ...repo,
    stashStack: Object.freeze(nextStack),
    workingTree: poppedStash.workingSnapshot,
  });

  return Object.freeze({ repo: nextRepo, poppedStash });
}

export function registerEcbtDependency(
  snapshot: EcbtVcsSnapshot,
  dependency: EcbtDependencyRef,
): EcbtVcsSnapshot {
  if (!isSha256Hex64(dependency.keySha256)) {
    throw new Error('INVALID_DEPENDENCY_KEY_SHA256: keySha256 must be a 64-char lowercase hex SHA-256.');
  }
  if (dependency.originatorAccountId.trim().length === 0) {
    throw new Error('INVALID_DEPENDENCY_ORIGINATOR: originatorAccountId is required.');
  }
  if (!ALLOWED_LICENSES_SET.has(dependency.license)) {
    throw new Error(`UNSUPPORTED_OPEN_SOURCE_LICENSE: "${dependency.license}".`);
  }
  if (!ALLOWED_CHANNELS_SET.has(dependency.sourceChannel)) {
    throw new Error(`UNSUPPORTED_DEPENDENCY_CHANNEL: "${dependency.sourceChannel}".`);
  }
  if (!Number.isSafeInteger(dependency.elementsAdoptedCount) || dependency.elementsAdoptedCount < 0) {
    throw new RangeError('elementsAdoptedCount must be a non-negative safe integer.');
  }

  const cleanDep: EcbtDependencyRef = Object.freeze({
    keySha256: dependency.keySha256,
    originatorAccountId: dependency.originatorAccountId.trim(),
    ...(dependency.originatorDisplayName !== undefined
      ? { originatorDisplayName: dependency.originatorDisplayName.trim() }
      : {}),
    ...(dependency.title !== undefined ? { title: dependency.title.trim() } : {}),
    license: dependency.license,
    sourceChannel: dependency.sourceChannel,
    elementsAdoptedCount: dependency.elementsAdoptedCount,
    verifiedFreeOpenSource: dependency.verifiedFreeOpenSource,
    ...(dependency.importedAtIso !== undefined ? { importedAtIso: dependency.importedAtIso } : {}),
    ...(dependency.upstreamTag !== undefined ? { upstreamTag: dependency.upstreamTag } : {}),
    ...(dependency.usefulStructuralBits !== undefined && Number.isFinite(dependency.usefulStructuralBits)
      ? { usefulStructuralBits: Math.max(0, Math.round(dependency.usefulStructuralBits)) }
      : {}),
    ...(dependency.modelResidueBloatBits !== undefined && Number.isFinite(dependency.modelResidueBloatBits)
      ? { modelResidueBloatBits: Math.max(0, Math.round(dependency.modelResidueBloatBits)) }
      : {}),
    ...(dependency.verifiedImpactGainBps !== undefined && Number.isFinite(dependency.verifiedImpactGainBps)
      ? {
          verifiedImpactGainBps: Math.max(
            0,
            Math.min(10000, Math.round(dependency.verifiedImpactGainBps)),
          ),
        }
      : {}),
  });

  const byKey = new Map<string, EcbtDependencyRef>();
  for (const existing of snapshot.ecbtDependencies) {
    byKey.set(existing.keySha256, existing);
  }
  byKey.set(cleanDep.keySha256, cleanDep);

  return normalizeSnapshot({
    ...snapshot,
    ecbtDependencies: [...byKey.values()],
  });
}

function computeDependencyMetaWeightUnits(dep: EcbtDependencyRef): {
  readonly metaWeightUnits: number;
  readonly residuePenaltyApplied: boolean;
} {
  const usefulBits =
    dep.usefulStructuralBits !== undefined && Number.isFinite(dep.usefulStructuralBits)
      ? Math.max(0, Math.round(dep.usefulStructuralBits))
      : dep.elementsAdoptedCount * 8;
  const bloatBits =
    dep.modelResidueBloatBits !== undefined && Number.isFinite(dep.modelResidueBloatBits)
      ? Math.max(0, Math.round(dep.modelResidueBloatBits))
      : 0;
  const impactFactorBps =
    dep.verifiedImpactGainBps !== undefined && Number.isFinite(dep.verifiedImpactGainBps)
      ? Math.max(0, Math.min(10000, Math.round(dep.verifiedImpactGainBps)))
      : 5000;

  const residuePenaltyApplied = bloatBits > 0;
  if (usefulBits <= 2 * bloatBits || impactFactorBps === 0) {
    return { metaWeightUnits: 0, residuePenaltyApplied };
  }

  const netUsefulSignalBits = usefulBits - 2 * bloatBits;
  const denom = usefulBits + 2 * bloatBits;
  const purityBps = denom === 0 ? 0 : Math.floor((usefulBits * 10000) / denom);
  const rawUnits = Number(
    (BigInt(netUsefulSignalBits) * BigInt(purityBps) * BigInt(impactFactorBps)) / 1_000_000n,
  );
  return {
    metaWeightUnits: Math.max(1, rawUnits),
    residuePenaltyApplied,
  };
}

export function computeOpenSourceKeyLineageWeights(
  dependencies: readonly EcbtDependencyRef[],
  options?: OpenSourceLineageWeightOptions,
): OpenSourceLineageWeightReport {
  const metaFairnessActive =
    options?.useMetaComplexityFairness === true ||
    dependencies.some(
      (d) => d.usefulStructuralBits !== undefined || d.modelResidueBloatBits !== undefined,
    );

  // Deduplicate by keySha256 so repeated imports of the exact same free key cannot inflate weight
  const dedupedValid = new Map<string, EcbtDependencyRef>();
  let rejectedDependenciesCount = 0;

  for (const dep of dependencies) {
    const valid =
      dep.verifiedFreeOpenSource === true &&
      isSha256Hex64(dep.keySha256) &&
      dep.originatorAccountId.trim().length > 0 &&
      ALLOWED_LICENSES_SET.has(dep.license) &&
      ALLOWED_CHANNELS_SET.has(dep.sourceChannel) &&
      Number.isSafeInteger(dep.elementsAdoptedCount) &&
      dep.elementsAdoptedCount > 0;

    if (!valid) {
      rejectedDependenciesCount += 1;
      continue;
    }

    const existing = dedupedValid.get(dep.keySha256);
    if (existing === undefined) {
      dedupedValid.set(dep.keySha256, dep);
    } else if (metaFairnessActive) {
      const nextMeta = computeDependencyMetaWeightUnits(dep).metaWeightUnits;
      const prevMeta = computeDependencyMetaWeightUnits(existing).metaWeightUnits;
      if (
        nextMeta > prevMeta ||
        (nextMeta === prevMeta && dep.elementsAdoptedCount > existing.elementsAdoptedCount)
      ) {
        dedupedValid.set(dep.keySha256, dep);
      }
    } else if (dep.elementsAdoptedCount > existing.elementsAdoptedCount) {
      dedupedValid.set(dep.keySha256, dep);
    }
  }

  interface Agg {
    readonly originatorAccountId: string;
    originatorDisplayName: string;
    readonly keySha256s: string[];
    readonly licenses: Set<EcbtOpenSourceLicense>;
    readonly channels: Set<EcbtDependencySourceChannel>;
    totalElementsAdopted: number;
    totalMetaWeightUnits: number;
    residuePenaltyApplied: boolean;
  }

  const byOriginator = new Map<string, Agg>();
  for (const dep of dedupedValid.values()) {
    const acctId = dep.originatorAccountId.trim();
    let agg = byOriginator.get(acctId);
    if (agg === undefined) {
      agg = {
        originatorAccountId: acctId,
        originatorDisplayName: dep.originatorDisplayName?.trim() || acctId,
        keySha256s: [],
        licenses: new Set<EcbtOpenSourceLicense>(),
        channels: new Set<EcbtDependencySourceChannel>(),
        totalElementsAdopted: 0,
        totalMetaWeightUnits: 0,
        residuePenaltyApplied: false,
      };
      byOriginator.set(acctId, agg);
    }
    agg.keySha256s.push(dep.keySha256);
    agg.licenses.add(dep.license);
    agg.channels.add(dep.sourceChannel);
    agg.totalElementsAdopted += dep.elementsAdoptedCount;
    if (metaFairnessActive) {
      const meta = computeDependencyMetaWeightUnits(dep);
      agg.totalMetaWeightUnits += meta.metaWeightUnits;
      if (meta.residuePenaltyApplied) {
        agg.residuePenaltyApplied = true;
      }
    } else {
      agg.totalMetaWeightUnits += dep.elementsAdoptedCount;
    }
  }

  const weightOf = (agg: Agg): number =>
    metaFairnessActive ? agg.totalMetaWeightUnits : agg.totalElementsAdopted;

  const allAggs = [...byOriginator.values()].sort((a, b) => {
    const wa = weightOf(a);
    const wb = weightOf(b);
    if (wb !== wa) {
      return wb - wa;
    }
    if (b.totalElementsAdopted !== a.totalElementsAdopted) {
      return b.totalElementsAdopted - a.totalElementsAdopted;
    }
    return compareAscii(a.originatorAccountId, b.originatorAccountId);
  });

  const totalWeightUnits = allAggs.reduce((sum, item) => sum + weightOf(item), 0);

  const entries: readonly OpenSourceLineageWeightEntry[] = Object.freeze(
    allAggs.map((agg) => {
      const w = weightOf(agg);
      return Object.freeze({
        originatorAccountId: agg.originatorAccountId,
        originatorDisplayName: agg.originatorDisplayName,
        keySha256s: Object.freeze([...agg.keySha256s].sort(compareAscii)),
        licenses: Object.freeze([...agg.licenses].sort(compareAscii)),
        sourceChannels: Object.freeze([...agg.channels].sort(compareAscii)),
        totalElementsAdopted: agg.totalElementsAdopted,
        weightUnits: w,
        effectiveMetaWeightUnits: agg.totalMetaWeightUnits,
        residuePenaltyApplied: agg.residuePenaltyApplied,
        shareRatioPct:
          totalWeightUnits > 0 ? Math.round((w / totalWeightUnits) * 10000) / 100 : 0,
      });
    }),
  );

  return Object.freeze({
    eligibleDependenciesCount: dedupedValid.size,
    rejectedDependenciesCount,
    totalWeightUnits,
    entries,
  });
}
