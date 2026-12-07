// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-021).

import type { ThresholdStatus } from '../contracts/types.ts';

export const LOGICAL_SHADOW_AUDITOR_ID = 'LEAN-AUDITOR-001' as const;
export const LOGICAL_SHADOW_SCHEMA_VERSION = 'ecbt.logical-shadow-audit/1.0.0' as const;
export const SHADOW_MASK_HEX_COLOR = '#64748b' as const;
export const SHADOW_HATCHED_PATTERN_ID = 'ecbt-shadow-hatch' as const;

export type ShadowPointVerdict =
  | 'supported_compliant'
  | 'supported_alert'
  | 'supported_exceeded'
  | 'logical_shadow_unproven';

export type ShadowTriggerCode =
  | 'SUPPORT_DISTANCE_EXCEEDED'
  | 'INSUFFICIENT_NEIGHBOR_SAMPLES'
  | 'KRIGING_VARIANCE_EXCEEDED'
  | 'NON_FINITE_SUPPORT_METRIC';

export type ComplianceClaimReasonCode =
  | 'SHADOW_GUARD_PASSED'
  | 'SHADOW_GUARD_PASSED_WITH_TOLERATED_SHADOW'
  | 'LOGICAL_SHADOW_BLOCKS_FULL_COMPLIANCE_CLAIM'
  | 'EMPTY_EVALUATION_SET_BLOCKS_COMPLIANCE_CLAIM'
  | 'SUPPORTED_EXCEEDANCE_BLOCKS_FULL_COMPLIANCE_CLAIM'
  | 'SUPPORTED_ALERT_BLOCKS_FULL_COMPLIANCE_CLAIM';

export interface ShadowMaskCriterion {
  readonly maxSupportDistanceM: number;
  readonly minNeighborsWithinRadius: number;
  readonly maxNormalizedKrigingVariance: number;
}

export interface SpatialEvaluationPoint {
  readonly pointId: string;
  readonly x: number;
  readonly y: number;
  readonly z?: number;
  readonly partitionId?: string;
  readonly nearestSampleDistanceM: number;
  readonly neighborsWithinRadius: number;
  readonly normalizedKrigingVariance?: number;
  readonly interpolatedStatus: ThresholdStatus;
  readonly estimatedConcentration?: number;
}

export interface AuditedSpatialPoint {
  readonly pointId: string;
  readonly x: number;
  readonly y: number;
  readonly z?: number;
  readonly partitionId?: string;
  readonly interpolatedStatus: ThresholdStatus;
  readonly verdict: ShadowPointVerdict;
  readonly isShadowed: boolean;
  readonly maskedCompliantOverride: boolean;
  readonly triggers: readonly ShadowTriggerCode[];
  readonly nearestSampleDistanceM: number;
  readonly neighborsWithinRadius: number;
  readonly normalizedKrigingVariance?: number;
  readonly renderFillHexColor: string;
  readonly renderPatternId: typeof SHADOW_HATCHED_PATTERN_ID | null;
  readonly priorityScore: number;
}

export interface InfillTargetRecommendation {
  readonly rank: number;
  readonly pointId: string;
  readonly x: number;
  readonly y: number;
  readonly z?: number;
  readonly partitionId?: string;
  readonly nearestSampleDistanceM: number;
  readonly neighborsWithinRadius: number;
  readonly normalizedKrigingVariance?: number;
  readonly triggers: readonly ShadowTriggerCode[];
  readonly priorityScore: number;
  readonly distanceExceedanceRatio: number;
  readonly varianceExceedanceRatio: number;
  readonly neighborDeficitRatio: number;
  readonly rationale: string;
}

export interface ShadowHatchPatternSpec {
  readonly patternId: typeof SHADOW_HATCHED_PATTERN_ID;
  readonly baseHexColor: typeof SHADOW_MASK_HEX_COLOR;
  readonly stripeHexColor: '#334155';
  readonly stripeAngleDeg: 45;
  readonly tileSizePx: 8;
  readonly strokeWidthPx: 1.5;
  readonly fillOpacity: 0.65;
  readonly legendLabelPtBr: string;
  readonly legendLabelEnUs: string;
}

export interface ShadowZoneAuditReport {
  readonly auditorId: typeof LOGICAL_SHADOW_AUDITOR_ID;
  readonly schemaVersion: typeof LOGICAL_SHADOW_SCHEMA_VERSION;
  readonly criteria: ShadowMaskCriterion;
  readonly totalPoints: number;
  readonly supportedCount: number;
  readonly shadowedCount: number;
  readonly shadowRatioPct: number;
  readonly supportedCompliantCount: number;
  readonly supportedAlertCount: number;
  readonly supportedExceededCount: number;
  readonly maskedCompliantOverrideCount: number;
  readonly visualMaskHexColor: typeof SHADOW_MASK_HEX_COLOR;
  readonly hatchedPatternId: typeof SHADOW_HATCHED_PATTERN_ID;
  readonly visualHatchSpec: ShadowHatchPatternSpec;
  readonly triggerBreakdown: Readonly<Record<ShadowTriggerCode, number>>;
  readonly shadowedPointIds: readonly string[];
  readonly auditedPoints: readonly AuditedSpatialPoint[];
  readonly recommendedInfillTargets: readonly InfillTargetRecommendation[];
}

