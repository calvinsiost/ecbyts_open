// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-069).

export const PROJECT_ERP_FINANCIAL_SCHEMA_VERSION = 'ecbyts.erp.budget-dre/1.0.0' as const;
export const BASIS_POINTS_SCALE = 10_000;
export const DEFAULT_OVERRUN_THRESHOLD_BPS = 1_000;

export const BUDGET_LINE_CATEGORIES = [
  'field_drilling',
  'lab_analysis',
  'engineering_hours',
  'remediation_equipment',
  'licensing_fees',
  'ohs_controls',
  'subcontractors',
  'travel_logistics',
] as const;

export type BudgetLineCategory = (typeof BUDGET_LINE_CATEGORIES)[number];

export const BUDGET_PROJECT_PHASES = [
  'preliminary',
  'confirmatory',
  'detailed',
  'remediation',
  'monitoring',
] as const;

export type BudgetProjectPhase = (typeof BUDGET_PROJECT_PHASES)[number];

export type BudgetHealthStatus = 'ON_TRACK' | 'WARNING_OVERRUN' | 'OVER_BUDGET';

export type ProfitabilityHealth = 'HEALTHY' | 'TIGHT_MARGIN' | 'BREAKEVEN' | 'LOSS';

export type DirectCostSourceBasis = 'actual' | 'planned';

export type DirectCostsOrigin = 'explicit' | 'budget_actual' | 'budget_planned';

export type ProjectFinancialErrorCode =
  | 'INVALID_REQUIRED_STRING'
  | 'INVALID_INTEGER_CENTS'
  | 'INVALID_NON_NEGATIVE_CENTS'
  | 'INVALID_BASIS_POINTS'
  | 'INVALID_BOOLEAN_FLAG'
  | 'INVALID_BUDGET_CATEGORY'
  | 'INVALID_BUDGET_PHASE'
  | 'INVALID_DIRECT_COST_BASIS'
  | 'INVALID_YEAR_MONTH'
  | 'DUPLICATE_BUDGET_LINE_ID'
  | 'DUPLICATE_CASH_FLOW_MONTH'
  | 'MISSING_DIRECT_COSTS_SOURCE'
  | 'MONETARY_OVERFLOW';

export class ProjectFinancialError extends Error {
  readonly code: ProjectFinancialErrorCode;
  readonly field: string;

  constructor(code: ProjectFinancialErrorCode, field: string, message: string) {
    super(message);
    this.name = 'ProjectFinancialError';
    this.code = code;
    this.field = field;
  }
}

export interface BudgetLineItem {
  readonly id: string;
  readonly phase: BudgetProjectPhase;
  readonly category: BudgetLineCategory;
  readonly description: string;
  readonly plannedCents: number;
  readonly actualCents: number;
  readonly billableToClient: boolean;
}

export interface BudgetVarianceOptions {
  /** Overrun threshold above planned budget in basis points (0..10000, default 1000 = 10.00%). */
  readonly overrunThresholdBps?: number;
}

export interface BudgetLineVarianceItem {
  readonly id: string;
  readonly phase: BudgetProjectPhase;
  readonly category: BudgetLineCategory;
  readonly description: string;
  readonly plannedCents: number;
  readonly actualCents: number;
  readonly billableToClient: boolean;
  readonly varianceCents: number;
  readonly variancePct: number | null;
  readonly burnRatePct: number | null;
  readonly overrunAlert: boolean;
}

export interface BudgetAggregateBucket {
  readonly lineCount: number;
  readonly plannedCents: number;
  readonly actualCents: number;
  readonly varianceCents: number;
  readonly variancePct: number | null;
  readonly burnRatePct: number | null;
  readonly billablePlannedCents: number;
  readonly billableActualCents: number;
  readonly nonBillablePlannedCents: number;
  readonly nonBillableActualCents: number;
  readonly overrunLineCount: number;
  readonly overrunAlert: boolean;
}

export interface ProjectBudgetVarianceReport {
  readonly schemaVersion: typeof PROJECT_ERP_FINANCIAL_SCHEMA_VERSION;
  readonly currency: 'BRL';
  readonly overrunThresholdBps: number;
  readonly lineCount: number;
  readonly totalPlannedCents: number;
  readonly totalActualCents: number;
  readonly varianceCents: number;
  readonly variancePct: number | null;
  readonly burnRatePct: number | null;
  readonly projectOverrunAlert: boolean;
  readonly billablePlannedCents: number;
  readonly billableActualCents: number;
  readonly nonBillablePlannedCents: number;
  readonly nonBillableActualCents: number;
  readonly overrunLineCount: number;
  readonly overrunLineIds: readonly string[];
  readonly hasAnyOverrunAlert: boolean;
  readonly budgetStatus: BudgetHealthStatus;
  readonly lines: readonly BudgetLineVarianceItem[];
  readonly byPhase: Readonly<Record<BudgetProjectPhase, BudgetAggregateBucket>>;
  readonly byCategory: Readonly<Record<BudgetLineCategory, BudgetAggregateBucket>>;
}

