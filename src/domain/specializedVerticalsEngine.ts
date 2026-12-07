// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-034).

/**
 * Specialized Environmental Verticals Engine (Clean-Room Core).
 *
 * Implements four audit-grade domain engines aligned with ISO 14021 first-party
 * environmental self-declarations and GAC traceability:
 * 1. Agro & Livestock Carbon MRV (`evaluateAgroLivestockMrv`)
 * 2. Forest Inventory & Biomass Allometry (`evaluateForestBiomassInventory`)
 * 3. Canonical Mining & Aggregates Operations (`evaluateMiningOperationsCanonical`)
 * 4. Evidence-Backed UN 17 SDGs Traceability (`evaluateUnSdgContribution`)
 */

// ---------------------------------------------------------------------------
// Shared Contracts, Constants & Deterministic Helpers
// ---------------------------------------------------------------------------

export type VerticalIssueSeverity = 'error' | 'warning' | 'info';

export interface VerticalDiagnostic {
  readonly code: string;
  readonly severity: VerticalIssueSeverity;
  readonly field?: string;
  readonly message: string;
}

export const CARBON_MOLECULAR_RATIO_CO2_PER_C = 44 / 12;
export const NITROUS_OXIDE_RATIO_N2O_PER_N = 44 / 28;
export const METHANE_ENERGY_CONTENT_MJ_PER_KG = 55.65;
export const DIESEL_THERMAL_EQUIVALENT_KWH_PER_LITER = 10.0;

export const IPCC_AR6_GWP100 = {
  ch4NonFossil: 27,
  ch4Fossil: 29.8,
  n2o: 273,
} as const;

function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  const scaled = value * factor;
  const adjusted = scaled + (scaled >= 0 ? Number.EPSILON : -Number.EPSILON);
  const rounded = Math.round(adjusted) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNonNegativeFinite(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0;
}

function isPositiveFinite(value: unknown): value is number {
  return isFiniteNumber(value) && value > 0;
}

// ---------------------------------------------------------------------------
// 1. Agropecuária e Carbono MRV (`evaluateAgroLivestockMrv`)
// ---------------------------------------------------------------------------

export const LIVESTOCK_CATEGORIES = [
  'dairy_cattle',
  'beef_cattle_pasture',
  'beef_cattle_feedlot',
  'buffalo',
  'sheep',
  'goat',
  'swine',
  'poultry',
] as const;

export type LivestockCategory = (typeof LIVESTOCK_CATEGORIES)[number];

export const MANURE_MANAGEMENT_SYSTEMS = [
  'pasture_range_paddock',
  'solid_storage',
  'liquid_slurry',
  'anaerobic_lagoon',
  'biodigester',
  'composting',
  'daily_spread',
] as const;

export type ManureManagementSystem = (typeof MANURE_MANAGEMENT_SYSTEMS)[number];

export const SOIL_MANAGEMENT_PRACTICES = [
  'integrated_crop_livestock_forest',
  'no_till_direct_seeding',
  'rotational_grazing_recovery',
  'agroforestry_silvopastoral',
  'degraded_pasture_conventional',
  'custom',
] as const;

export type SoilManagementPractice = (typeof SOIL_MANAGEMENT_PRACTICES)[number];

export type IpccTier = 'tier1' | 'tier2';

export interface LivestockDefaultFactor {
  readonly category: LivestockCategory;
  readonly entericCh4KgPerHeadYear: number;
  readonly manureCh4KgPerHeadYear: number;
  readonly nitrogenExcretionKgPerHeadYear: number;
  readonly referenceSource: string;
}

export const LIVESTOCK_CATEGORY_FACTORS: Readonly<
  Record<LivestockCategory, LivestockDefaultFactor>
> = {
  dairy_cattle: {
    category: 'dairy_cattle',
    entericCh4KgPerHeadYear: 72,
    manureCh4KgPerHeadYear: 2.0,
    nitrogenExcretionKgPerHeadYear: 70,
    referenceSource: 'IPCC 2006/2019 Vol.4 Ch.10 (Latin America Tier 1)',
  },
  beef_cattle_pasture: {
    category: 'beef_cattle_pasture',
    entericCh4KgPerHeadYear: 56,
    manureCh4KgPerHeadYear: 1.0,
    nitrogenExcretionKgPerHeadYear: 45,
    referenceSource: 'IPCC 2006/2019 Vol.4 Ch.10 (Latin America Tier 1)',
  },
  beef_cattle_feedlot: {
    category: 'beef_cattle_feedlot',
    entericCh4KgPerHeadYear: 48,
    manureCh4KgPerHeadYear: 3.5,
    nitrogenExcretionKgPerHeadYear: 60,
    referenceSource: 'IPCC 2006/2019 Vol.4 Ch.10 (Intensive Feedlot Tier 1)',
  },
  buffalo: {
    category: 'buffalo',
    entericCh4KgPerHeadYear: 55,
    manureCh4KgPerHeadYear: 2.0,
    nitrogenExcretionKgPerHeadYear: 50,
    referenceSource: 'IPCC 2006/2019 Vol.4 Ch.10 (Tier 1)',
  },
  sheep: {
    category: 'sheep',
    entericCh4KgPerHeadYear: 5.0,
    manureCh4KgPerHeadYear: 0.2,
    nitrogenExcretionKgPerHeadYear: 12,
    referenceSource: 'IPCC 2006/2019 Vol.4 Ch.10 (Tier 1)',
  },
  goat: {
    category: 'goat',
    entericCh4KgPerHeadYear: 5.0,
    manureCh4KgPerHeadYear: 0.22,
    nitrogenExcretionKgPerHeadYear: 12,
    referenceSource: 'IPCC 2006/2019 Vol.4 Ch.10 (Tier 1)',
  },
  swine: {
    category: 'swine',
    entericCh4KgPerHeadYear: 1.0,
    manureCh4KgPerHeadYear: 6.0,
    nitrogenExcretionKgPerHeadYear: 16,
    referenceSource: 'IPCC 2006/2019 Vol.4 Ch.10 (Warm Climate Tier 1)',
  },
  poultry: {
    category: 'poultry',
    entericCh4KgPerHeadYear: 0.0,
    manureCh4KgPerHeadYear: 0.02,
    nitrogenExcretionKgPerHeadYear: 0.6,
    referenceSource: 'IPCC 2006/2019 Vol.4 Ch.10 (Tier 1)',
  },
};

export interface ManureSystemN2oFactor {
  readonly system: ManureManagementSystem;
  readonly ef3DirectKgN2oNPerKgN: number;
  readonly fracGasMsVolatilization: number;
}

export const MANURE_SYSTEM_N2O_FACTORS: Readonly<
  Record<ManureManagementSystem, ManureSystemN2oFactor>
> = {
  pasture_range_paddock: {
    system: 'pasture_range_paddock',
    ef3DirectKgN2oNPerKgN: 0.02,
    fracGasMsVolatilization: 0.2,
  },
  solid_storage: {
    system: 'solid_storage',
    ef3DirectKgN2oNPerKgN: 0.005,
    fracGasMsVolatilization: 0.3,
  },
  liquid_slurry: {
    system: 'liquid_slurry',
    ef3DirectKgN2oNPerKgN: 0.005,
    fracGasMsVolatilization: 0.4,
  },
  anaerobic_lagoon: {
    system: 'anaerobic_lagoon',
    ef3DirectKgN2oNPerKgN: 0.0,
    fracGasMsVolatilization: 0.35,
  },
  biodigester: {
    system: 'biodigester',
    ef3DirectKgN2oNPerKgN: 0.0006,
    fracGasMsVolatilization: 0.05,
  },
  composting: {
    system: 'composting',
    ef3DirectKgN2oNPerKgN: 0.006,
    fracGasMsVolatilization: 0.25,
  },
  daily_spread: {
    system: 'daily_spread',
    ef3DirectKgN2oNPerKgN: 0.0,
    fracGasMsVolatilization: 0.07,
  },
};

export const SOIL_MANAGEMENT_DELTA_SOC_DEFAULTS: Readonly<
  Record<SoilManagementPractice, number>
> = {
  integrated_crop_livestock_forest: 3.5,
  no_till_direct_seeding: 1.6,
  rotational_grazing_recovery: 2.4,
  agroforestry_silvopastoral: 4.2,
  degraded_pasture_conventional: -1.1,
  custom: 0.0,
};

export interface LivestockHerdInput {
  readonly id: string;
  readonly category: LivestockCategory;
  readonly headCount: number;
  readonly tier: IpccTier;
  readonly entericCh4KgPerHeadYear?: number;
  readonly grossEnergyMjPerHeadDay?: number;
  readonly methaneConversionFactorYmPct?: number;
  readonly manureManagementSystem?: ManureManagementSystem;
  readonly manureCh4KgPerHeadYear?: number;
  readonly nitrogenExcretionKgPerHeadYear?: number;
  readonly manureDirectN2oEf3?: number;
}

export interface SoilFertilizationInput {
  readonly syntheticNitrogenKgN: number;
  readonly organicNitrogenKgN?: number;
  readonly cropResidueNitrogenKgN?: number;
  readonly directEf1?: number;
  readonly fracGasF?: number;
  readonly fracGasM?: number;
  readonly indirectEf4Volatilization?: number;
  readonly fracLeach?: number;
  readonly indirectEf5Leaching?: number;
}

export interface SoilCarbonParcelInput {
  readonly parcelId: string;
  readonly areaHa: number;
  readonly managementPractice: SoilManagementPractice;
  readonly deltaSocTco2ePerHaYear?: number;
  readonly baselineSocTonnesCPerHa?: number;
  readonly currentSocTonnesCPerHa?: number;
  readonly measurementIntervalYears?: number;
}

export interface AgroMrvGovernanceInput {
  readonly baselineEstablished: boolean;
  readonly regulatorySurplusConfirmed: boolean;
  readonly practiceChangeEvidenceId?: string;
  readonly permanenceHorizonYears: number;
  readonly minPermanenceYears?: number;
  readonly reversalBufferPct?: number;
  readonly leakagePct?: number;
  readonly monitoringProtocol?:
    | 'remote_sensing_plus_soil_cores'
    | 'soil_cores_only'
    | 'modeled_tier1';
}

export interface AgroLivestockMrvInput {
  readonly propertyId: string;
  readonly reportingYear: number;
  readonly herds: readonly LivestockHerdInput[];
  readonly soilFertilization?: SoilFertilizationInput;
  readonly soilCarbonParcels: readonly SoilCarbonParcelInput[];
  readonly mrvGovernance: AgroMrvGovernanceInput;
  readonly gwp100Ch4?: number;
  readonly gwp100N2o?: number;
}

export interface HerdEmissionBreakdown {
  readonly herdId: string;
  readonly category: LivestockCategory;
  readonly headCount: number;
  readonly appliedTier: IpccTier;
  readonly entericFactorKgCh4PerHeadYear: number;
  readonly entericCh4Kg: number;
  readonly entericCh4Tco2e: number;
  readonly manureSystem: ManureManagementSystem;
  readonly manureCh4Kg: number;
  readonly manureCh4Tco2e: number;
  readonly manureN2oKg: number;
  readonly manureN2oTco2e: number;
  readonly totalHerdTco2e: number;
}

export interface SoilCarbonParcelBreakdown {
  readonly parcelId: string;
  readonly areaHa: number;
  readonly managementPractice: SoilManagementPractice;
  readonly rateSource: 'declared_rate' | 'measured_soc' | 'practice_default';
  readonly deltaSocTco2ePerHaYear: number;
  readonly annualDeltaSocTco2e: number;
}

export interface AgroMrvIntegrityVerdict {
  readonly additionalityPassed: boolean;
  readonly permanencePassed: boolean;
  readonly mrvEligibleForRemovals: boolean;
  readonly permanenceHorizonYears: number;
  readonly minPermanenceYears: number;
  readonly reversalBufferPct: number;
  readonly leakagePct: number;
  readonly leakageDeductionTco2e: number;
  readonly reversalBufferWithheldTco2e: number;
  readonly uncreditedRemovalsTco2e: number;
  readonly creditedSoilRemovalsTco2e: number;
}

