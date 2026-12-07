// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-024).

export const ECBT_VALUATION_SCHEMA_VERSION = 'ecbt.score.valuation/1.0.0' as const;
export const DEFAULT_COVERAGE_FACTOR = 2;
export const DEFAULT_CARBON_SHADOW_PRICE_BRL_PER_TCO2E = 300;
export const DEFAULT_SHADOW_CONTINGENCY_RATE = 0.25;
export const DEFAULT_SHADOW_RELATIVE_UNCERTAINTY = 0.5;

export const DEFAULT_EXTERNAL_RELATIVE_UNCERTAINTY = {
  carbon: 0.15,
  water: 0.2,
  ecosystem: 0.25,
} as const;

export const DEFAULT_FINE_RELATIVE_UNCERTAINTY = {
  low: 0.1,
  moderate: 0.15,
  grave: 0.2,
  very_grave: 0.25,
} as const;

export type EcbtValuationErrorCode =
  | 'INVALID_REQUIRED_STRING'
  | 'INVALID_NON_NEGATIVE_NUMBER'
  | 'INVALID_PROBABILITY_RANGE'
  | 'INVALID_RECIDIVISM_MULTIPLIER'
  | 'INVALID_UNCERTAINTY'
  | 'INVALID_LOGICAL_SHADOW_RATIO'
  | 'INVALID_SHADOW_CONTINGENCY_RATE'
  | 'INVALID_COVERAGE_FACTOR'
  | 'DUPLICATE_PARTITION_ID';

export class EcbtValuationError extends Error {
  readonly code: EcbtValuationErrorCode;
  readonly field: string;
  readonly partitionId: string | undefined;

  constructor(
    code: EcbtValuationErrorCode,
    field: string,
    message: string,
    partitionId?: string,
  ) {
    super(message);
    this.name = 'EcbtValuationError';
    this.code = code;
    this.field = field;
    this.partitionId = partitionId;
  }
}

export type MonetaryAssetCategory =
  | 'land_property'
  | 'operational_infrastructure'
  | 'verified_environmental_credit'
  | 'water_right_utility'
  | 'ecosystem_service_asset'
  | 'other_asset';

export interface MonetaryAssetComponent {
  readonly id: string;
  readonly label: string;
  readonly category: MonetaryAssetCategory;
  readonly valueBrl: number;
  readonly relativeUncertainty: number;
  readonly verificationRef?: string;
}

export type EnvironmentalLiabilityCategory =
  | 'remediation'
  | 'compliance_regularization';

export interface EnvironmentalLiabilityComponent {
  readonly id: string;
  readonly label: string;
  readonly category: EnvironmentalLiabilityCategory;
  readonly valueBrl: number;
  readonly relativeUncertainty: number;
  readonly normativeBasisRef?: string;
}

export type FineSeverityClass = 'low' | 'moderate' | 'grave' | 'very_grave';

export interface AdministrativeFineExposure {
  readonly id: string;
  readonly label: string;
  readonly severityClass: FineSeverityClass;
  readonly baseFineBrl: number;
  readonly occurrenceProbability: number;
  readonly recidivismMultiplier: number;
  readonly legalBasisRef: string;
  readonly relativeUncertainty?: number;
  readonly probabilityUncertainty?: number;
}

export interface FineExposureOptions {
  readonly coverageFactor?: number;
  readonly partitionId?: string;
}

export type EcbtDiagnosticSeverity = 'info' | 'warning' | 'critical';

export type EcbtDiagnosticCode =
  | 'RECIDIVISM_MULTIPLIER_ACTIVE'
  | 'LOGICAL_SHADOW_CONTINGENCY_APPLIED'
  | 'LOGICAL_SHADOW_ZERO_EXPOSURE_BASE'
  | 'NEGATIVE_NET_ECBT_VALUE'
  | 'NEGATIVE_FINANCIAL_MATERIALITY'
  | 'MIXED_PARTITION_COVERAGE_FACTORS'
  | 'EMPTY_PARTITION_SET';

export interface EcbtValuationDiagnostic {
  readonly code: EcbtDiagnosticCode;
  readonly severity: EcbtDiagnosticSeverity;
  readonly message: string;
  readonly partitionId?: string;
}

export interface AdministrativeFineItemBreakdown {
  readonly id: string;
  readonly label: string;
  readonly severityClass: FineSeverityClass;
  readonly legalBasisRef: string;
  readonly baseFineBrl: number;
  readonly occurrenceProbability: number;
  readonly recidivismMultiplier: number;
  readonly expectedFineBrl: number;
  readonly worstCaseFineBrl: number;
  readonly recidivismIncrementalBrl: number;
  readonly appliedRelativeUncertainty: number;
  readonly appliedProbabilityUncertainty: number;
  readonly standardUncertaintyBrl: number;
}

export interface FineImpactExposureSummary {
  readonly fineCount: number;
  readonly totalExpectedFineBrl: number;
  readonly totalWorstCaseFineBrl: number;
  readonly totalRecidivismIncrementalBrl: number;
  readonly coverageFactor: number;
  readonly combinedStandardUncertaintyBrl: number;
  readonly expandedUncertaintyBrl: number;
  readonly countBySeverity: Readonly<Record<FineSeverityClass, number>>;
  readonly expectedFineBySeverityBrl: Readonly<Record<FineSeverityClass, number>>;
  readonly items: readonly AdministrativeFineItemBreakdown[];
  readonly diagnostics: readonly EcbtValuationDiagnostic[];
}

export interface ExternalImpactMaterialityInput {
  readonly emissionsTonnesCo2e: number;
  readonly carbonShadowPriceBrlPerTco2e?: number;
  readonly carbonRelativeUncertainty?: number;
  readonly waterDegradationBrl: number;
  readonly waterRelativeUncertainty?: number;
  readonly ecosystemRestorationBrl: number;
  readonly ecosystemRelativeUncertainty?: number;
  readonly methodologyRef?: string;
}

export interface PartitionEcbtInput {
  readonly partitionId: string;
  readonly partitionName: string;
  readonly assets: readonly MonetaryAssetComponent[];
  readonly liabilities: readonly EnvironmentalLiabilityComponent[];
  readonly administrativeFines: readonly AdministrativeFineExposure[];
  readonly externalImpact: ExternalImpactMaterialityInput;
  readonly logicalShadowRatioPct: number;
  readonly shadowContingencyRate?: number;
  readonly shadowContingencyBaseBrl?: number;
  readonly shadowRelativeUncertainty?: number;
  readonly coverageFactor?: number;
}

export interface EcbtEvaluationOptions {
  readonly coverageFactor?: number;
  readonly defaultCarbonShadowPriceBrlPerTco2e?: number;
  readonly defaultShadowContingencyRate?: number;
  readonly defaultShadowRelativeUncertainty?: number;
}

