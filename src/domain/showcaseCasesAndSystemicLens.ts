import { PROCESS_STREAMS, type RouteStreamKind } from '../contracts/physicalRouteStreams.ts';
// AGPL-3.0-only - Clean-room Live Showcase Gallery of Iconic 3D Cases & 2D Systemic Flow Lens for ecbyts-zero (AT-109, AT-178).

import type {
  TwinElement,
  TwinElementFamily,
  TwinProjectSnapshot,
} from '../contracts/types.ts';

export type ShowcaseCaseId =
  | 'saneamento_eta_ete'
  | 'datacenter_ia'
  | 'ponto_cego_mina'
  | 'floresta_urbana'
  | 'garimpo_s0_s1'
  | 'posto_btex_dnapl';

export type ShowcaseTerrainStyle =
  | 'sanitation_aerial'
  | 'mine_relief'
  | 'datacenter_aerial'
  | 'urban_forest'
  | 'industrial_site';

export type ShowcaseAtmospherePreset =
  | 'aerial'
  | 'cartographic'
  | 'flat'
  | 'golden_hour';

export type SystemicStreamKind = RouteStreamKind;

export interface ShowcaseScenarioHighlight {
  readonly headlinePtBr: string;
  readonly tenYearBalanceBrl: number;
  readonly co2eAbatementTonYr: number;
  readonly naturalCapitalBrl: number;
}

export interface ShowcaseRouteFlow {
  readonly id: string;
  readonly fromElementId: string;
  readonly toElementId: string;
  readonly streamKind: SystemicStreamKind;
  readonly label: string;
}

export interface ShowcaseCaseEntry {
  readonly caseId: ShowcaseCaseId;
  readonly titlePtBr: string;
  readonly subtitlePtBr: string;
  readonly badgePtBr: string;
  readonly terrainStyle: ShowcaseTerrainStyle;
  readonly atmospherePreset: ShowcaseAtmospherePreset;
  readonly scenarioHighlight: ShowcaseScenarioHighlight;
  readonly isFictionalDisclaimerPtBr: string;
  readonly snapshot: TwinProjectSnapshot;
  readonly routeFlows: readonly ShowcaseRouteFlow[];
}

export interface SystemicStreamStyle {
  readonly kind: SystemicStreamKind;
  readonly labelPtBr: string;
  readonly colorHex: string;
  readonly dashArray: string;
}

export type SystemicNodeIndex = 1 | 2 | 3 | 4 | 5 | 6;

export interface SystemicFlowNode {
  readonly index: SystemicNodeIndex;
  readonly id: string;
  readonly titlePtBr: string;
  readonly subtitlePtBr: string;
  readonly metricBadgePtBr: string;
  readonly row: 0 | 1;
  readonly col: 0 | 1 | 2;
  readonly xPct: number;
  readonly yPct: number;
  readonly primaryStream: SystemicStreamKind;
  readonly linkedElementIds: readonly string[];
  readonly detailPtBr: string;
  readonly scientificCitationPtBr: string;
}

export interface SystemicFlowEdge {
  readonly id: string;
  readonly fromNodeIndex: SystemicNodeIndex;
  readonly toNodeIndex: SystemicNodeIndex;
  readonly streamKind: SystemicStreamKind;
  readonly colorHex: string;
  readonly labelPtBr: string;
  readonly flowMagnitudePtBr: string;
}

export interface SystemicSubsurfaceBand {
  readonly titlePtBr: string;
  readonly summaryPtBr: string;
  readonly depthRangePtBr: string;
  readonly riskStatusPtBr: string;
  readonly monitoredWellCount: number;
  readonly plumeCount: number;
}

export interface SystemicFlowGraph {
  readonly projectId: string;
  readonly titlePtBr: string;
  readonly mode: 'curated_showcase' | 'auto_snapshot_grouped';
  readonly caseId: ShowcaseCaseId | null;
  readonly nodes: readonly SystemicFlowNode[];
  readonly edges: readonly SystemicFlowEdge[];
  readonly subsurfaceBand: SystemicSubsurfaceBand;
  readonly streamLegend: readonly SystemicStreamStyle[];
  readonly summaryPtBr: string;
}

export const SYSTEMIC_STREAM_STYLES: Readonly<Record<SystemicStreamKind, SystemicStreamStyle>> =
  Object.freeze({
    process_solid: Object.freeze({ kind: 'process_solid', ...PROCESS_STREAMS.process_solid }),
    process_liquor: Object.freeze({ kind: 'process_liquor', ...PROCESS_STREAMS.process_liquor }),
    process_slurry: Object.freeze({ kind: 'process_slurry', ...PROCESS_STREAMS.process_slurry }),
    process_water: Object.freeze({ kind: 'process_water', ...PROCESS_STREAMS.process_water }),
    monitoring_link: Object.freeze({ kind: 'monitoring_link', ...PROCESS_STREAMS.monitoring_link }),
    electricity: Object.freeze({
      kind: 'electricity',
      labelPtBr: 'Eletricidade',
      colorHex: '#f59e0b',
      dashArray: '10 5',
    }),
    water_cooling: Object.freeze({
      kind: 'water_cooling',
      labelPtBr: 'Água / Resfriamento',
      colorHex: '#06b6d4',
      dashArray: '8 4',
    }),
    gases_plume: Object.freeze({
      kind: 'gases_plume',
      labelPtBr: 'Gases / Pluma',
      colorHex: '#eab308',
      dashArray: '5 4',
    }),
    pfas_metals_runoff: Object.freeze({
      kind: 'pfas_metals_runoff',
      labelPtBr: 'PFAS / Metais / Runoff',
      colorHex: '#ef4444',
      dashArray: '7 3 2 3',
    }),
  });

export const SYSTEMIC_STREAM_LEGEND: readonly SystemicStreamStyle[] = Object.freeze([
  SYSTEMIC_STREAM_STYLES.electricity,
  SYSTEMIC_STREAM_STYLES.water_cooling,
  SYSTEMIC_STREAM_STYLES.gases_plume,
  SYSTEMIC_STREAM_STYLES.pfas_metals_runoff,
]);

const GRID_SLOT_COORDS: Readonly<
  Record<SystemicNodeIndex, { readonly row: 0 | 1; readonly col: 0 | 1 | 2; readonly xPct: number; readonly yPct: number }>
> = Object.freeze({
  1: { row: 0, col: 0, xPct: 17, yPct: 24 },
  2: { row: 0, col: 1, xPct: 50, yPct: 24 },
  3: { row: 0, col: 2, xPct: 83, yPct: 24 },
  4: { row: 1, col: 0, xPct: 17, yPct: 68 },
  5: { row: 1, col: 1, xPct: 50, yPct: 68 },
  6: { row: 1, col: 2, xPct: 83, yPct: 68 },
});

function freezeShowcaseCase(entry: ShowcaseCaseEntry): ShowcaseCaseEntry {
  const taggedSnapshot: TwinProjectSnapshot = Object.freeze({
    ...entry.snapshot,
    epistemicClass: 'SANDBOX_DEMO',
    elements: Object.freeze(
      entry.snapshot.elements.map((el) =>
        Object.freeze({
          ...el,
          dataOrigin: el.dataOrigin ?? 'synthetic_demo',
        }),
      ),
    ),
    observations: Object.freeze(
      entry.snapshot.observations.map((obs) =>
        Object.freeze({
          ...obs,
          dataOrigin: obs.dataOrigin ?? 'synthetic_demo',
        }),
      ),
    ),
    conditions: Object.freeze(
      entry.snapshot.conditions.map((cond) =>
        Object.freeze({
          ...cond,
          dataOrigin: cond.dataOrigin ?? 'synthetic_demo',
        }),
      ),
    ),
    ghgInputs: Object.freeze(
      entry.snapshot.ghgInputs.map((ghg) =>
        Object.freeze({
          ...ghg,
          dataOrigin: ghg.dataOrigin ?? 'synthetic_demo',
        }),
      ),
    ),
    lcaInputs: Object.freeze(
      entry.snapshot.lcaInputs.map((lca) =>
        Object.freeze({
          ...lca,
          dataOrigin: lca.dataOrigin ?? 'synthetic_demo',
        }),
      ),
    ),
  });
  Object.freeze(entry.scenarioHighlight);
  Object.freeze(entry.routeFlows);
  return Object.freeze({
    ...entry,
    snapshot: taggedSnapshot,
  });
}

