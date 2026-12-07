// AGPL-3.0-only — Clean-room Blind Prize-Pool Service Monetization Engine for ecbyts-zero (AT-114i, AT-135).
// Canonical locked business rule: 0% Ecbyts platform fee — 100% of prize pool distributed proportionally:
//   - 80% (8000 bps) -> Data Modelers (proportional to blind RT-approved marginal contribution + lowest
//     valid ECBT Score bonus up to 1.50x, strictly gated on L1 physical invariants + human RT blind approval).
//   - 15% (1500 bps) -> Open-Source `.ecbt` Key Originators (proportional to verified free open-source `.ecbt`
//     keys from Marketplace & `/library` used via `ecbtDependencies[]`; deterministic legal fallback when zero
//     external open-source keys were used rolls either into Data Modelers pool or audited Open-Source Commons
//     Reserve, NEVER to Ecbyts LTDA, keeping Ecbyts fee strictly 0%).
//   -  5% ( 500 bps) -> Verified Environmental Open-Source ONGs (proportional to open-source environmental
//     software impact + high-reputation Marketplace contribution score).
//   -  0% (   0 bps) -> Ecbyts LTDA platform fee (`ecbytsPlatformFeeCents === 0n` ALWAYS).
// Pure browser + Node 22 TypeScript (runtime-agnostic, uses globalThis WebCrypto only).

import { sha256HexFromCanonicalJson } from './cryptoCanonicalCore.ts';
import {
  computeOpenSourceKeyLineageWeights,
  type EcbtDependencyRef,
} from './ecbtGitVcsEngine.ts';
import {
  computeNgoProportionalWeights,
  type EnvironmentalNgoProfile,
} from './ngoSponsorshipAndShortLinkEngine.ts';
import {
  isValidUniversalTechnicalCredential,
  type EcbtLean4PrizeObjectiveRef,
} from './ecbtToLean4ObjectiveEngine.ts';

export const BLIND_PRIZE_SCHEMA_VERSION = 'ecbyts.blind-prize-pool/3.0.0' as const;
export const BLIND_PRIZE_POLICY_VERSION = '0.3' as const;
export const BLIND_PRIZE_POLICY_DATE_ISO = '2026-11-25' as const;

export const DEFAULT_MODELER_POOL_BPS = 8000 as const; // 80.00% to external Data Modelers
export const DEFAULT_OPEN_SOURCE_KEYS_POOL_BPS = 1500 as const; // 15.00% to free Open-Source .ecbt Key Originators
export const DEFAULT_VERIFIED_NGO_POOL_BPS = 500 as const; // 5.00% to Verified Environmental Open-Source ONGs
export const DEFAULT_PLATFORM_FEE_BPS = 0 as const; // 0.00% Ecbyts platform fee (100% distributed proportionally)
export const PRIZE_BPS_TOTAL = 10000 as const;

export const CANONICAL_PRIZE_SPLIT_BPS = Object.freeze({
  dataModelersBps: DEFAULT_MODELER_POOL_BPS,
  openSourceOriginatorsBps: DEFAULT_OPEN_SOURCE_KEYS_POOL_BPS,
  verifiedNgosBps: DEFAULT_VERIFIED_NGO_POOL_BPS,
  ecbytsPlatformFeeBps: DEFAULT_PLATFORM_FEE_BPS,
});

export const DEFAULT_OPEN_SOURCE_COMMONS_RESERVE_ID =
  'ecbyts-open-source-commons-reserve' as const;
export const DEFAULT_VERIFIED_NGO_ESCROW_ID =
  'verified-environmental-oss-ngo-escrow' as const;

export const PRIZE_WEIGHT_ON_PATH = 3 as const; // Approved by RT & incorporated in final project solution
export const PRIZE_WEIGHT_SUPPORTING = 1 as const; // Approved by RT as valid supporting / verification contribution
export const PRIZE_WEIGHT_REJECTED = 0 as const; // Not approved / refuted / wrong conceptual model / L1 failure

export const PRIZE_MERIT_UNIT_SCALE = 1000 as const;
export const PRIZE_ECBT_LOWEST_BONUS_MAX_BPS = 5000 as const; // Up to +50% efficiency bonus (1.50x) for lowest verified ECBT Score on correct conceptual model

export type RtBlindVerdict = 'approved_on_path' | 'approved_supporting' | 'rejected';

export type ModelerExecutorKind = 'human' | 'human_plus_ai' | 'ai_model';

export type ExecutorWeightPolicyBps = Readonly<Record<ModelerExecutorKind, number>>;

export type EmptyOpenSourceKeysFallbackPolicy =
  | 'data_modelers_pool'
  | 'open_source_commons_reserve';

export type OpenSourceEmptyFallbackApplied =
  | 'none'
  | 'data_modelers_pool'
  | 'open_source_commons_reserve';

export interface PrizeSplitBpsPolicy {
  readonly dataModelersBps: number;
  readonly openSourceOriginatorsBps: number;
  readonly verifiedNgosBps: number;
  readonly ecbytsPlatformFeeBps: 0;
}

export const DEFAULT_EXECUTOR_WEIGHT_POLICY_BPS: ExecutorWeightPolicyBps = Object.freeze({
  human: 10000, // 1.00x (neutral merit by default)
  human_plus_ai: 10000, // 1.00x
  ai_model: 10000, // 1.00x
});

export interface ServicePrizeRequest {
  readonly requestId: string;
  readonly clientOrgId: string;
  readonly title: string;
  readonly scopeSummary: string;
  readonly currency: 'BRL';
  readonly grossPrizeCents: number;
  readonly modelerPoolBps?: number;
  readonly splitBps?: Readonly<{
    readonly dataModelersBps: number;
    readonly openSourceOriginatorsBps: number;
    readonly verifiedNgosBps: number;
    readonly ecbytsPlatformFeeBps?: number;
  }>;
  readonly emptyOpenSourceKeysFallback?: EmptyOpenSourceKeysFallbackPolicy;
  readonly openSourceDependencies?: readonly EcbtDependencyRef[];
  readonly verifiedNgos?: readonly EnvironmentalNgoProfile[];
  readonly executorWeightBpsByKind?: Partial<ExecutorWeightPolicyBps>;
  readonly formalLeanObjective?: EcbtLean4PrizeObjectiveRef;
  readonly policyVersion: string;
  readonly openedAtIso: string;
  readonly reviewLocked: boolean;
}

export interface BlindPrizeSettlementOptions {
  readonly openSourceDependencies?: readonly EcbtDependencyRef[];
  readonly verifiedNgos?: readonly EnvironmentalNgoProfile[];
  readonly emptyOpenSourceKeysFallback?: EmptyOpenSourceKeysFallbackPolicy;
  readonly openSourceCommonsReserveAccountId?: string;
  readonly ngoEscrowAccountId?: string;
}

export interface PrizeMetaComplexityInput {
  readonly usefulStructuralBits: number;
  readonly modelResidueBloatBits: number;
  readonly verifiedImpactGainBps: number;
}

export interface RawModelerSubmissionInput {
  readonly submissionId: string;
  readonly requestId: string;
  readonly modelerId: string;
  readonly modelerDisplayName: string;
  readonly modelerEmail: string;
  readonly modelerHandle?: string;
  readonly executorKind?: ModelerExecutorKind;
  readonly executorModelLabel?: string;
  readonly modelingComputeFootprintBrl?: number;
  readonly isInternalPlatformSeat?: boolean;
  readonly deliverableTitle: string;
  readonly technicalSummary: string;
  readonly methodologyNotes?: string;
  readonly finalEcbtScoreBrl?: number;
  readonly l1InvariantsPassed: boolean;
  readonly ecbtV2DigestSha256: string;
  readonly requireFormalLeanObjective?: boolean;
  readonly lean4ProofBundleSha256?: string;
  readonly lean4MandateSha256?: string;
  readonly lean4ZeroSorryVerified?: boolean;
  readonly lean4ObjectiveSatisfied?: boolean;
  readonly metaComplexityProfile?: PrizeMetaComplexityInput;
  readonly artifactPayload: Readonly<Record<string, unknown>>;
}

export interface BlindSubmissionForRt {
  readonly blindAlias: string;
  readonly requestId: string;
  readonly deliverableTitle: string;
  readonly technicalSummary: string;
  readonly methodologyNotes: string;
  readonly finalEcbtScoreBrl: number | null;
  readonly l1InvariantsPassed: boolean;
  readonly formalLeanProofVerified?: boolean;
  readonly formalLeanBundleSha256?: string | null;
  readonly formalLeanMandateSha256?: string | null;
  readonly metaComplexityProfile?: PrizeMetaComplexityInput;
  readonly verifiedMetaPurityBps?: number;
  readonly verifiedMetaMeritUnits?: number;
  readonly sanitizedArtifactHashSha256: string;
  readonly blindSortKey: string;
}

export interface SealedModelerIdentityRecord {
  readonly blindAlias: string;
  readonly submissionId: string;
  readonly requestId: string;
  readonly modelerId: string;
  readonly executorKind?: ModelerExecutorKind;
  readonly executorModelLabel?: string;
  readonly modelingComputeFootprintBrl?: number;
  readonly isInternalPlatformSeat: boolean;
  readonly formalLeanProofVerified?: boolean;
  readonly formalLeanBundleSha256?: string | null;
  readonly formalLeanMandateSha256?: string | null;
  readonly metaComplexityProfile?: PrizeMetaComplexityInput;
  readonly verifiedMetaPurityBps?: number;
  readonly verifiedMetaMeritUnits?: number;
  readonly sealedAtHashSha256: string;
}

export type BlindSanitizationResult =
  | Readonly<{
      readonly ok: true;
      readonly rtBlindPacket: BlindSubmissionForRt;
      readonly sealedIdentity: SealedModelerIdentityRecord;
      readonly strippedFields: readonly string[];
    }>
  | Readonly<{
      readonly ok: false;
      readonly errorCode:
        | 'BLIND_IDENTITY_LEAK_BLOCKED'
        | 'L1_PHYSICAL_INVARIANTS_REQUIRED'
        | 'LEAN4_OBJECTIVE_PROOF_REQUIRED'
        | 'INVALID_SUBMISSION_INPUT';
      readonly reasons: readonly string[];
    }>;

