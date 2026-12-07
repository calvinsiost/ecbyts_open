// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-052).

import type { TransportFieldLayerSpec } from '../contracts/types.ts';

export const OPTIMAL_SAMPLING_MESH_SOLVER_ID = 'AT-052-EXACT-SAMPLING-MESH' as const;
export const OPTIMAL_SAMPLING_MESH_SCHEMA_VERSION = 'ecbt.optimal-sampling-mesh/1.0.0' as const;
export const DEFAULT_MAX_BRANCH_AND_BOUND_NODES = 250_000;

const OBJECTIVE_EPS = 1e-11;
const COST_EPS = 1e-9;

export interface AnisotropicMahalanobisTransportSpec {
  readonly azimuthDeg: number;
  readonly dipDeg: number;
  readonly longitudinalAlphaM: number;
  readonly transverseHorizontalAlphaM: number;
  readonly transverseVerticalAlphaM: number;
  readonly advectionVelocityMDay?: number;
}

export interface SpatialWellPoint {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly z?: number;
  readonly depthM?: number;
}

export interface CandidateBoreholeSite {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly z?: number;
  readonly drillingCostBrl: number;
  readonly accessible: boolean;
  readonly zoneId?: string;
}

export interface SpatialGridCell {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly z?: number;
  readonly priorVariance: number;
  readonly isShadowCell: boolean;
  readonly regulatoryPriorityWeight?: number;
}

export interface SamplingMeshOptimizationRequest {
  readonly existingWells: readonly SpatialWellPoint[];
  readonly candidateSites: readonly CandidateBoreholeSite[];
  readonly gridCells: readonly SpatialGridCell[];
  readonly correlationRangeM: number;
  readonly shadowCoverageRadiusM: number;
  readonly maxBoreholes: number;
  readonly maxBudgetBrl?: number;
  readonly minShadowReductionFraction?: number;
  readonly minSpacingBetweenNewWellsM?: number;
  readonly maxBranchAndBoundNodes?: number;
  readonly anisotropicTransport?: AnisotropicMahalanobisTransportSpec;
}

export interface BaselineCellDiagnostic {
  readonly cellId: string;
  readonly priorVariance: number;
  readonly regulatoryPriorityWeight: number;
  readonly nearestExistingWellDistanceM: number | null;
  readonly baselineCorrelationSupport: number;
  readonly baselineResidualVariance: number;
  readonly isInitiallyShadowed: boolean;
}

export interface BaselineMeshDiagnostics {
  readonly totalCells: number;
  readonly existingWellCount: number;
  readonly correlationRangeM: number;
  readonly shadowCoverageRadiusM: number;
  readonly meanPriorVariance: number;
  readonly meanResidualVariance: number;
  readonly totalWeightedResidualVariance: number;
  readonly initialShadowCells: number;
  readonly initialShadowFraction: number;
  readonly initialShadowCellIds: readonly string[];
  readonly cellDiagnostics: readonly BaselineCellDiagnostic[];
}

export interface SelectedCandidateAssessment {
  readonly site: CandidateBoreholeSite;
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly drillingCostBrl: number;
  readonly zoneId?: string;
  readonly coveredShadowCellIds: readonly string[];
  readonly standaloneObjectiveScore: number;
}

export interface OptimalityCertificate {
  readonly isGlobalOptimum: boolean;
  readonly upperBoundValue: number;
  readonly bestObjectiveValue: number;
  readonly gapRatio: number;
  readonly nodesExplored: number;
  readonly prunedByBoundCount: number;
  readonly prunedByFeasibilityCount: number;
  readonly searchExhausted: boolean;
}

export interface GreedyComparisonSummary {
  readonly exactObjectiveScore: number;
  readonly greedyObjectiveScore: number;
  readonly greedyFeasible: boolean;
  readonly greedySelectedIds: readonly string[];
  readonly greedyTotalCostBrl: number;
  readonly gainOverGreedyAbs: number;
  readonly gainOverGreedyPct: number;
  readonly exactEliminatedShadowCells: number;
  readonly greedyEliminatedShadowCells: number;
  readonly exactUncertaintyReductionPct: number;
  readonly greedyUncertaintyReductionPct: number;
}

export interface LpDecisionVariableSummary {
  readonly symbol: string;
  readonly domain: 'binary' | 'continuous_0_1';
  readonly description: string;
  readonly referenceId: string;
}

export type LpConstraintKind =
  | 'cardinality_limit'
  | 'budget_limit'
  | 'minimum_spacing_conflict'
  | 'shadow_coverage_linking'
  | 'minimum_shadow_reduction'
  | 'variance_assignment_linking';

export interface LpConstraintSummary {
  readonly id: string;
  readonly kind: LpConstraintKind;
  readonly expression: string;
  readonly count: number;
}

export interface LpFormulationSummary {
  readonly modelClass: 'MILP-FacilityLocation-MaxCoverage';
  readonly objectiveSense: 'MAXIMIZE';
  readonly objectiveExpression: string;
  readonly binarySelectionVariableCount: number;
  readonly binaryShadowVariableCount: number;
  readonly assignmentVariableCount: number;
  readonly excludedInaccessibleCount: number;
  readonly spacingConflictPairCount: number;
  readonly totalConstraintCount: number;
  readonly selectionVariables: readonly LpDecisionVariableSummary[];
  readonly shadowVariables: readonly LpDecisionVariableSummary[];
  readonly constraints: readonly LpConstraintSummary[];
}

export type InfeasibilityReasonCode =
  | 'EMPTY_GRID_CELLS'
  | 'NO_ACCESSIBLE_CANDIDATES'
  | 'BUDGET_INSUFFICIENT_FOR_SHADOW_TARGET'
  | 'SPACING_CONFLICT_BLOCKS_SHADOW_TARGET'
  | 'BOREHOLE_LIMIT_INSUFFICIENT_FOR_SHADOW_TARGET'
  | 'SHADOW_TARGET_UNREACHABLE_BY_CANDIDATES'
  | 'COMBINED_CONSTRAINTS_INFEASIBLE';

export interface InfeasibilityDiagnostics {
  readonly reasonCode: InfeasibilityReasonCode;
  readonly requiredShadowEliminations: number;
  readonly maxReachableShadowEliminationsUnconstrained: number;
  readonly maxReachableShadowEliminationsWithinBudget: number;
  readonly messagePtBr: string;
  readonly messageEnUs: string;
}

export interface GreedySamplingBaselineResult {
  readonly status: 'FEASIBLE' | 'INFEASIBLE';
  readonly feasible: boolean;
  readonly selectedCandidates: readonly SelectedCandidateAssessment[];
  readonly selectedCandidateIds: readonly string[];
  readonly totalCostBrl: number;
  readonly objectiveScore: number;
  readonly initialShadowCells: number;
  readonly postShadowCells: number;
  readonly eliminatedShadowCells: number;
  readonly initialShadowFraction: number;
  readonly postShadowFraction: number;
  readonly shadowReductionFraction: number;
  readonly baselineMeanResidualVariance: number;
  readonly postMeanResidualVariance: number;
  readonly uncertaintyReductionPct: number;
  readonly infeasibilityReason?: string;
}

export interface SamplingMeshOptimizationResult {
  readonly solverId: typeof OPTIMAL_SAMPLING_MESH_SOLVER_ID;
  readonly schemaVersion: typeof OPTIMAL_SAMPLING_MESH_SCHEMA_VERSION;
  readonly status: 'OPTIMAL' | 'INFEASIBLE';
  readonly selectedCandidates: readonly SelectedCandidateAssessment[];
  readonly selectedCandidateIds: readonly string[];
  readonly totalCostBrl: number;
  readonly objectiveScore: number;
  readonly initialShadowCells: number;
  readonly postShadowCells: number;
  readonly eliminatedShadowCells: number;
  readonly initialShadowFraction: number;
  readonly postShadowFraction: number;
  readonly shadowReductionFraction: number;
  readonly baselineMeanResidualVariance: number;
  readonly postMeanResidualVariance: number;
  readonly uncertaintyReductionPct: number;
  readonly accessibleCandidateCount: number;
  readonly excludedInaccessibleCandidateIds: readonly string[];
  readonly optimalityCertificate: OptimalityCertificate;
  readonly greedyComparison: GreedyComparisonSummary;
  readonly lpFormulationSummary: LpFormulationSummary;
  readonly infeasibilityDiagnostics: InfeasibilityDiagnostics | null;
}

interface PreparedOptimizationModel {
  readonly baseline: BaselineMeshDiagnostics;
  readonly accessibleSites: readonly CandidateBoreholeSite[];
  readonly excludedInaccessibleCandidateIds: readonly string[];
  readonly cellCount: number;
  readonly shadowCellCount: number;
  readonly shadowCellIndices: readonly number[];
  readonly cellWeights: Float64Array;
  readonly baselineResidualVariances: Float64Array;
  readonly costs: Float64Array;
  readonly combinedContrib: readonly Float64Array[];
  readonly varianceContrib: readonly Float64Array[];
  readonly shadowMask: readonly Uint8Array[];
  readonly coveredShadowCellIdsByCandidate: readonly (readonly string[])[];
  readonly standaloneObjectiveByCandidate: Float64Array;
  readonly conflictMatrix: Uint8Array;
  readonly spacingConflictPairCount: number;
  readonly requiredShadowEliminations: number;
  readonly maxNodes: number;
}

interface IncumbentSolution {
  readonly indices: readonly number[];
  readonly score: number;
  readonly shadowElim: number;
  readonly weightedVarianceReduction: number;
  readonly totalCostBrl: number;
}

interface CandidateMarginalStats {
  readonly idx: number;
  readonly marginalGain: number;
  readonly marginalShadow: number;
  readonly cost: number;
}

function compareStringsLex(a: string, b: string): number {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function cleanCurrencyCost(rawCost: number, maxBudgetBrl: number | undefined): number {
  const rounded = normalizeZero(Number(rawCost.toFixed(6)));
  if (maxBudgetBrl !== undefined && rounded > maxBudgetBrl && rawCost <= maxBudgetBrl) {
    return normalizeZero(rawCost);
  }
  return rounded;
}

function distance2D(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x1 - x2, y1 - y2);
}

