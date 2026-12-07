// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-025).

import type { Eis3CtaAxes, PreferentialEvidenceTier } from '../contracts/types.ts';

/**
 * Environmental Integrity Score (EIS) — Full 3CTA+T up to 10-Axis Engine.
 *
 * Governance positioning:
 * - EIS is ALWAYS the support indicator of scientific integrity, complementary
 *   to the headline monetary/readiness indicator (`ECBT Score`).
 * - Computed via non-compensatory weighted geometric mean:
 *     rawScore5 = exp(sum(w_i * ln(x_i)) / sum(w_i))
 * - Subject to an absolute non-compensatory veto when `transparencyT <= 2.0`
 *   or `auditabilityA <= 2.0`: no 5.0 score on other axes can mask opacity or
 *   lack of auditability.
 */

export const EIS_AXIS_MIN_SCORE = 1.0 as const;
export const EIS_AXIS_MAX_SCORE = 5.0 as const;
export const EIS_VETO_THRESHOLD = 2.0 as const;
export const EIS_ACADEMIC_MULTIPLIER_MIN = 1.0 as const;
export const EIS_ACADEMIC_MULTIPLIER_MAX = 2.0 as const;
export const EIS_MAX_WEIGHTED_ACADEMIC_INDEX = 10.0 as const;

const ACADEMIC_BONUS_PEER_REVIEWED = 0.3;
const ACADEMIC_BONUS_OPEN_DATASET = 0.25;
const ACADEMIC_BONUS_FORMAL_L2 = 0.25;
const ACADEMIC_BONUS_PER_WITNESS = 0.1;
const ACADEMIC_BONUS_WITNESS_CAP = 0.4;
const HISTORY_TREND_SLOPE_EPSILON = 0.05;
const MS_PER_DAY = 86_400_000;

export const EIS_CORE_AXIS_KEYS = [
  'transparencyT',
  'auditabilityA',
  'completenessCp',
  'timelinessTy',
  'spatialConsistencyCs',
  'complianceCm',
] as const;

export type EisCoreAxisKey = (typeof EIS_CORE_AXIS_KEYS)[number];

export const EIS_EXTENDED_AXIS_KEYS = [
  'metrologicalUncertaintyU',
  'physicalInvariantsP',
  'reproducibilityR',
  'multiPartyCustodyM',
] as const;

export type EisExtendedAxisKey = (typeof EIS_EXTENDED_AXIS_KEYS)[number];

export const EIS_ALL_AXIS_KEYS = [
  ...EIS_CORE_AXIS_KEYS,
  ...EIS_EXTENDED_AXIS_KEYS,
] as const;

export type EisAxisKey = (typeof EIS_ALL_AXIS_KEYS)[number];
export type EisVetoAxisKey = 'transparencyT' | 'auditabilityA';
export type EisAxisGroup = 'core_3cta_t' | 'extended_scientific';
export type EisEvaluationMode = 'core_6' | 'extended_partial' | 'full_10';
export type EisIntegrityBand =
  | 'vetoed'
  | 'critical'
  | 'developing'
  | 'solid'
  | 'exemplary';

export interface EisAxisDescriptor {
  readonly key: EisAxisKey;
  readonly symbol: string;
  readonly label: string;
  readonly group: EisAxisGroup;
  readonly weight: number;
  readonly mandatory: boolean;
  readonly vetoThreshold: number | null;
  readonly rationale: string;
}

