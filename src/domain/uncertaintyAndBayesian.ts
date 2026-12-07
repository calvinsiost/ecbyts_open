// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-023).

/**
 * Metrological uncertainty propagation (JCGM 100:2008 GUM / IPCC 2006 Vol. 1 Ch. 3),
 * seeded deterministic Monte Carlo simulation, and conjugate Bayesian updating
 * for environmental concentrations, emissions, volumes, and remediation costs.
 */

export const DEFAULT_GUM_COVERAGE_FACTOR_K = 2 as const;
export const DEFAULT_CREDIBLE_LEVEL = 0.95 as const;
export const MAX_MONTE_CARLO_ITERATIONS = 1_000_000 as const;

const SQRT_2 = Math.SQRT2;
const SQRT_PI = Math.sqrt(Math.PI);
const SQRT_2PI = Math.sqrt(2 * Math.PI);
const HALF_LN_2PI = 0.5 * Math.log(2 * Math.PI);
const UINT32_MODULO = 4_294_967_296; // 2^32

// Exact Stirling series rational coefficients c_k = B_{2k} / (2k * (2k - 1)) for k = 1..7
const STIRLING_COEFFS: readonly number[] = [
  1 / 12,
  -1 / 360,
  1 / 1260,
  -1 / 1680,
  1 / 1188,
  -691 / 360_360,
  1 / 156,
];

// ---------------------------------------------------------------------------
// Validation & Error Contract
// ---------------------------------------------------------------------------

export type UncertaintyErrorCode =
  | 'EMPTY_COMPONENTS'
  | 'INVALID_COMPONENT_NAME'
  | 'NON_FINITE_NUMBER'
  | 'NEGATIVE_UNCERTAINTY'
  | 'INVALID_COVERAGE_FACTOR'
  | 'INVALID_DEGREES_OF_FREEDOM'
  | 'INVALID_ITERATIONS'
  | 'INVALID_SEED'
  | 'EMPTY_VARIABLES'
  | 'INVALID_VARIABLE_NAME'
  | 'DUPLICATE_VARIABLE_NAME'
  | 'INVALID_DISTRIBUTION_PARAMS'
  | 'NON_FINITE_MODEL_OUTPUT'
  | 'INVALID_PRIOR_STD_DEV'
  | 'INVALID_MEASUREMENT_STD_DEV'
  | 'INVALID_BETA_PARAMS'
  | 'INVALID_TRIAL_COUNTS'
  | 'INVALID_CREDIBLE_LEVEL'
  | 'INVALID_PROBABILITY_INPUT';

export class UncertaintyEngineError extends Error {
  readonly code: UncertaintyErrorCode;
  readonly field: string;

  constructor(code: UncertaintyErrorCode, field: string, message: string) {
    super(`[${code}] (${field}): ${message}`);
    this.name = 'UncertaintyEngineError';
    this.code = code;
    this.field = field;
  }
}

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

function euclideanNorm(values: readonly number[]): number {
  let maxAbs = 0;
  for (const v of values) {
    const absV = Math.abs(v);
    if (absV > maxAbs) {
      maxAbs = absV;
    }
  }
  if (maxAbs === 0) {
    return 0;
  }
  let sumScaledSq = 0;
  for (const v of values) {
    const scaled = v / maxAbs;
    sumScaledSq += scaled * scaled;
  }
  return maxAbs * Math.sqrt(sumScaledSq);
}

function assertFinite(value: number, field: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new UncertaintyEngineError(
      'NON_FINITE_NUMBER',
      field,
      `Expected a finite number, received ${String(value)}.`,
    );
  }
}

function assertNonNegativeFinite(
  value: number,
  field: string,
  code: UncertaintyErrorCode = 'NEGATIVE_UNCERTAINTY',
): void {
  assertFinite(value, field);
  if (value < 0) {
    throw new UncertaintyEngineError(
      code,
      field,
      `Expected a non-negative finite number, received ${String(value)}.`,
    );
  }
}

function assertPositiveFinite(
  value: number,
  field: string,
  code: UncertaintyErrorCode,
): void {
  assertFinite(value, field);
  if (value <= 0) {
    throw new UncertaintyEngineError(
      code,
      field,
      `Expected a strictly positive finite number, received ${String(value)}.`,
    );
  }
}

function assertNonNegativeInteger(
  value: number,
  field: string,
  code: UncertaintyErrorCode,
): void {
  assertFinite(value, field);
  if (!Number.isInteger(value) || value < 0) {
    throw new UncertaintyEngineError(
      code,
      field,
      `Expected a non-negative integer, received ${String(value)}.`,
    );
  }
}

function assertCredibleLevel(level: number, field: string): void {
  assertFinite(level, field);
  if (level <= 0 || level >= 1) {
    throw new UncertaintyEngineError(
      'INVALID_CREDIBLE_LEVEL',
      field,
      `Credible level must lie strictly within (0, 1), received ${String(level)}.`,
    );
  }
}

// ---------------------------------------------------------------------------
// Special Mathematical Functions (Full-Precision Clean-Room Primitives)
// ---------------------------------------------------------------------------

/**
 * Complementary error function erfc(x) = (2 / sqrt(pi)) * integral_x^inf exp(-t^2) dt.
 * Uses a positive-term confluent hypergeometric series for |x| <= 2 and
 * Laplace's continued fraction (modified Lentz algorithm) for |x| > 2.
 */
export function erfc(x: number): number {
  if (Number.isNaN(x)) {
    return Number.NaN;
  }
  if (x === 0) {
    return 1;
  }
  if (x < 0) {
    return 2 - erfc(-x);
  }
  if (x > 27.5) {
    return 0;
  }

  if (x <= 2.0) {
    const twoXSq = 2 * x * x;
    let term = 1;
    let sum = 1;
    for (let k = 1; k <= 100; k += 1) {
      term *= twoXSq / (2 * k + 1);
      sum += term;
      if (term <= sum * 1e-16) {
        break;
      }
    }
    const erfVal = (2 / SQRT_PI) * x * Math.exp(-x * x) * sum;
    const result = 1 - erfVal;
    return result < 0 ? 0 : result;
  }

  let f = x;
  let c = x;
  let d = 0;
  for (let k = 1; k <= 200; k += 1) {
    const a = k * 0.5;
    d = 1 / (x + a * d);
    c = x + a / c;
    const delta = c * d;
    f *= delta;
    if (Math.abs(delta - 1) < 1e-15) {
      break;
    }
  }
  return Math.exp(-x * x) / (SQRT_PI * f);
}

