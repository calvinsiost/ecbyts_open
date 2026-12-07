// AGPL-3.0-only — Clean-room universal multi-sector domain catalog & open digital twin builder for ecbyts-zero.

import type {
  AnalyticalObservation,
  GhgActivityInput,
  LcaStageInput,
  LicenseConditionItem,
  TwinElement,
  TwinProjectSnapshot,
  VerticalDomainId,
} from '../contracts/types.ts';
import {
  SHOWCASE_CASES_CATALOG,
  type ShowcaseAtmospherePreset,
  type ShowcaseCaseEntry,
  type ShowcaseCaseId,
  type ShowcaseRouteFlow,
  type ShowcaseScenarioHighlight,
  type ShowcaseTerrainStyle,
} from './showcaseCasesAndSystemicLens.ts';

export type SectorMacroGroupId =
  | 'subsoil_water'
  | 'industry_energy'
  | 'territory_cities'
  | 'people_esg'
  | 'open_custom';

export interface SectorMacroGroupEntry {
  readonly id: SectorMacroGroupId;
  readonly labelPtBr: string;
  readonly shortLabelPtBr: string;
  readonly descriptionPtBr: string;
  readonly accentHex: string;
}

export type UniversalSectorId =
  | 'contaminated_sites'
  | 'sanitation_water_eta_ete'
  | 'watersheds_hydrology'
  | 'geotech_dams'
  | 'rare_earths_mining'
  | 'ai_datacenters_critical'
  | 'renewable_energy_bess_h2'
  | 'chemical_petrochemical'
  | 'solid_waste_circular'
  | 'ports_logistics_linear'
  | 'atmospheric_noise_air'
  | 'agro_carbon_mrv'
  | 'forestry_biodiversity_eudr'
  | 'urban_cities_microclimate'
  | 'construction_bim_env'
  | 'occupational_ohs'
  | 'esg_licensing_diligence'
  | 'coastal_marine_aquaculture'
  | 'custom_any_sector';

export type UniversalReferenceModelId =
  | ShowcaseCaseId
  | 'terras_raras_beneficiamento'
  | 'bacia_hidrografica_cnrh'
  | 'parque_solar_bess_h2'
  | 'aterro_sanitario_biogas'
  | 'porto_terminal_costeiro'
  | 'polo_quimico_petroquimico'
  | 'fazenda_ilpf_carbono_mrv'
  | 'rodovia_obra_linear_fauna'
  | 'barragem_rejeitos_piezometria'
  | 'planta_industrial_sst_ruido';

export interface UniversalSectorEntry {
  readonly sectorId: UniversalSectorId;
  readonly macroGroup: SectorMacroGroupId;
  readonly labelPtBr: string;
  readonly shortTagPtBr: string;
  readonly descriptionPtBr: string;
  readonly coreVertical: VerticalDomainId;
  readonly defaultTerrainStyle: ShowcaseTerrainStyle;
  readonly defaultAtmospherePreset: ShowcaseAtmospherePreset;
  readonly applicableNorms: readonly string[];
  readonly suggestedShowcaseId?: UniversalReferenceModelId;
}

export interface UniversalReferenceExecutiveMetrics {
  readonly tenYearBalanceBrl: number;
  readonly co2eAbatementTonYr: number;
  readonly naturalCapitalBrl: number;
  readonly primaryKpiLabelPtBr: string;
  readonly primaryKpiValuePtBr: string;
}

export interface UniversalReferenceModelEntry extends Omit<ShowcaseCaseEntry, 'caseId'> {
  readonly caseId: UniversalReferenceModelId;
  readonly sectorId: UniversalSectorId;
  readonly secondarySectorIds: readonly UniversalSectorId[];
  readonly macroGroup: SectorMacroGroupId;
  readonly tags: readonly string[];
  readonly isClassicShowcase: boolean;
  readonly executiveMetrics: UniversalReferenceExecutiveMetrics;
}

export interface UniversalReferenceModelFilterOptions {
  readonly macroGroup?: string;
  readonly sectorId?: string;
  readonly query?: string;
}

export interface UniversalSectorStarterBundle {
  readonly snapshot: TwinProjectSnapshot;
  readonly terrainStyle: ShowcaseTerrainStyle;
  readonly atmospherePreset: ShowcaseAtmospherePreset;
  readonly routeFlows: readonly ShowcaseRouteFlow[];
  readonly sectorEntry: UniversalSectorEntry;
}

// ---------------------------------------------------------------------------
// 1. Five Macro-Groups covering Environmental, Territorial, Industrial & ESG
// ---------------------------------------------------------------------------

export const SECTOR_MACRO_GROUPS: readonly SectorMacroGroupEntry[] = Object.freeze([
  Object.freeze({
    id: 'subsoil_water',
    labelPtBr: 'Meio Físico, Água & Saneamento',
    shortLabelPtBr: 'Água & Meio Físico',
    descriptionPtBr:
      'Áreas contaminadas (GAC), saneamento básico (ETA/ETE e reúso), gestão de bacias hidrográficas e estabilidade geotécnica de barragens e taludes.',
    accentHex: '#0284c7',
  }),
  Object.freeze({
    id: 'industry_energy',
    labelPtBr: 'Indústria, Energia & Infraestrutura',
    shortLabelPtBr: 'Indústria & Energia',
    descriptionPtBr:
      'Terras raras e mineração, data centers IA, energia solar/eólica + BESS + hidrogênio, plantas químicas, resíduos sólidos, portos, rodovias e qualidade do ar.',
    accentHex: '#d97706',
  }),
  Object.freeze({
    id: 'territory_cities',
    labelPtBr: 'Território, Clima, Natureza & Cidades',
    shortLabelPtBr: 'Território & Clima',
    descriptionPtBr:
      'Agropecuária e carbono no solo (MRV — Medição, Relato e Verificação), florestas e EUDR, floresta urbana, construção civil com BIM ambiental e zonas costeiras.',
    accentHex: '#059669',
  }),
  Object.freeze({
    id: 'people_esg',
    labelPtBr: 'Pessoas, SST & Governança ESG',
    shortLabelPtBr: 'SST & ESG',
    descriptionPtBr:
      'Saúde e Segurança do Trabalho (NRs, ruído, calor e ergonomia), licenciamento ambiental (LP/LI/LO), due diligence e autodeclarações ambientais ISO 14021 (1ª parte).',
    accentHex: '#7c3aed',
  }),
  Object.freeze({
    id: 'open_custom',
    labelPtBr: 'Empreendimento Livre / Qualquer Setor',
    shortLabelPtBr: 'Setor Livre',
    descriptionPtBr:
      'Construtor aberto para modelar em 3D qualquer empreendimento — hospitais, aeroportos, vinícolas, campi universitários, parques logísticos ou operações sob medida.',
    accentHex: '#0f766e',
  }),
]);

// ---------------------------------------------------------------------------
// 2. Universal 19-Sector Catalog (18 Concrete Sectors + custom_any_sector)
// ---------------------------------------------------------------------------

export const UNIVERSAL_SECTOR_CATALOG: readonly UniversalSectorEntry[] = Object.freeze([
  Object.freeze({
    sectorId: 'contaminated_sites',
    macroGroup: 'subsoil_water',
    labelPtBr: 'Áreas Contaminadas & Remediação (GAC)',
    shortTagPtBr: 'GAC & Subsolo',
    descriptionPtBr:
      'Investigação ambiental, modelagem 3D de plumas dissolvidas ou fase densa (DNAPL), poços piezométricos e planos de intervenção sob CONAMA 420 e CETESB DD 125.',
    coreVertical: 'contaminated_sites',
    defaultTerrainStyle: 'industrial_site',
    defaultAtmospherePreset: 'flat',
    applicableNorms: Object.freeze([
      'CONAMA 420/2009',
      'CETESB DD 125/2021',
      'ABNT NBR 15515',
      'ABNT NBR 15495',
    ]),
    suggestedShowcaseId: 'posto_btex_dnapl',
  }),
  Object.freeze({
    sectorId: 'sanitation_water_eta_ete',
    macroGroup: 'subsoil_water',
    labelPtBr: 'Saneamento (ETA, ETE & Reúso)',
    shortTagPtBr: 'ETA / ETE',
    descriptionPtBr:
      'Estações de tratamento de água (ETA) e esgoto (ETE), reatores UASB, clarificadores, aeração, aproveitamento energético de biogás e reúso industrial.',
    coreVertical: 'contaminated_sites',
    defaultTerrainStyle: 'sanitation_aerial',
    defaultAtmospherePreset: 'aerial',
    applicableNorms: Object.freeze([
      'CONAMA 430/2011',
      'Portaria GM/MS 888/2021',
      'ABNT NBR 12209',
      'Lei 14.026/2020 (Marco do Saneamento)',
    ]),
    suggestedShowcaseId: 'saneamento_eta_ete',
  }),
  Object.freeze({
    sectorId: 'watersheds_hydrology',
    macroGroup: 'subsoil_water',
    labelPtBr: 'Bacias Hidrográficas & Recursos Hídricos (CNRH/ANA)',
    shortTagPtBr: 'Bacias & ANA',
    descriptionPtBr:
      'Balanço hídrico de bacias, captação e outorga (ANA/CNRH), enquadramento de corpos d’água, controle de cheias, sedimentos e restauração de mata ciliar.',
    coreVertical: 'contaminated_sites',
    defaultTerrainStyle: 'sanitation_aerial',
    defaultAtmospherePreset: 'aerial',
    applicableNorms: Object.freeze([
      'Lei 9.433/1997 (PNRH)',
      'CONAMA 357/2005',
      'Resoluções CNRH / ANA',
      'ABNT NBR ISO 14046 (Pegada Hídrica)',
    ]),
    suggestedShowcaseId: 'bacia_hidrografica_cnrh',
  }),
  Object.freeze({
    sectorId: 'geotech_dams',
    macroGroup: 'subsoil_water',
    labelPtBr: 'Geotecnia, Barragens & Taludes',
    shortTagPtBr: 'Geotecnia & Barragens',
    descriptionPtBr:
      'Instrumentação geotécnica 3D de maciços, piezômetros de corda vibrante, inclinômetros, fator de segurança de taludes e monitoramento de barragens.',
    coreVertical: 'geotech_dams',
    defaultTerrainStyle: 'mine_relief',
    defaultAtmospherePreset: 'cartographic',
    applicableNorms: Object.freeze([
      'Lei 12.334/2010 (PNSB)',
      'Resolução ANM 95/2022',
      'ABNT NBR 13028',
      'Padrão Global GISTM',
    ]),
    suggestedShowcaseId: 'barragem_rejeitos_piezometria',
  }),
  Object.freeze({
    sectorId: 'rare_earths_mining',
    macroGroup: 'industry_energy',
    labelPtBr: 'Terras Raras, Mineração & Beneficiamento',
    shortTagPtBr: 'Terras Raras & Mineração',
    descriptionPtBr:
      'Lavra, hidrometalurgia e lixiviação de terras raras e minerais críticos, empilhamento de rejeito filtrado a seco, balanço hídrico e controle NORM/poeira.',
    coreVertical: 'mining_aggregates',
    defaultTerrainStyle: 'mine_relief',
    defaultAtmospherePreset: 'golden_hour',
    applicableNorms: Object.freeze([
      'NR-22 (Segurança na Mineração)',
      'Resolução ANM 95/2022',
      'CNEN NN 4.01 (NORM/TENORM)',
      'CONAMA 420/2009',
      'ABNT NBR ISO 14064-1',
    ]),
    suggestedShowcaseId: 'terras_raras_beneficiamento',
  }),
  Object.freeze({
    sectorId: 'ai_datacenters_critical',
    macroGroup: 'industry_energy',
    labelPtBr: 'Data Centers IA & Infraestrutura Crítica',
    shortTagPtBr: 'Data Centers IA',
    descriptionPtBr:
      'Infraestrutura de alta densidade (PUE/WUE), subestações 230 kV, bancos de baterias BESS, resfriamento líquido/adiabático, tanques UST e proteção de aquífero.',
    coreVertical: 'atmospheric_emissions',
    defaultTerrainStyle: 'datacenter_aerial',
    defaultAtmospherePreset: 'aerial',
    applicableNorms: Object.freeze([
      'ISO/IEC 30134-2 (PUE)',
      'ISO/IEC 30134-9 (WUE)',
      'CONAMA 273/2000 (UST)',
      'ABNT NBR 10151 (Ruído)',
      'ABNT NBR ISO 14064-1',
    ]),
    suggestedShowcaseId: 'datacenter_ia',
  }),
  Object.freeze({
    sectorId: 'renewable_energy_bess_h2',
    macroGroup: 'industry_energy',
    labelPtBr: 'Energia Renovável, BESS & Hidrogênio',
    shortTagPtBr: 'Solar, BESS & H₂',
    descriptionPtBr:
      'Usinas solares e eólicas, armazenamento em baterias (BESS), eletrólise para hidrogênio de baixa emissão, pegada hídrica e Avaliação do Ciclo de Vida (ACV).',
    coreVertical: 'atmospheric_emissions',
    defaultTerrainStyle: 'datacenter_aerial',
    defaultAtmospherePreset: 'golden_hour',
    applicableNorms: Object.freeze([
      'Lei 14.948/2024 (Marco do Hidrogênio)',
      'NFPA 855 (Segurança BESS)',
      'ABNT NBR ISO 14064-1',
      'ABNT NBR ISO 14040/14044 (ACV)',
    ]),
    suggestedShowcaseId: 'parque_solar_bess_h2',
  }),
  Object.freeze({
    sectorId: 'chemical_petrochemical',
    macroGroup: 'industry_energy',
    labelPtBr: 'Indústria Química, Petroquímica & Manufatura',
    shortTagPtBr: 'Química & Manufatura',
    descriptionPtBr:
      'Parques de tancagem, bacias de contenção, flares com recuperação de gás, tratamento de efluentes industriais, vapores orgânicos (COV) e gestão de passivos.',
    coreVertical: 'contaminated_sites',
    defaultTerrainStyle: 'industrial_site',
    defaultAtmospherePreset: 'aerial',
    applicableNorms: Object.freeze([
      'NR-20 (Inflamáveis e Combustíveis)',
      'CONAMA 420/2009',
      'CONAMA 430/2011',
      'CONAMA 491/2018',
      'ABNT NBR ISO 14001',
    ]),
    suggestedShowcaseId: 'polo_quimico_petroquimico',
  }),
  Object.freeze({
    sectorId: 'solid_waste_circular',
    macroGroup: 'industry_energy',
    labelPtBr: 'Resíduos Sólidos, Aterros & Economia Circular',
    shortTagPtBr: 'Resíduos & Circular',
    descriptionPtBr:
      'Aterros sanitários impermeabilizados, drenagem e tratamento de chorume, captura de biogás/biometano, centrais de triagem e rastreabilidade de resíduos.',
    coreVertical: 'contaminated_sites',
    defaultTerrainStyle: 'industrial_site',
    defaultAtmospherePreset: 'cartographic',
    applicableNorms: Object.freeze([
      'Lei 12.305/2010 (PNRS)',
      'ABNT NBR 13896 (Aterros)',
      'ABNT NBR 10004 (Classificação)',
      'ABNT NBR ISO 14064-1',
    ]),
    suggestedShowcaseId: 'aterro_sanitario_biogas',
  }),
  Object.freeze({
    sectorId: 'ports_logistics_linear',
    macroGroup: 'industry_energy',
    labelPtBr: 'Portos, Rodovias, Ferrovias & Obras Lineares',
    shortTagPtBr: 'Portos & Obras Lineares',
    descriptionPtBr:
      'Terminais portuários, dragagem de sedimentos, rodovias e ferrovias com drenagem pluvial, barreiras acústicas, taludes e passagens de fauna.',
    coreVertical: 'geotech_dams',
    defaultTerrainStyle: 'sanitation_aerial',
    defaultAtmospherePreset: 'aerial',
    applicableNorms: Object.freeze([
      'CONAMA 454/2012 (Dragagem)',
      'Portaria MMA 421/2011 (Obras Lineares)',
      'MARPOL 73/78',
      'ABNT NBR 10151 (Ruído)',
    ]),
    suggestedShowcaseId: 'rodovia_obra_linear_fauna',
  }),
  Object.freeze({
    sectorId: 'atmospheric_noise_air',
    macroGroup: 'industry_energy',
    labelPtBr: 'Emissões Atmosféricas, Ruído & Qualidade do Ar',
    shortTagPtBr: 'Ar & Ruído',
    descriptionPtBr:
      'Dispersão atmosférica de fontes fixas e fugitivas (PM10, PM2.5, NOₓ, SO₂, COV), inventário GEE (ISO 14064-1), mapas de ruído ambiental e sensores contínuos.',
    coreVertical: 'atmospheric_emissions',
    defaultTerrainStyle: 'industrial_site',
    defaultAtmospherePreset: 'aerial',
    applicableNorms: Object.freeze([
      'CONAMA 491/2018 (Qualidade do Ar)',
      'CONAMA 382/2006 (Fontes Fixas)',
      'ABNT NBR 10151:2019 (Ruído)',
      'ABNT NBR ISO 14064-1',
    ]),
    suggestedShowcaseId: 'planta_industrial_sst_ruido',
  }),
  Object.freeze({
    sectorId: 'agro_carbon_mrv',
    macroGroup: 'territory_cities',
    labelPtBr: 'Agropecuária, Pecuária & Carbono (MRV)',
    shortTagPtBr: 'Agro & Carbono MRV',
    descriptionPtBr:
      'Sistemas ILPF (Integração Lavoura-Pecuária-Floresta), estoque de carbono no solo, biodigestão de dejetos, balanço de metano entérico e MRV auditável.',
    coreVertical: 'agro_carbon_mrv',
    defaultTerrainStyle: 'urban_forest',
    defaultAtmospherePreset: 'golden_hour',
    applicableNorms: Object.freeze([
      'ABNT NBR ISO 14064-1/2 (MRV)',
      'Lei 12.651/2012 (Código Florestal / CAR)',
      'IPCC 2019 AFOLU',
      'Plano ABC+',
    ]),
    suggestedShowcaseId: 'fazenda_ilpf_carbono_mrv',
  }),
  Object.freeze({
    sectorId: 'forestry_biodiversity_eudr',
    macroGroup: 'territory_cities',
    labelPtBr: 'Florestas, Biodiversidade & EUDR',
    shortTagPtBr: 'Florestas & EUDR',
    descriptionPtBr:
      'Rastreabilidade de polígonos livres de desmatamento (Regulamento Europeu EUDR), corredores ecológicos, restauração nativa (PRAD) e avaliação de capital natural.',
    coreVertical: 'agro_carbon_mrv',
    defaultTerrainStyle: 'urban_forest',
    defaultAtmospherePreset: 'aerial',
    applicableNorms: Object.freeze([
      'Regulamento UE 2023/1115 (EUDR)',
      'Lei 12.651/2012 (CAR / APP / RL)',
      'CONAMA 429/2011 (Restauração)',
      'TNFD (Riscos ligados à Natureza)',
    ]),
    suggestedShowcaseId: 'floresta_urbana',
  }),
  Object.freeze({
    sectorId: 'urban_cities_microclimate',
    macroGroup: 'territory_cities',
    labelPtBr: 'Cidades, Floresta Urbana & Microclima',
    shortTagPtBr: 'Cidades & Microclima',
    descriptionPtBr:
      'Soluções Baseadas na Natureza (SBN), parques lineares, jardins de chuva, combate a ilhas de calor urbanas e sensores IoT de conforto térmico e drenagem.',
    coreVertical: 'agro_carbon_mrv',
    defaultTerrainStyle: 'urban_forest',
    defaultAtmospherePreset: 'aerial',
    applicableNorms: Object.freeze([
      'Lei 10.257/2001 (Estatuto da Cidade)',
      'ABNT NBR 16246 (Florestas Urbanas)',
      'ISO 37120 (Indicadores Urbanos)',
      'Padrão Global IUCN de SBN',
    ]),
    suggestedShowcaseId: 'floresta_urbana',
  }),
  Object.freeze({
    sectorId: 'construction_bim_env',
    macroGroup: 'territory_cities',
    labelPtBr: 'Construção Civil, Edificações & BIM Ambiental',
    shortTagPtBr: 'Construção & BIM',
    descriptionPtBr:
      'Canteiros de obras, gestão de resíduos da construção (PGRCC), carbono incorporado em materiais (ACV ISO 14040), conforto acústico e integração BIM/3D.',
    coreVertical: 'geotech_dams',
    defaultTerrainStyle: 'datacenter_aerial',
    defaultAtmospherePreset: 'flat',
    applicableNorms: Object.freeze([
      'CONAMA 307/2002 (PGRCC)',
      'ABNT NBR ISO 19650 (BIM)',
      'ABNT NBR ISO 14040/14044 (ACV)',
      'ABNT NBR 15575 (Desempenho)',
    ]),
    suggestedShowcaseId: 'rodovia_obra_linear_fauna',
  }),
  Object.freeze({
    sectorId: 'occupational_ohs',
    macroGroup: 'people_esg',
    labelPtBr: 'SST, Saúde Ocupacional & Ergonomia (NRs)',
    shortTagPtBr: 'SST & NRs',
    descriptionPtBr:
      'Mapeamento 3D de zonas de risco ocupacional: ruído, calor (IBUTG), poeira respirável, exposição química, ergonomia (NR-17), pontos cegos e PGR/GRO.',
    coreVertical: 'occupational_ohs',
    defaultTerrainStyle: 'industrial_site',
    defaultAtmospherePreset: 'flat',
    applicableNorms: Object.freeze([
      'NR-01 (GRO / PGR)',
      'NR-09 (Agentes Físicos e Químicos)',
      'NR-15 (Insalubridade)',
      'NR-17 (Ergonomia)',
      'NR-22 (Mineração)',
      'ABNT NBR ISO 45001',
    ]),
    suggestedShowcaseId: 'planta_industrial_sst_ruido',
  }),
  Object.freeze({
    sectorId: 'esg_licensing_diligence',
    macroGroup: 'people_esg',
    labelPtBr: 'Licenciamento Ambiental, ESG & Due Diligence',
    shortTagPtBr: 'Licenciamento & ESG',
    descriptionPtBr:
      'Gestão integrada de condicionantes LP/LI/LO com matriz GUT, avaliação preliminar de passivos em transações M&A, relatórios IFRS S1/S2 e Autodeclaração ISO 14021 (1ª parte).',
    coreVertical: 'contaminated_sites',
    defaultTerrainStyle: 'industrial_site',
    defaultAtmospherePreset: 'cartographic',
    applicableNorms: Object.freeze([
      'Lei Complementar 140/2011 (LP/LI/LO)',
      'ABNT NBR ISO 14001',
      'ABNT NBR ISO 14021 (Autodeclaração 1ª Parte)',
      'IFRS S1 / S2 (CVM 193)',
      'ABNT NBR 15515-1',
    ]),
    suggestedShowcaseId: 'garimpo_s0_s1',
  }),
  Object.freeze({
    sectorId: 'coastal_marine_aquaculture',
    macroGroup: 'territory_cities',
    labelPtBr: 'Zona Costeira, Marinha & Aquicultura',
    shortTagPtBr: 'Costeiro & Marinho',
    descriptionPtBr:
      'Monitoramento de manguezais, estuários, qualidade de águas salinas e salobras, sedimentos dragados, planos de contingência a óleo e aquicultura de baixo impacto.',
    coreVertical: 'contaminated_sites',
    defaultTerrainStyle: 'sanitation_aerial',
    defaultAtmospherePreset: 'aerial',
    applicableNorms: Object.freeze([
      'Lei 7.661/1988 (Gerenciamento Costeiro)',
      'CONAMA 357/2005 (Águas Salinas)',
      'CONAMA 454/2012 (Sedimentos)',
      'CONAMA 413/2009 (Aquicultura)',
    ]),
    suggestedShowcaseId: 'porto_terminal_costeiro',
  }),
  Object.freeze({
    sectorId: 'custom_any_sector',
    macroGroup: 'open_custom',
    labelPtBr: 'Qualquer Empreendimento / Setor Personalizado (Livre)',
    shortTagPtBr: 'Livre / Qualquer Setor',
    descriptionPtBr:
      'Crie um Gêmeo Digital 3D sob medida para qualquer atividade — hospital, aeroporto, vinícola, universidade, centro logístico ou hotel — com todos os motores físicos, ESG e ISO 14021 ativos.',
    coreVertical: 'contaminated_sites',
    defaultTerrainStyle: 'industrial_site',
    defaultAtmospherePreset: 'aerial',
    applicableNorms: Object.freeze([
      'ABNT NBR ISO 14001 (Gestão Ambiental)',
      'ABNT NBR ISO 14064-1 (Inventário GEE)',
      'ABNT NBR ISO 14040 (ACV)',
      'ABNT NBR ISO 14021 (Autodeclaração 1ª Parte)',
      'CONAMA 420/2009 & Licenciamento LP/LI/LO',
    ]),
  }),
]);

