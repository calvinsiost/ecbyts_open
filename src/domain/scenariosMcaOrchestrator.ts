// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-044).

/**
 * Remediation & Operational Scenario Comparison Orchestrator and Multi-Criteria
 * Decision Analysis (MCA) Engine — Clean-Room Implementation.
 *
 * Design principles:
 * - Orchestrates without re-implementing domain solvers: accepts injected evaluator
 *   functions or pre-evaluated metric vectors over immutable baseline states.
 * - Enforces regulatory/engineering hard constraints (`hardFloor`, `hardCeiling`)
 *   strictly BEFORE normalization and ideal-point derivation, preventing infeasible
 *   scenarios from winning or distorting feasible TOPSIS distances.
 * - Combines TOPSIS (Hwang & Yoon Euclidean vector normalization), Normalized
 *   Weighted Sum (Min-Max SAW), Pareto non-dominance frontier analysis, and
 *   One-At-A-Time (OAT) weight sensitivity analysis.
 */

export const SCENARIOS_MCA_SCHEMA_VERSION = 'ecbt.scenarios.mca/1.0.0' as const;
export const DEFAULT_SENSITIVITY_PERTURBATION_PCT = 20;
const NUMERIC_TOLERANCE = 1e-12;

// ---------------------------------------------------------------------------
// Public Types & Validation Contracts
// ---------------------------------------------------------------------------

export type McaCriterionDirection = 'benefit_higher_better' | 'cost_lower_better';

export type McaRankingMethod = 'topsis' | 'weighted_sum';

export type HardConstraintBoundKind = 'hard_floor' | 'hard_ceiling';

export type SensitivityPerturbationDirection = 'decrease' | 'increase';

export type McaValidationErrorCode =
  | 'MCA_EMPTY_ALTERNATIVES'
  | 'MCA_EMPTY_CRITERIA'
  | 'MCA_EMPTY_IDENTIFIER'
  | 'MCA_DUPLICATE_SCENARIO_ID'
  | 'MCA_DUPLICATE_CRITERION_ID'
  | 'MCA_INVALID_WEIGHT'
  | 'MCA_INVALID_CONSTRAINT_RANGE'
  | 'MCA_MISSING_OR_NONFINITE_METRIC'
  | 'MCA_INVALID_PERTURBATION_PCT'
  | 'MCA_EVALUATOR_FAILED';

export interface McaValidationIssue {
  readonly code: McaValidationErrorCode;
  readonly message: string;
  readonly scenarioId?: string;
  readonly criterionId?: string;
}

export class McaOrchestrationError extends Error {
  readonly code: McaValidationErrorCode;
  readonly issues: readonly McaValidationIssue[];

  constructor(
    code: McaValidationErrorCode,
    message: string,
    issues: readonly McaValidationIssue[],
    cause?: unknown,
  ) {
    if (cause !== undefined) {
      super(message, { cause });
    } else {
      super(message);
    }
    this.name = 'McaOrchestrationError';
    this.code = code;
    this.issues = Object.freeze([...issues]);
  }
}

export interface McaCriterionSpec {
  readonly id: string;
  readonly label: string;
  readonly weight: number;
  readonly direction: McaCriterionDirection;
  readonly hardFloor?: number;
  readonly hardCeiling?: number;
  readonly unit?: string;
  readonly description?: string;
}

