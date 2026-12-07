// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-033).

export const LCA_ENGINE_SCHEMA_VERSION = 'ecbt.lca.iso14040/1.0.0' as const;
export const ALLOCATION_SUM_TOLERANCE = 1e-6;
export const DEFAULT_MASS_BALANCE_TOLERANCE_PCT = 5;

export const LCIA_CATEGORY_KEYS = [
  'climateChangeKgCo2e',
  'acidificationKgSo2e',
  'eutrophicationKgPo4e',
  'waterScarcityM3Eq',
  'cumulativeEnergyDemandMj',
] as const;

export type LciaCategoryKey = (typeof LCIA_CATEGORY_KEYS)[number];

export type LcaSystemBoundary =
  | 'cradle_to_gate'
  | 'cradle_to_grave'
  | 'gate_to_gate';

export type LcaAllocationMethod = 'mass' | 'economic' | 'energy' | 'none';

export type LcaLifeCycleStage =
  | 'upstream'
  | 'core_gate'
  | 'downstream'
  | 'end_of_life';

export type ElementaryFlowCompartment = 'air' | 'water' | 'soil' | 'resource';

export type ElementaryFlowDirection = 'input' | 'output';

export type LciaIndicatorCode = 'GWP100' | 'AP' | 'EP' | 'AWARE' | 'CED';

export interface LciaImpactVector {
  readonly climateChangeKgCo2e: number;
  readonly acidificationKgSo2e: number;
  readonly eutrophicationKgPo4e: number;
  readonly waterScarcityM3Eq: number;
  readonly cumulativeEnergyDemandMj: number;
}

export interface LciaCategoryDescriptor {
  readonly key: LciaCategoryKey;
  readonly indicatorCode: LciaIndicatorCode;
  readonly labelPtBr: string;
  readonly labelEn: string;
  readonly unit: string;
  readonly methodBasis: string;
}

export const LCIA_CATEGORY_METADATA: Readonly<Record<LciaCategoryKey, LciaCategoryDescriptor>> = {
  climateChangeKgCo2e: {
    key: 'climateChangeKgCo2e',
    indicatorCode: 'GWP100',
    labelPtBr: 'Mudanças Climáticas (GWP100)',
    labelEn: 'Climate Change (GWP100)',
    unit: 'kg CO2-eq',
    methodBasis: 'IPCC AR6 / CML-IA / ReCiPe 2016 Midpoint',
  },
  acidificationKgSo2e: {
    key: 'acidificationKgSo2e',
    indicatorCode: 'AP',
    labelPtBr: 'Acidificação Terrestre e Atmosférica (AP)',
    labelEn: 'Acidification Potential (AP)',
    unit: 'kg SO2-eq',
    methodBasis: 'CML-IA / ReCiPe 2016 Midpoint',
  },
  eutrophicationKgPo4e: {
    key: 'eutrophicationKgPo4e',
    indicatorCode: 'EP',
    labelPtBr: 'Eutrofização (EP)',
    labelEn: 'Eutrophication Potential (EP)',
    unit: 'kg PO4-eq',
    methodBasis: 'CML-IA Baseline Midpoint',
  },
  waterScarcityM3Eq: {
    key: 'waterScarcityM3Eq',
    indicatorCode: 'AWARE',
    labelPtBr: 'Escassez Hídrica / Pegada Hídrica (AWARE)',
    labelEn: 'Water Scarcity Footprint (AWARE)',
    unit: 'm3 world-eq',
    methodBasis: 'WULCA AWARE / ISO 14046',
  },
  cumulativeEnergyDemandMj: {
    key: 'cumulativeEnergyDemandMj',
    indicatorCode: 'CED',
    labelPtBr: 'Demanda Cumulativa de Energia (CED)',
    labelEn: 'Cumulative Energy Demand (CED)',
    unit: 'MJ',
    methodBasis: 'CED Midpoint (Primary Energy)',
  },
};

export interface LciaCatalogEntry {
  readonly substanceKey: string;
  readonly displayName: string;
  readonly referenceUnit: string;
  readonly sourceRef: string;
  readonly factors: LciaImpactVector;
}

export const DEFAULT_LCIA_CHARACTERIZATION_CATALOG: Readonly<Record<string, LciaCatalogEntry>> = {
  co2_fossil: {
    substanceKey: 'co2_fossil',
    displayName: 'Carbon dioxide (fossil)',
    referenceUnit: 'kg',
    sourceRef: 'IPCC AR6 GWP100',
    factors: {
      climateChangeKgCo2e: 1,
      acidificationKgSo2e: 0,
      eutrophicationKgPo4e: 0,
      waterScarcityM3Eq: 0,
      cumulativeEnergyDemandMj: 0,
    },
  },
  ch4_fossil: {
    substanceKey: 'ch4_fossil',
    displayName: 'Methane (fossil)',
    referenceUnit: 'kg',
    sourceRef: 'IPCC AR6 GWP100',
    factors: {
      climateChangeKgCo2e: 29.8,
      acidificationKgSo2e: 0,
      eutrophicationKgPo4e: 0,
      waterScarcityM3Eq: 0,
      cumulativeEnergyDemandMj: 0,
    },
  },
  ch4_biogenic: {
    substanceKey: 'ch4_biogenic',
    displayName: 'Methane (non-fossil)',
    referenceUnit: 'kg',
    sourceRef: 'IPCC AR6 GWP100',
    factors: {
      climateChangeKgCo2e: 27,
      acidificationKgSo2e: 0,
      eutrophicationKgPo4e: 0,
      waterScarcityM3Eq: 0,
      cumulativeEnergyDemandMj: 0,
    },
  },
  n2o_air: {
    substanceKey: 'n2o_air',
    displayName: 'Nitrous oxide',
    referenceUnit: 'kg',
    sourceRef: 'IPCC AR6 GWP100',
    factors: {
      climateChangeKgCo2e: 273,
      acidificationKgSo2e: 0,
      eutrophicationKgPo4e: 0,
      waterScarcityM3Eq: 0,
      cumulativeEnergyDemandMj: 0,
    },
  },
  so2_air: {
    substanceKey: 'so2_air',
    displayName: 'Sulfur dioxide',
    referenceUnit: 'kg',
    sourceRef: 'ReCiPe 2016 / CML-IA reference',
    factors: {
      climateChangeKgCo2e: 0,
      acidificationKgSo2e: 1,
      eutrophicationKgPo4e: 0,
      waterScarcityM3Eq: 0,
      cumulativeEnergyDemandMj: 0,
    },
  },
  nox_air: {
    substanceKey: 'nox_air',
    displayName: 'Nitrogen oxides (NOx)',
    referenceUnit: 'kg',
    sourceRef: 'CML-IA Baseline',
    factors: {
      climateChangeKgCo2e: 0,
      acidificationKgSo2e: 0.5,
      eutrophicationKgPo4e: 0.13,
      waterScarcityM3Eq: 0,
      cumulativeEnergyDemandMj: 0,
    },
  },
  nh3_air: {
    substanceKey: 'nh3_air',
    displayName: 'Ammonia (NH3)',
    referenceUnit: 'kg',
    sourceRef: 'CML-IA Baseline',
    factors: {
      climateChangeKgCo2e: 0,
      acidificationKgSo2e: 1.6,
      eutrophicationKgPo4e: 0.35,
      waterScarcityM3Eq: 0,
      cumulativeEnergyDemandMj: 0,
    },
  },
  po4_water: {
    substanceKey: 'po4_water',
    displayName: 'Phosphate (PO4 to freshwater)',
    referenceUnit: 'kg',
    sourceRef: 'CML-IA Baseline',
    factors: {
      climateChangeKgCo2e: 0,
      acidificationKgSo2e: 0,
      eutrophicationKgPo4e: 1,
      waterScarcityM3Eq: 0,
      cumulativeEnergyDemandMj: 0,
    },
  },
  nitrate_water: {
    substanceKey: 'nitrate_water',
    displayName: 'Nitrate (NO3- to water)',
    referenceUnit: 'kg',
    sourceRef: 'CML-IA Baseline',
    factors: {
      climateChangeKgCo2e: 0,
      acidificationKgSo2e: 0,
      eutrophicationKgPo4e: 0.1,
      waterScarcityM3Eq: 0,
      cumulativeEnergyDemandMj: 0,
    },
  },
  cod_water: {
    substanceKey: 'cod_water',
    displayName: 'Chemical oxygen demand (COD)',
    referenceUnit: 'kg',
    sourceRef: 'CML-IA Baseline',
    factors: {
      climateChangeKgCo2e: 0,
      acidificationKgSo2e: 0,
      eutrophicationKgPo4e: 0.022,
      waterScarcityM3Eq: 0,
      cumulativeEnergyDemandMj: 0,
    },
  },
  freshwater_aware_world: {
    substanceKey: 'freshwater_aware_world',
    displayName: 'Consumptive freshwater (world average AWARE)',
    referenceUnit: 'm3',
    sourceRef: 'WULCA AWARE v1.2',
    factors: {
      climateChangeKgCo2e: 0,
      acidificationKgSo2e: 0,
      eutrophicationKgPo4e: 0,
      waterScarcityM3Eq: 1,
      cumulativeEnergyDemandMj: 0,
    },
  },
  freshwater_aware_stressed: {
    substanceKey: 'freshwater_aware_stressed',
    displayName: 'Consumptive freshwater (stressed basin AWARE)',
    referenceUnit: 'm3',
    sourceRef: 'WULCA AWARE v1.2 regional',
    factors: {
      climateChangeKgCo2e: 0,
      acidificationKgSo2e: 0,
      eutrophicationKgPo4e: 0,
      waterScarcityM3Eq: 11.4,
      cumulativeEnergyDemandMj: 0,
    },
  },
  diesel_combustion_kg: {
    substanceKey: 'diesel_combustion_kg',
    displayName: 'Diesel fuel combustion and upstream energy',
    referenceUnit: 'kg',
    sourceRef: 'IPCC AR6 + CML-IA + CED',
    factors: {
      climateChangeKgCo2e: 3.16,
      acidificationKgSo2e: 0.015,
      eutrophicationKgPo4e: 0.003,
      waterScarcityM3Eq: 0.02,
      cumulativeEnergyDemandMj: 45.4,
    },
  },
  primary_energy_mj: {
    substanceKey: 'primary_energy_mj',
    displayName: 'Primary energy resource input',
    referenceUnit: 'MJ',
    sourceRef: 'CED Midpoint',
    factors: {
      climateChangeKgCo2e: 0,
      acidificationKgSo2e: 0,
      eutrophicationKgPo4e: 0,
      waterScarcityM3Eq: 0,
      cumulativeEnergyDemandMj: 1,
    },
  },
};