const SECTOR_BY_ID: ReadonlyMap<UniversalSectorId, UniversalSectorEntry> = new Map(
  UNIVERSAL_SECTOR_CATALOG.map((entry) => [entry.sectorId, entry]),
);

export function getUniversalSectorById(sectorId: UniversalSectorId): UniversalSectorEntry {
  return (
    SECTOR_BY_ID.get(sectorId) ??
    (UNIVERSAL_SECTOR_CATALOG[UNIVERSAL_SECTOR_CATALOG.length - 1] as UniversalSectorEntry)
  );
}

// ---------------------------------------------------------------------------
// 3. Universal 16-Model Reference Catalog (6 Classic Showcase + 10 New Rich Models)
// ---------------------------------------------------------------------------

function stampSandboxDemoSnapshot(snapshot: TwinProjectSnapshot): TwinProjectSnapshot {
  const elements = Object.freeze(
    snapshot.elements.map((el) =>
      Object.freeze({
        ...el,
        position: Object.freeze({ ...el.position }),
        dimensions: Object.freeze({ ...el.dimensions }),
        attributes: Object.freeze({ ...el.attributes }),
        dataOrigin: 'synthetic_demo' as const,
      }),
    ),
  );
  const observations = Object.freeze(
    snapshot.observations.map((obs) =>
      Object.freeze({
        ...obs,
        dataOrigin: 'synthetic_demo' as const,
      }),
    ),
  );
  const conditions = Object.freeze(
    snapshot.conditions.map((cond) =>
      Object.freeze({
        ...cond,
        dataOrigin: 'synthetic_demo' as const,
      }),
    ),
  );
  const ghgInputs = Object.freeze(
    snapshot.ghgInputs.map((ghg) =>
      Object.freeze({
        ...ghg,
        dataOrigin: 'synthetic_demo' as const,
      }),
    ),
  );
  const lcaInputs = Object.freeze(
    snapshot.lcaInputs.map((lca) =>
      Object.freeze({
        ...lca,
        dataOrigin: 'synthetic_demo' as const,
      }),
    ),
  );
  return Object.freeze({
    ...snapshot,
    epistemicClass: 'SANDBOX_DEMO' as const,
    elements,
    observations,
    conditions,
    ghgInputs,
    lcaInputs,
  });
}

function freezeReferenceModel(entry: UniversalReferenceModelEntry): UniversalReferenceModelEntry {
  Object.freeze(entry.secondarySectorIds);
  Object.freeze(entry.tags);
  Object.freeze(entry.scenarioHighlight);
  Object.freeze(entry.executiveMetrics);
  Object.freeze(entry.routeFlows);
  return Object.freeze({
    ...entry,
    snapshot: stampSandboxDemoSnapshot(entry.snapshot),
  });
}

function wrapClassicShowcase(params: {
  readonly base: ShowcaseCaseEntry;
  readonly sectorId: UniversalSectorId;
  readonly secondarySectorIds: readonly UniversalSectorId[];
  readonly macroGroup: SectorMacroGroupId;
  readonly tags: readonly string[];
  readonly primaryKpiLabelPtBr: string;
  readonly primaryKpiValuePtBr: string;
}): UniversalReferenceModelEntry {
  return freezeReferenceModel({
    ...params.base,
    caseId: params.base.caseId,
    sectorId: params.sectorId,
    secondarySectorIds: params.secondarySectorIds,
    macroGroup: params.macroGroup,
    tags: params.tags,
    isClassicShowcase: true,
    executiveMetrics: {
      tenYearBalanceBrl: params.base.scenarioHighlight.tenYearBalanceBrl,
      co2eAbatementTonYr: params.base.scenarioHighlight.co2eAbatementTonYr,
      naturalCapitalBrl: params.base.scenarioHighlight.naturalCapitalBrl,
      primaryKpiLabelPtBr: params.primaryKpiLabelPtBr,
      primaryKpiValuePtBr: params.primaryKpiValuePtBr,
    },
  });
}

function buildNewReferenceModel(params: {
  readonly caseId: UniversalReferenceModelId;
  readonly titlePtBr: string;
  readonly subtitlePtBr: string;
  readonly badgePtBr: string;
  readonly sectorId: UniversalSectorId;
  readonly secondarySectorIds: readonly UniversalSectorId[];
  readonly macroGroup: SectorMacroGroupId;
  readonly tags: readonly string[];
  readonly terrainStyle: ShowcaseTerrainStyle;
  readonly atmospherePreset: ShowcaseAtmospherePreset;
  readonly scenarioHighlight: ShowcaseScenarioHighlight;
  readonly primaryKpiLabelPtBr: string;
  readonly primaryKpiValuePtBr: string;
  readonly isFictionalDisclaimerPtBr: string;
  readonly snapshot: TwinProjectSnapshot;
  readonly routeFlows: readonly ShowcaseRouteFlow[];
}): UniversalReferenceModelEntry {
  return freezeReferenceModel({
    caseId: params.caseId,
    titlePtBr: params.titlePtBr,
    subtitlePtBr: params.subtitlePtBr,
    badgePtBr: params.badgePtBr,
    sectorId: params.sectorId,
    secondarySectorIds: params.secondarySectorIds,
    macroGroup: params.macroGroup,
    tags: params.tags,
    isClassicShowcase: false,
    terrainStyle: params.terrainStyle,
    atmospherePreset: params.atmospherePreset,
    scenarioHighlight: params.scenarioHighlight,
    executiveMetrics: {
      tenYearBalanceBrl: params.scenarioHighlight.tenYearBalanceBrl,
      co2eAbatementTonYr: params.scenarioHighlight.co2eAbatementTonYr,
      naturalCapitalBrl: params.scenarioHighlight.naturalCapitalBrl,
      primaryKpiLabelPtBr: params.primaryKpiLabelPtBr,
      primaryKpiValuePtBr: params.primaryKpiValuePtBr,
    },
    isFictionalDisclaimerPtBr: params.isFictionalDisclaimerPtBr,
    snapshot: params.snapshot,
    routeFlows: params.routeFlows,
  });
}

interface ClassicShowcaseMetadata {
  readonly sectorId: UniversalSectorId;
  readonly secondarySectorIds: readonly UniversalSectorId[];
  readonly macroGroup: SectorMacroGroupId;
  readonly tags: readonly string[];
  readonly primaryKpiLabelPtBr: string;
  readonly primaryKpiValuePtBr: string;
}

const CLASSIC_SHOWCASE_METADATA: Readonly<Record<ShowcaseCaseId, ClassicShowcaseMetadata>> =
  Object.freeze({
    saneamento_eta_ete: {
      sectorId: 'sanitation_water_eta_ete',
      secondarySectorIds: ['watersheds_hydrology', 'solid_waste_circular'],
      macroGroup: 'subsoil_water',
      tags: ['saneamento', 'eta', 'ete', 'uasb', 'biogas', 'clarificador', 'reuso', 'agua', 'esgoto'],
      primaryKpiLabelPtBr: 'Captura de Biogás',
      primaryKpiValuePtBr: '86% · 640 kW',
    },
    datacenter_ia: {
      sectorId: 'ai_datacenters_critical',
      secondarySectorIds: ['renewable_energy_bess_h2', 'construction_bim_env', 'atmospheric_noise_air'],
      macroGroup: 'industry_energy',
      tags: ['datacenter', 'ia', 'bess', '230kv', 'pue', 'wue', 'resfriamento', 'ust', 'energia'],
      primaryKpiLabelPtBr: 'Eficiência PUE / WUE',
      primaryKpiValuePtBr: 'PUE 1,18 · 0,42 L/kWh',
    },
    ponto_cego_mina: {
      sectorId: 'occupational_ohs',
      secondarySectorIds: ['rare_earths_mining'],
      macroGroup: 'people_esg',
      tags: ['ponto cego', 'mina', 'mineracao', 'sst', 'nr-22', 'caminhao', 'radar', 'uwb', 'poeira'],
      primaryKpiLabelPtBr: 'Raio Anticolisão UWB',
      primaryKpiValuePtBr: '60 m · NR-22',
    },
    floresta_urbana: {
      sectorId: 'urban_cities_microclimate',
      secondarySectorIds: ['forestry_biodiversity_eudr', 'watersheds_hydrology'],
      macroGroup: 'territory_cities',
      tags: ['floresta urbana', 'microclima', 'ilha de calor', 'sbn', 'drenagem', 'biodiversidade', 'eudr', 'cidades'],
      primaryKpiLabelPtBr: 'Resfriamento Urbano',
      primaryKpiValuePtBr: '-3,4 °C no dossel',
    },
    garimpo_s0_s1: {
      sectorId: 'esg_licensing_diligence',
      secondarySectorIds: ['rare_earths_mining', 'contaminated_sites'],
      macroGroup: 'people_esg',
      tags: ['garimpo', 'mercurio', 'passivo', 'prad', 'remediacao', 'due diligence', 'esg', 'licenciamento'],
      primaryKpiLabelPtBr: 'Redução de Risco Hg',
      primaryKpiValuePtBr: '-78% (S0 → S1)',
    },
    posto_btex_dnapl: {
      sectorId: 'contaminated_sites',
      secondarySectorIds: ['esg_licensing_diligence'],
      macroGroup: 'subsoil_water',
      tags: ['gac', 'posto', 'btex', 'dnapl', 'benzeno', 'conama 420', 'cetesb', 'ust', 'remediacao', 'mpe'],
      primaryKpiLabelPtBr: 'Captura de Vapores MPE',
      primaryKpiValuePtBr: '96% COV retidos',
    },
  });

const CLASSIC_SIX_MODELS: readonly UniversalReferenceModelEntry[] = SHOWCASE_CASES_CATALOG.map(
  (base) => {
    const meta = CLASSIC_SHOWCASE_METADATA[base.caseId];
    return wrapClassicShowcase({
      base,
      ...meta,
    });
  },
);

// Model 7: Terras Raras — Lavra, Lixiviação & Rejeito Seco
const TERRAS_RARAS_MODEL = buildNewReferenceModel({
  caseId: 'terras_raras_beneficiamento',
  titlePtBr: 'Terras Raras — Lavra, Lixiviação & Rejeito Seco',
  subtitlePtBr:
    'Argila iônica de terras raras (Nd/Pr/Dy), planta fechada de lixiviação, espessador, empilhamento de rejeito filtrado a seco e controle NORM.',
  badgePtBr: 'Minerais Críticos',
  sectorId: 'rare_earths_mining',
  secondarySectorIds: ['geotech_dams', 'occupational_ohs'],
  macroGroup: 'industry_energy',
  tags: ['terras raras', 'mineracao', 'argila ionica', 'lixiviacao', 'rejeito seco', 'norm', 'neodimio', 'beneficiamento'],
  terrainStyle: 'mine_relief',
  atmospherePreset: 'golden_hour',
  scenarioHighlight: {
    headlinePtBr:
      'Cenário ilustrativo com rejeito filtrado a seco e premissa de 91% de recirculação de água. Projeções do cenário: +R$ 12,40 mi em dez anos e 4.200 t CO₂e/ano evitadas.',
    tenYearBalanceBrl: 12_400_000,
    co2eAbatementTonYr: 4_200,
    naturalCapitalBrl: 9_850_000,
  },
  primaryKpiLabelPtBr: 'Premissa de recirculação de água',
  primaryKpiValuePtBr: '91% (ilustrativo)',
  isFictionalDisclaimerPtBr:
    'Modelo demonstrativo fictício de lavra e beneficiamento de terras raras com rejeito seco; valores químicos, hídricos e financeiros são ilustrativos.',
  snapshot: {
    projectId: 'ref-terras-raras-beneficiamento',
    title: 'Complexo de Terras Raras — Lavra, Lixiviação & Rejeito Seco',
    vertical: 'mining_aggregates',
    crsEpsg: 31982,
    updatedAtIso: '2026-11-24T12:00:00Z',
    elements: [
      {
        id: 'ree-cava-argila',
        partitionId: 'part-ree-lavra',
        family: 'soil_stratum',
        label: 'Bancada de Argila Iônica de Terras Raras (0 a -12 m)',
        position: { x: -28, y: 18, z: -6 },
        dimensions: { width: 32, depth: 22, height: 12 },
        attributes: { assemblyKind: 'mine_bench', gradePpmTreO: 1450 },
      },
      {
        id: 'ree-planta-lixiviacao',
        partitionId: 'part-ree-planta',
        family: 'engineered_structure',
        label: 'Planta Fechada de Lixiviação e Extração por Solventes',
        position: { x: -4, y: 14, z: 0 },
        dimensions: { width: 20, depth: 14, height: 7.5 },
        attributes: { assemblyKind: 'leaching_plant_building', recoveryPct: 88.5 },
      },
      {
        id: 'ree-tanques-reacao',
        partitionId: 'part-ree-planta',
        family: 'engineered_structure',
        label: 'Bateria de Tanques Reatores de Precipitação (Carbonatos)',
        position: { x: 16, y: 16, z: 0 },
        dimensions: { width: 11, depth: 11, height: 8.0 },
        attributes: { assemblyKind: 'cylindrical_tank_uasb', stageCount: 4 },
      },
      {
        id: 'ree-espessador',
        partitionId: 'part-ree-planta',
        family: 'engineered_structure',
        label: 'Espessador / Clarificador de Polpa e Filtragem a Seco',
        position: { x: 20, y: -4, z: 0 },
        dimensions: { width: 14, depth: 14, height: 4.2 },
        attributes: { assemblyKind: 'circular_clarifier', solidsPct: 68 },
      },
      {
        id: 'ree-pilha-rejeito-seco',
        partitionId: 'part-ree-rejeito',
        family: 'engineered_structure',
        label: 'Pilha de Rejeito Filtrado a Seco (Impermeabilizada PEAD)',
        position: { x: -22, y: -16, z: 0 },
        dimensions: { width: 24, depth: 16, height: 7.0 },
        attributes: { assemblyKind: 'dry_stack_tailings', moisturePct: 14 },
      },
      {
        id: 'ree-bacia-recirculacao',
        partitionId: 'part-ree-agua',
        family: 'water_body',
        label: 'Bacia de recirculação de água de processo',
        position: { x: 4, y: -20, z: -1.6 },
        dimensions: { width: 20, depth: 14, height: 3.2 },
        attributes: { assemblyKind: 'recirculation_basin', linedHdpe: true },
      },
      {
        id: 'ree-caminhao-transporte',
        partitionId: 'part-ree-lavra',
        family: 'engineered_structure',
        label: 'Caminhão Basculante de Transporte de Torta Seca',
        position: { x: -12, y: -2, z: 0 },
        dimensions: { width: 4.5, depth: 9.5, height: 4.2 },
        attributes: { assemblyKind: 'haul_truck_vehicle', payloadTon: 45 },
      },
      {
        id: 'ree-sensor-norm',
        partitionId: 'part-ree-iot',
        family: 'iot_sensor',
        label: 'Estação IoT Radiometria NORM & Poeira Respirável',
        position: { x: 6, y: 2, z: 3 },
        dimensions: { width: 2.0, depth: 2.0, height: 4.5 },
        attributes: { assemblyKind: 'iot_telemetry_mast', doseUsvHr: 0.14 },
      },
      {
        id: 'ree-pm-01',
        partitionId: 'part-ree-subsolo',
        family: 'monitoring_well',
        label: 'Poço PM-01 Montante Cava de Terras Raras',
        position: { x: -34, y: -6, z: -10 },
        dimensions: { width: 1.6, depth: 1.6, height: 10 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -4,
          screenBottomM: -10,
          waterLevelM: -3.6,
        },
      },
      {
        id: 'ree-pm-02',
        partitionId: 'part-ree-subsolo',
        family: 'monitoring_well',
        label: 'Poço PM-02 Jusante Pilha de Rejeito Seco',
        position: { x: 26, y: -22, z: -11 },
        dimensions: { width: 1.6, depth: 1.6, height: 11 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -4.5,
          screenBottomM: -11,
          waterLevelM: -4.2,
        },
      },
      {
        id: 'ree-receptor-corrego',
        partitionId: 'part-ree-receptor',
        family: 'sensitive_receptor',
        label: 'Córrego Regional e Comunidade Rural (1,4 km)',
        position: { x: 36, y: -24, z: 0 },
        dimensions: { width: 7, depth: 7, height: 4 },
        attributes: { assemblyKind: 'community_receptor', distanceM: 1400 },
      },
    ],
    observations: [
      {
        id: 'obs-ree-1',
        elementId: 'ree-pm-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-12T08:00:00Z',
        substanceKey: 'arsenic',
        matrix: 'groundwater',
        concentration: 1.5,
        unit: 'ug/L',
        belowDetectionLimit: true,
      },
      {
        id: 'obs-ree-2',
        elementId: 'ree-pm-02',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-12T09:15:00Z',
        substanceKey: 'lead',
        matrix: 'groundwater',
        concentration: 6.8,
        unit: 'ug/L',
      },
      {
        id: 'obs-ree-3',
        elementId: 'ree-pm-02',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-12T09:45:00Z',
        substanceKey: 'cadmium',
        matrix: 'soil_industrial',
        concentration: 2.4,
        unit: 'mg/kg',
      },
    ],
    conditions: [
      {
        id: 'cond-ree-1',
        code: 'LI-REE-12/2026',
        phase: 'LI',
        description:
          'Monitoramento hidrogeoquímico trimestral da pilha de rejeito filtrado a seco e laudo radiométrico NORM (CNEN NN 4.01).',
        dueAtIso: '2027-04-30T23:59:59Z',
        completedRatio: 0.86,
        gravity: 5,
        urgency: 4,
        tendency: 3,
      },
    ],
    ghgInputs: [
      {
        id: 'ghg-ree-1',
        scope: 1,
        category: 'Frota de lavra e transporte de torta seca (diesel S10)',
        quantity: 145_000,
        unit: 'L_diesel',
        emissionFactorKgCo2ePerUnit: 2.68,
      },
      {
        id: 'ghg-ree-2',
        scope: 2,
        category: 'Eletricidade renovável da planta de lixiviação e filtros-prensa',
        quantity: 4_800_000,
        unit: 'kWh',
        emissionFactorKgCo2ePerUnit: 0.045,
      },
    ],
    lcaInputs: [
      {
        stageName: 'Lavra Seletiva e Lixiviação em Circuito Fechado',
        massKg: 320_000,
        gwpKgCo2ePerKg: 1.12,
        waterLitersPerKg: 2.4,
        energyMjPerKg: 8.6,
      },
      {
        stageName: 'Filtragem a Seco e Empilhamento Impermeabilizado',
        massKg: 290_000,
        gwpKgCo2ePerKg: 0.24,
        waterLitersPerKg: 0.5,
        energyMjPerKg: 2.1,
      },
    ],
  },
  routeFlows: [
    {
      id: 'flow-ree-1',
      fromElementId: 'ree-cava-argila',
      toElementId: 'ree-planta-lixiviacao',
      streamKind: 'process_solid',
      label: 'Alimentação de minério argiloso -> lixiviação fechada',
    },
    {
      id: 'flow-ree-2',
      fromElementId: 'ree-planta-lixiviacao',
      toElementId: 'ree-tanques-reacao',
      streamKind: 'process_liquor',
      label: 'Licor rico em terras raras -> precipitação seletiva',
    },
    {
      id: 'flow-ree-3',
      fromElementId: 'ree-espessador',
      toElementId: 'ree-bacia-recirculacao',
      streamKind: 'process_water',
      label: 'Água clarificada do espessador para a bacia de recirculação',
    },
    {
      id: 'flow-ree-4',
      fromElementId: 'ree-espessador',
      toElementId: 'ree-pilha-rejeito-seco',
      streamKind: 'process_solid',
      label: 'Torta filtrada a seco (14% umidade) -> pilha impermeabilizada',
    },
    {
      id: 'flow-ree-5',
      fromElementId: 'ree-pilha-rejeito-seco',
      toElementId: 'ree-pm-02',
      streamKind: 'monitoring_link',
      label: 'Vigilância de drenagem, poeira e radiometria NORM',
    },
    {
      id: 'flow-ree-6',
      fromElementId: 'ree-bacia-recirculacao',
      toElementId: 'ree-planta-lixiviacao',
      streamKind: 'process_water',
      label: 'Retorno da água da bacia para a planta de lixiviação',
    },
    {
      id: 'flow-ree-7',
      fromElementId: 'ree-planta-lixiviacao',
      toElementId: 'ree-espessador',
      streamKind: 'process_slurry',
      label: 'Encaminhamento ilustrativo da polpa residual ao espessador',
    },
  ],
});

