// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-104).

/**
 * Environmental Chemistry CAS Registry, Official Modulo-10 Checksum Validator,
 * and Deterministic Mackay Level-I Multimedia Fugacity Screening Engine.
 *
 * 100% pure deterministic TypeScript with zero runtime Node dependencies.
 */

export type ChemicalFamily =
  | 'btex'
  | 'chlorinated_solvents'
  | 'pahs'
  | 'heavy_metals'
  | 'pfas_emerging'
  | 'sanitation_inorganic';

export type PhasePreference =
  | 'air_volatile'
  | 'water_dissolved'
  | 'soil_sorbed'
  | 'sediment_sink'
  | 'multimedia_air_soil'
  | 'multimedia_water_soil';

export type FugacityCompartment = 'air' | 'water' | 'soil' | 'sediment';

export interface CasValidationResult {
  readonly valid: boolean;
  readonly normalized: string | null;
  readonly checkDigitExpected: number | null;
  readonly reason?: string;
}

export interface EnvironmentalSubstanceCasEntry {
  readonly casNumber: string;
  readonly namePtBr: string;
  readonly nameEn: string;
  readonly aliases: readonly string[];
  readonly family: ChemicalFamily;
  readonly familyLabelPtBr: string;
  readonly formula: string;
  readonly molarMassGmol: number;
  readonly logKow: number | null;
  readonly waterSolubilityMgL: number;
  readonly henryConstantAtmM3Mol: number;
  /**
   * Representative soil-water distribution coefficient Kd (L/kg) used in
   * Level-I screening: Karickhoff (0.41 * Kow * foc) for neutral organics,
   * and peer-reviewed empirical Kd values for inorganic metals and ionic PFAS.
   */
  readonly soilPartitionKdLKg: number;
  readonly phasePreference: PhasePreference;
  readonly phasePreferenceLabelPtBr: string;
  readonly regulatoryNote: string;
}

export interface FugacityLevelIScreeningResult {
  readonly casNumber: string;
  readonly substanceNamePtBr: string;
  readonly totalMassKg: number;
  readonly temperatureK: number;
  readonly airPct: number;
  readonly waterPct: number;
  readonly soilPct: number;
  readonly sedimentPct: number;
  readonly totalPct: number;
  readonly airMassKg: number;
  readonly waterMassKg: number;
  readonly soilMassKg: number;
  readonly sedimentMassKg: number;
  readonly dominantCompartment: FugacityCompartment;
  readonly dominantCompartmentPtBr: string;
  readonly dimensionlessHenryKaw: number;
  readonly summaryPtBr: string;
}

const CAS_FORMAT_REGEX = /^(\d{2,7})-(\d{2})-(\d)$/;

// Standard evaluative Mackay Level-I unit world (25 °C / 298.15 K)
const STANDARD_TEMP_K = 298.15;
const GAS_CONSTANT_ATM_M3_MOL_K = 8.2057366e-5;
const RT_ATM_M3_MOL = GAS_CONSTANT_ATM_M3_MOL_K * STANDARD_TEMP_K; // ~0.0244654

const EVAL_AIR_VOLUME_M3 = 1.0e10; // 10 km^2 x 1000 m atmospheric mixing height
const EVAL_WATER_VOLUME_M3 = 2.0e7; // 2 km^2 x 10 m surface water column
const EVAL_SOIL_VOLUME_M3 = 9.0e5; // 9 km^2 x 0.10 m active top soil
const EVAL_SEDIMENT_VOLUME_M3 = 1.0e5; // 2 km^2 x 0.05 m benthic sediment

// Bulk dry-solids density (kg/L == t/m^3) for converting Kd (L/kg) to dimensionless K_sw
const SOIL_BULK_SOLIDS_DENSITY_KG_L = 1.5;
const SEDIMENT_BULK_SOLIDS_DENSITY_KG_L = 0.5;
// Sediment typically holds ~2x soil organic carbon (4% vs 2% foc)
const SEDIMENT_TO_SOIL_KD_RATIO = 2.0;

const COMPARTMENT_LABELS_PT_BR: Readonly<Record<FugacityCompartment, string>> = Object.freeze({
  air: 'Ar (Atmosfera)',
  water: 'Água (Superficial / Subterrânea)',
  soil: 'Solo (Matriz Sólida)',
  sediment: 'Sedimento (Fundo Aquático)',
});

