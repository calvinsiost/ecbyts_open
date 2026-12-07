// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-053).

/**
 * Forensic Inverse Contamination Source Allocation Engine (Clean-Room).
 *
 * Implements:
 * 1. Physical 2D steady-state advective-dispersive transfer matrix builder
 *    (Domenico 1987 finite-width strip kernel and optional 2D Gaussian point-source
 *    kernel) enforcing strict up-gradient/down-gradient physical causality.
 * 2. Exact Lawson-Hanson Active-Set Non-Negative Least Squares (NNLS) with optional
 *    Stark-Parker box upper bounds and Tikhonov (L2 ridge) regularization, solving
 *    passive-set linear systems via exact Gaussian elimination with partial pivoting
 *    plus residual-verified iterative refinement, and emitting a mathematical KKT
 *    optimality certificate.
 * 3. End-to-end forensic source allocation orchestrator with receptor-level mass
 *    breakdowns, Leave-One-Receptor-Out Jackknife sensitivity bands, column cosine
 *    collinearity/identifiability diagnostics, honest censored (<LD) non-detect
 *    post-fit exceedance auditing without fabricating measurements, and defensibility
 *    grading.
 */

export const INVERSE_SOURCE_ALLOCATION_SCHEMA_VERSION =
  'ecbt.forensic.inverse_allocation/1.0.0' as const;

export const DEFAULT_SOURCE_HALF_WIDTH_M = 5;
export const DEFAULT_NNLS_TOLERANCE = 1e-8;
export const DEFAULT_COLLINEARITY_COSINE_THRESHOLD = 0.95;

const ZERO_GUARD = 1e-15;

// ---------------------------------------------------------------------------
// Error Contracts
// ---------------------------------------------------------------------------

export type ForensicAllocationErrorCode =
  | 'ALLOC_EMPTY_SOURCES'
  | 'ALLOC_EMPTY_RECEPTORS'
  | 'ALLOC_INVALID_IDENTIFIER'
  | 'ALLOC_DUPLICATE_SOURCE_ID'
  | 'ALLOC_DUPLICATE_RECEPTOR_ID'
  | 'ALLOC_INVALID_COORDINATE'
  | 'ALLOC_INVALID_OBSERVATION'
  | 'ALLOC_INVALID_WEIGHT'
  | 'ALLOC_INVALID_BOUND'
  | 'ALLOC_INVALID_TRANSPORT_PARAMS'
  | 'ALLOC_MISSING_TRANSFER_MODEL'
  | 'ALLOC_AMBIGUOUS_TRANSFER_MODEL'
  | 'ALLOC_INVALID_TRANSFER_MATRIX'
  | 'ALLOC_INVALID_COLLINEARITY_THRESHOLD'
  | 'NNLS_EMPTY_SYSTEM'
  | 'NNLS_DIMENSION_MISMATCH'
  | 'NNLS_RAGGED_MATRIX'
  | 'NNLS_NONFINITE_INPUT'
  | 'NNLS_INVALID_RIDGE_LAMBDA'
  | 'NNLS_INVALID_TOLERANCE'
  | 'NNLS_INVALID_MAX_ITERATIONS'
  | 'NNLS_INVALID_UPPER_BOUND';

export class ForensicAllocationError extends Error {
  readonly code: ForensicAllocationErrorCode;
  readonly details: Readonly<Record<string, string | number | boolean>>;

  constructor(
    code: ForensicAllocationErrorCode,
    message: string,
    details: Readonly<Record<string, string | number | boolean>> = {},
  ) {
    super(message);
    this.name = 'ForensicAllocationError';
    this.code = code;
    this.details = details;
  }
}

// ---------------------------------------------------------------------------
// Public Domain & Solver Types
// ---------------------------------------------------------------------------

export interface ForensicSourceCandidate {
  readonly id: string;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly active?: boolean;
  readonly upperReleaseBound?: number;
}

export interface ForensicReceptorReading {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly observedConcentration: number;
  readonly isBelowDetectionLimit?: boolean;
  readonly detectionLimit?: number;
  readonly weight?: number;
}

export type FlowAngleConvention = 'geographic' | 'trigonometric';

export interface AdvectiveDispersionParams {
  /**
   * Flow direction in degrees.
   * - `'geographic'` (default): compass azimuth measured clockwise from North (+Y),
   *   so 0 deg = North (0, +1), 90 deg = East (+1, 0), 180 deg = South (0, -1), 270 deg = West (-1, 0).
   * - `'trigonometric'`: standard polar angle counter-clockwise from East (+X),
   *   so 0 deg = East (+1, 0), 90 deg = North (0, +1).
   */
  readonly flowAzimuthDeg: number;
  readonly angleConvention?: FlowAngleConvention;
  readonly longitudinalDispersivityM: number;
  readonly transverseDispersivityM: number;
  readonly firstOrderDecayPerM: number;
  readonly backgroundConcentration?: number;
  /**
   * Half-width of the transverse source zone in meters.
   * Defaults to 5 m (dimensionless Domenico 1987 steady-state 2D strip-source kernel in [0, 1]).
   * Setting 0 selects the 2D Gaussian point-source asymptotic plume kernel (units m^-1).
   */
  readonly sourceHalfWidthM?: number;
}

export interface TransferMatrixResult {
  readonly matrix: readonly (readonly number[])[];
  readonly sourceIds: readonly string[];
  readonly receptorIds: readonly string[];
  readonly flowUnitVector: { readonly x: number; readonly y: number };
  readonly transverseUnitVector: { readonly x: number; readonly y: number };
  readonly angleConvention: FlowAngleConvention;
  readonly sourceHalfWidthM: number;
  readonly causalZeroPairsCount: number;
}

export interface NnlsOptions {
  readonly ridgeLambda?: number;
  readonly tolerance?: number;
  readonly maxIterations?: number;
  readonly upperBounds?: readonly (number | undefined)[];
}

export interface KktCertificate {
  readonly verified: boolean;
  readonly maxPrimalViolation: number;
  readonly maxDualViolation: number;
  readonly maxComplementarityGap: number;
  readonly tolerance: number;
  readonly dualToleranceEffective: number;
  readonly complementarityToleranceEffective: number;
}

export interface NnlsSolveResult {
  readonly solution: readonly number[];
  readonly residualVector: readonly number[];
  readonly residualNorm2: number;
  readonly objectiveValue: number;
  readonly gradient: readonly number[];
  readonly activeZeroIndices: readonly number[];
  readonly passivePositiveIndices: readonly number[];
  readonly activeUpperIndices: readonly number[];
  readonly iterations: number;
  readonly converged: boolean;
  readonly ridgeLambda: number;
  readonly kktCertificate: KktCertificate;
}

export interface ForensicAllocationRequest {
  readonly sources: readonly ForensicSourceCandidate[];
  readonly receptors: readonly ForensicReceptorReading[];
  readonly transport?: AdvectiveDispersionParams;
  readonly customTransferMatrix?: readonly (readonly number[])[];
  readonly backgroundConcentration?: number;
  readonly ridgeLambda?: number;
  readonly tolerance?: number;
  readonly maxIterations?: number;
  readonly collinearityCosineThreshold?: number;
}

export interface SourceAllocationEntry {
  readonly sourceId: string;
  readonly sourceName: string;
  readonly active: boolean;
  readonly estimatedReleaseStrength: number;
  readonly releaseStrengthSharePct: number;
  readonly attributableLoadSum: number;
  readonly sharePct: number;
  readonly minSharePct: number | null;
  readonly maxSharePct: number | null;
  readonly jackknifeStdErrPct: number | null;
  readonly jackknifeMeanSharePct: number | null;
  readonly leaveOneOutSharesPct: readonly number[];
  readonly hitUpperBound: boolean;
}

export interface ReceptorSourceContribution {
  readonly sourceId: string;
  readonly sourceName: string;
  readonly transferCoefficient: number;
  readonly predictedConcentration: number;
  readonly shareOfAttributablePct: number;
}

export interface ReceptorAllocationBreakdown {
  readonly receptorId: string;
  readonly x: number;
  readonly y: number;
  readonly isBelowDetectionLimit: boolean;
  readonly detectionLimit: number | null;
  readonly observedConcentration: number;
  readonly backgroundConcentration: number;
  readonly predictedConcentration: number;
  readonly attributableConcentration: number;
  readonly residual: number | null;
  readonly weight: number;
  readonly exceedsDetectionLimit: boolean;
  readonly contributions: readonly ReceptorSourceContribution[];
}

export interface CollinearSourcePair {
  readonly sourceIdA: string;
  readonly sourceIdB: string;
  readonly cosineSimilarity: number;
  readonly equivalentPairwiseVif: number;
}

export interface CollinearityDiagnostics {
  readonly maxCosineSimilarity: number;
  readonly mostCollinearPair: CollinearSourcePair | null;
  readonly collinearPairs: readonly CollinearSourcePair[];
  readonly collinearityCosineThreshold: number;
  readonly collinearPairDetected: boolean;
  readonly observableSourceCount: number;
  readonly detectedReceptorCount: number;
  readonly isUnderdetermined: boolean;
  readonly unobservableSourceIds: readonly string[];
  readonly warnings: readonly string[];
}

export interface CensoredExceedanceViolation {
  readonly receptorId: string;
  readonly detectionLimit: number;
  readonly predictedConcentration: number;
  readonly exceedanceAmount: number;
  readonly exceedanceRatio: number;
  readonly message: string;
}

export interface JackknifeSensitivitySummary {
  readonly computed: boolean;
  readonly detectedReceptorCount: number;
  readonly foldCount: number;
  readonly maxStdErrPct: number;
  readonly reasonIfSkipped?: string;
}

export type ForensicDefensibilityGrade =
  | 'HIGH'
  | 'MODERATE'
  | 'LOW_COLLINEAR_OR_UNDERDETERMINED';