export interface ProjectSimplifiedDreInput {
  readonly contractedRevenueCents: number;
  /** Tax deductions rate in basis points (0..10000, e.g., ISS/Simples 500..5000). */
  readonly taxDeductionsBps: number;
  /** Direct project execution costs in integer cents. Optional when `budgetLines` is supplied. */
  readonly directCostsCents?: number;
  /** Optional budget lines used to derive direct costs when `directCostsCents` is omitted. */
  readonly budgetLines?: readonly BudgetLineItem[];
  /** Cost basis used when deriving direct costs from `budgetLines` (default `'actual'`). */
  readonly budgetCostBasis?: DirectCostSourceBasis;
  readonly operatingExpensesCents: number;
  /** Net financial result in integer cents (negative for financial expenses, positive for yields). */
  readonly financialResultCents: number;
  /** Optional avoided environmental liability from digital twin ECBT Score, in integer BRL cents. */
  readonly twinAvoidedLiabilityBrlCents?: number;
}

export interface ProjectSimplifiedDreReport {
  readonly schemaVersion: typeof PROJECT_ERP_FINANCIAL_SCHEMA_VERSION;
  readonly currency: 'BRL';
  readonly grossRevenueCents: number;
  readonly taxDeductionsBps: number;
  readonly taxDeductionsCents: number;
  readonly effectiveTaxRatePct: number | null;
  readonly netRevenueCents: number;
  readonly directCostsCents: number;
  readonly directCostsSource: DirectCostsOrigin;
  readonly grossProfitCents: number;
  readonly grossMarginPct: number | null;
  readonly operatingExpensesCents: number;
  readonly ebitdaCents: number;
  readonly ebitdaMarginPct: number | null;
  readonly financialResultCents: number;
  readonly netIncomeCents: number;
  readonly netMarginPct: number | null;
  readonly profitabilityHealth: ProfitabilityHealth;
  readonly twinAvoidedLiabilityBrlCents: number | null;
  readonly clientEnvironmentalRoiRatio: number | null;
  readonly clientNetEnvironmentalBenefitCents: number | null;
}

export interface MonthlyCashFlowEntry {
  /** Calendar month in strict `YYYY-MM` format (`01`..`12`). */
  readonly yearMonth: string;
  readonly inflowCents: number;
  readonly outflowCents: number;
  readonly milestoneLabel?: string;
}

export interface ProjectCashFlowInput {
  /** Initial balance before the first projected month, in signed integer cents. */
  readonly openingBalanceCents: number;
  readonly entries: readonly MonthlyCashFlowEntry[];
}

export interface MonthlyCashFlowPeriod {
  readonly yearMonth: string;
  readonly openingBalanceCents: number;
  readonly inflowCents: number;
  readonly outflowCents: number;
  readonly netCashFlowCents: number;
  readonly cumulativeBalanceCents: number;
  readonly isDeficit: boolean;
  readonly milestoneLabel?: string;
}

export interface ProjectCashFlowProjectionReport {
  readonly schemaVersion: typeof PROJECT_ERP_FINANCIAL_SCHEMA_VERSION;
  readonly currency: 'BRL';
  readonly openingBalanceCents: number;
  readonly closingBalanceCents: number;
  readonly totalInflowCents: number;
  readonly totalOutflowCents: number;
  readonly totalNetCashFlowCents: number;
  readonly monthCount: number;
  readonly minCumulativeBalanceCents: number;
  readonly minBalanceYearMonth: string | null;
  readonly maxCumulativeBalanceCents: number;
  readonly maxBalanceYearMonth: string | null;
  readonly peakWorkingCapitalNeedCents: number;
  readonly deficitMonths: readonly string[];
  readonly deficitMonthCount: number;
  readonly hasCashDeficit: boolean;
  readonly months: readonly MonthlyCashFlowPeriod[];
}

interface MutableAggregateAccumulator {
  lineCount: number;
  plannedCents: bigint;
  actualCents: bigint;
  billablePlannedCents: bigint;
  billableActualCents: bigint;
  nonBillablePlannedCents: bigint;
  nonBillableActualCents: bigint;
  overrunLineCount: number;
}

interface ValidatedCashFlowEntry {
  readonly yearMonth: string;
  readonly inflowCents: number;
  readonly outflowCents: number;
  readonly milestoneLabel?: string;
}