export interface AgroLivestockMrvResult {
  readonly valid: boolean;
  readonly propertyId: string;
  readonly reportingYear: number;
  readonly claimStandard: 'ISO-14021-Self-Declared';
  readonly gwp100Applied: {
    readonly ch4: number;
    readonly n2o: number;
  };
  readonly herdBreakdown: readonly HerdEmissionBreakdown[];
  readonly entericCh4Kg: number;
  readonly entericCh4Tco2e: number;
  readonly manureCh4Kg: number;
  readonly manureCh4Tco2e: number;
  readonly manureN2oKg: number;
  readonly manureN2oTco2e: number;
  readonly soilFertilizationDirectN2oKg: number;
  readonly soilFertilizationIndirectN2oKg: number;
  readonly soilFertilizationN2oTco2e: number;
  readonly soilParcelBreakdown: readonly SoilCarbonParcelBreakdown[];
  readonly totalManagedAreaHa: number;
  readonly grossSoilRemovalsTco2e: number;
  readonly soilCarbonLossEmissionsTco2e: number;
  readonly netDeltaSocTco2e: number;
  readonly weightedMeanDeltaSocTco2ePerHaYear: number;
  readonly mrvIntegrity: AgroMrvIntegrityVerdict;
  readonly totalGrossEmissionsTco2e: number;
  readonly creditedSoilRemovalsTco2e: number;
  readonly netCarbonBalanceTco2e: number;
  readonly netRemovalsSurplusTco2e: number;
  readonly emissionIntensityTco2ePerHa: number;
  readonly balanceClassification: 'net_sink' | 'carbon_neutral' | 'net_emitter';
  readonly diagnostics: readonly VerticalDiagnostic[];
}

export function computeIpccTier2EntericFactor(
  grossEnergyMjPerHeadDay: number,
  methaneConversionFactorYmPct: number,
): number {
  if (!isPositiveFinite(grossEnergyMjPerHeadDay) || !isNonNegativeFinite(methaneConversionFactorYmPct)) {
    return 0;
  }
  return (grossEnergyMjPerHeadDay * (methaneConversionFactorYmPct / 100) * 365) / METHANE_ENERGY_CONTENT_MJ_PER_KG;
}

export function evaluateAgroLivestockMrv(input: AgroLivestockMrvInput): AgroLivestockMrvResult {
  const diagnostics: VerticalDiagnostic[] = [];
  let valid = true;

  if (!input.propertyId.trim()) {
    valid = false;
    diagnostics.push({
      code: 'AGRO_MISSING_PROPERTY_ID',
      severity: 'error',
      field: 'propertyId',
      message: 'Property identifier is required for auditable MRV tracking.',
    });
  }

  const gwpCh4 = isPositiveFinite(input.gwp100Ch4)
    ? input.gwp100Ch4
    : IPCC_AR6_GWP100.ch4NonFossil;
  const gwpN2o = isPositiveFinite(input.gwp100N2o)
    ? input.gwp100N2o
    : IPCC_AR6_GWP100.n2o;

  const herdBreakdown: HerdEmissionBreakdown[] = [];
  let entericCh4KgSum = 0;
  let manureCh4KgSum = 0;
  let manureN2oKgSum = 0;

  for (const herd of input.herds) {
    if (!isNonNegativeFinite(herd.headCount)) {
      valid = false;
      diagnostics.push({
        code: 'AGRO_INVALID_HEAD_COUNT',
        severity: 'error',
        field: `herds.${herd.id}.headCount`,
        message: `Herd "${herd.id}" must have a finite non-negative headCount.`,
      });
      continue;
    }

    const defaults = LIVESTOCK_CATEGORY_FACTORS[herd.category];
    const manureSystem: ManureManagementSystem =
      herd.manureManagementSystem ?? 'pasture_range_paddock';
    const systemN2o = MANURE_SYSTEM_N2O_FACTORS[manureSystem];

    let appliedTier: IpccTier = herd.tier;
    let entericFactor = defaults.entericCh4KgPerHeadYear;

    if (herd.tier === 'tier2') {
      if (isNonNegativeFinite(herd.entericCh4KgPerHeadYear)) {
        entericFactor = herd.entericCh4KgPerHeadYear;
      } else if (
        isPositiveFinite(herd.grossEnergyMjPerHeadDay) &&
        isNonNegativeFinite(herd.methaneConversionFactorYmPct)
      ) {
        entericFactor = computeIpccTier2EntericFactor(
          herd.grossEnergyMjPerHeadDay,
          herd.methaneConversionFactorYmPct,
        );
      } else {
        appliedTier = 'tier1';
        diagnostics.push({
          code: 'AGRO_TIER2_FALLBACK_TO_TIER1',
          severity: 'warning',
          field: `herds.${herd.id}`,
          message: `Herd "${herd.id}" requested IPCC Tier 2 without enteric factor or GE/Ym parameters; applied Tier 1 default.`,
        });
      }
    } else if (isNonNegativeFinite(herd.entericCh4KgPerHeadYear)) {
      entericFactor = herd.entericCh4KgPerHeadYear;
    }

    const manureCh4Factor = isNonNegativeFinite(herd.manureCh4KgPerHeadYear)
      ? herd.manureCh4KgPerHeadYear
      : defaults.manureCh4KgPerHeadYear;
    const nExcretionPerHead = isNonNegativeFinite(herd.nitrogenExcretionKgPerHeadYear)
      ? herd.nitrogenExcretionKgPerHeadYear
      : defaults.nitrogenExcretionKgPerHeadYear;
    const ef3Direct = isNonNegativeFinite(herd.manureDirectN2oEf3)
      ? herd.manureDirectN2oEf3
      : systemN2o.ef3DirectKgN2oNPerKgN;

    const entericCh4Kg = herd.headCount * entericFactor;
    const manureCh4Kg = herd.headCount * manureCh4Factor;

    const totalExcretedNKg = herd.headCount * nExcretionPerHead;
    const directManureN2oNKg = totalExcretedNKg * ef3Direct;
    const indirectManureN2oNKg = totalExcretedNKg * systemN2o.fracGasMsVolatilization * 0.01;
    const manureN2oKg = (directManureN2oNKg + indirectManureN2oNKg) * NITROUS_OXIDE_RATIO_N2O_PER_N;

    const entericCh4Tco2e = (entericCh4Kg * gwpCh4) / 1000;
    const manureCh4Tco2e = (manureCh4Kg * gwpCh4) / 1000;
    const manureN2oTco2e = (manureN2oKg * gwpN2o) / 1000;

    entericCh4KgSum += entericCh4Kg;
    manureCh4KgSum += manureCh4Kg;
    manureN2oKgSum += manureN2oKg;

    herdBreakdown.push({
      herdId: herd.id,
      category: herd.category,
      headCount: herd.headCount,
      appliedTier,
      entericFactorKgCh4PerHeadYear: roundTo(entericFactor, 4),
      entericCh4Kg: roundTo(entericCh4Kg, 4),
      entericCh4Tco2e: roundTo(entericCh4Tco2e, 4),
      manureSystem,
      manureCh4Kg: roundTo(manureCh4Kg, 4),
      manureCh4Tco2e: roundTo(manureCh4Tco2e, 4),
      manureN2oKg: roundTo(manureN2oKg, 4),
      manureN2oTco2e: roundTo(manureN2oTco2e, 4),
      totalHerdTco2e: roundTo(entericCh4Tco2e + manureCh4Tco2e + manureN2oTco2e, 4),
    });
  }

  // Managed soil nitrogen fertilization N2O (IPCC Vol.4 Ch.11)
  let soilFertilizationDirectN2oKg = 0;
  let soilFertilizationIndirectN2oKg = 0;

  if (input.soilFertilization !== undefined) {
    const fert = input.soilFertilization;
    const syntheticN = isNonNegativeFinite(fert.syntheticNitrogenKgN)
      ? fert.syntheticNitrogenKgN
      : -1;
    const organicN =
      fert.organicNitrogenKgN === undefined
        ? 0
        : isNonNegativeFinite(fert.organicNitrogenKgN)
          ? fert.organicNitrogenKgN
          : -1;
    const cropResidueN =
      fert.cropResidueNitrogenKgN === undefined
        ? 0
        : isNonNegativeFinite(fert.cropResidueNitrogenKgN)
          ? fert.cropResidueNitrogenKgN
          : -1;

    if (syntheticN < 0 || organicN < 0 || cropResidueN < 0) {
      valid = false;
      diagnostics.push({
        code: 'AGRO_INVALID_FERTILIZER_NITROGEN',
        severity: 'error',
        field: 'soilFertilization',
        message: 'Soil fertilization nitrogen quantities must be finite non-negative values in kg N.',
      });
    } else {
      const ef1 = isNonNegativeFinite(fert.directEf1) ? fert.directEf1 : 0.01;
      const fracGasF = isNonNegativeFinite(fert.fracGasF) ? fert.fracGasF : 0.1;
      const fracGasM = isNonNegativeFinite(fert.fracGasM) ? fert.fracGasM : 0.2;
      const ef4 = isNonNegativeFinite(fert.indirectEf4Volatilization)
        ? fert.indirectEf4Volatilization
        : 0.01;
      const fracLeach = isNonNegativeFinite(fert.fracLeach) ? fert.fracLeach : 0.3;
      const ef5 = isNonNegativeFinite(fert.indirectEf5Leaching)
        ? fert.indirectEf5Leaching
        : 0.0075;

      const totalAppliedN = syntheticN + organicN + cropResidueN;
      const directN2oNKg = totalAppliedN * ef1;
      const volatilizationN2oNKg = (syntheticN * fracGasF + organicN * fracGasM) * ef4;
      const leachingN2oNKg = totalAppliedN * fracLeach * ef5;

      soilFertilizationDirectN2oKg = directN2oNKg * NITROUS_OXIDE_RATIO_N2O_PER_N;
      soilFertilizationIndirectN2oKg =
        (volatilizationN2oNKg + leachingN2oNKg) * NITROUS_OXIDE_RATIO_N2O_PER_N;
    }
  }

  const soilFertilizationN2oTco2eRaw =
    ((soilFertilizationDirectN2oKg + soilFertilizationIndirectN2oKg) * gwpN2o) / 1000;

  // Soil Organic Carbon balance (ΔSOC in tCO2e/ha/year)
  const soilParcelBreakdown: SoilCarbonParcelBreakdown[] = [];
  let totalManagedAreaHa = 0;
  let grossSoilRemovalsRaw = 0;
  let soilCarbonLossEmissionsRaw = 0;

  for (const parcel of input.soilCarbonParcels) {
    if (!isPositiveFinite(parcel.areaHa)) {
      valid = false;
      diagnostics.push({
        code: 'AGRO_INVALID_PARCEL_AREA',
        severity: 'error',
        field: `soilCarbonParcels.${parcel.parcelId}.areaHa`,
        message: `Soil carbon parcel "${parcel.parcelId}" requires a positive area in hectares.`,
      });
      continue;
    }

    let rateSource: 'declared_rate' | 'measured_soc' | 'practice_default';
    let rateTco2ePerHaYear: number;

    if (isFiniteNumber(parcel.deltaSocTco2ePerHaYear)) {
      rateSource = 'declared_rate';
      rateTco2ePerHaYear = parcel.deltaSocTco2ePerHaYear;
    } else if (
      isNonNegativeFinite(parcel.baselineSocTonnesCPerHa) &&
      isNonNegativeFinite(parcel.currentSocTonnesCPerHa) &&
      isPositiveFinite(parcel.measurementIntervalYears)
    ) {
      rateSource = 'measured_soc';
      const deltaCPerHaYear =
        (parcel.currentSocTonnesCPerHa - parcel.baselineSocTonnesCPerHa) /
        parcel.measurementIntervalYears;
      rateTco2ePerHaYear = deltaCPerHaYear * CARBON_MOLECULAR_RATIO_CO2_PER_C;
    } else {
      rateSource = 'practice_default';
      rateTco2ePerHaYear = SOIL_MANAGEMENT_DELTA_SOC_DEFAULTS[parcel.managementPractice];
    }

    const annualDeltaSoc = rateTco2ePerHaYear * parcel.areaHa;
    totalManagedAreaHa += parcel.areaHa;

    if (annualDeltaSoc >= 0) {
      grossSoilRemovalsRaw += annualDeltaSoc;
    } else {
      soilCarbonLossEmissionsRaw += Math.abs(annualDeltaSoc);
    }

    soilParcelBreakdown.push({
      parcelId: parcel.parcelId,
      areaHa: roundTo(parcel.areaHa, 4),
      managementPractice: parcel.managementPractice,
      rateSource,
      deltaSocTco2ePerHaYear: roundTo(rateTco2ePerHaYear, 4),
      annualDeltaSocTco2e: roundTo(annualDeltaSoc, 4),
    });
  }

  // MRV Governance: additionality, permanence, leakage & reversal buffer
  const gov = input.mrvGovernance;
  const minPermanenceYears = isPositiveFinite(gov.minPermanenceYears)
    ? gov.minPermanenceYears
    : 20;

  let reversalBufferPct =
    gov.reversalBufferPct === undefined ? 20 : gov.reversalBufferPct;
  if (!isFiniteNumber(reversalBufferPct) || reversalBufferPct < 0 || reversalBufferPct > 100) {
    valid = false;
    diagnostics.push({
      code: 'AGRO_INVALID_REVERSAL_BUFFER',
      severity: 'error',
      field: 'mrvGovernance.reversalBufferPct',
      message: 'Reversal buffer percentage must be between 0 and 100.',
    });
    reversalBufferPct = 20;
  } else if (reversalBufferPct < 10) {
    diagnostics.push({
      code: 'AGRO_LOW_REVERSAL_BUFFER',
      severity: 'warning',
      field: 'mrvGovernance.reversalBufferPct',
      message: `Reversal buffer (${reversalBufferPct}%) is below conservative 10% MRV threshold.`,
    });
  }

  let leakagePct = gov.leakagePct === undefined ? 0 : gov.leakagePct;
  if (!isFiniteNumber(leakagePct) || leakagePct < 0 || leakagePct > 100) {
    valid = false;
    diagnostics.push({
      code: 'AGRO_INVALID_LEAKAGE_PCT',
      severity: 'error',
      field: 'mrvGovernance.leakagePct',
      message: 'Leakage deduction percentage must be between 0 and 100.',
    });
    leakagePct = 0;
  }

  const permanenceHorizonYears = isNonNegativeFinite(gov.permanenceHorizonYears)
    ? gov.permanenceHorizonYears
    : 0;
  const hasEvidenceId =
    typeof gov.practiceChangeEvidenceId === 'string' &&
    gov.practiceChangeEvidenceId.trim().length > 0;
  const additionalityPassed =
    gov.baselineEstablished && gov.regulatorySurplusConfirmed && hasEvidenceId;
  const permanencePassed = permanenceHorizonYears >= minPermanenceYears;
  const mrvEligibleForRemovals = additionalityPassed && permanencePassed;

  if (!additionalityPassed && grossSoilRemovalsRaw > 0) {
    diagnostics.push({
      code: 'AGRO_ADDITIONALITY_NOT_VERIFIED',
      severity: 'warning',
      field: 'mrvGovernance',
      message:
        'Soil carbon removals cannot be credited without documented baseline, regulatory surplus, and practice-change evidence ID.',
    });
  }

  if (!permanencePassed && grossSoilRemovalsRaw > 0) {
    diagnostics.push({
      code: 'AGRO_PERMANENCE_BELOW_MINIMUM',
      severity: 'warning',
      field: 'mrvGovernance.permanenceHorizonYears',
      message: `Permanence commitment (${permanenceHorizonYears} yr) is below minimum (${minPermanenceYears} yr); removals held uncredited.`,
    });
  }

  let leakageDeductionRaw = 0;
  let reversalBufferWithheldRaw = 0;
  let creditedSoilRemovalsRaw = 0;
  let uncreditedRemovalsRaw = 0;

  if (mrvEligibleForRemovals) {
    leakageDeductionRaw = grossSoilRemovalsRaw * (leakagePct / 100);
    const postLeakageRemovals = Math.max(0, grossSoilRemovalsRaw - leakageDeductionRaw);
    reversalBufferWithheldRaw = postLeakageRemovals * (reversalBufferPct / 100);
    creditedSoilRemovalsRaw = postLeakageRemovals - reversalBufferWithheldRaw;
  } else {
    uncreditedRemovalsRaw = grossSoilRemovalsRaw;
  }

  const entericCh4Tco2eRaw = (entericCh4KgSum * gwpCh4) / 1000;
  const manureCh4Tco2eRaw = (manureCh4KgSum * gwpCh4) / 1000;
  const manureN2oTco2eRaw = (manureN2oKgSum * gwpN2o) / 1000;

  const totalGrossEmissionsRaw =
    entericCh4Tco2eRaw +
    manureCh4Tco2eRaw +
    manureN2oTco2eRaw +
    soilFertilizationN2oTco2eRaw +
    soilCarbonLossEmissionsRaw;

  const netCarbonBalanceRaw = totalGrossEmissionsRaw - creditedSoilRemovalsRaw;
  const netRemovalsSurplusRaw = Math.max(0, creditedSoilRemovalsRaw - totalGrossEmissionsRaw);
  const netDeltaSocRaw = grossSoilRemovalsRaw - soilCarbonLossEmissionsRaw;
  const weightedMeanDeltaSoc =
    totalManagedAreaHa > 0 ? netDeltaSocRaw / totalManagedAreaHa : 0;
  const emissionIntensityPerHa =
    totalManagedAreaHa > 0 ? totalGrossEmissionsRaw / totalManagedAreaHa : 0;

  let balanceClassification: 'net_sink' | 'carbon_neutral' | 'net_emitter';
  if (Math.abs(netCarbonBalanceRaw) < 1e-6) {
    balanceClassification = 'carbon_neutral';
  } else if (netCarbonBalanceRaw < 0) {
    balanceClassification = 'net_sink';
  } else {
    balanceClassification = 'net_emitter';
  }

  return {
    valid,
    propertyId: input.propertyId,
    reportingYear: input.reportingYear,
    claimStandard: 'ISO-14021-Self-Declared',
    gwp100Applied: {
      ch4: gwpCh4,
      n2o: gwpN2o,
    },
    herdBreakdown,
    entericCh4Kg: roundTo(entericCh4KgSum, 4),
    entericCh4Tco2e: roundTo(entericCh4Tco2eRaw, 4),
    manureCh4Kg: roundTo(manureCh4KgSum, 4),
    manureCh4Tco2e: roundTo(manureCh4Tco2eRaw, 4),
    manureN2oKg: roundTo(manureN2oKgSum, 4),
    manureN2oTco2e: roundTo(manureN2oTco2eRaw, 4),
    soilFertilizationDirectN2oKg: roundTo(soilFertilizationDirectN2oKg, 4),
    soilFertilizationIndirectN2oKg: roundTo(soilFertilizationIndirectN2oKg, 4),
    soilFertilizationN2oTco2e: roundTo(soilFertilizationN2oTco2eRaw, 4),
    soilParcelBreakdown,
    totalManagedAreaHa: roundTo(totalManagedAreaHa, 4),
    grossSoilRemovalsTco2e: roundTo(grossSoilRemovalsRaw, 4),
    soilCarbonLossEmissionsTco2e: roundTo(soilCarbonLossEmissionsRaw, 4),
    netDeltaSocTco2e: roundTo(netDeltaSocRaw, 4),
    weightedMeanDeltaSocTco2ePerHaYear: roundTo(weightedMeanDeltaSoc, 4),
    mrvIntegrity: {
      additionalityPassed,
      permanencePassed,
      mrvEligibleForRemovals,
      permanenceHorizonYears,
      minPermanenceYears,
      reversalBufferPct: roundTo(reversalBufferPct, 2),
      leakagePct: roundTo(leakagePct, 2),
      leakageDeductionTco2e: roundTo(leakageDeductionRaw, 4),
      reversalBufferWithheldTco2e: roundTo(reversalBufferWithheldRaw, 4),
      uncreditedRemovalsTco2e: roundTo(uncreditedRemovalsRaw, 4),
      creditedSoilRemovalsTco2e: roundTo(creditedSoilRemovalsRaw, 4),
    },
    totalGrossEmissionsTco2e: roundTo(totalGrossEmissionsRaw, 4),
    creditedSoilRemovalsTco2e: roundTo(creditedSoilRemovalsRaw, 4),
    netCarbonBalanceTco2e: roundTo(netCarbonBalanceRaw, 4),
    netRemovalsSurplusTco2e: roundTo(netRemovalsSurplusRaw, 4),
    emissionIntensityTco2ePerHa: roundTo(emissionIntensityPerHa, 4),
    balanceClassification,
    diagnostics,
  };
}