interface PrecomputedMahalanobisKernel {
  readonly eLx: number;
  readonly eLy: number;
  readonly eLz: number;
  readonly eTHx: number;
  readonly eTHy: number;
  readonly eTVx: number;
  readonly eTVy: number;
  readonly eTVz: number;
  readonly lambdaLDown: number;
  readonly lambdaLUp: number;
  readonly lambdaTH: number;
  readonly lambdaTV: number;
}

function clampScalar(val: number, minVal: number, maxVal: number): number {
  return Math.min(maxVal, Math.max(minVal, val));
}

function assertValidAnisotropicTransport(
  spec: AnisotropicMahalanobisTransportSpec | undefined,
): void {
  if (spec === undefined) return;
  if (!Number.isFinite(spec.azimuthDeg) || !Number.isFinite(spec.dipDeg)) {
    throw new RangeError(
      '[OPTIMAL-SAMPLING-MESH][INVALID_ANISOTROPIC_ORIENTATION] azimuthDeg and dipDeg must be finite numbers.',
    );
  }
  if (
    !Number.isFinite(spec.longitudinalAlphaM) ||
    spec.longitudinalAlphaM <= 0 ||
    !Number.isFinite(spec.transverseHorizontalAlphaM) ||
    spec.transverseHorizontalAlphaM <= 0 ||
    !Number.isFinite(spec.transverseVerticalAlphaM) ||
    spec.transverseVerticalAlphaM <= 0
  ) {
    throw new RangeError(
      '[OPTIMAL-SAMPLING-MESH][INVALID_DISPERSIVITY] longitudinalAlphaM, transverseHorizontalAlphaM, and transverseVerticalAlphaM must be finite and > 0.',
    );
  }
  if (
    spec.advectionVelocityMDay !== undefined &&
    (!Number.isFinite(spec.advectionVelocityMDay) || spec.advectionVelocityMDay < 0)
  ) {
    throw new RangeError(
      '[OPTIMAL-SAMPLING-MESH][INVALID_ADVECTION_VELOCITY] advectionVelocityMDay must be finite and >= 0.',
    );
  }
}

function buildPrecomputedMahalanobisKernel(
  spec: AnisotropicMahalanobisTransportSpec,
): PrecomputedMahalanobisKernel {
  const theta = (((spec.azimuthDeg % 360) + 360) % 360) * (Math.PI / 180);
  const delta = clampScalar(spec.dipDeg, -90, 90) * (Math.PI / 180);
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const sinD = Math.sin(delta);
  const cosD = Math.cos(delta);

  // Right-handed orthonormal ENU frame (e_L, e_TH, e_TV = e_TH x e_L):
  const eLx = cosD * sinT;
  const eLy = cosD * cosT;
  const eLz = sinD;
  const eTHx = cosT;
  const eTHy = -sinT;
  const eTVx = -sinD * sinT;
  const eTVy = -sinD * cosT;
  const eTVz = cosD;

  const alphaL = spec.longitudinalAlphaM;
  const alphaTH = spec.transverseHorizontalAlphaM;
  const alphaTV = spec.transverseVerticalAlphaM;
  const alphaRef = Math.sqrt(alphaL * alphaTH);

  const lambdaL = clampScalar(Math.sqrt(alphaL / alphaRef), 0.5, 4.0);
  const lambdaTH = clampScalar(Math.sqrt(alphaTH / alphaRef), 0.25, 2.0);
  const lambdaTV = clampScalar(Math.sqrt(alphaTV / alphaRef), 0.1, 2.0);

  const vAdv = Math.max(0, spec.advectionVelocityMDay ?? 0);
  const gammaDown = 1 + 0.25 * Math.tanh(vAdv / 0.5);
  const gammaUp = 1 / gammaDown;

  return {
    eLx,
    eLy,
    eLz,
    eTHx,
    eTHy,
    eTVx,
    eTVy,
    eTVz,
    lambdaLDown: lambdaL * gammaDown,
    lambdaLUp: lambdaL * gammaUp,
    lambdaTH,
    lambdaTV,
  };
}

function mahalanobisTransportDistance(
  kernel: PrecomputedMahalanobisKernel,
  wellX: number,
  wellY: number,
  wellZ: number,
  cellX: number,
  cellY: number,
  cellZ: number,
): number {
  const dx = cellX - wellX;
  const dy = cellY - wellY;
  const dz = cellZ - wellZ;

  const xiL = dx * kernel.eLx + dy * kernel.eLy + dz * kernel.eLz;
  const xiTH = dx * kernel.eTHx + dy * kernel.eTHy;
  const xiTV = dx * kernel.eTVx + dy * kernel.eTVy + dz * kernel.eTVz;

  const effLambdaL = xiL >= 0 ? kernel.lambdaLDown : kernel.lambdaLUp;
  return Math.hypot(xiL / effLambdaL, xiTH / kernel.lambdaTH, xiTV / kernel.lambdaTV);
}

export function deriveAnisotropicKernelFromTransportLayer(
  layer: TransportFieldLayerSpec,
): AnisotropicMahalanobisTransportSpec {
  const rawMag = Number.isFinite(layer.preferential.referenceMagnitude)
    ? Math.max(0, layer.preferential.referenceMagnitude)
    : 0;
  const u = layer.preferential.unit.trim().toLowerCase();
  let advectionVelocityMDay = rawMag;
  if (u === 'm/s') {
    advectionVelocityMDay = rawMag * 86400;
  } else if (u === 'cm/s') {
    advectionVelocityMDay = rawMag * 864;
  } else if (u === 'm/min') {
    advectionVelocityMDay = rawMag * 1440;
  } else if (u === 'm/ano' || u === 'm/yr') {
    advectionVelocityMDay = rawMag / 365.25;
  } else if (u === 'mm/ano' || u === 'mm/yr') {
    advectionVelocityMDay = rawMag / (1000 * 365.25);
  } else if (u.startsWith('db')) {
    advectionVelocityMDay = 0;
  }

  return Object.freeze({
    azimuthDeg: layer.preferential.azimuthDeg,
    dipDeg: layer.preferential.dipDeg,
    longitudinalAlphaM: Math.max(0.05, layer.dispersivity.longitudinalAlphaM),
    transverseHorizontalAlphaM: Math.max(0.02, layer.dispersivity.transverseHorizontalAlphaM),
    transverseVerticalAlphaM: Math.max(0.01, layer.dispersivity.transverseVerticalAlphaM),
    advectionVelocityMDay,
  });
}

function assertValidBaselineInputs(
  existingWells: readonly SpatialWellPoint[],
  gridCells: readonly SpatialGridCell[],
  correlationRangeM: number,
  shadowCoverageRadiusM: number,
): void {
  if (!Number.isFinite(correlationRangeM) || correlationRangeM <= 0) {
    throw new RangeError(
      `[OPTIMAL-SAMPLING-MESH][INVALID_CORRELATION_RANGE] correlationRangeM must be a finite number > 0, received ${String(correlationRangeM)}.`,
    );
  }
  if (!Number.isFinite(shadowCoverageRadiusM) || shadowCoverageRadiusM <= 0) {
    throw new RangeError(
      `[OPTIMAL-SAMPLING-MESH][INVALID_SHADOW_RADIUS] shadowCoverageRadiusM must be a finite number > 0, received ${String(shadowCoverageRadiusM)}.`,
    );
  }

  for (let i = 0; i < existingWells.length; i += 1) {
    const well = existingWells[i];
    if (well === undefined) {
      continue;
    }
    if (typeof well.id !== 'string' || well.id.trim().length === 0) {
      throw new RangeError(
        `[OPTIMAL-SAMPLING-MESH][INVALID_EXISTING_WELL_ID] existingWells[${i}].id must be a non-empty string.`,
      );
    }
    if (!Number.isFinite(well.x) || !Number.isFinite(well.y)) {
      throw new RangeError(
        `[OPTIMAL-SAMPLING-MESH][INVALID_EXISTING_WELL_COORDS] existingWells[${i}] ("${well.id}") must have finite x and y coordinates.`,
      );
    }
    if (well.depthM !== undefined && (!Number.isFinite(well.depthM) || well.depthM < 0)) {
      throw new RangeError(
        `[OPTIMAL-SAMPLING-MESH][INVALID_EXISTING_WELL_DEPTH] existingWells[${i}] ("${well.id}").depthM must be finite and >= 0.`,
      );
    }
  }

  const seenCellIds = new Set<string>();
  for (let i = 0; i < gridCells.length; i += 1) {
    const cell = gridCells[i];
    if (cell === undefined) {
      continue;
    }
    if (typeof cell.id !== 'string' || cell.id.trim().length === 0) {
      throw new RangeError(
        `[OPTIMAL-SAMPLING-MESH][INVALID_GRID_CELL_ID] gridCells[${i}].id must be a non-empty string.`,
      );
    }
    if (seenCellIds.has(cell.id)) {
      throw new RangeError(
        `[OPTIMAL-SAMPLING-MESH][DUPLICATE_GRID_CELL_ID] Duplicate grid cell id "${cell.id}".`,
      );
    }
    seenCellIds.add(cell.id);

    if (!Number.isFinite(cell.x) || !Number.isFinite(cell.y)) {
      throw new RangeError(
        `[OPTIMAL-SAMPLING-MESH][INVALID_GRID_CELL_COORDS] gridCells[${i}] ("${cell.id}") must have finite x and y coordinates.`,
      );
    }
    if (!Number.isFinite(cell.priorVariance) || cell.priorVariance < 0) {
      throw new RangeError(
        `[OPTIMAL-SAMPLING-MESH][INVALID_PRIOR_VARIANCE] gridCells[${i}] ("${cell.id}").priorVariance must be finite and >= 0.`,
      );
    }
    if (
      cell.regulatoryPriorityWeight !== undefined &&
      (!Number.isFinite(cell.regulatoryPriorityWeight) || cell.regulatoryPriorityWeight <= 0)
    ) {
      throw new RangeError(
        `[OPTIMAL-SAMPLING-MESH][INVALID_PRIORITY_WEIGHT] gridCells[${i}] ("${cell.id}").regulatoryPriorityWeight must be finite and > 0.`,
      );
    }
  }
}