export interface LcaStudyDefinition {
  readonly studyId: string;
  readonly boundModelId: string;
  readonly boundModelRevisionHash: string;
  readonly functionalUnitLabel: string;
  readonly functionalUnitQuantity: number;
  readonly systemBoundary: LcaSystemBoundary;
  readonly allocationMethod: LcaAllocationMethod;
  readonly studyTitle?: string;
  readonly lciaMethodReference?: string;
  readonly massBalanceTolerancePct?: number;
  readonly cutOffThresholdPct?: number;
}

export interface ActiveModelBindingContext {
  readonly modelId: string;
  readonly revisionHash: string;
}

export interface LcaCoproductAllocation {
  readonly coproductId: string;
  readonly label: string;
  readonly isTargetProduct: boolean;
  readonly allocationShare?: number;
  readonly massKg?: number;
  readonly economicValueBrl?: number;
  readonly energyContentMj?: number;
}

export interface ElementaryFlowEntry {
  readonly flowId: string;
  readonly flowName: string;
  readonly compartment: ElementaryFlowCompartment;
  readonly direction: ElementaryFlowDirection;
  readonly quantity: number;
  readonly unit: string;
  readonly massKg?: number;
  readonly substanceKey?: string;
  readonly characterizationFactors?: Partial<LciaImpactVector>;
}

export interface LcaUnitProcess {
  readonly processId: string;
  readonly processName: string;
  readonly stage?: LcaLifeCycleStage;
  readonly scalingFactor?: number;
  readonly allocationShare?: number;
  readonly coproducts?: readonly LcaCoproductAllocation[];
  readonly technosphereInputMassKg?: number;
  readonly technosphereOutputMassKg?: number;
  readonly elementaryFlows: readonly ElementaryFlowEntry[];
}

export type LcaBindingStatus =
  | 'current'
  | 'unverified_needs_recalculate'
  | 'rejected_model_mismatch';

export type LcaRejectionReasonCode =
  | 'STALE_MODEL_BINDING_MISMATCH'
  | 'INVALID_STUDY_DEFINITION'
  | 'INVALID_ACTIVE_MODEL_CONTEXT'
  | 'INVALID_FUNCTIONAL_UNIT_QUANTITY'
  | 'EMPTY_PROCESS_INVENTORY'
  | 'DUPLICATE_PROCESS_ID'
  | 'DUPLICATE_FLOW_ID'
  | 'DUPLICATE_COPRODUCT_ID'
  | 'INVALID_PROCESS_DEFINITION'
  | 'INVALID_FLOW_QUANTITY'
  | 'INVALID_CHARACTERIZATION_FACTOR'
  | 'UNKNOWN_SUBSTANCE_KEY'
  | 'ALLOCATION_METHOD_REQUIRED_FOR_COPRODUCTS'
  | 'ALLOCATION_SHARE_DISALLOWED_WHEN_NONE'
  | 'INVALID_ALLOCATION_SHARE'
  | 'INVALID_ALLOCATION_BASIS'
  | 'INCOMPLETE_COPRODUCT_ALLOCATION'
  | 'MISSING_TARGET_COPRODUCT'
  | 'ALLOCATION_SHARE_SUM_MISMATCH'
  | 'ALLOCATION_TARGET_SHARE_MISMATCH'
  | 'NO_PROCESSES_WITHIN_SYSTEM_BOUNDARY';

export type LcaDiagnosticSeverity = 'info' | 'warning' | 'critical';

export type LcaDiagnosticCode =
  | 'MODEL_BINDING_MISMATCH_BLOCKED'
  | 'MODEL_REVISION_DRIFT_NEEDS_RECALCULATE'
  | 'RECALCULATED_TO_ACTIVE_REVISION'
  | 'PROCESS_OUTSIDE_SYSTEM_BOUNDARY'
  | 'MASS_BALANCE_IMBALANCE'
  | 'EXPLICIT_ALLOCATION_DIFFERS_FROM_BASIS'
  | 'ZERO_IMPACT_CATEGORY';

export interface LcaDiagnostic {
  readonly code: LcaDiagnosticCode;
  readonly severity: LcaDiagnosticSeverity;
  readonly message: string;
  readonly processId?: string;
  readonly category?: LciaCategoryKey;
}

export interface ResolvedCoproductShare {
  readonly coproductId: string;
  readonly label: string;
  readonly isTargetProduct: boolean;
  readonly allocationShare: number;
  readonly basisValue: number | null;
  readonly source: 'explicit_share' | 'derived_from_basis' | 'single_product';
}

export interface ProcessAllocationSummary {
  readonly method: LcaAllocationMethod;
  readonly targetAllocationShare: number;
  readonly coproductShareSum: number;
  readonly sumWithinTolerance: boolean;
  readonly coproducts: readonly ResolvedCoproductShare[];
}

export type ProcessAllocationOutcome =
  | {
      readonly ok: true;
      readonly summary: ProcessAllocationSummary;
      readonly diagnostics: readonly LcaDiagnostic[];
    }
  | {
      readonly ok: false;
      readonly reasonCode: LcaRejectionReasonCode;
      readonly field: string;
      readonly message: string;
    };

export type MassBalanceStatus = 'balanced' | 'imbalanced' | 'not_applicable';

export interface ProcessMassBalanceCheck {
  readonly processId: string;
  readonly technosphereInputMassKg: number;
  readonly elementaryInputMassKg: number;
  readonly totalInputMassKg: number;
  readonly technosphereOutputMassKg: number;
  readonly elementaryOutputMassKg: number;
  readonly totalOutputMassKg: number;
  readonly imbalanceKg: number;
  readonly relativeImbalancePct: number;
  readonly completenessRatio: number;
  readonly tolerancePct: number;
  readonly status: MassBalanceStatus;
}

export interface StudyMassBalanceSummary {
  readonly totalInputMassKg: number;
  readonly totalOutputMassKg: number;
  readonly netImbalanceKg: number;
  readonly relativeImbalancePct: number;
  readonly completenessRatio: number;
  readonly tolerancePct: number;
  readonly status: MassBalanceStatus;
  readonly imbalancedProcessIds: readonly string[];
  readonly byProcess: readonly ProcessMassBalanceCheck[];
}

export interface ProcessLciaContribution {
  readonly processId: string;
  readonly processName: string;
  readonly stage: LcaLifeCycleStage;
  readonly scalingFactor: number;
  readonly allocation: ProcessAllocationSummary;
  readonly unallocatedImpacts: LciaImpactVector;
  readonly allocatedImpacts: LciaImpactVector;
  readonly impactsPerFunctionalUnit: LciaImpactVector;
  readonly contributionSharePct: LciaImpactVector;
  readonly massBalance: ProcessMassBalanceCheck;
}

export interface CategoryHotspotSummary {
  readonly category: LciaCategoryKey;
  readonly indicatorCode: LciaIndicatorCode;
  readonly unit: string;
  readonly hotspotProcessId: string | null;
  readonly hotspotProcessName: string | null;
  readonly impactTotal: number;
  readonly impactPerFunctionalUnit: number;
  readonly contributionPct: number;
  readonly tiedProcessIds: readonly string[];
}

export interface ExcludedBoundaryProcess {
  readonly processId: string;
  readonly processName: string;
  readonly stage: LcaLifeCycleStage;
  readonly systemBoundary: LcaSystemBoundary;
}

export interface LcaMachineSummary {
  readonly schemaVersion: typeof LCA_ENGINE_SCHEMA_VERSION;
  readonly standardBasis: 'ABNT-NBR-ISO-14040-14044';
  readonly studyId: string;
  readonly boundModelId: string;
  readonly boundModelRevisionHash: string;
  readonly activeModelRevisionHash: string;
  readonly bindingStatus: 'current' | 'unverified_needs_recalculate';
  readonly requiresRecalculation: boolean;
  readonly iso14021SelfDeclarationReady: boolean;
  readonly functionalUnitLabel: string;
  readonly functionalUnitQuantity: number;
  readonly systemBoundary: LcaSystemBoundary;
  readonly allocationMethod: LcaAllocationMethod;
  readonly includedProcessCount: number;
  readonly excludedProcessCount: number;
  readonly massBalanceStatus: MassBalanceStatus;
  readonly hotspotProcessByCategory: Readonly<Record<LciaCategoryKey, string | null>>;
  readonly diagnosticCodes: readonly LcaDiagnosticCode[];
}

export interface LcaEvaluationOptions {
  readonly explicitRecalculate?: boolean;
  readonly massBalanceTolerancePct?: number;
  readonly evaluatedAtIso?: string;
}

export interface LcaEvaluationSuccess {
  readonly ok: true;
  readonly schemaVersion: typeof LCA_ENGINE_SCHEMA_VERSION;
  readonly bindingStatus: 'current' | 'unverified_needs_recalculate';
  readonly previousBindingStatus: LcaBindingStatus;
  readonly requiresRecalculation: boolean;
  readonly iso14021SelfDeclarationReady: boolean;
  readonly study: LcaStudyDefinition;
  readonly boundModelId: string;
  readonly boundModelRevisionHash: string;
  readonly activeModelId: string;
  readonly activeModelRevisionHash: string;
  readonly activeModelContext: ActiveModelBindingContext;
  readonly evaluatedAtIso: string | null;
  readonly totalImpacts: LciaImpactVector;
  readonly impactsPerFunctionalUnit: LciaImpactVector;
  readonly processContributions: readonly ProcessLciaContribution[];
  readonly excludedProcesses: readonly ExcludedBoundaryProcess[];
  readonly hotspotsByCategory: Readonly<Record<LciaCategoryKey, CategoryHotspotSummary>>;
  readonly massBalance: StudyMassBalanceSummary;
  readonly diagnostics: readonly LcaDiagnostic[];
  readonly machineSummary: LcaMachineSummary;
}

