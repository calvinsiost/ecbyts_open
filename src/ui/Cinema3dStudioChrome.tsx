import { isProcessStreamKind, PROCESS_STREAM_KINDS, PROCESS_STREAMS } from '../contracts/physicalRouteStreams.ts';
import { DeclaredProcessRoutes } from './DeclaredProcessRoutes.tsx';
// AGPL-3.0-only — Clean-room calm low-density Cinema 3D Studio Chrome, Open Reference Library (16+ Models), Unlimited User Cases, 33-Family Palette, Flow Connector & Systemic 2D Lens for ecbyts-zero (AT-109, AT-114).

import type { ComponentChildren, FunctionComponent } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { SupportedLocale, TwinElement, TwinProjectSnapshot } from '../contracts/types.ts';
import {
  GLOBAL_VERTICAL_EXAGGERATION_MAX,
  GLOBAL_VERTICAL_EXAGGERATION_MIN,
  GLOBAL_VERTICAL_EXAGGERATION_PRESETS,
  buildGeologicalFaultElement,
  buildStratigraphicLensElement,
  buildUnifiedVerticalScaleSummary,
  clampGlobalVerticalExaggeration,
} from '../domain/cadVertexAndSealZoomEngine.ts';
import {
  formatCompactCurrencyForJurisdiction,
  type JurisdictionId,
} from '../domain/internationalNormativeCartridges.ts';
import {
  SHOWCASE_CASES_CATALOG,
  SYSTEMIC_STREAM_STYLES,
  type ShowcaseAtmospherePreset,
  type ShowcaseCaseEntry,
  type ShowcaseCaseId,
  type ShowcaseRouteFlow,
  type ShowcaseTerrainStyle,
} from '../domain/showcaseCasesAndSystemicLens.ts';
import {
  UNIVERSAL_REFERENCE_MODELS_CATALOG,
  filterUniversalReferenceModels,
  type SectorMacroGroupId,
  type UniversalReferenceModelEntry,
  type UniversalSectorId,
} from '../domain/universalDomainCatalog.ts';
import {
  OPEN_ASSET_FAMILIES_33,
  UNIVERSAL_ELEMENT_PALETTE,
  cloneCaseAsUserRemix,
  connectCustomRouteFlow,
  createElementFromPalette,
  createUserCaseRecord,
  deleteUserSavedCase,
  exportUserCaseBundleJson,
  generateTwinFromPlainDescription,
  getUniversalElementPresetById,
  loadUserSavedCasesFromStorage,
  persistUserSavedCasesToStorage,
  removeRouteFlowById,
  upsertUserSavedCase,
  type ExtendedEnvironmentalMatrix,
  type RouteFlowCategory,
  type UserSavedCaseRecord,
} from '../domain/userCustomCasesEngine.ts';
import {
  computeVisualBeautyScore,
  evaluate3dVisualCraftChecks,
} from '../domain/visualBeautyScore.ts';
import {
  buildDefaultComplexSubsurfaceGeology,
  detectFaultIntersections,
  resolveLithologySpec,
  type FaultHydraulicBehavior,
  type SubsurfaceGeologyModel,
} from '../domain/subsurfaceGeology3dEngine.ts';
import { canonicalSnapshotDigestSync, readProjectSealRevision, resolveWorkingSealLevel, SEAL_EIS_SCHEMA, type ProjectSealHistory } from '../domain/sealAttestation.ts';
import { EcbytsQrSealBadge } from './EcbytsQrSealBadge.tsx';
import {
  StudioBottomStatusBar,
  StudioVisualWorkbenchPanel,
  type StudioCameraPresetId,
  type WorkbenchSectionId,
} from './StudioVisualWorkbenchPanel.tsx';
import {
  AccountabilityTimelineHubPanel,
  StudioTimeline4dBar,
} from './AccountabilityTimelineHubPanel.tsx';
import type { ImpactAcknowledgmentReceipt } from '../domain/universalAccountabilityTimelineEngine.ts';
import { SystemicLens2DPanel } from './SystemicLens2DPanel.tsx';

import type { CadVertexEditFloatingBarProps } from './CadVertexEditFloatingBar.tsx';

export type CinemaAtmospherePreset = ShowcaseAtmospherePreset;
export type CinemaTerrainStyle = ShowcaseTerrainStyle;
export type CinemaShowcaseCaseId = ShowcaseCaseId;
export type CinemaShowcaseCaseEntry = ShowcaseCaseEntry;
export type CinemaRouteFlow = ShowcaseRouteFlow;
export type CinemaOpenSectorId = UniversalSectorId;
export type CinemaExtendedMatrix = ExtendedEnvironmentalMatrix;
export type StudioLensMode = '3d' | 'systemic_2d' | 'dual_ecbt';
export type StudioLayoutMode = 'foco' | 'trabalho' | 'analise' | 'apresentacao';
export type CadToolMode = 'select' | 'move_snap' | 'measure';
export type CadCreate3dMode =
  | 'none'
  | 'add_well'
  | 'add_tank'
  | 'add_fault'
  | 'add_lens'
  | 'draw_section'
  | 'draw_boundary';

export interface StudioSubsurfaceUiState {
  readonly visible: boolean;
  readonly terrainOpacity: number;
  readonly showFaults: boolean;
  readonly showWaterTable: boolean;
  readonly showBoreholes3d: boolean;
  readonly clipPlaneX: number | null;
  readonly clipPlaneZ: number | null;
  readonly customSectionLine: {
    readonly ax: number;
    readonly ay: number;
    readonly bx: number;
    readonly by: number;
  } | null;
  readonly cadCreateMode: CadCreate3dMode;
  readonly subsurfaceGeology: SubsurfaceGeologyModel | null;
}

export interface StudioQrSealSummary {
  readonly payloadSha256: string;
  readonly eisScore5: number;
  readonly ecbtScore100: number;
  readonly coveragePercent: number;
  readonly l1ViolationCount: number;
}

export interface LiveCoords3D {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface CinemaOpenModelPayload {
  readonly caseId: string;
  readonly title: string;
  readonly snapshot: TwinProjectSnapshot;
  readonly terrainStyle: CinemaTerrainStyle;
  readonly atmospherePreset: CinemaAtmospherePreset;
  readonly routeFlows: readonly CinemaRouteFlow[];
  readonly sectorId?: string;
  readonly showcaseCaseId?: CinemaShowcaseCaseId | null;
  readonly feedbackMessage?: string;
}

export interface Cinema3dStudioChromeProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly selectedElementId: string | null;
  readonly studioLens: StudioLensMode;
  readonly onChangeStudioLens: (lens: StudioLensMode) => void;
  readonly atmospherePreset: CinemaAtmospherePreset;
  readonly onChangeAtmospherePreset: (preset: CinemaAtmospherePreset) => void;
  readonly terrainStyle: CinemaTerrainStyle;
  readonly activeShowcaseCaseId: CinemaShowcaseCaseId | null;
  readonly onSelectShowcaseCase: (entry: CinemaShowcaseCaseEntry) => void;
  readonly cadToolMode: CadToolMode;
  readonly onChangeCadToolMode: (mode: CadToolMode) => void;
  readonly onAddWell: () => void;
  readonly onAddStructure: () => void;
  readonly onAddFault?: () => void;
  readonly onAddLens?: () => void;
  readonly verticalExaggeration?: number;
  readonly onChangeVerticalExaggeration?: (factor: number) => void;
  readonly vertexEditActive?: boolean;
  readonly onToggleVertexEditActive?: (nextActive?: boolean) => void;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
  readonly firstPersonMode: boolean;
  readonly onToggleFirstPersonMode: () => void;
  readonly showVoxels: boolean;
  readonly onToggleShowVoxels: () => void;
  readonly showCrossSection: boolean;
  readonly onToggleShowCrossSection: () => void;
  readonly highLodEnabled: boolean;
  readonly canvasExpanded: boolean;
  readonly scene3dActive: boolean;
  readonly hoverCoords: LiveCoords3D | null;
  readonly lastMeasuredDistanceM: number | null;
  readonly onFocusElementIds?: (elementIds: readonly string[]) => void;
  readonly activeReferenceModelId?: string | null;
  readonly activeRouteFlows?: readonly CinemaRouteFlow[];
  readonly selectedSectorId?: string;
  readonly customCaseCreatorOpen?: boolean;
  readonly onToggleCustomCaseCreator?: (open: boolean) => void;
  readonly onLoadOpenModel?: (payload: CinemaOpenModelPayload) => void;
  readonly onCommitSnapshot?: (
    nextSnapshot: TwinProjectSnapshot,
    selectedId?: string | null,
    feedbackMessage?: string,
  ) => void;
  readonly onChangeRouteFlows?: (
    nextFlows: readonly CinemaRouteFlow[],
    feedbackMessage?: string,
  ) => void;
  readonly subsurfaceUi?: StudioSubsurfaceUiState;
  readonly onChangeSubsurfaceUi?: (patch: Partial<StudioSubsurfaceUiState>) => void;
  readonly qrSealSummary?: StudioQrSealSummary;
  readonly sealHistory?: ProjectSealHistory;
  readonly onOpenSealTab?: () => void;
  readonly onOpenTab?: (tabId: string) => void;
  readonly onSelectCameraPreset?: (preset: StudioCameraPresetId) => void;
  readonly layoutMode?: StudioLayoutMode;
  readonly onChangeLayoutMode?: (mode: StudioLayoutMode) => void;
  readonly locale?: SupportedLocale;
  readonly activeJurisdiction?: JurisdictionId;
  readonly onChangeJurisdiction?: (jurisdiction: JurisdictionId) => void;
  readonly topBarExtra?: ComponentChildren;
  readonly children?: ComponentChildren;
}

const LAYOUT_MODE_OPTIONS: readonly {
  readonly id: StudioLayoutMode;
  readonly labelPtBr: string;
  readonly labelEn: string;
  readonly titlePtBr: string;
}[] = Object.freeze([
  { id: 'foco', labelPtBr: 'Simples', labelEn: 'Simple', titlePtBr: 'Modo Simples: mapa 3D amplo (~90% da tela), sem distrações' },
  { id: 'trabalho', labelPtBr: 'Completo', labelEn: 'Full', titlePtBr: 'Modo Completo: mapa 3D + lista de pontos e formulário de medições' },
  { id: 'analise', labelPtBr: 'Análise', labelEn: 'Analysis', titlePtBr: 'Modo Análise: mapa 3D + bancada de laudos, matrizes e custos abaixo' },
  { id: 'apresentacao', labelPtBr: 'Foto', labelEn: 'Photo', titlePtBr: 'Modo Foto: tela limpa sem barras para apresentação ou print' },
]);

type LibraryMacroFilterId = 'all' | Exclude<SectorMacroGroupId, 'open_custom'>;

const ATMOSPHERE_OPTIONS: readonly {
  readonly value: CinemaAtmospherePreset;
  readonly labelPtBr: string;
}[] = Object.freeze([
  { value: 'aerial', labelPtBr: 'Aéreo' },
  { value: 'cartographic', labelPtBr: 'Cartográfico' },
  { value: 'flat', labelPtBr: 'Liso' },
  { value: 'golden_hour', labelPtBr: 'Luz Dourada' },
]);

const LIBRARY_MACRO_FILTERS: readonly {
  readonly id: LibraryMacroFilterId;
  readonly labelPtBr: string;
}[] = Object.freeze([
  { id: 'all', labelPtBr: 'Todos' },
  { id: 'subsoil_water', labelPtBr: 'Água & Subsolo' },
  { id: 'industry_energy', labelPtBr: 'Indústria & Energia' },
  { id: 'territory_cities', labelPtBr: 'Território & Cidades' },
  { id: 'people_esg', labelPtBr: 'Pessoas & ESG' },
]);

const FLOW_KIND_OPTIONS: readonly {
  readonly value: RouteFlowCategory;
  readonly labelPtBr: string;
}[] = Object.freeze([
  { value: 'electricity', labelPtBr: 'Energia' },
  { value: 'water_cooling', labelPtBr: 'Água/Efluente' },
  { value: 'gases_plume', labelPtBr: 'Gases/Pluma' },
  { value: 'pfas_metals_runoff', labelPtBr: 'Resíduo/PFAS' },
  ...PROCESS_STREAM_KINDS.map(value => ({value, labelPtBr: PROCESS_STREAMS[value].labelPtBr})),
]);

