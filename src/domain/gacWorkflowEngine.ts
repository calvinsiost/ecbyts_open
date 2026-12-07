// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-026).

import type {
  AnalyticalObservation,
  ObservationVerdict,
} from '../contracts/types.ts';
import { evaluateObservations } from './normativeCatalog.ts';

export const GAC_NORMATIVE_FRAMEWORK =
  'CONAMA 420/2009 + CETESB DD 38/2017 + CETESB DD 125/2021' as const;

export const GAC_STAGES = ['AP', 'IC', 'ID', 'AR', 'PI', 'ME'] as const;

export type GacStage = (typeof GAC_STAGES)[number];

export type GacTransitionTarget = GacStage | 'AR_REABILITADA' | 'AN_ENCERRADA';

export const GAC_LEGAL_STATUSES = [
  'AN',
  'AS',
  'ACI',
  'ACRi',
  'ACRu',
  'ACRe',
  'AME',
  'AR_REABILITADA',
] as const;

export type GacLegalStatus = (typeof GAC_LEGAL_STATUSES)[number];

export type GacLandUse = 'industrial' | 'residential' | 'agricultural' | 'commercial';

export type GacPlumeTrend = 'decreasing' | 'stable' | 'increasing' | 'insufficient_data';

export const GAC_CHEMICAL_CLASS_IDS = [
  'BTEX',
  'PAH',
  'ChlorinatedSolvents',
  'HeavyMetals',
  'TPH',
  'PFAS',
] as const;

export type GacChemicalClassId = (typeof GAC_CHEMICAL_CLASS_IDS)[number];

export type GacPhaseBehavior =
  | 'LNAPL'
  | 'DNAPL'
  | 'LNAPL_OR_DNAPL_TAR'
  | 'NON_NAPL_INORGANIC'
  | 'NON_NAPL_SURFACTANT';

export type GacQualitativeLevel = 'none' | 'low' | 'moderate' | 'high' | 'very_high';

export type GacPersistenceLevel = 'low' | 'moderate' | 'high' | 'very_high' | 'permanent';

export type GacDensityRelation = 'lighter' | 'denser' | 'variable' | 'not_applicable';

export type GacExposurePathwayId =
  | 'vapor_intrusion_indoor'
  | 'vapor_inhalation_outdoor'
  | 'groundwater_ingestion'
  | 'dermal_contact_groundwater'
  | 'soil_ingestion'
  | 'dermal_contact_soil'
  | 'particulate_inhalation'
  | 'surface_water_ingestion'
  | 'biota_food_chain_ingestion';

export interface GacChemicalClassMetadata {
  readonly classId: GacChemicalClassId;
  readonly displayName: string;
  readonly chemicalGroupPtBr: string;
  readonly phaseBehavior: GacPhaseBehavior;
  readonly densityRelativeToWater: GacDensityRelation;
  readonly aqueousMobility: GacQualitativeLevel;
  readonly volatility: GacQualitativeLevel;
  readonly sorptionTendency: GacQualitativeLevel;
  readonly persistence: GacPersistenceLevel;
  readonly mobilityNotes: string;
  readonly volatilityNotes: string;
  readonly representativeSubstances: readonly string[];
  readonly primaryExposurePathways: readonly GacExposurePathwayId[];
  readonly priorityInvestigationFocus: readonly string[];
  readonly typicalRemediationTechnologies: readonly string[];
}

function freezeChemicalMetadata(
  meta: GacChemicalClassMetadata,
): GacChemicalClassMetadata {
  return Object.freeze({
    ...meta,
    representativeSubstances: Object.freeze([...meta.representativeSubstances]),
    primaryExposurePathways: Object.freeze([...meta.primaryExposurePathways]),
    priorityInvestigationFocus: Object.freeze([...meta.priorityInvestigationFocus]),
    typicalRemediationTechnologies: Object.freeze([...meta.typicalRemediationTechnologies]),
  });
}

export const GAC_CHEMICAL_CLASS_CATALOG: Readonly<
  Record<GacChemicalClassId, GacChemicalClassMetadata>
> = Object.freeze({
  BTEX: freezeChemicalMetadata({
    classId: 'BTEX',
    displayName: 'BTEX (Monoaromáticos de Combustíveis)',
    chemicalGroupPtBr:
      'Hidrocarbonetos monoaromáticos leves (Benzeno, Tolueno, Etilbenzeno, Xilenos)',
    phaseBehavior: 'LNAPL',
    densityRelativeToWater: 'lighter',
    aqueousMobility: 'high',
    volatility: 'high',
    sorptionTendency: 'low',
    persistence: 'moderate',
    mobilityNotes:
      'Alta solubilidade relativa (especialmente benzeno) e baixo Koc geram plumas dissolvidas rápidas a jusante da fonte LNAPL.',
    volatilityNotes:
      'Pressão de vapor e constante de Henry elevadas favorecem migração gasosa pela zona vadosa e intrusão de vapores em edificações.',
    representativeSubstances: ['benzene', 'toluene', 'ethylbenzene', 'xylenes'],
    primaryExposurePathways: [
      'vapor_intrusion_indoor',
      'vapor_inhalation_outdoor',
      'groundwater_ingestion',
      'dermal_contact_soil',
      'soil_ingestion',
    ],
    priorityInvestigationFocus: [
      "Poços com seção filtrante cruzando o nível d'água para detectar fase livre LNAPL e variação sazonal da franja capilar.",
      'Amostragem de gases do solo (soil gas / sub-slab) sob edificações próximas para avaliar intrusão de vapores.',
      'Delimitação horizontal da pluma dissolvida de benzeno até concentrações abaixo do VI.',
    ],
    typicalRemediationTechnologies: [
      'SVE (Extração de Vapores do Solo)',
      'Air Sparging / Biosparging',
      'MPE (Extração Multifásica)',
      'Biorremediação Estimulada',
      'ISCO (Oxidação Química In Situ)',
    ],
  }),
  PAH: freezeChemicalMetadata({
    classId: 'PAH',
    displayName: 'PAH (Hidrocarbonetos Policíclicos Aromáticos)',
    chemicalGroupPtBr:
      'Hidrocarbonetos policíclicos aromáticos leves e pesados (Naftaleno a Benzo(a)pireno)',
    phaseBehavior: 'LNAPL_OR_DNAPL_TAR',
    densityRelativeToWater: 'variable',
    aqueousMobility: 'low',
    volatility: 'low',
    sorptionTendency: 'very_high',
    persistence: 'high',
    mobilityNotes:
      'PAHs de 4 a 6 anéis (ex.: benzo(a)pireno) têm altíssimo Koc e permanecem fortemente sorvidos ao solo; frações de 2 anéis (naftaleno) exibem mobilidade moderada.',
    volatilityNotes:
      'Baixa volatilidade geral para PAHs pesados; exceção para frações leves semivoláteis (naftaleno, acenafteno) que exigem avaliação de vapores.',
    representativeSubstances: [
      'benzo_a_pyrene',
      'naphthalene',
      'phenanthrene',
      'pyrene',
      'chrysene',
      'benzo_a_anthracene',
    ],
    primaryExposurePathways: [
      'soil_ingestion',
      'dermal_contact_soil',
      'particulate_inhalation',
      'groundwater_ingestion',
      'vapor_inhalation_outdoor',
    ],
    priorityInvestigationFocus: [
      'Amostragem de solo superficial e subsuperficial (0 a 2 m) com foco em contato direto e ingestão acidental.',
      'Investigação de alcatrão, creosoto ou borras oleosas pesadas com potencial de migração vertical lenta.',
      'Avaliação de poeira/particulado inalável em áreas sem pavimentação e gases do solo quando naftaleno estiver presente.',
    ],
    typicalRemediationTechnologies: [
      'Escavação e Destinação / Coprocessamento',
      'Dessorção Térmica',
      'ISCO com Persulfato Ativado',
      'Lavagem de Solo',
      'Isolamento / Capeamento de Engenharia',
    ],
  }),
  ChlorinatedSolvents: freezeChemicalMetadata({
    classId: 'ChlorinatedSolvents',
    displayName: 'Solventes Clorados (Organoclorados Alifáticos)',
    chemicalGroupPtBr:
      'Etenos e etanos clorados (PCE, TCE, cis-1,2-DCE, Cloreto de Vinila, TCA)',
    phaseBehavior: 'DNAPL',
    densityRelativeToWater: 'denser',
    aqueousMobility: 'high',
    volatility: 'very_high',
    sorptionTendency: 'low',
    persistence: 'very_high',
    mobilityNotes:
      'Fase livre DNAPL migra verticalmente abaixo do lençol freático até camadas menos permeáveis; descloração redutiva gera metabólitos ainda mais móveis (cis-DCE e cloreto de vinila).',
    volatilityNotes:
      'Volatilidade muito elevada (alta pressão de vapor e constante de Henry) torna a intrusão de vapores em ambientes fechados a via crítica em muitos sítios.',
    representativeSubstances: [
      'tetrachloroethene',
      'trichloroethene',
      'cis_1_2_dichloroethene',
      'vinyl_chloride',
      '1_1_1_trichloroethane',
      'chloroform',
    ],
    primaryExposurePathways: [
      'vapor_intrusion_indoor',
      'groundwater_ingestion',
      'vapor_inhalation_outdoor',
      'dermal_contact_groundwater',
    ],
    priorityInvestigationFocus: [
      'Investigação vertical multinível (poços profundos até o topo do aquitardo) sem perfurar camadas confinantes sem isolamento telescópico.',
      'Monitoramento completo da cadeia de descloração sequencial (PCE -> TCE -> cis-1,2-DCE -> Cloreto de Vinila -> Eteno).',
      'Amostragem prioritária de gases do solo sub-slab e ar interno em edificações sobre ou próximas à pluma.',
    ],
    typicalRemediationTechnologies: [
      'Descloração Redutiva Estimulada (ERD)',
      'ISCR (Redução Química In Situ / Ferro Zero-Valente ZVI)',
      'Remediação Térmica In Situ (ERH / SEE)',
      'Barreira Reativa Permeável (PRB)',
      'Sistema de Despressurização Sub-Laje (SSDS)',
    ],
  }),
  HeavyMetals: freezeChemicalMetadata({
    classId: 'HeavyMetals',
    displayName: 'Metais e Metaloides',
    chemicalGroupPtBr:
      'Elementos inorgânicos potencialmente tóxicos (Chumbo, Arsênio, Cromo VI, Mercúrio, Cádmio, Níquel)',
    phaseBehavior: 'NON_NAPL_INORGANIC',
    densityRelativeToWater: 'not_applicable',
    aqueousMobility: 'moderate',
    volatility: 'none',
    sorptionTendency: 'high',
    persistence: 'permanent',
    mobilityNotes:
      'Mobilidade controlada por pH, potencial redox (Eh) e especiação química: Cr(VI) e As são altamente móveis em água subterrânea, enquanto Pb sorve fortemente em solos neutros/alcalinos.',
    volatilityNotes:
      'Não voláteis sob condições ambientais usuais, exceto mercúrio metálico elementar (Hg0), que pode emitir vapor em fontes concentradas.',
    representativeSubstances: [
      'lead',
      'arsenic',
      'chromium_vi',
      'mercury',
      'cadmium',
      'nickel',
    ],
    primaryExposurePathways: [
      'soil_ingestion',
      'particulate_inhalation',
      'groundwater_ingestion',
      'dermal_contact_soil',
    ],
    priorityInvestigationFocus: [
      'Especiação química (ex.: Cr(VI) vs Cromo Total; As(III)/As(V)) acompanhada de medições de pH, Eh e oxigênio dissolvido.',
      'Comparação com Valores de Referência de Qualidade (VRQ) e background geoquímico local.',
      'Avaliação de solo superficial, material particulado inalável e lixiviação para o aquífero raso.',
    ],
    typicalRemediationTechnologies: [
      'Estabilização / Solidificação Química',
      'Redução Geoquímica In Situ (ex.: Cr(VI) para Cr(III))',
      'Barreira Reativa Permeável (ZVI / Materiais Sorventes)',
      'Escavação e Disposição Controlada',
      'Pump & Treat com Precipitação / Troca Iônica',
    ],
  }),
  TPH: freezeChemicalMetadata({
    classId: 'TPH',
    displayName: 'TPH (Hidrocarbonetos Totais de Petróleo)',
    chemicalGroupPtBr:
      'Misturas de hidrocarbonetos alifáticos e aromáticos por faixa de carbono (GRO C6-C10, DRO C10-C28, ORO C28-C40)',
    phaseBehavior: 'LNAPL',
    densityRelativeToWater: 'lighter',
    aqueousMobility: 'moderate',
    volatility: 'moderate',
    sorptionTendency: 'high',
    persistence: 'moderate',
    mobilityNotes:
      'Frações leves (GRO) apresentam maior solubilidade e migração dissolvida; frações pesadas (ORO) permanecem retidas próximas à zona fonte e franja capilar.',
    volatilityNotes:
      'Volatilidade alta na fração leve (C6-C12) e baixa a nula em frações pesadas (>C20); biodegradação anaeróbia pode gerar metano com risco de explosividade.',
    representativeSubstances: [
      'tph_gro_c6_c10',
      'tph_dro_c10_c28',
      'tph_oro_c28_c40',
      'tph_total',
    ],
    primaryExposurePathways: [
      'vapor_intrusion_indoor',
      'dermal_contact_soil',
      'soil_ingestion',
      'groundwater_ingestion',
      'vapor_inhalation_outdoor',
    ],
    priorityInvestigationFocus: [
      'Fracionamento analítico por faixas de carbono (alifáticos e aromáticos) para avaliação de risco quantitativa.',
      'Medição de espessura aparente, transmissividade e mobilidade de LNAPL na franja capilar.',
      'Monitoramento de gases do solo (COV e metano) em zonas vadosas confinadas sob edificações ou galerias.',
    ],
    typicalRemediationTechnologies: [
      'MPE (Extração Multifásica)',
      'Recuperação de Fase Livre (Skimming / Bombeamento Seletivo)',
      'Bioventing / Biosparging',
      'Escavação e Tratamento Ex Situ',
      'Atenuação Natural Monitorada (MNA)',
    ],
  }),
  PFAS: freezeChemicalMetadata({
    classId: 'PFAS',
    displayName: 'PFAS (Substâncias Per- e Polifluoroalquiladas)',
    chemicalGroupPtBr:
      'Compostos fluorados surfactantes altamente persistentes (PFOA, PFOS, PFHxS, PFBS, GenX)',
    phaseBehavior: 'NON_NAPL_SURFACTANT',
    densityRelativeToWater: 'not_applicable',
    aqueousMobility: 'very_high',
    volatility: 'low',
    sorptionTendency: 'moderate',
    persistence: 'permanent',
    mobilityNotes:
      'Plumas dissolvidas extremamente extensas em água subterrânea e retenção prolongada na interface ar-água da zona vadosa atuando como fonte secundária.',
    volatilityNotes:
      'Ácidos perfluoroalquilados aniônicos (PFOA/PFOS) possuem volatilidade desprezível; precursores neutros (fluorotelômeros) podem volatilizar localmente.',
    representativeSubstances: ['pfoa', 'pfos', 'pfhxs', 'pfbs', 'hfpo_da_genx'],
    primaryExposurePathways: [
      'groundwater_ingestion',
      'surface_water_ingestion',
      'biota_food_chain_ingestion',
      'soil_ingestion',
    ],
    priorityInvestigationFocus: [
      'Protocolo estrito livre de PFAS na amostragem (sem PTFE/Teflon, frascos HDPE, brancos de equipamento e campo).',
      'Delimitação hidrogeológica de longo alcance e rastreio de captações de água e corpos hídricos receptores.',
      'Limites de quantificação em escala ng/L e avaliação de retenção na zona vadosa e precursores oxidáveis.',
    ],
    typicalRemediationTechnologies: [
      'Pump & Treat com Carvão Ativado Granular (CAG) ou Resina de Troca Iônica',
      'Fracionamento por Espuma (Foam Fractionation)',
      'Membranas de Alta Rejeição (Osmose Reversa / Nanofiltração)',
      'Destruição Ex Situ (Oxidação Supercrítica / Plasma / Destruição Térmica Controlada)',
    ],
  }),
});

const SUBSTANCE_TO_CLASS_MAP: ReadonlyMap<string, GacChemicalClassId> = new Map<
  string,
  GacChemicalClassId
