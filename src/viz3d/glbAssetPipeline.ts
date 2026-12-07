// AGPL-3.0-only — Clean-room 33-family GLB HQ asset pipeline & procedural PBR engineering assemblies for ecbyts-zero (AT-106 & AT-105B).

import * as THREE from 'three';
import type { TwinElement, TwinElementFamily } from '../contracts/types.ts';
import { MATERIAL_ROLE_PRESETS, type MaterialRole } from './industrialLodGeometry.ts';
import {
  createArchitecturalPbrTextureSet,
  createOrganicCanopyGeometry,
  createProceduralWaterNormalTexture,
  type ArchitecturalPbrKind,
} from './photorealWaterForestSky.ts';

export const ASSET_FAMILIES_33 = [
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
] as const;

export type AssetFamily33 = (typeof ASSET_FAMILIES_33)[number];

export type GlbLodTier = 'low' | 'hq';

export type AssemblyArchetype =
  | 'circular_clarifier'
  | 'cylindrical_tank_uasb'
  | 'aeration_biofilter_basin'
  | 'datacenter_pumphouse'
  | 'haul_truck_vehicle'
  | 'urban_forest_cluster'
  | 'wellhead_casing'
  | 'industrial_equipment'
  | 'geotech_embankment'
  | 'subsurface_volume'
  | 'sensor_station'
  | 'linear_conduit'
  | 'surface_zone_marker';

export interface GlbAssetManifestEntry {
  readonly family: AssetFamily33;
  readonly defaultSlug: string;
  readonly meshoptCompressed: true;
  readonly maxLowLodKb: number;
  readonly hqCdnRelativePath: string;
  readonly assemblyArchetype: AssemblyArchetype;
}

export interface GlbCdnConfig {
  readonly cdnBaseUrl?: string | null;
  readonly lowTierPrefix?: string;
  readonly hqTierPrefix?: string;
  readonly allowInsecureHttp?: boolean;
}

export type RichTwinElementInput = TwinElement & {
  readonly tags?: readonly string[];
  readonly assetFamily?: AssetFamily33;
};

const DEFAULT_LOW_TIER_PREFIX = 'zero-assets/v1/low';
const DEFAULT_HQ_TIER_PREFIX = 'zero-assets/v1/hq';

export const DEFAULT_GLB_CDN_CONFIG: GlbCdnConfig = Object.freeze({
  cdnBaseUrl: '',
  lowTierPrefix: DEFAULT_LOW_TIER_PREFIX,
  hqTierPrefix: DEFAULT_HQ_TIER_PREFIX,
  allowInsecureHttp: false,
});

function createManifestEntry(
  family: AssetFamily33,
  defaultSlug: string,
  maxLowLodKb: number,
  assemblyArchetype: AssemblyArchetype,
): GlbAssetManifestEntry {
  return Object.freeze({
    family,
    defaultSlug,
    meshoptCompressed: true as const,
    maxLowLodKb,
    hqCdnRelativePath: `${DEFAULT_HQ_TIER_PREFIX}/${defaultSlug}.meshopt.glb`,
    assemblyArchetype,
  });
}

export const GLB_ASSET_CATALOG_33: Readonly<Record<AssetFamily33, GlbAssetManifestEntry>> =
  Object.freeze({
    equipment: createManifestEntry(
      'equipment',
      'industrial-equipment-skid',
      42,
      'industrial_equipment',
    ),
    vehicle: createManifestEntry('vehicle', 'haul-truck-utility', 56, 'haul_truck_vehicle'),
    habitat: createManifestEntry('habitat', 'urban-forest-cluster', 48, 'urban_forest_cluster'),
    plume: createManifestEntry('plume', 'contaminant-plume-shell', 24, 'subsurface_volume'),
    atmosphere: createManifestEntry(
      'atmosphere',
      'atmospheric-dispersion-envelope',
      24,
      'subsurface_volume',
    ),
    dam: createManifestEntry('dam', 'tailings-embankment-dam', 52, 'geotech_embankment'),
    blueprint: createManifestEntry(
      'blueprint',
      'cad-site-blueprint-plate',
      16,
      'surface_zone_marker',
    ),
    boundary: createManifestEntry('boundary', 'parcel-perimeter-boundary', 14, 'linear_conduit'),
    building: createManifestEntry('building', 'datacenter-pump-house', 58, 'datacenter_pumphouse'),
    emission_source: createManifestEntry(
      'emission_source',
      'flue-scrubber-stack',
      44,
      'cylindrical_tank_uasb',
    ),
    tank: createManifestEntry('tank', 'uasb-cylindrical-tank', 48, 'cylindrical_tank_uasb'),
    effluent_point: createManifestEntry(
      'effluent_point',
      'effluent-outfall-headwall',
      32,
      'aeration_biofilter_basin',
    ),
    sensor: createManifestEntry('sensor', 'iot-telemetry-mast', 28, 'sensor_station'),
    fault: createManifestEntry('fault', 'geological-fault-plane', 22, 'subsurface_volume'),
    generic: createManifestEntry('generic', 'generic-engineering-asset', 20, 'industrial_equipment'),
    pit: createManifestEntry('pit', 'excavation-quarry-pit', 40, 'geotech_embankment'),
    incident: createManifestEntry(
      'incident',
      'environmental-incident-beacon',
      24,
      'sensor_station',
    ),
    individual: createManifestEntry(
      'individual',
      'field-operator-avatar',
      36,
      'surface_zone_marker',
    ),
    intangible: createManifestEntry(
      'intangible',
      'regulatory-buffer-volume',
      16,
      'surface_zone_marker',
    ),
    marker: createManifestEntry('marker', 'geodetic-control-marker', 14, 'surface_zone_marker'),
    site_area: createManifestEntry('site_area', 'site-operational-area', 18, 'surface_zone_marker'),
    area: createManifestEntry('area', 'monitoring-sector-area', 18, 'surface_zone_marker'),
    lake: createManifestEntry('lake', 'retention-lake-basin', 34, 'aeration_biofilter_basin'),
    spring: createManifestEntry('spring', 'natural-water-spring', 26, 'aeration_biofilter_basin'),
    treatment_system: createManifestEntry(
      'treatment_system',
      'circular-clarifier-ete',
      64,
      'circular_clarifier',
    ),
    waste_stream: createManifestEntry(
      'waste_stream',
      'waste-containment-bay',
      36,
      'aeration_biofilter_basin',
    ),
    infra_linear: createManifestEntry(
      'infra_linear',
      'pipeline-utility-corridor',
      28,
      'linear_conduit',
    ),
    well: createManifestEntry('well', 'monitoring-wellhead-casing', 38, 'wellhead_casing'),
    site_project: createManifestEntry(
      'site_project',
      'project-campus-anchor',
      22,
      'datacenter_pumphouse',
    ),
    river: createManifestEntry('river', 'fluvial-channel-reach', 32, 'aeration_biofilter_basin'),
    sample: createManifestEntry('sample', 'field-sample-station', 20, 'sensor_station'),
    stratum: createManifestEntry('stratum', 'lithologic-stratum-block', 24, 'subsurface_volume'),
    site_zone: createManifestEntry(
      'site_zone',
      'zoning-compliance-sector',
      18,
      'surface_zone_marker',
    ),
  });

const ASSET_FAMILY_SET: ReadonlySet<string> = new Set(ASSET_FAMILIES_33);

function isLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'localhost' || lower === '127.0.0.1' || lower === '[::1]' || lower === '::1';
}

function normalizePathSegmentPrefix(prefix: string): string {
  return prefix.trim().replace(/^\/+/, '').replace(/\/+$/, '');
}

function isConfiguredGlbUrl(rawUrl: string): boolean {
  if (typeof rawUrl !== 'string') {
    return false;
  }
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0) {
    return false;
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  const allowedProtocol =
    parsed.protocol === 'https:' ||
    (parsed.protocol === 'http:' && isLoopbackHost(parsed.hostname));
  if (!allowedProtocol) {
    return false;
  }
  const lowerPath = parsed.pathname.toLowerCase();
  return lowerPath.endsWith('.glb') || lowerPath.endsWith('.gltf');
}

