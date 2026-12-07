// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-017).

export type SolverErrorCode =
  | 'INVALID_FINITE_NUMBER'
  | 'OUT_OF_RANGE'
  | 'EMPTY_SLICES'
  | 'INVALID_STABILITY_CLASS'
  | 'INVALID_DISPERSION_REGIME'
  | 'NON_CONVERGENT_BISHOP'
  | 'ZERO_DRIVING_FORCE'
  | 'EMPTY_NOISE_LEVELS'
  | 'ZERO_TOTAL_FLOW';

export class SolverValidationError extends Error {
  readonly code: SolverErrorCode;
  readonly field: string;

  constructor(code: SolverErrorCode, field: string, message: string) {
    super(message);
    this.name = 'SolverValidationError';
    this.code = code;
    this.field = field;
  }
}

export const PASQUILL_STABILITY_CLASSES = ['A', 'B', 'C', 'D', 'E', 'F'] as const;
export type PasquillStabilityClass = (typeof PASQUILL_STABILITY_CLASSES)[number];

export type DispersionRegime = 'rural' | 'urban';

export type SlopeStabilityClassification = 'stable' | 'alert' | 'critical';

export type BlastStructuralRiskLevel = 'low' | 'moderate' | 'high' | 'critical';

export const WATER_DENSITY_KG_M3 = 1000;
export const WATER_SPECIFIC_HEAT_J_KG_K = 4184;
export const DEFAULT_BLAST_SITE_CONSTANT_K = 1140;
export const DEFAULT_BLAST_ATTENUATION_EXPONENT_B = 1.6;
export const DEFAULT_SURFACE_HEAT_TRANSFER_W_M2_K = 25;
export const DEFAULT_BISHOP_INITIAL_FS = 1.5;
export const DEFAULT_BISHOP_TOLERANCE = 1e-5;
export const DEFAULT_BISHOP_MAX_ITERATIONS = 200;

const DEG_TO_RAD = Math.PI / 180;
const ABSOLUTE_ZERO_C = -273.15;

function assertFiniteNumber(value: number, field: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new SolverValidationError(
      'INVALID_FINITE_NUMBER',
      field,
      `Field "${field}" must be a finite number.`,
    );
  }
}

function assertPositive(value: number, field: string): void {
  assertFiniteNumber(value, field);
  if (value <= 0) {
    throw new SolverValidationError(
      'OUT_OF_RANGE',
      field,
      `Field "${field}" must be strictly greater than 0.`,
    );
  }
}

function assertNonNegative(value: number, field: string): void {
  assertFiniteNumber(value, field);
  if (value < 0) {
    throw new SolverValidationError(
      'OUT_OF_RANGE',
      field,
      `Field "${field}" must be greater than or equal to 0.`,
    );
  }
}

function assertRange(
  value: number,
  field: string,
  min: number,
  max: number,
  inclusiveMin: boolean,
  inclusiveMax: boolean,
): void {
  assertFiniteNumber(value, field);
  const minOk = inclusiveMin ? value >= min : value > min;
  const maxOk = inclusiveMax ? value <= max : value < max;
  if (!minOk || !maxOk) {
    const left = inclusiveMin ? '[' : '(';
    const right = inclusiveMax ? ']' : ')';
    throw new SolverValidationError(
      'OUT_OF_RANGE',
      field,
      `Field "${field}" must lie within ${left}${min}, ${max}${right}.`,
    );
  }
}

function assertAboveAbsoluteZero(value: number, field: string): void {
  assertFiniteNumber(value, field);
  if (value <= ABSOLUTE_ZERO_C) {
    throw new SolverValidationError(
      'OUT_OF_RANGE',
      field,
      `Field "${field}" must be strictly greater than absolute zero (${ABSOLUTE_ZERO_C} degC).`,
    );
  }
}

function classifySlopeFactorOfSafety(factorOfSafety: number): SlopeStabilityClassification {
  if (factorOfSafety >= 1.5) {
    return 'stable';
  }
  if (factorOfSafety >= 1.2) {
    return 'alert';
  }
  return 'critical';
}

// -----------------------------------------------------------------------------
// 1. Geotechnical — Infinite Slope Stability (ABNT NBR 11682 / Skempton-DeLory)
// -----------------------------------------------------------------------------

