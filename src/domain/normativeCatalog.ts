// AGPL-3.0-only — Complete primary-source normative environmental quality SSOT:
//   - CETESB DD 125/2021/E (DOE-SP Poder Executivo Seção I, 17/12/2021, p. 60 — all 86 substances)
//   - Resolução CONAMA nº 420/2009 Anexo II (DOU nº 249, 30/12/2009, pp. 81–84 — all 80 substances)
//   - Union: 90 official substances (+ 1 non-listed reference entry for backward compatibility) + 4 statutory GW group sums.
// All threshold records use explicitly named fields (zero positional tuples) to eliminate column-shift risk.

import type {
  AnalyticalObservation,
  NitrateChemicalBasis,
  NormativeCriterion,
  ObservationVerdict,
  RegulatoryMatrix,
  ThresholdStatus,
} from '../contracts/types.ts';
import {
  convertConcentrationUnitSafe,
  type UniversalNormativeVerdictOptions,
} from './environmentalCalc.ts';
import { evaluateNormativeObservationExactDecimal } from './leftCensoredLimitVerdict.ts';

export type NormativeJurisdictionId = 'cetesb_dd125' | 'conama_420' | 'strictest';
export type NormativeSoilUnit = 'mg/kg' | 'ng TEQ/kg';
export type GroupSumCensoringPolicy = 'exclude' | 'half_loq' | 'loq';

export const NORMATIVE_CATALOG_EDITION = Object.freeze({
  catalogVersion: '2026.12.04-full-primary-verified',
  cetesbEdition: 'CETESB DD 125/2021/E (DOE-SP 17/12/2021, p. 60)',
  cetesbEffectiveDateIso: '2021-12-17',
  conamaEdition: 'Resolução CONAMA 420/2009 Anexo II (DOU 30/12/2009)',
  conamaEffectiveDateIso: '2009-12-30',
} as const);

export interface JurisdictionThresholdValues {
  readonly groundwaterViUgL: number | null;
  readonly soilVrMgKg: number | null;
  readonly soilVpMgKg: number | null;
  readonly soilAgriculturalViMgKg: number | null;
  readonly soilResidentialViMgKg: number | null;
  readonly soilIndustrialViMgKg: number | null;
  readonly soilUnit?: NormativeSoilUnit;
  readonly groupSumId?: string;
  readonly footnote?: string;
  readonly normativeEdition?: string;
  readonly effectiveDateIso?: string;
}

export interface SubstanceEditionMetadata {
  readonly catalogVersion: string;
  readonly conamaEdition: string;
  readonly cetesbEdition: string;
}

export interface DualJurisdictionSubstanceSpec {
  readonly substanceKey: string;
  readonly substanceName: string;
  readonly casNumber: string;
  readonly group: string;
  readonly officialCategory: string;
  readonly soilUnit: NormativeSoilUnit;
  readonly groupSumId?: string;
  readonly footnote?: string;
  readonly normativeSource: string;
  readonly editionMetadata: SubstanceEditionMetadata;
  readonly jurisdictionValues: {
    readonly conama420: JurisdictionThresholdValues;
    readonly cetesbDd125: JurisdictionThresholdValues;
  };
  readonly referenceNotePtBr: string;
}

export type ConamaCetesbSubstance = DualJurisdictionSubstanceSpec;

export interface NormativeGroupSumRule {
  readonly groupId: string;
  readonly labelPtBr: string;
  readonly labelEnUs: string;
  readonly matrix: 'groundwater';
  readonly unit: 'ug/L';
  readonly memberSubstanceKeys: readonly string[];
  readonly viByJurisdiction: {
    readonly cetesb_dd125: number;
    readonly conama_420: number;
    readonly strictest: number;
  };
  readonly footnoteRef: {
    readonly cetesb_dd125: string;
    readonly conama_420: string;
  };
  readonly normativeSource: string;
}

export interface EvaluateGroupSumsOptions {
  readonly jurisdiction?: NormativeJurisdictionId;
  readonly censoringPolicy?: GroupSumCensoringPolicy;
  readonly rules?: readonly NormativeGroupSumRule[];
}

export interface GroupSumMemberContribution {
  readonly observationId: string;
  readonly substanceKey: string;
  readonly rawConcentration: number;
  readonly rawUnit: string;
  readonly convertedUgL: number;
  readonly appliedContributionUgL: number;
  readonly belowDetectionLimit: boolean;
}

export interface NormativeGroupSumEvaluation {
  readonly groupId: string;
  readonly labelPtBr: string;
  readonly campaignCode: string;
  readonly elementId: string;
  readonly matrix: RegulatoryMatrix;
  readonly jurisdiction: NormativeJurisdictionId;
  readonly censoringPolicy: GroupSumCensoringPolicy;
  readonly unit: 'ug/L';
  readonly totalConcentrationUgL: number;
  readonly viLimitUgL: number;
  readonly ratioToVi: number;
  readonly status: ThresholdStatus;
  readonly allMembersBelowDetectionLimit: boolean;
  readonly insufficientSensitivity: boolean;
  readonly memberContributions: readonly GroupSumMemberContribution[];
  readonly skippedUnitErrors: readonly {
    readonly observationId: string;
    readonly unit: string;
    readonly reason: string;
  }[];
  readonly normativeSource: string;
  readonly footnoteRef: string;
}

export interface EvaluateObservationsOptions extends UniversalNormativeVerdictOptions {
  readonly customCriteria?: readonly NormativeCriterion[];
  readonly jurisdiction?: NormativeJurisdictionId;
  readonly groupSumCensoringPolicy?: GroupSumCensoringPolicy;
  readonly groupSumRules?: readonly NormativeGroupSumRule[];
}

export type EvaluatedObservationsResult = readonly ObservationVerdict[] & {
  readonly groupSumEvaluations?: readonly NormativeGroupSumEvaluation[];
};

interface NamedThresholdInput {
  readonly gw?: number;
  readonly vr?: number;
  readonly vp?: number;
  readonly ag?: number;
  readonly res?: number;
  readonly ind?: number;
}

interface NamedSubstanceDefinition {
  readonly k: string;
  readonly n: string;
  readonly cas: string;
  readonly g: string;
  readonly cat: string;
  readonly soilUnit?: NormativeSoilUnit;
  readonly groupSumId?: string;
  readonly footnote?: string;
  readonly src?: string;
  readonly note?: string;
  readonly c: NamedThresholdInput;
  readonly s: NamedThresholdInput;
}

const DEFAULT_DUAL_SOURCE = 'CONAMA 420/2009 Anexo II / CETESB DD 125/2021/E';
const CONAMA_ONLY_SOURCE = 'CONAMA 420/2009 Anexo II (não listado em CETESB DD 125/2021/E)';
const CETESB_ONLY_SOURCE = 'CETESB DD 125/2021/E (não listado separadamente em CONAMA 420/2009)';

const SHARED_EDITION_METADATA: SubstanceEditionMetadata = Object.freeze({
  catalogVersion: NORMATIVE_CATALOG_EDITION.catalogVersion,
  conamaEdition: NORMATIVE_CATALOG_EDITION.conamaEdition,
  cetesbEdition: NORMATIVE_CATALOG_EDITION.cetesbEdition,
});

const G_BTEX = 'BTEX';
const G_HPA = 'HPA';
const G_CLOR = 'Solvente Clorado';
const G_MET = 'Metal / Metaloide';
const G_INORG = 'Inorgânico';
const G_FEN = 'Fenol / Oxigenado';
const G_FTAL = 'Éster Ftálico';
const G_PEST = 'Pesticida';
const G_OUT = 'Outros';

const CAT_INORG = 'Inorgânicos';
const CAT_BTEX = 'Hidrocarbonetos Aromáticos Voláteis';
const CAT_HPA = 'Hidrocarbonetos Policíclicos Aromáticos';
const CAT_CLOR_BENZ = 'Benzenos Clorados';
const CAT_CLOR_ETAN = 'Etanos Clorados';
const CAT_CLOR_ETEN = 'Etenos Clorados';
const CAT_CLOR_MET = 'Metanos Clorados';
const CAT_FEN_CLOR = 'Fenóis Clorados';
const CAT_FEN_NCLOR = 'Fenóis Não Clorados';
const CAT_FTAL = 'Ésteres Ftálicos';
const CAT_PEST = 'Pesticidas';
const CAT_OUT = 'Outros';

// ---------------------------------------------------------------------------
// 1. Statutory Normative Group-Summation Rules (CETESB DD 125/2021 & CONAMA 420/2009)
// ---------------------------------------------------------------------------

export const NORMATIVE_GROUP_SUM_RULES: readonly NormativeGroupSumRule[] = Object.freeze([
  Object.freeze({
    groupId: 'trichlorobenzenes_gw',
    labelPtBr: 'Somatória de Triclorobenzenos (1,2,3 + 1,2,4 + 1,3,5-TCB)',
    labelEnUs: 'Sum of Trichlorobenzenes (1,2,3 + 1,2,4 + 1,3,5-TCB)',
    matrix: 'groundwater' as const,
    unit: 'ug/L' as const,
    memberSubstanceKeys: Object.freeze([
      'trichlorobenzene_1_2_3',
      'trichlorobenzene_1_2_4',
      'trichlorobenzene_1_3_5',
    ]),
    viByJurisdiction: Object.freeze({ cetesb_dd125: 20, conama_420: 20, strictest: 20 }),
    footnoteRef: Object.freeze({
      cetesb_dd125: 'CETESB DD 125/2021/E Nota (b): somatória dos isômeros 1,2,3 + 1,2,4 + 1,3,5-triclorobenzeno = 20 µg/L.',
      conama_420: 'CONAMA 420/2009 Anexo II Nota (a)*: somatória para triclorobenzenos = 20 µg/L.',
    }),
    normativeSource: DEFAULT_DUAL_SOURCE,
  }),
  Object.freeze({
    groupId: 'dce_12_cis_trans_gw',
    labelPtBr: 'Somatória de 1,2-Dicloroetenos (cis + trans-1,2-DCE)',
    labelEnUs: 'Sum of 1,2-Dichloroethenes (cis + trans-1,2-DCE)',
    matrix: 'groundwater' as const,
    unit: 'ug/L' as const,
    memberSubstanceKeys: Object.freeze(['cis_1_2_dce', 'trans_1_2_dce']),
    viByJurisdiction: Object.freeze({ cetesb_dd125: 50, conama_420: 50, strictest: 50 }),
    footnoteRef: Object.freeze({
      cetesb_dd125: 'CETESB DD 125/2021/E Nota (b): somatória dos isômeros cis + trans-1,2-dicloroeteno = 50 µg/L.',
      conama_420: 'CONAMA 420/2009 Anexo II Nota (b): somatória para 1,2-dicloroetenos = 50 µg/L.',
    }),
    normativeSource: DEFAULT_DUAL_SOURCE,
  }),
  Object.freeze({
    groupId: 'ddt_ddd_dde_gw',
    labelPtBr: 'Somatória de DDT, DDD e DDE',
    labelEnUs: 'Sum of DDT, DDD, and DDE',
    matrix: 'groundwater' as const,
    unit: 'ug/L' as const,
    memberSubstanceKeys: Object.freeze(['ddt', 'ddd', 'dde']),
    viByJurisdiction: Object.freeze({ cetesb_dd125: 1, conama_420: 2, strictest: 1 }),
    footnoteRef: Object.freeze({
      cetesb_dd125: 'CETESB DD 125/2021/E Nota (b): somatória dos metabólitos DDD + DDE + DDT = 1 µg/L.',
      conama_420: 'CONAMA 420/2009 Anexo II Nota (c)*: somatória para DDT-DDD-DDE = 2 µg/L.',
    }),
    normativeSource: DEFAULT_DUAL_SOURCE,
  }),
  Object.freeze({
    groupId: 'aldrin_dieldrin_gw',
    labelPtBr: 'Somatória de Aldrin e Dieldrin',
    labelEnUs: 'Sum of Aldrin and Dieldrin',
    matrix: 'groundwater' as const,
    unit: 'ug/L' as const,
    memberSubstanceKeys: Object.freeze(['aldrin', 'dieldrin']),
    viByJurisdiction: Object.freeze({ cetesb_dd125: 0.03, conama_420: 0.03, strictest: 0.03 }),
    footnoteRef: Object.freeze({
      cetesb_dd125: 'CETESB DD 125/2021/E Nota (b): somatória de Aldrin + Dieldrin = 0,03 µg/L.',
      conama_420: 'CONAMA 420/2009 Anexo II Nota (d)*: somatória para Aldrin e Dieldrin = 0,03 µg/L.',
    }),
    normativeSource: DEFAULT_DUAL_SOURCE,
  }),
]);

