// AGPL-3.0-only · Clean-room visual 3-mode (Model / Data / Actions) Studio Workbench & Bottom Status Bar for ecbyts-zero (AT-162).

import { useEffect, useMemo, useState } from 'preact/hooks';
import type {
  AnalyticalObservation,
  RegulatoryMatrix,
  TwinElement,
  TwinElementFamily,
  TwinProjectSnapshot,
} from '../contracts/types.ts';
import { jcsCanonicalize, sha3_256Hex } from '../domain/custodyV2.ts';
import { computeTwinScores } from '../domain/environmentalCalc.ts';
import { evaluateLicenseHealth } from '../domain/licenseHealth.ts';
import { evaluateObservations } from '../domain/normativeCatalog.ts';
import {
  REGIONAL_COST_CATALOG_PRESETS,
  estimateInterventionBudgetFromCatalog,
  formatCurrencyMinorUnits,
  type RegionalCostPresetId,
} from '../domain/operationalParityAndCadAuthoringEngine.ts';
import {
  applyHumanAdjudication,
  buildConsensusMatrix,
  type TuplaxAdjudicatedReport,
  type TuplaxCandidateSet,
  type TuplaxConsensusCell,
  type TuplaxConsensusReport,
  type TuplaxRecord,
} from '../domain/tuplaxConsensusExtractor.ts';
import {
  OPEN_ASSET_FAMILIES_33,
  createElementFromPalette,
  createOpenParameterObservation,
  type ExtendedEnvironmentalMatrix,
} from '../domain/userCustomCasesEngine.ts';
import { CollapsibleSection } from './CollapsibleRegions.tsx';

// ---------------------------------------------------------------------------
// Public Exported Contracts
// ---------------------------------------------------------------------------

export type WorkbenchSectionId =
  | 'model_families'
  | 'data_tuplax'
  | 'data_matrices'
  | 'data_campaigns'
  | 'data_costs'
  | 'actions_orgs';

export type WorkbenchTriadMode = 'model' | 'data' | 'actions';

export type StudioCameraPresetId = 'ISO' | 'TOP' | 'SUBSOLO';

export type EnvironmentalMatrixCode =
  | 'groundwater'
  | 'soil_industrial'
  | 'surface_water'
  | 'sediment'
  | 'air_emissions'
  | 'soil_vapor'
  | 'effluent'
  | 'noise'
  | 'solid_waste'
  | 'biota'
  | 'occupational_ohs';

export interface EnvironmentalMatrixSpec {
  readonly code: EnvironmentalMatrixCode;
  readonly labelPtBr: string;
  readonly shortLabelPtBr: string;
  readonly icon: string;
  readonly color: string;
  readonly defaultUnit: string;
  readonly sampleParameter: string;
  readonly extendedMatrix: ExtendedEnvironmentalMatrix;
  readonly canonicalMatrix: RegulatoryMatrix;
  readonly descriptionPtBr: string;
}

export interface StudioVisualWorkbenchPanelProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly selectedElementId: string | null;
  readonly activeOrgName: string;
  readonly onChangeActiveOrg?: (orgName: string, roleLabel: string) => void;
  readonly onSelectElement?: (elementId: string) => void;
  readonly onCommitSnapshot?: (
    nextSnapshot: TwinProjectSnapshot,
    selectedId?: string | null,
    feedback?: string,
  ) => void;
  readonly onOpenTab?: (tabId: string) => void;
  readonly initialSection?: WorkbenchSectionId;
  readonly onClose?: () => void;
}

export interface StudioBottomStatusBarProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly activeOrgName: string;
  readonly activeOrgRole?: string;
  readonly digestHex?: string;
  readonly hoverCoords?: {
    readonly x: number;
    readonly y: number;
    readonly z: number;
  } | null;
  readonly activeSection?: WorkbenchSectionId | null;
  readonly onOpenWorkbenchSection?: (section: WorkbenchSectionId) => void;
  readonly onSelectCameraPreset?: (preset: StudioCameraPresetId) => void;
}

// ---------------------------------------------------------------------------
// Frozen Catalog: 11 Universal Environmental & Occupational Matrices
// ---------------------------------------------------------------------------

export const ENVIRONMENTAL_MATRICES_11: readonly EnvironmentalMatrixSpec[] = Object.freeze([
  Object.freeze({
    code: 'groundwater',
    labelPtBr: 'Água Subterrânea',
    shortLabelPtBr: 'Subterrânea',
    icon: '≈',
    color: '#24c4c2',
    defaultUnit: 'ug/L',
    sampleParameter: 'Benzeno',
    extendedMatrix: 'groundwater',
    canonicalMatrix: 'groundwater',
    descriptionPtBr: 'Aquíferos freáticos ou confinados, poços de monitoramento e piezômetros.',
  }),
  Object.freeze({
    code: 'soil_industrial',
    labelPtBr: 'Solo Industrial/Residencial',
    shortLabelPtBr: 'Solo',
    icon: '▦',
    color: '#d99b52',
    defaultUnit: 'mg/kg',
    sampleParameter: 'TPH Total',
    extendedMatrix: 'soil_industrial',
    canonicalMatrix: 'soil_industrial',
    descriptionPtBr: 'Camadas superficiais e subsuperficiais em cenários industriais, urbanos ou agrícolas.',
  }),
  Object.freeze({
    code: 'surface_water',
    labelPtBr: 'Água Superficial',
    shortLabelPtBr: 'Superficial',
    icon: '∿',
    color: '#4f9be8',
    defaultUnit: 'mg/L',
    sampleParameter: 'Oxigênio Dissolvido',
    extendedMatrix: 'surface_water_effluent',
    canonicalMatrix: 'groundwater',
    descriptionPtBr: 'Rios, córregos, lagos, nascentes e reservatórios de captação superficial.',
  }),
  Object.freeze({
    code: 'sediment',
    labelPtBr: 'Sedimento',
    shortLabelPtBr: 'Sedimento',
    icon: '▤',
    color: '#a88463',
    defaultUnit: 'mg/kg',
    sampleParameter: 'Chumbo (Pb)',
    extendedMatrix: 'sediment_biota',
    canonicalMatrix: 'soil_agricultural',
    descriptionPtBr: 'Sedimentos de fundo de corpos hídricos, zonas de dragagem e várzeas.',
  }),
  Object.freeze({
    code: 'air_emissions',
    labelPtBr: 'Ar & Emissões',
    shortLabelPtBr: 'Ar & Emissões',
    icon: '☁',
    color: '#7fb5ff',
    defaultUnit: 'ug/m3',
    sampleParameter: 'MP2.5',
    extendedMatrix: 'ambient_air_emission',
    canonicalMatrix: 'soil_industrial',
    descriptionPtBr: 'Qualidade do ar ambiente, chaminés, flares e monitoramento de particulados e gases.',
  }),
  Object.freeze({
    code: 'soil_vapor',
    labelPtBr: 'Vapor do Solo',
    shortLabelPtBr: 'Vapor Solo',
    icon: '♨',
    color: '#b78bfa',
    defaultUnit: 'ug/m3',
    sampleParameter: 'TCE Vapor',
    extendedMatrix: 'ambient_air_emission',
    canonicalMatrix: 'soil_industrial',
    descriptionPtBr: 'Gases em zona vadosa, intrusão de vapores sub-laje e poços de vapor.',
  }),
  Object.freeze({
    code: 'effluent',
    labelPtBr: 'Efluente',
    shortLabelPtBr: 'Efluente',
    icon: '⚗',
    color: '#34b89a',
    defaultUnit: 'mg/L',
    sampleParameter: 'DQO',
    extendedMatrix: 'surface_water_effluent',
    canonicalMatrix: 'groundwater',
    descriptionPtBr: 'Descargas líquidas industriais ou sanitárias, estações de tratamento e reúso.',
  }),
  Object.freeze({
    code: 'noise',
    labelPtBr: 'Ruído Ambiental/Ocupacional',
    shortLabelPtBr: 'Ruído',
    icon: '◎',
    color: '#f0b85b',
    defaultUnit: 'dB(A)',
    sampleParameter: 'LAeq Perimetral',
    extendedMatrix: 'noise_vibration_ohs',
    canonicalMatrix: 'soil_industrial',
    descriptionPtBr: 'Pressão sonora perimetral, vibração estrutural e controle acústico em receptores.',
  }),
  Object.freeze({
    code: 'solid_waste',
    labelPtBr: 'Resíduos Sólidos',
    shortLabelPtBr: 'Resíduos',
    icon: '♻',
    color: '#e07a5f',
    defaultUnit: 'mg/kg',
    sampleParameter: 'Lixiviado Cr(VI)',
    extendedMatrix: 'solid_waste_tailings',
    canonicalMatrix: 'soil_industrial',
    descriptionPtBr: 'Classificação de resíduos, lodo de tratamento, rejeitos minerais e massa lixiviada.',
  }),
  Object.freeze({
    code: 'biota',
    labelPtBr: 'Biota / Flora-Fauna',
    shortLabelPtBr: 'Biota',
    icon: '✦',
    color: '#4ad6a5',
    defaultUnit: 'ug/kg',
    sampleParameter: 'Bioacumulação Hg',
    extendedMatrix: 'sediment_biota',
    canonicalMatrix: 'soil_agricultural',
    descriptionPtBr: 'Cobertura vegetal, indicadores ecológicos, fauna aquática e bioacumulação.',
  }),
  Object.freeze({
    code: 'occupational_ohs',
    labelPtBr: 'Ocupacional / SST',
    shortLabelPtBr: 'SST / OHS',
    icon: '⛨',
    color: '#e86a82',
    defaultUnit: 'ppm',
    sampleParameter: 'Exposição Ocupacional COV',
    extendedMatrix: 'noise_vibration_ohs',
    canonicalMatrix: 'soil_industrial',
    descriptionPtBr: 'Higiene ocupacional, exposição respiratória, sobrecarga térmica e segurança do trabalhador.',
  }),
]);

const MATRIX_BY_CODE: ReadonlyMap<EnvironmentalMatrixCode, EnvironmentalMatrixSpec> = new Map(
  ENVIRONMENTAL_MATRICES_11.map((item) => [item.code, item]),
);

// ---------------------------------------------------------------------------
// Triad Navigation & Family Metadata
// ---------------------------------------------------------------------------

interface SubTabSpec {
  readonly id: WorkbenchSectionId;
  readonly triad: WorkbenchTriadMode;
  readonly labelPtBr: string;
  readonly shortLabelPtBr: string;
  readonly badgePtBr: string;
}

const OPEN_WB_UNIT_SUGGESTIONS: readonly string[] = Object.freeze([
  'ug/L',
  'mg/L',
  'ng/L',
  'mg/kg',
  'ug/kg',
  'ug/m3',
  'mg/Nm³',
  'dB(A)',
  'mm/s',
  'UFC/100mL',
  'ppm',
  '%',
  '°C',
  'pH',
  'tCO2e',
]);

const OPEN_WB_PARAM_SUGGESTIONS: readonly string[] = Object.freeze([
  'Benzeno',
  'Tolueno',
  'PFAS-GenX',
  'TPH Total',
  'Oxigênio Dissolvido',
  'DBO5',
  'DQO',
  'Chumbo (Pb)',
  'MP2.5',
  'TCE Vapor',
  'Ruído LAeq',
  'Microplástico',
  'Temperatura',
  'pH',
  'Lixiviado Cr(VI)',
  'Bioacumulação Hg',
  'Exposição Ocupacional COV',
]);

const WORKBENCH_SUBTABS: readonly SubTabSpec[] = Object.freeze([
  Object.freeze({
    id: 'model_families',
    triad: 'model',
    labelPtBr: 'Elementos & Famílias',
    shortLabelPtBr: 'Modelo 3D',
    badgePtBr: '33 Famílias',
  }),
  Object.freeze({
    id: 'data_tuplax',
    triad: 'data',
    labelPtBr: 'Extrator de Laudos (TUPLAx)',
    shortLabelPtBr: 'Laudos (TUPLAx)',
    badgePtBr: 'Consenso',
  }),
  Object.freeze({
    id: 'data_matrices',
    triad: 'data',
    labelPtBr: 'Outras Matrizes (11)',
    shortLabelPtBr: 'Matrizes (11)',
    badgePtBr: '11 Matrizes',
  }),
  Object.freeze({
    id: 'data_campaigns',
    triad: 'data',
    labelPtBr: 'Campanhas no Tempo (4D)',
    shortLabelPtBr: 'Campanhas',
    badgePtBr: '4D Temporal',
  }),
  Object.freeze({
    id: 'data_costs',
    triad: 'data',
    labelPtBr: 'Estrutura de Custos',
    shortLabelPtBr: 'Custos',
    badgePtBr: 'Donut + ECBT',
  }),
  Object.freeze({
    id: 'actions_orgs',
    triad: 'actions',
    labelPtBr: 'Empresas, Permissões & Ações',
    shortLabelPtBr: 'Equipe & Ações',
    badgePtBr: 'Empresa + Fluxos',
  }),
]);

const TRIAD_META: readonly {
  readonly mode: WorkbenchTriadMode;
  readonly titlePtBr: string;
  readonly subtitlePtBr: string;
  readonly defaultSection: WorkbenchSectionId;
}[] = Object.freeze([
  Object.freeze({
    mode: 'model',
    titlePtBr: 'Modelo 3D',
    subtitlePtBr: 'Cena 3D & 33 Famílias',
    defaultSection: 'model_families',
  }),
  Object.freeze({
    mode: 'data',
    titlePtBr: 'Dados & Laudos',
    subtitlePtBr: 'Laudos · 11 Matrizes · 4D · Custos',
    defaultSection: 'data_tuplax',
  }),
  Object.freeze({
    mode: 'actions',
    titlePtBr: 'Ações & Equipe',
    subtitlePtBr: 'Empresas · Permissões · Atalhos',
    defaultSection: 'actions_orgs',
  }),
]);

function resolveTriadForSection(section: WorkbenchSectionId): WorkbenchTriadMode {
  if (section === 'model_families') return 'model';
  if (section === 'actions_orgs') return 'actions';
  return 'data';
}

const TWIN_FAMILY_META: Readonly<
  Record<TwinElementFamily, { readonly labelPtBr: string; readonly color: string }>
> = Object.freeze({
  monitoring_well: { labelPtBr: 'Poços de Monitoramento', color: '#24c4c2' },
  soil_stratum: { labelPtBr: 'Estratos & Geotecnia', color: '#d99b52' },
  contaminant_plume: { labelPtBr: 'Plumas & Zonas Críticas', color: '#e07a5f' },
  engineered_structure: { labelPtBr: 'Estruturas & Equipamentos', color: '#68a4e3' },
  emission_source: { labelPtBr: 'Fontes de Emissão', color: '#b78bfa' },
  iot_sensor: { labelPtBr: 'Sensores & Telemetria', color: '#e8c46a' },
  sensitive_receptor: { labelPtBr: 'Receptores & Ecologia', color: '#4ad6a5' },
  water_body: { labelPtBr: 'Corpos Hídricos & Efluentes', color: '#4f9be8' },
});

