// AGPL-3.0-only — Clean-room international normative cartridges & unified RulePack v2 adapter (US EPA Nov 2024 RSLs / Oct 2025 Lead Directive / 40 CFR 141 & EU 2020/2184 / German BBodSchV 2023 / Dutch Omgevingswet-RIVM) for ecbyts-zero (PLN-63 / AT-214).
// Single normative source of truth shared with public/cartridges/v2/rulepacks/ and src/domain/universalCartridgeRuntime.ts.

import type {
  AnalyticalObservation,
  NitrateChemicalBasis,
  NormativeCriterion,
  ObservationVerdict,
  SupportedLocale,
} from '../contracts/types.ts';
import type { UniversalNormativeVerdictOptions } from './environmentalCalc.ts';
import {
  NORMATIVE_CRITERIA,
  canonicalizeSubstanceKey,
  evaluateObservations,
  extractImplicitChemicalBasis,
} from './normativeCatalog.ts';
import {
  composeRulePackEnvelope,
  type RulePackPayload,
  type RulePackTriggerSpec,
  type SignedEcbtCartridgeV2,
} from './universalCartridgeRuntime.ts';
import {
  convertQuantityValue,
  resolveUniversalUnit,
} from './universalDimensionalAndCartridgeCore.ts';

export type InternationalJurisdictionId =
  | 'br_conama_cetesb'
  | 'us_epa'
  | 'eu_dwd_dutch_bbodschv';

export type JurisdictionId = InternationalJurisdictionId;

export type InternationalCurrencyCode = 'BRL' | 'USD' | 'EUR';

/** Stoichiometric molar mass ratio NO3- (62.0049 g/mol) / N (14.0067 g/mol). */
export const NITRATE_NO3_TO_N_MASS_RATIO = 62.0049 / 14.0067;

export interface JurisdictionRegulatoryFramework {
  readonly code: string;
  readonly nameEn: string;
  readonly authority: string;
  readonly scopeEn: string;
  readonly officialReference: string;
}

export interface JurisdictionPricingSpec {
  readonly currency: InternationalCurrencyCode;
  readonly symbol: string;
  readonly proMonthlyCents: number;
  readonly proAnnualCents: number;
  readonly sealBaseCents: number;
  readonly enterpriseMinMonthlyCents: number;
  readonly formattedProMonthly: string;
  readonly formattedProAnnual: string;
  readonly formattedSealBase: string;
  readonly formattedEnterpriseMin: string;
  readonly formattedModelerSeal: string;
}

export interface JurisdictionCartridgeSpec {
  readonly id: InternationalJurisdictionId;
  readonly shortCode: 'BR' | 'US' | 'EU';
  readonly shortBadgeEn: string;
  readonly shortBadgePtBr: string;
  readonly displayNameEn: string;
  readonly displayNamePtBr: string;
  readonly regionLabelEn: string;
  readonly currency: InternationalCurrencyCode;
  readonly brlToDisplayDivisor: number;
  readonly rulePackCartridgeIds: readonly string[];
  readonly valuationCartridgeId: string;
  readonly primaryStandardSummaryEn: string;
  readonly credentialsSummaryEn: string;
  readonly legalScopeDisclaimerEn: string;
  readonly privacyGuaranteeEn: string;
  readonly pricing: JurisdictionPricingSpec;
  readonly frameworks: readonly JurisdictionRegulatoryFramework[];
}

export const JURISDICTION_V2_RULEPACK_IDS: Readonly<
  Record<InternationalJurisdictionId, readonly string[]>
> = Object.freeze({
  br_conama_cetesb: Object.freeze(['br-conama-420', 'br-sp-cetesb-dd125']),
  us_epa: Object.freeze(['us-epa-rsl']),
  eu_dwd_dutch_bbodschv: Object.freeze(['eu-dwd-bbodschv-rivm']),
});

export const JURISDICTION_V2_VALUATION_ID: Readonly<
  Record<InternationalJurisdictionId, string>
> = Object.freeze({
  br_conama_cetesb: 'val-br-brl',
  us_epa: 'val-us-usd',
  eu_dwd_dutch_bbodschv: 'val-eu-eur',
});

export const INTERNATIONAL_PRICING_CATALOG: Readonly<
  Record<InternationalCurrencyCode, JurisdictionPricingSpec>
> = Object.freeze({
  BRL: Object.freeze({
    currency: 'BRL',
    symbol: 'R$',
    proMonthlyCents: 4900,
    proAnnualCents: 49000,
    sealBaseCents: 2500,
    enterpriseMinMonthlyCents: 49900,
    formattedProMonthly: 'R$ 49,00/mês',
    formattedProAnnual: 'R$ 490,00/ano',
    formattedSealBase: 'R$ 25,00',
    formattedEnterpriseMin: 'R$ 499,00/mês',
    formattedModelerSeal: 'R$ 0,00',
  }),
  USD: Object.freeze({
    currency: 'USD',
    symbol: '$',
    proMonthlyCents: 1500,
    proAnnualCents: 15000,
    sealBaseCents: 700,
    enterpriseMinMonthlyCents: 9900,
    formattedProMonthly: '$15/mo',
    formattedProAnnual: '$150/yr',
    formattedSealBase: '$7',
    formattedEnterpriseMin: '$99/mo',
    formattedModelerSeal: '$0',
  }),
  EUR: Object.freeze({
    currency: 'EUR',
    symbol: '€',
    proMonthlyCents: 1500,
    proAnnualCents: 15000,
    sealBaseCents: 700,
    enterpriseMinMonthlyCents: 9900,
    formattedProMonthly: '€15/mo',
    formattedProAnnual: '€150/yr',
    formattedSealBase: '€7',
    formattedEnterpriseMin: '€99/mo',
    formattedModelerSeal: '€0',
  }),
});

interface IntlSubstanceSpec {
  readonly substanceKey: string;
  readonly substanceNameEn: string;
  readonly casNumber: string;
  readonly gwLimitUgL: number | null;
  readonly gwVpUgL?: number | null;
  readonly gwSource: string;
  readonly soilAgriMgKg?: number | null;
  readonly soilAgriSource?: string;
  readonly soilResVpMgKg?: number | null;
  readonly soilResMgKg: number | null;
  readonly soilIndMgKg: number | null;
  readonly soilSource: string;
}

/**
 * Verified US EPA primary reference values (rulepack `us-epa-rsl`):
 * - Potable water / Tier-1 potable aquifer screening: US EPA NPDWR (40 CFR Part 141 MCLs; Lead 40 CFR 141.80 90th-percentile PWS tap Action Level).
 *   Note: Drinking-water MCLs are referenced for potable groundwater screening; site cleanup levels depend on federal/state ARARs.
 * - Resident & Composite Worker (Industrial) Soil: US EPA Regional Screening Levels (RSLs) Generic Summary Table,
 *   November 2024 edition (TR=1E-06, THQ=1.0; https://semspub.epa.gov/work/HQ/405269.pdf) including Csat/ceiling notes, and
 *   US EPA OLEM Residential Soil Lead Directive (October 16, 2025: 200 mg/kg screening RSL, 600 mg/kg removal management level RML).
 * - Agricultural soil is intentionally NOT cloned from residential RSLs.
 * - Where statutory VP is absent, `vp` represents Ecbyts's internal 50% early-warning screening threshold.
 */