const ASSET_FAMILY_33_LABELS_PT_BR: Readonly<Record<string, string>> = Object.freeze({
  equipment: 'Equipamento industrial',
  vehicle: 'Veículo / Frota',
  habitat: 'Área verde / Habitat',
  plume: 'Pluma de contaminação',
  atmosphere: 'Atmosfera / Ar ambiente',
  dam: 'Barragem / Talude',
  blueprint: 'Planta baixa / Projeto',
  boundary: 'Perímetro / Limite da área',
  building: 'Edificação / Galpão',
  emission_source: 'Fonte de emissão',
  tank: 'Tanque / Reservatório',
  effluent_point: 'Ponto de efluente',
  sensor: 'Sensor IoT / Estação',
  fault: 'Falha geológica',
  generic: 'Elemento genérico',
  pit: 'Cava / Escavação',
  incident: 'Ponto de ocorrência ambiental',
  individual: 'Receptor humano / Trabalhador',
  intangible: 'Ativo intangível / Direito',
  marker: 'Marco geodésico / Ponto',
  site_area: 'Área operacional do empreendimento',
  area: 'Área / Polígono',
  lake: 'Lago / Lagoa',
  spring: 'Nascente',
  treatment_system: 'Sistema de tratamento',
  waste_stream: 'Fluxo de resíduos',
  infra_linear: 'Infraestrutura linear / Tubulação',
  well: 'Poço de monitoramento',
  site_project: 'Empreendimento / Planta',
  river: 'Rio / Córrego',
  sample: 'Ponto de amostragem',
  stratum: 'Camada geológica (estrato)',
  site_zone: 'Zona funcional / Setor',
});

function formatAssetFamily33PtBr(familyId: string): string {
  return ASSET_FAMILY_33_LABELS_PT_BR[familyId] ?? familyId.replace(/_/g, ' ');
}

const CLASSIC_SHOWCASE_BY_ID: ReadonlyMap<string, ShowcaseCaseEntry> = new Map(
  SHOWCASE_CASES_CATALOG.map((item) => [item.caseId, item]),
);

function formatCompactBrlPtBr(valueBrl: number): string {
  const safe = Number.isFinite(valueBrl) ? valueBrl : 0;
  const sign = safe >= 0 ? '+' : '-';
  const absVal = Math.abs(safe);
  if (absVal >= 1_000_000) {
    const mi = (absVal / 1_000_000).toFixed(2).replace('.', ',');
    return `${sign}R$ ${mi} mi`;
  }
  if (absVal >= 1_000) {
    const mil = Math.round(absVal / 1_000);
    return `${sign}R$ ${String(mil).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} mil`;
  }
  return `${sign}R$ ${Math.round(absVal)}`;
}