export type EcbtNetPosition = 'net_positive' | 'net_neutral' | 'net_negative';

export interface FinancialMaterialityBreakdown {
  readonly assetValueBrl: number;
  readonly remediationLiabilityBrl: number;
  readonly complianceRegularizationBrl: number;
  readonly expectedFineBrl: number;
  readonly worstCaseFineBrl: number;
  readonly totalFinancialLiabilityBrl: number;
  readonly netFinancialMaterialityBrl: number;
  readonly fineExposure: FineImpactExposureSummary;
}

export interface ExternalImpactMaterialityBreakdown {
  readonly emissionsTonnesCo2e: number;
  readonly carbonShadowPriceBrlPerTco2e: number;
  readonly carbonExternalCostBrl: number;
  readonly waterDegradationBrl: number;
  readonly ecosystemRestorationBrl: number;
  readonly totalExternalImpactCostBrl: number;
  readonly methodologyRef: string;
}

export interface LogicalShadowContingencyBreakdown {
  readonly logicalShadowRatioPct: number;
  readonly shadowContingencyFlagged: boolean;
  readonly exposureBaseBrl: number;
  readonly appliedContingencyRate: number;
  readonly appliedRelativeUncertainty: number;
  readonly unmeasuredShadowContingencyBrl: number;
  readonly standardUncertaintyBrl: number;
  readonly flagLabel: 'NONE' | 'UNMEASURED_LOGICAL_SHADOW_CONTINGENCY';
}

export interface PartitionUncertaintyBreakdown {
  readonly coverageFactor: number;
  readonly assetsStandardUncertaintyBrl: number;
  readonly remediationStandardUncertaintyBrl: number;
  readonly complianceRegularizationStandardUncertaintyBrl: number;
  readonly finesStandardUncertaintyBrl: number;
  readonly externalImpactStandardUncertaintyBrl: number;
  readonly shadowContingencyStandardUncertaintyBrl: number;
  readonly combinedStandardUncertaintyBrl: number;
  readonly expandedUncertaintyBrl: number;
}

export interface PartitionEcbtBreakdown {
  readonly partitionId: string;
  readonly partitionName: string;
  readonly financialMateriality: FinancialMaterialityBreakdown;
  readonly externalImpactMateriality: ExternalImpactMaterialityBreakdown;
  readonly shadowContingency: LogicalShadowContingencyBreakdown;
  readonly unmeasuredShadowContingencyBrl: number;
  readonly totalValueDestructionBrl: number;
  readonly netEcbtScoreBrl: number;
  readonly netPosition: EcbtNetPosition;
  readonly uncertainty: PartitionUncertaintyBreakdown;
  readonly netLowBrl: number;
  readonly netHighBrl: number;
  readonly diagnostics: readonly EcbtValuationDiagnostic[];
}

export type ValueDestroyerCategory =
  | 'remediation'
  | 'compliance_regularization'
  | 'administrative_fine'
  | 'external_carbon'
  | 'external_water'
  | 'external_ecosystem'
  | 'logical_shadow_contingency';

export interface ValueDestroyerEntry {
  readonly rank: 1 | 2 | 3;
  readonly partitionId: string;
  readonly partitionName: string;
  readonly category: ValueDestroyerCategory;
  readonly sourceId: string;
  readonly label: string;
  readonly impactBrl: number;
  readonly shareOfTotalValueDestructionPct: number;
  readonly basisRef?: string;
}

export interface EcbtMachineSummary {
  readonly schemaVersion: typeof ECBT_VALUATION_SCHEMA_VERSION;
  readonly indicatorRole: 'headline_net_monetary_brl';
  readonly currency: 'BRL';
  readonly netPosition: EcbtNetPosition;
  readonly netEcbtScoreBrl: number;
  readonly confidenceIntervalBrl: readonly [number, number];
  readonly coverageFactor: number;
  readonly partitionCount: number;
  readonly negativePartitionIds: readonly string[];
  readonly shadowFlaggedPartitionIds: readonly string[];
  readonly hasUnmeasuredLogicalShadow: boolean;
  readonly totalUnmeasuredShadowContingencyBrl: number;
  readonly totalExpectedFineBrl: number;
  readonly totalWorstCaseFineBrl: number;
  readonly dominantDestroyerCategory: ValueDestroyerCategory | null;
  readonly dominantDestroyerBrl: number;
  readonly diagnosticCodes: readonly EcbtDiagnosticCode[];
  readonly headlineStatement: string;
}

export interface ConsolidatedEcbtScoreReport {
  readonly schemaVersion: typeof ECBT_VALUATION_SCHEMA_VERSION;
  readonly currency: 'BRL';
  readonly partitionCount: number;
  readonly totalAssetValueBrl: number;
  readonly totalRemediationLiabilityBrl: number;
  readonly totalComplianceRegularizationBrl: number;
  readonly totalExpectedFineBrl: number;
  readonly totalWorstCaseFineBrl: number;
  readonly totalFinancialMaterialityNetBrl: number;
  readonly totalCarbonExternalCostBrl: number;
  readonly totalWaterDegradationBrl: number;
  readonly totalEcosystemRestorationBrl: number;
  readonly totalExternalImpactCostBrl: number;
  readonly totalUnmeasuredShadowContingencyBrl: number;
  readonly totalValueDestructionBrl: number;
  readonly netEcbtScoreBrl: number;
  readonly netPosition: EcbtNetPosition;
  readonly coverageFactor: number;
  readonly combinedStandardUncertaintyBrl: number;
  readonly expandedUncertaintyBrl: number;
  readonly netLowBrl: number;
  readonly netHighBrl: number;
  readonly partitions: readonly PartitionEcbtBreakdown[];
  readonly topValueDestroyers: readonly ValueDestroyerEntry[];
  readonly diagnostics: readonly EcbtValuationDiagnostic[];
  readonly machineSummary: EcbtMachineSummary;
}

interface RawDestroyerCandidate {
  readonly partitionId: string;
  readonly partitionName: string;
  readonly category: ValueDestroyerCategory;
  readonly sourceId: string;
  readonly label: string;
  readonly impactBrl: number;
  readonly basisRef?: string;
}

interface InternalFineComputation {
  readonly summary: FineImpactExposureSummary;
  readonly rawComponentUncertainties: readonly number[];
}

const TOP_DESTROYER_RANKS = [1, 2, 3] as const;

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON * Math.sign(value)) * factor) / factor;
  return rounded === 0 ? 0 : rounded;
}

function roundBrl(value: number): number {
  return roundTo(value, 2);
}

