// AGPL-3.0-only — Environmental calculations: Scopes 1-2-3 GHG inventory, ISO 14040 LCA screening, EIS/ECBT, 3D IDW & Mann-Kendall.

import { evaluateNormativeObservationExactDecimal } from './leftCensoredLimitVerdict.ts';
import type {
  AnalyticalObservation,
  Eis3CtaAxes,
  GhgActivityInput,
  GhgInventoryBreakdown,
  LcaScreeningSummary,
  LcaStageInput,
  LicenseHealthSummary,
  NormativeCriterion,
  ObservationVerdict,
  RegulatoryMatrix,
  SpatialPoint3D,
  TwinScoreReport,
} from '../contracts/types.ts';
import type { UniversalNormativeVerdictOptions } from './universalDimensionalAndCartridgeCore.ts';

export type { UniversalNormativeVerdictOptions };

export type ConcentrationUnitFamily =
  | 'water_mass_volume'
  | 'soil_mass_fraction'
  | 'soil_teq_mass_fraction'
  | 'air_mass_volume';

export interface ConcentrationUnitConversionSuccess {
  readonly ok: true;
  readonly value: number;
  readonly factor: number;
  readonly normalizedFrom: string;
  readonly normalizedTo: string;
}

export interface ConcentrationUnitConversionFailure {
  readonly ok: false;
  readonly reason: 'INVALID_VALUE' | 'UNKNOWN_UNIT' | 'INCOMPATIBLE_UNIT_DIMENSION';
}

export type ConcentrationUnitConversionResult =
  | ConcentrationUnitConversionSuccess
  | ConcentrationUnitConversionFailure;

interface ConcentrationUnitSpec {
  readonly family: ConcentrationUnitFamily;
  readonly toFamilyBase: number;
  readonly canonical: string;
}

