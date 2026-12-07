// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-037).
// TUPLAx (Structured Environmental Provenance Tuple) Multi-Extractor Consensus Matrix
// with Normalized Shannon Disagreement Entropy and Immutable Human Adjudication Trail.

import { jcsCanonicalize, sha3_256Hex } from './custodyV2.ts';

export const DEFAULT_NUMERIC_RELATIVE_TOLERANCE = 0.01;
export const DEFAULT_ENTROPY_REVIEW_THRESHOLD = 0.75;
export const DEFAULT_MAJORITY_WEIGHT_THRESHOLD = 0.67;
export const DEFAULT_MIN_EXTRACTORS_FOR_UNANIMOUS = 2;

const FLOAT_BOUNDARY_EPSILON = 1e-12;

export type TuplaxValue = number | string;

export interface TuplaxRecord {
  readonly tupleId: string;
  readonly documentSha256: string;
  readonly pageNumber: number;
  readonly sourceTableRef: string;
  readonly entityKey: string;
  readonly parameterKey: string;
  readonly normalizedValue: TuplaxValue;
  readonly unit: string;
  readonly censored: boolean;
  readonly detectionLimit?: number;
  readonly extractedBy: string;
  readonly confidence: number; // 0..1
  readonly rawText?: string;
  readonly criticalField?: boolean;
}

export interface TuplaxCandidateSet {
  readonly extractorId: string;
  readonly extractorWeight?: number;
  readonly tuples: readonly TuplaxRecord[];
}

export interface TuplaxConsensusOptions {
  readonly numericRelativeTolerance?: number;
  readonly entropyReviewThreshold?: number;
  readonly majorityWeightThreshold?: number;
  readonly minExtractorsForUnanimous?: number;
  readonly criticalParameters?: readonly string[];
}

export type TuplaxConsensusStatus =
  | 'unanimous_auto_accepted'
  | 'majority_accepted_with_note'
  | 'conflict_human_review_required';

export type TuplaxAcceptedStatus =
  | 'unanimous_auto_accepted'
  | 'majority_accepted_with_note'
  | 'human_adjudicated';

export type TuplaxConflictReason =
  | 'ENTROPY_ABOVE_THRESHOLD'
  | 'MAJORITY_BELOW_THRESHOLD'
  | 'UNIT_MISMATCH'
  | 'CENSORSHIP_MISMATCH'
  | 'DETECTION_LIMIT_MISMATCH'
  | 'VALUE_TYPE_MISMATCH'
  | 'DOCUMENT_DIGEST_MISMATCH'
  | 'SINGLE_EXTRACTOR_UNVERIFIED'
  | 'INTRA_EXTRACTOR_DUPLICATE';

export interface ShannonEntropyResult {
  readonly rawEntropyBits: number;
  readonly maxEntropyBits: number;
  readonly normalizedEntropy: number;
  readonly clusterCount: number;
}

export interface TuplaxClusterMember {
  readonly extractorId: string;
  readonly extractorWeight: number;
  readonly tuple: TuplaxRecord;
}

export interface TuplaxConsensusCluster {
  readonly clusterId: string;
  readonly representativeValue: TuplaxValue;
  readonly unit: string;
  readonly normalizedUnit: string;
  readonly censored: boolean;
  readonly detectionLimit?: number;
  readonly totalWeight: number;
  readonly weightShare: number;
  readonly meanConfidence: number;
  readonly extractorIds: readonly string[];
  readonly members: readonly TuplaxClusterMember[];
}

export interface TuplaxConsensusCell {
  readonly groupKey: string;
  readonly documentSha256: string;
  readonly observedDocumentDigests: readonly string[];
  readonly pageNumber: number;
  readonly entityKey: string;
  readonly parameterKey: string;
  readonly status: TuplaxConsensusStatus;
  readonly normalizedEntropy: number;
  readonly rawEntropyBits: number;
  readonly maxEntropyBits: number;
  readonly distinctExtractorCount: number;
  readonly totalObservations: number;
  readonly totalWeight: number;
  readonly leadingWeightShare: number;
  readonly leadingClusterId: string;
  readonly clusters: readonly TuplaxConsensusCluster[];
  readonly observedUnits: readonly string[];
  readonly observedCensoredStates: readonly boolean[];
  readonly hasUnitConflict: boolean;
  readonly hasCensorshipConflict: boolean;
  readonly conflictReasons: readonly TuplaxConflictReason[];
  readonly advisoryNote?: string;
}

export interface TuplaxAcceptedTuple {
  readonly groupKey: string;
  readonly tupleId: string;
  readonly documentSha256: string;
  readonly pageNumber: number;
  readonly sourceTableRef: string;
  readonly entityKey: string;
  readonly parameterKey: string;
  readonly normalizedValue: TuplaxValue;
  readonly unit: string;
  readonly censored: boolean;
  readonly detectionLimit?: number;
  readonly consensusStatus: TuplaxAcceptedStatus;
  readonly resolutionSource: 'consensus' | 'human_adjudication';
  readonly normalizedEntropy: number;
  readonly agreementWeightShare: number;
  readonly confidence: number;
  readonly supportingExtractors: readonly string[];
  readonly dissentingExtractors: readonly string[];
  readonly sourceTupleIds: readonly string[];
  readonly advisoryNote?: string;
  readonly adjudicationId?: string;
  readonly adjudicationHash?: string;
}

export interface TuplaxReviewQueueItem {
  readonly groupKey: string;
  readonly documentSha256: string;
  readonly pageNumber: number;
  readonly entityKey: string;
  readonly parameterKey: string;
  readonly status: 'conflict_human_review_required';
  readonly normalizedEntropy: number;
  readonly rawEntropyBits: number;
  readonly distinctExtractorCount: number;
  readonly conflictReasons: readonly TuplaxConflictReason[];
  readonly observedUnits: readonly string[];
  readonly observedCensoredStates: readonly boolean[];
  readonly candidateClusters: readonly TuplaxConsensusCluster[];
  readonly recommendedAction: string;
  readonly summary: string;
}

export interface TuplaxResolvedOptions {
  readonly numericRelativeTolerance: number;
  readonly entropyReviewThreshold: number;
  readonly majorityWeightThreshold: number;
  readonly minExtractorsForUnanimous: number;
}

export interface TuplaxConsensusReport {
  readonly schemaVersion: 'tuplax.consensus/1.0.0';
  readonly totalGroups: number;
  readonly unanimousCount: number;
  readonly majorityAcceptedCount: number;
  readonly conflictCount: number;
  readonly meanEntropy: number;
  readonly autoAcceptRatePct: number;
  readonly extractorIds: readonly string[];
  readonly optionsUsed: TuplaxResolvedOptions;
  readonly cells: readonly TuplaxConsensusCell[];
  readonly acceptedTuples: readonly TuplaxAcceptedTuple[];
  readonly reviewQueue: readonly TuplaxReviewQueueItem[];
  readonly reportHash: string;
}