// ---------------------------------------------------------------------------
// 2. Complete Primary-Source Substance Table (86 CETESB DD 125 ∪ 80 CONAMA 420 = 90 + fluoride ref)
// ---------------------------------------------------------------------------

const NAMED_SUBSTANCE_DEFINITIONS: readonly NamedSubstanceDefinition[] = [
  // --- INORGÂNICOS (21 official: 17 CETESB ∪ 20 CONAMA) ---
  { k: 'aluminum', n: 'Alumínio', cas: '7429-90-5', g: G_MET, cat: CAT_INORG, src: CONAMA_ONLY_SOURCE, footnote: 'CONAMA 420 nota ** (base risco à saúde humana).', c: { gw: 3500 }, s: {} },
  { k: 'antimony', n: 'Antimônio', cas: '7440-36-0', g: G_MET, cat: CAT_INORG, footnote: 'CETESB DD 125 VRQ < 0,5 mg/kg; nota (1) mantidos VO solo de CONAMA 420; GW alterado para 6 µg/L.', c: { gw: 5, vp: 2, ag: 5, res: 10, ind: 25 }, s: { gw: 6, vr: 0.5, vp: 2, ag: 5, res: 10, ind: 25 } },
  { k: 'arsenic', n: 'Arsênio', cas: '7440-38-2', g: G_MET, cat: CAT_INORG, footnote: 'CETESB DD 125 nota (1) mantidos VO de CONAMA 420.', c: { gw: 10, vp: 15, ag: 35, res: 55, ind: 150 }, s: { gw: 10, vr: 3.5, vp: 15, ag: 35, res: 55, ind: 150 } },
  { k: 'barium', n: 'Bário', cas: '7440-39-3', g: G_MET, cat: CAT_INORG, c: { gw: 700, vp: 150, ag: 300, res: 500, ind: 750 }, s: { gw: 700, vr: 75, vp: 120, ag: 500, res: 1300, ind: 7300 } },
  { k: 'boron', n: 'Boro', cas: '7440-42-8', g: G_INORG, cat: CAT_INORG, c: { gw: 500 }, s: { gw: 2400 } },
  { k: 'cadmium', n: 'Cádmio', cas: '7440-43-9', g: G_MET, cat: CAT_INORG, footnote: 'CETESB DD 125 VRQ < 0,5 mg/kg; GW alterado para 3 µg/L.', c: { gw: 5, vp: 1.3, ag: 3, res: 8, ind: 20 }, s: { gw: 3, vr: 0.5, vp: 1.3, ag: 3.6, res: 14, ind: 160 } },
  { k: 'lead', n: 'Chumbo', cas: '7439-92-1', g: G_MET, cat: CAT_INORG, c: { gw: 10, vp: 72, ag: 180, res: 300, ind: 900 }, s: { gw: 10, vr: 17, vp: 72, ag: 150, res: 240, ind: 4400 } },
  { k: 'cobalt', n: 'Cobalto', cas: '7440-48-4', g: G_MET, cat: CAT_INORG, footnote: 'CETESB DD 125 nota (1) mantidos VO de CONAMA 420.', c: { gw: 70, vp: 25, ag: 35, res: 65, ind: 90 }, s: { gw: 70, vr: 13, vp: 25, ag: 35, res: 65, ind: 90 } },
  { k: 'copper', n: 'Cobre', cas: '7440-50-8', g: G_MET, cat: CAT_INORG, footnote: 'CETESB DD 125 nota (2) VP CONAMA 420; nota (a) teto industrial 1% peso seco (10.000 mg/kg).', c: { gw: 2000, vp: 60, ag: 200, res: 400, ind: 600 }, s: { gw: 2000, vr: 35, vp: 60, ag: 760, res: 2100, ind: 10000 } },
  { k: 'cr_total', n: 'Cromo Total', cas: '7440-47-3', g: G_MET, cat: CAT_INORG, footnote: 'CETESB DD 125 nota (1) mantidos VO de CONAMA 420.', c: { gw: 50, vp: 75, ag: 150, res: 300, ind: 400 }, s: { gw: 50, vr: 40, vp: 75, ag: 150, res: 300, ind: 400 } },
  {
    k: 'chromium_vi',
    n: 'Cromo Hexavalente',
    cas: '18540-29-9',
    g: G_MET,
    cat: CAT_INORG,
    src: CETESB_ONLY_SOURCE,
    note: 'CETESB DD 125/2021/E (DOE-SP 17/12/2021, p. 60): solo VI agrícola 0,4 / residencial 3,2 / industrial 10 mg/kg; VRQ, VP e água subterrânea não tabelados para Cr(VI) (aplicar Cromo Total 50 µg/L em água subterrânea quando couber). Não listado em CONAMA 420/2009 Anexo II.',
    c: {},
    s: { ag: 0.4, res: 3.2, ind: 10 },
  },
  { k: 'iron', n: 'Ferro', cas: '7439-89-6', g: G_MET, cat: CAT_INORG, src: CONAMA_ONLY_SOURCE, footnote: 'CONAMA 420 nota ** (base risco à saúde humana).', c: { gw: 2450 }, s: {} },
  { k: 'manganese', n: 'Manganês', cas: '7439-96-5', g: G_MET, cat: CAT_INORG, src: CONAMA_ONLY_SOURCE, footnote: 'CONAMA 420 nota ** (base risco à saúde humana).', c: { gw: 400 }, s: {} },
  { k: 'mercury', n: 'Mercúrio', cas: '7439-97-6', g: G_MET, cat: CAT_INORG, c: { gw: 1, vp: 0.5, ag: 12, res: 36, ind: 70 }, s: { gw: 1, vr: 0.05, vp: 0.5, ag: 1.2, res: 0.9, ind: 7 } },
  { k: 'molybdenum', n: 'Molibdênio', cas: '7439-98-7', g: G_MET, cat: CAT_INORG, footnote: 'CETESB DD 125 VRQ < 4 mg/kg.', c: { gw: 70, vp: 30, ag: 50, res: 100, ind: 120 }, s: { gw: 30, vr: 4, vp: 5, ag: 11, res: 29, ind: 180 } },
  { k: 'nickel', n: 'Níquel', cas: '7440-02-0', g: G_MET, cat: CAT_INORG, footnote: 'CETESB DD 125 nota (2) VP CONAMA 420.', c: { gw: 20, vp: 30, ag: 70, res: 100, ind: 130 }, s: { gw: 70, vr: 13, vp: 30, ag: 190, res: 480, ind: 3800 } },
  { k: 'nitrate', n: 'Nitrato (como N)', cas: '14797-55-8', g: G_INORG, cat: CAT_INORG, c: { gw: 10000 }, s: { gw: 10000 } },
  { k: 'silver', n: 'Prata', cas: '7440-22-4', g: G_MET, cat: CAT_INORG, footnote: 'CETESB DD 125 nota (1) mantidos VO de CONAMA 420.', c: { gw: 50, vp: 2, ag: 25, res: 50, ind: 100 }, s: { gw: 50, vr: 0.25, vp: 2, ag: 25, res: 50, ind: 100 } },
  { k: 'selenium', n: 'Selênio', cas: '7782-49-2', g: G_MET, cat: CAT_INORG, footnote: 'CETESB DD 125 GW alterado para 40 µg/L; CONAMA 420 solo possui apenas VP 5 mg/kg.', c: { gw: 10, vp: 5 }, s: { gw: 40, vr: 0.25, vp: 1.2, ag: 24, res: 81, ind: 640 } },
  { k: 'vanadium', n: 'Vanádio', cas: '7440-62-2', g: G_MET, cat: CAT_INORG, src: CONAMA_ONLY_SOURCE, footnote: 'CONAMA 420 possui apenas VI solo industrial 1000 mg/kg.', c: { ind: 1000 }, s: {} },
  { k: 'zinc', n: 'Zinco', cas: '7440-66-6', g: G_MET, cat: CAT_INORG, footnote: 'CETESB DD 125 nota (a) teto industrial 1% peso seco (10.000 mg/kg).', c: { gw: 1050, vp: 300, ag: 450, res: 1000, ind: 2000 }, s: { gw: 1800, vr: 60, vp: 86, ag: 1900, res: 7000, ind: 10000 } },

  // --- HIDROCARBONETOS AROMÁTICOS VOLÁTEIS (5 official: 5 CETESB, 5 CONAMA) ---
  { k: 'benzene', n: 'Benzeno', cas: '71-43-2', g: G_BTEX, cat: CAT_BTEX, c: { gw: 5, vp: 0.03, ag: 0.06, res: 0.08, ind: 0.15 }, s: { gw: 5, vp: 0.002, ag: 0.02, res: 0.08, ind: 0.2 } },
  { k: 'styrene', n: 'Estireno', cas: '100-42-5', g: G_BTEX, cat: CAT_BTEX, c: { gw: 20, vp: 0.2, ag: 15, res: 35, ind: 80 }, s: { gw: 20, vp: 0.5, ag: 50, res: 60, ind: 480 } },
  { k: 'ethylbenzene', n: 'Etilbenzeno', cas: '100-41-4', g: G_BTEX, cat: CAT_BTEX, c: { gw: 300, vp: 6.2, ag: 35, res: 40, ind: 95 }, s: { gw: 300, vp: 0.03, ag: 0.2, res: 0.6, ind: 1.4 } },
  { k: 'toluene', n: 'Tolueno', cas: '108-88-3', g: G_BTEX, cat: CAT_BTEX, footnote: 'CETESB DD 125 GW alterado para 30 µg/L.', c: { gw: 700, vp: 0.14, ag: 30, res: 30, ind: 75 }, s: { gw: 30, vp: 0.9, ag: 5.6, res: 14, ind: 80 } },
  { k: 'xylenes', n: 'Xilenos Totais', cas: '1330-20-7', g: G_BTEX, cat: CAT_BTEX, c: { gw: 500, vp: 0.13, ag: 25, res: 30, ind: 70 }, s: { gw: 500, vp: 0.03, ag: 12, res: 3.2, ind: 19 } },

  // --- HIDROCARBONETOS POLICÍCLICOS AROMÁTICOS — HPAs (11 official: 11 CETESB, 10 CONAMA) ---
  { k: 'anthracene', n: 'Antraceno', cas: '120-12-7', g: G_HPA, cat: CAT_HPA, footnote: 'CETESB DD 125 nota (a) teto industrial 1% peso seco (10.000 mg/kg); CONAMA 420 possui apenas VP 0,039 mg/kg.', c: { vp: 0.039 }, s: { gw: 900, vp: 0.3, ag: 2300, res: 4600, ind: 10000 } },
  { k: 'benzo_a_anthracene', n: 'Benzo(a)antraceno', cas: '56-55-3', g: G_HPA, cat: CAT_HPA, c: { gw: 1.75, vp: 0.025, ag: 9, res: 20, ind: 65 }, s: { gw: 0.4, vp: 0.2, ag: 1.6, res: 7, ind: 22 } },
  { k: 'benzo_b_fluoranthene', n: 'Benzo(b)fluoranteno', cas: '205-99-2', g: G_HPA, cat: CAT_HPA, src: CETESB_ONLY_SOURCE, c: {}, s: { gw: 0.4, vp: 0.7, ag: 2, res: 7.2, ind: 25 } },
  { k: 'benzo_k_fluoranthene', n: 'Benzo(k)fluoranteno', cas: '207-08-9', g: G_HPA, cat: CAT_HPA, footnote: 'CONAMA 420 possui apenas VP 0,38 mg/kg.', c: { vp: 0.38 }, s: { gw: 4.1, vp: 0.8, ag: 27, res: 75, ind: 240 } },
  { k: 'benzo_g_h_i_perylene', n: 'Benzo(g,h,i)perileno', cas: '191-24-2', g: G_HPA, cat: CAT_HPA, footnote: 'Somente VP tabelado em solo (CETESB DD 125 nota 3: 0,5 mg/kg; CONAMA 420: 0,57 mg/kg); VI inexistente.', c: { vp: 0.57 }, s: { vp: 0.5 } },
  { k: 'benzo_a_pyrene', n: 'Benzo[a]pireno', cas: '50-32-8', g: G_HPA, cat: CAT_HPA, footnote: 'CETESB DD 125 GW alterado para 0,4 µg/L.', c: { gw: 0.7, vp: 0.052, ag: 0.4, res: 1.5, ind: 3.5 }, s: { gw: 0.4, vp: 0.1, ag: 0.2, res: 0.8, ind: 2.7 } },
  { k: 'chrysene', n: 'Criseno', cas: '218-01-9', g: G_HPA, cat: CAT_HPA, footnote: 'CONAMA 420 possui apenas VP 8,1 mg/kg.', c: { vp: 8.1 }, s: { gw: 41, vp: 1.6, ag: 95, res: 600, ind: 1600 } },
  { k: 'dibenzo_a_h_anthracene', n: 'Dibenzo(a,h)antraceno', cas: '53-70-3', g: G_HPA, cat: CAT_HPA, c: { gw: 0.18, vp: 0.08, ag: 0.15, res: 0.6, ind: 1.3 }, s: { gw: 0.04, vp: 0.2, ag: 0.3, res: 0.8, ind: 2.9 } },
  { k: 'phenanthrene', n: 'Fenantreno', cas: '85-01-8', g: G_HPA, cat: CAT_HPA, footnote: 'CETESB DD 125 notas (3,4) mantidos VI de CONAMA 420.', c: { gw: 140, vp: 3.3, ag: 15, res: 40, ind: 95 }, s: { gw: 140, vp: 3.6, ag: 15, res: 40, ind: 95 } },
  { k: 'indeno_1_2_3_cd_pyrene', n: 'Indeno(1,2,3-c,d)pireno', cas: '193-39-5', g: G_HPA, cat: CAT_HPA, c: { gw: 0.17, vp: 0.031, ag: 2, res: 25, ind: 130 }, s: { gw: 0.4, vp: 0.4, ag: 3.4, res: 8, ind: 30 } },
  { k: 'naphthalene', n: 'Naftaleno', cas: '91-20-3', g: G_HPA, cat: CAT_HPA, c: { gw: 140, vp: 0.12, ag: 30, res: 60, ind: 90 }, s: { gw: 60, vp: 0.7, ag: 1.1, res: 1.8, ind: 5.9 } },

  // --- BENZENOS CLORADOS (11 official: 11 CETESB, 11 CONAMA) ---
  { k: 'chlorobenzene', n: 'Clorobenzeno (Mono)', cas: '108-90-7', g: G_CLOR, cat: CAT_CLOR_BENZ, c: { gw: 700, vp: 0.41, ag: 40, res: 45, ind: 120 }, s: { gw: 120, vp: 0.3, ag: 1.6, res: 1.3, ind: 8.3 } },
  { k: 'dichlorobenzene_1_2', n: '1,2-Diclorobenzeno', cas: '95-50-1', g: G_CLOR, cat: CAT_CLOR_BENZ, c: { gw: 1000, vp: 0.73, ag: 150, res: 200, ind: 400 }, s: { gw: 1000, vp: 0.7, ag: 9.2, res: 11, ind: 84 } },
  { k: 'dichlorobenzene_1_3', n: '1,3-Diclorobenzeno', cas: '541-73-1', g: G_CLOR, cat: CAT_CLOR_BENZ, footnote: 'Somente VP tabelado em solo (CETESB DD 125 nota 3: 0,4 mg/kg; CONAMA 420: 0,39 mg/kg); VI inexistente.', c: { vp: 0.39 }, s: { vp: 0.4 } },
  { k: 'dichlorobenzene_1_4', n: '1,4-Diclorobenzeno', cas: '106-46-7', g: G_CLOR, cat: CAT_CLOR_BENZ, c: { gw: 300, vp: 0.39, ag: 50, res: 70, ind: 150 }, s: { gw: 300, vp: 0.1, ag: 0.3, res: 0.6, ind: 2.1 } },
  { k: 'trichlorobenzene_1_2_3', n: '1,2,3-Triclorobenzeno', cas: '87-61-6', g: G_CLOR, cat: CAT_CLOR_BENZ, groupSumId: 'trichlorobenzenes_gw', footnote: 'Água subterrânea 20 µg/L para somatória de triclorobenzenos (1,2,3 + 1,2,4 + 1,3,5-TCB).', c: { gw: 20, vp: 0.01, ag: 5, res: 15, ind: 35 }, s: { gw: 20, vp: 0.01, ag: 0.4, res: 1.1, ind: 6.1 } },
  { k: 'trichlorobenzene_1_2_4', n: '1,2,4-Triclorobenzeno', cas: '120-82-1', g: G_CLOR, cat: CAT_CLOR_BENZ, groupSumId: 'trichlorobenzenes_gw', footnote: 'Água subterrânea 20 µg/L para somatória de triclorobenzenos (1,2,3 + 1,2,4 + 1,3,5-TCB).', c: { gw: 20, vp: 0.011, ag: 7, res: 20, ind: 40 }, s: { gw: 20, vp: 0.01, ag: 0.4, res: 1, ind: 8.4 } },
  { k: 'trichlorobenzene_1_3_5', n: '1,3,5-Triclorobenzeno', cas: '108-70-3', g: G_CLOR, cat: CAT_CLOR_BENZ, groupSumId: 'trichlorobenzenes_gw', footnote: 'CETESB DD 125 nota (3); solo possui apenas VP 0,5 mg/kg; água subterrânea 20 µg/L para somatória de triclorobenzenos.', c: { gw: 20, vp: 0.5 }, s: { gw: 20, vp: 0.5 } },
  { k: 'tetrachlorobenzene_1_2_3_4', n: '1,2,3,4-Tetraclorobenzeno', cas: '634-66-2', g: G_CLOR, cat: CAT_CLOR_BENZ, footnote: 'Somente VP tabelado em solo (CETESB DD 125 nota 3: 0,003 mg/kg; CONAMA 420: 0,16 mg/kg); VI inexistente.', c: { vp: 0.16 }, s: { vp: 0.003 } },
  { k: 'tetrachlorobenzene_1_2_3_5', n: '1,2,3,5-Tetraclorobenzeno', cas: '634-90-2', g: G_CLOR, cat: CAT_CLOR_BENZ, footnote: 'Somente VP tabelado em solo (CETESB DD 125 nota 3: 0,006 mg/kg; CONAMA 420: 0,01 mg/kg); VI inexistente.', c: { vp: 0.01 }, s: { vp: 0.006 } },
  { k: 'tetrachlorobenzene_1_2_4_5', n: '1,2,4,5-Tetraclorobenzeno', cas: '95-94-3', g: G_CLOR, cat: CAT_CLOR_BENZ, footnote: 'CONAMA 420 possui apenas VP 0,01 mg/kg.', c: { vp: 0.01 }, s: { gw: 1.8, vp: 0.01, ag: 0.3, res: 0.6, ind: 3.6 } },
  { k: 'hexachlorobenzene', n: 'Hexaclorobenzeno', cas: '118-74-1', g: G_CLOR, cat: CAT_CLOR_BENZ, c: { gw: 1, vp: 0.003, ag: 0.005, res: 0.1, ind: 1 }, s: { gw: 0.2, vp: 0.02, ag: 0.2, res: 1.3, ind: 3.4 } },

  // --- ETANOS CLORADOS (3 official: 3 CETESB, 3 CONAMA) ---
  { k: 'dichloroethane_1_1', n: '1,1-Dicloroetano', cas: '75-34-3', g: G_CLOR, cat: CAT_CLOR_ETAN, c: { gw: 280, ag: 8.5, res: 20, ind: 25 }, s: { gw: 53, vp: 0.02, ag: 0.1, res: 0.6, ind: 1.7 } },
  { k: 'dichloroethane_1_2', n: '1,2-Dicloroetano', cas: '107-06-2', g: G_CLOR, cat: CAT_CLOR_ETAN, footnote: 'CETESB DD 125 GW alterado para 5 µg/L.', c: { gw: 10, vp: 0.075, ag: 0.15, res: 0.25, ind: 0.5 }, s: { gw: 5, vp: 0.001, ag: 0.01, res: 0.03, ind: 0.09 } },
  { k: 'trichloroethane_1_1_1', n: '1,1,1-Tricloroetano', cas: '71-55-6', g: G_CLOR, cat: CAT_CLOR_ETAN, c: { gw: 280, ag: 11, res: 11, ind: 25 }, s: { gw: 2000, vp: 0.2, ag: 140, res: 120, ind: 690 } },

  // --- ETENOS CLORADOS (6 official: 6 CETESB, 6 CONAMA) ---
  { k: 'vinyl_chloride', n: 'Cloreto de Vinila', cas: '75-01-4', g: G_CLOR, cat: CAT_CLOR_ETEN, footnote: 'CETESB DD 125 GW alterado para 0,5 µg/L.', c: { gw: 5, vp: 0.003, ag: 0.005, res: 0.003, ind: 0.008 }, s: { gw: 0.5, vp: 0.0002, ag: 0.001, res: 0.01, ind: 0.03 } },
  { k: 'dichloroethene_1_1', n: '1,1-Dicloroeteno', cas: '75-35-4', g: G_CLOR, cat: CAT_CLOR_ETEN, c: { gw: 30, ag: 5, res: 3, ind: 8 }, s: { gw: 30, vp: 0.04, ag: 2.8, res: 3.8, ind: 22 } },
  {
    k: 'cis_1_2_dce',
    n: 'cis-1,2-Dicloroeteno',
    cas: '156-59-2',
    g: G_CLOR,
    cat: CAT_CLOR_ETEN,
    groupSumId: 'dce_12_cis_trans_gw',
    footnote: 'Água subterrânea 50 µg/L para somatória dos isômeros cis + trans-1,2-dicloroeteno.',
    note: 'Água subterrânea 50 µg/L (nota b: somatória dos isômeros cis+trans) em CONAMA 420 e CETESB DD 125; solo VI CETESB 0,08 / 0,2 / 1,1 mg/kg (VP 0,01) vs CONAMA 1,5 / 2,5 / 4 mg/kg.',
    c: { gw: 50, ag: 1.5, res: 2.5, ind: 4 },
    s: { gw: 50, vp: 0.01, ag: 0.08, res: 0.2, ind: 1.1 },
  },
  {
    k: 'trans_1_2_dce',
    n: 'trans-1,2-Dicloroeteno',
    cas: '156-60-5',
    g: G_CLOR,
    cat: CAT_CLOR_ETEN,
    groupSumId: 'dce_12_cis_trans_gw',
    footnote: 'Água subterrânea 50 µg/L para somatória dos isômeros cis + trans-1,2-dicloroeteno.',
    c: { gw: 50, ag: 4, res: 8, ind: 11 },
    s: { gw: 50, vp: 0.03, ag: 0.7, res: 1, ind: 5.4 },
  },
  { k: 'trichloroethene', n: 'Tricloroeteno (TCE)', cas: '79-01-6', g: G_CLOR, cat: CAT_CLOR_ETEN, footnote: 'CETESB DD 125 GW alterado para 4 µg/L.', c: { gw: 70, vp: 0.0078, ag: 7, res: 7, ind: 22 }, s: { gw: 4, vp: 0.004, ag: 0.03, res: 0.04, ind: 0.2 } },
  { k: 'tetrachloroethene', n: 'Tetracloroeteno (PCE)', cas: '127-18-4', g: G_CLOR, cat: CAT_CLOR_ETEN, c: { gw: 40, vp: 0.054, ag: 4, res: 5, ind: 13 }, s: { gw: 40, vp: 0.03, ag: 0.6, res: 0.8, ind: 4.6 } },

  // --- METANOS CLORADOS (3 official: 3 CETESB, 3 CONAMA) ---
  { k: 'methylene_chloride', n: 'Cloreto de Metileno (Diclorometano)', cas: '75-09-2', g: G_CLOR, cat: CAT_CLOR_MET, c: { gw: 20, vp: 0.018, ag: 4.5, res: 9, ind: 15 }, s: { gw: 20, vp: 0.02, ag: 0.1, res: 0.4, ind: 2.1 } },
  { k: 'chloroform', n: 'Clorofórmio (Triclorometano)', cas: '67-66-3', g: G_CLOR, cat: CAT_CLOR_MET, c: { gw: 200, vp: 1.75, ag: 3.5, res: 5, ind: 8.5 }, s: { gw: 300, vp: 0.06, ag: 0.1, res: 0.8, ind: 4.5 } },
  { k: 'carbon_tetrachloride', n: 'Tetracloreto de Carbono', cas: '56-23-5', g: G_CLOR, cat: CAT_CLOR_MET, c: { gw: 2, vp: 0.17, ag: 0.5, res: 0.7, ind: 1.3 }, s: { gw: 4, vp: 0.004, ag: 0.03, res: 0.1, ind: 0.4 } },

  // --- FENÓIS CLORADOS (8 official: 8 CETESB, 8 CONAMA) ---
  { k: 'chlorophenol_2', n: '2-Clorofenol (o-Clorofenol)', cas: '95-57-8', g: G_FEN, cat: CAT_FEN_CLOR, c: { gw: 10.5, vp: 0.055, ag: 0.5, res: 1.5, ind: 2 }, s: { gw: 30, vp: 0.06, ag: 0.6, res: 1.7, ind: 9.4 } },
  { k: 'dichlorophenol_2_4', n: '2,4-Diclorofenol', cas: '120-83-2', g: G_FEN, cat: CAT_FEN_CLOR, footnote: 'CETESB DD 125 GW alterado para 200 µg/L.', c: { gw: 10.5, vp: 0.031, ag: 1.5, res: 4, ind: 6 }, s: { gw: 200, vp: 0.03, ag: 0.5, res: 1.5, ind: 8.5 } },
  { k: 'dichlorophenol_3_4', n: '3,4-Diclorofenol', cas: '95-77-2', g: G_FEN, cat: CAT_FEN_CLOR, footnote: 'CETESB DD 125 notas (3,4) mantidos VI de CONAMA 420.', c: { gw: 10.5, vp: 0.051, ag: 1, res: 3, ind: 6 }, s: { gw: 10.5, vp: 0.05, ag: 1, res: 3, ind: 6 } },
  { k: 'trichlorophenol_2_4_5', n: '2,4,5-Triclorofenol', cas: '95-95-4', g: G_FEN, cat: CAT_FEN_CLOR, footnote: 'CONAMA 420 solo possui apenas VP 0,11 mg/kg.', c: { gw: 10.5, vp: 0.11 }, s: { gw: 600, vp: 0.1, ag: 68, res: 170, ind: 960 } },
  { k: 'trichlorophenol_2_4_6', n: '2,4,6-Triclorofenol', cas: '88-06-2', g: G_FEN, cat: CAT_FEN_CLOR, c: { gw: 200, vp: 1.5, ag: 3, res: 10, ind: 20 }, s: { gw: 200, vp: 0.1, ag: 0.6, res: 1.6, ind: 9.6 } },
  { k: 'tetrachlorophenol_2_3_4_5', n: '2,3,4,5-Tetraclorofenol', cas: '4901-51-3', g: G_FEN, cat: CAT_FEN_CLOR, footnote: 'CETESB DD 125 notas (3,4) mantidos VI de CONAMA 420.', c: { gw: 10.5, vp: 0.092, ag: 7, res: 25, ind: 50 }, s: { gw: 10.5, vp: 0.09, ag: 7, res: 25, ind: 50 } },
  { k: 'tetrachlorophenol_2_3_4_6', n: '2,3,4,6-Tetraclorofenol', cas: '58-90-2', g: G_FEN, cat: CAT_FEN_CLOR, c: { gw: 10.5, vp: 0.011, ag: 1, res: 3.5, ind: 7.5 }, s: { gw: 180, vp: 0.01, ag: 34, res: 85, ind: 480 } },
  { k: 'pentachlorophenol', n: 'Pentaclorofenol (PCP)', cas: '87-86-5', g: G_FEN, cat: CAT_FEN_CLOR, c: { gw: 9, vp: 0.16, ag: 0.35, res: 1.3, ind: 3 }, s: { gw: 9, vp: 0.01, ag: 0.07, res: 0.6, ind: 1.9 } },

  // --- FENÓIS NÃO CLORADOS (3 official: 3 CETESB, 2 CONAMA) ---
  { k: 'cresols', n: 'Cresóis Totais', cas: '1319-77-3', g: G_FEN, cat: CAT_FEN_NCLOR, c: { gw: 175, vp: 0.16, ag: 6, res: 14, ind: 19 }, s: { gw: 600, vp: 0.2, ag: 14, res: 33, ind: 190 } },
  { k: 'p_cresol', n: 'Cresol-p (p-Cresol)', cas: '106-44-5', g: G_FEN, cat: CAT_FEN_NCLOR, src: CETESB_ONLY_SOURCE, footnote: 'CETESB DD 125 possui apenas VP solo 0,005 mg/kg; VI inexistente.', c: {}, s: { vp: 0.005 } },
  { k: 'phenol', n: 'Fenol', cas: '108-95-2', g: G_FEN, cat: CAT_FEN_NCLOR, c: { gw: 140, vp: 0.2, ag: 5, res: 10, ind: 15 }, s: { gw: 900, vp: 0.2, ag: 24, res: 65, ind: 370 } },

  // --- ÉSTERES FTÁLICOS (4 official: 4 CETESB, 3 CONAMA) ---
  { k: 'dehp', n: 'Dietilexil Ftalato (DEHP)', cas: '117-81-7', g: G_FTAL, cat: CAT_FTAL, c: { gw: 8, vp: 0.6, ag: 1.2, res: 4, ind: 10 }, s: { gw: 8, vp: 1, ag: 36, res: 250, ind: 730 } },
  { k: 'diethyl_phthalate', n: 'Dietil Ftalato', cas: '84-66-2', g: G_FTAL, cat: CAT_FTAL, src: CETESB_ONLY_SOURCE, c: {}, s: { gw: 4.8, vp: 0.5, ag: 33, res: 100, ind: 550 } },
  { k: 'dimethyl_phthalate', n: 'Dimetil Ftalato', cas: '131-11-3', g: G_FTAL, cat: CAT_FTAL, footnote: 'CETESB DD 125 nota (1) mantidos VO de CONAMA 420.', c: { gw: 14, vp: 0.25, ag: 0.5, res: 1.6, ind: 3 }, s: { gw: 14, vp: 0.25, ag: 0.5, res: 1.6, ind: 3 } },
  { k: 'di_n_butyl_phthalate', n: 'Di-n-butil Ftalato', cas: '84-74-2', g: G_FTAL, cat: CAT_FTAL, footnote: 'CONAMA 420 possui apenas VP 0,7 mg/kg.', c: { vp: 0.7 }, s: { gw: 600, vp: 0.1, ag: 44, res: 140, ind: 850 } },

  // --- PESTICIDAS (11 official: 11 CETESB, 8 CONAMA) ---
  { k: 'aldrin', n: 'Aldrin', cas: '309-00-2', g: G_PEST, cat: CAT_PEST, groupSumId: 'aldrin_dieldrin_gw', footnote: 'Água subterrânea 0,03 µg/L para somatória Aldrin + Dieldrin.', c: { gw: 0.03, vp: 0.015, ag: 0.003, res: 0.01, ind: 0.03 }, s: { gw: 0.03, vp: 0.02, ag: 0.4, res: 0.8, ind: 6 } },
  { k: 'dieldrin', n: 'Dieldrin', cas: '60-57-1', g: G_PEST, cat: CAT_PEST, groupSumId: 'aldrin_dieldrin_gw', footnote: 'Água subterrânea 0,03 µg/L para somatória Aldrin + Dieldrin.', c: { gw: 0.03, vp: 0.043, ag: 0.2, res: 0.6, ind: 1.3 }, s: { gw: 0.03, vp: 0.01, ag: 0.3, res: 0.8, ind: 5.9 } },
  { k: 'endrin', n: 'Endrin', cas: '72-20-8', g: G_PEST, cat: CAT_PEST, c: { gw: 0.6, vp: 0.001, ag: 0.4, res: 1.5, ind: 2.5 }, s: { gw: 0.6, vp: 0.001, ag: 0.8, res: 2.5, ind: 17 } },
  { k: 'carbofuran', n: 'Carbofuran', cas: '1563-66-2', g: G_PEST, cat: CAT_PEST, src: CETESB_ONLY_SOURCE, c: {}, s: { gw: 7, vp: 0.0001, ag: 0.3, res: 0.7, ind: 3.8 } },
  { k: 'endosulfan', n: 'Endossulfan', cas: '115-29-7', g: G_PEST, cat: CAT_PEST, src: CETESB_ONLY_SOURCE, footnote: 'CETESB DD 125 nota (c): água subterrânea 20 µg/L corresponde à somatória de endossulfan e sais.', c: {}, s: { gw: 20, vp: 0.7, ag: 4.7, res: 12, ind: 66 } },
  { k: 'ddd', n: 'DDD', cas: '72-54-8', g: G_PEST, cat: CAT_PEST, groupSumId: 'ddt_ddd_dde_gw', footnote: 'Água subterrânea para somatória DDD+DDE+DDT: 1 µg/L (CETESB DD 125) vs 2 µg/L (CONAMA 420).', c: { gw: 2, vp: 0.013, ag: 0.8, res: 3, ind: 7 }, s: { gw: 1, vp: 0.02, ag: 1, res: 7.5, ind: 23 } },
  { k: 'dde', n: 'DDE', cas: '72-55-9', g: G_PEST, cat: CAT_PEST, groupSumId: 'ddt_ddd_dde_gw', footnote: 'Água subterrânea para somatória DDD+DDE+DDT: 1 µg/L (CETESB DD 125) vs 2 µg/L (CONAMA 420).', c: { gw: 2, vp: 0.021, ag: 0.3, res: 1, ind: 3 }, s: { gw: 1, vp: 0.01, ag: 1.2, res: 8.5, ind: 25 } },
  { k: 'ddt', n: 'DDT', cas: '50-29-3', g: G_PEST, cat: CAT_PEST, groupSumId: 'ddt_ddd_dde_gw', footnote: 'Água subterrânea para somatória DDD+DDE+DDT: 1 µg/L (CETESB DD 125) vs 2 µg/L (CONAMA 420).', c: { gw: 2, vp: 0.01, ag: 0.55, res: 2, ind: 5 }, s: { gw: 1, vp: 0.01, ag: 5.5, res: 22, ind: 82 } },
  { k: 'alpha_hch', n: 'HCH alfa', cas: '319-84-6', g: G_PEST, cat: CAT_PEST, src: CETESB_ONLY_SOURCE, c: {}, s: { gw: 0.05, vp: 0.0003, ag: 0.002, res: 0.02, ind: 0.04 } },
  { k: 'beta_hch', n: 'HCH beta', cas: '319-85-7', g: G_PEST, cat: CAT_PEST, c: { gw: 0.07, vp: 0.011, ag: 0.03, res: 0.1, ind: 5 }, s: { gw: 0.17, vp: 0.001, ag: 0.01, res: 0.06, ind: 0.2 } },
  { k: 'gamma_hch', n: 'HCH gama (Lindano)', cas: '58-89-9', g: G_PEST, cat: CAT_PEST, c: { gw: 2, vp: 0.001, ag: 0.02, res: 0.07, ind: 1.5 }, s: { gw: 2, vp: 0.001, ag: 0.008, res: 0.06, ind: 0.2 } },

  // --- OUTROS (4 official: 4 CETESB, 1 CONAMA) ---
  { k: 'pcbs', n: 'PCBs Indicadores / Totais', cas: 'N/A', g: G_OUT, cat: CAT_OUT, footnote: 'CETESB DD 125 nota (5): somatória dos congêneres 28, 52, 101, 118, 138, 153, 180 na investigação confirmatória; CONAMA 420 PCBs Totais.', c: { gw: 3.5, vp: 0.0003, ag: 0.01, res: 0.03, ind: 0.12 }, s: { gw: 3.5, vp: 0.0003, ag: 0.01, res: 0.03, ind: 0.12 } },
  { k: 'tbt', n: 'TBT e seus Compostos (Tributilestanho)', cas: 'N/A', g: G_OUT, cat: CAT_OUT, src: CETESB_ONLY_SOURCE, footnote: 'CETESB DD 125 nota (6): valores derivados com as propriedades do óxido de tributilestanho (CAS 56-35-9).', c: {}, s: { gw: 0.09, vp: 0.24, ag: 16, res: 1.7, ind: 270 } },
  { k: 'aniline', n: 'Anilina', cas: '62-53-3', g: G_OUT, cat: CAT_OUT, src: CETESB_ONLY_SOURCE, c: {}, s: { gw: 42, vp: 0.023, ag: 0.15, res: 0.7, ind: 3.2 } },
  {
    k: 'dioxins_furans',
    n: 'Dioxinas (PCDDs) e Furanos (PCDFs)',
    cas: 'N/A',
    g: G_OUT,
    cat: CAT_OUT,
    soilUnit: 'ng TEQ/kg',
    src: CETESB_ONLY_SOURCE,
    footnote: 'CETESB DD 125 nota (7): unidade obrigatória em ng TEQ WHO05/kg peso seco (VAN DEN BERG et al., 2006) — NÃO expressa em mg/kg; água subterrânea não tabelada.',
    note: 'CETESB DD 125/2021/E: solo em ng TEQ WHO05/kg peso seco (VP 2; VI agrícola 7,5 / residencial 37 / industrial 140 ng TEQ/kg); água subterrânea não tabelada; não listado em CONAMA 420/2009.',
    c: {},
    s: { vp: 2, ag: 7.5, res: 37, ind: 140 },
  },

  // --- Referência não listada (compatibilidade retroativa com UI/ferramentas) ---
  {
    k: 'fluoride',
    n: 'Fluoreto (F⁻)',
    cas: '16984-48-8',
    g: G_INORG,
    cat: CAT_INORG,
    src: 'CONAMA 396/2008 / Portaria GM/MS 888/2021 (não listado em CONAMA 420/2009 ou CETESB DD 125/2021)',
    note: 'Não listado na Resolução CONAMA 420/2009 Anexo II nem na CETESB DD 125/2021/E (DOE-SP 17/12/2021, p. 60). Referência de potabilidade para água subterrânea: 1.500 µg/L em CONAMA 396/2008 Anexo I e Portaria GM/MS 888/2021.',
    c: {},
    s: {},
  },
];