// Model 8: Bacia Hidrográfica Regional — Captação, Vazão & Qualidade
const BACIA_HIDROGRAFICA_MODEL = buildNewReferenceModel({
  caseId: 'bacia_hidrografica_cnrh',
  titlePtBr: 'Bacia Hidrográfica Regional — Captação, Vazão & Qualidade',
  subtitlePtBr:
    'Calha fluvial principal, mata ciliar APP, estação de captação outorgada (CNRH/ANA), bacia de retenção de cheias e telemetria fluviométrica.',
  badgePtBr: 'Recursos Hídricos',
  sectorId: 'watersheds_hydrology',
  secondarySectorIds: ['esg_licensing_diligence', 'forestry_biodiversity_eudr'],
  macroGroup: 'subsoil_water',
  tags: ['bacia hidrografica', 'cnrh', 'ana', 'outorga', 'captacao', 'vazao', 'agua', 'mata ciliar', 'cheias', 'hidrologia'],
  terrainStyle: 'sanitation_aerial',
  atmospherePreset: 'aerial',
  scenarioHighlight: {
    headlinePtBr:
      'Restauração ciliar + gestão de vazão ecológica garante segurança hídrica (+R$ 7,90 mi/10 anos em capital natural).',
    tenYearBalanceBrl: 7_900_000,
    co2eAbatementTonYr: 2_350,
    naturalCapitalBrl: 18_400_000,
  },
  primaryKpiLabelPtBr: 'Vazão Ecológica Q95',
  primaryKpiValuePtBr: '100% atendida (ANA)',
  isFictionalDisclaimerPtBr:
    'Caso ilustrativo fictício de gestão integrada de bacia hidrográfica (PNRH / CNRH / ANA); séries fluviométricas e outorgas são simuladas.',
  snapshot: {
    projectId: 'ref-bacia-hidrografica-cnrh',
    title: 'Sub-Bacia do Rio Claro — Captação, Vazão Ecológica & Qualidade',
    vertical: 'contaminated_sites',
    crsEpsg: 31983,
    updatedAtIso: '2026-11-24T12:00:00Z',
    elements: [
      {
        id: 'bac-rio-principal',
        partitionId: 'part-bac-calha',
        family: 'water_body',
        label: 'Calha Fluvial Principal e Reservatório de Regularização',
        position: { x: 0, y: 4, z: -1.4 },
        dimensions: { width: 16, depth: 58, height: 2.8 },
        attributes: { assemblyKind: 'river_reservoir_reach', q95M3s: 14.2 },
      },
      {
        id: 'bac-mata-ciliar-oeste',
        partitionId: 'part-bac-app',
        family: 'engineered_structure',
        label: 'Mata Ciliar APP Restaurada — Margem Oeste (18 ha)',
        position: { x: -24, y: 10, z: 0 },
        dimensions: { width: 20, depth: 28, height: 10 },
        attributes: { assemblyKind: 'urban_forest_cluster', nativeSpeciesCount: 64 },
      },
      {
        id: 'bac-mata-ciliar-leste',
        partitionId: 'part-bac-app',
        family: 'engineered_structure',
        label: 'Corredor Ecológico Ciliar — Margem Leste',
        position: { x: 24, y: -6, z: 0 },
        dimensions: { width: 18, depth: 24, height: 9 },
        attributes: { assemblyKind: 'urban_forest_cluster', nativeSpeciesCount: 52 },
      },
      {
        id: 'bac-estacao-captacao',
        partitionId: 'part-bac-outorga',
        family: 'engineered_structure',
        label: 'Estação de Captação e Bombeamento Outorgada (ANA)',
        position: { x: -16, y: -18, z: 0 },
        dimensions: { width: 12, depth: 9, height: 5.2 },
        attributes: { assemblyKind: 'pump_house_intake', grantedFlowLs: 680 },
      },
      {
        id: 'bac-bacia-retencao',
        partitionId: 'part-bac-cheias',
        family: 'water_body',
        label: 'Bacia de Retenção de Cheias e Assoreamento',
        position: { x: 20, y: 18, z: -1.5 },
        dimensions: { width: 18, depth: 14, height: 3.0 },
        attributes: { assemblyKind: 'sediment_settling_pond', storageM3: 42000 },
      },
      {
        id: 'bac-aquifero-aluvionar',
        partitionId: 'part-bac-subsolo',
        family: 'soil_stratum',
        label: 'Aquífero Aluvionar e Zona de Recarga Hídrica (0 a -10 m)',
        position: { x: 0, y: 0, z: -5 },
        dimensions: { width: 80, depth: 68, height: 10 },
        attributes: { assemblyKind: 'aquifer_stratum', transmissivityM2Day: 180 },
      },
      {
        id: 'bac-sensor-fluviometrico',
        partitionId: 'part-bac-iot',
        family: 'iot_sensor',
        label: 'Estação Fluviométrica IoT — Nível, Vazão, OD e Turbidez',
        position: { x: 8, y: 6, z: 3 },
        dimensions: { width: 2.0, depth: 2.0, height: 4.5 },
        attributes: { assemblyKind: 'hydro_telemetry_mast', dissolvedOxygenMgL: 7.4 },
      },
      {
        id: 'bac-pm-01',
        partitionId: 'part-bac-subsolo',
        family: 'monitoring_well',
        label: 'Poço PM-01 Monitoramento de Recarga Montante',
        position: { x: -28, y: -8, z: -9 },
        dimensions: { width: 1.6, depth: 1.6, height: 9 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -3.5,
          screenBottomM: -9,
          waterLevelM: -2.4,
        },
      },
      {
        id: 'bac-pm-02',
        partitionId: 'part-bac-subsolo',
        family: 'monitoring_well',
        label: 'Poço PM-02 Controle de Nitratos Jusante',
        position: { x: 16, y: -24, z: -10 },
        dimensions: { width: 1.6, depth: 1.6, height: 10 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -4,
          screenBottomM: -10,
          waterLevelM: -2.9,
        },
      },
      {
        id: 'bac-receptor-municipio',
        partitionId: 'part-bac-receptor',
        family: 'sensitive_receptor',
        label: 'Abastecimento Público Municipal (120 mil habitantes)',
        position: { x: -34, y: -24, z: 0 },
        dimensions: { width: 9, depth: 8, height: 5 },
        attributes: { assemblyKind: 'community_receptor', populationServed: 120000 },
      },
    ],
    observations: [
      {
        id: 'obs-bac-1',
        elementId: 'bac-pm-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-11T09:00:00Z',
        substanceKey: 'nitrate',
        matrix: 'groundwater',
        concentration: 3_100,
        unit: 'ug/L',
      },
      {
        id: 'obs-bac-2',
        elementId: 'bac-pm-02',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-11T10:00:00Z',
        substanceKey: 'lead',
        matrix: 'groundwater',
        concentration: 2.1,
        unit: 'ug/L',
      },
      {
        id: 'obs-bac-3',
        elementId: 'bac-pm-02',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-11T10:30:00Z',
        substanceKey: 'arsenic',
        matrix: 'soil_agricultural',
        concentration: 6.5,
        unit: 'mg/kg',
      },
    ],
    conditions: [
      {
        id: 'cond-bac-1',
        code: 'OUTORGA-ANA-08/2026',
        phase: 'LO',
        description:
          'Envio contínuo de dados telemétricos de vazão captada e garantia de vazão remanescente ecológica Q95.',
        dueAtIso: '2027-06-15T23:59:59Z',
        completedRatio: 0.92,
        gravity: 5,
        urgency: 3,
        tendency: 3,
      },
    ],
    ghgInputs: [
      {
        id: 'ghg-bac-1',
        scope: 2,
        category: 'Bombeamento elétrico da estação de captação regional',
        quantity: 1_240_000,
        unit: 'kWh',
        emissionFactorKgCo2ePerUnit: 0.082,
      },
    ],
    lcaInputs: [
      {
        stageName: 'Captação, Adução e Conservação de Bacia Ciliar',
        massKg: 210_000,
        gwpKgCo2ePerKg: 0.16,
        waterLitersPerKg: 0.9,
        energyMjPerKg: 1.8,
      },
    ],
  },
  routeFlows: [
    {
      id: 'flow-bac-1',
      fromElementId: 'bac-bacia-retencao',
      toElementId: 'bac-rio-principal',
      streamKind: 'water_cooling',
      label: 'Amortecimento de cheias e retenção de sedimentos -> rio',
    },
    {
      id: 'flow-bac-2',
      fromElementId: 'bac-rio-principal',
      toElementId: 'bac-estacao-captacao',
      streamKind: 'water_cooling',
      label: 'Captação outorgada ANA (680 L/s) com vazão Q95 preservada',
    },
    {
      id: 'flow-bac-3',
      fromElementId: 'bac-estacao-captacao',
      toElementId: 'bac-receptor-municipio',
      streamKind: 'electricity',
      label: 'Adução monitorada para abastecimento público',
    },
    {
      id: 'flow-bac-4',
      fromElementId: 'bac-mata-ciliar-oeste',
      toElementId: 'bac-pm-01',
      streamKind: 'gases_plume',
      label: 'Infiltração em mata ciliar e recarga do aquífero',
    },
    {
      id: 'flow-bac-5',
      fromElementId: 'bac-rio-principal',
      toElementId: 'bac-sensor-fluviometrico',
      streamKind: 'pfas_metals_runoff',
      label: 'Telemetria contínua de turbidez, OD e nitrato',
    },
  ],
});

// Model 9: Complexo Solar + BESS + Hidrogênio Verde
const PARQUE_SOLAR_BESS_H2_MODEL = buildNewReferenceModel({
  caseId: 'parque_solar_bess_h2',
  titlePtBr: 'Complexo Solar + BESS + Hidrogênio Verde',
  subtitlePtBr:
    'Usina fotovoltaica bifacial 120 MWp, banco de baterias BESS 80 MWh, eletrólise PEM de hidrogênio de baixa emissão e balanço hídrico.',
  badgePtBr: 'Transição Energética',
  sectorId: 'renewable_energy_bess_h2',
  secondarySectorIds: ['atmospheric_noise_air', 'esg_licensing_diligence'],
  macroGroup: 'industry_energy',
  tags: ['solar', 'fotovoltaica', 'bess', 'baterias', 'hidrogenio', 'h2', 'eletrolise', 'energia renovavel', 'descarbonizacao'],
  terrainStyle: 'datacenter_aerial',
  atmospherePreset: 'golden_hour',
  scenarioHighlight: {
    headlinePtBr:
      'Integração Solar + BESS + H₂ gera +R$ 16,80 mi em 10 anos e abate 19.400 t CO₂e/ano com eletrólise rastreada.',
    tenYearBalanceBrl: 16_800_000,
    co2eAbatementTonYr: 19_400,
    naturalCapitalBrl: 12_100_000,
  },
  primaryKpiLabelPtBr: 'Intensidade Carbono H₂',
  primaryKpiValuePtBr: '0,62 kg CO₂e / kg H₂',
  isFictionalDisclaimerPtBr:
    'Modelo ilustrativo fictício de complexo renovável Solar + BESS + Hidrogênio de baixa emissão para simulação energética e ACV; não retrata usina real.',
  snapshot: {
    projectId: 'ref-parque-solar-bess-h2',
    title: 'Complexo Renovável Solar 120 MWp + BESS 80 MWh + Eletrólise H₂',
    vertical: 'atmospheric_emissions',
    crsEpsg: 31984,
    updatedAtIso: '2026-11-24T12:00:00Z',
    elements: [
      {
        id: 'h2-campo-solar-norte',
        partitionId: 'part-h2-geracao',
        family: 'engineered_structure',
        label: 'Campo Fotovoltaico Bifacial Norte (60 MWp)',
        position: { x: -26, y: 18, z: 0 },
        dimensions: { width: 26, depth: 16, height: 3.2 },
        attributes: { assemblyKind: 'solar_pv_field', capacityMwp: 60 },
      },
      {
        id: 'h2-campo-solar-sul',
        partitionId: 'part-h2-geracao',
        family: 'engineered_structure',
        label: 'Campo Fotovoltaico Bifacial Sul (60 MWp)',
        position: { x: -26, y: -12, z: 0 },
        dimensions: { width: 26, depth: 16, height: 3.2 },
        attributes: { assemblyKind: 'solar_pv_field', capacityMwp: 60 },
      },
      {
        id: 'h2-bess-80mwh',
        partitionId: 'part-h2-armazenamento',
        family: 'engineered_structure',
        label: 'Parque BESS 80 MWh (Contêineres LFP NFPA 855)',
        position: { x: 2, y: 14, z: 0 },
        dimensions: { width: 16, depth: 12, height: 4.2 },
        attributes: { assemblyKind: 'bess_container_yard', storageMwh: 80 },
      },
      {
        id: 'h2-planta-eletrolise',
        partitionId: 'part-h2-eletrolise',
        family: 'engineered_structure',
        label: 'Planta de Eletrólise PEM (40 MW Hidrogênio)',
        position: { x: 24, y: 14, z: 0 },
        dimensions: { width: 18, depth: 14, height: 6.8 },
        attributes: { assemblyKind: 'electrolyzer_hall', outputTonDay: 16.5 },
      },
      {
        id: 'h2-tanques-pressurizados',
        partitionId: 'part-h2-eletrolise',
        family: 'engineered_structure',
        label: 'Tanques Pressurizados e Compressão de H₂ (350 bar)',
        position: { x: 26, y: -8, z: 0 },
        dimensions: { width: 11, depth: 11, height: 8.5 },
        attributes: { assemblyKind: 'cylindrical_tank_uasb', pressureBar: 350 },
      },
      {
        id: 'h2-subestacao-138kv',
        partitionId: 'part-h2-geracao',
        family: 'engineered_structure',
        label: 'Subestação Elevadora 138 kV e Inversores',
        position: { x: 2, y: -6, z: 0 },
        dimensions: { width: 14, depth: 10, height: 5.5 },
        attributes: { assemblyKind: 'substation_230kv', voltageKv: 138 },
      },
      {
        id: 'h2-bacia-agua-desmi',
        partitionId: 'part-h2-agua',
        family: 'water_body',
        label: 'Reservatório de Água de Reúso e Desmineralização',
        position: { x: 10, y: -22, z: -1.6 },
        dimensions: { width: 18, depth: 12, height: 3.2 },
        attributes: { assemblyKind: 'demineralized_water_basin', reusePct: 82 },
      },
      {
        id: 'h2-sensor-solar',
        partitionId: 'part-h2-iot',
        family: 'iot_sensor',
        label: 'Estação IoT Solarimétrica, Térmica BESS & Detecção H₂',
        position: { x: 14, y: 2, z: 3 },
        dimensions: { width: 2.0, depth: 2.0, height: 4.5 },
        attributes: { assemblyKind: 'iot_telemetry_mast', irradianceWm2: 910 },
      },
      {
        id: 'h2-pm-01',
        partitionId: 'part-h2-subsolo',
        family: 'monitoring_well',
        label: 'Poço PM-01 Controle de Solo e Aquífero (BESS/Desmi)',
        position: { x: -6, y: -26, z: -10 },
        dimensions: { width: 1.6, depth: 1.6, height: 10 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -4,
          screenBottomM: -10,
          waterLevelM: -4.8,
        },
      },
      {
        id: 'h2-corredor-vegetacao',
        partitionId: 'part-h2-receptor',
        family: 'sensitive_receptor',
        label: 'Faixa de Vegetação Nativa e Fauna Perimetral',
        position: { x: 36, y: -22, z: 0 },
        dimensions: { width: 10, depth: 10, height: 7 },
        attributes: { assemblyKind: 'urban_forest_cluster', bufferM: 60 },
      },
    ],
    observations: [
      {
        id: 'obs-h2-1',
        elementId: 'h2-pm-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-15T10:00:00Z',
        substanceKey: 'nickel',
        matrix: 'groundwater',
        concentration: 3.4,
        unit: 'ug/L',
      },
      {
        id: 'obs-h2-2',
        elementId: 'h2-pm-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-15T10:30:00Z',
        substanceKey: 'lead',
        matrix: 'soil_industrial',
        concentration: 19.5,
        unit: 'mg/kg',
      },
      {
        id: 'obs-h2-3',
        elementId: 'h2-pm-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-15T11:00:00Z',
        substanceKey: 'nitrate',
        matrix: 'groundwater',
        concentration: 2_100,
        unit: 'ug/L',
      },
    ],
    conditions: [
      {
        id: 'cond-h2-1',
        code: 'LI-H2-05/2026',
        phase: 'LI',
        description:
          'Rastreabilidade horária de energia renovável na eletrólise, gestão de rejeito salino da osmose e contenção térmica BESS.',
        dueAtIso: '2027-05-20T23:59:59Z',
        completedRatio: 0.9,
        gravity: 4,
        urgency: 4,
        tendency: 3,
      },
    ],
    ghgInputs: [
      {
        id: 'ghg-h2-1',
        scope: 2,
        category: 'Eletricidade complementar de estabilização na rede SIN',
        quantity: 6_200_000,
        unit: 'kWh',
        emissionFactorKgCo2ePerUnit: 0.0385,
      },
      {
        id: 'ghg-h2-2',
        scope: 3,
        category: 'Manutenção e logística de módulos solares e eletrolisadores',
        quantity: 380,
        unit: 't',
        emissionFactorKgCo2ePerUnit: 45.0,
      },
    ],
    lcaInputs: [
      {
        stageName: 'Geração Solar Bifacial e Armazenamento BESS LFP',
        massKg: 480_000,
        gwpKgCo2ePerKg: 0.48,
        waterLitersPerKg: 1.4,
        energyMjPerKg: 6.2,
      },
      {
        stageName: 'Eletrólise PEM e Compressão de Hidrogênio',
        massKg: 190_000,
        gwpKgCo2ePerKg: 0.62,
        waterLitersPerKg: 9.8,
        energyMjPerKg: 12.4,
      },
    ],
  },
  routeFlows: [
    {
      id: 'flow-h2-1',
      fromElementId: 'h2-campo-solar-norte',
      toElementId: 'h2-bess-80mwh',
      streamKind: 'electricity',
      label: 'Geração solar 120 MWp -> estabilização BESS 80 MWh',
    },
    {
      id: 'flow-h2-2',
      fromElementId: 'h2-bess-80mwh',
      toElementId: 'h2-planta-eletrolise',
      streamKind: 'electricity',
      label: 'Energia renovável contínua -> eletrolisadores PEM 40 MW',
    },
    {
      id: 'flow-h2-3',
      fromElementId: 'h2-bacia-agua-desmi',
      toElementId: 'h2-planta-eletrolise',
      streamKind: 'water_cooling',
      label: 'Água de reúso desmineralizada -> célula PEM',
    },
    {
      id: 'flow-h2-4',
      fromElementId: 'h2-planta-eletrolise',
      toElementId: 'h2-tanques-pressurizados',
      streamKind: 'gases_plume',
      label: 'Hidrogênio de baixa emissão -> compressão 350 bar',
    },
    {
      id: 'flow-h2-5',
      fromElementId: 'h2-bacia-agua-desmi',
      toElementId: 'h2-pm-01',
      streamKind: 'pfas_metals_runoff',
      label: 'Vigilância de concentrado salino e solo no poço PM-01',
    },
  ],
});