/**
 * Numerically stable GUM quadrature combination: sqrt(sum(u_i^2)).
 * Scales by max(|u_i|) to avoid floating-point overflow or underflow.
 */
function combineQuadrature(values: readonly number[]): number {
  let maxAbs = 0;
  for (const value of values) {
    const abs = Math.abs(value);
    if (abs > maxAbs) {
      maxAbs = abs;
    }
  }
  if (maxAbs === 0) {
    return 0;
  }

  let scaledSumSq = 0;
  for (const value of values) {
    const scaled = value / maxAbs;
    scaledSumSq += scaled * scaled;
  }
  return maxAbs * Math.sqrt(scaledSumSq);
}

function classifyNetPosition(netBrl: number): EcbtNetPosition {
  if (netBrl > 0) {
    return 'net_positive';
  }
  if (netBrl < 0) {
    return 'net_negative';
  }
  return 'net_neutral';
}

function resolveDefaultFineUncertainty(severityClass: FineSeverityClass): number {
  switch (severityClass) {
    case 'low':
      return DEFAULT_FINE_RELATIVE_UNCERTAINTY.low;
    case 'moderate':
      return DEFAULT_FINE_RELATIVE_UNCERTAINTY.moderate;
    case 'grave':
      return DEFAULT_FINE_RELATIVE_UNCERTAINTY.grave;
    case 'very_grave':
      return DEFAULT_FINE_RELATIVE_UNCERTAINTY.very_grave;
  }
}

function assertNonEmptyString(
  value: string,
  field: string,
  partitionId?: string,
): void {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new EcbtValuationError(
      'INVALID_REQUIRED_STRING',
      field,
      `Field "${field}" must be a non-empty string.`,
      partitionId,
    );
  }
}

function assertFiniteNonNegative(
  value: number,
  field: string,
  partitionId?: string,
): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new EcbtValuationError(
      'INVALID_NON_NEGATIVE_NUMBER',
      field,
      `Field "${field}" must be a finite number >= 0 (received ${String(value)}).`,
      partitionId,
    );
  }
}

function assertFiniteInRange(
  value: number,
  min: number,
  max: number,
  field: string,
  code: EcbtValuationErrorCode,
  partitionId?: string,
): void {
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new EcbtValuationError(
      code,
      field,
      `Field "${field}" must be within [${min}, ${max}] (received ${String(value)}).`,
      partitionId,
    );
  }
}

function assertCoverageFactor(
  coverageFactor: number,
  field: string,
  partitionId?: string,
): void {
  if (!Number.isFinite(coverageFactor) || coverageFactor <= 0) {
    throw new EcbtValuationError(
      'INVALID_COVERAGE_FACTOR',
      field,
      `Field "${field}" must be a finite number > 0 (received ${String(coverageFactor)}).`,
      partitionId,
    );
  }
}

function computeFineImpactExposureInternal(
  fines: readonly AdministrativeFineExposure[],
  options?: FineExposureOptions,
): InternalFineComputation {
  const partitionId = options?.partitionId;
  const coverageFactor = options?.coverageFactor ?? DEFAULT_COVERAGE_FACTOR;
  assertCoverageFactor(coverageFactor, 'coverageFactor', partitionId);

  const countBySeverity: Record<FineSeverityClass, number> = {
    low: 0,
    moderate: 0,
    grave: 0,
    very_grave: 0,
  };
  const expectedFineBySeverityBrl: Record<FineSeverityClass, number> = {
    low: 0,
    moderate: 0,
    grave: 0,
    very_grave: 0,
  };

  const items: AdministrativeFineItemBreakdown[] = [];
  const rawComponentUncertainties: number[] = [];
  const diagnostics: EcbtValuationDiagnostic[] = [];

  let totalExpectedFineBrl = 0;
  let totalWorstCaseFineBrl = 0;
  let totalRecidivismIncrementalBrl = 0;

  for (let i = 0; i < fines.length; i += 1) {
    const fine = fines[i];
    if (fine === undefined) {
      continue;
    }

    const prefix = `administrativeFines[${i}]`;
    assertNonEmptyString(fine.id, `${prefix}.id`, partitionId);
    assertNonEmptyString(fine.label, `${prefix}.label`, partitionId);
    assertNonEmptyString(fine.legalBasisRef, `${prefix}.legalBasisRef`, partitionId);
    assertFiniteNonNegative(fine.baseFineBrl, `${prefix}.baseFineBrl`, partitionId);
    assertFiniteInRange(
      fine.occurrenceProbability,
      0,
      1,
      `${prefix}.occurrenceProbability`,
      'INVALID_PROBABILITY_RANGE',
      partitionId,
    );
    assertFiniteInRange(
      fine.recidivismMultiplier,
      1,
      3,
      `${prefix}.recidivismMultiplier`,
      'INVALID_RECIDIVISM_MULTIPLIER',
      partitionId,
    );

    const appliedRelativeUncertainty =
      fine.relativeUncertainty ?? resolveDefaultFineUncertainty(fine.severityClass);
    if (!Number.isFinite(appliedRelativeUncertainty) || appliedRelativeUncertainty < 0) {
      throw new EcbtValuationError(
        'INVALID_UNCERTAINTY',
        `${prefix}.relativeUncertainty`,
        `Field "${prefix}.relativeUncertainty" must be finite and >= 0.`,
        partitionId,
      );
    }

    const appliedProbabilityUncertainty = fine.probabilityUncertainty ?? 0;
    assertFiniteInRange(
      appliedProbabilityUncertainty,
      0,
      1,
      `${prefix}.probabilityUncertainty`,
      'INVALID_UNCERTAINTY',
      partitionId,
    );

    const rawWorstCase = fine.baseFineBrl * fine.recidivismMultiplier;
    const rawExpected = rawWorstCase * fine.occurrenceProbability;
    const rawRecidivismIncrement =
      fine.baseFineBrl * fine.occurrenceProbability * (fine.recidivismMultiplier - 1);

    // GUM first-order uncertainty propagation for F(B, p) = B * p * m:
    // u(F) = sqrt( (p * m * u(B))^2 + (B * m * u(p))^2 )
    // where u(B) = B * relativeUncertainty, so p * m * u(B) = expected * relativeUncertainty.
    const uFromBaseMagnitude = rawExpected * appliedRelativeUncertainty;
    const uFromProbability = rawWorstCase * appliedProbabilityUncertainty;
    const rawItemStdUncertainty = combineQuadrature([uFromBaseMagnitude, uFromProbability]);

    const expectedFineBrl = roundBrl(rawExpected);
    const worstCaseFineBrl = roundBrl(rawWorstCase);
    const recidivismIncrementalBrl = roundBrl(rawRecidivismIncrement);
    const standardUncertaintyBrl = roundBrl(rawItemStdUncertainty);

    totalExpectedFineBrl = roundBrl(totalExpectedFineBrl + expectedFineBrl);
    totalWorstCaseFineBrl = roundBrl(totalWorstCaseFineBrl + worstCaseFineBrl);
    totalRecidivismIncrementalBrl = roundBrl(
      totalRecidivismIncrementalBrl + recidivismIncrementalBrl,
    );

    countBySeverity[fine.severityClass] += 1;
    expectedFineBySeverityBrl[fine.severityClass] = roundBrl(
      expectedFineBySeverityBrl[fine.severityClass] + expectedFineBrl,
    );

    rawComponentUncertainties.push(rawItemStdUncertainty);

    if (fine.recidivismMultiplier > 1) {
      diagnostics.push({
        code: 'RECIDIVISM_MULTIPLIER_ACTIVE',
        severity: fine.recidivismMultiplier >= 2.5 ? 'critical' : 'warning',
        message: `Fine "${fine.id}" (${fine.legalBasisRef}) carries recidivism multiplier ${fine.recidivismMultiplier}x (+BRL ${recidivismIncrementalBrl.toFixed(2)} expected exposure).`,
        ...(partitionId !== undefined ? { partitionId } : {}),
      });
    }

    items.push({
      id: fine.id,
      label: fine.label,
      severityClass: fine.severityClass,
      legalBasisRef: fine.legalBasisRef,
      baseFineBrl: roundBrl(fine.baseFineBrl),
      occurrenceProbability: fine.occurrenceProbability,
      recidivismMultiplier: fine.recidivismMultiplier,
      expectedFineBrl,
      worstCaseFineBrl,
      recidivismIncrementalBrl,
      appliedRelativeUncertainty,
      appliedProbabilityUncertainty,
      standardUncertaintyBrl,
    });
  }

  const combinedStandardUncertaintyBrl = roundBrl(
    combineQuadrature(rawComponentUncertainties),
  );
  const expandedUncertaintyBrl = roundBrl(
    coverageFactor * combinedStandardUncertaintyBrl,
  );

  return {
    summary: {
      fineCount: items.length,
      totalExpectedFineBrl,
      totalWorstCaseFineBrl,
      totalRecidivismIncrementalBrl,
      coverageFactor,
      combinedStandardUncertaintyBrl,
      expandedUncertaintyBrl,
      countBySeverity,
      expectedFineBySeverityBrl,
      items,
      diagnostics,
    },
    rawComponentUncertainties,
  };
}