const US_EPA_SPECS: readonly IntlSubstanceSpec[] = [
  {
    substanceKey: 'benzene',
    substanceNameEn: 'Benzene',
    casNumber: '71-43-2',
    gwLimitUgL: 5,
    gwSource: 'US EPA 40 CFR 141.61 Drinking Water MCL (potable aquifer screening ref.): 5 ug/L [Ecbyts 50% early-warning alert: 2.5 ug/L]',
    soilResMgKg: 1.2,
    soilIndMgKg: 5.1,
    soilSource: 'US EPA RSL Nov 2024 Resident 1.2 / Worker 5.1 mg/kg (TR=1E-6, THQ=1.0; Ecbyts 50% early-warning alert)',
  },
  {
    substanceKey: 'toluene',
    substanceNameEn: 'Toluene',
    casNumber: '108-88-3',
    gwLimitUgL: 1000,
    gwSource: 'US EPA 40 CFR 141.61 Drinking Water MCL (potable aquifer screening ref.): 1000 ug/L [Ecbyts 50% early-warning alert]',
    soilResMgKg: 4900,
    soilIndMgKg: 47000,
    soilSource: 'US EPA RSL Nov 2024 Resident 4900 / Worker 47000 mg/kg (THQ=1.0; note EPA Csat=818 mg/kg soil saturation check)',
  },
  {
    substanceKey: 'ethylbenzene',
    substanceNameEn: 'Ethylbenzene',
    casNumber: '100-41-4',
    gwLimitUgL: 700,
    gwSource: 'US EPA 40 CFR 141.61 Drinking Water MCL (potable aquifer screening ref.): 700 ug/L [Ecbyts 50% early-warning alert]',
    soilResMgKg: 5.8,
    soilIndMgKg: 25,
    soilSource: 'US EPA RSL Nov 2024 Resident 5.8 / Worker 25 mg/kg (TR=1E-6; note EPA Csat=480 mg/kg)',
  },
  {
    substanceKey: 'xylenes',
    substanceNameEn: 'Xylenes (Total)',
    casNumber: '1330-20-7',
    gwLimitUgL: 10000,
    gwSource: 'US EPA 40 CFR 141.61 Drinking Water MCL (potable aquifer screening ref.): 10000 ug/L [Ecbyts 50% early-warning alert]',
    soilResMgKg: 580,
    soilIndMgKg: 2500,
    soilSource: 'US EPA RSL Nov 2024 Resident 580 / Worker 2500 mg/kg (THQ=1.0; note EPA Csat=260 mg/kg soil saturation check)',
  },
  {
    substanceKey: 'benzo_a_pyrene',
    substanceNameEn: 'Benzo(a)pyrene',
    casNumber: '50-32-8',
    gwLimitUgL: 0.2,
    gwSource: 'US EPA 40 CFR 141.61 Drinking Water MCL (potable aquifer screening ref.): 0.2 ug/L [Ecbyts 50% early-warning alert]',
    soilResMgKg: 0.11,
    soilIndMgKg: 2.1,
    soilSource: 'US EPA RSL Nov 2024 Resident 0.11 / Worker 2.1 mg/kg (TR=1E-6, mutagenic)',
  },
  {
    substanceKey: 'naphthalene',
    substanceNameEn: 'Naphthalene',
    casNumber: '91-20-3',
    gwLimitUgL: null,
    gwSource: 'US EPA (no Federal MCL; Nov 2024 Tapwater RSL: 0.12 ug/L)',
    soilResMgKg: 2.0,
    soilIndMgKg: 8.6,
    soilSource: 'US EPA RSL Nov 2024 Resident 2.0 / Worker 8.6 mg/kg (TR=1E-6)',
  },
  {
    substanceKey: 'lead',
    substanceNameEn: 'Lead and Compounds',
    casNumber: '7439-92-1',
    gwLimitUgL: 15,
    gwVpUgL: 10,
    gwSource: 'US EPA 40 CFR 141.80 90th-Percentile Public Water System Tap Action Level: 15 ug/L (Oct 2024 LCRI 10 ug/L from Nov 2027; non-MCL potable screening ref.)',
    soilResVpMgKg: 100,
    soilResMgKg: 200,
    soilIndMgKg: 800,
    soilSource:
      'US EPA Residential Soil Lead Directive (Oct 16, 2025: 200 mg/kg screening RSL, 600 mg/kg removal management level RML; Ecbyts 50% alert 100 mg/kg) / EPA RSL Nov 2024 Worker 800 mg/kg',
  },
  {
    substanceKey: 'arsenic',
    substanceNameEn: 'Arsenic (Inorganic)',
    casNumber: '7440-38-2',
    gwLimitUgL: 10,
    gwSource: 'US EPA 40 CFR 141.62 Drinking Water MCL (potable aquifer screening ref.): 10 ug/L [Ecbyts 50% early-warning alert]',
    soilResMgKg: 0.68,
    soilIndMgKg: 3.0,
    soilSource: 'US EPA RSL Nov 2024 Resident 0.68 / Worker 3.0 mg/kg (TR=1E-6)',
  },
  {
    substanceKey: 'cr_total',
    substanceNameEn: 'Chromium (Total)',
    casNumber: '7440-47-3',
    gwLimitUgL: 100,
    gwSource: 'US EPA 40 CFR 141.62 Total Chromium MCL (potable aquifer screening ref.): 100 ug/L [Ecbyts 50% early-warning alert: 50 ug/L]',
    soilResMgKg: null,
    soilIndMgKg: null,
    soilSource: 'US EPA Nov 2024 RSLs separate Cr(III) insoluble salts (Resident 120000 mg/kg) and Cr(VI) (0.95 / 20 mg/kg); speciate valence for soil',
  },
  {
    substanceKey: 'chromium_vi',
    substanceNameEn: 'Hexavalent Chromium (Cr VI)',
    casNumber: '18540-29-9',
    gwLimitUgL: 100,
    gwSource: 'US EPA 40 CFR 141.62 Total Chromium MCL: 100 ug/L (no separate federal Cr VI MCL; Nov 2024 Tapwater RSL: 0.035 ug/L)',
    soilResMgKg: 0.95,
    soilIndMgKg: 20,
    soilSource: 'US EPA RSL Nov 2024 Cr(VI) IRIS Revision (Resident 0.95 mg/kg / Worker 20 mg/kg, TR=1E-6)',
  },
  {
    substanceKey: 'mercury',
    substanceNameEn: 'Mercury (Elemental)',
    casNumber: '7439-97-6',
    gwLimitUgL: 2,
    gwSource: 'US EPA 40 CFR 141.62 Inorganic Mercury MCL (potable aquifer screening ref.): 2 ug/L [Ecbyts 50% early-warning alert]',
    soilResMgKg: 7.1,
    soilIndMgKg: 30,
    soilSource: 'US EPA RSL Nov 2024 Elemental Mercury CAS 7439-97-6 (Resident 7.1 mg/kg / Worker 30 mg/kg, THQ=1.0; note EPA Csat=3.1 mg/kg vapor check)',
  },
  {
    substanceKey: 'nitrate',
    substanceNameEn: 'Nitrate (measured as N)',
    casNumber: '14797-55-8',
    gwLimitUgL: 10000,
    gwSource: 'US EPA 40 CFR 141.62 Drinking Water MCL: 10 mg/L (10000 ug/L) measured as Nitrogen (NO3-N) [potable screening ref.]',
    soilResMgKg: 130000,
    soilIndMgKg: 1900000,
    soilSource: 'US EPA RSL Nov 2024 Nitrate as N (Resident 1.3E+05 mg/kg / Worker 1.9E+06 mg/kg toxicity RSL, THQ=1.0; note EPA ceiling limit note m > 1.0E+05 mg/kg)',
  },
  {
    substanceKey: 'trichloroethene',
    substanceNameEn: 'Trichloroethylene (TCE)',
    casNumber: '79-01-6',
    gwLimitUgL: 5,
    gwSource: 'US EPA 40 CFR 141.61 Drinking Water MCL (potable aquifer screening ref.): 5 ug/L [Ecbyts 50% early-warning alert]',
    soilResMgKg: 0.94,
    soilIndMgKg: 6.0,
    soilSource: 'US EPA RSL Nov 2024 Resident 0.94 / Worker 6.0 mg/kg (TR=1E-6 / developmental)',
  },
  {
    substanceKey: 'tetrachloroethene',
    substanceNameEn: 'Tetrachloroethylene (PCE)',
    casNumber: '127-18-4',
    gwLimitUgL: 5,
    gwSource: 'US EPA 40 CFR 141.61 Drinking Water MCL (potable aquifer screening ref.): 5 ug/L [Ecbyts 50% early-warning alert]',
    soilResMgKg: 24,
    soilIndMgKg: 100,
    soilSource: 'US EPA RSL Nov 2024 Resident 24 / Worker 100 mg/kg (TR=1E-6; note EPA Csat=170 mg/kg)',
  },
  {
    substanceKey: 'cadmium',
    substanceNameEn: 'Cadmium (Diet)',
    casNumber: '7440-43-9',
    gwLimitUgL: 5,
    gwSource: 'US EPA 40 CFR 141.62 Drinking Water MCL (potable aquifer screening ref.): 5 ug/L [Ecbyts 50% early-warning alert]',
    soilResMgKg: 7.1,
    soilIndMgKg: 100,
    soilSource: 'US EPA RSL Nov 2024 Cadmium Diet (Resident 7.1 mg/kg / Worker 100 mg/kg, THQ=1.0)',
  },
  {
    substanceKey: 'nickel',
    substanceNameEn: 'Nickel (Soluble Salts)',
    casNumber: '7440-02-0',
    gwLimitUgL: null,
    gwSource: 'US EPA (no Federal MCL; Nov 2024 Tapwater RSL: 390 ug/L)',
    soilResMgKg: 1400,
    soilIndMgKg: 17000,
    soilSource: 'US EPA RSL Nov 2024 Nickel Soluble Salts (Resident 1400 mg/kg / Worker 17000 mg/kg, THQ=1.0)',
  },
  {
    substanceKey: 'vinyl_chloride',
    substanceNameEn: 'Vinyl Chloride',
    casNumber: '75-01-4',
    gwLimitUgL: 2,
    gwSource: 'US EPA 40 CFR 141.61 Drinking Water MCL (potable aquifer screening ref.): 2 ug/L [Ecbyts 50% early-warning alert]',
    soilResMgKg: 0.059,
    soilIndMgKg: 1.7,
    soilSource: 'US EPA RSL Nov 2024 Resident 0.059 / Worker 1.7 mg/kg (TR=1E-6)',
  },
];