// Model 10: Aterro Sanitário — Chorume, Biogás & Aproveitamento Energético
const ATERRO_SANITARIO_BIOGAS_MODEL = buildNewReferenceModel({
  caseId: 'aterro_sanitario_biogas',
  titlePtBr: 'Aterro Sanitário — Chorume, Biogás & Aproveitamento Energético',
  subtitlePtBr:
    'Célula impermeabilizada PEAD, central de triagem circular, estação de chorume, usina de biometano/biogás, flare e monitoramento de aquífero.',
  badgePtBr: 'Resíduos & Biogás',
  sectorId: 'solid_waste_circular',
  secondarySectorIds: ['contaminated_sites', 'atmospheric_noise_air'],
  macroGroup: 'industry_energy',
  tags: ['aterro sanitario', 'residuos solidos', 'pnrs', 'chorume', 'biogas', 'biometano', 'economia circular', 'metano'],
  terrainStyle: 'industrial_site',
  atmospherePreset: 'cartographic',
  scenarioHighlight: {
    headlinePtBr:
      'Captura de 84% do biogás + valorização circular gera +R$ 9,30 mi em 10 anos e abate 14.800 t CO₂e/ano.',
    tenYearBalanceBrl: 9_300_000,
    co2eAbatementTonYr: 14_800,
    naturalCapitalBrl: 8_950_000,
  },
  primaryKpiLabelPtBr: 'Abatimento de Metano',
  primaryKpiValuePtBr: '14.800 t CO₂e/ano',
  isFictionalDisclaimerPtBr:
    'Cenário fictício de aterro sanitário moderno com tratamento de chorume e aproveitamento energético de biogás; números são ilustrativos.',
  snapshot: {
    projectId: 'ref-aterro-sanitario-biogas',
    title: 'Central de Tratamento de Resíduos — Aterro, Chorume & Biogás',
    vertical: 'contaminated_sites',
    crsEpsg: 31983,
    updatedAtIso: '2026-11-24T12:00:00Z',
    elements: [
      {
        id: 'ate-celula-ativa',
        partitionId: 'part-ate-celula',
        family: 'soil_stratum',
        label: 'Célula Sanitária Impermeabilizada PEAD (0 a -14 m)',
        position: { x: -20, y: 14, z: -4 },
        dimensions: { width: 34, depth: 24, height: 10 },
        attributes: { assemblyKind: 'lined_landfill_cell', hdpeGeomembraneMm: 2.0 },
      },
      {
        id: 'ate-triagem-circular',
        partitionId: 'part-ate-circular',
        family: 'engineered_structure',
        label: 'Galpão de Triagem, Compostagem e Economia Circular',
        position: { x: -26, y: -14, z: 0 },
        dimensions: { width: 18, depth: 12, height: 6.2 },
        attributes: { assemblyKind: 'sorting_recovery_hall', diversionPct: 38 },
      },
      {
        id: 'ate-etr-chorume',
        partitionId: 'part-ate-chorume',
        family: 'engineered_structure',
        label: 'Estação de Tratamento de Chorume (Clarificador + Osmose)',
        position: { x: 16, y: 16, z: 0 },
        dimensions: { width: 14, depth: 14, height: 4.0 },
        attributes: { assemblyKind: 'circular_clarifier', codRemovalPct: 97 },
      },
      {
        id: 'ate-lagoa-chorume',
        partitionId: 'part-ate-chorume',
        family: 'water_body',
        label: 'Lagoa de Equalização de Chorume (Dupla Geomembrana)',
        position: { x: 24, y: -4, z: -1.8 },
        dimensions: { width: 18, depth: 14, height: 3.6 },
        attributes: { assemblyKind: 'leachate_equalization_pond', volumeM3: 12500 },
      },
      {
        id: 'ate-usina-biogas',
        partitionId: 'part-ate-energia',
        family: 'engineered_structure',
        label: 'Usina de Biogás e Purificação de Biometano (2,8 MW)',
        position: { x: 2, y: -12, z: 0 },
        dimensions: { width: 14, depth: 10, height: 5.5 },
        attributes: { assemblyKind: 'pump_house_chp', electricMw: 2.8 },
      },
      {
        id: 'ate-flare-fechado',
        partitionId: 'part-ate-energia',
        family: 'emission_source',
        label: 'Queimador Fechado (Flare) de Emergência 1.000 °C',
        position: { x: 12, y: -22, z: 0 },
        dimensions: { width: 4.4, depth: 4.4, height: 9.5 },
        attributes: { assemblyKind: 'biogas_flare', destructionPct: 99.5 },
      },
      {
        id: 'ate-pluma-vigilancia',
        partitionId: 'part-ate-subsolo',
        family: 'contaminant_plume',
        label: 'Zona de Vigilância Preventiva de Lixiviado (Subsolo)',
        position: { x: 4, y: 4, z: -7 },
        dimensions: { width: 18, depth: 14, height: 4.0 },
        attributes: { assemblyKind: 'leachate_watch_plume', dominantContaminant: 'nitrate' },
      },
      {
        id: 'ate-sensor-ch4',
        partitionId: 'part-ate-iot',
        family: 'iot_sensor',
        label: 'Estação IoT Metano Fugitivo (CH₄), H₂S e Odor',
        position: { x: 0, y: 20, z: 3 },
        dimensions: { width: 2.0, depth: 2.0, height: 4.5 },
        attributes: { assemblyKind: 'iot_telemetry_mast', ch4Ppm: 4.2 },
      },
      {
        id: 'ate-pm-01',
        partitionId: 'part-ate-subsolo',
        family: 'monitoring_well',
        label: 'Poço PM-01 Referência Montante Aterro',
        position: { x: -34, y: 20, z: -11 },
        dimensions: { width: 1.6, depth: 1.6, height: 11 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -5,
          screenBottomM: -11,
          waterLevelM: -4.1,
        },
      },
      {
        id: 'ate-pm-02',
        partitionId: 'part-ate-subsolo',
        family: 'monitoring_well',
        label: 'Poço PM-02 Controle Jusante Lagoa de Chorume',
        position: { x: 32, y: -22, z: -12 },
        dimensions: { width: 1.6, depth: 1.6, height: 12 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -5.5,
          screenBottomM: -12,
          waterLevelM: -5.2,
        },
      },
    ],
    observations: [
      {
        id: 'obs-ate-1',
        elementId: 'ate-pm-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-14T08:00:00Z',
        substanceKey: 'nitrate',
        matrix: 'groundwater',
        concentration: 1_850,
        unit: 'ug/L',
      },
      {
        id: 'obs-ate-2',
        elementId: 'ate-pm-02',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-14T08:40:00Z',
        substanceKey: 'nitrate',
        matrix: 'groundwater',
        concentration: 8_200,
        unit: 'ug/L',
      },
      {
        id: 'obs-ate-3',
        elementId: 'ate-pm-02',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-14T09:10:00Z',
        substanceKey: 'benzene',
        matrix: 'groundwater',
        concentration: 1.4,
        unit: 'ug/L',
      },
      {
        id: 'obs-ate-4',
        elementId: 'ate-pm-02',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-14T09:40:00Z',
        substanceKey: 'lead',
        matrix: 'soil_industrial',
        concentration: 38.0,
        unit: 'mg/kg',
      },
    ],
    conditions: [
      {
        id: 'cond-ate-1',
        code: 'LO-PNRS-19/2026',
        phase: 'LO',
        description:
          'Monitoramento trimestral de aquífero (ABNT NBR 13896), balanço de biogás drenado e eficiência de remoção de DQO do chorume.',
        dueAtIso: '2027-03-15T23:59:59Z',
        completedRatio: 0.84,
        gravity: 5,
        urgency: 4,
        tendency: 4,
      },
    ],
    ghgInputs: [
      {
        id: 'ghg-ate-1',
        scope: 1,
        category: 'Emissões fugitivas residuais de metano em cobertura (16% não capturado)',
        quantity: 92_000,
        unit: 'kg_ch4',
        emissionFactorKgCo2ePerUnit: 27.9,
      },
      {
        id: 'ghg-ate-2',
        scope: 1,
        category: 'Compactadores e pás carregadeiras da frente de célula',
        quantity: 64_000,
        unit: 'L_diesel',
        emissionFactorKgCo2ePerUnit: 2.68,
      },
    ],
    lcaInputs: [
      {
        stageName: 'Triagem Circular e Valorização de Recicláveis',
        massKg: 420_000,
        gwpKgCo2ePerKg: 0.14,
        waterLitersPerKg: 0.7,
        energyMjPerKg: 1.5,
      },
      {
        stageName: 'Tratamento de Chorume e Aproveitamento de Biogás',
        massKg: 310_000,
        gwpKgCo2ePerKg: 0.35,
        waterLitersPerKg: 1.9,
        energyMjPerKg: 2.8,
      },
    ],
  },
  routeFlows: [
    {
      id: 'flow-ate-1',
      fromElementId: 'ate-celula-ativa',
      toElementId: 'ate-usina-biogas',
      streamKind: 'gases_plume',
      label: 'Drenagem ativa de biogás CH₄ -> geração 2,8 MW',
    },
    {
      id: 'flow-ate-2',
      fromElementId: 'ate-usina-biogas',
      toElementId: 'ate-triagem-circular',
      streamKind: 'electricity',
      label: 'Eletricidade do biogás -> esteiras de triagem e ETR',
    },
    {
      id: 'flow-ate-3',
      fromElementId: 'ate-celula-ativa',
      toElementId: 'ate-lagoa-chorume',
      streamKind: 'pfas_metals_runoff',
      label: 'Drenagem de chorume -> lagoa de equalização',
    },
    {
      id: 'flow-ate-4',
      fromElementId: 'ate-lagoa-chorume',
      toElementId: 'ate-etr-chorume',
      streamKind: 'water_cooling',
      label: 'Polimento físico-químico e osmose reversa (97% DQO)',
    },
    {
      id: 'flow-ate-5',
      fromElementId: 'ate-usina-biogas',
      toElementId: 'ate-flare-fechado',
      streamKind: 'gases_plume',
      label: 'Excedente de gás -> queima segura a 1.000 °C',
    },
  ],
});

// Model 11: Terminal Portuário & Dragagem Costeira
const PORTO_TERMINAL_COSTEIRO_MODEL = buildNewReferenceModel({
  caseId: 'porto_terminal_costeiro',
  titlePtBr: 'Terminal Portuário & Dragagem Costeira',
  subtitlePtBr:
    'Cais de atracação com energia de terra (shore-power), parque de tancagem, canal de dragagem CONAMA 454, boia IoT e proteção de manguezal.',
  badgePtBr: 'Portos & Costeiro',
  sectorId: 'coastal_marine_aquaculture',
  secondarySectorIds: ['ports_logistics_linear', 'esg_licensing_diligence'],
  macroGroup: 'territory_cities',
  tags: ['porto', 'terminal portuario', 'dragagem', 'costeiro', 'marinho', 'conama 454', 'manguezal', 'shore power', 'logistica'],
  terrainStyle: 'sanitation_aerial',
  atmospherePreset: 'aerial',
  scenarioHighlight: {
    headlinePtBr:
      'Eletrificação de berços (shore-power) + controle de pluma de dragagem gera +R$ 11,20 mi em 10 anos e evita 5.600 t CO₂e/ano.',
    tenYearBalanceBrl: 11_200_000,
    co2eAbatementTonYr: 5_600,
    naturalCapitalBrl: 15_300_000,
  },
  primaryKpiLabelPtBr: 'Sedimentos CONAMA 454',
  primaryKpiValuePtBr: 'Nível 1 · 100% rastreado',
  isFictionalDisclaimerPtBr:
    'Caso ilustrativo fictício de terminal portuário e monitoramento de dragagem costeira; batimetria, sedimentos e volumes são simulados.',
  snapshot: {
    projectId: 'ref-porto-terminal-costeiro',
    title: 'Terminal Portuário Atlântico — Cais, Dragagem & Manguezal',
    vertical: 'geotech_dams',
    crsEpsg: 31983,
    updatedAtIso: '2026-11-24T12:00:00Z',
    elements: [
      {
        id: 'por-cais-atracacao',
        partitionId: 'part-por-cais',
        family: 'engineered_structure',
        label: 'Cais de Atracação e Píer de Carga Geral (Berços 1 e 2)',
        position: { x: -8, y: 12, z: 0 },
        dimensions: { width: 32, depth: 10, height: 4.5 },
        attributes: { assemblyKind: 'port_berth_pier', draftMeters: 14.5 },
      },
      {
        id: 'por-armazens-retroporto',
        partitionId: 'part-por-retroporto',
        family: 'engineered_structure',
        label: 'Armazém Retroportuário e Pátio de Contêineres',
        position: { x: -26, y: -12, z: 0 },
        dimensions: { width: 20, depth: 14, height: 7.5 },
        attributes: { assemblyKind: 'commercial_building', craneCount: 4 },
      },
      {
        id: 'por-tancagem-granel',
        partitionId: 'part-por-retroporto',
        family: 'engineered_structure',
        label: 'Parque de Tanques de Granéis Líquidos com Dique',
        position: { x: 4, y: -14, z: 0 },
        dimensions: { width: 12, depth: 12, height: 9.0 },
        attributes: { assemblyKind: 'cylindrical_tank_uasb', bundCapacityPct: 115 },
      },
      {
        id: 'por-shore-power',
        partitionId: 'part-por-cais',
        family: 'engineered_structure',
        label: 'Subestação Shore-Power 11 kV (Energia Limpa no Berço)',
        position: { x: -24, y: 10, z: 0 },
        dimensions: { width: 10, depth: 8, height: 4.6 },
        attributes: { assemblyKind: 'substation_230kv', powerMw: 12 },
      },
      {
        id: 'por-canal-dragagem',
        partitionId: 'part-por-marinho',
        family: 'water_body',
        label: 'Canal de Navegação e Bacia de Evolução (Dragagem)',
        position: { x: 14, y: 20, z: -2.0 },
        dimensions: { width: 34, depth: 16, height: 4.0 },
        attributes: { assemblyKind: 'dredging_channel_basin', siltCurtainActive: true },
      },
      {
        id: 'por-pluma-turbidez',
        partitionId: 'part-por-marinho',
        family: 'contaminant_plume',
        label: 'Pluma Controlada de Turbidez e Sedimentos (Cortina)',
        position: { x: 22, y: 12, z: -3.5 },
        dimensions: { width: 18, depth: 12, height: 3.0 },
        attributes: { assemblyKind: 'dredging_sediment_plume', dominantContaminant: 'naphthalene' },
      },
      {
        id: 'por-boia-oceanografica',
        partitionId: 'part-por-iot',
        family: 'iot_sensor',
        label: 'Boia Oceanográfica IoT — Turbidez, Corrente e Óleo',
        position: { x: 24, y: 2, z: 2.5 },
        dimensions: { width: 2.2, depth: 2.2, height: 3.8 },
        attributes: { assemblyKind: 'iot_telemetry_mast', turbidityNtu: 18.5 },
      },
      {
        id: 'por-pm-01',
        partitionId: 'part-por-subsolo',
        family: 'monitoring_well',
        label: 'Poço PM-01 Controle Retroportuário (Tancagem)',
        position: { x: 14, y: -24, z: -9 },
        dimensions: { width: 1.6, depth: 1.6, height: 9 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -3.5,
          screenBottomM: -9,
          waterLevelM: -2.2,
        },
      },
      {
        id: 'por-manguezal-costeiro',
        partitionId: 'part-por-receptor',
        family: 'sensitive_receptor',
        label: 'Área de Manguezal e Estuário Costeiro Protegido',
        position: { x: 34, y: -12, z: 0 },
        dimensions: { width: 14, depth: 16, height: 8 },
        attributes: { assemblyKind: 'urban_forest_cluster', protectedAppHa: 48 },
      },
    ],
    observations: [
      {
        id: 'obs-por-1',
        elementId: 'por-pm-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-13T08:00:00Z',
        substanceKey: 'naphthalene',
        matrix: 'groundwater',
        concentration: 12.0,
        unit: 'ug/L',
      },
      {
        id: 'obs-por-2',
        elementId: 'por-pm-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-13T08:30:00Z',
        substanceKey: 'mercury',
        matrix: 'groundwater',
        concentration: 0.15,
        unit: 'ug/L',
        belowDetectionLimit: true,
      },
      {
        id: 'obs-por-3',
        elementId: 'por-pm-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-13T09:00:00Z',
        substanceKey: 'benzo_a_pyrene',
        matrix: 'soil_industrial',
        concentration: 0.42,
        unit: 'mg/kg',
      },
    ],
    conditions: [
      {
        id: 'cond-por-1',
        code: 'LO-PORT-22/2026',
        phase: 'LO',
        description:
          'Caracterização química de sedimentos (CONAMA 454/2012), cortina de siltagem ativa e monitoramento contínuo de turbidez junto ao manguezal.',
        dueAtIso: '2027-04-10T23:59:59Z',
        completedRatio: 0.89,
        gravity: 5,
        urgency: 4,
        tendency: 3,
      },
    ],
    ghgInputs: [
      {
        id: 'ghg-por-1',
        scope: 1,
        category: 'Rebocadores, dragas e movimentação de pátio (óleo marítimo)',
        quantity: 210_000,
        unit: 'L_diesel',
        emissionFactorKgCo2ePerUnit: 2.68,
      },
      {
        id: 'ghg-por-2',
        scope: 2,
        category: 'Fornecimento elétrico shore-power aos navios atracados',
        quantity: 8_400_000,
        unit: 'kWh',
        emissionFactorKgCo2ePerUnit: 0.045,
      },
    ],
    lcaInputs: [
      {
        stageName: 'Operação de Berço Eletrificado e Dragagem Monitorada',
        massKg: 540_000,
        gwpKgCo2ePerKg: 0.32,
        waterLitersPerKg: 1.1,
        energyMjPerKg: 3.4,
      },
    ],
  },
  routeFlows: [
    {
      id: 'flow-por-1',
      fromElementId: 'por-shore-power',
      toElementId: 'por-cais-atracacao',
      streamKind: 'electricity',
      label: 'Energia de terra 11 kV -> desliga motores auxiliares no cais',
    },
    {
      id: 'flow-por-2',
      fromElementId: 'por-canal-dragagem',
      toElementId: 'por-pluma-turbidez',
      streamKind: 'water_cooling',
      label: 'Suspensão controlada de sedimentos dentro da cortina',
    },
    {
      id: 'flow-por-3',
      fromElementId: 'por-pluma-turbidez',
      toElementId: 'por-boia-oceanografica',
      streamKind: 'pfas_metals_runoff',
      label: 'Monitoramento contínuo antes do manguezal sensível',
    },
    {
      id: 'flow-por-4',
      fromElementId: 'por-tancagem-granel',
      toElementId: 'por-pm-01',
      streamKind: 'pfas_metals_runoff',
      label: 'Auditoria hidrogeológica de HPA e tancagem retroportuária',
    },
    {
      id: 'flow-por-5',
      fromElementId: 'por-cais-atracacao',
      toElementId: 'por-manguezal-costeiro',
      streamKind: 'gases_plume',
      label: 'Redução de emissões SOₓ/NOₓ junto ao estuário',
    },
  ],
});

