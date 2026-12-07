// AGPL-3.0-only — Clean-room open platform user cases, 33-family palette, custom flows & free-text twin generator for ecbyts-zero.

import { PROCESS_STREAM_KINDS } from '../contracts/physicalRouteStreams.ts';

import type {
  AnalyticalObservation,
  CartridgeAttachment,
  EntityDataOrigin,
  GhgActivityInput,
  Iso4217Code,
  LcaStageInput,
  LicenseConditionItem,
  NitrateChemicalBasis,
  QuantityScaleKind,
  RegulatoryMatrix,
  SnapshotEpistemicClass,
  SoilLandUseSubcategory,
  TransportFieldLayerSpec,
  TwinElement,
  TwinElementFamily,
  TwinProjectSnapshot,
  UniversalUnitSymbol,
  VerticalDomainId,
} from '../contracts/types.ts';
import { validGeodeticOrigin, validRaciData, validRtDecisions } from './projectSnapshotMetadata.ts';
import type { AssemblyArchetype, AssetFamily33 } from '../viz3d/glbAssetPipeline.ts';
import {
  canonicalizeSubstanceKey,
  extractImplicitChemicalBasis,
  NORMATIVE_CRITERIA,
} from './normativeCatalog.ts';
import { stripDemoToCleanBlueprint } from './universalCartridgeRuntime.ts';
import { convertQuantityValue, resolveUniversalUnit, validateObservationDimensionalCoherence } from './universalDimensionalAndCartridgeCore.ts';
import type {
  ShowcaseAtmospherePreset,
  ShowcaseCaseEntry,
  ShowcaseRouteFlow,
  ShowcaseTerrainStyle,
  SystemicStreamKind,
} from './showcaseCasesAndSystemicLens.ts';

// ---------------------------------------------------------------------------
// Constants & Shared Open-Platform Contracts
// ---------------------------------------------------------------------------

export const USER_SAVED_CASES_STORAGE_KEY = 'ecbyts_zero_user_saved_cases_v1' as const;
export const USER_CASE_BUNDLE_SCHEMA_VERSION = 'ecbt.user-case-bundle/1.0.0' as const;
export const MAX_USER_CASE_BUNDLE_JSON_BYTES = 1_572_864; // 1.5 MiB fail-closed import ceiling
const MAX_JSON_NESTING_DEPTH = 16;
const MAX_ATTRIBUTE_VALUE_LENGTH = 512;
const MAX_TAGS_PER_CASE = 32;
const CAD_GRID_SNAP_STEP_M = 2;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface UserSavedCaseRecord {
  readonly caseId: string;
  readonly title: string;
  readonly sectorId: string;
  readonly customSectorLabel: string;
  readonly tags: readonly string[];
  readonly snapshot: TwinProjectSnapshot;
  readonly terrainStyle: ShowcaseTerrainStyle;
  readonly atmospherePreset: ShowcaseAtmospherePreset;
  readonly routeFlows: readonly ShowcaseRouteFlow[];
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
  readonly forkedFromId?: string;
}

export interface CreateUserCaseInput {
  readonly caseId?: string;
  readonly title: string;
  readonly sectorId?: string;
  readonly customSectorLabel?: string;
  readonly tags?: readonly string[];
  readonly snapshot: TwinProjectSnapshot;
  readonly terrainStyle?: ShowcaseTerrainStyle;
  readonly atmospherePreset?: ShowcaseAtmospherePreset;
  readonly routeFlows?: readonly ShowcaseRouteFlow[];
  readonly forkedFromId?: string;
  readonly nowIso?: string;
}

export type RemixableCaseSource =
  | ShowcaseCaseEntry
  | UserSavedCaseRecord
  | {
      readonly caseId: string;
      readonly title?: string;
      readonly titlePtBr?: string;
      readonly sectorId?: string;
      readonly customSectorLabel?: string;
      readonly tags?: readonly string[];
      readonly snapshot: TwinProjectSnapshot;
      readonly terrainStyle?: ShowcaseTerrainStyle;
      readonly atmospherePreset?: ShowcaseAtmospherePreset;
      readonly routeFlows?: readonly ShowcaseRouteFlow[];
    };

export interface CloneCaseRemixOptions {
  readonly newCaseId?: string;
  readonly newTitle?: string;
  readonly sectorId?: string;
  readonly customSectorLabel?: string;
  readonly extraTags?: readonly string[];
  readonly nowIso?: string;
  /** When true, strips synthetic demo data via stripDemoToCleanBlueprint and promotes to REAL_PROJECT_DRAFT. */
  readonly stripDemoData?: boolean;
}

export interface PersistUserCasesResult {
  readonly ok: boolean;
  readonly savedCount: number;
  readonly bytesWritten: number;
  readonly errorPtBr?: string;
}

export interface UserCaseBundleEnvelope {
  readonly schemaVersion: typeof USER_CASE_BUNDLE_SCHEMA_VERSION;
  readonly exportedAtIso: string;
  readonly record: UserSavedCaseRecord;
}

export type UserCaseImportErrorCode =
  | 'EMPTY_INPUT'
  | 'PAYLOAD_TOO_LARGE'
  | 'MALFORMED_JSON'
  | 'MAX_NESTING_EXCEEDED'
  | 'PROTOTYPE_POLLUTION_DETECTED'
  | 'UNSUPPORTED_SCHEMA_VERSION'
  | 'INVALID_SCHEMA'
  | 'INVALID_SNAPSHOT'
  | 'INVALID_ROUTE_FLOWS';

export type ImportUserCaseBundleResult =
  | {
      readonly ok: true;
      readonly record: UserSavedCaseRecord;
      readonly warnings: readonly string[];
    }
  | {
      readonly ok: false;
      readonly errorCode: UserCaseImportErrorCode;
      readonly errorMessagePtBr: string;
    };

export type PaletteCategoryId =
  | 'water_sanitation'
  | 'hydrogeology_subsurface'
  | 'buildings_energy'
  | 'fleet_operations'
  | 'emissions_monitoring'
  | 'ecology_receptors'
  | 'custom_open';

export interface UniversalElementPreset {
  readonly presetId: string;
  readonly category: PaletteCategoryId;
  readonly categoryLabelPtBr: string;
  readonly labelPtBr: string;
  readonly descriptionPtBr: string;
  readonly family: TwinElementFamily;
  readonly assetFamily: AssetFamily33;
  readonly assemblyKind: AssemblyArchetype;
  readonly semanticAssemblyTag: string;
  readonly defaultDimensions: {
    readonly width: number;
    readonly depth: number;
    readonly height: number;
  };
  readonly defaultElevationZ: number;
  readonly defaultAttributes: Readonly<Record<string, string | number | boolean>>;
}

export interface CreateElementFromPaletteInput {
  readonly presetId: string;
  readonly customLabel?: string;
  readonly x?: number;
  readonly y?: number;
  readonly z?: number;
  readonly width?: number;
  readonly depth?: number;
  readonly height?: number;
  readonly partitionId?: string;
  readonly familyOverride?: TwinElementFamily;
  readonly assetFamilyOverride?: AssetFamily33;
  readonly customAttributes?: Readonly<Record<string, string | number | boolean>>;
  readonly updatedAtIso?: string;
}

export interface CreateElementFromPaletteResult {
  readonly nextSnapshot: TwinProjectSnapshot;
  readonly createdElement: TwinElement;
}

export type RouteFlowCategory = SystemicStreamKind;

export type ConnectCustomRouteFlowInput =
  | {
      readonly fromElementId: string;
      readonly toElementId: string;
      readonly category: RouteFlowCategory;
      readonly streamKind?: SystemicStreamKind;
      readonly labelPtBr: string;
      readonly flowRateLabel?: string;
    }
  | {
      readonly fromElementId: string;
      readonly toElementId: string;
      readonly streamKind: SystemicStreamKind;
      readonly category?: RouteFlowCategory;
      readonly labelPtBr: string;
      readonly flowRateLabel?: string;
    };

export type RouteFlowConnectErrorCode =
  | 'SELF_LOOP_FORBIDDEN'
  | 'DUPLICATE_FLOW_EDGE'
  | 'INVALID_FLOW_INPUT';

export type ConnectCustomRouteFlowResult =
  | {
      readonly ok: true;
      readonly flows: readonly ShowcaseRouteFlow[];
      readonly createdFlow: ShowcaseRouteFlow;
    }
  | {
      readonly ok: false;
      readonly flows: readonly ShowcaseRouteFlow[];
      readonly reasonCode: RouteFlowConnectErrorCode;
      readonly reasonPtBr: string;
    };

export type ExtendedEnvironmentalMatrix =
  | 'groundwater'
  | 'surface_water_effluent'
  | 'soil_industrial'
  | 'soil_residential'
  | 'soil_agricultural'
  | 'ambient_air_emission'
  | 'noise_vibration_ohs'
  | 'solid_waste_tailings'
  | 'sediment_biota';

export interface ExtendedMatrixOption {
  readonly matrixId: ExtendedEnvironmentalMatrix;
  readonly labelPtBr: string;
  readonly descriptionPtBr: string;
  readonly canonicalRegulatoryMatrix: RegulatoryMatrix;
  readonly canonicalObservationUnit: 'ug/L' | 'mg/kg';
  readonly defaultDisplayUnit: string;
  readonly suggestedUnits: readonly string[];
  readonly referenceStandardsPtBr: string;
}

export interface OpenParameterObservationInput {
  readonly elementId: string;
  readonly parameterName: string;
  readonly concentration: number;
  readonly unit: string;
  readonly matrix: ExtendedEnvironmentalMatrix;
  readonly customLimitValue?: number;
  readonly casNumber?: string;
  readonly campaignCode?: string;
  readonly sampledAtIso?: string;
  readonly belowDetectionLimit?: boolean;
  readonly chemicalBasis?: NitrateChemicalBasis;
  readonly landUseSubcategory?: SoilLandUseSubcategory;
}

export type OpenParameterStatus =
  | 'compliant'
  | 'alert_80pct'
  | 'exceeded_custom_limit'
  | 'inconclusive_censored'
  | 'unbounded';

export interface OpenParameterMetadata {
  readonly observationId: string;
  readonly elementId: string;
  readonly substanceKey: string;
  readonly parameterName: string;
  readonly concentration: number;
  readonly displayUnit: string;
  readonly extendedMatrix: ExtendedEnvironmentalMatrix;
  readonly canonicalMatrix: RegulatoryMatrix;
  readonly canonicalUnit: 'ug/L' | 'mg/kg';
  readonly customLimitValue?: number;
  readonly casNumber?: string;
  readonly customStatus: OpenParameterStatus;
  readonly ratioToCustomLimit: number | null;
}

export interface OpenParameterObservationResult {
  readonly nextSnapshot: TwinProjectSnapshot;
  readonly observation: AnalyticalObservation;
  readonly metadata: OpenParameterMetadata;
}

export interface PlainDescriptionTwinInput {
  readonly title: string;
  readonly sectorLabel?: string;
  readonly descriptionText: string;
  readonly crsEpsg?: number;
  readonly nowIso?: string;
}

export interface GeneratedTwinFromDescriptionResult {
  readonly caseRecord: UserSavedCaseRecord;
  readonly snapshot: TwinProjectSnapshot;
  readonly routeFlows: readonly ShowcaseRouteFlow[];
  readonly terrainStyle: ShowcaseTerrainStyle;
  readonly atmospherePreset: ShowcaseAtmospherePreset;
  readonly detectedKeywords: readonly string[];
  readonly matchedCategories: readonly string[];
  readonly usedGenericFallback: boolean;
}

// ---------------------------------------------------------------------------
// Internal Validation Sets & Helpers
// ---------------------------------------------------------------------------

const ALLOWED_TERRAIN_STYLES: ReadonlySet<ShowcaseTerrainStyle> = new Set<ShowcaseTerrainStyle>([
  'sanitation_aerial',
  'mine_relief',
  'datacenter_aerial',
  'urban_forest',
  'industrial_site',
]);

const ALLOWED_ATMOSPHERE_PRESETS: ReadonlySet<ShowcaseAtmospherePreset> =
  new Set<ShowcaseAtmospherePreset>(['aerial', 'cartographic', 'flat', 'golden_hour']);

const ALLOWED_STREAM_KINDS: ReadonlySet<SystemicStreamKind> = new Set<SystemicStreamKind>([
  ...PROCESS_STREAM_KINDS,
  'electricity',
  'water_cooling',
  'gases_plume',
  'pfas_metals_runoff',
]);

const ALLOWED_TWIN_FAMILIES: ReadonlySet<TwinElementFamily> = new Set<TwinElementFamily>([
  'monitoring_well',
  'soil_stratum',
  'contaminant_plume',
  'engineered_structure',
  'emission_source',
  'iot_sensor',
  'sensitive_receptor',
  'water_body',
]);

const ALLOWED_VERTICALS: ReadonlySet<VerticalDomainId> = new Set<VerticalDomainId>([
  'contaminated_sites',
  'geotech_dams',
  'agro_carbon_mrv',
  'mining_aggregates',
  'occupational_ohs',
  'atmospheric_emissions',
  'water_sanitation',
]);

const ALLOWED_REGULATORY_MATRICES: ReadonlySet<RegulatoryMatrix> = new Set<RegulatoryMatrix>([
  'soil_residential',
  'soil_industrial',
  'soil_agricultural',
  'groundwater', 'surface_water', 'surface_water_effluent', 'effluent', 'soil', 'solo', 'sediment', 'tailings',
]);

const FORBIDDEN_PROTOTYPE_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
  '__definegetter__',
  '__definesetter__',
  '__lookupgetter__',
  '__lookupsetter__',
  'tostring',
  'valueof',
  'hasownproperty',
  'isprototypeof',
  'propertyisenumerable',
  'tolocalestring',
]);

const SAFE_CUSTOM_ATTRIBUTE_KEY_RE = /^[A-Za-z][A-Za-z0-9_.:-]{0,63}$/;

let monotonicIdCounter = 0;

function nextMonotonicSuffix(): string {
  monotonicIdCounter += 1;
  return monotonicIdCounter.toString(36).padStart(3, '0');
}

function hashFnv1a32(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function normalizeAsciiText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function slugifyToken(raw: string, fallback: string, maxLen = 36): string {
  const normalized = normalizeAsciiText(raw)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen)
    .replace(/-+$/g, '');
  return normalized.length > 0 ? normalized : fallback;
}

function snakeCaseToken(raw: string, fallback: string, maxLen = 40): string {
  const normalized = normalizeAsciiText(raw)
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, maxLen)
    .replace(/_+$/g, '');
  return normalized.length > 0 ? normalized : fallback;
}

function roundMetric(value: number): number {
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function snapCoordinateToGrid2m(value: number): number {
  const snapped = Math.round(value / CAD_GRID_SNAP_STEP_M) * CAD_GRID_SNAP_STEP_M;
  return Object.is(snapped, -0) ? 0 : snapped;
}

function sanitizeTags(rawTags: readonly string[] | undefined): readonly string[] {
  if (!Array.isArray(rawTags)) {
    return Object.freeze([]);
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tag of rawTags) {
    if (typeof tag !== 'string') {
      continue;
    }
    const cleaned = tag.trim().slice(0, 64);
    if (cleaned.length === 0) {
      continue;
    }
    const lower = cleaned.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      out.push(cleaned);
      if (out.length >= MAX_TAGS_PER_CASE) {
        break;
      }
    }
  }
  return Object.freeze(out);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value) as unknown;
  return proto === Object.prototype || proto === null;
}

function inspectJsonSafety(
  value: unknown,
  depth: number,
): 'ok' | 'MAX_NESTING_EXCEEDED' | 'PROTOTYPE_POLLUTION_DETECTED' {
  if (depth > MAX_JSON_NESTING_DEPTH) {
    return 'MAX_NESTING_EXCEEDED';
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      const check = inspectJsonSafety(value[i], depth + 1);
      if (check !== 'ok') {
        return check;
      }
    }
    return 'ok';
  }
  if (typeof value === 'object' && value !== null) {
    const keys = Object.getOwnPropertyNames(value);
    for (const key of keys) {
      if (FORBIDDEN_PROTOTYPE_KEYS.has(key.toLowerCase())) {
        return 'PROTOTYPE_POLLUTION_DETECTED';
      }
      const child = (value as Record<string, unknown>)[key];
      const check = inspectJsonSafety(child, depth + 1);
      if (check !== 'ok') {
        return check;
      }
    }
  }
  return 'ok';
}

export function isSafeCustomAttributeKey(key: string): boolean {
  if (typeof key !== 'string') {
    return false;
  }
  const trimmed = key.trim();
  if (trimmed.length === 0 || trimmed !== key) {
    return false;
  }
  if (FORBIDDEN_PROTOTYPE_KEYS.has(trimmed.toLowerCase())) {
    return false;
  }
  return SAFE_CUSTOM_ATTRIBUTE_KEY_RE.test(trimmed);
}

function assertSafeCustomAttributeKey(key: string): string {
  if (typeof key !== 'string' || FORBIDDEN_PROTOTYPE_KEYS.has(key.trim().toLowerCase())) {
    throw new RangeError(
      `[FORBIDDEN_ATTRIBUTE_KEY] Chave de atributo bloqueada por segurança contra poluição de protótipo: "${String(key)}".`,
    );
  }
  if (!isSafeCustomAttributeKey(key)) {
    throw new RangeError(
      `[INVALID_ATTRIBUTE_KEY] Chave de atributo inválida: "${key}". Use apenas letras, números e _ . : - (iniciando por letra, até 64 caracteres).`,
    );
  }
  return key;
}

function assertSafeAttributePrimitive(
  value: string | number | boolean,
): string | number | boolean {
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new RangeError(
        `[INVALID_ATTRIBUTE_VALUE] Valor numérico do atributo deve ser finito (recebido: ${String(value)}).`,
      );
    }
    return Object.is(value, -0) ? 0 : value;
  }
  if (typeof value === 'string') {
    if (value.length > MAX_ATTRIBUTE_VALUE_LENGTH) {
      throw new RangeError(
        `[INVALID_ATTRIBUTE_VALUE] Texto do atributo excede o limite de ${MAX_ATTRIBUTE_VALUE_LENGTH} caracteres.`,
      );
    }
    return value;
  }
  throw new RangeError(
    '[INVALID_ATTRIBUTE_VALUE] Valor de atributo deve ser texto, número finito ou booleano.',
  );
}

function buildSafeAttributeRecord(
  source: Readonly<Record<string, string | number | boolean>>,
): Readonly<Record<string, string | number | boolean>> {
  const safeObj: Record<string, string | number | boolean> = {};
  for (const key of Object.getOwnPropertyNames(source)) {
    if (FORBIDDEN_PROTOTYPE_KEYS.has(key.toLowerCase())) {
      continue;
    }
    const rawVal = source[key];
    if (
      typeof rawVal === 'string' ||
      (typeof rawVal === 'number' && Number.isFinite(rawVal)) ||
      typeof rawVal === 'boolean'
    ) {
      Object.defineProperty(safeObj, key, {
        value: typeof rawVal === 'number' && Object.is(rawVal, -0) ? 0 : rawVal,
        enumerable: true,
        writable: false,
        configurable: false,
      });
    }
  }
  return Object.freeze(safeObj);
}

function cloneTwinElement(el: TwinElement): TwinElement {
  return Object.freeze({
    id: el.id,
    partitionId: el.partitionId,
    family: el.family,
    label: el.label,
    position: Object.freeze({
      x: roundMetric(el.position.x),
      y: roundMetric(el.position.y),
      z: roundMetric(el.position.z),
    }),
    dimensions: Object.freeze({
      width: roundMetric(el.dimensions.width),
      depth: roundMetric(el.dimensions.depth),
      height: roundMetric(el.dimensions.height),
    }),
    attributes: buildSafeAttributeRecord(el.attributes),
    ...(el.dataOrigin !== undefined ? { dataOrigin: el.dataOrigin } : {}),
  });
}

