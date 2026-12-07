// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-022).

/**
 * Rigorous statistical engine for left-censored environmental monitoring data (<LD / <LQ).
 *
 * Implements standard nonparametric, regression-based, maximum-likelihood, and seasonal
 * trend methods without silent zero substitution:
 * - Inverted Kaplan-Meier ECDF for left-censored data with multiple detection limits
 *   (Kaplan & Meier, 1958; Helsel, 2012, Ch. 6; USEPA ProUCL 5.1)
 * - Robust Log-Normal Regression on Order Statistics (ROS) with Hirsch-Stedinger (1987)
 *   plotting positions (Blom / Weibull) for single or multiple detection limits
 *   (Helsel & Cohn, 1988; Helsel, 2012, Ch. 6; USEPA Unified Guidance, 2009)
 * - Log-Normal Maximum Likelihood Estimation (MLE) via exact truncated-normal EM
 *   with Laplace continued-fraction Mills ratio (Helsel, 2012; USEPA, 2009)
 * - Seasonal Mann-Kendall test & Seasonal Akritas-Theil-Sen slope estimator
 *   (Hirsch, Slack & Smith, 1982; Sen, 1968; Gilbert, 1987; Helsel, 2012, Ch. 12)
 */

const INV_SQRT_2PI = 1 / Math.sqrt(2 * Math.PI);
const Z_95 = 1.6448536269514722;
const DEFAULT_SEASONAL_ALPHA = 0.05;
const EM_MAX_ITERATIONS = 500;
const EM_CONVERGENCE_TOL = 1e-10;
const FLOAT_TIE_EPS = 1e-12;

// Abramowitz & Stegun (1964) Eq. 7.1.26 constants for erfc
const ERFC_P = 0.3275911;
const ERFC_A1 = 0.254829592;
const ERFC_A2 = -0.284496736;
const ERFC_A3 = 1.421413741;
const ERFC_A4 = -1.453152027;
const ERFC_A5 = 1.061405429;

// Acklam (2003) rational minimax constants for inverse standard normal CDF
const ACKLAM_P_LOW = 0.02425;
const ACKLAM_P_HIGH = 1 - ACKLAM_P_LOW;
const ACKLAM_A1 = -3.969683028665376e1;
const ACKLAM_A2 = 2.209460984245205e2;
const ACKLAM_A3 = -2.759285104469687e2;
const ACKLAM_A4 = 1.38357751867269e2;
const ACKLAM_A5 = -3.066479806614716e1;
const ACKLAM_A6 = 2.506628277459239;
const ACKLAM_B1 = -5.447609879822406e1;
const ACKLAM_B2 = 1.615858368580409e2;
const ACKLAM_B3 = -1.556989798598866e2;
const ACKLAM_B4 = 6.680131188771972e1;
const ACKLAM_B5 = -1.328068155288572e1;
const ACKLAM_C1 = -7.784894002430293e-3;
const ACKLAM_C2 = -3.223964580411365e-1;
const ACKLAM_C3 = -2.400758277161838;
const ACKLAM_C4 = -2.549732539343734;
const ACKLAM_C5 = 4.374664141464968;
const ACKLAM_C6 = 2.938163982698783;
const ACKLAM_D1 = 7.784695709041462e-3;
const ACKLAM_D2 = 3.224671290700398e-1;
const ACKLAM_D3 = 2.445134137142996;
const ACKLAM_D4 = 3.754408661907416;

// Exact one-sided 95% Student-t critical values for df = 1..10
const STUDENT_T_95_TABLE: Readonly<Record<number, number>> = {
  1: Math.tan(0.45 * Math.PI),
  2: Math.sqrt((2 * 0.81) / 0.19),
  3: 2.3533634348,
  4: 2.1318467863,
  5: 2.0150483733,
  6: 1.9431802805,
  7: 1.8945786051,
  8: 1.8595480375,
  9: 1.8331129327,
  10: 1.8124611228,
};

export type CensoredStatsErrorCode =
  | 'CENSORED_EMPTY_DATASET'
  | 'CENSORED_NON_FINITE_VALUE'
  | 'CENSORED_NON_POSITIVE_DETECTION_LIMIT'
  | 'CENSORED_NEGATIVE_DETECTED_VALUE'
  | 'CENSORED_LOG_NON_POSITIVE_DETECTED'
  | 'CENSORED_INVALID_SEASONAL_SERIES'
  | 'CENSORED_INVALID_CONFIDENCE_LEVEL';

export class CensoredStatisticsError extends Error {
  readonly code: CensoredStatsErrorCode;
  readonly field: string;

  constructor(code: CensoredStatsErrorCode, field: string, message: string) {
    super(`[${code}] ${field}: ${message}`);
    this.name = 'CensoredStatisticsError';
    this.code = code;
    this.field = field;
  }
}

export interface CensoredDatum {
  readonly value: number;
  readonly censored: boolean;
  readonly detectionLimit?: number;
}

export type CensoredEstimationMethod =
  | 'kaplan-meier'
  | 'ros-lognormal'
  | 'mle-lognormal'
  | 'uncensored-exact'
  | 'insufficient-data';

export interface CensoredSummaryStats {
  readonly method: CensoredEstimationMethod;
  readonly nTotal: number;
  readonly nDetected: number;
  readonly nCensored: number;
  readonly censoredPct: number;
  readonly mean: number | null;
  readonly stdDev: number | null;
  readonly median: number | null;
  readonly p95: number | null;
  readonly ucl95: number | null;
  readonly warnings: readonly string[];
  readonly imputedValues?: readonly number[];
  readonly logMean?: number | null;
  readonly logStdDev?: number | null;
  readonly converged?: boolean;
  readonly zeroSubstitutionProhibited: true;
}

export interface RosOptions {
  readonly plottingPosition?: 'blom' | 'weibull';
}

export interface MleOptions {
  readonly maxIterations?: number;
  readonly tolerance?: number;
}

export interface CensoredMethodRecommendation {
  readonly recommendedMethod: CensoredEstimationMethod;
  readonly rationale: string;
  readonly nTotal: number;
  readonly nDetected: number;
  readonly nCensored: number;
  readonly censoredPct: number;
  readonly sufficientForEstimation: boolean;
  readonly maxDetectionLimit: number | null;
  readonly maxDetectedValue: number | null;
  readonly warnings: readonly string[];
  readonly summary: CensoredSummaryStats;
}

export interface SeasonalObservation {
  readonly time: number;
  readonly season: string | number;
  readonly value: number;
  readonly censored?: boolean;
  readonly detectionLimit?: number;
}

export interface SeasonalTrendOptions {
  readonly alpha?: number;
}

export type TrendDirection = 'increasing' | 'decreasing' | 'stable';

export interface SeasonBreakdown {
  readonly season: string;
  readonly nObservations: number;
  readonly nCensored: number;
  readonly scoreS: number;
  readonly varianceS: number;
  readonly pairwiseCount: number;
}

export interface SeasonalTrendResult {
  readonly sSeasonal: number;
  readonly varianceTotal: number;
  readonly zSeasonal: number;
  readonly pValueTwoSided: number;
  readonly alpha: number;
  readonly direction: TrendDirection;
  readonly senSlope: number | null;
  readonly senIntercept: number | null;
  readonly seasonCount: number;
  readonly totalObservations: number;
  readonly totalPairs: number;
  readonly censoredCount: number;
  readonly seasonBreakdowns: readonly SeasonBreakdown[];
  readonly warnings: readonly string[];
}

// ---------------------------------------------------------------------------
// Numerical Special Functions
// ---------------------------------------------------------------------------

function normalPdf(z: number): number {
  return INV_SQRT_2PI * Math.exp(-0.5 * z * z);
}

function complementaryErrorFunction(x: number): number {
  const absX = Math.abs(x);
  const t = 1 / (1 + ERFC_P * absX);
  const poly =
    ((((ERFC_A5 * t + ERFC_A4) * t + ERFC_A3) * t + ERFC_A2) * t + ERFC_A1) * t;
  const approx = poly * Math.exp(-absX * absX);
  return x >= 0 ? approx : 2 - approx;
}

function normalCdf(z: number): number {
  if (z >= 0) {
    return 1 - 0.5 * complementaryErrorFunction(z / Math.SQRT2);
  }
  return 0.5 * complementaryErrorFunction(-z / Math.SQRT2);
}

