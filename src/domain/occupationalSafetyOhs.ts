// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-031).

import type { SpatialPoint3D } from '../contracts/types.ts';

// ---------------------------------------------------------------------------
// Error & Common Types
// ---------------------------------------------------------------------------

export type OhsErrorCode =
  | 'OHS_EMPTY_NOISE_SEGMENTS'
  | 'OHS_INVALID_NOISE_SEGMENT'
  | 'OHS_INVALID_EPI_ATTENUATION'
  | 'OHS_EMPTY_HEAT_SEGMENTS'
  | 'OHS_INVALID_HEAT_INPUT'
  | 'OHS_HEAT_DRY_BULB_REQUIRED'
  | 'OHS_EMPTY_CHEMICAL_MEASUREMENTS'
  | 'OHS_UNKNOWN_CHEMICAL_AGENT'
  | 'OHS_INVALID_CHEMICAL_MEASUREMENT'
  | 'OHS_INVALID_SILICA_PERCENTAGE'
  | 'OHS_INVALID_RISK_ZONE';

export class OhsValidationError extends Error {
  public readonly code: OhsErrorCode;

  constructor(code: OhsErrorCode, message: string) {
    super(message);
    this.name = 'OhsValidationError';
    this.code = code;
  }
}

export type OhsExposureVerdict =
  | 'acceptable'
  | 'above_action_level'
  | 'above_tolerance_limit'
  | 'ceiling_exceeded';

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const shifted = value + Math.sign(value) * Number.EPSILON;
  const rounded = Math.round(shifted * factor) / factor;
  return rounded === 0 ? 0 : rounded;
}

function assertFiniteNumber(
  value: number,
  code: OhsErrorCode,
  label: string,
): void {
  if (!Number.isFinite(value)) {
    throw new OhsValidationError(code, `${label} must be a finite number.`);
  }
}

// ---------------------------------------------------------------------------
// 1. Occupational Noise Dosimetry (NR-15 Anexo 1 & Fundacentro NHO-01)
// ---------------------------------------------------------------------------

export type NoiseDosimetryStandard = 'NR-15' | 'NHO-01';

export type Nho01TechnicalJudgment =
  | 'acceptable'
  | 'above_action_level'
  | 'uncertainty_region'
  | 'exceeds_tolerance_limit';

export interface NoiseStandardParameters {
  readonly standard: NoiseDosimetryStandard;
  readonly normativeReference: string;
  readonly criterionLevelDbA: number;
  readonly exchangeRateDb: number;
  readonly referenceDurationHours: number;
  readonly actionLevelDosePct: number;
  readonly actionLevelDbA: number;
  readonly ceilingDbA: number;
}

export const NOISE_STANDARD_PARAMS: Readonly<
  Record<NoiseDosimetryStandard, NoiseStandardParameters>
> = {
  'NR-15': {
    standard: 'NR-15',
    normativeReference: 'NR-15 Anexo 1 (Portaria MTb 3.214/1978)',
    criterionLevelDbA: 85,
    exchangeRateDb: 5,
    referenceDurationHours: 8,
    actionLevelDosePct: 50,
    actionLevelDbA: 80,
    ceilingDbA: 115,
  },
  'NHO-01': {
    standard: 'NHO-01',
    normativeReference: 'Fundacentro NHO-01 (Avaliação da Exposição Ocupacional ao Ruído)',
    criterionLevelDbA: 85,
    exchangeRateDb: 3,
    referenceDurationHours: 8,
    actionLevelDosePct: 50,
    actionLevelDbA: 82,
    ceilingDbA: 115,
  },
};

export interface NoiseExposureSegment {
  readonly label?: string;
  readonly levelDbA: number;
  readonly durationHours: number;
}

export interface HearingProtectorSpec {
  readonly nrRsfDb: number;
  readonly secondaryNrRsfDb?: number;
  readonly deratingFactor?: number;
  readonly approvalCode?: string;
}

export interface NoiseDosimetryInput {
  readonly standard: NoiseDosimetryStandard;
  readonly segments: readonly NoiseExposureSegment[];
  readonly referenceShiftHours?: number;
  readonly integrationThresholdDbA?: number;
  readonly hearingProtector?: HearingProtectorSpec;
}

export interface NoiseSegmentEvaluation {
  readonly label: string;
  readonly levelDbA: number;
  readonly durationHours: number;
  readonly maxPermittedHours: number;
  readonly doseContributionPct: number;
  readonly excludedByThreshold: boolean;
  readonly ceiling115Exceeded: boolean;
}

export interface NoiseProtectedEvaluation {
  readonly effectiveAttenuationDb: number;
  readonly doubleProtectionApplied: boolean;
  readonly approvalCode: string | null;
  readonly segments: readonly NoiseSegmentEvaluation[];
  readonly totalDosePct: number;
  readonly nenDbA: number;
  readonly neDbA: number;
  readonly actionLevelReached: boolean;
  readonly toleranceLimitExceeded: boolean;
  readonly ceiling115Exceeded: boolean;
  readonly verdict: OhsExposureVerdict;
  readonly epiNeutralizesToleranceLimit: boolean;
  readonly epiReducesBelowActionLevel: boolean;
}

export interface NoiseDosimetryReport {
  readonly standard: NoiseDosimetryStandard;
  readonly normativeReference: string;
  readonly criterionLevelDbA: number;
  readonly exchangeRateDb: number;
  readonly referenceShiftHours: number;
  readonly integrationThresholdDbA: number;
  readonly totalMonitoredHours: number;
  readonly peakSegmentLevelDbA: number;
  readonly segments: readonly NoiseSegmentEvaluation[];
  readonly totalDoseFraction: number;
  readonly totalDosePct: number;
  readonly nenDbA: number;
  readonly neDbA: number;
  readonly actionLevelDosePct: number;
  readonly actionLevelDbA: number;
  readonly actionLevelReached: boolean;
  readonly toleranceLimitExceeded: boolean;
  readonly ceiling115Exceeded: boolean;
  readonly nho01Judgment: Nho01TechnicalJudgment;
  readonly verdict: OhsExposureVerdict;
  readonly protectedEvaluation: NoiseProtectedEvaluation | null;
}

const EPSILON = 1e-9;

export interface Nr15NoiseTableRow {
  readonly levelDbA: number;
  readonly maxPermittedMinutes: number;
  readonly maxPermittedHours: number;
}

/**
 * Exact statutory discrete exposure table from NR-15 Anexo 1 (Portaria MTb 3.214/1978).
 * Item 4: For intermediate noise levels not listed directly in the table, the maximum permitted
 * daily exposure of the immediately higher tabulated noise level MUST be applied.
 */
export const NR15_ANEXO1_EXPOSURE_TABLE: readonly Nr15NoiseTableRow[] = Object.freeze([
  Object.freeze({ levelDbA: 85, maxPermittedMinutes: 480, maxPermittedHours: 8 }),
  Object.freeze({ levelDbA: 86, maxPermittedMinutes: 420, maxPermittedHours: 7 }),
  Object.freeze({ levelDbA: 87, maxPermittedMinutes: 360, maxPermittedHours: 6 }),
  Object.freeze({ levelDbA: 88, maxPermittedMinutes: 300, maxPermittedHours: 5 }),
  Object.freeze({ levelDbA: 89, maxPermittedMinutes: 270, maxPermittedHours: 4.5 }),
  Object.freeze({ levelDbA: 90, maxPermittedMinutes: 240, maxPermittedHours: 4 }),
  Object.freeze({ levelDbA: 91, maxPermittedMinutes: 210, maxPermittedHours: 3.5 }),
  Object.freeze({ levelDbA: 92, maxPermittedMinutes: 180, maxPermittedHours: 3 }),
  Object.freeze({ levelDbA: 93, maxPermittedMinutes: 160, maxPermittedHours: 160 / 60 }),
  Object.freeze({ levelDbA: 94, maxPermittedMinutes: 135, maxPermittedHours: 2.25 }),
  Object.freeze({ levelDbA: 95, maxPermittedMinutes: 120, maxPermittedHours: 2 }),
  Object.freeze({ levelDbA: 96, maxPermittedMinutes: 105, maxPermittedHours: 1.75 }),
  Object.freeze({ levelDbA: 98, maxPermittedMinutes: 75, maxPermittedHours: 1.25 }),
  Object.freeze({ levelDbA: 100, maxPermittedMinutes: 60, maxPermittedHours: 1 }),
  Object.freeze({ levelDbA: 102, maxPermittedMinutes: 45, maxPermittedHours: 45 / 60 }),
  Object.freeze({ levelDbA: 104, maxPermittedMinutes: 35, maxPermittedHours: 35 / 60 }),
  Object.freeze({ levelDbA: 105, maxPermittedMinutes: 30, maxPermittedHours: 0.5 }),
  Object.freeze({ levelDbA: 106, maxPermittedMinutes: 25, maxPermittedHours: 25 / 60 }),
  Object.freeze({ levelDbA: 108, maxPermittedMinutes: 20, maxPermittedHours: 20 / 60 }),
  Object.freeze({ levelDbA: 110, maxPermittedMinutes: 15, maxPermittedHours: 15 / 60 }),
  Object.freeze({ levelDbA: 112, maxPermittedMinutes: 10, maxPermittedHours: 10 / 60 }),
  Object.freeze({ levelDbA: 114, maxPermittedMinutes: 8, maxPermittedHours: 8 / 60 }),
  Object.freeze({ levelDbA: 115, maxPermittedMinutes: 7, maxPermittedHours: 7 / 60 }),
]);