/**
 * Monetizes administrative fine exposures under statutory recidivism multipliers
 * and GUM quadrature standard uncertainty propagation.
 */
export function computeFineImpactExposure(
  fines: readonly AdministrativeFineExposure[],
  options?: FineExposureOptions,
): FineImpactExposureSummary {
  return computeFineImpactExposureInternal(fines, options).summary;
}

/**
 * Evaluates a single spatial/operational partition under Double Materiality
 * (Financial Materiality + External Impact Materiality), explicit Logical Shadow
 * contingency deduction, and GUM expanded uncertainty propagation (default k = 2).
 */
export function evaluatePartitionEcbtScore(
  input: PartitionEcbtInput,
  options?: EcbtEvaluationOptions,
): PartitionEcbtBreakdown {
  assertNonEmptyString(input.partitionId, 'partitionId');
  assertNonEmptyString(input.partitionName, 'partitionName', input.partitionId);

  const partitionId = input.partitionId;
  const coverageFactor =
    input.coverageFactor ?? options?.coverageFactor ?? DEFAULT_COVERAGE_FACTOR;
  assertCoverageFactor(coverageFactor, 'coverageFactor', partitionId);

  assertFiniteInRange(
    input.logicalShadowRatioPct,
    0,
    100,
    'logicalShadowRatioPct',
    'INVALID_LOGICAL_SHADOW_RATIO',
    partitionId,
  );

  const appliedShadowRate =
    input.shadowContingencyRate ??
    options?.defaultShadowContingencyRate ??
    DEFAULT_SHADOW_CONTINGENCY_RATE;
  if (
    !Number.isFinite(appliedShadowRate) ||
    appliedShadowRate <= 0 ||
    appliedShadowRate > 1
  ) {
    throw new EcbtValuationError(
      'INVALID_SHADOW_CONTINGENCY_RATE',
      'shadowContingencyRate',
      `Field "shadowContingencyRate" must be within (0, 1] (received ${String(appliedShadowRate)}).`,
      partitionId,
    );
  }

  const appliedShadowRelUncertainty =
    input.shadowRelativeUncertainty ??
    options?.defaultShadowRelativeUncertainty ??
    DEFAULT_SHADOW_RELATIVE_UNCERTAINTY;
  if (
    !Number.isFinite(appliedShadowRelUncertainty) ||
    appliedShadowRelUncertainty < 0
  ) {
    throw new EcbtValuationError(
      'INVALID_UNCERTAINTY',
      'shadowRelativeUncertainty',
      'Field "shadowRelativeUncertainty" must be finite and >= 0.',
      partitionId,
    );
  }

  if (input.shadowContingencyBaseBrl !== undefined) {
    assertFiniteNonNegative(
      input.shadowContingencyBaseBrl,
      'shadowContingencyBaseBrl',
      partitionId,
    );
  }

  // 1. Assets
  let assetValueBrl = 0;
  const assetUncertainties: number[] = [];
  for (let i = 0; i < input.assets.length; i += 1) {
    const asset = input.assets[i];
    if (asset === undefined) {
      continue;
    }
    const prefix = `assets[${i}]`;
    assertNonEmptyString(asset.id, `${prefix}.id`, partitionId);
    assertNonEmptyString(asset.label, `${prefix}.label`, partitionId);
    assertFiniteNonNegative(asset.valueBrl, `${prefix}.valueBrl`, partitionId);
    if (!Number.isFinite(asset.relativeUncertainty) || asset.relativeUncertainty < 0) {
      throw new EcbtValuationError(
        'INVALID_UNCERTAINTY',
        `${prefix}.relativeUncertainty`,
        `Field "${prefix}.relativeUncertainty" must be finite and >= 0.`,
        partitionId,
      );
    }

    const roundedValue = roundBrl(asset.valueBrl);
    assetValueBrl = roundBrl(assetValueBrl + roundedValue);
    assetUncertainties.push(asset.valueBrl * asset.relativeUncertainty);
  }

  // 2. Environmental liabilities (Remediation & Compliance Regularization)
  let remediationLiabilityBrl = 0;
  let complianceRegularizationBrl = 0;
  const remediationUncertainties: number[] = [];
  const regularizationUncertainties: number[] = [];

  for (let i = 0; i < input.liabilities.length; i += 1) {
    const liability = input.liabilities[i];
    if (liability === undefined) {
      continue;
    }
    const prefix = `liabilities[${i}]`;
    assertNonEmptyString(liability.id, `${prefix}.id`, partitionId);
    assertNonEmptyString(liability.label, `${prefix}.label`, partitionId);
    assertFiniteNonNegative(liability.valueBrl, `${prefix}.valueBrl`, partitionId);
    if (
      !Number.isFinite(liability.relativeUncertainty) ||
      liability.relativeUncertainty < 0
    ) {
      throw new EcbtValuationError(
        'INVALID_UNCERTAINTY',
        `${prefix}.relativeUncertainty`,
        `Field "${prefix}.relativeUncertainty" must be finite and >= 0.`,
        partitionId,
      );
    }

    const roundedValue = roundBrl(liability.valueBrl);
    const stdU = liability.valueBrl * liability.relativeUncertainty;
    if (liability.category === 'remediation') {
      remediationLiabilityBrl = roundBrl(remediationLiabilityBrl + roundedValue);
      remediationUncertainties.push(stdU);
    } else {
      complianceRegularizationBrl = roundBrl(complianceRegularizationBrl + roundedValue);
      regularizationUncertainties.push(stdU);
    }
  }

  // 3. Administrative fines exposure
  const fineComputation = computeFineImpactExposureInternal(
    input.administrativeFines,
    { coverageFactor, partitionId },
  );
  const fineExposure = fineComputation.summary;

  const expectedFineBrl = fineExposure.totalExpectedFineBrl;
  const worstCaseFineBrl = fineExposure.totalWorstCaseFineBrl;
  const totalFinancialLiabilityBrl = roundBrl(
    remediationLiabilityBrl + complianceRegularizationBrl + expectedFineBrl,
  );
  const netFinancialMaterialityBrl = roundBrl(
    assetValueBrl - totalFinancialLiabilityBrl,
  );

  // 4. External Impact Materiality (Carbon shadow price + Water + Ecosystem)
  const ext = input.externalImpact;
  assertFiniteNonNegative(
    ext.emissionsTonnesCo2e,
    'externalImpact.emissionsTonnesCo2e',
    partitionId,
  );
  const carbonShadowPriceBrlPerTco2e =
    ext.carbonShadowPriceBrlPerTco2e ??
    options?.defaultCarbonShadowPriceBrlPerTco2e ??
    DEFAULT_CARBON_SHADOW_PRICE_BRL_PER_TCO2E;
  assertFiniteNonNegative(
    carbonShadowPriceBrlPerTco2e,
    'externalImpact.carbonShadowPriceBrlPerTco2e',
    partitionId,
  );
  assertFiniteNonNegative(
    ext.waterDegradationBrl,
    'externalImpact.waterDegradationBrl',
    partitionId,
  );
  assertFiniteNonNegative(
    ext.ecosystemRestorationBrl,
    'externalImpact.ecosystemRestorationBrl',
    partitionId,
  );

  const carbonRelU =
    ext.carbonRelativeUncertainty ?? DEFAULT_EXTERNAL_RELATIVE_UNCERTAINTY.carbon;
  const waterRelU =
    ext.waterRelativeUncertainty ?? DEFAULT_EXTERNAL_RELATIVE_UNCERTAINTY.water;
  const ecosystemRelU =
    ext.ecosystemRelativeUncertainty ?? DEFAULT_EXTERNAL_RELATIVE_UNCERTAINTY.ecosystem;

  if (!Number.isFinite(carbonRelU) || carbonRelU < 0) {
    throw new EcbtValuationError(
      'INVALID_UNCERTAINTY',
      'externalImpact.carbonRelativeUncertainty',
      'Field "externalImpact.carbonRelativeUncertainty" must be finite and >= 0.',
      partitionId,
    );
  }
  if (!Number.isFinite(waterRelU) || waterRelU < 0) {
    throw new EcbtValuationError(
      'INVALID_UNCERTAINTY',
      'externalImpact.waterRelativeUncertainty',
      'Field "externalImpact.waterRelativeUncertainty" must be finite and >= 0.',
      partitionId,
    );
  }
  if (!Number.isFinite(ecosystemRelU) || ecosystemRelU < 0) {
    throw new EcbtValuationError(
      'INVALID_UNCERTAINTY',
      'externalImpact.ecosystemRelativeUncertainty',
      'Field "externalImpact.ecosystemRelativeUncertainty" must be finite and >= 0.',
      partitionId,
    );
  }

  const rawCarbonExternalCost = ext.emissionsTonnesCo2e * carbonShadowPriceBrlPerTco2e;
  const carbonExternalCostBrl = roundBrl(rawCarbonExternalCost);
  const waterDegradationBrl = roundBrl(ext.waterDegradationBrl);
  const ecosystemRestorationBrl = roundBrl(ext.ecosystemRestorationBrl);
  const totalExternalImpactCostBrl = roundBrl(
    carbonExternalCostBrl + waterDegradationBrl + ecosystemRestorationBrl,
  );

  const externalUncertainties: readonly number[] = [
    rawCarbonExternalCost * carbonRelU,
    ext.waterDegradationBrl * waterRelU,
    ext.ecosystemRestorationBrl * ecosystemRelU,
  ];

  // 5. Explicit Logical Shadow Contingency (NEVER inflates score with unmeasured data)
  const diagnostics: EcbtValuationDiagnostic[] = [...fineExposure.diagnostics];
  const shadowContingencyFlagged = input.logicalShadowRatioPct > 0;
  const grossMeasuredExposureBrl = roundBrl(
    assetValueBrl + totalFinancialLiabilityBrl + totalExternalImpactCostBrl,
  );
  const shadowExposureBaseBrl =
    input.shadowContingencyBaseBrl !== undefined
      ? roundBrl(input.shadowContingencyBaseBrl)
      : grossMeasuredExposureBrl;

  const rawShadowContingency = shadowContingencyFlagged
    ? shadowExposureBaseBrl * (input.logicalShadowRatioPct / 100) * appliedShadowRate
    : 0;
  const unmeasuredShadowContingencyBrl = roundBrl(rawShadowContingency);
  const rawShadowStdUncertainty = rawShadowContingency * appliedShadowRelUncertainty;
  const shadowStandardUncertaintyBrl = roundBrl(rawShadowStdUncertainty);

  if (shadowContingencyFlagged) {
    if (shadowExposureBaseBrl === 0) {
      diagnostics.push({
        code: 'LOGICAL_SHADOW_ZERO_EXPOSURE_BASE',
        severity: 'warning',
        message: `Partition "${partitionId}" reports ${input.logicalShadowRatioPct.toFixed(2)}% Logical Shadow with zero monetary exposure base.`,
        partitionId,
      });
    } else {
      diagnostics.push({
        code: 'LOGICAL_SHADOW_CONTINGENCY_APPLIED',
        severity: input.logicalShadowRatioPct > 25 ? 'critical' : 'warning',
        message: `Partition "${partitionId}" carries ${input.logicalShadowRatioPct.toFixed(2)}% Logical Shadow; explicit unmeasured contingency of BRL ${unmeasuredShadowContingencyBrl.toFixed(2)} deducted.`,
        partitionId,
      });
    }
  }

  // 6. Net ECBT Score & GUM Quadrature Uncertainty
  const totalValueDestructionBrl = roundBrl(
    totalFinancialLiabilityBrl +
      totalExternalImpactCostBrl +
      unmeasuredShadowContingencyBrl,
  );
  const netEcbtScoreBrl = roundBrl(assetValueBrl - totalValueDestructionBrl);
  const netPosition = classifyNetPosition(netEcbtScoreBrl);

  if (netFinancialMaterialityBrl < 0) {
    diagnostics.push({
      code: 'NEGATIVE_FINANCIAL_MATERIALITY',
      severity: 'warning',
      message: `Partition "${partitionId}" has negative financial materiality (BRL ${netFinancialMaterialityBrl.toFixed(2)}).`,
      partitionId,
    });
  }
  if (netEcbtScoreBrl < 0) {
    diagnostics.push({
      code: 'NEGATIVE_NET_ECBT_VALUE',
      severity: 'critical',
      message: `Partition "${partitionId}" has negative net ECBT Score (BRL ${netEcbtScoreBrl.toFixed(2)}): liabilities and externalities exceed assets.`,
      partitionId,
    });
  }

  const allComponentUncertainties: number[] = [
    ...assetUncertainties,
    ...remediationUncertainties,
    ...regularizationUncertainties,
    ...fineComputation.rawComponentUncertainties,
    ...externalUncertainties,
    ...(rawShadowStdUncertainty > 0 ? [rawShadowStdUncertainty] : []),
  ];

  const assetsStandardUncertaintyBrl = roundBrl(combineQuadrature(assetUncertainties));
  const remediationStandardUncertaintyBrl = roundBrl(
    combineQuadrature(remediationUncertainties),
  );
  const complianceRegularizationStandardUncertaintyBrl = roundBrl(
    combineQuadrature(regularizationUncertainties),
  );
  const finesStandardUncertaintyBrl = fineExposure.combinedStandardUncertaintyBrl;
  const externalImpactStandardUncertaintyBrl = roundBrl(
    combineQuadrature(externalUncertainties),
  );
  const combinedStandardUncertaintyBrl = roundBrl(
    combineQuadrature(allComponentUncertainties),
  );
  const expandedUncertaintyBrl = roundBrl(
    coverageFactor * combinedStandardUncertaintyBrl,
  );
  const netLowBrl = roundBrl(netEcbtScoreBrl - expandedUncertaintyBrl);
  const netHighBrl = roundBrl(netEcbtScoreBrl + expandedUncertaintyBrl);

  return {
    partitionId,
    partitionName: input.partitionName,
    financialMateriality: {
      assetValueBrl,
      remediationLiabilityBrl,
      complianceRegularizationBrl,
      expectedFineBrl,
      worstCaseFineBrl,
      totalFinancialLiabilityBrl,
      netFinancialMaterialityBrl,
      fineExposure,
    },
    externalImpactMateriality: {
      emissionsTonnesCo2e: roundTo(ext.emissionsTonnesCo2e, 4),
      carbonShadowPriceBrlPerTco2e: roundBrl(carbonShadowPriceBrlPerTco2e),
      carbonExternalCostBrl,
      waterDegradationBrl,
      ecosystemRestorationBrl,
      totalExternalImpactCostBrl,
      methodologyRef:
        ext.methodologyRef ?? 'ISO-14008-Monetary-Environmental-Valuation',
    },
    shadowContingency: {
      logicalShadowRatioPct: roundTo(input.logicalShadowRatioPct, 4),
      shadowContingencyFlagged,
      exposureBaseBrl: shadowExposureBaseBrl,
      appliedContingencyRate: appliedShadowRate,
      appliedRelativeUncertainty: appliedShadowRelUncertainty,
      unmeasuredShadowContingencyBrl,
      standardUncertaintyBrl: shadowStandardUncertaintyBrl,
      flagLabel: shadowContingencyFlagged
        ? 'UNMEASURED_LOGICAL_SHADOW_CONTINGENCY'
        : 'NONE',
    },
    unmeasuredShadowContingencyBrl,
    totalValueDestructionBrl,
    netEcbtScoreBrl,
    netPosition,
    uncertainty: {
      coverageFactor,
      assetsStandardUncertaintyBrl,
      remediationStandardUncertaintyBrl,
      complianceRegularizationStandardUncertaintyBrl,
      finesStandardUncertaintyBrl,
      externalImpactStandardUncertaintyBrl,
      shadowContingencyStandardUncertaintyBrl: shadowStandardUncertaintyBrl,
      combinedStandardUncertaintyBrl,
      expandedUncertaintyBrl,
    },
    netLowBrl,
    netHighBrl,
    diagnostics,
  };
}