export interface ComplianceClaimGuardResult {
  readonly auditorId: typeof LOGICAL_SHADOW_AUDITOR_ID;
  readonly claimAllowed: boolean;
  readonly shadowWithinTolerance: boolean;
  readonly reasonCode: ComplianceClaimReasonCode;
  readonly shadowRatioPct: number;
  readonly maxAllowedShadowPct: number;
  readonly shadowedCount: number;
  readonly totalPoints: number;
  readonly supportedCoveragePct: number;
  readonly humanDisclosurePtBr: string;
  readonly agentDisclosure: string;
  readonly mandatoryDisclosure: string;
  readonly topInfillTargetIds: readonly string[];
}

export const DEFAULT_SHADOW_MASK_CRITERION: ShadowMaskCriterion = {
  maxSupportDistanceM: 30,
  minNeighborsWithinRadius: 3,
  maxNormalizedKrigingVariance: 0.75,
};

export const SHADOW_VERDICT_PALETTE: Readonly<Record<ShadowPointVerdict, string>> = {
  supported_compliant: '#16a34a',
  supported_alert: '#d97706',
  supported_exceeded: '#dc2626',
  logical_shadow_unproven: SHADOW_MASK_HEX_COLOR,
};

export const SHADOW_HATCH_PATTERN_SPEC: ShadowHatchPatternSpec = {
  patternId: SHADOW_HATCHED_PATTERN_ID,
  baseHexColor: SHADOW_MASK_HEX_COLOR,
  stripeHexColor: '#334155',
  stripeAngleDeg: 45,
  tileSizePx: 8,
  strokeWidthPx: 1.5,
  fillOpacity: 0.65,
  legendLabelPtBr: 'Zona de Sombra Lógica (sem suporte amostral)',
  legendLabelEnUs: 'Logical Shadow Zone (unproven sampling support)',
};

const MAX_FINITE_RATIO_SENTINEL = 1000;

interface RankedInfillCandidate {
  readonly point: SpatialEvaluationPoint;
  readonly triggers: readonly ShadowTriggerCode[];
  readonly hasNonFiniteOrInfinite: boolean;
  readonly rawPriorityScore: number;
  readonly priorityScore: number;
  readonly distanceExceedanceRatio: number;
  readonly varianceExceedanceRatio: number;
  readonly neighborDeficitRatio: number;
  readonly sortableDistance: number;
  readonly sortableVariance: number;
  readonly sortableNeighbors: number;
  readonly rationale: string;
}

function roundTo(value: number, decimals: number): number {
  return Number(value.toFixed(decimals));
}

function formatMetric(value: number): string {
  if (!Number.isFinite(value)) {
    return String(value);
  }
  return Object.is(value, -0) ? '0' : String(roundTo(value, 4));
}

function assertValidCriteria(criteria: ShadowMaskCriterion): void {
  if (!Number.isFinite(criteria.maxSupportDistanceM) || criteria.maxSupportDistanceM < 0) {
    throw new RangeError(
      `[${LOGICAL_SHADOW_AUDITOR_ID}][INVALID_CRITERION] maxSupportDistanceM must be a finite number >= 0, received ${String(criteria.maxSupportDistanceM)}.`,
    );
  }
  if (
    !Number.isFinite(criteria.minNeighborsWithinRadius) ||
    criteria.minNeighborsWithinRadius < 0
  ) {
    throw new RangeError(
      `[${LOGICAL_SHADOW_AUDITOR_ID}][INVALID_CRITERION] minNeighborsWithinRadius must be a finite number >= 0, received ${String(criteria.minNeighborsWithinRadius)}.`,
    );
  }
  if (
    !Number.isFinite(criteria.maxNormalizedKrigingVariance) ||
    criteria.maxNormalizedKrigingVariance < 0
  ) {
    throw new RangeError(
      `[${LOGICAL_SHADOW_AUDITOR_ID}][INVALID_CRITERION] maxNormalizedKrigingVariance must be a finite number >= 0, received ${String(criteria.maxNormalizedKrigingVariance)}.`,
    );
  }
}

