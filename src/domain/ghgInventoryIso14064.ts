// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-032).

/**
 * Corporate Greenhouse Gas (GHG) Inventory Engine compliant with
 * ABNT NBR ISO 14064-1:2022 and IPCC AR6 (100-year GWP).
 *
 * Key normative invariants:
 * - Separates direct emissions (Scope 1 / ISO Cat. 1), imported energy indirect
 *   emissions (Scope 2 / ISO Cat. 2, location-based and market-based), and other
 *   indirect value-chain emissions (Scope 3 / ISO Cat. 3–6).
 * - Reports biogenic CO2 emissions strictly outside fossil/anthropogenic tCO2e totals.
 * - Applies IPCC AR6 GWP-100 separately for fossil CH4 (29.8) and biogenic CH4 (27.0).
 * - Propagates relative uncertainties in quadrature per IPCC 2006 Vol. 1 Ch. 3.
 * - Produces a full line-by-line audit trail with pinned factor versions and citations.
 */

export const ISO_14064_STANDARD_ID = 'ABNT-NBR-ISO-14064-1:2022' as const;
export const IPCC_GWP_BASIS_ID = 'IPCC-AR6-100Y' as const;
export const DEFAULT_REFERENCE_YEAR = 2025 as const;

/**
 * IPCC Sixth Assessment Report (AR6 WG1, 2021, Table 7.15) 100-year Global Warming Potentials.
 * Preserves legacy keys (`CH4_fossil`, `CH4_biogenic`, `HFC_134a`) and provides the full
 * Kyoto/ISO 14064-1 gas catalog (CH4 combustion vs non-combustion fossil, 19 HFCs, 10 PFCs, SF6, NF3).
 */
export const GWP_AR6_100Y = Object.freeze({
  CO2: 1,
  CH4_fossil: 29.8,
  CH4_biogenic: 27.0,
  CH4_combustion_biogenic: 27.0,
  CH4_fossil_non_combustion: 29.8,
  N2O: 273,
  SF6: 24300,
  NF3: 17400,
  // 19 HFCs (IPCC AR6 WG1 Table 7.15)
  HFC_23: 14600,
  HFC_32: 771,
  HFC_41: 135,
  HFC_125: 3740,
  HFC_134: 1260,
  HFC_134a: 1530,
  HFC_143: 364,
  HFC_143a: 5810,
  HFC_152: 21.5,
  HFC_152a: 164,
  HFC_161: 4.84,
  HFC_227ea: 3600,
  HFC_236cb: 1350,
  HFC_236ea: 1500,
  HFC_236fa: 8690,
  HFC_245ca: 787,
  HFC_245fa: 962,
  HFC_365mfc: 914,
  HFC_43_10mee: 1600,
  // 10 PFCs & fluorinated compounds (IPCC AR6 WG1 Table 7.15)
  PFC_14: 7380,
  PFC_116: 12400,
  PFC_218: 9290,
  PFC_318: 10200,
  PFC_3_1_10: 10000,
  PFC_4_1_12: 9220,
  PFC_5_1_14: 8620,
  PFC_9_1_18: 7480,
  SF5CF3: 18500,
  c_C3F6: 9200,
} as const);

export type GwpAr6GasKey = keyof typeof GWP_AR6_100Y;
export type Iso14064Ar6GasKey = GwpAr6GasKey;
export type EmissionScope = 1 | 2 | 3;
export type Iso14064Category = 1 | 2 | 3 | 4 | 5 | 6;
export type Ch4Origin = 'biogenic' | 'combustion' | 'fossil_fugitive_process' | 'fossil';
export type ElectricityAccountingMethod = 'location_based' | 'market_based';
export type ConsolidationApproach = 'operational_control' | 'equity_share';

const VALID_CH4_ORIGINS: ReadonlySet<string> = new Set<Ch4Origin>([
  'biogenic',
  'combustion',
  'fossil_fugitive_process',
  'fossil',
]);

const VALID_AR6_GAS_KEYS: ReadonlySet<string> = new Set<string>(Object.keys(GWP_AR6_100Y));

/**
 * Resolves the IPCC AR6 WG1 Table 7.15 100-year GWP for CH4 by emission origin:
 * - `'biogenic'` and `'combustion'` (fuel combustion CH4): 27.0
 * - `'fossil_fugitive_process'` (non-combustion fossil process/fugitive) and legacy `'fossil'`: 29.8
 */
export function resolveCh4GwpAr6(origin: Ch4Origin): number {
  if (origin === 'biogenic') {
    return GWP_AR6_100Y.CH4_biogenic;
  }
  if (origin === 'combustion') {
    return GWP_AR6_100Y.CH4_combustion_biogenic;
  }
  if (origin === 'fossil_fugitive_process') {
    return GWP_AR6_100Y.CH4_fossil_non_combustion;
  }
  return GWP_AR6_100Y.CH4_fossil;
}

// ---------------------------------------------------------------------------
// Error Contract
// ---------------------------------------------------------------------------

export type Iso14064InventoryErrorCode =
  | 'INVALID_ACTIVITIES_INPUT'
  | 'INVALID_CONSOLIDATION_APPROACH'
  | 'INVALID_REFERENCE_YEAR'
  | 'INVALID_INTENSITY_DENOMINATOR'
  | 'INVALID_CUSTOM_FACTOR'
  | 'INVALID_ACTIVITY_ID'
  | 'DUPLICATE_ACTIVITY_ID'
  | 'UNKNOWN_EMISSION_FACTOR'
  | 'FACTOR_VERSION_MISMATCH'
  | 'INVALID_QUANTITY'
  | 'INVALID_UNIT'
  | 'UNIT_MISMATCH'
  | 'INVALID_UNCERTAINTY'
  | 'INVALID_EQUITY_SHARE'
  | 'INVALID_OPERATIONAL_CONTROL'
  | 'INVALID_SCOPE';

export class Iso14064InventoryError extends Error {
  readonly code: Iso14064InventoryErrorCode;
  readonly field: string;

  constructor(code: Iso14064InventoryErrorCode, field: string, message: string) {
    super(`[${code}] (${field}): ${message}`);
    this.name = 'Iso14064InventoryError';
    this.code = code;
    this.field = field;
  }
}

// ---------------------------------------------------------------------------
// Versioned Emission Factor Catalog
// ---------------------------------------------------------------------------

export interface VersionedEmissionFactor {
  readonly factorId: string;
  readonly version: string;
  readonly label: string;
  readonly sourceCitation: string;
  readonly scope: EmissionScope;
  readonly iso14064Category: Iso14064Category;
  readonly unit: string;
  readonly co2KgPerUnit: number;
  readonly ch4KgPerUnit: number;
  readonly n2oKgPerUnit: number;
  readonly biogenicCo2KgPerUnit: number;
  readonly sf6KgPerUnit: number;
  readonly hfc134aKgPerUnit: number;
  readonly extraGasKgPerUnit?: Readonly<Partial<Record<Iso14064Ar6GasKey, number>>> | undefined;
  readonly ch4Origin: Ch4Origin;
  readonly relativeUncertaintyPct: number;
  readonly validFromYear: number;
  readonly electricityMethod?: ElectricityAccountingMethod | undefined;
  /**
   * When false, the version remains explicitly resolvable via `factorVersion` (e.g., `'2026.1'`),
   * while unversioned lookups continue selecting the active default version for backward compatibility.
   */
  readonly active?: boolean | undefined;
}

export interface CustomEmissionFactorInput {
  readonly factorId: string;
  readonly version: string;
  readonly label?: string | undefined;
  readonly sourceCitation: string;
  readonly scope: EmissionScope;
  readonly iso14064Category?: Iso14064Category | undefined;
  readonly unit: string;
  readonly co2KgPerUnit: number;
  readonly ch4KgPerUnit: number;
  readonly n2oKgPerUnit: number;
  readonly biogenicCo2KgPerUnit: number;
  readonly sf6KgPerUnit?: number | undefined;
  readonly hfc134aKgPerUnit?: number | undefined;
  readonly extraGasKgPerUnit?: Readonly<Partial<Record<Iso14064Ar6GasKey, number>>> | undefined;
  readonly ch4Origin?: Ch4Origin | undefined;
  readonly relativeUncertaintyPct: number;
  readonly validFromYear?: number | undefined;
  readonly electricityMethod?: ElectricityAccountingMethod | undefined;
  readonly active?: boolean | undefined;
}

function freezeFactor(factor: VersionedEmissionFactor): VersionedEmissionFactor {
  if (factor.extraGasKgPerUnit !== undefined) {
    return Object.freeze({
      ...factor,
      extraGasKgPerUnit: Object.freeze({ ...factor.extraGasKgPerUnit }),
    });
  }
  return Object.freeze(factor);
}

/**
 * Curated versioned catalog of emission factors grounded in IPCC 2006/2019,
 * IPCC AR6, MCTI/SIN, EPE/BEN, ANP, ICAO, SNIC/GCCA, and Worldsteel benchmarks.
 */