type Family33CategoryId =
  | 'all'
  | 'hydrogeology'
  | 'water_sanitation'
  | 'infrastructure'
  | 'air_telemetry'
  | 'territory_people';

interface Family33CatalogMeta {
  readonly code: (typeof OPEN_ASSET_FAMILIES_33)[number];
  readonly labelPtBr: string;
  readonly category: Exclude<Family33CategoryId, 'all'>;
  readonly categoryLabelPtBr: string;
  readonly color: string;
}

const FAMILY_33_CATEGORY_LABELS: Readonly<Record<Family33CategoryId, string>> = Object.freeze({
  all: 'Todas (33)',
  hydrogeology: 'Subsolo & Hidrogeologia',
  water_sanitation: 'Água & Saneamento',
  infrastructure: 'Infraestrutura & Ativos',
  air_telemetry: 'Ar, Telemetria & Incidentes',
  territory_people: 'Território, Ecologia & Pessoas',
});

const FAMILY_33_DETAIL_MAP: Readonly<
  Record<
    (typeof OPEN_ASSET_FAMILIES_33)[number],
    { readonly labelPtBr: string; readonly category: Exclude<Family33CategoryId, 'all'>; readonly color: string }
  >
> = Object.freeze({
  well: { labelPtBr: 'Poço de Monitoramento', category: 'hydrogeology', color: '#24c4c2' },
  stratum: { labelPtBr: 'Estrato Geológico', category: 'hydrogeology', color: '#d99b52' },
  plume: { labelPtBr: 'Pluma de Contaminação', category: 'hydrogeology', color: '#e07a5f' },
  fault: { labelPtBr: 'Falha Geológica', category: 'hydrogeology', color: '#c87d55' },
  pit: { labelPtBr: 'Cava / Escavação', category: 'hydrogeology', color: '#b5895a' },
  dam: { labelPtBr: 'Barragem / Talude', category: 'hydrogeology', color: '#c49a6c' },
  sample: { labelPtBr: 'Ponto de Amostragem', category: 'hydrogeology', color: '#38bdf8' },
  river: { labelPtBr: 'Rio / Córrego', category: 'water_sanitation', color: '#4f9be8' },
  lake: { labelPtBr: 'Lago / Lagoa', category: 'water_sanitation', color: '#3b82f6' },
  spring: { labelPtBr: 'Nascente', category: 'water_sanitation', color: '#2dd4bf' },
  effluent_point: { labelPtBr: 'Ponto de Efluente', category: 'water_sanitation', color: '#34b89a' },
  treatment_system: { labelPtBr: 'Sistema de Tratamento', category: 'water_sanitation', color: '#0ea5e9' },
  waste_stream: { labelPtBr: 'Fluxo de Resíduos', category: 'water_sanitation', color: '#f97316' },
  building: { labelPtBr: 'Edificação / Galpão', category: 'infrastructure', color: '#68a4e3' },
  equipment: { labelPtBr: 'Equipamento Industrial', category: 'infrastructure', color: '#60a5fa' },
  tank: { labelPtBr: 'Tanque / Reservatório', category: 'infrastructure', color: '#818cf8' },
  vehicle: { labelPtBr: 'Veículo / Frota Móvel', category: 'infrastructure', color: '#f59e0b' },
  infra_linear: { labelPtBr: 'Tubulação / Rede Linear', category: 'infrastructure', color: '#94a3b8' },
  blueprint: { labelPtBr: 'Planta Baixa / CAD', category: 'infrastructure', color: '#64748b' },
  site_project: { labelPtBr: 'Unidade / Empreendimento', category: 'infrastructure', color: '#38bdf8' },
  emission_source: { labelPtBr: 'Fonte de Emissão / Chaminé', category: 'air_telemetry', color: '#b78bfa' },
  atmosphere: { labelPtBr: 'Camada Atmosférica / Ar', category: 'air_telemetry', color: '#93c5fd' },
  sensor: { labelPtBr: 'Sensor IoT / Estação', category: 'air_telemetry', color: '#e8c46a' },
  incident: { labelPtBr: 'Ponto de Ocorrência', category: 'air_telemetry', color: '#ef4444' },
  marker: { labelPtBr: 'Marco Geodésico', category: 'air_telemetry', color: '#fbbf24' },
  habitat: { labelPtBr: 'Habitat / Área Verde', category: 'territory_people', color: '#4ad6a5' },
  individual: { labelPtBr: 'Trabalhador / Receptor', category: 'territory_people', color: '#e86a82' },
  site_area: { labelPtBr: 'Área Operacional', category: 'territory_people', color: '#22c55e' },
  area: { labelPtBr: 'Polígono / Gleba', category: 'territory_people', color: '#10b981' },
  site_zone: { labelPtBr: 'Zona Funcional / Comunidade', category: 'territory_people', color: '#34d399' },
  boundary: { labelPtBr: 'Perímetro / Limite', category: 'territory_people', color: '#cbd5e1' },
  intangible: { labelPtBr: 'Ativo Intangível / Direito', category: 'territory_people', color: '#c084fc' },
  generic: { labelPtBr: 'Elemento Livre Universal', category: 'territory_people', color: '#94a3b8' },
});

const CATALOG_FAMILIES_33: readonly Family33CatalogMeta[] = Object.freeze(
  OPEN_ASSET_FAMILIES_33.map((code) => {
    const detail = FAMILY_33_DETAIL_MAP[code];
    return Object.freeze({
      code,
      labelPtBr: detail.labelPtBr,
      category: detail.category,
      categoryLabelPtBr: FAMILY_33_CATEGORY_LABELS[detail.category],
      color: detail.color,
    });
  }),
);

// ---------------------------------------------------------------------------
// Pure Helpers: TUPLAx Parser, Matrix Classifier, 4D Campaigns, Cost Donut
// ---------------------------------------------------------------------------

const DEFAULT_TUPLAX_REPORT_TEXT = [
  '# Entidade | Matriz | Parametro | Valor (ou <LQ) | Unidade | Extrator | Confianca',
  'PM-01 | groundwater | Benzeno | 18.4 | ug/L | ext-ocr-vision | 0.96',
  'PM-01 | groundwater | Benzeno | 18.5 | ug/L | ext-table-parser | 0.95',
  'PM-01 | groundwater | Benzeno | 18.4 | ug/L | ext-llm-verifier | 0.94',
  'PM-02 | groundwater | Tolueno | <LQ 0.50 | ug/L | ext-ocr-vision | 0.92',
  'PM-02 | groundwater | Tolueno | <LQ 0.50 | ug/L | ext-table-parser | 0.91',
  'PM-02 | groundwater | Tolueno | <LQ 0.50 | ug/L | ext-llm-verifier | 0.93',
  'S-04 | soil_industrial | TPH Total | 412 | mg/kg | ext-ocr-vision | 0.90',
  'S-04 | soil_industrial | TPH Total | 410 | mg/kg | ext-table-parser | 0.92',
  'S-04 | soil_industrial | TPH Total | 414 | mg/kg | ext-llm-verifier | 0.88',
  'VP-03 | soil_vapor | PCE Vapor | 46.0 | ug/m3 | ext-ocr-vision | 0.87',
  'VP-03 | soil_vapor | PCE Vapor | 46.0 | ug/L | ext-table-parser | 0.84',
  'VP-03 | soil_vapor | PCE Vapor | 4.6 | ug/m3 | ext-llm-verifier | 0.79',
  'AR-01 | air_emissions | MP2.5 | 28.5 | ug/m3 | ext-ocr-vision | 0.88',
  'AR-01 | air_emissions | MP2.5 | 41.2 | ug/m3 | ext-table-parser | 0.82',
  'AR-01 | air_emissions | MP2.5 | 19.8 | ug/m3 | ext-llm-verifier | 0.81',
].join('\n');

interface ParsedTuplaxInput {
  readonly candidateSets: readonly TuplaxCandidateSet[];
  readonly matrixByGroupKey: ReadonlyMap<string, EnvironmentalMatrixCode>;
  readonly skippedLines: number;
}

function normalizeMatrixCodeFromToken(raw: string): EnvironmentalMatrixCode {
  const token = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (MATRIX_BY_CODE.has(token as EnvironmentalMatrixCode)) {
    return token as EnvironmentalMatrixCode;
  }
  if (token.includes('vapor') || token.includes('subslab') || token.includes('gases_solo')) {
    return 'soil_vapor';
  }
  if (token.includes('superf') || token.includes('rio') || token.includes('lago')) {
    return 'surface_water';
  }
  if (token.includes('sedim')) return 'sediment';
  if (token.includes('ar') || token.includes('air') || token.includes('emiss')) return 'air_emissions';
  if (token.includes('eflu') || token.includes('efflu') || token.includes('ete')) return 'effluent';
  if (token.includes('ruid') || token.includes('noise') || token.includes('acust')) return 'noise';
  if (token.includes('resid') || token.includes('waste') || token.includes('lodo')) return 'solid_waste';
  if (token.includes('biota') || token.includes('flora') || token.includes('fauna')) return 'biota';
  if (token.includes('sst') || token.includes('ohs') || token.includes('ocup')) return 'occupational_ohs';
  if (token.includes('solo') || token.includes('soil')) return 'soil_industrial';
  return 'groundwater';
}

function parseRawTuplaxLines(rawText: string, projectId: string): ParsedTuplaxInput {
  const byExtractor = new Map<string, TuplaxRecord[]>();
  const matrixByGroupKey = new Map<string, EnvironmentalMatrixCode>();
  let skippedLines = 0;
  const docHash = sha3_256Hex(`tuplax-lab-input:${projectId}`);

  const lines = rawText.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = (lines[i] ?? '').trim();
    if (line.length === 0 || line.startsWith('#')) {
      continue;
    }
    const parts = line.split('|').map((p) => p.trim());
    if (parts.length < 6) {
      skippedLines += 1;
      continue;
    }
    const entityKey = parts[0] ?? '';
    const matrixToken = parts[1] ?? '';
    const parameterKey = parts[2] ?? '';
    const valueRaw = parts[3] ?? '';
    const unit = parts[4] ?? '';
    const extractorId = parts[5] ?? '';
    const confParsed = Number((parts[6] ?? '0.9').replace(',', '.'));
    const confidence =
      Number.isFinite(confParsed) && confParsed >= 0 && confParsed <= 1 ? confParsed : 0.9;

    if (!entityKey || !parameterKey || !valueRaw || !unit || !extractorId) {
      skippedLines += 1;
      continue;
    }

    const isCensored = /^<\s*(?:LQ|LD|LOQ|DL)?/i.test(valueRaw);
    const cleanedNumText = valueRaw
      .replace(/^<\s*(?:LQ|LD|LOQ|DL)?\s*/i, '')
      .replace(',', '.')
      .trim();
    const numVal = Number(cleanedNumText);
    const normalizedValue: number | string = Number.isFinite(numVal) ? numVal : valueRaw;

    const record: TuplaxRecord = {
      tupleId: `tpl-${String(i + 1).padStart(3, '0')}-${extractorId}`,
      documentSha256: docHash,
      pageNumber: 1,
      sourceTableRef: 'Laudo-Analitico-T1',
      entityKey,
      parameterKey,
      normalizedValue,
      unit,
      censored: isCensored,
      ...(isCensored && typeof normalizedValue === 'number' && normalizedValue > 0
        ? { detectionLimit: normalizedValue }
        : {}),
      extractedBy: extractorId,
      confidence,
      rawText: line,
      criticalField: true,
    };

    const list = byExtractor.get(extractorId) ?? [];
    list.push(record);
    byExtractor.set(extractorId, list);

    const groupKey = `${entityKey}::${parameterKey}::p1`;
    if (!matrixByGroupKey.has(groupKey)) {
      matrixByGroupKey.set(groupKey, normalizeMatrixCodeFromToken(matrixToken));
    }
  }

  const candidateSets: TuplaxCandidateSet[] = [...byExtractor.entries()].map(
    ([extractorId, tuples]) => ({
      extractorId,
      extractorWeight: 1,
      tuples,
    }),
  );

  return { candidateSets, matrixByGroupKey, skippedLines };
}

type RtVerdictKind = 'approved' | 'human_review' | 'quarantine';

function resolveRtVerdictForCell(
  cell: TuplaxConsensusCell,
  isAdjudicated: boolean,
): { readonly kind: RtVerdictKind; readonly labelPtBr: string; readonly statusTone: 'compliant' | 'alert_vp' | 'exceeded_vi' } {
  if (isAdjudicated || cell.status === 'unanimous_auto_accepted') {
    return { kind: 'approved', labelPtBr: 'Aprovado', statusTone: 'compliant' };
  }
  if (cell.status === 'majority_accepted_with_note') {
    return { kind: 'approved', labelPtBr: 'Aprovado (Nota)', statusTone: 'compliant' };
  }
  if (
    cell.hasUnitConflict ||
    cell.hasCensorshipConflict ||
    cell.normalizedEntropy > 0.75
  ) {
    return { kind: 'quarantine', labelPtBr: 'Quarentena', statusTone: 'exceeded_vi' };
  }
  return { kind: 'human_review', labelPtBr: 'Revisão Humana', statusTone: 'alert_vp' };
}