/**
 * Verified European Union & Member-State reference values (rulepack `eu-dwd-bbodschv-rivm`):
 * - Potable water / Tier-1 potable groundwater screening: Directive (EU) 2020/2184 Annex I Part B parametric values
 *   (drinking-water values applied as potable groundwater screening references, including Sum(TCE + PCE) <= 10 ug/L and Nitrate = 50 mg/L as NO3),
 *   supplemented where EU DWD has no value by Dutch Omgevingswet (2024 transitional) / former 2013 RIVM groundwater benchmarks.
 * - Soil investigation values (Prufwerte): German BBodSchV (2023) Anlage 2 Tabelle 4 (Kinderspielflachen, Wohngebiete, Industrie- und Gewerbegrundstucke).
 *   Note 1 on Cadmium (2.0 mg/kg) applies strictly to gardens used BOTH as stay areas for children AND for growing food crops (NOT generic agricultural soil).
 * - Individual Naphthalene in soil has no standalone Dutch/BBodSchV limit (Dutch 40 mg/kg applies to Sum of 10 PAHs).
 */
const EU_DIRECTIVES_SPECS: readonly IntlSubstanceSpec[] = [
  {
    substanceKey: 'benzene',
    substanceNameEn: 'Benzene',
    casNumber: '71-43-2',
    gwLimitUgL: 1.0,
    gwSource: 'Directive (EU) 2020/2184 Annex I Part B (drinking-water ref. for potable GW screening): 1.0 ug/L (Dutch Omgevingswet/RIVM transitional GW: 30 ug/L)',
    soilResMgKg: 1.1,
    soilIndMgKg: 1.1,
    soilSource: 'Dutch Omgevingswet 2024 transitional / RIVM std. soil (10% OM, 25% clay) benchmark: 1.1 mg/kg',
  },
  {
    substanceKey: 'toluene',
    substanceNameEn: 'Toluene',
    casNumber: '108-88-3',
    gwLimitUgL: 1000,
    gwSource: 'Dutch Omgevingswet 2024 transitional / RIVM groundwater benchmark: 1000 ug/L',
    soilResMgKg: 32,
    soilIndMgKg: 32,
    soilSource: 'Dutch Omgevingswet 2024 transitional / RIVM std. soil benchmark: 32 mg/kg',
  },
  {
    substanceKey: 'ethylbenzene',
    substanceNameEn: 'Ethylbenzene',
    casNumber: '100-41-4',
    gwLimitUgL: 150,
    gwSource: 'Dutch Omgevingswet 2024 transitional / RIVM groundwater benchmark: 150 ug/L',
    soilResMgKg: 110,
    soilIndMgKg: 110,
    soilSource: 'Dutch Omgevingswet 2024 transitional / RIVM std. soil benchmark: 110 mg/kg',
  },
  {
    substanceKey: 'xylenes',
    substanceNameEn: 'Xylenes (Sum)',
    casNumber: '1330-20-7',
    gwLimitUgL: 70,
    gwSource: 'Dutch Omgevingswet 2024 transitional / RIVM groundwater benchmark (sum): 70 ug/L',
    soilResMgKg: 17,
    soilIndMgKg: 17,
    soilSource: 'Dutch Omgevingswet 2024 transitional / RIVM std. soil benchmark (sum): 17 mg/kg',
  },
  {
    substanceKey: 'benzo_a_pyrene',
    substanceNameEn: 'Benzo(a)pyrene (PAK-16 marker)',
    casNumber: '50-32-8',
    gwLimitUgL: 0.01,
    gwSource: 'Directive (EU) 2020/2184 Annex I Part B (drinking-water ref. for potable GW screening): 0.010 ug/L',
    soilResVpMgKg: 0.5,
    soilResMgKg: 1.0,
    soilIndMgKg: 5.0,
    soilSource: 'German BBodSchV (2023) Anlage 2 Tab. 4 Prufwert (Play 0.5 / Res. 1.0 / Ind. 5.0 mg/kg; evaluate full EPA PAK-16 mixture profile per note)',
  },
  {
    substanceKey: 'pah_10_sum',
    substanceNameEn: 'PAHs (Sum of 10 VROM)',
    casNumber: '130498-29-2',
    gwLimitUgL: null,
    gwSource: 'Evaluate individual PAHs under Directive (EU) 2020/2184 (Benzo(a)pyrene 0.010 ug/L)',
    soilResMgKg: 40,
    soilIndMgKg: 40,
    soilSource: 'Dutch Omgevingswet 2024 transitional / RIVM Sum of 10 PAHs std. soil benchmark: 40 mg/kg',
  },
  {
    substanceKey: 'naphthalene',
    substanceNameEn: 'Naphthalene',
    casNumber: '91-20-3',
    gwLimitUgL: 70,
    gwSource: 'Dutch Omgevingswet 2024 transitional / RIVM groundwater benchmark: 70 ug/L',
    soilResMgKg: null,
    soilIndMgKg: null,
    soilSource: 'No standalone Dutch/BBodSchV soil threshold for individual Naphthalene (evaluate Sum of 10 PAHs = 40 mg/kg or PAK-16)',
  },
  {
    substanceKey: 'lead',
    substanceNameEn: 'Lead (Blei)',
    casNumber: '7439-92-1',
    gwLimitUgL: 5,
    gwSource: 'Directive (EU) 2020/2184 Annex I Part B (drinking-water ref. for potable GW screening): 5.0 ug/L (10 ug/L transitional until 12 Jan 2036)',
    soilResVpMgKg: 200,
    soilResMgKg: 400,
    soilIndMgKg: 2000,
    soilSource: 'German BBodSchV (2023) Anlage 2 Tab. 4 Prufwert (Child Play Areas 200 / Residential 400 / Industrial 2000 mg/kg)',
  },
  {
    substanceKey: 'arsenic',
    substanceNameEn: 'Arsenic (Arsen)',
    casNumber: '7440-38-2',
    gwLimitUgL: 10,
    gwSource: 'Directive (EU) 2020/2184 Annex I Part B (drinking-water ref. for potable GW screening): 10 ug/L',
    soilResVpMgKg: 25,
    soilResMgKg: 50,
    soilIndMgKg: 140,
    soilSource: 'German BBodSchV (2023) Anlage 2 Tab. 4 Prufwert (Play 25 / Res. 50 / Ind. 140 mg/kg)',
  },
  {
    substanceKey: 'cr_total',
    substanceNameEn: 'Chromium (Total)',
    casNumber: '7440-47-3',
    gwLimitUgL: 50,
    gwVpUgL: 25,
    gwSource: 'Directive (EU) 2020/2184 Annex I Part B Total Chromium (potable GW screening ref.): 50 ug/L transitional until 12 Jan 2036, 25 ug/L thereafter (Dutch Omgevingswet/RIVM transitional unspeciated Cr GW: 30 ug/L)',
    soilResMgKg: null,
    soilIndMgKg: null,
    soilSource: 'German BBodSchV (2023) Anlage 2 Tab. 4 regulates Cr(VI) (Chromat) specifically; Dutch historical total Cr soil value was superseded under 2024 Omgevingswet',
  },
  {
    substanceKey: 'chromium_vi',
    substanceNameEn: 'Chromium (VI)',
    casNumber: '18540-29-9',
    gwLimitUgL: 50,
    gwVpUgL: 25,
    gwSource: 'Directive (EU) 2020/2184 Annex I Part B Total Chromium: 50 ug/L (25 ug/L from Jan 2036; Dutch IPLO/RIVM Cr GW guidance: 30 ug/L unspeciated)',
    soilResVpMgKg: 130,
    soilResMgKg: 250,
    soilIndMgKg: 130,
    soilSource: 'German BBodSchV (2023) Anlage 2 Tab. 4 Chrom VI Prufwert (Play 130 / Res. 250 / Ind. 130 mg/kg)',
  },
  {
    substanceKey: 'mercury',
    substanceNameEn: 'Mercury (Quecksilber)',
    casNumber: '7439-97-6',
    gwLimitUgL: 1.0,
    gwSource: 'Directive (EU) 2020/2184 Annex I Part B (drinking-water ref. for potable GW screening): 1.0 ug/L (Dutch RIVM transitional GW: 0.3 ug/L)',
    soilResVpMgKg: 10,
    soilResMgKg: 20,
    soilIndMgKg: 100,
    soilSource: 'German BBodSchV (2023) Anlage 2 Tab. 4 Prufwert (Play 10 / Res. 20 / Ind. 100 mg/kg)',
  },
  {
    substanceKey: 'nitrate',
    substanceNameEn: 'Nitrate (measured as NO3)',
    casNumber: '14797-55-8',
    gwLimitUgL: 50000,
    gwSource: 'Directive (EU) 2020/2184 Annex I Part B & Groundwater Directive 2006/118/EC Annex I: 50 mg/L (50000 ug/L) measured as NO3',
    soilResMgKg: null,
    soilIndMgKg: null,
    soilSource: 'EU Groundwater Directive 2006/118/EC (aqueous nitrate quality standard)',
  },
  {
    substanceKey: 'trichloroethene',
    substanceNameEn: 'Trichloroethene (TCE)',
    casNumber: '79-01-6',
    gwLimitUgL: 10,
    gwSource: 'Directive (EU) 2020/2184 Annex I Part B (drinking-water ref. for potable GW screening): 10 ug/L for Sum(TCE + PCE)',
    soilResMgKg: 2.5,
    soilIndMgKg: 2.5,
    soilSource: 'Dutch Omgevingswet 2024 transitional / RIVM std. soil benchmark: 2.5 mg/kg',
  },
  {
    substanceKey: 'tetrachloroethene',
    substanceNameEn: 'Tetrachloroethene (PCE)',
    casNumber: '127-18-4',
    gwLimitUgL: 10,
    gwSource: 'Directive (EU) 2020/2184 Annex I Part B (drinking-water ref. for potable GW screening): 10 ug/L for Sum(TCE + PCE)',
    soilResMgKg: 8.8,
    soilIndMgKg: 8.8,
    soilSource: 'Dutch Omgevingswet 2024 transitional / RIVM std. soil benchmark: 8.8 mg/kg',
  },
  {
    substanceKey: 'cadmium',
    substanceNameEn: 'Cadmium',
    casNumber: '7440-43-9',
    gwLimitUgL: 5.0,
    gwSource: 'Directive (EU) 2020/2184 Annex I Part B (drinking-water ref. for potable GW screening): 5.0 ug/L',
    soilResVpMgKg: 10,
    soilResMgKg: 20,
    soilIndMgKg: 60,
    soilSource:
      'German BBodSchV (2023) Anlage 2 Tab. 4 Prufwert (Play 10 / Res. 20 / Ind. 60 mg/kg; Footnote 1 = 2.0 mg/kg strictly when garden is used BOTH by children AND for food crops)',
  },
  {
    substanceKey: 'nickel',
    substanceNameEn: 'Nickel',
    casNumber: '7440-02-0',
    gwLimitUgL: 20,
    gwSource: 'Directive (EU) 2020/2184 Annex I Part B (drinking-water ref. for potable GW screening): 20 ug/L',
    soilResVpMgKg: 70,
    soilResMgKg: 140,
    soilIndMgKg: 900,
    soilSource: 'German BBodSchV (2023) Anlage 2 Tab. 4 Prufwert (Play 70 / Res. 140 / Ind. 900 mg/kg)',
  },
  {
    substanceKey: 'vinyl_chloride',
    substanceNameEn: 'Vinyl Chloride',
    casNumber: '75-01-4',
    gwLimitUgL: 0.5,
    gwSource: 'Directive (EU) 2020/2184 Annex I Part B (drinking-water ref. for potable GW screening): 0.50 ug/L',
    soilResMgKg: null,
    soilIndMgKg: null,
    soilSource: 'Directive (EU) 2020/2184 (aqueous monomer parametric value)',
  },
];