export function resolveGlbAssetUrl(
  family: AssetFamily33,
  tier: GlbLodTier,
  cdnBaseUrl?: string | GlbCdnConfig | null,
): string {
  const entry = GLB_ASSET_CATALOG_33[family];
  const config: GlbCdnConfig =
    typeof cdnBaseUrl === 'string'
      ? { cdnBaseUrl }
      : cdnBaseUrl ?? DEFAULT_GLB_CDN_CONFIG;

  const lowPrefix = normalizePathSegmentPrefix(config.lowTierPrefix ?? DEFAULT_LOW_TIER_PREFIX);
  const hqRelative =
    config.hqTierPrefix !== undefined
      ? `${normalizePathSegmentPrefix(config.hqTierPrefix)}/${entry.defaultSlug}.meshopt.glb`
      : entry.hqCdnRelativePath;

  const relativePath =
    tier === 'hq' ? hqRelative : `${lowPrefix}/${entry.defaultSlug}.meshopt.glb`;

  const rawBase = typeof config.cdnBaseUrl === 'string' ? config.cdnBaseUrl.trim() : '';
  if (rawBase.length === 0) {
    return `/${relativePath}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(rawBase);
  } catch {
    throw new RangeError(`[ERR_INVALID_CDN_URL] Invalid GLB CDN base URL: ${rawBase}`);
  }

  const isHttps = parsed.protocol === 'https:';
  const isAllowedHttp =
    parsed.protocol === 'http:' &&
    (config.allowInsecureHttp === true || isLoopbackHost(parsed.hostname));

  if (!isHttps && !isAllowedHttp) {
    throw new RangeError(
      `[ERR_INSECURE_CDN_PROTOCOL] GLB CDN base URL must use https: (received ${parsed.protocol})`,
    );
  }

  const normalizedBase = rawBase.replace(/\/+$/, '');
  return `${normalizedBase}/${relativePath}`;
}

export async function loadOptionalGlbAsset(url: string): Promise<THREE.Group | null> {
  if (!isConfiguredGlbUrl(url)) {
    return null;
  }
  const normalizedUrl = url.trim();
  try {
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(normalizedUrl);
    if (!gltf || !(gltf.scene instanceof THREE.Group)) {
      return null;
    }
    gltf.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return gltf.scene;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Deterministic PBR Material & Shadowed Mesh Helpers
// ---------------------------------------------------------------------------

const SELECTION_EMISSIVE_HEX = 0x38bdf8;

function clampDimension(value: number, minVal: number, maxVal: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return fallback;
  }
  return Math.min(maxVal, Math.max(minVal, value));
}

function createRolePbrMaterial(
  role: MaterialRole,
  isSelected: boolean,
  overrides?: {
    readonly color?: number;
    readonly roughness?: number;
    readonly metalness?: number;
    readonly opacity?: number;
    readonly emissive?: number;
    readonly emissiveIntensity?: number;
    readonly envMapIntensity?: number;
  },
): THREE.MeshStandardMaterial {
  const preset = MATERIAL_ROLE_PRESETS[role];
  const opacity = overrides?.opacity ?? preset.opacity;
  const emissive = isSelected ? SELECTION_EMISSIVE_HEX : (overrides?.emissive ?? 0x000000);
  const emissiveIntensity = isSelected
    ? Math.max(0.24, overrides?.emissiveIntensity ?? 0.24)
    : (overrides?.emissiveIntensity ?? 0);
  return new THREE.MeshStandardMaterial({
    color: overrides?.color ?? preset.colorHex,
    roughness: overrides?.roughness ?? preset.roughness,
    metalness: overrides?.metalness ?? preset.metalness,
    transparent: opacity < 1,
    opacity,
    emissive,
    emissiveIntensity,
    ...(overrides?.envMapIntensity !== undefined ? { envMapIntensity: overrides.envMapIntensity } : {}),
  });
}

function createCustomPbrMaterial(
  params: {
    readonly color: number;
    readonly roughness: number;
    readonly metalness: number;
    readonly opacity?: number;
    readonly emissive?: number;
    readonly emissiveIntensity?: number;
    readonly envMapIntensity?: number;
    readonly normalMap?: THREE.Texture;
    readonly normalScale?: THREE.Vector2;
  },
  isSelected: boolean,
): THREE.MeshStandardMaterial {
  const opacity = params.opacity ?? 1;
  const emissive = isSelected ? SELECTION_EMISSIVE_HEX : (params.emissive ?? 0x000000);
  const emissiveIntensity = isSelected
    ? Math.max(0.24, params.emissiveIntensity ?? 0.24)
    : (params.emissiveIntensity ?? 0);
  return new THREE.MeshStandardMaterial({
    color: params.color,
    roughness: params.roughness,
    metalness: params.metalness,
    transparent: opacity < 1,
    opacity,
    emissive,
    emissiveIntensity,
    ...(params.envMapIntensity !== undefined ? { envMapIntensity: params.envMapIntensity } : {}),
    ...(params.normalMap !== undefined ? { normalMap: params.normalMap } : {}),
    ...(params.normalScale !== undefined ? { normalScale: params.normalScale } : {}),
  });
}

const FOUNDATION_SKIRT_DEPTH_M = 3.5;

function isBrowserDomEnvironment(): boolean {
  return typeof (globalThis as { document?: unknown }).document !== 'undefined';
}

function createTexturedPbrMaterial(
  kind: ArchitecturalPbrKind,
  isSelected: boolean,
  options?: {
    readonly color?: number;
    readonly roughness?: number;
    readonly metalness?: number;
    readonly repeatX?: number;
    readonly repeatY?: number;
    readonly bumpScale?: number;
    readonly envMapIntensity?: number;
    readonly vertexColors?: boolean;
    readonly size?: number;
  },
): THREE.MeshStandardMaterial {
  const resolvedSize = options?.size ?? (isBrowserDomEnvironment() ? 512 : 128);
  const texSet = createArchitecturalPbrTextureSet(kind, {
    size: resolvedSize,
    repeatX: options?.repeatX ?? 2,
    repeatY: options?.repeatY ?? 2,
    preferCanvas: false,
  });
  return new THREE.MeshStandardMaterial({
    color: options?.color ?? 0xffffff,
    map: texSet.map,
    bumpMap: texSet.bumpMap,
    bumpScale: options?.bumpScale ?? texSet.bumpScale,
    roughnessMap: texSet.roughnessMap,
    roughness: options?.roughness ?? 0.65,
    metalness: options?.metalness ?? 0.25,
    emissive: isSelected ? SELECTION_EMISSIVE_HEX : 0x000000,
    emissiveIntensity: isSelected ? 0.24 : 0,
    ...(options?.envMapIntensity !== undefined ? { envMapIntensity: options.envMapIntensity } : {}),
    ...(options?.vertexColors === true ? { vertexColors: true } : {}),
  });
}

function buildGableTriangleGeometry(
  widthM: number,
  riseM: number,
  thicknessM: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-widthM / 2, 0);
  shape.lineTo(widthM / 2, 0);
  shape.lineTo(0, riseM);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thicknessM,
    bevelEnabled: false,
    steps: 1,
  });
  geo.translate(0, 0, -thicknessM / 2);
  geo.computeVertexNormals();
  return geo;
}

function addAssemblyMesh(
  group: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  elementId: string,
  assemblyKind: AssemblyArchetype,
  partName: string,
  position: readonly [number, number, number],
  rotation?: readonly [number, number, number],
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = partName;
  mesh.position.set(position[0], position[1], position[2]);
  if (rotation !== undefined) {
    mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = {
    elementId,
    assemblyKind,
    partName,
  };
  group.add(mesh);
  return mesh;
}

function buildHollowCylinderGeometry(
  outerRadiusM: number,
  innerRadiusM: number,
  heightM: number,
  curveSegments = 36,
): THREE.ExtrudeGeometry {
  const outerShape = new THREE.Shape();
  outerShape.absarc(0, 0, outerRadiusM, 0, Math.PI * 2, false);
  const holePath = new THREE.Path();
  holePath.absarc(0, 0, innerRadiusM, 0, Math.PI * 2, true);
  outerShape.holes.push(holePath);

  const geo = new THREE.ExtrudeGeometry(outerShape, {
    depth: heightM,
    bevelEnabled: false,
    curveSegments,
    steps: 1,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function hashSeedString(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createSeededRandom(seed: string): () => number {
  let state = hashSeedString(seed) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// 1. Circular Clarifier / Decanter Assembly (Saneamento ETA / ETE)
// ---------------------------------------------------------------------------

export function buildCircularClarifierAssembly(
  elementId: string,
  radiusM: number,
  heightM: number,
  isSelected: boolean,
): THREE.Group {
  const kind: AssemblyArchetype = 'circular_clarifier';
  const r = clampDimension(radiusM, 3.5, 36, 9);
  const h = clampDimension(heightM, 1.8, 10, 3.2);
  const wallThick = Math.max(0.32, Math.min(0.65, r * 0.065));
  const innerR = Math.max(1.5, r - wallThick);
  const plinthH = 0.34;
  const radialSegs = 48;

  const group = new THREE.Group();
  group.name = `clarifier:${elementId}`;
  group.userData = { elementId, assemblyKind: kind };

  const concreteBaseMat = createTexturedPbrMaterial('weathered_concrete', isSelected, {
    color: 0xc9d0d7,
    roughness: 0.88,
    metalness: 0.04,
    repeatX: 4,
    repeatY: 2,
  });
  const concreteWallMat = createTexturedPbrMaterial('weathered_concrete', isSelected, {
    color: 0xdde3e9,
    roughness: 0.84,
    metalness: 0.05,
    repeatX: 8,
    repeatY: 2,
  });
  const concreteCopingMat = createTexturedPbrMaterial('weathered_concrete', isSelected, {
    color: 0xc4cdd6,
    roughness: 0.78,
    metalness: 0.06,
    repeatX: 8,
    repeatY: 1,
  });
  const deepBasinMat = createCustomPbrMaterial(
    { color: 0x093d54, roughness: 0.54, metalness: 0.08 },
    isSelected,
  );
  const waterNormalTex = createProceduralWaterNormalTexture(isBrowserDomEnvironment() ? 256 : 64);
  waterNormalTex.repeat.set(Math.max(2, r / 3.2), Math.max(2, r / 3.2));
  const waterMat = createCustomPbrMaterial(
    {
      color: 0x0d8ea0,
      roughness: 0.12,
      metalness: 0.25,
      opacity: 0.82,
      emissive: 0x064e63,
      emissiveIntensity: 0.08,
      envMapIntensity: 1.4,
      normalMap: waterNormalTex,
      normalScale: new THREE.Vector2(0.28, 0.28),
    },
    isSelected,
  );
  const steelMat = createTexturedPbrMaterial('welded_tank_steel', isSelected, {
    color: 0x9aa8b8,
    roughness: 0.34,
    metalness: 0.74,
    repeatX: 2,
    repeatY: 1,
    envMapIntensity: 1.15,
  });
  const galvanizedMat = createTexturedPbrMaterial('welded_tank_steel', isSelected, {
    color: 0xd4dde6,
    roughness: 0.28,
    metalness: 0.8,
    repeatX: 4,
    repeatY: 1,
    envMapIntensity: 1.25,
  });
  const handrailMat = createRolePbrMaterial('hazard_accent', isSelected, {
    color: 0xeab308,
    roughness: 0.34,
    metalness: 0.28,
    envMapIntensity: 1.05,
  });
  const driveMat = createRolePbrMaterial('protective_cover', isSelected, {
    color: 0x1e3a5f,
    roughness: 0.36,
    metalness: 0.58,
    envMapIntensity: 1.15,
  });
  const pipeProcessMat = createCustomPbrMaterial(
    { color: 0x0f766e, roughness: 0.32, metalness: 0.62, envMapIntensity: 1.15 },
    isSelected,
  );

  // Deep grounded circular concrete foundation skirt (-3.5 m underground) + chamfered above-grade plinth
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(r + 0.65, r + 0.88, FOUNDATION_SKIRT_DEPTH_M, radialSegs),
    concreteBaseMat,
    elementId,
    kind,
    'clarifier_foundation_skirt',
    [0, -FOUNDATION_SKIRT_DEPTH_M / 2, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(r + 0.48, r + 0.74, plinthH, radialSegs),
    concreteBaseMat,
    elementId,
    kind,
    'clarifier_foundation_plinth',
    [0, plinthH / 2, 0],
  );

  // Hollow circular concrete decanter wall (48-segment true outward normals)
  const wallHeight = Math.max(1.2, h - plinthH);
  addAssemblyMesh(
    group,
    buildHollowCylinderGeometry(r, innerR, wallHeight, radialSegs),
    concreteWallMat,
    elementId,
    kind,
    'clarifier_concrete_wall',
    [0, plinthH, 0],
  );

  // Chamfered top perimeter coping lip ring + inner peripheral launder trough (calha vertedora)
  addAssemblyMesh(
    group,
    buildHollowCylinderGeometry(r + 0.16, innerR - 0.08, 0.18, radialSegs),
    concreteCopingMat,
    elementId,
    kind,
    'clarifier_perimeter_coping',
    [0, h, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.TorusGeometry(r + 0.08, 0.065, 10, radialSegs),
    concreteCopingMat,
    elementId,
    kind,
    'clarifier_perimeter_chamfer_bevel',
    [0, h + 0.15, 0],
    [Math.PI / 2, 0, 0],
  );

  const launderWidth = Math.max(0.45, Math.min(0.85, r * 0.085));
  const launderInnerR = Math.max(1.1, innerR - launderWidth);
  const waterY = h - 0.32;
  // Inner concrete launder trough floor & weir wall creating authentic peripheral overflow channel
  addAssemblyMesh(
    group,
    buildHollowCylinderGeometry(innerR - 0.02, launderInnerR, 0.12, radialSegs),
    concreteCopingMat,
    elementId,
    kind,
    'clarifier_launder_trough_floor',
    [0, waterY - 0.18, 0],
  );
  addAssemblyMesh(
    group,
    buildHollowCylinderGeometry(launderInnerR + 0.14, launderInnerR, 0.42, radialSegs),
    concreteWallMat,
    elementId,
    kind,
    'clarifier_launder_weir_wall',
    [0, waterY - 0.24, 0],
  );

  // Submerged basin floor + subtle submerged radial sludge scraper arms providing optical depth
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(innerR - 0.05, innerR - 0.05, 0.2, radialSegs),
    deepBasinMat,
    elementId,
    kind,
    'clarifier_submerged_floor',
    [0, Math.max(plinthH + 0.15, waterY - 0.55), 0],
  );
  for (let arm = 0; arm < 2; arm += 1) {
    const angle = (arm * Math.PI) / 2 + Math.PI * 0.25;
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(launderInnerR * 1.82, 0.14, 0.22),
      steelMat,
      elementId,
      kind,
      `clarifier_submerged_scraper_arm_${arm + 1}`,
      [0, Math.max(plinthH + 0.32, waterY - 0.34), 0],
      [0, angle, 0],
    );
  }

  // Shimmering translucent blue-teal rippled water surface disc
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(innerR - 0.03, innerR - 0.03, 0.14, radialSegs),
    waterMat,
    elementId,
    kind,
    'clarifier_water_surface',
    [0, waterY, 0],
  );

  // Stainless effluent V-notch launder weir ring + inner scum baffle ring
  addAssemblyMesh(
    group,
    new THREE.TorusGeometry(launderInnerR + 0.07, 0.055, 10, radialSegs),
    galvanizedMat,
    elementId,
    kind,
    'clarifier_effluent_weir_ring',
    [0, waterY + 0.18, 0],
    [Math.PI / 2, 0, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.TorusGeometry(Math.max(0.9, launderInnerR - 0.24), 0.038, 8, radialSegs),
    steelMat,
    elementId,
    kind,
    'clarifier_scum_baffle_ring',
    [0, waterY + 0.12, 0],
    [Math.PI / 2, 0, 0],
  );

  // Central concrete pier + steel flocculation feed well cylinder with submerged diffuser ports
  const feedWellR = Math.max(0.85, r * 0.17);
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(feedWellR * 0.36, feedWellR * 0.46, h + 0.18, 28),
    concreteWallMat,
    elementId,
    kind,
    'clarifier_central_pier',
    [0, (h + 0.18) / 2, 0],
  );
  addAssemblyMesh(
    group,
    buildHollowCylinderGeometry(feedWellR, Math.max(0.45, feedWellR - 0.1), 0.98, 36),
    steelMat,
    elementId,
    kind,
    'clarifier_central_feed_well',
    [0, waterY - 0.35, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.TorusGeometry(feedWellR, 0.045, 8, 36),
    galvanizedMat,
    elementId,
    kind,
    'clarifier_feed_well_rim',
    [0, waterY + 0.62, 0],
    [Math.PI / 2, 0, 0],
  );

  // Central gearbox drive turret + finned motor housing + stainless local control box
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(feedWellR * 0.56, feedWellR * 0.68, 0.58, 28),
    driveMat,
    elementId,
    kind,
    'clarifier_drive_turret',
    [0, h + 0.64, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(feedWellR * 0.72, 0.46, feedWellR * 0.56),
    driveMat,
    elementId,
    kind,
    'clarifier_drive_motor',
    [0, h + 1.1, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(feedWellR * 0.24, feedWellR * 0.24, 0.62, 20),
    galvanizedMat,
    elementId,
    kind,
    'clarifier_drive_reducer_cap',
    [feedWellR * 0.24, h + 1.38, 0],
    [0, 0, Math.PI / 2],
  );

  // Steel rotating truss scraper bridge spanning full diameter
  const bridgeSpan = r * 2 + 0.72;
  const bridgeWidth = Math.max(1.2, Math.min(1.9, r * 0.18));
  const deckY = h + 0.3;
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(bridgeSpan, 0.1, bridgeWidth),
    galvanizedMat,
    elementId,
    kind,
    'clarifier_scraper_bridge_deck',
    [0, deckY, 0],
  );

  const girderOffsetZ = bridgeWidth * 0.48;
  const trussBays = Math.max(6, Math.min(12, Math.round(bridgeSpan / 2.6)));
  const bayLen = (bridgeSpan - 0.5) / trussBays;
  for (const side of [-1, 1] as const) {
    const labelSide = side < 0 ? 'north' : 'south';
    // Lower & upper steel truss chords + kickplate
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(bridgeSpan, 0.28, 0.1),
      steelMat,
      elementId,
      kind,
      `clarifier_bridge_girder_${labelSide}`,
      [0, deckY - 0.12, side * girderOffsetZ],
    );
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(bridgeSpan, 0.14, 0.04),
      galvanizedMat,
      elementId,
      kind,
      `clarifier_bridge_kickplate_${labelSide}`,
      [0, deckY + 0.12, side * girderOffsetZ],
    );
    // Top safety handrail
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(bridgeSpan, 0.055, 0.055),
      handrailMat,
      elementId,
      kind,
      `clarifier_bridge_handrail_top_${labelSide}`,
      [0, deckY + 1.06, side * girderOffsetZ],
    );
    // Mid galvanized guardrail
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(bridgeSpan, 0.042, 0.042),
      galvanizedMat,
      elementId,
      kind,
      `clarifier_bridge_handrail_mid_${labelSide}`,
      [0, deckY + 0.58, side * girderOffsetZ],
    );

    // Vertical stanchions & diagonal open-web steel truss bracing
    for (let i = 0; i <= trussBays; i += 1) {
      const px = -bridgeSpan * 0.5 + 0.25 + i * bayLen;
      addAssemblyMesh(
        group,
        new THREE.BoxGeometry(0.055, 1.06, 0.055),
        galvanizedMat,
        elementId,
        kind,
        `clarifier_handrail_post_${labelSide}_${i}`,
        [px, deckY + 0.53, side * girderOffsetZ],
      );
      if (i < trussBays) {
        const diagLen = Math.hypot(bayLen, 0.88);
        const diagAngle = Math.atan2(0.88, bayLen) * (i % 2 === 0 ? 1 : -1);
        addAssemblyMesh(
          group,
          new THREE.BoxGeometry(diagLen, 0.036, 0.036),
          steelMat,
          elementId,
          kind,
          `clarifier_truss_brace_${labelSide}_${i}`,
          [px + bayLen * 0.5, deckY + 0.54, side * girderOffsetZ],
          [0, 0, diagAngle],
        );
      }
    }
  }

  // Twin perimeter traction bogie drive carriages with rubber-tired rollers at bridge ends
  for (const endSign of [-1, 1] as const) {
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(0.72, 0.44, bridgeWidth + 0.36),
      driveMat,
      elementId,
      kind,
      `clarifier_end_bogie_${endSign < 0 ? 'west' : 'east'}`,
      [endSign * (r - 0.08), h + 0.2, 0],
    );
  }

  // Exterior lateral galvanized steel access staircase climbing to the top coping landing (on -Z side)
  const stairStepCount = Math.max(6, Math.min(12, Math.round(h * 2.8)));
  const stairRun = Math.max(2.2, h * 0.95);
  const stairW = 0.92;
  const stairX = -r - 0.58;
  const landingY = h + 0.16;
  // Top access landing platform
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(1.15, 0.1, stairW + 0.2),
    galvanizedMat,
    elementId,
    kind,
    'clarifier_stair_top_landing',
    [stairX, landingY, 0],
  );
  // Inclined stair treads
  for (let sIdx = 0; sIdx < stairStepCount; sIdx += 1) {
    const frac = (sIdx + 0.5) / stairStepCount;
    const sy = plinthH * 0.5 + frac * (landingY - plinthH * 0.5);
    const sz = stairW * 0.5 + (1 - frac) * stairRun;
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(stairW, 0.06, 0.28),
      galvanizedMat,
      elementId,
      kind,
      `clarifier_access_stair_tread_${sIdx + 1}`,
      [stairX, sy, sz],
    );
  }
  // Inclined steel stair stringers & safety handrail
  const stairDiagLen = Math.hypot(stairRun, landingY - plinthH * 0.5);
  const stairSlopeRad = Math.atan2(landingY - plinthH * 0.5, stairRun);
  const stairMidY = (landingY + plinthH * 0.5) * 0.5;
  const stairMidZ = stairW * 0.5 + stairRun * 0.5;
  for (const xSide of [-1, 1] as const) {
    const sLabel = xSide < 0 ? 'outer' : 'inner';
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(0.06, 0.18, stairDiagLen),
      steelMat,
      elementId,
      kind,
      `clarifier_stair_stringer_${sLabel}`,
      [stairX + xSide * (stairW * 0.48), stairMidY - 0.06, stairMidZ],
      [stairSlopeRad, 0, 0],
    );
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(0.045, 0.045, stairDiagLen),
      handrailMat,
      elementId,
      kind,
      `clarifier_stair_handrail_${sLabel}`,
      [stairX + xSide * (stairW * 0.48), stairMidY + 0.96, stairMidZ],
      [stairSlopeRad, 0, 0],
    );
  }

  // Perimeter influent/effluent concrete valve chamber + flanged process piping & gate valves
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(1.65, h * 0.72, 2.05),
    concreteWallMat,
    elementId,
    kind,
    'clarifier_valve_chamber',
    [r + 0.85, (h * 0.72) / 2, 0],
  );
  for (const zPipe of [-0.52, 0.52] as const) {
    const pLabel = zPipe < 0 ? 'influent' : 'effluent';
    addAssemblyMesh(
      group,
      new THREE.CylinderGeometry(0.16, 0.16, 1.55, 20),
      pipeProcessMat,
      elementId,
      kind,
      `clarifier_${pLabel}_flanged_pipe`,
      [r + 0.95, h * 0.54, zPipe],
      [0, 0, Math.PI / 2],
    );
    // Bolted circular pipe flanges
    for (const fx of [r + 0.45, r + 1.45] as const) {
      addAssemblyMesh(
        group,
        new THREE.CylinderGeometry(0.24, 0.24, 0.07, 20),
        galvanizedMat,
        elementId,
        kind,
        `clarifier_${pLabel}_flange_${fx > r + 1 ? 'outer' : 'inner'}`,
        [fx, h * 0.54, zPipe],
        [0, 0, Math.PI / 2],
      );
    }
    // Gate valve actuator handwheel atop valve chamber
    addAssemblyMesh(
      group,
      new THREE.CylinderGeometry(0.035, 0.035, 0.78, 12),
      galvanizedMat,
      elementId,
      kind,
      `clarifier_${pLabel}_valve_stem`,
      [r + 0.85, h * 0.72 + 0.39, zPipe],
    );
    addAssemblyMesh(
      group,
      new THREE.TorusGeometry(0.22, 0.03, 8, 20),
      handrailMat,
      elementId,
      kind,
      `clarifier_${pLabel}_valve_wheel`,
      [r + 0.85, h * 0.72 + 0.78, zPipe],
      [Math.PI / 2, 0, 0],
    );
  }

  return group;
}

// ---------------------------------------------------------------------------
// 2. Ribbed Cylindrical Industrial Tank / UASB Reactor Assembly
// ---------------------------------------------------------------------------

export function buildUasbOrCylindricalTankAssembly(
  elementId: string,
  radiusM: number,
  heightM: number,
  isSelected: boolean,
): THREE.Group {
  const kind: AssemblyArchetype = 'cylindrical_tank_uasb';
  const r = clampDimension(radiusM, 1.6, 22, 4.5);
  const h = clampDimension(heightM, 3.2, 24, 7.5);
  const ringH = 0.5;
  const shellH = Math.max(2.2, h - ringH);
  const roofH = Math.max(0.75, Math.min(2.6, r * 0.28));

  const group = new THREE.Group();
  group.name = `uasb_tank:${elementId}`;
  group.userData = { elementId, assemblyKind: kind };

  const concreteMat = createTexturedPbrMaterial('weathered_concrete', isSelected, {
    color: 0xd4dae0,
    roughness: 0.9,
    metalness: 0.04,
    repeatX: 4,
    repeatY: 2,
  });
  // Clean off-white / brushed industrial steel tank shell with welded horizontal plate seam bands
  const tankSteelMat = createTexturedPbrMaterial('welded_tank_steel', isSelected, {
    color: 0xf4f7fa,
    roughness: 0.34,
    metalness: 0.32,
    repeatX: 4,
    repeatY: 2,
    envMapIntensity: 1.15,
  });
  const ribSteelMat = createRolePbrMaterial('protective_cover', isSelected, {
    color: 0xc2ccd6,
    roughness: 0.34,
    metalness: 0.58,
    envMapIntensity: 1.15,
  });
  const roofMat = createRolePbrMaterial('hvac_metal', isSelected, {
    color: 0xdbe3eb,
    roughness: 0.32,
    metalness: 0.54,
    envMapIntensity: 1.2,
  });
  const stairSteelMat = createRolePbrMaterial('protective_cover', isSelected, {
    color: 0x475569,
    roughness: 0.42,
    metalness: 0.68,
    envMapIntensity: 1.1,
  });
  const railMat = createRolePbrMaterial('hazard_accent', isSelected, {
    color: 0xf59e0b,
    roughness: 0.34,
    metalness: 0.24,
  });
  const pipeMat = createCustomPbrMaterial(
    { color: 0x0f766e, roughness: 0.32, metalness: 0.62, envMapIntensity: 1.15 },
    isSelected,
  );
  const tankSegs = 48;

  // Deep grounded concrete ring foundation skirt (-3.5 m underground so tanks NEVER float on slopes)
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(r + 0.68, r + 0.88, FOUNDATION_SKIRT_DEPTH_M, tankSegs),
    concreteMat,
    elementId,
    kind,
    'tank_foundation_skirt',
    [0, -FOUNDATION_SKIRT_DEPTH_M / 2, 0],
  );
  // Above-grade concrete ring foundation pad
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(r + 0.52, r + 0.72, ringH, tankSegs),
    concreteMat,
    elementId,
    kind,
    'tank_concrete_ring_foundation',
    [0, ringH / 2, 0],
  );

  // Main welded off-white cylindrical industrial tank / UASB reactor shell (48 smooth radial segments)
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(r, r, shellH, tankSegs),
    tankSteelMat,
    elementId,
    kind,
    'tank_cylindrical_shell',
    [0, ringH + shellH / 2, 0],
  );

  // 4 horizontal welded seam stiffening bands
  for (let i = 1; i <= 4; i += 1) {
    const bandY = ringH + (shellH * i) / 5;
    addAssemblyMesh(
      group,
      new THREE.TorusGeometry(r + 0.035, 0.055, 10, tankSegs),
      ribSteelMat,
      elementId,
      kind,
      `tank_hoop_stiffener_${i}`,
      [0, bandY, 0],
      [Math.PI / 2, 0, 0],
    );
  }

  // Helical exterior access staircase wrapping ~135° around tank shell from grade to roof landing
  const stairSteps = Math.max(12, Math.min(20, Math.round(h * 2.1)));
  const stairRadius = r + 0.44;
  const stairSweepRad = Math.PI * 0.78;
  const stairStartAngle = -Math.PI * 0.65;
  for (let step = 0; step < stairSteps; step += 1) {
    const frac = step / Math.max(1, stairSteps - 1);
    const angle = stairStartAngle + frac * stairSweepRad;
    const sy = ringH + 0.25 + frac * (shellH - 0.15);
    const sx = Math.cos(angle) * stairRadius;
    const sz = Math.sin(angle) * stairRadius;

    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(0.76, 0.075, 0.34),
      stairSteelMat,
      elementId,
      kind,
      `tank_helical_stair_tread_${step + 1}`,
      [sx, sy, sz],
      [0, -angle, 0],
    );

    if (step % 3 === 0 || step === stairSteps - 1) {
      const postR = stairRadius + 0.36;
      addAssemblyMesh(
        group,
        new THREE.CylinderGeometry(0.026, 0.026, 1.02, 8),
        railMat,
        elementId,
        kind,
        `tank_helical_stair_post_${step + 1}`,
        [Math.cos(angle) * postR, sy + 0.51, Math.sin(angle) * postR],
      );
    }
  }

  // Sloped helical outer handrail chord segments connecting stair posts
  const railChordCount = 6;
  for (let seg = 0; seg < railChordCount; seg += 1) {
    const f0 = seg / railChordCount;
    const f1 = (seg + 1) / railChordCount;
    const a0 = stairStartAngle + f0 * stairSweepRad;
    const a1 = stairStartAngle + f1 * stairSweepRad;
    const railOuterR = stairRadius + 0.36;
    const p0 = new THREE.Vector3(
      Math.cos(a0) * railOuterR,
      ringH + 1.24 + f0 * (shellH - 0.15),
      Math.sin(a0) * railOuterR,
    );
    const p1 = new THREE.Vector3(
      Math.cos(a1) * railOuterR,
      ringH + 1.24 + f1 * (shellH - 0.15),
      Math.sin(a1) * railOuterR,
    );
    const segLen = p0.distanceTo(p1);
    const mid = p0.clone().add(p1).multiplyScalar(0.5);
    const dir = p1.clone().sub(p0).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const euler = new THREE.Euler().setFromQuaternion(quat);
    addAssemblyMesh(
      group,
      new THREE.CylinderGeometry(0.028, 0.028, segLen, 8),
      railMat,
      elementId,
      kind,
      `tank_helical_stair_rail_${seg + 1}`,
      [mid.x, mid.y, mid.z],
      [euler.x, euler.y, euler.z],
    );
  }

  // Low frustum dome roof (industrial API-650 geometry, 48 smooth radial segments, zero cones)
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(Math.max(0.45, r * 0.16), r + 0.18, roofH, tankSegs),
    roofMat,
    elementId,
    kind,
    'tank_conical_roof',
    [0, h + roofH / 2, 0],
  );

  // Twin bolted circular roof inspection manway hatches
  for (let m = 0; m < 2; m += 1) {
    const mAngle = m === 0 ? Math.PI * 0.25 : -Math.PI * 0.72;
    const mRad = r * 0.54;
    const manwayY = h + roofH * 0.44 + 0.14;
    addAssemblyMesh(
      group,
      new THREE.CylinderGeometry(0.36, 0.38, 0.24, 24),
      stairSteelMat,
      elementId,
      kind,
      `tank_roof_manway_hatch_${m + 1}`,
      [Math.cos(mAngle) * mRad, manwayY, Math.sin(mAngle) * mRad],
    );
    addAssemblyMesh(
      group,
      new THREE.CylinderGeometry(0.42, 0.42, 0.06, 24),
      roofMat,
      elementId,
      kind,
      `tank_roof_manway_lid_${m + 1}`,
      [Math.cos(mAngle) * mRad, manwayY + 0.14, Math.sin(mAngle) * mRad],
    );
  }

  // Central biogas dome & pressure-relief vent stack
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(Math.max(0.45, r * 0.16), Math.max(0.55, r * 0.2), 0.72, 28),
    ribSteelMat,
    elementId,
    kind,
    'tank_biogas_collector_dome',
    [0, h + roofH + 0.18, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(0.14, 0.14, 1.15, 20),
    roofMat,
    elementId,
    kind,
    'tank_vent_stack',
    [0, h + roofH + 0.85, 0],
  );

  // Perimeter roof safety guardrail (twin rings + 8 stanchions)
  const railR = Math.max(1.2, r - 0.12);
  addAssemblyMesh(
    group,
    new THREE.TorusGeometry(railR, 0.038, 8, tankSegs),
    railMat,
    elementId,
    kind,
    'tank_roof_guardrail_top',
    [0, h + 1.05, 0],
    [Math.PI / 2, 0, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.TorusGeometry(railR, 0.032, 8, tankSegs),
    railMat,
    elementId,
    kind,
    'tank_roof_guardrail_mid',
    [0, h + 0.56, 0],
    [Math.PI / 2, 0, 0],
  );
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI * 2) / 8;
    addAssemblyMesh(
      group,
      new THREE.CylinderGeometry(0.03, 0.03, 1.08, 8),
      railMat,
      elementId,
      kind,
      `tank_guardrail_post_${i}`,
      [Math.cos(angle) * railR, h + 0.54, Math.sin(angle) * railR],
    );
  }

  // Vertical access ladder with safety cage on +X side
  const ladderX = r + 0.28;
  const ladderH = h + 0.55;
  for (const zSide of [-0.22, 0.22] as const) {
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(0.055, ladderH, 0.055),
      railMat,
      elementId,
      kind,
      `tank_ladder_rail_${zSide < 0 ? 'north' : 'south'}`,
      [ladderX, ladderH / 2, zSide],
    );
  }
  const rungCount = Math.max(5, Math.min(12, Math.floor(ladderH / 0.65)));
  for (let i = 1; i <= rungCount; i += 1) {
    const ry = (ladderH * i) / (rungCount + 1);
    addAssemblyMesh(
      group,
      new THREE.CylinderGeometry(0.022, 0.022, 0.44, 8),
      roofMat,
      elementId,
      kind,
      `tank_ladder_rung_${i}`,
      [ladderX, ry, 0],
      [Math.PI / 2, 0, 0],
    );
  }
  for (let c = 0; c < 3; c += 1) {
    const cageY = Math.min(h - 0.4, 2.4 + c * ((h - 2.6) / 2.5));
    if (cageY > 1.8) {
      addAssemblyMesh(
        group,
        new THREE.TorusGeometry(0.38, 0.025, 8, 18),
        railMat,
        elementId,
        kind,
        `tank_ladder_cage_hoop_${c}`,
        [ladderX + 0.22, cageY, 0],
        [Math.PI / 2, 0, 0],
      );
    }
  }

  // Top inspection catwalk spanning from ladder landing to central biogas dome
  const catwalkLen = r + 0.35;
  const catwalkY = h + roofH * 0.72;
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(catwalkLen, 0.08, 0.85),
    roofMat,
    elementId,
    kind,
    'tank_top_catwalk_deck',
    [catwalkLen * 0.5, catwalkY, 0],
  );
  for (const zSide of [-0.42, 0.42] as const) {
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(catwalkLen, 0.045, 0.045),
      railMat,
      elementId,
      kind,
      `tank_catwalk_rail_${zSide < 0 ? 'north' : 'south'}`,
      [catwalkLen * 0.5, catwalkY + 0.92, zSide],
    );
  }

  // Side process influent/effluent flanged piping manifold on -X side with bolted flanges & gate valve
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(0.18, 0.18, h * 0.65, 24),
    pipeMat,
    elementId,
    kind,
    'tank_process_riser_pipe',
    [-(r + 0.36), h * 0.36, 0.35],
  );
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(0.18, 0.18, 0.9, 24),
    pipeMat,
    elementId,
    kind,
    'tank_process_manifold_elbow',
    [-(r + 0.12), h * 0.68, 0.35],
    [0, 0, Math.PI / 2],
  );
  for (const fy of [ringH + 0.6, h * 0.42, h * 0.64] as const) {
    addAssemblyMesh(
      group,
      new THREE.CylinderGeometry(0.27, 0.27, 0.07, 20),
      roofMat,
      elementId,
      kind,
      `tank_process_pipe_flange_${Math.round(fy * 10)}`,
      [-(r + 0.36), fy, 0.35],
    );
  }
  addAssemblyMesh(
    group,
    new THREE.TorusGeometry(0.24, 0.03, 8, 20),
    railMat,
    elementId,
    kind,
    'tank_process_isolation_valve_wheel',
    [-(r + 0.62), ringH + 1.05, 0.35],
    [0, Math.PI / 2, 0],
  );

  return group;
}

// ---------------------------------------------------------------------------
// 3. Multi-Bay Rectangular Aeration / Biofilter Basin Assembly
// ---------------------------------------------------------------------------

export function buildAerationBiofilterBasinAssembly(
  elementId: string,
  widthM: number,
  depthM: number,
  heightM: number,
  isSelected: boolean,
): THREE.Group {
  const kind: AssemblyArchetype = 'aeration_biofilter_basin';
  const w = clampDimension(widthM, 6, 80, 18);
  const d = clampDimension(depthM, 4.5, 60, 11);
  const h = clampDimension(heightM, 1.6, 9, 3.4);
  const wallT = Math.max(0.32, Math.min(0.62, Math.min(w, d) * 0.05));
  const apronH = 0.28;

  const group = new THREE.Group();
  group.name = `aeration_basin:${elementId}`;
  group.userData = { elementId, assemblyKind: kind };

  const concreteBaseMat = createTexturedPbrMaterial('weathered_concrete', isSelected, {
    color: 0xcad2da,
    roughness: 0.9,
    metalness: 0.04,
    repeatX: 4,
    repeatY: 2,
  });
  const concreteWallMat = createTexturedPbrMaterial('weathered_concrete', isSelected, {
    color: 0xdce2e8,
    roughness: 0.86,
    metalness: 0.05,
    repeatX: 5,
    repeatY: 2,
  });
  const copingMat = createTexturedPbrMaterial('weathered_concrete', isSelected, {
    color: 0xc9d2db,
    roughness: 0.78,
    metalness: 0.06,
    repeatX: 6,
    repeatY: 1,
  });
  const deepWaterMat = createCustomPbrMaterial(
    { color: 0x074b6e, roughness: 0.54, metalness: 0.08 },
    isSelected,
  );
  const basinWaterNormal = createProceduralWaterNormalTexture(isBrowserDomEnvironment() ? 256 : 64);
  basinWaterNormal.repeat.set(Math.max(2, w / 4.5), Math.max(2, d / 4.5));
  const aeratedWaterMat = createCustomPbrMaterial(
    {
      color: 0x0e8fb8,
      roughness: 0.12,
      metalness: 0.24,
      opacity: 0.84,
      emissive: 0x0369a1,
      emissiveIntensity: 0.09,
      envMapIntensity: 1.38,
      normalMap: basinWaterNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
    },
    isSelected,
  );
  const foamMat = createCustomPbrMaterial(
    {
      color: 0xe6f6fe,
      roughness: 0.38,
      metalness: 0.04,
      opacity: 0.62,
    },
    isSelected,
  );
  const pipeMat = createTexturedPbrMaterial('welded_tank_steel', isSelected, {
    color: 0xd0d9e2,
    roughness: 0.28,
    metalness: 0.78,
    repeatX: 3,
    repeatY: 1,
    envMapIntensity: 1.25,
  });
  const railMat = createRolePbrMaterial('hazard_accent', isSelected, {
    color: 0xf59e0b,
    roughness: 0.36,
    metalness: 0.24,
  });
  const blowerMat = createRolePbrMaterial('protective_cover', isSelected, {
    color: 0x1e3a5f,
    roughness: 0.38,
    metalness: 0.58,
    envMapIntensity: 1.15,
  });

  // Deep grounded concrete foundation skirt (-3.5 m underground) + above-grade apron
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(w + 1.1, FOUNDATION_SKIRT_DEPTH_M, d + 1.1),
    concreteBaseMat,
    elementId,
    kind,
    'basin_foundation_skirt',
    [0, -FOUNDATION_SKIRT_DEPTH_M / 2, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(w + 0.9, apronH, d + 0.9),
    concreteBaseMat,
    elementId,
    kind,
    'basin_foundation_apron',
    [0, apronH / 2, 0],
  );

  // 4 outer concrete basin walls forming hollow rectangular tank
  const wallH = Math.max(1.1, h - apronH);
  const wallCenterY = apronH + wallH / 2;
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(w, wallH, wallT),
    concreteWallMat,
    elementId,
    kind,
    'basin_wall_north',
    [0, wallCenterY, -(d - wallT) / 2],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(w, wallH, wallT),
    concreteWallMat,
    elementId,
    kind,
    'basin_wall_south',
    [0, wallCenterY, (d - wallT) / 2],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(wallT, wallH, Math.max(0.5, d - wallT * 2)),
    concreteWallMat,
    elementId,
    kind,
    'basin_wall_west',
    [-(w - wallT) / 2, wallCenterY, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(wallT, wallH, Math.max(0.5, d - wallT * 2)),
    concreteWallMat,
    elementId,
    kind,
    'basin_wall_east',
    [(w - wallT) / 2, wallCenterY, 0],
  );

  // Perimeter walkway coping slabs atop outer walls
  const copingW = wallT + 0.26;
  const copingY = h + 0.08;
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(w + 0.28, 0.16, copingW),
    copingMat,
    elementId,
    kind,
    'basin_coping_north',
    [0, copingY, -(d - wallT) / 2],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(w + 0.28, 0.16, copingW),
    copingMat,
    elementId,
    kind,
    'basin_coping_south',
    [0, copingY, (d - wallT) / 2],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(copingW, 0.16, Math.max(0.5, d - wallT * 2)),
    copingMat,
    elementId,
    kind,
    'basin_coping_west',
    [-(w - wallT) / 2, copingY, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(copingW, 0.16, Math.max(0.5, d - wallT * 2)),
    copingMat,
    elementId,
    kind,
    'basin_coping_east',
    [(w - wallT) / 2, copingY, 0],
  );

  // 2 internal concrete baffle divider walls (3 plug-flow serpentine bays)
  const innerW = Math.max(2, w - wallT * 2);
  const innerD = Math.max(2, d - wallT * 2);
  const baffleLen = innerD * 0.84;
  const baffleGapShift = (innerD - baffleLen) * 0.5;
  for (let b = 0; b < 2; b += 1) {
    const bx = -innerW / 6 + b * (innerW / 3);
    const bz = b % 2 === 0 ? -baffleGapShift : baffleGapShift;
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(wallT * 0.85, wallH * 0.96, baffleLen),
      concreteWallMat,
      elementId,
      kind,
      `basin_baffle_wall_${b + 1}`,
      [bx, apronH + (wallH * 0.96) / 2, bz],
    );
  }

  // Submerged floor + vibrant blue aerated water fill
  const waterY = h - 0.36;
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(innerW - 0.06, 0.18, innerD - 0.06),
    deepWaterMat,
    elementId,
    kind,
    'basin_submerged_floor',
    [0, Math.max(apronH + 0.14, waterY - 0.45), 0],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(innerW - 0.04, 0.18, innerD - 0.04),
    aeratedWaterMat,
    elementId,
    kind,
    'basin_aerated_water_fill',
    [0, waterY, 0],
  );

  // 3 multi-layered fine-bubble diffuser aeration plumes across the 3 bays
  const bayWidth = innerW / 3;
  for (let bay = 0; bay < 3; bay += 1) {
    const bayX = -innerW / 2 + bayWidth * (bay + 0.5);
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(bayWidth * 0.48, 0.035, innerD * 0.74),
      foamMat,
      elementId,
      kind,
      `basin_aeration_foam_bay_${bay + 1}`,
      [bayX, waterY + 0.095, 0],
    );
    // Secondary narrower core bubble-boil ridge for natural turbulence depth
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(bayWidth * 0.24, 0.045, innerD * 0.62),
      foamMat,
      elementId,
      kind,
      `basin_aeration_boil_core_${bay + 1}`,
      [bayX, waterY + 0.115, 0],
    );
  }

  // Central galvanized steel maintenance catwalk with full stanchions, mid-rails & safety top handrails
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(w + 0.16, 0.1, 1.12),
    pipeMat,
    elementId,
    kind,
    'basin_service_catwalk',
    [0, h + 0.18, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(w + 0.16, 0.05, 0.05),
    railMat,
    elementId,
    kind,
    'basin_service_handrail_north',
    [0, h + 1.12, -0.5],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(w + 0.16, 0.05, 0.05),
    railMat,
    elementId,
    kind,
    'basin_service_handrail_south',
    [0, h + 1.12, 0.5],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(w + 0.16, 0.038, 0.038),
    pipeMat,
    elementId,
    kind,
    'basin_service_midrail_north',
    [0, h + 0.66, -0.5],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(w + 0.16, 0.038, 0.038),
    pipeMat,
    elementId,
    kind,
    'basin_service_midrail_south',
    [0, h + 0.66, 0.5],
  );
  const catwalkPosts = Math.max(5, Math.min(9, Math.round(w / 2.8)));
  for (let p = 0; p < catwalkPosts; p += 1) {
    const px = (p / (catwalkPosts - 1) - 0.5) * (w - 0.25);
    for (const zSign of [-1, 1] as const) {
      addAssemblyMesh(
        group,
        new THREE.BoxGeometry(0.05, 0.96, 0.05),
        pipeMat,
        elementId,
        kind,
        `basin_catwalk_post_${zSign < 0 ? 'north' : 'south'}_${p}`,
        [px, h + 0.65, zSign * 0.5],
      );
    }
  }

  // Flanged air blower header pipe along north coping + 3 valved diffuser feed drop pipes + twin blower skid
  const headerZ = -(d - wallT) / 2;
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(0.15, 0.15, w - 0.6, 24),
    pipeMat,
    elementId,
    kind,
    'basin_air_header_pipe',
    [0, h + 0.44, headerZ],
    [0, 0, Math.PI / 2],
  );
  for (let bay = 0; bay < 3; bay += 1) {
    const bayX = -innerW / 2 + bayWidth * (bay + 0.5);
    addAssemblyMesh(
      group,
      new THREE.CylinderGeometry(0.22, 0.22, 0.06, 20),
      blowerMat,
      elementId,
      kind,
      `basin_header_flange_${bay + 1}`,
      [bayX, h + 0.44, headerZ],
      [0, 0, Math.PI / 2],
    );
    addAssemblyMesh(
      group,
      new THREE.CylinderGeometry(0.085, 0.085, 0.96, 16),
      pipeMat,
      elementId,
      kind,
      `basin_diffuser_drop_pipe_${bay + 1}`,
      [bayX, h + 0.04, headerZ + wallT * 0.55],
    );
    addAssemblyMesh(
      group,
      new THREE.TorusGeometry(0.14, 0.025, 8, 16),
      railMat,
      elementId,
      kind,
      `basin_drop_valve_wheel_${bay + 1}`,
      [bayX, h + 0.32, headerZ + wallT * 0.72],
    );
  }
  // Grounded concrete blower pad + acoustic blower compressor unit + vertical intake silencer + riser pipe
  const blowerX = -(w / 2 + 1.25);
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(2.15, apronH + 0.4, 1.8),
    concreteBaseMat,
    elementId,
    kind,
    'basin_blower_pad',
    [blowerX, (apronH - 0.4) / 2, headerZ],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(1.8, 1.38, 1.4),
    blowerMat,
    elementId,
    kind,
    'basin_blower_compressor_skid',
    [blowerX, apronH + 0.69, headerZ],
  );
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(0.22, 0.22, 1.05, 18),
    pipeMat,
    elementId,
    kind,
    'basin_blower_intake_silencer',
    [blowerX - 0.45, apronH + 1.85, headerZ],
  );
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(0.14, 0.14, Math.max(1.2, h - 0.6), 18),
    pipeMat,
    elementId,
    kind,
    'basin_blower_discharge_riser',
    [blowerX + 0.55, apronH + Math.max(1.2, h - 0.6) * 0.5 + 0.5, headerZ],
  );

  return group;
}

// ---------------------------------------------------------------------------
// 4. Data Center / Pump House Architectural Building Assembly
// ---------------------------------------------------------------------------

export function buildDataCenterOrPumpHouseAssembly(
  elementId: string,
  widthM: number,
  depthM: number,
  heightM: number,
  isSelected: boolean,
): THREE.Group {
  const kind: AssemblyArchetype = 'datacenter_pumphouse';
  const w = clampDimension(widthM, 6, 80, 16);
  const d = clampDimension(depthM, 4.5, 60, 10);
  const h = clampDimension(heightM, 3.2, 28, 6.4);
  const plinthH = 0.52;
  const eaveH = Math.max(2.4, h - plinthH);
  const gableRise = clampDimension(Math.min(w, d) * 0.2, 0.95, 3.6, 1.8);
  const eaveOverhang = 0.62;

  const group = new THREE.Group();
  group.name = `datacenter_pumphouse:${elementId}`;
  group.userData = {
    elementId,
    assemblyKind: kind,
    hasPitchedGableRoof: true,
    foundationDepthM: -FOUNDATION_SKIRT_DEPTH_M,
  };

  const plinthMat = createTexturedPbrMaterial('weathered_concrete', isSelected, {
    color: 0xcbd2d9,
    roughness: 0.9,
    metalness: 0.04,
    repeatX: Math.max(2, Math.round(w / 4)),
    repeatY: 2,
  });
  // PBR corrugated industrial metal siding (crisp light galvanized steel, NOT flat dark box)
  const corrugatedCladdingMat = createTexturedPbrMaterial('corrugated_metal', isSelected, {
    color: 0xe6ecf2,
    roughness: 0.44,
    metalness: 0.42,
    repeatX: Math.max(3, Math.round(w / 3.5)),
    repeatY: Math.max(1, Math.round(eaveH / 3)),
  });
  // Standing-seam pitched metal gable roof
  const gableRoofMat = createTexturedPbrMaterial('gable_roof_metal', isSelected, {
    color: 0xb8c4d0,
    roughness: 0.42,
    metalness: 0.56,
    repeatX: Math.max(3, Math.round(w / 3)),
    repeatY: Math.max(2, Math.round(d / 3)),
  });
  const trimSteelMat = createRolePbrMaterial('protective_cover', isSelected, {
    color: 0x2f3c4c,
    roughness: 0.36,
    metalness: 0.66,
    envMapIntensity: 1.15,
  });
  const aluminumMullionMat = createRolePbrMaterial('hvac_metal', isSelected, {
    color: 0xd4dde6,
    roughness: 0.24,
    metalness: 0.84,
    envMapIntensity: 1.3,
  });
  const glazingMat = createRolePbrMaterial('glazing_band', isSelected, {
    color: 0x103247,
    roughness: 0.06,
    metalness: 0.78,
    opacity: 0.9,
    envMapIntensity: 1.55,
  });
  const solarCellMat = createCustomPbrMaterial(
    {
      color: 0x0f2544,
      roughness: 0.14,
      metalness: 0.62,
      envMapIntensity: 1.45,
    },
    isSelected,
  );
  const soffitLightMat = createCustomPbrMaterial(
    {
      color: 0xfff8e6,
      roughness: 0.2,
      metalness: 0.05,
      emissive: 0xffe8b6,
      emissiveIntensity: 0.55,
    },
    isSelected,
  );
  const rollupDoorMat = createTexturedPbrMaterial('corrugated_metal', isSelected, {
    color: 0xaab6c2,
    roughness: 0.44,
    metalness: 0.58,
    repeatX: 1,
    repeatY: 4,
    envMapIntensity: 1.1,
  });
  const hvacMat = createRolePbrMaterial('hvac_metal', isSelected, {
    color: 0xd0d8e0,
    roughness: 0.34,
    metalness: 0.62,
    envMapIntensity: 1.15,
  });
  const ventMat = createRolePbrMaterial('protective_cover', isSelected, {
    color: 0x1e293b,
    roughness: 0.48,
    metalness: 0.66,
  });
  const bollardMat = createRolePbrMaterial('hazard_accent', isSelected);

  // 1. Deep grounded concrete foundation skirt extending -3.5 m underground so NO building EVER floats
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(w + 1.05, FOUNDATION_SKIRT_DEPTH_M, d + 1.05),
    plinthMat,
    elementId,
    kind,
    'building_foundation_skirt',
    [0, -FOUNDATION_SKIRT_DEPTH_M / 2, 0],
  );
  // Above-grade weathered concrete foundation plinth
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(w + 0.9, plinthH, d + 0.9),
    plinthMat,
    elementId,
    kind,
    'building_concrete_plinth',
    [0, plinthH / 2, 0],
  );

  // 2. Main corrugated industrial metal building volume
  const bodyCenterY = plinthH + eaveH / 2;
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(w, eaveH, d),
    corrugatedCladdingMat,
    elementId,
    kind,
    'building_corrugated_metal_core',
    [0, bodyCenterY, 0],
  );

  // Dark steel corner pilasters & mid structural columns
  const pilasterCount = Math.max(3, Math.min(6, Math.floor(w / 3.4)));
  for (let i = 0; i < pilasterCount; i += 1) {
    const frac = pilasterCount === 1 ? 0 : i / (pilasterCount - 1) - 0.5;
    const px = frac * (w - 0.16);
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(0.2, eaveH, 0.18),
      trimSteelMat,
      elementId,
      kind,
      `building_facade_pilaster_front_${i}`,
      [px, bodyCenterY, d / 2 + 0.05],
    );
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(0.2, eaveH, 0.18),
      trimSteelMat,
      elementId,
      kind,
      `building_facade_pilaster_rear_${i}`,
      [px, bodyCenterY, -(d / 2 + 0.05)],
    );
  }

  // 3. Pitched gable end walls (+Z & -Z) + Twin sloped standing-seam metal roof planes with overhang eaves
  const roofBaseY = plinthH + eaveH;
  const gableAlongZ = d >= w;
  if (gableAlongZ) {
    // Ridge runs along Z; triangular gables on +Z and -Z faces
    const gableGeo = buildGableTriangleGeometry(w, gableRise, 0.24);
    addAssemblyMesh(
      group,
      gableGeo,
      corrugatedCladdingMat,
      elementId,
      kind,
      'building_gable_end_front',
      [0, roofBaseY, d / 2 - 0.12],
    );
    addAssemblyMesh(
      group,
      gableGeo.clone(),
      corrugatedCladdingMat,
      elementId,
      kind,
      'building_gable_end_rear',
      [0, roofBaseY, -(d / 2 - 0.12)],
    );

    const halfRun = w / 2 + eaveOverhang;
    const slopeAngle = Math.atan2(gableRise, w / 2);
    const slopeLen = Math.hypot(halfRun, (halfRun / (w / 2)) * gableRise);
    const roofLength = d + eaveOverhang * 2;
    const roofMidY = roofBaseY + gableRise - (Math.sin(slopeAngle) * slopeLen) / 2 + 0.09;
    const roofMidX = (Math.cos(slopeAngle) * slopeLen) / 2;

    for (const side of [-1, 1] as const) {
      addAssemblyMesh(
        group,
        new THREE.BoxGeometry(slopeLen, 0.18, roofLength),
        gableRoofMat,
        elementId,
        kind,
        `building_gable_roof_slope_${side < 0 ? 'west' : 'east'}`,
        [side * roofMidX, roofMidY, 0],
        [0, 0, -side * slopeAngle],
      );
    }
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(0.36, 0.16, roofLength + 0.08),
      trimSteelMat,
      elementId,
      kind,
      'building_gable_ridge_cap',
      [0, roofBaseY + gableRise + 0.14, 0],
    );

    // Rooftop monocrystalline solar PV array mounted flush on sunlit east roof slope
    const pvCols = Math.max(2, Math.min(4, Math.floor((d - 1.6) / 2.2)));
    const pvPanelW = Math.min(2.1, slopeLen * 0.46);
    const pvPanelD = Math.min(1.65, (d - 1.8) / pvCols - 0.22);
    if (pvPanelD > 0.6 && pvPanelW > 0.8) {
      const normalX = Math.sin(slopeAngle);
      const normalY = Math.cos(slopeAngle);
      for (let c = 0; c < pvCols; c += 1) {
        const pz = ((c + 0.5) / pvCols - 0.5) * (d - 1.4);
        const px = roofMidX + normalX * 0.17;
        const py = roofMidY + normalY * 0.17;
        addAssemblyMesh(
          group,
          new THREE.BoxGeometry(pvPanelW + 0.1, 0.055, pvPanelD + 0.1),
          aluminumMullionMat,
          elementId,
          kind,
          `building_roof_pv_frame_${c + 1}`,
          [px, py, pz],
          [0, 0, -slopeAngle],
        );
        addAssemblyMesh(
          group,
          new THREE.BoxGeometry(pvPanelW, 0.068, pvPanelD),
          solarCellMat,
          elementId,
          kind,
          `building_roof_pv_panel_${c + 1}`,
          [px + normalX * 0.012, py + normalY * 0.012, pz],
          [0, 0, -slopeAngle],
        );
      }
    }
  } else {
    // Ridge runs along X; triangular gables on +X and -X faces
    const gableGeo = buildGableTriangleGeometry(d, gableRise, 0.24);
    addAssemblyMesh(
      group,
      gableGeo,
      corrugatedCladdingMat,
      elementId,
      kind,
      'building_gable_end_east',
      [w / 2 - 0.12, roofBaseY, 0],
      [0, Math.PI / 2, 0],
    );
    addAssemblyMesh(
      group,
      gableGeo.clone(),
      corrugatedCladdingMat,
      elementId,
      kind,
      'building_gable_end_west',
      [-(w / 2 - 0.12), roofBaseY, 0],
      [0, Math.PI / 2, 0],
    );

    const halfRun = d / 2 + eaveOverhang;
    const slopeAngle = Math.atan2(gableRise, d / 2);
    const slopeLen = Math.hypot(halfRun, (halfRun / (d / 2)) * gableRise);
    const roofLength = w + eaveOverhang * 2;
    const roofMidY = roofBaseY + gableRise - (Math.sin(slopeAngle) * slopeLen) / 2 + 0.09;
    const roofMidZ = (Math.cos(slopeAngle) * slopeLen) / 2;

    for (const side of [-1, 1] as const) {
      addAssemblyMesh(
        group,
        new THREE.BoxGeometry(roofLength, 0.18, slopeLen),
        gableRoofMat,
        elementId,
        kind,
        `building_gable_roof_slope_${side < 0 ? 'north' : 'south'}`,
        [0, roofMidY, side * roofMidZ],
        [side * slopeAngle, 0, 0],
      );
    }
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(roofLength + 0.08, 0.16, 0.36),
      trimSteelMat,
      elementId,
      kind,
      'building_gable_ridge_cap',
      [0, roofBaseY + gableRise + 0.14, 0],
    );

    // Rooftop monocrystalline solar PV array mounted flush on sunlit south roof slope
    const pvCols = Math.max(2, Math.min(5, Math.floor((w - 1.8) / 2.4)));
    const pvPanelW = Math.min(1.85, (w - 2.0) / pvCols - 0.24);
    const pvPanelD = Math.min(2.1, slopeLen * 0.46);
    if (pvPanelW > 0.6 && pvPanelD > 0.8) {
      const normalZ = Math.sin(slopeAngle);
      const normalY = Math.cos(slopeAngle);
      for (let c = 0; c < pvCols; c += 1) {
        const px = ((c + 0.5) / pvCols - 0.5) * (w - 1.6);
        const pz = roofMidZ + normalZ * 0.17;
        const py = roofMidY + normalY * 0.17;
        addAssemblyMesh(
          group,
          new THREE.BoxGeometry(pvPanelW + 0.1, 0.055, pvPanelD + 0.1),
          aluminumMullionMat,
          elementId,
          kind,
          `building_roof_pv_frame_${c + 1}`,
          [px, py, pz],
          [slopeAngle, 0, 0],
        );
        addAssemblyMesh(
          group,
          new THREE.BoxGeometry(pvPanelW, 0.068, pvPanelD),
          solarCellMat,
          elementId,
          kind,
          `building_roof_pv_panel_${c + 1}`,
          [px, py + normalY * 0.012, pz + normalZ * 0.012],
          [slopeAngle, 0, 0],
        );
      }
    }
  }

  // Architectural roof fascia gutters & galvanized corner rain downspouts
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      addAssemblyMesh(
        group,
        new THREE.CylinderGeometry(0.055, 0.055, eaveH + 0.1, 12),
        aluminumMullionMat,
        elementId,
        kind,
        `building_rain_downspout_${sx < 0 ? 'w' : 'e'}_${sz < 0 ? 'n' : 's'}`,
        [sx * (w / 2 + 0.09), plinthH + eaveH * 0.5, sz * (d / 2 + 0.09)],
      );
    }
  }

  // 4. Recessed high-reflectivity glazed curtain-wall bands framed with anodized aluminum sills, lintels & vertical mullions
  const glassH = Math.max(0.84, Math.min(1.6, eaveH * 0.28));
  const glassY = plinthH + eaveH * 0.66;
  const glassOffset = 0.05;
  const frontGlassW = w * 0.88;
  const sideGlassD = d * 0.82;
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(frontGlassW, glassH, 0.08),
    glazingMat,
    elementId,
    kind,
    'building_glazing_strip_front',
    [0, glassY, d / 2 + glassOffset],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(frontGlassW, glassH, 0.08),
    glazingMat,
    elementId,
    kind,
    'building_glazing_strip_rear',
    [0, glassY, -(d / 2 + glassOffset)],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(0.08, glassH, sideGlassD),
    glazingMat,
    elementId,
    kind,
    'building_glazing_strip_east',
    [w / 2 + glassOffset, glassY, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(0.08, glassH, sideGlassD),
    glazingMat,
    elementId,
    kind,
    'building_glazing_strip_west',
    [-(w / 2 + glassOffset), glassY, 0],
  );

  // Horizontal aluminum lintel & sill ledges + crisp vertical window mullions dividing panes
  const frontMullions = Math.max(4, Math.min(9, Math.round(frontGlassW / 2.2)));
  for (const zSide of [-1, 1] as const) {
    const faceLbl = zSide > 0 ? 'front' : 'rear';
    const fz = zSide * (d / 2 + glassOffset + 0.045);
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(frontGlassW + 0.16, 0.09, 0.14),
      aluminumMullionMat,
      elementId,
      kind,
      `building_window_lintel_${faceLbl}`,
      [0, glassY + glassH * 0.5 + 0.04, fz],
    );
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(frontGlassW + 0.16, 0.08, 0.18),
      aluminumMullionMat,
      elementId,
      kind,
      `building_window_sill_${faceLbl}`,
      [0, glassY - glassH * 0.5 - 0.04, fz],
    );
    for (let m = 0; m < frontMullions; m += 1) {
      const mx = (m / (frontMullions - 1) - 0.5) * frontGlassW;
      addAssemblyMesh(
        group,
        new THREE.BoxGeometry(0.065, glassH + 0.04, 0.09),
        aluminumMullionMat,
        elementId,
        kind,
        `building_window_mullion_${faceLbl}_${m}`,
        [mx, glassY, fz],
      );
    }
  }
  const sideMullions = Math.max(3, Math.min(7, Math.round(sideGlassD / 2.2)));
  for (const xSide of [-1, 1] as const) {
    const faceLbl = xSide > 0 ? 'east' : 'west';
    const fx = xSide * (w / 2 + glassOffset + 0.045);
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(0.14, 0.09, sideGlassD + 0.16),
      aluminumMullionMat,
      elementId,
      kind,
      `building_window_lintel_${faceLbl}`,
      [fx, glassY + glassH * 0.5 + 0.04, 0],
    );
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(0.18, 0.08, sideGlassD + 0.16),
      aluminumMullionMat,
      elementId,
      kind,
      `building_window_sill_${faceLbl}`,
      [fx, glassY - glassH * 0.5 - 0.04, 0],
    );
    for (let m = 0; m < sideMullions; m += 1) {
      const mz = (m / (sideMullions - 1) - 0.5) * sideGlassD;
      addAssemblyMesh(
        group,
        new THREE.BoxGeometry(0.09, glassH + 0.04, 0.065),
        aluminumMullionMat,
        elementId,
        kind,
        `building_window_mullion_${faceLbl}_${m}`,
        [fx, glassY, mz],
      );
    }
  }

  // 5. Industrial sectional roll-up loading door + steel frame + loading threshold apron (+Z right bay)
  const doorW = Math.min(3.6, w * 0.28);
  const doorH = Math.min(3.2, eaveH * 0.62);
  const doorX = w >= 11 ? w * 0.24 : 0;
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(doorW, doorH, 0.12),
    rollupDoorMat,
    elementId,
    kind,
    'building_loading_rollup_door',
    [doorX, plinthH + doorH / 2, d / 2 + 0.06],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(doorW + 0.34, 0.2, 0.24),
    trimSteelMat,
    elementId,
    kind,
    'building_loading_door_header',
    [doorX, plinthH + doorH + 0.1, d / 2 + 0.11],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(doorW + 1.1, plinthH, 1.4),
    plinthMat,
    elementId,
    kind,
    'building_loading_concrete_apron',
    [doorX, plinthH / 2, d / 2 + 0.95],
  );

  // 6. Side cooling intake louver vent banks & grounded exterior HVAC chiller units
  const ventH = Math.max(0.85, eaveH * 0.3);
  const ventY = plinthH + eaveH * 0.3;
  for (const side of [-1, 1] as const) {
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(0.18, ventH, Math.min(4.0, d * 0.48)),
      ventMat,
      elementId,
      kind,
      `building_cooling_vent_${side < 0 ? 'west' : 'east'}`,
      [side * (w / 2 + 0.09), ventY, 0],
    );
  }

  const chillerCount = w >= 12 ? 2 : 1;
  const chillerW = Math.min(2.6, w * 0.24);
  const chillerD = 1.65;
  const chillerH = 1.45;
  for (let i = 0; i < chillerCount; i += 1) {
    const cx = chillerCount === 1 ? 0 : (i === 0 ? -1 : 1) * (w * 0.22);
    const cz = -(d / 2 + chillerD * 0.65);
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(chillerW + 0.3, plinthH + 0.8, chillerD + 0.3),
      plinthMat,
      elementId,
      kind,
      `building_chiller_pad_${i + 1}`,
      [cx, (plinthH - 0.8) / 2, cz],
    );
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(chillerW, chillerH, chillerD),
      hvacMat,
      elementId,
      kind,
      `building_exterior_chiller_${i + 1}`,
      [cx, plinthH + chillerH / 2, cz],
    );
    addAssemblyMesh(
      group,
      new THREE.CylinderGeometry(chillerD * 0.28, chillerD * 0.3, 0.22, 16),
      ventMat,
      elementId,
      kind,
      `building_chiller_fan_shroud_${i + 1}`,
      [cx, plinthH + chillerH + 0.11, cz],
    );
  }

  // 7. Cantilevered steel entrance marquise with warm architectural soffit strip + framed glass vestibule + concrete steps
  const canopyX = w >= 11 ? -w * 0.22 : 0;
  const canopyW = Math.min(4.6, w * 0.34);
  const canopyD = 1.9;
  const canopyY = plinthH + Math.min(2.85, eaveH * 0.56);
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(canopyW, 0.16, canopyD),
    trimSteelMat,
    elementId,
    kind,
    'building_entrance_canopy',
    [canopyX, canopyY, d / 2 + canopyD / 2],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(canopyW * 0.78, 0.04, 0.22),
    soffitLightMat,
    elementId,
    kind,
    'building_entrance_soffit_light',
    [canopyX, canopyY - 0.095, d / 2 + canopyD * 0.48],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(canopyW * 0.66, Math.max(2.0, canopyY - plinthH - 0.1), 0.34),
    glazingMat,
    elementId,
    kind,
    'building_entrance_vestibule',
    [canopyX, plinthH + Math.max(2.0, canopyY - plinthH - 0.1) / 2, d / 2 + 0.17],
  );
  // Central aluminum double-door divider & architectural entry landing step
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(0.07, Math.max(2.0, canopyY - plinthH - 0.1), 0.38),
    aluminumMullionMat,
    elementId,
    kind,
    'building_entrance_door_mullion',
    [canopyX, plinthH + Math.max(2.0, canopyY - plinthH - 0.1) / 2, d / 2 + 0.18],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(canopyW * 0.92, plinthH * 0.55, 1.35),
    plinthMat,
    elementId,
    kind,
    'building_entrance_steps',
    [canopyX, plinthH * 0.275, d / 2 + 1.05],
  );
  for (const side of [-1, 1] as const) {
    const colH = Math.max(2.0, canopyY - plinthH);
    addAssemblyMesh(
      group,
      new THREE.CylinderGeometry(0.085, 0.085, colH, 16),
      aluminumMullionMat,
      elementId,
      kind,
      `building_canopy_column_${side < 0 ? 'left' : 'right'}`,
      [canopyX + side * (canopyW * 0.44), plinthH + colH / 2, d / 2 + canopyD - 0.22],
    );
    addAssemblyMesh(
      group,
      new THREE.CylinderGeometry(0.08, 0.08, 0.92, 16),
      bollardMat,
      elementId,
      kind,
      `building_entrance_bollard_${side < 0 ? 'left' : 'right'}`,
      [doorX + side * (doorW * 0.56), plinthH + 0.46, d / 2 + 1.55],
    );
  }

  return group;
}

// ---------------------------------------------------------------------------
// 5. Haul Truck / Heavy Utility Vehicle Assembly (+ Twin SpotLight Headlights)
// ---------------------------------------------------------------------------

export function buildHaulTruckOrVehicleAssembly(
  elementId: string,
  scaleM: number,
  isSelected: boolean,
  enableHeadlights: boolean,
): THREE.Group {
  const kind: AssemblyArchetype = 'haul_truck_vehicle';
  const s = clampDimension(scaleM, 0.4, 4.0, 1.0);

  const group = new THREE.Group();
  group.name = `vehicle:${elementId}`;
  group.userData = { elementId, assemblyKind: kind, headlightsEnabled: enableHeadlights };

  const chassisMat = createRolePbrMaterial('protective_cover', isSelected, {
    color: 0x1e293b,
    roughness: 0.52,
    metalness: 0.68,
  });
  const bodyYellowMat = createRolePbrMaterial('hazard_accent', isSelected, {
    color: 0xeab308,
    roughness: 0.34,
    metalness: 0.26,
  });
  const dumpBedMat = createCustomPbrMaterial(
    { color: 0xd97706, roughness: 0.44, metalness: 0.45 },
    isSelected,
  );
  const cabGlassMat = createCustomPbrMaterial(
    { color: 0x0f172a, roughness: 0.1, metalness: 0.42, opacity: 0.88 },
    isSelected,
  );
  const rubberMat = createCustomPbrMaterial(
    { color: 0x171717, roughness: 0.9, metalness: 0.04 },
    isSelected,
  );
  const hubMat = createCustomPbrMaterial(
    { color: 0xfacc15, roughness: 0.36, metalness: 0.58 },
    isSelected,
  );
  const headlightLensMat = createCustomPbrMaterial(
    {
      color: 0xfffbeb,
      roughness: 0.15,
      metalness: 0.1,
      emissive: 0xfff3c4,
      emissiveIntensity: enableHeadlights ? 1.8 : 0.2,
    },
    isSelected,
  );
  const taillightMat = createCustomPbrMaterial(
    {
      color: 0xdc2626,
      roughness: 0.25,
      metalness: 0.1,
      emissive: 0xef4444,
      emissiveIntensity: 0.65,
    },
    isSelected,
  );
  const chromeMat = createRolePbrMaterial('hvac_metal', isSelected, {
    color: 0xe2e8f0,
    roughness: 0.22,
    metalness: 0.85,
  });

  const wheelR = 0.62 * s;
  const tireW = 0.48 * s;
  const trackHalfX = 1.18 * s;
  const frontAxleZ = 1.72 * s;
  const rearAxleZ = -1.52 * s;
  const chassisY = wheelR + 0.16 * s;

  // Heavy structural steel ladder chassis & front bumper
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(1.95 * s, 0.42 * s, 5.4 * s),
    chassisMat,
    elementId,
    kind,
    'vehicle_chassis_frame',
    [0, chassisY, 0.05 * s],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(2.58 * s, 0.48 * s, 0.36 * s),
    chassisMat,
    elementId,
    kind,
    'vehicle_front_bumper',
    [0, chassisY - 0.02 * s, 2.84 * s],
  );

  // Forward engine hood & radiator grille
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(2.12 * s, 0.96 * s, 1.38 * s),
    bodyYellowMat,
    elementId,
    kind,
    'vehicle_engine_hood',
    [0, chassisY + 0.66 * s, 2.02 * s],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(1.48 * s, 0.72 * s, 0.1 * s),
    chassisMat,
    elementId,
    kind,
    'vehicle_radiator_grille',
    [0, chassisY + 0.62 * s, 2.74 * s],
  );

  // Operator cab body + tinted windshield & side windows + ROPS roof
  const cabY = chassisY + 1.24 * s;
  const cabZ = 0.92 * s;
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(2.24 * s, 1.24 * s, 1.38 * s),
    bodyYellowMat,
    elementId,
    kind,
    'vehicle_operator_cab',
    [0, cabY, cabZ],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(1.92 * s, 0.66 * s, 0.08 * s),
    cabGlassMat,
    elementId,
    kind,
    'vehicle_cab_windshield',
    [0, cabY + 0.14 * s, cabZ + 0.7 * s],
  );
  for (const side of [-1, 1] as const) {
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(0.08 * s, 0.62 * s, 1.02 * s),
      cabGlassMat,
      elementId,
      kind,
      `vehicle_cab_window_${side < 0 ? 'left' : 'right'}`,
      [side * 1.13 * s, cabY + 0.14 * s, cabZ],
    );
  }
  // Roof amber safety beacon
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(0.11 * s, 0.13 * s, 0.2 * s, 14),
    bodyYellowMat,
    elementId,
    kind,
    'vehicle_roof_strobe_beacon',
    [0, cabY + 0.72 * s, cabZ],
  );

  // Heavy ribbed steel dump bed + cab-protector brow
  const bedY = chassisY + 0.96 * s;
  const bedZ = -1.22 * s;
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(2.58 * s, 1.32 * s, 3.05 * s),
    dumpBedMat,
    elementId,
    kind,
    'vehicle_dump_bed',
    [0, bedY, bedZ],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(2.54 * s, 0.14 * s, 1.15 * s),
    dumpBedMat,
    elementId,
    kind,
    'vehicle_dump_cab_canopy',
    [0, cabY + 0.74 * s, 0.85 * s],
  );

  // Vertical chrome exhaust stack
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(0.085 * s, 0.095 * s, 1.65 * s, 12),
    chromeMat,
    elementId,
    kind,
    'vehicle_exhaust_stack',
    [-1.18 * s, cabY + 0.25 * s, 0.25 * s],
  );

  // 4 heavy off-road wheels with metallic hubs (resting cleanly on y = 0)
  const wheelPositions: readonly {
    readonly name: string;
    readonly x: number;
    readonly z: number;
  }[] = [
    { name: 'fl', x: -trackHalfX, z: frontAxleZ },
    { name: 'fr', x: trackHalfX, z: frontAxleZ },
    { name: 'rl', x: -trackHalfX, z: rearAxleZ },
    { name: 'rr', x: trackHalfX, z: rearAxleZ },
  ];
  for (const wp of wheelPositions) {
    addAssemblyMesh(
      group,
      new THREE.CylinderGeometry(wheelR, wheelR, tireW, 20),
      rubberMat,
      elementId,
      kind,
      `vehicle_wheel_tire_${wp.name}`,
      [wp.x, wheelR, wp.z],
      [0, 0, Math.PI / 2],
    );
    addAssemblyMesh(
      group,
      new THREE.CylinderGeometry(wheelR * 0.48, wheelR * 0.48, tireW + 0.06 * s, 16),
      hubMat,
      elementId,
      kind,
      `vehicle_wheel_hub_${wp.name}`,
      [wp.x, wheelR, wp.z],
      [0, 0, Math.PI / 2],
    );
  }

  // Twin forward headlight lenses & rear taillights
  const headlightY = chassisY + 0.48 * s;
  const headlightZ = 2.75 * s;
  const headlightOffsetX = 0.86 * s;
  for (const side of [-1, 1] as const) {
    const sideLabel = side < 0 ? 'left' : 'right';
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(0.28 * s, 0.18 * s, 0.1 * s),
      headlightLensMat,
      elementId,
      kind,
      `vehicle_headlight_lens_${sideLabel}`,
      [side * headlightOffsetX, headlightY, headlightZ],
    );
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(0.24 * s, 0.16 * s, 0.08 * s),
      taillightMat,
      elementId,
      kind,
      `vehicle_taillight_${sideLabel}`,
      [side * 0.96 * s, chassisY + 0.18 * s, -2.74 * s],
    );
  }

  // Working twin forward THREE.SpotLight headlight beams illuminating ground ahead
  if (enableHeadlights) {
    for (const side of [-1, 1] as const) {
      const sideLabel = side < 0 ? 'left' : 'right';
      const spot = new THREE.SpotLight(0xfff4d6, 4.8, 30 * s, Math.PI / 5.5, 0.45, 1.4);
      spot.name = `vehicle_headlight_spotlight_${sideLabel}`;
      spot.position.set(side * headlightOffsetX, headlightY, headlightZ + 0.08 * s);
      spot.castShadow = true;
      spot.shadow.mapSize.set(512, 512);
      spot.userData = {
        elementId,
        assemblyKind: kind,
        lightRole: `headlight_${sideLabel}`,
      };

      const target = new THREE.Object3D();
      target.name = `vehicle_headlight_target_${sideLabel}`;
      target.position.set(side * headlightOffsetX * 0.72, 0, headlightZ + 14 * s);
      target.userData = { elementId, assemblyKind: kind };

      group.add(target);
      spot.target = target;
      group.add(spot);
    }
  }

  return group;
}

// ---------------------------------------------------------------------------
// 6. Urban Forest / Multi-Tree Ecological Cluster Assembly
// ---------------------------------------------------------------------------

export function buildUrbanForestClusterAssembly(
  elementId: string,
  widthM: number,
  depthM: number,
  heightM: number,
  isSelected: boolean,
): THREE.Group {
  const kind: AssemblyArchetype = 'urban_forest_cluster';
  const w = clampDimension(widthM, 4, 80, 14);
  const d = clampDimension(depthM, 4, 80, 14);
  const h = clampDimension(heightM, 3.2, 26, 8.5);
  const rng = createSeededRandom(`${elementId}:${w.toFixed(2)}:${d.toFixed(2)}:${h.toFixed(2)}`);

  const group = new THREE.Group();
  group.name = `urban_forest:${elementId}`;
  group.userData = { elementId, assemblyKind: kind, coneFree: true, jaggedCanopy: true };

  const barkMaterials = [
    createTexturedPbrMaterial('bark_wood', isSelected, {
      color: 0xb89a82,
      roughness: 0.92,
      metalness: 0.02,
      repeatX: 1,
      repeatY: 3,
      size: isBrowserDomEnvironment() ? 256 : 64,
    }),
    createTexturedPbrMaterial('bark_wood', isSelected, {
      color: 0x997d67,
      roughness: 0.94,
      metalness: 0.02,
      repeatX: 1,
      repeatY: 3,
      size: isBrowserDomEnvironment() ? 256 : 64,
    }),
  ] as const;

  // Rich Mata Atlântica sunlit-to-shadow PBR leaf-cluster palette with baked crown AO vertex colors
  const foliagePalette = [
    createTexturedPbrMaterial('leaf_foliage', isSelected, {
      color: 0x1a4020,
      roughness: 0.82,
      metalness: 0.02,
      repeatX: 2,
      repeatY: 2,
      envMapIntensity: 0.72,
      vertexColors: true,
    }),
    createTexturedPbrMaterial('leaf_foliage', isSelected, {
      color: 0x265729,
      roughness: 0.82,
      metalness: 0.02,
      repeatX: 2,
      repeatY: 2,
      envMapIntensity: 0.72,
      vertexColors: true,
    }),
    createTexturedPbrMaterial('leaf_foliage', isSelected, {
      color: 0x346b2f,
      roughness: 0.8,
      metalness: 0.02,
      repeatX: 2,
      repeatY: 2,
      envMapIntensity: 0.74,
      vertexColors: true,
    }),
    createTexturedPbrMaterial('leaf_foliage', isSelected, {
      color: 0x447834,
      roughness: 0.8,
      metalness: 0.02,
      repeatX: 2,
      repeatY: 2,
      envMapIntensity: 0.74,
      vertexColors: true,
    }),
    createTexturedPbrMaterial('leaf_foliage', isSelected, {
      color: 0x2d5a2e,
      roughness: 0.83,
      metalness: 0.02,
      repeatX: 2,
      repeatY: 2,
      envMapIntensity: 0.72,
      vertexColors: true,
    }),
  ] as const;

  // Deterministic multi-tree grove arranged via golden-angle phyllotaxis
  const treeCount = Math.max(8, Math.min(14, Math.round(Math.sqrt(w * d) * 0.72)));
  const goldenAngle = 2.399963229728653;

  for (let i = 0; i < treeCount; i += 1) {
    const radialNorm = Math.sqrt((i + 0.45) / treeCount);
    const angle = i * goldenAngle + rng() * 0.35;
    const tx = Math.cos(angle) * radialNorm * (w * 0.42);
    const tz = Math.sin(angle) * radialNorm * (d * 0.42);

    const treeScale = 0.68 + rng() * 0.54;
    const totalH = h * treeScale;
    const trunkH = totalH * 0.44;
    const trunkRootDepth = 1.4; // Rooted below y = 0 so trunks NEVER float on hilly forest slopes
    const trunkBotR = Math.max(0.16, totalH * 0.038);
    const trunkTopR = trunkBotR * 0.54;

    const barkMat = barkMaterials[i % barkMaterials.length] ?? barkMaterials[0];
    const leanX = (rng() - 0.5) * 0.07;
    const leanZ = (rng() - 0.5) * 0.07;

    addAssemblyMesh(
      group,
      new THREE.CylinderGeometry(trunkTopR, trunkBotR, trunkH + trunkRootDepth, 12),
      barkMat,
      elementId,
      kind,
      `forest_tree_trunk_${i + 1}`,
      [tx, (trunkH - trunkRootDepth) / 2, tz],
      [leanX, rng() * Math.PI, leanZ],
    );

    // Smooth high-subdivision 6-lobe organic foliage crown with baked crown AO (ZERO origami facets)
    const canopyBaseY = trunkH * 0.86;
    const primaryRadius = Math.max(1.15, totalH * 0.29);
    const canopyGeo = createOrganicCanopyGeometry(hashSeedString(`${elementId}:${i}`) % 9973, primaryRadius);
    const matIdx = i % foliagePalette.length;
    const foliageMat = foliagePalette[matIdx] ?? foliagePalette[0];

    addAssemblyMesh(
      group,
      canopyGeo,
      foliageMat,
      elementId,
      kind,
      `forest_tree_${i + 1}_canopy_1`,
      [tx, canopyBaseY, tz],
      [(rng() - 0.5) * 0.1, rng() * Math.PI * 2, (rng() - 0.5) * 0.1],
    );
  }

  // 4 low organic jagged understory fern/shrub clusters
  for (let sIdx = 0; sIdx < 4; sIdx += 1) {
    const sAngle = (sIdx * Math.PI * 2) / 4 + 0.45;
    const sx = Math.cos(sAngle) * (w * 0.34);
    const sz = Math.sin(sAngle) * (d * 0.34);
    const shrubR = 0.65 + rng() * 0.4;
    const shrubMat = foliagePalette[(sIdx + 2) % foliagePalette.length] ?? foliagePalette[0];
    addAssemblyMesh(
      group,
      createOrganicCanopyGeometry(hashSeedString(`${elementId}:shrub:${sIdx}`) % 9973, shrubR),
      shrubMat,
      elementId,
      kind,
      `forest_understory_shrub_${sIdx + 1}`,
      [sx, -0.15, sz],
      [0, rng() * Math.PI * 2, 0],
    );
  }

  return group;
}

// ---------------------------------------------------------------------------
// 7. Monitoring Wellhead with Subsurface Screened Casing & 4 Safety Bollards
// ---------------------------------------------------------------------------

export function buildWellheadWithCasingAssembly(
  elementId: string,
  depthM: number,
  statusHex: number,
  isSelected: boolean,
): THREE.Group {
  const kind: AssemblyArchetype = 'wellhead_casing';
  const depth = clampDimension(depthM, 2.5, 120, 10);
  const safeStatusHex =
    typeof statusHex === 'number' && Number.isFinite(statusHex) ? statusHex : 0x10b981;

  const group = new THREE.Group();
  group.name = `wellhead:${elementId}`;
  group.userData = { elementId, assemblyKind: kind, statusHex: safeStatusHex };

  const casingMat = createRolePbrMaterial('well_casing', isSelected, {
    color: 0x0ea5e9,
    roughness: 0.34,
    metalness: 0.28,
  });
  const screenMat = createCustomPbrMaterial(
    {
      color: safeStatusHex,
      roughness: 0.32,
      metalness: 0.3,
      emissive: safeStatusHex,
      emissiveIntensity: isSelected ? 0.48 : 0.22,
    },
    isSelected,
  );
  const wellPadMat = createRolePbrMaterial('well_pad', isSelected);
  const standpipeMat = createRolePbrMaterial('protective_cover', isSelected);
  const bollardMat = createRolePbrMaterial('hazard_accent', isSelected);
  const steelCapMat = createRolePbrMaterial('hvac_metal', isSelected);

  // Subsurface solid upper casing (0 to -62% depth)
  const upperLen = depth * 0.62;
  const screenLen = Math.max(0.8, depth * 0.34);
  const sumpLen = Math.max(0.25, depth - upperLen - screenLen);

  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(0.18, 0.18, upperLen, 20),
    casingMat,
    elementId,
    kind,
    'well_subsurface_casing',
    [0, -upperLen / 2, 0],
  );

  // Subsurface bentonite sanitary seal collar near top
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(0.3, 0.3, 0.45, 18),
    wellPadMat,
    elementId,
    kind,
    'well_bentonite_seal_collar',
    [0, -0.35, 0],
  );

  // Subsurface screened intake section (status-colored)
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(0.21, 0.21, screenLen, 20),
    screenMat,
    elementId,
    kind,
    'well_screened_interval',
    [0, -(upperLen + screenLen / 2), 0],
  );

  // Subsurface bottom sediment sump cap
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(0.21, 0.16, sumpLen, 16),
    standpipeMat,
    elementId,
    kind,
    'well_bottom_sump_cap',
    [0, -(upperLen + screenLen + sumpLen / 2), 0],
  );

  // Surface concrete well pad + sloped mortar collar
  const padH = 0.22;
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(1.5, padH, 1.5),
    wellPadMat,
    elementId,
    kind,
    'well_surface_concrete_pad',
    [0, padH / 2, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(0.32, 0.4, 0.14, 18),
    wellPadMat,
    elementId,
    kind,
    'well_grout_apron_collar',
    [0, padH + 0.07, 0],
  );

  // Steel protective standpipe + bolted collar flange + telemetry status ring
  const pipeH = 0.94;
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(0.16, 0.16, pipeH, 28),
    standpipeMat,
    elementId,
    kind,
    'well_protective_standpipe',
    [0, padH + pipeH / 2, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(0.178, 0.178, 0.15, 28),
    screenMat,
    elementId,
    kind,
    'well_status_collar_ring',
    [0, padH + pipeH * 0.72, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(0.22, 0.22, 0.055, 28),
    steelCapMat,
    elementId,
    kind,
    'well_top_bolted_flange',
    [0, padH + pipeH - 0.02, 0],
  );

  // Lockable hinged cap + padlock hasp + stainless telemetry whip antenna
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(0.195, 0.195, 0.1, 28),
    steelCapMat,
    elementId,
    kind,
    'well_lockable_cap',
    [0, padH + pipeH + 0.05, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(0.08, 0.12, 0.1),
    bollardMat,
    elementId,
    kind,
    'well_padlock_hasp',
    [0.2, padH + pipeH - 0.02, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(0.014, 0.022, 0.52, 12),
    steelCapMat,
    elementId,
    kind,
    'well_telemetry_antenna',
    [-0.1, padH + pipeH + 0.34, 0],
  );

  // 4 yellow safety bollards at pad corners
  const bollardOffset = 0.58;
  const bollardH = 0.88;
  const corners: readonly (readonly [string, number, number])[] = [
    ['nw', -bollardOffset, -bollardOffset],
    ['ne', bollardOffset, -bollardOffset],
    ['sw', -bollardOffset, bollardOffset],
    ['se', bollardOffset, bollardOffset],
  ];
  for (const [cornerName, bx, bz] of corners) {
    addAssemblyMesh(
      group,
      new THREE.CylinderGeometry(0.075, 0.075, bollardH, 18),
      bollardMat,
      elementId,
      kind,
      `well_safety_bollard_${cornerName}`,
      [bx, padH + bollardH / 2, bz],
    );
    addAssemblyMesh(
      group,
      new THREE.SphereGeometry(0.075, 16, 12),
      bollardMat,
      elementId,
      kind,
      `well_safety_bollard_cap_${cornerName}`,
      [bx, padH + bollardH, bz],
    );
  }

  return group;
}

// ---------------------------------------------------------------------------
// Supporting Multi-Part Assemblies for Telemetry Sensors, Plumes & Strata
// ---------------------------------------------------------------------------

function buildSensorTelemetryAssembly(
  elementId: string,
  heightM: number,
  statusHex: number,
  isSelected: boolean,
): THREE.Group {
  const kind: AssemblyArchetype = 'sensor_station';
  const h = clampDimension(heightM, 2.2, 12, 4.2);
  const group = new THREE.Group();
  group.name = `sensor_station:${elementId}`;
  group.userData = { elementId, assemblyKind: kind };

  const concreteMat = createRolePbrMaterial('concrete_base', isSelected);
  const mastMat = createRolePbrMaterial('hvac_metal', isSelected);
  const enclosureMat = createRolePbrMaterial('protective_cover', isSelected);
  const solarMat = createCustomPbrMaterial(
    { color: 0x1e3a8a, roughness: 0.18, metalness: 0.52 },
    isSelected,
  );
  const beaconMat = createCustomPbrMaterial(
    {
      color: statusHex,
      roughness: 0.22,
      metalness: 0.15,
      emissive: statusHex,
      emissiveIntensity: 0.6,
    },
    isSelected,
  );

  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(1.1, 0.26, 1.1),
    concreteMat,
    elementId,
    kind,
    'sensor_concrete_pad',
    [0, 0.13, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(0.07, 0.1, h, 24),
    mastMat,
    elementId,
    kind,
    'sensor_galvanized_mast',
    [0, 0.26 + h / 2, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.CylinderGeometry(0.024, 0.024, 1.05, 14),
    mastMat,
    elementId,
    kind,
    'sensor_instrument_crossarm',
    [0, 0.26 + h * 0.9, 0],
    [0, 0, Math.PI / 2],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(0.55, 0.65, 0.35),
    enclosureMat,
    elementId,
    kind,
    'sensor_nema_enclosure',
    [0.24, 0.26 + h * 0.45, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.BoxGeometry(0.9, 0.06, 0.62),
    solarMat,
    elementId,
    kind,
    'sensor_solar_panel',
    [0, 0.26 + h * 0.78, 0.18],
    [0.45, 0, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.SphereGeometry(0.16, 22, 16),
    beaconMat,
    elementId,
    kind,
    'sensor_status_beacon',
    [0, 0.26 + h + 0.12, 0],
  );

  return group;
}

function buildSubsurfacePlumeAssembly(
  elementId: string,
  widthM: number,
  depthM: number,
  heightM: number,
  statusHex: number,
  isSelected: boolean,
): THREE.Group {
  const kind: AssemblyArchetype = 'subsurface_volume';
  const w = clampDimension(widthM, 3, 120, 18);
  const d = clampDimension(depthM, 3, 120, 12);
  const h = clampDimension(heightM, 1.2, 40, 4);
  const group = new THREE.Group();
  group.name = `plume:${elementId}`;
  group.userData = { elementId, assemblyKind: kind };

  const outerMat = createCustomPbrMaterial(
    { color: 0xf43f5e, roughness: 0.46, metalness: 0.05, opacity: isSelected ? 0.44 : 0.28 },
    isSelected,
  );
  const midMat = createCustomPbrMaterial(
    { color: 0xe11d48, roughness: 0.42, metalness: 0.08, opacity: isSelected ? 0.56 : 0.4 },
    isSelected,
  );
  const coreMat = createCustomPbrMaterial(
    {
      color: statusHex,
      roughness: 0.35,
      metalness: 0.12,
      opacity: 0.65,
      emissive: statusHex,
      emissiveIntensity: 0.28,
    },
    isSelected,
  );
  const ringMat = createRolePbrMaterial('hazard_accent', isSelected, { opacity: 0.75 });

  const shells: readonly { readonly name: string; readonly s: number; readonly mat: THREE.Material }[] =
    [
      { name: 'plume_outer_dissolved_halo', s: 1.0, mat: outerMat },
      { name: 'plume_mid_isoconcentration', s: 0.72, mat: midMat },
      { name: 'plume_hotspot_core', s: 0.42, mat: coreMat },
    ];
  for (const shell of shells) {
    const geo = new THREE.SphereGeometry(0.5, 32, 24);
    geo.scale(w * shell.s, h * shell.s, d * shell.s);
    addAssemblyMesh(group, geo, shell.mat, elementId, kind, shell.name, [0, 0, 0]);
  }
  const contourR = Math.max(1.5, Math.min(w, d) * 0.45);
  addAssemblyMesh(
    group,
    new THREE.TorusGeometry(contourR, 0.085, 12, 48),
    ringMat,
    elementId,
    kind,
    'plume_perimeter_isoline_upper',
    [0, h * 0.28, 0],
    [Math.PI / 2, 0, 0],
  );
  addAssemblyMesh(
    group,
    new THREE.TorusGeometry(contourR * 0.68, 0.075, 12, 40),
    ringMat,
    elementId,
    kind,
    'plume_perimeter_isoline_lower',
    [0, -h * 0.22, 0],
    [Math.PI / 2, 0, 0],
  );

  return group;
}

function buildStratifiedSoilAssembly(
  elementId: string,
  widthM: number,
  depthM: number,
  heightM: number,
  isSelected: boolean,
): THREE.Group {
  const kind: AssemblyArchetype = 'subsurface_volume';
  const w = clampDimension(widthM, 4, 200, 40);
  const d = clampDimension(depthM, 4, 200, 40);
  const h = clampDimension(heightM, 1, 60, 6);
  const group = new THREE.Group();
  group.name = `stratum:${elementId}`;
  group.userData = { elementId, assemblyKind: kind };

  const horizonColors = [0x64748b, 0x57534e, 0x78716c, 0x475569, 0x334155] as const;
  const sliceH = h / horizonColors.length;
  for (let i = 0; i < horizonColors.length; i += 1) {
    const color = horizonColors[i] ?? 0x475569;
    const mat = createCustomPbrMaterial(
      { color, roughness: 0.92, metalness: 0.03, opacity: isSelected ? 0.42 : 0.24 },
      isSelected,
    );
    const yPos = -h / 2 + sliceH * (i + 0.5);
    addAssemblyMesh(
      group,
      new THREE.BoxGeometry(w, sliceH * 0.96, d),
      mat,
      elementId,
      kind,
      `stratum_horizon_layer_${i + 1}`,
      [0, yPos, 0],
    );
  }
  return group;
}

// ---------------------------------------------------------------------------
// 8. Smart Multi-Vertical Dispatcher: buildRichAssemblyForElement
// ---------------------------------------------------------------------------

function normalizeSearchText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function collectElementDescriptorText(el: RichTwinElementInput): string {
  const parts: string[] = [el.label, el.id];
  if (el.assetFamily !== undefined) {
    parts.push(el.assetFamily);
  }
  if (Array.isArray(el.tags)) {
    for (const tag of el.tags) {
      if (typeof tag === 'string') {
        parts.push(tag);
      }
    }
  }
  for (const [key, val] of Object.entries(el.attributes)) {
    if (typeof val === 'string') {
      parts.push(key, val);
    }
  }
  return normalizeSearchText(parts.join(' '));
}

function extractExplicitAssetFamily(el: RichTwinElementInput): AssetFamily33 | null {
  if (el.assetFamily !== undefined && ASSET_FAMILY_SET.has(el.assetFamily)) {
    return el.assetFamily;
  }
  const attrVal = el.attributes.assetFamily;
  if (typeof attrVal === 'string' && ASSET_FAMILY_SET.has(attrVal)) {
    return attrVal as AssetFamily33;
  }
  return null;
}

const CLARIFIER_PATTERN =
  /\b(clarifier|clarificador|decantador|decanter|sedimentador|espessador|thickener)\b/;
const AERATION_BASIN_PATTERN =
  /\b(aeracao|aeration|biofiltro|biofilter|lagoa|lagoon|bacia|basin|lodo\s+ativado|wetland|alagado|equalizacao|estabilizacao|tanque\s+de\s+aeracao)\b/;
const UASB_TANK_PATTERN =
  /\b(uasb|tanque|tank|reator|reactor|digestor|digester|biodigestor|silo|bess|reservatorio|armazenamento|caldeira)\b/;
const VEHICLE_PATTERN =
  /\b(caminhao|truck|haul|veiculo|vehicle|van|frota|fleet|escavadeira|excavator|carregadeira|loader|trator|tractor|pickup|utilitario)\b/;
const FOREST_PATTERN =
  /\b(floresta|forest|arvore|tree|mata|vegetacao|vegetation|bosque|grove|parque|riparian|ciliar|reflorestamento|arborizacao|habitat|reserva\s+legal|corredor\s+ecologico)\b/;
const WELL_PATTERN =
  /\b(poco|well|wellhead|piezometro|piezometer|sondagem|borehole|captacao\s+subterranea)\b/;
const BUILDING_PATTERN =
  /\b(galpao|edificio|building|data\s*center|datacenter|pump\s*house|casa\s+de\s+bombas|estacao|station|subestacao|substation|planta|usina|fabrica|armazem|warehouse|escritorio|office|laboratorio|nave|pavilhao)\b/;

export function resolveAssetFamilyForElement(el: RichTwinElementInput): AssetFamily33 {
  const explicit = extractExplicitAssetFamily(el);
  if (explicit !== null) {
    return explicit;
  }
  const text = collectElementDescriptorText(el);
  if (CLARIFIER_PATTERN.test(text)) return 'treatment_system';
  if (AERATION_BASIN_PATTERN.test(text)) return 'lake';
  if (UASB_TANK_PATTERN.test(text)) return 'tank';
  if (VEHICLE_PATTERN.test(text)) return 'vehicle';
  if (FOREST_PATTERN.test(text)) return 'habitat';
  if (el.family === 'monitoring_well' || WELL_PATTERN.test(text)) return 'well';
  if (BUILDING_PATTERN.test(text)) return 'building';

  const fallbackByTwinFamily: Readonly<Record<TwinElementFamily, AssetFamily33>> = {
    monitoring_well: 'well',
    soil_stratum: 'stratum',
    contaminant_plume: 'plume',
    engineered_structure: 'building',
    emission_source: 'emission_source',
    iot_sensor: 'sensor',
    sensitive_receptor: 'habitat',
    water_body: 'lake',
  };
  return fallbackByTwinFamily[el.family];
}

export function buildRichAssemblyForElement(
  el: RichTwinElementInput,
  statusHex: number,
  isSelected: boolean,
  pickableOut: THREE.Object3D[],
): THREE.Group {
  const text = collectElementDescriptorText(el);
  const explicitFamily = extractExplicitAssetFamily(el);
  const resolvedAssetFamily = resolveAssetFamilyForElement(el);

  const w = el.dimensions.width;
  const d = el.dimensions.depth;
  const h = el.dimensions.height;
  const radialApprox = Math.max(w, d) * 0.5;

  let group: THREE.Group;
  let assemblyKind: AssemblyArchetype;
  let groundY = Math.max(0, el.position.z);

  if (CLARIFIER_PATTERN.test(text) || explicitFamily === 'treatment_system') {
    group = buildCircularClarifierAssembly(el.id, radialApprox, h, isSelected);
    assemblyKind = 'circular_clarifier';
  } else if (
    AERATION_BASIN_PATTERN.test(text) ||
    explicitFamily === 'lake' ||
    explicitFamily === 'river' ||
    explicitFamily === 'spring'
  ) {
    group = buildAerationBiofilterBasinAssembly(el.id, w, d, h, isSelected);
    assemblyKind = 'aeration_biofilter_basin';
  } else if (
    UASB_TANK_PATTERN.test(text) ||
    explicitFamily === 'tank' ||
    explicitFamily === 'emission_source'
  ) {
    group = buildUasbOrCylindricalTankAssembly(el.id, radialApprox, h, isSelected);
    assemblyKind = 'cylindrical_tank_uasb';
  } else if (VEHICLE_PATTERN.test(text) || explicitFamily === 'vehicle') {
    const vehicleScale = clampDimension(Math.max(w, d) / 5.6, 0.55, 2.8, 1.0);
    const enableHeadlights =
      el.attributes.headlights !== false && el.attributes.enableHeadlights !== false;
    group = buildHaulTruckOrVehicleAssembly(el.id, vehicleScale, isSelected, enableHeadlights);
    assemblyKind = 'haul_truck_vehicle';
  } else if (FOREST_PATTERN.test(text) || explicitFamily === 'habitat') {
    group = buildUrbanForestClusterAssembly(el.id, w, d, h, isSelected);
    assemblyKind = 'urban_forest_cluster';
  } else if (
    el.family === 'monitoring_well' ||
    explicitFamily === 'well' ||
    WELL_PATTERN.test(text)
  ) {
    const wellDepth = Math.max(4, h, Math.abs(el.position.z));
    group = buildWellheadWithCasingAssembly(el.id, wellDepth, statusHex, isSelected);
    assemblyKind = 'wellhead_casing';
    groundY = 0;
  } else if (BUILDING_PATTERN.test(text) || explicitFamily === 'building') {
    group = buildDataCenterOrPumpHouseAssembly(el.id, w, d, h, isSelected);
    assemblyKind = 'datacenter_pumphouse';
  } else {
    switch (el.family) {
      case 'water_body':
        group = buildAerationBiofilterBasinAssembly(el.id, w, d, h, isSelected);
        assemblyKind = 'aeration_biofilter_basin';
        break;
      case 'emission_source':
        group = buildUasbOrCylindricalTankAssembly(el.id, Math.max(1.8, radialApprox), Math.max(6, h), isSelected);
        assemblyKind = 'cylindrical_tank_uasb';
        break;
      case 'iot_sensor':
        group = buildSensorTelemetryAssembly(el.id, h, statusHex, isSelected);
        assemblyKind = 'sensor_station';
        break;
      case 'contaminant_plume':
        group = buildSubsurfacePlumeAssembly(el.id, w, d, h, statusHex, isSelected);
        assemblyKind = 'subsurface_volume';
        groundY = el.position.z;
        break;
      case 'soil_stratum':
        group = buildStratifiedSoilAssembly(el.id, w, d, h, isSelected);
        assemblyKind = 'subsurface_volume';
        groundY = el.position.z;
        break;
      case 'sensitive_receptor':
        group = buildDataCenterOrPumpHouseAssembly(
          el.id,
          Math.max(6, w),
          Math.max(5, d),
          Math.max(3.6, h),
          isSelected,
        );
        assemblyKind = 'datacenter_pumphouse';
        break;
      case 'engineered_structure':
      default:
        group = buildDataCenterOrPumpHouseAssembly(el.id, w, d, h, isSelected);
        assemblyKind = 'datacenter_pumphouse';
        break;
    }
  }

  group.position.set(el.position.x, groundY, -el.position.y);
  group.userData = {
    ...group.userData,
    elementId: el.id,
    family: el.family,
    assetFamily: resolvedAssetFamily,
    assemblyKind,
  };

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.userData = {
        ...obj.userData,
        elementId: el.id,
        assemblyKind,
      };
      pickableOut.push(obj);
    }
  });

  return group;
}
