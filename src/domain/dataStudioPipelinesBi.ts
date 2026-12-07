// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-043).

/**
 * Clean-room Data Studio / BI Analytical Engine, Hydrogeochemical Diagrams
 * (Piper Trilinear, Stiff Polygons, Tukey Box-Plot), and Deterministic
 * Pipeline Pack Workbench for environmental telemetry and laboratory datasets.
 *
 * Normative & scientific references:
 * - Tukey (1977) Exploratory Data Analysis; Hyndman & Fan (1996) Sample Quantiles Type 7
 * - Piper (1944) A Graphic Procedure in the Geochemical Interpretation of Water-Analyses
 * - Stiff (1951) The Interpretation of Chemical Water Analysis by Means of Patterns
 * - Hem (1985) USGS Water-Supply Paper 2254; Appelo & Postma (2005); APHA 1030 E (CBE QA/QC)
 * - IUPAC (2021) Standard Atomic Weights for exact mg/L -> meq/L equivalent masses
 */

// ============================================================================
// 1. Typed Domain Errors
// ============================================================================

export type DataStudioBiErrorCode =
  | 'BOXPLOT_EMPTY_INPUT'
  | 'BOXPLOT_NON_FINITE_VALUE'
  | 'BOXPLOT_INVALID_OPTION'
  | 'HYDRO_INVALID_CONCENTRATION'
  | 'HYDRO_ZERO_IONIC_LOAD'
  | 'HYDRO_INVALID_OPTION'
  | 'PIPELINE_INVALID_PACK'
  | 'PIPELINE_INVALID_INPUT_ROWS'
  | 'PIPELINE_UNKNOWN_STEP_KIND'
  | 'PIPELINE_UNKNOWN_OPERATOR'
  | 'PIPELINE_UNKNOWN_AGGREGATION'
  | 'PIPELINE_INVALID_STEP_CONFIG'
  | 'PIPELINE_UNSAFE_EXPRESSION_REJECTED'
  | 'PIPELINE_DIVISION_BY_ZERO';

export class DataStudioBiError extends Error {
  readonly code: DataStudioBiErrorCode;
  readonly field: string;

  constructor(code: DataStudioBiErrorCode, field: string, message: string) {
    super(`[${code}] ${field}: ${message}`);
    this.name = 'DataStudioBiError';
    this.code = code;
    this.field = field;
  }
}

// ============================================================================
// 2. Distribution Statistics & Tukey Box-Plot Engine
// ============================================================================

export type BoxPlotQuartileMethod = 'r7_linear' | 'tukey_hinges';

export interface BoxPlotOptions {
  readonly whiskerMultiplier?: number;
  readonly quartileMethod?: BoxPlotQuartileMethod;
  readonly populationStdDev?: boolean;
}

export interface BoxPlotStats {
  readonly count: number;
  readonly min: number;
  readonly q1: number;
  readonly median: number;
  readonly q3: number;
  readonly max: number;
  readonly iqr: number;
  readonly lowerFence: number;
  readonly upperFence: number;
  readonly lowerWhisker: number;
  readonly upperWhisker: number;
  readonly outliers: readonly number[];
  readonly lowerOutliers: readonly number[];
  readonly upperOutliers: readonly number[];
  readonly extremeOutliers: readonly number[];
  readonly mean: number;
  readonly variance: number;
  readonly stdDev: number;
  readonly sampleStdDev: number;
  readonly populationStdDev: number;
  readonly coefficientOfVariation: number | null;
  readonly whiskerMultiplier: number;
  readonly quartileMethod: BoxPlotQuartileMethod;
}

export interface GroupedBoxPlotEntry {
  readonly groupKey: string;
  readonly stats: BoxPlotStats;
}

const DEFAULT_TUKEY_MULTIPLIER = 1.5;
const FENCE_TOLERANCE_EPS = 1e-12;

function computeLinearQuantileR7(sorted: readonly number[], probability: number): number {
  const n = sorted.length;
  if (n === 0) {
    throw new DataStudioBiError('BOXPLOT_EMPTY_INPUT', 'values', 'Cannot compute quantile on empty array.');
  }
  if (n === 1) {
    return sorted[0] ?? 0;
  }
  const p = Math.max(0, Math.min(1, probability));
  const position = p * (n - 1);
  const lowerIdx = Math.floor(position);
  const upperIdx = Math.ceil(position);
  const lowerVal = sorted[lowerIdx] ?? 0;
  const upperVal = sorted[upperIdx] ?? lowerVal;
  const weight = position - lowerIdx;
  return lowerVal + weight * (upperVal - lowerVal);
}

function computeMedianOfSortedSlice(sortedSlice: readonly number[]): number {
  const n = sortedSlice.length;
  if (n === 0) {
    return 0;
  }
  const mid = Math.floor(n / 2);
  if (n % 2 === 1) {
    return sortedSlice[mid] ?? 0;
  }
  const left = sortedSlice[mid - 1] ?? 0;
  const right = sortedSlice[mid] ?? 0;
  return (left + right) / 2;
}

function computeQuartiles(
  sorted: readonly number[],
  method: BoxPlotQuartileMethod,
): { readonly q1: number; readonly median: number; readonly q3: number } {
  if (method === 'r7_linear') {
    return {
      q1: computeLinearQuantileR7(sorted, 0.25),
      median: computeLinearQuantileR7(sorted, 0.5),
      q3: computeLinearQuantileR7(sorted, 0.75),
    };
  }

  const n = sorted.length;
  if (n === 1) {
    const single = sorted[0] ?? 0;
    return { q1: single, median: single, q3: single };
  }
  const median = computeMedianOfSortedSlice(sorted);
  if (n % 2 === 1) {
    const mid = Math.floor(n / 2);
    const lowerHalf = sorted.slice(0, mid + 1);
    const upperHalf = sorted.slice(mid);
    return {
      q1: computeMedianOfSortedSlice(lowerHalf),
      median,
      q3: computeMedianOfSortedSlice(upperHalf),
    };
  }
  const half = n / 2;
  const lowerHalf = sorted.slice(0, half);
  const upperHalf = sorted.slice(half);
  return {
    q1: computeMedianOfSortedSlice(lowerHalf),
    median,
    q3: computeMedianOfSortedSlice(upperHalf),
  };
}

/**
 * Computes deterministic distribution summary statistics and Tukey Box-Plot
 * geometry (min, Q1, median, Q3, max, IQR, whiskers, mild/extreme outliers,
 * mean, variance, and standard deviation via Welford's algorithm).
 */
export function computeBoxPlotStats(
  values: readonly number[],
  options?: BoxPlotOptions,
): BoxPlotStats {
  if (!Array.isArray(values) || values.length === 0) {
    throw new DataStudioBiError(
      'BOXPLOT_EMPTY_INPUT',
      'values',
      'At least one finite numeric value is required to compute box-plot statistics.',
    );
  }

  const whiskerMultiplier = options?.whiskerMultiplier ?? DEFAULT_TUKEY_MULTIPLIER;
  if (typeof whiskerMultiplier !== 'number' || !Number.isFinite(whiskerMultiplier) || whiskerMultiplier <= 0) {
    throw new DataStudioBiError(
      'BOXPLOT_INVALID_OPTION',
      'options.whiskerMultiplier',
      'Whisker multiplier must be a finite positive number.',
    );
  }

  const quartileMethod = options?.quartileMethod ?? 'r7_linear';
  if (quartileMethod !== 'r7_linear' && quartileMethod !== 'tukey_hinges') {
    throw new DataStudioBiError(
      'BOXPLOT_INVALID_OPTION',
      'options.quartileMethod',
      `Unsupported quartile method: ${String(quartileMethod)}.`,
    );
  }

  const usePopulationStdDev = options?.populationStdDev ?? false;

  const validated: number[] = [];
  for (let i = 0; i < values.length; i += 1) {
    const entry = values[i];
    if (typeof entry !== 'number' || !Number.isFinite(entry)) {
      throw new DataStudioBiError(
        'BOXPLOT_NON_FINITE_VALUE',
        `values[${i}]`,
        'All input observations must be finite numbers.',
      );
    }
    validated.push(entry);
  }

  const sorted = validated.sort((a, b) => a - b);
  const count = sorted.length;
  const minVal = sorted[0];
  const maxVal = sorted[count - 1];
  if (minVal === undefined || maxVal === undefined) {
    throw new DataStudioBiError('BOXPLOT_EMPTY_INPUT', 'values', 'Dataset contains no valid values.');
  }

  const { q1, median, q3 } = computeQuartiles(sorted, quartileMethod);
  const iqr = q3 - q1;

  const lowerFence = q1 - whiskerMultiplier * iqr;
  const upperFence = q3 + whiskerMultiplier * iqr;
  const extremeMultiplier = whiskerMultiplier * 2;
  const extremeLowerFence = q1 - extremeMultiplier * iqr;
  const extremeUpperFence = q3 + extremeMultiplier * iqr;

  const lowerOutliers: number[] = [];
  const upperOutliers: number[] = [];
  const outliers: number[] = [];
  const extremeOutliers: number[] = [];

  let foundInFence = false;
  let lowerWhisker = q1;
  let upperWhisker = q3;

  // Welford's numerically stable single-pass mean & variance
  let mean = 0;
  let m2 = 0;

  for (let i = 0; i < count; i += 1) {
    const x = sorted[i] ?? 0;

    const delta = x - mean;
    mean += delta / (i + 1);
    const delta2 = x - mean;
    m2 += delta * delta2;

    if (x < lowerFence - FENCE_TOLERANCE_EPS) {
      lowerOutliers.push(x);
      outliers.push(x);
      if (x < extremeLowerFence - FENCE_TOLERANCE_EPS) {
        extremeOutliers.push(x);
      }
    } else if (x > upperFence + FENCE_TOLERANCE_EPS) {
      upperOutliers.push(x);
      outliers.push(x);
      if (x > extremeUpperFence + FENCE_TOLERANCE_EPS) {
        extremeOutliers.push(x);
      }
    } else {
      if (!foundInFence) {
        lowerWhisker = x;
        foundInFence = true;
      }
      upperWhisker = x;
    }
  }

  const populationVariance = m2 / count;
  const sampleVariance = count > 1 ? m2 / (count - 1) : 0;
  const populationStdDev = Math.sqrt(Math.max(0, populationVariance));
  const sampleStdDev = Math.sqrt(Math.max(0, sampleVariance));
  const variance = usePopulationStdDev ? populationVariance : sampleVariance;
  const stdDev = usePopulationStdDev ? populationStdDev : sampleStdDev;
  const coefficientOfVariation = Math.abs(mean) > FENCE_TOLERANCE_EPS ? stdDev / Math.abs(mean) : null;

  return {
    count,
    min: minVal,
    q1,
    median,
    q3,
    max: maxVal,
    iqr,
    lowerFence,
    upperFence,
    lowerWhisker,
    upperWhisker,
    outliers,
    lowerOutliers,
    upperOutliers,
    extremeOutliers,
    mean,
    variance,
    stdDev,
    sampleStdDev,
    populationStdDev,
    coefficientOfVariation,
    whiskerMultiplier,
    quartileMethod,
  };
}

