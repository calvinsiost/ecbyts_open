// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-015).

/**
 * Clean-room hydrogeology and contaminant transport solver suite.
 *
 * All formulations derive directly from standard published literature:
 * - Darcy (1856); Freeze & Cherry (1979); Bear (1972, 1979)
 * - Theis (1935); Thiem (1906); Abramowitz & Stegun (1964)
 * - Ogata & Banks (1961); van Genuchten & Alves (1982)
 * - Domenico (1987) 3D analytical plume model
 * - Finite-volume / finite-difference confined flow with SOR (Young, 1971)
 * - Kueper & McWhorter (1991); Ballestero et al. (1994) NAPL hydrostatics
 * - Johnson & Ettinger (1991) vapor intrusion attenuation model
 */

const SECONDS_PER_HOUR = 3_600;
const SECONDS_PER_DAY = 86_400;
const DAYS_PER_YEAR = 365.25;
const EULER_MASCHERONI = 0.5772156649015328606;
const DEFAULT_WATER_DENSITY_KG_M3 = 1_000;
const DEFAULT_SLAB_THICKNESS_M = 0.1;
const DEFAULT_MAX_ITERATIONS = 5_000;
const DEFAULT_TOLERANCE_M = 1e-6;
const SQRT_PI = Math.sqrt(Math.PI);

// Abramowitz & Stegun (1964) Eq. 7.1.26 rational approximation constants
const AS_7_1_26_P = 0.3275911;
const AS_7_1_26_A1 = 0.254829592;
const AS_7_1_26_A2 = -0.284496736;
const AS_7_1_26_A3 = 1.421413741;
const AS_7_1_26_A4 = -1.453152027;
const AS_7_1_26_A5 = 1.061405429;

export type HydrogeologySolverId =
  | 'darcy-flow-1d'
  | 'theis-transient-drawdown'
  | 'thiem-steady-state'
  | 'ogata-banks-1d'
  | 'domenico-3d-plume'
  | 'confined-flow-fdm-2d'
  | 'napl-mobility-screening'
  | 'johnson-ettinger-vapor'
  | 'groundwater-transit-age';

export type HydrogeologyErrorCode =
  | 'HYDRO_INVALID_FINITE_NUMBER'
  | 'HYDRO_NON_POSITIVE_PARAMETER'
  | 'HYDRO_NEGATIVE_PARAMETER'
  | 'HYDRO_INVALID_POROSITY'
  | 'HYDRO_INVALID_STORATIVITY'
  | 'HYDRO_INVALID_RADII'
  | 'HYDRO_INVALID_GRID_DIMENSIONS'
  | 'HYDRO_INVALID_WELL_COORDINATES'
  | 'HYDRO_INVALID_CRACK_RATIO'
  | 'HYDRO_INVALID_RETARDATION'
  | 'HYDRO_INVALID_ITERATION_CONFIG';

export class HydrogeologyInputError extends Error {
  readonly code: HydrogeologyErrorCode;
  readonly parameter: string;

  constructor(code: HydrogeologyErrorCode, parameter: string, message: string) {
    super(`[${code}] ${parameter}: ${message}`);
    this.name = 'HydrogeologyInputError';
    this.code = code;
    this.parameter = parameter;
  }
}

export interface SolverProvenance {
  readonly solverId: HydrogeologySolverId;
  readonly equationBasis: string;
  readonly units: Readonly<Record<string, string>>;
  readonly warnings: readonly string[];
}

// ---------------------------------------------------------------------------
// Input Validation Primitives
// ---------------------------------------------------------------------------

function assertFinite(value: number, parameter: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new HydrogeologyInputError(
      'HYDRO_INVALID_FINITE_NUMBER',
      parameter,
      `Expected a finite real number, received ${String(value)}.`,
    );
  }
}

function assertPositive(value: number, parameter: string): void {
  assertFinite(value, parameter);
  if (value <= 0) {
    throw new HydrogeologyInputError(
      'HYDRO_NON_POSITIVE_PARAMETER',
      parameter,
      `Expected value > 0, received ${value}.`,
    );
  }
}

function assertNonNegative(value: number, parameter: string): void {
  assertFinite(value, parameter);
  if (value < 0) {
    throw new HydrogeologyInputError(
      'HYDRO_NEGATIVE_PARAMETER',
      parameter,
      `Expected value >= 0, received ${value}.`,
    );
  }
}

function assertPorosity(value: number, parameter: string): void {
  assertFinite(value, parameter);
  if (value <= 0 || value > 1) {
    throw new HydrogeologyInputError(
      'HYDRO_INVALID_POROSITY',
      parameter,
      `Effective porosity must satisfy 0 < n_e <= 1, received ${value}.`,
    );
  }
}

function assertStorativity(value: number, parameter: string): void {
  assertFinite(value, parameter);
  if (value <= 0 || value > 1) {
    throw new HydrogeologyInputError(
      'HYDRO_INVALID_STORATIVITY',
      parameter,
      `Storativity must satisfy 0 < S <= 1, received ${value}.`,
    );
  }
}

function assertRetardation(value: number, parameter: string): void {
  assertFinite(value, parameter);
  if (value < 1) {
    throw new HydrogeologyInputError(
      'HYDRO_INVALID_RETARDATION',
      parameter,
      `Retardation factor must satisfy R >= 1, received ${value}.`,
    );
  }
}

function assertCrackRatio(value: number, parameter: string): void {
  assertFinite(value, parameter);
  if (value <= 0 || value > 1) {
    throw new HydrogeologyInputError(
      'HYDRO_INVALID_CRACK_RATIO',
      parameter,
      `Foundation crack ratio must satisfy 0 < eta <= 1, received ${value}.`,
    );
  }
}

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

// ---------------------------------------------------------------------------
// Special Functions (Error Function & Exponential Integral W(u))
// ---------------------------------------------------------------------------

/**
 * Scaled complementary error function polynomial from Abramowitz & Stegun (1964) Eq. 7.1.26,
 * valid for x >= 0.
 */
function erfcxAbramowitzStegun(x: number): number {
  if (x === 0) return 1;
  const t = 1 / (1 + AS_7_1_26_P * x);
  return (
    t *
    (AS_7_1_26_A1 +
      t *
        (AS_7_1_26_A2 +
          t * (AS_7_1_26_A3 + t * (AS_7_1_26_A4 + t * AS_7_1_26_A5))))
  );
}

/**
 * Laplace's continued fraction (Abramowitz & Stegun Eq. 7.1.14) for erfcx(x) = exp(x^2) * erfc(x)
 * evaluated via modified Lentz's algorithm for x >= 2. Avoids tail relative-error loss at high Peclet numbers.
 */
function erfcxLaplaceContinuedFraction(x: number): number {
  const tiny = 1e-30;
  let c = 1 / tiny;
  let d = 1 / x;
  let h = d;

  for (let k = 1; k <= 200; k += 1) {
    const a = 0.5 * k;
    d = a * d + x;
    if (Math.abs(d) < tiny) d = tiny;
    c = x + a / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-15) {
      break;
    }
  }

  return h / SQRT_PI;
}

