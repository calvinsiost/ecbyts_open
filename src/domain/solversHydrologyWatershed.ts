// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-016).
// Deterministic environmental hydrology, erosion, surface water quality,
// D8 watershed delineation, constructed wetland sizing, and landfill solvers.

export type HydrologySolverErrorCode =
  | 'NON_FINITE_NUMBER'
  | 'NON_POSITIVE_VALUE'
  | 'NEGATIVE_VALUE'
  | 'OUT_OF_RANGE'
  | 'INVALID_DIMENSION'
  | 'INVALID_DEM_SHAPE'
  | 'INCONSISTENT_PHYSICAL_STATE';

export class HydrologySolverError extends Error {
  readonly code: HydrologySolverErrorCode;
  readonly solverId: string;
  readonly field: string;

  constructor(
    code: HydrologySolverErrorCode,
    solverId: string,
    field: string,
    message: string,
  ) {
    super(message);
    this.name = 'HydrologySolverError';
    this.code = code;
    this.solverId = solverId;
    this.field = field;
  }
}

export interface SolverProvenance<TSolverId extends string = string> {
  readonly solverId: TSolverId;
  readonly equationBasis: string;
  readonly units: Readonly<Record<string, string>>;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function assertFinite(solverId: string, field: string, value: number): void {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new HydrologySolverError(
      'NON_FINITE_NUMBER',
      solverId,
      field,
      `${field} must be a finite number.`,
    );
  }
}

function assertPositive(solverId: string, field: string, value: number): void {
  assertFinite(solverId, field, value);
  if (value <= 0) {
    throw new HydrologySolverError(
      'NON_POSITIVE_VALUE',
      solverId,
      field,
      `${field} must be strictly greater than 0.`,
    );
  }
}

function assertNonNegative(solverId: string, field: string, value: number): void {
  assertFinite(solverId, field, value);
  if (value < 0) {
    throw new HydrologySolverError(
      'NEGATIVE_VALUE',
      solverId,
      field,
      `${field} must be greater than or equal to 0.`,
    );
  }
}

function assertRange(
  solverId: string,
  field: string,
  value: number,
  min: number,
  max: number,
  minInclusive = true,
  maxInclusive = true,
): void {
  assertFinite(solverId, field, value);
  const belowMin = minInclusive ? value < min : value <= min;
  const aboveMax = maxInclusive ? value > max : value >= max;
  if (belowMin || aboveMax) {
    const leftBracket = minInclusive ? '[' : '(';
    const rightBracket = maxInclusive ? ']' : ')';
    throw new HydrologySolverError(
      'OUT_OF_RANGE',
      solverId,
      field,
      `${field} must be within ${leftBracket}${min}, ${max}${rightBracket}.`,
    );
  }
}

function assertPositiveInteger(solverId: string, field: string, value: number): void {
  assertFinite(solverId, field, value);
  if (!Number.isInteger(value) || value < 1) {
    throw new HydrologySolverError(
      'INVALID_DIMENSION',
      solverId,
      field,
      `${field} must be an integer >= 1.`,
    );
  }
}

// ---------------------------------------------------------------------------
// 1. USDA-NRCS SCS Curve Number Direct Surface Runoff
// ---------------------------------------------------------------------------

export interface ScsCurveNumberInput {
  readonly rainfallMm: number;
  readonly curveNumber: number;
  readonly initialAbstractionRatio?: number;
}

export interface ScsCurveNumberResult extends SolverProvenance<'hydro.scs-curve-number.v1'> {
  readonly rainfallMm: number;
  readonly curveNumber: number;
  readonly initialAbstractionRatio: number;
  readonly potentialRetentionSMm: number;
  readonly initialAbstractionIaMm: number;
  readonly runoffMm: number;
  readonly actualRetentionMm: number;
  readonly runoffCoefficient: number;
}