export interface LcaEvaluationFailure {
  readonly ok: false;
  readonly schemaVersion: typeof LCA_ENGINE_SCHEMA_VERSION;
  readonly reasonCode: LcaRejectionReasonCode;
  readonly bindingStatus: LcaBindingStatus;
  readonly studyId: string;
  readonly boundModelId: string;
  readonly boundModelRevisionHash: string;
  readonly activeModelId: string;
  readonly activeModelRevisionHash: string;
  readonly field?: string;
  readonly processId?: string;
  readonly message: string;
  readonly diagnostics: readonly LcaDiagnostic[];
}

export type LcaEvaluationOutcome = LcaEvaluationSuccess | LcaEvaluationFailure;

export interface LcaRecalculationSuccess extends LcaEvaluationSuccess {
  readonly bindingStatus: 'current';
  readonly requiresRecalculation: false;
  readonly previousRevisionHash: string;
  readonly recalculatedFromStaleRevision: boolean;
  readonly updatedDefinition: LcaStudyDefinition;
}

export type LcaRecalculationOutcome = LcaRecalculationSuccess | LcaEvaluationFailure;

export type LcaBindingVerification =
  | {
      readonly ok: true;
      readonly bindingStatus: 'current' | 'unverified_needs_recalculate';
      readonly requiresRecalculation: boolean;
      readonly boundModelId: string;
      readonly boundModelRevisionHash: string;
      readonly activeModelId: string;
      readonly activeModelRevisionHash: string;
      readonly message: string;
    }
  | {
      readonly ok: false;
      readonly reasonCode: 'STALE_MODEL_BINDING_MISMATCH' | 'INVALID_ACTIVE_MODEL_CONTEXT';
      readonly bindingStatus: 'rejected_model_mismatch';
      readonly boundModelId: string;
      readonly boundModelRevisionHash: string;
      readonly activeModelId: string;
      readonly activeModelRevisionHash: string;
      readonly message: string;
    };

const VALID_SYSTEM_BOUNDARIES: ReadonlySet<LcaSystemBoundary> = new Set([
  'cradle_to_gate',
  'cradle_to_grave',
  'gate_to_gate',
]);

const VALID_ALLOCATION_METHODS: ReadonlySet<LcaAllocationMethod> = new Set([
  'mass',
  'economic',
  'energy',
  'none',
]);

const VALID_STAGES: ReadonlySet<LcaLifeCycleStage> = new Set([
  'upstream',
  'core_gate',
  'downstream',
  'end_of_life',
]);

const VALID_COMPARTMENTS: ReadonlySet<ElementaryFlowCompartment> = new Set([
  'air',
  'water',
  'soil',
  'resource',
]);

const VALID_DIRECTIONS: ReadonlySet<ElementaryFlowDirection> = new Set([
  'input',
  'output',
]);

function normalizeFloat(value: number): number {
  if (!Number.isFinite(value) || Math.abs(value) < 1e-15) {
    return 0;
  }
  const normalized = Number(value.toPrecision(12));
  return Object.is(normalized, -0) ? 0 : normalized;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function createZeroImpactVector(): LciaImpactVector {
  return {
    climateChangeKgCo2e: 0,
    acidificationKgSo2e: 0,
    eutrophicationKgPo4e: 0,
    waterScarcityM3Eq: 0,
    cumulativeEnergyDemandMj: 0,
  };
}

function normalizeImpactVector(raw: Readonly<Record<LciaCategoryKey, number>>): LciaImpactVector {
  return {
    climateChangeKgCo2e: normalizeFloat(raw.climateChangeKgCo2e),
    acidificationKgSo2e: normalizeFloat(raw.acidificationKgSo2e),
    eutrophicationKgPo4e: normalizeFloat(raw.eutrophicationKgPo4e),
    waterScarcityM3Eq: normalizeFloat(raw.waterScarcityM3Eq),
    cumulativeEnergyDemandMj: normalizeFloat(raw.cumulativeEnergyDemandMj),
  };
}

function scaleImpactVector(vector: LciaImpactVector, factor: number): LciaImpactVector {
  return {
    climateChangeKgCo2e: normalizeFloat(vector.climateChangeKgCo2e * factor),
    acidificationKgSo2e: normalizeFloat(vector.acidificationKgSo2e * factor),
    eutrophicationKgPo4e: normalizeFloat(vector.eutrophicationKgPo4e * factor),
    waterScarcityM3Eq: normalizeFloat(vector.waterScarcityM3Eq * factor),
    cumulativeEnergyDemandMj: normalizeFloat(vector.cumulativeEnergyDemandMj * factor),
  };
}

// Multipliers express one unit of the input quantity in the reference unit of the catalogue.
const CATALOGUE_UNIT_SCALES: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  kg: { kg: 1, g: 0.001, mg: 0.000001, t: 1000, ton: 1000, tonne: 1000, metric_ton: 1000 },
  m3: { m3: 1, 'm³': 1, L: 0.001, l: 0.001 },
  MJ: { MJ: 1, kJ: 0.001, GJ: 1000, kWh: 3.6 },
};

function catalogueUnitScale(input: string, reference: string): number | undefined {
  const scales = CATALOGUE_UNIT_SCALES[reference];
  const key = reference === 'kg' ? input.trim().toLowerCase() : input.trim();
  return scales && Object.hasOwn(scales, key) ? scales[key] : undefined;
}

function inferFlowMassKg(flow: ElementaryFlowEntry): { ok: true; massKg: number } | { ok: false; message: string } {
  if (flow.massKg !== undefined) {
    if (!Number.isFinite(flow.massKg) || flow.massKg < 0) {
      return {
        ok: false,
        message: `Flow "${flow.flowId}" has invalid massKg (${String(flow.massKg)}): must be finite and >= 0.`,
      };
    }
    return { ok: true, massKg: flow.massKg };
  }

  const scale = catalogueUnitScale(flow.unit, 'kg');
  return { ok: true, massKg: scale === undefined ? 0 : flow.quantity * scale };
}

function extractAllocationBasisValue(
  method: Exclude<LcaAllocationMethod, 'none'>,
  coproduct: LcaCoproductAllocation,
): number | undefined {
  switch (method) {
    case 'mass':
      return coproduct.massKg;
    case 'economic':
      return coproduct.economicValueBrl;
    case 'energy':
      return coproduct.energyContentMj;
  }
}

/**
 * Checks whether a life-cycle stage falls inside the declared ISO 14044 system boundary.
 */
export function isStageWithinBoundary(
  stage: LcaLifeCycleStage,
  boundary: LcaSystemBoundary,
): boolean {
  switch (boundary) {
    case 'gate_to_gate':
      return stage === 'core_gate';
    case 'cradle_to_gate':
      return stage === 'upstream' || stage === 'core_gate';
    case 'cradle_to_grave':
      return (
        stage === 'upstream' ||
        stage === 'core_gate' ||
        stage === 'downstream' ||
        stage === 'end_of_life'
      );
  }
}

/**
 * Resolves and validates ISO 14044 §4.3.4 multifunctional allocation shares for a unit process,
 * strictly verifying that every share lies in (0, 1] and that coproduct shares sum to 1.0
 * within ALLOCATION_SUM_TOLERANCE (1e-6).
 */