/**
 * Validates a CAS Registry Number using the official modulo-10 weighted checksum:
 * Format: ^\d{2,7}-\d{2}-\d$
 * Starting from the rightmost digit before the check digit, multiply digits by 1, 2, 3...
 * The sum modulo 10 must equal the final check digit.
 */
export function validateCasNumber(rawCas: string): CasValidationResult {
  if (typeof rawCas !== 'string') {
    return {
      valid: false,
      normalized: null,
      checkDigitExpected: null,
      reason: 'Informe um número CAS em formato de texto (ex.: 71-43-2).',
    };
  }

  const trimmed = rawCas.trim();
  if (trimmed.length === 0) {
    return {
      valid: false,
      normalized: null,
      checkDigitExpected: null,
      reason: 'Número CAS vazio.',
    };
  }

  const match = CAS_FORMAT_REGEX.exec(trimmed);
  if (match === null) {
    return {
      valid: false,
      normalized: null,
      checkDigitExpected: null,
      reason: 'Formato inválido: o número CAS oficial segue o padrão NNNNNNN-NN-N (2 a 7 dígitos, hífen, 2 dígitos, hífen, 1 dígito verificador).',
    };
  }

  const partA = match[1];
  const partB = match[2];
  const partCheck = match[3];
  if (partA === undefined || partB === undefined || partCheck === undefined) {
    return {
      valid: false,
      normalized: null,
      checkDigitExpected: null,
      reason: 'Falha ao decompor segmentos do número CAS.',
    };
  }

  if (/^0+$/.test(partA) && partB === '00' && partCheck === '0') {
    return {
      valid: false,
      normalized: null,
      checkDigitExpected: null,
      reason: 'Número CAS composto apenas por zeros não existe no registro oficial.',
    };
  }

  const bodyDigits = `${partA}${partB}`;
  let weightedSum = 0;
  let weight = 1;
  for (let i = bodyDigits.length - 1; i >= 0; i -= 1) {
    const ch = bodyDigits.charCodeAt(i) - 48;
    weightedSum += ch * weight;
    weight += 1;
  }

  const checkDigitExpected = weightedSum % 10;
  const providedCheckDigit = partCheck.charCodeAt(0) - 48;

  if (providedCheckDigit !== checkDigitExpected) {
    return {
      valid: false,
      normalized: null,
      checkDigitExpected,
      reason: `Dígito verificador inválido: recebido ${providedCheckDigit}, esperado ${checkDigitExpected} pelo algoritmo módulo-10 oficial CAS.`,
    };
  }

  return {
    valid: true,
    normalized: `${partA}-${partB}-${partCheck}`,
    checkDigitExpected,
  };
}