export function calculateMaxNoiseExposureHours(
  levelDbA: number,
  standard: NoiseDosimetryStandard = 'NR-15',
  referenceShiftHours?: number,
): number {
  assertFiniteNumber(levelDbA, 'OHS_INVALID_NOISE_SEGMENT', 'levelDbA');
  if (levelDbA < 0 || levelDbA > 180) {
    throw new OhsValidationError(
      'OHS_INVALID_NOISE_SEGMENT',
      'levelDbA must be between 0 and 180 dB(A).',
    );
  }
  const params = NOISE_STANDARD_PARAMS[standard];
  const baseHours = referenceShiftHours ?? params.referenceDurationHours;
  assertFiniteNumber(baseHours, 'OHS_INVALID_NOISE_SEGMENT', 'referenceShiftHours');
  if (baseHours <= 0) {
    throw new OhsValidationError(
      'OHS_INVALID_NOISE_SEGMENT',
      'referenceShiftHours must be greater than zero.',
    );
  }

  if (standard === 'NR-15') {
    const shiftScale = baseHours / params.referenceDurationHours;
    // NR-15 Anexo 1 statutory discrete table applies from 85 to 115 dB(A) inclusive,
    // with Item 4 requiring the immediately higher tabulated level for any intermediate value.
    if (levelDbA >= 85 - EPSILON && levelDbA <= 115 + EPSILON) {
      for (const row of NR15_ANEXO1_EXPOSURE_TABLE) {
        if (row.levelDbA >= levelDbA - EPSILON) {
          return row.maxPermittedHours * shiftScale;
        }
      }
      return (7 / 60) * shiftScale;
    }
    if (levelDbA > 115 + EPSILON) {
      // Strictly above 115 dB(A) ceiling (Item 5 & 7 — grave and imminent risk without protection):
      // continue monotonically strictly below the 7-minute (7/60 h) 115 dB(A) boundary.
      return ((7 / 60) * shiftScale) / 2 ** ((levelDbA - 115) / params.exchangeRateDb);
    }
    // Below 85 dB(A) (NR-09 action level / attenuated EPI dose band): q=5 continuous extension.
    const exponent = (levelDbA - params.criterionLevelDbA) / params.exchangeRateDb;
    return baseHours / 2 ** exponent;
  }

  // NHO-01 (Fundacentro, q=3 dB) continuous logarithmic dose curve
  const exponent = (levelDbA - params.criterionLevelDbA) / params.exchangeRateDb;
  return baseHours / 2 ** exponent;
}

function classifyNho01Judgment(dosePct: number): Nho01TechnicalJudgment {
  if (dosePct > 100 + EPSILON) {
    return 'exceeds_tolerance_limit';
  }
  if (dosePct > 80 + EPSILON) {
    return 'uncertainty_region';
  }
  if (dosePct >= 50 - EPSILON) {
    return 'above_action_level';
  }
  return 'acceptable';
}

function classifyNoiseVerdict(
  dosePct: number,
  ceilingExceeded: boolean,
): OhsExposureVerdict {
  if (ceilingExceeded) {
    return 'ceiling_exceeded';
  }
  if (dosePct > 100 + EPSILON) {
    return 'above_tolerance_limit';
  }
  if (dosePct >= 50 - EPSILON) {
    return 'above_action_level';
  }
  return 'acceptable';
}

function evaluateNoiseSeries(
  segments: readonly NoiseExposureSegment[],
  standard: NoiseDosimetryStandard,
  referenceShiftHours: number,
  integrationThresholdDbA: number,
  attenuationDb: number,
): {
  readonly evaluated: readonly NoiseSegmentEvaluation[];
  readonly totalMonitoredHours: number;
  readonly totalDoseFraction: number;
  readonly totalDosePct: number;
  readonly nenDbA: number;
  readonly neDbA: number;
  readonly ceilingExceeded: boolean;
  readonly peakLevelDbA: number;
} {
  const params = NOISE_STANDARD_PARAMS[standard];
  const evaluated: NoiseSegmentEvaluation[] = [];
  let totalMonitoredHours = 0;
  let totalDoseFraction = 0;
  let ceilingExceeded = false;
  let peakLevelDbA = 0;

  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    if (seg === undefined) {
      continue;
    }
    const effectiveLevel = Math.max(0, seg.levelDbA - attenuationDb);
    const maxHours = calculateMaxNoiseExposureHours(
      effectiveLevel,
      standard,
      referenceShiftHours,
    );
    const excludedByThreshold = effectiveLevel < integrationThresholdDbA - EPSILON;
    const doseFraction = excludedByThreshold ? 0 : seg.durationHours / maxHours;
    const segCeiling = effectiveLevel > params.ceilingDbA + EPSILON;

    if (segCeiling) {
      ceilingExceeded = true;
    }
    if (effectiveLevel > peakLevelDbA) {
      peakLevelDbA = effectiveLevel;
    }

    totalMonitoredHours += seg.durationHours;
    totalDoseFraction += doseFraction;

    evaluated.push({
      label: seg.label ?? `Segment ${i + 1}`,
      levelDbA: roundTo(effectiveLevel, 2),
      durationHours: roundTo(seg.durationHours, 4),
      maxPermittedHours: roundTo(maxHours, 4),
      doseContributionPct: roundTo(doseFraction * 100, 4),
      excludedByThreshold,
      ceiling115Exceeded: segCeiling,
    });
  }

  const totalDosePct = totalDoseFraction * 100;
  const nenDbA =
    totalDoseFraction > 0
      ? params.criterionLevelDbA + params.exchangeRateDb * Math.log2(totalDoseFraction)
      : 0;
  const neDbA =
    totalDoseFraction > 0 && totalMonitoredHours > 0
      ? nenDbA + params.exchangeRateDb * Math.log2(referenceShiftHours / totalMonitoredHours)
      : 0;

  return {
    evaluated,
    totalMonitoredHours,
    totalDoseFraction,
    totalDosePct,
    nenDbA,
    neDbA,
    ceilingExceeded,
    peakLevelDbA,
  };
}

function resolveEffectiveAttenuation(spec: HearingProtectorSpec): {
  readonly effectiveAttenuationDb: number;
  readonly doubleProtectionApplied: boolean;
} {
  assertFiniteNumber(spec.nrRsfDb, 'OHS_INVALID_EPI_ATTENUATION', 'nrRsfDb');
  if (spec.nrRsfDb < 0 || spec.nrRsfDb > 45) {
    throw new OhsValidationError(
      'OHS_INVALID_EPI_ATTENUATION',
      'nrRsfDb must be between 0 and 45 dB.',
    );
  }
  const deratingFactor = spec.deratingFactor ?? 1;
  assertFiniteNumber(
    deratingFactor,
    'OHS_INVALID_EPI_ATTENUATION',
    'deratingFactor',
  );
  if (deratingFactor <= 0 || deratingFactor > 1) {
    throw new OhsValidationError(
      'OHS_INVALID_EPI_ATTENUATION',
      'deratingFactor must be in (0, 1].',
    );
  }

  if (spec.secondaryNrRsfDb !== undefined) {
    assertFiniteNumber(
      spec.secondaryNrRsfDb,
      'OHS_INVALID_EPI_ATTENUATION',
      'secondaryNrRsfDb',
    );
    if (spec.secondaryNrRsfDb < 0 || spec.secondaryNrRsfDb > 45) {
      throw new OhsValidationError(
        'OHS_INVALID_EPI_ATTENUATION',
        'secondaryNrRsfDb must be between 0 and 45 dB.',
      );
    }
    const combinedBase = Math.max(spec.nrRsfDb, spec.secondaryNrRsfDb) + 5;
    return {
      effectiveAttenuationDb: roundTo(combinedBase * deratingFactor, 2),
      doubleProtectionApplied: true,
    };
  }

  return {
    effectiveAttenuationDb: roundTo(spec.nrRsfDb * deratingFactor, 2),
    doubleProtectionApplied: false,
  };
}