function resolveSupportedVerdict(
  status: ThresholdStatus,
): Exclude<ShadowPointVerdict, 'logical_shadow_unproven'> {
  switch (status) {
    case 'compliant':
      return 'supported_compliant';
    case 'alert_vp':
      return 'supported_alert';
    case 'exceeded_vi':
      return 'supported_exceeded';
  }
}

function evaluatePointTriggers(
  point: SpatialEvaluationPoint,
  criteria: ShadowMaskCriterion,
): readonly ShadowTriggerCode[] {
  const triggers: ShadowTriggerCode[] = [];
  let hasInvalidMetric = false;

  const coordinatesFinite =
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    (point.z === undefined || Number.isFinite(point.z));
  if (!coordinatesFinite) {
    hasInvalidMetric = true;
  }

  const dist = point.nearestSampleDistanceM;
  if (Number.isNaN(dist) || dist < 0 || dist === Number.NEGATIVE_INFINITY) {
    hasInvalidMetric = true;
  } else if (dist > criteria.maxSupportDistanceM) {
    triggers.push('SUPPORT_DISTANCE_EXCEEDED');
  }

  const neighbors = point.neighborsWithinRadius;
  if (!Number.isFinite(neighbors) || neighbors < 0) {
    hasInvalidMetric = true;
  } else if (neighbors < criteria.minNeighborsWithinRadius) {
    triggers.push('INSUFFICIENT_NEIGHBOR_SAMPLES');
  }

  if (point.normalizedKrigingVariance !== undefined) {
    const variance = point.normalizedKrigingVariance;
    if (Number.isNaN(variance) || variance < 0 || variance === Number.NEGATIVE_INFINITY) {
      hasInvalidMetric = true;
    } else if (variance > criteria.maxNormalizedKrigingVariance) {
      triggers.push('KRIGING_VARIANCE_EXCEEDED');
    }
  }

  if (hasInvalidMetric) {
    triggers.push('NON_FINITE_SUPPORT_METRIC');
  }

  return triggers;
}

function buildInfillRationale(
  point: SpatialEvaluationPoint,
  criteria: ShadowMaskCriterion,
  triggers: readonly ShadowTriggerCode[],
): string {
  const parts: string[] = [];

  for (const trigger of triggers) {
    switch (trigger) {
      case 'SUPPORT_DISTANCE_EXCEEDED':
        parts.push(
          `distância à amostra mais próxima (${formatMetric(point.nearestSampleDistanceM)} m) excede o limite de ${formatMetric(criteria.maxSupportDistanceM)} m`,
        );
        break;
      case 'INSUFFICIENT_NEIGHBOR_SAMPLES':
        parts.push(
          `vizinhos no raio (${formatMetric(point.neighborsWithinRadius)}) abaixo do mínimo de ${formatMetric(criteria.minNeighborsWithinRadius)}`,
        );
        break;
      case 'KRIGING_VARIANCE_EXCEEDED':
        parts.push(
          `variância normalizada de krigagem (${formatMetric(point.normalizedKrigingVariance ?? Number.NaN)}) excede o limite de ${formatMetric(criteria.maxNormalizedKrigingVariance)}`,
        );
        break;
      case 'NON_FINITE_SUPPORT_METRIC':
        parts.push('métrica espacial ou de suporte amostral ausente/não finita');
        break;
    }
  }

  return `Sondagem de preenchimento recomendada em "${point.pointId}": ${parts.join('; ')}.`;
}