export const ENVIRONMENTAL_CAS_CATALOG: readonly EnvironmentalSubstanceCasEntry[] = Object.freeze([
  // --- BTEX & Fuel Oxygenates (5) ---
  Object.freeze({
    casNumber: '71-43-2',
    namePtBr: 'Benzeno',
    nameEn: 'Benzene',
    aliases: Object.freeze(['BTEX', 'Benzol', 'C6H6']),
    family: 'btex',
    familyLabelPtBr: 'BTEX e Oxigenados de Combustíveis',
    formula: 'C6H6',
    molarMassGmol: 78.11,
    logKow: 2.13,
    waterSolubilityMgL: 1790,
    henryConstantAtmM3Mol: 5.55e-3,
    soilPartitionKdLKg: 1.11,
    phasePreference: 'air_volatile',
    phasePreferenceLabelPtBr: 'Volatilização rápida para o ar',
    regulatoryNote:
      'CONAMA 420/2009 e Portaria GM/MS 888/2021 (VMP potabilidade 5 µg/L); NR-15 Anexo 13-A (VRT ocupacional).',
  }),
  Object.freeze({
    casNumber: '108-88-3',
    namePtBr: 'Tolueno',
    nameEn: 'Toluene',
    aliases: Object.freeze(['BTEX', 'Metilbenzeno', 'C7H8']),
    family: 'btex',
    familyLabelPtBr: 'BTEX e Oxigenados de Combustíveis',
    formula: 'C7H8',
    molarMassGmol: 92.14,
    logKow: 2.73,
    waterSolubilityMgL: 526,
    henryConstantAtmM3Mol: 6.64e-3,
    soilPartitionKdLKg: 4.4,
    phasePreference: 'air_volatile',
    phasePreferenceLabelPtBr: 'Volatilização rápida para o ar',
    regulatoryNote:
      'CONAMA 420/2009 (VI água subterrânea 700 µg/L); Portaria GM/MS 888/2021 (VMP 30 µg/L); NR-15 (LT 78 ppm).',
  }),
  Object.freeze({
    casNumber: '100-41-4',
    namePtBr: 'Etilbenzeno',
    nameEn: 'Ethylbenzene',
    aliases: Object.freeze(['BTEX', 'C8H10']),
    family: 'btex',
    familyLabelPtBr: 'BTEX e Oxigenados de Combustíveis',
    formula: 'C8H10',
    molarMassGmol: 106.17,
    logKow: 3.15,
    waterSolubilityMgL: 169,
    henryConstantAtmM3Mol: 7.88e-3,
    soilPartitionKdLKg: 11.58,
    phasePreference: 'air_volatile',
    phasePreferenceLabelPtBr: 'Volatilização rápida para o ar',
    regulatoryNote:
      'CONAMA 420/2009 (VI água subterrânea 300 µg/L); Portaria GM/MS 888/2021 (VMP 300 µg/L); NR-15 (LT 78 ppm).',
  }),
  Object.freeze({
    casNumber: '95-47-6',
    namePtBr: 'o-Xileno',
    nameEn: 'o-Xylene',
    aliases: Object.freeze(['BTEX', 'Orto-xileno', '1,2-Dimetilbenzeno']),
    family: 'btex',
    familyLabelPtBr: 'BTEX e Oxigenados de Combustíveis',
    formula: 'C8H10',
    molarMassGmol: 106.17,
    logKow: 3.12,
    waterSolubilityMgL: 178,
    henryConstantAtmM3Mol: 5.18e-3,
    soilPartitionKdLKg: 10.81,
    phasePreference: 'air_volatile',
    phasePreferenceLabelPtBr: 'Volatilização rápida para o ar',
    regulatoryNote:
      'CONAMA 420/2009 (VI xilenos totais 500 µg/L); Portaria GM/MS 888/2021 (VMP 500 µg/L); NR-15 (LT 78 ppm).',
  }),
  Object.freeze({
    casNumber: '1634-04-4',
    namePtBr: 'MTBE (Éter Metil-terc-butílico)',
    nameEn: 'Methyl tert-butyl ether (MTBE)',
    aliases: Object.freeze(['BTEX', 'MTBE', 'Éter metil terc-butílico']),
    family: 'btex',
    familyLabelPtBr: 'BTEX e Oxigenados de Combustíveis',
    formula: 'C5H12O',
    molarMassGmol: 88.15,
    logKow: 0.94,
    waterSolubilityMgL: 51000,
    henryConstantAtmM3Mol: 5.87e-4,
    soilPartitionKdLKg: 0.07,
    phasePreference: 'air_volatile',
    phasePreferenceLabelPtBr: 'Alta mobilidade em água com volatilização',
    regulatoryNote:
      'Oxigenado de gasolina com elevada solubilidade em água subterrânea; referência USEPA advisory 20–40 µg/L e listas estaduais de GAC.',
  }),

  // --- Chlorinated Solvents (4) ---
  Object.freeze({
    casNumber: '127-18-4',
    namePtBr: 'Tetracloroeteno (PCE)',
    nameEn: 'Tetrachloroethene (PCE)',
    aliases: Object.freeze(['PCE', 'Percloroetileno', 'Tetracloroetileno', 'DNAPL']),
    family: 'chlorinated_solvents',
    familyLabelPtBr: 'Solventes Clorados',
    formula: 'C2Cl4',
    molarMassGmol: 165.83,
    logKow: 3.4,
    waterSolubilityMgL: 206,
    henryConstantAtmM3Mol: 1.77e-2,
    soilPartitionKdLKg: 20.6,
    phasePreference: 'air_volatile',
    phasePreferenceLabelPtBr: 'Alta volatilidade e formação de DNAPL em aquífero',
    regulatoryNote:
      'CONAMA 420/2009 (VI água subterrânea 40 µg/L); Portaria GM/MS 888/2021 (VMP 40 µg/L); cadeia de decloração redutiva PCE→TCE→DCE→VC.',
  }),
  Object.freeze({
    casNumber: '79-01-6',
    namePtBr: 'Tricloroeteno (TCE)',
    nameEn: 'Trichloroethene (TCE)',
    aliases: Object.freeze(['TCE', 'Tricloroetileno', 'DNAPL']),
    family: 'chlorinated_solvents',
    familyLabelPtBr: 'Solventes Clorados',
    formula: 'C2HCl3',
    molarMassGmol: 131.39,
    logKow: 2.42,
    waterSolubilityMgL: 1280,
    henryConstantAtmM3Mol: 9.85e-3,
    soilPartitionKdLKg: 2.16,
    phasePreference: 'air_volatile',
    phasePreferenceLabelPtBr: 'Volatilização intensa (risco de intrusão de vapores)',
    regulatoryNote:
      'CONAMA 420/2009 (VI água subterrânea 20 µg/L); Portaria GM/MS 888/2021 (VMP 20 µg/L); NR-15 (LT 78 ppm).',
  }),
  Object.freeze({
    casNumber: '156-59-2',
    namePtBr: 'cis-1,2-Dicloroeteno (cis-1,2-DCE)',
    nameEn: 'cis-1,2-Dichloroethene (cis-1,2-DCE)',
    aliases: Object.freeze(['cis-1,2-DCE', 'DCE', 'Dicloroetileno']),
    family: 'chlorinated_solvents',
    familyLabelPtBr: 'Solventes Clorados',
    formula: 'C2H2Cl2',
    molarMassGmol: 96.94,
    logKow: 1.86,
    waterSolubilityMgL: 6410,
    henryConstantAtmM3Mol: 4.08e-3,
    soilPartitionKdLKg: 0.59,
    phasePreference: 'air_volatile',
    phasePreferenceLabelPtBr: 'Volátil e intermediário típico de biodegradação anaeróbia',
    regulatoryNote:
      'CONAMA 420/2009 e Portaria GM/MS 888/2021 (VMP 1,2-dicloroeteno 50 µg/L); indicador de estagnação antes de cloreto de vinila.',
  }),
  Object.freeze({
    casNumber: '75-01-4',
    namePtBr: 'Cloreto de Vinila (VC)',
    nameEn: 'Vinyl Chloride',
    aliases: Object.freeze(['VC', 'Cloroeteno', 'Monômero de cloreto de vinila']),
    family: 'chlorinated_solvents',
    familyLabelPtBr: 'Solventes Clorados',
    formula: 'C2H3Cl',
    molarMassGmol: 62.5,
    logKow: 1.62,
    waterSolubilityMgL: 8800,
    henryConstantAtmM3Mol: 2.78e-2,
    soilPartitionKdLKg: 0.34,
    phasePreference: 'air_volatile',
    phasePreferenceLabelPtBr: 'Gás extremamente volátil em temperatura ambiente',
    regulatoryNote:
      'CONAMA 420/2009 (VI água subterrânea 0,5 µg/L); Portaria GM/MS 888/2021 (VMP 2 µg/L); alta prioridade em intrusão de vapores.',
  }),

  // --- PAHs (2) ---
  Object.freeze({
    casNumber: '91-20-3',
    namePtBr: 'Naftaleno',
    nameEn: 'Naphthalene',
    aliases: Object.freeze(['HPA', 'PAH', 'C10H8']),
    family: 'pahs',
    familyLabelPtBr: 'Hidrocarbonetos Policíclicos Aromáticos (HPAs / PAHs)',
    formula: 'C10H8',
    molarMassGmol: 128.17,
    logKow: 3.3,
    waterSolubilityMgL: 31,
    henryConstantAtmM3Mol: 4.4e-4,
    soilPartitionKdLKg: 16.36,
    phasePreference: 'air_volatile',
    phasePreferenceLabelPtBr: 'Semivolátil com partição relevante entre ar, solo e água',
    regulatoryNote:
      'CONAMA 420/2009 (VI água subterrânea 140 µg/L); CETESB DD 125/2021 (HPA bicíclico mais solúvel e móvel).',
  }),
  Object.freeze({
    casNumber: '50-32-8',
    namePtBr: 'Benzo[a]pireno',
    nameEn: 'Benzo[a]pyrene',
    aliases: Object.freeze(['BaP', 'HPA', 'PAH', 'C20H12']),
    family: 'pahs',
    familyLabelPtBr: 'Hidrocarbonetos Policíclicos Aromáticos (HPAs / PAHs)',
    formula: 'C20H12',
    molarMassGmol: 252.31,
    logKow: 6.13,
    waterSolubilityMgL: 0.00162,
    henryConstantAtmM3Mol: 4.57e-7,
    soilPartitionKdLKg: 11062,
    phasePreference: 'soil_sorbed',
    phasePreferenceLabelPtBr: 'Forte adsorção em solo orgânico e sedimentos',
    regulatoryNote:
      'CONAMA 420/2009 e Portaria GM/MS 888/2021 (VMP 0,7 µg/L); marcador toxicológico clássico de HPAs em solo e sedimentos.',
  }),

  // --- Heavy Metals & Metalloids (5) ---
  Object.freeze({
    casNumber: '7439-92-1',
    namePtBr: 'Chumbo (Pb)',
    nameEn: 'Lead',
    aliases: Object.freeze(['Pb', 'Metal pesado', 'Plumbum']),
    family: 'heavy_metals',
    familyLabelPtBr: 'Metais Pesados e Metaloides',
    formula: 'Pb',
    molarMassGmol: 207.2,
    logKow: null,
    waterSolubilityMgL: 0.05,
    henryConstantAtmM3Mol: 0,
    soilPartitionKdLKg: 900,
    phasePreference: 'soil_sorbed',
    phasePreferenceLabelPtBr: 'Retenção intensa em solo e sedimentos (não volátil)',
    regulatoryNote:
      'CONAMA 420/2009 (VI água subterrânea 10 µg/L; solo residencial 300 mg/kg); Portaria GM/MS 888/2021 (VMP 10 µg/L); NR-15.',
  }),
  Object.freeze({
    casNumber: '7439-97-6',
    namePtBr: 'Mercúrio (Hg)',
    nameEn: 'Mercury',
    aliases: Object.freeze(['Hg', 'Metal pesado', 'Mercúrio elementar']),
    family: 'heavy_metals',
    familyLabelPtBr: 'Metais Pesados e Metaloides',
    formula: 'Hg',
    molarMassGmol: 200.59,
    logKow: 0.62,
    waterSolubilityMgL: 0.056,
    henryConstantAtmM3Mol: 7.1e-3,
    soilPartitionKdLKg: 1000,
    phasePreference: 'multimedia_air_soil',
    phasePreferenceLabelPtBr: 'Transporte multimídia (vapor atmosférico + acúmulo em solo/sedimento)',
    regulatoryNote:
      'Convenção de Minamata; CONAMA 420/2009 (VI água subterrânea 1 µg/L); Portaria GM/MS 888/2021 (VMP 1 µg/L); risco de metilação em sedimentos.',
  }),
  Object.freeze({
    casNumber: '7440-43-9',
    namePtBr: 'Cádmio (Cd)',
    nameEn: 'Cadmium',
    aliases: Object.freeze(['Cd', 'Metal pesado']),
    family: 'heavy_metals',
    familyLabelPtBr: 'Metais Pesados e Metaloides',
    formula: 'Cd',
    molarMassGmol: 112.41,
    logKow: null,
    waterSolubilityMgL: 0.1,
    henryConstantAtmM3Mol: 0,
    soilPartitionKdLKg: 75,
    phasePreference: 'soil_sorbed',
    phasePreferenceLabelPtBr: 'Sorção predominante em solo com fração dissolvida dependente do pH',
    regulatoryNote:
      'CONAMA 420/2009 (VI água subterrânea 5 µg/L; solo agrícola 3 mg/kg); Portaria GM/MS 888/2021 (VMP 3 µg/L).',
  }),
  Object.freeze({
    casNumber: '7440-47-3',
    namePtBr: 'Cromo (Cr)',
    nameEn: 'Chromium',
    aliases: Object.freeze(['Cr', 'Metal pesado', 'Cromo total']),
    family: 'heavy_metals',
    familyLabelPtBr: 'Metais Pesados e Metaloides',
    formula: 'Cr',
    molarMassGmol: 52.0,
    logKow: null,
    waterSolubilityMgL: 0.2,
    henryConstantAtmM3Mol: 0,
    soilPartitionKdLKg: 850,
    phasePreference: 'soil_sorbed',
    phasePreferenceLabelPtBr: 'Retenção em solo/sedimento (Cr III); maior mobilidade aquosa se Cr VI',
    regulatoryNote:
      'CONAMA 420/2009 e Portaria GM/MS 888/2021 (VMP cromo total 50 µg/L); requer especiação Cr(III)/Cr(VI) em avaliação de risco.',
  }),
  Object.freeze({
    casNumber: '7440-38-2',
    namePtBr: 'Arsênio (As)',
    nameEn: 'Arsenic',
    aliases: Object.freeze(['As', 'Metaloide', 'Arsênico']),
    family: 'heavy_metals',
    familyLabelPtBr: 'Metais Pesados e Metaloides',
    formula: 'As',
    molarMassGmol: 74.92,
    logKow: null,
    waterSolubilityMgL: 1.0,
    henryConstantAtmM3Mol: 0,
    soilPartitionKdLKg: 29,
    phasePreference: 'multimedia_water_soil',
    phasePreferenceLabelPtBr: 'Partição relevante entre solo e água subterrânea (oxic/anoxic)',
    regulatoryNote:
      'CONAMA 420/2009 e Portaria GM/MS 888/2021 (VMP 10 µg/L); atenção à mobilização em aquíferos redutores.',
  }),

  // --- PFAS & Emerging Contaminants (3) ---
  Object.freeze({
    casNumber: '335-67-1',
    namePtBr: 'Ácido Perfluorooctanoico (PFOA)',
    nameEn: 'Perfluorooctanoic acid (PFOA)',
    aliases: Object.freeze(['PFOA', 'PFAS', 'C8', 'Contaminante emergente']),
    family: 'pfas_emerging',
    familyLabelPtBr: 'PFAS e Contaminantes Emergentes',
    formula: 'C8HF15O2',
    molarMassGmol: 414.07,
    logKow: 4.81,
    waterSolubilityMgL: 9500,
    henryConstantAtmM3Mol: 1.0e-8,
    soilPartitionKdLKg: 2.3,
    phasePreference: 'water_dissolved',
    phasePreferenceLabelPtBr: 'Alta persistência e mobilidade em água (forma aniônica em pH neutro)',
    regulatoryNote:
      'Contaminante emergente altamente persistente; USEPA NPDWR 2024 (MCL 4 ng/L) e Diretiva Europeia de Água Potável (UE 2020/2184).',
  }),
  Object.freeze({
    casNumber: '1763-23-1',
    namePtBr: 'Ácido Perfluorooctanossulfônico (PFOS)',
    nameEn: 'Perfluorooctanesulfonic acid (PFOS)',
    aliases: Object.freeze(['PFOS', 'PFAS', 'Contaminante emergente']),
    family: 'pfas_emerging',
    familyLabelPtBr: 'PFAS e Contaminantes Emergentes',
    formula: 'C8HF17O3S',
    molarMassGmol: 500.13,
    logKow: 4.49,
    waterSolubilityMgL: 680,
    henryConstantAtmM3Mol: 3.1e-9,
    soilPartitionKdLKg: 12.6,
    phasePreference: 'multimedia_water_soil',
    phasePreferenceLabelPtBr: 'Persistente entre água, solo e sedimentos com bioacumulação',
    regulatoryNote:
      'Convenção de Estocolmo (POP); USEPA NPDWR 2024 (MCL 4 ng/L); frequente em áreas com espumas AFFF e galvanoplastia.',
  }),
  Object.freeze({
    casNumber: '76-05-1',
    namePtBr: 'Ácido Trifluoroacético (TFA)',
    nameEn: 'Trifluoroacetic acid (TFA)',
    aliases: Object.freeze(['TFA', 'PFAS cadeia ultracurta', 'Contaminante emergente']),
    family: 'pfas_emerging',
    familyLabelPtBr: 'PFAS e Contaminantes Emergentes',
    formula: 'C2HF3O2',
    molarMassGmol: 114.02,
    logKow: 0.5,
    waterSolubilityMgL: 1000000,
    henryConstantAtmM3Mol: 1.1e-7,
    soilPartitionKdLKg: 0.03,
    phasePreference: 'water_dissolved',
    phasePreferenceLabelPtBr: 'Extremamente móvel e persistente na fase aquosa',
    regulatoryNote:
      'PFAS de cadeia ultracurta (produto terminal de degradação de gases fluorados e defensivos); foco emergente em monitoramento hídrico europeu.',
  }),

  // --- Sanitation & Inorganic (1) ---
  Object.freeze({
    casNumber: '7664-41-7',
    namePtBr: 'Amônia (NH3)',
    nameEn: 'Ammonia',
    aliases: Object.freeze(['NH3', 'Nitrogênio amoniacal', 'Saneamento', 'ETE']),
    family: 'sanitation_inorganic',
    familyLabelPtBr: 'Saneamento e Inorgânicos',
    formula: 'NH3',
    molarMassGmol: 17.03,
    logKow: -1.38,
    waterSolubilityMgL: 510000,
    henryConstantAtmM3Mol: 1.61e-5,
    soilPartitionKdLKg: 0.25,
    phasePreference: 'water_dissolved',
    phasePreferenceLabelPtBr: 'Alta solubilidade em água com fração gasosa dependente do pH',
    regulatoryNote:
      'CONAMA 430/2011 (lançamento de efluentes: N-amoniacal total até 20 mg/L) e CONAMA 357/2005 (limites por faixa de pH); NR-15 (LT 20 ppm).',
  }),
]);

