// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-027).

/**
 * Deterministic Tier 1 / Tier 2 Human Health Toxicological Risk Assessment Engine
 * following CETESB GAC (Planilhas de Avaliação de Risco / DD 038/2017/C),
 * USEPA RAGS (Volume I Parts A, E, and F), and ASTM E2081 (RBCA SSTL/CMA).
 *
 * Computes:
 * - Chronic Daily Intake (CDI_noncancer) and Lifetime Average Daily Dose (LADD_cancer) in mg/(kg·day)
 * - Inhalation Exposure Concentrations (EC_noncancer, EC_cancer) in ug/m3 (USEPA RAGS Part F)
 * - Non-cancer Hazard Quotient (HQ) and cumulative Hazard Index (HI; CETESB target HI <= 1.0)
 * - Incremental Lifetime Cancer Risk (ILCR; CETESB target <= 1e-5 per substance, <= 1e-4 cumulative)
 * - Reverse Site-Specific Target Level / Concentração Máxima Aceitável (CMA) per pathway and medium
 */

export const CETESB_TARGET_HQ = 1.0 as const;
export const CETESB_TARGET_HI_CUMULATIVE = 1.0 as const;
export const CETESB_TARGET_ILCR_INDIVIDUAL = 1e-5 as const;
export const CETESB_TARGET_ILCR_CUMULATIVE = 1e-4 as const;
export const AVERAGING_TIME_CANCER_YEARS = 70 as const;
export const DAYS_PER_YEAR = 365 as const;
export const HOURS_PER_DAY = 24 as const;
export const AVERAGING_TIME_CANCER_DAYS = AVERAGING_TIME_CANCER_YEARS * DAYS_PER_YEAR; // 25,550 days

const SOIL_MG_TO_KG = 1e-6;
const MG_M3_TO_UG_M3 = 1_000;
const DERMAL_EVENTS_PER_DAY = 1;
const BOUNDARY_REL_TOLERANCE = 1e-12;
const NORMATIVE_FRAMEWORK_LABEL =
  'CETESB GAC (DD 038/2017/C & Planilhas de Avaliação de Risco) / USEPA RAGS Parts A-E-F / ASTM E2081';

export type ReceptorScenario =
  | 'residential_child'
  | 'residential_adult'
  | 'commercial_industrial_worker'
  | 'construction_worker';

export type ExposurePathway =
  | 'soil_ingestion'
  | 'soil_dermal'
  | 'groundwater_ingestion'
  | 'indoor_vapor_inhalation'
  | 'outdoor_vapor_inhalation';

export type ExposureMedium = 'soil' | 'groundwater' | 'vapor_air';

export type ConcentrationUnit = 'mg/kg' | 'ug/kg' | 'mg/L' | 'ug/L' | 'ug/m3' | 'mg/m3';

export type GoverningRiskEndpoint = 'non_cancer' | 'cancer' | 'both' | 'none';

export const RECEPTOR_SCENARIOS = [
  'residential_child',
  'residential_adult',
  'commercial_industrial_worker',
  'construction_worker',
] as const;

export const EXPOSURE_PATHWAYS = [
  'soil_ingestion',
  'soil_dermal',
  'groundwater_ingestion',
  'indoor_vapor_inhalation',
  'outdoor_vapor_inhalation',
] as const;

export const REFERENCE_SUBSTANCE_KEYS = [
  'benzene',
  'toluene',
  'ethylbenzene',
  'xylenes',
  'trichloroethene',
  'tetrachloroethene',
  'vinyl_chloride',
  'benzo_a_pyrene',
  'lead',
  'chromium_vi',
  'arsenic',
] as const;

export type ReferenceSubstanceKey = (typeof REFERENCE_SUBSTANCE_KEYS)[number];

export type HumanHealthRiskErrorCode =
  | 'INVALID_CONCENTRATION'
  | 'UNKNOWN_SUBSTANCE'
  | 'INVALID_SCENARIO'
  | 'INVALID_PATHWAY'
  | 'INCOMPATIBLE_CONCENTRATION_UNIT'
  | 'INVALID_EXPOSURE_PARAMETER'
  | 'INVALID_TOXICITY_VALUE'
  | 'INVALID_TARGET_THRESHOLD'
  | 'INVALID_ATTENUATION_FACTOR'
  | 'INVALID_BIOAVAILABILITY_FACTOR';

export class HumanHealthRiskValidationError extends Error {
  readonly code: HumanHealthRiskErrorCode;
  readonly field: string;

  constructor(code: HumanHealthRiskErrorCode, field: string, message: string) {
    super(`[${code}] ${field}: ${message}`);
    this.name = 'HumanHealthRiskValidationError';
    this.code = code;
    this.field = field;
  }
}

export interface ReceptorExposureParameters {
  readonly scenario: ReceptorScenario;
  readonly label: string;
  readonly bodyWeightKg: number;
  readonly exposureDurationYears: number;
  readonly exposureFrequencyDaysPerYear: number;
  readonly soilIngestionMgPerDay: number;
  readonly waterIngestionLPerDay: number;
  readonly skinSurfaceAreaCm2: number;
  readonly soilAdherenceFactorMgCm2: number;
  readonly exposureTimeIndoorHoursPerDay: number;
  readonly exposureTimeOutdoorHoursPerDay: number;
  readonly averagingTimeCancerDays: number;
  readonly averagingTimeNonCancerDays: number;
  readonly referenceSource: string;
}

export interface ReceptorExposureOverride {
  readonly bodyWeightKg?: number;
  readonly exposureDurationYears?: number;
  readonly exposureFrequencyDaysPerYear?: number;
  readonly soilIngestionMgPerDay?: number;
  readonly waterIngestionLPerDay?: number;
  readonly skinSurfaceAreaCm2?: number;
  readonly soilAdherenceFactorMgCm2?: number;
  readonly exposureTimeIndoorHoursPerDay?: number;
  readonly exposureTimeOutdoorHoursPerDay?: number;
  readonly averagingTimeCancerDays?: number;
  readonly averagingTimeNonCancerDays?: number;
}

export interface ChemicalToxicityProfile {
  readonly substanceKey: string;
  readonly substanceName?: string;
  readonly casNumber?: string;
  /** Oral Reference Dose (mg/(kg·day)); null when not established. */
  readonly rfdOralMgKgDay: number | null;
  /** Inhalation Reference Concentration (mg/m3); null when not established. */
  readonly rfcInhalationMgM3: number | null;
  /** Oral Cancer Slope Factor ((mg/(kg·day))^-1); null when non-carcinogenic via oral route. */
  readonly sfOralPerMgKgDay: number | null;
  /** Inhalation Unit Risk ((ug/m3)^-1); null when non-carcinogenic via inhalation route. */
  readonly iurPerUgM3: number | null;
  /** Soil dermal absorption fraction ABSd (dimensionless, 0..1). */
  readonly dermalAbsorptionFactor: number;
  /** Gastrointestinal absorption factor ABS_GI (dimensionless, (0, 1], default 1.0 per USEPA RAGS Part E). */
  readonly giAbsorptionFactor?: number;
  /** Optional explicit dermal Reference Dose override (mg/(kg·day)). */
  readonly rfdDermalMgKgDay?: number | null;
  /** Optional explicit dermal Cancer Slope Factor override ((mg/(kg·day))^-1). */
  readonly sfDermalPerMgKgDay?: number | null;
  readonly toxicitySource?: string;
  readonly targetOrganNote?: string;
}

export interface ExposureAssessmentInput {
  readonly id?: string;
  readonly substanceKey: string;
  readonly scenario: ReceptorScenario;
  readonly pathway: ExposurePathway;
  /** Exposure point concentration (or subsurface concentration if vaporAttenuationFactor < 1). */
  readonly concentration: number;
  /** Unit of concentration. Defaults: 'mg/kg' (soil), 'mg/L' (groundwater), 'ug/m3' (vapor inhalation). */
  readonly concentrationUnit?: ConcentrationUnit;
  /** Optional site-specific or custom toxicity profile; resolves from REFERENCE_TOXICITY_PROFILES if omitted. */
  readonly toxicityProfile?: ChemicalToxicityProfile;
  /** Optional Tier 2 exposure parameter overrides. */
  readonly exposureOverrides?: ReceptorExposureOverride;
  /** Optional Tier 2 Relative Bioavailability Factor for soil ingestion (0 < RBA <= 1, default 1.0). */
  readonly relativeBioavailabilityFactor?: number;
  /** Optional Tier 2 vapor attenuation factor alpha for inhalation pathways (0 < alpha <= 1, default 1.0). */
  readonly vaporAttenuationFactor?: number;
  /** Optional individual non-cancer target HQ override (default 1.0, CETESB). */
  readonly targetHq?: number;
  /** Optional individual cancer target ILCR override (default 1e-5, CETESB). */
  readonly targetIlcr?: number;
}