/**
 * Computes Tukey Box-Plot statistics partitioned by a categorical column
 * from a tabular environmental dataset (e.g., concentration per monitoring well).
 */
export function computeGroupedBoxPlotStats(
  rows: readonly TabularRow[],
  groupColumn: string,
  valueColumn: string,
  options?: BoxPlotOptions,
): readonly GroupedBoxPlotEntry[] {
  assertValidColumnName(groupColumn, 'groupColumn');
  assertValidColumnName(valueColumn, 'valueColumn');

  const buckets = new Map<string, number[]>();
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (row === undefined) {
      continue;
    }
    const groupCell = readCell(row, groupColumn);
    const valCell = readCell(row, valueColumn);
    if (groupCell === null || typeof valCell !== 'number' || !Number.isFinite(valCell)) {
      continue;
    }
    const key = String(groupCell);
    const existing = buckets.get(key);
    if (existing !== undefined) {
      existing.push(valCell);
    } else {
      buckets.set(key, [valCell]);
    }
  }

  const results: GroupedBoxPlotEntry[] = [];
  for (const [groupKey, groupValues] of buckets.entries()) {
    results.push({
      groupKey,
      stats: computeBoxPlotStats(groupValues, options),
    });
  }
  return results;
}

// ============================================================================
// 3. Hydrogeochemistry — Piper Trilinear & Stiff Diagram Engine
// ============================================================================

export type MajorIonKey = 'Ca' | 'Mg' | 'Na' | 'K' | 'HCO3' | 'CO3' | 'SO4' | 'Cl';

export interface MajorIonMetadata {
  readonly formula: string;
  readonly ionGroup: 'cation' | 'anion';
  readonly charge: number;
  readonly molarMassGPerMol: number;
  readonly equivalentWeightMgPerMeq: number;
}

/**
 * Exact IUPAC/USGS equivalent weights (mg/meq = molarMass / |valence|)
 * for converting major dissolved ion concentrations from mg/L to meq/L.
 */
export const MAJOR_ION_EQUIVALENT_WEIGHTS: Readonly<Record<MajorIonKey, MajorIonMetadata>> = {
  Ca: {
    formula: 'Ca2+',
    ionGroup: 'cation',
    charge: 2,
    molarMassGPerMol: 40.078,
    equivalentWeightMgPerMeq: 20.039,
  },
  Mg: {
    formula: 'Mg2+',
    ionGroup: 'cation',
    charge: 2,
    molarMassGPerMol: 24.305,
    equivalentWeightMgPerMeq: 12.1525,
  },
  Na: {
    formula: 'Na+',
    ionGroup: 'cation',
    charge: 1,
    molarMassGPerMol: 22.989769,
    equivalentWeightMgPerMeq: 22.989769,
  },
  K: {
    formula: 'K+',
    ionGroup: 'cation',
    charge: 1,
    molarMassGPerMol: 39.0983,
    equivalentWeightMgPerMeq: 39.0983,
  },
  HCO3: {
    formula: 'HCO3-',
    ionGroup: 'anion',
    charge: -1,
    molarMassGPerMol: 61.0168,
    equivalentWeightMgPerMeq: 61.0168,
  },
  CO3: {
    formula: 'CO3^2-',
    ionGroup: 'anion',
    charge: -2,
    molarMassGPerMol: 60.0089,
    equivalentWeightMgPerMeq: 30.00445,
  },
  SO4: {
    formula: 'SO4^2-',
    ionGroup: 'anion',
    charge: -2,
    molarMassGPerMol: 96.0626,
    equivalentWeightMgPerMeq: 48.0313,
  },
  Cl: {
    formula: 'Cl-',
    ionGroup: 'anion',
    charge: -1,
    molarMassGPerMol: 35.453,
    equivalentWeightMgPerMeq: 35.453,
  },
};

export interface MajorIonConcentrationsMgL {
  readonly sampleId?: string;
  readonly caMgL: number;
  readonly mgMgL: number;
  readonly naMgL: number;
  readonly kMgL: number;
  readonly hco3MgL: number;
  readonly so4MgL: number;
  readonly clMgL: number;
  readonly co3MgL?: number;
}

export interface HydrogeochemistryOptions {
  readonly cbeAlertThresholdPct?: number;
  readonly cbeCriticalThresholdPct?: number;
  readonly piperTriangleGap?: number;
}

export interface MajorIonMeqLBreakdown {
  readonly caMeqL: number;
  readonly mgMeqL: number;
  readonly naMeqL: number;
  readonly kMeqL: number;
  readonly hco3MeqL: number;
  readonly co3MeqL: number;
  readonly so4MeqL: number;
  readonly clMeqL: number;
  readonly sumCationsMeqL: number;
  readonly sumAnionsMeqL: number;
  readonly totalMajorIonsMgL: number;
}

export interface PiperTernaryPercentages {
  readonly caPct: number;
  readonly mgPct: number;
  readonly naKPct: number;
  readonly hco3Co3Pct: number;
  readonly so4Pct: number;
  readonly clPct: number;
  readonly diamondCaMgPct: number;
  readonly diamondNaKPct: number;
  readonly diamondSo4ClPct: number;
  readonly diamondHco3Co3Pct: number;
}

export interface CartesianPoint2D {
  readonly x: number;
  readonly y: number;
}

export interface PiperCartesianPlot {
  readonly cationPoint: CartesianPoint2D;
  readonly anionPoint: CartesianPoint2D;
  readonly diamondPoint: CartesianPoint2D;
  readonly triangleGap: number;
  readonly triangleHeight: number;
}

export interface StiffAxisRow {
  readonly axisIndex: 0 | 1 | 2;
  readonly cationLabel: string;
  readonly anionLabel: string;
  readonly cationMeqL: number;
  readonly anionMeqL: number;
  readonly leftX: number;
  readonly rightX: number;
  readonly y: number;
}

export interface StiffPolygonVertex {
  readonly label: string;
  readonly x: number;
  readonly y: number;
}

export interface StiffDiagramGeometry {
  readonly axes: readonly StiffAxisRow[];
  readonly polygonVertices: readonly StiffPolygonVertex[];
  readonly maxAxisMeqL: number;
  readonly polygonArea: number;
}

export type HydrogeochemistryQaQcStatus = 'pass' | 'qaqc_alert' | 'qaqc_critical';

export type PiperDiamondZone =
  | 'calcium_magnesium_bicarbonate'
  | 'sodium_chloride'
  | 'calcium_magnesium_chloride_sulfate'
  | 'sodium_bicarbonate'
  | 'mixed_type';

export interface HydrogeochemistryAnalysisResult {
  readonly sampleId: string | null;
  readonly meqL: MajorIonMeqLBreakdown;
  readonly cbePct: number;
  readonly absCbePct: number;
  readonly cbeAlertThresholdPct: number;
  readonly qaQcAlert: boolean;
  readonly qaQcStatus: HydrogeochemistryQaQcStatus;
  readonly qaQcMessage: string;
  readonly piperPercentages: PiperTernaryPercentages;
  readonly piperPlot: PiperCartesianPlot;
  readonly stiff: StiffDiagramGeometry;
  readonly dominantCation: string;
  readonly dominantAnion: string;
  readonly hydrochemicalFacies: string;
  readonly piperDiamondZone: PiperDiamondZone;
}