const BUILTIN_VERSIONED_EMISSION_FACTORS: readonly VersionedEmissionFactor[] = [
  // --- Scope 1: Mobile & Stationary Fuels ---
  freezeFactor({
    factorId: 'diesel_s10_mobile',
    version: '2025.1',
    label: 'Óleo Diesel S10 Mineral (Combustão Móvel Rodoviária)',
    sourceCitation: 'IPCC 2006 Vol. 2 Ch. 3 Tabelas 3.2.1/3.2.2; EPE BEN (Diesel S10 mineral)',
    scope: 1,
    iso14064Category: 1,
    unit: 'L',
    co2KgPerUnit: 2.631,
    ch4KgPerUnit: 0.000138,
    n2oKgPerUnit: 0.000138,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'combustion',
    relativeUncertaintyPct: 5.0,
    validFromYear: 2025,
  }),
  freezeFactor({
    factorId: 'diesel_s10_stationary',
    version: '2025.1',
    label: 'Óleo Diesel S10 Mineral (Combustão Estacionária — Geradores/Caldeiras)',
    sourceCitation: 'IPCC 2006 Vol. 2 Ch. 2 Tabela 2.3; EPE BEN (Diesel S10 estacionário)',
    scope: 1,
    iso14064Category: 1,
    unit: 'L',
    co2KgPerUnit: 2.631,
    ch4KgPerUnit: 0.000107,
    n2oKgPerUnit: 0.000021,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'combustion',
    relativeUncertaintyPct: 4.5,
    validFromYear: 2025,
  }),
  freezeFactor({
    factorId: 'gasolina_c_mobile',
    version: '2025.1',
    label: 'Gasolina C Comercial (73% Gasolina A Fóssil + 27% Etanol Anidro)',
    sourceCitation: 'IPCC 2006 Vol. 2 Ch. 3; ANP/EPE BEN (Gasolina C com parcela biogênica separada)',
    scope: 1,
    iso14064Category: 1,
    unit: 'L',
    co2KgPerUnit: 1.629,
    ch4KgPerUnit: 0.000732,
    n2oKgPerUnit: 0.000234,
    biogenicCo2KgPerUnit: 0.407,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'combustion',
    relativeUncertaintyPct: 5.5,
    validFromYear: 2025,
  }),
  freezeFactor({
    factorId: 'etanol_hidratado_mobile',
    version: '2025.1',
    label: 'Etanol Hidratado Combustível (Biocombustível — CO2 Biogênico Separado)',
    sourceCitation: 'IPCC 2006 Vol. 2 Ch. 3; EPE BEN; ABNT NBR ISO 14064-1 (CO2 biogênico fora do total fóssil)',
    scope: 1,
    iso14064Category: 1,
    unit: 'L',
    co2KgPerUnit: 0,
    ch4KgPerUnit: 0.000371,
    n2oKgPerUnit: 0.000031,
    biogenicCo2KgPerUnit: 1.458,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'biogenic',
    relativeUncertaintyPct: 8.0,
    validFromYear: 2025,
  }),
  freezeFactor({
    factorId: 'natural_gas_stationary',
    version: '2025.1',
    label: 'Gás Natural Seco (Combustão Estacionária Industrial)',
    sourceCitation: 'IPCC 2006 Vol. 2 Ch. 2 Tabela 2.3; EPE BEN (Gás Natural seco)',
    scope: 1,
    iso14064Category: 1,
    unit: 'm3',
    co2KgPerUnit: 2.067,
    ch4KgPerUnit: 0.000037,
    n2oKgPerUnit: 0.000004,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'combustion',
    relativeUncertaintyPct: 4.0,
    validFromYear: 2025,
  }),
  freezeFactor({
    factorId: 'lpg_stationary',
    version: '2025.1',
    label: 'GLP — Gás Liquefeito de Petróleo (Combustão Estacionária)',
    sourceCitation: 'IPCC 2006 Vol. 2 Ch. 2 Tabela 2.3; EPE BEN (GLP industrial/comercial)',
    scope: 1,
    iso14064Category: 1,
    unit: 'kg',
    co2KgPerUnit: 2.985,
    ch4KgPerUnit: 0.000047,
    n2oKgPerUnit: 0.000005,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'combustion',
    relativeUncertaintyPct: 4.5,
    validFromYear: 2025,
  }),
  // --- Scope 1: Official 2026 Brazil SSOT Blends & Per-Gas AR6 Combustion (CH4 combustion = 27.0) ---
  freezeFactor({
    factorId: 'diesel_b15_mobile',
    version: '2026.1',
    label: 'Óleo Diesel Comercial B15 (85% Mineral + 15% Biodiesel — ANP 2026)',
    sourceCitation:
      'ABNT NBR ISO 14064-1:2022 · IPCC AR6 WG1 Tabela 7.15 (CH4 comb=27, N2O=273) · EPE BEN 2026 / ANP B15',
    scope: 1,
    iso14064Category: 1,
    unit: 'L',
    co2KgPerUnit: 2.2262,
    ch4KgPerUnit: 0.00014,
    n2oKgPerUnit: 0.00014,
    biogenicCo2KgPerUnit: 0.3698,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'combustion',
    relativeUncertaintyPct: 5.0,
    validFromYear: 2026,
  }),
  freezeFactor({
    factorId: 'gasolina_c_e30_mobile',
    version: '2026.1',
    label: 'Gasolina Automotiva C — E30 (70% Gasolina A + 30% Etanol Anidro — ANP 2025/2026)',
    sourceCitation:
      'ABNT NBR ISO 14064-1:2022 · IPCC AR6 WG1 Tabela 7.15 (CH4 comb=27, N2O=273) · EPE BEN 2026 / ANP E30',
    scope: 1,
    iso14064Category: 1,
    unit: 'L',
    co2KgPerUnit: 1.5504,
    ch4KgPerUnit: 0.00075,
    n2oKgPerUnit: 0.00025,
    biogenicCo2KgPerUnit: 0.4533,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'combustion',
    relativeUncertaintyPct: 5.5,
    validFromYear: 2026,
  }),
  freezeFactor({
    factorId: 'etanol_hidratado_ar6',
    version: '2026.1',
    label: 'Etanol Hidratado Combustível (CH4 + N2O no Escopo 1; CO2 Biogênico Separado)',
    sourceCitation:
      'ABNT NBR ISO 14064-1:2022 · IPCC 2006 Vol. 2 Ch. 3 Tabela 3.2.2 · IPCC AR6 WG1 (CH4 comb=27, N2O=273) · EPE BEN 2026',
    scope: 1,
    iso14064Category: 1,
    unit: 'L',
    co2KgPerUnit: 0,
    ch4KgPerUnit: 0.000371,
    n2oKgPerUnit: 0.000031,
    biogenicCo2KgPerUnit: 1.458,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'combustion',
    relativeUncertaintyPct: 8.0,
    validFromYear: 2026,
  }),
  freezeFactor({
    factorId: 'gas_natural_seco_ar6',
    version: '2026.1',
    label: 'Gás Natural Seco (Combustão Estacionária / Frota GNV — Per-Gas AR6)',
    sourceCitation:
      'ABNT NBR ISO 14064-1:2022 · IPCC 2006 Vol. 2 Ch. 2 Tabela 2.3 · IPCC AR6 WG1 (CH4 comb=27, N2O=273) · EPE BEN 2026',
    scope: 1,
    iso14064Category: 1,
    unit: 'm3',
    co2KgPerUnit: 2.0196,
    ch4KgPerUnit: 0.000036,
    n2oKgPerUnit: 0.000004,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'combustion',
    relativeUncertaintyPct: 4.0,
    validFromYear: 2026,
  }),
  freezeFactor({
    factorId: 'glp_ar6',
    version: '2026.1',
    label: 'GLP — Gás Liquefeito de Petróleo (Combustão Estacionária / Empilhadeiras — Per-Gas AR6)',
    sourceCitation:
      'ABNT NBR ISO 14064-1:2022 · IPCC 2006 Vol. 2 Ch. 2 Tabela 2.3 · IPCC AR6 WG1 (CH4 comb=27, N2O=273) · EPE BEN 2026',
    scope: 1,
    iso14064Category: 1,
    unit: 'kg',
    co2KgPerUnit: 2.985,
    ch4KgPerUnit: 0.000047,
    n2oKgPerUnit: 0.000005,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'combustion',
    relativeUncertaintyPct: 4.5,
    validFromYear: 2026,
  }),
  // --- Scope 1: Fugitive & Industrial Process Gases (IPCC AR6 Table 7.15) ---
  freezeFactor({
    factorId: 'fugitive_ch4_fossil_process',
    version: '2026.1',
    label: 'Emissão Fugitiva / Processo Industrial de CH4 Fóssil (Não-Combustão — GWP 29,8)',
    sourceCitation:
      'IPCC 2006 Vol. 2 Ch. 4; IPCC AR6 WG1 Tabela 7.15 (CH4 fóssil não-combustão = 29,8)',
    scope: 1,
    iso14064Category: 1,
    unit: 'kg',
    co2KgPerUnit: 0,
    ch4KgPerUnit: 1,
    n2oKgPerUnit: 0,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'fossil_fugitive_process',
    relativeUncertaintyPct: 25.0,
    validFromYear: 2026,
  }),
  freezeFactor({
    factorId: 'fugitive_hfc32_hvac',
    version: '2026.1',
    label: 'Emissão Fugitiva de HFC-32 (Climatização e Bombas de Calor — GWP 771)',
    sourceCitation: 'IPCC 2006 Vol. 3 Ch. 7; IPCC AR6 WG1 Tabela 7.15 (HFC-32 = 771)',
    scope: 1,
    iso14064Category: 1,
    unit: 'kg',
    co2KgPerUnit: 0,
    ch4KgPerUnit: 0,
    n2oKgPerUnit: 0,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    extraGasKgPerUnit: { HFC_32: 1 },
    ch4Origin: 'fossil_fugitive_process',
    relativeUncertaintyPct: 20.0,
    validFromYear: 2026,
  }),
  freezeFactor({
    factorId: 'fugitive_nf3_electronics',
    version: '2026.1',
    label: 'Emissão Fugitiva / Processo de NF3 (Indústria Eletrônica — GWP 17.400)',
    sourceCitation: 'IPCC 2006 Vol. 3 Ch. 6; IPCC AR6 WG1 Tabela 7.15 (NF3 = 17.400)',
    scope: 1,
    iso14064Category: 1,
    unit: 'kg',
    co2KgPerUnit: 0,
    ch4KgPerUnit: 0,
    n2oKgPerUnit: 0,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    extraGasKgPerUnit: { NF3: 1 },
    ch4Origin: 'fossil_fugitive_process',
    relativeUncertaintyPct: 15.0,
    validFromYear: 2026,
  }),
  // --- Scope 1: Fugitive Industrial Gases ---
  freezeFactor({
    factorId: 'fugitive_hfc134a_recharge',
    version: '2025.1',
    label: 'Emissão Fugitiva de HFC-134a (Sistemas de Refrigeração e Climatização)',
    sourceCitation: 'IPCC 2006 Vol. 3 Ch. 7; IPCC AR6 Tabela 7.15 (HFC-134a)',
    scope: 1,
    iso14064Category: 1,
    unit: 'kg',
    co2KgPerUnit: 0,
    ch4KgPerUnit: 0,
    n2oKgPerUnit: 0,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 1,
    ch4Origin: 'fossil',
    relativeUncertaintyPct: 20.0,
    validFromYear: 2025,
  }),
  freezeFactor({
    factorId: 'fugitive_sf6_switchgear',
    version: '2025.1',
    label: 'Emissão Fugitiva de SF6 (Equipamentos Elétricos Isolados a Gás)',
    sourceCitation: 'IPCC 2006 Vol. 3 Ch. 8; IPCC AR6 Tabela 7.15 (SF6)',
    scope: 1,
    iso14064Category: 1,
    unit: 'kg',
    co2KgPerUnit: 0,
    ch4KgPerUnit: 0,
    n2oKgPerUnit: 0,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 1,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'fossil',
    relativeUncertaintyPct: 15.0,
    validFromYear: 2025,
  }),
  // --- Scope 2: Imported Electricity (Location-Based & Market-Based) ---
  freezeFactor({
    factorId: 'br_sin_electricity_location',
    version: '2024.1',
    label: 'Energia Elétrica — SIN Brasil Média Anual (Baseada em Localização — Série 2023)',
    sourceCitation: 'MCTI SIRENE — Fator Médio Anual do Sistema Interligado Nacional (SIN Brasil, ano-base 2023)',
    scope: 2,
    iso14064Category: 2,
    unit: 'MWh',
    co2KgPerUnit: 38.5,
    ch4KgPerUnit: 0,
    n2oKgPerUnit: 0,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'fossil',
    relativeUncertaintyPct: 10.0,
    validFromYear: 2024,
    electricityMethod: 'location_based',
  }),
  freezeFactor({
    factorId: 'br_sin_electricity_location',
    version: '2025.1',
    label: 'Energia Elétrica — SIN Brasil Média Anual (Baseada em Localização — Série 2024)',
    sourceCitation: 'MCTI SIRENE — Fator Médio Anual do Sistema Interligado Nacional (SIN Brasil, ano-base 2024)',
    scope: 2,
    iso14064Category: 2,
    unit: 'MWh',
    co2KgPerUnit: 54.5,
    ch4KgPerUnit: 0,
    n2oKgPerUnit: 0,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'combustion',
    relativeUncertaintyPct: 10.0,
    validFromYear: 2025,
    electricityMethod: 'location_based',
    active: false,
  }),
  freezeFactor({
    factorId: 'br_sin_electricity_location',
    version: '2025.2',
    label: 'Energia Elétrica — SIN Brasil Média Anual Exata (Baseada em Localização — Série 2024 MCTI)',
    sourceCitation:
      'MCTI SIRENE — Fator Médio Anual Exato do Sistema Interligado Nacional (SIN Brasil, ano-base 2024: 0,05446 tCO2e/MWh = 54,46 kg/MWh)',
    scope: 2,
    iso14064Category: 2,
    unit: 'MWh',
    co2KgPerUnit: 54.46,
    ch4KgPerUnit: 0,
    n2oKgPerUnit: 0,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'combustion',
    relativeUncertaintyPct: 10.0,
    validFromYear: 2024,
    electricityMethod: 'location_based',
    active: false,
  }),
  freezeFactor({
    factorId: 'br_sin_electricity_location',
    version: '2026.1',
    label: 'Energia Elétrica — SIN Brasil Média Anual Fechada (Baseada em Localização — Série 2025 MCTI)',
    sourceCitation:
      'MCTI SIRENE — Fator Médio Anual do Sistema Interligado Nacional (SIN Brasil, ano-base 2025 completo 12 meses: 46,08 kg/MWh)',
    scope: 2,
    iso14064Category: 2,
    unit: 'MWh',
    co2KgPerUnit: 46.08,
    ch4KgPerUnit: 0,
    n2oKgPerUnit: 0,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'combustion',
    relativeUncertaintyPct: 10.0,
    validFromYear: 2025,
    electricityMethod: 'location_based',
  }),
  freezeFactor({
    factorId: 'br_sin_electricity_location',
    version: '2026.2',
    label: 'Energia Elétrica — SIN Brasil Parcial (Baseada em Localização — 2026 Parcial MCTI)',
    sourceCitation:
      'MCTI SIRENE — Fatores Mensais do Sistema Interligado Nacional (SIN Brasil 2026 Parcial — meses divulgados MCTI: 44,73 kg/MWh)',
    scope: 2,
    iso14064Category: 2,
    unit: 'MWh',
    co2KgPerUnit: 44.73,
    ch4KgPerUnit: 0,
    n2oKgPerUnit: 0,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'combustion',
    relativeUncertaintyPct: 12.0,
    validFromYear: 2026,
    electricityMethod: 'location_based',
    active: false,
  }),
  freezeFactor({
    factorId: 'br_electricity_market_renewable',
    version: '2025.1',
    label: 'Energia Elétrica — Escolha de Compra Renovável Rastreável (Market-Based)',
    sourceCitation: 'ABNT NBR ISO 14064-1 — Escolha de compra com rastreamento contratual de fonte renovável (PPA / I-REC)',
    scope: 2,
    iso14064Category: 2,
    unit: 'MWh',
    co2KgPerUnit: 0,
    ch4KgPerUnit: 0,
    n2oKgPerUnit: 0,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'fossil',
    relativeUncertaintyPct: 2.0,
    validFromYear: 2025,
    electricityMethod: 'market_based',
  }),
  freezeFactor({
    factorId: 'br_electricity_market_residual',
    version: '2025.1',
    label: 'Energia Elétrica — Escolha de Compra Mix Térmico Residual (Market-Based)',
    sourceCitation: 'ABNT NBR ISO 14064-1; IPCC 2006 Vol. 2 — Fator contratual de mix térmico residual não rastreado',
    scope: 2,
    iso14064Category: 2,
    unit: 'MWh',
    co2KgPerUnit: 420.0,
    ch4KgPerUnit: 0.015,
    n2oKgPerUnit: 0.003,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'combustion',
    relativeUncertaintyPct: 12.0,
    validFromYear: 2025,
    electricityMethod: 'market_based',
  }),
  // --- Scope 3: Waste, Wastewater, Transport & Purchased Goods ---
  freezeFactor({
    factorId: 'waste_landfill_msw',
    version: '2025.1',
    label: 'Disposição de Resíduos Sólidos em Aterro Sanitário Gerenciado',
    sourceCitation: 'IPCC 2006 Vol. 5 Ch. 3 — Aterro sanitário gerenciado (modelo FOD, CH4 biogênico)',
    scope: 3,
    iso14064Category: 4,
    unit: 't',
    co2KgPerUnit: 0,
    ch4KgPerUnit: 18.5,
    n2oKgPerUnit: 0,
    biogenicCo2KgPerUnit: 240.0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'biogenic',
    relativeUncertaintyPct: 35.0,
    validFromYear: 2025,
  }),
  freezeFactor({
    factorId: 'wastewater_anaerobic_cod',
    version: '2025.1',
    label: 'Tratamento Anaeróbio de Efluentes Industriais (por kg de DQO removida)',
    sourceCitation: 'IPCC 2006 Vol. 5 Ch. 6 — Efluentes anaeróbios industriais (Bo=0,25 kg CH4/kg DQO; MCF=0,80)',
    scope: 3,
    iso14064Category: 4,
    unit: 'kg_COD',
    co2KgPerUnit: 0,
    ch4KgPerUnit: 0.2,
    n2oKgPerUnit: 0.002,
    biogenicCo2KgPerUnit: 0.35,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'biogenic',
    relativeUncertaintyPct: 40.0,
    validFromYear: 2025,
  }),
  freezeFactor({
    factorId: 'freight_road_heavy_tkm',
    version: '2025.1',
    label: 'Frete Rodoviário Pesado de Cargas (Caminhão Articulado Diesel)',
    sourceCitation: 'IPCC 2006 Vol. 2 Ch. 3; EPE — Transporte rodoviário pesado de cargas (t.km)',
    scope: 3,
    iso14064Category: 3,
    unit: 't.km',
    co2KgPerUnit: 0.096,
    ch4KgPerUnit: 0.000005,
    n2oKgPerUnit: 0.000005,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'combustion',
    relativeUncertaintyPct: 15.0,
    validFromYear: 2025,
  }),
  freezeFactor({
    factorId: 'aviation_domestic_pkm',
    version: '2025.1',
    label: 'Aviação Doméstica de Passageiros (Curta/Média Distância)',
    sourceCitation: 'ICAO Carbon Emissions Methodology; IPCC 2006 Vol. 2 Ch. 3 — Aviação doméstica (p.km)',
    scope: 3,
    iso14064Category: 3,
    unit: 'p.km',
    co2KgPerUnit: 0.133,
    ch4KgPerUnit: 0.000004,
    n2oKgPerUnit: 0.000004,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'combustion',
    relativeUncertaintyPct: 18.0,
    validFromYear: 2025,
  }),
  freezeFactor({
    factorId: 'aviation_international_pkm',
    version: '2025.1',
    label: 'Aviação Internacional de Passageiros (Longo Curso)',
    sourceCitation: 'ICAO Carbon Emissions Methodology; IPCC 2006 Vol. 2 Ch. 3 — Aviação internacional (p.km)',
    scope: 3,
    iso14064Category: 3,
    unit: 'p.km',
    co2KgPerUnit: 0.102,
    ch4KgPerUnit: 0.000002,
    n2oKgPerUnit: 0.000003,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'combustion',
    relativeUncertaintyPct: 18.0,
    validFromYear: 2025,
  }),
  freezeFactor({
    factorId: 'material_portland_cement',
    version: '2025.1',
    label: 'Cimento Portland Médio Brasileiro (Aquisição — Berço ao Portão)',
    sourceCitation: 'IPCC 2006 Vol. 3 Ch. 2; SNIC/GCCA — Cimento Portland médio brasileiro (fator clínquer ~0,68)',
    scope: 3,
    iso14064Category: 4,
    unit: 't',
    co2KgPerUnit: 580.0,
    ch4KgPerUnit: 0.045,
    n2oKgPerUnit: 0.008,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'combustion',
    relativeUncertaintyPct: 12.0,
    validFromYear: 2025,
  }),
  freezeFactor({
    factorId: 'material_steel_bof',
    version: '2025.1',
    label: 'Aço Bruto — Rota Integrada Alto-Forno BOF (Aquisição — Berço ao Portão)',
    sourceCitation: 'IPCC 2006 Vol. 3 Ch. 4; Worldsteel — Aço bruto rota integrada alto-forno BOF',
    scope: 3,
    iso14064Category: 4,
    unit: 't',
    co2KgPerUnit: 1920.0,
    ch4KgPerUnit: 0.12,
    n2oKgPerUnit: 0.015,
    biogenicCo2KgPerUnit: 0,
    sf6KgPerUnit: 0,
    hfc134aKgPerUnit: 0,
    ch4Origin: 'combustion',
    relativeUncertaintyPct: 14.0,
    validFromYear: 2025,
  }),
];