export interface RtBlindReviewDecision {
  readonly blindAlias: string;
  readonly rtReviewerRegistryCode: string;
  readonly verdict: RtBlindVerdict;
  readonly l1InvariantsPassed?: boolean;
  readonly conceptualModelCorrect?: boolean;
  readonly accuracyHitsPct?: number;
  readonly verifiedFinalEcbtScoreBrl?: number;
  readonly metaComplexityProfile?: PrizeMetaComplexityInput;
  readonly verifiedMetaPurityBps?: number;
  readonly verifiedMetaMeritUnits?: number;
  readonly technicalRationale: string;
  readonly decidedAtIso: string;
}

export interface SubmissionSettlementBreakdown {
  readonly blindAlias: string;
  readonly modelerId: string;
  readonly executorKind: ModelerExecutorKind;
  readonly executorModelLabel: string;
  readonly verdict: RtBlindVerdict;
  readonly l1InvariantsPassed: boolean;
  readonly conceptualModelCorrect: boolean;
  readonly accuracyHitsPct: number;
  readonly verifiedFinalEcbtScoreBrl: number | null;
  readonly ecbtEfficiencyMultiplierBps: number;
  readonly executorMultiplierBps: number;
  readonly metaComplexityMultiplierBps: number;
  readonly metaPurityBps: number | null;
  readonly compositeMeritPoints: number;
  readonly isOptimalConceptualLowestEcbt: boolean;
}

export interface ModelerPrizePayoutLine {
  readonly modelerId: string;
  readonly primaryExecutorKind: ModelerExecutorKind;
  readonly executorModelsUsed: readonly string[];
  readonly onPathCount: number;
  readonly supportingCount: number;
  readonly rejectedCount: number;
  readonly conceptualModelCorrectCount: number;
  readonly bestAccuracyHitsPct: number;
  readonly lowestVerifiedEcbtScoreBrl: number | null;
  readonly hasOptimalConceptualLowestEcbt: boolean;
  readonly totalWeight: number;
  readonly compositeMeritPoints: number;
  readonly shareNumerator: number;
  readonly shareDenominator: number;
  readonly shareRatioPct: number;
  readonly payoutCents: number;
  readonly isInternalPlatformSeat: boolean;
}

export interface OpenSourceOriginatorPayoutLine {
  readonly originatorAccountId: string;
  readonly originatorDisplayName: string;
  readonly keySha256s: readonly string[];
  readonly totalElementsAdopted: number;
  readonly weightUnits: number;
  readonly shareRatioPct: number;
  readonly payoutCents: number;
  readonly isCommonsReserveFallback: boolean;
}

export interface NgoPrizePayoutLine {
  readonly ngoId: string;
  readonly legalName: string;
  readonly tier: string;
  readonly weightUnits: number;
  readonly shareRatioPct: number;
  readonly payoutCents: number;
  readonly isEscrowFallback: boolean;
}

export interface OptimalConceptualWinnerSummary {
  readonly blindAlias: string;
  readonly modelerId: string;
  readonly executorKind: ModelerExecutorKind;
  readonly executorModelLabel: string;
  readonly accuracyHitsPct: number;
  readonly verifiedFinalEcbtScoreBrl: number;
  readonly ecbtSavingsVsHighestValidBrl: number;
  readonly ecbtEfficiencyMultiplierBps: number;
}

export interface BlindPrizeSettlementLedger {
  readonly schemaVersion: typeof BLIND_PRIZE_SCHEMA_VERSION;
  readonly policyVersion: string;
  readonly requestId: string;
  readonly currency: 'BRL';
  readonly grossPrizeCents: number;
  readonly modelerPoolCents: number;
  readonly openSourceOriginatorsPoolCents: number;
  readonly ngoPoolCents: number;
  readonly platformFeeCents: 0;
  readonly ecbytsPlatformFeeCents: 0;
  readonly splitBps: PrizeSplitBpsPolicy;
  readonly openSourceFallbackApplied: OpenSourceEmptyFallbackApplied;
  readonly executorWeightPolicyBps: ExecutorWeightPolicyBps;
  readonly totalEligibleWeight: number;
  readonly totalCompositeMeritPoints: number;
  readonly optimalConceptualWinner: OptimalConceptualWinnerSummary | null;
  readonly submissionBreakdowns: readonly SubmissionSettlementBreakdown[];
  readonly payouts: readonly ModelerPrizePayoutLine[];
  readonly openSourceOriginatorPayouts: readonly OpenSourceOriginatorPayoutLine[];
  readonly ngoPayouts: readonly NgoPrizePayoutLine[];
  readonly conservedExactCents: boolean;
  readonly settlementReceiptSha256: string;
}

export interface ZeroLeakVerificationReport {
  readonly ok: boolean;
  readonly checkedPacketsCount: number;
  readonly leakedTokensFound: readonly string[];
}

export interface WeightedTargetBigInt {
  readonly id: string;
  readonly weight: bigint;
}

export interface BigIntPayoutAllocation {
  readonly id: string;
  readonly weight: bigint;
  readonly cents: bigint;
}

export interface CanonicalPrizeSplitBigIntInput {
  readonly poolTotalCents: bigint;
  readonly splitBps?: PrizeSplitBpsPolicy;
  readonly modelerWeights: readonly WeightedTargetBigInt[];
  readonly openSourceOriginatorWeights: readonly WeightedTargetBigInt[];
  readonly ngoWeights: readonly WeightedTargetBigInt[];
  readonly emptyOpenSourceKeysFallback?: EmptyOpenSourceKeysFallbackPolicy;
  readonly openSourceCommonsReserveAccountId?: string;
  readonly ngoEscrowAccountId?: string;
}

export interface CanonicalPrizeSplitBigIntResult {
  readonly poolTotalCents: bigint;
  readonly modelersPoolCents: bigint;
  readonly openSourceOriginatorsPoolCents: bigint;
  readonly ngoPoolCents: bigint;
  readonly ecbytsPlatformFeeCents: 0n;
  readonly openSourceFallbackApplied: OpenSourceEmptyFallbackApplied;
  readonly modelerPayoutsCents: readonly BigIntPayoutAllocation[];
  readonly openSourceOriginatorPayoutsCents: readonly BigIntPayoutAllocation[];
  readonly ngoPayoutsCents: readonly BigIntPayoutAllocation[];
  readonly sumModelersCents: bigint;
  readonly sumOpenSourceOriginatorsCents: bigint;
  readonly sumNgoCents: bigint;
  readonly conservedExactCents: boolean;
}

const IDENTITY_LEAK_PATTERNS: readonly Readonly<{ readonly label: string; readonly re: RegExp }>[] =
  Object.freeze([
    { label: 'e-mail na entrega', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/ },
    { label: 'arroba/handle pessoal', re: /(?:^|[\s(])@[A-Za-z0-9_.-]{3,32}\b/ },
    { label: 'CPF', re: /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/ },
    { label: 'CNPJ', re: /\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/ },
    { label: 'telefone pessoal', re: /\b(?:\+55\s?)?\(?\d{2}\)?\s?9?\d{4}-\d{4}\b/ },
    { label: 'caminho local de usuário do SO', re: /(?:[A-Za-z]:\\Users\\|\/Users\/|\/home\/)[^\s"'\\\/]+/i },
    { label: 'URL de perfil social/pessoal', re: /\b(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com|github\.com|instagram\.com|x\.com|twitter\.com)\/[^\s)]+/i },
    { label: 'auto-identificação explícita', re: /\b(?:feito\s+por|criado\s+por|elaborado\s+por|assinado\s+por|autor\s*:|author\s*:|crea[-\s]?[a-z]{2}\s*\d{4,}|crq[-\s]?[a-z]{2}\s*\d{4,})\b/i },
    {
      label: 'identificação de modelo de IA ou executor humano/IA',
      re: /\b(?:gerad[oa]\s+pel[oa]\s+modelo|executad[oa]\s+por\s+(?:ia|humano|modelo)|modelad[oa]\s+com\s+(?:claude|gpt|deepseek|gemini|llama|ecbt-small|modelo\s+13t)|model\s*:\s*(?:claude|gpt|deepseek|gemini|ecbt-small|13t))\b/i,
    },
  ]);

const STRIPPED_IDENTITY_METADATA_KEYS: ReadonlySet<string> = new Set([
  'author',
  'authorid',
  'authorname',
  'authoremail',
  'authorhandle',
  'modelerid',
  'modelername',
  'modeleremail',
  'creator',
  'createdby',
  'lastmodifiedby',
  'company',
  'organization',
  'organizationid',
  'organizationname',
  'username',
  'email',
  'handle',
  'crea',
  'crq',
  'cpf',
  'cnpj',
  'phone',
  'submittedatexactiso',
  'ipaddress',
  'useragent',
  'executorkind',
  'executormodellabel',
  'aimodel',
  'aimodelid',
  'aiprovider',
  'llmmodel',
  'agentname',
  'agentid',
  'humanoperatorid',
]);

function compareAscii(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function normalizeTokenForLeakScan(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function stripIdentityKeysDeep(
  value: unknown,
  strippedOut: Set<string>,
): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => stripIdentityKeysDeep(item, strippedOut));
  }
  if (typeof value === 'object' && value !== null) {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      const lowerKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (STRIPPED_IDENTITY_METADATA_KEYS.has(lowerKey)) {
        strippedOut.add(key);
        continue;
      }
      clean[key] = stripIdentityKeysDeep(val, strippedOut);
    }
    return clean;
  }
  return value;
}

export function weightForRtVerdict(verdict: RtBlindVerdict): number {
  if (verdict === 'approved_on_path') return PRIZE_WEIGHT_ON_PATH;
  if (verdict === 'approved_supporting') return PRIZE_WEIGHT_SUPPORTING;
  return PRIZE_WEIGHT_REJECTED;
}

function defaultExecutorLabel(kind: ModelerExecutorKind): string {
  if (kind === 'human') return 'Especialista Humano';
  if (kind === 'human_plus_ai') return 'Humano + IA Assistida';
  return 'Modelo de IA Autônomo';
}