export interface HydrogeochemistryBatchSummary {
  readonly totalSamples: number;
  readonly passedQaQcCount: number;
  readonly alertedQaQcCount: number;
  readonly criticalQaQcCount: number;
  readonly maxAbsCbePct: number;
  readonly faciesCounts: Readonly<Record<string, number>>;
  readonly results: readonly HydrogeochemistryAnalysisResult[];
}

const DEFAULT_CBE_ALERT_PCT = 5.0;
const DEFAULT_CBE_CRITICAL_PCT = 10.0;
const DEFAULT_PIPER_GAP = 0.2;
const SQRT_3 = Math.sqrt(3);
const EQUILATERAL_HEIGHT = SQRT_3 / 2;

function validateNonNegativeIon(value: number, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new DataStudioBiError(
      'HYDRO_INVALID_CONCENTRATION',
      field,
      'Ion concentration (mg/L) must be a finite non-negative number.',
    );
  }
  return value;
}

function classifyDominantCation(
  caPct: number,
  mgPct: number,
  naMeqL: number,
  kMeqL: number,
  sumCationsMeqL: number,
): string {
  if (sumCationsMeqL <= 0) {
    return 'None';
  }
  const naPct = (naMeqL / sumCationsMeqL) * 100;
  const kPct = (kMeqL / sumCationsMeqL) * 100;
  const naKPct = naPct + kPct;

  if (caPct > 50) {
    return 'Ca';
  }
  if (mgPct > 50) {
    return 'Mg';
  }
  if (naPct > 50) {
    return 'Na';
  }
  if (kPct > 50) {
    return 'K';
  }
  if (naKPct > 50) {
    return naMeqL >= kMeqL ? 'Na-K' : 'K-Na';
  }

  const ranked: ReadonlyArray<{ readonly label: string; readonly pct: number; readonly order: number }> = [
    { label: 'Ca', pct: caPct, order: 0 },
    { label: 'Mg', pct: mgPct, order: 1 },
    { label: 'Na', pct: naPct, order: 2 },
    { label: 'K', pct: kPct, order: 3 },
  ];
  const sorted = [...ranked].sort((a, b) => (b.pct !== a.pct ? b.pct - a.pct : a.order - b.order));
  const first = sorted[0];
  const second = sorted[1];
  if (first === undefined) {
    return 'Mixed';
  }
  if (second !== undefined && second.pct >= 20) {
    return `${first.label}-${second.label}`;
  }
  return first.label;
}

function classifyDominantAnion(
  hco3MeqL: number,
  co3MeqL: number,
  so4Pct: number,
  clPct: number,
  sumAnionsMeqL: number,
): string {
  if (sumAnionsMeqL <= 0) {
    return 'None';
  }
  const alkPct = ((hco3MeqL + co3MeqL) / sumAnionsMeqL) * 100;
  const alkLabel = co3MeqL > hco3MeqL ? 'CO3' : 'HCO3';

  if (alkPct > 50) {
    return alkLabel;
  }
  if (clPct > 50) {
    return 'Cl';
  }
  if (so4Pct > 50) {
    return 'SO4';
  }

  const ranked: ReadonlyArray<{ readonly label: string; readonly pct: number; readonly order: number }> = [
    { label: alkLabel, pct: alkPct, order: 0 },
    { label: 'SO4', pct: so4Pct, order: 1 },
    { label: 'Cl', pct: clPct, order: 2 },
  ];
  const sorted = [...ranked].sort((a, b) => (b.pct !== a.pct ? b.pct - a.pct : a.order - b.order));
  const first = sorted[0];
  const second = sorted[1];
  if (first === undefined) {
    return 'Mixed';
  }
  if (second !== undefined && second.pct >= 20) {
    return `${first.label}-${second.label}`;
  }
  return first.label;
}

function classifyPiperDiamondZone(
  caMgPct: number,
  naKPct: number,
  hco3Co3Pct: number,
  so4ClPct: number,
): PiperDiamondZone {
  if (caMgPct > 50 && hco3Co3Pct > 50) {
    return 'calcium_magnesium_bicarbonate';
  }
  if (naKPct > 50 && so4ClPct > 50) {
    return 'sodium_chloride';
  }
  if (caMgPct > 50 && so4ClPct > 50) {
    return 'calcium_magnesium_chloride_sulfate';
  }
  if (naKPct > 50 && hco3Co3Pct > 50) {
    return 'sodium_bicarbonate';
  }
  return 'mixed_type';
}

function computePolygonAreaShoelace(vertices: readonly StiffPolygonVertex[]): number {
  const n = vertices.length;
  if (n < 3) {
    return 0;
  }
  let twiceArea = 0;
  for (let i = 0; i < n; i += 1) {
    const current = vertices[i];
    const next = vertices[(i + 1) % n];
    if (current === undefined || next === undefined) {
      continue;
    }
    twiceArea += current.x * next.y - next.x * current.y;
  }
  return Math.abs(twiceArea) / 2;
}

/**
 * Converts major dissolved ions (mg/L) into milliequivalents per liter (meq/L),
 * evaluates Charge Balance Error (CBE %) QA/QC (alerting when |CBE| > 5%),
 * projects Piper trilinear and central diamond coordinates, constructs the
 * Stiff diagram polygon, and classifies hydrochemical facies (e.g., Ca-HCO3, Na-Cl).
 */