export interface InfiniteSlopeStabilityInput {
  readonly cohesionKpa: number;
  readonly unitWeightKnM3: number;
  readonly depthM: number;
  readonly slopeAngleDeg: number;
  readonly frictionAngleDeg: number;
  readonly porePressureRatioRu: number;
}

export interface InfiniteSlopeStabilityResult {
  readonly solverId: 'geotech.infinite_slope.v1';
  readonly equationBasis: string;
  readonly units: {
    readonly factorOfSafety: 'dimensionless';
    readonly totalNormalStressKpa: 'kPa';
    readonly porePressureKpa: 'kPa';
    readonly effectiveNormalStressKpa: 'kPa';
    readonly drivingShearStressKpa: 'kPa';
    readonly shearStrengthKpa: 'kPa';
  };
  readonly factorOfSafety: number;
  readonly totalNormalStressKpa: number;
  readonly porePressureKpa: number;
  readonly effectiveNormalStressKpa: number;
  readonly drivingShearStressKpa: number;
  readonly shearStrengthKpa: number;
  readonly classification: SlopeStabilityClassification;
}

export function solveInfiniteSlopeStability(
  input: InfiniteSlopeStabilityInput,
): InfiniteSlopeStabilityResult {
  assertNonNegative(input.cohesionKpa, 'cohesionKpa');
  assertPositive(input.unitWeightKnM3, 'unitWeightKnM3');
  assertPositive(input.depthM, 'depthM');
  assertRange(input.slopeAngleDeg, 'slopeAngleDeg', 0, 90, false, false);
  assertRange(input.frictionAngleDeg, 'frictionAngleDeg', 0, 90, true, false);
  assertRange(input.porePressureRatioRu, 'porePressureRatioRu', 0, 1, true, true);

  const betaRad = input.slopeAngleDeg * DEG_TO_RAD;
  const phiRad = input.frictionAngleDeg * DEG_TO_RAD;
  const sinBeta = Math.sin(betaRad);
  const cosBeta = Math.cos(betaRad);
  const overburdenKpa = input.unitWeightKnM3 * input.depthM;

  const totalNormalStressKpa = overburdenKpa * cosBeta * cosBeta;
  const porePressureKpa = input.porePressureRatioRu * overburdenKpa;
  const effectiveNormalStressKpa = Math.max(0, totalNormalStressKpa - porePressureKpa);
  const drivingShearStressKpa = overburdenKpa * sinBeta * cosBeta;
  const shearStrengthKpa = input.cohesionKpa + effectiveNormalStressKpa * Math.tan(phiRad);
  const factorOfSafety = shearStrengthKpa / drivingShearStressKpa;

  return {
    solverId: 'geotech.infinite_slope.v1',
    equationBasis:
      'Infinite planar slope limit equilibrium (Skempton-DeLory / Bishop-Morgenstern ru; ABNT NBR 11682 stability thresholds)',
    units: {
      factorOfSafety: 'dimensionless',
      totalNormalStressKpa: 'kPa',
      porePressureKpa: 'kPa',
      effectiveNormalStressKpa: 'kPa',
      drivingShearStressKpa: 'kPa',
      shearStrengthKpa: 'kPa',
    },
    factorOfSafety,
    totalNormalStressKpa,
    porePressureKpa,
    effectiveNormalStressKpa,
    drivingShearStressKpa,
    shearStrengthKpa,
    classification: classifySlopeFactorOfSafety(factorOfSafety),
  };
}

// -----------------------------------------------------------------------------
// 2. Geotechnical — Bishop Simplified Method of Slices (Circular Slip Surface)
// -----------------------------------------------------------------------------

export interface BishopSliceInput {
  readonly widthM: number;
  readonly weightKn: number;
  readonly baseAngleDeg: number;
  readonly porePressureKpa: number;
  readonly cohesionKpa: number;
  readonly frictionAngleDeg: number;
}

export interface BishopSimplifiedInput {
  readonly slices: readonly BishopSliceInput[];
  readonly initialFs?: number;
  readonly tolerance?: number;
  readonly maxIterations?: number;
}

