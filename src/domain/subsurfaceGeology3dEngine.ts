// AGPL-3.0-only — Clean-room 3D complex subsurface geology domain engine (AT-158).
// Pure deterministic browser + Node 22 TypeScript: zero Three.js imports, zero Node built-ins,
// 100% universal taxonomy abstraction (USCS, ISO 14688, ABNT, ASTM, and user CUSTOM classes).

import type { TwinElement } from '../contracts/types.ts';

// ---------------------------------------------------------------------------
// 1. Universal Lithology Taxonomy & Petrophysical Catalog
// ---------------------------------------------------------------------------

export type LithologyTaxonomy = 'USCS' | 'ISO_14688' | 'ABNT' | 'ASTM' | 'CUSTOM';

export type AquiferRole =
  | 'vadose'
  | 'unconfined'
  | 'confined'
  | 'semi_confined'
  | 'perched'
  | 'aquitard'
  | 'fractured_rock'
  | 'karst';

export type LithologyHatchPattern =
  | 'fill_cross'
  | 'dots_fine'
  | 'dots_coarse'
  | 'dots_gravel'
  | 'silt_dash'
  | 'clay_horizontal'
  | 'clay_dense'
  | 'organic_peat'
  | 'saprolite_wave'
  | 'sandstone_brick'
  | 'karst_limestone'
  | 'crystalline_plus';

export interface HydraulicConductivityTensor {
  readonly kxMPerDay: number;
  readonly kyMPerDay: number;
  readonly kzMPerDay: number;
}

export interface LithologySpec {
  readonly code: string;
  readonly displayName: string;
  readonly taxonomy: LithologyTaxonomy;
  readonly uscsCode: string;
  readonly iso14688Code: string;
  readonly abntCode: string;
  readonly astmCode: string;
  readonly kxMPerDay: number;
  readonly kyMPerDay: number;
  readonly kzMPerDay: number;
  readonly effectivePorosity: number;
  readonly bulkDensityKgM3: number;
  readonly retardationFactor: number;
  readonly aquiferRole: AquiferRole;
  readonly colorHex: string;
  readonly hatchPattern: LithologyHatchPattern;
  readonly aliases: readonly string[];
}

export interface ResolveLithologyOptions {
  readonly taxonomy?: LithologyTaxonomy;
  readonly customCatalog?: readonly LithologySpec[];
}

export interface CustomLithologyInput {
  readonly code: string;
  readonly displayName: string;
  readonly kxMPerDay: number;
  readonly kyMPerDay?: number;
  readonly kzMPerDay?: number;
  readonly effectivePorosity?: number;
  readonly bulkDensityKgM3?: number;
  readonly retardationFactor?: number;
  readonly aquiferRole?: AquiferRole;
  readonly colorHex?: string;
  readonly hatchPattern?: LithologyHatchPattern;
  readonly uscsCode?: string;
  readonly iso14688Code?: string;
  readonly abntCode?: string;
  readonly astmCode?: string;
  readonly aliases?: readonly string[];
}

function freezeLithology(spec: LithologySpec): LithologySpec {
  return Object.freeze({
    ...spec,
    aliases: Object.freeze([...spec.aliases]),
  });
}

export const UNIVERSAL_LITHOLOGY_CATALOG: readonly LithologySpec[] = Object.freeze([
  freezeLithology({
    code: 'ENGINEERED_FILL',
    displayName: 'Engineered Fill / Anthropic Cover',
    taxonomy: 'USCS',
    uscsCode: 'FILL',
    iso14688Code: 'MG',
    abntCode: 'AT',
    astmCode: 'ASTM-FILL',
    kxMPerDay: 2.4,
    kyMPerDay: 2.1,
    kzMPerDay: 0.45,
    effectivePorosity: 0.28,
    bulkDensityKgM3: 1680,
    retardationFactor: 1.35,
    aquiferRole: 'vadose',
    colorHex: '#b48a60',
    hatchPattern: 'fill_cross',
    aliases: ['fill', 'aterro', 'made_ground', 'anthropic_fill', 'compacted_fill'],
  }),
  freezeLithology({
    code: 'ALLUVIAL_SAND',
    displayName: 'Alluvial Medium-to-Coarse Sand',
    taxonomy: 'USCS',
    uscsCode: 'SP',
    iso14688Code: 'Sa',
    abntCode: 'AR',
    astmCode: 'ASTM-SP',
    kxMPerDay: 18.5,
    kyMPerDay: 16.0,
    kzMPerDay: 4.2,
    effectivePorosity: 0.32,
    bulkDensityKgM3: 1750,
    retardationFactor: 1.15,
    aquiferRole: 'unconfined',
    colorHex: '#d9b56c',
    hatchPattern: 'dots_coarse',
    aliases: ['sand', 'areia', 'alluvial_sand', 'clean_sand', 'aquifer_sand'],
  }),
  freezeLithology({
    code: 'GRAVELLY_SAND',
    displayName: 'Gravelly Sand / High-Permeability Channel',
    taxonomy: 'USCS',
    uscsCode: 'SW-GW',
    iso14688Code: 'grSa',
    abntCode: 'ARP',
    astmCode: 'ASTM-SW',
    kxMPerDay: 65.0,
    kyMPerDay: 54.0,
    kzMPerDay: 18.0,
    effectivePorosity: 0.34,
    bulkDensityKgM3: 1880,
    retardationFactor: 1.05,
    aquiferRole: 'unconfined',
    colorHex: '#e5c687',
    hatchPattern: 'dots_gravel',
    aliases: ['gravel', 'gravelly_sand', 'cascalho', 'pedregulho', 'sw', 'gw'],
  }),
  freezeLithology({
    code: 'SILTY_SAND',
    displayName: 'Silty Sand',
    taxonomy: 'USCS',
    uscsCode: 'SM',
    iso14688Code: 'siSa',
    abntCode: 'ARS',
    astmCode: 'ASTM-SM',
    kxMPerDay: 4.2,
    kyMPerDay: 3.8,
    kzMPerDay: 0.85,
    effectivePorosity: 0.25,
    bulkDensityKgM3: 1790,
    retardationFactor: 1.65,
    aquiferRole: 'semi_confined',
    colorHex: '#c8a974',
    hatchPattern: 'dots_fine',
    aliases: ['silty_sand', 'areia_siltosa', 'sm'],
  }),
  freezeLithology({
    code: 'SANDY_SILT',
    displayName: 'Sandy Silt',
    taxonomy: 'USCS',
    uscsCode: 'ML',
    iso14688Code: 'saSi',
    abntCode: 'SIA',
    astmCode: 'ASTM-ML',
    kxMPerDay: 0.65,
    kyMPerDay: 0.58,
    kzMPerDay: 0.14,
    effectivePorosity: 0.2,
    bulkDensityKgM3: 1820,
    retardationFactor: 2.2,
    aquiferRole: 'semi_confined',
    colorHex: '#a59e7d',
    hatchPattern: 'silt_dash',
    aliases: ['silt', 'silte', 'sandy_silt', 'silte_arenoso', 'ml'],
  }),
  freezeLithology({
    code: 'SOFT_CLAY',
    displayName: 'Soft Silty Clay',
    taxonomy: 'USCS',
    uscsCode: 'CL',
    iso14688Code: 'Cl-soft',
    abntCode: 'AGM',
    astmCode: 'ASTM-CL',
    kxMPerDay: 0.015,
    kyMPerDay: 0.014,
    kzMPerDay: 0.0025,
    effectivePorosity: 0.12,
    bulkDensityKgM3: 1620,
    retardationFactor: 4.5,
    aquiferRole: 'aquitard',
    colorHex: '#7d8a96',
    hatchPattern: 'clay_horizontal',
    aliases: ['soft_clay', 'argila_mole', 'clay', 'argila', 'cl'],
  }),
  freezeLithology({
    code: 'STIFF_CLAY_AQUITARD',
    displayName: 'Stiff High-Plasticity Clay Aquitard',
    taxonomy: 'USCS',
    uscsCode: 'CH',
    iso14688Code: 'Cl-stiff',
    abntCode: 'AGR',
    astmCode: 'ASTM-CH',
    kxMPerDay: 0.0018,
    kyMPerDay: 0.0016,
    kzMPerDay: 0.0003,
    effectivePorosity: 0.07,
    bulkDensityKgM3: 1920,
    retardationFactor: 6.8,
    aquiferRole: 'aquitard',
    colorHex: '#596673',
    hatchPattern: 'clay_dense',
    aliases: ['stiff_clay', 'aquitard', 'argila_rija', 'aquitarde', 'ch', 'clay_lens'],
  }),
  freezeLithology({
    code: 'PEAT_ORGANIC',
    displayName: 'Organic Peat / Marsh Soil',
    taxonomy: 'USCS',
    uscsCode: 'Pt',
    iso14688Code: 'Or-Pt',
    abntCode: 'TU',
    astmCode: 'ASTM-PT',
    kxMPerDay: 0.35,
    kyMPerDay: 0.3,
    kzMPerDay: 0.05,
    effectivePorosity: 0.42,
    bulkDensityKgM3: 1180,
    retardationFactor: 11.5,
    aquiferRole: 'perched',
    colorHex: '#4f4338',
    hatchPattern: 'organic_peat',
    aliases: ['peat', 'turfa', 'organic', 'solo_organico', 'pt'],
  }),
  freezeLithology({
    code: 'WEATHERED_SAPROLITE',
    displayName: 'Weathered Saprolite / Residual Soil',
    taxonomy: 'USCS',
    uscsCode: 'MH-SM',
    iso14688Code: 'sapSiSa',
    abntCode: 'SP',
    astmCode: 'ASTM-SAP',
    kxMPerDay: 1.15,
    kyMPerDay: 0.92,
    kzMPerDay: 0.28,
    effectivePorosity: 0.21,
    bulkDensityKgM3: 1850,
    retardationFactor: 2.8,
    aquiferRole: 'semi_confined',
    colorHex: '#a36f52',
    hatchPattern: 'saprolite_wave',
    aliases: ['saprolite', 'saprolito', 'residual', 'alteracao', 'mh'],
  }),
  freezeLithology({
    code: 'FRACTURED_SANDSTONE',
    displayName: 'Fractured Sedimentary Sandstone',
    taxonomy: 'USCS',
    uscsCode: 'R-SS',
    iso14688Code: 'Sst-fr',
    abntCode: 'AREN',
    astmCode: 'ASTM-SST',
    kxMPerDay: 7.5,
    kyMPerDay: 4.1,
    kzMPerDay: 1.6,
    effectivePorosity: 0.14,
    bulkDensityKgM3: 2320,
    retardationFactor: 1.5,
    aquiferRole: 'fractured_rock',
    colorHex: '#9c7853',
    hatchPattern: 'sandstone_brick',
    aliases: ['sandstone', 'arenito', 'fractured_sandstone', 'sedimentary_rock'],
  }),
  freezeLithology({
    code: 'KARST_LIMESTONE',
    displayName: 'Karstified Carbonate Limestone',
    taxonomy: 'USCS',
    uscsCode: 'R-LS',
    iso14688Code: 'Lst-ka',
    abntCode: 'CALC',
    astmCode: 'ASTM-LST',
    kxMPerDay: 48.0,
    kyMPerDay: 22.0,
    kzMPerDay: 14.0,
    effectivePorosity: 0.11,
    bulkDensityKgM3: 2480,
    retardationFactor: 1.1,
    aquiferRole: 'karst',
    colorHex: '#8d9fa8',
    hatchPattern: 'karst_limestone',
    aliases: ['karst', 'limestone', 'calcario', 'carbonate', 'carste'],
  }),
  freezeLithology({
    code: 'CRYSTALLINE_BEDROCK',
    displayName: 'Crystalline Bedrock (Granite / Gneiss)',
    taxonomy: 'USCS',
    uscsCode: 'R-GR',
    iso14688Code: 'Gr-cr',
    abntCode: 'GRAN',
    astmCode: 'ASTM-CR',
    kxMPerDay: 0.12,
    kyMPerDay: 0.08,
    kzMPerDay: 0.03,
    effectivePorosity: 0.025,
    bulkDensityKgM3: 2660,
    retardationFactor: 1.8,
    aquiferRole: 'fractured_rock',
    colorHex: '#525866',
    hatchPattern: 'crystalline_plus',
    aliases: ['bedrock', 'granite', 'granito', 'gnaisse', 'rocha', 'cristalino'],
  }),
]);