>([
  ['benzene', 'BTEX'],
  ['toluene', 'BTEX'],
  ['ethylbenzene', 'BTEX'],
  ['xylenes', 'BTEX'],
  ['xylene', 'BTEX'],
  ['m_p_xylene', 'BTEX'],
  ['o_xylene', 'BTEX'],
  ['benzo_a_pyrene', 'PAH'],
  ['naphthalene', 'PAH'],
  ['phenanthrene', 'PAH'],
  ['pyrene', 'PAH'],
  ['chrysene', 'PAH'],
  ['benzo_a_anthracene', 'PAH'],
  ['fluoranthene', 'PAH'],
  ['anthracene', 'PAH'],
  ['trichloroethene', 'ChlorinatedSolvents'],
  ['tetrachloroethene', 'ChlorinatedSolvents'],
  ['tce', 'ChlorinatedSolvents'],
  ['pce', 'ChlorinatedSolvents'],
  ['cis_1_2_dichloroethene', 'ChlorinatedSolvents'],
  ['trans_1_2_dichloroethene', 'ChlorinatedSolvents'],
  ['vinyl_chloride', 'ChlorinatedSolvents'],
  ['1_1_1_trichloroethane', 'ChlorinatedSolvents'],
  ['chloroform', 'ChlorinatedSolvents'],
  ['dichloromethane', 'ChlorinatedSolvents'],
  ['carbon_tetrachloride', 'ChlorinatedSolvents'],
  ['lead', 'HeavyMetals'],
  ['arsenic', 'HeavyMetals'],
  ['chromium_vi', 'HeavyMetals'],
  ['chromium', 'HeavyMetals'],
  ['mercury', 'HeavyMetals'],
  ['cadmium', 'HeavyMetals'],
  ['nickel', 'HeavyMetals'],
  ['zinc', 'HeavyMetals'],
  ['copper', 'HeavyMetals'],
  ['barium', 'HeavyMetals'],
  ['tph_gro_c6_c10', 'TPH'],
  ['tph_dro_c10_c28', 'TPH'],
  ['tph_oro_c28_c40', 'TPH'],
  ['tph_total', 'TPH'],
  ['tph', 'TPH'],
  ['pfoa', 'PFAS'],
  ['pfos', 'PFAS'],
  ['pfhxs', 'PFAS'],
  ['pfbs', 'PFAS'],
  ['pfna', 'PFAS'],
  ['hfpo_da_genx', 'PFAS'],
]);

export interface ExposurePathwayContext {
  readonly landUse?: GacLandUse;
  readonly groundwaterDepthM?: number;
  readonly buildingAbovePlume?: boolean;
}

export interface ExposurePathwayGuidanceReport {
  readonly evaluatedClasses: readonly GacChemicalClassId[];
  readonly prioritizedPathways: readonly GacExposurePathwayId[];
  readonly vaporIntrusionAssessmentRequired: boolean;
  readonly dnaplVerticalProtocolRequired: boolean;
  readonly lnaplCapillaryFringeCheckRequired: boolean;
  readonly pfasCleanSamplingProtocolRequired: boolean;
  readonly metalSpeciationCheckRequired: boolean;
  readonly recommendedFieldActions: readonly string[];
}

export interface GacPolicyOptions {
  readonly maxLogicalShadowRatioPct: number;
  readonly minConsecutiveSemiannualCampaigns: number;
  readonly minSemiannualIntervalDays: number;
  readonly maxAcceptableCarcinogenicRisk: number;
  readonly maxAcceptableHazardIndex: number;
  readonly standardStageDeadlineDays: number;
  readonly emergencyNotificationDeadlineDays: number;
}

export const DEFAULT_GAC_POLICY = Object.freeze({
  maxLogicalShadowRatioPct: 5,
  minConsecutiveSemiannualCampaigns: 2,
  minSemiannualIntervalDays: 150,
  maxAcceptableCarcinogenicRisk: 1e-5,
  maxAcceptableHazardIndex: 1.0,
  standardStageDeadlineDays: 180,
  emergencyNotificationDeadlineDays: 5,
} as const);

export interface GacDeliverableItem {
  readonly code: string;
  readonly title: string;
  readonly normativeBasis: string;
  readonly mandatory: boolean;
}

export interface GacStageDefinition {
  readonly stage: GacStage;
  readonly orderIndex: number;
  readonly title: string;
  readonly normativeBasis: string;
  readonly objective: string;
  readonly possibleLegalStatuses: readonly GacLegalStatus[];
  readonly defaultDeadlineDays: number;
  readonly mandatoryDeliverables: readonly GacDeliverableItem[];
}

function freezeStageDefinition(def: GacStageDefinition): GacStageDefinition {
  return Object.freeze({
    ...def,
    possibleLegalStatuses: Object.freeze([...def.possibleLegalStatuses]),
    mandatoryDeliverables: Object.freeze(
      def.mandatoryDeliverables.map((item) => Object.freeze({ ...item })),
    ),
  });
}

export const GAC_STAGE_DEFINITIONS: Readonly<Record<GacStage, GacStageDefinition>> =
  Object.freeze({
    AP: freezeStageDefinition({
      stage: 'AP',
      orderIndex: 0,
      title: 'Avaliação Preliminar',
      normativeBasis: 'CONAMA 420/2009 Art. 24; CETESB DD 38/2017 Seção 4',
      objective:
        'Levantar histórico de uso e ocupação, identificar fontes potenciais/suspeitas e classificar a área como AS ou AN.',
      possibleLegalStatuses: ['AS', 'AN'],
      defaultDeadlineDays: 180,
      mandatoryDeliverables: [
        {
          code: 'DEL_AP_REPORT',
          title:
            'Relatório de Avaliação Preliminar (AP) com levantamento histórico e inspeção de campo',
          normativeBasis: 'CETESB DD 38/2017',
          mandatory: true,
        },
        {
          code: 'DEL_AP_MCI',
          title: 'Modelo Conceitual Inicial (MCI) e mapa de áreas fontes potenciais',
          normativeBasis: 'CONAMA 420/2009; CETESB DD 38/2017',
          mandatory: true,
        },
        {
          code: 'DEL_ART_RT',
          title: 'Anotação de Responsabilidade Técnica (ART/RRT/CRT) do responsável técnico',
          normativeBasis: 'CETESB DD 38/2017',
          mandatory: true,
        },
      ],
    }),
    IC: freezeStageDefinition({
      stage: 'IC',
      orderIndex: 1,
      title: 'Investigação Confirmatória',
      normativeBasis: 'CONAMA 420/2009 Art. 25; CETESB DD 38/2017 Seção 5; DD 125/2021',
      objective:
        'Confirmar ou descartar a existência de contaminação acima dos Valores de Intervenção (VI) ou fase livre.',
      possibleLegalStatuses: ['ACI', 'AN'],
      defaultDeadlineDays: 180,
      mandatoryDeliverables: [
        {
          code: 'DEL_IC_REPORT',
          title:
            'Relatório de Investigação Confirmatória (IC) com comparação aos Valores Orientadores',
          normativeBasis: 'CONAMA 420/2009; CETESB DD 125/2021',
          mandatory: true,
        },
        {
          code: 'DEL_IC_LAB_ISO17025',
          title:
            'Laudos analíticos de laboratório acreditado ABNT NBR ISO/IEC 17025 e cadeia de custódia',
          normativeBasis: 'CETESB DD 38/2017',
          mandatory: true,
        },
        {
          code: 'DEL_ART_RT',
          title: 'Anotação de Responsabilidade Técnica (ART/RRT/CRT) do responsável técnico',
          normativeBasis: 'CETESB DD 38/2017',
          mandatory: true,
        },
      ],
    }),
    ID: freezeStageDefinition({
      stage: 'ID',
      orderIndex: 2,
      title: 'Investigação Detalhada',
      normativeBasis: 'CONAMA 420/2009 Art. 26; CETESB DD 38/2017 Seção 6',
      objective:
        'Delimitar tridimensionalmente (horizontal e vertical) as plumas sem Zona de Sombra Lógica aberta e consolidar o MCS hidrogeológico.',
      possibleLegalStatuses: ['ACI'],
      defaultDeadlineDays: 180,
      mandatoryDeliverables: [
        {
          code: 'DEL_ID_REPORT',
          title:
            'Relatório de Investigação Detalhada (ID) com delimitação 3D horizontal e vertical da pluma',
          normativeBasis: 'CETESB DD 38/2017 Seção 6',
          mandatory: true,
        },
        {
          code: 'DEL_ID_MCS_3D',
          title:
            'Modelo Conceitual do Sítio (MCS) atualizado com caracterização hidrogeológica e estimativa de massa',
          normativeBasis: 'CONAMA 420/2009; CETESB DD 38/2017',
          mandatory: true,
        },
        {
          code: 'DEL_ID_SHADOW_AUDIT',
          title:
            'Auditoria de cobertura espacial comprovando Zona de Sombra Lógica dentro da tolerância',
          normativeBasis: 'CETESB DD 38/2017; Governança Espacial GAC',
          mandatory: true,
        },
        {
          code: 'DEL_ART_RT',
          title: 'Anotação de Responsabilidade Técnica (ART/RRT/CRT) do responsável técnico',
          normativeBasis: 'CETESB DD 38/2017',
          mandatory: true,
        },
      ],
    }),
    AR: freezeStageDefinition({
      stage: 'AR',
      orderIndex: 3,
      title: 'Avaliação de Risco à Saúde Humana',
      normativeBasis: 'CONAMA 420/2009 Art. 27; CETESB DD 38/2017 Seção 7',
      objective:
        'Quantificar risco carcinogênico e não carcinogênico, definir CMAs e classificar como ACRi ou ACRu.',
      possibleLegalStatuses: ['ACRi', 'ACRu'],
      defaultDeadlineDays: 180,
      mandatoryDeliverables: [
        {
          code: 'DEL_AR_REPORT',
          title:
            'Relatório de Avaliação de Risco à Saúde Humana (AR) por vias de exposição e receptores',
          normativeBasis: 'CETESB DD 38/2017 Seção 7',
          mandatory: true,
        },
        {
          code: 'DEL_AR_CMAS',
          title:
            'Memória de cálculo das Concentrações Máximas Aceitáveis (CMAs) para o uso declarado',
          normativeBasis: 'CONAMA 420/2009; CETESB DD 38/2017',
          mandatory: true,
        },
        {
          code: 'DEL_ART_RT',
          title: 'Anotação de Responsabilidade Técnica (ART/RRT/CRT) do responsável técnico',
          normativeBasis: 'CETESB DD 38/2017',
          mandatory: true,
        },
      ],
    }),
    PI: freezeStageDefinition({
      stage: 'PI',
      orderIndex: 4,
      title: 'Plano de Intervenção e Remediação',
      normativeBasis: 'CONAMA 420/2009 Art. 28-30; CETESB DD 38/2017 Seção 8',
      objective:
        'Implantar medidas de remediação, engenharia e controle institucional até atingir as metas (CMAs) e eliminar fase livre.',
      possibleLegalStatuses: ['ACRe', 'ACRi'],
      defaultDeadlineDays: 180,
      mandatoryDeliverables: [
        {
          code: 'DEL_PI_PLAN',
          title: 'Plano de Intervenção (PI) com projeto de remediação e cronograma de metas',
          normativeBasis: 'CETESB DD 38/2017 Seção 8',
          mandatory: true,
        },
        {
          code: 'DEL_PI_PROGRESS',
          title: 'Relatórios semestrais de acompanhamento da operação e eficácia da remediação',
          normativeBasis: 'CETESB DD 38/2017',
          mandatory: true,
        },
        {
          code: 'DEL_PI_CONTROLS',
          title:
            'Comprovação de medidas de controle institucional e de engenharia (quando aplicável)',
          normativeBasis: 'CONAMA 420/2009; CETESB DD 38/2017',
          mandatory: true,
        },
        {
          code: 'DEL_ART_RT',
          title: 'Anotação de Responsabilidade Técnica (ART/RRT/CRT) do responsável técnico',
          normativeBasis: 'CETESB DD 38/2017',
          mandatory: true,
        },
      ],
    }),
    ME: freezeStageDefinition({
      stage: 'ME',
      orderIndex: 5,
      title: 'Monitoramento para Encerramento',
      normativeBasis: 'CONAMA 420/2009 Art. 31-35; CETESB DD 38/2017 Seção 9',
      objective:
        'Comprovar manutenção das concentrações abaixo das metas por campanhas semestrais consecutivas sem rebote até emissão de AR_REABILITADA.',
      possibleLegalStatuses: ['AME', 'AR_REABILITADA'],
      defaultDeadlineDays: 180,
      mandatoryDeliverables: [
        {
          code: 'DEL_ME_REPORTS',
          title:
            'Relatórios Semestrais de Monitoramento para Encerramento (mínimo 2 campanhas consecutivas conformes)',
          normativeBasis: 'CETESB DD 38/2017 Seção 9',
          mandatory: true,
        },
        {
          code: 'DEL_ME_TREND',
          title: 'Análise de estabilidade/retração da pluma e ausência de rebote pós-desligamento',
          normativeBasis: 'CETESB DD 38/2017',
          mandatory: true,
        },
        {
          code: 'DEL_ME_TERMO_REABILITACAO',
          title:
            'Requerimento de Termo de Reabilitação para o Uso Declarado e averbação de restrições (se aplicável)',
          normativeBasis: 'CONAMA 420/2009 Art. 35; CETESB DD 38/2017',
          mandatory: true,
        },
        {
          code: 'DEL_ART_RT',
          title: 'Anotação de Responsabilidade Técnica (ART/RRT/CRT) do responsável técnico',
          normativeBasis: 'CETESB DD 38/2017',
          mandatory: true,
        },
      ],
    }),
  });

export const GAC_EVIDENCE_CODES = [
  'EV_ART_TECHNICAL_RESPONSIBILITY',
  'EV_CONCEPTUAL_MODEL_UPDATED',
  'EV_LAB_ACCREDITATION_ISO17025',
  'EV_AP_HISTORICAL_SURVEY',
  'EV_AP_SITE_INSPECTION',
  'EV_AP_SUSPICION_CONFIRMED',
  'EV_AP_NO_SUSPICION_CONFIRMED',
  'EV_IC_SAMPLING_PLAN_EXECUTED',
  'EV_IC_VI_EXCEEDANCE_OR_FREE_PHASE',
  'EV_IC_ALL_SAMPLES_BELOW_VI',
  'EV_ID_HORIZONTAL_PLUME_DELIMITED',
  'EV_ID_VERTICAL_PLUME_DELIMITED',
  'EV_ID_LOGICAL_SHADOW_WITHIN_TOLERANCE',
  'EV_ID_HYDROGEOLOGICAL_CHARACTERIZATION',
  'EV_ID_MASS_ESTIMATION_COMPLETED',
  'EV_AR_EXPOSURE_PATHWAYS_ASSESSED',
  'EV_AR_RISK_QUANTIFICATION_COMPLETED',
  'EV_AR_CMAS_DEFINED',
  'EV_AR_RISK_CONFIRMED_REQUIRES_PI',
  'EV_AR_ACCEPTABLE_RISK_FOR_DECLARED_USE',
  'EV_PI_INTERVENTION_PLAN_APPROVED',
  'EV_PI_REMEDIATION_TARGETS_ACHIEVED',
  'EV_PI_NO_FREE_PHASE_REMAINING',
  'EV_PI_INSTITUTIONAL_CONTROLS_READY',
  'EV_ME_TWO_CONSECUTIVE_SEMIANNUAL_COMPLIANT',
  'EV_ME_PLUME_STABLE_OR_SHRINKING',
  'EV_ME_LOGICAL_SHADOW_WITHIN_TOLERANCE',
  'EV_ME_INSTITUTIONAL_RESTRICTIONS_REGISTERED',
  'EV_ME_CLOSURE_REPORT_SUBMITTED',
  'EV_CONTINGENCY_REBOUND_DETECTED',
  'EV_CONTINGENCY_DELINEATION_GAP_FOUND',
] as const;

export type GacEvidenceCode = (typeof GAC_EVIDENCE_CODES)[number];

export interface GacEvidenceDefinition {
  readonly code: GacEvidenceCode;
  readonly stage: GacStage | 'COMMON';
  readonly label: string;
  readonly normativeBasis: string;
  readonly remediation: string;
}

function freezeEvidenceDefinition(def: GacEvidenceDefinition): GacEvidenceDefinition {
  return Object.freeze({ ...def });
}