const SANEAMENTO_ETA_ETE_CASE: ShowcaseCaseEntry = freezeShowcaseCase({
  caseId: 'saneamento_eta_ete',
  titlePtBr: 'Estação de Água e Esgoto',
  subtitlePtBr:
    "Modelo sobre imagem aérea da área com camadas de solo e rocha, nível d'água nos poços, blocos 3D de volume dos reatores e lagoas, direção dos ventos para controle de odores e biogás, cortes em planta e profundidade e balanço financeiro entre valor do ativo e custo de solução.",
  badgePtBr: 'Água e Saneamento',
  terrainStyle: 'sanitation_aerial',
  atmospherePreset: 'aerial',
  scenarioHighlight: {
    headlinePtBr:
      "Reaproveitar o gás do tratamento gera +R$ 3,65 mi em 10 anos e evita 3.450 t CO₂e/ano, unindo cortes em planta e profundidade, nível d'água protegido e balanço financeiro entre valor do ativo e custo de solução.",
    tenYearBalanceBrl: 3_650_000,
    co2eAbatementTonYr: 3_450,
    naturalCapitalBrl: 6_820_000,
  },
  isFictionalDisclaimerPtBr:
    'Exemplo fictício de estação municipal de água e esgoto para demonstração em 3D; valores operacionais e financeiros são ilustrativos e não representam concessionária real.',
  snapshot: {
    projectId: 'showcase-saneamento-eta-ete',
    title: 'Estação de Água e Esgoto',
    vertical: 'water_sanitation',
    crsEpsg: 31983,
    updatedAtIso: '2026-11-24T12:00:00Z',
    elements: [
      {
        id: 'san-eta-agua',
        partitionId: 'part-san-eta',
        family: 'engineered_structure',
        label: 'ETA Água · Floculadores e Filtros Rápidos',
        position: { x: -34, y: 18, z: 0 },
        dimensions: { width: 16, depth: 12, height: 5.5 },
        attributes: { assemblyKind: 'water_treatment_plant', stage: 'ETA', flowLs: 420 },
      },
      {
        id: 'san-ete-a-uasb',
        partitionId: 'part-san-ete-a',
        family: 'engineered_structure',
        label: 'ETE A · Reatores Anaeróbios UASB',
        position: { x: -8, y: 18, z: 0 },
        dimensions: { width: 14, depth: 12, height: 6.4 },
        attributes: { assemblyKind: 'uasb_reactor_bank', stage: 'ETE_A', biogasCapturePct: 86 },
      },
      {
        id: 'san-ete-a-biofiltros',
        partitionId: 'part-san-ete-a',
        family: 'engineered_structure',
        label: 'ETE A · Biofiltros Percoladores',
        position: { x: -8, y: 1, z: 0 },
        dimensions: { width: 12, depth: 10, height: 4.5 },
        attributes: { assemblyKind: 'trickling_biofilter', stage: 'ETE_A', odorRemovalPct: 94 },
      },
      {
        id: 'san-ete-b-clarificador-norte',
        partitionId: 'part-san-ete-b',
        family: 'engineered_structure',
        label: 'ETE B · Clarificador Circular Norte',
        position: { x: 16, y: 18, z: 0 },
        dimensions: { width: 13, depth: 13, height: 3.6 },
        attributes: { assemblyKind: 'circular_clarifier', stage: 'ETE_B', diameterM: 13 },
      },
      {
        id: 'san-ete-b-clarificador-sul',
        partitionId: 'part-san-ete-b',
        family: 'engineered_structure',
        label: 'ETE B · Clarificador Circular Sul',
        position: { x: 16, y: 0, z: 0 },
        dimensions: { width: 13, depth: 13, height: 3.6 },
        attributes: { assemblyKind: 'circular_clarifier', stage: 'ETE_B', diameterM: 13 },
      },
      {
        id: 'san-ete-b-aeracao',
        partitionId: 'part-san-ete-b',
        family: 'engineered_structure',
        label: 'ETE B · Tanques de Aeração Prolongada',
        position: { x: 34, y: 10, z: 0 },
        dimensions: { width: 14, depth: 18, height: 4.4 },
        attributes: { assemblyKind: 'aeration_basin', stage: 'ETE_B', dissolvedOxygenMgL: 2.8 },
      },
      {
        id: 'san-lagoa-polimento',
        partitionId: 'part-san-ete-b',
        family: 'water_body',
        label: 'Lagoa de Polimento e Reúso Industrial',
        position: { x: 24, y: -20, z: -1.5 },
        dimensions: { width: 24, depth: 14, height: 3.0 },
        attributes: { assemblyKind: 'polishing_lagoon', retentionDays: 6.5 },
      },
      {
        id: 'san-casa-bombas',
        partitionId: 'part-san-util',
        family: 'engineered_structure',
        label: 'Casa de Bombas e Cogeração a Biogás',
        position: { x: -24, y: -10, z: 0 },
        dimensions: { width: 10, depth: 8, height: 4.8 },
        attributes: { assemblyKind: 'pump_house_chp', electricOutputKw: 640 },
      },
      {
        id: 'san-flare-biogas',
        partitionId: 'part-san-util',
        family: 'emission_source',
        label: 'Filtro H₂S e Queimador Fechado de Biogás',
        position: { x: -8, y: -16, z: 0 },
        dimensions: { width: 4.2, depth: 4.2, height: 8.5 },
        attributes: { assemblyKind: 'biogas_flare', destructionPct: 99.2 },
      },
      {
        id: 'san-pm-01',
        partitionId: 'part-san-subsolo',
        family: 'monitoring_well',
        label: 'Poço PM-01 Montante ETA',
        position: { x: -30, y: -24, z: -9 },
        dimensions: { width: 1.6, depth: 1.6, height: 9 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -4,
          screenBottomM: -9,
          waterLevelM: -3.1,
        },
      },
      {
        id: 'san-pm-02',
        partitionId: 'part-san-subsolo',
        family: 'monitoring_well',
        label: 'Poço PM-02 Jusante Lagoa de Polimento',
        position: { x: 6, y: -26, z: -10 },
        dimensions: { width: 1.6, depth: 1.6, height: 10 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -4.5,
          screenBottomM: -10,
          waterLevelM: -3.8,
        },
      },
      {
        id: 'san-receptor-rio',
        partitionId: 'part-san-receptor',
        family: 'sensitive_receptor',
        label: 'Corpo Receptor Classe 2 (Lançamento Tratado)',
        position: { x: 40, y: -24, z: -1 },
        dimensions: { width: 6, depth: 6, height: 3 },
        attributes: { assemblyKind: 'river_outfall_receptor', distanceM: 85 },
      },
    ],
    observations: [
      {
        id: 'obs-san-1',
        elementId: 'san-pm-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-12T10:00:00Z',
        substanceKey: 'nitrate',
        matrix: 'groundwater',
        concentration: 2_800,
        unit: 'ug/L',
      },
      {
        id: 'obs-san-2',
        elementId: 'san-pm-02',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-12T11:30:00Z',
        substanceKey: 'nitrate',
        matrix: 'groundwater',
        concentration: 6_400,
        unit: 'ug/L',
      },
      {
        id: 'obs-san-3',
        elementId: 'san-pm-02',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-12T12:00:00Z',
        substanceKey: 'lead',
        matrix: 'groundwater',
        concentration: 3.2,
        unit: 'ug/L',
      },
    ],
    conditions: [
      {
        id: 'cond-san-1',
        code: 'LO-SAN-01/2026',
        phase: 'LO',
        description:
          'Monitoramento mensal de DBO, nitrogênio amoniacal e integridade da impermeabilização da lagoa.',
        dueAtIso: '2027-03-30T23:59:59Z',
        completedRatio: 0.88,
        gravity: 4,
        urgency: 3,
        tendency: 3,
      },
    ],
    ghgInputs: [
      {
        id: 'ghg-san-1',
        scope: 1,
        category: 'Emissões fugitivas residuais UASB (CH₄ não capturado)',
        quantity: 28_500,
        unit: 'kg_ch4',
        emissionFactorKgCo2ePerUnit: 27.9,
      },
      {
        id: 'ghg-san-2',
        scope: 2,
        category: 'Eletricidade complementar da rede (bombeamento e aeração)',
        quantity: 2_100_000,
        unit: 'kWh',
        emissionFactorKgCo2ePerUnit: 0.082,
      },
    ],
    lcaInputs: [
      {
        stageName: 'Coagulação e Filtração ETA',
        massKg: 185_000,
        gwpKgCo2ePerKg: 0.42,
        waterLitersPerKg: 2.4,
        energyMjPerKg: 3.1,
      },
      {
        stageName: 'Tratamento Biológico ETE A/B e Biogás',
        massKg: 240_000,
        gwpKgCo2ePerKg: 0.28,
        waterLitersPerKg: 1.2,
        energyMjPerKg: 2.2,
      },
    ],
  },
  routeFlows: [
    {
      id: 'flow-san-1',
      fromElementId: 'san-casa-bombas',
      toElementId: 'san-eta-agua',
      streamKind: 'electricity',
      label: 'Cogeração biogás -> bombas ETA (640 kW)',
    },
    {
      id: 'flow-san-2',
      fromElementId: 'san-eta-agua',
      toElementId: 'san-ete-a-uasb',
      streamKind: 'water_cooling',
      label: 'Água de lavagem e efluente bruto -> UASB',
    },
    {
      id: 'flow-san-3',
      fromElementId: 'san-ete-a-uasb',
      toElementId: 'san-ete-b-clarificador-norte',
      streamKind: 'water_cooling',
      label: 'Efluente anaeróbio -> clarificação e aeração',
    },
    {
      id: 'flow-san-4',
      fromElementId: 'san-ete-a-uasb',
      toElementId: 'san-flare-biogas',
      streamKind: 'gases_plume',
      label: 'Biogás CH₄/H₂S -> dessulfurização e motogerador',
    },
    {
      id: 'flow-san-5',
      fromElementId: 'san-lagoa-polimento',
      toElementId: 'san-pm-02',
      streamKind: 'pfas_metals_runoff',
      label: 'Monitoramento de nitrato e traços em aquífero',
    },
  ],
});

const DATACENTER_IA_CASE: ShowcaseCaseEntry = freezeShowcaseCase({
  caseId: 'datacenter_ia',
  titlePtBr: 'Central de Dados e Energia',
  subtitlePtBr:
    "Campus de alta tensão e baterias de 100 MWh sobre imagem aérea da área, exibindo camadas de solo e rocha, nível d'água do aquífero, blocos 3D de volume de salas e tanques duplos, direção dos ventos nas torres térmicas, cortes em planta e profundidade e balanço financeiro entre valor do ativo e custo de solução.",
  badgePtBr: 'Energia e Água',
  terrainStyle: 'datacenter_aerial',
  atmospherePreset: 'aerial',
  scenarioHighlight: {
    headlinePtBr:
      "Resfriamento em circuito fechado e reserva em baterias de 100 MWh economizam +R$ 8,40 mi em 10 anos e evitam 6.120 t CO₂e/ano, integrando direção dos ventos, nível d'água e balanço financeiro entre valor do ativo e custo de solução.",
    tenYearBalanceBrl: 8_400_000,
    co2eAbatementTonYr: 6_120,
    naturalCapitalBrl: 11_250_000,
  },
  isFictionalDisclaimerPtBr:
    'Exemplo fictício de central de processamento de dados criado para mostrar o acompanhamento de energia, água e solo; não representa empreendimento real.',
  snapshot: {
    projectId: 'showcase-datacenter-ia',
    title: 'Central Regional de Dados e Energia (100 MW)',
    vertical: 'atmospheric_emissions',
    crsEpsg: 31983,
    updatedAtIso: '2026-11-24T12:00:00Z',
    elements: [
      {
        id: 'dc-rede-230kv',
        partitionId: 'part-dc-energia',
        family: 'engineered_structure',
        label: 'Subestação e Rede 230 kV (100 MW)',
        position: { x: -34, y: 18, z: 0 },
        dimensions: { width: 16, depth: 12, height: 6.5 },
        attributes: { assemblyKind: 'substation_230kv', voltageKv: 230, nominalMw: 100 },
      },
      {
        id: 'dc-bess-100mwh',
        partitionId: 'part-dc-energia',
        family: 'engineered_structure',
        label: 'BESS 100 MWh (Banco de Baterias LFP)',
        position: { x: -34, y: -4, z: 0 },
        dimensions: { width: 16, depth: 14, height: 4.2 },
        attributes: { assemblyKind: 'bess_container_yard', storageMwh: 100, chemistry: 'LFP' },
      },
      {
        id: 'dc-tanque-ust',
        partitionId: 'part-dc-backup',
        family: 'engineered_structure',
        label: 'Tanque Diesel UST (Parede Dupla 180 m³)',
        position: { x: -14, y: -22, z: -2.6 },
        dimensions: { width: 10, depth: 6, height: 3.4 },
        attributes: { assemblyKind: 'underground_storage_tank', volumeM3: 180, doubleWall: true },
      },
      {
        id: 'dc-geradores-backup',
        partitionId: 'part-dc-backup',
        family: 'emission_source',
        label: 'Geradores de Emergência com Catalisador SCR',
        position: { x: -14, y: -8, z: 0 },
        dimensions: { width: 12, depth: 8, height: 5.0 },
        attributes: { assemblyKind: 'backup_generator_hall', noxReductionPct: 88 },
      },
      {
        id: 'dc-sala-racks-ia',
        partitionId: 'part-dc-compute',
        family: 'engineered_structure',
        label: 'Sala de Racks IA · 132 kW/rack (Liquid Cooling)',
        position: { x: 6, y: 12, z: 0 },
        dimensions: { width: 24, depth: 18, height: 8.5 },
        attributes: { assemblyKind: 'ai_server_hall', rackDensityKw: 132, pueTarget: 1.18 },
      },
      {
        id: 'dc-torres-resfriamento',
        partitionId: 'part-dc-agua',
        family: 'engineered_structure',
        label: 'Torres de Resfriamento Adiabáticas',
        position: { x: 30, y: 14, z: 0 },
        dimensions: { width: 14, depth: 16, height: 7.4 },
        attributes: { assemblyKind: 'cooling_tower_array', wueLMwh: 0.42 },
      },
      {
        id: 'dc-bacia-contencao',
        partitionId: 'part-dc-agua',
        family: 'water_body',
        label: 'Bacia de Contenção de Purga e Pluviais',
        position: { x: 26, y: -12, z: -1.8 },
        dimensions: { width: 18, depth: 14, height: 3.4 },
        attributes: { assemblyKind: 'stormwater_retention_basin', linedHdpe: true },
      },
      {
        id: 'dc-pluma-runoff',
        partitionId: 'part-dc-subsolo',
        family: 'contaminant_plume',
        label: 'Zona de Atenção · Purga, Aditivos e Metais',
        position: { x: 14, y: -20, z: -5.5 },
        dimensions: { width: 16, depth: 12, height: 3.8 },
        attributes: { assemblyKind: 'thermal_runoff_plume', dominantContaminant: 'chromium_vi' },
      },
      {
        id: 'dc-pm-01',
        partitionId: 'part-dc-subsolo',
        family: 'monitoring_well',
        label: 'Poço PM-01 Controle do Aquífero',
        position: { x: 4, y: -26, z: -11 },
        dimensions: { width: 1.6, depth: 1.6, height: 11 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -5,
          screenBottomM: -11,
          waterLevelM: -4.2,
        },
      },
      {
        id: 'dc-sensor-iot',
        partitionId: 'part-dc-agua',
        family: 'iot_sensor',
        label: 'Estação IoT · WUE, Ruído dB(A) e Qualidade do Ar',
        position: { x: 20, y: 2, z: 3 },
        dimensions: { width: 2.2, depth: 2.2, height: 3.5 },
        attributes: { assemblyKind: 'iot_telemetry_mast', pueLive: 1.19 },
      },
      {
        id: 'dc-solo-aquifero',
        partitionId: 'part-dc-subsolo',
        family: 'soil_stratum',
        label: 'Camada Aluvionar e Aquífero Freático (0 a -12 m)',
        position: { x: 0, y: 0, z: -6 },
        dimensions: { width: 84, depth: 72, height: 12 },
        attributes: { assemblyKind: 'aquifer_stratum', hydraulicConductivityMs: 4.5e-5 },
      },
    ],
    observations: [
      {
        id: 'obs-dc-1',
        elementId: 'dc-pm-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-15T09:00:00Z',
        substanceKey: 'chromium_vi',
        matrix: 'groundwater',
        concentration: 14.5,
        unit: 'ug/L',
      },
      {
        id: 'obs-dc-2',
        elementId: 'dc-pm-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-15T09:30:00Z',
        substanceKey: 'benzene',
        matrix: 'groundwater',
        concentration: 0.8,
        unit: 'ug/L',
        belowDetectionLimit: true,
      },
      {
        id: 'obs-dc-3',
        elementId: 'dc-pm-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-15T10:00:00Z',
        substanceKey: 'nickel',
        matrix: 'soil_industrial',
        concentration: 18.0,
        unit: 'mg/kg',
      },
    ],
    conditions: [
      {
        id: 'cond-dc-1',
        code: 'LI-DC-04/2026',
        phase: 'LI',
        description:
          'Controle de captação hídrica, reuso da purga de torres e teste de estanqueidade dos tanques UST.',
        dueAtIso: '2027-04-20T23:59:59Z',
        completedRatio: 0.82,
        gravity: 5,
        urgency: 4,
        tendency: 3,
      },
    ],
    ghgInputs: [
      {
        id: 'ghg-dc-1',
        scope: 1,
        category: 'Testes mensais de geradores diesel (substituídos parcialmente por BESS)',
        quantity: 62_000,
        unit: 'L_diesel',
        emissionFactorKgCo2ePerUnit: 2.68,
      },
      {
        id: 'ghg-dc-2',
        scope: 2,
        category: 'Consumo elétrico SIN (contrato renovável 100 MW)',
        quantity: 740_000_000,
        unit: 'kWh',
        emissionFactorKgCo2ePerUnit: 0.045,
      },
    ],
    lcaInputs: [
      {
        stageName: 'Operação de Racks IA (132 kW/rack) e BESS',
        massKg: 420_000,
        gwpKgCo2ePerKg: 1.95,
        waterLitersPerKg: 3.8,
        energyMjPerKg: 18.4,
      },
      {
        stageName: 'Circuito de Resfriamento e Tratamento de Purga',
        massKg: 160_000,
        gwpKgCo2ePerKg: 0.65,
        waterLitersPerKg: 12.5,
        energyMjPerKg: 4.1,
      },
    ],
  },
  routeFlows: [
    {
      id: 'flow-dc-1',
      fromElementId: 'dc-rede-230kv',
      toElementId: 'dc-bess-100mwh',
      streamKind: 'electricity',
      label: 'Entrada 230 kV -> estabilização BESS 100 MWh',
    },
    {
      id: 'flow-dc-2',
      fromElementId: 'dc-bess-100mwh',
      toElementId: 'dc-sala-racks-ia',
      streamKind: 'electricity',
      label: 'Alimentação contínua -> racks IA 132 kW/rack',
    },
    {
      id: 'flow-dc-3',
      fromElementId: 'dc-sala-racks-ia',
      toElementId: 'dc-torres-resfriamento',
      streamKind: 'water_cooling',
      label: 'Troca térmica líquido-água -> torres adiabáticas',
    },
    {
      id: 'flow-dc-4',
      fromElementId: 'dc-geradores-backup',
      toElementId: 'dc-sensor-iot',
      streamKind: 'gases_plume',
      label: 'Pluma de exaustão NOₓ/calor monitorada em tempo real',
    },
    {
      id: 'flow-dc-5',
      fromElementId: 'dc-torres-resfriamento',
      toElementId: 'dc-bacia-contencao',
      streamKind: 'pfas_metals_runoff',
      label: 'Purga de resfriamento e drenagem -> bacia impermeabilizada',
    },
    {
      id: 'flow-dc-6',
      fromElementId: 'dc-bacia-contencao',
      toElementId: 'dc-pm-01',
      streamKind: 'pfas_metals_runoff',
      label: 'Vigilância de PFAS/metais no poço PM-01',
    },
  ],
});

