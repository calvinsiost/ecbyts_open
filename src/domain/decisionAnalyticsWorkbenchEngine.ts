// AGPL-3.0-only - Clean-room Decision Analytics Workbench Engine: Linked Metrics Calculator, Full MAC Curve, Seeded LHS Monte Carlo (Fan + Tornado + Q2Q + ECBT Coupling), Conservation Sankey, and Background vs Site Hypothesis Testing.

import type {
  AnalyticalObservation,
  RegulatoryMatrix,
  TwinProjectSnapshot,
} from '../contracts/types.ts';
import {
  computeKaplanMeierCensoredStats,
  type CensoredDatum,
} from './censoredStatistics.ts';

export const DECISION_WORKBENCH_SCHEMA_VERSION = 'ecbt.decision.workbench/1.0.0' as const;

// ---------------------------------------------------------------------------
// Error Contract
// ---------------------------------------------------------------------------

export type DecisionAnalyticsErrorCode =
  | 'INVALID_REQUIRED_STRING'
  | 'NON_FINITE_NUMBER'
  | 'INVALID_ABATEMENT'
  | 'INVALID_HORIZON_YEARS'
  | 'INVALID_DISCOUNT_RATE'
  | 'INVALID_BUDGET_CAP'
  | 'INVALID_ITERATIONS'
  | 'EMPTY_VARIABLES'
  | 'DUPLICATE_VARIABLE_ID'
  | 'INVALID_DISTRIBUTION_PARAMS'
  | 'EMPTY_SANKEY_GRAPH'
  | 'UNKNOWN_SANKEY_NODE'
  | 'NEGATIVE_SANKEY_FLOW'
  | 'INSUFFICIENT_SAMPLE_SIZE'
  | 'INVALID_ALPHA_LEVEL'
  | 'PROHIBITED_ZERO_CENSORED_LIMIT';

export class DecisionAnalyticsError extends Error {
  readonly code: DecisionAnalyticsErrorCode;
  readonly field: string;

  constructor(code: DecisionAnalyticsErrorCode, field: string, message: string) {
    super(`[${code}] (${field}): ${message}`);
    this.name = 'DecisionAnalyticsError';
    this.code = code;
    this.field = field;
  }
}

// ---------------------------------------------------------------------------
// Pure Numerical & Statistical Helpers
// ---------------------------------------------------------------------------

function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON * Math.sign(value)) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function assertNonEmptyString(value: string, field: string): void {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new DecisionAnalyticsError(
      'INVALID_REQUIRED_STRING',
      field,
      `Field "${field}" must be a non-empty string.`,
    );
  }
}

function assertFiniteNumber(value: number, field: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new DecisionAnalyticsError(
      'NON_FINITE_NUMBER',
      field,
      `Field "${field}" must be a finite number (received ${String(value)}).`,
    );
  }
}

function sortAscending(values: readonly number[]): number[] {
  return [...values].sort((a, b) => a - b);
}

/**
 * Hyndman-Fan Type 7 linear interpolation quantile for an ascending numeric array.
 */
function quantileSorted(sorted: readonly number[], p: number): number {
  const n = sorted.length;
  const first = sorted[0];
  const last = sorted[n - 1];
  if (first === undefined || last === undefined) {
    return 0;
  }
  if (n === 1 || p <= 0) {
    return first;
  }
  if (p >= 1) {
    return last;
  }
  const pos = p * (n - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const vLo = sorted[lo] ?? first;
  const vHi = sorted[hi] ?? last;
  const frac = pos - lo;
  return vLo + frac * (vHi - vLo);
}

/**
 * Deterministic 32-bit PRNG (mulberry32) yielding uniform numbers in [0, 1).
 */
export function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

// Acklam rational minimax approximation for standard normal quantile Phi^{-1}(p)
const ACKLAM_LOW = 0.02425;
const ACKLAM_HIGH = 1 - ACKLAM_LOW;
const ACK_A = [
  -3.969683028665376e1,
  2.209460984245205e2,
  -2.759285104469687e2,
  1.38357751867269e2,
  -3.066479806614716e1,
  2.506628277459239,
] as const;
const ACK_B = [
  -5.447609879822406e1,
  1.615858368580409e2,
  -1.556989798598866e2,
  6.680131188771972e1,
  -1.328068155288572e1,
] as const;
const ACK_C = [
  -7.784894002430293e-3,
  -3.223964580411365e-1,
  -2.400758277161838,
  -2.549732539343734,
  4.374664141464968,
  2.938163982698783,
] as const;
const ACK_D = [
  7.784695709041462e-3,
  3.224671290700398e-1,
  2.445134137142996,
  3.754408661907416,
] as const;

function inverseStandardNormalCdf(rawP: number): number {
  const p = clamp(rawP, 1e-12, 1 - 1e-12);
  if (p < ACKLAM_LOW) {
    const q = Math.sqrt(-2 * Math.log(p));
    const num =
      ((((ACK_C[0] * q + ACK_C[1]) * q + ACK_C[2]) * q + ACK_C[3]) * q + ACK_C[4]) * q +
      ACK_C[5];
    const den = (((ACK_D[0] * q + ACK_D[1]) * q + ACK_D[2]) * q + ACK_D[3]) * q + 1;
    return num / den;
  }
  if (p <= ACKLAM_HIGH) {
    const q = p - 0.5;
    const r = q * q;
    const num =
      (((((ACK_A[0] * r + ACK_A[1]) * r + ACK_A[2]) * r + ACK_A[3]) * r + ACK_A[4]) * r +
        ACK_A[5]) *
      q;
    const den =
      ((((ACK_B[0] * r + ACK_B[1]) * r + ACK_B[2]) * r + ACK_B[3]) * r + ACK_B[4]) * r + 1;
    return num / den;
  }
  const q = Math.sqrt(-2 * Math.log(1 - p));
  const num =
    ((((ACK_C[0] * q + ACK_C[1]) * q + ACK_C[2]) * q + ACK_C[3]) * q + ACK_C[4]) * q +
    ACK_C[5];
  const den = (((ACK_D[0] * q + ACK_D[1]) * q + ACK_D[2]) * q + ACK_D[3]) * q + 1;
  return -num / den;
}

function complementaryErf(x: number): number {
  const absX = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * absX);
  const poly =
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
    t;
  const val = poly * Math.exp(-absX * absX);
  return x >= 0 ? val : 2 - val;
}

function standardNormalCdf(z: number): number {
  if (z >= 0) {
    return 1 - 0.5 * complementaryErf(z / Math.SQRT2);
  }
  return 0.5 * complementaryErf(-z / Math.SQRT2);
}

// Lanczos g = 7 log-gamma for exact Incomplete Beta p-values in Welch t & One-Way ANOVA
const LANCZOS_COEFFS = [
  0.99999999999980993,
  676.5203681218851,
  -1259.1392167224028,
  771.32342877765313,
  -176.61502916214059,
  12.507343278686905,
  -0.13857109526572012,
  9.9843695780195716e-6,
  1.5056327351493116e-7,
] as const;

function lnGamma(z: number): number {
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - lnGamma(1 - z);
  }
  const shifted = z - 1;
  let sum = LANCZOS_COEFFS[0];
  for (let i = 1; i < LANCZOS_COEFFS.length; i += 1) {
    const c = LANCZOS_COEFFS[i];
    if (c !== undefined) {
      sum += c / (shifted + i);
    }
  }
  const t = shifted + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (shifted + 0.5) * Math.log(t) - t + Math.log(sum);
}

function incompleteBetaContinuedFraction(a: number, b: number, x: number): number {
  const maxIter = 200;
  const eps = 3e-14;
  const fpMin = 1e-30;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;

  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < fpMin) d = fpMin;
  d = 1 / d;
  let h = d;

  for (let m = 1; m <= maxIter; m += 1) {
    const m2 = 2 * m;
    const evenNum = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + evenNum * d;
    if (Math.abs(d) < fpMin) d = fpMin;
    c = 1 + evenNum / c;
    if (Math.abs(c) < fpMin) c = fpMin;
    d = 1 / d;
    h *= d * c;

    const oddNum = -((a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + oddNum * d;
    if (Math.abs(d) < fpMin) d = fpMin;
    c = 1 + oddNum / c;
    if (Math.abs(c) < fpMin) c = fpMin;
    d = 1 / d;
    const delta = d * c;
    h *= delta;

    if (Math.abs(delta - 1) < eps) {
      break;
    }
  }
  return h;
}

/**
 * Regularized Incomplete Beta function I_x(a, b) in [0, 1].
 */
function regularizedIncompleteBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const lnBeta = lnGamma(a) + lnGamma(b) - lnGamma(a + b);
  const bt = Math.exp(a * Math.log(x) + b * Math.log(1 - x) - lnBeta);
  if (x < (a + 1) / (a + b + 2)) {
    return clamp((bt * incompleteBetaContinuedFraction(a, b, x)) / a, 0, 1);
  }
  return clamp(1 - (bt * incompleteBetaContinuedFraction(b, a, 1 - x)) / b, 0, 1);
}

function studentTTwoSidedPValue(absT: number, df: number): number {
  if (!Number.isFinite(absT) || absT < 0 || !Number.isFinite(df) || df <= 0) {
    return 1;
  }
  if (absT === 0) return 1;
  const x = df / (df + absT * absT);
  return regularizedIncompleteBeta(x, 0.5 * df, 0.5);
}

function fisherFUpperTailPValue(fStat: number, dfBetween: number, dfWithin: number): number {
  if (!Number.isFinite(fStat) || fStat <= 0 || dfBetween <= 0 || dfWithin <= 0) {
    return 1;
  }
  const x = dfWithin / (dfWithin + dfBetween * fStat);
  return regularizedIncompleteBeta(x, 0.5 * dfWithin, 0.5 * dfBetween);
}

// ===========================================================================
// 1. CALCULADORA DE METRICAS VINCULAVEIS (evaluateLinkedMetrics)
// ===========================================================================

export type CensoringHandlingRule =
  | 'exact_uncensored'
  | 'kaplan_meier_no_zero'
  | 'all_censored_upper_bound_only'
  | 'no_matching_observations';

export interface LinkedMetricSpec {
  readonly metricId: string;
  readonly label: string;
  readonly matrix?: RegulatoryMatrix | 'all';
  readonly substanceKey?: string | 'all';
  readonly campaignCode?: string | 'all';
  readonly elementIds?: readonly string[];
  readonly exposureVolumeOrFlow?: number;
  readonly loadScaleFactor?: number;
  readonly loadUnit?: string;
  readonly abatementEfficiencyPct?: number;
  readonly macMeasureCostBrl?: number;
  readonly macCapexBrl?: number;
  readonly macAnnualOpexBrl?: number;
  readonly macAnnualSavingsBrl?: number;
  readonly macHorizonYears?: number;
  readonly macDiscountRate?: number;
}

export interface LinkedMetricEvaluatedRow {
  readonly metricId: string;
  readonly label: string;
  readonly matrixFilter: string;
  readonly substanceFilter: string;
  readonly campaignFilter: string;
  readonly concentrationUnit: string;
  readonly loadUnit: string;
  readonly nTotal: number;
  readonly nDetected: number;
  readonly nCensored: number;
  readonly censoredPct: number;
  readonly censoringRule: CensoringHandlingRule;
  readonly zeroSubstitutionProhibited: true;
  readonly mean: number | null;
  readonly median: number | null;
  readonly p95: number | null;
  readonly maxDetected: number | null;
  readonly maxReportingLimit: number | null;
  readonly exposureVolumeOrFlow: number;
  readonly appliedLoadScaleFactor: number;
  readonly estimatedLoadMean: number | null;
  readonly estimatedLoadP95: number | null;
  readonly estimatedLoadMax: number | null;
  readonly warnings: readonly string[];
  readonly macCandidate: MacMeasureInput | null;
}

export interface LinkedMetricsEvaluationInput {
  readonly snapshot: TwinProjectSnapshot;
  readonly specs?: readonly LinkedMetricSpec[];
}

export interface LinkedMetricsEvaluationReport {
  readonly projectId: string;
  readonly totalSnapshotObservations: number;
  readonly rows: readonly LinkedMetricEvaluatedRow[];
  readonly macCandidates: readonly MacMeasureInput[];
}

function inferDefaultLoadScale(unit: string, matrix: string): {
  readonly factor: number;
  readonly loadUnit: string;
} {
  const norm = unit.trim().toLowerCase().replace(/[µμ]/g, 'u');
  if (norm === 'ug/l' || norm === 'ppb') {
    // ug/L * m3 = mg; * 1e-6 = kg
    return { factor: 1e-6, loadUnit: 'kg' };
  }
  if (norm === 'mg/l' || norm === 'ppm') {
    // mg/L * m3 = g; * 1e-3 = kg
    return { factor: 1e-3, loadUnit: 'kg' };
  }
  if (norm === 'mg/kg') {
    // mg/kg * m3 * 1700 kg/m3 * 1e-6 kg/mg = 1.7e-3 kg per m3 of bulk soil
    const bulkFactor = matrix.startsWith('soil') ? 1.7e-3 : 1e-3;
    return { factor: bulkFactor, loadUnit: 'kg' };
  }
  if (norm === 'ug/m3') {
    return { factor: 1e-9, loadUnit: 'kg' };
  }
  return { factor: 1e-3, loadUnit: 'kg' };
}

function deriveExposureVolumeFromElements(
  snapshot: TwinProjectSnapshot,
  obs: readonly AnalyticalObservation[],
): number {
  const matchedIds = new Set(obs.map((o) => o.elementId));
  let totalVolumeM3 = 0;
  for (const el of snapshot.elements) {
    if (matchedIds.has(el.id)) {
      const vol = Math.max(0, el.dimensions.width * el.dimensions.depth * el.dimensions.height);
      totalVolumeM3 += vol;
    }
  }
  return totalVolumeM3 > 0 ? roundTo(totalVolumeM3, 3) : 1_000;
}

function buildAutoSpecsFromSnapshot(snapshot: TwinProjectSnapshot): LinkedMetricSpec[] {
  const seen = new Map<string, { matrix: RegulatoryMatrix; substanceKey: string }>();
  for (const obs of snapshot.observations) {
    const key = `${obs.matrix}::${obs.substanceKey}`;
    if (!seen.has(key)) {
      seen.set(key, { matrix: obs.matrix, substanceKey: obs.substanceKey });
    }
  }
  const autoSpecs: LinkedMetricSpec[] = [];
  let idx = 1;
  for (const pair of seen.values()) {
    autoSpecs.push({
      metricId: `metric-${idx}-${pair.substanceKey}-${pair.matrix}`,
      label: `${pair.substanceKey} (${pair.matrix})`,
      matrix: pair.matrix,
      substanceKey: pair.substanceKey,
      campaignCode: 'all',
      abatementEfficiencyPct: 80,
    });
    idx += 1;
  }
  return autoSpecs;
}