export function computeHydrogeochemistryPiperStiff(
  input: MajorIonConcentrationsMgL,
  options?: HydrogeochemistryOptions,
): HydrogeochemistryAnalysisResult {
  const cbeAlertThresholdPct = options?.cbeAlertThresholdPct ?? DEFAULT_CBE_ALERT_PCT;
  const cbeCriticalThresholdPct = options?.cbeCriticalThresholdPct ?? DEFAULT_CBE_CRITICAL_PCT;
  const triangleGap = options?.piperTriangleGap ?? DEFAULT_PIPER_GAP;

  if (
    typeof cbeAlertThresholdPct !== 'number' ||
    !Number.isFinite(cbeAlertThresholdPct) ||
    cbeAlertThresholdPct <= 0
  ) {
    throw new DataStudioBiError(
      'HYDRO_INVALID_OPTION',
      'options.cbeAlertThresholdPct',
      'CBE alert threshold must be a finite positive percentage.',
    );
  }
  if (
    typeof cbeCriticalThresholdPct !== 'number' ||
    !Number.isFinite(cbeCriticalThresholdPct) ||
    cbeCriticalThresholdPct < cbeAlertThresholdPct
  ) {
    throw new DataStudioBiError(
      'HYDRO_INVALID_OPTION',
      'options.cbeCriticalThresholdPct',
      'CBE critical threshold must be finite and >= cbeAlertThresholdPct.',
    );
  }
  if (typeof triangleGap !== 'number' || !Number.isFinite(triangleGap) || triangleGap < 0) {
    throw new DataStudioBiError(
      'HYDRO_INVALID_OPTION',
      'options.piperTriangleGap',
      'Piper triangle gap must be a finite non-negative number.',
    );
  }

  const caMgL = validateNonNegativeIon(input.caMgL, 'caMgL');
  const mgMgL = validateNonNegativeIon(input.mgMgL, 'mgMgL');
  const naMgL = validateNonNegativeIon(input.naMgL, 'naMgL');
  const kMgL = validateNonNegativeIon(input.kMgL, 'kMgL');
  const hco3MgL = validateNonNegativeIon(input.hco3MgL, 'hco3MgL');
  const so4MgL = validateNonNegativeIon(input.so4MgL, 'so4MgL');
  const clMgL = validateNonNegativeIon(input.clMgL, 'clMgL');
  const co3MgL = validateNonNegativeIon(input.co3MgL ?? 0, 'co3MgL');

  const caMeqL = caMgL / MAJOR_ION_EQUIVALENT_WEIGHTS.Ca.equivalentWeightMgPerMeq;
  const mgMeqL = mgMgL / MAJOR_ION_EQUIVALENT_WEIGHTS.Mg.equivalentWeightMgPerMeq;
  const naMeqL = naMgL / MAJOR_ION_EQUIVALENT_WEIGHTS.Na.equivalentWeightMgPerMeq;
  const kMeqL = kMgL / MAJOR_ION_EQUIVALENT_WEIGHTS.K.equivalentWeightMgPerMeq;
  const hco3MeqL = hco3MgL / MAJOR_ION_EQUIVALENT_WEIGHTS.HCO3.equivalentWeightMgPerMeq;
  const co3MeqL = co3MgL / MAJOR_ION_EQUIVALENT_WEIGHTS.CO3.equivalentWeightMgPerMeq;
  const so4MeqL = so4MgL / MAJOR_ION_EQUIVALENT_WEIGHTS.SO4.equivalentWeightMgPerMeq;
  const clMeqL = clMgL / MAJOR_ION_EQUIVALENT_WEIGHTS.Cl.equivalentWeightMgPerMeq;

  const sumCationsMeqL = caMeqL + mgMeqL + naMeqL + kMeqL;
  const sumAnionsMeqL = hco3MeqL + co3MeqL + so4MeqL + clMeqL;
  const totalIonicMeqL = sumCationsMeqL + sumAnionsMeqL;

  if (totalIonicMeqL <= 0) {
    throw new DataStudioBiError(
      'HYDRO_ZERO_IONIC_LOAD',
      'concentrations',
      'Total ionic charge (sumCations + sumAnions) must be strictly positive.',
    );
  }

  const totalMajorIonsMgL = caMgL + mgMgL + naMgL + kMgL + hco3MgL + co3MgL + so4MgL + clMgL;

  // Charge Balance Error (Electroneutrality QA/QC)
  const cbePct = (100 * (sumCationsMeqL - sumAnionsMeqL)) / totalIonicMeqL;
  const absCbePct = Math.abs(cbePct);
  const qaQcAlert = absCbePct > cbeAlertThresholdPct;

  let qaQcStatus: HydrogeochemistryQaQcStatus = 'pass';
  let qaQcMessage = `Ionic charge balance acceptable (CBE = ${cbePct.toFixed(2)}%, within +/-${cbeAlertThresholdPct.toFixed(1)}%).`;

  if (absCbePct > cbeCriticalThresholdPct) {
    qaQcStatus = 'qaqc_critical';
    const excessSide = cbePct > 0 ? 'excess cations' : 'excess anions';
    qaQcMessage = `QA/QC CRITICAL: |CBE| = ${absCbePct.toFixed(2)}% exceeds ${cbeCriticalThresholdPct.toFixed(1)}% (${excessSide}); verify analytical lab data or unmeasured ions.`;
  } else if (qaQcAlert) {
    qaQcStatus = 'qaqc_alert';
    const excessSide = cbePct > 0 ? 'excess cations' : 'excess anions';
    qaQcMessage = `QA/QC ALERT: |CBE| = ${absCbePct.toFixed(2)}% exceeds ${cbeAlertThresholdPct.toFixed(1)}% (${excessSide}); review electroneutrality before interpretation.`;
  }

  // Piper ternary percentages (% meq/L)
  const caPct = sumCationsMeqL > 0 ? (caMeqL / sumCationsMeqL) * 100 : 0;
  const mgPct = sumCationsMeqL > 0 ? (mgMeqL / sumCationsMeqL) * 100 : 0;
  const naKPct = sumCationsMeqL > 0 ? ((naMeqL + kMeqL) / sumCationsMeqL) * 100 : 0;

  const alkMeqL = hco3MeqL + co3MeqL;
  const hco3Co3Pct = sumAnionsMeqL > 0 ? (alkMeqL / sumAnionsMeqL) * 100 : 0;
  const so4Pct = sumAnionsMeqL > 0 ? (so4MeqL / sumAnionsMeqL) * 100 : 0;
  const clPct = sumAnionsMeqL > 0 ? (clMeqL / sumAnionsMeqL) * 100 : 0;

  const diamondCaMgPct = caPct + mgPct;
  const diamondNaKPct = naKPct;
  const diamondSo4ClPct = so4Pct + clPct;
  const diamondHco3Co3Pct = hco3Co3Pct;

  // Piper 2D Cartesian coordinates (unit equilateral triangles with gap)
  const fMg = mgPct / 100;
  const fNaK = naKPct / 100;
  const cationPoint: CartesianPoint2D = {
    x: fNaK + 0.5 * fMg,
    y: EQUILATERAL_HEIGHT * fMg,
  };

  const fSo4 = so4Pct / 100;
  const fCl = clPct / 100;
  const anionPoint: CartesianPoint2D = {
    x: 1 + triangleGap + fCl + 0.5 * fSo4,
    y: EQUILATERAL_HEIGHT * fSo4,
  };

  // Intersection of +60 deg ray from cationPoint and +120 deg ray from anionPoint
  const diamondPoint: CartesianPoint2D = {
    x: (cationPoint.x + anionPoint.x) / 2 + (anionPoint.y - cationPoint.y) / (2 * SQRT_3),
    y: (cationPoint.y + anionPoint.y + SQRT_3 * (anionPoint.x - cationPoint.x)) / 2,
  };

  // Stiff diagram 3-axis polygon (cations on negative X, anions on positive X)
  const naKMeqL = naMeqL + kMeqL;
  const axes: readonly StiffAxisRow[] = [
    {
      axisIndex: 0,
      cationLabel: 'Na+ + K+',
      anionLabel: 'Cl-',
      cationMeqL: naKMeqL,
      anionMeqL: clMeqL,
      leftX: -naKMeqL,
      rightX: clMeqL,
      y: 2,
    },
    {
      axisIndex: 1,
      cationLabel: 'Ca2+',
      anionLabel: 'HCO3- + CO3^2-',
      cationMeqL: caMeqL,
      anionMeqL: alkMeqL,
      leftX: -caMeqL,
      rightX: alkMeqL,
      y: 1,
    },
    {
      axisIndex: 2,
      cationLabel: 'Mg2+',
      anionLabel: 'SO4^2-',
      cationMeqL: mgMeqL,
      anionMeqL: so4MeqL,
      leftX: -mgMeqL,
      rightX: so4MeqL,
      y: 0,
    },
  ];

  // Clockwise 6-vertex closed contour for SVG/Canvas polygon rendering
  const polygonVertices: readonly StiffPolygonVertex[] = [
    { label: 'Na+K', x: -naKMeqL, y: 2 },
    { label: 'Cl', x: clMeqL, y: 2 },
    { label: 'HCO3+CO3', x: alkMeqL, y: 1 },
    { label: 'SO4', x: so4MeqL, y: 0 },
    { label: 'Mg', x: -mgMeqL, y: 0 },
    { label: 'Ca', x: -caMeqL, y: 1 },
  ];

  const maxAxisMeqL = Math.max(naKMeqL, caMeqL, mgMeqL, clMeqL, alkMeqL, so4MeqL);
  const polygonArea = computePolygonAreaShoelace(polygonVertices);

  const dominantCation = classifyDominantCation(caPct, mgPct, naMeqL, kMeqL, sumCationsMeqL);
  const dominantAnion = classifyDominantAnion(hco3MeqL, co3MeqL, so4Pct, clPct, sumAnionsMeqL);
  const hydrochemicalFacies = `${dominantCation}-${dominantAnion}`;
  const piperDiamondZone = classifyPiperDiamondZone(
    diamondCaMgPct,
    diamondNaKPct,
    diamondHco3Co3Pct,
    diamondSo4ClPct,
  );

  return {
    sampleId: input.sampleId ?? null,
    meqL: {
      caMeqL,
      mgMeqL,
      naMeqL,
      kMeqL,
      hco3MeqL,
      co3MeqL,
      so4MeqL,
      clMeqL,
      sumCationsMeqL,
      sumAnionsMeqL,
      totalMajorIonsMgL,
    },
    cbePct,
    absCbePct,
    cbeAlertThresholdPct,
    qaQcAlert,
    qaQcStatus,
    qaQcMessage,
    piperPercentages: {
      caPct,
      mgPct,
      naKPct,
      hco3Co3Pct,
      so4Pct,
      clPct,
      diamondCaMgPct,
      diamondNaKPct,
      diamondSo4ClPct,
      diamondHco3Co3Pct,
    },
    piperPlot: {
      cationPoint,
      anionPoint,
      diamondPoint,
      triangleGap,
      triangleHeight: EQUILATERAL_HEIGHT,
    },
    stiff: {
      axes,
      polygonVertices,
      maxAxisMeqL,
      polygonArea,
    },
    dominantCation,
    dominantAnion,
    hydrochemicalFacies,
    piperDiamondZone,
  };
}

/**
 * Evaluates a batch of water chemistry samples, summarizing QA/QC CBE
 * pass/alert counts and hydrochemical facies distribution across a campaign.
 */
export function computeHydrogeochemistryBatch(
  samples: readonly MajorIonConcentrationsMgL[],
  options?: HydrogeochemistryOptions,
): HydrogeochemistryBatchSummary {
  const results: HydrogeochemistryAnalysisResult[] = [];
  const faciesCounts: Record<string, number> = {};

  let passedQaQcCount = 0;
  let alertedQaQcCount = 0;
  let criticalQaQcCount = 0;
  let maxAbsCbePct = 0;

  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i];
    if (sample === undefined) {
      continue;
    }
    const analysis = computeHydrogeochemistryPiperStiff(sample, options);
    results.push(analysis);

    if (analysis.absCbePct > maxAbsCbePct) {
      maxAbsCbePct = analysis.absCbePct;
    }
    if (analysis.qaQcStatus === 'pass') {
      passedQaQcCount += 1;
    } else if (analysis.qaQcStatus === 'qaqc_alert') {
      alertedQaQcCount += 1;
    } else {
      criticalQaQcCount += 1;
    }

    const prevCount = faciesCounts[analysis.hydrochemicalFacies] ?? 0;
    faciesCounts[analysis.hydrochemicalFacies] = prevCount + 1;
  }

  return {
    totalSamples: results.length,
    passedQaQcCount,
    alertedQaQcCount,
    criticalQaQcCount,
    maxAbsCbePct,
    faciesCounts,
    results,
  };
}

// ============================================================================
// 4. Deterministic Pipeline Pack Workbench (Zero Dynamic Code Execution)
// ============================================================================

export type TabularCellValue = string | number | boolean | null;
export type TabularRow = Readonly<Record<string, TabularCellValue>>;