/**
 * Scaled complementary error function erfcx(x) = exp(x^2) * erfc(x) for x >= 0.
 */
export function erfcx(x: number): number {
  assertNonNegative(x, 'x');
  if (x < 2) {
    return erfcxAbramowitzStegun(x);
  }
  return erfcxLaplaceContinuedFraction(x);
}

/**
 * High-precision complementary error function erfc(x) based on Abramowitz & Stegun (1964) Eq. 7.1.26
 * with Laplace continued-fraction continuation for |x| >= 2.
 */
export function erfc(x: number): number {
  assertFinite(x, 'x');
  if (x === 0) return 1;
  if (x < 0) return 2 - erfc(-x);
  if (x > 27) return 0;
  return Math.exp(-x * x) * erfcx(x);
}

/**
 * High-precision error function erf(x) = 1 - erfc(x).
 */
export function erf(x: number): number {
  assertFinite(x, 'x');
  if (x === 0) return 0;
  if (x < 0) return -erf(-x);
  return 1 - erfc(x);
}

/**
 * Cancellation-free evaluation of erf(upper) - erf(lower).
 */
function erfDifference(upper: number, lower: number): number {
  if (upper === lower) return 0;
  if (upper < lower) return -erfDifference(lower, upper);
  if (lower >= 0) {
    return Math.max(0, erfc(lower) - erfc(upper));
  }
  if (upper <= 0) {
    return Math.max(0, erfc(-upper) - erfc(-lower));
  }
  return 1 - erfc(upper) + (1 - erfc(-lower));
}

/**
 * Exact Theis well function W(u) = E_1(u) = integral_u^inf (exp(-y)/y) dy.
 * Uses the convergent alternating power series (Abramowitz & Stegun 5.1.11) for 0 < u <= 1
 * and Legendre's contracted continued fraction (asymptotic resummation, A&S 5.1.22) for u > 1.
 */
export function theisWellFunction(u: number): number {
  assertPositive(u, 'u');

  if (u <= 1) {
    let sum = -EULER_MASCHERONI - Math.log(u);
    let termPower = 1;
    for (let n = 1; n <= 100; n += 1) {
      termPower = n === 1 ? u : (-termPower * u) / n;
      const delta = termPower / n;
      sum += delta;
      if (Math.abs(delta) <= Math.abs(sum) * 1e-16) {
        break;
      }
    }
    return sum;
  }

  if (u > 745) {
    return 0;
  }

  const tiny = 1e-30;
  let b = u + 1;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;

  for (let k = 1; k <= 300; k += 1) {
    const a = -k * k;
    b += 2;
    d = a * d + b;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + a / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-15) {
      break;
    }
  }

  return h * Math.exp(-u);
}

// ---------------------------------------------------------------------------
// 1. Darcy Flow Solver
// ---------------------------------------------------------------------------

export interface DarcyFlowInput {
  readonly hydraulicConductivityMS: number;
  readonly hydraulicGradient: number;
  readonly effectivePorosity: number;
  readonly crossSectionAreaM2: number;
}

export interface DarcyFlowResult extends SolverProvenance {
  readonly specificDischargeMS: number;
  readonly specificDischargeMPerDay: number;
  readonly linearVelocityMS: number;
  readonly linearVelocityMPerDay: number;
  readonly volumetricDischargeM3S: number;
  readonly volumetricDischargeM3PerDay: number;
}

export function solveDarcyFlow(input: DarcyFlowInput): DarcyFlowResult {
  assertPositive(input.hydraulicConductivityMS, 'hydraulicConductivityMS');
  assertNonNegative(input.hydraulicGradient, 'hydraulicGradient');
  assertPorosity(input.effectivePorosity, 'effectivePorosity');
  assertPositive(input.crossSectionAreaM2, 'crossSectionAreaM2');

  const warnings: string[] = [];
  if (input.hydraulicGradient === 0) {
    warnings.push('ZERO_HYDRAULIC_GRADIENT: Hydraulic gradient is zero; groundwater is stagnant.');
  }
  if (input.hydraulicConductivityMS > 1e-1 && input.hydraulicGradient > 0.1) {
    warnings.push(
      'NON_LAMINAR_REGIME_CHECK: High conductivity and gradient may exceed Darcy laminar validity (verify Reynolds number Re < 1-10).',
    );
  }
  if (input.effectivePorosity > 0.6) {
    warnings.push(
      'HIGH_EFFECTIVE_POROSITY: Effective porosity exceeds 0.60, uncommon in natural mineral sediments.',
    );
  }

  const specificDischargeMS = input.hydraulicConductivityMS * input.hydraulicGradient;
  const specificDischargeMPerDay = specificDischargeMS * SECONDS_PER_DAY;
  const linearVelocityMS = specificDischargeMS / input.effectivePorosity;
  const linearVelocityMPerDay = linearVelocityMS * SECONDS_PER_DAY;
  const volumetricDischargeM3S = specificDischargeMS * input.crossSectionAreaM2;
  const volumetricDischargeM3PerDay = volumetricDischargeM3S * SECONDS_PER_DAY;

  return {
    solverId: 'darcy-flow-1d',
    equationBasis: 'Darcy (1856) / Freeze & Cherry (1979): q = K*i, v = q/n_e, Q = q*A',
    units: {
      specificDischargeMS: 'm/s',
      specificDischargeMPerDay: 'm/d',
      linearVelocityMS: 'm/s',
      linearVelocityMPerDay: 'm/d',
      volumetricDischargeM3S: 'm3/s',
      volumetricDischargeM3PerDay: 'm3/d',
    },
    warnings,
    specificDischargeMS,
    specificDischargeMPerDay,
    linearVelocityMS,
    linearVelocityMPerDay,
    volumetricDischargeM3S,
    volumetricDischargeM3PerDay,
  };
}

// ---------------------------------------------------------------------------
// 2. Theis Transient Drawdown & Thiem Steady-State Solvers
// ---------------------------------------------------------------------------

export interface TheisDrawdownInput {
  readonly pumpingRateM3PerDay: number;
  readonly transmissivityM2PerDay: number;
  readonly storativity: number;
  readonly radiusM: number;
  readonly timeDays: number;
}

export interface TheisDrawdownResult extends SolverProvenance {
  readonly drawdownM: number;
  readonly dimensionlessU: number;
  readonly wellFunctionW: number;
  readonly cooperJacobApproxM: number | null;
  readonly pumpingRateM3S: number;
  readonly transmissivityM2S: number;
}

