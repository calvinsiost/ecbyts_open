// AGPL-3.0-only - Clean-room 5-workspace modular application shell for ecbyts-zero (AT-090, AT-093, AT-098, AT-100).

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { FunctionComponent } from 'preact';
import type {
  AnalyticalObservation,
  GhgActivityInput,
  MultiDigestEnvelopeV2,
  PhysicalInvariantCheck,
  RegulatoryMatrix,
  SupportedLocale,
  TwinElement,
  TwinElementFamily,
  TwinProjectSnapshot,
  VerticalDomainId,
} from '../contracts/types.ts';
import { NORMATIVE_CRITERIA, evaluateObservations } from '../domain/normativeCatalog.ts';
import { DEFAULT_CONTAMINATED_SITES_PRESET } from '../domain/bootDefaultPreset.ts';

let cachedSamplePresetsMod: typeof import('../domain/sampleProjects.ts') | null = null;

function getVerticalPreset(vertical: VerticalDomainId): TwinProjectSnapshot {
  if (cachedSamplePresetsMod) return cachedSamplePresetsMod.getVerticalPreset(vertical);
  return DEFAULT_CONTAMINATED_SITES_PRESET;
}

function ensureSamplePresetsLoaded(): Promise<typeof import('../domain/sampleProjects.ts')> {
  if (cachedSamplePresetsMod) return Promise.resolve(cachedSamplePresetsMod);
  return import('../domain/sampleProjects.ts').then((mod) => {
    cachedSamplePresetsMod = mod;
    return mod;
  });
}
import { computeTwinScores } from '../domain/environmentalCalc.ts';
import { evaluateLicenseHealth } from '../domain/licenseHealth.ts';
import {
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
  ensureLocaleLoaded,
  isLocaleLoaded,
  isRtlLocale,
  resolveInitialAppLocale,
  t,
  type TranslationKey,
} from '../i18n/bootCore.ts';
import type { GuidedTourDefinition, GuidedTourSessionState } from '../domain/guidedToursCatalog.ts';
import type { TwinViewportHandle, TwinViewportOptions } from '../viz3d/TwinViewport3D.ts';
import type { ProjectSealHistory } from '../domain/sealAttestation.ts';
import type { SealAttestationTabPanelProps } from './SealAttestationTabPanel.tsx';
import type { SolversGeoStudioPanelProps } from './SolversGeoStudioPanel.tsx';
import type { IngestionBiStudioPanelProps } from './IngestionBiStudioPanel.tsx';
import type { FormalOptStudioPanelProps } from './FormalOptStudioPanel.tsx';
import type { AssistantMarketplacePanelProps } from './AssistantMarketplacePanel.tsx';
import type { CommandPaletteDirectoryModalProps } from './CommandPaletteDirectoryModal.tsx';
import type { GuidedTourOverlayProps } from './GuidedTourOverlay.tsx';
import type { ResourceDirectoryItem } from '../domain/commandPaletteDirectoryEngine.ts';
import type { SupervisoryHitlDrawerProps } from './SupervisoryHitlDrawer.tsx';
import type { CausalLoopInsightBarProps } from './CausalLoopInsightBar.tsx';
import type { OperatorExercisePanelProps } from './OperatorExercisePanel.tsx';
import type { DualEcbtComparePanelProps } from './DualEcbtComparePanel.tsx';
import type {
  DecisionMacMonteCarloPanelProps,
  DecisionWorkbenchSubTool,
} from './DecisionMacMonteCarloPanel.tsx';
import type {
  ProjectErpSubToolId,
  ProjectManagementErpPanelProps,
} from './ProjectManagementErpPanel.tsx';
import type {
  ActiveContextMenuState,
  SmartContextMenuOverlayProps,
  StudioMetricKey,
} from './SmartContextMenuOverlay.tsx';
import type {
  HelpGlossaryShortcutsModalProps,
  HelpModalInitialSection,
} from './HelpGlossaryShortcutsModal.tsx';
import type { CatalogConsultingPanelProps } from './CatalogConsultingPanel.tsx';
import type { ComplianceGhgTabsPanelProps } from './ComplianceGhgTabsPanel.tsx';
import type { TerritorialDecisionPanelProps } from './TerritorialDecisionPanel.tsx';
import type { NotificationsTrashDrawerProps } from './NotificationsTrashDrawer.tsx';
import type {
  AuthModalActiveSessionItem,
  EcbytsAuthLoginModalProps,
} from './EcbytsAuthLoginModal.tsx';
import type { EcbytsWebMessengerShellProps } from './EcbytsWebMessengerShell.tsx';
import type { Imported3dSceneAssembly } from '../domain/bimIfcGisCad3dBridgeEngine.ts';
import type {
  NotificationItem,
  TrashItemRecord,
  WhatsNewEntry,
} from '../domain/workspaceTabsTrashNotificationsEngine.ts';
import type {
  MetricProvenanceCard,
  SceneHudVisibilityMap,
} from '../domain/smartContextMenuEngine.ts';
import type {
  CadToolMode,
  Cinema3dStudioChromeProps,
  CinemaAtmospherePreset,
  CinemaExtendedMatrix,
  CinemaOpenModelPayload,
  CinemaOpenSectorId,
  CinemaRouteFlow,
  CinemaShowcaseCaseEntry,
  CinemaShowcaseCaseId,
  CinemaTerrainStyle,
  LiveCoords3D,
  StudioLayoutMode,
  StudioLensMode,
  StudioSubsurfaceUiState,
} from './Cinema3dStudioChrome.tsx';
import type {
  BuildEnrichedAgentStateParams,
  HitlActionProposal,
} from '../agent/webMcpAdapter.ts';
import type {
  CausalConfidenceLoopReport,
  RecommendedWellAction,
} from '../domain/causalConfidenceLoop.ts';
import { EcbytsBrandMark } from './EcbytsBrandMark.tsx';
import type { RealFileIntakeBarProps } from './RealFileIntakeBar.tsx';
type IntlStudioAppAdapterModule = typeof import('../i18n/intlStudioAppAdapter.ts');
type JurisdictionId = import('../domain/internationalNormativeCartridges.ts').JurisdictionId;
import {
  readSavedProjectSnapshotSync,
  type WorkspaceSaveStatus,
} from './localSnapshotSyncReader.ts';

type WorkspaceId =
  | 'ws_studio'
  | 'ws_analysis'
  | 'ws_compliance'
  | 'ws_custody'
  | 'ws_explore';

type ActiveTab =
  | 'studio'
  | 'ingestionBi'
  | 'solvers'
  | 'decisionAnalytics'
  | 'engineeringDeep'
  | 'operatorCas'
  | 'compliance'
  | 'ghgLca'
  | 'territorialDecision'
  | 'projectErp'
  | 'complianceDeep'
  | 'seal'
  | 'formalOpt'
  | 'custodyDeep'
  | 'assistantMarket'
  | 'catalog'
  | 'accountCommunity';
type UiTheme = 'dark' | 'light' | 'high-contrast';
type GuidedToursModule = typeof import('../domain/guidedToursCatalog.ts');
type WebMcpAdapterModule = typeof import('../agent/webMcpAdapter.ts');

interface ExtendedEngineeringPanelProps {
  readonly snapshot: TwinProjectSnapshot;
}

interface ComplianceEsgDeepPanelProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly mode?: 'compliance' | 'custody';
}

import type { WorkspaceAccountCommunityPanelProps } from './WorkspaceAccountCommunityPanel.tsx';

interface CinemaViewportCallbacks {
  readonly onHoverCoords?: (coords: { x: number; y: number; z: number } | null) => void;
  readonly onMoveElement?: (id: string, nextPos: { x: number; y: number; z: number }) => void;
  readonly onMeasureDistance?: (res: {
    distanceM: number;
    pointA: { x: number; y: number; z: number };
    pointB: { x: number; y: number; z: number };
  }) => void;
  readonly onContextMenuRequest?: (req: {
    readonly clientX: number;
    readonly clientY: number;
    readonly targetKind: '3d_element' | '3d_canvas';
    readonly elementId: string | null;
  }) => void;
  readonly onCanvasCreateClick?: (
    mode: string,
    point: { readonly x: number; readonly y: number; readonly z: number },
  ) => void;
  readonly onSectionLineDrawn?: (line: {
    readonly ax: number;
    readonly ay: number;
    readonly bx: number;
    readonly by: number;
  }) => void;
  readonly onOutOfViewportChange?: (evaluation: {
    readonly isOutOfViewport: boolean;
    readonly distanceMeters: number;
    readonly suggestedActionLabel: string;
  }) => void;
}

interface CinemaViewportSceneOptions extends TwinViewportOptions {
  readonly atmospherePreset?: CinemaAtmospherePreset;
  readonly terrainStyle?: CinemaTerrainStyle;
  readonly routeFlows?: readonly CinemaRouteFlow[];
  readonly showVoxels?: boolean;
  readonly showCrossSection?: boolean;
  readonly firstPersonMode?: boolean;
  readonly cadToolMode?: CadToolMode;
}

const MAX_CAD_UNDO_HISTORY = 25;

const TERRAIN_BY_VERTICAL: Readonly<Partial<Record<VerticalDomainId, CinemaTerrainStyle>>> = {
  water_sanitation: 'sanitation_aerial',
  mining_aggregates: 'mine_relief',
  occupational_ohs: 'mine_relief',
  geotech_dams: 'mine_relief',
  agro_carbon_mrv: 'urban_forest',
  atmospheric_emissions: 'datacenter_aerial',
};

function defaultTerrainForVertical(vertical: VerticalDomainId): CinemaTerrainStyle {
  return TERRAIN_BY_VERTICAL[vertical] ?? 'industrial_site';
}

interface WorkspaceSubTabDef {
  readonly id: ActiveTab;
  readonly label: string;
}

interface OpenEcbtKeyTab {
  readonly tabId: string;
  readonly label: string;
  readonly vertical: VerticalDomainId;
  readonly terrainStyle: CinemaTerrainStyle;
  readonly atmospherePreset: CinemaAtmospherePreset;
  readonly snapshot: TwinProjectSnapshot;
}

interface WorkspaceDefinition {
  readonly id: WorkspaceId;
  readonly defaultTab: ActiveTab;
  readonly labelKey: TranslationKey;
  readonly plainLabelPtBr: string;
  readonly subTabs: readonly WorkspaceSubTabDef[];
}

const WORKSPACE_DEFS: readonly WorkspaceDefinition[] = [
  {
    id: 'ws_studio',
    defaultTab: 'studio',
    labelKey: 'ws.project3d',
    plainLabelPtBr: 'Cena 3D e Camadas do Terreno',
    subTabs: [],
  },
  {
    id: 'ws_analysis',
    defaultTab: 'solvers',
    labelKey: 'ws.dataAnalysis',
    plainLabelPtBr: 'Planilhas, Sondagens e Mapas',
    subTabs: [
      { id: 'ingestionBi', label: 'Planilhas de Campo e Gráficos' },
      { id: 'solvers', label: 'Sondagens, Plumas e Hidrogeologia' },
      { id: 'decisionAnalytics', label: 'Curva MAC, Monte Carlo, Sankey e Hipóteses' },
      { id: 'engineeringDeep', label: 'Camadas do Terreno, Sensores e Mapas' },
      { id: 'operatorCas', label: 'Consulta de Substâncias e Exercícios' },
    ],
  },
  {
    id: 'ws_compliance',
    defaultTab: 'compliance',
    labelKey: 'ws.complianceEsg',
    plainLabelPtBr: 'Licenças, Normas e Emissões',
    subTabs: [
      { id: 'compliance', label: 'Licenças Ambientais e Prazos' },
      { id: 'ghgLca', label: 'Emissões Atmosféricas e Ciclo de Vida' },
      { id: 'territorialDecision', label: 'Cenários, Custos e Regras' },
      { id: 'projectErp', label: 'Gestão de Projetos, CNPJ, Cronograma e Horas' },
      { id: 'complianceDeep', label: 'Risco à Saúde e Impactos Ambientais' },
    ],
  },
  {
    id: 'ws_custody',
    defaultTab: 'seal',
    labelKey: 'ws.reportSeal',
    plainLabelPtBr: 'Selo Ambiental e Verificação Matemática',
    subTabs: [
      { id: 'seal', label: 'Autodeclaração Ambiental (ISO 14021)' },
      { id: 'formalOpt', label: 'Verificação Matemática e Otimização' },
      { id: 'custodyDeep', label: 'Histórico, Rastreabilidade e Custos' },
    ],
  },
  {
    id: 'ws_explore',
    defaultTab: 'assistantMarket',
    labelKey: 'ws.exploreAi',
    plainLabelPtBr: 'Assistente, IA Corporativa e Consultoria',
    subTabs: [
      { id: 'assistantMarket', label: 'Assistente Local Grátis e Bacias IBGE' },
      { id: 'catalog', label: 'IA Corporativa e Consultoria' },
      { id: 'accountCommunity', label: 'Conta, Vínculos e Planos' },
    ],
  },
];

const WORKSPACE_BY_ID = Object.fromEntries(
  WORKSPACE_DEFS.map((w) => [w.id, w]),
) as Readonly<Record<WorkspaceId, WorkspaceDefinition>>;

const TAB_TO_WORKSPACE = Object.fromEntries(
  WORKSPACE_DEFS.flatMap((w) => [
    [w.defaultTab, w.id],
    ...w.subTabs.map((s) => [s.id, w.id] as const),
  ]),
) as Readonly<Record<ActiveTab, WorkspaceId>>;

const ALT_SHORTCUT_TABS = 'studio solvers compliance seal assistantMarket ingestionBi ghgLca formalOpt catalog'.split(' ') as readonly ActiveTab[];

const VERTICAL_IDS = 'contaminated_sites geotech_dams agro_carbon_mrv mining_aggregates occupational_ohs atmospheric_emissions water_sanitation'.split(' ') as readonly VerticalDomainId[];

interface OpenSectorGroupDef {
  readonly id: string;
  readonly labelPtBr: string;
  readonly items: readonly {
    readonly id: CinemaOpenSectorId;
    readonly labelPtBr: string;
    readonly i18nKey?: TranslationKey;
  }[];
}

const OPEN_SECTOR_OPTGROUPS: readonly OpenSectorGroupDef[] = [
  {
    id: 'subsoil_water',
    labelPtBr: 'Meio Físico, Água & Saneamento',
    items: [
      { id: 'contaminated_sites', labelPtBr: 'Áreas Contaminadas (GAC)', i18nKey: 'vertical.contaminated_sites' },
      { id: 'sanitation_water_eta_ete', labelPtBr: 'Saneamento (ETA, ETE & Reúso)' },
      { id: 'watersheds_hydrology', labelPtBr: 'Bacias Hidrográficas & ANA/CNRH' },
      { id: 'geotech_dams', labelPtBr: 'Geotecnia, Barragens & Taludes', i18nKey: 'vertical.geotech_dams' },
    ],
  },
  {
    id: 'industry_energy',
    labelPtBr: 'Indústria, Energia & Infraestrutura',
    items: [
      { id: 'rare_earths_mining', labelPtBr: 'Terras Raras, Mineração & Beneficiamento' },
      { id: 'ai_datacenters_critical', labelPtBr: 'Data Centers IA & Infraestrutura Crítica' },
      { id: 'renewable_energy_bess_h2', labelPtBr: 'Energia Renovável, BESS & Hidrogênio' },
      { id: 'chemical_petrochemical', labelPtBr: 'Indústria Química, Petroquímica & Manufatura' },
      { id: 'solid_waste_circular', labelPtBr: 'Resíduos Sólidos, Aterros & Circular' },
      { id: 'ports_logistics_linear', labelPtBr: 'Portos, Rodovias, Ferrovias & Lineares' },
      { id: 'atmospheric_noise_air', labelPtBr: 'Emissões Atmosféricas, Ruído & Ar' },
    ],
  },
  {
    id: 'territory_cities',
    labelPtBr: 'Território, Clima, Natureza & Cidades',
    items: [
      { id: 'agro_carbon_mrv', labelPtBr: 'Agropecuária & Carbono MRV', i18nKey: 'vertical.agro_carbon_mrv' },
      { id: 'forestry_biodiversity_eudr', labelPtBr: 'Florestas, Biodiversidade & EUDR' },
      { id: 'urban_cities_microclimate', labelPtBr: 'Cidades, Floresta Urbana & Microclima' },
      { id: 'construction_bim_env', labelPtBr: 'Construção Civil & BIM Ambiental' },
      { id: 'coastal_marine_aquaculture', labelPtBr: 'Zona Costeira, Marinha & Aquicultura' },
    ],
  },
  {
    id: 'people_esg',
    labelPtBr: 'Pessoas, SST & Governança ESG',
    items: [
      { id: 'occupational_ohs', labelPtBr: 'SST, Saúde Ocupacional & NRs', i18nKey: 'vertical.occupational_ohs' },
      { id: 'esg_licensing_diligence', labelPtBr: 'Licenciamento Ambiental, ESG & Due Diligence' },
    ],
  },
  {
    id: 'open_custom',
    labelPtBr: 'Empreendimento Livre / Qualquer Setor',
    items: [
      { id: 'custom_any_sector', labelPtBr: 'Qualquer Setor / Personalizado (Livre)' },
    ],
  },
];

const OPEN_SECTOR_ID_SET: ReadonlySet<string> = new Set(
  OPEN_SECTOR_OPTGROUPS.flatMap((group) => group.items.map((item) => item.id)),
);

const OPEN_UNIT_SUGGESTIONS: readonly string[] =
  'ug/L mg/L ng/L mg/kg ug/kg ug/m3 mg/Nm³ dB(A) mm/s UFC/100mL % °C pH ppm tCO2e'.split(' ');

const OPEN_MATRIX_SUGGESTIONS: readonly {
  readonly code: CinemaExtendedMatrix;
  readonly label: string;
}[] = (
  [
    ['groundwater', 'Água Subterrânea (ug/L)'],
    ['surface_water_effluent', 'Água Superficial / Efluente'],
    ['soil_industrial', 'Solo Industrial (mg/kg)'],
    ['soil_residential', 'Solo Residencial (mg/kg)'],
    ['soil_agricultural', 'Solo Agrícola (mg/kg)'],
    ['ambient_air_emission', 'Ar Ambiente / Emissão'],
    ['noise_vibration_ohs', 'Ruído / Vibração / SST'],
    ['solid_waste_tailings', 'Rejeito / Resíduo Sólido'],
    ['sediment_biota', 'Sedimento / Biota'],
  ] as const
).map(([code, label]) => ({ code, label }));

const COMPACT_KPI_STYLE = {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '0.28rem 0.58rem',
  gap: '0.35rem',
} as const;

const POPOVER_MENU_STYLE = {
  position: 'absolute',
  top: 'calc(100% + 0.35rem)',
  zIndex: 80,
  margin: 0,
  padding: '0.45rem',
  minWidth: '220px',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.35rem',
  background: 'var(--bg-surface-elevated)',
  border: '1px solid var(--border-strong)',
  borderRadius: 'var(--radius-md)',
  boxShadow: 'var(--shadow-card)',
} as const;

const SUMMARY_BTN_STYLE = { listStyle: 'none', cursor: 'pointer' } as const;
function mapVerticalToOpenSector(v: VerticalDomainId): CinemaOpenSectorId {
  if (v === 'mining_aggregates') return 'rare_earths_mining';
  if (v === 'atmospheric_emissions') return 'atmospheric_noise_air';
  return v === 'geotech_dams' || v === 'agro_carbon_mrv' || v === 'occupational_ohs'
    ? (v as CinemaOpenSectorId)
    : 'contaminated_sites';
}

function defaultUnitForMatrix(m: CinemaExtendedMatrix): string {
  return m === 'groundwater'
    ? 'ug/L'
    : m === 'surface_water_effluent'
      ? 'mg/L'
      : m === 'ambient_air_emission'
        ? 'ug/m3'
        : m === 'noise_vibration_ohs'
          ? 'dB(A)'
          : 'mg/kg';
}

const FAMILY_LABELS_PT_BR: Readonly<Record<TwinElementFamily, string>> = {
  monitoring_well: 'Poço de Monitoramento',
  soil_stratum: 'Camada de Solo',
  contaminant_plume: 'Pluma de Contaminação',
  engineered_structure: 'Estrutura / Edificação',
  water_body: 'Corpo Hídrico',
  iot_sensor: 'Sensor de Campo',
  sensitive_receptor: 'Receptor Sensível',
  emission_source: 'Fonte de Emissão',
};

const VERTICAL_SET: ReadonlySet<string> = new Set(VERTICAL_IDS);
const TAB_SET: ReadonlySet<string> = new Set(Object.keys(TAB_TO_WORKSPACE));

function resolveRouteTarget(rawToken: string | null): {
  readonly workspace: WorkspaceId;
  readonly tab: ActiveTab;
} {
  if (rawToken !== null) {
    const token = rawToken === 'formal' ? 'formalOpt' : rawToken;
    if (TAB_SET.has(token)) {
      const tab = token as ActiveTab;
      return { workspace: TAB_TO_WORKSPACE[tab], tab };
    }
    if (Object.prototype.hasOwnProperty.call(WORKSPACE_BY_ID, token)) {
      const ws = WORKSPACE_BY_ID[token as WorkspaceId];
      return { workspace: ws.id, tab: ws.defaultTab };
    }
  }
  return { workspace: 'ws_studio', tab: 'studio' };
}

const SOLVER_ALIAS_TO_SLUG: Readonly<Record<string, string>> = Object.freeze(
  Object.assign(Object.create(null) as Record<string, string>, {
    'streeter-phelps-od-dbo': 'streeter-phelps-od-dbo',
    'streeter-phelps': 'streeter-phelps-od-dbo',
    streeter: 'streeter-phelps-od-dbo',
    'od-dbo': 'streeter-phelps-od-dbo',
    'drenagem-acida-mina-aba': 'drenagem-acida-mina-aba',
    aba: 'drenagem-acida-mina-aba',
    dam: 'drenagem-acida-mina-aba',
    'drenagem-acida': 'drenagem-acida-mina-aba',
    'atenuacao-natural-mna-pluma': 'atenuacao-natural-mna-pluma',
    mna: 'atenuacao-natural-mna-pluma',
    'atenuacao-natural': 'atenuacao-natural-mna-pluma',
    'quociente-perigo-risco-saude': 'quociente-perigo-risco-saude',
    hq: 'quociente-perigo-risco-saude',
    rags: 'quociente-perigo-risco-saude',
    elcr: 'quociente-perigo-risco-saude',
    'risco-saude': 'quociente-perigo-risco-saude',
    'balanco-hidrico-reuso-industrial': 'balanco-hidrico-reuso-industrial',
    reuso: 'balanco-hidrico-reuso-industrial',
    'balanco-hidrico': 'balanco-hidrico-reuso-industrial',
  }),
);

function lookupSolverRouteAlias(token: string): string | undefined {
  if (token.length === 0 || token === '__proto__' || token === 'constructor' || token === 'prototype') {
    return undefined;
  }
  if (!Object.hasOwn(SOLVER_ALIAS_TO_SLUG, token)) return undefined;
  const matched = SOLVER_ALIAS_TO_SLUG[token];
  return typeof matched === 'string' ? matched : undefined;
}

function mapLegacyToolsQuery(rawTools: string, rawSubTool: string, rawSolver = ''): {
  readonly mappedTab: ActiveTab | null;
  readonly decisionSubTool?: DecisionWorkbenchSubTool;
  readonly erpSubTool?: ProjectErpSubToolId;
  readonly solverSlug?: string;
  readonly openSystemCatalog: boolean;
} {
  const cleanSolver = rawSolver.trim().toLowerCase();
  const cleanTools = rawTools.trim().toLowerCase();
  const cleanSubTool = rawSubTool.trim().toLowerCase();
  const explicitSolver = lookupSolverRouteAlias(cleanSolver);
  const toolsSolver = lookupSolverRouteAlias(cleanTools);
  if (explicitSolver !== undefined) {
    return { mappedTab: 'decisionAnalytics', decisionSubTool: 'solver_host', solverSlug: explicitSolver, openSystemCatalog: false };
  }
  if (cleanSubTool === 'solver_host') {
    return {
      mappedTab: 'decisionAnalytics',
      decisionSubTool: 'solver_host',
      ...(toolsSolver !== undefined ? { solverSlug: toolsSolver } : {}),
      openSystemCatalog: false,
    };
  }
  if (cleanSubTool === 'mac' || cleanSubTool === 'monte_carlo' || cleanSubTool === 'sankey' || cleanSubTool === 'hypothesis' || cleanSubTool === 'calculator') {
    return { mappedTab: 'decisionAnalytics', decisionSubTool: cleanSubTool, openSystemCatalog: false };
  }
  if (cleanSubTool === 'areas_cnpj' || cleanSubTool === 'contracts' || cleanSubTool === 'wbs_gantt_eva' || cleanSubTool === 'timesheet') {
    return { mappedTab: 'projectErp', erpSubTool: cleanSubTool, openSystemCatalog: false };
  }
  if (toolsSolver !== undefined) {
    return { mappedTab: 'decisionAnalytics', decisionSubTool: 'solver_host', solverSlug: toolsSolver, openSystemCatalog: false };
  }
  switch (cleanTools) {
    case 'system-catalog':
      return { mappedTab: null, openSystemCatalog: true };
    case 'solver_host':
    case 'solver-host':
    case 'solver_pack':
    case 'solvers-declarativos':
      return { mappedTab: 'decisionAnalytics', decisionSubTool: 'solver_host', openSystemCatalog: false };
    case 'mac-curve':
    case 'macc':
    case 'financial':
      return { mappedTab: 'decisionAnalytics', decisionSubTool: 'mac', openSystemCatalog: false };
    case 'uncertainty-hub':
    case 'scenario-simulation':
    case 'monte-carlo':
      return { mappedTab: 'decisionAnalytics', decisionSubTool: 'monte_carlo', openSystemCatalog: false };
    case 'energy-sankey':
    case 'sankey':
      return { mappedTab: 'decisionAnalytics', decisionSubTool: 'sankey', openSystemCatalog: false };
    case 'hypothesis-test':
    case 'background-lab':
      return { mappedTab: 'decisionAnalytics', decisionSubTool: 'hypothesis', openSystemCatalog: false };
    case 'calculator':
      return { mappedTab: 'decisionAnalytics', decisionSubTool: 'calculator', openSystemCatalog: false };
    case 'area-registry':
      return { mappedTab: 'projectErp', erpSubTool: 'areas_cnpj', openSystemCatalog: false };
    case 'contracts':
    case 'budget':
    case 'cost-center':
      return { mappedTab: 'projectErp', erpSubTool: 'contracts', openSystemCatalog: false };
    case 'wbs':
    case 'gantt':
    case 'eva':
    case 'proj-exec':
      return { mappedTab: 'projectErp', erpSubTool: 'wbs_gantt_eva', openSystemCatalog: false };
    case 'timekeeper':
    case 'timesheet':
      return { mappedTab: 'projectErp', erpSubTool: 'timesheet', openSystemCatalog: false };
    default:
      return { mappedTab: null, openSystemCatalog: false };
  }
}