// ---------------------------------------------------------------------------
// 2. Inventário Florestal e Biomassa (`evaluateForestBiomassInventory`)
// ---------------------------------------------------------------------------

export const BRAZILIAN_BIOMES = [
  'amazonia',
  'cerrado_amazonia_legal',
  'campos_gerais_amazonia_legal',
  'cerrado',
  'mata_atlantica',
  'caatinga',
  'pampa',
  'pantanal',
] as const;

export type BrazilianBiome = (typeof BRAZILIAN_BIOMES)[number];

export const FOREST_BIOMASS_CARBON_FRACTION = 0.47;
export const DEFAULT_STEM_FORM_FACTOR = 0.7;
export const DEFAULT_COMMERCIAL_HEIGHT_RATIO = 0.65;

export interface BiomeForestNormativeProfile {
  readonly biome: BrazilianBiome;
  readonly labelPt: string;
  readonly legalReserveMinPct: number;
  readonly defaultRootToShootRatio: number;
  readonly legalBasis: string;
}

export const BIOME_FOREST_PROFILES: Readonly<
  Record<BrazilianBiome, BiomeForestNormativeProfile>
> = {
  amazonia: {
    biome: 'amazonia',
    labelPt: 'Amazônia (área de florestas na Amazônia Legal)',
    legalReserveMinPct: 80,
    defaultRootToShootRatio: 0.24,
    legalBasis: 'Lei 12.651/2012 Art. 12, I, "a" (80%)',
  },
  cerrado_amazonia_legal: {
    biome: 'cerrado_amazonia_legal',
    labelPt: 'Cerrado na Amazônia Legal',
    legalReserveMinPct: 35,
    defaultRootToShootRatio: 0.4,
    legalBasis: 'Lei 12.651/2012 Art. 12, I, "b" (35%)',
  },
  campos_gerais_amazonia_legal: {
    biome: 'campos_gerais_amazonia_legal',
    labelPt: 'Campos Gerais na Amazônia Legal',
    legalReserveMinPct: 20,
    defaultRootToShootRatio: 0.45,
    legalBasis: 'Lei 12.651/2012 Art. 12, I, "c" (20%)',
  },
  cerrado: {
    biome: 'cerrado',
    labelPt: 'Cerrado (demais regiões)',
    legalReserveMinPct: 20,
    defaultRootToShootRatio: 0.4,
    legalBasis: 'Lei 12.651/2012 Art. 12, II (20%)',
  },
  mata_atlantica: {
    biome: 'mata_atlantica',
    labelPt: 'Mata Atlântica',
    legalReserveMinPct: 20,
    defaultRootToShootRatio: 0.24,
    legalBasis: 'Lei 12.651/2012 Art. 12, II (20%)',
  },
  caatinga: {
    biome: 'caatinga',
    labelPt: 'Caatinga',
    legalReserveMinPct: 20,
    defaultRootToShootRatio: 0.56,
    legalBasis: 'Lei 12.651/2012 Art. 12, II (20%)',
  },
  pampa: {
    biome: 'pampa',
    labelPt: 'Pampa',
    legalReserveMinPct: 20,
    defaultRootToShootRatio: 0.45,
    legalBasis: 'Lei 12.651/2012 Art. 12, II (20%)',
  },
  pantanal: {
    biome: 'pantanal',
    labelPt: 'Pantanal',
    legalReserveMinPct: 20,
    defaultRootToShootRatio: 0.28,
    legalBasis: 'Lei 12.651/2012 Art. 12, II (20%)',
  },
};

export interface ForestTreeMeasurementInput {
  readonly treeId: string;
  readonly species?: string;
  readonly dbhCm: number;
  readonly heightM: number;
  readonly woodDensityGCm3: number;
  readonly commercialHeightM?: number;
  readonly formFactor?: number;
  readonly count?: number;
}

export interface ForestLegalComplianceInput {
  readonly biome: BrazilianBiome;
  readonly propertyTotalAreaHa: number;
  readonly declaredLegalReserveHa: number;
  readonly requiredAppAreaHa?: number;
  readonly conservedAppAreaHa?: number;
  readonly computeAppInsideLegalReserve?: boolean;
}

export interface ForestBiomassInventoryInput {
  readonly inventoryId: string;
  readonly sampledAreaHa: number;
  readonly totalForestAreaHa?: number;
  readonly trees: readonly ForestTreeMeasurementInput[];
  readonly legalCompliance: ForestLegalComplianceInput;
  readonly rootToShootRatio?: number;
  readonly carbonFraction?: number;
  readonly defaultFormFactor?: number;
  readonly defaultCommercialHeightRatio?: number;
}