export function solveTheisDrawdown(input: TheisDrawdownInput): TheisDrawdownResult {
  assertPositive(input.pumpingRateM3PerDay, 'pumpingRateM3PerDay');
  assertPositive(input.transmissivityM2PerDay, 'transmissivityM2PerDay');
  assertStorativity(input.storativity, 'storativity');
  assertPositive(input.radiusM, 'radiusM');
  assertPositive(input.timeDays, 'timeDays');

  const warnings: string[] = [];
  if (input.storativity > 0.05) {
    warnings.push(
      'UNCONFINED_STORATIVITY_RANGE: Storativity > 0.05 exceeds typical confined elastic storage; verify Theis confined-aquifer assumptions.',
    );
  }

  const dimensionlessU =
    (input.radiusM * input.radiusM * input.storativity) /
    (4 * input.transmissivityM2PerDay * input.timeDays);
  const wellFunctionW = theisWellFunction(dimensionlessU);
  const factor = input.pumpingRateM3PerDay / (4 * Math.PI * input.transmissivityM2PerDay);
  const drawdownM = factor * wellFunctionW;

  const cooperJacobApproxM =
    dimensionlessU <= 0.05
      ? factor * (-EULER_MASCHERONI - Math.log(dimensionlessU))
      : null;

  if (dimensionlessU > 10) {
    warnings.push(
      'EARLY_TIME_NEGLIGIBLE_DRAWDOWN: Dimensionless argument u > 10; hydraulic response at radiusM is negligible.',
    );
  }

  return {
    solverId: 'theis-transient-drawdown',
    equationBasis:
      'Theis (1935) confined transient radial flow: s = (Q / (4*pi*T)) * W(u), u = r^2*S / (4*T*t)',
    units: {
      drawdownM: 'm',
      dimensionlessU: '1',
      wellFunctionW: '1',
      cooperJacobApproxM: 'm',
      pumpingRateM3S: 'm3/s',
      transmissivityM2S: 'm2/s',
    },
    warnings,
    drawdownM,
    dimensionlessU,
    wellFunctionW,
    cooperJacobApproxM,
    pumpingRateM3S: input.pumpingRateM3PerDay / SECONDS_PER_DAY,
    transmissivityM2S: input.transmissivityM2PerDay / SECONDS_PER_DAY,
  };
}

export interface ThiemSteadyStateInput {
  readonly pumpingRateM3PerDay: number;
  readonly transmissivityM2PerDay: number;
  readonly r1M: number;
  readonly r2M: number;
}

export interface ThiemSteadyStateResult extends SolverProvenance {
  readonly headDifferenceM: number;
  readonly drawdownDifferenceM: number;
  readonly radiusRatio: number;
  readonly pumpingRateM3S: number;
  readonly transmissivityM2S: number;
}

export function solveThiemSteadyState(input: ThiemSteadyStateInput): ThiemSteadyStateResult {
  assertPositive(input.pumpingRateM3PerDay, 'pumpingRateM3PerDay');
  assertPositive(input.transmissivityM2PerDay, 'transmissivityM2PerDay');
  assertPositive(input.r1M, 'r1M');
  assertPositive(input.r2M, 'r2M');

  if (input.r2M <= input.r1M) {
    throw new HydrogeologyInputError(
      'HYDRO_INVALID_RADII',
      'r2M',
      `Outer observation radius r2M (${input.r2M}) must be strictly greater than inner radius r1M (${input.r1M}).`,
    );
  }

  const radiusRatio = input.r2M / input.r1M;
  const headDifferenceM =
    (input.pumpingRateM3PerDay / (2 * Math.PI * input.transmissivityM2PerDay)) *
    Math.log(radiusRatio);

  return {
    solverId: 'thiem-steady-state',
    equationBasis:
      'Thiem (1906) / Freeze & Cherry (1979) steady confined radial flow: h2 - h1 = s1 - s2 = (Q / (2*pi*T)) * ln(r2/r1)',
    units: {
      headDifferenceM: 'm',
      drawdownDifferenceM: 'm',
      radiusRatio: '1',
      pumpingRateM3S: 'm3/s',
      transmissivityM2S: 'm2/s',
    },
    warnings: [],
    headDifferenceM,
    drawdownDifferenceM: headDifferenceM,
    radiusRatio,
    pumpingRateM3S: input.pumpingRateM3PerDay / SECONDS_PER_DAY,
    transmissivityM2S: input.transmissivityM2PerDay / SECONDS_PER_DAY,
  };
}

// ---------------------------------------------------------------------------
// 3. Ogata-Banks 1D Advection-Dispersion-Retardation-Decay Solver
// ---------------------------------------------------------------------------

export interface OgataBanks1DInput {
  readonly sourceConcMgL: number;
  readonly velocityMPerDay: number;
  readonly dispersionM2PerDay: number;
  readonly distanceM: number;
  readonly timeDays: number;
  readonly retardationFactor?: number;
  readonly decayRatePerDay?: number;
}

export interface OgataBanks1DResult extends SolverProvenance {
  readonly concentrationMgL: number;
  readonly concentrationKgM3: number;
  readonly relativeConcentration: number;
  readonly retardedVelocityMPerDay: number;
  readonly retardedDispersionM2PerDay: number;
  readonly pecletNumber: number;
  readonly advectiveFrontM: number;
}

/**
 * Evaluates exp(exponent) * erfc(z) without intermediate overflow or cancellation.
 * When z > 0, caller supplies the algebraically simplified shiftedExponent = exponent - z^2 <= 0
 * so exp(exponent) * erfc(z) = exp(shiftedExponent) * erfcx(z).
 */
function safeExpTimesErfc(exponent: number, z: number, shiftedExponent: number): number {
  if (z <= 0) {
    if (exponent < -745) return 0;
    return Math.exp(exponent) * erfc(z);
  }
  if (shiftedExponent < -745) return 0;
  return Math.exp(shiftedExponent) * erfcx(z);
}

export function solveOgataBanks1D(input: OgataBanks1DInput): OgataBanks1DResult {
  assertNonNegative(input.sourceConcMgL, 'sourceConcMgL');
  assertPositive(input.velocityMPerDay, 'velocityMPerDay');
  assertPositive(input.dispersionM2PerDay, 'dispersionM2PerDay');
  assertNonNegative(input.distanceM, 'distanceM');
  assertNonNegative(input.timeDays, 'timeDays');

  const retardationFactor = input.retardationFactor ?? 1;
  const decayRatePerDay = input.decayRatePerDay ?? 0;
  assertRetardation(retardationFactor, 'retardationFactor');
  assertNonNegative(decayRatePerDay, 'decayRatePerDay');

  const warnings: string[] = [];
  const vr = input.velocityMPerDay / retardationFactor;
  const dr = input.dispersionM2PerDay / retardationFactor;
  const pecletNumber = (input.velocityMPerDay * input.distanceM) / input.dispersionM2PerDay;
  const advectiveFrontM = vr * input.timeDays;

  let relativeConcentration: number;
  if (input.sourceConcMgL === 0) {
    relativeConcentration = 0;
  } else if (input.distanceM === 0) {
    relativeConcentration = 1;
  } else if (input.timeDays === 0) {
    relativeConcentration = 0;
    warnings.push('ZERO_ELAPSED_TIME: At t = 0 with x > 0, initial domain concentration is zero.');
  } else {
    const ud = Math.sqrt(vr * vr + 4 * dr * decayRatePerDay);
    const denom = 2 * Math.sqrt(dr * input.timeDays);
    const dxFront = input.distanceM - vr * input.timeDays;
    // Exact algebraic identity: exp1 - z1^2 === exp2 - z2^2 === -((x - vr*t)^2)/(4*dr*t) - lambda*t <= 0
    const shiftedExp =
      -(dxFront * dxFront) / (4 * dr * input.timeDays) - decayRatePerDay * input.timeDays;

    const exp1 = ((vr - ud) * input.distanceM) / (2 * dr);
    const z1 = (input.distanceM - ud * input.timeDays) / denom;
    const exp2 = ((vr + ud) * input.distanceM) / (2 * dr);
    const z2 = (input.distanceM + ud * input.timeDays) / denom;

    const term1 = safeExpTimesErfc(exp1, z1, shiftedExp);
    const term2 = safeExpTimesErfc(exp2, z2, shiftedExp);
    relativeConcentration = clamp01(0.5 * (term1 + term2));
  }

  const concentrationMgL = input.sourceConcMgL * relativeConcentration;
  const concentrationKgM3 = concentrationMgL * 1e-3;

  return {
    solverId: 'ogata-banks-1d',
    equationBasis:
      'Ogata & Banks (1961) / Bear (1979) / van Genuchten & Alves (1982) 1D ADE with linear retardation R and bulk first-order decay lambda (erfc via A&S 7.1.26)',
    units: {
      concentrationMgL: 'mg/L',
      concentrationKgM3: 'kg/m3',
      relativeConcentration: '1',
      retardedVelocityMPerDay: 'm/d',
      retardedDispersionM2PerDay: 'm2/d',
      pecletNumber: '1',
      advectiveFrontM: 'm',
    },
    warnings,
    concentrationMgL,
    concentrationKgM3,
    relativeConcentration,
    retardedVelocityMPerDay: vr,
    retardedDispersionM2PerDay: dr,
    pecletNumber,
    advectiveFrontM,
  };
}