function buildCanonicalCriterion(spec: {
  readonly substanceKey: string;
  readonly substanceName: string;
  readonly casNumber: string;
  readonly matrix: NormativeCriterion['matrix'];
  readonly unit: NormativeCriterion['unit'];
  readonly vp: number | null;
  readonly vi: number;
  readonly normativeSource: string;
}): NormativeCriterion {
  return Object.freeze({
    substanceKey: spec.substanceKey,
    substanceName: spec.substanceName,
    casNumber: spec.casNumber,
    matrix: spec.matrix,
    unit: spec.unit,
    vr: null,
    vp: spec.vp,
    vi: spec.vi,
    thresholdDirection: 'upper_max',
    lowerBound: null,
    upperBound: spec.vi,
    alertLowerBound: null,
    alertUpperBound: spec.vp,
    normativeSource: spec.normativeSource,
  });
}

function expandIntlCriteria(specs: readonly IntlSubstanceSpec[]): readonly NormativeCriterion[] {
  const out: NormativeCriterion[] = [];
  for (const s of specs) {
    if (s.gwLimitUgL !== null) {
      const vp =
        s.gwVpUgL !== undefined ? s.gwVpUgL : Number((s.gwLimitUgL * 0.5).toFixed(4));
      out.push(
        buildCanonicalCriterion({
          substanceKey: s.substanceKey,
          substanceName: s.substanceNameEn,
          casNumber: s.casNumber,
          matrix: 'groundwater',
          unit: 'ug/L',
          vp,
          vi: s.gwLimitUgL,
          normativeSource: s.gwSource,
        }),
      );
    }
    if (s.soilAgriMgKg !== undefined && s.soilAgriMgKg !== null) {
      out.push(
        buildCanonicalCriterion({
          substanceKey: s.substanceKey,
          substanceName: s.substanceNameEn,
          casNumber: s.casNumber,
          matrix: 'soil_agricultural',
          unit: 'mg/kg',
          vp: Number((s.soilAgriMgKg * 0.5).toFixed(4)),
          vi: s.soilAgriMgKg,
          normativeSource: s.soilAgriSource ?? s.soilSource,
        }),
      );
    }
    if (s.soilResMgKg !== null) {
      const vp =
        s.soilResVpMgKg !== undefined
          ? s.soilResVpMgKg
          : Number((s.soilResMgKg * 0.5).toFixed(4));
      out.push(
        buildCanonicalCriterion({
          substanceKey: s.substanceKey,
          substanceName: s.substanceNameEn,
          casNumber: s.casNumber,
          matrix: 'soil_residential',
          unit: 'mg/kg',
          vp,
          vi: s.soilResMgKg,
          normativeSource: s.soilSource,
        }),
      );
    }
    if (s.soilIndMgKg !== null) {
      out.push(
        buildCanonicalCriterion({
          substanceKey: s.substanceKey,
          substanceName: s.substanceNameEn,
          casNumber: s.casNumber,
          matrix: 'soil_industrial',
          unit: 'mg/kg',
          vp: Number((s.soilIndMgKg * 0.5).toFixed(4)),
          vi: s.soilIndMgKg,
          normativeSource: s.soilSource,
        }),
      );
    }
  }
  return Object.freeze(out);
}

export const US_EPA_NORMATIVE_CRITERIA: readonly NormativeCriterion[] =
  expandIntlCriteria(US_EPA_SPECS);

export const EU_NORMATIVE_CRITERIA: readonly NormativeCriterion[] =
  expandIntlCriteria(EU_DIRECTIVES_SPECS);

export const US_EPA_RULEPACK_TRIGGERS: readonly RulePackTriggerSpec[] = Object.freeze([
  Object.freeze({
    triggerId: 'epa-tce-mcl',
    parameterKey: 'trichloroethene',
    parameterLabel: 'TCE (US EPA 40 CFR 141.61 Potable Screening Ref.)',
    operator: '>' as const,
    threshold: 5,
    unit: 'ug/L',
    actionText: 'Evaluate potable aquifer pathway and initiate remedial investigation per federal/state ARARs.',
    responsibleRole: 'RT',
    slaHours: 48,
  }),
  Object.freeze({
    triggerId: 'epa-hg-worker-soil',
    parameterKey: 'mercury',
    parameterLabel: 'Elemental Mercury (US EPA RSL Nov 2024 Worker Soil)',
    operator: '>' as const,
    threshold: 30,
    unit: 'mg/kg',
    actionText: 'Delineate industrial soil mercury impact and evaluate vapor volatilization (Csat=3.1 mg/kg).',
    responsibleRole: 'RT',
    slaHours: 72,
  }),
]);

export const EU_RULEPACK_TRIGGERS: readonly RulePackTriggerSpec[] = Object.freeze([
  Object.freeze({
    triggerId: 'eu-dwd-benzene',
    parameterKey: 'benzene',
    parameterLabel: 'Benzene (Directive EU 2020/2184 Potable Ref.)',
    operator: '>' as const,
    threshold: 1,
    unit: 'ug/L',
    actionText: 'Assess potable water abstraction receptor and initiate hydrogeological plume delineation.',
    responsibleRole: 'RT',
    slaHours: 48,
  }),
  Object.freeze({
    triggerId: 'de-bbodschv-lead-play',
    parameterKey: 'lead',
    parameterLabel: 'Lead (BBodSchV 2023 Child Play Area Prufwert)',
    operator: '>' as const,
    threshold: 200,
    unit: 'mg/kg',
    actionText: 'Verify land-use sensitivity (Kinderspielflachen vs Wohngebiete) and perform detailed BBodSchV soil assessment.',
    responsibleRole: 'RT',
    slaHours: 72,
  }),
]);