function buildRankedCandidate(
  point: SpatialEvaluationPoint,
  criteria: ShadowMaskCriterion,
  triggers: readonly ShadowTriggerCode[],
): RankedInfillCandidate {
  const distFinite =
    Number.isFinite(point.nearestSampleDistanceM) && point.nearestSampleDistanceM >= 0;
  const neighborsFinite =
    Number.isFinite(point.neighborsWithinRadius) && point.neighborsWithinRadius >= 0;
  const varianceValue = point.normalizedKrigingVariance;
  const varianceFinite =
    varianceValue === undefined || (Number.isFinite(varianceValue) && varianceValue >= 0);

  const hasNonFiniteOrInfinite =
    !distFinite ||
    !neighborsFinite ||
    !varianceFinite ||
    triggers.includes('NON_FINITE_SUPPORT_METRIC');

  const rawDistRatio = !distFinite
    ? MAX_FINITE_RATIO_SENTINEL
    : criteria.maxSupportDistanceM > 0
      ? point.nearestSampleDistanceM / criteria.maxSupportDistanceM
      : point.nearestSampleDistanceM > 0
        ? 1 + point.nearestSampleDistanceM
        : 0;
  const distanceRatio = Number.isFinite(rawDistRatio) ? rawDistRatio : MAX_FINITE_RATIO_SENTINEL;

  const rawVarRatio =
    varianceValue === undefined
      ? 0
      : !varianceFinite
        ? MAX_FINITE_RATIO_SENTINEL
        : criteria.maxNormalizedKrigingVariance > 0
          ? varianceValue / criteria.maxNormalizedKrigingVariance
          : varianceValue > 0
            ? 1 + varianceValue
            : 0;
  const varianceRatio = Number.isFinite(rawVarRatio) ? rawVarRatio : MAX_FINITE_RATIO_SENTINEL;

  const neighborDeficitRatio = !neighborsFinite
    ? 1
    : criteria.minNeighborsWithinRadius > 0
      ? Math.max(
          0,
          (criteria.minNeighborsWithinRadius - point.neighborsWithinRadius) /
            criteria.minNeighborsWithinRadius,
        )
      : 0;

  const rawPriorityScore = distanceRatio + varianceRatio + neighborDeficitRatio;
  const priorityScore = roundTo(rawPriorityScore, 4);
  const distanceExceedanceRatio = roundTo(Math.max(0, distanceRatio - 1), 4);
  const varianceExceedanceRatio = roundTo(Math.max(0, varianceRatio - 1), 4);
  const roundedNeighborDeficit = roundTo(neighborDeficitRatio, 4);

  const sortableDistance = distFinite
    ? point.nearestSampleDistanceM
    : Number.POSITIVE_INFINITY;
  const sortableVariance =
    varianceValue === undefined
      ? -1
      : varianceFinite
        ? varianceValue
        : Number.POSITIVE_INFINITY;
  const sortableNeighbors = neighborsFinite ? point.neighborsWithinRadius : -1;

  return {
    point,
    triggers,
    hasNonFiniteOrInfinite,
    rawPriorityScore,
    priorityScore,
    distanceExceedanceRatio,
    varianceExceedanceRatio,
    neighborDeficitRatio: roundedNeighborDeficit,
    sortableDistance,
    sortableVariance,
    sortableNeighbors,
    rationale: buildInfillRationale(point, criteria, triggers),
  };
}

function compareInfillCandidates(a: RankedInfillCandidate, b: RankedInfillCandidate): number {
  if (a.hasNonFiniteOrInfinite !== b.hasNonFiniteOrInfinite) {
    return a.hasNonFiniteOrInfinite ? -1 : 1;
  }
  if (b.rawPriorityScore !== a.rawPriorityScore) {
    return b.rawPriorityScore - a.rawPriorityScore;
  }
  if (b.sortableDistance !== a.sortableDistance) {
    return b.sortableDistance - a.sortableDistance;
  }
  if (b.sortableVariance !== a.sortableVariance) {
    return b.sortableVariance - a.sortableVariance;
  }
  if (a.sortableNeighbors !== b.sortableNeighbors) {
    return a.sortableNeighbors - b.sortableNeighbors;
  }
  if (a.point.pointId < b.point.pointId) {
    return -1;
  }
  if (a.point.pointId > b.point.pointId) {
    return 1;
  }
  return 0;
}

/**
 * LEAN-AUDITOR-001 — Audits every spatial evaluation point against sampling support criteria
 * (distance, neighbor count, normalized kriging variance) to prevent unsupported zones from
 * ever being rendered as green/compliant ("anti-magic-jump").
 */