export interface BishopSimplifiedResult {
  readonly solverId: 'geotech.bishop_simplified.v1';
  readonly equationBasis: string;
  readonly units: {
    readonly factorOfSafety: 'dimensionless';
    readonly resistingForceKn: 'kN';
    readonly drivingForceKn: 'kN';
    readonly convergenceResidual: 'dimensionless';
    readonly minMAlpha: 'dimensionless';
  };
  readonly factorOfSafety: number;
  readonly resistingForceKn: number;
  readonly drivingForceKn: number;
  readonly iterations: number;
  readonly converged: boolean;
  readonly convergenceResidual: number;
  readonly minMAlpha: number;
  readonly sliceCount: number;
  readonly classification: SlopeStabilityClassification;
}

interface PreparedBishopSlice {
  readonly sinAlpha: number;
  readonly cosAlpha: number;
  readonly tanPhi: number;
  readonly baseNumeratorKn: number;
}

export function solveBishopSimplifiedSlices(input: BishopSimplifiedInput): BishopSimplifiedResult {
  if (input.slices.length === 0) {
    throw new SolverValidationError(
      'EMPTY_SLICES',
      'slices',
      'Bishop Simplified solver requires at least one slice.',
    );
  }

  const initialFs = input.initialFs ?? DEFAULT_BISHOP_INITIAL_FS;
  const tolerance = input.tolerance ?? DEFAULT_BISHOP_TOLERANCE;
  const maxIterations = input.maxIterations ?? DEFAULT_BISHOP_MAX_ITERATIONS;

  assertPositive(initialFs, 'initialFs');
  assertPositive(tolerance, 'tolerance');
  assertRange(maxIterations, 'maxIterations', 1, 10000, true, true);
  if (!Number.isInteger(maxIterations)) {
    throw new SolverValidationError(
      'OUT_OF_RANGE',
      'maxIterations',
      'Field "maxIterations" must be an integer.',
    );
  }

  const prepared: PreparedBishopSlice[] = [];
  let drivingForceKn = 0;

  for (let i = 0; i < input.slices.length; i += 1) {
    const slice = input.slices[i];
    if (slice === undefined) {
      throw new SolverValidationError(
        'OUT_OF_RANGE',
        `slices[${i}]`,
        `Slice at index ${i} must be defined.`,
      );
    }

    const prefix = `slices[${i}]`;
    assertPositive(slice.widthM, `${prefix}.widthM`);
    assertPositive(slice.weightKn, `${prefix}.weightKn`);
    assertRange(slice.baseAngleDeg, `${prefix}.baseAngleDeg`, -89, 89, true, true);
    assertNonNegative(slice.porePressureKpa, `${prefix}.porePressureKpa`);
    assertNonNegative(slice.cohesionKpa, `${prefix}.cohesionKpa`);
    assertRange(slice.frictionAngleDeg, `${prefix}.frictionAngleDeg`, 0, 90, true, false);

    const alphaRad = slice.baseAngleDeg * DEG_TO_RAD;
    const phiRad = slice.frictionAngleDeg * DEG_TO_RAD;
    const sinAlpha = Math.sin(alphaRad);
    const cosAlpha = Math.cos(alphaRad);
    const tanPhi = Math.tan(phiRad);

    const effectiveWeightKn = Math.max(0, slice.weightKn - slice.porePressureKpa * slice.widthM);
    const baseNumeratorKn = slice.cohesionKpa * slice.widthM + effectiveWeightKn * tanPhi;

    drivingForceKn += slice.weightKn * sinAlpha;
    prepared.push({
      sinAlpha,
      cosAlpha,
      tanPhi,
      baseNumeratorKn,
    });
  }

  if (drivingForceKn <= 1e-12) {
    throw new SolverValidationError(
      'ZERO_DRIVING_FORCE',
      'slices',
      'Total driving force sum(W_i * sin(alpha_i)) must be strictly positive.',
    );
  }

  let currentFs = initialFs;
  let resistingForceKn = 0;
  let convergenceResidual = Number.POSITIVE_INFINITY;
  let iterations = 0;
  let converged = false;
  let minMAlpha = Number.POSITIVE_INFINITY;

  for (let iter = 1; iter <= maxIterations; iter += 1) {
    let iterResisting = 0;
    let iterMinMAlpha = Number.POSITIVE_INFINITY;

    for (const slice of prepared) {
      const mAlpha = slice.cosAlpha + (slice.sinAlpha * slice.tanPhi) / currentFs;
      if (!Number.isFinite(mAlpha) || mAlpha <= 1e-6) {
        throw new SolverValidationError(
          'NON_CONVERGENT_BISHOP',
          'slices',
          `Bishop Simplified denominator m_alpha became non-positive or singular (${mAlpha}).`,
        );
      }
      if (mAlpha < iterMinMAlpha) {
        iterMinMAlpha = mAlpha;
      }
      iterResisting += slice.baseNumeratorKn / mAlpha;
    }

    const nextFs = iterResisting / drivingForceKn;
    if (!Number.isFinite(nextFs) || nextFs <= 0) {
      throw new SolverValidationError(
        'NON_CONVERGENT_BISHOP',
        'slices',
        'Bishop Simplified iteration produced a non-positive or non-finite factor of safety.',
      );
    }

    convergenceResidual = Math.abs(nextFs - currentFs);
    currentFs = nextFs;
    resistingForceKn = iterResisting;
    minMAlpha = iterMinMAlpha;
    iterations = iter;

    if (convergenceResidual < tolerance) {
      converged = true;
      break;
    }
  }

  return {
    solverId: 'geotech.bishop_simplified.v1',
    equationBasis:
      'Bishop (1955) Simplified Method of Slices for circular slip surfaces (ABNT NBR 11682 stability thresholds)',
    units: {
      factorOfSafety: 'dimensionless',
      resistingForceKn: 'kN',
      drivingForceKn: 'kN',
      convergenceResidual: 'dimensionless',
      minMAlpha: 'dimensionless',
    },
    factorOfSafety: currentFs,
    resistingForceKn,
    drivingForceKn,
    iterations,
    converged,
    convergenceResidual,
    minMAlpha,
    sliceCount: prepared.length,
    classification: classifySlopeFactorOfSafety(currentFs),
  };
}