export function buildMacMeasureFromLinkedMetric(
  row: LinkedMetricEvaluatedRow,
  options?: {
    readonly measureId?: string;
    readonly name?: string;
    readonly abatementBasis?: 'mean' | 'p95' | 'max';
    readonly abatementEfficiencyPct?: number;
    readonly cost?: number;
    readonly capex?: number;
    readonly annualOpex?: number;
    readonly annualSavings?: number;
    readonly horizonYears?: number;
    readonly discountRate?: number;
    readonly criteriaScores?: Partial<Record<MacCriterionAxis, number>>;
  },
): MacMeasureInput | null {
  const basis = options?.abatementBasis ?? 'mean';
  const baseLoad =
    basis === 'p95'
      ? row.estimatedLoadP95
      : basis === 'max'
        ? row.estimatedLoadMax
        : row.estimatedLoadMean;
  if (baseLoad === null || !Number.isFinite(baseLoad) || baseLoad <= 0) {
    return null;
  }
  const efficiency = clamp(options?.abatementEfficiencyPct ?? 80, 1, 100) / 100;
  const abatement = roundTo(baseLoad * efficiency, 6);
  if (abatement <= 0) {
    return null;
  }

  const id = options?.measureId ?? `mac-from-${row.metricId}`;
  const name = options?.name ?? `Mitigação vinculada: ${row.label}`;

  if (options?.capex !== undefined) {
    return {
      id,
      name,
      mode: 'cashflow',
      abatement,
      abatementUnit: row.loadUnit,
      capex: options.capex,
      annualOpex: options.annualOpex ?? 0,
      annualSavings: options.annualSavings ?? 0,
      horizonYears: options.horizonYears ?? 10,
      discountRate: options.discountRate ?? 0.08,
      linkedMetricId: row.metricId,
      ...(options.criteriaScores !== undefined ? { criteriaScores: options.criteriaScores } : {}),
    };
  }

  return {
    id,
    name,
    mode: 'direct',
    abatement,
    abatementUnit: row.loadUnit,
    cost: options?.cost ?? Math.max(25_000, roundTo(abatement * 420, 2)),
    linkedMetricId: row.metricId,
    ...(options?.criteriaScores !== undefined ? { criteriaScores: options.criteriaScores } : {}),
  };
}

export function evaluateLinkedMetrics(
  snapshotOrInput: TwinProjectSnapshot | LinkedMetricsEvaluationInput,
  explicitSpecs?: readonly LinkedMetricSpec[],
): LinkedMetricsEvaluationReport {
  const snapshot: TwinProjectSnapshot =
    'observations' in snapshotOrInput ? snapshotOrInput : snapshotOrInput.snapshot;
  const rawSpecs =
    'observations' in snapshotOrInput ? explicitSpecs : snapshotOrInput.specs;

  const specs =
    rawSpecs !== undefined && rawSpecs.length > 0
      ? rawSpecs
      : buildAutoSpecsFromSnapshot(snapshot);

  const rows: LinkedMetricEvaluatedRow[] = [];
  const macCandidates: MacMeasureInput[] = [];

  for (let sIdx = 0; sIdx < specs.length; sIdx += 1) {
    const spec = specs[sIdx];
    if (spec === undefined) continue;
    assertNonEmptyString(spec.metricId, `specs[${sIdx}].metricId`);
    assertNonEmptyString(spec.label, `specs[${sIdx}].label`);

    const matrixFilter = spec.matrix ?? 'all';
    const substanceFilter = spec.substanceKey ?? 'all';
    const campaignFilter = spec.campaignCode ?? 'all';
    const elementSet =
      spec.elementIds !== undefined && spec.elementIds.length > 0
        ? new Set(spec.elementIds)
        : null;

    const matched = snapshot.observations.filter((obs) => {
      if (matrixFilter !== 'all' && obs.matrix !== matrixFilter) return false;
      if (
        substanceFilter !== 'all' &&
        obs.substanceKey.toLowerCase() !== substanceFilter.toLowerCase()
      ) {
        return false;
      }
      if (campaignFilter !== 'all' && obs.campaignCode !== campaignFilter) return false;
      if (elementSet !== null && !elementSet.has(obs.elementId)) return false;
      return true;
    });

    const firstObs = matched[0];
    const concentrationUnit = firstObs?.unit ?? 'ug/L';
    const inferredScale = inferDefaultLoadScale(
      concentrationUnit,
      matrixFilter === 'all' ? (firstObs?.matrix ?? 'groundwater') : matrixFilter,
    );
    const appliedLoadScaleFactor = spec.loadScaleFactor ?? inferredScale.factor;
    const loadUnit = spec.loadUnit ?? inferredScale.loadUnit;
    const exposureVolumeOrFlow =
      spec.exposureVolumeOrFlow ?? deriveExposureVolumeFromElements(snapshot, matched);

    assertFiniteNumber(exposureVolumeOrFlow, `specs[${sIdx}].exposureVolumeOrFlow`);
    assertFiniteNumber(appliedLoadScaleFactor, `specs[${sIdx}].loadScaleFactor`);

    if (matched.length === 0) {
      rows.push({
        metricId: spec.metricId,
        label: spec.label,
        matrixFilter,
        substanceFilter,
        campaignFilter,
        concentrationUnit,
        loadUnit,
        nTotal: 0,
        nDetected: 0,
        nCensored: 0,
        censoredPct: 0,
        censoringRule: 'no_matching_observations',
        zeroSubstitutionProhibited: true,
        mean: null,
        median: null,
        p95: null,
        maxDetected: null,
        maxReportingLimit: null,
        exposureVolumeOrFlow,
        appliedLoadScaleFactor,
        estimatedLoadMean: null,
        estimatedLoadP95: null,
        estimatedLoadMax: null,
        warnings: ['NO_MATCHING_OBSERVATIONS: Nenhuma observação encontrada para o filtro selecionado.'],
        macCandidate: null,
      });
      continue;
    }

    const censoredData: CensoredDatum[] = [];
    const detectedValues: number[] = [];
    const reportingLimits: number[] = [];

    for (let i = 0; i < matched.length; i += 1) {
      const obs = matched[i];
      if (obs === undefined) continue;
      const isCensored = obs.belowDetectionLimit === true;
      if (isCensored) {
        const limit = obs.loq ?? obs.lod ?? obs.concentration;
        if (!Number.isFinite(limit) || limit <= 0) {
          throw new DecisionAnalyticsError(
            'PROHIBITED_ZERO_CENSORED_LIMIT',
            `observations[${obs.id}]`,
            `Observação <LQ exige limite de quantificação estritamente positivo (> 0); substituição por zero é proibida.`,
          );
        }
        reportingLimits.push(limit);
        censoredData.push({ value: limit, censored: true, detectionLimit: limit });
      } else {
        assertFiniteNumber(obs.concentration, `observations[${obs.id}].concentration`);
        detectedValues.push(obs.concentration);
        if (obs.loq !== undefined && Number.isFinite(obs.loq) && obs.loq > 0) {
          reportingLimits.push(obs.loq);
        }
        censoredData.push({ value: obs.concentration, censored: false });
      }
    }

    const nTotal = censoredData.length;
    const nDetected = detectedValues.length;
    const nCensored = nTotal - nDetected;
    const censoredPct = roundTo((nCensored / nTotal) * 100, 2);
    const sortedDetected = sortAscending(detectedValues);
    const sortedLimits = sortAscending(reportingLimits);
    const maxDetected =
      sortedDetected.length > 0 ? (sortedDetected[sortedDetected.length - 1] ?? null) : null;
    const maxReportingLimit =
      sortedLimits.length > 0 ? (sortedLimits[sortedLimits.length - 1] ?? null) : null;

    let mean: number | null = null;
    let median: number | null = null;
    let p95: number | null = null;
    let censoringRule: CensoringHandlingRule = 'exact_uncensored';
    const warnings: string[] = [];

    if (nDetected === 0) {
      censoringRule = 'all_censored_upper_bound_only';
      warnings.push(
        `ALL_BELOW_LOQ: 100% das observações estão abaixo do LQ (teto < ${String(maxReportingLimit)} ${concentrationUnit}); média, mediana e P95 mantidos nulos sem fabricar zeros.`,
      );
    } else if (nCensored === 0) {
      censoringRule = 'exact_uncensored';
      let sum = 0;
      for (const v of sortedDetected) sum += v;
      mean = roundTo(sum / nDetected, 6);
      median = roundTo(quantileSorted(sortedDetected, 0.5), 6);
      p95 = roundTo(quantileSorted(sortedDetected, 0.95), 6);
    } else {
      censoringRule = 'kaplan_meier_no_zero';
      const km = computeKaplanMeierCensoredStats(censoredData);
      mean = km.mean !== null ? roundTo(km.mean, 6) : null;
      median = km.median !== null ? roundTo(km.median, 6) : null;
      p95 = km.p95 !== null ? roundTo(km.p95, 6) : null;
      warnings.push(...km.warnings);
    }

    const loadFactor = exposureVolumeOrFlow * appliedLoadScaleFactor;
    const estimatedLoadMean = mean !== null ? roundTo(mean * loadFactor, 6) : null;
    const estimatedLoadP95 = p95 !== null ? roundTo(p95 * loadFactor, 6) : null;
    const estimatedLoadMax = maxDetected !== null ? roundTo(maxDetected * loadFactor, 6) : null;

    const baseRow: LinkedMetricEvaluatedRow = {
      metricId: spec.metricId,
      label: spec.label,
      matrixFilter,
      substanceFilter,
      campaignFilter,
      concentrationUnit,
      loadUnit,
      nTotal,
      nDetected,
      nCensored,
      censoredPct,
      censoringRule,
      zeroSubstitutionProhibited: true,
      mean,
      median,
      p95,
      maxDetected,
      maxReportingLimit,
      exposureVolumeOrFlow,
      appliedLoadScaleFactor,
      estimatedLoadMean,
      estimatedLoadP95,
      estimatedLoadMax,
      warnings,
      macCandidate: null,
    };

    const candidate = buildMacMeasureFromLinkedMetric(baseRow, {
      ...(spec.abatementEfficiencyPct !== undefined
        ? { abatementEfficiencyPct: spec.abatementEfficiencyPct }
        : {}),
      ...(spec.macMeasureCostBrl !== undefined ? { cost: spec.macMeasureCostBrl } : {}),
      ...(spec.macCapexBrl !== undefined ? { capex: spec.macCapexBrl } : {}),
      ...(spec.macAnnualOpexBrl !== undefined ? { annualOpex: spec.macAnnualOpexBrl } : {}),
      ...(spec.macAnnualSavingsBrl !== undefined
        ? { annualSavings: spec.macAnnualSavingsBrl }
        : {}),
      ...(spec.macHorizonYears !== undefined ? { horizonYears: spec.macHorizonYears } : {}),
      ...(spec.macDiscountRate !== undefined ? { discountRate: spec.macDiscountRate } : {}),
    });

    const finalRow: LinkedMetricEvaluatedRow = {
      ...baseRow,
      macCandidate: candidate,
    };
    rows.push(finalRow);
    if (candidate !== null) {
      macCandidates.push(candidate);
    }
  }

  return {
    projectId: snapshot.projectId,
    totalSnapshotObservations: snapshot.observations.length,
    rows,
    macCandidates,
  };
}

// ===========================================================================
// 2. CURVA MAC COMPLETA (computeFullMacCurve)
// ===========================================================================

export const MAC_CRITERION_AXES = [
  'abatement',
  'ghgReduction',
  'netEnergy',
  'coproductValue',
  'ohsRiskReduction',
  'sdgImpact',
] as const;

export type MacCriterionAxis = (typeof MAC_CRITERION_AXES)[number];

export interface MacMeasureDirectInput {
  readonly id: string;
  readonly name: string;
  readonly mode?: 'direct';
  readonly cost: number;
  readonly budgetOutlay?: number;
  readonly abatement: number;
  readonly abatementUnit?: string;
  readonly category?: string;
  readonly implementationYear?: number;
  readonly rampUpYears?: number;
  readonly linkedMetricId?: string;
  readonly criteriaScores?: Readonly<Partial<Record<MacCriterionAxis, number>>>;
}

export interface MacMeasureCashflowInput {
  readonly id: string;
  readonly name: string;
  readonly mode?: 'cashflow';
  readonly capex: number;
  readonly annualOpex?: number;
  readonly annualSavings?: number;
  readonly horizonYears: number;
  readonly discountRate: number;
  readonly budgetOutlay?: number;
  readonly abatement: number;
  readonly abatementUnit?: string;
  readonly category?: string;
  readonly implementationYear?: number;
  readonly rampUpYears?: number;
  readonly linkedMetricId?: string;
  readonly criteriaScores?: Readonly<Partial<Record<MacCriterionAxis, number>>>;
}

export type MacMeasureInput = MacMeasureDirectInput | MacMeasureCashflowInput;

export interface FullMacCurveOptions {
  readonly budgetCap?: number;
  readonly baselineAnnualLevel?: number;
  readonly targetReductionPct?: number;
  readonly targetAbsoluteLevel?: number;
  readonly startYear?: number;
  readonly targetYear?: number;
  readonly criteriaWeights?: Readonly<Partial<Record<MacCriterionAxis, number>>>;
  readonly currencyCode?: string;
  readonly abatementUnit?: string;
}

export interface FullMacCurveInput {
  readonly measures: readonly MacMeasureInput[];
  readonly options?: FullMacCurveOptions;
}

export interface MacCurveBar {
  readonly orderIndex: number;
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly evaluationMode: 'direct' | 'cashflow';
  readonly abatement: number;
  readonly abatementUnit: string;
  readonly netPresentCost: number;
  readonly npvFinancialGain: number;
  readonly capitalOutlayRequired: number;
  readonly annuityFactor: number;
  readonly marginalCost: number;
  readonly lowHangingFruit: boolean;
  readonly selectedInPortfolio: boolean;
  readonly xStart: number;
  readonly xEnd: number;
  readonly width: number;
  readonly height: number;
  readonly cumulativeAbatement: number;
  readonly cumulativeNetPresentCost: number;
  readonly implementationYear: number;
  readonly rampUpYears: number;
  readonly linkedMetricId?: string;
}