// ---------------------------------------------------------------------------
// 4. Domenico (1987) 3D Continuous-Source Plume Solver
// ---------------------------------------------------------------------------

export interface Domenico3DInput {
  readonly sourceConcMgL: number;
  readonly sourceWidthY_M: number;
  readonly sourceDepthZ_M: number;
  readonly velocityMPerDay: number;
  readonly alphaX_M: number;
  readonly alphaY_M: number;
  readonly alphaZ_M: number;
  readonly xM: number;
  readonly yM: number;
  readonly zM: number;
  readonly timeDays: number;
  readonly decayRatePerDay?: number;
  readonly retardationFactor?: number;
}

export interface Domenico3DResult extends SolverProvenance {
  readonly concentrationMgL: number;
  readonly concentrationKgM3: number;
  readonly relativeConcentration: number;
  readonly longitudinalFactor: number;
  readonly transverseFactorY: number;
  readonly verticalFactorZ: number;
  readonly retardedVelocityMPerDay: number;
  readonly decayFactorGamma: number;
}

function sourcePlaneIndicator(coord: number, halfSpan: number): number {
  const absCoord = Math.abs(coord);
  if (absCoord < halfSpan) return 1;
  if (absCoord === halfSpan) return 0.5;
  return 0;
}

export function solveDomenico3D(input: Domenico3DInput): Domenico3DResult {
  assertNonNegative(input.sourceConcMgL, 'sourceConcMgL');
  assertPositive(input.sourceWidthY_M, 'sourceWidthY_M');
  assertPositive(input.sourceDepthZ_M, 'sourceDepthZ_M');
  assertPositive(input.velocityMPerDay, 'velocityMPerDay');
  assertPositive(input.alphaX_M, 'alphaX_M');
  assertPositive(input.alphaY_M, 'alphaY_M');
  assertPositive(input.alphaZ_M, 'alphaZ_M');
  assertNonNegative(input.xM, 'xM');
  assertFinite(input.yM, 'yM');
  assertFinite(input.zM, 'zM');
  assertNonNegative(input.timeDays, 'timeDays');

  const decayRatePerDay = input.decayRatePerDay ?? 0;
  const retardationFactor = input.retardationFactor ?? 1;
  assertNonNegative(decayRatePerDay, 'decayRatePerDay');
  assertRetardation(retardationFactor, 'retardationFactor');

  const warnings: string[] = [];
  if (input.alphaY_M > input.alphaX_M || input.alphaZ_M > input.alphaY_M) {
    warnings.push(
      'ATYPICAL_DISPERSIVITY_ORDER: Typical aquifer dispersivity hierarchy satisfies alphaX >= alphaY >= alphaZ.',
    );
  }
  if (input.xM > 0 && input.xM / input.alphaX_M < 2) {
    warnings.push(
      'LOW_LONGITUDINAL_PECLET: Domenico (1987) approximation can underpredict slightly when x / alphaX < 2.',
    );
  }

  const vr = input.velocityMPerDay / retardationFactor;
  const decayFactorGamma = Math.sqrt(1 + (4 * decayRatePerDay * input.alphaX_M) / vr);

  let longitudinalFactor: number;
  let transverseFactorY: number;
  let verticalFactorZ: number;

  if (input.xM === 0) {
    transverseFactorY = sourcePlaneIndicator(input.yM, input.sourceWidthY_M / 2);
    verticalFactorZ = sourcePlaneIndicator(input.zM, input.sourceDepthZ_M / 2);
    longitudinalFactor = input.timeDays > 0 ? 1 : 0;
  } else if (input.timeDays === 0) {
    longitudinalFactor = 0;
    const denomY = 2 * Math.sqrt(input.alphaY_M * input.xM);
    const denomZ = 2 * Math.sqrt(input.alphaZ_M * input.xM);
    transverseFactorY =
      0.5 *
      erfDifference(
        (input.yM + input.sourceWidthY_M / 2) / denomY,
        (input.yM - input.sourceWidthY_M / 2) / denomY,
      );
    verticalFactorZ =
      0.5 *
      erfDifference(
        (input.zM + input.sourceDepthZ_M / 2) / denomZ,
        (input.zM - input.sourceDepthZ_M / 2) / denomZ,
      );
    warnings.push('ZERO_ELAPSED_TIME: At t = 0 with x > 0, plume concentration is zero.');
  } else {
    const expX = (input.xM / (2 * input.alphaX_M)) * (1 - decayFactorGamma);
    const zX =
      (input.xM - vr * input.timeDays * decayFactorGamma) /
      (2 * Math.sqrt(input.alphaX_M * vr * input.timeDays));
    const dxFront = input.xM - vr * input.timeDays;
    const shiftedExpX =
      -(dxFront * dxFront) / (4 * input.alphaX_M * vr * input.timeDays) -
      decayRatePerDay * input.timeDays;
    longitudinalFactor = clamp01(0.5 * safeExpTimesErfc(expX, zX, shiftedExpX));

    const denomY = 2 * Math.sqrt(input.alphaY_M * input.xM);
    transverseFactorY = clamp01(
      0.5 *
        erfDifference(
          (input.yM + input.sourceWidthY_M / 2) / denomY,
          (input.yM - input.sourceWidthY_M / 2) / denomY,
        ),
    );

    const denomZ = 2 * Math.sqrt(input.alphaZ_M * input.xM);
    verticalFactorZ = clamp01(
      0.5 *
        erfDifference(
          (input.zM + input.sourceDepthZ_M / 2) / denomZ,
          (input.zM - input.sourceDepthZ_M / 2) / denomZ,
        ),
    );
  }

  const relativeConcentration =
    input.sourceConcMgL === 0
      ? 0
      : clamp01(longitudinalFactor * transverseFactorY * verticalFactorZ);
  const concentrationMgL = input.sourceConcMgL * relativeConcentration;
  const concentrationKgM3 = concentrationMgL * 1e-3;

  return {
    solverId: 'domenico-3d-plume',
    equationBasis:
      'Domenico (1987) Eq. 17 3D analytical continuous-source plume model (centered planar source [-Y/2,Y/2]x[-Z/2,Z/2], linear retardation R, first-order decay lambda)',
    units: {
      concentrationMgL: 'mg/L',
      concentrationKgM3: 'kg/m3',
      relativeConcentration: '1',
      longitudinalFactor: '1',
      transverseFactorY: '1',
      verticalFactorZ: '1',
      retardedVelocityMPerDay: 'm/d',
      decayFactorGamma: '1',
    },
    warnings,
    concentrationMgL,
    concentrationKgM3,
    relativeConcentration,
    longitudinalFactor,
    transverseFactorY,
    verticalFactorZ,
    retardedVelocityMPerDay: vr,
    decayFactorGamma,
  };
}