const VALID_CATEGORIES_SET: ReadonlySet<string> = new Set<string>(BUDGET_LINE_CATEGORIES);
const VALID_PHASES_SET: ReadonlySet<string> = new Set<string>(BUDGET_PROJECT_PHASES);
const YEAR_MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);
const MIN_SAFE_BIGINT = BigInt(Number.MIN_SAFE_INTEGER);
const BPS_SCALE_BIGINT = BigInt(BASIS_POINTS_SCALE);
const TIGHT_MARGIN_THRESHOLD_PCT = 10;

function bigIntToSafeCents(value: bigint, field: string): number {
  if (value > MAX_SAFE_BIGINT || value < MIN_SAFE_BIGINT) {
    throw new ProjectFinancialError(
      'MONETARY_OVERFLOW',
      field,
      `Monetary total for "${field}" exceeded safe integer cent bounds.`,
    );
  }
  return Number(value);
}

function assertRequiredString(value: string, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ProjectFinancialError(
      'INVALID_REQUIRED_STRING',
      field,
      `Field "${field}" must be a non-empty string.`,
    );
  }
  return value.trim();
}

function assertSafeIntegerCents(value: number, field: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
    throw new ProjectFinancialError(
      'INVALID_INTEGER_CENTS',
      field,
      `Field "${field}" must be a safe integer in BRL cents (received ${String(value)}).`,
    );
  }
  return value === 0 ? 0 : value;
}

function assertNonNegativeIntegerCents(value: number, field: string): number {
  const checked = assertSafeIntegerCents(value, field);
  if (checked < 0) {
    throw new ProjectFinancialError(
      'INVALID_NON_NEGATIVE_CENTS',
      field,
      `Field "${field}" must be a non-negative integer in BRL cents (received ${String(value)}).`,
    );
  }
  return checked;
}

function assertBasisPoints(value: number, field: string): number {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > BASIS_POINTS_SCALE
  ) {
    throw new ProjectFinancialError(
      'INVALID_BASIS_POINTS',
      field,
      `Field "${field}" must be an integer basis-point rate within [0, ${BASIS_POINTS_SCALE}] (received ${String(value)}).`,
    );
  }
  return value === 0 ? 0 : value;
}

function assertBooleanFlag(value: boolean, field: string): boolean {
  if (typeof value !== 'boolean') {
    throw new ProjectFinancialError(
      'INVALID_BOOLEAN_FLAG',
      field,
      `Field "${field}" must be a boolean.`,
    );
  }
  return value;
}

function assertBudgetPhase(value: string, field: string): BudgetProjectPhase {
  if (typeof value !== 'string' || !VALID_PHASES_SET.has(value)) {
    throw new ProjectFinancialError(
      'INVALID_BUDGET_PHASE',
      field,
      `Field "${field}" has unsupported project phase "${String(value)}".`,
    );
  }
  return value as BudgetProjectPhase;
}

function assertBudgetCategory(value: string, field: string): BudgetLineCategory {
  if (typeof value !== 'string' || !VALID_CATEGORIES_SET.has(value)) {
    throw new ProjectFinancialError(
      'INVALID_BUDGET_CATEGORY',
      field,
      `Field "${field}" has unsupported budget category "${String(value)}".`,
    );
  }
  return value as BudgetLineCategory;
}

function assertYearMonth(value: string, field: string): string {
  if (typeof value !== 'string' || !YEAR_MONTH_PATTERN.test(value)) {
    throw new ProjectFinancialError(
      'INVALID_YEAR_MONTH',
      field,
      `Field "${field}" must follow strict YYYY-MM format with month 01..12 (received "${String(value)}").`,
    );
  }
  return value;
}

/**
 * Exact half-away-from-zero integer division `numerator / denominator` for positive denominator.
 */
function roundDivHalfAwayFromZero(numerator: bigint, denominator: bigint): bigint {
  const isNegative = numerator < 0n;
  const absNum = isNegative ? -numerator : numerator;
  const quotient = absNum / denominator;
  const remainder = absNum % denominator;
  const roundedAbs = remainder * 2n >= denominator ? quotient + 1n : quotient;
  return isNegative ? -roundedAbs : roundedAbs;
}

/**
 * Exact percentage `(numerator / denominator) * 100` rounded to 2 decimal places using BigInt.
 * Returns `0` when both numerator and denominator are zero, or `null` when dividing non-zero by zero.
 */
function computeExactBudgetPct(numerator: bigint, denominator: bigint): number | null {
  if (denominator === 0n) {
    return numerator === 0n ? 0 : null;
  }
  const scaled = roundDivHalfAwayFromZero(numerator * 10_000n, denominator);
  const pct = Number(scaled) / 100;
  return pct === 0 ? 0 : pct;
}

/**
 * Exact DRE margin percentage `(numerator / denominator) * 100` rounded to 2 decimal places.
 * Always returns `null` when revenue denominator is zero.
 */