function resolveExecutorWeightPolicy(
  override?: Partial<ExecutorWeightPolicyBps>,
): ExecutorWeightPolicyBps {
  const clampBps = (val: number | undefined, fallback: number): number => {
    if (val === undefined) return fallback;
    if (!Number.isSafeInteger(val) || val < 1000 || val > 25000) {
      throw new RangeError('executorWeightBpsByKind values must be safe integers between 1000 and 25000 bps.');
    }
    return val;
  };
  return Object.freeze({
    human: clampBps(override?.human, DEFAULT_EXECUTOR_WEIGHT_POLICY_BPS.human),
    human_plus_ai: clampBps(override?.human_plus_ai, DEFAULT_EXECUTOR_WEIGHT_POLICY_BPS.human_plus_ai),
    ai_model: clampBps(override?.ai_model, DEFAULT_EXECUTOR_WEIGHT_POLICY_BPS.ai_model),
  });
}

function resolvePrizeSplitPolicy(request: ServicePrizeRequest): PrizeSplitBpsPolicy {
  if (request.splitBps !== undefined) {
    const { dataModelersBps, openSourceOriginatorsBps, verifiedNgosBps, ecbytsPlatformFeeBps } =
      request.splitBps;
    if (ecbytsPlatformFeeBps !== undefined && ecbytsPlatformFeeBps !== 0) {
      throw new RangeError(
        'FORBIDDEN_NON_ZERO_PLATFORM_FEE: Ecbyts platform fee on /prize must be strictly 0 bps (0%).',
      );
    }
    if (
      !Number.isSafeInteger(dataModelersBps) ||
      !Number.isSafeInteger(openSourceOriginatorsBps) ||
      !Number.isSafeInteger(verifiedNgosBps) ||
      dataModelersBps <= 0 ||
      openSourceOriginatorsBps < 0 ||
      verifiedNgosBps < 0 ||
      dataModelersBps + openSourceOriginatorsBps + verifiedNgosBps !== PRIZE_BPS_TOTAL
    ) {
      throw new RangeError(
        'INVALID_PRIZE_SPLIT_BPS: dataModelersBps + openSourceOriginatorsBps + verifiedNgosBps must equal 10000 with 0 bps Ecbyts fee.',
      );
    }
    return Object.freeze({
      dataModelersBps,
      openSourceOriginatorsBps,
      verifiedNgosBps,
      ecbytsPlatformFeeBps: 0,
    });
  }

  if (request.modelerPoolBps !== undefined) {
    if (
      !Number.isSafeInteger(request.modelerPoolBps) ||
      request.modelerPoolBps <= 0 ||
      request.modelerPoolBps > PRIZE_BPS_TOTAL
    ) {
      throw new RangeError('modelerPoolBps must be an integer between 1 and 10000.');
    }
    if (request.modelerPoolBps === DEFAULT_MODELER_POOL_BPS) {
      return CANONICAL_PRIZE_SPLIT_BPS;
    }
    // Preserve 0% Ecbyts fee even if a custom modelerPoolBps was provided
    const remaining = PRIZE_BPS_TOTAL - request.modelerPoolBps;
    const ossBps = Math.floor((remaining * 3) / 4);
    const ngoBps = remaining - ossBps;
    return Object.freeze({
      dataModelersBps: request.modelerPoolBps,
      openSourceOriginatorsBps: ossBps,
      verifiedNgosBps: ngoBps,
      ecbytsPlatformFeeBps: 0,
    });
  }

  return CANONICAL_PRIZE_SPLIT_BPS;
}

/**
 * Exact BigInt Hamilton / Largest-Remainder apportionment.
 * Mathematically guarantees sum(allocated) === totalCents whenever totalWeight > 0n.
 */
export function apportionLargestRemainderBigInt(
  totalCents: bigint,
  weightedTargets: readonly WeightedTargetBigInt[],
): ReadonlyMap<string, bigint> {
  if (totalCents < 0n) {
    throw new RangeError('totalCents must be a non-negative BigInt.');
  }
  const result = new Map<string, bigint>();
  let totalWeight = 0n;
  for (const target of weightedTargets) {
    if (target.weight < 0n) {
      throw new RangeError(`Weight for "${target.id}" must be non-negative.`);
    }
    totalWeight += target.weight;
    result.set(target.id, 0n);
  }

  if (totalCents === 0n || totalWeight === 0n) {
    return result;
  }

  const remainders: { readonly id: string; readonly rem: bigint; readonly weight: bigint }[] = [];
  let distributed = 0n;

  for (const target of weightedTargets) {
    if (target.weight === 0n) continue;
    const numer = totalCents * target.weight;
    const base = numer / totalWeight;
    const rem = numer % totalWeight;
    result.set(target.id, (result.get(target.id) ?? 0n) + base);
    distributed += base;
    remainders.push({ id: target.id, rem, weight: target.weight });
  }

  let leftover = totalCents - distributed;
  remainders.sort((a, b) => {
    if (b.rem !== a.rem) return b.rem > a.rem ? 1 : -1;
    if (b.weight !== a.weight) return b.weight > a.weight ? 1 : -1;
    return compareAscii(a.id, b.id);
  });

  for (let i = 0; i < remainders.length && leftover > 0n; i += 1) {
    const entry = remainders[i];
    if (entry === undefined) break;
    result.set(entry.id, (result.get(entry.id) ?? 0n) + 1n);
    leftover -= 1n;
  }

  return result;
}

/**
 * Exact BigInt canonical 80% / 15% / 5% proportional prize split with strictly 0n Ecbyts fee.
 * Guarantees:
 *   sum(modelersCents) + sum(openSourceOriginatorsCents) + sum(ngoCents) === poolTotalCents
 *   AND ecbytsPlatformFeeCents === 0n (when at least one eligible Data Modeler exists).
 */
export function computeCanonicalPrizeSplitBigInt(
  input: CanonicalPrizeSplitBigIntInput,
): CanonicalPrizeSplitBigIntResult {
  if (input.poolTotalCents <= 0n) {
    throw new RangeError('poolTotalCents must be a positive BigInt.');
  }

  const splitBps = input.splitBps ?? CANONICAL_PRIZE_SPLIT_BPS;
  if (splitBps.ecbytsPlatformFeeBps !== 0) {
    throw new RangeError('FORBIDDEN_NON_ZERO_PLATFORM_FEE: Ecbyts fee must be strictly 0n.');
  }
  if (
    splitBps.dataModelersBps +
      splitBps.openSourceOriginatorsBps +
      splitBps.verifiedNgosBps !==
    PRIZE_BPS_TOTAL
  ) {
    throw new RangeError('Canonical prize split bps must sum to 10000.');
  }

  const hasEligibleOpenSourceKeys = input.openSourceOriginatorWeights.some((w) => w.weight > 0n);
  const fallbackPolicy: EmptyOpenSourceKeysFallbackPolicy =
    input.emptyOpenSourceKeysFallback ?? 'data_modelers_pool';

  let openSourceFallbackApplied: OpenSourceEmptyFallbackApplied = 'none';
  let effectiveModelerBps = BigInt(splitBps.dataModelersBps);
  let effectiveOssBps = BigInt(splitBps.openSourceOriginatorsBps);
  const effectiveNgoBps = BigInt(splitBps.verifiedNgosBps);

  let effectiveOssTargets: readonly WeightedTargetBigInt[] = input.openSourceOriginatorWeights;
  if (!hasEligibleOpenSourceKeys && effectiveOssBps > 0n) {
    if (fallbackPolicy === 'data_modelers_pool') {
      openSourceFallbackApplied = 'data_modelers_pool';
      effectiveModelerBps += effectiveOssBps;
      effectiveOssBps = 0n;
      effectiveOssTargets = [];
    } else {
      openSourceFallbackApplied = 'open_source_commons_reserve';
      const reserveId =
        input.openSourceCommonsReserveAccountId?.trim() || DEFAULT_OPEN_SOURCE_COMMONS_RESERVE_ID;
      effectiveOssTargets = [Object.freeze({ id: reserveId, weight: 1n })];
    }
  }

  const hasEligibleNgos = input.ngoWeights.some((w) => w.weight > 0n);
  const effectiveNgoTargets: readonly WeightedTargetBigInt[] =
    hasEligibleNgos || effectiveNgoBps === 0n
      ? input.ngoWeights
      : [
          Object.freeze({
            id: input.ngoEscrowAccountId?.trim() || DEFAULT_VERIFIED_NGO_ESCROW_ID,
            weight: 1n,
          }),
        ];

  const bucketAllocation = apportionLargestRemainderBigInt(input.poolTotalCents, [
    { id: 'data_modelers', weight: effectiveModelerBps },
    { id: 'open_source_originators', weight: effectiveOssBps },
    { id: 'verified_ngos', weight: effectiveNgoBps },
  ]);

  const modelersPoolCents = bucketAllocation.get('data_modelers') ?? 0n;
  const openSourceOriginatorsPoolCents = bucketAllocation.get('open_source_originators') ?? 0n;
  const ngoPoolCents = bucketAllocation.get('verified_ngos') ?? 0n;

  const modelersAlloc = apportionLargestRemainderBigInt(modelersPoolCents, input.modelerWeights);
  const ossAlloc = apportionLargestRemainderBigInt(openSourceOriginatorsPoolCents, effectiveOssTargets);
  const ngoAlloc = apportionLargestRemainderBigInt(ngoPoolCents, effectiveNgoTargets);

  const modelerPayoutsCents = Object.freeze(
    input.modelerWeights.map((t) =>
      Object.freeze({
        id: t.id,
        weight: t.weight,
        cents: modelersAlloc.get(t.id) ?? 0n,
      }),
    ),
  );
  const openSourceOriginatorPayoutsCents = Object.freeze(
    effectiveOssTargets.map((t) =>
      Object.freeze({
        id: t.id,
        weight: t.weight,
        cents: ossAlloc.get(t.id) ?? 0n,
      }),
    ),
  );
  const ngoPayoutsCents = Object.freeze(
    effectiveNgoTargets.map((t) =>
      Object.freeze({
        id: t.id,
        weight: t.weight,
        cents: ngoAlloc.get(t.id) ?? 0n,
      }),
    ),
  );

  const sumModelersCents = modelerPayoutsCents.reduce((s, p) => s + p.cents, 0n);
  const sumOpenSourceOriginatorsCents = openSourceOriginatorPayoutsCents.reduce(
    (s, p) => s + p.cents,
    0n,
  );
  const sumNgoCents = ngoPayoutsCents.reduce((s, p) => s + p.cents, 0n);

  const ecbytsPlatformFeeCents = 0n as const;
  const hasEligibleModelers = input.modelerWeights.some((w) => w.weight > 0n);
  const conservedExactCents = hasEligibleModelers
    ? sumModelersCents + sumOpenSourceOriginatorsCents + sumNgoCents === input.poolTotalCents &&
      ecbytsPlatformFeeCents === 0n
    : sumModelersCents === 0n &&
      sumOpenSourceOriginatorsCents === openSourceOriginatorsPoolCents &&
      sumNgoCents === ngoPoolCents &&
      ecbytsPlatformFeeCents === 0n;

  return Object.freeze({
    poolTotalCents: input.poolTotalCents,
    modelersPoolCents,
    openSourceOriginatorsPoolCents,
    ngoPoolCents,
    ecbytsPlatformFeeCents,
    openSourceFallbackApplied,
    modelerPayoutsCents,
    openSourceOriginatorPayoutsCents,
    ngoPayoutsCents,
    sumModelersCents,
    sumOpenSourceOriginatorsCents,
    sumNgoCents,
    conservedExactCents,
  });
}