/**
 * Standard normal cumulative distribution function Phi(z) = P(Z <= z).
 */
export function normalCdf(z: number): number {
  if (Number.isNaN(z)) {
    return Number.NaN;
  }
  return 0.5 * erfc(-z / SQRT_2);
}

/**
 * Standard normal upper-tail survival probability P(Z > z) = 1 - Phi(z).
 * Computed directly via erfc(z / sqrt(2)) to avoid catastrophic cancellation in the tail.
 */
export function normalSurvival(z: number): number {
  if (Number.isNaN(z)) {
    return Number.NaN;
  }
  return 0.5 * erfc(z / SQRT_2);
}

/**
 * Standard normal quantile function Phi^{-1}(p) for p in (0, 1).
 * Uses bracketed Newton-Raphson with guaranteed bisection fallback.
 */
export function normalQuantile(p: number): number {
  assertFinite(p, 'p');
  if (p <= 0 || p >= 1) {
    throw new UncertaintyEngineError(
      'INVALID_PROBABILITY_INPUT',
      'p',
      `Normal quantile probability must lie strictly within (0, 1), received ${String(p)}.`,
    );
  }
  if (p === 0.5) {
    return 0;
  }
  if (p < 0.5) {
    return -normalQuantile(1 - p);
  }

  let lo = 0;
  let hi = 1;
  while (normalCdf(hi) < p && hi < 40) {
    lo = hi;
    hi *= 2;
  }

  let z = 0.5 * (lo + hi);
  for (let iter = 0; iter < 80; iter += 1) {
    const diff = normalCdf(z) - p;
    if (diff < 0) {
      lo = z;
    } else {
      hi = z;
    }
    if (Math.abs(diff) < 1e-15 || hi - lo < 1e-14) {
      return z;
    }
    const pdf = Math.exp(-0.5 * z * z) / SQRT_2PI;
    if (pdf > 1e-300) {
      const candidate = z - diff / pdf;
      if (candidate > lo && candidate < hi) {
        z = candidate;
        continue;
      }
    }
    z = 0.5 * (lo + hi);
  }

  return 0.5 * (lo + hi);
}

/**
 * Natural logarithm of the Gamma function ln(Gamma(z)) for z > 0.
 * Shifts z upward to >= 12 via Gamma(z + 1) = z * Gamma(z) and evaluates
 * the exact 7-term Bernoulli-Stirling series (< 2e-18 truncation error).
 */
export function logGamma(z: number): number {
  assertPositiveFinite(z, 'z', 'INVALID_BETA_PARAMS');

  let shifted = z;
  let shiftLog = 0;
  while (shifted < 12) {
    shiftLog += Math.log(shifted);
    shifted += 1;
  }

  const invZ = 1 / shifted;
  const invZSq = invZ * invZ;
  let power = invZ;
  let series = 0;
  for (const coeff of STIRLING_COEFFS) {
    series += coeff * power;
    power *= invZSq;
  }

  return (shifted - 0.5) * Math.log(shifted) - shifted + HALF_LN_2PI + series - shiftLog;
}

function incompleteBetaContinuedFraction(x: number, a: number, b: number): number {
  const fpMin = 1e-30;
  const eps = 1e-14;

  let f = 1;
  let c = 1;
  let d = 0;

  const advance = (numerator: number): number => {
    d = 1 + numerator * d;
    if (Math.abs(d) < fpMin) {
      d = fpMin;
    }
    c = 1 + numerator / c;
    if (Math.abs(c) < fpMin) {
      c = fpMin;
    }
    d = 1 / d;
    const delta = c * d;
    f *= delta;
    return delta;
  };

  for (let m = 0; m <= 300; m += 1) {
    const twoM = 2 * m;
    const dOdd = -((a + m) * (a + b + m) * x) / ((a + twoM) * (a + twoM + 1));
    if (dOdd === 0) {
      break;
    }
    const deltaOdd = advance(dOdd);

    const mPlus1 = m + 1;
    const dEven = (mPlus1 * (b - mPlus1) * x) / ((a + twoM + 1) * (a + twoM + 2));
    if (dEven === 0) {
      break;
    }
    const deltaEven = advance(dEven);

    if (Math.abs(deltaOdd - 1) < eps && Math.abs(deltaEven - 1) < eps) {
      break;
    }
  }

  return 1 / f;
}

/**
 * Regularized incomplete beta function I_x(a, b) = B_x(a, b) / B(a, b),
 * i.e. the CDF of Beta(a, b) evaluated at x in [0, 1].
 */
export function regularizedIncompleteBeta(x: number, a: number, b: number): number {
  assertFinite(x, 'x');
  assertPositiveFinite(a, 'a', 'INVALID_BETA_PARAMS');
  assertPositiveFinite(b, 'b', 'INVALID_BETA_PARAMS');

  if (x <= 0) {
    return 0;
  }
  if (x >= 1) {
    return 1;
  }

  const logBeta = logGamma(a) + logGamma(b) - logGamma(a + b);
  const front = Math.exp(a * Math.log(x) + b * Math.log(1 - x) - logBeta);
  if (front === 0) {
    return x < a / (a + b) ? 0 : 1;
  }

  if (x < (a + 1) / (a + b + 2)) {
    const direct = (front * incompleteBetaContinuedFraction(x, a, b)) / a;
    return Math.min(1, Math.max(0, direct));
  }

  const complement = (front * incompleteBetaContinuedFraction(1 - x, b, a)) / b;
  return Math.min(1, Math.max(0, 1 - complement));
}

/**
 * Quantile function (inverse CDF) of Beta(a, b) for probability p in [0, 1].
 * Uses safeguarded Newton-Raphson with automatic bisection fallback.
 */