function assertValidRequest(request: SamplingMeshOptimizationRequest): void {
  assertValidBaselineInputs(
    request.existingWells,
    request.gridCells,
    request.correlationRangeM,
    request.shadowCoverageRadiusM,
  );
  assertValidAnisotropicTransport(request.anisotropicTransport);

  if (
    !Number.isFinite(request.maxBoreholes) ||
    !Number.isInteger(request.maxBoreholes) ||
    request.maxBoreholes < 1
  ) {
    throw new RangeError(
      `[OPTIMAL-SAMPLING-MESH][INVALID_MAX_BOREHOLES] maxBoreholes must be a finite integer >= 1, received ${String(request.maxBoreholes)}.`,
    );
  }
  if (
    request.maxBudgetBrl !== undefined &&
    (!Number.isFinite(request.maxBudgetBrl) || request.maxBudgetBrl < 0)
  ) {
    throw new RangeError(
      `[OPTIMAL-SAMPLING-MESH][INVALID_MAX_BUDGET] maxBudgetBrl must be a finite number >= 0, received ${String(request.maxBudgetBrl)}.`,
    );
  }
  if (
    request.minShadowReductionFraction !== undefined &&
    (!Number.isFinite(request.minShadowReductionFraction) ||
      request.minShadowReductionFraction < 0 ||
      request.minShadowReductionFraction > 1)
  ) {
    throw new RangeError(
      `[OPTIMAL-SAMPLING-MESH][INVALID_MIN_SHADOW_REDUCTION] minShadowReductionFraction must be a finite number in [0, 1], received ${String(request.minShadowReductionFraction)}.`,
    );
  }
  if (
    request.minSpacingBetweenNewWellsM !== undefined &&
    (!Number.isFinite(request.minSpacingBetweenNewWellsM) ||
      request.minSpacingBetweenNewWellsM < 0)
  ) {
    throw new RangeError(
      `[OPTIMAL-SAMPLING-MESH][INVALID_MIN_SPACING] minSpacingBetweenNewWellsM must be a finite number >= 0, received ${String(request.minSpacingBetweenNewWellsM)}.`,
    );
  }
  if (
    request.maxBranchAndBoundNodes !== undefined &&
    (!Number.isFinite(request.maxBranchAndBoundNodes) ||
      !Number.isInteger(request.maxBranchAndBoundNodes) ||
      request.maxBranchAndBoundNodes < 1)
  ) {
    throw new RangeError(
      `[OPTIMAL-SAMPLING-MESH][INVALID_MAX_NODES] maxBranchAndBoundNodes must be a finite integer >= 1, received ${String(request.maxBranchAndBoundNodes)}.`,
    );
  }

  const seenCandidateIds = new Set<string>();
  for (let i = 0; i < request.candidateSites.length; i += 1) {
    const site = request.candidateSites[i];
    if (site === undefined) {
      continue;
    }
    if (typeof site.id !== 'string' || site.id.trim().length === 0) {
      throw new RangeError(
        `[OPTIMAL-SAMPLING-MESH][INVALID_CANDIDATE_ID] candidateSites[${i}].id must be a non-empty string.`,
      );
    }
    if (seenCandidateIds.has(site.id)) {
      throw new RangeError(
        `[OPTIMAL-SAMPLING-MESH][DUPLICATE_CANDIDATE_ID] Duplicate candidate site id "${site.id}".`,
      );
    }
    seenCandidateIds.add(site.id);

    if (!Number.isFinite(site.x) || !Number.isFinite(site.y)) {
      throw new RangeError(
        `[OPTIMAL-SAMPLING-MESH][INVALID_CANDIDATE_COORDS] candidateSites[${i}] ("${site.id}") must have finite x and y coordinates.`,
      );
    }
    if (!Number.isFinite(site.drillingCostBrl) || site.drillingCostBrl < 0) {
      throw new RangeError(
        `[OPTIMAL-SAMPLING-MESH][INVALID_CANDIDATE_COST] candidateSites[${i}] ("${site.id}").drillingCostBrl must be finite and >= 0.`,
      );
    }
  }
}

/**
 * Computes baseline spatial uncertainty and Logical Shadow Zone diagnostics
 * (LEAN-AUDITOR-001) prior to drilling any new boreholes.
 */
export function computeBaselineMeshDiagnostics(
  existingWells: readonly SpatialWellPoint[],
  gridCells: readonly SpatialGridCell[],
  correlationRangeM: number,
  shadowCoverageRadiusM: number,
  anisotropicTransport?: AnisotropicMahalanobisTransportSpec,
): BaselineMeshDiagnostics {
  assertValidBaselineInputs(
    existingWells,
    gridCells,
    correlationRangeM,
    shadowCoverageRadiusM,
  );
  assertValidAnisotropicTransport(anisotropicTransport);

  const anisoKernel =
    anisotropicTransport !== undefined
      ? buildPrecomputedMahalanobisKernel(anisotropicTransport)
      : null;

  const totalCells = gridCells.length;
  const cellDiagnostics: BaselineCellDiagnostic[] = [];
  const initialShadowCellIds: string[] = [];

  let sumPriorVariance = 0;
  let sumResidualVariance = 0;
  let totalWeightedResidualVariance = 0;

  for (let i = 0; i < totalCells; i += 1) {
    const cell = gridCells[i];
    if (cell === undefined) {
      continue;
    }
    const weight = cell.regulatoryPriorityWeight ?? 1;
    let nearestDist = Number.POSITIVE_INFINITY;

    for (let w = 0; w < existingWells.length; w += 1) {
      const well = existingWells[w];
      if (well === undefined) {
        continue;
      }
      const d =
        anisoKernel !== null
          ? mahalanobisTransportDistance(
              anisoKernel,
              well.x,
              well.y,
              well.z ?? -(well.depthM ?? 0),
              cell.x,
              cell.y,
              cell.z ?? 0,
            )
          : distance2D(cell.x, cell.y, well.x, well.y);
      if (d < nearestDist) {
        nearestDist = d;
      }
    }

    const hasExistingWell = Number.isFinite(nearestDist);
    const baselineCorrelationSupport = hasExistingWell
      ? Math.exp(-nearestDist / correlationRangeM)
      : 0;
    const baselineResidualVariance = cell.priorVariance * (1 - baselineCorrelationSupport);
    const coveredByExistingWell = hasExistingWell && nearestDist <= shadowCoverageRadiusM;
    const isInitiallyShadowed = cell.isShadowCell && !coveredByExistingWell;

    sumPriorVariance += cell.priorVariance;
    sumResidualVariance += baselineResidualVariance;
    totalWeightedResidualVariance += weight * baselineResidualVariance;

    if (isInitiallyShadowed) {
      initialShadowCellIds.push(cell.id);
    }

    cellDiagnostics.push({
      cellId: cell.id,
      priorVariance: cell.priorVariance,
      regulatoryPriorityWeight: weight,
      nearestExistingWellDistanceM: hasExistingWell ? nearestDist : null,
      baselineCorrelationSupport,
      baselineResidualVariance,
      isInitiallyShadowed,
    });
  }

  const initialShadowCells = initialShadowCellIds.length;
  const initialShadowFraction = totalCells === 0 ? 0 : initialShadowCells / totalCells;
  const meanPriorVariance = totalCells === 0 ? 0 : sumPriorVariance / totalCells;
  const meanResidualVariance = totalCells === 0 ? 0 : sumResidualVariance / totalCells;

  return {
    totalCells,
    existingWellCount: existingWells.length,
    correlationRangeM,
    shadowCoverageRadiusM,
    meanPriorVariance,
    meanResidualVariance,
    totalWeightedResidualVariance,
    initialShadowCells,
    initialShadowFraction,
    initialShadowCellIds,
    cellDiagnostics,
  };
}

function computeRequiredShadowEliminations(
  initialShadowCells: number,
  minShadowReductionFraction: number | undefined,
): number {
  if (
    minShadowReductionFraction === undefined ||
    minShadowReductionFraction <= 0 ||
    initialShadowCells === 0
  ) {
    return 0;
  }

  let required = Math.min(
    initialShadowCells,
    Math.ceil(minShadowReductionFraction * initialShadowCells),
  );
  while (required > 0 && (required - 1) / initialShadowCells >= minShadowReductionFraction) {
    required -= 1;
  }
  while (required < initialShadowCells && required / initialShadowCells < minShadowReductionFraction) {
    required += 1;
  }
  return required;
}