export function solveScsCurveNumber(input: ScsCurveNumberInput): ScsCurveNumberResult {
  const solverId = 'hydro.scs-curve-number.v1' as const;
  const lambda = input.initialAbstractionRatio ?? 0.2;

  assertNonNegative(solverId, 'rainfallMm', input.rainfallMm);
  assertRange(solverId, 'curveNumber', input.curveNumber, 0, 100, false, true);
  assertRange(solverId, 'initialAbstractionRatio', lambda, 0, 1, true, true);

  const potentialRetentionSMm = normalizeZero(25400 / input.curveNumber - 254);
  const initialAbstractionIaMm = normalizeZero(lambda * potentialRetentionSMm);

  let runoffMm = 0;
  let actualRetentionMm = 0;
  if (input.rainfallMm > initialAbstractionIaMm) {
    const effectiveRain = input.rainfallMm - initialAbstractionIaMm;
    runoffMm = normalizeZero((effectiveRain * effectiveRain) / (effectiveRain + potentialRetentionSMm));
    actualRetentionMm = normalizeZero(effectiveRain - runoffMm);
  }

  const runoffCoefficient =
    input.rainfallMm > 0 ? normalizeZero(runoffMm / input.rainfallMm) : 0;

  return {
    solverId,
    equationBasis: 'USDA-NRCS SCS Curve Number (NEH-630 / TR-55, SI metric: S = 25400/CN - 254)',
    units: {
      rainfallMm: 'mm',
      potentialRetentionSMm: 'mm',
      initialAbstractionIaMm: 'mm',
      runoffMm: 'mm',
      actualRetentionMm: 'mm',
      runoffCoefficient: 'dimensionless',
    },
    rainfallMm: normalizeZero(input.rainfallMm),
    curveNumber: input.curveNumber,
    initialAbstractionRatio: normalizeZero(lambda),
    potentialRetentionSMm,
    initialAbstractionIaMm,
    runoffMm,
    actualRetentionMm,
    runoffCoefficient,
  };
}

// ---------------------------------------------------------------------------
// 2. Green-Ampt Infiltration Solver
// ---------------------------------------------------------------------------

export interface GreenAmptInput {
  readonly hydraulicConductivityMmHr: number;
  readonly suctionHeadMm: number;
  readonly moistureDeficit: number;
  readonly cumulativeInfiltrationMm: number;
}

export interface GreenAmptResult extends SolverProvenance<'hydro.green-ampt.v1'> {
  readonly infiltrationRateMmHr: number;
  readonly cumulativeInfiltrationMm: number;
  readonly infiltratedVolumeLitersPerM2: number;
  readonly infiltratedVolumeM3PerHa: number;
  readonly suctionMoistureProductMm: number;
  readonly wettingFrontDepthMm: number | null;
  readonly pondedElapsedTimeHr: number;
}

export function solveGreenAmptInfiltration(input: GreenAmptInput): GreenAmptResult {
  const solverId = 'hydro.green-ampt.v1' as const;

  assertPositive(solverId, 'hydraulicConductivityMmHr', input.hydraulicConductivityMmHr);
  assertNonNegative(solverId, 'suctionHeadMm', input.suctionHeadMm);
  assertRange(solverId, 'moistureDeficit', input.moistureDeficit, 0, 1, true, true);
  assertPositive(solverId, 'cumulativeInfiltrationMm', input.cumulativeInfiltrationMm);

  const psiDeltaTheta = normalizeZero(input.suctionHeadMm * input.moistureDeficit);
  const infiltrationRateMmHr = normalizeZero(
    input.hydraulicConductivityMmHr * (1 + psiDeltaTheta / input.cumulativeInfiltrationMm),
  );

  const pondedElapsedTimeHr =
    psiDeltaTheta > 0
      ? normalizeZero(
          (input.cumulativeInfiltrationMm -
            psiDeltaTheta * Math.log(1 + input.cumulativeInfiltrationMm / psiDeltaTheta)) /
            input.hydraulicConductivityMmHr,
        )
      : normalizeZero(input.cumulativeInfiltrationMm / input.hydraulicConductivityMmHr);

  const wettingFrontDepthMm =
    input.moistureDeficit > 0
      ? normalizeZero(input.cumulativeInfiltrationMm / input.moistureDeficit)
      : null;

  return {
    solverId,
    equationBasis: 'Green & Ampt (1911) / Chow, Maidment & Mays (1988): f = K * (1 + psi * deltaTheta / F)',
    units: {
      infiltrationRateMmHr: 'mm/h',
      cumulativeInfiltrationMm: 'mm',
      infiltratedVolumeLitersPerM2: 'L/m2',
      infiltratedVolumeM3PerHa: 'm3/ha',
      suctionMoistureProductMm: 'mm',
      wettingFrontDepthMm: 'mm',
      pondedElapsedTimeHr: 'h',
    },
    infiltrationRateMmHr,
    cumulativeInfiltrationMm: input.cumulativeInfiltrationMm,
    infiltratedVolumeLitersPerM2: input.cumulativeInfiltrationMm,
    infiltratedVolumeM3PerHa: normalizeZero(input.cumulativeInfiltrationMm * 10),
    suctionMoistureProductMm: psiDeltaTheta,
    wettingFrontDepthMm,
    pondedElapsedTimeHr,
  };
}

// ---------------------------------------------------------------------------
// 3. Manning Open-Channel Uniform Flow Solver
// ---------------------------------------------------------------------------