export function resolveProcessAllocation(
  method: LcaAllocationMethod,
  process: Pick<LcaUnitProcess, 'processId' | 'allocationShare' | 'coproducts'>,
): ProcessAllocationOutcome {
  const diagnostics: LcaDiagnostic[] = [];
  const coproducts = process.coproducts;

  if (process.allocationShare !== undefined) {
    if (
      !Number.isFinite(process.allocationShare) ||
      process.allocationShare <= 0 ||
      process.allocationShare > 1
    ) {
      return {
        ok: false,
        reasonCode: 'INVALID_ALLOCATION_SHARE',
        field: `processes[${process.processId}].allocationShare`,
        message: `Process "${process.processId}" allocationShare must be in (0, 1] (received ${String(process.allocationShare)}).`,
      };
    }
  }

  if (method === 'none') {
    if (coproducts !== undefined && coproducts.length > 1) {
      return {
        ok: false,
        reasonCode: 'ALLOCATION_METHOD_REQUIRED_FOR_COPRODUCTS',
        field: `processes[${process.processId}].coproducts`,
        message: `Process "${process.processId}" declares ${coproducts.length} coproducts, which requires an allocationMethod ('mass' | 'economic' | 'energy') rather than 'none'.`,
      };
    }
    if (
      process.allocationShare !== undefined &&
      Math.abs(process.allocationShare - 1) > ALLOCATION_SUM_TOLERANCE
    ) {
      return {
        ok: false,
        reasonCode: 'ALLOCATION_SHARE_DISALLOWED_WHEN_NONE',
        field: `processes[${process.processId}].allocationShare`,
        message: `Process "${process.processId}" cannot apply allocationShare ${process.allocationShare} when allocationMethod is 'none'.`,
      };
    }

    const singleCoproduct = coproducts?.[0];
    if (singleCoproduct !== undefined) {
      if (!isNonEmptyString(singleCoproduct.coproductId) || !isNonEmptyString(singleCoproduct.label)) {
        return {
          ok: false,
          reasonCode: 'INVALID_PROCESS_DEFINITION',
          field: `processes[${process.processId}].coproducts[0]`,
          message: `Process "${process.processId}" coproduct entry must have non-empty coproductId and label.`,
        };
      }
      if (!singleCoproduct.isTargetProduct) {
        return {
          ok: false,
          reasonCode: 'MISSING_TARGET_COPRODUCT',
          field: `processes[${process.processId}].coproducts`,
          message: `Process "${process.processId}" must mark at least one coproduct with isTargetProduct: true.`,
        };
      }
      if (
        singleCoproduct.allocationShare !== undefined &&
        Math.abs(singleCoproduct.allocationShare - 1) > ALLOCATION_SUM_TOLERANCE
      ) {
        return {
          ok: false,
          reasonCode: 'ALLOCATION_SHARE_DISALLOWED_WHEN_NONE',
          field: `processes[${process.processId}].coproducts[0].allocationShare`,
          message: `Process "${process.processId}" coproduct share must be 1.0 when allocationMethod is 'none'.`,
        };
      }
    }

    return {
      ok: true,
      summary: {
        method: 'none',
        targetAllocationShare: 1,
        coproductShareSum: 1,
        sumWithinTolerance: true,
        coproducts:
          singleCoproduct !== undefined
            ? [
                {
                  coproductId: singleCoproduct.coproductId,
                  label: singleCoproduct.label,
                  isTargetProduct: true,
                  allocationShare: 1,
                  basisValue: null,
                  source: 'single_product',
                },
              ]
            : [],
      },
      diagnostics,
    };
  }

  // method is 'mass' | 'economic' | 'energy'
  if (coproducts === undefined || coproducts.length === 0) {
    const share = process.allocationShare ?? 1;
    if (Math.abs(share - 1) > ALLOCATION_SUM_TOLERANCE) {
      return {
        ok: false,
        reasonCode: 'ALLOCATION_SHARE_SUM_MISMATCH',
        field: `processes[${process.processId}].allocationShare`,
        message: `Process "${process.processId}" declares allocationShare=${share} without coproducts accounting for the remaining ${(1 - share).toFixed(6)}; allocated coproduct shares must sum to 1.0 within ${ALLOCATION_SUM_TOLERANCE}.`,
      };
    }

    return {
      ok: true,
      summary: {
        method,
        targetAllocationShare: 1,
        coproductShareSum: 1,
        sumWithinTolerance: true,
        coproducts: [],
      },
      diagnostics,
    };
  }

  const seenCoproductIds = new Set<string>();
  let explicitShareCount = 0;
  let targetCount = 0;

  for (let i = 0; i < coproducts.length; i += 1) {
    const cp = coproducts[i];
    if (cp === undefined) {
      continue;
    }
    if (!isNonEmptyString(cp.coproductId) || !isNonEmptyString(cp.label)) {
      return {
        ok: false,
        reasonCode: 'INVALID_PROCESS_DEFINITION',
        field: `processes[${process.processId}].coproducts[${i}]`,
        message: `Process "${process.processId}" coproduct[${i}] requires non-empty coproductId and label.`,
      };
    }
    if (seenCoproductIds.has(cp.coproductId)) {
      return {
        ok: false,
        reasonCode: 'DUPLICATE_COPRODUCT_ID',
        field: `processes[${process.processId}].coproducts[${i}].coproductId`,
        message: `Duplicate coproductId "${cp.coproductId}" in process "${process.processId}".`,
      };
    }
    seenCoproductIds.add(cp.coproductId);

    if (cp.isTargetProduct) {
      targetCount += 1;
    }
    if (cp.allocationShare !== undefined) {
      explicitShareCount += 1;
    }
  }

  if (targetCount === 0) {
    return {
      ok: false,
      reasonCode: 'MISSING_TARGET_COPRODUCT',
      field: `processes[${process.processId}].coproducts`,
      message: `Process "${process.processId}" must designate at least one coproduct with isTargetProduct: true.`,
    };
  }

  if (explicitShareCount > 0 && explicitShareCount < coproducts.length) {
    return {
      ok: false,
      reasonCode: 'INCOMPLETE_COPRODUCT_ALLOCATION',
      field: `processes[${process.processId}].coproducts`,
      message: `Process "${process.processId}" must specify allocationShare on all coproducts or omit it on all to derive shares from the "${method}" basis.`,
    };
  }

  const resolved: ResolvedCoproductShare[] = [];
  let rawShareSum = 0;
  let rawTargetSum = 0;

  if (explicitShareCount === coproducts.length) {
    let basisTotal = 0;
    let allHaveValidBasis = true;

    for (let i = 0; i < coproducts.length; i += 1) {
      const cp = coproducts[i];
      if (cp === undefined) {
        continue;
      }
      const share = cp.allocationShare;
      if (share === undefined || !Number.isFinite(share) || share <= 0 || share > 1) {
        return {
          ok: false,
          reasonCode: 'INVALID_ALLOCATION_SHARE',
          field: `processes[${process.processId}].coproducts[${i}].allocationShare`,
          message: `Coproduct "${cp.coproductId}" in process "${process.processId}" must have allocationShare in (0, 1] (received ${String(share)}).`,
        };
      }
      const basisVal = extractAllocationBasisValue(method, cp);
      if (basisVal !== undefined) {
        if (!Number.isFinite(basisVal) || basisVal <= 0) {
          return {
            ok: false,
            reasonCode: 'INVALID_ALLOCATION_BASIS',
            field: `processes[${process.processId}].coproducts[${i}]`,
            message: `Coproduct "${cp.coproductId}" has invalid "${method}" basis value (${String(basisVal)}): must be finite and > 0.`,
          };
        }
        basisTotal += basisVal;
      } else {
        allHaveValidBasis = false;
      }

      rawShareSum += share;
      if (cp.isTargetProduct) {
        rawTargetSum += share;
      }

      resolved.push({
        coproductId: cp.coproductId,
        label: cp.label,
        isTargetProduct: cp.isTargetProduct,
        allocationShare: normalizeFloat(share),
        basisValue: basisVal !== undefined ? normalizeFloat(basisVal) : null,
        source: 'explicit_share',
      });
    }

    if (Math.abs(rawShareSum - 1) > ALLOCATION_SUM_TOLERANCE) {
      return {
        ok: false,
        reasonCode: 'ALLOCATION_SHARE_SUM_MISMATCH',
        field: `processes[${process.processId}].coproducts`,
        message: `Coproduct allocation shares in process "${process.processId}" sum to ${rawShareSum.toFixed(8)}, exceeding tolerance ${ALLOCATION_SUM_TOLERANCE} around 1.0.`,
      };
    }

    if (allHaveValidBasis && basisTotal > 0) {
      for (const item of resolved) {
        if (item.basisValue !== null) {
          const basisRatio = item.basisValue / basisTotal;
          if (Math.abs(item.allocationShare - basisRatio) > 1e-3) {
            diagnostics.push({
              code: 'EXPLICIT_ALLOCATION_DIFFERS_FROM_BASIS',
              severity: 'warning',
              processId: process.processId,
              message: `Coproduct "${item.coproductId}" explicit allocationShare (${item.allocationShare}) differs from "${method}" basis ratio (${normalizeFloat(basisRatio)}).`,
            });
          }
        }
      }
    }
  } else {
    // Derive allocation shares from the physical/economic/energy basis
    let totalBasis = 0;
    const basisValues: number[] = [];

    for (let i = 0; i < coproducts.length; i += 1) {
      const cp = coproducts[i];
      if (cp === undefined) {
        continue;
      }
      const basisVal = extractAllocationBasisValue(method, cp);
      if (basisVal === undefined || !Number.isFinite(basisVal) || basisVal <= 0) {
        return {
          ok: false,
          reasonCode: 'INVALID_ALLOCATION_BASIS',
          field: `processes[${process.processId}].coproducts[${i}]`,
          message: `Coproduct "${cp.coproductId}" in process "${process.processId}" requires a finite positive "${method}" basis value (received ${String(basisVal)}).`,
        };
      }
      basisValues.push(basisVal);
      totalBasis += basisVal;
    }

    for (let i = 0; i < coproducts.length; i += 1) {
      const cp = coproducts[i];
      const basisVal = basisValues[i];
      if (cp === undefined || basisVal === undefined) {
        continue;
      }
      const derivedShare = basisVal / totalBasis;
      if (!Number.isFinite(derivedShare) || derivedShare <= 0 || derivedShare > 1) {
        return {
          ok: false,
          reasonCode: 'INVALID_ALLOCATION_SHARE',
          field: `processes[${process.processId}].coproducts[${i}]`,
          message: `Derived allocation share for coproduct "${cp.coproductId}" in process "${process.processId}" is outside (0, 1].`,
        };
      }
      rawShareSum += derivedShare;
      if (cp.isTargetProduct) {
        rawTargetSum += derivedShare;
      }
      resolved.push({
        coproductId: cp.coproductId,
        label: cp.label,
        isTargetProduct: cp.isTargetProduct,
        allocationShare: normalizeFloat(derivedShare),
        basisValue: normalizeFloat(basisVal),
        source: 'derived_from_basis',
      });
    }

    if (Math.abs(rawShareSum - 1) > ALLOCATION_SUM_TOLERANCE) {
      return {
        ok: false,
        reasonCode: 'ALLOCATION_SHARE_SUM_MISMATCH',
        field: `processes[${process.processId}].coproducts`,
        message: `Derived coproduct allocation shares in process "${process.processId}" sum to ${rawShareSum.toFixed(8)}, outside tolerance ${ALLOCATION_SUM_TOLERANCE}.`,
      };
    }
  }

  if (
    process.allocationShare !== undefined &&
    Math.abs(process.allocationShare - rawTargetSum) > ALLOCATION_SUM_TOLERANCE
  ) {
    return {
      ok: false,
      reasonCode: 'ALLOCATION_TARGET_SHARE_MISMATCH',
      field: `processes[${process.processId}].allocationShare`,
      message: `Process "${process.processId}" explicit allocationShare (${process.allocationShare}) does not match target coproduct share sum (${normalizeFloat(rawTargetSum)}).`,
    };
  }

  if (rawTargetSum <= 0 || rawTargetSum > 1 + ALLOCATION_SUM_TOLERANCE) {
    return {
      ok: false,
      reasonCode: 'INVALID_ALLOCATION_SHARE',
      field: `processes[${process.processId}].coproducts`,
      message: `Target coproduct allocation share (${rawTargetSum}) in process "${process.processId}" must lie in (0, 1].`,
    };
  }

  return {
    ok: true,
    summary: {
      method,
      targetAllocationShare: normalizeFloat(Math.min(1, rawTargetSum)),
      coproductShareSum: normalizeFloat(rawShareSum),
      sumWithinTolerance: Math.abs(rawShareSum - 1) <= ALLOCATION_SUM_TOLERANCE,
      coproducts: resolved,
    },
    diagnostics,
  };
}