function prepareOptimizationModel(
  request: SamplingMeshOptimizationRequest,
): PreparedOptimizationModel {
  const baseline = computeBaselineMeshDiagnostics(
    request.existingWells,
    request.gridCells,
    request.correlationRangeM,
    request.shadowCoverageRadiusM,
    request.anisotropicTransport,
  );
  const anisoKernel =
    request.anisotropicTransport !== undefined
      ? buildPrecomputedMahalanobisKernel(request.anisotropicTransport)
      : null;

  const accessibleSites: CandidateBoreholeSite[] = [];
  const excludedInaccessibleCandidateIds: string[] = [];

  for (let i = 0; i < request.candidateSites.length; i += 1) {
    const site = request.candidateSites[i];
    if (site === undefined) {
      continue;
    }
    if (site.accessible) {
      accessibleSites.push(site);
    } else {
      excludedInaccessibleCandidateIds.push(site.id);
    }
  }

  accessibleSites.sort((a, b) => compareStringsLex(a.id, b.id));
  excludedInaccessibleCandidateIds.sort(compareStringsLex);

  const cellCount = request.gridCells.length;
  const candCount = accessibleSites.length;
  const cellWeights = new Float64Array(cellCount);
  const baselineResidualVariances = new Float64Array(cellCount);
  const baselineCorrelation = new Float64Array(cellCount);
  const shadowCellIndices: number[] = [];

  let positiveResidualVarSum = 0;
  let positiveResidualVarCount = 0;

  for (let i = 0; i < cellCount; i += 1) {
    const diag = baseline.cellDiagnostics[i];
    if (diag === undefined) {
      continue;
    }
    cellWeights[i] = diag.regulatoryPriorityWeight;
    baselineResidualVariances[i] = diag.baselineResidualVariance;
    baselineCorrelation[i] = diag.baselineCorrelationSupport;
    if (diag.baselineResidualVariance > 0) {
      positiveResidualVarSum += diag.baselineResidualVariance;
      positiveResidualVarCount += 1;
    }
    if (diag.isInitiallyShadowed) {
      shadowCellIndices.push(i);
    }
  }

  const varianceScale =
    positiveResidualVarCount > 0 ? positiveResidualVarSum / positiveResidualVarCount : 1;
  const shadowCellCount = shadowCellIndices.length;

  const shadowPositionByCell = new Int32Array(cellCount);
  shadowPositionByCell.fill(-1);
  for (let s = 0; s < shadowCellCount; s += 1) {
    const cellIdx = shadowCellIndices[s];
    if (cellIdx !== undefined) {
      shadowPositionByCell[cellIdx] = s;
    }
  }

  const shadowElimBonusByCell = new Float64Array(cellCount);
  for (let s = 0; s < shadowCellCount; s += 1) {
    const cellIdx = shadowCellIndices[s];
    if (cellIdx === undefined) {
      continue;
    }
    const baseVar = baselineResidualVariances[cellIdx] ?? 0;
    const weight = cellWeights[cellIdx] ?? 1;
    shadowElimBonusByCell[cellIdx] = weight * Math.max(baseVar, varianceScale);
  }

  const costs = new Float64Array(candCount);
  const combinedContrib: Float64Array[] = [];
  const varianceContrib: Float64Array[] = [];
  const shadowMask: Uint8Array[] = [];
  const coveredShadowCellIdsByCandidate: (readonly string[])[] = [];
  const standaloneObjectiveByCandidate = new Float64Array(candCount);

  for (let j = 0; j < candCount; j += 1) {
    const site = accessibleSites[j];
    if (site === undefined) {
      continue;
    }
    costs[j] = site.drillingCostBrl;

    const combRow = new Float64Array(cellCount);
    const varRow = new Float64Array(cellCount);
    const shRow = new Uint8Array(shadowCellCount);
    const coveredShadowIds: string[] = [];
    let standaloneTotal = 0;

    for (let i = 0; i < cellCount; i += 1) {
      const cell = request.gridCells[i];
      if (cell === undefined) {
        continue;
      }
      const d =
        anisoKernel !== null
          ? mahalanobisTransportDistance(
              anisoKernel,
              site.x,
              site.y,
              site.z ?? 0,
              cell.x,
              cell.y,
              cell.z ?? 0,
            )
          : distance2D(cell.x, cell.y, site.x, site.y);
      const kernel = Math.exp(-d / request.correlationRangeM);
      const baseCorr = baselineCorrelation[i] ?? 0;
      const weight = cellWeights[i] ?? 1;
      const varRed =
        kernel > baseCorr ? weight * cell.priorVariance * (kernel - baseCorr) : 0;

      varRow[i] = varRed;

      let shBonus = 0;
      const shPos = shadowPositionByCell[i] ?? -1;
      if (shPos >= 0 && d <= request.shadowCoverageRadiusM) {
        shRow[shPos] = 1;
        coveredShadowIds.push(cell.id);
        shBonus = shadowElimBonusByCell[i] ?? 0;
      }

      const combined = varRed + shBonus;
      combRow[i] = combined;
      standaloneTotal += combined;
    }

    combinedContrib.push(combRow);
    varianceContrib.push(varRow);
    shadowMask.push(shRow);
    coveredShadowCellIdsByCandidate.push(coveredShadowIds);
    standaloneObjectiveByCandidate[j] = standaloneTotal;
  }

  const conflictMatrix = new Uint8Array(candCount * candCount);
  let spacingConflictPairCount = 0;
  const minSpacing = request.minSpacingBetweenNewWellsM ?? 0;

  if (minSpacing > 0) {
    for (let j1 = 0; j1 < candCount; j1 += 1) {
      const site1 = accessibleSites[j1];
      if (site1 === undefined) {
        continue;
      }
      for (let j2 = j1 + 1; j2 < candCount; j2 += 1) {
        const site2 = accessibleSites[j2];
        if (site2 === undefined) {
          continue;
        }
        const d = distance2D(site1.x, site1.y, site2.x, site2.y);
        if (d < minSpacing) {
          conflictMatrix[j1 * candCount + j2] = 1;
          conflictMatrix[j2 * candCount + j1] = 1;
          spacingConflictPairCount += 1;
        }
      }
    }
  }

  const requiredShadowEliminations = computeRequiredShadowEliminations(
    shadowCellCount,
    request.minShadowReductionFraction,
  );

  return {
    baseline,
    accessibleSites,
    excludedInaccessibleCandidateIds,
    cellCount,
    shadowCellCount,
    shadowCellIndices,
    cellWeights,
    baselineResidualVariances,
    costs,
    combinedContrib,
    varianceContrib,
    shadowMask,
    coveredShadowCellIdsByCandidate,
    standaloneObjectiveByCandidate,
    conflictMatrix,
    spacingConflictPairCount,
    requiredShadowEliminations,
    maxNodes: request.maxBranchAndBoundNodes ?? DEFAULT_MAX_BRANCH_AND_BOUND_NODES,
  };
}

function buildSelectedAssessments(
  model: PreparedOptimizationModel,
  indices: readonly number[],
): readonly SelectedCandidateAssessment[] {
  const result: SelectedCandidateAssessment[] = [];
  for (let k = 0; k < indices.length; k += 1) {
    const idx = indices[k];
    if (idx === undefined) {
      continue;
    }
    const site = model.accessibleSites[idx];
    if (site === undefined) {
      continue;
    }
    result.push({
      site,
      id: site.id,
      x: site.x,
      y: site.y,
      drillingCostBrl: site.drillingCostBrl,
      ...(site.zoneId !== undefined ? { zoneId: site.zoneId } : {}),
      coveredShadowCellIds: model.coveredShadowCellIdsByCandidate[idx] ?? [],
      standaloneObjectiveScore: normalizeZero(model.standaloneObjectiveByCandidate[idx] ?? 0),
    });
  }
  return result;
}

function evaluateSubsetMetrics(
  model: PreparedOptimizationModel,
  indices: readonly number[],
  maxBudgetBrl: number | undefined,
): {
  readonly totalCostBrl: number;
  readonly objectiveScore: number;
  readonly eliminatedShadowCells: number;
  readonly postShadowCells: number;
  readonly postShadowFraction: number;
  readonly shadowReductionFraction: number;
  readonly weightedVarianceReduction: number;
  readonly postMeanResidualVariance: number;
  readonly uncertaintyReductionPct: number;
} {
  const m = model.cellCount;
  const mSh = model.shadowCellCount;
  const maxComb = new Float64Array(m);
  const maxVar = new Float64Array(m);
  const coveredSh = new Uint8Array(mSh);

  let rawCost = 0;
  for (let k = 0; k < indices.length; k += 1) {
    const idx = indices[k];
    if (idx === undefined) {
      continue;
    }
    rawCost += model.costs[idx] ?? 0;

    const combRow = model.combinedContrib[idx];
    const varRow = model.varianceContrib[idx];
    const shRow = model.shadowMask[idx];

    if (combRow !== undefined) {
      for (let i = 0; i < m; i += 1) {
        const val = combRow[i] ?? 0;
        if (val > (maxComb[i] ?? 0)) {
          maxComb[i] = val;
        }
      }
    }
    if (varRow !== undefined) {
      for (let i = 0; i < m; i += 1) {
        const val = varRow[i] ?? 0;
        if (val > (maxVar[i] ?? 0)) {
          maxVar[i] = val;
        }
      }
    }
    if (shRow !== undefined) {
      for (let s = 0; s < mSh; s += 1) {
        if ((shRow[s] ?? 0) === 1) {
          coveredSh[s] = 1;
        }
      }
    }
  }

  let objectiveScore = 0;
  let weightedVarianceReduction = 0;
  let postResidualVarianceSum = 0;

  for (let i = 0; i < m; i += 1) {
    objectiveScore += maxComb[i] ?? 0;
    const wVarRed = maxVar[i] ?? 0;
    weightedVarianceReduction += wVarRed;
    const weight = model.cellWeights[i] ?? 1;
    const baseVar = model.baselineResidualVariances[i] ?? 0;
    const unweightedVarRed = weight > 0 ? wVarRed / weight : 0;
    postResidualVarianceSum += Math.max(0, baseVar - unweightedVarRed);
  }

  let eliminatedShadowCells = 0;
  for (let s = 0; s < mSh; s += 1) {
    if ((coveredSh[s] ?? 0) === 1) {
      eliminatedShadowCells += 1;
    }
  }

  const postShadowCells = mSh - eliminatedShadowCells;
  const postShadowFraction = m === 0 ? 0 : postShadowCells / m;
  const shadowReductionFraction = mSh === 0 ? 0 : eliminatedShadowCells / mSh;
  const postMeanResidualVariance = m === 0 ? 0 : postResidualVarianceSum / m;

  const baseWeightedVar = model.baseline.totalWeightedResidualVariance;
  const rawUncRedPct =
    baseWeightedVar > 0
      ? Math.min(100, Math.max(0, (weightedVarianceReduction / baseWeightedVar) * 100))
      : 0;

  return {
    totalCostBrl: cleanCurrencyCost(rawCost, maxBudgetBrl),
    objectiveScore: normalizeZero(objectiveScore),
    eliminatedShadowCells,
    postShadowCells,
    postShadowFraction,
    shadowReductionFraction,
    weightedVarianceReduction: normalizeZero(weightedVarianceReduction),
    postMeanResidualVariance: normalizeZero(postMeanResidualVariance),
    uncertaintyReductionPct: normalizeZero(rawUncRedPct),
  };
}

function computeWeightedVarianceReduction(
  model: PreparedOptimizationModel,
  indices: readonly number[],
): number {
  const m = model.cellCount;
  const maxVar = new Float64Array(m);
  for (let k = 0; k < indices.length; k += 1) {
    const idx = indices[k];
    if (idx === undefined) {
      continue;
    }
    const varRow = model.varianceContrib[idx];
    if (varRow === undefined) {
      continue;
    }
    for (let i = 0; i < m; i += 1) {
      const val = varRow[i] ?? 0;
      if (val > (maxVar[i] ?? 0)) {
        maxVar[i] = val;
      }
    }
  }
  let sum = 0;
  for (let i = 0; i < m; i += 1) {
    sum += maxVar[i] ?? 0;
  }
  return sum;
}