function cloneTransportFieldLayers(
  layers: readonly TransportFieldLayerSpec[],
): readonly TransportFieldLayerSpec[] {
  return Object.freeze(
    layers.map((layer) =>
      Object.freeze({
        layerId: layer.layerId,
        aspectId: layer.aspectId,
        labelPtBr: layer.labelPtBr,
        enabled: layer.enabled,
        geometryMode: layer.geometryMode,
        preferential: Object.freeze({ ...layer.preferential }),
        frequencySectors: Object.freeze(
          layer.frequencySectors.map((sector) => Object.freeze({ ...sector })),
        ),
        calmRegime: Object.freeze({ ...layer.calmRegime }),
        extremeTail: Object.freeze({ ...layer.extremeTail }),
        dispersivity: Object.freeze({ ...layer.dispersivity }),
        ...(layer.spatialField !== undefined
          ? {
              spatialField: Object.freeze({
                ...layer.spatialField,
                pumpingWells: Object.freeze(
                  layer.spatialField.pumpingWells.map((well) => Object.freeze({ ...well })),
                ),
              }),
            }
          : {}),
        ...(layer.topologicalGraph !== undefined
          ? {
              topologicalGraph: Object.freeze({
                ...layer.topologicalGraph,
                nodes: Object.freeze(
                  layer.topologicalGraph.nodes.map((node) => Object.freeze({ ...node })),
                ),
                edges: Object.freeze(
                  layer.topologicalGraph.edges.map((edge) => Object.freeze({ ...edge })),
                ),
              }),
            }
          : {}),
        ...(layer.conduitOverrideAttested !== undefined
          ? { conduitOverrideAttested: layer.conduitOverrideAttested }
          : {}),
        ...(layer.conduitOverrideJustification !== undefined
          ? { conduitOverrideJustification: layer.conduitOverrideJustification }
          : {}),
      }),
    ),
  );
}

function cloneActiveCartridges(
  cartridges: readonly CartridgeAttachment[],
): readonly CartridgeAttachment[] {
  return Object.freeze(
    cartridges.map((item) =>
      Object.freeze({
        cartridgeId: item.cartridgeId,
        namespace: item.namespace,
        version: item.version,
        scope: item.scope,
        priority: item.priority,
        validFromUtc: item.validFromUtc,
        ...(item.validToUtc !== undefined ? { validToUtc: item.validToUtc } : {}),
        ...(item.sha256 !== undefined ? { sha256: item.sha256 } : {}),
        provenanceTier: item.provenanceTier,
      }),
    ),
  );
}

function cloneSnapshot(
  snapshot: TwinProjectSnapshot,
  overrides?: { readonly projectId?: string; readonly title?: string; readonly updatedAtIso?: string },
): TwinProjectSnapshot {
  return Object.freeze({
    projectId: overrides?.projectId ?? snapshot.projectId,
    title: overrides?.title ?? snapshot.title,
    vertical: snapshot.vertical,
    crsEpsg: snapshot.crsEpsg,
    updatedAtIso: overrides?.updatedAtIso ?? snapshot.updatedAtIso,
    ...(snapshot.epistemicClass !== undefined ? { epistemicClass: snapshot.epistemicClass } : {}),
    ...(snapshot.promotedFromDemoId !== undefined
      ? { promotedFromDemoId: snapshot.promotedFromDemoId }
      : {}),
    elements: Object.freeze(snapshot.elements.map((el) => cloneTwinElement(el))),
    observations: Object.freeze(
      snapshot.observations.map((obs) =>
        Object.freeze({
          id: obs.id,
          elementId: obs.elementId,
          campaignCode: obs.campaignCode,
          sampledAtIso: obs.sampledAtIso,
          substanceKey: obs.substanceKey,
          matrix: obs.matrix,
          concentration: obs.concentration,
          unit: obs.unit,
          ...(obs.chemicalBasis !== undefined ? { chemicalBasis: obs.chemicalBasis } : {}),
          ...(obs.landUseSubcategory !== undefined
            ? { landUseSubcategory: obs.landUseSubcategory }
            : {}),
          ...(obs.belowDetectionLimit === true ? { belowDetectionLimit: true } : {}),
          ...(obs.scaleKind !== undefined ? { scaleKind: obs.scaleKind } : {}),
          ...(obs.uncertaintyExpanded !== undefined
            ? { uncertaintyExpanded: obs.uncertaintyExpanded }
            : {}),
          ...(obs.coverageFactorK !== undefined ? { coverageFactorK: obs.coverageFactorK } : {}),
          ...(obs.lod !== undefined ? { lod: obs.lod } : {}),
          ...(obs.loq !== undefined ? { loq: obs.loq } : {}),
          ...(obs.dataOrigin !== undefined ? { dataOrigin: obs.dataOrigin } : {}),
          ...(obs.rawValueText !== undefined ? { rawValueText: obs.rawValueText } : {}),
          ...(obs.censoringQualifier !== undefined
            ? { censoringQualifier: obs.censoringQualifier }
            : {}),
          ...(obs.sourceSha256 !== undefined ? { sourceSha256: obs.sourceSha256 } : {}),
          ...(obs.sourceTableRef !== undefined ? { sourceTableRef: obs.sourceTableRef } : {}),
          ...(obs.sampledAtUnknown === true ? { sampledAtUnknown: true } : {}),
        }),
      ),
    ),
    conditions: Object.freeze(
      snapshot.conditions.map((cond) =>
        Object.freeze({
          id: cond.id,
          code: cond.code,
          phase: cond.phase,
          description: cond.description,
          dueAtIso: cond.dueAtIso,
          completedRatio: cond.completedRatio,
          ...(cond.evidenceHash !== undefined ? { evidenceHash: cond.evidenceHash } : {}),
          gravity: cond.gravity,
          urgency: cond.urgency,
          tendency: cond.tendency,
          ...(cond.dataOrigin !== undefined ? { dataOrigin: cond.dataOrigin } : {}),
        }),
      ),
    ),
    ghgInputs: Object.freeze(
      snapshot.ghgInputs.map((ghg) =>
        Object.freeze({
          id: ghg.id,
          scope: ghg.scope,
          category: ghg.category,
          quantity: ghg.quantity,
          unit: ghg.unit,
          emissionFactorKgCo2ePerUnit: ghg.emissionFactorKgCo2ePerUnit,
          ...(ghg.dataOrigin !== undefined ? { dataOrigin: ghg.dataOrigin } : {}),
        }),
      ),
    ),
    lcaInputs: Object.freeze(
      snapshot.lcaInputs.map((lca) =>
        Object.freeze({
          stageName: lca.stageName,
          massKg: lca.massKg,
          gwpKgCo2ePerKg: lca.gwpKgCo2ePerKg,
          waterLitersPerKg: lca.waterLitersPerKg,
          energyMjPerKg: lca.energyMjPerKg,
          ...(lca.dataOrigin !== undefined ? { dataOrigin: lca.dataOrigin } : {}),
        }),
      ),
    ),
    ...(snapshot.transportFields !== undefined
      ? { transportFields: cloneTransportFieldLayers(snapshot.transportFields) }
      : {}),
    ...(snapshot.domainCartridgeId !== undefined
      ? { domainCartridgeId: snapshot.domainCartridgeId }
      : {}),
    ...(snapshot.activeCartridges !== undefined
      ? { activeCartridges: cloneActiveCartridges(snapshot.activeCartridges) }
      : {}),
    ...(snapshot.baseCurrency !== undefined ? { baseCurrency: snapshot.baseCurrency } : {}),
    ...(snapshot.geodeticOrigin !== undefined ? { geodeticOrigin: structuredClone(snapshot.geodeticOrigin) } : {}),
    ...(snapshot.raciMatrix !== undefined ? { raciMatrix: structuredClone(snapshot.raciMatrix) } : {}),
    ...(snapshot.rtDecisions !== undefined ? { rtDecisions: structuredClone(snapshot.rtDecisions) } : {}),
  });
}

function cloneRouteFlows(flows: readonly ShowcaseRouteFlow[] | undefined): readonly ShowcaseRouteFlow[] {
  if (!Array.isArray(flows)) {
    return Object.freeze([]);
  }
  return Object.freeze(
    flows.map((flow) =>
      Object.freeze({
        id: flow.id,
        fromElementId: flow.fromElementId,
        toElementId: flow.toElementId,
        streamKind: flow.streamKind,
        label: flow.label,
      }),
    ),
  );
}

function resolveStorage(explicit?: StorageLike | null): StorageLike | null {
  if (explicit !== undefined) {
    return explicit;
  }
  try {
    const candidate = (globalThis as { readonly localStorage?: StorageLike }).localStorage;
    if (
      candidate !== undefined &&
      candidate !== null &&
      typeof candidate.getItem === 'function' &&
      typeof candidate.setItem === 'function'
    ) {
      return candidate;
    }
  } catch {
    return null;
  }
  return null;
}

// ---------------------------------------------------------------------------
// 1. Unlimited User Cases Library (CRUD, Remix, Storage & Fail-Closed JSON)
// ---------------------------------------------------------------------------

export function createUserCaseRecord(input: CreateUserCaseInput): UserSavedCaseRecord {
  const nowIso = input.nowIso?.trim() || new Date().toISOString();
  const title = input.title.trim() || input.snapshot.title.trim() || 'Caso Personalizado';
  const sectorId = input.sectorId?.trim() || 'custom';
  const customSectorLabel = input.customSectorLabel?.trim() || 'Setor Personalizado';
  const caseId =
    input.caseId?.trim() ||
    `user-case-${slugifyToken(title, 'twin', 28)}-${nextMonotonicSuffix()}`;

  const terrainStyle: ShowcaseTerrainStyle =
    input.terrainStyle !== undefined && ALLOWED_TERRAIN_STYLES.has(input.terrainStyle)
      ? input.terrainStyle
      : 'industrial_site';

  const atmospherePreset: ShowcaseAtmospherePreset =
    input.atmospherePreset !== undefined && ALLOWED_ATMOSPHERE_PRESETS.has(input.atmospherePreset)
      ? input.atmospherePreset
      : 'aerial';

  const snapshot = cloneSnapshot(input.snapshot, {
    projectId: input.snapshot.projectId.trim() || caseId,
    title,
    updatedAtIso: nowIso,
  });

  const forkedFromId = input.forkedFromId?.trim();

  return Object.freeze({
    caseId,
    title,
    sectorId,
    customSectorLabel,
    tags: sanitizeTags(input.tags),
    snapshot,
    terrainStyle,
    atmospherePreset,
    routeFlows: cloneRouteFlows(input.routeFlows),
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
    ...(forkedFromId !== undefined && forkedFromId.length > 0 ? { forkedFromId } : {}),
  });
}

export function cloneCaseAsUserRemix(
  source: RemixableCaseSource,
  options?: CloneCaseRemixOptions,
): UserSavedCaseRecord {
  const nowIso = options?.nowIso?.trim() || new Date().toISOString();
  const sourceTitle =
    ('title' in source && typeof source.title === 'string' && source.title.trim().length > 0
      ? source.title.trim()
      : undefined) ??
    ('titlePtBr' in source &&
    typeof source.titlePtBr === 'string' &&
    source.titlePtBr.trim().length > 0
      ? source.titlePtBr.trim()
      : undefined) ??
    source.snapshot.title.trim();

  const newTitle = options?.newTitle?.trim() || `${sourceTitle} (Remix)`;
  const newCaseId =
    options?.newCaseId?.trim() ||
    `remix-${slugifyToken(source.caseId, 'case', 20)}-${nextMonotonicSuffix()}`;

  const sourceSectorId =
    'sectorId' in source && typeof source.sectorId === 'string' && source.sectorId.trim().length > 0
      ? source.sectorId.trim()
      : source.snapshot.vertical;

  const sourceSectorLabel =
    'customSectorLabel' in source &&
    typeof source.customSectorLabel === 'string' &&
    source.customSectorLabel.trim().length > 0
      ? source.customSectorLabel.trim()
      : 'badgePtBr' in source && typeof source.badgePtBr === 'string'
        ? source.badgePtBr
        : 'Remix Personalizado';

  const baseTags: readonly string[] =
    'tags' in source && Array.isArray(source.tags) ? source.tags : [source.caseId];
  const mergedTags = sanitizeTags([...baseTags, 'remix', ...(options?.extraTags ?? [])]);

  const clonedSnapshot =
    options?.stripDemoData === true
      ? stripDemoToCleanBlueprint(source.snapshot, {
          newProjectId: newCaseId,
          newTitle,
          updatedAtIso: nowIso,
        })
      : cloneSnapshot(source.snapshot, {
          projectId: newCaseId,
          title: newTitle,
          updatedAtIso: nowIso,
        });

  return createUserCaseRecord({
    caseId: newCaseId,
    title: newTitle,
    sectorId: options?.sectorId?.trim() || sourceSectorId,
    customSectorLabel: options?.customSectorLabel?.trim() || sourceSectorLabel,
    tags: mergedTags,
    snapshot: clonedSnapshot,
    terrainStyle: source.terrainStyle ?? 'industrial_site',
    atmospherePreset: source.atmospherePreset ?? 'aerial',
    routeFlows: source.routeFlows ?? [],
    forkedFromId: source.caseId,
    nowIso,
  });
}

export function upsertUserSavedCase(
  cases: readonly UserSavedCaseRecord[],
  record: UserSavedCaseRecord,
  nowIso?: string,
): readonly UserSavedCaseRecord[] {
  const existingIndex = cases.findIndex((item) => item.caseId === record.caseId);
  const stamp = nowIso?.trim() || record.updatedAtIso || new Date().toISOString();

  if (existingIndex === -1) {
    const inserted: UserSavedCaseRecord = Object.freeze({
      ...record,
      updatedAtIso: stamp,
    });
    return Object.freeze([...cases, inserted]);
  }

  const existing = cases[existingIndex];
  const updated: UserSavedCaseRecord = Object.freeze({
    ...record,
    createdAtIso: existing?.createdAtIso ?? record.createdAtIso,
    updatedAtIso: stamp,
  });

  const next = cases.map((item, idx) => (idx === existingIndex ? updated : item));
  return Object.freeze(next);
}

export function deleteUserSavedCase(
  cases: readonly UserSavedCaseRecord[],
  caseId: string,
): readonly UserSavedCaseRecord[] {
  const next = cases.filter((item) => item.caseId !== caseId);
  return next.length === cases.length ? cases : Object.freeze(next);
}

export function renameUserSavedCase(
  cases: readonly UserSavedCaseRecord[],
  caseId: string,
  newTitle: string,
  nowIso?: string,
): readonly UserSavedCaseRecord[] {
  const trimmedTitle = newTitle.trim();
  if (trimmedTitle.length === 0) {
    return cases;
  }

  let changed = false;
  const stamp = nowIso?.trim() || new Date().toISOString();
  const next = cases.map((item) => {
    if (item.caseId !== caseId) {
      return item;
    }
    changed = true;
    return Object.freeze({
      ...item,
      title: trimmedTitle,
      updatedAtIso: stamp,
      snapshot: cloneSnapshot(item.snapshot, {
        title: trimmedTitle,
        updatedAtIso: stamp,
      }),
    });
  });

  return changed ? Object.freeze(next) : cases;
}

const ALLOWED_ENTITY_DATA_ORIGINS: ReadonlySet<EntityDataOrigin> = new Set<EntityDataOrigin>([
  'synthetic_demo',
  'blueprint_scaffold',
  'field_measured',
  'lab_edd_merkle',
  'unverified_legacy',
]);

const ALLOWED_EPISTEMIC_CLASSES: ReadonlySet<SnapshotEpistemicClass> =
  new Set<SnapshotEpistemicClass>([
    'SANDBOX_DEMO',
    'REAL_PROJECT_DRAFT',
    'CUSTODY_CANDIDATE',
  ]);

function readValidDataOrigin(raw: Record<string, unknown>): EntityDataOrigin | undefined | null {
  const val = raw['dataOrigin'];
  if (val === undefined) return undefined;
  if (typeof val !== 'string' || !ALLOWED_ENTITY_DATA_ORIGINS.has(val as EntityDataOrigin)) {
    return null;
  }
  return val as EntityDataOrigin;
}

function validateTwinElementFromUnknown(raw: unknown): TwinElement | null {
  if (!isPlainRecord(raw)) return null;
  if (typeof raw['id'] !== 'string' || raw['id'].trim().length === 0) return null;
  if (typeof raw['partitionId'] !== 'string' || raw['partitionId'].trim().length === 0) return null;
  if (
    typeof raw['family'] !== 'string' ||
    !ALLOWED_TWIN_FAMILIES.has(raw['family'] as TwinElementFamily)
  ) {
    return null;
  }
  if (typeof raw['label'] !== 'string' || raw['label'].trim().length === 0) return null;

  const pos = raw['position'];
  const dim = raw['dimensions'];
  const attrs = raw['attributes'];
  if (!isPlainRecord(pos) || !isPlainRecord(dim) || !isPlainRecord(attrs)) return null;

  const x = pos['x'];
  const y = pos['y'];
  const z = pos['z'];
  const width = dim['width'];
  const depth = dim['depth'];
  const height = dim['height'];

  if (
    typeof x !== 'number' ||
    !Number.isFinite(x) ||
    typeof y !== 'number' ||
    !Number.isFinite(y) ||
    typeof z !== 'number' ||
    !Number.isFinite(z)
  ) {
    return null;
  }

  if (
    typeof width !== 'number' ||
    !Number.isFinite(width) ||
    width <= 0 ||
    typeof depth !== 'number' ||
    !Number.isFinite(depth) ||
    depth <= 0 ||
    typeof height !== 'number' ||
    !Number.isFinite(height) ||
    height <= 0
  ) {
    return null;
  }

  const sanitizedAttributes: Record<string, string | number | boolean> = {};
  for (const attrKey of Object.getOwnPropertyNames(attrs)) {
    if (FORBIDDEN_PROTOTYPE_KEYS.has(attrKey.toLowerCase())) {
      return null;
    }
    const val = attrs[attrKey];
    if (
      typeof val === 'string' ||
      (typeof val === 'number' && Number.isFinite(val)) ||
      typeof val === 'boolean'
    ) {
      sanitizedAttributes[attrKey] = val;
    } else {
      return null;
    }
  }

  const dataOriginEl = readValidDataOrigin(raw);
  if (dataOriginEl === null) return null;

  return Object.freeze({
    id: raw['id'].trim(),
    partitionId: raw['partitionId'].trim(),
    family: raw['family'] as TwinElementFamily,
    label: raw['label'].trim(),
    position: Object.freeze({ x: roundMetric(x), y: roundMetric(y), z: roundMetric(z) }),
    dimensions: Object.freeze({
      width: roundMetric(width),
      depth: roundMetric(depth),
      height: roundMetric(height),
    }),
    attributes: buildSafeAttributeRecord(sanitizedAttributes),
    ...(dataOriginEl !== undefined ? { dataOrigin: dataOriginEl } : {}),
  });
}