export function betaQuantile(p: number, a: number, b: number): number {
  assertFinite(p, 'p');
  assertPositiveFinite(a, 'a', 'INVALID_BETA_PARAMS');
  assertPositiveFinite(b, 'b', 'INVALID_BETA_PARAMS');

  if (p < 0 || p > 1) {
    throw new UncertaintyEngineError(
      'INVALID_PROBABILITY_INPUT',
      'p',
      `Beta quantile probability must lie within [0, 1], received ${String(p)}.`,
    );
  }
  if (p === 0) {
    return 0;
  }
  if (p === 1) {
    return 1;
  }

  const logBeta = logGamma(a) + logGamma(b) - logGamma(a + b);
  let lo = 0;
  let hi = 1;
  let x = a / (a + b);

  for (let iter = 0; iter < 120; iter += 1) {
    const cdf = regularizedIncompleteBeta(x, a, b);
    const diff = cdf - p;
    if (diff < 0) {
      lo = x;
    } else {
      hi = x;
    }

    if (Math.abs(diff) < 1e-14 || hi - lo <= Math.max(1e-15, 1e-13 * x)) {
      return x;
    }

    const logPdf = (a - 1) * Math.log(x) + (b - 1) * Math.log(1 - x) - logBeta;
    const pdf = Math.exp(logPdf);
    if (Number.isFinite(pdf) && pdf > 1e-300) {
      const candidate = x - diff / pdf;
      if (candidate > lo && candidate < hi) {
        x = candidate;
        continue;
      }
    }

    x = 0.5 * (lo + hi);
  }

  return 0.5 * (lo + hi);
}

// ---------------------------------------------------------------------------
// Part 1: Analytical Uncertainty Propagation (JCGM 100:2008 GUM / IPCC 2006)
// ---------------------------------------------------------------------------

export interface GumUncertaintyComponent {
  readonly name: string;
  readonly sensitivityCoeff: number; // c_i = partial f / partial x_i
  readonly standardUncertainty: number; // u(x_i) >= 0
  readonly degreesOfFreedom?: number | undefined; // optional nu_i for Welch-Satterthwaite
}

export interface GumComponentContribution {
  readonly name: string;
  readonly sensitivityCoeff: number;
  readonly standardUncertainty: number;
  readonly signedContribution: number; // c_i * u_i
  readonly varianceContribution: number; // (c_i * u_i)^2
  readonly varianceSharePct: number; // 0..100 percentage of combined variance
}

export interface GumLinearUncertaintyResult {
  readonly standard: 'JCGM-100:2008-GUM';
  readonly combinedStandardUncertainty: number; // u_c = sqrt(sum((c_i * u_i)^2))
  readonly combinedVariance: number; // u_c^2
  readonly coverageFactorK: number; // default 2 (~95.45% normal coverage)
  readonly expandedUncertainty: number; // U = k * u_c
  readonly effectiveDegreesOfFreedom: number | null; // Welch-Satterthwaite nu_eff if all nu_i provided
  readonly dominantComponentName: string | null;
  readonly contributions: readonly GumComponentContribution[];
}

/**
 * Propagates uncorrelated linear standard uncertainties according to the
 * JCGM 100:2008 (GUM) Law of Propagation of Uncertainty:
 *   u_c = sqrt(sum((c_i * u_i)^2)),   U = k * u_c
 * Also computes variance budget shares (%) and optional Welch-Satterthwaite nu_eff.
 */
export function propagateGumLinearUncertainty(
  components: readonly GumUncertaintyComponent[],
  coverageFactorK: number = DEFAULT_GUM_COVERAGE_FACTOR_K,
): GumLinearUncertaintyResult {
  if (components.length === 0) {
    throw new UncertaintyEngineError(
      'EMPTY_COMPONENTS',
      'components',
      'At least one uncertainty component is required for GUM propagation.',
    );
  }
  assertPositiveFinite(coverageFactorK, 'coverageFactorK', 'INVALID_COVERAGE_FACTOR');

  const signedTerms: number[] = [];
  const varianceTerms: number[] = [];
  let combinedVariance = 0;
  let allHaveDegreesOfFreedom = true;

  for (let i = 0; i < components.length; i += 1) {
    const comp = components[i];
    if (comp === undefined) {
      continue;
    }
    const fieldPrefix = `components[${String(i)}]`;
    if (typeof comp.name !== 'string' || comp.name.trim().length === 0) {
      throw new UncertaintyEngineError(
        'INVALID_COMPONENT_NAME',
        `${fieldPrefix}.name`,
        'Component name must be a non-empty string.',
      );
    }
    assertFinite(comp.sensitivityCoeff, `${fieldPrefix}.sensitivityCoeff`);
    assertNonNegativeFinite(comp.standardUncertainty, `${fieldPrefix}.standardUncertainty`);

    if (comp.degreesOfFreedom === undefined) {
      allHaveDegreesOfFreedom = false;
    } else if (
      typeof comp.degreesOfFreedom !== 'number' ||
      Number.isNaN(comp.degreesOfFreedom) ||
      comp.degreesOfFreedom <= 0
    ) {
      throw new UncertaintyEngineError(
        'INVALID_DEGREES_OF_FREEDOM',
        `${fieldPrefix}.degreesOfFreedom`,
        `Degrees of freedom must be positive (or Infinity), received ${String(comp.degreesOfFreedom)}.`,
      );
    }

    const signed = normalizeZero(comp.sensitivityCoeff * comp.standardUncertainty);
    const variance = signed * signed;
    signedTerms.push(signed);
    varianceTerms.push(variance);
    combinedVariance += variance;
  }

  const combinedStandardUncertainty = euclideanNorm(signedTerms);
  const expandedUncertainty = coverageFactorK * combinedStandardUncertainty;

  const contributions: GumComponentContribution[] = [];
  let dominantComponentName: string | null = null;
  let maxVarianceContribution = -1;

  for (let i = 0; i < components.length; i += 1) {
    const comp = components[i];
    const signed = signedTerms[i];
    const variance = varianceTerms[i];
    if (comp === undefined || signed === undefined || variance === undefined) {
      continue;
    }
    const varianceSharePct =
      combinedVariance > 0 ? (variance / combinedVariance) * 100 : 0;

    if (combinedVariance > 0 && variance > maxVarianceContribution) {
      maxVarianceContribution = variance;
      dominantComponentName = comp.name;
    }

    contributions.push({
      name: comp.name,
      sensitivityCoeff: comp.sensitivityCoeff,
      standardUncertainty: comp.standardUncertainty,
      signedContribution: signed,
      varianceContribution: variance,
      varianceSharePct,
    });
  }

  let effectiveDegreesOfFreedom: number | null = null;
  if (allHaveDegreesOfFreedom && combinedVariance > 0) {
    let wsDenominator = 0;
    for (let i = 0; i < components.length; i += 1) {
      const comp = components[i];
      const variance = varianceTerms[i];
      if (comp === undefined || variance === undefined || comp.degreesOfFreedom === undefined) {
        continue;
      }
      if (Number.isFinite(comp.degreesOfFreedom)) {
        wsDenominator += (variance * variance) / comp.degreesOfFreedom;
      }
    }
    if (wsDenominator > 0) {
      effectiveDegreesOfFreedom = (combinedVariance * combinedVariance) / wsDenominator;
    }
  }

  return {
    standard: 'JCGM-100:2008-GUM',
    combinedStandardUncertainty,
    combinedVariance,
    coverageFactorK,
    expandedUncertainty,
    effectiveDegreesOfFreedom,
    dominantComponentName,
    contributions,
  };
}