// -----------------------------------------------------------------------------
// 3. Atmospheric Dispersion — Gaussian Plume (Briggs / Pasquill-Gifford)
// -----------------------------------------------------------------------------

export interface GaussianPlumeInput {
  readonly emissionRateGS: number;
  readonly windSpeedMS: number;
  readonly effectiveStackHeightM: number;
  readonly downwindDistanceM: number;
  readonly crosswindYM: number;
  readonly receptorZM: number;
  readonly stabilityClass: PasquillStabilityClass;
  readonly dispersionRegime?: DispersionRegime;
}

export interface GaussianPlumeResult {
  readonly solverId: 'air.gaussian_plume_briggs.v1';
  readonly equationBasis: string;
  readonly units: {
    readonly sigmaY: 'm';
    readonly sigmaZ: 'm';
    readonly concentrationUgM3: 'ug/m3';
    readonly concentrationMgM3: 'mg/m3';
    readonly lateralFactor: 'dimensionless';
    readonly verticalReflectionFactor: 'dimensionless';
  };
  readonly stabilityClass: PasquillStabilityClass;
  readonly dispersionRegime: DispersionRegime;
  readonly sigmaY: number;
  readonly sigmaZ: number;
  readonly lateralFactor: number;
  readonly verticalReflectionFactor: number;
  readonly concentrationUgM3: number;
  readonly concentrationMgM3: number;
}