function validateObservationFromUnknown(raw: unknown): AnalyticalObservation | null {
  if (!isPlainRecord(raw)) return null;
  if (typeof raw['id'] !== 'string' || raw['id'].trim().length === 0) return null;
  if (typeof raw['elementId'] !== 'string' || raw['elementId'].trim().length === 0) return null;
  if (typeof raw['campaignCode'] !== 'string' || raw['campaignCode'].trim().length === 0) return null;
  if (typeof raw['sampledAtIso'] !== 'string') return null;
  const sampledAtTrimmed = raw['sampledAtIso'].trim();
  const sampledAtUnknownRaw = raw['sampledAtUnknown'];
  if (sampledAtUnknownRaw !== undefined && typeof sampledAtUnknownRaw !== 'boolean') return null;
  if (sampledAtTrimmed.length === 0 && sampledAtUnknownRaw !== true) {
    // Allow empty sampledAtIso only when collection date is unknown (or explicitly flagged)
  }
  if (typeof raw['substanceKey'] !== 'string' || raw['substanceKey'].trim().length === 0) return null;
  if (
    typeof raw['matrix'] !== 'string' ||
    !ALLOWED_REGULATORY_MATRICES.has(raw['matrix'] as RegulatoryMatrix)
  ) {
    return null;
  }
  const concentration = raw['concentration'];
  if (typeof concentration !== 'number' || !Number.isFinite(concentration)) {
    return null;
  }
  const unit = raw['unit'];
  if (typeof unit !== 'string' || unit.trim().length === 0) {
    return null;
  }
  const belowDetectionLimit = raw['belowDetectionLimit'];
  if (belowDetectionLimit !== undefined && typeof belowDetectionLimit !== 'boolean') {
    return null;
  }
  if (belowDetectionLimit === true && concentration <= 0) {
    return null;
  }

  const scaleKindRaw = raw['scaleKind'];
  if (
    scaleKindRaw !== undefined &&
    scaleKindRaw !== 'linear_ratio' &&
    scaleKindRaw !== 'affine_interval' &&
    scaleKindRaw !== 'logarithmic_ph' &&
    scaleKindRaw !== 'logarithmic_db' &&
    scaleKindRaw !== 'cyclic_angle_deg'
  ) {
    return null;
  }
  const uncertaintyExpanded = raw['uncertaintyExpanded'];
  if (
    uncertaintyExpanded !== undefined &&
    (typeof uncertaintyExpanded !== 'number' ||
      !Number.isFinite(uncertaintyExpanded) ||
      uncertaintyExpanded < 0)
  ) {
    return null;
  }
  const coverageFactorK = raw['coverageFactorK'];
  if (
    coverageFactorK !== undefined &&
    (typeof coverageFactorK !== 'number' || !Number.isFinite(coverageFactorK) || coverageFactorK <= 0)
  ) {
    return null;
  }
  const lod = raw['lod'];
  if (lod !== undefined && (typeof lod !== 'number' || !Number.isFinite(lod) || lod <= 0)) {
    return null;
  }
  const loq = raw['loq'];
  if (loq !== undefined && (typeof loq !== 'number' || !Number.isFinite(loq) || loq <= 0)) {
    return null;
  }

  const obsOrigin = readValidDataOrigin(raw);
  if (obsOrigin === null) return null;

  const rawChemicalBasis = raw['chemicalBasis'];
  if (
    rawChemicalBasis !== undefined &&
    rawChemicalBasis !== 'as_N' &&
    rawChemicalBasis !== 'as_NO3'
  ) {
    return null;
  }
  const resolvedChemicalBasis: NitrateChemicalBasis | undefined =
    rawChemicalBasis !== undefined
      ? rawChemicalBasis
      : extractImplicitChemicalBasis(raw['substanceKey']);

  const rawLandUse = raw['landUseSubcategory'];
  if (
    rawLandUse !== undefined &&
    rawLandUse !== 'standard' &&
    rawLandUse !== 'child_play_area' &&
    rawLandUse !== 'garden_children_and_food_crops' &&
    rawLandUse !== 'potable_tap_compliance'
  ) {
    return null;
  }

  const rawValueText = raw['rawValueText'];
  if (rawValueText !== undefined && typeof rawValueText !== 'string') return null;

  const censoringQualifier = raw['censoringQualifier'];
  if (
    censoringQualifier !== undefined &&
    censoringQualifier !== '<' &&
    censoringQualifier !== '<LQ' &&
    censoringQualifier !== '<LD' &&
    censoringQualifier !== 'ND'
  ) {
    return null;
  }

  const sourceSha256 = raw['sourceSha256'];
  if (
    sourceSha256 !== undefined &&
    (typeof sourceSha256 !== 'string' || !/^[0-9a-f]{64}$/i.test(sourceSha256.trim()))
  ) {
    return null;
  }

  const sourceTableRef = raw['sourceTableRef'];
  if (sourceTableRef !== undefined && typeof sourceTableRef !== 'string') return null;
  const candidate: AnalyticalObservation = Object.freeze({
    id: raw['id'].trim(),
    elementId: raw['elementId'].trim(),
    campaignCode: raw['campaignCode'].trim(),
    sampledAtIso: sampledAtTrimmed,
    ...(sampledAtUnknownRaw === true || sampledAtTrimmed.length === 0
      ? { sampledAtUnknown: true }
      : {}),
    substanceKey: raw['substanceKey'].trim(),
    matrix: raw['matrix'] as RegulatoryMatrix,
    concentration,
    unit: unit.trim() as UniversalUnitSymbol,
    ...(resolvedChemicalBasis !== undefined ? { chemicalBasis: resolvedChemicalBasis } : {}),
    ...(rawLandUse !== undefined
      ? { landUseSubcategory: rawLandUse as SoilLandUseSubcategory }
      : {}),
    ...(belowDetectionLimit === true ? { belowDetectionLimit: true } : {}),
    ...(scaleKindRaw !== undefined ? { scaleKind: scaleKindRaw as QuantityScaleKind } : {}),
    ...(uncertaintyExpanded !== undefined ? { uncertaintyExpanded } : {}),
    ...(coverageFactorK !== undefined ? { coverageFactorK } : {}),
    ...(lod !== undefined ? { lod } : {}),
    ...(loq !== undefined ? { loq } : {}),
    ...(obsOrigin !== undefined ? { dataOrigin: obsOrigin } : {}),
    ...(typeof rawValueText === 'string' ? { rawValueText } : {}),
    ...(censoringQualifier !== undefined ? { censoringQualifier } : {}),
    ...(typeof sourceSha256 === 'string'
      ? { sourceSha256: sourceSha256.trim().toLowerCase() }
      : {}),
    ...(typeof sourceTableRef === 'string' ? { sourceTableRef } : {}),
  });

  if (candidate.unit === 'ug/L' || candidate.unit === 'mg/kg') {
    if (candidate.concentration < 0) return null;
    if (lod !== undefined && loq !== undefined && loq < lod) return null;
    return candidate;
  }

  const coherence = validateObservationDimensionalCoherence(candidate);
  if (!coherence.coherent) {
    return null;
  }
  return candidate;
}

function validateConditionFromUnknown(raw: unknown): LicenseConditionItem | null {
  if (!isPlainRecord(raw)) return null;
  if (
    typeof raw['id'] !== 'string' ||
    typeof raw['code'] !== 'string' ||
    (raw['phase'] !== 'LP' && raw['phase'] !== 'LI' && raw['phase'] !== 'LO') ||
    typeof raw['description'] !== 'string' ||
    typeof raw['dueAtIso'] !== 'string' ||
    typeof raw['completedRatio'] !== 'number' ||
    !Number.isFinite(raw['completedRatio']) ||
    raw['completedRatio'] < 0 ||
    raw['completedRatio'] > 1
  ) {
    return null;
  }
  const g = raw['gravity'];
  const u = raw['urgency'];
  const t = raw['tendency'];
  const isGut = (n: unknown): n is 1 | 2 | 3 | 4 | 5 =>
    n === 1 || n === 2 || n === 3 || n === 4 || n === 5;
  if (!isGut(g) || !isGut(u) || !isGut(t)) {
    return null;
  }
  const evidenceHash = raw['evidenceHash'];
  if (evidenceHash !== undefined && typeof evidenceHash !== 'string') {
    return null;
  }
  const condOrigin = readValidDataOrigin(raw);
  if (condOrigin === null) return null;
  return Object.freeze({
    id: raw['id'],
    code: raw['code'],
    phase: raw['phase'],
    description: raw['description'],
    dueAtIso: raw['dueAtIso'],
    completedRatio: raw['completedRatio'],
    ...(evidenceHash !== undefined ? { evidenceHash } : {}),
    gravity: g,
    urgency: u,
    tendency: t,
    ...(condOrigin !== undefined ? { dataOrigin: condOrigin } : {}),
  });
}

function validateGhgFromUnknown(raw: unknown): GhgActivityInput | null {
  if (!isPlainRecord(raw)) return null;
  const scope = raw['scope'];
  if (
    typeof raw['id'] !== 'string' ||
    (scope !== 1 && scope !== 2 && scope !== 3) ||
    typeof raw['category'] !== 'string' ||
    typeof raw['quantity'] !== 'number' ||
    !Number.isFinite(raw['quantity']) ||
    raw['quantity'] < 0 ||
    typeof raw['unit'] !== 'string' ||
    typeof raw['emissionFactorKgCo2ePerUnit'] !== 'number' ||
    !Number.isFinite(raw['emissionFactorKgCo2ePerUnit']) ||
    raw['emissionFactorKgCo2ePerUnit'] < 0
  ) {
    return null;
  }
  const ghgOrigin = readValidDataOrigin(raw);
  if (ghgOrigin === null) return null;
  return Object.freeze({
    id: raw['id'],
    scope,
    category: raw['category'],
    quantity: raw['quantity'],
    unit: raw['unit'],
    emissionFactorKgCo2ePerUnit: raw['emissionFactorKgCo2ePerUnit'],
    ...(ghgOrigin !== undefined ? { dataOrigin: ghgOrigin } : {}),
  });
}

function validateLcaFromUnknown(raw: unknown): LcaStageInput | null {
  if (!isPlainRecord(raw)) return null;
  if (
    typeof raw['stageName'] !== 'string' ||
    typeof raw['massKg'] !== 'number' ||
    !Number.isFinite(raw['massKg']) ||
    raw['massKg'] < 0 ||
    typeof raw['gwpKgCo2ePerKg'] !== 'number' ||
    !Number.isFinite(raw['gwpKgCo2ePerKg']) ||
    typeof raw['waterLitersPerKg'] !== 'number' ||
    !Number.isFinite(raw['waterLitersPerKg']) ||
    typeof raw['energyMjPerKg'] !== 'number' ||
    !Number.isFinite(raw['energyMjPerKg'])
  ) {
    return null;
  }
  const lcaOrigin = readValidDataOrigin(raw);
  if (lcaOrigin === null) return null;
  return Object.freeze({
    stageName: raw['stageName'],
    massKg: raw['massKg'],
    gwpKgCo2ePerKg: raw['gwpKgCo2ePerKg'],
    waterLitersPerKg: raw['waterLitersPerKg'],
    energyMjPerKg: raw['energyMjPerKg'],
    ...(lcaOrigin !== undefined ? { dataOrigin: lcaOrigin } : {}),
  });
}

function validateSnapshotFromUnknown(raw: unknown): TwinProjectSnapshot | null {
  if (!isPlainRecord(raw)) return null;
  if (typeof raw['projectId'] !== 'string' || raw['projectId'].trim().length === 0) return null;
  if (typeof raw['title'] !== 'string' || raw['title'].trim().length === 0) return null;
  if (
    typeof raw['vertical'] !== 'string' ||
    !ALLOWED_VERTICALS.has(raw['vertical'] as VerticalDomainId)
  ) {
    return null;
  }
  const crsEpsg = raw['crsEpsg'];
  if (typeof crsEpsg !== 'number' || !Number.isInteger(crsEpsg) || crsEpsg < 1000 || crsEpsg > 99999) {
    return null;
  }
  if (typeof raw['updatedAtIso'] !== 'string' || raw['updatedAtIso'].trim().length === 0) return null;

  if (
    !Array.isArray(raw['elements']) ||
    !Array.isArray(raw['observations']) ||
    !Array.isArray(raw['conditions']) ||
    !Array.isArray(raw['ghgInputs']) ||
    !Array.isArray(raw['lcaInputs'])
  ) {
    return null;
  }

  const elements: TwinElement[] = [];
  for (const item of raw['elements']) {
    const validated = validateTwinElementFromUnknown(item);
    if (validated === null) return null;
    elements.push(validated);
  }

  const observations: AnalyticalObservation[] = [];
  for (const item of raw['observations']) {
    const validated = validateObservationFromUnknown(item);
    if (validated === null) return null;
    observations.push(validated);
  }

  const conditions: LicenseConditionItem[] = [];
  for (const item of raw['conditions']) {
    const validated = validateConditionFromUnknown(item);
    if (validated === null) return null;
    conditions.push(validated);
  }

  const ghgInputs: GhgActivityInput[] = [];
  for (const item of raw['ghgInputs']) {
    const validated = validateGhgFromUnknown(item);
    if (validated === null) return null;
    ghgInputs.push(validated);
  }

  const lcaInputs: LcaStageInput[] = [];
  for (const item of raw['lcaInputs']) {
    const validated = validateLcaFromUnknown(item);
    if (validated === null) return null;
    lcaInputs.push(validated);
  }

  const origin = raw['geodeticOrigin'];
  const raci = raw['raciMatrix'];
  const decisions = raw['rtDecisions'];
  if ((origin !== undefined && !validGeodeticOrigin(origin)) ||
      (raci !== undefined && !validRaciData(raci)) ||
      (decisions !== undefined && !validRtDecisions(decisions))) return null;
  const domainCartridgeIdRaw = raw['domainCartridgeId'];
  if (
    domainCartridgeIdRaw !== undefined &&
    (typeof domainCartridgeIdRaw !== 'string' || domainCartridgeIdRaw.trim().length === 0)
  ) {
    return null;
  }
  const baseCurrencyRaw = raw['baseCurrency'];
  if (
    baseCurrencyRaw !== undefined &&
    (typeof baseCurrencyRaw !== 'string' || !/^[A-Z]{3}$/.test(baseCurrencyRaw.trim()))
  ) {
    return null;
  }
  const transportFieldsRaw = raw['transportFields'];
  if (transportFieldsRaw !== undefined && !Array.isArray(transportFieldsRaw)) {
    return null;
  }
  const activeCartridgesRaw = raw['activeCartridges'];
  if (activeCartridgesRaw !== undefined && !Array.isArray(activeCartridgesRaw)) {
    return null;
  }

  const epistemicClassRaw = raw['epistemicClass'];
  if (
    epistemicClassRaw !== undefined &&
    (typeof epistemicClassRaw !== 'string' ||
      !ALLOWED_EPISTEMIC_CLASSES.has(epistemicClassRaw as SnapshotEpistemicClass))
  ) {
    return null;
  }
  const promotedFromDemoIdRaw = raw['promotedFromDemoId'];
  if (
    promotedFromDemoIdRaw !== undefined &&
    (typeof promotedFromDemoIdRaw !== 'string' || promotedFromDemoIdRaw.trim().length === 0)
  ) {
    return null;
  }

  return Object.freeze({
    projectId: raw['projectId'].trim(),
    title: raw['title'].trim(),
    vertical: raw['vertical'] as VerticalDomainId,
    crsEpsg,
    updatedAtIso: raw['updatedAtIso'].trim(),
    ...(epistemicClassRaw !== undefined
      ? { epistemicClass: epistemicClassRaw as SnapshotEpistemicClass }
      : {}),
    ...(typeof promotedFromDemoIdRaw === 'string'
      ? { promotedFromDemoId: promotedFromDemoIdRaw.trim() }
      : {}),
    elements: Object.freeze(elements),
    observations: Object.freeze(observations),
    conditions: Object.freeze(conditions),
    ghgInputs: Object.freeze(ghgInputs),
    lcaInputs: Object.freeze(lcaInputs),
    ...(Array.isArray(transportFieldsRaw)
      ? { transportFields: cloneTransportFieldLayers(transportFieldsRaw as readonly TransportFieldLayerSpec[]) }
      : {}),
    ...(typeof domainCartridgeIdRaw === 'string'
      ? { domainCartridgeId: domainCartridgeIdRaw.trim() }
      : {}),
    ...(Array.isArray(activeCartridgesRaw)
      ? { activeCartridges: cloneActiveCartridges(activeCartridgesRaw as readonly CartridgeAttachment[]) }
      : {}),
    ...(origin !== undefined ? { geodeticOrigin: origin } : {}),
    ...(raci !== undefined ? { raciMatrix: raci } : {}),
    ...(decisions !== undefined ? { rtDecisions: decisions } : {}),
    ...(typeof baseCurrencyRaw === 'string'
      ? { baseCurrency: baseCurrencyRaw.trim() as Iso4217Code }
      : {}),
  });
}

function validateRouteFlowsFromUnknown(raw: unknown): readonly ShowcaseRouteFlow[] | null {
  if (!Array.isArray(raw)) return null;
  const flows: ShowcaseRouteFlow[] = [];
  for (const item of raw) {
    if (!isPlainRecord(item)) return null;
    if (
      typeof item['id'] !== 'string' ||
      item['id'].trim().length === 0 ||
      typeof item['fromElementId'] !== 'string' ||
      item['fromElementId'].trim().length === 0 ||
      typeof item['toElementId'] !== 'string' ||
      item['toElementId'].trim().length === 0 ||
      item['fromElementId'].trim() === item['toElementId'].trim() ||
      typeof item['streamKind'] !== 'string' ||
      !ALLOWED_STREAM_KINDS.has(item['streamKind'] as SystemicStreamKind) ||
      typeof item['label'] !== 'string' ||
      item['label'].trim().length === 0
    ) {
      return null;
    }
    flows.push(
      Object.freeze({
        id: item['id'].trim(),
        fromElementId: item['fromElementId'].trim(),
        toElementId: item['toElementId'].trim(),
        streamKind: item['streamKind'] as SystemicStreamKind,
        label: item['label'].trim(),
      }),
    );
  }
  return Object.freeze(flows);
}

function validateUserSavedCaseRecordFromUnknown(
  raw: unknown,
):
  | { readonly ok: true; readonly record: UserSavedCaseRecord }
  | { readonly ok: false; readonly errorCode: UserCaseImportErrorCode; readonly errorMessagePtBr: string } {
  if (!isPlainRecord(raw)) {
    return {
      ok: false,
      errorCode: 'INVALID_SCHEMA',
      errorMessagePtBr: 'Registro de caso inválido: era esperado um objeto JSON estruturado.',
    };
  }
  if (typeof raw['caseId'] !== 'string' || raw['caseId'].trim().length === 0) {
    return {
      ok: false,
      errorCode: 'INVALID_SCHEMA',
      errorMessagePtBr: 'Campo obrigatório "caseId" ausente ou vazio no caso.',
    };
  }
  if (typeof raw['title'] !== 'string' || raw['title'].trim().length === 0) {
    return {
      ok: false,
      errorCode: 'INVALID_SCHEMA',
      errorMessagePtBr: 'Campo obrigatório "title" ausente ou vazio no caso.',
    };
  }
  if (typeof raw['sectorId'] !== 'string' || raw['sectorId'].trim().length === 0) {
    return {
      ok: false,
      errorCode: 'INVALID_SCHEMA',
      errorMessagePtBr: 'Campo obrigatório "sectorId" ausente ou inválido no caso.',
    };
  }
  if (typeof raw['customSectorLabel'] !== 'string' || raw['customSectorLabel'].trim().length === 0) {
    return {
      ok: false,
      errorCode: 'INVALID_SCHEMA',
      errorMessagePtBr: 'Campo obrigatório "customSectorLabel" ausente ou inválido no caso.',
    };
  }
  if (
    typeof raw['terrainStyle'] !== 'string' ||
    !ALLOWED_TERRAIN_STYLES.has(raw['terrainStyle'] as ShowcaseTerrainStyle)
  ) {
    return {
      ok: false,
      errorCode: 'INVALID_SCHEMA',
      errorMessagePtBr: 'Estilo de terreno ("terrainStyle") não reconhecido.',
    };
  }
  if (
    typeof raw['atmospherePreset'] !== 'string' ||
    !ALLOWED_ATMOSPHERE_PRESETS.has(raw['atmospherePreset'] as ShowcaseAtmospherePreset)
  ) {
    return {
      ok: false,
      errorCode: 'INVALID_SCHEMA',
      errorMessagePtBr: 'Preset atmosférico ("atmospherePreset") não reconhecido.',
    };
  }
  if (typeof raw['createdAtIso'] !== 'string' || typeof raw['updatedAtIso'] !== 'string') {
    return {
      ok: false,
      errorCode: 'INVALID_SCHEMA',
      errorMessagePtBr: 'Datas ISO "createdAtIso" e "updatedAtIso" são obrigatórias.',
    };
  }
  if (raw['forkedFromId'] !== undefined && typeof raw['forkedFromId'] !== 'string') {
    return {
      ok: false,
      errorCode: 'INVALID_SCHEMA',
      errorMessagePtBr: 'Campo opcional "forkedFromId" deve ser texto.',
    };
  }
  if (!Array.isArray(raw['tags']) || !raw['tags'].every((t) => typeof t === 'string')) {
    return {
      ok: false,
      errorCode: 'INVALID_SCHEMA',
      errorMessagePtBr: 'Campo "tags" deve ser uma lista de textos.',
    };
  }

  const snapshot = validateSnapshotFromUnknown(raw['snapshot']);
  if (snapshot === null) {
    return {
      ok: false,
      errorCode: 'INVALID_SNAPSHOT',
      errorMessagePtBr:
        'Snapshot 3D inválido: verifique CRS EPSG, dimensões positivas dos elementos e concentrações finitas.',
    };
  }

  const routeFlows = validateRouteFlowsFromUnknown(raw['routeFlows']);
  if (routeFlows === null) {
    return {
      ok: false,
      errorCode: 'INVALID_ROUTE_FLOWS',
      errorMessagePtBr:
        'Lista de fluxos ("routeFlows") inválida ou contém autolaço (origem igual ao destino).',
    };
  }

  const forkedFromId =
    typeof raw['forkedFromId'] === 'string' && raw['forkedFromId'].trim().length > 0
      ? raw['forkedFromId'].trim()
      : undefined;

  return {
    ok: true,
    record: Object.freeze({
      caseId: raw['caseId'].trim(),
      title: raw['title'].trim(),
      sectorId: raw['sectorId'].trim(),
      customSectorLabel: raw['customSectorLabel'].trim(),
      tags: sanitizeTags(raw['tags'] as readonly string[]),
      snapshot,
      terrainStyle: raw['terrainStyle'] as ShowcaseTerrainStyle,
      atmospherePreset: raw['atmospherePreset'] as ShowcaseAtmospherePreset,
      routeFlows,
      createdAtIso: raw['createdAtIso'].trim(),
      updatedAtIso: raw['updatedAtIso'].trim(),
      ...(forkedFromId !== undefined ? { forkedFromId } : {}),
    }),
  };
}