// Model 12: Planta Química — Tancagem, Flare & Efluentes
const POLO_QUIMICO_PETROQUIMICO_MODEL = buildNewReferenceModel({
  caseId: 'polo_quimico_petroquimico',
  titlePtBr: 'Planta Química — Tancagem, Flare & Efluentes',
  subtitlePtBr:
    'Parque de tanques cilíndricos NR-20, unidade de processo, flare com recuperação de gás, clarificador de efluentes e controle de COV/subsolo.',
  badgePtBr: 'Química & Processos',
  sectorId: 'chemical_petrochemical',
  secondarySectorIds: ['contaminated_sites', 'atmospheric_noise_air'],
  macroGroup: 'industry_energy',
  tags: ['quimica', 'petroquimica', 'tancagem', 'flare', 'efluentes', 'nr-20', 'cov', 'solventes', 'manufatura'],
  terrainStyle: 'industrial_site',
  atmospherePreset: 'aerial',
  scenarioHighlight: {
    headlinePtBr:
      'Recuperação de gás de flare + reúso de efluentes economiza +R$ 10,60 mi em 10 anos e abate 8.900 t CO₂e/ano.',
    tenYearBalanceBrl: 10_600_000,
    co2eAbatementTonYr: 8_900,
    naturalCapitalBrl: 7_200_000,
  },
  primaryKpiLabelPtBr: 'Recuperação de Flare',
  primaryKpiValuePtBr: '92% gás reaproveitado',
  isFictionalDisclaimerPtBr:
    'Modelo demonstrativo fictício de unidade química e petroquímica (NR-20 / CONAMA 430 / CONAMA 420); concentrações e ativos são ilustrativos.',
  snapshot: {
    projectId: 'ref-polo-quimico-petroquimico',
    title: 'Complexo Químico Industrial — Tancagem, Flare & ETE',
    vertical: 'contaminated_sites',
    crsEpsg: 31983,
    updatedAtIso: '2026-11-24T12:00:00Z',
    elements: [
      {
        id: 'qui-solo-industrial',
        partitionId: 'part-qui-subsolo',
        family: 'soil_stratum',
        label: 'Solo Siltoso Industrial e Aquífero Freático (0 a -12 m)',
        position: { x: 0, y: 0, z: -6 },
        dimensions: { width: 82, depth: 70, height: 12 },
        attributes: { assemblyKind: 'stratified_soil_block', porosity: 0.36 },
      },
      {
        id: 'qui-parque-tanques',
        partitionId: 'part-qui-tancagem',
        family: 'engineered_structure',
        label: 'Parque de Tanques Cilíndricos com Bacia de Contenção NR-20',
        position: { x: -24, y: 14, z: 0 },
        dimensions: { width: 14, depth: 14, height: 9.2 },
        attributes: { assemblyKind: 'cylindrical_tank_uasb', tankVolumeM3: 1800 },
      },
      {
        id: 'qui-unidade-processo',
        partitionId: 'part-qui-processo',
        family: 'engineered_structure',
        label: 'Unidade de Reação, Destilação e Recuperação de Solventes',
        position: { x: -2, y: 14, z: 0 },
        dimensions: { width: 18, depth: 14, height: 8.8 },
        attributes: { assemblyKind: 'chemical_reactor_unit', vaporRecoveryPct: 95 },
      },
      {
        id: 'qui-torre-flare',
        partitionId: 'part-qui-emissoes',
        family: 'emission_source',
        label: 'Torre de Flare com Sistema FGRS (Recuperação de Gás)',
        position: { x: 22, y: 18, z: 0 },
        dimensions: { width: 4.5, depth: 4.5, height: 15.0 },
        attributes: { assemblyKind: 'industrial_flare_stack', gasRecoveryPct: 92 },
      },
      {
        id: 'qui-ete-clarificador',
        partitionId: 'part-qui-efluentes',
        family: 'engineered_structure',
        label: 'ETE Industrial — Clarificador Circular e Carvão Ativado',
        position: { x: 22, y: -6, z: 0 },
        dimensions: { width: 14, depth: 14, height: 4.0 },
        attributes: { assemblyKind: 'circular_clarifier', reuseRatioPct: 74 },
      },
      {
        id: 'qui-bacia-emergencia',
        partitionId: 'part-qui-efluentes',
        family: 'water_body',
        label: 'Bacia de Contenção de Emergência e Água de Incêndio',
        position: { x: 4, y: -18, z: -1.8 },
        dimensions: { width: 20, depth: 12, height: 3.6 },
        attributes: { assemblyKind: 'emergency_containment_basin', linedConcrete: true },
      },
      {
        id: 'qui-pluma-solventes',
        partitionId: 'part-qui-subsolo',
        family: 'contaminant_plume',
        label: 'Pluma Histórica de Solventes Clorados / BTEX (Em Remediação)',
        position: { x: -12, y: -8, z: -6.5 },
        dimensions: { width: 22, depth: 16, height: 4.2 },
        attributes: { assemblyKind: 'btex_dnapl_plume', dominantContaminant: 'tetrachloroethene' },
      },
      {
        id: 'qui-sensor-cov',
        partitionId: 'part-qui-iot',
        family: 'iot_sensor',
        label: 'Analisador IoT Contínuo de COV, SO₂ e Integridade LDAR',
        position: { x: 10, y: 6, z: 3 },
        dimensions: { width: 2.0, depth: 2.0, height: 4.2 },
        attributes: { assemblyKind: 'iot_telemetry_mast', vocPpb: 28 },
      },
      {
        id: 'qui-pm-01',
        partitionId: 'part-qui-subsolo',
        family: 'monitoring_well',
        label: 'Poço PM-01 Montante Parque de Tanques',
        position: { x: -34, y: -10, z: -11 },
        dimensions: { width: 1.6, depth: 1.6, height: 11 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -4.5,
          screenBottomM: -11,
          waterLevelM: -3.8,
        },
      },
      {
        id: 'qui-pm-02',
        partitionId: 'part-qui-subsolo',
        family: 'monitoring_well',
        label: 'Poço PM-02 Barreira Hidráulica Jusante',
        position: { x: 26, y: -24, z: -12 },
        dimensions: { width: 1.6, depth: 1.6, height: 12 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -5,
          screenBottomM: -12,
          waterLevelM: -4.5,
        },
      },
    ],
    observations: [
      {
        id: 'obs-qui-1',
        elementId: 'qui-pm-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-15T08:00:00Z',
        substanceKey: 'benzene',
        matrix: 'groundwater',
        concentration: 0.9,
        unit: 'ug/L',
        belowDetectionLimit: true,
      },
      {
        id: 'obs-qui-2',
        elementId: 'qui-pm-02',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-15T08:45:00Z',
        substanceKey: 'tetrachloroethene',
        matrix: 'groundwater',
        concentration: 48.0,
        unit: 'ug/L',
      },
      {
        id: 'obs-qui-3',
        elementId: 'qui-pm-02',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-15T09:15:00Z',
        substanceKey: 'toluene',
        matrix: 'soil_industrial',
        concentration: 14.5,
        unit: 'mg/kg',
      },
    ],
    conditions: [
      {
        id: 'cond-qui-1',
        code: 'LO-QUI-31/2026',
        phase: 'LO',
        description:
          'Programa trimestral LDAR contra emissões fugitivas de COV, operação de barreira hidráulica e balanço de efluentes CONAMA 430.',
        dueAtIso: '2027-02-20T23:59:59Z',
        completedRatio: 0.81,
        gravity: 5,
        urgency: 4,
        tendency: 4,
      },
    ],
    ghgInputs: [
      {
        id: 'ghg-qui-1',
        scope: 1,
        category: 'Combustão de fornos de processo e piloto de flare (gás natural)',
        quantity: 620_000,
        unit: 'm3_gn',
        emissionFactorKgCo2ePerUnit: 2.02,
      },
      {
        id: 'ghg-qui-2',
        scope: 2,
        category: 'Eletricidade industrial (compressores e utilidades)',
        quantity: 14_500_000,
        unit: 'kWh',
        emissionFactorKgCo2ePerUnit: 0.082,
      },
    ],
    lcaInputs: [
      {
        stageName: 'Síntese Química e Destilação com Recuperação de Solventes',
        massKg: 680_000,
        gwpKgCo2ePerKg: 1.65,
        waterLitersPerKg: 6.2,
        energyMjPerKg: 14.8,
      },
      {
        stageName: 'Tratamento Avançado de Efluentes e Reúso Industrial',
        massKg: 210_000,
        gwpKgCo2ePerKg: 0.44,
        waterLitersPerKg: 1.8,
        energyMjPerKg: 3.4,
      },
    ],
  },
  routeFlows: [
    {
      id: 'flow-qui-1',
      fromElementId: 'qui-parque-tanques',
      toElementId: 'qui-unidade-processo',
      streamKind: 'electricity',
      label: 'Alimentação controlada de insumos químicos NR-20',
    },
    {
      id: 'flow-qui-2',
      fromElementId: 'qui-unidade-processo',
      toElementId: 'qui-torre-flare',
      streamKind: 'gases_plume',
      label: 'Alívio de gases de processo -> recuperação FGRS 92%',
    },
    {
      id: 'flow-qui-3',
      fromElementId: 'qui-unidade-processo',
      toElementId: 'qui-ete-clarificador',
      streamKind: 'water_cooling',
      label: 'Efluente industrial -> clarificação e reúso (74%)',
    },
    {
      id: 'flow-qui-4',
      fromElementId: 'qui-parque-tanques',
      toElementId: 'qui-pluma-solventes',
      streamKind: 'pfas_metals_runoff',
      label: 'Passivo histórico monitorado e contido em subsolo',
    },
    {
      id: 'flow-qui-5',
      fromElementId: 'qui-ete-clarificador',
      toElementId: 'qui-bacia-emergencia',
      streamKind: 'water_cooling',
      label: 'Amortecimento de segurança antes do lançamento',
    },
  ],
});

// Model 13: Fazenda ILPF — Pecuária, Solo & Carbono MRV
const FAZENDA_ILPF_CARBONO_MRV_MODEL = buildNewReferenceModel({
  caseId: 'fazenda_ilpf_carbono_mrv',
  titlePtBr: 'Fazenda ILPF — Pecuária, Solo & Carbono MRV',
  subtitlePtBr:
    'Integração Lavoura-Pecuária-Floresta (ILPF), reserva legal EUDR, estoque de carbono no Latossolo, biodigestor de dejetos e torre Eddy Covariance.',
  badgePtBr: 'Agro & MRV',
  sectorId: 'agro_carbon_mrv',
  secondarySectorIds: ['forestry_biodiversity_eudr', 'watersheds_hydrology'],
  macroGroup: 'territory_cities',
  tags: ['fazenda', 'ilpf', 'pecuaria', 'agropecuaria', 'carbono', 'solo', 'mrv', 'biodigestor', 'eudr', 'car'],
  terrainStyle: 'urban_forest',
  atmospherePreset: 'golden_hour',
  scenarioHighlight: {
    headlinePtBr:
      'Manejo ILPF + biodigestor sequestra 4.650 t CO₂e/ano no solo/biomassa e gera +R$ 6,40 mi em 10 anos.',
    tenYearBalanceBrl: 6_400_000,
    co2eAbatementTonYr: 4_650,
    naturalCapitalBrl: 16_900_000,
  },
  primaryKpiLabelPtBr: 'Sequestro de Carbono',
  primaryKpiValuePtBr: '+3,8 t CO₂e / ha·ano',
  isFictionalDisclaimerPtBr:
    'Modelo demonstrativo fictício de fazenda em sistema ILPF com MRV de carbono no solo (ISO 14064-1 / IPCC AFOLU); dados agronômicos são ilustrativos.',
  snapshot: {
    projectId: 'ref-fazenda-ilpf-carbono-mrv',
    title: 'Fazenda Modelo Cerrado — ILPF, Biodigestor & Carbono MRV',
    vertical: 'agro_carbon_mrv',
    crsEpsg: 31982,
    updatedAtIso: '2026-11-24T12:00:00Z',
    elements: [
      {
        id: 'ilpf-solo-carbono',
        partitionId: 'part-ilpf-solo',
        family: 'soil_stratum',
        label: 'Latossolo Vermelho — Estoque de Carbono Orgânico (0 a -1 m)',
        position: { x: 0, y: 0, z: -2.5 },
        dimensions: { width: 84, depth: 72, height: 5 },
        attributes: { assemblyKind: 'stratified_soil_block', carbonStockTha: 78.4 },
      },
      {
        id: 'ilpf-talhao-silvipastoril',
        partitionId: 'part-ilpf-manejo',
        family: 'engineered_structure',
        label: 'Talhão ILPF — Renques Arbóreos, Pastagem e Grãos',
        position: { x: -22, y: 16, z: 0 },
        dimensions: { width: 26, depth: 18, height: 11 },
        attributes: { assemblyKind: 'urban_forest_cluster', shadeCoverPct: 32 },
      },
      {
        id: 'ilpf-reserva-legal',
        partitionId: 'part-ilpf-reserva',
        family: 'engineered_structure',
        label: 'Reserva Legal e APP Ciliar Georreferenciada (CAR / EUDR)',
        position: { x: 24, y: 16, z: 0 },
        dimensions: { width: 24, depth: 18, height: 12 },
        attributes: { assemblyKind: 'urban_forest_cluster', deforestationFreeSince: 2020 },
      },
      {
        id: 'ilpf-biodigestor',
        partitionId: 'part-ilpf-energia',
        family: 'engineered_structure',
        label: 'Biodigestor Anaeróbio de Dejetos Pecuários (Biogás)',
        position: { x: -20, y: -14, z: 0 },
        dimensions: { width: 11, depth: 11, height: 7.0 },
        attributes: { assemblyKind: 'cylindrical_tank_uasb', biogasKwhDay: 1850 },
      },
      {
        id: 'ilpf-lagoa-fertirrigacao',
        partitionId: 'part-ilpf-agua',
        family: 'water_body',
        label: 'Lagoa de Biofertilizante e Fertirrigação Controlada',
        position: { x: 2, y: -16, z: -1.4 },
        dimensions: { width: 18, depth: 12, height: 2.8 },
        attributes: { assemblyKind: 'polishing_lagoon', linedGeomembrane: true },
      },
      {
        id: 'ilpf-frota-precisao',
        partitionId: 'part-ilpf-manejo',
        family: 'engineered_structure',
        label: 'Trator e Semeadora de Plantio Direto (Agricultura de Precisão)',
        position: { x: -6, y: 2, z: 0 },
        dimensions: { width: 4.0, depth: 8.0, height: 3.6 },
        attributes: { assemblyKind: 'haul_truck_vehicle', biodieselBlendPct: 20 },
      },
      {
        id: 'ilpf-torre-eddy',
        partitionId: 'part-ilpf-iot',
        family: 'iot_sensor',
        label: 'Torre Eddy Covariance IoT — Fluxo Líquido CO₂ e CH₄',
        position: { x: 8, y: 8, z: 5 },
        dimensions: { width: 2.2, depth: 2.2, height: 9.0 },
        attributes: { assemblyKind: 'iot_telemetry_mast', neeUmolM2S: -6.2 },
      },
      {
        id: 'ilpf-pm-01',
        partitionId: 'part-ilpf-solo',
        family: 'monitoring_well',
        label: 'Poço / Lisímetro PM-01 Controle de Nitrato no Solo',
        position: { x: 18, y: -22, z: -8 },
        dimensions: { width: 1.6, depth: 1.6, height: 8 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -3,
          screenBottomM: -8,
          waterLevelM: -3.2,
        },
      },
      {
        id: 'ilpf-receptor-nascente',
        partitionId: 'part-ilpf-receptor',
        family: 'sensitive_receptor',
        label: 'Nascente Protegida e Córrego da Microbacia',
        position: { x: 34, y: -18, z: 0 },
        dimensions: { width: 8, depth: 8, height: 4 },
        attributes: { assemblyKind: 'river_outfall_receptor', bufferMeters: 50 },
      },
    ],
    observations: [
      {
        id: 'obs-ilpf-1',
        elementId: 'ilpf-pm-01',
        campaignCode: 'SAFRA-2026',
        sampledAtIso: '2026-11-10T09:00:00Z',
        substanceKey: 'nitrate',
        matrix: 'groundwater',
        concentration: 3_600,
        unit: 'ug/L',
      },
      {
        id: 'obs-ilpf-2',
        elementId: 'ilpf-pm-01',
        campaignCode: 'SAFRA-2026',
        sampledAtIso: '2026-11-10T09:30:00Z',
        substanceKey: 'cadmium',
        matrix: 'soil_agricultural',
        concentration: 0.9,
        unit: 'mg/kg',
      },
      {
        id: 'obs-ilpf-3',
        elementId: 'ilpf-pm-01',
        campaignCode: 'SAFRA-2026',
        sampledAtIso: '2026-11-10T10:00:00Z',
        substanceKey: 'lead',
        matrix: 'soil_agricultural',
        concentration: 18.4,
        unit: 'mg/kg',
      },
    ],
    conditions: [
      {
        id: 'cond-ilpf-1',
        code: 'CAR-EUDR-04/2026',
        phase: 'LO',
        description:
          'Auditoria anual de polígonos livres de desmatamento (EUDR), amostragem de carbono orgânico (0–30 cm) e balanço de biofertilizante.',
        dueAtIso: '2027-07-01T23:59:59Z',
        completedRatio: 0.96,
        gravity: 4,
        urgency: 3,
        tendency: 2,
      },
    ],
    ghgInputs: [
      {
        id: 'ghg-ilpf-1',
        scope: 1,
        category: 'Fermentação entérica de rebanho sob manejo rotacionado',
        quantity: 42_000,
        unit: 'kg_ch4',
        emissionFactorKgCo2ePerUnit: 27.9,
      },
      {
        id: 'ghg-ilpf-2',
        scope: 1,
        category: 'Mecanização de plantio direto com biodiesel B20',
        quantity: 18_500,
        unit: 'L_combustivel',
        emissionFactorKgCo2ePerUnit: 2.15,
      },
    ],
    lcaInputs: [
      {
        stageName: 'Cultivo ILPF com Bioinsumos e Plantio Direto',
        massKg: 350_000,
        gwpKgCo2ePerKg: 0.19,
        waterLitersPerKg: 5.1,
        energyMjPerKg: 2.4,
      },
      {
        stageName: 'Biodigestão de Dejetos e Cogeração Rural',
        massKg: 140_000,
        gwpKgCo2ePerKg: 0.08,
        waterLitersPerKg: 1.2,
        energyMjPerKg: 1.1,
      },
    ],
  },
  routeFlows: [
    {
      id: 'flow-ilpf-1',
      fromElementId: 'ilpf-biodigestor',
      toElementId: 'ilpf-torre-eddy',
      streamKind: 'electricity',
      label: 'Energia do biogás rural -> irrigação e telemetria MRV',
    },
    {
      id: 'flow-ilpf-2',
      fromElementId: 'ilpf-biodigestor',
      toElementId: 'ilpf-lagoa-fertirrigacao',
      streamKind: 'water_cooling',
      label: 'Digestato estabilizado -> fertirrigação controlada',
    },
    {
      id: 'flow-ilpf-3',
      fromElementId: 'ilpf-talhao-silvipastoril',
      toElementId: 'ilpf-torre-eddy',
      streamKind: 'gases_plume',
      label: 'Balanço líquido de carbono medido por Eddy Covariance',
    },
    {
      id: 'flow-ilpf-4',
      fromElementId: 'ilpf-lagoa-fertirrigacao',
      toElementId: 'ilpf-pm-01',
      streamKind: 'pfas_metals_runoff',
      label: 'Monitoramento de nitrato no lisímetro PM-01',
    },
    {
      id: 'flow-ilpf-5',
      fromElementId: 'ilpf-reserva-legal',
      toElementId: 'ilpf-receptor-nascente',
      streamKind: 'water_cooling',
      label: 'Proteção de APP ciliar e recarga da nascente',
    },
  ],
});

