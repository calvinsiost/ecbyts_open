// AGPL-3.0-only - Clean-room Unified Archetype Registry, Hierarchy Validator,
// Universal Typed In-Out 3D SI Engine (DP-34) & NBR 15495-1 Well Profile SVG Builder.
// Pure deterministic TypeScript: zero node:* imports, zero host globals, zero any,
// deterministic ASCII ordering, zero em/en-dashes, zero emojis, prototype-pollution safe.

import {
  PORT_VALUE_STATES,
  type ElementArchetypeRef,
  type ElementPortDirection,
  type ElementPortMedium,
  type ElementTypedPortSpec,
  type ElementVisualSpec,
  type PortValueState,
  type TwinElement,
  type TwinElementFamily,
} from '../contracts/types.ts';
import {
  ABGE_LITHOLOGY_CATALOG,
  PDPLU_FAMILY_CATALOG,
  resolveAbgeLithology,
  validateWellConstructionProfile,
  type AbgeLithologyType,
  type WellConstructionProfile,
  type WellProfileValidationResult,
  type WellValidationIssue,
} from './spatialCatalogPdplu.ts';
import type { BlueprintArchetypeSpec } from './universalCartridgeRuntime.ts';
import {
  areSiDimensionsEqual,
  resolveUniversalUnit,
} from './universalDimensionalAndCartridgeCore.ts';

// ---------------------------------------------------------------------------
// 0. Pure Deterministic Helpers (ASCII Ordering, Prototype Safety, XML Escape)
// ---------------------------------------------------------------------------

const FORBIDDEN_OBJECT_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

export function compareAsciiDeterministic(a: string, b: string): number {
  const al = a.toLowerCase();
  const bl = b.toLowerCase();
  if (al < bl) return -1;
  if (al > bl) return 1;
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_OBJECT_KEYS.has(key);
}

function roundClean(value: number, decimals = 6): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function escapeXmlStrict(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}

function normalizeUnitSiToken(raw: string): string {
  return raw
    .trim()
    .replace(/\u00B3/g, '3')
    .replace(/\u00B2/g, '2')
    .replace(/\u00B5|\u03BC/g, 'u')
    .replace(/\s+/g, '');
}