export function evaluateNoiseDosimetry(
  input: NoiseDosimetryInput,
): NoiseDosimetryReport {
  if (input.segments.length === 0) {
    throw new OhsValidationError(
      'OHS_EMPTY_NOISE_SEGMENTS',
      'At least one noise exposure segment is required.',
    );
  }

  const params = NOISE_STANDARD_PARAMS[input.standard];
  const referenceShiftHours = input.referenceShiftHours ?? params.referenceDurationHours;
  const integrationThresholdDbA = input.integrationThresholdDbA ?? 0;

  assertFiniteNumber(
    referenceShiftHours,
    'OHS_INVALID_NOISE_SEGMENT',
    'referenceShiftHours',
  );
  if (referenceShiftHours <= 0) {
    throw new OhsValidationError(
      'OHS_INVALID_NOISE_SEGMENT',
      'referenceShiftHours must be greater than zero.',
    );
  }
  assertFiniteNumber(
    integrationThresholdDbA,
    'OHS_INVALID_NOISE_SEGMENT',
    'integrationThresholdDbA',
  );
  if (integrationThresholdDbA < 0 || integrationThresholdDbA > 115) {
    throw new OhsValidationError(
      'OHS_INVALID_NOISE_SEGMENT',
      'integrationThresholdDbA must be between 0 and 115 dB(A).',
    );
  }

  for (const seg of input.segments) {
    assertFiniteNumber(seg.levelDbA, 'OHS_INVALID_NOISE_SEGMENT', 'segment.levelDbA');
    assertFiniteNumber(
      seg.durationHours,
      'OHS_INVALID_NOISE_SEGMENT',
      'segment.durationHours',
    );
    if (seg.levelDbA < 0 || seg.levelDbA > 180) {
      throw new OhsValidationError(
        'OHS_INVALID_NOISE_SEGMENT',
        'segment.levelDbA must be between 0 and 180 dB(A).',
      );
    }
    if (seg.durationHours <= 0) {
      throw new OhsValidationError(
        'OHS_INVALID_NOISE_SEGMENT',
        'segment.durationHours must be greater than zero.',
      );
    }
  }

  const unprotected = evaluateNoiseSeries(
    input.segments,
    input.standard,
    referenceShiftHours,
    integrationThresholdDbA,
    0,
  );

  const actionLevelReached = unprotected.totalDosePct >= params.actionLevelDosePct - EPSILON;
  const toleranceLimitExceeded = unprotected.totalDosePct > 100 + EPSILON;
  const verdict = classifyNoiseVerdict(
    unprotected.totalDosePct,
    unprotected.ceilingExceeded,
  );

  let protectedEvaluation: NoiseProtectedEvaluation | null = null;
  if (input.hearingProtector !== undefined) {
    const attenuation = resolveEffectiveAttenuation(input.hearingProtector);
    const prot = evaluateNoiseSeries(
      input.segments,
      input.standard,
      referenceShiftHours,
      integrationThresholdDbA,
      attenuation.effectiveAttenuationDb,
    );
    const protActionReached = prot.totalDosePct >= params.actionLevelDosePct - EPSILON;
    const protLimitExceeded = prot.totalDosePct > 100 + EPSILON;
    protectedEvaluation = {
      effectiveAttenuationDb: attenuation.effectiveAttenuationDb,
      doubleProtectionApplied: attenuation.doubleProtectionApplied,
      approvalCode: input.hearingProtector.approvalCode ?? null,
      segments: prot.evaluated,
      totalDosePct: roundTo(prot.totalDosePct, 2),
      nenDbA: roundTo(prot.nenDbA, 2),
      neDbA: roundTo(prot.neDbA, 2),
      actionLevelReached: protActionReached,
      toleranceLimitExceeded: protLimitExceeded,
      ceiling115Exceeded: prot.ceilingExceeded,
      verdict: classifyNoiseVerdict(prot.totalDosePct, prot.ceilingExceeded),
      epiNeutralizesToleranceLimit: !protLimitExceeded && !prot.ceilingExceeded,
      epiReducesBelowActionLevel: !protActionReached && !prot.ceilingExceeded,
    };
  }

  return {
    standard: input.standard,
    normativeReference: params.normativeReference,
    criterionLevelDbA: params.criterionLevelDbA,
    exchangeRateDb: params.exchangeRateDb,
    referenceShiftHours: roundTo(referenceShiftHours, 4),
    integrationThresholdDbA: roundTo(integrationThresholdDbA, 2),
    totalMonitoredHours: roundTo(unprotected.totalMonitoredHours, 4),
    peakSegmentLevelDbA: roundTo(unprotected.peakLevelDbA, 2),
    segments: unprotected.evaluated,
    totalDoseFraction: roundTo(unprotected.totalDoseFraction, 6),
    totalDosePct: roundTo(unprotected.totalDosePct, 2),
    nenDbA: roundTo(unprotected.nenDbA, 2),
    neDbA: roundTo(unprotected.neDbA, 2),
    actionLevelDosePct: params.actionLevelDosePct,
    actionLevelDbA: params.actionLevelDbA,
    actionLevelReached,
    toleranceLimitExceeded,
    ceiling115Exceeded: unprotected.ceilingExceeded,
    nho01Judgment: classifyNho01Judgment(unprotected.totalDosePct),
    verdict,
    protectedEvaluation,
  };
}

// ---------------------------------------------------------------------------
// 2. Thermal Overload / Heat Stress — IBUTG (NR-15 Anexo 3 & NHO-06 / ACGIH)
// ---------------------------------------------------------------------------

export type MetabolicActivityBand =
  | 'rest'
  | 'light'
  | 'moderate'
  | 'heavy'
  | 'very_heavy';

export interface HeatStressSegmentInput {
  readonly label?: string;
  readonly durationMinutes: number;
  readonly naturalWetBulbC: number;
  readonly globeTempC: number;
  readonly dryBulbC?: number;
  readonly hasSolarLoad: boolean;
  readonly metabolicRateWatts: number;
}

export interface HeatStressSingleInput {
  readonly naturalWetBulbC: number;
  readonly globeTempC: number;
  readonly dryBulbC?: number;
  readonly hasSolarLoad: boolean;
  readonly metabolicRateWatts: number;
  readonly acclimatized: boolean;
  readonly clothingAdjustmentCavC?: number;
}

export interface HeatStressCycleInput {
  readonly segments: readonly HeatStressSegmentInput[];
  readonly acclimatized: boolean;
  readonly clothingAdjustmentCavC?: number;
}

export type HeatStressInput = HeatStressSingleInput | HeatStressCycleInput;

export interface HeatStressLimits {
  readonly metabolicRateWatts: number;
  readonly metabolicBand: MetabolicActivityBand;
  readonly acclimatizedLimitC: number;
  readonly unacclimatizedLimitC: number;
  readonly aboveTableMaxMetabolicRate: boolean;
}

export interface HeatSegmentEvaluation {
  readonly label: string;
  readonly durationMinutes: number;
  readonly hasSolarLoad: boolean;
  readonly ibutgC: number;
  readonly metabolicRateWatts: number;
}

export interface HeatStressReport {
  readonly normativeReference: string;
  readonly acclimatized: boolean;
  readonly hasSolarLoad: boolean;
  readonly totalCycleMinutes: number;
  readonly segments: readonly HeatSegmentEvaluation[];
  readonly ibutgRawC: number;
  readonly clothingAdjustmentCavC: number;
  readonly ibutgEffectiveC: number;
  readonly weightedMetabolicRateWatts: number;
  readonly metabolicBand: MetabolicActivityBand;
  readonly acclimatizedLimitC: number;
  readonly unacclimatizedLimitC: number;
  readonly applicableExposureLimitC: number;
  readonly applicableActionLevelC: number;
  readonly marginToLimitC: number;
  readonly aboveTableMaxMetabolicRate: boolean;
  readonly actionLevelReached: boolean;
  readonly toleranceLimitExceeded: boolean;
  readonly verdict: OhsExposureVerdict;
}

const NR15_HEAT_MIN_METABOLIC_W = 100;
const NR15_HEAT_MAX_METABOLIC_W = 607;

function classifyMetabolicBand(metabolicRateWatts: number): MetabolicActivityBand {
  if (metabolicRateWatts <= 115) {
    return 'rest';
  }
  if (metabolicRateWatts <= 230) {
    return 'light';
  }
  if (metabolicRateWatts <= 360) {
    return 'moderate';
  }
  if (metabolicRateWatts <= 465) {
    return 'heavy';
  }
  return 'very_heavy';
}