export const GAC_EVIDENCE_CATALOG: Readonly<Record<GacEvidenceCode, GacEvidenceDefinition>> =
  Object.freeze({
    EV_ART_TECHNICAL_RESPONSIBILITY: freezeEvidenceDefinition({
      code: 'EV_ART_TECHNICAL_RESPONSIBILITY',
      stage: 'COMMON',
      label: 'ART/RRT/CRT do responsável técnico devidamente recolhida',
      normativeBasis: 'CETESB DD 38/2017',
      remediation: 'Anexe a ART/RRT/CRT assinada cobrindo integralmente a etapa técnica.',
    }),
    EV_CONCEPTUAL_MODEL_UPDATED: freezeEvidenceDefinition({
      code: 'EV_CONCEPTUAL_MODEL_UPDATED',
      stage: 'COMMON',
      label: 'Modelo Conceitual do Sítio (MCS) atualizado para a etapa',
      normativeBasis: 'CONAMA 420/2009; CETESB DD 38/2017',
      remediation:
        'Atualize o Modelo Conceitual (fontes, mecanismos de transporte, vias e receptores) antes da transição.',
    }),
    EV_LAB_ACCREDITATION_ISO17025: freezeEvidenceDefinition({
      code: 'EV_LAB_ACCREDITATION_ISO17025',
      stage: 'COMMON',
      label:
        'Laudos analíticos de laboratório acreditado ABNT NBR ISO/IEC 17025 e cadeia de custódia',
      normativeBasis: 'CETESB DD 38/2017',
      remediation:
        'Apresente laudos acreditados ISO/IEC 17025 com cadeia de custódia e QA/QC válidos.',
    }),
    EV_AP_HISTORICAL_SURVEY: freezeEvidenceDefinition({
      code: 'EV_AP_HISTORICAL_SURVEY',
      stage: 'AP',
      label: 'Levantamento histórico de uso, processos industriais e matérias-primas concluído',
      normativeBasis: 'CETESB DD 38/2017 Seção 4',
      remediation:
        'Complete o levantamento histórico documental, aerofotogramétrico e de processos produtivos.',
    }),
    EV_AP_SITE_INSPECTION: freezeEvidenceDefinition({
      code: 'EV_AP_SITE_INSPECTION',
      stage: 'AP',
      label: 'Inspeção de campo e mapeamento de áreas fonte potenciais concluídos',
      normativeBasis: 'CETESB DD 38/2017 Seção 4',
      remediation:
        'Execute inspeção técnica de campo com registro fotográfico e planta de fontes potenciais.',
    }),
    EV_AP_SUSPICION_CONFIRMED: freezeEvidenceDefinition({
      code: 'EV_AP_SUSPICION_CONFIRMED',
      stage: 'AP',
      label: 'Indícios de contaminação documentados justificando classificação AS e avanço para IC',
      normativeBasis: 'CONAMA 420/2009 Art. 24; CETESB DD 38/2017',
      remediation:
        'Documente formalmente as áreas suspeitas (AS) e o plano amostral direcionado para IC.',
    }),
    EV_AP_NO_SUSPICION_CONFIRMED: freezeEvidenceDefinition({
      code: 'EV_AP_NO_SUSPICION_CONFIRMED',
      stage: 'AP',
      label: 'Ausência fundamentada de indícios de contaminação (classificação AN)',
      normativeBasis: 'CETESB DD 38/2017 Seção 4',
      remediation: 'Comprove ausência de fontes potenciais/indícios na AP antes de encerrar como AN.',
    }),
    EV_IC_SAMPLING_PLAN_EXECUTED: freezeEvidenceDefinition({
      code: 'EV_IC_SAMPLING_PLAN_EXECUTED',
      stage: 'IC',
      label: 'Plano amostral da Investigação Confirmatória executado em solo e água subterrânea',
      normativeBasis: 'CETESB DD 38/2017 Seção 5',
      remediation:
        'Execute todas as sondagens e poços previstos no plano da IC com amostragem válida.',
    }),
    EV_IC_VI_EXCEEDANCE_OR_FREE_PHASE: freezeEvidenceDefinition({
      code: 'EV_IC_VI_EXCEEDANCE_OR_FREE_PHASE',
      stage: 'IC',
      label: 'Excedência acima do Valor de Intervenção (VI) ou presença de fase livre comprovada (ACI)',
      normativeBasis: 'CONAMA 420/2009; CETESB DD 125/2021',
      remediation:
        'Registre os resultados analíticos acima do VI ou ocorrência de fase livre que fundamentam ACI -> ID.',
    }),
    EV_IC_ALL_SAMPLES_BELOW_VI: freezeEvidenceDefinition({
      code: 'EV_IC_ALL_SAMPLES_BELOW_VI',
      stage: 'IC',
      label: 'Todas as amostras abaixo do VI (CONAMA 420 / CETESB DD 125/2021) e ausência de fase livre',
      normativeBasis: 'CONAMA 420/2009; CETESB DD 38/2017',
      remediation:
        'Comprove que nenhum analito excedeu o VI e que não há fase livre antes do encerramento em IC.',
    }),
    EV_ID_HORIZONTAL_PLUME_DELIMITED: freezeEvidenceDefinition({
      code: 'EV_ID_HORIZONTAL_PLUME_DELIMITED',
      stage: 'ID',
      label: 'Delimitação horizontal completa da pluma em solo e água subterrânea',
      normativeBasis: 'CETESB DD 38/2017 Seção 6',
      remediation:
        'Instale pontos adicionais a jusante e lateralmente até fechar o contorno horizontal abaixo do VI.',
    }),
    EV_ID_VERTICAL_PLUME_DELIMITED: freezeEvidenceDefinition({
      code: 'EV_ID_VERTICAL_PLUME_DELIMITED',
      stage: 'ID',
      label: 'Delimitação vertical completa da pluma em profundidade/estratigrafia',
      normativeBasis: 'CETESB DD 38/2017 Seção 6',
      remediation:
        'Execute sondagens/poços multinível até comprovar o fechamento vertical da pluma em profundidade.',
    }),
    EV_ID_LOGICAL_SHADOW_WITHIN_TOLERANCE: freezeEvidenceDefinition({
      code: 'EV_ID_LOGICAL_SHADOW_WITHIN_TOLERANCE',
      stage: 'ID',
      label: 'Zona de Sombra Lógica dentro da tolerância espacial (sem lacunas abertas na pluma 3D)',
      normativeBasis: 'CETESB DD 38/2017 Seção 6; Invariante INV-KRIG-006',
      remediation:
        'Adense a malha amostral nas células em Zona de Sombra Lógica até reduzir a razão abaixo da tolerância.',
    }),
    EV_ID_HYDROGEOLOGICAL_CHARACTERIZATION: freezeEvidenceDefinition({
      code: 'EV_ID_HYDROGEOLOGICAL_CHARACTERIZATION',
      stage: 'ID',
      label: 'Caracterização hidrogeológica completa (direção de fluxo, gradiente, condutividade K)',
      normativeBasis: 'CETESB DD 38/2017 Seção 6',
      remediation:
        'Conclua ensaios hidráulicos (slug/bombeamento) e mapa potenciométrico do aquífero.',
    }),
    EV_ID_MASS_ESTIMATION_COMPLETED: freezeEvidenceDefinition({
      code: 'EV_ID_MASS_ESTIMATION_COMPLETED',
      stage: 'ID',
      label: 'Estimativa de massa de contaminantes em todas as fases (dissolvida, sorvida, retida/livre)',
      normativeBasis: 'CETESB DD 38/2017 Seção 6',
      remediation:
        'Calcule e documente a estimativa de massa total por compartimento no relatório de ID.',
    }),
    EV_AR_EXPOSURE_PATHWAYS_ASSESSED: freezeEvidenceDefinition({
      code: 'EV_AR_EXPOSURE_PATHWAYS_ASSESSED',
      stage: 'AR',
      label: 'Vias de exposição e receptores humanos atuais e futuros avaliados',
      normativeBasis: 'CETESB DD 38/2017 Seção 7',
      remediation:
        'Avalie todas as vias aplicáveis (ingestão, contato dérmico, inalação de vapores/particulados) conforme as classes químicas.',
    }),
    EV_AR_RISK_QUANTIFICATION_COMPLETED: freezeEvidenceDefinition({
      code: 'EV_AR_RISK_QUANTIFICATION_COMPLETED',
      stage: 'AR',
      label: 'Quantificação de risco carcinogênico (<= 1e-5) e quociente de perigo (<= 1,0) concluída',
      normativeBasis: 'CONAMA 420/2009; CETESB DD 38/2017 Seção 7',
      remediation:
        'Finalize as planilhas de cálculo de risco à saúde humana para todas as substâncias de interesse.',
    }),
    EV_AR_CMAS_DEFINED: freezeEvidenceDefinition({
      code: 'EV_AR_CMAS_DEFINED',
      stage: 'AR',
      label: 'Concentrações Máximas Aceitáveis (CMAs / metas de remediação) calculadas',
      normativeBasis: 'CETESB DD 38/2017 Seção 7',
      remediation:
        'Calcule e documente as CMAs para cada compartimento e substância de interesse.',
    }),
    EV_AR_RISK_CONFIRMED_REQUIRES_PI: freezeEvidenceDefinition({
      code: 'EV_AR_RISK_CONFIRMED_REQUIRES_PI',
      stage: 'AR',
      label: 'Risco acima dos limites aceitáveis confirmado (ACRi), exigindo Plano de Intervenção',
      normativeBasis: 'CETESB DD 38/2017 Seção 7',
      remediation:
        'Documente as vias com risco acima do aceitável (ACRi) que justificam o Plano de Intervenção.',
    }),
    EV_AR_ACCEPTABLE_RISK_FOR_DECLARED_USE: freezeEvidenceDefinition({
      code: 'EV_AR_ACCEPTABLE_RISK_FOR_DECLARED_USE',
      stage: 'AR',
      label: 'Risco aceitável comprovado para o uso declarado (ACRu), dispensando remediação ativa',
      normativeBasis: 'CETESB DD 38/2017 Seção 7',
      remediation:
        'Comprove que risco carcinogênico <= 1e-5, quociente de perigo <= 1,0 e ausência de fase livre/CMA excedida para dispensar PI.',
    }),
    EV_PI_INTERVENTION_PLAN_APPROVED: freezeEvidenceDefinition({
      code: 'EV_PI_INTERVENTION_PLAN_APPROVED',
      stage: 'PI',
      label: 'Plano de Intervenção e Remediação aprovado/protocolado junto ao órgão ambiental',
      normativeBasis: 'CETESB DD 38/2017 Seção 8',
      remediation:
        'Protocole e obtenha concordância técnica do Plano de Intervenção antes do encerramento da remediação.',
    }),
    EV_PI_REMEDIATION_TARGETS_ACHIEVED: freezeEvidenceDefinition({
      code: 'EV_PI_REMEDIATION_TARGETS_ACHIEVED',
      stage: 'PI',
      label: 'Metas de remediação (CMAs / VI) atingidas e comprovadas analiticamente',
      normativeBasis: 'CETESB DD 38/2017 Seção 8',
      remediation:
        'Prossiga com a remediação até comprovar todas as concentrações abaixo das metas (CMAs).',
    }),
    EV_PI_NO_FREE_PHASE_REMAINING: freezeEvidenceDefinition({
      code: 'EV_PI_NO_FREE_PHASE_REMAINING',
      stage: 'PI',
      label: 'Ausência de fase livre (LNAPL/DNAPL) comprovada após intervenção',
      normativeBasis: 'CETESB DD 38/2017 Seção 8',
      remediation:
        'Remova integralmente a fase livre recuperável antes de transitar para Monitoramento para Encerramento.',
    }),
    EV_PI_INSTITUTIONAL_CONTROLS_READY: freezeEvidenceDefinition({
      code: 'EV_PI_INSTITUTIONAL_CONTROLS_READY',
      stage: 'PI',
      label: 'Medidas de controle institucional e de engenharia implantadas ou formalmente dispensadas',
      normativeBasis: 'CONAMA 420/2009 Art. 30; CETESB DD 38/2017',
      remediation:
        'Implante e comprove as medidas de controle institucional/engenharia previstas no PI.',
    }),
    EV_ME_TWO_CONSECUTIVE_SEMIANNUAL_COMPLIANT: freezeEvidenceDefinition({
      code: 'EV_ME_TWO_CONSECUTIVE_SEMIANNUAL_COMPLIANT',
      stage: 'ME',
      label: 'Mínimo de 2 campanhas semestrais consecutivas abaixo das metas de remediação',
      normativeBasis: 'CETESB DD 38/2017 Seção 9',
      remediation:
        'Realize ao menos 2 campanhas semestrais consecutivas com todos os pontos abaixo das metas antes do encerramento.',
    }),
    EV_ME_PLUME_STABLE_OR_SHRINKING: freezeEvidenceDefinition({
      code: 'EV_ME_PLUME_STABLE_OR_SHRINKING',
      stage: 'ME',
      label: 'Estabilidade ou retração da pluma comprovada (sem tendência crescente ou rebote)',
      normativeBasis: 'CETESB DD 38/2017 Seção 9',
      remediation:
        'Demonstre estabilidade ou redução de concentrações (ex.: teste de Mann-Kendall sem tendência crescente).',
    }),
    EV_ME_LOGICAL_SHADOW_WITHIN_TOLERANCE: freezeEvidenceDefinition({
      code: 'EV_ME_LOGICAL_SHADOW_WITHIN_TOLERANCE',
      stage: 'ME',
      label: 'Zona de Sombra Lógica dentro da tolerância na rede de monitoramento para encerramento',
      normativeBasis: 'CETESB DD 38/2017 Seção 9; Invariante INV-KRIG-006',
      remediation:
        'Elimine lacunas espaciais (Zona de Sombra Lógica) na rede de poços de encerramento.',
    }),
    EV_ME_INSTITUTIONAL_RESTRICTIONS_REGISTERED: freezeEvidenceDefinition({
      code: 'EV_ME_INSTITUTIONAL_RESTRICTIONS_REGISTERED',
      stage: 'ME',
      label: 'Restrições de uso averbadas na matrícula do imóvel (ou formalmente dispensadas)',
      normativeBasis: 'CONAMA 420/2009 Art. 35; CETESB DD 38/2017',
      remediation:
        'Comprove a averbação das restrições de uso na matrícula do imóvel ou dispensa formal para uso irrestrito.',
    }),
    EV_ME_CLOSURE_REPORT_SUBMITTED: freezeEvidenceDefinition({
      code: 'EV_ME_CLOSURE_REPORT_SUBMITTED',
      stage: 'ME',
      label: 'Relatório conclusivo de Monitoramento para Encerramento (RME) consolidado',
      normativeBasis: 'CETESB DD 38/2017 Seção 9',
      remediation:
        'Consolide e protocole o Relatório de Monitoramento para Encerramento (RME) junto ao órgão ambiental.',
    }),
    EV_CONTINGENCY_REBOUND_DETECTED: freezeEvidenceDefinition({
      code: 'EV_CONTINGENCY_REBOUND_DETECTED',
      stage: 'ME',
      label: 'Rebote analítico ou nova excedência detectada no ME justificando retorno ao PI',
      normativeBasis: 'CETESB DD 38/2017 Seção 9',
      remediation:
        'Documente o evento de rebote ou expansão da pluma para reabrir formalmente a intervenção (PI).',
    }),
    EV_CONTINGENCY_DELINEATION_GAP_FOUND: freezeEvidenceDefinition({
      code: 'EV_CONTINGENCY_DELINEATION_GAP_FOUND',
      stage: 'AR',
      label: 'Lacuna de delimitação identificada durante a AR exigindo complementação de ID',
      normativeBasis: 'CETESB DD 38/2017 Seção 6-7',
      remediation:
        'Registre a lacuna conceitual ou de delimitação 3D que exige retorno à Investigação Detalhada.',
    }),
  });

export type GacTransitionBlockCode =
  | 'BLOCK_INVALID_POLICY_OPTION'
  | 'BLOCK_INVALID_INPUT_METRIC'
  | 'BLOCK_INVALID_LOGICAL_SHADOW_METRIC'
  | 'BLOCK_INVALID_RISK_METRIC'
  | 'BLOCK_ID_HORIZONTAL_DELINEATION_MISSING'
  | 'BLOCK_ID_VERTICAL_DELINEATION_MISSING'
  | 'BLOCK_ID_HYDROGEOLOGICAL_MODEL_INCOMPLETE'
  | 'BLOCK_ID_LOGICAL_SHADOW_UNVERIFIED'
  | 'BLOCK_ID_LOGICAL_SHADOW_OPEN'
  | 'BLOCK_ID_LOGICAL_SHADOW_ABOVE_TOLERANCE'
  | 'BLOCK_EMERGENCY_FREE_PHASE_UNCONTAINED'
  | 'BLOCK_AR_NOT_COMPLETED'
  | 'BLOCK_AR_EXPOSURE_PATHWAYS_INCOMPLETE'
  | 'BLOCK_PI_NOT_APPROVED'
  | 'BLOCK_PI_REMEDIATION_TARGETS_NOT_MET'
  | 'BLOCK_PI_FREE_PHASE_STILL_PRESENT'
  | 'BLOCK_PI_INSTITUTIONAL_CONTROLS_PENDING'
  | 'BLOCK_PI_REPORT_MISSING'
  | 'BLOCK_ME_INVALID_CAMPAIGN_DATE'
  | 'BLOCK_ME_TARGET_EXCEEDED_IN_CAMPAIGN'
  | 'BLOCK_ME_NON_SEMIANNUAL_INTERVAL'
  | 'BLOCK_ME_INSUFFICIENT_CONSECUTIVE_CAMPAIGNS'
  | 'BLOCK_ME_FREE_PHASE_DETECTED'
  | 'BLOCK_ME_PLUME_EXPANDING_OR_INCREASING'
  | 'BLOCK_ME_LOGICAL_SHADOW_OPEN'
  | 'BLOCK_ME_INSTITUTIONAL_REGISTRATION_PENDING';

export interface GacTransitionBlockDetail {
  readonly code: GacTransitionBlockCode;
  readonly stage: GacStage;
  readonly message: string;
  readonly normativeBasis: string;
  readonly remediation: string;
}