function buildFailure(
  reasonCode: LcaRejectionReasonCode,
  bindingStatus: LcaBindingStatus,
  definition: LcaStudyDefinition,
  activeModelContext: ActiveModelBindingContext,
  message: string,
  extra?: {
    readonly field?: string;
    readonly processId?: string;
    readonly diagnostics?: readonly LcaDiagnostic[];
  },
): LcaEvaluationFailure {
  return {
    ok: false,
    schemaVersion: LCA_ENGINE_SCHEMA_VERSION,
    reasonCode,
    bindingStatus,
    studyId: typeof definition.studyId === 'string' ? definition.studyId : '',
    boundModelId: typeof definition.boundModelId === 'string' ? definition.boundModelId : '',
    boundModelRevisionHash:
      typeof definition.boundModelRevisionHash === 'string'
        ? definition.boundModelRevisionHash
        : '',
    activeModelId: typeof activeModelContext.modelId === 'string' ? activeModelContext.modelId : '',
    activeModelRevisionHash:
      typeof activeModelContext.revisionHash === 'string' ? activeModelContext.revisionHash : '',
    ...(extra?.field !== undefined ? { field: extra.field } : {}),
    ...(extra?.processId !== undefined ? { processId: extra.processId } : {}),
    message,
    diagnostics: extra?.diagnostics ?? [],
  };
}

function resolveFlowFactors(
  flow: ElementaryFlowEntry,
  processId: string,
):
  | { readonly ok: true; readonly factors: LciaImpactVector }
  | { readonly ok: false; readonly reasonCode: LcaRejectionReasonCode; readonly field: string; readonly message: string } {
  const base = createZeroImpactVector();
  const resolvedMutable: Record<LciaCategoryKey, number> = {
    climateChangeKgCo2e: base.climateChangeKgCo2e,
    acidificationKgSo2e: base.acidificationKgSo2e,
    eutrophicationKgPo4e: base.eutrophicationKgPo4e,
    waterScarcityM3Eq: base.waterScarcityM3Eq,
    cumulativeEnergyDemandMj: base.cumulativeEnergyDemandMj,
  };

  if (flow.substanceKey !== undefined) {
    const trimmedKey = flow.substanceKey.trim();
    const catalogEntry = DEFAULT_LCIA_CHARACTERIZATION_CATALOG[trimmedKey];
    if (catalogEntry === undefined) {
      return {
        ok: false,
        reasonCode: 'UNKNOWN_SUBSTANCE_KEY',
        field: `processes[${processId}].elementaryFlows[${flow.flowId}].substanceKey`,
        message: `Unknown characterization substanceKey "${flow.substanceKey}" on flow "${flow.flowId}" in process "${processId}".`,
      };
    }
    const scale = catalogueUnitScale(flow.unit, catalogEntry.referenceUnit);
    if (scale === undefined) {
      return {
        ok: false,
        reasonCode: 'INVALID_CHARACTERIZATION_FACTOR',
        field: `processes[${processId}].elementaryFlows[${flow.flowId}].unit`,
        message: `Unidade ${flow.unit} incompatível com o fator por ${catalogEntry.referenceUnit} para ${trimmedKey}.`,
      };
    }
    for (const key of LCIA_CATEGORY_KEYS) {
      resolvedMutable[key] = catalogEntry.factors[key] * scale;
    }
  }

  if (flow.characterizationFactors !== undefined) {
    for (const key of LCIA_CATEGORY_KEYS) {
      const explicitVal = flow.characterizationFactors[key];
      if (explicitVal !== undefined) {
        if (!Number.isFinite(explicitVal) || explicitVal < 0) {
          return {
            ok: false,
            reasonCode: 'INVALID_CHARACTERIZATION_FACTOR',
            field: `processes[${processId}].elementaryFlows[${flow.flowId}].characterizationFactors.${key}`,
            message: `Characterization factor "${key}" on flow "${flow.flowId}" in process "${processId}" must be finite and >= 0 (received ${String(explicitVal)}).`,
          };
        }
        resolvedMutable[key] = explicitVal;
      }
    }
  }

  return {
    ok: true,
    factors: resolvedMutable,
  };
}

/**
 * Evaluates a complete ISO 14040 / 14044 Life Cycle Assessment (LCA) study across
 * 5 midpoint LCIA categories (GWP100, AP, EP, AWARE, CED), enforcing multifunctional
 * allocation conservation, mass-balance completeness checks, per-category hotspot
 * analysis, and strict 3D model binding guards against stale associations.
 */