export interface ScenarioAlternativeInput {
  readonly scenarioId: string;
  readonly label: string;
  readonly metrics: Readonly<Record<string, number>>;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

export interface HardConstraintViolation {
  readonly criterionId: string;
  readonly criterionLabel: string;
  readonly boundKind: HardConstraintBoundKind;
  readonly limit: number;
  readonly actualValue: number;
  readonly exceedance: number;
  readonly message: string;
}

export interface NormalizedCriterionWeight {
  readonly criterionId: string;
  readonly label: string;
  readonly rawWeight: number;
  readonly normalizedWeight: number;
  readonly direction: McaCriterionDirection;
  readonly hardFloor?: number;
  readonly hardCeiling?: number;
  readonly unit?: string;
}

export interface ParetoFrontierResult {
  readonly paretoOptimalIds: readonly string[];
  readonly dominatedScenarioIds: readonly string[];
  readonly dominatedByMap: Readonly<Record<string, readonly string[]>>;
}

export interface TopsisRankedScenario {
  readonly scenarioId: string;
  readonly label: string;
  readonly feasible: boolean;
  readonly rank: number | null;
  readonly weightedSumRank: number | null;
  readonly closenessCoefficient: number;
  readonly weightedSumScore: number;
  readonly distanceToIdealPositive: number | null;
  readonly distanceToIdealNegative: number | null;
  readonly isParetoOptimal: boolean;
  readonly dominatedByScenarioIds: readonly string[];
  readonly violations: readonly HardConstraintViolation[];
  readonly rawMetrics: Readonly<Record<string, number>>;
  readonly vectorNormalizedMetrics: Readonly<Record<string, number>>;
  readonly weightedNormalizedMetrics: Readonly<Record<string, number>>;
  readonly minMaxNormalizedMetrics: Readonly<Record<string, number>>;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

export interface McaDecisionReport {
  readonly schemaVersion: typeof SCENARIOS_MCA_SCHEMA_VERSION;
  readonly method: McaRankingMethod;
  readonly totalAlternatives: number;
  readonly feasibleCount: number;
  readonly infeasibleCount: number;
  readonly winnerScenarioId: string | null;
  readonly weightedSumWinnerScenarioId: string | null;
  readonly methodAgreement: boolean;
  readonly paretoOptimalIds: readonly string[];
  readonly dominatedScenarioIds: readonly string[];
  readonly feasibleScenarioIds: readonly string[];
  readonly infeasibleScenarioIds: readonly string[];
  readonly normalizedCriteria: readonly NormalizedCriterionWeight[];
  readonly vectorNorms: Readonly<Record<string, number>>;
  readonly idealPositive: Readonly<Record<string, number>>;
  readonly idealNegative: Readonly<Record<string, number>>;
  readonly rankedScenarios: readonly TopsisRankedScenario[];
}

export interface SensitivityFlipFinding {
  readonly criterionId: string;
  readonly criterionLabel: string;
  readonly direction: SensitivityPerturbationDirection;
  readonly perturbationPct: number;
  readonly originalNormalizedWeight: number;
  readonly perturbedNormalizedWeight: number;
  readonly baselineWinnerScenarioId: string | null;
  readonly newWinnerScenarioId: string | null;
  readonly baselineWinnerCloseness: number;
  readonly newWinnerCloseness: number;
  readonly fullRankingAfterPerturbation: readonly string[];
  readonly summary: string;
}

export interface SensitivityTrialSummary {
  readonly criterionId: string;
  readonly direction: SensitivityPerturbationDirection;
  readonly perturbationPct: number;
  readonly perturbedNormalizedWeight: number;
  readonly winnerScenarioId: string | null;
  readonly winnerChanged: boolean;
  readonly topTwoClosenessGap: number | null;
  readonly feasibleOrder: readonly string[];
}

export interface WeightSensitivityReport {
  readonly schemaVersion: typeof SCENARIOS_MCA_SCHEMA_VERSION;
  readonly perturbationPct: number;
  readonly baselineWinnerScenarioId: string | null;
  readonly rankStable: boolean;
  readonly fullOrderStable: boolean;
  readonly trialsEvaluated: number;
  readonly flipFindings: readonly SensitivityFlipFinding[];
  readonly mostSensitiveCriterionId: string | null;
  readonly minTopTwoClosenessGap: number | null;
  readonly trials: readonly SensitivityTrialSummary[];
  readonly baselineReport: McaDecisionReport;
}

export interface ScenarioBaselineSpec<TState> {
  readonly scenarioId: string;
  readonly label: string;
  readonly state: TState;
  readonly criteria?: readonly McaCriterionSpec[];
  readonly metadata?: Readonly<Record<string, unknown>>;
}

export interface ScenarioVariantSpec<TState> {
  readonly scenarioId: string;
  readonly label: string;
  readonly applyModifier: (baselineState: TState) => TState;
  readonly description?: string;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

export interface ScenarioEvaluationContext {
  readonly scenarioId: string;
  readonly label: string;
  readonly isBaseline: boolean;
}

export interface ScenarioEvaluationResult {
  readonly metrics: Readonly<Record<string, number>>;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

export type ScenarioEvaluatorFn<TState> = (
  state: TState,
  context: ScenarioEvaluationContext,
) => ScenarioEvaluationResult | Readonly<Record<string, number>>;

export interface ScenarioComparisonOptions {
  readonly criteria?: readonly McaCriterionSpec[];
  readonly includeBaselineInRanking?: boolean;
  readonly runSensitivity?: boolean;
  readonly sensitivityPerturbationPct?: number;
}

export type DeltaImprovementStatus =
  | 'improved'
  | 'worsened'
  | 'unchanged'
  | 'unknown_direction';

export interface ScenarioMetricDelta {
  readonly criterionId: string;
  readonly baselineValue: number;
  readonly scenarioValue: number;
  readonly absoluteDelta: number;
  readonly relativeDeltaPct: number | null;
  readonly direction?: McaCriterionDirection;
  readonly improvementStatus: DeltaImprovementStatus;
}

export interface ScenarioComparisonRow<TState> {
  readonly scenarioId: string;
  readonly label: string;
  readonly isBaseline: boolean;
  readonly evaluatedState: TState;
  readonly metrics: Readonly<Record<string, number>>;
  readonly deltaVsBaseline: Readonly<Record<string, ScenarioMetricDelta>>;
  readonly metadata?: Readonly<Record<string, unknown>>;
  readonly mcaResult: TopsisRankedScenario | null;
}

export interface ScenarioComparisonReport<TState> {
  readonly schemaVersion: typeof SCENARIOS_MCA_SCHEMA_VERSION;
  readonly baselineScenarioId: string;
  readonly criteriaSource: 'explicit' | 'inferred_equal_weight';
  readonly scenarios: readonly ScenarioComparisonRow<TState>[];
  readonly deltaVsBaseline: Readonly<
    Record<string, Readonly<Record<string, ScenarioMetricDelta>>>
  >;
  readonly mcaReport: McaDecisionReport;
  readonly sensitivityReport: WeightSensitivityReport | null;
}

// ---------------------------------------------------------------------------
// Internal Deterministic Helpers & Input Validation
// ---------------------------------------------------------------------------

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function clampUnitInterval(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function readMetricValue(
  metrics: Readonly<Record<string, number>>,
  criterionId: string,
): number | undefined {
  if (!Object.prototype.hasOwnProperty.call(metrics, criterionId)) {
    return undefined;
  }
  const value = metrics[criterionId];
  return isFiniteNumber(value) ? value : undefined;
}

function cloneStateImmutably<TState>(state: TState): TState {
  if (state === null || typeof state !== 'object') {
    return state;
  }
  try {
    return structuredClone(state);
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new McaOrchestrationError(
      'MCA_EVALUATOR_FAILED',
      `Failed to clone baseline state immutably: ${reason}`,
      [
        {
          code: 'MCA_EVALUATOR_FAILED',
          message: `Baseline state must be cloneable for immutable scenario orchestration: ${reason}`,
        },
      ],
      err,
    );
  }
}

function validateMcaInputs(
  alternatives: readonly ScenarioAlternativeInput[],
  criteria: readonly McaCriterionSpec[],
): void {
  const issues: McaValidationIssue[] = [];

  if (alternatives.length === 0) {
    issues.push({
      code: 'MCA_EMPTY_ALTERNATIVES',
      message: 'At least one scenario alternative is required for MCA evaluation.',
    });
  }

  if (criteria.length === 0) {
    issues.push({
      code: 'MCA_EMPTY_CRITERIA',
      message: 'At least one MCA criterion specification is required.',
    });
  }

  const seenCriteria = new Set<string>();
  for (const criterion of criteria) {
    const trimmedId = criterion.id.trim();
    if (trimmedId.length === 0) {
      issues.push({
        code: 'MCA_EMPTY_IDENTIFIER',
        message: 'Criterion id must be a non-empty string.',
      });
    } else if (seenCriteria.has(criterion.id)) {
      issues.push({
        code: 'MCA_DUPLICATE_CRITERION_ID',
        criterionId: criterion.id,
        message: `Duplicate criterion id "${criterion.id}".`,
      });
    } else {
      seenCriteria.add(criterion.id);
    }

    if (!isFiniteNumber(criterion.weight) || criterion.weight <= 0) {
      issues.push({
        code: 'MCA_INVALID_WEIGHT',
        criterionId: criterion.id,
        message: `Criterion "${criterion.id}" must have a finite positive weight (> 0).`,
      });
    }

    if (criterion.hardFloor !== undefined && !isFiniteNumber(criterion.hardFloor)) {
      issues.push({
        code: 'MCA_INVALID_CONSTRAINT_RANGE',
        criterionId: criterion.id,
        message: `Criterion "${criterion.id}" has a non-finite hardFloor.`,
      });
    }

    if (criterion.hardCeiling !== undefined && !isFiniteNumber(criterion.hardCeiling)) {
      issues.push({
        code: 'MCA_INVALID_CONSTRAINT_RANGE',
        criterionId: criterion.id,
        message: `Criterion "${criterion.id}" has a non-finite hardCeiling.`,
      });
    }

    if (
      criterion.hardFloor !== undefined &&
      criterion.hardCeiling !== undefined &&
      isFiniteNumber(criterion.hardFloor) &&
      isFiniteNumber(criterion.hardCeiling) &&
      criterion.hardFloor > criterion.hardCeiling
    ) {
      issues.push({
        code: 'MCA_INVALID_CONSTRAINT_RANGE',
        criterionId: criterion.id,
        message: `Criterion "${criterion.id}" has hardFloor (${criterion.hardFloor}) greater than hardCeiling (${criterion.hardCeiling}).`,
      });
    }
  }

  const seenScenarios = new Set<string>();
  for (const alt of alternatives) {
    const trimmedId = alt.scenarioId.trim();
    if (trimmedId.length === 0) {
      issues.push({
        code: 'MCA_EMPTY_IDENTIFIER',
        message: 'Scenario scenarioId must be a non-empty string.',
      });
    } else if (seenScenarios.has(alt.scenarioId)) {
      issues.push({
        code: 'MCA_DUPLICATE_SCENARIO_ID',
        scenarioId: alt.scenarioId,
        message: `Duplicate scenarioId "${alt.scenarioId}".`,
      });
    } else {
      seenScenarios.add(alt.scenarioId);
    }

    for (const criterion of criteria) {
      const metricVal = readMetricValue(alt.metrics, criterion.id);
      if (metricVal === undefined) {
        issues.push({
          code: 'MCA_MISSING_OR_NONFINITE_METRIC',
          scenarioId: alt.scenarioId,
          criterionId: criterion.id,
          message: `Scenario "${alt.scenarioId}" is missing a finite numeric metric for criterion "${criterion.id}".`,
        });
      }
    }
  }

  const firstIssue = issues[0];
  if (firstIssue !== undefined) {
    throw new McaOrchestrationError(
      firstIssue.code,
      `Invalid MCA input (${issues.length} issue${issues.length === 1 ? '' : 's'}): ${firstIssue.message}`,
      issues,
    );
  }
}

function normalizeCriteriaWeights(
  criteria: readonly McaCriterionSpec[],
): readonly NormalizedCriterionWeight[] {
  let totalWeight = 0;
  for (const criterion of criteria) {
    totalWeight += criterion.weight;
  }

  return criteria.map((criterion) => {
    const base: NormalizedCriterionWeight = {
      criterionId: criterion.id,
      label: criterion.label,
      rawWeight: criterion.weight,
      normalizedWeight: criterion.weight / totalWeight,
      direction: criterion.direction,
      ...(criterion.hardFloor !== undefined ? { hardFloor: criterion.hardFloor } : {}),
      ...(criterion.hardCeiling !== undefined ? { hardCeiling: criterion.hardCeiling } : {}),
      ...(criterion.unit !== undefined ? { unit: criterion.unit } : {}),
    };
    return base;
  });
}

function evaluateHardConstraintsForScenario(
  alternative: ScenarioAlternativeInput,
  criteria: readonly McaCriterionSpec[],
): readonly HardConstraintViolation[] {
  const violations: HardConstraintViolation[] = [];

  for (const criterion of criteria) {
    const value = readMetricValue(alternative.metrics, criterion.id);
    if (value === undefined) continue;

    if (criterion.hardFloor !== undefined && value < criterion.hardFloor) {
      const exceedance = normalizeZero(criterion.hardFloor - value);
      violations.push({
        criterionId: criterion.id,
        criterionLabel: criterion.label,
        boundKind: 'hard_floor',
        limit: criterion.hardFloor,
        actualValue: value,
        exceedance,
        message: `Criterion "${criterion.label}" (${criterion.id}) value ${value} is below mandatory hardFloor ${criterion.hardFloor}.`,
      });
    }

    if (criterion.hardCeiling !== undefined && value > criterion.hardCeiling) {
      const exceedance = normalizeZero(value - criterion.hardCeiling);
      violations.push({
        criterionId: criterion.id,
        criterionLabel: criterion.label,
        boundKind: 'hard_ceiling',
        limit: criterion.hardCeiling,
        actualValue: value,
        exceedance,
        message: `Criterion "${criterion.label}" (${criterion.id}) value ${value} exceeds mandatory hardCeiling ${criterion.hardCeiling}.`,
      });
    }
  }

  return violations;
}

function extractRawMetricsForCriteria(
  alternative: ScenarioAlternativeInput,
  criteria: readonly McaCriterionSpec[],
): Readonly<Record<string, number>> {
  const extracted: Record<string, number> = {};
  for (const criterion of criteria) {
    const value = readMetricValue(alternative.metrics, criterion.id);
    if (value !== undefined) {
      extracted[criterion.id] = normalizeZero(value);
    }
  }
  return extracted;
}

// ---------------------------------------------------------------------------
// Pareto Non-Dominance Analysis
// ---------------------------------------------------------------------------

function strictlyDominates(
  candidateA: ScenarioAlternativeInput,
  candidateB: ScenarioAlternativeInput,
  criteria: readonly McaCriterionSpec[],
): boolean {
  let strictlyBetterInAtLeastOne = false;

  for (const criterion of criteria) {
    const valA = readMetricValue(candidateA.metrics, criterion.id);
    const valB = readMetricValue(candidateB.metrics, criterion.id);
    if (valA === undefined || valB === undefined) {
      return false;
    }

    if (criterion.direction === 'benefit_higher_better') {
      if (valA < valB - NUMERIC_TOLERANCE) {
        return false;
      }
      if (valA > valB + NUMERIC_TOLERANCE) {
        strictlyBetterInAtLeastOne = true;
      }
    } else {
      if (valA > valB + NUMERIC_TOLERANCE) {
        return false;
      }
      if (valA < valB - NUMERIC_TOLERANCE) {
        strictlyBetterInAtLeastOne = true;
      }
    }
  }

  return strictlyBetterInAtLeastOne;
}

/**
 * Identifies the Pareto-optimal (non-dominated) set among a set of feasible
 * alternatives and records the exact dominators for every strictly dominated scenario.
 */
export function identifyParetoFrontier(
  feasibleAlternatives: readonly ScenarioAlternativeInput[],
  criteria: readonly McaCriterionSpec[],
): ParetoFrontierResult {
  const paretoOptimalIds: string[] = [];
  const dominatedScenarioIds: string[] = [];
  const dominatedByMap: Record<string, readonly string[]> = {};

  for (let i = 0; i < feasibleAlternatives.length; i++) {
    const target = feasibleAlternatives[i];
    if (target === undefined) continue;

    const dominators: string[] = [];
    for (let j = 0; j < feasibleAlternatives.length; j++) {
      if (i === j) continue;
      const challenger = feasibleAlternatives[j];
      if (challenger === undefined) continue;
      if (strictlyDominates(challenger, target, criteria)) {
        dominators.push(challenger.scenarioId);
      }
    }

    dominatedByMap[target.scenarioId] = dominators;
    if (dominators.length === 0) {
      paretoOptimalIds.push(target.scenarioId);
    } else {
      dominatedScenarioIds.push(target.scenarioId);
    }
  }

  return {
    paretoOptimalIds,
    dominatedScenarioIds,
    dominatedByMap,
  };
}

// ---------------------------------------------------------------------------
// Core MCA Solver (Shared TOPSIS + Normalized Weighted Sum Kernel)
// ---------------------------------------------------------------------------

interface InternalFeasibleScoreRecord {
  readonly alt: ScenarioAlternativeInput;
  readonly rawMetrics: Readonly<Record<string, number>>;
  readonly vectorNormalizedMetrics: Readonly<Record<string, number>>;
  readonly weightedNormalizedMetrics: Readonly<Record<string, number>>;
  readonly minMaxNormalizedMetrics: Readonly<Record<string, number>>;
  readonly distanceToIdealPositive: number;
  readonly distanceToIdealNegative: number;
  readonly closenessCoefficient: number;
  readonly weightedSumScore: number;
  readonly isParetoOptimal: boolean;
  readonly dominatedByScenarioIds: readonly string[];
}

function compareTopsisFeasible(
  a: InternalFeasibleScoreRecord,
  b: InternalFeasibleScoreRecord,
): number {
  const closenessDiff = b.closenessCoefficient - a.closenessCoefficient;
  if (Math.abs(closenessDiff) > NUMERIC_TOLERANCE) {
    return closenessDiff;
  }
  const sawDiff = b.weightedSumScore - a.weightedSumScore;
  if (Math.abs(sawDiff) > NUMERIC_TOLERANCE) {
    return sawDiff;
  }
  return a.alt.scenarioId.localeCompare(b.alt.scenarioId);
}

function compareWeightedSumFeasible(
  a: InternalFeasibleScoreRecord,
  b: InternalFeasibleScoreRecord,
): number {
  const sawDiff = b.weightedSumScore - a.weightedSumScore;
  if (Math.abs(sawDiff) > NUMERIC_TOLERANCE) {
    return sawDiff;
  }
  const closenessDiff = b.closenessCoefficient - a.closenessCoefficient;
  if (Math.abs(closenessDiff) > NUMERIC_TOLERANCE) {
    return closenessDiff;
  }
  return a.alt.scenarioId.localeCompare(b.alt.scenarioId);
}

function evaluateScenariosWithMethod(
  alternatives: readonly ScenarioAlternativeInput[],
  criteria: readonly McaCriterionSpec[],
  primaryMethod: McaRankingMethod,
): McaDecisionReport {
  validateMcaInputs(alternatives, criteria);

  const normalizedCriteria = normalizeCriteriaWeights(criteria);

  const feasibleInputs: ScenarioAlternativeInput[] = [];
  const infeasibleEntries: Array<{
    readonly alt: ScenarioAlternativeInput;
    readonly violations: readonly HardConstraintViolation[];
  }> = [];

  for (const alt of alternatives) {
    const violations = evaluateHardConstraintsForScenario(alt, criteria);
    if (violations.length === 0) {
      feasibleInputs.push(alt);
    } else {
      infeasibleEntries.push({ alt, violations });
    }
  }

  // Sort infeasible scenarios deterministically (fewest violations first, then scenarioId).
  infeasibleEntries.sort((a, b) => {
    const vDiff = a.violations.length - b.violations.length;
    if (vDiff !== 0) return vDiff;
    return a.alt.scenarioId.localeCompare(b.alt.scenarioId);
  });

  const vectorNorms: Record<string, number> = {};
  const idealPositive: Record<string, number> = {};
  const idealNegative: Record<string, number> = {};

  if (feasibleInputs.length === 0) {
    const infeasibleRanked: TopsisRankedScenario[] = infeasibleEntries.map(
      ({ alt, violations }) => ({
        scenarioId: alt.scenarioId,
        label: alt.label,
        feasible: false,
        rank: null,
        weightedSumRank: null,
        closenessCoefficient: 0,
        weightedSumScore: 0,
        distanceToIdealPositive: null,
        distanceToIdealNegative: null,
        isParetoOptimal: false,
        dominatedByScenarioIds: [],
        violations,
        rawMetrics: extractRawMetricsForCriteria(alt, criteria),
        vectorNormalizedMetrics: {},
        weightedNormalizedMetrics: {},
        minMaxNormalizedMetrics: {},
        ...(alt.metadata !== undefined ? { metadata: alt.metadata } : {}),
      }),
    );

    return {
      schemaVersion: SCENARIOS_MCA_SCHEMA_VERSION,
      method: primaryMethod,
      totalAlternatives: alternatives.length,
      feasibleCount: 0,
      infeasibleCount: infeasibleEntries.length,
      winnerScenarioId: null,
      weightedSumWinnerScenarioId: null,
      methodAgreement: true,
      paretoOptimalIds: [],
      dominatedScenarioIds: [],
      feasibleScenarioIds: [],
      infeasibleScenarioIds: infeasibleEntries.map((entry) => entry.alt.scenarioId),
      normalizedCriteria,
      vectorNorms,
      idealPositive,
      idealNegative,
      rankedScenarios: infeasibleRanked,
    };
  }

  // Step 1: Compute per-criterion Euclidean vector norms and min/max spans on FEASIBLE set only.
  const minByCriterion: Record<string, number> = {};
  const maxByCriterion: Record<string, number> = {};

  for (const normCrit of normalizedCriteria) {
    const cId = normCrit.criterionId;
    let sumSquares = 0;
    let minVal = Number.POSITIVE_INFINITY;
    let maxVal = Number.NEGATIVE_INFINITY;

    for (const alt of feasibleInputs) {
      const value = readMetricValue(alt.metrics, cId) ?? 0;
      sumSquares += value * value;
      if (value < minVal) minVal = value;
      if (value > maxVal) maxVal = value;
    }

    vectorNorms[cId] = Math.sqrt(sumSquares);
    minByCriterion[cId] = minVal;
    maxByCriterion[cId] = maxVal;
  }

  // Step 2: Build vector-normalized, weighted-normalized, and min-max normalized matrices.
  const perScenarioRaw: Array<Readonly<Record<string, number>>> = [];
  const perScenarioVectorNorm: Array<Readonly<Record<string, number>>> = [];
  const perScenarioWeightedNorm: Array<Readonly<Record<string, number>>> = [];
  const perScenarioMinMaxNorm: Array<Readonly<Record<string, number>>> = [];

  for (const alt of feasibleInputs) {
    const rawMetrics: Record<string, number> = {};
    const vecMetrics: Record<string, number> = {};
    const weightedMetrics: Record<string, number> = {};
    const minMaxMetrics: Record<string, number> = {};

    for (const normCrit of normalizedCriteria) {
      const cId = normCrit.criterionId;
      const x = normalizeZero(readMetricValue(alt.metrics, cId) ?? 0);
      const norm = vectorNorms[cId] ?? 0;
      const r = norm > NUMERIC_TOLERANCE ? x / norm : 0;
      const v = normCrit.normalizedWeight * r;

      const minVal = minByCriterion[cId] ?? x;
      const maxVal = maxByCriterion[cId] ?? x;
      const span = maxVal - minVal;
      let u: number;
      if (span <= NUMERIC_TOLERANCE) {
        u = 1;
      } else if (normCrit.direction === 'benefit_higher_better') {
        u = (x - minVal) / span;
      } else {
        u = (maxVal - x) / span;
      }

      rawMetrics[cId] = x;
      vecMetrics[cId] = normalizeZero(r);
      weightedMetrics[cId] = normalizeZero(v);
      minMaxMetrics[cId] = clampUnitInterval(u);
    }

    perScenarioRaw.push(rawMetrics);
    perScenarioVectorNorm.push(vecMetrics);
    perScenarioWeightedNorm.push(weightedMetrics);
    perScenarioMinMaxNorm.push(minMaxMetrics);
  }

  // Step 3: Determine Ideal Positive (A+) and Ideal Negative (A-) per criterion.
  for (const normCrit of normalizedCriteria) {
    const cId = normCrit.criterionId;
    let minV = Number.POSITIVE_INFINITY;
    let maxV = Number.NEGATIVE_INFINITY;

    for (const weightedMetrics of perScenarioWeightedNorm) {
      const v = weightedMetrics[cId] ?? 0;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }

    if (normCrit.direction === 'benefit_higher_better') {
      idealPositive[cId] = normalizeZero(maxV);
      idealNegative[cId] = normalizeZero(minV);
    } else {
      idealPositive[cId] = normalizeZero(minV);
      idealNegative[cId] = normalizeZero(maxV);
    }
  }

  // Step 4: Pareto non-dominance frontier across feasible alternatives.
  const pareto = identifyParetoFrontier(feasibleInputs, criteria);
  const paretoSet = new Set(pareto.paretoOptimalIds);

  // Step 5: Compute Euclidean separation distances D+, D-, TOPSIS C_i, and SAW score.
  const feasibleRecords: InternalFeasibleScoreRecord[] = [];

  for (let i = 0; i < feasibleInputs.length; i++) {
    const alt = feasibleInputs[i];
    const rawMetrics = perScenarioRaw[i];
    const vecMetrics = perScenarioVectorNorm[i];
    const weightedMetrics = perScenarioWeightedNorm[i];
    const minMaxMetrics = perScenarioMinMaxNorm[i];
    if (
      alt === undefined ||
      rawMetrics === undefined ||
      vecMetrics === undefined ||
      weightedMetrics === undefined ||
      minMaxMetrics === undefined
    ) {
      continue;
    }

    let sumSqPos = 0;
    let sumSqNeg = 0;
    let sawScore = 0;

    for (const normCrit of normalizedCriteria) {
      const cId = normCrit.criterionId;
      const v = weightedMetrics[cId] ?? 0;
      const aPos = idealPositive[cId] ?? 0;
      const aNeg = idealNegative[cId] ?? 0;
      const dPos = v - aPos;
      const dNeg = v - aNeg;
      sumSqPos += dPos * dPos;
      sumSqNeg += dNeg * dNeg;

      const u = minMaxMetrics[cId] ?? 0;
      sawScore += normCrit.normalizedWeight * u;
    }

    const distanceToIdealPositive = Math.sqrt(sumSqPos);
    const distanceToIdealNegative = Math.sqrt(sumSqNeg);
    const denom = distanceToIdealPositive + distanceToIdealNegative;
    const closenessCoefficient =
      denom > NUMERIC_TOLERANCE
        ? clampUnitInterval(distanceToIdealNegative / denom)
        : 1;

    feasibleRecords.push({
      alt,
      rawMetrics,
      vectorNormalizedMetrics: vecMetrics,
      weightedNormalizedMetrics: weightedMetrics,
      minMaxNormalizedMetrics: minMaxMetrics,
      distanceToIdealPositive,
      distanceToIdealNegative,
      closenessCoefficient,
      weightedSumScore: clampUnitInterval(sawScore),
      isParetoOptimal: paretoSet.has(alt.scenarioId),
      dominatedByScenarioIds: pareto.dominatedByMap[alt.scenarioId] ?? [],
    });
  }

  // Step 6: Assign TOPSIS ranks and Normalized Weighted Sum (SAW) ranks.
  const sortedByTopsis = [...feasibleRecords].sort(compareTopsisFeasible);
  const sortedBySaw = [...feasibleRecords].sort(compareWeightedSumFeasible);

  const topsisRankMap = new Map<string, number>();
  sortedByTopsis.forEach((rec, index) => {
    topsisRankMap.set(rec.alt.scenarioId, index + 1);
  });

  const sawRankMap = new Map<string, number>();
  sortedBySaw.forEach((rec, index) => {
    sawRankMap.set(rec.alt.scenarioId, index + 1);
  });

  const orderedFeasible = primaryMethod === 'topsis' ? sortedByTopsis : sortedBySaw;

  const feasibleRanked: TopsisRankedScenario[] = orderedFeasible.map((rec, index) => {
    const primaryRank = index + 1;
    const sawRank = sawRankMap.get(rec.alt.scenarioId) ?? primaryRank;
    const topsisRank = topsisRankMap.get(rec.alt.scenarioId) ?? primaryRank;

    return {
      scenarioId: rec.alt.scenarioId,
      label: rec.alt.label,
      feasible: true,
      rank: primaryMethod === 'topsis' ? topsisRank : primaryRank,
      weightedSumRank: sawRank,
      closenessCoefficient: rec.closenessCoefficient,
      weightedSumScore: rec.weightedSumScore,
      distanceToIdealPositive: rec.distanceToIdealPositive,
      distanceToIdealNegative: rec.distanceToIdealNegative,
      isParetoOptimal: rec.isParetoOptimal,
      dominatedByScenarioIds: rec.dominatedByScenarioIds,
      violations: [],
      rawMetrics: rec.rawMetrics,
      vectorNormalizedMetrics: rec.vectorNormalizedMetrics,
      weightedNormalizedMetrics: rec.weightedNormalizedMetrics,
      minMaxNormalizedMetrics: rec.minMaxNormalizedMetrics,
      ...(rec.alt.metadata !== undefined ? { metadata: rec.alt.metadata } : {}),
    };
  });

  const infeasibleRanked: TopsisRankedScenario[] = infeasibleEntries.map(
    ({ alt, violations }) => ({
      scenarioId: alt.scenarioId,
      label: alt.label,
      feasible: false,
      rank: null,
      weightedSumRank: null,
      closenessCoefficient: 0,
      weightedSumScore: 0,
      distanceToIdealPositive: null,
      distanceToIdealNegative: null,
      isParetoOptimal: false,
      dominatedByScenarioIds: [],
      violations,
      rawMetrics: extractRawMetricsForCriteria(alt, criteria),
      vectorNormalizedMetrics: {},
      weightedNormalizedMetrics: {},
      minMaxNormalizedMetrics: {},
      ...(alt.metadata !== undefined ? { metadata: alt.metadata } : {}),
    }),
  );

  const topsisWinnerId = sortedByTopsis[0]?.alt.scenarioId ?? null;
  const sawWinnerId = sortedBySaw[0]?.alt.scenarioId ?? null;
  const primaryWinnerId = primaryMethod === 'topsis' ? topsisWinnerId : sawWinnerId;

  const paretoOrdered = orderedFeasible
    .filter((rec) => rec.isParetoOptimal)
    .map((rec) => rec.alt.scenarioId);
  const dominatedOrdered = orderedFeasible
    .filter((rec) => !rec.isParetoOptimal)
    .map((rec) => rec.alt.scenarioId);

  return {
    schemaVersion: SCENARIOS_MCA_SCHEMA_VERSION,
    method: primaryMethod,
    totalAlternatives: alternatives.length,
    feasibleCount: feasibleRanked.length,
    infeasibleCount: infeasibleRanked.length,
    winnerScenarioId: primaryWinnerId,
    weightedSumWinnerScenarioId: sawWinnerId,
    methodAgreement: topsisWinnerId === sawWinnerId,
    paretoOptimalIds: paretoOrdered,
    dominatedScenarioIds: dominatedOrdered,
    feasibleScenarioIds: feasibleRanked.map((item) => item.scenarioId),
    infeasibleScenarioIds: infeasibleRanked.map((item) => item.scenarioId),
    normalizedCriteria,
    vectorNorms,
    idealPositive,
    idealNegative,
    rankedScenarios: [...feasibleRanked, ...infeasibleRanked],
  };
}

// ---------------------------------------------------------------------------
// Public MCA Entrypoints
// ---------------------------------------------------------------------------

/**
 * Evaluates and ranks environmental/operational scenarios using TOPSIS
 * (Technique for Order of Preference by Similarity to Ideal Solution) with
 * mandatory pre-ranking hard constraint screening, Normalized Weighted Sum
 * cross-checking, and Pareto non-dominance frontier detection.
 */
export function evaluateScenariosTopsis(
  alternatives: readonly ScenarioAlternativeInput[],
  criteria: readonly McaCriterionSpec[],
): McaDecisionReport {
  return evaluateScenariosWithMethod(alternatives, criteria, 'topsis');
}

/**
 * Evaluates and ranks scenarios primarily by Normalized Weighted Sum (Min-Max SAW),
 * while retaining hard constraint screening, Pareto frontier detection, and TOPSIS
 * closeness metrics for cross-method comparison.
 */
export function evaluateScenariosWeightedSum(
  alternatives: readonly ScenarioAlternativeInput[],
  criteria: readonly McaCriterionSpec[],
): McaDecisionReport {
  return evaluateScenariosWithMethod(alternatives, criteria, 'weighted_sum');
}

// ---------------------------------------------------------------------------
// One-At-A-Time Weight Sensitivity Analysis
// ---------------------------------------------------------------------------

/**
 * Perturbs each criterion's raw weight by ±perturbationPct (default ±20%),
 * re-normalizes all weights to sum to 1, re-evaluates TOPSIS, and detects
 * whether the winning scenario changes (`rankStable`, `flipFindings`).
 */
export function runWeightSensitivityAnalysis(
  alternatives: readonly ScenarioAlternativeInput[],
  criteria: readonly McaCriterionSpec[],
  perturbationPct: number = DEFAULT_SENSITIVITY_PERTURBATION_PCT,
): WeightSensitivityReport {
  if (!isFiniteNumber(perturbationPct) || perturbationPct <= 0 || perturbationPct >= 100) {
    throw new McaOrchestrationError(
      'MCA_INVALID_PERTURBATION_PCT',
      `Sensitivity perturbationPct must be a finite number strictly between 0 and 100 (received ${String(perturbationPct)}).`,
      [
        {
          code: 'MCA_INVALID_PERTURBATION_PCT',
          message: `perturbationPct must lie in (0, 100); received ${String(perturbationPct)}.`,
        },
      ],
    );
  }

  const baselineReport = evaluateScenariosTopsis(alternatives, criteria);
  const baselineWinnerId = baselineReport.winnerScenarioId;
  const baselineFeasibleOrder = baselineReport.feasibleScenarioIds;

  const baselineWeightById = new Map<string, number>();
  for (const item of baselineReport.normalizedCriteria) {
    baselineWeightById.set(item.criterionId, item.normalizedWeight);
  }

  const baselineWinnerCloseness =
    baselineReport.rankedScenarios.find(
      (scenario) => scenario.scenarioId === baselineWinnerId && scenario.feasible,
    )?.closenessCoefficient ?? 0;

  const flipFindings: SensitivityFlipFinding[] = [];
  const trials: SensitivityTrialSummary[] = [];
  let fullOrderStable = true;
  let minTopTwoGap: number | null = null;

  let mostSensitiveCriterionId: string | null = null;
  let maxSensitivityImpact = -1;

  const directions: readonly SensitivityPerturbationDirection[] = ['decrease', 'increase'];

  for (let idx = 0; idx < criteria.length; idx++) {
    const criterion = criteria[idx];
    if (criterion === undefined) continue;

    let criterionFlips = 0;
    let criterionMaxMarginDrop = 0;

    for (const direction of directions) {
      const factor =
        direction === 'increase'
          ? 1 + perturbationPct / 100
          : 1 - perturbationPct / 100;

      const perturbedCriteria: McaCriterionSpec[] = criteria.map((c, cIdx) =>
        cIdx === idx ? { ...c, weight: c.weight * factor } : c,
      );

      const perturbedReport = evaluateScenariosTopsis(alternatives, perturbedCriteria);
      const perturbedWinnerId = perturbedReport.winnerScenarioId;
      const perturbedFeasibleOrder = perturbedReport.feasibleScenarioIds;
      const winnerChanged = perturbedWinnerId !== baselineWinnerId;

      if (
        perturbedFeasibleOrder.length !== baselineFeasibleOrder.length ||
        perturbedFeasibleOrder.some((id, pos) => id !== baselineFeasibleOrder[pos])
      ) {
        fullOrderStable = false;
      }

      const perturbedNormWeight =
        perturbedReport.normalizedCriteria.find((c) => c.criterionId === criterion.id)
          ?.normalizedWeight ?? 0;

      const feasibleRows = perturbedReport.rankedScenarios.filter((s) => s.feasible);
      const firstFeasible = feasibleRows[0];
      const secondFeasible = feasibleRows[1];
      const topTwoGap =
        firstFeasible !== undefined && secondFeasible !== undefined
          ? normalizeZero(
              firstFeasible.closenessCoefficient - secondFeasible.closenessCoefficient,
            )
          : null;

      if (topTwoGap !== null && (minTopTwoGap === null || topTwoGap < minTopTwoGap)) {
        minTopTwoGap = topTwoGap;
      }

      const baselineWinnerInPerturbed = feasibleRows.find(
        (s) => s.scenarioId === baselineWinnerId,
      );
      const newWinnerCloseness = firstFeasible?.closenessCoefficient ?? 0;
      const closenessShift = Math.abs(
        (baselineWinnerInPerturbed?.closenessCoefficient ?? 0) - baselineWinnerCloseness,
      );
      if (closenessShift > criterionMaxMarginDrop) {
        criterionMaxMarginDrop = closenessShift;
      }

      trials.push({
        criterionId: criterion.id,
        direction,
        perturbationPct,
        perturbedNormalizedWeight: perturbedNormWeight,
        winnerScenarioId: perturbedWinnerId,
        winnerChanged,
        topTwoClosenessGap: topTwoGap,
        feasibleOrder: perturbedFeasibleOrder,
      });

      if (winnerChanged) {
        criterionFlips += 1;
        const originalNormWeight = baselineWeightById.get(criterion.id) ?? 0;
        const signedPct =
          direction === 'increase' ? `+${perturbationPct}%` : `-${perturbationPct}%`;
        flipFindings.push({
          criterionId: criterion.id,
          criterionLabel: criterion.label,
          direction,
          perturbationPct,
          originalNormalizedWeight: originalNormWeight,
          perturbedNormalizedWeight: perturbedNormWeight,
          baselineWinnerScenarioId: baselineWinnerId,
          newWinnerScenarioId: perturbedWinnerId,
          baselineWinnerCloseness:
            baselineWinnerInPerturbed?.closenessCoefficient ?? baselineWinnerCloseness,
          newWinnerCloseness,
          fullRankingAfterPerturbation: perturbedFeasibleOrder,
          summary: `Perturbing "${criterion.label}" (${criterion.id}) by ${signedPct} flipped winner from "${String(baselineWinnerId)}" to "${String(perturbedWinnerId)}".`,
        });
      }
    }

    const impactScore = criterionFlips * 10 + criterionMaxMarginDrop;
    if (impactScore > maxSensitivityImpact) {
      maxSensitivityImpact = impactScore;
      mostSensitiveCriterionId = criterion.id;
    }
  }

  return {
    schemaVersion: SCENARIOS_MCA_SCHEMA_VERSION,
    perturbationPct,
    baselineWinnerScenarioId: baselineWinnerId,
    rankStable: flipFindings.length === 0,
    fullOrderStable,
    trialsEvaluated: trials.length,
    flipFindings,
    mostSensitiveCriterionId:
      baselineReport.feasibleCount < 2 ? null : mostSensitiveCriterionId,
    minTopTwoClosenessGap: minTopTwoGap,
    trials,
    baselineReport,
  };
}

// ---------------------------------------------------------------------------
// Scenario Comparison Orchestrator ("Orchestrate, Do Not Re-implement")
// ---------------------------------------------------------------------------

function isScenarioEvaluationResult(
  output: ScenarioEvaluationResult | Readonly<Record<string, number>>,
): output is ScenarioEvaluationResult {
  if (typeof output !== 'object' || output === null) return false;
  if (!Object.prototype.hasOwnProperty.call(output, 'metrics')) return false;
  const candidate = (output as { readonly metrics?: unknown }).metrics;
  return (
    typeof candidate === 'object' &&
    candidate !== null &&
    !Array.isArray(candidate)
  );
}

function invokeInjectedEvaluator<TState>(
  evaluatorFn: ScenarioEvaluatorFn<TState>,
  state: TState,
  context: ScenarioEvaluationContext,
): ScenarioEvaluationResult {
  let rawOutput: ScenarioEvaluationResult | Readonly<Record<string, number>>;
  try {
    rawOutput = evaluatorFn(state, context);
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new McaOrchestrationError(
      'MCA_EVALUATOR_FAILED',
      `Injected evaluator failed for scenario "${context.scenarioId}": ${reason}`,
      [
        {
          code: 'MCA_EVALUATOR_FAILED',
          scenarioId: context.scenarioId,
          message: reason,
        },
      ],
      err,
    );
  }

  if (isScenarioEvaluationResult(rawOutput)) {
    return rawOutput;
  }

  return { metrics: rawOutput };
}

function isCriteriaSpecArray(
  value: readonly McaCriterionSpec[] | ScenarioComparisonOptions | undefined,
): value is readonly McaCriterionSpec[] {
  return Array.isArray(value);
}

function resolveComparisonOptions(
  baselineCriteria: readonly McaCriterionSpec[] | undefined,
  criteriaOrOptions: readonly McaCriterionSpec[] | ScenarioComparisonOptions | undefined,
): {
  readonly explicitCriteria: readonly McaCriterionSpec[] | undefined;
  readonly includeBaselineInRanking: boolean;
  readonly runSensitivity: boolean;
  readonly sensitivityPerturbationPct: number;
} {
  if (isCriteriaSpecArray(criteriaOrOptions)) {
    return {
      explicitCriteria: criteriaOrOptions,
      includeBaselineInRanking: true,
      runSensitivity: true,
      sensitivityPerturbationPct: DEFAULT_SENSITIVITY_PERTURBATION_PCT,
    };
  }

  return {
    explicitCriteria: criteriaOrOptions?.criteria ?? baselineCriteria,
    includeBaselineInRanking: criteriaOrOptions?.includeBaselineInRanking ?? true,
    runSensitivity: criteriaOrOptions?.runSensitivity ?? true,
    sensitivityPerturbationPct:
      criteriaOrOptions?.sensitivityPerturbationPct ?? DEFAULT_SENSITIVITY_PERTURBATION_PCT,
  };
}

function buildInferredCriteriaFromMetrics(
  evaluatedAlternatives: readonly ScenarioAlternativeInput[],
): readonly McaCriterionSpec[] {
  const keySet = new Set<string>();
  for (const alt of evaluatedAlternatives) {
    for (const key of Object.keys(alt.metrics)) {
      keySet.add(key);
    }
  }
  const sortedKeys = [...keySet].sort((a, b) => a.localeCompare(b));
  return sortedKeys.map((key) => ({
    id: key,
    label: key,
    weight: 1,
    direction: 'benefit_higher_better' as const,
  }));
}

function computeDeltaVsBaselineForScenario(
  baselineMetrics: Readonly<Record<string, number>>,
  scenarioMetrics: Readonly<Record<string, number>>,
  directionByCriterion: ReadonlyMap<string, McaCriterionDirection>,
): Readonly<Record<string, ScenarioMetricDelta>> {
  const keys = new Set<string>([
    ...Object.keys(baselineMetrics),
    ...Object.keys(scenarioMetrics),
  ]);
  const sortedKeys = [...keys].sort((a, b) => a.localeCompare(b));

  const deltaMap: Record<string, ScenarioMetricDelta> = {};

  for (const key of sortedKeys) {
    const baseVal = readMetricValue(baselineMetrics, key);
    const scenVal = readMetricValue(scenarioMetrics, key);
    if (baseVal === undefined || scenVal === undefined) continue;

    const absoluteDelta = normalizeZero(scenVal - baseVal);
    let relativeDeltaPct: number | null;
    if (Math.abs(baseVal) <= NUMERIC_TOLERANCE) {
      relativeDeltaPct = Math.abs(scenVal) <= NUMERIC_TOLERANCE ? 0 : null;
    } else {
      relativeDeltaPct = normalizeZero((absoluteDelta / Math.abs(baseVal)) * 100);
    }

    const direction = directionByCriterion.get(key);
    let improvementStatus: DeltaImprovementStatus;
    if (Math.abs(absoluteDelta) <= NUMERIC_TOLERANCE) {
      improvementStatus = 'unchanged';
    } else if (direction === 'benefit_higher_better') {
      improvementStatus = absoluteDelta > 0 ? 'improved' : 'worsened';
    } else if (direction === 'cost_lower_better') {
      improvementStatus = absoluteDelta < 0 ? 'improved' : 'worsened';
    } else {
      improvementStatus = 'unknown_direction';
    }

    deltaMap[key] = {
      criterionId: key,
      baselineValue: normalizeZero(baseVal),
      scenarioValue: normalizeZero(scenVal),
      absoluteDelta,
      relativeDeltaPct,
      ...(direction !== undefined ? { direction } : {}),
      improvementStatus,
    };
  }

  return deltaMap;
}

interface EvaluatedScenarioBundle<TState> {
  readonly scenarioId: string;
  readonly label: string;
  readonly isBaseline: boolean;
  readonly evaluatedState: TState;
  readonly metrics: Readonly<Record<string, number>>;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

/**
 * Orchestrates multi-scenario environmental/operational comparison by applying
 * variant modifiers over an immutable clone of the baseline state, invoking the
 * caller's injected domain evaluator function, computing signed delta tables
 * against the baseline (`deltaVsBaseline`), and producing a full TOPSIS MCA
 * ranking (plus optional weight sensitivity analysis).
 */
export function orchestrateScenarioComparison<TState>(
  baseline: ScenarioBaselineSpec<TState>,
  variants: readonly ScenarioVariantSpec<TState>[],
  evaluatorFn: ScenarioEvaluatorFn<TState>,
  criteriaOrOptions?: readonly McaCriterionSpec[] | ScenarioComparisonOptions,
): ScenarioComparisonReport<TState> {
  const seenIds = new Set<string>();
  const idIssues: McaValidationIssue[] = [];
  if (baseline.scenarioId.trim().length === 0) {
    idIssues.push({
      code: 'MCA_EMPTY_IDENTIFIER',
      message: 'Baseline scenarioId must be a non-empty string.',
    });
  } else {
    seenIds.add(baseline.scenarioId);
  }
  for (const variant of variants) {
    if (variant.scenarioId.trim().length === 0) {
      idIssues.push({
        code: 'MCA_EMPTY_IDENTIFIER',
        message: 'Variant scenarioId must be a non-empty string.',
      });
    } else if (seenIds.has(variant.scenarioId)) {
      idIssues.push({
        code: 'MCA_DUPLICATE_SCENARIO_ID',
        scenarioId: variant.scenarioId,
        message: `Duplicate scenarioId "${variant.scenarioId}" across baseline and variants.`,
      });
    } else {
      seenIds.add(variant.scenarioId);
    }
  }
  const firstIdIssue = idIssues[0];
  if (firstIdIssue !== undefined) {
    throw new McaOrchestrationError(
      firstIdIssue.code,
      `Invalid scenario orchestration identifiers: ${firstIdIssue.message}`,
      idIssues,
    );
  }

  const resolvedOptions = resolveComparisonOptions(baseline.criteria, criteriaOrOptions);

  // Evaluate immutable baseline state.
  const baselineStateClone = cloneStateImmutably(baseline.state);
  const baselineEval = invokeInjectedEvaluator(evaluatorFn, baselineStateClone, {
    scenarioId: baseline.scenarioId,
    label: baseline.label,
    isBaseline: true,
  });

  const baselineMergedMetadata =
    baseline.metadata !== undefined || baselineEval.metadata !== undefined
      ? { ...(baseline.metadata ?? {}), ...(baselineEval.metadata ?? {}) }
      : undefined;

  const bundles: EvaluatedScenarioBundle<TState>[] = [
    {
      scenarioId: baseline.scenarioId,
      label: baseline.label,
      isBaseline: true,
      evaluatedState: baselineStateClone,
      metrics: { ...baselineEval.metrics },
      ...(baselineMergedMetadata !== undefined
        ? { metadata: baselineMergedMetadata }
        : {}),
    },
  ];

  // Apply each variant modifier onto a fresh immutable clone of baseline.state.
  for (const variant of variants) {
    const freshBaselineDraft = cloneStateImmutably(baseline.state);
    let modifiedState: TState;
    try {
      modifiedState = variant.applyModifier(freshBaselineDraft);
    } catch (err: unknown) {
      const reason = err instanceof Error ? err.message : String(err);
      throw new McaOrchestrationError(
        'MCA_EVALUATOR_FAILED',
        `Scenario modifier failed for variant "${variant.scenarioId}": ${reason}`,
        [
          {
            code: 'MCA_EVALUATOR_FAILED',
            scenarioId: variant.scenarioId,
            message: reason,
          },
        ],
        err,
      );
    }

    const evalStateClone = cloneStateImmutably(modifiedState);
    const variantEval = invokeInjectedEvaluator(evaluatorFn, evalStateClone, {
      scenarioId: variant.scenarioId,
      label: variant.label,
      isBaseline: false,
    });

    const variantMergedMetadata =
      variant.metadata !== undefined || variantEval.metadata !== undefined
        ? { ...(variant.metadata ?? {}), ...(variantEval.metadata ?? {}) }
        : undefined;

    bundles.push({
      scenarioId: variant.scenarioId,
      label: variant.label,
      isBaseline: false,
      evaluatedState: evalStateClone,
      metrics: { ...variantEval.metrics },
      ...(variantMergedMetadata !== undefined
        ? { metadata: variantMergedMetadata }
        : {}),
    });
  }

  const rankingBundles = resolvedOptions.includeBaselineInRanking
    ? bundles
    : bundles.filter((bundle) => !bundle.isBaseline);

  const mcaAlternatives: ScenarioAlternativeInput[] = rankingBundles.map((bundle) => ({
    scenarioId: bundle.scenarioId,
    label: bundle.label,
    metrics: bundle.metrics,
    ...(bundle.metadata !== undefined ? { metadata: bundle.metadata } : {}),
  }));

  const criteriaSource: 'explicit' | 'inferred_equal_weight' =
    resolvedOptions.explicitCriteria !== undefined ? 'explicit' : 'inferred_equal_weight';

  const effectiveCriteria =
    resolvedOptions.explicitCriteria !== undefined
      ? resolvedOptions.explicitCriteria
      : buildInferredCriteriaFromMetrics(mcaAlternatives);

  const mcaReport = evaluateScenariosTopsis(mcaAlternatives, effectiveCriteria);

  const sensitivityReport = resolvedOptions.runSensitivity
    ? runWeightSensitivityAnalysis(
        mcaAlternatives,
        effectiveCriteria,
        resolvedOptions.sensitivityPerturbationPct,
      )
    : null;

  const directionByCriterion = new Map<string, McaCriterionDirection>();
  for (const criterion of effectiveCriteria) {
    directionByCriterion.set(criterion.id, criterion.direction);
  }

  const mcaResultByScenarioId = new Map<string, TopsisRankedScenario>();
  for (const ranked of mcaReport.rankedScenarios) {
    mcaResultByScenarioId.set(ranked.scenarioId, ranked);
  }

  const deltaByScenarioId: Record<
    string,
    Readonly<Record<string, ScenarioMetricDelta>>
  > = {};

  const scenarioRows: ScenarioComparisonRow<TState>[] = bundles.map((bundle) => {
    const deltaMap = computeDeltaVsBaselineForScenario(
      baselineEval.metrics,
      bundle.metrics,
      directionByCriterion,
    );
    deltaByScenarioId[bundle.scenarioId] = deltaMap;

    return {
      scenarioId: bundle.scenarioId,
      label: bundle.label,
      isBaseline: bundle.isBaseline,
      evaluatedState: bundle.evaluatedState,
      metrics: bundle.metrics,
      deltaVsBaseline: deltaMap,
      ...(bundle.metadata !== undefined ? { metadata: bundle.metadata } : {}),
      mcaResult: mcaResultByScenarioId.get(bundle.scenarioId) ?? null,
    };
  });

  return {
    schemaVersion: SCENARIOS_MCA_SCHEMA_VERSION,
    baselineScenarioId: baseline.scenarioId,
    criteriaSource,
    scenarios: scenarioRows,
    deltaVsBaseline: deltaByScenarioId,
    mcaReport,
    sensitivityReport,
  };
}