function compareIndexListsLex(
  a: readonly number[],
  b: readonly number[],
): number {
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    if (va !== vb) {
      return va - vb;
    }
  }
  return a.length - b.length;
}

function isStrictlyBetterSolution(
  candidate: IncumbentSolution,
  currentBest: IncumbentSolution | null,
): boolean {
  if (currentBest === null) {
    return true;
  }
  if (candidate.score > currentBest.score + OBJECTIVE_EPS) {
    return true;
  }
  if (candidate.score < currentBest.score - OBJECTIVE_EPS) {
    return false;
  }
  if (candidate.shadowElim !== currentBest.shadowElim) {
    return candidate.shadowElim > currentBest.shadowElim;
  }
  if (candidate.weightedVarianceReduction > currentBest.weightedVarianceReduction + OBJECTIVE_EPS) {
    return true;
  }
  if (candidate.weightedVarianceReduction < currentBest.weightedVarianceReduction - OBJECTIVE_EPS) {
    return false;
  }
  if (candidate.totalCostBrl < currentBest.totalCostBrl - COST_EPS) {
    return true;
  }
  if (candidate.totalCostBrl > currentBest.totalCostBrl + COST_EPS) {
    return false;
  }
  if (candidate.indices.length !== currentBest.indices.length) {
    return candidate.indices.length < currentBest.indices.length;
  }
  return compareIndexListsLex(candidate.indices, currentBest.indices) < 0;
}

function computeFractionalKnapsackBound(
  items: readonly CandidateMarginalStats[],
  budgetRemaining: number,
  selector: 'gain' | 'shadow',
): number {
  if (budgetRemaining < 0 || items.length === 0) {
    return 0;
  }
  let totalValue = 0;
  const positiveCostItems: {
    readonly value: number;
    readonly cost: number;
    readonly ratio: number;
  }[] = [];

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (item === undefined) {
      continue;
    }
    const value = selector === 'gain' ? item.marginalGain : item.marginalShadow;
    if (value <= 0) {
      continue;
    }
    if (item.cost <= 0) {
      totalValue += value;
    } else {
      positiveCostItems.push({
        value,
        cost: item.cost,
        ratio: value / item.cost,
      });
    }
  }

  positiveCostItems.sort((a, b) => b.ratio - a.ratio);

  let remaining = budgetRemaining;
  for (let i = 0; i < positiveCostItems.length; i += 1) {
    const item = positiveCostItems[i];
    if (item === undefined || remaining <= 0) {
      break;
    }
    if (item.cost <= remaining) {
      totalValue += item.value;
      remaining -= item.cost;
    } else {
      totalValue += item.value * (remaining / item.cost);
      remaining = 0;
      break;
    }
  }

  return totalValue;
}

function computeTopKSum(
  items: readonly CandidateMarginalStats[],
  k: number,
  selector: 'gain' | 'shadow',
): number {
  if (k <= 0 || items.length === 0) {
    return 0;
  }
  const values: number[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (item === undefined) {
      continue;
    }
    const value = selector === 'gain' ? item.marginalGain : item.marginalShadow;
    if (value > 0) {
      values.push(value);
    }
  }
  values.sort((a, b) => b - a);
  const limit = Math.min(k, values.length);
  let sum = 0;
  for (let i = 0; i < limit; i += 1) {
    sum += values[i] ?? 0;
  }
  return sum;
}

function runGreedyOnPreparedModel(
  model: PreparedOptimizationModel,
  request: SamplingMeshOptimizationRequest,
): {
  readonly selectedIndices: readonly number[];
  readonly result: GreedySamplingBaselineResult;
} {
  if (model.cellCount === 0) {
    return {
      selectedIndices: [],
      result: {
        status: 'INFEASIBLE',
        feasible: false,
        selectedCandidates: [],
        selectedCandidateIds: [],
        totalCostBrl: 0,
        objectiveScore: 0,
        initialShadowCells: 0,
        postShadowCells: 0,
        eliminatedShadowCells: 0,
        initialShadowFraction: 0,
        postShadowFraction: 0,
        shadowReductionFraction: 0,
        baselineMeanResidualVariance: 0,
        postMeanResidualVariance: 0,
        uncertaintyReductionPct: 0,
        infeasibilityReason: 'EMPTY_GRID_CELLS',
      },
    };
  }

  const candCount = model.accessibleSites.length;
  const m = model.cellCount;
  const mSh = model.shadowCellCount;
  const currentCombined = new Float64Array(m);
  const currentShadow = new Uint8Array(mSh);
  const chosenFlag = new Uint8Array(candCount);
  const selectedIndices: number[] = [];

  let currentCost = 0;

  while (selectedIndices.length < request.maxBoreholes) {
    let bestCandidateIdx = -1;
    let bestGain = 0;
    let bestShadowGain = 0;
    let bestCost = Number.POSITIVE_INFINITY;

    for (let j = 0; j < candCount; j += 1) {
      if ((chosenFlag[j] ?? 0) === 1) {
        continue;
      }
      const siteCost = model.costs[j] ?? 0;
      if (request.maxBudgetBrl !== undefined && currentCost + siteCost > request.maxBudgetBrl) {
        continue;
      }

      let hasConflict = false;
      for (let s = 0; s < selectedIndices.length; s += 1) {
        const selIdx = selectedIndices[s];
        if (selIdx !== undefined && (model.conflictMatrix[selIdx * candCount + j] ?? 0) === 1) {
          hasConflict = true;
          break;
        }
      }
      if (hasConflict) {
        continue;
      }

      const combRow = model.combinedContrib[j];
      const shRow = model.shadowMask[j];
      let gain = 0;
      if (combRow !== undefined) {
        for (let i = 0; i < m; i += 1) {
          const val = combRow[i] ?? 0;
          const cur = currentCombined[i] ?? 0;
          if (val > cur) {
            gain += val - cur;
          }
        }
      }

      let shGain = 0;
      if (shRow !== undefined) {
        for (let s = 0; s < mSh; s += 1) {
          if ((currentShadow[s] ?? 0) === 0 && (shRow[s] ?? 0) === 1) {
            shGain += 1;
          }
        }
      }

      if (gain <= 0 && shGain === 0) {
        continue;
      }

      let isBetter = false;
      if (bestCandidateIdx === -1) {
        isBetter = true;
      } else if (gain > bestGain + OBJECTIVE_EPS) {
        isBetter = true;
      } else if (Math.abs(gain - bestGain) <= OBJECTIVE_EPS) {
        if (shGain > bestShadowGain) {
          isBetter = true;
        } else if (shGain === bestShadowGain) {
          if (siteCost < bestCost - COST_EPS) {
            isBetter = true;
          } else if (Math.abs(siteCost - bestCost) <= COST_EPS && j < bestCandidateIdx) {
            isBetter = true;
          }
        }
      }

      if (isBetter) {
        bestCandidateIdx = j;
        bestGain = gain;
        bestShadowGain = shGain;
        bestCost = siteCost;
      }
    }

    if (bestCandidateIdx === -1) {
      break;
    }

    chosenFlag[bestCandidateIdx] = 1;
    selectedIndices.push(bestCandidateIdx);
    currentCost += model.costs[bestCandidateIdx] ?? 0;

    const chosenCombRow = model.combinedContrib[bestCandidateIdx];
    if (chosenCombRow !== undefined) {
      for (let i = 0; i < m; i += 1) {
        const val = chosenCombRow[i] ?? 0;
        if (val > (currentCombined[i] ?? 0)) {
          currentCombined[i] = val;
        }
      }
    }
    const chosenShRow = model.shadowMask[bestCandidateIdx];
    if (chosenShRow !== undefined) {
      for (let s = 0; s < mSh; s += 1) {
        if ((chosenShRow[s] ?? 0) === 1) {
          currentShadow[s] = 1;
        }
      }
    }
  }

  const metrics = evaluateSubsetMetrics(model, selectedIndices, request.maxBudgetBrl);
  const feasible = metrics.eliminatedShadowCells >= model.requiredShadowEliminations;
  const assessments = buildSelectedAssessments(model, selectedIndices);
  const selectedCandidateIds = assessments.map((item) => item.id);

  const infeasibilityReason = feasible
    ? undefined
    : `Greedy heuristic eliminated ${metrics.eliminatedShadowCells}/${model.shadowCellCount} shadow cells, below required minimum ${model.requiredShadowEliminations}.`;

  return {
    selectedIndices,
    result: {
      status: feasible ? 'FEASIBLE' : 'INFEASIBLE',
      feasible,
      selectedCandidates: assessments,
      selectedCandidateIds,
      totalCostBrl: metrics.totalCostBrl,
      objectiveScore: metrics.objectiveScore,
      initialShadowCells: model.shadowCellCount,
      postShadowCells: metrics.postShadowCells,
      eliminatedShadowCells: metrics.eliminatedShadowCells,
      initialShadowFraction: model.baseline.initialShadowFraction,
      postShadowFraction: metrics.postShadowFraction,
      shadowReductionFraction: metrics.shadowReductionFraction,
      baselineMeanResidualVariance: model.baseline.meanResidualVariance,
      postMeanResidualVariance: metrics.postMeanResidualVariance,
      uncertaintyReductionPct: metrics.uncertaintyReductionPct,
      ...(infeasibilityReason !== undefined ? { infeasibilityReason } : {}),
    },
  };
}

/**
 * Deterministic greedy marginal-gain baseline for transparent benchmarking against
 * the exact Branch-and-Bound solver.
 */
export function evaluateGreedySamplingBaseline(
  request: SamplingMeshOptimizationRequest,
): GreedySamplingBaselineResult {
  assertValidRequest(request);
  const model = prepareOptimizationModel(request);
  return runGreedyOnPreparedModel(model, request).result;
}