// Authoritative concentration unit registry across four strictly separated dimensional families:
// - water_mass_volume (base: ug/L)
// - soil_mass_fraction (base: mg/kg)
// - soil_teq_mass_fraction (base: ng TEQ/kg - toxicity-equivalent, NEVER interchangeable with raw mg/kg)
// - air_mass_volume (base: ug/m3)
const CONCENTRATION_UNIT_REGISTRY: Readonly<Record<string, ConcentrationUnitSpec>> = Object.freeze({
  // Water / mass-per-volume family (base: 1 ug/L)
  'ng/l': { family: 'water_mass_volume', toFamilyBase: 1e-3, canonical: 'ng/L' },
  'ng l-1': { family: 'water_mass_volume', toFamilyBase: 1e-3, canonical: 'ng/L' },
  'ngl': { family: 'water_mass_volume', toFamilyBase: 1e-3, canonical: 'ng/L' },
  'ug/l': { family: 'water_mass_volume', toFamilyBase: 1, canonical: 'ug/L' },
  'ug l-1': { family: 'water_mass_volume', toFamilyBase: 1, canonical: 'ug/L' },
  'ugl': { family: 'water_mass_volume', toFamilyBase: 1, canonical: 'ug/L' },
  'mcg/l': { family: 'water_mass_volume', toFamilyBase: 1, canonical: 'ug/L' },
  'mcg l-1': { family: 'water_mass_volume', toFamilyBase: 1, canonical: 'ug/L' },
  'ppb': { family: 'water_mass_volume', toFamilyBase: 1, canonical: 'ppb' },
  'mg/l': { family: 'water_mass_volume', toFamilyBase: 1e3, canonical: 'mg/L' },
  'mg l-1': { family: 'water_mass_volume', toFamilyBase: 1e3, canonical: 'mg/L' },
  'mgl': { family: 'water_mass_volume', toFamilyBase: 1e3, canonical: 'mg/L' },
  'ppm': { family: 'water_mass_volume', toFamilyBase: 1e3, canonical: 'ppm' },
  'g/l': { family: 'water_mass_volume', toFamilyBase: 1e6, canonical: 'g/L' },
  'g l-1': { family: 'water_mass_volume', toFamilyBase: 1e6, canonical: 'g/L' },
  'gl': { family: 'water_mass_volume', toFamilyBase: 1e6, canonical: 'g/L' },

  // Soil / mass-per-mass family (base: 1 mg/kg)
  'ng/kg': { family: 'soil_mass_fraction', toFamilyBase: 1e-6, canonical: 'ng/kg' },
  'ng kg-1': { family: 'soil_mass_fraction', toFamilyBase: 1e-6, canonical: 'ng/kg' },
  'ngkg': { family: 'soil_mass_fraction', toFamilyBase: 1e-6, canonical: 'ng/kg' },
  'ug/kg': { family: 'soil_mass_fraction', toFamilyBase: 1e-3, canonical: 'ug/kg' },
  'ug kg-1': { family: 'soil_mass_fraction', toFamilyBase: 1e-3, canonical: 'ug/kg' },
  'ugkg': { family: 'soil_mass_fraction', toFamilyBase: 1e-3, canonical: 'ug/kg' },
  'mcg/kg': { family: 'soil_mass_fraction', toFamilyBase: 1e-3, canonical: 'ug/kg' },
  'mcg kg-1': { family: 'soil_mass_fraction', toFamilyBase: 1e-3, canonical: 'ug/kg' },
  'ppb_mass': { family: 'soil_mass_fraction', toFamilyBase: 1e-3, canonical: 'ppb_mass' },
  'mg/kg': { family: 'soil_mass_fraction', toFamilyBase: 1, canonical: 'mg/kg' },
  'mg kg-1': { family: 'soil_mass_fraction', toFamilyBase: 1, canonical: 'mg/kg' },
  'mgkg': { family: 'soil_mass_fraction', toFamilyBase: 1, canonical: 'mg/kg' },
  'ppm_mass': { family: 'soil_mass_fraction', toFamilyBase: 1, canonical: 'ppm_mass' },
  'g/kg': { family: 'soil_mass_fraction', toFamilyBase: 1e3, canonical: 'g/kg' },
  'g kg-1': { family: 'soil_mass_fraction', toFamilyBase: 1e3, canonical: 'g/kg' },
  'gkg': { family: 'soil_mass_fraction', toFamilyBase: 1e3, canonical: 'g/kg' },
  '%': { family: 'soil_mass_fraction', toFamilyBase: 1e4, canonical: '%' },
  'kg/kg': { family: 'soil_mass_fraction', toFamilyBase: 1e6, canonical: 'kg/kg' },
  'kg kg-1': { family: 'soil_mass_fraction', toFamilyBase: 1e6, canonical: 'kg/kg' },

  // Soil TEQ family (base: 1 ng TEQ/kg - WHO 2005 toxic equivalency for PCDD/PCDF)
  'pg teq/kg': { family: 'soil_teq_mass_fraction', toFamilyBase: 1e-3, canonical: 'pg TEQ/kg' },
  'pg teq kg-1': { family: 'soil_teq_mass_fraction', toFamilyBase: 1e-3, canonical: 'pg TEQ/kg' },
  'ng teq/kg': { family: 'soil_teq_mass_fraction', toFamilyBase: 1, canonical: 'ng TEQ/kg' },
  'ng teq kg-1': { family: 'soil_teq_mass_fraction', toFamilyBase: 1, canonical: 'ng TEQ/kg' },
  'ug teq/kg': { family: 'soil_teq_mass_fraction', toFamilyBase: 1e3, canonical: 'ug TEQ/kg' },
  'ug teq kg-1': { family: 'soil_teq_mass_fraction', toFamilyBase: 1e3, canonical: 'ug TEQ/kg' },
  'mg teq/kg': { family: 'soil_teq_mass_fraction', toFamilyBase: 1e6, canonical: 'mg TEQ/kg' },
  'mg teq kg-1': { family: 'soil_teq_mass_fraction', toFamilyBase: 1e6, canonical: 'mg TEQ/kg' },

  // Air / vapor family (base: 1 ug/m3)
  'ng/m3': { family: 'air_mass_volume', toFamilyBase: 1e-3, canonical: 'ng/m3' },
  'ng m-3': { family: 'air_mass_volume', toFamilyBase: 1e-3, canonical: 'ng/m3' },
  'ug/m3': { family: 'air_mass_volume', toFamilyBase: 1, canonical: 'ug/m3' },
  'ug m-3': { family: 'air_mass_volume', toFamilyBase: 1, canonical: 'ug/m3' },
  'mcg/m3': { family: 'air_mass_volume', toFamilyBase: 1, canonical: 'ug/m3' },
  'mg/m3': { family: 'air_mass_volume', toFamilyBase: 1e3, canonical: 'mg/m3' },
  'mg m-3': { family: 'air_mass_volume', toFamilyBase: 1e3, canonical: 'mg/m3' },
  'g/m3': { family: 'air_mass_volume', toFamilyBase: 1e6, canonical: 'g/m3' },
  'g m-3': { family: 'air_mass_volume', toFamilyBase: 1e6, canonical: 'g/m3' },
});