const PONTO_CEGO_MINA_CASE: ShowcaseCaseEntry = freezeShowcaseCase({
  caseId: 'ponto_cego_mina',
  titlePtBr: 'Segurança de Tráfego na Mina',
  subtitlePtBr:
    "Cava com pistas separadas para caminhões de 240 t e veículos leves sobre imagem aérea da área, detalhando camadas de solo e rocha nos taludes, nível d'água no piezômetro, blocos 3D de volume de bancadas e zonas de risco, direção dos ventos sobre a poeira, cortes em planta e profundidade e balanço financeiro entre valor do ativo e custo de solução.",
  badgePtBr: 'Segurança em Campo',
  terrainStyle: 'mine_relief',
  atmospherePreset: 'golden_hour',
  scenarioHighlight: {
    headlinePtBr:
      "Separar as pistas de veículos e instalar alertas de aproximação evita acidentes graves (+R$ 4,90 mi/10 anos), cruzando cortes em planta e profundidade, direção dos ventos e balanço financeiro entre valor do ativo e custo de solução.",
    tenYearBalanceBrl: 4_900_000,
    co2eAbatementTonYr: 1_280,
    naturalCapitalBrl: 3_400_000,
  },
  isFictionalDisclaimerPtBr:
    'Exemplo fictício de segurança em mina a céu aberto (circulação de veículos e controle de poeira); elementos e posições são simulados apenas para demonstração.',
  snapshot: {
    projectId: 'showcase-ponto-cego-mina',
    title: 'Frente Sul da Mina · Circulação e Segurança',
    vertical: 'occupational_ohs',
    crsEpsg: 31983,
    updatedAtIso: '2026-11-24T12:00:00Z',
    elements: [
      {
        id: 'mina-bancada-superior',
        partitionId: 'part-mina-cava',
        family: 'soil_stratum',
        label: 'Bancada de Lavra Superior (+14 m)',
        position: { x: -18, y: 24, z: 7 },
        dimensions: { width: 46, depth: 18, height: 14 },
        attributes: { assemblyKind: 'mine_bench', slopeDeg: 42 },
      },
      {
        id: 'mina-bancada-acesso',
        partitionId: 'part-mina-cava',
        family: 'soil_stratum',
        label: 'Bancada Intermediária e Rampa (+6 m)',
        position: { x: 18, y: 12, z: 3 },
        dimensions: { width: 40, depth: 16, height: 6 },
        attributes: { assemblyKind: 'mine_bench', slopeDeg: 35 },
      },
      {
        id: 'mina-caminhao-fora-estrada',
        partitionId: 'part-mina-frota',
        family: 'engineered_structure',
        label: 'Caminhão Fora-de-Estrada 240 t (Raio Cego 18 m)',
        position: { x: -8, y: -4, z: 0 },
        dimensions: { width: 8.5, depth: 14.5, height: 6.8 },
        attributes: { assemblyKind: 'haul_truck_240t', blindSpotRadiusM: 18 },
      },
      {
        id: 'mina-van-campo',
        partitionId: 'part-mina-frota',
        family: 'engineered_structure',
        label: 'Van de Campo (Alvo em Ponto Cego Dianteiro)',
        position: { x: 3, y: -12, z: 0 },
        dimensions: { width: 2.4, depth: 5.5, height: 2.4 },
        attributes: { assemblyKind: 'field_pickup_van', insideBlindSpot: true },
      },
      {
        id: 'mina-escavadeira',
        partitionId: 'part-mina-frota',
        family: 'engineered_structure',
        label: 'Escavadeira Hidráulica de Frente de Lavra',
        position: { x: -24, y: 6, z: 0 },
        dimensions: { width: 7.2, depth: 11.0, height: 6.5 },
        attributes: { assemblyKind: 'hydraulic_excavator', swingRadiusM: 14 },
      },
      {
        id: 'mina-zona-ponto-cego',
        partitionId: 'part-mina-risco',
        family: 'contaminant_plume',
        label: 'Envelope de Risco · Ponto Cego Rampa B',
        position: { x: -2, y: -8, z: 1.6 },
        dimensions: { width: 18, depth: 16, height: 3.2 },
        attributes: { assemblyKind: 'blind_spot_hazard_zone', severity: 'critical' },
      },
      {
        id: 'mina-poeira-pm10',
        partitionId: 'part-mina-risco',
        family: 'emission_source',
        label: 'Poeira Respirável PM10 (Via de Transporte)',
        position: { x: 16, y: -10, z: 1 },
        dimensions: { width: 14, depth: 10, height: 4.2 },
        attributes: { assemblyKind: 'fugitive_dust_source', pm10UgM3: 185 },
      },
      {
        id: 'mina-radar-uwb',
        partitionId: 'part-mina-sst',
        family: 'iot_sensor',
        label: 'Torre de Radar Anticolisão e Telemetria UWB',
        position: { x: 10, y: -2, z: 4 },
        dimensions: { width: 2.0, depth: 2.0, height: 4.0 },
        attributes: { assemblyKind: 'proximity_radar_tower', rangeM: 60 },
      },
      {
        id: 'mina-posto-controle',
        partitionId: 'part-mina-sst',
        family: 'engineered_structure',
        label: 'Sala de Controle de Tráfego e Abrigo SST',
        position: { x: 30, y: -20, z: 0 },
        dimensions: { width: 10, depth: 8, height: 4.2 },
        attributes: { assemblyKind: 'safety_control_booth', staffCount: 8 },
      },
      {
        id: 'mina-pz-01',
        partitionId: 'part-mina-cava',
        family: 'monitoring_well',
        label: 'Piezômetro PZ-01 Estabilidade Talude Sul',
        position: { x: 26, y: 22, z: -12 },
        dimensions: { width: 1.6, depth: 1.6, height: 12 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -6,
          screenBottomM: -12,
          waterLevelM: -7.4,
        },
      },
    ],
    observations: [
      {
        id: 'obs-mina-1',
        elementId: 'mina-pz-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-16T08:00:00Z',
        substanceKey: 'arsenic',
        matrix: 'groundwater',
        concentration: 4.5,
        unit: 'ug/L',
      },
      {
        id: 'obs-mina-2',
        elementId: 'mina-pz-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-16T08:30:00Z',
        substanceKey: 'lead',
        matrix: 'soil_industrial',
        concentration: 48.0,
        unit: 'mg/kg',
      },
    ],
    conditions: [
      {
        id: 'cond-mina-1',
        code: 'NR22-SEG-07/2026',
        phase: 'LO',
        description:
          'Segregação física de veículos leves e pesados na rampa de acesso e aspersão de vias contra PM10.',
        dueAtIso: '2027-01-30T23:59:59Z',
        completedRatio: 0.78,
        gravity: 5,
        urgency: 5,
        tendency: 4,
      },
    ],
    ghgInputs: [
      {
        id: 'ghg-mina-1',
        scope: 1,
        category: 'Frota diesel fora-de-estrada e escavadeiras',
        quantity: 380_000,
        unit: 'L_diesel',
        emissionFactorKgCo2ePerUnit: 2.68,
      },
    ],
    lcaInputs: [
      {
        stageName: 'Lavra e Transporte Interno de Minério',
        massKg: 950_000,
        gwpKgCo2ePerKg: 0.14,
        waterLitersPerKg: 0.85,
        energyMjPerKg: 1.9,
      },
    ],
  },
  routeFlows: [
    {
      id: 'flow-mina-1',
      fromElementId: 'mina-posto-controle',
      toElementId: 'mina-radar-uwb',
      streamKind: 'electricity',
      label: 'Energia e link de alerta anticolisão UWB',
    },
    {
      id: 'flow-mina-2',
      fromElementId: 'mina-caminhao-fora-estrada',
      toElementId: 'mina-poeira-pm10',
      streamKind: 'gases_plume',
      label: 'Suspensão de particulados PM10 e gases de escapamento',
    },
    {
      id: 'flow-mina-3',
      fromElementId: 'mina-bancada-superior',
      toElementId: 'mina-pz-01',
      streamKind: 'water_cooling',
      label: 'Drenagem de bancada e poropressão no piezômetro PZ-01',
    },
    {
      id: 'flow-mina-4',
      fromElementId: 'mina-zona-ponto-cego',
      toElementId: 'mina-van-campo',
      streamKind: 'pfas_metals_runoff',
      label: 'Interseção de risco crítico entre caminhão e van leve',
    },
  ],
});

