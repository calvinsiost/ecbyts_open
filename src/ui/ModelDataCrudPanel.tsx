// AGPL-3.0-only - Clean-room Visual Data Editor, Friendly File Dropzone & Scenarios (S0/S1/S2) for ecbyts-zero.
// Zero DOM window globals, zero any, zero em/en-dashes, zero pictographic emojis.

import type { ComponentChildren, FunctionComponent } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  PORT_VALUE_STATES,
  type AnalyticalObservation,
  type ElementPortDirection,
  type ElementPortMedium,
  type ElementTypedPortSpec,
  type EntityDataOrigin,
  type NitrateChemicalBasis,
  type ObservationVerdict,
  type PortValueState,
  type RegulatoryMatrix,
  type SnapshotEpistemicClass,
  type SoilLandUseSubcategory,
  type SupportedLocale,
  type TwinElement,
  type TwinElementFamily,
  type TwinProjectSnapshot,
} from '../contracts/types.ts';
import type {
  DetectedSourceFormat,
  DetectedTableOrientation,
  TuplaxRealExtractionResult,
} from '../domain/realSpreadsheetPdfTuplaxExtractor.ts';
import { getShellUiCopy } from '../i18n/shellUiCopy.ts';
import { localizeDemoLabelForIntl } from '../i18n/intlStudioStrings.ts';
import {
  NORMATIVE_CRITERIA,
  canonicalizeSubstanceKey,
  extractImplicitChemicalBasis,
} from '../domain/normativeCatalog.ts';
import {
  evaluateObservationsForJurisdiction,
  formatCompactCurrencyForJurisdiction,
  getCriteriaForJurisdiction,
  resolveJurisdictionForLocale,
  type InternationalJurisdictionId,
} from '../domain/internationalNormativeCartridges.ts';
import {
  UNIFIED_ETL_LAB_PROFILES,
  convertEnvironmentalUnitSafe,
  type UnifiedEtlStagingPreview,
} from '../domain/scientificTwinVisualAndPluginEngine.ts';
import { computeVerifiedModelScoresAndOds } from '../domain/stampsRoutesLicensesSanitationEngine.ts';
import {
  createOpenParameterObservation,
  deleteProjectObservation,
  parseMeasuredConcentrationInput,
  type ExtendedEnvironmentalMatrix,
} from '../domain/userCustomCasesEngine.ts';
import {
  buildArchetypeRefFromEntry,
  buildUniversalArchetypeRegistry,
  buildVisualSpecFromArchetype,
  evaluateInOut3dNetwork,
  validateElementHierarchy,
  wouldCreateHierarchyCycle,
} from '../domain/universalArchetypeAndInOutEngine.ts';
import { CollapsibleSection } from './CollapsibleRegions.tsx';
import type { InOut3dAndWellProfilePanelProps } from './InOut3dAndWellProfilePanel.tsx';

export type ModelDataSubTabId = 'elements' | 'observations' | 'import' | 'scenarios';
export type ComparativeScenarioId = 'S0' | 'S1' | 'S2';

export interface ProjectScenarioWorkspaceState {
  readonly projectId: string;
  readonly activeScenarioId: ComparativeScenarioId;
  readonly baseS0: TwinProjectSnapshot;
  readonly s1: TwinProjectSnapshot | null;
  readonly s2: TwinProjectSnapshot | null;
}

export interface ModelDataCrudPanelProps {
  readonly locale: SupportedLocale;
  readonly jurisdictionId?: InternationalJurisdictionId;
  readonly snapshot: TwinProjectSnapshot;
  readonly projectTitlePtBr: string;
  readonly verticalLabelPtBr: string;
  readonly verdicts: readonly ObservationVerdict[];
  readonly isReadOnly: boolean;
  readonly notice: { readonly tone: 'ok' | 'warn' | 'danger'; readonly text: string } | null;
  readonly onDismissNotice: () => void;
  readonly onNotify: (tone: 'ok' | 'warn' | 'danger', text: string) => void;
  readonly onCommitModelSnapshot: (nextSnapshot: TwinProjectSnapshot, feedbackPtBr: string) => void;
  readonly onFocusElementIn3d: (elementId: string) => void;
  readonly onExportObservationsCsv: () => void;
  readonly etlStagingPreview: UnifiedEtlStagingPreview | null;
  readonly etlProfileId: string;
  readonly onChangeEtlProfileId: (profileId: string) => void;
  readonly etlRawText: string;
  readonly onChangeEtlRawText: (rawText: string) => void;
  readonly onApplyEtlStaging: () => void;
  readonly onFileInputChange: (ev: Event) => void;
  readonly onDropFile: (file: File) => void;
  readonly scenarioState: ProjectScenarioWorkspaceState;
  readonly onUpdateScenarioState: (
    nextState: ProjectScenarioWorkspaceState,
    nextActiveSnapshot: TwinProjectSnapshot,
    feedbackPtBr: string,
  ) => void;
  readonly isDemoContaminated?: boolean;
  readonly onPromoteDemoToCleanProject?: () => void;
  readonly legacyIntakeSlot?: ComponentChildren;
  readonly advancedImportSlot?: ComponentChildren;
}

interface ElementTypeOption {
  readonly optionKey: string;
  readonly family: TwinElementFamily;
  readonly labelPtBr: string;
  readonly labelEn: string;
  readonly labelEs: string;
  readonly defaultDims: { readonly width: number; readonly depth: number; readonly height: number };
  readonly defaultZ: number;
  readonly assemblyKind: string;
}

const ELEMENT_TYPE_OPTIONS: readonly ElementTypeOption[] = Object.freeze([
  {
    optionKey: 'monitoring_well',
    family: 'monitoring_well',
    labelPtBr: 'Poço de Monitoramento',
    labelEn: 'Monitoring Well',
    labelEs: 'Pozo de Monitoreo',
    defaultDims: { width: 1.6, depth: 1.6, height: 9 },
    defaultZ: -9,
    assemblyKind: 'monitoring_wellhead',
  },
  {
    optionKey: 'tank',
    family: 'engineered_structure',
    labelPtBr: 'Tanque / Reservatório',
    labelEn: 'Tank / Reservoir',
    labelEs: 'Tanque / Reservorio',
    defaultDims: { width: 10, depth: 10, height: 5 },
    defaultZ: 0,
    assemblyKind: 'storage_tank',
  },
  {
    optionKey: 'ete_eta',
    family: 'engineered_structure',
    labelPtBr: 'Estrutura / Edificação',
    labelEn: 'Structure / Building',
    labelEs: 'Estructura / Edificación',
    defaultDims: { width: 14, depth: 12, height: 5.5 },
    defaultZ: 0,
    assemblyKind: 'water_treatment_plant',
  },
  {
    optionKey: 'water_body',
    family: 'water_body',
    labelPtBr: 'Corpo Hídrico / Lagoa',
    labelEn: 'Water Body / Basin',
    labelEs: 'Cuerpo Hídrico / Laguna',
    defaultDims: { width: 20, depth: 14, height: 3 },
    defaultZ: -1.5,
    assemblyKind: 'polishing_lagoon',
  },
  {
    optionKey: 'iot_sensor',
    family: 'iot_sensor',
    labelPtBr: 'Sensor / Estação Automática',
    labelEn: 'Sensor / Automated Station',
    labelEs: 'Sensor / Estación Automática',
    defaultDims: { width: 2, depth: 2, height: 3.5 },
    defaultZ: 2,
    assemblyKind: 'iot_telemetry_mast',
  },
  {
    optionKey: 'emission_source',
    family: 'emission_source',
    labelPtBr: 'Fonte de Emissão / Biogás',
    labelEn: 'Emission Source / Flare',
    labelEs: 'Fuente de Emisión / Biogás',
    defaultDims: { width: 4.5, depth: 4.5, height: 8 },
    defaultZ: 0,
    assemblyKind: 'biogas_flare',
  },
  {
    optionKey: 'sensitive_receptor',
    family: 'sensitive_receptor',
    labelPtBr: 'Receptor Sensível',
    labelEn: 'Sensitive Receptor',
    labelEs: 'Receptor Sensible',
    defaultDims: { width: 6, depth: 6, height: 3 },
    defaultZ: 0,
    assemblyKind: 'river_outfall_receptor',
  },
  {
    optionKey: 'contaminant_plume',
    family: 'contaminant_plume',
    labelPtBr: 'Pluma / Zona de Atenção',
    labelEn: 'Plume / Screening Zone',
    labelEs: 'Pluma / Zona de Atención',
    defaultDims: { width: 16, depth: 12, height: 3.5 },
    defaultZ: -5,
    assemblyKind: 'contaminant_plume_zone',
  },
  {
    optionKey: 'soil_stratum',
    family: 'soil_stratum',
    labelPtBr: 'Camada de Solo / Rocha',
    labelEn: 'Soil / Rock Stratum',
    labelEs: 'Estrato de Suelo / Roca',
    defaultDims: { width: 60, depth: 50, height: 10 },
    defaultZ: -5,
    assemblyKind: 'aquifer_stratum',
  },
]);

const MATRIX_OPTIONS: readonly {
  readonly id: ExtendedEnvironmentalMatrix;
  readonly labelPtBr: string;
  readonly labelEn: string;
  readonly labelEs: string;
}[] = Object.freeze([
  { id: 'groundwater', labelPtBr: 'Água subterrânea', labelEn: 'Groundwater', labelEs: 'Agua subterránea' },
  { id: 'surface_water_effluent', labelPtBr: 'Água superficial / Efluente', labelEn: 'Surface Water / Effluent', labelEs: 'Agua superficial / Efluente' },
  { id: 'soil_industrial', labelPtBr: 'Solo industrial', labelEn: 'Industrial Soil', labelEs: 'Suelo industrial' },
  { id: 'soil_residential', labelPtBr: 'Solo residencial', labelEn: 'Residential Soil', labelEs: 'Suelo residencial' },
  { id: 'soil_agricultural', labelPtBr: 'Solo agrícola', labelEn: 'Agricultural / Garden Soil', labelEs: 'Suelo agrícola / Huerta' },
  { id: 'ambient_air_emission', labelPtBr: 'Ar / Emissão atmosférica', labelEn: 'Ambient Air / Emission', labelEs: 'Aire / Emisión atmosférica' },
]);

const COMMON_SUBSTANCES_FALLBACK_PT: readonly string[] = Object.freeze([
  'Benzeno',
  'Tolueno',
  'Etilbenzeno',
  'Xilenos Totais',
  'Nitrato',
  'Chumbo',
  'Arsênio',
  'Cromo VI',
  'Níquel',
  'Naftaleno',
  'Benzo(a)pireno',
  'DBO',
  'DQO',
  'Nitrogênio Amoniacal',
  'Fósforo Total',
  'pH',
]);

const COMMON_SUBSTANCES_FALLBACK_INTL: readonly string[] = Object.freeze([
  'Benzene',
  'Toluene',
  'Ethylbenzene',
  'Xylenes (Total)',
  'Trichloroethylene (TCE)',
  'Tetrachloroethylene (PCE)',
  'Nitrate (as N)',
  'Nitrate (as NO3)',
  'Lead',
  'Arsenic',
  'Chromium (VI)',
  'Mercury (Elemental)',
  'Cadmium',
  'Nickel',
  'Naphthalene',
  'Benzo(a)pyrene',
  'Vinyl Chloride',
]);

function formatPtBrNumber(val: number, useComma = true): string {
  if (!Number.isFinite(val)) return '0';
  const rounded = Math.round(val * 1000) / 1000;
  return useComma ? String(rounded).replace('.', ',') : String(rounded);
}

function parseLocaleNumber(raw: string): number | null {
  const clean = raw.replace(/\s+/g, '').replace(',', '.');
  if (clean.length === 0) return null;
  const n = Number(clean);
  return Number.isFinite(n) ? n : null;
}

function formatElementFamilyLocalized(el: TwinElement, langFamily: 'pt' | 'es' | 'en'): string {
  if (/(mata|floresta|bosque|viveiro)/i.test(el.label)) {
    return langFamily === 'pt'
      ? 'Fragmento de Mata / Vegetação'
      : langFamily === 'es'
        ? 'Fragmento Forestal / Vegetación'
        : 'Forest / Vegetation Patch';
  }
  const kind = String(el.attributes?.assemblyKind ?? '');
  if (el.family === 'engineered_structure') {
    if (/tank|ust|bess/i.test(kind)) {
      return langFamily === 'pt' ? 'Tanque / Reservatório' : langFamily === 'es' ? 'Tanque / Reservorio' : 'Tank / Reservoir';
    }
    return langFamily === 'pt' ? 'Estrutura / Edificação' : langFamily === 'es' ? 'Estructura / Edificación' : 'Structure / Building';
  }
  switch (el.family) {
    case 'monitoring_well':
      return langFamily === 'pt' ? 'Poço' : langFamily === 'es' ? 'Pozo' : 'Monitoring Well';
    case 'water_body':
      return langFamily === 'pt' ? 'Corpo Hídrico' : langFamily === 'es' ? 'Cuerpo Hídrico' : 'Water Body';
    case 'iot_sensor':
      return 'Sensor';
    case 'emission_source':
      return langFamily === 'pt' ? 'Fonte de Emissão' : langFamily === 'es' ? 'Fuente de Emisión' : 'Emission Source';
    case 'sensitive_receptor':
      return langFamily === 'pt' ? 'Receptor Sensível' : langFamily === 'es' ? 'Receptor Sensible' : 'Sensitive Receptor';
    case 'contaminant_plume':
      return langFamily === 'pt' ? 'Pluma / Zona de Risco' : langFamily === 'es' ? 'Pluma / Zona de Riesgo' : 'Plume / Screening Zone';
    case 'soil_stratum':
      return langFamily === 'pt' ? 'Camada de Solo / Rocha' : langFamily === 'es' ? 'Estrato de Suelo / Roca' : 'Soil / Rock Stratum';
    default:
      return langFamily === 'pt' ? 'Elemento 3D' : langFamily === 'es' ? 'Elemento 3D' : '3D Element';
  }
}

interface EditablePortDraft {
  readonly key: string;
  readonly portId: string;
  readonly label: string;
  readonly direction: ElementPortDirection;
  readonly medium: ElementPortMedium;
  readonly unitSi: string;
  readonly valueText: string;
  readonly state: PortValueState;
  readonly connectedElementId: string;
  readonly connectedPortId: string;
  readonly updatedAtUtc?: string | null;
  readonly sourceRef?: string | null;
}

const PORT_DIRECTION_OPTIONS: readonly ElementPortDirection[] = Object.freeze([
  'in',
  'out',
  'bidirectional',
]);

const PORT_MEDIUM_OPTIONS: readonly ElementPortMedium[] = Object.freeze([
  'water',
  'air',
  'soil',
  'energy',
  'mass',
  'waste',
  'signal',
  'custom',
]);

function portsToEditableDrafts(
  ports: readonly ElementTypedPortSpec[] | undefined,
  useCommaDecimal: boolean,
): readonly EditablePortDraft[] {
  if (!ports || ports.length === 0) return [];
  return ports.map((p, idx) => ({
    key: `port-${idx}-${p.portId}`,
    portId: p.portId,
    label: p.label,
    direction: p.direction,
    medium: p.medium,
    unitSi: p.unitSi,
    valueText:
      p.value !== null && Number.isFinite(p.value)
        ? formatPtBrNumber(p.value, useCommaDecimal)
        : '',
    state: p.state,
    connectedElementId: p.connectedElementId ?? '',
    connectedPortId: p.connectedPortId ?? '',
    ...(p.updatedAtUtc !== undefined ? { updatedAtUtc: p.updatedAtUtc } : {}),
    ...(p.sourceRef !== undefined ? { sourceRef: p.sourceRef } : {}),
  }));
}

function editableDraftsToPorts(
  drafts: readonly EditablePortDraft[],
): readonly ElementTypedPortSpec[] {
  const result: ElementTypedPortSpec[] = [];
  for (let i = 0; i < drafts.length; i += 1) {
    const d = drafts[i];
    if (!d) continue;
    const portId = d.portId.trim() || `port_${i + 1}`;
    const label = d.label.trim() || portId;
    const unitSi = d.unitSi.trim() || 'adim';
    const parsedVal = parseLocaleNumber(d.valueText);
    const connEl = d.connectedElementId.trim();
    const connPort = connEl.length > 0 ? d.connectedPortId.trim() : '';
    result.push(
      Object.freeze({
        portId,
        label,
        direction: d.direction,
        medium: d.medium,
        unitSi,
        value: parsedVal,
        state: d.state,
        connectedElementId: connEl.length > 0 ? connEl : null,
        connectedPortId: connEl.length > 0 && connPort.length > 0 ? connPort : null,
        ...(d.updatedAtUtc !== undefined ? { updatedAtUtc: d.updatedAtUtc } : {}),
        ...(d.sourceRef !== undefined ? { sourceRef: d.sourceRef } : {}),
      }),
    );
  }
  return Object.freeze(result);
}

function resolveOptionKeyForFamily(family: TwinElementFamily, assemblyHint?: string): string {
  if (family === 'engineered_structure') {
    if (assemblyHint && /tank|ust|uasb/i.test(assemblyHint)) return 'tank';
    return 'ete_eta';
  }
  return family;
}

function resolveOptionKeyForElement(el: TwinElement): string {
  if (el.family === 'engineered_structure') {
    const kind = String(el.visualSpec?.assemblyArchetype ?? el.attributes?.assemblyKind ?? '');
    if (/tank|ust/i.test(kind)) return 'tank';
    return 'ete_eta';
  }
  return el.family;
}