export interface GacMonitoringCampaignRecord {
  readonly campaignCode: string;
  readonly sampledAtIso: string;
  readonly allSamplesBelowTargets?: boolean;
  readonly maxRatioToTarget?: number;
  readonly hasFreePhase?: boolean;
  readonly observations?: readonly AnalyticalObservation[];
}

export interface EvaluatedCampaignRecord {
  readonly campaignCode: string;
  readonly sampledAtIso: string;
  readonly timestampMs: number | null;
  readonly compliant: boolean;
  readonly noncomplianceReasons: readonly string[];
}

export interface ClosureMonitoringAudit {
  readonly totalCampaigns: number;
  readonly evaluatedCampaigns: readonly EvaluatedCampaignRecord[];
  readonly consecutiveCompliantCount: number;
  readonly consecutiveSemiannualCompliantCount: number;
  readonly requiredConsecutiveCampaigns: number;
  readonly minSemiannualIntervalDays: number;
  readonly hasInvalidDates: boolean;
  readonly shortIntervalsDetected: boolean;
  readonly latestCampaignNonCompliant: boolean;
  readonly anyFreePhaseDetected: boolean;
  readonly meetsCampaignRequirement: boolean;
}

export interface GacClassificationInput {
  readonly siteId?: string;
  readonly siteName?: string;
  readonly currentStage: GacStage;
  readonly landUse?: GacLandUse;
  readonly observations?: readonly AnalyticalObservation[];
  readonly chemicalClasses?: readonly GacChemicalClassId[];
  readonly policy?: Partial<GacPolicyOptions>;
  readonly suspicionIndicatorsCount?: number;
  readonly hasHistoricalContaminationSource?: boolean;
  readonly hasFreePhase?: boolean;
  readonly acuteRiskDetected?: boolean;
  readonly emergencyContainmentActive?: boolean;
  readonly hasViExceedance?: boolean;
  readonly hasVpAlert?: boolean;
  readonly plumeHorizontalDelimited?: boolean;
  readonly plumeVerticalDelimited?: boolean;
  readonly hydrogeologicalModelCompleted?: boolean;
  readonly logicalShadowRatioPct?: number;
  readonly logicalShadowCells?: number;
  readonly totalGridCells?: number;
  readonly logicalShadowOpen?: boolean;
  readonly riskAssessmentCompleted?: boolean;
  readonly exposurePathwaysAssessed?: boolean;
  readonly carcinogenicRisk?: number;
  readonly hazardIndex?: number;
  readonly cmaExceeded?: boolean;
  readonly riskConfirmed?: boolean;
  readonly closureMonitoringWaivedByAgency?: boolean;
  readonly interventionPlanApproved?: boolean;
  readonly remediationTargetsAchieved?: boolean;
  readonly remediationReportSubmitted?: boolean;
  readonly institutionalControlsRequired?: boolean;
  readonly institutionalControlsImplemented?: boolean;
  readonly institutionalRestrictionsRegistered?: boolean;
  readonly monitoringCampaigns?: readonly GacMonitoringCampaignRecord[];
  readonly consecutiveCompliantSemiannualCampaigns?: number;
  readonly plumeTrend?: GacPlumeTrend;
  readonly groundwaterDepthM?: number;
  readonly buildingAbovePlume?: boolean;
}

export interface GacClassificationReport {
  readonly schemaVersion: 'ecbt.gac.classification/1.0.0';
  readonly normativeFramework: typeof GAC_NORMATIVE_FRAMEWORK;
  readonly siteId?: string;
  readonly siteName?: string;
  readonly currentStage: GacStage;
  readonly currentStageTitle: string;
  readonly legalStatus: GacLegalStatus;
  readonly legalStatusLabel: string;
  readonly nextStage: GacStage | null;
  readonly transitionBlocked: boolean;
  readonly transitionBlocks: readonly GacTransitionBlockDetail[];
  readonly blockingCodes: readonly GacTransitionBlockCode[];
  readonly closureEligible: boolean;
  readonly emergencyActionRequired: boolean;
  readonly regulatoryDeadlineDays: number;
  readonly regulatoryDeadlineBasis: string;
  readonly requiredDeliverables: readonly GacDeliverableItem[];
  readonly analyticalSummary: {
    readonly totalObservations: number;
    readonly viExceedanceCount: number;
    readonly vpAlertCount: number;
    readonly compliantCount: number;
    readonly exceededSubstances: readonly string[];
    readonly verdicts: readonly ObservationVerdict[];
  };
  readonly logicalShadowRatioPct: number | null;
  readonly closureMonitoringAudit?: ClosureMonitoringAudit;
  readonly exposurePathwayGuidance: ExposurePathwayGuidanceReport;
  readonly humanSummary: string;
  readonly agentActionHint: string;
}

export interface GacEvidenceMetrics {
  readonly logicalShadowRatioPct?: number;
  readonly maxLogicalShadowRatioPct?: number;
  readonly logicalShadowOpen?: boolean;
  readonly plumeHorizontalDelimited?: boolean;
  readonly plumeVerticalDelimited?: boolean;
  readonly consecutiveCompliantSemiannualCampaigns?: number;
  readonly minConsecutiveCompliantCampaigns?: number;
  readonly minCampaignIntervalDaysObserved?: number;
  readonly minRequiredCampaignIntervalDays?: number;
  readonly hasFreePhase?: boolean;
  readonly plumeTrend?: GacPlumeTrend;
}

export interface GacEvidenceChecklist {
  readonly completedCodes?: readonly GacEvidenceCode[];
  readonly flags?: Readonly<Partial<Record<GacEvidenceCode, boolean>>>;
  readonly metrics?: GacEvidenceMetrics;
}

export type GacTransitionReasonCode =
  | 'TRANSITION_ALLOWED'
  | 'TRANSITION_SAME_STAGE'
  | 'STAGE_SKIP_PROHIBITED'
  | 'UNSUPPORTED_STAGE_TRANSITION'
  | 'MISSING_REQUIRED_EVIDENCE'
  | 'INVALID_STAGE_INPUT';

export interface GacStageTransitionResult {
  readonly schemaVersion: 'ecbt.gac.transition/1.0.0';
  readonly allowed: boolean;
  readonly currentStage: GacStage;
  readonly targetStage: GacTransitionTarget;
  readonly transitionKind:
    | 'sequential_progression'
    | 'conditional_closure'
    | 'conditional_skip_acru'
    | 'contingency_regression'
    | 'prohibited_skip'
    | 'prohibited_transition'
    | 'noop_same_stage';
  readonly reasonCode: GacTransitionReasonCode;
  readonly skippedStages: readonly GacStage[];
  readonly requiredEvidenceCodes: readonly GacEvidenceCode[];
  readonly satisfiedEvidenceCodes: readonly GacEvidenceCode[];
  readonly missingEvidenceCodes: readonly string[];
  readonly missingEvidenceDetails: readonly {
    readonly code: string;
    readonly label: string;
    readonly normativeBasis: string;
    readonly remediation: string;
  }[];
  readonly humanSummary: string;
  readonly agentActionHint: string;
}

const LEGAL_STATUS_LABELS: Readonly<Record<GacLegalStatus, string>> = Object.freeze({
  AN: 'Área Sem Indício / Sem Contaminação Confirmada (AN)',
  AS: 'Área Suspeita de Contaminação (AS)',
  ACI: 'Área Contaminada sob Investigação (ACI)',
  ACRi: 'Área Contaminada com Risco Confirmado (ACRi)',
  ACRu: 'Área Reabilitada para o Uso Declarado via Avaliação de Risco (ACRu)',
  ACRe: 'Área Contaminada em Processo de Remediação (ACRe)',
  AME: 'Área em Processo de Monitoramento para Encerramento (AME)',
  AR_REABILITADA: 'Área Reabilitada para o Uso Declarado (AR)',
});

const STAGE_ORDER_MAP: Readonly<Record<GacStage, number>> = Object.freeze({
  AP: 0,
  IC: 1,
  ID: 2,
  AR: 3,
  PI: 4,
  ME: 5,
});

const MS_PER_DAY = 86_400_000;

function isValidGacStage(value: string): value is GacStage {
  return Object.prototype.hasOwnProperty.call(STAGE_ORDER_MAP, value);
}

function isValidTransitionTarget(value: string): value is GacTransitionTarget {
  return value === 'AR_REABILITADA' || value === 'AN_ENCERRADA' || isValidGacStage(value);
}

export function getGacChemicalClassMetadata(
  classId: GacChemicalClassId,
): GacChemicalClassMetadata {
  return GAC_CHEMICAL_CLASS_CATALOG[classId];
}

export function resolveChemicalClassForSubstance(
  substanceKey: string,
): GacChemicalClassId | null {
  const normalized = substanceKey.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (normalized.length === 0) {
    return null;
  }
  const direct = SUBSTANCE_TO_CLASS_MAP.get(normalized);
  if (direct !== undefined) {
    return direct;
  }
  if (normalized.startsWith('tph')) {
    return 'TPH';
  }
  if (
    normalized.startsWith('pfo') ||
    normalized.startsWith('pfh') ||
    normalized.startsWith('pfb') ||
    normalized.startsWith('pfn') ||
    normalized.includes('pfas')
  ) {
    return 'PFAS';
  }
  return null;
}

export function recommendExposurePathwaysForClasses(
  classes: readonly GacChemicalClassId[],
  context?: ExposurePathwayContext,
): ExposurePathwayGuidanceReport {
  const seenClasses = new Set<GacChemicalClassId>();
  const orderedClasses: GacChemicalClassId[] = [];
  for (const classId of GAC_CHEMICAL_CLASS_IDS) {
    if (classes.includes(classId) && !seenClasses.has(classId)) {
      seenClasses.add(classId);
      orderedClasses.push(classId);
    }
  }

  const pathwayScores = new Map<GacExposurePathwayId, number>();
  const actionSet = new Set<string>();
  const recommendedFieldActions: string[] = [];

  let vaporIntrusionAssessmentRequired = false;
  let dnaplVerticalProtocolRequired = false;
  let lnaplCapillaryFringeCheckRequired = false;
  let pfasCleanSamplingProtocolRequired = false;
  let metalSpeciationCheckRequired = false;

  for (const classId of orderedClasses) {
    const meta = GAC_CHEMICAL_CLASS_CATALOG[classId];
    const baseWeight = meta.primaryExposurePathways.length;

    meta.primaryExposurePathways.forEach((pathway, idx) => {
      const weight = baseWeight - idx;
      pathwayScores.set(pathway, (pathwayScores.get(pathway) ?? 0) + weight);
    });

    if (meta.volatility === 'high' || meta.volatility === 'very_high') {
      vaporIntrusionAssessmentRequired = true;
    }
    if (classId === 'TPH' && context?.buildingAbovePlume === true) {
      vaporIntrusionAssessmentRequired = true;
    }
    if (meta.phaseBehavior === 'DNAPL') {
      dnaplVerticalProtocolRequired = true;
    }
    if (meta.phaseBehavior === 'LNAPL') {
      lnaplCapillaryFringeCheckRequired = true;
    }
    if (classId === 'PFAS') {
      pfasCleanSamplingProtocolRequired = true;
    }
    if (classId === 'HeavyMetals') {
      metalSpeciationCheckRequired = true;
    }

    for (const action of meta.priorityInvestigationFocus) {
      if (!actionSet.has(action)) {
        actionSet.add(action);
        recommendedFieldActions.push(action);
      }
    }
  }

  if (context?.buildingAbovePlume === true && vaporIntrusionAssessmentRequired) {
    pathwayScores.set(
      'vapor_intrusion_indoor',
      (pathwayScores.get('vapor_intrusion_indoor') ?? 0) + 10,
    );
    const note =
      'Edificação sobre a pluma com compostos voláteis: priorizar monitoramento de gases do solo sub-slab e intrusão de vapores (Johnson & Ettinger / medições diretas).';
    if (!actionSet.has(note)) {
      actionSet.add(note);
      recommendedFieldActions.unshift(note);
    }
  }

  if (
    context?.groundwaterDepthM !== undefined &&
    Number.isFinite(context.groundwaterDepthM) &&
    context.groundwaterDepthM > 0 &&
    context.groundwaterDepthM <= 5 &&
    vaporIntrusionAssessmentRequired
  ) {
    pathwayScores.set(
      'vapor_intrusion_indoor',
      (pathwayScores.get('vapor_intrusion_indoor') ?? 0) + 4,
    );
  }

  if (context?.landUse === 'residential' || context?.landUse === 'agricultural') {
    if (pathwayScores.has('soil_ingestion')) {
      pathwayScores.set('soil_ingestion', (pathwayScores.get('soil_ingestion') ?? 0) + 3);
    }
    if (pathwayScores.has('groundwater_ingestion')) {
      pathwayScores.set(
        'groundwater_ingestion',
        (pathwayScores.get('groundwater_ingestion') ?? 0) + 3,
      );
    }
  }

  const prioritizedPathways = Array.from(pathwayScores.entries())
    .sort((a, b) => (b[1] !== a[1] ? b[1] - a[1] : a[0].localeCompare(b[0])))
    .map(([pathway]) => pathway);

  return {
    evaluatedClasses: orderedClasses,
    prioritizedPathways,
    vaporIntrusionAssessmentRequired,
    dnaplVerticalProtocolRequired,
    lnaplCapillaryFringeCheckRequired,
    pfasCleanSamplingProtocolRequired,
    metalSpeciationCheckRequired,
    recommendedFieldActions,
  };
}

function resolveEffectivePolicy(
  override?: Partial<GacPolicyOptions>,
): {
  readonly policy: GacPolicyOptions;
  readonly policyBlocks: readonly GacTransitionBlockDetail[];
} {
  const blocks: GacTransitionBlockDetail[] = [];

  const maxLogicalShadowRatioPct =
    override?.maxLogicalShadowRatioPct ?? DEFAULT_GAC_POLICY.maxLogicalShadowRatioPct;
  const minConsecutiveSemiannualCampaigns =
    override?.minConsecutiveSemiannualCampaigns ??
    DEFAULT_GAC_POLICY.minConsecutiveSemiannualCampaigns;
  const minSemiannualIntervalDays =
    override?.minSemiannualIntervalDays ?? DEFAULT_GAC_POLICY.minSemiannualIntervalDays;
  const maxAcceptableCarcinogenicRisk =
    override?.maxAcceptableCarcinogenicRisk ?? DEFAULT_GAC_POLICY.maxAcceptableCarcinogenicRisk;
  const maxAcceptableHazardIndex =
    override?.maxAcceptableHazardIndex ?? DEFAULT_GAC_POLICY.maxAcceptableHazardIndex;
  const standardStageDeadlineDays =
    override?.standardStageDeadlineDays ?? DEFAULT_GAC_POLICY.standardStageDeadlineDays;
  const emergencyNotificationDeadlineDays =
    override?.emergencyNotificationDeadlineDays ??
    DEFAULT_GAC_POLICY.emergencyNotificationDeadlineDays;

  if (
    !Number.isFinite(maxLogicalShadowRatioPct) ||
    maxLogicalShadowRatioPct < 0 ||
    maxLogicalShadowRatioPct > 100
  ) {
    blocks.push({
      code: 'BLOCK_INVALID_POLICY_OPTION',
      stage: 'ID',
      message: `Tolerância de Zona de Sombra Lógica inválida (${String(maxLogicalShadowRatioPct)}%).`,
      normativeBasis: GAC_NORMATIVE_FRAMEWORK,
      remediation: 'Configure maxLogicalShadowRatioPct como número finito entre 0 e 100.',
    });
  }

  if (
    !Number.isInteger(minConsecutiveSemiannualCampaigns) ||
    minConsecutiveSemiannualCampaigns < DEFAULT_GAC_POLICY.minConsecutiveSemiannualCampaigns
  ) {
    blocks.push({
      code: 'BLOCK_INVALID_POLICY_OPTION',
      stage: 'ME',
      message: `Mínimo de campanhas semestrais consecutivas (${String(minConsecutiveSemiannualCampaigns)}) abaixo do piso legal de ${DEFAULT_GAC_POLICY.minConsecutiveSemiannualCampaigns}.`,
      normativeBasis: 'CETESB DD 38/2017 Seção 9',
      remediation: 'Defina minConsecutiveSemiannualCampaigns como inteiro >= 2.',
    });
  }

  if (!Number.isFinite(minSemiannualIntervalDays) || minSemiannualIntervalDays <= 0) {
    blocks.push({
      code: 'BLOCK_INVALID_POLICY_OPTION',
      stage: 'ME',
      message: `Intervalo mínimo semestral inválido (${String(minSemiannualIntervalDays)} dias).`,
      normativeBasis: 'CETESB DD 38/2017 Seção 9',
      remediation: 'Defina minSemiannualIntervalDays como número finito > 0 (padrão 150 dias).',
    });
  }

  if (!Number.isFinite(maxAcceptableCarcinogenicRisk) || maxAcceptableCarcinogenicRisk <= 0) {
    blocks.push({
      code: 'BLOCK_INVALID_POLICY_OPTION',
      stage: 'AR',
      message: `Limite de risco carcinogênico inválido (${String(maxAcceptableCarcinogenicRisk)}).`,
      normativeBasis: 'CETESB DD 38/2017 Seção 7',
      remediation: 'Defina maxAcceptableCarcinogenicRisk como número finito > 0 (padrão 1e-5).',
    });
  }

  if (!Number.isFinite(maxAcceptableHazardIndex) || maxAcceptableHazardIndex <= 0) {
    blocks.push({
      code: 'BLOCK_INVALID_POLICY_OPTION',
      stage: 'AR',
      message: `Limite de índice de perigo não carcinogênico inválido (${String(maxAcceptableHazardIndex)}).`,
      normativeBasis: 'CETESB DD 38/2017 Seção 7',
      remediation: 'Defina maxAcceptableHazardIndex como número finito > 0 (padrão 1.0).',
    });
  }

  return {
    policy: {
      maxLogicalShadowRatioPct:
        Number.isFinite(maxLogicalShadowRatioPct) &&
        maxLogicalShadowRatioPct >= 0 &&
        maxLogicalShadowRatioPct <= 100
          ? maxLogicalShadowRatioPct
          : DEFAULT_GAC_POLICY.maxLogicalShadowRatioPct,
      minConsecutiveSemiannualCampaigns:
        Number.isInteger(minConsecutiveSemiannualCampaigns) &&
        minConsecutiveSemiannualCampaigns >= DEFAULT_GAC_POLICY.minConsecutiveSemiannualCampaigns
          ? minConsecutiveSemiannualCampaigns
          : DEFAULT_GAC_POLICY.minConsecutiveSemiannualCampaigns,
      minSemiannualIntervalDays:
        Number.isFinite(minSemiannualIntervalDays) && minSemiannualIntervalDays > 0
          ? minSemiannualIntervalDays
          : DEFAULT_GAC_POLICY.minSemiannualIntervalDays,
      maxAcceptableCarcinogenicRisk:
        Number.isFinite(maxAcceptableCarcinogenicRisk) && maxAcceptableCarcinogenicRisk > 0
          ? maxAcceptableCarcinogenicRisk
          : DEFAULT_GAC_POLICY.maxAcceptableCarcinogenicRisk,
      maxAcceptableHazardIndex:
        Number.isFinite(maxAcceptableHazardIndex) && maxAcceptableHazardIndex > 0
          ? maxAcceptableHazardIndex
          : DEFAULT_GAC_POLICY.maxAcceptableHazardIndex,
      standardStageDeadlineDays:
        Number.isFinite(standardStageDeadlineDays) && standardStageDeadlineDays > 0
          ? Math.round(standardStageDeadlineDays)
          : DEFAULT_GAC_POLICY.standardStageDeadlineDays,
      emergencyNotificationDeadlineDays:
        Number.isFinite(emergencyNotificationDeadlineDays) && emergencyNotificationDeadlineDays > 0
          ? Math.round(emergencyNotificationDeadlineDays)
          : DEFAULT_GAC_POLICY.emergencyNotificationDeadlineDays,
    },
    policyBlocks: blocks,
  };
}