export interface MacPortfolioSummary {
  readonly budgetConstrained: boolean;
  readonly budgetCap: number | null;
  readonly budgetUsed: number;
  readonly budgetRemaining: number | null;
  readonly selectedMeasureIds: readonly string[];
  readonly selectedCount: number;
  readonly portfolioAbatement: number;
  readonly portfolioNetPresentCost: number;
  readonly portfolioNpvFinancialGain: number;
  readonly lowHangingFruitCount: number;
  readonly lowHangingFruitAbatement: number;
  readonly lowHangingFruitNetSavings: number;
}

export interface MacTrajectoryYearPoint {
  readonly year: number;
  readonly baselineLevel: number;
  readonly targetPathLevel: number;
  readonly portfolioAbatement: number;
  readonly portfolioResidualLevel: number;
  readonly unconstrainedAbatement: number;
  readonly unconstrainedResidualLevel: number;
  readonly gapToTarget: number;
  readonly onTrack: boolean;
}

export interface MacMulticriteriaRankedItem {
  readonly rank: number;
  readonly measureId: string;
  readonly name: string;
  readonly marginalCost: number;
  readonly lowHangingFruit: boolean;
  readonly selectedInPortfolio: boolean;
  readonly rawAxes: Readonly<Record<MacCriterionAxis, number>>;
  readonly normalizedAxes: Readonly<Record<MacCriterionAxis, number>>;
  readonly weightedScore: number;
}

export interface FullMacCurveResult {
  readonly currencyCode: string;
  readonly abatementUnit: string;
  readonly totalCandidateAbatement: number;
  readonly totalCandidateNetPresentCost: number;
  readonly bars: readonly MacCurveBar[];
  readonly lowHangingFruitIds: readonly string[];
  readonly portfolio: MacPortfolioSummary;
  readonly trajectory: readonly MacTrajectoryYearPoint[];
  readonly targetMetInTargetYear: boolean;
  readonly finalYearGapToTarget: number;
  readonly normalizedWeights: Readonly<Record<MacCriterionAxis, number>>;
  readonly multicriteriaRanking: readonly MacMulticriteriaRankedItem[];
}

const DEFAULT_MAC_WEIGHTS: Readonly<Record<MacCriterionAxis, number>> = Object.freeze({
  abatement: 0.25,
  ghgReduction: 0.2,
  netEnergy: 0.15,
  coproductValue: 0.1,
  ohsRiskReduction: 0.15,
  sdgImpact: 0.15,
});

function isCashflowMeasure(m: MacMeasureInput): m is MacMeasureCashflowInput {
  return m.mode === 'cashflow' || 'capex' in m;
}

function computePresentValueAnnuityFactor(discountRate: number, horizonYears: number): number {
  if (Math.abs(discountRate) < 1e-12) {
    return horizonYears;
  }
  return (1 - (1 + discountRate) ** -horizonYears) / discountRate;
}

interface EvaluatedMeasureCandidate {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly mode: 'direct' | 'cashflow';
  readonly abatement: number;
  readonly abatementUnit: string;
  readonly netPresentCost: number;
  readonly npvFinancialGain: number;
  readonly outlay: number;
  readonly annuityFactor: number;
  readonly marginalCost: number;
  readonly lowHangingFruit: boolean;
  readonly implementationYear?: number;
  readonly rampUpYears: number;
  readonly linkedMetricId?: string;
  readonly rawAxes: Readonly<Record<MacCriterionAxis, number>>;
}

/**
 * Exact Branch-and-Bound 0-1 Portfolio Optimizer maximizing total abatement
 * subject to sum(outlay) <= budgetCap, tie-breaking by lowest netPresentCost.
 */
function selectOptimalBudgetPortfolio(
  candidates: readonly EvaluatedMeasureCandidate[],
  budgetCap: number,
): ReadonlySet<string> {
  const autoIncluded = new Set<string>();
  const decisionItems: EvaluatedMeasureCandidate[] = [];

  for (const item of candidates) {
    if (item.outlay <= 0) {
      autoIncluded.add(item.id);
    } else if (item.outlay <= budgetCap + 1e-9) {
      decisionItems.push(item);
    }
  }

  if (decisionItems.length === 0) {
    return autoIncluded;
  }

  // Sort by abatement-per-outlay density descending for tight fractional upper bound pruning
  const ordered = [...decisionItems].sort((a, b) => {
    const densityDiff = b.abatement / b.outlay - a.abatement / a.outlay;
    if (Math.abs(densityDiff) > 1e-12) return densityDiff;
    if (Math.abs(a.marginalCost - b.marginalCost) > 1e-12) return a.marginalCost - b.marginalCost;
    return a.id.localeCompare(b.id);
  });

  const n = ordered.length;
  if (n > 32) {
    // Deterministic high-density greedy pass for large measure sets
    let remaining = budgetCap;
    for (const item of ordered) {
      if (item.outlay <= remaining + 1e-9) {
        autoIncluded.add(item.id);
        remaining -= item.outlay;
      }
    }
    return autoIncluded;
  }

  let bestAbatement = -1;
  let bestNetPresentCost = Number.POSITIVE_INFINITY;
  let bestPickedIds: string[] = [];
  const currentPicked: string[] = [];

  function fractionalUpperBound(startIdx: number, remBudget: number, accAbatement: number): number {
    let ub = accAbatement;
    let rem = remBudget;
    for (let i = startIdx; i < n; i += 1) {
      const it = ordered[i];
      if (it === undefined) continue;
      if (it.outlay <= rem) {
        ub += it.abatement;
        rem -= it.outlay;
      } else {
        ub += it.abatement * (rem / it.outlay);
        break;
      }
    }
    return ub;
  }

  function dfs(
    idx: number,
    remBudget: number,
    accAbatement: number,
    accNpc: number,
  ): void {
    if (
      accAbatement > bestAbatement + 1e-9 ||
      (Math.abs(accAbatement - bestAbatement) <= 1e-9 && accNpc < bestNetPresentCost - 1e-6)
    ) {
      bestAbatement = accAbatement;
      bestNetPresentCost = accNpc;
      bestPickedIds = [...currentPicked];
    }
    if (idx >= n) return;

    const bound = fractionalUpperBound(idx, remBudget, accAbatement);
    if (bound < bestAbatement - 1e-9) {
      return;
    }

    const item = ordered[idx];
    if (item === undefined) return;

    if (item.outlay <= remBudget + 1e-9) {
      currentPicked.push(item.id);
      dfs(idx + 1, remBudget - item.outlay, accAbatement + item.abatement, accNpc + item.netPresentCost);
      currentPicked.pop();
    }
    dfs(idx + 1, remBudget, accAbatement, accNpc);
  }

  dfs(0, budgetCap, 0, 0);

  for (const id of bestPickedIds) {
    autoIncluded.add(id);
  }
  return autoIncluded;
}

function normalizeCriteriaWeights(
  raw?: Readonly<Partial<Record<MacCriterionAxis, number>>>,
): Readonly<Record<MacCriterionAxis, number>> {
  const weights: Record<MacCriterionAxis, number> = {
    abatement: DEFAULT_MAC_WEIGHTS.abatement,
    ghgReduction: DEFAULT_MAC_WEIGHTS.ghgReduction,
    netEnergy: DEFAULT_MAC_WEIGHTS.netEnergy,
    coproductValue: DEFAULT_MAC_WEIGHTS.coproductValue,
    ohsRiskReduction: DEFAULT_MAC_WEIGHTS.ohsRiskReduction,
    sdgImpact: DEFAULT_MAC_WEIGHTS.sdgImpact,
  };

  if (raw !== undefined) {
    for (const axis of MAC_CRITERION_AXES) {
      const provided = raw[axis];
      if (provided !== undefined) {
        assertFiniteNumber(provided, `criteriaWeights.${axis}`);
        weights[axis] = Math.max(0, provided);
      }
    }
  }

  let total = 0;
  for (const axis of MAC_CRITERION_AXES) {
    total += weights[axis];
  }
  if (total <= 0) {
    return DEFAULT_MAC_WEIGHTS;
  }
  for (const axis of MAC_CRITERION_AXES) {
    weights[axis] = roundTo(weights[axis] / total, 6);
  }
  return Object.freeze(weights);
}