function freezeJurisdictionThresholds(
  input: NamedThresholdInput,
  soilUnit: NormativeSoilUnit,
  groupSumId: string | undefined,
  footnote: string | undefined,
  normativeEdition: string,
  effectiveDateIso: string,
): JurisdictionThresholdValues {
  return Object.freeze({
    groundwaterViUgL: input.gw ?? null,
    soilVrMgKg: input.vr ?? null,
    soilVpMgKg: input.vp ?? null,
    soilAgriculturalViMgKg: input.ag ?? null,
    soilResidentialViMgKg: input.res ?? null,
    soilIndustrialViMgKg: input.ind ?? null,
    soilUnit,
    ...(groupSumId !== undefined ? { groupSumId } : {}),
    ...(footnote !== undefined ? { footnote } : {}),
    normativeEdition,
    effectiveDateIso,
  });
}

function fmtPt(v: number): string {
  return String(v).replace('.', ',');
}

function buildDualJurisdictionNotePtBr(
  c: JurisdictionThresholdValues,
  s: JurisdictionThresholdValues,
  soilUnit: NormativeSoilUnit,
  footnote?: string,
): string {
  const parts: string[] = [];
  if (c.groundwaterViUgL !== null || s.groundwaterViUgL !== null) {
    parts.push(
      c.groundwaterViUgL === s.groundwaterViUgL && c.groundwaterViUgL !== null
        ? `Água subterrânea ${fmtPt(c.groundwaterViUgL)} µg/L em CONAMA 420 e CETESB DD 125`
        : `Água subterrânea CETESB DD 125 = ${s.groundwaterViUgL !== null ? fmtPt(s.groundwaterViUgL) : 'N/A'} µg/L vs CONAMA 420 = ${c.groundwaterViUgL !== null ? fmtPt(c.groundwaterViUgL) : 'N/A'} µg/L`,
    );
  }
  const hasSoil =
    c.soilVpMgKg !== null ||
    s.soilVpMgKg !== null ||
    c.soilAgriculturalViMgKg !== null ||
    s.soilAgriculturalViMgKg !== null ||
    c.soilResidentialViMgKg !== null ||
    s.soilResidentialViMgKg !== null ||
    c.soilIndustrialViMgKg !== null ||
    s.soilIndustrialViMgKg !== null;
  if (!hasSoil) {
    parts.push('inexistência de VR/VP/VI tabelado para solo');
  } else if (c.soilVpMgKg === s.soilVpMgKg && s.soilVpMgKg !== null) {
    parts.push(`solo VP ${fmtPt(s.soilVpMgKg)} ${soilUnit}`);
  } else if (s.soilVpMgKg !== null || c.soilVpMgKg !== null) {
    parts.push(
      `solo VP CETESB ${s.soilVpMgKg !== null ? fmtPt(s.soilVpMgKg) : 'N/A'} vs CONAMA ${c.soilVpMgKg !== null ? fmtPt(c.soilVpMgKg) : 'N/A'} ${soilUnit}`,
    );
  }
  if (footnote) {
    parts.push(footnote.replace(/\.$/, ''));
  }
  return `${parts.join('; ')}.`;
}
function buildDualJurisdictionSpecs(): readonly DualJurisdictionSubstanceSpec[] {
  return Object.freeze(
    NAMED_SUBSTANCE_DEFINITIONS.map((def) => {
      const soilUnit: NormativeSoilUnit = def.soilUnit ?? 'mg/kg';
      const conama420 = freezeJurisdictionThresholds(
        def.c,
        soilUnit,
        def.groupSumId,
        def.footnote,
        NORMATIVE_CATALOG_EDITION.conamaEdition,
        NORMATIVE_CATALOG_EDITION.conamaEffectiveDateIso,
      );
      const cetesbDd125 = freezeJurisdictionThresholds(
        def.s,
        soilUnit,
        def.groupSumId,
        def.footnote,
        NORMATIVE_CATALOG_EDITION.cetesbEdition,
        NORMATIVE_CATALOG_EDITION.cetesbEffectiveDateIso,
      );
      return Object.freeze({
        substanceKey: def.k,
        substanceName: def.n,
        casNumber: def.cas,
        group: def.g,
        officialCategory: def.cat,
        soilUnit,
        ...(def.groupSumId !== undefined ? { groupSumId: def.groupSumId } : {}),
        ...(def.footnote !== undefined ? { footnote: def.footnote } : {}),
        normativeSource: def.src ?? DEFAULT_DUAL_SOURCE,
        editionMetadata: SHARED_EDITION_METADATA,
        jurisdictionValues: Object.freeze({ conama420, cetesbDd125 }),
        referenceNotePtBr: def.note ?? buildDualJurisdictionNotePtBr(conama420, cetesbDd125, soilUnit, def.footnote),
      });
    }),
  );
}