function readInitialRouteState(): {
  readonly vertical: VerticalDomainId;
  readonly workspace: WorkspaceId;
  readonly tab: ActiveTab;
  readonly locale: SupportedLocale;
  readonly messengerDefault: boolean;
  readonly messengerView: string;
  readonly channelSlug: string;
  readonly hasDirectCaseOrModel: boolean;
  readonly decisionSubTool?: DecisionWorkbenchSubTool;
  readonly erpSubTool?: ProjectErpSubToolId;
  readonly solverSlug?: string;
  readonly openSystemCatalog: boolean;
} {
  const pathname = globalThis.location?.pathname ?? '';
  const search = globalThis.location?.search ?? '';
  const params = new URLSearchParams(search);
  const g = (k: string): string => params.get(k)?.trim().toLowerCase() ?? '';
  const qVertical = params.get('vertical');
  const legacyMap = mapLegacyToolsQuery(g('tools'), g('subtool'), g('solver'));
  const qTab = params.get('tab') ?? legacyMap.mappedTab;
  const qUi = g('ui');
  const qView = g('view');
  const qChannel = params.get('channel')?.trim() ?? '';
  const isBilling = Boolean(g('checkout')) || g('item') === 'iso14021_seal' || ['pro', 'enterprise', 'free'].includes(g('plan'));
  const forceClassic = qUi === 'studio' || g('classic') === '1' || Boolean(g('tour') || g('lens')) || (qTab !== null && qTab !== 'studio' && qTab !== 'formalOpt');
  const messengerDefault = qUi === 'messenger' || qView.length > 0 || qChannel.length > 0 || !forceClassic;
  const target = resolveRouteTarget(qTab !== null && !messengerDefault ? qTab : !messengerDefault && isBilling ? 'accountCommunity' : null);
  const nav = globalThis.navigator;
  let storedLocale: string | null = null;
  try {
    storedLocale = globalThis.localStorage?.getItem('ecbyts_locale') ?? null;
  } catch {
    storedLocale = null;
  }
  return {
    vertical: qVertical !== null && VERTICAL_SET.has(qVertical) ? (qVertical as VerticalDomainId) : 'contaminated_sites',
    workspace: target.workspace,
    tab: target.tab,
    locale: resolveInitialAppLocale(pathname, search, {
      storedLocale,
      browserLanguages: nav?.languages?.length ? nav.languages : nav?.language ? [nav.language] : null,
    }),
    messengerDefault,
    messengerView: qView || (qTab === 'formalOpt' ? 'lean4' : isBilling ? 'account' : ''),
    channelSlug: qChannel,
    hasDirectCaseOrModel: Boolean((params.get('case') ?? params.get('model'))?.trim()),
    ...(legacyMap.decisionSubTool !== undefined ? { decisionSubTool: legacyMap.decisionSubTool } : {}),
    ...(legacyMap.erpSubTool !== undefined ? { erpSubTool: legacyMap.erpSubTool } : {}),
    ...(legacyMap.solverSlug !== undefined ? { solverSlug: legacyMap.solverSlug } : {}),
    openSystemCatalog: legacyMap.openSystemCatalog,
  };
}

function createBlankVerticalSnapshot(
  vertical: VerticalDomainId,
  verticalLabel: string,
): TwinProjectSnapshot {
  const nowIso = new Date().toISOString();
  const baseEpsg = getVerticalPreset(vertical).crsEpsg;
  return {
    projectId: `proj-novo-${vertical.replace(/_/g, '-')}`,
    title: `Novo Projeto · ${verticalLabel}`,
    vertical,
    crsEpsg: baseEpsg,
    updatedAtIso: nowIso,
    epistemicClass: 'REAL_PROJECT_DRAFT',
    elements: [
      {
        id: 'base-ground-01',
        partitionId: 'part-area-01',
        family: 'soil_stratum',
        label: 'Terreno Base (0 a -4 m)',
        position: { x: 0, y: 0, z: -2 },
        dimensions: { width: 60, depth: 60, height: 4 },
        attributes: { origin: 'blank_project' },
        dataOrigin: 'blueprint_scaffold',
      },
    ],
    observations: [],
    conditions: [],
    ghgInputs: [],
    lcaInputs: [],
  };
}

function hydrateCalcHandoff(base: TwinProjectSnapshot) {
  const sp = new URLSearchParams(globalThis.location?.search ?? '');
  const rawSub = sp.get('calc_sub')?.trim() ?? '';
  const rawVal = (sp.get('calc_val') ?? '').trim().replace(',', '.');
  const concentration = Number(rawVal);
  if (!rawSub || !rawVal || !Number.isFinite(concentration) || concentration < 0) return null;
  const rawMat = (sp.get('calc_mat') ?? '').trim().toLowerCase().replace(/_(?:ug_l|mg_kg)$/, '');
  const matrix: RegulatoryMatrix =
    rawMat === 'soil_residential' || rawMat === 'soil_industrial' || rawMat === 'soil_agricultural'
      ? rawMat
      : 'groundwater';
  const unit = matrix === 'groundwater' ? 'ug/L' : 'mg/kg';
  const belowDetectionLimit = sp.get('calc_lq') === '1' || sp.get('calc_lq') === 'true';
  const matched = NORMATIVE_CRITERIA.find(
    (c) => c.substanceKey === rawSub.toLowerCase() || c.substanceName.toLowerCase() === rawSub.toLowerCase(),
  );
  const substanceKey = matched?.substanceKey ?? rawSub.toLowerCase();
  const substanceLabel = matched?.substanceName ?? rawSub;
  const well = base.elements.find((e) => e.family === 'monitoring_well') ?? base.elements[0];
  const elementId = well?.id ?? 'mw-calc-01';
  const nowIso = new Date().toISOString();
  const obs: AnalyticalObservation = {
    id: 'obs-calc-handoff',
    elementId,
    campaignCode: 'CALC-CONAMA',
    sampledAtIso: nowIso,
    substanceKey,
    matrix,
    concentration,
    unit,
    belowDetectionLimit,
    ...(belowDetectionLimit ? { censoringQualifier: '<LQ' as const } : {}),
    dataOrigin: 'field_measured',
  };
  const snap: TwinProjectSnapshot = {
    ...base,
    projectId: `proj-calc-${substanceKey.replace(/[^a-z0-9-]+/gi, '-')}`,
    title: `Triagem · ${substanceLabel}`,
    updatedAtIso: nowIso,
    epistemicClass: 'REAL_PROJECT_DRAFT',
    elements: base.elements.map((e) => ({ ...e, dataOrigin: e.dataOrigin ?? 'blueprint_scaffold' })),
    observations: [obs],
  };
  return { snap, elementId, substanceLabel, matrix, unit, val: String(concentration), belowDetectionLimit };
}

function useLazyPanel<P>(
  active: boolean,
  comp: FunctionComponent<P> | null,
  setComp: (updater: () => FunctionComponent<P>) => void,
  load: () => Promise<FunctionComponent<P>>,
): void {
  useEffect(() => {
    if (!active || comp) return;
    let ok = true;
    const go = (n: number): void => {
      void load().then(
        (c) => ok && setComp(() => c),
        () => ok && n > 0 && setTimeout(() => go(0), 600),
      );
    };
    go(1);
    return () => { ok = false; };
  }, [active, comp]);
}

const initialMessengerPreload = readInitialRouteState().messengerDefault
  ? import('./EcbytsWebMessengerShell.tsx')
  : null;