function computeBriggsDispersionSigmas(
  downwindDistanceM: number,
  stabilityClass: PasquillStabilityClass,
  regime: DispersionRegime,
): { readonly sigmaY: number; readonly sigmaZ: number } {
  const x = downwindDistanceM;

  if (regime === 'urban') {
    const urbanFactorY = Math.pow(1 + 0.0004 * x, -0.5);
    switch (stabilityClass) {
      case 'A':
      case 'B':
        return {
          sigmaY: 0.32 * x * urbanFactorY,
          sigmaZ: 0.24 * x * Math.pow(1 + 0.001 * x, 0.5),
        };
      case 'C':
        return {
          sigmaY: 0.22 * x * urbanFactorY,
          sigmaZ: 0.2 * x,
        };
      case 'D':
        return {
          sigmaY: 0.16 * x * urbanFactorY,
          sigmaZ: 0.14 * x * Math.pow(1 + 0.0003 * x, -0.5),
        };
      case 'E':
      case 'F':
        return {
          sigmaY: 0.11 * x * urbanFactorY,
          sigmaZ: 0.08 * x * Math.pow(1 + 0.0015 * x, -0.5),
        };
      default:
        throw new SolverValidationError(
          'INVALID_STABILITY_CLASS',
          'stabilityClass',
          `Unsupported Pasquill-Gifford stability class: "${String(stabilityClass)}".`,
        );
    }
  }

  // Briggs (1973) open-country (rural) Pasquill-Gifford parameterizations
  const ruralFactorY = Math.pow(1 + 0.0001 * x, -0.5);
  switch (stabilityClass) {
    case 'A':
      return {
        sigmaY: 0.22 * x * ruralFactorY,
        sigmaZ: 0.2 * x,
      };
    case 'B':
      return {
        sigmaY: 0.16 * x * ruralFactorY,
        sigmaZ: 0.12 * x,
      };
    case 'C':
      return {
        sigmaY: 0.11 * x * ruralFactorY,
        sigmaZ: 0.08 * x * Math.pow(1 + 0.0002 * x, -0.5),
      };
    case 'D':
      return {
        sigmaY: 0.08 * x * ruralFactorY,
        sigmaZ: 0.06 * x * Math.pow(1 + 0.0015 * x, -0.5),
      };
    case 'E':
      return {
        sigmaY: 0.06 * x * ruralFactorY,
        sigmaZ: (0.03 * x) / (1 + 0.0003 * x),
      };
    case 'F':
      return {
        sigmaY: 0.04 * x * ruralFactorY,
        sigmaZ: (0.016 * x) / (1 + 0.0003 * x),
      };
    default:
      throw new SolverValidationError(
        'INVALID_STABILITY_CLASS',
        'stabilityClass',
        `Unsupported Pasquill-Gifford stability class: "${String(stabilityClass)}".`,
      );
  }
}

export function solveGaussianPlumeDispersion(input: GaussianPlumeInput): GaussianPlumeResult {
  assertNonNegative(input.emissionRateGS, 'emissionRateGS');
  assertPositive(input.windSpeedMS, 'windSpeedMS');
  assertNonNegative(input.effectiveStackHeightM, 'effectiveStackHeightM');
  assertPositive(input.downwindDistanceM, 'downwindDistanceM');
  assertFiniteNumber(input.crosswindYM, 'crosswindYM');
  assertNonNegative(input.receptorZM, 'receptorZM');

  const regime: DispersionRegime = input.dispersionRegime ?? 'rural';
  if (regime !== 'rural' && regime !== 'urban') {
    throw new SolverValidationError(
      'INVALID_DISPERSION_REGIME',
      'dispersionRegime',
      `Field "dispersionRegime" must be "rural" or "urban".`,
    );
  }

  const { sigmaY, sigmaZ } = computeBriggsDispersionSigmas(
    input.downwindDistanceM,
    input.stabilityClass,
    regime,
  );

  const lateralFactor = Math.exp(
    -(input.crosswindYM * input.crosswindYM) / (2 * sigmaY * sigmaY),
  );
  const directVertical = Math.exp(
    -((input.receptorZM - input.effectiveStackHeightM) ** 2) / (2 * sigmaZ * sigmaZ),
  );
  const groundReflectedVertical = Math.exp(
    -((input.receptorZM + input.effectiveStackHeightM) ** 2) / (2 * sigmaZ * sigmaZ),
  );
  const verticalReflectionFactor = directVertical + groundReflectedVertical;

  // Q [g/s] / (2 * pi * u [m/s] * sigmaY [m] * sigmaZ [m]) => concentration in g/m3
  const concentrationGM3 =
    (input.emissionRateGS / (2 * Math.PI * input.windSpeedMS * sigmaY * sigmaZ)) *
    lateralFactor *
    verticalReflectionFactor;

  const concentrationMgM3 = concentrationGM3 * 1e3;
  const concentrationUgM3 = concentrationGM3 * 1e6;

  return {
    solverId: 'air.gaussian_plume_briggs.v1',
    equationBasis:
      'Steady-state Gaussian plume dispersion with total ground reflection and Briggs (1973) / Pasquill-Gifford sigmaY, sigmaZ',
    units: {
      sigmaY: 'm',
      sigmaZ: 'm',
      concentrationUgM3: 'ug/m3',
      concentrationMgM3: 'mg/m3',
      lateralFactor: 'dimensionless',
      verticalReflectionFactor: 'dimensionless',
    },
    stabilityClass: input.stabilityClass,
    dispersionRegime: regime,
    sigmaY,
    sigmaZ,
    lateralFactor,
    verticalReflectionFactor,
    concentrationUgM3,
    concentrationMgM3,
  };
}