export async function sanitizeAndBlindSubmission(
  input: RawModelerSubmissionInput,
  projectBlindSalt: string,
  formalObjective?: EcbtLean4PrizeObjectiveRef,
): Promise<BlindSanitizationResult> {
  if (
    !input.submissionId.trim() ||
    !input.requestId.trim() ||
    !input.modelerId.trim() ||
    !input.deliverableTitle.trim() ||
    !projectBlindSalt.trim()
  ) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_SUBMISSION_INPUT',
      reasons: Object.freeze(['Campos obrigatórios da submissão ou salt cego do projeto ausentes.']),
    });
  }

  if (!input.l1InvariantsPassed) {
    return Object.freeze({
      ok: false,
      errorCode: 'L1_PHYSICAL_INVARIANTS_REQUIRED',
      reasons: Object.freeze([
        'A entrega deve passar nos invariantes físicos L1 (.ecbt v2) antes de entrar na fila cega do RT.',
      ]),
    });
  }

  const normalizedLeanBundleHash =
    typeof input.lean4ProofBundleSha256 === 'string' &&
    /^[0-9a-f]{64}$/i.test(input.lean4ProofBundleSha256.trim())
      ? input.lean4ProofBundleSha256.trim().toLowerCase()
      : null;
  const normalizedLeanMandateHash =
    typeof input.lean4MandateSha256 === 'string' &&
    /^[0-9a-f]{64}$/i.test(input.lean4MandateSha256.trim())
      ? input.lean4MandateSha256.trim().toLowerCase()
      : null;
  const expectedMandateSha =
    formalObjective !== undefined &&
    typeof formalObjective.mandateSha256 === 'string' &&
    /^[0-9a-f]{64}$/i.test(formalObjective.mandateSha256.trim())
      ? formalObjective.mandateSha256.trim().toLowerCase()
      : null;
  const expectedObjectiveLeanSha =
    formalObjective !== undefined &&
    typeof formalObjective.objectiveLeanSha256 === 'string' &&
    /^[0-9a-f]{64}$/i.test(formalObjective.objectiveLeanSha256.trim())
      ? formalObjective.objectiveLeanSha256.trim().toLowerCase()
      : null;

  let formalObjectiveBindingOk = true;
  if (formalObjective !== undefined) {
    if (input.lean4MandateSha256 !== undefined) {
      formalObjectiveBindingOk =
        expectedMandateSha !== null &&
        normalizedLeanMandateHash !== null &&
        normalizedLeanMandateHash === expectedMandateSha;
    } else {
      formalObjectiveBindingOk =
        expectedObjectiveLeanSha !== null &&
        normalizedLeanBundleHash !== null &&
        normalizedLeanBundleHash === expectedObjectiveLeanSha;
    }
  }

  const formalLeanProofVerified =
    input.lean4ZeroSorryVerified === true &&
    input.lean4ObjectiveSatisfied === true &&
    normalizedLeanBundleHash !== null &&
    formalObjectiveBindingOk;

  const requireFormalLean =
    formalObjective?.requireZeroSorryLeanProof === true ||
    input.requireFormalLeanObjective === true;

  if (requireFormalLean && !formalLeanProofVerified) {
    return Object.freeze({
      ok: false,
      errorCode: 'LEAN4_OBJECTIVE_PROOF_REQUIRED',
      reasons: Object.freeze([
        'Este desafio exige prova formal Lean 4 sem sorry/axiom vinculada ao mandato do RL e RT antes de entrar na fila cega do RT.',
      ]),
    });
  }

  const effectiveFormalMandateSha = formalLeanProofVerified
    ? (normalizedLeanMandateHash ?? expectedMandateSha)
    : null;

  const executorKind: ModelerExecutorKind = input.executorKind ?? 'human';
  const executorModelLabel = (input.executorModelLabel ?? '').trim() || defaultExecutorLabel(executorKind);

  const strippedKeys = new Set<string>([
    'modelerId',
    'modelerDisplayName',
    'modelerEmail',
    'executorKind',
    'executorModelLabel',
    ...(input.modelerHandle ? ['modelerHandle'] : []),
  ]);
  const sanitizedPayload = stripIdentityKeysDeep(input.artifactPayload, strippedKeys);

  const reviewableText = [
    input.deliverableTitle,
    input.technicalSummary,
    input.methodologyNotes ?? '',
    JSON.stringify(sanitizedPayload),
  ].join('\n');

  const reasons: string[] = [];

  for (const rule of IDENTITY_LEAK_PATTERNS) {
    if (rule.re.test(reviewableText)) {
      reasons.push(`Identificação bloqueada (${rule.label}): entregas ao RT devem ser 100% descaracterizadas (sem autor nem modelo de IA/humano).`);
    }
  }

  const normReviewable = normalizeTokenForLeakScan(reviewableText);
  const literalProbes = [
    input.modelerDisplayName,
    input.modelerEmail,
    input.modelerHandle ?? '',
    input.modelerId,
  ]
    .map(normalizeTokenForLeakScan)
    .filter((tok) => tok.length >= 4);

  for (const probe of literalProbes) {
    if (normReviewable.includes(probe)) {
      reasons.push(
        'Texto da entrega contém identificador literal do Data Modeler — bloqueado para preservar avaliação 100% cega.',
      );
      break;
    }
  }

  if (reasons.length > 0) {
    return Object.freeze({
      ok: false,
      errorCode: 'BLIND_IDENTITY_LEAK_BLOCKED',
      reasons: Object.freeze(reasons),
    });
  }

  const normalizedFinalEcbt =
    typeof input.finalEcbtScoreBrl === 'number' && Number.isFinite(input.finalEcbtScoreBrl) && input.finalEcbtScoreBrl >= 0
      ? Math.round(input.finalEcbtScoreBrl * 100) / 100
      : null;

  const normalizedMetaProfile: PrizeMetaComplexityInput | undefined =
    input.metaComplexityProfile !== undefined &&
    input.metaComplexityProfile !== null &&
    typeof input.metaComplexityProfile === 'object'
      ? Object.freeze({
          usefulStructuralBits: Number.isFinite(input.metaComplexityProfile.usefulStructuralBits)
            ? Math.max(0, Math.round(input.metaComplexityProfile.usefulStructuralBits))
            : 0,
          modelResidueBloatBits: Number.isFinite(input.metaComplexityProfile.modelResidueBloatBits)
            ? Math.max(0, Math.round(input.metaComplexityProfile.modelResidueBloatBits))
            : 0,
          verifiedImpactGainBps: Number.isFinite(input.metaComplexityProfile.verifiedImpactGainBps)
            ? Math.max(
                0,
                Math.min(10000, Math.round(input.metaComplexityProfile.verifiedImpactGainBps)),
              )
            : 0,
        })
      : undefined;

  const computedMetaSummary =
    normalizedMetaProfile !== undefined
      ? (() => {
          const u = normalizedMetaProfile.usefulStructuralBits;
          const b = normalizedMetaProfile.modelResidueBloatBits;
          const g = normalizedMetaProfile.verifiedImpactGainBps;
          const net = Math.max(0, u - 2 * b);
          const denom = u + 2 * b;
          const purityBps = denom === 0 ? 0 : Math.floor((u * 10000) / denom);
          const meritUnits =
            g === 0
              ? 0
              : Number((BigInt(net) * BigInt(g) * BigInt(purityBps)) / 100_000n);
          return { purityBps, meritUnits };
        })()
      : undefined;

  const aliasDigest = await sha256HexFromCanonicalJson({
    domain: 'ecbyts.blind-alias/v1',
    salt: projectBlindSalt,
    requestId: input.requestId,
    submissionId: input.submissionId,
    ecbtDigest: input.ecbtV2DigestSha256,
  });
  const blindAlias = `SUB-${aliasDigest.slice(0, 8).toUpperCase()}`;

  const sanitizedArtifactHashSha256 = await sha256HexFromCanonicalJson({
    requestId: input.requestId,
    deliverableTitle: input.deliverableTitle.trim(),
    technicalSummary: input.technicalSummary.trim(),
    methodologyNotes: (input.methodologyNotes ?? '').trim(),
    finalEcbtScoreBrl: normalizedFinalEcbt,
    sanitizedPayload,
    ...(normalizedMetaProfile !== undefined ? { metaComplexityProfile: normalizedMetaProfile } : {}),
  });

  const blindSortKey = await sha256HexFromCanonicalJson({
    domain: 'ecbyts.blind-order/v1',
    salt: projectBlindSalt,
    blindAlias,
    sanitizedArtifactHashSha256,
  });

  const sealedAtHashSha256 = await sha256HexFromCanonicalJson({
    domain: 'ecbyts.sealed-vault/v2',
    blindAlias,
    submissionId: input.submissionId,
    requestId: input.requestId,
    modelerId: input.modelerId,
    executorKind,
    executorModelLabel,
    modelingComputeFootprintBrl: input.modelingComputeFootprintBrl ?? 0,
    isInternalPlatformSeat: Boolean(input.isInternalPlatformSeat),
    ...(formalLeanProofVerified
      ? {
          formalLeanProofVerified: true,
          formalLeanBundleSha256: normalizedLeanBundleHash,
          formalLeanMandateSha256: effectiveFormalMandateSha,
        }
      : {}),
    ...(normalizedMetaProfile !== undefined && computedMetaSummary !== undefined
      ? {
          metaComplexityProfile: normalizedMetaProfile,
          verifiedMetaPurityBps: computedMetaSummary.purityBps,
          verifiedMetaMeritUnits: computedMetaSummary.meritUnits,
        }
      : {}),
  });

  return Object.freeze({
    ok: true,
    rtBlindPacket: Object.freeze({
      blindAlias,
      requestId: input.requestId,
      deliverableTitle: input.deliverableTitle.trim(),
      technicalSummary: input.technicalSummary.trim(),
      methodologyNotes: (input.methodologyNotes ?? '').trim(),
      finalEcbtScoreBrl: normalizedFinalEcbt,
      l1InvariantsPassed: true,
      ...(formalLeanProofVerified
        ? {
            formalLeanProofVerified: true,
            formalLeanBundleSha256: normalizedLeanBundleHash,
            ...(effectiveFormalMandateSha !== null
              ? { formalLeanMandateSha256: effectiveFormalMandateSha }
              : {}),
          }
        : {}),
      ...(normalizedMetaProfile !== undefined && computedMetaSummary !== undefined
        ? {
            metaComplexityProfile: normalizedMetaProfile,
            verifiedMetaPurityBps: computedMetaSummary.purityBps,
            verifiedMetaMeritUnits: computedMetaSummary.meritUnits,
          }
        : {}),
      sanitizedArtifactHashSha256,
      blindSortKey,
    }),
    sealedIdentity: Object.freeze({
      blindAlias,
      submissionId: input.submissionId,
      requestId: input.requestId,
      modelerId: input.modelerId,
      executorKind,
      executorModelLabel,
      ...(typeof input.modelingComputeFootprintBrl === 'number'
        ? { modelingComputeFootprintBrl: input.modelingComputeFootprintBrl }
        : {}),
      isInternalPlatformSeat: Boolean(input.isInternalPlatformSeat),
      formalLeanProofVerified,
      formalLeanBundleSha256: formalLeanProofVerified ? normalizedLeanBundleHash : null,
      formalLeanMandateSha256: effectiveFormalMandateSha,
      ...(normalizedMetaProfile !== undefined && computedMetaSummary !== undefined
        ? {
            metaComplexityProfile: normalizedMetaProfile,
            verifiedMetaPurityBps: computedMetaSummary.purityBps,
            verifiedMetaMeritUnits: computedMetaSummary.meritUnits,
          }
        : {}),
      sealedAtHashSha256,
    }),
    strippedFields: Object.freeze([...strippedKeys].sort(compareAscii)),
  });
}