function collectPartitionDestroyers(
  input: PartitionEcbtInput,
  breakdown: PartitionEcbtBreakdown,
): readonly RawDestroyerCandidate[] {
  const candidates: RawDestroyerCandidate[] = [];
  const { partitionId, partitionName } = breakdown;

  for (const liability of input.liabilities) {
    const impactBrl = roundBrl(liability.valueBrl);
    if (impactBrl <= 0) {
      continue;
    }
    candidates.push({
      partitionId,
      partitionName,
      category: liability.category,
      sourceId: liability.id,
      label: liability.label,
      impactBrl,
      ...(liability.normativeBasisRef !== undefined
        ? { basisRef: liability.normativeBasisRef }
        : {}),
    });
  }

  for (const fineItem of breakdown.financialMateriality.fineExposure.items) {
    if (fineItem.expectedFineBrl <= 0) {
      continue;
    }
    candidates.push({
      partitionId,
      partitionName,
      category: 'administrative_fine',
      sourceId: fineItem.id,
      label: fineItem.label,
      impactBrl: fineItem.expectedFineBrl,
      basisRef: fineItem.legalBasisRef,
    });
  }

  const ext = breakdown.externalImpactMateriality;
  if (ext.carbonExternalCostBrl > 0) {
    candidates.push({
      partitionId,
      partitionName,
      category: 'external_carbon',
      sourceId: `${partitionId}:external:carbon`,
      label: 'Externalidade Climática (Carbono)',
      impactBrl: ext.carbonExternalCostBrl,
      basisRef: ext.methodologyRef,
    });
  }
  if (ext.waterDegradationBrl > 0) {
    candidates.push({
      partitionId,
      partitionName,
      category: 'external_water',
      sourceId: `${partitionId}:external:water`,
      label: 'Externalidade de Degradação Hídrica',
      impactBrl: ext.waterDegradationBrl,
      basisRef: ext.methodologyRef,
    });
  }
  if (ext.ecosystemRestorationBrl > 0) {
    candidates.push({
      partitionId,
      partitionName,
      category: 'external_ecosystem',
      sourceId: `${partitionId}:external:ecosystem`,
      label: 'Externalidade de Restauração Ecossistêmica',
      impactBrl: ext.ecosystemRestorationBrl,
      basisRef: ext.methodologyRef,
    });
  }

  if (breakdown.unmeasuredShadowContingencyBrl > 0) {
    candidates.push({
      partitionId,
      partitionName,
      category: 'logical_shadow_contingency',
      sourceId: `${partitionId}:shadow:contingency`,
      label: 'Contingência de Sombra Lógica (Área Não Medida)',
      impactBrl: breakdown.unmeasuredShadowContingencyBrl,
      basisRef: 'UNMEASURED_LOGICAL_SHADOW_CONTINGENCY',
    });
  }

  return candidates;
}