// -----------------------------------------------------------------------------
// 4. Environmental Acoustics — Point-Source Noise Propagation & Summation
// -----------------------------------------------------------------------------

export interface PointSourceNoiseInput {
  readonly soundPowerLevelDbA: number;
  readonly distanceM: number;
  readonly atmosphericAbsorptionDbPerKm?: number;
  readonly barrierAttenuationDb?: number;
  readonly groundReflectionDb?: number;
}

export interface PointSourceNoiseResult {
  readonly solverId: 'noise.point_source_hemispherical.v1';
  readonly equationBasis: string;
  readonly units: {
    readonly soundPressureLevelDbA: 'dB(A)';
    readonly geometricDivergenceDb: 'dB';
    readonly atmosphericAbsorptionDb: 'dB';
    readonly barrierAttenuationDb: 'dB';
    readonly groundReflectionDb: 'dB';
  };
  readonly soundPressureLevelDbA: number;
  readonly geometricDivergenceDb: number;
  readonly atmosphericAbsorptionDb: number;
  readonly barrierAttenuationDb: number;
  readonly groundReflectionDb: number;
}

export function solvePointSourceNoisePropagation(
  input: PointSourceNoiseInput,
): PointSourceNoiseResult {
  assertFiniteNumber(input.soundPowerLevelDbA, 'soundPowerLevelDbA');
  assertPositive(input.distanceM, 'distanceM');

  const atmosphericAbsorptionDbPerKm = input.atmosphericAbsorptionDbPerKm ?? 0;
  const barrierAttenuationDb = input.barrierAttenuationDb ?? 0;
  const groundReflectionDb = input.groundReflectionDb ?? 0;

  assertNonNegative(atmosphericAbsorptionDbPerKm, 'atmosphericAbsorptionDbPerKm');
  assertNonNegative(barrierAttenuationDb, 'barrierAttenuationDb');
  assertFiniteNumber(groundReflectionDb, 'groundReflectionDb');

  const geometricDivergenceDb = 20 * Math.log10(input.distanceM) + 8;
  const atmosphericAbsorptionDb = atmosphericAbsorptionDbPerKm * (input.distanceM / 1000);
  const soundPressureLevelDbA =
    input.soundPowerLevelDbA -
    geometricDivergenceDb -
    atmosphericAbsorptionDb -
    barrierAttenuationDb +
    groundReflectionDb;

  return {
    solverId: 'noise.point_source_hemispherical.v1',
    equationBasis:
      'Hemispherical outdoor point-source sound propagation (ISO 9613-2 / ABNT NBR 10151 basis): Lp = Lw - 20*log10(r) - 8 - A_atm - A_bar + A_ground',
    units: {
      soundPressureLevelDbA: 'dB(A)',
      geometricDivergenceDb: 'dB',
      atmosphericAbsorptionDb: 'dB',
      barrierAttenuationDb: 'dB',
      groundReflectionDb: 'dB',
    },
    soundPressureLevelDbA,
    geometricDivergenceDb,
    atmosphericAbsorptionDb,
    barrierAttenuationDb,
    groundReflectionDb,
  };
}

export function combineNoiseLevelsDbA(levelsDbA: readonly number[]): number {
  if (levelsDbA.length === 0) {
    throw new SolverValidationError(
      'EMPTY_NOISE_LEVELS',
      'levelsDbA',
      'At least one sound pressure level in dB(A) is required for energetic summation.',
    );
  }

  let maxLevel = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < levelsDbA.length; i += 1) {
    const level = levelsDbA[i];
    if (level === undefined) {
      throw new SolverValidationError(
        'INVALID_FINITE_NUMBER',
        `levelsDbA[${i}]`,
        `Field "levelsDbA[${i}]" must be a finite number.`,
      );
    }
    assertFiniteNumber(level, `levelsDbA[${i}]`);
    if (level > maxLevel) {
      maxLevel = level;
    }
  }

  let relativeEnergySum = 0;
  for (const level of levelsDbA) {
    relativeEnergySum += Math.pow(10, (level - maxLevel) / 10);
  }

  return maxLevel + 10 * Math.log10(relativeEnergySum);
}