export const EIS_AXIS_CATALOG: Readonly<Record<EisAxisKey, EisAxisDescriptor>> = {
  transparencyT: {
    key: 'transparencyT',
    symbol: 'T',
    label: 'Transparency',
    group: 'core_3cta_t',
    weight: 3,
    mandatory: true,
    vetoThreshold: EIS_VETO_THRESHOLD,
    rationale:
      'Inspectability of raw observations, modeling assumptions, and analytical provenance; scores <= 2.0 trigger an absolute non-compensatory veto.',
  },
  auditabilityA: {
    key: 'auditabilityA',
    symbol: 'A',
    label: 'Auditability',
    group: 'core_3cta_t',
    weight: 3,
    mandatory: true,
    vetoThreshold: EIS_VETO_THRESHOLD,
    rationale:
      'End-to-end cryptographic and documentary traceability from field measurement to ISO 14021 Self-Declaration; scores <= 2.0 trigger an absolute veto.',
  },
  completenessCp: {
    key: 'completenessCp',
    symbol: 'Cp',
    label: 'Completeness',
    group: 'core_3cta_t',
    weight: 2,
    mandatory: true,
    vetoThreshold: null,
    rationale:
      'Coverage of required environmental matrices, monitoring points, analytes, and GAC licensing obligations without undisclosed omissions.',
  },
  timelinessTy: {
    key: 'timelinessTy',
    symbol: 'Ty',
    label: 'Timeliness',
    group: 'core_3cta_t',
    weight: 2,
    mandatory: true,
    vetoThreshold: null,
    rationale:
      'Currency of sampling campaigns, laboratory turnaround, and deadline adherence relative to site risk dynamics.',
  },
  spatialConsistencyCs: {
    key: 'spatialConsistencyCs',
    symbol: 'Cs',
    label: 'Spatial Consistency',
    group: 'core_3cta_t',
    weight: 1,
    mandatory: true,
    vetoThreshold: null,
    rationale:
      'Geodetic coherence (CRS/EPSG), 3D elevation datum integrity, well screen geometry, and interpolation support-radius validity.',
  },
  complianceCm: {
    key: 'complianceCm',
    symbol: 'Cm',
    label: 'Regulatory Alignment',
    group: 'core_3cta_t',
    weight: 1,
    mandatory: true,
    vetoThreshold: null,
    rationale:
      'Alignment of environmental compartments against applicable investigation and intervention benchmarks under GAC governance.',
  },
  metrologicalUncertaintyU: {
    key: 'metrologicalUncertaintyU',
    symbol: 'U',
    label: 'Metrological Uncertainty',
    group: 'extended_scientific',
    weight: 1.5,
    mandatory: false,
    vetoThreshold: null,
    rationale:
      'Explicit propagation of expanded laboratory uncertainty, QA/QC blanks and duplicates, and left-censored non-detect bounds.',
  },
  physicalInvariantsP: {
    key: 'physicalInvariantsP',
    symbol: 'P',
    label: 'Physical Invariants',
    group: 'extended_scientific',
    weight: 2,
    mandatory: false,
    vetoThreshold: null,
    rationale:
      'Verification of L1 physical laws: dimensional coherence, hydraulic head limits, mass-balance residuals, and non-negativity.',
  },
  reproducibilityR: {
    key: 'reproducibilityR',
    symbol: 'R',
    label: 'Computational Reproducibility',
    group: 'extended_scientific',
    weight: 1.5,
    mandatory: false,
    vetoThreshold: null,
    rationale:
      'Deterministic replay of numerical solvers, pinned parameter envelopes, and canonical RFC 8785 JCS serialization.',
  },
  multiPartyCustodyM: {
    key: 'multiPartyCustodyM',
    symbol: 'M',
    label: 'Multi-Party Custody',
    group: 'extended_scientific',
    weight: 1.5,
    mandatory: false,
    vetoThreshold: null,
    rationale:
      'Independent witness attestations, detached cryptographic signatures, and multi-party chain-of-custody verification.',
  },
};

export interface EisCoreAxesInput {
  readonly transparencyT: number;
  readonly auditabilityA: number;
  readonly completenessCp: number;
  readonly timelinessTy: number;
  readonly spatialConsistencyCs: number;
  readonly complianceCm: number;
}

export interface EisExtendedAxesInput {
  readonly metrologicalUncertaintyU?: number;
  readonly physicalInvariantsP?: number;
  readonly reproducibilityR?: number;
  readonly multiPartyCustodyM?: number;
}

export interface EisAxesInput extends EisCoreAxesInput, EisExtendedAxesInput {}

export type EisValidationErrorCode =
  | 'MISSING_CORE_AXIS'
  | 'NON_FINITE_AXIS_SCORE'
  | 'AXIS_SCORE_BELOW_MIN'
  | 'AXIS_SCORE_ABOVE_MAX'
  | 'INVALID_WITNESS_COUNT'
  | 'INVALID_SNAPSHOT_TIMESTAMP'
  | 'INVALID_SNAPSHOT_SCORE';

export interface EisValidationIssue {
  readonly code: EisValidationErrorCode;
  readonly field: string;
  readonly observed: string;
  readonly expected: string;
  readonly message: string;
}

export interface EisValidationResult {
  readonly valid: boolean;
  readonly issues: readonly EisValidationIssue[];
}

export class EisValidationError extends Error {
  readonly code: EisValidationErrorCode;
  readonly issues: readonly EisValidationIssue[];