export interface IpccMultiplicativeInput {
  readonly activityValue: number;
  readonly activityRelUncertaintyPct: number; // U_a (%) >= 0
  readonly factorValue: number;
  readonly factorRelUncertaintyPct: number; // U_f (%) >= 0
  readonly clampLowerAtZero?: boolean | undefined;
}

export interface IpccMultiplicativeResult {
  readonly standard: 'IPCC-2006-Vol1-Ch3-Approach1';
  readonly centralValue: number;
  readonly combinedRelUncertaintyPct: number; // sqrt(U_a^2 + U_f^2)
  readonly absoluteHalfWidth: number;
  readonly lowerBound: number;
  readonly upperBound: number;
  readonly activityVarianceSharePct: number;
  readonly factorVarianceSharePct: number;
}

/**
 * Propagates relative uncertainties for multiplicative inventory models (E = A * F)
 * per IPCC 2006 Guidelines Vol. 1 Ch. 3 Eq. 3.1 (Approach 1 error propagation):
 *   U_total_pct = sqrt(U_a^2 + U_f^2).
 */
export function propagateIpccMultiplicativeUncertainty(
  input: IpccMultiplicativeInput,
): IpccMultiplicativeResult {
  assertFinite(input.activityValue, 'activityValue');
  assertNonNegativeFinite(input.activityRelUncertaintyPct, 'activityRelUncertaintyPct');
  assertFinite(input.factorValue, 'factorValue');
  assertNonNegativeFinite(input.factorRelUncertaintyPct, 'factorRelUncertaintyPct');

  const centralValue = normalizeZero(input.activityValue * input.factorValue);
  const combinedRelUncertaintyPct = Math.hypot(
    input.activityRelUncertaintyPct,
    input.factorRelUncertaintyPct,
  );
  const absoluteHalfWidth = normalizeZero(
    Math.abs(centralValue) * (combinedRelUncertaintyPct / 100),
  );

  const rawLowerBound = normalizeZero(centralValue - absoluteHalfWidth);
  const lowerBound =
    input.clampLowerAtZero === true && centralValue >= 0
      ? Math.max(0, rawLowerBound)
      : rawLowerBound;
  const upperBound = normalizeZero(centralValue + absoluteHalfWidth);

  const uASq = input.activityRelUncertaintyPct * input.activityRelUncertaintyPct;
  const uFSq = input.factorRelUncertaintyPct * input.factorRelUncertaintyPct;
  const totalUSq = uASq + uFSq;

  const activityVarianceSharePct = totalUSq > 0 ? (uASq / totalUSq) * 100 : 0;
  const factorVarianceSharePct = totalUSq > 0 ? (uFSq / totalUSq) * 100 : 0;

  return {
    standard: 'IPCC-2006-Vol1-Ch3-Approach1',
    centralValue,
    combinedRelUncertaintyPct,
    absoluteHalfWidth,
    lowerBound,
    upperBound,
    activityVarianceSharePct,
    factorVarianceSharePct,
  };
}

export interface IpccAdditiveCategoryInput {
  readonly name: string;
  readonly value: number;
  readonly relUncertaintyPct: number; // U_i (%) >= 0
}

export interface IpccAdditiveContribution {
  readonly name: string;
  readonly value: number;
  readonly relUncertaintyPct: number;
  readonly absoluteHalfWidth: number;
  readonly varianceSharePct: number;
}

export interface IpccAdditiveResult {
  readonly standard: 'IPCC-2006-Vol1-Ch3-Approach1-Additive';
  readonly totalValue: number;
  readonly combinedRelUncertaintyPct: number;
  readonly absoluteHalfWidth: number;
  readonly lowerBound: number;
  readonly upperBound: number;
  readonly contributions: readonly IpccAdditiveContribution[];
}

/**
 * Combines additive inventory categories per IPCC 2006 Vol. 1 Ch. 3 Eq. 3.2:
 *   U_total_pct = sqrt(sum((U_i * x_i)^2)) / |sum(x_i)|.
 */
export function propagateIpccAdditiveUncertainty(
  categories: readonly IpccAdditiveCategoryInput[],
): IpccAdditiveResult {
  if (categories.length === 0) {
    throw new UncertaintyEngineError(
      'EMPTY_COMPONENTS',
      'categories',
      'At least one category is required for IPCC additive uncertainty propagation.',
    );
  }

  let totalValue = 0;
  const halfWidths: number[] = [];
  let sumSqHalfWidths = 0;

  for (let i = 0; i < categories.length; i += 1) {
    const cat = categories[i];
    if (cat === undefined) {
      continue;
    }
    const prefix = `categories[${String(i)}]`;
    if (typeof cat.name !== 'string' || cat.name.trim().length === 0) {
      throw new UncertaintyEngineError(
        'INVALID_COMPONENT_NAME',
        `${prefix}.name`,
        'Category name must be a non-empty string.',
      );
    }
    assertFinite(cat.value, `${prefix}.value`);
    assertNonNegativeFinite(cat.relUncertaintyPct, `${prefix}.relUncertaintyPct`);

    const hw = Math.abs(cat.value) * (cat.relUncertaintyPct / 100);
    totalValue += cat.value;
    halfWidths.push(hw);
    sumSqHalfWidths += hw * hw;
  }

  totalValue = normalizeZero(totalValue);
  const absoluteHalfWidth = euclideanNorm(halfWidths);
  const combinedRelUncertaintyPct =
    totalValue === 0 ? 0 : (absoluteHalfWidth / Math.abs(totalValue)) * 100;

  const contributions: IpccAdditiveContribution[] = [];
  for (let i = 0; i < categories.length; i += 1) {
    const cat = categories[i];
    const hw = halfWidths[i];
    if (cat === undefined || hw === undefined) {
      continue;
    }
    contributions.push({
      name: cat.name,
      value: cat.value,
      relUncertaintyPct: cat.relUncertaintyPct,
      absoluteHalfWidth: hw,
      varianceSharePct: sumSqHalfWidths > 0 ? ((hw * hw) / sumSqHalfWidths) * 100 : 0,
    });
  }

  return {
    standard: 'IPCC-2006-Vol1-Ch3-Approach1-Additive',
    totalValue,
    combinedRelUncertaintyPct,
    absoluteHalfWidth,
    lowerBound: normalizeZero(totalValue - absoluteHalfWidth),
    upperBound: normalizeZero(totalValue + absoluteHalfWidth),
    contributions,
  };
}