function normalQuantile(p: number): number {
  if (!Number.isFinite(p) || p <= 0 || p >= 1) {
    throw new CensoredStatisticsError(
      'CENSORED_INVALID_CONFIDENCE_LEVEL',
      'probability',
      `Normal quantile probability must lie strictly in (0, 1); received ${String(p)}.`,
    );
  }

  if (p < ACKLAM_P_LOW) {
    const q = Math.sqrt(-2 * Math.log(p));
    const num =
      (((((ACKLAM_C1 * q + ACKLAM_C2) * q + ACKLAM_C3) * q + ACKLAM_C4) * q + ACKLAM_C5) * q +
        ACKLAM_C6);
    const den =
      (((ACKLAM_D1 * q + ACKLAM_D2) * q + ACKLAM_D3) * q + ACKLAM_D4) * q + 1;
    return num / den;
  }

  if (p <= ACKLAM_P_HIGH) {
    const q = p - 0.5;
    const r = q * q;
    const num =
      (((((ACKLAM_A1 * r + ACKLAM_A2) * r + ACKLAM_A3) * r + ACKLAM_A4) * r + ACKLAM_A5) * r +
        ACKLAM_A6) *
      q;
    const den =
      ((((ACKLAM_B1 * r + ACKLAM_B2) * r + ACKLAM_B3) * r + ACKLAM_B4) * r + ACKLAM_B5) * r + 1;
    return num / den;
  }

  const q = Math.sqrt(-2 * Math.log(1 - p));
  const num =
    (((((ACKLAM_C1 * q + ACKLAM_C2) * q + ACKLAM_C3) * q + ACKLAM_C4) * q + ACKLAM_C5) * q +
      ACKLAM_C6);
  const den =
    (((ACKLAM_D1 * q + ACKLAM_D2) * q + ACKLAM_D3) * q + ACKLAM_D4) * q + 1;
  return -num / den;
}

/**
 * One-sided 95% Student-t critical value t_{0.95, df} via exact small-df table
 * and 4th-order Cornish-Fisher expansion for df > 10 (Abramowitz & Stegun 26.7.5).
 */
function studentTQuantile95(df: number): number {
  const roundedDf = Math.max(1, Math.floor(df));
  const exact = STUDENT_T_95_TABLE[roundedDf];
  if (exact !== undefined) {
    return exact;
  }

  const z = Z_95;
  const z2 = z * z;
  const z3 = z2 * z;
  const z5 = z3 * z2;
  const z7 = z5 * z2;
  const z9 = z7 * z2;
  const g1 = (z3 + z) / 4;
  const g2 = (5 * z5 + 16 * z3 + 3 * z) / 96;
  const g3 = (3 * z7 + 19 * z5 + 17 * z3 - 15 * z) / 384;
  const g4 = (79 * z9 + 776 * z7 + 1482 * z5 - 1920 * z3 - 945 * z) / 92160;
  const inv = 1 / roundedDf;
  return z + inv * (g1 + inv * (g2 + inv * (g3 + inv * g4)));
}

/**
 * Numerically stable lower-tail inverse Mills ratio lambda(z) = phi(z) / Phi(z)
 * and truncated-normal variance factor v(z) = 1 - z*lambda(z) - lambda(z)^2.
 * Uses Laplace's continued fraction for z < -6 to avoid 0/0 underflow and cancellation.
 */
function lowerTailTruncatedNormalMoments(z: number): {
  readonly inverseMills: number;
  readonly varianceFactor: number;
} {
  if (z >= -6) {
    const cdf = normalCdf(z);
    if (cdf > 0) {
      const lambda = normalPdf(z) / cdf;
      const varianceFactor = Math.max(0, 1 - z * lambda - lambda * lambda);
      return { inverseMills: lambda, varianceFactor };
    }
  }

  // For z < -6, let x = -z > 6: Phi(-x)/phi(x) = 1 / (x + cf), so lambda = x + cf
  const x = -z;
  let cf = 0;
  for (let k = 24; k >= 1; k -= 1) {
    cf = k / (x + cf);
  }
  const lambda = x + cf;
  // 1 - (-x)(x + cf) - (x + cf)^2 = 1 - cf * (x + cf)
  const varianceFactor = Math.max(0, 1 - cf * lambda);
  return { inverseMills: lambda, varianceFactor };
}

// ---------------------------------------------------------------------------
// Input Validation & Empirical Quantile Helpers
// ---------------------------------------------------------------------------

interface ValidatedDataset {
  readonly nTotal: number;
  readonly detectedValues: readonly number[];
  readonly censoredLimits: readonly number[];
}

function validateCensoredDataset(
  data: readonly CensoredDatum[],
  requirePositiveDetected: boolean,
): ValidatedDataset {
  if (data.length === 0) {
    throw new CensoredStatisticsError(
      'CENSORED_EMPTY_DATASET',
      'data',
      'Dataset must contain at least one observation.',
    );
  }

  const detectedValues: number[] = [];
  const censoredLimits: number[] = [];

  for (let i = 0; i < data.length; i += 1) {
    const datum = data[i];
    if (datum === undefined) {
      continue;
    }

    if (!Number.isFinite(datum.value)) {
      throw new CensoredStatisticsError(
        'CENSORED_NON_FINITE_VALUE',
        `data[${i}].value`,
        `Observation value must be finite; received ${String(datum.value)}.`,
      );
    }

    if (datum.detectionLimit !== undefined) {
      if (!Number.isFinite(datum.detectionLimit)) {
        throw new CensoredStatisticsError(
          'CENSORED_NON_FINITE_VALUE',
          `data[${i}].detectionLimit`,
          `Detection limit must be finite; received ${String(datum.detectionLimit)}.`,
        );
      }
      if (datum.detectionLimit <= 0) {
        throw new CensoredStatisticsError(
          'CENSORED_NON_POSITIVE_DETECTION_LIMIT',
          `data[${i}].detectionLimit`,
          `Detection limit (<LD/<LQ) must be strictly positive (> 0); received ${String(datum.detectionLimit)}.`,
        );
      }
    }

    if (datum.censored) {
      const effectiveLimit = datum.detectionLimit ?? datum.value;
      if (!Number.isFinite(effectiveLimit) || effectiveLimit <= 0) {
        throw new CensoredStatisticsError(
          'CENSORED_NON_POSITIVE_DETECTION_LIMIT',
          `data[${i}]`,
          `Left-censored observation (<LD/<LQ) requires a strictly positive detection limit (> 0); received ${String(effectiveLimit)}. Zero substitution is prohibited.`,
        );
      }
      if (datum.value < 0) {
        throw new CensoredStatisticsError(
          'CENSORED_NON_POSITIVE_DETECTION_LIMIT',
          `data[${i}].value`,
          `Left-censored observation cannot carry a negative value (${String(datum.value)}).`,
        );
      }
      censoredLimits.push(effectiveLimit);
    } else {
      if (datum.value < 0) {
        throw new CensoredStatisticsError(
          'CENSORED_NEGATIVE_DETECTED_VALUE',
          `data[${i}].value`,
          `Detected environmental concentration cannot be negative; received ${String(datum.value)}.`,
        );
      }
      if (requirePositiveDetected && datum.value <= 0) {
        throw new CensoredStatisticsError(
          'CENSORED_LOG_NON_POSITIVE_DETECTED',
          `data[${i}].value`,
          `Log-normal estimation requires strictly positive detected values (> 0); received ${String(datum.value)}.`,
        );
      }
      detectedValues.push(datum.value);
    }
  }

  return {
    nTotal: data.length,
    detectedValues,
    censoredLimits,
  };
}

function sortAscending(values: readonly number[]): number[] {
  return [...values].sort((a, b) => a - b);
}

/**
 * Hyndman-Fan Type 7 linear interpolation quantile on a non-empty ascending array.
 */
function empiricalQuantileSorted(sorted: readonly number[], q: number): number {
  const n = sorted.length;
  const first = sorted[0];
  const last = sorted[n - 1];
  if (first === undefined || last === undefined) {
    return 0;
  }
  if (n === 1 || q <= 0) {
    return first;
  }
  if (q >= 1) {
    return last;
  }
  const pos = q * (n - 1);
  const lowerIdx = Math.floor(pos);
  const upperIdx = Math.ceil(pos);
  const lowerVal = sorted[lowerIdx] ?? first;
  const upperVal = sorted[upperIdx] ?? last;
  const weight = pos - lowerIdx;
  return lowerVal + weight * (upperVal - lowerVal);
}