export interface EvaluatedForestTree {
  readonly treeId: string;
  readonly species: string;
  readonly count: number;
  readonly dbhCm: number;
  readonly heightM: number;
  readonly woodDensityGCm3: number;
  readonly singleTreeAgbKg: number;
  readonly totalAgbKg: number;
  readonly totalBgbKg: number;
  readonly totalBiomassKg: number;
  readonly totalCarbonKg: number;
  readonly totalCo2eKg: number;
  readonly totalBasalAreaM2: number;
  readonly totalCommercialVolumeM3: number;
}

export interface ForestCodeComplianceResult {
  readonly biome: BrazilianBiome;
  readonly legalBasis: string;
  readonly propertyTotalAreaHa: number;
  readonly requiredLegalReservePct: number;
  readonly requiredLegalReserveHa: number;
  readonly declaredLegalReserveHa: number;
  readonly effectiveLegalReserveHa: number;
  readonly legalReserveActualPct: number;
  readonly legalReserveDeficitHa: number;
  readonly legalReserveSurplusHa: number;
  readonly legalReserveCompliant: boolean;
  readonly requiredAppAreaHa: number;
  readonly conservedAppAreaHa: number;
  readonly appDeficitHa: number;
  readonly appCompliant: boolean;
  readonly forestCodeCompliant: boolean;
}

export interface ForestBiomassInventoryResult {
  readonly valid: boolean;
  readonly inventoryId: string;
  readonly claimStandard: 'ISO-14021-Self-Declared';
  readonly allometricModel: 'Chave-2014-Eq4';
  readonly sampledAreaHa: number;
  readonly totalForestAreaHa: number;
  readonly appliedRootToShootRatio: number;
  readonly appliedCarbonFraction: number;
  readonly stemCountSampled: number;
  readonly stemDensityPerHa: number;
  readonly quadraticMeanDbhCm: number;
  readonly basalAreaM2PerHa: number;
  readonly commercialVolumeM3PerHa: number;
  readonly totalCommercialVolumeM3: number;
  readonly agbTonnesPerHa: number;
  readonly bgbTonnesPerHa: number;
  readonly totalBiomassTonnesPerHa: number;
  readonly carbonTonnesPerHa: number;
  readonly co2eTonnesPerHa: number;
  readonly totalCarbonTonnes: number;
  readonly totalCo2eTonnes: number;
  readonly treeBreakdown: readonly EvaluatedForestTree[];
  readonly legalCompliance: ForestCodeComplianceResult;
  readonly diagnostics: readonly VerticalDiagnostic[];
}

/**
 * Chave et al. (2014) Eq. 4 pantropical aboveground biomass allometry:
 * AGB (kg) = 0.0673 * (rho * D^2 * H)^0.976
 */
export function computeChave2014AgbKg(
  dbhCm: number,
  heightM: number,
  woodDensityGCm3: number,
): number {
  if (
    !isPositiveFinite(dbhCm) ||
    !isPositiveFinite(heightM) ||
    !isPositiveFinite(woodDensityGCm3)
  ) {
    return 0;
  }
  const compoundTerm = woodDensityGCm3 * dbhCm * dbhCm * heightM;
  return 0.0673 * Math.pow(compoundTerm, 0.976);
}

export function evaluateForestBiomassInventory(
  input: ForestBiomassInventoryInput,
): ForestBiomassInventoryResult {
  const diagnostics: VerticalDiagnostic[] = [];
  let valid = true;

  if (!input.inventoryId.trim()) {
    valid = false;
    diagnostics.push({
      code: 'FOREST_MISSING_INVENTORY_ID',
      severity: 'error',
      field: 'inventoryId',
      message: 'Inventory identifier is required.',
    });
  }

  const sampledAreaHa = isPositiveFinite(input.sampledAreaHa) ? input.sampledAreaHa : 0;
  if (sampledAreaHa <= 0) {
    valid = false;
    diagnostics.push({
      code: 'FOREST_INVALID_SAMPLED_AREA',
      severity: 'error',
      field: 'sampledAreaHa',
      message: 'Sampled plot area must be a positive value in hectares.',
    });
  }

  const totalForestAreaHa =
    input.totalForestAreaHa === undefined
      ? sampledAreaHa
      : isPositiveFinite(input.totalForestAreaHa)
        ? input.totalForestAreaHa
        : 0;

  if (input.totalForestAreaHa !== undefined && totalForestAreaHa <= 0) {
    valid = false;
    diagnostics.push({
      code: 'FOREST_INVALID_TOTAL_AREA',
      severity: 'error',
      field: 'totalForestAreaHa',
      message: 'Total forest stand area must be positive in hectares when provided.',
    });
  }

  const biomeProfile = BIOME_FOREST_PROFILES[input.legalCompliance.biome];
  const rootToShootRatio = isNonNegativeFinite(input.rootToShootRatio)
    ? input.rootToShootRatio
    : biomeProfile.defaultRootToShootRatio;
  const carbonFraction =
    isPositiveFinite(input.carbonFraction) && input.carbonFraction <= 1
      ? input.carbonFraction
      : FOREST_BIOMASS_CARBON_FRACTION;
  const defaultFormFactor =
    isPositiveFinite(input.defaultFormFactor) && input.defaultFormFactor <= 1.2
      ? input.defaultFormFactor
      : DEFAULT_STEM_FORM_FACTOR;
  const defaultCommercialHeightRatio =
    isPositiveFinite(input.defaultCommercialHeightRatio) &&
    input.defaultCommercialHeightRatio <= 1
      ? input.defaultCommercialHeightRatio
      : DEFAULT_COMMERCIAL_HEIGHT_RATIO;

  const treeBreakdown: EvaluatedForestTree[] = [];
  let stemCountSampled = 0;
  let sumAgbKg = 0;
  let sumBgbKg = 0;
  let sumBasalAreaM2 = 0;
  let sumCommercialVolumeM3 = 0;

  for (const tree of input.trees) {
    const count = tree.count === undefined ? 1 : tree.count;
    if (
      !isPositiveFinite(tree.dbhCm) ||
      !isPositiveFinite(tree.heightM) ||
      !isPositiveFinite(tree.woodDensityGCm3) ||
      !isPositiveFinite(count) ||
      !Number.isInteger(count)
    ) {
      valid = false;
      diagnostics.push({
        code: 'FOREST_INVALID_TREE_MEASUREMENT',
        severity: 'error',
        field: `trees.${tree.treeId}`,
        message: `Tree "${tree.treeId}" requires positive dbhCm, heightM, woodDensityGCm3, and integer count.`,
      });
      continue;
    }

    if (tree.woodDensityGCm3 < 0.1 || tree.woodDensityGCm3 > 1.4) {
      diagnostics.push({
        code: 'FOREST_UNUSUAL_WOOD_DENSITY',
        severity: 'warning',
        field: `trees.${tree.treeId}.woodDensityGCm3`,
        message: `Wood density (${tree.woodDensityGCm3} g/cm3) is outside typical botanical bounds [0.1, 1.4].`,
      });
    }

    const singleAgbKg = computeChave2014AgbKg(
      tree.dbhCm,
      tree.heightM,
      tree.woodDensityGCm3,
    );
    const totalAgbKg = singleAgbKg * count;
    const totalBgbKg = totalAgbKg * rootToShootRatio;
    const totalBiomassKg = totalAgbKg + totalBgbKg;
    const totalCarbonKg = totalBiomassKg * carbonFraction;
    const totalCo2eKg = totalCarbonKg * CARBON_MOLECULAR_RATIO_CO2_PER_C;

    const singleBasalAreaM2 = (Math.PI * tree.dbhCm * tree.dbhCm) / 40_000;
    const totalBasalAreaM2 = singleBasalAreaM2 * count;

    const commercialHeightM = isPositiveFinite(tree.commercialHeightM)
      ? Math.min(tree.commercialHeightM, tree.heightM)
      : tree.heightM * defaultCommercialHeightRatio;
    const formFactor = isPositiveFinite(tree.formFactor)
      ? tree.formFactor
      : defaultFormFactor;
    const totalCommercialVolumeM3 = totalBasalAreaM2 * commercialHeightM * formFactor;

    stemCountSampled += count;
    sumAgbKg += totalAgbKg;
    sumBgbKg += totalBgbKg;
    sumBasalAreaM2 += totalBasalAreaM2;
    sumCommercialVolumeM3 += totalCommercialVolumeM3;

    treeBreakdown.push({
      treeId: tree.treeId,
      species: tree.species?.trim() || 'undetermined',
      count,
      dbhCm: roundTo(tree.dbhCm, 3),
      heightM: roundTo(tree.heightM, 3),
      woodDensityGCm3: roundTo(tree.woodDensityGCm3, 4),
      singleTreeAgbKg: roundTo(singleAgbKg, 4),
      totalAgbKg: roundTo(totalAgbKg, 4),
      totalBgbKg: roundTo(totalBgbKg, 4),
      totalBiomassKg: roundTo(totalBiomassKg, 4),
      totalCarbonKg: roundTo(totalCarbonKg, 4),
      totalCo2eKg: roundTo(totalCo2eKg, 4),
      totalBasalAreaM2: roundTo(totalBasalAreaM2, 6),
      totalCommercialVolumeM3: roundTo(totalCommercialVolumeM3, 6),
    });
  }

  const agbTonnesPerHaRaw = sampledAreaHa > 0 ? sumAgbKg / 1000 / sampledAreaHa : 0;
  const bgbTonnesPerHaRaw = sampledAreaHa > 0 ? sumBgbKg / 1000 / sampledAreaHa : 0;
  const totalBiomassTonnesPerHaRaw = agbTonnesPerHaRaw + bgbTonnesPerHaRaw;
  const carbonTonnesPerHaRaw = totalBiomassTonnesPerHaRaw * carbonFraction;
  const co2eTonnesPerHaRaw = carbonTonnesPerHaRaw * CARBON_MOLECULAR_RATIO_CO2_PER_C;

  const basalAreaM2PerHaRaw = sampledAreaHa > 0 ? sumBasalAreaM2 / sampledAreaHa : 0;
  const commercialVolumeM3PerHaRaw =
    sampledAreaHa > 0 ? sumCommercialVolumeM3 / sampledAreaHa : 0;
  const stemDensityPerHaRaw = sampledAreaHa > 0 ? stemCountSampled / sampledAreaHa : 0;
  const quadraticMeanDbhCmRaw =
    stemCountSampled > 0
      ? Math.sqrt((40_000 * (sumBasalAreaM2 / stemCountSampled)) / Math.PI)
      : 0;

  // Código Florestal — Lei 12.651/2012 Legal Reserve & APP verification
  const lc = input.legalCompliance;
  const propertyTotalAreaHa = isPositiveFinite(lc.propertyTotalAreaHa)
    ? lc.propertyTotalAreaHa
    : 0;
  if (propertyTotalAreaHa <= 0) {
    valid = false;
    diagnostics.push({
      code: 'FOREST_INVALID_PROPERTY_AREA',
      severity: 'error',
      field: 'legalCompliance.propertyTotalAreaHa',
      message: 'Property total area must be positive in hectares.',
    });
  }

  const declaredLegalReserveHa = isNonNegativeFinite(lc.declaredLegalReserveHa)
    ? lc.declaredLegalReserveHa
    : 0;
  if (!isNonNegativeFinite(lc.declaredLegalReserveHa)) {
    valid = false;
    diagnostics.push({
      code: 'FOREST_INVALID_LEGAL_RESERVE_AREA',
      severity: 'error',
      field: 'legalCompliance.declaredLegalReserveHa',
      message: 'Declared Legal Reserve area must be finite and non-negative.',
    });
  }

  const requiredAppAreaHa = isNonNegativeFinite(lc.requiredAppAreaHa)
    ? lc.requiredAppAreaHa
    : 0;
  const conservedAppAreaHa = isNonNegativeFinite(lc.conservedAppAreaHa)
    ? lc.conservedAppAreaHa
    : 0;

  const requiredLegalReservePct = biomeProfile.legalReserveMinPct;
  const requiredLegalReserveHaRaw =
    propertyTotalAreaHa * (requiredLegalReservePct / 100);
  const appCreditedIntoRl =
    lc.computeAppInsideLegalReserve === true
      ? Math.min(conservedAppAreaHa, requiredAppAreaHa)
      : 0;
  const effectiveLegalReserveHaRaw = Math.min(
    propertyTotalAreaHa,
    declaredLegalReserveHa + appCreditedIntoRl,
  );
  const legalReserveActualPctRaw =
    propertyTotalAreaHa > 0
      ? (effectiveLegalReserveHaRaw / propertyTotalAreaHa) * 100
      : 0;

  const legalReserveDeficitHaRaw = Math.max(
    0,
    requiredLegalReserveHaRaw - effectiveLegalReserveHaRaw,
  );
  const legalReserveSurplusHaRaw = Math.max(
    0,
    effectiveLegalReserveHaRaw - requiredLegalReserveHaRaw,
  );
  const appDeficitHaRaw = Math.max(0, requiredAppAreaHa - conservedAppAreaHa);

  const legalReserveCompliant = legalReserveDeficitHaRaw <= 1e-6;
  const appCompliant = appDeficitHaRaw <= 1e-6;
  const forestCodeCompliant = legalReserveCompliant && appCompliant;

  if (!legalReserveCompliant) {
    diagnostics.push({
      code: 'FOREST_LEGAL_RESERVE_DEFICIT',
      severity: 'warning',
      field: 'legalCompliance.declaredLegalReserveHa',
      message: `Legal Reserve deficit of ${roundTo(legalReserveDeficitHaRaw, 2)} ha under ${biomeProfile.legalBasis}.`,
    });
  }

  if (!appCompliant) {
    diagnostics.push({
      code: 'FOREST_APP_DEFICIT',
      severity: 'warning',
      field: 'legalCompliance.conservedAppAreaHa',
      message: `Permanent Preservation Area (APP) deficit of ${roundTo(appDeficitHaRaw, 2)} ha under Lei 12.651/2012.`,
    });
  }

  return {
    valid,
    inventoryId: input.inventoryId,
    claimStandard: 'ISO-14021-Self-Declared',
    allometricModel: 'Chave-2014-Eq4',
    sampledAreaHa: roundTo(sampledAreaHa, 4),
    totalForestAreaHa: roundTo(totalForestAreaHa, 4),
    appliedRootToShootRatio: roundTo(rootToShootRatio, 4),
    appliedCarbonFraction: roundTo(carbonFraction, 4),
    stemCountSampled,
    stemDensityPerHa: roundTo(stemDensityPerHaRaw, 2),
    quadraticMeanDbhCm: roundTo(quadraticMeanDbhCmRaw, 3),
    basalAreaM2PerHa: roundTo(basalAreaM2PerHaRaw, 4),
    commercialVolumeM3PerHa: roundTo(commercialVolumeM3PerHaRaw, 4),
    totalCommercialVolumeM3: roundTo(commercialVolumeM3PerHaRaw * totalForestAreaHa, 4),
    agbTonnesPerHa: roundTo(agbTonnesPerHaRaw, 4),
    bgbTonnesPerHa: roundTo(bgbTonnesPerHaRaw, 4),
    totalBiomassTonnesPerHa: roundTo(totalBiomassTonnesPerHaRaw, 4),
    carbonTonnesPerHa: roundTo(carbonTonnesPerHaRaw, 4),
    co2eTonnesPerHa: roundTo(co2eTonnesPerHaRaw, 4),
    totalCarbonTonnes: roundTo(carbonTonnesPerHaRaw * totalForestAreaHa, 4),
    totalCo2eTonnes: roundTo(co2eTonnesPerHaRaw * totalForestAreaHa, 4),
    treeBreakdown,
    legalCompliance: {
      biome: lc.biome,
      legalBasis: biomeProfile.legalBasis,
      propertyTotalAreaHa: roundTo(propertyTotalAreaHa, 4),
      requiredLegalReservePct,
      requiredLegalReserveHa: roundTo(requiredLegalReserveHaRaw, 4),
      declaredLegalReserveHa: roundTo(declaredLegalReserveHa, 4),
      effectiveLegalReserveHa: roundTo(effectiveLegalReserveHaRaw, 4),
      legalReserveActualPct: roundTo(legalReserveActualPctRaw, 2),
      legalReserveDeficitHa: roundTo(legalReserveDeficitHaRaw, 4),
      legalReserveSurplusHa: roundTo(legalReserveSurplusHaRaw, 4),
      legalReserveCompliant,
      requiredAppAreaHa: roundTo(requiredAppAreaHa, 4),
      conservedAppAreaHa: roundTo(conservedAppAreaHa, 4),
      appDeficitHa: roundTo(appDeficitHaRaw, 4),
      appCompliant,
      forestCodeCompliant,
    },
    diagnostics,
  };
}