export const VERSIONED_EMISSION_FACTORS: readonly VersionedEmissionFactor[] = Object.freeze(
  BUILTIN_VERSIONED_EMISSION_FACTORS,
);

// ---------------------------------------------------------------------------
// Input & Output Contracts
// ---------------------------------------------------------------------------

export interface GhgActivityRecord {
  readonly activityId: string;
  readonly description?: string | undefined;
  readonly facilityId?: string | undefined;
  readonly reportingPeriod?: string | undefined;
  readonly factorId: string;
  readonly factorVersion?: string | undefined;
  readonly quantity: number;
  readonly unit?: string | undefined;
  readonly activityUncertaintyPct?: number | undefined;
  readonly equitySharePct?: number | undefined;
  readonly hasOperationalControl?: boolean | undefined;
  readonly scopeOverride?: EmissionScope | undefined;
}

export interface IntensityDenominator {
  readonly value: number;
  readonly unit: string;
  readonly label?: string | undefined;
}

export interface Iso14064InventoryOptions {
  readonly consolidationApproach?: ConsolidationApproach | undefined;
  readonly referenceYear?: number | undefined;
  readonly organizationName?: string | undefined;
  readonly intensityDenominator?: IntensityDenominator | undefined;
  readonly customFactors?: readonly CustomEmissionFactorInput[] | undefined;
  /**
   * ABNT NBR ISO 14064-1:2022 Scope 2 dual-reporting basis when both location-based and
   * market-based electricity records are provided. Defaults to `'location_based'` so the two
   * accounting methods are NEVER summed together (zero double counting).
   */
  readonly scope2ReportingBasis?: ElectricityAccountingMethod | undefined;
}

export interface GasBreakdownTonnes {
  readonly co2Tonnes: number;
  readonly ch4Tonnes: number;
  readonly n2oTonnes: number;
  readonly sf6Tonnes: number;
  readonly hfc134aTonnes: number;
  readonly otherAr6GasesTonnes?: Readonly<Partial<Record<Iso14064Ar6GasKey, number>>> | undefined;
}

export interface GasBreakdownTCo2e {
  readonly co2TCo2e: number;
  readonly ch4TCo2e: number;
  readonly n2oTCo2e: number;
  readonly sf6TCo2e: number;
  readonly hfc134aTCo2e: number;
  readonly otherAr6GasesTCo2e?: Readonly<Partial<Record<Iso14064Ar6GasKey, number>>> | undefined;
}

export interface UncertaintySummary {
  readonly standard: 'IPCC-2006-Vol1-Ch3-Quadrature';
  readonly combinedRelUncertaintyPct: number;
  readonly absoluteHalfWidthTCo2e: number;
  readonly lowerBoundTCo2e: number;
  readonly upperBoundTCo2e: number;
}

export interface ScopeInventorySummary {
  readonly scope: EmissionScope;
  readonly activityCount: number;
  readonly gasesTonnes: GasBreakdownTonnes;
  readonly gasesTCo2e: GasBreakdownTCo2e;
  readonly totalTCo2e: number;
  readonly biogenicCo2Tonnes: number;
  readonly uncertainty: UncertaintySummary;
}

export interface Scope2MethodBreakdown {
  readonly locationBasedTCo2e: number;
  readonly marketBasedTCo2e: number;
  readonly unclassifiedTCo2e: number;
  readonly reportingBasisApplied: ElectricityAccountingMethod;
  readonly dualReportingDetected: boolean;
}

export interface EmissionIntensityIndicator {
  readonly tCo2ePerUnit: number;
  readonly scope1And2TCo2ePerUnit: number;
  readonly denominatorValue: number;
  readonly denominatorUnit: string;
  readonly denominatorLabel: string;
}

export interface FactorVersionManifestEntry {
  readonly factorId: string;
  readonly version: string;
  readonly sourceCitation: string;
}

export interface Iso14064AuditLine {
  readonly lineNumber: number;
  readonly activityId: string;
  readonly description: string;
  readonly facilityId: string | null;
  readonly reportingPeriod: string | null;
  readonly scope: EmissionScope;
  readonly iso14064Category: Iso14064Category;
  readonly factorId: string;
  readonly factorVersion: string;
  readonly sourceCitation: string;
  readonly unit: string;
  readonly rawQuantity: number;
  readonly consolidationApproach: ConsolidationApproach;
  readonly consolidationMultiplier: number;
  readonly effectiveQuantity: number;
  readonly ch4Origin: Ch4Origin;
  readonly ch4GwpApplied: number;
  readonly gasesTonnes: GasBreakdownTonnes;
  readonly gasesTCo2e: GasBreakdownTCo2e;
  readonly totalTCo2e: number;
  readonly biogenicCo2Tonnes: number;
  readonly activityUncertaintyPct: number;
  readonly factorUncertaintyPct: number;
  readonly combinedRelUncertaintyPct: number;
  readonly absoluteHalfWidthTCo2e: number;
  readonly formulaSummary: string;
}