// ---------------------------------------------------------------------------
// 5. 2D Confined Groundwater Flow Finite-Difference Solver (Gauss-Seidel / SOR)
// ---------------------------------------------------------------------------

export interface PumpingWell2D {
  readonly ix: number;
  readonly iy: number;
  readonly pumpingRateM3PerDay: number; // positive = extraction, negative = injection
}

export interface ConfinedFlowGrid2DInput {
  readonly nx: number;
  readonly ny: number;
  readonly dxM: number;
  readonly dyM: number;
  readonly transmissivityM2PerDay: number;
  readonly headWestM: number;
  readonly headEastM: number;
  readonly pumpingWells: readonly PumpingWell2D[];
  readonly maxIterations?: number;
  readonly toleranceM?: number;
}

export interface ConfinedFlowGrid2DResult extends SolverProvenance {
  readonly headsM: readonly (readonly number[])[]; // indexed as headsM[iy][ix]
  readonly converged: boolean;
  readonly iterations: number;
  readonly relaxationOmega: number;
  readonly maxResidualM: number;
  readonly maxHeadChangeM: number;
  readonly minHeadM: number;
  readonly maxHeadM: number;
  readonly westBoundaryFluxM3PerDay: number; // positive = inflow from West boundary
  readonly eastBoundaryFluxM3PerDay: number; // positive = inflow from East boundary
  readonly totalWellExtractionM3PerDay: number; // positive = net extraction by interior wells
  readonly massBalanceErrorM3PerDay: number;
  readonly massBalanceRelativePct: number;
}

function readCell(buffer: Float64Array, index: number): number {
  const value = buffer[index];
  return value === undefined ? 0 : value;
}

