// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-019).
// Deterministic 3D experimental/theoretical variography, Ordinary Kriging, and LOOCV engine
// formulated from classical geostatistics (Matheron; Journel & Huijbregts; Deutsch & Journel GSLIB).

import type { SpatialPoint3D } from '../contracts/types.ts';

export type VariogramModel = 'spherical' | 'exponential' | 'gaussian';

export type GeostatisticsErrorCode =
  | 'INVALID_VARIOGRAM_PARAMS'
  | 'INVALID_DISTANCE'
  | 'INVALID_LAG_CONFIG'
  | 'INVALID_KRIGING_OPTIONS'
  | 'INSUFFICIENT_SAMPLES'
  | 'INVALID_SAMPLE_DATA'
  | 'INVALID_TARGET_POINT'
  | 'SINGULAR_KRIGING_SYSTEM';

export class GeostatisticsError extends Error {
  readonly code: GeostatisticsErrorCode;

  constructor(code: GeostatisticsErrorCode, message: string) {
    super(message);
    this.name = 'GeostatisticsError';
    this.code = code;
  }
}

export interface VariogramParams {
  readonly model: VariogramModel;
  readonly nugget: number; // C0 >= 0 (micro-scale variance + measurement error)
  readonly sill: number; // C0 + C >= nugget (total plateau semivariance)
  readonly rangeM: number; // a > 0 (practical range in meters)
  readonly verticalScaleFactor?: number; // kz > 0 (default 1; scales |dz| in 3D anisotropic distance)
}

export interface GeostatisticalSample3D {
  readonly id?: string;
  readonly point: SpatialPoint3D;
  readonly value: number;
}

export interface ExperimentalVariogramOptions {
  readonly lagWidthM: number;
  readonly lagCount: number;
  readonly maxDistanceM?: number;
  readonly verticalScaleFactor?: number;
}

export interface ExperimentalVariogramBin {
  readonly lagIndex: number;
  readonly lagStartM: number;
  readonly lagEndM: number;
  readonly lagCenterM: number;
  readonly meanDistanceM: number;
  readonly semivariance: number;
  readonly gamma: number;
  readonly pairCount: number;
}

export interface ExperimentalVariogramResult {
  readonly bins: readonly ExperimentalVariogramBin[];
  readonly lagWidthM: number;
  readonly lagCount: number;
  readonly maxDistanceM: number;
  readonly totalPairs: number;
  readonly sampleVariance: number;
}

export interface FitVariogramOptions {
  readonly verticalScaleFactor?: number;
  readonly lagWidthM?: number;
  readonly lagCount?: number;
  readonly maxDistanceM?: number;
}

export interface FittedVariogramResult extends VariogramParams {
  readonly model: VariogramModel;
  readonly nugget: number;
  readonly sill: number;
  readonly rangeM: number;
  readonly verticalScaleFactor: number;
  readonly partialSill: number;
  readonly weightedSse: number;
  readonly rmse: number;
  readonly experimental: ExperimentalVariogramResult;
}

export interface OrdinaryKrigingOptions {
  readonly coincidentToleranceM?: number;
  readonly maxNeighbors?: number;
}

export interface OrdinaryKrigingResult {
  readonly estimate: number;
  readonly krigingVariance: number;
  readonly krigingStdDev: number;
  readonly weights: readonly number[];
  readonly lagrangeMultiplier: number;
  readonly nearestSampleDistanceM: number;
  readonly outsideVariogramRange: boolean;
  readonly collapsedDuplicateGroups: number;
  readonly usedRegularization: boolean;
}

export interface KrigingCrossValidationResidual {
  readonly sampleIndex: number;
  readonly sampleId: string;
  readonly point: SpatialPoint3D;
  readonly observed: number;
  readonly predicted: number;
  readonly residual: number;
  readonly absoluteError: number;
  readonly krigingVariance: number;
  readonly krigingStdDev: number;
  readonly standardizedResidual: number | null;
  readonly outsideVariogramRange: boolean;
}

export interface KrigingCrossValidationResult {
  readonly sampleCount: number;
  readonly mae: number;
  readonly rmse: number;
  readonly bias: number;
  readonly rSquared: number;
  readonly meanSquaredStandardizedError: number | null;
  readonly residuals: readonly KrigingCrossValidationResidual[];
}

const DEFAULT_COINCIDENT_TOLERANCE_M = 1e-9;
const PRACTICAL_RANGE_EXPONENT = 3; // GSLIB convention: 1 - exp(-3) ~= 0.9502 at h = rangeM
const GOLDEN_RATIO_CONJUGATE = (Math.sqrt(5) - 1) / 2;
const REGULARIZATION_SCHEDULE: readonly number[] = [0, 1e-10, 1e-8, 1e-6, 1e-4];

interface SpatialCluster {
  readonly point: SpatialPoint3D;
  readonly meanValue: number;
  readonly memberIndices: readonly number[];
  readonly firstSampleIndex: number;
}

interface MutableSpatialCluster {
  sumX: number;
  sumY: number;
  sumZ: number;
  sumValue: number;
  readonly memberIndices: number[];
  readonly firstSampleIndex: number;
  readonly anchor: SpatialPoint3D;
}

interface LinearSolveSuccess {
  readonly ok: true;
  readonly solution: Float64Array;
  readonly maxResidual: number;
}

interface LinearSolveFailure {
  readonly ok: false;
  readonly reason: 'singular' | 'non_finite';
}

type LinearSolveOutcome = LinearSolveSuccess | LinearSolveFailure;

interface WeightedBinObservation {
  readonly distanceM: number;
  readonly semivariance: number;
  readonly weight: number;
}

interface NnlsFitCandidate {
  readonly nugget: number;
  readonly partialSill: number;
  readonly sill: number;
  readonly weightedSse: number;
}

function isSupportedVariogramModel(model: string): model is VariogramModel {
  return model === 'spherical' || model === 'exponential' || model === 'gaussian';
}

function validatePoint3D(point: SpatialPoint3D, code: GeostatisticsErrorCode, label: string): void {
  if (
    !Number.isFinite(point.x) ||
    !Number.isFinite(point.y) ||
    !Number.isFinite(point.z)
  ) {
    throw new GeostatisticsError(code, `${label} coordinates must be finite numbers.`);
  }
}