export function calculateHeatStressLimitsC(
  metabolicRateWatts: number,
): HeatStressLimits {
  assertFiniteNumber(
    metabolicRateWatts,
    'OHS_INVALID_HEAT_INPUT',
    'metabolicRateWatts',
  );
  if (metabolicRateWatts <= 0) {
    throw new OhsValidationError(
      'OHS_INVALID_HEAT_INPUT',
      'metabolicRateWatts must be greater than zero.',
    );
  }
  const effectiveM = Math.max(NR15_HEAT_MIN_METABOLIC_W, metabolicRateWatts);
  const log10M = Math.log10(effectiveM);
  // ISO 7243 / ACGIH / NHO-06 / NR-15 Anexo 3 continuous reference curves
  const acclimatizedLimitC = roundTo(56.7 - 11.5 * log10M, 1);
  const unacclimatizedLimitC = roundTo(59.9 - 14.1 * log10M, 1);

  return {
    metabolicRateWatts: roundTo(metabolicRateWatts, 2),
    metabolicBand: classifyMetabolicBand(metabolicRateWatts),
    acclimatizedLimitC,
    unacclimatizedLimitC,
    aboveTableMaxMetabolicRate: metabolicRateWatts > NR15_HEAT_MAX_METABOLIC_W,
  };
}

function computeSegmentIbutgC(
  naturalWetBulbC: number,
  globeTempC: number,
  dryBulbC: number | undefined,
  hasSolarLoad: boolean,
): number {
  assertFiniteNumber(naturalWetBulbC, 'OHS_INVALID_HEAT_INPUT', 'naturalWetBulbC');
  assertFiniteNumber(globeTempC, 'OHS_INVALID_HEAT_INPUT', 'globeTempC');

  if (hasSolarLoad) {
    if (dryBulbC === undefined) {
      throw new OhsValidationError(
        'OHS_HEAT_DRY_BULB_REQUIRED',
        'dryBulbC (Tbs) is required when hasSolarLoad is true.',
      );
    }
    assertFiniteNumber(dryBulbC, 'OHS_INVALID_HEAT_INPUT', 'dryBulbC');
    return 0.7 * naturalWetBulbC + 0.2 * globeTempC + 0.1 * dryBulbC;
  }

  return 0.7 * naturalWetBulbC + 0.3 * globeTempC;
}

export function evaluateHeatStressIbutg(input: HeatStressInput): HeatStressReport {
  const cavC = input.clothingAdjustmentCavC ?? 0;
  assertFiniteNumber(cavC, 'OHS_INVALID_HEAT_INPUT', 'clothingAdjustmentCavC');
  if (cavC < -5 || cavC > 20) {
    throw new OhsValidationError(
      'OHS_INVALID_HEAT_INPUT',
      'clothingAdjustmentCavC must be between -5 and 20 °C.',
    );
  }

  let rawSegments: readonly HeatStressSegmentInput[];
  if ('segments' in input) {
    if (input.segments.length === 0) {
      throw new OhsValidationError(
        'OHS_EMPTY_HEAT_SEGMENTS',
        'At least one thermal cycle segment is required.',
      );
    }
    rawSegments = input.segments;
  } else {
    const singleSeg: HeatStressSegmentInput =
      input.dryBulbC !== undefined
        ? {
            label: 'Single Measurement',
            durationMinutes: 60,
            naturalWetBulbC: input.naturalWetBulbC,
            globeTempC: input.globeTempC,
            dryBulbC: input.dryBulbC,
            hasSolarLoad: input.hasSolarLoad,
            metabolicRateWatts: input.metabolicRateWatts,
          }
        : {
            label: 'Single Measurement',
            durationMinutes: 60,
            naturalWetBulbC: input.naturalWetBulbC,
            globeTempC: input.globeTempC,
            hasSolarLoad: input.hasSolarLoad,
            metabolicRateWatts: input.metabolicRateWatts,
          };
    rawSegments = [singleSeg];
  }

  const evaluatedSegments: HeatSegmentEvaluation[] = [];
  let totalMinutes = 0;
  let weightedIbutgNumerator = 0;
  let weightedMetabolicNumerator = 0;
  let anySolarLoad = false;

  for (let i = 0; i < rawSegments.length; i += 1) {
    const seg = rawSegments[i];
    if (seg === undefined) {
      continue;
    }
    assertFiniteNumber(
      seg.durationMinutes,
      'OHS_INVALID_HEAT_INPUT',
      'segment.durationMinutes',
    );
    assertFiniteNumber(
      seg.metabolicRateWatts,
      'OHS_INVALID_HEAT_INPUT',
      'segment.metabolicRateWatts',
    );
    if (seg.durationMinutes <= 0) {
      throw new OhsValidationError(
        'OHS_INVALID_HEAT_INPUT',
        'segment.durationMinutes must be greater than zero.',
      );
    }
    if (seg.metabolicRateWatts <= 0) {
      throw new OhsValidationError(
        'OHS_INVALID_HEAT_INPUT',
        'segment.metabolicRateWatts must be greater than zero.',
      );
    }

    const ibutgSeg = computeSegmentIbutgC(
      seg.naturalWetBulbC,
      seg.globeTempC,
      seg.dryBulbC,
      seg.hasSolarLoad,
    );
    if (seg.hasSolarLoad) {
      anySolarLoad = true;
    }

    totalMinutes += seg.durationMinutes;
    weightedIbutgNumerator += ibutgSeg * seg.durationMinutes;
    weightedMetabolicNumerator += seg.metabolicRateWatts * seg.durationMinutes;

    evaluatedSegments.push({
      label: seg.label ?? `Thermal Segment ${i + 1}`,
      durationMinutes: roundTo(seg.durationMinutes, 2),
      hasSolarLoad: seg.hasSolarLoad,
      ibutgC: roundTo(ibutgSeg, 2),
      metabolicRateWatts: roundTo(seg.metabolicRateWatts, 2),
    });
  }

  const ibutgRawC = weightedIbutgNumerator / totalMinutes;
  const ibutgEffectiveC = ibutgRawC + cavC;
  const weightedMetabolicRateWatts = weightedMetabolicNumerator / totalMinutes;
  const limits = calculateHeatStressLimitsC(weightedMetabolicRateWatts);

  const applicableExposureLimitC = input.acclimatized
    ? limits.acclimatizedLimitC
    : limits.unacclimatizedLimitC;
  // Under NHO-06 / ACGIH, the unacclimatized curve serves as the Action Level for acclimatized workers
  const applicableActionLevelC = limits.unacclimatizedLimitC;

  const toleranceLimitExceeded =
    limits.aboveTableMaxMetabolicRate ||
    ibutgEffectiveC > applicableExposureLimitC + EPSILON;
  const actionLevelReached =
    toleranceLimitExceeded || ibutgEffectiveC >= applicableActionLevelC - EPSILON;

  let verdict: OhsExposureVerdict = 'acceptable';
  if (toleranceLimitExceeded) {
    verdict = 'above_tolerance_limit';
  } else if (actionLevelReached) {
    verdict = 'above_action_level';
  }

  return {
    normativeReference: 'NR-15 Anexo 3 (Portaria SEPRT 1.359/2019) / Fundacentro NHO-06',
    acclimatized: input.acclimatized,
    hasSolarLoad: anySolarLoad,
    totalCycleMinutes: roundTo(totalMinutes, 2),
    segments: evaluatedSegments,
    ibutgRawC: roundTo(ibutgRawC, 2),
    clothingAdjustmentCavC: roundTo(cavC, 2),
    ibutgEffectiveC: roundTo(ibutgEffectiveC, 2),
    weightedMetabolicRateWatts: roundTo(weightedMetabolicRateWatts, 2),
    metabolicBand: limits.metabolicBand,
    acclimatizedLimitC: limits.acclimatizedLimitC,
    unacclimatizedLimitC: limits.unacclimatizedLimitC,
    applicableExposureLimitC,
    applicableActionLevelC,
    marginToLimitC: roundTo(applicableExposureLimitC - ibutgEffectiveC, 2),
    aboveTableMaxMetabolicRate: limits.aboveTableMaxMetabolicRate,
    actionLevelReached,
    toleranceLimitExceeded,
    verdict,
  };
}

// ---------------------------------------------------------------------------
// 3. Inhaled Chemical Agents & Additive Mixture (NR-15, NR-09, ACGIH)
// ---------------------------------------------------------------------------

export type ChemicalConcentrationUnit = 'ppm' | 'mg/m3';

export type ChemicalStandardRegime = 'NR-15' | 'ACGIH' | 'MOST_RESTRICTIVE';

export type AdditiveEvaluationMode = 'by_effect_group' | 'all_substances';

export interface OhsChemicalAgentSpec {
  readonly substanceKey: string;
  readonly displayNamePt: string;
  readonly casNumber: string;
  readonly unit: ChemicalConcentrationUnit;
  readonly nr15LtTwa: number | null;
  readonly nr15Ceiling: number | null;
  readonly acgihTlvTwa: number;
  readonly acgihStel: number | null;
  readonly acgihCeiling: number | null;
  readonly isVrtCarcinogen: boolean;
  readonly skinAbsorption: boolean;
  readonly effectGroup: string;
  readonly normativeNote: string;
}