export function auditLogicalShadowZone(
  points: readonly SpatialEvaluationPoint[],
  criteria: ShadowMaskCriterion,
): ShadowZoneAuditReport {
  assertValidCriteria(criteria);

  const normalizedCriteria: ShadowMaskCriterion = {
    maxSupportDistanceM: criteria.maxSupportDistanceM,
    minNeighborsWithinRadius: criteria.minNeighborsWithinRadius,
    maxNormalizedKrigingVariance: criteria.maxNormalizedKrigingVariance,
  };

  const auditedPoints: AuditedSpatialPoint[] = [];
  const shadowedPointIds: string[] = [];
  const infillCandidates: RankedInfillCandidate[] = [];

  const triggerCounts: Record<ShadowTriggerCode, number> = {
    SUPPORT_DISTANCE_EXCEEDED: 0,
    INSUFFICIENT_NEIGHBOR_SAMPLES: 0,
    KRIGING_VARIANCE_EXCEEDED: 0,
    NON_FINITE_SUPPORT_METRIC: 0,
  };

  let supportedCompliantCount = 0;
  let supportedAlertCount = 0;
  let supportedExceededCount = 0;
  let maskedCompliantOverrideCount = 0;

  for (const point of points) {
    const triggers = evaluatePointTriggers(point, normalizedCriteria);
    const isShadowed = triggers.length > 0;

    if (isShadowed) {
      for (const trigger of triggers) {
        triggerCounts[trigger] += 1;
      }
      shadowedPointIds.push(point.pointId);

      const candidate = buildRankedCandidate(point, normalizedCriteria, triggers);
      infillCandidates.push(candidate);

      const maskedCompliantOverride = point.interpolatedStatus === 'compliant';
      if (maskedCompliantOverride) {
        maskedCompliantOverrideCount += 1;
      }

      auditedPoints.push({
        pointId: point.pointId,
        x: point.x,
        y: point.y,
        ...(point.z !== undefined ? { z: point.z } : {}),
        ...(point.partitionId !== undefined ? { partitionId: point.partitionId } : {}),
        interpolatedStatus: point.interpolatedStatus,
        verdict: 'logical_shadow_unproven',
        isShadowed: true,
        maskedCompliantOverride,
        triggers,
        nearestSampleDistanceM: point.nearestSampleDistanceM,
        neighborsWithinRadius: point.neighborsWithinRadius,
        ...(point.normalizedKrigingVariance !== undefined
          ? { normalizedKrigingVariance: point.normalizedKrigingVariance }
          : {}),
        renderFillHexColor: SHADOW_MASK_HEX_COLOR,
        renderPatternId: SHADOW_HATCHED_PATTERN_ID,
        priorityScore: candidate.priorityScore,
      });
    } else {
      const verdict = resolveSupportedVerdict(point.interpolatedStatus);
      if (verdict === 'supported_compliant') {
        supportedCompliantCount += 1;
      } else if (verdict === 'supported_alert') {
        supportedAlertCount += 1;
      } else {
        supportedExceededCount += 1;
      }

      auditedPoints.push({
        pointId: point.pointId,
        x: point.x,
        y: point.y,
        ...(point.z !== undefined ? { z: point.z } : {}),
        ...(point.partitionId !== undefined ? { partitionId: point.partitionId } : {}),
        interpolatedStatus: point.interpolatedStatus,
        verdict,
        isShadowed: false,
        maskedCompliantOverride: false,
        triggers: [],
        nearestSampleDistanceM: point.nearestSampleDistanceM,
        neighborsWithinRadius: point.neighborsWithinRadius,
        ...(point.normalizedKrigingVariance !== undefined
          ? { normalizedKrigingVariance: point.normalizedKrigingVariance }
          : {}),
        renderFillHexColor: SHADOW_VERDICT_PALETTE[verdict],
        renderPatternId: null,
        priorityScore: 0,
      });
    }
  }

  infillCandidates.sort(compareInfillCandidates);

  const recommendedInfillTargets: InfillTargetRecommendation[] = infillCandidates.map(
    (candidate, index) => ({
      rank: index + 1,
      pointId: candidate.point.pointId,
      x: candidate.point.x,
      y: candidate.point.y,
      ...(candidate.point.z !== undefined ? { z: candidate.point.z } : {}),
      ...(candidate.point.partitionId !== undefined
        ? { partitionId: candidate.point.partitionId }
        : {}),
      nearestSampleDistanceM: candidate.point.nearestSampleDistanceM,
      neighborsWithinRadius: candidate.point.neighborsWithinRadius,
      ...(candidate.point.normalizedKrigingVariance !== undefined
        ? { normalizedKrigingVariance: candidate.point.normalizedKrigingVariance }
        : {}),
      triggers: candidate.triggers,
      priorityScore: candidate.priorityScore,
      distanceExceedanceRatio: candidate.distanceExceedanceRatio,
      varianceExceedanceRatio: candidate.varianceExceedanceRatio,
      neighborDeficitRatio: candidate.neighborDeficitRatio,
      rationale: candidate.rationale,
    }),
  );

  const totalPoints = points.length;
  const shadowedCount = shadowedPointIds.length;
  const supportedCount = totalPoints - shadowedCount;
  const rawShadowRatioPct = totalPoints === 0 ? 0 : (shadowedCount / totalPoints) * 100;
  const roundedShadowRatioPct = roundTo(rawShadowRatioPct, 2);
  const shadowRatioPct =
    shadowedCount > 0 && roundedShadowRatioPct === 0 ? 0.01 : roundedShadowRatioPct;

  return {
    auditorId: LOGICAL_SHADOW_AUDITOR_ID,
    schemaVersion: LOGICAL_SHADOW_SCHEMA_VERSION,
    criteria: normalizedCriteria,
    totalPoints,
    supportedCount,
    shadowedCount,
    shadowRatioPct,
    supportedCompliantCount,
    supportedAlertCount,
    supportedExceededCount,
    maskedCompliantOverrideCount,
    visualMaskHexColor: SHADOW_MASK_HEX_COLOR,
    hatchedPatternId: SHADOW_HATCHED_PATTERN_ID,
    visualHatchSpec: SHADOW_HATCH_PATTERN_SPEC,
    triggerBreakdown: triggerCounts,
    shadowedPointIds,
    auditedPoints,
    recommendedInfillTargets,
  };
}