export interface ManningChannelInput {
  readonly roughnessN: number;
  readonly areaM2: number;
  readonly wettedPerimeterM: number;
  readonly bedSlope: number;
}

export interface ManningChannelResult extends SolverProvenance<'hydro.manning-channel.v1'> {
  readonly hydraulicRadiusM: number;
  readonly meanVelocityMPerS: number;
  readonly dischargeM3PerS: number;
  readonly conveyanceM3PerS: number;
}

export function solveManningChannel(input: ManningChannelInput): ManningChannelResult {
  const solverId = 'hydro.manning-channel.v1' as const;

  assertPositive(solverId, 'roughnessN', input.roughnessN);
  assertPositive(solverId, 'areaM2', input.areaM2);
  assertPositive(solverId, 'wettedPerimeterM', input.wettedPerimeterM);
  assertPositive(solverId, 'bedSlope', input.bedSlope);

  const hydraulicRadiusM = normalizeZero(input.areaM2 / input.wettedPerimeterM);
  const rTwoThirds = Math.pow(hydraulicRadiusM, 2 / 3);
  const conveyanceM3PerS = normalizeZero((input.areaM2 / input.roughnessN) * rTwoThirds);
  const meanVelocityMPerS = normalizeZero(
    (1 / input.roughnessN) * rTwoThirds * Math.sqrt(input.bedSlope),
  );
  const dischargeM3PerS = normalizeZero(input.areaM2 * meanVelocityMPerS);

  return {
    solverId,
    equationBasis: 'Manning Uniform Open-Channel Flow Equation (SI): V = (1/n) * R^(2/3) * S^(1/2), Q = A * V',
    units: {
      hydraulicRadiusM: 'm',
      meanVelocityMPerS: 'm/s',
      dischargeM3PerS: 'm3/s',
      conveyanceM3PerS: 'm3/s',
    },
    hydraulicRadiusM,
    meanVelocityMPerS,
    dischargeM3PerS,
    conveyanceM3PerS,
  };
}

// ---------------------------------------------------------------------------
// 4. Streeter-Phelps Dissolved Oxygen Sag Solver
// ---------------------------------------------------------------------------

export interface StreeterPhelpsInput {
  readonly initialDoMgL: number;
  readonly saturationDoMgL: number;
  readonly initialBodMgL: number;
  readonly reaerationK2PerDay: number;
  readonly deoxygenationK1PerDay: number;
  readonly velocityMPerDay: number;
  readonly distanceM: number;
}

export interface StreeterPhelpsResult extends SolverProvenance<'hydro.streeter-phelps.v1'> {
  readonly travelTimeDays: number;
  readonly initialDeficitMgL: number;
  readonly oxygenDeficitMgL: number;
  readonly dissolvedOxygenMgL: number;
  readonly remainingBodMgL: number;
  readonly criticalTimeDays: number;
  readonly criticalDistanceM: number;
  readonly criticalDeficitMgL: number;
  readonly criticalMinDoMgL: number;
  readonly degenerateK1EqK2: boolean;
  readonly anaerobicAtTarget: boolean;
  readonly anaerobicAtCriticalPoint: boolean;
}

const STREETER_PHELPS_RELATIVE_EPS = 1e-7;