function buildLpFormulationSummary(
  model: PreparedOptimizationModel,
  request: SamplingMeshOptimizationRequest,
): LpFormulationSummary {
  const selectionVariables: LpDecisionVariableSummary[] = [];
  for (let j = 0; j < model.accessibleSites.length; j += 1) {
    const site = model.accessibleSites[j];
    if (site === undefined) {
      continue;
    }
    selectionVariables.push({
      symbol: `x_${j}`,
      domain: 'binary',
      description: `Drill candidate borehole "${site.id}" at (${site.x}, ${site.y}), cost ${site.drillingCostBrl} BRL`,
      referenceId: site.id,
    });
  }

  const shadowVariables: LpDecisionVariableSummary[] = [];
  for (let s = 0; s < model.shadowCellCount; s += 1) {
    const cellIdx = model.shadowCellIndices[s];
    if (cellIdx === undefined) {
      continue;
    }
    const cell = request.gridCells[cellIdx];
    if (cell === undefined) {
      continue;
    }
    shadowVariables.push({
      symbol: `z_${s}`,
      domain: 'binary',
      description: `Eliminate Logical Shadow Zone (LEAN-AUDITOR-001) on grid cell "${cell.id}" at (${cell.x}, ${cell.y})`,
      referenceId: cell.id,
    });
  }

  const constraints: LpConstraintSummary[] = [];
  const n = model.accessibleSites.length;
  const m = model.cellCount;

  constraints.push({
    id: 'C1_CARDINALITY',
    kind: 'cardinality_limit',
    expression: `sum_{j=0..${Math.max(0, n - 1)}} x_j <= ${request.maxBoreholes}`,
    count: 1,
  });

  if (request.maxBudgetBrl !== undefined) {
    constraints.push({
      id: 'C2_BUDGET',
      kind: 'budget_limit',
      expression: `sum_{j=0..${Math.max(0, n - 1)}} drillingCostBrl_j * x_j <= ${request.maxBudgetBrl}`,
      count: 1,
    });
  }

  if (model.spacingConflictPairCount > 0 && request.minSpacingBetweenNewWellsM !== undefined) {
    constraints.push({
      id: 'C3_MIN_SPACING',
      kind: 'minimum_spacing_conflict',
      expression: `x_j1 + x_j2 <= 1 for every pair (j1, j2) with dist(j1, j2) < ${request.minSpacingBetweenNewWellsM} m`,
      count: model.spacingConflictPairCount,
    });
  }

  if (model.shadowCellCount > 0) {
    constraints.push({
      id: 'C4_SHADOW_LINKING',
      kind: 'shadow_coverage_linking',
      expression: `z_s <= sum_{j : dist(cell_s, site_j) <= ${request.shadowCoverageRadiusM} m} x_j for all s in 0..${model.shadowCellCount - 1}`,
      count: model.shadowCellCount,
    });
  }

  if (model.requiredShadowEliminations > 0 && request.minShadowReductionFraction !== undefined) {
    constraints.push({
      id: 'C5_MIN_SHADOW_REDUCTION',
      kind: 'minimum_shadow_reduction',
      expression: `sum_{s=0..${model.shadowCellCount - 1}} z_s >= ${model.requiredShadowEliminations} (minShadowReductionFraction = ${request.minShadowReductionFraction})`,
      count: 1,
    });
  }

  if (m > 0 && n > 0) {
    constraints.push({
      id: 'C6_VARIANCE_ASSIGNMENT',
      kind: 'variance_assignment_linking',
      expression: `sum_{j} y_{i,j} <= 1 for all i in I; y_{i,j} <= x_j for all i in I, j in J_acc`,
      count: m + m * n,
    });
  }

  let totalConstraintCount = 0;
  for (let i = 0; i < constraints.length; i += 1) {
    const c = constraints[i];
    if (c !== undefined) {
      totalConstraintCount += c.count;
    }
  }

  return {
    modelClass: 'MILP-FacilityLocation-MaxCoverage',
    objectiveSense: 'MAXIMIZE',
    objectiveExpression:
      'MAXIMIZE sum_{i in I, j in J_acc} (w_i * deltaVar_{i,j} * y_{i,j}) + sum_{s in I_shadow} (w_s * beta_s * z_s)',
    binarySelectionVariableCount: n,
    binaryShadowVariableCount: model.shadowCellCount,
    assignmentVariableCount: m * n,
    excludedInaccessibleCount: model.excludedInaccessibleCandidateIds.length,
    spacingConflictPairCount: model.spacingConflictPairCount,
    totalConstraintCount,
    selectionVariables,
    shadowVariables,
    constraints,
  };
}

function diagnoseInfeasibility(
  model: PreparedOptimizationModel,
  request: SamplingMeshOptimizationRequest,
): InfeasibilityDiagnostics {
  if (model.cellCount === 0) {
    return {
      reasonCode: 'EMPTY_GRID_CELLS',
      requiredShadowEliminations: 0,
      maxReachableShadowEliminationsUnconstrained: 0,
      maxReachableShadowEliminationsWithinBudget: 0,
      messagePtBr:
        'Otimização inviável: nenhuma célula espacial (gridCells) foi fornecida para avaliação da malha de amostragem.',
      messageEnUs:
        'Optimization infeasible: no spatial grid cells were provided for sampling mesh evaluation.',
    };
  }

  const n = model.accessibleSites.length;
  const mSh = model.shadowCellCount;
  const required = model.requiredShadowEliminations;

  if (n === 0) {
    return {
      reasonCode: 'NO_ACCESSIBLE_CANDIDATES',
      requiredShadowEliminations: required,
      maxReachableShadowEliminationsUnconstrained: 0,
      maxReachableShadowEliminationsWithinBudget: 0,
      messagePtBr: `Otimização inviável: nenhum candidato acessível disponível para eliminar pelo menos ${required}/${mSh} células em Zona de Sombra Lógica.`,
      messageEnUs: `Optimization infeasible: no accessible borehole candidates available to eliminate at least ${required}/${mSh} Logical Shadow Zone cells.`,
    };
  }

  const unionAll = new Uint8Array(mSh);
  const unionBudget = new Uint8Array(mSh);
  const allStats: CandidateMarginalStats[] = [];

  for (let j = 0; j < n; j += 1) {
    const shRow = model.shadowMask[j];
    const cost = model.costs[j] ?? 0;
    const withinBudget = request.maxBudgetBrl === undefined || cost <= request.maxBudgetBrl;
    let shCount = 0;

    if (shRow !== undefined) {
      for (let s = 0; s < mSh; s += 1) {
        if ((shRow[s] ?? 0) === 1) {
          shCount += 1;
          unionAll[s] = 1;
          if (withinBudget) {
            unionBudget[s] = 1;
          }
        }
      }
    }

    allStats.push({
      idx: j,
      marginalGain: model.standaloneObjectiveByCandidate[j] ?? 0,
      marginalShadow: shCount,
      cost,
    });
  }

  let maxReachableUnconstrained = 0;
  let maxReachableWithinBudget = 0;
  for (let s = 0; s < mSh; s += 1) {
    if ((unionAll[s] ?? 0) === 1) {
      maxReachableUnconstrained += 1;
    }
    if ((unionBudget[s] ?? 0) === 1) {
      maxReachableWithinBudget += 1;
    }
  }

  if (maxReachableUnconstrained < required) {
    return {
      reasonCode: 'SHADOW_TARGET_UNREACHABLE_BY_CANDIDATES',
      requiredShadowEliminations: required,
      maxReachableShadowEliminationsUnconstrained: maxReachableUnconstrained,
      maxReachableShadowEliminationsWithinBudget: maxReachableWithinBudget,
      messagePtBr: `Meta de redução de Zona de Sombra Lógica inatingível: todos os candidatos acessíveis combinados cobrem no máximo ${maxReachableUnconstrained}/${mSh} células em sombra, abaixo do mínimo exigido (${required}).`,
      messageEnUs: `Logical Shadow Zone reduction target unreachable: all accessible candidates combined cover at most ${maxReachableUnconstrained}/${mSh} shadow cells, below the required minimum (${required}).`,
    };
  }

  const cardShadowCeiling = computeTopKSum(allStats, request.maxBoreholes, 'shadow');
  if (cardShadowCeiling < required) {
    return {
      reasonCode: 'BOREHOLE_LIMIT_INSUFFICIENT_FOR_SHADOW_TARGET',
      requiredShadowEliminations: required,
      maxReachableShadowEliminationsUnconstrained: maxReachableUnconstrained,
      maxReachableShadowEliminationsWithinBudget: maxReachableWithinBudget,
      messagePtBr: `Limite de furos insuficiente (maxBoreholes=${request.maxBoreholes}): no máximo ${cardShadowCeiling} células em sombra podem ser cobertas, abaixo do mínimo exigido (${required}).`,
      messageEnUs: `Borehole count limit insufficient (maxBoreholes=${request.maxBoreholes}): at most ${cardShadowCeiling} shadow cells can be covered, below the required minimum (${required}).`,
    };
  }

  const budgetShadowCeiling =
    request.maxBudgetBrl !== undefined
      ? computeFractionalKnapsackBound(allStats, request.maxBudgetBrl, 'shadow')
      : Number.POSITIVE_INFINITY;

  if (
    request.maxBudgetBrl !== undefined &&
    (maxReachableWithinBudget < required || budgetShadowCeiling + 1e-9 < required)
  ) {
    return {
      reasonCode: 'BUDGET_INSUFFICIENT_FOR_SHADOW_TARGET',
      requiredShadowEliminations: required,
      maxReachableShadowEliminationsUnconstrained: maxReachableUnconstrained,
      maxReachableShadowEliminationsWithinBudget: maxReachableWithinBudget,
      messagePtBr: `Orçamento insuficiente (maxBudgetBrl=${request.maxBudgetBrl} BRL) para eliminar o mínimo exigido de ${required}/${mSh} células em Zona de Sombra Lógica.`,
      messageEnUs: `Insufficient budget (maxBudgetBrl=${request.maxBudgetBrl} BRL) to eliminate the required minimum of ${required}/${mSh} Logical Shadow Zone cells.`,
    };
  }

  if (model.spacingConflictPairCount > 0 && request.maxBudgetBrl === undefined) {
    return {
      reasonCode: 'SPACING_CONFLICT_BLOCKS_SHADOW_TARGET',
      requiredShadowEliminations: required,
      maxReachableShadowEliminationsUnconstrained: maxReachableUnconstrained,
      maxReachableShadowEliminationsWithinBudget: maxReachableWithinBudget,
      messagePtBr: `Restrição de espaçamento mínimo (${request.minSpacingBetweenNewWellsM} m) impede atingir o mínimo exigido de ${required}/${mSh} células em Zona de Sombra Lógica.`,
      messageEnUs: `Minimum well spacing constraint (${request.minSpacingBetweenNewWellsM} m) prevents reaching the required minimum of ${required}/${mSh} Logical Shadow Zone cells.`,
    };
  }

  if (request.maxBudgetBrl !== undefined && model.spacingConflictPairCount === 0) {
    return {
      reasonCode: 'BUDGET_INSUFFICIENT_FOR_SHADOW_TARGET',
      requiredShadowEliminations: required,
      maxReachableShadowEliminationsUnconstrained: maxReachableUnconstrained,
      maxReachableShadowEliminationsWithinBudget: maxReachableWithinBudget,
      messagePtBr: `Nenhuma combinação de poços dentro do orçamento (${request.maxBudgetBrl} BRL) e limite de furos (${request.maxBoreholes}) elimina pelo menos ${required}/${mSh} células em Zona de Sombra Lógica.`,
      messageEnUs: `No borehole combination within budget (${request.maxBudgetBrl} BRL) and borehole limit (${request.maxBoreholes}) eliminates at least ${required}/${mSh} Logical Shadow Zone cells.`,
    };
  }

  return {
    reasonCode: 'COMBINED_CONSTRAINTS_INFEASIBLE',
    requiredShadowEliminations: required,
    maxReachableShadowEliminationsUnconstrained: maxReachableUnconstrained,
    maxReachableShadowEliminationsWithinBudget: maxReachableWithinBudget,
    messagePtBr: `Combinação de restrições (orçamento, número máximo de furos e espaçamento mínimo) impede eliminar pelo menos ${required}/${mSh} células em Zona de Sombra Lógica.`,
    messageEnUs: `Combined constraints (budget, maximum borehole count, and minimum well spacing) prevent eliminating at least ${required}/${mSh} Logical Shadow Zone cells.`,
  };
}