// Model 14: Obra Linear / Rodovia — Drenagem, Ruído & Passagem de Fauna
const RODOVIA_OBRA_LINEAR_FAUNA_MODEL = buildNewReferenceModel({
  caseId: 'rodovia_obra_linear_fauna',
  titlePtBr: 'Obra Linear / Rodovia — Drenagem, Ruído & Passagem de Fauna',
  subtitlePtBr:
    'Corredor rodoviário duplicado, passagem superior vegetada de fauna, barreira acústica NBR 10151, caixa separadora de drenagem e talude.',
  badgePtBr: 'Obra Linear & Fauna',
  sectorId: 'ports_logistics_linear',
  secondarySectorIds: ['construction_bim_env', 'forestry_biodiversity_eudr', 'atmospheric_noise_air'],
  macroGroup: 'industry_energy',
  tags: ['rodovia', 'obra linear', 'ferrovia', 'fauna', 'passagem de fauna', 'drenagem', 'ruido', 'bim', 'construcao'],
  terrainStyle: 'urban_forest',
  atmospherePreset: 'aerial',
  scenarioHighlight: {
    headlinePtBr:
      'Passagem vegetada de fauna + drenagem separadora reduz atropelamentos em 89% e economiza +R$ 4,75 mi/10 anos.',
    tenYearBalanceBrl: 4_750_000,
    co2eAbatementTonYr: 1_620,
    naturalCapitalBrl: 11_400_000,
  },
  primaryKpiLabelPtBr: 'Mitigação de Fauna',
  primaryKpiValuePtBr: '-89% atropelamentos',
  isFictionalDisclaimerPtBr:
    'Caso ilustrativo fictício de duplicação rodoviária com passagem de fauna, drenagem pluvial e controle acústico; dados são simulados.',
  snapshot: {
    projectId: 'ref-rodovia-obra-linear-fauna',
    title: 'Corredor Rodoviário Serra Verde — Drenagem, Ruído & Fauna',
    vertical: 'geotech_dams',
    crsEpsg: 31983,
    updatedAtIso: '2026-11-24T12:00:00Z',
    elements: [
      {
        id: 'rod-pista-duplicada',
        partitionId: 'part-rod-eixo',
        family: 'engineered_structure',
        label: 'Corredor Rodoviário Duplicado e Viaduto (KM 142)',
        position: { x: 0, y: 0, z: 0 },
        dimensions: { width: 64, depth: 14, height: 3.4 },
        attributes: { assemblyKind: 'linear_highway_corridor', lanes: 4 },
      },
      {
        id: 'rod-passagem-fauna',
        partitionId: 'part-rod-fauna',
        family: 'engineered_structure',
        label: 'Passagem Superior Vegetada de Fauna (Ecoduto 32 m)',
        position: { x: 0, y: 0, z: 4.2 },
        dimensions: { width: 16, depth: 22, height: 7.5 },
        attributes: { assemblyKind: 'urban_forest_cluster', wildlifeCrossingsMo: 148 },
      },
      {
        id: 'rod-barreira-acustica',
        partitionId: 'part-rod-ruido',
        family: 'engineered_structure',
        label: 'Barreira Acústica Absorvente (ABNT NBR 10151)',
        position: { x: -20, y: 11, z: 0 },
        dimensions: { width: 24, depth: 2.4, height: 4.8 },
        attributes: { assemblyKind: 'acoustic_noise_barrier', attenuationDb: 11.5 },
      },
      {
        id: 'rod-bacia-drenagem',
        partitionId: 'part-rod-drenagem',
        family: 'water_body',
        label: 'Caixa Separadora Água-Óleo e Bacia de Detenção Pluvial',
        position: { x: 24, y: -14, z: -1.6 },
        dimensions: { width: 18, depth: 12, height: 3.2 },
        attributes: { assemblyKind: 'stormwater_retention_basin', oilSeparatorActive: true },
      },
      {
        id: 'rod-talude-corte',
        partitionId: 'part-rod-geotecnia',
        family: 'soil_stratum',
        label: 'Talude de Corte com Hidrossemeadura e Drenos (0 a +9 m)',
        position: { x: -24, y: -16, z: 3 },
        dimensions: { width: 32, depth: 14, height: 9 },
        attributes: { assemblyKind: 'mine_bench', safetyFactor: 1.62 },
      },
      {
        id: 'rod-frota-pesada',
        partitionId: 'part-rod-eixo',
        family: 'engineered_structure',
        label: 'Fluxo de Veículos Pesados (Corredor Logístico)',
        position: { x: 18, y: 0, z: 0 },
        dimensions: { width: 4.2, depth: 12.0, height: 4.1 },
        attributes: { assemblyKind: 'haul_truck_vehicle', vdmVehiclesDay: 18500 },
      },
      {
        id: 'rod-sensor-ruido-fauna',
        partitionId: 'part-rod-iot',
        family: 'iot_sensor',
        label: 'Estação IoT Ruído dB(A), Ar & Armadilha Fotográfica',
        position: { x: -8, y: 16, z: 3 },
        dimensions: { width: 2.0, depth: 2.0, height: 4.2 },
        attributes: { assemblyKind: 'iot_telemetry_mast', laeqDb: 54.2 },
      },
      {
        id: 'rod-pm-01',
        partitionId: 'part-rod-drenagem',
        family: 'monitoring_well',
        label: 'Poço PM-01 Controle de Escoamento e Hidrocarbonetos',
        position: { x: 16, y: -24, z: -9 },
        dimensions: { width: 1.6, depth: 1.6, height: 9 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -3.5,
          screenBottomM: -9,
          waterLevelM: -3.0,
        },
      },
      {
        id: 'rod-comunidade-escola',
        partitionId: 'part-rod-receptor',
        family: 'sensitive_receptor',
        label: 'Núcleo Residencial e Escola Lindeira (Zona Acústica)',
        position: { x: -24, y: 22, z: 0 },
        dimensions: { width: 10, depth: 9, height: 5 },
        attributes: { assemblyKind: 'community_receptor', residentsCount: 920 },
      },
    ],
    observations: [
      {
        id: 'obs-rod-1',
        elementId: 'rod-pm-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-12T14:00:00Z',
        substanceKey: 'toluene',
        matrix: 'groundwater',
        concentration: 0.5,
        unit: 'ug/L',
        belowDetectionLimit: true,
      },
      {
        id: 'obs-rod-2',
        elementId: 'rod-pm-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-12T14:30:00Z',
        substanceKey: 'lead',
        matrix: 'groundwater',
        concentration: 2.8,
        unit: 'ug/L',
      },
      {
        id: 'obs-rod-3',
        elementId: 'rod-pm-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-12T15:00:00Z',
        substanceKey: 'benzo_a_pyrene',
        matrix: 'soil_residential',
        concentration: 0.12,
        unit: 'mg/kg',
      },
    ],
    conditions: [
      {
        id: 'cond-rod-1',
        code: 'LI-ROD-11/2026',
        phase: 'LI',
        description:
          'Monitoramento semestral de uso da passagem de fauna, manutenção das caixas separadoras de óleo e campanha de ruído NBR 10151.',
        dueAtIso: '2027-03-31T23:59:59Z',
        completedRatio: 0.87,
        gravity: 4,
        urgency: 4,
        tendency: 3,
      },
    ],
    ghgInputs: [
      {
        id: 'ghg-rod-1',
        scope: 1,
        category: 'Frota de conservação rodoviária e pavimentação com asfalto morno',
        quantity: 48_000,
        unit: 'L_diesel',
        emissionFactorKgCo2ePerUnit: 2.68,
      },
      {
        id: 'ghg-rod-2',
        scope: 3,
        category: 'Carbono incorporado em concreto, aço e revestimento asfáltico',
        quantity: 1_850,
        unit: 't',
        emissionFactorKgCo2ePerUnit: 145.0,
      },
    ],
    lcaInputs: [
      {
        stageName: 'Terraplenagem, Viaduto e Pavimento com RAP Reciclado',
        massKg: 820_000,
        gwpKgCo2ePerKg: 0.18,
        waterLitersPerKg: 0.9,
        energyMjPerKg: 2.2,
      },
    ],
  },
  routeFlows: [
    {
      id: 'flow-rod-1',
      fromElementId: 'rod-pista-duplicada',
      toElementId: 'rod-bacia-drenagem',
      streamKind: 'water_cooling',
      label: 'Escoamento pluvial da pista -> caixa separadora água-óleo',
    },
    {
      id: 'flow-rod-2',
      fromElementId: 'rod-frota-pesada',
      toElementId: 'rod-barreira-acustica',
      streamKind: 'gases_plume',
      label: 'Atenuação de ruído rodoviário (-11,5 dB) antes da escola',
    },
    {
      id: 'flow-rod-3',
      fromElementId: 'rod-barreira-acustica',
      toElementId: 'rod-sensor-ruido-fauna',
      streamKind: 'electricity',
      label: 'Telemetria contínua de nível de pressão sonora LAeq',
    },
    {
      id: 'flow-rod-4',
      fromElementId: 'rod-bacia-drenagem',
      toElementId: 'rod-pm-01',
      streamKind: 'pfas_metals_runoff',
      label: 'Vigilância de óleos, HPA e metais em caso de derramamento',
    },
    {
      id: 'flow-rod-5',
      fromElementId: 'rod-talude-corte',
      toElementId: 'rod-passagem-fauna',
      streamKind: 'water_cooling',
      label: 'Conectividade ecológica de talude vegetado ao ecoduto',
    },
  ],
});

// Model 15: Barragem Geotécnica — Piezometria & Estabilidade
const BARRAGEM_REJEITOS_PIEZOMETRIA_MODEL = buildNewReferenceModel({
  caseId: 'barragem_rejeitos_piezometria',
  titlePtBr: 'Barragem Geotécnica — Piezometria & Estabilidade',
  subtitlePtBr:
    'Maciço compactado alteado a jusante, vertedouro de emergência, reservatório de clarificação, piezômetros de corda vibrante e radar de talude.',
  badgePtBr: 'Geotecnia & PNSB',
  sectorId: 'geotech_dams',
  secondarySectorIds: ['rare_earths_mining', 'watersheds_hydrology'],
  macroGroup: 'subsoil_water',
  tags: ['barragem', 'geotecnia', 'piezometria', 'piezometro', 'inclinometro', 'estabilidade', 'fator de seguranca', 'anm 95', 'pnsb', 'talude'],
  terrainStyle: 'mine_relief',
  atmospherePreset: 'cartographic',
  scenarioHighlight: {
    headlinePtBr:
      'Telemetria geotécnica 24/7 + drenagem interna mantém Fator de Segurança 1,68 e evita +R$ 18,50 mi em risco operacional.',
    tenYearBalanceBrl: 18_500_000,
    co2eAbatementTonYr: 1_150,
    naturalCapitalBrl: 13_200_000,
  },
  primaryKpiLabelPtBr: 'Fator de Segurança (FS)',
  primaryKpiValuePtBr: 'FS 1,68 · Nível Normal',
  isFictionalDisclaimerPtBr:
    'Modelo demonstrativo fictício de barragem geotécnica instrumentada sob PNSB / ANM 95/2022; leituras de poropressão e estabilidade são ilustrativas.',
  snapshot: {
    projectId: 'ref-barragem-rejeitos-piezometria',
    title: 'Barragem de Contenção Serra Alta — Piezometria & Estabilidade 3D',
    vertical: 'geotech_dams',
    crsEpsg: 31983,
    updatedAtIso: '2026-11-24T12:00:00Z',
    elements: [
      {
        id: 'bar-macico-principal',
        partitionId: 'part-bar-macico',
        family: 'engineered_structure',
        label: 'Maciço Compactado Principal (Alteamento a Jusante, FS 1,68)',
        position: { x: 0, y: 2, z: 0 },
        dimensions: { width: 52, depth: 18, height: 12 },
        attributes: { assemblyKind: 'geotech_embankment', safetyFactorMin: 1.68 },
      },
      {
        id: 'bar-fundacao-rocha',
        partitionId: 'part-bar-fundacao',
        family: 'soil_stratum',
        label: 'Fundação Saprolítica e Embasamento Rochoso (0 a -14 m)',
        position: { x: 0, y: 0, z: -7 },
        dimensions: { width: 82, depth: 66, height: 14 },
        attributes: { assemblyKind: 'stratified_soil_block', frictionAngleDeg: 34 },
      },
      {
        id: 'bar-reservatorio-agua',
        partitionId: 'part-bar-reservatorio',
        family: 'water_body',
        label: 'Reservatório de Clarificação e Borda Livre (4,2 m)',
        position: { x: 0, y: 22, z: -1.5 },
        dimensions: { width: 50, depth: 20, height: 3.5 },
        attributes: { assemblyKind: 'tailings_clarification_lake', freeboardM: 4.2 },
      },
      {
        id: 'bar-vertedouro',
        partitionId: 'part-bar-macico',
        family: 'engineered_structure',
        label: 'Vertedouro de Emergência em Concreto e Bacia de Dissipação',
        position: { x: -32, y: 6, z: 0 },
        dimensions: { width: 10, depth: 26, height: 5.0 },
        attributes: { assemblyKind: 'spillway_concrete_chute', designReturnPeriodYr: 10000 },
      },
      {
        id: 'bar-piezometro-iot',
        partitionId: 'part-bar-instrumentacao',
        family: 'iot_sensor',
        label: 'Piezômetro de Corda Vibrante PCV-01 (Telemetria 24/7)',
        position: { x: -10, y: -4, z: 6 },
        dimensions: { width: 2.0, depth: 2.0, height: 5.5 },
        attributes: { assemblyKind: 'iot_telemetry_mast', porePressureKpa: 104.2 },
      },
      {
        id: 'bar-radar-talude',
        partitionId: 'part-bar-instrumentacao',
        family: 'iot_sensor',
        label: 'Radar Interferométrico de Estabilidade de Talude (Submilimétrico)',
        position: { x: 24, y: -20, z: 4 },
        dimensions: { width: 2.4, depth: 2.4, height: 5.0 },
        attributes: { assemblyKind: 'proximity_radar_tower', displacementMm: 0.4 },
      },
      {
        id: 'bar-pm-crista',
        partitionId: 'part-bar-instrumentacao',
        family: 'monitoring_well',
        label: 'Inclinômetro & Poço PM-01 Crista do Maciço',
        position: { x: 10, y: 2, z: -12 },
        dimensions: { width: 1.6, depth: 1.6, height: 12 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -5,
          screenBottomM: -12,
          waterLevelM: -6.4,
        },
      },
      {
        id: 'bar-pm-pe-talude',
        partitionId: 'part-bar-instrumentacao',
        family: 'monitoring_well',
        label: 'Poço PM-02 Pé de Talude e Dreno de Fundo',
        position: { x: 4, y: -16, z: -10 },
        dimensions: { width: 1.6, depth: 1.6, height: 10 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -4,
          screenBottomM: -10,
          waterLevelM: -4.2,
        },
      },
      {
        id: 'bar-zona-poropressao',
        partitionId: 'part-bar-instrumentacao',
        family: 'contaminant_plume',
        label: 'Envelope de Monitoramento de Linha Freática Interna',
        position: { x: 0, y: -6, z: -4 },
        dimensions: { width: 28, depth: 10, height: 3.6 },
        attributes: { assemblyKind: 'phreatic_surface_zone', status: 'controlled' },
      },
      {
        id: 'bar-receptor-zass',
        partitionId: 'part-bar-receptor',
        family: 'sensitive_receptor',
        label: 'Vale a Jusante — Rota de Segurança e Monitoramento PAEBM',
        position: { x: -24, y: -26, z: 0 },
        dimensions: { width: 10, depth: 8, height: 4.5 },
        attributes: { assemblyKind: 'community_receptor', sirensActive: 4 },
      },
    ],
    observations: [
      {
        id: 'obs-bar-1',
        elementId: 'bar-pm-crista',
        campaignCode: '2026-M11',
        sampledAtIso: '2026-11-18T08:00:00Z',
        substanceKey: 'arsenic',
        matrix: 'groundwater',
        concentration: 4.2,
        unit: 'ug/L',
      },
      {
        id: 'obs-bar-2',
        elementId: 'bar-pm-pe-talude',
        campaignCode: '2026-M11',
        sampledAtIso: '2026-11-18T08:30:00Z',
        substanceKey: 'lead',
        matrix: 'groundwater',
        concentration: 3.5,
        unit: 'ug/L',
      },
      {
        id: 'obs-bar-3',
        elementId: 'bar-pm-pe-talude',
        campaignCode: '2026-M11',
        sampledAtIso: '2026-11-18T09:00:00Z',
        substanceKey: 'nickel',
        matrix: 'soil_industrial',
        concentration: 36.0,
        unit: 'mg/kg',
      },
    ],
    conditions: [
      {
        id: 'cond-bar-1',
        code: 'ANM95-DCE-02/2026',
        phase: 'LO',
        description:
          'Auditoria semestral de estabilidade (DCE), calibração de piezômetros automatizados e simulado anual do PAEBM.',
        dueAtIso: '2027-03-20T23:59:59Z',
        completedRatio: 0.95,
        gravity: 5,
        urgency: 5,
        tendency: 3,
      },
    ],
    ghgInputs: [
      {
        id: 'ghg-bar-1',
        scope: 1,
        category: 'Manutenção geotécnica de bermas e drenagem superficial',
        quantity: 14_000,
        unit: 'L_diesel',
        emissionFactorKgCo2ePerUnit: 2.68,
      },
      {
        id: 'ghg-bar-2',
        scope: 2,
        category: 'Bombeamento de recirculação e estações telemétricas',
        quantity: 165_000,
        unit: 'kWh',
        emissionFactorKgCo2ePerUnit: 0.045,
      },
    ],
    lcaInputs: [
      {
        stageName: 'Instrumentação Geotécnica e Drenagem Interna de Maciço',
        massKg: 115_000,
        gwpKgCo2ePerKg: 0.22,
        waterLitersPerKg: 1.0,
        energyMjPerKg: 2.5,
      },
    ],
  },
  routeFlows: [
    {
      id: 'flow-bar-1',
      fromElementId: 'bar-reservatorio-agua',
      toElementId: 'bar-vertedouro',
      streamKind: 'water_cooling',
      label: 'Escoamento de segurança -> vertedouro (TR 10.000 anos)',
    },
    {
      id: 'flow-bar-2',
      fromElementId: 'bar-reservatorio-agua',
      toElementId: 'bar-pm-crista',
      streamKind: 'water_cooling',
      label: 'Monitoramento contínuo da linha freática interna',
    },
    {
      id: 'flow-bar-3',
      fromElementId: 'bar-piezometro-iot',
      toElementId: 'bar-radar-talude',
      streamKind: 'electricity',
      label: 'Rede telemétrica redundante de poropressão e deformação',
    },
    {
      id: 'flow-bar-4',
      fromElementId: 'bar-zona-poropressao',
      toElementId: 'bar-pm-pe-talude',
      streamKind: 'pfas_metals_runoff',
      label: 'Dreno interno de pé de talude -> coleta e análise de água',
    },
    {
      id: 'flow-bar-5',
      fromElementId: 'bar-radar-talude',
      toElementId: 'bar-receptor-zass',
      streamKind: 'gases_plume',
      label: 'Integração preventiva de monitoramento ao PAEBM',
    },
  ],
});