// ---------------------------------------------------------------------------
// 3. Mineração e Agregados Canônica (`evaluateMiningOperationsCanonical`)
// ---------------------------------------------------------------------------

export const MINING_COMMODITIES = [
  'iron_ore',
  'gold',
  'bauxite',
  'copper',
  'nickel',
  'lithium',
  'limestone',
  'aggregates_crushed_stone',
  'sand_gravel',
  'other',
] as const;

export type MiningCommodity = (typeof MINING_COMMODITIES)[number];

export const DEFAULT_CLOSURE_COST_BRL_PER_HA: Readonly<Record<MiningCommodity, number>> = {
  iron_ore: 165_000,
  gold: 240_000,
  bauxite: 140_000,
  copper: 210_000,
  nickel: 200_000,
  lithium: 185_000,
  limestone: 95_000,
  aggregates_crushed_stone: 85_000,
  sand_gravel: 70_000,
  other: 120_000,
};

export type AnmRiskLevel = 'low' | 'medium' | 'high';
export type AnmClassification = 'A' | 'B' | 'C' | 'D' | 'E';

export type MiningStructureType =
  | 'tailings_dam'
  | 'water_sediment_dam'
  | 'waste_pile'
  | 'filtered_tailings_stack';

export type DamConstructionMethod =
  | 'downstream'
  | 'centerline'
  | 'single_stage'
  | 'dry_stack_compacted'
  | 'upstream'
  | 'not_applicable';

export interface AnmCriScoreBreakdown {
  readonly technicalCharacteristics: number;
  readonly conservationState: number;
  readonly safetyPlan: number;
  readonly hasCriticalConservationDefect?: boolean;
}

export interface AnmDpaScoreBreakdown {
  readonly reservoirVolume: number;
  readonly downstreamPopulation: number;
  readonly environmentalImpact: number;
  readonly socioeconomicImpact: number;
}

export interface MiningContainmentStructureInput {
  readonly structureId: string;
  readonly name: string;
  readonly structureType: MiningStructureType;
  readonly constructionMethod?: DamConstructionMethod;
  readonly storedVolumeM3?: number;
  readonly heightM?: number;
  readonly criScores?: AnmCriScoreBreakdown;
  readonly dpaScores?: AnmDpaScoreBreakdown;
  readonly declaredCriLevel?: AnmRiskLevel;
  readonly declaredDpaLevel?: AnmRiskLevel;
}

export interface MiningOperationsCanonicalInput {
  readonly operationId: string;
  readonly commodity: MiningCommodity;
  readonly reportingPeriodDays?: number;
  readonly oreExtractedTonnes: number;
  readonly wasteRockExtractedTonnes: number;
  readonly concentrateProducedTonnes?: number;
  readonly tailingsGeneratedTonnes?: number;
  readonly waterWithdrawnM3: number;
  readonly waterRecirculatedM3?: number;
  readonly electricityConsumedKwh: number;
  readonly dieselConsumedLiters?: number;
  readonly disturbedAreaHa: number;
  readonly rehabilitatedAreaHa?: number;
  readonly closureUnitCostBrlPerHa?: number;
  readonly closureContingencyPct?: number;
  readonly existingFinancialGuaranteeBrl?: number;
  readonly structures: readonly MiningContainmentStructureInput[];
}

export interface EvaluatedMiningStructure {
  readonly structureId: string;
  readonly name: string;
  readonly structureType: MiningStructureType;
  readonly constructionMethod: DamConstructionMethod;
  readonly criTotalScore: number | null;
  readonly dpaTotalScore: number | null;
  readonly criLevel: AnmRiskLevel;
  readonly dpaLevel: AnmRiskLevel;
  readonly criElevatedByConservationDefect: boolean;
  readonly anmClass: AnmClassification;
  readonly normativeStandard: 'ANM-Res-95-2022';
  readonly paebmMandatory: boolean;
  readonly automatedMonitoringRequired: boolean;
  readonly upstreamDecharacterizationMandatory: boolean;
}

export interface MineClosureProvisionSummary {
  readonly disturbedAreaHa: number;
  readonly rehabilitatedAreaHa: number;
  readonly netPendingRehabilitationAreaHa: number;
  readonly unitCostBrlPerHa: number;
  readonly contingencyPct: number;
  readonly baseClosureProvisionBrl: number;
  readonly contingencyProvisionBrl: number;
  readonly totalClosureProvisionBrl: number;
  readonly closureProvisionPerPendingHaBrl: number;
  readonly existingFinancialGuaranteeBrl: number;
  readonly closureFundingGapBrl: number;
  readonly fundingCoveragePct: number;
}

export interface MiningOperationsCanonicalResult {
  readonly valid: boolean;
  readonly operationId: string;
  readonly commodity: MiningCommodity;
  readonly claimStandard: 'ISO-14021-Self-Declared';
  readonly oreExtractedTonnes: number;
  readonly wasteRockExtractedTonnes: number;
  readonly totalMinedMassTonnes: number;
  readonly strippingRatioRem: number | null;
  readonly tailingsGeneratedTonnes: number;
  readonly tailingsGenerationRatio: number;
  readonly concentrateProducedTonnes: number;
  readonly waterWithdrawnM3: number;
  readonly waterRecirculatedM3: number;
  readonly totalWaterUsedM3: number;
  readonly waterRecirculationPct: number;
  readonly specificWaterConsumptionM3PerTonne: number;
  readonly grossWaterIntensityM3PerTonne: number;
  readonly electricityConsumedKwh: number;
  readonly dieselEquivalentKwh: number;
  readonly totalEnergyKwh: number;
  readonly specificElectricityKwhPerTonne: number;
  readonly specificEnergyConsumptionKwhPerTonne: number;
  readonly closureProvision: MineClosureProvisionSummary;
  readonly structures: readonly EvaluatedMiningStructure[];
  readonly highestAnmClass: AnmClassification | null;
  readonly highPriorityStructureCount: number;
  readonly diagnostics: readonly VerticalDiagnostic[];
}

/**
 * ANM Resolução 95/2022 Anexo IV classification matrix (CRI x DPA -> Classes A..E).
 */
export const ANM_95_2022_MATRIX: Readonly<
  Record<AnmRiskLevel, Readonly<Record<AnmRiskLevel, AnmClassification>>>
> = {
  high: {
    high: 'A',
    medium: 'B',
    low: 'C',
  },
  medium: {
    high: 'B',
    medium: 'C',
    low: 'D',
  },
  low: {
    high: 'B',
    medium: 'C',
    low: 'E',
  },
};

const ANM_CLASS_SEVERITY_RANK: Readonly<Record<AnmClassification, number>> = {
  A: 5,
  B: 4,
  C: 3,
  D: 2,
  E: 1,
};

export function classifyAnmCriScore(
  totalScore: number,
  hasCriticalConservationDefect = false,
): AnmRiskLevel {
  if (hasCriticalConservationDefect || totalScore >= 65) return 'high';
  if (totalScore > 35) return 'medium';
  return 'low';
}

export function classifyAnmDpaScore(totalScore: number): AnmRiskLevel {
  if (totalScore >= 13) return 'high';
  if (totalScore > 7) return 'medium';
  return 'low';
}

export function classifyAnm95Matrix(
  criLevel: AnmRiskLevel,
  dpaLevel: AnmRiskLevel,
): AnmClassification {
  return ANM_95_2022_MATRIX[criLevel][dpaLevel];
}