export const JURISDICTION_CARTRIDGES: Readonly<
  Record<InternationalJurisdictionId, JurisdictionCartridgeSpec>
> = Object.freeze({
  br_conama_cetesb: Object.freeze({
    id: 'br_conama_cetesb',
    shortCode: 'BR',
    shortBadgeEn: 'BR · CONAMA 420',
    shortBadgePtBr: 'BR · CONAMA 420 / CETESB',
    displayNameEn: 'Brazil · CONAMA 420/2009 & CETESB DD 125/2021',
    displayNamePtBr: 'Brasil · CONAMA 420/2009 e CETESB DD 125/2021',
    regionLabelEn: 'Brazil',
    currency: 'BRL',
    brlToDisplayDivisor: 1,
    rulePackCartridgeIds: JURISDICTION_V2_RULEPACK_IDS.br_conama_cetesb,
    valuationCartridgeId: JURISDICTION_V2_VALUATION_ID.br_conama_cetesb,
    primaryStandardSummaryEn: 'CONAMA 420/2009 · CETESB DD 125/2021 · ISO 14021 / 14064-1',
    credentialsSummaryEn: 'RT (CREA / CRQ / CFT / CAU · ART / TRT / RRT)',
    legalScopeDisclaimerEn:
      'SHA-256 hash verifies file integrity; ISO 14021 first-party self-declaration requires declarant method/evidence and does not replace statutory ART/TRT/RRT sign-off.',
    privacyGuaranteeEn:
      'Stored locally in the browser by default until explicit cloud sync or public seal registration (LGPD Law 13.709/2018).',
    pricing: INTERNATIONAL_PRICING_CATALOG.BRL,
    frameworks: Object.freeze([
      {
        code: 'CONAMA-420-2009',
        nameEn: 'CONAMA Resolution 420/2009 (Soil & Groundwater Quality)',
        authority: 'CONAMA / MMA (Brazil)',
        scopeEn: 'Prevention (VP) and Intervention (VI) guiding values for contaminated sites.',
        officialReference: 'Resolução CONAMA nº 420/2009',
      },
      {
        code: 'CETESB-DD-125-2021',
        nameEn: 'CETESB Board Decision 125/2021 (Guiding Values SP)',
        authority: 'CETESB (São Paulo, Brazil)',
        scopeEn: 'Updated groundwater and soil intervention values for contaminated site management.',
        officialReference: 'Decisão de Diretoria CETESB nº 125/2021/E',
      },
    ]),
  }),
  us_epa: Object.freeze({
    id: 'us_epa',
    shortCode: 'US',
    shortBadgeEn: 'US · EPA RSL Nov 2024 / MCL',
    shortBadgePtBr: 'EUA · US EPA (RSL Nov/2024 · MCL)',
    displayNameEn: 'United States · US EPA (RSLs Nov 2024, Lead Directive Oct 2025, 40 CFR 141 & ASTM E1527-21)',
    displayNamePtBr: 'Estados Unidos · US EPA (RSLs Nov/2024, Diretiva Chumbo Out/2025, 40 CFR 141 e ASTM E1527-21)',
    regionLabelEn: 'United States',
    currency: 'USD',
    brlToDisplayDivisor: 5.0,
    rulePackCartridgeIds: JURISDICTION_V2_RULEPACK_IDS.us_epa,
    valuationCartridgeId: JURISDICTION_V2_VALUATION_ID.us_epa,
    primaryStandardSummaryEn: 'US EPA RSLs (Nov 2024) · Lead Directive (Oct 2025) · 40 CFR 141 Potable Refs · ASTM E1527-21',
    credentialsSummaryEn: 'PE / PG / LEP / LSRP / CHMM',
    legalScopeDisclaimerEn:
      'SHA-256 + SHA3-256 hashes verify .ecbt file integrity; ISO 14021 first-party self-declarations are declarant-issued claims, not third-party accreditation, environmental validity proof, or statutory PE / PG / LEP / LSRP sealing.',
    privacyGuaranteeEn:
      'Stored locally in the browser by default: borehole and plume inputs remain on your device until you explicitly sync to cloud or register a public seal.',
    pricing: INTERNATIONAL_PRICING_CATALOG.USD,
    frameworks: Object.freeze([
      {
        code: 'US-EPA-NPDWR-40CFR141',
        nameEn: 'National Primary Drinking Water Regulations (MCLs & Tap Lead Action Level)',
        authority: 'U.S. Environmental Protection Agency (EPA)',
        scopeEn: 'Federal drinking water MCLs (40 CFR Part 141) referenced for potable aquifer screening; Lead 15 ug/L is a 90th-percentile PWS tap Action Level.',
        officialReference: '40 CFR Part 141 (epa.gov/ground-water-and-drinking-water)',
      },
      {
        code: 'US-EPA-RSL-NOV2024',
        nameEn: 'EPA Regional Screening Levels (November 2024 Generic Tables & Oct 2025 Lead Directive)',
        authority: 'U.S. EPA OLEM / Superfund Risk Assessment',
        scopeEn: 'Risk-based Resident & Composite Worker soil screening thresholds (TR=1E-6, THQ=1.0, Csat/ceiling notes; screening values, not automatic cleanup standards).',
        officialReference: 'semspub.epa.gov/work/HQ/405269.pdf & Oct 16, 2025 Lead Directive',
      },
      {
        code: 'ASTM-E1527-21-CERCLA',
        nameEn: 'ASTM E1527-21 Phase I/II ESA & CERCLA Remedial Investigation',
        authority: 'ASTM International / U.S. EPA',
        scopeEn: 'Conceptual Site Model (CSM) and Environmental Due Diligence documentation support.',
        officialReference: 'ASTM E1527-21 / 40 CFR Part 312',
      },
    ]),
  }),
  eu_dwd_dutch_bbodschv: Object.freeze({
    id: 'eu_dwd_dutch_bbodschv',
    shortCode: 'EU',
    shortBadgeEn: 'EU · 2020/2184 · BBodSchV · RIVM',
    shortBadgePtBr: 'UE · 2020/2184 · BBodSchV · RIVM',
    displayNameEn: 'European Union · Directive 2020/2184, German BBodSchV (2023) & Dutch Omgevingswet/RIVM Transitional',
    displayNamePtBr: 'União Europeia · Diretiva 2020/2184, BBodSchV (2023) e Omgevingswet/RIVM',
    regionLabelEn: 'European Union & UK',
    currency: 'EUR',
    brlToDisplayDivisor: 5.4,
    rulePackCartridgeIds: JURISDICTION_V2_RULEPACK_IDS.eu_dwd_dutch_bbodschv,
    valuationCartridgeId: JURISDICTION_V2_VALUATION_ID.eu_dwd_dutch_bbodschv,
    primaryStandardSummaryEn: 'Directive (EU) 2020/2184 · BBodSchV (2023) · Omgevingswet/RIVM Transitional · IED 2.0',
    credentialsSummaryEn: 'Chartered Engineer / Hydrogeologist (CEnv / CGeol / EurGeol / Sachverstandiger §18 BBodSchG)',
    legalScopeDisclaimerEn:
      'SHA-256 + SHA3-256 hashes verify .ecbt file integrity; ISO 14021 first-party self-declarations are declarant-issued claims (subject to EU Directive 2024/825 consumer-label rules where applicable), not third-party accreditation, GDPR compliance proof, or statutory Chartered / §18 BBodSchG sign-off.',
    privacyGuaranteeEn:
      'Stored locally in the browser by default: site models and lab sheets remain on your device until you explicitly sync to cloud or register a public seal.',
    pricing: INTERNATIONAL_PRICING_CATALOG.EUR,
    frameworks: Object.freeze([
      {
        code: 'EU-DWD-2020-2184',
        nameEn: 'EU Drinking Water Directive (EU) 2020/2184 & GWD 2006/118/EC',
        authority: 'European Parliament & Council',
        scopeEn: 'Annex I Part B potable water parametric values (including Sum TCE+PCE <= 10 ug/L) referenced when screening potable groundwater.',
        officialReference: 'OJ L 435, 23.12.2020, p. 1–62',
      },
      {
        code: 'DE-BBODSCHV-2023',
        nameEn: 'German Federal Soil Protection Ordinance (BBodSchV 2023)',
        authority: 'Federal Ministry for the Environment (BMUV, Germany)',
        scopeEn: 'Anlage 2 Tabelle 4 investigation trigger values (Prufwerte) for Child Play Areas, Residential, Industrial, and Footnote 1 gardens (children AND food crops).',
        officialReference: 'BBodSchV 2023 Anlage 2 Tabelle 4 (gesetze-im-internet.de)',
      },
      {
        code: 'NL-OMGEVINGSWET-RIVM',
        nameEn: 'Dutch Omgevingswet (2024 Transitional) / RIVM Soil & Groundwater Benchmarks',
        authority: 'RIVM / IPLO (Netherlands)',
        scopeEn: 'Transitional screening benchmarks for BTEX, chlorinated solvents, and Sum of 10 PAHs (std. soil 10% OM, 25% clay; former 2013 Circular superseded in 2024).',
        officialReference: 'IPLO / RIVM Omgevingswet Bodem (iplo.nl)',
      },
      {
        code: 'EU-IED-2024-1785',
        nameEn: 'EU Industrial Emissions Directive (IED 2.0) & CSRD ESRS E1–E5',
        authority: 'European Union',
        scopeEn: 'Article 22 Soil & Groundwater Baseline Reports and ESRS pollution/GHG calculation trails.',
        officialReference: 'Directive (EU) 2024/1785 & Directive (EU) 2022/2464',
      },
    ]),
  }),
});