function validateVerticalScaleFactor(verticalScaleFactor: number | undefined): number {
  if (verticalScaleFactor === undefined) {
    return 1;
  }
  if (!Number.isFinite(verticalScaleFactor) || verticalScaleFactor <= 0) {
    throw new GeostatisticsError(
      'INVALID_VARIOGRAM_PARAMS',
      `verticalScaleFactor must be a finite positive number (received ${String(verticalScaleFactor)}).`,
    );
  }
  return verticalScaleFactor;
}

function validateVariogramParams(params: VariogramParams): {
  readonly model: VariogramModel;
  readonly nugget: number;
  readonly sill: number;
  readonly partialSill: number;
  readonly rangeM: number;
  readonly verticalScaleFactor: number;
} {
  if (!isSupportedVariogramModel(params.model)) {
    throw new GeostatisticsError(
      'INVALID_VARIOGRAM_PARAMS',
      `Unsupported variogram model "${String(params.model)}".`,
    );
  }
  if (!Number.isFinite(params.nugget) || params.nugget < 0) {
    throw new GeostatisticsError(
      'INVALID_VARIOGRAM_PARAMS',
      `Variogram nugget must be finite and >= 0 (received ${String(params.nugget)}).`,
    );
  }
  if (!Number.isFinite(params.sill) || params.sill < params.nugget) {
    throw new GeostatisticsError(
      'INVALID_VARIOGRAM_PARAMS',
      `Variogram sill must be finite and >= nugget (sill=${String(params.sill)}, nugget=${String(params.nugget)}).`,
    );
  }
  if (!Number.isFinite(params.rangeM) || params.rangeM <= 0) {
    throw new GeostatisticsError(
      'INVALID_VARIOGRAM_PARAMS',
      `Variogram rangeM must be finite and > 0 (received ${String(params.rangeM)}).`,
    );
  }
  const verticalScaleFactor = validateVerticalScaleFactor(params.verticalScaleFactor);

  return {
    model: params.model,
    nugget: params.nugget,
    sill: params.sill,
    partialSill: params.sill - params.nugget,
    rangeM: params.rangeM,
    verticalScaleFactor,
  };
}

function validateSamples(samples: readonly GeostatisticalSample3D[]): void {
  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i];
    if (sample === undefined) {
      throw new GeostatisticsError('INVALID_SAMPLE_DATA', `Missing sample at index ${i}.`);
    }
    validatePoint3D(sample.point, 'INVALID_SAMPLE_DATA', `Sample[${i}]`);
    if (!Number.isFinite(sample.value)) {
      throw new GeostatisticsError(
        'INVALID_SAMPLE_DATA',
        `Sample[${i}] value must be finite (received ${String(sample.value)}).`,
      );
    }
  }
}

function computeSampleVariance(samples: readonly GeostatisticalSample3D[]): number {
  const n = samples.length;
  if (n < 2) {
    return 0;
  }
  let mean = 0;
  for (const sample of samples) {
    mean += sample.value;
  }
  mean /= n;

  let sumSquaredDiff = 0;
  for (const sample of samples) {
    const diff = sample.value - mean;
    sumSquaredDiff += diff * diff;
  }
  return sumSquaredDiff / (n - 1);
}

/**
 * Computes 3D distance with optional geometric vertical anisotropy scaling:
 * h_aniso = sqrt((dx)^2 + (dy)^2 + (verticalScaleFactor * dz)^2).
 */
export function computeAnisotropicDistance3D(
  a: SpatialPoint3D,
  b: SpatialPoint3D,
  verticalScaleFactor?: number,
): number {
  validatePoint3D(a, 'INVALID_DISTANCE', 'Point A');
  validatePoint3D(b, 'INVALID_DISTANCE', 'Point B');
  const kz = validateVerticalScaleFactor(verticalScaleFactor);
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = (a.z - b.z) * kz;
  return Math.hypot(dx, dy, dz);
}

/**
 * Evaluates the normalized unit structural semivariogram g(h / rangeM) in [0, 1] for h >= 0.
 */
function evaluateUnitStructure(
  distanceM: number,
  rangeM: number,
  model: VariogramModel,
): number {
  if (distanceM <= 0) {
    return 0;
  }
  const ratio = distanceM / rangeM;
  if (model === 'spherical') {
    if (ratio >= 1) {
      return 1;
    }
    return 1.5 * ratio - 0.5 * ratio * ratio * ratio;
  }
  if (model === 'exponential') {
    return 1 - Math.exp(-PRACTICAL_RANGE_EXPONENT * ratio);
  }
  return 1 - Math.exp(-PRACTICAL_RANGE_EXPONENT * ratio * ratio);
}

/**
 * Evaluates a theoretical semivariogram gamma(h) at scalar distance h >= 0.
 * Strictly obeys gamma(0) = 0, lim_{h->0+} gamma(h) = nugget, and lim_{h->inf} gamma(h) = sill.
 */
export function evaluateSemivariogram(distanceM: number, params: VariogramParams): number {
  if (!Number.isFinite(distanceM) || distanceM < 0) {
    throw new GeostatisticsError(
      'INVALID_DISTANCE',
      `Semivariogram distanceM must be finite and >= 0 (received ${String(distanceM)}).`,
    );
  }
  const validated = validateVariogramParams(params);
  if (distanceM === 0) {
    return 0;
  }
  const unitStructure = evaluateUnitStructure(distanceM, validated.rangeM, validated.model);
  return validated.nugget + validated.partialSill * unitStructure;
}

/**
 * Evaluates the theoretical semivariogram between two 3D points applying verticalScaleFactor.
 */
export function evaluateSemivariogram3D(
  a: SpatialPoint3D,
  b: SpatialPoint3D,
  params: VariogramParams,
): number {
  const validated = validateVariogramParams(params);
  const distanceM = computeAnisotropicDistance3D(a, b, validated.verticalScaleFactor);
  return evaluateSemivariogram(distanceM, params);
}

/**
 * Evaluates the stationary covariance function C(h) = sill - gamma(h).
 */
export function evaluateCovariance(distanceM: number, params: VariogramParams): number {
  const validated = validateVariogramParams(params);
  const gamma = evaluateSemivariogram(distanceM, params);
  return Math.max(0, validated.sill - gamma);
}

/**
 * Computes the classical Matheron experimental semivariogram gamma(h) and pair counts
 * across uniform distance lags.
 */