export function computeFullMacCurve(
  measuresOrInput: readonly MacMeasureInput[] | FullMacCurveInput,
  explicitOptions?: FullMacCurveOptions,
): FullMacCurveResult {
  const measures: readonly MacMeasureInput[] = Array.isArray(measuresOrInput)
    ? measuresOrInput
    : (measuresOrInput as FullMacCurveInput).measures;
  const options: FullMacCurveOptions | undefined = Array.isArray(measuresOrInput)
    ? explicitOptions
    : ((measuresOrInput as FullMacCurveInput).options ?? explicitOptions);

  const currencyCode = options?.currencyCode ?? 'BRL';
  const defaultAbatementUnit = options?.abatementUnit ?? 'tCO2e';
  const startYear = Math.trunc(options?.startYear ?? 2026);
  const targetYear = Math.trunc(options?.targetYear ?? 2035);
  if (targetYear < startYear) {
    throw new DecisionAnalyticsError(
      'INVALID_HORIZON_YEARS',
      'targetYear',
      `targetYear (${targetYear}) must be >= startYear (${startYear}).`,
    );
  }

  if (options?.budgetCap !== undefined) {
    assertFiniteNumber(options.budgetCap, 'budgetCap');
    if (options.budgetCap < 0) {
      throw new DecisionAnalyticsError(
        'INVALID_BUDGET_CAP',
        'budgetCap',
        `budgetCap must be >= 0 (received ${String(options.budgetCap)}).`,
      );
    }
  }

  const normalizedWeights = normalizeCriteriaWeights(options?.criteriaWeights);

  const evaluated: EvaluatedMeasureCandidate[] = [];
  for (let i = 0; i < measures.length; i += 1) {
    const m = measures[i];
    if (m === undefined) continue;
    assertNonEmptyString(m.id, `measures[${i}].id`);
    assertNonEmptyString(m.name, `measures[${i}].name`);
    assertFiniteNumber(m.abatement, `measures[${i}].abatement`);
    if (m.abatement <= 0) {
      throw new DecisionAnalyticsError(
        'INVALID_ABATEMENT',
        `measures[${i}].abatement`,
        `Abatement for measure "${m.id}" must be strictly > 0 (received ${String(m.abatement)}).`,
      );
    }

    let netPresentCost = 0;
    let outlay = 0;
    let annuityFactor = 1;
    let evalMode: 'direct' | 'cashflow' = 'direct';

    if (isCashflowMeasure(m)) {
      evalMode = 'cashflow';
      assertFiniteNumber(m.capex, `measures[${i}].capex`);
      assertFiniteNumber(m.horizonYears, `measures[${i}].horizonYears`);
      assertFiniteNumber(m.discountRate, `measures[${i}].discountRate`);
      if (m.horizonYears < 1 || !Number.isInteger(m.horizonYears)) {
        throw new DecisionAnalyticsError(
          'INVALID_HORIZON_YEARS',
          `measures[${i}].horizonYears`,
          `horizonYears must be an integer >= 1 (received ${String(m.horizonYears)}).`,
        );
      }
      if (m.discountRate <= -1) {
        throw new DecisionAnalyticsError(
          'INVALID_DISCOUNT_RATE',
          `measures[${i}].discountRate`,
          `discountRate must be > -1 (received ${String(m.discountRate)}).`,
        );
      }
      const annualOpex = m.annualOpex ?? 0;
      const annualSavings = m.annualSavings ?? 0;
      assertFiniteNumber(annualOpex, `measures[${i}].annualOpex`);
      assertFiniteNumber(annualSavings, `measures[${i}].annualSavings`);

      annuityFactor = computePresentValueAnnuityFactor(m.discountRate, m.horizonYears);
      netPresentCost = m.capex + (annualOpex - annualSavings) * annuityFactor;
      outlay = m.budgetOutlay !== undefined ? Math.max(0, m.budgetOutlay) : Math.max(0, m.capex);
    } else {
      evalMode = 'direct';
      assertFiniteNumber(m.cost, `measures[${i}].cost`);
      netPresentCost = m.cost;
      outlay = m.budgetOutlay !== undefined ? Math.max(0, m.budgetOutlay) : Math.max(0, m.cost);
    }

    const marginalCost = netPresentCost / m.abatement;
    const lowHangingFruit = marginalCost <= 0;

    const rawAxes: Record<MacCriterionAxis, number> = {
      abatement: m.criteriaScores?.abatement ?? m.abatement,
      ghgReduction: m.criteriaScores?.ghgReduction ?? m.abatement,
      netEnergy: m.criteriaScores?.netEnergy ?? 0,
      coproductValue: m.criteriaScores?.coproductValue ?? 0,
      ohsRiskReduction: m.criteriaScores?.ohsRiskReduction ?? 0,
      sdgImpact: m.criteriaScores?.sdgImpact ?? 0,
    };
    for (const axis of MAC_CRITERION_AXES) {
      assertFiniteNumber(rawAxes[axis], `measures[${i}].criteriaScores.${axis}`);
    }

    evaluated.push({
      id: m.id,
      name: m.name,
      category: m.category ?? 'Mitigação Ambiental',
      mode: evalMode,
      abatement: roundTo(m.abatement, 6),
      abatementUnit: m.abatementUnit ?? defaultAbatementUnit,
      netPresentCost: roundTo(netPresentCost, 4),
      npvFinancialGain: roundTo(-netPresentCost, 4),
      outlay: roundTo(outlay, 4),
      annuityFactor: roundTo(annuityFactor, 6),
      marginalCost: roundTo(marginalCost, 4),
      lowHangingFruit,
      ...(m.implementationYear !== undefined ? { implementationYear: m.implementationYear } : {}),
      rampUpYears: Math.max(1, Math.trunc(m.rampUpYears ?? 2)),
      ...(m.linkedMetricId !== undefined ? { linkedMetricId: m.linkedMetricId } : {}),
      rawAxes,
    });
  }

  // Sort ascending by marginalCost (tie-break: higher abatement, then id)
  const sorted = [...evaluated].sort((a, b) => {
    const mcDiff = a.marginalCost - b.marginalCost;
    if (Math.abs(mcDiff) > 1e-12) return mcDiff;
    const abDiff = b.abatement - a.abatement;
    if (Math.abs(abDiff) > 1e-12) return abDiff;
    return a.id.localeCompare(b.id);
  });

  const budgetConstrained = options?.budgetCap !== undefined;
  const selectedIdsSet: ReadonlySet<string> =
    options?.budgetCap !== undefined
      ? selectOptimalBudgetPortfolio(sorted, options.budgetCap)
      : new Set(sorted.map((item) => item.id));

  const bars: MacCurveBar[] = [];
  const lowHangingFruitIds: string[] = [];
  let cumAbatement = 0;
  let cumNpc = 0;
  let budgetUsed = 0;
  let portfolioAbatement = 0;
  let portfolioNpc = 0;
  let lhfAbatement = 0;
  let lhfNetSavings = 0;
  const spanYears = Math.max(1, targetYear - startYear);

  for (let idx = 0; idx < sorted.length; idx += 1) {
    const item = sorted[idx];
    if (item === undefined) continue;

    const xStart = roundTo(cumAbatement, 6);
    cumAbatement = roundTo(cumAbatement + item.abatement, 6);
    cumNpc = roundTo(cumNpc + item.netPresentCost, 4);

    const selected = selectedIdsSet.has(item.id);
    if (selected) {
      budgetUsed = roundTo(budgetUsed + item.outlay, 4);
      portfolioAbatement = roundTo(portfolioAbatement + item.abatement, 6);
      portfolioNpc = roundTo(portfolioNpc + item.netPresentCost, 4);
    }

    if (item.lowHangingFruit) {
      lowHangingFruitIds.push(item.id);
      lhfAbatement = roundTo(lhfAbatement + item.abatement, 6);
      lhfNetSavings = roundTo(lhfNetSavings + Math.max(0, -item.netPresentCost), 4);
    }

    const defaultImplYear =
      startYear + Math.min(spanYears, Math.floor((idx / Math.max(1, sorted.length)) * spanYears));

    bars.push({
      orderIndex: idx + 1,
      id: item.id,
      name: item.name,
      category: item.category,
      evaluationMode: item.mode,
      abatement: item.abatement,
      abatementUnit: item.abatementUnit,
      netPresentCost: item.netPresentCost,
      npvFinancialGain: item.npvFinancialGain,
      capitalOutlayRequired: item.outlay,
      annuityFactor: item.annuityFactor,
      marginalCost: item.marginalCost,
      lowHangingFruit: item.lowHangingFruit,
      selectedInPortfolio: selected,
      xStart,
      xEnd: cumAbatement,
      width: item.abatement,
      height: item.marginalCost,
      cumulativeAbatement: cumAbatement,
      cumulativeNetPresentCost: cumNpc,
      implementationYear: item.implementationYear ?? defaultImplYear,
      rampUpYears: item.rampUpYears,
      ...(item.linkedMetricId !== undefined ? { linkedMetricId: item.linkedMetricId } : {}),
    });
  }

  // Multi-year trajectory (startYear..targetYear)
  const baselineLevel =
    options?.baselineAnnualLevel !== undefined
      ? options.baselineAnnualLevel
      : roundTo(Math.max(100, cumAbatement * 1.25), 4);
  const targetReductionPct = clamp(options?.targetReductionPct ?? 45, 0, 100);
  const finalTargetLevel =
    options?.targetAbsoluteLevel !== undefined
      ? Math.max(0, options.targetAbsoluteLevel)
      : roundTo(baselineLevel * (1 - targetReductionPct / 100), 4);

  const trajectory: MacTrajectoryYearPoint[] = [];
  for (let year = startYear; year <= targetYear; year += 1) {
    const progress = targetYear === startYear ? 1 : (year - startYear) / (targetYear - startYear);
    const targetPathLevel = roundTo(
      baselineLevel - progress * (baselineLevel - finalTargetLevel),
      4,
    );

    let yrPortfolioAbatement = 0;
    let yrUnconstrainedAbatement = 0;

    for (const bar of bars) {
      if (year < bar.implementationYear) continue;
      const activeYears = year - bar.implementationYear + 1;
      const rampFraction = clamp(activeYears / bar.rampUpYears, 0, 1);
      const realized = bar.abatement * rampFraction;
      yrUnconstrainedAbatement += realized;
      if (bar.selectedInPortfolio) {
        yrPortfolioAbatement += realized;
      }
    }

    yrPortfolioAbatement = roundTo(yrPortfolioAbatement, 4);
    yrUnconstrainedAbatement = roundTo(yrUnconstrainedAbatement, 4);
    const portfolioResidualLevel = roundTo(Math.max(0, baselineLevel - yrPortfolioAbatement), 4);
    const unconstrainedResidualLevel = roundTo(
      Math.max(0, baselineLevel - yrUnconstrainedAbatement),
      4,
    );
    const gapToTarget = roundTo(Math.max(0, portfolioResidualLevel - targetPathLevel), 4);

    trajectory.push({
      year,
      baselineLevel: roundTo(baselineLevel, 4),
      targetPathLevel,
      portfolioAbatement: yrPortfolioAbatement,
      portfolioResidualLevel,
      unconstrainedAbatement: yrUnconstrainedAbatement,
      unconstrainedResidualLevel,
      gapToTarget,
      onTrack: gapToTarget <= 1e-6,
    });
  }

  const lastTrajectoryPoint = trajectory[trajectory.length - 1];
  const finalYearGapToTarget = lastTrajectoryPoint?.gapToTarget ?? 0;
  const targetMetInTargetYear = lastTrajectoryPoint?.onTrack ?? true;

  // Weighted 6-axis Multi-Criteria Ranking
  const axisMin: Record<MacCriterionAxis, number> = {
    abatement: Number.POSITIVE_INFINITY,
    ghgReduction: Number.POSITIVE_INFINITY,
    netEnergy: Number.POSITIVE_INFINITY,
    coproductValue: Number.POSITIVE_INFINITY,
    ohsRiskReduction: Number.POSITIVE_INFINITY,
    sdgImpact: Number.POSITIVE_INFINITY,
  };
  const axisMax: Record<MacCriterionAxis, number> = {
    abatement: Number.NEGATIVE_INFINITY,
    ghgReduction: Number.NEGATIVE_INFINITY,
    netEnergy: Number.NEGATIVE_INFINITY,
    coproductValue: Number.NEGATIVE_INFINITY,
    ohsRiskReduction: Number.NEGATIVE_INFINITY,
    sdgImpact: Number.NEGATIVE_INFINITY,
  };

  for (const item of evaluated) {
    for (const axis of MAC_CRITERION_AXES) {
      const val = item.rawAxes[axis];
      if (val < axisMin[axis]) axisMin[axis] = val;
      if (val > axisMax[axis]) axisMax[axis] = val;
    }
  }

  const prelimRanking = evaluated.map((item) => {
    const normalizedAxes: Record<MacCriterionAxis, number> = {
      abatement: 0,
      ghgReduction: 0,
      netEnergy: 0,
      coproductValue: 0,
      ohsRiskReduction: 0,
      sdgImpact: 0,
    };
    let weightedSum = 0;
    for (const axis of MAC_CRITERION_AXES) {
      const minV = axisMin[axis];
      const maxV = axisMax[axis];
      const rawV = item.rawAxes[axis];
      let normScore = 0;
      if (maxV > minV + 1e-12) {
        normScore = ((rawV - minV) / (maxV - minV)) * 100;
      } else {
        normScore = rawV > 0 ? 100 : 0;
      }
      normalizedAxes[axis] = roundTo(normScore, 2);
      weightedSum += normScore * normalizedWeights[axis];
    }
    return {
      measureId: item.id,
      name: item.name,
      marginalCost: item.marginalCost,
      lowHangingFruit: item.lowHangingFruit,
      selectedInPortfolio: selectedIdsSet.has(item.id),
      rawAxes: item.rawAxes,
      normalizedAxes,
      weightedScore: roundTo(weightedSum, 2),
    };
  });

  prelimRanking.sort((a, b) => {
    const diff = b.weightedScore - a.weightedScore;
    if (Math.abs(diff) > 1e-9) return diff;
    const mcDiff = a.marginalCost - b.marginalCost;
    if (Math.abs(mcDiff) > 1e-9) return mcDiff;
    return a.measureId.localeCompare(b.measureId);
  });

  const multicriteriaRanking: MacMulticriteriaRankedItem[] = prelimRanking.map((entry, idx) => ({
    rank: idx + 1,
    ...entry,
  }));

  const selectedMeasureIds = bars.filter((b) => b.selectedInPortfolio).map((b) => b.id);

  return {
    currencyCode,
    abatementUnit: defaultAbatementUnit,
    totalCandidateAbatement: cumAbatement,
    totalCandidateNetPresentCost: cumNpc,
    bars,
    lowHangingFruitIds,
    portfolio: {
      budgetConstrained,
      budgetCap: options?.budgetCap ?? null,
      budgetUsed,
      budgetRemaining:
        options?.budgetCap !== undefined
          ? roundTo(Math.max(0, options.budgetCap - budgetUsed), 4)
          : null,
      selectedMeasureIds,
      selectedCount: selectedMeasureIds.length,
      portfolioAbatement,
      portfolioNetPresentCost: portfolioNpc,
      portfolioNpvFinancialGain: roundTo(-portfolioNpc, 4),
      lowHangingFruitCount: lowHangingFruitIds.length,
      lowHangingFruitAbatement: lhfAbatement,
      lowHangingFruitNetSavings: lhfNetSavings,
    },
    trajectory,
    targetMetInTargetYear,
    finalYearGapToTarget,
    normalizedWeights,
    multicriteriaRanking,
  };
}

// ===========================================================================
// 3. MONTE CARLO LHS + FAN CHART + TORNADO + Q2Q (runLhsScenarioFanAndTornado)
// ===========================================================================

export type DataQualityTierQ2Q = 'high' | 'medium' | 'low' | 'very_low';

export const Q2Q_CV_MAP: Readonly<Record<DataQualityTierQ2Q, number>> = Object.freeze({
  high: 0.05,
  medium: 0.15,
  low: 0.3,
  very_low: 0.5,
});

export function resolveQ2QCoefficientOfVariation(tier: DataQualityTierQ2Q): number {
  return Q2Q_CV_MAP[tier];
}

export type LhsDistributionKind = 'normal' | 'lognormal' | 'triangular' | 'uniform';

export interface LhsVariableSpec {
  readonly id: string;
  readonly label: string;
  readonly unit?: string;
  readonly distribution: LhsDistributionKind;
  readonly q2qQuality?: DataQualityTierQ2Q;
  readonly nominal?: number;
  readonly mean?: number;
  readonly stdDev?: number;
  readonly muLog?: number;
  readonly sigmaLog?: number;
  readonly min?: number;
  readonly mode?: number;
  readonly max?: number;
  readonly weightInDefaultModel?: number;
  readonly clampMin?: number;
  readonly clampMax?: number;
}

export interface LhsEcbtCouplingSpec {
  readonly baseAssetValueBrl: number;
  readonly fixedLiabilitiesAndExternalBrl?: number;
  readonly costPerOutputUnitBrl: number;
  readonly logicalShadowPenaltyPct?: number;
  readonly solvencyFloorBrl?: number;
}

export interface LhsScenarioInput {
  readonly seed: number;
  readonly iterations: number;
  readonly threshold: number;
  readonly variables: readonly LhsVariableSpec[];
  readonly years?: readonly number[];
  readonly annualTrendRate?: number;
  readonly annualRateVariableId?: string;
  readonly evaluate?: (sample: Readonly<Record<string, number>>) => number;
  readonly evaluateAtYear?: (
    sample: Readonly<Record<string, number>>,
    year: number,
    stepIndex: number,
  ) => number;
  readonly ecbtCoupling?: LhsEcbtCouplingSpec;
}

export interface LhsResolvedVariableSummary {
  readonly id: string;
  readonly label: string;
  readonly unit: string;
  readonly distribution: LhsDistributionKind;
  readonly q2qQuality: DataQualityTierQ2Q | null;
  readonly appliedCv: number;
  readonly sampleMean: number;
  readonly sampleStdDev: number;
  readonly sampleP5: number;
  readonly sampleP50: number;
  readonly sampleP95: number;
}

export interface FanChartTimeStep {
  readonly stepIndex: number;
  readonly year: number;
  readonly mean: number;
  readonly stdDev: number;
  readonly p5: number;
  readonly p25: number;
  readonly p50: number;
  readonly p75: number;
  readonly p95: number;
  readonly probExceedThreshold: number;
}

export interface TornadoSensitivityBar {
  readonly rank: number;
  readonly variableId: string;
  readonly label: string;
  readonly spearmanRho: number;
  readonly absSpearmanRho: number;
  readonly varianceContributionPct: number;
  readonly conditionalLowOutput: number;
  readonly conditionalHighOutput: number;
}

export interface LhsEcbtCoupledSummary {
  readonly baseAssetValueBrl: number;
  readonly fixedLiabilitiesAndExternalBrl: number;
  readonly costPerOutputUnitBrl: number;
  readonly logicalShadowPenaltyBrl: number;
  readonly meanNetEcbtScoreBrl: number;
  readonly p5NetEcbtScoreBrl: number;
  readonly p25NetEcbtScoreBrl: number;
  readonly p50NetEcbtScoreBrl: number;
  readonly p75NetEcbtScoreBrl: number;
  readonly p95NetEcbtScoreBrl: number;
  readonly probNegativeNetEcbt: number;
  readonly probBelowSolvencyFloor: number;
  readonly p95StochasticLiabilityBrl: number;
}

export interface LhsScenarioResult {
  readonly seed: number;
  readonly iterations: number;
  readonly threshold: number;
  readonly referenceYear: number;
  readonly mean: number;
  readonly stdDev: number;
  readonly p5: number;
  readonly p25: number;
  readonly p50: number;
  readonly p75: number;
  readonly p95: number;
  readonly probExceedThreshold: number;
  readonly variablesSummary: readonly LhsResolvedVariableSummary[];
  readonly fanChartSeries: readonly FanChartTimeStep[];
  readonly tornadoSensitivity: readonly TornadoSensitivityBar[];
  readonly ecbtScoreCoupling: LhsEcbtCoupledSummary;
}

interface ResolvedQuantileSampler {
  readonly appliedCv: number;
  readonly quantile: (p: number) => number;
}