export function evaluateMiningOperationsCanonical(
  input: MiningOperationsCanonicalInput,
): MiningOperationsCanonicalResult {
  const diagnostics: VerticalDiagnostic[] = [];
  let valid = true;

  if (!input.operationId.trim()) {
    valid = false;
    diagnostics.push({
      code: 'MINING_MISSING_OPERATION_ID',
      severity: 'error',
      field: 'operationId',
      message: 'Mining operation identifier is required.',
    });
  }

  const oreExtracted = isNonNegativeFinite(input.oreExtractedTonnes)
    ? input.oreExtractedTonnes
    : -1;
  const wasteRockExtracted = isNonNegativeFinite(input.wasteRockExtractedTonnes)
    ? input.wasteRockExtractedTonnes
    : -1;

  if (oreExtracted < 0 || wasteRockExtracted < 0) {
    valid = false;
    diagnostics.push({
      code: 'MINING_INVALID_EXTRACTION_MASS',
      severity: 'error',
      field: 'oreExtractedTonnes',
      message: 'Ore and waste rock extracted masses must be finite non-negative tonnes.',
    });
  }

  const safeOre = Math.max(0, oreExtracted);
  const safeWaste = Math.max(0, wasteRockExtracted);
  const totalMinedMass = safeOre + safeWaste;

  let strippingRatioRem: number | null = null;
  if (safeOre > 0) {
    strippingRatioRem = safeWaste / safeOre;
  } else {
    diagnostics.push({
      code: 'MINING_ZERO_ORE_EXTRACTED',
      severity: 'warning',
      field: 'oreExtractedTonnes',
      message: 'Zero ore mass extracted; stripping ratio (REM) and per-tonne intensities are undefined/zero.',
    });
  }

  let tailingsGenerated = 0;
  let concentrateProduced = 0;

  if (isNonNegativeFinite(input.tailingsGeneratedTonnes)) {
    tailingsGenerated = input.tailingsGeneratedTonnes;
    concentrateProduced = isNonNegativeFinite(input.concentrateProducedTonnes)
      ? input.concentrateProducedTonnes
      : Math.max(0, safeOre - tailingsGenerated);
  } else if (isNonNegativeFinite(input.concentrateProducedTonnes)) {
    concentrateProduced = input.concentrateProducedTonnes;
    tailingsGenerated = Math.max(0, safeOre - concentrateProduced);
  } else {
    concentrateProduced = safeOre;
    tailingsGenerated = 0;
  }

  if (tailingsGenerated > safeOre && safeOre > 0) {
    diagnostics.push({
      code: 'MINING_TAILINGS_EXCEED_ORE_MASS',
      severity: 'warning',
      field: 'tailingsGeneratedTonnes',
      message: 'Declared tailings mass exceeds extracted ore mass; verify metallurgical mass balance.',
    });
  }

  const tailingsGenerationRatio = safeOre > 0 ? tailingsGenerated / safeOre : 0;

  const waterWithdrawn = isNonNegativeFinite(input.waterWithdrawnM3)
    ? input.waterWithdrawnM3
    : -1;
  const waterRecirculated =
    input.waterRecirculatedM3 === undefined
      ? 0
      : isNonNegativeFinite(input.waterRecirculatedM3)
        ? input.waterRecirculatedM3
        : -1;

  if (waterWithdrawn < 0 || waterRecirculated < 0) {
    valid = false;
    diagnostics.push({
      code: 'MINING_INVALID_WATER_VOLUME',
      severity: 'error',
      field: 'waterWithdrawnM3',
      message: 'Water withdrawn and recirculated volumes must be finite non-negative m3.',
    });
  }

  const safeWaterWithdrawn = Math.max(0, waterWithdrawn);
  const safeWaterRecirculated = Math.max(0, waterRecirculated);
  const totalWaterUsed = safeWaterWithdrawn + safeWaterRecirculated;
  const waterRecirculationPct =
    totalWaterUsed > 0 ? (safeWaterRecirculated / totalWaterUsed) * 100 : 0;
  const specificWaterM3PerTonne = safeOre > 0 ? safeWaterWithdrawn / safeOre : 0;
  const grossWaterM3PerTonne = safeOre > 0 ? totalWaterUsed / safeOre : 0;

  const electricityKwh = isNonNegativeFinite(input.electricityConsumedKwh)
    ? input.electricityConsumedKwh
    : -1;
  const dieselLiters =
    input.dieselConsumedLiters === undefined
      ? 0
      : isNonNegativeFinite(input.dieselConsumedLiters)
        ? input.dieselConsumedLiters
        : -1;

  if (electricityKwh < 0 || dieselLiters < 0) {
    valid = false;
    diagnostics.push({
      code: 'MINING_INVALID_ENERGY_INPUT',
      severity: 'error',
      field: 'electricityConsumedKwh',
      message: 'Electricity (kWh) and diesel (L) consumption must be finite non-negative values.',
    });
  }

  const safeElectricityKwh = Math.max(0, electricityKwh);
  const dieselEquivalentKwh = Math.max(0, dieselLiters) * DIESEL_THERMAL_EQUIVALENT_KWH_PER_LITER;
  const totalEnergyKwh = safeElectricityKwh + dieselEquivalentKwh;
  const specificElectricityKwhPerTonne = safeOre > 0 ? safeElectricityKwh / safeOre : 0;
  const specificEnergyKwhPerTonne = safeOre > 0 ? totalEnergyKwh / safeOre : 0;

  // Mine Closure / PRAD financial provision (BRL/ha)
  const disturbedAreaHa = isNonNegativeFinite(input.disturbedAreaHa)
    ? input.disturbedAreaHa
    : -1;
  const rehabilitatedAreaHa =
    input.rehabilitatedAreaHa === undefined
      ? 0
      : isNonNegativeFinite(input.rehabilitatedAreaHa)
        ? input.rehabilitatedAreaHa
        : -1;

  if (disturbedAreaHa < 0 || rehabilitatedAreaHa < 0) {
    valid = false;
    diagnostics.push({
      code: 'MINING_INVALID_CLOSURE_AREA',
      severity: 'error',
      field: 'disturbedAreaHa',
      message: 'Disturbed and rehabilitated areas must be finite non-negative hectares.',
    });
  }

  const safeDisturbedHa = Math.max(0, disturbedAreaHa);
  const safeRehabilitatedHa = Math.min(safeDisturbedHa, Math.max(0, rehabilitatedAreaHa));
  const netPendingHa = Math.max(0, safeDisturbedHa - safeRehabilitatedHa);

  const unitCostBrlPerHa = isPositiveFinite(input.closureUnitCostBrlPerHa)
    ? input.closureUnitCostBrlPerHa
    : DEFAULT_CLOSURE_COST_BRL_PER_HA[input.commodity];
  const contingencyPct =
    input.closureContingencyPct === undefined
      ? 15
      : isNonNegativeFinite(input.closureContingencyPct)
        ? input.closureContingencyPct
        : 15;
  const existingGuaranteeBrl = isNonNegativeFinite(input.existingFinancialGuaranteeBrl)
    ? input.existingFinancialGuaranteeBrl
    : 0;

  const baseClosureProvisionBrl = netPendingHa * unitCostBrlPerHa;
  const contingencyProvisionBrl = baseClosureProvisionBrl * (contingencyPct / 100);
  const totalClosureProvisionBrl = baseClosureProvisionBrl + contingencyProvisionBrl;
  const closureProvisionPerPendingHaBrl =
    netPendingHa > 0 ? totalClosureProvisionBrl / netPendingHa : 0;
  const closureFundingGapBrl = Math.max(0, totalClosureProvisionBrl - existingGuaranteeBrl);
  const fundingCoveragePct =
    totalClosureProvisionBrl > 0
      ? Math.min(100, (existingGuaranteeBrl / totalClosureProvisionBrl) * 100)
      : 100;

  if (closureFundingGapBrl > 0) {
    diagnostics.push({
      code: 'MINING_CLOSURE_PROVISION_UNDERFUNDED',
      severity: 'warning',
      field: 'existingFinancialGuaranteeBrl',
      message: `PRAD/mine closure financial guarantee has a funding gap of BRL ${roundTo(closureFundingGapBrl, 2)}.`,
    });
  }

  // Containment structures CRI x DPA classification (ANM Res. 95/2022)
  const evaluatedStructures: EvaluatedMiningStructure[] = [];
  let highestAnmClass: AnmClassification | null = null;
  let highPriorityStructureCount = 0;

  for (const structure of input.structures) {
    const constructionMethod: DamConstructionMethod =
      structure.constructionMethod ?? 'not_applicable';

    let criTotalScore: number | null = null;
    let criLevel: AnmRiskLevel;
    let criElevatedByConservationDefect = false;

    if (structure.criScores !== undefined) {
      const { technicalCharacteristics, conservationState, safetyPlan, hasCriticalConservationDefect } =
        structure.criScores;
      if (
        !isNonNegativeFinite(technicalCharacteristics) ||
        !isNonNegativeFinite(conservationState) ||
        !isNonNegativeFinite(safetyPlan)
      ) {
        valid = false;
        diagnostics.push({
          code: 'MINING_INVALID_CRI_SCORES',
          severity: 'error',
          field: `structures.${structure.structureId}.criScores`,
          message: `Structure "${structure.structureId}" has invalid non-finite or negative CRI scores.`,
        });
        continue;
      }
      criTotalScore = technicalCharacteristics + conservationState + safetyPlan;
      const baseLevel = classifyAnmCriScore(criTotalScore, false);
      const defectTriggered = hasCriticalConservationDefect === true;
      criLevel = classifyAnmCriScore(criTotalScore, defectTriggered);
      criElevatedByConservationDefect = defectTriggered && baseLevel !== 'high';
    } else if (structure.declaredCriLevel !== undefined) {
      criLevel = structure.declaredCriLevel;
    } else {
      valid = false;
      diagnostics.push({
        code: 'MINING_MISSING_CRI_ASSESSMENT',
        severity: 'error',
        field: `structures.${structure.structureId}`,
        message: `Structure "${structure.structureId}" requires criScores or declaredCriLevel.`,
      });
      continue;
    }

    let dpaTotalScore: number | null = null;
    let dpaLevel: AnmRiskLevel;

    if (structure.dpaScores !== undefined) {
      const { reservoirVolume, downstreamPopulation, environmentalImpact, socioeconomicImpact } =
        structure.dpaScores;
      if (
        !isNonNegativeFinite(reservoirVolume) ||
        !isNonNegativeFinite(downstreamPopulation) ||
        !isNonNegativeFinite(environmentalImpact) ||
        !isNonNegativeFinite(socioeconomicImpact)
      ) {
        valid = false;
        diagnostics.push({
          code: 'MINING_INVALID_DPA_SCORES',
          severity: 'error',
          field: `structures.${structure.structureId}.dpaScores`,
          message: `Structure "${structure.structureId}" has invalid non-finite or negative DPA scores.`,
        });
        continue;
      }
      dpaTotalScore =
        reservoirVolume + downstreamPopulation + environmentalImpact + socioeconomicImpact;
      dpaLevel = classifyAnmDpaScore(dpaTotalScore);
    } else if (structure.declaredDpaLevel !== undefined) {
      dpaLevel = structure.declaredDpaLevel;
    } else {
      valid = false;
      diagnostics.push({
        code: 'MINING_MISSING_DPA_ASSESSMENT',
        severity: 'error',
        field: `structures.${structure.structureId}`,
        message: `Structure "${structure.structureId}" requires dpaScores or declaredDpaLevel.`,
      });
      continue;
    }

    const anmClass = classifyAnm95Matrix(criLevel, dpaLevel);
    const paebmMandatory = anmClass === 'A' || anmClass === 'B' || dpaLevel === 'high';
    const automatedMonitoringRequired = anmClass === 'A' || anmClass === 'B';
    const upstreamDecharacterizationMandatory =
      constructionMethod === 'upstream' &&
      (structure.structureType === 'tailings_dam' ||
        structure.structureType === 'water_sediment_dam');

    if (upstreamDecharacterizationMandatory) {
      diagnostics.push({
        code: 'MINING_UPSTREAM_DAM_PROHIBITED',
        severity: 'error',
        field: `structures.${structure.structureId}.constructionMethod`,
        message: `Upstream dam "${structure.name}" requires statutory decharacterization under Lei 14.066/2020 and ANM Res. 95/2022.`,
      });
    }

    if (anmClass === 'A' || anmClass === 'B') {
      highPriorityStructureCount += 1;
    }

    if (
      highestAnmClass === null ||
      ANM_CLASS_SEVERITY_RANK[anmClass] > ANM_CLASS_SEVERITY_RANK[highestAnmClass]
    ) {
      highestAnmClass = anmClass;
    }

    evaluatedStructures.push({
      structureId: structure.structureId,
      name: structure.name,
      structureType: structure.structureType,
      constructionMethod,
      criTotalScore: criTotalScore === null ? null : roundTo(criTotalScore, 2),
      dpaTotalScore: dpaTotalScore === null ? null : roundTo(dpaTotalScore, 2),
      criLevel,
      dpaLevel,
      criElevatedByConservationDefect,
      anmClass,
      normativeStandard: 'ANM-Res-95-2022',
      paebmMandatory,
      automatedMonitoringRequired,
      upstreamDecharacterizationMandatory,
    });
  }

  return {
    valid,
    operationId: input.operationId,
    commodity: input.commodity,
    claimStandard: 'ISO-14021-Self-Declared',
    oreExtractedTonnes: roundTo(safeOre, 3),
    wasteRockExtractedTonnes: roundTo(safeWaste, 3),
    totalMinedMassTonnes: roundTo(totalMinedMass, 3),
    strippingRatioRem: strippingRatioRem === null ? null : roundTo(strippingRatioRem, 4),
    tailingsGeneratedTonnes: roundTo(tailingsGenerated, 3),
    tailingsGenerationRatio: roundTo(tailingsGenerationRatio, 4),
    concentrateProducedTonnes: roundTo(concentrateProduced, 3),
    waterWithdrawnM3: roundTo(safeWaterWithdrawn, 3),
    waterRecirculatedM3: roundTo(safeWaterRecirculated, 3),
    totalWaterUsedM3: roundTo(totalWaterUsed, 3),
    waterRecirculationPct: roundTo(waterRecirculationPct, 2),
    specificWaterConsumptionM3PerTonne: roundTo(specificWaterM3PerTonne, 6),
    grossWaterIntensityM3PerTonne: roundTo(grossWaterM3PerTonne, 6),
    electricityConsumedKwh: roundTo(safeElectricityKwh, 3),
    dieselEquivalentKwh: roundTo(dieselEquivalentKwh, 3),
    totalEnergyKwh: roundTo(totalEnergyKwh, 3),
    specificElectricityKwhPerTonne: roundTo(specificElectricityKwhPerTonne, 6),
    specificEnergyConsumptionKwhPerTonne: roundTo(specificEnergyKwhPerTonne, 6),
    closureProvision: {
      disturbedAreaHa: roundTo(safeDisturbedHa, 4),
      rehabilitatedAreaHa: roundTo(safeRehabilitatedHa, 4),
      netPendingRehabilitationAreaHa: roundTo(netPendingHa, 4),
      unitCostBrlPerHa: roundTo(unitCostBrlPerHa, 2),
      contingencyPct: roundTo(contingencyPct, 2),
      baseClosureProvisionBrl: roundTo(baseClosureProvisionBrl, 2),
      contingencyProvisionBrl: roundTo(contingencyProvisionBrl, 2),
      totalClosureProvisionBrl: roundTo(totalClosureProvisionBrl, 2),
      closureProvisionPerPendingHaBrl: roundTo(closureProvisionPerPendingHaBrl, 2),
      existingFinancialGuaranteeBrl: roundTo(existingGuaranteeBrl, 2),
      closureFundingGapBrl: roundTo(closureFundingGapBrl, 2),
      fundingCoveragePct: roundTo(fundingCoveragePct, 2),
    },
    structures: evaluatedStructures,
    highestAnmClass,
    highPriorityStructureCount,
    diagnostics,
  };
}