export interface HumanAdjudicationDecision {
  readonly groupKey: string;
  readonly chosenValue: TuplaxValue;
  readonly reviewerName: string;
  readonly justification: string;
  readonly reviewedAtIso: string;
  readonly chosenUnit?: string;
  readonly chosenCensored?: boolean;
  readonly chosenDetectionLimit?: number;
}

export type TuplaxAdjudicationRejectionCode =
  | 'UNKNOWN_OR_NOT_PENDING_GROUP_KEY'
  | 'DUPLICATE_DECISION_IN_BATCH'
  | 'INVALID_REVIEWER_NAME'
  | 'MISSING_JUSTIFICATION'
  | 'INVALID_TIMESTAMP'
  | 'INVALID_CHOSEN_VALUE'
  | 'INVALID_CHOSEN_UNIT'
  | 'INVALID_CHOSEN_DETECTION_LIMIT';

export interface TuplaxRejectedDecision {
  readonly groupKey: string;
  readonly code: TuplaxAdjudicationRejectionCode;
  readonly message: string;
}

export interface TuplaxAdjudicationTrailEntry {
  readonly sequenceNumber: number;
  readonly adjudicationId: string;
  readonly groupKey: string;
  readonly documentSha256: string;
  readonly pageNumber: number;
  readonly entityKey: string;
  readonly parameterKey: string;
  readonly priorStatus: 'conflict_human_review_required';
  readonly priorEntropy: number;
  readonly priorConflictReasons: readonly TuplaxConflictReason[];
  readonly priorCandidateValues: readonly TuplaxValue[];
  readonly chosenValue: TuplaxValue;
  readonly chosenUnit: string;
  readonly chosenCensored: boolean;
  readonly chosenDetectionLimit?: number;
  readonly reviewerName: string;
  readonly justification: string;
  readonly reviewedAtIso: string;
  readonly previousHash: string;
  readonly entryHash: string;
}

export interface TuplaxAdjudicatedReport {
  readonly schemaVersion: 'tuplax.adjudicated/1.0.0';
  readonly baseReportHash: string;
  readonly totalGroups: number;
  readonly meanEntropy: number;
  readonly autoAcceptRatePct: number;
  readonly finalAcceptanceRatePct: number;
  readonly resolvedCount: number;
  readonly remainingReviewCount: number;
  readonly queueClosed: boolean;
  readonly acceptedTuples: readonly TuplaxAcceptedTuple[];
  readonly reviewQueue: readonly TuplaxReviewQueueItem[];
  readonly adjudicationTrail: readonly TuplaxAdjudicationTrailEntry[];
  readonly rejectedDecisions: readonly TuplaxRejectedDecision[];
  readonly trailHeadHash: string;
}

export interface TuplaxTrailVerificationResult {
  readonly valid: boolean;
  readonly checkedEntries: number;
  readonly expectedHeadHash: string;
  readonly actualHeadHash: string;
  readonly brokenAtIndex?: number;
  readonly reason?: string;
}

interface InternalObservation {
  readonly extractorId: string;
  readonly extractorWeight: number;
  readonly tuple: TuplaxRecord;
  readonly normalizedUnit: string;
  readonly trimmedEntityKey: string;
  readonly trimmedParameterKey: string;
}

interface MutableClusterBucket {
  readonly normalizedUnit: string;
  readonly censored: boolean;
  readonly valueKind: 'number' | 'string';
  readonly anchorNumericValue?: number;
  readonly anchorDetectionLimit?: number;
  readonly normalizedStringValue?: string;
  readonly members: InternalObservation[];
}

function compareAscii(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function roundPct(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 10000) / 100;
}

export function normalizeUnitToken(unit: string): string {
  return unit
    .trim()
    .replace(/[\u00b5\u03bc]/g, 'u')
    .replace(/\s+/g, ' ');
}