export function buildRtBlindReviewQueue(
  blindPackets: readonly BlindSubmissionForRt[],
): readonly BlindSubmissionForRt[] {
  return Object.freeze(
    [...blindPackets].sort((a, b) => compareAscii(a.blindSortKey, b.blindSortKey)),
  );
}

export function verifyZeroIdentityLeakInRtView(
  rtQueue: readonly BlindSubmissionForRt[],
  forbiddenIdentityTokens: readonly string[],
): ZeroLeakVerificationReport {
  const rawJson = JSON.stringify(rtQueue);
  const serialized = normalizeTokenForLeakScan(rawJson);
  const leaked: string[] = [];

  for (const rawToken of forbiddenIdentityTokens) {
    const norm = normalizeTokenForLeakScan(rawToken);
    if (norm.length >= 4 && serialized.includes(norm)) {
      leaked.push(rawToken);
    }
  }

  for (const rule of IDENTITY_LEAK_PATTERNS) {
    if (rule.re.test(rawJson)) {
      leaked.push(`pattern:${rule.label}`);
    }
  }

  return Object.freeze({
    ok: leaked.length === 0,
    checkedPacketsCount: rtQueue.length,
    leakedTokensFound: Object.freeze(leaked),
  });
}

const RT_COUNCIL_REGISTRY_REGEX =
  /^(?:CREA|CRQ|CFT|CRT|CAU|CRBIO|CRMV|CRN)(?:-(?:[A-Z]{2}|[IVX]{1,4}|\d{1,2})|\s+[A-Z]{2})?[\s-/:]*[A-Z]?(\d{4,12})(?:[-/][A-Za-z0-9]{1,4})?$/i;
const RT_REGISTRY_PLACEHOLDER_REGEX =
  /(?:^|[\s:/_-])(?:PLACEHOLDER|TODO|TBD|FAKE|DUMMY|NONE|NULL|UNKNOWN|PENDING|N\/A|AI[-_ ]?(?:BOT|MODEL|AGENT))(?:$|[\s:/_-])/i;

/**
 * Mandatory Human Judgment fail-closed validator (AT-150, AT-155):
 * Requires a non-empty recognized Brazilian technical council registration code by default
 * (CREA, CRQ, CFT/CRT, CAU, CRBIO, CRMV, CRN) with >= 4 non-zero digits and >= 6 chars.
 * When a non-BR jurisdiction is explicitly declared (e.g. US-CA, EU, GLOBAL), accepts valid
 * universal professional credentials validated by `isValidUniversalTechnicalCredential` while
 * still rejecting placeholders (`TBD`, `N/A`, `0000`, `AI-BOT`, etc.) fail-closed.
 */
export function isValidRtReviewerRegistryCode(
  rawCode: unknown,
  options?: { readonly jurisdictionCode?: string },
): boolean {
  if (typeof rawCode !== 'string') {
    return false;
  }
  const trimmed = rawCode.trim();
  if (trimmed.length < 6 || trimmed.length > 64) {
    return false;
  }
  if (RT_REGISTRY_PLACEHOLDER_REGEX.test(trimmed)) {
    return false;
  }
  const match = RT_COUNCIL_REGISTRY_REGEX.exec(trimmed);
  if (match !== null) {
    const digits = match[1] ?? '';
    return digits.length >= 4 && !/^0+$/.test(digits);
  }

  const jurisdiction =
    typeof options?.jurisdictionCode === 'string'
      ? options.jurisdictionCode.trim().toUpperCase()
      : '';
  if (jurisdiction.length > 0 && !jurisdiction.startsWith('BR')) {
    const sepMatch =
      /^([A-Za-z][A-Za-z0-9._/-]{1,39})[\s:]+([A-Za-z0-9._/-]{4,48})$/.exec(trimmed) ??
      /^([A-Za-z][A-Za-z0-9._/-]{1,39})-([A-Za-z0-9._/]{4,48})$/.exec(trimmed);
    if (sepMatch === null) {
      return false;
    }
    const scheme = sepMatch[1] ?? '';
    const code = sepMatch[2] ?? '';
    return isValidUniversalTechnicalCredential(scheme, code);
  }

  return false;
}