export interface ForensicAllocationReport {
  readonly schemaVersion: typeof INVERSE_SOURCE_ALLOCATION_SCHEMA_VERSION;
  readonly transferModelKind: 'advective_dispersive_2d' | 'custom_matrix';
  readonly transferMatrix: readonly (readonly number[])[];
  readonly backgroundConcentration: number;
  readonly ridgeLambda: number;
  readonly detectedReceptorCount: number;
  readonly censoredReceptorCount: number;
  readonly totalAttributableLoad: number;
  readonly allocations: readonly SourceAllocationEntry[];
  readonly receptorBreakdowns: readonly ReceptorAllocationBreakdown[];
  readonly kktCertificate: KktCertificate;
  readonly nnlsSummary: {
    readonly iterations: number;
    readonly converged: boolean;
    readonly residualNorm2: number;
    readonly objectiveValue: number;
  };
  readonly jackknifeSummary: JackknifeSensitivitySummary;
  readonly collinearityDiagnostics: CollinearityDiagnostics;
  readonly censoredExceedanceViolations: readonly CensoredExceedanceViolation[];
  readonly residualRmse: number;
  readonly rSquared: number;
  readonly massBalanceExplainedPct: number;
  readonly defensibilityGrade: ForensicDefensibilityGrade;
  readonly defensibilityReasons: readonly string[];
  readonly auditWarnings: readonly string[];
}

// ---------------------------------------------------------------------------
// Special Functions: High-Precision Error Function erf / erfc
// ---------------------------------------------------------------------------

/**
 * Evaluates complementary error function erfc(x) for x >= 0 to near IEEE-754 double precision:
 * - For 0 <= x < 2: positive-term confluent power series for erf(x) (zero sign cancellation),
 *   then erfc(x) = 1 - erf(x).
 * - For x >= 2: Laplace's continued fraction evaluated via backward recurrence (strictly positive
 *   denominators, zero division impossible, accurate tails down to 1e-300).
 */
function erfcNonNegative(x: number): number {
  if (x <= 0) return 1;
  if (x > 27) return 0; // exp(-729) underflows IEEE-754 double to 0

  if (x < 2) {
    const twoX2 = 2 * x * x;
    let term = 1;
    let sum = 1;
    for (let k = 1; k <= 80; k += 1) {
      term *= twoX2 / (2 * k + 1);
      sum += term;
      if (term <= sum * 1e-16) {
        break;
      }
    }
    const erfVal = (2 / Math.sqrt(Math.PI)) * x * Math.exp(-x * x) * sum;
    return Math.max(0, 1 - erfVal);
  }

  // Backward evaluation of Laplace's continued fraction for erfc(x), x >= 2.
  let cf = 0;
  for (let m = 80; m >= 1; m -= 1) {
    cf = (0.5 * m) / (x + cf);
  }
  const value = (Math.exp(-x * x) / Math.sqrt(Math.PI)) / (x + cf);
  return Math.max(0, value);
}

function erfSigned(x: number): number {
  if (x === 0) return 0;
  const absX = Math.abs(x);
  const mag = 1 - erfcNonNegative(absX);
  return x < 0 ? -mag : mag;
}

/**
 * Computes erf(upper) - erf(lower) for upper >= lower without catastrophic
 * tail cancellation when both arguments share the same sign and large magnitude.
 */
function erfIntervalDiff(upper: number, lower: number): number {
  if (upper <= lower) return 0;
  if (lower >= 0) {
    return Math.max(0, erfcNonNegative(lower) - erfcNonNegative(upper));
  }
  if (upper <= 0) {
    return Math.max(0, erfcNonNegative(-upper) - erfcNonNegative(-lower));
  }
  return Math.max(0, erfSigned(upper) + erfSigned(-lower));
}

// ---------------------------------------------------------------------------
// Input Validators
// ---------------------------------------------------------------------------

function assertValidSources(sources: readonly ForensicSourceCandidate[]): void {
  if (sources.length === 0) {
    throw new ForensicAllocationError(
      'ALLOC_EMPTY_SOURCES',
      'At least one candidate contamination source is required.',
    );
  }
  const seen = new Set<string>();
  for (let j = 0; j < sources.length; j += 1) {
    const src = sources[j];
    if (!src) continue;
    const trimmedId = src.id.trim();
    if (trimmedId.length === 0) {
      throw new ForensicAllocationError(
        'ALLOC_INVALID_IDENTIFIER',
        `Source at index ${j} has an empty id.`,
        { sourceIndex: j },
      );
    }
    if (seen.has(trimmedId)) {
      throw new ForensicAllocationError(
        'ALLOC_DUPLICATE_SOURCE_ID',
        `Duplicate source id '${trimmedId}'.`,
        { sourceId: trimmedId },
      );
    }
    seen.add(trimmedId);

    if (!Number.isFinite(src.x) || !Number.isFinite(src.y)) {
      throw new ForensicAllocationError(
        'ALLOC_INVALID_COORDINATE',
        `Source '${trimmedId}' has non-finite coordinates.`,
        { sourceId: trimmedId },
      );
    }
    if (src.upperReleaseBound !== undefined) {
      if (!Number.isFinite(src.upperReleaseBound) || src.upperReleaseBound < 0) {
        throw new ForensicAllocationError(
          'ALLOC_INVALID_BOUND',
          `Source '${trimmedId}' has invalid upperReleaseBound (${String(src.upperReleaseBound)}). Must be finite and >= 0.`,
          { sourceId: trimmedId },
        );
      }
    }
  }
}

function assertValidReceptors(receptors: readonly ForensicReceptorReading[]): void {
  if (receptors.length === 0) {
    throw new ForensicAllocationError(
      'ALLOC_EMPTY_RECEPTORS',
      'At least one receptor reading is required.',
    );
  }
  const seen = new Set<string>();
  for (let i = 0; i < receptors.length; i += 1) {
    const rec = receptors[i];
    if (!rec) continue;
    const trimmedId = rec.id.trim();
    if (trimmedId.length === 0) {
      throw new ForensicAllocationError(
        'ALLOC_INVALID_IDENTIFIER',
        `Receptor at index ${i} has an empty id.`,
        { receptorIndex: i },
      );
    }
    if (seen.has(trimmedId)) {
      throw new ForensicAllocationError(
        'ALLOC_DUPLICATE_RECEPTOR_ID',
        `Duplicate receptor id '${trimmedId}'.`,
        { receptorId: trimmedId },
      );
    }
    seen.add(trimmedId);

    if (!Number.isFinite(rec.x) || !Number.isFinite(rec.y)) {
      throw new ForensicAllocationError(
        'ALLOC_INVALID_COORDINATE',
        `Receptor '${trimmedId}' has non-finite coordinates.`,
        { receptorId: trimmedId },
      );
    }
    if (!Number.isFinite(rec.observedConcentration) || rec.observedConcentration < 0) {
      throw new ForensicAllocationError(
        'ALLOC_INVALID_OBSERVATION',
        `Receptor '${trimmedId}' has invalid observedConcentration (${String(rec.observedConcentration)}). Must be finite and >= 0.`,
        { receptorId: trimmedId },
      );
    }
    if (rec.detectionLimit !== undefined) {
      if (!Number.isFinite(rec.detectionLimit) || rec.detectionLimit < 0) {
        throw new ForensicAllocationError(
          'ALLOC_INVALID_OBSERVATION',
          `Receptor '${trimmedId}' has invalid detectionLimit (${String(rec.detectionLimit)}). Must be finite and >= 0.`,
          { receptorId: trimmedId },
        );
      }
    }
    if (rec.weight !== undefined) {
      if (!Number.isFinite(rec.weight) || rec.weight <= 0) {
        throw new ForensicAllocationError(
          'ALLOC_INVALID_WEIGHT',
          `Receptor '${trimmedId}' has invalid weight (${String(rec.weight)}). Must be finite and > 0.`,
          { receptorId: trimmedId },
        );
      }
    }
  }
}

function assertValidTransport(transport: AdvectiveDispersionParams): void {
  if (!Number.isFinite(transport.flowAzimuthDeg)) {
    throw new ForensicAllocationError(
      'ALLOC_INVALID_TRANSPORT_PARAMS',
      'flowAzimuthDeg must be finite.',
    );
  }
  if (!Number.isFinite(transport.longitudinalDispersivityM) || transport.longitudinalDispersivityM <= 0) {
    throw new ForensicAllocationError(
      'ALLOC_INVALID_TRANSPORT_PARAMS',
      'longitudinalDispersivityM must be finite and > 0.',
    );
  }
  if (!Number.isFinite(transport.transverseDispersivityM) || transport.transverseDispersivityM <= 0) {
    throw new ForensicAllocationError(
      'ALLOC_INVALID_TRANSPORT_PARAMS',
      'transverseDispersivityM must be finite and > 0.',
    );
  }
  if (!Number.isFinite(transport.firstOrderDecayPerM) || transport.firstOrderDecayPerM < 0) {
    throw new ForensicAllocationError(
      'ALLOC_INVALID_TRANSPORT_PARAMS',
      'firstOrderDecayPerM must be finite and >= 0.',
    );
  }
  if (
    transport.backgroundConcentration !== undefined &&
    (!Number.isFinite(transport.backgroundConcentration) || transport.backgroundConcentration < 0)
  ) {
    throw new ForensicAllocationError(
      'ALLOC_INVALID_TRANSPORT_PARAMS',
      'backgroundConcentration must be finite and >= 0.',
    );
  }
  if (
    transport.sourceHalfWidthM !== undefined &&
    (!Number.isFinite(transport.sourceHalfWidthM) || transport.sourceHalfWidthM < 0)
  ) {
    throw new ForensicAllocationError(
      'ALLOC_INVALID_TRANSPORT_PARAMS',
      'sourceHalfWidthM must be finite and >= 0.',
    );
  }
}

// ---------------------------------------------------------------------------
// 1. Physical 2D Advective-Dispersive Transfer Matrix Builder
// ---------------------------------------------------------------------------