export function evaluateClosureMonitoringCampaigns(
  campaigns: readonly GacMonitoringCampaignRecord[],
  policyOverride?: Partial<GacPolicyOptions>,
): ClosureMonitoringAudit {
  const { policy } = resolveEffectivePolicy(policyOverride);
  const requiredConsecutive = policy.minConsecutiveSemiannualCampaigns;
  const minIntervalDays = policy.minSemiannualIntervalDays;

  let hasInvalidDates = false;
  let anyFreePhaseDetected = false;

  const evaluated: EvaluatedCampaignRecord[] = campaigns.map((campaign) => {
    const parsedMs = Date.parse(campaign.sampledAtIso);
    const validDate = Number.isFinite(parsedMs);
    if (!validDate) {
      hasInvalidDates = true;
    }

    const reasons: string[] = [];

    if (!validDate) {
      reasons.push(`Data ISO inválida na campanha "${campaign.campaignCode}".`);
    }

    if (campaign.hasFreePhase === true) {
      anyFreePhaseDetected = true;
      reasons.push('Presença de fase livre detectada na campanha.');
    }

    if (campaign.allSamplesBelowTargets === false) {
      reasons.push('Campanha reportada com concentração acima das metas de remediação.');
    }

    if (campaign.maxRatioToTarget !== undefined) {
      if (!Number.isFinite(campaign.maxRatioToTarget) || campaign.maxRatioToTarget < 0) {
        reasons.push('Razão máxima concentração/meta inválida (não finita ou negativa).');
      } else if (campaign.maxRatioToTarget > 1) {
        reasons.push(
          `Razão máxima concentração/meta (${campaign.maxRatioToTarget}) excede 1,0.`,
        );
      }
    }

    if (campaign.observations !== undefined && campaign.observations.length > 0) {
      const obsVerdicts = evaluateObservations(campaign.observations);
      const exceeded = obsVerdicts.filter((v) => v.status === 'exceeded_vi');
      if (campaign.allSamplesBelowTargets === undefined && exceeded.length > 0) {
        reasons.push(
          `${exceeded.length} observação(ões) acima do Valor de Intervenção (VI) sem aprovação de CMA superior.`,
        );
      }
    }

    const hasComplianceEvidence =
      campaign.allSamplesBelowTargets === true ||
      (campaign.maxRatioToTarget !== undefined &&
        Number.isFinite(campaign.maxRatioToTarget) &&
        campaign.maxRatioToTarget >= 0 &&
        campaign.maxRatioToTarget <= 1) ||
      (campaign.observations !== undefined && campaign.observations.length > 0);

    if (!hasComplianceEvidence) {
      reasons.push('Ausência de comprovação analítica de conformidade na campanha (fail-closed).');
    }

    return {
      campaignCode: campaign.campaignCode,
      sampledAtIso: campaign.sampledAtIso,
      timestampMs: validDate ? parsedMs : null,
      compliant: reasons.length === 0,
      noncomplianceReasons: reasons,
    };
  });

  const sorted = [...evaluated].sort((a, b) => {
    if (a.timestampMs === null && b.timestampMs === null) {
      return a.campaignCode.localeCompare(b.campaignCode);
    }
    if (a.timestampMs === null) {
      return 1;
    }
    if (b.timestampMs === null) {
      return -1;
    }
    return a.timestampMs - b.timestampMs;
  });

  const latestRecord = sorted.length > 0 ? sorted[sorted.length - 1] : undefined;
  const latestCampaignNonCompliant =
    latestRecord !== undefined ? !latestRecord.compliant : false;

  let consecutiveCompliantCount = 0;
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const rec = sorted[i];
    if (rec === undefined || !rec.compliant) {
      break;
    }
    consecutiveCompliantCount += 1;
  }

  let consecutiveSemiannualCompliantCount = 0;
  let shortIntervalsDetected = false;

  if (sorted.length > 0) {
    const lastIdx = sorted.length - 1;
    const lastRec = sorted[lastIdx];
    if (lastRec !== undefined && lastRec.compliant && lastRec.timestampMs !== null) {
      consecutiveSemiannualCompliantCount = 1;
      let anchorMs = lastRec.timestampMs;

      for (let i = lastIdx - 1; i >= 0; i -= 1) {
        const rec = sorted[i];
        if (rec === undefined || !rec.compliant || rec.timestampMs === null) {
          break;
        }
        const deltaDays = (anchorMs - rec.timestampMs) / MS_PER_DAY;
        if (deltaDays >= minIntervalDays) {
          consecutiveSemiannualCompliantCount += 1;
          anchorMs = rec.timestampMs;
        } else {
          shortIntervalsDetected = true;
        }
      }
    }
  }

  const meetsCampaignRequirement =
    !hasInvalidDates &&
    !anyFreePhaseDetected &&
    !latestCampaignNonCompliant &&
    consecutiveSemiannualCompliantCount >= requiredConsecutive;

  return {
    totalCampaigns: sorted.length,
    evaluatedCampaigns: sorted,
    consecutiveCompliantCount,
    consecutiveSemiannualCompliantCount,
    requiredConsecutiveCampaigns: requiredConsecutive,
    minSemiannualIntervalDays: minIntervalDays,
    hasInvalidDates,
    shortIntervalsDetected,
    latestCampaignNonCompliant,
    anyFreePhaseDetected,
    meetsCampaignRequirement,
  };
}

interface ShadowEvaluation {
  readonly evaluated: boolean;
  readonly ratioPct: number | null;
  readonly openOrExceedsTolerance: boolean;
  readonly exceedsToleranceRatio: boolean;
  readonly invalidMetric: boolean;
}

function evaluateLogicalShadowState(
  input: {
    readonly logicalShadowRatioPct?: number;
    readonly logicalShadowCells?: number;
    readonly totalGridCells?: number;
    readonly logicalShadowOpen?: boolean;
  },
  maxLogicalShadowRatioPct: number,
): ShadowEvaluation {
  if (input.logicalShadowRatioPct !== undefined) {
    const ratio = input.logicalShadowRatioPct;
    if (!Number.isFinite(ratio) || ratio < 0 || ratio > 100) {
      return {
        evaluated: true,
        ratioPct: null,
        openOrExceedsTolerance: true,
        exceedsToleranceRatio: false,
        invalidMetric: true,
      };
    }
    const exceeds = ratio > maxLogicalShadowRatioPct;
    return {
      evaluated: true,
      ratioPct: Math.round(ratio * 100) / 100,
      openOrExceedsTolerance: exceeds || input.logicalShadowOpen === true,
      exceedsToleranceRatio: exceeds,
      invalidMetric: false,
    };
  }

  if (input.logicalShadowCells !== undefined) {
    const cells = input.logicalShadowCells;
    if (!Number.isInteger(cells) || cells < 0) {
      return {
        evaluated: true,
        ratioPct: null,
        openOrExceedsTolerance: true,
        exceedsToleranceRatio: false,
        invalidMetric: true,
      };
    }
    if (input.totalGridCells !== undefined) {
      if (
        !Number.isInteger(input.totalGridCells) ||
        input.totalGridCells <= 0 ||
        cells > input.totalGridCells
      ) {
        return {
          evaluated: true,
          ratioPct: null,
          openOrExceedsTolerance: true,
          exceedsToleranceRatio: false,
          invalidMetric: true,
        };
      }
      const ratio = Math.round((cells / input.totalGridCells) * 10000) / 100;
      const exceeds = ratio > maxLogicalShadowRatioPct;
      return {
        evaluated: true,
        ratioPct: ratio,
        openOrExceedsTolerance: exceeds || input.logicalShadowOpen === true,
        exceedsToleranceRatio: exceeds,
        invalidMetric: false,
      };
    }
    if (cells === 0) {
      return {
        evaluated: true,
        ratioPct: 0,
        openOrExceedsTolerance: input.logicalShadowOpen === true,
        exceedsToleranceRatio: false,
        invalidMetric: false,
      };
    }
    return {
      evaluated: true,
      ratioPct: null,
      openOrExceedsTolerance: true,
      exceedsToleranceRatio: false,
      invalidMetric: false,
    };
  }

  if (input.logicalShadowOpen !== undefined) {
    return {
      evaluated: true,
      ratioPct: null,
      openOrExceedsTolerance: input.logicalShadowOpen,
      exceedsToleranceRatio: false,
      invalidMetric: false,
    };
  }

  return {
    evaluated: false,
    ratioPct: null,
    openOrExceedsTolerance: false,
    exceedsToleranceRatio: false,
    invalidMetric: false,
  };
}

function buildDeliverablesForClassification(
  stage: GacStage,
  legalStatus: GacLegalStatus,
  emergencyActionRequired: boolean,
  hasVpAlertOnly: boolean,
): readonly GacDeliverableItem[] {
  const deliverables: GacDeliverableItem[] = [];

  if (emergencyActionRequired) {
    deliverables.push({
      code: 'DEL_EMERGENCY_NOTIFICATION',
      title:
        'Comunicação emergencial imediata ao órgão ambiental e contenção de perigo agudo/fase livre',
      normativeBasis: 'CONAMA 420/2009 Art. 29; CETESB DD 38/2017 Art. 14',
      mandatory: true,
    });
  }

  if (legalStatus === 'AN') {
    deliverables.push({
      code: stage === 'AP' ? 'DEL_AP_CLOSURE_AN' : 'DEL_IC_CLOSURE_AN',
      title:
        stage === 'AP'
          ? 'Relatório conclusivo de Avaliação Preliminar (AP) sem indícios de contaminação'
          : 'Relatório conclusivo de Investigação Confirmatória (IC) com amostras abaixo do VI',
      normativeBasis: 'CONAMA 420/2009; CETESB DD 38/2017',
      mandatory: true,
    });
    if (hasVpAlertOnly) {
      deliverables.push({
        code: 'DEL_VP_PREVENTIVE_MONITORING',
        title:
          'Plano de monitoramento preventivo de qualidade do solo (concentração entre VP e VI)',
        normativeBasis: 'CONAMA 420/2009 Art. 14',
        mandatory: false,
      });
    }
    deliverables.push({
      code: 'DEL_ART_RT',
      title: 'Anotação de Responsabilidade Técnica (ART/RRT/CRT) do responsável técnico',
      normativeBasis: 'CETESB DD 38/2017',
      mandatory: true,
    });
    return deliverables;
  }

  if (legalStatus === 'AR_REABILITADA') {
    deliverables.push(
      {
        code: 'DEL_ME_FINAL_REPORT',
        title: 'Relatório Conclusivo de Monitoramento para Encerramento (RME)',
        normativeBasis: 'CETESB DD 38/2017 Seção 9',
        mandatory: true,
      },
      {
        code: 'DEL_TERMO_REABILITACAO',
        title:
          'Requerimento de Termo de Reabilitação para o Uso Declarado junto ao órgão ambiental',
        normativeBasis: 'CONAMA 420/2009 Art. 35; CETESB DD 38/2017',
        mandatory: true,
      },
      {
        code: 'DEL_ART_RT',
        title: 'Anotação de Responsabilidade Técnica (ART/RRT/CRT) do responsável técnico',
        normativeBasis: 'CETESB DD 38/2017',
        mandatory: true,
      },
    );
    return deliverables;
  }

  if (legalStatus === 'ACRu') {
    deliverables.push(
      {
        code: 'DEL_AR_REPORT_ACRU',
        title:
          'Relatório de Avaliação de Risco à Saúde Humana (AR) comprovando risco aceitável para o uso declarado',
        normativeBasis: 'CETESB DD 38/2017 Seção 7',
        mandatory: true,
      },
      {
        code: 'DEL_ME_STABILITY_PLAN',
        title:
          'Plano de Monitoramento para Encerramento (estabilidade da pluma) e registro de restrições de uso',
        normativeBasis: 'CONAMA 420/2009; CETESB DD 38/2017',
        mandatory: true,
      },
      {
        code: 'DEL_ART_RT',
        title: 'Anotação de Responsabilidade Técnica (ART/RRT/CRT) do responsável técnico',
        normativeBasis: 'CETESB DD 38/2017',
        mandatory: true,
      },
    );
    return deliverables;
  }

  for (const item of GAC_STAGE_DEFINITIONS[stage].mandatoryDeliverables) {
    deliverables.push(item);
  }

  return deliverables;
}