// Model 16: Fábrica Manufatura — Mapa de Ruído, Calor & SST NR-15
const PLANTA_INDUSTRIAL_SST_RUIDO_MODEL = buildNewReferenceModel({
  caseId: 'planta_industrial_sst_ruido',
  titlePtBr: 'Fábrica Manufatura — Mapa de Ruído, Calor & SST NR-15',
  subtitlePtBr:
    'Nave de estamparia e fornos térmicos, lavador de névoas, mapa 3D de ruído > 85 dB(A) e calor IBUTG, dosimetria IoT e cabine ergonômica.',
  badgePtBr: 'SST & Ruído NR-15',
  sectorId: 'occupational_ohs',
  secondarySectorIds: ['atmospheric_noise_air', 'chemical_petrochemical'],
  macroGroup: 'people_esg',
  tags: ['fabrica', 'manufatura', 'sst', 'nr-15', 'nr-17', 'pgr', 'ruido', 'calor', 'ibutg', 'ergonomia', 'higiene ocupacional'],
  terrainStyle: 'industrial_site',
  atmospherePreset: 'flat',
  scenarioHighlight: {
    headlinePtBr:
      'Enclausuramento acústico + ventilação localizada reduz exposição > 85 dB(A) em 74% e gera +R$ 3,90 mi/10 anos.',
    tenYearBalanceBrl: 3_900_000,
    co2eAbatementTonYr: 840,
    naturalCapitalBrl: 4_500_000,
  },
  primaryKpiLabelPtBr: 'Redução de Exposição SST',
  primaryKpiValuePtBr: '-74% acima de 85 dB(A)',
  isFictionalDisclaimerPtBr:
    'Cenário fictício de higiene ocupacional e mapa de ruído/calor industrial sob NR-01/NR-09/NR-15/NR-17; medições são demonstrativas.',
  snapshot: {
    projectId: 'ref-planta-industrial-sst-ruido',
    title: 'Planta de Manufatura Metálica — Mapa de Ruído, Calor & SST 3D',
    vertical: 'occupational_ohs',
    crsEpsg: 31983,
    updatedAtIso: '2026-11-24T12:00:00Z',
    elements: [
      {
        id: 'sst-nave-estamparia',
        partitionId: 'part-sst-fabrica',
        family: 'engineered_structure',
        label: 'Nave Industrial de Estamparia, Prensas e Usinagem',
        position: { x: -12, y: 10, z: 0 },
        dimensions: { width: 30, depth: 20, height: 7.5 },
        attributes: { assemblyKind: 'manufacturing_plant_hall', workerCount: 140 },
      },
      {
        id: 'sst-fornos-calor',
        partitionId: 'part-sst-fabrica',
        family: 'emission_source',
        label: 'Linha de Fornos Térmicos (Fonte de Calor IBUTG e Fumos)',
        position: { x: 14, y: 12, z: 0 },
        dimensions: { width: 12, depth: 10, height: 6.5 },
        attributes: { assemblyKind: 'thermal_furnace_line', ibutgC: 27.4 },
      },
      {
        id: 'sst-lavador-nevoas',
        partitionId: 'part-sst-controle',
        family: 'engineered_structure',
        label: 'Exaustão Local e Lavador de Névoas de Óleo (98%)',
        position: { x: 26, y: 0, z: 0 },
        dimensions: { width: 8, depth: 8, height: 8.0 },
        attributes: { assemblyKind: 'cylindrical_tank_uasb', captureEfficiencyPct: 98 },
      },
      {
        id: 'sst-zona-ruido-calor',
        partitionId: 'part-sst-risco',
        family: 'contaminant_plume',
        label: 'Envelope Acústico e Térmico Crítico (> 85 dB(A) / NR-15)',
        position: { x: 4, y: 6, z: 2.2 },
        dimensions: { width: 22, depth: 16, height: 4.4 },
        attributes: { assemblyKind: 'noise_heat_hazard_zone', peakDbA: 89.5 },
      },
      {
        id: 'sst-cabine-ergonomica',
        partitionId: 'part-sst-controle',
        family: 'engineered_structure',
        label: 'Cabine Acústica Climatizada e Sala de Pausa NR-17',
        position: { x: -24, y: -14, z: 0 },
        dimensions: { width: 12, depth: 9, height: 4.2 },
        attributes: { assemblyKind: 'safety_control_booth', indoorDbA: 58 },
      },
      {
        id: 'sst-bacia-fluido-corte',
        partitionId: 'part-sst-controle',
        family: 'water_body',
        label: 'Bacia de Contenção e Recirculação de Fluido de Corte',
        position: { x: 8, y: -16, z: -1.4 },
        dimensions: { width: 14, depth: 10, height: 2.8 },
        attributes: { assemblyKind: 'coolant_containment_basin', closedLoop: true },
      },
      {
        id: 'sst-sensor-dosimetria',
        partitionId: 'part-sst-iot',
        family: 'iot_sensor',
        label: 'Estação IoT — Ruído Contínuo dB(A), IBUTG e PM2.5',
        position: { x: 2, y: -4, z: 3 },
        dimensions: { width: 2.0, depth: 2.0, height: 4.0 },
        attributes: { assemblyKind: 'iot_telemetry_mast', gheCode: 'GHE-PRENSAS-01' },
      },
      {
        id: 'sst-pm-01',
        partitionId: 'part-sst-subsolo',
        family: 'monitoring_well',
        label: 'Poço PM-01 Controle Ambiental Sob Piso Industrial',
        position: { x: 24, y: -20, z: -9 },
        dimensions: { width: 1.6, depth: 1.6, height: 9 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -3.5,
          screenBottomM: -9,
          waterLevelM: -3.6,
        },
      },
      {
        id: 'sst-receptor-vizinhanca',
        partitionId: 'part-sst-receptor',
        family: 'sensitive_receptor',
        label: 'Ambulatório Interno e Bairro Vizinho (Limite NBR 10151)',
        position: { x: -34, y: 20, z: 0 },
        dimensions: { width: 9, depth: 8, height: 4.5 },
        attributes: { assemblyKind: 'community_receptor', boundaryDbA: 53.5 },
      },
    ],
    observations: [
      {
        id: 'obs-sst-1',
        elementId: 'sst-pm-01',
        campaignCode: 'PGR-2026-Q4',
        sampledAtIso: '2026-11-17T10:00:00Z',
        substanceKey: 'trichloroethene',
        matrix: 'groundwater',
        concentration: 4.5,
        unit: 'ug/L',
      },
      {
        id: 'obs-sst-2',
        elementId: 'sst-pm-01',
        campaignCode: 'PGR-2026-Q4',
        sampledAtIso: '2026-11-17T10:30:00Z',
        substanceKey: 'chromium_vi',
        matrix: 'soil_industrial',
        concentration: 1.2,
        unit: 'mg/kg',
      },
      {
        id: 'obs-sst-3',
        elementId: 'sst-pm-01',
        campaignCode: 'PGR-2026-Q4',
        sampledAtIso: '2026-11-17T11:00:00Z',
        substanceKey: 'nickel',
        matrix: 'soil_industrial',
        concentration: 22.0,
        unit: 'mg/kg',
      },
    ],
    conditions: [
      {
        id: 'cond-sst-1',
        code: 'PGR-NR15-08/2026',
        phase: 'LO',
        description:
          'Revisão trimestral de dosimetria de ruído (NHO 01), monitoramento térmico IBUTG (NHO 06) e verificação de vazão dos lavadores.',
        dueAtIso: '2027-02-28T23:59:59Z',
        completedRatio: 0.91,
        gravity: 5,
        urgency: 4,
        tendency: 3,
      },
    ],
    ghgInputs: [
      {
        id: 'ghg-sst-1',
        scope: 1,
        category: 'Gás natural nos fornos de tratamento térmico',
        quantity: 142_000,
        unit: 'm3_gn',
        emissionFactorKgCo2ePerUnit: 2.02,
      },
      {
        id: 'ghg-sst-2',
        scope: 2,
        category: 'Eletricidade das prensas, exaustão e climatização ergonômica',
        quantity: 3_400_000,
        unit: 'kWh',
        emissionFactorKgCo2ePerUnit: 0.082,
      },
    ],
    lcaInputs: [
      {
        stageName: 'Estamparia, Lavagem de Névoas e Reciclagem de Fluido de Corte',
        massKg: 270_000,
        gwpKgCo2ePerKg: 0.74,
        waterLitersPerKg: 3.1,
        energyMjPerKg: 7.4,
      },
    ],
  },
  routeFlows: [
    {
      id: 'flow-sst-1',
      fromElementId: 'sst-nave-estamparia',
      toElementId: 'sst-zona-ruido-calor',
      streamKind: 'gases_plume',
      label: 'Propagação de ruído de prensas e calor radiante (NR-15)',
    },
    {
      id: 'flow-sst-2',
      fromElementId: 'sst-fornos-calor',
      toElementId: 'sst-lavador-nevoas',
      streamKind: 'gases_plume',
      label: 'Exaustão localizada de fumos e névoas de óleo (98%)',
    },
    {
      id: 'flow-sst-3',
      fromElementId: 'sst-cabine-ergonomica',
      toElementId: 'sst-sensor-dosimetria',
      streamKind: 'electricity',
      label: 'Painel de telemetria SST em tempo real (dB(A) e IBUTG)',
    },
    {
      id: 'flow-sst-4',
      fromElementId: 'sst-nave-estamparia',
      toElementId: 'sst-bacia-fluido-corte',
      streamKind: 'water_cooling',
      label: 'Circuito fechado de fluido de corte e resfriamento',
    },
    {
      id: 'flow-sst-5',
      fromElementId: 'sst-bacia-fluido-corte',
      toElementId: 'sst-pm-01',
      streamKind: 'pfas_metals_runoff',
      label: 'Auditoria preventiva de solventes e metais sob piso',
    },
  ],
});

export const UNIVERSAL_REFERENCE_MODELS_CATALOG: readonly UniversalReferenceModelEntry[] =
  Object.freeze([
    ...CLASSIC_SIX_MODELS,
    TERRAS_RARAS_MODEL,
    BACIA_HIDROGRAFICA_MODEL,
    PARQUE_SOLAR_BESS_H2_MODEL,
    ATERRO_SANITARIO_BIOGAS_MODEL,
    PORTO_TERMINAL_COSTEIRO_MODEL,
    POLO_QUIMICO_PETROQUIMICO_MODEL,
    FAZENDA_ILPF_CARBONO_MRV_MODEL,
    RODOVIA_OBRA_LINEAR_FAUNA_MODEL,
    BARRAGEM_REJEITOS_PIEZOMETRIA_MODEL,
    PLANTA_INDUSTRIAL_SST_RUIDO_MODEL,
  ]);

const REFERENCE_MODEL_BY_ID: ReadonlyMap<UniversalReferenceModelId, UniversalReferenceModelEntry> =
  new Map(UNIVERSAL_REFERENCE_MODELS_CATALOG.map((entry) => [entry.caseId, entry]));

export function getUniversalReferenceModelById(
  caseId: UniversalReferenceModelId,
): UniversalReferenceModelEntry {
  return (
    REFERENCE_MODEL_BY_ID.get(caseId) ??
    (UNIVERSAL_REFERENCE_MODELS_CATALOG[0] as UniversalReferenceModelEntry)
  );
}

// ---------------------------------------------------------------------------
// 4. Deterministic Accent-Insensitive Search & Filtering
// ---------------------------------------------------------------------------