/**
 * Exact combinatorial Branch-and-Bound solver for GAC / hydrogeological sampling mesh
 * optimization. Maximizes priority-weighted spatial variance reduction and Logical Shadow
 * Zone elimination (LEAN-AUDITOR-001) subject to accessibility, borehole cardinality,
 * budget, minimum inter-well spacing, and minimum shadow reduction constraints.
 */
export function optimizeSamplingMeshExact(
  request: SamplingMeshOptimizationRequest,
): SamplingMeshOptimizationResult {
  assertValidRequest(request);

  const model = prepareOptimizationModel(request);
  const lpFormulationSummary = buildLpFormulationSummary(model, request);
  const greedyRun = runGreedyOnPreparedModel(model, request);
  const greedyResult = greedyRun.result;

  if (model.cellCount === 0) {
    const diagnostics = diagnoseInfeasibility(model, request);
    return {
      solverId: OPTIMAL_SAMPLING_MESH_SOLVER_ID,
      schemaVersion: OPTIMAL_SAMPLING_MESH_SCHEMA_VERSION,
      status: 'INFEASIBLE',
      selectedCandidates: [],
      selectedCandidateIds: [],
      totalCostBrl: 0,
      objectiveScore: 0,
      initialShadowCells: 0,
      postShadowCells: 0,
      eliminatedShadowCells: 0,
      initialShadowFraction: 0,
      postShadowFraction: 0,
      shadowReductionFraction: 0,
      baselineMeanResidualVariance: 0,
      postMeanResidualVariance: 0,
      uncertaintyReductionPct: 0,
      accessibleCandidateCount: model.accessibleSites.length,
      excludedInaccessibleCandidateIds: model.excludedInaccessibleCandidateIds,
      optimalityCertificate: {
        isGlobalOptimum: false,
        upperBoundValue: 0,
        bestObjectiveValue: 0,
        gapRatio: 0,
        nodesExplored: 1,
        prunedByBoundCount: 0,
        prunedByFeasibilityCount: 1,
        searchExhausted: true,
      },
      greedyComparison: {
        exactObjectiveScore: 0,
        greedyObjectiveScore: 0,
        greedyFeasible: false,
        greedySelectedIds: [],
        greedyTotalCostBrl: 0,
        gainOverGreedyAbs: 0,
        gainOverGreedyPct: 0,
        exactEliminatedShadowCells: 0,
        greedyEliminatedShadowCells: 0,
        exactUncertaintyReductionPct: 0,
        greedyUncertaintyReductionPct: 0,
      },
      lpFormulationSummary,
      infeasibilityDiagnostics: diagnostics,
    };
  }

  const m = model.cellCount;
  const mSh = model.shadowCellCount;
  const n = model.accessibleSites.length;
  const maxBudget = request.maxBudgetBrl;

  const state: {
    best: IncumbentSolution | null;
    nodesExplored: number;
    prunedByBoundCount: number;
    prunedByFeasibilityCount: number;
    searchExhausted: boolean;
    maxUnexploredUpperBound: number;
  } = {
    best: null,
    nodesExplored: 0,
    prunedByBoundCount: 0,
    prunedByFeasibilityCount: 0,
    searchExhausted: true,
    maxUnexploredUpperBound: 0,
  };

  if (greedyResult.feasible) {
    const canonicalGreedyIndices = [...greedyRun.selectedIndices].sort((a, b) => a - b);
    const greedyWeightedVarRed = computeWeightedVarianceReduction(model, canonicalGreedyIndices);
    state.best = {
      indices: canonicalGreedyIndices,
      score: greedyResult.objectiveScore,
      shadowElim: greedyResult.eliminatedShadowCells,
      weightedVarianceReduction: greedyWeightedVarRed,
      totalCostBrl: greedyResult.totalCostBrl,
    };
  }

  const selectedStack: number[] = [];

  const initialRemaining: number[] = [];
  for (let j = 0; j < n; j += 1) {
    const cost = model.costs[j] ?? 0;
    if (maxBudget === undefined || cost <= maxBudget) {
      initialRemaining.push(j);
    }
  }

  function searchNode(
    currentCombined: Float64Array,
    currentShadow: Uint8Array,
    currentScore: number,
    currentShadowElim: number,
    currentCost: number,
    remainingIndices: readonly number[],
  ): void {
    state.nodesExplored += 1;

    if (currentShadowElim >= model.requiredShadowEliminations) {
      const shouldCheckIncumbent =
        state.best === null || currentScore >= state.best.score - OBJECTIVE_EPS;
      if (shouldCheckIncumbent) {
        const canonicalIndices = [...selectedStack].sort((a, b) => a - b);
        const weightedVarRed = computeWeightedVarianceReduction(model, canonicalIndices);
        let canonicalRawCost = 0;
        for (let k = 0; k < canonicalIndices.length; k += 1) {
          const cIdx = canonicalIndices[k];
          if (cIdx !== undefined) {
            canonicalRawCost += model.costs[cIdx] ?? 0;
          }
        }
        const candidateSol: IncumbentSolution = {
          indices: canonicalIndices,
          score: currentScore,
          shadowElim: currentShadowElim,
          weightedVarianceReduction: weightedVarRed,
          totalCostBrl: cleanCurrencyCost(canonicalRawCost, maxBudget),
        };
        if (isStrictlyBetterSolution(candidateSol, state.best)) {
          state.best = candidateSol;
        }
      }
    }

    const slotsLeft = request.maxBoreholes - selectedStack.length;
    if (slotsLeft <= 0 || remainingIndices.length === 0) {
      return;
    }

    const unionCombined = new Float64Array(currentCombined);
    const unionShadow = new Uint8Array(currentShadow);
    const usefulStats: CandidateMarginalStats[] = [];

    for (let r = 0; r < remainingIndices.length; r += 1) {
      const j = remainingIndices[r];
      if (j === undefined) {
        continue;
      }
      const combRow = model.combinedContrib[j];
      const shRow = model.shadowMask[j];
      let marginalGain = 0;

      if (combRow !== undefined) {
        for (let i = 0; i < m; i += 1) {
          const val = combRow[i] ?? 0;
          const cur = currentCombined[i] ?? 0;
          if (val > cur) {
            marginalGain += val - cur;
          }
          if (val > (unionCombined[i] ?? 0)) {
            unionCombined[i] = val;
          }
        }
      }

      let marginalShadow = 0;
      if (shRow !== undefined) {
        for (let s = 0; s < mSh; s += 1) {
          if ((currentShadow[s] ?? 0) === 0 && (shRow[s] ?? 0) === 1) {
            marginalShadow += 1;
            unionShadow[s] = 1;
          }
        }
      }

      if (marginalGain > 0 || marginalShadow > 0) {
        usefulStats.push({
          idx: j,
          marginalGain,
          marginalShadow,
          cost: model.costs[j] ?? 0,
        });
      }
    }

    if (usefulStats.length === 0) {
      return;
    }

    const budgetRemaining =
      maxBudget !== undefined ? Math.max(0, maxBudget - currentCost) : Number.POSITIVE_INFINITY;

    const shadowDeficit = model.requiredShadowEliminations - currentShadowElim;
    if (shadowDeficit > 0) {
      let unionShadowCount = 0;
      for (let s = 0; s < mSh; s += 1) {
        if ((unionShadow[s] ?? 0) === 1) {
          unionShadowCount += 1;
        }
      }
      const unionAdditionalShadow = unionShadowCount - currentShadowElim;
      if (unionAdditionalShadow < shadowDeficit) {
        state.prunedByFeasibilityCount += 1;
        return;
      }

      const cardShadowUpper = computeTopKSum(usefulStats, slotsLeft, 'shadow');
      if (cardShadowUpper < shadowDeficit) {
        state.prunedByFeasibilityCount += 1;
        return;
      }

      if (maxBudget !== undefined) {
        const budgetShadowUpper = computeFractionalKnapsackBound(
          usefulStats,
          budgetRemaining,
          'shadow',
        );
        if (budgetShadowUpper + 1e-9 < shadowDeficit) {
          state.prunedByFeasibilityCount += 1;
          return;
        }
      }
    }

    let ubUnion = 0;
    for (let i = 0; i < m; i += 1) {
      ubUnion += unionCombined[i] ?? 0;
    }
    const ubCard = currentScore + computeTopKSum(usefulStats, slotsLeft, 'gain');
    const ubBudget =
      maxBudget !== undefined
        ? currentScore + computeFractionalKnapsackBound(usefulStats, budgetRemaining, 'gain')
        : Number.POSITIVE_INFINITY;

    const nodeUpperBound = Math.min(ubUnion, ubCard, ubBudget);

    if (state.best !== null && nodeUpperBound < state.best.score - OBJECTIVE_EPS) {
      state.prunedByBoundCount += 1;
      return;
    }

    if (state.nodesExplored >= model.maxNodes) {
      state.searchExhausted = false;
      if (nodeUpperBound > state.maxUnexploredUpperBound) {
        state.maxUnexploredUpperBound = nodeUpperBound;
      }
      return;
    }

    const needMoreShadow = shadowDeficit > 0;
    usefulStats.sort((a, b) => {
      if (needMoreShadow && b.marginalShadow !== a.marginalShadow) {
        return b.marginalShadow - a.marginalShadow;
      }
      if (Math.abs(b.marginalGain - a.marginalGain) > OBJECTIVE_EPS) {
        return b.marginalGain - a.marginalGain;
      }
      if (Math.abs(a.cost - b.cost) > COST_EPS) {
        return a.cost - b.cost;
      }
      return a.idx - b.idx;
    });

    const branchItem = usefulStats[0];
    if (branchItem === undefined) {
      return;
    }

    const jStar = branchItem.idx;
    const nextCombined = new Float64Array(currentCombined);
    const combRowStar = model.combinedContrib[jStar];
    let nextScore = 0;
    for (let i = 0; i < m; i += 1) {
      const val = combRowStar !== undefined ? (combRowStar[i] ?? 0) : 0;
      const merged = val > (currentCombined[i] ?? 0) ? val : (currentCombined[i] ?? 0);
      nextCombined[i] = merged;
      nextScore += merged;
    }

    const nextShadow = new Uint8Array(currentShadow);
    const shRowStar = model.shadowMask[jStar];
    let nextShadowElim = currentShadowElim;
    if (shRowStar !== undefined) {
      for (let s = 0; s < mSh; s += 1) {
        if ((nextShadow[s] ?? 0) === 0 && (shRowStar[s] ?? 0) === 1) {
          nextShadow[s] = 1;
          nextShadowElim += 1;
        }
      }
    }

    const nextCost = currentCost + branchItem.cost;
    const includeRemaining: number[] = [];
    const excludeRemaining: number[] = [];

    for (let u = 1; u < usefulStats.length; u += 1) {
      const other = usefulStats[u];
      if (other === undefined) {
        continue;
      }
      excludeRemaining.push(other.idx);

      const affordableAfterInclude =
        maxBudget === undefined || nextCost + other.cost <= maxBudget;
      const spacingOk = (model.conflictMatrix[jStar * n + other.idx] ?? 0) === 0;

      if (affordableAfterInclude && spacingOk) {
        includeRemaining.push(other.idx);
      }
    }

    selectedStack.push(jStar);
    searchNode(
      nextCombined,
      nextShadow,
      nextScore,
      nextShadowElim,
      nextCost,
      includeRemaining,
    );
    selectedStack.pop();

    if (excludeRemaining.length > 0) {
      searchNode(
        currentCombined,
        currentShadow,
        currentScore,
        currentShadowElim,
        currentCost,
        excludeRemaining,
      );
    }
  }

  searchNode(
    new Float64Array(m),
    new Uint8Array(mSh),
    0,
    0,
    0,
    initialRemaining,
  );

  if (state.best === null) {
    const diagnostics = diagnoseInfeasibility(model, request);
    const provenUpper = state.searchExhausted ? 0 : normalizeZero(state.maxUnexploredUpperBound);
    return {
      solverId: OPTIMAL_SAMPLING_MESH_SOLVER_ID,
      schemaVersion: OPTIMAL_SAMPLING_MESH_SCHEMA_VERSION,
      status: 'INFEASIBLE',
      selectedCandidates: [],
      selectedCandidateIds: [],
      totalCostBrl: 0,
      objectiveScore: 0,
      initialShadowCells: model.shadowCellCount,
      postShadowCells: model.shadowCellCount,
      eliminatedShadowCells: 0,
      initialShadowFraction: model.baseline.initialShadowFraction,
      postShadowFraction: model.baseline.initialShadowFraction,
      shadowReductionFraction: 0,
      baselineMeanResidualVariance: model.baseline.meanResidualVariance,
      postMeanResidualVariance: model.baseline.meanResidualVariance,
      uncertaintyReductionPct: 0,
      accessibleCandidateCount: model.accessibleSites.length,
      excludedInaccessibleCandidateIds: model.excludedInaccessibleCandidateIds,
      optimalityCertificate: {
        isGlobalOptimum: false,
        upperBoundValue: provenUpper,
        bestObjectiveValue: 0,
        gapRatio: 0,
        nodesExplored: state.nodesExplored,
        prunedByBoundCount: state.prunedByBoundCount,
        prunedByFeasibilityCount: state.prunedByFeasibilityCount,
        searchExhausted: state.searchExhausted,
      },
      greedyComparison: {
        exactObjectiveScore: 0,
        greedyObjectiveScore: greedyResult.objectiveScore,
        greedyFeasible: greedyResult.feasible,
        greedySelectedIds: greedyResult.selectedCandidateIds,
        greedyTotalCostBrl: greedyResult.totalCostBrl,
        gainOverGreedyAbs: 0,
        gainOverGreedyPct: 0,
        exactEliminatedShadowCells: 0,
        greedyEliminatedShadowCells: greedyResult.eliminatedShadowCells,
        exactUncertaintyReductionPct: 0,
        greedyUncertaintyReductionPct: greedyResult.uncertaintyReductionPct,
      },
      lpFormulationSummary,
      infeasibilityDiagnostics: diagnostics,
    };
  }

  const bestSolution: IncumbentSolution = state.best;
  const finalMetrics = evaluateSubsetMetrics(model, bestSolution.indices, maxBudget);
  const selectedCandidates = buildSelectedAssessments(model, bestSolution.indices);
  const selectedCandidateIds = selectedCandidates.map((item) => item.id);

  const effectiveUpperBound = state.searchExhausted
    ? finalMetrics.objectiveScore
    : Math.max(finalMetrics.objectiveScore, state.maxUnexploredUpperBound);
  const isGlobalOptimum =
    state.searchExhausted || effectiveUpperBound <= finalMetrics.objectiveScore + OBJECTIVE_EPS;
  const provenUpperBound = isGlobalOptimum
    ? finalMetrics.objectiveScore
    : normalizeZero(effectiveUpperBound);
  const gapRatio =
    isGlobalOptimum || provenUpperBound <= 0
      ? 0
      : Math.max(0, (provenUpperBound - finalMetrics.objectiveScore) / provenUpperBound);

  const gainOverGreedyAbs = normalizeZero(
    finalMetrics.objectiveScore - greedyResult.objectiveScore,
  );
  const gainOverGreedyPct =
    greedyResult.objectiveScore > 0
      ? normalizeZero(
          ((finalMetrics.objectiveScore - greedyResult.objectiveScore) /
            greedyResult.objectiveScore) *
            100,
        )
      : finalMetrics.objectiveScore > 0
        ? 100
        : 0;

  return {
    solverId: OPTIMAL_SAMPLING_MESH_SOLVER_ID,
    schemaVersion: OPTIMAL_SAMPLING_MESH_SCHEMA_VERSION,
    status: 'OPTIMAL',
    selectedCandidates,
    selectedCandidateIds,
    totalCostBrl: finalMetrics.totalCostBrl,
    objectiveScore: finalMetrics.objectiveScore,
    initialShadowCells: model.shadowCellCount,
    postShadowCells: finalMetrics.postShadowCells,
    eliminatedShadowCells: finalMetrics.eliminatedShadowCells,
    initialShadowFraction: model.baseline.initialShadowFraction,
    postShadowFraction: finalMetrics.postShadowFraction,
    shadowReductionFraction: finalMetrics.shadowReductionFraction,
    baselineMeanResidualVariance: model.baseline.meanResidualVariance,
    postMeanResidualVariance: finalMetrics.postMeanResidualVariance,
    uncertaintyReductionPct: finalMetrics.uncertaintyReductionPct,
    accessibleCandidateCount: model.accessibleSites.length,
    excludedInaccessibleCandidateIds: model.excludedInaccessibleCandidateIds,
    optimalityCertificate: {
      isGlobalOptimum,
      upperBoundValue: provenUpperBound,
      bestObjectiveValue: finalMetrics.objectiveScore,
      gapRatio,
      nodesExplored: state.nodesExplored,
      prunedByBoundCount: state.prunedByBoundCount,
      prunedByFeasibilityCount: state.prunedByFeasibilityCount,
      searchExhausted: state.searchExhausted,
    },
    greedyComparison: {
      exactObjectiveScore: finalMetrics.objectiveScore,
      greedyObjectiveScore: greedyResult.objectiveScore,
      greedyFeasible: greedyResult.feasible,
      greedySelectedIds: greedyResult.selectedCandidateIds,
      greedyTotalCostBrl: greedyResult.totalCostBrl,
      gainOverGreedyAbs,
      gainOverGreedyPct,
      exactEliminatedShadowCells: finalMetrics.eliminatedShadowCells,
      greedyEliminatedShadowCells: greedyResult.eliminatedShadowCells,
      exactUncertaintyReductionPct: finalMetrics.uncertaintyReductionPct,
      greedyUncertaintyReductionPct: greedyResult.uncertaintyReductionPct,
    },
    lpFormulationSummary,
    infeasibilityDiagnostics: null,
  };
}

export const optimizeSamplingMesh = optimizeSamplingMeshExact;