export const ALLOWED_PIPELINE_STEP_KINDS = [
  'filter',
  'derive_ratio',
  'group_aggregate',
  'sort',
  'flag_exceedance',
] as const;

export type PipelineStepKind = (typeof ALLOWED_PIPELINE_STEP_KINDS)[number];

export const ALLOWED_FILTER_OPERATORS = [
  'eq',
  'neq',
  'gt',
  'gte',
  'lt',
  'lte',
  'in',
  'not_in',
  'contains',
  'is_null',
  'is_not_null',
] as const;

export type FilterOperator = (typeof ALLOWED_FILTER_OPERATORS)[number];

export const ALLOWED_AGGREGATE_FUNCTIONS = [
  'count',
  'sum',
  'avg',
  'min',
  'max',
  'median',
  'q1',
  'q3',
  'iqr',
] as const;

export type AggregateFunction = (typeof ALLOWED_AGGREGATE_FUNCTIONS)[number];

export type SortDirection = 'asc' | 'desc';
export type ExceedanceComparator = 'gt' | 'gte';

export interface FilterPipelineStep {
  readonly id?: string;
  readonly kind: 'filter';
  readonly column: string;
  readonly operator: FilterOperator;
  readonly value?: TabularCellValue | readonly TabularCellValue[];
}

export interface DeriveRatioPipelineStep {
  readonly id?: string;
  readonly kind: 'derive_ratio';
  readonly numeratorColumn: string;
  readonly denominatorColumn: string;
  readonly outputColumn: string;
  readonly scaleFactor?: number;
  readonly onZeroDenominator?: 'null' | 'error';
  readonly roundDecimals?: number;
}

export interface AggregationSpec {
  readonly column: string;
  readonly fn: AggregateFunction;
  readonly outputColumn: string;
}

export interface GroupAggregatePipelineStep {
  readonly id?: string;
  readonly kind: 'group_aggregate';
  readonly groupBy: readonly string[];
  readonly aggregations: readonly AggregationSpec[];
}

export interface SortKeySpec {
  readonly column: string;
  readonly direction: SortDirection;
  readonly nullsPosition?: 'first' | 'last';
}

export interface SortPipelineStep {
  readonly id?: string;
  readonly kind: 'sort';
  readonly by: readonly SortKeySpec[];
}

export interface FlagExceedancePipelineStep {
  readonly id?: string;
  readonly kind: 'flag_exceedance';
  readonly valueColumn: string;
  readonly threshold?: number;
  readonly thresholdColumn?: string;
  readonly comparator?: ExceedanceComparator;
  readonly flagColumn: string;
  readonly ratioColumn?: string;
  readonly statusColumn?: string;
}

export type PipelineStep =
  | FilterPipelineStep
  | DeriveRatioPipelineStep
  | GroupAggregatePipelineStep
  | SortPipelineStep
  | FlagExceedancePipelineStep;

export interface PipelinePackDefinition {
  readonly packId: string;
  readonly version: string;
  readonly title?: string;
  readonly steps: readonly PipelineStep[];
}

export interface PipelineExecutionOptions {
  readonly clockMs?: () => number;
}

export interface PipelineStepAuditEntry {
  readonly stepIndex: number;
  readonly stepId: string;
  readonly kind: PipelineStepKind;
  readonly rowsBefore: number;
  readonly rowsAfter: number;
  readonly rowsDelta: number;
  readonly durationMs: number;
}

export interface PipelineExecutionResult {
  readonly packId: string;
  readonly version: string;
  readonly title: string | null;
  readonly inputRowCount: number;
  readonly outputRowCount: number;
  readonly totalDurationMs: number;
  readonly rows: readonly TabularRow[];
  readonly stepAudit: readonly PipelineStepAuditEntry[];
  readonly deterministicFingerprint: string;
}

const STEP_KIND_SET: ReadonlySet<string> = new Set(ALLOWED_PIPELINE_STEP_KINDS);
const FILTER_OP_SET: ReadonlySet<string> = new Set(ALLOWED_FILTER_OPERATORS);
const AGG_FN_SET: ReadonlySet<string> = new Set(ALLOWED_AGGREGATE_FUNCTIONS);
const FORBIDDEN_COLUMN_NAMES: ReadonlySet<string> = new Set([
  '__proto__',
  'prototype',
  'constructor',
]);
const FORBIDDEN_EXPRESSION_KEYS: ReadonlySet<string> = new Set([
  'expression',
  'expr',
  'formula',
  'script',
  'code',
  'fn',
  'fnBody',
  'js',
  'sql',
  'rawExpression',
  'eval',
]);

function isPlainRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertValidColumnName(column: unknown, field: string, allowWildcard = false): string {
  if (typeof column !== 'string') {
    throw new DataStudioBiError(
      'PIPELINE_INVALID_STEP_CONFIG',
      field,
      'Column name must be a non-empty string.',
    );
  }
  const trimmed = column.trim();
  if (trimmed.length === 0 || trimmed.length > 128) {
    throw new DataStudioBiError(
      'PIPELINE_INVALID_STEP_CONFIG',
      field,
      'Column name must be between 1 and 128 characters.',
    );
  }
  if (trimmed === '*' && allowWildcard) {
    return trimmed;
  }
  if (FORBIDDEN_COLUMN_NAMES.has(trimmed)) {
    throw new DataStudioBiError(
      'PIPELINE_UNSAFE_EXPRESSION_REJECTED',
      field,
      `Reserved prototype key '${trimmed}' is forbidden as a column name.`,
    );
  }
  return trimmed;
}

function readCell(row: TabularRow, column: string): TabularCellValue {
  if (!Object.hasOwn(row, column)) {
    return null;
  }
  const value = row[column];
  return value === undefined ? null : value;
}

function cloneSafeRow(row: TabularRow): Record<string, TabularCellValue> {
  const copy: Record<string, TabularCellValue> = {};
  const keys = Object.keys(row);
  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];
    if (key === undefined || FORBIDDEN_COLUMN_NAMES.has(key)) {
      continue;
    }
    const cell = row[key];
    copy[key] = cell === undefined ? null : cell;
  }
  return copy;
}

function defaultMonotonicNowMs(): number {
  if (typeof globalThis.performance !== 'undefined' && typeof globalThis.performance.now === 'function') {
    return globalThis.performance.now();
  }
  return Date.now();
}

function canonicalSerialize(value: unknown): string {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return 'null';
    }
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const parts: string[] = [];
    for (let i = 0; i < value.length; i += 1) {
      parts.push(canonicalSerialize(value[i]));
    }
    return `[${parts.join(',')}]`;
  }
  if (typeof value === 'object') {
    const record = value as Readonly<Record<string, unknown>>;
    const keys = Object.keys(record)
      .filter((k) => record[k] !== undefined)
      .sort();
    const entries: string[] = [];
    for (let i = 0; i < keys.length; i += 1) {
      const k = keys[i];
      if (k === undefined) {
        continue;
      }
      entries.push(`${JSON.stringify(k)}:${canonicalSerialize(record[k])}`);
    }
    return `{${entries.join(',')}}`;
  }
  return 'null';
}

function computeFnv1a64Hex(payload: string): string {
  const bytes = new TextEncoder().encode(payload);
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (let i = 0; i < bytes.length; i += 1) {
    const b = bytes[i];
    if (b === undefined) {
      continue;
    }
    hash ^= BigInt(b);
    hash = (hash * prime) & mask;
  }
  return `fnv1a64:${hash.toString(16).padStart(16, '0')}`;
}

function isValidScalarCellValue(value: unknown): value is TabularCellValue {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return true;
  }
  return typeof value === 'number' && Number.isFinite(value);
}

function isCellValueArray(
  value: TabularCellValue | readonly TabularCellValue[] | undefined,
): value is readonly TabularCellValue[] {
  return Array.isArray(value);
}

function assertNoForbiddenExpressionKeys(
  record: Readonly<Record<string, unknown>>,
  basePath: string,
  allowedKeys?: ReadonlySet<string>,
): void {
  const keys = Object.keys(record);
  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];
    if (key !== undefined && FORBIDDEN_EXPRESSION_KEYS.has(key) && !allowedKeys?.has(key)) {
      throw new DataStudioBiError(
        'PIPELINE_UNSAFE_EXPRESSION_REJECTED',
        `${basePath}.${key}`,
        `Arbitrary expression/code field '${key}' is strictly prohibited; use declarative step primitives.`,
      );
    }
  }
}

function validateOptionalStepId(rawId: unknown, basePath: string): string | undefined {
  if (rawId === undefined) {
    return undefined;
  }
  if (typeof rawId !== 'string' || rawId.trim().length === 0) {
    throw new DataStudioBiError(
      'PIPELINE_INVALID_STEP_CONFIG',
      `${basePath}.id`,
      'Step id, when provided, must be a non-empty string.',
    );
  }
  return rawId.trim();
}