function computeUncensoredSampleStats(
  values: readonly number[],
  method: CensoredEstimationMethod,
  warnings: readonly string[],
  extra?: {
    readonly imputedValues?: readonly number[];
    readonly logMean?: number | null;
    readonly logStdDev?: number | null;
  },
): CensoredSummaryStats {
  const n = values.length;
  const sorted = sortAscending(values);
  let sum = 0;
  for (const v of sorted) {
    sum += v;
  }
  const mean = sum / n;

  let sumSq = 0;
  for (const v of sorted) {
    const diff = v - mean;
    sumSq += diff * diff;
  }
  const stdDev = n > 1 ? Math.sqrt(sumSq / (n - 1)) : 0;
  const median = empiricalQuantileSorted(sorted, 0.5);
  const p95 = empiricalQuantileSorted(sorted, 0.95);
  const ucl95 = n > 1 ? mean + studentTQuantile95(n - 1) * (stdDev / Math.sqrt(n)) : null;

  const base: CensoredSummaryStats = {
    method,
    nTotal: n,
    nDetected: n,
    nCensored: 0,
    censoredPct: 0,
    mean,
    stdDev,
    median,
    p95,
    ucl95,
    warnings,
    zeroSubstitutionProhibited: true,
    ...(extra?.imputedValues !== undefined ? { imputedValues: extra.imputedValues } : {}),
    ...(extra?.logMean !== undefined ? { logMean: extra.logMean } : {}),
    ...(extra?.logStdDev !== undefined ? { logStdDev: extra.logStdDev } : {}),
  };
  return base;
}

// ---------------------------------------------------------------------------
// 1. Inverted Kaplan-Meier for Left-Censored Data (Multiple Detection Limits)
// ---------------------------------------------------------------------------

/**
 * Computes nonparametric summary statistics for left-censored data (<LD/<LQ) using
 * the inverted Kaplan-Meier product-limit ECDF (Kaplan & Meier, 1958; Helsel, 2012, Ch. 6).
 *
 * Supports arbitrary multiple detection limits and ties without zero substitution.
 * Applies Efron's tail completion at the minimum observation when the lowest datum is
 * left-censored, and emits explicit diagnostics whenever censoring exceeds 50%.
 */
export function computeKaplanMeierCensoredStats(
  data: readonly CensoredDatum[],
): CensoredSummaryStats {
  const { nTotal, detectedValues, censoredLimits } = validateCensoredDataset(data, false);
  const nDetected = detectedValues.length;
  const nCensored = censoredLimits.length;
  const censoredPct = (nCensored / nTotal) * 100;
  const warnings: string[] = [];

  if (censoredPct > 50) {
    warnings.push(
      `KM_HIGH_CENSORING_OVER_50_PCT: Censored proportion (${censoredPct.toFixed(1)}%) exceeds 50%; Kaplan-Meier tail estimates may be biased and ROS or MLE should be considered (Helsel, 2012).`,
    );
  }

  if (nDetected === 0) {
    warnings.push(
      'KM_ALL_CENSORED: All observations are left-censored; nonparametric location and dispersion cannot be estimated without prohibited zero substitution.',
    );
    return {
      method: 'kaplan-meier',
      nTotal,
      nDetected,
      nCensored,
      censoredPct,
      mean: null,
      stdDev: null,
      median: null,
      p95: null,
      ucl95: null,
      warnings,
      zeroSubstitutionProhibited: true,
    };
  }

  const sortedDetected = sortAscending(detectedValues);
  const sortedCensored = sortAscending(censoredLimits);

  // Aggregate unique detected levels in ascending order u_0 < u_1 < ... < u_{k-1}
  const uniqueDetected: { value: number; count: number }[] = [];
  for (const val of sortedDetected) {
    const prev = uniqueDetected[uniqueDetected.length - 1];
    if (prev !== undefined && prev.value === val) {
      prev.count += 1;
    } else {
      uniqueDetected.push({ value: val, count: 1 });
    }
  }

  const k = uniqueDetected.length;
  const minDetectedEntry = uniqueDetected[0];
  const maxDetectedEntry = uniqueDetected[k - 1];
  if (minDetectedEntry === undefined || maxDetectedEntry === undefined) {
    throw new CensoredStatisticsError(
      'CENSORED_EMPTY_DATASET',
      'data',
      'No detected observations available after aggregation.',
    );
  }

  const maxCensoredLimit = sortedCensored[sortedCensored.length - 1];
  if (maxCensoredLimit !== undefined && maxCensoredLimit > maxDetectedEntry.value) {
    warnings.push(
      `KM_CENSORED_ABOVE_MAX_DETECTED: Maximum detection limit (${maxCensoredLimit}) exceeds maximum detected concentration (${maxDetectedEntry.value}); upper-tail censoring provides no ordering constraint.`,
    );
  }

  // Direct reverse product-limit ECDF F[0..k], where F[k] = 1 and F[idx] = F(u_idx-)
  const ecdf = new Array<number>(k + 1).fill(0);
  ecdf[k] = 1;
  const riskCounts = new Array<number>(k).fill(0);

  for (let idx = k - 1; idx >= 0; idx -= 1) {
    const entry = uniqueDetected[idx];
    const upperF = ecdf[idx + 1];
    if (entry === undefined || upperF === undefined) {
      continue;
    }

    let nDetAtOrBelow = 0;
    for (const v of sortedDetected) {
      if (v <= entry.value) {
        nDetAtOrBelow += 1;
      } else {
        break;
      }
    }

    let nCensAtOrBelow = 0;
    for (const dl of sortedCensored) {
      if (dl <= entry.value) {
        nCensAtOrBelow += 1;
      } else {
        break;
      }
    }

    const nAtRisk = nDetAtOrBelow + nCensAtOrBelow;
    riskCounts[idx] = nAtRisk;
    ecdf[idx] = nAtRisk > 0 ? upperF * (1 - entry.count / nAtRisk) : upperF;
  }

  const minCensoredLimit = sortedCensored[0];
  const xMin =
    minCensoredLimit !== undefined
      ? Math.min(minDetectedEntry.value, minCensoredLimit)
      : minDetectedEntry.value;

  const lowerTailMass = ecdf[0] ?? 0;
  if (lowerTailMass > FLOAT_TIE_EPS && minCensoredLimit !== undefined && minCensoredLimit < minDetectedEntry.value) {
    warnings.push(
      `KM_EFRON_TAIL_COMPLETION: Lowest observation is left-censored (<${minCensoredLimit}); remaining lower-tail probability (${(lowerTailMass * 100).toFixed(1)}%) was anchored at ${xMin} via Efron's convention rather than zero.`,
    );
  }

  // Discrete KM probability masses: {xMin -> F[0]} and {u_idx -> F[idx+1] - F[idx]}
  let mean = xMin * lowerTailMass;
  for (let idx = 0; idx < k; idx += 1) {
    const entry = uniqueDetected[idx];
    const fLow = ecdf[idx];
    const fHigh = ecdf[idx + 1];
    if (entry === undefined || fLow === undefined || fHigh === undefined) {
      continue;
    }
    const mass = fHigh - fLow;
    mean += entry.value * mass;
  }

  // Variance with Bessel factor n/(n-1) so uncensored KM matches exact sample stdDev
  let secondCentral = lowerTailMass * (xMin - mean) * (xMin - mean);
  for (let idx = 0; idx < k; idx += 1) {
    const entry = uniqueDetected[idx];
    const fLow = ecdf[idx];
    const fHigh = ecdf[idx + 1];
    if (entry === undefined || fLow === undefined || fHigh === undefined) {
      continue;
    }
    const mass = fHigh - fLow;
    const diff = entry.value - mean;
    secondCentral += mass * diff * diff;
  }
  const stdDev = nTotal > 1 ? Math.sqrt((nTotal / (nTotal - 1)) * Math.max(0, secondCentral)) : 0;

  // Greenwood standard error of the KM mean (Helsel, 2012, Ch. 6; USEPA ProUCL 5.1)
  const areas = new Array<number>(k).fill(0);
  areas[0] = lowerTailMass * (minDetectedEntry.value - xMin);
  for (let idx = 1; idx < k; idx += 1) {
    const prevArea = areas[idx - 1] ?? 0;
    const prevEntry = uniqueDetected[idx - 1];
    const currEntry = uniqueDetected[idx];
    const fLevel = ecdf[idx] ?? 0;
    if (prevEntry !== undefined && currEntry !== undefined) {
      areas[idx] = prevArea + fLevel * (currEntry.value - prevEntry.value);
    }
  }

  let greenwoodSum = 0;
  for (let idx = 0; idx < k; idx += 1) {
    const entry = uniqueDetected[idx];
    const nAtRisk = riskCounts[idx] ?? 0;
    const area = areas[idx] ?? 0;
    if (entry === undefined) {
      continue;
    }
    const remaining = nAtRisk - entry.count;
    if (nAtRisk > 0 && remaining > 0) {
      greenwoodSum += (entry.count / (nAtRisk * remaining)) * area * area;
    }
  }

  const seMean =
    nTotal > 1
      ? Math.sqrt((nTotal / (nTotal - 1)) * Math.max(0, greenwoodSum))
      : 0;
  const ucl95 = nTotal > 1 ? mean + studentTQuantile95(nTotal - 1) * seMean : null;

  // Nonparametric KM quantiles (median and P95)
  const extractKmQuantile = (q: number): number | null => {
    if (lowerTailMass >= q - FLOAT_TIE_EPS) {
      return null;
    }
    for (let idx = 0; idx < k; idx += 1) {
      const entry = uniqueDetected[idx];
      const fUpper = ecdf[idx + 1];
      if (entry === undefined || fUpper === undefined) {
        continue;
      }
      if (fUpper >= q - FLOAT_TIE_EPS) {
        if (Math.abs(fUpper - q) <= FLOAT_TIE_EPS && idx + 1 < k) {
          const nextEntry = uniqueDetected[idx + 1];
          if (nextEntry !== undefined) {
            return 0.5 * (entry.value + nextEntry.value);
          }
        }
        return entry.value;
      }
    }
    return maxDetectedEntry.value;
  };

  const median = extractKmQuantile(0.5);
  if (median === null) {
    warnings.push(
      `KM_MEDIAN_NOT_ESTIMABLE: Lower-tail censored probability (${(lowerTailMass * 100).toFixed(1)}%) reaches or exceeds 50%; nonparametric median lies below the lowest detected observation.`,
    );
  }

  const p95 = extractKmQuantile(0.95);
  if (p95 === null) {
    warnings.push(
      `KM_P95_NOT_ESTIMABLE: Lower-tail censored probability (${(lowerTailMass * 100).toFixed(1)}%) reaches or exceeds 95%.`,
    );
  }

  if (nDetected < 2) {
    warnings.push(
      `KM_LOW_DETECTION_COUNT: Only ${nDetected} detected observation present; dispersion and UCL95 have very limited precision.`,
    );
  }

  return {
    method: 'kaplan-meier',
    nTotal,
    nDetected,
    nCensored,
    censoredPct,
    mean,
    stdDev,
    median,
    p95,
    ucl95,
    warnings,
    zeroSubstitutionProhibited: true,
  };
}