export const DUAL_JURISDICTION_SUBSTANCE_SPECS: readonly DualJurisdictionSubstanceSpec[] =
  /*#__PURE__*/ buildDualJurisdictionSpecs();

export const CONAMA_CETESB_SUBSTANCES_CATALOG: readonly ConamaCetesbSubstance[] =
  DUAL_JURISDICTION_SUBSTANCE_SPECS;

export function listDualJurisdictionSubstances(): readonly DualJurisdictionSubstanceSpec[] {
  return DUAL_JURISDICTION_SUBSTANCE_SPECS;
}

function minNullable(a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return Math.min(a, b);
}

function pickSpecThresholds(
  spec: DualJurisdictionSubstanceSpec,
  jurisdiction: NormativeJurisdictionId,
): {
  readonly vals: JurisdictionThresholdValues;
  readonly sourceLabel: string;
  readonly editionLabel: string;
} {
  const c = spec.jurisdictionValues.conama420;
  const s = spec.jurisdictionValues.cetesbDd125;
  const externalPotabilityOverride = spec.normativeSource.startsWith('Portaria')
    ? spec.normativeSource
    : null;
  if (jurisdiction === 'conama_420') {
    return {
      vals: c,
      sourceLabel: externalPotabilityOverride ?? 'CONAMA 420/2009 Anexo II',
      editionLabel: NORMATIVE_CATALOG_EDITION.conamaEdition,
    };
  }
  if (jurisdiction === 'cetesb_dd125') {
    return {
      vals: s,
      sourceLabel: externalPotabilityOverride ?? 'CETESB DD 125/2021/E',
      editionLabel: NORMATIVE_CATALOG_EDITION.cetesbEdition,
    };
  }
  return {
    vals: Object.freeze({
      groundwaterViUgL: minNullable(c.groundwaterViUgL, s.groundwaterViUgL),
      soilVrMgKg: minNullable(c.soilVrMgKg, s.soilVrMgKg),
      soilVpMgKg: minNullable(c.soilVpMgKg, s.soilVpMgKg),
      soilAgriculturalViMgKg: minNullable(c.soilAgriculturalViMgKg, s.soilAgriculturalViMgKg),
      soilResidentialViMgKg: minNullable(c.soilResidentialViMgKg, s.soilResidentialViMgKg),
      soilIndustrialViMgKg: minNullable(c.soilIndustrialViMgKg, s.soilIndustrialViMgKg),
      soilUnit: spec.soilUnit,
      ...(spec.groupSumId !== undefined ? { groupSumId: spec.groupSumId } : {}),
    }),
    sourceLabel: spec.normativeSource,
    editionLabel: `${NORMATIVE_CATALOG_EDITION.cetesbEdition} | ${NORMATIVE_CATALOG_EDITION.conamaEdition}`,
  };
}