export interface PathwayRiskOutcome {
  readonly inputId?: string;
  readonly substanceKey: string;
  readonly substanceName: string;
  readonly scenario: ReceptorScenario;
  readonly pathway: ExposurePathway;
  readonly medium: ExposureMedium;
  readonly concentration: number;
  readonly concentrationUnit: ConcentrationUnit;
  /** Chronic Daily Intake / Dermal Absorbed Dose for non-cancer risk (mg/(kg·day)); null for inhalation. */
  readonly cdiNonCancerMgKgDay: number | null;
  /** Lifetime Average Daily Dose for cancer risk (mg/(kg·day)); null for inhalation. */
  readonly laddCancerMgKgDay: number | null;
  /** Non-cancer Exposure Concentration (ug/m3) per USEPA RAGS Part F; null for oral/dermal pathways. */
  readonly exposureConcentrationNonCancerUgM3: number | null;
  /** Cancer Exposure Concentration (ug/m3) per USEPA RAGS Part F; null for oral/dermal pathways. */
  readonly exposureConcentrationCancerUgM3: number | null;
  /** Non-cancer Hazard Quotient (HQ = CDI/RfD or EC/(RfC*1000)). */
  readonly hq: number;
  /** Incremental Lifetime Cancer Risk (ILCR = LADD*SF or EC*IUR). */
  readonly ilcr: number;
  readonly targetHq: number;
  readonly targetIlcr: number;
  readonly riskAcceptable: boolean;
  /** Reverse non-cancer CMA / SSTL in concentrationUnit; null if non-cancer endpoint does not apply. */
  readonly cmaNonCancer: number | null;
  /** Reverse cancer CMA / SSTL in concentrationUnit; null if cancer endpoint does not apply. */
  readonly cmaCancer: number | null;
  /** Governing pathway CMA = min(cmaNonCancer, cmaCancer) in concentrationUnit. */
  readonly cma: number | null;
  readonly governingEndpoint: GoverningRiskEndpoint;
  readonly effectiveExposureParameters: ReceptorExposureParameters;
  readonly toxicityProfile: ChemicalToxicityProfile;
  readonly warnings: readonly string[];
}

export interface ReceptorRiskSummary {
  readonly scenario: ReceptorScenario;
  readonly totalHI: number;
  readonly totalILCR: number;
  readonly maxSubstanceHI: number;
  readonly maxSubstanceILCR: number;
  readonly riskAcceptable: boolean;
  readonly dominantPathway: ExposurePathway | null;
  readonly pathwayCount: number;
  readonly exceedanceReasons: readonly string[];
}

export interface PathwayRiskSummary {
  readonly pathway: ExposurePathway;
  readonly totalHI: number;
  readonly totalILCR: number;
  readonly normalizedSeverityRatio: number;
  readonly evaluationCount: number;
}

export interface SubstanceRemediationTarget {
  readonly substanceKey: string;
  readonly substanceName: string;
  readonly medium: ExposureMedium;
  readonly unit: ConcentrationUnit;
  readonly maxObservedConcentration: number;
  /** Most restrictive single-pathway CMA across evaluated receptors/pathways in this medium. */
  readonly cma: number | null;
  /** Harmonic-combined multi-pathway SSTL/CMA for simultaneous same-medium pathways of critical receptor. */
  readonly combinedMultiPathwayCma: number | null;
  readonly cmaNonCancer: number | null;
  readonly cmaCancer: number | null;
  readonly governingEndpoint: GoverningRiskEndpoint;
  readonly governingPathway: ExposurePathway;
  readonly governingReceptor: ReceptorScenario;
  readonly remediationRequired: boolean;
  readonly requiredReductionPct: number;
}

export interface SiteHumanHealthRiskOptions {
  readonly targetCumulativeHi?: number;
  readonly targetIndividualIlcr?: number;
  readonly targetCumulativeIlcr?: number;
}

export interface SiteHumanHealthRiskReport {
  readonly normativeFramework: string;
  readonly evaluatedCount: number;
  readonly outcomes: readonly PathwayRiskOutcome[];
  readonly totalHI: number;
  readonly totalILCR: number;
  readonly targetCumulativeHI: number;
  readonly targetIndividualILCR: number;
  readonly targetCumulativeILCR: number;
  readonly riskAcceptable: boolean;
  readonly criticalReceptor: ReceptorScenario | null;
  readonly dominantPathway: ExposurePathway | null;
  readonly byReceptor: readonly ReceptorRiskSummary[];
  readonly byPathway: readonly PathwayRiskSummary[];
  readonly recommendedRemediationTargets: readonly SubstanceRemediationTarget[];
  readonly exceedanceReasons: readonly string[];
}

// ---------------------------------------------------------------------------
// Auditable Default Exposure Factors by Receptor Scenario (CETESB / USEPA RAGS)
// ---------------------------------------------------------------------------

export const RECEPTOR_EXPOSURE_DEFAULTS: Readonly<
  Record<ReceptorScenario, ReceptorExposureParameters>
> = Object.freeze({
  residential_child: Object.freeze({
    scenario: 'residential_child',
    label: 'Residente Criança (0–6 anos)',
    bodyWeightKg: 15,
    exposureDurationYears: 6,
    exposureFrequencyDaysPerYear: 350,
    soilIngestionMgPerDay: 200,
    waterIngestionLPerDay: 1.0,
    skinSurfaceAreaCm2: 2_800,
    soilAdherenceFactorMgCm2: 0.2,
    exposureTimeIndoorHoursPerDay: 24,
    exposureTimeOutdoorHoursPerDay: 24,
    averagingTimeCancerDays: AVERAGING_TIME_CANCER_DAYS,
    averagingTimeNonCancerDays: 6 * DAYS_PER_YEAR,
    referenceSource: 'CETESB Planilhas de Avaliação de Risco GAC / USEPA RAGS Parts A-E-F',
  }),
  residential_adult: Object.freeze({
    scenario: 'residential_adult',
    label: 'Residente Adulto',
    bodyWeightKg: 70,
    exposureDurationYears: 30,
    exposureFrequencyDaysPerYear: 350,
    soilIngestionMgPerDay: 100,
    waterIngestionLPerDay: 2.0,
    skinSurfaceAreaCm2: 5_700,
    soilAdherenceFactorMgCm2: 0.07,
    exposureTimeIndoorHoursPerDay: 24,
    exposureTimeOutdoorHoursPerDay: 24,
    averagingTimeCancerDays: AVERAGING_TIME_CANCER_DAYS,
    averagingTimeNonCancerDays: 30 * DAYS_PER_YEAR,
    referenceSource: 'CETESB Planilhas de Avaliação de Risco GAC / USEPA RAGS Parts A-E-F',
  }),
  commercial_industrial_worker: Object.freeze({
    scenario: 'commercial_industrial_worker',
    label: 'Trabalhador Comercial / Industrial',
    bodyWeightKg: 70,
    exposureDurationYears: 25,
    exposureFrequencyDaysPerYear: 250,
    soilIngestionMgPerDay: 50,
    waterIngestionLPerDay: 1.0,
    skinSurfaceAreaCm2: 3_300,
    soilAdherenceFactorMgCm2: 0.2,
    exposureTimeIndoorHoursPerDay: 8,
    exposureTimeOutdoorHoursPerDay: 8,
    averagingTimeCancerDays: AVERAGING_TIME_CANCER_DAYS,
    averagingTimeNonCancerDays: 25 * DAYS_PER_YEAR,
    referenceSource: 'CETESB Planilhas de Avaliação de Risco GAC / USEPA RAGS Commercial-Industrial',
  }),
  construction_worker: Object.freeze({
    scenario: 'construction_worker',
    label: 'Trabalhador de Obras / Escavação',
    bodyWeightKg: 70,
    exposureDurationYears: 1,
    exposureFrequencyDaysPerYear: 250,
    soilIngestionMgPerDay: 330,
    waterIngestionLPerDay: 1.0,
    skinSurfaceAreaCm2: 3_300,
    soilAdherenceFactorMgCm2: 0.3,
    exposureTimeIndoorHoursPerDay: 8,
    exposureTimeOutdoorHoursPerDay: 8,
    averagingTimeCancerDays: AVERAGING_TIME_CANCER_DAYS,
    averagingTimeNonCancerDays: 1 * DAYS_PER_YEAR,
    referenceSource: 'USEPA Supplemental Soil Screening Guidance / CETESB GAC Obra Civil',
  }),
});

// ---------------------------------------------------------------------------
// Reference Toxicological Database (USEPA IRIS / RSL / CETESB GAC)
// ---------------------------------------------------------------------------