// ---------------------------------------------------------------------------
// 2. Robust Log-Normal ROS (Regression on Order Statistics — Multiple DLs)
// ---------------------------------------------------------------------------

interface RosPlottingResult {
  readonly detectedPoints: readonly { readonly value: number; readonly probability: number }[];
  readonly censoredPoints: readonly { readonly limit: number; readonly probability: number }[];
}

/**
 * Computes Hirsch-Stedinger (1987) / Helsel & Cohn (1988) plotting positions supporting
 * arbitrary multiple detection limits, parameterized by Blom (a = 3/8) or Weibull (a = 0).
 */
function computeHirschStedingerPlottingPositions(
  sortedDetected: readonly number[],
  sortedCensored: readonly number[],
  plottingPosition: 'blom' | 'weibull',
): RosPlottingResult {
  const a = plottingPosition === 'blom' ? 0.375 : 0;

  // Distinct censoring thresholds T_0 < T_1 < ... < T_{m-1}
  const thresholds: { limit: number; count: number }[] = [];
  for (const dl of sortedCensored) {
    const prev = thresholds[thresholds.length - 1];
    if (prev !== undefined && prev.limit === dl) {
      prev.count += 1;
    } else {
      thresholds.push({ limit: dl, count: 1 });
    }
  }

  const m = thresholds.length;
  // Partition detected values into m + 1 bins relative to T_0 < ... < T_{m-1}
  const detectedBins: number[][] = Array.from({ length: m + 1 }, () => []);
  for (const val of sortedDetected) {
    let binIdx = 0;
    while (binIdx < m) {
      const threshold = thresholds[binIdx];
      if (threshold !== undefined && val >= threshold.limit) {
        binIdx += 1;
      } else {
        break;
      }
    }
    const targetBin = detectedBins[binIdx];
    if (targetBin !== undefined) {
      targetBin.push(val);
    }
  }

  // Exceedance probabilities pe[j] = P(X >= T_j) for j = 0..m-1, with pe[m] = 0
  const pe = new Array<number>(m + 1).fill(0);
  for (let j = m - 1; j >= 0; j -= 1) {
    const aboveBin = detectedBins[j + 1];
    const bAbove = aboveBin !== undefined ? aboveBin.length : 0;

    let belowCount = 0;
    for (let i = 0; i <= j; i += 1) {
      const detBin = detectedBins[i];
      const thresh = thresholds[i];
      belowCount += (detBin !== undefined ? detBin.length : 0) + (thresh !== undefined ? thresh.count : 0);
    }

    const peNext = pe[j + 1] ?? 0;
    const denom = bAbove + belowCount;
    pe[j] = denom > 0 ? peNext + (bAbove / denom) * (1 - peNext) : peNext;
  }

  const detectedPoints: { value: number; probability: number }[] = [];
  for (let b = 0; b <= m; b += 1) {
    const bin = detectedBins[b];
    if (bin === undefined || bin.length === 0) {
      continue;
    }
    const lowerProb = b === 0 ? 0 : 1 - (pe[b - 1] ?? 0);
    const upperProb = b === m ? 1 : 1 - (pe[b] ?? 0);
    const width = upperProb - lowerProb;
    const binLen = bin.length;

    for (let r = 0; r < binLen; r += 1) {
      const val = bin[r];
      if (val === undefined) {
        continue;
      }
      const frac = (r + 1 - a) / (binLen + 1 - 2 * a);
      const prob = Math.min(1 - 1e-12, Math.max(1e-12, lowerProb + frac * width));
      detectedPoints.push({ value: val, probability: prob });
    }
  }

  const censoredPoints: { limit: number; probability: number }[] = [];
  for (let j = 0; j < m; j += 1) {
    const thresh = thresholds[j];
    if (thresh === undefined) {
      continue;
    }
    const upperProb = 1 - (pe[j] ?? 0);
    const cCount = thresh.count;
    for (let c = 0; c < cCount; c += 1) {
      const frac = (c + 1 - a) / (cCount + 1 - 2 * a);
      const prob = Math.min(1 - 1e-12, Math.max(1e-12, frac * upperProb));
      censoredPoints.push({ limit: thresh.limit, probability: prob });
    }
  }

  return { detectedPoints, censoredPoints };
}

/**
 * Computes Robust Log-Normal Regression on Order Statistics (ROS) summary statistics
 * (Helsel & Cohn, 1988; Helsel, 2012, Ch. 6; USEPA Unified Guidance, 2009).
 *
 * Fits an OLS regression of ln(detected) against standard normal quantiles from
 * Hirsch-Stedinger (Blom/Weibull) plotting positions, imputes censored observations
 * strictly inside (0, detectionLimit] (never zero!), and combines actual detected
 * observations with imputed censored values for robust summary statistics.
 */