function normalizeToken(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function round6(value: number): number {
  const rounded = Math.round(value * 1_000_000) / 1_000_000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function createCustomLithologySpec(input: CustomLithologyInput): LithologySpec {
  const cleanCode = input.code.trim().toUpperCase() || 'CUSTOM_UNIT';
  const kx = Math.max(1e-7, Number.isFinite(input.kxMPerDay) ? input.kxMPerDay : 1.0);
  const ky = Math.max(1e-7, Number.isFinite(input.kyMPerDay ?? kx) ? (input.kyMPerDay ?? kx) : kx);
  const kz = Math.max(
    1e-7,
    Number.isFinite(input.kzMPerDay ?? kx * 0.25) ? (input.kzMPerDay ?? kx * 0.25) : kx * 0.25,
  );
  return freezeLithology({
    code: cleanCode,
    displayName: input.displayName.trim() || cleanCode,
    taxonomy: 'CUSTOM',
    uscsCode: input.uscsCode?.trim() || cleanCode,
    iso14688Code: input.iso14688Code?.trim() || cleanCode,
    abntCode: input.abntCode?.trim() || cleanCode,
    astmCode: input.astmCode?.trim() || cleanCode,
    kxMPerDay: round6(kx),
    kyMPerDay: round6(ky),
    kzMPerDay: round6(kz),
    effectivePorosity: round6(clamp(input.effectivePorosity ?? 0.22, 0.001, 0.85)),
    bulkDensityKgM3: round6(clamp(input.bulkDensityKgM3 ?? 1800, 500, 3500)),
    retardationFactor: round6(clamp(input.retardationFactor ?? 1.5, 1.0, 100.0)),
    aquiferRole: input.aquiferRole ?? 'semi_confined',
    colorHex: /^#[0-9a-fA-F]{6}$/.test(input.colorHex ?? '') ? input.colorHex! : '#8c8f96',
    hatchPattern: input.hatchPattern ?? 'dots_fine',
    aliases: input.aliases ?? [normalizeToken(cleanCode)],
  });
}

function matchesTaxonomyCode(
  spec: LithologySpec,
  normalizedQuery: string,
  taxonomy: LithologyTaxonomy,
): boolean {
  if (taxonomy === 'USCS') return normalizeToken(spec.uscsCode) === normalizedQuery;
  if (taxonomy === 'ISO_14688') return normalizeToken(spec.iso14688Code) === normalizedQuery;
  if (taxonomy === 'ABNT') return normalizeToken(spec.abntCode) === normalizedQuery;
  if (taxonomy === 'ASTM') return normalizeToken(spec.astmCode) === normalizedQuery;
  return normalizeToken(spec.code) === normalizedQuery;
}

function matchesAnyLithologyIdentifier(spec: LithologySpec, normalizedQuery: string): boolean {
  if (
    normalizeToken(spec.code) === normalizedQuery ||
    normalizeToken(spec.uscsCode) === normalizedQuery ||
    normalizeToken(spec.iso14688Code) === normalizedQuery ||
    normalizeToken(spec.abntCode) === normalizedQuery ||
    normalizeToken(spec.astmCode) === normalizedQuery ||
    normalizeToken(spec.displayName) === normalizedQuery
  ) {
    return true;
  }
  return spec.aliases.some((alias) => normalizeToken(alias) === normalizedQuery);
}

export function resolveLithologySpec(
  queryCode: string,
  options?: ResolveLithologyOptions,
): LithologySpec {
  const normalized = normalizeToken(queryCode);
  const customCatalog = options?.customCatalog ?? [];
  const requestedTaxonomy = options?.taxonomy;

  if (normalized.length > 0) {
    // 1. User-defined custom lithologies take precedence
    for (const custom of customCatalog) {
      if (matchesAnyLithologyIdentifier(custom, normalized)) {
        return custom;
      }
    }

    // 2. Exact match within requested taxonomy first
    if (requestedTaxonomy && requestedTaxonomy !== 'CUSTOM') {
      for (const spec of UNIVERSAL_LITHOLOGY_CATALOG) {
        if (matchesTaxonomyCode(spec, normalized, requestedTaxonomy)) {
          return spec;
        }
      }
    }

    // 3. Universal canonical code, cross-taxonomy code, or alias exact match
    for (const spec of UNIVERSAL_LITHOLOGY_CATALOG) {
      if (matchesAnyLithologyIdentifier(spec, normalized)) {
        return spec;
      }
    }

    // 4. Substring keyword match against aliases & display names
    for (const spec of UNIVERSAL_LITHOLOGY_CATALOG) {
      if (
        normalizeToken(spec.displayName).includes(normalized) ||
        spec.aliases.some((alias) => normalized.includes(normalizeToken(alias)))
      ) {
        return spec;
      }
    }

    // 5. Explicit CUSTOM taxonomy fallback produces a valid frozen custom unit
    if (requestedTaxonomy === 'CUSTOM') {
      return createCustomLithologySpec({
        code: queryCode.trim().toUpperCase(),
        displayName: queryCode.trim(),
        kxMPerDay: 1.0,
      });
    }
  }

  // Safe default: Silty Sand (index 3 in UNIVERSAL_LITHOLOGY_CATALOG)
  return UNIVERSAL_LITHOLOGY_CATALOG[3]!;
}

// ---------------------------------------------------------------------------
// 2. 3D Geological Faults — Plane Math, Throw Field & Intersection Detection
// ---------------------------------------------------------------------------

export type GeologicalFaultType = 'normal' | 'reverse' | 'strike_slip' | 'oblique';

export type FaultHydraulicBehavior = 'barrier' | 'conduit' | 'neutral';

export interface GeologicalFault3D {
  readonly id: string;
  readonly name: string;
  readonly faultType: GeologicalFaultType;
  readonly centerX: number;
  readonly centerY: number;
  readonly topElevationM: number;
  readonly bottomElevationM: number;
  readonly strikeAzimuthDeg: number;
  readonly dipDeg: number; // 15..90 deg (90 = vertical)
  readonly lengthM: number;
  readonly throwM: number; // vertical displacement magnitude (m)
  readonly lateralSlipM: number;
  readonly damageZoneWidthM: number;
  readonly hydraulicBehavior: FaultHydraulicBehavior;
  readonly transmissivityMultiplier: number; // <1 barrier, >1 conduit, 1 neutral
}

export interface Vec3Tuple {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface FaultClassificationResult {
  readonly faultId: string;
  readonly wall: 'hanging_wall' | 'footwall' | 'fault_core';
  readonly signedDistanceM: number;
  readonly alongStrikeM: number;
  readonly withinStrikeLength: boolean;
  readonly withinVerticalExtent: boolean;
  readonly inDamageZone: boolean;
  readonly planeNormal: Vec3Tuple;
  readonly strikeVector: Vec3Tuple;
}

interface FaultFrameVectors {
  readonly zMid: number;
  readonly strikeVec: Vec3Tuple;
  readonly downDipVec: Vec3Tuple;
  readonly normal: Vec3Tuple; // points into hanging wall
}

export function computeFaultFrameVectors(fault: GeologicalFault3D): FaultFrameVectors {
  const strikeRad = degToRad(fault.strikeAzimuthDeg);
  const dipRad = degToRad(clamp(fault.dipDeg, 15, 90));
  const sinS = Math.sin(strikeRad);
  const cosS = Math.cos(strikeRad);
  const sinD = Math.sin(dipRad);
  const cosD = Math.cos(dipRad);

  // Local ENU (+x East, +y North, +z Up); strike azimuth clockwise from North (+y).
  // Dip direction (right-hand rule, 90° clockwise from strike) = (cosS, -sinS, 0).
  const strikeVec: Vec3Tuple = Object.freeze({ x: sinS, y: cosS, z: 0 });
  const downDipVec: Vec3Tuple = Object.freeze({
    x: cosS * cosD,
    y: -sinS * cosD,
    z: -sinD,
  });
  const normal: Vec3Tuple = Object.freeze({
    x: cosS * sinD,
    y: -sinS * sinD,
    z: cosD,
  });

  return {
    zMid: (fault.topElevationM + fault.bottomElevationM) * 0.5,
    strikeVec,
    downDipVec,
    normal,
  };
}

export function classifyPointRelativeToFault(
  fault: GeologicalFault3D,
  x: number,
  y: number,
  z: number,
): FaultClassificationResult {
  const frame = computeFaultFrameVectors(fault);
  const dx = x - fault.centerX;
  const dy = y - fault.centerY;
  const dz = z - frame.zMid;

  const signedDistanceM = dx * frame.normal.x + dy * frame.normal.y + dz * frame.normal.z;
  const alongStrikeM = dx * frame.strikeVec.x + dy * frame.strikeVec.y;
  const halfLen = Math.max(0.5, fault.lengthM * 0.5);
  const halfDamage = Math.max(0.1, fault.damageZoneWidthM * 0.5);
  const minZ = Math.min(fault.bottomElevationM, fault.topElevationM);
  const maxZ = Math.max(fault.bottomElevationM, fault.topElevationM);

  const withinStrikeLength = Math.abs(alongStrikeM) <= halfLen;
  const withinVerticalExtent = z >= minZ && z <= maxZ;
  const inDamageZone =
    withinStrikeLength && withinVerticalExtent && Math.abs(signedDistanceM) <= halfDamage;

  const wall: 'hanging_wall' | 'footwall' | 'fault_core' =
    Math.abs(signedDistanceM) <= 1e-4
      ? 'fault_core'
      : signedDistanceM > 0
        ? 'hanging_wall'
        : 'footwall';

  return Object.freeze({
    faultId: fault.id,
    wall,
    signedDistanceM: round6(signedDistanceM),
    alongStrikeM: round6(alongStrikeM),
    withinStrikeLength,
    withinVerticalExtent,
    inDamageZone,
    planeNormal: frame.normal,
    strikeVector: frame.strikeVec,
  });
}

function smoothTipTaper(absAlongStrike: number, halfLength: number): number {
  if (absAlongStrike <= halfLength) return 1;
  const outer = halfLength * 1.3;
  if (absAlongStrike >= outer) return 0;
  const t = (absAlongStrike - halfLength) / Math.max(1e-6, outer - halfLength);
  return 1 - t * t * (3 - 2 * t);
}

function signedFaultThrowMeters(fault: GeologicalFault3D): number {
  const mag = Number.isFinite(fault.throwM) ? fault.throwM : 0;
  if (fault.faultType === 'normal') return -Math.abs(mag);
  if (fault.faultType === 'reverse') return Math.abs(mag);
  if (fault.faultType === 'strike_slip') return 0;
  return mag; // oblique preserves explicit sign
}

/**
 * Evaluates cumulative smooth watertight stratigraphic vertical offset (meters) caused by all
 * 3D faults at plan coordinates (x, y). Hanging wall drops on normal faults and rises on reverse
 * faults via a smooth logistic transition across each fault's damageZoneWidthM.
 */
export function computeTotalFaultVerticalOffset(
  faults: readonly GeologicalFault3D[],
  x: number,
  y: number,
  referenceZ?: number,
): number {
  let total = 0;
  for (const fault of faults) {
    const signedThrow = signedFaultThrowMeters(fault);
    if (Math.abs(signedThrow) < 1e-9) continue;

    const frame = computeFaultFrameVectors(fault);
    const dx = x - fault.centerX;
    const dy = y - fault.centerY;
    const dz = referenceZ !== undefined && Number.isFinite(referenceZ) ? referenceZ - frame.zMid : 0;

    const alongStrike = dx * frame.strikeVec.x + dy * frame.strikeVec.y;
    const taper = smoothTipTaper(Math.abs(alongStrike), Math.max(0.5, fault.lengthM * 0.5));
    if (taper <= 0) continue;

    const signedDist = dx * frame.normal.x + dy * frame.normal.y + dz * frame.normal.z;
    const halfWidth = Math.max(0.25, fault.damageZoneWidthM * 0.5);
    const steepness = 4.0 / halfWidth;
    const exponent = clamp(-steepness * signedDist, -40, 40);
    const logistic = 1 / (1 + Math.exp(exponent)); // 0 on footwall, 1 on hanging wall

    total += (logistic - 0.5) * signedThrow * taper;
  }
  return round6(total);
}

// ---------------------------------------------------------------------------
// 3. Complex 3D Stratigraphic Horizons & Discontinuous Pinch-Out Lenses
// ---------------------------------------------------------------------------

export interface HorizonControlPoint {
  readonly x: number;
  readonly y: number;
  readonly topElevationM: number;
  readonly thicknessM: number;
}

export interface StratigraphicHorizon3D {
  readonly id: string;
  readonly name: string;
  readonly lithologyCode: string;
  readonly orderFromTop: number;
  readonly baseTopElevationM: number;
  readonly meanThicknessM: number;
  readonly dipDeg: number; // 0..65°
  readonly strikeAzimuthDeg: number; // 0..360° clockwise from North
  readonly foldAmplitudeM: number;
  readonly foldWavelengthM: number;
  readonly foldPhaseRad: number;
  readonly foldAxisAzimuthDeg: number;
  readonly unconformityErosionLevelM?: number;
  readonly aquiferRole: AquiferRole;
  readonly customAnisotropy?: HydraulicConductivityTensor;
  readonly controlPoints?: readonly HorizonControlPoint[];
}

export interface HorizonEvaluationResult {
  readonly horizonId: string;
  readonly topElevationM: number;
  readonly bottomElevationM: number;
  readonly thicknessM: number;
  readonly faultOffsetM: number;
  readonly effectiveLithologyCode: string;
  readonly isEroded: boolean;
}

export interface GeologicalLens3D {
  readonly id: string;
  readonly name: string;
  readonly lithologyCode: string;
  readonly centerX: number;
  readonly centerY: number;
  readonly centerElevationM: number;
  readonly semiAxisXM: number;
  readonly semiAxisYM: number;
  readonly maxThicknessM: number;
  readonly azimuthDeg: number;
  readonly aquiferRole: AquiferRole;
}

export interface LensEvaluationResult {
  readonly lensId: string;
  readonly inside: boolean;
  readonly normalizedRadius: number;
  readonly thicknessM: number;
  readonly topElevationM: number;
  readonly bottomElevationM: number;
}

// ---------------------------------------------------------------------------
// 4. 3D Directional & Vertical Boreholes + Minimum Curvature Method
// ---------------------------------------------------------------------------

export interface BoreholeSurveyStation {
  readonly mdM: number;
  readonly inclinationDeg: number;
  readonly azimuthDeg: number;
}

export interface BoreholeCollar3D {
  readonly x: number;
  readonly y: number;
  readonly elevationM: number;
}

export interface BoreholeTrajectoryPoint {
  readonly mdM: number;
  readonly eastM: number;
  readonly northM: number;
  readonly tvdM: number;
  readonly elevationM: number;
  readonly inclinationDeg: number;
  readonly azimuthDeg: number;
  readonly doglegSeverityDegPer30m: number;
}

export interface BoreholeLithologyInterval {
  readonly topMdM: number;
  readonly bottomMdM: number;
  readonly lithologyCode: string;
  readonly notes?: string;
}

export interface WellConstructiveProfile {
  readonly casingDiameterMm: number;
  readonly bentoniteSealTopM: number;
  readonly bentoniteSealBottomM: number;
  readonly sandpackTopM: number;
  readonly sandpackBottomM: number;
  readonly screenTopM: number;
  readonly screenBottomM: number;
  readonly staticWaterLevelDepthM: number;
  readonly dynamicWaterLevelDepthM?: number;
}

export interface DirectionalBorehole3D {
  readonly id: string;
  readonly name: string;
  readonly collarX: number;
  readonly collarY: number;
  readonly collarElevationM: number;
  readonly totalDepthMdM: number;
  readonly surveyStations: readonly BoreholeSurveyStation[];
  readonly lithologyIntervals: readonly BoreholeLithologyInterval[];
  readonly construction: WellConstructiveProfile;
  readonly elementId?: string;
}

/**
 * Integrates borehole directional survey stations via the exact Minimum Curvature Method:
 * computes dogleg angle beta, ratio factor RF = (2/beta)*tan(beta/2), incremental East/North/TVD,
 * true elevation, and Dogleg Severity (deg / 30 m).
 */
export function computeMinimumCurvatureTrajectory(
  collar: BoreholeCollar3D,
  stations: readonly BoreholeSurveyStation[],
): readonly BoreholeTrajectoryPoint[] {
  const validStations = stations
    .filter(
      (s) =>
        Number.isFinite(s.mdM) &&
        s.mdM >= 0 &&
        Number.isFinite(s.inclinationDeg) &&
        Number.isFinite(s.azimuthDeg),
    )
    .slice()
    .sort((a, b) => a.mdM - b.mdM);

  if (validStations.length === 0) {
    return Object.freeze([
      Object.freeze({
        mdM: 0,
        eastM: round6(collar.x),
        northM: round6(collar.y),
        tvdM: 0,
        elevationM: round6(collar.elevationM),
        inclinationDeg: 0,
        azimuthDeg: 0,
        doglegSeverityDegPer30m: 0,
      }),
    ]);
  }

  const ordered: BoreholeSurveyStation[] = [];
  const first = validStations[0]!;
  if (first.mdM > 1e-6) {
    ordered.push({ mdM: 0, inclinationDeg: first.inclinationDeg, azimuthDeg: first.azimuthDeg });
  }
  for (const s of validStations) {
    const prev = ordered[ordered.length - 1];
    if (prev && Math.abs(s.mdM - prev.mdM) <= 1e-6) {
      ordered[ordered.length - 1] = s;
    } else {
      ordered.push(s);
    }
  }

  const points: BoreholeTrajectoryPoint[] = [];
  let east = collar.x;
  let north = collar.y;
  let tvd = 0;

  const s0 = ordered[0]!;
  points.push(
    Object.freeze({
      mdM: round6(s0.mdM),
      eastM: round6(east),
      northM: round6(north),
      tvdM: 0,
      elevationM: round6(collar.elevationM),
      inclinationDeg: round6(clamp(s0.inclinationDeg, 0, 180)),
      azimuthDeg: round6(((s0.azimuthDeg % 360) + 360) % 360),
      doglegSeverityDegPer30m: 0,
    }),
  );

  for (let i = 1; i < ordered.length; i += 1) {
    const prev = ordered[i - 1]!;
    const curr = ordered[i]!;
    const dMd = curr.mdM - prev.mdM;
    if (dMd <= 0) continue;

    const i1 = degToRad(clamp(prev.inclinationDeg, 0, 180));
    const i2 = degToRad(clamp(curr.inclinationDeg, 0, 180));
    const a1 = degToRad(prev.azimuthDeg);
    const a2 = degToRad(curr.azimuthDeg);

    const cosBeta = clamp(
      Math.cos(i2 - i1) - Math.sin(i1) * Math.sin(i2) * (1 - Math.cos(a2 - a1)),
      -1,
      1,
    );
    const beta = Math.acos(cosBeta);
    const rf = beta < 1e-7 ? 1.0 : (2 / beta) * Math.tan(beta * 0.5);

    const dNorth = 0.5 * dMd * (Math.sin(i1) * Math.cos(a1) + Math.sin(i2) * Math.cos(a2)) * rf;
    const dEast = 0.5 * dMd * (Math.sin(i1) * Math.sin(a1) + Math.sin(i2) * Math.sin(a2)) * rf;
    const dTvd = 0.5 * dMd * (Math.cos(i1) + Math.cos(i2)) * rf;

    east += dEast;
    north += dNorth;
    tvd += dTvd;

    const dlsDegPer30m = ((beta * 180) / Math.PI) * (30 / dMd);

    points.push(
      Object.freeze({
        mdM: round6(curr.mdM),
        eastM: round6(east),
        northM: round6(north),
        tvdM: round6(tvd),
        elevationM: round6(collar.elevationM - tvd),
        inclinationDeg: round6(clamp(curr.inclinationDeg, 0, 180)),
        azimuthDeg: round6(((curr.azimuthDeg % 360) + 360) % 360),
        doglegSeverityDegPer30m: round6(dlsDegPer30m),
      }),
    );
  }

  return Object.freeze(points);
}

export function interpolateTrajectoryAtMd(
  trajectory: readonly BoreholeTrajectoryPoint[],
  mdM: number,
): BoreholeTrajectoryPoint {
  if (trajectory.length === 0) {
    return Object.freeze({
      mdM: 0,
      eastM: 0,
      northM: 0,
      tvdM: 0,
      elevationM: 0,
      inclinationDeg: 0,
      azimuthDeg: 0,
      doglegSeverityDegPer30m: 0,
    });
  }
  const first = trajectory[0]!;
  if (mdM <= first.mdM || trajectory.length === 1) return first;
  const last = trajectory[trajectory.length - 1]!;
  if (mdM >= last.mdM) return last;

  for (let i = 1; i < trajectory.length; i += 1) {
    const a = trajectory[i - 1]!;
    const b = trajectory[i]!;
    if (mdM >= a.mdM && mdM <= b.mdM) {
      const span = Math.max(1e-9, b.mdM - a.mdM);
      const t = (mdM - a.mdM) / span;
      return Object.freeze({
        mdM: round6(mdM),
        eastM: round6(a.eastM + (b.eastM - a.eastM) * t),
        northM: round6(a.northM + (b.northM - a.northM) * t),
        tvdM: round6(a.tvdM + (b.tvdM - a.tvdM) * t),
        elevationM: round6(a.elevationM + (b.elevationM - a.elevationM) * t),
        inclinationDeg: round6(a.inclinationDeg + (b.inclinationDeg - a.inclinationDeg) * t),
        azimuthDeg: round6(a.azimuthDeg + (b.azimuthDeg - a.azimuthDeg) * t),
        doglegSeverityDegPer30m: round6(b.doglegSeverityDegPer30m),
      });
    }
  }
  return last;
}

// ---------------------------------------------------------------------------
// 5. Potentiometric Surface, Plume Iso-Shells & Complete Subsurface Model
// ---------------------------------------------------------------------------

export interface PotentiometricSurfaceSpec {
  readonly referenceHeadM: number;
  readonly hydraulicGradient: number;
  readonly flowDirectionAzimuthDeg: number;
  readonly faultHeadDropScaleM: number;
}

export interface PotentiometricEvaluation {
  readonly headElevationM: number;
  readonly localGradient: number;
  readonly hydraulicFlowAzimuthDeg: number;
  readonly barrierStepDropM: number;
}

export interface PlumeSourceZone3D {
  readonly id: string;
  readonly name: string;
  readonly substanceKey: string;
  readonly centerX: number;
  readonly centerY: number;
  readonly centerElevationM: number;
  readonly peakConcentration: number;
  readonly unit?: string;
  readonly semiAxisAlongFlowM: number;
  readonly semiAxisTransverseM: number;
  readonly semiAxisVerticalM: number;
  readonly flowAzimuthDeg?: number;
}

export interface SubsurfaceDomainBounds2D {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

export interface SubsurfaceGeologyModel {
  readonly id: string;
  readonly name: string;
  readonly taxonomy: LithologyTaxonomy;
  readonly bounds: SubsurfaceDomainBounds2D;
  readonly datumElevationM: number;
  readonly horizons: readonly StratigraphicHorizon3D[];
  readonly lenses: readonly GeologicalLens3D[];
  readonly faults: readonly GeologicalFault3D[];
  readonly boreholes: readonly DirectionalBorehole3D[];
  readonly potentiometricSurface: PotentiometricSurfaceSpec;
  readonly plumeZones: readonly PlumeSourceZone3D[];
  readonly customLithologies: readonly LithologySpec[];
}

function computeHorizonStructuralTopM(
  horizon: StratigraphicHorizon3D,
  faults: readonly GeologicalFault3D[],
  x: number,
  y: number,
): { readonly topM: number; readonly faultOffsetM: number } {
  const strikeRad = degToRad(horizon.strikeAzimuthDeg);
  const dipRad = degToRad(clamp(horizon.dipDeg, 0, 65));
  // Right-hand rule dip direction = (cos(strike), -sin(strike))
  const uDip = x * Math.cos(strikeRad) - y * Math.sin(strikeRad);
  const dipOffset = -uDip * Math.tan(dipRad);

  let foldOffset = 0;
  if (
    Number.isFinite(horizon.foldAmplitudeM) &&
    Math.abs(horizon.foldAmplitudeM) > 1e-9 &&
    Number.isFinite(horizon.foldWavelengthM) &&
    horizon.foldWavelengthM > 1e-3
  ) {
    const axisRad = degToRad(horizon.foldAxisAzimuthDeg);
    const uFold = x * Math.cos(axisRad) - y * Math.sin(axisRad);
    foldOffset =
      horizon.foldAmplitudeM *
      Math.sin((2 * Math.PI * uFold) / horizon.foldWavelengthM + horizon.foldPhaseRad);
  }

  const preFaultTopM = horizon.baseTopElevationM + dipOffset + foldOffset;
  const faultOffsetM = computeTotalFaultVerticalOffset(faults, x, y, preFaultTopM);
  return {
    topM: preFaultTopM + faultOffsetM,
    faultOffsetM,
  };
}

const IDW_INFLUENCE_RADIUS_M = 55;

export function evaluateHorizonAt(
  model: SubsurfaceGeologyModel,
  horizonId: string,
  x: number,
  y: number,
): HorizonEvaluationResult {
  const horizon = model.horizons.find((h) => h.id === horizonId);
  if (!horizon) {
    throw new Error(`Stratigraphic horizon not found: ${horizonId}`);
  }

  const baseStruct = computeHorizonStructuralTopM(horizon, model.faults, x, y);
  let rawTop = baseStruct.topM;
  let rawThickness = Math.max(0.05, horizon.meanThicknessM);

  const cps = horizon.controlPoints;
  if (cps && cps.length > 0) {
    let exactMatch: HorizonControlPoint | null = null;
    let sumWeight = 1 / (IDW_INFLUENCE_RADIUS_M * IDW_INFLUENCE_RADIUS_M);
    let weightedTopResidual = 0;
    let weightedThickResidual = 0;

    for (const cp of cps) {
      const distSq = (x - cp.x) * (x - cp.x) + (y - cp.y) * (y - cp.y);
      if (distSq <= 1e-10) {
        exactMatch = cp;
        break;
      }
      const cpStruct = computeHorizonStructuralTopM(horizon, model.faults, cp.x, cp.y);
      const topResidual = cp.topElevationM - cpStruct.topM;
      const thickResidual = cp.thicknessM - horizon.meanThicknessM;
      const w = 1 / distSq;
      sumWeight += w;
      weightedTopResidual += w * topResidual;
      weightedThickResidual += w * thickResidual;
    }

    if (exactMatch !== null) {
      rawTop = exactMatch.topElevationM;
      rawThickness = Math.max(0, exactMatch.thicknessM);
    } else {
      rawTop += weightedTopResidual / sumWeight;
      rawThickness = Math.max(0, rawThickness + weightedThickResidual / sumWeight);
    }
  }

  const rawBottom = rawTop - rawThickness;
  let finalTop = rawTop;
  let finalBottom = rawBottom;
  let isEroded = false;

  if (
    horizon.unconformityErosionLevelM !== undefined &&
    Number.isFinite(horizon.unconformityErosionLevelM) &&
    rawTop > horizon.unconformityErosionLevelM
  ) {
    isEroded = true;
    finalTop = horizon.unconformityErosionLevelM;
    finalBottom = Math.min(rawBottom, finalTop);
  }

  const finalThickness = Math.max(0, finalTop - finalBottom);
  const spec = resolveLithologySpec(horizon.lithologyCode, {
    taxonomy: model.taxonomy,
    customCatalog: model.customLithologies,
  });

  return Object.freeze({
    horizonId: horizon.id,
    topElevationM: round6(finalTop),
    bottomElevationM: round6(finalBottom),
    thicknessM: round6(finalThickness),
    faultOffsetM: round6(baseStruct.faultOffsetM),
    effectiveLithologyCode: spec.code,
    isEroded,
  });
}

export function evaluateLensAt(
  lens: GeologicalLens3D,
  x: number,
  y: number,
  faults?: readonly GeologicalFault3D[],
): LensEvaluationResult {
  const dx = x - lens.centerX;
  const dy = y - lens.centerY;
  const azRad = degToRad(lens.azimuthDeg);
  const cosA = Math.cos(azRad);
  const sinA = Math.sin(azRad);

  const lx = dx * cosA + dy * sinA;
  const ly = -dx * sinA + dy * cosA;
  const rx = Math.max(0.1, lens.semiAxisXM);
  const ry = Math.max(0.1, lens.semiAxisYM);
  const r2 = (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry);

  const faultShift =
    faults && faults.length > 0
      ? computeTotalFaultVerticalOffset(faults, x, y, lens.centerElevationM)
      : 0;
  const centerElev = lens.centerElevationM + faultShift;

  if (r2 >= 1) {
    return Object.freeze({
      lensId: lens.id,
      inside: false,
      normalizedRadius: round6(Math.sqrt(r2)),
      thicknessM: 0,
      topElevationM: round6(centerElev),
      bottomElevationM: round6(centerElev),
    });
  }

  const thicknessM = Math.max(0, lens.maxThicknessM) * (1 - r2);
  return Object.freeze({
    lensId: lens.id,
    inside: true,
    normalizedRadius: round6(Math.sqrt(r2)),
    thicknessM: round6(thicknessM),
    topElevationM: round6(centerElev + thicknessM * 0.5),
    bottomElevationM: round6(centerElev - thicknessM * 0.5),
  });
}

export function evaluatePotentiometricSurface(
  model: SubsurfaceGeologyModel,
  x: number,
  y: number,
): PotentiometricEvaluation {
  const spec = model.potentiometricSurface;
  const flowRad = degToRad(spec.flowDirectionAzimuthDeg);
  const fx = Math.sin(flowRad);
  const fy = Math.cos(flowRad);

  const regionalHead = spec.referenceHeadM - spec.hydraulicGradient * (x * fx + y * fy);
  let barrierStepDropM = 0;

  for (const fault of model.faults) {
    if (fault.hydraulicBehavior !== 'barrier' && fault.transmissivityMultiplier >= 0.5) continue;

    const frame = computeFaultFrameVectors(fault);
    const dx = x - fault.centerX;
    const dy = y - fault.centerY;
    const alongStrike = dx * frame.strikeVec.x + dy * frame.strikeVec.y;
    const taper = smoothTipTaper(Math.abs(alongStrike), Math.max(0.5, fault.lengthM * 0.5));
    if (taper <= 0) continue;

    const dotFlowNormal = fx * frame.normal.x + fy * frame.normal.y;
    if (Math.abs(dotFlowNormal) < 1e-4) continue;

    // Positive sFlow means down-gradient side of the barrier fault
    const signedDist = dx * frame.normal.x + dy * frame.normal.y;
    const sFlow = signedDist * Math.sign(dotFlowNormal);
    const halfWidth = Math.max(0.3, fault.damageZoneWidthM * 0.5);
    const logisticDown = 1 / (1 + Math.exp(clamp(-(4.0 / halfWidth) * sFlow, -40, 40)));
    const impedance = clamp(1 - fault.transmissivityMultiplier, 0.1, 0.995);
    const drop = spec.faultHeadDropScaleM * impedance * Math.abs(dotFlowNormal) * taper;
    barrierStepDropM += drop * (logisticDown - 0.5);
  }

  return Object.freeze({
    headElevationM: round6(regionalHead - barrierStepDropM),
    localGradient: round6(spec.hydraulicGradient),
    hydraulicFlowAzimuthDeg: round6(((spec.flowDirectionAzimuthDeg % 360) + 360) % 360),
    barrierStepDropM: round6(barrierStepDropM),
  });
}

// ---------------------------------------------------------------------------
// 6. 3D Fault Intersection Detector (Boreholes & Plume Zones)
// ---------------------------------------------------------------------------

export type FaultIntersectionRisk =
  | 'barrier_blocks_plume'
  | 'conduit_accelerates_migration'
  | 'well_screen_crosses_fault'
  | 'neutral_structural_crossing';

export interface FaultIntersectionRecord {
  readonly faultId: string;
  readonly faultName: string;
  readonly targetKind: 'borehole' | 'plume_zone';
  readonly targetId: string;
  readonly targetName: string;
  readonly mdM: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly hydraulicBehavior: FaultHydraulicBehavior;
  readonly riskClassification: FaultIntersectionRisk;
  readonly engineeringNote: string;
}

export function detectFaultIntersections(
  model: SubsurfaceGeologyModel,
  extraPlumes?: readonly PlumeSourceZone3D[],
): readonly FaultIntersectionRecord[] {
  const records: FaultIntersectionRecord[] = [];
  const allPlumes = extraPlumes ? [...model.plumeZones, ...extraPlumes] : model.plumeZones;

  // 1. Check every borehole trajectory segment against every 3D fault plane / damage zone
  for (const bh of model.boreholes) {
    const traj = computeMinimumCurvatureTrajectory(
      { x: bh.collarX, y: bh.collarY, elevationM: bh.collarElevationM },
      bh.surveyStations,
    );

    for (const fault of model.faults) {
      const halfDamage = Math.max(0.25, fault.damageZoneWidthM * 0.5);
      const halfLen = Math.max(0.5, fault.lengthM * 0.5) + halfDamage;
      const minZ = Math.min(fault.bottomElevationM, fault.topElevationM) - 0.5;
      const maxZ = Math.max(fault.bottomElevationM, fault.topElevationM) + 0.5;
      let recordedForPair = false;

      for (let i = 1; i < traj.length; i += 1) {
        const pA = traj[i - 1]!;
        const pB = traj[i]!;
        const cA = classifyPointRelativeToFault(fault, pA.eastM, pA.northM, pA.elevationM);
        const cB = classifyPointRelativeToFault(fault, pB.eastM, pB.northM, pB.elevationM);

        const crossesPlane = cA.signedDistanceM * cB.signedDistanceM <= 0;
        const entersDamage =
          Math.abs(cA.signedDistanceM) <= halfDamage || Math.abs(cB.signedDistanceM) <= halfDamage;
        if (!crossesPlane && !entersDamage) continue;

        let t = 0.5;
        if (crossesPlane && Math.abs(cA.signedDistanceM - cB.signedDistanceM) > 1e-9) {
          t = clamp(cA.signedDistanceM / (cA.signedDistanceM - cB.signedDistanceM), 0, 1);
        } else if (Math.abs(cA.signedDistanceM) < Math.abs(cB.signedDistanceM)) {
          t = 0;
        } else {
          t = 1;
        }

        const ix = pA.eastM + (pB.eastM - pA.eastM) * t;
        const iy = pA.northM + (pB.northM - pA.northM) * t;
        const iz = pA.elevationM + (pB.elevationM - pA.elevationM) * t;
        const imd = pA.mdM + (pB.mdM - pA.mdM) * t;

        const cHit = classifyPointRelativeToFault(fault, ix, iy, iz);
        if (Math.abs(cHit.alongStrikeM) > halfLen || iz < minZ || iz > maxZ) continue;

        const screenCrosses =
          imd >= bh.construction.screenTopM - halfDamage &&
          imd <= bh.construction.screenBottomM + halfDamage;

        let riskClassification: FaultIntersectionRisk;
        let engineeringNote: string;
        if (screenCrosses) {
          riskClassification = 'well_screen_crosses_fault';
          engineeringNote =
            `Borehole ${bh.name} filter screen (${bh.construction.screenTopM}–${bh.construction.screenBottomM} m MD) intersects ${fault.name} damage zone at ${round6(imd)} m MD (${fault.hydraulicBehavior}): verify annular bentonite seal integrity and cross-stratum short-circuiting.`;
        } else if (fault.hydraulicBehavior === 'conduit') {
          riskClassification = 'conduit_accelerates_migration';
          engineeringNote =
            `Borehole ${bh.name} intersects conductive fracture fault ${fault.name} (T×${fault.transmissivityMultiplier}) at ${round6(imd)} m MD: isolate interval with double-packer or dedicated multi-level piezometer.`;
        } else if (fault.hydraulicBehavior === 'barrier') {
          riskClassification = 'barrier_blocks_plume';
          engineeringNote =
            `Borehole ${bh.name} penetrates low-permeability gouge barrier ${fault.name} (T×${fault.transmissivityMultiplier}) at ${round6(imd)} m MD: avoid breaching hydraulic compartmentation across hanging wall and footwall.`;
        } else {
          riskClassification = 'neutral_structural_crossing';
          engineeringNote =
            `Borehole ${bh.name} crosses structural discontinuity ${fault.name} at ${round6(imd)} m MD: log shear fabric and core recovery.`;
        }

        records.push(
          Object.freeze({
            faultId: fault.id,
            faultName: fault.name,
            targetKind: 'borehole',
            targetId: bh.id,
            targetName: bh.name,
            mdM: round6(imd),
            x: round6(ix),
            y: round6(iy),
            z: round6(iz),
            hydraulicBehavior: fault.hydraulicBehavior,
            riskClassification,
            engineeringNote,
          }),
        );
        recordedForPair = true;
        break;
      }

      if (recordedForPair) continue;
    }
  }

  // 2. Check every plume / source zone against every 3D fault plane & damage zone
  for (const plume of allPlumes) {
    const rHoriz = Math.max(plume.semiAxisAlongFlowM, plume.semiAxisTransverseM);
    const rVert = Math.max(0.5, plume.semiAxisVerticalM);

    for (const fault of model.faults) {
      const cCenter = classifyPointRelativeToFault(
        fault,
        plume.centerX,
        plume.centerY,
        plume.centerElevationM,
      );
      const halfDamage = Math.max(0.25, fault.damageZoneWidthM * 0.5);
      const halfLen = Math.max(0.5, fault.lengthM * 0.5);
      const minZ = Math.min(fault.bottomElevationM, fault.topElevationM);
      const maxZ = Math.max(fault.bottomElevationM, fault.topElevationM);

      const effectiveNormalRadius = Math.hypot(
        rHoriz * Math.hypot(cCenter.planeNormal.x, cCenter.planeNormal.y),
        rVert * cCenter.planeNormal.z,
      );

      const strikeOverlaps = Math.abs(cCenter.alongStrikeM) <= halfLen + rHoriz;
      const vertOverlaps =
        plume.centerElevationM + rVert >= minZ && plume.centerElevationM - rVert <= maxZ;
      const planeOverlaps = Math.abs(cCenter.signedDistanceM) <= effectiveNormalRadius + halfDamage;

      if (!strikeOverlaps || !vertOverlaps || !planeOverlaps) continue;

      const ix = plume.centerX - cCenter.signedDistanceM * cCenter.planeNormal.x;
      const iy = plume.centerY - cCenter.signedDistanceM * cCenter.planeNormal.y;
      const iz = clamp(
        plume.centerElevationM - cCenter.signedDistanceM * cCenter.planeNormal.z,
        minZ,
        maxZ,
      );
      const depthBelowTop = Math.max(0, fault.topElevationM - iz);

      let riskClassification: FaultIntersectionRisk;
      let engineeringNote: string;
      if (fault.hydraulicBehavior === 'barrier') {
        riskClassification = 'barrier_blocks_plume';
        engineeringNote =
          `Plume ${plume.name} (${plume.substanceKey}) impinges on low-permeability barrier fault ${fault.name} (T×${fault.transmissivityMultiplier}): expect up-gradient mass pooling, head step, and lateral diversion along strike.`;
      } else if (fault.hydraulicBehavior === 'conduit') {
        riskClassification = 'conduit_accelerates_migration';
        engineeringNote =
          `Plume ${plume.name} (${plume.substanceKey}) intersects conductive fracture fault ${fault.name} (T×${fault.transmissivityMultiplier}): high risk of rapid preferential migration along fault strike (${fault.strikeAzimuthDeg}°) and vertical cross-aquifer transport.`;
      } else {
        riskClassification = 'neutral_structural_crossing';
        engineeringNote =
          `Plume ${plume.name} intersects neutral fault ${fault.name}: monitor both hanging wall and footwall horizons for stratigraphic offset juxtaposition.`;
      }

      records.push(
        Object.freeze({
          faultId: fault.id,
          faultName: fault.name,
          targetKind: 'plume_zone',
          targetId: plume.id,
          targetName: plume.name,
          mdM: round6(depthBelowTop),
          x: round6(ix),
          y: round6(iy),
          z: round6(iz),
          hydraulicBehavior: fault.hydraulicBehavior,
          riskClassification,
          engineeringNote,
        }),
      );
    }
  }

  return Object.freeze(records);
}

// ---------------------------------------------------------------------------
// 7. Arbitrary A–A' Cross-Section Sampler
// ---------------------------------------------------------------------------

export interface CrossSectionLine2D {
  readonly ax: number;
  readonly ay: number;
  readonly bx: number;
  readonly by: number;
}

export interface CrossSectionHorizonSample {
  readonly horizonId: string;
  readonly lithologyCode: string;
  readonly colorHex: string;
  readonly topElevationM: number;
  readonly bottomElevationM: number;
  readonly thicknessM: number;
  readonly isEroded: boolean;
}

export interface CrossSectionLensSample {
  readonly lensId: string;
  readonly lithologyCode: string;
  readonly colorHex: string;
  readonly inside: boolean;
  readonly topElevationM: number;
  readonly bottomElevationM: number;
  readonly thicknessM: number;
}

export interface CrossSectionStationSample {
  readonly index: number;
  readonly distanceM: number;
  readonly x: number;
  readonly y: number;
  readonly waterTableElevationM: number;
  readonly horizons: readonly CrossSectionHorizonSample[];
  readonly lenses: readonly CrossSectionLensSample[];
}

export interface CrossSectionFaultTrace {
  readonly faultId: string;
  readonly faultName: string;
  readonly hydraulicBehavior: FaultHydraulicBehavior;
  readonly throwM: number;
  readonly startDistanceM: number;
  readonly startElevationM: number;
  readonly endDistanceM: number;
  readonly endElevationM: number;
}

export interface CrossSectionProjectedBorehole {
  readonly boreholeId: string;
  readonly name: string;
  readonly perpendicularOffsetM: number;
  readonly collarDistanceM: number;
  readonly collarElevationM: number;
  readonly projectedPoints: readonly {
    readonly mdM: number;
    readonly distanceM: number;
    readonly elevationM: number;
  }[];
  readonly construction: WellConstructiveProfile;
}

export interface CrossSectionAAResult {
  readonly line: CrossSectionLine2D;
  readonly totalLengthM: number;
  readonly azimuthDeg: number;
  readonly minElevationM: number;
  readonly maxElevationM: number;
  readonly stations: readonly CrossSectionStationSample[];
  readonly faultTraces: readonly CrossSectionFaultTrace[];
  readonly projectedBoreholes: readonly CrossSectionProjectedBorehole[];
}

export function sampleCrossSectionAA(
  model: SubsurfaceGeologyModel,
  line: CrossSectionLine2D,
  samples = 48,
  corridorWidthM = 14,
): CrossSectionAAResult {
  const dxLine = line.bx - line.ax;
  const dyLine = line.by - line.ay;
  const totalLengthM = Math.max(0.1, Math.hypot(dxLine, dyLine));
  const ux = dxLine / totalLengthM;
  const uy = dyLine / totalLengthM;
  const azimuthDeg = round6((((Math.atan2(ux, uy) * 180) / Math.PI) % 360 + 360) % 360);

  const count = Math.max(2, Math.min(256, Math.round(samples)));
  const orderedHorizons = model.horizons
    .slice()
    .sort((a, b) => a.orderFromTop - b.orderFromTop);

  let minElevationM = Number.POSITIVE_INFINITY;
  let maxElevationM = Number.NEGATIVE_INFINITY;
  const stations: CrossSectionStationSample[] = [];

  for (let i = 0; i < count; i += 1) {
    const frac = i / (count - 1);
    const distM = frac * totalLengthM;
    const x = line.ax + dxLine * frac;
    const y = line.ay + dyLine * frac;

    const wt = evaluatePotentiometricSurface(model, x, y);
    minElevationM = Math.min(minElevationM, wt.headElevationM);
    maxElevationM = Math.max(maxElevationM, wt.headElevationM);

    const hSamples: CrossSectionHorizonSample[] = [];
    for (const h of orderedHorizons) {
      const ev = evaluateHorizonAt(model, h.id, x, y);
      const spec = resolveLithologySpec(ev.effectiveLithologyCode, {
        taxonomy: model.taxonomy,
        customCatalog: model.customLithologies,
      });
      minElevationM = Math.min(minElevationM, ev.bottomElevationM);
      maxElevationM = Math.max(maxElevationM, ev.topElevationM);
      hSamples.push(
        Object.freeze({
          horizonId: h.id,
          lithologyCode: spec.code,
          colorHex: spec.colorHex,
          topElevationM: ev.topElevationM,
          bottomElevationM: ev.bottomElevationM,
          thicknessM: ev.thicknessM,
          isEroded: ev.isEroded,
        }),
      );
    }

    const lSamples: CrossSectionLensSample[] = [];
    for (const lens of model.lenses) {
      const lev = evaluateLensAt(lens, x, y, model.faults);
      const spec = resolveLithologySpec(lens.lithologyCode, {
        taxonomy: model.taxonomy,
        customCatalog: model.customLithologies,
      });
      if (lev.inside) {
        minElevationM = Math.min(minElevationM, lev.bottomElevationM);
        maxElevationM = Math.max(maxElevationM, lev.topElevationM);
      }
      lSamples.push(
        Object.freeze({
          lensId: lens.id,
          lithologyCode: spec.code,
          colorHex: spec.colorHex,
          inside: lev.inside,
          topElevationM: lev.topElevationM,
          bottomElevationM: lev.bottomElevationM,
          thicknessM: lev.thicknessM,
        }),
      );
    }

    stations.push(
      Object.freeze({
        index: i,
        distanceM: round6(distM),
        x: round6(x),
        y: round6(y),
        waterTableElevationM: wt.headElevationM,
        horizons: Object.freeze(hSamples),
        lenses: Object.freeze(lSamples),
      }),
    );
  }

  // Exact apparent dip intersection trace of every 3D fault with vertical section plane A-A'
  const faultTraces: CrossSectionFaultTrace[] = [];
  for (const fault of model.faults) {
    const frame = computeFaultFrameVectors(fault);
    const denom = ux * frame.normal.x + uy * frame.normal.y;
    if (Math.abs(denom) < 1e-6) continue;

    const rhsBase =
      (fault.centerX - line.ax) * frame.normal.x +
      (fault.centerY - line.ay) * frame.normal.y +
      frame.zMid * frame.normal.z;

    const zTop = Math.max(fault.topElevationM, fault.bottomElevationM);
    const zBot = Math.min(fault.topElevationM, fault.bottomElevationM);
    const dAtTop = (rhsBase - zTop * frame.normal.z) / denom;
    const dAtBot = (rhsBase - zBot * frame.normal.z) / denom;

    // Clip segment [(dAtTop, zTop), (dAtBot, zBot)] onto d in [0, totalLengthM]
    let t0 = 0;
    let t1 = 1;
    const dd = dAtBot - dAtTop;
    const clip = (p: number, q: number): boolean => {
      if (Math.abs(p) < 1e-9) return q >= 0;
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
      return true;
    };
    if (!clip(-dd, dAtTop) || !clip(dd, totalLengthM - dAtTop)) continue;
    if (t1 < t0) continue;

    const dStart = dAtTop + dd * t0;
    const zStart = zTop + (zBot - zTop) * t0;
    const dEnd = dAtTop + dd * t1;
    const zEnd = zTop + (zBot - zTop) * t1;

    const midD = (dStart + dEnd) * 0.5;
    const midX = line.ax + ux * midD;
    const midY = line.ay + uy * midD;
    const midAlongStrike =
      (midX - fault.centerX) * frame.strikeVec.x + (midY - fault.centerY) * frame.strikeVec.y;
    if (Math.abs(midAlongStrike) > fault.lengthM * 0.5 + fault.damageZoneWidthM) continue;

    faultTraces.push(
      Object.freeze({
        faultId: fault.id,
        faultName: fault.name,
        hydraulicBehavior: fault.hydraulicBehavior,
        throwM: fault.throwM,
        startDistanceM: round6(dStart),
        startElevationM: round6(zStart),
        endDistanceM: round6(dEnd),
        endElevationM: round6(zEnd),
      }),
    );
  }

  // Project boreholes within corridorWidthM onto section A-A'
  const projectedBoreholes: CrossSectionProjectedBorehole[] = [];
  const maxOffset = Math.max(0.5, corridorWidthM);
  for (const bh of model.boreholes) {
    const relX = bh.collarX - line.ax;
    const relY = bh.collarY - line.ay;
    const along = relX * ux + relY * uy;
    const perp = Math.abs(relX * -uy + relY * ux);
    if (perp > maxOffset || along < -maxOffset || along > totalLengthM + maxOffset) continue;

    const traj = computeMinimumCurvatureTrajectory(
      { x: bh.collarX, y: bh.collarY, elevationM: bh.collarElevationM },
      bh.surveyStations,
    );
    const projectedPoints = traj.map((pt) => {
      const pAlong = (pt.eastM - line.ax) * ux + (pt.northM - line.ay) * uy;
      minElevationM = Math.min(minElevationM, pt.elevationM);
      maxElevationM = Math.max(maxElevationM, pt.elevationM);
      return Object.freeze({
        mdM: pt.mdM,
        distanceM: round6(pAlong),
        elevationM: pt.elevationM,
      });
    });

    projectedBoreholes.push(
      Object.freeze({
        boreholeId: bh.id,
        name: bh.name,
        perpendicularOffsetM: round6(perp),
        collarDistanceM: round6(along),
        collarElevationM: round6(bh.collarElevationM),
        projectedPoints: Object.freeze(projectedPoints),
        construction: bh.construction,
      }),
    );
  }

  if (!Number.isFinite(minElevationM)) minElevationM = -20;
  if (!Number.isFinite(maxElevationM)) maxElevationM = 2;

  return Object.freeze({
    line: Object.freeze({ ...line }),
    totalLengthM: round6(totalLengthM),
    azimuthDeg,
    minElevationM: round6(minElevationM),
    maxElevationM: round6(maxElevationM),
    stations: Object.freeze(stations),
    faultTraces: Object.freeze(faultTraces),
    projectedBoreholes: Object.freeze(projectedBoreholes),
  });
}

// ---------------------------------------------------------------------------
// 8. 3D Multi-Level Plume Iso-Shell Sampler (Fault Barrier & Conduit Aware)
// ---------------------------------------------------------------------------

export interface PlumeIsoCell3D {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly concentration: number;
}

export interface PlumeIsoShell3D {
  readonly plumeId: string;
  readonly plumeName: string;
  readonly substanceKey: string;
  readonly thresholdConcentration: number;
  readonly normalizedLevel: number;
  readonly centerX: number;
  readonly centerY: number;
  readonly centerElevationM: number;
  readonly flowAzimuthDeg: number;
  readonly radiusUpGradientM: number;
  readonly radiusDownGradientM: number;
  readonly radiusTransverseM: number;
  readonly radiusVerticalM: number;
  readonly conduitStrikeAzimuthDeg: number | null;
  readonly conduitElongationFactor: number;
  readonly barrierAttenuationFactor: number;
  readonly affectedByBarrierFaultIds: readonly string[];
  readonly affectedByConduitFaultIds: readonly string[];
  readonly volumeEstimateM3: number;
  readonly activeCells: readonly PlumeIsoCell3D[];
}

function evaluatePlumeConcentrationAtPoint(
  model: SubsurfaceGeologyModel,
  plume: PlumeSourceZone3D,
  x: number,
  y: number,
  z: number,
  flowAzimuthDeg: number,
): number {
  const flowRad = degToRad(flowAzimuthDeg);
  const fx = Math.sin(flowRad);
  const fy = Math.cos(flowRad);
  const tx = fy;
  const ty = -fx;

  const dx = x - plume.centerX;
  const dy = y - plume.centerY;
  const dz = z - plume.centerElevationM;

  const along = dx * fx + dy * fy;
  const trans = dx * tx + dy * ty;

  const sigmaAlong = Math.max(0.5, plume.semiAxisAlongFlowM) * (along >= 0 ? 1.15 : 0.72);
  const sigmaTrans = Math.max(0.5, plume.semiAxisTransverseM);
  const sigmaVert = Math.max(0.25, plume.semiAxisVerticalM);

  const r2Base =
    (along * along) / (sigmaAlong * sigmaAlong) +
    (trans * trans) / (sigmaTrans * sigmaTrans) +
    (dz * dz) / (sigmaVert * sigmaVert);

  let conc = plume.peakConcentration * Math.exp(-0.5 * r2Base);

  // Modulate concentration across fault barriers (attenuation) and conduits (strike channeling)
  for (const fault of model.faults) {
    const cSrc = classifyPointRelativeToFault(
      fault,
      plume.centerX,
      plume.centerY,
      plume.centerElevationM,
    );
    const cPt = classifyPointRelativeToFault(fault, x, y, z);

    const withinFaultSpan =
      Math.abs(cPt.alongStrikeM) <= fault.lengthM * 0.65 &&
      z >= Math.min(fault.bottomElevationM, fault.topElevationM) - 2 &&
      z <= Math.max(fault.bottomElevationM, fault.topElevationM) + 2;
    if (!withinFaultSpan) continue;

    if (fault.hydraulicBehavior === 'barrier' && fault.transmissivityMultiplier < 1) {
      // Opposite side of barrier fault from source -> sharply attenuated
      if (cSrc.signedDistanceM * cPt.signedDistanceM < 0) {
        const transmission = clamp(Math.pow(fault.transmissivityMultiplier, 0.55), 0.04, 0.85);
        conc *= transmission;
      }
    } else if (fault.hydraulicBehavior === 'conduit' && fault.transmissivityMultiplier > 1) {
      // If source reaches the fault damage zone, channel extra mass along the fault strike
      const reach = Math.max(plume.semiAxisAlongFlowM, plume.semiAxisTransverseM) * 1.4;
      if (Math.abs(cSrc.signedDistanceM) <= reach + fault.damageZoneWidthM) {
        const boost = clamp(1 + 0.45 * Math.log10(fault.transmissivityMultiplier), 1.05, 2.5);
        const halfCore = Math.max(1.2, fault.damageZoneWidthM * 0.85);
        const alongFault = cPt.alongStrikeM - cSrc.alongStrikeM;
        const strikeSigma = Math.max(2, plume.semiAxisAlongFlowM * boost);
        const conduitConc =
          plume.peakConcentration *
          0.72 *
          Math.exp(-0.5 * (cPt.signedDistanceM * cPt.signedDistanceM) / (halfCore * halfCore)) *
          Math.exp(-0.5 * (alongFault * alongFault) / (strikeSigma * strikeSigma)) *
          Math.exp(-0.5 * (dz * dz) / (sigmaVert * sigmaVert * 1.35));
        conc = Math.max(conc, conduitConc);
      }
    }
  }

  return conc;
}

export function samplePlumeIsoShells3D(
  model: SubsurfaceGeologyModel,
  plumes: readonly PlumeSourceZone3D[],
  thresholds?: readonly number[],
): readonly PlumeIsoShell3D[] {
  const shells: PlumeIsoShell3D[] = [];
  const defaultRatios = [0.7, 0.35, 0.12] as const;

  for (const plume of plumes) {
    if (!Number.isFinite(plume.peakConcentration) || plume.peakConcentration <= 0) continue;
    const flowAzimuthDeg =
      plume.flowAzimuthDeg ?? model.potentiometricSurface.flowDirectionAzimuthDeg;
    const flowRad = degToRad(flowAzimuthDeg);
    const fx = Math.sin(flowRad);
    const fy = Math.cos(flowRad);

    const activeThresholds =
      thresholds && thresholds.length > 0
        ? thresholds
            .filter((t) => Number.isFinite(t) && t > 0 && t < plume.peakConcentration)
            .slice()
            .sort((a, b) => b - a)
        : defaultRatios.map((r) => round6(plume.peakConcentration * r));

    // Analyze interacting barrier and conduit faults
    const barrierIds: string[] = [];
    const conduitIds: string[] = [];
    let barrierAttenuationFactor = 1.0;
    let conduitElongationFactor = 1.0;
    let conduitStrikeAzimuthDeg: number | null = null;

    const maxReach = Math.max(plume.semiAxisAlongFlowM, plume.semiAxisTransverseM) * 2.1;
    for (const fault of model.faults) {
      const cSrc = classifyPointRelativeToFault(
        fault,
        plume.centerX,
        plume.centerY,
        plume.centerElevationM,
      );
      if (Math.abs(cSrc.alongStrikeM) > fault.lengthM * 0.6 + maxReach) continue;

      if (fault.hydraulicBehavior === 'barrier' && fault.transmissivityMultiplier < 1) {
        // Check if barrier lies down-gradient or intersects plume
        const dotFlow = fx * cSrc.planeNormal.x + fy * cSrc.planeNormal.y;
        const distToFaultAlongFlow =
          Math.abs(dotFlow) > 1e-4 ? -cSrc.signedDistanceM / dotFlow : Number.POSITIVE_INFINITY;
        const intersectsOrDownGradient =
          Math.abs(cSrc.signedDistanceM) <= maxReach ||
          (distToFaultAlongFlow >= -plume.semiAxisAlongFlowM * 0.5 &&
            distToFaultAlongFlow <= maxReach);
        if (intersectsOrDownGradient) {
          barrierIds.push(fault.id);
          const damp = clamp(
            0.22 + 0.78 * Math.pow(fault.transmissivityMultiplier, 0.38),
            0.22,
            0.92,
          );
          barrierAttenuationFactor = Math.min(barrierAttenuationFactor, damp);
        }
      } else if (fault.hydraulicBehavior === 'conduit' && fault.transmissivityMultiplier > 1) {
        if (Math.abs(cSrc.signedDistanceM) <= maxReach + fault.damageZoneWidthM) {
          conduitIds.push(fault.id);
          const elong = clamp(1 + 0.42 * Math.log10(fault.transmissivityMultiplier), 1.08, 2.5);
          if (elong > conduitElongationFactor) {
            conduitElongationFactor = elong;
            conduitStrikeAzimuthDeg = fault.strikeAzimuthDeg;
          }
        }
      }
    }

    for (const threshold of activeThresholds) {
      const normLevel = clamp(threshold / plume.peakConcentration, 0.01, 0.99);
      const gaussScale = clamp(Math.sqrt(-2 * Math.log(normLevel)), 0.35, 2.6);

      const radiusUpGradientM = round6(plume.semiAxisAlongFlowM * 0.72 * gaussScale);
      const radiusDownGradientM = round6(
        plume.semiAxisAlongFlowM *
          1.15 *
          gaussScale *
          barrierAttenuationFactor *
          (conduitIds.length > 0 ? Math.min(1.35, 0.65 + 0.35 * conduitElongationFactor) : 1),
      );
      const radiusTransverseM = round6(
        plume.semiAxisTransverseM *
          gaussScale *
          (conduitIds.length > 0 ? conduitElongationFactor : 1),
      );
      const radiusVerticalM = round6(plume.semiAxisVerticalM * gaussScale);

      // Compact 3D volumetric cell grid (7 x 7 x 5) evaluating true fault-modulated concentrations
      const spanHoriz = Math.max(radiusDownGradientM, radiusTransverseM, radiusUpGradientM) * 1.15;
      const spanVert = radiusVerticalM * 1.15;
      const nx = 7;
      const ny = 7;
      const nz = 5;
      const activeCells: PlumeIsoCell3D[] = [];
      for (let ix = 0; ix < nx; ix += 1) {
        const fxGrid = (ix / (nx - 1)) * 2 - 1;
        const cx = plume.centerX + fxGrid * spanHoriz;
        for (let iy = 0; iy < ny; iy += 1) {
          const fyGrid = (iy / (ny - 1)) * 2 - 1;
          const cy = plume.centerY + fyGrid * spanHoriz;
          for (let iz = 0; iz < nz; iz += 1) {
            const fzGrid = (iz / (nz - 1)) * 2 - 1;
            const cz = plume.centerElevationM + fzGrid * spanVert;
            const conc = evaluatePlumeConcentrationAtPoint(
              model,
              plume,
              cx,
              cy,
              cz,
              flowAzimuthDeg,
            );
            if (conc >= threshold) {
              activeCells.push(
                Object.freeze({
                  x: round6(cx),
                  y: round6(cy),
                  z: round6(cz),
                  concentration: round6(conc),
                }),
              );
            }
          }
        }
      }

      const avgAlong = (radiusUpGradientM + radiusDownGradientM) * 0.5;
      const volumeEstimateM3 = round6(
        (4 / 3) * Math.PI * avgAlong * radiusTransverseM * radiusVerticalM,
      );

      shells.push(
        Object.freeze({
          plumeId: plume.id,
          plumeName: plume.name,
          substanceKey: plume.substanceKey,
          thresholdConcentration: round6(threshold),
          normalizedLevel: round6(normLevel),
          centerX: round6(plume.centerX),
          centerY: round6(plume.centerY),
          centerElevationM: round6(plume.centerElevationM),
          flowAzimuthDeg: round6(flowAzimuthDeg),
          radiusUpGradientM,
          radiusDownGradientM,
          radiusTransverseM,
          radiusVerticalM,
          conduitStrikeAzimuthDeg,
          conduitElongationFactor: round6(conduitElongationFactor),
          barrierAttenuationFactor: round6(barrierAttenuationFactor),
          affectedByBarrierFaultIds: Object.freeze([...barrierIds]),
          affectedByConduitFaultIds: Object.freeze([...conduitIds]),
          volumeEstimateM3,
          activeCells: Object.freeze(activeCells),
        }),
      );
    }
  }

  return Object.freeze(shells);
}

// ---------------------------------------------------------------------------
// 9. Default Complex 3D Subsurface Model Builder (Adapts to Any TwinElement[])
// ---------------------------------------------------------------------------

function computeBoundsFromElements(elements: readonly TwinElement[]): SubsurfaceDomainBounds2D {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const el of elements) {
    if (!Number.isFinite(el.position.x) || !Number.isFinite(el.position.y)) continue;
    const hw = Math.max(2, Math.abs(el.dimensions.width || 4) * 0.5);
    const hd = Math.max(2, Math.abs(el.dimensions.depth || 4) * 0.5);
    minX = Math.min(minX, el.position.x - hw);
    maxX = Math.max(maxX, el.position.x + hw);
    minY = Math.min(minY, el.position.y - hd);
    maxY = Math.max(maxY, el.position.y + hd);
  }

  if (!Number.isFinite(minX) || !Number.isFinite(maxX)) {
    return Object.freeze({ minX: -48, maxX: 48, minY: -48, maxY: 48 });
  }

  const padX = Math.max(18, (maxX - minX) * 0.25);
  const padY = Math.max(18, (maxY - minY) * 0.25);
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const halfX = Math.max(38, Math.min(180, (maxX - minX) * 0.5 + padX));
  const halfY = Math.max(38, Math.min(180, (maxY - minY) * 0.5 + padY));

  return Object.freeze({
    minX: round6(cx - halfX),
    maxX: round6(cx + halfX),
    minY: round6(cy - halfY),
    maxY: round6(cy + halfY),
  });
}

function buildLithologyIntervalsForBorehole(
  horizons: readonly StratigraphicHorizon3D[],
  faults: readonly GeologicalFault3D[],
  collarX: number,
  collarY: number,
  collarElevM: number,
  totalDepthMdM: number,
  trajectory: readonly BoreholeTrajectoryPoint[],
): readonly BoreholeLithologyInterval[] {
  const ordered = horizons.slice().sort((a, b) => a.orderFromTop - b.orderFromTop);
  const intervals: BoreholeLithologyInterval[] = [];
  const stepM = 1.0;
  let currentCode: string | null = null;
  let currentStart = 0;

  const sampleCodeAtMd = (md: number): string => {
    const pt = interpolateTrajectoryAtMd(trajectory, md);
    for (const h of ordered) {
      const top = computeHorizonStructuralTopM(h, faults, pt.eastM, pt.northM).topM;
      const bot = top - h.meanThicknessM;
      if (pt.elevationM <= top + 0.15 && pt.elevationM >= bot) {
        return h.lithologyCode;
      }
    }
    const last = ordered[ordered.length - 1];
    return last ? last.lithologyCode : 'CRYSTALLINE_BEDROCK';
  };

  for (let md = 0; md < totalDepthMdM; md += stepM) {
    const midMd = Math.min(totalDepthMdM, md + stepM * 0.5);
    const code = sampleCodeAtMd(midMd);
    if (currentCode === null) {
      currentCode = code;
      currentStart = md;
    } else if (code !== currentCode) {
      intervals.push(
        Object.freeze({
          topMdM: round6(currentStart),
          bottomMdM: round6(md),
          lithologyCode: currentCode,
        }),
      );
      currentCode = code;
      currentStart = md;
    }
  }

  if (currentCode !== null && currentStart < totalDepthMdM) {
    intervals.push(
      Object.freeze({
        topMdM: round6(currentStart),
        bottomMdM: round6(totalDepthMdM),
        lithologyCode: currentCode,
      }),
    );
  }

  if (intervals.length === 0) {
    void collarX;
    void collarY;
    void collarElevM;
    intervals.push(
      Object.freeze({
        topMdM: 0,
        bottomMdM: round6(Math.max(4, totalDepthMdM)),
        lithologyCode: ordered[0]?.lithologyCode ?? 'ALLUVIAL_SAND',
      }),
    );
  }

  return Object.freeze(intervals);
}

export function buildDefaultComplexSubsurfaceGeology(
  elements: readonly TwinElement[],
  terrainStyle?: string,
): SubsurfaceGeologyModel {
  const bounds = computeBoundsFromElements(elements);
  const cx = (bounds.minX + bounds.maxX) * 0.5;
  const cy = (bounds.minY + bounds.maxY) * 0.5;
  const spanX = bounds.maxX - bounds.minX;
  const spanY = bounds.maxY - bounds.minY;

  const isMiningBedrock = terrainStyle === 'mine_relief';
  const bedrockCode = isMiningBedrock ? 'CRYSTALLINE_BEDROCK' : 'FRACTURED_SANDSTONE';

  // 4 gently dipping & folded horizons from vadose fill down to fractured bedrock
  const horizons: readonly StratigraphicHorizon3D[] = Object.freeze([
    Object.freeze({
      id: 'h-vadose-fill',
      name: 'Vadose Cover & Engineered Fill',
      lithologyCode: 'ENGINEERED_FILL',
      orderFromTop: 0,
      baseTopElevationM: -0.1,
      meanThicknessM: 3.4,
      dipDeg: 2.2,
      strikeAzimuthDeg: 32,
      foldAmplitudeM: 0.45,
      foldWavelengthM: 76,
      foldPhaseRad: 0.35,
      foldAxisAzimuthDeg: 32,
      aquiferRole: 'vadose' as const,
    }),
    Object.freeze({
      id: 'h-alluvial-sand',
      name: 'Unconfined Alluvial Sand Aquifer',
      lithologyCode: 'ALLUVIAL_SAND',
      orderFromTop: 1,
      baseTopElevationM: -3.5,
      meanThicknessM: 6.4,
      dipDeg: 3.1,
      strikeAzimuthDeg: 32,
      foldAmplitudeM: 0.85,
      foldWavelengthM: 76,
      foldPhaseRad: 0.35,
      foldAxisAzimuthDeg: 32,
      aquiferRole: 'unconfined' as const,
    }),
    Object.freeze({
      id: 'h-saprolite-semi',
      name: 'Weathered Saprolite Semi-Confined Layer',
      lithologyCode: 'WEATHERED_SAPROLITE',
      orderFromTop: 2,
      baseTopElevationM: -9.9,
      meanThicknessM: 5.6,
      dipDeg: 3.8,
      strikeAzimuthDeg: 34,
      foldAmplitudeM: 1.05,
      foldWavelengthM: 76,
      foldPhaseRad: 0.35,
      foldAxisAzimuthDeg: 34,
      aquiferRole: 'semi_confined' as const,
    }),
    Object.freeze({
      id: 'h-fractured-bedrock',
      name: isMiningBedrock ? 'Fractured Crystalline Bedrock' : 'Fractured Sedimentary Bedrock',
      lithologyCode: bedrockCode,
      orderFromTop: 3,
      baseTopElevationM: -15.5,
      meanThicknessM: 8.5,
      dipDeg: 4.2,
      strikeAzimuthDeg: 36,
      foldAmplitudeM: 1.15,
      foldWavelengthM: 76,
      foldPhaseRad: 0.35,
      foldAxisAzimuthDeg: 36,
      aquiferRole: 'fractured_rock' as const,
    }),
  ]);

  // 1 discontinuous stiff-clay aquitard pinch-out lens creating a local perched zone
  const lenses: readonly GeologicalLens3D[] = Object.freeze([
    Object.freeze({
      id: 'lens-clay-perched-01',
      name: 'Discontinuous Clay Aquitard Lens (Perched Zone)',
      lithologyCode: 'STIFF_CLAY_AQUITARD',
      centerX: round6(cx - spanX * 0.14),
      centerY: round6(cy + spanY * 0.1),
      centerElevationM: -5.4,
      semiAxisXM: round6(Math.max(12, spanX * 0.19)),
      semiAxisYM: round6(Math.max(9, spanY * 0.14)),
      maxThicknessM: 2.3,
      azimuthDeg: 28,
      aquiferRole: 'perched' as const,
    }),
  ]);

  // 1 3D normal/conduit fault offsetting all horizons by 2.4 m
  const faults: readonly GeologicalFault3D[] = Object.freeze([
    Object.freeze({
      id: 'fault-main-01',
      name: 'Normal Fracture Fault F-01',
      faultType: 'normal' as const,
      centerX: round6(cx + spanX * 0.08),
      centerY: round6(cy),
      topElevationM: 0.4,
      bottomElevationM: -25.5,
      strikeAzimuthDeg: 26,
      dipDeg: 68,
      lengthM: round6(Math.max(64, Math.hypot(spanX, spanY) * 0.72)),
      throwM: 2.4,
      lateralSlipM: 0.6,
      damageZoneWidthM: 3.0,
      hydraulicBehavior: 'conduit' as const,
      transmissivityMultiplier: 18.0,
    }),
  ]);

  const potentiometricSurface: PotentiometricSurfaceSpec = Object.freeze({
    referenceHeadM: -2.9,
    hydraulicGradient: 0.015,
    flowDirectionAzimuthDeg: 112,
    faultHeadDropScaleM: 1.4,
  });

  // Derive vertical boreholes from existing monitoring_well elements
  const boreholes: DirectionalBorehole3D[] = [];
  for (const el of elements) {
    if (el.family !== 'monitoring_well') continue;
    const totalDepth = clamp(el.dimensions.height > 2 ? el.dimensions.height : 16, 6, 60);
    const rawWaterDepth = Number(el.attributes['waterTableDepthM']);
    const staticWaterDepth = Number.isFinite(rawWaterDepth)
      ? clamp(rawWaterDepth, 0.5, totalDepth - 1)
      : round6(Math.min(totalDepth - 2, Math.max(1.8, 3.2 + (el.position.x - cx) * 0.015)));

    const stations: readonly BoreholeSurveyStation[] = Object.freeze([
      Object.freeze({ mdM: 0, inclinationDeg: 0, azimuthDeg: 0 }),
      Object.freeze({ mdM: round6(totalDepth * 0.5), inclinationDeg: 0, azimuthDeg: 0 }),
      Object.freeze({ mdM: round6(totalDepth), inclinationDeg: 0, azimuthDeg: 0 }),
    ]);
    const traj = computeMinimumCurvatureTrajectory(
      { x: el.position.x, y: el.position.y, elevationM: 0 },
      stations,
    );
    const lithologyIntervals = buildLithologyIntervalsForBorehole(
      horizons,
      faults,
      el.position.x,
      el.position.y,
      0,
      totalDepth,
      traj,
    );
    const sealTop = round6(Math.min(totalDepth * 0.15, 2.0));
    const sealBot = round6(Math.min(totalDepth * 0.32, Math.max(sealTop + 1.0, staticWaterDepth - 0.8)));
    const screenTop = round6(Math.min(totalDepth - 2.0, Math.max(sealBot + 0.5, staticWaterDepth + 0.3)));
    const screenBot = round6(Math.min(totalDepth - 0.4, screenTop + Math.max(2.5, totalDepth * 0.35)));

    boreholes.push(
      Object.freeze({
        id: `bh-${el.id}`,
        name: el.label,
        collarX: round6(el.position.x),
        collarY: round6(el.position.y),
        collarElevationM: 0,
        totalDepthMdM: round6(totalDepth),
        surveyStations: stations,
        lithologyIntervals,
        construction: Object.freeze({
          casingDiameterMm: 100,
          bentoniteSealTopM: sealTop,
          bentoniteSealBottomM: sealBot,
          sandpackTopM: round6(Math.max(sealBot, screenTop - 0.5)),
          sandpackBottomM: round6(Math.min(totalDepth, screenBot + 0.4)),
          screenTopM: screenTop,
          screenBottomM: screenBot,
          staticWaterLevelDepthM: staticWaterDepth,
        }),
        elementId: el.id,
      }),
    );
  }

  // Add 1 directional inclined exploratory borehole curving across the fault zone
  const expCollarX = round6(cx - spanX * 0.04);
  const expCollarY = round6(cy - spanY * 0.04);
  const expStations: readonly BoreholeSurveyStation[] = Object.freeze([
    Object.freeze({ mdM: 0, inclinationDeg: 0, azimuthDeg: 116 }),
    Object.freeze({ mdM: 4, inclinationDeg: 6, azimuthDeg: 116 }),
    Object.freeze({ mdM: 9, inclinationDeg: 18, azimuthDeg: 116 }),
    Object.freeze({ mdM: 15, inclinationDeg: 28, azimuthDeg: 116 }),
    Object.freeze({ mdM: 22, inclinationDeg: 32, azimuthDeg: 116 }),
  ]);
  const expTraj = computeMinimumCurvatureTrajectory(
    { x: expCollarX, y: expCollarY, elevationM: 0 },
    expStations,
  );
  const expIntervals = buildLithologyIntervalsForBorehole(
    horizons,
    faults,
    expCollarX,
    expCollarY,
    0,
    22,
    expTraj,
  );
  boreholes.push(
    Object.freeze({
      id: 'bh-inclined-exp-01',
      name: 'DH-EXP-01 (Inclined Fault Interceptor)',
      collarX: expCollarX,
      collarY: expCollarY,
      collarElevationM: 0,
      totalDepthMdM: 22,
      surveyStations: expStations,
      lithologyIntervals: expIntervals,
      construction: Object.freeze({
        casingDiameterMm: 114,
        bentoniteSealTopM: 1.5,
        bentoniteSealBottomM: 4.0,
        sandpackTopM: 10.5,
        sandpackBottomM: 19.5,
        screenTopM: 11.5,
        screenBottomM: 18.5,
        staticWaterLevelDepthM: 3.1,
      }),
    }),
  );

  // Derive 3D plume zones from contaminant_plume elements if present
  const plumeZones: PlumeSourceZone3D[] = [];
  for (const el of elements) {
    if (el.family !== 'contaminant_plume') continue;
    const rawConc = Number(el.attributes['peakConcentration'] ?? el.attributes['concentration'] ?? 120);
    const peakConcentration = Number.isFinite(rawConc) && rawConc > 0 ? rawConc : 120;
    const substanceKey =
      typeof el.attributes['substanceKey'] === 'string' && el.attributes['substanceKey'].length > 0
        ? el.attributes['substanceKey']
        : 'dissolved_plume';
    plumeZones.push(
      Object.freeze({
        id: `plume-${el.id}`,
        name: el.label,
        substanceKey,
        centerX: round6(el.position.x),
        centerY: round6(el.position.y),
        centerElevationM: round6(Math.min(-3.5, el.position.z - 2.5)),
        peakConcentration: round6(peakConcentration),
        unit: 'ug/L',
        semiAxisAlongFlowM: round6(Math.max(6, el.dimensions.width * 0.45)),
        semiAxisTransverseM: round6(Math.max(4, el.dimensions.depth * 0.35)),
        semiAxisVerticalM: round6(Math.max(1.8, Math.min(5, el.dimensions.height * 0.45))),
        flowAzimuthDeg: potentiometricSurface.flowDirectionAzimuthDeg,
      }),
    );
  }

  return Object.freeze({
    id: 'default-complex-subsurface-3d',
    name: 'Complex 3D Subsurface Geological Model',
    taxonomy: 'USCS',
    bounds,
    datumElevationM: 0,
    horizons,
    lenses,
    faults,
    boreholes: Object.freeze(boreholes),
    potentiometricSurface,
    plumeZones: Object.freeze(plumeZones),
    customLithologies: Object.freeze([]),
  });
}