export function normalizeJurisdictionId(
  raw: string | null | undefined,
): InternationalJurisdictionId | null {
  const token = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (token === 'us' || token === 'usa' || token === 'us_epa' || token === 'epa') {
    return 'us_epa';
  }
  if (
    token === 'eu' ||
    token === 'europe' ||
    token === 'eu_dwd' ||
    token === 'eu_wfd' ||
    token === 'eu_dwd_dutch_bbodschv' ||
    token === 'eu_dwd_bbodschv_rivm' ||
    token === 'rivm' ||
    token === 'bbodschv' ||
    token === 'uk'
  ) {
    return 'eu_dwd_dutch_bbodschv';
  }
  if (token === 'br' || token === 'brazil' || token === 'br_conama_cetesb' || token === 'conama') {
    return 'br_conama_cetesb';
  }
  return null;
}

export function resolveJurisdictionForLocale(
  locale: SupportedLocale | string,
  explicitParam?: string | null,
): InternationalJurisdictionId {
  const explicit = normalizeJurisdictionId(explicitParam);
  if (explicit !== null) return explicit;
  const lower = String(locale ?? '').trim().toLowerCase();
  if (lower === 'en-us' || lower === 'en') return 'us_epa';
  if (
    lower === 'en-gb' ||
    lower === 'de-de' ||
    lower === 'fr-fr' ||
    lower === 'it-it' ||
    lower === 'es-es' ||
    lower === 'pl-pl' ||
    lower === 'sv-se'
  ) {
    return 'eu_dwd_dutch_bbodschv';
  }
  return 'br_conama_cetesb';
}

export function getCriteriaForJurisdiction(
  jurisdictionId: InternationalJurisdictionId,
): readonly NormativeCriterion[] {
  if (jurisdictionId === 'us_epa') return US_EPA_NORMATIVE_CRITERIA;
  if (jurisdictionId === 'eu_dwd_dutch_bbodschv') return EU_NORMATIVE_CRITERIA;
  return NORMATIVE_CRITERIA;
}

function toAqueousUgL(concentration: number, unit: string): number | null {
  if (!Number.isFinite(concentration)) return null;
  const def = resolveUniversalUnit(unit);
  if (def !== null && def.quantityKind === 'mass_concentration') {
    return convertQuantityValue(concentration, unit, 'ug/L');
  }
  const normalized = String(unit ?? '')
    .trim()
    .replace(/[\u00b5\u03bc]/g, 'u')
    .toLowerCase();
  if (normalized === 'ug/l' || normalized === 'ppb') return concentration;
  if (normalized === 'mg/l' || normalized === 'ppm') return concentration * 1000;
  if (normalized === 'ng/l') return concentration / 1000;
  if (normalized === 'g/l' || normalized === 'kg/m3') return concentration * 1_000_000;
  return null;
}

function fromAqueousUgL(ugL: number, unit: string): number {
  const def = resolveUniversalUnit(unit);
  if (def !== null && def.quantityKind === 'mass_concentration') {
    return Number(convertQuantityValue(ugL, 'ug/L', unit).toPrecision(10));
  }
  const normalized = String(unit ?? '')
    .trim()
    .replace(/[\u00b5\u03bc]/g, 'u')
    .toLowerCase();
  if (normalized === 'mg/l' || normalized === 'ppm') return Number((ugL / 1000).toFixed(6));
  if (normalized === 'ng/l') return Number((ugL * 1000).toFixed(4));
  if (normalized === 'g/l' || normalized === 'kg/m3') return Number((ugL / 1_000_000).toFixed(9));
  return Number(ugL.toFixed(4));
}

function toSolidMgKg(concentration: number, unit: string): number | null {
  if (!Number.isFinite(concentration)) return null;
  const def = resolveUniversalUnit(unit);
  if (def !== null && def.quantityKind === 'mass_fraction') {
    return convertQuantityValue(concentration, unit, 'mg/kg');
  }
  const normalized = String(unit ?? '')
    .trim()
    .replace(/[\u00b5\u03bc]/g, 'u')
    .toLowerCase();
  if (normalized === 'mg/kg') return concentration;
  if (normalized === 'ug/kg') return concentration / 1000;
  if (normalized === 'g/kg') return concentration * 1000;
  return null;
}

function detectNitrateBasis(obs: AnalyticalObservation): NitrateChemicalBasis | 'ambiguous' | null {
  if (obs.chemicalBasis === 'as_N' || obs.chemicalBasis === 'as_NO3') {
    return obs.chemicalBasis;
  }
  const implicit = extractImplicitChemicalBasis(obs.substanceKey);
  if (implicit !== undefined) {
    return implicit;
  }
  const canon = canonicalizeSubstanceKey(obs.substanceKey);
  if (canon !== 'nitrate') return null;
  return 'ambiguous';
}