export function solveStreeterPhelpsDoSag(input: StreeterPhelpsInput): StreeterPhelpsResult {
  const solverId = 'hydro.streeter-phelps.v1' as const;

  assertNonNegative(solverId, 'initialDoMgL', input.initialDoMgL);
  assertPositive(solverId, 'saturationDoMgL', input.saturationDoMgL);
  if (input.initialDoMgL > input.saturationDoMgL) {
    throw new HydrologySolverError(
      'INCONSISTENT_PHYSICAL_STATE',
      solverId,
      'initialDoMgL',
      'initialDoMgL cannot exceed saturationDoMgL in classic Streeter-Phelps oxygen sag.',
    );
  }
  assertNonNegative(solverId, 'initialBodMgL', input.initialBodMgL);
  assertPositive(solverId, 'reaerationK2PerDay', input.reaerationK2PerDay);
  assertPositive(solverId, 'deoxygenationK1PerDay', input.deoxygenationK1PerDay);
  assertPositive(solverId, 'velocityMPerDay', input.velocityMPerDay);
  assertNonNegative(solverId, 'distanceM', input.distanceM);

  const k1 = input.deoxygenationK1PerDay;
  const k2 = input.reaerationK2PerDay;
  const l0 = input.initialBodMgL;
  const d0 = normalizeZero(input.saturationDoMgL - input.initialDoMgL);
  const t = normalizeZero(input.distanceM / input.velocityMPerDay);
  const remainingBodMgL = normalizeZero(l0 * Math.exp(-k1 * t));

  const kScale = Math.max(k1, k2);
  const degenerateK1EqK2 = Math.abs(k2 - k1) <= STREETER_PHELPS_RELATIVE_EPS * kScale;

  let oxygenDeficitMgL: number;
  let criticalTimeDays: number;
  let criticalDeficitMgL: number;

  if (degenerateK1EqK2) {
    // L'Hopital limit as k2 -> k1: D(t) = (k1 * L0 * t + D0) * exp(-k * t)
    const kEff = 0.5 * (k1 + k2);
    oxygenDeficitMgL = normalizeZero(
      k1 * l0 * t * Math.exp(-kEff * t) + d0 * Math.exp(-k2 * t),
    );

    if (k1 * l0 > k2 * d0) {
      criticalTimeDays = normalizeZero((1 - (k2 * d0) / (k1 * l0)) / kEff);
      criticalDeficitMgL = normalizeZero(
        k1 * l0 * criticalTimeDays * Math.exp(-kEff * criticalTimeDays) +
          d0 * Math.exp(-k2 * criticalTimeDays),
      );
    } else {
      criticalTimeDays = 0;
      criticalDeficitMgL = d0;
    }
  } else {
    const dk = k2 - k1;
    oxygenDeficitMgL = normalizeZero(
      ((k1 * l0) / dk) * (Math.exp(-k1 * t) - Math.exp(-k2 * t)) + d0 * Math.exp(-k2 * t),
    );

    if (k1 * l0 > k2 * d0) {
      const log1pArg = (dk / k1) * (1 - (k2 * d0) / (k1 * l0));
      criticalTimeDays = normalizeZero(Math.log1p(log1pArg) / dk);
      criticalDeficitMgL = normalizeZero(
        ((k1 * l0) / dk) *
          (Math.exp(-k1 * criticalTimeDays) - Math.exp(-k2 * criticalTimeDays)) +
          d0 * Math.exp(-k2 * criticalTimeDays),
      );
    } else {
      criticalTimeDays = 0;
      criticalDeficitMgL = d0;
    }
  }

  const dissolvedOxygenMgL = normalizeZero(Math.max(0, input.saturationDoMgL - oxygenDeficitMgL));
  const criticalMinDoMgL = normalizeZero(Math.max(0, input.saturationDoMgL - criticalDeficitMgL));
  const criticalDistanceM = normalizeZero(criticalTimeDays * input.velocityMPerDay);

  return {
    solverId,
    equationBasis:
      'Streeter & Phelps (1925) First-Order BOD-DO Sag ODE (base-e rate constants, explicit L-Hopital branch for k1 ~= k2)',
    units: {
      travelTimeDays: 'days',
      initialDeficitMgL: 'mg/L',
      oxygenDeficitMgL: 'mg/L',
      dissolvedOxygenMgL: 'mg/L',
      remainingBodMgL: 'mg/L',
      criticalTimeDays: 'days',
      criticalDistanceM: 'm',
      criticalDeficitMgL: 'mg/L',
      criticalMinDoMgL: 'mg/L',
    },
    travelTimeDays: t,
    initialDeficitMgL: d0,
    oxygenDeficitMgL,
    dissolvedOxygenMgL,
    remainingBodMgL,
    criticalTimeDays,
    criticalDistanceM,
    criticalDeficitMgL,
    criticalMinDoMgL,
    degenerateK1EqK2,
    anaerobicAtTarget: oxygenDeficitMgL >= input.saturationDoMgL,
    anaerobicAtCriticalPoint: criticalDeficitMgL >= input.saturationDoMgL,
  };
}

// ---------------------------------------------------------------------------
// 5. USLE Soil Loss & Erosion Severity Classification
// ---------------------------------------------------------------------------

export type UsleErosionSeverity = 'very_low' | 'low' | 'moderate' | 'high' | 'very_high';

export interface UsleSoilLossInput {
  readonly erosivityR: number;
  readonly erodibilityK: number;
  readonly slopeLengthFactorLS: number;
  readonly coverFactorC: number;
  readonly supportPracticeP: number;
}

export interface UsleSoilLossResult extends SolverProvenance<'hydro.usle-soil-loss.v1'> {
  readonly annualSoilLossTonnesPerHaPerYear: number;
  readonly soilLossKgPerM2PerYear: number;
  readonly severityClass: UsleErosionSeverity;
}

function classifyUsleSeverity(annualLossTonnesPerHaPerYear: number): UsleErosionSeverity {
  if (annualLossTonnesPerHaPerYear < 5) {
    return 'very_low';
  }
  if (annualLossTonnesPerHaPerYear < 10) {
    return 'low';
  }
  if (annualLossTonnesPerHaPerYear < 20) {
    return 'moderate';
  }
  if (annualLossTonnesPerHaPerYear < 50) {
    return 'high';
  }
  return 'very_high';
}