// -----------------------------------------------------------------------------
// 5. Blast Vibration — Peak Particle Velocity (ABNT NBR 9653 / USBM Scaled Distance)
// -----------------------------------------------------------------------------

export interface BlastVibrationInput {
  readonly chargeWeightKg: number;
  readonly distanceM: number;
  readonly siteConstantK?: number;
  readonly attenuationExponentB?: number;
}

export interface BlastVibrationResult {
  readonly solverId: 'vibration.blast_ppv_nbr9653.v1';
  readonly equationBasis: string;
  readonly units: {
    readonly scaledDistanceMKgHalf: 'm/kg^0.5';
    readonly ppvMmS: 'mm/s';
    readonly siteConstantK: 'mm/s*(m/kg^0.5)^B';
    readonly attenuationExponentB: 'dimensionless';
  };
  readonly scaledDistanceMKgHalf: number;
  readonly ppvMmS: number;
  readonly siteConstantK: number;
  readonly attenuationExponentB: number;
  readonly structuralRisk: BlastStructuralRiskLevel;
  readonly exceedsNbr9653BaseLimit15MmS: boolean;
  readonly exceedsNbr9653MaxLimit50MmS: boolean;
}

function classifyBlastStructuralRisk(ppvMmS: number): BlastStructuralRiskLevel {
  if (ppvMmS < 5) {
    return 'low';
  }
  if (ppvMmS <= 15) {
    return 'moderate';
  }
  if (ppvMmS <= 50) {
    return 'high';
  }
  return 'critical';
}

export function solveBlastVibrationPpv(input: BlastVibrationInput): BlastVibrationResult {
  assertPositive(input.chargeWeightKg, 'chargeWeightKg');
  assertPositive(input.distanceM, 'distanceM');

  const siteConstantK = input.siteConstantK ?? DEFAULT_BLAST_SITE_CONSTANT_K;
  const attenuationExponentB = input.attenuationExponentB ?? DEFAULT_BLAST_ATTENUATION_EXPONENT_B;

  assertPositive(siteConstantK, 'siteConstantK');
  assertPositive(attenuationExponentB, 'attenuationExponentB');

  const scaledDistanceMKgHalf = input.distanceM / Math.sqrt(input.chargeWeightKg);
  const ppvMmS = siteConstantK * Math.pow(scaledDistanceMKgHalf, -attenuationExponentB);

  return {
    solverId: 'vibration.blast_ppv_nbr9653.v1',
    equationBasis:
      'USBM / Devine square-root scaled-distance law PPV = K * (D / sqrt(W))^(-B) with ABNT NBR 9653:2018 structural thresholds',
    units: {
      scaledDistanceMKgHalf: 'm/kg^0.5',
      ppvMmS: 'mm/s',
      siteConstantK: 'mm/s*(m/kg^0.5)^B',
      attenuationExponentB: 'dimensionless',
    },
    scaledDistanceMKgHalf,
    ppvMmS,
    siteConstantK,
    attenuationExponentB,
    structuralRisk: classifyBlastStructuralRisk(ppvMmS),
    exceedsNbr9653BaseLimit15MmS: ppvMmS > 15,
    exceedsNbr9653MaxLimit50MmS: ppvMmS > 50,
  };
}

// -----------------------------------------------------------------------------
// 6. Surface Water Thermal Plume — Complete Mixing & Exponential Surface Decay
// -----------------------------------------------------------------------------

export interface ThermalPlumeInput {
  readonly inflowTempC: number;
  readonly ambientTempC: number;
  readonly dischargeFlowM3S: number;
  readonly riverFlowM3S: number;
  readonly riverTempC: number;
  readonly surfaceHeatTransferCoeffWM2K?: number;
  readonly mixingAreaM2?: number;
}

export interface ThermalPlumeResult {
  readonly solverId: 'thermal.plume_mixing_decay.v1';
  readonly equationBasis: string;
  readonly units: {
    readonly totalFlowM3S: 'm3/s';
    readonly mixedTempC: 'degC';
    readonly downstreamTempC: 'degC';
    readonly mixingDeltaTC: 'degC';
    readonly deltaT_C: 'degC';
    readonly ambientExcessTempC: 'degC';
    readonly decayFactor: 'dimensionless';
    readonly dischargeThermalLoadMw: 'MW';
    readonly surfaceHeatDissipatedMw: 'MW';
  };
  readonly totalFlowM3S: number;
  readonly mixedTempC: number;
  readonly downstreamTempC: number;
  readonly mixingDeltaTC: number;
  readonly deltaT_C: number;
  readonly ambientExcessTempC: number;
  readonly decayFactor: number;
  readonly dischargeThermalLoadMw: number;
  readonly surfaceHeatDissipatedMw: number;
}