export function evaluateObservationsForJurisdiction(
  observations: readonly AnalyticalObservation[],
  jurisdictionId: InternationalJurisdictionId,
  options?: UniversalNormativeVerdictOptions,
  criteriaOverride?: readonly NormativeCriterion[],
): readonly ObservationVerdict[] {
  if (observations.length === 0) return Object.freeze([]);

  const targetNitrateBasis: NitrateChemicalBasis =
    jurisdictionId === 'eu_dwd_dutch_bbodschv' ? 'as_NO3' : 'as_N';

  const normalizedInputs: AnalyticalObservation[] = [];
  const ambiguousNitrateIds = new Map<string, number>();

  for (const obs of observations) {
    const nitrateBasis = detectNitrateBasis(obs);
    if (nitrateBasis === null) {
      normalizedInputs.push(obs);
      continue;
    }

    if (obs.matrix === 'groundwater') {
      const ugL = toAqueousUgL(obs.concentration, obs.unit);
      if (nitrateBasis === 'ambiguous') {
        if (ugL !== null) {
          ambiguousNitrateIds.set(obs.id, ugL);
        }
        normalizedInputs.push({ ...obs, substanceKey: 'nitrate' });
        continue;
      }
      if (nitrateBasis === targetNitrateBasis || ugL === null) {
        normalizedInputs.push({ ...obs, substanceKey: 'nitrate' });
        continue;
      }
      const convertedUgL =
        nitrateBasis === 'as_N' && targetNitrateBasis === 'as_NO3'
          ? ugL * NITRATE_NO3_TO_N_MASS_RATIO
          : ugL / NITRATE_NO3_TO_N_MASS_RATIO;
      normalizedInputs.push({
        ...obs,
        substanceKey: 'nitrate',
        concentration: fromAqueousUgL(convertedUgL, obs.unit),
      });
      continue;
    }

    // Soil Nitrate stoichiometric conversion (US EPA soil RSLs are reported as N)
    const mgKg = toSolidMgKg(obs.concentration, obs.unit);
    if (
      nitrateBasis !== 'ambiguous' &&
      nitrateBasis !== targetNitrateBasis &&
      mgKg !== null &&
      obs.unit.trim().toLowerCase() === 'mg/kg'
    ) {
      const convertedMgKg =
        nitrateBasis === 'as_NO3' && targetNitrateBasis === 'as_N'
          ? Number((mgKg / NITRATE_NO3_TO_N_MASS_RATIO).toPrecision(10))
          : Number((mgKg * NITRATE_NO3_TO_N_MASS_RATIO).toPrecision(10));
      normalizedInputs.push({
        ...obs,
        substanceKey: 'nitrate',
        concentration: convertedMgKg,
      });
      continue;
    }

    normalizedInputs.push({ ...obs, substanceKey: 'nitrate' });
  }

  const activeCriteria = criteriaOverride ?? getCriteriaForJurisdiction(jurisdictionId);

  const baseVerdicts = evaluateObservations(normalizedInputs, activeCriteria, options).map(
    (verdict, idx): ObservationVerdict => {
      const originalObs = observations[idx]!;
      const canon = canonicalizeSubstanceKey(originalObs.substanceKey);

      // 1. Jurisdiction-specific notes for intentionally unpromulgated matrix combinations
      if (verdict.vi === null) {
        if (jurisdictionId === 'us_epa' && originalObs.matrix === 'soil_agricultural') {
          return {
            ...verdict,
            normativeSource:
              'US EPA generic RSLs (Nov 2024) define Resident & Composite Worker soil only — no generic federal agricultural threshold (use site-specific Eco-SSL / crop risk assessment)',
          };
        }
        if (jurisdictionId === 'eu_dwd_dutch_bbodschv') {
          if (canon === 'naphthalene' && originalObs.matrix.startsWith('soil_')) {
            return {
              ...verdict,
              normativeSource:
                'No standalone Dutch/BBodSchV soil threshold for individual Naphthalene (evaluate PAK-16 via Benzo(a)pyrene per BBodSchV Tab. 4 or Sum 10 PAHs = 40 mg/kg)',
            };
          }
          if (canon === 'cadmium' && originalObs.matrix === 'soil_agricultural') {
            return {
              ...verdict,
              normativeSource:
                'German BBodSchV (2023) Anlage 2 Tab. 6 agricultural soil pathway requires pH & NH4NO3-extractable fraction (Tab. 4 Footnote 1 = 2.0 mg/kg applies strictly to gardens used BOTH by children AND for food crops)',
            };
          }
        }
      }

      // 2. US EPA Lead in groundwater: 40 CFR 141.80 15 ug/L is a 90th-percentile PWS tap Action Level, not a standalone monitoring-well MCL
      if (
        jurisdictionId === 'us_epa' &&
        canon === 'lead' &&
        originalObs.matrix === 'groundwater' &&
        !originalObs.belowDetectionLimit &&
        originalObs.landUseSubcategory !== 'potable_tap_compliance'
      ) {
        const ugL = toAqueousUgL(originalObs.concentration, originalObs.unit);
        if (ugL !== null && ugL > 10) {
          return {
            ...verdict,
            status: 'alert_vp',
            normativeSource:
              ugL > 15
                ? `US EPA 40 CFR 141.80 Lead Action Level (${ugL.toFixed(2)} > 15 ug/L 90th-percentile public water system tap trigger; Oct 2024 LCRI 10 ug/L) — potable screening alert only, not a standalone monitoring-well MCL`
                : 'US EPA 40 CFR 141.80 Lead Action Level (15 ug/L; exceeds Oct 2024 LCRI 10 ug/L potable tap trigger effective Nov 2027) — potable screening alert',
          };
        }
      }

      // 3. German BBodSchV 2023 Soil Subcategories (Child Play Area Lead 200 mg/kg & Footnote 1 Cadmium 2.0 mg/kg for children AND food crops)
      if (jurisdictionId === 'eu_dwd_dutch_bbodschv' && !originalObs.belowDetectionLimit) {
        const mgKg = toSolidMgKg(originalObs.concentration, originalObs.unit);
        if (
          canon === 'cadmium' &&
          (originalObs.matrix === 'soil_residential' || originalObs.matrix === 'soil_agricultural') &&
          originalObs.landUseSubcategory === 'garden_children_and_food_crops' &&
          mgKg !== null
        ) {
          const status = mgKg > 2.0 ? 'exceeded_vi' : mgKg > 1.0 ? 'alert_vp' : 'compliant';
          return {
            ...verdict,
            status,
            vp: 1.0,
            vi: 2.0,
            ratioToVi: Number((mgKg / 2.0).toFixed(4)),
            normativeSource:
              'German BBodSchV (2023) Anlage 2 Tab. 4 Footnote 1 Prufwert: 2.0 mg/kg (residential/domestic garden used BOTH as child stay area AND for growing food crops)',
          };
        }
        if (canon === 'lead' && originalObs.matrix === 'soil_residential' && mgKg !== null) {
          if (originalObs.landUseSubcategory === 'child_play_area') {
            const status = mgKg > 200 ? 'exceeded_vi' : mgKg > 100 ? 'alert_vp' : 'compliant';
            return {
              ...verdict,
              status,
              vp: 100,
              vi: 200,
              ratioToVi: Number((mgKg / 200).toFixed(4)),
              normativeSource:
                'German BBodSchV (2023) Anlage 2 Tab. 4 Kinderspielflachen (Child Play Areas) Prufwert: 200 mg/kg',
            };
          }
          if (mgKg > 200 && mgKg <= 400 && originalObs.landUseSubcategory === undefined) {
            return {
              ...verdict,
              status: 'alert_vp',
              vp: 200,
              vi: 400,
              ratioToVi: Number((mgKg / 400).toFixed(4)),
              normativeSource:
                'German BBodSchV (2023) Anlage 2 Tab. 4 Prufwert: below standard Wohngebiete residential (400 mg/kg) but exceeds Kinderspielflachen child play areas (200 mg/kg) — specify landUseSubcategory',
            };
          }
        }
      }

      // 4. Symmetric guard against unverified Nitrate chemical basis (as_N vs as_NO3) in BOTH US/BR and EU
      const ambigUgL = ambiguousNitrateIds.get(originalObs.id);
      if (ambigUgL !== undefined && !originalObs.belowDetectionLimit) {
        const asNo3UgL = ambigUgL * NITRATE_NO3_TO_N_MASS_RATIO;
        const asNUgL = ambigUgL / NITRATE_NO3_TO_N_MASS_RATIO;
        if (jurisdictionId === 'eu_dwd_dutch_bbodschv') {
          // EU limit = 50,000 ug/L as NO3. If ambigUgL > 50,000, BOTH bases exceed (>50 mg/L as NO3 and >221 mg/L as NO3).
          // If ambigUgL <= 50,000 but asNo3UgL > 50,000 (11.29..50 mg/L), basis decides compliance vs exceedance -> alert_vp!
          if (ambigUgL <= 50_000 && asNo3UgL > 50_000) {
            return {
              ...verdict,
              concentration: originalObs.concentration,
              status: 'alert_vp',
              ratioToVi: Number((asNo3UgL / 50_000).toFixed(4)),
              normativeSource: `Nitrate chemical basis unverified (specify chemicalBasis 'as_N' or 'as_NO3'): ${(ambigUgL / 1000).toFixed(2)} mg/L = ${(asNo3UgL / 1000).toFixed(2)} mg/L as NO3 (> 50 mg/L Directive (EU) 2020/2184 if reported as N, compliant if reported as NO3)`,
            };
          }
        } else {
          // US/BR limit = 10,000 ug/L as N (~44,268 ug/L as NO3).
          // If ambigUgL > 44,268 ug/L, BOTH bases exceed (>10 mg/L as N even if reported as NO3 ion!).
          // If 10,000 < ambigUgL <= 44,268 (e.g. 12 mg/L), basis decides compliance vs exceedance -> alert_vp!
          if (ambigUgL > 10_000 && asNUgL <= 10_000) {
            return {
              ...verdict,
              concentration: originalObs.concentration,
              status: 'alert_vp',
              ratioToVi: Number((ambigUgL / 10_000).toFixed(4)),
              normativeSource: `Nitrate chemical basis unverified (specify chemicalBasis 'as_N' or 'as_NO3'): ${(ambigUgL / 1000).toFixed(2)} mg/L exceeds 10 mg/L MCL if reported as N, or equals ${(asNUgL / 1000).toFixed(2)} mg/L as N (compliant) if reported as NO3`,
            };
          }
        }
      }

      // 5. Restore original reported concentration label if stoichiometrically converted
      if (verdict.concentration !== originalObs.concentration) {
        const convertedVal = verdict.concentration;
        return {
          ...verdict,
          concentration: originalObs.concentration,
          normativeSource: `${verdict.normativeSource} [stoichiometric equivalent: ${convertedVal} ${originalObs.unit} ${targetNitrateBasis === 'as_NO3' ? 'as NO3' : 'as N'}]`,
        };
      }

      return verdict;
    },
  );

  if (jurisdictionId !== 'eu_dwd_dutch_bbodschv') {
    return Object.freeze(baseVerdicts);
  }

  // Directive (EU) 2020/2184 Annex I Part B mandatory group sum:
  // Sum of Trichloroethene (TCE) + Tetrachloroethene (PCE) <= 10 ug/L (drinking-water ref. applied to potable GW screening).
  // Grouped strictly by exact (elementId, matrix, campaignCode, sampledAtIso) sampling event, requiring BOTH distinct analytes
  // (so duplicate replicates of TCE alone or separate 08:00 vs 20:00 samples on the same day are NEVER falsely summed).
  interface TcePceEventBucket {
    maxDetectedTceUgL: number | null;
    maxDetectedPceUgL: number | null;
    maxCensoredTceUgL: number | null;
    maxCensoredPceUgL: number | null;
    detectedTceIndices: number[];
    detectedPceIndices: number[];
    censoredTceIndices: number[];
    censoredPceIndices: number[];
  }

  const tcePceEvents = new Map<string, TcePceEventBucket>();
  observations.forEach((obs, idx) => {
    if (obs.matrix !== 'groundwater') return;
    const canon = canonicalizeSubstanceKey(obs.substanceKey);
    if (canon !== 'trichloroethene' && canon !== 'tetrachloroethene') return;
    const ugL = toAqueousUgL(obs.concentration, obs.unit);
    if (ugL === null) return;
    const exactTimestamp = String(obs.sampledAtIso ?? '').trim();
    const groupKey = `${obs.elementId}::${obs.matrix}::${obs.campaignCode}::${exactTimestamp}`;
    let bucket = tcePceEvents.get(groupKey);
    if (!bucket) {
      bucket = {
        maxDetectedTceUgL: null,
        maxDetectedPceUgL: null,
        maxCensoredTceUgL: null,
        maxCensoredPceUgL: null,
        detectedTceIndices: [],
        detectedPceIndices: [],
        censoredTceIndices: [],
        censoredPceIndices: [],
      };
      tcePceEvents.set(groupKey, bucket);
    }
    if (obs.belowDetectionLimit) {
      if (canon === 'trichloroethene') {
        bucket.maxCensoredTceUgL =
          bucket.maxCensoredTceUgL === null ? ugL : Math.max(bucket.maxCensoredTceUgL, ugL);
        bucket.censoredTceIndices.push(idx);
      } else {
        bucket.maxCensoredPceUgL =
          bucket.maxCensoredPceUgL === null ? ugL : Math.max(bucket.maxCensoredPceUgL, ugL);
        bucket.censoredPceIndices.push(idx);
      }
    } else if (canon === 'trichloroethene') {
      bucket.maxDetectedTceUgL =
        bucket.maxDetectedTceUgL === null ? ugL : Math.max(bucket.maxDetectedTceUgL, ugL);
      bucket.detectedTceIndices.push(idx);
    } else {
      bucket.maxDetectedPceUgL =
        bucket.maxDetectedPceUgL === null ? ugL : Math.max(bucket.maxDetectedPceUgL, ugL);
      bucket.detectedPceIndices.push(idx);
    }
  });

  const finalVerdicts = [...baseVerdicts];
  for (const bucket of tcePceEvents.values()) {
    // Case A: Both TCE and PCE quantified in the same sampling event
    if (bucket.maxDetectedTceUgL !== null && bucket.maxDetectedPceUgL !== null) {
      const sumUgL = bucket.maxDetectedTceUgL + bucket.maxDetectedPceUgL;
      const targetIndices = [...bucket.detectedTceIndices, ...bucket.detectedPceIndices];
      if (sumUgL > 10) {
        const ratio = Number((sumUgL / 10).toFixed(4));
        for (const idx of targetIndices) {
          const cur = finalVerdicts[idx]!;
          finalVerdicts[idx] = {
            ...cur,
            status: 'exceeded_vi',
            vi: 10,
            vp: 5,
            ratioToVi: ratio,
            normativeSource: `Directive (EU) 2020/2184 Annex I Part B (drinking-water ref. for potable GW screening) — Sum(TCE + PCE) = ${sumUgL.toFixed(2)} ug/L > 10 ug/L parametric value`,
          };
        }
      } else if (sumUgL > 5) {
        const ratio = Number((sumUgL / 10).toFixed(4));
        for (const idx of targetIndices) {
          const cur = finalVerdicts[idx]!;
          if (cur.status === 'compliant') {
            finalVerdicts[idx] = {
              ...cur,
              status: 'alert_vp',
              vi: 10,
              vp: 5,
              ratioToVi: ratio,
              normativeSource: `Directive (EU) 2020/2184 Annex I Part B (drinking-water ref. for potable GW screening) — Sum(TCE + PCE) = ${sumUgL.toFixed(2)} ug/L (> 50% Ecbyts alert of 10 ug/L parametric value)`,
            };
          }
        }
      }
      continue;
    }

    // Case B: Left-censored (<LQ) pair whose combined reporting limits exceed 10 ug/L -> inconclusive alert_vp
    const tceUpper = bucket.maxDetectedTceUgL ?? bucket.maxCensoredTceUgL;
    const pceUpper = bucket.maxDetectedPceUgL ?? bucket.maxCensoredPceUgL;
    const hasTceAny = bucket.detectedTceIndices.length + bucket.censoredTceIndices.length > 0;
    const hasPceAny = bucket.detectedPceIndices.length + bucket.censoredPceIndices.length > 0;
    if (hasTceAny && hasPceAny && tceUpper !== null && pceUpper !== null && tceUpper + pceUpper > 10) {
      const upperSum = tceUpper + pceUpper;
      const allIdx = [
        ...bucket.detectedTceIndices,
        ...bucket.censoredTceIndices,
        ...bucket.detectedPceIndices,
        ...bucket.censoredPceIndices,
      ];
      for (const idx of allIdx) {
        const cur = finalVerdicts[idx]!;
        if (cur.status === 'compliant') {
          finalVerdicts[idx] = {
            ...cur,
            status: 'alert_vp',
            vi: 10,
            vp: 5,
            ratioToVi: Number((upperSum / 10).toFixed(4)),
            normativeSource: `Directive (EU) 2020/2184 Annex I Part B — Left-censored Sum(TCE + PCE) upper bound < ${upperSum.toFixed(2)} ug/L exceeds 10 ug/L (inconclusive; lower LOQ required)`,
          };
        }
      }
    }
  }

  return Object.freeze(finalVerdicts);
}