const FLORESTA_URBANA_CASE: ShowcaseCaseEntry = freezeShowcaseCase({
  caseId: 'floresta_urbana',
  titlePtBr: 'Parque Urbano e Córrego',
  subtitlePtBr:
    "Corredor de mata nativa e córrego recuperado sobre imagem aérea da área, reunindo camadas de solo e rocha permeáveis, nível d'água de recarga da chuva, blocos 3D de volume de copa arbórea e retenção hídrica, direção dos ventos no resfriamento do bairro, cortes em planta e profundidade e balanço financeiro entre valor do ativo e custo de solução.",
  badgePtBr: 'Cidades e Água',
  terrainStyle: 'urban_forest',
  atmospherePreset: 'aerial',
  scenarioHighlight: {
    headlinePtBr:
      "Margens arborizadas e solo permeável reduzem o calor local em 3,4 °C e geram +R$ 5,18 mi em 10 anos, mostrando nível d'água, direção dos ventos e balanço financeiro entre valor do ativo e custo de solução.",
    tenYearBalanceBrl: 5_180_000,
    co2eAbatementTonYr: 1_840,
    naturalCapitalBrl: 14_600_000,
  },
  isFictionalDisclaimerPtBr:
    'Exemplo fictício de parque linear urbano e drenagem de água da chuva; medições de temperatura e estimativas financeiras são apenas ilustrativas.',
  snapshot: {
    projectId: 'showcase-floresta-urbana',
    title: 'Parque Linear Urbano e Margens do Córrego',
    vertical: 'agro_carbon_mrv',
    crsEpsg: 31983,
    updatedAtIso: '2026-11-24T12:00:00Z',
    elements: [
      {
        id: 'flo-mata-norte',
        partitionId: 'part-flo-dossel',
        family: 'engineered_structure',
        label: 'Fragmento de Mata Urbana Norte (420 árvores)',
        position: { x: -22, y: 16, z: 0 },
        dimensions: { width: 22, depth: 16, height: 11 },
        attributes: { assemblyKind: 'urban_forest_canopy', treeCount: 420, biomassTonHa: 145 },
      },
      {
        id: 'flo-mata-sul',
        partitionId: 'part-flo-dossel',
        family: 'engineered_structure',
        label: 'Fragmento de Mata Nativa Sul e Viveiro',
        position: { x: 20, y: -14, z: 0 },
        dimensions: { width: 20, depth: 14, height: 9.5 },
        attributes: { assemblyKind: 'urban_forest_canopy', treeCount: 310, biomassTonHa: 122 },
      },
      {
        id: 'flo-corredor-hidrico',
        partitionId: 'part-flo-agua',
        family: 'water_body',
        label: 'Corredor Hídrico e Córrego Renaturalizado',
        position: { x: 0, y: 0, z: -1.2 },
        dimensions: { width: 12, depth: 56, height: 2.4 },
        attributes: { assemblyKind: 'riparian_water_corridor', baseFlowLs: 95 },
      },
      {
        id: 'flo-solo-permeavel',
        partitionId: 'part-flo-solo',
        family: 'soil_stratum',
        label: 'Solo Permeável e Jardins de Chuva (0 a -4 m)',
        position: { x: 0, y: 0, z: -2 },
        dimensions: { width: 76, depth: 64, height: 4 },
        attributes: { assemblyKind: 'permeable_bioretention_soil', infiltrationMmHr: 68 },
      },
      {
        id: 'flo-sensor-dossel',
        partitionId: 'part-flo-iot',
        family: 'iot_sensor',
        label: 'Sensor Microclima 01 · Dossel (-3,4 °C)',
        position: { x: -16, y: 6, z: 5 },
        dimensions: { width: 2.0, depth: 2.0, height: 5.0 },
        attributes: { assemblyKind: 'microclimate_sensor_node', tempDeltaC: -3.4, humidityPct: 72 },
      },
      {
        id: 'flo-sensor-borda',
        partitionId: 'part-flo-iot',
        family: 'iot_sensor',
        label: 'Sensor Microclima 02 · Borda Urbana',
        position: { x: 24, y: 16, z: 4 },
        dimensions: { width: 2.0, depth: 2.0, height: 4.0 },
        attributes: { assemblyKind: 'microclimate_sensor_node', tempDeltaC: -1.1, humidityPct: 58 },
      },
      {
        id: 'flo-pavilhao',
        partitionId: 'part-flo-apoio',
        family: 'engineered_structure',
        label: 'Pavilhão de Monitoramento e Energia Solar',
        position: { x: -24, y: -18, z: 0 },
        dimensions: { width: 10, depth: 8, height: 4.2 },
        attributes: { assemblyKind: 'eco_pavilion_timber', solarRoofKw: 24 },
      },
      {
        id: 'flo-pm-recarga',
        partitionId: 'part-flo-solo',
        family: 'monitoring_well',
        label: 'Poço PM-01 Recarga do Lençol Freático',
        position: { x: 14, y: 6, z: -8 },
        dimensions: { width: 1.6, depth: 1.6, height: 8 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -3,
          screenBottomM: -8,
          waterLevelM: -2.4,
        },
      },
      {
        id: 'flo-receptor-comunidade',
        partitionId: 'part-flo-apoio',
        family: 'sensitive_receptor',
        label: 'Escola e Bairro Lindeiro (4.800 moradores)',
        position: { x: 34, y: 20, z: 0 },
        dimensions: { width: 8, depth: 8, height: 5 },
        attributes: { assemblyKind: 'community_receptor', residentsServed: 4800 },
      },
    ],
    observations: [
      {
        id: 'obs-flo-1',
        elementId: 'flo-pm-recarga',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-18T11:00:00Z',
        substanceKey: 'nitrate',
        matrix: 'groundwater',
        concentration: 1_900,
        unit: 'ug/L',
      },
      {
        id: 'obs-flo-2',
        elementId: 'flo-pm-recarga',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-18T11:30:00Z',
        substanceKey: 'lead',
        matrix: 'soil_residential',
        concentration: 14.2,
        unit: 'mg/kg',
      },
    ],
    conditions: [
      {
        id: 'cond-flo-1',
        code: 'TCRA-FLO-02/2026',
        phase: 'LO',
        description:
          'Inventário anual de sobrevivência arbórea (> 90%) e manutenção das células de biorretenção.',
        dueAtIso: '2027-06-30T23:59:59Z',
        completedRatio: 0.94,
        gravity: 3,
        urgency: 2,
        tendency: 2,
      },
    ],
    ghgInputs: [
      {
        id: 'ghg-flo-1',
        scope: 1,
        category: 'Manutenção leve de parque e podas',
        quantity: 1_400,
        unit: 'L_combustivel',
        emissionFactorKgCo2ePerUnit: 2.31,
      },
    ],
    lcaInputs: [
      {
        stageName: 'Implantação e Manejo de Corredor Florestal',
        massKg: 65_000,
        gwpKgCo2ePerKg: 0.12,
        waterLitersPerKg: 0.6,
        energyMjPerKg: 0.9,
      },
    ],
  },
  routeFlows: [
    {
      id: 'flow-flo-1',
      fromElementId: 'flo-pavilhao',
      toElementId: 'flo-sensor-dossel',
      streamKind: 'electricity',
      label: 'Geração solar local -> sensores IoT de microclima',
    },
    {
      id: 'flow-flo-2',
      fromElementId: 'flo-solo-permeavel',
      toElementId: 'flo-pm-recarga',
      streamKind: 'water_cooling',
      label: 'Infiltração pluvial e recarga do lençol freático',
    },
    {
      id: 'flow-flo-3',
      fromElementId: 'flo-mata-norte',
      toElementId: 'flo-receptor-comunidade',
      streamKind: 'gases_plume',
      label: 'Evapotranspiração e resfriamento urbano (-3,4 °C)',
    },
    {
      id: 'flow-flo-4',
      fromElementId: 'flo-corredor-hidrico',
      toElementId: 'flo-pm-recarga',
      streamKind: 'pfas_metals_runoff',
      label: 'Filtragem de escoamento urbano por biorretenção',
    },
  ],
});

