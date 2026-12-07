// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-014).

import type {
  AnalyticalObservation,
  GhgActivityInput,
  KnownVerticalDomainId,
  LcaStageInput,
  LicenseConditionItem,
  LicensePhase,
  RegulatoryMatrix,
  TwinElement,
  TwinElementFamily,
  TwinProjectSnapshot,
  VerticalDomainId,
} from '../contracts/types.ts';

export type SceneComplexity = 'compact' | 'standard' | 'dense';

export interface GenerateSitePlanParams {
  readonly seed: number;
  readonly vertical: VerticalDomainId;
  readonly complexity?: SceneComplexity;
  readonly generatedAtIso?: string;
}

export interface HighLodSummary {
  readonly industrialBuildingsCount: number;
  readonly industrialWellheadsCount: number;
  readonly nonOverlappingVerified: boolean;
}

export interface GeneratedSitePlanResult {
  readonly snapshot: TwinProjectSnapshot;
  readonly seed: number;
  readonly highLodSummary: HighLodSummary;
}

export interface DeterministicPrng {
  nextFloat(): number;
  nextInt(minInclusive: number, maxInclusive: number): number;
  nextRange(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
}

export interface BoundingBox2D {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

export const SUPPORTED_VERTICALS: readonly VerticalDomainId[] = [
  'contaminated_sites',
  'geotech_dams',
  'agro_carbon_mrv',
  'mining_aggregates',
  'occupational_ohs',
  'atmospheric_emissions',
] as const;

export const DEFAULT_BUILDING_MIN_CLEARANCE_M = 4.0;
export const DEFAULT_GENERATED_AT_ISO = '2026-01-15T12:00:00.000Z';

const SURFACE_ELEMENT_MIN_CLEARANCE_M = 2.0;
const PLACEMENT_SAFETY_EPSILON_M = 0.05;
const MAX_RANDOM_PLACEMENT_ATTEMPTS = 120;
const MS_PER_DAY = 86_400_000;

const GUT_SCORES = [1, 2, 3, 4, 5] as const;
type GutScore = (typeof GUT_SCORES)[number];

const ROOF_STYLES = [
  'pitched_steel',
  'sawtooth_clerestory',
  'monitor_ridge',
] as const;

const FACADE_CLADDINGS = [
  'corrugated_steel_panel',
  'precast_concrete_industrial',
] as const;

const SURFACE_FAMILIES: ReadonlySet<TwinElementFamily> = new Set<TwinElementFamily>([
  'engineered_structure',
  'monitoring_well',
  'emission_source',
  'iot_sensor',
  'sensitive_receptor',
  'water_body',
]);

interface ComplexityBudget {
  readonly halfExtentM: number;
  readonly buildingsCount: number;
  readonly wellsCount: number;
  readonly strataCount: number;
  readonly plumesCount: number;
  readonly emissionSourcesCount: number;
  readonly iotSensorsCount: number;
  readonly receptorsCount: number;
  readonly conditionsCount: number;
  readonly ghgInputsCount: number;
  readonly lcaStagesCount: number;
  readonly scaleMultiplier: number;
}

const COMPLEXITY_BUDGETS: Readonly<Record<SceneComplexity, ComplexityBudget>> = {
  compact: {
    halfExtentM: 58,
    buildingsCount: 2,
    wellsCount: 4,
    strataCount: 2,
    plumesCount: 1,
    emissionSourcesCount: 1,
    iotSensorsCount: 2,
    receptorsCount: 1,
    conditionsCount: 3,
    ghgInputsCount: 3,
    lcaStagesCount: 3,
    scaleMultiplier: 0.7,
  },
  standard: {
    halfExtentM: 78,
    buildingsCount: 4,
    wellsCount: 6,
    strataCount: 3,
    plumesCount: 1,
    emissionSourcesCount: 2,
    iotSensorsCount: 4,
    receptorsCount: 2,
    conditionsCount: 6,
    ghgInputsCount: 5,
    lcaStagesCount: 4,
    scaleMultiplier: 1.0,
  },
  dense: {
    halfExtentM: 108,
    buildingsCount: 7,
    wellsCount: 10,
    strataCount: 3,
    plumesCount: 2,
    emissionSourcesCount: 3,
    iotSensorsCount: 6,
    receptorsCount: 3,
    conditionsCount: 9,
    ghgInputsCount: 7,
    lcaStagesCount: 5,
    scaleMultiplier: 1.45,
  },
};

interface SubstanceProfile {
  readonly key: string;
  readonly groundwaterPeakUgL: number;
  readonly groundwaterBackgroundUgL: number;
  readonly groundwaterNonDetectUgL: number;
  readonly soilPeakMgKg: number;
  readonly soilBackgroundMgKg: number;
}

interface ConditionTemplate {
  readonly phase: LicensePhase;
  readonly description: string;
  readonly baseGravity: GutScore;
  readonly baseUrgency: GutScore;
  readonly baseTendency: GutScore;
}

interface GhgTemplate {
  readonly scope: 1 | 2 | 3;
  readonly category: string;
  readonly unit: string;
  readonly baseQuantity: number;
  readonly emissionFactorKgCo2ePerUnit: number;
}

interface LcaTemplate {
  readonly stageName: string;
  readonly baseMassKg: number;
  readonly gwpKgCo2ePerKg: number;
  readonly waterLitersPerKg: number;
  readonly energyMjPerKg: number;
}

interface BuildingTemplate {
  readonly label: string;
  readonly archetype: string;
  readonly minWidthM: number;
  readonly maxWidthM: number;
  readonly minDepthM: number;
  readonly maxDepthM: number;
  readonly minHeightM: number;
  readonly maxHeightM: number;
}

interface VerticalProfile {
  readonly shortCode: string;
  readonly titlePrefix: string;
  readonly crsEpsg: number;
  readonly partitionPrefix: string;
  readonly soilMatrix: RegulatoryMatrix;
  readonly wellCodePrefix: string;
  readonly plumeLabel: string;
  readonly waterBodyLabel: string;
  readonly buildings: readonly BuildingTemplate[];
  readonly emissionLabels: readonly string[];
  readonly sensorLabels: readonly string[];
  readonly receptorLabels: readonly string[];
  readonly substances: readonly SubstanceProfile[];
  readonly conditions: readonly ConditionTemplate[];
  readonly ghgTemplates: readonly GhgTemplate[];
  readonly lcaTemplates: readonly LcaTemplate[];
}

const VERTICAL_PROFILES: Readonly<Record<KnownVerticalDomainId, VerticalProfile>> = {
  contaminated_sites: {
    shortCode: 'gac',
    titlePrefix: 'Complexo Industrial GAC',
    crsEpsg: 31983,
    partitionPrefix: 'part-gac',
    soilMatrix: 'soil_industrial',
    wellCodePrefix: 'PM',
    plumeLabel: 'Pluma Dissolvida de BTEX e Organoclorados',
    waterBodyLabel: 'Córrego Receptor de Drenagem',
    buildings: [
      {
        label: 'Galpão de Processos Químicos',
        archetype: 'process_hall',
        minWidthM: 16,
        maxWidthM: 26,
        minDepthM: 12,
        maxDepthM: 18,
        minHeightM: 7.5,
        maxHeightM: 12.0,
      },
      {
        label: 'Central de Remediação SVE/MPE',
        archetype: 'remediation_plant',
        minWidthM: 10,
        maxWidthM: 16,
        minDepthM: 8,
        maxDepthM: 14,
        minHeightM: 5.5,
        maxHeightM: 8.5,
      },
      {
        label: 'Armazém de Solventes e Insumos',
        archetype: 'warehouse',
        minWidthM: 14,
        maxWidthM: 22,
        minDepthM: 10,
        maxDepthM: 16,
        minHeightM: 6.5,
        maxHeightM: 10.5,
      },
      {
        label: 'Estação de Tratamento de Efluentes (ETE)',
        archetype: 'treatment_station',
        minWidthM: 12,
        maxWidthM: 18,
        minDepthM: 10,
        maxDepthM: 15,
        minHeightM: 5.5,
        maxHeightM: 8.0,
      },
      {
        label: 'Laboratório de Triagem Analítica GAC',
        archetype: 'laboratory',
        minWidthM: 10,
        maxWidthM: 15,
        minDepthM: 8,
        maxDepthM: 12,
        minHeightM: 5.0,
        maxHeightM: 7.5,
      },
      {
        label: 'Oficina de Manutenção Industrial',
        archetype: 'maintenance_shop',
        minWidthM: 12,
        maxWidthM: 20,
        minDepthM: 9,
        maxDepthM: 14,
        minHeightM: 6.0,
        maxHeightM: 9.5,
      },
      {
        label: 'Centro de Utilidades e Compressores',
        archetype: 'utility_station',
        minWidthM: 10,
        maxWidthM: 16,
        minDepthM: 8,
        maxDepthM: 12,
        minHeightM: 5.5,
        maxHeightM: 8.5,
      },
    ],
    emissionLabels: [
      'Chaminé do Sistema SVE com Carvão Ativado',
      'Torre de Air Stripping de Efluentes',
      'Respiro Controlado da Bacia de Solventes',
    ],
    sensorLabels: [
      'Transdutor Contínuo de Nível Freático',
      'Sensor PID de Vapores no Solo',
      'Sonda Multiparamétrica ORP/pH/Condutividade',
      'Monitor Piezométrico Telemetrado',
      'Coletor Passivo de Fluxo de Vapores',
      'Estação Pluviométrica Local de Recarga',
    ],
    receptorLabels: [
      'Condomínio Residencial Lindeiro',
      'Escola Municipal a Jusante',
      'Poço Comunitário de Abastecimento',
    ],
    substances: [
      {
        key: 'benzene',
        groundwaterPeakUgL: 42.0,
        groundwaterBackgroundUgL: 1.8,
        groundwaterNonDetectUgL: 0.25,
        soilPeakMgKg: 0.65,
        soilBackgroundMgKg: 0.04,
      },
      {
        key: 'tce',
        groundwaterPeakUgL: 85.0,
        groundwaterBackgroundUgL: 4.5,
        groundwaterNonDetectUgL: 0.5,
        soilPeakMgKg: 1.4,
        soilBackgroundMgKg: 0.08,
      },
      {
        key: 'toluene',
        groundwaterPeakUgL: 520.0,
        groundwaterBackgroundUgL: 28.0,
        groundwaterNonDetectUgL: 1.0,
        soilPeakMgKg: 48.0,
        soilBackgroundMgKg: 2.5,
      },
    ],
    conditions: [
      {
        phase: 'LP',
        description: 'Protocolar Avaliação Preliminar e Investigação Confirmatória GAC conforme CONAMA 420',
        baseGravity: 4,
        baseUrgency: 4,
        baseTendency: 3,
      },
      {
        phase: 'LI',
        description: 'Implantar sistema de extração multifásica (MPE) com retenção de vapores em carvão ativado',
        baseGravity: 5,
        baseUrgency: 4,
        baseTendency: 4,
      },
      {
        phase: 'LO',
        description: 'Executar campanha semestral de monitoramento hidrogeológico em toda a malha de poços PM',
        baseGravity: 4,
        baseUrgency: 3,
        baseTendency: 3,
      },
      {
        phase: 'LP',
        description: 'Atualizar modelo conceitual hidrogeológico e delimitação da pluma dissolvida em 3D',
        baseGravity: 3,
        baseUrgency: 3,
        baseTendency: 2,
      },
      {
        phase: 'LI',
        description: 'Comprovar destinação de solo contaminado Classe I mediante MTR e manifesto ambiental',
        baseGravity: 5,
        baseUrgency: 5,
        baseTendency: 4,
      },
      {
        phase: 'LO',
        description: 'Revisar Autodeclaração ISO 14021 de conformidade ambiental com evidências auditáveis',
        baseGravity: 3,
        baseUrgency: 2,
        baseTendency: 2,
      },
      {
        phase: 'LP',
        description: 'Realizar avaliação de risco à saúde humana para cenários de intrusão de vapores',
        baseGravity: 4,
        baseUrgency: 3,
        baseTendency: 3,
      },
      {
        phase: 'LI',
        description: 'Instalar contenção secundária impermeabilizada sob tanques de reagentes oxidantes',
        baseGravity: 4,
        baseUrgency: 4,
        baseTendency: 3,
      },
      {
        phase: 'LO',
        description: 'Apresentar balanço de massa removida e tendência estatística Mann-Kendall da pluma',
        baseGravity: 3,
        baseUrgency: 3,
        baseTendency: 2,
      },
    ],
    ghgTemplates: [
      {
        scope: 1,
        category: 'Combustão estacionária — geradores diesel MPE/SVE (ISO 14064-1)',
        unit: 'L',
        baseQuantity: 14500,
        emissionFactorKgCo2ePerUnit: 2.68,
      },
      {
        scope: 2,
        category: 'Energia elétrica adquirida — sopradores e bombas de remediação (SIN)',
        unit: 'kWh',
        baseQuantity: 185000,
        emissionFactorKgCo2ePerUnit: 0.075,
      },
      {
        scope: 3,
        category: 'Transporte rodoviário de solo Classe I e carvão ativado exaurido',
        unit: 't.km',
        baseQuantity: 42000,
        emissionFactorKgCo2ePerUnit: 0.092,
      },
      {
        scope: 1,
        category: 'Frota operacional de amostragem hidrogeológica (diesel S10)',
        unit: 'L',
        baseQuantity: 4200,
        emissionFactorKgCo2ePerUnit: 2.68,
      },
      {
        scope: 3,
        category: 'Produção a montante de carvão ativado granular e reagentes oxidantes',
        unit: 'kg',
        baseQuantity: 9800,
        emissionFactorKgCo2ePerUnit: 4.15,
      },
      {
        scope: 2,
        category: 'Energia elétrica — laboratório de triagem e telemetria contínua',
        unit: 'kWh',
        baseQuantity: 36000,
        emissionFactorKgCo2ePerUnit: 0.075,
      },
      {
        scope: 3,
        category: 'Deslocamento técnico de equipes de campo e auditoria GAC',
        unit: 'km',
        baseQuantity: 18500,
        emissionFactorKgCo2ePerUnit: 0.175,
      },
    ],
    lcaTemplates: [
      {
        stageName: 'Produção e Transporte de Carvão Ativado',
        baseMassKg: 9500,
        gwpKgCo2ePerKg: 4.2,
        waterLitersPerKg: 38.0,
        energyMjPerKg: 54.0,
      },
      {
        stageName: 'Operação de Bombeamento e Tratamento (Pump & Treat)',
        baseMassKg: 48000,
        gwpKgCo2ePerKg: 0.42,
        waterLitersPerKg: 12.5,
        energyMjPerKg: 7.4,
      },
      {
        stageName: 'Escavação e Destinação Térmica Ex-Situ',
        baseMassKg: 32000,
        gwpKgCo2ePerKg: 1.35,
        waterLitersPerKg: 6.2,
        energyMjPerKg: 18.5,
      },
      {
        stageName: 'Monitoramento Analítico Laboratorial',
        baseMassKg: 2800,
        gwpKgCo2ePerKg: 2.8,
        waterLitersPerKg: 44.0,
        energyMjPerKg: 32.0,
      },
      {
        stageName: 'Desmobilização e Recomposição Superficial',
        baseMassKg: 18500,
        gwpKgCo2ePerKg: 0.28,
        waterLitersPerKg: 4.5,
        energyMjPerKg: 4.2,
      },
    ],
  },

  geotech_dams: {
    shortCode: 'geo',
    titlePrefix: 'Estrutura Geotécnica e Barragem',
    crsEpsg: 31983,
    partitionPrefix: 'part-geo',
    soilMatrix: 'soil_industrial',
    wellCodePrefix: 'PZ',
    plumeLabel: 'Zona de Saturação e Percolação de Dreno',
    waterBodyLabel: 'Reservatório e Bacia de Decantação',
    buildings: [
      {
        label: 'Casa de Bombas de Recirculação Hídrica',
        archetype: 'pump_house',
        minWidthM: 12,
        maxWidthM: 20,
        minDepthM: 9,
        maxDepthM: 15,
        minHeightM: 6.0,
        maxHeightM: 10.0,
      },
      {
        label: 'Central de Telemetria Geotécnica PAEBM',
        archetype: 'control_center',
        minWidthM: 10,
        maxWidthM: 16,
        minDepthM: 8,
        maxDepthM: 13,
        minHeightM: 5.5,
        maxHeightM: 8.5,
      },
      {
        label: 'Galpão de Filtragem a Seco de Rejeitos',
        archetype: 'process_hall',
        minWidthM: 18,
        maxWidthM: 28,
        minDepthM: 12,
        maxDepthM: 18,
        minHeightM: 9.0,
        maxHeightM: 14.0,
      },
      {
        label: 'Subestação Elétrica da Barragem',
        archetype: 'substation',
        minWidthM: 10,
        maxWidthM: 16,
        minDepthM: 8,
        maxDepthM: 12,
        minHeightM: 5.5,
        maxHeightM: 8.0,
      },
      {
        label: 'Oficina de Instrumentação e Sondagem',
        archetype: 'maintenance_shop',
        minWidthM: 12,
        maxWidthM: 18,
        minDepthM: 9,
        maxDepthM: 14,
        minHeightM: 6.0,
        maxHeightM: 9.0,
      },
      {
        label: 'Abrigo de Controle de Drenagem Interna',
        archetype: 'utility_station',
        minWidthM: 8,
        maxWidthM: 14,
        minDepthM: 8,
        maxDepthM: 12,
        minHeightM: 5.0,
        maxHeightM: 7.5,
      },
      {
        label: 'Armazém de Geotêxteis e Floculantes',
        archetype: 'warehouse',
        minWidthM: 14,
        maxWidthM: 22,
        minDepthM: 10,
        maxDepthM: 16,
        minHeightM: 6.5,
        maxHeightM: 10.0,
      },
    ],
    emissionLabels: [
      'Grupo Gerador de Emergência PAEBM',
      'Planta de Desaguamento e Manuseio de Rejeito Filtrado',
      'Pilha de Rejeito Seco Compactado (Fugitivas)',
    ],
    sensorLabels: [
      'Piezômetro de Corda Vibrante Automatizado',
      'Inclinômetro Geotécnico de Talude',
      'Radar Interferométrico de Deslocamento',
      'Medidor de Vazão de Dreno de Fundo',
      'Estação Sismográfica de Fundações',
      'Marco Topográfico GNSS Contínuo',
    ],
    receptorLabels: [
      'Comunidade ZAS a Jusante',
      'Rodovia Vicinal do Vale',
      'Captação Rural de Água Superficial',
    ],
    substances: [
      {
        key: 'iron',
        groundwaterPeakUgL: 1650.0,
        groundwaterBackgroundUgL: 180.0,
        groundwaterNonDetectUgL: 15.0,
        soilPeakMgKg: 28000.0,
        soilBackgroundMgKg: 8200.0,
      },
      {
        key: 'manganese',
        groundwaterPeakUgL: 620.0,
        groundwaterBackgroundUgL: 65.0,
        groundwaterNonDetectUgL: 5.0,
        soilPeakMgKg: 1450.0,
        soilBackgroundMgKg: 320.0,
      },
      {
        key: 'arsenic',
        groundwaterPeakUgL: 22.0,
        groundwaterBackgroundUgL: 2.5,
        groundwaterNonDetectUgL: 0.4,
        soilPeakMgKg: 62.0,
        soilBackgroundMgKg: 6.5,
      },
    ],
    conditions: [
      {
        phase: 'LP',
        description: 'Aprovar estudo de ruptura hipotética (Dam Break) e mapa atualizado da Zona de Autossalvamento',
        baseGravity: 5,
        baseUrgency: 4,
        baseTendency: 4,
      },
      {
        phase: 'LI',
        description: 'Comissionar rede redundante de piezômetros de corda vibrante e radar de talude',
        baseGravity: 5,
        baseUrgency: 5,
        baseTendency: 4,
      },
      {
        phase: 'LO',
        description: 'Emitir Declaração de Condição de Estabilidade (DCE) e relatório quinzenal de poropressão',
        baseGravity: 5,
        baseUrgency: 4,
        baseTendency: 3,
      },
      {
        phase: 'LP',
        description: 'Validar capacidade hidráulica do vertedouro para cheia decamilenar (PMP)',
        baseGravity: 5,
        baseUrgency: 3,
        baseTendency: 3,
      },
      {
        phase: 'LI',
        description: 'Executar instrumentação e filtro drenante no pé do maciço de contenção',
        baseGravity: 4,
        baseUrgency: 4,
        baseTendency: 3,
      },
      {
        phase: 'LO',
        description: 'Realizar simulado integrado PAEBM com defesa civil e teste de sirenes na ZAS',
        baseGravity: 5,
        baseUrgency: 3,
        baseTendency: 3,
      },
      {
        phase: 'LP',
        description: 'Protocolar plano de descaracterização e empilhamento drenado a seco',
        baseGravity: 4,
        baseUrgency: 3,
        baseTendency: 2,
      },
      {
        phase: 'LI',
        description: 'Implementar bacia de contenção secundária para recirculação de água clarificada',
        baseGravity: 4,
        baseUrgency: 4,
        baseTendency: 3,
      },
      {
        phase: 'LO',
        description: 'Monitorar turbidez, ferro e manganês dissolvidos no curso receptor a jusante',
        baseGravity: 4,
        baseUrgency: 3,
        baseTendency: 3,
      },
    ],
    ghgTemplates: [
      {
        scope: 1,
        category: 'Frota de compactação e transporte interno de rejeito filtrado (diesel)',
        unit: 'L',
        baseQuantity: 28000,
        emissionFactorKgCo2ePerUnit: 2.68,
      },
      {
        scope: 2,
        category: 'Energia elétrica — filtros-prensa e bombeamento de recirculação (SIN)',
        unit: 'kWh',
        baseQuantity: 420000,
        emissionFactorKgCo2ePerUnit: 0.075,
      },
      {
        scope: 3,
        category: 'Fornecimento de reagentes floculantes e geotêxteis de drenagem',
        unit: 'kg',
        baseQuantity: 16000,
        emissionFactorKgCo2ePerUnit: 2.35,
      },
      {
        scope: 1,
        category: 'Testes periódicos dos grupos geradores PAEBM',
        unit: 'L',
        baseQuantity: 3600,
        emissionFactorKgCo2ePerUnit: 2.68,
      },
      {
        scope: 3,
        category: 'Concreto e aço para reforço de estruturas de vertedouro e canais',
        unit: 'kg',
        baseQuantity: 24000,
        emissionFactorKgCo2ePerUnit: 0.48,
      },
      {
        scope: 2,
        category: 'Energia elétrica — sala de monitoramento geotécnico 24/7',
        unit: 'kWh',
        baseQuantity: 54000,
        emissionFactorKgCo2ePerUnit: 0.075,
      },
      {
        scope: 3,
        category: 'Logística de inspeções independentes e sondagens SPT/CPT',
        unit: 'km',
        baseQuantity: 22000,
        emissionFactorKgCo2ePerUnit: 0.185,
      },
    ],
    lcaTemplates: [
      {
        stageName: 'Espessamento e Filtragem a Seco de Rejeitos',
        baseMassKg: 95000,
        gwpKgCo2ePerKg: 0.24,
        waterLitersPerKg: 14.0,
        energyMjPerKg: 4.8,
      },
      {
        stageName: 'Transporte e Compactação em Pilha Drenada',
        baseMassKg: 92000,
        gwpKgCo2ePerKg: 0.36,
        waterLitersPerKg: 3.2,
        energyMjPerKg: 5.6,
      },
      {
        stageName: 'Bombeamento de Recirculação Hídrica',
        baseMassKg: 64000,
        gwpKgCo2ePerKg: 0.15,
        waterLitersPerKg: 8.5,
        energyMjPerKg: 3.1,
      },
      {
        stageName: 'Instrumentação e Telemetria Geotécnica',
        baseMassKg: 4200,
        gwpKgCo2ePerKg: 3.4,
        waterLitersPerKg: 26.0,
        energyMjPerKg: 42.0,
      },
      {
        stageName: 'Reconformação Topográfica e Revegetação',
        baseMassKg: 38000,
        gwpKgCo2ePerKg: 0.19,
        waterLitersPerKg: 9.0,
        energyMjPerKg: 2.9,
      },
    ],
  },

  agro_carbon_mrv: {
    shortCode: 'agro',
    titlePrefix: 'Unidade Agroindustrial MRV',
    crsEpsg: 31982,
    partitionPrefix: 'part-agro',
    soilMatrix: 'soil_agricultural',
    wellCodePrefix: 'PA',
    plumeLabel: 'Zona de Lixiviação de Nutrientes no Perfil',
    waterBodyLabel: 'Açude de Regulação Hídrica',
    buildings: [
      {
        label: 'Armazém Graneleiro Industrial',
        archetype: 'warehouse',
        minWidthM: 18,
        maxWidthM: 28,
        minDepthM: 12,
        maxDepthM: 18,
        minHeightM: 8.0,
        maxHeightM: 13.0,
      },
      {
        label: 'Galpão de Bioinsumos e Compostagem',
        archetype: 'process_hall',
        minWidthM: 14,
        maxWidthM: 22,
        minDepthM: 10,
        maxDepthM: 16,
        minHeightM: 6.5,
        maxHeightM: 10.0,
      },
      {
        label: 'Central de Secagem com Biomassa',
        archetype: 'utility_station',
        minWidthM: 12,
        maxWidthM: 18,
        minDepthM: 10,
        maxDepthM: 14,
        minHeightM: 7.5,
        maxHeightM: 12.0,
      },
      {
        label: 'Laboratório de Carbono Orgânico do Solo (MRV)',
        archetype: 'laboratory',
        minWidthM: 10,
        maxWidthM: 15,
        minDepthM: 8,
        maxDepthM: 12,
        minHeightM: 5.0,
        maxHeightM: 7.5,
      },
      {
        label: 'Oficina de Maquinário de Precisão',
        archetype: 'maintenance_shop',
        minWidthM: 14,
        maxWidthM: 20,
        minDepthM: 10,
        maxDepthM: 15,
        minHeightM: 6.5,
        maxHeightM: 9.5,
      },
      {
        label: 'Estação de Irrigação e Fertirrigação',
        archetype: 'pump_house',
        minWidthM: 10,
        maxWidthM: 15,
        minDepthM: 8,
        maxDepthM: 12,
        minHeightM: 5.5,
        maxHeightM: 8.0,
      },
      {
        label: 'Unidade de Beneficiamento de Sementes',
        archetype: 'process_hall',
        minWidthM: 14,
        maxWidthM: 22,
        minDepthM: 10,
        maxDepthM: 16,
        minHeightM: 7.0,
        maxHeightM: 11.0,
      },
    ],
    emissionLabels: [
      'Fornalha de Biomassa do Secador de Grãos',
      'Pátio Coberto de Compostagem Aeróbica',
      'Central de Abastecimento de Diesel Agrícola',
    ],
    sensorLabels: [
      'Torre Eddy Covariance de Fluxo CO2/H2O',
      'Sonda FDR de Umidade e Temperatura do Solo',
      'Estação Agrometeorológica Automática',
      'Lisímetro de Drenagem para Nitrato',
      'Espectrômetro Portátil NIR de Carbono no Solo',
      'Pluviômetro Telemetrado de Talhão',
    ],
    receptorLabels: [
      'Área de Preservação Permanente (APP)',
      'Nascente Protegida da Microbacia',
      'Propriedade Agroecológica Lindeira',
    ],
    substances: [
      {
        key: 'nitrate',
        groundwaterPeakUgL: 14500.0,
        groundwaterBackgroundUgL: 2400.0,
        groundwaterNonDetectUgL: 180.0,
        soilPeakMgKg: 85.0,
        soilBackgroundMgKg: 14.0,
      },
      {
        key: 'copper',
        groundwaterPeakUgL: 420.0,
        groundwaterBackgroundUgL: 45.0,
        groundwaterNonDetectUgL: 4.0,
        soilPeakMgKg: 195.0,
        soilBackgroundMgKg: 35.0,
      },
      {
        key: 'zinc',
        groundwaterPeakUgL: 980.0,
        groundwaterBackgroundUgL: 110.0,
        groundwaterNonDetectUgL: 10.0,
        soilPeakMgKg: 380.0,
        soilBackgroundMgKg: 65.0,
      },
    ],
    conditions: [
      {
        phase: 'LP',
        description: 'Validar delimitação do CAR, Reserva Legal e faixa de APP na microbacia',
        baseGravity: 4,
        baseUrgency: 3,
        baseTendency: 2,
      },
      {
        phase: 'LI',
        description: 'Implantar pátio impermeabilizado de compostagem com drenagem de percolado',
        baseGravity: 4,
        baseUrgency: 4,
        baseTendency: 3,
      },
      {
        phase: 'LO',
        description: 'Conduzir inventário anual MRV de estoque de carbono orgânico do solo (0-30 cm e 30-100 cm)',
        baseGravity: 4,
        baseUrgency: 3,
        baseTendency: 3,
      },
      {
        phase: 'LP',
        description: 'Apresentar outorga de captação hídrica e balanço de fertirrigação sustentável',
        baseGravity: 4,
        baseUrgency: 3,
        baseTendency: 3,
      },
      {
        phase: 'LI',
        description: 'Instalar bacia de contenção e separador água-óleo na oficina de maquinário agrícola',
        baseGravity: 4,
        baseUrgency: 4,
        baseTendency: 3,
      },
      {
        phase: 'LO',
        description: 'Publicar Autodeclaração ISO 14021 de intensidade de carbono por tonelada de grão',
        baseGravity: 3,
        baseUrgency: 2,
        baseTendency: 2,
      },
      {
        phase: 'LP',
        description: 'Estabelecer linha de base estratificada de solo e biodiversidade nos talhões MRV',
        baseGravity: 3,
        baseUrgency: 3,
        baseTendency: 2,
      },
      {
        phase: 'LI',
        description: 'Adequar depósito de defensivos e logística reversa de embalagens vazias',
        baseGravity: 5,
        baseUrgency: 4,
        baseTendency: 3,
      },
      {
        phase: 'LO',
        description: 'Monitorar nitrato e metais traço nos poços PA a jusante das áreas fertirrigadas',
        baseGravity: 4,
        baseUrgency: 3,
        baseTendency: 3,
      },
    ],
    ghgTemplates: [
      {
        scope: 1,
        category: 'Tratores e colheitadeiras em plantio direto (diesel B14)',
        unit: 'L',
        baseQuantity: 34000,
        emissionFactorKgCo2ePerUnit: 2.34,
      },
      {
        scope: 2,
        category: 'Energia elétrica — secagem, aeração de silos e bombeamento (SIN)',
        unit: 'kWh',
        baseQuantity: 210000,
        emissionFactorKgCo2ePerUnit: 0.075,
      },
      {
        scope: 3,
        category: 'Produção a montante de fertilizantes nitrogenados e fosfatados',
        unit: 'kg',
        baseQuantity: 28000,
        emissionFactorKgCo2ePerUnit: 3.1,
      },
      {
        scope: 1,
        category: 'Emissões biogênicas manejadas de N2O e CH4 em compostagem',
        unit: 'kg',
        baseQuantity: 11500,
        emissionFactorKgCo2ePerUnit: 0.42,
      },
      {
        scope: 3,
        category: 'Escoamento rodoviário regional de grãos até terminal ferroviário',
        unit: 't.km',
        baseQuantity: 85000,
        emissionFactorKgCo2ePerUnit: 0.092,
      },
      {
        scope: 2,
        category: 'Energia elétrica — laboratório de solos MRV e telemetria',
        unit: 'kWh',
        baseQuantity: 29000,
        emissionFactorKgCo2ePerUnit: 0.075,
      },
      {
        scope: 3,
        category: 'Calagem agrícola e transporte de calcário dolomítico',
        unit: 'kg',
        baseQuantity: 42000,
        emissionFactorKgCo2ePerUnit: 0.44,
      },
    ],
    lcaTemplates: [
      {
        stageName: 'Preparo Conservacionista e Plantio Direto',
        baseMassKg: 62000,
        gwpKgCo2ePerKg: 0.32,
        waterLitersPerKg: 18.0,
        energyMjPerKg: 4.5,
      },
      {
        stageName: 'Produção e Aplicação de Bioinsumos',
        baseMassKg: 24000,
        gwpKgCo2ePerKg: 0.58,
        waterLitersPerKg: 28.0,
        energyMjPerKg: 7.8,
      },
      {
        stageName: 'Colheita Mecanizada e Transporte Interno',
        baseMassKg: 88000,
        gwpKgCo2ePerKg: 0.21,
        waterLitersPerKg: 3.5,
        energyMjPerKg: 3.4,
      },
      {
        stageName: 'Secagem com Biomassa e Armazenagem em Silos',
        baseMassKg: 85000,
        gwpKgCo2ePerKg: 0.18,
        waterLitersPerKg: 5.2,
        energyMjPerKg: 4.1,
      },
      {
        stageName: 'Escoamento Logístico Regional',
        baseMassKg: 84000,
        gwpKgCo2ePerKg: 0.27,
        waterLitersPerKg: 2.1,
        energyMjPerKg: 3.9,
      },
    ],
  },

  mining_aggregates: {
    shortCode: 'min',
    titlePrefix: 'Planta de Britagem e Agregados',
    crsEpsg: 31983,
    partitionPrefix: 'part-min',
    soilMatrix: 'soil_industrial',
    wellCodePrefix: 'PMN',
    plumeLabel: 'Pluma de Hidrocarbonetos de Pátio de Frota',
    waterBodyLabel: 'Caixa de Sedimentação e Canal de Drenagem',
    buildings: [
      {
        label: 'Edifício de Britagem Primária e Secundária',
        archetype: 'process_hall',
        minWidthM: 16,
        maxWidthM: 26,
        minDepthM: 12,
        maxDepthM: 18,
        minHeightM: 9.0,
        maxHeightM: 14.0,
      },
      {
        label: 'Galpão de Peneiramento Classificatório',
        archetype: 'process_hall',
        minWidthM: 14,
        maxWidthM: 22,
        minDepthM: 10,
        maxDepthM: 16,
        minHeightM: 8.0,
        maxHeightM: 12.5,
      },
      {
        label: 'Oficina de Frota Fora-de-Estrada',
        archetype: 'maintenance_shop',
        minWidthM: 14,
        maxWidthM: 22,
        minDepthM: 10,
        maxDepthM: 16,
        minHeightM: 7.0,
        maxHeightM: 11.0,
      },
      {
        label: 'Central de Abastecimento e Lubrificação',
        archetype: 'utility_station',
        minWidthM: 10,
        maxWidthM: 16,
        minDepthM: 8,
        maxDepthM: 12,
        minHeightM: 5.5,
        maxHeightM: 8.0,
      },
      {
        label: 'Casa de Controle e Balança Rodoviária',
        archetype: 'control_center',
        minWidthM: 10,
        maxWidthM: 15,
        minDepthM: 8,
        maxDepthM: 12,
        minHeightM: 5.0,
        maxHeightM: 7.5,
      },
      {
        label: 'Galpão de Estocagem de Finos Minerais',
        archetype: 'warehouse',
        minWidthM: 16,
        maxWidthM: 24,
        minDepthM: 10,
        maxDepthM: 16,
        minHeightM: 7.5,
        maxHeightM: 11.5,
      },
      {
        label: 'Subestação Principal de Britagem',
        archetype: 'substation',
        minWidthM: 10,
        maxWidthM: 16,
        minDepthM: 8,
        maxDepthM: 12,
        minHeightM: 5.5,
        maxHeightM: 8.5,
      },
    ],
    emissionLabels: [
      'Britador de Mandíbulas com Aspersão Nebulizada',
      'Peneira Vibratória Encapsulada de Finos',
      'Chaminé do Grupo Gerador Diesel de Lavra',
    ],
    sensorLabels: [
      'Monitor Contínuo de Material Particulado PM10',
      'Sismógrafo de Detonação Controlada',
      'Sonômetro Ambiental Perimetral Classe 1',
      'Sensor de Turbidez de Bacia de Sedimentação',
      'Medidor de Vazão de Rebaixamento de Cava',
      'Estação Meteorológica de Ventos Dominantes',
    ],
    receptorLabels: [
      'Bairro Periurbano do Entorno',
      'Rodovia Estadual de Acesso',
      'Unidade de Conservação Limítrofe',
    ],
    substances: [
      {
        key: 'tph',
        groundwaterPeakUgL: 840.0,
        groundwaterBackgroundUgL: 75.0,
        groundwaterNonDetectUgL: 10.0,
        soilPeakMgKg: 1250.0,
        soilBackgroundMgKg: 85.0,
      },
      {
        key: 'benzene',
        groundwaterPeakUgL: 18.0,
        groundwaterBackgroundUgL: 1.4,
        groundwaterNonDetectUgL: 0.25,
        soilPeakMgKg: 0.38,
        soilBackgroundMgKg: 0.03,
      },
      {
        key: 'lead',
        groundwaterPeakUgL: 28.0,
        groundwaterBackgroundUgL: 3.5,
        groundwaterNonDetectUgL: 0.5,
        soilPeakMgKg: 540.0,
        soilBackgroundMgKg: 48.0,
      },
    ],
    conditions: [
      {
        phase: 'LP',
        description: 'Aprovar Plano de Recuperação de Área Degradada (PRAD) com lavra sequencial',
        baseGravity: 4,
        baseUrgency: 3,
        baseTendency: 3,
      },
      {
        phase: 'LI',
        description: 'Instalar sistema de aspersão nebulizada nos britadores e correias transportadoras',
        baseGravity: 4,
        baseUrgency: 4,
        baseTendency: 3,
      },
      {
        phase: 'LO',
        description: 'Reportar monitoramento sismográfico de detonações e níveis de ruído perimetral (NBR 10151)',
        baseGravity: 4,
        baseUrgency: 4,
        baseTendency: 3,
      },
      {
        phase: 'LP',
        description: 'Apresentar estudo hidrogeológico de balanço de rebaixamento de cava',
        baseGravity: 4,
        baseUrgency: 3,
        baseTendency: 3,
      },
      {
        phase: 'LI',
        description: 'Construir caixa separadora água-óleo (CSAO) e bacia de sedimentação de finos',
        baseGravity: 5,
        baseUrgency: 4,
        baseTendency: 3,
      },
      {
        phase: 'LO',
        description: 'Monitorar PM10 e partículas totais em suspensão no perímetro da planta de britagem',
        baseGravity: 4,
        baseUrgency: 3,
        baseTendency: 3,
      },
      {
        phase: 'LP',
        description: 'Implantar cinturão verde acústico e barreira visual voltada ao bairro periurbano',
        baseGravity: 3,
        baseUrgency: 3,
        baseTendency: 2,
      },
      {
        phase: 'LI',
        description: 'Impermeabilizar pátio de manutenção e pista de abastecimento da frota pesada',
        baseGravity: 4,
        baseUrgency: 4,
        baseTendency: 3,
      },
      {
        phase: 'LO',
        description: 'Analisar hidrocarbonetos (TPH/BTEX) nos poços PMN próximos à oficina e CSAO',
        baseGravity: 4,
        baseUrgency: 3,
        baseTendency: 3,
      },
    ],
    ghgTemplates: [
      {
        scope: 1,
        category: 'Escavadeiras, carregadeiras e caminhões fora-de-estrada (diesel)',
        unit: 'L',
        baseQuantity: 46000,
        emissionFactorKgCo2ePerUnit: 2.68,
      },
      {
        scope: 2,
        category: 'Energia elétrica — britadores, peneiras e correias (SIN)',
        unit: 'kWh',
        baseQuantity: 360000,
        emissionFactorKgCo2ePerUnit: 0.075,
      },
      {
        scope: 3,
        category: 'Expedição rodoviária de brita e areia industrial',
        unit: 't.km',
        baseQuantity: 120000,
        emissionFactorKgCo2ePerUnit: 0.092,
      },
      {
        scope: 1,
        category: 'Desmonte controlado de rocha com explosivos emulsão/ANFO',
        unit: 'kg',
        baseQuantity: 18500,
        emissionFactorKgCo2ePerUnit: 0.19,
      },
      {
        scope: 3,
        category: 'Reposição de revestimentos de aço manganês e peças de desgaste',
        unit: 'kg',
        baseQuantity: 8400,
        emissionFactorKgCo2ePerUnit: 2.15,
      },
      {
        scope: 2,
        category: 'Energia elétrica — bombeamento de clarificação e iluminação',
        unit: 'kWh',
        baseQuantity: 48000,
        emissionFactorKgCo2ePerUnit: 0.075,
      },
      {
        scope: 3,
        category: 'Manutenção terceirizada e transporte de óleos lubrificantes usados (OLUC)',
        unit: 'L',
        baseQuantity: 3200,
        emissionFactorKgCo2ePerUnit: 1.45,
      },
    ],
    lcaTemplates: [
      {
        stageName: 'Perfuração e Desmonte Controlado de Rocha',
        baseMassKg: 140000,
        gwpKgCo2ePerKg: 0.08,
        waterLitersPerKg: 1.8,
        energyMjPerKg: 1.4,
      },
      {
        stageName: 'Carregamento e Transporte Interno de Cava',
        baseMassKg: 140000,
        gwpKgCo2ePerKg: 0.14,
        waterLitersPerKg: 2.2,
        energyMjPerKg: 2.3,
      },
      {
        stageName: 'Britagem e Classificação Granulométrica',
        baseMassKg: 136000,
        gwpKgCo2ePerKg: 0.11,
        waterLitersPerKg: 6.4,
        energyMjPerKg: 2.8,
      },
      {
        stageName: 'Lavagem de Areia e Recirculação de Finos',
        baseMassKg: 52000,
        gwpKgCo2ePerKg: 0.09,
        waterLitersPerKg: 18.5,
        energyMjPerKg: 1.9,
      },
      {
        stageName: 'Expedição Rodoviária de Agregados',
        baseMassKg: 132000,
        gwpKgCo2ePerKg: 0.19,
        waterLitersPerKg: 0.9,
        energyMjPerKg: 2.7,
      },
    ],
  },

  occupational_ohs: {
    shortCode: 'ohs',
    titlePrefix: 'Planta Industrial SST e Higiene',
    crsEpsg: 31983,
    partitionPrefix: 'part-ohs',
    soilMatrix: 'soil_industrial',
    wellCodePrefix: 'POH',
    plumeLabel: 'Zona de Intrusão de Vapores Ocupacionais',
    waterBodyLabel: 'Tanque de Contenção de Águas de Incêndio',
    buildings: [
      {
        label: 'Nave de Pintura e Cabines de Exaustão',
        archetype: 'process_hall',
        minWidthM: 16,
        maxWidthM: 26,
        minDepthM: 12,
        maxDepthM: 18,
        minHeightM: 7.5,
        maxHeightM: 12.0,
      },
      {
        label: 'Galpão de Usinagem e Soldagem Industrial',
        archetype: 'process_hall',
        minWidthM: 16,
        maxWidthM: 24,
        minDepthM: 10,
        maxDepthM: 16,
        minHeightM: 7.0,
        maxHeightM: 11.0,
      },
      {
        label: 'Central de Caldeiras e Vapor de Processo',
        archetype: 'utility_station',
        minWidthM: 12,
        maxWidthM: 18,
        minDepthM: 9,
        maxDepthM: 14,
        minHeightM: 7.0,
        maxHeightM: 11.5,
      },
      {
        label: 'Centro de Higiene Ocupacional e Ambulatório',
        archetype: 'control_center',
        minWidthM: 10,
        maxWidthM: 16,
        minDepthM: 8,
        maxDepthM: 12,
        minHeightM: 5.0,
        maxHeightM: 7.5,
      },
      {
        label: 'Almoxarifado de EPIs e Reagentes Químicos',
        archetype: 'warehouse',
        minWidthM: 12,
        maxWidthM: 18,
        minDepthM: 9,
        maxDepthM: 14,
        minHeightM: 6.0,
        maxHeightM: 9.0,
      },
      {
        label: 'Nave de Tratamento Térmico e Superfícies',
        archetype: 'process_hall',
        minWidthM: 14,
        maxWidthM: 22,
        minDepthM: 10,
        maxDepthM: 16,
        minHeightM: 7.0,
        maxHeightM: 10.5,
      },
      {
        label: 'Sala de Compressores com Atenuação Acústica',
        archetype: 'utility_station',
        minWidthM: 10,
        maxWidthM: 15,
        minDepthM: 8,
        maxDepthM: 12,
        minHeightM: 5.5,
        maxHeightM: 8.0,
      },
    ],
    emissionLabels: [
      'Exaustor Principal de Cabines de Pintura',
      'Sistema de Captação de Fumos Metálicos',
      'Chaminé da Caldeira de Vapor a Gás',
    ],
    sensorLabels: [
      'Dosímetro Fixo de Ruído Ocupacional (dBA)',
      'Sensor Contínuo de COV e Benzeno em Zona Respiratória',
      'Monitor IBUTG de Sobrecarga Térmica',
      'Detector Fixo de O2/CO/LEL em Espaço Confinado',
      'Sensor de Velocidade de Captura de Exaustão',
      'Monitor de Particulado Respirável PM2.5 Interno',
    ],
    receptorLabels: [
      'Refeitório e Área de Convivência',
      'Centro Administrativo de Operações',
      'Portaria e Vizinhança Comercial',
    ],
    substances: [
      {
        key: 'benzene',
        groundwaterPeakUgL: 16.0,
        groundwaterBackgroundUgL: 1.2,
        groundwaterNonDetectUgL: 0.25,
        soilPeakMgKg: 0.42,
        soilBackgroundMgKg: 0.03,
      },
      {
        key: 'xylenes',
        groundwaterPeakUgL: 460.0,
        groundwaterBackgroundUgL: 35.0,
        groundwaterNonDetectUgL: 1.5,
        soilPeakMgKg: 62.0,
        soilBackgroundMgKg: 4.5,
      },
      {
        key: 'chromium',
        groundwaterPeakUgL: 82.0,
        groundwaterBackgroundUgL: 9.0,
        groundwaterNonDetectUgL: 1.0,
        soilPeakMgKg: 240.0,
        soilBackgroundMgKg: 28.0,
      },
    ],
    conditions: [
      {
        phase: 'LP',
        description: 'Aprovar Programa de Gerenciamento de Riscos (PGR/NR-01) e inventário de agentes químicos',
        baseGravity: 5,
        baseUrgency: 4,
        baseTendency: 3,
      },
      {
        phase: 'LI',
        description: 'Comissionar ventilação local exaustora com filtros HEPA/carvão nas cabines de pintura e solda',
        baseGravity: 5,
        baseUrgency: 5,
        baseTendency: 4,
      },
      {
        phase: 'LO',
        description: 'Executar avaliação quantitativa semestral de ruído, IBUTG, COV e fumos metálicos (NR-09/NR-15)',
        baseGravity: 4,
        baseUrgency: 4,
        baseTendency: 3,
      },
      {
        phase: 'LP',
        description: 'Mapear áreas classificadas e barreiras de contenção contra intrusão de vapores no piso industrial',
        baseGravity: 4,
        baseUrgency: 3,
        baseTendency: 3,
      },
      {
        phase: 'LI',
        description: 'Instalar sensores contínuos de LEL/COV intertravados com alarme e exaustão de emergência',
        baseGravity: 5,
        baseUrgency: 4,
        baseTendency: 4,
      },
      {
        phase: 'LO',
        description: 'Manter matriz FDS/GHS atualizada e auditoria de eficácia dos chuveiros de emergência e EPIs',
        baseGravity: 4,
        baseUrgency: 3,
        baseTendency: 2,
      },
      {
        phase: 'LP',
        description: 'Elaborar estudo de atenuação acústica para sala de compressores e setores de usinagem',
        baseGravity: 3,
        baseUrgency: 3,
        baseTendency: 2,
      },
      {
        phase: 'LI',
        description: 'Implantar bacia de contenção para águas de combate a incêndio e drenagem segregada',
        baseGravity: 4,
        baseUrgency: 4,
        baseTendency: 3,
      },
      {
        phase: 'LO',
        description: 'Monitorar poços sentinela POH quanto a solventes aromáticos e cromo total',
        baseGravity: 4,
        baseUrgency: 3,
        baseTendency: 3,
      },
    ],
    ghgTemplates: [
      {
        scope: 1,
        category: 'Caldeira de processo e estufas de cura (gás natural)',
        unit: 'm3',
        baseQuantity: 26000,
        emissionFactorKgCo2ePerUnit: 2.02,
      },
      {
        scope: 2,
        category: 'Energia elétrica — exaustão localizada, HVAC e ar comprimido (SIN)',
        unit: 'kWh',
        baseQuantity: 295000,
        emissionFactorKgCo2ePerUnit: 0.075,
      },
      {
        scope: 3,
        category: 'Aquisição de tintas, solventes industriais e descarte de filtros Classe I',
        unit: 'kg',
        baseQuantity: 11200,
        emissionFactorKgCo2ePerUnit: 3.65,
      },
      {
        scope: 1,
        category: 'Empilhadeiras internas a GLP e testes de motobomba de incêndio',
        unit: 'kg',
        baseQuantity: 5400,
        emissionFactorKgCo2ePerUnit: 2.98,
      },
      {
        scope: 3,
        category: 'Transporte fretado de colaboradores da planta industrial',
        unit: 'km',
        baseQuantity: 64000,
        emissionFactorKgCo2ePerUnit: 0.24,
      },
      {
        scope: 2,
        category: 'Energia elétrica — centro de higiene ocupacional e iluminação industrial',
        unit: 'kWh',
        baseQuantity: 42000,
        emissionFactorKgCo2ePerUnit: 0.075,
      },
      {
        scope: 3,
        category: 'Fornecimento e higienização de EPIs respiratórios e térmicos',
        unit: 'kg',
        baseQuantity: 3400,
        emissionFactorKgCo2ePerUnit: 4.8,
      },
    ],
    lcaTemplates: [
      {
        stageName: 'Preparação de Superfícies e Desengraxe',
        baseMassKg: 28000,
        gwpKgCo2ePerKg: 1.45,
        waterLitersPerKg: 32.0,
        energyMjPerKg: 16.5,
      },
      {
        stageName: 'Aplicação e Cura em Cabine Ventilada',
        baseMassKg: 22000,
        gwpKgCo2ePerKg: 2.35,
        waterLitersPerKg: 14.5,
        energyMjPerKg: 28.0,
      },
      {
        stageName: 'Operação de Exaustão e Filtragem HEPA',
        baseMassKg: 15000,
        gwpKgCo2ePerKg: 0.88,
        waterLitersPerKg: 4.2,
        energyMjPerKg: 19.2,
      },
      {
        stageName: 'Gestão de Resíduos de Filtros e EPIs',
        baseMassKg: 6200,
        gwpKgCo2ePerKg: 3.1,
        waterLitersPerKg: 11.0,
        energyMjPerKg: 24.5,
      },
      {
        stageName: 'Monitoramento Contínuo de Exposição Ocupacional',
        baseMassKg: 1800,
        gwpKgCo2ePerKg: 2.1,
        waterLitersPerKg: 8.5,
        energyMjPerKg: 22.0,
      },
    ],
  },

  atmospheric_emissions: {
    shortCode: 'atm',
    titlePrefix: 'Terminal Térmico e Qualidade do Ar',
    crsEpsg: 31984,
    partitionPrefix: 'part-atm',
    soilMatrix: 'soil_industrial',
    wellCodePrefix: 'PAT',
    plumeLabel: 'Zona de Deposição Úmida de Condensados',
    waterBodyLabel: 'Bacia de Resfriamento e Efluente Tratado',
    buildings: [
      {
        label: 'Nave de Turbinas e Cogeração Térmica',
        archetype: 'process_hall',
        minWidthM: 18,
        maxWidthM: 28,
        minDepthM: 12,
        maxDepthM: 20,
        minHeightM: 10.0,
        maxHeightM: 16.0,
      },
      {
        label: 'Central de Lavadores de Gases (Scrubber)',
        archetype: 'treatment_station',
        minWidthM: 14,
        maxWidthM: 22,
        minDepthM: 10,
        maxDepthM: 16,
        minHeightM: 9.0,
        maxHeightM: 14.0,
      },
      {
        label: 'Galpão de Filtros de Manga Industrial',
        archetype: 'treatment_station',
        minWidthM: 12,
        maxWidthM: 20,
        minDepthM: 10,
        maxDepthM: 15,
        minHeightM: 8.5,
        maxHeightM: 13.0,
      },
      {
        label: 'Estação de Controle CEMS e Qualidade do Ar',
        archetype: 'control_center',
        minWidthM: 10,
        maxWidthM: 16,
        minDepthM: 8,
        maxDepthM: 12,
        minHeightM: 5.5,
        maxHeightM: 8.5,
      },
      {
        label: 'Edifício de Caldeiras de Recuperação',
        archetype: 'utility_station',
        minWidthM: 16,
        maxWidthM: 24,
        minDepthM: 12,
        maxDepthM: 18,
        minHeightM: 10.0,
        maxHeightM: 15.0,
      },
      {
        label: 'Armazém de Calcário para Dessulfurização',
        archetype: 'warehouse',
        minWidthM: 12,
        maxWidthM: 20,
        minDepthM: 10,
        maxDepthM: 15,
        minHeightM: 7.0,
        maxHeightM: 11.0,
      },
      {
        label: 'Subestação Elevadora de Energia',
        archetype: 'substation',
        minWidthM: 10,
        maxWidthM: 16,
        minDepthM: 8,
        maxDepthM: 12,
        minHeightM: 6.0,
        maxHeightM: 9.0,
      },
    ],
    emissionLabels: [
      'Chaminé Principal de Cogeração com CEMS',
      'Chaminé do Lavador de Gases SOx/NOx',
      'Flare Elevado de Segurança de Processo',
    ],
    sensorLabels: [
      'Analisador Contínuo CEMS (NOx/SO2/CO/O2)',
      'Estação de Qualidade do Ar PM2.5/PM10/O3',
      'Anemômetro Sônico 3D de Dispersão Atmosférica',
      'Opacímetro Óptico de Chaminé',
      'Transmissor de Pressão Diferencial dos Filtros de Manga',
      'Coletor de Deposição Atmosférica Úmida',
    ],
    receptorLabels: [
      'Núcleo Urbano a Sotavento',
      'Hospital Regional de Referência',
      'Reserva Ecológica Costeira',
    ],
    substances: [
      {
        key: 'benzo_a_pyrene',
        groundwaterPeakUgL: 1.4,
        groundwaterBackgroundUgL: 0.12,
        groundwaterNonDetectUgL: 0.02,
        soilPeakMgKg: 3.8,
        soilBackgroundMgKg: 0.28,
      },
      {
        key: 'mercury',
        groundwaterPeakUgL: 2.6,
        groundwaterBackgroundUgL: 0.25,
        groundwaterNonDetectUgL: 0.05,
        soilPeakMgKg: 9.5,
        soilBackgroundMgKg: 0.6,
      },
      {
        key: 'arsenic',
        groundwaterPeakUgL: 24.0,
        groundwaterBackgroundUgL: 2.8,
        groundwaterNonDetectUgL: 0.4,
        soilPeakMgKg: 58.0,
        soilBackgroundMgKg: 6.0,
      },
    ],
    conditions: [
      {
        phase: 'LP',
        description: 'Aprovar estudo de dispersão atmosférica Gaussiana/AERMOD conforme CONAMA 491/2018',
        baseGravity: 5,
        baseUrgency: 4,
        baseTendency: 3,
      },
      {
        phase: 'LI',
        description: 'Instalar analisadores contínuos CEMS e lavador úmido de dessulfurização nas chaminés',
        baseGravity: 5,
        baseUrgency: 5,
        baseTendency: 4,
      },
      {
        phase: 'LO',
        description: 'Realizar amostragem isocinética semestral em chaminés conforme limites CONAMA 436/2011',
        baseGravity: 5,
        baseUrgency: 4,
        baseTendency: 3,
      },
      {
        phase: 'LP',
        description: 'Definir rede de estações de qualidade do ar a sotavento nos receptores sensíveis',
        baseGravity: 4,
        baseUrgency: 3,
        baseTendency: 3,
      },
      {
        phase: 'LI',
        description: 'Comissionar filtros de manga com controle automático de pressão diferencial e coleta de cinzas',
        baseGravity: 4,
        baseUrgency: 4,
        baseTendency: 3,
      },
      {
        phase: 'LO',
        description: 'Consolidar inventário anual GEE ISO 14064-1 e Autodeclaração ISO 14021 de abatimento',
        baseGravity: 4,
        baseUrgency: 3,
        baseTendency: 3,
      },
      {
        phase: 'LP',
        description: 'Validar plano de contingência para episódios críticos de inversão térmica atmosférica',
        baseGravity: 4,
        baseUrgency: 3,
        baseTendency: 3,
      },
      {
        phase: 'LI',
        description: 'Implantar tratamento de purga do scrubber com recirculação em circuito fechado',
        baseGravity: 4,
        baseUrgency: 4,
        baseTendency: 3,
      },
      {
        phase: 'LO',
        description: 'Monitorar qualidade da água subterrânea nos poços PAT sob a bacia de purga e resfriamento',
        baseGravity: 4,
        baseUrgency: 3,
        baseTendency: 3,
      },
    ],
    ghgTemplates: [
      {
        scope: 1,
        category: 'Turbinas de cogeração a gás natural (ISO 14064-1)',
        unit: 'm3',
        baseQuantity: 165000,
        emissionFactorKgCo2ePerUnit: 2.02,
      },
      {
        scope: 2,
        category: 'Energia elétrica auxiliar de subestação e partida (SIN)',
        unit: 'kWh',
        baseQuantity: 240000,
        emissionFactorKgCo2ePerUnit: 0.075,
      },
      {
        scope: 3,
        category: 'Produção e transporte de calcário sorvente para dessulfurização (FGD)',
        unit: 'kg',
        baseQuantity: 38000,
        emissionFactorKgCo2ePerUnit: 0.44,
      },
      {
        scope: 1,
        category: 'Óleo combustível reserva e piloto do flare de segurança',
        unit: 'L',
        baseQuantity: 9200,
        emissionFactorKgCo2ePerUnit: 3.12,
      },
      {
        scope: 3,
        category: 'Transporte de gesso FGD e cinzas para coprocessamento cimenteiro',
        unit: 't.km',
        baseQuantity: 54000,
        emissionFactorKgCo2ePerUnit: 0.092,
      },
      {
        scope: 2,
        category: 'Energia elétrica — sopradores do scrubber e filtros de manga',
        unit: 'kWh',
        baseQuantity: 145000,
        emissionFactorKgCo2ePerUnit: 0.075,
      },
      {
        scope: 3,
        category: 'Gases padrão de calibração CEMS e campanhas isocinéticas',
        unit: 'kg',
        baseQuantity: 2400,
        emissionFactorKgCo2ePerUnit: 6.2,
      },
    ],
    lcaTemplates: [
      {
        stageName: 'Recebimento e Compressão de Gás Natural',
        baseMassKg: 118000,
        gwpKgCo2ePerKg: 0.48,
        waterLitersPerKg: 4.5,
        energyMjPerKg: 8.2,
      },
      {
        stageName: 'Geração Térmica e Cogeração',
        baseMassKg: 118000,
        gwpKgCo2ePerKg: 2.65,
        waterLitersPerKg: 19.0,
        energyMjPerKg: 46.0,
      },
      {
        stageName: 'Abatimento de Gases em Scrubber e Filtros de Manga',
        baseMassKg: 42000,
        gwpKgCo2ePerKg: 0.52,
        waterLitersPerKg: 24.5,
        energyMjPerKg: 9.4,
      },
      {
        stageName: 'Tratamento de Purga e Valorização de Cinzas',
        baseMassKg: 26000,
        gwpKgCo2ePerKg: 0.34,
        waterLitersPerKg: 12.0,
        energyMjPerKg: 5.8,
      },
      {
        stageName: 'Monitoramento CEMS e Dispersão Atmosférica',
        baseMassKg: 3200,
        gwpKgCo2ePerKg: 2.4,
        waterLitersPerKg: 9.5,
        energyMjPerKg: 26.0,
      },
    ],
  },
};

interface PlacedFootprint {
  readonly box: BoundingBox2D;
  readonly clearanceM: number;
}

function round2(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function round3(value: number): number {
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function normalizeSeed(seed: number): number {
  if (!Number.isFinite(seed)) {
    throw new RangeError('ERR_INVALID_SEED: seed must be a finite number.');
  }
  return Math.trunc(seed) >>> 0;
}

function hashSeedSalt(baseSeed: number, salt: string): number {
  let h = (baseSeed ^ 0x811c9dc5) >>> 0;
  for (let i = 0; i < salt.length; i += 1) {
    h ^= salt.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

export function createMulberry32(seed: number): DeterministicPrng {
  let state = normalizeSeed(seed);

  const nextUint32 = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };

  const nextFloat = (): number => nextUint32() / 4294967296;

  const nextRange = (min: number, max: number): number => {
    if (!Number.isFinite(min) || !Number.isFinite(max) || max < min) {
      throw new RangeError('ERR_INVALID_RANGE: min and max must be finite numbers with max >= min.');
    }
    return min + nextFloat() * (max - min);
  };

  const nextInt = (minInclusive: number, maxInclusive: number): number => {
    if (
      !Number.isInteger(minInclusive) ||
      !Number.isInteger(maxInclusive) ||
      maxInclusive < minInclusive
    ) {
      throw new RangeError(
        'ERR_INVALID_INT_RANGE: bounds must be integers with maxInclusive >= minInclusive.',
      );
    }
    const span = maxInclusive - minInclusive + 1;
    return minInclusive + Math.floor(nextFloat() * span);
  };

  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) {
      throw new RangeError('ERR_EMPTY_COLLECTION: cannot pick from an empty collection.');
    }
    const index = nextInt(0, items.length - 1);
    const chosen = items[index];
    if (chosen === undefined) {
      throw new RangeError('ERR_INDEX_OUT_OF_BOUNDS: deterministic index out of range.');
    }
    return chosen;
  };

  return { nextFloat, nextInt, nextRange, pick };
}

export function elementToBoundingBox2D(element: TwinElement): BoundingBox2D {
  const halfW = element.dimensions.width / 2;
  const halfD = element.dimensions.depth / 2;
  return {
    id: element.id,
    minX: element.position.x - halfW,
    maxX: element.position.x + halfW,
    minY: element.position.y - halfD,
    maxY: element.position.y + halfD,
  };
}

export function hasAabbCollision2D(
  a: BoundingBox2D,
  b: BoundingBox2D,
  minClearanceM = 0,
): boolean {
  const clearance = Math.max(0, minClearanceM);
  const separatedX = a.maxX + clearance <= b.minX || b.maxX + clearance <= a.minX;
  const separatedY = a.maxY + clearance <= b.minY || b.maxY + clearance <= a.minY;
  return !(separatedX || separatedY);
}

export function verifyNoBuildingCollisions(
  elements: readonly TwinElement[],
  minClearanceM = DEFAULT_BUILDING_MIN_CLEARANCE_M,
): boolean {
  const buildingBoxes: BoundingBox2D[] = [];
  for (const element of elements) {
    if (element.family === 'engineered_structure') {
      buildingBoxes.push(elementToBoundingBox2D(element));
    }
  }
  for (let i = 0; i < buildingBoxes.length; i += 1) {
    const boxA = buildingBoxes[i];
    if (boxA === undefined) {
      continue;
    }
    for (let j = i + 1; j < buildingBoxes.length; j += 1) {
      const boxB = buildingBoxes[j];
      if (boxB === undefined) {
        continue;
      }
      if (hasAabbCollision2D(boxA, boxB, minClearanceM)) {
        return false;
      }
    }
  }
  return true;
}

export function verifyNoSurfaceCollisions(
  elements: readonly TwinElement[],
  minClearanceM = SURFACE_ELEMENT_MIN_CLEARANCE_M,
): boolean {
  const surfaceBoxes: BoundingBox2D[] = [];
  for (const element of elements) {
    if (SURFACE_FAMILIES.has(element.family)) {
      surfaceBoxes.push(elementToBoundingBox2D(element));
    }
  }
  for (let i = 0; i < surfaceBoxes.length; i += 1) {
    const boxA = surfaceBoxes[i];
    if (boxA === undefined) {
      continue;
    }
    for (let j = i + 1; j < surfaceBoxes.length; j += 1) {
      const boxB = surfaceBoxes[j];
      if (boxB === undefined) {
        continue;
      }
      if (hasAabbCollision2D(boxA, boxB, minClearanceM)) {
        return false;
      }
    }
  }
  return true;
}

function isVerticalDomainId(value: string): value is KnownVerticalDomainId {
  return Object.prototype.hasOwnProperty.call(VERTICAL_PROFILES, value);
}

function isSceneComplexity(value: string): value is SceneComplexity {
  return Object.prototype.hasOwnProperty.call(COMPLEXITY_BUDGETS, value);
}

function resolveAnchorTimestamp(generatedAtIso: string | undefined): {
  readonly iso: string;
  readonly epochMs: number;
} {
  const raw = generatedAtIso ?? DEFAULT_GENERATED_AT_ISO;
  const parsedMs = Date.parse(raw);
  if (!Number.isFinite(parsedMs)) {
    throw new RangeError(`ERR_INVALID_TIMESTAMP: invalid ISO timestamp "${raw}".`);
  }
  return { iso: raw, epochMs: parsedMs };
}

function offsetIsoByDays(anchorEpochMs: number, deltaDays: number): string {
  return new Date(anchorEpochMs + deltaDays * MS_PER_DAY).toISOString();
}

function generateDeterministicSha256Hex(prng: DeterministicPrng): string {
  let hex = '';
  for (let i = 0; i < 16; i += 1) {
    const chunk = prng.nextInt(0, 0xffff);
    hex += chunk.toString(16).padStart(4, '0');
  }
  return hex;
}

function pickGutScore(prng: DeterministicPrng, base: GutScore): GutScore {
  const delta = prng.nextInt(-1, 1);
  const clampedIndex = clamp(base - 1 + delta, 0, GUT_SCORES.length - 1);
  const score = GUT_SCORES[clampedIndex];
  return score ?? base;
}

function canPlaceBox(
  candidate: BoundingBox2D,
  candidateClearanceM: number,
  placed: readonly PlacedFootprint[],
): boolean {
  for (const existing of placed) {
    const requiredClearance =
      Math.max(candidateClearanceM, existing.clearanceM) + PLACEMENT_SAFETY_EPSILON_M;
    if (hasAabbCollision2D(candidate, existing.box, requiredClearance)) {
      return false;
    }
  }
  return true;
}

function placeNonOverlappingFootprint(params: {
  readonly id: string;
  readonly width: number;
  readonly depth: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly clearanceM: number;
  readonly prng: DeterministicPrng;
  readonly placed: PlacedFootprint[];
}): { readonly x: number; readonly y: number } {
  const { id, width, depth, clearanceM, prng, placed } = params;
  const halfW = width / 2;
  const halfD = depth / 2;

  const usableMinX = Math.min(params.minX + halfW, params.maxX - halfW);
  const usableMaxX = Math.max(params.minX + halfW, params.maxX - halfW);
  const usableMinY = Math.min(params.minY + halfD, params.maxY - halfD);
  const usableMaxY = Math.max(params.minY + halfD, params.maxY - halfD);

  for (let attempt = 0; attempt < MAX_RANDOM_PLACEMENT_ATTEMPTS; attempt += 1) {
    const x = round2(prng.nextRange(usableMinX, usableMaxX));
    const y = round2(prng.nextRange(usableMinY, usableMaxY));
    const box: BoundingBox2D = {
      id,
      minX: x - halfW,
      maxX: x + halfW,
      minY: y - halfD,
      maxY: y + halfD,
    };
    if (canPlaceBox(box, clearanceM, placed)) {
      placed.push({ box, clearanceM });
      return { x, y };
    }
  }

  // Deterministic concentric scan fallback guarantees placement without collisions.
  const centerX = round2((usableMinX + usableMaxX) / 2);
  const centerY = round2((usableMinY + usableMaxY) / 2);
  const stepM = Math.max(4.0, round2(Math.min(width, depth) / 2));

  for (let ring = 1; ring <= 40; ring += 1) {
    const offset = ring * stepM;
    for (let ix = -ring; ix <= ring; ix += 1) {
      for (let iy = -ring; iy <= ring; iy += 1) {
        if (Math.abs(ix) !== ring && Math.abs(iy) !== ring) {
          continue;
        }
        const x = round2(centerX + ix * stepM);
        const y = round2(centerY + iy * stepM);
        const box: BoundingBox2D = {
          id,
          minX: x - halfW,
          maxX: x + halfW,
          minY: y - halfD,
          maxY: y + halfD,
        };
        if (canPlaceBox(box, clearanceM, placed)) {
          placed.push({ box, clearanceM });
          return { x, y };
        }
      }
    }
    if (offset > 500) {
      break;
    }
  }

  let farthestMaxX = Number.NEGATIVE_INFINITY;
  let maxExistingClearance = clearanceM;
  for (const existing of placed) {
    if (existing.box.maxX > farthestMaxX) {
      farthestMaxX = existing.box.maxX;
    }
    if (existing.clearanceM > maxExistingClearance) {
      maxExistingClearance = existing.clearanceM;
    }
  }
  const anchorEdgeX = Number.isFinite(farthestMaxX) ? farthestMaxX : 0;
  const fallbackX = round2(anchorEdgeX + maxExistingClearance + 2.0 + halfW);
  const fallbackY = round2(centerY);
  const fallbackBox: BoundingBox2D = {
    id,
    minX: fallbackX - halfW,
    maxX: fallbackX + halfW,
    minY: fallbackY - halfD,
    maxY: fallbackY + halfD,
  };
  placed.push({ box: fallbackBox, clearanceM });
  return { x: fallbackX, y: fallbackY };
}

function getItemCyclic<T>(items: readonly T[], index: number): T {
  const safeIndex = index % items.length;
  const item = items[safeIndex];
  if (item === undefined) {
    throw new RangeError('ERR_EMPTY_TEMPLATE: profile template list cannot be empty.');
  }
  return item;
}

export function generateDeterministicTwinScene(
  params: GenerateSitePlanParams,
): GeneratedSitePlanResult {
  const normalizedSeed = normalizeSeed(params.seed);

  if (!isVerticalDomainId(params.vertical)) {
    throw new RangeError(
      `ERR_UNSUPPORTED_VERTICAL: vertical "${String(params.vertical)}" is not supported.`,
    );
  }

  const complexity: SceneComplexity = params.complexity ?? 'standard';
  if (!isSceneComplexity(complexity)) {
    throw new RangeError(
      `ERR_UNSUPPORTED_COMPLEXITY: complexity "${String(complexity)}" is not supported.`,
    );
  }

  const anchor = resolveAnchorTimestamp(params.generatedAtIso);
  const profile = VERTICAL_PROFILES[params.vertical];
  const budget = COMPLEXITY_BUDGETS[complexity];

  const derivedSeed = hashSeedSalt(normalizedSeed, `${params.vertical}:${complexity}:v1`);
  const prng = createMulberry32(derivedSeed);

  const seedHex = normalizedSeed.toString(16).padStart(8, '0');
  const projectId = `twin-${profile.shortCode}-${complexity}-${seedHex}`;
  const siteTag = `S-${String(normalizedSeed % 10000).padStart(4, '0')}`;
  const title = `${profile.titlePrefix} — Sítio ${siteTag}`;

  const partitionCore = `${profile.partitionPrefix}-core`;
  const partitionHydro = `${profile.partitionPrefix}-hydro`;
  const partitionPerimeter = `${profile.partitionPrefix}-perimeter`;

  const elements: TwinElement[] = [];
  const placedFootprints: PlacedFootprint[] = [];

  // Hydrogeological surface parameters (consistent phreatic water table with gentle NW->SE gradient)
  const centerWaterLevelM = prng.nextRange(-5.2, -3.4);
  const gradX = prng.nextRange(0.004, 0.011);
  const gradY = prng.nextRange(-0.01, -0.003);
  const halfExtent = budget.halfExtentM;
  const siteSpan = halfExtent * 2;

  // 1. Subsurface soil strata (non-overlapping vertical lithological intervals, z < 0)
  const stratumSpecs = [
    {
      label: 'Camada 01 — Aterro e Zona Não Saturada Superior',
      lithology: 'silty_clay_fill',
      topM: 0.0,
      bottomM: -3.0,
      hydraulicConductivityMS: 2.5e-6,
      porosity: 0.36,
    },
    {
      label: 'Camada 02 — Aquífero Freático Arenoso-Siltoso',
      lithology: 'fine_silty_sand',
      topM: -3.0,
      bottomM: -10.5,
      hydraulicConductivityMS: 3.4e-5,
      porosity: 0.31,
    },
    {
      label: 'Camada 03 — Aquitarde Argiloso Confinante Basal',
      lithology: 'stiff_clay_aquitard',
      topM: -10.5,
      bottomM: -18.5,
      hydraulicConductivityMS: 4.5e-8,
      porosity: 0.24,
    },
  ] as const;

  for (let i = 0; i < budget.strataCount; i += 1) {
    const spec = getItemCyclic(stratumSpecs, i);
    const thicknessM = round2(spec.topM - spec.bottomM);
    const midZ = round2((spec.topM + spec.bottomM) / 2);
    elements.push({
      id: `${profile.shortCode}-stratum-${String(i + 1).padStart(2, '0')}`,
      partitionId: partitionHydro,
      family: 'soil_stratum',
      label: spec.label,
      position: { x: 0, y: 0, z: midZ },
      dimensions: {
        width: siteSpan,
        depth: siteSpan,
        height: thicknessM,
      },
      attributes: {
        lithology: spec.lithology,
        topElevationM: spec.topM,
        bottomElevationM: spec.bottomM,
        hydraulicConductivityMS: spec.hydraulicConductivityMS,
        porosity: spec.porosity,
      },
    });
  }

  // 2. Downgradient surface water body (placed along southern/eastern perimeter)
  const waterWidth = round2(prng.nextRange(24, 38));
  const waterDepth = round2(prng.nextRange(8, 13));
  const waterHeight = round2(prng.nextRange(1.8, 3.2));
  const waterId = `${profile.shortCode}-water-01`;
  const waterPos = placeNonOverlappingFootprint({
    id: waterId,
    width: waterWidth,
    depth: waterDepth,
    minX: -halfExtent + 6,
    maxX: halfExtent - 6,
    minY: -halfExtent + 4,
    maxY: -halfExtent + 22,
    clearanceM: DEFAULT_BUILDING_MIN_CLEARANCE_M,
    prng,
    placed: placedFootprints,
  });

  elements.push({
    id: waterId,
    partitionId: partitionPerimeter,
    family: 'water_body',
    label: profile.waterBodyLabel,
    position: { x: waterPos.x, y: waterPos.y, z: 0 },
    dimensions: {
      width: waterWidth,
      depth: waterDepth,
      height: waterHeight,
    },
    attributes: {
      channelType: 'surface_drainage',
      flowRateLps: round2(prng.nextRange(18, 95)),
      dissolvedOxygenMgL: round2(prng.nextRange(5.2, 8.1)),
      lodTier: 'high',
    },
  });

  // 3. Industrial High-LOD buildings (engineered_structure, ALL width >= 6m, shellMode = 'industrial', lodTier = 'high')
  const buildingElements: TwinElement[] = [];
  const coreLimitX = round2(halfExtent * 0.72);
  const coreMinY = round2(-halfExtent * 0.45);
  const coreMaxY = round2(halfExtent * 0.68);

  for (let i = 0; i < budget.buildingsCount; i += 1) {
    const template = getItemCyclic(profile.buildings, i);
    const width = round2(Math.max(6.0, prng.nextRange(template.minWidthM, template.maxWidthM)));
    const depth = round2(Math.max(6.0, prng.nextRange(template.minDepthM, template.maxDepthM)));
    const height = round2(prng.nextRange(template.minHeightM, template.maxHeightM));
    const buildingId = `${profile.shortCode}-bldg-${String(i + 1).padStart(2, '0')}`;

    const pos = placeNonOverlappingFootprint({
      id: buildingId,
      width,
      depth,
      minX: -coreLimitX,
      maxX: coreLimitX,
      minY: coreMinY,
      maxY: coreMaxY,
      clearanceM: DEFAULT_BUILDING_MIN_CLEARANCE_M,
      prng,
      placed: placedFootprints,
    });

    const building: TwinElement = {
      id: buildingId,
      partitionId: partitionCore,
      family: 'engineered_structure',
      label: `${template.label} #${String(i + 1).padStart(2, '0')}`,
      position: { x: pos.x, y: pos.y, z: 0 },
      dimensions: { width, depth, height },
      attributes: {
        shellMode: 'industrial',
        lodTier: 'high',
        buildingArchetype: template.archetype,
        roofStyle: prng.pick(ROOF_STYLES),
        facadeCladding: prng.pick(FACADE_CLADDINGS),
        structuralBayCount: prng.nextInt(3, 8),
        hasLoadingDock: i % 2 === 0,
        hasRoofVents: true,
        floorAreaM2: round2(width * depth),
      },
    };
    buildingElements.push(building);
    elements.push(building);
  }

  // 4. Subsurface contaminant/percolation plumes anchored near primary operational structure
  const primaryBuilding = buildingElements[0];
  const anchorPlumeX = primaryBuilding ? primaryBuilding.position.x : 0;
  const anchorPlumeY = primaryBuilding ? primaryBuilding.position.y : 0;
  const primarySubstance = getItemCyclic(profile.substances, 0);
  const plumeCenters: Array<{ readonly x: number; readonly y: number }> = [];

  for (let i = 0; i < budget.plumesCount; i += 1) {
    const driftScale = i === 0 ? 1 : 2.1;
    const plumeX = round2(
      clamp(
        anchorPlumeX + prng.nextRange(3, 12) * driftScale,
        -halfExtent * 0.65,
        halfExtent * 0.65,
      ),
    );
    const plumeY = round2(
      clamp(
        anchorPlumeY - prng.nextRange(4, 14) * driftScale,
        -halfExtent * 0.65,
        halfExtent * 0.65,
      ),
    );
    const localWaterLevel = clamp(centerWaterLevelM - gradX * plumeX - gradY * plumeY, -8.0, -2.0);
    const plumeHeight = round2(prng.nextRange(3.4, 5.8));
    const plumeZ = round2(localWaterLevel - plumeHeight / 2);
    const plumeWidth = round2(prng.nextRange(18, 32));
    const plumeDepth = round2(prng.nextRange(12, 22));
    const estimatedVolumeM3 = round2(plumeWidth * plumeDepth * plumeHeight * 0.52);

    plumeCenters.push({ x: plumeX, y: plumeY });
    elements.push({
      id: `${profile.shortCode}-plume-${String(i + 1).padStart(2, '0')}`,
      partitionId: partitionHydro,
      family: 'contaminant_plume',
      label: i === 0 ? profile.plumeLabel : `${profile.plumeLabel} (Lobo Secundário)`,
      position: { x: plumeX, y: plumeY, z: plumeZ },
      dimensions: {
        width: plumeWidth,
        depth: plumeDepth,
        height: plumeHeight,
      },
      attributes: {
        primarySubstance: primarySubstance.key,
        estimatedVolumeM3,
        peakConcentrationUgL: round2(primarySubstance.groundwaterPeakUgL * prng.nextRange(0.85, 1.2)),
        migrationAzimuthDeg: round2(prng.nextRange(125, 155)),
        plumeState: i === 0 ? 'active_remediation' : 'monitored_attenuation',
      },
    });
  }

  // 5. Emission sources (placed outside buildings with clean AABB clearance)
  for (let i = 0; i < budget.emissionSourcesCount; i += 1) {
    const emissionId = `${profile.shortCode}-emit-${String(i + 1).padStart(2, '0')}`;
    const width = round2(prng.nextRange(2.4, 4.4));
    const depth = round2(prng.nextRange(2.4, 4.4));
    const height = round2(prng.nextRange(10.0, 22.0));
    const pos = placeNonOverlappingFootprint({
      id: emissionId,
      width,
      depth,
      minX: -coreLimitX,
      maxX: coreLimitX,
      minY: coreMinY,
      maxY: coreMaxY,
      clearanceM: DEFAULT_BUILDING_MIN_CLEARANCE_M,
      prng,
      placed: placedFootprints,
    });

    elements.push({
      id: emissionId,
      partitionId: partitionCore,
      family: 'emission_source',
      label: getItemCyclic(profile.emissionLabels, i),
      position: { x: pos.x, y: pos.y, z: 0 },
      dimensions: { width, depth, height },
      attributes: {
        stackDiameterM: round2(prng.nextRange(0.55, 1.35)),
        exitVelocityMs: round2(prng.nextRange(9.5, 18.0)),
        exhaustTempC: round2(prng.nextRange(48, 165)),
        abatementEfficiencyPct: round2(prng.nextRange(92.0, 99.2)),
        lodTier: 'high',
      },
    });
  }

  // 6. Sensitive receptors (placed along outer perimeter zones)
  for (let i = 0; i < budget.receptorsCount; i += 1) {
    const receptorId = `${profile.shortCode}-rcpt-${String(i + 1).padStart(2, '0')}`;
    const width = round2(prng.nextRange(7.0, 11.0));
    const depth = round2(prng.nextRange(6.0, 9.5));
    const height = round2(prng.nextRange(4.0, 7.5));
    const onNorthEdge = i % 2 === 0;
    const pos = placeNonOverlappingFootprint({
      id: receptorId,
      width,
      depth,
      minX: -halfExtent + 5,
      maxX: halfExtent - 5,
      minY: onNorthEdge ? halfExtent * 0.72 : -halfExtent * 0.65,
      maxY: onNorthEdge ? halfExtent - 4 : -halfExtent * 0.45,
      clearanceM: DEFAULT_BUILDING_MIN_CLEARANCE_M,
      prng,
      placed: placedFootprints,
    });

    elements.push({
      id: receptorId,
      partitionId: partitionPerimeter,
      family: 'sensitive_receptor',
      label: getItemCyclic(profile.receptorLabels, i),
      position: { x: pos.x, y: pos.y, z: 0 },
      dimensions: { width, depth, height },
      attributes: {
        receptorCategory: i === 0 ? 'community' : 'environmental_asset',
        estimatedPopulation: prng.nextInt(35, 420),
        protectionBufferM: 50,
      },
    });
  }

  // 7. Industrial High-LOD monitoring wells distributed across all 4 quadrants (INV-HYD-004 + INV-KRIG-006 compliant)
  const wellElements: TwinElement[] = [];
  const wellPadM = 0.9;
  const quadrantMargin = 8.0;
  const wellOuterLimit = halfExtent - 6.0;

  const quadrants = [
    { minX: -wellOuterLimit, maxX: -quadrantMargin, minY: quadrantMargin, maxY: wellOuterLimit }, // NW (upgradient)
    { minX: quadrantMargin, maxX: wellOuterLimit, minY: quadrantMargin, maxY: wellOuterLimit }, // NE (cross-gradient)
    { minX: -wellOuterLimit, maxX: -quadrantMargin, minY: -wellOuterLimit + 18, maxY: -quadrantMargin }, // SW (cross-gradient)
    { minX: quadrantMargin, maxX: wellOuterLimit, minY: -wellOuterLimit + 18, maxY: -quadrantMargin }, // SE (downgradient)
  ] as const;

  for (let i = 0; i < budget.wellsCount; i += 1) {
    const wellId = `${profile.shortCode}-well-${String(i + 1).padStart(2, '0')}`;
    const wellCode = `${profile.wellCodePrefix}-${String(i + 1).padStart(2, '0')}`;
    const quad = getItemCyclic(quadrants, i);

    const pos = placeNonOverlappingFootprint({
      id: wellId,
      width: wellPadM,
      depth: wellPadM,
      minX: quad.minX,
      maxX: quad.maxX,
      minY: quad.minY,
      maxY: quad.maxY,
      clearanceM: SURFACE_ELEMENT_MIN_CLEARANCE_M,
      prng,
      placed: placedFootprints,
    });

    const groundElevationM = 0;
    const rawWaterLevel = centerWaterLevelM - gradX * pos.x - gradY * pos.y + prng.nextRange(-0.12, 0.12);
    const waterLevelM = round2(clamp(rawWaterLevel, -8.0, -2.0));
    const screenTopOffset = prng.nextRange(0.8, 1.4);
    const screenTopM = round2(Math.min(-0.6, waterLevelM + screenTopOffset));
    const submergedScreenLength = prng.nextRange(3.2, 5.4);
    const screenBottomM = round2(waterLevelM - submergedScreenLength);
    const sumpLengthM = round2(prng.nextRange(0.6, 1.2));
    const totalDepthM = round2(Math.abs(screenBottomM) + sumpLengthM);
    const casingStickupM = round2(prng.nextRange(0.55, 0.85));

    const well: TwinElement = {
      id: wellId,
      partitionId: partitionHydro,
      family: 'monitoring_well',
      label: `Poço de Monitoramento ${wellCode}`,
      position: { x: pos.x, y: pos.y, z: groundElevationM },
      dimensions: {
        width: wellPadM,
        depth: wellPadM,
        height: totalDepthM,
      },
      attributes: {
        wellCode,
        wellHeadMode: 'industrial',
        lodTier: 'high',
        groundElevationM,
        topOfCasingM: round2(groundElevationM + casingStickupM),
        casingStickupM,
        casingDiameterMm: i % 3 === 0 ? 100 : 50,
        protectivePadM: wellPadM,
        waterLevelM,
        hydraulicHeadM: waterLevelM,
        screenTopM,
        screenBottomM,
        totalDepthM,
        aquiferType: 'phreatic',
      },
    };
    wellElements.push(well);
    elements.push(well);
  }

  // 8. IoT telemetry sensors distributed across site
  for (let i = 0; i < budget.iotSensorsCount; i += 1) {
    const sensorId = `${profile.shortCode}-iot-${String(i + 1).padStart(2, '0')}`;
    const pos = placeNonOverlappingFootprint({
      id: sensorId,
      width: 0.8,
      depth: 0.8,
      minX: -halfExtent + 8,
      maxX: halfExtent - 8,
      minY: -halfExtent + 22,
      maxY: halfExtent - 8,
      clearanceM: SURFACE_ELEMENT_MIN_CLEARANCE_M,
      prng,
      placed: placedFootprints,
    });

    elements.push({
      id: sensorId,
      partitionId: partitionCore,
      family: 'iot_sensor',
      label: getItemCyclic(profile.sensorLabels, i),
      position: { x: pos.x, y: pos.y, z: 0 },
      dimensions: { width: 0.8, depth: 0.8, height: 2.4 },
      attributes: {
        telemetryProtocol: i % 2 === 0 ? 'LoRaWAN' : 'MQTT-TLS',
        samplingIntervalSec: i % 2 === 0 ? 300 : 60,
        batteryPct: round2(prng.nextRange(72, 99)),
        calibrationValid: true,
      },
    });
  }

  // 9. Analytical observations (spatially correlated with plume distance, INV-ND-003 & INV-KRIG-006 compliant)
  const observations: AnalyticalObservation[] = [];
  const campaignCode = `CAMP-${anchor.iso.slice(0, 4)}-01`;
  const primaryPlumeCenter = plumeCenters[0] ?? { x: 0, y: 0 };
  const secondarySubstance = getItemCyclic(profile.substances, 1);
  let obsCounter = 0;

  for (let i = 0; i < wellElements.length; i += 1) {
    const well = wellElements[i];
    if (well === undefined) {
      continue;
    }
    const dx = well.position.x - primaryPlumeCenter.x;
    const dy = well.position.y - primaryPlumeCenter.y;
    const distanceM = Math.hypot(dx, dy);
    const attenuation = Math.exp(-distanceM / 38.0);
    const sampledAtIso = offsetIsoByDays(anchor.epochMs, -(3 + (i % 7)));

    // Primary groundwater substance across ALL wells (enables non-degenerate spatial kriging)
    obsCounter += 1;
    const isUpgradientNonDetect = i === 0;
    const primaryConc = isUpgradientNonDetect
      ? round3(primarySubstance.groundwaterNonDetectUgL)
      : round3(
          Math.max(
            primarySubstance.groundwaterNonDetectUgL * 1.5,
            (primarySubstance.groundwaterBackgroundUgL +
              (primarySubstance.groundwaterPeakUgL - primarySubstance.groundwaterBackgroundUgL) *
                attenuation) *
              prng.nextRange(0.84, 1.18),
          ),
        );

    observations.push({
      id: `${profile.shortCode}-obs-${String(obsCounter).padStart(3, '0')}`,
      elementId: well.id,
      campaignCode,
      sampledAtIso,
      substanceKey: primarySubstance.key,
      matrix: 'groundwater',
      concentration: primaryConc,
      unit: 'ug/L',
      belowDetectionLimit: isUpgradientNonDetect,
    });

    // Secondary groundwater substance
    obsCounter += 1;
    const secondaryIsNd = i === 0 || (i === wellElements.length - 1 && distanceM > 45);
    const secondaryConc = secondaryIsNd
      ? round3(secondarySubstance.groundwaterNonDetectUgL)
      : round3(
          Math.max(
            secondarySubstance.groundwaterNonDetectUgL * 1.4,
            (secondarySubstance.groundwaterBackgroundUgL +
              (secondarySubstance.groundwaterPeakUgL - secondarySubstance.groundwaterBackgroundUgL) *
                attenuation) *
              prng.nextRange(0.8, 1.22),
          ),
        );

    observations.push({
      id: `${profile.shortCode}-obs-${String(obsCounter).padStart(3, '0')}`,
      elementId: well.id,
      campaignCode,
      sampledAtIso,
      substanceKey: secondarySubstance.key,
      matrix: 'groundwater',
      concentration: secondaryConc,
      unit: 'ug/L',
      belowDetectionLimit: secondaryIsNd,
    });
  }

  // Soil matrix observations linked to engineered structures
  const soilSampleTargetCount = Math.min(buildingElements.length, 3);
  for (let i = 0; i < soilSampleTargetCount; i += 1) {
    const building = buildingElements[i];
    if (building === undefined) {
      continue;
    }
    const substance = getItemCyclic(profile.substances, i);
    obsCounter += 1;
    const intensityFactor = i === 0 ? 1.0 : 0.45 / (i + 1);
    const soilConc = round3(
      Math.max(
        0.01,
        (substance.soilBackgroundMgKg +
          (substance.soilPeakMgKg - substance.soilBackgroundMgKg) * intensityFactor) *
          prng.nextRange(0.85, 1.15),
      ),
    );

    observations.push({
      id: `${profile.shortCode}-obs-${String(obsCounter).padStart(3, '0')}`,
      elementId: building.id,
      campaignCode,
      sampledAtIso: offsetIsoByDays(anchor.epochMs, -(5 + i)),
      substanceKey: substance.key,
      matrix: profile.soilMatrix,
      concentration: soilConc,
      unit: 'mg/kg',
      belowDetectionLimit: false,
    });
  }

  // 10. Licensing conditions (LP / LI / LO) with GUT scores and deterministic evidence hashes
  const conditions: LicenseConditionItem[] = [];
  for (let i = 0; i < budget.conditionsCount; i += 1) {
    const template = getItemCyclic(profile.conditions, i);
    const dueOffsetDays = prng.nextInt(14, 210);
    const completedRatio = round2(clamp(prng.nextRange(0.18, 1.0), 0, 1));
    const gravity = pickGutScore(prng, template.baseGravity);
    const urgency = pickGutScore(prng, template.baseUrgency);
    const tendency = pickGutScore(prng, template.baseTendency);

    const baseCondition = {
      id: `${profile.shortCode}-cond-${String(i + 1).padStart(2, '0')}`,
      code: `${template.phase}-${String(i + 1).padStart(2, '0')}`,
      phase: template.phase,
      description: template.description,
      dueAtIso: offsetIsoByDays(anchor.epochMs, dueOffsetDays),
      completedRatio,
      gravity,
      urgency,
      tendency,
    } as const;

    const conditionItem: LicenseConditionItem =
      completedRatio >= 0.5
        ? {
            ...baseCondition,
            evidenceHash: generateDeterministicSha256Hex(prng),
          }
        : baseCondition;

    conditions.push(conditionItem);
  }

  // 11. GHG activity inputs (Scopes 1, 2, 3)
  const ghgInputs: GhgActivityInput[] = [];
  for (let i = 0; i < budget.ghgInputsCount; i += 1) {
    const template = getItemCyclic(profile.ghgTemplates, i);
    const quantity = round2(
      Math.max(1, template.baseQuantity * budget.scaleMultiplier * prng.nextRange(0.82, 1.24)),
    );
    ghgInputs.push({
      id: `${profile.shortCode}-ghg-${String(i + 1).padStart(2, '0')}`,
      scope: template.scope,
      category: template.category,
      quantity,
      unit: template.unit,
      emissionFactorKgCo2ePerUnit: template.emissionFactorKgCo2ePerUnit,
    });
  }

  // 12. LCA stage inputs (ISO 14040/14044 screening)
  const lcaInputs: LcaStageInput[] = [];
  for (let i = 0; i < budget.lcaStagesCount; i += 1) {
    const template = getItemCyclic(profile.lcaTemplates, i);
    const massKg = round2(
      Math.max(10, template.baseMassKg * budget.scaleMultiplier * prng.nextRange(0.85, 1.2)),
    );
    lcaInputs.push({
      stageName: template.stageName,
      massKg,
      gwpKgCo2ePerKg: round3(template.gwpKgCo2ePerKg * prng.nextRange(0.92, 1.08)),
      waterLitersPerKg: round2(template.waterLitersPerKg * prng.nextRange(0.92, 1.08)),
      energyMjPerKg: round2(template.energyMjPerKg * prng.nextRange(0.92, 1.08)),
    });
  }

  const snapshot: TwinProjectSnapshot = {
    projectId,
    title,
    vertical: params.vertical,
    crsEpsg: profile.crsEpsg,
    updatedAtIso: anchor.iso,
    elements,
    observations,
    conditions,
    ghgInputs,
    lcaInputs,
  };

  let industrialBuildingsCount = 0;
  let industrialWellheadsCount = 0;
  for (const element of elements) {
    if (
      element.family === 'engineered_structure' &&
      element.dimensions.width >= 6 &&
      element.attributes['shellMode'] === 'industrial' &&
      element.attributes['lodTier'] === 'high'
    ) {
      industrialBuildingsCount += 1;
    }
    if (
      element.family === 'monitoring_well' &&
      element.attributes['wellHeadMode'] === 'industrial' &&
      element.attributes['lodTier'] === 'high'
    ) {
      industrialWellheadsCount += 1;
    }
  }

  const nonOverlappingVerified =
    verifyNoBuildingCollisions(elements, DEFAULT_BUILDING_MIN_CLEARANCE_M) &&
    verifyNoSurfaceCollisions(elements, SURFACE_ELEMENT_MIN_CLEARANCE_M);

  return {
    snapshot,
    seed: normalizedSeed,
    highLodSummary: {
      industrialBuildingsCount,
      industrialWellheadsCount,
      nonOverlappingVerified,
    },
  };
}