export function computeExperimentalVariogram(
  samples: readonly GeostatisticalSample3D[],
  options: ExperimentalVariogramOptions,
): ExperimentalVariogramResult {
  validateSamples(samples);

  if (!Number.isFinite(options.lagWidthM) || options.lagWidthM <= 0) {
    throw new GeostatisticsError(
      'INVALID_LAG_CONFIG',
      `lagWidthM must be finite and > 0 (received ${String(options.lagWidthM)}).`,
    );
  }
  if (
    !Number.isInteger(options.lagCount) ||
    !Number.isFinite(options.lagCount) ||
    options.lagCount < 1
  ) {
    throw new GeostatisticsError(
      'INVALID_LAG_CONFIG',
      `lagCount must be a positive integer (received ${String(options.lagCount)}).`,
    );
  }
  if (
    options.maxDistanceM !== undefined &&
    (!Number.isFinite(options.maxDistanceM) || options.maxDistanceM <= 0)
  ) {
    throw new GeostatisticsError(
      'INVALID_LAG_CONFIG',
      `maxDistanceM must be finite and > 0 (received ${String(options.maxDistanceM)}).`,
    );
  }
  const verticalScaleFactor = validateVerticalScaleFactor(options.verticalScaleFactor);

  const naturalMaxDistanceM = options.lagWidthM * options.lagCount;
  const effectiveMaxDistanceM =
    options.maxDistanceM !== undefined
      ? Math.min(naturalMaxDistanceM, options.maxDistanceM)
      : naturalMaxDistanceM;

  const pairCounts = new Float64Array(options.lagCount);
  const distanceSums = new Float64Array(options.lagCount);
  const squaredDiffSums = new Float64Array(options.lagCount);

  let totalPairs = 0;
  const boundaryTolerance = 1e-12;

  for (let i = 0; i < samples.length - 1; i += 1) {
    const sampleI = samples[i];
    if (sampleI === undefined) {
      continue;
    }
    for (let j = i + 1; j < samples.length; j += 1) {
      const sampleJ = samples[j];
      if (sampleJ === undefined) {
        continue;
      }

      const dx = sampleI.point.x - sampleJ.point.x;
      const dy = sampleI.point.y - sampleJ.point.y;
      const dz = (sampleI.point.z - sampleJ.point.z) * verticalScaleFactor;
      const distanceM = Math.hypot(dx, dy, dz);

      if (distanceM > effectiveMaxDistanceM + boundaryTolerance) {
        continue;
      }

      let binIndex = distanceM === 0 ? 0 : Math.ceil(distanceM / options.lagWidthM) - 1;
      if (binIndex < 0) {
        binIndex = 0;
      }
      if (binIndex >= options.lagCount) {
        if (distanceM <= effectiveMaxDistanceM + boundaryTolerance) {
          binIndex = options.lagCount - 1;
        } else {
          continue;
        }
      }

      const prevCount = pairCounts[binIndex] ?? 0;
      const prevDist = distanceSums[binIndex] ?? 0;
      const prevSqDiff = squaredDiffSums[binIndex] ?? 0;
      const valueDiff = sampleI.value - sampleJ.value;

      pairCounts[binIndex] = prevCount + 1;
      distanceSums[binIndex] = prevDist + distanceM;
      squaredDiffSums[binIndex] = prevSqDiff + valueDiff * valueDiff;
      totalPairs += 1;
    }
  }

  const bins: ExperimentalVariogramBin[] = [];
  for (let k = 0; k < options.lagCount; k += 1) {
    const lagStartM = k * options.lagWidthM;
    const lagEndM = (k + 1) * options.lagWidthM;
    const lagCenterM = (lagStartM + lagEndM) * 0.5;
    const count = Math.round(pairCounts[k] ?? 0);
    const meanDistanceM = count > 0 ? (distanceSums[k] ?? 0) / count : lagCenterM;
    const semivariance = count > 0 ? (squaredDiffSums[k] ?? 0) / (2 * count) : 0;

    bins.push({
      lagIndex: k,
      lagStartM,
      lagEndM,
      lagCenterM,
      meanDistanceM,
      semivariance,
      gamma: semivariance,
      pairCount: count,
    });
  }

  return {
    bins,
    lagWidthM: options.lagWidthM,
    lagCount: options.lagCount,
    maxDistanceM: effectiveMaxDistanceM,
    totalPairs,
    sampleVariance: computeSampleVariance(samples),
  };
}

function evaluateWeightedSse(
  observations: readonly WeightedBinObservation[],
  structures: readonly number[],
  nugget: number,
  partialSill: number,
): number {
  let sse = 0;
  for (let i = 0; i < observations.length; i += 1) {
    const obs = observations[i];
    const g = structures[i];
    if (obs === undefined || g === undefined) {
      continue;
    }
    const predicted = nugget + partialSill * g;
    const diff = predicted - obs.semivariance;
    sse += obs.weight * diff * diff;
  }
  return sse;
}

/**
 * Exact globally optimal 2-variable Non-Negative Weighted Least Squares (C0 >= 0, C >= 0)
 * for a fixed range parameter a, using closed-form KKT boundary inspection.
 */
function solveNuggetAndPartialSillNnls(
  observations: readonly WeightedBinObservation[],
  rangeM: number,
  model: VariogramModel,
): NnlsFitCandidate {
  const structures: number[] = [];
  let s11 = 0;
  let s12 = 0;
  let s22 = 0;
  let b1 = 0;
  let b2 = 0;

  for (const obs of observations) {
    const g = evaluateUnitStructure(obs.distanceM, rangeM, model);
    structures.push(g);
    s11 += obs.weight;
    s12 += obs.weight * g;
    s22 += obs.weight * g * g;
    b1 += obs.weight * obs.semivariance;
    b2 += obs.weight * g * obs.semivariance;
  }

  const candidates: Array<{ readonly nugget: number; readonly partialSill: number }> = [
    { nugget: 0, partialSill: 0 },
  ];

  // Unconstrained interior KKT candidate
  const det = s11 * s22 - s12 * s12;
  if (det > 1e-15 * Math.max(1, s11 * s22)) {
    const c0 = (s22 * b1 - s12 * b2) / det;
    const c = (-s12 * b1 + s11 * b2) / det;
    if (c0 >= 0 && c >= 0 && Number.isFinite(c0) && Number.isFinite(c)) {
      candidates.push({ nugget: c0, partialSill: c });
    }
  }

  // Boundary C0 = 0, C >= 0
  if (s22 > 1e-15) {
    const cOnly = Math.max(0, b2 / s22);
    if (Number.isFinite(cOnly)) {
      candidates.push({ nugget: 0, partialSill: cOnly });
    }
  }

  // Boundary C = 0, C0 >= 0 (pure nugget)
  if (s11 > 1e-15) {
    const c0Only = Math.max(0, b1 / s11);
    if (Number.isFinite(c0Only)) {
      candidates.push({ nugget: c0Only, partialSill: 0 });
    }
  }

  let bestNugget = 0;
  let bestPartialSill = 0;
  let bestSse = Number.POSITIVE_INFINITY;

  for (const candidate of candidates) {
    const sse = evaluateWeightedSse(observations, structures, candidate.nugget, candidate.partialSill);
    if (sse < bestSse) {
      bestSse = sse;
      bestNugget = candidate.nugget;
      bestPartialSill = candidate.partialSill;
    }
  }

  const sill = bestNugget + bestPartialSill;
  const cleanNugget = bestNugget <= 1e-15 * Math.max(1, sill) ? 0 : bestNugget;
  const cleanPartialSill = bestPartialSill <= 1e-15 * Math.max(1, sill) ? 0 : bestPartialSill;

  return {
    nugget: cleanNugget,
    partialSill: cleanPartialSill,
    sill: cleanNugget + cleanPartialSill,
    weightedSse: bestSse,
  };
}