const GARIMPO_S0_S1_CASE: ShowcaseCaseEntry = freezeShowcaseCase({
  caseId: 'garimpo_s0_s1',
  titlePtBr: 'Recuperação de Área de Garimpo',
  subtitlePtBr:
    "Comparação antes e depois da contenção de sedimentos sobre imagem aérea da área, mapeando camadas de solo e rocha escavadas, nível d'água nos poços de mercúrio, blocos 3D de volume de rejeitos e bacias de decantação, direção dos ventos na margem do rio, cortes em planta e profundidade e balanço financeiro entre valor do ativo e custo de solução.",
  badgePtBr: 'Solo e Rio',
  terrainStyle: 'mine_relief',
  atmospherePreset: 'cartographic',
  scenarioHighlight: {
    headlinePtBr:
      "Contenção dos sedimentos e limpeza da água reduzem o risco de mercúrio em 78% e recuperam +R$ 2,95 mi em 10 anos, com cortes em planta e profundidade e balanço financeiro entre valor do ativo e custo de solução.",
    tenYearBalanceBrl: 2_950_000,
    co2eAbatementTonYr: 960,
    naturalCapitalBrl: 7_400_000,
  },
  isFictionalDisclaimerPtBr:
    'Exemplo fictício comparando uma área degradada antes e depois da obra de recuperação; não corresponde a nenhum garimpo real.',
  snapshot: {
    projectId: 'showcase-garimpo-s0-s1',
    title: 'Área de Garimpo · Antes e Depois da Recuperação',
    vertical: 'mining_aggregates',
    crsEpsg: 31981,
    updatedAtIso: '2026-11-24T12:00:00Z',
    elements: [
      {
        id: 'gar-lavra-s0',
        partitionId: 'part-gar-s0',
        family: 'soil_stratum',
        label: 'Área de Lavra Degradada S0 (Solo Exposto)',
        position: { x: -24, y: 12, z: -2.5 },
        dimensions: { width: 26, depth: 22, height: 5 },
        attributes: { assemblyKind: 'degraded_excavation_pit', scenarioStage: 'S0' },
      },
      {
        id: 'gar-rejeitos-s1',
        partitionId: 'part-gar-s1',
        family: 'engineered_structure',
        label: 'Célula de Contenção de Rejeitos S1',
        position: { x: 2, y: 16, z: 0 },
        dimensions: { width: 18, depth: 14, height: 5.5 },
        attributes: { assemblyKind: 'tailings_containment_cell', scenarioStage: 'S1', linedClay: true },
      },
      {
        id: 'gar-bacia-agua',
        partitionId: 'part-gar-s1',
        family: 'water_body',
        label: 'Bacia de Decantação de Sedimentos e Água',
        position: { x: 20, y: 4, z: -1.6 },
        dimensions: { width: 18, depth: 14, height: 3.2 },
        attributes: { assemblyKind: 'sediment_settling_pond', turbidityNtu: 42 },
      },
      {
        id: 'gar-pluma-hg',
        partitionId: 'part-gar-s0',
        family: 'contaminant_plume',
        label: 'Pluma Residual de Mercúrio em Subsolo',
        position: { x: -6, y: -4, z: -5.5 },
        dimensions: { width: 22, depth: 16, height: 4.0 },
        attributes: { assemblyKind: 'mercury_plume', dominantContaminant: 'mercury' },
      },
      {
        id: 'gar-pm-01',
        partitionId: 'part-gar-amostragem',
        family: 'monitoring_well',
        label: 'Poço PM-01 Amostragem Montante',
        position: { x: -30, y: -14, z: -9 },
        dimensions: { width: 1.6, depth: 1.6, height: 9 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -4,
          screenBottomM: -9,
          waterLevelM: -3.5,
        },
      },
      {
        id: 'gar-pm-02',
        partitionId: 'part-gar-amostragem',
        family: 'monitoring_well',
        label: 'Poço PM-02 Núcleo de Rejeitos',
        position: { x: -2, y: -16, z: -10 },
        dimensions: { width: 1.6, depth: 1.6, height: 10 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -4.5,
          screenBottomM: -10,
          waterLevelM: -3.9,
        },
      },
      {
        id: 'gar-pm-03',
        partitionId: 'part-gar-amostragem',
        family: 'monitoring_well',
        label: 'Poço PM-03 Controle Jusante S1',
        position: { x: 24, y: -18, z: -9 },
        dimensions: { width: 1.6, depth: 1.6, height: 9 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -4,
          screenBottomM: -9,
          waterLevelM: -4.4,
        },
      },
      {
        id: 'gar-unidade-remediacao',
        partitionId: 'part-gar-s1',
        family: 'engineered_structure',
        label: 'Unidade Modular de Remediação e Carvão S1',
        position: { x: -22, y: -22, z: 0 },
        dimensions: { width: 10, depth: 8, height: 4.2 },
        attributes: { assemblyKind: 'remediation_skid', scenarioStage: 'S1' },
      },
      {
        id: 'gar-receptor-igarape',
        partitionId: 'part-gar-receptor',
        family: 'sensitive_receptor',
        label: 'Igarapé e Comunidade Ribeirinha Jusante',
        position: { x: 36, y: -22, z: -1 },
        dimensions: { width: 6, depth: 6, height: 3 },
        attributes: { assemblyKind: 'riparian_community_receptor', distanceM: 120 },
      },
    ],
    observations: [
      {
        id: 'obs-gar-1',
        elementId: 'gar-pm-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-10T10:00:00Z',
        substanceKey: 'mercury',
        matrix: 'groundwater',
        concentration: 0.2,
        unit: 'ug/L',
        belowDetectionLimit: true,
      },
      {
        id: 'obs-gar-2',
        elementId: 'gar-pm-02',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-10T11:00:00Z',
        substanceKey: 'mercury',
        matrix: 'groundwater',
        concentration: 3.6,
        unit: 'ug/L',
      },
      {
        id: 'obs-gar-3',
        elementId: 'gar-pm-03',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-10T12:00:00Z',
        substanceKey: 'mercury',
        matrix: 'soil_agricultural',
        concentration: 2.1,
        unit: 'mg/kg',
      },
    ],
    conditions: [
      {
        id: 'cond-gar-1',
        code: 'PRAD-GAR-03/2026',
        phase: 'LI',
        description:
          'Encapsulamento de rejeitos S1, revegetação nativa e amostragem bimestral de mercúrio total.',
        dueAtIso: '2027-02-28T23:59:59Z',
        completedRatio: 0.72,
        gravity: 5,
        urgency: 5,
        tendency: 4,
      },
    ],
    ghgInputs: [
      {
        id: 'ghg-gar-1',
        scope: 1,
        category: 'Movimentação de solo e terraplenagem de recuperação S1',
        quantity: 24_000,
        unit: 'L_diesel',
        emissionFactorKgCo2ePerUnit: 2.68,
      },
    ],
    lcaInputs: [
      {
        stageName: 'Contenção S1 e Tratamento de Drenagem',
        massKg: 140_000,
        gwpKgCo2ePerKg: 0.31,
        waterLitersPerKg: 1.8,
        energyMjPerKg: 2.6,
      },
    ],
  },
  routeFlows: [
    {
      id: 'flow-gar-1',
      fromElementId: 'gar-unidade-remediacao',
      toElementId: 'gar-pm-02',
      streamKind: 'electricity',
      label: 'Bombeamento e filtração em carvão ativado (S1)',
    },
    {
      id: 'flow-gar-2',
      fromElementId: 'gar-rejeitos-s1',
      toElementId: 'gar-bacia-agua',
      streamKind: 'water_cooling',
      label: 'Drenagem clarificada -> bacia de decantação',
    },
    {
      id: 'flow-gar-3',
      fromElementId: 'gar-lavra-s0',
      toElementId: 'gar-pluma-hg',
      streamKind: 'pfas_metals_runoff',
      label: 'Lixiviação histórica de mercúrio (S0)',
    },
    {
      id: 'flow-gar-4',
      fromElementId: 'gar-bacia-agua',
      toElementId: 'gar-receptor-igarape',
      streamKind: 'gases_plume',
      label: 'Controle de sedimentos e volatilização na interface hídrica',
    },
  ],
});

const POSTO_BTEX_DNAPL_CASE: ShowcaseCaseEntry = freezeShowcaseCase({
  caseId: 'posto_btex_dnapl',
  titlePtBr: 'Posto de Combustíveis e Água',
  subtitlePtBr:
    "Tanques subterrâneos e quatro poços de acompanhamento sobre imagem aérea da área, apresentando camadas de solo e rocha estratificadas, nível d'água subterrâneo, blocos 3D de volume da pluma dissolvida, direção dos ventos na extração de vapores, cortes em planta e profundidade e balanço financeiro entre valor do ativo e custo de solução.",
  badgePtBr: 'Solo e Água',
  terrainStyle: 'industrial_site',
  atmospherePreset: 'flat',
  scenarioHighlight: {
    headlinePtBr:
      "Limpeza focada nos pontos certos economiza +R$ 1,82 mi em 10 anos e protege poços vizinhos, unindo nível d'água, blocos 3D de volume e balanço financeiro entre valor do ativo e custo de solução.",
    tenYearBalanceBrl: 1_820_000,
    co2eAbatementTonYr: 310,
    naturalCapitalBrl: 4_150_000,
  },
  isFictionalDisclaimerPtBr:
    'Exemplo fictício de acompanhamento e limpeza de solo e água subterrânea em posto urbano; não retrata nenhum estabelecimento real.',
  snapshot: {
    projectId: 'showcase-posto-btex-dnapl',
    title: 'Posto Urbano · Proteção da Água Subterrânea',
    vertical: 'contaminated_sites',
    crsEpsg: 31983,
    updatedAtIso: '2026-11-24T12:00:00Z',
    elements: [
      {
        id: 'pos-solo-areno-argiloso',
        partitionId: 'part-pos-subsolo',
        family: 'soil_stratum',
        label: 'Solo Areno-Argiloso e Franja Capilar (0 a -10 m)',
        position: { x: 0, y: 0, z: -5 },
        dimensions: { width: 76, depth: 68, height: 10 },
        attributes: { assemblyKind: 'stratified_soil_block', porosity: 0.34 },
      },
      {
        id: 'pos-pista-bombas',
        partitionId: 'part-pos-superficie',
        family: 'engineered_structure',
        label: 'Cobertura de Pista e Ilhas de Abastecimento',
        position: { x: -12, y: 12, z: 0 },
        dimensions: { width: 16, depth: 10, height: 5.5 },
        attributes: { assemblyKind: 'fuel_canopy_station', dispenserCount: 6 },
      },
      {
        id: 'pos-predio-apoio',
        partitionId: 'part-pos-superficie',
        family: 'engineered_structure',
        label: 'Prédio de Apoio e Sala Técnica GAC',
        position: { x: -28, y: 16, z: 0 },
        dimensions: { width: 12, depth: 10, height: 4.2 },
        attributes: { assemblyKind: 'commercial_building', vaporBarrier: true },
      },
      {
        id: 'pos-tanques-ust',
        partitionId: 'part-pos-fonte',
        family: 'engineered_structure',
        label: 'Tanques Subterrâneos UST (Gasolina / Diesel)',
        position: { x: -8, y: -2, z: -3 },
        dimensions: { width: 12, depth: 8, height: 3.6 },
        attributes: { assemblyKind: 'underground_storage_tank', tankCount: 4, volumeM3: 120 },
      },
      {
        id: 'pos-pluma-btex',
        partitionId: 'part-pos-subsolo',
        family: 'contaminant_plume',
        label: 'Pluma Dissolvida BTEX + Fase Densa DNAPL',
        position: { x: 6, y: -6, z: -6.5 },
        dimensions: { width: 26, depth: 18, height: 4.8 },
        attributes: { assemblyKind: 'btex_dnapl_plume', dominantContaminant: 'benzene', hasDnapl: true },
      },
      {
        id: 'pos-pm-01',
        partitionId: 'part-pos-subsolo',
        family: 'monitoring_well',
        label: 'Poço PM-01 Montante (Referência)',
        position: { x: -28, y: -12, z: -10 },
        dimensions: { width: 1.6, depth: 1.6, height: 10 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -4,
          screenBottomM: -10,
          waterLevelM: -3.2,
        },
      },
      {
        id: 'pos-pm-02',
        partitionId: 'part-pos-subsolo',
        family: 'monitoring_well',
        label: 'Poço PM-02 Fonte UST (Núcleo BTEX)',
        position: { x: -2, y: -6, z: -11 },
        dimensions: { width: 1.6, depth: 1.6, height: 11 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -4.5,
          screenBottomM: -11,
          waterLevelM: -3.6,
        },
      },
      {
        id: 'pos-pm-03',
        partitionId: 'part-pos-subsolo',
        family: 'monitoring_well',
        label: 'Poço PM-03 Centro de Pluma (DNAPL)',
        position: { x: 14, y: -10, z: -12 },
        dimensions: { width: 1.6, depth: 1.6, height: 12 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -5,
          screenBottomM: -12,
          waterLevelM: -4.1,
        },
      },
      {
        id: 'pos-pm-04',
        partitionId: 'part-pos-subsolo',
        family: 'monitoring_well',
        label: 'Poço PM-04 Barreira Hidráulica Jusante',
        position: { x: 26, y: -16, z: -11 },
        dimensions: { width: 1.6, depth: 1.6, height: 11 },
        attributes: {
          assemblyKind: 'monitoring_wellhead',
          screenTopM: -4.5,
          screenBottomM: -11,
          waterLevelM: -4.6,
        },
      },
      {
        id: 'pos-sistema-mpe',
        partitionId: 'part-pos-fonte',
        family: 'emission_source',
        label: 'Sistema MPE · Extração Multifásica com Carvão',
        position: { x: 8, y: 12, z: 0 },
        dimensions: { width: 6, depth: 5, height: 4.0 },
        attributes: { assemblyKind: 'vapor_extraction_skid', captureEfficiencyPct: 96 },
      },
      {
        id: 'pos-receptor-sensivel',
        partitionId: 'part-pos-receptor',
        family: 'sensitive_receptor',
        label: 'Receptor Sensível · Residência e Poço Lindeiro',
        position: { x: 36, y: -22, z: 0 },
        dimensions: { width: 8, depth: 8, height: 4.5 },
        attributes: { assemblyKind: 'residential_receptor', distanceM: 42 },
      },
    ],
    observations: [
      {
        id: 'obs-pos-1',
        elementId: 'pos-pm-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-14T09:00:00Z',
        substanceKey: 'benzene',
        matrix: 'groundwater',
        concentration: 0.5,
        unit: 'ug/L',
        belowDetectionLimit: true,
      },
      {
        id: 'obs-pos-2',
        elementId: 'pos-pm-02',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-14T09:30:00Z',
        substanceKey: 'benzene',
        matrix: 'groundwater',
        concentration: 84.0,
        unit: 'ug/L',
      },
      {
        id: 'obs-pos-3',
        elementId: 'pos-pm-03',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-14T10:00:00Z',
        substanceKey: 'trichloroethene',
        matrix: 'groundwater',
        concentration: 36.5,
        unit: 'ug/L',
      },
      {
        id: 'obs-pos-4',
        elementId: 'pos-pm-04',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-14T10:30:00Z',
        substanceKey: 'toluene',
        matrix: 'groundwater',
        concentration: 112.0,
        unit: 'ug/L',
      },
    ],
    conditions: [
      {
        id: 'cond-pos-1',
        code: 'GAC-DD38-09/2026',
        phase: 'LO',
        description:
          'Operação contínua do sistema MPE e monitoramento trimestral de BTEX/TCE em PM-01 a PM-04.',
        dueAtIso: '2027-01-25T23:59:59Z',
        completedRatio: 0.76,
        gravity: 5,
        urgency: 4,
        tendency: 4,
      },
    ],
    ghgInputs: [
      {
        id: 'ghg-pos-1',
        scope: 2,
        category: 'Energia elétrica de bombas de vácuo e tratamento MPE',
        quantity: 96_000,
        unit: 'kWh',
        emissionFactorKgCo2ePerUnit: 0.082,
      },
    ],
    lcaInputs: [
      {
        stageName: 'Extração Multifásica MPE e Troca de Carvão Ativado',
        massKg: 28_000,
        gwpKgCo2ePerKg: 1.45,
        waterLitersPerKg: 2.1,
        energyMjPerKg: 9.8,
      },
    ],
  },
  routeFlows: [
    {
      id: 'flow-pos-1',
      fromElementId: 'pos-predio-apoio',
      toElementId: 'pos-sistema-mpe',
      streamKind: 'electricity',
      label: 'Alimentação elétrica -> unidade MPE de remediação',
    },
    {
      id: 'flow-pos-2',
      fromElementId: 'pos-tanques-ust',
      toElementId: 'pos-pluma-btex',
      streamKind: 'pfas_metals_runoff',
      label: 'Migração histórica BTEX/DNAPL a partir da cava UST',
    },
    {
      id: 'flow-pos-3',
      fromElementId: 'pos-pluma-btex',
      toElementId: 'pos-sistema-mpe',
      streamKind: 'gases_plume',
      label: 'Captura de vapores orgânicos (COV) sob vácuo',
    },
    {
      id: 'flow-pos-4',
      fromElementId: 'pos-pm-02',
      toElementId: 'pos-pm-04',
      streamKind: 'water_cooling',
      label: 'Fluxo subterrâneo monitorado de PM-02 até barreira PM-04',
    },
    {
      id: 'flow-pos-5',
      fromElementId: 'pos-pm-04',
      toElementId: 'pos-receptor-sensivel',
      streamKind: 'pfas_metals_runoff',
      label: 'Vigilância de limite de propriedade antes do receptor',
    },
  ],
});