/**
 * Constructs the physical 2D steady-state advective-dispersive source -> receptor
 * transfer matrix A (dimensions receptors.length x sources.length, all A[i][j] >= 0).
 *
 * Strict physical causality is enforced:
 * - Any source located down-gradient of a receptor (longitudinal flow projection dL < 0),
 *   or strictly lateral at dL === 0 with |dT| > sourceHalfWidthM, receives transfer 0.
 * - Any inactive source (`active === false`) receives transfer 0.
 */
export function buildAdvectiveTransferMatrix(
  sources: readonly ForensicSourceCandidate[],
  receptors: readonly ForensicReceptorReading[],
  transport: AdvectiveDispersionParams,
): TransferMatrixResult {
  assertValidSources(sources);
  assertValidReceptors(receptors);
  assertValidTransport(transport);

  const convention: FlowAngleConvention = transport.angleConvention ?? 'geographic';
  const rad = (transport.flowAzimuthDeg * Math.PI) / 180;

  // Flow unit vector u and right-hand transverse unit vector v, snapping cardinal
  // floating-point noise (e.g. cos(pi/2) ~ 6.12e-17) cleanly to exact 0.
  const snapUnit = (v: number): number => (Math.abs(v) < 1e-15 ? 0 : v);
  const ux = snapUnit(convention === 'geographic' ? Math.sin(rad) : Math.cos(rad));
  const uy = snapUnit(convention === 'geographic' ? Math.cos(rad) : Math.sin(rad));
  const vx = snapUnit(convention === 'geographic' ? Math.cos(rad) : -Math.sin(rad));
  const vy = snapUnit(convention === 'geographic' ? -Math.sin(rad) : Math.cos(rad));

  const alphaL = transport.longitudinalDispersivityM;
  const alphaT = transport.transverseDispersivityM;
  const decayPerM = transport.firstOrderDecayPerM;
  const halfWidth = transport.sourceHalfWidthM ?? DEFAULT_SOURCE_HALF_WIDTH_M;

  // Exact steady-state Domenico longitudinal decay exponent multiplier:
  // (1 - sqrt(1 + 4 * alphaL * mu)) / (2 * alphaL) <= 0.
  const longitudinalRate =
    decayPerM === 0 ? 0 : (1 - Math.sqrt(1 + 4 * alphaL * decayPerM)) / (2 * alphaL);

  const matrix: number[][] = [];
  let causalZeroPairsCount = 0;

  for (let i = 0; i < receptors.length; i += 1) {
    const rec = receptors[i];
    if (!rec) continue;
    const row = new Array<number>(sources.length).fill(0);

    for (let j = 0; j < sources.length; j += 1) {
      const src = sources[j];
      if (!src) continue;

      if (src.active === false) {
        row[j] = 0;
        continue;
      }

      const dx = rec.x - src.x;
      const dy = rec.y - src.y;
      const dLong = dx * ux + dy * uy;
      const dTrans = dx * vx + dy * vy;
      const longZeroTol = 1e-12 * Math.max(1, Math.hypot(dx, dy));

      // Strict physical causality: source down-gradient of receptor -> zero transfer.
      if (dLong < -longZeroTol) {
        row[j] = 0;
        causalZeroPairsCount += 1;
        continue;
      }

      // Colocated or strictly lateral at dLong == 0.
      if (dLong <= longZeroTol) {
        const absTrans = Math.abs(dTrans);
        if (halfWidth > 0) {
          if (absTrans < halfWidth - longZeroTol) {
            row[j] = 1;
          } else if (Math.abs(absTrans - halfWidth) <= longZeroTol) {
            row[j] = 0.5;
          } else {
            row[j] = 0;
            causalZeroPairsCount += 1;
          }
        } else if (absTrans <= longZeroTol) {
          row[j] = 1;
        } else {
          row[j] = 0;
          causalZeroPairsCount += 1;
        }
        continue;
      }

      const longitudinalFactor =
        longitudinalRate === 0 ? 1 : Math.exp(dLong * longitudinalRate);

      let transfer = 0;
      if (halfWidth > 0) {
        // Domenico (1987) 2D steady-state strip-source transverse dispersion integral.
        const denom = 2 * Math.sqrt(alphaT * dLong);
        const upper = (dTrans + halfWidth) / denom;
        const lower = (dTrans - halfWidth) / denom;
        const transverseFactor = 0.5 * erfIntervalDiff(upper, lower);
        transfer = longitudinalFactor * transverseFactor;
      } else {
        // 2D Gaussian asymptotic point-source plume kernel.
        const spreadDenom = Math.sqrt(4 * Math.PI * alphaT * dLong);
        const transverseFactor =
          Math.exp(-(dTrans * dTrans) / (4 * alphaT * dLong)) / spreadDenom;
        transfer = longitudinalFactor * transverseFactor;
      }

      row[j] = Number.isFinite(transfer) && transfer > 0 ? transfer : 0;
    }

    matrix.push(row);
  }

  return {
    matrix,
    sourceIds: sources.map((s) => s.id),
    receptorIds: receptors.map((r) => r.id),
    flowUnitVector: { x: ux, y: uy },
    transverseUnitVector: { x: vx, y: vy },
    angleConvention: convention,
    sourceHalfWidthM: halfWidth,
    causalZeroPairsCount,
  };
}

// ---------------------------------------------------------------------------
// Exact Linear Algebra Kernel (Gaussian Elimination with Partial Pivoting)
// ---------------------------------------------------------------------------

interface LinearSolveResult {
  readonly solved: boolean;
  readonly singular: boolean;
  readonly solution: readonly number[];
}

function solveLinearSystemPartialPivot(
  matrix: readonly (readonly number[])[],
  rhs: readonly number[],
): LinearSolveResult {
  const n = rhs.length;
  if (n === 0) {
    return { solved: true, singular: false, solution: [] };
  }

  const lu: number[][] = [];
  let maxMatrixAbs = 0;
  for (let i = 0; i < n; i += 1) {
    const srcRow = matrix[i];
    if (!srcRow || srcRow.length !== n) {
      return { solved: false, singular: true, solution: [] };
    }
    const rowCopy = new Array<number>(n);
    for (let j = 0; j < n; j += 1) {
      const val = srcRow[j] ?? 0;
      rowCopy[j] = val;
      const absVal = Math.abs(val);
      if (absVal > maxMatrixAbs) {
        maxMatrixAbs = absVal;
      }
    }
    lu.push(rowCopy);
  }

  if (maxMatrixAbs === 0 || !Number.isFinite(maxMatrixAbs)) {
    return { solved: false, singular: true, solution: [] };
  }

  const pivotThreshold = 1e-14 * maxMatrixAbs;
  const perm = new Array<number>(n);
  for (let i = 0; i < n; i += 1) {
    perm[i] = i;
  }

  // Doolittle LU factorization with exact partial pivoting: P * A = L * U.
  for (let k = 0; k < n; k += 1) {
    let pivotRow = k;
    let pivotAbs = Math.abs(lu[k]?.[k] ?? 0);
    for (let i = k + 1; i < n; i += 1) {
      const candidateAbs = Math.abs(lu[i]?.[k] ?? 0);
      if (candidateAbs > pivotAbs) {
        pivotAbs = candidateAbs;
        pivotRow = i;
      }
    }

    if (pivotAbs <= pivotThreshold || !Number.isFinite(pivotAbs)) {
      return { solved: false, singular: true, solution: [] };
    }

    if (pivotRow !== k) {
      const rowA = lu[k];
      const rowB = lu[pivotRow];
      if (!rowA || !rowB) {
        return { solved: false, singular: true, solution: [] };
      }
      lu[k] = rowB;
      lu[pivotRow] = rowA;

      const tmpPerm = perm[k] ?? k;
      perm[k] = perm[pivotRow] ?? pivotRow;
      perm[pivotRow] = tmpPerm;
    }

    const rowK = lu[k];
    if (!rowK) {
      return { solved: false, singular: true, solution: [] };
    }
    const diag = rowK[k] ?? 0;
    for (let i = k + 1; i < n; i += 1) {
      const rowI = lu[i];
      if (!rowI) continue;
      const multiplier = (rowI[k] ?? 0) / diag;
      rowI[k] = multiplier;
      for (let j = k + 1; j < n; j += 1) {
        rowI[j] = (rowI[j] ?? 0) - multiplier * (rowK[j] ?? 0);
      }
    }
  }

  const solveWithLu = (b: readonly number[]): number[] => {
    const y = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i += 1) {
      const pIdx = perm[i] ?? i;
      let sum = b[pIdx] ?? 0;
      const rowI = lu[i];
      if (rowI) {
        for (let j = 0; j < i; j += 1) {
          sum -= (rowI[j] ?? 0) * (y[j] ?? 0);
        }
      }
      y[i] = sum;
    }

    const x = new Array<number>(n).fill(0);
    for (let i = n - 1; i >= 0; i -= 1) {
      let sum = y[i] ?? 0;
      const rowI = lu[i];
      if (!rowI) return [];
      for (let j = i + 1; j < n; j += 1) {
        sum -= (rowI[j] ?? 0) * (x[j] ?? 0);
      }
      x[i] = sum / (rowI[i] ?? 1);
    }
    return x;
  };

  let x = solveWithLu(rhs);
  if (x.length !== n || x.some((v) => !Number.isFinite(v))) {
    return { solved: false, singular: true, solution: [] };
  }

  const computeResidual = (vec: readonly number[]): { res: number[]; maxAbs: number } => {
    const res = new Array<number>(n).fill(0);
    let maxAbs = 0;
    for (let i = 0; i < n; i += 1) {
      const rowI = matrix[i];
      let ax = 0;
      if (rowI) {
        for (let j = 0; j < n; j += 1) {
          ax += (rowI[j] ?? 0) * (vec[j] ?? 0);
        }
      }
      const r = (rhs[i] ?? 0) - ax;
      res[i] = r;
      const absR = Math.abs(r);
      if (absR > maxAbs) {
        maxAbs = absR;
      }
    }
    return { res, maxAbs };
  };

  let currentRes = computeResidual(x);
  for (let step = 0; step < 2; step += 1) {
    if (currentRes.maxAbs === 0) break;
    const delta = solveWithLu(currentRes.res);
    if (delta.length !== n || delta.some((v) => !Number.isFinite(v))) break;
    const candidate = new Array<number>(n);
    for (let i = 0; i < n; i += 1) {
      candidate[i] = (x[i] ?? 0) + (delta[i] ?? 0);
    }
    const candidateRes = computeResidual(candidate);
    if (candidateRes.maxAbs < currentRes.maxAbs) {
      x = candidate;
      currentRes = candidateRes;
    } else {
      break;
    }
  }

  return { solved: true, singular: false, solution: x };
}