function buildQuantileSamplerForVariable(
  spec: LhsVariableSpec,
  fieldPrefix: string,
): ResolvedQuantileSampler {
  const q2qCv =
    spec.q2qQuality !== undefined ? resolveQ2QCoefficientOfVariation(spec.q2qQuality) : null;

  if (spec.distribution === 'normal') {
    const mean = spec.mean ?? spec.nominal ?? 0;
    assertFiniteNumber(mean, `${fieldPrefix}.mean`);
    const stdDev =
      spec.stdDev !== undefined
        ? spec.stdDev
        : q2qCv !== null
          ? Math.abs(mean !== 0 ? mean : 1) * q2qCv
          : Math.abs(mean) * 0.15;
    assertFiniteNumber(stdDev, `${fieldPrefix}.stdDev`);
    if (stdDev < 0) {
      throw new DecisionAnalyticsError(
        'INVALID_DISTRIBUTION_PARAMS',
        `${fieldPrefix}.stdDev`,
        `Normal stdDev must be >= 0 (received ${String(stdDev)}).`,
      );
    }
    const appliedCv = mean !== 0 ? Math.abs(stdDev / mean) : q2qCv ?? 0;
    return {
      appliedCv: roundTo(appliedCv, 6),
      quantile: (p: number) => mean + stdDev * inverseStandardNormalCdf(p),
    };
  }

  if (spec.distribution === 'lognormal') {
    let muLog: number;
    let sigmaLog: number;
    let appliedCv: number;

    if (spec.muLog !== undefined && spec.sigmaLog !== undefined) {
      assertFiniteNumber(spec.muLog, `${fieldPrefix}.muLog`);
      assertFiniteNumber(spec.sigmaLog, `${fieldPrefix}.sigmaLog`);
      if (spec.sigmaLog < 0) {
        throw new DecisionAnalyticsError(
          'INVALID_DISTRIBUTION_PARAMS',
          `${fieldPrefix}.sigmaLog`,
          `Lognormal sigmaLog must be >= 0.`,
        );
      }
      muLog = spec.muLog;
      sigmaLog = spec.sigmaLog;
      appliedCv = Math.sqrt(Math.max(0, Math.exp(sigmaLog * sigmaLog) - 1));
    } else {
      const arithMean = spec.mean ?? spec.nominal ?? 1;
      assertFiniteNumber(arithMean, `${fieldPrefix}.nominal`);
      if (arithMean <= 0) {
        throw new DecisionAnalyticsError(
          'INVALID_DISTRIBUTION_PARAMS',
          `${fieldPrefix}.nominal`,
          `Lognormal arithmetic mean/nominal must be > 0 (received ${String(arithMean)}).`,
        );
      }
      const cv =
        spec.stdDev !== undefined
          ? spec.stdDev / arithMean
          : q2qCv !== null
            ? q2qCv
            : 0.2;
      if (!Number.isFinite(cv) || cv < 0) {
        throw new DecisionAnalyticsError(
          'INVALID_DISTRIBUTION_PARAMS',
          `${fieldPrefix}.stdDev`,
          `Lognormal CV must be finite and >= 0.`,
        );
      }
      sigmaLog = Math.sqrt(Math.log(1 + cv * cv));
      muLog = Math.log(arithMean) - 0.5 * sigmaLog * sigmaLog;
      appliedCv = cv;
    }

    return {
      appliedCv: roundTo(appliedCv, 6),
      quantile: (p: number) => Math.exp(muLog + sigmaLog * inverseStandardNormalCdf(p)),
    };
  }

  if (spec.distribution === 'uniform') {
    let minVal: number;
    let maxVal: number;
    if (spec.min !== undefined && spec.max !== undefined) {
      minVal = spec.min;
      maxVal = spec.max;
    } else {
      const center = spec.nominal ?? spec.mean ?? 1;
      assertFiniteNumber(center, `${fieldPrefix}.nominal`);
      const cv = q2qCv ?? 0.15;
      const halfSpan = Math.sqrt(3) * Math.abs(center !== 0 ? center : 1) * cv;
      minVal = center - halfSpan;
      maxVal = center + halfSpan;
    }
    assertFiniteNumber(minVal, `${fieldPrefix}.min`);
    assertFiniteNumber(maxVal, `${fieldPrefix}.max`);
    if (maxVal < minVal) {
      throw new DecisionAnalyticsError(
        'INVALID_DISTRIBUTION_PARAMS',
        `${fieldPrefix}.max`,
        `Uniform max (${maxVal}) must be >= min (${minVal}).`,
      );
    }
    const mid = 0.5 * (minVal + maxVal);
    const std = (maxVal - minVal) / Math.sqrt(12);
    const appliedCv = mid !== 0 ? Math.abs(std / mid) : q2qCv ?? 0;
    return {
      appliedCv: roundTo(appliedCv, 6),
      quantile: (p: number) => minVal + p * (maxVal - minVal),
    };
  }

  // triangular
  let minVal: number;
  let modeVal: number;
  let maxVal: number;
  if (spec.min !== undefined && spec.max !== undefined) {
    minVal = spec.min;
    maxVal = spec.max;
    modeVal = spec.mode ?? 0.5 * (minVal + maxVal);
  } else {
    const center = spec.mode ?? spec.nominal ?? spec.mean ?? 1;
    assertFiniteNumber(center, `${fieldPrefix}.mode`);
    const cv = q2qCv ?? 0.2;
    const halfSpan = Math.sqrt(6) * Math.abs(center !== 0 ? center : 1) * cv;
    minVal = center - halfSpan;
    modeVal = center;
    maxVal = center + halfSpan;
  }
  assertFiniteNumber(minVal, `${fieldPrefix}.min`);
  assertFiniteNumber(modeVal, `${fieldPrefix}.mode`);
  assertFiniteNumber(maxVal, `${fieldPrefix}.max`);
  if (maxVal < minVal || modeVal < minVal || modeVal > maxVal) {
    throw new DecisionAnalyticsError(
      'INVALID_DISTRIBUTION_PARAMS',
      `${fieldPrefix}`,
      `Triangular parameters must satisfy min <= mode <= max (received ${minVal}, ${modeVal}, ${maxVal}).`,
    );
  }
  const triMean = (minVal + modeVal + maxVal) / 3;
  const triVar =
    (minVal * minVal +
      modeVal * modeVal +
      maxVal * maxVal -
      minVal * modeVal -
      minVal * maxVal -
      modeVal * maxVal) /
    18;
  const appliedCv = triMean !== 0 ? Math.sqrt(Math.max(0, triVar)) / Math.abs(triMean) : q2qCv ?? 0;

  return {
    appliedCv: roundTo(appliedCv, 6),
    quantile: (p: number) => {
      const span = maxVal - minVal;
      if (span <= 0) return minVal;
      const fc = (modeVal - minVal) / span;
      if (p <= fc) {
        return minVal + Math.sqrt(Math.max(0, p * span * (modeVal - minVal)));
      }
      return maxVal - Math.sqrt(Math.max(0, (1 - p) * span * (maxVal - modeVal)));
    },
  };
}

function computeAverageRanks(values: readonly number[]): number[] {
  const n = values.length;
  const indices = Array.from({ length: n }, (_, i) => i);
  indices.sort((a, b) => (values[a] ?? 0) - (values[b] ?? 0));

  const ranks = new Array<number>(n).fill(0);
  let i = 0;
  while (i < n) {
    let j = i;
    const baseIdx = indices[i] ?? 0;
    const baseVal = values[baseIdx] ?? 0;
    while (j + 1 < n) {
      const nextIdx = indices[j + 1] ?? 0;
      const nextVal = values[nextIdx] ?? 0;
      if (Math.abs(nextVal - baseVal) <= 1e-15) {
        j += 1;
      } else {
        break;
      }
    }
    const avgRank = 0.5 * (i + 1 + (j + 1));
    for (let k = i; k <= j; k += 1) {
      const targetIdx = indices[k];
      if (targetIdx !== undefined) {
        ranks[targetIdx] = avgRank;
      }
    }
    i = j + 1;
  }
  return ranks;
}

export function computeSpearmanRankCorrelation(
  x: readonly number[],
  y: readonly number[],
): number {
  const n = Math.min(x.length, y.length);
  if (n < 2) return 0;
  const rx = computeAverageRanks(x.slice(0, n));
  const ry = computeAverageRanks(y.slice(0, n));

  const meanRank = 0.5 * (n + 1);
  let cov = 0;
  let varX = 0;
  let varY = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = (rx[i] ?? meanRank) - meanRank;
    const dy = (ry[i] ?? meanRank) - meanRank;
    cov += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }
  const denom = Math.sqrt(varX * varY);
  if (denom <= 0) return 0;
  return clamp(cov / denom, -1, 1);
}

function summarizeRealizations(
  values: readonly number[],
  threshold: number,
): {
  readonly mean: number;
  readonly stdDev: number;
  readonly p5: number;
  readonly p25: number;
  readonly p50: number;
  readonly p75: number;
  readonly p95: number;
  readonly probExceedThreshold: number;
} {
  const n = values.length;
  const sorted = sortAscending(values);
  let sum = 0;
  let exceedCount = 0;
  for (const v of sorted) {
    sum += v;
    if (v > threshold) {
      exceedCount += 1;
    }
  }
  const mean = sum / n;
  let sumSq = 0;
  for (const v of sorted) {
    const d = v - mean;
    sumSq += d * d;
  }
  const stdDev = n > 1 ? Math.sqrt(sumSq / (n - 1)) : 0;

  return {
    mean: roundTo(mean, 6),
    stdDev: roundTo(stdDev, 6),
    p5: roundTo(quantileSorted(sorted, 0.05), 6),
    p25: roundTo(quantileSorted(sorted, 0.25), 6),
    p50: roundTo(quantileSorted(sorted, 0.5), 6),
    p75: roundTo(quantileSorted(sorted, 0.75), 6),
    p95: roundTo(quantileSorted(sorted, 0.95), 6),
    probExceedThreshold: roundTo(exceedCount / n, 6),
  };
}