export function loadUserSavedCasesFromStorage(
  storage?: StorageLike | null,
): readonly UserSavedCaseRecord[] {
  const store = resolveStorage(storage);
  if (store === null) {
    return Object.freeze([]);
  }
  let raw: string | null = null;
  try {
    raw = store.getItem(USER_SAVED_CASES_STORAGE_KEY);
  } catch {
    return Object.freeze([]);
  }
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return Object.freeze([]);
  }
  if (new TextEncoder().encode(raw).byteLength > MAX_USER_CASE_BUNDLE_JSON_BYTES * 8) {
    return Object.freeze([]);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return Object.freeze([]);
  }

  if (inspectJsonSafety(parsed, 0) !== 'ok') {
    return Object.freeze([]);
  }

  const candidateList: readonly unknown[] = Array.isArray(parsed)
    ? parsed
    : isPlainRecord(parsed) && Array.isArray(parsed['cases'])
      ? (parsed['cases'] as readonly unknown[])
      : [];

  const validRecords: UserSavedCaseRecord[] = [];
  for (const item of candidateList) {
    const validated = validateUserSavedCaseRecordFromUnknown(item);
    if (validated.ok) {
      validRecords.push(validated.record);
    }
  }
  return Object.freeze(validRecords);
}

export function persistUserSavedCasesToStorage(
  cases: readonly UserSavedCaseRecord[],
  storage?: StorageLike | null,
): PersistUserCasesResult {
  const store = resolveStorage(storage);
  if (store === null) {
    return Object.freeze({
      ok: false,
      savedCount: 0,
      bytesWritten: 0,
      errorPtBr: 'Armazenamento local indisponível neste ambiente.',
    });
  }

  const payload = JSON.stringify({
    schemaVersion: USER_CASE_BUNDLE_SCHEMA_VERSION,
    cases,
  });
  const bytesWritten = new TextEncoder().encode(payload).byteLength;

  try {
    store.setItem(USER_SAVED_CASES_STORAGE_KEY, payload);
    return Object.freeze({
      ok: true,
      savedCount: cases.length,
      bytesWritten,
    });
  } catch {
    return Object.freeze({
      ok: false,
      savedCount: 0,
      bytesWritten: 0,
      errorPtBr: 'Não foi possível gravar os casos no armazenamento local (cota ou bloqueio).',
    });
  }
}

export function exportUserCaseBundleJson(
  record: UserSavedCaseRecord,
  exportedAtIso?: string,
): string {
  const envelope: UserCaseBundleEnvelope = {
    schemaVersion: USER_CASE_BUNDLE_SCHEMA_VERSION,
    exportedAtIso: exportedAtIso?.trim() || record.updatedAtIso || new Date().toISOString(),
    record,
  };
  return JSON.stringify(envelope, null, 2);
}

export function importUserCaseBundleJson(rawJson: string): ImportUserCaseBundleResult {
  if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
    return Object.freeze({
      ok: false,
      errorCode: 'EMPTY_INPUT',
      errorMessagePtBr: 'Arquivo JSON vazio: forneça um pacote válido de caso Ecbyts.',
    });
  }

  const byteLength = new TextEncoder().encode(rawJson).byteLength;
  if (byteLength > MAX_USER_CASE_BUNDLE_JSON_BYTES) {
    return Object.freeze({
      ok: false,
      errorCode: 'PAYLOAD_TOO_LARGE',
      errorMessagePtBr: `Arquivo JSON excede o limite de segurança de ${Math.round(MAX_USER_CASE_BUNDLE_JSON_BYTES / 1024)} KB.`,
    });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson) as unknown;
  } catch {
    return Object.freeze({
      ok: false,
      errorCode: 'MALFORMED_JSON',
      errorMessagePtBr: 'JSON malformado: verifique vírgulas, aspas e chaves do arquivo.',
    });
  }

  const safetyCheck = inspectJsonSafety(parsed, 0);
  if (safetyCheck === 'MAX_NESTING_EXCEEDED') {
    return Object.freeze({
      ok: false,
      errorCode: 'MAX_NESTING_EXCEEDED',
      errorMessagePtBr: 'Estrutura JSON excede a profundidade máxima permitida.',
    });
  }
  if (safetyCheck === 'PROTOTYPE_POLLUTION_DETECTED') {
    return Object.freeze({
      ok: false,
      errorCode: 'PROTOTYPE_POLLUTION_DETECTED',
      errorMessagePtBr:
        'JSON rejeitado por conter chave reservada proibida (__proto__, constructor ou prototype).',
    });
  }

  if (!isPlainRecord(parsed)) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_SCHEMA',
      errorMessagePtBr: 'A raiz do pacote JSON deve ser um objeto válido.',
    });
  }

  const schemaVersion = parsed['schemaVersion'];
  if (schemaVersion !== USER_CASE_BUNDLE_SCHEMA_VERSION) {
    return Object.freeze({
      ok: false,
      errorCode: 'UNSUPPORTED_SCHEMA_VERSION',
      errorMessagePtBr: `Versão de schema não suportada (esperado "${USER_CASE_BUNDLE_SCHEMA_VERSION}").`,
    });
  }

  const validated = validateUserSavedCaseRecordFromUnknown(parsed['record']);
  if (!validated.ok) {
    return Object.freeze(validated);
  }

  const warnings: string[] = [];
  const elementIds = new Set(validated.record.snapshot.elements.map((e) => e.id));
  for (const flow of validated.record.routeFlows) {
    if (!elementIds.has(flow.fromElementId) || !elementIds.has(flow.toElementId)) {
      warnings.push(
        `Fluxo "${flow.id}" referencia elemento ausente na cena (${flow.fromElementId} -> ${flow.toElementId}).`,
      );
    }
  }

  return Object.freeze({
    ok: true,
    record: validated.record,
    warnings: Object.freeze(warnings),
  });
}

// ---------------------------------------------------------------------------
// 2. Open 33-Family + Universal 17-Preset 3D Element Palette
// ---------------------------------------------------------------------------

export const OPEN_ASSET_FAMILIES_33: readonly AssetFamily33[] = Object.freeze([
  'equipment',
  'vehicle',
  'habitat',
  'plume',
  'atmosphere',
  'dam',
  'blueprint',
  'boundary',
  'building',
  'emission_source',
  'tank',
  'effluent_point',
  'sensor',
  'fault',
  'generic',
  'pit',
  'incident',
  'individual',
  'intangible',
  'marker',
  'site_area',
  'area',
  'lake',
  'spring',
  'treatment_system',
  'waste_stream',
  'infra_linear',
  'well',
  'site_project',
  'river',
  'sample',
  'stratum',
  'site_zone',
]);

const ASSET_FAMILY_33_TO_TWIN_FAMILY: Readonly<Record<AssetFamily33, TwinElementFamily>> =
  Object.freeze({
    equipment: 'engineered_structure',
    vehicle: 'engineered_structure',
    habitat: 'sensitive_receptor',
    plume: 'contaminant_plume',
    atmosphere: 'emission_source',
    dam: 'soil_stratum',
    blueprint: 'engineered_structure',
    boundary: 'engineered_structure',
    building: 'engineered_structure',
    emission_source: 'emission_source',
    tank: 'engineered_structure',
    effluent_point: 'water_body',
    sensor: 'iot_sensor',
    fault: 'soil_stratum',
    generic: 'engineered_structure',
    pit: 'soil_stratum',
    incident: 'iot_sensor',
    individual: 'sensitive_receptor',
    intangible: 'sensitive_receptor',
    marker: 'iot_sensor',
    site_area: 'sensitive_receptor',
    area: 'sensitive_receptor',
    lake: 'water_body',
    spring: 'water_body',
    treatment_system: 'engineered_structure',
    waste_stream: 'water_body',
    infra_linear: 'engineered_structure',
    well: 'monitoring_well',
    site_project: 'engineered_structure',
    river: 'water_body',
    sample: 'iot_sensor',
    stratum: 'soil_stratum',
    site_zone: 'sensitive_receptor',
  });

const ASSET_FAMILY_33_TO_ARCHETYPE: Readonly<Record<AssetFamily33, AssemblyArchetype>> =
  Object.freeze({
    equipment: 'industrial_equipment',
    vehicle: 'haul_truck_vehicle',
    habitat: 'urban_forest_cluster',
    plume: 'subsurface_volume',
    atmosphere: 'subsurface_volume',
    dam: 'geotech_embankment',
    blueprint: 'surface_zone_marker',
    boundary: 'linear_conduit',
    building: 'datacenter_pumphouse',
    emission_source: 'cylindrical_tank_uasb',
    tank: 'cylindrical_tank_uasb',
    effluent_point: 'aeration_biofilter_basin',
    sensor: 'sensor_station',
    fault: 'subsurface_volume',
    generic: 'industrial_equipment',
    pit: 'geotech_embankment',
    incident: 'sensor_station',
    individual: 'surface_zone_marker',
    intangible: 'surface_zone_marker',
    marker: 'surface_zone_marker',
    site_area: 'surface_zone_marker',
    area: 'surface_zone_marker',
    lake: 'aeration_biofilter_basin',
    spring: 'aeration_biofilter_basin',
    treatment_system: 'circular_clarifier',
    waste_stream: 'aeration_biofilter_basin',
    infra_linear: 'linear_conduit',
    well: 'wellhead_casing',
    site_project: 'datacenter_pumphouse',
    river: 'aeration_biofilter_basin',
    sample: 'sensor_station',
    stratum: 'subsurface_volume',
    site_zone: 'surface_zone_marker',
  });

export const UNIVERSAL_ELEMENT_PALETTE: readonly UniversalElementPreset[] = Object.freeze([
  Object.freeze({
    presetId: 'circular_clarifier',
    category: 'water_sanitation',
    categoryLabelPtBr: 'Água & Saneamento',
    labelPtBr: 'Clarificador Circular',
    descriptionPtBr:
      'Decantador circular com ponte raspadora metálica, vertedouro periférico e lâmina d’água translúcida.',
    family: 'engineered_structure',
    assetFamily: 'treatment_system',
    assemblyKind: 'circular_clarifier',
    semanticAssemblyTag: 'circular_clarifier',
    defaultDimensions: Object.freeze({ width: 14, depth: 14, height: 3.8 }),
    defaultElevationZ: 0,
    defaultAttributes: Object.freeze({
      assemblyKind: 'circular_clarifier',
      assetFamily: 'treatment_system',
      diameterM: 14,
    }),
  }),
  Object.freeze({
    presetId: 'uasb_reactor',
    category: 'water_sanitation',
    categoryLabelPtBr: 'Água & Saneamento',
    labelPtBr: 'Reator UASB',
    descriptionPtBr:
      'Reator anaeróbio de fluxo ascendente com costado cilíndrico nervurado e captura de biogás.',
    family: 'engineered_structure',
    assetFamily: 'tank',
    assemblyKind: 'cylindrical_tank_uasb',
    semanticAssemblyTag: 'uasb_reactor_bank',
    defaultDimensions: Object.freeze({ width: 12, depth: 12, height: 6.5 }),
    defaultElevationZ: 0,
    defaultAttributes: Object.freeze({
      assemblyKind: 'uasb_reactor_bank',
      assetFamily: 'tank',
      biogasCapturePct: 85,
    }),
  }),
  Object.freeze({
    presetId: 'aeration_lagoon',
    category: 'water_sanitation',
    categoryLabelPtBr: 'Água & Saneamento',
    labelPtBr: 'Bacia de Aeração / Lagoa',
    descriptionPtBr:
      'Lagoa de polimento, bacia de aeração biológica ou corpo hídrico impermeabilizado.',
    family: 'water_body',
    assetFamily: 'lake',
    assemblyKind: 'aeration_biofilter_basin',
    semanticAssemblyTag: 'aeration_basin',
    defaultDimensions: Object.freeze({ width: 20, depth: 14, height: 3.2 }),
    defaultElevationZ: -1.5,
    defaultAttributes: Object.freeze({
      assemblyKind: 'aeration_basin',
      assetFamily: 'lake',
      dissolvedOxygenMgL: 2.8,
    }),
  }),
  Object.freeze({
    presetId: 'monitoring_well',
    category: 'hydrogeology_subsurface',
    categoryLabelPtBr: 'Hidrogeologia & Subsolo',
    labelPtBr: 'Poço de Monitoramento',
    descriptionPtBr:
      'Poço hidrogeológico (ABNT NBR 15495) com laje de proteção, tampa cadeada, filtro e nível d’água.',
    family: 'monitoring_well',
    assetFamily: 'well',
    assemblyKind: 'wellhead_casing',
    semanticAssemblyTag: 'monitoring_wellhead',
    defaultDimensions: Object.freeze({ width: 1.6, depth: 1.6, height: 10 }),
    defaultElevationZ: -10,
    defaultAttributes: Object.freeze({
      assemblyKind: 'monitoring_wellhead',
      assetFamily: 'well',
      screenTopM: -4,
      screenBottomM: -10,
      waterLevelM: -3.5,
    }),
  }),
  Object.freeze({
    presetId: 'piezometer',
    category: 'hydrogeology_subsurface',
    categoryLabelPtBr: 'Hidrogeologia & Subsolo',
    labelPtBr: 'Piezômetro',
    descriptionPtBr:
      'Piezômetro geotécnico ou hidrogeológico para acompanhamento contínuo de poropressão e carga hidráulica.',
    family: 'monitoring_well',
    assetFamily: 'well',
    assemblyKind: 'wellhead_casing',
    semanticAssemblyTag: 'piezometer_casagrande',
    defaultDimensions: Object.freeze({ width: 1.4, depth: 1.4, height: 12 }),
    defaultElevationZ: -12,
    defaultAttributes: Object.freeze({
      assemblyKind: 'piezometer_casagrande',
      assetFamily: 'well',
      screenTopM: -6,
      screenBottomM: -12,
      waterLevelM: -5.2,
    }),
  }),
  Object.freeze({
    presetId: 'industrial_building',
    category: 'buildings_energy',
    categoryLabelPtBr: 'Edificações & Energia',
    labelPtBr: 'Galpão / Edificação Industrial',
    descriptionPtBr:
      'Nave industrial, fábrica, clínica, hospital, armazém logístico ou edificação operacional.',
    family: 'engineered_structure',
    assetFamily: 'building',
    assemblyKind: 'datacenter_pumphouse',
    semanticAssemblyTag: 'industrial_hall',
    defaultDimensions: Object.freeze({ width: 22, depth: 16, height: 7.5 }),
    defaultElevationZ: 0,
    defaultAttributes: Object.freeze({
      assemblyKind: 'industrial_hall',
      assetFamily: 'building',
    }),
  }),
  Object.freeze({
    presetId: 'datacenter_hall',
    category: 'buildings_energy',
    categoryLabelPtBr: 'Edificações & Energia',
    labelPtBr: 'Sala Data Center / Servidores',
    descriptionPtBr:
      'Sala técnica de alta densidade térmica com utilidades de climatização e controle de PUE/WUE.',
    family: 'engineered_structure',
    assetFamily: 'building',
    assemblyKind: 'datacenter_pumphouse',
    semanticAssemblyTag: 'ai_server_hall',
    defaultDimensions: Object.freeze({ width: 24, depth: 18, height: 8.5 }),
    defaultElevationZ: 0,
    defaultAttributes: Object.freeze({
      assemblyKind: 'ai_server_hall',
      assetFamily: 'building',
      pueTarget: 1.2,
    }),
  }),
  Object.freeze({
    presetId: 'solar_pv_array',
    category: 'buildings_energy',
    categoryLabelPtBr: 'Edificações & Energia',
    labelPtBr: 'Arranjo Solar FV / Energia',
    descriptionPtBr:
      'Usina fotovoltaica, fileira de painéis solares, subestação ou conjunto de geração limpa.',
    family: 'engineered_structure',
    assetFamily: 'equipment',
    assemblyKind: 'industrial_equipment',
    semanticAssemblyTag: 'solar_pv_array',
    defaultDimensions: Object.freeze({ width: 20, depth: 12, height: 3.0 }),
    defaultElevationZ: 0,
    defaultAttributes: Object.freeze({
      assemblyKind: 'solar_pv_array',
      assetFamily: 'equipment',
      peakKw: 500,
    }),
  }),
  Object.freeze({
    presetId: 'bess_storage_tank',
    category: 'buildings_energy',
    categoryLabelPtBr: 'Edificações & Energia',
    labelPtBr: 'BESS / Tanque de Armazenamento',
    descriptionPtBr:
      'Banco de baterias BESS, reservatório cilíndrico, silo ou tanque industrial de armazenagem.',
    family: 'engineered_structure',
    assetFamily: 'tank',
    assemblyKind: 'cylindrical_tank_uasb',
    semanticAssemblyTag: 'bess_storage_tank',
    defaultDimensions: Object.freeze({ width: 14, depth: 10, height: 4.5 }),
    defaultElevationZ: 0,
    defaultAttributes: Object.freeze({
      assemblyKind: 'bess_storage_tank',
      assetFamily: 'tank',
      storageCapacityMwh: 20,
    }),
  }),
  Object.freeze({
    presetId: 'mobile_truck_fleet',
    category: 'fleet_operations',
    categoryLabelPtBr: 'Frota & Operações Móveis',
    labelPtBr: 'Caminhão / Equipamento Móvel com Faróis',
    descriptionPtBr:
      'Caminhão fora-de-estrada, veículo utilitário ou equipamento móvel com faróis ativos e zona de segurança.',
    family: 'engineered_structure',
    assetFamily: 'vehicle',
    assemblyKind: 'haul_truck_vehicle',
    semanticAssemblyTag: 'haul_truck_vehicle',
    defaultDimensions: Object.freeze({ width: 4.2, depth: 9.0, height: 4.0 }),
    defaultElevationZ: 0,
    defaultAttributes: Object.freeze({
      assemblyKind: 'haul_truck_vehicle',
      assetFamily: 'vehicle',
      headlights: true,
      enableHeadlights: true,
    }),
  }),
  Object.freeze({
    presetId: 'urban_forest_tree',
    category: 'ecology_receptors',
    categoryLabelPtBr: 'Vegetação & Receptores',
    labelPtBr: 'Árvore / Floresta Urbana',
    descriptionPtBr:
      'Bosque nativo, cinturão verde, corredor ecológico ou área de reflorestamento e sombreamento.',
    family: 'sensitive_receptor',
    assetFamily: 'habitat',
    assemblyKind: 'urban_forest_cluster',
    semanticAssemblyTag: 'urban_forest_cluster',
    defaultDimensions: Object.freeze({ width: 16, depth: 16, height: 11 }),
    defaultElevationZ: 0,
    defaultAttributes: Object.freeze({
      assemblyKind: 'urban_forest_cluster',
      assetFamily: 'habitat',
      canopyCoverPct: 75,
    }),
  }),
  Object.freeze({
    presetId: 'emission_stack_flare',
    category: 'emissions_monitoring',
    categoryLabelPtBr: 'Emissões & Telemetria',
    labelPtBr: 'Fonte de Emissão / Chaminé / Flare',
    descriptionPtBr:
      'Chaminé industrial, caldeira, queimador fechado de biogás (flare) ou fonte atmosférica pontual.',
    family: 'emission_source',
    assetFamily: 'emission_source',
    assemblyKind: 'cylindrical_tank_uasb',
    semanticAssemblyTag: 'flue_stack_flare',
    defaultDimensions: Object.freeze({ width: 4.5, depth: 4.5, height: 12 }),
    defaultElevationZ: 0,
    defaultAttributes: Object.freeze({
      assemblyKind: 'flue_stack_flare',
      assetFamily: 'emission_source',
      stackHeightM: 12,
    }),
  }),
  Object.freeze({
    presetId: 'iot_weather_station',
    category: 'emissions_monitoring',
    categoryLabelPtBr: 'Emissões & Telemetria',
    labelPtBr: 'Sensor IoT / Estação Meteorológica',
    descriptionPtBr:
      'Mastro de telemetria IoT com painel solar para ar, ruído dB(A), vibração, nível ou meteorologia.',
    family: 'iot_sensor',
    assetFamily: 'sensor',
    assemblyKind: 'sensor_station',
    semanticAssemblyTag: 'iot_telemetry_mast',
    defaultDimensions: Object.freeze({ width: 2.2, depth: 2.2, height: 4.2 }),
    defaultElevationZ: 0,
    defaultAttributes: Object.freeze({
      assemblyKind: 'iot_telemetry_mast',
      assetFamily: 'sensor',
      telemetryIntervalSec: 60,
    }),
  }),
  Object.freeze({
    presetId: 'sensitive_receptor_community',
    category: 'ecology_receptors',
    categoryLabelPtBr: 'Vegetação & Receptores',
    labelPtBr: 'Receptor Sensível / Comunidade',
    descriptionPtBr:
      'Comunidade vizinha, escola, hospital, residência ou captação lindeira protegida por monitoramento.',
    family: 'sensitive_receptor',
    assetFamily: 'site_zone',
    assemblyKind: 'surface_zone_marker',
    semanticAssemblyTag: 'community_receptor',
    defaultDimensions: Object.freeze({ width: 10, depth: 8, height: 4.8 }),
    defaultElevationZ: 0,
    defaultAttributes: Object.freeze({
      assemblyKind: 'community_receptor',
      assetFamily: 'site_zone',
      populationExposed: 120,
    }),
  }),
  Object.freeze({
    presetId: 'contaminant_plume',
    category: 'hydrogeology_subsurface',
    categoryLabelPtBr: 'Hidrogeologia & Subsolo',
    labelPtBr: 'Pluma de Contaminação',
    descriptionPtBr:
      'Envelope volumétrico 3D de pluma dissolvida, fase densa, runoff ou zona crítica de atenção.',
    family: 'contaminant_plume',
    assetFamily: 'plume',
    assemblyKind: 'subsurface_volume',
    semanticAssemblyTag: 'dissolved_plume_shell',
    defaultDimensions: Object.freeze({ width: 18, depth: 12, height: 4.0 }),
    defaultElevationZ: -5,
    defaultAttributes: Object.freeze({
      assemblyKind: 'dissolved_plume_shell',
      assetFamily: 'plume',
    }),
  }),
  Object.freeze({
    presetId: 'soil_stratum_slope',
    category: 'hydrogeology_subsurface',
    categoryLabelPtBr: 'Hidrogeologia & Subsolo',
    labelPtBr: 'Camada de Solo / Talude',
    descriptionPtBr:
      'Estrato litológico, bancada de escavação, talude geotécnico ou barragem em camadas.',
    family: 'soil_stratum',
    assetFamily: 'stratum',
    assemblyKind: 'geotech_embankment',
    semanticAssemblyTag: 'geotech_stratum_slope',
    defaultDimensions: Object.freeze({ width: 40, depth: 30, height: 6.0 }),
    defaultElevationZ: -3,
    defaultAttributes: Object.freeze({
      assemblyKind: 'geotech_stratum_slope',
      assetFamily: 'stratum',
      slopeDeg: 32,
    }),
  }),
  Object.freeze({
    presetId: 'custom_3d_element',
    category: 'custom_open',
    categoryLabelPtBr: 'Plataforma Aberta',
    labelPtBr: 'Elemento 3D Personalizado',
    descriptionPtBr:
      'Bloco 3D totalmente livre com dimensões, família, tipo de ativo e atributos chave-valor definidos por você.',
    family: 'engineered_structure',
    assetFamily: 'generic',
    assemblyKind: 'industrial_equipment',
    semanticAssemblyTag: 'custom_open_asset',
    defaultDimensions: Object.freeze({ width: 8, depth: 8, height: 5.0 }),
    defaultElevationZ: 0,
    defaultAttributes: Object.freeze({
      assemblyKind: 'custom_open_asset',
      assetFamily: 'generic',
      customElement: true,
    }),
  }),
]);