export function evaluateLcaStudy(
  definition: LcaStudyDefinition,
  processes: readonly LcaUnitProcess[],
  activeModelContext: ActiveModelBindingContext,
  options?: LcaEvaluationOptions,
): LcaEvaluationOutcome {
  // 1. Validate active 3D model context and core binding identity
  if (!isNonEmptyString(activeModelContext.modelId)) {
    return buildFailure(
      'INVALID_ACTIVE_MODEL_CONTEXT',
      'rejected_model_mismatch',
      definition,
      activeModelContext,
      'Active 3D model context requires a non-empty modelId.',
      { field: 'activeModelContext.modelId' },
    );
  }
  if (!isNonEmptyString(activeModelContext.revisionHash)) {
    return buildFailure(
      'INVALID_ACTIVE_MODEL_CONTEXT',
      'rejected_model_mismatch',
      definition,
      activeModelContext,
      'Active 3D model context requires a non-empty revisionHash.',
      { field: 'activeModelContext.revisionHash' },
    );
  }
  if (!isNonEmptyString(definition.boundModelId)) {
    return buildFailure(
      'INVALID_STUDY_DEFINITION',
      'rejected_model_mismatch',
      definition,
      activeModelContext,
      'LcaStudyDefinition requires a non-empty boundModelId.',
      { field: 'definition.boundModelId' },
    );
  }
  if (!isNonEmptyString(definition.boundModelRevisionHash)) {
    return buildFailure(
      'INVALID_STUDY_DEFINITION',
      'rejected_model_mismatch',
      definition,
      activeModelContext,
      'LcaStudyDefinition requires a non-empty boundModelRevisionHash.',
      { field: 'definition.boundModelRevisionHash' },
    );
  }

  // 2. Stale Binding Guard: refuse cross-model association unconditionally
  if (definition.boundModelId !== activeModelContext.modelId) {
    const mismatchMsg = `Refused LCA result association: study "${definition.studyId}" is bound to 3D model "${definition.boundModelId}" but active model is "${activeModelContext.modelId}".`;
    return buildFailure(
      'STALE_MODEL_BINDING_MISMATCH',
      'rejected_model_mismatch',
      definition,
      activeModelContext,
      mismatchMsg,
      {
        field: 'definition.boundModelId',
        diagnostics: [
          {
            code: 'MODEL_BINDING_MISMATCH_BLOCKED',
            severity: 'critical',
            message: mismatchMsg,
          },
        ],
      },
    );
  }

  const revisionDrifted =
    definition.boundModelRevisionHash !== activeModelContext.revisionHash;
  const explicitRecalculate = options?.explicitRecalculate === true;
  const previousBindingStatus: LcaBindingStatus = revisionDrifted
    ? 'unverified_needs_recalculate'
    : 'current';
  const bindingStatus: 'current' | 'unverified_needs_recalculate' =
    revisionDrifted && !explicitRecalculate ? 'unverified_needs_recalculate' : 'current';

  // 3. Validate remaining study definition fields
  if (!isNonEmptyString(definition.studyId)) {
    return buildFailure(
      'INVALID_STUDY_DEFINITION',
      bindingStatus,
      definition,
      activeModelContext,
      'LcaStudyDefinition requires a non-empty studyId.',
      { field: 'definition.studyId' },
    );
  }
  if (!isNonEmptyString(definition.functionalUnitLabel)) {
    return buildFailure(
      'INVALID_STUDY_DEFINITION',
      bindingStatus,
      definition,
      activeModelContext,
      'LcaStudyDefinition requires a non-empty functionalUnitLabel.',
      { field: 'definition.functionalUnitLabel' },
    );
  }
  if (
    !Number.isFinite(definition.functionalUnitQuantity) ||
    definition.functionalUnitQuantity <= 0
  ) {
    return buildFailure(
      'INVALID_FUNCTIONAL_UNIT_QUANTITY',
      bindingStatus,
      definition,
      activeModelContext,
      `functionalUnitQuantity must be a finite number > 0 (received ${String(definition.functionalUnitQuantity)}).`,
      { field: 'definition.functionalUnitQuantity' },
    );
  }
  if (!VALID_SYSTEM_BOUNDARIES.has(definition.systemBoundary)) {
    return buildFailure(
      'INVALID_STUDY_DEFINITION',
      bindingStatus,
      definition,
      activeModelContext,
      `Unsupported systemBoundary "${String(definition.systemBoundary)}".`,
      { field: 'definition.systemBoundary' },
    );
  }
  if (!VALID_ALLOCATION_METHODS.has(definition.allocationMethod)) {
    return buildFailure(
      'INVALID_STUDY_DEFINITION',
      bindingStatus,
      definition,
      activeModelContext,
      `Unsupported allocationMethod "${String(definition.allocationMethod)}".`,
      { field: 'definition.allocationMethod' },
    );
  }

  const massBalanceTolerancePct =
    options?.massBalanceTolerancePct ??
    definition.massBalanceTolerancePct ??
    DEFAULT_MASS_BALANCE_TOLERANCE_PCT;
  if (!Number.isFinite(massBalanceTolerancePct) || massBalanceTolerancePct < 0) {
    return buildFailure(
      'INVALID_STUDY_DEFINITION',
      bindingStatus,
      definition,
      activeModelContext,
      `massBalanceTolerancePct must be finite and >= 0 (received ${String(massBalanceTolerancePct)}).`,
      { field: 'massBalanceTolerancePct' },
    );
  }

  if (processes.length === 0) {
    return buildFailure(
      'EMPTY_PROCESS_INVENTORY',
      bindingStatus,
      definition,
      activeModelContext,
      `LCA study "${definition.studyId}" must contain at least one unit process.`,
      { field: 'processes' },
    );
  }

  const diagnostics: LcaDiagnostic[] = [];
  if (revisionDrifted && !explicitRecalculate) {
    diagnostics.push({
      code: 'MODEL_REVISION_DRIFT_NEEDS_RECALCULATE',
      severity: 'warning',
      message: `3D model "${activeModelContext.modelId}" revision changed from "${definition.boundModelRevisionHash}" to "${activeModelContext.revisionHash}". LCA results remain marked unverified_needs_recalculate until explicitly recalculated.`,
    });
  } else if (revisionDrifted && explicitRecalculate) {
    diagnostics.push({
      code: 'RECALCULATED_TO_ACTIVE_REVISION',
      severity: 'info',
      message: `LCA study "${definition.studyId}" explicitly recalculated from revision "${definition.boundModelRevisionHash}" to active revision "${activeModelContext.revisionHash}".`,
    });
  }

  const effectiveStudy: LcaStudyDefinition =
    revisionDrifted && explicitRecalculate
      ? {
          ...definition,
          boundModelRevisionHash: activeModelContext.revisionHash,
        }
      : { ...definition };

  // 4. Validate and compute per-process LCI, allocation, LCIA, and mass balance
  const seenProcessIds = new Set<string>();
  const excludedProcesses: ExcludedBoundaryProcess[] = [];

  interface IntermediateProcessResult {
    readonly processId: string;
    readonly processName: string;
    readonly stage: LcaLifeCycleStage;
    readonly scalingFactor: number;
    readonly allocation: ProcessAllocationSummary;
    readonly unallocatedRaw: Record<LciaCategoryKey, number>;
    readonly allocatedRaw: Record<LciaCategoryKey, number>;
    readonly massBalance: ProcessMassBalanceCheck;
    readonly rawInputMassKg: number;
    readonly rawOutputMassKg: number;
  }

  const includedIntermediates: IntermediateProcessResult[] = [];
  const rawTotalImpacts: Record<LciaCategoryKey, number> = {
    climateChangeKgCo2e: 0,
    acidificationKgSo2e: 0,
    eutrophicationKgPo4e: 0,
    waterScarcityM3Eq: 0,
    cumulativeEnergyDemandMj: 0,
  };

  for (let i = 0; i < processes.length; i += 1) {
    const proc = processes[i];
    if (proc === undefined) {
      continue;
    }

    if (!isNonEmptyString(proc.processId)) {
      return buildFailure(
        'INVALID_PROCESS_DEFINITION',
        bindingStatus,
        definition,
        activeModelContext,
        `Unit process at index ${i} requires a non-empty processId.`,
        { field: `processes[${i}].processId` },
      );
    }
    if (!isNonEmptyString(proc.processName)) {
      return buildFailure(
        'INVALID_PROCESS_DEFINITION',
        bindingStatus,
        definition,
        activeModelContext,
        `Unit process "${proc.processId}" requires a non-empty processName.`,
        { field: `processes[${i}].processName`, processId: proc.processId },
      );
    }
    if (seenProcessIds.has(proc.processId)) {
      return buildFailure(
        'DUPLICATE_PROCESS_ID',
        bindingStatus,
        definition,
        activeModelContext,
        `Duplicate processId "${proc.processId}" in study "${definition.studyId}".`,
        { field: `processes[${i}].processId`, processId: proc.processId },
      );
    }
    seenProcessIds.add(proc.processId);

    const stage: LcaLifeCycleStage = proc.stage ?? 'core_gate';
    if (!VALID_STAGES.has(stage)) {
      return buildFailure(
        'INVALID_PROCESS_DEFINITION',
        bindingStatus,
        definition,
        activeModelContext,
        `Process "${proc.processId}" has invalid life-cycle stage "${String(stage)}".`,
        { field: `processes[${i}].stage`, processId: proc.processId },
      );
    }

    const scalingFactor = proc.scalingFactor ?? 1;
    if (!Number.isFinite(scalingFactor) || scalingFactor <= 0) {
      return buildFailure(
        'INVALID_PROCESS_DEFINITION',
        bindingStatus,
        definition,
        activeModelContext,
        `Process "${proc.processId}" scalingFactor must be finite and > 0 (received ${String(scalingFactor)}).`,
        { field: `processes[${i}].scalingFactor`, processId: proc.processId },
      );
    }

    if (
      proc.technosphereInputMassKg !== undefined &&
      (!Number.isFinite(proc.technosphereInputMassKg) || proc.technosphereInputMassKg < 0)
    ) {
      return buildFailure(
        'INVALID_PROCESS_DEFINITION',
        bindingStatus,
        definition,
        activeModelContext,
        `Process "${proc.processId}" technosphereInputMassKg must be finite and >= 0.`,
        { field: `processes[${i}].technosphereInputMassKg`, processId: proc.processId },
      );
    }
    if (
      proc.technosphereOutputMassKg !== undefined &&
      (!Number.isFinite(proc.technosphereOutputMassKg) || proc.technosphereOutputMassKg < 0)
    ) {
      return buildFailure(
        'INVALID_PROCESS_DEFINITION',
        bindingStatus,
        definition,
        activeModelContext,
        `Process "${proc.processId}" technosphereOutputMassKg must be finite and >= 0.`,
        { field: `processes[${i}].technosphereOutputMassKg`, processId: proc.processId },
      );
    }

    // Check system boundary membership
    if (!isStageWithinBoundary(stage, definition.systemBoundary)) {
      excludedProcesses.push({
        processId: proc.processId,
        processName: proc.processName,
        stage,
        systemBoundary: definition.systemBoundary,
      });
      diagnostics.push({
        code: 'PROCESS_OUTSIDE_SYSTEM_BOUNDARY',
        severity: 'info',
        processId: proc.processId,
        message: `Process "${proc.processId}" (stage "${stage}") was excluded because systemBoundary is "${definition.systemBoundary}".`,
      });
      continue;
    }

    // Resolve and validate multifunctional allocation
    const allocationResult = resolveProcessAllocation(definition.allocationMethod, proc);
    if (!allocationResult.ok) {
      return buildFailure(
        allocationResult.reasonCode,
        bindingStatus,
        definition,
        activeModelContext,
        allocationResult.message,
        { field: allocationResult.field, processId: proc.processId },
      );
    }
    for (const diag of allocationResult.diagnostics) {
      diagnostics.push(diag);
    }

    // Aggregate elementary flows for this unit process
    const seenFlowIds = new Set<string>();
    const unallocatedRaw: Record<LciaCategoryKey, number> = {
      climateChangeKgCo2e: 0,
      acidificationKgSo2e: 0,
      eutrophicationKgPo4e: 0,
      waterScarcityM3Eq: 0,
      cumulativeEnergyDemandMj: 0,
    };

    let rawElementaryInputMassKg = 0;
    let rawElementaryOutputMassKg = 0;

    for (let fIdx = 0; fIdx < proc.elementaryFlows.length; fIdx += 1) {
      const flow = proc.elementaryFlows[fIdx];
      if (flow === undefined) {
        continue;
      }

      if (!isNonEmptyString(flow.flowId) || !isNonEmptyString(flow.flowName)) {
        return buildFailure(
          'INVALID_PROCESS_DEFINITION',
          bindingStatus,
          definition,
          activeModelContext,
          `Elementary flow at index ${fIdx} in process "${proc.processId}" requires non-empty flowId and flowName.`,
          {
            field: `processes[${proc.processId}].elementaryFlows[${fIdx}]`,
            processId: proc.processId,
          },
        );
      }
      if (seenFlowIds.has(flow.flowId)) {
        return buildFailure(
          'DUPLICATE_FLOW_ID',
          bindingStatus,
          definition,
          activeModelContext,
          `Duplicate flowId "${flow.flowId}" inside process "${proc.processId}".`,
          {
            field: `processes[${proc.processId}].elementaryFlows[${fIdx}].flowId`,
            processId: proc.processId,
          },
        );
      }
      seenFlowIds.add(flow.flowId);

      if (!VALID_COMPARTMENTS.has(flow.compartment)) {
        return buildFailure(
          'INVALID_PROCESS_DEFINITION',
          bindingStatus,
          definition,
          activeModelContext,
          `Flow "${flow.flowId}" in process "${proc.processId}" has invalid compartment "${String(flow.compartment)}".`,
          {
            field: `processes[${proc.processId}].elementaryFlows[${fIdx}].compartment`,
            processId: proc.processId,
          },
        );
      }
      if (!VALID_DIRECTIONS.has(flow.direction)) {
        return buildFailure(
          'INVALID_PROCESS_DEFINITION',
          bindingStatus,
          definition,
          activeModelContext,
          `Flow "${flow.flowId}" in process "${proc.processId}" has invalid direction "${String(flow.direction)}".`,
          {
            field: `processes[${proc.processId}].elementaryFlows[${fIdx}].direction`,
            processId: proc.processId,
          },
        );
      }
      if (!isNonEmptyString(flow.unit)) {
        return buildFailure(
          'INVALID_PROCESS_DEFINITION',
          bindingStatus,
          definition,
          activeModelContext,
          `Flow "${flow.flowId}" in process "${proc.processId}" requires a non-empty unit.`,
          {
            field: `processes[${proc.processId}].elementaryFlows[${fIdx}].unit`,
            processId: proc.processId,
          },
        );
      }
      if (!Number.isFinite(flow.quantity) || flow.quantity < 0) {
        return buildFailure(
          'INVALID_FLOW_QUANTITY',
          bindingStatus,
          definition,
          activeModelContext,
          `Flow "${flow.flowId}" in process "${proc.processId}" must have a finite quantity >= 0 (received ${String(flow.quantity)}).`,
          {
            field: `processes[${proc.processId}].elementaryFlows[${fIdx}].quantity`,
            processId: proc.processId,
          },
        );
      }

      const flowMassOutcome = inferFlowMassKg(flow);
      if (!flowMassOutcome.ok) {
        return buildFailure(
          'INVALID_FLOW_QUANTITY',
          bindingStatus,
          definition,
          activeModelContext,
          flowMassOutcome.message,
          {
            field: `processes[${proc.processId}].elementaryFlows[${fIdx}].massKg`,
            processId: proc.processId,
          },
        );
      }

      const scaledMassKg = flowMassOutcome.massKg * scalingFactor;
      if (flow.direction === 'input') {
        rawElementaryInputMassKg += scaledMassKg;
      } else {
        rawElementaryOutputMassKg += scaledMassKg;
      }

      const factorOutcome = resolveFlowFactors(flow, proc.processId);
      if (!factorOutcome.ok) {
        return buildFailure(
          factorOutcome.reasonCode,
          bindingStatus,
          definition,
          activeModelContext,
          factorOutcome.message,
          { field: factorOutcome.field, processId: proc.processId },
        );
      }

      const scaledQty = flow.quantity * scalingFactor;
      for (const key of LCIA_CATEGORY_KEYS) {
        unallocatedRaw[key] += scaledQty * factorOutcome.factors[key];
      }
    }

    // Apply allocation share for target product
    const targetShare = allocationResult.summary.targetAllocationShare;
    const allocatedRaw: Record<LciaCategoryKey, number> = {
      climateChangeKgCo2e: unallocatedRaw.climateChangeKgCo2e * targetShare,
      acidificationKgSo2e: unallocatedRaw.acidificationKgSo2e * targetShare,
      eutrophicationKgPo4e: unallocatedRaw.eutrophicationKgPo4e * targetShare,
      waterScarcityM3Eq: unallocatedRaw.waterScarcityM3Eq * targetShare,
      cumulativeEnergyDemandMj: unallocatedRaw.cumulativeEnergyDemandMj * targetShare,
    };

    for (const key of LCIA_CATEGORY_KEYS) {
      rawTotalImpacts[key] += allocatedRaw[key];
    }

    // Mass balance completeness check (physical unallocated unit process gate)
    const technosphereInputMassKg = (proc.technosphereInputMassKg ?? 0) * scalingFactor;
    let technosphereOutputMassKg = 0;
    if (proc.technosphereOutputMassKg !== undefined) {
      technosphereOutputMassKg = proc.technosphereOutputMassKg * scalingFactor;
    } else if (proc.coproducts !== undefined && proc.coproducts.length > 0) {
      let allCoproductsHaveMass = true;
      let cpMassSum = 0;
      for (const cp of proc.coproducts) {
        if (cp.massKg !== undefined && Number.isFinite(cp.massKg) && cp.massKg >= 0) {
          cpMassSum += cp.massKg;
        } else {
          allCoproductsHaveMass = false;
          break;
        }
      }
      if (allCoproductsHaveMass) {
        technosphereOutputMassKg = cpMassSum * scalingFactor;
      }
    }

    const totalInputMassKg = technosphereInputMassKg + rawElementaryInputMassKg;
    const totalOutputMassKg = technosphereOutputMassKg + rawElementaryOutputMassKg;
    const imbalanceKg = totalOutputMassKg - totalInputMassKg;

    let relativeImbalancePct = 0;
    let completenessRatio = 1;
    let massStatus: MassBalanceStatus = 'not_applicable';

    if (totalInputMassKg > 0 || totalOutputMassKg > 0) {
      relativeImbalancePct =
        totalInputMassKg > 0 ? (Math.abs(imbalanceKg) / totalInputMassKg) * 100 : 100;
      completenessRatio = totalInputMassKg > 0 ? totalOutputMassKg / totalInputMassKg : 0;
      massStatus =
        relativeImbalancePct <= massBalanceTolerancePct + 1e-9 ? 'balanced' : 'imbalanced';
    }

    if (massStatus === 'imbalanced') {
      diagnostics.push({
        code: 'MASS_BALANCE_IMBALANCE',
        severity: 'warning',
        processId: proc.processId,
        message: `Mass balance discrepancy in process "${proc.processId}": input=${normalizeFloat(totalInputMassKg)} kg, output=${normalizeFloat(totalOutputMassKg)} kg (${normalizeFloat(relativeImbalancePct)}% > tolerance ${massBalanceTolerancePct}%).`,
      });
    }

    includedIntermediates.push({
      processId: proc.processId,
      processName: proc.processName,
      stage,
      scalingFactor: normalizeFloat(scalingFactor),
      allocation: allocationResult.summary,
      unallocatedRaw,
      allocatedRaw,
      massBalance: {
        processId: proc.processId,
        technosphereInputMassKg: normalizeFloat(technosphereInputMassKg),
        elementaryInputMassKg: normalizeFloat(rawElementaryInputMassKg),
        totalInputMassKg: normalizeFloat(totalInputMassKg),
        technosphereOutputMassKg: normalizeFloat(technosphereOutputMassKg),
        elementaryOutputMassKg: normalizeFloat(rawElementaryOutputMassKg),
        totalOutputMassKg: normalizeFloat(totalOutputMassKg),
        imbalanceKg: normalizeFloat(imbalanceKg),
        relativeImbalancePct: normalizeFloat(relativeImbalancePct),
        completenessRatio: normalizeFloat(completenessRatio),
        tolerancePct: normalizeFloat(massBalanceTolerancePct),
        status: massStatus,
      },
      rawInputMassKg: totalInputMassKg,
      rawOutputMassKg: totalOutputMassKg,
    });
  }

  if (includedIntermediates.length === 0) {
    return buildFailure(
      'NO_PROCESSES_WITHIN_SYSTEM_BOUNDARY',
      bindingStatus,
      definition,
      activeModelContext,
      `No unit processes fall within systemBoundary "${definition.systemBoundary}" for study "${definition.studyId}".`,
      { field: 'definition.systemBoundary', diagnostics },
    );
  }

  // 5. Finalize totals, per-FU normalized impacts, process shares, and per-category hotspots
  const fuQty = definition.functionalUnitQuantity;
  const totalImpacts = normalizeImpactVector(rawTotalImpacts);
  const impactsPerFunctionalUnit = scaleImpactVector(totalImpacts, 1 / fuQty);

  const processContributions: ProcessLciaContribution[] = [];
  const byProcessMass: ProcessMassBalanceCheck[] = [];
  const imbalancedProcessIds: string[] = [];
  let studyRawInputMassKg = 0;
  let studyRawOutputMassKg = 0;

  for (const item of includedIntermediates) {
    const unallocatedImpacts = normalizeImpactVector(item.unallocatedRaw);
    const allocatedImpacts = normalizeImpactVector(item.allocatedRaw);
    const procPerFu = scaleImpactVector(allocatedImpacts, 1 / fuQty);

    const shareRaw: Record<LciaCategoryKey, number> = {
      climateChangeKgCo2e:
        rawTotalImpacts.climateChangeKgCo2e > 0
          ? (item.allocatedRaw.climateChangeKgCo2e / rawTotalImpacts.climateChangeKgCo2e) * 100
          : 0,
      acidificationKgSo2e:
        rawTotalImpacts.acidificationKgSo2e > 0
          ? (item.allocatedRaw.acidificationKgSo2e / rawTotalImpacts.acidificationKgSo2e) * 100
          : 0,
      eutrophicationKgPo4e:
        rawTotalImpacts.eutrophicationKgPo4e > 0
          ? (item.allocatedRaw.eutrophicationKgPo4e / rawTotalImpacts.eutrophicationKgPo4e) * 100
          : 0,
      waterScarcityM3Eq:
        rawTotalImpacts.waterScarcityM3Eq > 0
          ? (item.allocatedRaw.waterScarcityM3Eq / rawTotalImpacts.waterScarcityM3Eq) * 100
          : 0,
      cumulativeEnergyDemandMj:
        rawTotalImpacts.cumulativeEnergyDemandMj > 0
          ? (item.allocatedRaw.cumulativeEnergyDemandMj /
              rawTotalImpacts.cumulativeEnergyDemandMj) *
            100
          : 0,
    };

    processContributions.push({
      processId: item.processId,
      processName: item.processName,
      stage: item.stage,
      scalingFactor: item.scalingFactor,
      allocation: item.allocation,
      unallocatedImpacts,
      allocatedImpacts,
      impactsPerFunctionalUnit: procPerFu,
      contributionSharePct: normalizeImpactVector(shareRaw),
      massBalance: item.massBalance,
    });

    byProcessMass.push(item.massBalance);
    if (item.massBalance.status === 'imbalanced') {
      imbalancedProcessIds.push(item.processId);
    }
    studyRawInputMassKg += item.rawInputMassKg;
    studyRawOutputMassKg += item.rawOutputMassKg;
  }

  const computeCategoryHotspot = (key: LciaCategoryKey): CategoryHotspotSummary => {
    const meta = LCIA_CATEGORY_METADATA[key];
    const totalForCategory = rawTotalImpacts[key];

    if (totalForCategory <= 0) {
      diagnostics.push({
        code: 'ZERO_IMPACT_CATEGORY',
        severity: 'info',
        category: key,
        message: `LCIA category "${key}" (${meta.indicatorCode}) recorded zero total impact across included processes.`,
      });
      return {
        category: key,
        indicatorCode: meta.indicatorCode,
        unit: meta.unit,
        hotspotProcessId: null,
        hotspotProcessName: null,
        impactTotal: 0,
        impactPerFunctionalUnit: 0,
        contributionPct: 0,
        tiedProcessIds: [],
      };
    }

    let maxImpact = -1;
    let winners: IntermediateProcessResult[] = [];

    for (const item of includedIntermediates) {
      const value = item.allocatedRaw[key];
      if (value > maxImpact + 1e-12) {
        maxImpact = value;
        winners = [item];
      } else if (Math.abs(value - maxImpact) <= 1e-12) {
        winners.push(item);
      }
    }

    winners.sort((a, b) => a.processId.localeCompare(b.processId));
    const primary = winners[0];
    const tiedProcessIds = winners.length > 1 ? winners.map((w) => w.processId) : [];

    if (primary !== undefined && maxImpact > 0) {
      return {
        category: key,
        indicatorCode: meta.indicatorCode,
        unit: meta.unit,
        hotspotProcessId: primary.processId,
        hotspotProcessName: primary.processName,
        impactTotal: normalizeFloat(maxImpact),
        impactPerFunctionalUnit: normalizeFloat(maxImpact / fuQty),
        contributionPct: normalizeFloat((maxImpact / totalForCategory) * 100),
        tiedProcessIds,
      };
    }

    return {
      category: key,
      indicatorCode: meta.indicatorCode,
      unit: meta.unit,
      hotspotProcessId: null,
      hotspotProcessName: null,
      impactTotal: 0,
      impactPerFunctionalUnit: 0,
      contributionPct: 0,
      tiedProcessIds: [],
    };
  };

  const hotspotsByCategory: Readonly<Record<LciaCategoryKey, CategoryHotspotSummary>> = {
    climateChangeKgCo2e: computeCategoryHotspot('climateChangeKgCo2e'),
    acidificationKgSo2e: computeCategoryHotspot('acidificationKgSo2e'),
    eutrophicationKgPo4e: computeCategoryHotspot('eutrophicationKgPo4e'),
    waterScarcityM3Eq: computeCategoryHotspot('waterScarcityM3Eq'),
    cumulativeEnergyDemandMj: computeCategoryHotspot('cumulativeEnergyDemandMj'),
  };

  const hotspotProcessByCategory: Readonly<Record<LciaCategoryKey, string | null>> = {
    climateChangeKgCo2e: hotspotsByCategory.climateChangeKgCo2e.hotspotProcessId,
    acidificationKgSo2e: hotspotsByCategory.acidificationKgSo2e.hotspotProcessId,
    eutrophicationKgPo4e: hotspotsByCategory.eutrophicationKgPo4e.hotspotProcessId,
    waterScarcityM3Eq: hotspotsByCategory.waterScarcityM3Eq.hotspotProcessId,
    cumulativeEnergyDemandMj: hotspotsByCategory.cumulativeEnergyDemandMj.hotspotProcessId,
  };

  // Study-level mass balance summary
  const studyImbalanceKg = studyRawOutputMassKg - studyRawInputMassKg;
  let studyRelativeImbalancePct = 0;
  let studyCompletenessRatio = 1;
  let studyMassStatus: MassBalanceStatus = 'not_applicable';

  if (studyRawInputMassKg > 0 || studyRawOutputMassKg > 0) {
    studyRelativeImbalancePct =
      studyRawInputMassKg > 0
        ? (Math.abs(studyImbalanceKg) / studyRawInputMassKg) * 100
        : 100;
    studyCompletenessRatio =
      studyRawInputMassKg > 0 ? studyRawOutputMassKg / studyRawInputMassKg : 0;
    studyMassStatus =
      imbalancedProcessIds.length === 0 &&
      studyRelativeImbalancePct <= massBalanceTolerancePct + 1e-9
        ? 'balanced'
        : 'imbalanced';
  }

  const massBalance: StudyMassBalanceSummary = {
    totalInputMassKg: normalizeFloat(studyRawInputMassKg),
    totalOutputMassKg: normalizeFloat(studyRawOutputMassKg),
    netImbalanceKg: normalizeFloat(studyImbalanceKg),
    relativeImbalancePct: normalizeFloat(studyRelativeImbalancePct),
    completenessRatio: normalizeFloat(studyCompletenessRatio),
    tolerancePct: normalizeFloat(massBalanceTolerancePct),
    status: studyMassStatus,
    imbalancedProcessIds,
    byProcess: byProcessMass,
  };

  const requiresRecalculation = bindingStatus === 'unverified_needs_recalculate';
  const iso14021SelfDeclarationReady =
    bindingStatus === 'current' && studyMassStatus !== 'imbalanced';

  const uniqueDiagCodes: LcaDiagnosticCode[] = [];
  for (const diag of diagnostics) {
    if (!uniqueDiagCodes.includes(diag.code)) {
      uniqueDiagCodes.push(diag.code);
    }
  }

  const machineSummary: LcaMachineSummary = {
    schemaVersion: LCA_ENGINE_SCHEMA_VERSION,
    standardBasis: 'ABNT-NBR-ISO-14040-14044',
    studyId: effectiveStudy.studyId,
    boundModelId: effectiveStudy.boundModelId,
    boundModelRevisionHash: effectiveStudy.boundModelRevisionHash,
    activeModelRevisionHash: activeModelContext.revisionHash,
    bindingStatus,
    requiresRecalculation,
    iso14021SelfDeclarationReady,
    functionalUnitLabel: effectiveStudy.functionalUnitLabel,
    functionalUnitQuantity: effectiveStudy.functionalUnitQuantity,
    systemBoundary: effectiveStudy.systemBoundary,
    allocationMethod: effectiveStudy.allocationMethod,
    includedProcessCount: processContributions.length,
    excludedProcessCount: excludedProcesses.length,
    massBalanceStatus: studyMassStatus,
    hotspotProcessByCategory,
    diagnosticCodes: uniqueDiagCodes,
  };

  return {
    ok: true,
    schemaVersion: LCA_ENGINE_SCHEMA_VERSION,
    bindingStatus,
    previousBindingStatus,
    requiresRecalculation,
    iso14021SelfDeclarationReady,
    study: effectiveStudy,
    boundModelId: effectiveStudy.boundModelId,
    boundModelRevisionHash: effectiveStudy.boundModelRevisionHash,
    activeModelId: activeModelContext.modelId,
    activeModelRevisionHash: activeModelContext.revisionHash,
    activeModelContext: {
      modelId: activeModelContext.modelId,
      revisionHash: activeModelContext.revisionHash,
    },
    evaluatedAtIso: options?.evaluatedAtIso ?? null,
    totalImpacts,
    impactsPerFunctionalUnit,
    processContributions,
    excludedProcesses,
    hotspotsByCategory,
    massBalance,
    diagnostics,
    machineSummary,
  };
}