function computeExactMarginPct(numerator: bigint, denominator: bigint): number | null {
  if (denominator === 0n) {
    return null;
  }
  const scaled = roundDivHalfAwayFromZero(numerator * 10_000n, denominator);
  const pct = Number(scaled) / 100;
  return pct === 0 ? 0 : pct;
}

/**
 * Exact dimensionless ratio `numerator / denominator` rounded to 4 decimal places.
 */
function computeExactRatio4dp(numerator: bigint, denominator: bigint): number | null {
  if (denominator === 0n) {
    return null;
  }
  const scaled = roundDivHalfAwayFromZero(numerator * 10_000n, denominator);
  const ratio = Number(scaled) / 10_000;
  return ratio === 0 ? 0 : ratio;
}

/**
 * Exact overrun inequality: `actualCents > plannedCents * (1 + thresholdBps / 10000)`.
 * Computed exclusively via BigInt cross-multiplication to eliminate floating-point drift.
 */
function isOverrunBigInt(
  plannedCents: bigint,
  actualCents: bigint,
  overrunThresholdBps: number,
): boolean {
  const limitMultiplier = BPS_SCALE_BIGINT + BigInt(overrunThresholdBps);
  return actualCents * BPS_SCALE_BIGINT > plannedCents * limitMultiplier;
}

function createMutableAccumulator(): MutableAggregateAccumulator {
  return {
    lineCount: 0,
    plannedCents: 0n,
    actualCents: 0n,
    billablePlannedCents: 0n,
    billableActualCents: 0n,
    nonBillablePlannedCents: 0n,
    nonBillableActualCents: 0n,
    overrunLineCount: 0,
  };
}

function accumulateLine(
  bucket: MutableAggregateAccumulator,
  planned: bigint,
  actual: bigint,
  billableToClient: boolean,
  overrunAlert: boolean,
): void {
  bucket.lineCount += 1;
  bucket.plannedCents += planned;
  bucket.actualCents += actual;
  if (billableToClient) {
    bucket.billablePlannedCents += planned;
    bucket.billableActualCents += actual;
  } else {
    bucket.nonBillablePlannedCents += planned;
    bucket.nonBillableActualCents += actual;
  }
  if (overrunAlert) {
    bucket.overrunLineCount += 1;
  }
}

function finalizeBucket(
  bucket: MutableAggregateAccumulator,
  overrunThresholdBps: number,
  fieldPrefix: string,
): BudgetAggregateBucket {
  const varianceBig = bucket.actualCents - bucket.plannedCents;
  return {
    lineCount: bucket.lineCount,
    plannedCents: bigIntToSafeCents(bucket.plannedCents, `${fieldPrefix}.plannedCents`),
    actualCents: bigIntToSafeCents(bucket.actualCents, `${fieldPrefix}.actualCents`),
    varianceCents: bigIntToSafeCents(varianceBig, `${fieldPrefix}.varianceCents`),
    variancePct: computeExactBudgetPct(varianceBig, bucket.plannedCents),
    burnRatePct: computeExactBudgetPct(bucket.actualCents, bucket.plannedCents),
    billablePlannedCents: bigIntToSafeCents(
      bucket.billablePlannedCents,
      `${fieldPrefix}.billablePlannedCents`,
    ),
    billableActualCents: bigIntToSafeCents(
      bucket.billableActualCents,
      `${fieldPrefix}.billableActualCents`,
    ),
    nonBillablePlannedCents: bigIntToSafeCents(
      bucket.nonBillablePlannedCents,
      `${fieldPrefix}.nonBillablePlannedCents`,
    ),
    nonBillableActualCents: bigIntToSafeCents(
      bucket.nonBillableActualCents,
      `${fieldPrefix}.nonBillableActualCents`,
    ),
    overrunLineCount: bucket.overrunLineCount,
    overrunAlert: isOverrunBigInt(bucket.plannedCents, bucket.actualCents, overrunThresholdBps),
  };
}

/**
 * Evaluates planned vs actual environmental project budgets in exact integer BRL cents,
 * flagging per-line and aggregate overruns (>10% default) and rolling up by phase and category.
 */