export function runLhsScenarioFanAndTornado(input: LhsScenarioInput): LhsScenarioResult {
  assertFiniteNumber(input.seed, 'seed');
  assertFiniteNumber(input.iterations, 'iterations');
  assertFiniteNumber(input.threshold, 'threshold');

  const iterations = Math.trunc(input.iterations);
  if (iterations < 4 || iterations > 200_000) {
    throw new DecisionAnalyticsError(
      'INVALID_ITERATIONS',
      'iterations',
      `LHS iterations must lie in [4, 200000] (received ${String(input.iterations)}).`,
    );
  }
  if (input.variables.length === 0) {
    throw new DecisionAnalyticsError(
      'EMPTY_VARIABLES',
      'variables',
      'At least one stochastic input variable is required.',
    );
  }

  const seenIds = new Set<string>();
  for (let j = 0; j < input.variables.length; j += 1) {
    const v = input.variables[j];
    if (v === undefined) continue;
    assertNonEmptyString(v.id, `variables[${j}].id`);
    assertNonEmptyString(v.label, `variables[${j}].label`);
    if (seenIds.has(v.id)) {
      throw new DecisionAnalyticsError(
        'DUPLICATE_VARIABLE_ID',
        `variables[${j}].id`,
        `Duplicate variable id "${v.id}".`,
      );
    }
    seenIds.add(v.id);
  }

  const rng = createMulberry32(input.seed);
  const d = input.variables.length;
  const variableMatrix: number[][] = [];
  const variablesSummary: LhsResolvedVariableSummary[] = [];

  // Stratified Latin Hypercube Sampling per variable + Fisher-Yates shuffle
  for (let j = 0; j < d; j += 1) {
    const spec = input.variables[j];
    if (spec === undefined) continue;
    const sampler = buildQuantileSamplerForVariable(spec, `variables[${j}]`);
    const col = new Array<number>(iterations).fill(0);

    for (let i = 0; i < iterations; i += 1) {
      const stratifiedU = (i + rng()) / iterations;
      let val = sampler.quantile(stratifiedU);
      if (spec.clampMin !== undefined) val = Math.max(spec.clampMin, val);
      if (spec.clampMax !== undefined) val = Math.min(spec.clampMax, val);
      col[i] = val;
    }

    // Fisher-Yates shuffle across realizations to break inter-column rank lockstep
    for (let i = iterations - 1; i > 0; i -= 1) {
      const swapIdx = Math.floor(rng() * (i + 1));
      const tmp = col[i] ?? 0;
      col[i] = col[swapIdx] ?? 0;
      col[swapIdx] = tmp;
    }

    variableMatrix.push(col);
    const colStats = summarizeRealizations(col, Number.POSITIVE_INFINITY);
    variablesSummary.push({
      id: spec.id,
      label: spec.label,
      unit: spec.unit ?? '-',
      distribution: spec.distribution,
      q2qQuality: spec.q2qQuality ?? null,
      appliedCv: sampler.appliedCv,
      sampleMean: colStats.mean,
      sampleStdDev: colStats.stdDev,
      sampleP5: colStats.p5,
      sampleP50: colStats.p50,
      sampleP95: colStats.p95,
    });
  }

  const years =
    input.years !== undefined && input.years.length > 0
      ? input.years
      : [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035];
  const baseAnnualRate = input.annualTrendRate ?? -0.06;

  // Build realization records once (null-prototype objects for __proto__ safety)
  const sampleRecords: Readonly<Record<string, number>>[] = [];
  for (let i = 0; i < iterations; i += 1) {
    const rec = Object.create(null) as Record<string, number>;
    for (let j = 0; j < d; j += 1) {
      const spec = input.variables[j];
      const col = variableMatrix[j];
      if (spec !== undefined && col !== undefined) {
        rec[spec.id] = col[i] ?? 0;
      }
    }
    sampleRecords.push(rec);
  }

  const defaultBaseEvaluator = (rec: Readonly<Record<string, number>>): number => {
    let acc = 0;
    for (let j = 0; j < d; j += 1) {
      const spec = input.variables[j];
      if (spec === undefined) continue;
      if (spec.id === input.annualRateVariableId) continue;
      const w = spec.weightInDefaultModel ?? 1;
      acc += w * (rec[spec.id] ?? 0);
    }
    return acc;
  };

  const baseEval = input.evaluate ?? defaultBaseEvaluator;
  const fanChartSeries: FanChartTimeStep[] = [];
  let referenceOutputs: number[] = [];

  for (let stepIdx = 0; stepIdx < years.length; stepIdx += 1) {
    const yr = years[stepIdx] ?? 2026 + stepIdx;
    const stepValues = new Array<number>(iterations).fill(0);

    for (let i = 0; i < iterations; i += 1) {
      const rec = sampleRecords[i] ?? (Object.create(null) as Record<string, number>);
      let outVal: number;
      if (input.evaluateAtYear !== undefined) {
        outVal = input.evaluateAtYear(rec, yr, stepIdx);
      } else {
        const y0 = baseEval(rec);
        if (input.evaluate !== undefined && input.annualTrendRate === undefined && input.annualRateVariableId === undefined) {
          // Mild temporal trajectory around base evaluator when only scalar evaluate is supplied
          const dynamicFactor = 1 + 0.03 * stepIdx;
          outVal = stepIdx === 0 ? y0 : y0 * dynamicFactor;
        } else {
          const sampledRate =
            input.annualRateVariableId !== undefined
              ? (rec[input.annualRateVariableId] ?? baseAnnualRate)
              : baseAnnualRate;
          outVal = y0 * Math.exp(sampledRate * stepIdx);
        }
      }
      assertFiniteNumber(outVal, `modelOutput[step=${stepIdx},iter=${i}]`);
      stepValues[i] = outVal;
    }

    if (stepIdx === 0) {
      referenceOutputs = stepValues;
    }

    const summary = summarizeRealizations(stepValues, input.threshold);
    fanChartSeries.push({
      stepIndex: stepIdx,
      year: yr,
      ...summary,
    });
  }

  // If custom evaluateAtYear was supplied without scalar evaluate, use final or initial step;
  // step 0 matches direct scalar evaluate(sample) cleanly while fanChart covers all years.
  const refSummary = summarizeRealizations(referenceOutputs, input.threshold);
  const referenceYear = years[0] ?? 2026;

  // Spearman Rank Correlation for Tornado Sensitivity
  const rawSpearman = input.variables.map((spec, j) => {
    const col = variableMatrix[j] ?? [];
    const rho = computeSpearmanRankCorrelation(col, referenceOutputs);
    // Conditional P10 / P90 output swing from bottom/top quintile of variable j
    const paired = col.map((xVal, idx) => ({ xVal, yVal: referenceOutputs[idx] ?? 0 }));
    paired.sort((a, b) => a.xVal - b.xVal);
    const sliceLen = Math.max(1, Math.floor(iterations * 0.2));
    let lowSum = 0;
    let highSum = 0;
    for (let k = 0; k < sliceLen; k += 1) {
      lowSum += paired[k]?.yVal ?? 0;
      highSum += paired[iterations - 1 - k]?.yVal ?? 0;
    }
    return {
      variableId: spec.id,
      label: spec.label,
      spearmanRho: roundTo(rho, 6),
      absSpearmanRho: roundTo(Math.abs(rho), 6),
      rhoSq: rho * rho,
      conditionalLowOutput: roundTo(lowSum / sliceLen, 4),
      conditionalHighOutput: roundTo(highSum / sliceLen, 4),
    };
  });

  let sumRhoSq = 0;
  for (const item of rawSpearman) {
    sumRhoSq += item.rhoSq;
  }

  rawSpearman.sort((a, b) => {
    const diff = b.absSpearmanRho - a.absSpearmanRho;
    if (Math.abs(diff) > 1e-12) return diff;
    return a.variableId.localeCompare(b.variableId);
  });

  const tornadoSensitivity: TornadoSensitivityBar[] = rawSpearman.map((item, idx) => ({
    rank: idx + 1,
    variableId: item.variableId,
    label: item.label,
    spearmanRho: item.spearmanRho,
    absSpearmanRho: item.absSpearmanRho,
    varianceContributionPct:
      sumRhoSq > 0 ? roundTo((item.rhoSq / sumRhoSq) * 100, 2) : 0,
    conditionalLowOutput: item.conditionalLowOutput,
    conditionalHighOutput: item.conditionalHighOutput,
  }));

  // Coupling to Net ECBT Score (BRL) - zero fabricated asset premise when omitted
  const ecbtSpec: LhsEcbtCouplingSpec = input.ecbtCoupling ?? {
    baseAssetValueBrl: 0,
    fixedLiabilitiesAndExternalBrl: 0,
    costPerOutputUnitBrl: 1_200,
    logicalShadowPenaltyPct: 0,
    solvencyFloorBrl: 0,
  };
  const fixedLiab = ecbtSpec.fixedLiabilitiesAndExternalBrl ?? 0;
  const shadowPct = clamp(ecbtSpec.logicalShadowPenaltyPct ?? 0, 0, 100);
  const solvencyFloor = ecbtSpec.solvencyFloorBrl ?? 0;
  const shadowDeductionBrl = roundTo(
    (ecbtSpec.baseAssetValueBrl * 0.25 * shadowPct) / 100,
    2,
  );

  const netEcbtSamples = new Array<number>(iterations).fill(0);
  const stochasticLiabilitySamples = new Array<number>(iterations).fill(0);
  let negEcbtCount = 0;
  let belowFloorCount = 0;
  let netEcbtSum = 0;

  for (let i = 0; i < iterations; i += 1) {
    const y = referenceOutputs[i] ?? 0;
    const stochLiab = y * ecbtSpec.costPerOutputUnitBrl;
    stochasticLiabilitySamples[i] = stochLiab;
    const netEcbt =
      ecbtSpec.baseAssetValueBrl - fixedLiab - stochLiab - shadowDeductionBrl;
    netEcbtSamples[i] = netEcbt;
    netEcbtSum += netEcbt;
    if (netEcbt < 0) negEcbtCount += 1;
    if (netEcbt < solvencyFloor) belowFloorCount += 1;
  }

  const sortedNetEcbt = sortAscending(netEcbtSamples);
  const sortedStochLiab = sortAscending(stochasticLiabilitySamples);

  return {
    seed: input.seed,
    iterations,
    threshold: input.threshold,
    referenceYear,
    mean: refSummary.mean,
    stdDev: refSummary.stdDev,
    p5: refSummary.p5,
    p25: refSummary.p25,
    p50: refSummary.p50,
    p75: refSummary.p75,
    p95: refSummary.p95,
    probExceedThreshold: refSummary.probExceedThreshold,
    variablesSummary,
    fanChartSeries,
    tornadoSensitivity,
    ecbtScoreCoupling: {
      baseAssetValueBrl: roundTo(ecbtSpec.baseAssetValueBrl, 2),
      fixedLiabilitiesAndExternalBrl: roundTo(fixedLiab, 2),
      costPerOutputUnitBrl: roundTo(ecbtSpec.costPerOutputUnitBrl, 4),
      logicalShadowPenaltyBrl: shadowDeductionBrl,
      meanNetEcbtScoreBrl: roundTo(netEcbtSum / iterations, 2),
      p5NetEcbtScoreBrl: roundTo(quantileSorted(sortedNetEcbt, 0.05), 2),
      p25NetEcbtScoreBrl: roundTo(quantileSorted(sortedNetEcbt, 0.25), 2),
      p50NetEcbtScoreBrl: roundTo(quantileSorted(sortedNetEcbt, 0.5), 2),
      p75NetEcbtScoreBrl: roundTo(quantileSorted(sortedNetEcbt, 0.75), 2),
      p95NetEcbtScoreBrl: roundTo(quantileSorted(sortedNetEcbt, 0.95), 2),
      probNegativeNetEcbt: roundTo(negEcbtCount / iterations, 6),
      probBelowSolvencyFloor: roundTo(belowFloorCount / iterations, 6),
      p95StochasticLiabilityBrl: roundTo(quantileSorted(sortedStochLiab, 0.95), 2),
    },
  };
}

// ===========================================================================
// 4. DIAGRAMA DE SANKEY (buildMassEnergyWaterSankey)
// ===========================================================================

export type SankeyPhysicalDomain = 'mass' | 'energy' | 'water';

export type SankeyNodeRole =
  | 'source'
  | 'process'
  | 'storage'
  | 'recirculation'
  | 'product'
  | 'loss'
  | 'sink';

export type SankeyFlowKind = 'primary' | 'recirculation' | 'loss' | 'coproduct' | 'discharge';

export interface SankeyNodeInput {
  readonly id: string;
  readonly label: string;
  readonly role: SankeyNodeRole;
  readonly stockDelta?: number;
  readonly externalInflow?: number;
  readonly externalOutflow?: number;
  readonly columnHint?: number;
}

export interface SankeyFlowInput {
  readonly id: string;
  readonly sourceId: string;
  readonly targetId: string;
  readonly amount: number;
  readonly kind?: SankeyFlowKind;
  readonly label?: string;
}

export interface SankeyDiagramInput {
  readonly domain: SankeyPhysicalDomain;
  readonly unit: string;
  readonly nodes: readonly SankeyNodeInput[];
  readonly flows: readonly SankeyFlowInput[];
  readonly tolerance?: number;
  readonly viewportWidth?: number;
  readonly viewportHeight?: number;
}