function validateStepObject(rawStep: unknown, index: number): PipelineStep {
  const basePath = `steps[${index}]`;
  if (!isPlainRecord(rawStep)) {
    throw new DataStudioBiError(
      'PIPELINE_INVALID_STEP_CONFIG',
      basePath,
      'Each pipeline step must be a plain declarative object.',
    );
  }

  // Reject any attempt to smuggle arbitrary expression or script fields
  assertNoForbiddenExpressionKeys(rawStep, basePath);

  const stepId = validateOptionalStepId(rawStep.id, basePath);
  const rawKind = rawStep.kind;
  if (typeof rawKind !== 'string' || !STEP_KIND_SET.has(rawKind)) {
    throw new DataStudioBiError(
      'PIPELINE_UNKNOWN_STEP_KIND',
      `${basePath}.kind`,
      `Unsupported pipeline step kind: '${String(rawKind)}'.`,
    );
  }

  const kind = rawKind as PipelineStepKind;

  if (kind === 'filter') {
    const column = assertValidColumnName(rawStep.column, `${basePath}.column`);
    const rawOp = rawStep.operator;
    if (typeof rawOp !== 'string' || !FILTER_OP_SET.has(rawOp)) {
      throw new DataStudioBiError(
        'PIPELINE_UNKNOWN_OPERATOR',
        `${basePath}.operator`,
        `Unsupported filter operator: '${String(rawOp)}'.`,
      );
    }
    const operator = rawOp as FilterOperator;

    if (operator === 'in' || operator === 'not_in') {
      if (!Array.isArray(rawStep.value)) {
        throw new DataStudioBiError(
          'PIPELINE_INVALID_STEP_CONFIG',
          `${basePath}.value`,
          `Filter operator '${operator}' requires an array value.`,
        );
      }
      const listValues: TabularCellValue[] = [];
      for (let v = 0; v < rawStep.value.length; v += 1) {
        const item: unknown = rawStep.value[v];
        if (!isValidScalarCellValue(item)) {
          throw new DataStudioBiError(
            'PIPELINE_INVALID_STEP_CONFIG',
            `${basePath}.value[${v}]`,
            'Filter array items must be finite numbers, strings, booleans, or null.',
          );
        }
        listValues.push(item);
      }
      const normalized: FilterPipelineStep = {
        ...(stepId !== undefined ? { id: stepId } : {}),
        kind: 'filter',
        column,
        operator,
        value: listValues,
      };
      return normalized;
    }

    if (operator === 'is_null' || operator === 'is_not_null') {
      const normalized: FilterPipelineStep = {
        ...(stepId !== undefined ? { id: stepId } : {}),
        kind: 'filter',
        column,
        operator,
      };
      return normalized;
    }

    const rawVal: unknown = rawStep.value;
    if (!isValidScalarCellValue(rawVal)) {
      throw new DataStudioBiError(
        'PIPELINE_INVALID_STEP_CONFIG',
        `${basePath}.value`,
        `Filter operator '${operator}' requires a finite scalar comparison value.`,
      );
    }
    const normalized: FilterPipelineStep = {
      ...(stepId !== undefined ? { id: stepId } : {}),
      kind: 'filter',
      column,
      operator,
      value: rawVal,
    };
    return normalized;
  }

  if (kind === 'derive_ratio') {
    const numeratorColumn = assertValidColumnName(rawStep.numeratorColumn, `${basePath}.numeratorColumn`);
    const denominatorColumn = assertValidColumnName(rawStep.denominatorColumn, `${basePath}.denominatorColumn`);
    const outputColumn = assertValidColumnName(rawStep.outputColumn, `${basePath}.outputColumn`);

    let scaleFactor: number | undefined;
    if (rawStep.scaleFactor !== undefined) {
      if (typeof rawStep.scaleFactor !== 'number' || !Number.isFinite(rawStep.scaleFactor)) {
        throw new DataStudioBiError(
          'PIPELINE_INVALID_STEP_CONFIG',
          `${basePath}.scaleFactor`,
          'scaleFactor must be a finite number.',
        );
      }
      scaleFactor = rawStep.scaleFactor;
    }

    let onZeroDenominator: 'null' | 'error' | undefined;
    if (rawStep.onZeroDenominator !== undefined) {
      if (rawStep.onZeroDenominator !== 'null' && rawStep.onZeroDenominator !== 'error') {
        throw new DataStudioBiError(
          'PIPELINE_UNKNOWN_OPERATOR',
          `${basePath}.onZeroDenominator`,
          `Unsupported onZeroDenominator policy: '${String(rawStep.onZeroDenominator)}'.`,
        );
      }
      onZeroDenominator = rawStep.onZeroDenominator;
    }

    let roundDecimals: number | undefined;
    if (rawStep.roundDecimals !== undefined) {
      if (
        typeof rawStep.roundDecimals !== 'number' ||
        !Number.isInteger(rawStep.roundDecimals) ||
        rawStep.roundDecimals < 0 ||
        rawStep.roundDecimals > 12
      ) {
        throw new DataStudioBiError(
          'PIPELINE_INVALID_STEP_CONFIG',
          `${basePath}.roundDecimals`,
          'roundDecimals must be an integer between 0 and 12.',
        );
      }
      roundDecimals = rawStep.roundDecimals;
    }

    const normalized: DeriveRatioPipelineStep = {
      ...(stepId !== undefined ? { id: stepId } : {}),
      kind: 'derive_ratio',
      numeratorColumn,
      denominatorColumn,
      outputColumn,
      ...(scaleFactor !== undefined ? { scaleFactor } : {}),
      ...(onZeroDenominator !== undefined ? { onZeroDenominator } : {}),
      ...(roundDecimals !== undefined ? { roundDecimals } : {}),
    };
    return normalized;
  }

  if (kind === 'group_aggregate') {
    if (!Array.isArray(rawStep.groupBy)) {
      throw new DataStudioBiError(
        'PIPELINE_INVALID_STEP_CONFIG',
        `${basePath}.groupBy`,
        'groupBy must be an array of column names.',
      );
    }
    const groupBy: string[] = [];
    for (let g = 0; g < rawStep.groupBy.length; g += 1) {
      const colRaw: unknown = rawStep.groupBy[g];
      groupBy.push(assertValidColumnName(colRaw, `${basePath}.groupBy[${g}]`));
    }
    if (!Array.isArray(rawStep.aggregations) || rawStep.aggregations.length === 0) {
      throw new DataStudioBiError(
        'PIPELINE_INVALID_STEP_CONFIG',
        `${basePath}.aggregations`,
        'group_aggregate requires at least one aggregation specification.',
      );
    }
    const aggregations: AggregationSpec[] = [];
    for (let a = 0; a < rawStep.aggregations.length; a += 1) {
      const agg: unknown = rawStep.aggregations[a];
      const aggPath = `${basePath}.aggregations[${a}]`;
      if (!isPlainRecord(agg)) {
        throw new DataStudioBiError(
          'PIPELINE_INVALID_STEP_CONFIG',
          aggPath,
          'Aggregation specification must be a plain object.',
        );
      }
      assertNoForbiddenExpressionKeys(agg, aggPath, new Set(['fn']));
      if (typeof agg.fn !== 'string' || !AGG_FN_SET.has(agg.fn)) {
        throw new DataStudioBiError(
          'PIPELINE_UNKNOWN_AGGREGATION',
          `${aggPath}.fn`,
          `Unsupported aggregation function: '${String(agg.fn)}'.`,
        );
      }
      const fn = agg.fn as AggregateFunction;
      const column = assertValidColumnName(agg.column, `${aggPath}.column`, fn === 'count');
      const outputColumn = assertValidColumnName(agg.outputColumn, `${aggPath}.outputColumn`);
      aggregations.push({ column, fn, outputColumn });
    }
    const normalized: GroupAggregatePipelineStep = {
      ...(stepId !== undefined ? { id: stepId } : {}),
      kind: 'group_aggregate',
      groupBy,
      aggregations,
    };
    return normalized;
  }

  if (kind === 'sort') {
    if (!Array.isArray(rawStep.by) || rawStep.by.length === 0) {
      throw new DataStudioBiError(
        'PIPELINE_INVALID_STEP_CONFIG',
        `${basePath}.by`,
        'sort step requires at least one sort key.',
      );
    }
    const by: SortKeySpec[] = [];
    for (let s = 0; s < rawStep.by.length; s += 1) {
      const spec: unknown = rawStep.by[s];
      const specPath = `${basePath}.by[${s}]`;
      if (!isPlainRecord(spec)) {
        throw new DataStudioBiError(
          'PIPELINE_INVALID_STEP_CONFIG',
          specPath,
          'Sort key specification must be a plain object.',
        );
      }
      assertNoForbiddenExpressionKeys(spec, specPath);
      const column = assertValidColumnName(spec.column, `${specPath}.column`);
      if (spec.direction !== 'asc' && spec.direction !== 'desc') {
        throw new DataStudioBiError(
          'PIPELINE_UNKNOWN_OPERATOR',
          `${specPath}.direction`,
          `Unsupported sort direction: '${String(spec.direction)}'.`,
        );
      }
      const direction: SortDirection = spec.direction;
      let nullsPosition: 'first' | 'last' | undefined;
      if (spec.nullsPosition !== undefined) {
        if (spec.nullsPosition !== 'first' && spec.nullsPosition !== 'last') {
          throw new DataStudioBiError(
            'PIPELINE_UNKNOWN_OPERATOR',
            `${specPath}.nullsPosition`,
            `Unsupported nullsPosition: '${String(spec.nullsPosition)}'.`,
          );
        }
        nullsPosition = spec.nullsPosition;
      }
      by.push({
        column,
        direction,
        ...(nullsPosition !== undefined ? { nullsPosition } : {}),
      });
    }
    const normalized: SortPipelineStep = {
      ...(stepId !== undefined ? { id: stepId } : {}),
      kind: 'sort',
      by,
    };
    return normalized;
  }

  // kind === 'flag_exceedance'
  const valueColumn = assertValidColumnName(rawStep.valueColumn, `${basePath}.valueColumn`);
  const flagColumn = assertValidColumnName(rawStep.flagColumn, `${basePath}.flagColumn`);

  const hasStaticThreshold = rawStep.threshold !== undefined;
  const hasThresholdColumn = rawStep.thresholdColumn !== undefined;
  if (!hasStaticThreshold && !hasThresholdColumn) {
    throw new DataStudioBiError(
      'PIPELINE_INVALID_STEP_CONFIG',
      `${basePath}.threshold`,
      'flag_exceedance requires either a numeric threshold or a thresholdColumn.',
    );
  }
  let threshold: number | undefined;
  if (hasStaticThreshold) {
    if (typeof rawStep.threshold !== 'number' || !Number.isFinite(rawStep.threshold)) {
      throw new DataStudioBiError(
        'PIPELINE_INVALID_STEP_CONFIG',
        `${basePath}.threshold`,
        'Static threshold must be a finite number.',
      );
    }
    threshold = rawStep.threshold;
  }
  let thresholdColumn: string | undefined;
  if (hasThresholdColumn) {
    thresholdColumn = assertValidColumnName(rawStep.thresholdColumn, `${basePath}.thresholdColumn`);
  }
  let comparator: ExceedanceComparator | undefined;
  if (rawStep.comparator !== undefined) {
    if (rawStep.comparator !== 'gt' && rawStep.comparator !== 'gte') {
      throw new DataStudioBiError(
        'PIPELINE_UNKNOWN_OPERATOR',
        `${basePath}.comparator`,
        `Unsupported exceedance comparator: '${String(rawStep.comparator)}'.`,
      );
    }
    comparator = rawStep.comparator;
  }
  const ratioColumn =
    rawStep.ratioColumn !== undefined
      ? assertValidColumnName(rawStep.ratioColumn, `${basePath}.ratioColumn`)
      : undefined;
  const statusColumn =
    rawStep.statusColumn !== undefined
      ? assertValidColumnName(rawStep.statusColumn, `${basePath}.statusColumn`)
      : undefined;

  const normalized: FlagExceedancePipelineStep = {
    ...(stepId !== undefined ? { id: stepId } : {}),
    kind: 'flag_exceedance',
    valueColumn,
    flagColumn,
    ...(threshold !== undefined ? { threshold } : {}),
    ...(thresholdColumn !== undefined ? { thresholdColumn } : {}),
    ...(comparator !== undefined ? { comparator } : {}),
    ...(ratioColumn !== undefined ? { ratioColumn } : {}),
    ...(statusColumn !== undefined ? { statusColumn } : {}),
  };
  return normalized;
}