export async function settleBlindPrizePool(
  request: ServicePrizeRequest,
  sealedIdentities: readonly SealedModelerIdentityRecord[],
  rtDecisions: readonly RtBlindReviewDecision[],
  options?: BlindPrizeSettlementOptions,
): Promise<BlindPrizeSettlementLedger> {
  if (!request.reviewLocked) {
    throw new Error('BLIND_REVIEW_NOT_LOCKED: unblinding and settlement require locked RT evaluation.');
  }
  if (!Number.isSafeInteger(request.grossPrizeCents) || request.grossPrizeCents <= 0) {
    throw new RangeError('grossPrizeCents must be a positive safe integer in BRL centavos.');
  }
  if (!Array.isArray(rtDecisions) || rtDecisions.length === 0) {
    throw new Error(
      'MANDATORY_HUMAN_JUDGMENT_RT_REQUIRED: at least one human RT decision with a valid council registry code is required before settlement.',
    );
  }

  const splitBps = resolvePrizeSplitPolicy(request);
  const executorWeightPolicyBps = resolveExecutorWeightPolicy(request.executorWeightBpsByKind);

  const identityByAlias = new Map<string, SealedModelerIdentityRecord>();
  for (const rec of sealedIdentities) {
    if (rec.requestId !== request.requestId) continue;
    identityByAlias.set(rec.blindAlias, rec);
  }

  interface EvaluatedDecision {
    readonly decision: RtBlindReviewDecision;
    readonly identity: SealedModelerIdentityRecord;
    readonly executorKind: ModelerExecutorKind;
    readonly executorModelLabel: string;
    readonly l1InvariantsPassed: boolean;
    readonly conceptualModelCorrect: boolean;
    readonly accuracyHitsPct: number;
    readonly verifiedFinalEcbtScoreBrl: number | null;
    readonly baseWeight: number;
  }

  const seenAliases = new Set<string>();
  const evaluated: EvaluatedDecision[] = [];
  const formalJurisdiction =
    typeof request.formalLeanObjective?.jurisdictionCode === 'string'
      ? request.formalLeanObjective.jurisdictionCode.trim().toUpperCase()
      : '';
  const rtValidationOptions =
    formalJurisdiction.length > 0 && !formalJurisdiction.startsWith('BR')
      ? { jurisdictionCode: formalJurisdiction }
      : undefined;

  for (const decision of rtDecisions) {
    if (!isValidRtReviewerRegistryCode(decision.rtReviewerRegistryCode, rtValidationOptions)) {
      throw new Error(
        `MANDATORY_HUMAN_JUDGMENT_RT_REQUIRED: blindAlias ${decision.blindAlias} requires a valid RT council registry or jurisdiction technical credential code (min 6 chars, zero placeholders/AI identifiers).`,
      );
    }
    if (seenAliases.has(decision.blindAlias)) {
      throw new Error(`DUPLICATE_RT_DECISION: blindAlias ${decision.blindAlias} evaluated twice.`);
    }
    seenAliases.add(decision.blindAlias);

    const identity = identityByAlias.get(decision.blindAlias);
    if (!identity) {
      throw new Error(`UNKNOWN_BLIND_ALIAS: ${decision.blindAlias} not found in sealed identity vault.`);
    }

    if (
      request.formalLeanObjective?.requireZeroSorryLeanProof === true &&
      decision.verdict !== 'rejected'
    ) {
      if (identity.formalLeanProofVerified !== true) {
        throw new Error(
          `LEAN4_OBJECTIVE_PROOF_REQUIRED: approved submission ${decision.blindAlias} lacks a verified zero-sorry Lean 4 proof for objective ${request.formalLeanObjective.objectiveId}.`,
        );
      }
      const expectedMandateSha =
        typeof request.formalLeanObjective.mandateSha256 === 'string'
          ? request.formalLeanObjective.mandateSha256.trim().toLowerCase()
          : '';
      const expectedBundleSha =
        typeof request.formalLeanObjective.objectiveLeanSha256 === 'string'
          ? request.formalLeanObjective.objectiveLeanSha256.trim().toLowerCase()
          : '';
      const sealedMandateSha =
        typeof identity.formalLeanMandateSha256 === 'string'
          ? identity.formalLeanMandateSha256.trim().toLowerCase()
          : '';
      const sealedBundleSha =
        typeof identity.formalLeanBundleSha256 === 'string'
          ? identity.formalLeanBundleSha256.trim().toLowerCase()
          : '';
      const hasValidExpectedMandate = /^[0-9a-f]{64}$/.test(expectedMandateSha);
      const hasValidExpectedBundle = /^[0-9a-f]{64}$/.test(expectedBundleSha);
      if (!hasValidExpectedMandate && !hasValidExpectedBundle) {
        throw new Error(
          `LEAN4_OBJECTIVE_PROOF_REQUIRED: challenge objective ${request.formalLeanObjective.objectiveId} lacks a valid 64-hex mandateSha256 or objectiveLeanSha256.`,
        );
      }
      if (hasValidExpectedMandate) {
        if (sealedMandateSha !== expectedMandateSha) {
          throw new Error(
            `LEAN4_OBJECTIVE_PROOF_REQUIRED: approved submission ${decision.blindAlias} Lean 4 mandate SHA-256 missing or mismatched for challenge objective ${request.formalLeanObjective.objectiveId}.`,
          );
        }
        if (sealedBundleSha.length > 0 && !/^[0-9a-f]{64}$/.test(sealedBundleSha)) {
          throw new Error(
            `LEAN4_OBJECTIVE_PROOF_REQUIRED: approved submission ${decision.blindAlias} Lean 4 proof bundle SHA-256 is malformed.`,
          );
        }
      } else if (hasValidExpectedBundle && sealedBundleSha !== expectedBundleSha) {
        throw new Error(
          `LEAN4_OBJECTIVE_PROOF_REQUIRED: approved submission ${decision.blindAlias} Lean 4 bundle SHA-256 missing or mismatched for challenge objective ${request.formalLeanObjective.objectiveId}.`,
        );
      }
    }

    const executorKind: ModelerExecutorKind = identity.executorKind ?? 'human';
    const executorModelLabel =
      (identity.executorModelLabel ?? '').trim() || defaultExecutorLabel(executorKind);

    const l1InvariantsPassed = decision.l1InvariantsPassed !== false;
    const conceptualModelCorrect =
      !l1InvariantsPassed || decision.verdict === 'rejected'
        ? false
        : (decision.conceptualModelCorrect ?? decision.verdict === 'approved_on_path');

    const rawAcc =
      !l1InvariantsPassed || decision.verdict === 'rejected'
        ? 0
        : (decision.accuracyHitsPct ?? 100);
    const accuracyHitsPct = Math.max(0, Math.min(100, Math.round(rawAcc)));

    const verifiedFinalEcbtScoreBrl =
      typeof decision.verifiedFinalEcbtScoreBrl === 'number' &&
      Number.isFinite(decision.verifiedFinalEcbtScoreBrl) &&
      decision.verifiedFinalEcbtScoreBrl >= 0
        ? Math.round(decision.verifiedFinalEcbtScoreBrl * 100) / 100
        : null;

    // Anti-gaming & L1 gate: failing L1 OR wrong conceptual model always receives 0 weight.
    const rawBaseWeight = weightForRtVerdict(decision.verdict);
    const baseWeight =
      !l1InvariantsPassed || (decision.verdict === 'approved_on_path' && !conceptualModelCorrect)
        ? PRIZE_WEIGHT_REJECTED
        : rawBaseWeight;

    evaluated.push({
      decision,
      identity,
      executorKind,
      executorModelLabel,
      l1InvariantsPassed,
      conceptualModelCorrect,
      accuracyHitsPct,
      verifiedFinalEcbtScoreBrl,
      baseWeight,
    });
  }

  // Valid ECBT Score cohort: external submissions with L1 OK + correct Conceptual Model + approved_on_path
  const validEcbtCohort = evaluated.filter(
    (item) =>
      !item.identity.isInternalPlatformSeat &&
      item.l1InvariantsPassed &&
      item.decision.verdict === 'approved_on_path' &&
      item.conceptualModelCorrect &&
      item.baseWeight > 0 &&
      item.verifiedFinalEcbtScoreBrl !== null,
  );

  let minValidEcbt = Number.POSITIVE_INFINITY;
  let maxValidEcbt = Number.NEGATIVE_INFINITY;
  for (const item of validEcbtCohort) {
    const val = item.verifiedFinalEcbtScoreBrl as number;
    if (val < minValidEcbt) minValidEcbt = val;
    if (val > maxValidEcbt) maxValidEcbt = val;
  }

  interface ScoredSubmission {
    readonly evalItem: EvaluatedDecision;
    readonly ecbtEfficiencyMultiplierBps: number;
    readonly executorMultiplierBps: number;
    readonly metaComplexityMultiplierBps: number;
    readonly metaPurityBps: number | null;
    readonly compositeMeritPoints: number;
  }

  const scored: ScoredSubmission[] = evaluated.map((evalItem) => {
    const isValidConceptualWithEcbt =
      !evalItem.identity.isInternalPlatformSeat &&
      evalItem.l1InvariantsPassed &&
      evalItem.decision.verdict === 'approved_on_path' &&
      evalItem.conceptualModelCorrect &&
      evalItem.baseWeight > 0 &&
      evalItem.verifiedFinalEcbtScoreBrl !== null;

    let ecbtEfficiencyMultiplierBps: number = PRIZE_BPS_TOTAL; // 1.00x default
    if (isValidConceptualWithEcbt && maxValidEcbt > minValidEcbt) {
      const val = evalItem.verifiedFinalEcbtScoreBrl as number;
      const savingsFraction = (maxValidEcbt - val) / (maxValidEcbt - minValidEcbt);
      ecbtEfficiencyMultiplierBps =
        PRIZE_BPS_TOTAL + Math.round(savingsFraction * PRIZE_ECBT_LOWEST_BONUS_MAX_BPS);
    }

    const executorMultiplierBps = executorWeightPolicyBps[evalItem.executorKind];

    const rawMeta =
      evalItem.decision.metaComplexityProfile ?? evalItem.identity.metaComplexityProfile;
    let metaComplexityMultiplierBps: number = PRIZE_BPS_TOTAL; // 10000 (1.00x exact backward-compatible default)
    let metaPurityBps: number | null = null;

    if (rawMeta !== undefined && rawMeta !== null && typeof rawMeta === 'object') {
      const u = Number.isFinite(rawMeta.usefulStructuralBits)
        ? Math.max(0, Math.round(rawMeta.usefulStructuralBits))
        : 0;
      const b = Number.isFinite(rawMeta.modelResidueBloatBits)
        ? Math.max(0, Math.round(rawMeta.modelResidueBloatBits))
        : 0;
      const gainBps = Number.isFinite(rawMeta.verifiedImpactGainBps)
        ? Math.max(0, Math.min(10000, Math.round(rawMeta.verifiedImpactGainBps)))
        : 0;
      const netSignal = Math.max(0, u - 2 * b);
      const denom = u + 2 * b;
      const purityBps = denom === 0 ? 0 : Math.floor((u * 10000) / denom);
      metaPurityBps = purityBps;

      if (!evalItem.l1InvariantsPassed || evalItem.baseWeight <= 0) {
        metaComplexityMultiplierBps = 0;
      } else if (gainBps === 0 && evalItem.decision.verdict !== 'approved_supporting') {
        metaComplexityMultiplierBps = 0;
      } else if (u <= 2 * b || gainBps === 0) {
        // Severe anti-residue haircut (0.25x) when bloated with >= 50% residue penalty
        metaComplexityMultiplierBps = 2500;
      } else if (purityBps < 8500) {
        // Proportional anti-residue penalty in [4000, 9500) bps (strictly < 1.00x)
        metaComplexityMultiplierBps =
          4000 + Math.floor(((purityBps - 5000) * 5500) / 3500);
      } else if (b > 0) {
        // Any non-zero residue is never bonused (< 1.00x)
        metaComplexityMultiplierBps = Math.min(
          9999,
          9500 + Math.floor(((purityBps - 8500) * 500) / 1500),
        );
      } else {
        // Clean zero-residue parsimony bonus up to 13000 bps (1.30x)
        const cappedConciseSignal = Math.min(64, netSignal);
        const parsimonyBonusBps = Math.floor(
          (cappedConciseSignal * gainBps * 3000) / (64 * 10000),
        );
        metaComplexityMultiplierBps = Math.min(13000, PRIZE_BPS_TOTAL + parsimonyBonusBps);
      }
    } else if (
      evalItem.decision.verifiedMetaPurityBps !== undefined &&
      Number.isFinite(evalItem.decision.verifiedMetaPurityBps)
    ) {
      metaPurityBps = Math.max(
        0,
        Math.min(10000, Math.round(evalItem.decision.verifiedMetaPurityBps)),
      );
    }

    let compositeMeritPoints = 0;
    if (
      !evalItem.identity.isInternalPlatformSeat &&
      evalItem.l1InvariantsPassed &&
      evalItem.baseWeight > 0 &&
      evalItem.accuracyHitsPct > 0 &&
      metaComplexityMultiplierBps > 0
    ) {
      if (rawMeta === undefined) {
        compositeMeritPoints = Math.max(
          1,
          Math.round(
            (evalItem.baseWeight *
              PRIZE_MERIT_UNIT_SCALE *
              evalItem.accuracyHitsPct *
              ecbtEfficiencyMultiplierBps *
              executorMultiplierBps) /
              (100 * PRIZE_BPS_TOTAL * PRIZE_BPS_TOTAL),
          ),
        );
      } else {
        const numer =
          BigInt(evalItem.baseWeight) *
          BigInt(PRIZE_MERIT_UNIT_SCALE) *
          BigInt(evalItem.accuracyHitsPct) *
          BigInt(ecbtEfficiencyMultiplierBps) *
          BigInt(executorMultiplierBps) *
          BigInt(metaComplexityMultiplierBps);
        const denomBig =
          100n * BigInt(PRIZE_BPS_TOTAL) * BigInt(PRIZE_BPS_TOTAL) * BigInt(PRIZE_BPS_TOTAL);
        const rounded = Number((numer + denomBig / 2n) / denomBig);
        compositeMeritPoints = Math.max(1, rounded);
      }
    }

    return {
      evalItem,
      ecbtEfficiencyMultiplierBps,
      executorMultiplierBps,
      metaComplexityMultiplierBps,
      metaPurityBps,
      compositeMeritPoints,
    };
  });

  const paretoCandidates = scored.filter(
    (s) =>
      !s.evalItem.identity.isInternalPlatformSeat &&
      s.evalItem.l1InvariantsPassed &&
      s.evalItem.decision.verdict === 'approved_on_path' &&
      s.evalItem.conceptualModelCorrect &&
      s.evalItem.verifiedFinalEcbtScoreBrl !== null &&
      s.compositeMeritPoints > 0,
  );

  let optimalWinnerScored: ScoredSubmission | null = null;
  if (paretoCandidates.length > 0) {
    const sortedPareto = [...paretoCandidates].sort((a, b) => {
      if (b.compositeMeritPoints !== a.compositeMeritPoints) {
        return b.compositeMeritPoints - a.compositeMeritPoints;
      }
      const ecbtA = a.evalItem.verifiedFinalEcbtScoreBrl as number;
      const ecbtB = b.evalItem.verifiedFinalEcbtScoreBrl as number;
      if (ecbtA !== ecbtB) return ecbtA - ecbtB;
      if (b.evalItem.accuracyHitsPct !== a.evalItem.accuracyHitsPct) {
        return b.evalItem.accuracyHitsPct - a.evalItem.accuracyHitsPct;
      }
      return compareAscii(a.evalItem.decision.blindAlias, b.evalItem.decision.blindAlias);
    });
    optimalWinnerScored = sortedPareto[0] ?? null;
  }

  const optimalAlias = optimalWinnerScored?.evalItem.decision.blindAlias ?? null;

  const submissionBreakdowns: readonly SubmissionSettlementBreakdown[] = Object.freeze(
    scored.map((s) =>
      Object.freeze({
        blindAlias: s.evalItem.decision.blindAlias,
        modelerId: s.evalItem.identity.modelerId,
        executorKind: s.evalItem.executorKind,
        executorModelLabel: s.evalItem.executorModelLabel,
        verdict: s.evalItem.decision.verdict,
        l1InvariantsPassed: s.evalItem.l1InvariantsPassed,
        conceptualModelCorrect: s.evalItem.conceptualModelCorrect,
        accuracyHitsPct: s.evalItem.accuracyHitsPct,
        verifiedFinalEcbtScoreBrl: s.evalItem.verifiedFinalEcbtScoreBrl,
        ecbtEfficiencyMultiplierBps: s.ecbtEfficiencyMultiplierBps,
        executorMultiplierBps: s.executorMultiplierBps,
        metaComplexityMultiplierBps: s.metaComplexityMultiplierBps,
        metaPurityBps: s.metaPurityBps,
        compositeMeritPoints: s.compositeMeritPoints,
        isOptimalConceptualLowestEcbt:
          optimalAlias !== null && s.evalItem.decision.blindAlias === optimalAlias,
      }),
    ),
  );

  interface Agg {
    readonly modelerId: string;
    readonly isInternalPlatformSeat: boolean;
    primaryExecutorKind: ModelerExecutorKind;
    readonly executorModelsSet: Set<string>;
    onPathCount: number;
    supportingCount: number;
    rejectedCount: number;
    conceptualModelCorrectCount: number;
    bestAccuracyHitsPct: number;
    lowestVerifiedEcbtScoreBrl: number | null;
    hasOptimalConceptualLowestEcbt: boolean;
    totalWeight: number;
    compositeMeritPoints: number;
  }

  const byModeler = new Map<string, Agg>();
  for (const s of scored) {
    const id = s.evalItem.identity.modelerId;
    let agg = byModeler.get(id);
    if (!agg) {
      agg = {
        modelerId: id,
        isInternalPlatformSeat: s.evalItem.identity.isInternalPlatformSeat,
        primaryExecutorKind: s.evalItem.executorKind,
        executorModelsSet: new Set<string>(),
        onPathCount: 0,
        supportingCount: 0,
        rejectedCount: 0,
        conceptualModelCorrectCount: 0,
        bestAccuracyHitsPct: 0,
        lowestVerifiedEcbtScoreBrl: null,
        hasOptimalConceptualLowestEcbt: false,
        totalWeight: 0,
        compositeMeritPoints: 0,
      };
      byModeler.set(id, agg);
    }

    agg.executorModelsSet.add(s.evalItem.executorModelLabel);
    if (
      s.evalItem.l1InvariantsPassed &&
      s.evalItem.decision.verdict === 'approved_on_path' &&
      s.evalItem.conceptualModelCorrect
    ) {
      agg.onPathCount += 1;
      agg.conceptualModelCorrectCount += 1;
    } else if (s.evalItem.l1InvariantsPassed && s.evalItem.decision.verdict === 'approved_supporting') {
      agg.supportingCount += 1;
      if (s.evalItem.conceptualModelCorrect) agg.conceptualModelCorrectCount += 1;
    } else {
      agg.rejectedCount += 1;
    }

    if (s.evalItem.accuracyHitsPct > agg.bestAccuracyHitsPct) {
      agg.bestAccuracyHitsPct = s.evalItem.accuracyHitsPct;
    }
    if (
      s.evalItem.l1InvariantsPassed &&
      s.evalItem.conceptualModelCorrect &&
      s.evalItem.verifiedFinalEcbtScoreBrl !== null &&
      (agg.lowestVerifiedEcbtScoreBrl === null ||
        s.evalItem.verifiedFinalEcbtScoreBrl < agg.lowestVerifiedEcbtScoreBrl)
    ) {
      agg.lowestVerifiedEcbtScoreBrl = s.evalItem.verifiedFinalEcbtScoreBrl;
    }
    if (optimalAlias !== null && s.evalItem.decision.blindAlias === optimalAlias) {
      agg.hasOptimalConceptualLowestEcbt = true;
      agg.primaryExecutorKind = s.evalItem.executorKind;
    }

    if (!s.evalItem.identity.isInternalPlatformSeat && s.evalItem.l1InvariantsPassed) {
      agg.totalWeight += s.evalItem.baseWeight;
      agg.compositeMeritPoints += s.compositeMeritPoints;
    }
  }

  const allAggs = [...byModeler.values()].sort((a, b) =>
    b.compositeMeritPoints !== a.compositeMeritPoints
      ? b.compositeMeritPoints - a.compositeMeritPoints
      : compareAscii(a.modelerId, b.modelerId),
  );

  const totalEligibleWeight = allAggs.reduce((sum, item) => sum + item.totalWeight, 0);
  const totalCompositeMeritPoints = allAggs.reduce((sum, item) => sum + item.compositeMeritPoints, 0);

  // Compute verified free Open-Source .ecbt Key Lineage weights (15% bucket)
  // Anti-self-dealing guard: dependencies with elementsAdoptedCount <= 0 or where keyId/keySha256/originatorAccountId
  // matches a submitter's own submissionId on this prize request receive 0 weight.
  const requestSubmissionIds = new Set<string>();
  for (const rec of sealedIdentities) {
    if (rec.requestId === request.requestId && rec.submissionId.trim().length > 0) {
      requestSubmissionIds.add(rec.submissionId.trim());
    }
  }
  const rawEffectiveDependencies =
    options?.openSourceDependencies ?? request.openSourceDependencies ?? [];
  const effectiveDependencies = rawEffectiveDependencies.filter((dep) => {
    if (!Number.isSafeInteger(dep.elementsAdoptedCount) || dep.elementsAdoptedCount <= 0) {
      return false;
    }
    const maybeKeyId = (dep as EcbtDependencyRef & { readonly keyId?: string }).keyId;
    if (typeof maybeKeyId === 'string' && requestSubmissionIds.has(maybeKeyId.trim())) {
      return false;
    }
    if (requestSubmissionIds.has(dep.keySha256.trim())) {
      return false;
    }
    if (requestSubmissionIds.has(dep.originatorAccountId.trim())) {
      return false;
    }
    return true;
  });
  const ossLineage = computeOpenSourceKeyLineageWeights(effectiveDependencies);
  const ossByAccount = new Map(ossLineage.entries.map((entry) => [entry.originatorAccountId, entry]));

  // Compute Verified Environmental Open-Source ONGs weights (5% bucket)
  const effectiveNgos = options?.verifiedNgos ?? request.verifiedNgos ?? [];
  const ngoWeighting = computeNgoProportionalWeights(effectiveNgos);
  const ngoById = new Map(ngoWeighting.eligibleNgos.map((entry) => [entry.ngoId, entry]));

  const fallbackPolicy: EmptyOpenSourceKeysFallbackPolicy =
    options?.emptyOpenSourceKeysFallback ??
    request.emptyOpenSourceKeysFallback ??
    'data_modelers_pool';

  const bigSplit = computeCanonicalPrizeSplitBigInt({
    poolTotalCents: BigInt(request.grossPrizeCents),
    splitBps,
    modelerWeights: allAggs.map((a) => ({ id: a.modelerId, weight: BigInt(a.compositeMeritPoints) })),
    openSourceOriginatorWeights: ossLineage.entries.map((e) => ({
      id: e.originatorAccountId,
      weight: BigInt(e.weightUnits),
    })),
    ngoWeights: ngoWeighting.eligibleNgos.map((n) => ({
      id: n.ngoId,
      weight: BigInt(n.weightUnits),
    })),
    emptyOpenSourceKeysFallback: fallbackPolicy,
    ...(options?.openSourceCommonsReserveAccountId !== undefined
      ? { openSourceCommonsReserveAccountId: options.openSourceCommonsReserveAccountId }
      : {}),
    ...(options?.ngoEscrowAccountId !== undefined
      ? { ngoEscrowAccountId: options.ngoEscrowAccountId }
      : {}),
  });

  const modelerCentsById = new Map<string, number>();
  for (const p of bigSplit.modelerPayoutsCents) {
    modelerCentsById.set(p.id, Number(p.cents));
  }

  const payouts: readonly ModelerPrizePayoutLine[] = Object.freeze(
    allAggs.map((agg) => {
      const payoutCents = modelerCentsById.get(agg.modelerId) ?? 0;
      const shareRatioPct =
        totalCompositeMeritPoints > 0
          ? Math.round((agg.compositeMeritPoints / totalCompositeMeritPoints) * 10000) / 100
          : 0;
      return Object.freeze({
        modelerId: agg.modelerId,
        primaryExecutorKind: agg.primaryExecutorKind,
        executorModelsUsed: Object.freeze([...agg.executorModelsSet].sort(compareAscii)),
        onPathCount: agg.onPathCount,
        supportingCount: agg.supportingCount,
        rejectedCount: agg.rejectedCount,
        conceptualModelCorrectCount: agg.conceptualModelCorrectCount,
        bestAccuracyHitsPct: agg.bestAccuracyHitsPct,
        lowestVerifiedEcbtScoreBrl: agg.lowestVerifiedEcbtScoreBrl,
        hasOptimalConceptualLowestEcbt: agg.hasOptimalConceptualLowestEcbt,
        totalWeight: agg.totalWeight,
        compositeMeritPoints: agg.compositeMeritPoints,
        shareNumerator: agg.compositeMeritPoints,
        shareDenominator: totalCompositeMeritPoints,
        shareRatioPct,
        payoutCents,
        isInternalPlatformSeat: agg.isInternalPlatformSeat,
      });
    }),
  );

  const openSourceOriginatorPayouts: readonly OpenSourceOriginatorPayoutLine[] = Object.freeze(
    bigSplit.openSourceOriginatorPayoutsCents.map((alloc) => {
      const meta = ossByAccount.get(alloc.id);
      if (meta !== undefined) {
        return Object.freeze({
          originatorAccountId: meta.originatorAccountId,
          originatorDisplayName: meta.originatorDisplayName,
          keySha256s: meta.keySha256s,
          totalElementsAdopted: meta.totalElementsAdopted,
          weightUnits: meta.weightUnits,
          shareRatioPct: meta.shareRatioPct,
          payoutCents: Number(alloc.cents),
          isCommonsReserveFallback: false,
        });
      }
      return Object.freeze({
        originatorAccountId: alloc.id,
        originatorDisplayName: 'Reserva Auditada de Bens Comuns Open-Source .ecbt',
        keySha256s: Object.freeze([]),
        totalElementsAdopted: 0,
        weightUnits: Number(alloc.weight),
        shareRatioPct: 100,
        payoutCents: Number(alloc.cents),
        isCommonsReserveFallback: true,
      });
    }),
  );

  const ngoPayouts: readonly NgoPrizePayoutLine[] = Object.freeze(
    bigSplit.ngoPayoutsCents.map((alloc) => {
      const meta = ngoById.get(alloc.id);
      if (meta !== undefined) {
        return Object.freeze({
          ngoId: meta.ngoId,
          legalName: meta.legalName,
          tier: meta.tier,
          weightUnits: meta.weightUnits,
          shareRatioPct: meta.shareRatioPct,
          payoutCents: Number(alloc.cents),
          isEscrowFallback: false,
        });
      }
      return Object.freeze({
        ngoId: alloc.id,
        legalName: 'Fundo Escrowed de ONGs Ambientais Open-Source Verificadas',
        tier: 'escrow_verified_oss_ngo_pool',
        weightUnits: Number(alloc.weight),
        shareRatioPct: 100,
        payoutCents: Number(alloc.cents),
        isEscrowFallback: true,
      });
    }),
  );

  const optimalConceptualWinner: OptimalConceptualWinnerSummary | null =
    optimalWinnerScored !== null
      ? Object.freeze({
          blindAlias: optimalWinnerScored.evalItem.decision.blindAlias,
          modelerId: optimalWinnerScored.evalItem.identity.modelerId,
          executorKind: optimalWinnerScored.evalItem.executorKind,
          executorModelLabel: optimalWinnerScored.evalItem.executorModelLabel,
          accuracyHitsPct: optimalWinnerScored.evalItem.accuracyHitsPct,
          verifiedFinalEcbtScoreBrl: optimalWinnerScored.evalItem.verifiedFinalEcbtScoreBrl as number,
          ecbtSavingsVsHighestValidBrl:
            maxValidEcbt > (optimalWinnerScored.evalItem.verifiedFinalEcbtScoreBrl as number)
              ? Math.round(
                  (maxValidEcbt - (optimalWinnerScored.evalItem.verifiedFinalEcbtScoreBrl as number)) *
                    100,
                ) / 100
              : 0,
          ecbtEfficiencyMultiplierBps: optimalWinnerScored.ecbtEfficiencyMultiplierBps,
        })
      : null;

  const modelerPoolCents = Number(bigSplit.modelersPoolCents);
  const openSourceOriginatorsPoolCents = Number(bigSplit.openSourceOriginatorsPoolCents);
  const ngoPoolCents = Number(bigSplit.ngoPoolCents);
  const platformFeeCents = 0 as const;
  const ecbytsPlatformFeeCents = 0 as const;

  const receiptBody = {
    schemaVersion: BLIND_PRIZE_SCHEMA_VERSION,
    policyVersion: request.policyVersion,
    requestId: request.requestId,
    grossPrizeCents: request.grossPrizeCents,
    modelerPoolCents,
    openSourceOriginatorsPoolCents,
    ngoPoolCents,
    platformFeeCents,
    ecbytsPlatformFeeCents,
    splitBps,
    openSourceFallbackApplied: bigSplit.openSourceFallbackApplied,
    executorWeightPolicyBps,
    totalEligibleWeight,
    totalCompositeMeritPoints,
    optimalConceptualWinner,
    payouts,
    openSourceOriginatorPayouts,
    ngoPayouts,
  };
  const settlementReceiptSha256 = await sha256HexFromCanonicalJson(receiptBody);

  return Object.freeze({
    schemaVersion: BLIND_PRIZE_SCHEMA_VERSION,
    policyVersion: request.policyVersion,
    requestId: request.requestId,
    currency: request.currency,
    grossPrizeCents: request.grossPrizeCents,
    modelerPoolCents,
    openSourceOriginatorsPoolCents,
    ngoPoolCents,
    platformFeeCents,
    ecbytsPlatformFeeCents,
    splitBps,
    openSourceFallbackApplied: bigSplit.openSourceFallbackApplied,
    executorWeightPolicyBps,
    totalEligibleWeight,
    totalCompositeMeritPoints,
    optimalConceptualWinner,
    submissionBreakdowns,
    payouts,
    openSourceOriginatorPayouts,
    ngoPayouts,
    conservedExactCents: bigSplit.conservedExactCents,
    settlementReceiptSha256,
  });
}