// ---------------------------------------------------------------------------
// Part 2: Seeded Deterministic PRNG & Monte Carlo Simulation Engine
// ---------------------------------------------------------------------------

export interface SeededPrng {
  /** Next deterministic 32-bit unsigned integer in [0, 2^32 - 1]. */
  nextUint32(): number;
  /** Next deterministic open-interval uniform float in (0, 1). */
  nextUniform(): number;
  /** Next deterministic standard normal N(0, 1) draw via Box-Muller transform. */
  nextStandardNormal(): number;
}

function splitmix32Next(state: number): { readonly value: number; readonly nextState: number } {
  const nextState = (state + 0x9e3779b9) | 0;
  let z = nextState;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
  const value = (z ^ (z >>> 16)) >>> 0;
  return { value, nextState };
}

function rotl32(x: number, k: number): number {
  return ((x << k) | (x >>> (32 - k))) >>> 0;
}

/**
 * Creates a deterministic, zero-dependency PRNG combining SplitMix32 seeding,
 * xoshiro128** core state transition, and Box-Muller Gaussian sampling.
 */
export function createSeededPrng(seed: number): SeededPrng {
  if (typeof seed !== 'number' || !Number.isInteger(seed) || !Number.isSafeInteger(seed)) {
    throw new UncertaintyEngineError(
      'INVALID_SEED',
      'seed',
      `Seed must be a safe finite integer, received ${String(seed)}.`,
    );
  }

  // Fold upper and lower 32-bit halves so distinct safe integers above 2^32 yield distinct states
  const low32 = seed | 0;
  const high32 = Math.floor(seed / UINT32_MODULO) | 0;
  let mixState = (low32 ^ Math.imul(high32, 0x9e3779b1)) | 0;

  const r0 = splitmix32Next(mixState);
  mixState = r0.nextState;
  const r1 = splitmix32Next(mixState);
  mixState = r1.nextState;
  const r2 = splitmix32Next(mixState);
  mixState = r2.nextState;
  const r3 = splitmix32Next(mixState);

  let s0 = r0.value;
  let s1 = r1.value;
  let s2 = r2.value;
  let s3 = r3.value;

  if ((s0 | s1 | s2 | s3) === 0) {
    s0 = 1;
  }

  let hasSpareNormal = false;
  let spareNormal = 0;

  const nextUint32 = (): number => {
    const result = Math.imul(rotl32(Math.imul(s1, 5), 7), 9) >>> 0;
    const t = (s1 << 9) >>> 0;
    s2 = (s2 ^ s0) >>> 0;
    s3 = (s3 ^ s1) >>> 0;
    s1 = (s1 ^ s2) >>> 0;
    s0 = (s0 ^ s3) >>> 0;
    s2 = (s2 ^ t) >>> 0;
    s3 = rotl32(s3, 11);
    return result;
  };

  const nextUniform = (): number => (nextUint32() + 0.5) / UINT32_MODULO;

  const nextStandardNormal = (): number => {
    if (hasSpareNormal) {
      hasSpareNormal = false;
      return spareNormal;
    }
    const u1 = nextUniform();
    const u2 = nextUniform();
    const radius = Math.sqrt(-2 * Math.log(u1));
    const theta = 2 * Math.PI * u2;
    spareNormal = radius * Math.sin(theta);
    hasSpareNormal = true;
    return radius * Math.cos(theta);
  };

  return {
    nextUint32,
    nextUniform,
    nextStandardNormal,
  };
}

export type MonteCarloDistributionKind = 'normal' | 'lognormal' | 'triangular' | 'uniform';

export interface NormalVariableSpec {
  readonly name: string;
  readonly distribution: 'normal';
  readonly mean: number;
  readonly stdDev: number; // >= 0
}

export interface LognormalLogSpaceVariableSpec {
  readonly name: string;
  readonly distribution: 'lognormal';
  readonly logMean: number; // mu = E[ln(X)]
  readonly logStdDev: number; // sigma = SD[ln(X)] >= 0
  readonly mean?: never;
  readonly stdDev?: never;
}

export interface LognormalArithmeticVariableSpec {
  readonly name: string;
  readonly distribution: 'lognormal';
  readonly mean: number; // E[X] > 0
  readonly stdDev: number; // SD[X] >= 0
  readonly logMean?: never;
  readonly logStdDev?: never;
}

export type LognormalVariableSpec =
  | LognormalLogSpaceVariableSpec
  | LognormalArithmeticVariableSpec;

export interface TriangularVariableSpec {
  readonly name: string;
  readonly distribution: 'triangular';
  readonly min: number;
  readonly mode: number;
  readonly max: number;
}

export interface UniformVariableSpec {
  readonly name: string;
  readonly distribution: 'uniform';
  readonly min: number;
  readonly max: number;
}

export type MonteCarloVariableSpec =
  | NormalVariableSpec
  | LognormalVariableSpec
  | TriangularVariableSpec
  | UniformVariableSpec;

export type MonteCarloDraw = Readonly<Record<string, number>>;

export interface MonteCarloSimulationInput {
  readonly variables: readonly MonteCarloVariableSpec[];
  readonly evaluateModel: (draw: MonteCarloDraw) => number;
  readonly iterations: number;
  readonly seed: number;
  readonly threshold?: number | undefined;
}

