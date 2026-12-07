// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-054).

import type {
  LinearConstraintSpec,
  LinearProgramModel,
  OptimizationVariableSpec,
} from './exactOptimizationPort.ts';

export type InterventionDomain = 'remediation' | 'ohs_control' | 'hybrid';

export type OhsHierarchyLevel =
  | 'elimination'
  | 'substitution'
  | 'engineering'
  | 'administrative'
  | 'ppe';

export type RemediationOhsObjectiveMode =
  | 'minimize_npv_cost'
  | 'maximize_ecbt_net_gain'
  | 'maximize_risk_reduction';

export type RemediationOhsPlanStatus = 'OPTIMAL' | 'INFEASIBLE';

export type OhsHierarchyAlertCode =
  | 'NONE'
  | 'ISO_45001_LOWER_ORDER_ONLY_WITH_HIGHER_ORDER_ALTERNATIVE'
  | 'ISO_45001_LOWER_ORDER_ONLY_NO_HIGHER_ORDER_ALTERNATIVE'
  | 'NO_FEASIBLE_SOLUTION';

export interface InterventionOptionSpec {
  readonly id: string;
  readonly name: string;
  readonly domain: InterventionDomain;
  readonly ohsHierarchyLevel?: OhsHierarchyLevel;
  readonly capexBrl: number;
  readonly annualOpexBrl: number;
  readonly implementationMonths: number;
  readonly envRiskReduction: number;
  readonly ohsRiskReduction: number;
  readonly liabilityReductionBrl: number;
  readonly mutualExclusionGroupId?: string;
  readonly prerequisiteIds?: readonly string[];
  readonly mandatory?: boolean;
}

export interface RemediationOhsPortfolioRequest {
  readonly projectId: string;
  readonly discountRateAnnual: number;
  readonly horizonYears: number;
  readonly budgetCapexBrl: number;
  readonly budgetTotalNpvBrl?: number;
  readonly regulatoryDeadlineMonths: number;
  readonly baselineEnvironmentalRiskIndex: number;
  readonly targetMaxResidualEnvRisk: number;
  readonly baselineOhsRiskIndex: number;
  readonly targetMaxResidualOhsRisk: number;
  readonly baselineLiabilityBrl: number;
  readonly interventions: readonly InterventionOptionSpec[];
  readonly objectiveMode: RemediationOhsObjectiveMode;
}

export interface SelectedInterventionSummary extends InterventionOptionSpec {
  readonly npvCostBrl: number;
  readonly netEcbtContributionBrl: number;
}

export interface PortfolioValidationIssue {
  readonly code: string;
  readonly field: string;
  readonly message: string;
  readonly entityId?: string;
}

export interface PortfolioValidationResult {
  readonly valid: boolean;
  readonly errors: readonly PortfolioValidationIssue[];
}

export interface OptimalityCertificate {
  readonly isGlobalOptimum: boolean;
  readonly nodesExplored: number;
  readonly verifiedAllConstraints: boolean;
  readonly objectiveMode: RemediationOhsObjectiveMode;
  readonly objectiveValue: number | null;
  readonly constraintViolations: readonly string[];
}

export interface HigherOrderOhsAlternative {
  readonly selectedInterventionIds: readonly string[];
  readonly totalCapexBrl: number;
  readonly totalNpvCostBrl: number;
  readonly residualEnvRisk: number;
  readonly residualOhsRisk: number;
  readonly highestHierarchyLevel: OhsHierarchyLevel;
}

export interface OhsHierarchyAudit {
  readonly reliesOnlyOnLowerOrderControls: boolean;
  readonly higherOrderFeasibleAlternativeAvailable: boolean;
  readonly alertTriggered: boolean;
  readonly alertCode: OhsHierarchyAlertCode;
  readonly highestSelectedLevel: OhsHierarchyLevel | null;
  readonly selectedLevels: readonly OhsHierarchyLevel[];
  readonly countsByLevel: Readonly<Record<OhsHierarchyLevel, number>>;
  readonly recommendedHigherOrderAlternative?: HigherOrderOhsAlternative;
  readonly advisoryMessage: string;
}

export interface ParetoFrontierPoint {
  readonly label: string;
  readonly selectedInterventionIds: readonly string[];
  readonly totalCapexBrl: number;
  readonly totalNpvCostBrl: number;
  readonly residualEnvRisk: number;
  readonly residualOhsRisk: number;
  readonly combinedResidualRiskNormalized: number;
  readonly projectedEcbtNetGainBrl: number;
  readonly meetsRiskTargets: boolean;
}

export interface RemediationOhsPlanResult {
  readonly projectId: string;
  readonly objectiveMode: RemediationOhsObjectiveMode;
  readonly status: RemediationOhsPlanStatus;
  readonly selectedInterventions: readonly SelectedInterventionSummary[];
  readonly totalCapexBrl: number;
  readonly totalNpvCostBrl: number;
  readonly totalAnnualOpexBrl: number;
  readonly totalLiabilityReductionBrl: number;
  readonly projectedResidualLiabilityBrl: number;
  readonly residualEnvRisk: number;
  readonly residualOhsRisk: number;
  readonly combinedNormalizedRiskReduction: number;
  readonly projectedEcbtNetGainBrl: number;
  readonly maxImplementationMonths: number;
  readonly optimalityCertificate: OptimalityCertificate;
  readonly infeasibilityReasons: readonly string[];
  readonly ohsHierarchyAudit: OhsHierarchyAudit;
  readonly paretoFrontierPreview: readonly ParetoFrontierPoint[];
}

export interface SelectionVerificationResult {
  readonly valid: boolean;
  readonly violations: readonly string[];
  readonly totalCapexBrl: number;
  readonly totalNpvCostBrl: number;
  readonly totalAnnualOpexBrl: number;
  readonly totalLiabilityReductionBrl: number;
  readonly residualEnvRisk: number;
  readonly residualOhsRisk: number;
  readonly maxImplementationMonths: number;
}

export class RemediationOhsValidationError extends Error {
  readonly code: string;
  readonly issues: readonly PortfolioValidationIssue[];

  constructor(
    code: string,
    message: string,
    issues: readonly PortfolioValidationIssue[],
  ) {
    super(message);
    this.name = 'RemediationOhsValidationError';
    this.code = code;
    this.issues = issues;
  }
}

const EPS = 1e-9;
const DEFAULT_MAX_BNB_NODES = 250_000;
const PARETO_INTERMEDIATE_STEPS = 4;

const VALID_DOMAINS: ReadonlySet<string> = new Set<string>([
  'remediation',
  'ohs_control',
  'hybrid',
]);

const VALID_OHS_LEVELS: ReadonlySet<string> = new Set<string>([
  'elimination',
  'substitution',
  'engineering',
  'administrative',
  'ppe',
]);

const VALID_OBJECTIVE_MODES: ReadonlySet<string> = new Set<string>([
  'minimize_npv_cost',
  'maximize_ecbt_net_gain',
  'maximize_risk_reduction',
]);

const OHS_HIERARCHY_RANK: Readonly<Record<OhsHierarchyLevel, number>> = {
  elimination: 1,
  substitution: 2,
  engineering: 3,
  administrative: 4,
  ppe: 5,
};

const HIGHER_ORDER_OHS_LEVELS: ReadonlySet<OhsHierarchyLevel> =
  new Set<OhsHierarchyLevel>(['elimination', 'substitution', 'engineering']);

const LOWER_ORDER_OHS_LEVELS: ReadonlySet<OhsHierarchyLevel> =
  new Set<OhsHierarchyLevel>(['administrative', 'ppe']);

function cleanZero(value: number): number {
  return Math.abs(value) < 1e-15 ? 0 : value;
}