export interface Iso14064InventoryReport {
  readonly standard: typeof ISO_14064_STANDARD_ID;
  readonly gwpBasis: typeof IPCC_GWP_BASIS_ID;
  readonly consolidationApproach: ConsolidationApproach;
  readonly referenceYear: number;
  readonly organizationName: string | null;
  readonly activityCount: number;
  readonly scopes: {
    readonly scope1: ScopeInventorySummary;
    readonly scope2: ScopeInventorySummary;
    readonly scope3: ScopeInventorySummary;
  };
  readonly scope2Breakdown: Scope2MethodBreakdown;
  readonly totals: {
    readonly gasesTonnes: GasBreakdownTonnes;
    readonly gasesTCo2e: GasBreakdownTCo2e;
    readonly totalTCo2e: number;
    readonly totalLocationBasedTCo2e: number;
    readonly totalMarketBasedTCo2e: number;
    readonly scope1And2TCo2e: number;
    readonly biogenicCo2Tonnes: number;
    readonly uncertainty: UncertaintySummary;
  };
  readonly totalTCo2e: number;
  readonly biogenicCo2Tonnes: number;
  readonly intensityIndicator: EmissionIntensityIndicator | null;
  readonly factorVersionsUsed: readonly FactorVersionManifestEntry[];
  readonly auditTrail: readonly Iso14064AuditLine[];
}

// ---------------------------------------------------------------------------
// Internal Helpers
// ---------------------------------------------------------------------------

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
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

function isLatestFactorCandidate(
  candidate: VersionedEmissionFactor,
  incumbent: VersionedEmissionFactor,
): boolean {
  if (candidate.validFromYear !== incumbent.validFromYear) {
    return candidate.validFromYear > incumbent.validFromYear;
  }
  return compareStringsLex(candidate.version, incumbent.version) > 0;
}

/**
 * Scaled Euclidean norm sqrt(sum(x_i^2)) resilient against float overflow/underflow.
 */
function euclideanNorm(values: readonly number[]): number {
  let maxAbs = 0;
  for (const v of values) {
    const absV = Math.abs(v);
    if (absV > maxAbs) {
      maxAbs = absV;
    }
  }
  if (maxAbs === 0) {
    return 0;
  }
  let sumScaledSq = 0;
  for (const v of values) {
    const scaled = v / maxAbs;
    sumScaledSq += scaled * scaled;
  }
  return maxAbs * Math.sqrt(sumScaledSq);
}

function buildQuadratureSummary(
  totalTCo2e: number,
  halfWidths: readonly number[],
): UncertaintySummary {
  const cleanTotal = normalizeZero(totalTCo2e);
  const absoluteHalfWidthTCo2e = normalizeZero(euclideanNorm(halfWidths));
  const combinedRelUncertaintyPct =
    cleanTotal > 0 ? normalizeZero((absoluteHalfWidthTCo2e / cleanTotal) * 100) : 0;
  const lowerBoundTCo2e = normalizeZero(Math.max(0, cleanTotal - absoluteHalfWidthTCo2e));
  const upperBoundTCo2e = normalizeZero(cleanTotal + absoluteHalfWidthTCo2e);

  return {
    standard: 'IPCC-2006-Vol1-Ch3-Quadrature',
    combinedRelUncertaintyPct,
    absoluteHalfWidthTCo2e,
    lowerBoundTCo2e,
    upperBoundTCo2e,
  };
}

function assertNonEmptyString(
  value: unknown,
  field: string,
  code: Iso14064InventoryErrorCode,
): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Iso14064InventoryError(code, field, 'Expected a non-empty string.');
  }
  return value.trim();
}

function assertNonNegativeFiniteNumber(
  value: unknown,
  field: string,
  code: Iso14064InventoryErrorCode,
): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Iso14064InventoryError(
      code,
      field,
      `Expected a non-negative finite number, received ${String(value)}.`,
    );
  }
  return value;
}

function assertValidScope(
  value: unknown,
  field: string,
  code: Iso14064InventoryErrorCode,
): EmissionScope {
  if (value !== 1 && value !== 2 && value !== 3) {
    throw new Iso14064InventoryError(
      code,
      field,
      `Emission scope must be 1, 2, or 3, received ${String(value)}.`,
    );
  }
  return value;
}

function defaultIsoCategoryForScope(scope: EmissionScope): Iso14064Category {
  if (scope === 1) {
    return 1;
  }
  if (scope === 2) {
    return 2;
  }
  return 4;
}

function normalizeCustomFactor(
  raw: CustomEmissionFactorInput,
  index: number,
): VersionedEmissionFactor {
  const prefix = `options.customFactors[${String(index)}]`;
  const factorId = assertNonEmptyString(raw.factorId, `${prefix}.factorId`, 'INVALID_CUSTOM_FACTOR');
  const version = assertNonEmptyString(raw.version, `${prefix}.version`, 'INVALID_CUSTOM_FACTOR');
  const sourceCitation = assertNonEmptyString(
    raw.sourceCitation,
    `${prefix}.sourceCitation`,
    'INVALID_CUSTOM_FACTOR',
  );
  const unit = assertNonEmptyString(raw.unit, `${prefix}.unit`, 'INVALID_CUSTOM_FACTOR');
  const scope = assertValidScope(raw.scope, `${prefix}.scope`, 'INVALID_CUSTOM_FACTOR');

  const co2KgPerUnit = assertNonNegativeFiniteNumber(
    raw.co2KgPerUnit,
    `${prefix}.co2KgPerUnit`,
    'INVALID_CUSTOM_FACTOR',
  );
  const ch4KgPerUnit = assertNonNegativeFiniteNumber(
    raw.ch4KgPerUnit,
    `${prefix}.ch4KgPerUnit`,
    'INVALID_CUSTOM_FACTOR',
  );
  const n2oKgPerUnit = assertNonNegativeFiniteNumber(
    raw.n2oKgPerUnit,
    `${prefix}.n2oKgPerUnit`,
    'INVALID_CUSTOM_FACTOR',
  );
  const biogenicCo2KgPerUnit = assertNonNegativeFiniteNumber(
    raw.biogenicCo2KgPerUnit,
    `${prefix}.biogenicCo2KgPerUnit`,
    'INVALID_CUSTOM_FACTOR',
  );
  const sf6KgPerUnit =
    raw.sf6KgPerUnit === undefined
      ? 0
      : assertNonNegativeFiniteNumber(
          raw.sf6KgPerUnit,
          `${prefix}.sf6KgPerUnit`,
          'INVALID_CUSTOM_FACTOR',
        );
  const hfc134aKgPerUnit =
    raw.hfc134aKgPerUnit === undefined
      ? 0
      : assertNonNegativeFiniteNumber(
          raw.hfc134aKgPerUnit,
          `${prefix}.hfc134aKgPerUnit`,
          'INVALID_CUSTOM_FACTOR',
        );
  const relativeUncertaintyPct = assertNonNegativeFiniteNumber(
    raw.relativeUncertaintyPct,
    `${prefix}.relativeUncertaintyPct`,
    'INVALID_CUSTOM_FACTOR',
  );

  let ch4Origin: Ch4Origin = 'fossil';
  if (raw.ch4Origin !== undefined) {
    if (!VALID_CH4_ORIGINS.has(raw.ch4Origin)) {
      throw new Iso14064InventoryError(
        'INVALID_CUSTOM_FACTOR',
        `${prefix}.ch4Origin`,
        `ch4Origin must be 'biogenic', 'combustion', 'fossil_fugitive_process', or 'fossil', received ${String(raw.ch4Origin)}.`,
      );
    }
    ch4Origin = raw.ch4Origin;
  }

  let extraGasKgPerUnit: Partial<Record<Iso14064Ar6GasKey, number>> | undefined;
  if (raw.extraGasKgPerUnit !== undefined) {
    if (
      typeof raw.extraGasKgPerUnit !== 'object' ||
      raw.extraGasKgPerUnit === null ||
      Array.isArray(raw.extraGasKgPerUnit)
    ) {
      throw new Iso14064InventoryError(
        'INVALID_CUSTOM_FACTOR',
        `${prefix}.extraGasKgPerUnit`,
        'extraGasKgPerUnit must be a plain record of IPCC AR6 gas keys to non-negative numbers.',
      );
    }
    const parsedExtra: Partial<Record<Iso14064Ar6GasKey, number>> = {};
    for (const [gasKey, gasVal] of Object.entries(raw.extraGasKgPerUnit)) {
      if (gasVal === undefined) {
        continue;
      }
      if (!VALID_AR6_GAS_KEYS.has(gasKey)) {
        throw new Iso14064InventoryError(
          'INVALID_CUSTOM_FACTOR',
          `${prefix}.extraGasKgPerUnit.${gasKey}`,
          `Unknown IPCC AR6 gas key '${gasKey}'.`,
        );
      }
      parsedExtra[gasKey as Iso14064Ar6GasKey] = assertNonNegativeFiniteNumber(
        gasVal,
        `${prefix}.extraGasKgPerUnit.${gasKey}`,
        'INVALID_CUSTOM_FACTOR',
      );
    }
    if (Object.keys(parsedExtra).length > 0) {
      extraGasKgPerUnit = Object.freeze(parsedExtra);
    }
  }

  let iso14064Category: Iso14064Category = defaultIsoCategoryForScope(scope);
  if (raw.iso14064Category !== undefined) {
    if (
      raw.iso14064Category !== 1 &&
      raw.iso14064Category !== 2 &&
      raw.iso14064Category !== 3 &&
      raw.iso14064Category !== 4 &&
      raw.iso14064Category !== 5 &&
      raw.iso14064Category !== 6
    ) {
      throw new Iso14064InventoryError(
        'INVALID_CUSTOM_FACTOR',
        `${prefix}.iso14064Category`,
        `iso14064Category must be an integer 1..6, received ${String(raw.iso14064Category)}.`,
      );
    }
    iso14064Category = raw.iso14064Category;
  }

  let validFromYear: number = DEFAULT_REFERENCE_YEAR;
  if (raw.validFromYear !== undefined) {
    if (
      typeof raw.validFromYear !== 'number' ||
      !Number.isInteger(raw.validFromYear) ||
      raw.validFromYear < 1990 ||
      raw.validFromYear > 2100
    ) {
      throw new Iso14064InventoryError(
        'INVALID_CUSTOM_FACTOR',
        `${prefix}.validFromYear`,
        `validFromYear must be an integer in [1990, 2100], received ${String(raw.validFromYear)}.`,
      );
    }
    validFromYear = raw.validFromYear;
  }

  let electricityMethod: ElectricityAccountingMethod | undefined;
  if (raw.electricityMethod !== undefined) {
    if (
      raw.electricityMethod !== 'location_based' &&
      raw.electricityMethod !== 'market_based'
    ) {
      throw new Iso14064InventoryError(
        'INVALID_CUSTOM_FACTOR',
        `${prefix}.electricityMethod`,
        `electricityMethod must be 'location_based' or 'market_based'.`,
      );
    }
    electricityMethod = raw.electricityMethod;
  }

  const label =
    raw.label !== undefined && raw.label.trim().length > 0 ? raw.label.trim() : factorId;

  const base: VersionedEmissionFactor = {
    factorId,
    version,
    label,
    sourceCitation,
    scope,
    iso14064Category,
    unit,
    co2KgPerUnit,
    ch4KgPerUnit,
    n2oKgPerUnit,
    biogenicCo2KgPerUnit,
    sf6KgPerUnit,
    hfc134aKgPerUnit,
    ...(extraGasKgPerUnit !== undefined ? { extraGasKgPerUnit } : {}),
    ch4Origin,
    relativeUncertaintyPct,
    validFromYear,
    ...(electricityMethod !== undefined ? { electricityMethod } : {}),
    ...(raw.active !== undefined ? { active: raw.active } : {}),
  };

  return base;
}