// ---------------------------------------------------------------------------
// 2. Exact Lawson-Hanson Active-Set NNLS Solver (+ Tikhonov + KKT Certificate)
// ---------------------------------------------------------------------------

type VariableBoundState = 'lower' | 'free' | 'upper' | 'fixed_zero';

/**
 * Solves the convex quadratic problem:
 *   minimize  0.5 * ||A * s - y||_2^2 + 0.5 * ridgeLambda * ||s||_2^2
 *   subject to  0 <= s_j <= upperBounds[j]  (default upperBounds[j] = +Infinity)
 *
 * Uses the exact Lawson-Hanson (1974) Active-Set NNLS algorithm (extended via
 * Stark-Parker BVLS when finite upper bounds are specified), solving each passive
 * subproblem via Gaussian elimination with partial pivoting, and emits a KKT
 * optimality certificate proving primal feasibility, dual feasibility, and
 * complementary slackness.
 */
export function solveNonNegativeLeastSquares(
  matrixA: readonly (readonly number[])[],
  vectorY: readonly number[],
  options?: NnlsOptions,
): NnlsSolveResult {
  const m = matrixA.length;
  if (m === 0) {
    throw new ForensicAllocationError(
      'NNLS_EMPTY_SYSTEM',
      'matrixA must contain at least one row.',
    );
  }
  if (vectorY.length !== m) {
    throw new ForensicAllocationError(
      'NNLS_DIMENSION_MISMATCH',
      `matrixA row count (${m}) does not match vectorY length (${vectorY.length}).`,
      { rows: m, vectorYLength: vectorY.length },
    );
  }

  const firstRow = matrixA[0];
  const n = firstRow ? firstRow.length : 0;
  if (n === 0) {
    throw new ForensicAllocationError(
      'NNLS_EMPTY_SYSTEM',
      'matrixA must contain at least one column.',
    );
  }

  for (let i = 0; i < m; i += 1) {
    const row = matrixA[i];
    if (!row || row.length !== n) {
      throw new ForensicAllocationError(
        'NNLS_RAGGED_MATRIX',
        `matrixA row ${i} has length ${row ? row.length : 0}, expected ${n}.`,
        { rowIndex: i, expectedCols: n },
      );
    }
    const yVal = vectorY[i];
    if (yVal === undefined || !Number.isFinite(yVal)) {
      throw new ForensicAllocationError(
        'NNLS_NONFINITE_INPUT',
        `vectorY[${i}] is non-finite.`,
        { rowIndex: i },
      );
    }
    for (let j = 0; j < n; j += 1) {
      const aVal = row[j];
      if (aVal === undefined || !Number.isFinite(aVal)) {
        throw new ForensicAllocationError(
          'NNLS_NONFINITE_INPUT',
          `matrixA[${i}][${j}] is non-finite.`,
          { rowIndex: i, colIndex: j },
        );
      }
    }
  }

  const ridgeLambda = options?.ridgeLambda ?? 0;
  if (!Number.isFinite(ridgeLambda) || ridgeLambda < 0) {
    throw new ForensicAllocationError(
      'NNLS_INVALID_RIDGE_LAMBDA',
      `ridgeLambda (${String(ridgeLambda)}) must be finite and >= 0.`,
    );
  }

  const tolerance = options?.tolerance ?? DEFAULT_NNLS_TOLERANCE;
  if (!Number.isFinite(tolerance) || tolerance <= 0) {
    throw new ForensicAllocationError(
      'NNLS_INVALID_TOLERANCE',
      `tolerance (${String(tolerance)}) must be finite and > 0.`,
    );
  }

  const maxIterations = options?.maxIterations ?? Math.max(5 * n, 200);
  if (!Number.isInteger(maxIterations) || maxIterations <= 0) {
    throw new ForensicAllocationError(
      'NNLS_INVALID_MAX_ITERATIONS',
      `maxIterations (${String(maxIterations)}) must be a positive integer.`,
    );
  }

  const upperBounds = new Array<number>(n).fill(Number.POSITIVE_INFINITY);
  if (options?.upperBounds !== undefined) {
    if (options.upperBounds.length !== n) {
      throw new ForensicAllocationError(
        'NNLS_DIMENSION_MISMATCH',
        `upperBounds length (${options.upperBounds.length}) does not match column count (${n}).`,
        { upperBoundsLength: options.upperBounds.length, cols: n },
      );
    }
    for (let j = 0; j < n; j += 1) {
      const ub = options.upperBounds[j];
      if (ub !== undefined) {
        if (!Number.isFinite(ub) || ub < 0) {
          throw new ForensicAllocationError(
            'NNLS_INVALID_UPPER_BOUND',
            `upperBounds[${j}] (${String(ub)}) must be finite and >= 0.`,
            { colIndex: j },
          );
        }
        upperBounds[j] = ub;
      }
    }
  }

  // Precompute symmetric Gram matrix H = A^T A + lambda * I and c = A^T y.
  const gram: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const rhsC = new Array<number>(n).fill(0);

  for (let i = 0; i < m; i += 1) {
    const row = matrixA[i];
    if (!row) continue;
    const yi = vectorY[i] ?? 0;
    for (let j = 0; j < n; j += 1) {
      const aij = row[j] ?? 0;
      rhsC[j] = (rhsC[j] ?? 0) + aij * yi;
      const gramRow = gram[j];
      if (!gramRow) continue;
      for (let k = j; k < n; k += 1) {
        gramRow[k] = (gramRow[k] ?? 0) + aij * (row[k] ?? 0);
      }
    }
  }

  let maxAbsC = 0;
  for (let j = 0; j < n; j += 1) {
    const gramRow = gram[j];
    if (gramRow) {
      gramRow[j] = (gramRow[j] ?? 0) + ridgeLambda;
      for (let k = j + 1; k < n; k += 1) {
        const symVal = gramRow[k] ?? 0;
        const gramRowK = gram[k];
        if (gramRowK) {
          gramRowK[j] = symVal;
        }
      }
    }
    const absC = Math.abs(rhsC[j] ?? 0);
    if (absC > maxAbsC) {
      maxAbsC = absC;
    }
  }

  const gradScale = Math.max(1, maxAbsC);
  const epsFloor = 64 * Number.EPSILON * gradScale;
  const entryTol = Math.max(epsFloor, Math.min(tolerance * 0.1, 1e-11 * gradScale));

  const state: VariableBoundState[] = new Array<VariableBoundState>(n);
  const s = new Array<number>(n).fill(0);
  for (let j = 0; j < n; j += 1) {
    state[j] = (upperBounds[j] ?? Number.POSITIVE_INFINITY) === 0 ? 'fixed_zero' : 'lower';
  }

  const computeGradient = (vec: readonly number[]): number[] => {
    const g = new Array<number>(n).fill(0);
    for (let j = 0; j < n; j += 1) {
      const gramRow = gram[j];
      let hs = 0;
      if (gramRow) {
        for (let k = 0; k < n; k += 1) {
          hs += (gramRow[k] ?? 0) * (vec[k] ?? 0);
        }
      }
      g[j] = hs - (rhsC[j] ?? 0);
    }
    return g;
  };

  const blocked = new Set<number>();
  let iterations = 0;
  let converged = false;

  // Outer Active-Set Loop (Lawson-Hanson / BVLS)
  while (iterations < maxIterations) {
    const grad = computeGradient(s);

    // Find active-set variable with strongest KKT dual violation.
    let bestIdx = -1;
    let bestViolation = entryTol;

    for (let j = 0; j < n; j += 1) {
      if (blocked.has(j)) continue;
      const st = state[j];
      const gj = grad[j] ?? 0;
      if (st === 'lower' && -gj > bestViolation) {
        bestViolation = -gj;
        bestIdx = j;
      } else if (st === 'upper' && gj > bestViolation) {
        bestViolation = gj;
        bestIdx = j;
      }
    }

    if (bestIdx === -1) {
      converged = true;
      break;
    }

    const previousState = state[bestIdx] ?? 'lower';
    state[bestIdx] = 'free';

    // Inner Passive-Set Feasibility Loop
    const innerLimit = 4 * n + 20;
    let innerStep = 0;

    while (innerStep < innerLimit && iterations < maxIterations) {
      iterations += 1;
      innerStep += 1;

      const freeIndices: number[] = [];
      const upperIndices: number[] = [];
      for (let j = 0; j < n; j += 1) {
        if (state[j] === 'free') {
          freeIndices.push(j);
        } else if (state[j] === 'upper') {
          upperIndices.push(j);
        }
      }

      if (freeIndices.length === 0) {
        break;
      }

      const fCount = freeIndices.length;
      const subH: number[][] = Array.from({ length: fCount }, () =>
        new Array<number>(fCount).fill(0),
      );
      const subRhs = new Array<number>(fCount).fill(0);

      for (let r = 0; r < fCount; r += 1) {
        const idxR = freeIndices[r] ?? 0;
        const gramRow = gram[idxR];
        const subRow = subH[r];
        let rhsVal = rhsC[idxR] ?? 0;

        // Subtract contribution from any variables pinned at finite upper bounds.
        if (gramRow) {
          for (let u = 0; u < upperIndices.length; u += 1) {
            const idxU = upperIndices[u] ?? 0;
            rhsVal -= (gramRow[idxU] ?? 0) * (s[idxU] ?? 0);
          }
          if (subRow) {
            for (let c = 0; c < fCount; c += 1) {
              const idxC = freeIndices[c] ?? 0;
              subRow[c] = gramRow[idxC] ?? 0;
            }
          }
        }
        subRhs[r] = rhsVal;
      }

      const linearRes = solveLinearSystemPartialPivot(subH, subRhs);
      if (!linearRes.solved) {
        // Numerically linearly dependent passive set: revert entering index and block it.
        if (state[bestIdx] === 'free') {
          state[bestIdx] = previousState;
          s[bestIdx] =
            previousState === 'upper'
              ? (upperBounds[bestIdx] ?? 0)
              : 0;
          blocked.add(bestIdx);
        }
        break;
      }

      const z = new Array<number>(n).fill(0);
      for (let j = 0; j < n; j += 1) {
        if (state[j] === 'upper') {
          z[j] = upperBounds[j] ?? 0;
        }
      }
      for (let r = 0; r < fCount; r += 1) {
        const idxR = freeIndices[r] ?? 0;
        z[idxR] = linearRes.solution[r] ?? 0;
      }

      // Check whether full passive trial vector z is strictly feasible.
      let allFeasible = true;
      for (let r = 0; r < fCount; r += 1) {
        const idxR = freeIndices[r] ?? 0;
        const zVal = z[idxR] ?? 0;
        const ub = upperBounds[idxR] ?? Number.POSITIVE_INFINITY;
        if (zVal <= 0 || zVal >= ub) {
          allFeasible = false;
          break;
        }
      }

      if (allFeasible) {
        for (let r = 0; r < fCount; r += 1) {
          const idxR = freeIndices[r] ?? 0;
          s[idxR] = z[idxR] ?? 0;
        }
        blocked.clear();
        break;
      }

      // Compute exact maximum feasible step alpha in [0, 1] along s + alpha * (z - s).
      let alpha = 1;
      let blockingIdx = -1;
      let blockingTarget: 'lower' | 'upper' = 'lower';

      for (let r = 0; r < fCount; r += 1) {
        const idxR = freeIndices[r] ?? 0;
        const sVal = s[idxR] ?? 0;
        const zVal = z[idxR] ?? 0;
        const ub = upperBounds[idxR] ?? Number.POSITIVE_INFINITY;

        if (zVal <= 0) {
          const denom = sVal - zVal;
          const stepAlpha = denom > 0 ? sVal / denom : 0;
          if (stepAlpha < alpha || blockingIdx === -1) {
            alpha = Math.max(0, Math.min(1, stepAlpha));
            blockingIdx = idxR;
            blockingTarget = 'lower';
          }
        } else if (zVal >= ub) {
          const denom = zVal - sVal;
          const stepAlpha = denom > 0 ? (ub - sVal) / denom : 0;
          if (stepAlpha < alpha || blockingIdx === -1) {
            alpha = Math.max(0, Math.min(1, stepAlpha));
            blockingIdx = idxR;
            blockingTarget = 'upper';
          }
        }
      }

      // Zero-step guard on entering variable to prevent numerical roundoff cycling.
      if (alpha === 0 && blockingIdx === bestIdx) {
        state[bestIdx] = previousState;
        s[bestIdx] =
          previousState === 'upper'
            ? (upperBounds[bestIdx] ?? 0)
            : 0;
        blocked.add(bestIdx);
        break;
      }

      // Advance s along feasible ray and compute scale for active-set clamping.
      let maxAbsS = 1;
      for (let r = 0; r < fCount; r += 1) {
        const idxR = freeIndices[r] ?? 0;
        const sVal = s[idxR] ?? 0;
        const zVal = z[idxR] ?? 0;
        const ub = upperBounds[idxR] ?? Number.POSITIVE_INFINITY;
        let updated = sVal + alpha * (zVal - sVal);
        if (updated < 0) updated = 0;
        if (updated > ub) updated = ub;
        s[idxR] = updated;
        if (updated > maxAbsS) {
          maxAbsS = updated;
        }
      }

      const clampTol = 1e-14 * maxAbsS;
      for (let r = 0; r < fCount; r += 1) {
        const idxR = freeIndices[r] ?? 0;
        const sVal = s[idxR] ?? 0;
        const zVal = z[idxR] ?? 0;
        const ub = upperBounds[idxR] ?? Number.POSITIVE_INFINITY;
        if (idxR === blockingIdx) {
          state[idxR] = blockingTarget;
          s[idxR] = blockingTarget === 'lower' ? 0 : ub;
        } else if (zVal <= 0 && sVal <= clampTol) {
          state[idxR] = 'lower';
          s[idxR] = 0;
        } else if (Number.isFinite(ub) && zVal >= ub && ub - sVal <= clampTol) {
          state[idxR] = 'upper';
          s[idxR] = ub;
        }
      }

      if (alpha > 0) {
        blocked.clear();
      }
    }
  }

  // Final residual, objective, gradient, and mathematical KKT certificate.
  const residualVector = new Array<number>(m).fill(0);
  let residualSqSum = 0;
  for (let i = 0; i < m; i += 1) {
    const row = matrixA[i];
    let pred = 0;
    if (row) {
      for (let j = 0; j < n; j += 1) {
        pred += (row[j] ?? 0) * (s[j] ?? 0);
      }
    }
    const r = pred - (vectorY[i] ?? 0);
    residualVector[i] = r;
    residualSqSum += r * r;
  }

  let sSqSum = 0;
  let maxAbsSFinal = 0;
  for (let j = 0; j < n; j += 1) {
    const sj = s[j] ?? 0;
    sSqSum += sj * sj;
    if (Math.abs(sj) > maxAbsSFinal) {
      maxAbsSFinal = Math.abs(sj);
    }
  }

  const objectiveValue = 0.5 * residualSqSum + 0.5 * ridgeLambda * sSqSum;
  const finalGradient = computeGradient(s);

  let maxAbsGrad = 0;
  for (let j = 0; j < n; j += 1) {
    const absG = Math.abs(finalGradient[j] ?? 0);
    if (absG > maxAbsGrad) {
      maxAbsGrad = absG;
    }
  }

  const certGradScale = Math.max(1, maxAbsC, maxAbsGrad);
  const certSScale = Math.max(1, maxAbsSFinal);
  const dualToleranceEffective = tolerance * Math.max(1, certGradScale * 1e-3);
  const complementarityToleranceEffective =
    tolerance * Math.max(1, certGradScale * certSScale * 1e-4);

  let maxPrimalViolation = 0;
  let maxDualViolation = 0;
  let maxComplementarityGap = 0;

  const activeZeroIndices: number[] = [];
  const passivePositiveIndices: number[] = [];
  const activeUpperIndices: number[] = [];

  for (let j = 0; j < n; j += 1) {
    const sj = s[j] ?? 0;
    const gj = finalGradient[j] ?? 0;
    const ub = upperBounds[j] ?? Number.POSITIVE_INFINITY;

    const primalViolLower = Math.max(0, -sj);
    const primalViolUpper = Number.isFinite(ub) ? Math.max(0, sj - ub) : 0;
    const primalViol = Math.max(primalViolLower, primalViolUpper);
    if (primalViol > maxPrimalViolation) {
      maxPrimalViolation = primalViol;
    }

    if (state[j] === 'fixed_zero') {
      activeZeroIndices.push(j);
      // Fixed variable 0 <= s_j <= 0 has normal cone R: dual and complementarity violations are 0.
      continue;
    }

    if (!Number.isFinite(ub)) {
      // Standard NNLS KKT: s_j >= 0, g_j >= 0, |s_j * g_j| == 0.
      const dualViol = Math.max(0, -gj);
      const compGap = Math.abs(sj * gj);
      if (dualViol > maxDualViolation) maxDualViolation = dualViol;
      if (compGap > maxComplementarityGap) maxComplementarityGap = compGap;

      if (sj <= ZERO_GUARD) {
        activeZeroIndices.push(j);
      } else {
        passivePositiveIndices.push(j);
      }
    } else {
      // Box-constrained KKT: 0 <= s_j <= ub.
      const atLower = sj <= ZERO_GUARD;
      const atUpper = ub - sj <= ZERO_GUARD;
      let dualViol = 0;
      let compGap = 0;

      if (atLower) {
        dualViol = Math.max(0, -gj);
        compGap = Math.abs(sj * Math.max(0, gj));
        activeZeroIndices.push(j);
      } else if (atUpper) {
        dualViol = Math.max(0, gj);
        compGap = Math.abs((ub - sj) * Math.max(0, -gj));
        activeUpperIndices.push(j);
      } else {
        dualViol = Math.abs(gj);
        compGap = Math.min(sj, ub - sj) * Math.abs(gj);
        passivePositiveIndices.push(j);
      }

      if (dualViol > maxDualViolation) maxDualViolation = dualViol;
      if (compGap > maxComplementarityGap) maxComplementarityGap = compGap;
    }
  }

  // If outer loop stopped early only on maxIterations, re-verify KKT directly.
  const kktVerified =
    maxPrimalViolation <= tolerance &&
    maxDualViolation <= dualToleranceEffective &&
    maxComplementarityGap <= complementarityToleranceEffective;

  const kktCertificate: KktCertificate = {
    verified: kktVerified,
    maxPrimalViolation,
    maxDualViolation,
    maxComplementarityGap,
    tolerance,
    dualToleranceEffective,
    complementarityToleranceEffective,
  };

  return {
    solution: s,
    residualVector,
    residualNorm2: Math.sqrt(residualSqSum),
    objectiveValue,
    gradient: finalGradient,
    activeZeroIndices,
    passivePositiveIndices,
    activeUpperIndices,
    iterations,
    converged: converged || kktVerified,
    ridgeLambda,
    kktCertificate,
  };
}