function formatMatrixLocalized(matrix: RegulatoryMatrix, langFamily: 'pt' | 'es' | 'en'): string {
  switch (matrix) {
    case 'groundwater':
      return langFamily === 'pt' ? 'Água subterrânea' : langFamily === 'es' ? 'Agua subterránea' : 'Groundwater';
    case 'surface_water_effluent':
    case 'surface_water':
    case 'effluent':
      return langFamily === 'pt' ? 'Água superficial / Efluente' : langFamily === 'es' ? 'Agua superficial / Efluente' : 'Surface Water / Effluent';
    case 'soil_industrial':
      return langFamily === 'pt' ? 'Solo industrial' : langFamily === 'es' ? 'Suelo industrial' : 'Industrial Soil';
    case 'soil_residential':
      return langFamily === 'pt' ? 'Solo residencial' : langFamily === 'es' ? 'Suelo residencial' : 'Residential Soil';
    case 'soil_agricultural':
      return langFamily === 'pt' ? 'Solo agrícola' : langFamily === 'es' ? 'Suelo agrícola' : 'Agricultural Soil';
    case 'ambient_air_emission':
      return langFamily === 'pt' ? 'Ar / Emissão' : langFamily === 'es' ? 'Aire / Emisión' : 'Ambient Air';
    default:
      return String(matrix).replace(/_/g, ' ');
  }
}

function resolveFriendlySubstanceName(
  substanceKey: string,
  substanceNameByKey: ReadonlyMap<string, string>,
): string {
  const direct = substanceNameByKey.get(substanceKey);
  if (direct) return direct;
  const canon = canonicalizeSubstanceKey(substanceKey);
  const byCanon = substanceNameByKey.get(canon);
  if (byCanon) return byCanon;
  return substanceKey.replace(/_/g, ' ');
}

function toExtendedMatrix(matrix: RegulatoryMatrix): ExtendedEnvironmentalMatrix {
  switch (matrix) {
    case 'groundwater':
      return 'groundwater';
    case 'surface_water_effluent':
    case 'surface_water':
    case 'effluent':
      return 'surface_water_effluent';
    case 'soil_industrial':
      return 'soil_industrial';
    case 'soil_residential':
      return 'soil_residential';
    case 'soil_agricultural':
      return 'soil_agricultural';
    case 'ambient_air_emission':
      return 'ambient_air_emission';
    default:
      return 'groundwater';
  }
}

function slugifyElementId(label: string, existingIds: ReadonlySet<string>): string {
  const base = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 26) || 'elemento';
  let candidate = `el-${base}`;
  let idx = 2;
  while (existingIds.has(candidate)) {
    candidate = `el-${base}-${idx}`;
    idx += 1;
  }
  return candidate;
}

const TUPLAX_SUPPORTED_EXT_RE = /\.(xlsx|pdf|csv|tsv|txt)$/i;

function formatTuplaxFormatPtBr(fmt: DetectedSourceFormat): string {
  switch (fmt) {
    case 'xlsx':
      return 'XLSX';
    case 'pdf':
      return 'PDF';
    case 'csv_tsv':
    default:
      return 'CSV/TSV';
  }
}

function formatTuplaxOrientationPtBr(orientation: DetectedTableOrientation): string {
  switch (orientation) {
    case 'transposed':
      return 'Transposta';
    case 'double_header':
      return 'Cabeçalho Duplo';
    case 'standard':
    default:
      return 'Padrão';
  }
}