export function solveThermalPlumeBalance(input: ThermalPlumeInput): ThermalPlumeResult {
  assertAboveAbsoluteZero(input.inflowTempC, 'inflowTempC');
  assertAboveAbsoluteZero(input.ambientTempC, 'ambientTempC');
  assertAboveAbsoluteZero(input.riverTempC, 'riverTempC');
  assertNonNegative(input.dischargeFlowM3S, 'dischargeFlowM3S');
  assertNonNegative(input.riverFlowM3S, 'riverFlowM3S');

  const surfaceHeatTransferCoeffWM2K =
    input.surfaceHeatTransferCoeffWM2K ?? DEFAULT_SURFACE_HEAT_TRANSFER_W_M2_K;
  const mixingAreaM2 = input.mixingAreaM2 ?? 0;

  assertNonNegative(surfaceHeatTransferCoeffWM2K, 'surfaceHeatTransferCoeffWM2K');
  assertNonNegative(mixingAreaM2, 'mixingAreaM2');

  const totalFlowM3S = input.dischargeFlowM3S + input.riverFlowM3S;
  if (totalFlowM3S <= 0) {
    throw new SolverValidationError(
      'ZERO_TOTAL_FLOW',
      'dischargeFlowM3S',
      'Combined flow (dischargeFlowM3S + riverFlowM3S) must be strictly greater than 0.',
    );
  }

  // Conservation of thermal enthalpy under constant water density and specific heat:
  // (Q_d + Q_r) * T_mix = Q_d * T_inflow + Q_r * T_river
  const mixedTempC =
    (input.dischargeFlowM3S * input.inflowTempC + input.riverFlowM3S * input.riverTempC) /
    totalFlowM3S;

  const volumetricHeatCapacityJM3K = WATER_DENSITY_KG_M3 * WATER_SPECIFIC_HEAT_J_KG_K;
  const heatCapacityFlowWK = volumetricHeatCapacityJM3K * totalFlowM3S;

  // Exponential surface heat exchange (Edinger-Geyer):
  // T(A) = T_amb + (T_mix - T_amb) * exp(-K_s * A / (rho * c_p * Q_total))
  const decayExponent = (surfaceHeatTransferCoeffWM2K * mixingAreaM2) / heatCapacityFlowWK;
  const decayFactor = Math.exp(-decayExponent);
  const downstreamTempC =
    decayExponent === 0
      ? mixedTempC
      : input.ambientTempC + (mixedTempC - input.ambientTempC) * decayFactor;

  const mixingDeltaTC = mixedTempC - input.riverTempC;
  const deltaT_C = downstreamTempC - input.riverTempC;
  const ambientExcessTempC = downstreamTempC - input.ambientTempC;

  const dischargeThermalLoadMw =
    (volumetricHeatCapacityJM3K * input.dischargeFlowM3S * (input.inflowTempC - input.riverTempC)) /
    1e6;
  const surfaceHeatDissipatedMw =
    (heatCapacityFlowWK * (mixedTempC - downstreamTempC)) / 1e6;

  return {
    solverId: 'thermal.plume_mixing_decay.v1',
    equationBasis:
      'Complete-mixing enthalpy conservation with Edinger-Geyer exponential surface heat exchange decay',
    units: {
      totalFlowM3S: 'm3/s',
      mixedTempC: 'degC',
      downstreamTempC: 'degC',
      mixingDeltaTC: 'degC',
      deltaT_C: 'degC',
      ambientExcessTempC: 'degC',
      decayFactor: 'dimensionless',
      dischargeThermalLoadMw: 'MW',
      surfaceHeatDissipatedMw: 'MW',
    },
    totalFlowM3S,
    mixedTempC,
    downstreamTempC,
    mixingDeltaTC,
    deltaT_C,
    ambientExcessTempC,
    decayFactor,
    dischargeThermalLoadMw,
    surfaceHeatDissipatedMw,
  };
}