  constructor(issues: readonly EisValidationIssue[]) {
    const primary = issues[0];
    const code: EisValidationErrorCode = primary?.code ?? 'NON_FINITE_AXIS_SCORE';
    const summary = issues.map((issue) => `[${issue.code}] ${issue.message}`).join('; ');
    super(`EIS validation failed: ${summary}`);
    this.name = 'EisValidationError';
    this.code = code;
    this.issues = issues;
  }
}

export interface TransportEvidenceAuditItem {
  readonly layerId: string;
  readonly evidenceTier: PreferentialEvidenceTier;
  readonly angularDivergenceDeg: number;
  readonly conduitOverrideAttested?: boolean;
}

export interface TransportEvidencePenaltyResult {
  readonly adjustedAxes: EisAxesInput;
  readonly penaltyPoints: number;
  readonly auditNotes: readonly string[];
}

export interface AcademicRigourEvidence {
  readonly peerReviewedProtocol?: boolean;
  readonly openReproducibleDataset?: boolean;
  readonly formalVerificationL2?: boolean;
  readonly independentWitnessCount?: number;
  readonly transportEvidence?: readonly TransportEvidenceAuditItem[];
}

export interface AcademicRigourMultiplierResult {
  readonly multiplier: number;
  readonly breakdown: readonly string[];
  readonly cappedAtMaximum: boolean;
}

export interface EisAxisEvaluationEntry {
  readonly key: EisAxisKey;
  readonly symbol: string;
  readonly label: string;
  readonly group: EisAxisGroup;
  readonly score: number;
  readonly weight: number;
  readonly normalizedWeight: number;
  readonly weightedLogTerm: number;
  readonly vetoEligible: boolean;
  readonly vetoTriggered: boolean;
}

export interface EisTenAxisEvaluation {
  readonly indicatorRole: 'support_scientific_integrity';
  readonly headlineCompanionIndicator: 'ECBT Score';
  readonly mode: EisEvaluationMode;
  readonly activeAxisCount: number;
  readonly activeAxisKeys: readonly EisAxisKey[];
  readonly totalWeight: number;
  readonly rawScore5: number;
  readonly weightedArithmeticMean5: number;
  readonly nonCompensatoryPenalty5: number;
  readonly vetoTriggered: boolean;
  readonly vetoAxes: readonly EisVetoAxisKey[];
  readonly vetoReasons: readonly string[];
  readonly eisScore5: number;
  readonly eisNormalized100: number;
  readonly integrityBand: EisIntegrityBand;
  readonly academicMultiplier: number;
  readonly academicBreakdown: readonly string[];
  readonly weightedAcademicIndex: number;
  readonly weakestAxis: EisAxisEvaluationEntry;
  readonly strongestAxis: EisAxisEvaluationEntry;
  readonly axisBreakdown: readonly EisAxisEvaluationEntry[];
  readonly core3CtaAxes: Eis3CtaAxes;
}

export interface EisHistorySnapshot {
  readonly measuredAtIso: string;
  readonly score5: number;
  readonly vetoTriggered: boolean;
}

export type EisVetoTransition =
  | 'none'
  | 'entered_veto'
  | 'persisted_veto'
  | 'recovered_from_veto';

export type EisHistoryTrend =
  | 'improving'
  | 'declining'
  | 'stable'
  | 'insufficient_data';

export interface EisHistoryDelta {
  readonly fromIso: string;
  readonly toIso: string;
  readonly previousScore5: number;
  readonly currentScore5: number;
  readonly deltaScore5: number;
  readonly elapsedDays: number;
  readonly vetoTransition: EisVetoTransition;
}