export interface MonteCarloSimulationResult {
  readonly iterations: number;
  readonly seed: number;
  readonly mean: number;
  readonly stdDev: number;
  readonly min: number;
  readonly max: number;
  readonly p5: number;
  readonly p25: number;
  readonly p50: number;
  readonly p75: number;
  readonly p95: number;
  readonly threshold: number | null;
  readonly exceedanceCount: number | null;
  readonly exceedanceProbability: number | null;
}

interface CompiledSampler {
  readonly name: string;
  sample(prng: SeededPrng): number;
}

function compileVariableSampler(
  spec: MonteCarloVariableSpec,
  fieldPrefix: string,
): CompiledSampler {
  if (typeof spec.name !== 'string' || spec.name.trim().length === 0) {
    throw new UncertaintyEngineError(
      'INVALID_VARIABLE_NAME',
      `${fieldPrefix}.name`,
      'Variable name must be a non-empty string.',
    );
  }

  switch (spec.distribution) {
    case 'normal': {
      assertFinite(spec.mean, `${fieldPrefix}.mean`);
      assertNonNegativeFinite(spec.stdDev, `${fieldPrefix}.stdDev`, 'INVALID_DISTRIBUTION_PARAMS');
      const { mean, stdDev } = spec;
      return {
        name: spec.name,
        sample: (prng: SeededPrng): number =>
          stdDev === 0 ? mean : mean + stdDev * prng.nextStandardNormal(),
      };
    }

    case 'lognormal': {
      const logMean = spec.logMean;
      const logStdDev = spec.logStdDev;
      if (logMean !== undefined && logStdDev !== undefined) {
        assertFinite(logMean, `${fieldPrefix}.logMean`);
        assertNonNegativeFinite(
          logStdDev,
          `${fieldPrefix}.logStdDev`,
          'INVALID_DISTRIBUTION_PARAMS',
        );
        const constantVal = Math.exp(logMean);
        return {
          name: spec.name,
          sample: (prng: SeededPrng): number =>
            logStdDev === 0 ? constantVal : Math.exp(logMean + logStdDev * prng.nextStandardNormal()),
        };
      }

      const mean = spec.mean;
      const stdDev = spec.stdDev;
      if (mean !== undefined && stdDev !== undefined) {
        assertPositiveFinite(mean, `${fieldPrefix}.mean`, 'INVALID_DISTRIBUTION_PARAMS');
        assertNonNegativeFinite(
          stdDev,
          `${fieldPrefix}.stdDev`,
          'INVALID_DISTRIBUTION_PARAMS',
        );
        if (stdDev === 0) {
          return {
            name: spec.name,
            sample: (): number => mean,
          };
        }
        const cv = stdDev / mean;
        const sigmaSq = Math.log(1 + cv * cv);
        const sigma = Math.sqrt(sigmaSq);
        const mu = Math.log(mean) - 0.5 * sigmaSq;
        return {
          name: spec.name,
          sample: (prng: SeededPrng): number => Math.exp(mu + sigma * prng.nextStandardNormal()),
        };
      }

      throw new UncertaintyEngineError(
        'INVALID_DISTRIBUTION_PARAMS',
        fieldPrefix,
        'Lognormal variable requires either (logMean, logStdDev) or (mean, stdDev).',
      );
    }

    case 'triangular': {
      assertFinite(spec.min, `${fieldPrefix}.min`);
      assertFinite(spec.mode, `${fieldPrefix}.mode`);
      assertFinite(spec.max, `${fieldPrefix}.max`);
      if (!(spec.min <= spec.mode && spec.mode <= spec.max)) {
        throw new UncertaintyEngineError(
          'INVALID_DISTRIBUTION_PARAMS',
          fieldPrefix,
          `Triangular distribution requires min <= mode <= max, received (${String(spec.min)}, ${String(spec.mode)}, ${String(spec.max)}).`,
        );
      }
      const { min, mode, max } = spec;
      const span = max - min;
      if (span === 0) {
        return {
          name: spec.name,
          sample: (): number => min,
        };
      }
      const fc = (mode - min) / span;
      const leftScale = span * (mode - min);
      const rightScale = span * (max - mode);
      return {
        name: spec.name,
        sample: (prng: SeededPrng): number => {
          const u = prng.nextUniform();
          if (u < fc) {
            return min + Math.sqrt(u * leftScale);
          }
          return max - Math.sqrt((1 - u) * rightScale);
        },
      };
    }

    case 'uniform': {
      assertFinite(spec.min, `${fieldPrefix}.min`);
      assertFinite(spec.max, `${fieldPrefix}.max`);
      if (spec.min > spec.max) {
        throw new UncertaintyEngineError(
          'INVALID_DISTRIBUTION_PARAMS',
          fieldPrefix,
          `Uniform distribution requires min <= max, received (${String(spec.min)}, ${String(spec.max)}).`,
        );
      }
      const { min, max } = spec;
      const span = max - min;
      return {
        name: spec.name,
        sample: (prng: SeededPrng): number => (span === 0 ? min : min + prng.nextUniform() * span),
      };
    }
  }
}

function computeSortedQuantile(sorted: Float64Array, q: number): number {
  const n = sorted.length;
  if (n === 0) {
    return Number.NaN;
  }
  if (n === 1) {
    return sorted[0] ?? Number.NaN;
  }
  const pos = q * (n - 1);
  const lowerIdx = Math.floor(pos);
  const upperIdx = Math.ceil(pos);
  const lowerVal = sorted[lowerIdx] ?? 0;
  const upperVal = sorted[upperIdx] ?? lowerVal;
  const weight = pos - lowerIdx;
  return lowerVal + weight * (upperVal - lowerVal);
}

/**
 * Executes a seeded, 100% deterministic Monte Carlo simulation across variables
 * with normal, lognormal, triangular, or uniform distributions.
 */