export function solveUsleSoilLoss(input: UsleSoilLossInput): UsleSoilLossResult {
  const solverId = 'hydro.usle-soil-loss.v1' as const;

  assertNonNegative(solverId, 'erosivityR', input.erosivityR);
  assertNonNegative(solverId, 'erodibilityK', input.erodibilityK);
  assertNonNegative(solverId, 'slopeLengthFactorLS', input.slopeLengthFactorLS);
  assertRange(solverId, 'coverFactorC', input.coverFactorC, 0, 1, true, true);
  assertRange(solverId, 'supportPracticeP', input.supportPracticeP, 0, 1, true, true);

  const annualSoilLossTonnesPerHaPerYear = normalizeZero(
    input.erosivityR *
      input.erodibilityK *
      input.slopeLengthFactorLS *
      input.coverFactorC *
      input.supportPracticeP,
  );
  const soilLossKgPerM2PerYear = normalizeZero(annualSoilLossTonnesPerHaPerYear * 0.1);
  const severityClass = classifyUsleSeverity(annualSoilLossTonnesPerHaPerYear);

  return {
    solverId,
    equationBasis:
      'Wischmeier & Smith (1978) Universal Soil Loss Equation (USLE SI): A = R * K * LS * C * P; bands <5 / 5-10 / 10-20 / 20-50 / >=50 t/(ha*yr)',
    units: {
      annualSoilLossTonnesPerHaPerYear: 't/(ha*yr)',
      soilLossKgPerM2PerYear: 'kg/(m2*yr)',
      erosivityR: 'MJ*mm/(ha*h*yr)',
      erodibilityK: 't*ha*h/(ha*MJ*mm)',
    },
    annualSoilLossTonnesPerHaPerYear,
    soilLossKgPerM2PerYear,
    severityClass,
  };
}

// ---------------------------------------------------------------------------
// 6. D8 Watershed Flow Direction & Flow Accumulation
// ---------------------------------------------------------------------------

export type D8DirectionCode = -1 | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface D8Offset {
  readonly code: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
  readonly cardinal: 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW' | 'N' | 'NE';
  readonly dRow: -1 | 0 | 1;
  readonly dCol: -1 | 0 | 1;
  readonly distanceFactor: number;
}

export const D8_OFFSETS: readonly D8Offset[] = [
  { code: 0, cardinal: 'E', dRow: 0, dCol: 1, distanceFactor: 1 },
  { code: 1, cardinal: 'SE', dRow: 1, dCol: 1, distanceFactor: Math.SQRT2 },
  { code: 2, cardinal: 'S', dRow: 1, dCol: 0, distanceFactor: 1 },
  { code: 3, cardinal: 'SW', dRow: 1, dCol: -1, distanceFactor: Math.SQRT2 },
  { code: 4, cardinal: 'W', dRow: 0, dCol: -1, distanceFactor: 1 },
  { code: 5, cardinal: 'NW', dRow: -1, dCol: -1, distanceFactor: Math.SQRT2 },
  { code: 6, cardinal: 'N', dRow: -1, dCol: 0, distanceFactor: 1 },
  { code: 7, cardinal: 'NE', dRow: -1, dCol: 1, distanceFactor: Math.SQRT2 },
] as const;

export interface D8WatershedInput {
  readonly rows: number;
  readonly cols: number;
  readonly cellSizeM: number;
  readonly elevationsM: readonly number[];
}

export interface D8WatershedResult extends SolverProvenance<'hydro.d8-watershed.v1'> {
  readonly rows: number;
  readonly cols: number;
  readonly cellSizeM: number;
  readonly flowDirection: readonly D8DirectionCode[];
  readonly flowAccumulationCells: readonly number[];
  readonly outletIndices: readonly number[];
  readonly maxAccumulationCells: number;
  readonly maxAccumulationIndex: number;
  readonly maxAccumulationRow: number;
  readonly maxAccumulationCol: number;
  readonly maxContributingAreaM2: number;
  readonly maxContributingAreaKm2: number;
}