export const REFERENCE_TOXICITY_PROFILES: Readonly<
  Record<ReferenceSubstanceKey, ChemicalToxicityProfile>
> = Object.freeze({
  benzene: Object.freeze({
    substanceKey: 'benzene',
    substanceName: 'Benzeno',
    casNumber: '71-43-2',
    rfdOralMgKgDay: 0.004,
    rfcInhalationMgM3: 0.03,
    sfOralPerMgKgDay: 0.055,
    iurPerUgM3: 7.8e-6,
    dermalAbsorptionFactor: 0.1,
    giAbsorptionFactor: 1.0,
    toxicitySource: 'USEPA IRIS / CETESB Planilhas GAC',
    targetOrganNote: 'Hematologic toxicity (decreased lymphocyte count) and leukemia',
  }),
  toluene: Object.freeze({
    substanceKey: 'toluene',
    substanceName: 'Tolueno',
    casNumber: '108-88-3',
    rfdOralMgKgDay: 0.08,
    rfcInhalationMgM3: 5.0,
    sfOralPerMgKgDay: null,
    iurPerUgM3: null,
    dermalAbsorptionFactor: 0.1,
    giAbsorptionFactor: 1.0,
    toxicitySource: 'USEPA IRIS / CETESB Planilhas GAC',
    targetOrganNote: 'Renal weight changes (oral) and neurological effects (inhalation); non-carcinogenic',
  }),
  ethylbenzene: Object.freeze({
    substanceKey: 'ethylbenzene',
    substanceName: 'Etilbenzeno',
    casNumber: '100-41-4',
    rfdOralMgKgDay: 0.1,
    rfcInhalationMgM3: 1.0,
    sfOralPerMgKgDay: 0.011,
    iurPerUgM3: 2.5e-6,
    dermalAbsorptionFactor: 0.1,
    giAbsorptionFactor: 1.0,
    toxicitySource: 'USEPA IRIS (RfD/RfC) / CalEPA OEHHA & USEPA RSL (SF/IUR)',
    targetOrganNote: 'Hepatic/renal toxicity (oral), developmental toxicity (inhalation), renal tumors',
  }),
  xylenes: Object.freeze({
    substanceKey: 'xylenes',
    substanceName: 'Xilenos Totais',
    casNumber: '1330-20-7',
    rfdOralMgKgDay: 0.2,
    rfcInhalationMgM3: 0.1,
    sfOralPerMgKgDay: null,
    iurPerUgM3: null,
    dermalAbsorptionFactor: 0.1,
    giAbsorptionFactor: 1.0,
    toxicitySource: 'USEPA IRIS / CETESB Planilhas GAC',
    targetOrganNote: 'Neurological and body-weight effects; non-carcinogenic',
  }),
  trichloroethene: Object.freeze({
    substanceKey: 'trichloroethene',
    substanceName: 'Tricloroeteno (TCE)',
    casNumber: '79-01-6',
    rfdOralMgKgDay: 0.0005,
    rfcInhalationMgM3: 0.002,
    sfOralPerMgKgDay: 0.046,
    iurPerUgM3: 4.1e-6,
    dermalAbsorptionFactor: 0.1,
    giAbsorptionFactor: 1.0,
    toxicitySource: 'USEPA IRIS / CETESB Planilhas GAC',
    targetOrganNote: 'Immunologic/developmental cardiac effects and renal/hepatic/lymphoma carcinogenicity',
  }),
  tetrachloroethene: Object.freeze({
    substanceKey: 'tetrachloroethene',
    substanceName: 'Tetracloroeteno (PCE)',
    casNumber: '127-18-4',
    rfdOralMgKgDay: 0.006,
    rfcInhalationMgM3: 0.04,
    sfOralPerMgKgDay: 0.0021,
    iurPerUgM3: 2.6e-7,
    dermalAbsorptionFactor: 0.1,
    giAbsorptionFactor: 1.0,
    toxicitySource: 'USEPA IRIS / CETESB Planilhas GAC',
    targetOrganNote: 'Neurotoxicity (visual/cognitive) and hepatocellular tumors',
  }),
  vinyl_chloride: Object.freeze({
    substanceKey: 'vinyl_chloride',
    substanceName: 'Cloreto de Vinila',
    casNumber: '75-01-4',
    rfdOralMgKgDay: 0.003,
    rfcInhalationMgM3: 0.1,
    sfOralPerMgKgDay: 0.72,
    iurPerUgM3: 4.4e-6,
    dermalAbsorptionFactor: 0.1,
    giAbsorptionFactor: 1.0,
    toxicitySource: 'USEPA IRIS (adult potency; early-life continuous exposure applies 2x factor) / CETESB GAC',
    targetOrganNote: 'Liver cell polymorphism and hepatic angiosarcoma',
  }),
  benzo_a_pyrene: Object.freeze({
    substanceKey: 'benzo_a_pyrene',
    substanceName: 'Benzo(a)pireno',
    casNumber: '50-32-8',
    rfdOralMgKgDay: 0.0003,
    rfcInhalationMgM3: 0.000002,
    sfOralPerMgKgDay: 1.0,
    iurPerUgM3: 6.0e-4,
    dermalAbsorptionFactor: 0.13,
    giAbsorptionFactor: 1.0,
    toxicitySource: 'USEPA IRIS (2017) / USEPA RAGS Part E (PAH ABSd = 0.13)',
    targetOrganNote: 'Developmental neurotoxicity and mutagenic multi-site carcinogenicity',
  }),
  lead: Object.freeze({
    substanceKey: 'lead',
    substanceName: 'Chumbo',
    casNumber: '7439-92-1',
    rfdOralMgKgDay: 0.0035,
    rfcInhalationMgM3: 0.0005,
    sfOralPerMgKgDay: 0.0085,
    iurPerUgM3: 1.2e-5,
    dermalAbsorptionFactor: 0.01,
    giAbsorptionFactor: 1.0,
    toxicitySource: 'CETESB GAC / WHO screening & CalEPA OEHHA (Tier 2 requires IEUBK/ALM blood-lead model)',
    targetOrganNote: 'Neurodevelopmental/hematologic effects; complement Tier 2 with blood-lead modeling (IEUBK/ALM)',
  }),
  chromium_vi: Object.freeze({
    substanceKey: 'chromium_vi',
    substanceName: 'Cromo VI (Hexavalente)',
    casNumber: '18540-29-9',
    rfdOralMgKgDay: 0.003,
    rfcInhalationMgM3: 0.0001,
    sfOralPerMgKgDay: 0.5,
    iurPerUgM3: 1.2e-2,
    dermalAbsorptionFactor: 0.01,
    giAbsorptionFactor: 0.025,
    toxicitySource: 'USEPA IRIS (RfD/RfC/IUR) / USEPA RAGS Part E (ABS_GI = 0.025) / CalEPA OEHHA (SFo)',
    targetOrganNote: 'Gastrointestinal/respiratory toxicity and lung/alimentary carcinogenicity',
  }),
  arsenic: Object.freeze({
    substanceKey: 'arsenic',
    substanceName: 'Arsênio',
    casNumber: '7440-38-2',
    rfdOralMgKgDay: 0.0003,
    rfcInhalationMgM3: 0.000015,
    sfOralPerMgKgDay: 1.5,
    iurPerUgM3: 4.3e-3,
    dermalAbsorptionFactor: 0.03,
    giAbsorptionFactor: 1.0,
    toxicitySource: 'USEPA IRIS (RfD/SF/IUR) / CalEPA OEHHA (RfC) / USEPA RAGS Part E (ABSd = 0.03)',
    targetOrganNote: 'Hyperpigmentation/keratosis, vascular effects, and skin/internal organ cancers',
  }),
});