function normalizeConcentrationUnitToken(rawUnit: string): string {
  if (typeof rawUnit !== 'string') return '';
  const cleaned = rawUnit
    .trim()
    .replace(/[.;,]+$/g, '')
    .replace(/[µμ]/g, 'u')
    .replace(/⁻¹/g, '-1')
    .replace(/⁻³/g, '-3')
    .replace(/³/g, '3')
    .replace(/[·*]/g, ' ')
    .replace(/\s*\/\s*/g, '/')
    .replace(/\s+/g, ' ')
    .toLowerCase();

  // Strip optional dry-weight / WHO-2005 annotations while preserving TEQ dimension marker.
  const withoutQualifiers = cleaned
    .replace(/\bwho\s*-?\s*(?:05|2005)\b/g, '')
    .replace(/\b(?:peso\s+seco|dry\s+weight|p\.s\.|dw)\b/g, '')
    .replace(/\s*\/\s*/g, '/')
    .replace(/\s+/g, ' ')
    .trim();

  return withoutQualifiers;
}

function cleanConvertedFloat(val: number): number {
  const normalized = Number(val.toPrecision(12));
  return Object.is(normalized, -0) ? 0 : normalized;
}

/**
 * Authoritative pure dimensional unit converter across Water (ng/L..g/L, ppb, ppm),
 * Soil (ng/kg..g/kg, ppb_mass, ppm_mass), Soil TEQ (ng TEQ/kg - strictly isolated from raw mg/kg),
 * and Air/Vapor (ng/m3..g/m3). Fails closed on cross-dimension or unknown units.
 */
export function convertConcentrationUnitSafe(
  value: number,
  fromUnit: string,
  toUnit: string,
): ConcentrationUnitConversionResult {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return { ok: false, reason: 'INVALID_VALUE' };
  }
  const fromNorm = normalizeConcentrationUnitToken(fromUnit);
  const toNorm = normalizeConcentrationUnitToken(toUnit);
  const fromSpec = CONCENTRATION_UNIT_REGISTRY[fromNorm];
  const toSpec = CONCENTRATION_UNIT_REGISTRY[toNorm];

  if (!fromSpec || !toSpec) {
    return { ok: false, reason: 'UNKNOWN_UNIT' };
  }
  if (fromSpec.family !== toSpec.family) {
    return { ok: false, reason: 'INCOMPATIBLE_UNIT_DIMENSION' };
  }

  const factor = cleanConvertedFloat(fromSpec.toFamilyBase / toSpec.toFamilyBase);
  const converted = cleanConvertedFloat(value * factor);
  return {
    ok: true,
    value: converted,
    factor,
    normalizedFrom: fromSpec.canonical,
    normalizedTo: toSpec.canonical,
  };
}

export interface EvaluateObservationOptions extends UniversalNormativeVerdictOptions {
  readonly customCriteria?: readonly NormativeCriterion[];
}