export function classifyGacSiteStatus(
  input: GacClassificationInput,
): GacClassificationReport {
  const { policy, policyBlocks } = resolveEffectivePolicy(input.policy);
  const blocks: GacTransitionBlockDetail[] = [...policyBlocks];

  const observations = input.observations ?? [];
  const verdicts = evaluateObservations(observations);
  let viExceedanceCount = 0;
  let vpAlertCount = 0;
  let compliantCount = 0;
  const exceededSubstanceSet = new Set<string>();
  const detectedClassesSet = new Set<GacChemicalClassId>(input.chemicalClasses ?? []);

  for (const obs of observations) {
    const inferredClass = resolveChemicalClassForSubstance(obs.substanceKey);
    if (inferredClass !== null) {
      detectedClassesSet.add(inferredClass);
    }
  }

  for (const verdict of verdicts) {
    if (verdict.status === 'exceeded_vi') {
      viExceedanceCount += 1;
      exceededSubstanceSet.add(verdict.substanceKey);
    } else if (verdict.status === 'alert_vp') {
      vpAlertCount += 1;
    } else {
      compliantCount += 1;
    }
  }

  const pathwayContext: ExposurePathwayContext = {
    ...(input.landUse !== undefined ? { landUse: input.landUse } : {}),
    ...(input.groundwaterDepthM !== undefined
      ? { groundwaterDepthM: input.groundwaterDepthM }
      : {}),
    ...(input.buildingAbovePlume !== undefined
      ? { buildingAbovePlume: input.buildingAbovePlume }
      : {}),
  };

  const exposurePathwayGuidance = recommendExposurePathwaysForClasses(
    Array.from(detectedClassesSet),
    pathwayContext,
  );

  const shadowInput = {
    ...(input.logicalShadowRatioPct !== undefined
      ? { logicalShadowRatioPct: input.logicalShadowRatioPct }
      : {}),
    ...(input.logicalShadowCells !== undefined
      ? { logicalShadowCells: input.logicalShadowCells }
      : {}),
    ...(input.totalGridCells !== undefined ? { totalGridCells: input.totalGridCells } : {}),
    ...(input.logicalShadowOpen !== undefined
      ? { logicalShadowOpen: input.logicalShadowOpen }
      : {}),
  };
  const shadow = evaluateLogicalShadowState(shadowInput, policy.maxLogicalShadowRatioPct);

  const emergencyActionRequired =
    input.acuteRiskDetected === true ||
    (input.hasFreePhase === true && input.emergencyContainmentActive !== true);

  let legalStatus: GacLegalStatus = 'AS';
  let nextStage: GacStage | null = null;
  let closureEligible = false;
  let regulatoryDeadlineDays = policy.standardStageDeadlineDays;
  let regulatoryDeadlineBasis =
    'CETESB DD 38/2017 — prazo regulatório padrão de etapa (180 dias).';
  let closureMonitoringAudit: ClosureMonitoringAudit | undefined;

  if (input.currentStage === 'AP') {
    if (
      input.suspicionIndicatorsCount !== undefined &&
      (!Number.isFinite(input.suspicionIndicatorsCount) || input.suspicionIndicatorsCount < 0)
    ) {
      blocks.push({
        code: 'BLOCK_INVALID_INPUT_METRIC',
        stage: 'AP',
        message: `Contagem inválida de indícios na AP (${String(input.suspicionIndicatorsCount)}).`,
        normativeBasis: 'CETESB DD 38/2017 Seção 4',
        remediation: 'Informe suspicionIndicatorsCount como número finito >= 0.',
      });
    }

    const hasSuspicion =
      (input.suspicionIndicatorsCount !== undefined && input.suspicionIndicatorsCount > 0) ||
      input.hasHistoricalContaminationSource === true ||
      input.hasFreePhase === true ||
      input.hasViExceedance === true ||
      viExceedanceCount > 0 ||
      input.hasVpAlert === true ||
      vpAlertCount > 0 ||
      input.acuteRiskDetected === true;

    if (hasSuspicion) {
      legalStatus = 'AS';
      nextStage = 'IC';
      regulatoryDeadlineDays = emergencyActionRequired
        ? policy.emergencyNotificationDeadlineDays
        : policy.standardStageDeadlineDays;
      regulatoryDeadlineBasis = emergencyActionRequired
        ? 'CETESB DD 38/2017 Art. 14 — notificação e contenção emergencial imediata (<= 5 dias).'
        : 'CETESB DD 38/2017 — prazo de execução e protocolo da Investigação Confirmatória (180 dias).';
    } else {
      legalStatus = 'AN';
      nextStage = null;
      regulatoryDeadlineDays = 0;
      regulatoryDeadlineBasis =
        'CETESB DD 38/2017 Seção 4 — encerramento administrativo na AP (área sem indícios).';
    }
  } else if (input.currentStage === 'IC') {
    const contaminationConfirmed =
      input.hasViExceedance === true ||
      viExceedanceCount > 0 ||
      input.hasFreePhase === true ||
      input.acuteRiskDetected === true;

    if (contaminationConfirmed) {
      legalStatus = 'ACI';
      nextStage = 'ID';
      regulatoryDeadlineDays = emergencyActionRequired
        ? policy.emergencyNotificationDeadlineDays
        : policy.standardStageDeadlineDays;
      regulatoryDeadlineBasis = emergencyActionRequired
        ? 'CONAMA 420/2009 Art. 29; CETESB DD 38/2017 — comunicação emergencial e contenção imediata (<= 5 dias).'
        : 'CETESB DD 38/2017 — prazo para entrega da Investigação Detalhada (180 dias).';
    } else {
      legalStatus = 'AN';
      nextStage = null;
      regulatoryDeadlineDays = 0;
      regulatoryDeadlineBasis =
        'CONAMA 420/2009; CETESB DD 38/2017 — ausência de excedência do VI e de fase livre (encerramento na IC).';
    }
  } else if (input.currentStage === 'ID') {
    legalStatus = 'ACI';
    nextStage = 'AR';
    regulatoryDeadlineDays = emergencyActionRequired
      ? policy.emergencyNotificationDeadlineDays
      : policy.standardStageDeadlineDays;
    regulatoryDeadlineBasis = emergencyActionRequired
      ? 'CETESB DD 38/2017 — contenção emergencial imediata obrigatória (<= 5 dias).'
      : 'CETESB DD 38/2017 — prazo para conclusão da delimitação 3D e envio da Avaliação de Risco (180 dias).';

    if (input.plumeHorizontalDelimited !== true) {
      blocks.push({
        code: 'BLOCK_ID_HORIZONTAL_DELINEATION_MISSING',
        stage: 'ID',
        message: 'Transição ID -> AR bloqueada: delimitação horizontal da pluma não concluída.',
        normativeBasis: 'CETESB DD 38/2017 Seção 6',
        remediation:
          'Instale poços/sondagens adicionais até comprovar o fechamento horizontal completo da pluma abaixo do VI.',
      });
    }

    if (input.plumeVerticalDelimited !== true) {
      blocks.push({
        code: 'BLOCK_ID_VERTICAL_DELINEATION_MISSING',
        stage: 'ID',
        message:
          'Transição ID -> AR bloqueada: delimitação vertical (em profundidade) da pluma não concluída.',
        normativeBasis: 'CETESB DD 38/2017 Seção 6',
        remediation:
          'Execute investigação vertical multinível até comprovar o limite inferior da pluma em solo e aquífero.',
      });
    }

    if (input.hydrogeologicalModelCompleted === false) {
      blocks.push({
        code: 'BLOCK_ID_HYDROGEOLOGICAL_MODEL_INCOMPLETE',
        stage: 'ID',
        message: 'Transição ID -> AR bloqueada: Modelo Conceitual hidrogeológico incompleto.',
        normativeBasis: 'CETESB DD 38/2017 Seção 6',
        remediation:
          'Finalize a caracterização hidrogeológica (direção de fluxo, gradiente, condutividade K e estratigrafia).',
      });
    }

    if (shadow.invalidMetric) {
      blocks.push({
        code: 'BLOCK_INVALID_LOGICAL_SHADOW_METRIC',
        stage: 'ID',
        message:
          'Métrica de Zona de Sombra Lógica inválida (fora do intervalo [0, 100] ou células inconsistentes).',
        normativeBasis: 'Invariante INV-KRIG-006; CETESB DD 38/2017',
        remediation:
          'Corrija logicalShadowRatioPct ou logicalShadowCells/totalGridCells com valores finitos válidos.',
      });
    } else if (!shadow.evaluated) {
      blocks.push({
        code: 'BLOCK_ID_LOGICAL_SHADOW_UNVERIFIED',
        stage: 'ID',
        message: 'Transição ID -> AR bloqueada (fail-closed): Zona de Sombra Lógica não auditada.',
        normativeBasis: 'Invariante INV-KRIG-006; CETESB DD 38/2017 Seção 6',
        remediation:
          'Informe logicalShadowRatioPct (ou logicalShadowCells/totalGridCells ou logicalShadowOpen=false) após auditar a malha 3D.',
      });
    } else if (shadow.openOrExceedsTolerance) {
      blocks.push({
        code: shadow.exceedsToleranceRatio
          ? 'BLOCK_ID_LOGICAL_SHADOW_ABOVE_TOLERANCE'
          : 'BLOCK_ID_LOGICAL_SHADOW_OPEN',
        stage: 'ID',
        message:
          shadow.ratioPct !== null
            ? `Transição ID -> AR bloqueada: Zona de Sombra Lógica (${shadow.ratioPct}%) excede a tolerância máxima (${policy.maxLogicalShadowRatioPct}%).`
            : 'Transição ID -> AR bloqueada: Zona de Sombra Lógica aberta na malha de investigação detalhada.',
        normativeBasis: 'Invariante INV-KRIG-006; CETESB DD 38/2017 Seção 6',
        remediation:
          'Adense a malha amostral 3D nas regiões sem suporte espacial até zerar ou manter a Zona de Sombra dentro da tolerância.',
      });
    }

    if (input.hasFreePhase === true && input.emergencyContainmentActive !== true) {
      blocks.push({
        code: 'BLOCK_EMERGENCY_FREE_PHASE_UNCONTAINED',
        stage: 'ID',
        message: 'Fase livre presente sem medida emergencial de contenção/recuperação ativa.',
        normativeBasis: 'CONAMA 420/2009 Art. 29; CETESB DD 38/2017 Art. 14',
        remediation:
          'Ative contenção/recuperação emergencial de fase livre e notifique imediatamente o órgão ambiental.',
      });
    }
  } else if (input.currentStage === 'AR') {
    const carcInvalid =
      input.carcinogenicRisk !== undefined &&
      (!Number.isFinite(input.carcinogenicRisk) || input.carcinogenicRisk < 0);
    const hiInvalid =
      input.hazardIndex !== undefined &&
      (!Number.isFinite(input.hazardIndex) || input.hazardIndex < 0);

    if (carcInvalid || hiInvalid) {
      blocks.push({
        code: 'BLOCK_INVALID_RISK_METRIC',
        stage: 'AR',
        message: 'Indicadores quantitativos de risco (carcinogenicRisk ou hazardIndex) inválidos.',
        normativeBasis: 'CETESB DD 38/2017 Seção 7',
        remediation: 'Informe carcinogenicRisk >= 0 e hazardIndex >= 0 como números finitos.',
      });
    }

    if (input.plumeHorizontalDelimited === false) {
      blocks.push({
        code: 'BLOCK_ID_HORIZONTAL_DELINEATION_MISSING',
        stage: 'AR',
        message:
          'Avaliação de Risco comprometida: delimitação horizontal da pluma marcada como incompleta.',
        normativeBasis: 'CETESB DD 38/2017 Seção 6-7',
        remediation: 'Complete a delimitação horizontal na Investigação Detalhada antes de concluir a AR.',
      });
    }

    if (input.plumeVerticalDelimited === false) {
      blocks.push({
        code: 'BLOCK_ID_VERTICAL_DELINEATION_MISSING',
        stage: 'AR',
        message:
          'Avaliação de Risco comprometida: delimitação vertical da pluma marcada como incompleta.',
        normativeBasis: 'CETESB DD 38/2017 Seção 6-7',
        remediation: 'Complete a delimitação vertical na Investigação Detalhada antes de concluir a AR.',
      });
    }

    if (shadow.invalidMetric) {
      blocks.push({
        code: 'BLOCK_INVALID_LOGICAL_SHADOW_METRIC',
        stage: 'AR',
        message: 'Métrica de Zona de Sombra Lógica inválida durante a etapa AR.',
        normativeBasis: 'Invariante INV-KRIG-006',
        remediation: 'Corrija a métrica de Zona de Sombra Lógica para valores válidos.',
      });
    } else if (shadow.openOrExceedsTolerance) {
      blocks.push({
        code: shadow.exceedsToleranceRatio
          ? 'BLOCK_ID_LOGICAL_SHADOW_ABOVE_TOLERANCE'
          : 'BLOCK_ID_LOGICAL_SHADOW_OPEN',
        stage: 'AR',
        message:
          'Zona de Sombra Lógica aberta ou acima da tolerância impede validar a Avaliação de Risco.',
        normativeBasis: 'Invariante INV-KRIG-006; CETESB DD 38/2017',
        remediation: 'Feche a Zona de Sombra Lógica na malha espacial antes de avançar após a AR.',
      });
    }

    if (input.exposurePathwaysAssessed === false) {
      blocks.push({
        code: 'BLOCK_AR_EXPOSURE_PATHWAYS_INCOMPLETE',
        stage: 'AR',
        message: 'Vias de exposição relevantes não foram integralmente avaliadas na AR.',
        normativeBasis: 'CETESB DD 38/2017 Seção 7',
        remediation:
          'Avalie todas as vias de exposição orientadas pelas classes químicas presentes no sítio.',
      });
    }

    const carcExceeded =
      input.carcinogenicRisk !== undefined &&
      Number.isFinite(input.carcinogenicRisk) &&
      input.carcinogenicRisk > policy.maxAcceptableCarcinogenicRisk;
    const hiExceeded =
      input.hazardIndex !== undefined &&
      Number.isFinite(input.hazardIndex) &&
      input.hazardIndex > policy.maxAcceptableHazardIndex;

    const riskConfirmed =
      input.riskConfirmed === true ||
      carcExceeded ||
      hiExceeded ||
      input.cmaExceeded === true ||
      input.acuteRiskDetected === true ||
      input.hasFreePhase === true;

    const hasQuantitativeOrExplicitRiskEvaluation =
      input.riskAssessmentCompleted === true ||
      input.riskConfirmed !== undefined ||
      input.carcinogenicRisk !== undefined ||
      input.hazardIndex !== undefined ||
      input.cmaExceeded !== undefined;

    if (
      carcInvalid ||
      hiInvalid ||
      input.riskAssessmentCompleted === false ||
      !hasQuantitativeOrExplicitRiskEvaluation
    ) {
      legalStatus = riskConfirmed ? 'ACRi' : 'ACI';
      nextStage = riskConfirmed ? 'PI' : 'AR';
      if (input.riskAssessmentCompleted === false || !hasQuantitativeOrExplicitRiskEvaluation) {
        blocks.push({
          code: 'BLOCK_AR_NOT_COMPLETED',
          stage: 'AR',
          message: 'Avaliação de Risco à Saúde Humana ainda não concluída (fail-closed).',
          normativeBasis: 'CETESB DD 38/2017 Seção 7',
          remediation:
            'Finalize a quantificação de risco carcinogênico, quociente de perigo e definição de CMAs.',
        });
      }
      regulatoryDeadlineDays = policy.standardStageDeadlineDays;
      regulatoryDeadlineBasis =
        'CETESB DD 38/2017 — prazo para conclusão da Avaliação de Risco (180 dias).';
    } else if (riskConfirmed) {
      legalStatus = 'ACRi';
      nextStage = 'PI';
      regulatoryDeadlineDays = emergencyActionRequired
        ? policy.emergencyNotificationDeadlineDays
        : policy.standardStageDeadlineDays;
      regulatoryDeadlineBasis = emergencyActionRequired
        ? 'CETESB DD 38/2017 — perigo agudo/fase livre exige intervenção emergencial imediata (<= 5 dias).'
        : 'CETESB DD 38/2017 — prazo para protocolo do Plano de Intervenção (180 dias).';
    } else {
      legalStatus = 'ACRu';
      nextStage = input.closureMonitoringWaivedByAgency === true ? null : 'ME';
      regulatoryDeadlineDays =
        input.closureMonitoringWaivedByAgency === true ? 0 : policy.standardStageDeadlineDays;
      regulatoryDeadlineBasis =
        input.closureMonitoringWaivedByAgency === true
          ? 'CETESB DD 38/2017 — reabilitação para uso declarado com dispensa formal de monitoramento.'
          : 'CETESB DD 38/2017 — prazo para campanha de Monitoramento para Encerramento (180 dias).';
    }
  } else if (input.currentStage === 'PI') {
    const approved = input.interventionPlanApproved !== false;
    legalStatus = approved ? 'ACRe' : 'ACRi';
    nextStage = 'ME';
    regulatoryDeadlineDays = policy.standardStageDeadlineDays;
    regulatoryDeadlineBasis =
      'CETESB DD 38/2017 Seção 8 — relatórios semestrais de acompanhamento da remediação (180 dias).';

    if (!approved) {
      blocks.push({
        code: 'BLOCK_PI_NOT_APPROVED',
        stage: 'PI',
        message: 'Plano de Intervenção ainda não aprovado/protocolado junto ao órgão ambiental.',
        normativeBasis: 'CETESB DD 38/2017 Seção 8',
        remediation:
          'Obtenha aprovação/protocolo regular do Plano de Intervenção antes de avançar ao ME.',
      });
    }

    if (input.remediationTargetsAchieved !== true) {
      blocks.push({
        code: 'BLOCK_PI_REMEDIATION_TARGETS_NOT_MET',
        stage: 'PI',
        message: 'Transição PI -> ME bloqueada: metas de remediação (CMAs/VI) ainda não atingidas.',
        normativeBasis: 'CETESB DD 38/2017 Seção 8',
        remediation:
          'Mantenha o sistema de remediação ativo até comprovar concentrações abaixo das CMAs.',
      });
    }

    if (input.hasFreePhase === true) {
      blocks.push({
        code: 'BLOCK_PI_FREE_PHASE_STILL_PRESENT',
        stage: 'PI',
        message: 'Transição PI -> ME bloqueada: presença residual de fase livre (LNAPL/DNAPL).',
        normativeBasis: 'CETESB DD 38/2017 Seção 8',
        remediation:
          'Complete a remoção da fase livre antes de iniciar o Monitoramento para Encerramento.',
      });
    }

    if (
      input.institutionalControlsRequired === true &&
      input.institutionalControlsImplemented !== true
    ) {
      blocks.push({
        code: 'BLOCK_PI_INSTITUTIONAL_CONTROLS_PENDING',
        stage: 'PI',
        message: 'Medidas de controle institucional/engenharia requeridas no PI ainda pendentes.',
        normativeBasis: 'CONAMA 420/2009 Art. 30; CETESB DD 38/2017',
        remediation:
          'Implante e comprove documentalmente todas as medidas institucionais e de engenharia.',
      });
    }

    if (input.remediationReportSubmitted === false) {
      blocks.push({
        code: 'BLOCK_PI_REPORT_MISSING',
        stage: 'PI',
        message: 'Relatório de encerramento da fase de remediação ainda não submetido.',
        normativeBasis: 'CETESB DD 38/2017 Seção 8',
        remediation:
          'Apresente o relatório de cumprimento de metas e desligamento do sistema de remediação.',
      });
    }

    if (shadow.invalidMetric) {
      blocks.push({
        code: 'BLOCK_INVALID_LOGICAL_SHADOW_METRIC',
        stage: 'PI',
        message: 'Métrica de Zona de Sombra Lógica inválida durante a etapa PI.',
        normativeBasis: 'Invariante INV-KRIG-006',
        remediation: 'Corrija a métrica de Zona de Sombra Lógica.',
      });
    } else if (shadow.openOrExceedsTolerance) {
      blocks.push({
        code: shadow.exceedsToleranceRatio
          ? 'BLOCK_ID_LOGICAL_SHADOW_ABOVE_TOLERANCE'
          : 'BLOCK_ID_LOGICAL_SHADOW_OPEN',
        stage: 'PI',
        message:
          'Zona de Sombra Lógica aberta impede comprovar o cumprimento integral das metas no PI.',
        normativeBasis: 'Invariante INV-KRIG-006; CETESB DD 38/2017',
        remediation:
          'Amostre os setores em Zona de Sombra para comprovar conformidade em todo o domínio.',
      });
    }
  } else {
    // Stage 'ME' — Monitoramento para Encerramento
    if (input.monitoringCampaigns !== undefined) {
      const audit = evaluateClosureMonitoringCampaigns(input.monitoringCampaigns, policy);
      closureMonitoringAudit = audit;

      if (audit.hasInvalidDates) {
        blocks.push({
          code: 'BLOCK_ME_INVALID_CAMPAIGN_DATE',
          stage: 'ME',
          message:
            'Uma ou mais campanhas de monitoramento para encerramento possuem data ISO inválida.',
          normativeBasis: 'CETESB DD 38/2017 Seção 9',
          remediation: 'Corrija sampledAtIso em todas as campanhas para formato ISO-8601 válido.',
        });
      }

      if (audit.latestCampaignNonCompliant) {
        blocks.push({
          code: 'BLOCK_ME_TARGET_EXCEEDED_IN_CAMPAIGN',
          stage: 'ME',
          message:
            'A campanha mais recente de monitoramento para encerramento apresentou não conformidade com as metas.',
          normativeBasis: 'CETESB DD 38/2017 Seção 9',
          remediation:
            'Investigue possível rebote, retome intervenção se necessário e reinicie a sequência semestral conforme.',
        });
      }

      if (
        audit.shortIntervalsDetected &&
        audit.consecutiveSemiannualCompliantCount < policy.minConsecutiveSemiannualCampaigns
      ) {
        blocks.push({
          code: 'BLOCK_ME_NON_SEMIANNUAL_INTERVAL',
          stage: 'ME',
          message: `Campanhas conformes com espaçamento inferior ao intervalo semestral mínimo (${policy.minSemiannualIntervalDays} dias).`,
          normativeBasis: 'CETESB DD 38/2017 Seção 9',
          remediation: `Execute campanhas com espaçamento mínimo semestral (>= ${policy.minSemiannualIntervalDays} dias) para comprovar estabilidade sazonal.`,
        });
      }

      if (audit.consecutiveSemiannualCompliantCount < policy.minConsecutiveSemiannualCampaigns) {
        blocks.push({
          code: 'BLOCK_ME_INSUFFICIENT_CONSECUTIVE_CAMPAIGNS',
          stage: 'ME',
          message: `Encerramento AME -> AR_REABILITADA bloqueado: apenas ${audit.consecutiveSemiannualCompliantCount} de ${policy.minConsecutiveSemiannualCampaigns} campanhas semestrais consecutivas abaixo das metas.`,
          normativeBasis: 'CETESB DD 38/2017 Seção 9',
          remediation: `Complete pelo menos ${policy.minConsecutiveSemiannualCampaigns} campanhas semestrais consecutivas integralmente conformes.`,
        });
      }

      if (audit.anyFreePhaseDetected) {
        blocks.push({
          code: 'BLOCK_ME_FREE_PHASE_DETECTED',
          stage: 'ME',
          message: 'Presença de fase livre registrada em campanha de Monitoramento para Encerramento.',
          normativeBasis: 'CETESB DD 38/2017 Seção 9',
          remediation:
            'Suspenda o encerramento e reabra intervenção corretiva (PI) para remoção da fase livre.',
        });
      }
    } else if (input.consecutiveCompliantSemiannualCampaigns !== undefined) {
      const count = input.consecutiveCompliantSemiannualCampaigns;
      if (!Number.isInteger(count) || count < 0) {
        blocks.push({
          code: 'BLOCK_INVALID_INPUT_METRIC',
          stage: 'ME',
          message: `Número inválido de campanhas semestrais consecutivas (${String(count)}).`,
          normativeBasis: 'CETESB DD 38/2017 Seção 9',
          remediation: 'Informe consecutiveCompliantSemiannualCampaigns como inteiro >= 0.',
        });
      } else if (count < policy.minConsecutiveSemiannualCampaigns) {
        blocks.push({
          code: 'BLOCK_ME_INSUFFICIENT_CONSECUTIVE_CAMPAIGNS',
          stage: 'ME',
          message: `Encerramento AME -> AR_REABILITADA bloqueado: apenas ${count} de ${policy.minConsecutiveSemiannualCampaigns} campanhas semestrais consecutivas abaixo das metas.`,
          normativeBasis: 'CETESB DD 38/2017 Seção 9',
          remediation: `Execute ao menos ${policy.minConsecutiveSemiannualCampaigns} campanhas semestrais consecutivas abaixo das metas.`,
        });
      }
    } else {
      blocks.push({
        code: 'BLOCK_ME_INSUFFICIENT_CONSECUTIVE_CAMPAIGNS',
        stage: 'ME',
        message: `Encerramento AME -> AR_REABILITADA bloqueado (fail-closed): nenhuma campanha semestral conforme registrada (mínimo exigido: ${policy.minConsecutiveSemiannualCampaigns}).`,
        normativeBasis: 'CETESB DD 38/2017 Seção 9',
        remediation:
          'Registre monitoringCampaigns ou consecutiveCompliantSemiannualCampaigns comprovando >= 2 campanhas semestrais consecutivas conformes.',
      });
    }

    if (input.cmaExceeded === true) {
      blocks.push({
        code: 'BLOCK_ME_TARGET_EXCEEDED_IN_CAMPAIGN',
        stage: 'ME',
        message:
          'Excedência de meta de remediação (CMA) registrada durante o Monitoramento para Encerramento.',
        normativeBasis: 'CETESB DD 38/2017 Seção 9',
        remediation:
          'Avalie rebote e retome intervenção antes de reiniciar o ciclo de encerramento.',
      });
    }

    if (input.hasFreePhase === true) {
      const alreadyHasFreePhaseBlock = blocks.some(
        (b) => b.code === 'BLOCK_ME_FREE_PHASE_DETECTED',
      );
      if (!alreadyHasFreePhaseBlock) {
        blocks.push({
          code: 'BLOCK_ME_FREE_PHASE_DETECTED',
          stage: 'ME',
          message: 'Encerramento bloqueado: presença de fase livre impede reabilitação da área.',
          normativeBasis: 'CETESB DD 38/2017 Seção 9',
          remediation:
            'Elimine completamente a fase livre antes de retomar o monitoramento de encerramento.',
        });
      }
    }

    if (input.plumeTrend === 'increasing') {
      blocks.push({
        code: 'BLOCK_ME_PLUME_EXPANDING_OR_INCREASING',
        stage: 'ME',
        message:
          'Encerramento bloqueado: tendência crescente ou expansão da pluma detectada no monitoramento.',
        normativeBasis: 'CETESB DD 38/2017 Seção 9',
        remediation:
          'Comprove estabilização ou retração da pluma (ou retorne ao PI se houver rebote persistente).',
      });
    }

    if (shadow.invalidMetric) {
      blocks.push({
        code: 'BLOCK_INVALID_LOGICAL_SHADOW_METRIC',
        stage: 'ME',
        message: 'Métrica de Zona de Sombra Lógica inválida na etapa de encerramento.',
        normativeBasis: 'Invariante INV-KRIG-006',
        remediation: 'Forneça uma métrica válida de cobertura espacial.',
      });
    } else if (shadow.openOrExceedsTolerance) {
      blocks.push({
        code: 'BLOCK_ME_LOGICAL_SHADOW_OPEN',
        stage: 'ME',
        message:
          'Encerramento bloqueado: Zona de Sombra Lógica aberta ou acima da tolerância na rede de monitoramento.',
        normativeBasis: 'Invariante INV-KRIG-006; CETESB DD 38/2017 Seção 9',
        remediation:
          'Feche as lacunas espaciais da malha de poços antes de requerer o Termo de Reabilitação.',
      });
    }

    if (
      input.institutionalControlsRequired === true &&
      input.institutionalRestrictionsRegistered !== true
    ) {
      blocks.push({
        code: 'BLOCK_ME_INSTITUTIONAL_REGISTRATION_PENDING',
        stage: 'ME',
        message:
          'Encerramento bloqueado: restrições de uso declaradas ainda não averbadas na matrícula do imóvel.',
        normativeBasis: 'CONAMA 420/2009 Art. 35; CETESB DD 38/2017',
        remediation:
          'Conclua a averbação das medidas de controle institucional na matrícula imobiliária.',
      });
    }

    if (blocks.length === 0) {
      legalStatus = 'AR_REABILITADA';
      closureEligible = true;
      nextStage = null;
      regulatoryDeadlineDays = 0;
      regulatoryDeadlineBasis =
        'CONAMA 420/2009 Art. 35; CETESB DD 38/2017 Seção 9 — área apta ao Termo de Reabilitação para o Uso Declarado.';
    } else {
      legalStatus = 'AME';
      closureEligible = false;
      nextStage = 'ME';
      regulatoryDeadlineDays = policy.standardStageDeadlineDays;
      regulatoryDeadlineBasis =
        'CETESB DD 38/2017 Seção 9 — manutenção do monitoramento semestral até cumprimento integral dos critérios de encerramento (180 dias).';
    }
  }

  const transitionBlocked = blocks.length > 0;
  const blockingCodes = blocks.map((b) => b.code);
  const hasVpAlertOnly =
    legalStatus === 'AN' && (vpAlertCount > 0 || input.hasVpAlert === true);

  const requiredDeliverables = buildDeliverablesForClassification(
    input.currentStage,
    legalStatus,
    emergencyActionRequired,
    hasVpAlertOnly,
  );

  const stageDef = GAC_STAGE_DEFINITIONS[input.currentStage];
  const legalStatusLabel = LEGAL_STATUS_LABELS[legalStatus];

  const humanSummary = transitionBlocked
    ? `Etapa ${input.currentStage} (${stageDef.title}) classificada como ${legalStatus} (${legalStatusLabel}) com ${blocks.length} bloqueio(s) ativo(s) de transição: ${blockingCodes.join(', ')}.`
    : nextStage === null
      ? `Etapa ${input.currentStage} (${stageDef.title}) concluída com classificação final ${legalStatus} (${legalStatusLabel}), sem pendências bloqueantes.`
      : `Etapa ${input.currentStage} (${stageDef.title}) classificada como ${legalStatus} (${legalStatusLabel}), apta a avançar para ${nextStage} (${GAC_STAGE_DEFINITIONS[nextStage].title}) em até ${regulatoryDeadlineDays} dias.`;

  const agentActionHint = transitionBlocked
    ? `BLOCKED:${blockingCodes.join('|')} -> resolva os bloqueios listados em transitionBlocks antes de solicitar transição de ${input.currentStage}.`
    : nextStage === null
      ? `COMPLETE:${legalStatus} -> protocole os entregáveis conclusivos (${requiredDeliverables.map((d) => d.code).join(', ')}).`
      : `READY_FOR:${nextStage} -> preparar transição ${input.currentStage}->${nextStage} dentro de ${regulatoryDeadlineDays} dias.`;

  return {
    schemaVersion: 'ecbt.gac.classification/1.0.0',
    normativeFramework: GAC_NORMATIVE_FRAMEWORK,
    ...(input.siteId !== undefined ? { siteId: input.siteId } : {}),
    ...(input.siteName !== undefined ? { siteName: input.siteName } : {}),
    currentStage: input.currentStage,
    currentStageTitle: stageDef.title,
    legalStatus,
    legalStatusLabel,
    nextStage,
    transitionBlocked,
    transitionBlocks: blocks,
    blockingCodes,
    closureEligible,
    emergencyActionRequired,
    regulatoryDeadlineDays,
    regulatoryDeadlineBasis,
    requiredDeliverables,
    analyticalSummary: {
      totalObservations: observations.length,
      viExceedanceCount,
      vpAlertCount,
      compliantCount,
      exceededSubstances: Array.from(exceededSubstanceSet),
      verdicts,
    },
    logicalShadowRatioPct: shadow.ratioPct,
    ...(closureMonitoringAudit !== undefined ? { closureMonitoringAudit } : {}),
    exposurePathwayGuidance,
    humanSummary,
    agentActionHint,
  };
}