export function delineateD8Watershed(input: D8WatershedInput): D8WatershedResult {
  const solverId = 'hydro.d8-watershed.v1' as const;

  assertPositiveInteger(solverId, 'rows', input.rows);
  assertPositiveInteger(solverId, 'cols', input.cols);
  assertPositive(solverId, 'cellSizeM', input.cellSizeM);

  const totalCells = input.rows * input.cols;
  if (!Array.isArray(input.elevationsM) || input.elevationsM.length !== totalCells) {
    throw new HydrologySolverError(
      'INVALID_DEM_SHAPE',
      solverId,
      'elevationsM',
      `elevationsM length must equal rows * cols (${totalCells}).`,
    );
  }

  for (let i = 0; i < totalCells; i += 1) {
    const z = input.elevationsM[i];
    if (z === undefined || !Number.isFinite(z)) {
      throw new HydrologySolverError(
        'NON_FINITE_NUMBER',
        solverId,
        `elevationsM[${i}]`,
        `Elevation at cell index ${i} must be a finite number.`,
      );
    }
  }

  const flowDirection: D8DirectionCode[] = new Array<D8DirectionCode>(totalCells).fill(-1);
  const downstreamIndex: number[] = new Array<number>(totalCells).fill(-1);
  const inDegree: number[] = new Array<number>(totalCells).fill(0);
  const outletIndices: number[] = [];

  for (let r = 0; r < input.rows; r += 1) {
    for (let c = 0; c < input.cols; c += 1) {
      const idx = r * input.cols + c;
      const zCenter = input.elevationsM[idx];
      if (zCenter === undefined) {
        continue;
      }

      let bestDir: D8DirectionCode = -1;
      let bestTarget = -1;
      let bestSlope = 0;

      for (const offset of D8_OFFSETS) {
        const nr = r + offset.dRow;
        const nc = c + offset.dCol;
        if (nr < 0 || nr >= input.rows || nc < 0 || nc >= input.cols) {
          continue;
        }
        const nIdx = nr * input.cols + nc;
        const zNeighbor = input.elevationsM[nIdx];
        if (zNeighbor === undefined) {
          continue;
        }
        const drop = zCenter - zNeighbor;
        if (drop <= 0) {
          continue;
        }
        const slope = drop / (offset.distanceFactor * input.cellSizeM);
        if (bestDir === -1 || slope > bestSlope * (1 + 1e-12)) {
          bestSlope = slope;
          bestDir = offset.code;
          bestTarget = nIdx;
        }
      }

      flowDirection[idx] = bestDir;
      downstreamIndex[idx] = bestTarget;
      if (bestTarget === -1) {
        outletIndices.push(idx);
      } else {
        inDegree[bestTarget] = (inDegree[bestTarget] ?? 0) + 1;
      }
    }
  }

  // Kahn's topological sweep over strict-descent DAG (inclusive cell count >= 1)
  const flowAccumulationCells: number[] = new Array<number>(totalCells).fill(1);
  const queue: number[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    if ((inDegree[i] ?? 0) === 0) {
      queue.push(i);
    }
  }

  let head = 0;
  while (head < queue.length) {
    const current = queue[head];
    head += 1;
    if (current === undefined) {
      continue;
    }
    const target = downstreamIndex[current] ?? -1;
    if (target === -1) {
      continue;
    }

    const currentAcc = flowAccumulationCells[current] ?? 1;
    flowAccumulationCells[target] = (flowAccumulationCells[target] ?? 1) + currentAcc;

    const remainingIn = (inDegree[target] ?? 0) - 1;
    inDegree[target] = remainingIn;
    if (remainingIn === 0) {
      queue.push(target);
    }
  }

  let maxAccumulationCells = 0;
  let maxAccumulationIndex = 0;
  for (let i = 0; i < totalCells; i += 1) {
    const acc = flowAccumulationCells[i] ?? 0;
    if (acc > maxAccumulationCells) {
      maxAccumulationCells = acc;
      maxAccumulationIndex = i;
    }
  }

  const maxAccumulationRow = Math.floor(maxAccumulationIndex / input.cols);
  const maxAccumulationCol = maxAccumulationIndex % input.cols;
  const maxContributingAreaM2 = normalizeZero(
    maxAccumulationCells * input.cellSizeM * input.cellSizeM,
  );
  const maxContributingAreaKm2 = normalizeZero(maxContributingAreaM2 / 1_000_000);

  return {
    solverId,
    equationBasis:
      'O-Callaghan & Mark (1984) D8 Steepest-Descent Flow Direction (0=E clockwise..7=NE, -1=pit/outlet) & Inclusive DAG Flow Accumulation',
    units: {
      cellSizeM: 'm',
      flowDirection: 'D8_index(-1..7)',
      flowAccumulationCells: 'cells',
      maxContributingAreaM2: 'm2',
      maxContributingAreaKm2: 'km2',
    },
    rows: input.rows,
    cols: input.cols,
    cellSizeM: input.cellSizeM,
    flowDirection,
    flowAccumulationCells,
    outletIndices,
    maxAccumulationCells,
    maxAccumulationIndex,
    maxAccumulationRow,
    maxAccumulationCol,
    maxContributingAreaM2,
    maxContributingAreaKm2,
  };
}