export function solveConfinedFlowGrid2D(
  input: ConfinedFlowGrid2DInput,
): ConfinedFlowGrid2DResult {
  assertFinite(input.nx, 'nx');
  assertFinite(input.ny, 'ny');
  if (!Number.isInteger(input.nx) || input.nx < 3) {
    throw new HydrogeologyInputError(
      'HYDRO_INVALID_GRID_DIMENSIONS',
      'nx',
      `Grid width nx must be an integer >= 3 (West/East Dirichlet + >=1 interior column), received ${input.nx}.`,
    );
  }
  if (!Number.isInteger(input.ny) || input.ny < 1) {
    throw new HydrogeologyInputError(
      'HYDRO_INVALID_GRID_DIMENSIONS',
      'ny',
      `Grid height ny must be an integer >= 1, received ${input.ny}.`,
    );
  }
  assertPositive(input.dxM, 'dxM');
  assertPositive(input.dyM, 'dyM');
  assertPositive(input.transmissivityM2PerDay, 'transmissivityM2PerDay');
  assertFinite(input.headWestM, 'headWestM');
  assertFinite(input.headEastM, 'headEastM');

  const maxIterations = input.maxIterations ?? DEFAULT_MAX_ITERATIONS;
  const toleranceM = input.toleranceM ?? DEFAULT_TOLERANCE_M;
  assertFinite(maxIterations, 'maxIterations');
  if (!Number.isInteger(maxIterations) || maxIterations < 1) {
    throw new HydrogeologyInputError(
      'HYDRO_INVALID_ITERATION_CONFIG',
      'maxIterations',
      `maxIterations must be a positive integer, received ${maxIterations}.`,
    );
  }
  assertPositive(toleranceM, 'toleranceM');

  const { nx, ny } = input;
  const warnings: string[] = [];
  const wellFlux = new Float64Array(nx * ny);

  let totalWellExtractionM3PerDay = 0;
  let totalWellInjectionM3PerDay = 0;

  for (let w = 0; w < input.pumpingWells.length; w += 1) {
    const well = input.pumpingWells[w];
    if (well === undefined) continue;
    assertFinite(well.ix, `pumpingWells[${w}].ix`);
    assertFinite(well.iy, `pumpingWells[${w}].iy`);
    assertFinite(well.pumpingRateM3PerDay, `pumpingWells[${w}].pumpingRateM3PerDay`);

    if (
      !Number.isInteger(well.ix) ||
      !Number.isInteger(well.iy) ||
      well.ix < 0 ||
      well.ix >= nx ||
      well.iy < 0 ||
      well.iy >= ny
    ) {
      throw new HydrogeologyInputError(
        'HYDRO_INVALID_WELL_COORDINATES',
        `pumpingWells[${w}]`,
        `Well coordinates (${well.ix}, ${well.iy}) out of grid bounds [0..${nx - 1}] x [0..${ny - 1}].`,
      );
    }

    if (well.ix === 0 || well.ix === nx - 1) {
      warnings.push(
        `WELL_ON_FIXED_HEAD_BOUNDARY: Well at (${well.ix}, ${well.iy}) lies on a prescribed-head boundary and does not modify interior head.`,
      );
      continue;
    }

    const idx = well.iy * nx + well.ix;
    wellFlux[idx] = readCell(wellFlux, idx) + well.pumpingRateM3PerDay;
  }

  for (let iy = 0; iy < ny; iy += 1) {
    for (let ix = 1; ix < nx - 1; ix += 1) {
      const q = readCell(wellFlux, iy * nx + ix);
      if (q > 0) {
        totalWellExtractionM3PerDay += q;
      } else if (q < 0) {
        totalWellInjectionM3PerDay += -q;
      }
    }
  }
  const netWellExtractionM3PerDay = totalWellExtractionM3PerDay - totalWellInjectionM3PerDay;

  const cx = (input.transmissivityM2PerDay * input.dyM) / input.dxM;
  const cy = (input.transmissivityM2PerDay * input.dxM) / input.dyM;

  // Deterministic optimal SOR factor bounded in [1.0, 1.9] for guaranteed convergence on SPD Laplacian
  const jacobiRadius =
    ny === 1
      ? Math.cos(Math.PI / (nx - 1))
      : (cx * Math.cos(Math.PI / (nx - 1)) + cy) / (cx + cy);
  const clampedRadius = Math.min(0.999999, Math.max(0, jacobiRadius));
  const optimalOmega = 2 / (1 + Math.sqrt(1 - clampedRadius * clampedRadius));
  const relaxationOmega = Math.min(1.9, Math.max(1.0, optimalOmega));

  // Linear initialization between West and East Dirichlet boundaries
  const heads = new Float64Array(nx * ny);
  for (let iy = 0; iy < ny; iy += 1) {
    for (let ix = 0; ix < nx; ix += 1) {
      const frac = ix / (nx - 1);
      heads[iy * nx + ix] = input.headWestM + frac * (input.headEastM - input.headWestM);
    }
  }

  let iterations = 0;
  let maxHeadChangeM = 0;
  let maxResidualM = 0;
  let converged = false;

  for (let iter = 1; iter <= maxIterations; iter += 1) {
    iterations = iter;
    maxHeadChangeM = 0;

    for (let iy = 0; iy < ny; iy += 1) {
      const cySouth = iy > 0 ? cy : 0;
      const cyNorth = iy < ny - 1 ? cy : 0;
      const diag = 2 * cx + cySouth + cyNorth;

      for (let ix = 1; ix < nx - 1; ix += 1) {
        const idx = iy * nx + ix;
        const hOld = readCell(heads, idx);
        const hWest = readCell(heads, idx - 1);
        const hEast = readCell(heads, idx + 1);
        const hSouth = iy > 0 ? readCell(heads, idx - nx) : 0;
        const hNorth = iy < ny - 1 ? readCell(heads, idx + nx) : 0;
        const qCell = readCell(wellFlux, idx);

        const hGaussSeidel =
          (cx * (hWest + hEast) + cySouth * hSouth + cyNorth * hNorth - qCell) / diag;
        const hNew = hOld + relaxationOmega * (hGaussSeidel - hOld);
        heads[idx] = hNew;

        const change = Math.abs(hNew - hOld);
        if (change > maxHeadChangeM) {
          maxHeadChangeM = change;
        }
      }
    }

    // Evaluate true discrete stencil head residual after full sweep
    maxResidualM = 0;
    for (let iy = 0; iy < ny; iy += 1) {
      const cySouth = iy > 0 ? cy : 0;
      const cyNorth = iy < ny - 1 ? cy : 0;
      const diag = 2 * cx + cySouth + cyNorth;

      for (let ix = 1; ix < nx - 1; ix += 1) {
        const idx = iy * nx + ix;
        const hCenter = readCell(heads, idx);
        const hWest = readCell(heads, idx - 1);
        const hEast = readCell(heads, idx + 1);
        const hSouth = iy > 0 ? readCell(heads, idx - nx) : 0;
        const hNorth = iy < ny - 1 ? readCell(heads, idx + nx) : 0;
        const qCell = readCell(wellFlux, idx);

        const fluxImbalance =
          cx * (hWest - hCenter) +
          cx * (hEast - hCenter) +
          cySouth * (hSouth - hCenter) +
          cyNorth * (hNorth - hCenter) -
          qCell;
        const headResidual = Math.abs(fluxImbalance) / diag;
        if (headResidual > maxResidualM) {
          maxResidualM = headResidual;
        }
      }
    }

    if (maxResidualM <= toleranceM && maxHeadChangeM <= toleranceM) {
      converged = true;
      break;
    }
  }

  if (!converged) {
    warnings.push(
      `SOLVER_DID_NOT_CONVERGE: Reached maxIterations (${maxIterations}) with maxResidualM=${maxResidualM.toExponential(3)} > toleranceM=${toleranceM.toExponential(3)}.`,
    );
  }

  // Compute exact discrete boundary fluxes & mass balance
  let westBoundaryFluxM3PerDay = 0;
  let eastBoundaryFluxM3PerDay = 0;
  for (let iy = 0; iy < ny; iy += 1) {
    const rowStart = iy * nx;
    westBoundaryFluxM3PerDay += cx * (readCell(heads, rowStart) - readCell(heads, rowStart + 1));
    eastBoundaryFluxM3PerDay +=
      cx * (readCell(heads, rowStart + nx - 1) - readCell(heads, rowStart + nx - 2));
  }

  const massBalanceErrorM3PerDay =
    westBoundaryFluxM3PerDay + eastBoundaryFluxM3PerDay - netWellExtractionM3PerDay;

  const totalInflow =
    Math.max(0, westBoundaryFluxM3PerDay) +
    Math.max(0, eastBoundaryFluxM3PerDay) +
    totalWellInjectionM3PerDay;
  const totalOutflow =
    Math.max(0, -westBoundaryFluxM3PerDay) +
    Math.max(0, -eastBoundaryFluxM3PerDay) +
    totalWellExtractionM3PerDay;
  const fluxScale = Math.max(totalInflow, totalOutflow);
  const massBalanceRelativePct =
    fluxScale > 0 ? (Math.abs(massBalanceErrorM3PerDay) / fluxScale) * 100 : 0;

  // Assemble immutable 2D head matrix headsM[iy][ix] and min/max bounds
  const headsM: number[][] = [];
  let minHeadM = Number.POSITIVE_INFINITY;
  let maxHeadM = Number.NEGATIVE_INFINITY;

  for (let iy = 0; iy < ny; iy += 1) {
    const row: number[] = [];
    for (let ix = 0; ix < nx; ix += 1) {
      const h = readCell(heads, iy * nx + ix);
      row.push(h);
      if (h < minHeadM) minHeadM = h;
      if (h > maxHeadM) maxHeadM = h;
    }
    headsM.push(row);
  }

  return {
    solverId: 'confined-flow-fdm-2d',
    equationBasis:
      '2D steady-state confined groundwater flow T*(d2h/dx2 + d2h/dy2) - Q/(dx*dy) = 0 solved by cell-centered finite-difference SOR (Dirichlet West/East, Neumann no-flow North/South)',
    units: {
      headsM: 'm',
      maxResidualM: 'm',
      maxHeadChangeM: 'm',
      minHeadM: 'm',
      maxHeadM: 'm',
      westBoundaryFluxM3PerDay: 'm3/d',
      eastBoundaryFluxM3PerDay: 'm3/d',
      totalWellExtractionM3PerDay: 'm3/d',
      massBalanceErrorM3PerDay: 'm3/d',
      massBalanceRelativePct: '%',
    },
    warnings,
    headsM,
    converged,
    iterations,
    relaxationOmega,
    maxResidualM,
    maxHeadChangeM,
    minHeadM,
    maxHeadM,
    westBoundaryFluxM3PerDay,
    eastBoundaryFluxM3PerDay,
    totalWellExtractionM3PerDay: netWellExtractionM3PerDay,
    massBalanceErrorM3PerDay,
    massBalanceRelativePct,
  };
}