export function computeRosLogNormalStats(
  data: readonly CensoredDatum[],
  options?: RosOptions,
): CensoredSummaryStats {
  const { nTotal, detectedValues, censoredLimits } = validateCensoredDataset(data, true);
  const nDetected = detectedValues.length;
  const nCensored = censoredLimits.length;
  const censoredPct = (nCensored / nTotal) * 100;
  const plottingPosition = options?.plottingPosition ?? 'blom';
  const warnings: string[] = [];

  if (censoredPct > 80) {
    warnings.push(
      `ROS_HIGH_CENSORING_OVER_80_PCT: Censored proportion (${censoredPct.toFixed(1)}%) exceeds 80%; ROS log-normal extrapolation has high uncertainty (Helsel, 2012).`,
    );
  }

  if (nCensored === 0) {
    const logVals = detectedValues.map((v) => Math.log(v));
    let sumLog = 0;
    for (const lv of logVals) {
      sumLog += lv;
    }
    const logMean = sumLog / logVals.length;
    let sumSqLog = 0;
    for (const lv of logVals) {
      const d = lv - logMean;
      sumSqLog += d * d;
    }
    const logStdDev = logVals.length > 1 ? Math.sqrt(sumSqLog / (logVals.length - 1)) : 0;
    return computeUncensoredSampleStats(detectedValues, 'ros-lognormal', warnings, {
      imputedValues: [],
      logMean,
      logStdDev,
    });
  }

  if (nDetected < 2) {
    warnings.push(
      `ROS_INSUFFICIENT_DETECTIONS: Log-normal ROS requires at least 2 detected observations (found ${nDetected}); no artificial mean was fabricated.`,
    );
    return {
      method: 'ros-lognormal',
      nTotal,
      nDetected,
      nCensored,
      censoredPct,
      mean: null,
      stdDev: null,
      median: null,
      p95: null,
      ucl95: null,
      warnings,
      imputedValues: [],
      logMean: null,
      logStdDev: null,
      zeroSubstitutionProhibited: true,
    };
  }

  if (nDetected === 2) {
    warnings.push(
      'ROS_LOW_DETECTION_COUNT: Regression fit is based on only 2 detected observations (0 residual degrees of freedom).',
    );
  }

  const sortedDetected = sortAscending(detectedValues);
  const sortedCensored = sortAscending(censoredLimits);
  const { detectedPoints, censoredPoints } = computeHirschStedingerPlottingPositions(
    sortedDetected,
    sortedCensored,
    plottingPosition,
  );

  // OLS regression: ln(x_i) = logMean + logStdDev * z_i
  const zDet: number[] = [];
  const yDet: number[] = [];
  let sumZ = 0;
  let sumY = 0;

  for (const pt of detectedPoints) {
    const z = normalQuantile(pt.probability);
    const y = Math.log(pt.value);
    zDet.push(z);
    yDet.push(y);
    sumZ += z;
    sumY += y;
  }

  const meanZ = sumZ / detectedPoints.length;
  const meanY = sumY / detectedPoints.length;

  let sZZ = 0;
  let sZY = 0;
  for (let i = 0; i < zDet.length; i += 1) {
    const zi = zDet[i];
    const yi = yDet[i];
    if (zi === undefined || yi === undefined) {
      continue;
    }
    const dz = zi - meanZ;
    sZZ += dz * dz;
    sZY += dz * (yi - meanY);
  }

  const logStdDev = sZZ > 0 ? Math.max(0, sZY / sZZ) : 0;
  const logMean = meanY - logStdDev * meanZ;

  // Statistically impute left-censored observations strictly inside (0, detectionLimit]
  const imputedValues: number[] = [];
  let cappedCount = 0;
  let underflowFloorCount = 0;

  for (const pt of censoredPoints) {
    const zCens = normalQuantile(pt.probability);
    const rawPredicted = Math.exp(logMean + logStdDev * zCens);
    let imputed = rawPredicted;

    if (!Number.isFinite(imputed) || imputed > pt.limit) {
      imputed = pt.limit;
      cappedCount += 1;
    } else if (imputed <= 0) {
      // Strictly positive floor — NEVER substitute zero!
      imputed = Math.min(pt.limit, Math.max(Number.MIN_VALUE, pt.limit * 1e-12));
      underflowFloorCount += 1;
    }
    imputedValues.push(imputed);
  }

  if (cappedCount > 0) {
    warnings.push(
      `ROS_IMPUTATION_CAPPED_AT_DL: ${cappedCount} imputed value(s) exceeded their respective detection limit and were bounded to <= detectionLimit.`,
    );
  }
  if (underflowFloorCount > 0) {
    warnings.push(
      `ROS_IMPUTATION_UNDERFLOW_GUARD: ${underflowFloorCount} extreme lower-tail prediction(s) were bounded above zero to preserve strictly positive concentration.`,
    );
  }

  // Robust ROS combines actual detected observations with imputed censored values
  const combined = [...sortedDetected, ...imputedValues];
  const sortedCombined = sortAscending(combined);

  let sum = 0;
  for (const v of sortedCombined) {
    sum += v;
  }
  const mean = sum / nTotal;

  let sumSq = 0;
  for (const v of sortedCombined) {
    const d = v - mean;
    sumSq += d * d;
  }
  const stdDev = nTotal > 1 ? Math.sqrt(sumSq / (nTotal - 1)) : 0;
  const median = empiricalQuantileSorted(sortedCombined, 0.5);
  const p95 = empiricalQuantileSorted(sortedCombined, 0.95);
  const ucl95 = nTotal > 1 ? mean + studentTQuantile95(nTotal - 1) * (stdDev / Math.sqrt(nTotal)) : null;

  return {
    method: 'ros-lognormal',
    nTotal,
    nDetected,
    nCensored,
    censoredPct,
    mean,
    stdDev,
    median,
    p95,
    ucl95,
    warnings,
    imputedValues,
    logMean,
    logStdDev,
    zeroSubstitutionProhibited: true,
  };
}

// ---------------------------------------------------------------------------
// 3. Log-Normal Maximum Likelihood Estimation (MLE — Multiple DLs via EM)
// ---------------------------------------------------------------------------

/**
 * Computes Log-Normal Maximum Likelihood Estimation (MLE) summary statistics for
 * left-censored environmental data with single or multiple detection limits via
 * exact truncated-normal Expectation-Maximization (Helsel, 2012; USEPA, 2009).
 */