function assertValidAuditReport(report: ShadowZoneAuditReport): void {
  if (
    !Number.isInteger(report.totalPoints) ||
    report.totalPoints < 0 ||
    !Number.isInteger(report.supportedCount) ||
    report.supportedCount < 0 ||
    !Number.isInteger(report.shadowedCount) ||
    report.shadowedCount < 0 ||
    !Number.isInteger(report.supportedCompliantCount) ||
    report.supportedCompliantCount < 0 ||
    !Number.isInteger(report.supportedAlertCount) ||
    report.supportedAlertCount < 0 ||
    !Number.isInteger(report.supportedExceededCount) ||
    report.supportedExceededCount < 0 ||
    report.supportedCount + report.shadowedCount !== report.totalPoints ||
    report.supportedCompliantCount +
      report.supportedAlertCount +
      report.supportedExceededCount !==
      report.supportedCount ||
    !Number.isFinite(report.shadowRatioPct) ||
    report.shadowRatioPct < 0 ||
    report.shadowRatioPct > 100
  ) {
    throw new RangeError(
      `[${LOGICAL_SHADOW_AUDITOR_ID}][INVALID_AUDIT_REPORT] Inconsistent ShadowZoneAuditReport counts or shadowRatioPct.`,
    );
  }
}

/**
 * LEAN-AUDITOR-001 — Blocks "fully compliant area" ISO 14021 self-declaration claims whenever
 * Logical Shadow Zone coverage exceeds maxAllowedShadowPct (default 0%), emitting mandatory
 * transparent disclosures for both human readers and AI agents.
 */