interface TransitionRuleSpec {
  readonly kind:
    | 'sequential_progression'
    | 'conditional_closure'
    | 'conditional_skip_acru'
    | 'contingency_regression';
  readonly requiredEvidence: readonly GacEvidenceCode[];
}

function freezeTransitionRule(rule: TransitionRuleSpec): TransitionRuleSpec {
  return Object.freeze({
    ...rule,
    requiredEvidence: Object.freeze([...rule.requiredEvidence]),
  });
}

const TRANSITION_RULES_MAP: ReadonlyMap<string, TransitionRuleSpec> = new Map<
  string,
  TransitionRuleSpec
>([
  [
    'AP->IC',
    freezeTransitionRule({
      kind: 'sequential_progression',
      requiredEvidence: [
        'EV_AP_HISTORICAL_SURVEY',
        'EV_AP_SITE_INSPECTION',
        'EV_AP_SUSPICION_CONFIRMED',
        'EV_CONCEPTUAL_MODEL_UPDATED',
        'EV_ART_TECHNICAL_RESPONSIBILITY',
      ],
    }),
  ],
  [
    'AP->AN_ENCERRADA',
    freezeTransitionRule({
      kind: 'conditional_closure',
      requiredEvidence: [
        'EV_AP_HISTORICAL_SURVEY',
        'EV_AP_SITE_INSPECTION',
        'EV_AP_NO_SUSPICION_CONFIRMED',
        'EV_ART_TECHNICAL_RESPONSIBILITY',
      ],
    }),
  ],
  [
    'IC->ID',
    freezeTransitionRule({
      kind: 'sequential_progression',
      requiredEvidence: [
        'EV_IC_SAMPLING_PLAN_EXECUTED',
        'EV_LAB_ACCREDITATION_ISO17025',
        'EV_IC_VI_EXCEEDANCE_OR_FREE_PHASE',
        'EV_CONCEPTUAL_MODEL_UPDATED',
        'EV_ART_TECHNICAL_RESPONSIBILITY',
      ],
    }),
  ],
  [
    'IC->AN_ENCERRADA',
    freezeTransitionRule({
      kind: 'conditional_closure',
      requiredEvidence: [
        'EV_IC_SAMPLING_PLAN_EXECUTED',
        'EV_LAB_ACCREDITATION_ISO17025',
        'EV_IC_ALL_SAMPLES_BELOW_VI',
        'EV_ART_TECHNICAL_RESPONSIBILITY',
      ],
    }),
  ],
  [
    'ID->AR',
    freezeTransitionRule({
      kind: 'sequential_progression',
      requiredEvidence: [
        'EV_ID_HORIZONTAL_PLUME_DELIMITED',
        'EV_ID_VERTICAL_PLUME_DELIMITED',
        'EV_ID_LOGICAL_SHADOW_WITHIN_TOLERANCE',
        'EV_ID_HYDROGEOLOGICAL_CHARACTERIZATION',
        'EV_ID_MASS_ESTIMATION_COMPLETED',
        'EV_LAB_ACCREDITATION_ISO17025',
        'EV_CONCEPTUAL_MODEL_UPDATED',
        'EV_ART_TECHNICAL_RESPONSIBILITY',
      ],
    }),
  ],
  [
    'AR->PI',
    freezeTransitionRule({
      kind: 'sequential_progression',
      requiredEvidence: [
        'EV_AR_EXPOSURE_PATHWAYS_ASSESSED',
        'EV_AR_RISK_QUANTIFICATION_COMPLETED',
        'EV_AR_CMAS_DEFINED',
        'EV_AR_RISK_CONFIRMED_REQUIRES_PI',
        'EV_CONCEPTUAL_MODEL_UPDATED',
        'EV_ART_TECHNICAL_RESPONSIBILITY',
      ],
    }),
  ],
  [
    'AR->ME',
    freezeTransitionRule({
      kind: 'conditional_skip_acru',
      requiredEvidence: [
        'EV_AR_EXPOSURE_PATHWAYS_ASSESSED',
        'EV_AR_RISK_QUANTIFICATION_COMPLETED',
        'EV_AR_CMAS_DEFINED',
        'EV_AR_ACCEPTABLE_RISK_FOR_DECLARED_USE',
        'EV_CONCEPTUAL_MODEL_UPDATED',
        'EV_ART_TECHNICAL_RESPONSIBILITY',
      ],
    }),
  ],
  [
    'AR->ID',
    freezeTransitionRule({
      kind: 'contingency_regression',
      requiredEvidence: [
        'EV_CONTINGENCY_DELINEATION_GAP_FOUND',
        'EV_ART_TECHNICAL_RESPONSIBILITY',
      ],
    }),
  ],
  [
    'PI->ME',
    freezeTransitionRule({
      kind: 'sequential_progression',
      requiredEvidence: [
        'EV_PI_INTERVENTION_PLAN_APPROVED',
        'EV_PI_REMEDIATION_TARGETS_ACHIEVED',
        'EV_PI_NO_FREE_PHASE_REMAINING',
        'EV_PI_INSTITUTIONAL_CONTROLS_READY',
        'EV_LAB_ACCREDITATION_ISO17025',
        'EV_ART_TECHNICAL_RESPONSIBILITY',
      ],
    }),
  ],
  [
    'ME->AR_REABILITADA',
    freezeTransitionRule({
      kind: 'conditional_closure',
      requiredEvidence: [
        'EV_ME_TWO_CONSECUTIVE_SEMIANNUAL_COMPLIANT',
        'EV_ME_PLUME_STABLE_OR_SHRINKING',
        'EV_ME_LOGICAL_SHADOW_WITHIN_TOLERANCE',
        'EV_ME_INSTITUTIONAL_RESTRICTIONS_REGISTERED',
        'EV_ME_CLOSURE_REPORT_SUBMITTED',
        'EV_LAB_ACCREDITATION_ISO17025',
        'EV_ART_TECHNICAL_RESPONSIBILITY',
      ],
    }),
  ],
  [
    'ME->PI',
    freezeTransitionRule({
      kind: 'contingency_regression',
      requiredEvidence: [
        'EV_CONTINGENCY_REBOUND_DETECTED',
        'EV_ART_TECHNICAL_RESPONSIBILITY',
      ],
    }),
  ],
]);