export function evaluateProjectBudgetVariance(
  items: readonly BudgetLineItem[],
  options?: BudgetVarianceOptions,
): ProjectBudgetVarianceReport {
  const overrunThresholdBps =
    options?.overrunThresholdBps === undefined
      ? DEFAULT_OVERRUN_THRESHOLD_BPS
      : assertBasisPoints(options.overrunThresholdBps, 'options.overrunThresholdBps');

  const phaseAccumulators: Record<BudgetProjectPhase, MutableAggregateAccumulator> = {
    preliminary: createMutableAccumulator(),
    confirmatory: createMutableAccumulator(),
    detailed: createMutableAccumulator(),
    remediation: createMutableAccumulator(),
    monitoring: createMutableAccumulator(),
  };

  const categoryAccumulators: Record<BudgetLineCategory, MutableAggregateAccumulator> = {
    field_drilling: createMutableAccumulator(),
    lab_analysis: createMutableAccumulator(),
    engineering_hours: createMutableAccumulator(),
    remediation_equipment: createMutableAccumulator(),
    licensing_fees: createMutableAccumulator(),
    ohs_controls: createMutableAccumulator(),
    subcontractors: createMutableAccumulator(),
    travel_logistics: createMutableAccumulator(),
  };

  const totalAccumulator = createMutableAccumulator();
  const seenIds = new Set<string>();
  const evaluatedLines: BudgetLineVarianceItem[] = [];
  const overrunLineIds: string[] = [];

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (item === undefined) {
      continue;
    }

    const prefix = `items[${i}]`;
    const id = assertRequiredString(item.id, `${prefix}.id`);
    if (seenIds.has(id)) {
      throw new ProjectFinancialError(
        'DUPLICATE_BUDGET_LINE_ID',
        `${prefix}.id`,
        `Duplicate budget line id "${id}".`,
      );
    }
    seenIds.add(id);

    const phase = assertBudgetPhase(item.phase, `${prefix}.phase`);
    const category = assertBudgetCategory(item.category, `${prefix}.category`);
    const description = assertRequiredString(item.description, `${prefix}.description`);
    const plannedCents = assertNonNegativeIntegerCents(item.plannedCents, `${prefix}.plannedCents`);
    const actualCents = assertNonNegativeIntegerCents(item.actualCents, `${prefix}.actualCents`);
    const billableToClient = assertBooleanFlag(item.billableToClient, `${prefix}.billableToClient`);

    const plannedBig = BigInt(plannedCents);
    const actualBig = BigInt(actualCents);
    const varianceBig = actualBig - plannedBig;
    const varianceCents = bigIntToSafeCents(varianceBig, `${prefix}.varianceCents`);
    const overrunAlert = isOverrunBigInt(plannedBig, actualBig, overrunThresholdBps);

    if (overrunAlert) {
      overrunLineIds.push(id);
    }

    accumulateLine(totalAccumulator, plannedBig, actualBig, billableToClient, overrunAlert);
    accumulateLine(phaseAccumulators[phase], plannedBig, actualBig, billableToClient, overrunAlert);
    accumulateLine(
      categoryAccumulators[category],
      plannedBig,
      actualBig,
      billableToClient,
      overrunAlert,
    );

    evaluatedLines.push({
      id,
      phase,
      category,
      description,
      plannedCents,
      actualCents,
      billableToClient,
      varianceCents,
      variancePct: computeExactBudgetPct(varianceBig, plannedBig),
      burnRatePct: computeExactBudgetPct(actualBig, plannedBig),
      overrunAlert,
    });
  }

  const totalBucket = finalizeBucket(totalAccumulator, overrunThresholdBps, 'total');
  const projectOverrunAlert = totalBucket.overrunAlert;
  const hasAnyOverrunAlert = projectOverrunAlert || overrunLineIds.length > 0;

  let budgetStatus: BudgetHealthStatus = 'ON_TRACK';
  if (projectOverrunAlert) {
    budgetStatus = 'OVER_BUDGET';
  } else if (overrunLineIds.length > 0 || totalBucket.varianceCents > 0) {
    budgetStatus = 'WARNING_OVERRUN';
  }

  const byPhase: Record<BudgetProjectPhase, BudgetAggregateBucket> = {
    preliminary: finalizeBucket(
      phaseAccumulators.preliminary,
      overrunThresholdBps,
      'byPhase.preliminary',
    ),
    confirmatory: finalizeBucket(
      phaseAccumulators.confirmatory,
      overrunThresholdBps,
      'byPhase.confirmatory',
    ),
    detailed: finalizeBucket(phaseAccumulators.detailed, overrunThresholdBps, 'byPhase.detailed'),
    remediation: finalizeBucket(
      phaseAccumulators.remediation,
      overrunThresholdBps,
      'byPhase.remediation',
    ),
    monitoring: finalizeBucket(
      phaseAccumulators.monitoring,
      overrunThresholdBps,
      'byPhase.monitoring',
    ),
  };

  const byCategory: Record<BudgetLineCategory, BudgetAggregateBucket> = {
    field_drilling: finalizeBucket(
      categoryAccumulators.field_drilling,
      overrunThresholdBps,
      'byCategory.field_drilling',
    ),
    lab_analysis: finalizeBucket(
      categoryAccumulators.lab_analysis,
      overrunThresholdBps,
      'byCategory.lab_analysis',
    ),
    engineering_hours: finalizeBucket(
      categoryAccumulators.engineering_hours,
      overrunThresholdBps,
      'byCategory.engineering_hours',
    ),
    remediation_equipment: finalizeBucket(
      categoryAccumulators.remediation_equipment,
      overrunThresholdBps,
      'byCategory.remediation_equipment',
    ),
    licensing_fees: finalizeBucket(
      categoryAccumulators.licensing_fees,
      overrunThresholdBps,
      'byCategory.licensing_fees',
    ),
    ohs_controls: finalizeBucket(
      categoryAccumulators.ohs_controls,
      overrunThresholdBps,
      'byCategory.ohs_controls',
    ),
    subcontractors: finalizeBucket(
      categoryAccumulators.subcontractors,
      overrunThresholdBps,
      'byCategory.subcontractors',
    ),
    travel_logistics: finalizeBucket(
      categoryAccumulators.travel_logistics,
      overrunThresholdBps,
      'byCategory.travel_logistics',
    ),
  };

  return {
    schemaVersion: PROJECT_ERP_FINANCIAL_SCHEMA_VERSION,
    currency: 'BRL',
    overrunThresholdBps,
    lineCount: evaluatedLines.length,
    totalPlannedCents: totalBucket.plannedCents,
    totalActualCents: totalBucket.actualCents,
    varianceCents: totalBucket.varianceCents,
    variancePct: totalBucket.variancePct,
    burnRatePct: totalBucket.burnRatePct,
    projectOverrunAlert,
    billablePlannedCents: totalBucket.billablePlannedCents,
    billableActualCents: totalBucket.billableActualCents,
    nonBillablePlannedCents: totalBucket.nonBillablePlannedCents,
    nonBillableActualCents: totalBucket.nonBillableActualCents,
    overrunLineCount: overrunLineIds.length,
    overrunLineIds,
    hasAnyOverrunAlert,
    budgetStatus,
    lines: evaluatedLines,
    byPhase,
    byCategory,
  };
}