function formatIntegerPtBr(value: number): string {
  const rounded = Math.round(Number.isFinite(value) ? value : 0);
  return String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function resolveCadModeHint(
  cadToolMode: CadToolMode,
  firstPersonMode: boolean,
  scene3dActive: boolean,
): string {
  if (!scene3dActive) {
    return 'Carregue a Cena 3D ou abra a Biblioteca & Meus Casos acima.';
  }
  if (firstPersonMode) {
    return '1ª Pessoa ativo: W/A/S/D para caminhar e mouse para olhar.';
  }
  if (cadToolMode === 'move_snap') {
    return 'Mover (Snap 2m): arraste um elemento no 3D na grade.';
  }
  if (cadToolMode === 'measure') {
    return 'Medir 3D: clique em 2 pontos na cena para medir a distância.';
  }
  return 'Selecionar: clique em elementos 3D para inspecionar.';
}

function triggerJsonFileDownload(filename: string, jsonText: string): void {
  try {
    const blob = new Blob([jsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  } catch {
    // Headless or non-DOM test runtime fallback
  }
}

export function Cinema3dStudioChrome({
  snapshot,
  selectedElementId,
  studioLens,
  onChangeStudioLens,
  atmospherePreset,
  onChangeAtmospherePreset,
  terrainStyle,
  activeShowcaseCaseId,
  onSelectShowcaseCase,
  cadToolMode,
  onChangeCadToolMode,
  onAddWell,
  onAddStructure,
  onAddFault,
  onAddLens,
  verticalExaggeration = 1,
  onChangeVerticalExaggeration,
  vertexEditActive,
  onToggleVertexEditActive,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  firstPersonMode,
  onToggleFirstPersonMode,
  showVoxels,
  onToggleShowVoxels,
  showCrossSection,
  onToggleShowCrossSection,
  highLodEnabled,
  canvasExpanded,
  scene3dActive,
  hoverCoords,
  lastMeasuredDistanceM,
  onFocusElementIds,
  activeReferenceModelId = null,
  activeRouteFlows = [],
  selectedSectorId,
  customCaseCreatorOpen,
  onToggleCustomCaseCreator,
  onLoadOpenModel,
  onCommitSnapshot,
  onChangeRouteFlows,
  subsurfaceUi,
  onChangeSubsurfaceUi,
  qrSealSummary,
  sealHistory,
  onOpenSealTab,
  onOpenTab,
  onSelectCameraPreset,
  layoutMode = 'trabalho',
  onChangeLayoutMode,
  locale = 'pt-BR',
  activeJurisdiction = 'br_conama_cetesb',
  onChangeJurisdiction,
  topBarExtra,
  children,
}: Cinema3dStudioChromeProps) {
  const isEnUi = !String(locale || 'pt-BR').toLowerCase().startsWith('pt');
  // Progressive-disclosure drawers (closed by default for calm, low-density 3D-first UX)
  const [libraryDrawerOpen, setLibraryDrawerOpen] = useState<boolean>(false);
  const [cadDrawerOpen, setCadDrawerOpen] = useState<boolean>(false);
  const [geologyDrawerOpen, setGeologyDrawerOpen] = useState<boolean>(false);
  const [accountabilityHubOpen, setAccountabilityHubOpen] = useState<boolean>(false);
  const [recordedAcknowledgments, setRecordedAcknowledgments] = useState<
    readonly ImpactAcknowledgmentReceipt[]
  >([]);
  const [qrSealDrawerOpen, setQrSealDrawerOpen] = useState<boolean>(false);
  const sealRawHash = useMemo(() => qrSealDrawerOpen ? canonicalSnapshotDigestSync(snapshot) : null, [qrSealDrawerOpen, snapshot]);
  const drawerRevision = sealHistory && sealRawHash ? readProjectSealRevision(sealHistory, snapshot.projectId, sealRawHash) : null;
  const [workbenchSection, setWorkbenchSection] = useState<WorkbenchSectionId | null>(null);
  const [activeOrg, setActiveOrg] = useState<{ readonly name: string; readonly role: string }>({
    name: 'Org Pessoal Local',
    role: 'Owner · RT',
  });
  const [geoDipDeg, setGeoDipDeg] = useState<number>(8);
  const [geoFoldAmpM, setGeoFoldAmpM] = useState<number>(1.2);
  const [geoFaultThrowM, setGeoFaultThrowM] = useState<number>(2.4);
  const [geoFaultBehavior, setGeoFaultBehavior] = useState<FaultHydraulicBehavior>('conduit');

  const baseSubsurfaceModel = useMemo<SubsurfaceGeologyModel>(
    () => buildDefaultComplexSubsurfaceGeology(snapshot.elements, terrainStyle),
    [snapshot.elements, terrainStyle],
  );

  const customizedSubsurfaceModel = useMemo<SubsurfaceGeologyModel>(() => {
    const horizons = baseSubsurfaceModel.horizons.map((h, idx) =>
      Object.freeze({
        ...h,
        dipDeg: idx === 0 ? Math.max(0, geoDipDeg * 0.4) : geoDipDeg,
        foldAmplitudeM: idx === 0 ? geoFoldAmpM * 0.35 : geoFoldAmpM,
      }),
    );
    const faults = baseSubsurfaceModel.faults.map((f) =>
      Object.freeze({
        ...f,
        throwM: geoFaultThrowM,
        hydraulicBehavior: geoFaultBehavior,
        transmissivityMultiplier:
          geoFaultBehavior === 'barrier' ? 0.02 : geoFaultBehavior === 'conduit' ? 24 : 1,
      }),
    );
    return Object.freeze({
      ...baseSubsurfaceModel,
      horizons: Object.freeze(horizons),
      faults: Object.freeze(faults),
    });
  }, [baseSubsurfaceModel, geoDipDeg, geoFoldAmpM, geoFaultThrowM, geoFaultBehavior]);

  const faultIntersections = useMemo(
    () => detectFaultIntersections(customizedSubsurfaceModel),
    [customizedSubsurfaceModel],
  );

  useEffect(() => {
    if (subsurfaceUi?.visible || showCrossSection) {
      onChangeSubsurfaceUi?.({ subsurfaceGeology: customizedSubsurfaceModel });
    }
  }, [customizedSubsurfaceModel, subsurfaceUi?.visible, showCrossSection]);

  // Open Library filter & search
  const [libraryMacroFilter, setLibraryMacroFilter] = useState<LibraryMacroFilterId>('all');
  const [librarySearchQuery, setLibrarySearchQuery] = useState<string>('');

  // Unlimited User Cases state (persisted via userCustomCasesEngine)
  const [userCases, setUserCases] = useState<readonly UserSavedCaseRecord[]>(() =>
    loadUserSavedCasesFromStorage(),
  );
  const [internalCreatorOpen, setInternalCreatorOpen] = useState<boolean>(false);
  const [newCaseTitle, setNewCaseTitle] = useState<string>('');
  const [newCaseSector, setNewCaseSector] = useState<string>('');
  const [newCaseDescription, setNewCaseDescription] = useState<string>('');

  // Open 33-Family Element Palette & Flow Connector sub-drawers (inside CAD drawer)
  const [paletteDrawerOpen, setPaletteDrawerOpen] = useState<boolean>(false);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    UNIVERSAL_ELEMENT_PALETTE[0]?.presetId ?? 'circular_clarifier',
  );
  const [paletteCustomLabel, setPaletteCustomLabel] = useState<string>('');
  const [paletteWidth, setPaletteWidth] = useState<string>('14');
  const [paletteDepth, setPaletteDepth] = useState<string>('14');
  const [paletteHeight, setPaletteHeight] = useState<string>('3.8');

  const [flowDrawerOpen, setFlowDrawerOpen] = useState<boolean>(false);
  const [flowFromId, setFlowFromId] = useState<string>(snapshot.elements[0]?.id ?? '');
  const [flowToId, setFlowToId] = useState<string>(
    snapshot.elements[1]?.id ?? snapshot.elements[0]?.id ?? '',
  );
  const [flowKind, setFlowKind] = useState<RouteFlowCategory>('water_cooling');
  const [flowLabel, setFlowLabel] = useState<string>('');

  // Local non-blocking feedback banner
  const [chromeFeedback, setChromeFeedback] = useState<string>('');
  const [chromeFeedbackTone, setChromeFeedbackTone] = useState<'ok' | 'warn'>('ok');
  const [internalVertexEditOpen, setInternalVertexEditOpen] = useState<boolean>(false);
  const [LoadedCadVertexBar, setLoadedCadVertexBar] =
    useState<FunctionComponent<CadVertexEditFloatingBarProps> | null>(null);

  const effectiveVertexEditActive = vertexEditActive ?? internalVertexEditOpen;
  useEffect(() => {
    if (!effectiveVertexEditActive || LoadedCadVertexBar !== null) {
      return undefined;
    }
    let mounted = true;
    void import('./CadVertexEditFloatingBar.tsx')
      .then((mod) => {
        if (mounted) {
          setLoadedCadVertexBar(() => mod.CadVertexEditFloatingBar);
        }
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [effectiveVertexEditActive, LoadedCadVertexBar]);
  const setVertexEditState = (next: boolean): void => {
    setInternalVertexEditOpen(next);
    onToggleVertexEditActive?.(next);
  };
  const selectedTwinElement: TwinElement | null = useMemo(
    () =>
      snapshot.elements.find((el) => el.id === selectedElementId) ??
      snapshot.elements[0] ??
      null,
    [snapshot.elements, selectedElementId],
  );
  const unifiedScaleSummary = useMemo(
    () => buildUnifiedVerticalScaleSummary(verticalExaggeration),
    [verticalExaggeration],
  );

  function triggerAddFaultFeature(): void {
    if (onAddFault !== undefined) {
      onAddFault();
      onChangeSubsurfaceUi?.({
        visible: true,
        terrainOpacity: Math.min(subsurfaceUi?.terrainOpacity ?? 0.36, 0.36),
        cadCreateMode: 'none',
        subsurfaceGeology: customizedSubsurfaceModel,
      });
      return;
    }
    const faultEl = buildGeologicalFaultElement(snapshot);
    const nextSnap: TwinProjectSnapshot = {
      ...snapshot,
      updatedAtIso: new Date().toISOString(),
      elements: [...snapshot.elements, faultEl],
    };
    onCommitSnapshot?.(
      nextSnap,
      faultEl.id,
      `${faultEl.label} criada em (${faultEl.position.x}, ${faultEl.position.y}) m.`,
    );
    onChangeSubsurfaceUi?.({
      visible: true,
      terrainOpacity: Math.min(subsurfaceUi?.terrainOpacity ?? 0.36, 0.36),
      cadCreateMode: 'none',
      subsurfaceGeology: customizedSubsurfaceModel,
    });
    setChromeFeedbackTone('ok');
    setChromeFeedback(`${faultEl.label} adicionada ao modelo 3D.`);
  }

  function triggerAddLensFeature(): void {
    if (onAddLens !== undefined) {
      onAddLens();
      onChangeSubsurfaceUi?.({
        visible: true,
        terrainOpacity: Math.min(subsurfaceUi?.terrainOpacity ?? 0.36, 0.36),
        cadCreateMode: 'none',
        subsurfaceGeology: customizedSubsurfaceModel,
      });
      return;
    }
    const lensEl = buildStratigraphicLensElement(snapshot);
    const nextSnap: TwinProjectSnapshot = {
      ...snapshot,
      updatedAtIso: new Date().toISOString(),
      elements: [...snapshot.elements, lensEl],
    };
    onCommitSnapshot?.(
      nextSnap,
      lensEl.id,
      `${lensEl.label} criada em (${lensEl.position.x}, ${lensEl.position.y}) m.`,
    );
    onChangeSubsurfaceUi?.({
      visible: true,
      terrainOpacity: Math.min(subsurfaceUi?.terrainOpacity ?? 0.36, 0.36),
      cadCreateMode: 'none',
      subsurfaceGeology: customizedSubsurfaceModel,
    });
    setChromeFeedbackTone('ok');
    setChromeFeedback(`${lensEl.label} adicionada ao modelo 3D.`);
  }

  function handleApplyCadVertexElement(updated: TwinElement, feedbackPtBr: string): void {
    const nextSnap: TwinProjectSnapshot = {
      ...snapshot,
      updatedAtIso: new Date().toISOString(),
      elements: snapshot.elements.map((el) => (el.id === updated.id ? updated : el)),
    };
    onCommitSnapshot?.(nextSnap, updated.id, feedbackPtBr);
    setChromeFeedbackTone('ok');
    setChromeFeedback(feedbackPtBr);
  }

  const isCreatorOpen = customCaseCreatorOpen ?? internalCreatorOpen;
  const isLibraryVisible = libraryDrawerOpen || isCreatorOpen;

  function setCreatorOpenState(nextOpen: boolean): void {
    setInternalCreatorOpen(nextOpen);
    onToggleCustomCaseCreator?.(nextOpen);
    if (nextOpen) {
      setLibraryDrawerOpen(true);
    }
  }

  // Auto-open library drawer when Topbar selects custom_any_sector
  useEffect(() => {
    if (customCaseCreatorOpen === true) {
      setLibraryDrawerOpen(true);
    }
  }, [customCaseCreatorOpen]);

  // Synchronize on-demand drawers with active 1-click Layout Mode (Foco / Trabalho / Análise / Apresentação)
  useEffect(() => {
    if (layoutMode === 'analise') {
      setWorkbenchSection((prev) => prev ?? 'data_tuplax');
    } else if (layoutMode === 'foco' || layoutMode === 'apresentacao') {
      setLibraryDrawerOpen(false);
      setCadDrawerOpen(false);
      setGeologyDrawerOpen(false);
      setQrSealDrawerOpen(false);
      setWorkbenchSection(null);
    }
  }, [layoutMode]);

  // Keep flow From/To selects synchronized when snapshot changes
  useEffect(() => {
    const ids = new Set(snapshot.elements.map((el) => el.id));
    if (!ids.has(flowFromId)) {
      setFlowFromId(snapshot.elements[0]?.id ?? '');
    }
    if (!ids.has(flowToId)) {
      setFlowToId(snapshot.elements[1]?.id ?? snapshot.elements[0]?.id ?? '');
    }
  }, [snapshot.elements, flowFromId, flowToId]);

  const [familiesOpen, setFamiliesOpen] = useState(false);
  const showDeclaredRoutes = activeReferenceModelId === 'terras_raras_beneficiamento' ||
    snapshot.projectId === 'ref-terras-raras-beneficiamento' ||
    userCases.some(record => record.caseId === activeReferenceModelId || record.snapshot.projectId === snapshot.projectId) ||
    activeRouteFlows.some(flow => isProcessStreamKind(flow.streamKind));

  const effectiveClassicCaseId = useMemo<CinemaShowcaseCaseId | null>(() => {
    if (activeShowcaseCaseId !== null) {
      return activeShowcaseCaseId;
    }
    const matched = SHOWCASE_CASES_CATALOG.find(
      (item) => item.snapshot.projectId === snapshot.projectId,
    );
    return matched !== undefined ? matched.caseId : null;
  }, [activeShowcaseCaseId, snapshot.projectId]);

  const effectiveModelId = useMemo<string | null>(() => {
    if (activeReferenceModelId !== null && activeReferenceModelId.length > 0) {
      return activeReferenceModelId;
    }
    if (effectiveClassicCaseId !== null) {
      return effectiveClassicCaseId;
    }
    const matchedRef = UNIVERSAL_REFERENCE_MODELS_CATALOG.find(
      (item) => item.snapshot.projectId === snapshot.projectId,
    );
    if (matchedRef !== undefined) {
      return matchedRef.caseId;
    }
    const matchedUser = userCases.find(
      (item) => item.caseId === snapshot.projectId || item.snapshot.projectId === snapshot.projectId,
    );
    return matchedUser !== undefined ? matchedUser.caseId : null;
  }, [activeReferenceModelId, effectiveClassicCaseId, snapshot.projectId, userCases]);

  const activeReferenceEntry = useMemo<UniversalReferenceModelEntry | null>(() => {
    if (effectiveModelId === null) {
      return null;
    }
    return UNIVERSAL_REFERENCE_MODELS_CATALOG.find((item) => item.caseId === effectiveModelId) ?? null;
  }, [effectiveModelId]);

  const filteredReferenceModels = useMemo(
    () =>
      filterUniversalReferenceModels({
        macroGroup: libraryMacroFilter,
        query: librarySearchQuery,
      }),
    [libraryMacroFilter, librarySearchQuery],
  );

  const filteredUserCases = useMemo(() => {
    const q = librarySearchQuery.trim().toLowerCase();
    if (q.length === 0) {
      return userCases;
    }
    return userCases.filter((item) => {
      const hay = `${item.title} ${item.customSectorLabel} ${item.sectorId} ${item.tags.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [userCases, librarySearchQuery]);

  const activePresetMeta = useMemo(
    () => getUniversalElementPresetById(selectedPresetId),
    [selectedPresetId],
  );

  const elementLabelById = useMemo(() => {
    const map = new Map<string, string>();
    for (const el of snapshot.elements) {
      map.set(el.id, el.label);
    }
    return map;
  }, [snapshot.elements]);

  const beautyReport = useMemo(() => {
    const findings = evaluate3dVisualCraftChecks({
      shadowsEnabled: true,
      toneMappingAces: true,
      hasAerialOrTerrainBase: terrainStyle.length > 0,
      hasRichAssembliesNotBoxes: highLodEnabled,
      hasAtmosphereGradient: atmospherePreset !== 'flat',
      viewportDominancePct: canvasExpanded ? 78 : 68,
    });
    return computeVisualBeautyScore(findings);
  }, [atmospherePreset, terrainStyle, highLodEnabled, canvasExpanded]);

  const displayedCoords = useMemo<LiveCoords3D>(() => {
    if (hoverCoords !== null) {
      return hoverCoords;
    }
    const selected =
      snapshot.elements.find((el) => el.id === selectedElementId) ?? snapshot.elements[0];
    if (selected !== undefined) {
      return selected.position;
    }
    return { x: 0, y: 0, z: 0 };
  }, [hoverCoords, snapshot.elements, selectedElementId]);

  const modeHint = resolveCadModeHint(cadToolMode, firstPersonMode, scene3dActive);
  const totalModelsCount = UNIVERSAL_REFERENCE_MODELS_CATALOG.length + userCases.length;

  function saveUserCasesList(nextList: readonly UserSavedCaseRecord[]): void {
    setUserCases(nextList);
    persistUserSavedCasesToStorage(nextList);
  }

  function handleSelectReferenceModel(entry: UniversalReferenceModelEntry): void {
    setChromeFeedback('');
    const classicEntry = CLASSIC_SHOWCASE_BY_ID.get(entry.caseId);
    if (classicEntry !== undefined) {
      onSelectShowcaseCase(classicEntry);
      setLibraryDrawerOpen(false);
      return;
    }
    if (onLoadOpenModel !== undefined) {
      onLoadOpenModel({
        caseId: entry.caseId,
        title: entry.titlePtBr,
        snapshot: entry.snapshot,
        terrainStyle: entry.terrainStyle,
        atmospherePreset: entry.atmospherePreset,
        routeFlows: entry.routeFlows,
        sectorId: entry.sectorId,
        showcaseCaseId: null,
        feedbackMessage: `Modelo "${entry.titlePtBr}" carregado no 3D (${entry.snapshot.elements.length} elementos, ${entry.routeFlows.length} fluxos).`,
      });
    } else {
      onCommitSnapshot?.(
        entry.snapshot,
        entry.snapshot.elements[0]?.id ?? null,
        `Modelo "${entry.titlePtBr}" carregado.`,
      );
    }
    setLibraryDrawerOpen(false);
  }

  function handleLoadSavedUserCase(record: UserSavedCaseRecord): void {
    setChromeFeedback('');
    if (onLoadOpenModel !== undefined) {
      onLoadOpenModel({
        caseId: record.caseId,
        title: record.title,
        snapshot: record.snapshot,
        terrainStyle: record.terrainStyle,
        atmospherePreset: record.atmospherePreset,
        routeFlows: record.routeFlows,
        sectorId: record.sectorId,
        showcaseCaseId: null,
        feedbackMessage: `Caso "${record.title}" (${record.customSectorLabel}) aberto de Meus Casos.`,
      });
    } else {
      onCommitSnapshot?.(
        record.snapshot,
        record.snapshot.elements[0]?.id ?? null,
        `Caso "${record.title}" carregado.`,
      );
    }
    setLibraryDrawerOpen(false);
  }

  function handleCreateCustomCaseFromText(ev: Event): void {
    ev.preventDefault();
    const title =
      newCaseTitle.trim() ||
      (newCaseSector.trim() ? `Gêmeo 3D — ${newCaseSector.trim()}` : 'Novo Empreendimento Livre');
    const sectorLabel = newCaseSector.trim() || 'Empreendimento Personalizado';
    const descriptionText = newCaseDescription.trim();

    const generated = generateTwinFromPlainDescription({
      title,
      sectorLabel,
      descriptionText,
    });
    const nextCases = upsertUserSavedCase(userCases, generated.caseRecord);
    saveUserCasesList(nextCases);

    if (onLoadOpenModel !== undefined) {
      onLoadOpenModel({
        caseId: generated.caseRecord.caseId,
        title: generated.caseRecord.title,
        snapshot: generated.snapshot,
        terrainStyle: generated.terrainStyle,
        atmospherePreset: generated.atmospherePreset,
        routeFlows: generated.routeFlows,
        sectorId: 'custom_any_sector',
        showcaseCaseId: null,
        feedbackMessage: `Caso livre "${generated.caseRecord.title}" criado (${generated.snapshot.elements.length} elementos e ${generated.routeFlows.length} fluxos) e salvo em Meus Casos.`,
      });
    } else {
      onCommitSnapshot?.(generated.snapshot, generated.snapshot.elements[0]?.id ?? null);
    }

    setChromeFeedbackTone('ok');
    setChromeFeedback(
      `Caso "${generated.caseRecord.title}" gerado e salvo em Meus Casos (${generated.snapshot.elements.length} elementos 3D).`,
    );
    setNewCaseTitle('');
    setNewCaseSector('');
    setNewCaseDescription('');
    setCreatorOpenState(false);
    setLibraryDrawerOpen(false);
  }

  function handleSaveCurrentCase(): void {
    const existingRecord = userCases.find(
      (item) => item.caseId === snapshot.projectId || item.snapshot.projectId === snapshot.projectId,
    );
    const record = createUserCaseRecord({
      ...(existingRecord !== undefined ? { caseId: existingRecord.caseId } : {}),
      title: snapshot.title,
      sectorId: selectedSectorId ?? snapshot.vertical,
      customSectorLabel:
        existingRecord?.customSectorLabel ??
        activeReferenceEntry?.badgePtBr ??
        selectedSectorId ??
        snapshot.vertical,
      tags: [selectedSectorId ?? snapshot.vertical, 'meus-casos'],
      snapshot,
      terrainStyle,
      atmospherePreset,
      routeFlows: activeRouteFlows,
    });
    const nextCases = upsertUserSavedCase(userCases, record);
    saveUserCasesList(nextCases);
    setChromeFeedbackTone('ok');
    setChromeFeedback(`Projeto "${record.title}" salvo em Meus Casos (${nextCases.length} salvos).`);
  }

  function handleRemixSource(source?: UserSavedCaseRecord): void {
    const baseSource =
      source ??
      userCases.find((item) => item.caseId === effectiveModelId) ??
      activeReferenceEntry ??
      createUserCaseRecord({
        title: snapshot.title,
        sectorId: selectedSectorId ?? snapshot.vertical,
        customSectorLabel: selectedSectorId ?? snapshot.vertical,
        snapshot,
        terrainStyle,
        atmospherePreset,
        routeFlows: activeRouteFlows,
      });

    const remixed = cloneCaseAsUserRemix(baseSource);
    const nextCases = upsertUserSavedCase(userCases, remixed);
    saveUserCasesList(nextCases);
    handleLoadSavedUserCase(remixed);
    setChromeFeedbackTone('ok');
    setChromeFeedback(`Remix "${remixed.title}" clonado e aberto em Meus Casos.`);
  }

  function handleExportCaseBundle(record?: UserSavedCaseRecord): void {
    const targetRecord =
      record ??
      userCases.find((item) => item.caseId === effectiveModelId) ??
      createUserCaseRecord({
        title: snapshot.title,
        sectorId: selectedSectorId ?? snapshot.vertical,
        customSectorLabel: activeReferenceEntry?.badgePtBr ?? selectedSectorId ?? snapshot.vertical,
        snapshot,
        terrainStyle,
        atmospherePreset,
        routeFlows: activeRouteFlows,
      });
    const jsonText = exportUserCaseBundleJson(targetRecord);
    triggerJsonFileDownload(`${targetRecord.caseId}.ecbt.json`, jsonText);
    setChromeFeedbackTone('ok');
    setChromeFeedback(`Pacote "${targetRecord.caseId}.ecbt.json" exportado.`);
  }

  function handleDeleteSavedCase(caseId: string, title: string): void {
    const nextCases = deleteUserSavedCase(userCases, caseId);
    saveUserCasesList(nextCases);
    setChromeFeedbackTone('ok');
    setChromeFeedback(`Caso "${title}" removido de Meus Casos.`);
  }

  function handleSelectPalettePreset(nextPresetId: string): void {
    setSelectedPresetId(nextPresetId);
    const meta = getUniversalElementPresetById(nextPresetId);
    if (meta !== null) {
      setPaletteWidth(String(meta.defaultDimensions.width));
      setPaletteDepth(String(meta.defaultDimensions.depth));
      setPaletteHeight(String(meta.defaultDimensions.height));
    }
  }

  function handleInsertPaletteElement(ev: Event): void {
    ev.preventDefault();
    try {
      const widthNum = Number(paletteWidth);
      const depthNum = Number(paletteDepth);
      const heightNum = Number(paletteHeight);
      const result = createElementFromPalette(snapshot, {
        presetId: selectedPresetId,
        ...(paletteCustomLabel.trim().length > 0 ? { customLabel: paletteCustomLabel.trim() } : {}),
        ...(Number.isFinite(widthNum) && widthNum > 0 ? { width: widthNum } : {}),
        ...(Number.isFinite(depthNum) && depthNum > 0 ? { depth: depthNum } : {}),
        ...(Number.isFinite(heightNum) && heightNum > 0 ? { height: heightNum } : {}),
        ...(hoverCoords !== null ? { x: hoverCoords.x, y: hoverCoords.y } : {}),
        updatedAtIso: new Date().toISOString(),
      });
      const msg = `Elemento "${result.createdElement.label}" inserido em X:${result.createdElement.position.x}m Y:${result.createdElement.position.y}m.`;
      onCommitSnapshot?.(result.nextSnapshot, result.createdElement.id, msg);
      setPaletteCustomLabel('');
      setChromeFeedbackTone('ok');
      setChromeFeedback(msg);
    } catch (err) {
      setChromeFeedbackTone('warn');
      setChromeFeedback(err instanceof Error ? err.message : 'Verifique as dimensões informadas.');
    }
  }

  function handleConnectCustomFlow(ev: Event): void {
    ev.preventDefault();
    const resolvedLabel =
      flowLabel.trim() ||
      `${FLOW_KIND_OPTIONS.find((opt) => opt.value === flowKind)?.labelPtBr ?? 'Fluxo'}: ${elementLabelById.get(flowFromId) ?? flowFromId} → ${elementLabelById.get(flowToId) ?? flowToId}`;

    const res = connectCustomRouteFlow(activeRouteFlows, {
      fromElementId: flowFromId,
      toElementId: flowToId,
      category: flowKind,
      labelPtBr: resolvedLabel,
    });
    if (!res.ok) {
      setChromeFeedbackTone('warn');
      setChromeFeedback(res.reasonPtBr);
      return;
    }
    const msg = `Fluxo "${res.createdFlow.label}" conectado no 3D e na Lente Sistêmica 2D.`;
    onChangeRouteFlows?.(res.flows, msg);
    setFlowLabel('');
    setChromeFeedbackTone('ok');
    setChromeFeedback(msg);
  }

  function handleRemoveFlow(flowId: string): void {
    const nextFlows = removeRouteFlowById(activeRouteFlows, flowId);
    onChangeRouteFlows?.(nextFlows, 'Fluxo removido da cena 3D e da Lente 2D.');
  }

  const groupedLens = studioLens === 'systemic_2d' ? (
    <SystemicLens2DPanel
      snapshot={snapshot}
      activeCaseId={effectiveClassicCaseId}
      onSelectShowcaseCase={onSelectShowcaseCase}
      onFocusElementIds={onFocusElementIds}
      beautyScoreReport={beautyReport}
      onClose={() => onChangeStudioLens('3d')}
    />
  ) : null;

  return (
    <div class="studio-chrome-shell" data-ecbyts-studio-layout={layoutMode}>
      <section
        data-ecbyts-panel="cinema-3d-chrome"
        aria-label="Barra de comando 3D, Biblioteca Aberta, Desenho e Mapa de Fluxos 2D"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.4rem',
          padding: '0.35rem 0.65rem',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-subtle)',
          maxWidth: '100%',
          minWidth: 0,
        }}
      >
        {/* SINGLE CLEAN 1-ROW COMMAND BAR (Visible by default — calm, airy, low-density) */}
        <div
          data-ecbyts-command-bar="studio-single-row"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.35rem',
          }}
        >
          {layoutMode !== 'apresentacao' ? (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '0.3rem',
              }}
            >
              {/* Progressive Disclosure 1: Open Library + Unlimited User Cases */}
              <button
                type="button"
                class={isLibraryVisible ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                data-ecbyts-action="toggle-open-library"
                aria-expanded={isLibraryVisible}
                aria-controls="ecbyts-open-library-drawer"
                title="Escolher um modelo pronto de exemplo ou abrir seus projetos salvos"
                onClick={() => {
                  if (isLibraryVisible) {
                    setLibraryDrawerOpen(false);
                    if (isCreatorOpen) setCreatorOpenState(false);
                  } else {
                    setLibraryDrawerOpen(true);
                  }
                }}
              >
                {isEnUi ? `Ready Models (${totalModelsCount}+)` : `Modelos Prontos (${totalModelsCount}+)`} {isLibraryVisible ? '▴' : '▾'}
              </button>

              {/* Compact Segmented Lens Switch */}
              <div
                role="group"
                aria-label={isEnUi ? 'Switch 3D Spatial, 2D Map, and Dual Compare' : 'Alternar visualização 3D Espacial, Mapa 2D e Comparar 2 Projetos'}
                style={{ display: 'inline-flex', gap: '0.18rem', flexWrap: 'wrap' }}
              >
                <button
                  type="button"
                  class={studioLens === '3d' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                  data-ecbyts-action="lens-3d"
                  aria-pressed={studioLens === '3d'}
                  title={isEnUi ? 'View terrain and site infrastructure in 3D' : 'Ver o terreno e os equipamentos em 3D'}
                  onClick={() => onChangeStudioLens('3d')}
                >
                  {isEnUi ? '3D Spatial' : '3D Espacial'}
                </button>
                <button
                  type="button"
                  class={studioLens === 'systemic_2d' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                  data-ecbyts-action="toggle-systemic-2d"
                  aria-pressed={studioLens === 'systemic_2d'}
                  aria-label={isEnUi ? '2D Systemic Map' : 'Mapa 2D (Lente Sistêmica 2D)'}
                  title={isEnUi ? '2D Systemic Map — inspect process & plume links' : 'Mapa 2D (Lente Sistêmica 2D — ver conexões entre áreas e equipamentos)'}
                  onClick={() =>
                    onChangeStudioLens(studioLens === 'systemic_2d' ? '3d' : 'systemic_2d')
                  }
                >
                  {isEnUi ? '2D Map' : 'Mapa 2D'}
                </button>
                <button
                  type="button"
                  class={studioLens === 'dual_ecbt' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                  data-ecbyts-action="lens-dual-ecbt"
                  aria-pressed={studioLens === 'dual_ecbt'}
                  title={isEnUi ? 'Compare two site scenarios side by side' : 'Comparar dois projetos ou cenários lado a lado'}
                  onClick={() =>
                    onChangeStudioLens(studioLens === 'dual_ecbt' ? '3d' : 'dual_ecbt')
                  }
                >
                  {isEnUi ? 'Compare 2' : 'Comparar 2'}
                </button>
              </div>

              {/* Progressive Disclosure 2: Complex 3D Subsurface Geology, Faults & X-Ray */}
              <button
                type="button"
                class={
                  geologyDrawerOpen || subsurfaceUi?.visible
                    ? 'btn btn-primary btn-sm'
                    : 'btn btn-sm'
                }
                data-ecbyts-action="toggle-geology-3d"
                aria-expanded={geologyDrawerOpen}
                aria-controls="ecbyts-geology-3d-drawer"
                title={isEnUi ? 'Inspect 3D stratigraphy, water table, faults, and terrain X-ray' : 'Ver camadas abaixo do solo, lençol freático, falhas e raio-X do terreno'}
                onClick={() => {
                  const nextOpen = !geologyDrawerOpen;
                  setGeologyDrawerOpen(nextOpen);
                  if (nextOpen && !subsurfaceUi?.visible) {
                    onChangeSubsurfaceUi?.({
                      visible: true,
                      terrainOpacity: 0.36,
                      subsurfaceGeology: customizedSubsurfaceModel,
                    });
                  }
                }}
              >
                {isEnUi ? '3D Subsurface' : 'Subsolo 3D'} {geologyDrawerOpen ? '▴' : '▾'}
              </button>

              {/* Progressive Disclosure 3: CAD, Atmosphere, 33-Family Palette & Flow Connector */}
              <button
                type="button"
                class={cadDrawerOpen ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                data-ecbyts-action="toggle-cad-tools"
                aria-expanded={cadDrawerOpen}
                aria-controls="ecbyts-cad-tools-drawer"
                title={isEnUi ? 'Add wells or structures, measure distances, and connect flows' : 'Adicionar poços ou estruturas, medir distâncias, conectar fluxos e ajustar clima'}
                onClick={() => setCadDrawerOpen((v) => !v)}
              >
                {isEnUi ? 'Draw / Add' : 'Desenhar / Adicionar'} {cadDrawerOpen ? '▴' : '▾'}
              </button>

              {/* Progressive Disclosure 4: Live Scannable QR Code Seal Badge */}
              {qrSealSummary && (
                <button
                  type="button"
                  class={qrSealDrawerOpen ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                  data-ecbyts-action="toggle-qr-seal-drawer"
                  aria-expanded={qrSealDrawerOpen}
                  aria-controls="ecbyts-qr-seal-drawer"
                  title={isEnUi ? 'Inspect or issue verifiable ISO 14021 QR Seal' : 'Ver ou emitir Selo QR verificável (ISO 14021)'}
                  onClick={() => setQrSealDrawerOpen((v) => !v)}
                >
                  {isEnUi ? 'QR Seal' : 'Selo QR'} {qrSealDrawerOpen ? '▴' : '▾'}
                </button>
              )}

              {/* Progressive Disclosure 5: Universal Accountability ✓✓ Ciência & What-If */}
              <button
                type="button"
                class={accountabilityHubOpen ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                data-ecbyts-action="toggle-accountability-hub"
                aria-expanded={accountabilityHubOpen}
                title={isEnUi ? 'Record PE / CEnv sign-off (✓✓), run What-If scenarios, and share QR card' : 'Registrar Ciência dos Impactos (✓✓), simular cenários E Se? e compartilhar cartão QR'}
                onClick={() => setAccountabilityHubOpen((v) => !v)}
              >
                {isEnUi ? '✓✓ Sign-off & What-If?' : '✓✓ Ciência & E Se?'} {accountabilityHubOpen ? '▴' : '▾'}
              </button>

              {/* Quick 1-click Free AI Agent Shortcut */}
              {onOpenTab !== undefined && (
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="open-ai-agent-quick"
                  title={isEnUi ? 'Ask the free GDPR/local-first AI engineering assistant' : 'Fazer perguntas ao Assistente IA gratuito com proteção LGPD'}
                  onClick={() => onOpenTab('assistantMarket')}
                >
                  {isEnUi ? 'Ask AI (Free)' : 'Pedir à IA (Grátis)'}
                </button>
              )}

              {/* Regional Regulatory Cartridge Switcher (US EPA · EU 2020/2184 / RIVM / BBodSchV · BR) */}
              {onChangeJurisdiction !== undefined && (
                <select
                  class="select-input"
                  aria-label={isEnUi ? 'Active Regulatory Cartridge' : 'Cartucho Normativo Ativo'}
                  data-ecbyts-select="studio-jurisdiction"
                  value={activeJurisdiction}
                  onChange={(ev) => onChangeJurisdiction(ev.currentTarget.value as JurisdictionId)}
                  style={{
                    padding: '0.2rem 0.48rem',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    borderColor: 'var(--accent-primary)',
                    background: 'rgba(14, 133, 158, 0.14)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="us_epa">US EPA (MCL/RSL · USD)</option>
                  <option value="eu_dwd_dutch_bbodschv">EU (2020/2184 · RIVM · BBodSchV · EUR)</option>
                  <option value="br_conama_cetesb">BR (CONAMA 420 / CETESB · BRL)</option>
                </select>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--accent-primary)' }}>
                {isEnUi ? `Photo Mode — ${snapshot.title}` : `Modo Foto — ${snapshot.title}`}
              </span>
            </div>
          )}

          {/* Right Cluster: 1-click Layout Mode Switcher + Compact Studio Actions + Measured Distance */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '0.32rem',
            }}
          >
            {onChangeLayoutMode !== undefined && (
              <div
                role="group"
                aria-label="Modo de visualização do estúdio"
                data-ecbyts-layout-switcher="true"
                class="studio-layout-switcher"
              >
                {LAYOUT_MODE_OPTIONS.map((opt) => {
                  const isActive = layoutMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      class={isActive ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                      data-ecbyts-layout-mode={opt.id}
                      aria-pressed={isActive}
                      title={opt.titlePtBr}
                      onClick={() => onChangeLayoutMode(opt.id)}
                    >
                      {isEnUi ? opt.labelEn : opt.labelPtBr}
                    </button>
                  );
                })}
              </div>
            )}
            {layoutMode !== 'apresentacao' && topBarExtra}
            {lastMeasuredDistanceM !== null && (
              <span
                data-ecbyts-measured-distance={lastMeasuredDistanceM.toFixed(2)}
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                  fontSize: '0.72rem',
                  padding: '0.1rem 0.4rem',
                  borderRadius: 'var(--radius-pill)',
                  background: 'var(--accent-secondary-soft)',
                  color: 'var(--accent-secondary)',
                  border: '1px solid var(--border-strong)',
                }}
              >
                {lastMeasuredDistanceM.toFixed(2)} m
              </span>
            )}
          </div>
        </div>

      {/* DRAWER 3 (On-Demand): Geologia 3D Complexa, Falhas, Raio-X do Solo & Criação no 3D */}
      {geologyDrawerOpen && (
        <div
          id="ecbyts-geology-3d-drawer"
          data-ecbyts-drawer="geology-3d"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.55rem',
            paddingTop: '0.55rem',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem' }}>
            <button
              type="button"
              class={subsurfaceUi?.visible ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
              data-ecbyts-action="toggle-subsurface-3d-active"
              onClick={() => {
                const nextVisible = !(subsurfaceUi?.visible ?? false);
                onChangeSubsurfaceUi?.({
                  visible: nextVisible,
                  terrainOpacity: nextVisible ? 0.36 : 1,
                  subsurfaceGeology: customizedSubsurfaceModel,
                });
              }}
            >
              {isEnUi
                ? subsurfaceUi?.visible
                  ? '3D Subsurface: ACTIVE'
                  : 'Enable 3D Subsurface'
                : subsurfaceUi?.visible
                  ? 'Subsolo 3D: ATIVO'
                  : 'Ativar Subsolo 3D'}
            </button>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.76rem' }}>
              <span>{isEnUi ? `Terrain X-Ray (${Math.round((subsurfaceUi?.terrainOpacity ?? 1) * 100)}%)` : `Raio-X Terreno (${Math.round((subsurfaceUi?.terrainOpacity ?? 1) * 100)}%)`}</span>
              <input
                type="range"
                min="0.08"
                max="1"
                step="0.04"
                data-ecbyts-control="terrain-xray-opacity"
                value={subsurfaceUi?.terrainOpacity ?? 0.36}
                onInput={(e) =>
                  onChangeSubsurfaceUi?.({
                    visible: true,
                    terrainOpacity: Number(e.currentTarget.value),
                    subsurfaceGeology: customizedSubsurfaceModel,
                  })
                }
              />
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.76rem' }}>
              <input
                type="checkbox"
                checked={subsurfaceUi?.showFaults ?? true}
                onChange={(e) => onChangeSubsurfaceUi?.({ showFaults: e.currentTarget.checked })}
              />
              {isEnUi ? '3D Faults' : 'Falhas 3D'}
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.76rem' }}>
              <input
                type="checkbox"
                checked={subsurfaceUi?.showWaterTable ?? true}
                onChange={(e) => onChangeSubsurfaceUi?.({ showWaterTable: e.currentTarget.checked })}
              />
              {isEnUi ? '3D Water Table' : 'Lençol Freático 3D'}
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.76rem' }}>
              <input
                type="checkbox"
                checked={subsurfaceUi?.showBoreholes3d ?? true}
                onChange={(e) => onChangeSubsurfaceUi?.({ showBoreholes3d: e.currentTarget.checked })}
              />
              {isEnUi ? '3D Boreholes' : 'Sondagens 3D'}
            </label>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.65rem', fontSize: '0.75rem' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span>{isEnUi ? `Dip (${geoDipDeg}°)` : `Mergulho (${geoDipDeg}°)`}</span>
              <input
                type="range"
                min="0"
                max="38"
                step="2"
                value={geoDipDeg}
                onInput={(e) => setGeoDipDeg(Number(e.currentTarget.value))}
              />
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span>{isEnUi ? `Fold (${geoFoldAmpM.toFixed(1)} m)` : `Dobra (${geoFoldAmpM.toFixed(1)} m)`}</span>
              <input
                type="range"
                min="0"
                max="3.5"
                step="0.2"
                value={geoFoldAmpM}
                onInput={(e) => setGeoFoldAmpM(Number(e.currentTarget.value))}
              />
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span>{isEnUi ? `Fault Throw (${geoFaultThrowM.toFixed(1)} m)` : `Rejeito Falha (${geoFaultThrowM.toFixed(1)} m)`}</span>
              <input
                type="range"
                min="0"
                max="5"
                step="0.3"
                value={geoFaultThrowM}
                onInput={(e) => setGeoFaultThrowM(Number(e.currentTarget.value))}
              />
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span>{isEnUi ? 'Fault Hydraulics' : 'Hidráulica Falha'}</span>
              <select
                class="select-input"
                value={geoFaultBehavior}
                onChange={(e) => setGeoFaultBehavior(e.currentTarget.value as FaultHydraulicBehavior)}
                style={{ padding: '0.18rem 0.4rem', fontSize: '0.74rem' }}
              >
                <option value="conduit">{isEnUi ? 'Preferential conduit (24× K)' : 'Conduto preferencial (24× K)'}</option>
                <option value="barrier">{isEnUi ? 'Impermeable barrier (0.02× K)' : 'Barreira impermeável (0,02× K)'}</option>
                <option value="neutral">{isEnUi ? 'Neutral (1× K)' : 'Neutra (1× K)'}</option>
              </select>
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span>{isEnUi ? `X-Cut (${subsurfaceUi?.clipPlaneX === null || subsurfaceUi?.clipPlaneX === undefined ? 'Free' : `${subsurfaceUi.clipPlaneX} m`})` : `Corte X (${subsurfaceUi?.clipPlaneX === null || subsurfaceUi?.clipPlaneX === undefined ? 'Livre' : `${subsurfaceUi.clipPlaneX} m`})`}</span>
              <input
                type="range"
                min="-40"
                max="60"
                step="5"
                value={subsurfaceUi?.clipPlaneX ?? 60}
                onInput={(e) => {
                  const v = Number(e.currentTarget.value);
                  onChangeSubsurfaceUi?.({ clipPlaneX: v >= 58 ? null : v });
                }}
              />
            </label>
          </div>

          <div
            data-ecbyts-control="global-vertical-exaggeration-dp22"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '0.45rem',
              fontSize: '0.75rem',
            }}
          >
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span>
                {isEnUi
                  ? `Vertical Exaggeration (${unifiedScaleSummary.label})`
                  : `Exageração Vertical Única (${unifiedScaleSummary.label})`}
              </span>
              <input
                type="range"
                min={String(GLOBAL_VERTICAL_EXAGGERATION_MIN)}
                max={String(GLOBAL_VERTICAL_EXAGGERATION_MAX)}
                step="0.5"
                data-ecbyts-input="global-vertical-exaggeration-slider"
                aria-label="Exageração Vertical Única sincronizada (terreno, geologia, poços e plumas)"
                value={unifiedScaleSummary.factor}
                onInput={(e) =>
                  onChangeVerticalExaggeration?.(
                    clampGlobalVerticalExaggeration(Number(e.currentTarget.value)),
                  )
                }
              />
            </label>
            <div role="group" aria-label="Presets de Exageração Vertical" style={{ display: 'inline-flex', gap: '0.2rem' }}>
              {GLOBAL_VERTICAL_EXAGGERATION_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  class={
                    Math.abs(unifiedScaleSummary.factor - preset) < 0.05
                      ? 'btn btn-primary btn-sm'
                      : 'btn btn-sm'
                  }
                  data-ecbyts-vertical-preset={`${preset}x`}
                  onClick={() => onChangeVerticalExaggeration?.(preset)}
                >
                  {preset}x
                </button>
              ))}
            </div>
            <span style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
              {isEnUi
                ? 'Unified across terrain, geology, wells, and plumes.'
                : unifiedScaleSummary.summaryPtBr}
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
              {isEnUi ? 'Click-to-create in 3D:' : 'Criar clicando no 3D:'}
            </span>
            {([
              ['none', isEnUi ? 'Navigate (Orbit/Pan)' : 'Navegar (Orbit/Pan)'],
              ['add_well', isEnUi ? '+ Add Well on Click' : '+ Poço no clique'],
              ['add_tank', isEnUi ? '+ Add Tank on Click' : '+ Tanque no clique'],
              ['add_fault', isEnUi ? '+ Fault on Click' : '+ Falha no clique'],
              ['add_lens', isEnUi ? '+ Lens on Click' : '+ Lente no clique'],
              ['draw_section', isEnUi ? "Draw Section A-A' (2 clicks)" : "Desenhar Corte A-A' (2 cliques)"],
            ] as const).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                class={(subsurfaceUi?.cadCreateMode ?? 'none') === mode ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                data-ecbyts-cad-create={mode}
                onClick={() => {
                  if (mode === 'add_fault' || mode === 'add_lens') {
                    onChangeSubsurfaceUi?.({
                      visible: true,
                      terrainOpacity: Math.min(subsurfaceUi?.terrainOpacity ?? 0.36, 0.36),
                      cadCreateMode: mode,
                      subsurfaceGeology: customizedSubsurfaceModel,
                    });
                    setChromeFeedbackTone('ok');
                    setChromeFeedback(
                      mode === 'add_fault'
                        ? 'Modo ativo: clique no terreno 3D para posicionar a Falha Geológica.'
                        : 'Modo ativo: clique no terreno 3D para posicionar a Lente Estratigráfica.',
                    );
                  } else {
                    onChangeSubsurfaceUi?.({ cadCreateMode: mode });
                  }
                }}
              >
                {label}
              </button>
            ))}
            {subsurfaceUi?.customSectionLine && (
              <button
                type="button"
                class="btn btn-sm"
                onClick={() => onChangeSubsurfaceUi?.({ customSectionLine: null })}
              >
                {isEnUi ? "Clear Section A-A'" : "Limpar Corte A-A'"}
              </button>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            <span>
              <strong>{isEnUi ? `Horizons (${customizedSubsurfaceModel.horizons.length}):` : `Camadas (${customizedSubsurfaceModel.horizons.length}):`}</strong>{' '}
              {customizedSubsurfaceModel.horizons
                .map((h) => {
                  const spec = resolveLithologySpec(h.lithologyCode);
                  return `${h.name} (${spec.uscsCode} · Kx=${spec.kxMPerDay} m/d)`;
                })
                .join(' · ')}
            </span>
            <span>
              <strong>{isEnUi ? 'Lenses:' : 'Lentes:'}</strong> {customizedSubsurfaceModel.lenses.length} ·{' '}
              <strong>{isEnUi ? '3D Boreholes:' : 'Sondagens 3D:'}</strong> {customizedSubsurfaceModel.boreholes.length} ·{' '}
              <strong>{isEnUi ? 'Fault×Well/Plume Intersections:' : 'Interseções Falha×Poço/Pluma:'}</strong> {faultIntersections.length}
              {faultIntersections[0]
                ? ` (${
                    faultIntersections[0].riskClassification === 'well_screen_crosses_fault'
                      ? isEnUi ? 'Well screen crosses fault zone' : 'Poço cruza zona da falha'
                      : faultIntersections[0].riskClassification === 'conduit_accelerates_migration'
                        ? isEnUi ? 'Conductive fault accelerates plume' : 'Falha condutora acelera pluma'
                        : faultIntersections[0].riskClassification === 'barrier_blocks_plume'
                          ? isEnUi ? 'Barrier fault retains plume' : 'Falha barreira retém pluma'
                          : isEnUi ? 'Neutral structural intersection' : 'Cruzamento estrutural neutro'
                  })`
                : ''}
            </span>
          </div>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            {isEnUi
              ? 'Camera tip: left-drag to orbit freely (including beneath the surface), right-drag to pan without limits, and scroll to zoom (2 m to 5 km).'
              : 'Dica de câmera: arraste com botão esquerdo para orbitar livremente (inclusive por baixo do solo), botão direito para deslocar (pan) sem limites e rodinha para zoom (2 m a 5 km).'}
          </span>
        </div>
      )}

      {/* DRAWER 4 (On-Demand): Selo ECBYTS com QR Code Escaneável direto no Estúdio 3D */}
      {qrSealDrawerOpen && qrSealSummary && (
        <div
          id="ecbyts-qr-seal-drawer"
          data-ecbyts-drawer="qr-seal"
          style={{
            paddingTop: '0.55rem',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <EcbytsQrSealBadge
            eisSchemaVersion={SEAL_EIS_SCHEMA.core6}
            projectTitle={snapshot.title}
            payloadSha256={drawerRevision?.matching?.registered ? sealRawHash! : ''}
            rawSnapshotSha256={sealRawHash ?? qrSealSummary.payloadSha256}
            snapshot={snapshot}
            hierarchyLevel={drawerRevision ? resolveWorkingSealLevel('draft', drawerRevision) : undefined}
            registrationStatus={drawerRevision?.matching?.registered ? 'cloud_registered' : drawerRevision?.matching ? 'local_signed' : 'local_demo'}
            sealId={drawerRevision?.matching?.registered ? drawerRevision.matching.seal.sealId : null}
            declarantName={drawerRevision?.matching?.seal.declarantName}
            technicalRegistry={drawerRevision?.matching?.seal.technicalRegistryCode}
            eisScore5={qrSealSummary.eisScore5}
            ecbtScore100={qrSealSummary.ecbtScore100}
            coveragePercent={qrSealSummary.coveragePercent}
            l1ViolationCount={qrSealSummary.l1ViolationCount}
            compact
            {...(onOpenSealTab !== undefined ? { onOpenSealTab } : {})}
          />
        </div>
      )}

      {/* DRAWER 1 (On-Demand): Biblioteca Aberta (16+ Modelos & Meus Casos) */}
      {isLibraryVisible && (
        <div
          id="ecbyts-open-library-drawer"
          data-ecbyts-drawer="open-library"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.55rem',
            paddingTop: '0.55rem',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.45rem',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.35rem' }}>
              <span
                data-ecbyts-library-heading="true"
                style={{
                  fontSize: '0.73rem',
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  color: 'var(--text-primary)',
                  marginInlineEnd: '0.25rem',
                }}
              >
                Biblioteca Aberta (16+ Modelos &amp; Meus Casos)
              </span>
              <div
                role="group"
                aria-label="Filtrar modelos por macro-área"
                style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '0.25rem' }}
              >
                {LIBRARY_MACRO_FILTERS.map((group) => {
                  const isSelected = libraryMacroFilter === group.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      class={isSelected ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                      data-ecbyts-library-filter={group.id}
                      aria-pressed={isSelected}
                      onClick={() => setLibraryMacroFilter(group.id)}
                      style={{
                        padding: '0.18rem 0.52rem',
                        fontSize: '0.72rem',
                        borderRadius: 'var(--radius-pill)',
                      }}
                    >
                      {group.labelPtBr}
                    </button>
                  );
                })}
              </div>
            </div>

            <input
              type="search"
              class="text-input"
              data-ecbyts-library-search="true"
              aria-label="Buscar na Biblioteca Aberta de modelos e casos"
              placeholder="Buscar modelos (terras raras, bacia, solar, porto, SST…)"
              value={librarySearchQuery}
              onInput={(ev) => setLibrarySearchQuery(ev.currentTarget.value)}
              style={{
                padding: '0.24rem 0.6rem',
                fontSize: '0.76rem',
                width: 'min(100%, 260px)',
              }}
            />
          </div>

          <div
            role="group"
            aria-label="Biblioteca Aberta (16+ Modelos & Meus Casos) em 1 clique"
            data-ecbyts-showcase-strip="true"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '0.35rem',
            }}
          >
            {filteredReferenceModels.length > 0 ? (
              filteredReferenceModels.map((entry) => {
                const isActive = effectiveModelId === entry.caseId;
                return (
                  <button
                    key={entry.caseId}
                    type="button"
                    class={isActive ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                    data-ecbyts-showcase-pill={entry.caseId}
                    data-ecbyts-macro-group={entry.macroGroup}
                    aria-pressed={isActive}
                    title={`${entry.badgePtBr} — ${entry.subtitlePtBr}`}
                    onClick={() => handleSelectReferenceModel(entry)}
                    style={{
                      borderRadius: 'var(--radius-pill)',
                      padding: '0.24rem 0.62rem',
                      fontSize: '0.74rem',
                    }}
                  >
                    {entry.titlePtBr}
                  </button>
                );
              })
            ) : (
              <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                Nenhum modelo encontrado para &ldquo;{librarySearchQuery}&rdquo; — use{' '}
                <strong>+ Novo Caso Livre / Por Texto</strong> abaixo.
              </span>
            )}
          </div>

          {/* Unlimited User Cases Bar (Meus Casos) */}
          <div
            data-ecbyts-panel="user-cases-bar"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.45rem',
              paddingTop: '0.45rem',
              borderTop: '1px solid var(--border-subtle)',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.4rem',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.35rem' }}>
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                    color: 'var(--accent-primary)',
                  }}
                >
                  Meus Casos ({userCases.length})
                </span>
                <button
                  type="button"
                  class={isCreatorOpen ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                  data-ecbyts-action="toggle-custom-case-creator"
                  aria-expanded={isCreatorOpen}
                  onClick={() => setCreatorOpenState(!isCreatorOpen)}
                >
                  + Novo Caso Livre / Por Texto
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="save-current-case"
                  onClick={handleSaveCurrentCase}
                >
                  Salvar Atual em Meus Casos
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="clone-remix-case"
                  onClick={() => handleRemixSource()}
                >
                  Clonar (Remix)
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="export-user-case-json"
                  onClick={() => handleExportCaseBundle()}
                >
                  Exportar .ecbt.json
                </button>
              </div>
              {userCases.length === 0 && (
                <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                  Sem limites: crie ou clone qualquer setor (hospital, vinícola, aeroporto…).
                </span>
              )}
            </div>

            {filteredUserCases.length > 0 && (
              <div
                data-ecbyts-user-cases-list="true"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                {filteredUserCases.map((record) => {
                  const isActive = effectiveModelId === record.caseId;
                  return (
                    <div
                      key={record.caseId}
                      data-ecbyts-user-case={record.caseId}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.2rem',
                        padding: '0.16rem 0.25rem 0.16rem 0.55rem',
                        borderRadius: 'var(--radius-pill)',
                        border: isActive
                          ? '1px solid var(--accent-primary)'
                          : '1px solid var(--border-subtle)',
                        background: isActive
                          ? 'var(--accent-secondary-soft)'
                          : 'var(--bg-surface-elevated)',
                        fontSize: '0.74rem',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => handleLoadSavedUserCase(record)}
                        style={{
                          background: 'transparent',
                          border: 0,
                          padding: '0.1rem 0.25rem',
                          cursor: 'pointer',
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                        }}
                        title={`Abrir caso "${record.title}" (${record.customSectorLabel})`}
                      >
                        {record.title}
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm"
                        data-ecbyts-user-case-remix={record.caseId}
                        title="Clonar (Remix)"
                        onClick={() => handleRemixSource(record)}
                        style={{ padding: '0.12rem 0.4rem', fontSize: '0.68rem' }}
                      >
                        Remix
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm"
                        data-ecbyts-user-case-export={record.caseId}
                        title="Exportar .ecbt.json"
                        onClick={() => handleExportCaseBundle(record)}
                        style={{ padding: '0.12rem 0.4rem', fontSize: '0.68rem' }}
                      >
                        .ecbt.json
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm"
                        data-ecbyts-user-case-delete={record.caseId}
                        title="Excluir de Meus Casos"
                        onClick={() => handleDeleteSavedCase(record.caseId, record.title)}
                        style={{ padding: '0.12rem 0.4rem', fontSize: '0.68rem' }}
                      >
                        Excluir
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Inline Open-Case Creator */}
            {isCreatorOpen && (
              <form
                data-ecbyts-panel="custom-case-creator"
                onSubmit={handleCreateCustomCaseFromText}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                  gap: '0.5rem',
                  padding: '0.65rem 0.75rem',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--accent-primary)',
                  background: 'var(--bg-surface-elevated)',
                }}
              >
                <label class="control-field">
                  <span class="control-label">Título do Empreendimento</span>
                  <input
                    class="text-input"
                    data-ecbyts-input="custom-case-title"
                    placeholder="Ex.: Hospital Regional Verde"
                    value={newCaseTitle}
                    onInput={(ev) => setNewCaseTitle(ev.currentTarget.value)}
                    style={{ padding: '0.32rem 0.55rem', fontSize: '0.8rem' }}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">Setor livre</span>
                  <input
                    class="text-input"
                    data-ecbyts-input="custom-case-sector"
                    placeholder="Ex.: Hospital, Vinícola, Aeroporto"
                    value={newCaseSector}
                    onInput={(ev) => setNewCaseSector(ev.currentTarget.value)}
                    style={{ padding: '0.32rem 0.55rem', fontSize: '0.8rem' }}
                  />
                </label>
                <label class="control-field" style={{ gridColumn: '1 / -1' }}>
                  <span class="control-label">Descrição opcional em texto (gera 3D + fluxos)</span>
                  <input
                    class="text-input"
                    data-ecbyts-input="custom-case-description"
                    placeholder="Ex.: Galpão, solar, BESS, ETE com clarificador, 2 poços, floresta e sensor IoT"
                    value={newCaseDescription}
                    onInput={(ev) => setNewCaseDescription(ev.currentTarget.value)}
                    style={{ padding: '0.32rem 0.55rem', fontSize: '0.8rem' }}
                  />
                </label>
                <div
                  style={{
                    gridColumn: '1 / -1',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: '0.45rem',
                  }}
                >
                  <button
                    type="submit"
                    class="btn btn-primary btn-sm"
                    data-ecbyts-action="submit-custom-case"
                  >
                    Gerar Gêmeo 3D e Salvar em Meus Casos
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm"
                    onClick={() => setCreatorOpenState(false)}
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* DRAWER 2 (On-Demand): Ferramentas CAD 3D, Paleta 33 Famílias & Conector de Fluxos */}
      {cadDrawerOpen && (
        <div
          id="ecbyts-cad-tools-drawer"
          data-ecbyts-drawer="cad-tools"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
            paddingTop: '0.5rem',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <div
            role="toolbar"
            data-ecbyts-toolbar="cinema-cad-controls"
            aria-label="Ferramentas CAD 3D, Paleta 33 Famílias e camadas cinematográficas"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '0.3rem',
            }}
          >
            <button
              type="button"
              class={cadToolMode === 'select' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
              data-ecbyts-cad-tool="select"
              aria-pressed={cadToolMode === 'select'}
              onClick={() => onChangeCadToolMode('select')}
            >
              Selecionar
            </button>
            <button
              type="button"
              class={cadToolMode === 'move_snap' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
              data-ecbyts-cad-tool="move_snap"
              aria-pressed={cadToolMode === 'move_snap'}
              onClick={() => onChangeCadToolMode('move_snap')}
            >
              Mover (Snap 2m)
            </button>
            <button
              type="button"
              class={cadToolMode === 'measure' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
              data-ecbyts-cad-tool="measure"
              aria-pressed={cadToolMode === 'measure'}
              onClick={() => onChangeCadToolMode('measure')}
            >
              Medir 3D
            </button>
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-cad-action="add-well"
              onClick={onAddWell}
            >
              + Poço
            </button>
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-cad-action="add-structure"
              onClick={onAddStructure}
            >
              + Estrutura
            </button>
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-cad-action="add-fault"
              onClick={triggerAddFaultFeature}
            >
              + Falha
            </button>
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-cad-action="add-lens"
              onClick={triggerAddLensFeature}
            >
              + Lente
            </button>
            <button
              type="button"
              class={effectiveVertexEditActive ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
              data-ecbyts-cad-tool="edit_vertices"
              aria-pressed={effectiveVertexEditActive}
              onClick={() => setVertexEditState(!effectiveVertexEditActive)}
            >
              Vértices / XYZ
            </button>
            <button
              type="button"
              class={paletteDrawerOpen ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
              data-ecbyts-cad-action="toggle-element-palette"
              aria-expanded={paletteDrawerOpen}
              onClick={() => setPaletteDrawerOpen((v) => !v)}
            >
              + Paleta 3D (33 Famílias / Livre)
            </button>
            <button
              type="button"
              class={flowDrawerOpen ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
              data-ecbyts-cad-action="toggle-flow-connector"
              aria-expanded={flowDrawerOpen}
              onClick={() => setFlowDrawerOpen((v) => !v)}
            >
              + Conectar Fluxo A→B
            </button>
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-cad-action="undo"
              disabled={!canUndo}
              onClick={onUndo}
            >
              Desfazer
            </button>
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-cad-action="redo"
              disabled={!canRedo}
              onClick={onRedo}
            >
              Refazer
            </button>
            <button
              type="button"
              class={firstPersonMode ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
              data-ecbyts-cad-toggle="first-person"
              aria-pressed={firstPersonMode}
              onClick={onToggleFirstPersonMode}
            >
              1ª Pessoa (WASD)
            </button>
            <button
              type="button"
              class={showVoxels ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
              data-ecbyts-cad-toggle="voxels"
              aria-pressed={showVoxels}
              onClick={onToggleShowVoxels}
            >
              Voxels
            </button>
            <button
              type="button"
              class={showCrossSection ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
              data-ecbyts-cad-toggle="cross-section"
              aria-pressed={showCrossSection}
              onClick={onToggleShowCrossSection}
            >
              Corte Geológico
            </button>
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontSize: '0.74rem',
                color: 'var(--text-secondary)',
                fontWeight: 600,
                marginInlineStart: '0.25rem',
              }}
            >
              <span>Atmosfera</span>
              <select
                class="select-input"
                data-ecbyts-control="atmosphere-preset"
                aria-label="Selecionar atmosfera 3D"
                value={atmospherePreset}
                onChange={(ev) =>
                  onChangeAtmospherePreset(ev.currentTarget.value as CinemaAtmospherePreset)
                }
                style={{
                  padding: '0.2rem 0.42rem',
                  fontSize: '0.74rem',
                }}
              >
                {ATMOSPHERE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.labelPtBr}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{modeHint}</span>

          {/* Sub-Drawer: Open 33-Family Element Palette */}
          {paletteDrawerOpen && (
            <form
              data-ecbyts-panel="open-element-palette"
              onSubmit={handleInsertPaletteElement}
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                gap: '0.45rem',
                padding: '0.6rem 0.75rem',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-strong)',
                background: 'var(--bg-surface-elevated)',
              }}
            >
              <label class="control-field" style={{ gridColumn: 'span 2' }}>
                <span class="control-label">Tipo de Elemento 3D (Paleta &amp; 33 Famílias)</span>
                <select
                  class="select-input"
                  data-ecbyts-input="palette-preset"
                  value={selectedPresetId}
                  onChange={(ev) => handleSelectPalettePreset(ev.currentTarget.value)}
                  style={{ padding: '0.28rem 0.5rem', fontSize: '0.78rem' }}
                >
                  <optgroup label="Modelos Prontos da Paleta Universal (17)">
                    {UNIVERSAL_ELEMENT_PALETTE.map((preset) => (
                      <option key={preset.presetId} value={preset.presetId}>
                        {preset.labelPtBr} ({preset.categoryLabelPtBr})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Catálogo Completo — 33 Famílias 3D">
                    {OPEN_ASSET_FAMILIES_33.map((fam) => (
                      <option key={fam} value={fam}>
                        {formatAssetFamily33PtBr(fam)}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </label>

              <label class="control-field">
                <span class="control-label">Rótulo (opcional)</span>
                <input
                  class="text-input"
                  data-ecbyts-input="palette-label"
                  placeholder="Ex.: Clarificador Sul #2"
                  value={paletteCustomLabel}
                  onInput={(ev) => setPaletteCustomLabel(ev.currentTarget.value)}
                  style={{ padding: '0.28rem 0.5rem', fontSize: '0.78rem' }}
                />
              </label>

              <label class="control-field">
                <span class="control-label">Largura (m)</span>
                <input
                  class="text-input"
                  data-ecbyts-input="palette-width"
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={paletteWidth}
                  onInput={(ev) => setPaletteWidth(ev.currentTarget.value)}
                  style={{ padding: '0.28rem 0.5rem', fontSize: '0.78rem' }}
                />
              </label>

              <label class="control-field">
                <span class="control-label">Profund. (m)</span>
                <input
                  class="text-input"
                  data-ecbyts-input="palette-depth"
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={paletteDepth}
                  onInput={(ev) => setPaletteDepth(ev.currentTarget.value)}
                  style={{ padding: '0.28rem 0.5rem', fontSize: '0.78rem' }}
                />
              </label>

              <label class="control-field">
                <span class="control-label">Altura (m)</span>
                <input
                  class="text-input"
                  data-ecbyts-input="palette-height"
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={paletteHeight}
                  onInput={(ev) => setPaletteHeight(ev.currentTarget.value)}
                  style={{ padding: '0.28rem 0.5rem', fontSize: '0.78rem' }}
                />
              </label>

              <div
                style={{
                  gridColumn: '1 / -1',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.45rem',
                }}
              >
                <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                  {activePresetMeta?.descriptionPtBr ??
                    'Escolha qualquer família 3D e defina rótulo e dimensões em metros.'}
                </span>
                <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                  <button
                    type="submit"
                    class="btn btn-primary btn-sm"
                    data-ecbyts-action="insert-palette-element"
                  >
                    + Elemento 3D
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm"
                    onClick={() => setPaletteDrawerOpen(false)}
                  >
                    Fechar
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Sub-Drawer: Open Flow Connector (A -> B) */}
          {flowDrawerOpen && (
            <form
              data-ecbyts-panel="open-flow-connector"
              onSubmit={handleConnectCustomFlow}
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                gap: '0.45rem',
                padding: '0.6rem 0.75rem',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-strong)',
                background: 'var(--bg-surface-elevated)',
              }}
            >
              <label class="control-field">
                <span class="control-label">Origem (A)</span>
                <select
                  class="select-input"
                  data-ecbyts-input="flow-from"
                  value={flowFromId}
                  onChange={(ev) => setFlowFromId(ev.currentTarget.value)}
                  style={{ padding: '0.28rem 0.5rem', fontSize: '0.78rem' }}
                >
                  {snapshot.elements.map((el) => (
                    <option key={el.id} value={el.id}>
                      {el.label}
                    </option>
                  ))}
                </select>
              </label>

              <label class="control-field">
                <span class="control-label">Destino (B)</span>
                <select
                  class="select-input"
                  data-ecbyts-input="flow-to"
                  value={flowToId}
                  onChange={(ev) => setFlowToId(ev.currentTarget.value)}
                  style={{ padding: '0.28rem 0.5rem', fontSize: '0.78rem' }}
                >
                  {snapshot.elements.map((el) => (
                    <option key={el.id} value={el.id}>
                      {el.label}
                    </option>
                  ))}
                </select>
              </label>

              <label class="control-field">
                <span class="control-label">Tipo de Fluxo</span>
                <select
                  class="select-input"
                  data-ecbyts-input="flow-kind"
                  value={flowKind}
                  onChange={(ev) => setFlowKind(ev.currentTarget.value as RouteFlowCategory)}
                  style={{ padding: '0.28rem 0.5rem', fontSize: '0.78rem' }}
                >
                  {FLOW_KIND_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.labelPtBr}
                    </option>
                  ))}
                </select>
              </label>

              <label class="control-field">
                <span class="control-label">Rótulo do Fluxo</span>
                <input
                  class="text-input"
                  data-ecbyts-input="flow-label"
                  placeholder="Ex.: Reúso tratado (80 m³/h)"
                  value={flowLabel}
                  onInput={(ev) => setFlowLabel(ev.currentTarget.value)}
                  style={{ padding: '0.28rem 0.5rem', fontSize: '0.78rem' }}
                />
              </label>

              <div
                style={{
                  gridColumn: '1 / -1',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.4rem',
                }}
              >
                <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                  Fluxos ativos: <strong>{activeRouteFlows.length}</strong> (3D ↔ Lente 2D).
                </span>
                <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                  <button
                    type="submit"
                    class="btn btn-primary btn-sm"
                    data-ecbyts-action="submit-custom-flow"
                  >
                    Conectar Fluxo A→B
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm"
                    onClick={() => setFlowDrawerOpen(false)}
                  >
                    Fechar
                  </button>
                </div>
              </div>

              {activeRouteFlows.length > 0 && (
                <div
                  data-ecbyts-panel="active-route-flows-list"
                  style={{
                    gridColumn: '1 / -1',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.3rem',
                    paddingTop: '0.35rem',
                    borderTop: '1px solid var(--border-subtle)',
                  }}
                >
                  {activeRouteFlows.map((flow) => {
                    const styleMeta = SYSTEMIC_STREAM_STYLES[flow.streamKind];
                    return (
                      <span
                        key={flow.id}
                        data-ecbyts-route-flow={flow.id}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          padding: '0.16rem 0.45rem',
                          borderRadius: 'var(--radius-pill)',
                          border: `1px solid ${styleMeta.colorHex}`,
                          background: 'var(--bg-surface)',
                          fontSize: '0.72rem',
                        }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            width: '0.45rem',
                            height: '0.45rem',
                            borderRadius: '999px',
                            backgroundColor: styleMeta.colorHex,
                          }}
                        />
                        <span>{flow.label}</span>
                        <button
                          type="button"
                          class="btn btn-sm"
                          onClick={() => handleRemoveFlow(flow.id)}
                          style={{ padding: '0.05rem 0.35rem', fontSize: '0.66rem' }}
                          title="Remover fluxo"
                        >
                          ×
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
            </form>
          )}
        </div>
      )}

      {/* Local Non-Blocking Feedback */}
      {chromeFeedback.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          data-ecbyts-chrome-feedback="true"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            padding: '0.3rem 0.6rem',
            borderRadius: 'var(--radius-sm)',
            border:
              chromeFeedbackTone === 'ok'
                ? '1px solid var(--status-compliant-border)'
                : '1px solid var(--status-alert-border)',
            background:
              chromeFeedbackTone === 'ok'
                ? 'var(--status-compliant-bg)'
                : 'var(--status-alert-bg)',
            color:
              chromeFeedbackTone === 'ok'
                ? 'var(--status-compliant-text)'
                : 'var(--status-alert-text)',
            fontSize: '0.74rem',
            fontWeight: 600,
          }}
        >
          <span>{chromeFeedback}</span>
          <button
            type="button"
            class="btn btn-sm"
            onClick={() => setChromeFeedback('')}
            style={{ padding: '0.08rem 0.38rem', fontSize: '0.68rem' }}
          >
            OK
          </button>
        </div>
      )}

      {/* Compact Scenario Highlight Strip (shown only when a reference model is active) */}
      {activeReferenceEntry !== null && (
        <div
          data-ecbyts-panel="showcase-scenario-card"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.45rem',
            padding: '0.38rem 0.65rem',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--status-compliant-border)',
            background: 'var(--status-compliant-bg)',
            fontSize: '0.75rem',
          }}
        >
          <strong
            style={{
              fontFamily: 'var(--font-mono)',
              color: 'var(--status-compliant-text)',
              fontSize: '0.76rem',
            }}
          >
            {isEnUi
              ? `+${formatCompactCurrencyForJurisdiction(activeReferenceEntry.scenarioHighlight.tenYearBalanceBrl, activeJurisdiction)} / 10yr · ${activeReferenceEntry.scenarioHighlight.co2eAbatementTonYr.toLocaleString('en-US')} t CO₂e/yr · ${
                  activeJurisdiction === 'eu_dwd_dutch_bbodschv'
                    ? 'EU 2020/2184 · RIVM · BBodSchV 2023 · GDPR Local-First · MPE 96% VOCs retained'
                    : 'US EPA MCL/RSL · ASTM E1527-21 · MPE Vapor Capture: 96% VOCs retained'
                }`
              : `${formatCompactBrlPtBr(activeReferenceEntry.scenarioHighlight.tenYearBalanceBrl)} / 10a · ${formatIntegerPtBr(activeReferenceEntry.scenarioHighlight.co2eAbatementTonYr)} t CO₂e/ano · ${activeReferenceEntry.executiveMetrics.primaryKpiLabelPtBr}: ${activeReferenceEntry.executiveMetrics.primaryKpiValuePtBr}`}
          </strong>
          <span
            data-ecbyts-showcase-disclaimer="true"
            style={{
              color: 'var(--text-muted)',
              fontSize: '0.7rem',
            }}
          >
            {isEnUi
              ? 'Illustrative fictional contaminated-site digital twin scenario for soil & groundwater demonstration; not a real facility.'
              : activeReferenceEntry.isFictionalDisclaimerPtBr}
          </span>
        </div>
      )}

      {/* Conditional 2D Systemic Flow Lens + Live Synchronized Custom Flows */}
      {studioLens === 'systemic_2d' && (
        <>
          {showDeclaredRoutes && <DeclaredProcessRoutes snapshot={snapshot} flows={activeRouteFlows}
            onFocus={onFocusElementIds} onClose={() => onChangeStudioLens('3d')}
            onConnect={onChangeRouteFlows ? () => { setCadDrawerOpen(true); setFlowDrawerOpen(true); } : undefined}
            onRemove={onChangeRouteFlows ? handleRemoveFlow : undefined} />}
          {showDeclaredRoutes ? <details open={familiesOpen} onToggle={event => setFamiliesOpen(event.currentTarget.open)}><summary>Explorar agrupamento por famílias</summary>
            {familiesOpen && groupedLens}
          </details> : groupedLens}
          {!showDeclaredRoutes && activeRouteFlows.length > 0 && (
            <div
              data-ecbyts-panel="systemic-2d-custom-flows"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.4rem',
                padding: '0.55rem 0.75rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-surface-elevated)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.4rem',
                }}
              >
                <strong style={{ fontSize: '0.8rem' }}>
                  Fluxos Conectados na Cena ({activeRouteFlows.length}) — Sincronizados 3D ↔ 2D
                </strong>
                <button
                  type="button"
                  class="btn btn-sm"
                  onClick={() => {
                    setCadDrawerOpen(true);
                    setFlowDrawerOpen(true);
                  }}
                >
                  + Conectar Fluxo A→B
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                {activeRouteFlows.map((flow) => {
                  const styleMeta = SYSTEMIC_STREAM_STYLES[flow.streamKind];
                  const fromName = elementLabelById.get(flow.fromElementId) ?? flow.fromElementId;
                  const toName = elementLabelById.get(flow.toElementId) ?? flow.toElementId;
                  return (
                    <span
                      key={flow.id}
                      data-ecbyts-2d-flow={flow.id}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.18rem 0.5rem',
                        borderRadius: 'var(--radius-pill)',
                        border: `1px solid ${styleMeta.colorHex}`,
                        background: 'var(--bg-surface)',
                        fontSize: '0.74rem',
                      }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: '0.48rem',
                          height: '0.48rem',
                          borderRadius: '999px',
                          backgroundColor: styleMeta.colorHex,
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => onFocusElementIds?.([flow.fromElementId, flow.toElementId])}
                        style={{
                          background: 'transparent',
                          border: 0,
                          padding: 0,
                          cursor: 'pointer',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <strong>{fromName}</strong> → <strong>{toName}</strong>: {flow.label}
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm"
                        onClick={() => handleRemoveFlow(flow.id)}
                        style={{ padding: '0.05rem 0.35rem', fontSize: '0.68rem' }}
                        title="Remover fluxo"
                      >
                        ×
                      </button>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
      </section>

      {/* LAZY CONTEXTUAL CAD VERTEX / XYZ FLOATING BAR (0px when inactive -> AT-203 safe) */}
      {effectiveVertexEditActive && selectedTwinElement !== null && (
        LoadedCadVertexBar ? (
          <LoadedCadVertexBar
            key={selectedTwinElement.id}
            active={effectiveVertexEditActive}
            element={selectedTwinElement}
            onApplyElement={handleApplyCadVertexElement}
            onClose={() => setVertexEditState(false)}
          />
        ) : (
          <div
            class="viewport-cad-vertex-bar"
            role="status"
            data-ecbyts-panel="cad-vertex-edit-loading"
            style={{
              padding: '0.45rem 0.7rem',
              marginTop: '0.35rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-strong)',
              background: 'var(--bg-surface-elevated)',
              fontSize: '0.76rem',
            }}
          >
            Carregando editor CAD de Vértices / XYZ...
          </div>
        )
      )}

      {/* MAIN 3D STUDIO / DUAL COMPARISON BODY (Passed from App.tsx) */}
      {children}

      {/* INTERACTIVE 4D TIMELINE PLAYER BAR (Realizado ◀───●───▶ Hoje ───▶ A Realizar) */}
      {layoutMode !== 'apresentacao' && (
        <StudioTimeline4dBar
          snapshot={snapshot}
          acknowledgmentCount={recordedAcknowledgments.length}
          onOpenAccountabilityHub={() => setAccountabilityHubOpen((v) => !v)}
        />
      )}

      {/* ON-DEMAND UNIVERSAL ACCOUNTABILITY, ✓✓ CIÊNCIA, WHAT-IF & WHATSAPP FEED HUB */}
      {accountabilityHubOpen && layoutMode !== 'apresentacao' && (
        <div
          id="ecbyts-accountability-hub-drawer"
          data-ecbyts-drawer="accountability-hub"
        >
          <AccountabilityTimelineHubPanel
            snapshot={snapshot}
            {...(qrSealSummary?.payloadSha256 ? { snapshotSha256: qrSealSummary.payloadSha256 } : {})}
            initialAcknowledgments={recordedAcknowledgments}
            onAcknowledgmentRecorded={(rec) =>
              setRecordedAcknowledgments((prev) => [...prev, rec])
            }
            onClose={() => setAccountabilityHubOpen(false)}
          />
        </div>
      )}

      {/* ON-DEMAND WORKBENCH DRAWER (Physically below the 3D scene) */}
      {workbenchSection !== null && layoutMode !== 'apresentacao' && (
        <div
          id="ecbyts-visual-workbench-drawer"
          data-ecbyts-drawer="visual-workbench"
        >
          <StudioVisualWorkbenchPanel
            snapshot={snapshot}
            selectedElementId={selectedElementId}
            activeOrgName={activeOrg.name}
            onChangeActiveOrg={(orgName, roleLabel) =>
              setActiveOrg({ name: orgName, role: roleLabel })
            }
            onSelectElement={(id) => onFocusElementIds?.([id])}
            {...(onCommitSnapshot !== undefined ? { onCommitSnapshot } : {})}
            {...(onOpenTab !== undefined ? { onOpenTab } : {})}
            initialSection={workbenchSection}
            onClose={() => {
              setWorkbenchSection(null);
              if (layoutMode === 'analise') {
                onChangeLayoutMode?.('trabalho');
              }
            }}
          />
        </div>
      )}

      {/* BOTTOM STATUS BAR (Physically docked below the 3D scene — single XYZ readout + camera presets + workbench launchers) */}
      {layoutMode !== 'apresentacao' && (
        <div class="studio-bottom-dock" data-ecbyts-live-coords="true">
          <StudioBottomStatusBar
            snapshot={snapshot}
            activeOrgName={activeOrg.name}
            activeOrgRole={activeOrg.role}
            {...(qrSealSummary?.payloadSha256 ? { digestHex: qrSealSummary.payloadSha256 } : {})}
            hoverCoords={displayedCoords}
            activeSection={workbenchSection}
            onOpenWorkbenchSection={(sec) =>
              setWorkbenchSection((prev) => (prev === sec ? null : sec))
            }
            {...(onSelectCameraPreset !== undefined ? { onSelectCameraPreset } : {})}
          />
        </div>
      )}
    </div>
  );
}