function compareAscii(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function formatAmount(value: number): string {
  return Number.isFinite(value) ? value.toFixed(2) : String(value);
}

function makeIssue(
  code: string,
  field: string,
  message: string,
  entityId?: string | undefined,
): PortfolioValidationIssue {
  if (entityId !== undefined && entityId.trim().length > 0) {
    return { code, field, message, entityId };
  }
  return { code, field, message };
}

export function computeInterventionNpvCost(
  capexBrl: number,
  annualOpexBrl: number,
  discountRateAnnual: number,
  horizonYears: number,
): number {
  if (!Number.isFinite(capexBrl) || capexBrl < 0) {
    throw new RemediationOhsValidationError(
      'INVALID_CAPEX',
      'capexBrl must be a finite number >= 0.',
      [
        {
          code: 'INVALID_CAPEX',
          field: 'capexBrl',
          message: 'capexBrl must be a finite number >= 0.',
        },
      ],
    );
  }
  if (!Number.isFinite(annualOpexBrl) || annualOpexBrl < 0) {
    throw new RemediationOhsValidationError(
      'INVALID_ANNUAL_OPEX',
      'annualOpexBrl must be a finite number >= 0.',
      [
        {
          code: 'INVALID_ANNUAL_OPEX',
          field: 'annualOpexBrl',
          message: 'annualOpexBrl must be a finite number >= 0.',
        },
      ],
    );
  }
  if (!Number.isFinite(discountRateAnnual) || discountRateAnnual < 0) {
    throw new RemediationOhsValidationError(
      'INVALID_DISCOUNT_RATE',
      'discountRateAnnual must be a finite number >= 0.',
      [
        {
          code: 'INVALID_DISCOUNT_RATE',
          field: 'discountRateAnnual',
          message: 'discountRateAnnual must be a finite number >= 0.',
        },
      ],
    );
  }
  if (!Number.isInteger(horizonYears) || horizonYears <= 0) {
    throw new RemediationOhsValidationError(
      'INVALID_HORIZON_YEARS',
      'horizonYears must be a positive integer >= 1.',
      [
        {
          code: 'INVALID_HORIZON_YEARS',
          field: 'horizonYears',
          message: 'horizonYears must be a positive integer >= 1.',
        },
      ],
    );
  }

  if (annualOpexBrl === 0) {
    return cleanZero(capexBrl);
  }
  if (discountRateAnnual === 0) {
    return cleanZero(capexBrl + annualOpexBrl * horizonYears);
  }

  const growthFactor = 1 + discountRateAnnual;
  let discountedOpexSum = 0;
  for (let year = 1; year <= horizonYears; year++) {
    discountedOpexSum += annualOpexBrl / Math.pow(growthFactor, year);
  }
  return cleanZero(capexBrl + discountedOpexSum);
}

export function validateRemediationOhsRequest(
  request: RemediationOhsPortfolioRequest,
): PortfolioValidationResult {
  const errors: PortfolioValidationIssue[] = [];

  if (typeof request.projectId !== 'string' || request.projectId.trim().length === 0) {
    errors.push({
      code: 'EMPTY_PROJECT_ID',
      field: 'projectId',
      message: 'projectId must be a non-empty string.',
    });
  }

  if (!Number.isFinite(request.discountRateAnnual) || request.discountRateAnnual < 0) {
    errors.push({
      code: 'INVALID_DISCOUNT_RATE',
      field: 'discountRateAnnual',
      message: 'discountRateAnnual must be a finite number >= 0.',
    });
  }

  if (!Number.isInteger(request.horizonYears) || request.horizonYears <= 0) {
    errors.push({
      code: 'INVALID_HORIZON_YEARS',
      field: 'horizonYears',
      message: 'horizonYears must be a positive integer >= 1.',
    });
  }

  if (!Number.isFinite(request.budgetCapexBrl) || request.budgetCapexBrl < 0) {
    errors.push({
      code: 'INVALID_CAPEX_BUDGET',
      field: 'budgetCapexBrl',
      message: 'budgetCapexBrl must be a finite number >= 0.',
    });
  }

  if (
    request.budgetTotalNpvBrl !== undefined &&
    (!Number.isFinite(request.budgetTotalNpvBrl) || request.budgetTotalNpvBrl < 0)
  ) {
    errors.push({
      code: 'INVALID_NPV_BUDGET',
      field: 'budgetTotalNpvBrl',
      message: 'budgetTotalNpvBrl must be a finite number >= 0 when provided.',
    });
  }

  if (
    !Number.isFinite(request.regulatoryDeadlineMonths) ||
    request.regulatoryDeadlineMonths < 0
  ) {
    errors.push({
      code: 'INVALID_REGULATORY_DEADLINE',
      field: 'regulatoryDeadlineMonths',
      message: 'regulatoryDeadlineMonths must be a finite number >= 0.',
    });
  }

  if (
    !Number.isFinite(request.baselineEnvironmentalRiskIndex) ||
    request.baselineEnvironmentalRiskIndex <= 0
  ) {
    errors.push({
      code: 'INVALID_BASELINE_ENV_RISK',
      field: 'baselineEnvironmentalRiskIndex',
      message: 'baselineEnvironmentalRiskIndex must be a finite number > 0.',
    });
  }

  if (
    !Number.isFinite(request.targetMaxResidualEnvRisk) ||
    request.targetMaxResidualEnvRisk < 0
  ) {
    errors.push({
      code: 'INVALID_TARGET_ENV_RISK',
      field: 'targetMaxResidualEnvRisk',
      message: 'targetMaxResidualEnvRisk must be a finite number >= 0.',
    });
  }

  if (
    !Number.isFinite(request.baselineOhsRiskIndex) ||
    request.baselineOhsRiskIndex <= 0
  ) {
    errors.push({
      code: 'INVALID_BASELINE_OHS_RISK',
      field: 'baselineOhsRiskIndex',
      message: 'baselineOhsRiskIndex must be a finite number > 0.',
    });
  }

  if (
    !Number.isFinite(request.targetMaxResidualOhsRisk) ||
    request.targetMaxResidualOhsRisk < 0
  ) {
    errors.push({
      code: 'INVALID_TARGET_OHS_RISK',
      field: 'targetMaxResidualOhsRisk',
      message: 'targetMaxResidualOhsRisk must be a finite number >= 0.',
    });
  }

  if (
    !Number.isFinite(request.baselineLiabilityBrl) ||
    request.baselineLiabilityBrl < 0
  ) {
    errors.push({
      code: 'INVALID_BASELINE_LIABILITY',
      field: 'baselineLiabilityBrl',
      message: 'baselineLiabilityBrl must be a finite number >= 0.',
    });
  }

  if (!VALID_OBJECTIVE_MODES.has(request.objectiveMode)) {
    errors.push({
      code: 'INVALID_OBJECTIVE_MODE',
      field: 'objectiveMode',
      message: `Unsupported objectiveMode "${String(request.objectiveMode)}".`,
    });
  }

  if (!Array.isArray(request.interventions)) {
    errors.push({
      code: 'INVALID_INTERVENTIONS_LIST',
      field: 'interventions',
      message: 'interventions must be an array.',
    });
    return { valid: false, errors };
  }

  const knownIds = new Set<string>();
  const prereqGraph = new Map<string, readonly string[]>();

  for (let i = 0; i < request.interventions.length; i++) {
    const item = request.interventions[i];
    if (item === undefined) continue;

    const itemField = `interventions[${i}]`;
    const idTrimmed = typeof item.id === 'string' ? item.id.trim() : '';

    if (idTrimmed.length === 0) {
      errors.push({
        code: 'EMPTY_INTERVENTION_ID',
        field: `${itemField}.id`,
        message: `Intervention at index ${i} must have a non-empty id.`,
      });
    } else if (knownIds.has(item.id)) {
      errors.push({
        code: 'DUPLICATE_INTERVENTION_ID',
        field: `${itemField}.id`,
        message: `Duplicate intervention id "${item.id}".`,
        entityId: item.id,
      });
    } else {
      knownIds.add(item.id);
    }

    if (typeof item.name !== 'string' || item.name.trim().length === 0) {
      errors.push(
        makeIssue(
          'EMPTY_INTERVENTION_NAME',
          `${itemField}.name`,
          `Intervention "${item.id}" must have a non-empty name.`,
          idTrimmed.length > 0 ? item.id : undefined,
        ),
      );
    }

    if (!VALID_DOMAINS.has(item.domain)) {
      errors.push(
        makeIssue(
          'INVALID_INTERVENTION_DOMAIN',
          `${itemField}.domain`,
          `Intervention "${item.id}" has unsupported domain "${String(item.domain)}".`,
          idTrimmed.length > 0 ? item.id : undefined,
        ),
      );
    }

    if (
      item.ohsHierarchyLevel !== undefined &&
      !VALID_OHS_LEVELS.has(item.ohsHierarchyLevel)
    ) {
      errors.push(
        makeIssue(
          'INVALID_OHS_HIERARCHY_LEVEL',
          `${itemField}.ohsHierarchyLevel`,
          `Intervention "${item.id}" has unsupported ohsHierarchyLevel "${String(item.ohsHierarchyLevel)}".`,
          idTrimmed.length > 0 ? item.id : undefined,
        ),
      );
    }

    if (!Number.isFinite(item.capexBrl) || item.capexBrl < 0) {
      errors.push(
        makeIssue(
          'INVALID_INTERVENTION_CAPEX',
          `${itemField}.capexBrl`,
          `Intervention "${item.id}" capexBrl must be a finite number >= 0.`,
          idTrimmed.length > 0 ? item.id : undefined,
        ),
      );
    }

    if (!Number.isFinite(item.annualOpexBrl) || item.annualOpexBrl < 0) {
      errors.push(
        makeIssue(
          'INVALID_INTERVENTION_OPEX',
          `${itemField}.annualOpexBrl`,
          `Intervention "${item.id}" annualOpexBrl must be a finite number >= 0.`,
          idTrimmed.length > 0 ? item.id : undefined,
        ),
      );
    }

    if (
      !Number.isFinite(item.implementationMonths) ||
      item.implementationMonths < 0
    ) {
      errors.push(
        makeIssue(
          'INVALID_IMPLEMENTATION_MONTHS',
          `${itemField}.implementationMonths`,
          `Intervention "${item.id}" implementationMonths must be a finite number >= 0.`,
          idTrimmed.length > 0 ? item.id : undefined,
        ),
      );
    }

    if (!Number.isFinite(item.envRiskReduction) || item.envRiskReduction < 0) {
      errors.push(
        makeIssue(
          'INVALID_ENV_RISK_REDUCTION',
          `${itemField}.envRiskReduction`,
          `Intervention "${item.id}" envRiskReduction must be a finite number >= 0.`,
          idTrimmed.length > 0 ? item.id : undefined,
        ),
      );
    }

    if (!Number.isFinite(item.ohsRiskReduction) || item.ohsRiskReduction < 0) {
      errors.push(
        makeIssue(
          'INVALID_OHS_RISK_REDUCTION',
          `${itemField}.ohsRiskReduction`,
          `Intervention "${item.id}" ohsRiskReduction must be a finite number >= 0.`,
          idTrimmed.length > 0 ? item.id : undefined,
        ),
      );
    }

    if (
      !Number.isFinite(item.liabilityReductionBrl) ||
      item.liabilityReductionBrl < 0
    ) {
      errors.push(
        makeIssue(
          'INVALID_LIABILITY_REDUCTION',
          `${itemField}.liabilityReductionBrl`,
          `Intervention "${item.id}" liabilityReductionBrl must be a finite number >= 0.`,
          idTrimmed.length > 0 ? item.id : undefined,
        ),
      );
    }

    if (
      item.mutualExclusionGroupId !== undefined &&
      item.mutualExclusionGroupId.trim().length === 0
    ) {
      errors.push(
        makeIssue(
          'EMPTY_MUTUAL_EXCLUSION_GROUP_ID',
          `${itemField}.mutualExclusionGroupId`,
          `Intervention "${item.id}" mutualExclusionGroupId cannot be blank when provided.`,
          idTrimmed.length > 0 ? item.id : undefined,
        ),
      );
    }
  }

  for (let i = 0; i < request.interventions.length; i++) {
    const item = request.interventions[i];
    if (item === undefined) continue;
    const prereqs = item.prerequisiteIds ?? [];
    const validPrereqs: string[] = [];

    for (let k = 0; k < prereqs.length; k++) {
      const prereqId = prereqs[k];
      if (prereqId === undefined) continue;
      if (prereqId === item.id) {
        errors.push({
          code: 'SELF_PREREQUISITE_ID',
          field: `interventions[${i}].prerequisiteIds[${k}]`,
          message: `Intervention "${item.id}" cannot declare itself as a prerequisite.`,
          entityId: item.id,
        });
      } else if (!knownIds.has(prereqId)) {
        errors.push({
          code: 'UNKNOWN_PREREQUISITE_ID',
          field: `interventions[${i}].prerequisiteIds[${k}]`,
          message: `Intervention "${item.id}" references unknown prerequisiteId "${prereqId}".`,
          entityId: item.id,
        });
      } else {
        validPrereqs.push(prereqId);
      }
    }

    if (item.id.trim().length > 0 && !prereqGraph.has(item.id)) {
      prereqGraph.set(item.id, validPrereqs);
    }
  }

  // Detect cycles in prerequisite dependency graph using 3-color DFS
  const visitState = new Map<string, 0 | 1 | 2>();
  const cycleReported = new Set<string>();

  function dfsCycle(nodeId: string): void {
    visitState.set(nodeId, 1);
    const deps = prereqGraph.get(nodeId) ?? [];
    for (let k = 0; k < deps.length; k++) {
      const depId = deps[k];
      if (depId === undefined) continue;
      const state = visitState.get(depId) ?? 0;
      if (state === 1) {
        const edgeKey = `${nodeId}->${depId}`;
        if (!cycleReported.has(edgeKey)) {
          cycleReported.add(edgeKey);
          errors.push({
            code: 'CYCLIC_PREREQUISITE_DEPENDENCY',
            field: 'interventions.prerequisiteIds',
            message: `Cyclic prerequisite dependency detected involving "${nodeId}" -> "${depId}".`,
            entityId: nodeId,
          });
        }
      } else if (state === 0) {
        dfsCycle(depId);
      }
    }
    visitState.set(nodeId, 2);
  }

  for (const id of prereqGraph.keys()) {
    if ((visitState.get(id) ?? 0) === 0) {
      dfsCycle(id);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

function assertValidRequest(request: RemediationOhsPortfolioRequest): void {
  const validation = validateRemediationOhsRequest(request);
  if (!validation.valid) {
    const first = validation.errors[0];
    throw new RemediationOhsValidationError(
      first?.code ?? 'INVALID_PORTFOLIO_REQUEST',
      first?.message ?? 'Invalid remediation and OHS portfolio request.',
      validation.errors,
    );
  }
}

interface PreparedIntervention {
  readonly index: number;
  readonly spec: InterventionOptionSpec;
  readonly npvCostBrl: number;
  readonly netEcbtGainBrl: number;
  readonly groupIndex: number;
  readonly directPrereqIndices: readonly number[];
  readonly transitivePrereqIndices: readonly number[];
  readonly transitiveDependentIndices: readonly number[];
  readonly closureHasMutexConflict: boolean;
  readonly isHigherOrderOhs: boolean;
}

interface PreparedPortfolio {
  readonly items: readonly PreparedIntervention[];
  readonly groups: readonly (readonly number[])[];
  readonly groupIds: readonly string[];
  readonly requiredEnvReduction: number;
  readonly requiredOhsReduction: number;
}

function preparePortfolio(
  request: RemediationOhsPortfolioRequest,
): PreparedPortfolio {
  // Sort interventions deterministically by ASCII id for permutation invariance
  const sortedSpecs = [...request.interventions].sort((a, b) =>
    compareAscii(a.id, b.id),
  );
  const n = sortedSpecs.length;
  const idToIndex = new Map<string, number>();

  for (let i = 0; i < n; i++) {
    const spec = sortedSpecs[i];
    if (spec !== undefined) {
      idToIndex.set(spec.id, i);
    }
  }

  const groupIdToIndex = new Map<string, number>();
  const groupIds: string[] = [];
  const groupMembersBuilder: number[][] = [];

  for (let i = 0; i < n; i++) {
    const spec = sortedSpecs[i];
    if (spec === undefined) continue;
    const gid = spec.mutualExclusionGroupId;
    if (gid !== undefined) {
      let gIdx = groupIdToIndex.get(gid);
      if (gIdx === undefined) {
        gIdx = groupIds.length;
        groupIdToIndex.set(gid, gIdx);
        groupIds.push(gid);
        groupMembersBuilder.push([]);
      }
      const members = groupMembersBuilder[gIdx];
      if (members !== undefined) {
        members.push(i);
      }
    }
  }

  const directPrereqsList: number[][] = [];
  for (let i = 0; i < n; i++) {
    const spec = sortedSpecs[i];
    const uniquePrereqs = new Set<number>();
    if (spec?.prerequisiteIds !== undefined) {
      for (let k = 0; k < spec.prerequisiteIds.length; k++) {
        const prereqId = spec.prerequisiteIds[k];
        if (prereqId === undefined) continue;
        const pIdx = idToIndex.get(prereqId);
        if (pIdx !== undefined) {
          uniquePrereqs.add(pIdx);
        }
      }
    }
    directPrereqsList.push([...uniquePrereqs].sort((a, b) => a - b));
  }

  const transitivePrereqsList: number[][] = [];
  const transitiveDependentsSets: Set<number>[] = [];
  for (let i = 0; i < n; i++) {
    transitiveDependentsSets.push(new Set<number>());
  }

  for (let i = 0; i < n; i++) {
    const visited = new Set<number>();
    const stack: number[] = [...(directPrereqsList[i] ?? [])];
    while (stack.length > 0) {
      const pIdx = stack.pop();
      if (pIdx === undefined || visited.has(pIdx)) continue;
      visited.add(pIdx);
      const nextPrereqs = directPrereqsList[pIdx] ?? [];
      for (let k = 0; k < nextPrereqs.length; k++) {
        const ancestor = nextPrereqs[k];
        if (ancestor !== undefined && !visited.has(ancestor)) {
          stack.push(ancestor);
        }
      }
    }
    const sortedPrereqs = [...visited].sort((a, b) => a - b);
    transitivePrereqsList.push(sortedPrereqs);

    for (let k = 0; k < sortedPrereqs.length; k++) {
      const pIdx = sortedPrereqs[k];
      if (pIdx === undefined) continue;
      const depSet = transitiveDependentsSets[pIdx];
      if (depSet !== undefined) {
        depSet.add(i);
      }
    }
  }

  const items: PreparedIntervention[] = [];
  for (let i = 0; i < n; i++) {
    const spec = sortedSpecs[i];
    if (spec === undefined) continue;
    const npvCostBrl = computeInterventionNpvCost(
      spec.capexBrl,
      spec.annualOpexBrl,
      request.discountRateAnnual,
      request.horizonYears,
    );
    const groupIndex =
      spec.mutualExclusionGroupId === undefined
        ? -1
        : (groupIdToIndex.get(spec.mutualExclusionGroupId) ?? -1);
    const transPrereqs = transitivePrereqsList[i] ?? [];
    const seenGroups = new Set<number>();
    let closureHasMutexConflict = false;
    if (groupIndex !== -1) {
      seenGroups.add(groupIndex);
    }
    for (let k = 0; k < transPrereqs.length; k++) {
      const pIdx = transPrereqs[k];
      if (pIdx === undefined) continue;
      const pSpec = sortedSpecs[pIdx];
      const pGid = pSpec?.mutualExclusionGroupId;
      if (pGid !== undefined) {
        const pGroupIdx = groupIdToIndex.get(pGid) ?? -1;
        if (pGroupIdx !== -1) {
          if (seenGroups.has(pGroupIdx)) {
            closureHasMutexConflict = true;
            break;
          }
          seenGroups.add(pGroupIdx);
        }
      }
    }

    const isHigherOrderOhs =
      spec.ohsHierarchyLevel !== undefined &&
      HIGHER_ORDER_OHS_LEVELS.has(spec.ohsHierarchyLevel);

    items.push({
      index: i,
      spec,
      npvCostBrl,
      netEcbtGainBrl: cleanZero(spec.liabilityReductionBrl - npvCostBrl),
      groupIndex,
      directPrereqIndices: directPrereqsList[i] ?? [],
      transitivePrereqIndices: transPrereqs,
      transitiveDependentIndices: [
        ...(transitiveDependentsSets[i] ?? new Set<number>()),
      ].sort((a, b) => a - b),
      closureHasMutexConflict,
      isHigherOrderOhs,
    });
  }

  return {
    items,
    groups: groupMembersBuilder,
    groupIds,
    requiredEnvReduction: Math.max(
      0,
      request.baselineEnvironmentalRiskIndex - request.targetMaxResidualEnvRisk,
    ),
    requiredOhsReduction: Math.max(
      0,
      request.baselineOhsRiskIndex - request.targetMaxResidualOhsRisk,
    ),
  };
}

type InternalObjectiveKind =
  | 'minimize_npv_cost'
  | 'minimize_capex_cost'
  | 'maximize_ecbt_net_gain'
  | 'maximize_risk_reduction'
  | 'maximize_env_reduction'
  | 'maximize_ohs_reduction';

interface InternalSearchConfig {
  readonly objectiveKind: InternalObjectiveKind;
  readonly capexBudget: number;
  readonly npvBudget: number;
  readonly enforceDeadline: boolean;
  readonly regulatoryDeadlineMonths: number;
  readonly requiredEnvReduction: number;
  readonly requiredOhsReduction: number;
  readonly baselineEnvRisk: number;
  readonly baselineOhsRisk: number;
  readonly requireAtLeastOneHigherOrderOhs: boolean;
  readonly maxNodes: number;
}

interface InternalCandidate {
  readonly primaryValue: number;
  readonly totalCapexBrl: number;
  readonly totalNpvCostBrl: number;
  readonly totalAnnualOpexBrl: number;
  readonly totalLiabilityReductionBrl: number;
  readonly projectedEcbtNetGainBrl: number;
  readonly envReduction: number;
  readonly ohsReduction: number;
  readonly residualEnvRisk: number;
  readonly residualOhsRisk: number;
  readonly combinedNormalizedRiskReduction: number;
  readonly maxImplementationMonths: number;
  readonly selectedIndices: readonly number[];
  readonly canonicalIdKey: string;
}

interface InternalSearchResult {
  readonly feasible: boolean;
  readonly best: InternalCandidate | null;
  readonly nodesExplored: number;
  readonly exhausted: boolean;
}

function isMinimizeObjective(kind: InternalObjectiveKind): boolean {
  return kind === 'minimize_npv_cost' || kind === 'minimize_capex_cost';
}

function computeCombinedNormalizedRiskReduction(
  envReduction: number,
  ohsReduction: number,
  baselineEnvRisk: number,
  baselineOhsRisk: number,
): number {
  const effEnv = Math.min(baselineEnvRisk, Math.max(0, envReduction));
  const effOhs = Math.min(baselineOhsRisk, Math.max(0, ohsReduction));
  return cleanZero(
    0.5 * (effEnv / baselineEnvRisk) + 0.5 * (effOhs / baselineOhsRisk),
  );
}

function isBetterCandidate(
  candidate: InternalCandidate,
  incumbent: InternalCandidate | null,
  objectiveKind: InternalObjectiveKind,
): boolean {
  if (incumbent === null) return true;

  if (isMinimizeObjective(objectiveKind)) {
    if (candidate.primaryValue < incumbent.primaryValue - EPS) return true;
    if (candidate.primaryValue > incumbent.primaryValue + EPS) return false;
  } else {
    if (candidate.primaryValue > incumbent.primaryValue + EPS) return true;
    if (candidate.primaryValue < incumbent.primaryValue - EPS) return false;
  }

  // Deterministic tie-breakers
  if (candidate.totalNpvCostBrl < incumbent.totalNpvCostBrl - EPS) return true;
  if (candidate.totalNpvCostBrl > incumbent.totalNpvCostBrl + EPS) return false;

  if (candidate.projectedEcbtNetGainBrl > incumbent.projectedEcbtNetGainBrl + EPS) {
    return true;
  }
  if (candidate.projectedEcbtNetGainBrl < incumbent.projectedEcbtNetGainBrl - EPS) {
    return false;
  }

  if (
    candidate.combinedNormalizedRiskReduction >
    incumbent.combinedNormalizedRiskReduction + EPS
  ) {
    return true;
  }
  if (
    candidate.combinedNormalizedRiskReduction <
    incumbent.combinedNormalizedRiskReduction - EPS
  ) {
    return false;
  }

  if (candidate.totalCapexBrl < incumbent.totalCapexBrl - EPS) return true;
  if (candidate.totalCapexBrl > incumbent.totalCapexBrl + EPS) return false;

  if (candidate.maxImplementationMonths < incumbent.maxImplementationMonths - EPS) {
    return true;
  }
  if (candidate.maxImplementationMonths > incumbent.maxImplementationMonths + EPS) {
    return false;
  }

  return compareAscii(candidate.canonicalIdKey, incumbent.canonicalIdKey) < 0;
}

function computeGroupAwareMaxAdditive(
  undecided: readonly number[],
  items: readonly PreparedIntervention[],
  numGroups: number,
  getValue: (item: PreparedIntervention) => number,
): number {
  let total = 0;
  const groupBest = numGroups > 0 ? new Float64Array(numGroups) : null;

  for (let k = 0; k < undecided.length; k++) {
    const idx = undecided[k];
    if (idx === undefined) continue;
    const item = items[idx];
    if (item === undefined) continue;
    const val = getValue(item);
    if (val <= 0) continue;

    if (item.groupIndex === -1 || groupBest === null) {
      total += val;
    } else {
      const prev = groupBest[item.groupIndex] ?? 0;
      if (val > prev) {
        groupBest[item.groupIndex] = val;
      }
    }
  }

  if (groupBest !== null) {
    for (let g = 0; g < numGroups; g++) {
      total += groupBest[g] ?? 0;
    }
  }
  return total;
}

function computeFractionalKnapsackMax(
  undecided: readonly number[],
  items: readonly PreparedIntervention[],
  getValue: (item: PreparedIntervention) => number,
  getWeight: (item: PreparedIntervention) => number,
  capacity: number,
): number {
  if (!Number.isFinite(capacity)) {
    return Infinity;
  }
  let freeValue = 0;
  const weighted: Array<{ readonly value: number; readonly weight: number; readonly ratio: number }> = [];

  for (let k = 0; k < undecided.length; k++) {
    const idx = undecided[k];
    if (idx === undefined) continue;
    const item = items[idx];
    if (item === undefined) continue;
    const value = getValue(item);
    if (value <= 0) continue;
    const weight = getWeight(item);
    if (weight <= EPS) {
      freeValue += value;
    } else {
      weighted.push({ value, weight, ratio: value / weight });
    }
  }

  if (capacity <= EPS || weighted.length === 0) {
    return freeValue;
  }

  weighted.sort((a, b) => b.ratio - a.ratio);

  let remaining = capacity;
  let packed = freeValue;
  for (let k = 0; k < weighted.length; k++) {
    const entry = weighted[k];
    if (entry === undefined) continue;
    if (entry.weight <= remaining) {
      packed += entry.value;
      remaining -= entry.weight;
    } else {
      packed += entry.value * (remaining / entry.weight);
      break;
    }
  }
  return packed;
}

function computeFractionalCoveringMinCost(
  undecided: readonly number[],
  items: readonly PreparedIntervention[],
  getCost: (item: PreparedIntervention) => number,
  getCoverage: (item: PreparedIntervention) => number,
  target: number,
): number {
  if (target <= EPS) {
    return 0;
  }

  const contributors: Array<{
    readonly cost: number;
    readonly coverage: number;
    readonly ratio: number;
  }> = [];

  for (let k = 0; k < undecided.length; k++) {
    const idx = undecided[k];
    if (idx === undefined) continue;
    const item = items[idx];
    if (item === undefined) continue;
    const coverage = getCoverage(item);
    if (coverage <= EPS) continue;
    const cost = getCost(item);
    contributors.push({ cost, coverage, ratio: cost / coverage });
  }

  contributors.sort((a, b) => a.ratio - b.ratio);

  let remaining = target;
  let totalCost = 0;
  for (let k = 0; k < contributors.length; k++) {
    const entry = contributors[k];
    if (entry === undefined) continue;
    if (entry.coverage >= remaining) {
      totalCost += entry.cost * (remaining / entry.coverage);
      remaining = 0;
      break;
    }
    totalCost += entry.cost;
    remaining -= entry.coverage;
  }

  return remaining > EPS ? Infinity : totalCost;
}

function getCapex(item: PreparedIntervention): number {
  return item.spec.capexBrl;
}

function getNpv(item: PreparedIntervention): number {
  return item.npvCostBrl;
}

function getEnvRed(item: PreparedIntervention): number {
  return item.spec.envRiskReduction;
}

function getOhsRed(item: PreparedIntervention): number {
  return item.spec.ohsRiskReduction;
}

function getNetEcbtGain(item: PreparedIntervention): number {
  return item.netEcbtGainBrl;
}

function runExactBinarySearch(
  prepared: PreparedPortfolio,
  config: InternalSearchConfig,
): InternalSearchResult {
  const items = prepared.items;
  const groups = prepared.groups;
  const n = items.length;
  const numGroups = groups.length;

  const assignment = new Int8Array(n);
  assignment.fill(-1);
  const trail: number[] = [];

  const state = {
    capex: 0,
    npv: 0,
    envRed: 0,
    ohsRed: 0,
    liabRed: 0,
    higherOrderCount: 0,
  };

  let best: InternalCandidate | null = null;
  let nodesExplored = 0;
  let exhausted = true;

  function buildCurrentCandidate(): InternalCandidate {
    const selectedIndices: number[] = [];
    const selectedIds: string[] = [];
    let totalCapexBrl = 0;
    let totalNpvCostBrl = 0;
    let totalAnnualOpexBrl = 0;
    let totalLiabilityReductionBrl = 0;
    let envReduction = 0;
    let ohsReduction = 0;
    let maxImplementationMonths = 0;

    for (let i = 0; i < n; i++) {
      if (assignment[i] !== 1) continue;
      const item = items[i];
      if (item === undefined) continue;
      selectedIndices.push(i);
      selectedIds.push(item.spec.id);
      totalCapexBrl += item.spec.capexBrl;
      totalNpvCostBrl += item.npvCostBrl;
      totalAnnualOpexBrl += item.spec.annualOpexBrl;
      totalLiabilityReductionBrl += item.spec.liabilityReductionBrl;
      envReduction += item.spec.envRiskReduction;
      ohsReduction += item.spec.ohsRiskReduction;
      if (item.spec.implementationMonths > maxImplementationMonths) {
        maxImplementationMonths = item.spec.implementationMonths;
      }
    }

    totalCapexBrl = cleanZero(totalCapexBrl);
    totalNpvCostBrl = cleanZero(totalNpvCostBrl);
    totalAnnualOpexBrl = cleanZero(totalAnnualOpexBrl);
    totalLiabilityReductionBrl = cleanZero(totalLiabilityReductionBrl);
    const projectedEcbtNetGainBrl = cleanZero(
      totalLiabilityReductionBrl - totalNpvCostBrl,
    );
    const residualEnvRisk = cleanZero(
      Math.max(0, config.baselineEnvRisk - envReduction),
    );
    const residualOhsRisk = cleanZero(
      Math.max(0, config.baselineOhsRisk - ohsReduction),
    );
    const combinedNormalizedRiskReduction =
      computeCombinedNormalizedRiskReduction(
        envReduction,
        ohsReduction,
        config.baselineEnvRisk,
        config.baselineOhsRisk,
      );

    let primaryValue: number;
    switch (config.objectiveKind) {
      case 'minimize_npv_cost':
        primaryValue = totalNpvCostBrl;
        break;
      case 'minimize_capex_cost':
        primaryValue = totalCapexBrl;
        break;
      case 'maximize_ecbt_net_gain':
        primaryValue = projectedEcbtNetGainBrl;
        break;
      case 'maximize_risk_reduction':
        primaryValue = combinedNormalizedRiskReduction;
        break;
      case 'maximize_env_reduction':
        primaryValue = envReduction;
        break;
      case 'maximize_ohs_reduction':
        primaryValue = ohsReduction;
        break;
    }

    return {
      primaryValue,
      totalCapexBrl,
      totalNpvCostBrl,
      totalAnnualOpexBrl,
      totalLiabilityReductionBrl,
      projectedEcbtNetGainBrl,
      envReduction,
      ohsReduction,
      residualEnvRisk,
      residualOhsRisk,
      combinedNormalizedRiskReduction,
      maxImplementationMonths,
      selectedIndices,
      canonicalIdKey: selectedIds.join('\u0000'),
    };
  }

  function propagateWithDomainFiltering(
    initialQueue: ReadonlyArray<readonly [number, 0 | 1]>,
  ): boolean {
    const queue: Array<readonly [number, 0 | 1]> = [...initialQueue];
    let head = 0;

    while (true) {
      while (head < queue.length) {
        const entry = queue[head];
        head += 1;
        if (entry === undefined) continue;
        const idx = entry[0];
        const val = entry[1];
        const current = assignment[idx];

        if (current === val) continue;
        if (current !== -1) return false;

        const item = items[idx];
        if (item === undefined) return false;

        assignment[idx] = val;
        trail.push(idx);

        if (val === 1) {
          state.capex += item.spec.capexBrl;
          state.npv += item.npvCostBrl;
          state.envRed += item.spec.envRiskReduction;
          state.ohsRed += item.spec.ohsRiskReduction;
          state.liabRed += item.spec.liabilityReductionBrl;
          if (item.isHigherOrderOhs) {
            state.higherOrderCount += 1;
          }

          if (
            state.capex > config.capexBudget + EPS ||
            state.npv > config.npvBudget + EPS
          ) {
            return false;
          }

          for (let k = 0; k < item.directPrereqIndices.length; k++) {
            const pIdx = item.directPrereqIndices[k];
            if (pIdx !== undefined) {
              queue.push([pIdx, 1]);
            }
          }

          if (item.groupIndex !== -1) {
            const groupMembers = groups[item.groupIndex];
            if (groupMembers !== undefined) {
              for (let k = 0; k < groupMembers.length; k++) {
                const mIdx = groupMembers[k];
                if (mIdx !== undefined && mIdx !== idx) {
                  queue.push([mIdx, 0]);
                }
              }
            }
          }
        } else {
          for (let k = 0; k < item.transitiveDependentIndices.length; k++) {
            const dIdx = item.transitiveDependentIndices[k];
            if (dIdx !== undefined) {
              queue.push([dIdx, 0]);
            }
          }
        }
      }

      // Fixed-point budget filtering over undecided items + their undecided prerequisites
      let pushedNewZero = false;
      for (let i = 0; i < n; i++) {
        if (assignment[i] !== -1) continue;
        const item = items[i];
        if (item === undefined) continue;

        let neededCapex = item.spec.capexBrl;
        let neededNpv = item.npvCostBrl;
        let blocked = false;

        for (let k = 0; k < item.transitivePrereqIndices.length; k++) {
          const pIdx = item.transitivePrereqIndices[k];
          if (pIdx === undefined) continue;
          const pAssign = assignment[pIdx];
          if (pAssign === 0) {
            blocked = true;
            break;
          }
          if (pAssign === -1) {
            const pItem = items[pIdx];
            if (pItem !== undefined) {
              neededCapex += pItem.spec.capexBrl;
              neededNpv += pItem.npvCostBrl;
            }
          }
        }

        if (
          blocked ||
          state.capex + neededCapex > config.capexBudget + EPS ||
          state.npv + neededNpv > config.npvBudget + EPS
        ) {
          queue.push([i, 0]);
          pushedNewZero = true;
        }
      }

      if (!pushedNewZero) {
        return true;
      }
    }
  }

  function restoreState(
    savedTrailLen: number,
    savedCapex: number,
    savedNpv: number,
    savedEnvRed: number,
    savedOhsRed: number,
    savedLiabRed: number,
    savedHigherOrderCount: number,
  ): void {
    while (trail.length > savedTrailLen) {
      const idx = trail.pop();
      if (idx !== undefined) {
        assignment[idx] = -1;
      }
    }
    state.capex = savedCapex;
    state.npv = savedNpv;
    state.envRed = savedEnvRed;
    state.ohsRed = savedOhsRed;
    state.liabRed = savedLiabRed;
    state.higherOrderCount = savedHigherOrderCount;
  }

  function selectBranchVariable(
    undecided: readonly number[],
    needEnv: number,
    needOhs: number,
  ): { readonly branchIdx: number; readonly firstValue: 0 | 1 } {
    let bestIdx = undecided[0] ?? 0;
    let bestPriority = -Infinity;
    let bestFirstVal: 0 | 1 = 1;

    for (let k = 0; k < undecided.length; k++) {
      const idx = undecided[k];
      if (idx === undefined) continue;
      const item = items[idx];
      if (item === undefined) continue;

      let undecidedDepCount = 0;
      for (let d = 0; d < item.transitiveDependentIndices.length; d++) {
        const dIdx = item.transitiveDependentIndices[d];
        if (dIdx !== undefined && assignment[dIdx] === -1) {
          undecidedDepCount += 1;
        }
      }

      let priority = undecidedDepCount * 1000;
      let firstVal: 0 | 1 = 1;

      if (
        config.requireAtLeastOneHigherOrderOhs &&
        state.higherOrderCount === 0 &&
        item.isHigherOrderOhs
      ) {
        priority += 500;
      }

      switch (config.objectiveKind) {
        case 'minimize_npv_cost':
        case 'minimize_capex_cost': {
          const cost =
            config.objectiveKind === 'minimize_npv_cost'
              ? item.npvCostBrl
              : item.spec.capexBrl;
          const envHelp =
            needEnv > EPS ? Math.min(item.spec.envRiskReduction, needEnv) / config.baselineEnvRisk : 0;
          const ohsHelp =
            needOhs > EPS ? Math.min(item.spec.ohsRiskReduction, needOhs) / config.baselineOhsRisk : 0;
          const help = envHelp + ohsHelp;
          priority += help > 0 ? (help * 1e6) / (cost + 1) : -cost * 1e-6;
          firstVal = help > 0 || cost <= EPS || undecidedDepCount > 0 ? 1 : 0;
          break;
        }
        case 'maximize_ecbt_net_gain': {
          const effRatio =
            item.netEcbtGainBrl / (item.spec.capexBrl + 1);
          priority += item.netEcbtGainBrl > 0 ? effRatio * 100 + 10 : effRatio;
          firstVal = item.netEcbtGainBrl >= 0 || undecidedDepCount > 0 ? 1 : 0;
          break;
        }
        case 'maximize_risk_reduction': {
          const marginal =
            0.5 * (item.spec.envRiskReduction / config.baselineEnvRisk) +
            0.5 * (item.spec.ohsRiskReduction / config.baselineOhsRisk);
          priority += (marginal * 1e6) / (item.spec.capexBrl + 1);
          firstVal = marginal > 0 || undecidedDepCount > 0 ? 1 : 0;
          break;
        }
        case 'maximize_env_reduction': {
          priority += (item.spec.envRiskReduction * 1e6) / (item.spec.capexBrl + 1);
          firstVal = item.spec.envRiskReduction > 0 || undecidedDepCount > 0 ? 1 : 0;
          break;
        }
        case 'maximize_ohs_reduction': {
          priority += (item.spec.ohsRiskReduction * 1e6) / (item.spec.capexBrl + 1);
          firstVal = item.spec.ohsRiskReduction > 0 || undecidedDepCount > 0 ? 1 : 0;
          break;
        }
      }

      if (priority > bestPriority) {
        bestPriority = priority;
        bestIdx = idx;
        bestFirstVal = firstVal;
      }
    }

    return { branchIdx: bestIdx, firstValue: bestFirstVal };
  }

  function dfs(): void {
    if (nodesExplored >= config.maxNodes) {
      exhausted = false;
      return;
    }
    nodesExplored += 1;

    const undecided: number[] = [];
    let undecidedHigherOrderCount = 0;
    for (let i = 0; i < n; i++) {
      if (assignment[i] === -1) {
        undecided.push(i);
        const item = items[i];
        if (item !== undefined && item.isHigherOrderOhs) {
          undecidedHigherOrderCount += 1;
        }
      }
    }

    if (
      config.requireAtLeastOneHigherOrderOhs &&
      state.higherOrderCount + undecidedHigherOrderCount === 0
    ) {
      return;
    }

    const needEnv = Math.max(0, config.requiredEnvReduction - state.envRed);
    const needOhs = Math.max(0, config.requiredOhsReduction - state.ohsRed);
    const allTargetsMet =
      needEnv <= EPS &&
      needOhs <= EPS &&
      (!config.requireAtLeastOneHigherOrderOhs || state.higherOrderCount >= 1);

    // Leaf node
    if (undecided.length === 0) {
      if (allTargetsMet) {
        const candidate = buildCurrentCandidate();
        if (isBetterCandidate(candidate, best, config.objectiveKind)) {
          best = candidate;
        }
      }
      return;
    }

    // Immediate "set all remaining undecided to 0" feasible incumbent check
    if (allTargetsMet) {
      const zeroTailCandidate = buildCurrentCandidate();
      if (isBetterCandidate(zeroTailCandidate, best, config.objectiveKind)) {
        best = zeroTailCandidate;
      }
      if (config.objectiveKind === 'minimize_npv_cost') {
        let hasZeroNpvItem = false;
        for (let k = 0; k < undecided.length; k++) {
          const uIdx = undecided[k];
          const uItem = uIdx === undefined ? undefined : items[uIdx];
          if (uItem !== undefined && uItem.npvCostBrl <= EPS) {
            hasZeroNpvItem = true;
            break;
          }
        }
        if (!hasZeroNpvItem) {
          return;
        }
      } else if (config.objectiveKind === 'minimize_capex_cost') {
        let hasZeroCapexItem = false;
        for (let k = 0; k < undecided.length; k++) {
          const uIdx = undecided[k];
          const uItem = uIdx === undefined ? undefined : items[uIdx];
          if (uItem !== undefined && uItem.spec.capexBrl <= EPS) {
            hasZeroCapexItem = true;
            break;
          }
        }
        if (!hasZeroCapexItem) {
          return;
        }
      }
    }

    const remCapex = Math.max(0, config.capexBudget - state.capex);
    const remNpv = Number.isFinite(config.npvBudget)
      ? Math.max(0, config.npvBudget - state.npv)
      : Infinity;

    // Feasibility pruning via risk reachability bounds
    if (needEnv > EPS) {
      const maxAddEnv = Math.min(
        computeGroupAwareMaxAdditive(undecided, items, numGroups, getEnvRed),
        computeFractionalKnapsackMax(undecided, items, getEnvRed, getCapex, remCapex),
        computeFractionalKnapsackMax(undecided, items, getEnvRed, getNpv, remNpv),
      );
      if (maxAddEnv < needEnv - EPS) {
        return;
      }
    }

    if (needOhs > EPS) {
      const maxAddOhs = Math.min(
        computeGroupAwareMaxAdditive(undecided, items, numGroups, getOhsRed),
        computeFractionalKnapsackMax(undecided, items, getOhsRed, getCapex, remCapex),
        computeFractionalKnapsackMax(undecided, items, getOhsRed, getNpv, remNpv),
      );
      if (maxAddOhs < needOhs - EPS) {
        return;
      }
    }

    // Covering cost lower bounds (feasibility + optimality for minimize modes)
    const minAddCapex =
      needEnv > EPS || needOhs > EPS
        ? Math.max(
            computeFractionalCoveringMinCost(undecided, items, getCapex, getEnvRed, needEnv),
            computeFractionalCoveringMinCost(undecided, items, getCapex, getOhsRed, needOhs),
          )
        : 0;
    if (state.capex + minAddCapex > config.capexBudget + EPS) {
      return;
    }

    const minAddNpv =
      needEnv > EPS || needOhs > EPS
        ? Math.max(
            computeFractionalCoveringMinCost(undecided, items, getNpv, getEnvRed, needEnv),
            computeFractionalCoveringMinCost(undecided, items, getNpv, getOhsRed, needOhs),
          )
        : 0;
    if (state.npv + minAddNpv > config.npvBudget + EPS) {
      return;
    }

    // Objective optimality pruning against incumbent
    if (best !== null) {
      switch (config.objectiveKind) {
        case 'minimize_npv_cost': {
          if (state.npv + minAddNpv > best.primaryValue + EPS) {
            return;
          }
          break;
        }
        case 'minimize_capex_cost': {
          if (state.capex + minAddCapex > best.primaryValue + EPS) {
            return;
          }
          break;
        }
        case 'maximize_ecbt_net_gain': {
          const maxAddGain = Math.min(
            computeGroupAwareMaxAdditive(undecided, items, numGroups, getNetEcbtGain),
            computeFractionalKnapsackMax(undecided, items, getNetEcbtGain, getCapex, remCapex),
            computeFractionalKnapsackMax(undecided, items, getNetEcbtGain, getNpv, remNpv),
          );
          if (state.liabRed - state.npv + maxAddGain < best.primaryValue - EPS) {
            return;
          }
          break;
        }
        case 'maximize_risk_reduction': {
          const remEnvCap = Math.max(0, config.baselineEnvRisk - state.envRed);
          const remOhsCap = Math.max(0, config.baselineOhsRisk - state.ohsRed);
          const curScore = computeCombinedNormalizedRiskReduction(
            state.envRed,
            state.ohsRed,
            config.baselineEnvRisk,
            config.baselineOhsRisk,
          );
          const maxEffEnv = Math.min(
            remEnvCap,
            computeGroupAwareMaxAdditive(undecided, items, numGroups, getEnvRed),
            computeFractionalKnapsackMax(undecided, items, getEnvRed, getCapex, remCapex),
            computeFractionalKnapsackMax(undecided, items, getEnvRed, getNpv, remNpv),
          );
          const maxEffOhs = Math.min(
            remOhsCap,
            computeGroupAwareMaxAdditive(undecided, items, numGroups, getOhsRed),
            computeFractionalKnapsackMax(undecided, items, getOhsRed, getCapex, remCapex),
            computeFractionalKnapsackMax(undecided, items, getOhsRed, getNpv, remNpv),
          );
          const getCombinedMarginal = (item: PreparedIntervention): number =>
            0.5 *
              (Math.min(item.spec.envRiskReduction, remEnvCap) /
                config.baselineEnvRisk) +
            0.5 *
              (Math.min(item.spec.ohsRiskReduction, remOhsCap) /
                config.baselineOhsRisk);
          const maxCombinedAdd = Math.min(
            computeGroupAwareMaxAdditive(
              undecided,
              items,
              numGroups,
              getCombinedMarginal,
            ),
            computeFractionalKnapsackMax(
              undecided,
              items,
              getCombinedMarginal,
              getCapex,
              remCapex,
            ),
            computeFractionalKnapsackMax(
              undecided,
              items,
              getCombinedMarginal,
              getNpv,
              remNpv,
            ),
          );
          const separateAdd =
            0.5 * (maxEffEnv / config.baselineEnvRisk) +
            0.5 * (maxEffOhs / config.baselineOhsRisk);
          const upperBoundScore = curScore + Math.min(separateAdd, maxCombinedAdd);
          if (upperBoundScore < best.primaryValue - EPS) {
            return;
          }
          break;
        }
        case 'maximize_env_reduction': {
          const maxAddEnv = Math.min(
            computeGroupAwareMaxAdditive(undecided, items, numGroups, getEnvRed),
            computeFractionalKnapsackMax(undecided, items, getEnvRed, getCapex, remCapex),
            computeFractionalKnapsackMax(undecided, items, getEnvRed, getNpv, remNpv),
          );
          if (state.envRed + maxAddEnv < best.primaryValue - EPS) {
            return;
          }
          break;
        }
        case 'maximize_ohs_reduction': {
          const maxAddOhs = Math.min(
            computeGroupAwareMaxAdditive(undecided, items, numGroups, getOhsRed),
            computeFractionalKnapsackMax(undecided, items, getOhsRed, getCapex, remCapex),
            computeFractionalKnapsackMax(undecided, items, getOhsRed, getNpv, remNpv),
          );
          if (state.ohsRed + maxAddOhs < best.primaryValue - EPS) {
            return;
          }
          break;
        }
      }
    }

    const { branchIdx, firstValue } = selectBranchVariable(
      undecided,
      needEnv,
      needOhs,
    );
    const secondValue: 0 | 1 = firstValue === 1 ? 0 : 1;
    const branchValues: readonly [0 | 1, 0 | 1] = [firstValue, secondValue];

    for (let b = 0; b < 2; b++) {
      const val = branchValues[b];
      if (val === undefined) continue;

      const savedTrailLen = trail.length;
      const savedCapex = state.capex;
      const savedNpv = state.npv;
      const savedEnvRed = state.envRed;
      const savedOhsRed = state.ohsRed;
      const savedLiabRed = state.liabRed;
      const savedHigherOrderCount = state.higherOrderCount;

      if (propagateWithDomainFiltering([[branchIdx, val]])) {
        dfs();
      }

      restoreState(
        savedTrailLen,
        savedCapex,
        savedNpv,
        savedEnvRed,
        savedOhsRed,
        savedLiabRed,
        savedHigherOrderCount,
      );

      if (!exhausted) {
        return;
      }
    }
  }

  // Root-level static propagation (deadlines, structural mutex conflicts, mandatory items)
  const rootQueue: Array<readonly [number, 0 | 1]> = [];
  for (let i = 0; i < n; i++) {
    const item = items[i];
    if (item === undefined) continue;
    if (
      config.enforceDeadline &&
      item.spec.implementationMonths > config.regulatoryDeadlineMonths
    ) {
      rootQueue.push([i, 0]);
    }
    if (item.closureHasMutexConflict) {
      rootQueue.push([i, 0]);
    }
    if (item.spec.mandatory === true) {
      rootQueue.push([i, 1]);
    }
  }

  if (!propagateWithDomainFiltering(rootQueue)) {
    return {
      feasible: false,
      best: null,
      nodesExplored: 1,
      exhausted: true,
    };
  }

  dfs();

  return {
    feasible: best !== null,
    best,
    nodesExplored: Math.max(1, nodesExplored),
    exhausted,
  };
}

export function verifyRemediationOhsSelection(
  request: RemediationOhsPortfolioRequest,
  selectedIds: readonly string[],
): SelectionVerificationResult {
  assertValidRequest(request);

  const violations: string[] = [];
  const specById = new Map<string, InterventionOptionSpec>();
  for (let i = 0; i < request.interventions.length; i++) {
    const spec = request.interventions[i];
    if (spec !== undefined) {
      specById.set(spec.id, spec);
    }
  }

  const selectedSet = new Set<string>();
  const selectedSpecs: InterventionOptionSpec[] = [];

  for (let i = 0; i < selectedIds.length; i++) {
    const id = selectedIds[i];
    if (id === undefined) continue;
    if (selectedSet.has(id)) {
      violations.push(`DUPLICATE_SELECTION: Intervention "${id}" appears more than once.`);
      continue;
    }
    const spec = specById.get(id);
    if (spec === undefined) {
      violations.push(`UNKNOWN_SELECTED_ID: Intervention "${id}" does not exist in request.`);
      continue;
    }
    selectedSet.add(id);
    selectedSpecs.push(spec);
  }

  let totalCapexBrl = 0;
  let totalNpvCostBrl = 0;
  let totalAnnualOpexBrl = 0;
  let totalLiabilityReductionBrl = 0;
  let totalEnvReduction = 0;
  let totalOhsReduction = 0;
  let maxImplementationMonths = 0;

  const groupSelections = new Map<string, string[]>();

  for (let i = 0; i < selectedSpecs.length; i++) {
    const spec = selectedSpecs[i];
    if (spec === undefined) continue;

    const npv = computeInterventionNpvCost(
      spec.capexBrl,
      spec.annualOpexBrl,
      request.discountRateAnnual,
      request.horizonYears,
    );
    totalCapexBrl += spec.capexBrl;
    totalNpvCostBrl += npv;
    totalAnnualOpexBrl += spec.annualOpexBrl;
    totalLiabilityReductionBrl += spec.liabilityReductionBrl;
    totalEnvReduction += spec.envRiskReduction;
    totalOhsReduction += spec.ohsRiskReduction;

    if (spec.implementationMonths > maxImplementationMonths) {
      maxImplementationMonths = spec.implementationMonths;
    }

    if (spec.implementationMonths > request.regulatoryDeadlineMonths) {
      violations.push(
        `REGULATORY_DEADLINE_VIOLATION: Intervention "${spec.id}" (${spec.implementationMonths} months) exceeds regulatoryDeadlineMonths (${request.regulatoryDeadlineMonths}).`,
      );
    }

    if (spec.mutualExclusionGroupId !== undefined) {
      const existing = groupSelections.get(spec.mutualExclusionGroupId);
      if (existing === undefined) {
        groupSelections.set(spec.mutualExclusionGroupId, [spec.id]);
      } else {
        existing.push(spec.id);
      }
    }

    if (spec.prerequisiteIds !== undefined) {
      for (let k = 0; k < spec.prerequisiteIds.length; k++) {
        const prereqId = spec.prerequisiteIds[k];
        if (prereqId !== undefined && !selectedSet.has(prereqId)) {
          violations.push(
            `PREREQUISITE_VIOLATION: Selected intervention "${spec.id}" requires unselected prerequisite "${prereqId}".`,
          );
        }
      }
    }
  }

  for (const [groupId, members] of groupSelections.entries()) {
    if (members.length > 1) {
      violations.push(
        `MUTUAL_EXCLUSION_VIOLATION: Mutual exclusion group "${groupId}" has ${members.length} selected interventions (${members.join(', ')}).`,
      );
    }
  }

  for (let i = 0; i < request.interventions.length; i++) {
    const spec = request.interventions[i];
    if (spec !== undefined && spec.mandatory === true && !selectedSet.has(spec.id)) {
      violations.push(
        `MANDATORY_VIOLATION: Mandatory intervention "${spec.id}" is not selected.`,
      );
    }
  }

  totalCapexBrl = cleanZero(totalCapexBrl);
  totalNpvCostBrl = cleanZero(totalNpvCostBrl);
  totalAnnualOpexBrl = cleanZero(totalAnnualOpexBrl);
  totalLiabilityReductionBrl = cleanZero(totalLiabilityReductionBrl);

  if (totalCapexBrl > request.budgetCapexBrl + EPS) {
    violations.push(
      `CAPEX_BUDGET_VIOLATION: Total CAPEX (${formatAmount(totalCapexBrl)} BRL) exceeds budgetCapexBrl (${formatAmount(request.budgetCapexBrl)} BRL).`,
    );
  }

  if (
    request.budgetTotalNpvBrl !== undefined &&
    totalNpvCostBrl > request.budgetTotalNpvBrl + EPS
  ) {
    violations.push(
      `NPV_BUDGET_VIOLATION: Total NPV (${formatAmount(totalNpvCostBrl)} BRL) exceeds budgetTotalNpvBrl (${formatAmount(request.budgetTotalNpvBrl)} BRL).`,
    );
  }

  const residualEnvRisk = cleanZero(
    Math.max(0, request.baselineEnvironmentalRiskIndex - totalEnvReduction),
  );
  const residualOhsRisk = cleanZero(
    Math.max(0, request.baselineOhsRiskIndex - totalOhsReduction),
  );

  if (residualEnvRisk > request.targetMaxResidualEnvRisk + EPS) {
    violations.push(
      `ENV_RISK_TARGET_VIOLATION: Residual environmental risk (${formatAmount(residualEnvRisk)}) exceeds targetMaxResidualEnvRisk (${formatAmount(request.targetMaxResidualEnvRisk)}).`,
    );
  }

  if (residualOhsRisk > request.targetMaxResidualOhsRisk + EPS) {
    violations.push(
      `OHS_RISK_TARGET_VIOLATION: Residual OHS risk (${formatAmount(residualOhsRisk)}) exceeds targetMaxResidualOhsRisk (${formatAmount(request.targetMaxResidualOhsRisk)}).`,
    );
  }

  return {
    valid: violations.length === 0,
    violations,
    totalCapexBrl,
    totalNpvCostBrl,
    totalAnnualOpexBrl,
    totalLiabilityReductionBrl,
    residualEnvRisk,
    residualOhsRisk,
    maxImplementationMonths,
  };
}

function diagnoseInfeasibility(
  request: RemediationOhsPortfolioRequest,
  prepared: PreparedPortfolio,
): readonly string[] {
  const reasons: string[] = [];
  const items = prepared.items;

  // 1. Inspect mandatory closure (mandatory interventions + all transitive prerequisites)
  const mandatoryClosure = new Set<number>();
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item === undefined || item.spec.mandatory !== true) continue;
    mandatoryClosure.add(i);
    for (let k = 0; k < item.transitivePrereqIndices.length; k++) {
      const pIdx = item.transitivePrereqIndices[k];
      if (pIdx !== undefined) {
        mandatoryClosure.add(pIdx);
      }
    }
  }

  let mandatoryCapex = 0;
  let mandatoryNpv = 0;
  let hasMandatoryStructuralConflict = false;
  const mandatoryGroupOwner = new Map<number, string>();

  for (const idx of mandatoryClosure) {
    const item = items[idx];
    if (item === undefined) continue;
    mandatoryCapex += item.spec.capexBrl;
    mandatoryNpv += item.npvCostBrl;

    if (item.spec.implementationMonths > request.regulatoryDeadlineMonths) {
      hasMandatoryStructuralConflict = true;
      reasons.push(
        `REGULATORY_DEADLINE_MANDATORY_CONFLICT: Mandatory intervention (or required prerequisite) "${item.spec.id}" requires ${item.spec.implementationMonths} months, exceeding regulatoryDeadlineMonths (${request.regulatoryDeadlineMonths} months).`,
      );
    }

    if (item.groupIndex !== -1) {
      const prevOwner = mandatoryGroupOwner.get(item.groupIndex);
      if (prevOwner !== undefined) {
        hasMandatoryStructuralConflict = true;
        const groupId = prepared.groupIds[item.groupIndex] ?? String(item.groupIndex);
        reasons.push(
          `MUTUAL_EXCLUSION_MANDATORY_CONFLICT: Mandatory interventions "${prevOwner}" and "${item.spec.id}" conflict in mutualExclusionGroupId "${groupId}".`,
        );
      } else {
        mandatoryGroupOwner.set(item.groupIndex, item.spec.id);
      }
    }
  }

  if (mandatoryCapex > request.budgetCapexBrl + EPS) {
    reasons.push(
      `CAPEX_BUDGET_MANDATORY_EXCEEDED: Mandatory interventions require CAPEX ${formatAmount(mandatoryCapex)} BRL, exceeding budgetCapexBrl (${formatAmount(request.budgetCapexBrl)} BRL).`,
    );
  }

  if (
    request.budgetTotalNpvBrl !== undefined &&
    mandatoryNpv > request.budgetTotalNpvBrl + EPS
  ) {
    reasons.push(
      `NPV_BUDGET_MANDATORY_EXCEEDED: Mandatory interventions require NPV ${formatAmount(mandatoryNpv)} BRL, exceeding budgetTotalNpvBrl (${formatAmount(request.budgetTotalNpvBrl)} BRL).`,
    );
  }

  if (hasMandatoryStructuralConflict) {
    return reasons;
  }

  const baseDiagConfig = {
    capexBudget: Infinity,
    npvBudget: Infinity,
    regulatoryDeadlineMonths: request.regulatoryDeadlineMonths,
    baselineEnvRisk: request.baselineEnvironmentalRiskIndex,
    baselineOhsRisk: request.baselineOhsRiskIndex,
    requireAtLeastOneHigherOrderOhs: false,
    maxNodes: DEFAULT_MAX_BNB_NODES,
  };

  // 2. Check environmental risk target reachability (without budget, with/without deadline)
  let envReachableWithinDeadline = true;
  if (prepared.requiredEnvReduction > EPS) {
    const envWithDeadline = runExactBinarySearch(prepared, {
      ...baseDiagConfig,
      objectiveKind: 'maximize_env_reduction',
      enforceDeadline: true,
      requiredEnvReduction: 0,
      requiredOhsReduction: 0,
    });
    const maxEnvWithDeadline = envWithDeadline.best?.envReduction ?? 0;

    if (maxEnvWithDeadline < prepared.requiredEnvReduction - EPS) {
      envReachableWithinDeadline = false;
      const envNoDeadline = runExactBinarySearch(prepared, {
        ...baseDiagConfig,
        objectiveKind: 'maximize_env_reduction',
        enforceDeadline: false,
        requiredEnvReduction: 0,
        requiredOhsReduction: 0,
      });
      const maxEnvNoDeadline = envNoDeadline.best?.envReduction ?? 0;

      if (maxEnvNoDeadline >= prepared.requiredEnvReduction - EPS) {
        reasons.push(
          `REGULATORY_DEADLINE_BLOCKS_ENV_RISK_TARGET: Regulatory deadline (${request.regulatoryDeadlineMonths} months) excludes interventions needed to reach targetMaxResidualEnvRisk (${formatAmount(request.targetMaxResidualEnvRisk)}); max achievable reduction within deadline is ${formatAmount(maxEnvWithDeadline)} vs required ${formatAmount(prepared.requiredEnvReduction)}.`,
        );
      } else {
        reasons.push(
          `ENV_RISK_TARGET_UNREACHABLE_BY_CATALOG: Maximum achievable environmental risk reduction (${formatAmount(maxEnvNoDeadline)}) cannot satisfy required reduction (${formatAmount(prepared.requiredEnvReduction)}) for targetMaxResidualEnvRisk (${formatAmount(request.targetMaxResidualEnvRisk)}).`,
        );
      }
    }
  }

  // 3. Check OHS risk target reachability (without budget, with/without deadline)
  let ohsReachableWithinDeadline = true;
  if (prepared.requiredOhsReduction > EPS) {
    const ohsWithDeadline = runExactBinarySearch(prepared, {
      ...baseDiagConfig,
      objectiveKind: 'maximize_ohs_reduction',
      enforceDeadline: true,
      requiredEnvReduction: 0,
      requiredOhsReduction: 0,
    });
    const maxOhsWithDeadline = ohsWithDeadline.best?.ohsReduction ?? 0;

    if (maxOhsWithDeadline < prepared.requiredOhsReduction - EPS) {
      ohsReachableWithinDeadline = false;
      const ohsNoDeadline = runExactBinarySearch(prepared, {
        ...baseDiagConfig,
        objectiveKind: 'maximize_ohs_reduction',
        enforceDeadline: false,
        requiredEnvReduction: 0,
        requiredOhsReduction: 0,
      });
      const maxOhsNoDeadline = ohsNoDeadline.best?.ohsReduction ?? 0;

      if (maxOhsNoDeadline >= prepared.requiredOhsReduction - EPS) {
        reasons.push(
          `REGULATORY_DEADLINE_BLOCKS_OHS_RISK_TARGET: Regulatory deadline (${request.regulatoryDeadlineMonths} months) excludes controls needed to reach targetMaxResidualOhsRisk (${formatAmount(request.targetMaxResidualOhsRisk)}); max achievable reduction within deadline is ${formatAmount(maxOhsWithDeadline)} vs required ${formatAmount(prepared.requiredOhsReduction)}.`,
        );
      } else {
        reasons.push(
          `OHS_RISK_TARGET_UNREACHABLE_BY_CATALOG: Maximum achievable OHS risk reduction (${formatAmount(maxOhsNoDeadline)}) cannot satisfy required reduction (${formatAmount(prepared.requiredOhsReduction)}) for targetMaxResidualOhsRisk (${formatAmount(request.targetMaxResidualOhsRisk)}).`,
        );
      }
    }
  }

  // 4. Joint reachability & budget bottleneck checks
  if (envReachableWithinDeadline && ohsReachableWithinDeadline) {
    const minCapexJoint = runExactBinarySearch(prepared, {
      ...baseDiagConfig,
      objectiveKind: 'minimize_capex_cost',
      enforceDeadline: true,
      requiredEnvReduction: prepared.requiredEnvReduction,
      requiredOhsReduction: prepared.requiredOhsReduction,
    });

    if (!minCapexJoint.feasible || minCapexJoint.best === null) {
      reasons.push(
        `MUTUAL_EXCLUSION_OR_COMBINED_TARGETS_CONFLICT: Environmental risk target (${formatAmount(request.targetMaxResidualEnvRisk)}) and OHS risk target (${formatAmount(request.targetMaxResidualOhsRisk)}) cannot be satisfied simultaneously under mutual exclusion, prerequisite, and regulatory deadline constraints.`,
      );
    } else {
      const capexNeeded = minCapexJoint.best.totalCapexBrl;
      const capexExceeded = capexNeeded > request.budgetCapexBrl + EPS;
      if (capexExceeded) {
        reasons.push(
          `CAPEX_BUDGET_INSUFFICIENT: Minimum CAPEX required to satisfy environmental and OHS risk targets within regulatory deadline is ${formatAmount(capexNeeded)} BRL, exceeding budgetCapexBrl (${formatAmount(request.budgetCapexBrl)} BRL).`,
        );

        if (prepared.requiredEnvReduction > EPS) {
          const minCapexEnv = runExactBinarySearch(prepared, {
            ...baseDiagConfig,
            objectiveKind: 'minimize_capex_cost',
            enforceDeadline: true,
            requiredEnvReduction: prepared.requiredEnvReduction,
            requiredOhsReduction: 0,
          });
          if (
            minCapexEnv.best !== null &&
            minCapexEnv.best.totalCapexBrl > request.budgetCapexBrl + EPS
          ) {
            reasons.push(
              `ENV_RISK_TARGET_EXCEEDS_CAPEX_BUDGET: Reaching targetMaxResidualEnvRisk (${formatAmount(request.targetMaxResidualEnvRisk)}) alone requires CAPEX ${formatAmount(minCapexEnv.best.totalCapexBrl)} BRL vs budgetCapexBrl (${formatAmount(request.budgetCapexBrl)} BRL).`,
            );
          }
        }

        if (prepared.requiredOhsReduction > EPS) {
          const minCapexOhs = runExactBinarySearch(prepared, {
            ...baseDiagConfig,
            objectiveKind: 'minimize_capex_cost',
            enforceDeadline: true,
            requiredEnvReduction: 0,
            requiredOhsReduction: prepared.requiredOhsReduction,
          });
          if (
            minCapexOhs.best !== null &&
            minCapexOhs.best.totalCapexBrl > request.budgetCapexBrl + EPS
          ) {
            reasons.push(
              `OHS_RISK_TARGET_EXCEEDS_CAPEX_BUDGET: Reaching targetMaxResidualOhsRisk (${formatAmount(request.targetMaxResidualOhsRisk)}) alone requires CAPEX ${formatAmount(minCapexOhs.best.totalCapexBrl)} BRL vs budgetCapexBrl (${formatAmount(request.budgetCapexBrl)} BRL).`,
            );
          }
        }
      }

      let npvExceeded = false;
      if (request.budgetTotalNpvBrl !== undefined) {
        const minNpvJoint = runExactBinarySearch(prepared, {
          ...baseDiagConfig,
          objectiveKind: 'minimize_npv_cost',
          enforceDeadline: true,
          requiredEnvReduction: prepared.requiredEnvReduction,
          requiredOhsReduction: prepared.requiredOhsReduction,
        });
        if (
          minNpvJoint.best !== null &&
          minNpvJoint.best.totalNpvCostBrl > request.budgetTotalNpvBrl + EPS
        ) {
          npvExceeded = true;
          reasons.push(
            `NPV_BUDGET_INSUFFICIENT: Minimum total NPV required to satisfy environmental and OHS risk targets within regulatory deadline is ${formatAmount(minNpvJoint.best.totalNpvCostBrl)} BRL, exceeding budgetTotalNpvBrl (${formatAmount(request.budgetTotalNpvBrl)} BRL).`,
          );
        }
      }

      if (
        !capexExceeded &&
        !npvExceeded &&
        request.budgetTotalNpvBrl !== undefined
      ) {
        reasons.push(
          `JOINT_CAPEX_AND_NPV_BUDGET_CONFLICT: CAPEX budget (${formatAmount(request.budgetCapexBrl)} BRL) and total NPV budget (${formatAmount(request.budgetTotalNpvBrl)} BRL) cannot be satisfied simultaneously while achieving both environmental and OHS risk targets.`,
        );
      }
    }
  }

  if (reasons.length === 0) {
    reasons.push(
      'COMBINED_CONSTRAINTS_INFEASIBLE: No binary portfolio satisfies all budget, regulatory deadline, risk target, mutual exclusion, prerequisite, and mandatory constraints simultaneously.',
    );
  }

  return reasons;
}

function resolveHighestHierarchyLevel(
  levels: readonly OhsHierarchyLevel[],
): OhsHierarchyLevel | null {
  let highest: OhsHierarchyLevel | null = null;
  let highestRank = Infinity;
  for (let i = 0; i < levels.length; i++) {
    const level = levels[i];
    if (level === undefined) continue;
    const rank = OHS_HIERARCHY_RANK[level];
    if (rank < highestRank) {
      highestRank = rank;
      highest = level;
    }
  }
  return highest;
}

function buildOhsHierarchyAudit(
  request: RemediationOhsPortfolioRequest,
  prepared: PreparedPortfolio,
  selectedInterventions: readonly SelectedInterventionSummary[],
  status: RemediationOhsPlanStatus,
): OhsHierarchyAudit {
  const counts: Record<OhsHierarchyLevel, number> = {
    elimination: 0,
    substitution: 0,
    engineering: 0,
    administrative: 0,
    ppe: 0,
  };

  if (status === 'INFEASIBLE') {
    return {
      reliesOnlyOnLowerOrderControls: false,
      higherOrderFeasibleAlternativeAvailable: false,
      alertTriggered: false,
      alertCode: 'NO_FEASIBLE_SOLUTION',
      highestSelectedLevel: null,
      selectedLevels: [],
      countsByLevel: counts,
      advisoryMessage:
        'ISO 45001 Clause 8.1.2 hierarchy audit could not evaluate an active portfolio because the problem is infeasible.',
    };
  }

  const levelSet = new Set<OhsHierarchyLevel>();
  let higherOrderSelectedCount = 0;
  let lowerOrderSelectedCount = 0;

  for (let i = 0; i < selectedInterventions.length; i++) {
    const item = selectedInterventions[i];
    if (item === undefined || item.ohsHierarchyLevel === undefined) continue;
    const level = item.ohsHierarchyLevel;
    counts[level] += 1;
    levelSet.add(level);
    if (HIGHER_ORDER_OHS_LEVELS.has(level)) {
      higherOrderSelectedCount += 1;
    } else if (LOWER_ORDER_OHS_LEVELS.has(level)) {
      lowerOrderSelectedCount += 1;
    }
  }

  const selectedLevels = [...levelSet].sort(
    (a, b) => OHS_HIERARCHY_RANK[a] - OHS_HIERARCHY_RANK[b],
  );
  const highestSelectedLevel = resolveHighestHierarchyLevel(selectedLevels);
  const reliesOnlyOnLowerOrderControls =
    higherOrderSelectedCount === 0 && lowerOrderSelectedCount > 0;

  if (!reliesOnlyOnLowerOrderControls) {
    const advisoryMessage =
      higherOrderSelectedCount > 0 && highestSelectedLevel !== null
        ? `ISO 45001 Clause 8.1.2 aligned: portfolio includes higher-order OHS control(s) up to "${highestSelectedLevel}".`
        : 'No lower-order-only OHS control dependency detected in the selected portfolio.';
    return {
      reliesOnlyOnLowerOrderControls: false,
      higherOrderFeasibleAlternativeAvailable: higherOrderSelectedCount > 0,
      alertTriggered: false,
      alertCode: 'NONE',
      highestSelectedLevel,
      selectedLevels,
      countsByLevel: counts,
      advisoryMessage,
    };
  }

  // Exact feasibility search requiring at least one higher-order control (elimination/substitution/engineering)
  const higherOrderSearch = runExactBinarySearch(prepared, {
    objectiveKind: 'minimize_npv_cost',
    capexBudget: request.budgetCapexBrl,
    npvBudget: request.budgetTotalNpvBrl ?? Infinity,
    enforceDeadline: true,
    regulatoryDeadlineMonths: request.regulatoryDeadlineMonths,
    requiredEnvReduction: prepared.requiredEnvReduction,
    requiredOhsReduction: prepared.requiredOhsReduction,
    baselineEnvRisk: request.baselineEnvironmentalRiskIndex,
    baselineOhsRisk: request.baselineOhsRiskIndex,
    requireAtLeastOneHigherOrderOhs: true,
    maxNodes: DEFAULT_MAX_BNB_NODES,
  });

  if (higherOrderSearch.feasible && higherOrderSearch.best !== null) {
    const alt = higherOrderSearch.best;
    const altIds: string[] = [];
    const altLevels: OhsHierarchyLevel[] = [];
    for (let k = 0; k < alt.selectedIndices.length; k++) {
      const idx = alt.selectedIndices[k];
      const item = idx === undefined ? undefined : prepared.items[idx];
      if (item === undefined) continue;
      altIds.push(item.spec.id);
      if (item.spec.ohsHierarchyLevel !== undefined) {
        altLevels.push(item.spec.ohsHierarchyLevel);
      }
    }
    const altHighestLevel =
      resolveHighestHierarchyLevel(altLevels) ?? 'engineering';

    return {
      reliesOnlyOnLowerOrderControls: true,
      higherOrderFeasibleAlternativeAvailable: true,
      alertTriggered: true,
      alertCode: 'ISO_45001_LOWER_ORDER_ONLY_WITH_HIGHER_ORDER_ALTERNATIVE',
      highestSelectedLevel,
      selectedLevels,
      countsByLevel: counts,
      recommendedHigherOrderAlternative: {
        selectedInterventionIds: altIds,
        totalCapexBrl: alt.totalCapexBrl,
        totalNpvCostBrl: alt.totalNpvCostBrl,
        residualEnvRisk: alt.residualEnvRisk,
        residualOhsRisk: alt.residualOhsRisk,
        highestHierarchyLevel: altHighestLevel,
      },
      advisoryMessage: `ISO 45001 Clause 8.1.2 alert: optimal plan relies exclusively on lower-order controls (${selectedLevels.join(', ')}), although a feasible alternative including "${altHighestLevel}" control(s) exists within budget and deadline (NPV ${formatAmount(alt.totalNpvCostBrl)} BRL).`,
    };
  }

  return {
    reliesOnlyOnLowerOrderControls: true,
    higherOrderFeasibleAlternativeAvailable: false,
    alertTriggered: false,
    alertCode: 'ISO_45001_LOWER_ORDER_ONLY_NO_HIGHER_ORDER_ALTERNATIVE',
    highestSelectedLevel,
    selectedLevels,
    countsByLevel: counts,
    advisoryMessage: `ISO 45001 Clause 8.1.2 notice: plan relies on lower-order controls (${selectedLevels.join(', ')}); no elimination, substitution, or engineering alternative satisfies all budget and deadline constraints.`,
  };
}

function buildParetoFrontierPreview(
  request: RemediationOhsPortfolioRequest,
  prepared: PreparedPortfolio,
  primaryBest: InternalCandidate | null,
): readonly ParetoFrontierPoint[] {
  const npvCap = request.budgetTotalNpvBrl ?? Infinity;
  const rawPoints = new Map<string, ParetoFrontierPoint>();

  function registerCandidate(
    candidate: InternalCandidate | null,
    label: string,
  ): void {
    if (candidate === null) return;
    const ids: string[] = [];
    for (let k = 0; k < candidate.selectedIndices.length; k++) {
      const idx = candidate.selectedIndices[k];
      const item = idx === undefined ? undefined : prepared.items[idx];
      if (item !== undefined) {
        ids.push(item.spec.id);
      }
    }
    const key = candidate.canonicalIdKey;
    const combinedResidualRiskNormalized = cleanZero(
      1 - candidate.combinedNormalizedRiskReduction,
    );
    const meetsRiskTargets =
      candidate.residualEnvRisk <= request.targetMaxResidualEnvRisk + EPS &&
      candidate.residualOhsRisk <= request.targetMaxResidualOhsRisk + EPS;

    if (!rawPoints.has(key)) {
      rawPoints.set(key, {
        label,
        selectedInterventionIds: ids,
        totalCapexBrl: candidate.totalCapexBrl,
        totalNpvCostBrl: candidate.totalNpvCostBrl,
        residualEnvRisk: candidate.residualEnvRisk,
        residualOhsRisk: candidate.residualOhsRisk,
        combinedResidualRiskNormalized,
        projectedEcbtNetGainBrl: candidate.projectedEcbtNetGainBrl,
        meetsRiskTargets,
      });
    }
  }

  const baseParetoConfig = {
    capexBudget: request.budgetCapexBrl,
    enforceDeadline: true,
    regulatoryDeadlineMonths: request.regulatoryDeadlineMonths,
    baselineEnvRisk: request.baselineEnvironmentalRiskIndex,
    baselineOhsRisk: request.baselineOhsRiskIndex,
    requireAtLeastOneHigherOrderOhs: false,
    maxNodes: DEFAULT_MAX_BNB_NODES,
  };

  // 1. Active optimal point (if feasible)
  registerCandidate(primaryBest, 'selected_optimum');

  // 2. Minimal-cost structurally feasible point (targets relaxed)
  const minCostBaseline = runExactBinarySearch(prepared, {
    ...baseParetoConfig,
    objectiveKind: 'minimize_npv_cost',
    npvBudget: npvCap,
    requiredEnvReduction: 0,
    requiredOhsReduction: 0,
  });
  registerCandidate(minCostBaseline.best, 'min_cost_baseline');

  // 3. Minimal-cost target-compliant point
  const minCostCompliant = runExactBinarySearch(prepared, {
    ...baseParetoConfig,
    objectiveKind: 'minimize_npv_cost',
    npvBudget: npvCap,
    requiredEnvReduction: prepared.requiredEnvReduction,
    requiredOhsReduction: prepared.requiredOhsReduction,
  });
  registerCandidate(minCostCompliant.best, 'min_cost_target_compliant');

  // 4. Maximum-risk-reduction point within budget (targets relaxed to still yield curve if infeasible)
  const maxRiskRed = runExactBinarySearch(prepared, {
    ...baseParetoConfig,
    objectiveKind: 'maximize_risk_reduction',
    npvBudget: npvCap,
    requiredEnvReduction: 0,
    requiredOhsReduction: 0,
  });
  registerCandidate(maxRiskRed.best, 'max_risk_reduction_in_budget');

  // 5. Epsilon-constraint intermediate NPV levels between min cost and max risk reduction
  if (minCostBaseline.best !== null && maxRiskRed.best !== null) {
    const lowNpv = minCostBaseline.best.totalNpvCostBrl;
    const highNpv = maxRiskRed.best.totalNpvCostBrl;
    if (highNpv - lowNpv > EPS) {
      for (let step = 1; step <= PARETO_INTERMEDIATE_STEPS; step++) {
        const fraction = step / (PARETO_INTERMEDIATE_STEPS + 1);
        const capNpv = Math.min(npvCap, lowNpv + (highNpv - lowNpv) * fraction);
        const stepSearch = runExactBinarySearch(prepared, {
          ...baseParetoConfig,
          objectiveKind: 'maximize_risk_reduction',
          npvBudget: capNpv,
          requiredEnvReduction: 0,
          requiredOhsReduction: 0,
        });
        registerCandidate(stepSearch.best, `pareto_step_${step}`);
      }
    }
  }

  // Sort by ascending NPV cost, then ascending combined residual risk, then descending ECBT net gain
  const sorted = [...rawPoints.values()].sort((a, b) => {
    if (Math.abs(a.totalNpvCostBrl - b.totalNpvCostBrl) > EPS) {
      return a.totalNpvCostBrl - b.totalNpvCostBrl;
    }
    if (
      Math.abs(
        a.combinedResidualRiskNormalized - b.combinedResidualRiskNormalized,
      ) > EPS
    ) {
      return (
        a.combinedResidualRiskNormalized - b.combinedResidualRiskNormalized
      );
    }
    return b.projectedEcbtNetGainBrl - a.projectedEcbtNetGainBrl;
  });

  // Extract strictly non-dominated 2D Pareto frontier (cost vs combined residual risk)
  const frontier: ParetoFrontierPoint[] = [];
  let bestResidualSoFar = Infinity;

  for (let i = 0; i < sorted.length; i++) {
    const point = sorted[i];
    if (point === undefined) continue;
    if (point.combinedResidualRiskNormalized < bestResidualSoFar - EPS) {
      frontier.push(point);
      bestResidualSoFar = point.combinedResidualRiskNormalized;
    }
  }

  return frontier;
}

export function buildRemediationOhsLinearModel(
  request: RemediationOhsPortfolioRequest,
): LinearProgramModel {
  assertValidRequest(request);

  if (request.interventions.length === 0) {
    throw new RemediationOhsValidationError(
      'EMPTY_INTERVENTIONS',
      'Cannot build LinearProgramModel when interventions list is empty.',
      [
        {
          code: 'EMPTY_INTERVENTIONS',
          field: 'interventions',
          message: 'At least one intervention is required to construct a linear model.',
        },
      ],
    );
  }

  const prepared = preparePortfolio(request);
  const items = prepared.items;
  const n = items.length;
  const isRiskMode = request.objectiveMode === 'maximize_risk_reduction';
  const totalVars = isRiskMode ? n + 2 : n;

  const variables: OptimizationVariableSpec[] = [];
  const objectiveCoeffs: number[] = [];

  for (let i = 0; i < n; i++) {
    const item = items[i];
    if (item === undefined) continue;
    const lowerBound = item.spec.mandatory === true ? 1 : 0;
    const upperBound =
      item.spec.implementationMonths > request.regulatoryDeadlineMonths ? 0 : 1;
    variables.push({
      id: `x_${item.spec.id}`,
      lowerBound,
      upperBound,
      varType: 'binary',
    });

    if (request.objectiveMode === 'minimize_npv_cost') {
      objectiveCoeffs.push(item.npvCostBrl);
    } else if (request.objectiveMode === 'maximize_ecbt_net_gain') {
      objectiveCoeffs.push(item.netEcbtGainBrl);
    } else {
      objectiveCoeffs.push(0);
    }
  }

  if (isRiskMode) {
    variables.push({
      id: 'eff_env_reduction',
      lowerBound: 0,
      upperBound: request.baselineEnvironmentalRiskIndex,
      varType: 'continuous',
    });
    variables.push({
      id: 'eff_ohs_reduction',
      lowerBound: 0,
      upperBound: request.baselineOhsRiskIndex,
      varType: 'continuous',
    });
    objectiveCoeffs.push(0.5 / request.baselineEnvironmentalRiskIndex);
    objectiveCoeffs.push(0.5 / request.baselineOhsRiskIndex);
  }

  const constraints: LinearConstraintSpec[] = [];

  // CAPEX budget constraint
  const capexCoeffs = new Array<number>(totalVars).fill(0);
  for (let i = 0; i < n; i++) {
    const item = items[i];
    if (item !== undefined) {
      capexCoeffs[i] = item.spec.capexBrl;
    }
  }
  constraints.push({
    id: 'budget_capex',
    coeffs: capexCoeffs,
    relation: '<=',
    rhs: request.budgetCapexBrl,
  });

  // Total NPV budget constraint (when provided)
  if (request.budgetTotalNpvBrl !== undefined) {
    const npvCoeffs = new Array<number>(totalVars).fill(0);
    for (let i = 0; i < n; i++) {
      const item = items[i];
      if (item !== undefined) {
        npvCoeffs[i] = item.npvCostBrl;
      }
    }
    constraints.push({
      id: 'budget_total_npv',
      coeffs: npvCoeffs,
      relation: '<=',
      rhs: request.budgetTotalNpvBrl,
    });
  }

  // Environmental risk target constraint
  if (prepared.requiredEnvReduction > 0) {
    const envCoeffs = new Array<number>(totalVars).fill(0);
    for (let i = 0; i < n; i++) {
      const item = items[i];
      if (item !== undefined) {
        envCoeffs[i] = item.spec.envRiskReduction;
      }
    }
    constraints.push({
      id: 'target_env_risk_reduction',
      coeffs: envCoeffs,
      relation: '>=',
      rhs: prepared.requiredEnvReduction,
    });
  }

  // OHS risk target constraint
  if (prepared.requiredOhsReduction > 0) {
    const ohsCoeffs = new Array<number>(totalVars).fill(0);
    for (let i = 0; i < n; i++) {
      const item = items[i];
      if (item !== undefined) {
        ohsCoeffs[i] = item.spec.ohsRiskReduction;
      }
    }
    constraints.push({
      id: 'target_ohs_risk_reduction',
      coeffs: ohsCoeffs,
      relation: '>=',
      rhs: prepared.requiredOhsReduction,
    });
  }

  // Capped effective risk reduction linking constraints for maximize_risk_reduction
  if (isRiskMode) {
    const envCapLink = new Array<number>(totalVars).fill(0);
    const ohsCapLink = new Array<number>(totalVars).fill(0);
    for (let i = 0; i < n; i++) {
      const item = items[i];
      if (item !== undefined) {
        envCapLink[i] = -item.spec.envRiskReduction;
        ohsCapLink[i] = -item.spec.ohsRiskReduction;
      }
    }
    envCapLink[n] = 1;
    ohsCapLink[n + 1] = 1;
    constraints.push({
      id: 'link_eff_env_reduction',
      coeffs: envCapLink,
      relation: '<=',
      rhs: 0,
    });
    constraints.push({
      id: 'link_eff_ohs_reduction',
      coeffs: ohsCapLink,
      relation: '<=',
      rhs: 0,
    });
  }

  // Mutual exclusion group constraints
  for (let g = 0; g < prepared.groups.length; g++) {
    const members = prepared.groups[g];
    const groupId = prepared.groupIds[g] ?? String(g);
    if (members === undefined || members.length <= 1) continue;
    const coeffs = new Array<number>(totalVars).fill(0);
    for (let k = 0; k < members.length; k++) {
      const mIdx = members[k];
      if (mIdx !== undefined) {
        coeffs[mIdx] = 1;
      }
    }
    constraints.push({
      id: `mutex_${groupId}`,
      coeffs,
      relation: '<=',
      rhs: 1,
    });
  }

  // Prerequisite constraints: x_i - x_prereq <= 0
  for (let i = 0; i < n; i++) {
    const item = items[i];
    if (item === undefined) continue;
    for (let k = 0; k < item.directPrereqIndices.length; k++) {
      const pIdx = item.directPrereqIndices[k];
      if (pIdx === undefined) continue;
      const pItem = items[pIdx];
      if (pItem === undefined) continue;
      const coeffs = new Array<number>(totalVars).fill(0);
      coeffs[i] = 1;
      coeffs[pIdx] = -1;
      constraints.push({
        id: `prereq_${item.spec.id}_requires_${pItem.spec.id}`,
        coeffs,
        relation: '<=',
        rhs: 0,
      });
    }
  }

  return {
    problemId: `remediation_ohs_${request.projectId}`,
    sense:
      request.objectiveMode === 'minimize_npv_cost' ? 'minimize' : 'maximize',
    variables,
    objectiveCoeffs,
    constraints,
  };
}

export function optimizeRemediationOhsPlan(
  request: RemediationOhsPortfolioRequest,
): RemediationOhsPlanResult {
  assertValidRequest(request);

  const prepared = preparePortfolio(request);
  const search = runExactBinarySearch(prepared, {
    objectiveKind: request.objectiveMode,
    capexBudget: request.budgetCapexBrl,
    npvBudget: request.budgetTotalNpvBrl ?? Infinity,
    enforceDeadline: true,
    regulatoryDeadlineMonths: request.regulatoryDeadlineMonths,
    requiredEnvReduction: prepared.requiredEnvReduction,
    requiredOhsReduction: prepared.requiredOhsReduction,
    baselineEnvRisk: request.baselineEnvironmentalRiskIndex,
    baselineOhsRisk: request.baselineOhsRiskIndex,
    requireAtLeastOneHigherOrderOhs: false,
    maxNodes: DEFAULT_MAX_BNB_NODES,
  });

  if (!search.feasible || search.best === null) {
    const infeasibilityReasons = diagnoseInfeasibility(request, prepared);
    const ohsHierarchyAudit = buildOhsHierarchyAudit(
      request,
      prepared,
      [],
      'INFEASIBLE',
    );
    const paretoFrontierPreview = buildParetoFrontierPreview(
      request,
      prepared,
      null,
    );

    return {
      projectId: request.projectId,
      objectiveMode: request.objectiveMode,
      status: 'INFEASIBLE',
      selectedInterventions: [],
      totalCapexBrl: 0,
      totalNpvCostBrl: 0,
      totalAnnualOpexBrl: 0,
      totalLiabilityReductionBrl: 0,
      projectedResidualLiabilityBrl: cleanZero(request.baselineLiabilityBrl),
      residualEnvRisk: cleanZero(request.baselineEnvironmentalRiskIndex),
      residualOhsRisk: cleanZero(request.baselineOhsRiskIndex),
      combinedNormalizedRiskReduction: 0,
      projectedEcbtNetGainBrl: 0,
      maxImplementationMonths: 0,
      optimalityCertificate: {
        isGlobalOptimum: false,
        nodesExplored: search.nodesExplored,
        verifiedAllConstraints: false,
        objectiveMode: request.objectiveMode,
        objectiveValue: null,
        constraintViolations: infeasibilityReasons,
      },
      infeasibilityReasons,
      ohsHierarchyAudit,
      paretoFrontierPreview,
    };
  }

  const best = search.best;
  const selectedInterventions: SelectedInterventionSummary[] = [];
  const selectedIds: string[] = [];

  for (let k = 0; k < best.selectedIndices.length; k++) {
    const idx = best.selectedIndices[k];
    const item = idx === undefined ? undefined : prepared.items[idx];
    if (item === undefined) continue;
    selectedIds.push(item.spec.id);
    selectedInterventions.push({
      ...item.spec,
      npvCostBrl: item.npvCostBrl,
      netEcbtContributionBrl: item.netEcbtGainBrl,
    });
  }

  const verification = verifyRemediationOhsSelection(request, selectedIds);
  const ohsHierarchyAudit = buildOhsHierarchyAudit(
    request,
    prepared,
    selectedInterventions,
    'OPTIMAL',
  );
  const paretoFrontierPreview = buildParetoFrontierPreview(
    request,
    prepared,
    best,
  );

  return {
    projectId: request.projectId,
    objectiveMode: request.objectiveMode,
    status: 'OPTIMAL',
    selectedInterventions,
    totalCapexBrl: verification.totalCapexBrl,
    totalNpvCostBrl: verification.totalNpvCostBrl,
    totalAnnualOpexBrl: verification.totalAnnualOpexBrl,
    totalLiabilityReductionBrl: verification.totalLiabilityReductionBrl,
    projectedResidualLiabilityBrl: cleanZero(
      Math.max(
        0,
        request.baselineLiabilityBrl - verification.totalLiabilityReductionBrl,
      ),
    ),
    residualEnvRisk: verification.residualEnvRisk,
    residualOhsRisk: verification.residualOhsRisk,
    combinedNormalizedRiskReduction: best.combinedNormalizedRiskReduction,
    projectedEcbtNetGainBrl: cleanZero(
      verification.totalLiabilityReductionBrl - verification.totalNpvCostBrl,
    ),
    maxImplementationMonths: verification.maxImplementationMonths,
    optimalityCertificate: {
      isGlobalOptimum: search.exhausted && verification.valid,
      nodesExplored: search.nodesExplored,
      verifiedAllConstraints: verification.valid,
      objectiveMode: request.objectiveMode,
      objectiveValue: best.primaryValue,
      constraintViolations: verification.violations,
    },
    infeasibilityReasons: [],
    ohsHierarchyAudit,
    paretoFrontierPreview,
  };
}