function classifyProfitabilityHealth(
  netIncomeBig: bigint,
  netMarginPct: number | null,
): ProfitabilityHealth {
  if (netIncomeBig < 0n) {
    return 'LOSS';
  }
  if (netIncomeBig === 0n) {
    return 'BREAKEVEN';
  }
  if (netMarginPct !== null && netMarginPct < TIGHT_MARGIN_THRESHOLD_PCT) {
    return 'TIGHT_MARGIN';
  }
  return 'HEALTHY';
}

/**
 * Computes the simplified project DRE (income statement) in exact integer BRL cents:
 * Gross Revenue -> Tax Deductions -> Net Revenue -> Gross Profit -> EBITDA -> Net Income,
 * plus optional client environmental ROI linking the digital twin ECBT Score avoided liability.
 */
export function computeProjectSimplifiedDre(
  input: ProjectSimplifiedDreInput,
): ProjectSimplifiedDreReport {
  const grossRevenueCents = assertNonNegativeIntegerCents(
    input.contractedRevenueCents,
    'contractedRevenueCents',
  );
  const taxDeductionsBps = assertBasisPoints(input.taxDeductionsBps, 'taxDeductionsBps');
  const operatingExpensesCents = assertNonNegativeIntegerCents(
    input.operatingExpensesCents,
    'operatingExpensesCents',
  );
  const financialResultCents = assertSafeIntegerCents(
    input.financialResultCents,
    'financialResultCents',
  );

  let directCostsCents: number;
  let directCostsSource: DirectCostsOrigin;

  if (input.directCostsCents !== undefined) {
    directCostsCents = assertNonNegativeIntegerCents(input.directCostsCents, 'directCostsCents');
    directCostsSource = 'explicit';
  } else if (input.budgetLines !== undefined) {
    const budgetReport = evaluateProjectBudgetVariance(input.budgetLines);
    const basis = input.budgetCostBasis ?? 'actual';
    if (basis !== 'actual' && basis !== 'planned') {
      throw new ProjectFinancialError(
        'INVALID_DIRECT_COST_BASIS',
        'budgetCostBasis',
        `Field "budgetCostBasis" must be "actual" or "planned" (received "${String(basis)}").`,
      );
    }
    if (basis === 'planned') {
      directCostsCents = budgetReport.totalPlannedCents;
      directCostsSource = 'budget_planned';
    } else {
      directCostsCents = budgetReport.totalActualCents;
      directCostsSource = 'budget_actual';
    }
  } else {
    throw new ProjectFinancialError(
      'MISSING_DIRECT_COSTS_SOURCE',
      'directCostsCents',
      'Either "directCostsCents" or "budgetLines" must be provided to compute the project DRE.',
    );
  }

  let twinAvoidedLiabilityBrlCents: number | null = null;
  if (input.twinAvoidedLiabilityBrlCents !== undefined) {
    twinAvoidedLiabilityBrlCents = assertNonNegativeIntegerCents(
      input.twinAvoidedLiabilityBrlCents,
      'twinAvoidedLiabilityBrlCents',
    );
  }

  const grossRevenueBig = BigInt(grossRevenueCents);
  const taxDeductionsBig = roundDivHalfAwayFromZero(
    grossRevenueBig * BigInt(taxDeductionsBps),
    BPS_SCALE_BIGINT,
  );
  const netRevenueBig = grossRevenueBig - taxDeductionsBig;
  const grossProfitBig = netRevenueBig - BigInt(directCostsCents);
  const ebitdaBig = grossProfitBig - BigInt(operatingExpensesCents);
  const netIncomeBig = ebitdaBig + BigInt(financialResultCents);

  const taxDeductionsCents = bigIntToSafeCents(taxDeductionsBig, 'taxDeductionsCents');
  const netRevenueCents = bigIntToSafeCents(netRevenueBig, 'netRevenueCents');
  const grossProfitCents = bigIntToSafeCents(grossProfitBig, 'grossProfitCents');
  const ebitdaCents = bigIntToSafeCents(ebitdaBig, 'ebitdaCents');
  const netIncomeCents = bigIntToSafeCents(netIncomeBig, 'netIncomeCents');

  const effectiveTaxRatePct = computeExactMarginPct(taxDeductionsBig, grossRevenueBig);
  const grossMarginPct = computeExactMarginPct(grossProfitBig, netRevenueBig);
  const ebitdaMarginPct = computeExactMarginPct(ebitdaBig, netRevenueBig);
  const netMarginPct = computeExactMarginPct(netIncomeBig, netRevenueBig);
  const profitabilityHealth = classifyProfitabilityHealth(netIncomeBig, netMarginPct);

  let clientEnvironmentalRoiRatio: number | null = null;
  let clientNetEnvironmentalBenefitCents: number | null = null;
  if (twinAvoidedLiabilityBrlCents !== null) {
    const avoidedBig = BigInt(twinAvoidedLiabilityBrlCents);
    clientEnvironmentalRoiRatio = computeExactRatio4dp(avoidedBig, grossRevenueBig);
    clientNetEnvironmentalBenefitCents = bigIntToSafeCents(
      avoidedBig - grossRevenueBig,
      'clientNetEnvironmentalBenefitCents',
    );
  }

  return {
    schemaVersion: PROJECT_ERP_FINANCIAL_SCHEMA_VERSION,
    currency: 'BRL',
    grossRevenueCents,
    taxDeductionsBps,
    taxDeductionsCents,
    effectiveTaxRatePct,
    netRevenueCents,
    directCostsCents,
    directCostsSource,
    grossProfitCents,
    grossMarginPct,
    operatingExpensesCents,
    ebitdaCents,
    ebitdaMarginPct,
    financialResultCents,
    netIncomeCents,
    netMarginPct,
    profitabilityHealth,
    twinAvoidedLiabilityBrlCents,
    clientEnvironmentalRoiRatio,
    clientNetEnvironmentalBenefitCents,
  };
}