/**
 * Validates a declarative Pipeline Pack definition without executing it,
 * rejecting unknown step kinds, unknown operators, unknown aggregations,
 * or embedded arbitrary expression strings.
 */
export function validatePipelinePackDefinition(rawPack: unknown): PipelinePackDefinition {
  if (!isPlainRecord(rawPack)) {
    throw new DataStudioBiError(
      'PIPELINE_INVALID_PACK',
      'pack',
      'Pipeline pack definition must be a plain object.',
    );
  }

  assertNoForbiddenExpressionKeys(rawPack, 'pack');

  if (typeof rawPack.packId !== 'string' || rawPack.packId.trim().length === 0) {
    throw new DataStudioBiError(
      'PIPELINE_INVALID_PACK',
      'pack.packId',
      'Pipeline pack requires a non-empty packId.',
    );
  }
  if (typeof rawPack.version !== 'string' || rawPack.version.trim().length === 0) {
    throw new DataStudioBiError(
      'PIPELINE_INVALID_PACK',
      'pack.version',
      'Pipeline pack requires a non-empty semantic version.',
    );
  }
  if (!Array.isArray(rawPack.steps)) {
    throw new DataStudioBiError(
      'PIPELINE_INVALID_PACK',
      'pack.steps',
      'Pipeline pack requires a steps array.',
    );
  }

  const validatedSteps: PipelineStep[] = [];
  for (let i = 0; i < rawPack.steps.length; i += 1) {
    const rawStep: unknown = rawPack.steps[i];
    validatedSteps.push(validateStepObject(rawStep, i));
  }

  const baseResult: PipelinePackDefinition = {
    packId: rawPack.packId.trim(),
    version: rawPack.version.trim(),
    steps: validatedSteps,
    ...(typeof rawPack.title === 'string' ? { title: rawPack.title } : {}),
  };
  return baseResult;
}

function applyFilterStep(rows: readonly TabularRow[], step: FilterPipelineStep): readonly TabularRow[] {
  const out: TabularRow[] = [];
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (row === undefined) {
      continue;
    }
    const cell = readCell(row, step.column);
    let matches = false;

    switch (step.operator) {
      case 'is_null':
        matches = cell === null;
        break;
      case 'is_not_null':
        matches = cell !== null;
        break;
      case 'eq':
        matches = cell === step.value;
        break;
      case 'neq':
        matches = cell !== step.value;
        break;
      case 'gt':
        if (typeof cell === 'number' && typeof step.value === 'number') {
          matches = cell > step.value;
        } else if (typeof cell === 'string' && typeof step.value === 'string') {
          matches = cell > step.value;
        }
        break;
      case 'gte':
        if (typeof cell === 'number' && typeof step.value === 'number') {
          matches = cell >= step.value;
        } else if (typeof cell === 'string' && typeof step.value === 'string') {
          matches = cell >= step.value;
        }
        break;
      case 'lt':
        if (typeof cell === 'number' && typeof step.value === 'number') {
          matches = cell < step.value;
        } else if (typeof cell === 'string' && typeof step.value === 'string') {
          matches = cell < step.value;
        }
        break;
      case 'lte':
        if (typeof cell === 'number' && typeof step.value === 'number') {
          matches = cell <= step.value;
        } else if (typeof cell === 'string' && typeof step.value === 'string') {
          matches = cell <= step.value;
        }
        break;
      case 'in':
        if (isCellValueArray(step.value)) {
          matches = step.value.includes(cell);
        }
        break;
      case 'not_in':
        if (isCellValueArray(step.value)) {
          matches = !step.value.includes(cell);
        }
        break;
      case 'contains':
        if (typeof cell === 'string' && typeof step.value === 'string') {
          matches = cell.includes(step.value);
        }
        break;
    }

    if (matches) {
      out.push(cloneSafeRow(row));
    }
  }
  return out;
}

function applyDeriveRatioStep(
  rows: readonly TabularRow[],
  step: DeriveRatioPipelineStep,
): readonly TabularRow[] {
  const scaleFactor = step.scaleFactor ?? 1;
  const onZero = step.onZeroDenominator ?? 'null';
  const roundFactor =
    step.roundDecimals !== undefined ? Math.pow(10, step.roundDecimals) : null;

  const out: TabularRow[] = [];
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (row === undefined) {
      continue;
    }
    const nextRow = cloneSafeRow(row);
    const numCell = readCell(row, step.numeratorColumn);
    const denCell = readCell(row, step.denominatorColumn);

    let derived: number | null = null;
    if (
      typeof numCell === 'number' &&
      Number.isFinite(numCell) &&
      typeof denCell === 'number' &&
      Number.isFinite(denCell)
    ) {
      if (denCell === 0) {
        if (onZero === 'error') {
          throw new DataStudioBiError(
            'PIPELINE_DIVISION_BY_ZERO',
            `${step.denominatorColumn}[row ${i}]`,
            `Denominator column '${step.denominatorColumn}' is zero at row index ${i}.`,
          );
        }
        derived = null;
      } else {
        const raw = (numCell / denCell) * scaleFactor;
        derived = roundFactor !== null ? Math.round(raw * roundFactor) / roundFactor : raw;
      }
    }

    nextRow[step.outputColumn] = derived;
    out.push(nextRow);
  }
  return out;
}