/**
 * Fits theoretical variogram parameters (nugget, sill, rangeM) deterministically from an
 * experimental variogram using Variable Projection (exact 2D NNLS + coarse grid + golden-section search).
 */
export function fitVariogramFromExperimental(
  experimental: ExperimentalVariogramResult,
  modelType: VariogramModel,
  verticalScaleFactor?: number,
): FittedVariogramResult {
  if (!isSupportedVariogramModel(modelType)) {
    throw new GeostatisticsError(
      'INVALID_VARIOGRAM_PARAMS',
      `Unsupported variogram model "${String(modelType)}".`,
    );
  }
  const kz = validateVerticalScaleFactor(verticalScaleFactor);

  const nonEmptyBins = experimental.bins.filter((bin) => bin.pairCount > 0);
  if (nonEmptyBins.length === 0) {
    throw new GeostatisticsError(
      'INSUFFICIENT_SAMPLES',
      'Cannot fit theoretical variogram from an experimental variogram with zero pairs.',
    );
  }

  let maxBinDistance = 0;
  let minPositiveDistance = Number.POSITIVE_INFINITY;
  let maxGamma = 0;

  for (const bin of nonEmptyBins) {
    if (bin.meanDistanceM > maxBinDistance) {
      maxBinDistance = bin.meanDistanceM;
    }
    if (bin.meanDistanceM > 0 && bin.meanDistanceM < minPositiveDistance) {
      minPositiveDistance = bin.meanDistanceM;
    }
    if (bin.semivariance > maxGamma) {
      maxGamma = bin.semivariance;
    }
  }

  // Degenerate constant field (zero variance across all lags)
  if (maxGamma <= 1e-15 && experimental.sampleVariance <= 1e-15) {
    const fallbackRange = maxBinDistance > 0 ? maxBinDistance * 0.5 : Math.max(experimental.lagWidthM, 1);
    return {
      model: modelType,
      nugget: 0,
      sill: 0,
      rangeM: fallbackRange,
      verticalScaleFactor: kz,
      partialSill: 0,
      weightedSse: 0,
      rmse: 0,
      experimental,
    };
  }

  // Degenerate all-coincident samples (only zero-distance pairs exist)
  if (maxBinDistance <= 1e-12 || !Number.isFinite(minPositiveDistance)) {
    const pureNugget = Math.max(maxGamma, experimental.sampleVariance);
    return {
      model: modelType,
      nugget: pureNugget,
      sill: pureNugget,
      rangeM: Math.max(experimental.lagWidthM, 1),
      verticalScaleFactor: kz,
      partialSill: 0,
      weightedSse: 0,
      rmse: 0,
      experimental,
    };
  }

  // Single positive-distance bin: anchor sill and range directly
  if (nonEmptyBins.length === 1) {
    const onlyBin = nonEmptyBins[0];
    const fittedSill = Math.max(onlyBin?.semivariance ?? 0, experimental.sampleVariance);
    const fittedRange = Math.max(onlyBin?.meanDistanceM ?? experimental.lagWidthM, 1e-6);
    return {
      model: modelType,
      nugget: 0,
      sill: fittedSill,
      rangeM: fittedRange,
      verticalScaleFactor: kz,
      partialSill: fittedSill,
      weightedSse: 0,
      rmse: 0,
      experimental,
    };
  }

  // Build weighted bin observations favoring shorter lags and higher pair counts
  const observations: WeightedBinObservation[] = [];
  for (const bin of nonEmptyBins) {
    const normalizedLag = Math.max(bin.meanDistanceM / maxBinDistance, 0.15);
    const weight = bin.pairCount / normalizedLag;
    observations.push({
      distanceM: bin.meanDistanceM,
      semivariance: bin.semivariance,
      weight,
    });
  }

  const rangeMin = Math.max(minPositiveDistance * 0.5, 1e-6);
  const rangeMax = Math.max(maxBinDistance * 2.0, rangeMin * 2.0);

  // Stage 1: Deterministic 64-point log-spaced coarse sweep
  const gridSteps = 64;
  const logRatio = Math.log(rangeMax / rangeMin);
  const gridRanges: number[] = [];

  let bestGridIndex = 0;
  let bestRangeM = rangeMin;
  let bestFit = solveNuggetAndPartialSillNnls(observations, rangeMin, modelType);

  for (let idx = 0; idx < gridSteps; idx += 1) {
    const candidateRange = rangeMin * Math.exp((logRatio * idx) / (gridSteps - 1));
    gridRanges.push(candidateRange);
    const fit = solveNuggetAndPartialSillNnls(observations, candidateRange, modelType);
    if (fit.weightedSse < bestFit.weightedSse) {
      bestFit = fit;
      bestRangeM = candidateRange;
      bestGridIndex = idx;
    }
  }

  // Stage 2: Deterministic Golden-Section Search inside the best coarse bracket
  let lo = bestGridIndex > 0 ? (gridRanges[bestGridIndex - 1] ?? rangeMin) : rangeMin;
  let hi = bestGridIndex < gridSteps - 1 ? (gridRanges[bestGridIndex + 1] ?? rangeMax) : rangeMax;

  let cRange = hi - GOLDEN_RATIO_CONJUGATE * (hi - lo);
  let dRange = lo + GOLDEN_RATIO_CONJUGATE * (hi - lo);
  let cFit = solveNuggetAndPartialSillNnls(observations, cRange, modelType);
  let dFit = solveNuggetAndPartialSillNnls(observations, dRange, modelType);

  const goldenIterations = 40;
  for (let iter = 0; iter < goldenIterations; iter += 1) {
    if (cFit.weightedSse <= dFit.weightedSse) {
      hi = dRange;
      dRange = cRange;
      dFit = cFit;
      cRange = hi - GOLDEN_RATIO_CONJUGATE * (hi - lo);
      cFit = solveNuggetAndPartialSillNnls(observations, cRange, modelType);
    } else {
      lo = cRange;
      cRange = dRange;
      cFit = dFit;
      dRange = lo + GOLDEN_RATIO_CONJUGATE * (hi - lo);
      dFit = solveNuggetAndPartialSillNnls(observations, dRange, modelType);
    }
  }

  const midRange = (lo + hi) * 0.5;
  const midFit = solveNuggetAndPartialSillNnls(observations, midRange, modelType);
  if (midFit.weightedSse < bestFit.weightedSse) {
    bestFit = midFit;
    bestRangeM = midRange;
  }

  const fittedParams: VariogramParams = {
    model: modelType,
    nugget: bestFit.nugget,
    sill: bestFit.sill,
    rangeM: bestRangeM,
    verticalScaleFactor: kz,
  };

  let squaredErrorSum = 0;
  for (const bin of nonEmptyBins) {
    const predicted =
      bin.meanDistanceM === 0
        ? bestFit.nugget
        : evaluateSemivariogram(bin.meanDistanceM, fittedParams);
    const diff = predicted - bin.semivariance;
    squaredErrorSum += diff * diff;
  }
  const rmse = Math.sqrt(squaredErrorSum / nonEmptyBins.length);

  return {
    model: modelType,
    nugget: bestFit.nugget,
    sill: bestFit.sill,
    rangeM: bestRangeM,
    verticalScaleFactor: kz,
    partialSill: bestFit.partialSill,
    weightedSse: bestFit.weightedSse,
    rmse,
    experimental,
  };
}