export const SHOWCASE_CASES_CATALOG: readonly ShowcaseCaseEntry[] = Object.freeze([
  SANEAMENTO_ETA_ETE_CASE,
  DATACENTER_IA_CASE,
  PONTO_CEGO_MINA_CASE,
  FLORESTA_URBANA_CASE,
  GARIMPO_S0_S1_CASE,
  POSTO_BTEX_DNAPL_CASE,
]);

export function getShowcaseCaseById(caseId: ShowcaseCaseId): ShowcaseCaseEntry {
  const match = SHOWCASE_CASES_CATALOG.find((item) => item.caseId === caseId);
  if (match !== undefined) {
    return match;
  }
  return SANEAMENTO_ETA_ETE_CASE;
}

function makeNode(params: {
  readonly index: SystemicNodeIndex;
  readonly id: string;
  readonly titlePtBr: string;
  readonly subtitlePtBr: string;
  readonly metricBadgePtBr: string;
  readonly primaryStream: SystemicStreamKind;
  readonly linkedElementIds: readonly string[];
  readonly detailPtBr: string;
  readonly scientificCitationPtBr: string;
}): SystemicFlowNode {
  const slot = GRID_SLOT_COORDS[params.index];
  return Object.freeze({
    index: params.index,
    id: params.id,
    titlePtBr: params.titlePtBr,
    subtitlePtBr: params.subtitlePtBr,
    metricBadgePtBr: params.metricBadgePtBr,
    row: slot.row,
    col: slot.col,
    xPct: slot.xPct,
    yPct: slot.yPct,
    primaryStream: params.primaryStream,
    linkedElementIds: Object.freeze([...params.linkedElementIds]),
    detailPtBr: params.detailPtBr,
    scientificCitationPtBr: params.scientificCitationPtBr,
  });
}

function makeEdge(params: {
  readonly id: string;
  readonly fromNodeIndex: SystemicNodeIndex;
  readonly toNodeIndex: SystemicNodeIndex;
  readonly streamKind: SystemicStreamKind;
  readonly labelPtBr: string;
  readonly flowMagnitudePtBr: string;
}): SystemicFlowEdge {
  return Object.freeze({
    id: params.id,
    fromNodeIndex: params.fromNodeIndex,
    toNodeIndex: params.toNodeIndex,
    streamKind: params.streamKind,
    colorHex: SYSTEMIC_STREAM_STYLES[params.streamKind].colorHex,
    labelPtBr: params.labelPtBr,
    flowMagnitudePtBr: params.flowMagnitudePtBr,
  });
}

function findMatchingElementIds(
  elements: readonly TwinElement[],
  predicate: (el: TwinElement) => boolean,
): readonly string[] {
  return elements.filter(predicate).map((el) => el.id);
}

function buildCuratedDatacenterGraph(snapshot: TwinProjectSnapshot): SystemicFlowGraph {
  const wells = snapshot.elements.filter((el) => el.family === 'monitoring_well');
  const plumes = snapshot.elements.filter((el) => el.family === 'contaminant_plume');

  const nodes: readonly SystemicFlowNode[] = Object.freeze([
    makeNode({
      index: 1,
      id: 'dc-node-grid',
      titlePtBr: 'Rede 230 kV & Subestação',
      subtitlePtBr: 'Entrada de alta tensão renovável (100 MW)',
      metricBadgePtBr: '100 MW · PUE 1,18',
      primaryStream: 'electricity',
      linkedElementIds: findMatchingElementIds(
        snapshot.elements,
        (e) => e.id.includes('230kv') || e.label.toLowerCase().includes('subestação'),
      ),
      detailPtBr:
        'A subestação 230 kV recebe energia elétrica de fonte renovável contratada e entrega carga contínua com perdas reduzidas para o parque de baterias e salas de servidores.',
      scientificCitationPtBr:
        'Shehabi et al. (2024), LBNL United States Data Center Energy Usage Report; ABNT NBR ISO 14064-1 (Escopo 2).',
    }),
    makeNode({
      index: 2,
      id: 'dc-node-bess',
      titlePtBr: 'BESS 100 MWh & Diesel UST',
      subtitlePtBr: 'Reserva elétrica em baterias LFP + tanque parede dupla',
      metricBadgePtBr: '100 MWh · 180 m³ UST',
      primaryStream: 'electricity',
      linkedElementIds: findMatchingElementIds(
        snapshot.elements,
        (e) => e.id.includes('bess') || e.id.includes('ust') || e.id.includes('geradores'),
      ),
      detailPtBr:
        'O banco de baterias BESS absorve picos de carga e substitui grande parte dos testes com geradores a diesel, reduzindo emissões de NOₓ e risco de vazamento subterrâneo no tanque UST.',
      scientificCitationPtBr:
        'NREL (2024) Utility-Scale Battery Storage Resilience; EPA 40 CFR 280 / CONAMA 273 (Estanqueidade UST).',
    }),
    makeNode({
      index: 3,
      id: 'dc-node-racks',
      titlePtBr: 'Sala de Racks IA (132 kW/rack)',
      subtitlePtBr: 'Computação de alta densidade com resfriamento líquido direto',
      metricBadgePtBr: '132 kW/rack · Liquid',
      primaryStream: 'electricity',
      linkedElementIds: findMatchingElementIds(
        snapshot.elements,
        (e) => e.id.includes('racks') || e.label.toLowerCase().includes('rack'),
      ),
      detailPtBr:
        'Os racks de IA convertem energia elétrica em calor de alta densidade, capturado por placas frias líquidas (direct-to-chip) que elevam a eficiência térmica e reduzem demanda hídrica.',
      scientificCitationPtBr:
        'ASHRAE TC 9.9 (2024) Liquid Cooling Guidelines for Datacom Equipment Centers.',
    }),
    makeNode({
      index: 4,
      id: 'dc-node-cooling',
      titlePtBr: 'Torres de Resfriamento Adiabáticas',
      subtitlePtBr: 'Circuito fechado de água com baixo consumo (WUE)',
      metricBadgePtBr: 'WUE 0,42 L/kWh',
      primaryStream: 'water_cooling',
      linkedElementIds: findMatchingElementIds(
        snapshot.elements,
        (e) => e.id.includes('torres') || e.label.toLowerCase().includes('resfriamento'),
      ),
      detailPtBr:
        'Rejeitam o calor dos servidores com reaproveitamento de ciclos de concentração e monitoramento contínuo de evaporação, evitando pressão excessiva sobre a bacia hidrográfica local.',
      scientificCitationPtBr:
        'ISO/IEC 30134-9 (Water Usage Effectiveness: WUE) e diretrizes ANA de outorga industrial.',
    }),
    makeNode({
      index: 5,
      id: 'dc-node-plume',
      titlePtBr: 'Gases, Calor & Telemetria IoT',
      subtitlePtBr: 'Exaustão SCR, pluma térmica e sensores de ruído/ar',
      metricBadgePtBr: 'SCR -88% NOₓ',
      primaryStream: 'gases_plume',
      linkedElementIds: findMatchingElementIds(
        snapshot.elements,
        (e) => e.family === 'emission_source' || e.family === 'iot_sensor',
      ),
      detailPtBr:
        'Controla emissões de geradores de backup com catalisador SCR e acompanha pluma térmica, ruído comunitário e qualidade do ar em tempo real via estação IoT.',
      scientificCitationPtBr:
        'CONAMA 491/2018 (Padrões de Qualidade do Ar) e IPCC AR6 GWP100 para inventário GEE ISO 14064-1.',
    }),
    makeNode({
      index: 6,
      id: 'dc-node-runoff',
      titlePtBr: 'Bacia de Contenção & Poço PM-01',
      subtitlePtBr: 'Barreira contra PFAS, metais de purga e drenagem pluvial',
      metricBadgePtBr: `${wells.length} poço(s) · HDPE`,
      primaryStream: 'pfas_metals_runoff',
      linkedElementIds: findMatchingElementIds(
        snapshot.elements,
        (e) =>
          e.family === 'water_body' ||
          e.family === 'monitoring_well' ||
          e.family === 'contaminant_plume',
      ),
      detailPtBr:
        'A bacia impermeabilizada retém águas pluviais e purga de resfriamento (traços de metais ou aditivos PFAS de fluidos dielétricos), enquanto o poço PM-01 audita o aquífero freático.',
      scientificCitationPtBr:
        'CONAMA 420/2009 & CETESB DD 125/2021 (Águas Subterrâneas); ITRC (2023) PFAS Technical Guidance.',
    }),
  ]);

  const edges: readonly SystemicFlowEdge[] = Object.freeze([
    makeEdge({
      id: 'dc-edge-1-2',
      fromNodeIndex: 1,
      toNodeIndex: 2,
      streamKind: 'electricity',
      labelPtBr: 'Alta tensão -> reserva BESS',
      flowMagnitudePtBr: '100 MW',
    }),
    makeEdge({
      id: 'dc-edge-2-3',
      fromNodeIndex: 2,
      toNodeIndex: 3,
      streamKind: 'electricity',
      labelPtBr: 'Energia limpa estabilizada -> racks IA',
      flowMagnitudePtBr: '132 kW/rack',
    }),
    makeEdge({
      id: 'dc-edge-3-4',
      fromNodeIndex: 3,
      toNodeIndex: 4,
      streamKind: 'water_cooling',
      labelPtBr: 'Água aquecida -> rejeição térmica',
      flowMagnitudePtBr: 'ΔT 14 °C',
    }),
    makeEdge({
      id: 'dc-edge-2-5',
      fromNodeIndex: 2,
      toNodeIndex: 5,
      streamKind: 'gases_plume',
      labelPtBr: 'Exaustão de testes diesel / calor',
      flowMagnitudePtBr: 'SCR ativo',
    }),
    makeEdge({
      id: 'dc-edge-4-5',
      fromNodeIndex: 4,
      toNodeIndex: 5,
      streamKind: 'gases_plume',
      labelPtBr: 'Vapor d’água e pluma térmica',
      flowMagnitudePtBr: 'WUE 0,42',
    }),
    makeEdge({
      id: 'dc-edge-4-6',
      fromNodeIndex: 4,
      toNodeIndex: 6,
      streamKind: 'pfas_metals_runoff',
      labelPtBr: 'Purga de torres & aditivos -> contenção',
      flowMagnitudePtBr: '100% retido',
    }),
    makeEdge({
      id: 'dc-edge-2-6',
      fromNodeIndex: 2,
      toNodeIndex: 6,
      streamKind: 'pfas_metals_runoff',
      labelPtBr: 'Monitoramento preventivo UST -> PM-01',
      flowMagnitudePtBr: 'Parede dupla',
    }),
  ]);

  return Object.freeze({
    projectId: snapshot.projectId,
    titlePtBr: snapshot.title,
    mode: 'curated_showcase',
    caseId: 'datacenter_ia',
    nodes,
    edges,
    subsurfaceBand: Object.freeze({
      titlePtBr: 'Camada Subsuperficial · Solo Aluvionar & Aquífero Livre',
      summaryPtBr:
        'A proteção do subsolo combina bacia impermeabilizada em PEAD, tanque UST de parede dupla e monitoramento periódico de cromo, hidrocarbonetos e traços persistentes no poço PM-01.',
      depthRangePtBr: '0 m a -12 m (NA em -4,2 m)',
      riskStatusPtBr: plumes.length > 0 ? 'Vigilância ativa na bacia de purga' : 'Aquífero protegido',
      monitoredWellCount: wells.length,
      plumeCount: plumes.length,
    }),
    streamLegend: SYSTEMIC_STREAM_LEGEND,
    summaryPtBr:
      'Mapa sistêmico em 6 blocos ligando entrada elétrica 230 kV, BESS 100 MWh, racks IA, resfriamento, emissões e proteção do aquífero.',
  });
}