export const OHS_CHEMICAL_CATALOG: Readonly<Record<string, OhsChemicalAgentSpec>> = {
  benzene: {
    substanceKey: 'benzene',
    displayNamePt: 'Benzeno',
    casNumber: '71-43-2',
    unit: 'ppm',
    nr15LtTwa: 1.0,
    nr15Ceiling: null,
    acgihTlvTwa: 0.5,
    acgihStel: 2.5,
    acgihCeiling: null,
    isVrtCarcinogen: true,
    skinAbsorption: true,
    effectGroup: 'hematopoietic_carcinogen',
    normativeNote: 'NR-15 Anexo 13-A VRT-MPT (1,0 ppm geral) — carcinogênico sem limite seguro.',
  },
  toluene: {
    substanceKey: 'toluene',
    displayNamePt: 'Tolueno',
    casNumber: '108-88-3',
    unit: 'ppm',
    nr15LtTwa: 78,
    nr15Ceiling: null,
    acgihTlvTwa: 20,
    acgihStel: null,
    acgihCeiling: null,
    isVrtCarcinogen: false,
    skinAbsorption: true,
    effectGroup: 'cns_solvents',
    normativeNote: 'NR-15 Anexo 11 (78 ppm, absorção cutânea) / ACGIH TLV-TWA 20 ppm.',
  },
  xylene: {
    substanceKey: 'xylene',
    displayNamePt: 'Xileno',
    casNumber: '1330-20-7',
    unit: 'ppm',
    nr15LtTwa: 78,
    nr15Ceiling: null,
    acgihTlvTwa: 20,
    acgihStel: null,
    acgihCeiling: null,
    isVrtCarcinogen: false,
    skinAbsorption: false,
    effectGroup: 'cns_solvents',
    normativeNote: 'NR-15 Anexo 11 (78 ppm) / ACGIH TLV-TWA 20 ppm — aditivo com solventes SNC.',
  },
  vinyl_chloride: {
    substanceKey: 'vinyl_chloride',
    displayNamePt: 'Cloreto de Vinila',
    casNumber: '75-01-4',
    unit: 'ppm',
    nr15LtTwa: 156,
    nr15Ceiling: 156,
    acgihTlvTwa: 1.0,
    acgihStel: null,
    acgihCeiling: null,
    isVrtCarcinogen: true,
    skinAbsorption: false,
    effectGroup: 'hepatic_carcinogen',
    normativeNote: 'NR-15 Anexo 11 Valor Teto (156 ppm) / ACGIH TLV-TWA 1,0 ppm (A1).',
  },
  crystalline_silica: {
    substanceKey: 'crystalline_silica',
    displayNamePt: 'Sílica Livre Cristalina (Quartzo Respirável)',
    casNumber: '14808-60-7',
    unit: 'mg/m3',
    nr15LtTwa: 0.0784,
    nr15Ceiling: null,
    acgihTlvTwa: 0.025,
    acgihStel: null,
    acgihCeiling: null,
    isVrtCarcinogen: true,
    skinAbsorption: false,
    effectGroup: 'pulmonary_fibrogenic',
    normativeNote: 'NR-15 Anexo 12 LT = 8 / (%SiO2 + 2) mg/m³ (base 100% quartzo) / ACGIH 0,025 mg/m³.',
  },
  carbon_monoxide: {
    substanceKey: 'carbon_monoxide',
    displayNamePt: 'Monóxido de Carbono (CO)',
    casNumber: '630-08-0',
    unit: 'ppm',
    nr15LtTwa: 39,
    nr15Ceiling: null,
    acgihTlvTwa: 25,
    acgihStel: null,
    acgihCeiling: null,
    isVrtCarcinogen: false,
    skinAbsorption: false,
    effectGroup: 'chemical_asphyxiants',
    normativeNote: 'NR-15 Anexo 11 (39 ppm) / ACGIH TLV-TWA 25 ppm — asfixiante químico.',
  },
  hydrogen_sulfide: {
    substanceKey: 'hydrogen_sulfide',
    displayNamePt: 'Gás Sulfídrico (H2S)',
    casNumber: '7783-06-4',
    unit: 'ppm',
    nr15LtTwa: 8,
    nr15Ceiling: null,
    acgihTlvTwa: 1.0,
    acgihStel: 5.0,
    acgihCeiling: null,
    isVrtCarcinogen: false,
    skinAbsorption: false,
    effectGroup: 'chemical_asphyxiants',
    normativeNote: 'NR-15 Anexo 11 (8 ppm) / ACGIH TLV-TWA 1,0 ppm, STEL 5,0 ppm.',
  },
  formaldehyde: {
    substanceKey: 'formaldehyde',
    displayNamePt: 'Formaldeído',
    casNumber: '50-00-0',
    unit: 'ppm',
    nr15LtTwa: 1.6,
    nr15Ceiling: 1.6,
    acgihTlvTwa: 0.1,
    acgihStel: 0.3,
    acgihCeiling: null,
    isVrtCarcinogen: true,
    skinAbsorption: false,
    effectGroup: 'respiratory_irritants',
    normativeNote: 'NR-15 Anexo 11 Valor Teto (1,6 ppm) / ACGIH TLV-TWA 0,1 ppm, STEL 0,3 ppm.',
  },
};

export interface ChemicalMeasurementInput {
  readonly substanceKey: string;
  readonly twaConcentration: number;
  readonly peakConcentration?: number;
  readonly unit?: ChemicalConcentrationUnit;
  readonly quartzPercentage?: number;
  readonly effectGroupOverride?: string;
  readonly customAgent?: OhsChemicalAgentSpec;
}

export interface ChemicalExposureInput {
  readonly standard?: ChemicalStandardRegime;
  readonly additiveMode?: AdditiveEvaluationMode;
  readonly measurements: readonly ChemicalMeasurementInput[];
}

export interface ChemicalAgentVerdict {
  readonly substanceKey: string;
  readonly displayNamePt: string;
  readonly casNumber: string;
  readonly unit: ChemicalConcentrationUnit;
  readonly effectGroup: string;
  readonly twaConcentration: number;
  readonly peakConcentration: number | null;
  readonly applicableTwaLimit: number;
  readonly applicableCeilingLimit: number | null;
  readonly actionLevel: number;
  readonly ratioToTwaLimit: number;
  readonly ratioToCeilingLimit: number | null;
  readonly isVrtCarcinogen: boolean;
  readonly actionLevelReached: boolean;
  readonly toleranceLimitExceeded: boolean;
  readonly ceilingExceeded: boolean;
  readonly verdict: OhsExposureVerdict;
  readonly normativeNote: string;
}

export interface ChemicalAdditiveGroupResult {
  readonly effectGroup: string;
  readonly substanceKeys: readonly string[];
  readonly additiveIndexEm: number;
  readonly actionLevelReached: boolean;
  readonly exceeded: boolean;
}

export interface ChemicalExposureReport {
  readonly standard: ChemicalStandardRegime;
  readonly additiveMode: AdditiveEvaluationMode;
  readonly evaluatedAgents: readonly ChemicalAgentVerdict[];
  readonly additiveGroups: readonly ChemicalAdditiveGroupResult[];
  readonly combinedAdditiveIndexEm: number;
  readonly maxGroupAdditiveIndexEm: number;
  readonly additiveMixtureExceeded: boolean;
  readonly anyCeilingExceeded: boolean;
  readonly anyToleranceLimitExceeded: boolean;
  readonly anyActionLevelReached: boolean;
  readonly overallVerdict: OhsExposureVerdict;
}

export function calculateNr15SilicaLimitMgM3(quartzPercentage: number): number {
  assertFiniteNumber(
    quartzPercentage,
    'OHS_INVALID_SILICA_PERCENTAGE',
    'quartzPercentage',
  );
  if (quartzPercentage < 0 || quartzPercentage > 100) {
    throw new OhsValidationError(
      'OHS_INVALID_SILICA_PERCENTAGE',
      'quartzPercentage must be between 0 and 100.',
    );
  }
  return roundTo(8 / (quartzPercentage + 2), 4);
}

function resolveChemicalLimits(
  agent: OhsChemicalAgentSpec,
  standard: ChemicalStandardRegime,
  quartzPercentage?: number,
): {
  readonly twaLimit: number;
  readonly ceilingLimit: number | null;
} {
  let nr15Twa = agent.nr15LtTwa;
  if (agent.substanceKey === 'crystalline_silica' && quartzPercentage !== undefined) {
    nr15Twa = calculateNr15SilicaLimitMgM3(quartzPercentage);
  }

  if (standard === 'NR-15') {
    const resolvedTwa = nr15Twa ?? agent.acgihTlvTwa;
    return {
      twaLimit: resolvedTwa,
      ceilingLimit: agent.nr15Ceiling,
    };
  }

  if (standard === 'ACGIH') {
    return {
      twaLimit: agent.acgihTlvTwa,
      ceilingLimit: agent.acgihCeiling,
    };
  }

  // MOST_RESTRICTIVE
  const twaCandidates = [agent.acgihTlvTwa];
  if (nr15Twa !== null) {
    twaCandidates.push(nr15Twa);
  }
  const ceilingCandidates: number[] = [];
  if (agent.nr15Ceiling !== null) {
    ceilingCandidates.push(agent.nr15Ceiling);
  }
  if (agent.acgihCeiling !== null) {
    ceilingCandidates.push(agent.acgihCeiling);
  }

  return {
    twaLimit: Math.min(...twaCandidates),
    ceilingLimit: ceilingCandidates.length > 0 ? Math.min(...ceilingCandidates) : null,
  };
}