// ---------------------------------------------------------------------------
// 7. Constructed Wetland Sizing (Kickuth / Reed Plug-Flow Model)
// ---------------------------------------------------------------------------

export interface ConstructedWetlandInput {
  readonly flowM3PerDay: number;
  readonly inletBodMgL: number;
  readonly targetBodMgL: number;
  readonly rateConstantK20PerDay: number;
  readonly waterDepthM: number;
  readonly porosity: number;
  readonly temperatureC?: number;
}

export interface ConstructedWetlandResult
  extends SolverProvenance<'hydro.constructed-wetland.v1'> {
  readonly temperatureC: number;
  readonly adjustedRateConstantKTPerDay: number;
  readonly hydraulicRetentionTimeDays: number;
  readonly minSurfaceAreaM2: number;
  readonly minSurfaceAreaHa: number;
  readonly effectivePoreVolumeM3: number;
  readonly totalBedVolumeM3: number;
  readonly hydraulicLoadingRateMPerDay: number;
  readonly bodRemovalEfficiencyPct: number;
}

const WETLAND_ARRHENIUS_THETA = 1.06;

export function sizeConstructedWetland(
  input: ConstructedWetlandInput,
): ConstructedWetlandResult {
  const solverId = 'hydro.constructed-wetland.v1' as const;
  const temperatureC = input.temperatureC ?? 20;

  assertPositive(solverId, 'flowM3PerDay', input.flowM3PerDay);
  assertPositive(solverId, 'inletBodMgL', input.inletBodMgL);
  assertPositive(solverId, 'targetBodMgL', input.targetBodMgL);
  if (input.targetBodMgL >= input.inletBodMgL) {
    throw new HydrologySolverError(
      'INCONSISTENT_PHYSICAL_STATE',
      solverId,
      'targetBodMgL',
      'targetBodMgL must be strictly less than inletBodMgL for treatment sizing.',
    );
  }
  assertPositive(solverId, 'rateConstantK20PerDay', input.rateConstantK20PerDay);
  assertPositive(solverId, 'waterDepthM', input.waterDepthM);
  assertRange(solverId, 'porosity', input.porosity, 0, 1, false, true);
  assertRange(solverId, 'temperatureC', temperatureC, 0, 50, true, true);

  const adjustedRateConstantKTPerDay = normalizeZero(
    input.rateConstantK20PerDay * Math.pow(WETLAND_ARRHENIUS_THETA, temperatureC - 20),
  );
  const hydraulicRetentionTimeDays = normalizeZero(
    Math.log(input.inletBodMgL / input.targetBodMgL) / adjustedRateConstantKTPerDay,
  );
  const effectivePoreVolumeM3 = normalizeZero(input.flowM3PerDay * hydraulicRetentionTimeDays);
  const minSurfaceAreaM2 = normalizeZero(
    effectivePoreVolumeM3 / (input.waterDepthM * input.porosity),
  );
  const minSurfaceAreaHa = normalizeZero(minSurfaceAreaM2 / 10_000);
  const totalBedVolumeM3 = normalizeZero(minSurfaceAreaM2 * input.waterDepthM);
  const hydraulicLoadingRateMPerDay = normalizeZero(input.flowM3PerDay / minSurfaceAreaM2);
  const bodRemovalEfficiencyPct = normalizeZero(
    (1 - input.targetBodMgL / input.inletBodMgL) * 100,
  );

  return {
    solverId,
    equationBasis:
      'Kickuth (1977) / Reed, Crites & Middlebrooks (1995) First-Order Plug-Flow Wetland Sizing: As = Q * ln(C0/Ce) / (kT * d * n), kT = k20 * 1.06^(T-20)',
    units: {
      temperatureC: 'degC',
      adjustedRateConstantKTPerDay: '1/day',
      hydraulicRetentionTimeDays: 'days',
      minSurfaceAreaM2: 'm2',
      minSurfaceAreaHa: 'ha',
      effectivePoreVolumeM3: 'm3',
      totalBedVolumeM3: 'm3',
      hydraulicLoadingRateMPerDay: 'm/day',
      bodRemovalEfficiencyPct: '%',
    },
    temperatureC: normalizeZero(temperatureC),
    adjustedRateConstantKTPerDay,
    hydraulicRetentionTimeDays,
    minSurfaceAreaM2,
    minSurfaceAreaHa,
    effectivePoreVolumeM3,
    totalBedVolumeM3,
    hydraulicLoadingRateMPerDay,
    bodRemovalEfficiencyPct,
  };
}