export function computeMleLogNormalStats(
  data: readonly CensoredDatum[],
  options?: MleOptions,
): CensoredSummaryStats {
  const { nTotal, detectedValues, censoredLimits } = validateCensoredDataset(data, true);
  const nDetected = detectedValues.length;
  const nCensored = censoredLimits.length;
  const censoredPct = (nCensored / nTotal) * 100;
  const maxIterations = Math.max(10, Math.floor(options?.maxIterations ?? EM_MAX_ITERATIONS));
  const tolerance = options?.tolerance ?? EM_CONVERGENCE_TOL;
  const warnings: string[] = [];

  if (nTotal < 50 && nCensored > 0) {
    warnings.push(
      `MLE_SMALL_SAMPLE_BIAS_RISK: Sample size (n=${nTotal}) is below 50; log-normal MLE may exhibit small-sample bias compared to Kaplan-Meier or ROS (Helsel, 2012).`,
    );
  }
  if (censoredPct > 80) {
    warnings.push(
      `MLE_HIGH_CENSORING_OVER_80_PCT: Censored proportion (${censoredPct.toFixed(1)}%) exceeds 80%; parametric MLE estimates depend heavily on distributional assumptions.`,
    );
  }

  if (nDetected < 2) {
    warnings.push(
      `MLE_INSUFFICIENT_DETECTIONS: Log-normal MLE requires at least 2 detected observations (found ${nDetected}); no artificial mean was fabricated.`,
    );
    return {
      method: 'mle-lognormal',
      nTotal,
      nDetected,
      nCensored,
      censoredPct,
      mean: null,
      stdDev: null,
      median: null,
      p95: null,
      ucl95: null,
      warnings,
      logMean: null,
      logStdDev: null,
      converged: false,
      zeroSubstitutionProhibited: true,
    };
  }

  const logDetected = detectedValues.map((v) => Math.log(v));
  const logCensored = censoredLimits.map((dl) => Math.log(dl));

  let mu = 0;
  let sigma = 0;
  let converged = true;

  if (nCensored === 0) {
    let sumY = 0;
    for (const y of logDetected) {
      sumY += y;
    }
    mu = sumY / nTotal;
    let sumSq = 0;
    for (const y of logDetected) {
      const d = y - mu;
      sumSq += d * d;
    }
    sigma = Math.sqrt(sumSq / nTotal);
  } else {
    // Warm-start from log-normal ROS when available
    const rosSeed = computeRosLogNormalStats(data, { plottingPosition: 'blom' });
    let sumDet = 0;
    for (const y of logDetected) {
      sumDet += y;
    }
    const detMean = sumDet / nDetected;
    let detVar = 0;
    for (const y of logDetected) {
      const d = y - detMean;
      detVar += d * d;
    }
    const detSigma = nDetected > 1 ? Math.sqrt(detVar / (nDetected - 1)) : 0.5;

    mu = rosSeed.logMean !== undefined && rosSeed.logMean !== null ? rosSeed.logMean : detMean;
    const seedSigma =
      rosSeed.logStdDev !== undefined && rosSeed.logStdDev !== null && rosSeed.logStdDev > 1e-4
        ? rosSeed.logStdDev
        : Math.max(detSigma, 0.25);
    sigma = seedSigma;
    converged = false;

    for (let iter = 0; iter < maxIterations; iter += 1) {
      if (sigma < 1e-9) {
        converged = true;
        break;
      }

      const condMeans: number[] = [];
      const condVars: number[] = [];
      let totalSum = sumDet;

      for (const c of logCensored) {
        const z = (c - mu) / sigma;
        const { inverseMills, varianceFactor } = lowerTailTruncatedNormalMoments(z);
        const yHat = mu - sigma * inverseMills;
        const vHat = sigma * sigma * varianceFactor;
        condMeans.push(yHat);
        condVars.push(vHat);
        totalSum += yHat;
      }

      const nextMu = totalSum / nTotal;
      let totalSecondMoment = 0;
      for (const y of logDetected) {
        const d = y - nextMu;
        totalSecondMoment += d * d;
      }
      for (let j = 0; j < condMeans.length; j += 1) {
        const yHat = condMeans[j];
        const vHat = condVars[j];
        if (yHat === undefined || vHat === undefined) {
          continue;
        }
        const d = yHat - nextMu;
        totalSecondMoment += d * d + vHat;
      }

      const nextSigma = Math.sqrt(Math.max(0, totalSecondMoment / nTotal));
      const deltaMu = Math.abs(nextMu - mu);
      const deltaSigma = Math.abs(nextSigma - sigma);
      mu = nextMu;
      sigma = nextSigma;

      if (deltaMu < tolerance && deltaSigma < tolerance) {
        converged = true;
        break;
      }
    }

    if (!converged) {
      warnings.push(
        `MLE_DID_NOT_CONVERGE: EM log-likelihood optimization reached ${maxIterations} iterations without meeting tolerance ${tolerance}.`,
      );
    }
  }

  if (sigma > 2.5) {
    warnings.push(
      `MLE_HIGH_LOG_VARIANCE: Estimated log-scale standard deviation (${sigma.toFixed(2)}) exceeds 2.5; back-transformed arithmetic mean is highly sensitive to log-normality.`,
    );
  }

  const sigma2 = sigma * sigma;
  const mean = Math.exp(mu + 0.5 * sigma2);
  const median = Math.exp(mu);
  const p95 = Math.exp(mu + Z_95 * sigma);
  const stdDev = mean * Math.sqrt(Math.max(0, Math.exp(sigma2) - 1));

  // Conservative Cox-t UCL95 using effective detected sample size
  const nEff = Math.max(2, nDetected);
  const coxVariance = sigma2 / nEff + (sigma2 * sigma2) / (2 * (nEff - 1));
  const ucl95 = Math.exp(
    mu + 0.5 * sigma2 + studentTQuantile95(nEff - 1) * Math.sqrt(Math.max(0, coxVariance)),
  );

  if (!Number.isFinite(mean) || !Number.isFinite(stdDev)) {
    warnings.push(
      'MLE_NUMERICAL_OVERFLOW: Back-transformed log-normal moments overflowed finite range; prefer nonparametric Kaplan-Meier or Robust ROS.',
    );
    return {
      method: 'mle-lognormal',
      nTotal,
      nDetected,
      nCensored,
      censoredPct,
      mean: null,
      stdDev: null,
      median: Number.isFinite(median) ? median : null,
      p95: Number.isFinite(p95) ? p95 : null,
      ucl95: null,
      warnings,
      logMean: mu,
      logStdDev: sigma,
      converged,
      zeroSubstitutionProhibited: true,
    };
  }

  return {
    method: 'mle-lognormal',
    nTotal,
    nDetected,
    nCensored,
    censoredPct,
    mean,
    stdDev,
    median,
    p95,
    ucl95: Number.isFinite(ucl95) ? ucl95 : null,
    warnings,
    logMean: mu,
    logStdDev: sigma,
    converged,
    zeroSubstitutionProhibited: true,
  };
}

// ---------------------------------------------------------------------------
// 4. Seasonal Mann-Kendall Test & Seasonal Akritas-Theil-Sen Slope Estimator
// ---------------------------------------------------------------------------

interface NormalizedSeasonalObs {
  readonly time: number;
  readonly season: string;
  readonly value: number;
  readonly censored: boolean;
  readonly limit: number;
}

interface SlopeJumpEvent {
  readonly slope: number;
  readonly deltaS: number;
}

function compareCensoredPair(earlier: NormalizedSeasonalObs, later: NormalizedSeasonalObs): -1 | 0 | 1 {
  if (!earlier.censored && !later.censored) {
    if (later.value > earlier.value) {
      return 1;
    }
    if (later.value < earlier.value) {
      return -1;
    }
    return 0;
  }

  if (earlier.censored && !later.censored) {
    return later.value > earlier.limit ? 1 : 0;
  }

  if (!earlier.censored && later.censored) {
    return later.limit < earlier.value ? -1 : 0;
  }

  // Both left-censored: relative ordering is indeterminate regardless of detection limits
  return 0;
}

/**
 * Finds the exact Seasonal Akritas-Theil-Sen slope where the monotone step function
 * S_seasonal(beta) crosses zero. On uncensored data this is identically equal to the
 * median of all intra-season pairwise slopes (Hirsch, Slack & Smith, 1982; Helsel, 2012).
 */
function solveSeasonalAkritasTheilSenSlope(
  initialScore: number,
  jumpEvents: readonly SlopeJumpEvent[],
  warnings: string[],
): number | null {
  if (jumpEvents.length === 0) {
    return null;
  }

  const sortedEvents = [...jumpEvents].sort((a, b) => a.slope - b.slope);
  const grouped: { slope: number; deltaS: number }[] = [];
  for (const evt of sortedEvents) {
    const prev = grouped[grouped.length - 1];
    if (prev !== undefined && Math.abs(prev.slope - evt.slope) <= FLOAT_TIE_EPS) {
      prev.deltaS += evt.deltaS;
    } else {
      grouped.push({ slope: evt.slope, deltaS: evt.deltaS });
    }
  }

  let runningS = initialScore;
  let betaLow: number | null = null;
  let betaHigh: number | null = null;

  for (const grp of grouped) {
    const sBefore = runningS;
    const sAfter = runningS - grp.deltaS;

    if (betaLow === null && sBefore > 0 && sAfter <= 0) {
      betaLow = grp.slope;
    }
    if (sBefore >= 0 && sAfter < 0) {
      betaHigh = grp.slope;
    }
    runningS = sAfter;
  }

  if (betaLow !== null && betaHigh !== null) {
    return 0.5 * (betaLow + betaHigh);
  }
  if (betaLow !== null) {
    warnings.push(
      'SEASONAL_SEN_SLOPE_LOWER_BOUNDED: Censoring prevents upper bounding of the Seasonal Akritas-Theil-Sen slope; reported value is the lower boundary slope.',
    );
    return betaLow;
  }
  if (betaHigh !== null) {
    warnings.push(
      'SEASONAL_SEN_SLOPE_UPPER_BOUNDED: Censoring prevents lower bounding of the Seasonal Akritas-Theil-Sen slope; reported value is the upper boundary slope.',
    );
    return betaHigh;
  }
  return null;
}

/**
 * Computes the Seasonal Mann-Kendall trend test (Hirsch, Slack & Smith, 1982) and
 * the robust Seasonal Theil-Sen / Akritas-Theil-Sen slope estimator (Sen, 1968;
 * Gilbert, 1987; Helsel, 2012, Ch. 12) for periodic environmental monitoring series.
 *
 * Handles both uncensored and left-censored (<LD/<LQ) observations without silent
 * zero substitution or artificial trends from changing detection limits.
 */