function buildCuratedSaneamentoGraph(snapshot: TwinProjectSnapshot): SystemicFlowGraph {
  const wells = snapshot.elements.filter((el) => el.family === 'monitoring_well');
  const plumes = snapshot.elements.filter((el) => el.family === 'contaminant_plume');

  const nodes: readonly SystemicFlowNode[] = Object.freeze([
    makeNode({
      index: 1,
      id: 'san-node-eta',
      titlePtBr: 'ETA · Tratamento de Água',
      subtitlePtBr: 'Floculação, decantação e filtração rápida (420 L/s)',
      metricBadgePtBr: '420 L/s · Potável',
      primaryStream: 'water_cooling',
      linkedElementIds: findMatchingElementIds(snapshot.elements, (e) => e.id.includes('eta')),
      detailPtBr:
        'Trata água bruta com dosagem otimizada de coagulantes e reaproveitamento da água de lavagem dos filtros, reduzindo perdas hídricas na etapa inicial.',
      scientificCitationPtBr:
        'Portaria GM/MS 888/2021 (Potabilidade) e ABNT NBR 12216 (Projeto de Estação de Tratamento de Água).',
    }),
    makeNode({
      index: 2,
      id: 'san-node-ete-a',
      titlePtBr: 'ETE A · Reatores UASB & Biofiltros',
      subtitlePtBr: 'Digestão anaeróbia com captura de 86% do biogás',
      metricBadgePtBr: '86% Biogás CH₄',
      primaryStream: 'water_cooling',
      linkedElementIds: findMatchingElementIds(
        snapshot.elements,
        (e) => e.id.includes('uasb') || e.id.includes('biofiltros'),
      ),
      detailPtBr:
        'Os reatores UASB removem a maior fração de matéria orgânica sem gastar energia de aeração e concentram metano aproveitável, enquanto biofiltros abatem odores de H₂S.',
      scientificCitationPtBr:
        'von Sperling (2014) Princípios do Tratamento Biológico de Águas Residuárias; ABNT NBR 12209.',
    }),
    makeNode({
      index: 3,
      id: 'san-node-chp',
      titlePtBr: 'Casa de Bombas & Cogeração',
      subtitlePtBr: 'Conversão de biogás em eletricidade interna (640 kW)',
      metricBadgePtBr: '640 kW · +R$ 3,65 mi',
      primaryStream: 'electricity',
      linkedElementIds: findMatchingElementIds(snapshot.elements, (e) => e.id.includes('bombas')),
      detailPtBr:
        'Motogeradores alimentados pelo biogás purificado suprem parte expressiva do bombeamento da ETA e dos sopradores da ETE B, gerando saldo positivo de +R$ 3,65 mi em 10 anos.',
      scientificCitationPtBr:
        'PROBIOGÁS / Ministério das Cidades (Guia Técnico de Aproveitamento Energético de Biogás em ETEs).',
    }),
    makeNode({
      index: 4,
      id: 'san-node-ete-b',
      titlePtBr: 'ETE B · Clarificadores & Aeração',
      subtitlePtBr: 'Polimento biológico com oxigênio dissolvido controlado',
      metricBadgePtBr: 'OD 2,8 mg/L · >94% DBO',
      primaryStream: 'water_cooling',
      linkedElementIds: findMatchingElementIds(
        snapshot.elements,
        (e) => e.id.includes('clarificador') || e.id.includes('aeracao'),
      ),
      detailPtBr:
        'Clarificadores circulares e tanques de aeração fina completam a remoção de DBO e nutrientes antes do envio para a lagoa de polimento e reúso industrial.',
      scientificCitationPtBr:
        'CONAMA 430/2011 (Condições e Padrões de Lançamento de Efluentes) e Metcalf & Eddy (2014).',
    }),
    makeNode({
      index: 5,
      id: 'san-node-flare',
      titlePtBr: 'Filtro H₂S, Queimador & GEE',
      subtitlePtBr: 'Abatimento de 3.450 t CO₂e/ano em emissões de metano',
      metricBadgePtBr: '-3.450 t CO₂e/ano',
      primaryStream: 'gases_plume',
      linkedElementIds: findMatchingElementIds(snapshot.elements, (e) => e.family === 'emission_source'),
      detailPtBr:
        'Garante destruição térmica de excedentes de metano (>99%) e retenção de gás sulfídrico, evitando odores na vizinhança e reduzindo a pegada climática auditável.',
      scientificCitationPtBr:
        'IPCC (2019 Refinement) Vol. 5 Cap. 6 Wastewater Treatment and Discharge; ABNT NBR ISO 14064-1.',
    }),
    makeNode({
      index: 6,
      id: 'san-node-lagoa',
      titlePtBr: 'Lagoa, Poços & Rio Receptor',
      subtitlePtBr: 'Reúso industrial e vigilância de nitrato e metais',
      metricBadgePtBr: `${wells.length} poços · Classe 2`,
      primaryStream: 'pfas_metals_runoff',
      linkedElementIds: findMatchingElementIds(
        snapshot.elements,
        (e) =>
          e.family === 'water_body' ||
          e.family === 'monitoring_well' ||
          e.family === 'sensitive_receptor',
      ),
      detailPtBr:
        'A lagoa de polimento assegura qualidade para reúso e lançamento seguro no corpo receptor, com controle hidrogeológico de nitrato e metais nos poços PM-01 e PM-02.',
      scientificCitationPtBr:
        'CONAMA 357/2005 (Enquadramento de Corpos de Água) e CONAMA 420/2009 (Águas Subterrâneas).',
    }),
  ]);

  const edges: readonly SystemicFlowEdge[] = Object.freeze([
    makeEdge({
      id: 'san-edge-3-1',
      fromNodeIndex: 3,
      toNodeIndex: 1,
      streamKind: 'electricity',
      labelPtBr: 'Energia do biogás -> bombas ETA',
      flowMagnitudePtBr: '260 kW',
    }),
    makeEdge({
      id: 'san-edge-3-4',
      fromNodeIndex: 3,
      toNodeIndex: 4,
      streamKind: 'electricity',
      labelPtBr: 'Energia do biogás -> sopradores ETE B',
      flowMagnitudePtBr: '380 kW',
    }),
    makeEdge({
      id: 'san-edge-1-2',
      fromNodeIndex: 1,
      toNodeIndex: 2,
      streamKind: 'water_cooling',
      labelPtBr: 'Fluxo hídrico e efluente bruto -> UASB',
      flowMagnitudePtBr: '420 L/s',
    }),
    makeEdge({
      id: 'san-edge-2-4',
      fromNodeIndex: 2,
      toNodeIndex: 4,
      streamKind: 'water_cooling',
      labelPtBr: 'Efluente tratado -> clarificação/aeração',
      flowMagnitudePtBr: '-72% carga',
    }),
    makeEdge({
      id: 'san-edge-2-5',
      fromNodeIndex: 2,
      toNodeIndex: 5,
      streamKind: 'gases_plume',
      labelPtBr: 'Biogás CH₄/H₂S -> filtragem e queima segura',
      flowMagnitudePtBr: '-3.450 t CO₂e',
    }),
    makeEdge({
      id: 'san-edge-5-3',
      fromNodeIndex: 5,
      toNodeIndex: 3,
      streamKind: 'gases_plume',
      labelPtBr: 'Biogás purificado -> motogerador CHP',
      flowMagnitudePtBr: '86% captura',
    }),
    makeEdge({
      id: 'san-edge-4-6',
      fromNodeIndex: 4,
      toNodeIndex: 6,
      streamKind: 'pfas_metals_runoff',
      labelPtBr: 'Efluente polido e vigilância de nitrato/metais',
      flowMagnitudePtBr: 'Classe 2',
    }),
  ]);

  return Object.freeze({
    projectId: snapshot.projectId,
    titlePtBr: snapshot.title,
    mode: 'curated_showcase',
    caseId: 'saneamento_eta_ete',
    nodes,
    edges,
    subsurfaceBand: Object.freeze({
      titlePtBr: 'Camada Subsuperficial · Lençol Freático e Piezômetros ETA/ETE',
      summaryPtBr:
        'Os poços PM-01 (montante) e PM-02 (jusante da lagoa) acompanham nitrato e traços metálicos, provando estanqueidade das bacias e ausência de impacto no aquífero.',
      depthRangePtBr: '0 m a -10 m (NA entre -3,1 m e -3,8 m)',
      riskStatusPtBr: 'Conformidade hidrogeológica monitorada',
      monitoredWellCount: wells.length,
      plumeCount: plumes.length,
    }),
    streamLegend: SYSTEMIC_STREAM_LEGEND,
    summaryPtBr:
      'Mapa sistêmico em 6 blocos integrando ETA, ETE A (UASB/biofiltros), cogeração a biogás, ETE B (clarificadores/aeração), controle de gases e corpo receptor.',
  });
}