function resolveFactorFromCatalog(
  catalog: readonly VersionedEmissionFactor[],
  factorId: string,
  version: string | undefined,
): { readonly factor: VersionedEmissionFactor | null; readonly hasAnyVersionForId: boolean } {
  let latestActive: VersionedEmissionFactor | null = null;
  let latestAny: VersionedEmissionFactor | null = null;
  let hasAnyVersionForId = false;

  for (const entry of catalog) {
    if (entry.factorId !== factorId) {
      continue;
    }
    hasAnyVersionForId = true;
    if (version !== undefined) {
      if (entry.version === version) {
        return { factor: entry, hasAnyVersionForId: true };
      }
    } else {
      if (latestAny === null || isLatestFactorCandidate(entry, latestAny)) {
        latestAny = entry;
      }
      if (
        entry.active !== false &&
        (latestActive === null || isLatestFactorCandidate(entry, latestActive))
      ) {
        latestActive = entry;
      }
    }
  }

  return {
    factor: version !== undefined ? null : (latestActive ?? latestAny),
    hasAnyVersionForId,
  };
}

// ---------------------------------------------------------------------------
// Public Catalog Query Helpers
// ---------------------------------------------------------------------------

/**
 * Resolves an emission factor from the built-in versioned catalog.
 * When `version` is omitted, selects the most recent valid version for `factorId`.
 */
export function resolveEmissionFactor(
  factorId: string,
  version?: string,
): VersionedEmissionFactor | null {
  if (typeof factorId !== 'string' || factorId.trim().length === 0) {
    return null;
  }
  const cleanId = factorId.trim();
  const cleanVersion =
    version !== undefined && version.trim().length > 0 ? version.trim() : undefined;
  const resolved = resolveFactorFromCatalog(VERSIONED_EMISSION_FACTORS, cleanId, cleanVersion);
  return resolved.factor;
}

/**
 * Lists emission factors in the built-in catalog for a given scope (1, 2, or 3).
 * Set `latestOnly = true` to return only the latest version per `factorId`.
 */
export function listEmissionFactorsByScope(
  scope: EmissionScope,
  latestOnly = false,
): readonly VersionedEmissionFactor[] {
  assertValidScope(scope, 'scope', 'INVALID_SCOPE');
  const scoped = VERSIONED_EMISSION_FACTORS.filter((entry) => entry.scope === scope);
  if (!latestOnly) {
    return scoped;
  }

  const latestById = new Map<string, VersionedEmissionFactor>();
  for (const entry of scoped) {
    const existing = latestById.get(entry.factorId);
    if (existing === undefined) {
      latestById.set(entry.factorId, entry);
      continue;
    }
    const existingActive = existing.active !== false;
    const candidateActive = entry.active !== false;
    if (candidateActive && !existingActive) {
      latestById.set(entry.factorId, entry);
    } else if (candidateActive === existingActive && isLatestFactorCandidate(entry, existing)) {
      latestById.set(entry.factorId, entry);
    }
  }
  return Array.from(latestById.values());
}

// ---------------------------------------------------------------------------
// Scope Accumulator
// ---------------------------------------------------------------------------

interface MutableScopeAccumulator {
  activityCount: number;
  co2Tonnes: number;
  ch4Tonnes: number;
  n2oTonnes: number;
  sf6Tonnes: number;
  hfc134aTonnes: number;
  otherAr6GasesTonnes: Partial<Record<Iso14064Ar6GasKey, number>>;
  co2TCo2e: number;
  ch4TCo2e: number;
  n2oTCo2e: number;
  sf6TCo2e: number;
  hfc134aTCo2e: number;
  otherAr6GasesTCo2e: Partial<Record<Iso14064Ar6GasKey, number>>;
  totalTCo2e: number;
  biogenicCo2Tonnes: number;
  halfWidths: number[];
}

function createScopeAccumulator(): MutableScopeAccumulator {
  return {
    activityCount: 0,
    co2Tonnes: 0,
    ch4Tonnes: 0,
    n2oTonnes: 0,
    sf6Tonnes: 0,
    hfc134aTonnes: 0,
    otherAr6GasesTonnes: {},
    co2TCo2e: 0,
    ch4TCo2e: 0,
    n2oTCo2e: 0,
    sf6TCo2e: 0,
    hfc134aTCo2e: 0,
    otherAr6GasesTCo2e: {},
    totalTCo2e: 0,
    biogenicCo2Tonnes: 0,
    halfWidths: [],
  };
}

function mergeGasMapInto(
  target: Partial<Record<Iso14064Ar6GasKey, number>>,
  source: Readonly<Partial<Record<Iso14064Ar6GasKey, number>>> | undefined,
): void {
  if (source === undefined) {
    return;
  }
  for (const [key, val] of Object.entries(source)) {
    if (typeof val === 'number' && Number.isFinite(val) && val !== 0) {
      const gasKey = key as Iso14064Ar6GasKey;
      target[gasKey] = normalizeZero((target[gasKey] ?? 0) + val);
    }
  }
}

function freezeGasMapOrEmpty(
  source: Partial<Record<Iso14064Ar6GasKey, number>>,
): Readonly<Partial<Record<Iso14064Ar6GasKey, number>>> {
  const out: Partial<Record<Iso14064Ar6GasKey, number>> = {};
  for (const [key, val] of Object.entries(source)) {
    if (typeof val === 'number' && Number.isFinite(val) && val !== 0) {
      out[key as Iso14064Ar6GasKey] = normalizeZero(val);
    }
  }
  return Object.freeze(out);
}

function accumulateLine(
  acc: MutableScopeAccumulator,
  gasesTonnes: GasBreakdownTonnes,
  gasesTCo2e: GasBreakdownTCo2e,
  totalTCo2e: number,
  biogenicCo2Tonnes: number,
  halfWidthTCo2e: number,
): void {
  acc.activityCount += 1;
  acc.co2Tonnes += gasesTonnes.co2Tonnes;
  acc.ch4Tonnes += gasesTonnes.ch4Tonnes;
  acc.n2oTonnes += gasesTonnes.n2oTonnes;
  acc.sf6Tonnes += gasesTonnes.sf6Tonnes;
  acc.hfc134aTonnes += gasesTonnes.hfc134aTonnes;
  mergeGasMapInto(acc.otherAr6GasesTonnes, gasesTonnes.otherAr6GasesTonnes);
  acc.co2TCo2e += gasesTCo2e.co2TCo2e;
  acc.ch4TCo2e += gasesTCo2e.ch4TCo2e;
  acc.n2oTCo2e += gasesTCo2e.n2oTCo2e;
  acc.sf6TCo2e += gasesTCo2e.sf6TCo2e;
  acc.hfc134aTCo2e += gasesTCo2e.hfc134aTCo2e;
  mergeGasMapInto(acc.otherAr6GasesTCo2e, gasesTCo2e.otherAr6GasesTCo2e);
  acc.totalTCo2e += totalTCo2e;
  acc.biogenicCo2Tonnes += biogenicCo2Tonnes;
  acc.halfWidths.push(halfWidthTCo2e);
}

function mergeAccumulators(
  ...sources: readonly MutableScopeAccumulator[]
): MutableScopeAccumulator {
  const merged = createScopeAccumulator();
  for (const src of sources) {
    merged.activityCount += src.activityCount;
    merged.co2Tonnes += src.co2Tonnes;
    merged.ch4Tonnes += src.ch4Tonnes;
    merged.n2oTonnes += src.n2oTonnes;
    merged.sf6Tonnes += src.sf6Tonnes;
    merged.hfc134aTonnes += src.hfc134aTonnes;
    mergeGasMapInto(merged.otherAr6GasesTonnes, src.otherAr6GasesTonnes);
    merged.co2TCo2e += src.co2TCo2e;
    merged.ch4TCo2e += src.ch4TCo2e;
    merged.n2oTCo2e += src.n2oTCo2e;
    merged.sf6TCo2e += src.sf6TCo2e;
    merged.hfc134aTCo2e += src.hfc134aTCo2e;
    mergeGasMapInto(merged.otherAr6GasesTCo2e, src.otherAr6GasesTCo2e);
    merged.totalTCo2e += src.totalTCo2e;
    merged.biogenicCo2Tonnes += src.biogenicCo2Tonnes;
    for (const hw of src.halfWidths) {
      merged.halfWidths.push(hw);
    }
  }
  return merged;
}

function finalizeScopeSummary(
  scope: EmissionScope,
  acc: MutableScopeAccumulator,
): ScopeInventorySummary {
  const totalTCo2e = normalizeZero(acc.totalTCo2e);
  return {
    scope,
    activityCount: acc.activityCount,
    gasesTonnes: {
      co2Tonnes: normalizeZero(acc.co2Tonnes),
      ch4Tonnes: normalizeZero(acc.ch4Tonnes),
      n2oTonnes: normalizeZero(acc.n2oTonnes),
      sf6Tonnes: normalizeZero(acc.sf6Tonnes),
      hfc134aTonnes: normalizeZero(acc.hfc134aTonnes),
      otherAr6GasesTonnes: freezeGasMapOrEmpty(acc.otherAr6GasesTonnes),
    },
    gasesTCo2e: {
      co2TCo2e: normalizeZero(acc.co2TCo2e),
      ch4TCo2e: normalizeZero(acc.ch4TCo2e),
      n2oTCo2e: normalizeZero(acc.n2oTCo2e),
      sf6TCo2e: normalizeZero(acc.sf6TCo2e),
      hfc134aTCo2e: normalizeZero(acc.hfc134aTCo2e),
      otherAr6GasesTCo2e: freezeGasMapOrEmpty(acc.otherAr6GasesTCo2e),
    },
    totalTCo2e,
    biogenicCo2Tonnes: normalizeZero(acc.biogenicCo2Tonnes),
    uncertainty: buildQuadratureSummary(totalTCo2e, acc.halfWidths),
  };
}

// ---------------------------------------------------------------------------
// Core Inventory Computation Engine
// ---------------------------------------------------------------------------

/**
 * Computes a complete, auditable ABNT NBR ISO 14064-1 corporate GHG inventory
 * across Scopes 1, 2, and 3 using IPCC AR6 100-year GWP values and IPCC 2006
 * Approach 1 quadrature uncertainty propagation.
 */