/**
 * Builds a chronologically ordered monthly cash flow projection in exact integer BRL cents,
 * tracking cumulative balances, peak working capital need, and cash-deficit months.
 */
export function buildProjectCashFlowProjection(
  input: ProjectCashFlowInput,
): ProjectCashFlowProjectionReport {
  const openingBalanceCents = assertSafeIntegerCents(
    input.openingBalanceCents,
    'openingBalanceCents',
  );

  const seenMonths = new Set<string>();
  const validatedEntries: ValidatedCashFlowEntry[] = [];

  for (let i = 0; i < input.entries.length; i += 1) {
    const entry = input.entries[i];
    if (entry === undefined) {
      continue;
    }

    const prefix = `entries[${i}]`;
    const yearMonth = assertYearMonth(entry.yearMonth, `${prefix}.yearMonth`);
    if (seenMonths.has(yearMonth)) {
      throw new ProjectFinancialError(
        'DUPLICATE_CASH_FLOW_MONTH',
        `${prefix}.yearMonth`,
        `Duplicate monthly cash flow entry for "${yearMonth}".`,
      );
    }
    seenMonths.add(yearMonth);

    const inflowCents = assertNonNegativeIntegerCents(entry.inflowCents, `${prefix}.inflowCents`);
    const outflowCents = assertNonNegativeIntegerCents(
      entry.outflowCents,
      `${prefix}.outflowCents`,
    );

    let milestoneLabel: string | undefined;
    if (entry.milestoneLabel !== undefined) {
      milestoneLabel = assertRequiredString(entry.milestoneLabel, `${prefix}.milestoneLabel`);
    }

    validatedEntries.push({
      yearMonth,
      inflowCents,
      outflowCents,
      ...(milestoneLabel !== undefined ? { milestoneLabel } : {}),
    });
  }

  const sortedEntries = [...validatedEntries].sort((a, b) =>
    a.yearMonth < b.yearMonth ? -1 : a.yearMonth > b.yearMonth ? 1 : 0,
  );

  let runningBalanceBig = BigInt(openingBalanceCents);
  let totalInflowBig = 0n;
  let totalOutflowBig = 0n;

  let minCumulativeBig = runningBalanceBig;
  let minBalanceYearMonth: string | null = null;
  let maxCumulativeBig = runningBalanceBig;
  let maxBalanceYearMonth: string | null = null;

  const months: MonthlyCashFlowPeriod[] = [];
  const deficitMonths: string[] = [];

  for (let i = 0; i < sortedEntries.length; i += 1) {
    const entry = sortedEntries[i];
    if (entry === undefined) {
      continue;
    }

    const monthOpeningBig = runningBalanceBig;
    const inflowBig = BigInt(entry.inflowCents);
    const outflowBig = BigInt(entry.outflowCents);
    const netBig = inflowBig - outflowBig;
    const closingBig = monthOpeningBig + netBig;

    totalInflowBig += inflowBig;
    totalOutflowBig += outflowBig;
    runningBalanceBig = closingBig;

    if (i === 0 || closingBig < minCumulativeBig) {
      minCumulativeBig = closingBig;
      minBalanceYearMonth = entry.yearMonth;
    }
    if (i === 0 || closingBig > maxCumulativeBig) {
      maxCumulativeBig = closingBig;
      maxBalanceYearMonth = entry.yearMonth;
    }

    const isDeficit = closingBig < 0n;
    if (isDeficit) {
      deficitMonths.push(entry.yearMonth);
    }

    months.push({
      yearMonth: entry.yearMonth,
      openingBalanceCents: bigIntToSafeCents(monthOpeningBig, `months[${i}].openingBalanceCents`),
      inflowCents: entry.inflowCents,
      outflowCents: entry.outflowCents,
      netCashFlowCents: bigIntToSafeCents(netBig, `months[${i}].netCashFlowCents`),
      cumulativeBalanceCents: bigIntToSafeCents(
        closingBig,
        `months[${i}].cumulativeBalanceCents`,
      ),
      isDeficit,
      ...(entry.milestoneLabel !== undefined ? { milestoneLabel: entry.milestoneLabel } : {}),
    });
  }

  const totalNetBig = totalInflowBig - totalOutflowBig;
  const minCumulativeBalanceCents = bigIntToSafeCents(
    minCumulativeBig,
    'minCumulativeBalanceCents',
  );
  const maxCumulativeBalanceCents = bigIntToSafeCents(
    maxCumulativeBig,
    'maxCumulativeBalanceCents',
  );
  const peakWorkingCapitalBig = minCumulativeBig < 0n ? -minCumulativeBig : 0n;
  const peakWorkingCapitalNeedCents = bigIntToSafeCents(
    peakWorkingCapitalBig,
    'peakWorkingCapitalNeedCents',
  );

  return {
    schemaVersion: PROJECT_ERP_FINANCIAL_SCHEMA_VERSION,
    currency: 'BRL',
    openingBalanceCents,
    closingBalanceCents: bigIntToSafeCents(runningBalanceBig, 'closingBalanceCents'),
    totalInflowCents: bigIntToSafeCents(totalInflowBig, 'totalInflowCents'),
    totalOutflowCents: bigIntToSafeCents(totalOutflowBig, 'totalOutflowCents'),
    totalNetCashFlowCents: bigIntToSafeCents(totalNetBig, 'totalNetCashFlowCents'),
    monthCount: months.length,
    minCumulativeBalanceCents,
    minBalanceYearMonth,
    maxCumulativeBalanceCents,
    maxBalanceYearMonth,
    peakWorkingCapitalNeedCents,
    deficitMonths,
    deficitMonthCount: deficitMonths.length,
    hasCashDeficit: deficitMonths.length > 0,
    months,
  };
}

/**
 * Formats integer BRL cents deterministically (`R$ 1.234,56` / `-R$ 50,00`)
 * using exact integer division without floating-point conversion.
 */
export function formatBrlCents(cents: number): string {
  const safeCents = assertSafeIntegerCents(cents, 'cents');
  const isNegative = safeCents < 0;
  const absBig = isNegative ? -BigInt(safeCents) : BigInt(safeCents);
  const reaisPart = (absBig / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const centavosPart = (absBig % 100n).toString().padStart(2, '0');
  return `${isNegative ? '-' : ''}R$ ${reaisPart},${centavosPart}`;
}