function resolveSatisfiedEvidenceSet(
  checklist: GacEvidenceChecklist,
): ReadonlySet<GacEvidenceCode> {
  const satisfied = new Set<GacEvidenceCode>();

  if (checklist.completedCodes !== undefined) {
    for (const code of checklist.completedCodes) {
      if (Object.prototype.hasOwnProperty.call(GAC_EVIDENCE_CATALOG, code)) {
        satisfied.add(code);
      }
    }
  }

  if (checklist.flags !== undefined) {
    for (const code of GAC_EVIDENCE_CODES) {
      const flagVal = checklist.flags[code];
      if (flagVal === true) {
        satisfied.add(code);
      } else if (flagVal === false) {
        satisfied.delete(code);
      }
    }
  }

  const metrics = checklist.metrics;
  if (metrics !== undefined) {
    const maxShadow =
      metrics.maxLogicalShadowRatioPct !== undefined &&
      Number.isFinite(metrics.maxLogicalShadowRatioPct) &&
      metrics.maxLogicalShadowRatioPct >= 0 &&
      metrics.maxLogicalShadowRatioPct <= 100
        ? metrics.maxLogicalShadowRatioPct
        : DEFAULT_GAC_POLICY.maxLogicalShadowRatioPct;

    if (
      metrics.plumeHorizontalDelimited === true &&
      checklist.flags?.EV_ID_HORIZONTAL_PLUME_DELIMITED !== false
    ) {
      satisfied.add('EV_ID_HORIZONTAL_PLUME_DELIMITED');
    } else if (metrics.plumeHorizontalDelimited === false) {
      satisfied.delete('EV_ID_HORIZONTAL_PLUME_DELIMITED');
    }

    if (
      metrics.plumeVerticalDelimited === true &&
      checklist.flags?.EV_ID_VERTICAL_PLUME_DELIMITED !== false
    ) {
      satisfied.add('EV_ID_VERTICAL_PLUME_DELIMITED');
    } else if (metrics.plumeVerticalDelimited === false) {
      satisfied.delete('EV_ID_VERTICAL_PLUME_DELIMITED');
    }

    const shadowViolated =
      metrics.logicalShadowOpen === true ||
      (metrics.logicalShadowRatioPct !== undefined &&
        (!Number.isFinite(metrics.logicalShadowRatioPct) ||
          metrics.logicalShadowRatioPct < 0 ||
          metrics.logicalShadowRatioPct > maxShadow));

    const shadowExplicitlyClean =
      !shadowViolated &&
      (metrics.logicalShadowOpen === false ||
        (metrics.logicalShadowRatioPct !== undefined &&
          Number.isFinite(metrics.logicalShadowRatioPct) &&
          metrics.logicalShadowRatioPct >= 0 &&
          metrics.logicalShadowRatioPct <= maxShadow));

    if (shadowViolated) {
      satisfied.delete('EV_ID_LOGICAL_SHADOW_WITHIN_TOLERANCE');
      satisfied.delete('EV_ME_LOGICAL_SHADOW_WITHIN_TOLERANCE');
    } else if (shadowExplicitlyClean) {
      if (checklist.flags?.EV_ID_LOGICAL_SHADOW_WITHIN_TOLERANCE !== false) {
        satisfied.add('EV_ID_LOGICAL_SHADOW_WITHIN_TOLERANCE');
      }
      if (checklist.flags?.EV_ME_LOGICAL_SHADOW_WITHIN_TOLERANCE !== false) {
        satisfied.add('EV_ME_LOGICAL_SHADOW_WITHIN_TOLERANCE');
      }
    }

    const minCampaigns =
      metrics.minConsecutiveCompliantCampaigns !== undefined &&
      Number.isInteger(metrics.minConsecutiveCompliantCampaigns) &&
      metrics.minConsecutiveCompliantCampaigns >=
        DEFAULT_GAC_POLICY.minConsecutiveSemiannualCampaigns
        ? metrics.minConsecutiveCompliantCampaigns
        : DEFAULT_GAC_POLICY.minConsecutiveSemiannualCampaigns;

    const minInterval =
      metrics.minRequiredCampaignIntervalDays !== undefined &&
      Number.isFinite(metrics.minRequiredCampaignIntervalDays) &&
      metrics.minRequiredCampaignIntervalDays > 0
        ? metrics.minRequiredCampaignIntervalDays
        : DEFAULT_GAC_POLICY.minSemiannualIntervalDays;

    const intervalFailed =
      metrics.minCampaignIntervalDaysObserved !== undefined &&
      (!Number.isFinite(metrics.minCampaignIntervalDaysObserved) ||
        metrics.minCampaignIntervalDaysObserved < minInterval);

    if (metrics.consecutiveCompliantSemiannualCampaigns !== undefined) {
      const count = metrics.consecutiveCompliantSemiannualCampaigns;
      if (!Number.isInteger(count) || count < minCampaigns || intervalFailed) {
        satisfied.delete('EV_ME_TWO_CONSECUTIVE_SEMIANNUAL_COMPLIANT');
      } else if (checklist.flags?.EV_ME_TWO_CONSECUTIVE_SEMIANNUAL_COMPLIANT !== false) {
        satisfied.add('EV_ME_TWO_CONSECUTIVE_SEMIANNUAL_COMPLIANT');
      }
    } else if (intervalFailed) {
      satisfied.delete('EV_ME_TWO_CONSECUTIVE_SEMIANNUAL_COMPLIANT');
    }

    if (metrics.hasFreePhase === true) {
      satisfied.delete('EV_PI_NO_FREE_PHASE_REMAINING');
      satisfied.delete('EV_IC_ALL_SAMPLES_BELOW_VI');
      satisfied.delete('EV_AR_ACCEPTABLE_RISK_FOR_DECLARED_USE');
      satisfied.delete('EV_ME_TWO_CONSECUTIVE_SEMIANNUAL_COMPLIANT');
    }

    if (metrics.plumeTrend === 'increasing') {
      satisfied.delete('EV_ME_PLUME_STABLE_OR_SHRINKING');
    } else if (
      (metrics.plumeTrend === 'stable' || metrics.plumeTrend === 'decreasing') &&
      checklist.flags?.EV_ME_PLUME_STABLE_OR_SHRINKING !== false
    ) {
      satisfied.add('EV_ME_PLUME_STABLE_OR_SHRINKING');
    }
  }

  return satisfied;
}

export function evaluateGacStageTransition(
  currentStage: GacStage,
  targetStage: GacTransitionTarget,
  evidenceChecklist: GacEvidenceChecklist,
): GacStageTransitionResult {
  if (!isValidGacStage(currentStage) || !isValidTransitionTarget(targetStage)) {
    return {
      schemaVersion: 'ecbt.gac.transition/1.0.0',
      allowed: false,
      currentStage,
      targetStage,
      transitionKind: 'prohibited_transition',
      reasonCode: 'INVALID_STAGE_INPUT',
      skippedStages: [],
      requiredEvidenceCodes: [],
      satisfiedEvidenceCodes: [],
      missingEvidenceCodes: ['INVALID_GAC_STAGE_IDENTIFIER'],
      missingEvidenceDetails: [
        {
          code: 'INVALID_GAC_STAGE_IDENTIFIER',
          label:
            'Identificador de etapa GAC não reconhecido no fluxo CONAMA 420 / CETESB DD 38/2017',
          normativeBasis: GAC_NORMATIVE_FRAMEWORK,
          remediation:
            'Utilize exclusivamente etapas canônicas: AP, IC, ID, AR, PI, ME (ou destinos AR_REABILITADA / AN_ENCERRADA).',
        },
      ],
      humanSummary: `Transição bloqueada (fail-closed): etapa de origem "${String(currentStage)}" ou destino "${String(targetStage)}" inválida.`,
      agentActionHint: 'FIX_STAGE_ENUM -> forneça currentStage em [AP,IC,ID,AR,PI,ME].',
    };
  }

  if (currentStage === targetStage) {
    return {
      schemaVersion: 'ecbt.gac.transition/1.0.0',
      allowed: false,
      currentStage,
      targetStage,
      transitionKind: 'noop_same_stage',
      reasonCode: 'TRANSITION_SAME_STAGE',
      skippedStages: [],
      requiredEvidenceCodes: [],
      satisfiedEvidenceCodes: [],
      missingEvidenceCodes: ['TRANSITION_TARGET_EQUALS_CURRENT_STAGE'],
      missingEvidenceDetails: [
        {
          code: 'TRANSITION_TARGET_EQUALS_CURRENT_STAGE',
          label: `A etapa de destino (${targetStage}) coincide com a etapa atual (${currentStage})`,
          normativeBasis: GAC_NORMATIVE_FRAMEWORK,
          remediation: 'Selecione a próxima etapa legal válida na máquina de estados GAC.',
        },
      ],
      humanSummary: `Nenhuma transição executada: origem e destino são idênticos (${currentStage}).`,
      agentActionHint: `SELECT_NEXT_STAGE -> escolha o próximo estágio após ${currentStage}.`,
    };
  }

  const ruleKey = `${currentStage}->${targetStage}`;
  const rule = TRANSITION_RULES_MAP.get(ruleKey);

  if (rule === undefined) {
    const currentIdx = STAGE_ORDER_MAP[currentStage];
    const targetIdx =
      targetStage === 'AR_REABILITADA'
        ? GAC_STAGES.length
        : targetStage === 'AN_ENCERRADA'
          ? -1
          : STAGE_ORDER_MAP[targetStage];

    const skippedStages: GacStage[] = [];
    if (targetIdx > currentIdx + 1) {
      for (let i = currentIdx + 1; i < Math.min(targetIdx, GAC_STAGES.length); i += 1) {
        const skipped = GAC_STAGES[i];
        if (skipped !== undefined) {
          skippedStages.push(skipped);
        }
      }
    }

    const isSkip = skippedStages.length > 0;
    const missingCodes: string[] = [];
    const missingDetails: {
      readonly code: string;
      readonly label: string;
      readonly normativeBasis: string;
      readonly remediation: string;
    }[] = [];

    if (isSkip) {
      for (const skipped of skippedStages) {
        const skipCode = `STAGE_SKIP_PROHIBITED_${skipped}_REQUIRED`;
        missingCodes.push(skipCode);
        missingDetails.push({
          code: skipCode,
          label: `Etapa obrigatória ${skipped} (${GAC_STAGE_DEFINITIONS[skipped].title}) não pode ser pulada`,
          normativeBasis: GAC_STAGE_DEFINITIONS[skipped].normativeBasis,
          remediation: `Execute e conclua integralmente a etapa ${skipped} (${GAC_STAGE_DEFINITIONS[skipped].title}) antes de avançar para ${targetStage}.`,
        });
      }
    } else {
      const code = 'PROHIBITED_STAGE_TRANSITION';
      missingCodes.push(code);
      missingDetails.push({
        code,
        label: `Transição direta ${currentStage} -> ${targetStage} não permitida na máquina de estados GAC`,
        normativeBasis: GAC_NORMATIVE_FRAMEWORK,
        remediation:
          'Siga a sequência legal das 6 etapas (AP -> IC -> ID -> AR -> PI -> ME -> AR_REABILITADA) ou os caminhos condicionais autorizados.',
      });
    }

    const nextExpectedStage = GAC_STAGES[currentIdx + 1];
    const nextHint =
      nextExpectedStage !== undefined ? nextExpectedStage : 'AR_REABILITADA';

    return {
      schemaVersion: 'ecbt.gac.transition/1.0.0',
      allowed: false,
      currentStage,
      targetStage,
      transitionKind: isSkip ? 'prohibited_skip' : 'prohibited_transition',
      reasonCode: isSkip ? 'STAGE_SKIP_PROHIBITED' : 'UNSUPPORTED_STAGE_TRANSITION',
      skippedStages,
      requiredEvidenceCodes: [],
      satisfiedEvidenceCodes: [],
      missingEvidenceCodes: missingCodes,
      missingEvidenceDetails: missingDetails,
      humanSummary: isSkip
        ? `Transição bloqueada (fail-closed): proibido saltar de ${currentStage} para ${targetStage} pulando a(s) etapa(s) obrigatória(s) ${skippedStages.join(', ')}.`
        : `Transição bloqueada (fail-closed): caminho ${currentStage} -> ${targetStage} não é permitido pelas normas CONAMA 420/2009 e CETESB DD 38/2017.`,
      agentActionHint: `TRANSITION_DENIED -> avance primeiro para ${nextHint} com as evidências exigidas.`,
    };
  }

  const satisfiedSet = resolveSatisfiedEvidenceSet(evidenceChecklist);
  const satisfiedEvidenceCodes: GacEvidenceCode[] = [];
  const missingEvidenceCodes: string[] = [];
  const missingEvidenceDetails: {
    readonly code: string;
    readonly label: string;
    readonly normativeBasis: string;
    readonly remediation: string;
  }[] = [];

  for (const reqCode of rule.requiredEvidence) {
    if (satisfiedSet.has(reqCode)) {
      satisfiedEvidenceCodes.push(reqCode);
    } else {
      const def = GAC_EVIDENCE_CATALOG[reqCode];
      missingEvidenceCodes.push(reqCode);
      missingEvidenceDetails.push({
        code: def.code,
        label: def.label,
        normativeBasis: def.normativeBasis,
        remediation: def.remediation,
      });
    }
  }

  const allowed = missingEvidenceCodes.length === 0;

  return {
    schemaVersion: 'ecbt.gac.transition/1.0.0',
    allowed,
    currentStage,
    targetStage,
    transitionKind: rule.kind,
    reasonCode: allowed ? 'TRANSITION_ALLOWED' : 'MISSING_REQUIRED_EVIDENCE',
    skippedStages: rule.kind === 'conditional_skip_acru' ? ['PI'] : [],
    requiredEvidenceCodes: rule.requiredEvidence,
    satisfiedEvidenceCodes,
    missingEvidenceCodes,
    missingEvidenceDetails,
    humanSummary: allowed
      ? `Transição ${currentStage} -> ${targetStage} autorizada (${satisfiedEvidenceCodes.length}/${rule.requiredEvidence.length} evidências comprovadas).`
      : `Transição ${currentStage} -> ${targetStage} bloqueada (fail-closed): faltam ${missingEvidenceCodes.length} evidência(s) obrigatória(s) (${missingEvidenceCodes.join(', ')}).`,
    agentActionHint: allowed
      ? `PROCEED:${currentStage}->${targetStage}`
      : `COLLECT_EVIDENCE:${missingEvidenceCodes.join('|')}`,
  };
}