function classifyObservationToMatrix11(
  obs: AnalyticalObservation,
  elementsById: ReadonlyMap<string, TwinElement>,
): EnvironmentalMatrixCode {
  const el = elementsById.get(obs.elementId);
  if (el !== undefined) {
    const taggedDirect = el.attributes[`obsMatrix11_${obs.id}`];
    if (
      typeof taggedDirect === 'string' &&
      MATRIX_BY_CODE.has(taggedDirect as EnvironmentalMatrixCode)
    ) {
      return taggedDirect as EnvironmentalMatrixCode;
    }
    const paramMatrix11 = el.attributes[`openParam_${obs.substanceKey.slice(0, 32)}_matrix11`];
    if (
      typeof paramMatrix11 === 'string' &&
      MATRIX_BY_CODE.has(paramMatrix11 as EnvironmentalMatrixCode)
    ) {
      return paramMatrix11 as EnvironmentalMatrixCode;
    }
  }

  const key = `${obs.substanceKey} ${obs.campaignCode}`.toLowerCase();
  if (key.includes('vapor') || key.includes('subslab')) return 'soil_vapor';
  if (key.includes('mp2') || key.includes('mp10') || key.includes('nox') || key.includes('so2') || key.includes('ar_')) {
    return 'air_emissions';
  }
  if (key.includes('ruido') || key.includes('laeq') || key.includes('noise') || key.includes('decibel')) {
    return 'noise';
  }
  if (key.includes('ibutg') || key.includes('sst') || key.includes('ohs') || key.includes('ocupacional')) {
    return 'occupational_ohs';
  }
  if (key.includes('dqo') || key.includes('dbo') || key.includes('efluente') || key.includes('effluent')) {
    return 'effluent';
  }
  if (key.includes('sediment')) return 'sediment';
  if (key.includes('biota') || key.includes('flora') || key.includes('fauna') || key.includes('bioacum')) {
    return 'biota';
  }
  if (key.includes('residuo') || key.includes('lixiviado') || key.includes('lodo') || key.includes('waste')) {
    return 'solid_waste';
  }
  if (key.includes('oxigenio') || key.includes('superficial') || el?.family === 'water_body') {
    return 'surface_water';
  }
  if (el?.family === 'emission_source') {
    return 'air_emissions';
  }
  if (obs.matrix === 'groundwater') {
    return 'groundwater';
  }
  return 'soil_industrial';
}

interface CampaignTimelineNode {
  readonly code: string;
  readonly dateIso: string;
  readonly sampleCount: number;
  readonly meanConc: number;
  readonly peakConc: number;
  readonly sourceKind: 'measured' | 'synthetic_comparison';
  readonly observations: readonly AnalyticalObservation[];
}

function buildCampaignTimeline4D(
  observations: readonly AnalyticalObservation[],
): readonly CampaignTimelineNode[] {
  const byCampaign = new Map<string, AnalyticalObservation[]>();
  for (const obs of observations) {
    const code = obs.campaignCode.trim() || 'C1';
    const list = byCampaign.get(code) ?? [];
    list.push(obs);
    byCampaign.set(code, list);
  }

  const realNodes: CampaignTimelineNode[] = [...byCampaign.entries()]
    .map(([code, list]) => {
      const sortedDates = list.map((o) => o.sampledAtIso).sort();
      const dateIso = sortedDates[0] ?? '2026-01-15T12:00:00.000Z';
      let sum = 0;
      let peak = 0;
      for (const item of list) {
        const val = item.belowDetectionLimit === true ? item.concentration * 0.5 : item.concentration;
        sum += val;
        if (val > peak) peak = val;
      }
      const meanConc = list.length > 0 ? Math.round((sum / list.length) * 100) / 100 : 0;
      return {
        code,
        dateIso,
        sampleCount: list.length,
        meanConc,
        peakConc: Math.round(peak * 100) / 100,
        sourceKind: 'measured' as const,
        observations: list,
      };
    })
    .sort((a, b) => a.dateIso.localeCompare(b.dateIso));

  if (realNodes.length >= 4) {
    return realNodes;
  }

  // Augment up to 4 reference comparison campaigns (C1..C4) when snapshot has fewer campaigns
  const anchor = realNodes[realNodes.length - 1];
  const basePeak = anchor !== undefined && anchor.peakConc > 0 ? anchor.peakConc : 42;
  const baseMean = anchor !== undefined && anchor.meanConc > 0 ? anchor.meanConc : 16;
  const baseSamples = anchor !== undefined && anchor.sampleCount > 0 ? anchor.sampleCount : 4;
  const baseDateMs = anchor !== undefined && Number.isFinite(Date.parse(anchor.dateIso))
    ? Date.parse(anchor.dateIso)
    : Date.parse('2026-01-15T12:00:00.000Z');

  const syntheticMultipliers = [1.22, 1.08, 0.94, 0.78] as const;
  const combined: CampaignTimelineNode[] = [...realNodes];
  const existingCodes = new Set(combined.map((c) => c.code.toUpperCase()));

  let seq = 1;
  while (combined.length < 4) {
    let candidateCode = `C${String(seq)}`;
    while (existingCodes.has(candidateCode.toUpperCase())) {
      seq += 1;
      candidateCode = `C${String(seq)}`;
    }
    existingCodes.add(candidateCode.toUpperCase());
    const idx = combined.length;
    const mult = syntheticMultipliers[idx] ?? 0.85;
    const offsetDays = (idx + 1) * 90;
    const iso = new Date(baseDateMs + offsetDays * 86_400_000).toISOString();
    combined.push({
      code: candidateCode,
      dateIso: iso,
      sampleCount: baseSamples,
      meanConc: Math.round(baseMean * mult * 100) / 100,
      peakConc: Math.round(basePeak * mult * 100) / 100,
      sourceKind: 'synthetic_comparison',
      observations: [],
    });
    seq += 1;
  }

  return combined;
}

type TrendDirection = 'rising' | 'stable' | 'falling';

function computeSeriesTrend(values: readonly number[]): {
  readonly direction: TrendDirection;
  readonly labelPtBr: string;
  readonly deltaPct: number;
  readonly statusTone: 'compliant' | 'alert_vp' | 'exceeded_vi';
} {
  if (values.length < 2) {
    return { direction: 'stable', labelPtBr: 'Estável', deltaPct: 0, statusTone: 'alert_vp' };
  }
  const first = values[0] ?? 0;
  const last = values[values.length - 1] ?? 0;
  const denom = Math.max(Math.abs(first), 0.001);
  const deltaPct = Math.round(((last - first) / denom) * 1000) / 10;
  if (deltaPct > 8) {
    return { direction: 'rising', labelPtBr: 'Subindo', deltaPct, statusTone: 'exceeded_vi' };
  }
  if (deltaPct < -8) {
    return { direction: 'falling', labelPtBr: 'Caindo', deltaPct, statusTone: 'compliant' };
  }
  return { direction: 'stable', labelPtBr: 'Estável', deltaPct, statusTone: 'alert_vp' };
}

interface CostBucketSlice {
  readonly id:
    | 'investigation'
    | 'laboratory'
    | 'remediation_capex'
    | 'monitoring_opex'
    | 'engineering_rt'
    | 'contingency';
  readonly labelPtBr: string;
  readonly cents: number;
  readonly pct: number;
  readonly color: string;
}

interface WorkspaceOrgRecord {
  readonly id: string;
  readonly name: string;
  readonly roleLabel: 'Owner' | 'RT' | 'Analista' | 'Leitor';
  readonly memberCount: number;
  readonly isolationLabel: string;
  readonly scopeNotePtBr: string;
}

const DEFAULT_WORKSPACES: readonly WorkspaceOrgRecord[] = Object.freeze([
  Object.freeze({
    id: 'org-local-personal',
    name: 'Org Pessoal Local',
    roleLabel: 'Owner',
    memberCount: 1,
    isolationLabel: 'FORCE RLS · Cofre Local',
    scopeNotePtBr: 'Espaço individual offline-first com assinatura local de trilha .ecbt v2.',
  }),
  Object.freeze({
    id: 'org-env-consulting',
    name: 'Consultoria Ambiental',
    roleLabel: 'RT',
    memberCount: 8,
    isolationLabel: 'FORCE RLS · Multi-Projeto',
    scopeNotePtBr: 'Equipe técnica com revisão por Responsável Técnico (RT) e custódia compartilhada.',
  }),
  Object.freeze({
    id: 'org-industrial-multisite',
    name: 'Operação Industrial Multi-Site',
    roleLabel: 'Analista',
    memberCount: 24,
    isolationLabel: 'FORCE RLS · Multi-Site Isolado',
    scopeNotePtBr: 'Governança corporativa com segregação de unidades, licenças e portfólio consolidado.',
  }),
]);

// ---------------------------------------------------------------------------
// Pure SVG Visual Micro-Components (CSP style-src 'self' safe)
// ---------------------------------------------------------------------------

function ColorDotSvg(props: { readonly color: string; readonly size?: number }) {
  const size = props.size ?? 10;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="6" cy="6" r="5" fill={props.color} />
    </svg>
  );
}

function ConsensusBarSvg(props: { readonly pct: number }) {
  const clamped = Math.max(0, Math.min(100, props.pct));
  const fillColor = clamped >= 85 ? '#4ad6a5' : clamped >= 60 ? '#e8c46a' : '#c85a5a';
  const fillWidth = Math.round((clamped / 100) * 88);
  return (
    <svg
      width="88"
      height="10"
      viewBox="0 0 88 10"
      role="img"
      aria-label={`Consenso ${clamped.toFixed(0)}%`}
    >
      <rect x="0" y="1" width="88" height="8" rx="4" fill="#1c2733" />
      <rect x="0" y="1" width={fillWidth} height="8" rx="4" fill={fillColor} />
    </svg>
  );
}

function ProportionalBarSvg(props: { readonly pct: number; readonly color: string; readonly label: string }) {
  const clamped = Math.max(0, Math.min(100, props.pct));
  const widthUnits = Math.max(clamped > 0 ? 3 : 0, Math.round(clamped * 2));
  return (
    <svg
      width="100%"
      height="10"
      viewBox="0 0 200 10"
      preserveAspectRatio="none"
      role="img"
      aria-label={`${props.label}: ${clamped.toFixed(1)}%`}
    >
      <rect x="0" y="1" width="200" height="8" rx="4" fill="#1c2733" />
      <rect x="0" y="1" width={widthUnits} height="8" rx="4" fill={props.color} />
    </svg>
  );
}

function CostDonutChartSvg(props: {
  readonly slices: readonly CostBucketSlice[];
  readonly totalFormatted: string;
  readonly currencyCode: string;
  readonly activeSliceId: string | null;
  readonly onSelectSlice: (id: string) => void;
}) {
  const radius = 74;
  const circumference = 2 * Math.PI * radius;
  let cumulativeFraction = 0;

  return (
    <svg
      width="220"
      height="220"
      viewBox="0 0 220 220"
      role="img"
      aria-label={`Estrutura de custos total ${props.totalFormatted}`}
    >
      <circle
        cx="110"
        cy="110"
        r={radius}
        fill="none"
        stroke="#1c2733"
        stroke-width="26"
      />
      {props.slices.map((slice) => {
        const fraction = Math.max(0, Math.min(1, slice.pct / 100));
        const dashLength = fraction * circumference;
        const gapLength = Math.max(0, circumference - dashLength);
        const offset = -cumulativeFraction * circumference;
        cumulativeFraction += fraction;
        if (dashLength <= 0.1) {
          return null;
        }
        const isHighlighted = props.activeSliceId === slice.id;
        return (
          <circle
            key={slice.id}
            cx="110"
            cy="110"
            r={radius}
            fill="none"
            stroke={slice.color}
            stroke-width={isHighlighted ? '31' : '26'}
            stroke-dasharray={`${dashLength.toFixed(2)} ${gapLength.toFixed(2)}`}
            stroke-dashoffset={offset.toFixed(2)}
            transform="rotate(-90 110 110)"
            onClick={() => props.onSelectSlice(slice.id)}
          >
            <title>
              {slice.labelPtBr}: {slice.pct.toFixed(1)}%
            </title>
          </circle>
        );
      })}
      <text
        x="110"
        y="102"
        text-anchor="middle"
        fill="#93acc0"
        font-size="11"
        font-weight="600"
      >
        ORÇAMENTO ({props.currencyCode})
      </text>
      <text
        x="110"
        y="122"
        text-anchor="middle"
        fill="#eef6f8"
        font-size="13"
        font-weight="700"
      >
        {props.totalFormatted}
      </text>
    </svg>
  );
}