export function buildNormativeCriteriaForJurisdiction(
  jurisdiction: NormativeJurisdictionId = 'strictest',
): readonly NormativeCriterion[] {
  const expanded: NormativeCriterion[] = [];
  for (const spec of DUAL_JURISDICTION_SUBSTANCE_SPECS) {
    const { substanceKey, substanceName, casNumber, soilUnit } = spec;
    const { vals, sourceLabel, editionLabel } = pickSpecThresholds(spec, jurisdiction);
    if (vals.groundwaterViUgL !== null) {
      expanded.push(
        Object.freeze({
          substanceKey,
          substanceName,
          casNumber,
          matrix: 'groundwater',
          unit: 'ug/L',
          vr: null,
          vp: null,
          vi: vals.groundwaterViUgL,
          normativeSource: sourceLabel,
          normativeEdition: editionLabel,
        }),
      );
    }
    if (vals.soilAgriculturalViMgKg !== null) {
      expanded.push(
        Object.freeze({
          substanceKey,
          substanceName,
          casNumber,
          matrix: 'soil_agricultural',
          unit: soilUnit,
          vr: vals.soilVrMgKg,
          vp: vals.soilVpMgKg,
          vi: vals.soilAgriculturalViMgKg,
          normativeSource: sourceLabel,
          normativeEdition: editionLabel,
        }),
      );
    }
    if (vals.soilResidentialViMgKg !== null) {
      expanded.push(
        Object.freeze({
          substanceKey,
          substanceName,
          casNumber,
          matrix: 'soil_residential',
          unit: soilUnit,
          vr: vals.soilVrMgKg,
          vp: vals.soilVpMgKg,
          vi: vals.soilResidentialViMgKg,
          normativeSource: sourceLabel,
          normativeEdition: editionLabel,
        }),
      );
    }
    if (vals.soilIndustrialViMgKg !== null) {
      expanded.push(
        Object.freeze({
          substanceKey,
          substanceName,
          casNumber,
          matrix: 'soil_industrial',
          unit: soilUnit,
          vr: vals.soilVrMgKg,
          vp: vals.soilVpMgKg,
          vi: vals.soilIndustrialViMgKg,
          normativeSource: sourceLabel,
          normativeEdition: editionLabel,
        }),
      );
    }
  }
  return Object.freeze(expanded);
}