const CATALOG_BY_CAS: ReadonlyMap<string, EnvironmentalSubstanceCasEntry> = new Map(
  ENVIRONMENTAL_CAS_CATALOG.map((entry) => [entry.casNumber, entry]),
);

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function getCasCatalogEntry(casNumber: string): EnvironmentalSubstanceCasEntry | null {
  const validation = validateCasNumber(casNumber);
  if (!validation.valid || validation.normalized === null) {
    return null;
  }
  return CATALOG_BY_CAS.get(validation.normalized) ?? null;
}

/**
 * Searches the 20-substance curated environmental CAS catalog by CAS number,
 * PT-BR or EN substance name, chemical formula, aliases, or chemical family.
 */
export function searchCasCatalog(query: string): readonly EnvironmentalSubstanceCasEntry[] {
  const normalizedQuery = normalizeSearchText(query);
  if (normalizedQuery.length === 0) {
    return ENVIRONMENTAL_CAS_CATALOG;
  }

  const digitsQuery = normalizedQuery.replace(/[^0-9]/g, '');

  return ENVIRONMENTAL_CAS_CATALOG.filter((entry) => {
    if (entry.casNumber.includes(normalizedQuery)) {
      return true;
    }
    if (
      digitsQuery.length >= 2 &&
      entry.casNumber.replace(/-/g, '').includes(digitsQuery)
    ) {
      return true;
    }

    const haystack = [
      entry.namePtBr,
      entry.nameEn,
      entry.formula,
      entry.family,
      entry.familyLabelPtBr,
      entry.phasePreferenceLabelPtBr,
      ...entry.aliases,
    ]
      .map(normalizeSearchText)
      .join(' ');

    return haystack.includes(normalizedQuery);
  });
}