// ---------------------------------------------------------------------------
// 4. Mapeamento Rastreado dos 17 ODS da ONU (`evaluateUnSdgContribution`)
// ---------------------------------------------------------------------------

export const UN_SDG_NUMBERS = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17,
] as const;

export type UnSdgNumber = (typeof UN_SDG_NUMBERS)[number];
export type SdgPillar = 'social' | 'environmental' | 'economic' | 'governance';

export interface UnSdgDescriptor {
  readonly sdgNumber: UnSdgNumber;
  readonly code: string;
  readonly titleEn: string;
  readonly titlePt: string;
  readonly pillar: SdgPillar;
  readonly representativeTargets: readonly string[];
}

export const UN_SDG_CATALOG: readonly UnSdgDescriptor[] = [
  {
    sdgNumber: 1,
    code: 'ODS-01',
    titleEn: 'No Poverty',
    titlePt: 'Erradicação da Pobreza',
    pillar: 'social',
    representativeTargets: ['1.1', '1.4', '1.5'],
  },
  {
    sdgNumber: 2,
    code: 'ODS-02',
    titleEn: 'Zero Hunger',
    titlePt: 'Fome Zero e Agricultura Sustentável',
    pillar: 'social',
    representativeTargets: ['2.3', '2.4', '2.5'],
  },
  {
    sdgNumber: 3,
    code: 'ODS-03',
    titleEn: 'Good Health and Well-Being',
    titlePt: 'Saúde e Bem-Estar',
    pillar: 'social',
    representativeTargets: ['3.9'],
  },
  {
    sdgNumber: 4,
    code: 'ODS-04',
    titleEn: 'Quality Education',
    titlePt: 'Educação de Qualidade',
    pillar: 'social',
    representativeTargets: ['4.4', '4.7'],
  },
  {
    sdgNumber: 5,
    code: 'ODS-05',
    titleEn: 'Gender Equality',
    titlePt: 'Igualdade de Gênero',
    pillar: 'social',
    representativeTargets: ['5.1', '5.5'],
  },
  {
    sdgNumber: 6,
    code: 'ODS-06',
    titleEn: 'Clean Water and Sanitation',
    titlePt: 'Água Potável e Saneamento',
    pillar: 'environmental',
    representativeTargets: ['6.3', '6.4', '6.6'],
  },
  {
    sdgNumber: 7,
    code: 'ODS-07',
    titleEn: 'Affordable and Clean Energy',
    titlePt: 'Energia Limpa e Acessível',
    pillar: 'economic',
    representativeTargets: ['7.2', '7.3'],
  },
  {
    sdgNumber: 8,
    code: 'ODS-08',
    titleEn: 'Decent Work and Economic Growth',
    titlePt: 'Trabalho Decente e Crescimento Econômico',
    pillar: 'economic',
    representativeTargets: ['8.4', '8.8'],
  },
  {
    sdgNumber: 9,
    code: 'ODS-09',
    titleEn: 'Industry, Innovation and Infrastructure',
    titlePt: 'Indústria, Inovação e Infraestrutura',
    pillar: 'economic',
    representativeTargets: ['9.4', '9.5'],
  },
  {
    sdgNumber: 10,
    code: 'ODS-10',
    titleEn: 'Reduced Inequalities',
    titlePt: 'Redução das Desigualdades',
    pillar: 'social',
    representativeTargets: ['10.2', '10.3'],
  },
  {
    sdgNumber: 11,
    code: 'ODS-11',
    titleEn: 'Sustainable Cities and Communities',
    titlePt: 'Cidades e Comunidades Sustentáveis',
    pillar: 'social',
    representativeTargets: ['11.6', '11.b'],
  },
  {
    sdgNumber: 12,
    code: 'ODS-12',
    titleEn: 'Responsible Consumption and Production',
    titlePt: 'Consumo e Produção Responsáveis',
    pillar: 'economic',
    representativeTargets: ['12.2', '12.4', '12.5', '12.6'],
  },
  {
    sdgNumber: 13,
    code: 'ODS-13',
    titleEn: 'Climate Action',
    titlePt: 'Ação Contra a Mudança Global do Clima',
    pillar: 'environmental',
    representativeTargets: ['13.1', '13.2', '13.3'],
  },
  {
    sdgNumber: 14,
    code: 'ODS-14',
    titleEn: 'Life Below Water',
    titlePt: 'Vida na Água',
    pillar: 'environmental',
    representativeTargets: ['14.1', '14.2'],
  },
  {
    sdgNumber: 15,
    code: 'ODS-15',
    titleEn: 'Life on Land',
    titlePt: 'Vida Terrestre',
    pillar: 'environmental',
    representativeTargets: ['15.1', '15.2', '15.3', '15.5'],
  },
  {
    sdgNumber: 16,
    code: 'ODS-16',
    titleEn: 'Peace, Justice and Strong Institutions',
    titlePt: 'Paz, Justiça e Instituições Eficazes',
    pillar: 'governance',
    representativeTargets: ['16.6', '16.7', '16.10'],
  },
  {
    sdgNumber: 17,
    code: 'ODS-17',
    titleEn: 'Partnerships for the Goals',
    titlePt: 'Parcerias e Meios de Implementação',
    pillar: 'governance',
    representativeTargets: ['17.16', '17.17', '17.18'],
  },
];

export type SdgEvidenceSourceType =
  | 'analytical_lab_report'
  | 'mrv_carbon_ledger'
  | 'forest_inventory_car'
  | 'mining_anm_inspection'
  | 'meter_telemetry'
  | 'regulatory_filing'
  | 'peer_reviewed_study';

export type SdgVerticalOrigin =
  | 'agro_carbon_mrv'
  | 'forest_biomass'
  | 'mining_aggregates'
  | 'gac_remediation'
  | 'cross_cutting';

export interface UnSdgEvidenceLink {
  readonly evidenceId: string;
  readonly sourceType: SdgEvidenceSourceType;
  readonly metricName: string;
  readonly metricValue: number;
  readonly metricUnit: string;
  readonly measuredAtIso?: string;
  readonly artifactHash?: string;
}

export interface UnSdgContributionClaimInput {
  readonly claimId: string;
  readonly sdgNumber: number;
  readonly targetCode?: string;
  readonly verticalOrigin?: SdgVerticalOrigin;
  readonly description: string;
  readonly direction?: 'positive_contribution' | 'mitigation_of_negative_impact';
  readonly evidence: readonly UnSdgEvidenceLink[];
}

export interface UnSdgEvaluationInput {
  readonly projectId: string;
  readonly claims: readonly UnSdgContributionClaimInput[];
  readonly minEvidencePerClaim?: number;
}

export type SdgRejectionCode =
  | 'SDG_INVALID_GOAL_NUMBER'
  | 'SDG_EMPTY_DESCRIPTION'
  | 'SDG_MISSING_EVIDENCE'
  | 'SDG_INVALID_EVIDENCE_ENTRY'
  | 'SDG_INSUFFICIENT_EVIDENCE_COUNT';

export interface EvaluatedSdgClaim {
  readonly claimId: string;
  readonly sdgNumber: number;
  readonly targetCode: string | null;
  readonly verticalOrigin: SdgVerticalOrigin;
  readonly description: string;
  readonly direction: 'positive_contribution' | 'mitigation_of_negative_impact';
  readonly accepted: boolean;
  readonly validEvidenceCount: number;
  readonly rejectedEvidenceCount: number;
  readonly rejectionCodes: readonly SdgRejectionCode[];
  readonly validEvidence: readonly UnSdgEvidenceLink[];
}

export type SdgAdherenceStatus = 'evidenced' | 'rejected_only' | 'unaddressed';

export interface SdgAdherenceEntry {
  readonly sdgNumber: UnSdgNumber;
  readonly code: string;
  readonly titlePt: string;
  readonly titleEn: string;
  readonly pillar: SdgPillar;
  readonly status: SdgAdherenceStatus;
  readonly acceptedClaimCount: number;
  readonly rejectedClaimCount: number;
  readonly evidenceCount: number;
  readonly metricsSummary: readonly string[];
}

export interface SdgPillarCoverage {
  readonly covered: number;
  readonly total: number;
  readonly coveragePct: number;
}

export interface UnSdgEvaluationResult {
  readonly projectId: string;
  readonly claimStandard: 'ISO-14021-Self-Declared';
  readonly totalSdgsInCatalog: 17;
  readonly coveredSdgCount: number;
  readonly coveragePct: number;
  readonly coveredSdgNumbers: readonly UnSdgNumber[];
  readonly uncoveredSdgNumbers: readonly UnSdgNumber[];
  readonly acceptedClaimCount: number;
  readonly rejectedClaimCount: number;
  readonly acceptedClaims: readonly EvaluatedSdgClaim[];
  readonly rejectedClaims: readonly EvaluatedSdgClaim[];
  readonly adherenceBySdg: Readonly<Record<UnSdgNumber, SdgAdherenceEntry>>;
  readonly pillarCoverage: Readonly<Record<SdgPillar, SdgPillarCoverage>>;
  readonly diagnostics: readonly VerticalDiagnostic[];
}

function isValidSdgNumber(value: number): value is UnSdgNumber {
  return Number.isInteger(value) && value >= 1 && value <= 17;
}

function isValidEvidenceLink(link: UnSdgEvidenceLink): boolean {
  return (
    typeof link.evidenceId === 'string' &&
    link.evidenceId.trim().length > 0 &&
    typeof link.metricName === 'string' &&
    link.metricName.trim().length > 0 &&
    typeof link.metricUnit === 'string' &&
    link.metricUnit.trim().length > 0 &&
    isFiniteNumber(link.metricValue)
  );
}