/**
 * Computes an experimental variogram from 3D samples and deterministically fits
 * theoretical parameters (nugget, sill, rangeM) with zero external dependencies.
 */
export function fitVariogramParameters(
  samples: readonly GeostatisticalSample3D[],
  modelType: VariogramModel,
  options?: FitVariogramOptions,
): FittedVariogramResult {
  if (!isSupportedVariogramModel(modelType)) {
    throw new GeostatisticsError(
      'INVALID_VARIOGRAM_PARAMS',
      `Unsupported variogram model "${String(modelType)}".`,
    );
  }
  validateSamples(samples);
  if (samples.length < 2) {
    throw new GeostatisticsError(
      'INSUFFICIENT_SAMPLES',
      `At least 2 samples are required to fit variogram parameters (received ${samples.length}).`,
    );
  }

  const verticalScaleFactor = validateVerticalScaleFactor(options?.verticalScaleFactor);

  // Measure pairwise distance span to derive robust automatic lag binning when unspecified
  let maxPairDistance = 0;
  for (let i = 0; i < samples.length - 1; i += 1) {
    const sampleI = samples[i];
    if (sampleI === undefined) {
      continue;
    }
    for (let j = i + 1; j < samples.length; j += 1) {
      const sampleJ = samples[j];
      if (sampleJ === undefined) {
        continue;
      }
      const dx = sampleI.point.x - sampleJ.point.x;
      const dy = sampleI.point.y - sampleJ.point.y;
      const dz = (sampleI.point.z - sampleJ.point.z) * verticalScaleFactor;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > maxPairDistance) {
        maxPairDistance = dist;
      }
    }
  }

  // Handle all-coincident samples gracefully
  if (maxPairDistance <= 1e-12) {
    const experimental = computeExperimentalVariogram(samples, {
      lagWidthM: options?.lagWidthM ?? 1,
      lagCount: options?.lagCount ?? 1,
      verticalScaleFactor,
    });
    return fitVariogramFromExperimental(experimental, modelType, verticalScaleFactor);
  }

  const totalPairCount = (samples.length * (samples.length - 1)) / 2;
  const defaultCutoffRatio = samples.length <= 8 ? 1.0 : 0.75;
  const lagCount =
    options?.lagCount ??
    Math.max(4, Math.min(14, Math.floor(Math.sqrt(totalPairCount))));
  const maxDistanceM =
    options?.maxDistanceM ??
    (options?.lagWidthM !== undefined
      ? options.lagWidthM * lagCount
      : maxPairDistance * defaultCutoffRatio);
  const lagWidthM = options?.lagWidthM ?? maxDistanceM / lagCount;

  let experimental = computeExperimentalVariogram(samples, {
    lagWidthM,
    lagCount,
    maxDistanceM,
    verticalScaleFactor,
  });

  // Fallback to full distance span if automatic cutoff yielded fewer than 2 populated bins
  const populatedCount = experimental.bins.filter((bin) => bin.pairCount > 0).length;
  if (
    populatedCount < 2 &&
    options?.maxDistanceM === undefined &&
    options?.lagWidthM === undefined
  ) {
    const fullLagCount = Math.max(2, Math.min(lagCount, totalPairCount));
    experimental = computeExperimentalVariogram(samples, {
      lagWidthM: maxPairDistance / fullLagCount,
      lagCount: fullLagCount,
      maxDistanceM: maxPairDistance,
      verticalScaleFactor,
    });
  }

  return fitVariogramFromExperimental(experimental, modelType, verticalScaleFactor);
}

function getMatrixEntry(matrix: Float64Array, stride: number, row: number, col: number): number {
  const value = matrix[row * stride + col];
  if (value === undefined) {
    throw new GeostatisticsError(
      'SINGULAR_KRIGING_SYSTEM',
      `Matrix access out of bounds at (${row}, ${col}).`,
    );
  }
  return value;
}

function getVectorEntry(vector: Float64Array, index: number): number {
  const value = vector[index];
  if (value === undefined) {
    throw new GeostatisticsError(
      'SINGULAR_KRIGING_SYSTEM',
      `Vector access out of bounds at (${index}).`,
    );
  }
  return value;
}