function CampaignSparklineSvg(props: {
  readonly nodes: readonly CampaignTimelineNode[];
  readonly activeIndex: number;
  readonly onSelectIndex: (index: number) => void;
}) {
  const width = 440;
  const height = 84;
  const padX = 36;
  const padY = 18;
  const maxPeak = Math.max(
    1,
    ...props.nodes.map((node) => Math.max(node.peakConc, node.meanConc)),
  );
  const count = Math.max(1, props.nodes.length);

  const coords = props.nodes.map((node, index) => {
    const x =
      count === 1
        ? width / 2
        : padX + (index / (count - 1)) * (width - padX * 2);
    const yPeak =
      height - padY - (node.peakConc / maxPeak) * (height - padY * 2);
    return { x, y: yPeak, node, index };
  });

  const polylinePoints = coords.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');

  return (
    <svg
      width="100%"
      height="84"
      viewBox={`0 0 ${String(width)} ${String(height)}`}
      role="img"
      aria-label="Evolução temporal das campanhas 4D"
    >
      <line
        x1={padX}
        y1={height - padY}
        x2={width - padX}
        y2={height - padY}
        stroke="#253646"
        stroke-width="1"
      />
      {coords.length >= 2 && (
        <polyline
          fill="none"
          stroke="#24c4c2"
          stroke-width="2.5"
          points={polylinePoints}
        />
      )}
      {coords.map((pt) => {
        const isActive = pt.index === props.activeIndex;
        return (
          <g key={pt.node.code} onClick={() => props.onSelectIndex(pt.index)}>
            {isActive && (
              <circle
                cx={pt.x}
                cy={pt.y}
                r="11"
                fill="none"
                stroke="#4ad6a5"
                stroke-width="2"
              />
            )}
            <circle
              cx={pt.x}
              cy={pt.y}
              r={isActive ? '6' : '4.5'}
              fill={pt.node.sourceKind === 'measured' ? '#24c4c2' : '#e8c46a'}
            />
            <text
              x={pt.x}
              y={height - 3}
              text-anchor="middle"
              fill={isActive ? '#eef6f8' : '#93acc0'}
              font-size="10"
              font-weight={isActive ? '700' : '500'}
            >
              {pt.node.code}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Component 1: StudioVisualWorkbenchPanel
// ---------------------------------------------------------------------------

export function StudioVisualWorkbenchPanel(props: StudioVisualWorkbenchPanelProps) {
  const {
    snapshot,
    selectedElementId,
    activeOrgName,
    onChangeActiveOrg,
    onSelectElement,
    onCommitSnapshot,
    onOpenTab,
    initialSection = 'model_families',
    onClose,
  } = props;

  const [activeSection, setActiveSection] = useState<WorkbenchSectionId>(initialSection);
  const [feedbackBanner, setFeedbackBanner] = useState<string>('');
  const [feedbackTone, setFeedbackTone] = useState<'ok' | 'warn'>('ok');

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  const activeTriad = resolveTriadForSection(activeSection);

  // --- Model tab state ---
  const [family33Category, setFamily33Category] = useState<Family33CategoryId>('all');
  const [catalog33Expanded, setCatalog33Expanded] = useState<boolean>(false);
  const [family33Search, setFamily33Search] = useState<string>('');

  // --- TUPLAx tab state ---
  const [tuplaxRawInput, setTuplaxRawInput] = useState<string>(DEFAULT_TUPLAX_REPORT_TEXT);
  const [adjudicatedReport, setAdjudicatedReport] = useState<TuplaxAdjudicatedReport | null>(null);
  const [reviewerName, setReviewerName] = useState<string>('Responsável Técnico (RT)');

  // --- Matrices (11) tab state ---
  const [selectedMatrixFilter, setSelectedMatrixFilter] = useState<EnvironmentalMatrixCode | 'all'>('all');
  const [formMatrixCode, setFormMatrixCode] = useState<EnvironmentalMatrixCode>('surface_water');
  const [formElementId, setFormElementId] = useState<string>(snapshot.elements[0]?.id ?? '');
  const [formParamName, setFormParamName] = useState<string>('Oxigênio Dissolvido');
  const [formValue, setFormValue] = useState<string>('6.4');
  const [formUnit, setFormUnit] = useState<string>('mg/L');
  const [formBelowLq, setFormBelowLq] = useState<boolean>(false);
  const [formCustomLimit, setFormCustomLimit] = useState<string>('5.0');
  const [formCampaignCode, setFormCampaignCode] = useState<string>('C-MATRIZ-01');

  useEffect(() => {
    const validIds = new Set(snapshot.elements.map((e) => e.id));
    if (!validIds.has(formElementId)) {
      setFormElementId(snapshot.elements[0]?.id ?? '');
    }
  }, [snapshot.elements, formElementId]);

  // --- Campaigns 4D tab state (open free-text inputs) ---
  const [activeCampaignIndex, setActiveCampaignIndex] = useState<number>(0);
  const [isPlaying4D, setIsPlaying4D] = useState<boolean>(false);
  const [campaignNewCode, setCampaignNewCode] = useState<string>('');
  const [campaignNewParam, setCampaignNewParam] = useState<string>('');
  const [campaignNewUnit, setCampaignNewUnit] = useState<string>('');
  const [campaignNewValue, setCampaignNewValue] = useState<string>('');

  const openCampaignSuggestions = useMemo(() => {
    const seen = new Set<string>(['C1-2026', 'C2-2026', 'C3-2026', 'Pós-Remediação', 'Baseline']);
    for (const obs of snapshot.observations) {
      const code = obs.campaignCode.trim();
      if (code.length > 0) seen.add(code);
    }
    return [...seen];
  }, [snapshot.observations]);

  // --- Costs tab state ---
  const [costPresetId, setCostPresetId] = useState<RegionalCostPresetId>('BR_BRL');
  const [contingencyPct, setContingencyPct] = useState<number>(15);
  const [highlightedCostSlice, setHighlightedCostSlice] = useState<string | null>(null);
  const [costQuantities, setCostQuantities] = useState<Readonly<Record<string, number>>>(() => ({
    drilling_borehole: Math.max(40, snapshot.elements.length * 12),
    monitoring_well_construction: Math.max(
      4,
      snapshot.elements.filter((e) => e.family === 'monitoring_well').length || 4,
    ),
    groundwater_analytical_suite: Math.max(12, snapshot.observations.length * 2 || 12),
    soil_excavation_disposal: 180,
    pump_and_treat_capex: 1,
    pump_and_treat_opex: 12,
    isco_injection: 120,
    bioremediation_enhanced: 90,
    rt_technical_reporting: 3,
  }));

  // --- Actions / Orgs tab state ---
  const [workspaces, setWorkspaces] = useState<readonly WorkspaceOrgRecord[]>(DEFAULT_WORKSPACES);
  const [newOrgName, setNewOrgName] = useState<string>('');
  const [newOrgRole, setNewOrgRole] = useState<WorkspaceOrgRecord['roleLabel']>('Owner');

  // --- Derived memos ---
  const elementsById = useMemo(
    () => new Map<string, TwinElement>(snapshot.elements.map((el) => [el.id, el])),
    [snapshot.elements],
  );

  const groupedActiveFamilies = useMemo(() => {
    const map = new Map<TwinElementFamily, TwinElement[]>();
    for (const el of snapshot.elements) {
      const list = map.get(el.family) ?? [];
      list.push(el);
      map.set(el.family, list);
    }
    return [...map.entries()];
  }, [snapshot.elements]);

  const filteredFamilies33 = useMemo(() => {
    const query = family33Search.trim().toLowerCase();
    return CATALOG_FAMILIES_33.filter((entry) => {
      if (family33Category !== 'all' && entry.category !== family33Category) {
        return false;
      }
      if (query.length === 0) {
        return true;
      }
      return (
        entry.labelPtBr.toLowerCase().includes(query) ||
        entry.code.toLowerCase().includes(query) ||
        entry.categoryLabelPtBr.toLowerCase().includes(query)
      );
    });
  }, [family33Category, family33Search]);

  const tuplaxParsed = useMemo(
    () => parseRawTuplaxLines(tuplaxRawInput, snapshot.projectId),
    [tuplaxRawInput, snapshot.projectId],
  );

  const tuplaxBaseReport = useMemo<TuplaxConsensusReport | null>(() => {
    if (tuplaxParsed.candidateSets.length === 0) {
      return null;
    }
    try {
      return buildConsensusMatrix(tuplaxParsed.candidateSets);
    } catch {
      return null;
    }
  }, [tuplaxParsed.candidateSets]);

  // Reset human adjudication trail if raw lab input changes
  useEffect(() => {
    setAdjudicatedReport(null);
  }, [tuplaxRawInput]);

  const adjudicatedGroupKeys = useMemo(() => {
    const set = new Set<string>();
    if (adjudicatedReport !== null) {
      for (const entry of adjudicatedReport.adjudicationTrail) {
        set.add(entry.groupKey);
      }
    }
    return set;
  }, [adjudicatedReport]);

  const tuplaxMeanConsensusPct = useMemo(() => {
    if (tuplaxBaseReport === null || tuplaxBaseReport.cells.length === 0) {
      return 0;
    }
    const sum = tuplaxBaseReport.cells.reduce((acc, cell) => acc + cell.leadingWeightShare * 100, 0);
    return Math.round((sum / tuplaxBaseReport.cells.length) * 10) / 10;
  }, [tuplaxBaseReport]);

  const matrix11Counts = useMemo(() => {
    const counts = new Map<EnvironmentalMatrixCode, number>();
    for (const m of ENVIRONMENTAL_MATRICES_11) {
      counts.set(m.code, 0);
    }
    for (const obs of snapshot.observations) {
      const code = classifyObservationToMatrix11(obs, elementsById);
      counts.set(code, (counts.get(code) ?? 0) + 1);
    }
    return counts;
  }, [snapshot.observations, elementsById]);

  const filteredObservations = useMemo(() => {
    return snapshot.observations.filter((obs) => {
      if (selectedMatrixFilter === 'all') {
        return true;
      }
      return classifyObservationToMatrix11(obs, elementsById) === selectedMatrixFilter;
    });
  }, [snapshot.observations, elementsById, selectedMatrixFilter]);

  const campaignNodes = useMemo(
    () => buildCampaignTimeline4D(snapshot.observations),
    [snapshot.observations],
  );

  useEffect(() => {
    if (activeCampaignIndex >= campaignNodes.length) {
      setActiveCampaignIndex(Math.max(0, campaignNodes.length - 1));
    }
  }, [campaignNodes.length, activeCampaignIndex]);

  useEffect(() => {
    if (!isPlaying4D || campaignNodes.length <= 1) {
      return;
    }
    const timer = globalThis.setInterval(() => {
      setActiveCampaignIndex((prev) => (prev + 1) % campaignNodes.length);
    }, 1400);
    return () => {
      globalThis.clearInterval(timer);
    };
  }, [isPlaying4D, campaignNodes.length]);

  const campaignPeakTrend = useMemo(
    () => computeSeriesTrend(campaignNodes.map((n) => n.peakConc)),
    [campaignNodes],
  );

  const campaignMeanTrend = useMemo(
    () => computeSeriesTrend(campaignNodes.map((n) => n.meanConc)),
    [campaignNodes],
  );

  const activeCampaignNode = campaignNodes[activeCampaignIndex] ?? campaignNodes[0] ?? null;

  const costPreset = REGIONAL_COST_CATALOG_PRESETS[costPresetId];

  const budgetResult = useMemo(() => {
    const lines = costPreset.items.map((item) => ({
      itemCode: item.itemCode,
      quantity: Math.max(0, costQuantities[item.itemCode] ?? 0),
    }));
    return estimateInterventionBudgetFromCatalog({
      presetId: costPresetId,
      lines,
      contingencyPct,
      taxPct: 0,
    });
  }, [costPreset, costPresetId, costQuantities, contingencyPct]);

  const costSlices = useMemo<readonly CostBucketSlice[]>(() => {
    if (!budgetResult.ok) {
      return [];
    }
    const est = budgetResult.estimate;
    const total = Math.max(1, est.grandTotalCents);
    let remediationCapexCents = 0;
    let monitoringOpexCents = 0;

    for (const line of est.lineItems) {
      if (line.itemCode === 'pump_and_treat_opex') {
        monitoringOpexCents += line.subtotalCents;
      } else if (
        line.category === 'active_remediation' ||
        line.category === 'excavation_disposal'
      ) {
        remediationCapexCents += line.subtotalCents;
      }
    }

    const rawBuckets: readonly {
      readonly id: CostBucketSlice['id'];
      readonly labelPtBr: string;
      readonly cents: number;
      readonly color: string;
    }[] = [
      {
        id: 'investigation',
        labelPtBr: 'Investigação / Sondagens',
        cents: est.byCategoryCents.investigation,
        color: '#24c4c2',
      },
      {
        id: 'laboratory',
        labelPtBr: 'Laboratório',
        cents: est.byCategoryCents.laboratory,
        color: '#4f9be8',
      },
      {
        id: 'remediation_capex',
        labelPtBr: 'Remediação CAPEX',
        cents: remediationCapexCents,
        color: '#e07a5f',
      },
      {
        id: 'monitoring_opex',
        labelPtBr: 'Monitoramento OPEX',
        cents: monitoringOpexCents,
        color: '#b78bfa',
      },
      {
        id: 'engineering_rt',
        labelPtBr: 'Engenharia / RT',
        cents: est.byCategoryCents.engineering_rt,
        color: '#4ad6a5',
      },
      {
        id: 'contingency',
        labelPtBr: 'Contingência',
        cents: est.contingencyCents,
        color: '#e8c46a',
      },
    ];

    return rawBuckets.map((bucket) => ({
      ...bucket,
      pct: Math.round((bucket.cents / total) * 1000) / 10,
    }));
  }, [budgetResult]);

  const twinScores = useMemo(() => {
    const verdicts = evaluateObservations(snapshot.observations);
    const licenseHealth = evaluateLicenseHealth(snapshot.conditions);
    return computeTwinScores(verdicts, licenseHealth);
  }, [snapshot.observations, snapshot.conditions]);

  // --- Action Handlers ---

  function handleSelectTriad(mode: WorkbenchTriadMode): void {
    const found = TRIAD_META.find((item) => item.mode === mode);
    if (found !== undefined) {
      setActiveSection(found.defaultSection);
    }
  }

  function handleAddFamily33ToScene(familyCode: (typeof OPEN_ASSET_FAMILIES_33)[number]): void {
    try {
      const detail = FAMILY_33_DETAIL_MAP[familyCode];
      const res = createElementFromPalette(snapshot, {
        presetId: familyCode,
        customLabel: `${detail.labelPtBr} ${String(snapshot.elements.length + 1).padStart(2, '0')}`,
        updatedAtIso: new Date().toISOString(),
      });
      const msg = `Elemento "${res.createdElement.label}" (${familyCode}) adicionado à cena 3D.`;
      onCommitSnapshot?.(res.nextSnapshot, res.createdElement.id, msg);
      setFeedbackTone('ok');
      setFeedbackBanner(msg);
    } catch (err) {
      setFeedbackTone('warn');
      setFeedbackBanner(err instanceof Error ? err.message : 'Não foi possível adicionar elemento.');
    }
  }

  function handleQuickAdjudicateCell(cell: TuplaxConsensusCell): void {
    const base = adjudicatedReport ?? tuplaxBaseReport;
    if (base === null) return;
    const leading = cell.clusters[0];
    if (leading === undefined) return;
    const next = applyHumanAdjudication(base, [
      {
        groupKey: cell.groupKey,
        chosenValue: leading.representativeValue,
        chosenUnit: leading.unit,
        chosenCensored: leading.censored,
        ...(leading.detectionLimit !== undefined
          ? { chosenDetectionLimit: leading.detectionLimit }
          : {}),
        reviewerName: reviewerName.trim() || 'Responsável Técnico (RT)',
        justification: `Conferência direta do laudo original pelo RT para ${cell.entityKey} / ${cell.parameterKey}.`,
        reviewedAtIso: new Date().toISOString(),
      },
    ]);
    setAdjudicatedReport(next);
    setFeedbackTone('ok');
    setFeedbackBanner(
      `Tupla ${cell.entityKey} · ${cell.parameterKey} adjudicada com trilha SHA3-256 (${next.trailHeadHash.slice(0, 12)}).`,
    );
  }

  function handleSelectMatrixCard(code: EnvironmentalMatrixCode): void {
    const spec = MATRIX_BY_CODE.get(code);
    setSelectedMatrixFilter((prev) => (prev === code ? 'all' : code));
    setFormMatrixCode(code);
    if (spec !== undefined) {
      setFormParamName(spec.sampleParameter);
      setFormUnit(spec.defaultUnit);
    }
  }

  function handleAddMatrixObservation(event: Event): void {
    event.preventDefault();
    const spec = MATRIX_BY_CODE.get(formMatrixCode);
    if (spec === undefined) return;
    if (!formElementId) {
      setFeedbackTone('warn');
      setFeedbackBanner('Adicione ou selecione um elemento na cena antes de registrar uma medição.');
      return;
    }

    const rawValueText = formValue.trim();
    const startsCensored = /^<\s*(?:LQ|LD|LOQ|DL)?/i.test(rawValueText);
    const effectiveBelowLq = formBelowLq || startsCensored;
    const cleanedNumText = rawValueText
      .replace(/^<\s*(?:LQ|LD|LOQ|DL)?\s*/i, '')
      .replace(',', '.')
      .trim();
    const parsedConcentration = Number(cleanedNumText);
    if (!Number.isFinite(parsedConcentration) || parsedConcentration < 0) {
      setFeedbackTone('warn');
      setFeedbackBanner('Informe um valor numérico válido (>= 0, ex.: 6,4 ou <0,5) para a medição.');
      return;
    }
    if (effectiveBelowLq && parsedConcentration <= 0) {
      setFeedbackTone('warn');
      setFeedbackBanner('Para resultados <LQ, informe o limite de quantificação positivo (> 0).');
      return;
    }

    const parsedLimit =
      formCustomLimit.trim().length > 0 ? Number(formCustomLimit.replace(',', '.')) : undefined;

    try {
      const res = createOpenParameterObservation(snapshot, {
        elementId: formElementId,
        parameterName: formParamName.trim() || spec.sampleParameter,
        concentration: parsedConcentration,
        unit: formUnit.trim() || spec.defaultUnit,
        matrix: spec.extendedMatrix,
        ...(parsedLimit !== undefined && Number.isFinite(parsedLimit) && parsedLimit > 0
          ? { customLimitValue: parsedLimit }
          : {}),
        campaignCode: formCampaignCode.trim() || 'C-MATRIZ-01',
        sampledAtIso: new Date().toISOString(),
        belowDetectionLimit: effectiveBelowLq,
      });

      // Tag exact 11-matrix classification on target element attributes immutably
      const enrichedElements = res.nextSnapshot.elements.map((el) => {
        if (el.id !== formElementId) {
          return el;
        }
        return Object.freeze({
          ...el,
          attributes: Object.freeze({
            ...el.attributes,
            [`obsMatrix11_${res.observation.id}`]: spec.code,
            [`obsUnit_${res.observation.id}`]: res.metadata.displayUnit,
            [`openParam_${res.metadata.substanceKey.slice(0, 32)}_matrix11`]: spec.code,
          }),
        });
      });

      const finalSnapshot: TwinProjectSnapshot = Object.freeze({
        ...res.nextSnapshot,
        elements: Object.freeze(enrichedElements),
      });

      const msg = `Medição "${res.metadata.parameterName}" (${effectiveBelowLq ? '<LQ ' : ''}${String(parsedConcentration)} ${res.metadata.displayUnit}) registrada em ${spec.labelPtBr} (${res.observation.campaignCode}).`;
      onCommitSnapshot?.(finalSnapshot, formElementId, msg);
      setSelectedMatrixFilter(spec.code);
      setFeedbackTone('ok');
      setFeedbackBanner(msg);
    } catch (err) {
      setFeedbackTone('warn');
      setFeedbackBanner(err instanceof Error ? err.message : 'Erro ao registrar medição.');
    }
  }

  function handleAddNewCampaign4D(): void {
    const targetElements =
      snapshot.elements.filter((el) => el.family === 'monitoring_well').length > 0
        ? snapshot.elements.filter((el) => el.family === 'monitoring_well').slice(0, 2)
        : snapshot.elements.slice(0, 2);

    if (targetElements.length === 0) {
      setFeedbackTone('warn');
      setFeedbackBanner('Adicione ao menos 1 elemento na cena para registrar uma nova campanha 4D.');
      return;
    }

    const nextSeq = campaignNodes.length + 1;
    const nextCode = campaignNewCode.trim() || `C${String(nextSeq)}`;
    const latestNode = campaignNodes[campaignNodes.length - 1];
    const latestDateMs =
      latestNode !== undefined && Number.isFinite(Date.parse(latestNode.dateIso))
        ? Date.parse(latestNode.dateIso)
        : Date.now();
    const nextDateIso = new Date(latestDateMs + 90 * 86_400_000).toISOString();
    const latestObs = snapshot.observations[snapshot.observations.length - 1];

    const customParam = campaignNewParam.trim();
    const customUnit = campaignNewUnit.trim();
    const rawVal = campaignNewValue.trim();
    const valCensored = /^<\s*(?:LQ|LD|LOQ|DL)?/i.test(rawVal);
    const parsedVal =
      rawVal.length > 0
        ? Number(rawVal.replace(/^<\s*(?:LQ|LD|LOQ|DL)?\s*/i, '').replace(',', '.').trim())
        : Number.NaN;
    const baseConc =
      Number.isFinite(parsedVal) && parsedVal >= 0
        ? parsedVal
        : latestObs !== undefined && Number.isFinite(latestObs.concentration)
          ? Math.max(0.5, Math.round(latestObs.concentration * 0.86 * 100) / 100)
          : 12.5;

    if (customParam.length > 0 || customUnit.length > 0) {
      let rollingSnap = snapshot;
      const paramToUse = customParam || latestObs?.substanceKey || 'Benzeno';
      const unitToUse = customUnit || latestObs?.unit || 'ug/L';
      try {
        for (let i = 0; i < targetElements.length; i += 1) {
          const el = targetElements[i];
          if (el === undefined) continue;
          const res = createOpenParameterObservation(rollingSnap, {
            elementId: el.id,
            parameterName: paramToUse,
            concentration: Math.round(baseConc * (i === 0 ? 1 : 0.72) * 100) / 100,
            unit: unitToUse,
            matrix: 'groundwater',
            campaignCode: nextCode,
            sampledAtIso: nextDateIso,
            belowDetectionLimit: valCensored,
          });
          rollingSnap = res.nextSnapshot;
        }
        const msg = `Campanha "${nextCode}" (${paramToUse} · ${unitToUse}) adicionada com ${String(targetElements.length)} leituras vinculadas à cena 3D.`;
        onCommitSnapshot?.(rollingSnap, targetElements[0]?.id ?? null, msg);
        setCampaignNewCode('');
        setCampaignNewValue('');
        setActiveCampaignIndex(campaignNodes.length);
        setFeedbackTone('ok');
        setFeedbackBanner(msg);
      } catch (err) {
        setFeedbackTone('warn');
        setFeedbackBanner(err instanceof Error ? err.message : 'Verifique os valores da nova campanha.');
      }
      return;
    }

    const existingIds = new Set(snapshot.observations.map((o) => o.id));
    const addedObs: AnalyticalObservation[] = [];

    for (let i = 0; i < targetElements.length; i += 1) {
      const el = targetElements[i];
      if (el === undefined) continue;
      let idCandidate = `obs-camp-${nextCode.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${String(i + 1)}`;
      let salt = 1;
      while (existingIds.has(idCandidate)) {
        salt += 1;
        idCandidate = `obs-camp-${nextCode.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${String(i + 1)}-${String(salt)}`;
      }
      existingIds.add(idCandidate);

      addedObs.push(
        Object.freeze({
          id: idCandidate,
          elementId: el.id,
          campaignCode: nextCode,
          sampledAtIso: nextDateIso,
          substanceKey: latestObs?.substanceKey ?? 'benzene',
          matrix: latestObs?.matrix ?? 'groundwater',
          concentration: Math.round(baseConc * (i === 0 ? 1 : 0.72) * 100) / 100,
          unit: latestObs?.unit ?? 'ug/L',
          ...(valCensored ? { belowDetectionLimit: true } : {}),
        }),
      );
    }

    const nextSnapshot: TwinProjectSnapshot = Object.freeze({
      ...snapshot,
      updatedAtIso: nextDateIso,
      observations: Object.freeze([...snapshot.observations, ...addedObs]),
    });

    const msg = `Campanha ${nextCode} (${nextDateIso.slice(0, 10)}) adicionada com ${String(addedObs.length)} leituras vinculadas à cena 3D.`;
    onCommitSnapshot?.(nextSnapshot, targetElements[0]?.id ?? null, msg);
    setCampaignNewCode('');
    setCampaignNewValue('');
    setActiveCampaignIndex(campaignNodes.length);
    setFeedbackTone('ok');
    setFeedbackBanner(msg);
  }

  function handleUpdateCostQty(itemCode: string, rawValue: string): void {
    const parsed = Number(rawValue.replace(',', '.'));
    const safeVal = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    setCostQuantities((prev) => ({ ...prev, [itemCode]: safeVal }));
  }

  function handleCreateWorkspaceOrg(event: Event): void {
    event.preventDefault();
    const cleaned = newOrgName.trim();
    if (cleaned.length < 2) {
      setFeedbackTone('warn');
      setFeedbackBanner('Informe um nome com ao menos 2 caracteres para a nova organização.');
      return;
    }
    const created: WorkspaceOrgRecord = Object.freeze({
      id: `org-custom-${String(workspaces.length + 1)}`,
      name: cleaned,
      roleLabel: newOrgRole,
      memberCount: 1,
      isolationLabel: 'FORCE RLS · Tenant Isolado',
      scopeNotePtBr: 'Organização criada pelo usuário com isolamento estrito por tenant.',
    });
    setWorkspaces((prev) => [...prev, created]);
    setNewOrgName('');
    onChangeActiveOrg?.(created.name, created.roleLabel);
    setFeedbackTone('ok');
    setFeedbackBanner(`Organização "${created.name}" (${created.roleLabel}) criada e ativada.`);
  }

  // --- Action shortcuts for Actions -> Orgs ---
  const quickActionCards = useMemo(
    () => [
      {
        id: 'compliance',
        code: 'GUT & LICENÇAS',
        titlePtBr: 'Planos GUT & Licenças',
        descPtBr: `${String(snapshot.conditions.length)} condicionantes monitoradas com matriz Gravidade × Urgência × Tendência.`,
        ctaPtBr: 'Abrir Licenças & GUT',
      },
      {
        id: 'engineeringDeep',
        code: 'REMEDIAÇÃO & BCF 3D',
        titlePtBr: 'Remediação & BCF 3D',
        descPtBr: 'Acompanhamento de etapas de remediação com trava de RT, issues 3D BCF e portfólio multi-site.',
        ctaPtBr: 'Abrir Engenharia & BCF',
      },
      {
        id: 'formalOpt',
        code: 'PRÊMIOS & LEAN 4',
        titlePtBr: 'Prêmios & Lean 4',
        descPtBr: 'Otimização formal determinística e verificação lógica de metas operacionais sem dependências externas.',
        ctaPtBr: 'Abrir Studio Formal',
      },
      {
        id: 'complianceDeep',
        code: 'RELATÓRIOS ABNT',
        titlePtBr: 'Relatórios ABNT',
        descPtBr: 'Geração de relatórios técnicos estruturados com memória de cálculo rastreável e parecer de RT.',
        ctaPtBr: 'Abrir Relatórios ABNT',
      },
      {
        id: 'seal',
        code: 'ISO 14021 · QR',
        titlePtBr: 'Selo QR ISO 14021',
        descPtBr: 'Autodeclaração ambiental verificável de primeira parte (ISO 14021) com QR Code e integridade SHA-256.',
        ctaPtBr: 'Abrir Selo QR',
      },
    ],
    [snapshot.conditions.length],
  );

  // --- Render ---
  return (
    <section
      class="panel-card view-container"
      aria-label="Bancada Visual Interativa do Estúdio Ecbyts"
      data-workbench-triad={activeTriad}
      data-workbench-section={activeSection}
    >
      {/* Top Workbench Header + 3-Mode Triad Switcher */}
      <div class="panel-header">
        <div>
          <span class="module-code">BANCADA VISUAL · MODELO 3D / DADOS &amp; LAUDOS / AÇÕES &amp; EQUIPE</span>
          <h2 class="panel-title">Estúdio Interativo · {snapshot.title}</h2>
          <p class="panel-subtitle">
            Organização ativa: <strong>{activeOrgName}</strong> · {snapshot.elements.length} elementos 3D ·{' '}
            {snapshot.observations.length} medições · EPSG:{snapshot.crsEpsg}
          </p>
        </div>

        <div class="studio-toolbar-group">
          {TRIAD_META.map((triad) => {
            const isSelected = activeTriad === triad.mode;
            return (
              <button
                key={triad.mode}
                type="button"
                class={isSelected ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                aria-pressed={isSelected}
                onClick={() => handleSelectTriad(triad.mode)}
              >
                <span>{triad.titlePtBr}</span>
                <span class="studio-subtab-badge">{triad.subtitlePtBr}</span>
              </button>
            );
          })}
          {onClose !== undefined && (
            <button
              type="button"
              class="btn btn-sm"
              aria-label="Fechar bancada visual"
              onClick={onClose}
            >
              Fechar ✕
            </button>
          )}
        </div>
      </div>

      {/* 6 Visual Sub-Tabs Bar */}
      <nav class="studio-subtabs" role="tablist" aria-label="Sub-abas da Bancada Visual">
        {WORKBENCH_SUBTABS.map((tab) => {
          const isSelected = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              class={isSelected ? 'studio-subtab-btn active' : 'studio-subtab-btn'}
              onClick={() => setActiveSection(tab.id)}
            >
              <span>{tab.labelPtBr}</span>
              <span class="studio-subtab-badge">{tab.badgePtBr}</span>
            </button>
          );
        })}
      </nav>

      {/* Non-blocking status feedback */}
      {feedbackBanner.length > 0 && (
        <div
          class={
            feedbackTone === 'ok'
              ? 'alert-banner alert-banner-ok'
              : 'alert-banner alert-banner-warn'
          }
          role="status"
        >
          <span>{feedbackBanner}</span>
          <button
            type="button"
            class="btn btn-sm"
            aria-label="Dispensar aviso"
            onClick={() => setFeedbackBanner('')}
          >
            OK
          </button>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 1: MODEL -> ELEMENTOS & FAMILIAS (33 UNIVERSAL FAMILIES)        */}
      {/* =================================================================== */}
      {activeSection === 'model_families' && (
        <div class="view-container">
          <div class="kpi-grid kpi-grid-compact">
            <div class="kpi-card" data-tone="compliant">
              <span class="kpi-label">Elementos na Cena</span>
              <span class="kpi-value">{snapshot.elements.length}</span>
              <span class="kpi-meta">Ativos espaciais 3D</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Famílias Ativas</span>
              <span class="kpi-value">{groupedActiveFamilies.length}</span>
              <span class="kpi-meta">Grupos geométricos</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Catálogo Universal</span>
              <span class="kpi-value">{OPEN_ASSET_FAMILIES_33.length}</span>
              <span class="kpi-meta">Famílias abertas 3D</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Referência Geodésica</span>
              <span class="kpi-value">EPSG:{snapshot.crsEpsg}</span>
              <span class="kpi-meta">Coordenadas métricas</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Seleção Atual</span>
              <span class="kpi-value">
                {selectedElementId !== null
                  ? (elementsById.get(selectedElementId)?.label ?? selectedElementId)
                  : 'Nenhum'}
              </span>
              <span class="kpi-meta">Clique em Focar 3D</span>
            </div>
          </div>

          {/* Active Families in Scene */}
          <article class="module-card">
            <div class="panel-header">
              <div>
                <span class="module-code">MODEL · FAMÍLIAS ATIVAS NA CENA</span>
                <h3 class="module-title">Elementos agrupados com coordenadas XYZ e foco imediato</h3>
              </div>
              <span class="brand-crs-tag">{snapshot.elements.length} itens</span>
            </div>

            {groupedActiveFamilies.length === 0 ? (
              <div class="alert-banner alert-banner-warn">
                Nenhum elemento na cena ainda. Use o catálogo das 33 famílias universais abaixo para adicionar em 1 clique.
              </div>
            ) : (
              <div class="cards-grid-3">
                {groupedActiveFamilies.map(([family, elements]) => {
                  const meta = TWIN_FAMILY_META[family];
                  return (
                    <div key={family} class="module-card">
                      <div class="family-heading">
                        <span class="studio-toolbar-group">
                          <ColorDotSvg color={meta.color} size={10} />
                          <span>{meta.labelPtBr}</span>
                        </span>
                        <span class="brand-crs-tag">{elements.length}</span>
                      </div>
                      <ul class="element-list">
                        {elements.map((el) => {
                          const isSelected = el.id === selectedElementId;
                          return (
                            <li key={el.id}>
                              <button
                                type="button"
                                class="element-item-btn"
                                data-selected={isSelected ? 'true' : 'false'}
                                onClick={() => onSelectElement?.(el.id)}
                              >
                                <span>{el.label}</span>
                                <span class="kpi-meta">
                                  X:{el.position.x.toFixed(1)} · Y:{el.position.y.toFixed(1)} · Z:
                                  {el.position.z.toFixed(1)} m · Focar 3D
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </div>
            )}
          </article>

          {/* 33 Universal Families Browsable Palette (Collapsible for density diet) */}
          <CollapsibleSection
            sectionId="workbench-33-families"
            titlePtBr="Catálogo Aberto · 33 Famílias Universais 3D"
            summaryPtBr={`${filteredFamilies33.length} famílias prontas para adicionar à cena em 1 clique`}
            badgePtBr={`${OPEN_ASSET_FAMILIES_33.length} famílias`}
            expanded={catalog33Expanded}
            onToggle={() => setCatalog33Expanded((prev) => !prev)}
          >
          <article class="module-card">
            <div class="panel-header">
              <div>
                <span class="module-code">CATÁLOGO ABERTO · 33 FAMÍLIAS UNIVERSAIS</span>
                <h3 class="module-title">Adicionar qualquer família 3D à cena em 1 clique</h3>
              </div>
              <div class="studio-toolbar-group">
                <input
                  type="search"
                  class="text-input"
                  aria-label="Filtrar famílias 3D"
                  placeholder="Buscar família (ex.: poço, rio, sensor...)"
                  value={family33Search}
                  onInput={(e) => setFamily33Search((e.currentTarget as HTMLInputElement).value)}
                />
              </div>
            </div>

            <div class="studio-submodule-links" role="group" aria-label="Categorias das 33 famílias">
              {(Object.keys(FAMILY_33_CATEGORY_LABELS) as Family33CategoryId[]).map((catId) => (
                <button
                  key={catId}
                  type="button"
                  class={family33Category === catId ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                  onClick={() => setFamily33Category(catId)}
                >
                  {FAMILY_33_CATEGORY_LABELS[catId]}
                </button>
              ))}
            </div>

            <div class="cards-grid-3">
              {filteredFamilies33.map((fam) => (
                <div key={fam.code} class="module-card">
                  <div class="family-heading">
                    <span class="studio-toolbar-group">
                      <ColorDotSvg color={fam.color} size={10} />
                      <span>{fam.categoryLabelPtBr}</span>
                    </span>
                    <span class="mono-cell">{fam.code}</span>
                  </div>
                  <strong class="module-title">{fam.labelPtBr}</strong>
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    onClick={() => handleAddFamily33ToScene(fam.code)}
                  >
                    + Adicionar à cena
                  </button>
                </div>
              ))}
            </div>
          </article>
          </CollapsibleSection>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: DATA -> TUPLAx VISUAL CONSENSUS STUDIO                       */}
      {/* =================================================================== */}
      {activeSection === 'data_tuplax' && (
        <div class="view-container">
          <div class="kpi-grid kpi-grid-compact">
            <div class="kpi-card">
              <span class="kpi-label">Total de Tuplas</span>
              <span class="kpi-value">{tuplaxBaseReport?.totalGroups ?? 0}</span>
              <span class="kpi-meta">Grupos entidade × parâmetro</span>
            </div>
            <div class="kpi-card" data-tone={tuplaxMeanConsensusPct >= 80 ? 'compliant' : 'alert_vp'}>
              <span class="kpi-label">Consenso Médio</span>
              <span class="kpi-value">{tuplaxMeanConsensusPct.toFixed(1)}%</span>
              <span class="kpi-meta">Peso de acordo multi-extrator</span>
            </div>
            <div class="kpi-card" data-tone="compliant">
              <span class="kpi-label">Aprovação Automática</span>
              <span class="kpi-value">
                {tuplaxBaseReport !== null ? `${tuplaxBaseReport.autoAcceptRatePct.toFixed(1)}%` : '0%'}
              </span>
              <span class="kpi-meta">
                Unânimes: {tuplaxBaseReport?.unanimousCount ?? 0} · Maioria:{' '}
                {tuplaxBaseReport?.majorityAcceptedCount ?? 0}
              </span>
            </div>
            <div
              class="kpi-card"
              data-tone={
                (adjudicatedReport?.remainingReviewCount ?? tuplaxBaseReport?.conflictCount ?? 0) > 0
                  ? 'exceeded_vi'
                  : 'compliant'
              }
            >
              <span class="kpi-label">Alta Entropia (Exige RT)</span>
              <span class="kpi-value">
                {adjudicatedReport?.remainingReviewCount ?? tuplaxBaseReport?.conflictCount ?? 0}
              </span>
              <span class="kpi-meta">Revisão humana obrigatória</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Hash SHA3-256</span>
              <span class="kpi-value">
                {tuplaxBaseReport !== null ? tuplaxBaseReport.reportHash.slice(0, 10) : '-'}
              </span>
              <span class="kpi-meta">Proveniência determinística</span>
            </div>
          </div>

          <div class="split-grid-2">
            {/* Editable Multi-Extractor Input */}
            <article class="module-card">
              <div class="panel-header">
                <div>
                  <span class="module-code">ENTRADA MULTI-EXTRATOR (EDITÁVEL AO VIVO)</span>
                  <h3 class="module-title">Registros analíticos extraídos de laudos</h3>
                </div>
                <div class="studio-toolbar-group">
                  <button
                    type="button"
                    class="btn btn-sm"
                    onClick={() => setTuplaxRawInput(DEFAULT_TUPLAX_REPORT_TEXT)}
                  >
                    Restaurar Exemplo
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm"
                    onClick={() =>
                      setTuplaxRawInput((prev) =>
                        `${prev}\nPM-09 | groundwater | Cloreto de Vinila | 14.2 | ug/L | ext-ocr-vision | 0.89\nPM-09 | groundwater | Cloreto de Vinila | 1.42 | mg/L | ext-table-parser | 0.85`,
                      )
                    }
                  >
                    + Simular Conflito
                  </button>
                </div>
              </div>

              <label class="control-field">
                <span class="control-label">
                  Formato: Entidade | Matriz | Parâmetro | Valor (ou &lt;LQ) | Unidade | Extrator | Confiança
                </span>
                <textarea
                  class="textarea-input mono-cell"
                  rows={10}
                  value={tuplaxRawInput}
                  onInput={(e) => setTuplaxRawInput((e.currentTarget as HTMLTextAreaElement).value)}
                />
              </label>

              <div class="form-grid">
                <label class="control-field">
                  <span class="control-label">Responsável Técnico (Adjudicação RT)</span>
                  <input
                    type="text"
                    class="text-input"
                    value={reviewerName}
                    onInput={(e) => setReviewerName((e.currentTarget as HTMLInputElement).value)}
                  />
                </label>
                <div class="control-field">
                  <span class="control-label">Status do Parser</span>
                  <span class="brand-crs-tag">
                    {tuplaxParsed.candidateSets.length} extratores · {tuplaxParsed.skippedLines} linhas ignoradas
                  </span>
                </div>
              </div>
            </article>

            {/* Human Governance Summary */}
            <article class="module-card">
              <div class="panel-header">
                <div>
                  <span class="module-code">ENTROPIA DE SHANNON &amp; PORTÃO RT</span>
                  <h3 class="module-title">Como o consenso protege o gêmeo contra erros de OCR</h3>
                </div>
              </div>
              <p class="module-desc">
                Cada célula de laudo é lida por múltiplos extratores independentes. Quando há acordo total
                (entropia 0,00 bits), a tupla é aceita automaticamente. Qualquer divergência de unidade,
                censura &lt;LQ ou alta entropia bloqueia a entrada e encaminha para adjudicação humana do RT.
              </p>
              <dl class="kv-list">
                <div class="kv-item">
                  <dt class="kv-term">Entropia Média Normalizada</dt>
                  <dd class="kv-detail">
                    {tuplaxBaseReport !== null ? tuplaxBaseReport.meanEntropy.toFixed(3) : '0.000'}
                  </dd>
                </div>
                <div class="kv-item">
                  <dt class="kv-term">Extratores Independentes</dt>
                  <dd class="kv-detail">
                    {tuplaxBaseReport !== null ? tuplaxBaseReport.extractorIds.join(', ') : '-'}
                  </dd>
                </div>
                <div class="kv-item">
                  <dt class="kv-term">Tuplas Adjudicadas na Sessão</dt>
                  <dd class="kv-detail">{adjudicatedReport?.adjudicationTrail.length ?? 0}</dd>
                </div>
                <div class="kv-item">
                  <dt class="kv-term">Cabeça da Trilha Imutável</dt>
                  <dd class="kv-detail">
                    {adjudicatedReport !== null
                      ? adjudicatedReport.trailHeadHash.slice(0, 14)
                      : 'Aguardando RT'}
                  </dd>
                </div>
              </dl>
            </article>
          </div>

          {/* Visual Tuple Table */}
          <article class="module-card">
            <div class="panel-header">
              <div>
                <span class="module-code">MATRIZ VISUAL TUPLAx</span>
                <h3 class="module-title">
                  Entidade → Matriz → Parâmetro → Valor/&lt;LQ → Consenso → Entropia → Veredito RT
                </h3>
              </div>
            </div>

            {tuplaxBaseReport === null || tuplaxBaseReport.cells.length === 0 ? (
              <div class="alert-banner alert-banner-warn">
                Nenhuma tupla válida encontrada no texto acima. Use o formato separado por barras verticais (|).
              </div>
            ) : (
              <div class="table-scroll">
                <table class="data-table" aria-label="Tabela visual de consenso TUPLAx">
                  <thead>
                    <tr>
                      <th>Entidade</th>
                      <th>Matriz</th>
                      <th>Parâmetro</th>
                      <th>Valor / Unidade / &lt;LQ</th>
                      <th>Consenso %</th>
                      <th>Entropia (bits)</th>
                      <th>Veredito RT</th>
                      <th>Ação RT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tuplaxBaseReport.cells.map((cell) => {
                      const leading = cell.clusters[0];
                      const matrixCode = tuplaxParsed.matrixByGroupKey.get(cell.groupKey) ?? 'groundwater';
                      const matrixSpec = MATRIX_BY_CODE.get(matrixCode);
                      const isAdj = adjudicatedGroupKeys.has(cell.groupKey);
                      const verdict = resolveRtVerdictForCell(cell, isAdj);
                      const consensusPct = Math.round(cell.leadingWeightShare * 1000) / 10;

                      return (
                        <tr key={cell.groupKey}>
                          <td class="mono-cell">{cell.entityKey}</td>
                          <td>
                            <span class="studio-toolbar-group">
                              <ColorDotSvg color={matrixSpec?.color ?? '#24c4c2'} size={9} />
                              <span>{matrixSpec?.shortLabelPtBr ?? matrixCode}</span>
                            </span>
                          </td>
                          <td>{cell.parameterKey}</td>
                          <td class="mono-cell">
                            {leading !== undefined
                              ? `${leading.censored ? '<LQ ' : ''}${
                                  typeof leading.representativeValue === 'number'
                                    ? leading.representativeValue.toLocaleString('pt-BR', {
                                        maximumFractionDigits: 3,
                                      })
                                    : String(leading.representativeValue)
                                } ${leading.unit}`
                              : '-'}
                          </td>
                          <td>
                            <div class="studio-toolbar-group">
                              <ConsensusBarSvg pct={consensusPct} />
                              <span class="mono-cell">{consensusPct.toFixed(0)}%</span>
                            </div>
                          </td>
                          <td class="mono-cell">
                            {cell.rawEntropyBits.toFixed(2)} bits (H={cell.normalizedEntropy.toFixed(2)})
                          </td>
                          <td>
                            <span class="status-badge" data-status={verdict.statusTone}>
                              {verdict.labelPtBr}
                            </span>
                          </td>
                          <td>
                            {cell.status === 'conflict_human_review_required' && !isAdj ? (
                              <button
                                type="button"
                                class="btn btn-primary btn-sm"
                                onClick={() => handleQuickAdjudicateCell(cell)}
                              >
                                Adjudicar RT
                              </button>
                            ) : (
                              <span class="kpi-meta">{isAdj ? 'Assinado RT' : 'Automático'}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </article>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: DATA -> OUTRAS MATRIZES (11 MATRICES DASHBOARD + QUICK ADD)  */}
      {/* =================================================================== */}
      {activeSection === 'data_matrices' && (
        <div class="view-container">
          <div class="studio-submodule-bar">
            <span>
              <strong>11 Matrizes Ambientais &amp; Ocupacionais:</strong> clique em qualquer matriz para filtrar e
              registrar medições diretamente no gêmeo 3D.
            </span>
            <button
              type="button"
              class={selectedMatrixFilter === 'all' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
              onClick={() => setSelectedMatrixFilter('all')}
            >
              Todas as 11 Matrizes ({snapshot.observations.length})
            </button>
          </div>

          {/* 11-Matrix Visual Dashboard Grid */}
          <div class="cards-grid-3">
            {ENVIRONMENTAL_MATRICES_11.map((matrix) => {
              const count = matrix11Counts.get(matrix.code) ?? 0;
              const isSelected = selectedMatrixFilter === matrix.code;
              return (
                <button
                  key={matrix.code}
                  type="button"
                  class="element-item-btn"
                  data-selected={isSelected ? 'true' : 'false'}
                  onClick={() => handleSelectMatrixCard(matrix.code)}
                >
                  <span class="studio-toolbar-group">
                    <ColorDotSvg color={matrix.color} size={11} />
                    <span>
                      {matrix.icon} {matrix.labelPtBr}
                    </span>
                  </span>
                  <span class="kpi-meta">
                    {count} {count === 1 ? 'medição' : 'medições'} · padrão {matrix.defaultUnit}
                  </span>
                </button>
              );
            })}
          </div>

          <div class="split-grid-2">
            {/* Quick-Add Measurement Form for ANY of the 11 Matrices */}
            <article class="module-card">
              <div class="panel-header">
                <div>
                  <span class="module-code">REGISTRO RÁPIDO · QUALQUER DAS 11 MATRIZES</span>
                  <h3 class="module-title">Lançar nova medição no Gêmeo 3D</h3>
                </div>
              </div>

              <form class="form-grid" onSubmit={handleAddMatrixObservation}>
                <label class="control-field">
                  <span class="control-label">Matriz Ambiental / SST</span>
                  <select
                    class="select-input"
                    value={formMatrixCode}
                    onChange={(e) => {
                      const nextCode = (e.currentTarget as HTMLSelectElement).value as EnvironmentalMatrixCode;
                      setFormMatrixCode(nextCode);
                      const spec = MATRIX_BY_CODE.get(nextCode);
                      if (spec !== undefined) {
                        setFormParamName(spec.sampleParameter);
                        setFormUnit(spec.defaultUnit);
                      }
                    }}
                  >
                    {ENVIRONMENTAL_MATRICES_11.map((m) => (
                      <option key={m.code} value={m.code}>
                        {m.icon} {m.labelPtBr} ({m.defaultUnit})
                      </option>
                    ))}
                  </select>
                </label>

                <label class="control-field">
                  <span class="control-label">Elemento 3D Vinculado</span>
                  <select
                    class="select-input"
                    value={formElementId}
                    onChange={(e) => setFormElementId((e.currentTarget as HTMLSelectElement).value)}
                  >
                    {snapshot.elements.map((el) => (
                      <option key={el.id} value={el.id}>
                        {el.label} ({el.id})
                      </option>
                    ))}
                  </select>
                </label>

                <label class="control-field">
                  <span class="control-label">Parâmetro / Substância (aberto)</span>
                  <input
                    type="text"
                    class="text-input"
                    list="wb-open-params"
                    data-ecbyts-input="wb-matrix-param"
                    placeholder="Digite qualquer parâmetro (Benzeno, PFAS, DBO5, °C…)"
                    value={formParamName}
                    onInput={(e) => setFormParamName((e.currentTarget as HTMLInputElement).value)}
                  />
                  <datalist id="wb-open-params">
                    {OPEN_WB_PARAM_SUGGESTIONS.map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </label>

                <label class="control-field">
                  <span class="control-label">Valor Medido (aceita &lt;LQ / &lt;0,5)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    class="text-input"
                    data-ecbyts-input="wb-matrix-value"
                    placeholder="Ex.: 6,4 ou <0,5"
                    value={formValue}
                    onInput={(e) => setFormValue((e.currentTarget as HTMLInputElement).value)}
                  />
                </label>

                <label class="control-field">
                  <span class="control-label">Unidade (aberta)</span>
                  <input
                    type="text"
                    class="text-input"
                    list="wb-open-units"
                    data-ecbyts-input="wb-matrix-unit"
                    placeholder="Ex.: ug/L, ng/L, mg/Nm³, dB(A), °C…"
                    value={formUnit}
                    onInput={(e) => setFormUnit((e.currentTarget as HTMLInputElement).value)}
                  />
                  <datalist id="wb-open-units">
                    {OPEN_WB_UNIT_SUGGESTIONS.map((u) => (
                      <option key={u} value={u} />
                    ))}
                  </datalist>
                </label>

                <label class="control-field">
                  <span class="control-label">Limite de Referência (opcional)</span>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    class="text-input"
                    value={formCustomLimit}
                    onInput={(e) => setFormCustomLimit((e.currentTarget as HTMLInputElement).value)}
                  />
                </label>

                <label class="control-field">
                  <span class="control-label">Campanha (aberta)</span>
                  <input
                    type="text"
                    class="text-input"
                    list="wb-open-campaigns"
                    data-ecbyts-input="wb-matrix-campaign"
                    placeholder="Ex.: C1-2026, Pós-Remediação…"
                    value={formCampaignCode}
                    onInput={(e) => setFormCampaignCode((e.currentTarget as HTMLInputElement).value)}
                  />
                  <datalist id="wb-open-campaigns">
                    {openCampaignSuggestions.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </label>

                <label class="control-field">
                  <span class="control-label">Resultado Censurado (&lt;LQ)</span>
                  <span class="studio-toolbar-group">
                    <input
                      type="checkbox"
                      checked={formBelowLq}
                      onChange={(e) => setFormBelowLq((e.currentTarget as HTMLInputElement).checked)}
                    />
                    <span>Abaixo do limite de quantificação (&lt;LQ)</span>
                  </span>
                </label>

                <div class="form-grid-full">
                  <button type="submit" class="btn btn-primary">
                    + Registrar Medição na Matriz &amp; Salvar no Gêmeo
                  </button>
                </div>
              </form>
            </article>

            {/* Filtered Observations Table */}
            <article class="module-card">
              <div class="panel-header">
                <div>
                  <span class="module-code">MEDIÇÕES REGISTRADAS</span>
                  <h3 class="module-title">
                    {selectedMatrixFilter === 'all'
                      ? 'Todas as 11 Matrizes'
                      : (MATRIX_BY_CODE.get(selectedMatrixFilter)?.labelPtBr ?? selectedMatrixFilter)}
                  </h3>
                </div>
                <span class="brand-crs-tag">{filteredObservations.length} registros</span>
              </div>

              {filteredObservations.length === 0 ? (
                <div class="alert-banner alert-banner-warn">
                  Ainda não há medições nesta matriz. Utilize o formulário ao lado para lançar a primeira leitura.
                </div>
              ) : (
                <div class="table-scroll">
                  <table class="data-table" aria-label="Medições filtradas por matriz ambiental">
                    <thead>
                      <tr>
                        <th>Elemento</th>
                        <th>Matriz</th>
                        <th>Parâmetro</th>
                        <th>Resultado</th>
                        <th>Campanha</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredObservations.slice(0, 25).map((obs) => {
                        const mCode = classifyObservationToMatrix11(obs, elementsById);
                        const mSpec = MATRIX_BY_CODE.get(mCode);
                        const elObj = elementsById.get(obs.elementId);
                        const elLabel = elObj?.label ?? obs.elementId;
                        const customUnitAttr =
                          elObj?.attributes[`obsUnit_${obs.id}`] ??
                          elObj?.attributes[`openParam_${obs.substanceKey.slice(0, 32)}_unit`];
                        const displayUnit =
                          typeof customUnitAttr === 'string' && customUnitAttr.trim().length > 0
                            ? customUnitAttr
                            : obs.unit;
                        return (
                          <tr key={obs.id}>
                            <td>{elLabel}</td>
                            <td>
                              <span class="studio-toolbar-group">
                                <ColorDotSvg color={mSpec?.color ?? '#24c4c2'} size={8} />
                                <span>{mSpec?.shortLabelPtBr ?? mCode}</span>
                              </span>
                            </td>
                            <td class="mono-cell">{obs.substanceKey}</td>
                            <td class="mono-cell">
                              {obs.belowDetectionLimit === true ? '<LQ ' : ''}
                              {obs.concentration} {displayUnit}
                            </td>
                            <td class="mono-cell">{obs.campaignCode}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: DATA -> CAMPANHAS 4D TIMELINE                                */}
      {/* =================================================================== */}
      {activeSection === 'data_campaigns' && (
        <div class="view-container">
          <div class="studio-toolbar">
            <div class="studio-toolbar-group">
              <button
                type="button"
                class={isPlaying4D ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                onClick={() => setIsPlaying4D((prev) => !prev)}
              >
                {isPlaying4D ? '⏸ Pausar 4D' : '▶ Reproduzir 4D'}
              </button>
              <label class="studio-toolbar-group">
                <span class="control-label">Etapa 4D:</span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, campaignNodes.length - 1)}
                  step={1}
                  value={activeCampaignIndex}
                  aria-label="Linha do tempo das campanhas 4D"
                  onInput={(e) => {
                    setIsPlaying4D(false);
                    setActiveCampaignIndex(Number((e.currentTarget as HTMLInputElement).value));
                  }}
                />
                <span class="brand-crs-tag">
                  {activeCampaignNode?.code ?? 'C1'} ({activeCampaignNode?.dateIso.slice(0, 10) ?? '-'})
                </span>
              </label>
            </div>

            <div class="studio-toolbar-group">
              <span class="status-badge" data-status={campaignPeakTrend.statusTone}>
                Pico: {campaignPeakTrend.labelPtBr} ({campaignPeakTrend.deltaPct >= 0 ? '+' : ''}
                {campaignPeakTrend.deltaPct}%)
              </span>
              <span class="status-badge" data-status={campaignMeanTrend.statusTone}>
                Média: {campaignMeanTrend.labelPtBr} ({campaignMeanTrend.deltaPct >= 0 ? '+' : ''}
                {campaignMeanTrend.deltaPct}%)
              </span>
              <button type="button" class="btn btn-primary btn-sm" onClick={handleAddNewCampaign4D}>
                + Nova Campanha
              </button>
            </div>
          </div>

          {/* Open Free-Text Campaign / Parameter / Unit Inputs */}
          <div class="module-card">
            <div class="form-grid">
              <label class="control-field">
                <span class="control-label">Nome da Nova Campanha (aberto)</span>
                <input
                  type="text"
                  class="text-input"
                  list="wb-camp-codes"
                  data-ecbyts-input="wb-campaign-code"
                  placeholder={`Ex.: C${String(campaignNodes.length + 1)}, Pós-Remediação…`}
                  value={campaignNewCode}
                  onInput={(e) => setCampaignNewCode((e.currentTarget as HTMLInputElement).value)}
                />
                <datalist id="wb-camp-codes">
                  {openCampaignSuggestions.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </label>
              <label class="control-field">
                <span class="control-label">Parâmetro (aberto)</span>
                <input
                  type="text"
                  class="text-input"
                  list="wb-camp-params"
                  data-ecbyts-input="wb-campaign-param"
                  placeholder="Ex.: Benzeno, PFAS-GenX, DBO5…"
                  value={campaignNewParam}
                  onInput={(e) => setCampaignNewParam((e.currentTarget as HTMLInputElement).value)}
                />
                <datalist id="wb-camp-params">
                  {OPEN_WB_PARAM_SUGGESTIONS.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </label>
              <label class="control-field">
                <span class="control-label">Unidade (aberta)</span>
                <input
                  type="text"
                  class="text-input"
                  list="wb-camp-units"
                  data-ecbyts-input="wb-campaign-unit"
                  placeholder="Ex.: ug/L, mg/Nm³, dB(A), °C…"
                  value={campaignNewUnit}
                  onInput={(e) => setCampaignNewUnit((e.currentTarget as HTMLInputElement).value)}
                />
                <datalist id="wb-camp-units">
                  {OPEN_WB_UNIT_SUGGESTIONS.map((u) => (
                    <option key={u} value={u} />
                  ))}
                </datalist>
              </label>
              <label class="control-field">
                <span class="control-label">Valor Base (opcional, aceita &lt;LQ)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  class="text-input"
                  data-ecbyts-input="wb-campaign-value"
                  placeholder="Automático ou digite ex.: 12,5 / <0,5"
                  value={campaignNewValue}
                  onInput={(e) => setCampaignNewValue((e.currentTarget as HTMLInputElement).value)}
                />
              </label>
            </div>
          </div>

          {/* Horizontal 4D Timeline Curve & Step Cards */}
          <article class="module-card">
            <div class="panel-header">
              <div>
                <span class="module-code">LINHA DO TEMPO 4D · EVOLUÇÃO MULTI-CAMPANHA</span>
                <h3 class="module-title">Comparação temporal (C1 → C2 → C3 → C4+)</h3>
              </div>
              <span class="brand-crs-tag">{campaignNodes.length} campanhas</span>
            </div>

            <CampaignSparklineSvg
              nodes={campaignNodes}
              activeIndex={activeCampaignIndex}
              onSelectIndex={(idx) => {
                setIsPlaying4D(false);
                setActiveCampaignIndex(idx);
              }}
            />

            <div class="cards-grid-3">
              {campaignNodes.map((node, idx) => {
                const isSelected = idx === activeCampaignIndex;
                return (
                  <button
                    key={node.code}
                    type="button"
                    class="element-item-btn"
                    data-selected={isSelected ? 'true' : 'false'}
                    onClick={() => {
                      setIsPlaying4D(false);
                      setActiveCampaignIndex(idx);
                    }}
                  >
                    <span>
                      {node.code} · {node.dateIso.slice(0, 10)}
                    </span>
                    <span class="kpi-meta">
                      Pico: {node.peakConc} · Média: {node.meanConc} · {node.sampleCount} amostras (
                      {node.sourceKind === 'measured' ? 'Medida no Gêmeo' : 'Comparativo 4D'})
                    </span>
                  </button>
                );
              })}
            </div>
          </article>

          {activeCampaignNode !== null && (
            <article class="module-card">
              <div class="panel-header">
                <div>
                  <span class="module-code">DETALHE DA CAMPANHA SELECIONADA</span>
                  <h3 class="module-title">
                    Campanha {activeCampaignNode.code} · {activeCampaignNode.dateIso.slice(0, 10)}
                  </h3>
                </div>
                <span
                  class="status-badge"
                  data-status={activeCampaignNode.sourceKind === 'measured' ? 'compliant' : 'alert_vp'}
                >
                  {activeCampaignNode.sourceKind === 'measured'
                    ? 'Amostragem Registrada'
                    : 'Série Comparativa 4D'}
                </span>
              </div>
              <dl class="kv-list">
                <div class="kv-item">
                  <dt class="kv-term">Amostras na Campanha</dt>
                  <dd class="kv-detail">{activeCampaignNode.sampleCount}</dd>
                </div>
                <div class="kv-item">
                  <dt class="kv-term">Concentração de Pico</dt>
                  <dd class="kv-detail">{activeCampaignNode.peakConc}</dd>
                </div>
                <div class="kv-item">
                  <dt class="kv-term">Concentração Média</dt>
                  <dd class="kv-detail">{activeCampaignNode.meanConc}</dd>
                </div>
                <div class="kv-item">
                  <dt class="kv-term">Tendência da Série</dt>
                  <dd class="kv-detail">
                    {campaignPeakTrend.labelPtBr} ({campaignPeakTrend.deltaPct}%)
                  </dd>
                </div>
              </dl>
            </article>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 5: DATA -> ESTRUTURA DE CUSTOS (SVG DONUT + BARS + ECBT)        */}
      {/* =================================================================== */}
      {activeSection === 'data_costs' && (
        <div class="view-container">
          <div class="studio-toolbar">
            <div class="studio-toolbar-group" role="group" aria-label="Moeda e catálogo paramétrico">
              <span class="control-label">Moeda / Catálogo:</span>
              {(['BR_BRL', 'GLOBAL_USD', 'EU_EUR', 'US_USD'] as readonly RegionalCostPresetId[]).map(
                (presetKey) => {
                  const preset = REGIONAL_COST_CATALOG_PRESETS[presetKey];
                  const isSelected = costPresetId === presetKey;
                  return (
                    <button
                      key={presetKey}
                      type="button"
                      class={isSelected ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                      onClick={() => setCostPresetId(presetKey)}
                    >
                      {preset.currencyCode} · {preset.regionCode}
                    </button>
                  );
                },
              )}
            </div>

            <label class="studio-toolbar-group">
              <span class="control-label">Contingência: {contingencyPct}%</span>
              <input
                type="range"
                min={0}
                max={35}
                step={1}
                value={contingencyPct}
                aria-label="Percentual de contingência"
                onInput={(e) => setContingencyPct(Number((e.currentTarget as HTMLInputElement).value))}
              />
            </label>
          </div>

          {budgetResult.ok && (
            <>
              <div class="split-grid-2">
                {/* Pure SVG Donut Chart + Proportional Horizontal Bars */}
                <article class="module-card">
                  <div class="panel-header">
                    <div>
                      <span class="module-code">GRÁFICO DONUT · ESTRUTURA DE CUSTOS</span>
                      <h3 class="module-title">Composição CAPEX / OPEX / Contingência</h3>
                    </div>
                    <span class="brand-crs-tag">{budgetResult.estimate.currencyCode}</span>
                  </div>

                  <div class="studio-toolbar-group">
                    <CostDonutChartSvg
                      slices={costSlices}
                      totalFormatted={budgetResult.estimate.formattedGrandTotal}
                      currencyCode={budgetResult.estimate.currencyCode}
                      activeSliceId={highlightedCostSlice}
                      onSelectSlice={(id) =>
                        setHighlightedCostSlice((prev) => (prev === id ? null : id))
                      }
                    />
                  </div>

                  <div class="view-container">
                    {costSlices.map((slice) => (
                      <div key={slice.id} class="kv-item">
                        <div class="family-heading">
                          <span class="studio-toolbar-group">
                            <ColorDotSvg color={slice.color} size={9} />
                            <span>{slice.labelPtBr}</span>
                          </span>
                          <span class="mono-cell">
                            {formatCurrencyMinorUnits(
                              slice.cents,
                              budgetResult.estimate.currencyCode,
                            )}{' '}
                            ({slice.pct.toFixed(1)}%)
                          </span>
                        </div>
                        <ProportionalBarSvg
                          pct={slice.pct}
                          color={slice.color}
                          label={slice.labelPtBr}
                        />
                      </div>
                    ))}
                  </div>
                </article>

                {/* Direct ECBT Net Valuation Impact + Editable Quantities */}
                <div class="view-container">
                  <article class="module-card">
                    <div class="panel-header">
                      <div>
                        <span class="module-code">IMPACTO DIRETO NO VALOR LÍQUIDO ECBT</span>
                        <h3 class="module-title">Valoração Líquida Projetada</h3>
                      </div>
                      <span class="status-badge" data-status="compliant">
                        EIS {twinScores.eisScore5.toFixed(2)} / 5,00
                      </span>
                    </div>

                    <dl class="kv-list">
                      <div class="kv-item">
                        <dt class="kv-term">Subtotal Direto</dt>
                        <dd class="kv-detail">{budgetResult.estimate.formattedDirectSubtotal}</dd>
                      </div>
                      <div class="kv-item">
                        <dt class="kv-term">Contingência ({budgetResult.estimate.contingencyPct}%)</dt>
                        <dd class="kv-detail">
                          {formatCurrencyMinorUnits(
                            budgetResult.estimate.contingencyCents,
                            budgetResult.estimate.currencyCode,
                          )}
                        </dd>
                      </div>
                      <div class="kv-item">
                        <dt class="kv-term">Total Intervenção Orçada</dt>
                        <dd class="kv-detail">{budgetResult.estimate.formattedGrandTotal}</dd>
                      </div>
                      <div class="kv-item">
                        <dt class="kv-term">
                          ECBT Líquido Projetado (Ativo − Orçado
                          {budgetResult.estimate.currencyCode !== 'BRL'
                            ? ` · câmbio ref. 1 BRL = ${budgetResult.estimate.currencyCode === 'EUR' ? '0,16' : '0,172'} ${budgetResult.estimate.currencyCode}`
                            : ''}
                          )
                        </dt>
                        <dd class="kv-detail">
                          {formatCurrencyMinorUnits(
                            Math.round(
                              twinScores.assetValuationBrl *
                                (budgetResult.estimate.currencyCode === 'BRL'
                                  ? 1
                                  : budgetResult.estimate.currencyCode === 'EUR'
                                    ? 0.16
                                    : 0.172) *
                                100,
                            ) - budgetResult.estimate.grandTotalCents,
                            budgetResult.estimate.currencyCode,
                          )}
                        </dd>
                      </div>
                    </dl>
                    <p class="kpi-meta">{costPreset.referenceNote}</p>
                  </article>

                  <article class="module-card">
                    <div class="panel-header">
                      <div>
                        <span class="module-code">QUANTITATIVOS EDITÁVEIS AO VIVO</span>
                        <h3 class="module-title">Ajuste quantidades para recalcular o orçamento</h3>
                      </div>
                    </div>

                    <div class="table-scroll">
                      <table class="data-table" aria-label="Quantitativos do catálogo de custos">
                        <thead>
                          <tr>
                            <th>Item</th>
                            <th>Qtd.</th>
                            <th>Subtotal</th>
                          </tr>
                        </thead>
                        <tbody>
                          {budgetResult.estimate.lineItems.map((line) => (
                            <tr key={line.itemCode}>
                              <td>{line.labelPtBr}</td>
                              <td>
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  class="text-input mono-cell"
                                  aria-label={`Quantidade de ${line.labelPtBr}`}
                                  value={costQuantities[line.itemCode] ?? 0}
                                  onInput={(e) =>
                                    handleUpdateCostQty(
                                      line.itemCode,
                                      (e.currentTarget as HTMLInputElement).value,
                                    )
                                  }
                                />
                              </td>
                              <td class="mono-cell">
                                {formatCurrencyMinorUnits(line.subtotalCents, line.currencyCode)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </article>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 6: ACTIONS -> ORGS, GOVERNANCA & ACOES                          */}
      {/* =================================================================== */}
      {activeSection === 'actions_orgs' && (
        <div class="view-container">
          {/* Organization / Workspace Switcher */}
          <article class="module-card">
            <div class="panel-header">
              <div>
                <span class="module-code">AÇÕES &amp; EQUIPE · EMPRESAS E ISOLAMENTO DE DADOS</span>
                <h3 class="module-title">Permissões e Isolamento da Empresa (RBAC · FORCE RLS)</h3>
              </div>
              <span class="status-badge" data-status="compliant">
                Isolamento da Empresa (FORCE RLS)
              </span>
            </div>

            <div class="cards-grid-3">
              {workspaces.map((org) => {
                const isCurrent = org.name === activeOrgName;
                return (
                  <div key={org.id} class="module-card">
                    <div class="family-heading">
                      <span class="brand-crs-tag">{org.roleLabel}</span>
                      <span class="status-badge" data-status={isCurrent ? 'compliant' : 'alert_vp'}>
                        {org.isolationLabel}
                      </span>
                    </div>
                    <strong class="module-title">{org.name}</strong>
                    <p class="module-desc">{org.scopeNotePtBr}</p>
                    <div class="family-heading">
                      <span class="kpi-meta">
                        {org.memberCount} {org.memberCount === 1 ? 'membro' : 'membros'}
                      </span>
                      <button
                        type="button"
                        class={isCurrent ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                        onClick={() => {
                          onChangeActiveOrg?.(org.name, org.roleLabel);
                          setFeedbackTone('ok');
                          setFeedbackBanner(
                            `Organização ativa alterada para "${org.name}" (perfil ${org.roleLabel}).`,
                          );
                        }}
                      >
                        {isCurrent ? 'Org Ativa ✓' : 'Ativar Org'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Create New Org Form */}
            <hr class="divider" />
            <form class="form-grid" onSubmit={handleCreateWorkspaceOrg}>
              <label class="control-field">
                <span class="control-label">Nova Organização / Workspace</span>
                <input
                  type="text"
                  class="text-input"
                  placeholder="Ex.: Engenharia Hidrogeológica Sul"
                  value={newOrgName}
                  onInput={(e) => setNewOrgName((e.currentTarget as HTMLInputElement).value)}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Papel RBAC Inicial</span>
                <select
                  class="select-input"
                  value={newOrgRole}
                  onChange={(e) =>
                    setNewOrgRole(
                      (e.currentTarget as HTMLSelectElement).value as WorkspaceOrgRecord['roleLabel'],
                    )
                  }
                >
                  <option value="Owner">Owner (Proprietário)</option>
                  <option value="RT">RT (Responsável Técnico)</option>
                  <option value="Analista">Analista</option>
                  <option value="Leitor">Leitor (Somente Consulta)</option>
                </select>
              </label>
              <div class="form-grid-full">
                <button type="submit" class="btn btn-primary btn-sm">
                  + Criar e Ativar Nova Organização
                </button>
              </div>
            </form>
          </article>

          {/* 1-Click Action Jump Cards */}
          <article class="module-card">
            <div class="panel-header">
              <div>
                <span class="module-code">ATALHOS DE GOVERNANÇA &amp; ENTREGÁVEIS</span>
                <h3 class="module-title">Ações rápidas conectadas ao Gêmeo 3D</h3>
              </div>
            </div>

            <div class="cards-grid-3">
              {quickActionCards.map((card) => (
                <div key={card.id} class="module-card">
                  <span class="module-code">{card.code}</span>
                  <h4 class="module-title">{card.titlePtBr}</h4>
                  <p class="module-desc">{card.descPtBr}</p>
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    onClick={() => onOpenTab?.(card.id)}
                  >
                    {card.ctaPtBr} →
                  </button>
                </div>
              ))}
            </div>
          </article>
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Component 2: StudioBottomStatusBar
// ---------------------------------------------------------------------------

const CAMERA_PRESETS: readonly StudioCameraPresetId[] = Object.freeze(['ISO', 'TOP', 'SUBSOLO']);

const CAMERA_PRESET_TOOLTIPS_PT_BR: Readonly<Record<StudioCameraPresetId, string>> = Object.freeze({
  ISO: 'Vista 3D inclinada (isométrica)',
  TOP: 'Vista de cima (planta)',
  SUBSOLO: 'Ver camadas do subsolo (raio-X)',
});

export function StudioBottomStatusBar(props: StudioBottomStatusBarProps) {
  const {
    snapshot,
    activeOrgName,
    activeOrgRole = 'Owner',
    digestHex,
    hoverCoords,
    activeSection = null,
    onOpenWorkbenchSection,
    onSelectCameraPreset,
  } = props;

  const [activeCameraPreset, setActiveCameraPreset] = useState<StudioCameraPresetId>('ISO');

  const shortDigest = useMemo(() => {
    if (typeof digestHex === 'string' && digestHex.trim().length >= 8) {
      return digestHex.trim().slice(0, 12);
    }
    const canonical = jcsCanonicalize({
      projectId: snapshot.projectId,
      crsEpsg: snapshot.crsEpsg,
      updatedAtIso: snapshot.updatedAtIso,
      elementCount: snapshot.elements.length,
      observationCount: snapshot.observations.length,
    });
    return sha3_256Hex(canonical).slice(0, 12);
  }, [
    digestHex,
    snapshot.projectId,
    snapshot.crsEpsg,
    snapshot.updatedAtIso,
    snapshot.elements.length,
    snapshot.observations.length,
  ]);

  const liveCoords = hoverCoords ?? snapshot.elements[0]?.position ?? { x: 0, y: 0, z: 0 };

  return (
    <footer
      class="studio-toolbar studio-bottom-bar"
      role="region"
      aria-label="Barra inferior de status, bancada visual e câmera 3D"
      data-testid="studio-bottom-status-bar"
    >
      {/* Active Org + Model Hash + CRS */}
      <div class="studio-toolbar-group">
        <button
          type="button"
          class="btn btn-sm"
          title="Alternar empresa e permissões de equipe (RBAC · FORCE RLS)"
          onClick={() => onOpenWorkbenchSection?.('actions_orgs')}
        >
          <ColorDotSvg color="#4ad6a5" size={8} />
          <span>{activeOrgName}</span>
          <span class="studio-subtab-badge">{activeOrgRole}</span>
        </button>

        <span class="brand-crs-tag" title="Código do projeto, assinatura digital .ecbt v2 e sistema de coordenadas">
          {snapshot.projectId} · #{shortDigest.slice(0, 8)} · EPSG:{snapshot.crsEpsg}
        </span>
      </div>

      {/* Quick Triad & Sub-Tab Launchers */}
      <div class="studio-toolbar-group" role="group" aria-label="Atalhos rápidos Modelo 3D, Dados e Equipe">
        {WORKBENCH_SUBTABS.map((tab) => {
          const isCurrent = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              class={isCurrent ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
              aria-pressed={isCurrent}
              title={tab.labelPtBr}
              onClick={() => onOpenWorkbenchSection?.(tab.id)}
            >
              {tab.shortLabelPtBr}
            </button>
          );
        })}
      </div>

      {/* Live 3D XYZ Coordinates + Quick Camera Presets */}
      <div class="studio-toolbar-group">
        <span
          class="brand-crs-tag"
          data-ecbyts-live-coords="true"
          aria-label="Coordenadas 3D ao vivo"
          title="Posição atual do cursor ou elemento selecionado em metros (X, Y, Z)"
        >
          X {liveCoords.x.toFixed(1)} · Y {liveCoords.y.toFixed(1)} · Z {liveCoords.z.toFixed(1)} m
        </span>
        <div class="studio-toolbar-group" role="group" aria-label="Ângulos rápidos de câmera 3D">
          {CAMERA_PRESETS.map((preset) => {
            const isSelected = activeCameraPreset === preset;
            return (
              <button
                key={preset}
                type="button"
                class={isSelected ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                aria-pressed={isSelected}
                title={CAMERA_PRESET_TOOLTIPS_PT_BR[preset]}
                onClick={() => {
                  setActiveCameraPreset(preset);
                  onSelectCameraPreset?.(preset);
                }}
              >
                {preset}
              </button>
            );
          })}
        </div>
      </div>
    </footer>
  );
}