export function App() {
  const [initialRoute] = useState(readInitialRouteState);
  const [locale, setLocale] = useState<SupportedLocale>(initialRoute.locale);
  const [, setI18nRevision] = useState(0);
  const localeReady = isLocaleLoaded(locale);
  const [theme, setTheme] = useState<UiTheme>('dark');
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceId>(initialRoute.workspace);
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialRoute.tab);
  const [vertical, setVertical] = useState<VerticalDomainId>(initialRoute.vertical);
  const [calcHandoff] = useState(() => hydrateCalcHandoff(getVerticalPreset(initialRoute.vertical)));
  const [initialPersisted] = useState<TwinProjectSnapshot | null>(() =>
    calcHandoff || initialRoute.hasDirectCaseOrModel
      ? null
      : readSavedProjectSnapshotSync(initialRoute.vertical, undefined, null),
  );
  const [snapshot, setSnapshot] = useState<TwinProjectSnapshot>(
    () => calcHandoff?.snap ?? initialPersisted ?? getVerticalPreset(initialRoute.vertical),
  );
  const [saveStatus, setSaveStatus] = useState<WorkspaceSaveStatus>(() =>
    calcHandoff || initialPersisted ? 'saved_local' : 'unsaved_demo',
  );
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [syncFeedback, setSyncFeedback] = useState<string>(() =>
    calcHandoff
      ? `Cálculo importado (${calcHandoff.substanceLabel}: ${calcHandoff.belowDetectionLimit ? '<LQ ' : ''}${calcHandoff.val} ${calcHandoff.unit}).`
      : '',
  );
  const [selectedElementId, setSelectedElementId] = useState<string | null>(() => {
    if (calcHandoff) return calcHandoff.elementId;
    const base = initialPersisted ?? getVerticalPreset(initialRoute.vertical);
    return base.elements[1]?.id ?? base.elements[0]?.id ?? null;
  });

  const [messengerMode, setMessengerMode] = useState<boolean>(initialRoute.messengerDefault);
  const [LazyMessengerShell, setLazyMessengerShell] =
    useState<FunctionComponent<EcbytsWebMessengerShellProps> | null>(null);
  const [studioLayoutMode, setStudioLayoutMode] = useState<StudioLayoutMode>('trabalho');
  const [canvasExpanded, setCanvasExpanded] = useState(false);
  const [showNewProjectWizard, setShowNewProjectWizard] = useState(false);

  const [scene3dActive, setScene3dActive] = useState(
    () => typeof globalThis.innerWidth === 'number',
  );
  const [scene3dLoading, setScene3dLoading] = useState(false);
  const [scene3dError, setScene3dError] = useState<string | null>(null);
  const [highLodEnabled, setHighLodEnabled] = useState(true);
  const [showShadowZone3d, setShowShadowZone3d] = useState(true);
  const [showLabels3d, setShowLabels3d] = useState(false);
  const [photoMode3d, setPhotoMode3d] = useState(false);
  const [solarHourBrt, setSolarHourBrt] = useState(10.5);
  const [randomSeed, setRandomSeed] = useState(20261124);
  const [viewportHostEl, setViewportHostEl] = useState<HTMLDivElement | null>(null);
  const viewportHandleRef = useRef<TwinViewportHandle | null>(null);

  // Cinema 3D Studio Chrome, Open Library & CAD Editor state (AT-109, AT-114, lazy-loaded)
  const [selectedSectorId, setSelectedSectorId] = useState<CinemaOpenSectorId>(() =>
    mapVerticalToOpenSector(initialRoute.vertical),
  );
  const [studioLens, setStudioLens] = useState<StudioLensMode>(() => {
    try {
      const qLens = new URLSearchParams(globalThis.location?.search ?? '').get('lens');
      if (qLens === 'dual_ecbt' || qLens === 'systemic_2d') {
        return qLens;
      }
    } catch {
      // ignore non-browser test runtime
    }
    return '3d';
  });
  const [LazyDualEcbtPanel, setLazyDualEcbtPanel] =
    useState<FunctionComponent<DualEcbtComparePanelProps> | null>(null);
  const [atmospherePreset, setAtmospherePreset] = useState<CinemaAtmospherePreset>('aerial');
  const [terrainStyle, setTerrainStyle] = useState<CinemaTerrainStyle>(() =>
    defaultTerrainForVertical(initialRoute.vertical),
  );
  // Multi-Key .ecbt Tab Strip (AT-114k - multiple .ecbt keys open in the same workspace)
  const [openKeyTabs, setOpenKeyTabs] = useState<readonly OpenEcbtKeyTab[]>(() => {
    const initialSnap = calcHandoff?.snap ?? initialPersisted ?? getVerticalPreset(initialRoute.vertical);
    return [
      {
        tabId: 'ecbt-tab-1',
        label: initialSnap.title,
        vertical: initialRoute.vertical,
        terrainStyle: defaultTerrainForVertical(initialRoute.vertical),
        atmospherePreset: 'aerial',
        snapshot: initialSnap,
      },
    ];
  });
  const [activeKeyTabId, setActiveKeyTabId] = useState<string>('ecbt-tab-1');
  const nextKeyTabCounterRef = useRef<number>(2);
  const [activeShowcaseCaseId, setActiveShowcaseCaseId] = useState<CinemaShowcaseCaseId | null>(null);
  const [activeReferenceModelId, setActiveReferenceModelId] = useState<string | null>(null);
  const [customCaseCreatorOpen, setCustomCaseCreatorOpen] = useState<boolean>(false);
  const [activeRouteFlows, setActiveRouteFlows] = useState<readonly CinemaRouteFlow[]>([]);
  const [showVoxels3d, setShowVoxels3d] = useState(false);
  const [showCrossSection3d, setShowCrossSection3d] = useState(false);
  const [subsurfaceUi, setSubsurfaceUi] = useState<StudioSubsurfaceUiState>({
    visible: false,
    terrainOpacity: 1,
    showFaults: true,
    showWaterTable: true,
    showBoreholes3d: true,
    clipPlaneX: null,
    clipPlaneZ: null,
    customSectionLine: null,
    cadCreateMode: 'none',
    subsurfaceGeology: null,
  });
  const [firstPersonMode3d, setFirstPersonMode3d] = useState(false);
  const [cadToolMode, setCadToolMode] = useState<CadToolMode>('select');
  const [hoverCoords3d, setHoverCoords3d] = useState<LiveCoords3D | null>(null);
  const [lastMeasuredDistanceM, setLastMeasuredDistanceM] = useState<number | null>(null);
  const [undoStack, setUndoStack] = useState<readonly TwinProjectSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<readonly TwinProjectSnapshot[]>([]);
  const [LazyCinema3dChrome, setLazyCinema3dChrome] =
    useState<FunctionComponent<Cinema3dStudioChromeProps> | null>(null);

  // On-demand Guided Tours state (AT-071 + AT-114g visual spotlight loaded lazily on click)
  const tourModuleRef = useRef<GuidedToursModule | null>(null);
  const headerMoreRef = useRef<HTMLDetailsElement | null>(null);
  const [LazyTourOverlay, setLazyTourOverlay] =
    useState<FunctionComponent<GuidedTourOverlayProps> | null>(null);
  const [tourCatalog, setTourCatalog] = useState<readonly GuidedTourDefinition[]>([]);
  const [tourSession, setTourSession] = useState<GuidedTourSessionState | null>(null);
  const [tourLoading, setTourLoading] = useState(false);

  // Supervisory HITL & WebMCP state (AT-101 loaded lazily on mount / drawer open)
  const webMcpModRef = useRef<WebMcpAdapterModule | null>(null);
  const lpModRef = useRef<typeof import('./localPersistenceClient.ts') | null>(null);
  const [webMcpRegistered, setWebMcpRegistered] = useState(false);
  const [hitlDrawerOpen, setHitlDrawerOpen] = useState(false);
  const [hitlProposals, setHitlProposals] = useState<readonly HitlActionProposal[]>([]);
  const [LazyHitlDrawer, setLazyHitlDrawer] =
    useState<FunctionComponent<SupervisoryHitlDrawerProps> | null>(null);

  // Command Palette & Curated Resource Directory state (AT-114f, lazy-loaded on Ctrl+K / click / ?tools=system-catalog)
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(initialRoute.openSystemCatalog);
  const [decisionSubTool, setDecisionSubTool] = useState<DecisionWorkbenchSubTool | undefined>(
    initialRoute.decisionSubTool,
  );
  const [decisionSolverSlug, setDecisionSolverSlug] = useState<string | undefined>(
    initialRoute.solverSlug,
  );
  const [erpSubTool, setErpSubTool] = useState<ProjectErpSubToolId | undefined>(
    initialRoute.erpSubTool,
  );
  const [LazyCommandPaletteModal, setLazyCommandPaletteModal] =
    useState<FunctionComponent<CommandPaletteDirectoryModalProps> | null>(null);

  // Wave 22A - Contextual Help (?), Lay Mode (persisted, default true for first-journey clarity), Smart Right-Click, HUD visibility & 3D Drop (AT-126..128, lazy 0 B boot)
  const [layMode, setLayMode] = useState<boolean>(() => {
    try {
      const saved = globalThis.localStorage?.getItem('ecbyts.layMode.v2');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [helpModalSection, setHelpModalSection] = useState<HelpModalInitialSection>('screen');
  const [helpGlossaryQuery, setHelpGlossaryQuery] = useState('');
  const [LazyHelpModal, setLazyHelpModal] =
    useState<FunctionComponent<HelpGlossaryShortcutsModalProps> | null>(null);
  const [activeContextMenu, setActiveContextMenu] = useState<ActiveContextMenuState | null>(null);
  const [activeProvenanceCard, setActiveProvenanceCard] = useState<MetricProvenanceCard | null>(null);
  const [LazyContextMenu, setLazyContextMenu] =
    useState<FunctionComponent<SmartContextMenuOverlayProps> | null>(null);
  const [showLegend3d, setShowLegend3d] = useState(true);
  const [showCoordsHud3d, setShowCoordsHud3d] = useState(true);
  const [showCompassHud3d, setShowCompassHud3d] = useState(true);
  const [showTimelineHud3d, setShowTimelineHud3d] = useState(false);
  const [hiddenElementIds, setHiddenElementIds] = useState<readonly string[]>([]);
  const [viewportDraggingFile, setViewportDraggingFile] = useState(false);

  // Causal Confidence Loop state (AT-102 loaded lazily on demand)
  const [causalLoopOpen, setCausalLoopOpen] = useState(false);
  const [causalLoopApplying, setCausalLoopApplying] = useState(false);
  const [causalLoopReport, setCausalLoopReport] = useState<CausalConfidenceLoopReport | null>(null);
  const [LazyCausalLoopBar, setLazyCausalLoopBar] =
    useState<FunctionComponent<CausalLoopInsightBarProps> | null>(null);

  // Live analytical sample & 100% open free-text parameter / unit / campaign / matrix form
  const [sampleSubstance, setSampleSubstance] = useState(() => calcHandoff?.substanceLabel ?? 'Benzeno');
  const [sampleUnit, setSampleUnit] = useState(() => calcHandoff?.unit ?? 'ug/L');
  const [sampleCampaign, setSampleCampaign] = useState('C1-2026');
  const [sampleMatrix, setSampleMatrix] = useState<string>(() =>
    calcHandoff && calcHandoff.matrix !== 'groundwater' ? `${calcHandoff.matrix} (${calcHandoff.unit})` : 'Água Subterrânea (ug/L)',
  );
  const [sampleConc, setSampleConc] = useState(() => calcHandoff?.val ?? '18.5');
  const [sampleBelowLq, setSampleBelowLq] = useState(() => calcHandoff?.belowDetectionLimit ?? false);
  const [customParamName, setCustomParamName] = useState('');
  const [customParamUnit, setCustomParamUnit] = useState('ug/L');
  const [customParamLimit, setCustomParamLimit] = useState('');
  const [customAttrKey, setCustomAttrKey] = useState('');
  const [customAttrValue, setCustomAttrValue] = useState('');
  const [inspectorFeedback, setInspectorFeedback] = useState('');

  // .ecbt v2 envelope digest
  const [envelopeV2, setEnvelopeV2] = useState<MultiDigestEnvelopeV2 | null>(null);

  // Lazy Studio Panels (zero boot weight)
  const [LazySealTabPanel, setLazySealTabPanel] =
    useState<FunctionComponent<SealAttestationTabPanelProps> | null>(null);
  const [LazySolversPanel, setLazySolversPanel] =
    useState<FunctionComponent<SolversGeoStudioPanelProps> | null>(null);
  const [LazyIngestionBiPanel, setLazyIngestionBiPanel] =
    useState<FunctionComponent<IngestionBiStudioPanelProps> | null>(null);
  const [LazyFormalOptPanel, setLazyFormalOptPanel] =
    useState<FunctionComponent<FormalOptStudioPanelProps> | null>(null);
  const [LazyAssistantMarketPanel, setLazyAssistantMarketPanel] =
    useState<FunctionComponent<AssistantMarketplacePanelProps> | null>(null);
  const [LazyOperatorExercisePanel, setLazyOperatorExercisePanel] =
    useState<FunctionComponent<OperatorExercisePanelProps> | null>(null);
  const [LazyExtendedEngPanel, setLazyExtendedEngPanel] =
    useState<FunctionComponent<ExtendedEngineeringPanelProps> | null>(null);
  const [LazyComplianceDeepPanel, setLazyComplianceDeepPanel] =
    useState<FunctionComponent<ComplianceEsgDeepPanelProps> | null>(null);
  const [LazyAccountCommunityPanel, setLazyAccountCommunityPanel] =
    useState<FunctionComponent<WorkspaceAccountCommunityPanelProps> | null>(null);
  const [LazyCatalogConsultingPanel, setLazyCatalogConsultingPanel] =
    useState<FunctionComponent<CatalogConsultingPanelProps> | null>(null);
  const [LazyComplianceGhgPanel, setLazyComplianceGhgPanel] =
    useState<FunctionComponent<ComplianceGhgTabsPanelProps> | null>(null);
  const [LazyTerritorialDecisionPanel, setLazyTerritorialDecisionPanel] =
    useState<FunctionComponent<TerritorialDecisionPanelProps> | null>(null);
  const [LazyDecisionMacPanel, setLazyDecisionMacPanel] =
    useState<FunctionComponent<DecisionMacMonteCarloPanelProps> | null>(null);
  const [LazyProjectErpPanel, setLazyProjectErpPanel] =
    useState<FunctionComponent<ProjectManagementErpPanelProps> | null>(null);
  const [LazyNotificationsTrashDrawer, setLazyNotificationsTrashDrawer] =
    useState<FunctionComponent<NotificationsTrashDrawerProps> | null>(null);
  const [LazyAuthLoginModal, setLazyAuthLoginModal] =
    useState<FunctionComponent<EcbytsAuthLoginModalProps> | null>(null);
  const [LazyRealFileIntakeBar, setLazyRealFileIntakeBar] =
    useState<FunctionComponent<RealFileIntakeBarProps> | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<'login' | 'register'>('login');
  const [expressCheckoutSku, setExpressCheckoutSku] = useState<
    'pro_monthly' | 'pro_annual' | 'iso14021_seal' | null
  >(null);
  const payModeRef = useRef<'pix_one_time' | 'subscription' | undefined>(undefined);
  function openExpressCheckoutAuth(
    sku?: 'pro_monthly' | 'pro_annual' | 'iso14021_seal',
    tab?: 'login' | 'register',
    payMode?: 'pix_one_time' | 'subscription',
  ): void {
    payModeRef.current = payMode;
    setExpressCheckoutSku(sku ?? null);
    setAuthInitialTab(sku ? 'register' : (tab ?? 'login'));
    setAuthModalOpen(true);
  }
  const [authUserEmail, setAuthUserEmail] = useState<string | null>(null);
  const [identityReady, setIdentityReady] = useState(false);
  const sessionOwnerRef = useRef<string | null>(null);
  const selectedCatalogRef = useRef<CinemaOpenModelPayload | null>(null);
  const catalogLoad = useRef(0);
  const sealOwner = authUserEmail?.trim().toLowerCase() || authToken || null;
  const sealSession = useMemo(() => ({
    scope: crypto.randomUUID(), history: new Map() as ProjectSealHistory,
  }), [sealOwner]);
  const [authActiveSessions, setAuthActiveSessions] = useState<readonly AuthModalActiveSessionItem[]>([]);
  const [notificationsDrawerOpen, setNotificationsDrawerOpen] = useState(false);
  const [notificationsList, setNotificationsList] = useState<readonly NotificationItem[]>([]);
  const [trashItemsList, setTrashItemsList] = useState<readonly TrashItemRecord[]>([]);
  const [whatsNewList, setWhatsNewList] = useState<readonly WhatsNewEntry[]>([]);
  const [verticalExaggeration3d, setVerticalExaggeration3d] = useState<number>(1);
  const verticalExaggeration3dRef = useRef<number>(1);
  verticalExaggeration3dRef.current = verticalExaggeration3d;
  const [modelOutOfViewport, setModelOutOfViewport] = useState<boolean>(false);
  const modelOutOfViewportRef = useRef<boolean>(false);
  modelOutOfViewportRef.current = modelOutOfViewport;
  const [vertexEditActive, setVertexEditActive] = useState<boolean>(false);
  const [importedAssembly3d, setImportedAssembly3d] = useState<Imported3dSceneAssembly | null>(null);

  function applyGlobalVerticalExaggeration(nextFactor: number): void {
    const safe = Number.isFinite(nextFactor)
      ? Math.round(Math.max(0.5, Math.min(10, nextFactor)) * 1000) / 1000
      : 1;
    verticalExaggeration3dRef.current = safe;
    setVerticalExaggeration3d(safe);
    viewportHandleRef.current?.setVerticalExaggeration?.(safe);
  }

  function recenter3dModelCamera(): void {
    if (viewportHandleRef.current) {
      viewportHandleRef.current.resetCamera();
    } else {
      setModelOutOfViewport(false);
    }
  }

  function renderOutOfViewportBanner() {
    if (!modelOutOfViewport) return null;
    return (
      <div
        id="outOfViewportBanner"
        role="status"
        aria-live="polite"
        data-ecbyts-banner="out-of-viewport"
        style={{
          position: 'absolute',
          top: '3.2rem',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 42,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.45rem',
          padding: '0.32rem 0.65rem',
          borderRadius: '999px',
          background: 'rgba(11, 18, 24, 0.92)',
          color: '#eef6f8',
          border: '1px solid var(--accent-primary)',
        }}
      >
        <span style={{ fontSize: '0.76rem' }}>Modelo fora da visão</span>
        <button
          type="button"
          class="btn btn-primary btn-sm"
          data-ecbyts-action="recenter-out-of-viewport"
          onClick={recenter3dModelCamera}
        >
          Centralizar modelo (R)
        </button>
      </div>
    );
  }

  function nextGlobalVerticalPreset(curr: number): number {
    if (curr < 2) return 2;
    if (curr < 3) return 3;
    if (curr < 5) return 5;
    return 1;
  }

  const isLocalhostRuntime = useMemo(() => {
    try {
      const host = (globalThis.location?.hostname ?? '').toLowerCase();
      return host === 'localhost' || host === '127.0.0.1' || host === '::1';
    } catch {
      return false;
    }
  }, []);

  function handleChangeStudioLayoutMode(nextMode: StudioLayoutMode): void {
    setStudioLayoutMode(nextMode);
    if (nextMode === 'foco') {
      setCanvasExpanded(true);
      setPhotoMode3d(false);
    } else if (nextMode === 'trabalho') {
      setCanvasExpanded(false);
      setPhotoMode3d(false);
    } else if (nextMode === 'analise') {
      setCanvasExpanded(false);
      setPhotoMode3d(false);
    } else if (nextMode === 'apresentacao') {
      setCanvasExpanded(true);
      setPhotoMode3d(true);
      setScene3dActive(true);
    }
  }

  function runLazyExpressCheckout(
    itemCode: 'pro_monthly' | 'pro_annual' | 'iso14021_seal',
    authToken: string | null,
    customerEmail: string | null,
    stripAutoCheckoutParam = false,
    paymentMode?: 'pix_one_time' | 'subscription',
  ): void {
    void import('./EcbytsAuthLoginModal.tsx').then((am) =>
      am.runExpressCheckoutFromApp({
        itemCode,
        paymentMode,
        currency:
          activeJurisdiction === 'us_epa'
            ? 'USD'
            : activeJurisdiction === 'eu_dwd_dutch_bbodschv'
              ? 'EUR'
              : undefined,
        authToken,
        customerEmail,
        snapshot: snapshotRef.current,
        stripAutoCheckoutParam,
        onFeedback: setSyncFeedback,
        onErrorFallback: () => !messengerMode && navigateToTab('accountCommunity'),
      }),
    );
  }

  function applyAuthenticatedSession(
    token: string | null,
    email: string,
    session?: {
      readonly sessionId?: string;
      readonly email?: string;
      readonly displayName?: string;
      readonly mfaVerifiedAtIso?: string;
    },
    deviceLabel = 'Este navegador',
    feedbackMsg?: string,
    csrfToken?: string,
  ): void {
    const resolvedEmail = (session?.email ?? email).trim().toLowerCase();
    const cleanTok = typeof token === 'string' && token.trim().length > 0 ? token.trim() : null;
    sessionOwnerRef.current = resolvedEmail;
    setAuthToken(cleanTok);
    setAuthUserEmail(resolvedEmail);
    setIdentityReady(false);
    setAuthActiveSessions([
      {
        sessionId: session?.sessionId ?? 'local-sess',
        deviceLabel,
        ipHint: 'same-origin',
        lastSeenIso: new Date().toISOString(),
        isCurrent: true,
        mfaVerified: Boolean(session?.mfaVerifiedAtIso),
      },
    ]);
    const greetTarget = session?.displayName?.trim() || resolvedEmail;
    setSyncFeedback(feedbackMsg ?? `Bem-vindo(a), ${greetTarget}! Sessão conectada.`);
    const pendingSku = expressCheckoutSku;
    const pendingPayMode = payModeRef.current;
    if (pendingSku) {
      setExpressCheckoutSku(null);
      payModeRef.current = undefined;
    }
    const wasLocalEdited = deviceLabel !== 'Sessão ativa' && (saveStatus === 'saved_local' || saveStatus === 'saving');
    void import('./localPersistenceClient.ts').then((m) => {
      if (sessionOwnerRef.current !== resolvedEmail) return;
      const trans = m.prepareAccountSessionTransition(resolvedEmail);
      if (cleanTok) {
        m.cacheAuthenticatedSessionToken(cleanTok, resolvedEmail, csrfToken);
      } else {
        m.markCookieAuthenticatedSession(resolvedEmail, csrfToken);
      }
      if (trans.switchedFromOtherAccount) {
        resetSessionWorkspace();
      }
      setIdentityReady(true);
      void m.fetchActiveAuthSessionsFromServer(cleanTok, session?.sessionId).then((list) => {
        if (list.length > 0) setAuthActiveSessions(list);
      });
      const onEntry = snapshotRef.current;
      void m
        .reconcileAnonymousWorkAndHydrateCloudProjects({
          currentSnapshot: snapshotRef.current,
          wasUserEdited: !initialRoute.hasDirectCaseOrModel && !trans.switchedFromOtherAccount && wasLocalEdited,
          authToken: cleanTok,
        })
        .then((rec) => {
          if (sessionOwnerRef.current !== resolvedEmail || initialRoute.hasDirectCaseOrModel || snapshotRef.current !== onEntry) return;
          if (rec.syncedLocalToCloud) {
            setSaveStatus('saved_cloud');
          } else if (rec.preferredSnapshot) {
            setSnapshot(rec.preferredSnapshot);
            setSelectedElementId(rec.preferredSnapshot.elements[0]?.id ?? null);
            setSaveStatus('saved_cloud');
          }
        });
      if (pendingSku) runLazyExpressCheckout(pendingSku, cleanTok, resolvedEmail, false, pendingPayMode);
    });
  }

  function resetSessionWorkspace() {
    const fresh = getVerticalPreset(verticalRef.current);
    selectedCatalogRef.current = null;
    setSnapshot(fresh);
    setOpenKeyTabs([{tabId:'ecbt-tab-1', label:fresh.title, vertical:fresh.vertical,
      terrainStyle:defaultTerrainForVertical(fresh.vertical), atmospherePreset:'aerial', snapshot:fresh}]);
    setActiveKeyTabId('ecbt-tab-1');
    setUndoStack([]);setRedoStack([]);
    setSelectedElementId(fresh.elements[1]?.id ?? fresh.elements[0]?.id ?? null);
    setSaveStatus('unsaved_demo');
  }

  async function handleAuthSignOut(): Promise<void> {
    const prevToken = authToken;
    const prevEmail = authUserEmail;
    sessionOwnerRef.current = null;
    setAuthToken(null);
    setAuthUserEmail(null);
    setIdentityReady(true);
    setAuthActiveSessions([]);
    resetSessionWorkspace();
    setSyncFeedback('Sessão encerrada e credenciais locais da conta limpas neste navegador.');
    const m = await import('./localPersistenceClient.ts');
    await m.executeSignOutClient(prevToken, prevEmail);
  }

  function navigateToTab(nextTab: ActiveTab): void {
    setActiveWorkspace(TAB_TO_WORKSPACE[nextTab]);
    setActiveTab(nextTab);
  }

  function selectWorkspace(wsId: WorkspaceId): void {
    const def = WORKSPACE_BY_ID[wsId];
    setActiveWorkspace(wsId);
    if (TAB_TO_WORKSPACE[activeTab] !== wsId) {
      setActiveTab(def.defaultTab);
    }
  }

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = isRtlLocale(locale) ? 'rtl' : 'ltr';
    const lc = locale.toLowerCase();
    document.title = lc.startsWith('pt')
      ? 'Ecbyts · Hub 3D, IA e Estúdio em Equipe'
      : lc.startsWith('de')
        ? 'Ecbyts · 3D-Digital-Twin & KI-Studio'
        : lc.startsWith('fr')
          ? 'Ecbyts · Studio Jumeau Numérique 3D & IA'
          : lc.startsWith('es')
            ? 'Ecbyts · Estudio Gemelo Digital 3D e IA'
            : lc.startsWith('it')
              ? 'Ecbyts · Studio Gemello Digitale 3D e IA'
              : 'Ecbyts · 3D Digital Twin & AI Studio';
    const syncBanner = (): void => {
      const bn = document.getElementById('ecbyts-consent-banner');
      if (!bn) return;
      const copy = lc.startsWith('pt')
        ? ['Privacidade e Cookies LGPD', 'Privacidade LGPD: seus projetos são 100% sigilosos; métricas de campanha iniciam desativadas por padrão (Consent Mode v2).', 'Apenas essenciais', 'Aceitar métricas']
        : lc.startsWith('de')
          ? ['DSGVO-Datenschutz und Cookies', 'DSGVO-Datenschutz: Ihre Standortmodelle bleiben vertraulich; Kampagnenmetriken sind standardmäßig deaktiviert (Consent Mode v2).', 'Nur notwendige', 'Metriken erlauben']
          : lc.startsWith('fr')
            ? ['Confidentialité et Cookies RGPD', 'Confidentialité RGPD : vos modèles restent confidentiels ; les mesures de campagne sont désactivées par défaut (Consent Mode v2).', 'Essentiels uniquement', 'Accepter les mesures']
            : lc.startsWith('es')
              ? ['Privacidad y Cookies RGPD', 'Privacidad RGPD: tus modelos permanecen confidenciales; las métricas de campaña inician desactivadas por defecto (Consent Mode v2).', 'Solo esenciales', 'Aceptar métricas']
              : lc.startsWith('it')
                ? ['Privacy e Cookie GDPR', 'Privacy GDPR: i tuoi modelli restano riservati; le metriche di campagna partono disattivate per impostazione predefinita (Consent Mode v2).', 'Solo essenziali', 'Accetta metriche']
                : ['Privacy & Cookie Preferences', 'Privacy & GDPR: your site models remain private; campaign metrics start disabled by default (Consent Mode v2).', 'Essential only', 'Allow metrics'];
      bn.setAttribute('aria-label', copy[0]!);
      const txt = bn.querySelector('.ecbyts-consent-v2-txt');
      if (txt) txt.textContent = copy[1]!;
      const bEss = bn.querySelector('[data-ecbyts-consent-action="essential"]');
      if (bEss) bEss.textContent = copy[2]!;
      const bAcc = bn.querySelector('[data-ecbyts-consent-action="accept"]');
      if (bAcc) bAcc.textContent = copy[3]!;
    };
    syncBanner();
    const tId = setTimeout(syncBanner, 60);
    return () => clearTimeout(tId);
  }, [locale]);

  useEffect(() => {
    if (localeReady) {
      return undefined;
    }
    let cancelled = false;
    void ensureLocaleLoaded(locale)
      .then(() => {
        if (!cancelled) {
          setI18nRevision((n) => n + 1);
        }
      })
      .catch((err: unknown) => {
        void err;
      });
    return () => {
      cancelled = true;
    };
  }, [locale, localeReady]);

  useEffect(() => {
    document.documentElement.dataset['theme'] = theme;
  }, [theme]);

  useEffect(() => {
    if (!messengerMode) void ensureSamplePresetsLoaded();
  }, [messengerMode]);

  useEffect(() => {
    const hash = globalThis.location?.hash ?? '';
    const search = globalThis.location?.search ?? '';
    if (/[?&](?:magicToken|resetToken|mfaPendingToken)=/.test(search)) {
      setAuthModalOpen(true);
      setIdentityReady(true);
      return;
    }
    if (hash.includes('access_token=')) {
      void import('./EcbytsAuthLoginModal.tsx')
        .then((m) => m.exchangeUrlAuthCallbackIfPresent())
        .then((d) => {
          if (d?.ok && d.token && d.session?.email) {
            const msg = d.legacyModelsImportedCount
              ? `Importamos ${d.legacyModelsImportedCount} modelo(s) da sua conta anterior com segurança.`
              : undefined;
            applyAuthenticatedSession(
              d.token,
              d.session.email,
              d.session,
              d.providerLabel ?? 'Conta Ecbyts',
              msg,
              d.csrfToken,
            );
          }
        })
        .catch(() => undefined).finally(() => setIdentityReady(true));
      return;
    }
    let current = true;
    void import('./catalogProjectReopen.ts').then(m => m.readBrowserSession()).then(session => {
      if (!current) return;
      if (session && !sessionOwnerRef.current) {
        applyAuthenticatedSession(session.token,session.email,session.session,'Sessão ativa',undefined,session.csrfToken);
      } else setIdentityReady(true);
    }).catch(() => { if (current) setIdentityReady(true); });
    return () => {current = false;};
  }, []);

  // Deep-link synchronization (?vertical=...&tab=...&lang=...)
  useEffect(() => {
    try {
      const loc = globalThis.location;
      const hist = globalThis.history;
      if (
        !loc ||
        (loc.protocol !== 'http:' && loc.protocol !== 'https:') ||
        typeof hist?.replaceState !== 'function'
      ) {
        return;
      }
      const params = new URLSearchParams(loc.search);
      params.set('vertical', vertical);
      params.set('tab', activeTab);
      params.set('lang', locale);
      const nextUrl = `${loc.pathname}?${params.toString()}${loc.hash}`;
      hist.replaceState(null, '', nextUrl);
    } catch (err) {
      void err;
    }
  }, [vertical, activeTab, locale]);

  // Keyboard shortcuts (Alt+1..5 top-level workspaces, Alt+6..9 rapid sub-views)
  useEffect(() => {
    function handleKeyDown(ev: KeyboardEvent): void {
      if (!ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      if (ev.key >= '1' && ev.key <= '9') {
        const targetTab = ALT_SHORTCUT_TABS[Number(ev.key) - 1];
        if (targetTab !== undefined) {
          ev.preventDefault();
          setActiveWorkspace(TAB_TO_WORKSPACE[targetTab]);
          setActiveTab(targetTab);
        }
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const [intlMod, setIntlMod] = useState<IntlStudioAppAdapterModule | null>(null);
  const [activeJurisdiction, setActiveJurisdiction] = useState<JurisdictionId>('br_conama_cetesb');
  const verdicts = useMemo(
    () =>
      intlMod && activeJurisdiction !== 'br_conama_cetesb'
        ? intlMod.evaluateObservationsForJurisdiction(snapshot.observations, activeJurisdiction)
        : evaluateObservations(snapshot.observations),
    [intlMod, activeJurisdiction, snapshot.observations],
  );
  const licenseHealth = useMemo(
    () => evaluateLicenseHealth(snapshot.conditions, '2026-11-23T12:00:00Z'),
    [snapshot.conditions],
  );
  const scores = useMemo(() => computeTwinScores(verdicts, licenseHealth), [verdicts, licenseHealth]);
  const [projectValue, setProjectValue] = useState<{
    snapshot: TwinProjectSnapshot; net: number; liabilities: number;
  } | null>(null);
  useEffect(() => {
    let current = true;
    void import('../domain/stampsRoutesLicensesSanitationEngine.ts').then(module => {
      if (!current) return;
      const value = module.computeCanonicalProjectValuation(snapshot);
      setProjectValue({ snapshot, net: value.netBalanceBrl, liabilities: value.liabilitiesBrl });
    }).catch(() => { if (current) setProjectValue(null); });
    return () => { current = false; };
  }, [snapshot]);
  useEffect(() => {
    const search = globalThis.location?.search ?? '';
    if (locale === 'pt-BR' && !/[?&]jurisdiction=/i.test(search)) {
      return;
    }
    let alive = true;
    void import('../i18n/intlStudioAppAdapter.ts').then((m) => {
      if (!alive) return;
      setIntlMod(m);
      setActiveJurisdiction(m.resolveInitialJurisdiction(search, locale));
      if (locale !== 'pt-BR') {
        setSampleSubstance((prev) => (prev === 'Benzeno' ? 'Benzene' : prev));
        setSampleMatrix((prev) => (prev === 'Água Subterrânea (ug/L)' ? 'Groundwater (ug/L)' : prev));
      }
    });
    return () => { alive = false; };
  }, [locale]);
  const tx = (s: string) => (intlMod && locale !== 'pt-BR' ? intlMod.txEn(s, activeJurisdiction) : s);
  const elLabel = (s: string) => (intlMod && locale !== 'pt-BR' ? intlMod.translateElementLabelEn(s) : s);
  const famLabel = (f: TwinElementFamily) =>
    intlMod && locale !== 'pt-BR' ? intlMod.getElementFamilyLabelEn(f) : (FAMILY_LABELS_PT_BR[f] ?? f);

  const displayedValue = projectValue?.snapshot === snapshot ? projectValue : null;
  const money = (value: number) =>
    intlMod && activeJurisdiction !== 'br_conama_cetesb'
      ? intlMod.formatCurrencyForJurisdiction(value, activeJurisdiction)
      : value.toLocaleString('pt-BR', {
          style: 'currency', currency: 'BRL', maximumFractionDigits: 0,
        });
  const intlAlerts = useMemo(
    () =>
      intlMod && activeJurisdiction !== 'br_conama_cetesb'
        ? intlMod.evaluateJurisdictionAlerts(snapshot.observations, activeJurisdiction)
        : null,
    [intlMod, activeJurisdiction, snapshot.observations],
  );
  const netLabel = displayedValue ? money(displayedValue.net) : 'Valoração indisponível';
  const [invariantsReport, setInvariantsReport] = useState<{
    readonly checks: readonly PhysicalInvariantCheck[];
    readonly logicalShadowCells: number;
  }>({ checks: [], logicalShadowCells: 0 });

  const pendingHitlCount = useMemo(
    () => hitlProposals.filter((p) => p.status === 'pending').length,
    [hitlProposals],
  );

  useEffect(() => {
    let active = true;
    void import('../domain/custodyV2.ts').then(async (mod) => {
      if (!active) return;
      setInvariantsReport(mod.evaluatePhysicalInvariantsL1(snapshot));
      const env = await mod.buildMultiDigestEnvelopeV2(snapshot);
      if (active) setEnvelopeV2(env);
    });
    return () => {
      active = false;
    };
  }, [snapshot]);

  // Keep live refs for the mounted WebMCP bridge without re-registering on every render
  const snapshotRef = useRef<TwinProjectSnapshot>(snapshot);
  snapshotRef.current = snapshot;

  const verticalRef = useRef<VerticalDomainId>(vertical);
  verticalRef.current = vertical;

  const verdictsRef = useRef(verdicts);
  verdictsRef.current = verdicts;

  const selectedElementIdRef = useRef<string | null>(selectedElementId);
  selectedElementIdRef.current = selectedElementId;

  const cinemaSceneOptions = useMemo<CinemaViewportSceneOptions>(
    () => ({
      highLodEnabled,
      showShadowZone: showShadowZone3d && !photoMode3d,
      showLabels: showLabels3d && !photoMode3d,
      hidePinsCompletely: photoMode3d,
      solarHourBrt,
      atmospherePreset,
      terrainStyle,
      routeFlows: activeRouteFlows,
      showVoxels: showVoxels3d,
      showCrossSection: showCrossSection3d,
      subsurfaceVisible: subsurfaceUi.visible,
      terrainOpacity: subsurfaceUi.terrainOpacity,
      showFaults: subsurfaceUi.showFaults,
      showWaterTable: subsurfaceUi.showWaterTable,
      showBoreholes3d: subsurfaceUi.showBoreholes3d,
      clipPlaneX: subsurfaceUi.clipPlaneX,
      clipPlaneZ: subsurfaceUi.clipPlaneZ,
      customSectionLine: subsurfaceUi.customSectionLine,
      cadCreateMode: subsurfaceUi.cadCreateMode,
      subsurfaceGeology: subsurfaceUi.subsurfaceGeology,
      firstPersonMode: firstPersonMode3d,
      cadToolMode,
      verticalExaggeration: verticalExaggeration3dRef.current,
      importedAssembly: importedAssembly3d,
    }),
    [
      highLodEnabled,
      showShadowZone3d,
      showLabels3d,
      photoMode3d,
      solarHourBrt,
      atmospherePreset,
      terrainStyle,
      activeRouteFlows,
      showVoxels3d,
      showCrossSection3d,
      subsurfaceUi,
      firstPersonMode3d,
      cadToolMode,
      importedAssembly3d,
    ],
  );

  // Live GPU-only Y-scale update without rebuilding full Three.js scene on every slider drag tick
  useEffect(() => {
    viewportHandleRef.current?.setVerticalExaggeration?.(verticalExaggeration3d);
  }, [verticalExaggeration3d]);

  const cinemaSceneOptionsRef = useRef<CinemaViewportSceneOptions>(cinemaSceneOptions);
  cinemaSceneOptionsRef.current = cinemaSceneOptions;

  const handleMoveElementRef = useRef<(id: string, nextPos: { x: number; y: number; z: number }) => void>(() => {});

  const hitlProposalsRef = useRef<readonly HitlActionProposal[]>(hitlProposals);
  hitlProposalsRef.current = hitlProposals;

  const currentAgentStateParams: BuildEnrichedAgentStateParams = {
    locale,
    localeReady,
    dir: isRtlLocale(locale) ? 'rtl' : 'ltr',
    theme,
    vertical,
    activeWorkspace,
    activeTab,
    snapshot,
    scores,
    verdicts,
    logicalShadowCells: invariantsReport.logicalShadowCells,
    activeTourId: tourSession?.tourId ?? null,
    pendingHitlCount,
    stateHash: envelopeV2?.digests['sha-256'] ?? null,
    saveStatus,
  };
  const agentStateParamsRef = useRef<BuildEnrichedAgentStateParams>(currentAgentStateParams);
  agentStateParamsRef.current = currentAgentStateParams;

  const navigateFromAgentRef = useRef<(workspace: string, tab?: string) => void>(() => {});
  navigateFromAgentRef.current = (workspace: string, tab?: string) => {
    const resolved = resolveRouteTarget(tab ?? workspace);
    setActiveWorkspace(resolved.workspace);
    setActiveTab(resolved.tab);
  };

  // Lazy-register WebMCP browser tool bridge on mount (AT-101)
  useEffect(() => {
    let active = true;
    let disposeBridge: (() => void) | null = null;
    void import('../agent/webMcpAdapter.ts')
      .then((mod) => {
        if (!active) return;
        webMcpModRef.current = mod;
        const reg = mod.registerWebMcpBridge({
          getSceneState: () => mod.buildEnrichedAgentState(agentStateParamsRef.current),
          getSnapshot: () => snapshotRef.current,
          getHitlQueue: () => hitlProposalsRef.current,
          enqueueHitlProposal: (proposal) => {
            setHitlProposals((prev) => [proposal, ...prev]);
          },
          onSwitchWorkspace: (workspace, tab) => {
            navigateFromAgentRef.current(workspace, tab);
          },
          getReferenceIso: () => '2026-11-23T12:00:00Z',
        });
        disposeBridge = reg.dispose;
        setWebMcpRegistered(true);
      })
      .catch((err: unknown) => {
        void err;
      });
    return () => {
      active = false;
      disposeBridge?.();
    };
  }, []);

  useLazyPanel(hitlDrawerOpen, LazyHitlDrawer, setLazyHitlDrawer, () =>
    import('./SupervisoryHitlDrawer.tsx').then((mod) => mod.SupervisoryHitlDrawer),
  );

  // Lazy-load Causal Confidence Loop panel + domain evaluator when opened
  useEffect(() => {
    if (!causalLoopOpen) return undefined;
    let mounted = true;
    if (!LazyCausalLoopBar) {
      void import('./CausalLoopInsightBar.tsx')
        .then((mod) => {
          if (mounted) setLazyCausalLoopBar(() => mod.CausalLoopInsightBar);
        })
        .catch((err: unknown) => {
          void err;
        });
    }
    void import('../domain/causalConfidenceLoop.ts')
      .then((mod) => {
        if (!mounted) return;
        const report = mod.evaluateCausalConfidenceLoop({
          snapshot,
          scores,
          logicalShadowCells: invariantsReport.logicalShadowCells,
        });
        setCausalLoopReport(report);
      })
      .catch((err: unknown) => {
        void err;
      });
    return () => {
      mounted = false;
    };
  }, [causalLoopOpen, LazyCausalLoopBar, snapshot, scores, invariantsReport.logicalShadowCells]);

  // Lazy-load Web Messenger Shell when messengerMode is active (AT-172, 0 B boot weight)
  useEffect(() => {
    if (!messengerMode || activeTab !== 'studio' || LazyMessengerShell) return undefined;
    let mounted = true;
    void (initialMessengerPreload ?? import('./EcbytsWebMessengerShell.tsx'))
      .then((mod) => {
        if (mounted) setLazyMessengerShell(() => mod.EcbytsWebMessengerShell);
      })
      .catch((err: unknown) => {
        void err;
      });
    return () => {
      mounted = false;
    };
  }, [messengerMode, activeTab, LazyMessengerShell]);

  // Lazy-load Cinema 3D Studio Chrome & RealFileIntakeBar when Classic Studio is active (AT-109)
  useEffect(() => {
    if (activeWorkspace !== 'ws_studio' || (messengerMode && activeTab === 'studio')) return undefined;
    let mounted = true;
    if (!LazyCinema3dChrome) {
      void import('./Cinema3dStudioChrome.tsx')
        .then((mod) => {
          if (mounted) setLazyCinema3dChrome(() => mod.Cinema3dStudioChrome);
        })
        .catch((err: unknown) => {
          void err;
        });
    }
    if (!LazyRealFileIntakeBar) {
      void import('./RealFileIntakeBar.tsx')
        .then((mod) => {
          if (mounted) setLazyRealFileIntakeBar(() => mod.RealFileIntakeBar);
        })
        .catch((err: unknown) => {
          void err;
        });
    }
    return () => {
      mounted = false;
    };
  }, [activeWorkspace, messengerMode, activeTab, LazyCinema3dChrome, LazyRealFileIntakeBar]);

  const hiddenElementIdsRef = useRef<readonly string[]>(hiddenElementIds);
  hiddenElementIdsRef.current = hiddenElementIds;

  const visible3dElements = useMemo(() => {
    const base =
      hiddenElementIds.length === 0
        ? snapshot.elements
        : snapshot.elements.filter((el) => !hiddenElementIds.includes(el.id));
    if (!intlMod || locale === 'pt-BR') return base;
    return base.map((el) => ({ ...el, label: intlMod.translateElementLabelEn(el.label) }));
  }, [snapshot.elements, hiddenElementIds, intlMod, locale]);

  useEffect(() => {
    if (!scene3dActive && viewportHandleRef.current) {
      viewportHandleRef.current.dispose();
      viewportHandleRef.current = null;
    }
  }, [scene3dActive]);

  useEffect(
    () => () => {
      viewportHandleRef.current?.dispose();
      viewportHandleRef.current = null;
    },
    [],
  );

  useEffect(() => {
    if (!scene3dActive || activeTab !== 'studio' || studioLens !== '3d' || !viewportHostEl) {
      setScene3dLoading(false);
      return undefined;
    }
    if (viewportHandleRef.current) {
      viewportHandleRef.current.attachHost?.(viewportHostEl);
      const curHidden = hiddenElementIdsRef.current;
      const els =
        curHidden.length === 0
          ? snapshotRef.current.elements
          : snapshotRef.current.elements.filter((el) => !curHidden.includes(el.id));
      viewportHandleRef.current.updateScene(
        els,
        verdictsRef.current,
        selectedElementIdRef.current,
        cinemaSceneOptionsRef.current,
      );
      setScene3dLoading(false);
      return undefined;
    }
    let cancelled = false;
    setScene3dLoading(true);
    setScene3dError(null);
    void import('../viz3d/TwinViewport3D.ts')
      .then((mod) => {
        if (cancelled) return;
        const mountViewport: (
          host: HTMLElement,
          onSelectElement: (elementId: string) => void,
          callbacks?: CinemaViewportCallbacks,
        ) => TwinViewportHandle = mod.mountTwinViewport3D;
        const handle = mountViewport(
          viewportHostEl,
          (clickedId) => {
            setSelectedElementId(clickedId);
          },
          {
            onHoverCoords: (coords) => {
              setHoverCoords3d(coords);
            },
            onMoveElement: (id, nextPos) => {
              handleMoveElementRef.current(id, nextPos);
            },
            onMeasureDistance: (res) => {
              setLastMeasuredDistanceM(res.distanceM);
            },
            onCanvasCreateClick: (mode, pt) => {
              if (mode === 'add_fault' || mode === 'add_lens') {
                void import('../domain/cadVertexAndSealZoomEngine.ts')
                  .then((mod) => {
                    const curr = snapshotRef.current;
                    const created =
                      mode === 'add_fault'
                        ? mod.buildGeologicalFaultElement(curr, pt)
                        : mod.buildStratigraphicLensElement(curr, pt);
                    const nextSnap: TwinProjectSnapshot = {
                      ...curr,
                      updatedAtIso: new Date().toISOString(),
                      elements: [...curr.elements, created],
                    };
                    commitSnapshotWithHistory(nextSnap, verticalRef.current);
                    setSelectedElementId(created.id);
                    setSyncFeedback(
                      `${created.label} adicionada no 3D em (${created.position.x}, ${created.position.y}) m.`,
                    );
                    setSubsurfaceUi((prev) => ({
                      ...prev,
                      visible: true,
                      terrainOpacity: Math.min(prev.terrainOpacity, 0.36),
                      cadCreateMode: 'none',
                    }));
                  })
                  .catch((err: unknown) => {
                    setSyncFeedback(
                      `Não foi possível criar o elemento geológico (${err instanceof Error ? err.message : String(err)}).`,
                    );
                  });
                return;
              }
              void import('./localPersistenceClient.ts').then((m) => {
                const res = m.buildDirectCanvasClickElement(snapshotRef.current, mode, pt);
                if (!res) return;
                commitSnapshotWithHistory(res.nextSnapshot, verticalRef.current);
                setSelectedElementId(res.selectedElementId);
                setSyncFeedback(res.feedbackPtBr);
                setSubsurfaceUi((prev) => ({ ...prev, cadCreateMode: 'none' }));
              });
            },
            onOutOfViewportChange: (evaluation) => {
              setModelOutOfViewport(evaluation.isOutOfViewport);
            },
            onSectionLineDrawn: (line) => {
              setSubsurfaceUi((prev) => ({
                ...prev,
                visible: true,
                terrainOpacity: Math.min(prev.terrainOpacity, 0.36),
                customSectionLine: line,
                cadCreateMode: 'none',
              }));
            },
            onContextMenuRequest: (req) => {
              const targetEl = req.elementId
                ? snapshotRef.current.elements.find((e) => e.id === req.elementId)
                : undefined;
              if (targetEl) {
                setSelectedElementId(targetEl.id);
              }
              setActiveContextMenu({
                x: req.clientX,
                y: req.clientY,
                targetKind: req.targetKind,
                ...(req.elementId ? { targetId: req.elementId } : {}),
                ...(targetEl ? { targetLabel: targetEl.label } : { targetLabel: 'Cena 3D do Projeto' }),
              });
            },
          },
        );
        viewportHandleRef.current = handle;
        const currentHidden = hiddenElementIdsRef.current;
        const initialEls =
          currentHidden.length === 0
            ? snapshotRef.current.elements
            : snapshotRef.current.elements.filter((el) => !currentHidden.includes(el.id));
        handle.updateScene(
          initialEls,
          verdictsRef.current,
          selectedElementIdRef.current,
          cinemaSceneOptionsRef.current,
        );
        setScene3dLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const detail = err instanceof Error ? err.message : String(err);
        setScene3dError(`WebGL/3D indisponível (${detail}). Modo analítico 2D ativo.`);
        setScene3dLoading(false);
      });
    return () => {
      cancelled = true;
      setScene3dLoading(false);
    };
  }, [scene3dActive, activeTab, studioLens, viewportHostEl]);

  useLazyPanel(activeTab === 'seal', LazySealTabPanel, setLazySealTabPanel, () =>
    import('./SealAttestationTabPanel.tsx').then((mod) => mod.SealAttestationTabPanel),
  );
  useLazyPanel(activeTab === 'solvers', LazySolversPanel, setLazySolversPanel, () =>
    import('./SolversGeoStudioPanel.tsx').then((mod) => mod.SolversGeoStudioPanel),
  );
  useLazyPanel(activeTab === 'ingestionBi', LazyIngestionBiPanel, setLazyIngestionBiPanel, () =>
    import('./IngestionBiStudioPanel.tsx').then((mod) => mod.IngestionBiStudioPanel),
  );
  useLazyPanel(activeTab === 'formalOpt', LazyFormalOptPanel, setLazyFormalOptPanel, () =>
    import('./FormalOptStudioPanel.tsx').then((mod) => mod.FormalOptStudioPanel),
  );
  useLazyPanel(activeTab === 'assistantMarket', LazyAssistantMarketPanel, setLazyAssistantMarketPanel, () =>
    import('./AssistantMarketplacePanel.tsx').then((mod) => mod.AssistantMarketplacePanel),
  );
  useLazyPanel(activeTab === 'operatorCas', LazyOperatorExercisePanel, setLazyOperatorExercisePanel, () =>
    import('./OperatorExercisePanel.tsx').then((mod) => mod.OperatorExercisePanel),
  );
  useLazyPanel(activeTab === 'engineeringDeep', LazyExtendedEngPanel, setLazyExtendedEngPanel, () =>
    import('./ExtendedEngineeringPanel.tsx').then((mod) => mod.ExtendedEngineeringPanel),
  );
  useLazyPanel(
    activeTab === 'complianceDeep' || activeTab === 'custodyDeep',
    LazyComplianceDeepPanel,
    setLazyComplianceDeepPanel,
    () => import('./ComplianceEsgDeepPanel.tsx').then((mod) => mod.ComplianceEsgDeepPanel),
  );

  useEffect(() => {
    setOpenKeyTabs((prev) =>
      prev.map((tab) =>
        tab.tabId === activeKeyTabId
          ? {
              ...tab,
              label: snapshot.title,
              vertical,
              terrainStyle,
              atmospherePreset,
              snapshot,
            }
          : tab,
      ),
    );
  }, [activeKeyTabId, snapshot, vertical, terrainStyle, atmospherePreset]);

  function handleSelectKeyTab(tabId: string): void {
    const target = openKeyTabs.find((tab) => tab.tabId === tabId);
    if (!target || target.tabId === activeKeyTabId) return;
    setActiveKeyTabId(target.tabId);
    setVertical(target.vertical);
    setSelectedSectorId(mapVerticalToOpenSector(target.vertical));
    setTerrainStyle(target.terrainStyle);
    setAtmospherePreset(target.atmospherePreset);
    setSnapshot(target.snapshot);
    setSelectedElementId(target.snapshot.elements[1]?.id ?? target.snapshot.elements[0]?.id ?? null);
    setSyncFeedback(`Chave ativa alternada para "${target.label}".`);
  }

  function handleAddNewKeyTab(): void {
    const nextIdx = nextKeyTabCounterRef.current;
    nextKeyTabCounterRef.current += 1;
    const presetVertical = VERTICAL_IDS[(openKeyTabs.length) % VERTICAL_IDS.length] ?? 'geotech_dams';
    const basePreset = getVerticalPreset(presetVertical);
    const clonedSnap: TwinProjectSnapshot = {
      ...basePreset,
      projectId: `${basePreset.projectId}-chave-${nextIdx}`,
      title: `Chave ${nextIdx} · ${basePreset.title}`,
      updatedAtIso: new Date().toISOString(),
    };
    const nextTab: OpenEcbtKeyTab = {
      tabId: `ecbt-tab-${nextIdx}`,
      label: clonedSnap.title,
      vertical: presetVertical,
      terrainStyle: defaultTerrainForVertical(presetVertical),
      atmospherePreset: 'aerial',
      snapshot: clonedSnap,
    };
    setOpenKeyTabs((prev) => [...prev, nextTab]);
    setActiveKeyTabId(nextTab.tabId);
    setVertical(nextTab.vertical);
    setSelectedSectorId(mapVerticalToOpenSector(nextTab.vertical));
    setTerrainStyle(nextTab.terrainStyle);
    setAtmospherePreset(nextTab.atmospherePreset);
    setSnapshot(nextTab.snapshot);
    setSelectedElementId(clonedSnap.elements[1]?.id ?? clonedSnap.elements[0]?.id ?? null);
    setSyncFeedback(`Nova aba "${nextTab.label}" aberta.`);
  }

  function handleCloseKeyTab(tabId: string): void {
    if (openKeyTabs.length <= 1) return;
    const remaining = openKeyTabs.filter((tab) => tab.tabId !== tabId);
    setOpenKeyTabs(remaining);
    if (activeKeyTabId === tabId) {
      const fallback = remaining[0];
      if (fallback) {
        setActiveKeyTabId(fallback.tabId);
        setVertical(fallback.vertical);
        setSelectedSectorId(mapVerticalToOpenSector(fallback.vertical));
        setTerrainStyle(fallback.terrainStyle);
        setAtmospherePreset(fallback.atmospherePreset);
        setSnapshot(fallback.snapshot);
        setSelectedElementId(fallback.snapshot.elements[0]?.id ?? null);
      }
    }
  }

  function handleOpenSideBySideFromTabStrip(): void {
    if (openKeyTabs.length < 2) {
      handleAddNewKeyTab();
    }
    setMessengerMode(false);
    navigateToTab('studio');
    setStudioLens('dual_ecbt');
  }

  useLazyPanel(studioLens === 'dual_ecbt', LazyDualEcbtPanel, setLazyDualEcbtPanel, () =>
    import('./DualEcbtComparePanel.tsx').then((mod) => mod.DualEcbtComparePanel),
  );
  useLazyPanel(activeTab === 'accountCommunity', LazyAccountCommunityPanel, setLazyAccountCommunityPanel, () =>
    import('./WorkspaceAccountCommunityPanel.tsx').then((mod) => mod.WorkspaceAccountCommunityPanel),
  );
  useLazyPanel(activeTab === 'catalog', LazyCatalogConsultingPanel, setLazyCatalogConsultingPanel, () =>
    import('./CatalogConsultingPanel.tsx').then((mod) => mod.CatalogConsultingPanel),
  );
  useLazyPanel(
    activeTab === 'compliance' || activeTab === 'ghgLca',
    LazyComplianceGhgPanel,
    setLazyComplianceGhgPanel,
    () => import('./ComplianceGhgTabsPanel.tsx').then((mod) => mod.ComplianceGhgTabsPanel),
  );
  useLazyPanel(activeTab === 'territorialDecision', LazyTerritorialDecisionPanel, setLazyTerritorialDecisionPanel, () =>
    import('./TerritorialDecisionPanel.tsx').then((mod) => mod.TerritorialDecisionPanel),
  );
  useLazyPanel(activeTab === 'decisionAnalytics', LazyDecisionMacPanel, setLazyDecisionMacPanel, () =>
    import('./DecisionMacMonteCarloPanel.tsx').then((mod) => mod.DecisionMacMonteCarloPanel),
  );
  useLazyPanel(activeTab === 'projectErp', LazyProjectErpPanel, setLazyProjectErpPanel, () =>
    import('./ProjectManagementErpPanel.tsx').then((mod) => mod.ProjectManagementErpPanel),
  );
  useLazyPanel(authModalOpen, LazyAuthLoginModal, setLazyAuthLoginModal, () =>
    import('./EcbytsAuthLoginModal.tsx').then((mod) => mod.EcbytsAuthLoginModal),
  );

  useEffect(() => {
    if (!notificationsDrawerOpen) return undefined;
    let mounted = true;
    if (!LazyNotificationsTrashDrawer) {
      void import('./NotificationsTrashDrawer.tsx')
        .then((mod) => {
          if (mounted) setLazyNotificationsTrashDrawer(() => mod.NotificationsTrashDrawer);
        })
        .catch(() => undefined);
    }
    void import('../domain/workspaceTabsTrashNotificationsEngine.ts')
      .then((mod) => {
        if (!mounted) return;
        setNotificationsList((prev) =>
          prev.length > 0 ? prev : mod.loadPersistedNotifications(),
        );
        setTrashItemsList((prev) => (prev.length > 0 ? prev : mod.loadPersistedTrash()));
        setWhatsNewList(mod.getDefaultWhatsNewFeed());
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [notificationsDrawerOpen, LazyNotificationsTrashDrawer]);

  useEffect(() => {
    try {
      globalThis.localStorage?.setItem('ecbyts.layMode.v2', layMode ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [layMode]);

  useEffect(() => {
    const onGlobalKeyDown = (ev: KeyboardEvent): void => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    document.addEventListener('keydown', onGlobalKeyDown);
    return () => document.removeEventListener('keydown', onGlobalKeyDown);
  }, []);

  useLazyPanel(commandPaletteOpen, LazyCommandPaletteModal, setLazyCommandPaletteModal, () =>
    import('./CommandPaletteDirectoryModal.tsx').then((mod) => mod.CommandPaletteDirectoryModal),
  );
  useLazyPanel(helpModalOpen, LazyHelpModal, setLazyHelpModal, () =>
    import('./HelpGlossaryShortcutsModal.tsx').then((mod) => mod.HelpGlossaryShortcutsModal),
  );
  useLazyPanel(Boolean(activeContextMenu || activeProvenanceCard), LazyContextMenu, setLazyContextMenu, () =>
    import('./SmartContextMenuOverlay.tsx').then((mod) => mod.SmartContextMenuOverlay),
  );

  function openHelpDialog(section: HelpModalInitialSection = 'screen', glossaryQuery = ''): void {
    setHelpModalSection(section);
    setHelpGlossaryQuery(glossaryQuery);
    setHelpModalOpen(true);
  }

  function hasNativeContextOverride(ev: MouseEvent): boolean {
    if (ev.ctrlKey || ev.metaKey) return true;
    const tEl = ev.target as HTMLElement | null;
    const tag = tEl?.tagName?.toUpperCase() ?? '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tEl?.isContentEditable) {
      return true;
    }
    const sel = globalThis.getSelection?.()?.toString()?.trim() ?? '';
    return sel.length > 0;
  }

  function openKpiContextMenu(ev: MouseEvent, metricKey: StudioMetricKey): void {
    if (hasNativeContextOverride(ev)) return;
    ev.preventDefault();
    ev.stopPropagation();
    setActiveContextMenu({
      x: ev.clientX,
      y: ev.clientY,
      targetKind: 'kpi_metric',
      targetId: metricKey,
      studioMetric: {
        metricKey, scores, licenseHealth, netLabel, usePtBrPlainLabels,
        liabilitiesLabel: displayedValue ? money(displayedValue.liabilities) : null,
        shadowCells: invariantsReport.logicalShadowCells,
      },
    });
  }

  const hudVisibilityState: SceneHudVisibilityMap = useMemo(
    () => ({
      element_labels: showLabels3d,
      shadow_overlay: showShadowZone3d,
      grid_axes: true,
      compass_north: showCompassHud3d,
      coords_readout: showCoordsHud3d,
      legend_bar: showLegend3d,
      pinned_bar: true,
      timeline_4d: showTimelineHud3d,
      perf_fps: false,
      safety_watermark: true,
    }),
    [showLabels3d, showShadowZone3d, showLegend3d, showCoordsHud3d, showCompassHud3d, showTimelineHud3d],
  );

  function handleContextMenuAction(actionId: string, menu: ActiveContextMenuState): void {
    const run = (m: typeof import('./localPersistenceClient.ts')) =>
      m.dispatchStudioContextMenuAction(
        actionId,
        [menu.targetId, menu.targetLabel, Boolean(menu.provenance)],
        [
          (id) => viewportHandleRef.current?.focusElement?.(id),
          () => setCadToolMode((mode) => (mode === 'move_snap' ? 'select' : 'move_snap')),
          handleRotateSelectedElement,
          () => handleScaleSelectedElement(1.15),
          handleDuplicateSelectedElement,
          (id) => {
            setHiddenElementIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
            setSyncFeedback('Elemento ocultado temporariamente (Shift+H reexibe todos).');
          },
          handleDeleteSelectedElement,
          () => viewportHandleRef.current?.resetCamera(),
          () => setPhotoMode3d((v) => !v),
          handleAddCadWell,
          handleAddCadStructure,
          () => {
            setHiddenElementIds([]);
            setSyncFeedback('Todos os elementos ocultos foram reexibidos na cena 3D.');
          },
          (layer) => {
            if (layer === 'element_labels') setShowLabels3d((v) => !v);
            else if (layer === 'shadow_overlay') setShowShadowZone3d((v) => !v);
            else if (layer === 'legend_bar') setShowLegend3d((v) => !v);
            else if (layer === 'coords_readout') setShowCoordsHud3d((v) => !v);
            else if (layer === 'compass_north') setShowCompassHud3d((v) => !v);
            else if (layer === 'timeline_4d') setShowTimelineHud3d((v) => !v);
          },
          () => { if (menu.provenance) setActiveProvenanceCard(menu.provenance); },
          (q) => openHelpDialog('glossary', q),
          handleOpenSideBySideFromTabStrip,
          handleAddNewKeyTab,
          handleExportJson,
          handleCloseKeyTab,
          () => openHelpDialog('screen'),
          () => openHelpDialog('shortcuts'),
          () => void handleToggleGuidedTour(),
          () => setLayMode((v) => !v),
          () => {
            navigateToTab('accountCommunity');
            setSyncFeedback('Aba Conta & Suporte aberta para relatar problema com contexto sanitizado.');
          },
        ],
      );
    if (lpModRef.current) return run(lpModRef.current);
    void import('./localPersistenceClient.ts').then((m) => {
      lpModRef.current = m;
      run(m);
    });
  }

  async function handleViewportDirectFileDrop(ev: DragEvent): Promise<void> {
    ev.preventDefault();
    setViewportDraggingFile(false);
    const files = ev.dataTransfer?.files;
    if (!files?.[0]) return;
    const lp = await import('./localPersistenceClient.ts');
    const out = await lp.processDirectViewportDropFiles(files, snapshotRef.current, setSyncFeedback);
    if (out.kind === 'bim3d') {
      setImportedAssembly3d(out.assembly);
      if (out.nextSnapshot) commitSnapshotWithHistory(out.nextSnapshot, verticalRef.current);
      setScene3dActive(true);
      setSyncFeedback(out.messagePtBr);
    } else if (out.kind === 'snapshot') {
      handleApplyUploadedSnapshot(out.nextSnapshot);
      setSyncFeedback(out.messagePtBr);
    } else if (out.kind === 'feedback') {
      setSyncFeedback(out.messagePtBr);
    }
  }

  // Wave 22A Full Keyboard Shortcuts Handler (AT-128) with LIFO Escape & Studio Context Guard
  const shortcutStateRef = useRef({
    activeTab,
    studioLens,
    firstPersonMode3d,
    activeContextMenu,
    activeProvenanceCard,
    helpModalOpen,
    commandPaletteOpen,
    hitlDrawerOpen,
    tourSession,
    photoMode3d,
    showNewProjectWizard,
  });
  shortcutStateRef.current = {
    activeTab,
    studioLens,
    firstPersonMode3d,
    activeContextMenu,
    activeProvenanceCard,
    helpModalOpen,
    commandPaletteOpen,
    hitlDrawerOpen,
    tourSession,
    photoMode3d,
    showNewProjectWizard,
  };

  const shortcutHandlersRef = useRef({
    undo: handleCadUndo,
    redo: handleCadRedo,
    duplicate: handleDuplicateSelectedElement,
    del: handleDeleteSelectedElement,
    rotate: handleRotateSelectedElement,
    scaleUp: () => handleScaleSelectedElement(1.15),
    addTab: handleAddNewKeyTab,
    openDual: handleOpenSideBySideFromTabStrip,
  });
  shortcutHandlersRef.current = {
    undo: handleCadUndo,
    redo: handleCadRedo,
    duplicate: handleDuplicateSelectedElement,
    del: handleDeleteSelectedElement,
    rotate: handleRotateSelectedElement,
    scaleUp: () => handleScaleSelectedElement(1.15),
    addTab: handleAddNewKeyTab,
    openDual: handleOpenSideBySideFromTabStrip,
  };

  useEffect(() => {
    void import('./localPersistenceClient.ts').then((m) => {
      lpModRef.current = m;
    });
    const onShortcutKeyDown = (ev: KeyboardEvent): void => {
      const m = lpModRef.current;
      if (!m) return;
      const st = shortcutStateRef.current;
      m.dispatchStudioShortcutKeyDown(
        ev,
        [
          st.activeTab,
          st.studioLens,
          st.firstPersonMode3d,
          Boolean(st.activeContextMenu),
          Boolean(st.activeProvenanceCard),
          st.helpModalOpen,
          st.commandPaletteOpen,
          st.hitlDrawerOpen,
          Boolean(st.tourSession),
          st.photoMode3d,
          st.showNewProjectWizard,
          selectedElementIdRef.current,
          snapshotRef.current,
        ],
        [
          (idx) => {
            if (idx === 0) setActiveContextMenu(null);
            else if (idx === 1) setActiveProvenanceCard(null);
            else if (idx === 2) setHelpModalOpen(false);
            else if (idx === 3) setCommandPaletteOpen(false);
            else if (idx === 4) setHitlDrawerOpen(false);
            else if (idx === 5) setTourSession(null);
            else if (idx === 6) setPhotoMode3d(false);
            else if (idx === 7) setShowNewProjectWizard(false);
          },
          () => shortcutHandlersRef.current.undo(),
          () => shortcutHandlersRef.current.redo(),
          () => shortcutHandlersRef.current.duplicate(),
          () => shortcutHandlersRef.current.openDual(),
          () => setPhotoMode3d((v) => !v),
          () => setCanvasExpanded((v) => !v),
          () => setLayMode((v) => !v),
          () => shortcutHandlersRef.current.addTab(),
          () => setStudioLens((prev) => (prev === 'systemic_2d' ? '3d' : 'systemic_2d')),
          () => openHelpDialog('screen'),
          (id) => viewportHandleRef.current?.focusElement?.(id),
          () => viewportHandleRef.current?.resetCamera(),
          () => setShowLabels3d((v) => !v),
          () => setShowShadowZone3d((v) => !v),
          () => setHiddenElementIds([]),
          (id) => setHiddenElementIds((prev) => (prev.includes(id) ? prev : [...prev, id])),
          () => setCadToolMode((mode) => (mode === 'move_snap' ? 'select' : 'move_snap')),
          () => shortcutHandlersRef.current.rotate(),
          () => {
            if (modelOutOfViewportRef.current || !selectedElementIdRef.current) {
              recenter3dModelCamera();
            } else {
              shortcutHandlersRef.current.scaleUp();
            }
          },
          () => shortcutHandlersRef.current.del(),
          (id, pos) => handleMoveElementRef.current(id, pos),
        ],
      );
    };
    document.addEventListener('keydown', onShortcutKeyDown);
    return () => document.removeEventListener('keydown', onShortcutKeyDown);
  }, []);

  // Optional initial URL deep-link hydration (?palette=1 | ?model=<id> | ?case=<slug> | ?sector=<id> | ?plan=pro | ?tour=<id>)
  useEffect(() => {
    try {
      const params = new URLSearchParams(globalThis.location?.search ?? '');
      if (params.get('palette') === '1' || params.get('tools') === 'directory') {
        setCommandPaletteOpen(true);
      }
      const sectorParam = params.get('sector')?.trim();
      if (sectorParam && !initialRoute.hasDirectCaseOrModel && OPEN_SECTOR_ID_SET.has(sectorParam)) {
        void handleSelectOpenSector(sectorParam);
      }
      const tourIdParam = params.get('tour')?.trim();
      if (tourIdParam) {
        void loadTourModule()
          .then((mod) => {
            activateTourFromModule(mod, tourIdParam, true);
          })
          .catch((err: unknown) => {
            void err;
          });
      }
    } catch (err) {
      void err;
    }
  }, []);

  useEffect(() => {
    if (!identityReady) return;
    const s = globalThis.location?.search ?? '';
    const authed = Boolean(authToken || authUserEmail);
    const p = new URLSearchParams(s);
    const qAuth = p.get('auth')?.trim().toLowerCase();
    if (!authed && (qAuth === 'login' || qAuth === 'register' || p.has('auth_error'))) {
      openExpressCheckoutAuth(undefined, qAuth === 'register' ? 'register' : 'login');
    }
    if (!s.includes('plan=') && !s.includes('item=')) return;
    void import('./catalogProjectReopen.ts').then((m) => {
      const sku = m.resolveExpressCheckoutSkuFromSearch(s);
      if (!sku) return;
      if (!messengerMode) navigateToTab('accountCommunity');
      if (!authed) {
        openExpressCheckoutAuth(sku);
      } else if (p.get('autocheckout') === '1') {
        runLazyExpressCheckout(sku, authToken, authUserEmail, true);
      }
    });
  }, [identityReady]);

  const acceptedInviteAttemptRef = useRef<string>('');
  useEffect(() => {
    if (messengerMode) return;
    const search = globalThis.location?.search ?? '';
    if (!search.includes('invite=')) return;
    const params = new URLSearchParams(search);
    const inviteToken = params.get('invite')?.trim() ?? '';
    if (inviteToken.length < 12) return;
    const key = `${inviteToken}:${authUserEmail ?? authToken ?? ''}`;
    if (acceptedInviteAttemptRef.current === key) return;
    acceptedInviteAttemptRef.current = key;
    void import('./catalogProjectReopen.ts')
      .then((m) => m.tryAcceptClassicInvite(inviteToken, params.get('project')?.trim() ?? '', authToken))
      .then((r) => {
        if (r.snapshot) {
          handleApplyUploadedSnapshot(r.snapshot);
          setSaveStatus('saved_cloud');
        }
        if (r.feedback) setSyncFeedback(r.feedback);
        else if (r.needsAuth && !authToken && !authUserEmail) setAuthModalOpen(true);
      })
      .catch(() => undefined);
  }, [authToken, authUserEmail]);

  useEffect(() => {
    if (!identityReady) return;
    const owner = authUserEmail;
    let current = true;
    const before = snapshotRef.current;
    const ticket = ++catalogLoad.current;
    const unchanged = () => current && catalogLoad.current === ticket && sessionOwnerRef.current === owner && snapshotRef.current === before;
    if (initialRoute.hasDirectCaseOrModel) {
      void import('./catalogProjectReopen.ts')
        .then(m => m.reopenCatalogProject(location.search, owner))
        .then(opened => {
          if (!opened || !unchanged()) return;
          handleLoadOpenModel(opened.working, opened.restored ? 'saved_local' : 'unsaved_demo');
          selectedCatalogRef.current = opened.original;
        }).catch(() => undefined);
    } else if (calcHandoff && snapshotRef.current === calcHandoff.snap) {
      persistLocalSnapshot(vertical, calcHandoff.snap);
    } else {
      void Promise.all([import('./localPersistenceClient.ts'), ensureSamplePresetsLoaded()])
        .then(async ([storage, presets]) => {
          const saved = await storage.loadSavedProjectSnapshot(vertical, undefined, owner);
          if (!unchanged()) return;
          if (!saved && messengerMode) return;
          const next = saved ?? presets.getVerticalPreset(vertical);
          setSnapshot(next);
          setSelectedElementId(next.elements[1]?.id ?? next.elements[0]?.id ?? null);
          setSaveStatus(saved ? 'saved_local' : 'unsaved_demo');
        }).catch(() => undefined);
    }
    return () => { current = false; };
  }, [identityReady, authUserEmail]);

  useEffect(() => {
    if (viewportHostEl) {
      viewportHandleRef.current?.attachHost?.(viewportHostEl);
    }
    viewportHandleRef.current?.updateScene(
      visible3dElements,
      verdicts,
      selectedElementId,
      cinemaSceneOptions,
    );
  }, [viewportHostEl, visible3dElements, verdicts, selectedElementId, cinemaSceneOptions]);

  function cycleTheme(): void {
    setTheme((prev) => (prev === 'dark' ? 'light' : prev === 'light' ? 'high-contrast' : 'dark'));
  }

  function handleSelectLocale(nextLocale: SupportedLocale): void {
    try {
      globalThis.localStorage?.setItem('ecbyts_locale', nextLocale);
    } catch {
      // ignore storage errors
    }
    if (!isLocaleLoaded(nextLocale)) {
      void ensureLocaleLoaded(nextLocale).catch((err: unknown) => {
        void err;
      });
    }
    setLocale(nextLocale);
  }

  function closeHeaderMoreMenu(): void {
    headerMoreRef.current?.removeAttribute('open');
  }

  async function loadTourModule(): Promise<GuidedToursModule> {
    if (!LazyTourOverlay) {
      void import('./GuidedTourOverlay.tsx')
        .then((overlayMod) => {
          setLazyTourOverlay(() => overlayMod.GuidedTourOverlay);
        })
        .catch((err: unknown) => {
          void err;
        });
    }
    if (tourModuleRef.current !== null) return tourModuleRef.current;
    const mod = await import('../domain/guidedToursCatalog.ts');
    tourModuleRef.current = mod;
    setTourCatalog(mod.GUIDED_TOURS_MANIFEST);
    return mod;
  }

  function applyTourStepEffects(
    mod: GuidedToursModule,
    session: GuidedTourSessionState,
  ): void {
    const def = mod.GUIDED_TOURS_MANIFEST.find((item) => item.tourId === session.tourId);
    const targetTab = session.activeStep.targetTabId;
    setMessengerMode(false);
    navigateToTab(targetTab);
    if (targetTab === 'studio' && def?.requires3dViewport) {
      setStudioLens('3d');
      setScene3dError(null);
      setScene3dActive(true);
    }
  }

  function activateTourFromModule(
    mod: GuidedToursModule,
    requestedTourId: string,
    allowFuzzyFallback = false,
  ): boolean {
    const direct = mod.startGuidedTourSession(requestedTourId, locale);
    if (direct.ok && direct.session) {
      setTourSession(direct.session);
      applyTourStepEffects(mod, direct.session);
      return true;
    }
    if (!allowFuzzyFallback) return false;

    const cleanToken = requestedTourId.toLowerCase();
    const fuzzyMatch =
      mod.GUIDED_TOURS_MANIFEST.find(
        (item) =>
          item.tourId.toLowerCase().includes(cleanToken) ||
          (cleanToken.includes('exec') && item.audience === 'executive') ||
          item.tags.some((tag) => cleanToken.includes(tag.toLowerCase())),
      ) ?? mod.GUIDED_TOURS_MANIFEST[0];

    if (!fuzzyMatch) return false;
    const fallbackStart = mod.startGuidedTourSession(fuzzyMatch.tourId, locale);
    if (fallbackStart.ok && fallbackStart.session) {
      setTourSession(fallbackStart.session);
      applyTourStepEffects(mod, fallbackStart.session);
      setSyncFeedback(
        `Tour "${requestedTourId}" redirecionado para "${fuzzyMatch.defaultLocaleFallbackTitle}".`,
      );
      return true;
    }
    return false;
  }

  async function handleToggleGuidedTour(): Promise<void> {
    closeHeaderMoreMenu();
    if (tourSession !== null) {
      setTourSession(null);
      return;
    }
    setTourLoading(true);
    try {
      const mod = await loadTourModule();
      const preferred =
        mod.GUIDED_TOURS_MANIFEST.find((item) => item.vertical === vertical) ??
        mod.GUIDED_TOURS_MANIFEST[0];
      if (!preferred) return;
      activateTourFromModule(mod, preferred.tourId, false);
    } catch (err) {
      void err;
    } finally {
      setTourLoading(false);
    }
  }

  function handleSelectTour(tourId: string): void {
    const mod = tourModuleRef.current;
    if (!mod) return;
    activateTourFromModule(mod, tourId, false);
  }

  function handleStepTour(command: 'prev' | 'next'): void {
    const mod = tourModuleRef.current;
    if (!mod || !tourSession) return;
    const stepped = mod.stepGuidedTour(tourSession, command);
    if (stepped.ok && stepped.session) {
      if (stepped.session.status === 'completed') {
        setTourSession(null);
        setSyncFeedback('Tour guiado concluído! Você pode iniciar outro tour a qualquer momento pelo menu Mais ▾ ou Ctrl+K.');
        return;
      }
      setTourSession(stepped.session);
      applyTourStepEffects(mod, stepped.session);
    }
  }

  function persistLocalSnapshot(
    targetVertical: VerticalDomainId,
    nextSnapshot: TwinProjectSnapshot,
  ): void {
    const owner = sessionOwnerRef.current;
    setSaveStatus('saving');
    void import('./localPersistenceClient.ts').then(async storage => {
      const ok = await storage.saveProjectSnapshotLocally(targetVertical,nextSnapshot,owner);
      if (sessionOwnerRef.current !== owner || snapshotRef.current !== nextSnapshot) return;
      setSaveStatus(ok ? 'saved_local' : 'unsaved_demo');
      if (!ok) setSyncFeedback(storage.hasProjectSaveConflict(targetVertical,nextSnapshot.projectId,owner)
        ? 'Conflito: outra aba salvou este projeto. Sua edição não substituiu a revisão salva. Exporte a edição atual antes de fechar ou recarregar.'
        : 'A edição continua nesta tela. Não foi possível salvá-la no navegador.');
    });
  }

  function preserveProvenance(prev: TwinProjectSnapshot, next: TwinProjectSnapshot): TwinProjectSnapshot {
    const prevElMap = new Map(prev.elements.map((e) => [e.id, e.dataOrigin]));
    const prevObsMap = new Map(prev.observations.map((o) => [o.id, o.dataOrigin]));
    return {
      ...next,
      ...(next.epistemicClass !== undefined
        ? {}
        : prev.epistemicClass !== undefined
          ? { epistemicClass: prev.epistemicClass }
          : {}),
      elements: next.elements.map((e) =>
        e.dataOrigin !== undefined || !prevElMap.get(e.id) ? e : { ...e, dataOrigin: prevElMap.get(e.id) },
      ),
      observations: next.observations.map((o) =>
        o.dataOrigin !== undefined || !prevObsMap.get(o.id) ? o : { ...o, dataOrigin: prevObsMap.get(o.id) },
      ),
    };
  }

  function handleApplyUploadedSnapshot(rawNextSnapshot: TwinProjectSnapshot): void {
    const nextSnapshot = preserveProvenance(snapshotRef.current, rawNextSnapshot);
    const targetVertical = VERTICAL_SET.has(nextSnapshot.vertical)
      ? nextSnapshot.vertical
      : vertical;
    if (targetVertical !== vertical) {
      setVertical(targetVertical);
    }
    setSnapshot(nextSnapshot);
    setSelectedElementId((prevId) => {
      if (prevId && nextSnapshot.elements.some((el) => el.id === prevId)) {
        return prevId;
      }
      return nextSnapshot.elements[0]?.id ?? null;
    });
    setSyncFeedback('');
    persistLocalSnapshot(targetVertical, nextSnapshot);
  }

  async function handleSyncToCloud(): Promise<void> {
    setSaveStatus('saving');
    setSyncFeedback('');
    const mod = await import('./localPersistenceClient.ts');
    if (!await mod.saveProjectSnapshotLocally(vertical, snapshot, sessionOwnerRef.current) &&
        mod.hasProjectSaveConflict(vertical,snapshot.projectId,sessionOwnerRef.current)) {
      setSaveStatus('unsaved_demo');
      setSyncFeedback('Conflito entre abas. Exporte a edição atual antes de sincronizar.');
      return;
    }
    const promptCloudLogin = (): void => {
      setSaveStatus('saved_local');
      setSyncFeedback('Salvo localmente · Entre na sua conta para sincronizar na nuvem.');
      setAuthModalOpen(true);
    };
    const host = (globalThis.location?.hostname ?? '').toLowerCase();
    if (!authToken && !authUserEmail && host !== '127.0.0.1' && host !== 'localhost') {
      promptCloudLogin();
      return;
    }
    const result = await mod.syncProjectSnapshotToCloud(snapshot, authToken);
    if (result.token) {
      setAuthToken(result.token);
    }
    if (result.ok) {
      setSaveStatus('saved_cloud');
      setSyncFeedback(`Projeto "${snapshot.projectId}" sincronizado na nuvem (HTTP ${result.status}).`);
    } else if (
      result.status === 401 ||
      result.errorCode === 'AUTH_REQUIRED' ||
      result.errorCode === 'unauthorized' ||
      result.error === 'auth_session_unavailable' ||
      result.error === 'unauthorized'
    ) {
      promptCloudLogin();
    } else {
      setSaveStatus('saved_local');
      setSyncFeedback(
        result.serverMessage
          ? `Salvo localmente · ${result.serverMessage}`
          : result.status > 0
            ? `Salvo localmente; nuvem respondeu HTTP ${result.status}.`
            : 'Salvo localmente no navegador (servidor indisponível no momento).',
      );
    }
  }

  function commitSnapshotWithHistory(
    rawNextSnapshot: TwinProjectSnapshot,
    targetVertical?: VerticalDomainId,
  ): void {
    const nextSnapshot = preserveProvenance(snapshotRef.current, rawNextSnapshot);
    const resolvedVertical: VerticalDomainId =
      targetVertical && targetVertical === nextSnapshot.vertical
        ? targetVertical
        : VERTICAL_SET.has(nextSnapshot.vertical)
          ? nextSnapshot.vertical
          : (targetVertical ?? verticalRef.current);
    if (resolvedVertical !== verticalRef.current) {
      verticalRef.current = resolvedVertical;
      setVertical(resolvedVertical);
    }
    setUndoStack((prev) => [...prev.slice(-(MAX_CAD_UNDO_HISTORY - 1)), snapshotRef.current]);
    setRedoStack([]);
    setSnapshot(nextSnapshot);
    persistLocalSnapshot(resolvedVertical, nextSnapshot);
  }

  handleMoveElementRef.current = (elementId: string, nextPos: { x: number; y: number; z: number }) => {
    const current = snapshotRef.current;
    if (!current.elements.some((el) => el.id === elementId)) return;
    const snappedX = Math.round(nextPos.x / 2) * 2;
    const snappedY = Math.round(nextPos.y / 2) * 2;
    const snappedZ = Math.round(nextPos.z * 10) / 10;
    const nextSnapshot: TwinProjectSnapshot = {
      ...current,
      updatedAtIso: new Date().toISOString(),
      elements: current.elements.map((el) =>
        el.id === elementId
          ? {
              ...el,
              position: { x: snappedX, y: snappedY, z: snappedZ },
            }
          : el,
      ),
    };
    commitSnapshotWithHistory(nextSnapshot, verticalRef.current);
    setSelectedElementId(elementId);
    setSyncFeedback(`Elemento "${elementId}" reposicionado para X:${snappedX}m Y:${snappedY}m (Snap 2m).`);
  };

  function handleSelectShowcaseCase(entry: CinemaShowcaseCaseEntry): void {
    handleLoadOpenModel({caseId:entry.caseId, showcaseCaseId:entry.caseId, title:entry.titlePtBr,
      snapshot:entry.snapshot, terrainStyle:entry.terrainStyle, atmospherePreset:entry.atmospherePreset,
      routeFlows:entry.routeFlows});
  }

  function handleLoadOpenModel(payload: CinemaOpenModelPayload, opened?: WorkspaceSaveStatus): void {
    if (!opened) {
      const owner = sessionOwnerRef.current;
      const before = snapshotRef.current;
      const ticket = ++catalogLoad.current;
      void import('./localPersistenceClient.ts')
        .then(m => m.loadSavedProjectSnapshot(payload.snapshot.vertical, payload.snapshot.projectId, owner))
        .then(saved => {
          if (ticket !== catalogLoad.current || sessionOwnerRef.current !== owner || snapshotRef.current !== before) return;
          selectedCatalogRef.current = payload;
          handleLoadOpenModel({...payload, snapshot:saved??payload.snapshot}, saved ? 'saved_local' : 'unsaved_demo');
        }).catch(() => undefined);
      return;
    }
    const targetVertical = VERTICAL_SET.has(payload.snapshot.vertical)
      ? payload.snapshot.vertical
      : verticalRef.current;
    if (targetVertical !== vertical) {
      setVertical(targetVertical);
    }
    if (payload.sectorId !== undefined && OPEN_SECTOR_ID_SET.has(payload.sectorId)) {
      setSelectedSectorId(payload.sectorId as CinemaOpenSectorId);
    } else {
      setSelectedSectorId(mapVerticalToOpenSector(targetVertical));
    }
    setActiveShowcaseCaseId(payload.showcaseCaseId ?? null);
    setActiveReferenceModelId(payload.caseId);
    setTerrainStyle(payload.terrainStyle);
    setAtmospherePreset(payload.atmospherePreset);
    setActiveRouteFlows(payload.routeFlows);
    setLastMeasuredDistanceM(null);
    setSnapshot(payload.snapshot);
    setSaveStatus(opened);
    setSelectedElementId(payload.snapshot.elements[0]?.id ?? null);
    if (studioLens === '3d') {
      setScene3dError(null);
      setScene3dActive(true);
    }
    setSyncFeedback(payload.feedbackMessage ?? `Modelo "${payload.title}" carregado no Estúdio 3D.`);
  }

  function handleExecuteDirectoryItem(item: ResourceDirectoryItem): void {
    const { action } = item;
    if (action.kind === 'open_tab') {
      if (TAB_SET.has(action.tabId)) {
        setMessengerMode(false);
        if (action.tabId === 'decisionAnalytics') {
          if (action.subTool !== undefined) {
            setDecisionSubTool(action.subTool as DecisionWorkbenchSubTool);
          }
          setDecisionSolverSlug(action.solverSlug);
        }
        if (action.tabId === 'projectErp' && action.subTool !== undefined) {
          setErpSubTool(action.subTool as ProjectErpSubToolId);
        }
        navigateToTab(action.tabId as ActiveTab);
        setSyncFeedback(`Ferramenta "${item.title}" aberta.`);
      }
      return;
    }
    if (action.kind === 'select_sector') {
      setMessengerMode(false);
      navigateToTab('studio');
      void handleSelectOpenSector(action.sectorId);
      return;
    }
    if (action.kind === 'load_model') {
      setMessengerMode(false);
      navigateToTab('studio');
      void import('../domain/universalDomainCatalog.ts')
        .then((mod) => {
          const match = mod.UNIVERSAL_REFERENCE_MODELS_CATALOG.find((m) => m.caseId === action.modelId);
          if (!match) return;
          handleLoadOpenModel({
            caseId: match.caseId,
            title: match.titlePtBr,
            snapshot: match.snapshot,
            terrainStyle: match.terrainStyle,
            atmospherePreset: match.atmospherePreset,
            routeFlows: match.routeFlows,
            sectorId: match.sectorId,
            feedbackMessage: `Modelo "${match.titlePtBr}" aberto pelo Diretório de Recursos.`,
          });
        })
        .catch((err: unknown) => {
          void err;
        });
      return;
    }
    if (action.kind === 'start_tour') {
      void loadTourModule()
        .then((mod) => {
          if (activateTourFromModule(mod, action.tourId, true)) {
            setSyncFeedback(`Tour guiado "${item.title}" iniciado.`);
          }
        })
        .catch((err: unknown) => {
          void err;
        });
      return;
    }
    if (action.kind === 'open_route') {
      globalThis.open?.(action.href, '_blank', 'noopener,noreferrer');
      setSyncFeedback(`Página pública "${item.deepLinkPath}" aberta em nova aba.`);
      return;
    }
    if (action.kind === 'inspect_mcp') {
      setMessengerMode(false);
      navigateToTab('assistantMarket');
      setSyncFeedback(`Ferramenta MCP "${action.toolName}" (escopo ${action.scope}) em IA & MCP.`);
    }
  }

  function applyCadMutationResult(res: {
    readonly snapshot: TwinProjectSnapshot;
    readonly selectedElementId: string;
    readonly feedbackPtBr: string;
  } | null): void {
    if (!res) return;
    commitSnapshotWithHistory(res.snapshot, vertical);
    setSelectedElementId(res.selectedElementId);
    setSyncFeedback(res.feedbackPtBr);
  }

  function handleAddCadWell(): void {
    void import('./localPersistenceClient.ts').then((m) =>
      applyCadMutationResult(m.buildCadWellMutation(snapshotRef.current, hoverCoords3d)),
    );
  }

  function handleAddCadStructure(): void {
    void import('./localPersistenceClient.ts').then((m) =>
      applyCadMutationResult(m.buildCadStructureMutation(snapshotRef.current, hoverCoords3d)),
    );
  }

  function handleAddCadFault(): void {
    void import('../domain/cadVertexAndSealZoomEngine.ts')
      .then((mod) => {
        const curr = snapshotRef.current;
        const faultEl = mod.buildGeologicalFaultElement(curr, hoverCoords3d ?? undefined);
        const nextSnap: TwinProjectSnapshot = {
          ...curr,
          updatedAtIso: new Date().toISOString(),
          elements: [...curr.elements, faultEl],
        };
        commitSnapshotWithHistory(nextSnap, verticalRef.current);
        setSelectedElementId(faultEl.id);
        setSyncFeedback(`${faultEl.label} adicionada em (${faultEl.position.x}, ${faultEl.position.y}) m.`);
      })
      .catch((err: unknown) => {
        setSyncFeedback(
          `Não foi possível adicionar falha geológica (${err instanceof Error ? err.message : String(err)}).`,
        );
      });
  }

  function handleAddCadLens(): void {
    void import('../domain/cadVertexAndSealZoomEngine.ts')
      .then((mod) => {
        const curr = snapshotRef.current;
        const lensEl = mod.buildStratigraphicLensElement(curr, hoverCoords3d ?? undefined);
        const nextSnap: TwinProjectSnapshot = {
          ...curr,
          updatedAtIso: new Date().toISOString(),
          elements: [...curr.elements, lensEl],
        };
        commitSnapshotWithHistory(nextSnap, verticalRef.current);
        setSelectedElementId(lensEl.id);
        setSyncFeedback(`${lensEl.label} adicionada em (${lensEl.position.x}, ${lensEl.position.y}) m.`);
      })
      .catch((err: unknown) => {
        setSyncFeedback(
          `Não foi possível adicionar lente estratigráfica (${err instanceof Error ? err.message : String(err)}).`,
        );
      });
  }

  function handleCadUndo(): void {
    const previous = undoStack[undoStack.length - 1];
    if (!previous) return;
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev.slice(-(MAX_CAD_UNDO_HISTORY - 1)), snapshot]);
    const targetVertical = VERTICAL_SET.has(previous.vertical) ? previous.vertical : vertical;
    if (targetVertical !== vertical) {
      setVertical(targetVertical);
    }
    setSnapshot(previous);
    setSelectedElementId((prevId) =>
      prevId && previous.elements.some((el) => el.id === prevId)
        ? prevId
        : (previous.elements[0]?.id ?? null),
    );
    persistLocalSnapshot(targetVertical, previous);
    setSyncFeedback('Última edição CAD desfeita.');
  }

  function handleCadRedo(): void {
    const restored = redoStack[redoStack.length - 1];
    if (!restored) return;
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev.slice(-(MAX_CAD_UNDO_HISTORY - 1)), snapshot]);
    const targetVertical = VERTICAL_SET.has(restored.vertical) ? restored.vertical : vertical;
    if (targetVertical !== vertical) {
      setVertical(targetVertical);
    }
    setSnapshot(restored);
    setSelectedElementId((prevId) =>
      prevId && restored.elements.some((el) => el.id === prevId)
        ? prevId
        : (restored.elements[0]?.id ?? null),
    );
    persistLocalSnapshot(targetVertical, restored);
    setSyncFeedback('Edição CAD refeita.');
  }

  function handleRotateSelectedElement(): void {
    void import('./localPersistenceClient.ts').then((m) =>
      applyCadMutationResult(
        m.buildCadElementTransformMutation(snapshotRef.current, selectedElementId, { kind: 'rotate' }),
      ),
    );
  }

  function handleScaleSelectedElement(factor: number): void {
    void import('./localPersistenceClient.ts').then((m) =>
      applyCadMutationResult(
        m.buildCadElementTransformMutation(snapshotRef.current, selectedElementId, {
          kind: 'scale',
          factor,
        }),
      ),
    );
  }

  function handleDuplicateSelectedElement(): void {
    void import('./localPersistenceClient.ts').then((m) =>
      applyCadMutationResult(
        m.buildCadElementTransformMutation(snapshotRef.current, selectedElementId, { kind: 'duplicate' }),
      ),
    );
  }

  function handleDeleteSelectedElement(): void {
    const target = snapshotRef.current.elements.find((e) => e.id === selectedElementId);
    if (!target) return;
    const remaining = snapshotRef.current.elements.filter((el) => el.id !== target.id);
    const nextSnap: TwinProjectSnapshot = {
      ...snapshotRef.current,
      updatedAtIso: new Date().toISOString(),
      elements: remaining,
    };
    commitSnapshotWithHistory(nextSnap, vertical);
    setSelectedElementId(remaining[0]?.id ?? null);
    void import('../domain/workspaceTabsTrashNotificationsEngine.ts')
      .then((mod) => {
        const res = mod.softDeleteItem(trashItemsList, {
          entityKind: 'element',
          entityId: target.id,
          labelPtBr: target.label,
          summaryPtBr: `Elemento 3D (${target.family})`,
          payload: target,
        });
        setTrashItemsList(res.trash);
        mod.savePersistedTrash(res.trash);
      })
      .catch((err: unknown) => {
        void err;
      });
    setSyncFeedback(`"${target.label}" movido para a Lixeira (use Desfazer ou Notificações & Lixeira para restaurar).`);
  }

  async function handleExportCrossSectionSvg(): Promise<void> {
    try {
      const { exportHydrogeologicalProfile } = await import('./exportHydrogeologicalProfile.ts');
      const crsTag = exportHydrogeologicalProfile(snapshotRef.current, verdictsRef.current, envelopeV2?.digests['sha-256']);
      setSyncFeedback(`Figura técnica de perfil hidrogeológico SVG (${crsTag}) exportada.`);
    } catch (err: unknown) {
      setSyncFeedback(`Erro ao exportar perfil SVG: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  function handleCaptureCleanPhoto(): void {
    const dataUrl = viewportHandleRef.current?.captureCleanPngDataUrl?.();
    if (!dataUrl) {
      setSyncFeedback('Ative a cena 3D para exportar a foto PNG.');
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `ecbyts-3d-${snapshot.projectId}.png`;
    a.click();
    setSyncFeedback('Foto limpa PNG da cena 3D exportada.');
  }

  async function handleResetLocalProject(): Promise<void> {
    const [{ clearSavedProjectSnapshot }, presetsMod] = await Promise.all([
      import('./localPersistenceClient.ts'),
      ensureSamplePresetsLoaded(),
    ]);
    await clearSavedProjectSnapshot(vertical, snapshot.projectId, sessionOwnerRef.current);
    const source = selectedCatalogRef.current?.snapshot;
    const preset = source?.projectId === snapshot.projectId ? source :
      source && snapshot.projectId.startsWith(source.projectId+'-copia-') ? {...source, projectId:snapshot.projectId, title:source.title+' · cópia'} : presetsMod.getVerticalPreset(vertical);
    setSnapshot(preset);
    setActiveShowcaseCaseId(null);
    setActiveReferenceModelId(null);
    setActiveRouteFlows([]);
    setTerrainStyle(defaultTerrainForVertical(vertical));
    setSelectedElementId(preset.elements[1]?.id ?? preset.elements[0]?.id ?? null);
    setSaveStatus('unsaved_demo');
    setSyncFeedback('');
  }

  function handleCreateBlankProject(): void {
    const blank = createBlankVerticalSnapshot(vertical, t(locale, `vertical.${vertical}`));
    setActiveShowcaseCaseId(null);
    setActiveReferenceModelId(null);
    setActiveRouteFlows([]);
    setTerrainStyle(defaultTerrainForVertical(vertical));
    commitSnapshotWithHistory(blank, vertical);
    setSelectedElementId(blank.elements[0]?.id ?? null);
    setSyncFeedback(
      `Projeto em branco "${blank.title}" iniciado. Arraste um arquivo real ou registre medições no inspetor.`,
    );
  }

  async function handleGenerateHighLodSeed(): Promise<void> {
    const nextSeed = randomSeed + 1;
    setRandomSeed(nextSeed);
    const mod = await import('../domain/randomSitePlanGenerator.ts');
    const generated = mod.generateDeterministicTwinScene({
      seed: nextSeed,
      vertical,
      complexity: 'standard',
    });
    setActiveShowcaseCaseId(null);
    setActiveReferenceModelId(null);
    setActiveRouteFlows([]);
    setTerrainStyle(defaultTerrainForVertical(vertical));
    commitSnapshotWithHistory(generated.snapshot, vertical);
    setSelectedElementId(generated.snapshot.elements[0]?.id ?? null);
    setSyncFeedback('');
  }

  function handleSwitchVertical(nextVertical: VerticalDomainId): void {
    const restored = readSavedProjectSnapshotSync(nextVertical, undefined, sessionOwnerRef.current);
    setVertical(nextVertical);
    setSelectedSectorId(mapVerticalToOpenSector(nextVertical));
    setActiveShowcaseCaseId(null);
    setActiveReferenceModelId(null);
    setActiveRouteFlows([]);
    setTerrainStyle(defaultTerrainForVertical(nextVertical));
    setSaveStatus(restored ? 'saved_local' : 'unsaved_demo');
    setSyncFeedback('');
    if (restored || cachedSamplePresetsMod || nextVertical === 'contaminated_sites') {
      const nextSnap = restored ?? getVerticalPreset(nextVertical);
      setSnapshot(nextSnap);
      setSelectedElementId(nextSnap.elements[1]?.id ?? nextSnap.elements[0]?.id ?? null);
      return;
    }
    void ensureSamplePresetsLoaded().then((mod) => {
      const nextSnap = mod.getVerticalPreset(nextVertical);
      setSnapshot(nextSnap);
      setSelectedElementId(nextSnap.elements[1]?.id ?? nextSnap.elements[0]?.id ?? null);
    });
  }

  async function handleSelectOpenSector(nextValue: string): Promise<void> {
    if (nextValue === 'custom_any_sector') {
      setSelectedSectorId('custom_any_sector');
      setMessengerMode(false);
      setCustomCaseCreatorOpen(true);
      if (activeWorkspace !== 'ws_studio' || activeTab !== 'studio') {
        navigateToTab('studio');
      }
      setSyncFeedback(
        'Modo livre ativo: informe qualquer setor (ex.: Hospital, Vinícola, Aeroporto) no criador de casos abaixo.',
      );
      return;
    }

    if (VERTICAL_SET.has(nextValue)) {
      handleSwitchVertical(nextValue as VerticalDomainId);
      return;
    }

    if (!OPEN_SECTOR_ID_SET.has(nextValue)) {
      return;
    }

    const sectorId = nextValue as CinemaOpenSectorId;
    setSelectedSectorId(sectorId);
    try {
      const mod = await import('../domain/universalDomainCatalog.ts');
      const bundle = mod.createUniversalSectorStarterSnapshot(sectorId);
      const targetVertical = bundle.sectorEntry.coreVertical;
      if (targetVertical !== verticalRef.current) {
        setVertical(targetVertical);
      }
      setActiveShowcaseCaseId(null);
      setActiveReferenceModelId(null);
      setTerrainStyle(bundle.terrainStyle);
      setAtmospherePreset(bundle.atmospherePreset);
      setActiveRouteFlows(bundle.routeFlows);
      setLastMeasuredDistanceM(null);
      commitSnapshotWithHistory(bundle.snapshot, targetVertical);
      setSelectedElementId(bundle.snapshot.elements[1]?.id ?? bundle.snapshot.elements[0]?.id ?? null);
      if (studioLens === '3d') {
        setScene3dError(null);
        setScene3dActive(true);
      }
      setSyncFeedback(
        `Setor "${bundle.sectorEntry.labelPtBr}" carregado no Estúdio 3D (${bundle.snapshot.elements.length} elementos e ${bundle.routeFlows.length} fluxos).`,
      );
    } catch (err) {
      setSyncFeedback(
        err instanceof Error ? err.message : 'Não foi possível carregar o modelo do setor selecionado.',
      );
    }
  }

  async function ensureWebMcpModule(): Promise<WebMcpAdapterModule> {
    if (webMcpModRef.current !== null) return webMcpModRef.current;
    const mod = await import('../agent/webMcpAdapter.ts');
    webMcpModRef.current = mod;
    return mod;
  }

  async function handleApproveHitlProposal(
    proposalId: string,
    reviewNote?: string,
  ): Promise<void> {
    const target = hitlProposals.find((p) => p.proposalId === proposalId);
    if (!target || target.status !== 'pending') return;
    const mod = await ensureWebMcpModule();
    const reviewed = mod.reviewHitlProposal(target, 'approved', {
      ...(reviewNote !== undefined ? { reviewNote } : {}),
    });
    setHitlProposals((prev) =>
      prev.map((item) => (item.proposalId === proposalId ? reviewed : item)),
    );
    if (reviewed.toolName === 'ecbyts_propose_workspace_switch') {
      const ws = typeof reviewed.payload['workspace'] === 'string' ? reviewed.payload['workspace'] : undefined;
      const tab = typeof reviewed.payload['tab'] === 'string' ? reviewed.payload['tab'] : undefined;
      if (tab || ws) {
        const resolved = resolveRouteTarget(tab ?? ws ?? null);
        setActiveWorkspace(resolved.workspace);
        setActiveTab(resolved.tab);
      }
      setSyncFeedback(`Proposta "${reviewed.title}" aprovada.`);
      return;
    }
    const nextSnap = mod.applyApprovedHitlProposal(snapshot, reviewed);
    if (nextSnap !== snapshot) {
      setSnapshot(nextSnap);
      persistLocalSnapshot(vertical, nextSnap);
    }
    setSyncFeedback(`Alteração aprovada por revisão humana: ${reviewed.title}.`);
  }

  async function handleRejectHitlProposal(
    proposalId: string,
    reviewNote?: string,
  ): Promise<void> {
    const target = hitlProposals.find((p) => p.proposalId === proposalId);
    if (!target || target.status !== 'pending') return;
    const mod = await ensureWebMcpModule();
    const reviewed = mod.reviewHitlProposal(target, 'rejected', {
      ...(reviewNote !== undefined ? { reviewNote } : {}),
    });
    setHitlProposals((prev) =>
      prev.map((item) => (item.proposalId === proposalId ? reviewed : item)),
    );
    setSyncFeedback(`Proposta rejeitada sem alterar o Gêmeo Digital: ${reviewed.title}.`);
  }

  async function handleSimulateHitlProposal(): Promise<void> {
    const mod = await ensureWebMcpModule();
    const sample = mod.createSampleHitlProposal(snapshot, {
      referenceIso: '2026-11-23T12:00:00Z',
    });
    setHitlProposals((prev) => [sample, ...prev]);
  }

  async function handleApplyCausalWells(
    wells: readonly RecommendedWellAction[],
  ): Promise<void> {
    if (wells.length === 0) return;
    setCausalLoopApplying(true);
    try {
      const mod = await import('../domain/causalConfidenceLoop.ts');
      const nextSnapshot = mod.applyRecommendedWellsToSnapshot(snapshot, wells);
      setSnapshot(nextSnapshot);
      const lastAdded = nextSnapshot.elements[nextSnapshot.elements.length - 1];
      if (lastAdded) {
        setSelectedElementId(lastAdded.id);
      }
      persistLocalSnapshot(vertical, nextSnapshot);
      setSyncFeedback(
        `${wells.length} ${wells.length === 1 ? 'poço ótimo adicionado' : 'poços ótimos adicionados'} ao Gêmeo 3D · Sombra Lógica e incerteza recalculadas.`,
      );
    } finally {
      setCausalLoopApplying(false);
    }
  }

  async function handleAddObservation(ev: Event): Promise<void> {
    ev.preventDefault();
    const lp = await import('./localPersistenceClient.ts');
    const out = await lp.buildInspectorObservationSubmission({
      snapshot: snapshotRef.current,
      targetEl: selectedElementId ?? snapshot.elements[0]?.id,
      sampleConc,
      sampleBelowLq,
      sampleSubstance,
      customParamName,
      sampleMatrix,
      sampleCampaign,
      customParamUnit,
      sampleUnit,
      customParamLimit,
      uniqueSubstances,
      locale,
    });
    if (!out.ok) {
      setInspectorFeedback(out.feedback);
      return;
    }
    commitSnapshotWithHistory(out.nextSnapshot, vertical);
    setInspectorFeedback(out.feedback);
    setSyncFeedback(out.feedback);
    if (out.clearCustom) {
      setCustomParamName('');
      setCustomParamLimit('');
    }
  }

  async function handleAddCustomAttribute(ev: Event): Promise<void> {
    ev.preventDefault();
    const lp = await import('./localPersistenceClient.ts');
    const out = await lp.buildCustomAttributeSubmission({
      snapshot: snapshotRef.current,
      targetEl: selectedElementId ?? snapshot.elements[0]?.id,
      rawKey: customAttrKey,
      rawVal: customAttrValue,
    });
    if (!out.ok) {
      setInspectorFeedback(out.feedback);
      return;
    }
    commitSnapshotWithHistory(out.nextSnapshot, vertical);
    setCustomAttrKey('');
    setCustomAttrValue('');
    setInspectorFeedback(out.feedback);
    setSyncFeedback(out.feedback);
  }

  function handleExportJson(): void {
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${snapshot.projectId}.ecbt-zero.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleAddGhgEntry(entry: GhgActivityInput): void {
    setSnapshot((prev) => {
      const next: TwinProjectSnapshot = {
        ...prev,
        updatedAtIso: new Date().toISOString(),
        ghgInputs: [...prev.ghgInputs, entry],
      };
      persistLocalSnapshot(vertical, next);
      return next;
    });
  }

  const selectedElement = snapshot.elements.find((e) => e.id === selectedElementId) ?? snapshot.elements[0];
  const uniqueSubstances = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of NORMATIVE_CRITERIA) {
      if (!map.has(c.substanceKey)) map.set(c.substanceKey, c.substanceName);
    }
    return [...map.entries()];
  }, []);

  const openCampaignSuggestions = useMemo(() => {
    const set = new Set<string>(['C1-2026', 'C2-2026', 'C3-2026', 'Pós-Remediação', 'Baseline']);
    for (const obs of snapshot.observations) {
      const code = obs.campaignCode.trim();
      if (code.length > 0) set.add(code);
    }
    return [...set];
  }, [snapshot.observations]);

  const usePtBrPlainLabels = layMode && locale === 'pt-BR';

  const currentWorkspaceDef = WORKSPACE_BY_ID[activeWorkspace];
  const stateHashShort = envelopeV2?.digests['sha-256'].slice(0, 16) ?? 'initializing';
  const isMessengerFullscreen = messengerMode && activeTab === 'studio';
  const lazyViewFallback = (
    <main class="view-container">
      <section class="panel-card">
        <p class="panel-subtitle">Carregando…</p>
      </section>
    </main>
  );

  const agentStateJson = useMemo(() => {
    const byFamily: Record<string, number> = {};
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    const elementLabelById = new Map<string, string>();

    for (const el of snapshot.elements) {
      elementLabelById.set(el.id, el.label);
      byFamily[el.family] = (byFamily[el.family] ?? 0) + 1;
      const hw = Math.max(0, el.dimensions.width) / 2;
      const hd = Math.max(0, el.dimensions.depth) / 2;
      if (el.position.x - hw < minX) minX = el.position.x - hw;
      if (el.position.x + hw > maxX) maxX = el.position.x + hw;
      if (el.position.y - hd < minY) minY = el.position.y - hd;
      if (el.position.y + hd > maxY) maxY = el.position.y + hd;
    }

    const boundsMeters =
      snapshot.elements.length === 0
        ? { minX: 0, maxX: 0, minY: 0, maxY: 0 }
        : {
            minX: Math.round(minX * 1000) / 1000,
            maxX: Math.round(maxX * 1000) / 1000,
            minY: Math.round(minY * 1000) / 1000,
            maxY: Math.round(maxY * 1000) / 1000,
          };

    const exceededElements = verdicts
      .filter((v) => v.status === 'exceeded_vi')
      .map((v) => ({
        id: v.elementId,
        label: elementLabelById.get(v.elementId) ?? v.elementId,
        substance: v.substanceKey,
        ratioToVi: Math.round(v.ratioToVi * 10000) / 10000,
      }))
      .sort((a, b) => b.ratioToVi - a.ratioToVi);

    return JSON.stringify({
      schema: 'ecbyts.agent-state/1.0.0',
      ready: true,
      locale,
      localeReady,
      dir: isRtlLocale(locale) ? 'rtl' : 'ltr',
      theme,
      vertical,
      activeWorkspace,
      activeTab,
      saveStatus,
      projectId: snapshot.projectId,
      observationsCount: snapshot.observations.length,
      crsEpsg: snapshot.crsEpsg,
      stateHash: envelopeV2?.digests['sha-256'] ?? null,
      ecbtNetValueBrl: displayedValue?.net ?? null,
      eisScore5: Number(scores.eisScore5.toFixed(2)),
      exceedanceCount: scores.exceedanceCount,
      logicalShadowCells: invariantsReport.logicalShadowCells,
      activeTourId: tourSession?.tourId ?? null,
      webMcpRegistered,
      pendingHitlCount,
      sceneSummary: {
        totalElements: snapshot.elements.length,
        byFamily,
        exceededElements,
        boundsMeters,
      },
      discovery: {
        llmsTxt: '/llms.txt',
        agentCard: '/.well-known/agent-card.json',
        ecbtV2Schema: '/.well-known/ecbt-v2.schema.json',
        sitemapXml: '/sitemap.xml',
        agentReadiness: '/api/health/agent-readiness',
        mcp: '/api/mcp',
      },
    }).replace(/</g, '\\u003c');
  }, [
    locale,
    localeReady,
    theme,
    vertical,
    activeWorkspace,
    activeTab,
    saveStatus,
    snapshot,
    verdicts,
    envelopeV2,
    displayedValue,
    scores.eisScore5,
    scores.exceedanceCount,
    invariantsReport.logicalShadowCells,
    tourSession?.tourId,
    webMcpRegistered,
    pendingHitlCount,
  ]);

  const sectorOptionNodes = OPEN_SECTOR_OPTGROUPS.map((group) => (
    <optgroup key={group.id} label={group.labelPtBr}>
      {group.items.map((item) => (
        <option key={item.id} value={item.id}>
          {item.i18nKey ? t(locale, item.i18nKey) : item.labelPtBr}
        </option>
      ))}
    </optgroup>
  ));

  return (
    <div
      class="app-shell"
      data-ecbyts-app="ecbyts-zero"
      data-ecbyts-ready="true"
      data-ecbyts-locale={locale}
      data-ecbyts-locale-ready={localeReady ? 'true' : 'loading'}
      data-ecbyts-theme={theme}
      data-ecbyts-lay-mode={layMode ? 'true' : 'false'}
      data-ecbyts-vertical={vertical}
      data-ecbyts-sector={selectedSectorId}
      data-ecbyts-workspace={activeWorkspace}
      data-ecbyts-tab={activeTab}
      data-messenger-fullscreen={isMessengerFullscreen ? 'true' : 'false'}
      data-ecbyts-ecbt-net-brl={displayedValue?.net}
      data-ecbyts-eis-score5={scores.eisScore5.toFixed(2)}
      data-ecbyts-state-hash={stateHashShort}
      onContextMenu={(ev) => {
        if (ev.defaultPrevented || hasNativeContextOverride(ev)) return;
        ev.preventDefault();
        setActiveContextMenu({
          x: ev.clientX,
          y: ev.clientY,
          targetKind: 'module_surface',
          targetLabel: 'ecbyts · Ações da Tela',
        });
      }}
    >
      {!isMessengerFullscreen && (openKeyTabs.length > 1 || studioLens === 'dual_ecbt') && (
        <div
          class="ecbt-key-tabstrip"
          role="tablist"
          aria-label="Abas de projetos abertos lado a lado"
          data-ecbyts-key-tabstrip="true"
        >
          <div class="ecbt-key-tabs-scroll">
            {openKeyTabs.map((keyTab, idx) => {
              const isActive = keyTab.tabId === activeKeyTabId;
              return (
                <div
                  key={keyTab.tabId}
                  class="ecbt-key-tab"
                  data-active={isActive ? 'true' : 'false'}
                  data-ecbyts-key-tab={keyTab.tabId}
                  onContextMenu={(ev) => {
                    if (hasNativeContextOverride(ev)) return;
                    ev.preventDefault();
                    ev.stopPropagation();
                    setActiveContextMenu({
                      x: ev.clientX,
                      y: ev.clientY,
                      targetKind: 'key_tab',
                      targetId: keyTab.tabId,
                      targetLabel: keyTab.label,
                      canCloseTab: openKeyTabs.length > 1,
                    });
                  }}
                >
                  <button
                    type="button"
                    role="tab"
                    class="ecbt-key-tab-btn"
                    aria-selected={isActive}
                    title={`${keyTab.label} (botão direito para ações da aba)`}
                    onClick={() => handleSelectKeyTab(keyTab.tabId)}
                  >
                    <span class="ecbt-key-tab-index">P{idx + 1}</span>
                    <span class="ecbt-key-tab-label">{keyTab.label}</span>
                  </button>
                  {openKeyTabs.length > 1 && (
                    <button
                      type="button"
                      class="ecbt-key-tab-close"
                      aria-label={`Fechar ${keyTab.label}`}
                      onClick={() => handleCloseKeyTab(keyTab.tabId)}
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              class="ecbt-key-tab-add"
              data-ecbyts-action="add-key-tab"
              title="Abrir nova aba de projeto neste mesmo espaço (Alt+N)"
              onClick={handleAddNewKeyTab}
            >
              + Nova Aba
            </button>
          </div>
          <button
            type="button"
            class={studioLens === 'dual_ecbt' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
            data-ecbyts-action="tabstrip-open-dual"
            aria-pressed={studioLens === 'dual_ecbt'}
            onClick={() => {
              if (studioLens === 'dual_ecbt') {
                setStudioLens('3d');
              } else {
                handleOpenSideBySideFromTabStrip();
              }
            }}
          >
            {studioLens === 'dual_ecbt' ? '◫ Comparação: ON' : '◫ Comparar 2 Projetos'}
          </button>
        </div>
      )}

      {!isMessengerFullscreen && (
        <>
      <header class="topbar topbar-compact">
        <div class="brand-block" title={`${t(locale, 'app.subtitle').replace(/\s*[\u2014\u2013]\s*/g, ' · ')} · EPSG:${snapshot.crsEpsg}`}>
          <div class="brand-title-row">
            <EcbytsBrandMark size={24} idPrefix="app-topbar-drop" />
            <h1 class="brand-title" style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.025em' }}>
              {locale === 'pt-BR'
                ? 'ecbyts · Modelagem Ambiental 3D'
                : t(locale, 'app.title').replace(/\s*[\u2014\u2013]\s*/g, ' · ')}
            </h1>
          </div>
        </div>

        <div class="topbar-controls">
          <select
            class="select-input"
            data-ecbyts-control="open-sector-select"
            aria-label="Setor / Modelo"
            title="Escolher tipo de projeto ou modelo de exemplo"
            value={selectedSectorId}
            onChange={(e) => void handleSelectOpenSector(e.currentTarget.value)}
            style={{ maxWidth: 'min(100%, 200px)', padding: '0.24rem 0.45rem', fontSize: '0.76rem' }}
          >
            {sectorOptionNodes}
          </select>

          <select
            class="select-input"
            aria-label="Idioma (16)"
            title="Escolher idioma da tela (16 opções)"
            value={locale}
            onChange={(e) => handleSelectLocale(e.currentTarget.value as SupportedLocale)}
            style={{ maxWidth: '118px', padding: '0.24rem 0.38rem', fontSize: '0.76rem' }}
          >
            {SUPPORTED_LOCALES.map((loc) => (
              <option key={loc} value={loc}>
                {LOCALE_LABELS[loc]}
              </option>
            ))}
          </select>

          <button
            type="button"
            class="btn btn-sm"
            data-ecbyts-action="cycle-theme"
            title="Alternar tema de cores (Escuro / Claro / Alto Contraste)"
            onClick={cycleTheme}
          >
            {tx(theme === 'dark' ? 'Tema: Claro' : theme === 'light' ? 'Tema: Alto Contraste' : 'Tema: Escuro')}
          </button>

          <button
            type="button"
            class={messengerMode && activeTab === 'studio' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
            data-ecbyts-action="toggle-messenger-mode"
            aria-pressed={messengerMode && activeTab === 'studio'}
            title="Alternar entre Mensageiro Web e Estúdio Clássico completo"
            onClick={() => {
              if (messengerMode && activeTab === 'studio') {
                setMessengerMode(false);
              } else {
                setMessengerMode(true);
                navigateToTab('studio');
              }
            }}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
              style={{ marginInlineEnd: '0.3rem', verticalAlign: 'text-bottom' }}
            >
              <path d="M4 4h16v12H8l-4 4V4z" />
              <line x1="8" y1="8" x2="16" y2="8" />
              <line x1="8" y1="12" x2="13" y2="12" />
            </svg>
            <span>
              {tx(
                messengerMode && activeTab === 'studio'
                  ? 'Mensageiro · Estúdio Clássico'
                  : 'Mensageiro',
              )}
            </span>
          </button>

          <button
            type="button"
            class="btn btn-sm"
            data-ecbyts-action="open-help-modal"
            aria-keyshortcuts="?"
            title="Entender qualquer termo desta tela em português simples e ver atalhos (?)"
            onClick={() => openHelpDialog('screen')}
          >
            {tx('? Ajuda')}
          </button>

          <button
            type="button"
            class="btn btn-sm"
            data-ecbyts-action="open-command-palette"
            aria-keyshortcuts="Control+K Meta+K"
            aria-expanded={commandPaletteOpen}
            title="Buscar qualquer ferramenta ou modelo (Ctrl+K)"
            onClick={() => setCommandPaletteOpen(true)}
          >
            {tx('Buscar (Ctrl+K)')}
          </button>

          {pendingHitlCount > 0 && (
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="toggle-hitl-drawer"
              aria-expanded={hitlDrawerOpen}
              onClick={() => setHitlDrawerOpen((prev) => !prev)}
            >
              <span>IA</span>
              <span
                class="hitl-pill-badge"
                data-empty="false"
                data-ecbyts-hitl-badge={String(pendingHitlCount)}
              >
                {pendingHitlCount}
              </span>
            </button>
          )}

          <span
            class="status-badge"
            data-ecbyts-save-status={saveStatus}
            data-status={
              saveStatus === 'saved_cloud' || saveStatus === 'saved_local'
                ? 'compliant'
                : 'alert_vp'
            }
          >
            {tx(
              saveStatus === 'saved_cloud'
                ? 'Nuvem'
                : saveStatus === 'saved_local'
                  ? 'Salvo local'
                  : saveStatus === 'saving'
                    ? 'Salvando…'
                    : 'Demo',
            )}
          </span>

          <button
            type="button"
            class="btn btn-sm"
            data-ecbyts-action="open-seal-topbar"
            title="Emitir autodeclaração ambiental verificável ISO 14021 com QR Code"
            onClick={() => {
              setActiveWorkspace(TAB_TO_WORKSPACE['seal']);
              setActiveTab('seal');
            }}
          >
            {tx('Selo')}
          </button>

          <button
            type="button"
            class="btn btn-sm btn-primary"
            data-ecbyts-action="open-auth-login-topbar"
            onClick={() => setAuthModalOpen(true)}
          >
            {authUserEmail ? `Conta · ${authUserEmail.split('@')[0]}` : tx('Entrar / Criar Conta')}
          </button>

          <details
            ref={headerMoreRef}
            class="header-more-menu"
            data-ecbyts-menu="header-more"
            style={{ position: 'relative' }}
          >
            <summary
              class="btn btn-sm ecbt-summary-btn"
              aria-label="Mais ações do aplicativo"
            >
              {tx('Mais ▾')}
            </summary>
            <menu class="topbar-more-menu">
              <button
                type="button"
                class="btn btn-sm btn-primary"
                data-ecbyts-action="open-auth-login"
                onClick={() => {
                  closeHeaderMoreMenu();
                  setAuthModalOpen(true);
                }}
              >
                {authUserEmail ? `Conta: ${authUserEmail}` : 'Entrar / Criar Conta'}
              </button>
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="menu-add-key-tab"
                onClick={() => {
                  closeHeaderMoreMenu();
                  handleAddNewKeyTab();
                }}
              >
                + Nova Aba de Projeto (Alt+N)
              </button>
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="menu-open-dual-compare"
                onClick={() => {
                  closeHeaderMoreMenu();
                  handleOpenSideBySideFromTabStrip();
                }}
              >
                Comparar 2 Projetos Lado a Lado
              </button>
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="open-guided-tour"
                aria-expanded={tourSession !== null}
                onClick={() => void handleToggleGuidedTour()}
              >
                {tourLoading ? '…' : t(locale, 'nav.guidedTour')}
              </button>
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="menu-toggle-lay-mode"
                onClick={() => {
                  closeHeaderMoreMenu();
                  setLayMode((v) => !v);
                }}
              >
                {layMode ? 'Modo Técnico (com siglas das normas)' : 'Modo Simples (português claro)'}
              </button>
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="open-notifications-trash"
                onClick={() => {
                  closeHeaderMoreMenu();
                  setNotificationsDrawerOpen(true);
                }}
              >
                Notificações, Novidades &amp; Lixeira
              </button>
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="menu-export-cross-section"
                onClick={() => {
                  closeHeaderMoreMenu();
                  void handleExportCrossSectionSvg();
                }}
              >
                Exportar Perfil Geológico (SVG)
              </button>
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="menu-toggle-z-exag"
                onClick={() => {
                  closeHeaderMoreMenu();
                  applyGlobalVerticalExaggeration(nextGlobalVerticalPreset(verticalExaggeration3d));
                }}
              >
                Altura do Relevo 3D: {verticalExaggeration3d}x
              </button>
              <a
                class="btn btn-sm"
                href="https://github.com/calvinsiost/ecbyts_open"
                target="_blank"
                rel="noopener noreferrer"
                data-ecbyts-more-item="agpl-source"
                onClick={closeHeaderMoreMenu}
              >
                Código-fonte (AGPL-3.0 §13)
              </a>
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-more-item="legal-privacy-lgpd"
                onClick={() => {
                  closeHeaderMoreMenu();
                  navigateToTab('accountCommunity');
                }}
              >
                Privacidade, Cookies e LGPD
              </button>
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="menu-camera-plan"
                onClick={() => {
                  closeHeaderMoreMenu();
                  viewportHandleRef.current?.applyCameraPreset?.('plan_top');
                }}
              >
                Vista 3D Planta (Topo)
              </button>
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="menu-open-shortcuts"
                onClick={() => {
                  closeHeaderMoreMenu();
                  openHelpDialog('shortcuts');
                }}
              >
                Atalhos de Teclado (?)
              </button>
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="sync-cloud"
                disabled={saveStatus === 'saving'}
                onClick={() => {
                  closeHeaderMoreMenu();
                  void handleSyncToCloud();
                }}
              >
                Sincronizar nuvem
              </button>
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="reset-local-project"
                onClick={() => {
                  closeHeaderMoreMenu();
                  void handleResetLocalProject();
                }}
              >
                Restaurar exemplo
              </button>
              {activeReferenceModelId && (
                <button type="button" class="btn btn-sm" data-ecbyts-action="open-original-copy" onClick={() => {
                  const query = new URLSearchParams({model:activeReferenceModelId, tab:activeTab, lang:locale, catalogCopy:crypto.randomUUID()});
                  globalThis.open?.('/app?'+query, '_blank', 'noopener,noreferrer');
                }}>Abrir cópia do original</button>
              )}
              <a
                class="btn btn-sm"
                data-ecbyts-link="site-docs"
                href="/landing"
                target="_blank"
                rel="noopener noreferrer"
                style={{ textDecoration: 'none' }}
                onClick={closeHeaderMoreMenu}
              >
                Site &amp; Docs
              </a>
              <a
                class="btn btn-sm"
                data-ecbyts-link="public-library"
                href="/library"
                target="_blank"
                rel="noopener noreferrer"
                style={{ textDecoration: 'none' }}
                onClick={closeHeaderMoreMenu}
              >
                Biblioteca (/library)
              </a>
              <a
                class="btn btn-sm"
                data-ecbyts-link="public-marketplace"
                href="/marketplace"
                target="_blank"
                rel="noopener noreferrer"
                style={{ textDecoration: 'none' }}
                onClick={closeHeaderMoreMenu}
              >
                Marketplace
              </a>
              <a
                class="btn btn-sm"
                data-ecbyts-link="public-prize"
                href="/prize"
                target="_blank"
                rel="noopener noreferrer"
                style={{ textDecoration: 'none' }}
                onClick={closeHeaderMoreMenu}
              >
                Prêmios (80/15/5)
              </a>
            </menu>
          </details>
        </div>
      </header>

      {syncFeedback && (
        <div
          key="sync-feedback-banner"
          class={saveStatus === 'saved_cloud' ? 'alert-banner alert-banner-ok' : 'alert-banner alert-banner-warn'}
          role="status"
          aria-live="polite"
          style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem' }}
        >
          <span>{tx(syncFeedback)}</span>
        </div>
      )}

      <section
        class="kpi-grid"
        data-density="compact"
        aria-label="Indicadores do Gêmeo Digital"
      >
        <article
          class="kpi-card ecbt-compact-kpi"
          data-ecbyts-kpi="ecbt-net-brl"
          data-tone={displayedValue ? (displayedValue.net >= 0 ? 'compliant' : 'exceeded_vi') : undefined}
          title="Estimativa de ativos e passivos do projeto selecionado"
          onContextMenu={(ev) =>
            openKpiContextMenu(ev, 'ecbt-net-brl')
          }
        >
          <span class="kpi-label">{locale === 'pt-BR' ? 'Saldo ambiental estimado' : t(locale, 'kpi.ecbt')}</span>
          <strong class="kpi-value">
            {netLabel}
          </strong>
        </article>
        <article
          class="kpi-card ecbt-compact-kpi"
          data-ecbyts-kpi="eis-score5"
          data-tone={scores.eisAxes.vetoTriggered ? 'exceeded_vi' : scores.eisScore5 >= 3.5 ? 'compliant' : 'alert_vp'}
          title={
            scores.eisAxes.vetoTriggered
              ? 'Integridade técnica (6 eixos) bloqueada por falta de transparência ou rastreabilidade · botão direito para detalhes'
              : `Integridade técnica (6 eixos), de 0 a 5 · Índice ${scores.ecbtIndex}/1000 · botão direito para detalhes`
          }
          onContextMenu={(ev) =>
            openKpiContextMenu(ev, 'eis-score5')
          }
        >
          <span class="kpi-label">{t(locale, 'kpi.eis')}</span>
          <strong class="kpi-value">{locale === 'pt-BR' ? scores.eisScore5.toFixed(2).replace('.', ',') : scores.eisScore5.toFixed(2)} / 5</strong>
        </article>
        <article
          class="kpi-card ecbt-compact-kpi"
          data-tone={scores.exceedanceCount > 0 ? 'exceeded_vi' : 'compliant'}
          title={`Pontos acima do limite legal · ${scores.alertCount} em atenção · ${scores.compliantCount} normais`}
          onContextMenu={(ev) =>
            openKpiContextMenu(ev, 'exceedances')
          }
        >
          <span class="kpi-label">{usePtBrPlainLabels ? 'Alertas Críticos' : intlAlerts ? `${t(locale, 'kpi.exceedances')} (${intlAlerts.cartridgeShort})` : t(locale, 'kpi.exceedances')}</span>
          <strong class="kpi-value">{intlAlerts ? intlAlerts.exceedanceCount : scores.exceedanceCount}</strong>
        </article>
        <article
          class="kpi-card ecbt-compact-kpi"
          data-tone={licenseHealth.licenseThreatened ? 'exceeded_vi' : 'compliant'}
          title={`Obrigações ambientais cumpridas · ${licenseHealth.expiredCount} vencidas de ${licenseHealth.totalConditions}`}
          onContextMenu={(ev) =>
            openKpiContextMenu(ev, 'gut-progress')
          }
        >
          <span class="kpi-label">{usePtBrPlainLabels ? 'Licenças em Dia' : t(locale, 'kpi.gutProgress')}</span>
          <strong class="kpi-value">{licenseHealth.gutWeightedCompletionPct.toFixed(0)}%</strong>
        </article>
        <article
          class="kpi-card kpi-card-interactive ecbt-compact-kpi"
          data-ecbyts-kpi="remediation-shadow"
          data-tone={scores.estimatedRemediationBrl > 0 ? 'alert_vp' : 'compliant'}
          role="button"
          tabIndex={0}
          title={`Locais sem amostra próxima (${invariantsReport.logicalShadowCells}/25 áreas) · clique para ver como resolver`}
          onClick={() => setCausalLoopOpen((prev) => !prev)}
          onContextMenu={(ev) =>
            openKpiContextMenu(ev, 'remediation-shadow')
          }
          onKeyDown={(ev) => {
            if (ev.key === 'Enter' || ev.key === ' ') {
              ev.preventDefault();
              setCausalLoopOpen((prev) => !prev);
            }
          }}
        >
          <span class="kpi-label">
            {tx(`Áreas sem Medição ${invariantsReport.logicalShadowCells}/25`)}
          </span>
          <strong class="kpi-value">
            {money(scores.estimatedRemediationBrl)}
          </strong>
        </article>
      </section>

      <nav class="nav-tabs" role="tablist" aria-label="Áreas de trabalho">
        {WORKSPACE_DEFS.map((ws, idx) => {
          const wsLabel = locale === 'pt-BR' ? ws.plainLabelPtBr : t(locale, ws.labelKey);
          return (
            <button
              key={ws.id}
              type="button"
              role="tab"
              class="nav-tab"
              data-workspace-id={ws.id}
              data-tab-id={ws.defaultTab}
              aria-selected={activeWorkspace === ws.id}
              aria-keyshortcuts={`Alt+${idx + 1}`}
              title={`${wsLabel} (Alt+${idx + 1})`}
              onClick={() => selectWorkspace(ws.id)}
            >
              {wsLabel}
            </button>
          );
        })}
      </nav>

      {currentWorkspaceDef.subTabs.length > 0 && (
        <nav
          class="workspace-subtabs"
          role="tablist"
          aria-label={`Ferramentas de ${t(locale, currentWorkspaceDef.labelKey)}`}
          data-ecbyts-subtabs={activeWorkspace}
        >
          {currentWorkspaceDef.subTabs.map((sub) => (
            <button
              key={sub.id}
              type="button"
              role="tab"
              class="workspace-subtab"
              data-subtab-id={sub.id}
              aria-selected={activeTab === sub.id}
              onClick={() => navigateToTab(sub.id)}
            >
              {sub.label}
            </button>
          ))}
        </nav>
      )}
        </>
      )}

      {tourSession && (
        LazyTourOverlay ? (
          <LazyTourOverlay
            session={tourSession}
            tourCatalog={tourCatalog}
            tourTitle={t(locale, 'nav.guidedTour')}
            onSelectTour={handleSelectTour}
            onStep={handleStepTour}
            onClose={() => setTourSession(null)}
          />
        ) : (
          <aside
            class="tour-banner"
            role="region"
            aria-label={t(locale, 'nav.guidedTour')}
            data-ecbyts-tour-id={tourSession.tourId}
            data-ecbyts-tour-step={String(tourSession.currentStepIndex + 1)}
          >
            <div class="tour-banner-body">
              <span class="tour-banner-meta">
                {t(locale, 'nav.guidedTour')} · {tourSession.currentStepIndex + 1}/{tourSession.totalSteps}
              </span>
              <h2 class="tour-banner-title">{tourSession.activeStep.headlinePtBr}</h2>
              <p class="tour-banner-desc">{tourSession.activeStep.bodyPtBr}</p>
            </div>
            <div class="tour-banner-actions">
              <button
                type="button"
                class="btn btn-primary btn-sm"
                onClick={() => handleStepTour('next')}
              >
                {tourSession.currentStepIndex >= tourSession.totalSteps - 1 ? 'Concluir' : 'Próximo'}
              </button>
              <button
                type="button"
                class="btn btn-sm"
                onClick={() => setTourSession(null)}
              >
                Fechar
              </button>
            </div>
          </aside>
        )
      )}

      {authModalOpen && (
        LazyAuthLoginModal ? (
        <LazyAuthLoginModal
          open={authModalOpen}
          initialTab={authInitialTab}
          expressCheckoutSku={expressCheckoutSku}
          expressCheckoutPaymentMode={payModeRef.current ?? null}
          currentUserEmail={authUserEmail}
          activeSessions={authActiveSessions}
          onClose={() => {
            setAuthModalOpen(false);
            setExpressCheckoutSku(null);
            payModeRef.current = undefined;
          }}
          onSignOut={handleAuthSignOut}
          onAuthenticatedFromCallback={(cb) =>
            applyAuthenticatedSession(
              cb.token,
              cb.email,
              cb.session,
              cb.providerLabel,
              cb.legacyModelsImportedCount
                ? `Importamos ${cb.legacyModelsImportedCount} modelo(s) da sua conta anterior.`
                : undefined,
              cb.csrfToken,
            )
          }
          onContinueLocalFree={() => {
            setAuthModalOpen(false);
            setSyncFeedback('Modo local gratuito ativo.');
          }}
          {...(isLocalhostRuntime
            ? {
                onQuickLocalDemoLogin: async () => {
                  const r = await (await import('./localPersistenceClient.ts')).executeQuickLocalDemoLoginClient();
                  if (r.ok && r.token) {
                    applyAuthenticatedSession(r.token, r.email, r.session, 'Conta Local', r.feedbackMessage, r.csrfToken);
                    return { ok: true, autoSignedIn: true, message: r.returnMessage };
                  }
                  return { ok: false, message: r.returnMessage };
                },
              }
            : {})}
          onPasswordLogin={async (payload) => {
            const res = await (await import('./localPersistenceClient.ts')).executePasswordLoginClient(payload);
            if (res.ok && res.token) applyAuthenticatedSession(res.token, payload.email, res.session, 'Este navegador', undefined, res.csrfToken);
            return res;
          }}
          onRegisterAccount={async (payload) => {
            const reg = await (await import('./localPersistenceClient.ts')).executeAccountRegisterClient(payload);
            if (reg.ok && reg.autoSignedIn && reg.token) applyAuthenticatedSession(reg.token, payload.email, reg.session, 'Este navegador', reg.message, reg.csrfToken);
            return reg;
          }}
          onRevokeSession={async (sessionId) => {
            const target = authActiveSessions.find((s) => s.sessionId === sessionId);
            await (await import('./localPersistenceClient.ts')).revokeAuthSessionOnServer(sessionId, authToken);
            if (target?.isCurrent || authActiveSessions.length <= 1) return handleAuthSignOut();
            setAuthActiveSessions((prev) => prev.filter((s) => s.sessionId !== sessionId));
          }}
          onRevokeAllSessions={handleAuthSignOut}
        />
        ) : (
          <div class="help-modal-backdrop" role="dialog" aria-modal="true" aria-busy="true">
            <section class="panel-card">
              <p class="panel-subtitle">Abrindo acesso...</p>
            </section>
          </div>
        )
      )}

      {notificationsDrawerOpen && LazyNotificationsTrashDrawer && (
        <LazyNotificationsTrashDrawer
          open={notificationsDrawerOpen}
          notifications={notificationsList}
          whatsNewEntries={whatsNewList}
          trashItems={trashItemsList}
          onMarkNotificationRead={(id) => {
            void import('../domain/workspaceTabsTrashNotificationsEngine.ts').then((mod) => {
              const next = mod.markNotificationRead(notificationsList, id);
              setNotificationsList(next);
              mod.savePersistedNotifications(next);
            });
          }}
          onMarkAllNotificationsRead={() => {
            void import('../domain/workspaceTabsTrashNotificationsEngine.ts').then((mod) => {
              const next = mod.markAllNotificationsRead(notificationsList);
              setNotificationsList(next);
              mod.savePersistedNotifications(next);
            });
          }}
          onRestoreTrashItem={(undoId) => {
            void import('../domain/workspaceTabsTrashNotificationsEngine.ts').then((mod) => {
              const res = mod.restoreTrashItem(trashItemsList, undoId);
              if (res.restored && res.restored.entityKind === 'element' && res.restored.payload) {
                const el = res.restored.payload as TwinElement;
                const cur = snapshotRef.current;
                if (!cur.elements.some((x) => x.id === el.id)) {
                  commitSnapshotWithHistory(
                    { ...cur, updatedAtIso: new Date().toISOString(), elements: [...cur.elements, el] },
                    verticalRef.current,
                  );
                }
                setTrashItemsList(res.trash);
                mod.savePersistedTrash(res.trash);
                setSyncFeedback(`"${el.label}" restaurado da Lixeira com sucesso.`);
              }
            });
          }}
          onEmptyTrash={() => {
            void import('../domain/workspaceTabsTrashNotificationsEngine.ts').then((mod) => {
              setTrashItemsList([]);
              mod.savePersistedTrash([]);
            });
          }}
          onNavigateRoute={(route) => {
            setNotificationsDrawerOpen(false);
            if (route.startsWith('/')) {
              globalThis.open?.(route, '_blank', 'noopener,noreferrer');
            }
          }}
          onClose={() => setNotificationsDrawerOpen(false)}
        />
      )}

      {hitlDrawerOpen && (
        LazyHitlDrawer ? (
          <LazyHitlDrawer
            proposals={hitlProposals}
            onApprove={(id, note) => void handleApproveHitlProposal(id, note)}
            onReject={(id, note) => void handleRejectHitlProposal(id, note)}
            onSimulateProposal={() => void handleSimulateHitlProposal()}
            onClose={() => setHitlDrawerOpen(false)}
          />
        ) : (
          <section class="panel-card">
            <p class="panel-subtitle">Carregando painel de revisão humana de propostas IA (HITL)…</p>
          </section>
        )
      )}

      {causalLoopOpen && (
        LazyCausalLoopBar && causalLoopReport ? (
          <LazyCausalLoopBar
            report={causalLoopReport}
            onApplyWells={(wells) => void handleApplyCausalWells(wells)}
            onClose={() => setCausalLoopOpen(false)}
            isApplying={causalLoopApplying}
          />
        ) : (
          <section class="panel-card">
            <p class="panel-subtitle">Calculando plano de redução de Sombra Lógica e ganho no EIS…</p>
          </section>
        )
      )}

      {activeTab === 'solvers' && (
        LazySolversPanel ? (
          <LazySolversPanel
            snapshot={snapshot}
            scores={scores}
            logicalShadowCells={invariantsReport.logicalShadowCells}
          />
        ) : (
          lazyViewFallback
        )
      )}

      {activeTab === 'ingestionBi' && (
        LazyIngestionBiPanel ? (
          <LazyIngestionBiPanel
            snapshot={snapshot}
            scores={scores}
            logicalShadowCells={invariantsReport.logicalShadowCells}
            onApplySnapshot={handleApplyUploadedSnapshot}
          />
        ) : (
          lazyViewFallback
        )
      )}

      {activeTab === 'engineeringDeep' && (
        LazyExtendedEngPanel ? <LazyExtendedEngPanel snapshot={snapshot} /> : lazyViewFallback
      )}

      {activeTab === 'operatorCas' && (
        LazyOperatorExercisePanel ? <LazyOperatorExercisePanel /> : lazyViewFallback
      )}

      {activeTab === 'formalOpt' && (
        LazyFormalOptPanel ? (
          <LazyFormalOptPanel
            snapshot={snapshot}
            scores={scores}
            logicalShadowCells={invariantsReport.logicalShadowCells}
          />
        ) : (
          lazyViewFallback
        )
      )}

      {activeTab === 'studio' && messengerMode && (
        LazyMessengerShell ? (
          <LazyMessengerShell
            key={sealSession.scope}
            sealHistory={sealSession.history}
            snapshot={snapshot}
            scores={scores}
            verdicts={verdicts}
            licenseHealth={licenseHealth}
            invariantsChecks={invariantsReport.checks}
            logicalShadowCells={invariantsReport.logicalShadowCells}
            envelopeV2={envelopeV2}
            selectedElementId={selectedElementId}
            authToken={authToken}
            authUserEmail={authUserEmail}
            initialView={initialRoute.messengerView}
            initialChannelSlug={initialRoute.channelSlug}
            externalNotice={syncFeedback}
            onDismissExternalNotice={() => setSyncFeedback('')}
            locale={locale}
            theme={theme}
            saveStatus={saveStatus}
            scene3dActive={scene3dActive}
            onSelectElement={setSelectedElementId}
            onSelectActiveProjectSnapshot={(nextSnap) => {
              const v = VERTICAL_SET.has(nextSnap.vertical) ? nextSnap.vertical : verticalRef.current;
              if (v !== verticalRef.current) {
                setVertical(v);
              }
              setSelectedSectorId(mapVerticalToOpenSector(v));
              setSnapshot(nextSnap);
              setSelectedElementId(nextSnap.elements[1]?.id ?? nextSnap.elements[0]?.id ?? null);
            }}
            onCommitSnapshot={(nextSnap, msg) => {
              commitSnapshotWithHistory(nextSnap, verticalRef.current);
              if (msg) setSyncFeedback(msg);
            }}
            onApplyUploadedSnapshot={handleApplyUploadedSnapshot}
            onEnsure3dActive={() => {
              setScene3dError(null);
              setScene3dActive(true);
            }}
            onCycleTheme={cycleTheme}
            onSelectLocale={handleSelectLocale}
            onOpenAuthModal={(sku, pm) => openExpressCheckoutAuth(sku, undefined, pm)}
            onLocalWorkspaceSaved={() =>
              setSaveStatus((prev) => (prev === 'saved_cloud' ? 'saved_cloud' : 'saved_local'))
            }
            onOpenHelpModal={() => openHelpDialog('screen')}
            onResetLocalProject={() => void handleResetLocalProject()}
            onSyncCloud={() => void handleSyncToCloud()}
            canUndo={undoStack.length > 0}
            canRedo={redoStack.length > 0}
            onUndo={handleCadUndo}
            onRedo={handleCadRedo}
            onOpenCommandPalette={() => setCommandPaletteOpen(true)}
            verticalExaggeration3d={verticalExaggeration3d}
            onChangeVerticalExaggeration={applyGlobalVerticalExaggeration}
            onToggleVerticalExaggeration={() =>
              applyGlobalVerticalExaggeration(nextGlobalVerticalPreset(verticalExaggeration3d))
            }
            onAddFault={handleAddCadFault}
            onAddLens={handleAddCadLens}
            vertexEditActive={vertexEditActive}
            onToggleVertexEditActive={(next) =>
              setVertexEditActive((prev) => (next !== undefined ? next : !prev))
            }
            showLabels3d={showLabels3d}
            onToggleLabels3d={() => setShowLabels3d((v) => !v)}
            onApply3dCameraPreset={(preset) => {
              if (!scene3dActive) setScene3dActive(true);
              if (preset === 'SUBSOLO') {
                setSubsurfaceUi((prev) => ({ ...prev, visible: true, terrainOpacity: 0.34 }));
                const curr = viewportHandleRef.current?.getOrbitPose?.();
                viewportHandleRef.current?.setOrbitPose?.({
                  azimuth: curr?.azimuth ?? 0.72,
                  elevation: -0.42,
                  radius: curr?.radius ?? 76,
                  targetX: curr?.targetX ?? 0,
                  targetZ: curr?.targetZ ?? 0,
                  targetY: -8,
                });
              } else {
                setSubsurfaceUi((prev) => ({ ...prev, terrainOpacity: 1 }));
                const mapped =
                  preset === 'TOP'
                    ? 'plan_top'
                    : preset === 'FRONT'
                      ? 'front_south'
                      : 'isometric';
                viewportHandleRef.current?.applyCameraPreset?.(mapped);
              }
            }}
            onExitMessengerToClassicStudio={(targetTab) => {
              if (!targetTab || targetTab === 'studio') {
                setMessengerMode(false);
              } else {
                navigateToTab(resolveRouteTarget(targetTab).tab);
              }
            }}
            renderViewport3dSlot={() => (
              <>
                <div key="messenger-viewport-host" class="viewport-canvas-host" ref={setViewportHostEl} />
                {renderOutOfViewportBanner()}
              </>
            )}
          />
        ) : (
          <div class="messenger-web-shell" aria-busy="true">
            <nav class="messenger-left-rail" aria-hidden="true" />
            <aside class="messenger-col-groups">
              <div class="messenger-list-topbar">
                <span class="messenger-brand-lockup">
                  <EcbytsBrandMark size={26} idPrefix="boot-brand" decorative={true} />
                  <h1 class="brand-title messenger-brand-heading">ecbyts</h1>
                </span>
              </div>
            </aside>
            <div class="messenger-col-chat" />
          </div>
        )
      )}

      {activeTab === 'studio' && !messengerMode && (() => {
        const studioTopActions = (
          <div class="studio-toolbar-group" data-ecbyts-toolbar="studio-actions" style={{ gap: '0.3rem' }}>
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="toggle-expand-3d"
              aria-pressed={canvasExpanded}
              onClick={() => {
                setCanvasExpanded((prev) => {
                  const next = !prev;
                  setStudioLayoutMode(next ? 'foco' : 'trabalho');
                  return next;
                });
              }}
            >
              {tx(canvasExpanded ? 'Painéis' : 'Expandir 3D')}
            </button>

            <details
              data-ecbyts-disclosure="studio-project-actions"
              style={{ position: 'relative' }}
            >
              <summary
                class="btn btn-sm ecbt-summary-btn"
                aria-label="Ações de projeto, áreas sem amostra e simulado"
              >
                {tx('Projeto ▾')}
              </summary>
              <menu class="ecbt-popover-menu ecbt-popover-menu-wide">
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  data-ecbyts-action="new-blank-project"
                  aria-expanded={showNewProjectWizard}
                  onClick={() => setShowNewProjectWizard((prev) => !prev)}
                >
                  {tx('Novo projeto em branco')}
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="open-causal-loop"
                  aria-expanded={causalLoopOpen}
                  title="Sugerir novos pontos de amostragem para cobrir áreas sem amostra (Sombra Lógica)"
                  onClick={() => setCausalLoopOpen((prev) => !prev)}
                >
                  {tx(`Cobrir Áreas sem Amostra (${invariantsReport.logicalShadowCells}/25)`)}
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="open-operator-cas"
                  onClick={() => navigateToTab('operatorCas')}
                >
                  {tx('Simulado & Químicos (CAS)')}
                </button>
              </menu>
            </details>

            <details data-ecbyts-disclosure="file-intake" style={{ position: 'relative' }}>
              <summary
                class="btn btn-sm ecbt-summary-btn"
                aria-label="Importar planilha .xlsx, CSV ou projeto JSON"
              >
                {tx('Importar .xlsx / CSV / JSON ▾')}
              </summary>
              <div class="studio-intake-popover">
                {LazyRealFileIntakeBar ? (
                  <LazyRealFileIntakeBar
                    snapshot={snapshot}
                    onApplySnapshot={(next) => handleApplyUploadedSnapshot(next)}
                  />
                ) : null}
              </div>
            </details>
          </div>
        );

        const studioBody = (
          <>
            {studioLens === 'dual_ecbt' && (
              LazyDualEcbtPanel ? (
                <LazyDualEcbtPanel
                  activeSnapshot={snapshot}
                  activeTerrainStyle={terrainStyle}
                  activeAtmospherePreset={atmospherePreset}
                  openKeyTabs={openKeyTabs.map((kt) => ({
                    tabId: kt.tabId,
                    label: kt.label,
                    snapshot: kt.snapshot,
                    terrainStyle: kt.terrainStyle,
                    atmospherePreset: kt.atmospherePreset,
                  }))}
                  activeKeyTabId={activeKeyTabId}
                  solarHourBrt={solarHourBrt}
                  onExitCompare={() => setStudioLens('3d')}
                  onPromoteRightToStudio={(nextSnap, label) => {
                    commitSnapshotWithHistory(nextSnap, vertical);
                    setSelectedElementId(nextSnap.elements[0]?.id ?? null);
                    setStudioLens('3d');
                    setSyncFeedback(`Projeto B ("${label}") promovido para edição no Estúdio.`);
                  }}
                />
              ) : (
                <section class="panel-card">
                  <p class="panel-subtitle">Carregando comparador de dois projetos lado a lado…</p>
                </section>
              )
            )}

            {studioLens === '3d' && (
              <main
                class="studio-layout-dominant"
                data-canvas-expanded={canvasExpanded ? 'true' : 'false'}
              >
                {!canvasExpanded && (
                  <section class="panel-card">
                    <div class="panel-header">
                      <h2 class="panel-title">{t(locale, 'studio.elements')}</h2>
                      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <button type="button" class="btn btn-sm" onClick={() => void handleGenerateHighLodSeed()}>
                          {t(locale, 'studio.generateHighLod')}
                        </button>
                        <button type="button" class="btn btn-sm" onClick={handleExportJson}>
                          {t(locale, 'studio.exportJson')}
                        </button>
                      </div>
                    </div>
                    <ul class="element-list">
                      {snapshot.elements.map((el) => (
                        <li key={el.id}>
                          <button
                            type="button"
                            class="element-item-btn"
                            data-selected={el.id === selectedElement?.id}
                            onClick={() => setSelectedElementId(el.id)}
                          >
                            <span>{elLabel(el.label)}</span>
                            <span class="kpi-meta">{famLabel(el.family)}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <section
                  class="viewport-frame"
                  data-ecbyts-panel="viewport-3d"
                  onDragOver={(ev) => {
                    ev.preventDefault();
                    if (!viewportDraggingFile) setViewportDraggingFile(true);
                  }}
                  onDragLeave={(ev) => {
                    if (ev.currentTarget === ev.target) setViewportDraggingFile(false);
                  }}
                  onDrop={(ev) => void handleViewportDirectFileDrop(ev)}
                >
                  {viewportDraggingFile && (
                    <div class="viewport-drop-overlay" data-ecbyts-drop-overlay="3d">
                      <strong>Solte seu arquivo direto na cena 3D</strong>
                      <span>Aceita IFC, DXF, glTF/GLB, OBJ, GeoJSON, KML, LAS, SHP, CSV ou projeto .ecbt</span>
                    </div>
                  )}
                  {!scene3dActive ? (
                    <div class="viewport-placeholder">
                      <strong>{t(locale, 'studio.threeLazyTitle')}</strong>
                      <p>{t(locale, 'studio.threeLazyBody')}</p>
                      <ol class="viewport-micro-guide" aria-label="Como começar em 3 passos">
                        <li><strong>1.</strong> Abra e gire o mapa 3D com o mouse</li>
                        <li><strong>2.</strong> Clique num ponto para lançar medições livres</li>
                        <li><strong>3.</strong> Peça ajuda à IA grátis ou baixe o Relatório / Selo</li>
                      </ol>
                      <button
                        type="button"
                        class="btn btn-primary"
                        data-ecbyts-action="launch-3d"
                        onClick={() => {
                          setScene3dError(null);
                          setScene3dActive(true);
                        }}
                      >
                        {usePtBrPlainLabels ? 'Abrir Mapa 3D' : t(locale, 'studio.load3d')}
                      </button>
                    </div>
                  ) : scene3dError ? (
                    <div class="viewport-placeholder" role="alert">
                      <strong>Fallback 2D Ativo</strong>
                      <p>{scene3dError}</p>
                      <button
                        type="button"
                        class="btn btn-sm"
                        onClick={() => {
                          setScene3dError(null);
                          setScene3dActive(false);
                        }}
                      >
                        {t(locale, 'studio.load3d')}
                      </button>
                    </div>
                  ) : (
                    <>
                      <div key="viewport-canvas-host" class="viewport-canvas-host" ref={setViewportHostEl} />
                      {renderOutOfViewportBanner()}
                      {scene3dLoading && (
                        <div class="viewport-loading-overlay" role="status" aria-live="polite">
                          {t(locale, 'studio.threeLoading')}
                        </div>
                      )}
                      {!photoMode3d ? (
                        <>
                          <div class="viewport-hud">
                            <div class="viewport-hud-group">
                              <button
                                type="button"
                                class="btn btn-sm"
                                onClick={() => viewportHandleRef.current?.resetCamera()}
                              >
                                {tx('Centralizar Câmera')}
                              </button>
                              <button
                                type="button"
                                class="btn btn-sm"
                                onClick={() => setHighLodEnabled((v) => !v)}
                              >
                                {tx(highLodEnabled ? 'Detalhe: Alto' : 'Detalhe: Compacto')}
                              </button>
                              <button
                                type="button"
                                class="btn btn-sm"
                                title="Áreas do terreno sem medições próximas (Sombra Lógica) · clique para exibir/ocultar"
                                onClick={() => setShowShadowZone3d((v) => !v)}
                              >
                                {tx(showShadowZone3d ? 'Áreas sem amostra: ON' : 'Áreas sem amostra: OFF')}
                              </button>
                              <button
                                type="button"
                                class="btn btn-sm"
                                data-ecbyts-action="toggle-3d-labels"
                                aria-pressed={showLabels3d}
                                onClick={() => setShowLabels3d((v) => !v)}
                              >
                                {tx(showLabels3d ? 'Rótulos 3D: ON' : 'Rótulos 3D: OFF')}
                              </button>
                              <button
                                type="button"
                                class="btn btn-sm"
                                data-ecbyts-action="toggle-photo-mode"
                                aria-pressed={photoMode3d}
                                onClick={() => handleChangeStudioLayoutMode('apresentacao')}
                              >
                                {tx('Só a foto')}
                              </button>
                              <label
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.4rem',
                                  fontSize: '0.78rem',
                                  fontWeight: 600,
                                  padding: '0.28rem 0.62rem',
                                  borderRadius: '8px',
                                  background: 'rgba(11, 18, 24, 0.88)',
                                  color: '#eef6f8',
                                  border: '1px solid rgba(255, 255, 255, 0.2)',
                                }}
                              >
                                <span>{tx(`Sol ${Math.floor(solarHourBrt)}h`)}</span>
                                <input
                                  type="range"
                                  min="6"
                                  max="18"
                                  step="0.5"
                                  value={solarHourBrt}
                                  onInput={(e) => setSolarHourBrt(Number(e.currentTarget.value))}
                                  style={{ width: '72px' }}
                                />
                              </label>
                            </div>
                          </div>

                          {selectedElement && (
                            <div
                              class="viewport-cad-bar"
                              role="toolbar"
                              aria-label={`Ações rápidas para ${selectedElement.label}`}
                              data-ecbyts-toolbar="cad-selection-bar"
                            >
                              <span class="viewport-cad-bar-title">{selectedElement.label}</span>
                              {canvasExpanded && (
                                <button
                                  type="button"
                                  class="btn btn-primary btn-sm"
                                  data-ecbyts-action="open-inspector-from-focus"
                                  onClick={() => handleChangeStudioLayoutMode('trabalho')}
                                >
                                  Abrir Inspetor
                                </button>
                              )}
                              <button
                                type="button"
                                class={`btn btn-sm${cadToolMode === 'move_snap' ? ' btn-primary' : ''}`}
                                data-ecbyts-action="cad-bar-move"
                                onClick={() => setCadToolMode((m) => (m === 'move_snap' ? 'select' : 'move_snap'))}
                              >
                                Mover
                              </button>
                              <button
                                type="button"
                                class="btn btn-sm"
                                data-ecbyts-action="cad-bar-rotate"
                                onClick={handleRotateSelectedElement}
                              >
                                Girar
                              </button>
                              <button
                                type="button"
                                class="btn btn-sm"
                                data-ecbyts-action="cad-bar-scale-up"
                                title="Aumentar escala +15%"
                                onClick={() => handleScaleSelectedElement(1.15)}
                              >
                                Escala +
                              </button>
                              <button
                                type="button"
                                class="btn btn-sm"
                                data-ecbyts-action="cad-bar-scale-down"
                                title="Reduzir escala -15%"
                                onClick={() => handleScaleSelectedElement(0.85)}
                              >
                                −
                              </button>
                              <button
                                type="button"
                                class="btn btn-sm"
                                data-ecbyts-action="cad-bar-duplicate"
                                onClick={handleDuplicateSelectedElement}
                              >
                                Duplicar
                              </button>
                              <button
                                type="button"
                                class="btn btn-sm"
                                data-ecbyts-action="cad-bar-focus"
                                onClick={() => viewportHandleRef.current?.focusElement?.(selectedElement.id)}
                              >
                                Focar
                              </button>
                              <button
                                type="button"
                                class="btn btn-sm"
                                data-ecbyts-action="cad-bar-delete"
                                onClick={handleDeleteSelectedElement}
                              >
                                Excluir
                              </button>
                              <button
                                type="button"
                                class={`btn btn-sm${vertexEditActive ? ' btn-primary' : ''}`}
                                data-ecbyts-action="cad-bar-edit-vertices"
                                onClick={() => setVertexEditActive((v) => !v)}
                              >
                                Vértices / XYZ
                              </button>
                              <button
                                type="button"
                                class="btn btn-sm"
                                data-ecbyts-action="cad-bar-done"
                                onClick={() => {
                                  setCadToolMode('select');
                                  setVertexEditActive(false);
                                  setSelectedElementId(null);
                                }}
                              >
                                Concluir
                              </button>
                            </div>
                          )}

                          {showLegend3d && (
                            <div class="viewport-legend">
                              <span>{tx('● Verde: Conforme')}</span>
                              <span>{tx('● Âmbar: Atenção (> VP)')}</span>
                              <span>{tx('● Coral: Acima do Limite (> VI)')}</span>
                              <span title="Áreas sem amostra (Sombra Lógica): regiões longe de medições reais">
                                {tx('■ Cinza: Sem amostra')}
                              </span>
                            </div>
                          )}
                        </>
                      ) : (
                        <div class="viewport-photo-exit" data-ecbyts-panel="photo-mode-bar">
                          <button
                            type="button"
                            class="btn btn-primary btn-sm"
                            data-ecbyts-action="capture-clean-png"
                            onClick={handleCaptureCleanPhoto}
                          >
                            Baixar PNG limpo
                          </button>
                          <button
                            type="button"
                            class="btn btn-sm"
                            data-ecbyts-action="exit-photo-mode"
                            onClick={() => handleChangeStudioLayoutMode('trabalho')}
                          >
                            Sair de &ldquo;Só a foto&rdquo;
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </section>

                {!canvasExpanded && (
                  <section class="panel-card studio-inspector-col">
                    <div class="panel-header" style={{ marginBlockEnd: '0.45rem' }}>
                      <h2 class="panel-title">
                        {selectedElement && usePtBrPlainLabels
                          ? `Ponto selecionado: ${selectedElement.label}`
                          : t(locale, 'studio.inspector')}
                      </h2>
                    </div>
                    {selectedElement && (
                      <>
                        <dl class="kv-list">
                          <div class="kv-item">
                            <dt class="kv-term">{tx('Tipo do Ponto')}</dt>
                            <dd class="kv-detail">
                              {famLabel(selectedElement.family)} ·{' '}
                              {tx(selectedElement.partitionId.replace(/^part-(?:[a-z0-9]+-)?/i, ''))}
                            </dd>
                          </div>
                          <div class="kv-item">
                            <dt class="kv-term">{tx('Posição no Mapa (m)')}</dt>
                            <dd class="kv-detail">
                              X:{selectedElement.position.x} Y:{selectedElement.position.y} Z:{selectedElement.position.z}
                            </dd>
                          </div>
                        </dl>

                        <details
                          data-ecbyts-disclosure="custom-attributes"
                          style={{ marginTop: '0.45rem' }}
                        >
                          <summary
                            class="btn btn-sm"
                            style={{ width: '100%', justifyContent: 'space-between', listStyle: 'none', cursor: 'pointer' }}
                          >
                            <span>
                              {tx(`+ Propriedade Personalizada (${Object.keys(selectedElement.attributes).length})`)}
                            </span>
                            <span>▾</span>
                          </summary>
                          <div
                            data-ecbyts-panel="element-custom-attributes"
                            style={{
                              marginTop: '0.4rem',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.35rem',
                            }}
                          >
                            {Object.keys(selectedElement.attributes).length > 0 && (
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem' }}>
                                {Object.entries(selectedElement.attributes).map(([attrKey, attrVal]) => (
                                  <span
                                    key={attrKey}
                                    data-ecbyts-attr-key={attrKey}
                                    style={{
                                      fontFamily: 'var(--font-mono)',
                                      fontSize: '0.7rem',
                                      padding: '0.14rem 0.4rem',
                                      borderRadius: 'var(--radius-sm)',
                                      background: 'var(--bg-surface-elevated)',
                                      border: '1px solid var(--border-subtle)',
                                    }}
                                  >
                                    {attrKey}={String(attrVal)}
                                  </span>
                                ))}
                              </div>
                            )}
                            <form
                              class="form-grid"
                              data-ecbyts-form="element-custom-attribute"
                              onSubmit={(ev) => void handleAddCustomAttribute(ev)}
                              style={{ gap: '0.35rem' }}
                            >
                              <label class="control-field">
                                <span class="control-label">Chave</span>
                                <input
                                  class="text-input"
                                  data-ecbyts-input="custom-attr-key"
                                  placeholder="ex.: vazaoM3h"
                                  value={customAttrKey}
                                  onInput={(e) => setCustomAttrKey(e.currentTarget.value)}
                                  style={{ padding: '0.28rem 0.45rem', fontSize: '0.78rem' }}
                                />
                              </label>
                              <label class="control-field">
                                <span class="control-label">Valor</span>
                                <input
                                  class="text-input"
                                  data-ecbyts-input="custom-attr-value"
                                  placeholder="ex.: 120 ou LO-2026"
                                  value={customAttrValue}
                                  onInput={(e) => setCustomAttrValue(e.currentTarget.value)}
                                  style={{ padding: '0.28rem 0.45rem', fontSize: '0.78rem' }}
                                />
                              </label>
                              <button
                                type="submit"
                                class="btn btn-sm form-grid-full"
                                data-ecbyts-action="add-custom-attribute"
                              >
                                + Propriedade Personalizada (chave = valor)
                              </button>
                            </form>
                          </div>
                        </details>
                      </>
                    )}
                    <hr class="divider" style={{ marginBlock: '0.55rem' }} />
                    <div class="inspector-inline-row" style={{ marginBlockEnd: '0.35rem' }}>
                      <strong style={{ fontSize: '0.78rem', color: 'var(--text-primary)' }}>
                        {tx(selectedElement ? `Adicionar medição aqui (${selectedElement.label}):` : 'Adicionar medição aqui:')}
                      </strong>
                      <button
                        type="button"
                        class="btn btn-sm"
                        value="__custom__"
                        title="+ Outro Parâmetro / Substância Personalizada…"
                        style={{ padding: '0.14rem 0.42rem', fontSize: '0.68rem' }}
                        onClick={() => {
                          setSampleSubstance('');
                          setSampleUnit('');
                          setCustomParamLimit('');
                        }}
                      >
                        {tx('+ Livre')}
                      </button>
                    </div>
                    <form
                      class="form-grid"
                      data-ecbyts-form="analytical-sample"
                      onSubmit={(ev) => void handleAddObservation(ev)}
                      style={{ gap: '0.42rem' }}
                    >
                      <label class="control-field form-grid-full">
                        <span class="control-label">{tx('O que foi medido? (qualquer parâmetro)')}</span>
                        <input
                          type="text"
                          class="text-input"
                          list="ecbyts-open-substances"
                          data-ecbyts-input="sample-substance"
                          placeholder="Digite qualquer parâmetro (Benzeno, PFAS-GenX, DBO5, Ruído…)"
                          value={sampleSubstance}
                          onInput={(e) => {
                            const val = e.currentTarget.value;
                            setSampleSubstance(val);
                            const matched = NORMATIVE_CRITERIA.find(
                              (c) =>
                                c.substanceName.toLowerCase() === val.trim().toLowerCase() ||
                                c.substanceKey.toLowerCase() === val.trim().toLowerCase(),
                            );
                            if (matched !== undefined) {
                              setSampleUnit(matched.unit);
                            }
                          }}
                          style={{ padding: '0.32rem 0.5rem', fontSize: '0.8rem' }}
                        />
                        <datalist id="ecbyts-open-substances">
                          {uniqueSubstances.map(([key, label]) => (
                            <option key={key} value={label} />
                          ))}
                          <option value="PFAS-GenX" />
                          <option value="DBO5" />
                          <option value="Microplástico" />
                          <option value="Temperatura" />
                          <option value="Ruído LAeq" />
                        </datalist>
                      </label>

                      {sampleSubstance === '__custom__' && (
                        <>
                          <label class="control-field form-grid-full">
                            <span class="control-label">Nome do parâmetro</span>
                            <input
                              class="text-input"
                              data-ecbyts-input="custom-param-name"
                              placeholder="Ex.: PFAS, DBO, Neodímio, Ruído"
                              value={customParamName}
                              onInput={(e) => setCustomParamName(e.currentTarget.value)}
                            />
                          </label>
                          <label class="control-field">
                            <span class="control-label">Unidade personalizada</span>
                            <input
                              class="text-input"
                              list="ecbyts-open-units"
                              data-ecbyts-input="custom-param-unit"
                              placeholder="ug/L, dB(A)…"
                              value={customParamUnit}
                              onInput={(e) => setCustomParamUnit(e.currentTarget.value)}
                            />
                          </label>
                        </>
                      )}

                      <label class="control-field">
                        <span class="control-label">{tx('Valor encontrado')}</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          class="text-input"
                          data-ecbyts-input="sample-concentration"
                          placeholder="Ex.: 18,5 ou <0,5"
                          value={sampleConc}
                          onInput={(e) => setSampleConc(e.currentTarget.value)}
                          style={{ padding: '0.32rem 0.5rem', fontSize: '0.8rem' }}
                        />
                      </label>

                      <label class="control-field">
                        <span class="control-label">{tx('Unidade')}</span>
                        <input
                          type="text"
                          class="text-input"
                          list="ecbyts-open-units"
                          data-ecbyts-input="sample-unit"
                          placeholder="ug/L, ng/L, mg/Nm³, dB(A)…"
                          value={sampleUnit}
                          onInput={(e) => setSampleUnit(e.currentTarget.value)}
                          style={{ padding: '0.32rem 0.5rem', fontSize: '0.8rem' }}
                        />
                        <datalist id="ecbyts-open-units">
                          {OPEN_UNIT_SUGGESTIONS.map((u) => (
                            <option key={u} value={u} />
                          ))}
                        </datalist>
                      </label>

                      <label class="control-field">
                        <span class="control-label">{tx('Campanha / Data')}</span>
                        <input
                          type="text"
                          class="text-input"
                          list="ecbyts-open-campaigns"
                          data-ecbyts-input="sample-campaign"
                          placeholder="Ex.: C1-2026, Pós-Limpeza…"
                          value={sampleCampaign}
                          onInput={(e) => setSampleCampaign(e.currentTarget.value)}
                          style={{ padding: '0.32rem 0.5rem', fontSize: '0.8rem' }}
                        />
                        <datalist id="ecbyts-open-campaigns">
                          {openCampaignSuggestions.map((c) => (
                            <option key={c} value={c} />
                          ))}
                        </datalist>
                      </label>

                      <label class="control-field">
                        <span class="control-label">{tx('Limite máximo (opc.)')}</span>
                        <input
                          class="text-input"
                          type="number"
                          step="0.01"
                          data-ecbyts-input="custom-param-limit"
                          placeholder={tx('Opcional')}
                          value={customParamLimit}
                          onInput={(e) => setCustomParamLimit(e.currentTarget.value)}
                          style={{ padding: '0.32rem 0.5rem', fontSize: '0.8rem' }}
                        />
                      </label>

                      <label class="control-field form-grid-full">
                        <span class="control-label">{tx('Onde foi coletado? (matriz)')}</span>
                        <input
                          type="text"
                          class="text-input"
                          list="ecbyts-open-matrices"
                          data-ecbyts-input="sample-matrix"
                          placeholder="Água Subterrânea, Ar, Solo, Efluente, Ruído…"
                          value={sampleMatrix}
                          onInput={(e) => {
                            const val = e.currentTarget.value;
                            setSampleMatrix(val);
                            const presetMatch = OPEN_MATRIX_SUGGESTIONS.find(
                              (m) =>
                                m.label.toLowerCase() === val.trim().toLowerCase() ||
                                m.code.toLowerCase() === val.trim().toLowerCase(),
                            );
                            if (presetMatch !== undefined) {
                              setSampleUnit(defaultUnitForMatrix(presetMatch.code));
                            }
                          }}
                          style={{ padding: '0.32rem 0.5rem', fontSize: '0.8rem' }}
                        />
                        <datalist id="ecbyts-open-matrices">
                          {OPEN_MATRIX_SUGGESTIONS.map((m) => (
                            <option key={m.code} value={m.label} />
                          ))}
                        </datalist>
                      </label>

                      <label class="inspector-lq-row form-grid-full">
                        <input
                          type="checkbox"
                          checked={sampleBelowLq}
                          onChange={(e) => setSampleBelowLq(e.currentTarget.checked)}
                        />
                        <span>{tx('Valor abaixo do mínimo detectável (<LQ)')}</span>
                      </label>

                      <button type="submit" class="btn btn-primary form-grid-full">
                        {usePtBrPlainLabels ? 'Salvar medição no mapa' : t(locale, 'studio.addSample')}
                      </button>
                    </form>
                    {inspectorFeedback && (
                      <p
                        role="status"
                        aria-live="polite"
                        data-ecbyts-inspector-feedback="true"
                        style={{
                          margin: '0.45rem 0 0',
                          fontSize: '0.75rem',
                          color: 'var(--accent-primary)',
                          fontWeight: 600,
                        }}
                      >
                        {inspectorFeedback}
                      </p>
                    )}
                  </section>
                )}
              </main>
            )}
          </>
        );

        return (
          <div key="studio-view-container" class="view-container" style={{ gap: '0.45rem' }}>
            {showNewProjectWizard && (
              <section
                class="empty-state-card"
                data-ecbyts-panel="empty-state-wizard"
                aria-label="Assistente rápido de novo projeto em 3 passos"
              >
                <div class="panel-header" style={{ marginBlockEnd: 0 }}>
                  <div>
                    <h2 class="panel-title">Comece seu projeto em menos de 60 segundos</h2>
                    <p class="panel-subtitle">
                      Siga os 3 passos abaixo para configurar qualquer setor, trazer sua planilha ou iniciar do zero e abrir o 3D.
                    </p>
                  </div>
                  <button
                    type="button"
                    class="btn btn-sm"
                    onClick={() => setShowNewProjectWizard(false)}
                  >
                    Fechar
                  </button>
                </div>
                <div class="empty-state-steps">
                  <article class="module-card">
                    <span class="module-code">PASSO 1 · SETOR / MODELO</span>
                    <h3 class="module-title">Escolha qualquer setor ou crie livre</h3>
                    <select
                      class="select-input"
                      aria-label="Setor do novo projeto"
                      value={selectedSectorId}
                      onChange={(e) => void handleSelectOpenSector(e.currentTarget.value)}
                    >
                      {sectorOptionNodes}
                    </select>
                  </article>
                  <article class="module-card">
                    <span class="module-code">PASSO 2 · DADOS</span>
                    <h3 class="module-title">Arraste um arquivo ou inicie em branco</h3>
                    <p class="module-desc">
                      Use &ldquo;Importar CSV / JSON&rdquo; na barra acima ou comece com o terreno limpo.
                    </p>
                    <button
                      type="button"
                      class="btn btn-sm"
                      data-ecbyts-action="create-blank-project"
                      onClick={handleCreateBlankProject}
                    >
                      Iniciar terreno em branco
                    </button>
                  </article>
                  <article class="module-card">
                    <span class="module-code">PASSO 3 · CENA 3D</span>
                    <h3 class="module-title">Abra o Gêmeo Digital 3D</h3>
                    <p class="module-desc">
                      Visualize poços, estruturas, fluxos e áreas sem amostragem em tela ampla.
                    </p>
                    <button
                      type="button"
                      class="btn btn-primary btn-sm"
                      data-ecbyts-action="wizard-launch-3d"
                      onClick={() => {
                        setShowNewProjectWizard(false);
                        setScene3dError(null);
                        setScene3dActive(true);
                      }}
                    >
                      Abrir cena 3D agora
                    </button>
                  </article>
                </div>
              </section>
            )}

            {LazyCinema3dChrome ? (
              <LazyCinema3dChrome
                snapshot={snapshot}
                selectedElementId={selectedElementId}
                studioLens={studioLens}
                onChangeStudioLens={setStudioLens}
                atmospherePreset={atmospherePreset}
                onChangeAtmospherePreset={setAtmospherePreset}
                terrainStyle={terrainStyle}
                activeShowcaseCaseId={activeShowcaseCaseId}
                onSelectShowcaseCase={handleSelectShowcaseCase}
                cadToolMode={cadToolMode}
                onChangeCadToolMode={setCadToolMode}
                onAddWell={handleAddCadWell}
                onAddStructure={handleAddCadStructure}
                onAddFault={handleAddCadFault}
                onAddLens={handleAddCadLens}
                verticalExaggeration={verticalExaggeration3d}
                onChangeVerticalExaggeration={applyGlobalVerticalExaggeration}
                vertexEditActive={vertexEditActive}
                onToggleVertexEditActive={(next) =>
                  setVertexEditActive((prev) => (next !== undefined ? next : !prev))
                }
                canUndo={undoStack.length > 0}
                canRedo={redoStack.length > 0}
                onUndo={handleCadUndo}
                onRedo={handleCadRedo}
                firstPersonMode={firstPersonMode3d}
                onToggleFirstPersonMode={() => setFirstPersonMode3d((v) => !v)}
                showVoxels={showVoxels3d}
                onToggleShowVoxels={() => setShowVoxels3d((v) => !v)}
                showCrossSection={showCrossSection3d}
                onToggleShowCrossSection={() => setShowCrossSection3d((v) => !v)}
                highLodEnabled={highLodEnabled}
                canvasExpanded={canvasExpanded}
                scene3dActive={scene3dActive}
                hoverCoords={hoverCoords3d}
                lastMeasuredDistanceM={lastMeasuredDistanceM}
                activeReferenceModelId={activeReferenceModelId}
                activeRouteFlows={activeRouteFlows}
                selectedSectorId={selectedSectorId}
                customCaseCreatorOpen={customCaseCreatorOpen}
                onToggleCustomCaseCreator={setCustomCaseCreatorOpen}
                onLoadOpenModel={handleLoadOpenModel}
                onCommitSnapshot={(nextSnap, nextSelId, feedbackMsg) => {
                  commitSnapshotWithHistory(nextSnap, vertical);
                  if (nextSelId !== undefined) {
                    setSelectedElementId(nextSelId);
                  }
                  if (feedbackMsg) {
                    setSyncFeedback(feedbackMsg);
                  }
                }}
                onChangeRouteFlows={(nextFlows, feedbackMsg) => {
                  setActiveRouteFlows(nextFlows);
                  if (feedbackMsg) {
                    setSyncFeedback(feedbackMsg);
                  }
                }}
                onFocusElementIds={(ids) => {
                  const firstId = ids[0];
                  if (firstId !== undefined) {
                    setSelectedElementId(firstId);
                  }
                }}
                subsurfaceUi={subsurfaceUi}
                onChangeSubsurfaceUi={(patch) =>
                  setSubsurfaceUi((prev) => ({ ...prev, ...patch }))
                }
                sealHistory={sealSession.history}
                qrSealSummary={{
                  payloadSha256: envelopeV2?.digests['sha-256'] ?? '',
                  eisScore5: scores.eisScore5,
                  ecbtScore100: Math.max(0, Math.min(100, scores.ecbtIndex / 10)),
                  coveragePercent: Math.max(
                    0,
                    Math.min(100, ((25 - invariantsReport.logicalShadowCells) / 25) * 100),
                  ),
                  l1ViolationCount: invariantsReport.checks.filter((c) => c.verdict === 'violated')
                    .length,
                }}
                onOpenSealTab={() => navigateToTab('seal')}
                onOpenTab={(tabId) => navigateToTab(resolveRouteTarget(tabId).tab)}
                layoutMode={studioLayoutMode}
                onChangeLayoutMode={handleChangeStudioLayoutMode}
                locale={locale}
                activeJurisdiction={activeJurisdiction}
                onChangeJurisdiction={setActiveJurisdiction}
                topBarExtra={studioTopActions}
                onSelectCameraPreset={(preset) => {
                  if (!scene3dActive) setScene3dActive(true);
                  if (preset === 'SUBSOLO') {
                    setSubsurfaceUi((prev) => ({ ...prev, visible: true, terrainOpacity: 0.34 }));
                    const curr = viewportHandleRef.current?.getOrbitPose?.();
                    viewportHandleRef.current?.setOrbitPose?.({
                      azimuth: curr?.azimuth ?? 0.72,
                      elevation: -0.42,
                      radius: curr?.radius ?? 76,
                      targetX: curr?.targetX ?? 0,
                      targetZ: curr?.targetZ ?? 0,
                      targetY: -8,
                    });
                  } else {
                    setSubsurfaceUi((prev) => ({ ...prev, terrainOpacity: 1 }));
                    viewportHandleRef.current?.applyCameraPreset?.(
                      preset === 'TOP' ? 'plan_top' : 'isometric',
                    );
                  }
                }}
              >
                {studioBody}
              </LazyCinema3dChrome>
            ) : (
              <>
                <div class="studio-toolbar" style={{ padding: '0.32rem 0.65rem', gap: '0.45rem' }}>
                  <span class="kpi-meta">Carregando barra 3D e Biblioteca sob demanda…</span>
                  {studioTopActions}
                </div>
                {studioBody}
              </>
            )}
          </div>
        );
      })()}

      {(activeTab === 'compliance' || activeTab === 'ghgLca') && (
        LazyComplianceGhgPanel ? (
          <LazyComplianceGhgPanel
            mode={activeTab}
            locale={locale}
            snapshot={snapshot}
            verdicts={verdicts}
            licenseHealth={licenseHealth}
            onAddGhgEntry={handleAddGhgEntry}
          />
        ) : (
          lazyViewFallback
        )
      )}

      {activeTab === 'territorialDecision' && (
        LazyTerritorialDecisionPanel ? (
          <LazyTerritorialDecisionPanel
            snapshot={snapshot}
            verdicts={verdicts}
            activeElementId={selectedElementId}
            onAddElementAtClick={(nextSnap, createdEl) => {
              commitSnapshotWithHistory(nextSnap, vertical);
              setSelectedElementId(createdEl.id);
            }}
            onNavigateTab={(tab) => navigateToTab(resolveRouteTarget(tab).tab)}
          />
        ) : (
          lazyViewFallback
        )
      )}

      {activeTab === 'decisionAnalytics' && (
        LazyDecisionMacPanel ? (
          <LazyDecisionMacPanel
            key={`${decisionSubTool ?? 'mac'}:${decisionSolverSlug ?? ''}`}
            snapshot={snapshot}
            {...(decisionSubTool !== undefined ? { initialSubTool: decisionSubTool } : {})}
            {...(decisionSolverSlug !== undefined ? { initialSolverSlug: decisionSolverSlug } : {})}
          />
        ) : (
          lazyViewFallback
        )
      )}

      {activeTab === 'projectErp' && (
        LazyProjectErpPanel ? (
          <LazyProjectErpPanel
            key={erpSubTool ?? 'areas_cnpj'}
            snapshot={snapshot}
            {...(erpSubTool !== undefined ? { initialSubTool: erpSubTool } : {})}
          />
        ) : (
          lazyViewFallback
        )
      )}

      {(activeTab === 'complianceDeep' || activeTab === 'custodyDeep') && (
        LazyComplianceDeepPanel ? (
          <LazyComplianceDeepPanel
            key={activeTab}
            snapshot={snapshot}
            mode={activeTab === 'custodyDeep' ? 'custody' : 'compliance'}
          />
        ) : (
          lazyViewFallback
        )
      )}

      {activeTab === 'seal' && (
        LazySealTabPanel ? (
          <LazySealTabPanel
            key={`${sealSession.scope}:${snapshot.projectId}`}
            sealHistory={sealSession.history}
            locale={locale}
            snapshot={snapshot}
            scores={scores}
            invariantsReport={invariantsReport}
            envelopeV2={envelopeV2}
            authToken={authToken}
            authUserEmail={authUserEmail}
            onUpdateAuthToken={setAuthToken}
            onBackToStudio={() => navigateToTab('studio')}
          />
        ) : (
          lazyViewFallback
        )
      )}

      {activeTab === 'catalog' && (
        LazyCatalogConsultingPanel ? (
          <LazyCatalogConsultingPanel
            locale={locale}
            vertical={vertical}
            authToken={authToken}
            onRequestLogin={() => setAuthModalOpen(true)}
          />
        ) : (
          lazyViewFallback
        )
      )}

      {activeTab === 'assistantMarket' && (
        LazyAssistantMarketPanel ? (
          <LazyAssistantMarketPanel
            snapshot={snapshot}
            authToken={authToken}
            authUserEmail={authUserEmail}
            onCommitSnapshot={(nextSnap, feedbackPtBr) => {
              commitSnapshotWithHistory(nextSnap, vertical);
              if (feedbackPtBr) setSyncFeedback(feedbackPtBr);
            }}
            onNavigateTab={(tabId) => navigateToTab(resolveRouteTarget(tabId).tab)}
            onActivateSubsurface3d={() => {
              setMessengerMode(false);
              navigateToTab('studio');
              if (!scene3dActive) setScene3dActive(true);
              setSubsurfaceUi((prev) => ({ ...prev, visible: true, terrainOpacity: 0.34 }));
            }}
          />
        ) : (
          lazyViewFallback
        )
      )}

      {activeTab === 'accountCommunity' && (
        LazyAccountCommunityPanel ? (
          <LazyAccountCommunityPanel
            snapshot={snapshot}
            authToken={authToken}
            authUserEmail={authUserEmail}
            onRequestLogin={() => openExpressCheckoutAuth()}
            onRequestCheckoutLogin={(sku, pm) => openExpressCheckoutAuth(sku, undefined, pm)}
          />
        ) : (
          lazyViewFallback
        )
      )}

      {!isMessengerFullscreen && (
      <footer class="agent-discovery-footer" data-ecbyts-footer="agent-discovery">
        <span>Ecbyts · Uso local gratuito (AGPL-3.0) · Autodeclaração ISO 14021 (1ª parte) · Atalhos: Ctrl+K</span>
        <div class="agent-discovery-links">
          <a class="agent-discovery-link" href="/docs">Documentação</a>
          <a class="agent-discovery-link" href="/pricing">Planos &amp; Preços</a>
          <a class="agent-discovery-link" href="/contato">Suporte</a>
          <a class="agent-discovery-link" href="/privacy">Privacidade</a>
          <a class="agent-discovery-link" href="/terms">Termos de Uso</a>
        </div>
      </footer>
      )}

      {commandPaletteOpen && LazyCommandPaletteModal && (
        <LazyCommandPaletteModal
          open={commandPaletteOpen}
          onClose={() => setCommandPaletteOpen(false)}
          onExecuteItem={handleExecuteDirectoryItem}
        />
      )}

      {helpModalOpen && LazyHelpModal && (
        <LazyHelpModal
          open={helpModalOpen}
          activeTabId={activeTab}
          initialSection={helpModalSection}
          initialGlossaryQuery={helpGlossaryQuery}
          layMode={layMode}
          onToggleLayMode={() => setLayMode((v) => !v)}
          onStartGuidedTour={() => void handleToggleGuidedTour()}
          onClose={() => setHelpModalOpen(false)}
        />
      )}

      {(activeContextMenu || activeProvenanceCard) && LazyContextMenu && (
        <LazyContextMenu
          menu={activeContextMenu}
          provenanceCard={activeProvenanceCard}
          hudVisibility={hudVisibilityState}
          onAction={handleContextMenuAction}
          onCloseMenu={() => setActiveContextMenu(null)}
          onCloseProvenance={() => setActiveProvenanceCard(null)}
        />
      )}

      <script id="ecbyts-agent-state" type="application/json">
        {agentStateJson}
      </script>
    </div>
  );
}