const PALETTE_BY_ID: ReadonlyMap<string, UniversalElementPreset> = new Map(
  UNIVERSAL_ELEMENT_PALETTE.map((preset) => [preset.presetId, preset]),
);

const OPEN_ASSET_FAMILY_SET: ReadonlySet<string> = new Set(OPEN_ASSET_FAMILIES_33);

export function getUniversalElementPresetById(presetId: string): UniversalElementPreset | null {
  const direct = PALETTE_BY_ID.get(presetId);
  if (direct !== undefined) {
    return direct;
  }
  if (OPEN_ASSET_FAMILY_SET.has(presetId)) {
    const assetFamily = presetId as AssetFamily33;
    const twinFamily = ASSET_FAMILY_33_TO_TWIN_FAMILY[assetFamily];
    const assemblyKind = ASSET_FAMILY_33_TO_ARCHETYPE[assetFamily];
    const isWell = twinFamily === 'monitoring_well';
    const isSubsurface = twinFamily === 'soil_stratum' || twinFamily === 'contaminant_plume';
    return Object.freeze({
      presetId: assetFamily,
      category: 'custom_open',
      categoryLabelPtBr: 'Famílias 3D (Catálogo 33)',
      labelPtBr: `Ativo 3D (${assetFamily})`,
      descriptionPtBr: `Elemento gerado diretamente da família aberta "${assetFamily}" do catálogo 33-famílias.`,
      family: twinFamily,
      assetFamily,
      assemblyKind,
      semanticAssemblyTag: assetFamily,
      defaultDimensions: Object.freeze(
        isWell
          ? { width: 1.6, depth: 1.6, height: 10 }
          : isSubsurface
            ? { width: 20, depth: 16, height: 5 }
            : { width: 10, depth: 8, height: 5 },
      ),
      defaultElevationZ: isWell ? -10 : isSubsurface ? -4 : 0,
      defaultAttributes: Object.freeze({
        assemblyKind: assetFamily,
        assetFamily,
        ...(isWell ? { screenTopM: -4, screenBottomM: -10, waterLevelM: -3.5 } : {}),
      }),
    });
  }
  return null;
}

function pickOpenGridSlot(elements: readonly TwinElement[]): { readonly x: number; readonly y: number } {
  const occupied = elements.map((el) => el.position);
  for (let ring = 0; ring <= 12; ring += 1) {
    const step = 8;
    for (let gx = -ring * step; gx <= ring * step; gx += step) {
      for (let gy = -ring * step; gy <= ring * step; gy += step) {
        if (Math.abs(gx) !== ring * step && Math.abs(gy) !== ring * step) {
          continue;
        }
        const snappedX = snapCoordinateToGrid2m(gx);
        const snappedY = snapCoordinateToGrid2m(gy);
        const collides = occupied.some(
          (pos) => Math.hypot(pos.x - snappedX, pos.y - snappedY) < 6,
        );
        if (!collides) {
          return { x: snappedX, y: snappedY };
        }
      }
    }
  }
  return { x: snapCoordinateToGrid2m(elements.length * 8), y: 0 };
}

function validatePositiveDimension(
  raw: number | undefined,
  fallback: number,
  fieldName: string,
): number {
  if (raw === undefined) {
    return fallback;
  }
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0 || raw > 2000) {
    throw new RangeError(
      `[INVALID_DIMENSION] Dimensão "${fieldName}" deve ser um número positivo finito entre 0 e 2000 m (recebido: ${String(raw)}).`,
    );
  }
  return roundMetric(raw);
}

export function createElementFromPalette(
  snapshot: TwinProjectSnapshot,
  input: CreateElementFromPaletteInput,
): CreateElementFromPaletteResult {
  const preset = getUniversalElementPresetById(input.presetId);
  if (preset === null) {
    throw new RangeError(
      `[UNKNOWN_PALETTE_PRESET] Preset "${input.presetId}" não encontrado na paleta universal nem nas 33 famílias 3D.`,
    );
  }

  const family: TwinElementFamily =
    input.familyOverride !== undefined && ALLOWED_TWIN_FAMILIES.has(input.familyOverride)
      ? input.familyOverride
      : preset.family;

  const assetFamily: AssetFamily33 =
    input.assetFamilyOverride !== undefined && OPEN_ASSET_FAMILY_SET.has(input.assetFamilyOverride)
      ? input.assetFamilyOverride
      : preset.assetFamily;

  const width = validatePositiveDimension(input.width, preset.defaultDimensions.width, 'width');
  const depth = validatePositiveDimension(input.depth, preset.defaultDimensions.depth, 'depth');
  const height = validatePositiveDimension(input.height, preset.defaultDimensions.height, 'height');

  const autoSlot =
    input.x === undefined || input.y === undefined ? pickOpenGridSlot(snapshot.elements) : null;

  const resolvedX = snapCoordinateToGrid2m(
    input.x !== undefined && Number.isFinite(input.x) ? input.x : (autoSlot?.x ?? 0),
  );
  const resolvedY = snapCoordinateToGrid2m(
    input.y !== undefined && Number.isFinite(input.y) ? input.y : (autoSlot?.y ?? 0),
  );
  const resolvedZ = roundMetric(
    input.z !== undefined && Number.isFinite(input.z) ? input.z : preset.defaultElevationZ,
  );

  const mergedAttrs: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(preset.defaultAttributes)) {
    mergedAttrs[k] = v;
  }
  mergedAttrs['assetFamily'] = assetFamily;
  mergedAttrs['palettePresetId'] = preset.presetId;

  if (input.customAttributes !== undefined) {
    for (const rawKey of Object.getOwnPropertyNames(input.customAttributes)) {
      const safeKey = assertSafeCustomAttributeKey(rawKey);
      const rawValue = input.customAttributes[rawKey];
      if (rawValue === undefined) {
        continue;
      }
      mergedAttrs[safeKey] = assertSafeAttributePrimitive(rawValue);
    }
  }

  // Keep hydraulic & borehole screen invariants intact when creating monitoring wells
  if (family === 'monitoring_well') {
    const minDepth = Math.max(4, height);
    const screenTop = typeof mergedAttrs['screenTopM'] === 'number' ? mergedAttrs['screenTopM'] : -Math.round(minDepth * 0.4 * 10) / 10;
    const screenBot =
      typeof mergedAttrs['screenBottomM'] === 'number' && mergedAttrs['screenBottomM'] < screenTop
        ? mergedAttrs['screenBottomM']
        : -minDepth;
    mergedAttrs['screenTopM'] = screenTop;
    mergedAttrs['screenBottomM'] = screenBot < screenTop ? screenBot : screenTop - 2;
    const minAllowedWl = resolvedZ - height;
    const existingWl =
      typeof mergedAttrs['waterLevelM'] === 'number' ? mergedAttrs['waterLevelM'] : -3.5;
    mergedAttrs['waterLevelM'] = Math.min(50, Math.max(minAllowedWl, existingWl));
  }

  const existingIds = new Set(snapshot.elements.map((e) => e.id));
  const idPrefix = `el-${slugifyToken(preset.presetId, 'custom', 24)}`;
  let seq = snapshot.elements.length + 1;
  let candidateId = `${idPrefix}-${String(seq).padStart(2, '0')}`;
  while (existingIds.has(candidateId)) {
    seq += 1;
    candidateId = `${idPrefix}-${String(seq).padStart(2, '0')}`;
  }

  const label = input.customLabel?.trim() || `${preset.labelPtBr} #${seq}`;
  const partitionId = input.partitionId?.trim() || `part-${preset.category}`;

  const createdElement: TwinElement = Object.freeze({
    id: candidateId,
    partitionId,
    family,
    label,
    position: Object.freeze({ x: resolvedX, y: resolvedY, z: resolvedZ }),
    dimensions: Object.freeze({ width, depth, height }),
    attributes: buildSafeAttributeRecord(mergedAttrs),
  });

  const nextSnapshot: TwinProjectSnapshot = Object.freeze({
    ...snapshot,
    updatedAtIso: input.updatedAtIso?.trim() || snapshot.updatedAtIso,
    elements: Object.freeze([...snapshot.elements, createdElement]),
  });

  return Object.freeze({
    nextSnapshot,
    createdElement,
  });
}

// ---------------------------------------------------------------------------
// 3. Custom Attributes (Prototype-Pollution Hardened) & Route Flow Connector
// ---------------------------------------------------------------------------

export function upsertElementCustomAttribute(
  snapshot: TwinProjectSnapshot,
  elementId: string,
  key: string,
  value: string | number | boolean,
  updatedAtIso?: string,
): TwinProjectSnapshot {
  const safeKey = assertSafeCustomAttributeKey(key);
  const safeValue = assertSafeAttributePrimitive(value);

  let found = false;
  const nextElements = snapshot.elements.map((el) => {
    if (el.id !== elementId) {
      return el;
    }
    found = true;
    const nextAttrs: Record<string, string | number | boolean> = {};
    for (const existingKey of Object.getOwnPropertyNames(el.attributes)) {
      if (FORBIDDEN_PROTOTYPE_KEYS.has(existingKey.toLowerCase())) {
        continue;
      }
      const existingVal = el.attributes[existingKey];
      if (existingVal !== undefined) {
        nextAttrs[existingKey] = existingVal;
      }
    }
    nextAttrs[safeKey] = safeValue;

    return Object.freeze({
      ...el,
      attributes: buildSafeAttributeRecord(nextAttrs),
    });
  });

  if (!found) {
    throw new RangeError(
      `[ELEMENT_NOT_FOUND] Elemento "${elementId}" não encontrado no snapshot para gravar atributo "${safeKey}".`,
    );
  }

  return Object.freeze({
    ...snapshot,
    updatedAtIso: updatedAtIso?.trim() || snapshot.updatedAtIso,
    elements: Object.freeze(nextElements),
  });
}

export function removeElementCustomAttribute(
  snapshot: TwinProjectSnapshot,
  elementId: string,
  key: string,
  updatedAtIso?: string,
): TwinProjectSnapshot {
  const safeKey = assertSafeCustomAttributeKey(key);

  let changed = false;
  const nextElements = snapshot.elements.map((el) => {
    if (el.id !== elementId) {
      return el;
    }
    if (!Object.prototype.hasOwnProperty.call(el.attributes, safeKey)) {
      return el;
    }
    changed = true;
    const nextAttrs: Record<string, string | number | boolean> = {};
    for (const existingKey of Object.getOwnPropertyNames(el.attributes)) {
      if (existingKey === safeKey || FORBIDDEN_PROTOTYPE_KEYS.has(existingKey.toLowerCase())) {
        continue;
      }
      const existingVal = el.attributes[existingKey];
      if (existingVal !== undefined) {
        nextAttrs[existingKey] = existingVal;
      }
    }
    return Object.freeze({
      ...el,
      attributes: buildSafeAttributeRecord(nextAttrs),
    });
  });

  if (!changed) {
    return snapshot;
  }

  return Object.freeze({
    ...snapshot,
    updatedAtIso: updatedAtIso?.trim() || snapshot.updatedAtIso,
    elements: Object.freeze(nextElements),
  });
}

export function connectCustomRouteFlow(
  flows: readonly ShowcaseRouteFlow[],
  input: ConnectCustomRouteFlowInput,
): ConnectCustomRouteFlowResult {
  const fromId = input.fromElementId.trim();
  const toId = input.toElementId.trim();
  const streamKind = input.category ?? input.streamKind;
  const labelPtBr = input.labelPtBr.trim();
  const flowRateLabel = input.flowRateLabel?.trim();

  if (
    fromId.length === 0 ||
    toId.length === 0 ||
    labelPtBr.length === 0 ||
    streamKind === undefined ||
    !ALLOWED_STREAM_KINDS.has(streamKind)
  ) {
    return Object.freeze({
      ok: false,
      flows,
      reasonCode: 'INVALID_FLOW_INPUT',
      reasonPtBr: 'Informe origem, destino, categoria válida de fluxo e rótulo descritivo.',
    });
  }

  if (fromId === toId) {
    return Object.freeze({
      ok: false,
      flows,
      reasonCode: 'SELF_LOOP_FORBIDDEN',
      reasonPtBr:
        'Não é permitido conectar um elemento a ele mesmo (autolaço bloqueado). Escolha dois elementos distintos.',
    });
  }

  const isDuplicate = flows.some(
    (existing) =>
      existing.fromElementId === fromId &&
      existing.toElementId === toId &&
      existing.streamKind === streamKind,
  );
  if (isDuplicate) {
    return Object.freeze({
      ok: false,
      flows,
      reasonCode: 'DUPLICATE_FLOW_EDGE',
      reasonPtBr:
        'Já existe um fluxo idêntico com esta mesma origem, destino e categoria na cena.',
    });
  }

  const composedLabel =
    flowRateLabel !== undefined && flowRateLabel.length > 0
      ? `${labelPtBr} (${flowRateLabel})`
      : labelPtBr;

  const existingIds = new Set(flows.map((f) => f.id));
  const baseFlowId = `flow-${slugifyToken(fromId, 'src', 14)}-to-${slugifyToken(toId, 'dst', 14)}-${slugifyToken(streamKind, 'stream', 10)}`;
  let flowId = baseFlowId;
  let seq = 2;
  while (existingIds.has(flowId)) {
    flowId = `${baseFlowId}-${seq}`;
    seq += 1;
  }

  const createdFlow: ShowcaseRouteFlow = Object.freeze({
    id: flowId,
    fromElementId: fromId,
    toElementId: toId,
    streamKind,
    label: composedLabel,
  });

  return Object.freeze({
    ok: true,
    flows: Object.freeze([...flows, createdFlow]),
    createdFlow,
  });
}

export function removeRouteFlowById(
  flows: readonly ShowcaseRouteFlow[],
  flowId: string,
): readonly ShowcaseRouteFlow[] {
  const next = flows.filter((item) => item.id !== flowId);
  return next.length === flows.length ? flows : Object.freeze(next);
}

// ---------------------------------------------------------------------------
// 4. Open Custom Parameter / Substance Observation Builder (Beyond CONAMA)
// ---------------------------------------------------------------------------