export function computeIso14064Inventory(
  activities: readonly GhgActivityRecord[],
  options?: Iso14064InventoryOptions,
): Iso14064InventoryReport {
  if (!Array.isArray(activities)) {
    throw new Iso14064InventoryError(
      'INVALID_ACTIVITIES_INPUT',
      'activities',
      'Activities input must be an array.',
    );
  }

  const consolidationApproach: ConsolidationApproach =
    options?.consolidationApproach ?? 'operational_control';
  if (
    consolidationApproach !== 'operational_control' &&
    consolidationApproach !== 'equity_share'
  ) {
    throw new Iso14064InventoryError(
      'INVALID_CONSOLIDATION_APPROACH',
      'options.consolidationApproach',
      `Consolidation approach must be 'operational_control' or 'equity_share', received ${String(consolidationApproach)}.`,
    );
  }

  const referenceYear = options?.referenceYear ?? DEFAULT_REFERENCE_YEAR;
  if (
    typeof referenceYear !== 'number' ||
    !Number.isInteger(referenceYear) ||
    referenceYear < 1990 ||
    referenceYear > 2100
  ) {
    throw new Iso14064InventoryError(
      'INVALID_REFERENCE_YEAR',
      'options.referenceYear',
      `Reference year must be an integer within [1990, 2100], received ${String(referenceYear)}.`,
    );
  }

  const organizationName =
    options?.organizationName !== undefined && options.organizationName.trim().length > 0
      ? options.organizationName.trim()
      : null;

  let validatedDenominator: {
    readonly value: number;
    readonly unit: string;
    readonly label: string;
  } | null = null;

  if (options?.intensityDenominator !== undefined) {
    const denom = options.intensityDenominator;
    if (typeof denom.value !== 'number' || !Number.isFinite(denom.value) || denom.value <= 0) {
      throw new Iso14064InventoryError(
        'INVALID_INTENSITY_DENOMINATOR',
        'options.intensityDenominator.value',
        `Intensity denominator value must be a strictly positive finite number, received ${String(denom.value)}.`,
      );
    }
    const denomUnit = assertNonEmptyString(
      denom.unit,
      'options.intensityDenominator.unit',
      'INVALID_INTENSITY_DENOMINATOR',
    );
    const denomLabel =
      denom.label !== undefined && denom.label.trim().length > 0 ? denom.label.trim() : denomUnit;
    validatedDenominator = {
      value: denom.value,
      unit: denomUnit,
      label: denomLabel,
    };
  }

  const customCatalog: VersionedEmissionFactor[] = [];
  const customKeys = new Set<string>();
  if (options?.customFactors !== undefined) {
    if (!Array.isArray(options.customFactors)) {
      throw new Iso14064InventoryError(
        'INVALID_CUSTOM_FACTOR',
        'options.customFactors',
        'customFactors must be an array.',
      );
    }
    for (let i = 0; i < options.customFactors.length; i += 1) {
      const rawFactor = options.customFactors[i];
      if (rawFactor === undefined) {
        continue;
      }
      const normalized = normalizeCustomFactor(rawFactor, i);
      const compositeKey = `${normalized.factorId}@${normalized.version}`;
      if (customKeys.has(compositeKey)) {
        throw new Iso14064InventoryError(
          'INVALID_CUSTOM_FACTOR',
          `options.customFactors[${String(i)}]`,
          `Duplicate custom emission factor key '${compositeKey}'.`,
        );
      }
      customKeys.add(compositeKey);
      customCatalog.push(normalized);
    }
  }

  const seenActivityIds = new Set<string>();
  const scope1Acc = createScopeAccumulator();
  const scope2LocationAcc = createScopeAccumulator();
  const scope2MarketAcc = createScopeAccumulator();
  const scope2UnclassifiedAcc = createScopeAccumulator();
  const scope3Acc = createScopeAccumulator();

  let scope2LocationTCo2e = 0;
  let scope2MarketTCo2e = 0;
  let scope2UnclassifiedTCo2e = 0;
  let hasScope2Location = false;
  let hasScope2Market = false;

  const auditTrail: Iso14064AuditLine[] = [];
  const manifestMap = new Map<string, FactorVersionManifestEntry>();

  for (let i = 0; i < activities.length; i += 1) {
    const record = activities[i];
    if (record === undefined) {
      continue;
    }
    const fieldPrefix = `activities[${String(i)}]`;

    const activityId = assertNonEmptyString(
      record.activityId,
      `${fieldPrefix}.activityId`,
      'INVALID_ACTIVITY_ID',
    );
    if (seenActivityIds.has(activityId)) {
      throw new Iso14064InventoryError(
        'DUPLICATE_ACTIVITY_ID',
        `${fieldPrefix}.activityId`,
        `Duplicate activityId '${activityId}' violates audit uniqueness.`,
      );
    }
    seenActivityIds.add(activityId);

    const factorId = assertNonEmptyString(
      record.factorId,
      `${fieldPrefix}.factorId`,
      'UNKNOWN_EMISSION_FACTOR',
    );
    let requestedVersion: string | undefined;
    if (record.factorVersion !== undefined) {
      requestedVersion = assertNonEmptyString(
        record.factorVersion,
        `${fieldPrefix}.factorVersion`,
        'FACTOR_VERSION_MISMATCH',
      );
    }

    const customLookup = resolveFactorFromCatalog(customCatalog, factorId, requestedVersion);
    const builtinLookup = resolveFactorFromCatalog(
      VERSIONED_EMISSION_FACTORS,
      factorId,
      requestedVersion,
    );

    const resolvedFactor = customLookup.factor ?? builtinLookup.factor;
    if (resolvedFactor === null) {
      const idExists = customLookup.hasAnyVersionForId || builtinLookup.hasAnyVersionForId;
      if (idExists && requestedVersion !== undefined) {
        throw new Iso14064InventoryError(
          'FACTOR_VERSION_MISMATCH',
          `${fieldPrefix}.factorVersion`,
          `Emission factor '${factorId}' has no registered version '${requestedVersion}'.`,
        );
      }
      throw new Iso14064InventoryError(
        'UNKNOWN_EMISSION_FACTOR',
        `${fieldPrefix}.factorId`,
        `Emission factor '${factorId}' was not found in the versioned catalog.`,
      );
    }

    const rawQuantity = assertNonNegativeFiniteNumber(
      record.quantity,
      `${fieldPrefix}.quantity`,
      'INVALID_QUANTITY',
    );

    if (record.unit !== undefined) {
      const providedUnit = assertNonEmptyString(
        record.unit,
        `${fieldPrefix}.unit`,
        'INVALID_UNIT',
      );
      if (providedUnit !== resolvedFactor.unit) {
        throw new Iso14064InventoryError(
          'UNIT_MISMATCH',
          `${fieldPrefix}.unit`,
          `Activity unit '${providedUnit}' does not match factor '${resolvedFactor.factorId}@${resolvedFactor.version}' unit '${resolvedFactor.unit}'.`,
        );
      }
    }

    const activityUncertaintyPct =
      record.activityUncertaintyPct === undefined
        ? 0
        : assertNonNegativeFiniteNumber(
            record.activityUncertaintyPct,
            `${fieldPrefix}.activityUncertaintyPct`,
            'INVALID_UNCERTAINTY',
          );

    const equitySharePct =
      record.equitySharePct === undefined
        ? 100
        : assertNonNegativeFiniteNumber(
            record.equitySharePct,
            `${fieldPrefix}.equitySharePct`,
            'INVALID_EQUITY_SHARE',
          );
    if (equitySharePct > 100) {
      throw new Iso14064InventoryError(
        'INVALID_EQUITY_SHARE',
        `${fieldPrefix}.equitySharePct`,
        `equitySharePct must lie within [0, 100], received ${String(equitySharePct)}.`,
      );
    }

    let hasOperationalControl = true;
    if (record.hasOperationalControl !== undefined) {
      if (typeof record.hasOperationalControl !== 'boolean') {
        throw new Iso14064InventoryError(
          'INVALID_OPERATIONAL_CONTROL',
          `${fieldPrefix}.hasOperationalControl`,
          `hasOperationalControl must be a boolean, received ${String(record.hasOperationalControl)}.`,
        );
      }
      hasOperationalControl = record.hasOperationalControl;
    }

    const effectiveScope: EmissionScope =
      record.scopeOverride === undefined
        ? resolvedFactor.scope
        : assertValidScope(
            record.scopeOverride,
            `${fieldPrefix}.scopeOverride`,
            'INVALID_SCOPE',
          );

    const consolidationMultiplier =
      consolidationApproach === 'equity_share'
        ? equitySharePct / 100
        : hasOperationalControl
          ? 1
          : 0;

    const effectiveQuantity = normalizeZero(rawQuantity * consolidationMultiplier);

    let co2Tonnes = normalizeZero((effectiveQuantity * resolvedFactor.co2KgPerUnit) / 1000);
    let ch4Tonnes = normalizeZero((effectiveQuantity * resolvedFactor.ch4KgPerUnit) / 1000);
    let n2oTonnes = normalizeZero((effectiveQuantity * resolvedFactor.n2oKgPerUnit) / 1000);
    let sf6Tonnes = normalizeZero((effectiveQuantity * resolvedFactor.sf6KgPerUnit) / 1000);
    let hfc134aTonnes = normalizeZero(
      (effectiveQuantity * resolvedFactor.hfc134aKgPerUnit) / 1000,
    );
    const biogenicCo2Tonnes = normalizeZero(
      (effectiveQuantity * resolvedFactor.biogenicCo2KgPerUnit) / 1000,
    );

    const ch4GwpApplied = resolveCh4GwpAr6(resolvedFactor.ch4Origin);

    let co2TCo2e = normalizeZero(co2Tonnes * GWP_AR6_100Y.CO2);
    let ch4TCo2e = normalizeZero(ch4Tonnes * ch4GwpApplied);
    let n2oTCo2e = normalizeZero(n2oTonnes * GWP_AR6_100Y.N2O);
    let sf6TCo2e = normalizeZero(sf6Tonnes * GWP_AR6_100Y.SF6);
    let hfc134aTCo2e = normalizeZero(hfc134aTonnes * GWP_AR6_100Y.HFC_134a);

    const otherAr6GasesTonnesMutable: Partial<Record<Iso14064Ar6GasKey, number>> = {};
    const otherAr6GasesTCo2eMutable: Partial<Record<Iso14064Ar6GasKey, number>> = {};
    let otherAr6TCo2e = 0;

    if (resolvedFactor.extraGasKgPerUnit !== undefined) {
      for (const [gasKeyRaw, kgPerUnit] of Object.entries(resolvedFactor.extraGasKgPerUnit)) {
        if (typeof kgPerUnit !== 'number' || !Number.isFinite(kgPerUnit) || kgPerUnit <= 0) {
          continue;
        }
        const gasKey = gasKeyRaw as Iso14064Ar6GasKey;
        const gwp = GWP_AR6_100Y[gasKey];
        if (typeof gwp !== 'number' || !Number.isFinite(gwp)) {
          continue;
        }
        const gasTonnes = normalizeZero((effectiveQuantity * kgPerUnit) / 1000);
        const gasTCo2e = normalizeZero(gasTonnes * gwp);
        if (gasKey === 'CO2') {
          co2Tonnes = normalizeZero(co2Tonnes + gasTonnes);
          co2TCo2e = normalizeZero(co2TCo2e + gasTCo2e);
        } else if (gasKey === 'N2O') {
          n2oTonnes = normalizeZero(n2oTonnes + gasTonnes);
          n2oTCo2e = normalizeZero(n2oTCo2e + gasTCo2e);
        } else if (gasKey === 'SF6') {
          sf6Tonnes = normalizeZero(sf6Tonnes + gasTonnes);
          sf6TCo2e = normalizeZero(sf6TCo2e + gasTCo2e);
        } else if (gasKey === 'HFC_134a') {
          hfc134aTonnes = normalizeZero(hfc134aTonnes + gasTonnes);
          hfc134aTCo2e = normalizeZero(hfc134aTCo2e + gasTCo2e);
        } else if (
          gasKey === 'CH4_biogenic' ||
          gasKey === 'CH4_combustion_biogenic' ||
          gasKey === 'CH4_fossil' ||
          gasKey === 'CH4_fossil_non_combustion'
        ) {
          ch4Tonnes = normalizeZero(ch4Tonnes + gasTonnes);
          ch4TCo2e = normalizeZero(ch4TCo2e + gasTCo2e);
        } else {
          otherAr6GasesTonnesMutable[gasKey] = normalizeZero(
            (otherAr6GasesTonnesMutable[gasKey] ?? 0) + gasTonnes,
          );
          otherAr6GasesTCo2eMutable[gasKey] = normalizeZero(
            (otherAr6GasesTCo2eMutable[gasKey] ?? 0) + gasTCo2e,
          );
          otherAr6TCo2e = normalizeZero(otherAr6TCo2e + gasTCo2e);
        }
      }
    }

    const otherAr6GasesTonnes = freezeGasMapOrEmpty(otherAr6GasesTonnesMutable);
    const otherAr6GasesTCo2e = freezeGasMapOrEmpty(otherAr6GasesTCo2eMutable);

    // Per ABNT NBR ISO 14064-1, biogenic CO2 is explicitly excluded from fossil/anthropogenic tCO2e.
    const lineTotalTCo2e = normalizeZero(
      co2TCo2e + ch4TCo2e + n2oTCo2e + sf6TCo2e + hfc134aTCo2e + otherAr6TCo2e,
    );

    // IPCC 2006 Vol. 1 Ch. 3 Eq. 3.1 multiplicative relative uncertainty in quadrature.
    const combinedRelUncertaintyPct = normalizeZero(
      Math.hypot(activityUncertaintyPct, resolvedFactor.relativeUncertaintyPct),
    );
    const absoluteHalfWidthTCo2e = normalizeZero(
      lineTotalTCo2e * (combinedRelUncertaintyPct / 100),
    );

    const gasesTonnes: GasBreakdownTonnes = {
      co2Tonnes,
      ch4Tonnes,
      n2oTonnes,
      sf6Tonnes,
      hfc134aTonnes,
      otherAr6GasesTonnes,
    };
    const gasesTCo2e: GasBreakdownTCo2e = {
      co2TCo2e,
      ch4TCo2e,
      n2oTCo2e,
      sf6TCo2e,
      hfc134aTCo2e,
      otherAr6GasesTCo2e,
    };

    if (effectiveScope === 1) {
      accumulateLine(
        scope1Acc,
        gasesTonnes,
        gasesTCo2e,
        lineTotalTCo2e,
        biogenicCo2Tonnes,
        absoluteHalfWidthTCo2e,
      );
    } else if (effectiveScope === 2) {
      if (resolvedFactor.electricityMethod === 'location_based') {
        hasScope2Location = true;
        scope2LocationTCo2e += lineTotalTCo2e;
        accumulateLine(
          scope2LocationAcc,
          gasesTonnes,
          gasesTCo2e,
          lineTotalTCo2e,
          biogenicCo2Tonnes,
          absoluteHalfWidthTCo2e,
        );
      } else if (resolvedFactor.electricityMethod === 'market_based') {
        hasScope2Market = true;
        scope2MarketTCo2e += lineTotalTCo2e;
        accumulateLine(
          scope2MarketAcc,
          gasesTonnes,
          gasesTCo2e,
          lineTotalTCo2e,
          biogenicCo2Tonnes,
          absoluteHalfWidthTCo2e,
        );
      } else {
        scope2UnclassifiedTCo2e += lineTotalTCo2e;
        accumulateLine(
          scope2UnclassifiedAcc,
          gasesTonnes,
          gasesTCo2e,
          lineTotalTCo2e,
          biogenicCo2Tonnes,
          absoluteHalfWidthTCo2e,
        );
      }
    } else {
      accumulateLine(
        scope3Acc,
        gasesTonnes,
        gasesTCo2e,
        lineTotalTCo2e,
        biogenicCo2Tonnes,
        absoluteHalfWidthTCo2e,
      );
    }

    const manifestKey = `${resolvedFactor.factorId}@${resolvedFactor.version}`;
    if (!manifestMap.has(manifestKey)) {
      manifestMap.set(manifestKey, {
        factorId: resolvedFactor.factorId,
        version: resolvedFactor.version,
        sourceCitation: resolvedFactor.sourceCitation,
      });
    }

    const description =
      record.description !== undefined && record.description.trim().length > 0
        ? record.description.trim()
        : resolvedFactor.label;
    const facilityId =
      record.facilityId !== undefined && record.facilityId.trim().length > 0
        ? record.facilityId.trim()
        : null;
    const reportingPeriod =
      record.reportingPeriod !== undefined && record.reportingPeriod.trim().length > 0
        ? record.reportingPeriod.trim()
        : null;

    const extraGasFormulaTerms = Object.entries(otherAr6GasesTonnes)
      .map(([gasKey, tonnes]) => {
        const gwp = GWP_AR6_100Y[gasKey as Iso14064Ar6GasKey];
        return `+(${gasKey}:${(tonnes ?? 0).toFixed(6)}*${String(gwp)})`;
      })
      .join('');

    const formulaSummary =
      `Q_eff=${String(rawQuantity)}*${String(consolidationMultiplier)}=${String(effectiveQuantity)} ${resolvedFactor.unit}; ` +
      `tCO2e=(CO2:${co2Tonnes.toFixed(6)}*1)+(CH4:${ch4Tonnes.toFixed(6)}*${String(ch4GwpApplied)})+` +
      `(N2O:${n2oTonnes.toFixed(6)}*${String(GWP_AR6_100Y.N2O)})+` +
      `(SF6:${sf6Tonnes.toFixed(6)}*${String(GWP_AR6_100Y.SF6)})+` +
      `(HFC134a:${hfc134aTonnes.toFixed(6)}*${String(GWP_AR6_100Y.HFC_134a)})${extraGasFormulaTerms}=${lineTotalTCo2e.toFixed(6)}; ` +
      `biogenicCO2=${biogenicCo2Tonnes.toFixed(6)} t; U=${combinedRelUncertaintyPct.toFixed(2)}%`;

    auditTrail.push({
      lineNumber: i + 1,
      activityId,
      description,
      facilityId,
      reportingPeriod,
      scope: effectiveScope,
      iso14064Category:
        effectiveScope === resolvedFactor.scope
          ? resolvedFactor.iso14064Category
          : defaultIsoCategoryForScope(effectiveScope),
      factorId: resolvedFactor.factorId,
      factorVersion: resolvedFactor.version,
      sourceCitation: resolvedFactor.sourceCitation,
      unit: resolvedFactor.unit,
      rawQuantity,
      consolidationApproach,
      consolidationMultiplier,
      effectiveQuantity,
      ch4Origin: resolvedFactor.ch4Origin,
      ch4GwpApplied,
      gasesTonnes,
      gasesTCo2e,
      totalTCo2e: lineTotalTCo2e,
      biogenicCo2Tonnes,
      activityUncertaintyPct,
      factorUncertaintyPct: resolvedFactor.relativeUncertaintyPct,
      combinedRelUncertaintyPct,
      absoluteHalfWidthTCo2e,
      formulaSummary,
    });
  }

  const dualReportingDetected = hasScope2Location && hasScope2Market;
  const reportingBasisApplied: ElectricityAccountingMethod =
    options?.scope2ReportingBasis !== undefined
      ? options.scope2ReportingBasis
      : hasScope2Location
        ? 'location_based'
        : hasScope2Market
          ? 'market_based'
          : 'location_based';

  // ABNT NBR ISO 14064-1:2022 dual reporting invariant:
  // Location-based and market-based Scope 2 electricity are NEVER summed together into inventory totals.
  const selectedScope2Acc = mergeAccumulators(
    reportingBasisApplied === 'market_based' ? scope2MarketAcc : scope2LocationAcc,
    scope2UnclassifiedAcc,
  );
  const totalAcc = mergeAccumulators(scope1Acc, selectedScope2Acc, scope3Acc);

  const scope1 = finalizeScopeSummary(1, scope1Acc);
  const scope2 = finalizeScopeSummary(2, selectedScope2Acc);
  const scope3 = finalizeScopeSummary(3, scope3Acc);

  const totalTCo2e = normalizeZero(totalAcc.totalTCo2e);
  const totalLocationBasedTCo2e = normalizeZero(
    scope1.totalTCo2e + scope2LocationTCo2e + scope2UnclassifiedTCo2e + scope3.totalTCo2e,
  );
  const totalMarketBasedTCo2e = normalizeZero(
    scope1.totalTCo2e + scope2MarketTCo2e + scope2UnclassifiedTCo2e + scope3.totalTCo2e,
  );
  const scope1And2TCo2e = normalizeZero(scope1.totalTCo2e + scope2.totalTCo2e);
  const biogenicCo2Tonnes = normalizeZero(totalAcc.biogenicCo2Tonnes);
  const totalUncertainty = buildQuadratureSummary(totalTCo2e, totalAcc.halfWidths);

  const intensityIndicator: EmissionIntensityIndicator | null =
    validatedDenominator !== null
      ? {
          tCo2ePerUnit: normalizeZero(totalTCo2e / validatedDenominator.value),
          scope1And2TCo2ePerUnit: normalizeZero(scope1And2TCo2e / validatedDenominator.value),
          denominatorValue: validatedDenominator.value,
          denominatorUnit: validatedDenominator.unit,
          denominatorLabel: validatedDenominator.label,
        }
      : null;

  const factorVersionsUsed = Array.from(manifestMap.values()).sort((a, b) => {
    const idCmp = compareStringsLex(a.factorId, b.factorId);
    return idCmp !== 0 ? idCmp : compareStringsLex(a.version, b.version);
  });

  return {
    standard: ISO_14064_STANDARD_ID,
    gwpBasis: IPCC_GWP_BASIS_ID,
    consolidationApproach,
    referenceYear,
    organizationName,
    activityCount: auditTrail.length,
    scopes: {
      scope1,
      scope2,
      scope3,
    },
    scope2Breakdown: {
      locationBasedTCo2e: normalizeZero(scope2LocationTCo2e),
      marketBasedTCo2e: normalizeZero(scope2MarketTCo2e),
      unclassifiedTCo2e: normalizeZero(scope2UnclassifiedTCo2e),
      reportingBasisApplied,
      dualReportingDetected,
    },
    totals: {
      gasesTonnes: {
        co2Tonnes: normalizeZero(totalAcc.co2Tonnes),
        ch4Tonnes: normalizeZero(totalAcc.ch4Tonnes),
        n2oTonnes: normalizeZero(totalAcc.n2oTonnes),
        sf6Tonnes: normalizeZero(totalAcc.sf6Tonnes),
        hfc134aTonnes: normalizeZero(totalAcc.hfc134aTonnes),
        otherAr6GasesTonnes: freezeGasMapOrEmpty(totalAcc.otherAr6GasesTonnes),
      },
      gasesTCo2e: {
        co2TCo2e: normalizeZero(totalAcc.co2TCo2e),
        ch4TCo2e: normalizeZero(totalAcc.ch4TCo2e),
        n2oTCo2e: normalizeZero(totalAcc.n2oTCo2e),
        sf6TCo2e: normalizeZero(totalAcc.sf6TCo2e),
        hfc134aTCo2e: normalizeZero(totalAcc.hfc134aTCo2e),
        otherAr6GasesTCo2e: freezeGasMapOrEmpty(totalAcc.otherAr6GasesTCo2e),
      },
      totalTCo2e,
      totalLocationBasedTCo2e,
      totalMarketBasedTCo2e,
      scope1And2TCo2e,
      biogenicCo2Tonnes,
      uncertainty: totalUncertainty,
    },
    totalTCo2e,
    biogenicCo2Tonnes,
    intensityIndicator,
    factorVersionsUsed,
    auditTrail,
  };
}