function normalizeLookupKey(raw: string): string {
  return String(raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

/**
 * Looks up a NormativeCriterion for (substanceKeyOrCas, matrix) across optional customCriteria
 * (highest precedence) and base criteria, matching exact key, normalized key, or CAS number.
 */
export function lookupCriterion(
  substanceKeyOrCas: string,
  matrix: RegulatoryMatrix,
  criteria: readonly NormativeCriterion[],
  customCriteria?: readonly NormativeCriterion[],
): NormativeCriterion | null {
  const rawTrim = String(substanceKeyOrCas ?? '').trim();
  const normKey = normalizeLookupKey(rawTrim);
  const pools: readonly (readonly NormativeCriterion[])[] =
    customCriteria && customCriteria.length > 0 ? [customCriteria, criteria] : [criteria];

  for (const pool of pools) {
    for (const c of pool) {
      if (c.matrix !== matrix) continue;
      if (c.substanceKey === rawTrim || c.casNumber === rawTrim) {
        return c;
      }
    }
    for (const c of pool) {
      if (c.matrix !== matrix) continue;
      if (
        normalizeLookupKey(c.substanceKey) === normKey ||
        normalizeLookupKey(c.substanceName) === normKey
      ) {
        return c;
      }
    }
  }
  return null;
}

/**
 * Evaluates a single AnalyticalObservation against either a resolved NormativeCriterion
 * or a criteria list (with optional universal `customCriteria` override/extension).
 */
export function evaluateObservation(
  obs: AnalyticalObservation,
  criterionOrCriteria: NormativeCriterion | readonly NormativeCriterion[],
  options?: EvaluateObservationOptions,
): ObservationVerdict {
  const customOverride =
    options?.customCriteria && options.customCriteria.length > 0
      ? lookupCriterion(obs.substanceKey, obs.matrix, options.customCriteria)
      : null;

  const criterion =
    customOverride ??
    (Array.isArray(criterionOrCriteria)
      ? lookupCriterion(obs.substanceKey, obs.matrix, criterionOrCriteria)
      : (criterionOrCriteria as NormativeCriterion));

  if (!criterion) {
    const invalidConc = !Number.isFinite(obs.concentration) || obs.concentration < 0;
    return {
      observationId: obs.id,
      elementId: obs.elementId,
      substanceKey: normalizeLookupKey(obs.substanceKey) || 'unknown_substance',
      substanceName: obs.substanceKey,
      concentration: obs.concentration,
      unit: obs.unit,
      status: 'alert_vp',
      ratioToVi: 0,
      normativeSource: invalidConc
        ? 'Invalid Negative/Non-Finite Concentration & Unmapped Substance (Requer Revisão)'
        : 'Unmapped Substance (Requer Avaliação Específica)',
      matrix: obs.matrix,
      vp: null,
      vi: null,
      belowDetectionLimit: Boolean(obs.belowDetectionLimit),
    };
  }

  return evaluateNormativeObservation(obs, criterion, options);
}
export function evaluateNormativeObservation(
  obs: AnalyticalObservation,
  criterion: NormativeCriterion,
  options?: UniversalNormativeVerdictOptions,
): ObservationVerdict {
  return evaluateNormativeObservationExactDecimal(obs, criterion, options);
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export type GhgScope2AccountingMethod = 'location_based' | 'market_based';

export interface ExtendedGhgActivityInput extends GhgActivityInput {
  readonly scope2Method?: GhgScope2AccountingMethod | undefined;
  readonly biogenicKgCo2PerUnit?: number | undefined;
}

export interface ComputeGhgInventoryOptions {
  readonly scope2Basis?: GhgScope2AccountingMethod | undefined;
}

export interface ExtendedGhgInventoryBreakdown extends GhgInventoryBreakdown {
  readonly scope2LocationTonnesCo2e: number;
  readonly scope2MarketTonnesCo2e: number;
  readonly biogenicMemoTonnesCo2: number;
  readonly dualReportingDetected: boolean;
  readonly scope2BasisApplied: GhgScope2AccountingMethod;
}

export function computeGhgInventory(
  inputs: readonly ExtendedGhgActivityInput[],
  options?: ComputeGhgInventoryOptions,
): ExtendedGhgInventoryBreakdown {
  let scope1Kg = 0;
  let scope2LocationKg = 0;
  let scope2MarketKg = 0;
  let hasScope2Location = false;
  let hasScope2Market = false;
  let scope3Kg = 0;
  let biogenicMemoKg = 0;

  for (const activity of inputs) {
    const quantity = Number.isFinite(activity.quantity) ? Math.max(0, activity.quantity) : 0;
    const emissionFactor = Number.isFinite(activity.emissionFactorKgCo2ePerUnit)
      ? Math.max(0, activity.emissionFactorKgCo2ePerUnit)
      : 0;
    const emissionsKg = quantity * emissionFactor;

    if (
      typeof activity.biogenicKgCo2PerUnit === 'number' &&
      Number.isFinite(activity.biogenicKgCo2PerUnit) &&
      activity.biogenicKgCo2PerUnit > 0
    ) {
      biogenicMemoKg += quantity * activity.biogenicKgCo2PerUnit;
    }

    if (activity.scope === 1) {
      scope1Kg += emissionsKg;
    } else if (activity.scope === 2) {
      if (activity.scope2Method === 'market_based') {
        hasScope2Market = true;
        scope2MarketKg += emissionsKg;
      } else {
        hasScope2Location = true;
        scope2LocationKg += emissionsKg;
      }
    } else {
      scope3Kg += emissionsKg;
    }
  }

  // ABNT NBR ISO 14064-1:2022 Scope 2 dual-reporting invariant:
  // Location-based and market-based Scope 2 entries are NEVER summed together into totalTonnesCo2e.
  const dualReportingDetected = hasScope2Location && hasScope2Market;
  const scope2BasisApplied: GhgScope2AccountingMethod =
    options?.scope2Basis !== undefined
      ? options.scope2Basis
      : hasScope2Location
        ? 'location_based'
        : hasScope2Market
          ? 'market_based'
          : 'location_based';

  const selectedScope2Kg =
    scope2BasisApplied === 'market_based' ? scope2MarketKg : scope2LocationKg;

  const scope1TonnesCo2e = roundTo(scope1Kg / 1000, 4);
  const scope2LocationTonnesCo2e = roundTo(scope2LocationKg / 1000, 4);
  const scope2MarketTonnesCo2e = roundTo(scope2MarketKg / 1000, 4);
  const scope2TonnesCo2e = roundTo(selectedScope2Kg / 1000, 4);
  const scope3TonnesCo2e = roundTo(scope3Kg / 1000, 4);
  const totalTonnesCo2e = roundTo((scope1Kg + selectedScope2Kg + scope3Kg) / 1000, 4);
  const biogenicMemoTonnesCo2 = roundTo(biogenicMemoKg / 1000, 4);

  return {
    scope1TonnesCo2e,
    scope2TonnesCo2e,
    scope3TonnesCo2e,
    totalTonnesCo2e,
    scope2LocationTonnesCo2e,
    scope2MarketTonnesCo2e,
    biogenicMemoTonnesCo2,
    dualReportingDetected,
    scope2BasisApplied,
  };
}

export function computeLcaScreening(stages: readonly LcaStageInput[]): LcaScreeningSummary {
  if (stages.length === 0) {
    return {
      climateChangeKgCo2e: 0,
      waterFootprintLiters: 0,
      primaryEnergyMj: 0,
      hotspotStage: 'N/A',
    };
  }

  let totalGwp = 0;
  let totalWater = 0;
  let totalEnergy = 0;
  let hotspotStage = stages[0]?.stageName ?? 'N/A';
  let maxStageGwp = Number.NEGATIVE_INFINITY;
  let maxStageTieBreaker = Number.NEGATIVE_INFINITY;

  for (const stage of stages) {
    const mass = Math.max(0, stage.massKg);
    const stageGwp = mass * stage.gwpKgCo2ePerKg;
    const stageWater = mass * stage.waterLitersPerKg;
    const stageEnergy = mass * stage.energyMjPerKg;

    totalGwp += stageGwp;
    totalWater += stageWater;
    totalEnergy += stageEnergy;

    const tieBreaker = stageEnergy + stageWater;
    if (
      stageGwp > maxStageGwp ||
      (stageGwp === maxStageGwp && tieBreaker > maxStageTieBreaker)
    ) {
      maxStageGwp = stageGwp;
      maxStageTieBreaker = tieBreaker;
      hotspotStage = stage.stageName;
    }
  }

  return {
    climateChangeKgCo2e: roundTo(totalGwp, 3),
    waterFootprintLiters: roundTo(totalWater, 3),
    primaryEnergyMj: roundTo(totalEnergy, 3),
    hotspotStage,
  };
}

export interface TwinScoreOptions {
  readonly assetValuationBrl?: number;
  readonly transparencyOverride?: number;
  readonly auditabilityOverride?: number;
}

export function computeTwinScores(
  verdicts: readonly ObservationVerdict[],
  license: LicenseHealthSummary,
  options?: TwinScoreOptions,
): TwinScoreReport {
  let exceedanceCount = 0;
  let alertCount = 0;
  let compliantCount = 0;
  let severityPenalty = 0;
  let remediationFromAnalyticalBrl = 0;

  for (const verdict of verdicts) {
    if (verdict.status === 'exceeded_vi') {
      exceedanceCount += 1;
      const excessOverVi = Math.max(0, verdict.ratioToVi - 1);
      severityPenalty += Math.min(0.15, excessOverVi * 0.02);
      remediationFromAnalyticalBrl += 85_000 + 35_000 * Math.min(10, excessOverVi);
    } else if (verdict.status === 'alert_vp') {
      alertCount += 1;
      remediationFromAnalyticalBrl += 12_500;
    } else {
      compliantCount += 1;
    }
  }

  const analyticalRatio =
    verdicts.length > 0
      ? clamp((compliantCount + alertCount * 0.5) / verdicts.length - severityPenalty, 0, 1)
      : 1;

  // 3CTA+T Non-Compensatory Weighted Geometric EIS (0.00..5.00, veto when T<=2 or A<=2)
  const defaultT =
    verdicts.length > 0
      ? clamp(roundTo(3.4 + Math.min(1.6, verdicts.length * 0.4), 2), 1, 5)
      : 2.0;
  const defaultA =
    license.totalConditions > 0
      ? clamp(
          roundTo(
            3.2 +
              (clamp(license.gutWeightedCompletionPct, 0, 100) / 100) * 1.8 -
              (license.licenseThreatened ? 0.6 : 0),
            2,
          ),
          1,
          5,
        )
      : 3.5;

  const transparencyT =
    options?.transparencyOverride !== undefined
      ? clamp(roundTo(options.transparencyOverride, 2), 1, 5)
      : defaultT;
  const auditabilityA =
    options?.auditabilityOverride !== undefined
      ? clamp(roundTo(options.auditabilityOverride, 2), 1, 5)
      : defaultA;
  const completenessCp = clamp(
    roundTo(2.5 + Math.min(2.5, verdicts.length * 0.45 + license.totalConditions * 0.3), 2),
    1,
    5,
  );
  const timelinessTy = clamp(
    roundTo(
      license.expiredCount === 0 ? 4.8 : Math.max(1.5, 4.4 - license.expiredCount * 1.1),
      2,
    ),
    1,
    5,
  );
  const spatialConsistencyCs = clamp(roundTo(verdicts.length >= 2 ? 4.4 : 3.0, 2), 1, 5);
  const complianceCm = clamp(roundTo(1 + analyticalRatio * 4, 2), 1, 5);

  const vetoTriggered = transparencyT <= 2 || auditabilityA <= 2;
  const geometricProduct =
    transparencyT ** 3 *
    auditabilityA ** 3 *
    completenessCp ** 2 *
    timelinessTy ** 2 *
    spatialConsistencyCs ** 1 *
    complianceCm ** 1;
  const eisScore5 = vetoTriggered ? 0 : roundTo(clamp(geometricProduct ** (1 / 12), 0, 5), 2);
  const eisAxes: Eis3CtaAxes = {
    transparencyT,
    auditabilityA,
    completenessCp,
    timelinessTy,
    spatialConsistencyCs,
    complianceCm,
    vetoTriggered,
  };

  const eisScore = roundTo(clamp(eisScore5 * 20, 0, 100), 2);

  const evidenceDensityBonus = Math.min(150, verdicts.length * 25 + license.totalConditions * 15);
  const governanceBonus = license.licenseThreatened
    ? 0
    : 150 * (clamp(license.gutWeightedCompletionPct, 0, 100) / 100);
  const ecbtIndex = Math.round(
    clamp(eisScore * 7 + evidenceDensityBonus + governanceBonus, 0, 1000),
  );

  const licenseRegularizationBrl = license.expiredCount * 18_000;
  const estimatedRemediationBrl = roundTo(
    remediationFromAnalyticalBrl + licenseRegularizationBrl,
    2,
  );
  const hasExplicitValuation =
    typeof options?.assetValuationBrl === 'number' && Number.isFinite(options.assetValuationBrl);
  const assetValuationBrl = hasExplicitValuation ? roundTo(options!.assetValuationBrl!, 2) : 0;
  const valuationAvailable = hasExplicitValuation;
  const valuationBasis: 'explicit_premise' | 'missing_asset_premise' = hasExplicitValuation
    ? 'explicit_premise'
    : 'missing_asset_premise';
  const rawNetBrl = roundTo(assetValuationBrl - estimatedRemediationBrl, 2);
  const ecbtNetValueBrl = rawNetBrl === 0 ? 0 : rawNetBrl;
  const uncertaintyBandBrl =
    verdicts.length === 0 && license.totalConditions === 0
      ? 0
      : roundTo(
          Math.max(25_000, estimatedRemediationBrl * 0.18 + (verdicts.length === 0 ? 120_000 : 15_000)),
          2,
        );

  return {
    ecbtNetValueBrl,
    assetValuationBrl,
    valuationAvailable,
    valuationBasis,
    estimatedRemediationBrl,
    uncertaintyBandBrl,
    eisScore5,
    eisAxes,
    eisScore,
    ecbtIndex,
    exceedanceCount,
    alertCount,
    compliantCount,
  };
}

export function interpolateIdw3D(
  samples: ReadonlyArray<{ point: SpatialPoint3D; value: number }>,
  target: SpatialPoint3D,
  power = 2,
): number {
  if (samples.length === 0) {
    return 0;
  }

  const exponent = power > 0 ? power : 2;
  let exactSum = 0;
  let exactCount = 0;
  let weightedSum = 0;
  let weightTotal = 0;

  for (const sample of samples) {
    const dx = sample.point.x - target.x;
    const dy = sample.point.y - target.y;
    const dz = sample.point.z - target.z;
    const distance = Math.hypot(dx, dy, dz);

    if (distance < 1e-9) {
      exactSum += sample.value;
      exactCount += 1;
      continue;
    }

    const weight = 1 / distance ** exponent;
    weightedSum += weight * sample.value;
    weightTotal += weight;
  }

  if (exactCount > 0) {
    return exactSum / exactCount;
  }

  return weightTotal > 0 ? weightedSum / weightTotal : 0;
}

export function mannKendallTrend(series: readonly number[]): {
  s: number;
  z: number;
  direction: 'increasing' | 'decreasing' | 'stable';
} {
  const n = series.length;
  if (n < 2) {
    return { s: 0, z: 0, direction: 'stable' };
  }

  let s = 0;
  for (let i = 0; i < n - 1; i += 1) {
    const xi = series[i];
    if (xi === undefined) continue;
    for (let j = i + 1; j < n; j += 1) {
      const xj = series[j];
      if (xj === undefined) continue;
      const diff = xj - xi;
      if (diff > 1e-12) {
        s += 1;
      } else if (diff < -1e-12) {
        s -= 1;
      }
    }
  }

  const tieCounts = new Map<string, number>();
  for (const val of series) {
    const roundedKey = val.toPrecision(12);
    tieCounts.set(roundedKey, (tieCounts.get(roundedKey) ?? 0) + 1);
  }

  let tieCorrection = 0;
  for (const count of tieCounts.values()) {
    if (count > 1) {
      tieCorrection += count * (count - 1) * (2 * count + 5);
    }
  }

  const variance = (n * (n - 1) * (2 * n + 5) - tieCorrection) / 18;
  if (variance <= 0) {
    return { s, z: 0, direction: 'stable' };
  }

  const stdDev = Math.sqrt(variance);
  let rawZ = 0;
  if (s > 0) {
    rawZ = (s - 1) / stdDev;
  } else if (s < 0) {
    rawZ = (s + 1) / stdDev;
  }

  const z = roundTo(rawZ, 4);
  const criticalZ = 1.645; // Two-sided alpha = 0.10 (USEPA Unified Guidance groundwater plume trend threshold)
  let direction: 'increasing' | 'decreasing' | 'stable' = 'stable';
  if (z > criticalZ) {
    direction = 'increasing';
  } else if (z < -criticalZ) {
    direction = 'decreasing';
  }

  return { s, z, direction };
}