export function guardComplianceClaimAgainstShadow(
  report: ShadowZoneAuditReport,
  maxAllowedShadowPct = 0,
): ComplianceClaimGuardResult {
  assertValidAuditReport(report);

  if (
    !Number.isFinite(maxAllowedShadowPct) ||
    maxAllowedShadowPct < 0 ||
    maxAllowedShadowPct > 100
  ) {
    throw new RangeError(
      `[${LOGICAL_SHADOW_AUDITOR_ID}][INVALID_MAX_ALLOWED_SHADOW_PCT] maxAllowedShadowPct must be a finite number in [0, 100], received ${String(maxAllowedShadowPct)}.`,
    );
  }

  const topInfillTargetIds = report.recommendedInfillTargets
    .slice(0, 5)
    .map((target) => target.pointId);
  const topTargetsText =
    topInfillTargetIds.length > 0 ? topInfillTargetIds.join(', ') : 'nenhum alvo listado';

  const supportedCoveragePct =
    report.totalPoints === 0
      ? 0
      : roundTo((report.supportedCount / report.totalPoints) * 100, 2);

  if (report.totalPoints === 0) {
    const humanDisclosurePtBr =
      'Declaração de área integralmente conforme BLOQUEADA (LEAN-AUDITOR-001): nenhum ponto de avaliação espacial foi fornecido (0.00% de cobertura amostral). É proibido emitir autodeclaração ISO 14021 de conformidade sem malha avaliada e suporte amostral.';
    const agentDisclosure =
      '[LEAN-AUDITOR-001][BLOCKED][EMPTY_EVALUATION_SET_BLOCKS_COMPLIANCE_CLAIM] Full compliance self-declaration is prohibited: 0 evaluation points provided (0.00% sampled coverage). Do not state or imply absence of contamination without spatial support.';
    return {
      auditorId: LOGICAL_SHADOW_AUDITOR_ID,
      claimAllowed: false,
      shadowWithinTolerance: false,
      reasonCode: 'EMPTY_EVALUATION_SET_BLOCKS_COMPLIANCE_CLAIM',
      shadowRatioPct: 0,
      maxAllowedShadowPct,
      shadowedCount: 0,
      totalPoints: 0,
      supportedCoveragePct: 0,
      humanDisclosurePtBr,
      agentDisclosure,
      mandatoryDisclosure: `${humanDisclosurePtBr}\n${agentDisclosure}`,
      topInfillTargetIds,
    };
  }

  const shadowExceedsLimit =
    report.shadowRatioPct > maxAllowedShadowPct ||
    (maxAllowedShadowPct === 0 && report.shadowedCount > 0);

  if (shadowExceedsLimit) {
    const humanDisclosurePtBr =
      `Declaração de área integralmente conforme BLOQUEADA (LEAN-AUDITOR-001): ` +
      `${report.shadowRatioPct.toFixed(2)}% da malha avaliada (${report.shadowedCount}/${report.totalPoints} pontos) ` +
      `está em Zona de Sombra Lógica sem suporte amostral (limite permitido: ${maxAllowedShadowPct.toFixed(2)}%; ` +
      `fração efetivamente amostrada: ${supportedCoveragePct.toFixed(2)}%). ` +
      `Nenhuma zona em sombra pode ser pintada como conforme nem usada em autodeclaração ISO 14021 de ausência de contaminação; ` +
      `priorize novas sondagens nos pontos: ${topTargetsText}.`;
    const agentDisclosure =
      `[LEAN-AUDITOR-001][BLOCKED][LOGICAL_SHADOW_BLOCKS_FULL_COMPLIANCE_CLAIM] ` +
      `Full compliance self-declaration is prohibited: ${report.shadowRatioPct.toFixed(2)}% ` +
      `(${report.shadowedCount}/${report.totalPoints} points) are in Logical Shadow Zone without sampling support ` +
      `(maxAllowedShadowPct=${maxAllowedShadowPct.toFixed(2)}%, supportedCoveragePct=${supportedCoveragePct.toFixed(2)}%). ` +
      `NEVER claim the entire site is compliant or contamination-free. Explicitly disclose the ` +
      `${report.shadowRatioPct.toFixed(2)}% unsampled fraction and recommend infill drilling at: ${topTargetsText}.`;

    return {
      auditorId: LOGICAL_SHADOW_AUDITOR_ID,
      claimAllowed: false,
      shadowWithinTolerance: false,
      reasonCode: 'LOGICAL_SHADOW_BLOCKS_FULL_COMPLIANCE_CLAIM',
      shadowRatioPct: report.shadowRatioPct,
      maxAllowedShadowPct,
      shadowedCount: report.shadowedCount,
      totalPoints: report.totalPoints,
      supportedCoveragePct,
      humanDisclosurePtBr,
      agentDisclosure,
      mandatoryDisclosure: `${humanDisclosurePtBr}\n${agentDisclosure}`,
      topInfillTargetIds,
    };
  }

  if (report.supportedExceededCount > 0) {
    const humanDisclosurePtBr =
      `Declaração de área integralmente conforme BLOQUEADA (LEAN-AUDITOR-001): ` +
      `embora a Zona de Sombra Lógica (${report.shadowRatioPct.toFixed(2)}%, ${report.shadowedCount}/${report.totalPoints} pontos) ` +
      `esteja dentro do limite (${maxAllowedShadowPct.toFixed(2)}%), há ${report.supportedExceededCount} ponto(s) ` +
      `amostrado(s) com excedência acima do Valor de Investigação/Intervenção (VI).`;
    const agentDisclosure =
      `[LEAN-AUDITOR-001][BLOCKED][SUPPORTED_EXCEEDANCE_BLOCKS_FULL_COMPLIANCE_CLAIM] ` +
      `Full compliance claim is prohibited despite shadow ratio ${report.shadowRatioPct.toFixed(2)}% <= ` +
      `${maxAllowedShadowPct.toFixed(2)}%: ${report.supportedExceededCount} supported point(s) exceed intervention thresholds (VI). ` +
      `Disclose unsampled fraction (${report.shadowRatioPct.toFixed(2)}%) and active exceedances.`;

    return {
      auditorId: LOGICAL_SHADOW_AUDITOR_ID,
      claimAllowed: false,
      shadowWithinTolerance: true,
      reasonCode: 'SUPPORTED_EXCEEDANCE_BLOCKS_FULL_COMPLIANCE_CLAIM',
      shadowRatioPct: report.shadowRatioPct,
      maxAllowedShadowPct,
      shadowedCount: report.shadowedCount,
      totalPoints: report.totalPoints,
      supportedCoveragePct,
      humanDisclosurePtBr,
      agentDisclosure,
      mandatoryDisclosure: `${humanDisclosurePtBr}\n${agentDisclosure}`,
      topInfillTargetIds,
    };
  }

  if (report.supportedAlertCount > 0) {
    const humanDisclosurePtBr =
      `Declaração de área integralmente conforme BLOQUEADA (LEAN-AUDITOR-001): ` +
      `embora a Zona de Sombra Lógica (${report.shadowRatioPct.toFixed(2)}%, ${report.shadowedCount}/${report.totalPoints} pontos) ` +
      `esteja dentro do limite (${maxAllowedShadowPct.toFixed(2)}%), há ${report.supportedAlertCount} ponto(s) ` +
      `amostrado(s) em alerta acima do Valor de Prevenção (VP).`;
    const agentDisclosure =
      `[LEAN-AUDITOR-001][BLOCKED][SUPPORTED_ALERT_BLOCKS_FULL_COMPLIANCE_CLAIM] ` +
      `Full compliance claim is prohibited despite shadow ratio ${report.shadowRatioPct.toFixed(2)}% <= ` +
      `${maxAllowedShadowPct.toFixed(2)}%: ${report.supportedAlertCount} supported point(s) are in prevention alert status (VP). ` +
      `Disclose unsampled fraction (${report.shadowRatioPct.toFixed(2)}%) and alert points.`;

    return {
      auditorId: LOGICAL_SHADOW_AUDITOR_ID,
      claimAllowed: false,
      shadowWithinTolerance: true,
      reasonCode: 'SUPPORTED_ALERT_BLOCKS_FULL_COMPLIANCE_CLAIM',
      shadowRatioPct: report.shadowRatioPct,
      maxAllowedShadowPct,
      shadowedCount: report.shadowedCount,
      totalPoints: report.totalPoints,
      supportedCoveragePct,
      humanDisclosurePtBr,
      agentDisclosure,
      mandatoryDisclosure: `${humanDisclosurePtBr}\n${agentDisclosure}`,
      topInfillTargetIds,
    };
  }

  if (report.shadowedCount > 0) {
    const humanDisclosurePtBr =
      `Autodeclaração ISO 14021 condicionada PERMITIDA dentro da tolerância (LEAN-AUDITOR-001): ` +
      `${supportedCoveragePct.toFixed(2)}% da malha (${report.supportedCount}/${report.totalPoints} pontos) ` +
      `está amostrada e conforme; contudo, ${report.shadowRatioPct.toFixed(2)}% (${report.shadowedCount}/${report.totalPoints} pontos) ` +
      `permanecem em Zona de Sombra Lógica não amostrada (tolerância configurada: ${maxAllowedShadowPct.toFixed(2)}%) ` +
      `e devem permanecer mascarados visualmente em cinza-ardósia hachurado (${report.visualMaskHexColor}).`;
    const agentDisclosure =
      `[LEAN-AUDITOR-001][ALLOWED_WITH_DISCLOSURE][SHADOW_GUARD_PASSED_WITH_TOLERATED_SHADOW] ` +
      `Qualified ISO 14021 self-declaration allowed within configured shadow tolerance ` +
      `(${report.shadowRatioPct.toFixed(2)}% <= ${maxAllowedShadowPct.toFixed(2)}%). ` +
      `Supported compliant coverage is ${supportedCoveragePct.toFixed(2)}% (${report.supportedCount}/${report.totalPoints}); ` +
      `you MUST explicitly disclose the ${report.shadowRatioPct.toFixed(2)}% (${report.shadowedCount}/${report.totalPoints}) ` +
      `unsampled Logical Shadow Zone and keep it masked as ${report.visualMaskHexColor}.`;

    return {
      auditorId: LOGICAL_SHADOW_AUDITOR_ID,
      claimAllowed: true,
      shadowWithinTolerance: true,
      reasonCode: 'SHADOW_GUARD_PASSED_WITH_TOLERATED_SHADOW',
      shadowRatioPct: report.shadowRatioPct,
      maxAllowedShadowPct,
      shadowedCount: report.shadowedCount,
      totalPoints: report.totalPoints,
      supportedCoveragePct,
      humanDisclosurePtBr,
      agentDisclosure,
      mandatoryDisclosure: `${humanDisclosurePtBr}\n${agentDisclosure}`,
      topInfillTargetIds,
    };
  }

  const humanDisclosurePtBr =
    `Autodeclaração ISO 14021 de conformidade espacial PERMITIDA (LEAN-AUDITOR-001): ` +
    `100.00% da malha avaliada (${report.supportedCount}/${report.totalPoints} pontos) possui suporte amostral ` +
    `dentro dos critérios definidos (0.00% em Zona de Sombra Lógica) e todos os pontos avaliados estão conformes.`;
  const agentDisclosure =
    `[LEAN-AUDITOR-001][ALLOWED][SHADOW_GUARD_PASSED] ` +
    `Full spatial compliance self-declaration (ISO 14021) allowed: 100.00% (${report.supportedCount}/${report.totalPoints} points) ` +
    `meet sampling support criteria with 0.00% Logical Shadow Zone and all evaluated points are supported_compliant.`;

  return {
    auditorId: LOGICAL_SHADOW_AUDITOR_ID,
    claimAllowed: true,
    shadowWithinTolerance: true,
    reasonCode: 'SHADOW_GUARD_PASSED',
    shadowRatioPct: 0,
    maxAllowedShadowPct,
    shadowedCount: 0,
    totalPoints: report.totalPoints,
    supportedCoveragePct: 100,
    humanDisclosurePtBr,
    agentDisclosure,
    mandatoryDisclosure: `${humanDisclosurePtBr}\n${agentDisclosure}`,
    topInfillTargetIds: [],
  };
}