// ---------------------------------------------------------------------------
// SSOT Free Public Verification Library — ABNT NBR ISO 14064-1:2022 + IPCC AR6
// + MCTI SIRENE SIN (2023–2026) + EPE BEN 2026 / ANP Mandatory Biofuel Blends
// Programmatically derived from BUILTIN_VERSIONED_EMISSION_FACTORS (Zero split-brain!)
// (Zero proprietary protocol brands; 100% ISO / IPCC / Brazilian public agencies)
// ---------------------------------------------------------------------------

export interface Iso14064BrazilBlendFuelFactor {
  readonly id: string;
  readonly factorId: string;
  readonly factorVersion: string;
  readonly scope: 1 | 2;
  readonly iso14064Category: 1 | 2;
  readonly labelPtBr: string;
  readonly unitLabel: string;
  readonly referenceYear: number;
  readonly biofuelBlendPct: number;
  readonly co2KgPerUnit: number;
  readonly ch4KgPerUnit: number;
  readonly n2oKgPerUnit: number;
  readonly fossilKgCo2ePerUnit: number;
  readonly biogenicKgCo2PerUnit: number;
  readonly ch4Origin: Ch4Origin;
  readonly ch4GwpApplied: number;
  readonly n2oGwpApplied: number;
  readonly sourceCitationPtBr: string;
}