export interface CanonicalPrizeExampleRow {
  readonly blindAlias: string;
  readonly internalModelerLabel: string;
  readonly executorKind: ModelerExecutorKind;
  readonly executorModelLabel: string;
  readonly deliverablePtBr: string;
  readonly verdict: RtBlindVerdict;
  readonly conceptualModelCorrect: boolean;
  readonly accuracyHitsPct: number;
  readonly verifiedFinalEcbtScoreBrl: number;
  readonly weight: number;
}

export const CANONICAL_PRIZE_EXAMPLE_GROSS_CENTS = 5_000_000 as const; // R$ 50.000,00

export const CANONICAL_PRIZE_EXAMPLE_SUBMISSIONS: readonly CanonicalPrizeExampleRow[] = Object.freeze([
  Object.freeze({
    blindAlias: 'SUB-0101',
    internalModelerLabel: 'Data Modeler A',
    executorKind: 'human_plus_ai',
    executorModelLabel: 'Humano + ecbt-small (local AGPL-3.0)',
    deliverablePtBr: 'Modelo conceitual 3D hidrogeológico + krigagem ótima com Sombra Lógica zerada',
    verdict: 'approved_on_path',
    conceptualModelCorrect: true,
    accuracyHitsPct: 98,
    verifiedFinalEcbtScoreBrl: 1_180_000,
    weight: PRIZE_WEIGHT_ON_PATH,
  }),
  Object.freeze({
    blindAlias: 'SUB-0207',
    internalModelerLabel: 'Data Modeler B',
    executorKind: 'ai_model',
    executorModelLabel: 'Modelo IA 13T (Nuvem Ecbyts)',
    deliverablePtBr: 'Modelo conceitual + avaliação de risco Tier 2 RBCA e metas SSTL verificadas',
    verdict: 'approved_on_path',
    conceptualModelCorrect: true,
    accuracyHitsPct: 95,
    verifiedFinalEcbtScoreBrl: 1_620_000,
    weight: PRIZE_WEIGHT_ON_PATH,
  }),
  Object.freeze({
    blindAlias: 'SUB-0142',
    internalModelerLabel: 'Data Modeler C',
    executorKind: 'ai_model',
    executorModelLabel: 'Agente IA Externo (via MCP)',
    deliverablePtBr: 'Análise de sensibilidade de poços de contorno (suporte aprovado)',
    verdict: 'approved_supporting',
    conceptualModelCorrect: true,
    accuracyHitsPct: 88,
    verifiedFinalEcbtScoreBrl: 1_760_000,
    weight: PRIZE_WEIGHT_SUPPORTING,
  }),
  Object.freeze({
    blindAlias: 'SUB-0315',
    internalModelerLabel: 'Data Modeler A',
    executorKind: 'human',
    executorModelLabel: 'Especialista Humano (Hidrogeologia)',
    deliverablePtBr: 'Plano ótimo de remediação e cubagem voxel incorporada ao modelo conceitual',
    verdict: 'approved_on_path',
    conceptualModelCorrect: true,
    accuracyHitsPct: 94,
    verifiedFinalEcbtScoreBrl: 1_410_000,
    weight: PRIZE_WEIGHT_ON_PATH,
  }),
  Object.freeze({
    blindAlias: 'SUB-0388',
    internalModelerLabel: 'Data Modeler D',
    executorKind: 'human',
    executorModelLabel: 'Especialista Humano (Estatística Ambiental)',
    deliverablePtBr: 'Verificação cruzada de estatística censurada <LD (Kaplan-Meier)',
    verdict: 'approved_supporting',
    conceptualModelCorrect: true,
    accuracyHitsPct: 92,
    verifiedFinalEcbtScoreBrl: 1_690_000,
    weight: PRIZE_WEIGHT_SUPPORTING,
  }),
]);