function normalizeMatchToken(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function summarizeScenarioMetrics(
  snap: TwinProjectSnapshot,
  jurisdictionId: InternationalJurisdictionId,
): {
  readonly elementsCount: number;
  readonly observationsCount: number;
  readonly legalAlertsCount: number;
  readonly ecbtScore100: number;
  readonly eisScore5: number;
  readonly netValueBrl: number;
} {
  const verdicts = evaluateObservationsForJurisdiction(snap.observations, jurisdictionId);
  const legalAlertsCount = verdicts.filter(
    (v) => v.status === 'alert_vp' || v.status === 'exceeded_vi',
  ).length;
  const verified = computeVerifiedModelScoresAndOds(snap);
  return {
    elementsCount: snap.elements.length,
    observationsCount: snap.observations.length,
    legalAlertsCount,
    ecbtScore100: Math.round(Math.max(0, Math.min(100, verified.ecbtReadiness1000 / 10))),
    eisScore5: Math.round(verified.eisScore5 * 100) / 100,
    netValueBrl: verified.netValueBrl,
  };
}

function formatCurrentQuarterLabel(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const quarter = Math.floor(now.getUTCMonth() / 3) + 1;
  return `${year}-Q${quarter}`;
}

function resolveDefaultCampaignCode(
  snapshot: TwinProjectSnapshot,
  now: Date = new Date(),
): string {
  let latestCampaign: string | null = null;
  let latestMs = Number.NEGATIVE_INFINITY;
  for (const obs of snapshot.observations) {
    const code = obs.campaignCode.trim();
    if (!code) continue;
    const parsedMs = obs.sampledAtIso ? Date.parse(obs.sampledAtIso) : Number.NaN;
    if (Number.isFinite(parsedMs)) {
      if (parsedMs >= latestMs) {
        latestMs = parsedMs;
        latestCampaign = code;
      }
    } else if (latestCampaign === null) {
      latestCampaign = code;
    }
  }
  return latestCampaign ?? formatCurrentQuarterLabel(now);
}

function formatArchetypeLabelPtBr(raw: string): string {
  return raw
    .replace(/\bPoco\b/g, 'Poço')
    .replace(/\bpoco\b/g, 'poço')
    .replace(/\bEstacao\b/g, 'Estação')
    .replace(/\bReservatorio\b/g, 'Reservatório')
    .replace(/\bHidrico\b/g, 'Hídrico')
    .replace(/\bEmissao\b/g, 'Emissão')
    .replace(/\bSensivel\b/g, 'Sensível')
    .replace(/\bGeologica\b/g, 'Geológica')
    .replace(/\bEstratigrafica\b/g, 'Estratigráfica')
    .replace(/\bContaminacao\b/g, 'Contaminação')
    .replace(/\bEdificacao\b/g, 'Edificação')
    .replace(/\bVegetacao\b/g, 'Vegetação')
    .replace(/\bArea\b/g, 'Área')
    .replace(/\bAgua\b/g, 'Água');
}

export function ModelDataCrudPanel({
  locale,
  jurisdictionId,
  snapshot,
  projectTitlePtBr,
  verticalLabelPtBr,
  verdicts,
  isReadOnly,
  notice,
  onDismissNotice,
  onNotify,
  onCommitModelSnapshot,
  onFocusElementIn3d,
  onExportObservationsCsv,
  etlStagingPreview,
  etlProfileId,
  onChangeEtlProfileId,
  etlRawText,
  onChangeEtlRawText,
  onApplyEtlStaging,
  onFileInputChange,
  onDropFile,
  scenarioState,
  onUpdateScenarioState,
  isDemoContaminated,
  onPromoteDemoToCleanProject,
  legacyIntakeSlot,
  advancedImportSlot,
}: ModelDataCrudPanelProps) {
  const copy = useMemo(() => getShellUiCopy(locale), [locale]);
  const langFamily: 'pt' | 'es' | 'en' = locale.startsWith('pt')
    ? 'pt'
    : locale.startsWith('es')
      ? 'es'
      : 'en';
  const useCommaDecimal = langFamily === 'pt' || langFamily === 'es';
  const effectiveJurisdiction: InternationalJurisdictionId = useMemo(
    () => jurisdictionId ?? resolveJurisdictionForLocale(locale),
    [jurisdictionId, locale],
  );
  const [activeSubTab, setActiveSubTab] = useState<ModelDataSubTabId>('elements');

  // Unified Archetype SSOT, Hierarchy & In-Out 3D SI state
  const archetypeRegistry = useMemo(() => buildUniversalArchetypeRegistry(), []);
  const hierarchyStatus = useMemo(
    () => validateElementHierarchy(snapshot.elements),
    [snapshot.elements],
  );
  const inOutSummary = useMemo(
    () => evaluateInOut3dNetwork(snapshot.elements),
    [snapshot.elements],
  );

  // Sub-tab 1: Elementos 3D CRUD state
  const [elementSearch, setElementSearch] = useState<string>('');
  const [showNewElementForm, setShowNewElementForm] = useState<boolean>(false);
  const [newElName, setNewElName] = useState<string>('');
  const [newElTypeKey, setNewElTypeKey] = useState<string>('monitoring_well');
  const [newElArchetypeId, setNewElArchetypeId] = useState<string>('core_monitoring_well');
  const [newElParentId, setNewElParentId] = useState<string>('');
  const [newElIsContainer, setNewElIsContainer] = useState<boolean>(false);
  const [newElPorts, setNewElPorts] = useState<readonly EditablePortDraft[]>(() =>
    portsToEditableDrafts(
      archetypeRegistry.instantiateDefaultPorts('core_monitoring_well'),
      useCommaDecimal,
    ),
  );
  const [showNewElPortsEditor, setShowNewElPortsEditor] = useState<boolean>(false);
  const [newElX, setNewElX] = useState<string>('12');
  const [newElY, setNewElY] = useState<string>('-8');
  const [newElZ, setNewElZ] = useState<string>('-9');
  const [newElW, setNewElW] = useState<string>(() => (useCommaDecimal ? '1,6' : '1.6'));
  const [newElD, setNewElD] = useState<string>(() => (useCommaDecimal ? '1,6' : '1.6'));
  const [newElH, setNewElH] = useState<string>('9');

  const [editingElId, setEditingElId] = useState<string | null>(null);
  const [editElName, setEditElName] = useState<string>('');
  const [editElTypeKey, setEditElTypeKey] = useState<string>('monitoring_well');
  const [editElArchetypeId, setEditElArchetypeId] = useState<string>('');
  const [editElParentId, setEditElParentId] = useState<string>('');
  const [editElIsContainer, setEditElIsContainer] = useState<boolean>(false);
  const [editElPorts, setEditElPorts] = useState<readonly EditablePortDraft[]>([]);
  const [showEditElPortsEditor, setShowEditElPortsEditor] = useState<boolean>(false);
  const [editElX, setEditElX] = useState<string>('0');
  const [editElY, setEditElY] = useState<string>('0');
  const [editElZ, setEditElZ] = useState<string>('0');
  const [editElW, setEditElW] = useState<string>('2');
  const [editElD, setEditElD] = useState<string>('2');
  const [editElH, setEditElH] = useState<string>('4');
  const [confirmDeleteElId, setConfirmDeleteElId] = useState<string | null>(null);
  const [portDraftSeq, setPortDraftSeq] = useState<number>(100);

  // Reset transient hierarchy/edit/port drafts when project or scenario changes
  useEffect(() => {
    setEditingElId(null);
    setConfirmDeleteElId(null);
    setEditElPorts([]);
    setShowEditElPortsEditor(false);
    setNewElParentId('');
    setShowNewElPortsEditor(false);
    const currentArch = archetypeRegistry.getById(newElArchetypeId);
    setNewElIsContainer(currentArch?.isContainerDefault ?? false);
    setNewElPorts(
      portsToEditableDrafts(
        archetypeRegistry.instantiateDefaultPorts(newElArchetypeId),
        useCommaDecimal,
      ),
    );
  }, [snapshot.projectId, scenarioState.activeScenarioId]);

  // Lazy collapsible In-Out 3D SI & NBR 15495-1 Well Profile panel
  const [showInOutWellPanel, setShowInOutWellPanel] = useState<boolean>(false);
  const [LazyInOutWellPanel, setLazyInOutWellPanel] =
    useState<FunctionComponent<InOut3dAndWellProfilePanelProps> | null>(null);

  useEffect(() => {
    if (!showInOutWellPanel || LazyInOutWellPanel) return undefined;
    let mounted = true;
    void import('./InOut3dAndWellProfilePanel.tsx')
      .then((mod) => {
        if (mounted) {
          setLazyInOutWellPanel(() => mod.InOut3dAndWellProfilePanel);
        }
      })
      .catch(() => {
        if (mounted) {
          onNotify(
            'warn',
            langFamily === 'pt'
              ? 'Não foi possível carregar o painel de Portas In-Out 3D e Perfil de Poço.'
              : 'Could not load the Typed In-Out 3D & Well Profile panel.',
          );
        }
      });
    return () => {
      mounted = false;
    };
  }, [showInOutWellPanel, LazyInOutWellPanel, langFamily, onNotify]);

  // Sub-tab 2: Medições & Laudos CRUD state
  const [obsSearch, setObsSearch] = useState<string>('');
  const [showNewObsForm, setShowNewObsForm] = useState<boolean>(false);
  const [newObsElId, setNewObsElId] = useState<string>(snapshot.elements[0]?.id ?? '');
  const [newObsSubstance, setNewObsSubstance] = useState<string>(() =>
    langFamily === 'pt' ? 'Benzeno' : langFamily === 'es' ? 'Benceno' : 'Benzene',
  );
  const [newObsValue, setNewObsValue] = useState<string>(() => (useCommaDecimal ? '4,5' : '4.5'));
  const [newObsUnit, setNewObsUnit] = useState<string>('ug/L');
  const [newObsMatrix, setNewObsMatrix] = useState<ExtendedEnvironmentalMatrix>('groundwater');
  const [newObsBelowLq, setNewObsBelowLq] = useState<boolean>(false);
  const [newObsCampaign, setNewObsCampaign] = useState<string>(() =>
    resolveDefaultCampaignCode(snapshot),
  );
  const [newObsChemicalBasis, setNewObsChemicalBasis] = useState<'' | NitrateChemicalBasis>('');
  const [newObsLandUse, setNewObsLandUse] = useState<'' | SoilLandUseSubcategory>('');

  const [editingObsId, setEditingObsId] = useState<string | null>(null);
  const [editObsElId, setEditObsElId] = useState<string>('');
  const [editObsSubstance, setEditObsSubstance] = useState<string>('');
  const [editObsValue, setEditObsValue] = useState<string>('');
  const [editObsUnit, setEditObsUnit] = useState<string>('ug/L');
  const [editObsMatrix, setEditObsMatrix] = useState<ExtendedEnvironmentalMatrix>('groundwater');
  const [editObsBelowLq, setEditObsBelowLq] = useState<boolean>(false);
  const [editObsCampaign, setEditObsCampaign] = useState<string>('');
  const [editObsChemicalBasis, setEditObsChemicalBasis] = useState<'' | NitrateChemicalBasis>('');
  const [editObsLandUse, setEditObsLandUse] = useState<'' | SoilLandUseSubcategory>('');
  const [confirmDeleteObsId, setConfirmDeleteObsId] = useState<string | null>(null);

  // Sub-tab 3: Importar Arquivo state (incl. lazy TUPLAx real PDF/XLSX/CSV extractor)
  const [dropzoneHover, setDropzoneHover] = useState<boolean>(false);
  const [tuplaxLoadingFile, setTuplaxLoadingFile] = useState<string | null>(null);
  const [tuplaxStaging, setTuplaxStaging] = useState<{
    readonly fileName: string;
    readonly result: TuplaxRealExtractionResult;
  } | null>(null);
  const [unitConvValue, setUnitConvValue] = useState<string>(() => (useCommaDecimal ? '24,5' : '24.5'));
  const [unitConvFrom, setUnitConvFrom] = useState<string>('ug/L');
  const [unitConvTo, setUnitConvTo] = useState<string>('mg/L');

  // Keep untouched form defaults synchronized when user switches interface language live
  useEffect(() => {
    setNewObsSubstance((prev) => {
      if (prev === 'Benzeno' || prev === 'Benceno' || prev === 'Benzene') {
        return langFamily === 'pt' ? 'Benzeno' : langFamily === 'es' ? 'Benceno' : 'Benzene';
      }
      return prev;
    });
    setNewObsValue((prev) =>
      prev === '4,5' || prev === '4.5' ? (useCommaDecimal ? '4,5' : '4.5') : prev,
    );
    setNewElW((prev) =>
      prev === '1,6' || prev === '1.6' ? (useCommaDecimal ? '1,6' : '1.6') : prev,
    );
    setNewElD((prev) =>
      prev === '1,6' || prev === '1.6' ? (useCommaDecimal ? '1,6' : '1.6') : prev,
    );
    setUnitConvValue((prev) =>
      prev === '24,5' || prev === '24.5' ? (useCommaDecimal ? '24,5' : '24.5') : prev,
    );
  }, [langFamily, useCommaDecimal]);

  async function handleIncomingTuplaxFile(file: File): Promise<void> {
    if (!TUPLAX_SUPPORTED_EXT_RE.test(file.name)) {
      onDropFile(file);
      return;
    }
    setTuplaxLoadingFile(file.name);
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const isTextTabular = /\.(csv|tsv|txt)$/i.test(file.name);
      const textContent = isTextTabular ? await file.text() : undefined;
      const mod = await import('../domain/realSpreadsheetPdfTuplaxExtractor.ts');
      const result = await mod.extractLabObservationsWithTuplax({
        fileName: file.name,
        bytes,
        textContent,
      });
      if (
        isTextTabular &&
        result.observations.length === 0 &&
        result.nullCellsCount === 0 &&
        result.skippedRows.length === 0 &&
        result.warnings.length === 0
      ) {
        onDropFile(file);
        return;
      }
      setTuplaxStaging({ fileName: file.name, result });
      setActiveSubTab('import');
      if (result.observations.length > 0) {
        onNotify(
          'ok',
          langFamily === 'pt'
            ? `Prévia TUPLAx pronta (${formatTuplaxFormatPtBr(result.formatDetected)}): ${result.observations.length} amostra(s) extraída(s), ${result.nullCellsCount} célula(s) NULL preservada(s) sem virar zero.`
            : `TUPLAx preview ready (${formatTuplaxFormatPtBr(result.formatDetected)}): ${result.observations.length} sample(s) extracted, ${result.nullCellsCount} NULL cell(s) preserved.`,
        );
      } else {
        onNotify(
          'warn',
          result.warnings[0] ??
            (langFamily === 'pt'
              ? `Nenhuma leitura analítica tabular encontrada em "${file.name}". Verifique os avisos na prévia TUPLAx.`
              : `No tabular analytical observations found in "${file.name}".`),
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      onNotify(
        'danger',
        langFamily === 'pt'
          ? `Falha na extração TUPLAx de "${file.name}": ${msg}`
          : `TUPLAx extraction error on "${file.name}": ${msg}`,
      );
    } finally {
      setTuplaxLoadingFile(null);
    }
  }

  function handleSmartFileInputChange(ev: Event): void {
    const input = ev.currentTarget as HTMLInputElement | null;
    const files = input?.files;
    if (!files || files.length === 0) return;
    const first = files[0];
    if (files.length === 1 && first && TUPLAX_SUPPORTED_EXT_RE.test(first.name)) {
      void handleIncomingTuplaxFile(first);
      input.value = '';
      return;
    }
    onFileInputChange(ev);
  }

  async function handleApplyTuplaxStaging(): Promise<void> {
    if (!tuplaxStaging) return;
    if (isReadOnly) {
      onNotify(
        'warn',
        langFamily === 'pt'
          ? 'Modo somente leitura: crie ou promova para rascunho antes de aplicar.'
          : 'Read-only mode: create or promote to an editable draft before applying.',
      );
      return;
    }
    const { fileName, result } = tuplaxStaging;
    if (result.observations.length === 0) {
      onNotify(
        'warn',
        result.requiresUnitConfirmation
          ? langFamily === 'pt'
            ? 'Unidade ausente ou não reconhecida na planilha/laudo: confirme a unidade física antes de aplicar.'
            : 'Missing or unrecognized physical unit in spreadsheet/report: confirm unit before applying.'
          : langFamily === 'pt'
            ? 'Não há medições extraídas prontas para aplicar ao modelo.'
            : 'No extracted observations ready to apply.',
      );
      return;
    }

    const mod = await import('../domain/realSpreadsheetPdfTuplaxExtractor.ts');
    const applied = mod.applyTuplaxExtractionToSnapshot(snapshot, result, fileName);
    setTuplaxStaging(null);
    onCommitModelSnapshot(
      applied.nextSnapshot,
      langFamily === 'pt'
        ? `${applied.appendedCount} medição(ões) real(is) de "${fileName}" aplicada(s) (origem lab_edd_merkle${applied.addedElementsCount > 0 ? `, +${applied.addedElementsCount} ponto(s) 3D` : ''}${applied.fromSandbox ? ', projeto promovido para Rascunho Real limpo' : ''}).`
        : `${applied.appendedCount} lab observation(s) from "${fileName}" applied (${applied.addedElementsCount > 0 ? `+${applied.addedElementsCount} 3D point(s), ` : ''}lab_edd_merkle).`,
    );
  }

  const substanceCatalog = useMemo(() => {
    const activeCriteria =
      langFamily === 'pt' && effectiveJurisdiction === 'br_conama_cetesb'
        ? NORMATIVE_CRITERIA
        : getCriteriaForJurisdiction(effectiveJurisdiction);
    const nameByKey = new Map<string, string>();
    const names = new Set<string>(
      langFamily === 'pt' ? COMMON_SUBSTANCES_FALLBACK_PT : COMMON_SUBSTANCES_FALLBACK_INTL,
    );
    for (const c of activeCriteria) {
      if (!nameByKey.has(c.substanceKey)) {
        nameByKey.set(c.substanceKey, c.substanceName);
      }
      names.add(c.substanceName);
    }
    return {
      nameByKey,
      datalistNames: Array.from(names).sort((a, b) => a.localeCompare(b, locale)),
    };
  }, [effectiveJurisdiction, langFamily, locale]);

  const displayElementLabel = (rawLabel: string): string =>
    langFamily === 'en' ? localizeDemoLabelForIntl(rawLabel, true) : rawLabel;

  const elementLabelById = useMemo(() => {
    const map = new Map<string, string>();
    for (const el of snapshot.elements) {
      map.set(el.id, displayElementLabel(el.label));
    }
    return map;
  }, [snapshot.elements, langFamily]);

  const computedJurisdictionVerdicts = useMemo(
    () => evaluateObservationsForJurisdiction(snapshot.observations, effectiveJurisdiction),
    [snapshot.observations, effectiveJurisdiction],
  );

  const verdictByObsId = useMemo(() => {
    const map = new Map<string, ObservationVerdict>();
    const sourceVerdicts =
      effectiveJurisdiction === 'br_conama_cetesb' && verdicts.length === snapshot.observations.length
        ? verdicts
        : computedJurisdictionVerdicts;
    for (const v of sourceVerdicts) {
      map.set(v.observationId, v);
    }
    return map;
  }, [verdicts, computedJurisdictionVerdicts, effectiveJurisdiction, snapshot.observations.length]);

  const filteredElements = useMemo(() => {
    const q = elementSearch.trim().toLowerCase();
    if (!q) return snapshot.elements;
    return snapshot.elements.filter(
      (el) =>
        displayElementLabel(el.label).toLowerCase().includes(q) ||
        el.label.toLowerCase().includes(q) ||
        formatElementFamilyLocalized(el, langFamily).toLowerCase().includes(q) ||
        el.id.toLowerCase().includes(q),
    );
  }, [snapshot.elements, elementSearch, langFamily]);

  const filteredObservations = useMemo(() => {
    const q = obsSearch.trim().toLowerCase();
    if (!q) return snapshot.observations;
    return snapshot.observations.filter((obs) => {
      const elName = (elementLabelById.get(obs.elementId) ?? obs.elementId).toLowerCase();
      const subName = resolveFriendlySubstanceName(
        obs.substanceKey,
        substanceCatalog.nameByKey,
      ).toLowerCase();
      return (
        elName.includes(q) ||
        subName.includes(q) ||
        obs.substanceKey.toLowerCase().includes(q) ||
        obs.campaignCode.toLowerCase().includes(q)
      );
    });
  }, [snapshot.observations, obsSearch, elementLabelById, substanceCatalog.nameByKey]);

  const stagedTableRows = useMemo(() => {
    if (!etlStagingPreview) return [];
    const gk = etlStagingPreview.gatekeeper;
    const all = [...gk.admit, ...gk.admitWithCaveat, ...gk.quarantine];
    return all.map((entry) => {
      const rec = entry.record;
      const triageLabel =
        rec.censored === true
          ? langFamily === 'en' ? '<LOQ' : '<LQ'
          : entry.bucket === 'admit'
            ? copy.triageAdmit
            : entry.bucket === 'admitWithCaveat'
              ? copy.triageCaveat
              : copy.triageQuarantine;
      const triageTone =
        entry.bucket === 'admit'
          ? 'compliant'
          : entry.bucket === 'admitWithCaveat'
            ? 'alert_vp'
            : 'exceeded_vi';
      const valText =
        rec.censored === true
          ? `<${formatPtBrNumber(rec.detectionLimit ?? rec.numericValue ?? 0, useCommaDecimal)}`
          : rec.numericValue !== null
            ? formatPtBrNumber(rec.numericValue, useCommaDecimal)
            : String(rec.rawValue ?? '-');
      return {
        id: rec.id,
        stationId: rec.stationId,
        substance: resolveFriendlySubstanceName(rec.parameterKey, substanceCatalog.nameByKey),
        valueText: valText,
        unit: rec.unit,
        triageLabel,
        triageTone,
      };
    });
  }, [etlStagingPreview, substanceCatalog.nameByKey]);

  const unitConversionResult = useMemo(() => {
    const num = parseLocaleNumber(unitConvValue);
    if (num === null) return null;
    return convertEnvironmentalUnitSafe(num, unitConvFrom, unitConvTo);
  }, [unitConvValue, unitConvFrom, unitConvTo]);

  // --- Handlers: Elementos 3D ---
  const groupedArchetypes = useMemo(() => {
    const core = archetypeRegistry.query({ source: 'native_core' });
    const pdplu = archetypeRegistry.query({ source: 'pdplu_catalog' });
    const abge = archetypeRegistry.query({ source: 'abge_lithology' });
    const glb = archetypeRegistry.query({ source: 'glb_asset_33' });
    return { core, pdplu, abge, glb };
  }, [archetypeRegistry]);

  function handleSelectNewElementArchetype(archetypeId: string): void {
    setNewElArchetypeId(archetypeId);
    const entry = archetypeRegistry.getById(archetypeId);
    if (!entry) return;
    setNewElTypeKey(resolveOptionKeyForFamily(entry.family, entry.assemblyArchetype));
    setNewElZ(formatPtBrNumber(entry.defaultElevationZ, useCommaDecimal));
    setNewElW(formatPtBrNumber(entry.defaultDimensions.width, useCommaDecimal));
    setNewElD(formatPtBrNumber(entry.defaultDimensions.depth, useCommaDecimal));
    setNewElH(formatPtBrNumber(entry.defaultDimensions.height, useCommaDecimal));
    setNewElIsContainer(entry.isContainerDefault);
    setNewElPorts(
      portsToEditableDrafts(
        archetypeRegistry.instantiateDefaultPorts(archetypeId),
        useCommaDecimal,
      ),
    );
  }

  function handleSelectEditElementArchetype(archetypeId: string): void {
    setEditElArchetypeId(archetypeId);
    const entry = archetypeRegistry.getById(archetypeId);
    if (!entry) return;
    setEditElTypeKey(resolveOptionKeyForFamily(entry.family, entry.assemblyArchetype));
    setEditElIsContainer(entry.isContainerDefault);
    if (editElPorts.length === 0 && entry.defaultPorts.length > 0) {
      setEditElPorts(
        portsToEditableDrafts(
          archetypeRegistry.instantiateDefaultPorts(archetypeId),
          useCommaDecimal,
        ),
      );
    }
  }

  function handleAddPortDraft(target: 'new' | 'edit'): void {
    const nextSeq = portDraftSeq;
    setPortDraftSeq((n) => n + 1);
    const draft: EditablePortDraft = {
      key: `draft-${nextSeq}`,
      portId: `port_${nextSeq}`,
      label: langFamily === 'pt' ? 'Fluxo SI' : 'SI Flow',
      direction: 'in',
      medium: 'water',
      unitSi: 'm3/h',
      valueText: '',
      state: 'missing',
      connectedElementId: '',
      connectedPortId: '',
    };
    if (target === 'new') {
      setNewElPorts((prev) => [...prev, draft]);
    } else {
      setEditElPorts((prev) => [...prev, draft]);
    }
  }

  function handleUpdatePortDraft(
    target: 'new' | 'edit',
    key: string,
    patch: Partial<Omit<EditablePortDraft, 'key'>>,
  ): void {
    const updater = (prev: readonly EditablePortDraft[]) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row));
    if (target === 'new') {
      setNewElPorts(updater);
    } else {
      setEditElPorts(updater);
    }
  }

  function handleRemovePortDraft(target: 'new' | 'edit', key: string): void {
    const updater = (prev: readonly EditablePortDraft[]) => prev.filter((row) => row.key !== key);
    if (target === 'new') {
      setNewElPorts(updater);
    } else {
      setEditElPorts(updater);
    }
  }

  function handleSelectEditElementType(optionKey: string): void {
    setEditElTypeKey(optionKey);
    const matched = archetypeRegistry.query({ source: 'native_core', kind: optionKey })[0];
    if (matched) {
      setEditElArchetypeId(matched.archetypeId);
      setEditElIsContainer(matched.isContainerDefault);
    } else {
      setEditElArchetypeId('');
    }
  }

  function handleSelectNewElementType(optionKey: string): void {
    setNewElTypeKey(optionKey);
    const opt = ELEMENT_TYPE_OPTIONS.find((item) => item.optionKey === optionKey);
    if (opt) {
      setNewElZ(formatPtBrNumber(opt.defaultZ, useCommaDecimal));
      setNewElW(formatPtBrNumber(opt.defaultDims.width, useCommaDecimal));
      setNewElD(formatPtBrNumber(opt.defaultDims.depth, useCommaDecimal));
      setNewElH(formatPtBrNumber(opt.defaultDims.height, useCommaDecimal));
      const matched = archetypeRegistry.query({ source: 'native_core', kind: optionKey })[0];
      if (matched) {
        setNewElArchetypeId(matched.archetypeId);
        setNewElIsContainer(matched.isContainerDefault);
        setNewElPorts(
          portsToEditableDrafts(
            archetypeRegistry.instantiateDefaultPorts(matched.archetypeId),
            useCommaDecimal,
          ),
        );
      }
    }
  }

  function handleCreateElement(ev: Event): void {
    ev.preventDefault();
    if (isReadOnly) {
      onNotify('warn', 'Modo somente leitura: crie um rascunho para adicionar elementos.');
      return;
    }
    const cleanName = newElName.trim();
    if (!cleanName) {
      onNotify('warn', 'Informe um nome claro para o novo elemento 3D.');
      return;
    }
    const x = parseLocaleNumber(newElX);
    const y = parseLocaleNumber(newElY);
    const z = parseLocaleNumber(newElZ);
    const width = parseLocaleNumber(newElW);
    const depth = parseLocaleNumber(newElD);
    const height = parseLocaleNumber(newElH);
    if (
      x === null ||
      y === null ||
      z === null ||
      width === null ||
      depth === null ||
      height === null ||
      width <= 0 ||
      depth <= 0 ||
      height <= 0
    ) {
      onNotify('warn', 'Verifique as coordenadas (X, Y, Z) e dimensões positivas (L, P, A).');
      return;
    }
    const opt =
      ELEMENT_TYPE_OPTIONS.find((item) => item.optionKey === newElTypeKey) ??
      ELEMENT_TYPE_OPTIONS[0]!;
    const selectedArch = archetypeRegistry.getById(newElArchetypeId);
    const existingIds = new Set(snapshot.elements.map((e) => e.id));
    const newId = slugifyElementId(cleanName, existingIds);
    const cleanParentId = newElParentId.trim();
    const compiledPorts = editableDraftsToPorts(newElPorts);
    const created: TwinElement = Object.freeze({
      id: newId,
      partitionId: snapshot.elements[0]?.partitionId ?? 'part-principal',
      family: selectedArch?.family ?? opt.family,
      label: cleanName,
      position: Object.freeze({ x, y, z }),
      dimensions: Object.freeze({ width, depth, height }),
      attributes: Object.freeze({
        assemblyKind: selectedArch?.assemblyArchetype ?? opt.assemblyKind,
        ...(selectedArch?.pdpluCode ? { pdpluCode: selectedArch.pdpluCode } : {}),
        ...(selectedArch?.glbAssetFamily ? { assetFamily: selectedArch.glbAssetFamily } : {}),
      }),
      ...(cleanParentId.length > 0 ? { parentId: cleanParentId } : {}),
      ...(newElIsContainer ? { isContainer: true } : {}),
      ...(selectedArch ? { archetypeRef: buildArchetypeRefFromEntry(selectedArch) } : {}),
      ...(selectedArch ? { visualSpec: buildVisualSpecFromArchetype(selectedArch) } : {}),
      ...(compiledPorts.length > 0 ? { ports: compiledPorts } : {}),
    });

    const nextElements = Object.freeze([...snapshot.elements, created]);
    const hierCheck = validateElementHierarchy(nextElements);
    if (!hierCheck.ok) {
      onNotify(
        'warn',
        hierCheck.errors[0]?.messagePtBr ??
          'Hierarquia parentId inválida (ciclo ou contêiner bloqueado).',
      );
      return;
    }

    const nextSnapshot: TwinProjectSnapshot = Object.freeze({
      ...snapshot,
      updatedAtIso: new Date().toISOString(),
      elements: nextElements,
    });
    onCommitModelSnapshot(
      nextSnapshot,
      langFamily === 'pt'
        ? `Elemento "${cleanName}" adicionado ao modelo 3D com sucesso.`
        : `Element "${cleanName}" added to the 3D site model.`,
    );
    setNewElName('');
    setNewElParentId('');
    setNewElIsContainer(selectedArch?.isContainerDefault ?? false);
    setNewElPorts(
      portsToEditableDrafts(
        archetypeRegistry.instantiateDefaultPorts(newElArchetypeId),
        useCommaDecimal,
      ),
    );
    setShowNewElPortsEditor(false);
    setShowNewElementForm(false);
  }

  function handleStartEditElement(el: TwinElement): void {
    if (isReadOnly) {
      onNotify('warn', 'Modo somente leitura: abra um rascunho para editar elementos.');
      return;
    }
    const resolvedArch = archetypeRegistry.resolveForElement(el);
    setConfirmDeleteElId(null);
    setEditingElId(el.id);
    setEditElName(el.label);
    setEditElTypeKey(resolveOptionKeyForElement(el));
    setEditElArchetypeId(el.archetypeRef?.archetypeId ?? resolvedArch?.archetypeId ?? '');
    setEditElParentId(el.parentId ?? '');
    setEditElIsContainer(el.isContainer === true);
    setEditElPorts(portsToEditableDrafts(el.ports, useCommaDecimal));
    setShowEditElPortsEditor(false);
    setEditElX(formatPtBrNumber(el.position.x, useCommaDecimal));
    setEditElY(formatPtBrNumber(el.position.y, useCommaDecimal));
    setEditElZ(formatPtBrNumber(el.position.z, useCommaDecimal));
    setEditElW(formatPtBrNumber(el.dimensions.width, useCommaDecimal));
    setEditElD(formatPtBrNumber(el.dimensions.depth, useCommaDecimal));
    setEditElH(formatPtBrNumber(el.dimensions.height, useCommaDecimal));
  }

  function handleSaveElementEdit(elementId: string): void {
    if (isReadOnly) return;
    const cleanName = editElName.trim();
    if (!cleanName) {
      onNotify('warn', 'O nome do elemento não pode ficar vazio.');
      return;
    }
    const x = parseLocaleNumber(editElX);
    const y = parseLocaleNumber(editElY);
    const z = parseLocaleNumber(editElZ);
    const width = parseLocaleNumber(editElW);
    const depth = parseLocaleNumber(editElD);
    const height = parseLocaleNumber(editElH);
    if (
      x === null ||
      y === null ||
      z === null ||
      width === null ||
      depth === null ||
      height === null ||
      width <= 0 ||
      depth <= 0 ||
      height <= 0
    ) {
      onNotify('warn', 'Informe números válidos para posição (X, Y, Z) e dimensões (L, P, A).');
      return;
    }
    const cleanParentId = editElParentId.trim();
    if (
      cleanParentId.length > 0 &&
      wouldCreateHierarchyCycle(snapshot.elements, elementId, cleanParentId)
    ) {
      onNotify(
        'warn',
        langFamily === 'pt'
          ? 'Ciclo hierárquico bloqueado: o elemento pai escolhido é descendente ou igual ao próprio elemento.'
          : 'Hierarchy cycle blocked: selected parent is a descendant or the element itself.',
      );
      return;
    }
    const opt =
      ELEMENT_TYPE_OPTIONS.find((item) => item.optionKey === editElTypeKey) ??
      ELEMENT_TYPE_OPTIONS[0]!;
    const selectedArch = editElArchetypeId ? archetypeRegistry.getById(editElArchetypeId) : null;
    const compiledPorts = editableDraftsToPorts(editElPorts);
    const nextElements = snapshot.elements.map((el) => {
      if (el.id !== elementId) return el;
      const typeChangedWithoutArchetype =
        selectedArch === null &&
        (opt.family !== el.family || opt.assemblyKind !== el.attributes['assemblyKind']);
      const nextAttrs: Record<string, string | number | boolean> = {
        ...el.attributes,
        assemblyKind: selectedArch?.assemblyArchetype ?? opt.assemblyKind,
      };
      if (selectedArch !== null) {
        if (selectedArch.pdpluCode) {
          nextAttrs['pdpluCode'] = selectedArch.pdpluCode;
        } else {
          delete nextAttrs['pdpluCode'];
        }
        if (selectedArch.glbAssetFamily) {
          nextAttrs['assetFamily'] = selectedArch.glbAssetFamily;
        } else {
          delete nextAttrs['assetFamily'];
        }
      } else if (typeChangedWithoutArchetype) {
        delete nextAttrs['pdpluCode'];
        delete nextAttrs['assetFamily'];
      }

      const preservedArchetypeRef =
        selectedArch !== null
          ? buildArchetypeRefFromEntry(selectedArch)
          : !typeChangedWithoutArchetype
            ? el.archetypeRef
            : undefined;
      const preservedVisualSpec =
        selectedArch !== null
          ? buildVisualSpecFromArchetype(selectedArch)
          : !typeChangedWithoutArchetype
            ? el.visualSpec
            : undefined;

      const baseUpdated: TwinElement = {
        id: el.id,
        partitionId: el.partitionId,
        family: selectedArch?.family ?? opt.family,
        label: cleanName,
        position: Object.freeze({ x, y, z }),
        dimensions: Object.freeze({ width, depth, height }),
        attributes: Object.freeze(nextAttrs),
        ...(el.dataOrigin !== undefined ? { dataOrigin: el.dataOrigin } : {}),
        parentId: cleanParentId.length > 0 ? cleanParentId : null,
        isContainer: editElIsContainer,
        ...(preservedArchetypeRef ? { archetypeRef: preservedArchetypeRef } : {}),
        ...(preservedVisualSpec ? { visualSpec: preservedVisualSpec } : {}),
        ports: compiledPorts,
      };
      return Object.freeze(baseUpdated);
    });
    const hierCheck = validateElementHierarchy(nextElements);
    if (!hierCheck.ok) {
      onNotify(
        'warn',
        hierCheck.errors[0]?.messagePtBr ??
          'Hierarquia parentId inválida (ciclo ou contêiner bloqueado).',
      );
      return;
    }
    const nextSnapshot: TwinProjectSnapshot = Object.freeze({
      ...snapshot,
      updatedAtIso: new Date().toISOString(),
      elements: Object.freeze(nextElements),
    });
    setEditingElId(null);
    onCommitModelSnapshot(
      nextSnapshot,
      langFamily === 'pt'
        ? `Elemento "${cleanName}" atualizado no Mapa 3D.`
        : `Element "${cleanName}" updated in the 3D site model.`,
    );
  }

  function handleConfirmDeleteElement(elementId: string): void {
    if (isReadOnly) return;
    const target = snapshot.elements.find((e) => e.id === elementId);
    if (!target) return;
    const removedObsCount = snapshot.observations.filter((o) => o.elementId === elementId).length;
    const remainingElements = snapshot.elements
      .filter((e) => e.id !== elementId)
      .map((e) => (e.parentId === elementId ? Object.freeze({ ...e, parentId: null }) : e));
    const nextSnapshot: TwinProjectSnapshot = Object.freeze({
      ...snapshot,
      updatedAtIso: new Date().toISOString(),
      elements: Object.freeze(remainingElements),
      observations: Object.freeze(snapshot.observations.filter((o) => o.elementId !== elementId)),
    });
    setConfirmDeleteElId(null);
    if (editingElId === elementId) setEditingElId(null);
    onCommitModelSnapshot(
      nextSnapshot,
      langFamily === 'pt'
        ? removedObsCount > 0
          ? `Elemento "${target.label}" e ${removedObsCount} medição(ões) vinculadas removidos do modelo.`
          : `Elemento "${target.label}" removido do modelo 3D.`
        : removedObsCount > 0
          ? `Element "${target.label}" and ${removedObsCount} linked observation(s) removed.`
          : `Element "${target.label}" removed from the 3D model.`,
    );
  }

  // --- Handlers: Medições & Laudos ---
  function handleCreateObservation(ev: Event): void {
    ev.preventDefault();
    if (isReadOnly) {
      onNotify(
        'warn',
        langFamily === 'pt'
          ? 'Modo somente leitura: abra um rascunho para lançar medições.'
          : 'Read-only mode: open an editable draft to record measurements.',
      );
      return;
    }
    const targetElId =
      snapshot.elements.some((e) => e.id === newObsElId)
        ? newObsElId
        : (snapshot.elements[0]?.id ?? '');
    if (!targetElId) {
      onNotify(
        'warn',
        langFamily === 'pt'
          ? 'Crie primeiro ao menos um elemento 3D na aba "Elementos 3D".'
          : 'Create at least one 3D element first.',
      );
      return;
    }
    const cleanSub = newObsSubstance.trim();
    const parsedConc = parseMeasuredConcentrationInput(newObsValue, newObsBelowLq);
    if (!cleanSub || !parsedConc.ok) {
      onNotify(
        'warn',
        !parsedConc.ok
          ? parsedConc.messagePtBr
          : langFamily === 'pt'
            ? 'Informe o nome da substância ou parâmetro medido.'
            : 'Enter the measured substance or parameter name.',
      );
      return;
    }
    const resolvedBasis: NitrateChemicalBasis | undefined =
      newObsChemicalBasis || extractImplicitChemicalBasis(cleanSub);
    const resolvedLandUse: SoilLandUseSubcategory | undefined = newObsLandUse || undefined;
    const created = createOpenParameterObservation(snapshot, {
      elementId: targetElId,
      parameterName: cleanSub,
      concentration: parsedConc.concentration,
      unit: newObsUnit.trim() || 'ug/L',
      matrix: newObsMatrix,
      campaignCode: newObsCampaign.trim() || resolveDefaultCampaignCode(snapshot),
      belowDetectionLimit: parsedConc.belowDetectionLimit,
      chemicalBasis: resolvedBasis,
      landUseSubcategory: resolvedLandUse,
    });
    const elName = elementLabelById.get(targetElId) ?? targetElId;
    onCommitModelSnapshot(
      created.nextSnapshot,
      langFamily === 'pt'
        ? `Medição de ${cleanSub} salva em "${elName}" e recalculada no semáforo legal.`
        : `Measurement for ${cleanSub} saved on "${elName}" and evaluated against active screening limits.`,
    );
    setShowNewObsForm(false);
  }

  function handleStartEditObservationRow(obs: AnalyticalObservation): void {
    if (isReadOnly) {
      onNotify(
        'warn',
        langFamily === 'pt'
          ? 'Modo somente leitura: abra um rascunho para editar medições.'
          : 'Read-only mode: open an editable draft to edit measurements.',
      );
      return;
    }
    setConfirmDeleteObsId(null);
    setEditingObsId(obs.id);
    setEditObsElId(obs.elementId);
    setEditObsSubstance(resolveFriendlySubstanceName(obs.substanceKey, substanceCatalog.nameByKey));
    setEditObsValue(formatPtBrNumber(obs.concentration, useCommaDecimal));
    setEditObsUnit(obs.unit);
    setEditObsMatrix(toExtendedMatrix(obs.matrix));
    setEditObsBelowLq(obs.belowDetectionLimit === true);
    setEditObsCampaign(obs.campaignCode);
    setEditObsChemicalBasis(obs.chemicalBasis ?? '');
    setEditObsLandUse(obs.landUseSubcategory ?? '');
  }

  function handleSaveObservationRowEdit(obsId: string): void {
    if (isReadOnly) return;
    const cleanSub = editObsSubstance.trim();
    const parsedConc = parseMeasuredConcentrationInput(editObsValue, editObsBelowLq);
    if (!cleanSub || !parsedConc.ok) {
      onNotify(
        'warn',
        !parsedConc.ok
          ? parsedConc.messagePtBr
          : langFamily === 'pt'
            ? 'Informe a substância da medição.'
            : 'Enter the substance name.',
      );
      return;
    }
    const canonicalKey = canonicalizeSubstanceKey(cleanSub) || cleanSub.toLowerCase();
    const resolvedBasis: NitrateChemicalBasis | undefined =
      editObsChemicalBasis || extractImplicitChemicalBasis(cleanSub);
    const resolvedLandUse: SoilLandUseSubcategory | undefined = editObsLandUse || undefined;
    const nextObservations = snapshot.observations.map((obs) =>
      obs.id === obsId
        ? Object.freeze({
            ...obs,
            elementId:
              snapshot.elements.some((e) => e.id === editObsElId) ? editObsElId : obs.elementId,
            substanceKey: canonicalKey,
            concentration: parsedConc.concentration,
            unit: editObsUnit.trim() || obs.unit,
            matrix: editObsMatrix,
            campaignCode: editObsCampaign.trim() || obs.campaignCode,
            belowDetectionLimit: parsedConc.belowDetectionLimit,
            chemicalBasis: resolvedBasis,
            landUseSubcategory: resolvedLandUse,
          })
        : obs,
    );
    const nextSnapshot: TwinProjectSnapshot = Object.freeze({
      ...snapshot,
      updatedAtIso: new Date().toISOString(),
      observations: Object.freeze(nextObservations),
    });
    setEditingObsId(null);
    onCommitModelSnapshot(
      nextSnapshot,
      langFamily === 'pt'
        ? `Medição de ${cleanSub} atualizada no modelo, 3D e DRE.`
        : `Measurement for ${cleanSub} updated across 3D model and screening summary.`,
    );
  }

  function handleConfirmDeleteObservationRow(obsId: string): void {
    if (isReadOnly) return;
    const res = deleteProjectObservation(snapshot, obsId);
    if (!res.ok) {
      onNotify('warn', res.messagePtBr);
      return;
    }
    setConfirmDeleteObsId(null);
    if (editingObsId === obsId) setEditingObsId(null);
    onCommitModelSnapshot(
      res.nextSnapshot,
      langFamily === 'pt'
        ? 'Medição excluída e indicadores recalculados.'
        : 'Measurement deleted and indicators recalculated.',
    );
  }

  // --- Handlers: Cenários Comparativos S0 / S1 / S2 ---
  const s0Metrics = useMemo(
    () => summarizeScenarioMetrics(scenarioState.baseS0, effectiveJurisdiction),
    [scenarioState.baseS0, effectiveJurisdiction],
  );
  const activeMetrics = useMemo(
    () => summarizeScenarioMetrics(snapshot, effectiveJurisdiction),
    [snapshot, effectiveJurisdiction],
  );

  function handleCloneOrActivateScenario(targetId: ComparativeScenarioId): void {
    if (targetId === 'S0') {
      const nextState: ProjectScenarioWorkspaceState = {
        ...scenarioState,
        activeScenarioId: 'S0',
      };
      onUpdateScenarioState(
        nextState,
        scenarioState.baseS0,
        'Cenário S0 (Base Original) ativado e preservado sem alterações.',
      );
      return;
    }
    if (targetId === 'S1') {
      const existing = scenarioState.s1;
      const snapForS1 =
        existing ??
        Object.freeze({
          ...snapshot,
          updatedAtIso: new Date().toISOString(),
        });
      const nextState: ProjectScenarioWorkspaceState = {
        ...scenarioState,
        activeScenarioId: 'S1',
        s1: snapForS1,
      };
      onUpdateScenarioState(
        nextState,
        snapForS1,
        existing
          ? 'Cenário S1 (Alternativa) ativado no Mapa 3D.'
          : 'Cenário S1 (Alternativa) clonado a partir do modelo atual.',
      );
      return;
    }
    const existingS2 = scenarioState.s2;
    const snapForS2 =
      existingS2 ??
      Object.freeze({
        ...snapshot,
        updatedAtIso: new Date().toISOString(),
      });
    const nextState: ProjectScenarioWorkspaceState = {
      ...scenarioState,
      activeScenarioId: 'S2',
      s2: snapForS2,
    };
    onUpdateScenarioState(
      nextState,
      snapForS2,
      existingS2
        ? 'Cenário S2 (Otimizado) ativado no Mapa 3D.'
        : 'Cenário S2 (Otimizado) clonado a partir do modelo atual.',
    );
  }

  function handleToggleElementInActiveScenario(baseElement: TwinElement): void {
    if (isReadOnly) {
      onNotify('warn', 'Modo somente leitura: abra um rascunho para simular cenários.');
      return;
    }
    if (scenarioState.activeScenarioId === 'S0') {
      onNotify(
        'warn',
        'S0 (Base Original) é preservado intacto. Crie ou selecione S1 ou S2 para simular inclusões/exclusões.',
      );
      return;
    }
    const currentlyIncluded = snapshot.elements.some((e) => e.id === baseElement.id);
    const nextElements = currentlyIncluded
      ? snapshot.elements.filter((e) => e.id !== baseElement.id)
      : [...snapshot.elements, baseElement];
    const nextObservations = currentlyIncluded
      ? snapshot.observations.filter((o) => o.elementId !== baseElement.id)
      : [
          ...snapshot.observations,
          ...scenarioState.baseS0.observations.filter(
            (o) =>
              o.elementId === baseElement.id &&
              !snapshot.observations.some((existing) => existing.id === o.id),
          ),
        ];
    const nextSnap: TwinProjectSnapshot = Object.freeze({
      ...snapshot,
      updatedAtIso: new Date().toISOString(),
      elements: Object.freeze(nextElements),
      observations: Object.freeze(nextObservations),
    });
    const nextState: ProjectScenarioWorkspaceState = {
      ...scenarioState,
      s1: scenarioState.activeScenarioId === 'S1' ? nextSnap : scenarioState.s1,
      s2: scenarioState.activeScenarioId === 'S2' ? nextSnap : scenarioState.s2,
    };
    onUpdateScenarioState(
      nextState,
      nextSnap,
      currentlyIncluded
        ? `Elemento "${baseElement.label}" ocultado no cenário ${scenarioState.activeScenarioId}.`
        : `Elemento "${baseElement.label}" restaurado no cenário ${scenarioState.activeScenarioId}.`,
    );
  }

  const allScenarioCatalogElements = useMemo(() => {
    const byId = new Map<string, TwinElement>();
    for (const el of scenarioState.baseS0.elements) {
      byId.set(el.id, el);
    }
    for (const el of snapshot.elements) {
      if (!byId.has(el.id)) byId.set(el.id, el);
    }
    return Array.from(byId.values());
  }, [scenarioState.baseS0.elements, snapshot.elements]);

  const stagedReadyCount = etlStagingPreview?.stagingAddedObservations ?? 0;

  return (
    <div class="messenger-unified-stage ecbt-crud-workspace" data-ecbyts-workspace="unified-etl">
      <header class="messenger-chat-header ecbt-crud-header">
        <div class="messenger-chat-header-titles">
          <strong class="messenger-chat-title">
            {copy.crudPanelTitle} · {localizeDemoLabelForIntl(projectTitlePtBr, langFamily !== 'pt')}
          </strong>
          <span class="messenger-chat-subtitle">
            {verticalLabelPtBr} · {snapshot.elements.length} · {snapshot.observations.length} ·{' '}
            {scenarioState.activeScenarioId}
          </span>
        </div>
        <div class="ecbt-crud-subtabs" role="tablist" aria-label={copy.crudPanelTitle}>
          {(
            [
              {
                id: 'elements',
                label: `${copy.crudTabElements} (${snapshot.elements.length})`,
              },
              {
                id: 'observations',
                label: `${copy.crudTabObservations} (${snapshot.observations.length})`,
              },
              {
                id: 'import',
                label: copy.crudTabImport,
              },
              {
                id: 'scenarios',
                label: `${copy.crudTabScenarios} (${scenarioState.activeScenarioId})`,
              },
            ] as const
          ).map((tab) => {
            const selected = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                data-ecbyts-crud-tab={tab.id}
                class={
                  selected
                    ? 'ecbt-crud-tab ecbt-crud-subtab ecbt-crud-tab-active'
                    : 'ecbt-crud-tab ecbt-crud-subtab'
                }
                onClick={() => setActiveSubTab(tab.id)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      <div class="messenger-unified-scroll ecbt-crud-scroll">
        {isDemoContaminated && onPromoteDemoToCleanProject && (
          <div
            role="region"
            aria-label="Aviso de Modo Demonstração"
            data-ecbyts-panel="demo-epistemic-shield-banner"
            class="ecbt-demo-shield-banner"
          >
            <div class="ecbt-demo-shield-copy">
              <strong>
                {langFamily === 'pt'
                  ? 'Modo Demonstração (dados ilustrativos · bloqueado para Selo ISO 14021 / RT)'
                  : 'Synthetic Demo Mode (illustrative data · blocked for official ISO 14021 / PE / CEnv Seal)'}
              </strong>
            </div>
            <button
              type="button"
              class="btn btn-primary btn-sm"
              data-ecbyts-action="promote-demo-to-clean-project"
              onClick={onPromoteDemoToCleanProject}
            >
              {langFamily === 'pt'
                ? 'Usar Estrutura em Projeto Real (Limpo)'
                : 'Use Layout in Clean Real Project'}
            </button>
          </div>
        )}

        {notice && (
          <div
            role="status"
            aria-live="polite"
            data-ecbyts-notice="etl-toast"
            class={
              notice.tone === 'ok'
                ? 'alert-banner alert-banner-ok messenger-inline-alert'
                : notice.tone === 'danger'
                  ? 'alert-banner alert-banner-danger messenger-inline-alert'
                  : 'alert-banner alert-banner-warn messenger-inline-alert'
            }
          >
            <span>{localizeDemoLabelForIntl(notice.text, langFamily !== 'pt')}</span>
            <button
              type="button"
              class="btn btn-sm"
              aria-label="Fechar aviso"
              onClick={onDismissNotice}
            >
              ×
            </button>
          </div>
        )}

        {/* SUB-TAB 1: ELEMENTOS 3D */}
        <div
          role="tabpanel"
          hidden={activeSubTab !== 'elements'}
          aria-hidden={activeSubTab !== 'elements'}
          data-ecbyts-crud-panel="elements"
          class="ecbt-crud-panel"
        >
          <div class="ecbt-crud-toolbar">
            <input
              type="search"
              class="text-input ecbt-crud-search"
              placeholder={copy.crudSearchElementsPlaceholder}
              aria-label={copy.crudSearchElementsPlaceholder}
              value={elementSearch}
              onInput={(ev) => setElementSearch(ev.currentTarget.value)}
            />
            <button
              type="button"
              class="btn btn-primary btn-sm"
              aria-expanded={showNewElementForm}
              disabled={isReadOnly}
              data-ecbyts-action="crud-toggle-new-element"
              onClick={() => setShowNewElementForm((prev) => !prev)}
            >
              {showNewElementForm ? copy.crudCloseForm : copy.crudNewElement}
            </button>
          </div>

          {showNewElementForm && (
            <form
              class="ecbt-crud-form-card"
              data-ecbyts-form="crud-new-element"
              onSubmit={handleCreateElement}
            >
              <strong class="ecbt-crud-section-title">
                {langFamily === 'pt'
                  ? 'Adicionar Novo Elemento ao Modelo 3D'
                  : langFamily === 'es'
                    ? 'Añadir Nuevo Elemento al Modelo 3D'
                    : 'Add New Element to 3D Model'}
              </strong>
              <div class="ecbt-crud-form-grid">
                <label class="control-field ecbt-crud-span-2">
                  <span class="control-label">{copy.colName}</span>
                  <input
                    type="text"
                    class="text-input"
                    placeholder={
                      langFamily === 'pt'
                        ? 'Ex.: Poço PM-03 ou Tanque de Aeração Sul'
                        : langFamily === 'es'
                          ? 'Ej.: Pozo MW-03 o Tanque de Aireación Sur'
                          : 'e.g. MW-04 or South Aeration Tank'
                    }
                    value={newElName}
                    data-ecbyts-input="crud-new-element-name"
                    onInput={(ev) => setNewElName(ev.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">{copy.colType}</span>
                  <select
                    class="select-input"
                    value={newElTypeKey}
                    data-ecbyts-input="crud-new-element-type"
                    onChange={(ev) => handleSelectNewElementType(ev.currentTarget.value)}
                  >
                    {ELEMENT_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.optionKey} value={opt.optionKey}>
                        {langFamily === 'pt' ? opt.labelPtBr : langFamily === 'es' ? opt.labelEs : opt.labelEn}
                      </option>
                    ))}
                  </select>
                </label>
                <label class="control-field ecbt-crud-span-2">
                  <span class="control-label">
                    {langFamily === 'pt'
                      ? 'Arquétipo Unificado (SSOT: Núcleo, PDPL-U, 20 Litologias ABGE, 33 GLB)'
                      : 'Unified Archetype (SSOT: Core, PDPL-U, 20 ABGE Lithologies, 33 GLB)'}
                  </span>
                  <select
                    class="select-input"
                    value={newElArchetypeId}
                    data-ecbyts-input="crud-new-element-archetype"
                    onChange={(ev) => handleSelectNewElementArchetype(ev.currentTarget.value)}
                  >
                    <optgroup label={langFamily === 'pt' ? 'Núcleo Universal' : 'Universal Core'}>
                      {groupedArchetypes.core.map((a) => (
                        <option key={a.archetypeId} value={a.archetypeId}>
                          {langFamily === 'pt' ? formatArchetypeLabelPtBr(a.labelPtBr) : a.labelEn}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="PDPL-U">
                      {groupedArchetypes.pdplu.map((a) => (
                        <option key={a.archetypeId} value={a.archetypeId}>
                          {langFamily === 'pt' ? formatArchetypeLabelPtBr(a.labelPtBr) : a.labelEn}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label={langFamily === 'pt' ? '20 Litologias ABGE' : '20 ABGE Lithologies'}>
                      {groupedArchetypes.abge.map((a) => (
                        <option key={a.archetypeId} value={a.archetypeId}>
                          {langFamily === 'pt' ? formatArchetypeLabelPtBr(a.labelPtBr) : a.labelEn}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label={langFamily === 'pt' ? '33 Famílias 3D/GLB' : '33 3D/GLB Families'}>
                      {groupedArchetypes.glb.map((a) => (
                        <option key={a.archetypeId} value={a.archetypeId}>
                          {langFamily === 'pt' ? formatArchetypeLabelPtBr(a.labelPtBr) : a.labelEn}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </label>
                <label class="control-field">
                  <span class="control-label">
                    {langFamily === 'pt' ? 'Elemento Pai (parentId)' : 'Parent Element (parentId)'}
                  </span>
                  <select
                    class="select-input"
                    value={newElParentId}
                    data-ecbyts-input="crud-new-element-parent"
                    onChange={(ev) => setNewElParentId(ev.currentTarget.value)}
                  >
                    <option value="">{langFamily === 'pt' ? 'Raiz (sem pai)' : 'Root (no parent)'}</option>
                    {snapshot.elements
                      .filter((cand) => cand.isContainer !== false)
                      .map((cand) => (
                        <option key={cand.id} value={cand.id}>
                          {displayElementLabel(cand.label)}
                          {cand.isContainer ? ' [Contêiner]' : ''}
                        </option>
                      ))}
                  </select>
                </label>
                <label class="inspector-lq-row ecbt-crud-span-2">
                  <input
                    type="checkbox"
                    checked={newElIsContainer}
                    data-ecbyts-input="crud-new-element-is-container"
                    onChange={(ev) => setNewElIsContainer(ev.currentTarget.checked)}
                  />
                  <span>
                    {langFamily === 'pt'
                      ? 'Marcar como Contêiner (isContainer: pode agrupar sub-elementos filhos)'
                      : 'Mark as Container (isContainer: can host child sub-elements)'}
                  </span>
                </label>
                <label class="control-field">
                  <span class="control-label">{langFamily === 'pt' ? 'X Leste (m)' : langFamily === 'es' ? 'X Este (m)' : 'X Easting (m)'}</span>
                  <input
                    type="text"
                    class="text-input"
                    value={newElX}
                    onInput={(ev) => setNewElX(ev.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">{langFamily === 'pt' ? 'Y Norte (m)' : langFamily === 'es' ? 'Y Norte (m)' : 'Y Northing (m)'}</span>
                  <input
                    type="text"
                    class="text-input"
                    value={newElY}
                    onInput={(ev) => setNewElY(ev.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">{langFamily === 'pt' ? 'Z Cota/Prof. (m)' : langFamily === 'es' ? 'Z Cota/Prof. (m)' : 'Z Elev./Depth (m)'}</span>
                  <input
                    type="text"
                    class="text-input"
                    value={newElZ}
                    onInput={(ev) => setNewElZ(ev.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">{langFamily === 'pt' ? 'Largura L (m)' : langFamily === 'es' ? 'Ancho A (m)' : 'Width W (m)'}</span>
                  <input
                    type="text"
                    class="text-input"
                    value={newElW}
                    onInput={(ev) => setNewElW(ev.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">{langFamily === 'pt' ? 'Profundidade P (m)' : langFamily === 'es' ? 'Profundidad P (m)' : 'Depth D (m)'}</span>
                  <input
                    type="text"
                    class="text-input"
                    value={newElD}
                    onInput={(ev) => setNewElD(ev.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">{langFamily === 'pt' ? 'Altura A (m)' : langFamily === 'es' ? 'Altura H (m)' : 'Height H (m)'}</span>
                  <input
                    type="text"
                    class="text-input"
                    value={newElH}
                    onInput={(ev) => setNewElH(ev.currentTarget.value)}
                  />
                </label>
              </div>
              <CollapsibleSection
                sectionId="crud-new-element-ports"
                titlePtBr={
                  langFamily === 'pt'
                    ? `Portas Tipadas In-Out SI (${newElPorts.length})`
                    : `Typed In-Out SI Ports (${newElPorts.length})`
                }
                summaryPtBr={
                  langFamily === 'pt'
                    ? 'Configurar entradas, saídas, unidades SI e os 7 estados explícitos'
                    : 'Configure inputs, outputs, SI units and 7 explicit value states'
                }
                expanded={showNewElPortsEditor}
                onToggle={() => setShowNewElPortsEditor((prev) => !prev)}
                badgePtBr={`${newElPorts.length}`}
              >
                <div class="ecbt-crud-panel" style={{ gap: '0.45rem' }}>
                  <div class="ecbt-crud-row-actions">
                    <button
                      type="button"
                      class="btn btn-sm"
                      data-ecbyts-action="crud-new-element-add-port"
                      onClick={() => handleAddPortDraft('new')}
                    >
                      {langFamily === 'pt' ? '+ Adicionar Porta SI' : '+ Add SI Port'}
                    </button>
                  </div>
                  {newElPorts.map((p) => (
                    <div
                      key={p.key}
                      class="ecbt-crud-form-grid"
                      style={{ padding: '0.45rem', border: '1px solid var(--border-subtle)', borderRadius: '6px' }}
                    >
                      <input
                        type="text"
                        class="text-input"
                        value={p.portId}
                        placeholder="portId"
                        aria-label="Identificador da porta"
                        onInput={(ev) =>
                          handleUpdatePortDraft('new', p.key, { portId: ev.currentTarget.value })
                        }
                      />
                      <input
                        type="text"
                        class="text-input"
                        value={p.label}
                        placeholder="Rótulo"
                        aria-label="Rótulo da porta"
                        onInput={(ev) =>
                          handleUpdatePortDraft('new', p.key, { label: ev.currentTarget.value })
                        }
                      />
                      <select
                        class="select-input"
                        value={p.direction}
                        aria-label="Direção da porta"
                        onChange={(ev) =>
                          handleUpdatePortDraft('new', p.key, {
                            direction: ev.currentTarget.value as ElementPortDirection,
                          })
                        }
                      >
                        {PORT_DIRECTION_OPTIONS.map((dir) => (
                          <option key={dir} value={dir}>
                            {dir}
                          </option>
                        ))}
                      </select>
                      <select
                        class="select-input"
                        value={p.medium}
                        aria-label="Meio da porta"
                        onChange={(ev) =>
                          handleUpdatePortDraft('new', p.key, {
                            medium: ev.currentTarget.value as ElementPortMedium,
                          })
                        }
                      >
                        {PORT_MEDIUM_OPTIONS.map((med) => (
                          <option key={med} value={med}>
                            {med}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        class="text-input"
                        value={p.unitSi}
                        placeholder="m3/h, kg/h, kW..."
                        aria-label="Unidade SI"
                        onInput={(ev) =>
                          handleUpdatePortDraft('new', p.key, { unitSi: ev.currentTarget.value })
                        }
                      />
                      <input
                        type="text"
                        class="text-input"
                        value={p.valueText}
                        placeholder={langFamily === 'pt' ? 'Valor (vazio=null)' : 'Value (empty=null)'}
                        aria-label="Valor numérico SI"
                        onInput={(ev) =>
                          handleUpdatePortDraft('new', p.key, { valueText: ev.currentTarget.value })
                        }
                      />
                      <select
                        class="select-input"
                        value={p.state}
                        aria-label="Estado da porta"
                        onChange={(ev) =>
                          handleUpdatePortDraft('new', p.key, {
                            state: ev.currentTarget.value as PortValueState,
                          })
                        }
                      >
                        {PORT_VALUE_STATES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <select
                        class="select-input"
                        value={p.connectedElementId}
                        aria-label="Elemento conectado"
                        onChange={(ev) =>
                          handleUpdatePortDraft('new', p.key, {
                            connectedElementId: ev.currentTarget.value,
                            connectedPortId: '',
                          })
                        }
                      >
                        <option value="">
                          {langFamily === 'pt' ? 'Sem conexão' : 'Unconnected'}
                        </option>
                        {snapshot.elements.map((cand) => (
                          <option key={cand.id} value={cand.id}>
                            {displayElementLabel(cand.label)}
                          </option>
                        ))}
                      </select>
                      {p.connectedElementId && (
                        <select
                          class="select-input"
                          value={p.connectedPortId}
                          aria-label="Porta conectada"
                          onChange={(ev) =>
                            handleUpdatePortDraft('new', p.key, {
                              connectedPortId: ev.currentTarget.value,
                            })
                          }
                        >
                          <option value="">
                            {langFamily === 'pt' ? 'Porta destino (opcional)' : 'Target port (optional)'}
                          </option>
                          {(
                            snapshot.elements.find((cand) => cand.id === p.connectedElementId)
                              ?.ports ?? []
                          ).map((tp) => (
                            <option key={tp.portId} value={tp.portId}>
                              {tp.portId} ({tp.unitSi})
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        class="btn btn-sm"
                        onClick={() => handleRemovePortDraft('new', p.key)}
                      >
                        {langFamily === 'pt' ? 'Remover' : 'Remove'}
                      </button>
                    </div>
                  ))}
                </div>
              </CollapsibleSection>
              <div class="ecbt-crud-form-actions">
                <button
                  type="submit"
                  class="btn btn-primary btn-sm"
                  data-ecbyts-action="crud-submit-new-element"
                >
                  {copy.crudInsertIn3d}
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  onClick={() => setShowNewElementForm(false)}
                >
                  {copy.crudCancel}
                </button>
              </div>
            </form>
          )}

          {!hierarchyStatus.ok && (
            <div class="alert-banner alert-banner-warn" data-ecbyts-hierarchy-alert="true">
              <span>
                {langFamily === 'pt'
                  ? `Atenção na hierarquia de elementos: ${hierarchyStatus.errors[0]?.messagePtBr ?? 'verifique parentId.'}`
                  : `Element hierarchy warning: ${hierarchyStatus.errors[0]?.messagePtBr ?? 'check parentId.'}`}
              </span>
            </div>
          )}

          {editingElId !== null && (
            <div class="ecbt-crud-form-card" data-ecbyts-panel="crud-edit-element-hierarchy-ports">
              <strong class="ecbt-crud-section-title">
                {langFamily === 'pt'
                  ? `Arquétipo, Hierarquia e Portas In-Out SI: ${editElName || editingElId}`
                  : `Archetype, Hierarchy & In-Out SI Ports: ${editElName || editingElId}`}
              </strong>
              <div class="ecbt-crud-form-grid">
                <label class="control-field">
                  <span class="control-label">
                    {langFamily === 'pt' ? 'Arquétipo Unificado' : 'Unified Archetype'}
                  </span>
                  <select
                    class="select-input"
                    value={editElArchetypeId}
                    data-ecbyts-input="crud-edit-element-archetype"
                    onChange={(ev) => handleSelectEditElementArchetype(ev.currentTarget.value)}
                  >
                    <option value="">{langFamily === 'pt' ? 'Manter atual' : 'Keep current'}</option>
                    <optgroup label={langFamily === 'pt' ? 'Núcleo Universal' : 'Universal Core'}>
                      {groupedArchetypes.core.map((a) => (
                        <option key={a.archetypeId} value={a.archetypeId}>
                          {langFamily === 'pt' ? formatArchetypeLabelPtBr(a.labelPtBr) : a.labelEn}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="PDPL-U">
                      {groupedArchetypes.pdplu.map((a) => (
                        <option key={a.archetypeId} value={a.archetypeId}>
                          {langFamily === 'pt' ? formatArchetypeLabelPtBr(a.labelPtBr) : a.labelEn}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label={langFamily === 'pt' ? '20 Litologias ABGE' : '20 ABGE Lithologies'}>
                      {groupedArchetypes.abge.map((a) => (
                        <option key={a.archetypeId} value={a.archetypeId}>
                          {langFamily === 'pt' ? formatArchetypeLabelPtBr(a.labelPtBr) : a.labelEn}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label={langFamily === 'pt' ? '33 Famílias 3D/GLB' : '33 3D/GLB Families'}>
                      {groupedArchetypes.glb.map((a) => (
                        <option key={a.archetypeId} value={a.archetypeId}>
                          {langFamily === 'pt' ? formatArchetypeLabelPtBr(a.labelPtBr) : a.labelEn}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </label>
                <label class="control-field">
                  <span class="control-label">
                    {langFamily === 'pt' ? 'Elemento Pai (anti-ciclo)' : 'Parent Element (cycle-safe)'}
                  </span>
                  <select
                    class="select-input"
                    value={editElParentId}
                    data-ecbyts-input="crud-edit-element-parent"
                    onChange={(ev) => setEditElParentId(ev.currentTarget.value)}
                  >
                    <option value="">{langFamily === 'pt' ? 'Raiz (sem pai)' : 'Root (no parent)'}</option>
                    {snapshot.elements
                      .filter(
                        (cand) =>
                          cand.id !== editingElId &&
                          cand.isContainer !== false &&
                          !wouldCreateHierarchyCycle(snapshot.elements, editingElId, cand.id),
                      )
                      .map((cand) => (
                        <option key={cand.id} value={cand.id}>
                          {displayElementLabel(cand.label)}
                          {cand.isContainer ? ' [Contêiner]' : ''}
                        </option>
                      ))}
                  </select>
                </label>
                <label class="inspector-lq-row">
                  <input
                    type="checkbox"
                    checked={editElIsContainer}
                    data-ecbyts-input="crud-edit-element-is-container"
                    onChange={(ev) => setEditElIsContainer(ev.currentTarget.checked)}
                  />
                  <span>{langFamily === 'pt' ? 'Contêiner (isContainer)' : 'Container (isContainer)'}</span>
                </label>
              </div>
              <CollapsibleSection
                sectionId="crud-edit-element-ports"
                titlePtBr={
                  langFamily === 'pt'
                    ? `Portas Tipadas In-Out SI do Elemento (${editElPorts.length})`
                    : `Element Typed In-Out SI Ports (${editElPorts.length})`
                }
                summaryPtBr={
                  langFamily === 'pt'
                    ? 'Editar direção, meio, unidade SI, valor e estado (7 estados explícitos)'
                    : 'Edit direction, medium, SI unit, value and explicit state'
                }
                expanded={showEditElPortsEditor}
                onToggle={() => setShowEditElPortsEditor((prev) => !prev)}
                badgePtBr={`${editElPorts.length}`}
              >
                <div class="ecbt-crud-panel" style={{ gap: '0.45rem' }}>
                  <div class="ecbt-crud-row-actions">
                    <button
                      type="button"
                      class="btn btn-sm"
                      data-ecbyts-action="crud-edit-element-add-port"
                      onClick={() => handleAddPortDraft('edit')}
                    >
                      {langFamily === 'pt' ? '+ Adicionar Porta SI' : '+ Add SI Port'}
                    </button>
                  </div>
                  {editElPorts.map((p) => (
                    <div
                      key={p.key}
                      class="ecbt-crud-form-grid"
                      style={{ padding: '0.45rem', border: '1px solid var(--border-subtle)', borderRadius: '6px' }}
                    >
                      <input
                        type="text"
                        class="text-input"
                        value={p.portId}
                        placeholder="portId"
                        aria-label="Identificador da porta"
                        onInput={(ev) =>
                          handleUpdatePortDraft('edit', p.key, { portId: ev.currentTarget.value })
                        }
                      />
                      <input
                        type="text"
                        class="text-input"
                        value={p.label}
                        placeholder="Rótulo"
                        aria-label="Rótulo da porta"
                        onInput={(ev) =>
                          handleUpdatePortDraft('edit', p.key, { label: ev.currentTarget.value })
                        }
                      />
                      <select
                        class="select-input"
                        value={p.direction}
                        aria-label="Direção da porta"
                        onChange={(ev) =>
                          handleUpdatePortDraft('edit', p.key, {
                            direction: ev.currentTarget.value as ElementPortDirection,
                          })
                        }
                      >
                        {PORT_DIRECTION_OPTIONS.map((dir) => (
                          <option key={dir} value={dir}>
                            {dir}
                          </option>
                        ))}
                      </select>
                      <select
                        class="select-input"
                        value={p.medium}
                        aria-label="Meio da porta"
                        onChange={(ev) =>
                          handleUpdatePortDraft('edit', p.key, {
                            medium: ev.currentTarget.value as ElementPortMedium,
                          })
                        }
                      >
                        {PORT_MEDIUM_OPTIONS.map((med) => (
                          <option key={med} value={med}>
                            {med}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        class="text-input"
                        value={p.unitSi}
                        placeholder="m3/h, kg/h, kW..."
                        aria-label="Unidade SI"
                        onInput={(ev) =>
                          handleUpdatePortDraft('edit', p.key, { unitSi: ev.currentTarget.value })
                        }
                      />
                      <input
                        type="text"
                        class="text-input"
                        value={p.valueText}
                        placeholder={langFamily === 'pt' ? 'Valor (vazio=null)' : 'Value (empty=null)'}
                        aria-label="Valor numérico SI"
                        onInput={(ev) =>
                          handleUpdatePortDraft('edit', p.key, { valueText: ev.currentTarget.value })
                        }
                      />
                      <select
                        class="select-input"
                        value={p.state}
                        aria-label="Estado da porta"
                        onChange={(ev) =>
                          handleUpdatePortDraft('edit', p.key, {
                            state: ev.currentTarget.value as PortValueState,
                          })
                        }
                      >
                        {PORT_VALUE_STATES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <select
                        class="select-input"
                        value={p.connectedElementId}
                        aria-label="Elemento conectado"
                        onChange={(ev) =>
                          handleUpdatePortDraft('edit', p.key, {
                            connectedElementId: ev.currentTarget.value,
                            connectedPortId: '',
                          })
                        }
                      >
                        <option value="">
                          {langFamily === 'pt' ? 'Sem conexão' : 'Unconnected'}
                        </option>
                        {snapshot.elements
                          .filter((cand) => cand.id !== editingElId)
                          .map((cand) => (
                            <option key={cand.id} value={cand.id}>
                              {displayElementLabel(cand.label)}
                            </option>
                          ))}
                      </select>
                      {p.connectedElementId && (
                        <select
                          class="select-input"
                          value={p.connectedPortId}
                          aria-label="Porta conectada"
                          onChange={(ev) =>
                            handleUpdatePortDraft('edit', p.key, {
                              connectedPortId: ev.currentTarget.value,
                            })
                          }
                        >
                          <option value="">
                            {langFamily === 'pt' ? 'Porta destino (opcional)' : 'Target port (optional)'}
                          </option>
                          {(
                            snapshot.elements.find((cand) => cand.id === p.connectedElementId)
                              ?.ports ?? []
                          ).map((tp) => (
                            <option key={tp.portId} value={tp.portId}>
                              {tp.portId} ({tp.unitSi})
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        class="btn btn-sm"
                        onClick={() => handleRemovePortDraft('edit', p.key)}
                      >
                        {langFamily === 'pt' ? 'Remover' : 'Remove'}
                      </button>
                    </div>
                  ))}
                </div>
              </CollapsibleSection>
            </div>
          )}

          <div class="table-scroll ecbt-crud-table-wrap">
            <table class="data-table ecbt-crud-table" data-ecbyts-table="elements-crud">
              <thead>
                <tr>
                  <th>{copy.colName}</th>
                  <th>{copy.colType}</th>
                  <th>X (m)</th>
                  <th>Y (m)</th>
                  <th>Z (m)</th>
                  <th>{copy.colDims}</th>
                  <th>{copy.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {filteredElements.length === 0 ? (
                  <tr>
                    <td colSpan={7} class="kpi-meta">
                      Nenhum elemento encontrado. Clique em &quot;+ Novo Elemento&quot; para adicionar ao modelo.
                    </td>
                  </tr>
                ) : (
                  filteredElements.map((el) => {
                    const isEditing = editingElId === el.id;
                    const isConfirmingDel = confirmDeleteElId === el.id;
                    return (
                      <tr key={el.id} data-ecbyts-element-row={el.id}>
                        <td>
                          {isEditing ? (
                            <input
                              type="text"
                              class="text-input ecbt-crud-inline-input"
                              value={editElName}
                              aria-label="Editar nome do elemento"
                              onInput={(ev) => setEditElName(ev.currentTarget.value)}
                            />
                          ) : (
                            <div>
                              <strong>{displayElementLabel(el.label)}</strong>
                              {(el.isContainer === true ||
                                (el.parentId && el.parentId.length > 0) ||
                                (el.ports && el.ports.length > 0)) && (
                                <div class="kpi-meta" style={{ fontSize: '0.72rem' }}>
                                  {[
                                    el.isContainer === true
                                      ? langFamily === 'pt'
                                        ? 'Contêiner'
                                        : 'Container'
                                      : null,
                                    el.parentId
                                      ? `${langFamily === 'pt' ? 'Pai' : 'Parent'}: ${elementLabelById.get(el.parentId) ?? el.parentId}`
                                      : null,
                                    el.ports && el.ports.length > 0
                                      ? `${el.ports.length} ${langFamily === 'pt' ? 'porta(s) SI' : 'SI port(s)'}`
                                      : null,
                                  ]
                                    .filter((part): part is string => part !== null)
                                    .join(' · ')}
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <select
                              class="select-input ecbt-crud-inline-input"
                              value={editElTypeKey}
                              aria-label="Editar tipo do elemento"
                              onChange={(ev) => handleSelectEditElementType(ev.currentTarget.value)}
                            >
                              {ELEMENT_TYPE_OPTIONS.map((opt) => (
                                <option key={opt.optionKey} value={opt.optionKey}>
                                  {langFamily === 'pt' ? opt.labelPtBr : langFamily === 'es' ? opt.labelEs : opt.labelEn}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span>{formatElementFamilyLocalized(el, langFamily)}</span>
                          )}
                        </td>
                        <td class="mono-cell">
                          {isEditing ? (
                            <input
                              type="text"
                              class="text-input ecbt-crud-num-input"
                              value={editElX}
                              aria-label="Coordenada X"
                              onInput={(ev) => setEditElX(ev.currentTarget.value)}
                            />
                          ) : (
                            formatPtBrNumber(el.position.x, useCommaDecimal)
                          )}
                        </td>
                        <td class="mono-cell">
                          {isEditing ? (
                            <input
                              type="text"
                              class="text-input ecbt-crud-num-input"
                              value={editElY}
                              aria-label="Coordenada Y"
                              onInput={(ev) => setEditElY(ev.currentTarget.value)}
                            />
                          ) : (
                            formatPtBrNumber(el.position.y, useCommaDecimal)
                          )}
                        </td>
                        <td class="mono-cell">
                          {isEditing ? (
                            <input
                              type="text"
                              class="text-input ecbt-crud-num-input"
                              value={editElZ}
                              aria-label="Cota Z"
                              onInput={(ev) => setEditElZ(ev.currentTarget.value)}
                            />
                          ) : (
                            formatPtBrNumber(el.position.z, useCommaDecimal)
                          )}
                        </td>
                        <td class="mono-cell">
                          {isEditing ? (
                            <div class="ecbt-crud-dims-edit">
                              <input
                                type="text"
                                class="text-input ecbt-crud-num-input"
                                value={editElW}
                                aria-label="Largura L"
                                onInput={(ev) => setEditElW(ev.currentTarget.value)}
                              />
                              <input
                                type="text"
                                class="text-input ecbt-crud-num-input"
                                value={editElD}
                                aria-label="Profundidade P"
                                onInput={(ev) => setEditElD(ev.currentTarget.value)}
                              />
                              <input
                                type="text"
                                class="text-input ecbt-crud-num-input"
                                value={editElH}
                                aria-label="Altura A"
                                onInput={(ev) => setEditElH(ev.currentTarget.value)}
                              />
                            </div>
                          ) : (
                            `${formatPtBrNumber(el.dimensions.width, useCommaDecimal)} × ${formatPtBrNumber(el.dimensions.depth, useCommaDecimal)} × ${formatPtBrNumber(el.dimensions.height, useCommaDecimal)} m`
                          )}
                        </td>
                        <td>
                          <div class="ecbt-crud-row-actions">
                            {isEditing ? (
                              <>
                                <button
                                  type="button"
                                  class="btn btn-primary btn-sm"
                                  data-ecbyts-action="crud-save-element"
                                  onClick={() => handleSaveElementEdit(el.id)}
                                >
                                  {copy.crudSave}
                                </button>
                                <button
                                  type="button"
                                  class="btn btn-sm"
                                  onClick={() => setEditingElId(null)}
                                >
                                  {copy.crudCancel}
                                </button>
                              </>
                            ) : isConfirmingDel ? (
                              <>
                                <button
                                  type="button"
                                  class="btn btn-sm ecbt-crud-btn-danger"
                                  data-ecbyts-action="crud-confirm-delete-element"
                                  onClick={() => handleConfirmDeleteElement(el.id)}
                                >
                                  {copy.crudConfirm}
                                </button>
                                <button
                                  type="button"
                                  class="btn btn-sm"
                                  onClick={() => setConfirmDeleteElId(null)}
                                >
                                  {copy.crudBack}
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  class="btn btn-sm"
                                  data-ecbyts-action="crud-focus-element-3d"
                                  aria-label={`${copy.crudFocus3d} ${el.label}`}
                                  onClick={() => onFocusElementIn3d(el.id)}
                                >
                                  {copy.crudFocus3d}
                                </button>
                                <button
                                  type="button"
                                  class="btn btn-sm"
                                  disabled={isReadOnly}
                                  data-ecbyts-action="crud-edit-element"
                                  aria-label={`${copy.crudEdit} ${el.label}`}
                                  onClick={() => handleStartEditElement(el)}
                                >
                                  {copy.crudEdit}
                                </button>
                                <button
                                  type="button"
                                  class="btn btn-sm"
                                  disabled={isReadOnly}
                                  data-ecbyts-action="crud-delete-element"
                                  aria-label={`${copy.crudDelete} ${el.label}`}
                                  onClick={() => setConfirmDeleteElId(el.id)}
                                >
                                  {copy.crudDelete}
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <CollapsibleSection
            sectionId="crud-inout3d-wellprofile"
            titlePtBr={
              langFamily === 'pt'
                ? 'Portas In-Out 3D (SI) e Perfil Construtivo de Poço (NBR 15495-1 / 20 Litologias ABGE)'
                : 'Typed 3D In-Out (SI) Ports & Well Construction Profile (NBR 15495-1 / 20 ABGE Lithologies)'
            }
            summaryPtBr={
              langFamily === 'pt'
                ? `Balanços SI em 7 estados explícitos (${inOutSummary.totalPorts} porta(s)) e perfil litológico SVG interativo`
                : `SI balances across 7 explicit states (${inOutSummary.totalPorts} port(s)) and live SVG borehole log`
            }
            expanded={showInOutWellPanel}
            onToggle={() => setShowInOutWellPanel((prev) => !prev)}
            badgePtBr={
              inOutSummary.errorCount > 0
                ? `${inOutSummary.errorCount} alerta(s)`
                : `${inOutSummary.totalPorts} porta(s)`
            }
            badgeTone={inOutSummary.errorCount > 0 ? 'warn' : 'neutral'}
          >
            {LazyInOutWellPanel ? (
              <LazyInOutWellPanel
                locale={locale}
                snapshot={snapshot}
                onNotify={onNotify}
              />
            ) : (
              <div class="kpi-meta">
                {langFamily === 'pt'
                  ? 'Carregando painel de Portas In-Out 3D SI e Perfil NBR 15495-1...'
                  : 'Loading Typed 3D In-Out SI & NBR 15495-1 Well Profile panel...'}
              </div>
            )}
          </CollapsibleSection>
        </div>

        {/* SUB-TAB 2: MEDIÇÕES & LAUDOS */}
        <div
          role="tabpanel"
          hidden={activeSubTab !== 'observations'}
          aria-hidden={activeSubTab !== 'observations'}
          data-ecbyts-crud-panel="observations"
          class="ecbt-crud-panel"
        >
          <datalist id="ecbt-crud-substances-datalist">
            {substanceCatalog.datalistNames.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          <datalist id="ecbt-crud-units-datalist">
            <option value="ug/L" />
            <option value="mg/L" />
            <option value="mg/kg" />
            <option value="ug/m3" />
            <option value="ng/L" />
            <option value="pH" />
          </datalist>

          <div class="ecbt-crud-toolbar">
            <input
              type="search"
              class="text-input ecbt-crud-search"
              placeholder={copy.crudSearchObsPlaceholder}
              aria-label={copy.crudSearchObsPlaceholder}
              value={obsSearch}
              onInput={(ev) => setObsSearch(ev.currentTarget.value)}
            />
            <div class="ecbt-crud-row-actions">
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="crud-export-observations-csv"
                onClick={onExportObservationsCsv}
              >
                {copy.crudExportCsv}
              </button>
              <button
                type="button"
                class="btn btn-primary btn-sm"
                aria-expanded={showNewObsForm}
                disabled={isReadOnly}
                data-ecbyts-action="crud-toggle-new-observation"
                onClick={() =>
                  setShowNewObsForm((prev) => {
                    const next = !prev;
                    if (next && !newObsCampaign.trim()) {
                      setNewObsCampaign(resolveDefaultCampaignCode(snapshot));
                    }
                    return next;
                  })
                }
              >
                {showNewObsForm ? copy.crudCloseForm : copy.crudNewObservation}
              </button>
            </div>
          </div>

          {showNewObsForm && (
            <form
              class="ecbt-crud-form-card"
              data-ecbyts-form="crud-new-observation"
              onSubmit={handleCreateObservation}
            >
              <strong class="ecbt-crud-section-title">
                {langFamily === 'pt'
                  ? 'Registrar Nova Medição / Laudo Analítico'
                  : langFamily === 'es'
                    ? 'Registrar Nueva Medición / Informe Analítico'
                    : 'Record New Lab Measurement'}
              </strong>
              <div class="ecbt-crud-form-grid">
                <label class="control-field ecbt-crud-span-2">
                  <span class="control-label">{copy.colPoint}</span>
                  <select
                    class="select-input"
                    value={
                      snapshot.elements.some((e) => e.id === newObsElId)
                        ? newObsElId
                        : (snapshot.elements[0]?.id ?? '')
                    }
                    data-ecbyts-input="crud-new-obs-element"
                    onChange={(ev) => setNewObsElId(ev.currentTarget.value)}
                  >
                    {snapshot.elements.map((el) => (
                      <option key={el.id} value={el.id}>
                        {displayElementLabel(el.label)}
                      </option>
                    ))}
                  </select>
                </label>
                <label class="control-field">
                  <span class="control-label">{copy.colSubstance}</span>
                  <input
                    type="text"
                    class="text-input"
                    list="ecbt-crud-substances-datalist"
                    placeholder={
                      langFamily === 'pt'
                        ? 'Ex.: Benzeno, Nitrato, Chumbo...'
                        : langFamily === 'es'
                          ? 'Ej.: Benceno, Nitrato, Plomo...'
                          : 'e.g. Benzene, Nitrate (as N), Lead...'
                    }
                    value={newObsSubstance}
                    data-ecbyts-input="crud-new-obs-substance"
                    onInput={(ev) => setNewObsSubstance(ev.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">{copy.colValue}</span>
                  <input
                    type="text"
                    class="text-input"
                    placeholder={useCommaDecimal ? 'Ex.: 12,4' : 'e.g. 12.4'}
                    value={newObsValue}
                    data-ecbyts-input="crud-new-obs-value"
                    onInput={(ev) => setNewObsValue(ev.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">{copy.colUnit}</span>
                  <input
                    type="text"
                    class="text-input"
                    list="ecbt-crud-units-datalist"
                    value={newObsUnit}
                    onInput={(ev) => setNewObsUnit(ev.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">{copy.colMatrix}</span>
                  <select
                    class="select-input"
                    value={newObsMatrix}
                    onChange={(ev) =>
                      setNewObsMatrix(ev.currentTarget.value as ExtendedEnvironmentalMatrix)
                    }
                  >
                    {MATRIX_OPTIONS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {langFamily === 'pt' ? m.labelPtBr : langFamily === 'es' ? m.labelEs : m.labelEn}
                      </option>
                    ))}
                  </select>
                </label>
                <label class="control-field">
                  <span class="control-label">{copy.colCampaign}</span>
                  <input
                    type="text"
                    class="text-input"
                    placeholder={resolveDefaultCampaignCode(snapshot)}
                    value={newObsCampaign}
                    onInput={(ev) => setNewObsCampaign(ev.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">
                    {langFamily === 'pt' ? 'Base Química (Nitrato)' : 'Chemical Basis (Nitrate)'}
                  </span>
                  <select
                    class="select-input"
                    data-ecbyts-input="crud-new-obs-chemical-basis"
                    value={newObsChemicalBasis}
                    onChange={(ev) =>
                      setNewObsChemicalBasis(ev.currentTarget.value as '' | NitrateChemicalBasis)
                    }
                  >
                    <option value="">{langFamily === 'pt' ? 'Automática / N/A' : 'Auto / Not Nitrate'}</option>
                    <option value="as_N">{langFamily === 'pt' ? 'Como N (NO3-N)' : 'As N (NO3-N)'}</option>
                    <option value="as_NO3">{langFamily === 'pt' ? 'Como NO3' : 'As NO3 (ion)'}</option>
                  </select>
                </label>
                <label class="control-field">
                  <span class="control-label">
                    {langFamily === 'pt' ? 'Subuso / Critério Específico' : 'Land-Use / Tap Subcategory'}
                  </span>
                  <select
                    class="select-input"
                    data-ecbyts-input="crud-new-obs-land-use"
                    value={newObsLandUse}
                    onChange={(ev) =>
                      setNewObsLandUse(ev.currentTarget.value as '' | SoilLandUseSubcategory)
                    }
                  >
                    <option value="">{langFamily === 'pt' ? 'Padrão da Matriz' : 'Standard Matrix Use'}</option>
                    <option value="child_play_area">
                      {langFamily === 'pt' ? 'Área Infantil (BBodSchV Pb 200)' : 'Child Play Area (BBodSchV Pb 200)'}
                    </option>
                    <option value="garden_children_and_food_crops">
                      {langFamily === 'pt'
                        ? 'Horta + Crianças (BBodSchV Cd 2,0)'
                        : 'Children AND Food Crops (BBodSchV Cd 2.0)'}
                    </option>
                    <option value="potable_tap_compliance">
                      {langFamily === 'pt' ? 'Torneira Potável (40 CFR 141.80)' : 'PWS Tap Compliance (40 CFR 141.80)'}
                    </option>
                  </select>
                </label>
                <label class="inspector-lq-row ecbt-crud-span-2">
                  <input
                    type="checkbox"
                    checked={newObsBelowLq}
                    onChange={(ev) => setNewObsBelowLq(ev.currentTarget.checked)}
                  />
                  <span>
                    {langFamily === 'pt'
                      ? 'Resultado abaixo do limite de quantificação (<LQ)'
                      : langFamily === 'es'
                        ? 'Resultado por debajo del límite de cuantificación (<LC)'
                        : 'Non-detect below limit of quantitation (<LOQ)'}
                  </span>
                </label>
              </div>
              <div class="ecbt-crud-form-actions">
                <button
                  type="submit"
                  class="btn btn-primary btn-sm"
                  data-ecbyts-action="crud-submit-new-observation"
                >
                  {copy.crudSaveObsInModel}
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  onClick={() => setShowNewObsForm(false)}
                >
                  {copy.crudCancel}
                </button>
              </div>
            </form>
          )}

          <div class="table-scroll ecbt-crud-table-wrap">
            <table class="data-table ecbt-crud-table" data-ecbyts-table="observations-crud">
              <thead>
                <tr>
                  <th>{copy.colPoint}</th>
                  <th>{copy.colSubstance}</th>
                  <th>{copy.colValue}</th>
                  <th>{copy.colUnit}</th>
                  <th>{langFamily === 'en' ? '<LOQ' : '<LQ'}</th>
                  <th>{copy.colMatrix}</th>
                  <th>{copy.colCampaign}</th>
                  <th>{copy.colStatus}</th>
                  <th>{copy.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {filteredObservations.length === 0 ? (
                  <tr>
                    <td colSpan={9} class="kpi-meta">
                      {langFamily === 'pt'
                        ? 'Nenhuma medição cadastrada. Clique em "+ Nova Medição" ou importe uma planilha.'
                        : langFamily === 'es'
                          ? 'Sin mediciones registradas. Haga clic en "+ Nueva Medición" o importe una hoja.'
                          : 'No measurements recorded yet. Click "+ New Measurement" or import a spreadsheet.'}
                    </td>
                  </tr>
                ) : (
                  filteredObservations.map((obs) => {
                    const isEditing = editingObsId === obs.id;
                    const isConfirmingDel = confirmDeleteObsId === obs.id;
                    const verdict = verdictByObsId.get(obs.id);
                    const statusCode = verdict?.status ?? 'compliant';
                    const statusLabel =
                      statusCode === 'exceeded_vi'
                        ? copy.statusExceededVi
                        : statusCode === 'alert_vp'
                          ? copy.statusAlertVp
                          : copy.statusCompliant;
                    return (
                      <tr key={obs.id} data-ecbyts-observation-crud-row={obs.id}>
                        <td>
                          {isEditing ? (
                            <select
                              class="select-input ecbt-crud-inline-input"
                              value={editObsElId}
                              aria-label="Editar ponto da medição"
                              onChange={(ev) => setEditObsElId(ev.currentTarget.value)}
                            >
                              {snapshot.elements.map((el) => (
                                <option key={el.id} value={el.id}>
                                  {displayElementLabel(el.label)}
                                </option>
                              ))}
                            </select>
                          ) : (
                            elementLabelById.get(obs.elementId) ?? obs.elementId
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <div class="ecbt-crud-dims-edit">
                              <input
                                type="text"
                                class="text-input ecbt-crud-inline-input"
                                list="ecbt-crud-substances-datalist"
                                value={editObsSubstance}
                                aria-label="Editar substância"
                                onInput={(ev) => setEditObsSubstance(ev.currentTarget.value)}
                              />
                              <select
                                class="select-input ecbt-crud-inline-input"
                                aria-label="Chemical basis"
                                value={editObsChemicalBasis}
                                onChange={(ev) =>
                                  setEditObsChemicalBasis(
                                    ev.currentTarget.value as '' | NitrateChemicalBasis,
                                  )
                                }
                              >
                                <option value="">{langFamily === 'pt' ? 'Base: Auto' : 'Basis: Auto'}</option>
                                <option value="as_N">as N</option>
                                <option value="as_NO3">as NO3</option>
                              </select>
                              <select
                                class="select-input ecbt-crud-inline-input"
                                aria-label="Land-use subcategory"
                                value={editObsLandUse}
                                onChange={(ev) =>
                                  setEditObsLandUse(
                                    ev.currentTarget.value as '' | SoilLandUseSubcategory,
                                  )
                                }
                              >
                                <option value="">{langFamily === 'pt' ? 'Subuso: Padrão' : 'Subuse: Standard'}</option>
                                <option value="child_play_area">Child Play Area</option>
                                <option value="garden_children_and_food_crops">Children + Food Crops</option>
                                <option value="potable_tap_compliance">PWS Tap</option>
                              </select>
                            </div>
                          ) : (
                            <strong>
                              {resolveFriendlySubstanceName(
                                obs.substanceKey,
                                substanceCatalog.nameByKey,
                              )}
                              {obs.chemicalBasis === 'as_N'
                                ? ' (as N)'
                                : obs.chemicalBasis === 'as_NO3'
                                  ? ' (as NO3)'
                                  : ''}
                            </strong>
                          )}
                        </td>
                        <td class="mono-cell">
                          {isEditing ? (
                            <input
                              type="text"
                              class="text-input ecbt-crud-num-input"
                              value={editObsValue}
                              aria-label="Editar concentração"
                              onInput={(ev) => setEditObsValue(ev.currentTarget.value)}
                            />
                          ) : (
                            `${obs.belowDetectionLimit === true ? '<' : ''}${formatPtBrNumber(obs.concentration, useCommaDecimal)}`
                          )}
                        </td>
                        <td class="mono-cell">
                          {isEditing ? (
                            <input
                              type="text"
                              class="text-input ecbt-crud-num-input"
                              list="ecbt-crud-units-datalist"
                              value={editObsUnit}
                              aria-label="Editar unidade"
                              onInput={(ev) => setEditObsUnit(ev.currentTarget.value)}
                            />
                          ) : (
                            obs.unit
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <input
                              type="checkbox"
                              checked={editObsBelowLq}
                              aria-label="Abaixo do limite de quantificação"
                              onChange={(ev) => setEditObsBelowLq(ev.currentTarget.checked)}
                            />
                          ) : obs.belowDetectionLimit === true ? (
                            langFamily === 'pt' ? 'Sim (<LQ)' : langFamily === 'es' ? 'Sí (<LC)' : 'Yes (<LOQ)'
                          ) : (
                            langFamily === 'pt' ? 'Não' : 'No'
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <select
                              class="select-input ecbt-crud-inline-input"
                              value={editObsMatrix}
                              aria-label="Editar matriz"
                              onChange={(ev) =>
                                setEditObsMatrix(
                                  ev.currentTarget.value as ExtendedEnvironmentalMatrix,
                                )
                              }
                            >
                              {MATRIX_OPTIONS.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {langFamily === 'pt' ? m.labelPtBr : langFamily === 'es' ? m.labelEs : m.labelEn}
                                </option>
                              ))}
                            </select>
                          ) : (
                            formatMatrixLocalized(obs.matrix, langFamily)
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <input
                              type="text"
                              class="text-input ecbt-crud-inline-input"
                              value={editObsCampaign}
                              aria-label="Editar campanha"
                              onInput={(ev) => setEditObsCampaign(ev.currentTarget.value)}
                            />
                          ) : (
                            obs.campaignCode
                          )}
                        </td>
                        <td>
                          <span
                            class="status-badge"
                            data-status={statusCode}
                            title={verdict?.normativeSource ?? ''}
                          >
                            {statusLabel}
                          </span>
                        </td>
                        <td>
                          <div class="ecbt-crud-row-actions">
                            {isEditing ? (
                              <>
                                <button
                                  type="button"
                                  class="btn btn-primary btn-sm"
                                  data-ecbyts-action="crud-save-observation"
                                  onClick={() => handleSaveObservationRowEdit(obs.id)}
                                >
                                  {copy.crudSave}
                                </button>
                                <button
                                  type="button"
                                  class="btn btn-sm"
                                  onClick={() => setEditingObsId(null)}
                                >
                                  {copy.crudCancel}
                                </button>
                              </>
                            ) : isConfirmingDel ? (
                              <>
                                <button
                                  type="button"
                                  class="btn btn-sm ecbt-crud-btn-danger"
                                  data-ecbyts-action="crud-confirm-delete-observation"
                                  onClick={() => handleConfirmDeleteObservationRow(obs.id)}
                                >
                                  {copy.crudConfirm}
                                </button>
                                <button
                                  type="button"
                                  class="btn btn-sm"
                                  onClick={() => setConfirmDeleteObsId(null)}
                                >
                                  {copy.crudBack}
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  class="btn btn-sm"
                                  disabled={isReadOnly}
                                  data-ecbyts-action="crud-edit-observation"
                                  aria-label={`${copy.crudEdit} ${obs.id}`}
                                  onClick={() => handleStartEditObservationRow(obs)}
                                >
                                  {copy.crudEdit}
                                </button>
                                <button
                                  type="button"
                                  class="btn btn-sm"
                                  disabled={isReadOnly}
                                  data-ecbyts-action="crud-delete-observation"
                                  aria-label={`${copy.crudDelete} ${obs.id}`}
                                  onClick={() => setConfirmDeleteObsId(obs.id)}
                                >
                                  {copy.crudDelete}
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* SUB-TAB 3: IMPORTAR ARQUIVO (DROPZONE VISUAL AMIGÁVEL, ZERO PAREDE DE TEXTO CRU) */}
        <div
          role="tabpanel"
          hidden={activeSubTab !== 'import'}
          aria-hidden={activeSubTab !== 'import'}
          data-ecbyts-crud-panel="import"
          class="ecbt-crud-panel"
        >
          <label
            class={
              dropzoneHover
                ? 'ecbt-crud-dropzone ecbt-crud-dropzone-active'
                : 'ecbt-crud-dropzone'
            }
            data-ecbyts-panel="friendly-file-dropzone"
            onDragOver={(ev) => {
              ev.preventDefault();
              setDropzoneHover(true);
            }}
            onDragLeave={() => setDropzoneHover(false)}
            onDrop={(ev) => {
              ev.preventDefault();
              setDropzoneHover(false);
              const file = ev.dataTransfer?.files?.[0];
              if (file) void handleIncomingTuplaxFile(file);
            }}
          >
            <input
              type="file"
              multiple
              class="sr-file-input"
              data-ecbyts-input="etl-file-picker"
              accept=".xlsx,.pdf,.csv,.tsv,.txt,.json,.geojson,.ecbt,.ecokey,.shp,.dbf,.prj,.dxf,.ifc,.las,.kml,.glb,.gltf,.obj"
              onChange={handleSmartFileInputChange}
            />
            <strong class="ecbt-crud-dropzone-title">{copy.crudDropzoneTitle}</strong>
            <span class="kpi-meta">{copy.crudDropzoneHint}</span>
          </label>

          {tuplaxLoadingFile && (
            <div class="ecbt-crud-staging-card" role="status" aria-live="polite">
              <span class="kpi-meta">
                Extraindo e validando consenso TUPLAx em &quot;{tuplaxLoadingFile}&quot;...
              </span>
            </div>
          )}

          {tuplaxStaging && (
            <div
              class="ecbt-crud-staging-card ecbt-tuplax-staging-card"
              data-ecbyts-panel="tuplax-staging-preview"
            >
              <div class="ecbt-crud-staging-head">
                <div>
                  <strong class="ecbt-crud-section-title">
                    Prévia TUPLAx · {tuplaxStaging.fileName}
                  </strong>
                  <p class="kpi-meta" style={{ margin: '2px 0 0' }}>
                    Formato detectado: {formatTuplaxFormatPtBr(tuplaxStaging.result.formatDetected)}{' '}
                    · Orientação:{' '}
                    {formatTuplaxOrientationPtBr(tuplaxStaging.result.tableOrientation)} · Planilhas/Páginas:{' '}
                    {tuplaxStaging.result.sheetsExtracted} · SHA-256:{' '}
                    {tuplaxStaging.result.sourceSha256.slice(0, 12)}
                  </p>
                </div>
                <div class="ecbt-crud-row-actions">
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    disabled={isReadOnly || tuplaxStaging.result.observations.length === 0}
                    data-ecbyts-action="apply-tuplax-staging"
                    onClick={handleApplyTuplaxStaging}
                  >
                    Aplicar ao Modelo ({tuplaxStaging.result.observations.length})
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm"
                    data-ecbyts-action="dismiss-tuplax-staging"
                    onClick={() => setTuplaxStaging(null)}
                  >
                    Descartar
                  </button>
                </div>
              </div>

              <div class="ecbt-tuplax-counters" data-ecbyts-panel="tuplax-counters">
                <div class="ecbt-tuplax-counter-box">
                  <span>Amostras extraídas</span>
                  <strong data-ecbyts-tuplax-metric="observations">
                    {tuplaxStaging.result.observations.length}
                  </strong>
                </div>
                <div class="ecbt-tuplax-counter-box">
                  <span>Células NULL preservadas (nunca viram 0)</span>
                  <strong data-ecbyts-tuplax-metric="nulls">
                    {tuplaxStaging.result.nullCellsCount}
                  </strong>
                </div>
                <div class="ecbt-tuplax-counter-box">
                  <span>Zeros reais (0)</span>
                  <strong data-ecbyts-tuplax-metric="zeros">
                    {tuplaxStaging.result.zeroCellsCount}
                  </strong>
                </div>
                <div class="ecbt-tuplax-counter-box">
                  <span>Valores &lt;LQ / &lt;LD</span>
                  <strong data-ecbyts-tuplax-metric="censored">
                    {tuplaxStaging.result.censoredCount}
                  </strong>
                </div>
              </div>

              <div class="ecbt-tuplax-consensus-bar" data-ecbyts-panel="tuplax-consensus-summary">
                <span>
                  Consenso TUPLAx: {tuplaxStaging.result.tuplaxConsensusSummary.totalGroups}{' '}
                  grupo(s) · Unânimes: {tuplaxStaging.result.tuplaxConsensusSummary.unanimousCount}{' '}
                  · Maioria: {tuplaxStaging.result.tuplaxConsensusSummary.majorityAcceptedCount} ·
                  Conflitos: {tuplaxStaging.result.tuplaxConsensusSummary.conflictCount} · Aceite:{' '}
                  {formatPtBrNumber(tuplaxStaging.result.tuplaxConsensusSummary.autoAcceptRatePct)}%
                  · Entropia H:{' '}
                  {formatPtBrNumber(tuplaxStaging.result.tuplaxConsensusSummary.meanEntropy)}
                </span>
              </div>

              {tuplaxStaging.result.warnings.length > 0 && (
                <ul class="ecbt-tuplax-warnings" data-ecbyts-panel="tuplax-warnings">
                  {tuplaxStaging.result.warnings.map((warn, idx) => (
                    <li key={`tw-${idx}`}>{warn}</li>
                  ))}
                </ul>
              )}

              {tuplaxStaging.result.observations.length > 0 && (
                <div class="table-scroll ecbt-crud-table-wrap">
                  <table class="data-table ecbt-crud-table" data-ecbyts-table="tuplax-staging-preview">
                    <thead>
                      <tr>
                        <th>{copy.colPoint}</th>
                        <th>{copy.colSubstance}</th>
                        <th>{copy.colValue}</th>
                        <th>{copy.colUnit}</th>
                        <th>{copy.colMatrix}</th>
                        <th>Consenso</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tuplaxStaging.result.observations.slice(0, 40).map((obs) => (
                        <tr key={obs.id}>
                          <td>{obs.elementId}</td>
                          <td>
                            {resolveFriendlySubstanceName(
                              obs.substanceKey,
                              substanceCatalog.nameByKey,
                            )}
                          </td>
                          <td class="mono-cell">
                            {obs.belowDetectionLimit === true
                              ? obs.censoringQualifier
                                ? `${obs.censoringQualifier} `
                                : '<'
                              : ''}
                            {formatPtBrNumber(obs.concentration)}
                          </td>
                          <td class="mono-cell">{obs.unit}</td>
                          <td>{formatMatrixLocalized(obs.matrix, langFamily)}</td>
                          <td>{obs.tuplaxConsensusStatus}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          <div class="ecbt-crud-templates-bar">
            <span class="kpi-meta">{copy.crudTemplatesLabel}</span>
            <a
              class="btn btn-sm"
              href="/docs/templates/lims_csv"
              download="template_lims_ecbyts.csv"
              data-ecbyts-action="etl-download-template-csv"
            >
              Modelo CSV
            </a>
            <a
              class="btn btn-sm"
              href="/docs/templates/geojson_wells"
              download="template_pocos_ecbyts.geojson"
              data-ecbyts-action="etl-download-template-geojson"
            >
              Modelo GeoJSON
            </a>
            <a
              class="btn btn-sm"
              href="/docs/templates/ecbt_minimal"
              download="template_minimo.ecbt.json"
              data-ecbyts-action="etl-download-template-ecbt"
            >
              Modelo .ecbt
            </a>
          </div>

          {etlStagingPreview && (
            <div class="ecbt-crud-staging-card">
              <div class="ecbt-crud-staging-head">
                <div>
                  <strong class="ecbt-crud-section-title">{copy.crudStagingPreviewTitle}</strong>
                  <p class="kpi-meta" style={{ margin: '2px 0 0' }}>
                    {copy.triageAdmit}: {etlStagingPreview.gatekeeper.admitCount} ·{' '}
                    {copy.triageCaveat}: {etlStagingPreview.gatekeeper.caveatCount} ·{' '}
                    {copy.triageQuarantine}: {etlStagingPreview.gatekeeper.quarantineCount} · &lt;LQ:{' '}
                    {etlStagingPreview.censoredPreservedCount}
                  </p>
                </div>
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  disabled={isReadOnly}
                  data-ecbyts-action="apply-etl-staging"
                  onClick={onApplyEtlStaging}
                >
                  {copy.crudApplyModel} ({stagedReadyCount})
                </button>
              </div>

              <div class="table-scroll ecbt-crud-table-wrap">
                <table class="data-table ecbt-crud-table" data-ecbyts-table="etl-staging-preview">
                  <thead>
                    <tr>
                      <th>{copy.colPoint}</th>
                      <th>{copy.colSubstance}</th>
                      <th>{copy.colValue}</th>
                      <th>{copy.colUnit}</th>
                      <th>{copy.colTriage}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stagedTableRows.length === 0 ? (
                      <tr>
                        <td colSpan={5} class="kpi-meta">
                          Envie um arquivo acima para visualizar as leituras antes de aplicar.
                        </td>
                      </tr>
                    ) : (
                      stagedTableRows.map((row) => (
                        <tr key={row.id}>
                          <td>{row.stationId}</td>
                          <td>{row.substance}</td>
                          <td class="mono-cell">{row.valueText}</td>
                          <td class="mono-cell">{row.unit}</td>
                          <td>
                            <span class="status-badge" data-status={row.triageTone}>
                              {row.triageLabel}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {legacyIntakeSlot}

          <details class="ecbt-crud-details" data-ecbyts-disclosure="etl-manual-paste">
            <summary>{copy.crudManualPasteSummary}</summary>
            <div class="ecbt-crud-details-body">
              <div class="messenger-filter-pills">
                {UNIFIED_ETL_LAB_PROFILES.map((p) => (
                  <button
                    key={p.profileId}
                    type="button"
                    class={
                      etlProfileId === p.profileId
                        ? 'messenger-filter-chip messenger-filter-chip-active'
                        : 'messenger-filter-chip'
                    }
                    onClick={() => onChangeEtlProfileId(p.profileId)}
                  >
                    <span>{p.labelPtBr}</span>
                  </button>
                ))}
              </div>
              <textarea
                class="textarea-input"
                rows={5}
                data-ecbyts-input="etl-paste-table"
                value={etlRawText}
                onInput={(ev) => onChangeEtlRawText(ev.currentTarget.value)}
              />
              {advancedImportSlot}
            </div>
          </details>

          <details class="ecbt-crud-details" data-ecbyts-disclosure="etl-unit-converter">
            <summary>{copy.crudUnitConverterSummary}</summary>
            <div class="ecbt-crud-details-body" data-ecbyts-panel="safe-unit-converter">
              <div class="messenger-inline-actions">
                <input
                  type="text"
                  class="text-input ecbt-crud-num-input"
                  value={unitConvValue}
                  aria-label="Valor para converter"
                  onInput={(ev) => setUnitConvValue(ev.currentTarget.value)}
                />
                <select
                  class="select-input"
                  value={unitConvFrom}
                  aria-label="Unidade de origem"
                  onChange={(ev) => setUnitConvFrom(ev.currentTarget.value)}
                >
                  <option value="ng/L">ng/L (água)</option>
                  <option value="ug/L">ug/L (água)</option>
                  <option value="mg/L">mg/L (água)</option>
                  <option value="mg/kg">mg/kg (solo)</option>
                  <option value="g/kg">g/kg (solo)</option>
                  <option value="ug/m3">ug/m3 (ar)</option>
                  <option value="mg/m3">mg/m3 (ar)</option>
                </select>
                <span>para</span>
                <select
                  class="select-input"
                  value={unitConvTo}
                  aria-label="Unidade de destino"
                  onChange={(ev) => setUnitConvTo(ev.currentTarget.value)}
                >
                  <option value="mg/L">mg/L (água)</option>
                  <option value="ug/L">ug/L (água)</option>
                  <option value="ng/L">ng/L (água)</option>
                  <option value="mg/kg">mg/kg (solo)</option>
                  <option value="g/kg">g/kg (solo)</option>
                  <option value="ug/m3">ug/m3 (ar)</option>
                  <option value="mg/m3">mg/m3 (ar)</option>
                </select>
              </div>
              {unitConversionResult && <p class="kpi-meta">{unitConversionResult.summaryPtBr}</p>}
            </div>
          </details>
        </div>

        {/* SUB-TAB 4: CENÁRIOS COMPARATIVOS S0 / S1 / S2 */}
        <div
          role="tabpanel"
          hidden={activeSubTab !== 'scenarios'}
          aria-hidden={activeSubTab !== 'scenarios'}
          data-ecbyts-crud-panel="scenarios"
          class="ecbt-crud-panel"
        >
          <div class="ecbt-crud-scenarios-bar">
            <div class="ecbt-crud-row-actions">
              <button
                type="button"
                class={
                  scenarioState.activeScenarioId === 'S0' ? 'btn btn-primary btn-sm' : 'btn btn-sm'
                }
                data-ecbyts-scenario-btn="S0"
                onClick={() => handleCloneOrActivateScenario('S0')}
              >
                {copy.crudScenarioS0Label}
              </button>
              <button
                type="button"
                class={
                  scenarioState.activeScenarioId === 'S1' ? 'btn btn-primary btn-sm' : 'btn btn-sm'
                }
                data-ecbyts-scenario-btn="S1"
                onClick={() => handleCloneOrActivateScenario('S1')}
              >
                {scenarioState.s1 ? copy.crudScenarioS1Label : copy.crudCreateS1}
              </button>
              <button
                type="button"
                class={
                  scenarioState.activeScenarioId === 'S2' ? 'btn btn-primary btn-sm' : 'btn btn-sm'
                }
                data-ecbyts-scenario-btn="S2"
                onClick={() => handleCloneOrActivateScenario('S2')}
              >
                {scenarioState.s2 ? copy.crudScenarioS2Label : copy.crudCreateS2}
              </button>
            </div>
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="restore-scenario-s0"
              onClick={() => handleCloneOrActivateScenario('S0')}
            >
              {copy.crudRestoreS0}
            </button>
          </div>

          <div class="ecbt-crud-compare-grid">
            <div class="ecbt-crud-compare-card">
              <span class="control-label">{copy.crudScenarioBaseCard}</span>
              <div class="ecbt-crud-metric-list">
                <div>
                  <span>{copy.crudTabElements}</span>
                  <strong>{s0Metrics.elementsCount}</strong>
                </div>
                <div>
                  <span>{langFamily === 'pt' ? 'Alertas legais (VP/VI)' : langFamily === 'es' ? 'Alertas normativas' : 'Regulatory alerts'}</span>
                  <strong>{s0Metrics.legalAlertsCount}</strong>
                </div>
                <div>
                  <span>ECBT Score</span>
                  <strong>{s0Metrics.ecbtScore100}/100</strong>
                </div>
                <div>
                  <span>{copy.hudNetBalanceSub}</span>
                  <strong>
                    {s0Metrics.netValueBrl > 0 ? '+' : ''}
                    {formatCompactCurrencyForJurisdiction(s0Metrics.netValueBrl, effectiveJurisdiction)}
                  </strong>
                </div>
              </div>
            </div>

            <div class="ecbt-crud-compare-card ecbt-crud-compare-card-active">
              <span class="control-label">
                {copy.crudScenarioActiveCard} ({scenarioState.activeScenarioId})
              </span>
              <div class="ecbt-crud-metric-list">
                <div>
                  <span>{copy.crudTabElements}</span>
                  <strong>
                    {activeMetrics.elementsCount} (
                    {activeMetrics.elementsCount - s0Metrics.elementsCount >= 0 ? '+' : ''}
                    {activeMetrics.elementsCount - s0Metrics.elementsCount})
                  </strong>
                </div>
                <div>
                  <span>{langFamily === 'pt' ? 'Alertas legais (VP/VI)' : langFamily === 'es' ? 'Alertas normativas' : 'Regulatory alerts'}</span>
                  <strong>
                    {activeMetrics.legalAlertsCount} (
                    {activeMetrics.legalAlertsCount - s0Metrics.legalAlertsCount >= 0 ? '+' : ''}
                    {activeMetrics.legalAlertsCount - s0Metrics.legalAlertsCount})
                  </strong>
                </div>
                <div>
                  <span>ECBT Score</span>
                  <strong>
                    {activeMetrics.ecbtScore100}/100 (
                    {activeMetrics.ecbtScore100 - s0Metrics.ecbtScore100 >= 0 ? '+' : ''}
                    {activeMetrics.ecbtScore100 - s0Metrics.ecbtScore100})
                  </strong>
                </div>
                <div>
                  <span>{copy.hudNetBalanceSub}</span>
                  <strong>
                    {activeMetrics.netValueBrl > 0 ? '+' : ''}
                    {formatCompactCurrencyForJurisdiction(activeMetrics.netValueBrl, effectiveJurisdiction)}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          <div class="ecbt-crud-form-card">
            <strong class="ecbt-crud-section-title">
              {copy.crudScenarioElementsHeading} ({scenarioState.activeScenarioId})
            </strong>
            <p class="kpi-meta" style={{ margin: '0 0 8px' }}>
              {scenarioState.activeScenarioId === 'S0'
                ? langFamily === 'pt'
                  ? 'S0 mantém o projeto original imutável. Clique em "+ Criar S1 Alternativa" ou "+ Criar S2 Otimizado" acima para ligar ou desligar elementos e comparar resultados sem perder S0.'
                  : langFamily === 'es'
                    ? 'S0 mantiene el proyecto original inmutable. Cree S1 o S2 arriba para activar o desactivar elementos sin perder S0.'
                    : 'S0 preserves the original baseline model. Create S1 or S2 above to toggle elements on/off and compare outcomes without altering S0.'
                : langFamily === 'pt'
                  ? `Marque ou desmarque elementos abaixo para simular a cena 3D e o DRE no cenário ${scenarioState.activeScenarioId}.`
                  : langFamily === 'es'
                    ? `Active o desactive elementos abajo para simular el escenario ${scenarioState.activeScenarioId}.`
                    : `Check or uncheck elements below to simulate the 3D scene and financial balance in scenario ${scenarioState.activeScenarioId}.`}
            </p>
            <div class="ecbt-crud-scenario-elements-grid">
              {allScenarioCatalogElements.map((el) => {
                const isIncluded = snapshot.elements.some((curr) => curr.id === el.id);
                return (
                  <label key={el.id} class="ecbt-crud-scenario-toggle">
                    <input
                      type="checkbox"
                      checked={isIncluded}
                      disabled={scenarioState.activeScenarioId === 'S0' || isReadOnly}
                      onChange={() => handleToggleElementInActiveScenario(el)}
                    />
                    <span>
                      <strong>{displayElementLabel(el.label)}</strong>
                      <small>{formatElementFamilyLocalized(el, langFamily)}</small>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