/**
 * Solves A * x = b via Gaussian elimination with partial pivoting and verifies the
 * infinity-norm residual against the unmutated source system.
 */
function solveLinearSystemGaussian(
  sourceMatrix: Float64Array,
  sourceRhs: Float64Array,
  size: number,
  pivotTolerance: number,
): LinearSolveOutcome {
  const a = new Float64Array(sourceMatrix);
  const b = new Float64Array(sourceRhs);

  for (let col = 0; col < size; col += 1) {
    let pivotRow = col;
    let pivotAbs = Math.abs(getMatrixEntry(a, size, col, col));

    for (let row = col + 1; row < size; row += 1) {
      const candidateAbs = Math.abs(getMatrixEntry(a, size, row, col));
      if (candidateAbs > pivotAbs) {
        pivotAbs = candidateAbs;
        pivotRow = row;
      }
    }

    if (!Number.isFinite(pivotAbs) || pivotAbs <= pivotTolerance) {
      return { ok: false, reason: 'singular' };
    }

    if (pivotRow !== col) {
      for (let j = col; j < size; j += 1) {
        const tmp = getMatrixEntry(a, size, col, j);
        a[col * size + j] = getMatrixEntry(a, size, pivotRow, j);
        a[pivotRow * size + j] = tmp;
      }
      const tmpB = getVectorEntry(b, col);
      b[col] = getVectorEntry(b, pivotRow);
      b[pivotRow] = tmpB;
    }

    const pivotVal = getMatrixEntry(a, size, col, col);
    for (let row = col + 1; row < size; row += 1) {
      const entry = getMatrixEntry(a, size, row, col);
      if (entry === 0) {
        continue;
      }
      const factor = entry / pivotVal;
      a[row * size + col] = 0;
      for (let j = col + 1; j < size; j += 1) {
        const updated = getMatrixEntry(a, size, row, j) - factor * getMatrixEntry(a, size, col, j);
        a[row * size + j] = updated;
      }
      b[row] = getVectorEntry(b, row) - factor * getVectorEntry(b, col);
    }
  }

  const x = new Float64Array(size);
  for (let row = size - 1; row >= 0; row -= 1) {
    let sum = getVectorEntry(b, row);
    for (let col = row + 1; col < size; col += 1) {
      sum -= getMatrixEntry(a, size, row, col) * getVectorEntry(x, col);
    }
    const diag = getMatrixEntry(a, size, row, row);
    if (!Number.isFinite(diag) || Math.abs(diag) <= pivotTolerance) {
      return { ok: false, reason: 'singular' };
    }
    const val = sum / diag;
    if (!Number.isFinite(val)) {
      return { ok: false, reason: 'non_finite' };
    }
    x[row] = val;
  }

  let maxResidual = 0;
  for (let row = 0; row < size; row += 1) {
    let lhs = 0;
    for (let col = 0; col < size; col += 1) {
      lhs += getMatrixEntry(sourceMatrix, size, row, col) * getVectorEntry(x, col);
    }
    const residual = Math.abs(lhs - getVectorEntry(sourceRhs, row));
    if (!Number.isFinite(residual)) {
      return { ok: false, reason: 'non_finite' };
    }
    if (residual > maxResidual) {
      maxResidual = residual;
    }
  }

  return { ok: true, solution: x, maxResidual };
}

/**
 * Collapses coincident samples within `toleranceM` into unique spatial clusters to prevent
 * duplicate-row singularity while preserving exact unbiasedness and equal weight sharing.
 */
function collapseCoincidentSamples(
  samples: readonly GeostatisticalSample3D[],
  verticalScaleFactor: number,
  toleranceM: number,
): { readonly clusters: readonly SpatialCluster[]; readonly duplicateGroupCount: number } {
  const mutableClusters: MutableSpatialCluster[] = [];

  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i];
    if (sample === undefined) {
      continue;
    }

    let matchedCluster: MutableSpatialCluster | undefined;
    for (const cluster of mutableClusters) {
      const dx = sample.point.x - cluster.anchor.x;
      const dy = sample.point.y - cluster.anchor.y;
      const dz = (sample.point.z - cluster.anchor.z) * verticalScaleFactor;
      if (Math.hypot(dx, dy, dz) <= toleranceM) {
        matchedCluster = cluster;
        break;
      }
    }

    if (matchedCluster !== undefined) {
      matchedCluster.sumX += sample.point.x;
      matchedCluster.sumY += sample.point.y;
      matchedCluster.sumZ += sample.point.z;
      matchedCluster.sumValue += sample.value;
      matchedCluster.memberIndices.push(i);
    } else {
      mutableClusters.push({
        sumX: sample.point.x,
        sumY: sample.point.y,
        sumZ: sample.point.z,
        sumValue: sample.value,
        memberIndices: [i],
        firstSampleIndex: i,
        anchor: sample.point,
      });
    }
  }

  let duplicateGroupCount = 0;
  const clusters: SpatialCluster[] = mutableClusters.map((cluster) => {
    const count = cluster.memberIndices.length;
    if (count > 1) {
      duplicateGroupCount += 1;
    }
    return {
      point: {
        x: cluster.sumX / count,
        y: cluster.sumY / count,
        z: cluster.sumZ / count,
      },
      meanValue: cluster.sumValue / count,
      memberIndices: cluster.memberIndices,
      firstSampleIndex: cluster.firstSampleIndex,
    };
  });

  return { clusters, duplicateGroupCount };
}

/**
 * Solves 3D Ordinary Kriging at `target` using the (n + 1) x (n + 1) Lagrange system
 * (sum(lambda_i) = 1) with Gaussian elimination and partial pivoting.
 *
 * Returns `lagrangeMultiplier` in the classical Matheron semivariogram convention
 * (sum_j lambda_j * gamma(h_ij) + mu = gamma(h_i0), krigingVariance = sum_i lambda_i * gamma(h_i0) + mu).
 */