// ---------------------------------------------------------------------------
// 6. NAPL (LNAPL / DNAPL) Mobility & Hydrostatic Thickness Screening
// ---------------------------------------------------------------------------

export type NaplType = 'LNAPL' | 'DNAPL';
export type VerticalMigrationPotential = 'low' | 'moderate' | 'high';

export interface NaplMobilityInput {
  readonly densityKgM3: number;
  readonly waterDensityKgM3?: number;
  readonly freeProductThicknessM: number;
  readonly capillaryHeadM: number;
}

export interface NaplMobilityResult extends SolverProvenance {
  readonly naplType: NaplType;
  readonly specificGravity: number;
  readonly densityContrastKgM3: number;
  readonly estimatedTrueThicknessM: number;
  readonly capillaryExaggerationM: number;
  readonly criticalPoolThicknessM: number | null;
  readonly buoyancyDrivingHeadM: number;
  readonly capillaryBreakthroughRatio: number | null;
  readonly verticalMigrationPotential: VerticalMigrationPotential;
  readonly verticalBreachPredicted: boolean;
}

export function estimateNaplMobility(input: NaplMobilityInput): NaplMobilityResult {
  assertPositive(input.densityKgM3, 'densityKgM3');
  const waterDensityKgM3 = input.waterDensityKgM3 ?? DEFAULT_WATER_DENSITY_KG_M3;
  assertPositive(waterDensityKgM3, 'waterDensityKgM3');
  assertNonNegative(input.freeProductThicknessM, 'freeProductThicknessM');
  assertNonNegative(input.capillaryHeadM, 'capillaryHeadM');

  const warnings: string[] = [];
  const specificGravity = input.densityKgM3 / waterDensityKgM3;
  const densityContrastKgM3 = input.densityKgM3 - waterDensityKgM3;
  const naplType: NaplType = input.densityKgM3 < waterDensityKgM3 ? 'LNAPL' : 'DNAPL';
  const buoyancyDrivingHeadM =
    (densityContrastKgM3 / waterDensityKgM3) * input.freeProductThicknessM;

  let estimatedTrueThicknessM: number;
  let capillaryExaggerationM: number;
  let criticalPoolThicknessM: number | null;
  let capillaryBreakthroughRatio: number | null;
  let verticalMigrationPotential: VerticalMigrationPotential;
  let verticalBreachPredicted: boolean;

  if (naplType === 'LNAPL') {
    // Hydrostatic equilibrium between open monitoring well and porous medium (Ballestero et al., 1994; Charbeneau, 2000):
    // H_formation = max(0, H_well - (rho_w / (rho_w - rho_n)) * h_c)
    capillaryExaggerationM =
      (waterDensityKgM3 / (waterDensityKgM3 - input.densityKgM3)) * input.capillaryHeadM;
    estimatedTrueThicknessM = Math.max(0, input.freeProductThicknessM - capillaryExaggerationM);
    criticalPoolThicknessM = capillaryExaggerationM;
    capillaryBreakthroughRatio = 0;
    verticalMigrationPotential = 'low';
    verticalBreachPredicted = false;

    if (input.freeProductThicknessM > 0 && estimatedTrueThicknessM === 0) {
      warnings.push(
        'LNAPL_CAPILLARY_IMMOBILIZED: Measured well thickness does not exceed capillary exaggeration threshold; formation mobile LNAPL thickness approaches zero.',
      );
    }
  } else {
    capillaryExaggerationM = 0;
    estimatedTrueThicknessM = input.freeProductThicknessM;

    if (densityContrastKgM3 === 0) {
      criticalPoolThicknessM = null;
      capillaryBreakthroughRatio = 0;
      verticalMigrationPotential = 'low';
      verticalBreachPredicted = false;
      warnings.push(
        'NEUTRAL_BUOYANCY_DENSITY: NAPL density equals water density; gravitational vertical driving force is zero.',
      );
    } else {
      // Kueper & McWhorter (1991) / Pankow & Cherry (1996) critical DNAPL pool height:
      // H_crit = (rho_w / (rho_n - rho_w)) * h_c
      criticalPoolThicknessM = (waterDensityKgM3 / densityContrastKgM3) * input.capillaryHeadM;

      if (input.capillaryHeadM === 0) {
        capillaryBreakthroughRatio = null;
        if (input.freeProductThicknessM > 0) {
          verticalMigrationPotential = 'high';
          verticalBreachPredicted = true;
          warnings.push(
            'ZERO_CAPILLARY_BARRIER: capillaryHeadM is zero; DNAPL faces no capillary entry resistance to downward migration.',
          );
        } else {
          verticalMigrationPotential = 'low';
          verticalBreachPredicted = false;
        }
      } else {
        capillaryBreakthroughRatio = buoyancyDrivingHeadM / input.capillaryHeadM;
        if (capillaryBreakthroughRatio > 1) {
          verticalMigrationPotential = 'high';
          verticalBreachPredicted = true;
        } else if (capillaryBreakthroughRatio >= 0.5) {
          verticalMigrationPotential = 'moderate';
          verticalBreachPredicted = false;
        } else {
          verticalMigrationPotential = 'low';
          verticalBreachPredicted = false;
        }
      }
    }
  }

  return {
    solverId: 'napl-mobility-screening',
    equationBasis:
      'NAPL hydrostatic equilibrium & capillary entry screening (Kueper & McWhorter, 1991; Ballestero et al., 1994; Pankow & Cherry, 1996)',
    units: {
      specificGravity: '1',
      densityContrastKgM3: 'kg/m3',
      estimatedTrueThicknessM: 'm',
      capillaryExaggerationM: 'm',
      criticalPoolThicknessM: 'm',
      buoyancyDrivingHeadM: 'm',
      capillaryBreakthroughRatio: '1',
    },
    warnings,
    naplType,
    specificGravity,
    densityContrastKgM3,
    estimatedTrueThicknessM,
    capillaryExaggerationM,
    criticalPoolThicknessM,
    buoyancyDrivingHeadM,
    capillaryBreakthroughRatio,
    verticalMigrationPotential,
    verticalBreachPredicted,
  };
}

// ---------------------------------------------------------------------------
// 7. Johnson & Ettinger (1991) Vapor Intrusion Solver
// ---------------------------------------------------------------------------

export type VaporTransportRegime = 'diffusive' | 'advective_diffusive' | 'advection_dominated';

export interface JohnsonEttingerVaporInput {
  readonly sourceVaporConcUgM3: number;
  readonly effectiveDiffusivityM2S: number;
  readonly depthToSourceM: number;
  readonly buildingAreaM2: number;
  readonly crackRatio: number;
  readonly buildingAirExchangePerHr: number;
  readonly buildingHeightM: number;
  readonly advectiveFlowM3S?: number;
  readonly slabThicknessM?: number;
  readonly crackDiffusivityM2S?: number;
}

export interface JohnsonEttingerVaporResult extends SolverProvenance {
  readonly attenuationFactorAlpha: number;
  readonly indoorVaporConcUgM3: number;
  readonly indoorVaporConcKgM3: number;
  readonly buildingVentilationM3S: number;
  readonly crackAreaM2: number;
  readonly crackPecletNumber: number;
  readonly regime: VaporTransportRegime;
}