export interface Iso14064SinGridYearFactor {
  readonly year: number;
  readonly labelPtBr: string;
  readonly kgCo2ePerKwh: number;
  readonly tCo2ePerMwh: number;
  readonly kgCo2ePerMwh: number;
  readonly isPartialYear: boolean;
  readonly factorVersion: string;
  readonly coverageNotePtBr: string;
  readonly sourceCitationPtBr: string;
}

function roundTo6(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function deriveSsotFuelFactorFromVersionedCatalog(spec: {
  readonly id: string;
  readonly factorId: string;
  readonly factorVersion: string;
  readonly labelPtBr: string;
  readonly unitLabel: string;
  readonly referenceYear: number;
  readonly biofuelBlendPct: number;
  readonly unitScale?: number;
  readonly sourceCitationPtBr?: string;
}): Iso14064BrazilBlendFuelFactor {
  const resolved = resolveEmissionFactor(spec.factorId, spec.factorVersion);
  if (resolved === null) {
    throw new Iso14064InventoryError(
      'UNKNOWN_EMISSION_FACTOR',
      'ISO_14064_AR6_BRAZIL_SSOT_LIBRARY',
      `SSOT reference factor '${spec.factorId}@${spec.factorVersion}' missing from BUILTIN_VERSIONED_EMISSION_FACTORS.`,
    );
  }
  const scale = spec.unitScale ?? 1;
  const ch4GwpApplied = resolveCh4GwpAr6(resolved.ch4Origin);
  const n2oGwpApplied = GWP_AR6_100Y.N2O;
  const co2KgPerUnit = roundTo6(resolved.co2KgPerUnit * scale);
  const ch4KgPerUnit = roundTo6(resolved.ch4KgPerUnit * scale);
  const n2oKgPerUnit = roundTo6(resolved.n2oKgPerUnit * scale);
  const biogenicKgCo2PerUnit = roundTo6(resolved.biogenicCo2KgPerUnit * scale);
  const fossilKgCo2ePerUnit = roundTo6(
    (resolved.co2KgPerUnit * GWP_AR6_100Y.CO2 +
      resolved.ch4KgPerUnit * ch4GwpApplied +
      resolved.n2oKgPerUnit * n2oGwpApplied) *
      scale,
  );
  const scope: 1 | 2 = resolved.scope === 2 ? 2 : 1;
  const iso14064Category: 1 | 2 = resolved.iso14064Category === 2 ? 2 : 1;

  return Object.freeze({
    id: spec.id,
    factorId: resolved.factorId,
    factorVersion: resolved.version,
    scope,
    iso14064Category,
    labelPtBr: spec.labelPtBr,
    unitLabel: spec.unitLabel,
    referenceYear: spec.referenceYear,
    biofuelBlendPct: spec.biofuelBlendPct,
    co2KgPerUnit,
    ch4KgPerUnit,
    n2oKgPerUnit,
    fossilKgCo2ePerUnit,
    biogenicKgCo2PerUnit,
    ch4Origin: resolved.ch4Origin,
    ch4GwpApplied,
    n2oGwpApplied,
    sourceCitationPtBr: spec.sourceCitationPtBr ?? resolved.sourceCitation,
  });
}

export const ISO_14064_SIN_ANNUAL_SERIES: readonly Iso14064SinGridYearFactor[] = Object.freeze([
  Object.freeze({
    year: 2023,
    labelPtBr: 'SIN Brasil 2023 (Média Anual MCTI)',
    kgCo2ePerKwh: 0.03851,
    tCo2ePerMwh: 0.03851,
    kgCo2ePerMwh: 38.51,
    isPartialYear: false,
    factorVersion: '2024.1',
    coverageNotePtBr: 'Série anual completa 2023 (12 meses).',
    sourceCitationPtBr: 'MCTI SIRENE — Fatores de Emissão do Sistema Interligado Nacional (2023)',
  }),
  Object.freeze({
    year: 2024,
    labelPtBr: 'SIN Brasil 2024 (Média Anual MCTI)',
    kgCo2ePerKwh: 0.05446,
    tCo2ePerMwh: 0.05446,
    kgCo2ePerMwh: 54.46,
    isPartialYear: false,
    factorVersion: '2025.2',
    coverageNotePtBr:
      'Série anual completa 2024 (12 meses; valor exato MCTI SIRENE 0,05446 tCO2e/MWh = 54,46 kg/MWh).',
    sourceCitationPtBr: 'MCTI SIRENE — Fatores de Emissão do Sistema Interligado Nacional (2024)',
  }),
  Object.freeze({
    year: 2025,
    labelPtBr: 'SIN Brasil 2025 (Média Anual MCTI — Padrão)',
    kgCo2ePerKwh: 0.04608,
    tCo2ePerMwh: 0.04608,
    kgCo2ePerMwh: 46.08,
    isPartialYear: false,
    factorVersion: '2026.1',
    coverageNotePtBr:
      'Série anual completa 2025 (12 meses — 46,08 kg/MWh) — base recomendada para inventários ano-base 2025.',
    sourceCitationPtBr: 'MCTI SIRENE — Fatores de Emissão do Sistema Interligado Nacional (2025)',
  }),
  Object.freeze({
    year: 2026,
    labelPtBr: 'SIN Brasil 2026 (Parcial — meses divulgados MCTI)',
    kgCo2ePerKwh: 0.04473,
    tCo2ePerMwh: 0.04473,
    kgCo2ePerMwh: 44.73,
    isPartialYear: true,
    factorVersion: '2026.2',
    coverageNotePtBr:
      'Média parcial de 2026 (meses divulgados pelo MCTI SIRENE — 44,73 kg/MWh; não representa fechamento anual — atualizar após dezembro).',
    sourceCitationPtBr:
      'MCTI SIRENE — Fatores de Emissão Mensais do SIN Brasil (2026 Parcial — meses divulgados MCTI)',
  }),
]);

export const DEFAULT_ISO_14064_SIN_GRID_FACTOR_KG_CO2E_KWH = 0.04608 as const;

/**
 * Single Source of Truth (SSOT) free verification library for ABNT NBR ISO 14064-1:2022
 * programmatically derived from `BUILTIN_VERSIONED_EMISSION_FACTORS` (preserving gas-by-gas
 * Clause 9.3.1(f) disaggregation with 0.000000 divergence between catalogs), consumed identically
 * by `/ferramentas/inventario-gee-iso-14064`, `/marketplace`, `/app`, and `formal/ISO14064_1_AR6.lean`.
 */
export const ISO_14064_AR6_BRAZIL_SSOT_LIBRARY: readonly Iso14064BrazilBlendFuelFactor[] =
  Object.freeze([
    deriveSsotFuelFactorFromVersionedCatalog({
      id: 'diesel_s10_s500_b15_2026',
      factorId: 'diesel_b15_mobile',
      factorVersion: '2026.1',
      labelPtBr: 'Óleo Diesel Comercial B15 (85% Mineral + 15% Biodiesel — ANP 2026)',
      unitLabel: 'litros',
      referenceYear: 2026,
      biofuelBlendPct: 15,
    }),
    deriveSsotFuelFactorFromVersionedCatalog({
      id: 'gasolina_c_e30_2026',
      factorId: 'gasolina_c_e30_mobile',
      factorVersion: '2026.1',
      labelPtBr: 'Gasolina Automotiva C — E30 (70% Gasolina A + 30% Etanol Anidro — ANP 2025/2026)',
      unitLabel: 'litros',
      referenceYear: 2026,
      biofuelBlendPct: 30,
    }),
    deriveSsotFuelFactorFromVersionedCatalog({
      id: 'etanol_hidratado_ar6_2026',
      factorId: 'etanol_hidratado_ar6',
      factorVersion: '2026.1',
      labelPtBr: 'Etanol Hidratado Combustível (CH₄ + N₂O no Escopo 1; CO₂ Biogênico Separado)',
      unitLabel: 'litros',
      referenceYear: 2026,
      biofuelBlendPct: 100,
    }),
    deriveSsotFuelFactorFromVersionedCatalog({
      id: 'gas_natural_seco_ar6',
      factorId: 'gas_natural_seco_ar6',
      factorVersion: '2026.1',
      labelPtBr: 'Gás Natural Seco (Combustão Estacionária / Frota GNV)',
      unitLabel: 'm³',
      referenceYear: 2026,
      biofuelBlendPct: 0,
    }),
    deriveSsotFuelFactorFromVersionedCatalog({
      id: 'glp_ar6',
      factorId: 'glp_ar6',
      factorVersion: '2026.1',
      labelPtBr: 'GLP — Gás Liquefeito de Petróleo (Combustão Estacionária / Empilhadeiras)',
      unitLabel: 'kg',
      referenceYear: 2026,
      biofuelBlendPct: 0,
    }),
    deriveSsotFuelFactorFromVersionedCatalog({
      id: 'eletricidade_sin_br_2025',
      factorId: 'br_sin_electricity_location',
      factorVersion: '2026.1',
      labelPtBr: 'Eletricidade Rede SIN Brasil (Escopo 2 — Baseada em Localização, Série MCTI 2025)',
      unitLabel: 'kWh',
      referenceYear: 2025,
      biofuelBlendPct: 0,
      unitScale: 0.001,
      sourceCitationPtBr:
        'ABNT NBR ISO 14064-1:2022 · MCTI SIRENE — Fator Médio Anual do SIN Brasil 2025 (46,08 kg/MWh = 0,04608 kg/kWh; editável para 2023–2026)',
    }),
  ]);

export function serializeIso14064FreeLibraryJson(): string {
  return JSON.stringify(
    {
      schemaVersion: 'ecbt.free-library.iso14064-1-ar6/2026.2',
      license: 'AGPL-3.0-only (Open Verification Library — R$ 0)',
      standard: ISO_14064_STANDARD_ID,
      gwpBasis: IPCC_GWP_BASIS_ID,
      formalSpecificationPath: 'formal/ISO14064_1_AR6.lean',
      gwpAr6Table100y: GWP_AR6_100Y,
      sinAnnualSeriesMcti: ISO_14064_SIN_ANNUAL_SERIES,
      fuelAndEnergyFactorsBrazil: ISO_14064_AR6_BRAZIL_SSOT_LIBRARY,
    },
    null,
    2,
  );
}

function sanitizeIso14064CsvCell(raw: string): string {
  const safe = /^[\s\u0000-\u0020]*[=+\-@]/.test(raw) || /^[\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[;"\r\n]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

export function serializeIso14064FreeLibraryCsv(): string {
  const header =
    'id;factor_id;factor_version;escopo;categoria_iso14064;fonte;unidade;ano_referencia;mistura_biocombustivel_pct;co2_kg_por_un;ch4_kg_por_un;n2o_kg_por_un;ch4_gwp100;fator_fossil_kg_co2e_por_un;co2_biogenico_memo_kg_por_un;citacao_normativa';
  const rows = ISO_14064_AR6_BRAZIL_SSOT_LIBRARY.map((f) =>
    [
      f.id,
      f.factorId,
      f.factorVersion,
      String(f.scope),
      String(f.iso14064Category),
      f.labelPtBr.replace(/;/g, ','),
      f.unitLabel,
      String(f.referenceYear),
      String(f.biofuelBlendPct),
      String(f.co2KgPerUnit).replace('.', ','),
      String(f.ch4KgPerUnit).replace('.', ','),
      String(f.n2oKgPerUnit).replace('.', ','),
      String(f.ch4GwpApplied).replace('.', ','),
      String(f.fossilKgCo2ePerUnit).replace('.', ','),
      String(f.biogenicKgCo2PerUnit).replace('.', ','),
      f.sourceCitationPtBr.replace(/;/g, ','),
    ].map(sanitizeIso14064CsvCell).join(';'),
  );
  return `${header}\n${rows.join('\n')}\n`;
}