export interface EisHistoryAnalysis {
  readonly count: number;
  readonly orderedSnapshots: readonly EisHistorySnapshot[];
  readonly deltas: readonly EisHistoryDelta[];
  readonly latestDelta5: number | null;
  readonly netDelta5: number | null;
  readonly meanScore5: number | null;
  readonly slopePerMeasurement: number | null;
  readonly bestRecord: EisHistorySnapshot | null;
  readonly worstRecord: EisHistorySnapshot | null;
  readonly vetoEpisodeCount: number;
  readonly contiguousVetoRuns: number;
  readonly maxConsecutiveVetoCount: number;
  readonly vetoRatio: number;
  readonly latestVetoActive: boolean;
  readonly trend: EisHistoryTrend;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function validateAxisScore(
  axisKey: EisAxisKey,
  value: unknown,
  mandatory: boolean,
  issues: EisValidationIssue[],
): void {
  if (value === undefined) {
    if (mandatory) {
      issues.push({
        code: 'MISSING_CORE_AXIS',
        field: axisKey,
        observed: 'undefined',
        expected: `finite number in [${EIS_AXIS_MIN_SCORE}, ${EIS_AXIS_MAX_SCORE}]`,
        message: `Mandatory 3CTA+T core axis "${axisKey}" is missing.`,
      });
    }
    return;
  }

  if (typeof value !== 'number' || !Number.isFinite(value)) {
    issues.push({
      code: 'NON_FINITE_AXIS_SCORE',
      field: axisKey,
      observed: String(value),
      expected: `finite number in [${EIS_AXIS_MIN_SCORE}, ${EIS_AXIS_MAX_SCORE}]`,
      message: `Axis "${axisKey}" must be a finite number in [${EIS_AXIS_MIN_SCORE}, ${EIS_AXIS_MAX_SCORE}].`,
    });
    return;
  }

  if (value < EIS_AXIS_MIN_SCORE) {
    issues.push({
      code: 'AXIS_SCORE_BELOW_MIN',
      field: axisKey,
      observed: String(value),
      expected: `>= ${EIS_AXIS_MIN_SCORE}`,
      message: `Axis "${axisKey}" score ${value} is below the minimum scale bound ${EIS_AXIS_MIN_SCORE}.`,
    });
    return;
  }

  if (value > EIS_AXIS_MAX_SCORE) {
    issues.push({
      code: 'AXIS_SCORE_ABOVE_MAX',
      field: axisKey,
      observed: String(value),
      expected: `<= ${EIS_AXIS_MAX_SCORE}`,
      message: `Axis "${axisKey}" score ${value} exceeds the maximum scale bound ${EIS_AXIS_MAX_SCORE}.`,
    });
  }
}

export function validateEisAxesInput(axes: EisAxesInput): EisValidationResult {
  const issues: EisValidationIssue[] = [];

  for (const key of EIS_CORE_AXIS_KEYS) {
    validateAxisScore(key, axes[key], true, issues);
  }
  for (const key of EIS_EXTENDED_AXIS_KEYS) {
    validateAxisScore(key, axes[key], false, issues);
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

export function computeAcademicRigourMultiplier(
  evidence: AcademicRigourEvidence = {},
): AcademicRigourMultiplierResult {
  const breakdown: string[] = ['base:1.000'];
  let rawMultiplier = EIS_ACADEMIC_MULTIPLIER_MIN;

  if (evidence.peerReviewedProtocol === true) {
    rawMultiplier += ACADEMIC_BONUS_PEER_REVIEWED;
    breakdown.push(`peer_reviewed_protocol:+${ACADEMIC_BONUS_PEER_REVIEWED.toFixed(3)}`);
  }

  if (evidence.openReproducibleDataset === true) {
    rawMultiplier += ACADEMIC_BONUS_OPEN_DATASET;
    breakdown.push(`open_reproducible_dataset:+${ACADEMIC_BONUS_OPEN_DATASET.toFixed(3)}`);
  }

  if (evidence.formalVerificationL2 === true) {
    rawMultiplier += ACADEMIC_BONUS_FORMAL_L2;
    breakdown.push(`formal_verification_l2:+${ACADEMIC_BONUS_FORMAL_L2.toFixed(3)}`);
  }

  if (evidence.independentWitnessCount !== undefined) {
    const count = evidence.independentWitnessCount;
    if (typeof count !== 'number' || !Number.isFinite(count) || !Number.isInteger(count) || count < 0) {
      throw new EisValidationError([
        {
          code: 'INVALID_WITNESS_COUNT',
          field: 'independentWitnessCount',
          observed: String(count),
          expected: 'non-negative integer',
          message: `independentWitnessCount must be a non-negative integer, received ${String(count)}.`,
        },
      ]);
    }
    if (count > 0) {
      const witnessContribution = Math.min(
        ACADEMIC_BONUS_WITNESS_CAP,
        roundTo(count * ACADEMIC_BONUS_PER_WITNESS, 4),
      );
      rawMultiplier += witnessContribution;
      breakdown.push(`independent_witnesses(${count}):+${witnessContribution.toFixed(3)}`);
    }
  }

  const cappedAtMaximum = rawMultiplier > EIS_ACADEMIC_MULTIPLIER_MAX + 1e-12;
  const multiplier = roundTo(
    clamp(rawMultiplier, EIS_ACADEMIC_MULTIPLIER_MIN, EIS_ACADEMIC_MULTIPLIER_MAX),
    4,
  );

  if (cappedAtMaximum) {
    breakdown.push(`cap_applied:${EIS_ACADEMIC_MULTIPLIER_MAX.toFixed(3)}`);
  }

  return {
    multiplier,
    breakdown,
    cappedAtMaximum,
  };
}

function classifyIntegrityBand(eisScore5: number, vetoTriggered: boolean): EisIntegrityBand {
  if (vetoTriggered) {
    return 'vetoed';
  }
  if (eisScore5 < 2.5) {
    return 'critical';
  }
  if (eisScore5 < 3.5) {
    return 'developing';
  }
  if (eisScore5 < 4.5) {
    return 'solid';
  }
  return 'exemplary';
}

export function applyTransportEvidencePenaltyToEisAxes(
  axes: EisAxesInput,
  layers: readonly TransportEvidenceAuditItem[],
): TransportEvidencePenaltyResult {
  if (!Array.isArray(layers) || layers.length === 0) {
    return Object.freeze({
      adjustedAxes: { ...axes },
      penaltyPoints: 0,
      auditNotes: Object.freeze([]),
    });
  }

  let deltaT = 0;
  let deltaCs = 0;
  let deltaP = 0;
  const notes: string[] = [];

  for (const item of layers) {
    const div = Number.isFinite(item.angularDivergenceDeg)
      ? Math.max(0, item.angularDivergenceDeg)
      : 0;
    if (item.evidenceTier === 'measured') {
      continue;
    }
    if (item.evidenceTier === 'estimated') {
      deltaCs += 0.15;
      deltaP += 0.15;
      notes.push(
        `${item.layerId}: estimated transport vector (-0.15 Cs${axes.physicalInvariantsP !== undefined ? ', -0.15 P' : ''})`,
      );
      continue;
    }
    // modeler_hypothesis:
    if (div >= 45 && item.conduitOverrideAttested !== true) {
      deltaT += 0.65;
      deltaCs += 0.35;
      deltaP += 0.65;
      notes.push(
        `${item.layerId}: unattested counter-flow modeler_hypothesis (${div.toFixed(1)} deg >= 45 deg -> -0.65 T, -0.35 Cs${axes.physicalInvariantsP !== undefined ? ', -0.65 P' : ''})`,
      );
    } else {
      deltaT += 0.35;
      deltaCs += 0.35;
      notes.push(
        `${item.layerId}: modeler_hypothesis transport vector (-0.35 T, -0.35 Cs)`,
      );
    }
  }

  const nextT = roundTo(clamp(axes.transparencyT - deltaT, EIS_AXIS_MIN_SCORE, EIS_AXIS_MAX_SCORE), 4);
  const nextCs = roundTo(
    clamp(axes.spatialConsistencyCs - deltaCs, EIS_AXIS_MIN_SCORE, EIS_AXIS_MAX_SCORE),
    4,
  );
  const nextP =
    axes.physicalInvariantsP !== undefined
      ? roundTo(clamp(axes.physicalInvariantsP - deltaP, EIS_AXIS_MIN_SCORE, EIS_AXIS_MAX_SCORE), 4)
      : undefined;

  const totalPenalty = roundTo(
    (axes.transparencyT - nextT) +
      (axes.spatialConsistencyCs - nextCs) +
      (axes.physicalInvariantsP !== undefined && nextP !== undefined
        ? axes.physicalInvariantsP - nextP
        : 0),
    4,
  );

  const adjustedAxes: EisAxesInput = {
    ...axes,
    transparencyT: nextT,
    spatialConsistencyCs: nextCs,
    ...(nextP !== undefined ? { physicalInvariantsP: nextP } : {}),
  };

  return Object.freeze({
    adjustedAxes: Object.freeze(adjustedAxes),
    penaltyPoints: totalPenalty,
    auditNotes: Object.freeze(notes),
  });
}

export function evaluateEisTenAxis(
  rawAxes: EisAxesInput,
  academicEvidence?: AcademicRigourEvidence,
): EisTenAxisEvaluation {
  const validation = validateEisAxesInput(rawAxes);
  if (!validation.valid) {
    throw new EisValidationError(validation.issues);
  }

  const axes =
    academicEvidence?.transportEvidence !== undefined &&
    academicEvidence.transportEvidence.length > 0
      ? applyTransportEvidencePenaltyToEisAxes(rawAxes, academicEvidence.transportEvidence)
          .adjustedAxes
      : rawAxes;

  const academic = computeAcademicRigourMultiplier(academicEvidence);

  const activeEntries: Array<{ descriptor: EisAxisDescriptor; score: number }> = [];
  for (const key of EIS_ALL_AXIS_KEYS) {
    const score = axes[key];
    if (score !== undefined) {
      activeEntries.push({
        descriptor: EIS_AXIS_CATALOG[key],
        score,
      });
    }
  }

  let totalWeight = 0;
  let weightedLogSum = 0;
  let weightedLinearSum = 0;

  for (const entry of activeEntries) {
    totalWeight += entry.descriptor.weight;
    weightedLogSum += entry.descriptor.weight * Math.log(entry.score);
    weightedLinearSum += entry.descriptor.weight * entry.score;
  }

  const totalWeightRounded = roundTo(totalWeight, 4);
  const rawExact = clamp(
    Math.exp(weightedLogSum / totalWeight),
    EIS_AXIS_MIN_SCORE,
    EIS_AXIS_MAX_SCORE,
  );
  const rawScore5 = roundTo(rawExact, 4);
  const weightedArithmeticMean5 = roundTo(weightedLinearSum / totalWeight, 4);
  const nonCompensatoryPenalty5 = roundTo(Math.max(0, weightedArithmeticMean5 - rawScore5), 4);

  const vetoAxes: EisVetoAxisKey[] = [];
  const vetoReasons: string[] = [];

  if (axes.transparencyT <= EIS_VETO_THRESHOLD) {
    vetoAxes.push('transparencyT');
    vetoReasons.push(
      `VETO_TRANSPARENCY_T: transparencyT (${axes.transparencyT.toFixed(2)}) <= ${EIS_VETO_THRESHOLD.toFixed(2)} — insufficient transparency triggers non-compensatory zeroing.`,
    );
  }
  if (axes.auditabilityA <= EIS_VETO_THRESHOLD) {
    vetoAxes.push('auditabilityA');
    vetoReasons.push(
      `VETO_AUDITABILITY_A: auditabilityA (${axes.auditabilityA.toFixed(2)}) <= ${EIS_VETO_THRESHOLD.toFixed(2)} — insufficient auditability triggers non-compensatory zeroing.`,
    );
  }

  const vetoTriggered = vetoAxes.length > 0;
  const eisScore5 = vetoTriggered ? 0 : rawScore5;
  const eisNormalized100 = vetoTriggered ? 0 : roundTo(clamp(eisScore5 * 20, 0, 100), 2);
  const weightedAcademicIndex = vetoTriggered
    ? 0
    : roundTo(clamp(eisScore5 * academic.multiplier, 0, EIS_MAX_WEIGHTED_ACADEMIC_INDEX), 3);

  const axisBreakdown: EisAxisEvaluationEntry[] = activeEntries.map(({ descriptor, score }) => {
    const axisVetoEligible = descriptor.vetoThreshold !== null;
    const axisVetoTriggered =
      descriptor.vetoThreshold !== null && score <= descriptor.vetoThreshold;
    return {
      key: descriptor.key,
      symbol: descriptor.symbol,
      label: descriptor.label,
      group: descriptor.group,
      score,
      weight: descriptor.weight,
      normalizedWeight: roundTo(descriptor.weight / totalWeight, 6),
      weightedLogTerm: roundTo(descriptor.weight * Math.log(score), 6),
      vetoEligible: axisVetoEligible,
      vetoTriggered: axisVetoTriggered,
    };
  });

  const firstBreakdown = axisBreakdown[0];
  if (firstBreakdown === undefined) {
    throw new EisValidationError([
      {
        code: 'MISSING_CORE_AXIS',
        field: 'axes',
        observed: 'empty',
        expected: '6 mandatory 3CTA+T core axes',
        message: 'At least the 6 mandatory 3CTA+T core axes must be provided.',
      },
    ]);
  }

  let weakestAxis: EisAxisEvaluationEntry = firstBreakdown;
  let strongestAxis: EisAxisEvaluationEntry = firstBreakdown;
  for (let i = 1; i < axisBreakdown.length; i += 1) {
    const candidate = axisBreakdown[i];
    if (candidate === undefined) continue;
    if (candidate.score < weakestAxis.score) {
      weakestAxis = candidate;
    }
    if (candidate.score > strongestAxis.score) {
      strongestAxis = candidate;
    }
  }

  const activeAxisCount = axisBreakdown.length;
  let mode: EisEvaluationMode = 'extended_partial';
  if (activeAxisCount === EIS_CORE_AXIS_KEYS.length) {
    mode = 'core_6';
  } else if (activeAxisCount === EIS_ALL_AXIS_KEYS.length) {
    mode = 'full_10';
  }

  const core3CtaAxes: Eis3CtaAxes = {
    transparencyT: axes.transparencyT,
    auditabilityA: axes.auditabilityA,
    completenessCp: axes.completenessCp,
    timelinessTy: axes.timelinessTy,
    spatialConsistencyCs: axes.spatialConsistencyCs,
    complianceCm: axes.complianceCm,
    vetoTriggered,
  };

  return {
    indicatorRole: 'support_scientific_integrity',
    headlineCompanionIndicator: 'ECBT Score',
    mode,
    activeAxisCount,
    activeAxisKeys: axisBreakdown.map((item) => item.key),
    totalWeight: totalWeightRounded,
    rawScore5,
    weightedArithmeticMean5,
    nonCompensatoryPenalty5,
    vetoTriggered,
    vetoAxes,
    vetoReasons,
    eisScore5,
    eisNormalized100,
    integrityBand: classifyIntegrityBand(eisScore5, vetoTriggered),
    academicMultiplier: academic.multiplier,
    academicBreakdown: academic.breakdown,
    weightedAcademicIndex,
    weakestAxis,
    strongestAxis,
    axisBreakdown,
    core3CtaAxes,
  };
}

function classifyVetoTransition(prevVeto: boolean, currVeto: boolean): EisVetoTransition {
  if (!prevVeto && !currVeto) return 'none';
  if (!prevVeto && currVeto) return 'entered_veto';
  if (prevVeto && currVeto) return 'persisted_veto';
  return 'recovered_from_veto';
}

export function evaluateEisHistory(
  snapshots: readonly EisHistorySnapshot[],
): EisHistoryAnalysis {
  const issues: EisValidationIssue[] = [];
  const indexed: Array<{ snapshot: EisHistorySnapshot; timestampMs: number; originalIndex: number }> =
    [];

  for (let i = 0; i < snapshots.length; i += 1) {
    const snap = snapshots[i];
    if (snap === undefined) continue;

    const parsedMs =
      typeof snap.measuredAtIso === 'string' && snap.measuredAtIso.trim().length > 0
        ? Date.parse(snap.measuredAtIso)
        : Number.NaN;
    if (!Number.isFinite(parsedMs)) {
      issues.push({
        code: 'INVALID_SNAPSHOT_TIMESTAMP',
        field: `snapshots[${i}].measuredAtIso`,
        observed: String(snap.measuredAtIso),
        expected: 'valid ISO-8601 timestamp string',
        message: `Snapshot at index ${i} has an invalid ISO timestamp "${String(snap.measuredAtIso)}".`,
      });
    }

    if (typeof snap.score5 !== 'number' || !Number.isFinite(snap.score5) || snap.score5 < 0 || snap.score5 > EIS_AXIS_MAX_SCORE) {
      issues.push({
        code: 'INVALID_SNAPSHOT_SCORE',
        field: `snapshots[${i}].score5`,
        observed: String(snap.score5),
        expected: `finite number in [0, ${EIS_AXIS_MAX_SCORE}]`,
        message: `Snapshot at index ${i} has score5=${String(snap.score5)} outside [0, ${EIS_AXIS_MAX_SCORE}].`,
      });
    }

    indexed.push({
      snapshot: snap,
      timestampMs: parsedMs,
      originalIndex: i,
    });
  }

  if (issues.length > 0) {
    throw new EisValidationError(issues);
  }

  if (indexed.length === 0) {
    return {
      count: 0,
      orderedSnapshots: [],
      deltas: [],
      latestDelta5: null,
      netDelta5: null,
      meanScore5: null,
      slopePerMeasurement: null,
      bestRecord: null,
      worstRecord: null,
      vetoEpisodeCount: 0,
      contiguousVetoRuns: 0,
      maxConsecutiveVetoCount: 0,
      vetoRatio: 0,
      latestVetoActive: false,
      trend: 'insufficient_data',
    };
  }

  indexed.sort((a, b) => {
    if (a.timestampMs !== b.timestampMs) {
      return a.timestampMs - b.timestampMs;
    }
    return a.originalIndex - b.originalIndex;
  });

  const orderedSnapshots: EisHistorySnapshot[] = indexed.map((item) => item.snapshot);
  const firstItem = indexed[0];
  const lastItem = indexed[indexed.length - 1];
  if (firstItem === undefined || lastItem === undefined) {
    return {
      count: 0,
      orderedSnapshots: [],
      deltas: [],
      latestDelta5: null,
      netDelta5: null,
      meanScore5: null,
      slopePerMeasurement: null,
      bestRecord: null,
      worstRecord: null,
      vetoEpisodeCount: 0,
      contiguousVetoRuns: 0,
      maxConsecutiveVetoCount: 0,
      vetoRatio: 0,
      latestVetoActive: false,
      trend: 'insufficient_data',
    };
  }

  let bestRecord: EisHistorySnapshot = firstItem.snapshot;
  let worstRecord: EisHistorySnapshot = firstItem.snapshot;
  let scoreSum = 0;
  let vetoEpisodeCount = 0;
  let contiguousVetoRuns = 0;
  let currentVetoStreak = 0;
  let maxConsecutiveVetoCount = 0;

  for (const entry of indexed) {
    const snap = entry.snapshot;
    scoreSum += snap.score5;

    if (snap.score5 > bestRecord.score5) {
      bestRecord = snap;
    }
    if (snap.score5 < worstRecord.score5) {
      worstRecord = snap;
    }

    if (snap.vetoTriggered) {
      vetoEpisodeCount += 1;
      if (currentVetoStreak === 0) {
        contiguousVetoRuns += 1;
      }
      currentVetoStreak += 1;
      if (currentVetoStreak > maxConsecutiveVetoCount) {
        maxConsecutiveVetoCount = currentVetoStreak;
      }
    } else {
      currentVetoStreak = 0;
    }
  }

  const deltas: EisHistoryDelta[] = [];
  for (let i = 1; i < indexed.length; i += 1) {
    const prev = indexed[i - 1];
    const curr = indexed[i];
    if (prev === undefined || curr === undefined) continue;

    deltas.push({
      fromIso: prev.snapshot.measuredAtIso,
      toIso: curr.snapshot.measuredAtIso,
      previousScore5: prev.snapshot.score5,
      currentScore5: curr.snapshot.score5,
      deltaScore5: roundTo(curr.snapshot.score5 - prev.snapshot.score5, 4),
      elapsedDays: roundTo((curr.timestampMs - prev.timestampMs) / MS_PER_DAY, 4),
      vetoTransition: classifyVetoTransition(
        prev.snapshot.vetoTriggered,
        curr.snapshot.vetoTriggered,
      ),
    });
  }

  const count = orderedSnapshots.length;
  const meanScore5 = roundTo(scoreSum / count, 4);
  const netDelta5 = roundTo(lastItem.snapshot.score5 - firstItem.snapshot.score5, 4);
  const lastDeltaEntry = deltas[deltas.length - 1];
  const latestDelta5 = lastDeltaEntry !== undefined ? lastDeltaEntry.deltaScore5 : null;
  const vetoRatio = roundTo(vetoEpisodeCount / count, 4);
  const latestVetoActive = lastItem.snapshot.vetoTriggered;

  if (count < 2) {
    return {
      count,
      orderedSnapshots,
      deltas,
      latestDelta5,
      netDelta5,
      meanScore5,
      slopePerMeasurement: null,
      bestRecord,
      worstRecord,
      vetoEpisodeCount,
      contiguousVetoRuns,
      maxConsecutiveVetoCount,
      vetoRatio,
      latestVetoActive,
      trend: 'insufficient_data',
    };
  }

  const xMean = (count - 1) / 2;
  const yMean = scoreSum / count;
  let numerator = 0;
  let denominator = 0;
  for (let i = 0; i < count; i += 1) {
    const snap = orderedSnapshots[i];
    if (snap === undefined) continue;
    const dx = i - xMean;
    numerator += dx * (snap.score5 - yMean);
    denominator += dx * dx;
  }

  const rawSlope = denominator > 0 ? numerator / denominator : 0;
  const slopePerMeasurement = roundTo(rawSlope, 4);
  let trend: EisHistoryTrend = 'stable';
  if (rawSlope > HISTORY_TREND_SLOPE_EPSILON) {
    trend = 'improving';
  } else if (rawSlope < -HISTORY_TREND_SLOPE_EPSILON) {
    trend = 'declining';
  }

  return {
    count,
    orderedSnapshots,
    deltas,
    latestDelta5,
    netDelta5,
    meanScore5,
    slopePerMeasurement,
    bestRecord,
    worstRecord,
    vetoEpisodeCount,
    contiguousVetoRuns,
    maxConsecutiveVetoCount,
    vetoRatio,
    latestVetoActive,
    trend,
  };
}