export function solveJohnsonEttingerVapor(
  input: JohnsonEttingerVaporInput,
): JohnsonEttingerVaporResult {
  assertNonNegative(input.sourceVaporConcUgM3, 'sourceVaporConcUgM3');
  assertPositive(input.effectiveDiffusivityM2S, 'effectiveDiffusivityM2S');
  assertPositive(input.depthToSourceM, 'depthToSourceM');
  assertPositive(input.buildingAreaM2, 'buildingAreaM2');
  assertCrackRatio(input.crackRatio, 'crackRatio');
  assertPositive(input.buildingAirExchangePerHr, 'buildingAirExchangePerHr');
  assertPositive(input.buildingHeightM, 'buildingHeightM');

  const advectiveFlowM3S = input.advectiveFlowM3S ?? 0;
  const slabThicknessM = input.slabThicknessM ?? DEFAULT_SLAB_THICKNESS_M;
  const crackDiffusivityM2S = input.crackDiffusivityM2S ?? input.effectiveDiffusivityM2S;

  assertNonNegative(advectiveFlowM3S, 'advectiveFlowM3S');
  assertPositive(slabThicknessM, 'slabThicknessM');
  assertPositive(crackDiffusivityM2S, 'crackDiffusivityM2S');

  const warnings: string[] = [];
  const buildingVentilationM3S =
    (input.buildingAreaM2 * input.buildingHeightM * input.buildingAirExchangePerHr) /
    SECONDS_PER_HOUR;
  const crackAreaM2 = input.crackRatio * input.buildingAreaM2;

  const soilConductanceM3S =
    (input.effectiveDiffusivityM2S * input.buildingAreaM2) / input.depthToSourceM;
  const crackConductanceM3S = (crackDiffusivityM2S * crackAreaM2) / slabThicknessM;
  const aJe = soilConductanceM3S / buildingVentilationM3S;

  let crackPecletNumber = 0;
  let rawAlpha: number;

  if (advectiveFlowM3S === 0) {
    // Purely diffusive limit (Johnson & Ettinger 1991, Eq. 21)
    rawAlpha = aJe / (1 + aJe + soilConductanceM3S / crackConductanceM3S);
  } else {
    // General advective-diffusive Johnson & Ettinger (1991) Eq. 20,
    // divided top and bottom by exp(xi) and using expm1(-xi) to prevent overflow and cancellation.
    crackPecletNumber = advectiveFlowM3S / crackConductanceM3S;
    const cJe = soilConductanceM3S / advectiveFlowM3S;
    const expNegXi = crackPecletNumber > 745 ? 0 : Math.exp(-crackPecletNumber);
    const oneMinusExpNegXi =
      crackPecletNumber > 745 ? 1 : -Math.expm1(-crackPecletNumber);
    rawAlpha = aJe / (1 + aJe * expNegXi + cJe * oneMinusExpNegXi);
  }

  if (advectiveFlowM3S > buildingVentilationM3S) {
    warnings.push(
      'ADVECTIVE_FLOW_EXCEEDS_VENTILATION: Soil-gas entry flow exceeds building air exchange rate; attenuation factor capped at 1.0.',
    );
  }

  const attenuationFactorAlpha = clamp01(rawAlpha);
  const indoorVaporConcUgM3 = input.sourceVaporConcUgM3 * attenuationFactorAlpha;
  const indoorVaporConcKgM3 = indoorVaporConcUgM3 * 1e-9;

  let regime: VaporTransportRegime;
  if (advectiveFlowM3S === 0 || crackPecletNumber < 0.1) {
    regime = 'diffusive';
  } else if (crackPecletNumber < 5) {
    regime = 'advective_diffusive';
  } else {
    regime = 'advection_dominated';
  }

  return {
    solverId: 'johnson-ettinger-vapor',
    equationBasis:
      'Johnson & Ettinger (1991) Eq. 20/21 steady-state soil-gas vapor intrusion attenuation factor alpha (default slab thickness 0.10 m)',
    units: {
      attenuationFactorAlpha: '1',
      indoorVaporConcUgM3: 'ug/m3',
      indoorVaporConcKgM3: 'kg/m3',
      buildingVentilationM3S: 'm3/s',
      crackAreaM2: 'm2',
      crackPecletNumber: '1',
    },
    warnings,
    attenuationFactorAlpha,
    indoorVaporConcUgM3,
    indoorVaporConcKgM3,
    buildingVentilationM3S,
    crackAreaM2,
    crackPecletNumber,
    regime,
  };
}

// ---------------------------------------------------------------------------
// 8. Groundwater Advective Transit Age Estimator
// ---------------------------------------------------------------------------

export interface GroundwaterAgeInput {
  readonly distanceM: number;
  readonly hydraulicConductivityMS: number;
  readonly hydraulicGradient: number;
  readonly effectivePorosity: number;
}

export interface GroundwaterAgeResult extends SolverProvenance {
  readonly transitTimeSeconds: number;
  readonly transitTimeDays: number;
  readonly transitTimeYears: number;
  readonly linearVelocityMS: number;
  readonly linearVelocityMPerDay: number;
}

export function estimateGroundwaterAge(input: GroundwaterAgeInput): GroundwaterAgeResult {
  assertNonNegative(input.distanceM, 'distanceM');
  assertPositive(input.hydraulicConductivityMS, 'hydraulicConductivityMS');
  assertPositive(input.hydraulicGradient, 'hydraulicGradient');
  assertPorosity(input.effectivePorosity, 'effectivePorosity');

  const warnings: string[] = [];
  const linearVelocityMS =
    (input.hydraulicConductivityMS * input.hydraulicGradient) / input.effectivePorosity;
  const linearVelocityMPerDay = linearVelocityMS * SECONDS_PER_DAY;
  const transitTimeSeconds = input.distanceM / linearVelocityMS;
  const transitTimeDays = transitTimeSeconds / SECONDS_PER_DAY;
  const transitTimeYears = transitTimeDays / DAYS_PER_YEAR;

  if (input.distanceM === 0) {
    warnings.push('ZERO_TRAVEL_DISTANCE: Travel distance is zero; advective groundwater age is 0.');
  }
  if (transitTimeYears > 10_000) {
    warnings.push(
      'PALEOWATER_TIMESCALE: Advective age exceeds 10,000 years; steady-state piston-flow assumptions may not hold across paleoclimate shifts.',
    );
  }

  return {
    solverId: 'groundwater-transit-age',
    equationBasis:
      'Piston-flow advective Darcy travel time (Freeze & Cherry, 1979): t = (L * n_e) / (K * i), Julian year = 365.25 d',
    units: {
      transitTimeSeconds: 's',
      transitTimeDays: 'd',
      transitTimeYears: 'yr',
      linearVelocityMS: 'm/s',
      linearVelocityMPerDay: 'm/d',
    },
    warnings,
    transitTimeSeconds,
    transitTimeDays,
    transitTimeYears,
    linearVelocityMS,
    linearVelocityMPerDay,
  };
}