const SUBSTANCE_ALIAS_MAP: Readonly<Record<string, ReferenceSubstanceKey>> = Object.freeze({
  benzene: 'benzene',
  benzeno: 'benzene',
  '71-43-2': 'benzene',
  toluene: 'toluene',
  tolueno: 'toluene',
  '108-88-3': 'toluene',
  ethylbenzene: 'ethylbenzene',
  etilbenzeno: 'ethylbenzene',
  '100-41-4': 'ethylbenzene',
  xylenes: 'xylenes',
  xylene: 'xylenes',
  xilenos: 'xylenes',
  xilenos_totais: 'xylenes',
  '1330-20-7': 'xylenes',
  trichloroethene: 'trichloroethene',
  trichloroethylene: 'trichloroethene',
  tricloroeteno: 'trichloroethene',
  tce: 'trichloroethene',
  '79-01-6': 'trichloroethene',
  tetrachloroethene: 'tetrachloroethene',
  tetrachloroethylene: 'tetrachloroethene',
  tetracloroeteno: 'tetrachloroethene',
  pce: 'tetrachloroethene',
  perc: 'tetrachloroethene',
  '127-18-4': 'tetrachloroethene',
  vinyl_chloride: 'vinyl_chloride',
  cloreto_de_vinila: 'vinyl_chloride',
  vc: 'vinyl_chloride',
  '75-01-4': 'vinyl_chloride',
  benzo_a_pyrene: 'benzo_a_pyrene',
  benzo_a_pireno: 'benzo_a_pyrene',
  'benzo(a)pyrene': 'benzo_a_pyrene',
  'benzo(a)pireno': 'benzo_a_pyrene',
  bap: 'benzo_a_pyrene',
  '50-32-8': 'benzo_a_pyrene',
  lead: 'lead',
  chumbo: 'lead',
  pb: 'lead',
  '7439-92-1': 'lead',
  chromium_vi: 'chromium_vi',
  cromo_vi: 'chromium_vi',
  chromium_hexavalent: 'chromium_vi',
  cr_vi: 'chromium_vi',
  cr6: 'chromium_vi',
  'cr(vi)': 'chromium_vi',
  '18540-29-9': 'chromium_vi',
  arsenic: 'arsenic',
  arsenio: 'arsenic',
  as: 'arsenic',
  '7440-38-2': 'arsenic',
});

// ---------------------------------------------------------------------------
// Internal Helpers: Units, Validation, Normalization
// ---------------------------------------------------------------------------

interface PathwayUnitSpec {
  readonly medium: ExposureMedium;
  readonly canonicalUnit: ConcentrationUnit;
  readonly toCanonicalMultiplier: Readonly<Partial<Record<ConcentrationUnit, number>>>;
}

const PATHWAY_UNIT_SPECS: Readonly<Record<ExposurePathway, PathwayUnitSpec>> = Object.freeze({
  soil_ingestion: Object.freeze({
    medium: 'soil',
    canonicalUnit: 'mg/kg',
    toCanonicalMultiplier: Object.freeze({
      'mg/kg': 1,
      'ug/kg': 1e-3,
    }),
  }),
  soil_dermal: Object.freeze({
    medium: 'soil',
    canonicalUnit: 'mg/kg',
    toCanonicalMultiplier: Object.freeze({
      'mg/kg': 1,
      'ug/kg': 1e-3,
    }),
  }),
  groundwater_ingestion: Object.freeze({
    medium: 'groundwater',
    canonicalUnit: 'mg/L',
    toCanonicalMultiplier: Object.freeze({
      'mg/L': 1,
      'ug/L': 1e-3,
    }),
  }),
  indoor_vapor_inhalation: Object.freeze({
    medium: 'vapor_air',
    canonicalUnit: 'ug/m3',
    toCanonicalMultiplier: Object.freeze({
      'ug/m3': 1,
      'mg/m3': 1_000,
    }),
  }),
  outdoor_vapor_inhalation: Object.freeze({
    medium: 'vapor_air',
    canonicalUnit: 'ug/m3',
    toCanonicalMultiplier: Object.freeze({
      'ug/m3': 1,
      'mg/m3': 1_000,
    }),
  }),
});

const MEDIUM_CANONICAL_UNIT: Readonly<Record<ExposureMedium, ConcentrationUnit>> = Object.freeze({
  soil: 'mg/kg',
  groundwater: 'mg/L',
  vapor_air: 'ug/m3',
});

const UNIT_TO_MEDIUM_CANONICAL: Readonly<Record<ConcentrationUnit, number>> = Object.freeze({
  'mg/kg': 1,
  'ug/kg': 1e-3,
  'mg/L': 1,
  'ug/L': 1e-3,
  'ug/m3': 1,
  'mg/m3': 1_000,
});

function isWithinTarget(value: number, target: number): boolean {
  return value <= target * (1 + BOUNDARY_REL_TOLERANCE);
}

function assertPositiveFinite(
  value: number,
  code: HumanHealthRiskErrorCode,
  field: string,
): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new HumanHealthRiskValidationError(
      code,
      field,
      `Expected a positive finite number, received ${String(value)}.`,
    );
  }
}

function assertNonNegativeFinite(
  value: number,
  code: HumanHealthRiskErrorCode,
  field: string,
): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new HumanHealthRiskValidationError(
      code,
      field,
      `Expected a non-negative finite number, received ${String(value)}.`,
    );
  }
}

function assertBoundedFinite(
  value: number,
  min: number,
  max: number,
  minInclusive: boolean,
  code: HumanHealthRiskErrorCode,
  field: string,
): void {
  const lowerOk = minInclusive ? value >= min : value > min;
  if (typeof value !== 'number' || !Number.isFinite(value) || !lowerOk || value > max) {
    const bracket = minInclusive ? '[' : '(';
    throw new HumanHealthRiskValidationError(
      code,
      field,
      `Expected finite number in ${bracket}${min}, ${max}], received ${String(value)}.`,
    );
  }
}

function normalizeSubstanceLookupKey(rawKey: string): string {
  return rawKey
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s-]+/g, '_');
}

/**
 * Resolves a reference toxicity profile by canonical substanceKey, common Portuguese/English alias, or CAS number.
 */
export function resolveToxicityProfile(substanceKey: string): ChemicalToxicityProfile | null {
  const trimmed = substanceKey.trim().toLowerCase();
  if (trimmed.length === 0) {
    return null;
  }

  const directAlias = SUBSTANCE_ALIAS_MAP[trimmed];
  if (directAlias !== undefined) {
    return REFERENCE_TOXICITY_PROFILES[directAlias];
  }

  const normalized = normalizeSubstanceLookupKey(substanceKey);
  const normalizedAlias = SUBSTANCE_ALIAS_MAP[normalized];
  if (normalizedAlias !== undefined) {
    return REFERENCE_TOXICITY_PROFILES[normalizedAlias];
  }

  return null;
}

function resolveEffectiveExposureParameters(
  scenario: ReceptorScenario,
  overrides: ReceptorExposureOverride | undefined,
): ReceptorExposureParameters {
  const defaults = RECEPTOR_EXPOSURE_DEFAULTS[scenario];
  if (defaults === undefined) {
    throw new HumanHealthRiskValidationError(
      'INVALID_SCENARIO',
      'scenario',
      `Unsupported receptor scenario "${String(scenario)}".`,
    );
  }

  if (overrides === undefined) {
    return defaults;
  }

  const exposureDurationYears = overrides.exposureDurationYears ?? defaults.exposureDurationYears;
  const averagingTimeNonCancerDays =
    overrides.averagingTimeNonCancerDays !== undefined
      ? overrides.averagingTimeNonCancerDays
      : exposureDurationYears * DAYS_PER_YEAR;

  const resolved: ReceptorExposureParameters = {
    scenario: defaults.scenario,
    label: defaults.label,
    bodyWeightKg: overrides.bodyWeightKg ?? defaults.bodyWeightKg,
    exposureDurationYears,
    exposureFrequencyDaysPerYear:
      overrides.exposureFrequencyDaysPerYear ?? defaults.exposureFrequencyDaysPerYear,
    soilIngestionMgPerDay: overrides.soilIngestionMgPerDay ?? defaults.soilIngestionMgPerDay,
    waterIngestionLPerDay: overrides.waterIngestionLPerDay ?? defaults.waterIngestionLPerDay,
    skinSurfaceAreaCm2: overrides.skinSurfaceAreaCm2 ?? defaults.skinSurfaceAreaCm2,
    soilAdherenceFactorMgCm2:
      overrides.soilAdherenceFactorMgCm2 ?? defaults.soilAdherenceFactorMgCm2,
    exposureTimeIndoorHoursPerDay:
      overrides.exposureTimeIndoorHoursPerDay ?? defaults.exposureTimeIndoorHoursPerDay,
    exposureTimeOutdoorHoursPerDay:
      overrides.exposureTimeOutdoorHoursPerDay ?? defaults.exposureTimeOutdoorHoursPerDay,
    averagingTimeCancerDays: overrides.averagingTimeCancerDays ?? defaults.averagingTimeCancerDays,
    averagingTimeNonCancerDays,
    referenceSource: `${defaults.referenceSource} (Tier 2 site-specific override)`,
  };

  assertPositiveFinite(resolved.bodyWeightKg, 'INVALID_EXPOSURE_PARAMETER', 'bodyWeightKg');
  assertPositiveFinite(
    resolved.exposureDurationYears,
    'INVALID_EXPOSURE_PARAMETER',
    'exposureDurationYears',
  );
  assertBoundedFinite(
    resolved.exposureFrequencyDaysPerYear,
    0,
    DAYS_PER_YEAR,
    false,
    'INVALID_EXPOSURE_PARAMETER',
    'exposureFrequencyDaysPerYear',
  );
  assertNonNegativeFinite(
    resolved.soilIngestionMgPerDay,
    'INVALID_EXPOSURE_PARAMETER',
    'soilIngestionMgPerDay',
  );
  assertNonNegativeFinite(
    resolved.waterIngestionLPerDay,
    'INVALID_EXPOSURE_PARAMETER',
    'waterIngestionLPerDay',
  );
  assertNonNegativeFinite(
    resolved.skinSurfaceAreaCm2,
    'INVALID_EXPOSURE_PARAMETER',
    'skinSurfaceAreaCm2',
  );
  assertNonNegativeFinite(
    resolved.soilAdherenceFactorMgCm2,
    'INVALID_EXPOSURE_PARAMETER',
    'soilAdherenceFactorMgCm2',
  );
  assertBoundedFinite(
    resolved.exposureTimeIndoorHoursPerDay,
    0,
    HOURS_PER_DAY,
    true,
    'INVALID_EXPOSURE_PARAMETER',
    'exposureTimeIndoorHoursPerDay',
  );
  assertBoundedFinite(
    resolved.exposureTimeOutdoorHoursPerDay,
    0,
    HOURS_PER_DAY,
    true,
    'INVALID_EXPOSURE_PARAMETER',
    'exposureTimeOutdoorHoursPerDay',
  );
  assertPositiveFinite(
    resolved.averagingTimeCancerDays,
    'INVALID_EXPOSURE_PARAMETER',
    'averagingTimeCancerDays',
  );
  assertPositiveFinite(
    resolved.averagingTimeNonCancerDays,
    'INVALID_EXPOSURE_PARAMETER',
    'averagingTimeNonCancerDays',
  );

  return Object.freeze(resolved);
}