export function computeSenSlopeAndSeasonalMannKendall(
  series: readonly SeasonalObservation[],
  options?: SeasonalTrendOptions,
): SeasonalTrendResult {
  if (series.length === 0) {
    throw new CensoredStatisticsError(
      'CENSORED_INVALID_SEASONAL_SERIES',
      'series',
      'Seasonal time series must contain at least one observation.',
    );
  }

  const alpha = options?.alpha ?? DEFAULT_SEASONAL_ALPHA;
  if (!Number.isFinite(alpha) || alpha <= 0 || alpha >= 1) {
    throw new CensoredStatisticsError(
      'CENSORED_INVALID_CONFIDENCE_LEVEL',
      'alpha',
      `Significance level alpha must lie strictly in (0, 1); received ${String(alpha)}.`,
    );
  }

  const normalized: NormalizedSeasonalObs[] = [];
  let censoredCount = 0;

  for (let i = 0; i < series.length; i += 1) {
    const obs = series[i];
    if (obs === undefined) {
      continue;
    }
    if (!Number.isFinite(obs.time)) {
      throw new CensoredStatisticsError(
        'CENSORED_NON_FINITE_VALUE',
        `series[${i}].time`,
        `Observation timestamp must be finite; received ${String(obs.time)}.`,
      );
    }
    if (!Number.isFinite(obs.value)) {
      throw new CensoredStatisticsError(
        'CENSORED_NON_FINITE_VALUE',
        `series[${i}].value`,
        `Observation value must be finite; received ${String(obs.value)}.`,
      );
    }

    const seasonKey = String(obs.season).trim();
    if (seasonKey.length === 0 || (typeof obs.season === 'number' && !Number.isFinite(obs.season))) {
      throw new CensoredStatisticsError(
        'CENSORED_INVALID_SEASONAL_SERIES',
        `series[${i}].season`,
        `Season identifier must be a non-empty string or finite number; received ${String(obs.season)}.`,
      );
    }

    if (obs.detectionLimit !== undefined) {
      if (!Number.isFinite(obs.detectionLimit)) {
        throw new CensoredStatisticsError(
          'CENSORED_NON_FINITE_VALUE',
          `series[${i}].detectionLimit`,
          `Detection limit must be finite; received ${String(obs.detectionLimit)}.`,
        );
      }
      if (obs.detectionLimit <= 0) {
        throw new CensoredStatisticsError(
          'CENSORED_NON_POSITIVE_DETECTION_LIMIT',
          `series[${i}].detectionLimit`,
          `Detection limit (<LD/<LQ) must be strictly positive (> 0); received ${String(obs.detectionLimit)}.`,
        );
      }
    }

    const isCensored = obs.censored === true;
    let effectiveLimit = 0;
    if (isCensored) {
      effectiveLimit = obs.detectionLimit ?? obs.value;
      if (!Number.isFinite(effectiveLimit) || effectiveLimit <= 0 || obs.value < 0) {
        throw new CensoredStatisticsError(
          'CENSORED_NON_POSITIVE_DETECTION_LIMIT',
          `series[${i}]`,
          `Left-censored seasonal observation requires a strictly positive detection limit (> 0); received ${String(effectiveLimit)}.`,
        );
      }
      censoredCount += 1;
    }

    normalized.push({
      time: obs.time,
      season: seasonKey,
      value: obs.value,
      censored: isCensored,
      limit: effectiveLimit,
    });
  }

  const bySeason = new Map<string, NormalizedSeasonalObs[]>();
  for (const item of normalized) {
    const existing = bySeason.get(item.season);
    if (existing !== undefined) {
      existing.push(item);
    } else {
      bySeason.set(item.season, [item]);
    }
  }

  const seasonKeys = [...bySeason.keys()].sort((a, b) => a.localeCompare(b));
  const warnings: string[] = [];
  const seasonBreakdowns: SeasonBreakdown[] = [];

  let sSeasonal = 0;
  let varianceTotal = 0;
  let totalPairs = 0;
  let duplicateTimestampFound = false;

  const uncensoredSlopes: number[] = [];
  const atsJumpEvents: SlopeJumpEvent[] = [];
  let atsInitialScore = 0;

  for (const seasonKey of seasonKeys) {
    const seasonObs = bySeason.get(seasonKey);
    if (seasonObs === undefined) {
      continue;
    }

    const sortedObs = [...seasonObs].sort((a, b) => a.time - b.time);
    const nG = sortedObs.length;
    let nCensG = 0;
    const detectedTieCounts = new Map<number, number>();

    for (const obs of sortedObs) {
      if (obs.censored) {
        nCensG += 1;
      } else {
        detectedTieCounts.set(obs.value, (detectedTieCounts.get(obs.value) ?? 0) + 1);
      }
    }

    let scoreS = 0;
    let pairCount = 0;

    for (let i = 0; i < nG; i += 1) {
      const earlier = sortedObs[i];
      if (earlier === undefined) {
        continue;
      }
      for (let j = i + 1; j < nG; j += 1) {
        const later = sortedObs[j];
        if (later === undefined) {
          continue;
        }
        const dt = later.time - earlier.time;
        if (dt <= 0) {
          duplicateTimestampFound = true;
          continue;
        }

        pairCount += 1;
        scoreS += compareCensoredPair(earlier, later);

        if (!earlier.censored && !later.censored) {
          const slope = (later.value - earlier.value) / dt;
          uncensoredSlopes.push(slope);
          atsInitialScore += 1;
          atsJumpEvents.push({ slope, deltaS: 2 });
        } else if (earlier.censored && !later.censored) {
          const slope = (later.value - earlier.limit) / dt;
          atsInitialScore += 1;
          atsJumpEvents.push({ slope, deltaS: 1 });
        } else if (!earlier.censored && later.censored) {
          const slope = (later.limit - earlier.value) / dt;
          atsJumpEvents.push({ slope, deltaS: 1 });
        }
      }
    }

    let varianceS = 0;
    if (nG >= 2 && pairCount > 0) {
      let tieAdjustment = 0;
      for (const count of detectedTieCounts.values()) {
        if (count >= 2) {
          tieAdjustment += count * (count - 1) * (2 * count + 5);
        }
      }
      if (nCensG >= 2) {
        tieAdjustment += nCensG * (nCensG - 1) * (2 * nCensG + 5);
      }
      varianceS = Math.max(0, (nG * (nG - 1) * (2 * nG + 5) - tieAdjustment) / 18);
    }

    sSeasonal += scoreS;
    varianceTotal += varianceS;
    totalPairs += pairCount;

    seasonBreakdowns.push({
      season: seasonKey,
      nObservations: nG,
      nCensored: nCensG,
      scoreS,
      varianceS,
      pairwiseCount: pairCount,
    });
  }

  if (duplicateTimestampFound) {
    warnings.push(
      'SEASONAL_MK_DUPLICATE_TIMESTAMPS: Duplicate timestamps within the same season were excluded from pairwise time differences (dt = 0).',
    );
  }
  if (totalPairs === 0) {
    warnings.push(
      'SEASONAL_MK_NO_TEMPORAL_PAIRS: No intra-season pairs with strictly increasing time were found; trend and Sen slope cannot be evaluated.',
    );
  }

  let zSeasonal = 0;
  if (varianceTotal > 0) {
    if (sSeasonal > 0) {
      zSeasonal = (sSeasonal - 1) / Math.sqrt(varianceTotal);
    } else if (sSeasonal < 0) {
      zSeasonal = (sSeasonal + 1) / Math.sqrt(varianceTotal);
    }
  }

  const pValueTwoSided =
    varianceTotal > 0
      ? Math.min(1, Math.max(0, complementaryErrorFunction(Math.abs(zSeasonal) / Math.SQRT2)))
      : 1;

  let direction: TrendDirection = 'stable';
  if (pValueTwoSided < alpha) {
    if (sSeasonal > 0) {
      direction = 'increasing';
    } else if (sSeasonal < 0) {
      direction = 'decreasing';
    }
  }

  let senSlope: number | null = null;
  if (censoredCount === 0) {
    if (uncensoredSlopes.length > 0) {
      const sortedSlopes = sortAscending(uncensoredSlopes);
      senSlope = empiricalQuantileSorted(sortedSlopes, 0.5);
    }
  } else {
    senSlope = solveSeasonalAkritasTheilSenSlope(atsInitialScore, atsJumpEvents, warnings);
    if (senSlope === null && totalPairs > 0) {
      warnings.push(
        'SEASONAL_SEN_ALL_PAIRS_CENSORED: All intra-season pairs are mutually left-censored; slope is indeterminate without prohibited zero substitution.',
      );
    }
  }

  let senIntercept: number | null = null;
  if (senSlope !== null) {
    const residuals: number[] = [];
    for (const obs of normalized) {
      if (!obs.censored) {
        residuals.push(obs.value - senSlope * obs.time);
      }
    }
    if (residuals.length > 0) {
      senIntercept = empiricalQuantileSorted(sortAscending(residuals), 0.5);
    }
  }

  return {
    sSeasonal,
    varianceTotal,
    zSeasonal,
    pValueTwoSided,
    alpha,
    direction,
    senSlope,
    senIntercept,
    seasonCount: seasonKeys.length,
    totalObservations: normalized.length,
    totalPairs,
    censoredCount,
    seasonBreakdowns,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// 5. Scientifically Honest Method Selector (Helsel 2012 Table 13.1 & USEPA 2009)
// ---------------------------------------------------------------------------

/**
 * Automatically selects and executes the scientifically appropriate estimation method
 * for a left-censored dataset based on censoring proportion and sample size, following
 * Helsel (2012, Table 13.1) and USEPA Unified Guidance (2009):
 *
 * - 0% censored -> exact uncensored sample statistics
 * - > 80% censored or < 2 detections -> explicit statistical insufficiency alert
 *   (no artificial mean or zero substitution)
 * - <= 50% censored -> inverted Kaplan-Meier (nonparametric, multiple DLs)
 * - 50% < censored <= 80% and n < 50 -> Robust Log-Normal ROS
 * - 50% < censored <= 80% and n >= 50 -> Log-Normal MLE
 */
export function selectRecommendedCensoredMethod(
  data: readonly CensoredDatum[],
): CensoredMethodRecommendation {
  const { nTotal, detectedValues, censoredLimits } = validateCensoredDataset(data, false);
  const nDetected = detectedValues.length;
  const nCensored = censoredLimits.length;
  const censoredPct = (nCensored / nTotal) * 100;

  let maxDetectionLimit: number | null = null;
  for (const dl of censoredLimits) {
    if (maxDetectionLimit === null || dl > maxDetectionLimit) {
      maxDetectionLimit = dl;
    }
  }

  let maxDetectedValue: number | null = null;
  let allDetectedStrictlyPositive = true;
  for (const val of detectedValues) {
    if (maxDetectedValue === null || val > maxDetectedValue) {
      maxDetectedValue = val;
    }
    if (val <= 0) {
      allDetectedStrictlyPositive = false;
    }
  }

  // Case 1: Fully uncensored dataset
  if (nCensored === 0) {
    const warnings: string[] = [];
    if (nTotal < 2) {
      warnings.push(
        'UNCENSORED_SINGLE_OBSERVATION: Only 1 observation present; standard deviation and UCL95 require n >= 2.',
      );
    }
    const summary = computeUncensoredSampleStats(detectedValues, 'uncensored-exact', warnings);
    return {
      recommendedMethod: 'uncensored-exact',
      rationale:
        'Dataset has 0% left-censored observations; exact uncensored sample statistics are directly applicable.',
      nTotal,
      nDetected,
      nCensored,
      censoredPct,
      sufficientForEstimation: nTotal >= 2,
      maxDetectionLimit,
      maxDetectedValue,
      warnings: summary.warnings,
      summary,
    };
  }

  // Case 2: Excessive censoring (> 80%) or insufficient detections (< 2)
  if (censoredPct > 80 || nDetected < 2) {
    const warnings: string[] = [];
    if (censoredPct > 80) {
      warnings.push(
        `INSUFFICIENT_DATA_HIGH_CENSORING: Censored proportion (${censoredPct.toFixed(1)}%) exceeds 80% threshold (Helsel, 2012 / USEPA Unified Guidance); computing an artificial mean or substituting zero is prohibited. Report detection frequency (${nDetected}/${nTotal}) and exceedance proportion relative to regulatory criteria instead.`,
      );
    }
    if (nDetected < 2) {
      warnings.push(
        `INSUFFICIENT_DATA_LOW_DETECTIONS: Fewer than 2 detected observations (${nDetected}/${nTotal}); parametric or Kaplan-Meier location and dispersion estimates are statistically unidentifiable.`,
      );
    }

    const summary: CensoredSummaryStats = {
      method: 'insufficient-data',
      nTotal,
      nDetected,
      nCensored,
      censoredPct,
      mean: null,
      stdDev: null,
      median: null,
      p95: null,
      ucl95: null,
      warnings,
      zeroSubstitutionProhibited: true,
    };

    return {
      recommendedMethod: 'insufficient-data',
      rationale:
        censoredPct > 80
          ? `Censoring (${censoredPct.toFixed(1)}%) exceeds 80%; Helsel (2012) and USEPA Unified Guidance advise reporting exceedance/detection proportions rather than fabricating a mean.`
          : `Only ${nDetected} detected observation(s) available; minimum of 2 detections required for statistical estimation.`,
      nTotal,
      nDetected,
      nCensored,
      censoredPct,
      sufficientForEstimation: false,
      maxDetectionLimit,
      maxDetectedValue,
      warnings,
      summary,
    };
  }

  // Case 3: Low-to-moderate censoring (<= 50%) -> Inverted Kaplan-Meier
  if (censoredPct <= 50) {
    const summary = computeKaplanMeierCensoredStats(data);
    return {
      recommendedMethod: 'kaplan-meier',
      rationale:
        `Censoring (${censoredPct.toFixed(1)}%) is <= 50%; inverted Kaplan-Meier is the nonparametric default recommended by Helsel (2012) and USEPA Unified Guidance for single or multiple detection limits.`,
      nTotal,
      nDetected,
      nCensored,
      censoredPct,
      sufficientForEstimation: summary.mean !== null,
      maxDetectionLimit,
      maxDetectedValue,
      warnings: summary.warnings,
      summary,
    };
  }

  // Case 4 & 5: High censoring (50% < censoredPct <= 80%) -> ROS (n < 50) or MLE (n >= 50)
  if (!allDetectedStrictlyPositive) {
    const kmSummary = computeKaplanMeierCensoredStats(data);
    const warnings = [
      ...kmSummary.warnings,
      'LOG_TRANSFORM_INCOMPATIBLE_ZERO_DETECTED: Detected value of 0 prevents log-normal ROS/MLE; fell back to nonparametric Kaplan-Meier with high-censoring warning.',
    ];
    return {
      recommendedMethod: 'kaplan-meier',
      rationale:
        'Censoring is between 50% and 80%, but a detected value of 0 precludes log-normal transformation; nonparametric Kaplan-Meier used with explicit high-censoring warning.',
      nTotal,
      nDetected,
      nCensored,
      censoredPct,
      sufficientForEstimation: kmSummary.mean !== null,
      maxDetectionLimit,
      maxDetectedValue,
      warnings,
      summary: {
        ...kmSummary,
        warnings,
      },
    };
  }

  if (nTotal < 50) {
    const summary = computeRosLogNormalStats(data, { plottingPosition: 'blom' });
    return {
      recommendedMethod: 'ros-lognormal',
      rationale:
        `Censoring (${censoredPct.toFixed(1)}%) lies in (50%, 80%] with sample size n=${nTotal} < 50; Robust Log-Normal ROS minimizes small-sample bias compared to MLE (Helsel, 2012, Table 13.1).`,
      nTotal,
      nDetected,
      nCensored,
      censoredPct,
      sufficientForEstimation: summary.mean !== null,
      maxDetectionLimit,
      maxDetectedValue,
      warnings: summary.warnings,
      summary,
    };
  }

  const summary = computeMleLogNormalStats(data);
  return {
    recommendedMethod: 'mle-lognormal',
    rationale:
      `Censoring (${censoredPct.toFixed(1)}%) lies in (50%, 80%] with large sample size n=${nTotal} >= 50; Log-Normal MLE provides asymptotically efficient estimates (Helsel, 2012, Table 13.1).`,
    nTotal,
    nDetected,
    nCensored,
    censoredPct,
    sufficientForEstimation: summary.mean !== null && summary.converged === true,
    maxDetectionLimit,
    maxDetectedValue,
    warnings: summary.warnings,
    summary,
  };
}