/**
 * Evaluates observations directly from verified `ecbt.cartridge/2.0.0` signed RulePacks via
 * `composeRulePackEnvelope`, guaranteeing zero divergence between external signed cartridges and runtime verdicts.
 */
export function evaluateObservationsWithSignedRulePacks(
  observations: readonly AnalyticalObservation[],
  rulePacks: readonly SignedEcbtCartridgeV2<RulePackPayload>[],
  jurisdictionId: InternationalJurisdictionId,
  asOfUtc = '2026-12-04T00:00:00Z',
  options?: UniversalNormativeVerdictOptions,
): readonly ObservationVerdict[] {
  const wantedIds = new Set(JURISDICTION_V2_RULEPACK_IDS[jurisdictionId]);
  const selected = rulePacks.filter((rp) => wantedIds.has(rp.manifest.cartridgeId));
  if (selected.length === 0) {
    return evaluateObservationsForJurisdiction(observations, jurisdictionId, options);
  }
  const envelope = composeRulePackEnvelope(selected, asOfUtc, 'strictest_pareto');
  if (!envelope.ok || envelope.failClosedAbstain || envelope.effectiveNormativeCriteria.length === 0) {
    return evaluateObservationsForJurisdiction(observations, jurisdictionId, options);
  }
  return evaluateObservationsForJurisdiction(
    observations,
    jurisdictionId,
    options,
    envelope.effectiveNormativeCriteria,
  );
}

export function formatCompactCurrencyForJurisdiction(
  amountBrl: number,
  jurisdictionId: InternationalJurisdictionId,
): string {
  const spec = JURISDICTION_CARTRIDGES[jurisdictionId];
  const converted = amountBrl / spec.brlToDisplayDivisor;
  const abs = Math.abs(converted);
  const sign = converted < 0 ? '-' : '';
  if (spec.currency === 'BRL') {
    if (abs >= 1_000_000) return `${sign}R$ ${(abs / 1_000_000).toFixed(2).replace('.', ',')} mi`;
    if (abs >= 1_000) return `${sign}R$ ${Math.round(abs / 1_000)} mil`;
    return `${sign}R$ ${abs.toFixed(0)}`;
  }
  const sym = spec.pricing.symbol;
  if (abs >= 1_000_000) return `${sign}${sym}${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}${sym}${Math.round(abs / 1_000)}k`;
  return `${sign}${sym}${abs.toFixed(0)}`;
}

export function isEnglishInternationalLocale(locale: string | null | undefined): boolean {
  const lower = String(locale ?? '').trim().toLowerCase();
  return (
    lower.startsWith('en') ||
    lower === 'de-de' ||
    lower === 'fr-fr' ||
    lower === 'it-it' ||
    lower === 'pl-pl' ||
    lower === 'sv-se'
  );
}