function validateToxicityProfile(profile: ChemicalToxicityProfile): void {
  if (typeof profile.substanceKey !== 'string' || profile.substanceKey.trim().length === 0) {
    throw new HumanHealthRiskValidationError(
      'INVALID_TOXICITY_VALUE',
      'toxicityProfile.substanceKey',
      'substanceKey must be a non-empty string.',
    );
  }
  if (profile.rfdOralMgKgDay !== null) {
    assertPositiveFinite(
      profile.rfdOralMgKgDay,
      'INVALID_TOXICITY_VALUE',
      'toxicityProfile.rfdOralMgKgDay',
    );
  }
  if (profile.rfcInhalationMgM3 !== null) {
    assertPositiveFinite(
      profile.rfcInhalationMgM3,
      'INVALID_TOXICITY_VALUE',
      'toxicityProfile.rfcInhalationMgM3',
    );
  }
  if (profile.sfOralPerMgKgDay !== null) {
    assertPositiveFinite(
      profile.sfOralPerMgKgDay,
      'INVALID_TOXICITY_VALUE',
      'toxicityProfile.sfOralPerMgKgDay',
    );
  }
  if (profile.iurPerUgM3 !== null) {
    assertPositiveFinite(
      profile.iurPerUgM3,
      'INVALID_TOXICITY_VALUE',
      'toxicityProfile.iurPerUgM3',
    );
  }
  assertBoundedFinite(
    profile.dermalAbsorptionFactor,
    0,
    1,
    true,
    'INVALID_TOXICITY_VALUE',
    'toxicityProfile.dermalAbsorptionFactor',
  );
  if (profile.giAbsorptionFactor !== undefined) {
    assertBoundedFinite(
      profile.giAbsorptionFactor,
      0,
      1,
      false,
      'INVALID_TOXICITY_VALUE',
      'toxicityProfile.giAbsorptionFactor',
    );
  }
  if (profile.rfdDermalMgKgDay !== undefined && profile.rfdDermalMgKgDay !== null) {
    assertPositiveFinite(
      profile.rfdDermalMgKgDay,
      'INVALID_TOXICITY_VALUE',
      'toxicityProfile.rfdDermalMgKgDay',
    );
  }
  if (profile.sfDermalPerMgKgDay !== undefined && profile.sfDermalPerMgKgDay !== null) {
    assertPositiveFinite(
      profile.sfDermalPerMgKgDay,
      'INVALID_TOXICITY_VALUE',
      'toxicityProfile.sfDermalPerMgKgDay',
    );
  }
}

function determineGoverningCma(
  cmaNonCancer: number | null,
  cmaCancer: number | null,
): { readonly cma: number | null; readonly governingEndpoint: GoverningRiskEndpoint } {
  if (cmaNonCancer !== null && cmaCancer !== null) {
    const scale = Math.max(cmaNonCancer, cmaCancer);
    if (Math.abs(cmaNonCancer - cmaCancer) <= BOUNDARY_REL_TOLERANCE * scale) {
      return { cma: Math.min(cmaNonCancer, cmaCancer), governingEndpoint: 'both' };
    }
    if (cmaNonCancer < cmaCancer) {
      return { cma: cmaNonCancer, governingEndpoint: 'non_cancer' };
    }
    return { cma: cmaCancer, governingEndpoint: 'cancer' };
  }
  if (cmaNonCancer !== null) {
    return { cma: cmaNonCancer, governingEndpoint: 'non_cancer' };
  }
  if (cmaCancer !== null) {
    return { cma: cmaCancer, governingEndpoint: 'cancer' };
  }
  return { cma: null, governingEndpoint: 'none' };
}

function selectDominantPathway(
  pathwayMap: ReadonlyMap<ExposurePathway, { hi: number; ilcr: number }>,
  targetHi: number,
  targetIndividualIlcr: number,
): ExposurePathway | null {
  let bestPathway: ExposurePathway | null = null;
  let bestSeverity = 0;
  let bestCancerRatio = -1;
  let bestNonCancerRatio = -1;

  for (const pathway of EXPOSURE_PATHWAYS) {
    const stats = pathwayMap.get(pathway);
    if (stats === undefined) {
      continue;
    }
    const nonCancerRatio = stats.hi / targetHi;
    const cancerRatio = stats.ilcr / targetIndividualIlcr;
    const severity = Math.max(nonCancerRatio, cancerRatio);
    if (severity <= 0) {
      continue;
    }

    const strictlyBetter =
      severity > bestSeverity ||
      (severity === bestSeverity && cancerRatio > bestCancerRatio) ||
      (severity === bestSeverity &&
        cancerRatio === bestCancerRatio &&
        nonCancerRatio > bestNonCancerRatio);

    if (strictlyBetter) {
      bestPathway = pathway;
      bestSeverity = severity;
      bestCancerRatio = cancerRatio;
      bestNonCancerRatio = nonCancerRatio;
    }
  }

  return bestPathway;
}

// ---------------------------------------------------------------------------
// Core Pathway Risk & Reverse CMA Solver
// ---------------------------------------------------------------------------

/**
 * Evaluates human health toxicological risk (HQ, ILCR) and reverse Maximum Acceptable
 * Concentration (CMA / SSTL) for a single chemical substance, receptor scenario, and pathway.
 */