// ---------------------------------------------------------------------------
// Collinearity / Identifiability Diagnostics
// ---------------------------------------------------------------------------

function computeCollinearityDiagnostics(
  sources: readonly ForensicSourceCandidate[],
  weightedDetectedMatrix: readonly (readonly number[])[],
  threshold: number,
): CollinearityDiagnostics {
  const mDetected = weightedDetectedMatrix.length;
  const n = sources.length;

  const norms = new Array<number>(n).fill(0);
  const observableIndices: number[] = [];
  const unobservableSourceIds: string[] = [];

  for (let j = 0; j < n; j += 1) {
    const src = sources[j];
    if (!src || src.active === false) continue;

    let normSq = 0;
    for (let i = 0; i < mDetected; i += 1) {
      const val = weightedDetectedMatrix[i]?.[j] ?? 0;
      normSq += val * val;
    }
    const norm = Math.sqrt(normSq);
    norms[j] = norm;
    if (norm > ZERO_GUARD) {
      observableIndices.push(j);
    } else {
      unobservableSourceIds.push(src.id);
    }
  }

  let maxCosineSimilarity = 0;
  let mostCollinearPair: CollinearSourcePair | null = null;
  const collinearPairs: CollinearSourcePair[] = [];

  for (let a = 0; a < observableIndices.length; a += 1) {
    const idxA = observableIndices[a] ?? 0;
    const normA = norms[idxA] ?? 0;
    const srcA = sources[idxA];
    if (!srcA || normA <= ZERO_GUARD) continue;

    for (let b = a + 1; b < observableIndices.length; b += 1) {
      const idxB = observableIndices[b] ?? 0;
      const normB = norms[idxB] ?? 0;
      const srcB = sources[idxB];
      if (!srcB || normB <= ZERO_GUARD) continue;

      let dot = 0;
      for (let i = 0; i < mDetected; i += 1) {
        const row = weightedDetectedMatrix[i];
        dot += (row?.[idxA] ?? 0) * (row?.[idxB] ?? 0);
      }

      const rawCos = dot / (normA * normB);
      const cosineSimilarity = Math.max(-1, Math.min(1, rawCos));
      const denomVif = 1 - cosineSimilarity * cosineSimilarity;
      const equivalentPairwiseVif =
        denomVif <= 1e-12 ? Number.POSITIVE_INFINITY : 1 / denomVif;

      const pair: CollinearSourcePair = {
        sourceIdA: srcA.id,
        sourceIdB: srcB.id,
        cosineSimilarity,
        equivalentPairwiseVif,
      };

      if (cosineSimilarity > maxCosineSimilarity || mostCollinearPair === null) {
        maxCosineSimilarity = cosineSimilarity;
        mostCollinearPair = pair;
      }

      if (cosineSimilarity >= threshold) {
        collinearPairs.push(pair);
      }
    }
  }

  const observableSourceCount = observableIndices.length;
  const isUnderdetermined = mDetected === 0 || mDetected < observableSourceCount;
  const collinearPairDetected = collinearPairs.length > 0;
  const warnings: string[] = [];

  for (let p = 0; p < collinearPairs.length; p += 1) {
    const pair = collinearPairs[p];
    if (!pair) continue;
    warnings.push(
      `Signature collinearity warning: sources '${pair.sourceIdA}' and '${pair.sourceIdB}' have nearly indistinguishable transfer signatures (cosine similarity = ${pair.cosineSimilarity.toFixed(4)} >= ${threshold.toFixed(2)}). Individual allocation shares between them cannot be reliably separated without discriminating receptors or additional chemical/isotopic tracers.`,
    );
  }

  if (mDetected === 0) {
    warnings.push(
      'Underdetermined forensic system: zero detected receptors above detection limit (<LD only). No quantitative plume attribution can be derived.',
    );
  } else if (mDetected < observableSourceCount) {
    warnings.push(
      `Underdetermined forensic system: ${mDetected} detected receptor(s) for ${observableSourceCount} observable active source(s). Additional receptor monitoring points are required for unique identification.`,
    );
  }

  if (unobservableSourceIds.length > 0) {
    warnings.push(
      `Zero-transfer / causally unobservable active source(s) relative to detected receptors: [${unobservableSourceIds.join(', ')}] (e.g., down-gradient of all detected wells). Assigned 0% attribution.`,
    );
  }

  return {
    maxCosineSimilarity,
    mostCollinearPair,
    collinearPairs,
    collinearityCosineThreshold: threshold,
    collinearPairDetected,
    observableSourceCount,
    detectedReceptorCount: mDetected,
    isUnderdetermined,
    unobservableSourceIds,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// 3. Full Forensic Contamination Source Allocation Orchestrator
// ---------------------------------------------------------------------------

function normalizeCustomTransferMatrix(
  customMatrix: readonly (readonly number[])[],
  sources: readonly ForensicSourceCandidate[],
  receptors: readonly ForensicReceptorReading[],
): number[][] {
  if (customMatrix.length !== receptors.length) {
    throw new ForensicAllocationError(
      'ALLOC_INVALID_TRANSFER_MATRIX',
      `customTransferMatrix row count (${customMatrix.length}) must match receptors length (${receptors.length}).`,
      { rows: customMatrix.length, receptors: receptors.length },
    );
  }

  const normalized: number[][] = [];
  for (let i = 0; i < receptors.length; i += 1) {
    const srcRow = customMatrix[i];
    if (!srcRow || srcRow.length !== sources.length) {
      throw new ForensicAllocationError(
        'ALLOC_INVALID_TRANSFER_MATRIX',
        `customTransferMatrix row ${i} length (${srcRow ? srcRow.length : 0}) must match sources length (${sources.length}).`,
        { rowIndex: i, expectedCols: sources.length },
      );
    }
    const row = new Array<number>(sources.length).fill(0);
    for (let j = 0; j < sources.length; j += 1) {
      const val = srcRow[j];
      if (val === undefined || !Number.isFinite(val) || val < 0) {
        throw new ForensicAllocationError(
          'ALLOC_INVALID_TRANSFER_MATRIX',
          `customTransferMatrix[${i}][${j}] (${String(val)}) must be finite and >= 0.`,
          { rowIndex: i, colIndex: j },
        );
      }
      const source = sources[j];
      row[j] = source && source.active === false ? 0 : val;
    }
    normalized.push(row);
  }
  return normalized;
}

/**
 * Executes the complete deterministic forensic contamination source allocation workflow:
 * - Builds or validates the transfer matrix (2D advective-dispersive or custom chemical/isotopic).
 * - Fits exact constrained non-negative source strengths via Lawson-Hanson NNLS (+ optional ridge)
 *   strictly on detected receptors (never fabricating concentrations for censored `<LD` readings).
 * - Audits censored `<LD` receptors for post-fit exceedance contradictions.
 * - Computes global and per-receptor attribution shares, Leave-One-Receptor-Out Jackknife
 *   uncertainty bands (when >= 3 detected receptors), collinearity/identifiability diagnostics,
 *   fit statistics (`residualRmse`, `rSquared`, `massBalanceExplainedPct`), and forensic
 *   `defensibilityGrade`.
 */
export function allocateForensicContaminationSources(
  request: ForensicAllocationRequest,
): ForensicAllocationReport {
  assertValidSources(request.sources);
  assertValidReceptors(request.receptors);

  const hasCustom = request.customTransferMatrix !== undefined;
  const hasTransport = request.transport !== undefined;
  if (!hasCustom && !hasTransport) {
    throw new ForensicAllocationError(
      'ALLOC_MISSING_TRANSFER_MODEL',
      'Provide either customTransferMatrix or transport parameters.',
    );
  }
  if (hasCustom && hasTransport) {
    throw new ForensicAllocationError(
      'ALLOC_AMBIGUOUS_TRANSFER_MODEL',
      'Provide only one of customTransferMatrix or transport (not both).',
    );
  }

  const backgroundConcentration =
    request.backgroundConcentration ?? request.transport?.backgroundConcentration ?? 0;
  if (!Number.isFinite(backgroundConcentration) || backgroundConcentration < 0) {
    throw new ForensicAllocationError(
      'ALLOC_INVALID_OBSERVATION',
      `backgroundConcentration (${String(backgroundConcentration)}) must be finite and >= 0.`,
    );
  }

  const ridgeLambda = request.ridgeLambda ?? 0;
  if (!Number.isFinite(ridgeLambda) || ridgeLambda < 0) {
    throw new ForensicAllocationError(
      'NNLS_INVALID_RIDGE_LAMBDA',
      `ridgeLambda (${String(ridgeLambda)}) must be finite and >= 0.`,
    );
  }

  const tolerance = request.tolerance ?? DEFAULT_NNLS_TOLERANCE;
  if (!Number.isFinite(tolerance) || tolerance <= 0) {
    throw new ForensicAllocationError(
      'NNLS_INVALID_TOLERANCE',
      `tolerance (${String(tolerance)}) must be finite and > 0.`,
    );
  }

  const collinearityThreshold =
    request.collinearityCosineThreshold ?? DEFAULT_COLLINEARITY_COSINE_THRESHOLD;
  if (
    !Number.isFinite(collinearityThreshold) ||
    collinearityThreshold <= 0 ||
    collinearityThreshold >= 1
  ) {
    throw new ForensicAllocationError(
      'ALLOC_INVALID_COLLINEARITY_THRESHOLD',
      `collinearityCosineThreshold (${String(collinearityThreshold)}) must be strictly between 0 and 1.`,
    );
  }

  let transferMatrix: readonly (readonly number[])[];
  let transferModelKind: 'advective_dispersive_2d' | 'custom_matrix';

  if (request.customTransferMatrix !== undefined) {
    transferMatrix = normalizeCustomTransferMatrix(
      request.customTransferMatrix,
      request.sources,
      request.receptors,
    );
    transferModelKind = 'custom_matrix';
  } else if (request.transport !== undefined) {
    const built = buildAdvectiveTransferMatrix(
      request.sources,
      request.receptors,
      request.transport,
    );
    transferMatrix = built.matrix;
    transferModelKind = 'advective_dispersive_2d';
  } else {
    throw new ForensicAllocationError(
      'ALLOC_MISSING_TRANSFER_MODEL',
      'Provide either customTransferMatrix or transport parameters.',
    );
  }

  const nSources = request.sources.length;
  const nReceptors = request.receptors.length;

  // Partition receptors into detected (quantitative) vs censored (<LD).
  const detectedIndices: number[] = [];
  const censoredIndices: number[] = [];
  for (let i = 0; i < nReceptors; i += 1) {
    const rec = request.receptors[i];
    if (!rec) continue;
    if (rec.isBelowDetectionLimit === true) {
      censoredIndices.push(i);
    } else {
      detectedIndices.push(i);
    }
  }

  // Build weighted detected linear system (never fabricating values for censored <LD readings).
  const weightedDetectedA: number[][] = [];
  const weightedDetectedY: number[] = [];
  for (let d = 0; d < detectedIndices.length; d += 1) {
    const recIdx = detectedIndices[d] ?? 0;
    const rec = request.receptors[recIdx];
    const rowA = transferMatrix[recIdx];
    if (!rec || !rowA) continue;
    const sqrtW = Math.sqrt(rec.weight ?? 1);
    const weightedRow = new Array<number>(nSources);
    for (let j = 0; j < nSources; j += 1) {
      weightedRow[j] = (rowA[j] ?? 0) * sqrtW;
    }
    weightedDetectedA.push(weightedRow);
    weightedDetectedY.push((rec.observedConcentration - backgroundConcentration) * sqrtW);
  }

  // Prepare per-source upper bounds (inactive sources pinned to 0).
  let hasAnyUpperBound = false;
  const upperBounds: (number | undefined)[] = new Array<number | undefined>(nSources);
  for (let j = 0; j < nSources; j += 1) {
    const src = request.sources[j];
    if (!src) continue;
    if (src.active === false) {
      upperBounds[j] = 0;
      hasAnyUpperBound = true;
    } else if (src.upperReleaseBound !== undefined) {
      upperBounds[j] = src.upperReleaseBound;
      hasAnyUpperBound = true;
    }
  }

  const nnlsOptions: NnlsOptions = {
    ridgeLambda,
    tolerance,
    ...(request.maxIterations !== undefined ? { maxIterations: request.maxIterations } : {}),
    ...(hasAnyUpperBound ? { upperBounds } : {}),
  };

  let nnlsResult: NnlsSolveResult;
  if (detectedIndices.length > 0) {
    nnlsResult = solveNonNegativeLeastSquares(
      weightedDetectedA,
      weightedDetectedY,
      nnlsOptions,
    );
  } else {
    // All receptors are censored <LD: strictly zero release estimates, never fabricated.
    nnlsResult = {
      solution: new Array<number>(nSources).fill(0),
      residualVector: [],
      residualNorm2: 0,
      objectiveValue: 0,
      gradient: new Array<number>(nSources).fill(0),
      activeZeroIndices: Array.from({ length: nSources }, (_, idx) => idx),
      passivePositiveIndices: [],
      activeUpperIndices: [],
      iterations: 0,
      converged: true,
      ridgeLambda,
      kktCertificate: {
        verified: true,
        maxPrimalViolation: 0,
        maxDualViolation: 0,
        maxComplementarityGap: 0,
        tolerance,
        dualToleranceEffective: tolerance,
        complementarityToleranceEffective: tolerance,
      },
    };
  }

  const solution = nnlsResult.solution;

  // Compute global attributable loads across detected receptors.
  const computeSharesOnDetectedNetwork = (
    sol: readonly number[],
  ): { loads: number[]; totalLoad: number; sharesPct: number[] } => {
    const loads = new Array<number>(nSources).fill(0);
    let totalLoad = 0;
    for (let j = 0; j < nSources; j += 1) {
      const sj = sol[j] ?? 0;
      let sumLoad = 0;
      for (let d = 0; d < detectedIndices.length; d += 1) {
        const recIdx = detectedIndices[d] ?? 0;
        sumLoad += (transferMatrix[recIdx]?.[j] ?? 0) * sj;
      }
      loads[j] = sumLoad;
      totalLoad += sumLoad;
    }
    const sharesPct = new Array<number>(nSources).fill(0);
    if (totalLoad > ZERO_GUARD) {
      for (let j = 0; j < nSources; j += 1) {
        sharesPct[j] = ((loads[j] ?? 0) / totalLoad) * 100;
      }
    }
    return { loads, totalLoad, sharesPct };
  };

  const pointAttribution = computeSharesOnDetectedNetwork(solution);
  const totalStrength = solution.reduce((acc, v) => acc + v, 0);

  // Leave-One-Receptor-Out Jackknife sensitivity bands (when >= 3 detected receptors).
  const foldSharesBySource: number[][] = Array.from({ length: nSources }, () => []);
  const mDetected = detectedIndices.length;
  const jackknifeComputed = mDetected >= 3;

  if (jackknifeComputed) {
    for (let omitIdx = 0; omitIdx < mDetected; omitIdx += 1) {
      const subA: (readonly number[])[] = [];
      const subY: number[] = [];
      for (let r = 0; r < mDetected; r += 1) {
        if (r === omitIdx) continue;
        const row = weightedDetectedA[r];
        const yVal = weightedDetectedY[r];
        if (row !== undefined && yVal !== undefined) {
          subA.push(row);
          subY.push(yVal);
        }
      }
      const foldSolve = solveNonNegativeLeastSquares(subA, subY, nnlsOptions);
      const foldAttr = computeSharesOnDetectedNetwork(foldSolve.solution);
      for (let j = 0; j < nSources; j += 1) {
        foldSharesBySource[j]?.push(foldAttr.sharesPct[j] ?? 0);
      }
    }
  }

  let maxJackknifeStdErrPct = 0;
  const allocations: SourceAllocationEntry[] = [];

  for (let j = 0; j < nSources; j += 1) {
    const src = request.sources[j];
    if (!src) continue;
    const estStrength = solution[j] ?? 0;
    const sharePct = pointAttribution.sharesPct[j] ?? 0;
    const attributableLoadSum = pointAttribution.loads[j] ?? 0;
    const releaseStrengthSharePct =
      totalStrength > ZERO_GUARD ? (estStrength / totalStrength) * 100 : 0;

    const folds = foldSharesBySource[j] ?? [];
    let minSharePct: number | null = null;
    let maxSharePct: number | null = null;
    let jackknifeStdErrPct: number | null = null;
    let jackknifeMeanSharePct: number | null = null;

    if (jackknifeComputed && folds.length === mDetected) {
      let minVal = sharePct;
      let maxVal = sharePct;
      let sumFolds = 0;
      for (let f = 0; f < folds.length; f += 1) {
        const val = folds[f] ?? 0;
        sumFolds += val;
        if (val < minVal) minVal = val;
        if (val > maxVal) maxVal = val;
      }
      const meanFolds = sumFolds / folds.length;
      let sqDevSum = 0;
      for (let f = 0; f < folds.length; f += 1) {
        const diff = (folds[f] ?? 0) - meanFolds;
        sqDevSum += diff * diff;
      }
      const stdErr = Math.sqrt(((folds.length - 1) / folds.length) * sqDevSum);
      if (stdErr > maxJackknifeStdErrPct) {
        maxJackknifeStdErrPct = stdErr;
      }
      minSharePct = minVal;
      maxSharePct = maxVal;
      jackknifeMeanSharePct = meanFolds;
      jackknifeStdErrPct = stdErr;
    }

    const hitUpperBound =
      src.active !== false &&
      src.upperReleaseBound !== undefined &&
      src.upperReleaseBound - estStrength <= Math.max(ZERO_GUARD, tolerance);

    allocations.push({
      sourceId: src.id,
      sourceName: src.name,
      active: src.active !== false,
      estimatedReleaseStrength: estStrength,
      releaseStrengthSharePct,
      attributableLoadSum,
      sharePct,
      minSharePct,
      maxSharePct,
      jackknifeStdErrPct,
      jackknifeMeanSharePct,
      leaveOneOutSharesPct: folds,
      hitUpperBound,
    });
  }

  const jackknifeSummary: JackknifeSensitivitySummary = jackknifeComputed
    ? {
        computed: true,
        detectedReceptorCount: mDetected,
        foldCount: mDetected,
        maxStdErrPct: maxJackknifeStdErrPct,
      }
    : {
        computed: false,
        detectedReceptorCount: mDetected,
        foldCount: 0,
        maxStdErrPct: 0,
        reasonIfSkipped:
          'At least 3 detected receptors are required for Leave-One-Receptor-Out Jackknife sensitivity bands.',
      };

  // Receptor-level breakdowns, goodness-of-fit, and censored <LD post-fit exceedance audit.
  const receptorBreakdowns: ReceptorAllocationBreakdown[] = [];
  const censoredExceedanceViolations: CensoredExceedanceViolation[] = [];

  let ssResDetected = 0;
  let obsSumDetected = 0;
  let excessObsSumDetected = 0;
  let predAttributableSumDetected = 0;

  for (let d = 0; d < detectedIndices.length; d += 1) {
    const recIdx = detectedIndices[d] ?? 0;
    const rec = request.receptors[recIdx];
    if (!rec) continue;
    obsSumDetected += rec.observedConcentration;
  }
  const meanObsDetected = mDetected > 0 ? obsSumDetected / mDetected : 0;
  let ssTotDetected = 0;

  for (let i = 0; i < nReceptors; i += 1) {
    const rec = request.receptors[i];
    const rowA = transferMatrix[i];
    if (!rec || !rowA) continue;

    let attributableConc = 0;
    const rawContribs = new Array<number>(nSources).fill(0);
    for (let j = 0; j < nSources; j += 1) {
      const contrib = (rowA[j] ?? 0) * (solution[j] ?? 0);
      rawContribs[j] = contrib;
      attributableConc += contrib;
    }

    const predictedConcentration = backgroundConcentration + attributableConc;
    const contributions: ReceptorSourceContribution[] = [];
    for (let j = 0; j < nSources; j += 1) {
      const src = request.sources[j];
      if (!src) continue;
      const contrib = rawContribs[j] ?? 0;
      contributions.push({
        sourceId: src.id,
        sourceName: src.name,
        transferCoefficient: rowA[j] ?? 0,
        predictedConcentration: contrib,
        shareOfAttributablePct:
          attributableConc > ZERO_GUARD ? (contrib / attributableConc) * 100 : 0,
      });
    }

    const isCensored = rec.isBelowDetectionLimit === true;
    const effectiveDetectionLimit = isCensored
      ? (rec.detectionLimit ?? rec.observedConcentration)
      : (rec.detectionLimit ?? null);

    let exceedsDetectionLimit = false;
    let residual: number | null = null;

    if (isCensored && effectiveDetectionLimit !== null) {
      const exceedanceTol = Math.max(1e-9, tolerance);
      if (predictedConcentration > effectiveDetectionLimit + exceedanceTol) {
        exceedsDetectionLimit = true;
        const exceedanceAmount = predictedConcentration - effectiveDetectionLimit;
        const exceedanceRatio =
          effectiveDetectionLimit > ZERO_GUARD
            ? predictedConcentration / effectiveDetectionLimit
            : Number.POSITIVE_INFINITY;
        censoredExceedanceViolations.push({
          receptorId: rec.id,
          detectionLimit: effectiveDetectionLimit,
          predictedConcentration,
          exceedanceAmount,
          exceedanceRatio,
          message: `Censored non-detect (<LD) violation at receptor '${rec.id}': predicted concentration (${predictedConcentration.toFixed(4)}) exceeds detection limit (${effectiveDetectionLimit.toFixed(4)}).`,
        });
      }
    } else {
      residual = rec.observedConcentration - predictedConcentration;
      ssResDetected += residual * residual;
      const dev = rec.observedConcentration - meanObsDetected;
      ssTotDetected += dev * dev;
      excessObsSumDetected += Math.max(0, rec.observedConcentration - backgroundConcentration);
      predAttributableSumDetected += attributableConc;
    }

    receptorBreakdowns.push({
      receptorId: rec.id,
      x: rec.x,
      y: rec.y,
      isBelowDetectionLimit: isCensored,
      detectionLimit: effectiveDetectionLimit,
      observedConcentration: rec.observedConcentration,
      backgroundConcentration,
      predictedConcentration,
      attributableConcentration: attributableConc,
      residual,
      weight: rec.weight ?? 1,
      exceedsDetectionLimit,
      contributions,
    });
  }

  const residualRmse = mDetected > 0 ? Math.sqrt(ssResDetected / mDetected) : 0;

  let rSquared = 0;
  if (mDetected > 0) {
    if (ssTotDetected <= ZERO_GUARD) {
      rSquared = ssResDetected <= 1e-12 ? 1 : 0;
    } else {
      rSquared = 1 - ssResDetected / ssTotDetected;
    }
  }

  let massBalanceExplainedPct = 0;
  if (excessObsSumDetected > ZERO_GUARD) {
    massBalanceExplainedPct = (predAttributableSumDetected / excessObsSumDetected) * 100;
  } else if (predAttributableSumDetected <= ZERO_GUARD) {
    massBalanceExplainedPct = mDetected > 0 ? 100 : 0;
  }

  // Collinearity and identifiability diagnostics on the weighted detected transfer matrix.
  const collinearityDiagnostics = computeCollinearityDiagnostics(
    request.sources,
    weightedDetectedA,
    collinearityThreshold,
  );

  // Forensic defensibility grading & audit warnings.
  const auditWarnings: string[] = [...collinearityDiagnostics.warnings];
  for (let v = 0; v < censoredExceedanceViolations.length; v += 1) {
    const violation = censoredExceedanceViolations[v];
    if (violation) {
      auditWarnings.push(violation.message);
    }
  }
  if (!nnlsResult.kktCertificate.verified) {
    auditWarnings.push(
      `KKT optimality verification failed (primal=${nnlsResult.kktCertificate.maxPrimalViolation.toExponential(2)}, dual=${nnlsResult.kktCertificate.maxDualViolation.toExponential(2)}, comp=${nnlsResult.kktCertificate.maxComplementarityGap.toExponential(2)}).`,
    );
  }

  const defensibilityReasons: string[] = [];
  let defensibilityGrade: ForensicDefensibilityGrade;

  const severeFitFailure = mDetected > 0 && rSquared < 0.6;
  const severeMassBalanceFailure =
    mDetected > 0 && (massBalanceExplainedPct < 60 || massBalanceExplainedPct > 140);

  if (
    !nnlsResult.kktCertificate.verified ||
    collinearityDiagnostics.collinearPairDetected ||
    collinearityDiagnostics.isUnderdetermined ||
    severeFitFailure ||
    severeMassBalanceFailure
  ) {
    defensibilityGrade = 'LOW_COLLINEAR_OR_UNDERDETERMINED';
    if (!nnlsResult.kktCertificate.verified) {
      defensibilityReasons.push('NNLS KKT optimality conditions were not satisfied within tolerance.');
    }
    if (collinearityDiagnostics.collinearPairDetected) {
      defensibilityReasons.push(
        `Collinear active source pair detected (max cosine = ${collinearityDiagnostics.maxCosineSimilarity.toFixed(4)} >= ${collinearityThreshold.toFixed(2)}).`,
      );
    }
    if (collinearityDiagnostics.isUnderdetermined) {
      defensibilityReasons.push(
        `Underdetermined network: ${mDetected} detected receptor(s) vs ${collinearityDiagnostics.observableSourceCount} observable active source(s).`,
      );
    }
    if (severeFitFailure) {
      defensibilityReasons.push(
        `Low coefficient of determination (R^2 = ${rSquared.toFixed(4)} < 0.60).`,
      );
    }
    if (severeMassBalanceFailure) {
      defensibilityReasons.push(
        `Mass balance explained (${massBalanceExplainedPct.toFixed(1)}%) outside acceptable [60%, 140%] range.`,
      );
    }
  } else {
    const overdeterminedWithJackknife =
      mDetected >= Math.max(collinearityDiagnostics.observableSourceCount + 1, 3);
    const strongFit = rSquared >= 0.9;
    const tightMassBalance =
      massBalanceExplainedPct >= 85 && massBalanceExplainedPct <= 115;
    const noCensoredViolations = censoredExceedanceViolations.length === 0;
    const cleanSeparation =
      collinearityDiagnostics.maxCosineSimilarity < Math.min(0.9, collinearityThreshold);
    const stableJackknife = maxJackknifeStdErrPct <= 15;

    if (
      overdeterminedWithJackknife &&
      strongFit &&
      tightMassBalance &&
      noCensoredViolations &&
      cleanSeparation &&
      stableJackknife
    ) {
      defensibilityGrade = 'HIGH';
      defensibilityReasons.push(
        `Overdetermined network (${mDetected} detected receptors for ${collinearityDiagnostics.observableSourceCount} observable sources), KKT-verified optimum, R^2 = ${rSquared.toFixed(4)}, mass balance = ${massBalanceExplainedPct.toFixed(1)}%, zero <LD contradictions, and well-separated source signatures (max cosine = ${collinearityDiagnostics.maxCosineSimilarity.toFixed(4)}).`,
      );
    } else {
      defensibilityGrade = 'MODERATE';
      if (!overdeterminedWithJackknife) {
        defensibilityReasons.push(
          `Limited receptor redundancy (${mDetected} detected receptor(s) for ${collinearityDiagnostics.observableSourceCount} observable source(s)).`,
        );
      }
      if (!strongFit) {
        defensibilityReasons.push(`Moderate fit quality (R^2 = ${rSquared.toFixed(4)} < 0.90).`);
      }
      if (!tightMassBalance) {
        defensibilityReasons.push(
          `Mass balance explained (${massBalanceExplainedPct.toFixed(1)}%) outside high-precision [85%, 115%] band.`,
        );
      }
      if (!noCensoredViolations) {
        defensibilityReasons.push(
          `${censoredExceedanceViolations.length} censored (<LD) receptor(s) exceeded by forward plume predictions.`,
        );
      }
      if (!cleanSeparation) {
        defensibilityReasons.push(
          `Elevated inter-source signature similarity (max cosine = ${collinearityDiagnostics.maxCosineSimilarity.toFixed(4)}).`,
        );
      }
      if (!stableJackknife) {
        defensibilityReasons.push(
          `Elevated Jackknife leave-one-receptor-out sensitivity (max SE = ${maxJackknifeStdErrPct.toFixed(2)}%).`,
        );
      }
    }
  }

  return {
    schemaVersion: INVERSE_SOURCE_ALLOCATION_SCHEMA_VERSION,
    transferModelKind,
    transferMatrix,
    backgroundConcentration,
    ridgeLambda,
    detectedReceptorCount: mDetected,
    censoredReceptorCount: censoredIndices.length,
    totalAttributableLoad: pointAttribution.totalLoad,
    allocations,
    receptorBreakdowns,
    kktCertificate: nnlsResult.kktCertificate,
    nnlsSummary: {
      iterations: nnlsResult.iterations,
      converged: nnlsResult.converged,
      residualNorm2: nnlsResult.residualNorm2,
      objectiveValue: nnlsResult.objectiveValue,
    },
    jackknifeSummary,
    collinearityDiagnostics,
    censoredExceedanceViolations,
    residualRmse,
    rSquared,
    massBalanceExplainedPct,
    defensibilityGrade,
    defensibilityReasons,
    auditWarnings,
  };
}