/**
 * Explicitly recalculates an ISO 14040/14044 LCA study against a new revision of the
 * SAME 3D model, transitioning bindingStatus from 'unverified_needs_recalculate' to 'current'
 * and returning an immutable updatedDefinition. Still refuses cross-model switches with
 * STALE_MODEL_BINDING_MISMATCH.
 */
export function recalculateLcaStudyForActiveRevision(
  definition: LcaStudyDefinition,
  processes: readonly LcaUnitProcess[],
  activeModelContext: ActiveModelBindingContext,
  options?: Omit<LcaEvaluationOptions, 'explicitRecalculate'>,
): LcaRecalculationOutcome {
  const previousRevisionHash =
    typeof definition.boundModelRevisionHash === 'string'
      ? definition.boundModelRevisionHash
      : '';
  const outcome = evaluateLcaStudy(definition, processes, activeModelContext, {
    ...(options ?? {}),
    explicitRecalculate: true,
  });

  if (!outcome.ok) {
    return outcome;
  }

  const recalculatedFromStaleRevision =
    previousRevisionHash !== activeModelContext.revisionHash;

  return {
    ...outcome,
    bindingStatus: 'current',
    requiresRecalculation: false,
    previousRevisionHash,
    recalculatedFromStaleRevision,
    updatedDefinition: outcome.study,
  };
}