export const EXTENDED_MATRIX_OPTIONS: readonly ExtendedMatrixOption[] = Object.freeze([
  Object.freeze({
    matrixId: 'groundwater',
    labelPtBr: 'Água Subterrânea (Aquífero)',
    descriptionPtBr: 'Poços de monitoramento, piezômetros e água freática ou confinada.',
    canonicalRegulatoryMatrix: 'groundwater',
    canonicalObservationUnit: 'ug/L',
    defaultDisplayUnit: 'ug/L',
    suggestedUnits: Object.freeze(['ug/L', 'mg/L', 'ng/L', 'pH', 'uS/cm', 'NTU']),
    referenceStandardsPtBr: 'CONAMA 420/2009 · CETESB DD 125/2021 · ITRC PFAS',
  }),
  Object.freeze({
    matrixId: 'surface_water_effluent',
    labelPtBr: 'Água Superficial & Efluente (ETA/ETE)',
    descriptionPtBr: 'Rios, lagoas, captação, efluente industrial/sanitário, DBO, DQO e reúso.',
    canonicalRegulatoryMatrix: 'groundwater',
    canonicalObservationUnit: 'ug/L',
    defaultDisplayUnit: 'mg/L',
    suggestedUnits: Object.freeze(['mg/L', 'ug/L', 'ng/L', 'NTU', 'pH', 'NMP/100mL', '°C']),
    referenceStandardsPtBr: 'CONAMA 357/2005 · CONAMA 430/2011 · Portaria GM/MS 888/2021',
  }),
  Object.freeze({
    matrixId: 'soil_industrial',
    labelPtBr: 'Solo — Cenário Industrial',
    descriptionPtBr: 'Solos de plantas industriais, pátios logísticos, mineração e energia.',
    canonicalRegulatoryMatrix: 'soil_industrial',
    canonicalObservationUnit: 'mg/kg',
    defaultDisplayUnit: 'mg/kg',
    suggestedUnits: Object.freeze(['mg/kg', 'ug/kg', '%', 'pH']),
    referenceStandardsPtBr: 'CONAMA 420/2009 · CETESB DD 125/2021 · ABNT NBR 15515',
  }),
  Object.freeze({
    matrixId: 'soil_residential',
    labelPtBr: 'Solo — Cenário Residencial / Urbano',
    descriptionPtBr: 'Áreas residenciais, escolas, parques urbanos e áreas mistas.',
    canonicalRegulatoryMatrix: 'soil_residential',
    canonicalObservationUnit: 'mg/kg',
    defaultDisplayUnit: 'mg/kg',
    suggestedUnits: Object.freeze(['mg/kg', 'ug/kg', 'pH']),
    referenceStandardsPtBr: 'CONAMA 420/2009 · CETESB DD 125/2021',
  }),
  Object.freeze({
    matrixId: 'soil_agricultural',
    labelPtBr: 'Solo — Cenário Agrícola / Florestal',
    descriptionPtBr: 'Talhões agrícolas, vinhedos, pastagens e áreas de conservação.',
    canonicalRegulatoryMatrix: 'soil_agricultural',
    canonicalObservationUnit: 'mg/kg',
    defaultDisplayUnit: 'mg/kg',
    suggestedUnits: Object.freeze(['mg/kg', 'ug/kg', 'cmolc/dm3', '%', 'pH']),
    referenceStandardsPtBr: 'CONAMA 420/2009 · Embrapa Solos · ISO 14064-1',
  }),
  Object.freeze({
    matrixId: 'ambient_air_emission',
    labelPtBr: 'Ar Ambiente & Emissões Atmosféricas',
    descriptionPtBr: 'MP2.5, MP10, NOₓ, SO₂, H₂S, COVs, odores e emissões de chaminé ou flare.',
    canonicalRegulatoryMatrix: 'soil_industrial',
    canonicalObservationUnit: 'mg/kg',
    defaultDisplayUnit: 'ug/m3',
    suggestedUnits: Object.freeze(['ug/m3', 'mg/Nm3', 'ppm', 'ppb', 't CO2e/ano']),
    referenceStandardsPtBr: 'CONAMA 491/2018 · CONAMA 382/2006 · OMS Qualidade do Ar',
  }),
  Object.freeze({
    matrixId: 'noise_vibration_ohs',
    labelPtBr: 'Ruído, Vibração & Higiene Ocupacional (SST)',
    descriptionPtBr: 'Pressão sonora dB(A), vibração PPV mm/s, calor IBUTG, iluminância e agentes NR-15.',
    canonicalRegulatoryMatrix: 'soil_industrial',
    canonicalObservationUnit: 'mg/kg',
    defaultDisplayUnit: 'dB(A)',
    suggestedUnits: Object.freeze(['dB(A)', 'dB(C)', 'mm/s', 'm/s2', '°C IBUTG', 'lux']),
    referenceStandardsPtBr: 'ABNT NBR 10151 · NR-15 · NR-22 · ISO 45001',
  }),
  Object.freeze({
    matrixId: 'solid_waste_tailings',
    labelPtBr: 'Resíduos Sólidos, Lodo & Rejeitos',
    descriptionPtBr: 'Rejeitos de mineração, escórias, terras raras, lodo de ETE e resíduos industriais.',
    canonicalRegulatoryMatrix: 'soil_industrial',
    canonicalObservationUnit: 'mg/kg',
    defaultDisplayUnit: 'mg/kg',
    suggestedUnits: Object.freeze(['mg/kg', 'mg/L (lixiviado)', '%', 't/dia']),
    referenceStandardsPtBr: 'ABNT NBR 10004 · PNRS Lei 12.305/2010',
  }),
  Object.freeze({
    matrixId: 'sediment_biota',
    labelPtBr: 'Sedimentos & Biota Aquática',
    descriptionPtBr: 'Sedimentos de fundo de rios, reservatórios, manguezais e bioacumulação.',
    canonicalRegulatoryMatrix: 'soil_agricultural',
    canonicalObservationUnit: 'mg/kg',
    defaultDisplayUnit: 'mg/kg',
    suggestedUnits: Object.freeze(['mg/kg', 'ug/kg', 'ug/g']),
    referenceStandardsPtBr: 'CONAMA 454/2012 · Critérios TEL/PEL de Sedimentos',
  }),
]);

const EXTENDED_MATRIX_BY_ID: ReadonlyMap<ExtendedEnvironmentalMatrix, ExtendedMatrixOption> = new Map(
  EXTENDED_MATRIX_OPTIONS.map((opt) => [opt.matrixId, opt]),
);

function advanceMonotonicObservationIso(prevIso?: string, explicitIso?: string): string {
  const prevMs = prevIso ? Date.parse(prevIso) : NaN;
  const expMs = explicitIso?.trim() ? Date.parse(explicitIso.trim()) : NaN;
  const baseMs = Number.isFinite(expMs) ? expMs : Date.now();
  const nextMs = Number.isFinite(prevMs) ? Math.max(baseMs, prevMs + 1) : baseMs;
  return new Date(nextMs).toISOString();
}

export type ParsedMeasuredConcentrationResult =
  | {
      readonly ok: true;
      readonly concentration: number;
      readonly belowDetectionLimit: boolean;
    }
  | {
      readonly ok: false;
      readonly messagePtBr: string;
    };

export function parseMeasuredConcentrationInput(
  rawInput: string,
  forceBelowDetectionLimit = false,
): ParsedMeasuredConcentrationResult {
  const trimmed = rawInput.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      messagePtBr:
        'Informe um valor numérico medido (ex.: 18,5 ou <0,5). Campo vazio não é gravado como zero.',
    };
  }
  const startsCensored = /^<=?\s*(?:LQ|LD|LOQ|DL)?/i.test(trimmed);
  const belowDetectionLimit = forceBelowDetectionLimit || startsCensored;
  const cleaned = trimmed
    .replace(/^<=?\s*(?:LQ|LD|LOQ|DL)?\s*/i, '')
    .replace(',', '.')
    .trim();
  if (cleaned.length === 0) {
    return {
      ok: false,
      messagePtBr:
        'Para leituras abaixo do limite (<LQ / <LD), informe o limite numérico positivo (ex.: <0,5).',
    };
  }
  const numeric = Number(cleaned);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return {
      ok: false,
      messagePtBr: 'Informe um valor numérico válido maior ou igual a zero (ex.: 18,5 ou <0,5).',
    };
  }
  if (belowDetectionLimit && numeric <= 0) {
    return {
      ok: false,
      messagePtBr:
        'Para leituras abaixo do limite (<LQ / <LD), o limite informado deve ser maior que zero.',
    };
  }
  return {
    ok: true,
    concentration: numeric,
    belowDetectionLimit,
  };
}

function normalizeMeasuredConcentration(value: number, unit: string, canonicalUnit: string): number | null {
  const source = resolveUniversalUnit(unit);
  const target = resolveUniversalUnit(canonicalUnit);
  if (!source || !target || source.quantityKind !== target.quantityKind) return null;
  if (source.symbol === target.symbol) return value;
  return Number(convertQuantityValue(value, unit, canonicalUnit).toPrecision(15));
}

function hasAmbiguousObservationId(snapshot: TwinProjectSnapshot, id: string): boolean {
  return snapshot.observations.filter((item) => item.id === id).length > 1;
}

const AMBIGUOUS_MEASUREMENT_MESSAGE =
  'Há medições distintas com o mesmo identificador neste projeto antigo. A edição precisa de uma medição identificada individualmente.';

export function updateProjectObservation(
  snapshot: TwinProjectSnapshot,
  observationId: string,
  patch: {
    readonly parameterName?: string;
    readonly concentrationRaw?: string;
    readonly unit?: string;
    readonly campaignCode?: string;
    readonly matrix?: RegulatoryMatrix;
    readonly belowDetectionLimit?: boolean;
    readonly nowIso?: string;
  },
):
  | {
      readonly ok: true;
      readonly nextSnapshot: TwinProjectSnapshot;
      readonly updatedObservation: AnalyticalObservation;
    }
  | { readonly ok: false; readonly messagePtBr: string } {
  const idx = snapshot.observations.findIndex((o) => o.id === observationId);
  if (idx < 0) {
    return { ok: false, messagePtBr: 'Medição não encontrada neste projeto.' };
  }
  if (hasAmbiguousObservationId(snapshot, observationId)) {
    return { ok: false, messagePtBr: AMBIGUOUS_MEASUREMENT_MESSAGE };
  }
  const current = snapshot.observations[idx]!;
  let nextConc = current.concentration;
  let nextBelowLq = patch.belowDetectionLimit ?? current.belowDetectionLimit === true;

  if (patch.concentrationRaw !== undefined) {
    const parsed = parseMeasuredConcentrationInput(patch.concentrationRaw, nextBelowLq);
    if (!parsed.ok) {
      return parsed;
    }
    nextConc = parsed.concentration;
    nextBelowLq = parsed.belowDetectionLimit;
  } else if (nextBelowLq && nextConc <= 0) {
    return {
      ok: false,
      messagePtBr: 'Leitura marcada como <LQ exige valor limite maior que zero.',
    };
  }

  let nextSubstanceKey = current.substanceKey;
  if (patch.parameterName !== undefined) {
    const cleanParam = patch.parameterName.trim();
    if (cleanParam.length === 0) {
      return { ok: false, messagePtBr: 'Informe o nome da substância ou parâmetro.' };
    }
    const resolved = canonicalizeSubstanceKey(cleanParam);
    nextSubstanceKey =
      resolved || snakeCaseToken(cleanParam, current.substanceKey || 'custom_param', 32);
  }

  const nextMatrix: RegulatoryMatrix = patch.matrix ?? current.matrix;
  const canonicalUnit: 'ug/L' | 'mg/kg' = nextMatrix === 'groundwater' ? 'ug/L' : 'mg/kg';
  const requestedUnit = patch.unit?.trim();
  const converted = requestedUnit && patch.concentrationRaw !== undefined
    ? normalizeMeasuredConcentration(nextConc, requestedUnit, canonicalUnit)
    : null;
  if (converted !== null) nextConc = converted;
  const baseCampaign = (patch.campaignCode ?? current.campaignCode)
    .replace(/\s*\([^()]+\)\s*$/, '')
    .trim() || 'Coleta Atual';
  const nextCampaign =
    converted === null && requestedUnit && requestedUnit.toLowerCase() !== canonicalUnit.toLowerCase()
      ? `${baseCampaign} (${requestedUnit})`
      : baseCampaign;

  const updatedObservation: AnalyticalObservation = Object.freeze({
    ...current,
    campaignCode: nextCampaign,
    sampledAtIso: current.sampledAtIso,
    substanceKey: nextSubstanceKey,
    matrix: nextMatrix,
    concentration: nextConc,
    unit: canonicalUnit,
    ...(nextBelowLq || current.belowDetectionLimit !== undefined ? { belowDetectionLimit: nextBelowLq } : {}),
  });

  const nextObservations = snapshot.observations.map((o, i) =>
    i === idx ? updatedObservation : o,
  );
  const nextSnapshot: TwinProjectSnapshot = Object.freeze({
    ...snapshot,
    updatedAtIso: advanceMonotonicObservationIso(snapshot.updatedAtIso, patch.nowIso),
    observations: Object.freeze(nextObservations),
  });
  return { ok: true, nextSnapshot, updatedObservation };
}

export function deleteProjectObservation(
  snapshot: TwinProjectSnapshot,
  observationId: string,
  nowIso?: string,
):
  | { readonly ok: true; readonly nextSnapshot: TwinProjectSnapshot }
  | { readonly ok: false; readonly messagePtBr: string } {
  if (hasAmbiguousObservationId(snapshot, observationId)) {
    return { ok: false, messagePtBr: AMBIGUOUS_MEASUREMENT_MESSAGE };
  }
  const exists = snapshot.observations.some((o) => o.id === observationId);
  if (!exists) {
    return { ok: false, messagePtBr: 'Medição já removida ou inexistente.' };
  }
  const nextObservations = snapshot.observations.filter((o) => o.id !== observationId);
  const nextSnapshot: TwinProjectSnapshot = Object.freeze({
    ...snapshot,
    updatedAtIso: advanceMonotonicObservationIso(snapshot.updatedAtIso, nowIso),
    observations: Object.freeze(nextObservations),
  });
  return { ok: true, nextSnapshot };
}