export const NORMATIVE_CRITERIA: readonly NormativeCriterion[] =
  /*#__PURE__*/ buildNormativeCriteriaForJurisdiction('strictest');

export const CONAMA_420_FEDERAL_CRITERIA: readonly NormativeCriterion[] =
  /*#__PURE__*/ buildNormativeCriteriaForJurisdiction('conama_420');

export const CETESB_DD125_2021_CRITERIA: readonly NormativeCriterion[] =
  /*#__PURE__*/ buildNormativeCriteriaForJurisdiction('cetesb_dd125');

// ---------------------------------------------------------------------------
// 3. Comprehensive Bilingual & CAS Substance Alias Resolution
// ---------------------------------------------------------------------------

const EXTRA_CAS_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  '95-47-6': 'xylenes',
  '108-38-3': 'xylenes',
  '106-42-3': 'xylenes',
  '1336-36-3': 'pcbs',
  '56-35-9': 'tbt',
  '1746-01-6': 'dioxins_furans',
  '959-98-8': 'endosulfan',
  '33213-65-9': 'endosulfan',
  '1031-07-8': 'endosulfan',
  '7782-50-5': 'free_chlorine',
  '7782-44-7': 'dissolved_oxygen',
  '7664-41-7': 'ammonia_nitrogen',
  '16887-00-6': 'chloride',
  '14808-79-8': 'sulfate',
  '16984-48-8': 'fluoride',
});

const CAS_TO_SUBSTANCE_KEY: Readonly<Record<string, string>> = Object.freeze(
  (() => {
    const table: Record<string, string> = { ...EXTRA_CAS_ALIASES };
    for (const spec of DUAL_JURISDICTION_SUBSTANCE_SPECS) {
      if (/^\d{2,7}-\d{2}-\d$/.test(spec.casNumber)) {
        table[spec.casNumber] = spec.substanceKey;
      }
    }
    return table;
  })(),
);

const ALIAS_GROUPS: readonly string[] = [
  // Inorganics (21 + fluoride + sanitation)
  'aluminum aluminium aluminio al',
  'antimony antimonio sb',
  'arsenic arsenio arsenico as',
  'barium bario ba',
  'boron boro b',
  'cadmium cadmio cd',
  'lead chumbo pb',
  'cobalt cobalto co',
  'copper cobre cu',
  'cr_total cromo_total cromio_total chromium_total cromo cromio chromium cr',
  'chromium_vi chromium_6 hexavalent_chromium cromo_vi cromio_vi cromo_6 cromo_hexavalente cromio_hexavalente cr_vi crvi cr6 cr6+ cr+6',
  'iron ferro fe',
  'manganese manganes mn',
  'mercury mercurio hg',
  'molybdenum molibdenio mo',
  'nickel niquel ni',
  'nitrate nitrate_as_n nitrate_n nitrato nitrato_como_n nitrato_n no3 no3_n no3-n nitrate_as_no3 nitrate_no3 no3_ion nitrate_ion nitrato_como_no3 nitrato_no3 nitrato_ion',
  'silver prata ag',
  'selenium selenio se',
  'vanadium vanadio v',
  'zinc zinco zn',
  'fluoride fluoreto f_minus',
  // BTEX & Volatile Aromatics (5)
  'benzene benzeno benzol c6h6',
  'styrene estireno vinilbenzeno vinylbenzene',
  'ethylbenzene etilbenzeno etil_benzeno',
  'toluene tolueno metilbenzeno methylbenzene',
  'xylenes xylene total_xylenes xileno xilenos xilenos_totais o_xileno m_xileno p_xileno mp_xilenos o_xylene m_xylene p_xylene',
  // PAHs / HPAs (11 + Dutch PAH-10 sum)
  'anthracene antraceno',
  'benzo_a_anthracene benzo_a_antraceno benzoantraceno benz_a_anthracene baa',
  'benzo_b_fluoranthene benzo_b_fluoranteno bbf',
  'benzo_k_fluoranthene benzo_k_fluoranteno bkf',
  'benzo_g_h_i_perylene benzo_g_h_i_perileno benzo_ghi_perylene benzo_ghi_perileno bghip',
  'benzo_a_pyrene benzo_a_pireno benzoapireno benzoapyrene bap',
  'chrysene criseno',
  'dibenzo_a_h_anthracene dibenzo_a_h_antraceno dibenz_a_h_anthracene daha',
  'phenanthrene fenantreno',
  'indeno_1_2_3_cd_pyrene indeno_1_2_3_c_d_pireno indeno_1_2_3_cd_pireno indeno_1_2_3_c_d_pyrene icdp',
  'naphthalene naftaleno',
  'pah_10_sum pah_10 pah10 sum_10_pahs vrom_10_pah pak_10',
  // Chlorinated Benzenes (11)
  'chlorobenzene clorobenzeno clorobenzeno_mono monoclorobenzeno monochlorobenzene mcb',
  'dichlorobenzene_1_2 1_2_diclorobenzeno 1_2_dichlorobenzene o_diclorobenzeno o_dichlorobenzene 1_2_dcb odcb',
  'dichlorobenzene_1_3 1_3_diclorobenzeno 1_3_dichlorobenzene m_diclorobenzeno m_dichlorobenzene 1_3_dcb mdcb',
  'dichlorobenzene_1_4 1_4_diclorobenzeno 1_4_dichlorobenzene p_diclorobenzeno p_dichlorobenzene 1_4_dcb pdcb',
  'trichlorobenzene_1_2_3 1_2_3_triclorobenzeno 1_2_3_trichlorobenzene 1_2_3_tcb',
  'trichlorobenzene_1_2_4 1_2_4_triclorobenzeno 1_2_4_trichlorobenzene 1_2_4_tcb',
  'trichlorobenzene_1_3_5 1_3_5_triclorobenzeno 1_3_5_trichlorobenzene 1_3_5_tcb',
  'tetrachlorobenzene_1_2_3_4 1_2_3_4_tetraclorobenzeno 1_2_3_4_tetrachlorobenzene 1_2_3_4_tecb',
  'tetrachlorobenzene_1_2_3_5 1_2_3_5_tetraclorobenzeno 1_2_3_5_tetrachlorobenzene 1_2_3_5_tecb',
  'tetrachlorobenzene_1_2_4_5 1_2_4_5_tetraclorobenzeno 1_2_4_5_tetrachlorobenzene 1_2_4_5_tecb',
  'hexachlorobenzene hexaclorobenzeno hcb',
  // Chlorinated Ethanes (3)
  'dichloroethane_1_1 1_1_dicloroetano 1_1_dichloroethane 1_1_dca',
  'dichloroethane_1_2 dicloroetano_1_2 1_2_dicloroetano 1_2_dichloroethane 1_2_dca edc',
  'trichloroethane_1_1_1 1_1_1_tricloroetano 1_1_1_trichloroethane 1_1_1_tca metilcloroformio methyl_chloroform',
  // Chlorinated Ethenes (6)
  'vinyl_chloride cloreto_de_vinila cloreto_vinila cloroeteno chloroethene vc',
  'dichloroethene_1_1 1_1_dicloroeteno 1_1_dicloroetileno 1_1_dichloroethene 1_1_dichloroethylene 1_1_dce',
  'cis_1_2_dce cis_1_2_dicloroeteno 1_2_dicloroeteno_cis cis_1_2_dicloroetileno cis_1_2_dichloroethene cis_1_2_dichloroethylene 1_2_dichloroethene_cis dce_cis',
  'trans_1_2_dce trans_1_2_dicloroeteno 1_2_dicloroeteno_trans trans_1_2_dicloroetileno trans_1_2_dichloroethene trans_1_2_dichloroethylene 1_2_dichloroethene_trans dce_trans',
  'trichloroethene trichloroethylene tricloroeteno tricloroeteno_tce tricloroetileno tce',
  'tetrachloroethene tetrachloroethylene perchloroethylene perchloroethene tetracloroeteno tetracloroeteno_pce tetracloroetileno percloroeteno percloroetileno pce perc',
  // Chlorinated Methanes (3)
  'methylene_chloride cloreto_de_metileno cloreto_metileno diclorometano dichloromethane dcm cloreto_de_metileno_diclorometano',
  'chloroform cloroformio triclorometano trichloromethane cloroformio_triclorometano',
  'carbon_tetrachloride tetracloreto_de_carbono tetracloreto_carbono tetraclorometano tetrachloromethane ccl4',
  // Chlorinated Phenols (8)
  'chlorophenol_2 2_clorofenol 2_clorofenol_o 2_clorofenol_o_clorofenol o_clorofenol 2_chlorophenol o_chlorophenol',
  'dichlorophenol_2_4 2_4_diclorofenol 2_4_dichlorophenol 2_4_dcp',
  'dichlorophenol_3_4 3_4_diclorofenol 3_4_dichlorophenol 3_4_dcp',
  'trichlorophenol_2_4_5 2_4_5_triclorofenol 2_4_5_trichlorophenol 2_4_5_tcp',
  'trichlorophenol_2_4_6 2_4_6_triclorofenol 2_4_6_trichlorophenol 2_4_6_tcp',
  'tetrachlorophenol_2_3_4_5 2_3_4_5_tetraclorofenol 2_3_4_5_tetrachlorophenol',
  'tetrachlorophenol_2_3_4_6 2_3_4_6_tetraclorofenol 2_3_4_6_tetrachlorophenol',
  'pentachlorophenol pentaclorofenol pentaclorofenol_pcp pcp',
  // Non-Chlorinated Phenols (3)
  'cresols cresol cresois cresois_totais total_cresols metilfenol',
  'p_cresol cresol_p 4_metilfenol 4_methylphenol para_cresol cresol_p_p_cresol',
  'phenol fenol hidroxi_benzeno',
  // Phthalates (4)
  'dehp dietilexil_ftalato dietilexil_ftalato_dehp di_2_etilhexil_ftalato bis_2_ethylhexyl_phthalate di_2_ethylhexyl_phthalate diethylhexyl_phthalate',
  'diethyl_phthalate dietil_ftalato dietilftalato dep',
  'dimethyl_phthalate dimetil_ftalato dimetilftalato dmp',
  'di_n_butyl_phthalate di_n_butil_ftalato dibutil_ftalato dibutyl_phthalate dnbp dbp',
  // Pesticides (11)
  'aldrin aldrina',
  'dieldrin dieldrina',
  'endrin endrina',
  'carbofuran carbofurano',
  'endosulfan endossulfan endosulfan_total alpha_endosulfan beta_endosulfan endosulfan_sulfate',
  'ddd 4_4_ddd p_p_ddd',
  'dde 4_4_dde p_p_dde',
  'ddt 4_4_ddt p_p_ddt',
  'alpha_hch hch_alfa alfa_hch alpha_bhc bhc_alfa',
  'beta_hch hch_beta beta_bhc bhc_beta',
  'gamma_hch hch_gama hch_gama_lindano gama_hch lindano lindane gamma_bhc',
  // Others (4)
  'pcbs pcb pcbs_indicadores pcbs_totais pcbs_indicadores_totais bifenilas_policloradas polychlorinated_biphenyls aroclor',
  'tbt tbt_e_seus_compostos tbt_e_seus_compostos_tributilestanho tributilestanho tributyltin tributyltin_oxide tbto',
  'aniline anilina fenilamina aminobenzeno',
  'dioxins_furans dioxinas_e_furanos dioxinas_pcdds_e_furanos_pcdfs dioxinas furanos pcdd_pcdf pcdds_pcdfs teq_who05 tcdd 2_3_7_8_tcdd',
  // General water quality helpers
  'free_chlorine cloro_residual_livre cloro_livre crl',
  'dissolved_oxygen oxigenio_dissolvido od',
  'turbidity turbidez',
  'ph',
];