export function evaluatePathwayRisk(input: ExposureAssessmentInput): PathwayRiskOutcome {
  assertNonNegativeFinite(input.concentration, 'INVALID_CONCENTRATION', 'concentration');

  const unitSpec = PATHWAY_UNIT_SPECS[input.pathway];
  if (unitSpec === undefined) {
    throw new HumanHealthRiskValidationError(
      'INVALID_PATHWAY',
      'pathway',
      `Unsupported exposure pathway "${String(input.pathway)}".`,
    );
  }

  const concentrationUnit: ConcentrationUnit = input.concentrationUnit ?? unitSpec.canonicalUnit;
  const toCanonical = unitSpec.toCanonicalMultiplier[concentrationUnit];
  if (toCanonical === undefined) {
    const allowedUnits = Object.keys(unitSpec.toCanonicalMultiplier).join(', ');
    throw new HumanHealthRiskValidationError(
      'INCOMPATIBLE_CONCENTRATION_UNIT',
      'concentrationUnit',
      `Unit "${String(concentrationUnit)}" is incompatible with pathway "${input.pathway}". Allowed units: ${allowedUnits}.`,
    );
  }

  const targetHq = input.targetHq ?? CETESB_TARGET_HQ;
  const targetIlcr = input.targetIlcr ?? CETESB_TARGET_ILCR_INDIVIDUAL;
  assertPositiveFinite(targetHq, 'INVALID_TARGET_THRESHOLD', 'targetHq');
  assertPositiveFinite(targetIlcr, 'INVALID_TARGET_THRESHOLD', 'targetIlcr');

  const rba = input.relativeBioavailabilityFactor ?? 1.0;
  assertBoundedFinite(
    rba,
    0,
    1,
    false,
    'INVALID_BIOAVAILABILITY_FACTOR',
    'relativeBioavailabilityFactor',
  );

  const vaporAlpha = input.vaporAttenuationFactor ?? 1.0;
  assertBoundedFinite(
    vaporAlpha,
    0,
    1,
    false,
    'INVALID_ATTENUATION_FACTOR',
    'vaporAttenuationFactor',
  );

  const profile =
    input.toxicityProfile !== undefined
      ? input.toxicityProfile
      : resolveToxicityProfile(input.substanceKey);

  if (profile === null) {
    throw new HumanHealthRiskValidationError(
      'UNKNOWN_SUBSTANCE',
      'substanceKey',
      `No reference toxicity profile found for "${input.substanceKey}". Provide toxicityProfile or use a cataloged key (${REFERENCE_SUBSTANCE_KEYS.join(', ')}).`,
    );
  }
  validateToxicityProfile(profile);

  const params = resolveEffectiveExposureParameters(input.scenario, input.exposureOverrides);
  const warnings: string[] = [];

  if (profile.substanceKey === 'lead') {
    warnings.push(
      'Lead Tier 1 screening uses CETESB/WHO/OEHHA reference factors; Tier 2 decision-making requires blood-lead modeling (IEUBK/ALM).',
    );
  }

  const canonicalConc = input.concentration * toCanonical;

  let cdiNonCancerMgKgDay: number | null = null;
  let laddCancerMgKgDay: number | null = null;
  let exposureConcentrationNonCancerUgM3: number | null = null;
  let exposureConcentrationCancerUgM3: number | null = null;

  let hq = 0;
  let ilcr = 0;
  let cmaNonCancerCanonical: number | null = null;
  let cmaCancerCanonical: number | null = null;

  if (input.pathway === 'soil_ingestion') {
    const numerator =
      params.soilIngestionMgPerDay *
      SOIL_MG_TO_KG *
      rba *
      params.exposureFrequencyDaysPerYear *
      params.exposureDurationYears;

    const intakeFactorNc = numerator / (params.bodyWeightKg * params.averagingTimeNonCancerDays);
    const intakeFactorC = numerator / (params.bodyWeightKg * params.averagingTimeCancerDays);

    cdiNonCancerMgKgDay = canonicalConc * intakeFactorNc;
    laddCancerMgKgDay = canonicalConc * intakeFactorC;

    if (profile.rfdOralMgKgDay !== null) {
      hq = cdiNonCancerMgKgDay / profile.rfdOralMgKgDay;
      cmaNonCancerCanonical =
        intakeFactorNc > 0 ? (targetHq * profile.rfdOralMgKgDay) / intakeFactorNc : null;
    } else {
      warnings.push(`No oral RfD defined for ${profile.substanceKey}; non-cancer HQ set to 0.`);
    }

    if (profile.sfOralPerMgKgDay !== null) {
      ilcr = laddCancerMgKgDay * profile.sfOralPerMgKgDay;
      cmaCancerCanonical =
        intakeFactorC > 0 ? targetIlcr / (intakeFactorC * profile.sfOralPerMgKgDay) : null;
    }
  } else if (input.pathway === 'soil_dermal') {
    const absGi = profile.giAbsorptionFactor ?? 1.0;
    const rfdDermal =
      profile.rfdDermalMgKgDay !== undefined
        ? profile.rfdDermalMgKgDay
        : profile.rfdOralMgKgDay !== null
          ? profile.rfdOralMgKgDay * absGi
          : null;
    const sfDermal =
      profile.sfDermalPerMgKgDay !== undefined
        ? profile.sfDermalPerMgKgDay
        : profile.sfOralPerMgKgDay !== null
          ? profile.sfOralPerMgKgDay / absGi
          : null;

    if (profile.dermalAbsorptionFactor === 0) {
      warnings.push(
        `dermalAbsorptionFactor (ABSd) is 0 for ${profile.substanceKey}; dermal soil absorption dose is 0.`,
      );
    }

    const numerator =
      params.skinSurfaceAreaCm2 *
      params.soilAdherenceFactorMgCm2 *
      profile.dermalAbsorptionFactor *
      SOIL_MG_TO_KG *
      DERMAL_EVENTS_PER_DAY *
      params.exposureFrequencyDaysPerYear *
      params.exposureDurationYears;

    const intakeFactorNc = numerator / (params.bodyWeightKg * params.averagingTimeNonCancerDays);
    const intakeFactorC = numerator / (params.bodyWeightKg * params.averagingTimeCancerDays);

    cdiNonCancerMgKgDay = canonicalConc * intakeFactorNc;
    laddCancerMgKgDay = canonicalConc * intakeFactorC;

    if (rfdDermal !== null) {
      hq = cdiNonCancerMgKgDay / rfdDermal;
      cmaNonCancerCanonical =
        intakeFactorNc > 0 ? (targetHq * rfdDermal) / intakeFactorNc : null;
    } else {
      warnings.push(`No dermal RfD defined for ${profile.substanceKey}; dermal HQ set to 0.`);
    }

    if (sfDermal !== null) {
      ilcr = laddCancerMgKgDay * sfDermal;
      cmaCancerCanonical = intakeFactorC > 0 ? targetIlcr / (intakeFactorC * sfDermal) : null;
    }
  } else if (input.pathway === 'groundwater_ingestion') {
    const numerator =
      params.waterIngestionLPerDay *
      params.exposureFrequencyDaysPerYear *
      params.exposureDurationYears;

    const intakeFactorNc = numerator / (params.bodyWeightKg * params.averagingTimeNonCancerDays);
    const intakeFactorC = numerator / (params.bodyWeightKg * params.averagingTimeCancerDays);

    cdiNonCancerMgKgDay = canonicalConc * intakeFactorNc;
    laddCancerMgKgDay = canonicalConc * intakeFactorC;

    if (profile.rfdOralMgKgDay !== null) {
      hq = cdiNonCancerMgKgDay / profile.rfdOralMgKgDay;
      cmaNonCancerCanonical =
        intakeFactorNc > 0 ? (targetHq * profile.rfdOralMgKgDay) / intakeFactorNc : null;
    } else {
      warnings.push(`No oral RfD defined for ${profile.substanceKey}; non-cancer HQ set to 0.`);
    }

    if (profile.sfOralPerMgKgDay !== null) {
      ilcr = laddCancerMgKgDay * profile.sfOralPerMgKgDay;
      cmaCancerCanonical =
        intakeFactorC > 0 ? targetIlcr / (intakeFactorC * profile.sfOralPerMgKgDay) : null;
    }
  } else {
    // 'indoor_vapor_inhalation' | 'outdoor_vapor_inhalation' (USEPA RAGS Part F)
    const exposureTimeHoursPerDay =
      input.pathway === 'indoor_vapor_inhalation'
        ? params.exposureTimeIndoorHoursPerDay
        : params.exposureTimeOutdoorHoursPerDay;

    const numerator =
      vaporAlpha *
      exposureTimeHoursPerDay *
      params.exposureFrequencyDaysPerYear *
      params.exposureDurationYears;

    const ecFactorNc = numerator / (params.averagingTimeNonCancerDays * HOURS_PER_DAY);
    const ecFactorC = numerator / (params.averagingTimeCancerDays * HOURS_PER_DAY);

    exposureConcentrationNonCancerUgM3 = canonicalConc * ecFactorNc;
    exposureConcentrationCancerUgM3 = canonicalConc * ecFactorC;

    if (profile.rfcInhalationMgM3 !== null) {
      const rfcUgM3 = profile.rfcInhalationMgM3 * MG_M3_TO_UG_M3;
      hq = exposureConcentrationNonCancerUgM3 / rfcUgM3;
      cmaNonCancerCanonical = ecFactorNc > 0 ? (targetHq * rfcUgM3) / ecFactorNc : null;
    } else {
      warnings.push(
        `No inhalation RfC defined for ${profile.substanceKey}; inhalation HQ set to 0.`,
      );
    }

    if (profile.iurPerUgM3 !== null) {
      ilcr = exposureConcentrationCancerUgM3 * profile.iurPerUgM3;
      cmaCancerCanonical =
        ecFactorC > 0 ? targetIlcr / (ecFactorC * profile.iurPerUgM3) : null;
    }
  }

  const cmaNonCancer = cmaNonCancerCanonical !== null ? cmaNonCancerCanonical / toCanonical : null;
  const cmaCancer = cmaCancerCanonical !== null ? cmaCancerCanonical / toCanonical : null;
  const { cma, governingEndpoint } = determineGoverningCma(cmaNonCancer, cmaCancer);

  const riskAcceptable = isWithinTarget(hq, targetHq) && isWithinTarget(ilcr, targetIlcr);

  return {
    ...(input.id !== undefined ? { inputId: input.id } : {}),
    substanceKey: profile.substanceKey,
    substanceName: profile.substanceName ?? profile.substanceKey,
    scenario: input.scenario,
    pathway: input.pathway,
    medium: unitSpec.medium,
    concentration: input.concentration,
    concentrationUnit,
    cdiNonCancerMgKgDay,
    laddCancerMgKgDay,
    exposureConcentrationNonCancerUgM3,
    exposureConcentrationCancerUgM3,
    hq,
    ilcr,
    targetHq,
    targetIlcr,
    riskAcceptable,
    cmaNonCancer,
    cmaCancer,
    cma,
    governingEndpoint,
    effectiveExposureParameters: params,
    toxicityProfile: profile,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// Site-Level Cumulative Risk & Multi-Pathway Remediation Target Aggregator
// ---------------------------------------------------------------------------

interface MediumGroupAccumulator {
  readonly substanceKey: string;
  readonly substanceName: string;
  readonly medium: ExposureMedium;
  readonly unitsObserved: Set<ConcentrationUnit>;
  maxObservedCanonical: number;
  bestSingleCmaCanonical: number | null;
  bestCmaNonCancerCanonical: number | null;
  bestCmaCancerCanonical: number | null;
  governingEndpoint: GoverningRiskEndpoint;
  governingPathway: ExposurePathway;
  governingReceptor: ReceptorScenario;
  readonly perReceptorPathwayBest: Map<
    ReceptorScenario,
    Map<ExposurePathway, { cmaNc: number | null; cmaC: number | null }>
  >;
}

function computeCombinedMultiPathwayCmaCanonical(
  perReceptorPathwayBest: ReadonlyMap<
    ReceptorScenario,
    ReadonlyMap<ExposurePathway, { cmaNc: number | null; cmaC: number | null }>
  >,
): number | null {
  let mostRestrictiveCombined: number | null = null;

  for (const pathwayMap of perReceptorPathwayBest.values()) {
    let invSumNc = 0;
    let invSumC = 0;

    for (const pair of pathwayMap.values()) {
      if (pair.cmaNc !== null && pair.cmaNc > 0) {
        invSumNc += 1 / pair.cmaNc;
      }
      if (pair.cmaC !== null && pair.cmaC > 0) {
        invSumC += 1 / pair.cmaC;
      }
    }

    const combinedNc = invSumNc > 0 ? 1 / invSumNc : null;
    const combinedC = invSumC > 0 ? 1 / invSumC : null;
    const { cma } = determineGoverningCma(combinedNc, combinedC);

    if (cma !== null && (mostRestrictiveCombined === null || cma < mostRestrictiveCombined)) {
      mostRestrictiveCombined = cma;
    }
  }

  return mostRestrictiveCombined;
}

/**
 * Aggregates multiple exposure pathway assessments into a site-wide human health risk report:
 * - Cumulative HI (CETESB limit <= 1.0) and cumulative ILCR (CETESB limit <= 1e-4, individual substance <= 1e-5)
 * - Critical receptor and dominant exposure pathway (by normalized severity ratio)
 * - Recommended remediation targets (CMA / SSTL) grouped by substance and physical medium
 */
export function evaluateSiteHumanHealthRisk(
  inputs: readonly ExposureAssessmentInput[],
  options?: SiteHumanHealthRiskOptions,
): SiteHumanHealthRiskReport {
  const targetCumulativeHI = options?.targetCumulativeHi ?? CETESB_TARGET_HI_CUMULATIVE;
  const targetIndividualILCR = options?.targetIndividualIlcr ?? CETESB_TARGET_ILCR_INDIVIDUAL;
  const targetCumulativeILCR = options?.targetCumulativeIlcr ?? CETESB_TARGET_ILCR_CUMULATIVE;

  assertPositiveFinite(targetCumulativeHI, 'INVALID_TARGET_THRESHOLD', 'targetCumulativeHi');
  assertPositiveFinite(targetIndividualILCR, 'INVALID_TARGET_THRESHOLD', 'targetIndividualIlcr');
  assertPositiveFinite(targetCumulativeILCR, 'INVALID_TARGET_THRESHOLD', 'targetCumulativeIlcr');

  if (inputs.length === 0) {
    return {
      normativeFramework: NORMATIVE_FRAMEWORK_LABEL,
      evaluatedCount: 0,
      outcomes: [],
      totalHI: 0,
      totalILCR: 0,
      targetCumulativeHI,
      targetIndividualILCR,
      targetCumulativeILCR,
      riskAcceptable: true,
      criticalReceptor: null,
      dominantPathway: null,
      byReceptor: [],
      byPathway: [],
      recommendedRemediationTargets: [],
      exceedanceReasons: [],
    };
  }

  const outcomes: PathwayRiskOutcome[] = inputs.map((item) => {
    const effectiveItem: ExposureAssessmentInput = {
      ...item,
      ...(item.targetHq === undefined && options?.targetCumulativeHi !== undefined
        ? { targetHq: options.targetCumulativeHi }
        : {}),
      ...(item.targetIlcr === undefined && options?.targetIndividualIlcr !== undefined
        ? { targetIlcr: options.targetIndividualIlcr }
        : {}),
    };
    return evaluatePathwayRisk(effectiveItem);
  });

  // Aggregate per receptor scenario
  const receptorBuckets = new Map<ReceptorScenario, PathwayRiskOutcome[]>();
  const sitePathwayTotals = new Map<
    ExposurePathway,
    { hi: number; ilcr: number; count: number }
  >();
  const mediumGroups = new Map<string, MediumGroupAccumulator>();

  for (const outcome of outcomes) {
    const bucket = receptorBuckets.get(outcome.scenario);
    if (bucket !== undefined) {
      bucket.push(outcome);
    } else {
      receptorBuckets.set(outcome.scenario, [outcome]);
    }

    const existingPathway = sitePathwayTotals.get(outcome.pathway);
    if (existingPathway !== undefined) {
      existingPathway.hi += outcome.hq;
      existingPathway.ilcr += outcome.ilcr;
      existingPathway.count += 1;
    } else {
      sitePathwayTotals.set(outcome.pathway, {
        hi: outcome.hq,
        ilcr: outcome.ilcr,
        count: 1,
      });
    }

    const toCanonical = UNIT_TO_MEDIUM_CANONICAL[outcome.concentrationUnit];
    const concCanonical = outcome.concentration * toCanonical;
    const cmaNcCanonical = outcome.cmaNonCancer !== null ? outcome.cmaNonCancer * toCanonical : null;
    const cmaCCanonical = outcome.cmaCancer !== null ? outcome.cmaCancer * toCanonical : null;
    const cmaCanonical = outcome.cma !== null ? outcome.cma * toCanonical : null;

    const groupKey = `${outcome.substanceKey}::${outcome.medium}`;
    let group = mediumGroups.get(groupKey);
    if (group === undefined) {
      group = {
        substanceKey: outcome.substanceKey,
        substanceName: outcome.substanceName,
        medium: outcome.medium,
        unitsObserved: new Set<ConcentrationUnit>([outcome.concentrationUnit]),
        maxObservedCanonical: concCanonical,
        bestSingleCmaCanonical: cmaCanonical,
        bestCmaNonCancerCanonical: cmaNcCanonical,
        bestCmaCancerCanonical: cmaCCanonical,
        governingEndpoint: outcome.governingEndpoint,
        governingPathway: outcome.pathway,
        governingReceptor: outcome.scenario,
        perReceptorPathwayBest: new Map(),
      };
      mediumGroups.set(groupKey, group);
    } else {
      group.unitsObserved.add(outcome.concentrationUnit);
      if (concCanonical > group.maxObservedCanonical) {
        group.maxObservedCanonical = concCanonical;
      }
      if (
        cmaNcCanonical !== null &&
        (group.bestCmaNonCancerCanonical === null || cmaNcCanonical < group.bestCmaNonCancerCanonical)
      ) {
        group.bestCmaNonCancerCanonical = cmaNcCanonical;
      }
      if (
        cmaCCanonical !== null &&
        (group.bestCmaCancerCanonical === null || cmaCCanonical < group.bestCmaCancerCanonical)
      ) {
        group.bestCmaCancerCanonical = cmaCCanonical;
      }
      if (
        cmaCanonical !== null &&
        (group.bestSingleCmaCanonical === null || cmaCanonical < group.bestSingleCmaCanonical)
      ) {
        group.bestSingleCmaCanonical = cmaCanonical;
        group.governingEndpoint = outcome.governingEndpoint;
        group.governingPathway = outcome.pathway;
        group.governingReceptor = outcome.scenario;
      }
    }

    let receptorPathwayMap = group.perReceptorPathwayBest.get(outcome.scenario);
    if (receptorPathwayMap === undefined) {
      receptorPathwayMap = new Map();
      group.perReceptorPathwayBest.set(outcome.scenario, receptorPathwayMap);
    }
    const prevBest = receptorPathwayMap.get(outcome.pathway);
    if (prevBest === undefined) {
      receptorPathwayMap.set(outcome.pathway, { cmaNc: cmaNcCanonical, cmaC: cmaCCanonical });
    } else {
      const nextNc =
        cmaNcCanonical === null
          ? prevBest.cmaNc
          : prevBest.cmaNc === null
            ? cmaNcCanonical
            : Math.min(prevBest.cmaNc, cmaNcCanonical);
      const nextC =
        cmaCCanonical === null
          ? prevBest.cmaC
          : prevBest.cmaC === null
            ? cmaCCanonical
            : Math.min(prevBest.cmaC, cmaCCanonical);
      receptorPathwayMap.set(outcome.pathway, { cmaNc: nextNc, cmaC: nextC });
    }
  }

  const byReceptor: ReceptorRiskSummary[] = [];
  const allExceedanceReasons: string[] = [];

  let siteTotalHI = 0;
  let siteTotalILCR = 0;
  let criticalReceptor: ReceptorScenario | null = null;
  let criticalReceptorSeverity = -1;
  let criticalReceptorDominantPathway: ExposurePathway | null = null;
  let allReceptorsAcceptable = true;

  for (const scenario of RECEPTOR_SCENARIOS) {
    const receptorOutcomes = receptorBuckets.get(scenario);
    if (receptorOutcomes === undefined || receptorOutcomes.length === 0) {
      continue;
    }

    let receptorHI = 0;
    let receptorILCR = 0;
    const perSubstance = new Map<string, { hi: number; ilcr: number }>();
    const perPathway = new Map<ExposurePathway, { hi: number; ilcr: number }>();

    for (const outcome of receptorOutcomes) {
      receptorHI += outcome.hq;
      receptorILCR += outcome.ilcr;

      const subStats = perSubstance.get(outcome.substanceKey);
      if (subStats !== undefined) {
        subStats.hi += outcome.hq;
        subStats.ilcr += outcome.ilcr;
      } else {
        perSubstance.set(outcome.substanceKey, { hi: outcome.hq, ilcr: outcome.ilcr });
      }

      const pathStats = perPathway.get(outcome.pathway);
      if (pathStats !== undefined) {
        pathStats.hi += outcome.hq;
        pathStats.ilcr += outcome.ilcr;
      } else {
        perPathway.set(outcome.pathway, { hi: outcome.hq, ilcr: outcome.ilcr });
      }
    }

    let maxSubstanceHI = 0;
    let maxSubstanceILCR = 0;
    const reasons: string[] = [];

    for (const [substanceKey, stats] of perSubstance.entries()) {
      if (stats.hi > maxSubstanceHI) {
        maxSubstanceHI = stats.hi;
      }
      if (stats.ilcr > maxSubstanceILCR) {
        maxSubstanceILCR = stats.ilcr;
      }
      if (!isWithinTarget(stats.ilcr, targetIndividualILCR)) {
        reasons.push(
          `[${scenario}] Individual carcinogenic risk for ${substanceKey} (${stats.ilcr.toExponential(3)}) exceeds target (${targetIndividualILCR.toExponential(1)}).`,
        );
      }
    }

    if (!isWithinTarget(receptorHI, targetCumulativeHI)) {
      reasons.push(
        `[${scenario}] Cumulative Hazard Index HI (${receptorHI.toFixed(4)}) exceeds target (${targetCumulativeHI.toFixed(2)}).`,
      );
    }

    if (!isWithinTarget(receptorILCR, targetCumulativeILCR)) {
      reasons.push(
        `[${scenario}] Cumulative ILCR (${receptorILCR.toExponential(3)}) exceeds cumulative target (${targetCumulativeILCR.toExponential(1)}).`,
      );
    }

    const receptorAcceptable = reasons.length === 0;
    if (!receptorAcceptable) {
      allReceptorsAcceptable = false;
      for (const reason of reasons) {
        allExceedanceReasons.push(reason);
      }
    }

    const receptorDominantPathway = selectDominantPathway(
      perPathway,
      targetCumulativeHI,
      targetIndividualILCR,
    );

    byReceptor.push({
      scenario,
      totalHI: receptorHI,
      totalILCR: receptorILCR,
      maxSubstanceHI,
      maxSubstanceILCR,
      riskAcceptable: receptorAcceptable,
      dominantPathway: receptorDominantPathway,
      pathwayCount: receptorOutcomes.length,
      exceedanceReasons: reasons,
    });

    if (receptorHI > siteTotalHI) {
      siteTotalHI = receptorHI;
    }
    if (receptorILCR > siteTotalILCR) {
      siteTotalILCR = receptorILCR;
    }

    const receptorSeverity = Math.max(
      receptorHI / targetCumulativeHI,
      maxSubstanceILCR / targetIndividualILCR,
      receptorILCR / targetCumulativeILCR,
    );

    if (receptorSeverity > criticalReceptorSeverity) {
      criticalReceptorSeverity = receptorSeverity;
      criticalReceptor = scenario;
      criticalReceptorDominantPathway = receptorDominantPathway;
    }
  }

  const byPathway: PathwayRiskSummary[] = [];
  for (const pathway of EXPOSURE_PATHWAYS) {
    const totals = sitePathwayTotals.get(pathway);
    if (totals === undefined) {
      continue;
    }
    const normalizedSeverityRatio = Math.max(
      totals.hi / targetCumulativeHI,
      totals.ilcr / targetIndividualILCR,
    );
    byPathway.push({
      pathway,
      totalHI: totals.hi,
      totalILCR: totals.ilcr,
      normalizedSeverityRatio,
      evaluationCount: totals.count,
    });
  }

  const dominantPathway =
    criticalReceptorDominantPathway ??
    selectDominantPathway(sitePathwayTotals, targetCumulativeHI, targetIndividualILCR);

  const recommendedRemediationTargets: SubstanceRemediationTarget[] = [];
  for (const group of mediumGroups.values()) {
    const singleObservedUnit =
      group.unitsObserved.size === 1 ? group.unitsObserved.values().next().value : undefined;
    const outputUnit: ConcentrationUnit =
      singleObservedUnit ?? MEDIUM_CANONICAL_UNIT[group.medium];
    const unitScale = UNIT_TO_MEDIUM_CANONICAL[outputUnit];

    const maxObserved = group.maxObservedCanonical / unitScale;
    const cma =
      group.bestSingleCmaCanonical !== null ? group.bestSingleCmaCanonical / unitScale : null;
    const cmaNonCancer =
      group.bestCmaNonCancerCanonical !== null
        ? group.bestCmaNonCancerCanonical / unitScale
        : null;
    const cmaCancer =
      group.bestCmaCancerCanonical !== null ? group.bestCmaCancerCanonical / unitScale : null;

    const combinedCanonical = computeCombinedMultiPathwayCmaCanonical(group.perReceptorPathwayBest);
    const combinedMultiPathwayCma =
      combinedCanonical !== null ? combinedCanonical / unitScale : null;

    const governingTarget = combinedMultiPathwayCma ?? cma;
    const remediationRequired =
      governingTarget !== null && !isWithinTarget(maxObserved, governingTarget);
    const requiredReductionPct =
      remediationRequired && governingTarget !== null && maxObserved > 0
        ? ((maxObserved - governingTarget) / maxObserved) * 100
        : 0;

    recommendedRemediationTargets.push({
      substanceKey: group.substanceKey,
      substanceName: group.substanceName,
      medium: group.medium,
      unit: outputUnit,
      maxObservedConcentration: maxObserved,
      cma,
      combinedMultiPathwayCma,
      cmaNonCancer,
      cmaCancer,
      governingEndpoint: group.governingEndpoint,
      governingPathway: group.governingPathway,
      governingReceptor: group.governingReceptor,
      remediationRequired,
      requiredReductionPct,
    });
  }

  return {
    normativeFramework: NORMATIVE_FRAMEWORK_LABEL,
    evaluatedCount: outcomes.length,
    outcomes,
    totalHI: siteTotalHI,
    totalILCR: siteTotalILCR,
    targetCumulativeHI,
    targetIndividualILCR,
    targetCumulativeILCR,
    riskAcceptable: allReceptorsAcceptable,
    criticalReceptor,
    dominantPathway,
    byReceptor,
    byPathway,
    recommendedRemediationTargets,
    exceedanceReasons: allExceedanceReasons,
  };
}