function escapeCsvCell(raw: string | number | boolean): string {
  const str = String(raw);
  const needsNeutralization =
    typeof raw === 'string' &&
    (/^[\s\u0000-\u0020]*[=+\-@]/.test(str) || /^[\t\r]/.test(str));
  const safe = needsNeutralization ? `'${str}` : str;
  if (/[;"\r\n,]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportProjectObservationsCsv(snapshot: TwinProjectSnapshot): string {
  const elById = new Map<string, TwinElement>(snapshot.elements.map((e) => [e.id, e]));
  const header = [
    'id_medicao',
    'id_ponto',
    'nome_ponto',
    'x_m',
    'y_m',
    'z_m',
    'parametro',
    'valor_exibido',
    'valor_numerico',
    'abaixo_lq',
    'unidade',
    'matriz',
    'campanha',
    'data_amostragem',
  ].join(';');
  const lines = snapshot.observations.map((obs) => {
    const el = elById.get(obs.elementId);
    const customUnitMatch = /\(([^()]+)\)\s*$/.exec(obs.campaignCode);
    const candUnit = customUnitMatch?.[1]?.trim();
    const unitOut = candUnit && !candUnit.startsWith('±') ? candUnit : obs.unit;
    const isBelow = obs.belowDetectionLimit === true;
    const displayVal = isBelow ? `<${obs.concentration}` : String(obs.concentration);
    return [
      obs.id,
      obs.elementId,
      el?.label ?? obs.elementId,
      el?.position.x ?? 0,
      el?.position.y ?? 0,
      el?.position.z ?? 0,
      obs.substanceKey,
      displayVal,
      obs.concentration,
      isBelow ? 'sim' : 'nao',
      unitOut,
      obs.matrix,
      obs.campaignCode,
      obs.sampledAtIso,
    ]
      .map(escapeCsvCell)
      .join(';');
  });
  return [header, ...lines].join('\n');
}

export function getExtendedMatrixOption(
  matrix: ExtendedEnvironmentalMatrix,
): ExtendedMatrixOption | null {
  return EXTENDED_MATRIX_BY_ID.get(matrix) ?? null;
}

export function createOpenParameterObservation(
  snapshot: TwinProjectSnapshot,
  input: OpenParameterObservationInput,
): OpenParameterObservationResult {
  const targetElement = snapshot.elements.find((el) => el.id === input.elementId);
  if (targetElement === undefined) {
    throw new RangeError(
      `[ELEMENT_NOT_FOUND] Elemento "${input.elementId}" não encontrado no snapshot para registrar observação.`,
    );
  }

  const parameterName = input.parameterName.trim();
  if (parameterName.length === 0) {
    throw new RangeError(
      '[INVALID_PARAMETER_NAME] Informe o nome do parâmetro ou substância (ex.: PFAS, DBO, Ruído, Neodímio).',
    );
  }

  const displayUnit = input.unit.trim();
  if (displayUnit.length === 0 || displayUnit.length > 48) {
    throw new RangeError(
      '[INVALID_UNIT] Informe uma unidade válida de medição (ex.: ug/L, dB(A), mg/kg, ug/m3, pH).',
    );
  }

  if (
    typeof input.concentration !== 'number' ||
    !Number.isFinite(input.concentration) ||
    input.concentration < 0
  ) {
    throw new RangeError(
      `[INVALID_CONCENTRATION] Valor medido deve ser um número finito não negativo (recebido: ${String(input.concentration)}).`,
    );
  }

  if (input.belowDetectionLimit === true && input.concentration <= 0) {
    throw new RangeError(
      '[INVALID_CENSORED_DETECTION_LIMIT] Leitura abaixo do limite de detecção (<LD) exige limite positivo maior que zero (INV-ND-003).',
    );
  }

  const matrixOption = getExtendedMatrixOption(input.matrix);
  if (matrixOption === null) {
    throw new RangeError(`[INVALID_MATRIX] Matriz ambiental não reconhecida: "${String(input.matrix)}".`);
  }

  if (
    input.customLimitValue !== undefined &&
    (typeof input.customLimitValue !== 'number' ||
      !Number.isFinite(input.customLimitValue) ||
      input.customLimitValue <= 0)
  ) {
    throw new RangeError(
      `[INVALID_CUSTOM_LIMIT] Limite normativo personalizado deve ser finito e positivo (recebido: ${String(input.customLimitValue)}).`,
    );
  }

  const isKnownCatalogKey = (key: string): boolean =>
    key.length > 0 &&
    (NORMATIVE_CRITERIA.some((c) => c.substanceKey === key) ||
      key === 'chromium_total' ||
      key === 'pah_10_sum' ||
      key === 'vinyl_chloride' ||
      key === 'free_chlorine' ||
      key === 'dissolved_oxygen' ||
      key === 'turbidity' ||
      key === 'ph');
  const casResolved = input.casNumber?.trim()
    ? canonicalizeSubstanceKey(input.casNumber.trim())
    : '';
  const nameResolved = canonicalizeSubstanceKey(parameterName);
  const substanceKey = isKnownCatalogKey(casResolved)
    ? casResolved
    : isKnownCatalogKey(nameResolved)
      ? nameResolved
      : snakeCaseToken(nameResolved || parameterName, 'custom_param', 32);
  const existingObsIds = new Set(snapshot.observations.map((obs) => obs.id));
  let seq = snapshot.observations.length + 1;
  let obsId = `obs-open-${slugifyToken(substanceKey, 'param', 20)}-${String(seq).padStart(3, '0')}`;
  while (existingObsIds.has(obsId)) {
    seq += 1;
    obsId = `obs-open-${slugifyToken(substanceKey, 'param', 20)}-${String(seq).padStart(3, '0')}`;
  }

  const sampledAtIso = input.sampledAtIso?.trim() || snapshot.updatedAtIso || new Date().toISOString();
  const campaignCode = input.campaignCode?.trim() || 'OPEN-CUSTOM';
  const casNumber = input.casNumber?.trim();

  const resolvedBasis: NitrateChemicalBasis | undefined =
    input.chemicalBasis ?? extractImplicitChemicalBasis(parameterName);
  const observation: AnalyticalObservation = Object.freeze({
    id: obsId,
    elementId: targetElement.id,
    campaignCode,
    sampledAtIso,
    substanceKey,
    matrix: matrixOption.canonicalRegulatoryMatrix,
    concentration: normalizeMeasuredConcentration(input.concentration, displayUnit, matrixOption.canonicalObservationUnit) ?? input.concentration,
    unit: matrixOption.canonicalObservationUnit,
    dataOrigin: 'field_measured',
    ...(input.belowDetectionLimit === true ? { belowDetectionLimit: true } : {}),
    ...(resolvedBasis !== undefined ? { chemicalBasis: resolvedBasis } : {}),
    ...(input.landUseSubcategory !== undefined
      ? { landUseSubcategory: input.landUseSubcategory }
      : {}),
  });

  let customStatus: OpenParameterStatus = 'unbounded';
  let ratioToCustomLimit: number | null = null;
  if (input.customLimitValue !== undefined) {
    if (input.belowDetectionLimit === true) {
      customStatus = input.concentration > input.customLimitValue ? 'inconclusive_censored' : 'compliant';
      ratioToCustomLimit = null;
    } else {
      ratioToCustomLimit = Math.round((input.concentration / input.customLimitValue) * 10000) / 10000;
      if (input.concentration > input.customLimitValue) {
        customStatus = 'exceeded_custom_limit';
      } else if (input.concentration >= input.customLimitValue * 0.8) {
        customStatus = 'alert_80pct';
      } else {
        customStatus = 'compliant';
      }
    }
  }

  const attrKeyPrefix = `openParam_${substanceKey.slice(0, 32)}`;
  const nextElements = snapshot.elements.map((el) => {
    if (el.id !== targetElement.id) {
      return el;
    }
    const nextAttrs: Record<string, string | number | boolean> = {};
    for (const existingKey of Object.getOwnPropertyNames(el.attributes)) {
      if (FORBIDDEN_PROTOTYPE_KEYS.has(existingKey.toLowerCase())) {
        continue;
      }
      const existingVal = el.attributes[existingKey];
      if (existingVal !== undefined) {
        nextAttrs[existingKey] = existingVal;
      }
    }
    nextAttrs[`${attrKeyPrefix}_name`] = parameterName;
    nextAttrs[`${attrKeyPrefix}_value`] = input.concentration;
    nextAttrs[`${attrKeyPrefix}_unit`] = displayUnit;
    nextAttrs[`${attrKeyPrefix}_matrix`] = input.matrix;
    nextAttrs[`${attrKeyPrefix}_obsId`] = obsId;
    nextAttrs[`${attrKeyPrefix}_status`] = customStatus;
    if (input.customLimitValue !== undefined) {
      nextAttrs[`${attrKeyPrefix}_limit`] = input.customLimitValue;
    }
    if (casNumber !== undefined && casNumber.length > 0) {
      nextAttrs[`${attrKeyPrefix}_cas`] = casNumber;
    }

    nextAttrs['lastOpenParamName'] = parameterName;
    nextAttrs['lastOpenParamValue'] = input.concentration;
    nextAttrs['lastOpenParamUnit'] = displayUnit;
    nextAttrs['lastOpenParamMatrix'] = input.matrix;
    nextAttrs['lastOpenParamStatus'] = customStatus;
    if (input.customLimitValue !== undefined) {
      nextAttrs['lastOpenParamLimit'] = input.customLimitValue;
    }

    return Object.freeze({
      ...el,
      attributes: buildSafeAttributeRecord(nextAttrs),
    });
  });

    const nextSnapshot: TwinProjectSnapshot = Object.freeze({
    ...snapshot,
    updatedAtIso: advanceMonotonicObservationIso(snapshot.updatedAtIso, input.sampledAtIso),
    elements: Object.freeze(nextElements),
    observations: Object.freeze([...snapshot.observations, observation]),
  });

  const metadata: OpenParameterMetadata = Object.freeze({
    observationId: obsId,
    elementId: targetElement.id,
    substanceKey,
    parameterName,
    concentration: input.concentration,
    displayUnit,
    extendedMatrix: input.matrix,
    canonicalMatrix: matrixOption.canonicalRegulatoryMatrix,
    canonicalUnit: matrixOption.canonicalObservationUnit,
    ...(input.customLimitValue !== undefined ? { customLimitValue: input.customLimitValue } : {}),
    ...(casNumber !== undefined && casNumber.length > 0 ? { casNumber } : {}),
    customStatus,
    ratioToCustomLimit,
  });

  return Object.freeze({
    nextSnapshot,
    observation,
    metadata,
  });
}

// ---------------------------------------------------------------------------
// 5. Free-Text Twin Generator (Any Sector or Novel Domain -> Valid 3D Twin)
// ---------------------------------------------------------------------------

interface KeywordBucketMatch {
  readonly category: string;
  readonly keywords: readonly string[];
}

interface KeywordRule {
  readonly category: string;
  readonly pattern: RegExp;
  readonly tag: string;
}

const DOMAIN_KEYWORD_RULES: readonly KeywordRule[] = Object.freeze([
  {
    category: 'well_hydrogeology',
    pattern: /\b(pocos?|piezometros?|wells?|piezometers?|aquiferos?|lencol|sondagem|groundwater)\b/g,
    tag: 'poço/piezômetro',
  },
  {
    category: 'storage_tank',
    pattern: /\b(tanques?|tanks?|reservatorios?|reservoirs?|silos?|cisternas?|toneis|tonel|ust|combustivel)\b/g,
    tag: 'tanque/reservatório',
  },
  {
    category: 'water_sanitation',
    pattern: /\b(etes?|etas?|clarificadores?|clarifiers?|lagoas?|lagoons?|rios?|rivers?|aguas?|water|efluentes?|effluents?|esgoto|bacias?|drenagem|reuso)\b/g,
    tag: 'água/ETE/ETA',
  },
  {
    category: 'energy_solar',
    pattern: /\b(solar|fotovoltaic[oa]s?|paineis\s+solares|pv)\b/g,
    tag: 'solar',
  },
  {
    category: 'energy_wind',
    pattern: /\b(eolic[oa]s?|aerogerador(?:es)?|turbinas?\s+eolicas?|wind)\b/g,
    tag: 'eólica',
  },
  {
    category: 'energy_bess',
    pattern: /\b(baterias?|bess|armazenamento\s+de\s+energia|battery)\b/g,
    tag: 'BESS/bateria',
  },
  {
    category: 'energy_substation',
    pattern: /\b(subestac(?:ao|oes)|substations?|alta\s+tensao|rede\s+eletrica)\b/g,
    tag: 'subestação',
  },
  {
    category: 'energy_generator',
    pattern: /\b(geradores?|generators?|diesel|motogerador(?:es)?|cogeracao)\b/g,
    tag: 'gerador',
  },
  {
    category: 'building_facility',
    pattern: /\b(galp(?:ao|oes)|hospita(?:l|is)|fabricas?|predios?|data\s*centers?|datacenters?|escolas?|clinicas?|laboratorios?|termina(?:l|is)|aeroportos?|vinicolas?|adegas?|armazens?|buildings?|factories|warehouses?)\b/g,
    tag: 'edificação/instalação',
  },
  {
    category: 'forest_green',
    pattern: /\b(florestas?|forests?|arvores?|trees?|parques?|parks?|matas?|vegetacao|vinhedos?|bosques?|cinturao\s+verde|reflorestamento)\b/g,
    tag: 'floresta/vegetação',
  },
  {
    category: 'emission_stack',
    pattern: /\b(chamines?|chimneys?|stacks?|caldeiras?|boilers?|flares?|queimadores?|emiss(?:ao|oes)|emissions?|fornos?)\b/g,
    tag: 'chaminé/emissão',
  },
  {
    category: 'iot_sensor',
    pattern: /\b(sensores?|sensors?|iot|telemetria|telemetry|estac(?:ao|oes)\s+meteorologicas?|radar|monitoramento\s+continuo)\b/g,
    tag: 'sensor/IoT',
  },
  {
    category: 'mobile_fleet',
    pattern: /\b(caminh(?:ao|oes)|trucks?|frotas?|fleets?|veiculos?|vehicles?|escavadeiras?|tratores?|patio\s+logistico|aeronaves?)\b/g,
    tag: 'caminhão/frota',
  },
  {
    category: 'plume_leak',
    pattern: /\b(plumas?|plumes?|vazamentos?|leaks?|spills?|contaminac(?:ao|oes)|btex|pfas|dnapl|passivos?|runoff)\b/g,
    tag: 'pluma/vazamento',
  },
  {
    category: 'sensitive_receptor',
    pattern: /\b(comunidades?|communities|vizinhos?|neighbors?|receptores?|receptors?|residencias?|bairros?|moradores?|pacientes?)\b/g,
    tag: 'comunidade/receptor',
  },
]);

function extractDomainMatches(normalizedText: string): readonly KeywordBucketMatch[] {
  const matches: KeywordBucketMatch[] = [];
  for (const rule of DOMAIN_KEYWORD_RULES) {
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    const found = new Set<string>();
    let m = regex.exec(normalizedText);
    while (m !== null) {
      if (m[0].length > 0) {
        found.add(m[0]);
      } else {
        regex.lastIndex += 1;
      }
      m = regex.exec(normalizedText);
    }
    if (found.size > 0) {
      matches.push({
        category: rule.category,
        keywords: Object.freeze([...found].sort()),
      });
    }
  }
  return Object.freeze(matches);
}

function inferSceneEnvironment(normalizedText: string): {
  readonly terrainStyle: ShowcaseTerrainStyle;
  readonly atmospherePreset: ShowcaseAtmospherePreset;
  readonly vertical: VerticalDomainId;
} {
  if (/\b(mina|minerac|lavra|cava|pedreira|rejeito|barragem|talude|garimpo)\b/.test(normalizedText)) {
    return {
      terrainStyle: 'mine_relief',
      atmospherePreset: 'golden_hour',
      vertical: /\b(barragem|talude|encosta|geotec)\b/.test(normalizedText)
        ? 'geotech_dams'
        : 'mining_aggregates',
    };
  }
  if (/\b(ete|eta|saneamento|esgoto|clarificador|lagoa\s+de\s+polimento)\b/.test(normalizedText)) {
    return {
      terrainStyle: 'sanitation_aerial',
      atmospherePreset: 'aerial',
      vertical: 'contaminated_sites',
    };
  }
  if (
    /\b(floresta|vinicola|vinhedo|agric|agro|fazenda|pomar|parque\s+urbano|mata|reflorest|organica|organico)\b/.test(
      normalizedText,
    )
  ) {
    return {
      terrainStyle: 'urban_forest',
      atmospherePreset: 'aerial',
      vertical: 'agro_carbon_mrv',
    };
  }
  if (
    /\b(data\s*center|datacenter|servidor|bess|solar|eolic|subestacao|hospital|aeroporto|clinica)\b/.test(
      normalizedText,
    )
  ) {
    return {
      terrainStyle: 'datacenter_aerial',
      atmospherePreset: 'aerial',
      vertical: 'atmospheric_emissions',
    };
  }
  if (/\b(ruido|sst|ocupacional|ohs|nr-?15|nr-?22|ponto\s+cego)\b/.test(normalizedText)) {
    return {
      terrainStyle: 'industrial_site',
      atmospherePreset: 'aerial',
      vertical: 'occupational_ohs',
    };
  }
  return {
    terrainStyle: 'industrial_site',
    atmospherePreset: 'aerial',
    vertical: 'contaminated_sites',
  };
}

function buildFacilityLabel(title: string, normalizedText: string): {
  readonly label: string;
  readonly assemblyKind: string;
  readonly width: number;
  readonly depth: number;
  readonly height: number;
} {
  if (/\b(data\s*center|datacenter|servidor)\b/.test(normalizedText)) {
    return {
      label: `Sala Data Center — ${title}`,
      assemblyKind: 'ai_server_hall',
      width: 24,
      depth: 18,
      height: 8.5,
    };
  }
  if (/\b(hospital|clinica)\b/.test(normalizedText)) {
    return {
      label: `Bloco Principal — ${title}`,
      assemblyKind: 'industrial_hall',
      width: 26,
      depth: 18,
      height: 11,
    };
  }
  if (/\b(vinicola|adega|vinhedo)\b/.test(normalizedText)) {
    return {
      label: `Adega & Beneficiamento — ${title}`,
      assemblyKind: 'industrial_hall',
      width: 20,
      depth: 14,
      height: 6.5,
    };
  }
  if (/\b(aeroporto|terminal)\b/.test(normalizedText)) {
    return {
      label: `Terminal Operacional — ${title}`,
      assemblyKind: 'industrial_hall',
      width: 30,
      depth: 16,
      height: 8.5,
    };
  }
  if (/\b(base\s+antartica|estacao\s+cientifica|observatorio)\b/.test(normalizedText)) {
    return {
      label: `Módulo Científico Principal — ${title}`,
      assemblyKind: 'industrial_hall',
      width: 20,
      depth: 12,
      height: 5.5,
    };
  }
  return {
    label: `Instalação Principal — ${title}`,
    assemblyKind: 'industrial_hall',
    width: 22,
    depth: 16,
    height: 7.5,
  };
}

export function generateTwinFromPlainDescription(
  input: PlainDescriptionTwinInput,
): GeneratedTwinFromDescriptionResult {
  const title = input.title.trim() || 'Gêmeo Digital Personalizado';
  const sectorLabel = input.sectorLabel?.trim() || 'Setor Personalizado';
  const descriptionText = input.descriptionText.trim();
  const nowIso = input.nowIso?.trim() || new Date().toISOString();

  const crsEpsg =
    input.crsEpsg !== undefined &&
    Number.isInteger(input.crsEpsg) &&
    input.crsEpsg >= 1000 &&
    input.crsEpsg <= 99999
      ? input.crsEpsg
      : 31983;

  const combinedText = `${title} ${sectorLabel} ${descriptionText}`;
  const normalizedText = normalizeAsciiText(combinedText);
  const matches = extractDomainMatches(normalizedText);
  const matchedCategorySet = new Set(matches.map((m) => m.category));
  const detectedKeywords = Object.freeze(
    [...new Set(matches.flatMap((m) => m.keywords))].sort(),
  );
  const matchedCategories = Object.freeze([...matchedCategorySet].sort());
  const usedGenericFallback = matchedCategorySet.size === 0;

  const env = inferSceneEnvironment(normalizedText);
  const seedHash = hashFnv1a32(`${title}|${sectorLabel}|${descriptionText}|${crsEpsg}`);
  const projectSlug = slugifyToken(title, 'twin', 24);
  const caseId = `gen-${projectSlug}-${seedHash.slice(0, 6)}`;

  const elements: TwinElement[] = [];
  const roleElementIds: Record<string, string> = {};

  const pushElement = (
    roleKey: string,
    spec: {
      readonly idSuffix: string;
      readonly partitionId: string;
      readonly family: TwinElementFamily;
      readonly label: string;
      readonly x: number;
      readonly y: number;
      readonly z: number;
      readonly width: number;
      readonly depth: number;
      readonly height: number;
      readonly attributes: Readonly<Record<string, string | number | boolean>>;
    },
  ): string => {
    const id = `${projectSlug.slice(0, 12)}-${spec.idSuffix}`;
    elements.push(
      Object.freeze({
        id,
        partitionId: spec.partitionId,
        family: spec.family,
        label: spec.label,
        position: Object.freeze({
          x: snapCoordinateToGrid2m(spec.x),
          y: snapCoordinateToGrid2m(spec.y),
          z: roundMetric(spec.z),
        }),
        dimensions: Object.freeze({
          width: roundMetric(spec.width),
          depth: roundMetric(spec.depth),
          height: roundMetric(spec.height),
        }),
        attributes: buildSafeAttributeRecord(spec.attributes),
        dataOrigin: 'blueprint_scaffold',
      }),
    );
    if (roleElementIds[roleKey] === undefined) {
      roleElementIds[roleKey] = id;
    }
    return id;
  };

  // 1. Subsurface geological stratum baseline (always included for 3D cross-section coherence)
  pushElement('stratum', {
    idSuffix: 'stratum-base',
    partitionId: 'part-subsolo',
    family: 'soil_stratum',
    label: `Perfil de Solo & Aquífero Local (${sectorLabel})`,
    x: 0,
    y: 0,
    z: -5,
    width: 76,
    depth: 64,
    height: 10,
    attributes: {
      assemblyKind: 'aquifer_stratum',
      assetFamily: 'stratum',
      sectorLabel,
    },
  });

  // 2. Primary facility / building (included if matched OR as sensible anchor for novel/unrecognized domains)
  const hasAnyEnergyAnchor =
    matchedCategorySet.has('energy_solar') ||
    matchedCategorySet.has('energy_wind') ||
    matchedCategorySet.has('energy_bess') ||
    matchedCategorySet.has('energy_substation');

  if (
    matchedCategorySet.has('building_facility') ||
    usedGenericFallback ||
    !hasAnyEnergyAnchor
  ) {
    const facility = buildFacilityLabel(title, normalizedText);
    pushElement('facility', {
      idSuffix: 'unidade-principal',
      partitionId: 'part-operacao',
      family: 'engineered_structure',
      label: facility.label,
      x: 0,
      y: 8,
      z: 0,
      width: facility.width,
      depth: facility.depth,
      height: facility.height,
      attributes: {
        assemblyKind: facility.assemblyKind,
        assetFamily: 'building',
        sectorLabel,
        generatedFromDescription: true,
      },
    });
  }

  // 3. Energy assets (Solar, Wind, BESS, Substation, Generator)
  if (matchedCategorySet.has('energy_solar')) {
    pushElement('energy_source', {
      idSuffix: 'solar-fv',
      partitionId: 'part-energia',
      family: 'engineered_structure',
      label: 'Arranjo Solar Fotovoltaico',
      x: -34,
      y: 20,
      z: 0,
      width: 20,
      depth: 12,
      height: 3.0,
      attributes: {
        assemblyKind: 'solar_pv_array',
        assetFamily: 'equipment',
        peakKw: 650,
      },
    });
  }
  if (matchedCategorySet.has('energy_wind')) {
    pushElement('energy_source', {
      idSuffix: 'parque-eolico',
      partitionId: 'part-energia',
      family: 'engineered_structure',
      label: 'Aerogeradores — Parque Eólico',
      x: 0,
      y: 32,
      z: 0,
      width: 16,
      depth: 16,
      height: 18,
      attributes: {
        assemblyKind: 'wind_turbine_array',
        assetFamily: 'equipment',
        ratedMw: 45,
      },
    });
  }
  if (matchedCategorySet.has('energy_bess')) {
    pushElement('bess', {
      idSuffix: 'bess-storage',
      partitionId: 'part-energia',
      family: 'engineered_structure',
      label: 'Banco de Baterias BESS (Armazenamento LFP)',
      x: -10,
      y: -8,
      z: 0,
      width: 14,
      depth: 10,
      height: 4.4,
      attributes: {
        assemblyKind: 'bess_container_yard',
        assetFamily: 'tank',
        storageCapacityMwh: 60,
      },
    });
  }
  if (matchedCategorySet.has('energy_substation')) {
    pushElement('substation', {
      idSuffix: 'subestacao',
      partitionId: 'part-energia',
      family: 'engineered_structure',
      label: 'Subestação Elétrica e Conexão de Rede',
      x: 16,
      y: 22,
      z: 0,
      width: 14,
      depth: 12,
      height: 6.0,
      attributes: {
        assemblyKind: 'substation_230kv',
        assetFamily: 'building',
        voltageKv: 138,
      },
    });
  }
  if (matchedCategorySet.has('energy_generator')) {
    pushElement('emission', {
      idSuffix: 'gerador-emergencia',
      partitionId: 'part-energia',
      family: 'emission_source',
      label: 'Grupo Gerador de Emergência',
      x: -26,
      y: -10,
      z: 0,
      width: 8,
      depth: 6,
      height: 4.5,
      attributes: {
        assemblyKind: 'backup_generator_hall',
        assetFamily: 'emission_source',
        fuelType: 'diesel_s10',
      },
    });
  }

  // 4. Storage tanks / silos / reservoirs
  if (matchedCategorySet.has('storage_tank')) {
    const tankLabel = /\b(vinicola|adega)\b/.test(normalizedText)
      ? 'Tanques de Fermentação e Armazenamento'
      : 'Tanque / Reservatório Industrial';
    pushElement('tank', {
      idSuffix: 'tanque-processo',
      partitionId: 'part-utilidades',
      family: 'engineered_structure',
      label: tankLabel,
      x: -24,
      y: 2,
      z: 0,
      width: 10,
      depth: 10,
      height: 6.5,
      attributes: {
        assemblyKind: 'cylindrical_tank_uasb',
        assetFamily: 'tank',
        containmentBund: true,
      },
    });
  }

  // 5. Water / Sanitation (ETA, ETE, Clarifier, Lagoon, River)
  if (matchedCategorySet.has('water_sanitation')) {
    if (/\b(clarificador|ete|esgoto|uasb)\b/.test(normalizedText)) {
      pushElement('treatment', {
        idSuffix: 'clarificador-ete',
        partitionId: 'part-agua',
        family: 'engineered_structure',
        label: 'Unidade de Tratamento — Clarificador Circular',
        x: 24,
        y: 12,
        z: 0,
        width: 14,
        depth: 14,
        height: 3.8,
        attributes: {
          assemblyKind: 'circular_clarifier',
          assetFamily: 'treatment_system',
        },
      });
    }
    pushElement('water', {
      idSuffix: 'bacia-hidrica',
      partitionId: 'part-agua',
      family: 'water_body',
      label: 'Lagoa de Polimento / Bacia Hídrica',
      x: 26,
      y: -8,
      z: -1.5,
      width: 18,
      depth: 12,
      height: 3.0,
      attributes: {
        assemblyKind: 'aeration_basin',
        assetFamily: 'lake',
        linedHdpe: true,
      },
    });
  }

  // 6. Emission stack / boiler / flare
  if (matchedCategorySet.has('emission_stack')) {
    pushElement('emission', {
      idSuffix: 'fonte-emissao',
      partitionId: 'part-emissoes',
      family: 'emission_source',
      label: 'Chaminé / Fonte de Emissão Controlada',
      x: -14,
      y: 20,
      z: 0,
      width: 4.5,
      depth: 4.5,
      height: 12,
      attributes: {
        assemblyKind: 'flue_stack_flare',
        assetFamily: 'emission_source',
        stackHeightM: 12,
      },
    });
  }

  // 7. Mobile fleet / vehicles with headlights
  if (matchedCategorySet.has('mobile_fleet')) {
    pushElement('fleet', {
      idSuffix: 'frota-movel',
      partitionId: 'part-logistica',
      family: 'engineered_structure',
      label: 'Caminhão / Equipamento Móvel (Pátio)',
      x: -18,
      y: -18,
      z: 0,
      width: 4.2,
      depth: 9.0,
      height: 4.0,
      attributes: {
        assemblyKind: 'haul_truck_vehicle',
        assetFamily: 'vehicle',
        headlights: true,
        enableHeadlights: true,
      },
    });
  }

  // 8. Urban forest / vegetation / vineyard green belt
  if (
    matchedCategorySet.has('forest_green') ||
    /\b(vinicola|organica|agro)\b/.test(normalizedText)
  ) {
    const forestLabel = /\b(vinicola|vinhedo)\b/.test(normalizedText)
      ? 'Vinhedos e Cinturão Verde de Proteção'
      : 'Floresta / Cinturão Verde de Conservação';
    pushElement('forest', {
      idSuffix: 'cinturao-verde',
      partitionId: 'part-ecologia',
      family: 'sensitive_receptor',
      label: forestLabel,
      x: 28,
      y: 20,
      z: 0,
      width: 16,
      depth: 16,
      height: 10,
      attributes: {
        assemblyKind: 'urban_forest_cluster',
        assetFamily: 'habitat',
        canopyCoverPct: 72,
      },
    });
  }

  // 9. Contaminant plume / leak zone
  if (matchedCategorySet.has('plume_leak')) {
    pushElement('plume', {
      idSuffix: 'pluma-atencao',
      partitionId: 'part-subsolo',
      family: 'contaminant_plume',
      label: 'Zona de Atenção — Pluma / Escoamento',
      x: 8,
      y: -14,
      z: -5,
      width: 16,
      depth: 12,
      height: 3.8,
      attributes: {
        assemblyKind: 'dissolved_plume_shell',
        assetFamily: 'plume',
      },
    });
  }

  // 10. Monitoring Wells (if explicitly requested OR as environmental hydrogeology baseline)
  const wellCount = matchedCategorySet.has('well_hydrogeology') || matchedCategorySet.has('plume_leak') ? 2 : 1;
  pushElement('well_primary', {
    idSuffix: 'pm-01',
    partitionId: 'part-subsolo',
    family: 'monitoring_well',
    label: 'Poço de Monitoramento PM-01 (Montante)',
    x: -16,
    y: -24,
    z: -10,
    width: 1.6,
    depth: 1.6,
    height: 10,
    attributes: {
      assemblyKind: 'monitoring_wellhead',
      assetFamily: 'well',
      screenTopM: -4,
      screenBottomM: -10,
      waterLevelM: -3.4,
    },
  });
  if (wellCount >= 2) {
    pushElement('well_secondary', {
      idSuffix: 'pm-02',
      partitionId: 'part-subsolo',
      family: 'monitoring_well',
      label: 'Poço de Monitoramento PM-02 (Jusante)',
      x: 16,
      y: -24,
      z: -11,
      width: 1.6,
      depth: 1.6,
      height: 11,
      attributes: {
        assemblyKind: 'monitoring_wellhead',
        assetFamily: 'well',
        screenTopM: -4.5,
        screenBottomM: -11,
        waterLevelM: -4.1,
      },
    });
  }

  // 11. IoT telemetry / weather station (always present if requested OR to guarantee rich telemetry baseline)
  if (matchedCategorySet.has('iot_sensor') || elements.length < 5 || usedGenericFallback) {
    pushElement('iot', {
      idSuffix: 'estacao-iot',
      partitionId: 'part-monitoramento',
      family: 'iot_sensor',
      label: 'Estação IoT — Telemetria Ambiental & Meteorologia',
      x: 12,
      y: -4,
      z: 0,
      width: 2.2,
      depth: 2.2,
      height: 4.4,
      attributes: {
        assemblyKind: 'iot_telemetry_mast',
        assetFamily: 'sensor',
        telemetryIntervalSec: 60,
      },
    });
  }

  // 12. Sensitive receptor / neighboring community
  if (matchedCategorySet.has('sensitive_receptor') || usedGenericFallback) {
    pushElement('receptor', {
      idSuffix: 'receptor-vizinho',
      partitionId: 'part-receptores',
      family: 'sensitive_receptor',
      label: 'Receptor Sensível — Comunidade / Entorno',
      x: 34,
      y: -20,
      z: 0,
      width: 10,
      depth: 8,
      height: 4.8,
      attributes: {
        assemblyKind: 'community_receptor',
        assetFamily: 'site_zone',
        distanceM: 65,
      },
    });
  }

  // Synthesize coherent animated 3D route flows between the generated elements
  let routeFlows: readonly ShowcaseRouteFlow[] = Object.freeze([]);
  const tryConnect = (
    fromId: string | undefined,
    toId: string | undefined,
    category: RouteFlowCategory,
    labelPtBr: string,
  ): void => {
    if (fromId === undefined || toId === undefined || fromId === toId) {
      return;
    }
    const res = connectCustomRouteFlow(routeFlows, {
      fromElementId: fromId,
      toElementId: toId,
      category,
      labelPtBr,
    });
    if (res.ok) {
      routeFlows = res.flows;
    }
  };

  const mainAnchorId =
    roleElementIds['facility'] ??
    roleElementIds['substation'] ??
    roleElementIds['bess'] ??
    roleElementIds['energy_source'];

  tryConnect(
    roleElementIds['energy_source'],
    roleElementIds['bess'] ?? roleElementIds['substation'] ?? roleElementIds['facility'],
    'electricity',
    'Geração renovável -> armazenamento / distribuição elétrica',
  );
  tryConnect(
    roleElementIds['bess'],
    roleElementIds['substation'] ?? roleElementIds['facility'],
    'electricity',
    'Despacho estabilizado BESS -> carga operacional',
  );
  tryConnect(
    roleElementIds['substation'],
    roleElementIds['facility'] ?? roleElementIds['iot'],
    'electricity',
    'Alimentação elétrica da subestação -> operação',
  );
  tryConnect(
    roleElementIds['tank'],
    roleElementIds['facility'] ?? roleElementIds['treatment'],
    'water_cooling',
    'Transferência controlada de fluido / processo',
  );
  tryConnect(
    roleElementIds['treatment'] ?? mainAnchorId,
    roleElementIds['water'],
    'water_cooling',
    'Fluxo hídrico e drenagem -> bacia / lagoa',
  );
  tryConnect(
    roleElementIds['emission'] ?? mainAnchorId,
    roleElementIds['iot'] ?? roleElementIds['receptor'],
    'gases_plume',
    'Dispersão atmosférica / ruído -> telemetria de controle',
  );
  tryConnect(
    roleElementIds['plume'] ?? roleElementIds['water'] ?? mainAnchorId,
    roleElementIds['well_secondary'] ?? roleElementIds['well_primary'],
    'pfas_metals_runoff',
    'Monitoramento preventivo em poço de controle hidrogeológico',
  );
  tryConnect(
    roleElementIds['well_primary'],
    roleElementIds['well_secondary'] ?? roleElementIds['receptor'],
    'water_cooling',
    'Linha de fluxo subterrâneo monitorada',
  );

  // PLN-66A / DEC-48: Never fabricate synthetic lab observations, fake LO conditions, fake GEE, or fake LCA.
  // Free-text twin generation produces a clean REAL_PROJECT_DRAFT geometry scaffold ready for real field/lab data.
  const observations: readonly AnalyticalObservation[] = Object.freeze([]);
  const conditions: readonly LicenseConditionItem[] = Object.freeze([]);
  const ghgInputs: readonly GhgActivityInput[] = Object.freeze([]);
  const lcaInputs: readonly LcaStageInput[] = Object.freeze([]);

  const snapshot: TwinProjectSnapshot = Object.freeze({
    projectId: caseId,
    title,
    vertical: env.vertical,
    crsEpsg,
    updatedAtIso: nowIso,
    epistemicClass: 'REAL_PROJECT_DRAFT',
    elements: Object.freeze(elements),
    observations,
    conditions,
    ghgInputs,
    lcaInputs,
  });

  const caseRecord = createUserCaseRecord({
    caseId,
    title,
    sectorId: slugifyToken(sectorLabel, 'custom', 28),
    customSectorLabel: sectorLabel,
    tags: sanitizeTags(['gerado-por-texto', sectorLabel, ...matchedCategories]),
    snapshot,
    terrainStyle: env.terrainStyle,
    atmospherePreset: env.atmospherePreset,
    routeFlows,
    nowIso,
  });

  return Object.freeze({
    caseRecord,
    snapshot,
    routeFlows,
    terrainStyle: env.terrainStyle,
    atmospherePreset: env.atmospherePreset,
    detectedKeywords,
    matchedCategories,
    usedGenericFallback,
  });
}

const EXTENDED_ONLY_FORM_MATRICES: ReadonlySet<string> = new Set([
  'surface_water_effluent',
  'ambient_air_emission',
  'noise_vibration_ohs',
  'solid_waste_tailings',
  'sediment_biota',
]);

function defaultUnitForFormMatrix(matrix: ExtendedEnvironmentalMatrix): string {
  if (matrix === 'groundwater') return 'ug/L';
  if (matrix === 'surface_water_effluent') return 'mg/L';
  if (matrix === 'ambient_air_emission') return 'ug/m3';
  if (matrix === 'noise_vibration_ohs') return 'dB(A)';
  return 'mg/kg';
}

function resolveExtendedFormMatrix(
  rawInput: string,
  suggestions: readonly { readonly code: ExtendedEnvironmentalMatrix; readonly label: string }[],
): { readonly matrix: ExtendedEnvironmentalMatrix; readonly isCustomLabel: boolean } {
  const trimmed = rawInput.trim();
  const lower = trimmed.toLowerCase();
  const direct = suggestions.find(
    (m) => m.code.toLowerCase() === lower || m.label.toLowerCase() === lower,
  );
  if (direct !== undefined) return { matrix: direct.code, isCustomLabel: false };
  if (lower.includes('superf') || lower.includes('eflu') || lower.includes('rio') || lower.includes('lago')) {
    return { matrix: 'surface_water_effluent', isCustomLabel: trimmed.length > 0 };
  }
  if (lower.includes('ar') || lower.includes('air') || lower.includes('emiss') || lower.includes('vapor')) {
    return { matrix: 'ambient_air_emission', isCustomLabel: trimmed.length > 0 };
  }
  if (lower.includes('ruid') || lower.includes('ruíd') || lower.includes('noise') || lower.includes('vibra') || lower.includes('sst') || lower.includes('ohs')) {
    return { matrix: 'noise_vibration_ohs', isCustomLabel: trimmed.length > 0 };
  }
  if (lower.includes('residu') || lower.includes('resídu') || lower.includes('rejeit') || lower.includes('lodo') || lower.includes('waste')) {
    return { matrix: 'solid_waste_tailings', isCustomLabel: trimmed.length > 0 };
  }
  if (lower.includes('sedim') || lower.includes('biota') || lower.includes('flora') || lower.includes('fauna')) {
    return { matrix: 'sediment_biota', isCustomLabel: trimmed.length > 0 };
  }
  if (lower.includes('agric')) return { matrix: 'soil_agricultural', isCustomLabel: trimmed.length > 0 };
  if (lower.includes('resid')) return { matrix: 'soil_residential', isCustomLabel: trimmed.length > 0 };
  if (lower.includes('solo') || lower.includes('soil')) return { matrix: 'soil_industrial', isCustomLabel: trimmed.length > 0 };
  return {
    matrix: 'groundwater',
    isCustomLabel: trimmed.length > 0 && lower !== 'groundwater' && !lower.startsWith('groundwater ('),
  };
}

export function submitAnalyticalObservationFromForm(params: {
  readonly snapshot: TwinProjectSnapshot;
  readonly targetElementId: string | undefined;
  readonly sampleConc: string;
  readonly sampleBelowLq: boolean;
  readonly sampleSubstance: string;
  readonly customParamName: string;
  readonly sampleMatrix: string;
  readonly sampleCampaign: string;
  readonly sampleUnit: string;
  readonly customParamUnit: string;
  readonly customParamLimit: string;
  readonly chemicalBasis?: NitrateChemicalBasis;
  readonly landUseSubcategory?: SoilLandUseSubcategory;
  readonly locale?: string;
  readonly matrixSuggestions: readonly { readonly code: ExtendedEnvironmentalMatrix; readonly label: string }[];
  readonly uniqueSubstances: readonly (readonly [string, string])[];
}):
  | { readonly ok: false; readonly message: string }
  | { readonly ok: true; readonly nextSnapshot: TwinProjectSnapshot; readonly message: string; readonly clearCustom: boolean } {
  const isPt = !params.locale || params.locale.trim().toLowerCase() === 'pt-br';
  const targetEl = params.targetElementId;
  const rawConcText = params.sampleConc.trim();
  const startsCensored = /^<\s*(?:LQ|LD|LOQ|DL)?/i.test(rawConcText);
  const effectiveBelowLq = params.sampleBelowLq || startsCensored;
  const cleanedConc = rawConcText.replace(/^<\s*(?:LQ|LD|LOQ|DL)?\s*/i, '').replace(',', '.').trim();
  const numericConc = cleanedConc.length > 0 ? Number(cleanedConc) : NaN;
  if (!targetEl || cleanedConc.length === 0 || !Number.isFinite(numericConc) || numericConc < 0) {
    return {
      ok: false,
      message: isPt
        ? 'Informe um valor numérico válido (>= 0, ex.: 18,5 ou <0,5).'
        : 'Enter a valid numeric value (>= 0, e.g., 18.5 or <0.5).',
    };
  }
  if (effectiveBelowLq && numericConc <= 0) {
    return {
      ok: false,
      message: isPt
        ? 'Para resultados <LQ, informe o limite de quantificação positivo (> 0).'
        : 'For <LOQ non-detects, enter a positive reporting limit (> 0).',
    };
  }
  const rawParameter = params.sampleSubstance === '__custom__' ? params.customParamName.trim() : params.sampleSubstance.trim();
  if (rawParameter.length === 0) {
    return {
      ok: false,
      message: isPt
        ? 'Informe o nome do parâmetro ou substância (ex.: Benzeno, PFAS-GenX, DBO5, Ruído).'
        : 'Enter the analyte or parameter name (e.g., Benzene, Nitrate (as N), TCE, Lead).',
    };
  }
  const resolvedMatrixInfo = resolveExtendedFormMatrix(params.sampleMatrix, params.matrixSuggestions);
  const resolvedExtendedMatrix = resolvedMatrixInfo.matrix;
  const resolvedCampaign = params.sampleCampaign.trim() || 'C1-2026';
  const rawUnitInput = params.sampleSubstance === '__custom__' ? params.customParamUnit : params.sampleUnit;
  const displayUnit = rawUnitInput.trim() || defaultUnitForFormMatrix(resolvedExtendedMatrix);
  const rawLimit = params.customParamLimit.trim().replace(',', '.');
  const parsedLimit = rawLimit.length > 0 ? Number(rawLimit) : undefined;
  const paramLower = rawParameter.toLowerCase();
  const canonicalParam = canonicalizeSubstanceKey(rawParameter);
  const resolvedChemicalBasis: NitrateChemicalBasis | undefined =
    params.chemicalBasis ?? extractImplicitChemicalBasis(rawParameter);
  const matchedNormative = params.uniqueSubstances.find(
    ([k, label]) => k === canonicalParam || k.toLowerCase() === paramLower || label.toLowerCase() === paramLower,
  );
  const canonicalUnitForMatrix: 'ug/L' | 'mg/kg' = resolvedExtendedMatrix === 'groundwater' ? 'ug/L' : 'mg/kg';
  const normalizedDisplayUnit = displayUnit.replace(/[\u00b5\u03bc]/g, 'u');
  const isCompatibleStandardUnit =
    resolveUniversalUnit(displayUnit) !== null &&
    !EXTENDED_ONLY_FORM_MATRICES.has(resolvedExtendedMatrix);
  const isPureCanonical =
    matchedNormative !== undefined &&
    !EXTENDED_ONLY_FORM_MATRICES.has(resolvedExtendedMatrix) &&
    !resolvedMatrixInfo.isCustomLabel &&
    (normalizedDisplayUnit.toLowerCase() === canonicalUnitForMatrix.toLowerCase() ||
      isCompatibleStandardUnit) &&
    (parsedLimit === undefined || !Number.isFinite(parsedLimit) || parsedLimit <= 0);
  if (isPureCanonical) {
    const nextObs: AnalyticalObservation = {
      id: `obs-${Date.now()}`,
      elementId: targetEl,
      campaignCode: resolvedCampaign,
      sampledAtIso: new Date().toISOString(),
      substanceKey: matchedNormative[0],
      matrix: resolvedExtendedMatrix as RegulatoryMatrix,
      concentration: numericConc,
      unit: displayUnit as UniversalUnitSymbol,
      ...(resolvedChemicalBasis !== undefined ? { chemicalBasis: resolvedChemicalBasis } : {}),
      ...(params.landUseSubcategory !== undefined
        ? { landUseSubcategory: params.landUseSubcategory }
        : {}),
      ...(effectiveBelowLq ? { belowDetectionLimit: true } : {}),
      dataOrigin: 'field_measured',
    };
    const nextSnapshot: TwinProjectSnapshot = {
      ...params.snapshot,
      updatedAtIso: new Date().toISOString(),
      observations: [...params.snapshot.observations, nextObs],
    };
    return {
      ok: true,
      nextSnapshot,
      message: isPt
        ? `Amostra de "${matchedNormative[1]}" (${effectiveBelowLq ? '<LQ ' : ''}${numericConc} ${displayUnit} · ${resolvedCampaign}) registrada em ${targetEl}.`
        : `Sample "${matchedNormative[1]}" (${effectiveBelowLq ? '<LOQ ' : ''}${numericConc} ${displayUnit} · ${resolvedCampaign}) recorded at ${targetEl}.`,
      clearCustom: false,
    };
  }
  const result = createOpenParameterObservation(params.snapshot, {
    elementId: targetEl,
    parameterName: rawParameter,
    concentration: numericConc,
    unit: displayUnit,
    matrix: resolvedExtendedMatrix,
    campaignCode: resolvedCampaign,
    ...(parsedLimit !== undefined && Number.isFinite(parsedLimit) && parsedLimit > 0 ? { customLimitValue: parsedLimit } : {}),
    sampledAtIso: new Date().toISOString(),
    belowDetectionLimit: effectiveBelowLq,
  });
  const enrichedObsSnapshot: TwinProjectSnapshot =
    resolvedChemicalBasis !== undefined || params.landUseSubcategory !== undefined
      ? {
          ...result.nextSnapshot,
          observations: result.nextSnapshot.observations.map((o) =>
            o.id === result.observation.id
              ? {
                  ...o,
                  ...(resolvedChemicalBasis !== undefined
                    ? { chemicalBasis: resolvedChemicalBasis }
                    : {}),
                  ...(params.landUseSubcategory !== undefined
                    ? { landUseSubcategory: params.landUseSubcategory }
                    : {}),
                }
              : o,
          ),
        }
      : result.nextSnapshot;
  const finalSnap: TwinProjectSnapshot = resolvedMatrixInfo.isCustomLabel
    ? {
        ...enrichedObsSnapshot,
        elements: enrichedObsSnapshot.elements.map((el) =>
          el.id === targetEl
            ? {
                ...el,
                attributes: {
                  ...el.attributes,
                  [`obsCustomMatrix_${result.observation.id}`]: params.sampleMatrix.trim(),
                  [`obsUnit_${result.observation.id}`]: displayUnit,
                  lastOpenParamCustomMatrix: params.sampleMatrix.trim(),
                },
              }
            : el,
        ),
      }
    : enrichedObsSnapshot;
  const statusText = isPt
    ? result.metadata.customStatus === 'exceeded_custom_limit'
      ? 'acima do limite de referência'
      : result.metadata.customStatus === 'alert_80pct'
        ? 'atenção (>= 80% do limite)'
        : result.metadata.customStatus === 'inconclusive_censored'
          ? 'inconclusivo: o limite analítico supera o limite de referência'
          : result.metadata.customStatus === 'compliant'
            ? 'conforme'
            : 'registrado'
    : result.metadata.customStatus === 'exceeded_custom_limit'
      ? 'above reference limit'
      : result.metadata.customStatus === 'alert_80pct'
        ? 'screening alert (>= 80% of limit)'
        : result.metadata.customStatus === 'inconclusive_censored'
          ? 'inconclusive: reporting limit exceeds reference threshold'
          : result.metadata.customStatus === 'compliant'
            ? 'compliant'
            : 'recorded';
  return {
    ok: true,
    nextSnapshot: finalSnap,
    message: isPt
      ? `Parâmetro "${rawParameter}" (${effectiveBelowLq ? '<LQ ' : ''}${numericConc} ${displayUnit} · ${resolvedCampaign}) gravado em ${targetEl} · ${statusText}.`
      : `Parameter "${rawParameter}" (${effectiveBelowLq ? '<LOQ ' : ''}${numericConc} ${displayUnit} · ${resolvedCampaign}) saved at ${targetEl} · ${statusText}.`,
    clearCustom: params.sampleSubstance === '__custom__',
  };
}