export function evaluateChemicalExposureOhs(
  input: ChemicalExposureInput,
): ChemicalExposureReport {
  if (input.measurements.length === 0) {
    throw new OhsValidationError(
      'OHS_EMPTY_CHEMICAL_MEASUREMENTS',
      'At least one chemical measurement is required.',
    );
  }

  const standard: ChemicalStandardRegime = input.standard ?? 'NR-15';
  const additiveMode: AdditiveEvaluationMode = input.additiveMode ?? 'by_effect_group';
  const evaluatedAgents: ChemicalAgentVerdict[] = [];
  const groupBuckets = new Map<string, { keys: string[]; ratioSum: number }>();

  let combinedAdditiveIndexEm = 0;
  let anyCeilingExceeded = false;
  let anyToleranceLimitExceeded = false;
  let anyActionLevelReached = false;

  for (const item of input.measurements) {
    const agent = item.customAgent ?? OHS_CHEMICAL_CATALOG[item.substanceKey];
    if (agent === undefined) {
      throw new OhsValidationError(
        'OHS_UNKNOWN_CHEMICAL_AGENT',
        `Unknown chemical substanceKey: "${item.substanceKey}". Provide a catalog key or customAgent.`,
      );
    }

    assertFiniteNumber(
      item.twaConcentration,
      'OHS_INVALID_CHEMICAL_MEASUREMENT',
      `${item.substanceKey}.twaConcentration`,
    );
    if (item.twaConcentration < 0) {
      throw new OhsValidationError(
        'OHS_INVALID_CHEMICAL_MEASUREMENT',
        `${item.substanceKey}.twaConcentration cannot be negative.`,
      );
    }

    if (item.peakConcentration !== undefined) {
      assertFiniteNumber(
        item.peakConcentration,
        'OHS_INVALID_CHEMICAL_MEASUREMENT',
        `${item.substanceKey}.peakConcentration`,
      );
      if (item.peakConcentration < 0) {
        throw new OhsValidationError(
          'OHS_INVALID_CHEMICAL_MEASUREMENT',
          `${item.substanceKey}.peakConcentration cannot be negative.`,
        );
      }
    }

    if (item.unit !== undefined && item.unit !== agent.unit) {
      throw new OhsValidationError(
        'OHS_INVALID_CHEMICAL_MEASUREMENT',
        `Unit mismatch for "${agent.substanceKey}": expected "${agent.unit}", received "${item.unit}".`,
      );
    }

    const { twaLimit, ceilingLimit } = resolveChemicalLimits(
      agent,
      standard,
      item.quartzPercentage,
    );
    if (!Number.isFinite(twaLimit) || twaLimit <= 0) {
      throw new OhsValidationError(
        'OHS_INVALID_CHEMICAL_MEASUREMENT',
        `Applicable TWA limit for "${agent.substanceKey}" must be greater than zero.`,
      );
    }

    const actionLevel = twaLimit * 0.5;
    const ratioToTwaLimit = item.twaConcentration / twaLimit;

    const effectivePeak = Math.max(
      item.twaConcentration,
      item.peakConcentration ?? 0,
    );
    const ratioToCeilingLimit =
      ceilingLimit !== null && ceilingLimit > 0
        ? effectivePeak / ceilingLimit
        : null;
    const ceilingExceeded =
      ceilingLimit !== null && effectivePeak > ceilingLimit + EPSILON;
    const twaExceeded = ratioToTwaLimit > 1 + EPSILON;
    const toleranceLimitExceeded = ceilingExceeded || twaExceeded;
    const actionLevelReached =
      toleranceLimitExceeded ||
      ratioToTwaLimit >= 0.5 - EPSILON ||
      (ratioToCeilingLimit !== null && ratioToCeilingLimit >= 0.5 - EPSILON);

    let verdict: OhsExposureVerdict = 'acceptable';
    if (ceilingExceeded) {
      verdict = 'ceiling_exceeded';
    } else if (toleranceLimitExceeded) {
      verdict = 'above_tolerance_limit';
    } else if (actionLevelReached) {
      verdict = 'above_action_level';
    }

    if (ceilingExceeded) {
      anyCeilingExceeded = true;
    }
    if (toleranceLimitExceeded) {
      anyToleranceLimitExceeded = true;
    }
    if (actionLevelReached) {
      anyActionLevelReached = true;
    }

    const effectGroup = item.effectGroupOverride ?? agent.effectGroup;
    combinedAdditiveIndexEm += ratioToTwaLimit;

    const bucketKey = additiveMode === 'all_substances' ? 'all_substances' : effectGroup;
    const existing = groupBuckets.get(bucketKey);
    if (existing !== undefined) {
      existing.keys.push(agent.substanceKey);
      existing.ratioSum += ratioToTwaLimit;
    } else {
      groupBuckets.set(bucketKey, {
        keys: [agent.substanceKey],
        ratioSum: ratioToTwaLimit,
      });
    }

    evaluatedAgents.push({
      substanceKey: agent.substanceKey,
      displayNamePt: agent.displayNamePt,
      casNumber: agent.casNumber,
      unit: agent.unit,
      effectGroup,
      twaConcentration: roundTo(item.twaConcentration, 4),
      peakConcentration:
        item.peakConcentration !== undefined ? roundTo(item.peakConcentration, 4) : null,
      applicableTwaLimit: roundTo(twaLimit, 4),
      applicableCeilingLimit: ceilingLimit !== null ? roundTo(ceilingLimit, 4) : null,
      actionLevel: roundTo(actionLevel, 4),
      ratioToTwaLimit: roundTo(ratioToTwaLimit, 4),
      ratioToCeilingLimit:
        ratioToCeilingLimit !== null ? roundTo(ratioToCeilingLimit, 4) : null,
      isVrtCarcinogen: agent.isVrtCarcinogen,
      actionLevelReached,
      toleranceLimitExceeded,
      ceilingExceeded,
      verdict,
      normativeNote: agent.normativeNote,
    });
  }

  const additiveGroups: ChemicalAdditiveGroupResult[] = [];
  let maxGroupAdditiveIndexEm = 0;
  let additiveMixtureExceeded = false;
  let anyGroupActionReached = false;

  for (const [groupName, bucket] of groupBuckets.entries()) {
    const groupEm = bucket.ratioSum;
    const exceeded = groupEm > 1 + EPSILON;
    const groupAction = exceeded || groupEm >= 0.5 - EPSILON;

    if (groupEm > maxGroupAdditiveIndexEm) {
      maxGroupAdditiveIndexEm = groupEm;
    }
    if (bucket.keys.length >= 2 && exceeded) {
      additiveMixtureExceeded = true;
    }
    if (bucket.keys.length >= 2 && groupAction) {
      anyGroupActionReached = true;
    }

    additiveGroups.push({
      effectGroup: groupName,
      substanceKeys: bucket.keys,
      additiveIndexEm: roundTo(groupEm, 4),
      actionLevelReached: groupAction,
      exceeded,
    });
  }

  additiveGroups.sort((a, b) => {
    if (b.additiveIndexEm !== a.additiveIndexEm) {
      return b.additiveIndexEm - a.additiveIndexEm;
    }
    return a.effectGroup.localeCompare(b.effectGroup);
  });

  const combinedActionReached = anyActionLevelReached || anyGroupActionReached;
  let overallVerdict: OhsExposureVerdict = 'acceptable';
  if (anyCeilingExceeded) {
    overallVerdict = 'ceiling_exceeded';
  } else if (anyToleranceLimitExceeded || additiveMixtureExceeded) {
    overallVerdict = 'above_tolerance_limit';
  } else if (combinedActionReached) {
    overallVerdict = 'above_action_level';
  }

  return {
    standard,
    additiveMode,
    evaluatedAgents,
    additiveGroups,
    combinedAdditiveIndexEm: roundTo(combinedAdditiveIndexEm, 4),
    maxGroupAdditiveIndexEm: roundTo(maxGroupAdditiveIndexEm, 4),
    additiveMixtureExceeded,
    anyCeilingExceeded,
    anyToleranceLimitExceeded: anyToleranceLimitExceeded || additiveMixtureExceeded,
    anyActionLevelReached: combinedActionReached,
    overallVerdict,
  };
}