export function solveOrdinaryKriging3D(
  samples: readonly GeostatisticalSample3D[],
  target: SpatialPoint3D,
  params: VariogramParams,
  options?: OrdinaryKrigingOptions,
): OrdinaryKrigingResult {
  validateSamples(samples);
  validatePoint3D(target, 'INVALID_TARGET_POINT', 'Target point');
  const validated = validateVariogramParams(params);

  if (samples.length === 0) {
    throw new GeostatisticsError(
      'INSUFFICIENT_SAMPLES',
      'At least 1 sample is required for 3D Ordinary Kriging.',
    );
  }

  const coincidentToleranceM = options?.coincidentToleranceM ?? DEFAULT_COINCIDENT_TOLERANCE_M;
  if (!Number.isFinite(coincidentToleranceM) || coincidentToleranceM < 0) {
    throw new GeostatisticsError(
      'INVALID_KRIGING_OPTIONS',
      `coincidentToleranceM must be finite and >= 0 (received ${String(coincidentToleranceM)}).`,
    );
  }

  const maxNeighbors = options?.maxNeighbors;
  if (
    maxNeighbors !== undefined &&
    (!Number.isInteger(maxNeighbors) || !Number.isFinite(maxNeighbors) || maxNeighbors < 1)
  ) {
    throw new GeostatisticsError(
      'INVALID_KRIGING_OPTIONS',
      `maxNeighbors must be a positive integer (received ${String(maxNeighbors)}).`,
    );
  }

  const { clusters, duplicateGroupCount } = collapseCoincidentSamples(
    samples,
    validated.verticalScaleFactor,
    coincidentToleranceM,
  );

  // Measure anisotropic distance from target to every unique spatial cluster
  const clusterWithDistances = clusters.map((cluster) => {
    const dx = cluster.point.x - target.x;
    const dy = cluster.point.y - target.y;
    const dz = (cluster.point.z - target.z) * validated.verticalScaleFactor;
    return {
      cluster,
      distanceM: Math.hypot(dx, dy, dz),
    };
  });

  let nearestEntry = clusterWithDistances[0];
  for (const entry of clusterWithDistances) {
    if (nearestEntry === undefined || entry.distanceM < nearestEntry.distanceM) {
      nearestEntry = entry;
    }
  }
  const nearestSampleDistanceM = nearestEntry?.distanceM ?? 0;
  const outsideVariogramRange = nearestSampleDistanceM > validated.rangeM;

  // Exact interpolation property at a sampled location when nugget === 0
  if (
    validated.nugget === 0 &&
    nearestEntry !== undefined &&
    nearestEntry.distanceM <= coincidentToleranceM
  ) {
    const weights = new Array<number>(samples.length).fill(0);
    const sharedWeight = 1 / nearestEntry.cluster.memberIndices.length;
    for (const memberIdx of nearestEntry.cluster.memberIndices) {
      weights[memberIdx] = sharedWeight;
    }
    return {
      estimate: nearestEntry.cluster.meanValue,
      krigingVariance: 0,
      krigingStdDev: 0,
      weights,
      lagrangeMultiplier: 0,
      nearestSampleDistanceM,
      outsideVariogramRange,
      collapsedDuplicateGroups: duplicateGroupCount,
      usedRegularization: false,
    };
  }

  // Select active neighborhood (all clusters for global OK, or nearest maxNeighbors)
  let activeEntries = clusterWithDistances;
  if (maxNeighbors !== undefined && clusterWithDistances.length > maxNeighbors) {
    activeEntries = [...clusterWithDistances]
      .sort((a, b) => {
        if (a.distanceM !== b.distanceM) {
          return a.distanceM - b.distanceM;
        }
        return a.cluster.firstSampleIndex - b.cluster.firstSampleIndex;
      })
      .slice(0, maxNeighbors);
  }

  const kCount = activeEntries.length;

  // Zero-sill degenerate field (exact constant zero-variance process)
  if (validated.sill === 0) {
    const weights = new Array<number>(samples.length).fill(0);
    const clusterWeight = 1 / kCount;
    let estimate = 0;
    for (const entry of activeEntries) {
      estimate += clusterWeight * entry.cluster.meanValue;
      const memberWeight = clusterWeight / entry.cluster.memberIndices.length;
      for (const memberIdx of entry.cluster.memberIndices) {
        weights[memberIdx] = memberWeight;
      }
    }
    return {
      estimate,
      krigingVariance: 0,
      krigingStdDev: 0,
      weights,
      lagrangeMultiplier: 0,
      nearestSampleDistanceM,
      outsideVariogramRange,
      collapsedDuplicateGroups: duplicateGroupCount,
      usedRegularization: false,
    };
  }

  // Assemble scale-normalized covariance Ordinary Kriging system of order (K + 1):
  //   sum_j lambda_j * (C(h_ij) / sill) + mu_norm = C(h_i0) / sill
  //   sum_j lambda_j                              = 1
  const systemSize = kCount + 1;
  const baseMatrix = new Float64Array(systemSize * systemSize);
  const rhs = new Float64Array(systemSize);
  const targetGammas = new Float64Array(kCount);
  const normalizedTargetCov = new Float64Array(kCount);

  for (let i = 0; i < kCount; i += 1) {
    const entryI = activeEntries[i];
    if (entryI === undefined) {
      continue;
    }

    // Diagonal covariance C(0) / sill = 1
    baseMatrix[i * systemSize + i] = 1;

    for (let j = i + 1; j < kCount; j += 1) {
      const entryJ = activeEntries[j];
      if (entryJ === undefined) {
        continue;
      }
      const dx = entryI.cluster.point.x - entryJ.cluster.point.x;
      const dy = entryI.cluster.point.y - entryJ.cluster.point.y;
      const dz = (entryI.cluster.point.z - entryJ.cluster.point.z) * validated.verticalScaleFactor;
      const pairDist = Math.hypot(dx, dy, dz);
      const pairCovNorm = evaluateCovariance(pairDist, params) / validated.sill;
      baseMatrix[i * systemSize + j] = pairCovNorm;
      baseMatrix[j * systemSize + i] = pairCovNorm;
    }

    // Unbiasedness constraint row & column
    baseMatrix[i * systemSize + kCount] = 1;
    baseMatrix[kCount * systemSize + i] = 1;

    // Right-hand side target covariance
    const gammaI0 = evaluateSemivariogram(entryI.distanceM, params);
    const covI0Norm = Math.max(0, validated.sill - gammaI0) / validated.sill;
    targetGammas[i] = gammaI0;
    normalizedTargetCov[i] = covI0Norm;
    rhs[i] = covI0Norm;
  }

  baseMatrix[kCount * systemSize + kCount] = 0;
  rhs[kCount] = 1;

  // Solve with exact partial pivoting first, falling back to tiny Tikhonov diagonal stabilization only if singular/ill-conditioned
  let solvedVector: Float64Array | undefined;
  let usedRegularization = false;

  for (const jitter of REGULARIZATION_SCHEDULE) {
    const candidateMatrix = new Float64Array(baseMatrix);
    if (jitter > 0) {
      for (let i = 0; i < kCount; i += 1) {
        candidateMatrix[i * systemSize + i] = getMatrixEntry(candidateMatrix, systemSize, i, i) + jitter;
      }
    }

    const outcome = solveLinearSystemGaussian(candidateMatrix, rhs, systemSize, 1e-12);
    if (!outcome.ok) {
      continue;
    }

    let weightSum = 0;
    let maxWeightAbs = 0;
    let covDot = 0;
    for (let i = 0; i < kCount; i += 1) {
      const lambda = getVectorEntry(outcome.solution, i);
      weightSum += lambda;
      const absLambda = Math.abs(lambda);
      if (absLambda > maxWeightAbs) {
        maxWeightAbs = absLambda;
      }
      covDot += lambda * getVectorEntry(normalizedTargetCov, i);
    }

    const muNorm = getVectorEntry(outcome.solution, kCount);
    const rawVariance = validated.sill * (1 - covDot - muNorm);
    const varianceTolerance = 1e-5 * validated.sill;

    const isNumericallySound =
      outcome.maxResidual <= 1e-5 &&
      Math.abs(weightSum - 1) <= 1e-6 &&
      maxWeightAbs <= 1e6 &&
      rawVariance >= -varianceTolerance;

    if (isNumericallySound) {
      solvedVector = outcome.solution;
      usedRegularization = jitter > 0;
      break;
    }
  }

  if (solvedVector === undefined) {
    throw new GeostatisticsError(
      'SINGULAR_KRIGING_SYSTEM',
      'Ordinary Kriging linear system remained singular after partial pivoting and stabilization.',
    );
  }

  // Distribute cluster weights back to the original sample indices
  const weights = new Array<number>(samples.length).fill(0);
  let estimate = 0;
  let gammaDot = 0;

  for (let i = 0; i < kCount; i += 1) {
    const entry = activeEntries[i];
    if (entry === undefined) {
      continue;
    }
    const clusterWeight = getVectorEntry(solvedVector, i);
    estimate += clusterWeight * entry.cluster.meanValue;
    gammaDot += clusterWeight * getVectorEntry(targetGammas, i);

    const memberWeight = clusterWeight / entry.cluster.memberIndices.length;
    for (const memberIdx of entry.cluster.memberIndices) {
      weights[memberIdx] = memberWeight;
    }
  }

  // Convert normalized covariance multiplier mu_C to classical semivariogram multiplier mu = -mu_C
  const muNorm = getVectorEntry(solvedVector, kCount);
  const lagrangeMultiplier = -muNorm * validated.sill;
  const rawVariance = gammaDot + lagrangeMultiplier;
  const krigingVariance = rawVariance <= 1e-13 * validated.sill ? 0 : rawVariance;
  const krigingStdDev = Math.sqrt(krigingVariance);

  return {
    estimate,
    krigingVariance,
    krigingStdDev,
    weights,
    lagrangeMultiplier,
    nearestSampleDistanceM,
    outsideVariogramRange,
    collapsedDuplicateGroups: duplicateGroupCount,
    usedRegularization,
  };
}