/**
 * Verifies whether a previously computed LCA evaluation remains validly bound to the
 * currently active 3D model and revision hash (stale-cache save-model anti-regression guard).
 */
export function verifyLcaResultModelBinding(
  evaluation: LcaEvaluationSuccess,
  activeModelContext: ActiveModelBindingContext,
): LcaBindingVerification {
  if (
    !isNonEmptyString(activeModelContext.modelId) ||
    !isNonEmptyString(activeModelContext.revisionHash)
  ) {
    return {
      ok: false,
      reasonCode: 'INVALID_ACTIVE_MODEL_CONTEXT',
      bindingStatus: 'rejected_model_mismatch',
      boundModelId: evaluation.boundModelId,
      boundModelRevisionHash: evaluation.boundModelRevisionHash,
      activeModelId: typeof activeModelContext.modelId === 'string' ? activeModelContext.modelId : '',
      activeModelRevisionHash:
        typeof activeModelContext.revisionHash === 'string'
          ? activeModelContext.revisionHash
          : '',
      message: 'Active 3D model context requires non-empty modelId and revisionHash.',
    };
  }

  if (evaluation.boundModelId !== activeModelContext.modelId) {
    return {
      ok: false,
      reasonCode: 'STALE_MODEL_BINDING_MISMATCH',
      bindingStatus: 'rejected_model_mismatch',
      boundModelId: evaluation.boundModelId,
      boundModelRevisionHash: evaluation.boundModelRevisionHash,
      activeModelId: activeModelContext.modelId,
      activeModelRevisionHash: activeModelContext.revisionHash,
      message: `Cached LCA evaluation for model "${evaluation.boundModelId}" cannot be bound to active 3D model "${activeModelContext.modelId}".`,
    };
  }

  if (
    evaluation.bindingStatus === 'unverified_needs_recalculate' ||
    evaluation.boundModelRevisionHash !== activeModelContext.revisionHash
  ) {
    return {
      ok: true,
      bindingStatus: 'unverified_needs_recalculate',
      requiresRecalculation: true,
      boundModelId: evaluation.boundModelId,
      boundModelRevisionHash: evaluation.boundModelRevisionHash,
      activeModelId: activeModelContext.modelId,
      activeModelRevisionHash: activeModelContext.revisionHash,
      message: `Cached LCA evaluation on model "${evaluation.boundModelId}" (revision "${evaluation.boundModelRevisionHash}") is stale against active revision "${activeModelContext.revisionHash}" and requires explicit recalculation.`,
    };
  }

  return {
    ok: true,
    bindingStatus: 'current',
    requiresRecalculation: false,
    boundModelId: evaluation.boundModelId,
    boundModelRevisionHash: evaluation.boundModelRevisionHash,
    activeModelId: activeModelContext.modelId,
    activeModelRevisionHash: activeModelContext.revisionHash,
    message: `LCA evaluation is current and verified against model "${evaluation.boundModelId}" revision "${activeModelContext.revisionHash}".`,
  };
}