export function runDeterministicMonteCarlo(
  input: MonteCarloSimulationInput,
): MonteCarloSimulationResult {
  if (input.variables.length === 0) {
    throw new UncertaintyEngineError(
      'EMPTY_VARIABLES',
      'variables',
      'At least one stochastic input variable is required.',
    );
  }
  if (
    typeof input.iterations !== 'number' ||
    !Number.isInteger(input.iterations) ||
    input.iterations < 1 ||
    input.iterations > MAX_MONTE_CARLO_ITERATIONS
  ) {
    throw new UncertaintyEngineError(
      'INVALID_ITERATIONS',
      'iterations',
      `Iterations must be an integer between 1 and ${String(MAX_MONTE_CARLO_ITERATIONS)}, received ${String(input.iterations)}.`,
    );
  }
  if (input.threshold !== undefined) {
    assertFinite(input.threshold, 'threshold');
  }

  const prng = createSeededPrng(input.seed);
  const seenNames = new Set<string>();
  const samplers: CompiledSampler[] = [];

  for (let i = 0; i < input.variables.length; i += 1) {
    const variable = input.variables[i];
    if (variable === undefined) {
      continue;
    }
    const sampler = compileVariableSampler(variable, `variables[${String(i)}]`);
    if (seenNames.has(sampler.name)) {
      throw new UncertaintyEngineError(
        'DUPLICATE_VARIABLE_NAME',
        `variables[${String(i)}].name`,
        `Duplicate variable name "${sampler.name}".`,
      );
    }
    seenNames.add(sampler.name);
    samplers.push(sampler);
  }

  const samples = new Float64Array(input.iterations);
  const hasThreshold = input.threshold !== undefined;
  const thresholdVal = input.threshold ?? 0;
  let exceedanceCount = 0;

  // Welford's online algorithm for numerically stable mean and variance
  let mean = 0;
  let m2 = 0;

  for (let iter = 0; iter < input.iterations; iter += 1) {
    const draw: Record<string, number> = {};
    for (const sampler of samplers) {
      draw[sampler.name] = sampler.sample(prng);
    }

    const output = input.evaluateModel(draw);
    if (typeof output !== 'number' || !Number.isFinite(output)) {
      throw new UncertaintyEngineError(
        'NON_FINITE_MODEL_OUTPUT',
        'evaluateModel',
        `Model returned non-finite output ${String(output)} at iteration ${String(iter)}.`,
      );
    }

    samples[iter] = output;
    if (hasThreshold && output > thresholdVal) {
      exceedanceCount += 1;
    }

    const count = iter + 1;
    const delta = output - mean;
    mean += delta / count;
    const delta2 = output - mean;
    m2 += delta * delta2;
  }

  samples.sort();

  const stdDev =
    input.iterations > 1 ? Math.sqrt(Math.max(0, m2 / (input.iterations - 1))) : 0;

  return {
    iterations: input.iterations,
    seed: input.seed,
    mean: normalizeZero(mean),
    stdDev,
    min: normalizeZero(samples[0] ?? 0),
    max: normalizeZero(samples[input.iterations - 1] ?? 0),
    p5: normalizeZero(computeSortedQuantile(samples, 0.05)),
    p25: normalizeZero(computeSortedQuantile(samples, 0.25)),
    p50: normalizeZero(computeSortedQuantile(samples, 0.5)),
    p75: normalizeZero(computeSortedQuantile(samples, 0.75)),
    p95: normalizeZero(computeSortedQuantile(samples, 0.95)),
    threshold: hasThreshold ? thresholdVal : null,
    exceedanceCount: hasThreshold ? exceedanceCount : null,
    exceedanceProbability: hasThreshold ? exceedanceCount / input.iterations : null,
  };
}

// ---------------------------------------------------------------------------
// Part 3: Conjugate Bayesian Updating for Environmental Monitoring Campaigns
// ---------------------------------------------------------------------------

export interface NormalNormalBayesianInput {
  readonly priorMean: number;
  readonly priorStdDev: number; // > 0
  readonly observations: readonly number[];
  readonly measurementStdDev: number; // > 0
  readonly viThreshold?: number | undefined; // optional Intervention Value (VI)
  readonly credibleLevel?: number | undefined; // default 0.95
}

export interface NormalNormalBayesianResult {
  readonly model: 'normal-normal-conjugate';
  readonly observationCount: number;
  readonly sampleMean: number | null;
  readonly priorMean: number;
  readonly priorStdDev: number;
  readonly posteriorMean: number;
  readonly posteriorStdDev: number;
  readonly posteriorVariance: number;
  readonly priorWeight: number;
  readonly dataWeight: number;
  readonly uncertaintyReductionPct: number;
  readonly credibleLevel: number;
  readonly credibleInterval: readonly [number, number];
  readonly viThreshold: number | null;
  readonly priorProbExceedsVi: number | null;
  readonly probExceedsVi: number | null;
}

/**
 * Performs exact conjugate Normal-Normal Bayesian updating for an unknown mean
 * parameter (e.g., plume concentration or emission rate) given new campaign samples
 * with known measurement standard deviation.
 */
export function updateNormalNormalBayesian(
  input: NormalNormalBayesianInput,
): NormalNormalBayesianResult {
  assertFinite(input.priorMean, 'priorMean');
  assertPositiveFinite(input.priorStdDev, 'priorStdDev', 'INVALID_PRIOR_STD_DEV');
  assertPositiveFinite(
    input.measurementStdDev,
    'measurementStdDev',
    'INVALID_MEASUREMENT_STD_DEV',
  );

  const credibleLevel = input.credibleLevel ?? DEFAULT_CREDIBLE_LEVEL;
  assertCredibleLevel(credibleLevel, 'credibleLevel');

  if (input.viThreshold !== undefined) {
    assertFinite(input.viThreshold, 'viThreshold');
  }

  const n = input.observations.length;
  let sumObs = 0;
  for (let i = 0; i < n; i += 1) {
    const obs = input.observations[i];
    if (obs === undefined) {
      continue;
    }
    assertFinite(obs, `observations[${String(i)}]`);
    sumObs += obs;
  }

  const sampleMean = n > 0 ? normalizeZero(sumObs / n) : null;
  const stdRatio = input.priorStdDev / input.measurementStdDev;
  const precisionGainRatio = n * stdRatio * stdRatio;

  const priorWeight = 1 / (1 + precisionGainRatio);
  const dataWeight = precisionGainRatio / (1 + precisionGainRatio);

  const posteriorMean =
    sampleMean !== null
      ? normalizeZero(input.priorMean + dataWeight * (sampleMean - input.priorMean))
      : normalizeZero(input.priorMean);

  const posteriorStdDev = input.priorStdDev / Math.sqrt(1 + precisionGainRatio);
  const posteriorVariance = posteriorStdDev * posteriorStdDev;
  const uncertaintyReductionPct =
    ((input.priorStdDev - posteriorStdDev) / input.priorStdDev) * 100;

  const zCrit = normalQuantile(1 - (1 - credibleLevel) / 2);
  const halfInterval = zCrit * posteriorStdDev;
  const credibleInterval: readonly [number, number] = [
    normalizeZero(posteriorMean - halfInterval),
    normalizeZero(posteriorMean + halfInterval),
  ];

  const hasVi = input.viThreshold !== undefined;
  const viVal = input.viThreshold ?? 0;
  const priorProbExceedsVi = hasVi
    ? normalSurvival((viVal - input.priorMean) / input.priorStdDev)
    : null;
  const probExceedsVi = hasVi
    ? normalSurvival((viVal - posteriorMean) / posteriorStdDev)
    : null;

  return {
    model: 'normal-normal-conjugate',
    observationCount: n,
    sampleMean,
    priorMean: normalizeZero(input.priorMean),
    priorStdDev: input.priorStdDev,
    posteriorMean,
    posteriorStdDev,
    posteriorVariance,
    priorWeight,
    dataWeight,
    uncertaintyReductionPct,
    credibleLevel,
    credibleInterval,
    viThreshold: hasVi ? viVal : null,
    priorProbExceedsVi,
    probExceedsVi,
  };
}