export interface SankeyNodeBalance {
  readonly nodeId: string;
  readonly label: string;
  readonly role: SankeyNodeRole;
  readonly isBoundaryNode: boolean;
  readonly entradas: number;
  readonly saidas: number;
  readonly variacaoEstoque: number;
  readonly residual: number;
  readonly balanced: boolean;
  readonly throughput: number;
  readonly columnIndex: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface SankeyLayoutLink {
  readonly id: string;
  readonly sourceId: string;
  readonly targetId: string;
  readonly label: string;
  readonly amount: number;
  readonly kind: SankeyFlowKind;
  readonly isRecirculationLoop: boolean;
  readonly isLoss: boolean;
  readonly sourceX: number;
  readonly sourceYCenter: number;
  readonly targetX: number;
  readonly targetYCenter: number;
  readonly thicknessPx: number;
}

export interface SankeyDiagramResult {
  readonly domain: SankeyPhysicalDomain;
  readonly unit: string;
  readonly tolerance: number;
  readonly conservationOk: boolean;
  readonly allInternalNodesBalanced: boolean;
  readonly imbalancedNodeIds: readonly string[];
  readonly totalFreshInput: number;
  readonly totalUsefulOutput: number;
  readonly totalRecirculation: number;
  readonly totalLosses: number;
  readonly totalStockVariation: number;
  readonly systemResidual: number;
  readonly recirculationPct: number;
  readonly lossPct: number;
  readonly nodeBalances: readonly SankeyNodeBalance[];
  readonly layoutLinks: readonly SankeyLayoutLink[];
}

export function buildMassEnergyWaterSankey(input: SankeyDiagramInput): SankeyDiagramResult {
  assertNonEmptyString(input.unit, 'unit');
  if (input.nodes.length === 0 || input.flows.length === 0) {
    throw new DecisionAnalyticsError(
      'EMPTY_SANKEY_GRAPH',
      'nodes',
      'Sankey diagram requires at least one node and one flow.',
    );
  }

  const tolerance = input.tolerance ?? 1e-4;
  assertFiniteNumber(tolerance, 'tolerance');
  const vpWidth = input.viewportWidth ?? 760;
  const vpHeight = input.viewportHeight ?? 320;

  const nodeMap = new Map<string, SankeyNodeInput>();
  for (let i = 0; i < input.nodes.length; i += 1) {
    const n = input.nodes[i];
    if (n === undefined) continue;
    assertNonEmptyString(n.id, `nodes[${i}].id`);
    assertNonEmptyString(n.label, `nodes[${i}].label`);
    if (n.stockDelta !== undefined) assertFiniteNumber(n.stockDelta, `nodes[${i}].stockDelta`);
    nodeMap.set(n.id, n);
  }

  const inSum = new Map<string, number>();
  const outSum = new Map<string, number>();
  for (const n of input.nodes) {
    inSum.set(n.id, n.externalInflow ?? 0);
    outSum.set(n.id, n.externalOutflow ?? 0);
  }

  for (let i = 0; i < input.flows.length; i += 1) {
    const f = input.flows[i];
    if (f === undefined) continue;
    assertNonEmptyString(f.id, `flows[${i}].id`);
    assertFiniteNumber(f.amount, `flows[${i}].amount`);
    if (f.amount < 0) {
      throw new DecisionAnalyticsError(
        'NEGATIVE_SANKEY_FLOW',
        `flows[${i}].amount`,
        `Sankey flow "${f.id}" cannot have a negative magnitude (${f.amount}).`,
      );
    }
    if (!nodeMap.has(f.sourceId)) {
      throw new DecisionAnalyticsError(
        'UNKNOWN_SANKEY_NODE',
        `flows[${i}].sourceId`,
        `Unknown source node "${f.sourceId}".`,
      );
    }
    if (!nodeMap.has(f.targetId)) {
      throw new DecisionAnalyticsError(
        'UNKNOWN_SANKEY_NODE',
        `flows[${i}].targetId`,
        `Unknown target node "${f.targetId}".`,
      );
    }
    outSum.set(f.sourceId, (outSum.get(f.sourceId) ?? 0) + f.amount);
    inSum.set(f.targetId, (inSum.get(f.targetId) ?? 0) + f.amount);
  }

  // Assign horizontal columns deterministically by role and forward topological Relaxation
  const colMap = new Map<string, number>();
  for (const n of input.nodes) {
    if (n.columnHint !== undefined) {
      colMap.set(n.id, Math.max(0, Math.trunc(n.columnHint)));
    } else if (n.role === 'source') {
      colMap.set(n.id, 0);
    } else if (n.role === 'product' || n.role === 'loss' || n.role === 'sink') {
      colMap.set(n.id, 3);
    } else if (n.role === 'recirculation') {
      colMap.set(n.id, 2);
    } else {
      colMap.set(n.id, 1);
    }
  }

  // Relax forward non-recirculation edges up to |V|-1 passes without looping on cycles
  const maxPasses = Math.max(1, input.nodes.length - 1);
  for (let pass = 0; pass < maxPasses; pass += 1) {
    for (const f of input.flows) {
      const srcNode = nodeMap.get(f.sourceId);
      const tgtNode = nodeMap.get(f.targetId);
      if (
        f.kind === 'recirculation' ||
        srcNode?.role === 'recirculation' ||
        srcNode?.columnHint !== undefined ||
        tgtNode?.columnHint !== undefined
      ) {
        continue;
      }
      const cSrc = colMap.get(f.sourceId) ?? 0;
      const cTgt = colMap.get(f.targetId) ?? 1;
      if (cTgt <= cSrc && cSrc < 4) {
        colMap.set(f.targetId, cSrc + 1);
      }
    }
  }

  // Compress used column indices to 0..C-1
  const distinctCols = sortAscending(Array.from(new Set(colMap.values())));
  const colRemap = new Map<number, number>();
  distinctCols.forEach((colVal, idx) => colRemap.set(colVal, idx));
  const numCols = Math.max(1, distinctCols.length);

  // Group nodes by column to compute proportional vertical heights
  const nodesByCol: SankeyNodeInput[][] = Array.from({ length: numCols }, () => []);
  for (const n of input.nodes) {
    const cIdx = colRemap.get(colMap.get(n.id) ?? 0) ?? 0;
    colMap.set(n.id, cIdx);
    nodesByCol[cIdx]?.push(n);
  }

  let maxColThroughput = 1e-6;
  for (let c = 0; c < numCols; c += 1) {
    const bucket = nodesByCol[c] ?? [];
    let sumT = 0;
    for (const n of bucket) {
      const ent = inSum.get(n.id) ?? 0;
      const sai = outSum.get(n.id) ?? 0;
      const t = Math.max(ent, sai, Math.abs(n.stockDelta ?? 0), 1e-6);
      sumT += t;
    }
    if (sumT > maxColThroughput) maxColThroughput = sumT;
  }

  const padX = 48;
  const padY = 28;
  const nodeWidth = 18;
  const usableWidth = Math.max(120, vpWidth - 2 * padX - nodeWidth);
  const usableHeight = Math.max(120, vpHeight - 2 * padY - 36);
  const pxPerUnit = (usableHeight * 0.72) / maxColThroughput;

  const nodeBalances: SankeyNodeBalance[] = [];
  const nodeGeom = new Map<
    string,
    { x: number; y: number; width: number; height: number; col: number }
  >();
  const imbalancedNodeIds: string[] = [];

  let totalFreshInput = 0;
  let totalUsefulOutput = 0;
  let totalLosses = 0;
  let totalStockVariation = 0;

  for (let c = 0; c < numCols; c += 1) {
    const bucket = nodesByCol[c] ?? [];
    const xPos =
      numCols === 1 ? padX + usableWidth * 0.5 : padX + (c / (numCols - 1)) * usableWidth;

    const heights = bucket.map((n) => {
      const ent = inSum.get(n.id) ?? 0;
      const sai = outSum.get(n.id) ?? 0;
      const t = Math.max(ent, sai, Math.abs(n.stockDelta ?? 0), 1e-6);
      return Math.max(18, t * pxPerUnit);
    });
    const gap = 16;
    const totalColH =
      heights.reduce((acc, h) => acc + h, 0) + Math.max(0, bucket.length - 1) * gap;
    let cursorY = padY + Math.max(0, (usableHeight - totalColH) * 0.5);

    for (let k = 0; k < bucket.length; k += 1) {
      const n = bucket[k];
      const h = heights[k] ?? 24;
      if (n === undefined) continue;

      const entradas = roundTo(inSum.get(n.id) ?? 0, 6);
      const saidas = roundTo(outSum.get(n.id) ?? 0, 6);
      const variacaoEstoque = roundTo(n.stockDelta ?? 0, 6);
      const throughput = roundTo(Math.max(entradas, saidas, Math.abs(variacaoEstoque)), 6);

      const hasNoExternal =
        n.externalInflow === undefined && n.externalOutflow === undefined;
      const isPureBoundarySource =
        n.role === 'source' && hasNoExternal && entradas === 0 && saidas > 0;
      const isPureBoundaryTerminal =
        (n.role === 'product' || n.role === 'loss' || n.role === 'sink') &&
        hasNoExternal &&
        saidas === 0 &&
        entradas > 0;
      const isBoundaryNode = isPureBoundarySource || isPureBoundaryTerminal;

      // Exact per-node conservation balance: entradas - saidas - variacaoEstoque
      const residual = roundTo(entradas - saidas - variacaoEstoque, 6);
      const balanced = isBoundaryNode ? true : Math.abs(residual) <= tolerance;
      if (!balanced) {
        imbalancedNodeIds.push(n.id);
      }

      if (isPureBoundarySource) {
        totalFreshInput += saidas - variacaoEstoque;
      } else if (n.externalInflow !== undefined) {
        totalFreshInput += n.externalInflow;
      }

      if (isPureBoundaryTerminal) {
        if (n.role === 'loss') {
          totalLosses += entradas;
        } else {
          totalUsefulOutput += entradas;
        }
      } else if (n.externalOutflow !== undefined) {
        totalUsefulOutput += n.externalOutflow;
      }

      if (!isBoundaryNode) {
        totalStockVariation += variacaoEstoque;
      }

      nodeGeom.set(n.id, {
        x: roundTo(xPos, 2),
        y: roundTo(cursorY, 2),
        width: nodeWidth,
        height: roundTo(h, 2),
        col: c,
      });

      nodeBalances.push({
        nodeId: n.id,
        label: n.label,
        role: n.role,
        isBoundaryNode,
        entradas,
        saidas,
        variacaoEstoque,
        residual,
        balanced,
        throughput,
        columnIndex: c,
        x: roundTo(xPos, 2),
        y: roundTo(cursorY, 2),
        width: nodeWidth,
        height: roundTo(h, 2),
      });

      cursorY += h + gap;
    }
  }

  // Order nodeBalances in original input order for predictable callers
  const balanceById = new Map(nodeBalances.map((nb) => [nb.nodeId, nb]));
  const orderedBalances: SankeyNodeBalance[] = [];
  for (const n of input.nodes) {
    const b = balanceById.get(n.id);
    if (b !== undefined) orderedBalances.push(b);
  }

  // Compute ribbon anchors and recirculation/loss totals
  const srcOffset = new Map<string, number>();
  const tgtOffset = new Map<string, number>();
  let totalRecirculation = 0;
  let explicitLossFlowsNotTerminal = 0;

  const layoutLinks: SankeyLayoutLink[] = [];
  for (const f of input.flows) {
    const gSrc = nodeGeom.get(f.sourceId);
    const gTgt = nodeGeom.get(f.targetId);
    const srcNode = nodeMap.get(f.sourceId);
    const tgtNode = nodeMap.get(f.targetId);
    if (gSrc === undefined || gTgt === undefined) continue;

    const isRecirculationLoop =
      f.kind === 'recirculation' ||
      srcNode?.role === 'recirculation' ||
      tgtNode?.role === 'recirculation' ||
      gTgt.col <= gSrc.col;
    const isLoss = f.kind === 'loss' || tgtNode?.role === 'loss';

    if (isRecirculationLoop) {
      // Count recirculation throughput once (on return edge to earlier/equal column or explicit kind)
      if (f.kind === 'recirculation' || gTgt.col <= gSrc.col) {
        totalRecirculation += f.amount;
      }
    }
    if (f.kind === 'loss' && tgtNode?.role !== 'loss') {
      explicitLossFlowsNotTerminal += f.amount;
    }

    const srcTotal = Math.max(outSum.get(f.sourceId) ?? f.amount, 1e-6);
    const tgtTotal = Math.max(inSum.get(f.targetId) ?? f.amount, 1e-6);
    const srcRibbonH = Math.max(3, (f.amount / srcTotal) * gSrc.height);
    const tgtRibbonH = Math.max(3, (f.amount / tgtTotal) * gTgt.height);
    const thicknessPx = roundTo(Math.max(3, 0.5 * (srcRibbonH + tgtRibbonH)), 2);

    const curSrcOff = srcOffset.get(f.sourceId) ?? 0;
    const curTgtOff = tgtOffset.get(f.targetId) ?? 0;
    const sourceYCenter = roundTo(gSrc.y + Math.min(gSrc.height - 2, curSrcOff + 0.5 * srcRibbonH), 2);
    const targetYCenter = roundTo(gTgt.y + Math.min(gTgt.height - 2, curTgtOff + 0.5 * tgtRibbonH), 2);
    srcOffset.set(f.sourceId, curSrcOff + srcRibbonH);
    tgtOffset.set(f.targetId, curTgtOff + tgtRibbonH);

    layoutLinks.push({
      id: f.id,
      sourceId: f.sourceId,
      targetId: f.targetId,
      label: f.label ?? `${f.sourceId} -> ${f.targetId}`,
      amount: roundTo(f.amount, 6),
      kind: f.kind ?? (isLoss ? 'loss' : isRecirculationLoop ? 'recirculation' : 'primary'),
      isRecirculationLoop,
      isLoss,
      sourceX: roundTo(gSrc.x + gSrc.width, 2),
      sourceYCenter,
      targetX: roundTo(gTgt.x, 2),
      targetYCenter,
      thicknessPx,
    });
  }

  const finalLosses = roundTo(totalLosses + explicitLossFlowsNotTerminal, 6);
  const finalFreshInput = roundTo(totalFreshInput, 6);
  const finalUsefulOutput = roundTo(totalUsefulOutput, 6);
  const finalStockVar = roundTo(totalStockVariation, 6);
  const finalRecirc = roundTo(totalRecirculation, 6);

  const systemResidual = roundTo(
    finalFreshInput - (finalUsefulOutput + finalLosses) - finalStockVar,
    6,
  );
  const allInternalNodesBalanced = imbalancedNodeIds.length === 0;
  const conservationOk = allInternalNodesBalanced && Math.abs(systemResidual) <= tolerance;

  const denomSupply = finalFreshInput + finalRecirc;
  const recirculationPct =
    denomSupply > 0 ? roundTo((finalRecirc / denomSupply) * 100, 2) : 0;
  const lossPct =
    finalFreshInput > 0 ? roundTo((finalLosses / finalFreshInput) * 100, 2) : 0;

  return {
    domain: input.domain,
    unit: input.unit,
    tolerance,
    conservationOk,
    allInternalNodesBalanced,
    imbalancedNodeIds,
    totalFreshInput: finalFreshInput,
    totalUsefulOutput: finalUsefulOutput,
    totalRecirculation: finalRecirc,
    totalLosses: finalLosses,
    totalStockVariation: finalStockVar,
    systemResidual,
    recirculationPct,
    lossPct,
    nodeBalances: orderedBalances,
    layoutLinks,
  };
}

// ===========================================================================
// 5. TESTES DE HIPOTESE BACKGROUND VS AREA INVESTIGADA (compareBackgroundVsSite)
// ===========================================================================

export interface HypothesisCensoredPoint {
  readonly value: number;
  readonly belowDetectionLimit?: boolean;
  readonly loq?: number;
}

export type HypothesisDatumInput = number | HypothesisCensoredPoint;

export interface HypothesisGroupInput {
  readonly groupId: string;
  readonly label: string;
  readonly samples: readonly HypothesisDatumInput[];
}

export interface BackgroundVsSiteInput {
  readonly background: readonly HypothesisDatumInput[];
  readonly site: readonly HypothesisDatumInput[];
  readonly additionalGroups?: readonly HypothesisGroupInput[];
  readonly alpha?: number;
  readonly parameterLabel?: string;
  readonly unit?: string;
}

export interface GroupBoxSummary {
  readonly groupId: string;
  readonly label: string;
  readonly nTotal: number;
  readonly nDetected: number;
  readonly nCensored: number;
  readonly censoredPct: number;
  readonly min: number;
  readonly q25: number;
  readonly median: number;
  readonly mean: number;
  readonly stdDev: number;
  readonly q75: number;
  readonly max: number;
  readonly effectiveValues: readonly number[];
  readonly censoredFlags: readonly boolean[];
}

export interface WelchTTestResult {
  readonly meanDifferenceSiteMinusBg: number;
  readonly tStat: number;
  readonly df: number;
  readonly pValueApprox: number;
  readonly pValueOneSidedSiteGreater: number;
  readonly rejectNullTwoSided: boolean;
}

export interface OneWayAnovaResult {
  readonly groupCount: number;
  readonly dfBetween: number;
  readonly dfWithin: number;
  readonly ssBetween: number;
  readonly ssWithin: number;
  readonly msBetween: number;
  readonly msWithin: number;
  readonly fStat: number;
  readonly pValue: number;
  readonly rejectNull: boolean;
}

export interface MannWhitneyUResult {
  readonly uStat: number;
  readonly uSite: number;
  readonly uBackground: number;
  readonly zScore: number;
  readonly pValueTwoSided: number;
  readonly pValueOneSidedSiteGreater: number;
  readonly rejectNullTwoSided: boolean;
}

export interface BackgroundVsSiteResult {
  readonly parameterLabel: string;
  readonly unit: string;
  readonly alpha: number;
  readonly zeroSubstitutionProhibited: true;
  readonly backgroundSummary: GroupBoxSummary;
  readonly siteSummary: GroupBoxSummary;
  readonly allGroups: readonly GroupBoxSummary[];
  readonly backgroundCensoredPct: number;
  readonly siteCensoredPct: number;
  readonly combinedCensoredPct: number;
  readonly recommendedPrimaryTest: 'welch_t' | 'mann_whitney_u';
  readonly welch: WelchTTestResult;
  readonly anova: OneWayAnovaResult;
  readonly mannWhitney: MannWhitneyUResult;
  readonly siteSignificantlyAboveBackground: boolean;
  readonly warnings: readonly string[];
  readonly conclusionPtBr: string;
}

interface NormalizedPoint {
  readonly effectiveValue: number;
  readonly censored: boolean;
  readonly rankOrderValue: number;
}

function normalizeGroupSamples(
  groupId: string,
  label: string,
  samples: readonly HypothesisDatumInput[],
): {
  readonly summary: GroupBoxSummary;
  readonly points: readonly NormalizedPoint[];
} {
  if (samples.length < 2) {
    throw new DecisionAnalyticsError(
      'INSUFFICIENT_SAMPLE_SIZE',
      groupId,
      `Group "${label}" requires at least 2 observations for hypothesis testing (received ${samples.length}).`,
    );
  }

  const points: NormalizedPoint[] = [];
  let nCensored = 0;

  for (let i = 0; i < samples.length; i += 1) {
    const item = samples[i];
    if (item === undefined) continue;
    if (typeof item === 'number') {
      assertFiniteNumber(item, `${groupId}[${i}]`);
      points.push({ effectiveValue: item, censored: false, rankOrderValue: item });
    } else {
      const isCens = item.belowDetectionLimit === true;
      if (isCens) {
        const limit = item.loq ?? item.value;
        if (!Number.isFinite(limit) || limit <= 0) {
          throw new DecisionAnalyticsError(
            'PROHIBITED_ZERO_CENSORED_LIMIT',
            `${groupId}[${i}]`,
            `Censored (<LQ) observation in "${groupId}" requires a strictly positive LOQ (> 0); zero substitution is prohibited.`,
          );
        }
        nCensored += 1;
        // Gehan / USEPA non-zero convention: <LQ ranks slightly below an exact detection at LQ, never as 0.
        points.push({
          effectiveValue: limit,
          censored: true,
          rankOrderValue: limit * (1 - 1e-7),
        });
      } else {
        assertFiniteNumber(item.value, `${groupId}[${i}].value`);
        points.push({
          effectiveValue: item.value,
          censored: false,
          rankOrderValue: item.value,
        });
      }
    }
  }

  const nTotal = points.length;
  const nDetected = nTotal - nCensored;
  const censoredPct = roundTo((nCensored / nTotal) * 100, 2);

  // If partially censored with >=2 detections, use Kaplan-Meier mean/SD rather than naive limit substitution
  let mean = 0;
  let stdDev = 0;
  const rawVals = points.map((p) => p.effectiveValue);
  const sortedVals = sortAscending(rawVals);

  if (nCensored > 0 && nDetected >= 2) {
    const km = computeKaplanMeierCensoredStats(
      points.map((p) =>
        p.censored
          ? { value: p.effectiveValue, censored: true, detectionLimit: p.effectiveValue }
          : { value: p.effectiveValue, censored: false },
      ),
    );
    if (km.mean !== null && km.stdDev !== null) {
      mean = km.mean;
      stdDev = km.stdDev;
    } else {
      for (const v of sortedVals) mean += v;
      mean /= nTotal;
      let sq = 0;
      for (const v of sortedVals) sq += (v - mean) * (v - mean);
      stdDev = Math.sqrt(sq / (nTotal - 1));
    }
  } else {
    for (const v of sortedVals) mean += v;
    mean /= nTotal;
    let sq = 0;
    for (const v of sortedVals) sq += (v - mean) * (v - mean);
    stdDev = Math.sqrt(sq / (nTotal - 1));
  }

  return {
    summary: {
      groupId,
      label,
      nTotal,
      nDetected,
      nCensored,
      censoredPct,
      min: roundTo(sortedVals[0] ?? 0, 6),
      q25: roundTo(quantileSorted(sortedVals, 0.25), 6),
      median: roundTo(quantileSorted(sortedVals, 0.5), 6),
      mean: roundTo(mean, 6),
      stdDev: roundTo(stdDev, 6),
      q75: roundTo(quantileSorted(sortedVals, 0.75), 6),
      max: roundTo(sortedVals[sortedVals.length - 1] ?? 0, 6),
      effectiveValues: rawVals.map((v) => roundTo(v, 6)),
      censoredFlags: points.map((p) => p.censored),
    },
    points,
  };
}

export function compareBackgroundVsSite(input: BackgroundVsSiteInput): BackgroundVsSiteResult {
  const alpha = input.alpha ?? 0.05;
  assertFiniteNumber(alpha, 'alpha');
  if (alpha <= 0 || alpha >= 1) {
    throw new DecisionAnalyticsError(
      'INVALID_ALPHA_LEVEL',
      'alpha',
      `Significance level alpha must lie strictly in (0, 1) (received ${String(alpha)}).`,
    );
  }

  const parameterLabel = input.parameterLabel ?? 'Concentração Analítica';
  const unit = input.unit ?? 'ug/L';

  const bgNorm = normalizeGroupSamples('background', 'Background Natural', input.background);
  const siteNorm = normalizeGroupSamples('site', 'Área Investigada', input.site);

  const extraGroups = (input.additionalGroups ?? []).map((g) =>
    normalizeGroupSamples(g.groupId, g.label, g.samples),
  );
  const allGroupBundles = [bgNorm, siteNorm, ...extraGroups];
  const allGroups = allGroupBundles.map((b) => b.summary);

  let totalObs = 0;
  let totalCens = 0;
  for (const g of allGroups) {
    totalObs += g.nTotal;
    totalCens += g.nCensored;
  }
  const combinedCensoredPct = roundTo((totalCens / Math.max(1, totalObs)) * 100, 2);

  const warnings: string[] = [];
  const maxGroupCensPct = Math.max(bgNorm.summary.censoredPct, siteNorm.summary.censoredPct);
  const recommendedPrimaryTest: 'welch_t' | 'mann_whitney_u' =
    maxGroupCensPct > 15 ? 'mann_whitney_u' : 'welch_t';

  if (totalCens > 0) {
    warnings.push(
      `CENSORED_LQ_PRESENT: Proporção <LQ detectada (Background ${bgNorm.summary.censoredPct.toFixed(1)}%, Área Investigada ${siteNorm.summary.censoredPct.toFixed(1)}%); zero substituição por zero aplicada.`,
    );
  }
  if (maxGroupCensPct > 15) {
    warnings.push(
      `HIGH_CENSORING_USE_MANN_WHITNEY: Censura acima de 15% em pelo menos um grupo; priorizar o teste não-paramétrico de Mann-Whitney U (USEPA Unified Guidance).`,
    );
  }
  if (siteNorm.summary.nDetected === 0) {
    warnings.push(
      `INSUFFICIENT_ANALYTICAL_SENSITIVITY_SITE_ALL_CENSORED: Área Investigada possui 0 detecções acima do LQ (teto < ${siteNorm.summary.max} ${unit}); sensibilidade analítica insuficiente para comprovar elevação frente ao Background.`,
    );
  }

  // 1. Welch's two-sample t-test (Site - Background)
  const nSite = siteNorm.summary.nTotal;
  const nBg = bgNorm.summary.nTotal;
  const meanDiff = siteNorm.summary.mean - bgNorm.summary.mean;
  const vSite = (siteNorm.summary.stdDev * siteNorm.summary.stdDev) / nSite;
  const vBg = (bgNorm.summary.stdDev * bgNorm.summary.stdDev) / nBg;
  const seWelch = Math.sqrt(vSite + vBg);

  let tStat = 0;
  let dfWelch = Math.max(1, nSite + nBg - 2);
  let pWelchTwo = 1;
  let pWelchGreater = 0.5;

  if (seWelch > 0) {
    tStat = meanDiff / seWelch;
    const denomDf =
      (vSite * vSite) / Math.max(1, nSite - 1) + (vBg * vBg) / Math.max(1, nBg - 1);
    dfWelch = denomDf > 0 ? ((vSite + vBg) * (vSite + vBg)) / denomDf : nSite + nBg - 2;
    pWelchTwo = studentTTwoSidedPValue(Math.abs(tStat), dfWelch);
    pWelchGreater = tStat >= 0 ? 0.5 * pWelchTwo : 1 - 0.5 * pWelchTwo;
  } else if (Math.abs(meanDiff) > 1e-12) {
    tStat = Math.sign(meanDiff) * 1e9;
    pWelchTwo = 0;
    pWelchGreater = meanDiff > 0 ? 0 : 1;
  }

  const welch: WelchTTestResult = {
    meanDifferenceSiteMinusBg: roundTo(meanDiff, 6),
    tStat: roundTo(tStat, 6),
    df: roundTo(dfWelch, 4),
    pValueApprox: roundTo(pWelchTwo, 6),
    pValueOneSidedSiteGreater: roundTo(pWelchGreater, 6),
    rejectNullTwoSided: pWelchTwo < alpha,
  };

  // 2. One-Way ANOVA across >= 2 groups
  const kGroups = allGroupBundles.length;
  let grandSum = 0;
  let grandN = 0;
  for (const b of allGroupBundles) {
    for (const pt of b.points) {
      grandSum += pt.effectiveValue;
      grandN += 1;
    }
  }
  const grandMean = grandSum / Math.max(1, grandN);

  let ssBetween = 0;
  let ssWithin = 0;
  for (const b of allGroupBundles) {
    let gSum = 0;
    for (const pt of b.points) gSum += pt.effectiveValue;
    const gMean = gSum / b.points.length;
    ssBetween += b.points.length * (gMean - grandMean) * (gMean - grandMean);
    for (const pt of b.points) {
      const d = pt.effectiveValue - gMean;
      ssWithin += d * d;
    }
  }

  const dfBetween = Math.max(1, kGroups - 1);
  const dfWithin = Math.max(1, grandN - kGroups);
  const msBetween = ssBetween / dfBetween;
  const msWithin = ssWithin / dfWithin;
  let fStat = 0;
  let pAnova = 1;
  if (msWithin > 0) {
    fStat = msBetween / msWithin;
    pAnova = fisherFUpperTailPValue(fStat, dfBetween, dfWithin);
  } else if (msBetween > 1e-12) {
    fStat = 1e9;
    pAnova = 0;
  }

  const anova: OneWayAnovaResult = {
    groupCount: kGroups,
    dfBetween,
    dfWithin,
    ssBetween: roundTo(ssBetween, 6),
    ssWithin: roundTo(ssWithin, 6),
    msBetween: roundTo(msBetween, 6),
    msWithin: roundTo(msWithin, 6),
    fStat: roundTo(fStat, 6),
    pValue: roundTo(pAnova, 6),
    rejectNull: pAnova < alpha,
  };

  // 3. Non-parametric Mann-Whitney U with exact Gehan (1965) pairwise comparison for <LQ censored data:
  // (x_i, cens_x) beats (y_j, cens_y) ONLY when !cens_x && (!cens_y ? x_i > y_j : x_i >= y_j);
  // ties otherwise (except symmetric).
  const gehanBeats = (
    a: { readonly val: number; readonly censored: boolean },
    b: { readonly val: number; readonly censored: boolean },
  ): boolean => {
    if (a.censored) return false;
    if (!b.censored) return a.val > b.val + 1e-12;
    return a.val >= b.val - 1e-12;
  };

  const pooled: {
    readonly isSite: boolean;
    readonly val: number;
    readonly censored: boolean;
  }[] = [];
  for (const pt of siteNorm.points) {
    pooled.push({ isSite: true, val: pt.effectiveValue, censored: pt.censored });
  }
  for (const pt of bgNorm.points) {
    pooled.push({ isSite: false, val: pt.effectiveValue, censored: pt.censored });
  }
  const nPooled = pooled.length;

  let uSite = 0;
  for (const sPt of siteNorm.points) {
    const sItem = { val: sPt.effectiveValue, censored: sPt.censored };
    for (const bPt of bgNorm.points) {
      const bItem = { val: bPt.effectiveValue, censored: bPt.censored };
      if (gehanBeats(sItem, bItem)) {
        uSite += 1;
      } else if (!gehanBeats(bItem, sItem)) {
        uSite += 0.5;
      }
    }
  }

  let gehanScoreSqSum = 0;
  for (let p = 0; p < nPooled; p += 1) {
    const pItem = pooled[p];
    if (pItem === undefined) continue;
    let hScore = 0;
    for (let q = 0; q < nPooled; q += 1) {
      if (p === q) continue;
      const qItem = pooled[q];
      if (qItem === undefined) continue;
      if (gehanBeats(pItem, qItem)) {
        hScore += 1;
      } else if (gehanBeats(qItem, pItem)) {
        hScore -= 1;
      }
    }
    gehanScoreSqSum += hScore * hScore;
  }

  const uBackground = nSite * nBg - uSite;
  const uStat = Math.min(uSite, uBackground);
  const muU = (nSite * nBg) / 2;
  const varU =
    (0.25 * nSite * nBg * gehanScoreSqSum) / Math.max(1, nPooled * (nPooled - 1));

  let zScore = 0;
  let pMwTwo = 1;
  let pMwGreater = 0.5;
  if (varU > 0) {
    const diff = uSite - muU;
    const ccDiff =
      diff > 0 ? Math.max(0, diff - 0.5) : diff < 0 ? Math.min(0, diff + 0.5) : 0;
    zScore = ccDiff / Math.sqrt(varU);
    pMwTwo = clamp(2 * (1 - standardNormalCdf(Math.abs(zScore))), 0, 1);
    pMwGreater = clamp(1 - standardNormalCdf(zScore), 0, 1);
  }

  const mannWhitney: MannWhitneyUResult = {
    uStat: roundTo(uStat, 4),
    uSite: roundTo(uSite, 4),
    uBackground: roundTo(uBackground, 4),
    zScore: roundTo(zScore, 6),
    pValueTwoSided: roundTo(pMwTwo, 6),
    pValueOneSidedSiteGreater: roundTo(pMwGreater, 6),
    rejectNullTwoSided: pMwTwo < alpha,
  };

  const primaryRejected =
    recommendedPrimaryTest === 'mann_whitney_u'
      ? mannWhitney.rejectNullTwoSided
      : welch.rejectNullTwoSided;
  const siteHasDetections = siteNorm.summary.nDetected > 0;
  const siteSignificantlyAboveBackground =
    siteHasDetections &&
    primaryRejected &&
    (recommendedPrimaryTest === 'mann_whitney_u' ? uSite > muU : meanDiff > 0);

  const conclusionPtBr = !siteHasDetections
    ? `Sensibilidade analítica insuficiente na Área Investigada (100% <LQ, 0 detecções); impossível atestar elevação estatística frente ao Background.`
    : siteSignificantlyAboveBackground
      ? `Área Investigada apresenta elevação estatisticamente significativa acima do Background (alfa = ${alpha}, teste primário: ${recommendedPrimaryTest === 'mann_whitney_u' ? 'Mann-Whitney U' : 't de Welch'}).`
      : `Sem evidência estatística suficiente de elevação da Área Investigada frente ao Background em alfa = ${alpha} (teste primário: ${recommendedPrimaryTest === 'mann_whitney_u' ? 'Mann-Whitney U' : 't de Welch'}).`;

  return {
    parameterLabel,
    unit,
    alpha,
    zeroSubstitutionProhibited: true,
    backgroundSummary: bgNorm.summary,
    siteSummary: siteNorm.summary,
    allGroups,
    backgroundCensoredPct: bgNorm.summary.censoredPct,
    siteCensoredPct: siteNorm.summary.censoredPct,
    combinedCensoredPct,
    recommendedPrimaryTest,
    welch,
    anova,
    mannWhitney,
    siteSignificantlyAboveBackground,
    warnings,
    conclusionPtBr,
  };
}

// ===========================================================================
// 6. EXPORT SERIALIZERS (CSV RFC 4180 + OWASP FORMULA GUARD + CANONICAL JSON)
// ===========================================================================

const CSV_FORMULA_PREFIX_RE = /^(?:[\t\r]|\s*[=+\-@])/;

function escapeCsvCell(raw: string | number | boolean | null | undefined): string {
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? String(raw) : '';
  }
  if (typeof raw === 'boolean') {
    return raw ? 'true' : 'false';
  }
  let text = raw;
  if (CSV_FORMULA_PREFIX_RE.test(text)) {
    text = `'${text}`;
  }
  if (text.includes(',') || text.includes('"') || text.includes('\n') || text.includes('\r')) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function serializeRowsToCsv(
  headers: readonly string[],
  rows: readonly (readonly (string | number | boolean | null | undefined)[])[],
): string {
  const lines: string[] = [headers.map((h) => escapeCsvCell(h)).join(',')];
  for (const row of rows) {
    lines.push(row.map((cell) => escapeCsvCell(cell)).join(','));
  }
  return lines.join('\n');
}