function normalizeStringValue(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function buildTuplaxGroupKey(
  entityKey: string,
  parameterKey: string,
  pageNumber: number,
): string {
  const cleanEntity = entityKey.trim();
  const cleanParameter = parameterKey.trim();
  if (!cleanEntity) {
    throw new RangeError('[TUPLAX_INVALID_ENTITY_KEY] entityKey must be a non-empty string.');
  }
  if (!cleanParameter) {
    throw new RangeError('[TUPLAX_INVALID_PARAMETER_KEY] parameterKey must be a non-empty string.');
  }
  if (!Number.isInteger(pageNumber) || pageNumber < 1) {
    throw new RangeError('[TUPLAX_INVALID_PAGE_NUMBER] pageNumber must be an integer >= 1.');
  }
  return `${cleanEntity}::${cleanParameter}::p${pageNumber}`;
}

function numericValuesWithinTolerance(a: number, b: number, relativeTolerance: number): boolean {
  if (a === b) return true;
  const scale = Math.max(Math.abs(a), Math.abs(b));
  if (scale === 0) return true;
  const relDiff = Math.abs(a - b) / scale;
  return relDiff <= relativeTolerance + FLOAT_BOUNDARY_EPSILON;
}

function effectiveDetectionLimit(tuple: TuplaxRecord): number | undefined {
  if (!tuple.censored) return undefined;
  if (tuple.detectionLimit !== undefined) return tuple.detectionLimit;
  if (typeof tuple.normalizedValue === 'number') return tuple.normalizedValue;
  return undefined;
}

export function computeNormalizedShannonEntropy(weights: readonly number[]): ShannonEntropyResult {
  const positiveWeights: number[] = [];
  let totalWeight = 0;

  for (const weight of weights) {
    if (!Number.isFinite(weight) || weight < 0) {
      throw new RangeError('[TUPLAX_INVALID_ENTROPY_WEIGHT] Cluster weights must be finite numbers >= 0.');
    }
    if (weight > 0) {
      positiveWeights.push(weight);
      totalWeight += weight;
    }
  }

  const clusterCount = positiveWeights.length;
  if (clusterCount <= 1 || totalWeight <= 0) {
    return {
      rawEntropyBits: 0,
      maxEntropyBits: 0,
      normalizedEntropy: 0,
      clusterCount,
    };
  }

  let rawEntropyBits = 0;
  for (const weight of positiveWeights) {
    const p = weight / totalWeight;
    rawEntropyBits -= p * Math.log2(p);
  }

  const maxEntropyBits = Math.log2(clusterCount);
  const ratio = maxEntropyBits > 0 ? rawEntropyBits / maxEntropyBits : 0;
  const clamped = Math.min(1, Math.max(0, ratio));
  const normalizedEntropy = Math.abs(1 - clamped) <= FLOAT_BOUNDARY_EPSILON ? 1 : clamped;

  return {
    rawEntropyBits,
    maxEntropyBits,
    normalizedEntropy,
    clusterCount,
  };
}

function validateTuple(tuple: TuplaxRecord, extractorId: string): void {
  if (!tuple.tupleId.trim()) {
    throw new RangeError(`[TUPLAX_INVALID_TUPLE_ID] Missing tupleId from extractor "${extractorId}".`);
  }
  if (!tuple.documentSha256.trim()) {
    throw new RangeError(`[TUPLAX_INVALID_DOCUMENT_SHA256] Missing documentSha256 on tuple "${tuple.tupleId}".`);
  }
  if (!Number.isInteger(tuple.pageNumber) || tuple.pageNumber < 1) {
    throw new RangeError(`[TUPLAX_INVALID_PAGE_NUMBER] Invalid pageNumber on tuple "${tuple.tupleId}".`);
  }
  if (!tuple.entityKey.trim() || !tuple.parameterKey.trim()) {
    throw new RangeError(`[TUPLAX_INVALID_KEYS] Empty entityKey or parameterKey on tuple "${tuple.tupleId}".`);
  }
  if (!tuple.unit.trim()) {
    throw new RangeError(`[TUPLAX_INVALID_UNIT] Empty unit on tuple "${tuple.tupleId}".`);
  }
  if (typeof tuple.normalizedValue === 'number') {
    if (!Number.isFinite(tuple.normalizedValue)) {
      throw new RangeError(`[TUPLAX_INVALID_VALUE] Non-finite numeric value on tuple "${tuple.tupleId}".`);
    }
  } else if (!tuple.normalizedValue.trim()) {
    throw new RangeError(`[TUPLAX_INVALID_VALUE] Empty string value on tuple "${tuple.tupleId}".`);
  }
  if (tuple.detectionLimit !== undefined && !Number.isFinite(tuple.detectionLimit)) {
    throw new RangeError(
      `[TUPLAX_INVALID_DETECTION_LIMIT] Non-finite detectionLimit on tuple "${tuple.tupleId}".`,
    );
  }
  if (!Number.isFinite(tuple.confidence) || tuple.confidence < 0 || tuple.confidence > 1) {
    throw new RangeError(
      `[TUPLAX_INVALID_CONFIDENCE] Confidence must be in [0, 1] on tuple "${tuple.tupleId}".`,
    );
  }
}

function resolveOptions(options?: TuplaxConsensusOptions): {
  readonly resolved: TuplaxResolvedOptions;
  readonly criticalParamSet: ReadonlySet<string>;
} {
  const numericRelativeTolerance =
    options?.numericRelativeTolerance ?? DEFAULT_NUMERIC_RELATIVE_TOLERANCE;
  const entropyReviewThreshold =
    options?.entropyReviewThreshold ?? DEFAULT_ENTROPY_REVIEW_THRESHOLD;
  const majorityWeightThreshold =
    options?.majorityWeightThreshold ?? DEFAULT_MAJORITY_WEIGHT_THRESHOLD;
  const minExtractorsForUnanimous =
    options?.minExtractorsForUnanimous ?? DEFAULT_MIN_EXTRACTORS_FOR_UNANIMOUS;

  if (!Number.isFinite(numericRelativeTolerance) || numericRelativeTolerance < 0) {
    throw new RangeError(
      '[TUPLAX_INVALID_TOLERANCE] numericRelativeTolerance must be a finite number >= 0.',
    );
  }
  if (
    !Number.isFinite(entropyReviewThreshold) ||
    entropyReviewThreshold < 0 ||
    entropyReviewThreshold > 1
  ) {
    throw new RangeError(
      '[TUPLAX_INVALID_ENTROPY_THRESHOLD] entropyReviewThreshold must be within [0, 1].',
    );
  }
  if (
    !Number.isFinite(majorityWeightThreshold) ||
    majorityWeightThreshold <= 0.5 ||
    majorityWeightThreshold > 1
  ) {
    throw new RangeError(
      '[TUPLAX_INVALID_MAJORITY_THRESHOLD] majorityWeightThreshold must be within (0.5, 1].',
    );
  }
  if (!Number.isInteger(minExtractorsForUnanimous) || minExtractorsForUnanimous < 2) {
    throw new RangeError(
      '[TUPLAX_INVALID_MIN_EXTRACTORS] minExtractorsForUnanimous must be an integer >= 2.',
    );
  }

  const criticalParamSet = new Set<string>(
    (options?.criticalParameters ?? []).map((param) => param.trim().toLowerCase()),
  );

  return {
    resolved: {
      numericRelativeTolerance,
      entropyReviewThreshold,
      majorityWeightThreshold,
      minExtractorsForUnanimous,
    },
    criticalParamSet,
  };
}

function sortObservationsDeterministically(
  observations: readonly InternalObservation[],
): InternalObservation[] {
  return [...observations].sort((a, b) => {
    const unitCmp = compareAscii(a.normalizedUnit, b.normalizedUnit);
    if (unitCmp !== 0) return unitCmp;
    if (a.tuple.censored !== b.tuple.censored) {
      return a.tuple.censored ? 1 : -1;
    }
    const aIsNum = typeof a.tuple.normalizedValue === 'number';
    const bIsNum = typeof b.tuple.normalizedValue === 'number';
    if (aIsNum !== bIsNum) return aIsNum ? -1 : 1;

    if (aIsNum && bIsNum) {
      const numA = a.tuple.normalizedValue as number;
      const numB = b.tuple.normalizedValue as number;
      if (numA !== numB) return numA - numB;
      const ldA = effectiveDetectionLimit(a.tuple) ?? Number.NEGATIVE_INFINITY;
      const ldB = effectiveDetectionLimit(b.tuple) ?? Number.NEGATIVE_INFINITY;
      if (ldA !== ldB) return ldA - ldB;
    } else {
      const strCmp = compareAscii(
        normalizeStringValue(String(a.tuple.normalizedValue)),
        normalizeStringValue(String(b.tuple.normalizedValue)),
      );
      if (strCmp !== 0) return strCmp;
    }

    const extCmp = compareAscii(a.extractorId, b.extractorId);
    if (extCmp !== 0) return extCmp;
    return compareAscii(a.tuple.tupleId, b.tuple.tupleId);
  });
}

function fitsBucket(
  bucket: MutableClusterBucket,
  obs: InternalObservation,
  numericRelativeTolerance: number,
): boolean {
  if (bucket.normalizedUnit !== obs.normalizedUnit) return false;
  if (bucket.censored !== obs.tuple.censored) return false;

  const obsKind = typeof obs.tuple.normalizedValue === 'number' ? 'number' : 'string';
  if (bucket.valueKind !== obsKind) return false;

  if (obsKind === 'number') {
    const val = obs.tuple.normalizedValue as number;
    if (bucket.anchorNumericValue === undefined) return false;
    if (!numericValuesWithinTolerance(bucket.anchorNumericValue, val, numericRelativeTolerance)) {
      return false;
    }
    if (bucket.censored) {
      const obsLd = effectiveDetectionLimit(obs.tuple);
      if (bucket.anchorDetectionLimit !== undefined && obsLd !== undefined) {
        if (
          !numericValuesWithinTolerance(
            bucket.anchorDetectionLimit,
            obsLd,
            numericRelativeTolerance,
          )
        ) {
          return false;
        }
      }
    }
    return true;
  }

  return bucket.normalizedStringValue === normalizeStringValue(String(obs.tuple.normalizedValue));
}

function selectRepresentativeObservation(
  members: readonly InternalObservation[],
): InternalObservation {
  const first = members[0];
  if (!first) {
    throw new Error('[TUPLAX_INTERNAL_EMPTY_CLUSTER] Cannot select representative from empty cluster.');
  }
  let best = first;
  let bestScore = first.extractorWeight * first.tuple.confidence;
  for (let i = 1; i < members.length; i += 1) {
    const candidate = members[i];
    if (!candidate) continue;
    const score = candidate.extractorWeight * candidate.tuple.confidence;
    if (
      score > bestScore ||
      (score === bestScore && compareAscii(candidate.extractorId, best.extractorId) < 0)
    ) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}

function roundConsensusNumber(value: number): number {
  const rounded = Math.round(value * 10_000) / 10_000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function computeClusterRepresentativeValue(bucket: MutableClusterBucket): TuplaxValue {
  if (bucket.valueKind === 'number') {
    let allEqual = true;
    const first = bucket.members[0];
    const firstNum = first ? (first.tuple.normalizedValue as number) : 0;
    let weightedSum = 0;
    let totalWeight = 0;
    for (const member of bucket.members) {
      const num = member.tuple.normalizedValue as number;
      if (num !== firstNum) allEqual = false;
      weightedSum += num * member.extractorWeight;
      totalWeight += member.extractorWeight;
    }
    if (allEqual) return roundConsensusNumber(firstNum);
    return totalWeight > 0 ? roundConsensusNumber(weightedSum / totalWeight) : roundConsensusNumber(firstNum);
  }

  const representative = selectRepresentativeObservation(bucket.members);
  return representative.tuple.normalizedValue;
}

function computeClusterDetectionLimit(bucket: MutableClusterBucket): number | undefined {
  if (!bucket.censored) return undefined;
  let weightedSum = 0;
  let totalWeight = 0;
  let firstLd: number | undefined;
  let allEqual = true;

  for (const member of bucket.members) {
    const ld = member.tuple.detectionLimit;
    if (ld === undefined) continue;
    if (firstLd === undefined) {
      firstLd = ld;
    } else if (ld !== firstLd) {
      allEqual = false;
    }
    weightedSum += ld * member.extractorWeight;
    totalWeight += member.extractorWeight;
  }

  if (firstLd === undefined) return undefined;
  if (allEqual) return roundConsensusNumber(firstLd);
  return totalWeight > 0 ? roundConsensusNumber(weightedSum / totalWeight) : roundConsensusNumber(firstLd);
}

function clusterCellObservations(
  observations: readonly InternalObservation[],
  numericRelativeTolerance: number,
): readonly TuplaxConsensusCluster[] {
  const sorted = sortObservationsDeterministically(observations);
  const buckets: MutableClusterBucket[] = [];

  for (const obs of sorted) {
    let placed = false;
    for (const bucket of buckets) {
      if (fitsBucket(bucket, obs, numericRelativeTolerance)) {
        bucket.members.push(obs);
        placed = true;
        break;
      }
    }
    if (!placed) {
      const isNum = typeof obs.tuple.normalizedValue === 'number';
      const anchorLd = effectiveDetectionLimit(obs.tuple);
      buckets.push({
        normalizedUnit: obs.normalizedUnit,
        censored: obs.tuple.censored,
        valueKind: isNum ? 'number' : 'string',
        ...(isNum ? { anchorNumericValue: obs.tuple.normalizedValue as number } : {}),
        ...(anchorLd !== undefined ? { anchorDetectionLimit: anchorLd } : {}),
        ...(!isNum
          ? { normalizedStringValue: normalizeStringValue(String(obs.tuple.normalizedValue)) }
          : {}),
        members: [obs],
      });
    }
  }

  let cellTotalWeight = 0;
  for (const obs of sorted) {
    cellTotalWeight += obs.extractorWeight;
  }

  const rawClusters = buckets.map((bucket) => {
    let totalWeight = 0;
    let weightedConfidenceSum = 0;
    const extSet = new Set<string>();
    for (const member of bucket.members) {
      totalWeight += member.extractorWeight;
      weightedConfidenceSum += member.tuple.confidence * member.extractorWeight;
      extSet.add(member.extractorId);
    }

    const representative = selectRepresentativeObservation(bucket.members);
    const representativeValue = computeClusterRepresentativeValue(bucket);
    const detectionLimit = computeClusterDetectionLimit(bucket);

    return {
      representativeValue,
      unit: representative.tuple.unit.trim(),
      normalizedUnit: bucket.normalizedUnit,
      censored: bucket.censored,
      ...(detectionLimit !== undefined ? { detectionLimit } : {}),
      totalWeight,
      weightShare: cellTotalWeight > 0 ? totalWeight / cellTotalWeight : 0,
      meanConfidence: totalWeight > 0 ? weightedConfidenceSum / totalWeight : 0,
      extractorIds: [...extSet].sort(compareAscii),
      members: bucket.members.map(
        (m): TuplaxClusterMember => ({
          extractorId: m.extractorId,
          extractorWeight: m.extractorWeight,
          tuple: m.tuple,
        }),
      ),
    };
  });

  rawClusters.sort((a, b) => {
    if (b.totalWeight !== a.totalWeight) return b.totalWeight - a.totalWeight;
    if (b.extractorIds.length !== a.extractorIds.length) {
      return b.extractorIds.length - a.extractorIds.length;
    }
    if (b.meanConfidence !== a.meanConfidence) return b.meanConfidence - a.meanConfidence;
    const unitCmp = compareAscii(a.normalizedUnit, b.normalizedUnit);
    if (unitCmp !== 0) return unitCmp;
    return compareAscii(String(a.representativeValue), String(b.representativeValue));
  });

  return rawClusters.map((cluster, index): TuplaxConsensusCluster => ({
    clusterId: `cluster-${index + 1}`,
    ...cluster,
  }));
}

function buildRecommendedAction(reasons: readonly TuplaxConflictReason[]): string {
  if (reasons.includes('UNIT_MISMATCH')) {
    return 'Verify the original analytical report table header and confirm the exact SI unit before adjudication.';
  }
  if (reasons.includes('CENSORSHIP_MISMATCH')) {
    return 'Inspect the source lab report for "<LD" / "<LQ" censoring flags versus quantified detection.';
  }
  if (reasons.includes('DETECTION_LIMIT_MISMATCH')) {
    return 'Confirm the exact method detection limit (LD/LQ) stated in the laboratory analytical report.';
  }
  if (reasons.includes('DOCUMENT_DIGEST_MISMATCH')) {
    return 'Reconcile source PDF/XLSX file hashes — candidate extractors processed different document revisions.';
  }
  if (reasons.includes('SINGLE_EXTRACTOR_UNVERIFIED')) {
    return 'Run at least one additional independent extractor or perform manual verification on the original document page.';
  }
  return 'Compare candidate clusters against the source page image/table and submit a justified human adjudication.';
}

export function buildConsensusMatrix(
  candidateSets: readonly TuplaxCandidateSet[],
  options?: TuplaxConsensusOptions,
): TuplaxConsensusReport {
  const { resolved, criticalParamSet } = resolveOptions(options);

  const grouped = new Map<string, InternalObservation[]>();
  const extractorIdsSet = new Set<string>();

  for (const candidateSet of candidateSets) {
    const extractorId = candidateSet.extractorId.trim();
    if (!extractorId) {
      throw new RangeError('[TUPLAX_INVALID_EXTRACTOR_ID] extractorId must be a non-empty string.');
    }
    const extractorWeight = candidateSet.extractorWeight ?? 1;
    if (!Number.isFinite(extractorWeight) || extractorWeight <= 0) {
      throw new RangeError(
        `[TUPLAX_INVALID_WEIGHT] extractorWeight for "${extractorId}" must be a finite number > 0.`,
      );
    }

    extractorIdsSet.add(extractorId);

    for (const tuple of candidateSet.tuples) {
      validateTuple(tuple, extractorId);
      const groupKey = buildTuplaxGroupKey(tuple.entityKey, tuple.parameterKey, tuple.pageNumber);
      const obs: InternalObservation = {
        extractorId,
        extractorWeight,
        tuple,
        normalizedUnit: normalizeUnitToken(tuple.unit),
        trimmedEntityKey: tuple.entityKey.trim(),
        trimmedParameterKey: tuple.parameterKey.trim(),
      };
      const existing = grouped.get(groupKey);
      if (existing) {
        existing.push(obs);
      } else {
        grouped.set(groupKey, [obs]);
      }
    }
  }

  const sortedGroupKeys = [...grouped.keys()].sort(compareAscii);
  const cells: TuplaxConsensusCell[] = [];
  const acceptedTuples: TuplaxAcceptedTuple[] = [];
  const reviewQueue: TuplaxReviewQueueItem[] = [];

  let unanimousCount = 0;
  let majorityAcceptedCount = 0;
  let conflictCount = 0;
  let entropySum = 0;

  for (const groupKey of sortedGroupKeys) {
    const observations = grouped.get(groupKey);
    if (!observations || observations.length === 0) continue;

    const clusters = clusterCellObservations(observations, resolved.numericRelativeTolerance);
    const leadingCluster = clusters[0];
    if (!leadingCluster) continue;

    const entropy = computeNormalizedShannonEntropy(clusters.map((c) => c.totalWeight));
    entropySum += entropy.normalizedEntropy;

    const extractorCounts = new Map<string, number>();
    const unitSet = new Set<string>();
    const censoredSet = new Set<boolean>();
    const valueKindSet = new Set<'number' | 'string'>();
    const digestSet = new Set<string>();

    let totalWeight = 0;
    for (const cluster of clusters) {
      totalWeight += cluster.totalWeight;
    }

    let hasExplicitNonCriticalOnly = true;

    for (const obs of observations) {
      extractorCounts.set(obs.extractorId, (extractorCounts.get(obs.extractorId) ?? 0) + 1);
      unitSet.add(obs.normalizedUnit);
      censoredSet.add(obs.tuple.censored);
      valueKindSet.add(typeof obs.tuple.normalizedValue === 'number' ? 'number' : 'string');
      digestSet.add(obs.tuple.documentSha256.trim());
      if (obs.tuple.criticalField !== false) {
        hasExplicitNonCriticalOnly = false;
      }
    }

    const firstObs = observations[0];
    if (!firstObs) continue;

    const paramLower = firstObs.trimmedParameterKey.toLowerCase();
    const isCriticalCell =
      !hasExplicitNonCriticalOnly || criticalParamSet.has(paramLower);

    const distinctExtractorCount = extractorCounts.size;
    let hasIntraExtractorDuplicate = false;
    for (const count of extractorCounts.values()) {
      if (count > 1) {
        hasIntraExtractorDuplicate = true;
        break;
      }
    }

    const observedUnits = [...unitSet].sort(compareAscii);
    const observedCensoredStates = [...censoredSet].sort((a, b) => Number(a) - Number(b));
    const observedDocumentDigests = [...digestSet].sort(compareAscii);

    const hasUnitConflict = observedUnits.length > 1;
    const hasCensorshipConflict = observedCensoredStates.length > 1;
    const hasValueTypeConflict = valueKindSet.size > 1;
    const hasDigestConflict = observedDocumentDigests.length > 1;

    let hasDetectionLimitConflict = false;
    if (!hasCensorshipConflict && !hasUnitConflict && observedCensoredStates[0] === true && clusters.length > 1) {
      const ldValues: number[] = [];
      for (const obs of observations) {
        const ld = effectiveDetectionLimit(obs.tuple);
        if (ld !== undefined) ldValues.push(ld);
      }
      const firstLd = ldValues[0];
      if (firstLd !== undefined) {
        for (let i = 1; i < ldValues.length; i += 1) {
          const nextLd = ldValues[i];
          if (
            nextLd !== undefined &&
            !numericValuesWithinTolerance(firstLd, nextLd, resolved.numericRelativeTolerance)
          ) {
            hasDetectionLimitConflict = true;
            break;
          }
        }
      }
    }

    const conflictReasons: TuplaxConflictReason[] = [];
    if (hasUnitConflict) conflictReasons.push('UNIT_MISMATCH');
    if (hasCensorshipConflict) conflictReasons.push('CENSORSHIP_MISMATCH');
    if (hasDetectionLimitConflict) conflictReasons.push('DETECTION_LIMIT_MISMATCH');
    if (hasValueTypeConflict) conflictReasons.push('VALUE_TYPE_MISMATCH');
    if (hasDigestConflict) conflictReasons.push('DOCUMENT_DIGEST_MISMATCH');
    if (hasIntraExtractorDuplicate) conflictReasons.push('INTRA_EXTRACTOR_DUPLICATE');
    if (distinctExtractorCount < resolved.minExtractorsForUnanimous && isCriticalCell) {
      conflictReasons.push('SINGLE_EXTRACTOR_UNVERIFIED');
    }
    if (entropy.normalizedEntropy > resolved.entropyReviewThreshold) {
      conflictReasons.push('ENTROPY_ABOVE_THRESHOLD');
    }
    if (clusters.length > 1 && leadingCluster.weightShare < resolved.majorityWeightThreshold) {
      conflictReasons.push('MAJORITY_BELOW_THRESHOLD');
    }

    const forceConflict =
      hasUnitConflict ||
      hasCensorshipConflict ||
      hasDetectionLimitConflict ||
      hasValueTypeConflict ||
      hasDigestConflict ||
      (distinctExtractorCount < resolved.minExtractorsForUnanimous && isCriticalCell) ||
      entropy.normalizedEntropy > resolved.entropyReviewThreshold ||
      (clusters.length > 1 && leadingCluster.weightShare < resolved.majorityWeightThreshold) ||
      (hasIntraExtractorDuplicate && clusters.length > 1);

    let status: TuplaxConsensusStatus;
    let advisoryNote: string | undefined;

    if (forceConflict) {
      status = 'conflict_human_review_required';
      conflictCount += 1;
    } else if (
      entropy.normalizedEntropy === 0 &&
      clusters.length === 1 &&
      distinctExtractorCount >= resolved.minExtractorsForUnanimous
    ) {
      status = 'unanimous_auto_accepted';
      unanimousCount += 1;
    } else {
      status = 'majority_accepted_with_note';
      majorityAcceptedCount += 1;
      const dissenting = clusters
        .slice(1)
        .flatMap((c) => c.extractorIds)
        .sort(compareAscii);
      advisoryNote =
        distinctExtractorCount < resolved.minExtractorsForUnanimous
          ? `Accepted single non-critical extractor (${leadingCluster.extractorIds.join(', ')}) with advisory flag.`
          : `Weighted majority accepted (${Math.round(leadingCluster.weightShare * 10000) / 100}%, H_norm=${entropy.normalizedEntropy.toFixed(4)}); dissenting extractors: ${dissenting.join(', ')}.`;
    }

    const leadingMember = leadingCluster.members[0];
    const representativeTuple = leadingMember
      ? leadingMember.tuple
      : firstObs.tuple;

    const cell: TuplaxConsensusCell = {
      groupKey,
      documentSha256: representativeTuple.documentSha256.trim(),
      observedDocumentDigests,
      pageNumber: firstObs.tuple.pageNumber,
      entityKey: firstObs.trimmedEntityKey,
      parameterKey: firstObs.trimmedParameterKey,
      status,
      normalizedEntropy: entropy.normalizedEntropy,
      rawEntropyBits: entropy.rawEntropyBits,
      maxEntropyBits: entropy.maxEntropyBits,
      distinctExtractorCount,
      totalObservations: observations.length,
      totalWeight,
      leadingWeightShare: leadingCluster.weightShare,
      leadingClusterId: leadingCluster.clusterId,
      clusters,
      observedUnits,
      observedCensoredStates,
      hasUnitConflict,
      hasCensorshipConflict,
      conflictReasons,
      ...(advisoryNote !== undefined ? { advisoryNote } : {}),
    };
    cells.push(cell);

    if (status === 'conflict_human_review_required') {
      const reviewItem: TuplaxReviewQueueItem = {
        groupKey,
        documentSha256: cell.documentSha256,
        pageNumber: cell.pageNumber,
        entityKey: cell.entityKey,
        parameterKey: cell.parameterKey,
        status: 'conflict_human_review_required',
        normalizedEntropy: entropy.normalizedEntropy,
        rawEntropyBits: entropy.rawEntropyBits,
        distinctExtractorCount,
        conflictReasons,
        observedUnits,
        observedCensoredStates,
        candidateClusters: clusters,
        recommendedAction: buildRecommendedAction(conflictReasons),
        summary: `Conflict on ${groupKey} (H_norm=${entropy.normalizedEntropy.toFixed(4)}, reasons=${conflictReasons.join(', ')}).`,
      };
      reviewQueue.push(reviewItem);
    } else {
      const dissentingExtractors = [
        ...new Set(clusters.slice(1).flatMap((c) => c.extractorIds)),
      ].sort(compareAscii);
      const sourceTupleIds = leadingCluster.members
        .map((m) => m.tuple.tupleId)
        .sort(compareAscii);

      const acceptedTuple: TuplaxAcceptedTuple = {
        groupKey,
        tupleId: representativeTuple.tupleId,
        documentSha256: cell.documentSha256,
        pageNumber: cell.pageNumber,
        sourceTableRef: representativeTuple.sourceTableRef,
        entityKey: cell.entityKey,
        parameterKey: cell.parameterKey,
        normalizedValue: leadingCluster.representativeValue,
        unit: leadingCluster.unit,
        censored: leadingCluster.censored,
        ...(leadingCluster.detectionLimit !== undefined
          ? { detectionLimit: leadingCluster.detectionLimit }
          : {}),
        consensusStatus: status,
        resolutionSource: 'consensus',
        normalizedEntropy: entropy.normalizedEntropy,
        agreementWeightShare: leadingCluster.weightShare,
        confidence: leadingCluster.meanConfidence,
        supportingExtractors: leadingCluster.extractorIds,
        dissentingExtractors,
        sourceTupleIds,
        ...(advisoryNote !== undefined ? { advisoryNote } : {}),
      };
      acceptedTuples.push(acceptedTuple);
    }
  }

  const totalGroups = cells.length;
  const meanEntropy = totalGroups > 0 ? entropySum / totalGroups : 0;
  const autoAcceptRatePct = roundPct(acceptedTuples.length, totalGroups);
  const extractorIds = [...extractorIdsSet].sort(compareAscii);

  const reportPayloadForHash = {
    schemaVersion: 'tuplax.consensus/1.0.0' as const,
    totalGroups,
    unanimousCount,
    majorityAcceptedCount,
    conflictCount,
    meanEntropy,
    autoAcceptRatePct,
    extractorIds,
    optionsUsed: resolved,
    cells,
    acceptedTuples,
    reviewQueue,
  };
  const reportHash = sha3_256Hex(jcsCanonicalize(reportPayloadForHash));

  return {
    ...reportPayloadForHash,
    reportHash,
  };
}

function isAdjudicatedReport(
  report: TuplaxConsensusReport | TuplaxAdjudicatedReport,
): report is TuplaxAdjudicatedReport {
  return report.schemaVersion === 'tuplax.adjudicated/1.0.0';
}

function computeTrailEntryHash(
  entryWithoutHash: Omit<TuplaxAdjudicationTrailEntry, 'adjudicationId' | 'entryHash'>,
): string {
  return sha3_256Hex(jcsCanonicalize(entryWithoutHash));
}

function resolveAdjudicationMetadata(
  reviewItem: TuplaxReviewQueueItem,
  decision: HumanAdjudicationDecision,
): {
  readonly unit: string;
  readonly censored: boolean;
  readonly detectionLimit?: number;
  readonly representativeTuple: TuplaxRecord | undefined;
} {
  const matchingClusters = reviewItem.candidateClusters.filter((cluster) => {
    if (
      typeof cluster.representativeValue === 'number' &&
      typeof decision.chosenValue === 'number'
    ) {
      return numericValuesWithinTolerance(
        cluster.representativeValue,
        decision.chosenValue,
        DEFAULT_NUMERIC_RELATIVE_TOLERANCE,
      );
    }
    if (
      typeof cluster.representativeValue === 'string' &&
      typeof decision.chosenValue === 'string'
    ) {
      return (
        normalizeStringValue(cluster.representativeValue) ===
        normalizeStringValue(decision.chosenValue)
      );
    }
    return false;
  });

  const preferredCluster =
    matchingClusters.length === 1
      ? matchingClusters[0]
      : matchingClusters.find((c) => {
          if (
            decision.chosenUnit !== undefined &&
            c.normalizedUnit !== normalizeUnitToken(decision.chosenUnit)
          ) {
            return false;
          }
          if (
            decision.chosenCensored !== undefined &&
            c.censored !== decision.chosenCensored
          ) {
            return false;
          }
          return true;
        }) ?? reviewItem.candidateClusters[0];

  const unit =
    decision.chosenUnit !== undefined
      ? decision.chosenUnit.trim()
      : preferredCluster?.unit ?? reviewItem.observedUnits[0] ?? 'dimensionless';

  const censored =
    decision.chosenCensored !== undefined
      ? decision.chosenCensored
      : preferredCluster?.censored ?? false;

  const detectionLimit =
    decision.chosenDetectionLimit !== undefined
      ? decision.chosenDetectionLimit
      : censored
        ? preferredCluster?.detectionLimit
        : undefined;

  const representativeTuple = preferredCluster?.members[0]?.tuple;

  return {
    unit,
    censored,
    ...(detectionLimit !== undefined ? { detectionLimit } : {}),
    representativeTuple,
  };
}

function freezeTrailEntry(entry: TuplaxAdjudicationTrailEntry): TuplaxAdjudicationTrailEntry {
  Object.freeze(entry.priorConflictReasons);
  Object.freeze(entry.priorCandidateValues);
  return Object.freeze(entry);
}

function makeRejectedDecision(
  groupKey: string,
  code: TuplaxAdjudicationRejectionCode,
  message: string,
): TuplaxRejectedDecision {
  const rejected: TuplaxRejectedDecision = { groupKey, code, message };
  return Object.freeze(rejected);
}

export function applyHumanAdjudication(
  report: TuplaxConsensusReport | TuplaxAdjudicatedReport,
  decisions: readonly HumanAdjudicationDecision[],
): TuplaxAdjudicatedReport {
  const baseReportHash = isAdjudicatedReport(report)
    ? report.baseReportHash
    : report.reportHash;

  const priorTrail: TuplaxAdjudicationTrailEntry[] = isAdjudicatedReport(report)
    ? [...report.adjudicationTrail]
    : [];

  const pendingByGroupKey = new Map<string, TuplaxReviewQueueItem>();
  for (const item of report.reviewQueue) {
    pendingByGroupKey.set(item.groupKey, item);
  }

  const nextAcceptedTuples: TuplaxAcceptedTuple[] = [...report.acceptedTuples];
  const nextTrail: TuplaxAdjudicationTrailEntry[] = [...priorTrail];
  const rejectedDecisions: TuplaxRejectedDecision[] = isAdjudicatedReport(report)
    ? [...report.rejectedDecisions]
    : [];

  const seenInBatch = new Set<string>();
  let previousHash =
    nextTrail.length > 0
      ? (nextTrail[nextTrail.length - 1]?.entryHash ?? baseReportHash)
      : baseReportHash;

  for (const decision of decisions) {
    const groupKey = decision.groupKey.trim();

    if (seenInBatch.has(groupKey)) {
      rejectedDecisions.push(
        makeRejectedDecision(
          groupKey,
          'DUPLICATE_DECISION_IN_BATCH',
          `Duplicate adjudication decision for group "${groupKey}" in the same batch.`,
        ),
      );
      continue;
    }

    const reviewItem = pendingByGroupKey.get(groupKey);
    if (!reviewItem) {
      rejectedDecisions.push(
        makeRejectedDecision(
          groupKey,
          'UNKNOWN_OR_NOT_PENDING_GROUP_KEY',
          `Group "${groupKey}" is not present in the pending review queue.`,
        ),
      );
      continue;
    }

    const reviewerName = decision.reviewerName.trim();
    if (!reviewerName) {
      rejectedDecisions.push(
        makeRejectedDecision(
          groupKey,
          'INVALID_REVIEWER_NAME',
          `Reviewer name must be non-empty for group "${groupKey}".`,
        ),
      );
      continue;
    }

    const justification = decision.justification.trim();
    if (!justification) {
      rejectedDecisions.push(
        makeRejectedDecision(
          groupKey,
          'MISSING_JUSTIFICATION',
          `Justification is mandatory to adjudicate group "${groupKey}".`,
        ),
      );
      continue;
    }

    const reviewedAtIso = decision.reviewedAtIso.trim();
    if (!reviewedAtIso || Number.isNaN(Date.parse(reviewedAtIso))) {
      rejectedDecisions.push(
        makeRejectedDecision(
          groupKey,
          'INVALID_TIMESTAMP',
          `Invalid ISO-8601 timestamp "${decision.reviewedAtIso}" for group "${groupKey}".`,
        ),
      );
      continue;
    }

    if (typeof decision.chosenValue === 'number') {
      if (!Number.isFinite(decision.chosenValue)) {
        rejectedDecisions.push(
          makeRejectedDecision(
            groupKey,
            'INVALID_CHOSEN_VALUE',
            `Numeric chosenValue must be finite for group "${groupKey}".`,
          ),
        );
        continue;
      }
    } else if (!decision.chosenValue.trim()) {
      rejectedDecisions.push(
        makeRejectedDecision(
          groupKey,
          'INVALID_CHOSEN_VALUE',
          `String chosenValue must be non-empty for group "${groupKey}".`,
        ),
      );
      continue;
    }

    if (decision.chosenUnit !== undefined && !decision.chosenUnit.trim()) {
      rejectedDecisions.push(
        makeRejectedDecision(
          groupKey,
          'INVALID_CHOSEN_UNIT',
          `Explicit chosenUnit cannot be empty for group "${groupKey}".`,
        ),
      );
      continue;
    }

    if (
      decision.chosenDetectionLimit !== undefined &&
      !Number.isFinite(decision.chosenDetectionLimit)
    ) {
      rejectedDecisions.push(
        makeRejectedDecision(
          groupKey,
          'INVALID_CHOSEN_DETECTION_LIMIT',
          `Explicit chosenDetectionLimit must be finite for group "${groupKey}".`,
        ),
      );
      continue;
    }

    seenInBatch.add(groupKey);
    pendingByGroupKey.delete(groupKey);

    const resolvedMeta = resolveAdjudicationMetadata(reviewItem, decision);
    const sequenceNumber = nextTrail.length + 1;
    const priorCandidateValues = reviewItem.candidateClusters.map((c) => c.representativeValue);

    const unsignedEntry: Omit<TuplaxAdjudicationTrailEntry, 'adjudicationId' | 'entryHash'> = {
      sequenceNumber,
      groupKey: reviewItem.groupKey,
      documentSha256: reviewItem.documentSha256,
      pageNumber: reviewItem.pageNumber,
      entityKey: reviewItem.entityKey,
      parameterKey: reviewItem.parameterKey,
      priorStatus: 'conflict_human_review_required',
      priorEntropy: reviewItem.normalizedEntropy,
      priorConflictReasons: [...reviewItem.conflictReasons],
      priorCandidateValues,
      chosenValue:
        typeof decision.chosenValue === 'string'
          ? decision.chosenValue.trim()
          : decision.chosenValue,
      chosenUnit: resolvedMeta.unit,
      chosenCensored: resolvedMeta.censored,
      ...(resolvedMeta.detectionLimit !== undefined
        ? { chosenDetectionLimit: resolvedMeta.detectionLimit }
        : {}),
      reviewerName,
      justification,
      reviewedAtIso,
      previousHash,
    };

    const entryHash = computeTrailEntryHash(unsignedEntry);
    const adjudicationId = `adj-${entryHash.slice(0, 16)}`;

    const trailEntry = freezeTrailEntry({
      ...unsignedEntry,
      adjudicationId,
      entryHash,
    });
    nextTrail.push(trailEntry);
    previousHash = entryHash;

    const allSourceTupleIds: readonly string[] = Object.freeze(
      reviewItem.candidateClusters
        .flatMap((c) => c.members.map((m) => m.tuple.tupleId))
        .sort(compareAscii),
    );
    const supportingExtractors: readonly string[] = Object.freeze([`human:${reviewerName}`]);
    const dissentingExtractors: readonly string[] = Object.freeze([]);

    const adjudicatedTuple: TuplaxAcceptedTuple = {
      groupKey: reviewItem.groupKey,
      tupleId: resolvedMeta.representativeTuple?.tupleId ?? adjudicationId,
      documentSha256: reviewItem.documentSha256,
      pageNumber: reviewItem.pageNumber,
      sourceTableRef: resolvedMeta.representativeTuple?.sourceTableRef ?? 'human-adjudication',
      entityKey: reviewItem.entityKey,
      parameterKey: reviewItem.parameterKey,
      normalizedValue: trailEntry.chosenValue,
      unit: trailEntry.chosenUnit,
      censored: trailEntry.chosenCensored,
      ...(trailEntry.chosenDetectionLimit !== undefined
        ? { detectionLimit: trailEntry.chosenDetectionLimit }
        : {}),
      consensusStatus: 'human_adjudicated',
      resolutionSource: 'human_adjudication',
      normalizedEntropy: reviewItem.normalizedEntropy,
      agreementWeightShare: 1,
      confidence: 1,
      supportingExtractors,
      dissentingExtractors,
      sourceTupleIds: allSourceTupleIds,
      advisoryNote: `Adjudicated by ${reviewerName} at ${reviewedAtIso}: ${justification}`,
      adjudicationId,
      adjudicationHash: entryHash,
    };

    nextAcceptedTuples.push(Object.freeze(adjudicatedTuple));
  }

  nextAcceptedTuples.sort((a, b) => compareAscii(a.groupKey, b.groupKey));
  const remainingReviewQueue = [...pendingByGroupKey.values()].sort((a, b) =>
    compareAscii(a.groupKey, b.groupKey),
  );

  const finalAcceptanceRatePct = roundPct(nextAcceptedTuples.length, report.totalGroups);

  const adjudicatedReport: TuplaxAdjudicatedReport = {
    schemaVersion: 'tuplax.adjudicated/1.0.0',
    baseReportHash,
    totalGroups: report.totalGroups,
    meanEntropy: report.meanEntropy,
    autoAcceptRatePct: report.autoAcceptRatePct,
    finalAcceptanceRatePct,
    resolvedCount: nextTrail.length,
    remainingReviewCount: remainingReviewQueue.length,
    queueClosed: remainingReviewQueue.length === 0,
    acceptedTuples: Object.freeze(nextAcceptedTuples),
    reviewQueue: Object.freeze(remainingReviewQueue),
    adjudicationTrail: Object.freeze(nextTrail),
    rejectedDecisions: Object.freeze(rejectedDecisions),
    trailHeadHash: previousHash,
  };

  return Object.freeze(adjudicatedReport);
}

export function verifyAdjudicationTrail(
  adjudicatedReport: TuplaxAdjudicatedReport,
): TuplaxTrailVerificationResult {
  let expectedPreviousHash = adjudicatedReport.baseReportHash;

  for (let i = 0; i < adjudicatedReport.adjudicationTrail.length; i += 1) {
    const entry = adjudicatedReport.adjudicationTrail[i];
    if (!entry) {
      return {
        valid: false,
        checkedEntries: i,
        expectedHeadHash: expectedPreviousHash,
        actualHeadHash: adjudicatedReport.trailHeadHash,
        brokenAtIndex: i,
        reason: 'Missing trail entry at index.',
      };
    }

    if (entry.sequenceNumber !== i + 1) {
      return {
        valid: false,
        checkedEntries: i,
        expectedHeadHash: expectedPreviousHash,
        actualHeadHash: adjudicatedReport.trailHeadHash,
        brokenAtIndex: i,
        reason: `Sequence mismatch at index ${i}: expected ${i + 1}, got ${entry.sequenceNumber}.`,
      };
    }

    if (entry.previousHash !== expectedPreviousHash) {
      return {
        valid: false,
        checkedEntries: i,
        expectedHeadHash: expectedPreviousHash,
        actualHeadHash: adjudicatedReport.trailHeadHash,
        brokenAtIndex: i,
        reason: `Broken hash chain link at index ${i}.`,
      };
    }

    const unsignedEntry: Omit<TuplaxAdjudicationTrailEntry, 'adjudicationId' | 'entryHash'> = {
      sequenceNumber: entry.sequenceNumber,
      groupKey: entry.groupKey,
      documentSha256: entry.documentSha256,
      pageNumber: entry.pageNumber,
      entityKey: entry.entityKey,
      parameterKey: entry.parameterKey,
      priorStatus: entry.priorStatus,
      priorEntropy: entry.priorEntropy,
      priorConflictReasons: entry.priorConflictReasons,
      priorCandidateValues: entry.priorCandidateValues,
      chosenValue: entry.chosenValue,
      chosenUnit: entry.chosenUnit,
      chosenCensored: entry.chosenCensored,
      ...(entry.chosenDetectionLimit !== undefined
        ? { chosenDetectionLimit: entry.chosenDetectionLimit }
        : {}),
      reviewerName: entry.reviewerName,
      justification: entry.justification,
      reviewedAtIso: entry.reviewedAtIso,
      previousHash: entry.previousHash,
    };

    const recomputedHash = computeTrailEntryHash(unsignedEntry);
    if (recomputedHash !== entry.entryHash) {
      return {
        valid: false,
        checkedEntries: i,
        expectedHeadHash: recomputedHash,
        actualHeadHash: entry.entryHash,
        brokenAtIndex: i,
        reason: `Entry hash mismatch at index ${i}: payload was altered.`,
      };
    }

    if (entry.adjudicationId !== `adj-${recomputedHash.slice(0, 16)}`) {
      return {
        valid: false,
        checkedEntries: i,
        expectedHeadHash: recomputedHash,
        actualHeadHash: adjudicatedReport.trailHeadHash,
        brokenAtIndex: i,
        reason: `Adjudication ID mismatch at index ${i}.`,
      };
    }

    expectedPreviousHash = recomputedHash;
  }

  if (expectedPreviousHash !== adjudicatedReport.trailHeadHash) {
    return {
      valid: false,
      checkedEntries: adjudicatedReport.adjudicationTrail.length,
      expectedHeadHash: expectedPreviousHash,
      actualHeadHash: adjudicatedReport.trailHeadHash,
      reason: 'trailHeadHash does not match the last entryHash in adjudicationTrail.',
    };
  }

  return {
    valid: true,
    checkedEntries: adjudicatedReport.adjudicationTrail.length,
    expectedHeadHash: expectedPreviousHash,
    actualHeadHash: adjudicatedReport.trailHeadHash,
  };
}