function resolveConsolidatedCoverageFactor(
  partitions: readonly PartitionEcbtInput[],
  options?: EcbtEvaluationOptions,
): { readonly coverageFactor: number; readonly mixed: boolean } {
  if (options?.coverageFactor !== undefined) {
    assertCoverageFactor(options.coverageFactor, 'coverageFactor');
    return { coverageFactor: options.coverageFactor, mixed: false };
  }

  if (partitions.length === 0) {
    return { coverageFactor: DEFAULT_COVERAGE_FACTOR, mixed: false };
  }

  const explicitFactors = new Set<number>();
  for (const partition of partitions) {
    explicitFactors.add(partition.coverageFactor ?? DEFAULT_COVERAGE_FACTOR);
  }

  if (explicitFactors.size === 1) {
    const [singleFactor] = explicitFactors;
    return {
      coverageFactor: singleFactor ?? DEFAULT_COVERAGE_FACTOR,
      mixed: false,
    };
  }

  return { coverageFactor: DEFAULT_COVERAGE_FACTOR, mixed: true };
}

/**
 * Consolidates ECBT Score valuations across all partitions with exact monetary summation,
 * GUM quadrature uncertainty aggregation, Top 3 value destroyers ranking, and an AI-agent
 * readable machine summary.
 */
export function consolidateEcbtScore(
  partitions: readonly PartitionEcbtInput[],
  options?: EcbtEvaluationOptions,
): ConsolidatedEcbtScoreReport {
  const { coverageFactor, mixed: mixedCoverageFactors } =
    resolveConsolidatedCoverageFactor(partitions, options);

  const seenPartitionIds = new Set<string>();
  const evaluatedPartitions: PartitionEcbtBreakdown[] = [];
  const allDestroyers: RawDestroyerCandidate[] = [];
  const diagnostics: EcbtValuationDiagnostic[] = [];

  if (mixedCoverageFactors) {
    diagnostics.push({
      code: 'MIXED_PARTITION_COVERAGE_FACTORS',
      severity: 'info',
      message: `Partitions declare heterogeneous coverage factors; consolidated interval uses default k=${coverageFactor}.`,
    });
  }

  let totalAssetValueBrl = 0;
  let totalRemediationLiabilityBrl = 0;
  let totalComplianceRegularizationBrl = 0;
  let totalExpectedFineBrl = 0;
  let totalWorstCaseFineBrl = 0;
  let totalFinancialMaterialityNetBrl = 0;
  let totalCarbonExternalCostBrl = 0;
  let totalWaterDegradationBrl = 0;
  let totalEcosystemRestorationBrl = 0;
  let totalExternalImpactCostBrl = 0;
  let totalUnmeasuredShadowContingencyBrl = 0;
  let totalValueDestructionBrl = 0;
  let netEcbtScoreBrl = 0;

  const partitionStdUncertainties: number[] = [];
  const negativePartitionIds: string[] = [];
  const shadowFlaggedPartitionIds: string[] = [];

  for (const partitionInput of partitions) {
    assertNonEmptyString(partitionInput.partitionId, 'partitionId');
    if (seenPartitionIds.has(partitionInput.partitionId)) {
      throw new EcbtValuationError(
        'DUPLICATE_PARTITION_ID',
        'partitionId',
        `Duplicate partitionId "${partitionInput.partitionId}" cannot be consolidated twice.`,
        partitionInput.partitionId,
      );
    }
    seenPartitionIds.add(partitionInput.partitionId);

    const breakdown = evaluatePartitionEcbtScore(partitionInput, options);
    evaluatedPartitions.push(breakdown);

    totalAssetValueBrl = roundBrl(
      totalAssetValueBrl + breakdown.financialMateriality.assetValueBrl,
    );
    totalRemediationLiabilityBrl = roundBrl(
      totalRemediationLiabilityBrl +
        breakdown.financialMateriality.remediationLiabilityBrl,
    );
    totalComplianceRegularizationBrl = roundBrl(
      totalComplianceRegularizationBrl +
        breakdown.financialMateriality.complianceRegularizationBrl,
    );
    totalExpectedFineBrl = roundBrl(
      totalExpectedFineBrl + breakdown.financialMateriality.expectedFineBrl,
    );
    totalWorstCaseFineBrl = roundBrl(
      totalWorstCaseFineBrl + breakdown.financialMateriality.worstCaseFineBrl,
    );
    totalFinancialMaterialityNetBrl = roundBrl(
      totalFinancialMaterialityNetBrl +
        breakdown.financialMateriality.netFinancialMaterialityBrl,
    );
    totalCarbonExternalCostBrl = roundBrl(
      totalCarbonExternalCostBrl +
        breakdown.externalImpactMateriality.carbonExternalCostBrl,
    );
    totalWaterDegradationBrl = roundBrl(
      totalWaterDegradationBrl +
        breakdown.externalImpactMateriality.waterDegradationBrl,
    );
    totalEcosystemRestorationBrl = roundBrl(
      totalEcosystemRestorationBrl +
        breakdown.externalImpactMateriality.ecosystemRestorationBrl,
    );
    totalExternalImpactCostBrl = roundBrl(
      totalExternalImpactCostBrl +
        breakdown.externalImpactMateriality.totalExternalImpactCostBrl,
    );
    totalUnmeasuredShadowContingencyBrl = roundBrl(
      totalUnmeasuredShadowContingencyBrl +
        breakdown.unmeasuredShadowContingencyBrl,
    );
    totalValueDestructionBrl = roundBrl(
      totalValueDestructionBrl + breakdown.totalValueDestructionBrl,
    );
    netEcbtScoreBrl = roundBrl(netEcbtScoreBrl + breakdown.netEcbtScoreBrl);

    partitionStdUncertainties.push(
      breakdown.uncertainty.combinedStandardUncertaintyBrl,
    );
    if (breakdown.netEcbtScoreBrl < 0) {
      negativePartitionIds.push(breakdown.partitionId);
    }
    if (breakdown.shadowContingency.shadowContingencyFlagged) {
      shadowFlaggedPartitionIds.push(breakdown.partitionId);
    }

    diagnostics.push(...breakdown.diagnostics);
    allDestroyers.push(...collectPartitionDestroyers(partitionInput, breakdown));
  }

  if (evaluatedPartitions.length === 0) {
    diagnostics.push({
      code: 'EMPTY_PARTITION_SET',
      severity: 'warning',
      message: 'No partitions supplied for ECBT Score consolidation.',
    });
  }

  const netPosition = classifyNetPosition(netEcbtScoreBrl);
  if (
    evaluatedPartitions.length > 0 &&
    netEcbtScoreBrl < 0 &&
    !diagnostics.some(
      (diag) => diag.code === 'NEGATIVE_NET_ECBT_VALUE' && diag.partitionId === undefined,
    )
  ) {
    diagnostics.push({
      code: 'NEGATIVE_NET_ECBT_VALUE',
      severity: 'critical',
      message: `Consolidated net ECBT Score is negative (BRL ${netEcbtScoreBrl.toFixed(2)}).`,
    });
  }

  const combinedStandardUncertaintyBrl = roundBrl(
    combineQuadrature(partitionStdUncertainties),
  );
  const expandedUncertaintyBrl = roundBrl(
    coverageFactor * combinedStandardUncertaintyBrl,
  );
  const netLowBrl = roundBrl(netEcbtScoreBrl - expandedUncertaintyBrl);
  const netHighBrl = roundBrl(netEcbtScoreBrl + expandedUncertaintyBrl);

  const sortedDestroyers = [...allDestroyers].sort((left, right) => {
    if (right.impactBrl !== left.impactBrl) {
      return right.impactBrl - left.impactBrl;
    }
    const partitionCmp = left.partitionId.localeCompare(right.partitionId);
    if (partitionCmp !== 0) {
      return partitionCmp;
    }
    return left.sourceId.localeCompare(right.sourceId);
  });

  const topValueDestroyers: ValueDestroyerEntry[] = [];
  for (let i = 0; i < TOP_DESTROYER_RANKS.length; i += 1) {
    const rank = TOP_DESTROYER_RANKS[i];
    const candidate = sortedDestroyers[i];
    if (rank === undefined || candidate === undefined) {
      break;
    }
    const shareOfTotalValueDestructionPct =
      totalValueDestructionBrl > 0
        ? roundTo((candidate.impactBrl / totalValueDestructionBrl) * 100, 2)
        : 0;

    topValueDestroyers.push({
      rank,
      partitionId: candidate.partitionId,
      partitionName: candidate.partitionName,
      category: candidate.category,
      sourceId: candidate.sourceId,
      label: candidate.label,
      impactBrl: candidate.impactBrl,
      shareOfTotalValueDestructionPct,
      ...(candidate.basisRef !== undefined ? { basisRef: candidate.basisRef } : {}),
    });
  }

  const dominantDestroyer = topValueDestroyers[0];
  const uniqueDiagnosticCodes: EcbtDiagnosticCode[] = [];
  const seenDiagCodes = new Set<EcbtDiagnosticCode>();
  for (const diag of diagnostics) {
    if (!seenDiagCodes.has(diag.code)) {
      seenDiagCodes.add(diag.code);
      uniqueDiagnosticCodes.push(diag.code);
    }
  }

  const hasUnmeasuredLogicalShadow = shadowFlaggedPartitionIds.length > 0;
  const destroyerClause =
    dominantDestroyer !== undefined
      ? `${dominantDestroyer.category} (BRL ${dominantDestroyer.impactBrl.toFixed(2)})`
      : 'none';

  const headlineStatement =
    `ECBT Score: BRL ${netEcbtScoreBrl.toFixed(2)} ` +
    `[BRL ${netLowBrl.toFixed(2)} .. BRL ${netHighBrl.toFixed(2)}, k=${coverageFactor}] | ` +
    `position=${netPosition} | partitions=${evaluatedPartitions.length} | ` +
    `shadowContingency=BRL ${totalUnmeasuredShadowContingencyBrl.toFixed(2)} | ` +
    `topDestroyer=${destroyerClause}`;

  const machineSummary: EcbtMachineSummary = {
    schemaVersion: ECBT_VALUATION_SCHEMA_VERSION,
    indicatorRole: 'headline_net_monetary_brl',
    currency: 'BRL',
    netPosition,
    netEcbtScoreBrl,
    confidenceIntervalBrl: [netLowBrl, netHighBrl],
    coverageFactor,
    partitionCount: evaluatedPartitions.length,
    negativePartitionIds,
    shadowFlaggedPartitionIds,
    hasUnmeasuredLogicalShadow,
    totalUnmeasuredShadowContingencyBrl,
    totalExpectedFineBrl,
    totalWorstCaseFineBrl,
    dominantDestroyerCategory: dominantDestroyer?.category ?? null,
    dominantDestroyerBrl: dominantDestroyer?.impactBrl ?? 0,
    diagnosticCodes: uniqueDiagnosticCodes,
    headlineStatement,
  };

  return {
    schemaVersion: ECBT_VALUATION_SCHEMA_VERSION,
    currency: 'BRL',
    partitionCount: evaluatedPartitions.length,
    totalAssetValueBrl,
    totalRemediationLiabilityBrl,
    totalComplianceRegularizationBrl,
    totalExpectedFineBrl,
    totalWorstCaseFineBrl,
    totalFinancialMaterialityNetBrl,
    totalCarbonExternalCostBrl,
    totalWaterDegradationBrl,
    totalEcosystemRestorationBrl,
    totalExternalImpactCostBrl,
    totalUnmeasuredShadowContingencyBrl,
    totalValueDestructionBrl,
    netEcbtScoreBrl,
    netPosition,
    coverageFactor,
    combinedStandardUncertaintyBrl,
    expandedUncertaintyBrl,
    netLowBrl,
    netHighBrl,
    partitions: evaluatedPartitions,
    topValueDestroyers,
    diagnostics,
    machineSummary,
  };
}