function evaluateAggregation(
  groupRows: readonly TabularRow[],
  spec: AggregationSpec,
): TabularCellValue {
  if (spec.fn === 'count') {
    if (spec.column === '*') {
      return groupRows.length;
    }
    let nonNullCount = 0;
    for (let i = 0; i < groupRows.length; i += 1) {
      const row = groupRows[i];
      if (row !== undefined && readCell(row, spec.column) !== null) {
        nonNullCount += 1;
      }
    }
    return nonNullCount;
  }

  const numericValues: number[] = [];
  for (let i = 0; i < groupRows.length; i += 1) {
    const row = groupRows[i];
    if (row === undefined) {
      continue;
    }
    const cell = readCell(row, spec.column);
    if (typeof cell === 'number' && Number.isFinite(cell)) {
      numericValues.push(cell);
    }
  }

  if (numericValues.length === 0) {
    return null;
  }

  if (spec.fn === 'sum') {
    let total = 0;
    for (let i = 0; i < numericValues.length; i += 1) {
      total += numericValues[i] ?? 0;
    }
    return total;
  }

  if (spec.fn === 'avg') {
    let total = 0;
    for (let i = 0; i < numericValues.length; i += 1) {
      total += numericValues[i] ?? 0;
    }
    return total / numericValues.length;
  }

  const sorted = numericValues.sort((a, b) => a - b);
  if (spec.fn === 'min') {
    return sorted[0] ?? null;
  }
  if (spec.fn === 'max') {
    return sorted[sorted.length - 1] ?? null;
  }
  if (spec.fn === 'median') {
    return computeLinearQuantileR7(sorted, 0.5);
  }
  if (spec.fn === 'q1') {
    return computeLinearQuantileR7(sorted, 0.25);
  }
  if (spec.fn === 'q3') {
    return computeLinearQuantileR7(sorted, 0.75);
  }
  // spec.fn === 'iqr'
  return computeLinearQuantileR7(sorted, 0.75) - computeLinearQuantileR7(sorted, 0.25);
}

function applyGroupAggregateStep(
  rows: readonly TabularRow[],
  step: GroupAggregatePipelineStep,
): readonly TabularRow[] {
  if (rows.length === 0 && step.groupBy.length > 0) {
    return [];
  }

  const groups = new Map<
    string,
    { readonly keyValues: readonly TabularCellValue[]; readonly bucket: TabularRow[] }
  >();

  if (step.groupBy.length === 0) {
    groups.set('__global__', { keyValues: [], bucket: [...rows] });
  } else {
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      if (row === undefined) {
        continue;
      }
      const keyValues: TabularCellValue[] = [];
      for (let g = 0; g < step.groupBy.length; g += 1) {
        const col = step.groupBy[g];
        if (col === undefined) {
          continue;
        }
        keyValues.push(readCell(row, col));
      }
      const compositeKey = canonicalSerialize(keyValues);
      const existing = groups.get(compositeKey);
      if (existing !== undefined) {
        existing.bucket.push(row);
      } else {
        groups.set(compositeKey, { keyValues, bucket: [row] });
      }
    }
  }

  const out: TabularRow[] = [];
  for (const group of groups.values()) {
    const outRow: Record<string, TabularCellValue> = {};
    for (let g = 0; g < step.groupBy.length; g += 1) {
      const col = step.groupBy[g];
      if (col === undefined) {
        continue;
      }
      outRow[col] = group.keyValues[g] ?? null;
    }
    for (let a = 0; a < step.aggregations.length; a += 1) {
      const agg = step.aggregations[a];
      if (agg === undefined) {
        continue;
      }
      outRow[agg.outputColumn] = evaluateAggregation(group.bucket, agg);
    }
    out.push(outRow);
  }
  return out;
}

function compareNonNullCells(a: string | number | boolean, b: string | number | boolean): number {
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }
  if (typeof a === 'boolean' && typeof b === 'boolean') {
    return (a ? 1 : 0) - (b ? 1 : 0);
  }
  const strA = String(a);
  const strB = String(b);
  if (strA < strB) {
    return -1;
  }
  if (strA > strB) {
    return 1;
  }
  return 0;
}

function applySortStep(rows: readonly TabularRow[], step: SortPipelineStep): readonly TabularRow[] {
  const cloned = rows.map((row) => cloneSafeRow(row));
  cloned.sort((left, right) => {
    for (let s = 0; s < step.by.length; s += 1) {
      const spec = step.by[s];
      if (spec === undefined) {
        continue;
      }
      const a = readCell(left, spec.column);
      const b = readCell(right, spec.column);
      const nullsPos = spec.nullsPosition ?? 'last';

      if (a === null && b === null) {
        continue;
      }
      if (a === null) {
        return nullsPos === 'first' ? -1 : 1;
      }
      if (b === null) {
        return nullsPos === 'first' ? 1 : -1;
      }

      const cmp = compareNonNullCells(a, b);
      if (cmp !== 0) {
        return spec.direction === 'asc' ? cmp : -cmp;
      }
    }
    return 0;
  });
  return cloned;
}

function applyFlagExceedanceStep(
  rows: readonly TabularRow[],
  step: FlagExceedancePipelineStep,
): readonly TabularRow[] {
  const comparator = step.comparator ?? 'gt';
  const out: TabularRow[] = [];

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (row === undefined) {
      continue;
    }
    const nextRow = cloneSafeRow(row);
    const valCell = readCell(row, step.valueColumn);

    let resolvedLimit: number | null = null;
    if (step.thresholdColumn !== undefined) {
      const limitCell = readCell(row, step.thresholdColumn);
      if (typeof limitCell === 'number' && Number.isFinite(limitCell)) {
        resolvedLimit = limitCell;
      }
    }
    if (resolvedLimit === null && step.threshold !== undefined) {
      resolvedLimit = step.threshold;
    }

    if (
      typeof valCell !== 'number' ||
      !Number.isFinite(valCell) ||
      resolvedLimit === null ||
      !Number.isFinite(resolvedLimit)
    ) {
      nextRow[step.flagColumn] = null;
      if (step.ratioColumn !== undefined) {
        nextRow[step.ratioColumn] = null;
      }
      if (step.statusColumn !== undefined) {
        nextRow[step.statusColumn] = 'missing';
      }
    } else {
      const exceeded = comparator === 'gte' ? valCell >= resolvedLimit : valCell > resolvedLimit;
      nextRow[step.flagColumn] = exceeded;
      if (step.ratioColumn !== undefined) {
        nextRow[step.ratioColumn] = resolvedLimit > 0 ? valCell / resolvedLimit : null;
      }
      if (step.statusColumn !== undefined) {
        nextRow[step.statusColumn] = exceeded ? 'exceeded' : 'compliant';
      }
    }

    out.push(nextRow);
  }
  return out;
}

/**
 * Executes a declarative, immutable, and fully auditable Pipeline Pack
 * (`filter`, `derive_ratio`, `group_aggregate`, `sort`, `flag_exceedance`)
 * over tabular environmental rows. Produces the transformed table, step-by-step
 * audit metrics (rowsBefore, rowsAfter, rowsDelta, durationMs), and a deterministic
 * content fingerprint. Strictly rejects unknown step kinds, unknown operators,
 * and arbitrary code/expression fields without any dynamic evaluation.
 */
export function executeDeterministicPipelinePack(
  inputRows: readonly TabularRow[],
  pack: PipelinePackDefinition,
  options?: PipelineExecutionOptions,
): PipelineExecutionResult {
  if (!Array.isArray(inputRows)) {
    throw new DataStudioBiError(
      'PIPELINE_INVALID_INPUT_ROWS',
      'inputRows',
      'Pipeline input rows must be an array of tabular records.',
    );
  }

  const validatedPack = validatePipelinePackDefinition(pack);
  const clockMs = options?.clockMs ?? defaultMonotonicNowMs;

  let currentRows: readonly TabularRow[] = inputRows.map((row, idx) => {
    const rawRow: unknown = row;
    if (!isPlainRecord(rawRow)) {
      throw new DataStudioBiError(
        'PIPELINE_INVALID_INPUT_ROWS',
        `inputRows[${idx}]`,
        'Each tabular row must be a plain record object.',
      );
    }
    return cloneSafeRow(row);
  });

  const inputRowCount = currentRows.length;
  const stepAudit: PipelineStepAuditEntry[] = [];
  let totalDurationMs = 0;

  for (let i = 0; i < validatedPack.steps.length; i += 1) {
    const step = validatedPack.steps[i];
    if (step === undefined) {
      continue;
    }
    const rowsBefore = currentRows.length;
    const startedMs = clockMs();

    let nextRows: readonly TabularRow[];
    switch (step.kind) {
      case 'filter':
        nextRows = applyFilterStep(currentRows, step);
        break;
      case 'derive_ratio':
        nextRows = applyDeriveRatioStep(currentRows, step);
        break;
      case 'group_aggregate':
        nextRows = applyGroupAggregateStep(currentRows, step);
        break;
      case 'sort':
        nextRows = applySortStep(currentRows, step);
        break;
      case 'flag_exceedance':
        nextRows = applyFlagExceedanceStep(currentRows, step);
        break;
    }

    const finishedMs = clockMs();
    const durationMs = Math.max(0, finishedMs - startedMs);
    totalDurationMs += durationMs;

    const rowsAfter = nextRows.length;
    stepAudit.push({
      stepIndex: i,
      stepId: step.id ?? `step_${i + 1}_${step.kind}`,
      kind: step.kind,
      rowsBefore,
      rowsAfter,
      rowsDelta: rowsAfter - rowsBefore,
      durationMs,
    });

    currentRows = nextRows;
  }

  const fingerprintPayload = canonicalSerialize({
    packId: validatedPack.packId,
    version: validatedPack.version,
    steps: validatedPack.steps,
    rows: currentRows,
  });
  const deterministicFingerprint = computeFnv1a64Hex(fingerprintPayload);

  return {
    packId: validatedPack.packId,
    version: validatedPack.version,
    title: validatedPack.title ?? null,
    inputRowCount,
    outputRowCount: currentRows.length,
    totalDurationMs,
    rows: currentRows,
    stepAudit,
    deterministicFingerprint,
  };
}