export function evaluateUnSdgContribution(
  input: UnSdgEvaluationInput,
): UnSdgEvaluationResult {
  const diagnostics: VerticalDiagnostic[] = [];
  const minEvidencePerClaim =
    isPositiveFinite(input.minEvidencePerClaim) && Number.isInteger(input.minEvidencePerClaim)
      ? input.minEvidencePerClaim
      : 1;

  const acceptedClaims: EvaluatedSdgClaim[] = [];
  const rejectedClaims: EvaluatedSdgClaim[] = [];

  const acceptedByGoal = new Map<UnSdgNumber, EvaluatedSdgClaim[]>();
  const rejectedByGoal = new Map<UnSdgNumber, EvaluatedSdgClaim[]>();

  for (const num of UN_SDG_NUMBERS) {
    acceptedByGoal.set(num, []);
    rejectedByGoal.set(num, []);
  }

  for (const claim of input.claims) {
    const rejectionCodes: SdgRejectionCode[] = [];
    const validEvidence: UnSdgEvidenceLink[] = [];
    let rejectedEvidenceCount = 0;

    if (!isValidSdgNumber(claim.sdgNumber)) {
      rejectionCodes.push('SDG_INVALID_GOAL_NUMBER');
    }

    if (typeof claim.description !== 'string' || claim.description.trim().length < 5) {
      rejectionCodes.push('SDG_EMPTY_DESCRIPTION');
    }

    if (!Array.isArray(claim.evidence) || claim.evidence.length === 0) {
      rejectionCodes.push('SDG_MISSING_EVIDENCE');
    } else {
      for (const link of claim.evidence) {
        if (isValidEvidenceLink(link)) {
          validEvidence.push(link);
        } else {
          rejectedEvidenceCount += 1;
        }
      }

      if (rejectedEvidenceCount > 0) {
        rejectionCodes.push('SDG_INVALID_EVIDENCE_ENTRY');
      }

      if (validEvidence.length < minEvidencePerClaim) {
        rejectionCodes.push('SDG_INSUFFICIENT_EVIDENCE_COUNT');
      }
    }

    const accepted = rejectionCodes.length === 0;
    const evaluated: EvaluatedSdgClaim = {
      claimId: claim.claimId,
      sdgNumber: claim.sdgNumber,
      targetCode: claim.targetCode?.trim() || null,
      verticalOrigin: claim.verticalOrigin ?? 'cross_cutting',
      description: claim.description,
      direction: claim.direction ?? 'positive_contribution',
      accepted,
      validEvidenceCount: validEvidence.length,
      rejectedEvidenceCount,
      rejectionCodes,
      validEvidence,
    };

    if (accepted && isValidSdgNumber(claim.sdgNumber)) {
      acceptedClaims.push(evaluated);
      const bucket = acceptedByGoal.get(claim.sdgNumber);
      if (bucket !== undefined) {
        bucket.push(evaluated);
      }
    } else {
      rejectedClaims.push(evaluated);
      if (isValidSdgNumber(claim.sdgNumber)) {
        const bucket = rejectedByGoal.get(claim.sdgNumber);
        if (bucket !== undefined) {
          bucket.push(evaluated);
        }
      }
      diagnostics.push({
        code: rejectionCodes[0] ?? 'SDG_MISSING_EVIDENCE',
        severity: 'warning',
        field: `claims.${claim.claimId}`,
        message: `SDG claim "${claim.claimId}" (ODS ${claim.sdgNumber}) rejected: ${rejectionCodes.join(', ')}.`,
      });
    }
  }

  const adherenceMutable: Partial<Record<UnSdgNumber, SdgAdherenceEntry>> = {};
  const coveredSdgNumbers: UnSdgNumber[] = [];
  const uncoveredSdgNumbers: UnSdgNumber[] = [];

  const pillarTotals: Record<SdgPillar, { covered: number; total: number }> = {
    social: { covered: 0, total: 0 },
    environmental: { covered: 0, total: 0 },
    economic: { covered: 0, total: 0 },
    governance: { covered: 0, total: 0 },
  };

  for (const descriptor of UN_SDG_CATALOG) {
    const goalNum = descriptor.sdgNumber;
    const acceptedForGoal = acceptedByGoal.get(goalNum) ?? [];
    const rejectedForGoal = rejectedByGoal.get(goalNum) ?? [];

    let evidenceCount = 0;
    const metricsSummary: string[] = [];
    for (const ac of acceptedForGoal) {
      evidenceCount += ac.validEvidenceCount;
      for (const ev of ac.validEvidence) {
        metricsSummary.push(`${ev.metricName}=${ev.metricValue} ${ev.metricUnit}`);
      }
    }

    let status: SdgAdherenceStatus;
    if (acceptedForGoal.length > 0) {
      status = 'evidenced';
      coveredSdgNumbers.push(goalNum);
      pillarTotals[descriptor.pillar].covered += 1;
    } else if (rejectedForGoal.length > 0) {
      status = 'rejected_only';
      uncoveredSdgNumbers.push(goalNum);
    } else {
      status = 'unaddressed';
      uncoveredSdgNumbers.push(goalNum);
    }

    pillarTotals[descriptor.pillar].total += 1;

    adherenceMutable[goalNum] = {
      sdgNumber: goalNum,
      code: descriptor.code,
      titlePt: descriptor.titlePt,
      titleEn: descriptor.titleEn,
      pillar: descriptor.pillar,
      status,
      acceptedClaimCount: acceptedForGoal.length,
      rejectedClaimCount: rejectedForGoal.length,
      evidenceCount,
      metricsSummary,
    };
  }

  const adherenceBySdg = adherenceMutable as Readonly<
    Record<UnSdgNumber, SdgAdherenceEntry>
  >;

  const pillarCoverage: Record<SdgPillar, SdgPillarCoverage> = {
    social: {
      covered: pillarTotals.social.covered,
      total: pillarTotals.social.total,
      coveragePct: roundTo(
        pillarTotals.social.total > 0
          ? (pillarTotals.social.covered / pillarTotals.social.total) * 100
          : 0,
        2,
      ),
    },
    environmental: {
      covered: pillarTotals.environmental.covered,
      total: pillarTotals.environmental.total,
      coveragePct: roundTo(
        pillarTotals.environmental.total > 0
          ? (pillarTotals.environmental.covered / pillarTotals.environmental.total) * 100
          : 0,
        2,
      ),
    },
    economic: {
      covered: pillarTotals.economic.covered,
      total: pillarTotals.economic.total,
      coveragePct: roundTo(
        pillarTotals.economic.total > 0
          ? (pillarTotals.economic.covered / pillarTotals.economic.total) * 100
          : 0,
        2,
      ),
    },
    governance: {
      covered: pillarTotals.governance.covered,
      total: pillarTotals.governance.total,
      coveragePct: roundTo(
        pillarTotals.governance.total > 0
          ? (pillarTotals.governance.covered / pillarTotals.governance.total) * 100
          : 0,
        2,
      ),
    },
  };

  const coveredSdgCount = coveredSdgNumbers.length;
  const coveragePct = roundTo((coveredSdgCount / UN_SDG_CATALOG.length) * 100, 2);

  return {
    projectId: input.projectId,
    claimStandard: 'ISO-14021-Self-Declared',
    totalSdgsInCatalog: 17,
    coveredSdgCount,
    coveragePct,
    coveredSdgNumbers,
    uncoveredSdgNumbers,
    acceptedClaimCount: acceptedClaims.length,
    rejectedClaimCount: rejectedClaims.length,
    acceptedClaims,
    rejectedClaims,
    adherenceBySdg,
    pillarCoverage,
    diagnostics,
  };
}

// ---------------------------------------------------------------------------
// 5. Cross-Vertical Evidence Integration Bridge
// ---------------------------------------------------------------------------

export interface VerticalSdgBridgeInput {
  readonly agroResult?: AgroLivestockMrvResult;
  readonly forestResult?: ForestBiomassInventoryResult;
  readonly miningResult?: MiningOperationsCanonicalResult;
}

/**
 * Generates traceable, evidence-backed UN SDG contribution claims directly from
 * verified outputs of the specialized environmental verticals.
 */
export function deriveEvidenceBackedSdgClaimsFromVerticals(
  input: VerticalSdgBridgeInput,
): readonly UnSdgContributionClaimInput[] {
  const claims: UnSdgContributionClaimInput[] = [];

  if (
    input.agroResult !== undefined &&
    input.agroResult.valid &&
    input.agroResult.creditedSoilRemovalsTco2e > 0
  ) {
    const agro = input.agroResult;
    claims.push({
      claimId: `agro-ods13-${agro.propertyId}`,
      sdgNumber: 13,
      targetCode: '13.2',
      verticalOrigin: 'agro_carbon_mrv',
      description: `Verified soil carbon removals with ${agro.mrvIntegrity.reversalBufferPct}% reversal buffer under ISO 14021 self-declaration.`,
      direction: 'positive_contribution',
      evidence: [
        {
          evidenceId: `mrv-ledger-${agro.propertyId}-${agro.reportingYear}`,
          sourceType: 'mrv_carbon_ledger',
          metricName: 'creditedSoilRemovalsTco2e',
          metricValue: agro.creditedSoilRemovalsTco2e,
          metricUnit: 'tCO2e/yr',
        },
        {
          evidenceId: `mrv-balance-${agro.propertyId}-${agro.reportingYear}`,
          sourceType: 'mrv_carbon_ledger',
          metricName: 'netCarbonBalanceTco2e',
          metricValue: agro.netCarbonBalanceTco2e,
          metricUnit: 'tCO2e/yr',
        },
      ],
    });

    if (agro.weightedMeanDeltaSocTco2ePerHaYear > 0) {
      claims.push({
        claimId: `agro-ods02-${agro.propertyId}`,
        sdgNumber: 2,
        targetCode: '2.4',
        verticalOrigin: 'agro_carbon_mrv',
        description: 'Regenerative soil organic carbon accrual supporting resilient agricultural systems.',
        direction: 'positive_contribution',
        evidence: [
          {
            evidenceId: `mrv-soc-${agro.propertyId}-${agro.reportingYear}`,
            sourceType: 'mrv_carbon_ledger',
            metricName: 'weightedMeanDeltaSocTco2ePerHaYear',
            metricValue: agro.weightedMeanDeltaSocTco2ePerHaYear,
            metricUnit: 'tCO2e/ha/yr',
          },
        ],
      });
    }
  }

  if (
    input.forestResult !== undefined &&
    input.forestResult.valid &&
    input.forestResult.legalCompliance.forestCodeCompliant
  ) {
    const forest = input.forestResult;
    claims.push({
      claimId: `forest-ods15-${forest.inventoryId}`,
      sdgNumber: 15,
      targetCode: '15.1',
      verticalOrigin: 'forest_biomass',
      description: `Compliant Legal Reserve and APP conservation under ${forest.legalCompliance.legalBasis}.`,
      direction: 'positive_contribution',
      evidence: [
        {
          evidenceId: `car-inventory-${forest.inventoryId}`,
          sourceType: 'forest_inventory_car',
          metricName: 'legalReserveActualPct',
          metricValue: forest.legalCompliance.legalReserveActualPct,
          metricUnit: '%',
        },
        {
          evidenceId: `biomass-stock-${forest.inventoryId}`,
          sourceType: 'forest_inventory_car',
          metricName: 'totalCo2eTonnes',
          metricValue: forest.totalCo2eTonnes,
          metricUnit: 'tCO2e',
        },
      ],
    });
  }

  if (input.miningResult !== undefined && input.miningResult.valid) {
    const mining = input.miningResult;
    if (mining.waterRecirculationPct >= 50) {
      claims.push({
        claimId: `mining-ods06-${mining.operationId}`,
        sdgNumber: 6,
        targetCode: '6.4',
        verticalOrigin: 'mining_aggregates',
        description: 'Industrial closed-loop water recirculation reducing freshwater withdrawal intensity.',
        direction: 'mitigation_of_negative_impact',
        evidence: [
          {
            evidenceId: `water-meter-${mining.operationId}`,
            sourceType: 'meter_telemetry',
            metricName: 'waterRecirculationPct',
            metricValue: mining.waterRecirculationPct,
            metricUnit: '%',
          },
          {
            evidenceId: `water-intensity-${mining.operationId}`,
            sourceType: 'meter_telemetry',
            metricName: 'specificWaterConsumptionM3PerTonne',
            metricValue: mining.specificWaterConsumptionM3PerTonne,
            metricUnit: 'm3/t',
          },
        ],
      });
    }

    if (mining.closureProvision.fundingCoveragePct >= 100) {
      claims.push({
        claimId: `mining-ods12-${mining.operationId}`,
        sdgNumber: 12,
        targetCode: '12.2',
        verticalOrigin: 'mining_aggregates',
        description: 'Fully provisioned PRAD and mine closure financial guarantee.',
        direction: 'mitigation_of_negative_impact',
        evidence: [
          {
            evidenceId: `prad-provision-${mining.operationId}`,
            sourceType: 'regulatory_filing',
            metricName: 'fundingCoveragePct',
            metricValue: mining.closureProvision.fundingCoveragePct,
            metricUnit: '%',
          },
        ],
      });
    }
  }

  return claims;
}