function slugTokenAscii(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

// ---------------------------------------------------------------------------
// 1. Unified Archetype Registry (SSOT across TwinElementFamily, CRUD, CAD,
//    PDPL-U, 33 GLB Asset Families, 20 ABGE Lithologies & domain_blueprint)
// ---------------------------------------------------------------------------

export type UniversalArchetypeSource =
  | 'native_core'
  | 'pdplu_catalog'
  | 'glb_asset_33'
  | 'abge_lithology'
  | 'domain_blueprint';

export type UniversalArchetypeDomain =
  | 'monitoring'
  | 'process'
  | 'utilities'
  | 'infrastructure'
  | 'geology'
  | 'environment'
  | 'custom';

export type ElementDefaultPortTemplate = Omit<ElementTypedPortSpec, 'value' | 'state'>;

export interface UniversalArchetypeEntry {
  readonly archetypeId: string;
  readonly cartridgeId: string;
  readonly source: UniversalArchetypeSource;
  readonly labelPtBr: string;
  readonly labelEn: string;
  readonly domain: UniversalArchetypeDomain | (string & {});
  readonly elementKind: string;
  readonly family: TwinElementFamily;
  readonly pdpluCode?: string;
  readonly glbAssetFamily?: string;
  readonly assemblyArchetype: string;
  readonly symbol2dId: string;
  readonly pidSymbolId: string;
  readonly defaultDimensions: {
    readonly width: number;
    readonly depth: number;
    readonly height: number;
  };
  readonly defaultElevationZ: number;
  readonly defaultPorts: readonly ElementDefaultPortTemplate[];
  readonly wellProfileSupported: boolean;
  readonly isContainerDefault: boolean;
  readonly lithologyCode?: AbgeLithologyType;
  readonly colorHex?: string;
  readonly tags: readonly string[];
}

export interface CartridgeArchetypeSource {
  readonly cartridgeId: string;
  readonly domain?: string;
  readonly archetypes: readonly BlueprintArchetypeSpec[];
}

export type ExtraCartridgeArchetypesInput =
  | readonly CartridgeArchetypeSource[]
  | readonly BlueprintArchetypeSpec[];

export interface UniversalArchetypeCollisionRecord {
  readonly incomingArchetypeId: string;
  readonly resolvedArchetypeId: string;
  readonly cartridgeId: string;
  readonly action: 'qualified' | 'skipped_same_cartridge';
}

export interface UniversalArchetypeQuery {
  readonly kind?: string;
  readonly domain?: string;
  readonly family?: TwinElementFamily;
  readonly source?: UniversalArchetypeSource;
  readonly wellProfileSupported?: boolean;
  readonly isContainerDefault?: boolean;
  readonly text?: string;
}

export interface UniversalArchetypeRegistry {
  readonly entries: readonly UniversalArchetypeEntry[];
  readonly byId: ReadonlyMap<string, UniversalArchetypeEntry>;
  readonly collisionLog: readonly UniversalArchetypeCollisionRecord[];
  readonly domains: readonly string[];
  readonly countsBySource: Readonly<Record<UniversalArchetypeSource, number>>;
  query(filter?: UniversalArchetypeQuery): readonly UniversalArchetypeEntry[];
  getById(archetypeId: string): UniversalArchetypeEntry | null;
  resolveForElement(element: TwinElement): UniversalArchetypeEntry | null;
  instantiateDefaultPorts(archetypeId: string): readonly ElementTypedPortSpec[];
}

const VALID_PORT_DIRECTION_SET: ReadonlySet<string> = new Set<string>([
  'in',
  'out',
  'bidirectional',
]);

function sanitizePortTemplateList(
  ports: readonly ElementDefaultPortTemplate[],
): readonly ElementDefaultPortTemplate[] {
  const seen = new Set<string>();
  const clean: ElementDefaultPortTemplate[] = [];
  for (const port of ports) {
    if (!port || typeof port !== 'object') continue;
    const pid = typeof port.portId === 'string' ? port.portId.trim() : '';
    if (pid.length === 0 || isForbiddenKey(pid) || seen.has(pid)) continue;
    if (!VALID_PORT_DIRECTION_SET.has(String(port.direction))) continue;
    seen.add(pid);
    clean.push(freezePortTemplate(port));
  }
  return Object.freeze(clean);
}

function freezePortTemplate(port: ElementDefaultPortTemplate): ElementDefaultPortTemplate {
  const pid = typeof port.portId === 'string' ? port.portId.trim() : '';
  if (pid.length === 0 || isForbiddenKey(pid)) {
    throw new RangeError(`Invalid default portId "${pid}".`);
  }
  if (!VALID_PORT_DIRECTION_SET.has(String(port.direction))) {
    throw new RangeError(`Invalid default port direction "${String(port.direction)}".`);
  }
  return Object.freeze({
    portId: pid,
    label: (typeof port.label === 'string' ? port.label.trim() : '') || pid,
    direction: port.direction,
    medium: port.medium,
    unitSi: normalizeUnitSiToken(port.unitSi) || 'adim',
    ...(port.connectedElementId !== undefined
      ? { connectedElementId: port.connectedElementId }
      : {}),
    ...(port.connectedPortId !== undefined ? { connectedPortId: port.connectedPortId } : {}),
    ...(port.updatedAtUtc !== undefined ? { updatedAtUtc: port.updatedAtUtc } : {}),
    ...(port.sourceRef !== undefined ? { sourceRef: port.sourceRef } : {}),
  });
}

function freezeArchetypeEntry(entry: UniversalArchetypeEntry): UniversalArchetypeEntry {
  return Object.freeze({
    ...entry,
    defaultDimensions: Object.freeze({ ...entry.defaultDimensions }),
    defaultPorts: sanitizePortTemplateList(entry.defaultPorts),
    tags: Object.freeze([...entry.tags].sort(compareAsciiDeterministic)),
  });
}

const DEFAULT_PORTS_MONITORING_WELL: readonly ElementDefaultPortTemplate[] = Object.freeze([
  freezePortTemplate({
    portId: 'gw_in',
    label: 'Fluxo de Água Subterrânea (Entrada)',
    direction: 'in',
    medium: 'water',
    unitSi: 'm3/h',
  }),
  freezePortTemplate({
    portId: 'head_signal_out',
    label: 'Sinal de Nível Piezométrico',
    direction: 'out',
    medium: 'signal',
    unitSi: 'm',
  }),
]);

const DEFAULT_PORTS_TREATMENT_UNIT: readonly ElementDefaultPortTemplate[] = Object.freeze([
  freezePortTemplate({
    portId: 'influent_in',
    label: 'Afluente de Entrada',
    direction: 'in',
    medium: 'water',
    unitSi: 'm3/h',
  }),
  freezePortTemplate({
    portId: 'effluent_out',
    label: 'Efluente Tratado (Saída)',
    direction: 'out',
    medium: 'water',
    unitSi: 'm3/h',
  }),
  freezePortTemplate({
    portId: 'energy_in',
    label: 'Demanda Energética',
    direction: 'in',
    medium: 'energy',
    unitSi: 'kW',
  }),
  freezePortTemplate({
    portId: 'sludge_out',
    label: 'Saída de Resíduo / Lodo',
    direction: 'out',
    medium: 'waste',
    unitSi: 'kg/h',
  }),
]);

const DEFAULT_PORTS_STORAGE_TANK: readonly ElementDefaultPortTemplate[] = Object.freeze([
  freezePortTemplate({
    portId: 'feed_in',
    label: 'Alimentação de Massa',
    direction: 'in',
    medium: 'mass',
    unitSi: 'kg/h',
  }),
  freezePortTemplate({
    portId: 'discharge_out',
    label: 'Descarga de Massa',
    direction: 'out',
    medium: 'mass',
    unitSi: 'kg/h',
  }),
]);

const DEFAULT_PORTS_BUILDING_UTILITY: readonly ElementDefaultPortTemplate[] = Object.freeze([
  freezePortTemplate({
    portId: 'power_in',
    label: 'Alimentação Elétrica',
    direction: 'in',
    medium: 'energy',
    unitSi: 'kW',
  }),
  freezePortTemplate({
    portId: 'water_in',
    label: 'Abastecimento Hídrico',
    direction: 'in',
    medium: 'water',
    unitSi: 'm3/h',
  }),
  freezePortTemplate({
    portId: 'exhaust_out',
    label: 'Exaustão Atmosférica',
    direction: 'out',
    medium: 'air',
    unitSi: 'Nm3/h',
  }),
]);

const DEFAULT_PORTS_EMISSION_STACK: readonly ElementDefaultPortTemplate[] = Object.freeze([
  freezePortTemplate({
    portId: 'flue_gas_in',
    label: 'Gás de Processo (Entrada)',
    direction: 'in',
    medium: 'air',
    unitSi: 'Nm3/h',
  }),
  freezePortTemplate({
    portId: 'stack_out',
    label: 'Emissão Atmosférica (Saída)',
    direction: 'out',
    medium: 'air',
    unitSi: 'Nm3/h',
  }),
]);

const DEFAULT_PORTS_WATER_BODY: readonly ElementDefaultPortTemplate[] = Object.freeze([
  freezePortTemplate({
    portId: 'inflow_in',
    label: 'Aporte Hídrico (Entrada)',
    direction: 'in',
    medium: 'water',
    unitSi: 'm3/h',
  }),
  freezePortTemplate({
    portId: 'outflow_out',
    label: 'Vazão de Saída',
    direction: 'out',
    medium: 'water',
    unitSi: 'm3/h',
  }),
]);

const DEFAULT_PORTS_IOT_SENSOR: readonly ElementDefaultPortTemplate[] = Object.freeze([
  freezePortTemplate({
    portId: 'telemetry_out',
    label: 'Sinal de Telemetria',
    direction: 'out',
    medium: 'signal',
    unitSi: 'adim',
  }),
  freezePortTemplate({
    portId: 'aux_power_in',
    label: 'Alimentação Auxiliar',
    direction: 'in',
    medium: 'energy',
    unitSi: 'kW',
  }),
]);

const DEFAULT_PORTS_LINEAR_CONDUIT: readonly ElementDefaultPortTemplate[] = Object.freeze([
  freezePortTemplate({
    portId: 'conduit_in',
    label: 'Entrada de Duto',
    direction: 'in',
    medium: 'water',
    unitSi: 'm3/h',
  }),
  freezePortTemplate({
    portId: 'conduit_out',
    label: 'Saída de Duto',
    direction: 'out',
    medium: 'water',
    unitSi: 'm3/h',
  }),
]);

const DEFAULT_PORTS_SUBSURFACE: readonly ElementDefaultPortTemplate[] = Object.freeze([
  freezePortTemplate({
    portId: 'subsurface_flux',
    label: 'Fluxo em Meio Poroso',
    direction: 'bidirectional',
    medium: 'water',
    unitSi: 'm3/h',
  }),
]);

const NATIVE_CORE_ARCHETYPES: readonly UniversalArchetypeEntry[] = Object.freeze([
  freezeArchetypeEntry({
    archetypeId: 'core_monitoring_well',
    cartridgeId: 'core.ecbyts.universal',
    source: 'native_core',
    labelPtBr: 'Poco de Monitoramento (NBR 15495-1)',
    labelEn: 'Monitoring Well (NBR 15495-1)',
    domain: 'monitoring',
    elementKind: 'monitoring_well',
    family: 'monitoring_well',
    pdpluCode: 'P-MW',
    glbAssetFamily: 'well',
    assemblyArchetype: 'wellhead_casing',
    symbol2dId: 'sym2d_monitoring_well',
    pidSymbolId: 'pid_well_monitoring',
    defaultDimensions: { width: 1.6, depth: 1.6, height: 10 },
    defaultElevationZ: -10,
    defaultPorts: DEFAULT_PORTS_MONITORING_WELL,
    wellProfileSupported: true,
    isContainerDefault: false,
    colorHex: '#0d8a96',
    tags: ['hydrogeology', 'monitoring', 'nbr15495', 'well'],
  }),
  freezeArchetypeEntry({
    archetypeId: 'core_storage_tank',
    cartridgeId: 'core.ecbyts.universal',
    source: 'native_core',
    labelPtBr: 'Tanque / Reservatorio de Processo',
    labelEn: 'Process Storage Tank',
    domain: 'process',
    elementKind: 'tank',
    family: 'engineered_structure',
    pdpluCode: 'D-AST',
    glbAssetFamily: 'tank',
    assemblyArchetype: 'cylindrical_tank_uasb',
    symbol2dId: 'sym2d_storage_tank',
    pidSymbolId: 'pid_vessel_vertical_tank',
    defaultDimensions: { width: 10, depth: 10, height: 6 },
    defaultElevationZ: 0,
    defaultPorts: DEFAULT_PORTS_STORAGE_TANK,
    wellProfileSupported: false,
    isContainerDefault: true,
    colorHex: '#2e6fb7',
    tags: ['container', 'process', 'storage', 'tank'],
  }),
  freezeArchetypeEntry({
    archetypeId: 'core_treatment_unit',
    cartridgeId: 'core.ecbyts.universal',
    source: 'native_core',
    labelPtBr: 'Unidade de Tratamento / Processo',
    labelEn: 'Treatment / Process Unit',
    domain: 'process',
    elementKind: 'ete_eta',
    family: 'engineered_structure',
    pdpluCode: 'U-RMU',
    glbAssetFamily: 'treatment_system',
    assemblyArchetype: 'circular_clarifier',
    symbol2dId: 'sym2d_treatment_unit',
    pidSymbolId: 'pid_treatment_reactor',
    defaultDimensions: { width: 14, depth: 12, height: 5.5 },
    defaultElevationZ: 0,
    defaultPorts: DEFAULT_PORTS_TREATMENT_UNIT,
    wellProfileSupported: false,
    isContainerDefault: true,
    colorHex: '#24c4c2',
    tags: ['container', 'process', 'treatment', 'water'],
  }),
  freezeArchetypeEntry({
    archetypeId: 'core_industrial_building',
    cartridgeId: 'core.ecbyts.universal',
    source: 'native_core',
    labelPtBr: 'Edificacao / Nave Operacional (Conteiner)',
    labelEn: 'Operational Building / Facility (Container)',
    domain: 'infrastructure',
    elementKind: 'industrial_unit',
    family: 'engineered_structure',
    pdpluCode: 'D-BLD',
    glbAssetFamily: 'building',
    assemblyArchetype: 'datacenter_pumphouse',
    symbol2dId: 'sym2d_building_footprint',
    pidSymbolId: 'pid_facility_enclosure',
    defaultDimensions: { width: 22, depth: 16, height: 8 },
    defaultElevationZ: 0,
    defaultPorts: DEFAULT_PORTS_BUILDING_UTILITY,
    wellProfileSupported: false,
    isContainerDefault: true,
    colorHex: '#5b7a99',
    tags: ['building', 'container', 'infrastructure', 'utilities'],
  }),
  freezeArchetypeEntry({
    archetypeId: 'core_water_body',
    cartridgeId: 'core.ecbyts.universal',
    source: 'native_core',
    labelPtBr: 'Corpo Hidrico / Bacia / Lagoa',
    labelEn: 'Water Body / Basin / Lagoon',
    domain: 'environment',
    elementKind: 'water_body',
    family: 'water_body',
    pdpluCode: 'P2-WB',
    glbAssetFamily: 'lake',
    assemblyArchetype: 'aeration_biofilter_basin',
    symbol2dId: 'sym2d_water_body',
    pidSymbolId: 'pid_open_basin',
    defaultDimensions: { width: 20, depth: 14, height: 3 },
    defaultElevationZ: -1.5,
    defaultPorts: DEFAULT_PORTS_WATER_BODY,
    wellProfileSupported: false,
    isContainerDefault: true,
    colorHex: '#0284c7',
    tags: ['environment', 'hydrology', 'water'],
  }),
  freezeArchetypeEntry({
    archetypeId: 'core_iot_sensor',
    cartridgeId: 'core.ecbyts.universal',
    source: 'native_core',
    labelPtBr: 'Sensor / Estacao Automatica IoT',
    labelEn: 'Automated IoT Sensor Station',
    domain: 'monitoring',
    elementKind: 'iot_sensor',
    family: 'iot_sensor',
    pdpluCode: 'U-IOT',
    glbAssetFamily: 'sensor',
    assemblyArchetype: 'sensor_station',
    symbol2dId: 'sym2d_iot_sensor',
    pidSymbolId: 'pid_transmitter_field',
    defaultDimensions: { width: 2, depth: 2, height: 3.5 },
    defaultElevationZ: 0,
    defaultPorts: DEFAULT_PORTS_IOT_SENSOR,
    wellProfileSupported: false,
    isContainerDefault: false,
    colorHex: '#4ad6a5',
    tags: ['iot', 'monitoring', 'sensor', 'telemetry'],
  }),
  freezeArchetypeEntry({
    archetypeId: 'core_emission_stack',
    cartridgeId: 'core.ecbyts.universal',
    source: 'native_core',
    labelPtBr: 'Fonte Pontual de Emissao / Chamine',
    labelEn: 'Point Emission Source / Stack',
    domain: 'utilities',
    elementKind: 'emission_source',
    family: 'emission_source',
    pdpluCode: 'U-STK',
    glbAssetFamily: 'emission_source',
    assemblyArchetype: 'cylindrical_tank_uasb',
    symbol2dId: 'sym2d_emission_stack',
    pidSymbolId: 'pid_exhaust_stack',
    defaultDimensions: { width: 4.5, depth: 4.5, height: 12 },
    defaultElevationZ: 0,
    defaultPorts: DEFAULT_PORTS_EMISSION_STACK,
    wellProfileSupported: false,
    isContainerDefault: false,
    colorHex: '#c85a5a',
    tags: ['air', 'emissions', 'stack', 'utilities'],
  }),
  freezeArchetypeEntry({
    archetypeId: 'core_sensitive_receptor',
    cartridgeId: 'core.ecbyts.universal',
    source: 'native_core',
    labelPtBr: 'Receptor Sensivel / Area Protegida',
    labelEn: 'Sensitive Receptor / Protected Zone',
    domain: 'environment',
    elementKind: 'sensitive_receptor',
    family: 'sensitive_receptor',
    pdpluCode: 'U-REC',
    glbAssetFamily: 'site_zone',
    assemblyArchetype: 'surface_zone_marker',
    symbol2dId: 'sym2d_sensitive_receptor',
    pidSymbolId: 'pid_boundary_receptor',
    defaultDimensions: { width: 12, depth: 12, height: 5 },
    defaultElevationZ: 0,
    defaultPorts: Object.freeze([]),
    wellProfileSupported: false,
    isContainerDefault: true,
    colorHex: '#8a6fc8',
    tags: ['ecology', 'environment', 'receptor'],
  }),
  freezeArchetypeEntry({
    archetypeId: 'core_contaminant_plume',
    cartridgeId: 'core.ecbyts.universal',
    source: 'native_core',
    labelPtBr: 'Pluma / Volume de Atencao Subsuperficial',
    labelEn: 'Subsurface Plume / Screening Volume',
    domain: 'geology',
    elementKind: 'contaminant_plume',
    family: 'contaminant_plume',
    pdpluCode: 'P2-PLM',
    glbAssetFamily: 'plume',
    assemblyArchetype: 'subsurface_volume',
    symbol2dId: 'sym2d_plume_contour',
    pidSymbolId: 'pid_subsurface_zone',
    defaultDimensions: { width: 18, depth: 12, height: 4 },
    defaultElevationZ: -5,
    defaultPorts: DEFAULT_PORTS_SUBSURFACE,
    wellProfileSupported: false,
    isContainerDefault: false,
    colorHex: '#e8c46a',
    tags: ['geology', 'plume', 'subsurface'],
  }),
  freezeArchetypeEntry({
    archetypeId: 'core_soil_stratum',
    cartridgeId: 'core.ecbyts.universal',
    source: 'native_core',
    labelPtBr: 'Estrato Geologico / Camada de Solo ou Rocha',
    labelEn: 'Geological Soil or Rock Stratum',
    domain: 'geology',
    elementKind: 'soil_stratum',
    family: 'soil_stratum',
    pdpluCode: 'P2-STR',
    glbAssetFamily: 'stratum',
    assemblyArchetype: 'subsurface_volume',
    symbol2dId: 'abge-hatch-soil',
    pidSymbolId: 'pid_stratum_layer',
    defaultDimensions: { width: 50, depth: 50, height: 6 },
    defaultElevationZ: -4,
    defaultPorts: DEFAULT_PORTS_SUBSURFACE,
    wellProfileSupported: false,
    isContainerDefault: false,
    colorHex: '#b58c64',
    tags: ['geology', 'lithology', 'stratum'],
  }),
  freezeArchetypeEntry({
    archetypeId: 'core_utility_conduit',
    cartridgeId: 'core.ecbyts.universal',
    source: 'native_core',
    labelPtBr: 'Tubulacao / Corredor Linear de Utilidades',
    labelEn: 'Linear Utility Pipeline / Corridor',
    domain: 'utilities',
    elementKind: 'infra_linear',
    family: 'engineered_structure',
    pdpluCode: 'L-PIP',
    glbAssetFamily: 'infra_linear',
    assemblyArchetype: 'linear_conduit',
    symbol2dId: 'sym2d_linear_pipe',
    pidSymbolId: 'pid_process_line',
    defaultDimensions: { width: 0.6, depth: 40, height: 0.6 },
    defaultElevationZ: -1,
    defaultPorts: DEFAULT_PORTS_LINEAR_CONDUIT,
    wellProfileSupported: false,
    isContainerDefault: false,
    colorHex: '#5ac8c8',
    tags: ['infrastructure', 'linear', 'pipeline', 'utilities'],
  }),
]);

// Pure data mirror of the 33 canonical GLB asset families (zero Three.js import).
interface Glb33MirrorSpec {
  readonly glbFamily: string;
  readonly labelPtBr: string;
  readonly labelEn: string;
  readonly domain: UniversalArchetypeDomain;
  readonly family: TwinElementFamily;
  readonly assemblyArchetype: string;
  readonly isContainerDefault: boolean;
  readonly wellProfileSupported: boolean;
  readonly defaultPorts: readonly ElementDefaultPortTemplate[];
}

const GLB_ASSET_FAMILY_33_MIRROR: readonly Glb33MirrorSpec[] = Object.freeze([
  {
    glbFamily: 'equipment',
    labelPtBr: 'Equipamento Industrial Modular',
    labelEn: 'Modular Industrial Equipment',
    domain: 'process',
    family: 'engineered_structure',
    assemblyArchetype: 'industrial_equipment',
    isContainerDefault: false,
    wellProfileSupported: false,
    defaultPorts: DEFAULT_PORTS_BUILDING_UTILITY,
  },
  {
    glbFamily: 'vehicle',
    labelPtBr: 'Veiculo / Equipamento Movel',
    labelEn: 'Vehicle / Mobile Equipment',
    domain: 'infrastructure',
    family: 'engineered_structure',
    assemblyArchetype: 'haul_truck_vehicle',
    isContainerDefault: false,
    wellProfileSupported: false,
    defaultPorts: Object.freeze([]),
  },
  {
    glbFamily: 'habitat',
    labelPtBr: 'Fragmento de Vegetacao / Habitat',
    labelEn: 'Vegetation / Habitat Patch',
    domain: 'environment',
    family: 'sensitive_receptor',
    assemblyArchetype: 'urban_forest_cluster',
    isContainerDefault: true,
    wellProfileSupported: false,
    defaultPorts: Object.freeze([]),
  },
  {
    glbFamily: 'plume',
    labelPtBr: 'Envelope Volumetrica de Pluma',
    labelEn: 'Plume Volumetric Envelope',
    domain: 'geology',
    family: 'contaminant_plume',
    assemblyArchetype: 'subsurface_volume',
    isContainerDefault: false,
    wellProfileSupported: false,
    defaultPorts: DEFAULT_PORTS_SUBSURFACE,
  },
  {
    glbFamily: 'atmosphere',
    labelPtBr: 'Envelope de Dispersao Atmosferica',
    labelEn: 'Atmospheric Dispersion Envelope',
    domain: 'environment',
    family: 'emission_source',
    assemblyArchetype: 'subsurface_volume',
    isContainerDefault: false,
    wellProfileSupported: false,
    defaultPorts: DEFAULT_PORTS_EMISSION_STACK,
  },
  {
    glbFamily: 'dam',
    labelPtBr: 'Barragem / Talude Geotecnico',
    labelEn: 'Dam / Geotechnical Embankment',
    domain: 'infrastructure',
    family: 'soil_stratum',
    assemblyArchetype: 'geotech_embankment',
    isContainerDefault: true,
    wellProfileSupported: false,
    defaultPorts: DEFAULT_PORTS_SUBSURFACE,
  },
  {
    glbFamily: 'blueprint',
    labelPtBr: 'Prancha Base CAD / Planta',
    labelEn: 'CAD Blueprint Base Plate',
    domain: 'infrastructure',
    family: 'engineered_structure',
    assemblyArchetype: 'surface_zone_marker',
    isContainerDefault: true,
    wellProfileSupported: false,
    defaultPorts: Object.freeze([]),
  },
  {
    glbFamily: 'boundary',
    labelPtBr: 'Perimetro / Limite de Propriedade',
    labelEn: 'Site Perimeter Boundary',
    domain: 'infrastructure',
    family: 'engineered_structure',
    assemblyArchetype: 'linear_conduit',
    isContainerDefault: true,
    wellProfileSupported: false,
    defaultPorts: Object.freeze([]),
  },
  {
    glbFamily: 'building',
    labelPtBr: 'Edificacao / Casa de Bombas',
    labelEn: 'Building / Pump House',
    domain: 'infrastructure',
    family: 'engineered_structure',
    assemblyArchetype: 'datacenter_pumphouse',
    isContainerDefault: true,
    wellProfileSupported: false,
    defaultPorts: DEFAULT_PORTS_BUILDING_UTILITY,
  },
  {
    glbFamily: 'emission_source',
    labelPtBr: 'Chamine / Lavador de Gases',
    labelEn: 'Flue Scrubber Stack',
    domain: 'utilities',
    family: 'emission_source',
    assemblyArchetype: 'cylindrical_tank_uasb',
    isContainerDefault: false,
    wellProfileSupported: false,
    defaultPorts: DEFAULT_PORTS_EMISSION_STACK,
  },
  {
    glbFamily: 'tank',
    labelPtBr: 'Tanque Cilindrico / Reator',
    labelEn: 'Cylindrical Tank / Reactor',
    domain: 'process',
    family: 'engineered_structure',
    assemblyArchetype: 'cylindrical_tank_uasb',
    isContainerDefault: true,
    wellProfileSupported: false,
    defaultPorts: DEFAULT_PORTS_STORAGE_TANK,
  },
  {
    glbFamily: 'effluent_point',
    labelPtBr: 'Ponto de Lancamento de Efluente',
    labelEn: 'Effluent Outfall Headwall',
    domain: 'utilities',
    family: 'water_body',
    assemblyArchetype: 'aeration_biofilter_basin',
    isContainerDefault: false,
    wellProfileSupported: false,
    defaultPorts: DEFAULT_PORTS_WATER_BODY,
  },
  {
    glbFamily: 'sensor',
    labelPtBr: 'Mastro de Telemetria / Sensor',
    labelEn: 'Telemetry Sensor Mast',
    domain: 'monitoring',
    family: 'iot_sensor',
    assemblyArchetype: 'sensor_station',
    isContainerDefault: false,
    wellProfileSupported: false,
    defaultPorts: DEFAULT_PORTS_IOT_SENSOR,
  },
  {
    glbFamily: 'fault',
    labelPtBr: 'Plano de Falha Geologica',
    labelEn: 'Geological Fault Plane',
    domain: 'geology',
    family: 'soil_stratum',
    assemblyArchetype: 'subsurface_volume',
    isContainerDefault: false,
    wellProfileSupported: false,
    defaultPorts: DEFAULT_PORTS_SUBSURFACE,
  },
  {
    glbFamily: 'generic',
    labelPtBr: 'Ativo de Engenharia Generico',
    labelEn: 'Generic Engineering Asset',
    domain: 'custom',
    family: 'engineered_structure',
    assemblyArchetype: 'industrial_equipment',
    isContainerDefault: false,
    wellProfileSupported: false,
    defaultPorts: Object.freeze([]),
  },
  {
    glbFamily: 'pit',
    labelPtBr: 'Cava / Escavacao a Ceu Aberto',
    labelEn: 'Excavation / Open Pit',
    domain: 'geology',
    family: 'soil_stratum',
    assemblyArchetype: 'geotech_embankment',
    isContainerDefault: true,
    wellProfileSupported: false,
    defaultPorts: DEFAULT_PORTS_SUBSURFACE,
  },
  {
    glbFamily: 'incident',
    labelPtBr: 'Marcador de Ocorrencia Operacional',
    labelEn: 'Operational Incident Beacon',
    domain: 'monitoring',
    family: 'iot_sensor',
    assemblyArchetype: 'sensor_station',
    isContainerDefault: false,
    wellProfileSupported: false,
    defaultPorts: Object.freeze([]),
  },
  {
    glbFamily: 'individual',
    labelPtBr: 'Posto de Trabalho / Operador',
    labelEn: 'Workstation / Field Operator',
    domain: 'environment',
    family: 'sensitive_receptor',
    assemblyArchetype: 'surface_zone_marker',
    isContainerDefault: false,
    wellProfileSupported: false,
    defaultPorts: Object.freeze([]),
  },
  {
    glbFamily: 'intangible',
    labelPtBr: 'Volume de Faixa Regulatoria',
    labelEn: 'Regulatory Buffer Volume',
    domain: 'environment',
    family: 'sensitive_receptor',
    assemblyArchetype: 'surface_zone_marker',
    isContainerDefault: true,
    wellProfileSupported: false,
    defaultPorts: Object.freeze([]),
  },
  {
    glbFamily: 'marker',
    labelPtBr: 'Marco Geodesico de Controle',
    labelEn: 'Geodetic Control Marker',
    domain: 'monitoring',
    family: 'iot_sensor',
    assemblyArchetype: 'surface_zone_marker',
    isContainerDefault: false,
    wellProfileSupported: false,
    defaultPorts: Object.freeze([]),
  },
  {
    glbFamily: 'site_area',
    labelPtBr: 'Area Operacional (Conteiner)',
    labelEn: 'Site Operational Area (Container)',
    domain: 'infrastructure',
    family: 'sensitive_receptor',
    assemblyArchetype: 'surface_zone_marker',
    isContainerDefault: true,
    wellProfileSupported: false,
    defaultPorts: Object.freeze([]),
  },
  {
    glbFamily: 'area',
    labelPtBr: 'Setor de Monitoramento (Conteiner)',
    labelEn: 'Monitoring Sector Area (Container)',
    domain: 'monitoring',
    family: 'sensitive_receptor',
    assemblyArchetype: 'surface_zone_marker',
    isContainerDefault: true,
    wellProfileSupported: false,
    defaultPorts: Object.freeze([]),
  },
  {
    glbFamily: 'lake',
    labelPtBr: 'Lagoa / Reservatorio Hidrico',
    labelEn: 'Retention Lake / Basin',
    domain: 'environment',
    family: 'water_body',
    assemblyArchetype: 'aeration_biofilter_basin',
    isContainerDefault: true,
    wellProfileSupported: false,
    defaultPorts: DEFAULT_PORTS_WATER_BODY,
  },
  {
    glbFamily: 'spring',
    labelPtBr: 'Nascente / Surgencia Natural',
    labelEn: 'Natural Water Spring',
    domain: 'environment',
    family: 'water_body',
    assemblyArchetype: 'aeration_biofilter_basin',
    isContainerDefault: false,
    wellProfileSupported: false,
    defaultPorts: DEFAULT_PORTS_WATER_BODY,
  },
  {
    glbFamily: 'treatment_system',
    labelPtBr: 'Sistema de Tratamento / Clarificador',
    labelEn: 'Treatment System / Clarifier',
    domain: 'process',
    family: 'engineered_structure',
    assemblyArchetype: 'circular_clarifier',
    isContainerDefault: true,
    wellProfileSupported: false,
    defaultPorts: DEFAULT_PORTS_TREATMENT_UNIT,
  },
  {
    glbFamily: 'waste_stream',
    labelPtBr: 'Baia de Residuos / Fluxo Solido',
    labelEn: 'Waste Containment Bay',
    domain: 'utilities',
    family: 'water_body',
    assemblyArchetype: 'aeration_biofilter_basin',
    isContainerDefault: true,
    wellProfileSupported: false,
    defaultPorts: Object.freeze([
      freezePortTemplate({
        portId: 'waste_in',
        label: 'Recebimento de Residuos',
        direction: 'in',
        medium: 'waste',
        unitSi: 'kg/h',
      }),
      freezePortTemplate({
        portId: 'waste_out',
        label: 'Expedicao de Residuos',
        direction: 'out',
        medium: 'waste',
        unitSi: 'kg/h',
      }),
    ]),
  },
  {
    glbFamily: 'infra_linear',
    labelPtBr: 'Corredor de Tubulacoes e Utilidades',
    labelEn: 'Pipeline & Utility Corridor',
    domain: 'utilities',
    family: 'engineered_structure',
    assemblyArchetype: 'linear_conduit',
    isContainerDefault: false,
    wellProfileSupported: false,
    defaultPorts: DEFAULT_PORTS_LINEAR_CONDUIT,
  },
  {
    glbFamily: 'well',
    labelPtBr: 'Poco Tubular / Cabeca de Poco',
    labelEn: 'Wellhead Casing Assembly',
    domain: 'monitoring',
    family: 'monitoring_well',
    assemblyArchetype: 'wellhead_casing',
    isContainerDefault: false,
    wellProfileSupported: true,
    defaultPorts: DEFAULT_PORTS_MONITORING_WELL,
  },
  {
    glbFamily: 'site_project',
    labelPtBr: 'Unidade / Empreendimento Raiz (Conteiner)',
    labelEn: 'Project Campus Anchor (Container)',
    domain: 'infrastructure',
    family: 'engineered_structure',
    assemblyArchetype: 'datacenter_pumphouse',
    isContainerDefault: true,
    wellProfileSupported: false,
    defaultPorts: DEFAULT_PORTS_BUILDING_UTILITY,
  },
  {
    glbFamily: 'river',
    labelPtBr: 'Trecho Fluvial / Canal',
    labelEn: 'Fluvial Channel Reach',
    domain: 'environment',
    family: 'water_body',
    assemblyArchetype: 'aeration_biofilter_basin',
    isContainerDefault: false,
    wellProfileSupported: false,
    defaultPorts: DEFAULT_PORTS_WATER_BODY,
  },
  {
    glbFamily: 'sample',
    labelPtBr: 'Ponto de Amostragem em Campo',
    labelEn: 'Field Sampling Station',
    domain: 'monitoring',
    family: 'iot_sensor',
    assemblyArchetype: 'sensor_station',
    isContainerDefault: false,
    wellProfileSupported: false,
    defaultPorts: DEFAULT_PORTS_IOT_SENSOR,
  },
  {
    glbFamily: 'stratum',
    labelPtBr: 'Bloco de Estrato Litologico',
    labelEn: 'Lithologic Stratum Block',
    domain: 'geology',
    family: 'soil_stratum',
    assemblyArchetype: 'subsurface_volume',
    isContainerDefault: false,
    wellProfileSupported: false,
    defaultPorts: DEFAULT_PORTS_SUBSURFACE,
  },
  {
    glbFamily: 'site_zone',
    labelPtBr: 'Zona de Zoneamento / Setor (Conteiner)',
    labelEn: 'Zoning Compliance Sector (Container)',
    domain: 'infrastructure',
    family: 'sensitive_receptor',
    assemblyArchetype: 'surface_zone_marker',
    isContainerDefault: true,
    wellProfileSupported: false,
    defaultPorts: Object.freeze([]),
  },
]);

function inferAssemblyForFamily(family: TwinElementFamily): {
  readonly assemblyArchetype: string;
  readonly symbol2dId: string;
  readonly pidSymbolId: string;
  readonly domain: UniversalArchetypeDomain;
  readonly defaultPorts: readonly ElementDefaultPortTemplate[];
} {
  switch (family) {
    case 'monitoring_well':
      return {
        assemblyArchetype: 'wellhead_casing',
        symbol2dId: 'sym2d_monitoring_well',
        pidSymbolId: 'pid_well_monitoring',
        domain: 'monitoring',
        defaultPorts: DEFAULT_PORTS_MONITORING_WELL,
      };
    case 'soil_stratum':
      return {
        assemblyArchetype: 'subsurface_volume',
        symbol2dId: 'abge-hatch-soil',
        pidSymbolId: 'pid_stratum_layer',
        domain: 'geology',
        defaultPorts: DEFAULT_PORTS_SUBSURFACE,
      };
    case 'contaminant_plume':
      return {
        assemblyArchetype: 'subsurface_volume',
        symbol2dId: 'sym2d_plume_contour',
        pidSymbolId: 'pid_subsurface_zone',
        domain: 'geology',
        defaultPorts: DEFAULT_PORTS_SUBSURFACE,
      };
    case 'emission_source':
      return {
        assemblyArchetype: 'cylindrical_tank_uasb',
        symbol2dId: 'sym2d_emission_stack',
        pidSymbolId: 'pid_exhaust_stack',
        domain: 'utilities',
        defaultPorts: DEFAULT_PORTS_EMISSION_STACK,
      };
    case 'iot_sensor':
      return {
        assemblyArchetype: 'sensor_station',
        symbol2dId: 'sym2d_iot_sensor',
        pidSymbolId: 'pid_transmitter_field',
        domain: 'monitoring',
        defaultPorts: DEFAULT_PORTS_IOT_SENSOR,
      };
    case 'sensitive_receptor':
      return {
        assemblyArchetype: 'surface_zone_marker',
        symbol2dId: 'sym2d_sensitive_receptor',
        pidSymbolId: 'pid_boundary_receptor',
        domain: 'environment',
        defaultPorts: Object.freeze([]),
      };
    case 'water_body':
      return {
        assemblyArchetype: 'aeration_biofilter_basin',
        symbol2dId: 'sym2d_water_body',
        pidSymbolId: 'pid_open_basin',
        domain: 'environment',
        defaultPorts: DEFAULT_PORTS_WATER_BODY,
      };
    case 'engineered_structure':
    default:
      return {
        assemblyArchetype: 'industrial_equipment',
        symbol2dId: 'sym2d_engineered_unit',
        pidSymbolId: 'pid_process_unit',
        domain: 'process',
        defaultPorts: DEFAULT_PORTS_BUILDING_UTILITY,
      };
  }
}

function buildPdpluArchetypeEntries(): readonly UniversalArchetypeEntry[] {
  return PDPLU_FAMILY_CATALOG.map((spec) => {
    const inferred = inferAssemblyForFamily(spec.twinElementFamily);
    const isWellProfile = spec.macroGroup === 'P';
    const isContainer =
      spec.macroGroup === 'D' || spec.code === 'U-RMU' || spec.code === 'P2-WB';
    const codeSlug = slugTokenAscii(spec.code);
    const domain: UniversalArchetypeDomain =
      spec.macroGroup === 'P'
        ? 'monitoring'
        : spec.macroGroup === 'D'
          ? 'process'
          : spec.macroGroup === 'P2'
            ? 'geology'
            : spec.macroGroup === 'L'
              ? 'infrastructure'
              : spec.code === 'U-STK' || spec.code === 'U-RMU'
                ? 'utilities'
                : 'monitoring';
    const ports =
      spec.code === 'P-EX'
        ? Object.freeze([
            freezePortTemplate({
              portId: 'pumping_io',
              label: 'Vazao de Extracao / Injecao',
              direction: 'bidirectional',
              medium: 'water',
              unitSi: 'm3/h',
            }),
            freezePortTemplate({
              portId: 'pump_power_in',
              label: 'Potencia de Bombeamento',
              direction: 'in',
              medium: 'energy',
              unitSi: 'kW',
            }),
          ])
        : spec.code === 'L-PIP' || spec.code === 'L-DRN'
          ? DEFAULT_PORTS_LINEAR_CONDUIT
          : spec.code === 'D-UST' || spec.code === 'D-AST'
            ? DEFAULT_PORTS_STORAGE_TANK
            : spec.code === 'U-RMU'
              ? DEFAULT_PORTS_TREATMENT_UNIT
              : inferred.defaultPorts;

    return freezeArchetypeEntry({
      archetypeId: `pdplu_${codeSlug}`,
      cartridgeId: 'core.ecbyts.pdplu',
      source: 'pdplu_catalog',
      labelPtBr: `${spec.code} - ${spec.labelPt}`,
      labelEn: `${spec.code} - ${spec.labelEn}`,
      domain,
      elementKind: spec.code,
      family: spec.twinElementFamily,
      pdpluCode: spec.code,
      assemblyArchetype:
        spec.code === 'L-PIP' || spec.code === 'L-DRN' || spec.code === 'L-PRB'
          ? 'linear_conduit'
          : spec.code === 'D-UST' || spec.code === 'D-AST'
            ? 'cylindrical_tank_uasb'
            : spec.code === 'D-BLD'
              ? 'datacenter_pumphouse'
              : spec.code === 'U-RMU'
                ? 'circular_clarifier'
                : inferred.assemblyArchetype,
      symbol2dId: `sym2d_pdplu_${codeSlug}`,
      pidSymbolId: `pid_pdplu_${codeSlug}`,
      defaultDimensions: {
        width: spec.defaultDimensionsM.widthM,
        depth: spec.defaultDimensionsM.depthM,
        height: spec.defaultDimensionsM.heightM,
      },
      defaultElevationZ: spec.macroGroup === 'P' || spec.macroGroup === 'P2' ? -spec.defaultDimensionsM.heightM / 2 : 0,
      defaultPorts: ports,
      wellProfileSupported: isWellProfile,
      isContainerDefault: isContainer,
      tags: ['pdplu', spec.macroGroup.toLowerCase(), codeSlug, spec.twinElementFamily],
    });
  });
}

function buildGlb33ArchetypeEntries(): readonly UniversalArchetypeEntry[] {
  return GLB_ASSET_FAMILY_33_MIRROR.map((spec) =>
    freezeArchetypeEntry({
      archetypeId: `glb_${spec.glbFamily}`,
      cartridgeId: 'core.ecbyts.glb33',
      source: 'glb_asset_33',
      labelPtBr: spec.labelPtBr,
      labelEn: spec.labelEn,
      domain: spec.domain,
      elementKind: spec.glbFamily,
      family: spec.family,
      glbAssetFamily: spec.glbFamily,
      assemblyArchetype: spec.assemblyArchetype,
      symbol2dId: `sym2d_glb_${spec.glbFamily}`,
      pidSymbolId: `pid_glb_${spec.glbFamily}`,
      defaultDimensions:
        spec.wellProfileSupported
          ? { width: 1.6, depth: 1.6, height: 10 }
          : spec.family === 'soil_stratum'
            ? { width: 40, depth: 40, height: 6 }
            : { width: 10, depth: 10, height: 5 },
      defaultElevationZ: spec.wellProfileSupported ? -10 : spec.family === 'soil_stratum' ? -3 : 0,
      defaultPorts: spec.defaultPorts,
      wellProfileSupported: spec.wellProfileSupported,
      isContainerDefault: spec.isContainerDefault,
      tags: ['glb33', spec.glbFamily, spec.assemblyArchetype, spec.family],
    }),
  );
}

function buildAbgeLithologyArchetypeEntries(): readonly UniversalArchetypeEntry[] {
  return ABGE_LITHOLOGY_CATALOG.map((lith) =>
    freezeArchetypeEntry({
      archetypeId: `abge_lithology_${lith.code}`,
      cartridgeId: 'core.ecbyts.abge20',
      source: 'abge_lithology',
      labelPtBr: `Litologia ABGE: ${lith.labelPtBr} (${lith.abgeSymbolCode})`,
      labelEn: `ABGE Lithology: ${lith.labelEn} (${lith.abgeSymbolCode})`,
      domain: 'geology',
      elementKind: `lithology_${lith.code}`,
      family: 'soil_stratum',
      glbAssetFamily: 'stratum',
      assemblyArchetype: 'subsurface_volume',
      symbol2dId: lith.hatchPatternId,
      pidSymbolId: `pid_lithology_${lith.code}`,
      defaultDimensions: { width: 50, depth: 50, height: 4 },
      defaultElevationZ: -4,
      defaultPorts: DEFAULT_PORTS_SUBSURFACE,
      wellProfileSupported: false,
      isContainerDefault: false,
      lithologyCode: lith.code,
      colorHex: lith.colorHex,
      tags: ['abge', 'geology', 'lithology', lith.category, lith.code, lith.abgeSymbolCode.toLowerCase()],
    }),
  );
}

function isCartridgeArchetypeSource(
  item: CartridgeArchetypeSource | BlueprintArchetypeSpec,
): item is CartridgeArchetypeSource {
  return (
    typeof item === 'object' &&
    item !== null &&
    Object.hasOwn(item, 'archetypes') &&
    Array.isArray((item as CartridgeArchetypeSource).archetypes)
  );
}

function normalizeExtraArchetypeSources(
  extraCartridgeArchetypes?: ExtraCartridgeArchetypesInput,
): readonly CartridgeArchetypeSource[] {
  if (!extraCartridgeArchetypes || extraCartridgeArchetypes.length === 0) {
    return Object.freeze([]);
  }
  const sources: CartridgeArchetypeSource[] = [];
  const looseSpecs: BlueprintArchetypeSpec[] = [];

  for (const item of extraCartridgeArchetypes) {
    if (!item || typeof item !== 'object') continue;
    if (isCartridgeArchetypeSource(item)) {
      sources.push(item);
    } else {
      looseSpecs.push(item);
    }
  }

  if (looseSpecs.length > 0) {
    sources.push({
      cartridgeId: 'cartridge.custom.blueprint',
      domain: 'custom',
      archetypes: looseSpecs,
    });
  }

  return sources;
}

export function buildUniversalArchetypeRegistry(
  extraCartridgeArchetypes?: ExtraCartridgeArchetypesInput,
): UniversalArchetypeRegistry {
  const byId = new Map<string, UniversalArchetypeEntry>();
  const collisionLog: UniversalArchetypeCollisionRecord[] = [];

  const registerEntry = (candidate: UniversalArchetypeEntry): void => {
    const rawId = candidate.archetypeId.trim();
    if (rawId.length === 0 || isForbiddenKey(rawId)) {
      return;
    }

    const existing = byId.get(rawId);
    if (existing === undefined) {
      byId.set(rawId, freezeArchetypeEntry({ ...candidate, archetypeId: rawId }));
      return;
    }

    if (existing.cartridgeId === candidate.cartridgeId) {
      collisionLog.push(
        Object.freeze({
          incomingArchetypeId: rawId,
          resolvedArchetypeId: rawId,
          cartridgeId: candidate.cartridgeId,
          action: 'skipped_same_cartridge',
        }),
      );
      return;
    }

    const prefix = slugTokenAscii(candidate.cartridgeId) || 'ext';
    let resolvedId = `${prefix}__${rawId}`;
    let seq = 2;
    while (byId.has(resolvedId)) {
      resolvedId = `${prefix}__${rawId}_${seq}`;
      seq += 1;
    }

    byId.set(resolvedId, freezeArchetypeEntry({ ...candidate, archetypeId: resolvedId }));
    collisionLog.push(
      Object.freeze({
        incomingArchetypeId: rawId,
        resolvedArchetypeId: resolvedId,
        cartridgeId: candidate.cartridgeId,
        action: 'qualified',
      }),
    );
  };

  for (const nativeEntry of NATIVE_CORE_ARCHETYPES) {
    registerEntry(nativeEntry);
  }
  for (const pdpluEntry of buildPdpluArchetypeEntries()) {
    registerEntry(pdpluEntry);
  }
  for (const glbEntry of buildGlb33ArchetypeEntries()) {
    registerEntry(glbEntry);
  }
  for (const lithEntry of buildAbgeLithologyArchetypeEntries()) {
    registerEntry(lithEntry);
  }

  const extraSources = normalizeExtraArchetypeSources(extraCartridgeArchetypes);
  for (const src of extraSources) {
    const cartridgeId = src.cartridgeId.trim() || 'cartridge.custom.blueprint';
    for (const bp of src.archetypes) {
      if (!bp || typeof bp !== 'object') continue;
      const rawArchId = typeof bp.archetypeId === 'string' ? bp.archetypeId.trim() : '';
      if (rawArchId.length === 0 || isForbiddenKey(rawArchId)) continue;
      const inferred = inferAssemblyForFamily(bp.family);
      const attrAssembly =
        bp.defaultAttributes && typeof bp.defaultAttributes['assemblyKind'] === 'string'
          ? bp.defaultAttributes['assemblyKind'].trim()
          : '';
      const dims = bp.defaultDimensions;
      const width =
        dims && Number.isFinite(dims.width) && dims.width > 0 ? dims.width : 10;
      const depth =
        dims && Number.isFinite(dims.depth) && dims.depth > 0 ? dims.depth : 10;
      const height =
        dims && Number.isFinite(dims.height) && dims.height > 0 ? dims.height : 5;
      const labelClean = bp.label.trim() || rawArchId;
      const domainClean = src.domain?.trim() || inferred.domain;

      registerEntry({
        archetypeId: rawArchId,
        cartridgeId,
        source: 'domain_blueprint',
        labelPtBr: labelClean,
        labelEn: labelClean,
        domain: domainClean,
        elementKind: rawArchId,
        family: bp.family,
        assemblyArchetype: attrAssembly || inferred.assemblyArchetype,
        symbol2dId: bp.symbology2d?.trim() || inferred.symbol2dId,
        pidSymbolId: bp.pidSymbol?.trim() || inferred.pidSymbolId,
        defaultDimensions: { width, depth, height },
        defaultElevationZ:
          bp.family === 'monitoring_well' || bp.family === 'soil_stratum' ? -height / 2 : 0,
        defaultPorts:
          bp.defaultPorts && bp.defaultPorts.length > 0
            ? bp.defaultPorts
            : inferred.defaultPorts,
        wellProfileSupported:
          bp.wellProfileSupported ?? bp.family === 'monitoring_well',
        isContainerDefault: bp.isContainerDefault ?? false,
        tags: ['domain_blueprint', cartridgeId, bp.family, domainClean],
      });
    }
  }

  const sortedEntries = Object.freeze(
    [...byId.values()].sort((a, b) => compareAsciiDeterministic(a.archetypeId, b.archetypeId)),
  );

  const countsBySource: Record<UniversalArchetypeSource, number> = {
    native_core: 0,
    pdplu_catalog: 0,
    glb_asset_33: 0,
    abge_lithology: 0,
    domain_blueprint: 0,
  };
  const domainSet = new Set<string>();
  for (const entry of sortedEntries) {
    countsBySource[entry.source] += 1;
    domainSet.add(entry.domain);
  }

  const domains = Object.freeze([...domainSet].sort(compareAsciiDeterministic));
  const frozenCounts = Object.freeze(countsBySource);
  const frozenCollisions = Object.freeze(collisionLog);

  const getById = (archetypeId: string): UniversalArchetypeEntry | null => {
    const trimmed = archetypeId.trim();
    if (trimmed.length === 0 || isForbiddenKey(trimmed)) return null;
    return byId.get(trimmed) ?? null;
  };

  const query = (filter?: UniversalArchetypeQuery): readonly UniversalArchetypeEntry[] => {
    if (!filter) return sortedEntries;
    const kindQ = filter.kind?.trim().toLowerCase() ?? '';
    const domainQ = filter.domain?.trim().toLowerCase() ?? '';
    const textQ = filter.text?.trim().toLowerCase() ?? '';

    return Object.freeze(
      sortedEntries.filter((entry) => {
        if (filter.family !== undefined && entry.family !== filter.family) return false;
        if (filter.source !== undefined && entry.source !== filter.source) return false;
        if (
          filter.wellProfileSupported !== undefined &&
          entry.wellProfileSupported !== filter.wellProfileSupported
        ) {
          return false;
        }
        if (
          filter.isContainerDefault !== undefined &&
          entry.isContainerDefault !== filter.isContainerDefault
        ) {
          return false;
        }
        if (kindQ.length > 0) {
          const kindMatch =
            entry.elementKind.toLowerCase() === kindQ ||
            entry.archetypeId.toLowerCase() === kindQ ||
            (entry.pdpluCode?.toLowerCase() === kindQ) ||
            (entry.glbAssetFamily?.toLowerCase() === kindQ);
          if (!kindMatch) return false;
        }
        if (domainQ.length > 0 && entry.domain.toLowerCase() !== domainQ) {
          return false;
        }
        if (textQ.length > 0) {
          const haystack = [
            entry.archetypeId,
            entry.labelPtBr,
            entry.labelEn,
            entry.elementKind,
            entry.family,
            entry.domain,
            entry.assemblyArchetype,
            entry.pdpluCode ?? '',
            entry.glbAssetFamily ?? '',
            entry.lithologyCode ?? '',
            ...entry.tags,
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(textQ)) return false;
        }
        return true;
      }),
    );
  };

  const resolveForElement = (element: TwinElement): UniversalArchetypeEntry | null => {
    if (element.archetypeRef?.archetypeId) {
      const refId = element.archetypeRef.archetypeId.trim();
      const refCartridge =
        typeof element.archetypeRef.cartridgeId === 'string'
          ? element.archetypeRef.cartridgeId.trim()
          : '';
      const direct = getById(refId);
      if (refCartridge.length > 0) {
        if (direct !== null && direct.cartridgeId === refCartridge) {
          return direct;
        }
        const qualified = getById(`${slugTokenAscii(refCartridge)}__${refId}`);
        if (qualified !== null) return qualified;
        const byCartridgeAndKind = sortedEntries.find(
          (e) => e.cartridgeId === refCartridge && e.elementKind === refId,
        );
        if (byCartridgeAndKind) return byCartridgeAndKind;
        if (direct !== null) return direct;
      } else if (direct !== null) {
        return direct;
      }
    }
    const pdpluAttr =
      typeof element.attributes['pdpluCode'] === 'string'
        ? `pdplu_${slugTokenAscii(element.attributes['pdpluCode'])}`
        : '';
    if (pdpluAttr.length > 0) {
      const byPdplu = getById(pdpluAttr);
      if (byPdplu !== null) return byPdplu;
    }
    const glbAttr =
      typeof element.attributes['assetFamily'] === 'string'
        ? `glb_${slugTokenAscii(element.attributes['assetFamily'])}`
        : '';
    if (glbAttr.length > 0) {
      const byGlb = getById(glbAttr);
      if (byGlb !== null) return byGlb;
    }
    const visualArch =
      element.visualSpec?.assemblyArchetype ??
      (typeof element.attributes['assemblyKind'] === 'string'
        ? element.attributes['assemblyKind']
        : '');
    if (visualArch.length > 0) {
      const matchCore = sortedEntries.find(
        (e) =>
          e.source === 'native_core' &&
          e.family === element.family &&
          e.assemblyArchetype === visualArch,
      );
      if (matchCore) return matchCore;
    }
    return (
      sortedEntries.find(
        (e) => e.source === 'native_core' && e.family === element.family,
      ) ?? null
    );
  };

  const instantiateDefaultPorts = (archetypeId: string): readonly ElementTypedPortSpec[] => {
    const entry = getById(archetypeId);
    if (!entry) return Object.freeze([]);
    return Object.freeze(
      entry.defaultPorts.map((tpl) =>
        Object.freeze({
          portId: tpl.portId,
          label: tpl.label,
          direction: tpl.direction,
          medium: tpl.medium,
          unitSi: tpl.unitSi,
          value: null,
          state: 'missing' as PortValueState,
          connectedElementId: null,
          connectedPortId: null,
          updatedAtUtc: null,
          sourceRef: entry.archetypeId,
        }),
      ),
    );
  };

  return Object.freeze({
    entries: sortedEntries,
    byId,
    collisionLog: frozenCollisions,
    domains,
    countsBySource: frozenCounts,
    query,
    getById,
    resolveForElement,
    instantiateDefaultPorts,
  });
}

export function buildVisualSpecFromArchetype(
  entry: UniversalArchetypeEntry,
): ElementVisualSpec {
  return Object.freeze({
    assemblyArchetype: entry.assemblyArchetype,
    symbol2dId: entry.symbol2dId,
    pidSymbolId: entry.pidSymbolId,
    ...(entry.colorHex !== undefined ? { colorOverrideHex: entry.colorHex } : {}),
  });
}

export function buildArchetypeRefFromEntry(
  entry: UniversalArchetypeEntry,
): ElementArchetypeRef {
  return Object.freeze({
    cartridgeId: entry.cartridgeId,
    archetypeId: entry.archetypeId,
  });
}

// ---------------------------------------------------------------------------
// 2. Element Hierarchy Validator (parentId / isContainer, Fail-Closed Cycles)
// ---------------------------------------------------------------------------

export type HierarchyIssueCode =
  | 'DUPLICATE_ELEMENT_ID'
  | 'SELF_PARENT_CYCLE'
  | 'ORPHAN_PARENT_ID'
  | 'PARENT_CYCLE_DETECTED'
  | 'PARENT_EXPLICITLY_NON_CONTAINER'
  | 'PARENT_CONTAINER_IMPLICIT';

export interface HierarchyValidationIssue {
  readonly code: HierarchyIssueCode;
  readonly severity: 'error' | 'warning';
  readonly elementId: string;
  readonly parentId?: string | null;
  readonly cyclePath?: readonly string[];
  readonly messagePtBr: string;
}

export interface ElementHierarchyValidationResult {
  readonly ok: boolean;
  readonly issues: readonly HierarchyValidationIssue[];
  readonly errors: readonly HierarchyValidationIssue[];
  readonly warnings: readonly HierarchyValidationIssue[];
  readonly rootIds: readonly string[];
  readonly containerIds: readonly string[];
  readonly recommendedContainerIds: readonly string[];
  readonly maxDepth: number;
  readonly depthByElementId: ReadonlyMap<string, number>;
  readonly childrenByParentId: ReadonlyMap<string, readonly string[]>;
}

export function wouldCreateHierarchyCycle(
  elements: readonly TwinElement[],
  elementId: string,
  candidateParentId: string | null | undefined,
): boolean {
  const cleanChild = elementId.trim();
  const cleanParent = typeof candidateParentId === 'string' ? candidateParentId.trim() : '';
  if (cleanParent.length === 0) return false;
  if (cleanChild === cleanParent) return true;

  const byId = new Map<string, TwinElement>();
  for (const el of elements) {
    byId.set(el.id, el);
  }

  const visited = new Set<string>([cleanChild]);
  let cursor: string | null = cleanParent;
  let guard = 0;
  const maxHops = elements.length + 2;

  while (cursor !== null && guard < maxHops) {
    if (visited.has(cursor)) {
      return true;
    }
    visited.add(cursor);
    const node = byId.get(cursor);
    if (!node) break;
    const nextParent = typeof node.parentId === 'string' ? node.parentId.trim() : '';
    cursor = nextParent.length > 0 ? nextParent : null;
    guard += 1;
  }

  return false;
}

export function validateElementHierarchy(
  elements: readonly TwinElement[],
): ElementHierarchyValidationResult {
  const byId = new Map<string, TwinElement>();
  const issues: HierarchyValidationIssue[] = [];
  const childrenMutable = new Map<string, string[]>();
  const recommendedContainerSet = new Set<string>();
  const containerSet = new Set<string>();

  for (const el of elements) {
    if (byId.has(el.id)) {
      issues.push(
        Object.freeze({
          code: 'DUPLICATE_ELEMENT_ID',
          severity: 'error',
          elementId: el.id,
          messagePtBr: `Identificador de elemento duplicado na hierarquia: "${el.id}".`,
        }),
      );
      continue;
    }
    byId.set(el.id, el);
    if (el.isContainer === true) {
      containerSet.add(el.id);
    }
  }

  const sortedIds = [...byId.keys()].sort(compareAsciiDeterministic);
  const rootIds: string[] = [];

  for (const id of sortedIds) {
    const el = byId.get(id);
    if (!el) continue;
    const rawParent = typeof el.parentId === 'string' ? el.parentId.trim() : '';
    if (rawParent.length === 0) {
      rootIds.push(id);
      continue;
    }
    if (rawParent === id) {
      issues.push(
        Object.freeze({
          code: 'SELF_PARENT_CYCLE',
          severity: 'error',
          elementId: id,
          parentId: rawParent,
          cyclePath: Object.freeze([id, id]),
          messagePtBr: `Auto-referencia detectada: o elemento "${id}" nao pode ser pai de si mesmo.`,
        }),
      );
      continue;
    }
    const parent = byId.get(rawParent);
    if (!parent) {
      issues.push(
        Object.freeze({
          code: 'ORPHAN_PARENT_ID',
          severity: 'error',
          elementId: id,
          parentId: rawParent,
          messagePtBr: `Elemento pai orfao: "${id}" referencia parentId "${rawParent}" inexistente.`,
        }),
      );
      continue;
    }

    const list = childrenMutable.get(rawParent);
    if (list) {
      list.push(id);
    } else {
      childrenMutable.set(rawParent, [id]);
    }

    if (parent.isContainer === false) {
      issues.push(
        Object.freeze({
          code: 'PARENT_EXPLICITLY_NON_CONTAINER',
          severity: 'error',
          elementId: id,
          parentId: rawParent,
          messagePtBr: `Elemento "${rawParent}" possui isContainer=false e nao pode conter o filho "${id}".`,
        }),
      );
    } else if (parent.isContainer !== true) {
      recommendedContainerSet.add(rawParent);
      issues.push(
        Object.freeze({
          code: 'PARENT_CONTAINER_IMPLICIT',
          severity: 'warning',
          elementId: id,
          parentId: rawParent,
          messagePtBr: `Elemento pai "${rawParent}" contem "${id}" sem marcacao explicita isContainer=true; recomenda-se promover a conteiner.`,
        }),
      );
    }
  }

  // Cycle detection & deterministic depth calculation across every node
  const depthByElementId = new Map<string, number>();
  const reportedCycleKeys = new Set<string>();
  let maxDepth = 0;

  for (const id of sortedIds) {
    const pathStack: string[] = [];
    const indexInPath = new Map<string, number>();
    let cursor: string | null = id;
    let cycleFound = false;

    while (cursor !== null) {
      const seenAt = indexInPath.get(cursor);
      if (seenAt !== undefined) {
        cycleFound = true;
        const cycleSlice = pathStack.slice(seenAt);
        const canonicalCycleKey = [...cycleSlice].sort(compareAsciiDeterministic).join('->');
        if (cycleSlice.length > 1 && !reportedCycleKeys.has(canonicalCycleKey)) {
          reportedCycleKeys.add(canonicalCycleKey);
          const fullLoop = [...cycleSlice, cursor];
          issues.push(
            Object.freeze({
              code: 'PARENT_CYCLE_DETECTED',
              severity: 'error',
              elementId: cycleSlice[0] ?? id,
              parentId: byId.get(cycleSlice[0] ?? id)?.parentId ?? null,
              cyclePath: Object.freeze(fullLoop),
              messagePtBr: `Ciclo hierarquico proibido em parentId: ${fullLoop.join(' -> ')}.`,
            }),
          );
        }
        break;
      }
      indexInPath.set(cursor, pathStack.length);
      pathStack.push(cursor);
      const node = byId.get(cursor);
      if (!node) break;
      const p = typeof node.parentId === 'string' ? node.parentId.trim() : '';
      if (p.length === 0 || !byId.has(p)) {
        break;
      }
      cursor = p;
    }

    if (!cycleFound) {
      const depth = Math.max(0, pathStack.length - 1);
      depthByElementId.set(id, depth);
      if (depth > maxDepth) {
        maxDepth = depth;
      }
    }
  }

  const childrenByParentId = new Map<string, readonly string[]>();
  for (const [pId, kids] of childrenMutable.entries()) {
    childrenByParentId.set(pId, Object.freeze([...kids].sort(compareAsciiDeterministic)));
  }

  issues.sort((a, b) => {
    const sevDiff = (a.severity === 'error' ? 0 : 1) - (b.severity === 'error' ? 0 : 1);
    if (sevDiff !== 0) return sevDiff;
    const elDiff = compareAsciiDeterministic(a.elementId, b.elementId);
    if (elDiff !== 0) return elDiff;
    return compareAsciiDeterministic(a.code, b.code);
  });

  const errors = Object.freeze(issues.filter((i) => i.severity === 'error'));
  const warnings = Object.freeze(issues.filter((i) => i.severity === 'warning'));

  return Object.freeze({
    ok: errors.length === 0,
    issues: Object.freeze(issues),
    errors,
    warnings,
    rootIds: Object.freeze(rootIds),
    containerIds: Object.freeze([...containerSet].sort(compareAsciiDeterministic)),
    recommendedContainerIds: Object.freeze(
      [...recommendedContainerSet].sort(compareAsciiDeterministic),
    ),
    maxDepth,
    depthByElementId,
    childrenByParentId,
  });
}

// ---------------------------------------------------------------------------
// 3. Universal In-Out 3D Typed Network Evaluator (DP-34, 7 Explicit States)
// ---------------------------------------------------------------------------

export type InOutDiagnosticCode =
  | 'PORT_ID_INVALID'
  | 'PORT_DIRECTION_INVALID'
  | 'PORT_STALE_CACHE_REJECTED'
  | 'PORT_INVALID_VALUE'
  | 'PORT_READ_ERROR'
  | 'PORT_VALUE_MISSING'
  | 'PORT_VALUE_PENDING'
  | 'PORT_VALUE_UNVERIFIED'
  | 'PORT_CURRENT_NON_FINITE_VALUE'
  | 'PORT_UNKNOWN_STATE'
  | 'PORT_UNIT_SI_MISSING'
  | 'DUPLICATE_PORT_ID_ON_ELEMENT'
  | 'BROKEN_CONNECTION_ELEMENT'
  | 'BROKEN_CONNECTION_PORT'
  | 'SELF_PORT_CONNECTION'
  | 'CONNECTED_PORT_UNIT_MISMATCH'
  | 'CONNECTED_PORT_TARGET_UNSPECIFIED'
  | 'CONNECTED_PORT_MEDIUM_MISMATCH'
  | 'CONNECTED_PORT_DIRECTION_CONFLICT';

export interface InOutNetworkDiagnostic {
  readonly code: InOutDiagnosticCode;
  readonly severity: 'error' | 'warning';
  readonly elementId: string;
  readonly portId: string;
  readonly messagePtBr: string;
}

export interface InOutSiBalanceGroup {
  readonly groupKey: string;
  readonly medium: ElementPortMedium;
  readonly unitSi: string;
  readonly totalIn: number;
  readonly totalOut: number;
  readonly netBalance: number;
  readonly closureErrorPct: number | null;
  readonly closedWithinTolerance: boolean;
  readonly currentPortCount: number;
  readonly excludedPortCount: number;
  readonly stateCounts: Readonly<Record<PortValueState, number>>;
}

export interface InOutPortConnectionStatus {
  readonly fromElementId: string;
  readonly fromPortId: string;
  readonly toElementId: string;
  readonly toPortId: string | null;
  readonly unitSiFrom: string;
  readonly unitSiTo: string | null;
  readonly compatibleUnits: boolean;
  readonly status:
    | 'ok'
    | 'unit_mismatch'
    | 'broken_target'
    | 'direction_conflict'
    | 'unspecified_port';
}

export interface InOut3dNetworkEvaluationOptions {
  readonly closureTolerancePct?: number;
}

export interface InOut3dNetworkEvaluationResult {
  readonly ok: boolean;
  readonly balanceReady: boolean;
  readonly closureTolerancePct: number;
  readonly totalElementsWithPorts: number;
  readonly totalPorts: number;
  readonly currentPortsCount: number;
  readonly excludedFromBalanceCount: number;
  readonly stateSummary: Readonly<Record<PortValueState, number>>;
  readonly balances: readonly InOutSiBalanceGroup[];
  readonly connections: readonly InOutPortConnectionStatus[];
  readonly diagnostics: readonly InOutNetworkDiagnostic[];
  readonly errorCount: number;
  readonly warningCount: number;
}

const VALID_PORT_STATE_SET: ReadonlySet<string> = new Set<string>(PORT_VALUE_STATES);

// Supplemental SI dimension signatures for flow, mass-rate, and power units not all in concentration registry.
const EXTRA_SI_DIMENSION_SIGNATURE: ReadonlyMap<string, string> = new Map<string, string>([
  ['m3/h', 'volumetric_flow'],
  ['m3/s', 'volumetric_flow'],
  ['m3/d', 'volumetric_flow'],
  ['m3/min', 'volumetric_flow'],
  ['L/s', 'volumetric_flow'],
  ['L/min', 'volumetric_flow'],
  ['L/h', 'volumetric_flow'],
  ['Nm3/h', 'standard_gas_flow'],
  ['Nm3/s', 'standard_gas_flow'],
  ['Nm3/d', 'standard_gas_flow'],
  ['kg/h', 'mass_flow'],
  ['kg/s', 'mass_flow'],
  ['kg/d', 'mass_flow'],
  ['g/s', 'mass_flow'],
  ['t/h', 'mass_flow'],
  ['t/d', 'mass_flow'],
  ['W', 'power'],
  ['kW', 'power'],
  ['MW', 'power'],
  ['GW', 'power'],
  ['MJ/h', 'power'],
  ['kJ/s', 'power'],
  ['kWh', 'energy'],
  ['MWh', 'energy'],
  ['MJ', 'energy'],
  ['GJ', 'energy'],
  ['Pa', 'pressure'],
  ['kPa', 'pressure'],
  ['MPa', 'pressure'],
  ['bar', 'pressure'],
  ['adim', 'dimensionless'],
  ['%', 'dimensionless'],
]);

function arePortUnitsSiDirectlyCompatible(unitA: string, unitB: string): {
  readonly exactMatch: boolean;
  readonly dimensionallyCompatible: boolean;
} {
  const normA = normalizeUnitSiToken(unitA);
  const normB = normalizeUnitSiToken(unitB);
  if (normA.length === 0 || normB.length === 0) {
    return { exactMatch: false, dimensionallyCompatible: false };
  }
  if (normA === normB) {
    return { exactMatch: true, dimensionallyCompatible: true };
  }
  const coreA = resolveUniversalUnit(normA);
  const coreB = resolveUniversalUnit(normB);
  if (coreA !== null && coreB !== null) {
    const dimEq =
      areSiDimensionsEqual(coreA.siExponents, coreB.siExponents) &&
      coreA.quantityKind === coreB.quantityKind;
    return { exactMatch: false, dimensionallyCompatible: dimEq };
  }
  const extraA = EXTRA_SI_DIMENSION_SIGNATURE.get(normA);
  const extraB = EXTRA_SI_DIMENSION_SIGNATURE.get(normB);
  if (extraA !== undefined && extraB !== undefined) {
    return { exactMatch: false, dimensionallyCompatible: extraA === extraB };
  }
  return { exactMatch: false, dimensionallyCompatible: false };
}

function createEmptyStateCounts(): Record<PortValueState, number> {
  return {
    current: 0,
    unverified: 0,
    pending: 0,
    missing: 0,
    invalid: 0,
    stale: 0,
    error: 0,
  };
}

export function evaluateInOut3dNetwork(
  elements: readonly TwinElement[],
  options?: InOut3dNetworkEvaluationOptions,
): InOut3dNetworkEvaluationResult {
  const tolerancePct =
    options?.closureTolerancePct !== undefined &&
    Number.isFinite(options.closureTolerancePct) &&
    options.closureTolerancePct >= 0
      ? options.closureTolerancePct
      : 5;

  const elementById = new Map<string, TwinElement>();
  const portsByElementId = new Map<string, Map<string, ElementTypedPortSpec>>();
  const diagnostics: InOutNetworkDiagnostic[] = [];
  const stateSummary = createEmptyStateCounts();

  for (const el of elements) {
    elementById.set(el.id, el);
    const portMap = new Map<string, ElementTypedPortSpec>();
    if (el.ports && el.ports.length > 0) {
      for (const port of el.ports) {
        const pid = typeof port.portId === 'string' ? port.portId.trim() : '';
        if (pid.length === 0 || isForbiddenKey(pid) || portMap.has(pid)) continue;
        portMap.set(pid, port);
      }
    }
    portsByElementId.set(el.id, portMap);
  }

  interface MutableBalanceBucket {
    readonly medium: ElementPortMedium;
    readonly unitSi: string;
    totalIn: number;
    totalOut: number;
    currentPortCount: number;
    excludedPortCount: number;
    stateCounts: Record<PortValueState, number>;
  }

  const buckets = new Map<string, MutableBalanceBucket>();
  const connections: InOutPortConnectionStatus[] = [];

  let totalElementsWithPorts = 0;
  let totalPorts = 0;
  let currentPortsCount = 0;
  let excludedFromBalanceCount = 0;

  const sortedElements = [...elements].sort((a, b) => compareAsciiDeterministic(a.id, b.id));

  for (const el of sortedElements) {
    const rawPorts = el.ports;
    if (!rawPorts || rawPorts.length === 0) continue;
    totalElementsWithPorts += 1;

    const sortedPorts: readonly ElementTypedPortSpec[] = [...rawPorts].sort((a, b) =>
      compareAsciiDeterministic(
        typeof a.portId === 'string' ? a.portId : '',
        typeof b.portId === 'string' ? b.portId : '',
      ),
    );

    const seenPortIds = new Set<string>();

    for (const port of sortedPorts) {
      totalPorts += 1;
      const rawPid = typeof port.portId === 'string' ? port.portId.trim() : '';
      const invalidPortId = rawPid.length === 0 || isForbiddenKey(rawPid);
      const duplicatePortId = !invalidPortId && seenPortIds.has(rawPid);
      if (!invalidPortId && !duplicatePortId) {
        seenPortIds.add(rawPid);
      }
      const pid = rawPid.length > 0 ? rawPid : '<empty>';
      const rawDirection = String(port.direction);
      const invalidDirection = !VALID_PORT_DIRECTION_SET.has(rawDirection);
      const unitSi = normalizeUnitSiToken(typeof port.unitSi === 'string' ? port.unitSi : '');
      const bucketUnit = unitSi || '<missing_unit>';
      const groupKey = `${port.medium}::${bucketUnit}`;

      let bucket = buckets.get(groupKey);
      if (!bucket) {
        bucket = {
          medium: port.medium,
          unitSi: bucketUnit,
          totalIn: 0,
          totalOut: 0,
          currentPortCount: 0,
          excludedPortCount: 0,
          stateCounts: createEmptyStateCounts(),
        };
        buckets.set(groupKey, bucket);
      }

      if (invalidPortId) {
        diagnostics.push(
          Object.freeze({
            code: 'PORT_ID_INVALID',
            severity: 'error',
            elementId: el.id,
            portId: pid,
            messagePtBr: `Identificador de porta vazio ou proibido ("${pid}") no elemento "${el.label}" (excluido do balanco SI).`,
          }),
        );
      }

      if (duplicatePortId) {
        diagnostics.push(
          Object.freeze({
            code: 'DUPLICATE_PORT_ID_ON_ELEMENT',
            severity: 'error',
            elementId: el.id,
            portId: pid,
            messagePtBr: `Porta duplicada "${pid}" no elemento "${el.label}" (excluida do balanco SI para evitar dupla contagem).`,
          }),
        );
      }

      if (invalidDirection) {
        diagnostics.push(
          Object.freeze({
            code: 'PORT_DIRECTION_INVALID',
            severity: 'error',
            elementId: el.id,
            portId: pid,
            messagePtBr: `Direcao invalida "${rawDirection}" na porta "${pid}" de "${el.label}" (esperado in, out ou bidirectional).`,
          }),
        );
      }

      if (unitSi.length === 0) {
        diagnostics.push(
          Object.freeze({
            code: 'PORT_UNIT_SI_MISSING',
            severity: 'error',
            elementId: el.id,
            portId: pid,
            messagePtBr: `Porta "${pid}" em "${el.label}" nao possui unidade SI declarada.`,
          }),
        );
      }

      const structurallyBlocked = invalidPortId || duplicatePortId || invalidDirection;
      const rawState = String(port.state);
      if (!VALID_PORT_STATE_SET.has(rawState)) {
        excludedFromBalanceCount += 1;
        bucket.excludedPortCount += 1;
        diagnostics.push(
          Object.freeze({
            code: 'PORT_UNKNOWN_STATE',
            severity: 'error',
            elementId: el.id,
            portId: pid,
            messagePtBr: `Porta "${pid}" em "${el.label}" possui estado desconhecido "${rawState}".`,
          }),
        );
      } else {
        const state = port.state;
        stateSummary[state] += 1;
        bucket.stateCounts[state] += 1;

        const hasFiniteNumericValue =
          typeof port.value === 'number' && Number.isFinite(port.value);

        if (structurallyBlocked) {
          excludedFromBalanceCount += 1;
          bucket.excludedPortCount += 1;
        } else if (state === 'current') {
          if (!hasFiniteNumericValue || unitSi.length === 0) {
            excludedFromBalanceCount += 1;
            bucket.excludedPortCount += 1;
            diagnostics.push(
              Object.freeze({
                code: 'PORT_CURRENT_NON_FINITE_VALUE',
                severity: 'error',
                elementId: el.id,
                portId: pid,
                messagePtBr: `Porta "${pid}" marcada como current em "${el.label}" exige valor numerico finito e unidade SI valida.`,
              }),
            );
          } else {
            currentPortsCount += 1;
            bucket.currentPortCount += 1;
            const numericVal = port.value as number;
            if (port.direction === 'in') {
              bucket.totalIn += numericVal;
            } else if (port.direction === 'out') {
              bucket.totalOut += numericVal;
            } else {
              if (numericVal >= 0) {
                bucket.totalIn += numericVal;
              } else {
                bucket.totalOut += Math.abs(numericVal);
              }
            }
          }
        } else {
          // Non-current states NEVER enter closed SI balances (anti-stale-cache invariant).
          excludedFromBalanceCount += 1;
          bucket.excludedPortCount += 1;

          if (state === 'stale') {
            diagnostics.push(
              Object.freeze({
                code: 'PORT_STALE_CACHE_REJECTED',
                severity: 'error',
                elementId: el.id,
                portId: pid,
                messagePtBr: `Cache obsoleto bloqueado na porta "${pid}" de "${el.label}" (estado stale nao pode fechar balanco SI).`,
              }),
            );
          } else if (state === 'invalid') {
            diagnostics.push(
              Object.freeze({
                code: 'PORT_INVALID_VALUE',
                severity: 'error',
                elementId: el.id,
                portId: pid,
                messagePtBr: `Valor invalido na porta "${pid}" de "${el.label}" (excluido do balanco SI).`,
              }),
            );
          } else if (state === 'error') {
            diagnostics.push(
              Object.freeze({
                code: 'PORT_READ_ERROR',
                severity: 'error',
                elementId: el.id,
                portId: pid,
                messagePtBr: `Erro de leitura/calculo na porta "${pid}" de "${el.label}" (excluido do balanco SI).`,
              }),
            );
          } else if (state === 'missing') {
            diagnostics.push(
              Object.freeze({
                code: 'PORT_VALUE_MISSING',
                severity: 'warning',
                elementId: el.id,
                portId: pid,
                messagePtBr: `Porta "${pid}" de "${el.label}" esta sem dado informado (estado missing).`,
              }),
            );
          } else if (state === 'pending') {
            diagnostics.push(
              Object.freeze({
                code: 'PORT_VALUE_PENDING',
                severity: 'warning',
                elementId: el.id,
                portId: pid,
                messagePtBr: `Porta "${pid}" de "${el.label}" aguarda leitura ou aprovacao (estado pending).`,
              }),
            );
          } else if (state === 'unverified') {
            diagnostics.push(
              Object.freeze({
                code: 'PORT_VALUE_UNVERIFIED',
                severity: 'warning',
                elementId: el.id,
                portId: pid,
                messagePtBr: `Porta "${pid}" de "${el.label}" contem valor ainda nao verificado (estado unverified, fora do balanco fechado).`,
              }),
            );
          }
        }
      }

      // Validate explicit port-to-port connection if declared
      const targetElId =
        typeof port.connectedElementId === 'string' ? port.connectedElementId.trim() : '';
      const targetPortId =
        typeof port.connectedPortId === 'string' ? port.connectedPortId.trim() : '';

      if (targetElId.length === 0 && targetPortId.length > 0) {
        diagnostics.push(
          Object.freeze({
            code: 'BROKEN_CONNECTION_ELEMENT',
            severity: 'error',
            elementId: el.id,
            portId: pid,
            messagePtBr: `Conexao orfa na porta "${pid}" de "${el.label}": connectedPortId "${targetPortId}" declarado sem connectedElementId.`,
          }),
        );
        connections.push(
          Object.freeze({
            fromElementId: el.id,
            fromPortId: pid,
            toElementId: '',
            toPortId: targetPortId,
            unitSiFrom: unitSi,
            unitSiTo: null,
            compatibleUnits: false,
            status: 'broken_target',
          }),
        );
        continue;
      }

      if (targetElId.length > 0) {
        if (targetElId === el.id && (targetPortId.length === 0 || targetPortId === pid)) {
          diagnostics.push(
            Object.freeze({
              code: 'SELF_PORT_CONNECTION',
              severity: 'error',
              elementId: el.id,
              portId: pid,
              messagePtBr: `Auto-conexao proibida na porta "${pid}" de "${el.label}".`,
            }),
          );
          connections.push(
            Object.freeze({
              fromElementId: el.id,
              fromPortId: pid,
              toElementId: targetElId,
              toPortId: targetPortId || null,
              unitSiFrom: unitSi,
              unitSiTo: null,
              compatibleUnits: false,
              status: 'broken_target',
            }),
          );
          continue;
        }

        const targetEl = elementById.get(targetElId);
        if (!targetEl) {
          diagnostics.push(
            Object.freeze({
              code: 'BROKEN_CONNECTION_ELEMENT',
              severity: 'error',
              elementId: el.id,
              portId: pid,
              messagePtBr: `Conexao da porta "${pid}" de "${el.label}" aponta para elemento inexistente "${targetElId}".`,
            }),
          );
          connections.push(
            Object.freeze({
              fromElementId: el.id,
              fromPortId: pid,
              toElementId: targetElId,
              toPortId: targetPortId || null,
              unitSiFrom: unitSi,
              unitSiTo: null,
              compatibleUnits: false,
              status: 'broken_target',
            }),
          );
          continue;
        }

        if (targetPortId.length > 0) {
          const targetPort = portsByElementId.get(targetElId)?.get(targetPortId);
          if (!targetPort) {
            diagnostics.push(
              Object.freeze({
                code: 'BROKEN_CONNECTION_PORT',
                severity: 'error',
                elementId: el.id,
                portId: pid,
                messagePtBr: `Conexao de "${el.label}.${pid}" aponta para porta inexistente "${targetPortId}" em "${targetEl.label}".`,
              }),
            );
            connections.push(
              Object.freeze({
                fromElementId: el.id,
                fromPortId: pid,
                toElementId: targetElId,
                toPortId: targetPortId,
                unitSiFrom: unitSi,
                unitSiTo: null,
                compatibleUnits: false,
                status: 'broken_target',
              }),
            );
            continue;
          }

          const targetUnitSi = normalizeUnitSiToken(targetPort.unitSi);
          const compat = arePortUnitsSiDirectlyCompatible(unitSi, targetUnitSi);
          const sameDirectionConflict =
            (port.direction === 'in' && targetPort.direction === 'in') ||
            (port.direction === 'out' && targetPort.direction === 'out');

          if (!compat.exactMatch) {
            const detailNote = compat.dimensionallyCompatible
              ? 'mesma grandeza fisica, mas exige conversao explicita de unidade SI antes da ligacao direta'
              : 'grandezas fisicas SI incompativeis';
            diagnostics.push(
              Object.freeze({
                code: 'CONNECTED_PORT_UNIT_MISMATCH',
                severity: 'error',
                elementId: el.id,
                portId: pid,
                messagePtBr: `Incompatibilidade de unidade SI entre "${el.label}.${pid}" (${unitSi || 'vazio'}) e "${targetEl.label}.${targetPortId}" (${targetUnitSi || 'vazio'}): ${detailNote}.`,
              }),
            );
          }

          if (
            port.medium !== targetPort.medium &&
            port.medium !== 'custom' &&
            targetPort.medium !== 'custom'
          ) {
            diagnostics.push(
              Object.freeze({
                code: 'CONNECTED_PORT_MEDIUM_MISMATCH',
                severity: 'warning',
                elementId: el.id,
                portId: pid,
                messagePtBr: `Meios distintos conectados: "${el.label}.${pid}" (${port.medium}) -> "${targetEl.label}.${targetPortId}" (${targetPort.medium}).`,
              }),
            );
          }

          if (sameDirectionConflict) {
            diagnostics.push(
              Object.freeze({
                code: 'CONNECTED_PORT_DIRECTION_CONFLICT',
                severity: 'warning',
                elementId: el.id,
                portId: pid,
                messagePtBr: `Direcao conflitante entre "${el.label}.${pid}" (${port.direction}) e "${targetEl.label}.${targetPortId}" (${targetPort.direction}).`,
              }),
            );
          }

          connections.push(
            Object.freeze({
              fromElementId: el.id,
              fromPortId: pid,
              toElementId: targetElId,
              toPortId: targetPortId,
              unitSiFrom: unitSi,
              unitSiTo: targetUnitSi,
              compatibleUnits: compat.exactMatch,
              status: !compat.exactMatch
                ? 'unit_mismatch'
                : sameDirectionConflict
                  ? 'direction_conflict'
                  : 'ok',
            }),
          );
        } else {
          // Element-level connection without explicit connectedPortId: verify target has a compatible SI port
          const targetPortMap = portsByElementId.get(targetElId);
          let hasCompatibleTargetPort = false;
          if (targetPortMap && targetPortMap.size > 0) {
            for (const candPort of targetPortMap.values()) {
              const candUnitSi = normalizeUnitSiToken(candPort.unitSi);
              if (arePortUnitsSiDirectlyCompatible(unitSi, candUnitSi).exactMatch) {
                hasCompatibleTargetPort = true;
                break;
              }
            }
          }

          if (!hasCompatibleTargetPort) {
            diagnostics.push(
              Object.freeze({
                code: 'CONNECTED_PORT_UNIT_MISMATCH',
                severity: 'error',
                elementId: el.id,
                portId: pid,
                messagePtBr: `Conexao de "${el.label}.${pid}" (${unitSi || 'vazio'}) para "${targetEl.label}" sem connectedPortId nao encontrou nenhuma porta de destino com unidade SI compativel.`,
              }),
            );
            connections.push(
              Object.freeze({
                fromElementId: el.id,
                fromPortId: pid,
                toElementId: targetElId,
                toPortId: null,
                unitSiFrom: unitSi,
                unitSiTo: null,
                compatibleUnits: false,
                status: 'unit_mismatch',
              }),
            );
          } else {
            diagnostics.push(
              Object.freeze({
                code: 'CONNECTED_PORT_TARGET_UNSPECIFIED',
                severity: 'warning',
                elementId: el.id,
                portId: pid,
                messagePtBr: `Conexao de "${el.label}.${pid}" para "${targetEl.label}" nao especifica connectedPortId; informe a porta de destino para rastreabilidade completa.`,
              }),
            );
            connections.push(
              Object.freeze({
                fromElementId: el.id,
                fromPortId: pid,
                toElementId: targetElId,
                toPortId: null,
                unitSiFrom: unitSi,
                unitSiTo: unitSi,
                compatibleUnits: true,
                status: 'unspecified_port',
              }),
            );
          }
        }
      }
    }
  }

  const sortedBucketKeys = [...buckets.keys()].sort(compareAsciiDeterministic);
  const balances: InOutSiBalanceGroup[] = sortedBucketKeys.map((key) => {
    const b = buckets.get(key)!;
    const totalIn = roundClean(b.totalIn, 6);
    const totalOut = roundClean(b.totalOut, 6);
    const netBalance = roundClean(totalIn - totalOut, 6);
    const denom = Math.max(Math.abs(totalIn), Math.abs(totalOut));
    let closureErrorPct: number | null = null;
    if (b.currentPortCount > 0) {
      closureErrorPct = denom > 0 ? roundClean((Math.abs(netBalance) / denom) * 100, 3) : 0;
    }
    const closedWithinTolerance =
      b.currentPortCount > 0 &&
      b.excludedPortCount === 0 &&
      closureErrorPct !== null &&
      closureErrorPct <= tolerancePct;

    return Object.freeze({
      groupKey: key,
      medium: b.medium,
      unitSi: b.unitSi,
      totalIn,
      totalOut,
      netBalance,
      closureErrorPct,
      closedWithinTolerance,
      currentPortCount: b.currentPortCount,
      excludedPortCount: b.excludedPortCount,
      stateCounts: Object.freeze({ ...b.stateCounts }),
    });
  });

  diagnostics.sort((a, b) => {
    const sevDiff = (a.severity === 'error' ? 0 : 1) - (b.severity === 'error' ? 0 : 1);
    if (sevDiff !== 0) return sevDiff;
    const elDiff = compareAsciiDeterministic(a.elementId, b.elementId);
    if (elDiff !== 0) return elDiff;
    const portDiff = compareAsciiDeterministic(a.portId, b.portId);
    if (portDiff !== 0) return portDiff;
    return compareAsciiDeterministic(a.code, b.code);
  });

  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = diagnostics.length - errorCount;

  return Object.freeze({
    ok: errorCount === 0,
    balanceReady: errorCount === 0 && excludedFromBalanceCount === 0 && totalPorts > 0,
    closureTolerancePct: tolerancePct,
    totalElementsWithPorts,
    totalPorts,
    currentPortsCount,
    excludedFromBalanceCount,
    stateSummary: Object.freeze({ ...stateSummary }),
    balances: Object.freeze(balances),
    connections: Object.freeze(connections),
    diagnostics: Object.freeze(diagnostics),
    errorCount,
    warningCount,
  });
}

// ---------------------------------------------------------------------------
// 4. NBR 15495-1 Well Construction Profile SVG Builder (20 ABGE Lithologies)
// ---------------------------------------------------------------------------

export interface Nbr15495WellProfileSpec extends WellConstructionProfile {
  readonly wellTitle?: string;
  readonly staticWaterLevelM?: number | null;
  readonly casingDiameterMm?: number;
  readonly boreholeDiameterMm?: number;
  readonly sanitaryGroutFromM?: number;
  readonly sanitaryGroutToM?: number;
  readonly datumLabel?: string;
}

export interface Nbr15495WellProfileSvgResult {
  readonly ok: boolean;
  readonly svgMarkup: string;
  readonly issues: readonly WellValidationIssue[];
  readonly errors: readonly WellValidationIssue[];
  readonly warnings: readonly WellValidationIssue[];
  readonly depthM: number;
  readonly lithologyCount: number;
  readonly validation: WellProfileValidationResult;
}

function formatMetricCompact(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return 'N/A';
  return value.toFixed(decimals);
}

export function buildNbr15495WellProfileSvg(
  profileSpec: Nbr15495WellProfileSpec,
): Nbr15495WellProfileSvgResult {
  const baseValidation = validateWellConstructionProfile(profileSpec);
  const extraErrors: WellValidationIssue[] = [];
  const extraWarnings: WellValidationIssue[] = [];

  // Validate ABGE lithology membership for every layer
  for (let i = 0; i < profileSpec.lithologyLayers.length; i += 1) {
    const layer = profileSpec.lithologyLayers[i];
    if (!layer) continue;
    if (resolveAbgeLithology(layer.lithology) === null) {
      extraErrors.push(
        Object.freeze({
          code: 'LITHOLOGY_INVALID_LAYER_RANGE',
          severity: 'error',
          field: `lithologyLayers[${i}].lithology`,
          message: `Unknown ABGE lithology code '${String(layer.lithology)}' at layer ${i}.`,
        }),
      );
    }
  }

  // staticWaterLevelM is validated in SSOT validateWellConstructionProfile (spatialCatalogPdplu.ts).
  const swl = profileSpec.staticWaterLevelM;

  // Validate sanitary grout interval if supplied
  if (
    profileSpec.sanitaryGroutFromM !== undefined &&
    profileSpec.sanitaryGroutToM !== undefined
  ) {
    if (
      !Number.isFinite(profileSpec.sanitaryGroutFromM) ||
      !Number.isFinite(profileSpec.sanitaryGroutToM) ||
      profileSpec.sanitaryGroutFromM < 0 ||
      profileSpec.sanitaryGroutFromM >= profileSpec.sanitaryGroutToM
    ) {
      extraWarnings.push(
        Object.freeze({
          code: 'BENTONITE_SEAL_INVALID_INTERVAL',
          severity: 'warning',
          field: 'sanitaryGroutFromM',
          message: 'Sanitary grout interval requires 0 <= sanitaryGroutFromM < sanitaryGroutToM.',
        }),
      );
    }
  }

  const allErrors = Object.freeze([...baseValidation.errors, ...extraErrors]);
  const allWarnings = Object.freeze([...baseValidation.warnings, ...extraWarnings]);
  const allIssues = Object.freeze([...allErrors, ...allWarnings]);
  const ok = allErrors.length === 0;

  // Layout geometry (deterministic 740x580 vector drawing)
  const svgW = 740;
  const svgH = 580;
  const headerH = 74;
  const footerH = 82;
  const stickUpPx = 28;
  const plotTopY = headerH + 26 + stickUpPx;
  const plotBottomY = svgH - footerH - 18;
  const plotH = Math.max(120, plotBottomY - plotTopY);

  const safeTotalDepthM =
    Number.isFinite(profileSpec.totalDepthM) && profileSpec.totalDepthM > 0
      ? profileSpec.totalDepthM
      : 10;

  const depthToY = (depthM: number): number => {
    const clamped = Math.max(-2, Math.min(safeTotalDepthM * 1.15, depthM));
    if (clamped < 0) {
      return roundClean(plotTopY + (clamped / 2) * stickUpPx, 2);
    }
    return roundClean(plotTopY + (Math.min(clamped, safeTotalDepthM) / safeTotalDepthM) * plotH, 2);
  };

  // Collect unique ABGE lithology patterns used
  const usedLithologies = new Map<string, ReturnType<typeof resolveAbgeLithology>>();
  for (const layer of profileSpec.lithologyLayers) {
    const spec = resolveAbgeLithology(layer.lithology);
    if (spec && !usedLithologies.has(spec.code)) {
      usedLithologies.set(spec.code, spec);
    }
  }

  const patternDefs: string[] = [
    '<pattern id="nbr-pat-bentonite" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#536878"/><path d="M0 5H10M5 0V10" stroke="#2f3f4a" stroke-width="0.9"/></pattern>',
    '<pattern id="nbr-pat-grout" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#94a3b8"/><path d="M0 12L12 0" stroke="#475569" stroke-width="0.9"/></pattern>',
    '<pattern id="nbr-pat-filterpack" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#e5d3a3"/><circle cx="2" cy="2" r="1" fill="#8b6f38"/><circle cx="6" cy="6" r="1" fill="#8b6f38"/><circle cx="6" cy="2" r="0.8" fill="#8b6f38"/></pattern>',
    '<pattern id="nbr-pat-screen" width="8" height="6" patternUnits="userSpaceOnUse"><rect width="8" height="6" fill="#dff6fb"/><line x1="0" y1="3" x2="8" y2="3" stroke="#0d8a96" stroke-width="1.2"/></pattern>',
  ];

  const sortedUsedLithCodes = [...usedLithologies.keys()].sort(compareAsciiDeterministic);
  for (const code of sortedUsedLithCodes) {
    const spec = usedLithologies.get(code);
    if (!spec) continue;
    patternDefs.push(
      `<pattern id="${escapeXmlStrict(spec.hatchPatternId)}" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="${escapeXmlStrict(spec.colorHex)}"/>${spec.svgHatchMarkup}</pattern>`,
    );
  }

  const wellTitleRaw = profileSpec.wellTitle?.trim() || profileSpec.wellId.trim() || 'Poço';
  const wellIdEsc = escapeXmlStrict(profileSpec.wellId.trim() || 'WELL');
  const wellTitleEsc = escapeXmlStrict(wellTitleRaw);
  const datumRaw = profileSpec.datumLabel?.trim() || 'SIRGAS 2000';
  const groundElevText =
    profileSpec.groundElevationM !== undefined && Number.isFinite(profileSpec.groundElevationM)
      ? `${formatMetricCompact(profileSpec.groundElevationM, 2)} m`
      : 'N/I';
  const swlText =
    swl !== undefined && swl !== null && Number.isFinite(swl)
      ? `${formatMetricCompact(swl, 2)} m`
      : 'N/I';
  const transText = `${formatMetricCompact(baseValidation.transmissivityM2PerDay, 2)} m2/d`;
  const statusText = ok ? 'NBR 15495-1 CONFORME' : `INCONSISTENTE (${allErrors.length})`;
  const statusBg = ok ? '#0f5132' : '#842029';
  const statusStroke = ok ? '#4ad6a5' : '#f2a2a2';

  // Column x-coordinates
  const rulerX = 56;
  const lithX = 74;
  const lithW = 162;
  const wellColX = 274;
  const boreW = 92;
  const casingW = 34;
  const casingX = wellColX + (boreW - casingW) / 2;
  const descX = 390;

  // Depth ticks
  const tickCount = 6;
  const rulerTicks: string[] = [];
  for (let t = 0; t <= tickCount; t += 1) {
    const d = (safeTotalDepthM * t) / tickCount;
    const y = depthToY(d);
    rulerTicks.push(
      `<line x1="${rulerX - 6}" y1="${y}" x2="${rulerX}" y2="${y}" stroke="#64748b" stroke-width="1"/>` +
        `<text x="${rulerX - 9}" y="${roundClean(y + 3.5, 2)}" text-anchor="end" font-size="10" fill="#cbd5e1">${escapeXmlStrict(formatMetricCompact(d, 1))}m</text>`,
    );
  }

  // Lithology strata rectangles & labels
  const lithRects: string[] = [];
  for (let i = 0; i < profileSpec.lithologyLayers.length; i += 1) {
    const layer = profileSpec.lithologyLayers[i];
    if (!layer || !Number.isFinite(layer.depthFromM) || !Number.isFinite(layer.depthToM)) continue;
    const fromClamped = Math.max(0, Math.min(safeTotalDepthM, layer.depthFromM));
    const toClamped = Math.max(fromClamped, Math.min(safeTotalDepthM, layer.depthToM));
    const y1 = depthToY(fromClamped);
    const y2 = depthToY(toClamped);
    const h = Math.max(2, roundClean(y2 - y1, 2));
    const spec = resolveAbgeLithology(layer.lithology);
    const fillAttr = spec ? `url(#${escapeXmlStrict(spec.hatchPatternId)})` : '#64748b';
    const strokeAttr = spec ? escapeXmlStrict(spec.strokeHex) : '#334155';
    const labelText = spec
      ? `${spec.abgeSymbolCode} ${spec.labelPtBr}`
      : String(layer.lithology);
    const descText = layer.description?.trim()
      ? `${labelText}: ${layer.description.trim()}`
      : `${labelText} (${formatMetricCompact(layer.depthFromM, 1)}-${formatMetricCompact(layer.depthToM, 1)} m)`;
    const truncatedDesc = descText.length > 52 ? `${descText.slice(0, 49)}...` : descText;

    lithRects.push(
      `<rect x="${lithX}" y="${y1}" width="${lithW}" height="${h}" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="1"/>`,
    );
    if (h >= 14) {
      const midY = roundClean(y1 + h / 2 + 3.5, 2);
      lithRects.push(
        `<text x="${descX}" y="${midY}" font-size="10.5" fill="#e2e8f0">${escapeXmlStrict(truncatedDesc)}</text>`,
      );
    }
  }

  // NBR 15495-1 annular + pipe construction rectangles
  const constructionParts: string[] = [];

  // Borehole outline
  constructionParts.push(
    `<rect x="${wellColX}" y="${plotTopY}" width="${boreW}" height="${plotH}" fill="#1e293b" stroke="#64748b" stroke-width="1.2"/>`,
  );

  // Sanitary grout (top to bentonite seal start)
  const groutFrom =
    profileSpec.sanitaryGroutFromM !== undefined && Number.isFinite(profileSpec.sanitaryGroutFromM)
      ? Math.max(0, profileSpec.sanitaryGroutFromM)
      : 0;
  const groutTo =
    profileSpec.sanitaryGroutToM !== undefined && Number.isFinite(profileSpec.sanitaryGroutToM)
      ? Math.min(safeTotalDepthM, profileSpec.sanitaryGroutToM)
      : Math.max(0, Math.min(safeTotalDepthM, profileSpec.bentoniteSealFromM));
  if (groutTo > groutFrom) {
    const gy1 = depthToY(groutFrom);
    const gy2 = depthToY(groutTo);
    constructionParts.push(
      `<rect x="${wellColX + 1}" y="${gy1}" width="${boreW - 2}" height="${Math.max(2, roundClean(gy2 - gy1, 2))}" fill="url(#nbr-pat-grout)"/>`,
    );
  }

  // Bentonite sanitary seal
  if (
    Number.isFinite(profileSpec.bentoniteSealFromM) &&
    Number.isFinite(profileSpec.bentoniteSealToM) &&
    profileSpec.bentoniteSealToM > profileSpec.bentoniteSealFromM
  ) {
    const by1 = depthToY(Math.max(0, profileSpec.bentoniteSealFromM));
    const by2 = depthToY(Math.min(safeTotalDepthM, profileSpec.bentoniteSealToM));
    constructionParts.push(
      `<rect x="${wellColX + 1}" y="${by1}" width="${boreW - 2}" height="${Math.max(2, roundClean(by2 - by1, 2))}" fill="url(#nbr-pat-bentonite)" stroke="#1e293b" stroke-width="0.8"/>`,
    );
  }

  // Sand / gravel filter pack
  if (
    Number.isFinite(profileSpec.filterPackFromM) &&
    Number.isFinite(profileSpec.filterPackToM) &&
    profileSpec.filterPackToM > profileSpec.filterPackFromM
  ) {
    const fy1 = depthToY(Math.max(0, profileSpec.filterPackFromM));
    const fy2 = depthToY(Math.min(safeTotalDepthM, profileSpec.filterPackToM));
    constructionParts.push(
      `<rect x="${wellColX + 1}" y="${fy1}" width="${boreW - 2}" height="${Math.max(2, roundClean(fy2 - fy1, 2))}" fill="url(#nbr-pat-filterpack)" stroke="#8b6f38" stroke-width="0.8"/>`,
    );
  }

  // Protective concrete surface pad
  constructionParts.push(
    `<rect x="${wellColX - 10}" y="${roundClean(plotTopY - 8, 2)}" width="${boreW + 20}" height="10" rx="2" fill="#94a3b8" stroke="#cbd5e1" stroke-width="1"/>`,
  );

  // Blank riser casing (incl. stick-up above surface)
  if (
    Number.isFinite(profileSpec.casingTopM) &&
    Number.isFinite(profileSpec.casingBottomM) &&
    profileSpec.casingBottomM > profileSpec.casingTopM
  ) {
    const cy1 = depthToY(profileSpec.casingTopM);
    const cy2 = depthToY(Math.min(safeTotalDepthM, profileSpec.casingBottomM));
    constructionParts.push(
      `<rect x="${casingX}" y="${cy1}" width="${casingW}" height="${Math.max(4, roundClean(cy2 - cy1, 2))}" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.4"/>`,
    );
  }

  // Slotted screen section
  if (
    Number.isFinite(profileSpec.screenFromM) &&
    Number.isFinite(profileSpec.screenToM) &&
    profileSpec.screenToM > profileSpec.screenFromM
  ) {
    const sy1 = depthToY(Math.max(0, profileSpec.screenFromM));
    const sy2 = depthToY(Math.min(safeTotalDepthM, profileSpec.screenToM));
    constructionParts.push(
      `<rect x="${casingX}" y="${sy1}" width="${casingW}" height="${Math.max(4, roundClean(sy2 - sy1, 2))}" fill="url(#nbr-pat-screen)" stroke="#0d8a96" stroke-width="1.5"/>`,
    );
  }

  // Bottom sump cap
  if (
    Number.isFinite(profileSpec.screenToM) &&
    Number.isFinite(profileSpec.sumpBottomM) &&
    profileSpec.sumpBottomM >= profileSpec.screenToM
  ) {
    const uy1 = depthToY(Math.min(safeTotalDepthM, profileSpec.screenToM));
    const uy2 = depthToY(Math.min(safeTotalDepthM, profileSpec.sumpBottomM));
    constructionParts.push(
      `<rect x="${casingX}" y="${uy1}" width="${casingW}" height="${Math.max(4, roundClean(uy2 - uy1, 2))}" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.3"/>`,
    );
  }

  // Static water level (NA) line and inverted triangle marker
  let swlOverlay = '';
  if (
    swl !== undefined &&
    swl !== null &&
    Number.isFinite(swl) &&
    swl >= 0 &&
    swl <= safeTotalDepthM
  ) {
    const wy = depthToY(swl);
    const triX = wellColX + boreW + 10;
    swlOverlay =
      `<line x1="${lithX}" y1="${wy}" x2="${triX + 54}" y2="${wy}" stroke="#38bdf8" stroke-width="1.6" stroke-dasharray="5 3"/>` +
      `<polygon points="${triX},${roundClean(wy - 7, 2)} ${triX + 8},${roundClean(wy - 7, 2)} ${triX + 4},${wy}" fill="#38bdf8"/>` +
      `<text x="${triX + 12}" y="${roundClean(wy - 3, 2)}" font-size="10" font-weight="600" fill="#7dd3fc">NA ${escapeXmlStrict(formatMetricCompact(swl, 2))}m</text>`;
  }

  // Footer legend
  const legendY = svgH - footerH + 14;
  const legendItems: string[] = [
    `<rect x="20" y="${legendY}" width="14" height="12" fill="url(#nbr-pat-grout)" stroke="#64748b"/><text x="38" y="${legendY + 10}" font-size="10" fill="#cbd5e1">Cimentação</text>`,
    `<rect x="115" y="${legendY}" width="14" height="12" fill="url(#nbr-pat-bentonite)" stroke="#64748b"/><text x="133" y="${legendY + 10}" font-size="10" fill="#cbd5e1">Selo Bentonita</text>`,
    `<rect x="228" y="${legendY}" width="14" height="12" fill="url(#nbr-pat-filterpack)" stroke="#8b6f38"/><text x="246" y="${legendY + 10}" font-size="10" fill="#cbd5e1">Pré-filtro</text>`,
    `<rect x="315" y="${legendY}" width="14" height="12" fill="url(#nbr-pat-screen)" stroke="#0d8a96"/><text x="333" y="${legendY + 10}" font-size="10" fill="#cbd5e1">Seção Filtrante</text>`,
    `<rect x="432" y="${legendY}" width="14" height="12" fill="#e2e8f0" stroke="#0f172a"/><text x="450" y="${legendY + 10}" font-size="10" fill="#cbd5e1">Revestimento</text>`,
    `<line x1="538" y1="${legendY + 6}" x2="554" y2="${legendY + 6}" stroke="#38bdf8" stroke-width="2" stroke-dasharray="4 2"/><text x="558" y="${legendY + 10}" font-size="10" fill="#7dd3fc">Nível d&apos;Água (NA)</text>`,
  ];

  const footerInfoY = legendY + 34;
  const issueNote = ok
    ? `Validação NBR 15495-1 aprovada | Filtro: ${formatMetricCompact(profileSpec.screenFromM, 2)}-${formatMetricCompact(profileSpec.screenToM, 2)} m | Transmissividade: ${transText} | Datum: ${datumRaw}`
    : `Pendências NBR 15495-1 (${allErrors.length}): ${allErrors
        .slice(0, 2)
        .map((e) => e.code)
        .join(', ')}`;

  const svgMarkup = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}" role="img" aria-label="Perfil Construtivo de Poço NBR 15495-1 ${wellIdEsc}">`,
    `<defs>${patternDefs.join('')}</defs>`,
    `<rect x="0" y="0" width="${svgW}" height="${svgH}" rx="10" fill="#0b1218" stroke="#253646" stroke-width="1.5"/>`,
    // Header
    `<rect x="12" y="10" width="${svgW - 24}" height="${headerH - 10}" rx="8" fill="#121b23" stroke="#253646" stroke-width="1"/>`,
    `<text x="24" y="33" font-family="system-ui, sans-serif" font-size="14" font-weight="700" fill="#eef6f8">Perfil Construtivo NBR 15495-1: ${wellTitleEsc}</text>`,
    `<text x="24" y="54" font-family="system-ui, sans-serif" font-size="11" fill="#93acc0">ID: ${wellIdEsc} | Boca: ${escapeXmlStrict(groundElevText)} | Prof.: ${escapeXmlStrict(formatMetricCompact(safeTotalDepthM, 2))} m | NA: ${escapeXmlStrict(swlText)} | T: ${escapeXmlStrict(transText)}</text>`,
    `<rect x="${svgW - 196}" y="22" width="172" height="26" rx="13" fill="${statusBg}" stroke="${statusStroke}" stroke-width="1"/>`,
    `<text x="${svgW - 110}" y="39" text-anchor="middle" font-family="system-ui, sans-serif" font-size="10.5" font-weight="700" fill="#eef6f8">${escapeXmlStrict(statusText)}</text>`,
    // Column Titles
    `<text x="${rulerX - 4}" y="${headerH + 18}" text-anchor="end" font-family="system-ui, sans-serif" font-size="10.5" font-weight="700" fill="#93acc0">Prof.</text>`,
    `<text x="${lithX + lithW / 2}" y="${headerH + 18}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="10.5" font-weight="700" fill="#93acc0">Litologia ABGE (${usedLithologies.size})</text>`,
    `<text x="${wellColX + boreW / 2}" y="${headerH + 18}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="10.5" font-weight="700" fill="#93acc0">Perfil Construtivo</text>`,
    `<text x="${descX}" y="${headerH + 18}" font-family="system-ui, sans-serif" font-size="10.5" font-weight="700" fill="#93acc0">Descrição Litológica e Intervalos</text>`,
    // Surface line
    `<line x1="${rulerX}" y1="${plotTopY}" x2="${svgW - 20}" y2="${plotTopY}" stroke="#4ad6a5" stroke-width="1" stroke-dasharray="3 3"/>`,
    // Ruler vertical line + ticks
    `<line x1="${rulerX}" y1="${plotTopY}" x2="${rulerX}" y2="${plotBottomY}" stroke="#64748b" stroke-width="1.2"/>`,
    ...rulerTicks,
    // Lithology & construction
    ...lithRects,
    ...constructionParts,
    swlOverlay,
    // Footer box
    `<rect x="12" y="${svgH - footerH}" width="${svgW - 24}" height="${footerH - 10}" rx="8" fill="#121b23" stroke="#253646" stroke-width="1"/>`,
    ...legendItems,
    `<text x="20" y="${footerInfoY}" font-family="system-ui, sans-serif" font-size="10.5" fill="#93acc0">${escapeXmlStrict(issueNote)}</text>`,
    '</svg>',
  ].join('');

  return Object.freeze({
    ok,
    svgMarkup,
    issues: allIssues,
    errors: allErrors,
    warnings: allWarnings,
    depthM: safeTotalDepthM,
    lithologyCount: profileSpec.lithologyLayers.length,
    validation: baseValidation,
  });
}