function roundTo2(value: number): number {
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  return rounded === 0 ? 0 : rounded;
}

/**
 * Deterministic Mackay Level-I equilibrium multimedia screening model.
 * Computes partitioning percentages across Air, Water, Soil, and Sediment
 * summing strictly to 100.00% (within 0.01% rounding closure) and conserved mass in kg.
 */
export function screenFugacityLevelI(
  casNumber: string,
  totalMassKg: number = 100,
): FugacityLevelIScreeningResult {
  if (!Number.isFinite(totalMassKg) || totalMassKg < 0) {
    throw new RangeError(
      `totalMassKg must be a finite non-negative number (received ${String(totalMassKg)}).`,
    );
  }

  const validation = validateCasNumber(casNumber);
  if (!validation.valid || validation.normalized === null) {
    throw new Error(
      `INVALID_CAS_NUMBER: "${casNumber}" failed official CAS validation (${validation.reason ?? 'unknown reason'}).`,
    );
  }

  const entry = CATALOG_BY_CAS.get(validation.normalized);
  if (entry === undefined) {
    throw new Error(
      `UNKNOWN_CAS_CATALOG_ENTRY: valid CAS "${validation.normalized}" is not present in ENVIRONMENTAL_CAS_CATALOG.`,
    );
  }

  // Relative fugacity capacities (Z_i / Z_water)
  const dimensionlessHenryKaw = Math.max(0, entry.henryConstantAtmM3Mol) / RT_ATM_M3_MOL;
  const kAirWater = dimensionlessHenryKaw;
  const kWaterWater = 1.0;
  const kSoilWater = Math.max(0, entry.soilPartitionKdLKg) * SOIL_BULK_SOLIDS_DENSITY_KG_L;
  const kSedimentWater =
    Math.max(0, entry.soilPartitionKdLKg) *
    SEDIMENT_TO_SOIL_KD_RATIO *
    SEDIMENT_BULK_SOLIDS_DENSITY_KG_L;

  const vzAir = EVAL_AIR_VOLUME_M3 * kAirWater;
  const vzWater = EVAL_WATER_VOLUME_M3 * kWaterWater;
  const vzSoil = EVAL_SOIL_VOLUME_M3 * kSoilWater;
  const vzSediment = EVAL_SEDIMENT_VOLUME_M3 * kSedimentWater;

  const totalVz = vzAir + vzWater + vzSoil + vzSediment;

  const rawFractions: readonly { readonly key: FugacityCompartment; readonly rawPct: number }[] = [
    { key: 'air', rawPct: (vzAir / totalVz) * 100 },
    { key: 'water', rawPct: (vzWater / totalVz) * 100 },
    { key: 'soil', rawPct: (vzSoil / totalVz) * 100 },
    { key: 'sediment', rawPct: (vzSediment / totalVz) * 100 },
  ];

  // Largest-remainder rounding to 0.01% guarantees exact 100.00% closure
  const scaled = rawFractions.map((item) => {
    const exactHundredths = item.rawPct * 100;
    const floored = Math.floor(exactHundredths);
    return {
      key: item.key,
      floored,
      remainder: exactHundredths - floored,
    };
  });

  let remainingHundredths =
    10_000 - scaled.reduce((acc, item) => acc + item.floored, 0);

  const byRemainder = [...scaled].sort((a, b) => {
    if (b.remainder !== a.remainder) {
      return b.remainder - a.remainder;
    }
    return b.floored - a.floored;
  });

  const bonusMap = new Map<FugacityCompartment, number>();
  for (const item of byRemainder) {
    if (remainingHundredths <= 0) {
      break;
    }
    bonusMap.set(item.key, (bonusMap.get(item.key) ?? 0) + 1);
    remainingHundredths -= 1;
  }

  const pctByKey: Record<FugacityCompartment, number> = {
    air: 0,
    water: 0,
    soil: 0,
    sediment: 0,
  };
  for (const item of scaled) {
    pctByKey[item.key] = (item.floored + (bonusMap.get(item.key) ?? 0)) / 100;
  }

  const airPct = pctByKey.air;
  const waterPct = pctByKey.water;
  const soilPct = pctByKey.soil;
  const sedimentPct = pctByKey.sediment;
  const totalPct = roundTo2(airPct + waterPct + soilPct + sedimentPct);

  const compartmentPcts: readonly { readonly key: FugacityCompartment; readonly pct: number }[] = [
    { key: 'air', pct: airPct },
    { key: 'water', pct: waterPct },
    { key: 'soil', pct: soilPct },
    { key: 'sediment', pct: sedimentPct },
  ];
  const rankedCompartments = [...compartmentPcts].sort((a, b) => b.pct - a.pct);

  const dominantCompartment = rankedCompartments[0]?.key ?? 'water';
  const dominantCompartmentPtBr = COMPARTMENT_LABELS_PT_BR[dominantCompartment];

  const airMassKg = roundTo2((totalMassKg * airPct) / 100);
  const waterMassKg = roundTo2((totalMassKg * waterPct) / 100);
  const soilMassKg = roundTo2((totalMassKg * soilPct) / 100);
  const sedimentMassKg = roundTo2((totalMassKg * sedimentPct) / 100);

  const summaryPtBr =
    `Triagem Fugacidade Nível I (${entry.namePtBr}, CAS ${entry.casNumber}, ${totalMassKg} kg): ` +
    `compartimento dominante em ${dominantCompartmentPtBr} (${pctByKey[dominantCompartment].toFixed(2)}%). ` +
    `Distribuição: Ar ${airPct.toFixed(2)}% | Água ${waterPct.toFixed(2)}% | Solo ${soilPct.toFixed(2)}% | Sedimento ${sedimentPct.toFixed(2)}%.`;

  return {
    casNumber: entry.casNumber,
    substanceNamePtBr: entry.namePtBr,
    totalMassKg,
    temperatureK: STANDARD_TEMP_K,
    airPct,
    waterPct,
    soilPct,
    sedimentPct,
    totalPct,
    airMassKg,
    waterMassKg,
    soilMassKg,
    sedimentMassKg,
    dominantCompartment,
    dominantCompartmentPtBr,
    dimensionlessHenryKaw: Number(dimensionlessHenryKaw.toPrecision(4)),
    summaryPtBr,
  };
}