function foldText(raw: string): string {
  return String(raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function toCompactToken(folded: string): string {
  return folded.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

const FOLDED_SUBSTANCE_ALIASES: Readonly<Record<string, string>> = Object.freeze(
  (() => {
    const out: Record<string, string> = {};
    for (const grp of ALIAS_GROUPS) {
      const toks = grp.split(' ');
      const canon = toks[0]!;
      for (const tok of toks) {
        out[tok] = canon;
      }
    }
    for (const spec of DUAL_JURISDICTION_SUBSTANCE_SPECS) {
      out[spec.substanceKey] = spec.substanceKey;
      out[toCompactToken(foldText(spec.substanceName))] = spec.substanceKey;
    }
    return out;
  })(),
);

const SPEC_BY_KEY: ReadonlyMap<string, DualJurisdictionSubstanceSpec> = new Map(
  DUAL_JURISDICTION_SUBSTANCE_SPECS.map((spec) => [spec.substanceKey, spec]),
);

const GROUP_SUM_RULE_BY_ID: ReadonlyMap<string, NormativeGroupSumRule> = new Map(
  NORMATIVE_GROUP_SUM_RULES.map((rule) => [rule.groupId, rule]),
);

/**
 * Resolves any CAS number, PT-BR/EN name, IUPAC alias, or abbreviation strictly against the
 * normative catalog. Returns canonical `substanceKey` if mapped in the catalog, or `null` otherwise.
 */
export function resolveNormativeSubstanceKey(rawNameOrCas: string): string | null {
  const trimmed = String(rawNameOrCas ?? '').trim();
  if (trimmed.length === 0) {
    return null;
  }

  const casMatch = /(?:^|\bcas(?:\s*rn)?[:\s-]*)(\d{2,7}-\d{2}-\d)\b/i.exec(trimmed);
  if (casMatch?.[1] !== undefined) {
    const fromCas = CAS_TO_SUBSTANCE_KEY[casMatch[1]];
    if (fromCas !== undefined && SPEC_BY_KEY.has(fromCas)) {
      return fromCas;
    }
  }

  const folded = foldText(trimmed);
  const directHit = FOLDED_SUBSTANCE_ALIASES[folded];
  if (directHit !== undefined && SPEC_BY_KEY.has(directHit)) {
    return directHit;
  }

  const compactToken = toCompactToken(folded);
  const compactHit = FOLDED_SUBSTANCE_ALIASES[compactToken];
  if (compactHit !== undefined && SPEC_BY_KEY.has(compactHit)) {
    return compactHit;
  }

  return null;
}

export function lookupNormativeSubstance(rawNameOrCas: string): DualJurisdictionSubstanceSpec | null {
  const key = resolveNormativeSubstanceKey(rawNameOrCas);
  return key !== null ? (SPEC_BY_KEY.get(key) ?? null) : null;
}

export function canonicalizeSubstanceKey(raw: string): string {
  const trimmed = String(raw ?? '').trim();
  if (trimmed.length === 0) {
    return 'unknown_substance';
  }

  const casMatch = /(?:^|\bcas(?:\s*rn)?[:\s-]*)(\d{2,7}-\d{2}-\d)\b/i.exec(trimmed);
  if (casMatch?.[1] !== undefined) {
    const fromCas = CAS_TO_SUBSTANCE_KEY[casMatch[1]];
    if (fromCas !== undefined) {
      return fromCas;
    }
  }

  const folded = foldText(trimmed);
  const directHit = FOLDED_SUBSTANCE_ALIASES[folded];
  if (directHit !== undefined) {
    return directHit;
  }

  const compactToken = toCompactToken(folded);
  const compactHit = FOLDED_SUBSTANCE_ALIASES[compactToken];
  if (compactHit !== undefined) {
    return compactHit;
  }

  return compactToken || 'unknown_substance';
}

export function resolveNormativeCriterionByJurisdiction(
  substanceKey: string,
  matrix: RegulatoryMatrix,
  jurisdiction: NormativeJurisdictionId = 'strictest',
): NormativeCriterion | null {
  const canonical = canonicalizeSubstanceKey(substanceKey);
  const spec = SPEC_BY_KEY.get(substanceKey) ?? SPEC_BY_KEY.get(canonical);
  if (spec === undefined) {
    return null;
  }
  const { substanceKey: key, substanceName, casNumber, soilUnit } = spec;
  const { vals, sourceLabel, editionLabel } = pickSpecThresholds(spec, jurisdiction);
  if (matrix === 'groundwater') {
    return vals.groundwaterViUgL === null
      ? null
      : Object.freeze({
          substanceKey: key,
          substanceName,
          casNumber,
          matrix,
          unit: 'ug/L',
          vr: null,
          vp: null,
          vi: vals.groundwaterViUgL,
          normativeSource: sourceLabel,
          normativeEdition: editionLabel,
        });
  }
  const vi =
    matrix === 'soil_agricultural'
      ? vals.soilAgriculturalViMgKg
      : matrix === 'soil_residential'
        ? vals.soilResidentialViMgKg
        : matrix === 'soil_industrial'
          ? vals.soilIndustrialViMgKg
          : null;
  if (vi === null) {
    return null;
  }
  return Object.freeze({
    substanceKey: key,
    substanceName,
    casNumber,
    matrix,
    unit: soilUnit,
    vr: vals.soilVrMgKg,
    vp: vals.soilVpMgKg,
    vi,
    normativeSource: sourceLabel,
    normativeEdition: editionLabel,
  });
}

export function getNormativeCriterion(
  substanceKeyOrCas: string,
  matrix: RegulatoryMatrix,
  jurisdiction: NormativeJurisdictionId = 'strictest',
  customCriteria?: readonly NormativeCriterion[],
): NormativeCriterion | null {
  if (customCriteria && customCriteria.length > 0) {
    const customHit = lookupCriterion(substanceKeyOrCas, matrix, customCriteria);
    if (customHit !== null) {
      return customHit;
    }
  }
  return resolveNormativeCriterionByJurisdiction(substanceKeyOrCas, matrix, jurisdiction);
}

const IMPLICIT_NITRATE_AS_N_TOKENS: ReadonlySet<string> = new Set([
  'nitrate_as_n',
  'nitrate_n',
  'nitrate_measured_as_n',
  'nitrate_nitrogen',
  'no3_n',
  'no3_as_n',
  'n_no3',
  'nitrato_como_n',
  'nitrato_n',
  'nitrogenio_nitrato',
]);

const IMPLICIT_NITRATE_AS_NO3_TOKENS: ReadonlySet<string> = new Set([
  'nitrate_as_no3',
  'nitrate_no3',
  'nitrate_measured_as_no3',
  'nitrate_ion',
  'no3_ion',
  'no3_as_no3',
  'nitrato_como_no3',
  'nitrato_no3',
  'nitrato_ion',
]);

export function extractImplicitChemicalBasis(
  rawSubstanceText: string | null | undefined,
): NitrateChemicalBasis | undefined {
  const trimmed = String(rawSubstanceText ?? '').trim();
  if (trimmed.length === 0) return undefined;
  const compact = trimmed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (IMPLICIT_NITRATE_AS_N_TOKENS.has(compact)) return 'as_N';
  if (IMPLICIT_NITRATE_AS_NO3_TOKENS.has(compact)) return 'as_NO3';
  if (/\b(?:nitrate|nitrato|no3)\b.*\b(?:as|como)\s*n\b/i.test(trimmed)) return 'as_N';
  if (/\b(?:nitrate|nitrato|no3)\b.*\b(?:as|como)\s*no3\b/i.test(trimmed)) return 'as_NO3';
  return undefined;
}

function buildCriterionKey(substanceKey: string, matrix: RegulatoryMatrix): string {
  return `${substanceKey}::${matrix}`;
}

function buildCriteriaIndex(
  criteria: readonly NormativeCriterion[],
  customCriteria?: readonly NormativeCriterion[],
): Map<string, NormativeCriterion> {
  const index = new Map<string, NormativeCriterion>();
  const register = (list: readonly NormativeCriterion[]): void => {
    for (const criterion of list) {
      const exactKey = buildCriterionKey(criterion.substanceKey, criterion.matrix);
      if (!index.has(exactKey)) {
        index.set(exactKey, criterion);
      }
      const canonicalCritKey = buildCriterionKey(
        canonicalizeSubstanceKey(criterion.substanceKey),
        criterion.matrix,
      );
      if (!index.has(canonicalCritKey)) {
        index.set(canonicalCritKey, criterion);
      }
      if (criterion.casNumber && /^\d{2,7}-\d{2}-\d$/.test(criterion.casNumber.trim())) {
        const casKey = buildCriterionKey(criterion.casNumber.trim(), criterion.matrix);
        if (!index.has(casKey)) {
          index.set(casKey, criterion);
        }
      }
    }
  };

  if (customCriteria && customCriteria.length > 0) {
    register(customCriteria);
  }
  register(criteria);
  return index;
}

/**
 * Universal criterion lookup supporting custom/plug-in criteria (e.g. PFAS/PFOA, TPH, foreign norms,
 * cartridge rules) with precedence over built-in CONAMA 420 / CETESB DD 125 criteria.
 */
export function lookupCriterion(
  substanceKeyOrCas: string,
  matrix: RegulatoryMatrix,
  criteria: readonly NormativeCriterion[] = NORMATIVE_CRITERIA,
  options?: {
    readonly customCriteria?: readonly NormativeCriterion[];
    readonly jurisdiction?: NormativeJurisdictionId;
  },
): NormativeCriterion | null {
  const baseCriteria =
    options?.jurisdiction !== undefined && criteria === NORMATIVE_CRITERIA
      ? options.jurisdiction === 'conama_420'
        ? CONAMA_420_FEDERAL_CRITERIA
        : options.jurisdiction === 'cetesb_dd125'
          ? CETESB_DD125_2021_CRITERIA
          : NORMATIVE_CRITERIA
      : criteria;

  const index = buildCriteriaIndex(baseCriteria, options?.customCriteria);
  const trimmed = String(substanceKeyOrCas ?? '').trim();
  const canonical = canonicalizeSubstanceKey(trimmed);
  return (
    index.get(buildCriterionKey(trimmed, matrix)) ??
    index.get(buildCriterionKey(canonical, matrix)) ??
    null
  );
}

// ---------------------------------------------------------------------------
// 4. Statutory Normative Group-Summation Evaluator
// ---------------------------------------------------------------------------

function roundRatio(num: number, den: number): number {
  if (den <= 0 || !Number.isFinite(num)) return 0;
  return Math.round((num / den) * 10000) / 10000;
}

function cleanSumFloat(val: number): number {
  const normalized = Number(val.toPrecision(12));
  return Object.is(normalized, -0) ? 0 : normalized;
}

/**
 * Evaluates statutory groundwater group sums (TCBs, cis+trans 1,2-DCE, DDT+DDD+DDE, Aldrin+Dieldrin)
 * strictly partitioned by (campaignCode, elementId, matrix) — NEVER summing across distinct wells
 * or distinct sampling campaigns — with dimensional conversion to ug/L and explicit censoring policy.
 */
export function evaluateNormativeGroupSums(
  observations: readonly AnalyticalObservation[],
  options?: EvaluateGroupSumsOptions,
): readonly NormativeGroupSumEvaluation[] {
  const jurisdiction: NormativeJurisdictionId = options?.jurisdiction ?? 'strictest';
  const censoringPolicy: GroupSumCensoringPolicy = options?.censoringPolicy ?? 'exclude';
  const rules = options?.rules ?? NORMATIVE_GROUP_SUM_RULES;

  // Map member substanceKey -> rules containing it
  const rulesByMember = new Map<string, NormativeGroupSumRule[]>();
  for (const rule of rules) {
    for (const memberKey of rule.memberSubstanceKeys) {
      const existing = rulesByMember.get(memberKey);
      if (existing) {
        existing.push(rule);
      } else {
        rulesByMember.set(memberKey, [rule]);
      }
    }
  }

  interface BucketState {
    readonly rule: NormativeGroupSumRule;
    readonly campaignCode: string;
    readonly elementId: string;
    readonly matrix: RegulatoryMatrix;
    readonly items: {
      readonly obs: AnalyticalObservation;
      readonly canonicalMemberKey: string;
    }[];
  }

  const buckets = new Map<string, BucketState>();
  const bucketOrder: string[] = [];

  for (const obs of observations) {
    const canonicalKey = canonicalizeSubstanceKey(obs.substanceKey);
    const matchingRules = rulesByMember.get(canonicalKey);
    if (!matchingRules) continue;

    for (const rule of matchingRules) {
      if (obs.matrix !== rule.matrix) continue;
      const bucketKey = `${rule.groupId}::${obs.campaignCode}::${obs.elementId}::${obs.matrix}`;
      let bucket = buckets.get(bucketKey);
      if (!bucket) {
        bucket = {
          rule,
          campaignCode: obs.campaignCode,
          elementId: obs.elementId,
          matrix: obs.matrix,
          items: [],
        };
        buckets.set(bucketKey, bucket);
        bucketOrder.push(bucketKey);
      }
      bucket.items.push({ obs, canonicalMemberKey: canonicalKey });
    }
  }

  const results: NormativeGroupSumEvaluation[] = [];

  for (const bucketKey of bucketOrder) {
    const bucket = buckets.get(bucketKey)!;
    const { rule, campaignCode, elementId, matrix, items } = bucket;
    const viLimitUgL = rule.viByJurisdiction[jurisdiction];
    const footnoteRef =
      jurisdiction === 'conama_420'
        ? rule.footnoteRef.conama_420
        : jurisdiction === 'cetesb_dd125'
          ? rule.footnoteRef.cetesb_dd125
          : `${rule.footnoteRef.cetesb_dd125} | ${rule.footnoteRef.conama_420}`;
    const normativeSource =
      jurisdiction === 'conama_420'
        ? 'CONAMA 420/2009 Anexo II'
        : jurisdiction === 'cetesb_dd125'
          ? 'CETESB DD 125/2021/E'
          : rule.normativeSource;

    const contributions: GroupSumMemberContribution[] = [];
    const skippedUnitErrors: { readonly observationId: string; readonly unit: string; readonly reason: string }[] = [];

    // Conservative max per distinct isomer/metabolite within the same (campaign, well, matrix)
    // prevents duplicate QA/QC entries of the same isomer from artificially inflating the sum.
    const maxContributionByMember = new Map<string, number>();
    const maxLoqByMember = new Map<string, number>();
    let detectedMemberCount = 0;

    for (const { obs, canonicalMemberKey } of items) {
      if (!Number.isFinite(obs.concentration) || obs.concentration < 0) {
        skippedUnitErrors.push({
          observationId: obs.id,
          unit: obs.unit,
          reason: 'INVALID_CONCENTRATION',
        });
        continue;
      }

      const rawValueForLimit =
        obs.belowDetectionLimit === true &&
        typeof obs.loq === 'number' &&
        Number.isFinite(obs.loq) &&
        obs.loq > 0
          ? obs.loq
          : obs.concentration;

      const conv = convertConcentrationUnitSafe(rawValueForLimit, obs.unit, rule.unit);
      if (!conv.ok) {
        skippedUnitErrors.push({
          observationId: obs.id,
          unit: obs.unit,
          reason: conv.reason,
        });
        continue;
      }

      const isBdl = obs.belowDetectionLimit === true;
      let applied = conv.value;
      if (isBdl) {
        if (censoringPolicy === 'exclude') {
          applied = 0;
        } else if (censoringPolicy === 'half_loq') {
          applied = cleanSumFloat(conv.value * 0.5);
        } else {
          applied = conv.value;
        }
        const prevLoq = maxLoqByMember.get(canonicalMemberKey) ?? 0;
        if (conv.value > prevLoq) {
          maxLoqByMember.set(canonicalMemberKey, conv.value);
        }
      } else {
        detectedMemberCount += 1;
      }

      const prevContrib = maxContributionByMember.get(canonicalMemberKey) ?? 0;
      if (applied > prevContrib || !maxContributionByMember.has(canonicalMemberKey)) {
        maxContributionByMember.set(canonicalMemberKey, Math.max(prevContrib, applied));
      }

      contributions.push(
        Object.freeze({
          observationId: obs.id,
          substanceKey: canonicalMemberKey,
          rawConcentration: obs.concentration,
          rawUnit: obs.unit,
          convertedUgL: conv.value,
          appliedContributionUgL: applied,
          belowDetectionLimit: isBdl,
        }),
      );
    }

    let totalConcentrationUgL = 0;
    for (const memberVal of maxContributionByMember.values()) {
      totalConcentrationUgL += memberVal;
    }
    totalConcentrationUgL = cleanSumFloat(totalConcentrationUgL);

    let totalCensoredLoqUgL = 0;
    for (const loqVal of maxLoqByMember.values()) {
      totalCensoredLoqUgL += loqVal;
    }
    totalCensoredLoqUgL = cleanSumFloat(totalCensoredLoqUgL);

    const allMembersBelowDetectionLimit = contributions.length > 0 && detectedMemberCount === 0;
    const insufficientSensitivity =
      allMembersBelowDetectionLimit && totalCensoredLoqUgL > viLimitUgL;

    let status: ThresholdStatus = 'compliant';
    if (totalConcentrationUgL > viLimitUgL) {
      status = 'exceeded_vi';
    } else if (insufficientSensitivity || skippedUnitErrors.length > 0) {
      status = 'alert_vp';
    }

    results.push(
      Object.freeze({
        groupId: rule.groupId,
        labelPtBr: rule.labelPtBr,
        campaignCode,
        elementId,
        matrix,
        jurisdiction,
        censoringPolicy,
        unit: rule.unit,
        totalConcentrationUgL,
        viLimitUgL,
        ratioToVi: roundRatio(totalConcentrationUgL, viLimitUgL),
        status,
        allMembersBelowDetectionLimit,
        insufficientSensitivity,
        memberContributions: Object.freeze(contributions),
        skippedUnitErrors: Object.freeze(skippedUnitErrors),
        normativeSource,
        footnoteRef,
      }),
    );
  }

  return Object.freeze(results);
}

// ---------------------------------------------------------------------------
// 5. Observation Evaluators (with Universal customCriteria & VP-Only Soil Support)
// ---------------------------------------------------------------------------

function inferJurisdictionFromCriteria(
  criteria: readonly NormativeCriterion[],
  explicit?: NormativeJurisdictionId,
): NormativeJurisdictionId | null {
  if (explicit !== undefined) return explicit;
  if (criteria === CONAMA_420_FEDERAL_CRITERIA) return 'conama_420';
  if (criteria === CETESB_DD125_2021_CRITERIA) return 'cetesb_dd125';
  if (criteria === NORMATIVE_CRITERIA) return 'strictest';
  return null;
}

function evaluateVpOnlySoilFallback(
  obs: AnalyticalObservation,
  normalizedSubKey: string,
  jurisdiction: NormativeJurisdictionId,
): ObservationVerdict | null {
  if (
    obs.matrix !== 'soil_agricultural' &&
    obs.matrix !== 'soil_residential' &&
    obs.matrix !== 'soil_industrial'
  ) {
    return null;
  }
  const spec = SPEC_BY_KEY.get(normalizedSubKey);
  if (!spec) return null;
  const { vals, sourceLabel } = pickSpecThresholds(spec, jurisdiction);
  const viForMatrix =
    obs.matrix === 'soil_agricultural'
      ? vals.soilAgriculturalViMgKg
      : obs.matrix === 'soil_residential'
        ? vals.soilResidentialViMgKg
        : vals.soilIndustrialViMgKg;
  if (viForMatrix !== null || vals.soilVpMgKg === null) {
    return null;
  }
  if (!Number.isFinite(obs.concentration) || obs.concentration < 0) {
    return {
      observationId: obs.id,
      elementId: obs.elementId,
      substanceKey: spec.substanceKey,
      substanceName: spec.substanceName,
      concentration: obs.concentration,
      unit: obs.unit,
      status: 'alert_vp',
      ratioToVi: 0,
      normativeSource: `${sourceLabel} (Entrada inválida: concentração negativa ou não finita bloqueada — requer revisão)`,
      matrix: obs.matrix,
      vp: vals.soilVpMgKg,
      vi: null,
      belowDetectionLimit: Boolean(obs.belowDetectionLimit),
      guardBandTriggered: false,
    };
  }
  const conv = convertConcentrationUnitSafe(obs.concentration, obs.unit, spec.soilUnit);
  if (!conv.ok) {
    throw new Error(`DIMENSIONAL_INCOMPATIBILITY: ${obs.unit} vs ${spec.soilUnit}`);
  }
  const vp = vals.soilVpMgKg;
  const isBdl = obs.belowDetectionLimit === true;
  const exceedsVp = conv.value > vp;
  return {
    observationId: obs.id,
    elementId: obs.elementId,
    substanceKey: spec.substanceKey,
    substanceName: spec.substanceName,
    concentration: obs.concentration,
    unit: obs.unit,
    status: exceedsVp ? 'alert_vp' : 'compliant',
    ratioToVi: 0,
    normativeSource: isBdl && exceedsVp
      ? `${sourceLabel} (Somente VP tabelado; LQ > VP — sensibilidade insuficiente)`
      : `${sourceLabel} (Somente VP tabelado — VI inexistente na norma)`,
    matrix: obs.matrix,
    vp,
    vi: null,
    belowDetectionLimit: isBdl,
    guardBandTriggered: false,
  };
}

export function evaluateObservation(
  obs: AnalyticalObservation,
  criteria: readonly NormativeCriterion[] = NORMATIVE_CRITERIA,
  options?: EvaluateObservationsOptions,
): ObservationVerdict {
  return evaluateObservations([obs], criteria, options)[0]!;
}

export function evaluateObservations(
  observations: readonly AnalyticalObservation[],
  criteria: readonly NormativeCriterion[] = NORMATIVE_CRITERIA,
  options?: EvaluateObservationsOptions,
): EvaluatedObservationsResult {
  const effectiveCriteria =
    options?.jurisdiction !== undefined && criteria === NORMATIVE_CRITERIA
      ? options.jurisdiction === 'conama_420'
        ? CONAMA_420_FEDERAL_CRITERIA
        : options.jurisdiction === 'cetesb_dd125'
          ? CETESB_DD125_2021_CRITERIA
          : NORMATIVE_CRITERIA
      : criteria;

  const builtInJurisdiction = inferJurisdictionFromCriteria(effectiveCriteria, options?.jurisdiction);
  const index = buildCriteriaIndex(effectiveCriteria, options?.customCriteria);

  const verdicts: ObservationVerdict[] = observations.map((obs): ObservationVerdict => {
    const normalizedSubKey = canonicalizeSubstanceKey(obs.substanceKey);
    const criterion =
      index.get(buildCriterionKey(obs.substanceKey, obs.matrix)) ??
      index.get(buildCriterionKey(normalizedSubKey, obs.matrix));

    if (!criterion) {
      if (builtInJurisdiction !== null) {
        const vpOnly = evaluateVpOnlySoilFallback(obs, normalizedSubKey, builtInJurisdiction);
        if (vpOnly !== null) {
          return vpOnly;
        }
      }
      const invalidConc = !Number.isFinite(obs.concentration) || obs.concentration < 0;
      return {
        observationId: obs.id,
        elementId: obs.elementId,
        substanceKey: normalizedSubKey,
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

    const normalizedObs: AnalyticalObservation =
      obs.substanceKey === criterion.substanceKey
        ? obs
        : {
            ...obs,
            substanceKey: criterion.substanceKey,
          };

    return evaluateNormativeObservationExactDecimal(normalizedObs, criterion, options);
  });

  const groupSumEvaluations = evaluateNormativeGroupSums(observations, {
    jurisdiction: builtInJurisdiction ?? 'strictest',
    censoringPolicy: options?.groupSumCensoringPolicy ?? 'exclude',
    rules: options?.groupSumRules ?? NORMATIVE_GROUP_SUM_RULES,
  });

  // Non-enumerable additive property preserves 100% backward compatibility with array iteration,
  // JSON.stringify, Object.keys, and assert.deepStrictEqual against plain arrays.
  Object.defineProperty(verdicts, 'groupSumEvaluations', {
    value: groupSumEvaluations,
    enumerable: false,
    writable: false,
    configurable: false,
  });

  return verdicts as EvaluatedObservationsResult;
}

export function getNormativeGroupSumRule(groupId: string): NormativeGroupSumRule | null {
  return GROUP_SUM_RULE_BY_ID.get(groupId) ?? null;
}