// ---------------------------------------------------------------------------
// 4. 3D Risk Map (NR-05 / NR-01) & ISO 45001 Hierarchy of Controls
// ---------------------------------------------------------------------------

export type OhsRiskGroup =
  | 'physical'
  | 'chemical'
  | 'biological'
  | 'ergonomic'
  | 'accident';

export type OhsRiskColorName = 'green' | 'red' | 'brown' | 'yellow' | 'blue';

export type OhsRiskLevel = 'low' | 'moderate' | 'high' | 'critical';

export type OhsCircleIntensity = 'small' | 'medium' | 'large';

export type OhsControlHierarchyTier =
  | 'elimination'
  | 'substitution'
  | 'engineering_epc'
  | 'administrative'
  | 'ppe_epi';

export interface OhsRiskGroupDescriptor {
  readonly riskGroup: OhsRiskGroup;
  readonly nr05GroupNumber: 1 | 2 | 3 | 4 | 5;
  readonly groupLabelPt: string;
  readonly colorName: OhsRiskColorName;
  readonly colorHex: string;
}

export const OHS_RISK_GROUP_METADATA: Readonly<
  Record<OhsRiskGroup, OhsRiskGroupDescriptor>
> = {
  physical: {
    riskGroup: 'physical',
    nr05GroupNumber: 1,
    groupLabelPt: 'Físico',
    colorName: 'green',
    colorHex: '#22C55E',
  },
  chemical: {
    riskGroup: 'chemical',
    nr05GroupNumber: 2,
    groupLabelPt: 'Químico',
    colorName: 'red',
    colorHex: '#EF4444',
  },
  biological: {
    riskGroup: 'biological',
    nr05GroupNumber: 3,
    groupLabelPt: 'Biológico',
    colorName: 'brown',
    colorHex: '#92400E',
  },
  ergonomic: {
    riskGroup: 'ergonomic',
    nr05GroupNumber: 4,
    groupLabelPt: 'Ergonômico',
    colorName: 'yellow',
    colorHex: '#EAB308',
  },
  accident: {
    riskGroup: 'accident',
    nr05GroupNumber: 5,
    groupLabelPt: 'Acidente',
    colorName: 'blue',
    colorHex: '#3B82F6',
  },
};

export interface Iso45001ControlTierDescriptor {
  readonly tier: OhsControlHierarchyTier;
  readonly priorityRank: 1 | 2 | 3 | 4 | 5;
  readonly tierLabelPt: string;
  readonly reductionFactor: number;
}

export const ISO45001_CONTROL_HIERARCHY: Readonly<
  Record<OhsControlHierarchyTier, Iso45001ControlTierDescriptor>
> = {
  elimination: {
    tier: 'elimination',
    priorityRank: 1,
    tierLabelPt: 'Eliminação',
    reductionFactor: 1.0,
  },
  substitution: {
    tier: 'substitution',
    priorityRank: 2,
    tierLabelPt: 'Substituição',
    reductionFactor: 0.65,
  },
  engineering_epc: {
    tier: 'engineering_epc',
    priorityRank: 3,
    tierLabelPt: 'Controles de Engenharia / EPC',
    reductionFactor: 0.5,
  },
  administrative: {
    tier: 'administrative',
    priorityRank: 4,
    tierLabelPt: 'Controles Administrativos',
    reductionFactor: 0.25,
  },
  ppe_epi: {
    tier: 'ppe_epi',
    priorityRank: 5,
    tierLabelPt: 'EPI (Equipamento de Proteção Individual)',
    reductionFactor: 0.15,
  },
};

export interface OhsControlMeasure {
  readonly controlId: string;
  readonly tier: OhsControlHierarchyTier;
  readonly description: string;
  readonly implemented: boolean;
  readonly approvalCode?: string;
}

export interface OhsPrioritizedControl extends OhsControlMeasure {
  readonly priorityRank: 1 | 2 | 3 | 4 | 5;
  readonly tierLabelPt: string;
}

export interface OhsRiskZone3DInput {
  readonly zoneId: string;
  readonly label: string;
  readonly position: SpatialPoint3D;
  readonly radiusMeters?: number;
  readonly riskGroup: OhsRiskGroup;
  readonly agentDescription: string;
  readonly exposedWorkersCount: number;
  readonly probability: 1 | 2 | 3 | 4 | 5;
  readonly severity: 1 | 2 | 3 | 4 | 5;
  readonly controls: readonly OhsControlMeasure[];
}

export interface OhsRiskZone3DSummary {
  readonly zoneId: string;
  readonly label: string;
  readonly position: SpatialPoint3D;
  readonly radiusMeters: number;
  readonly riskGroup: OhsRiskGroup;
  readonly nr05GroupNumber: 1 | 2 | 3 | 4 | 5;
  readonly groupLabelPt: string;
  readonly colorName: OhsRiskColorName;
  readonly colorHex: string;
  readonly agentDescription: string;
  readonly exposedWorkersCount: number;
  readonly inherentRiskScore: number;
  readonly riskLevel: OhsRiskLevel;
  readonly circleIntensity: OhsCircleIntensity;
  readonly residualRiskScore: number;
  readonly residualRiskLevel: OhsRiskLevel;
  readonly prioritizedControls: readonly OhsPrioritizedControl[];
  readonly highestImplementedTier: OhsControlHierarchyTier | null;
  readonly recommendedNextTier: OhsControlHierarchyTier | null;
  readonly epiOnlyDependencyWarning: boolean;
}

export interface OhsPrioritizedControlAction {
  readonly zoneId: string;
  readonly zoneLabel: string;
  readonly riskGroup: OhsRiskGroup;
  readonly inherentRiskScore: number;
  readonly controlId: string;
  readonly tier: OhsControlHierarchyTier;
  readonly priorityRank: 1 | 2 | 3 | 4 | 5;
  readonly tierLabelPt: string;
  readonly description: string;
}

export interface OhsControlTierCount {
  readonly total: number;
  readonly implemented: number;
}

export interface OhsRiskMapBoundingBox3D {
  readonly min: SpatialPoint3D;
  readonly max: SpatialPoint3D;
}

export interface OhsRiskMapSummary {
  readonly normativeReference: string;
  readonly totalZones: number;
  readonly totalExposedWorkers: number;
  readonly zones: readonly OhsRiskZone3DSummary[];
  readonly countsByGroup: Readonly<Record<OhsRiskGroup, number>>;
  readonly countsByRiskLevel: Readonly<Record<OhsRiskLevel, number>>;
  readonly hierarchyDistribution: Readonly<
    Record<OhsControlHierarchyTier, OhsControlTierCount>
  >;
  readonly criticalZoneIds: readonly string[];
  readonly epiOnlyDependencyZoneIds: readonly string[];
  readonly prioritizedActionQueue: readonly OhsPrioritizedControlAction[];
  readonly boundingBox3D: OhsRiskMapBoundingBox3D | null;
}

function classifyRiskLevel(score: number): OhsRiskLevel {
  if (score >= 16) {
    return 'critical';
  }
  if (score >= 10) {
    return 'high';
  }
  if (score >= 5) {
    return 'moderate';
  }
  return 'low';
}

function defaultRadiusForRiskLevel(level: OhsRiskLevel): number {
  switch (level) {
    case 'critical':
      return 4.0;
    case 'high':
      return 3.0;
    case 'moderate':
      return 2.0;
    case 'low':
      return 1.0;
  }
}

function circleIntensityForRiskLevel(level: OhsRiskLevel): OhsCircleIntensity {
  if (level === 'low') {
    return 'small';
  }
  if (level === 'moderate') {
    return 'medium';
  }
  return 'large';
}

export function prioritizeControlsIso45001(
  controls: readonly OhsControlMeasure[],
): readonly OhsPrioritizedControl[] {
  const enriched: OhsPrioritizedControl[] = controls.map((ctrl) => {
    const desc = ISO45001_CONTROL_HIERARCHY[ctrl.tier];
    return {
      ...ctrl,
      priorityRank: desc.priorityRank,
      tierLabelPt: desc.tierLabelPt,
    };
  });

  enriched.sort((a, b) => {
    if (a.priorityRank !== b.priorityRank) {
      return a.priorityRank - b.priorityRank;
    }
    return a.controlId.localeCompare(b.controlId);
  });

  return enriched;
}

function computeResidualRiskScore(
  inherentScore: number,
  prioritizedControls: readonly OhsPrioritizedControl[],
): number {
  const implementedTiers = new Set<OhsControlHierarchyTier>();
  for (const ctrl of prioritizedControls) {
    if (ctrl.implemented) {
      implementedTiers.add(ctrl.tier);
    }
  }

  if (implementedTiers.has('elimination')) {
    return 1;
  }

  let multiplier = 1;
  for (const tier of implementedTiers) {
    const desc = ISO45001_CONTROL_HIERARCHY[tier];
    multiplier *= 1 - desc.reductionFactor;
  }

  return roundTo(Math.max(1, inherentScore * multiplier), 2);
}