function normalizeSearchToken(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function filterUniversalReferenceModels(
  options?: UniversalReferenceModelFilterOptions,
): readonly UniversalReferenceModelEntry[] {
  const rawMacro = typeof options?.macroGroup === 'string' ? options.macroGroup.trim() : '';
  const rawSector = typeof options?.sectorId === 'string' ? options.sectorId.trim() : '';
  const normalizedQuery =
    typeof options?.query === 'string' ? normalizeSearchToken(options.query) : '';

  const applyMacro = rawMacro.length > 0 && rawMacro !== 'all';
  const applySector = rawSector.length > 0 && rawSector !== 'all';
  const queryTerms =
    normalizedQuery.length > 0
      ? normalizedQuery.split(/\s+/).filter((term) => term.length > 0)
      : [];

  return UNIVERSAL_REFERENCE_MODELS_CATALOG.filter((model) => {
    if (applyMacro && model.macroGroup !== rawMacro) {
      return false;
    }

    if (applySector) {
      const matchesPrimary = model.sectorId === rawSector;
      const matchesSecondary = model.secondarySectorIds.some((id) => id === rawSector);
      if (!matchesPrimary && !matchesSecondary) {
        return false;
      }
    }

    if (queryTerms.length > 0) {
      const sector = SECTOR_BY_ID.get(model.sectorId);
      const haystack = normalizeSearchToken(
        [
          model.caseId,
          model.titlePtBr,
          model.subtitlePtBr,
          model.badgePtBr,
          model.sectorId,
          model.macroGroup,
          model.snapshot.title,
          model.scenarioHighlight.headlinePtBr,
          model.executiveMetrics.primaryKpiLabelPtBr,
          model.executiveMetrics.primaryKpiValuePtBr,
          sector?.labelPtBr ?? '',
          sector?.shortTagPtBr ?? '',
          ...model.tags,
          ...model.secondarySectorIds,
        ].join(' '),
      );
      for (const term of queryTerms) {
        if (!haystack.includes(term)) {
          return false;
        }
      }
    }

    return true;
  });
}

// ---------------------------------------------------------------------------
// 5. Open Digital Twin Starter Generator for ANY of the 19 Sectors or Custom Text
// ---------------------------------------------------------------------------

function slugifyAscii(raw: string, fallback: string): string {
  const cleaned = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  return cleaned.length > 0 ? cleaned : fallback;
}

function inferTerrainForCustomLabel(
  label: string,
  fallback: ShowcaseTerrainStyle,
): ShowcaseTerrainStyle {
  const normalized = normalizeSearchToken(label);
  if (
    /\b(vinicola\w*|fazenda\w*|agro\w*|floresta\w*|parque\w*|bosque\w*|reserva\w*|sitio\w*|ecotur\w*|campus)\b/.test(
      normalized,
    )
  ) {
    return 'urban_forest';
  }
  if (
    /\b(aeroporto\w*|hospital\w*|universidad\w*|shopping\w*|edificio\w*|torre\w*|datacenter\w*|solar\w*|energia\w*|hub)\b/.test(
      normalized,
    )
  ) {
    return 'datacenter_aerial';
  }
  if (
    /\b(porto\w*|terminal\s+portuari\w*|marinh\w*|costeir\w*|praia\w*|rio\w*|bacia\w*|lago\w*|agua\w*|saneament\w*|aquicultur\w*|piscicultur\w*)\b/.test(
      normalized,
    )
  ) {
    return 'sanitation_aerial';
  }
  if (/\b(mina\w*|minerac\w*|pedreir\w*|lavra\w*|barrag\w*|talud\w*|geotecn\w*)\b/.test(normalized)) {
    return 'mine_relief';
  }
  return fallback;
}

interface SectorStarterBlueprint {
  readonly mainStructureLabel: (domain: string) => string;
  readonly mainAssemblyKind: string;
  readonly utilityLabel: (domain: string) => string;
  readonly utilityAssemblyKind: string;
  readonly waterLabel: (domain: string) => string;
  readonly waterAssemblyKind: string;
  readonly aspectSourceLabel: (domain: string) => string;
  readonly aspectAssemblyKind: string;
  readonly sensorLabel: (domain: string) => string;
  readonly receptorLabel: (domain: string) => string;
  readonly stratumLabel: string;
  readonly substanceA: { readonly key: string; readonly conc: number };
  readonly substanceB: { readonly key: string; readonly matrix: 'soil_industrial' | 'soil_residential' | 'soil_agricultural'; readonly conc: number };
  readonly conditionCode: string;
  readonly conditionDesc: (domain: string) => string;
  readonly ghgCategory: (domain: string) => string;
  readonly lcaStage: (domain: string) => string;
}

const CUSTOM_STARTER_BLUEPRINTS: Readonly<Partial<Record<UniversalSectorId, SectorStarterBlueprint>>> =
  Object.freeze({
    forestry_biodiversity_eudr: {
      mainStructureLabel: (d) => `Maciço Florestal e Corredor Ecológico — ${d}`,
      mainAssemblyKind: 'urban_forest_cluster',
      utilityLabel: (d) => `Base de Manejo Florestal e Viveiro — ${d}`,
      utilityAssemblyKind: 'eco_pavilion_timber',
      waterLabel: () => 'Corredor Hídrico Ciliar e Nascente Protegida',
      waterAssemblyKind: 'riparian_water_corridor',
      aspectSourceLabel: () => 'Borda de Monitoramento de Queimadas e Microclima',
      aspectAssemblyKind: 'fugitive_dust_source',
      sensorLabel: () => 'Torre IoT Biodiversidade, Dossel e Polígonos EUDR',
      receptorLabel: () => 'Comunidade Local e Unidade de Conservação Lindeira',
      stratumLabel: 'Solo Florestal Orgânico e Serrapilheira (0 a -6 m)',
      substanceA: { key: 'nitrate', conc: 1_650 },
      substanceB: { key: 'lead', matrix: 'soil_agricultural', conc: 11.0 },
      conditionCode: 'EUDR-CAR-01/2026',
      conditionDesc: (d) =>
        `Rastreabilidade georreferenciada (EUDR / CAR) e inventário anual de biodiversidade para ${d}.`,
      ghgCategory: (d) => `Operação de campo e viveiro florestal (${d})`,
      lcaStage: (d) => `Conservação, restauração nativa e manejo (${d})`,
    },
    construction_bim_env: {
      mainStructureLabel: (d) => `Edificação Principal & Modelo BIM Ambiental — ${d}`,
      mainAssemblyKind: 'commercial_building',
      utilityLabel: (d) => `Central de Resíduos PGRCC e Energia Solar — ${d}`,
      utilityAssemblyKind: 'sorting_recovery_hall',
      waterLabel: () => 'Cisterna de Reúso Pluvial e Bacia de Detenção',
      waterAssemblyKind: 'stormwater_retention_basin',
      aspectSourceLabel: () => 'Frente de Obra — Controle de Poeira PM10 e Ruído',
      aspectAssemblyKind: 'fugitive_dust_source',
      sensorLabel: () => 'Estação IoT Ruído de Vizinhança, Vibração e Ar',
      receptorLabel: () => 'Edificações e Moradores do Entorno Urbano',
      stratumLabel: 'Subsolo de Fundação e Escavação Controlada (0 a -10 m)',
      substanceA: { key: 'lead', conc: 2.2 },
      substanceB: { key: 'benzo_a_pyrene', matrix: 'soil_residential', conc: 0.14 },
      conditionCode: 'PGRCC-LI-01/2026',
      conditionDesc: (d) =>
        `Execução do PGRCC (CONAMA 307), ACV de materiais estruturais e controle de ruído em ${d}.`,
      ghgCategory: (d) => `Canteiro de obras e carbono incorporado em materiais (${d})`,
      lcaStage: (d) => `Estrutura, fachadas eficientes e triagem de resíduos (${d})`,
    },
    atmospheric_noise_air: {
      mainStructureLabel: (d) => `Instalação Industrial & Controle Atmosférico — ${d}`,
      mainAssemblyKind: 'manufacturing_plant_hall',
      utilityLabel: (d) => `Sistema de Filtragem de Mangas e Lavador — ${d}`,
      utilityAssemblyKind: 'cylindrical_tank_uasb',
      waterLabel: () => 'Bacia de Recirculação do Lavador de Gases',
      waterAssemblyKind: 'aeration_basin',
      aspectSourceLabel: () => 'Chaminé Principal com Monitoramento Contínuo CEMS',
      aspectAssemblyKind: 'industrial_flare_stack',
      sensorLabel: () => 'Estação IoT Qualidade do Ar (PM2.5/NOₓ) e Ruído NBR 10151',
      receptorLabel: () => 'Área Urbana e Escola na Direção Predominante do Vento',
      stratumLabel: 'Solo Superficial sob Área de Deposição Atmosférica (0 a -8 m)',
      substanceA: { key: 'nitrate', conc: 3_200 },
      substanceB: { key: 'benzo_a_pyrene', matrix: 'soil_industrial', conc: 0.35 },
      conditionCode: 'AR-CEMS-01/2026',
      conditionDesc: (d) =>
        `Monitoramento contínuo de emissões atmosféricas (CONAMA 491/382) e campanha acústica em ${d}.`,
      ghgCategory: (d) => `Combustão estacionária e processos atmosféricos (${d})`,
      lcaStage: (d) => `Abatimento de gases e eficiência energética (${d})`,
    },
    esg_licensing_diligence: {
      mainStructureLabel: (d) => `Unidade Operacional Auditada (ESG / Due Diligence) — ${d}`,
      mainAssemblyKind: 'commercial_building',
      utilityLabel: (d) => `Central de Utilidades, Resíduos e Contenção — ${d}`,
      utilityAssemblyKind: 'pump_house_chp',
      waterLabel: () => 'Bacia de Drenagem Pluvial e Controle de Efluentes',
      waterAssemblyKind: 'stormwater_retention_basin',
      aspectSourceLabel: () => 'Fontes Operacionais Inventariadas (ISO 14064-1)',
      aspectAssemblyKind: 'backup_generator_hall',
      sensorLabel: () => 'Estação IoT de Evidências Ambientais e Condicionantes',
      receptorLabel: () => 'Comunidade Vizinha e Partes Interessadas (Stakeholders)',
      stratumLabel: 'Perfil Hidrogeológico de Avaliação Preliminar (0 a -10 m)',
      substanceA: { key: 'benzene', conc: 1.1 },
      substanceB: { key: 'lead', matrix: 'soil_industrial', conc: 24.0 },
      conditionCode: 'LO-ESG-01/2026',
      conditionDesc: (d) =>
        `Cumprimento de condicionantes LP/LI/LO, inventário ISO 14064-1 e Autodeclaração ISO 14021 (1ª parte) de ${d}.`,
      ghgCategory: (d) => `Escopo 1 e 2 consolidados para governança ESG (${d})`,
      lcaStage: (d) => `Operação corporativa e cadeia de suprimentos (${d})`,
    },
    coastal_marine_aquaculture: {
      mainStructureLabel: (d) => `Instalação Costeira & Manejo Marinho — ${d}`,
      mainAssemblyKind: 'port_berth_pier',
      utilityLabel: (d) => `Estação de Tratamento e Biosegurança Hídrica — ${d}`,
      utilityAssemblyKind: 'circular_clarifier',
      waterLabel: () => 'Corpo Hídrico Estuarino / Tanques de Cultivo Monitorados',
      waterAssemblyKind: 'dredging_channel_basin',
      aspectSourceLabel: () => 'Ponto de Controle de Efluentes e Contingência Costeira',
      aspectAssemblyKind: 'vapor_extraction_skid',
      sensorLabel: () => 'Boia Oceanográfica IoT — Salinidade, OD, pH e Turbidez',
      receptorLabel: () => 'Manguezal, Pesca Artesanal e Zona Costeira Sensível',
      stratumLabel: 'Sedimento Costeiro e Aquífero Arenoso Litorâneo (0 a -9 m)',
      substanceA: { key: 'naphthalene', conc: 4.5 },
      substanceB: { key: 'mercury', matrix: 'soil_industrial', conc: 0.3 },
      conditionCode: 'PNGC-LO-01/2026',
      conditionDesc: (d) =>
        `Monitoramento de qualidade de água salina/salobra (CONAMA 357) e sedimentos em ${d}.`,
      ghgCategory: (d) => `Embarcações de apoio e bombeamento costeiro (${d})`,
      lcaStage: (d) => `Operação costeira e monitoramento de ecossistema (${d})`,
    },
  });

const DEFAULT_OPEN_BLUEPRINT: SectorStarterBlueprint = Object.freeze<SectorStarterBlueprint>({
  mainStructureLabel: (d) => `Instalação Principal — ${d}`,
  mainAssemblyKind: 'commercial_building',
  utilityLabel: (d) => `Central de Utilidades, Energia e Resíduos — ${d}`,
  utilityAssemblyKind: 'pump_house_chp',
  waterLabel: (d) => `Gestão Hídrica, Drenagem e Reúso — ${d}`,
  waterAssemblyKind: 'stormwater_retention_basin',
  aspectSourceLabel: (d) => `Controle de Emissões e Aspectos Operacionais — ${d}`,
  aspectAssemblyKind: 'backup_generator_hall',
  sensorLabel: (d) => `Estação IoT Ambiental, Clima & SST — ${d}`,
  receptorLabel: (d) => `Receptor Sensível e Comunidade do Entorno — ${d}`,
  stratumLabel: 'Perfil Geotécnico e Subsolo Local (0 a -10 m)',
  substanceA: { key: 'nitrate', conc: 2_400 },
  substanceB: { key: 'lead', matrix: 'soil_residential', conc: 16.5 },
  conditionCode: 'LO-LIVRE-01/2026',
  conditionDesc: (d) =>
    `Plano de monitoramento ambiental, gestão de resíduos, inventário ISO 14064-1 e Autodeclaração ISO 14021 (1ª parte) para ${d}.`,
  ghgCategory: (d) => `Consumo energético e operação principal de ${d}`,
  lcaStage: (d) => `Operação integrada, água, energia e materiais (${d})`,
});

function buildEditableCloneFromReference(
  refModel: UniversalReferenceModelEntry,
  sectorEntry: UniversalSectorEntry,
  projectId: string,
  title: string,
  customLabel?: string,
): UniversalSectorStarterBundle {
  const prefix = slugifyAscii(projectId, 'starter');
  const idMap = new Map<string, string>();
  const elements: TwinElement[] = refModel.snapshot.elements.map((el, index) => {
    const nextId = `${prefix}-el-${index + 1}`;
    idMap.set(el.id, nextId);
    const nextLabel =
      customLabel && index === 0 ? `${el.label} — ${customLabel}` : el.label;
    return {
      ...el,
      id: nextId,
      label: nextLabel,
      position: { ...el.position },
      dimensions: { ...el.dimensions },
      attributes: { ...el.attributes, sectorId: sectorEntry.sectorId },
    };
  });

  const observations: AnalyticalObservation[] = refModel.snapshot.observations.map((obs, idx) => ({
    ...obs,
    id: `${prefix}-obs-${idx + 1}`,
    elementId: idMap.get(obs.elementId) ?? elements[0]?.id ?? obs.elementId,
  }));

  const conditions: LicenseConditionItem[] = refModel.snapshot.conditions.map((cond, idx) => ({
    ...cond,
    id: `${prefix}-cond-${idx + 1}`,
  }));

  const ghgInputs: GhgActivityInput[] = refModel.snapshot.ghgInputs.map((g, idx) => ({
    ...g,
    id: `${prefix}-ghg-${idx + 1}`,
  }));

  const lcaInputs: LcaStageInput[] = refModel.snapshot.lcaInputs.map((l) => ({ ...l }));

  const routeFlows: ShowcaseRouteFlow[] = refModel.routeFlows.map((flow, idx) => ({
    ...flow,
    id: `${prefix}-flow-${idx + 1}`,
    fromElementId: idMap.get(flow.fromElementId) ?? elements[0]?.id ?? flow.fromElementId,
    toElementId: idMap.get(flow.toElementId) ?? elements[1]?.id ?? flow.toElementId,
  }));

  const snapshot: TwinProjectSnapshot = stampSandboxDemoSnapshot({
    projectId,
    title,
    vertical: sectorEntry.coreVertical,
    crsEpsg: refModel.snapshot.crsEpsg,
    updatedAtIso: '2026-11-24T12:00:00Z',
    epistemicClass: 'SANDBOX_DEMO',
    elements,
    observations,
    conditions,
    ghgInputs,
    lcaInputs,
  });

  return {
    snapshot,
    terrainStyle: sectorEntry.defaultTerrainStyle,
    atmospherePreset: sectorEntry.defaultAtmospherePreset,
    routeFlows,
    sectorEntry,
  };
}

function buildTailoredOpenStarter(
  sectorEntry: UniversalSectorEntry,
  blueprint: SectorStarterBlueprint,
  domainLabel: string,
  projectId: string,
  title: string,
  terrainStyle: ShowcaseTerrainStyle,
): UniversalSectorStarterBundle {
  const prefix = slugifyAscii(projectId, 'open');

  const mainId = `${prefix}-main`;
  const utilId = `${prefix}-util`;
  const waterId = `${prefix}-water`;
  const aspectId = `${prefix}-aspect`;
  const stratumId = `${prefix}-stratum`;
  const wellId = `${prefix}-pm-01`;
  const sensorId = `${prefix}-iot-01`;
  const receptorId = `${prefix}-receptor`;

  const elements: readonly TwinElement[] = [
    {
      id: stratumId,
      partitionId: `part-${prefix}-subsolo`,
      family: 'soil_stratum',
      label: blueprint.stratumLabel,
      position: { x: 0, y: 0, z: -5 },
      dimensions: { width: 80, depth: 68, height: 10 },
      attributes: {
        assemblyKind: 'stratified_soil_block',
        sectorId: sectorEntry.sectorId,
        customDomain: domainLabel,
      },
    },
    {
      id: mainId,
      partitionId: `part-${prefix}-operacao`,
      family: 'engineered_structure',
      label: blueprint.mainStructureLabel(domainLabel),
      position: { x: -14, y: 12, z: 0 },
      dimensions: { width: 22, depth: 15, height: 7.2 },
      attributes: {
        assemblyKind: blueprint.mainAssemblyKind,
        sectorId: sectorEntry.sectorId,
        customDomain: domainLabel,
      },
    },
    {
      id: utilId,
      partitionId: `part-${prefix}-utilidades`,
      family: 'engineered_structure',
      label: blueprint.utilityLabel(domainLabel),
      position: { x: 16, y: 12, z: 0 },
      dimensions: { width: 14, depth: 11, height: 5.4 },
      attributes: {
        assemblyKind: blueprint.utilityAssemblyKind,
        sectorId: sectorEntry.sectorId,
        customDomain: domainLabel,
      },
    },
    {
      id: waterId,
      partitionId: `part-${prefix}-agua`,
      family: 'water_body',
      label: blueprint.waterLabel(domainLabel),
      position: { x: 16, y: -14, z: -1.5 },
      dimensions: { width: 18, depth: 12, height: 3.0 },
      attributes: {
        assemblyKind: blueprint.waterAssemblyKind,
        sectorId: sectorEntry.sectorId,
        linedHdpe: true,
      },
    },
    {
      id: aspectId,
      partitionId: `part-${prefix}-emissoes`,
      family: 'emission_source',
      label: blueprint.aspectSourceLabel(domainLabel),
      position: { x: -20, y: -12, z: 0 },
      dimensions: { width: 6, depth: 6, height: 7.0 },
      attributes: {
        assemblyKind: blueprint.aspectAssemblyKind,
        sectorId: sectorEntry.sectorId,
      },
    },
    {
      id: wellId,
      partitionId: `part-${prefix}-subsolo`,
      family: 'monitoring_well',
      label: `Poço de Monitoramento PM-01 — ${domainLabel}`,
      position: { x: -4, y: -22, z: -10 },
      dimensions: { width: 1.6, depth: 1.6, height: 10 },
      attributes: {
        assemblyKind: 'monitoring_wellhead',
        screenTopM: -4,
        screenBottomM: -10,
        waterLevelM: -3.4,
        sectorId: sectorEntry.sectorId,
      },
    },
    {
      id: sensorId,
      partitionId: `part-${prefix}-iot`,
      family: 'iot_sensor',
      label: blueprint.sensorLabel(domainLabel),
      position: { x: 4, y: 0, z: 3 },
      dimensions: { width: 2.0, depth: 2.0, height: 4.4 },
      attributes: {
        assemblyKind: 'iot_telemetry_mast',
        sectorId: sectorEntry.sectorId,
      },
    },
    {
      id: receptorId,
      partitionId: `part-${prefix}-entorno`,
      family: 'sensitive_receptor',
      label: blueprint.receptorLabel(domainLabel),
      position: { x: 34, y: -20, z: 0 },
      dimensions: { width: 9, depth: 8, height: 4.5 },
      attributes: {
        assemblyKind: 'community_receptor',
        sectorId: sectorEntry.sectorId,
      },
    },
  ];

  const observations: readonly AnalyticalObservation[] = [
    {
      id: `${prefix}-obs-1`,
      elementId: wellId,
      campaignCode: 'BASE-2026-Q4',
      sampledAtIso: '2026-11-20T09:00:00Z',
      substanceKey: blueprint.substanceA.key,
      matrix: 'groundwater',
      concentration: blueprint.substanceA.conc,
      unit: 'ug/L',
    },
    {
      id: `${prefix}-obs-2`,
      elementId: wellId,
      campaignCode: 'BASE-2026-Q4',
      sampledAtIso: '2026-11-20T09:30:00Z',
      substanceKey: blueprint.substanceB.key,
      matrix: blueprint.substanceB.matrix,
      concentration: blueprint.substanceB.conc,
      unit: 'mg/kg',
    },
  ];

  const conditions: readonly LicenseConditionItem[] = [
    {
      id: `${prefix}-cond-1`,
      code: blueprint.conditionCode,
      phase: 'LO',
      description: blueprint.conditionDesc(domainLabel),
      dueAtIso: '2027-06-30T23:59:59Z',
      completedRatio: 0.85,
      gravity: 4,
      urgency: 3,
      tendency: 3,
    },
  ];

  const ghgInputs: readonly GhgActivityInput[] = [
    {
      id: `${prefix}-ghg-1`,
      scope: 2,
      category: blueprint.ghgCategory(domainLabel),
      quantity: 420_000,
      unit: 'kWh',
      emissionFactorKgCo2ePerUnit: 0.082,
    },
    {
      id: `${prefix}-ghg-2`,
      scope: 1,
      category: `Frota de apoio e utilidades térmicas (${domainLabel})`,
      quantity: 12_000,
      unit: 'L_combustivel',
      emissionFactorKgCo2ePerUnit: 2.68,
    },
  ];

  const lcaInputs: readonly LcaStageInput[] = [
    {
      stageName: blueprint.lcaStage(domainLabel),
      massKg: 120_000,
      gwpKgCo2ePerKg: 0.42,
      waterLitersPerKg: 2.8,
      energyMjPerKg: 4.5,
    },
  ];

  const routeFlows: readonly ShowcaseRouteFlow[] = [
    {
      id: `${prefix}-flow-1`,
      fromElementId: utilId,
      toElementId: mainId,
      streamKind: 'electricity',
      label: `Alimentação elétrica e utilidades -> ${domainLabel}`,
    },
    {
      id: `${prefix}-flow-2`,
      fromElementId: mainId,
      toElementId: waterId,
      streamKind: 'water_cooling',
      label: 'Circuito de água, drenagem e reúso controlado',
    },
    {
      id: `${prefix}-flow-3`,
      fromElementId: aspectId,
      toElementId: sensorId,
      streamKind: 'gases_plume',
      label: 'Monitoramento contínuo de emissões, clima e ruído',
    },
    {
      id: `${prefix}-flow-4`,
      fromElementId: waterId,
      toElementId: wellId,
      streamKind: 'pfas_metals_runoff',
      label: 'Auditoria preventiva de solo e aquífero no poço PM-01',
    },
    {
      id: `${prefix}-flow-5`,
      fromElementId: sensorId,
      toElementId: receptorId,
      streamKind: 'gases_plume',
      label: 'Proteção contínua do entorno e receptor sensível',
    },
  ];

  const snapshot: TwinProjectSnapshot = stampSandboxDemoSnapshot({
    projectId,
    title,
    vertical: sectorEntry.coreVertical,
    crsEpsg: 31983,
    updatedAtIso: '2026-11-24T12:00:00Z',
    epistemicClass: 'SANDBOX_DEMO',
    elements,
    observations,
    conditions,
    ghgInputs,
    lcaInputs,
  });

  return {
    snapshot,
    terrainStyle,
    atmospherePreset: sectorEntry.defaultAtmospherePreset,
    routeFlows,
    sectorEntry,
  };
}

/**
 * Generates an immediate, editable, L1-compliant 3D Digital Twin starter for ANY
 * of the 19 sectors OR any user-defined custom domain (e.g. "Hospital Universitário",
 * "Aeroporto Internacional", "Vinícola Sustentável", "Campus Universitário").
 */
export function createUniversalSectorStarterSnapshot(
  sectorId: UniversalSectorId,
  customSectorLabel?: string,
  projectTitle?: string,
): UniversalSectorStarterBundle {
  const sectorEntry = getUniversalSectorById(sectorId);
  const trimmedCustom =
    typeof customSectorLabel === 'string' ? customSectorLabel.trim().replace(/\s+/g, ' ') : '';
  const trimmedTitle =
    typeof projectTitle === 'string' ? projectTitle.trim().replace(/\s+/g, ' ') : '';

  const isCustomMode = sectorEntry.sectorId === 'custom_any_sector' || trimmedCustom.length > 0;
  const effectiveDomainLabel =
    trimmedCustom.length > 0 ? trimmedCustom : sectorEntry.labelPtBr;

  const projectSlug = isCustomMode
    ? slugifyAscii(`${sectorEntry.sectorId}-${effectiveDomainLabel}`, 'custom-twin')
    : slugifyAscii(sectorEntry.sectorId, 'sector-twin');
  const projectId = `starter-${projectSlug}`;
  const resolvedTitle =
    trimmedTitle.length > 0
      ? trimmedTitle
      : `Gêmeo Digital 3D — ${effectiveDomainLabel}`;

  // 1. Custom free-sector mode OR sector with dedicated tailored blueprint
  const tailoredBlueprint = CUSTOM_STARTER_BLUEPRINTS[sectorEntry.sectorId];
  if (sectorEntry.sectorId === 'custom_any_sector') {
    const inferredTerrain = inferTerrainForCustomLabel(
      effectiveDomainLabel,
      sectorEntry.defaultTerrainStyle,
    );
    return buildTailoredOpenStarter(
      sectorEntry,
      DEFAULT_OPEN_BLUEPRINT,
      effectiveDomainLabel,
      projectId,
      resolvedTitle,
      inferredTerrain,
    );
  }

  if (tailoredBlueprint !== undefined) {
    return buildTailoredOpenStarter(
      sectorEntry,
      tailoredBlueprint,
      effectiveDomainLabel,
      projectId,
      resolvedTitle,
      sectorEntry.defaultTerrainStyle,
    );
  }

  // 2. Concrete sector with a direct primary reference model -> produce editable starter clone
  if (sectorEntry.suggestedShowcaseId !== undefined) {
    const refModel = getUniversalReferenceModelById(sectorEntry.suggestedShowcaseId);
    return buildEditableCloneFromReference(
      refModel,
      sectorEntry,
      projectId,
      resolvedTitle,
      trimmedCustom.length > 0 ? trimmedCustom : undefined,
    );
  }

  // 3. Fallback guaranteed safe starter
  return buildTailoredOpenStarter(
    sectorEntry,
    DEFAULT_OPEN_BLUEPRINT,
    effectiveDomainLabel,
    projectId,
    resolvedTitle,
    sectorEntry.defaultTerrainStyle,
  );
}