export interface BetaBinomialComplianceInput {
  readonly priorAlpha: number; // > 0 (prior non-compliance / exceedance pseudo-count)
  readonly priorBeta: number; // > 0 (prior compliance pseudo-count)
  readonly compliantCount: number; // integer >= 0
  readonly exceededCount: number; // integer >= 0
  readonly credibleLevel?: number | undefined; // default 0.95
  readonly targetMaxNonComplianceRate?: number | undefined; // optional rate r in [0, 1] for P(p > r)
}

export interface BetaBinomialComplianceResult {
  readonly model: 'beta-binomial-conjugate';
  readonly priorAlpha: number;
  readonly priorBeta: number;
  readonly compliantCount: number;
  readonly exceededCount: number;
  readonly totalObservations: number;
  readonly posteriorAlpha: number;
  readonly posteriorBeta: number;
  readonly priorNonComplianceMean: number;
  readonly posteriorNonComplianceMean: number;
  readonly posteriorComplianceMean: number;
  readonly posteriorMedian: number;
  readonly posteriorStdDev: number;
  readonly credibleLevel: number;
  readonly credibleInterval: readonly [number, number];
  readonly credibleIntervalLower: number;
  readonly credibleIntervalUpper: number;
  readonly targetMaxNonComplianceRate: number | null;
  readonly probExceedsTargetRate: number | null;
}

/**
 * Performs exact conjugate Beta-Binomial Bayesian updating for environmental
 * non-compliance (exceedance) rate p ~ Beta(alpha, beta), returning posterior mean,
 * median, dispersion, and exact equal-tailed credible interval (default 95%).
 */
export function updateBetaBinomialCompliance(
  input: BetaBinomialComplianceInput,
): BetaBinomialComplianceResult {
  assertPositiveFinite(input.priorAlpha, 'priorAlpha', 'INVALID_BETA_PARAMS');
  assertPositiveFinite(input.priorBeta, 'priorBeta', 'INVALID_BETA_PARAMS');
  assertNonNegativeInteger(input.compliantCount, 'compliantCount', 'INVALID_TRIAL_COUNTS');
  assertNonNegativeInteger(input.exceededCount, 'exceededCount', 'INVALID_TRIAL_COUNTS');

  const credibleLevel = input.credibleLevel ?? DEFAULT_CREDIBLE_LEVEL;
  assertCredibleLevel(credibleLevel, 'credibleLevel');

  if (input.targetMaxNonComplianceRate !== undefined) {
    assertFinite(input.targetMaxNonComplianceRate, 'targetMaxNonComplianceRate');
    if (input.targetMaxNonComplianceRate < 0 || input.targetMaxNonComplianceRate > 1) {
      throw new UncertaintyEngineError(
        'INVALID_PROBABILITY_INPUT',
        'targetMaxNonComplianceRate',
        `Target maximum non-compliance rate must lie within [0, 1], received ${String(input.targetMaxNonComplianceRate)}.`,
      );
    }
  }

  const posteriorAlpha = input.priorAlpha + input.exceededCount;
  const posteriorBeta = input.priorBeta + input.compliantCount;
  const priorSum = input.priorAlpha + input.priorBeta;
  const postSum = posteriorAlpha + posteriorBeta;

  const priorNonComplianceMean = input.priorAlpha / priorSum;
  const posteriorNonComplianceMean = posteriorAlpha / postSum;
  const posteriorComplianceMean = posteriorBeta / postSum;
  const posteriorVariance =
    (posteriorAlpha * posteriorBeta) / (postSum * postSum * (postSum + 1));
  const posteriorStdDev = Math.sqrt(posteriorVariance);

  const tail = (1 - credibleLevel) / 2;
  const credibleIntervalLower = betaQuantile(tail, posteriorAlpha, posteriorBeta);
  const credibleIntervalUpper = betaQuantile(1 - tail, posteriorAlpha, posteriorBeta);
  const posteriorMedian = betaQuantile(0.5, posteriorAlpha, posteriorBeta);

  const hasTarget = input.targetMaxNonComplianceRate !== undefined;
  const targetRate = input.targetMaxNonComplianceRate ?? 0;
  const probExceedsTargetRate = hasTarget
    ? Math.min(
        1,
        Math.max(0, 1 - regularizedIncompleteBeta(targetRate, posteriorAlpha, posteriorBeta)),
      )
    : null;

  return {
    model: 'beta-binomial-conjugate',
    priorAlpha: input.priorAlpha,
    priorBeta: input.priorBeta,
    compliantCount: input.compliantCount,
    exceededCount: input.exceededCount,
    totalObservations: input.compliantCount + input.exceededCount,
    posteriorAlpha,
    posteriorBeta,
    priorNonComplianceMean,
    posteriorNonComplianceMean,
    posteriorComplianceMean,
    posteriorMedian,
    posteriorStdDev,
    credibleLevel,
    credibleInterval: [credibleIntervalLower, credibleIntervalUpper],
    credibleIntervalLower,
    credibleIntervalUpper,
    targetMaxNonComplianceRate: hasTarget ? targetRate : null,
    probExceedsTargetRate,
  };
}