/**
 * Performs Leave-One-Out Cross-Validation (LOOCV) by estimating each sample point from
 * the remaining (n - 1) samples using 3D Ordinary Kriging.
 */
export function runKrigingCrossValidation(
  samples: readonly GeostatisticalSample3D[],
  params: VariogramParams,
  options?: OrdinaryKrigingOptions,
): KrigingCrossValidationResult {
  validateSamples(samples);
  validateVariogramParams(params);

  if (samples.length < 2) {
    throw new GeostatisticsError(
      'INSUFFICIENT_SAMPLES',
      `At least 2 samples are required for Leave-One-Out Cross-Validation (received ${samples.length}).`,
    );
  }

  const residuals: KrigingCrossValidationResidual[] = [];
  let sumError = 0;
  let sumAbsError = 0;
  let sumSquaredError = 0;
  let sumObserved = 0;
  let sumSquaredStandardized = 0;
  let standardizedCount = 0;

  for (let i = 0; i < samples.length; i += 1) {
    const heldOut = samples[i];
    if (heldOut === undefined) {
      continue;
    }

    const trainingSamples: GeostatisticalSample3D[] = [];
    for (let j = 0; j < samples.length; j += 1) {
      if (j === i) {
        continue;
      }
      const candidate = samples[j];
      if (candidate !== undefined) {
        trainingSamples.push(candidate);
      }
    }

    const kriging = solveOrdinaryKriging3D(trainingSamples, heldOut.point, params, options);
    const observed = heldOut.value;
    const predicted = kriging.estimate;
    const residual = predicted - observed;
    const absoluteError = Math.abs(residual);

    let standardizedResidual: number | null = null;
    if (kriging.krigingVariance > 1e-15 && kriging.krigingStdDev > 0) {
      standardizedResidual = residual / kriging.krigingStdDev;
      sumSquaredStandardized += (residual * residual) / kriging.krigingVariance;
      standardizedCount += 1;
    }

    sumObserved += observed;
    sumError += residual;
    sumAbsError += absoluteError;
    sumSquaredError += residual * residual;

    residuals.push({
      sampleIndex: i,
      sampleId: heldOut.id ?? `sample-${i}`,
      point: heldOut.point,
      observed,
      predicted,
      residual,
      absoluteError,
      krigingVariance: kriging.krigingVariance,
      krigingStdDev: kriging.krigingStdDev,
      standardizedResidual,
      outsideVariogramRange: kriging.outsideVariogramRange,
    });
  }

  const n = residuals.length;
  const meanObserved = sumObserved / n;
  let totalSumSquares = 0;
  for (const item of residuals) {
    const diff = item.observed - meanObserved;
    totalSumSquares += diff * diff;
  }

  let rSquared: number;
  if (totalSumSquares > 1e-15) {
    rSquared = 1 - sumSquaredError / totalSumSquares;
  } else {
    rSquared = sumSquaredError <= 1e-15 ? 1 : 0;
  }

  return {
    sampleCount: n,
    mae: sumAbsError / n,
    rmse: Math.sqrt(sumSquaredError / n),
    bias: sumError / n,
    rSquared,
    meanSquaredStandardizedError:
      standardizedCount > 0 ? sumSquaredStandardized / standardizedCount : null,
    residuals,
  };
}