function groupElementsByFamilies(
  elements: readonly TwinElement[],
  families: readonly TwinElementFamily[],
): readonly TwinElement[] {
  const familySet = new Set<TwinElementFamily>(families);
  return elements.filter((el) => familySet.has(el.family));
}

function buildAutomaticGroupedGraph(
  snapshot: TwinProjectSnapshot,
  caseId: ShowcaseCaseId | null,
): SystemicFlowGraph {
  const structures = groupElementsByFamilies(snapshot.elements, ['engineered_structure']);
  const emissions = groupElementsByFamilies(snapshot.elements, ['emission_source']);
  const waters = groupElementsByFamilies(snapshot.elements, ['water_body']);
  const wellsAndSensors = groupElementsByFamilies(snapshot.elements, [
    'monitoring_well',
    'iot_sensor',
  ]);
  const plumes = groupElementsByFamilies(snapshot.elements, ['contaminant_plume']);
  const receptors = groupElementsByFamilies(snapshot.elements, ['sensitive_receptor']);
  const strata = groupElementsByFamilies(snapshot.elements, ['soil_stratum']);
  const wells = groupElementsByFamilies(snapshot.elements, ['monitoring_well']);

  const totalGhgKg = snapshot.ghgInputs.reduce(
    (acc, item) => acc + item.quantity * item.emissionFactorKgCo2ePerUnit,
    0,
  );
  const totalGhgTon = Math.round((totalGhgKg / 1000) * 10) / 10;

  const firstStructures = structures.slice(0, Math.max(1, Math.ceil(structures.length / 2)));
  const secondaryStructures = structures.slice(Math.max(1, Math.ceil(structures.length / 2)));

  const nodes: readonly SystemicFlowNode[] = Object.freeze([
    makeNode({
      index: 1,
      id: 'auto-node-infra',
      titlePtBr: 'Infraestrutura & Energia',
      subtitlePtBr:
        firstStructures[0]?.label ?? 'Estruturas operacionais e utilidades do empreendimento',
      metricBadgePtBr: `${structures.length} estrutura(s)`,
      primaryStream: 'electricity',
      linkedElementIds: firstStructures.map((e) => e.id),
      detailPtBr:
        'Agrupa edificações, equipamentos pesados, tanques ou instalações que demandam energia e determinam a pegada operacional do Gêmeo Digital.',
      scientificCitationPtBr:
        'ABNT NBR ISO 14001 (Aspectos e Impactos Operacionais) e inventário espacial SIRGAS 2000.',
    }),
    makeNode({
      index: 2,
      id: 'auto-node-process',
      titlePtBr: 'Fontes & Emissões Operacionais',
      subtitlePtBr:
        emissions[0]?.label ??
        secondaryStructures[0]?.label ??
        'Fontes atmosféricas, vapores e particulados',
      metricBadgePtBr: `${totalGhgTon} t CO₂e · ${emissions.length} fonte(s)`,
      primaryStream: 'gases_plume',
      linkedElementIds: [...emissions, ...secondaryStructures].map((e) => e.id),
      detailPtBr:
        'Consolida fontes estacionárias, fugitivas ou móveis de gases e particulados ligadas aos inventários de emissões e segurança ocupacional.',
      scientificCitationPtBr:
        'ABNT NBR ISO 14064-1 (Inventário GEE) e CONAMA 491/2018 (Qualidade do Ar).',
    }),
    makeNode({
      index: 3,
      id: 'auto-node-water',
      titlePtBr: 'Água, Drenagem & Ciclo Hídrico',
      subtitlePtBr: waters[0]?.label ?? 'Corpos d’água, bacias e balanço hídrico',
      metricBadgePtBr: `${waters.length} corpo(s) · ${snapshot.lcaInputs.length} etapa(s) ACV`,
      primaryStream: 'water_cooling',
      linkedElementIds: waters.map((e) => e.id),
      detailPtBr:
        'Representa reservatórios, corredores hídricos, bacias de decantação e fluxos de água associados ao balanço ambiental e à Avaliação do Ciclo de Vida (ISO 14040).',
      scientificCitationPtBr:
        'ABNT NBR ISO 14040/14044 (Avaliação do Ciclo de Vida) e CONAMA 357/2005.',
    }),
    makeNode({
      index: 4,
      id: 'auto-node-monitoring',
      titlePtBr: 'Poços & Sensores IoT',
      subtitlePtBr:
        wellsAndSensors[0]?.label ?? 'Rede piezométrica e telemetria contínua de campo',
      metricBadgePtBr: `${wellsAndSensors.length} ponto(s) · ${snapshot.observations.length} laudo(s)`,
      primaryStream: 'water_cooling',
      linkedElementIds: wellsAndSensors.map((e) => e.id),
      detailPtBr:
        'Conecta poços de monitoramento, piezômetros e sensores IoT que alimentam a auditoria de zona de sombra lógica e os limiares CONAMA 420 / CETESB DD 125.',
      scientificCitationPtBr:
        'ABNT NBR 15495 (Poços de Monitoramento) e CETESB DD 125/2021.',
    }),
    makeNode({
      index: 5,
      id: 'auto-node-plumes',
      titlePtBr: 'Plumas, Solutos & Riscos',
      subtitlePtBr: plumes[0]?.label ?? 'Transporte em subsolo, runoff ou envelope de risco',
      metricBadgePtBr: `${plumes.length} zona(s) ativa(s)`,
      primaryStream: 'pfas_metals_runoff',
      linkedElementIds: plumes.map((e) => e.id),
      detailPtBr:
        'Mapeia plumas dissolvidas, fase densa DNAPL, metais pesados, escoamento contaminado ou zonas críticas de risco físico no terreno.',
      scientificCitationPtBr:
        'CONAMA 420/2009 (Gerenciamento de Áreas Contaminadas) e modelo analítico Domenico 3D.',
    }),
    makeNode({
      index: 6,
      id: 'auto-node-receptors',
      titlePtBr: 'Receptores & Licenciamento',
      subtitlePtBr:
        receptors[0]?.label ?? 'Comunidades, captações vizinhas e condicionantes de licença',
      metricBadgePtBr: `${receptors.length} receptor(es) · ${snapshot.conditions.length} cond.`,
      primaryStream: 'pfas_metals_runoff',
      linkedElementIds: receptors.map((e) => e.id),
      detailPtBr:
        'Protege comunidades, escolas, cursos d’água e poços vizinhos, vinculando medidas de controle às condicionantes LP/LI/LO e à Autodeclaração ISO 14021.',
      scientificCitationPtBr:
        'Lei Complementar 140/2011 (Licenciamento Ambiental) e ABNT NBR ISO 14021.',
    }),
  ]);

  const edges: readonly SystemicFlowEdge[] = Object.freeze([
    makeEdge({
      id: 'auto-edge-1-2',
      fromNodeIndex: 1,
      toNodeIndex: 2,
      streamKind: 'electricity',
      labelPtBr: 'Energia e operação -> processos e fontes',
      flowMagnitudePtBr: `${structures.length} ativo(s)`,
    }),
    makeEdge({
      id: 'auto-edge-1-3',
      fromNodeIndex: 1,
      toNodeIndex: 3,
      streamKind: 'water_cooling',
      labelPtBr: 'Demanda hídrica e drenagem superficial',
      flowMagnitudePtBr: `${waters.length} corpo(s)`,
    }),
    makeEdge({
      id: 'auto-edge-2-6',
      fromNodeIndex: 2,
      toNodeIndex: 6,
      streamKind: 'gases_plume',
      labelPtBr: 'Dispersão atmosférica / ruído -> receptores',
      flowMagnitudePtBr: `${totalGhgTon} t CO₂e`,
    }),
    makeEdge({
      id: 'auto-edge-3-4',
      fromNodeIndex: 3,
      toNodeIndex: 4,
      streamKind: 'water_cooling',
      labelPtBr: 'Infiltração e controle piezométrico',
      flowMagnitudePtBr: `${wellsAndSensors.length} ponto(s)`,
    }),
    makeEdge({
      id: 'auto-edge-4-5',
      fromNodeIndex: 4,
      toNodeIndex: 5,
      streamKind: 'pfas_metals_runoff',
      labelPtBr: 'Detecção analítica de plumas e solutos',
      flowMagnitudePtBr: `${snapshot.observations.length} amostra(s)`,
    }),
    makeEdge({
      id: 'auto-edge-5-6',
      fromNodeIndex: 5,
      toNodeIndex: 6,
      streamKind: 'pfas_metals_runoff',
      labelPtBr: 'Rota de exposição -> barreira e receptor',
      flowMagnitudePtBr: `${receptors.length} receptor(es)`,
    }),
  ]);

  const depthSummary =
    strata.length > 0
      ? `${strata.length} camada(s) mapeada(s) · EPSG:${snapshot.crsEpsg}`
      : `Perfil subsuperficial padrão · EPSG:${snapshot.crsEpsg}`;

  return Object.freeze({
    projectId: snapshot.projectId,
    titlePtBr: snapshot.title,
    mode: 'auto_snapshot_grouped',
    caseId,
    nodes,
    edges,
    subsurfaceBand: Object.freeze({
      titlePtBr: 'Camada Subsuperficial · Solo, Estratos e Aquífero Local',
      summaryPtBr:
        strata[0]?.label ??
        'Integração automática de estratos de solo, poços de monitoramento e plumas registradas no snapshot 3D.',
      depthRangePtBr: depthSummary,
      riskStatusPtBr:
        plumes.length > 0
          ? `${plumes.length} zona(s) de atenção ativa(s) em monitoramento`
          : 'Sem pluma ativa declarada no subsolo',
      monitoredWellCount: wells.length,
      plumeCount: plumes.length,
    }),
    streamLegend: SYSTEMIC_STREAM_LEGEND,
    summaryPtBr: `Diagrama sistêmico gerado automaticamente a partir de ${snapshot.elements.length} elemento(s) 3D e ${snapshot.observations.length} observação(ões) analítica(s).`,
  });
}

function inferCaseIdFromSnapshot(snapshot: TwinProjectSnapshot): ShowcaseCaseId | null {
  const match = SHOWCASE_CASES_CATALOG.find(
    (entry) => entry.snapshot.projectId === snapshot.projectId,
  );
  return match !== undefined ? match.caseId : null;
}

export function buildSystemicFlowGraphFromSnapshot(
  snapshot: TwinProjectSnapshot,
  optionalCaseId?: ShowcaseCaseId,
): SystemicFlowGraph {
  const effectiveCaseId = optionalCaseId ?? inferCaseIdFromSnapshot(snapshot);

  if (effectiveCaseId === 'datacenter_ia') {
    return buildCuratedDatacenterGraph(snapshot);
  }
  if (effectiveCaseId === 'saneamento_eta_ete') {
    return buildCuratedSaneamentoGraph(snapshot);
  }
  return buildAutomaticGroupedGraph(snapshot, effectiveCaseId);
}