// ---------------------------------------------------------------------------
// 8. Landfill Leachate Water Balance & First-Order LandGEM Biogas Estimator
// ---------------------------------------------------------------------------

export const DEFAULT_LANDGEM_L0_M3_PER_TONNE = 100;
export const DEFAULT_LANDGEM_DECAY_K_PER_YEAR = 0.04;

export interface LandfillLeachateGasInput {
  readonly areaM2: number;
  readonly annualRainfallMm: number;
  readonly runoffCoeff: number;
  readonly evapCoeff: number;
  readonly wasteMassTonnes: number;
  readonly gasPotentialL0M3PerTonne?: number;
  readonly decayKPerYear?: number;
  readonly ageYears: number;
}

export interface LandfillLeachateGasResult
  extends SolverProvenance<'hydro.landfill-leachate-landgem.v1'> {
  readonly netInfiltrationCoeff: number;
  readonly annualRainfallVolumeM3: number;
  readonly annualLeachateM3PerYear: number;
  readonly dailyAverageLeachateM3PerDay: number;
  readonly gasPotentialL0M3PerTonne: number;
  readonly decayKPerYear: number;
  readonly methaneGenerationM3PerYear: number;
  readonly totalBiogasGenerationM3PerYear: number;
  readonly cumulativeMethaneM3: number;
}

export function estimateLandfillLeachateAndGas(
  input: LandfillLeachateGasInput,
): LandfillLeachateGasResult {
  const solverId = 'hydro.landfill-leachate-landgem.v1' as const;
  const l0 = input.gasPotentialL0M3PerTonne ?? DEFAULT_LANDGEM_L0_M3_PER_TONNE;
  const k = input.decayKPerYear ?? DEFAULT_LANDGEM_DECAY_K_PER_YEAR;

  assertPositive(solverId, 'areaM2', input.areaM2);
  assertNonNegative(solverId, 'annualRainfallMm', input.annualRainfallMm);
  assertRange(solverId, 'runoffCoeff', input.runoffCoeff, 0, 1, true, true);
  assertRange(solverId, 'evapCoeff', input.evapCoeff, 0, 1, true, true);
  assertNonNegative(solverId, 'wasteMassTonnes', input.wasteMassTonnes);
  assertNonNegative(solverId, 'gasPotentialL0M3PerTonne', l0);
  assertPositive(solverId, 'decayKPerYear', k);
  assertNonNegative(solverId, 'ageYears', input.ageYears);

  const netInfiltrationCoeff = normalizeZero(
    Math.max(0, 1 - input.runoffCoeff - input.evapCoeff),
  );
  const annualRainfallVolumeM3 = normalizeZero(input.areaM2 * (input.annualRainfallMm / 1000));
  const annualLeachateM3PerYear = normalizeZero(annualRainfallVolumeM3 * netInfiltrationCoeff);
  const dailyAverageLeachateM3PerDay = normalizeZero(annualLeachateM3PerYear / 365);

  const decayFactor = Math.exp(-k * input.ageYears);
  const methaneGenerationM3PerYear = normalizeZero(
    k * l0 * input.wasteMassTonnes * decayFactor,
  );
  // USEPA LandGEM default landfill gas composition: 50% CH4 / 50% CO2 by volume
  const totalBiogasGenerationM3PerYear = normalizeZero(methaneGenerationM3PerYear * 2);
  const cumulativeMethaneM3 = normalizeZero(l0 * input.wasteMassTonnes * (1 - decayFactor));

  return {
    solverId,
    equationBasis:
      'Landfill Rational Water Balance (V = A * P * max(0, 1 - Cr - Ce)) & USEPA LandGEM First-Order Decay (Q_CH4 = k * L0 * M * exp(-k*t), 50% CH4 LFG)',
    units: {
      netInfiltrationCoeff: 'dimensionless',
      annualRainfallVolumeM3: 'm3/yr',
      annualLeachateM3PerYear: 'm3/yr',
      dailyAverageLeachateM3PerDay: 'm3/day',
      gasPotentialL0M3PerTonne: 'm3_CH4/t',
      decayKPerYear: '1/yr',
      methaneGenerationM3PerYear: 'm3_CH4/yr',
      totalBiogasGenerationM3PerYear: 'm3_LFG/yr',
      cumulativeMethaneM3: 'm3_CH4',
    },
    netInfiltrationCoeff,
    annualRainfallVolumeM3,
    annualLeachateM3PerYear,
    dailyAverageLeachateM3PerDay,
    gasPotentialL0M3PerTonne: normalizeZero(l0),
    decayKPerYear: k,
    methaneGenerationM3PerYear,
    totalBiogasGenerationM3PerYear,
    cumulativeMethaneM3,
  };
}