function validateRiskZone(zone: OhsRiskZone3DInput): void {
  if (zone.zoneId.trim().length === 0) {
    throw new OhsValidationError(
      'OHS_INVALID_RISK_ZONE',
      'zoneId must be a non-empty string.',
    );
  }
  assertFiniteNumber(zone.position.x, 'OHS_INVALID_RISK_ZONE', 'position.x');
  assertFiniteNumber(zone.position.y, 'OHS_INVALID_RISK_ZONE', 'position.y');
  assertFiniteNumber(zone.position.z, 'OHS_INVALID_RISK_ZONE', 'position.z');

  if (zone.radiusMeters !== undefined) {
    assertFiniteNumber(zone.radiusMeters, 'OHS_INVALID_RISK_ZONE', 'radiusMeters');
    if (zone.radiusMeters <= 0) {
      throw new OhsValidationError(
        'OHS_INVALID_RISK_ZONE',
        'radiusMeters must be greater than zero.',
      );
    }
  }

  assertFiniteNumber(
    zone.exposedWorkersCount,
    'OHS_INVALID_RISK_ZONE',
    'exposedWorkersCount',
  );
  if (!Number.isInteger(zone.exposedWorkersCount) || zone.exposedWorkersCount < 0) {
    throw new OhsValidationError(
      'OHS_INVALID_RISK_ZONE',
      'exposedWorkersCount must be a non-negative integer.',
    );
  }

  if (
    !Number.isInteger(zone.probability) ||
    zone.probability < 1 ||
    zone.probability > 5
  ) {
    throw new OhsValidationError(
      'OHS_INVALID_RISK_ZONE',
      'probability must be an integer between 1 and 5.',
    );
  }
  if (!Number.isInteger(zone.severity) || zone.severity < 1 || zone.severity > 5) {
    throw new OhsValidationError(
      'OHS_INVALID_RISK_ZONE',
      'severity must be an integer between 1 and 5.',
    );
  }
}

export function buildOhsRiskMapSummary(
  zones: readonly OhsRiskZone3DInput[],
): OhsRiskMapSummary {
  const countsByGroup: Record<OhsRiskGroup, number> = {
    physical: 0,
    chemical: 0,
    biological: 0,
    ergonomic: 0,
    accident: 0,
  };

  const countsByRiskLevel: Record<OhsRiskLevel, number> = {
    low: 0,
    moderate: 0,
    high: 0,
    critical: 0,
  };

  const hierarchyDistribution: Record<
    OhsControlHierarchyTier,
    { total: number; implemented: number }
  > = {
    elimination: { total: 0, implemented: 0 },
    substitution: { total: 0, implemented: 0 },
    engineering_epc: { total: 0, implemented: 0 },
    administrative: { total: 0, implemented: 0 },
    ppe_epi: { total: 0, implemented: 0 },
  };

  const summaries: OhsRiskZone3DSummary[] = [];
  const actionQueue: OhsPrioritizedControlAction[] = [];
  const criticalZoneIds: string[] = [];
  const epiOnlyDependencyZoneIds: string[] = [];

  let totalExposedWorkers = 0;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  for (const zone of zones) {
    validateRiskZone(zone);
    const groupMeta = OHS_RISK_GROUP_METADATA[zone.riskGroup];
    const inherentRiskScore = zone.probability * zone.severity;
    const riskLevel = classifyRiskLevel(inherentRiskScore);
    const radiusMeters = zone.radiusMeters ?? defaultRadiusForRiskLevel(riskLevel);
    const prioritizedControls = prioritizeControlsIso45001(zone.controls);

    let highestImplementedTier: OhsControlHierarchyTier | null = null;
    let recommendedNextTier: OhsControlHierarchyTier | null = null;
    let hasImplementedNonEpi = false;
    let hasImplementedEpi = false;

    for (const ctrl of prioritizedControls) {
      const dist = hierarchyDistribution[ctrl.tier];
      dist.total += 1;
      if (ctrl.implemented) {
        dist.implemented += 1;
        if (highestImplementedTier === null) {
          highestImplementedTier = ctrl.tier;
        }
        if (ctrl.tier === 'ppe_epi') {
          hasImplementedEpi = true;
        } else {
          hasImplementedNonEpi = true;
        }
      } else {
        if (recommendedNextTier === null) {
          recommendedNextTier = ctrl.tier;
        }
        actionQueue.push({
          zoneId: zone.zoneId,
          zoneLabel: zone.label,
          riskGroup: zone.riskGroup,
          inherentRiskScore,
          controlId: ctrl.controlId,
          tier: ctrl.tier,
          priorityRank: ctrl.priorityRank,
          tierLabelPt: ctrl.tierLabelPt,
          description: ctrl.description,
        });
      }
    }

    if (recommendedNextTier === null && prioritizedControls.length === 0 && riskLevel !== 'low') {
      recommendedNextTier = 'elimination';
    }

    const epiOnlyDependencyWarning =
      inherentRiskScore >= 10 && hasImplementedEpi && !hasImplementedNonEpi;
    const residualRiskScore = computeResidualRiskScore(
      inherentRiskScore,
      prioritizedControls,
    );
    const residualRiskLevel = classifyRiskLevel(Math.ceil(residualRiskScore));

    countsByGroup[zone.riskGroup] += 1;
    countsByRiskLevel[riskLevel] += 1;
    totalExposedWorkers += zone.exposedWorkersCount;

    if (riskLevel === 'critical') {
      criticalZoneIds.push(zone.zoneId);
    }
    if (epiOnlyDependencyWarning) {
      epiOnlyDependencyZoneIds.push(zone.zoneId);
    }

    minX = Math.min(minX, zone.position.x - radiusMeters);
    minY = Math.min(minY, zone.position.y - radiusMeters);
    minZ = Math.min(minZ, zone.position.z - radiusMeters);
    maxX = Math.max(maxX, zone.position.x + radiusMeters);
    maxY = Math.max(maxY, zone.position.y + radiusMeters);
    maxZ = Math.max(maxZ, zone.position.z + radiusMeters);

    summaries.push({
      zoneId: zone.zoneId,
      label: zone.label,
      position: zone.position,
      radiusMeters: roundTo(radiusMeters, 2),
      riskGroup: zone.riskGroup,
      nr05GroupNumber: groupMeta.nr05GroupNumber,
      groupLabelPt: groupMeta.groupLabelPt,
      colorName: groupMeta.colorName,
      colorHex: groupMeta.colorHex,
      agentDescription: zone.agentDescription,
      exposedWorkersCount: zone.exposedWorkersCount,
      inherentRiskScore,
      riskLevel,
      circleIntensity: circleIntensityForRiskLevel(riskLevel),
      residualRiskScore,
      residualRiskLevel,
      prioritizedControls,
      highestImplementedTier,
      recommendedNextTier,
      epiOnlyDependencyWarning,
    });
  }

  summaries.sort((a, b) => {
    if (b.inherentRiskScore !== a.inherentRiskScore) {
      return b.inherentRiskScore - a.inherentRiskScore;
    }
    return a.zoneId.localeCompare(b.zoneId);
  });

  actionQueue.sort((a, b) => {
    if (a.priorityRank !== b.priorityRank) {
      return a.priorityRank - b.priorityRank;
    }
    if (b.inherentRiskScore !== a.inherentRiskScore) {
      return b.inherentRiskScore - a.inherentRiskScore;
    }
    const zoneCmp = a.zoneId.localeCompare(b.zoneId);
    if (zoneCmp !== 0) {
      return zoneCmp;
    }
    return a.controlId.localeCompare(b.controlId);
  });

  criticalZoneIds.sort((a, b) => a.localeCompare(b));
  epiOnlyDependencyZoneIds.sort((a, b) => a.localeCompare(b));

  const boundingBox3D: OhsRiskMapBoundingBox3D | null =
    summaries.length > 0
      ? {
          min: { x: roundTo(minX, 2), y: roundTo(minY, 2), z: roundTo(minZ, 2) },
          max: { x: roundTo(maxX, 2), y: roundTo(maxY, 2), z: roundTo(maxZ, 2) },
        }
      : null;

  return {
    normativeReference: 'NR-01 (GRO/PGR) / NR-05 (Mapa de Riscos) / ISO 45001:2018 (8.1.2)',
    totalZones: summaries.length,
    totalExposedWorkers,
    zones: summaries,
    countsByGroup,
    countsByRiskLevel,
    hierarchyDistribution,
    criticalZoneIds,
    epiOnlyDependencyZoneIds,
    prioritizedActionQueue: actionQueue,
    boundingBox3D,
  };
}
