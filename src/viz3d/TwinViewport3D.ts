// AGPL-3.0-only — Cinema-grade lazy-loaded Three.js 3D environmental digital twin viewport (AT-107, AT-108 & AT-105B).

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type {
  ObservationVerdict,
  SpatialPoint3D,
  ThresholdStatus,
  TransportFieldLayerSpec,
  TwinElement,
} from '../contracts/types.ts';
import {
  resolveRightClickGestureIntent,
} from '../domain/smartContextMenuEngine.ts';
import {
  buildDefaultComplexSubsurfaceGeology,
  type SubsurfaceGeologyModel,
} from '../domain/subsurfaceGeology3dEngine.ts';
import {
  OUT_OF_VIEWPORT_ACTION_LABEL,
  clampGlobalVerticalExaggeration,
  computeModelBoundsFromElements,
  evaluateModelOutOfViewport,
  type ModelBounds3D,
  type OutOfViewportEvaluation,
} from '../domain/cadVertexAndSealZoomEngine.ts';
import type { Imported3dSceneAssembly } from '../domain/bimIfcGisCad3dBridgeEngine.ts';
import {
  DIFF_OVERLAY_COLORS,
  MAX_ORBIT_TARGET_XZ_M,
  MAX_ORBIT_TARGET_Y_M,
  MIN_ORBIT_TARGET_XZ_M,
  MIN_ORBIT_TARGET_Y_M,
  clampSubsurfaceOrbitPose,
  computeCameraPresetPose,
  computeSceneBoundingBoxFromElements,
  type CameraPresetId,
  type OrbitCameraPose,
  type Scene3dDiffOverlayResult,
} from './cinemaControlsAndCrossSectionEngine.ts';
import {
  buildCompleteSubsurfaceGeology3D,
  type SubsurfaceGeology3dHandle,
} from './subsurfaceGeology3dBuilder.ts';
import {
  ATMOSPHERE_PRESETS,
  applyAtmospherePreset,
  buildContextualTerrainAndAerialBase,
  computeTerrainElevationMeters,
  configureCinemaRenderer,
  disposeTerrainBaseGroup,
  type AtmospherePresetId,
  type TerrainBaseStyle,
  type TerrainSiteElementFootprint,
} from './cinemaAtmosphereTerrain.ts';
import { buildRichAssemblyForElement } from './glbAssetPipeline.ts';
import {
  buildAabbFromTwinElement,
  computeLookDirection,
  computeSolarDirection,
  createDefaultCameraPose,
  mapEnuToRenderYUp,
  stepLocalViewPose,
  type AabbObstacle,
  type LocalCameraPose,
} from './localViewController.ts';
import {
  CINEMA_QUALITY_PROFILES,
  createArchitecturalPbrTextureSet,
  createInstancedOrganicForest,
  createPhotorealReflectiveLake,
  createPhysicalAtmosphereSky,
  createSafeCinemaComposer,
  type CinemaQualityTier,
  type ForestExclusionZone,
  type InstancedOrganicForestHandle,
  type PhotorealReflectiveLakeHandle,
  type PhysicalAtmosphereSkyHandle,
  type SafeCinemaComposerHandle,
} from './photorealWaterForestSky.ts';
import {
  buildAnimatedRouteFlowPipes,
  buildHorizonPerimeterBackdrop,
  buildTerrainHeatmapPlumeOverlay,
  buildVolumetricPlumeIsoshells,
  buildVoxelOverlayGroup,
  computeDistance3DMeters,
  snapPositionToGrid,
  type TwinViewportRouteFlow,
} from './sceneCadEditorEngine.ts';

export type { CinemaQualityTier } from './photorealWaterForestSky.ts';
export type { TwinViewportRouteFlow } from './sceneCadEditorEngine.ts';
export type { OrbitCameraPose } from './cinemaControlsAndCrossSectionEngine.ts';
export type { OutOfViewportEvaluation } from '../domain/cadVertexAndSealZoomEngine.ts';

export type CadCreateMode =
  | 'none'
  | 'add_well'
  | 'add_tank'
  | 'add_fault'
  | 'add_lens'
  | 'draw_section'
  | 'draw_boundary';

export interface TwinViewportOptions {
  readonly showShadowZone?: boolean;
  readonly showLabels?: boolean;
  readonly hidePinsCompletely?: boolean;
  readonly solarHourBrt?: number;
  readonly highLodEnabled?: boolean;
  readonly atmospherePreset?: AtmospherePresetId;
  readonly terrainStyle?: TerrainBaseStyle;
  readonly qualityTier?: CinemaQualityTier;
  readonly routeFlows?: readonly TwinViewportRouteFlow[];
  readonly showVoxels?: boolean;
  readonly showCrossSection?: boolean;
  readonly firstPersonMode?: boolean;
  readonly cadToolMode?: 'select' | 'move_snap' | 'measure';
  readonly verticalExaggeration?: number;
  readonly importedAssembly?: Imported3dSceneAssembly | null;
  readonly diffOverlay?: Scene3dDiffOverlayResult | null;
  readonly terrainOpacity?: number;
  readonly subsurfaceGeology?: SubsurfaceGeologyModel | null;
  readonly subsurfaceVisible?: boolean;
  readonly showFaults?: boolean;
  readonly showWaterTable?: boolean;
  readonly showBoreholes3d?: boolean;
  readonly clipPlaneX?: number | null;
  readonly clipPlaneY?: number | null;
  readonly clipPlaneZ?: number | null;
  readonly customSectionLine?: {
    readonly ax: number;
    readonly ay: number;
    readonly bx: number;
    readonly by: number;
  } | null;
  readonly cadCreateMode?: CadCreateMode;
  readonly transportFields?: readonly TransportFieldLayerSpec[];
}

export interface TwinViewportCallbacks {
  readonly onHoverCoords?: (
    coords: { readonly x: number; readonly y: number; readonly z: number } | null,
  ) => void;
  readonly onMoveElement?: (
    elementId: string,
    nextPos: { readonly x: number; readonly y: number; readonly z: number },
  ) => void;
  readonly onMeasureDistance?: (result: {
    readonly distanceM: number;
    readonly pointA: { x: number; y: number; z: number };
    readonly pointB: { x: number; y: number; z: number };
  }) => void;
  readonly onOrbitPoseChange?: (pose: OrbitCameraPose) => void;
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
  readonly onOutOfViewportChange?: (evaluation: OutOfViewportEvaluation) => void;
}

export interface TwinViewportHandle {
  updateScene(
    elements: readonly TwinElement[],
    verdicts: readonly ObservationVerdict[],
    selectedId: string | null,
    options?: TwinViewportOptions,
  ): void;
  setSolarHour(hourBrt: number): void;
  setVerticalExaggeration?(factor: number): number;
  getVerticalExaggeration?(): number;
  isModelOutOfViewport?(): OutOfViewportEvaluation;
  resetCamera(): void;
  applyCameraPreset?(presetId: CameraPresetId): void;
  focusElement?(elementId: string): void;
  captureCleanPngDataUrl?(): string | null;
  getOrbitPose?(): OrbitCameraPose;
  setOrbitPose?(pose: OrbitCameraPose): void;
  attachHost?(nextHost: HTMLElement): void;
  dispose(): void;
}

const STATUS_HEX: Readonly<Record<ThresholdStatus, number>> = {
  compliant: 0x10b981,
  alert_vp: 0xf59e0b,
  exceeded_vi: 0xef4444,
};

const FIRST_PERSON_EYE_HEIGHT_M = 1.7;
const FIRST_PERSON_WALK_SPEED_MPS = 6.2;
const DEFAULT_ORBIT_AZIMUTH = 0.72;
const DEFAULT_ORBIT_ELEVATION = 0.52;
const DEFAULT_ORBIT_RADIUS = 84;

const TEXTURE_SLOTS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'emissiveMap',
  'bumpMap',
  'alphaMap',
  'envMap',
  'lightMap',
] as const;

function worstElementStatus(
  elementId: string,
  verdicts: readonly ObservationVerdict[],
): ThresholdStatus {
  let worst: ThresholdStatus = 'compliant';
  for (const v of verdicts) {
    if (v.elementId !== elementId) continue;
    if (v.status === 'exceeded_vi') return 'exceeded_vi';
    if (v.status === 'alert_vp') worst = 'alert_vp';
  }
  return worst;
}

function disposeMaterialWithTextures(
  material: THREE.Material,
  disposedTextures: Set<THREE.Texture>,
): void {
  const matRecord = material as unknown as Record<string, unknown>;
  for (const slot of TEXTURE_SLOTS) {
    const tex = matRecord[slot];
    if (tex instanceof THREE.Texture && !disposedTextures.has(tex)) {
      disposedTextures.add(tex);
      tex.dispose();
    }
  }
  material.dispose();
}

function disposeObjectTree(root: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  const disposedTextures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.LineSegments ||
      obj instanceof THREE.Points
    ) {
      if (obj.geometry instanceof THREE.BufferGeometry && !disposedGeos.has(obj.geometry)) {
        disposedGeos.add(obj.geometry);
        obj.geometry.dispose();
      }
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) {
          if (!disposedMats.has(m)) {
            disposedMats.add(m);
            disposeMaterialWithTextures(m, disposedTextures);
          }
        }
      } else if (obj.material && !disposedMats.has(obj.material)) {
        disposedMats.add(obj.material);
        disposeMaterialWithTextures(obj.material, disposedTextures);
      }
    }
  });
}

function disposeManagedSceneTexture(texture: THREE.Texture | null): void {
  if (!texture) return;
  const meta = texture.userData as Record<string, unknown> | undefined;
  const pmremTarget = meta?.['__cinemaPmremRenderTarget'] as { dispose?: () => void } | undefined;
  if (pmremTarget && typeof pmremTarget.dispose === 'function') {
    pmremTarget.dispose();
  } else {
    texture.dispose();
  }
}

function enhanceSpecularWaterMaterials(root: THREE.Object3D, isWaterBodyElement: boolean): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const lowerName = obj.name.toLowerCase();
    const isWaterSurface =
      lowerName.includes('water') ||
      lowerName.includes('pond') ||
      lowerName.includes('lagoon') ||
      (isWaterBodyElement && (lowerName.includes('surface') || lowerName.includes('basin')));
    if (!isWaterSurface) return;

    const applyWaterGloss = (mat: THREE.Material): void => {
      if (mat instanceof THREE.MeshStandardMaterial) {
        mat.color.setHex(0x134e63);
        mat.roughness = 0.24;
        mat.metalness = 0.16;
        mat.envMapIntensity = 0.52;
        mat.transparent = true;
        mat.opacity = 0.9;
        mat.needsUpdate = true;
      }
    };

    if (Array.isArray(obj.material)) {
      obj.material.forEach(applyWaterGloss);
    } else if (obj.material) {
      applyWaterGloss(obj.material);
    }
  });
}

function buildLowLodFallbackElement(
  el: TwinElement,
  statusHex: number,
  isSelected: boolean,
  pickableOut: THREE.Object3D[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = `lowlod:${el.id}`;

  let geometry: THREE.BufferGeometry;
  let material: THREE.MeshStandardMaterial;
  let baseY = Math.max(0, el.position.z);

  if (el.family === 'monitoring_well') {
    const r = Math.max(0.45, Math.min(0.9, el.dimensions.width * 0.45));
    const depth = Math.max(4, el.dimensions.height);
    geometry = new THREE.CylinderGeometry(r, r, depth, 16);
    material = new THREE.MeshStandardMaterial({
      color: statusHex,
      emissive: isSelected ? 0x38bdf8 : statusHex,
      emissiveIntensity: isSelected ? 0.5 : 0.16,
      roughness: 0.35,
      metalness: 0.25,
    });
    baseY = -depth / 2;
  } else if (el.family === 'water_body') {
    geometry = new THREE.BoxGeometry(el.dimensions.width, Math.max(0.4, el.dimensions.height), el.dimensions.depth);
    material = new THREE.MeshStandardMaterial({
      color: 0x134e63,
      roughness: 0.24,
      metalness: 0.16,
      envMapIntensity: 0.52,
      transparent: true,
      opacity: 0.9,
      emissive: isSelected ? 0x38bdf8 : 0x0b2e3d,
      emissiveIntensity: isSelected ? 0.28 : 0.06,
    });
    baseY = Math.max(0.2, el.position.z + el.dimensions.height * 0.5);
  } else if (el.family === 'soil_stratum') {
    geometry = new THREE.BoxGeometry(el.dimensions.width, el.dimensions.height, el.dimensions.depth);
    material = new THREE.MeshStandardMaterial({
      color: 0x475569,
      transparent: true,
      opacity: 0.24,
      wireframe: isSelected,
      roughness: 0.9,
    });
    baseY = el.position.z;
  } else if (el.family === 'iot_sensor' || el.family === 'sensitive_receptor') {
    geometry = new THREE.OctahedronGeometry(Math.max(1.2, el.dimensions.width * 0.6), 0);
    material = new THREE.MeshStandardMaterial({
      color: el.family === 'iot_sensor' ? 0x38bdf8 : 0xa855f7,
      emissive: isSelected ? 0x38bdf8 : 0x000000,
      emissiveIntensity: isSelected ? 0.4 : 0,
      roughness: 0.38,
      metalness: 0.25,
    });
    baseY = Math.max(1.2, el.position.z + 1.2);
  } else {
    geometry = new THREE.BoxGeometry(el.dimensions.width, el.dimensions.height, el.dimensions.depth);
    material = new THREE.MeshStandardMaterial({
      color: el.family === 'emission_source' ? 0xf97316 : 0x94a3b8,
      emissive: isSelected ? 0x38bdf8 : 0x000000,
      emissiveIntensity: isSelected ? 0.32 : 0,
      roughness: 0.5,
      metalness: 0.2,
    });
    baseY = Math.max(0, el.position.z) + el.dimensions.height * 0.5;
  }

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = el.family === 'water_body' ? 'lowlod_water_surface' : `lowlod_mesh_${el.id}`;
  mesh.castShadow = el.family !== 'soil_stratum' && el.family !== 'water_body';
  mesh.receiveShadow = true;
  mesh.userData = { elementId: el.id };
  group.add(mesh);
  group.position.set(el.position.x, baseY, -el.position.y);
  group.userData = { elementId: el.id, family: el.family };
  pickableOut.push(mesh);
  return group;
}

const NATURAL_WATER_BODY_PATTERN =
  /\b(corredor\s*hidrico|corrego|riacho|rio|lagoa|lago|represa|nascente|riparian|polishing|lake|stream|pond|river|spring)\b/;
const ENGINEERED_BASIN_PATTERN =
  /\b(aeracao|aeration|biofiltro|biofilter|tanque\s+de\s+aeracao|decantador|clarificador|clarifier)\b/;

function normalizeWaterLabel(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function isNaturalWaterBodyElement(el: TwinElement): boolean {
  if (el.family !== 'water_body') return false;
  const text = normalizeWaterLabel(
    `${el.label} ${el.id} ${typeof el.attributes.assemblyKind === 'string' ? el.attributes.assemblyKind : ''}`,
  );
  if (ENGINEERED_BASIN_PATTERN.test(text)) return false;
  return NATURAL_WATER_BODY_PATTERN.test(text);
}

function buildNaturalShorelineBankGroup(
  el: TwinElement,
  waterSurfaceY: number,
  isSelected: boolean,
  pickableOut: THREE.Object3D[],
): THREE.Group {
  const w = Math.max(4, el.dimensions.width);
  const d = Math.max(4, el.dimensions.depth);
  const group = new THREE.Group();
  group.name = `natural_water_shoreline:${el.id}`;
  group.position.set(el.position.x, waterSurfaceY, -el.position.y);
  group.userData = { elementId: el.id, family: el.family, assemblyKind: 'natural_reflective_water' };

  const stoneTex = createArchitecturalPbrTextureSet('weathered_concrete', {
    size: 64,
    repeatX: 4,
    repeatY: 2,
    preferCanvas: false,
  });
  const bankMat = new THREE.MeshStandardMaterial({
    color: 0x6f6858,
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.12,
    roughnessMap: stoneTex.roughnessMap,
    roughness: 0.92,
    metalness: 0.03,
    emissive: isSelected ? 0x38bdf8 : 0x000000,
    emissiveIntensity: isSelected ? 0.25 : 0,
  });
  const bedMat = new THREE.MeshStandardMaterial({
    color: 0x163342,
    roughness: 0.94,
    metalness: 0.02,
  });

  // Submerged dark mineral lakebed giving optical depth underneath planar-reflective Water
  const bedMesh = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.3, d + 0.6), bedMat);
  bedMesh.name = 'natural_water_bed';
  bedMesh.position.set(0, -0.42, 0);
  bedMesh.receiveShadow = true;
  bedMesh.userData = { elementId: el.id };
  group.add(bedMesh);
  pickableOut.push(bedMesh);

  // Subtle low natural earthen/cobble shoreline berms framing all 4 banks
  const bankH = 0.56;
  const bankT = 0.95;
  const banks: readonly {
    readonly name: string;
    readonly bw: number;
    readonly bd: number;
    readonly x: number;
    readonly z: number;
  }[] = [
    { name: 'shoreline_bank_north', bw: w + bankT * 2, bd: bankT, x: 0, z: -(d + bankT) / 2 },
    { name: 'shoreline_bank_south', bw: w + bankT * 2, bd: bankT, x: 0, z: (d + bankT) / 2 },
    { name: 'shoreline_bank_west', bw: bankT, bd: d, x: -(w + bankT) / 2, z: 0 },
    { name: 'shoreline_bank_east', bw: bankT, bd: d, x: (w + bankT) / 2, z: 0 },
  ];
  for (const b of banks) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.bw, bankH, b.bd), bankMat);
    mesh.name = b.name;
    mesh.position.set(b.x, -bankH * 0.42, b.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { elementId: el.id };
    group.add(mesh);
    pickableOut.push(mesh);
  }

  return group;
}

function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  if (el.isContentEditable === true) return true;
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export function mountTwinViewport3D(
  host: HTMLElement,
  onSelectElement: (elementId: string) => void,
  callbacks?: TwinViewportCallbacks,
): TwinViewportHandle {
  const scene = new THREE.Scene();

  const width = Math.max(220, host.clientWidth || 320);
  const height = Math.max(220, host.clientHeight || 320);

  let currentQualityTier: CinemaQualityTier = 'cinema';
  let activeProfile = CINEMA_QUALITY_PROFILES[currentQualityTier];

  const camera = new THREE.PerspectiveCamera(45, width / height, 0.25, 12000);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const deviceDpr =
    typeof globalThis.devicePixelRatio === 'number' && Number.isFinite(globalThis.devicePixelRatio)
      ? globalThis.devicePixelRatio
      : 1;
  const resolveEffectiveDpr = (tier: CinemaQualityTier): number => {
    const profile = CINEMA_QUALITY_PROFILES[tier];
    if (tier === 'light') {
      return Math.min(deviceDpr, profile.maxDpr);
    }
    const targetMaxDpr = Math.max(2, profile.maxDpr);
    return Math.min(targetMaxDpr, Math.max(deviceDpr, 1.5));
  };
  const initialDpr = resolveEffectiveDpr(currentQualityTier);
  renderer.setPixelRatio(initialDpr);
  renderer.setSize(width, height, false);
  configureCinemaRenderer(renderer);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.touchAction = 'none';
  renderer.domElement.style.userSelect = 'none';

  // Projected 3D callout labels overlay (managed directly inside lazy 3D host, 0 React re-renders/frame)
  const labelsLayer =
    typeof document !== 'undefined' ? document.createElement('div') : null;
  if (labelsLayer) {
    labelsLayer.className = 'viewport-labels-layer';
    labelsLayer.setAttribute('data-ecbyts-layer', 'viewport-3d-labels');
  }
  host.replaceChildren(renderer.domElement, ...(labelsLayer ? [labelsLayer] : []));

  const ambient = new THREE.AmbientLight(0xdcebf7, 0.24);
  scene.add(ambient);

  const sun = new THREE.DirectionalLight(0xfff5e4, 1.9);
  sun.position.set(62, 82, 46);
  scene.add(sun);
  scene.add(sun.target);

  const hemi = new THREE.HemisphereLight(0xaad6f5, 0x4a5e42, 0.72);
  scene.add(hemi);

  let currentAtmosphere: AtmospherePresetId = 'aerial';
  let currentTerrainStyle: TerrainBaseStyle = 'industrial_site';

  applyAtmospherePreset(scene, { sun, hemi, ambient }, currentAtmosphere, renderer);

  // Physical Preetham atmospheric Sky dome with synchronized sun direction & golden-hour Mie haze
  const physicalSkyHandle: PhysicalAtmosphereSkyHandle =
    createPhysicalAtmosphereSky(currentAtmosphere);
  scene.add(physicalSkyHandle.sky);

  // Safe post-processing composer (RenderPass + 4x MSAA WebGL2 target + subtle UnrealBloomPass + OutputPass; fail-soft fallback)
  const cinemaComposer: SafeCinemaComposerHandle = createSafeCinemaComposer(
    renderer,
    scene,
    camera,
    width,
    height,
    activeProfile.enableBloom,
  );
  cinemaComposer.setPixelRatio(initialDpr);

  const terrainContainer = new THREE.Group();
  terrainContainer.name = 'cinema-terrain-container';
  scene.add(terrainContainer);

  const horizonBackdropContainer = new THREE.Group();
  horizonBackdropContainer.name = 'cinema-horizon-container';
  scene.add(horizonBackdropContainer);

  const instancedForestContainer = new THREE.Group();
  instancedForestContainer.name = 'cinema-instanced-forest-container';
  scene.add(instancedForestContainer);
  let instancedForestHandle: InstancedOrganicForestHandle | null = null;
  let lastForestSignature = '';

  const reflectiveWaterContainer = new THREE.Group();
  reflectiveWaterContainer.name = 'cinema-reflective-water-container';
  scene.add(reflectiveWaterContainer);
  const activeLakes: PhotorealReflectiveLakeHandle[] = [];

  // Subtle metric CAD reference grid — strictly hidden in Foto Aérea / Luz Dourada modes
  const grid = new THREE.GridHelper(110, 22, 0x64748b, 0x475569);
  grid.position.y = 0.04;
  grid.visible = false;
  const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
  for (const gm of gridMats) {
    gm.transparent = true;
    gm.opacity = 0.08;
    gm.depthWrite = false;
  }
  scene.add(grid);

  const terrainHeatmapGroup = new THREE.Group();
  terrainHeatmapGroup.name = 'terrain-heatmap-overlay-container';
  scene.add(terrainHeatmapGroup);

  const elementGroup = new THREE.Group();
  elementGroup.name = 'twin-elements-container';
  scene.add(elementGroup);

  const shadowOverlayGroup = new THREE.Group();
  shadowOverlayGroup.name = 'logical-shadow-overlay-container';
  scene.add(shadowOverlayGroup);

  const voxelOverlayGroup = new THREE.Group();
  voxelOverlayGroup.name = 'voxel-overlay-container';
  scene.add(voxelOverlayGroup);

  const crossSectionGroup = new THREE.Group();
  crossSectionGroup.name = 'geological-cross-section-container';
  scene.add(crossSectionGroup);

  const subsurfaceGeologyGroup = new THREE.Group();
  subsurfaceGeologyGroup.name = 'complex-subsurface-geology-container';
  scene.add(subsurfaceGeologyGroup);
  let activeSubsurfaceHandle: SubsurfaceGeology3dHandle | null = null;
  let currentTerrainOpacity = 1.0;

  const routeFlowGroup = new THREE.Group();
  routeFlowGroup.name = 'animated-route-flows-container';
  scene.add(routeFlowGroup);

  const measureOverlayGroup = new THREE.Group();
  measureOverlayGroup.name = 'cad-measure-ruler-container';
  scene.add(measureOverlayGroup);

  const importedAssemblyGroup = new THREE.Group();
  importedAssemblyGroup.name = 'imported-bim-cad-gis-container';
  scene.add(importedAssemblyGroup);

  const diffOverlayGroup = new THREE.Group();
  diffOverlayGroup.name = 'scene-3d-diff-overlay-container';
  scene.add(diffOverlayGroup);

  let latestSceneElements: readonly TwinElement[] = [];
  let cachedModelBounds: ModelBounds3D | null = null;
  let boundsRevision = 0;
  let lastElementSetSignature = '';
  let currentVerticalExaggeration = 1;
  let lastReportedOutOfViewport = false;
  let lastOovCamX = Number.NaN;
  let lastOovCamY = Number.NaN;
  let lastOovCamZ = Number.NaN;
  let lastOovTgtX = Number.NaN;
  let lastOovTgtY = Number.NaN;
  let lastOovTgtZ = Number.NaN;
  let lastOovAspect = Number.NaN;
  let lastOovVExag = Number.NaN;
  let lastOovBoundsRev = -1;

  function applyUnifiedVerticalExaggeration(factor: number): number {
    const safeFactor = clampGlobalVerticalExaggeration(factor);
    currentVerticalExaggeration = safeFactor;
    terrainContainer.scale.set(1, safeFactor, 1);
    terrainHeatmapGroup.scale.set(1, safeFactor, 1);
    elementGroup.scale.set(1, safeFactor, 1);
    shadowOverlayGroup.scale.set(1, safeFactor, 1);
    voxelOverlayGroup.scale.set(1, safeFactor, 1);
    subsurfaceGeologyGroup.scale.set(1, safeFactor, 1);
    crossSectionGroup.scale.set(1, safeFactor, 1);
    routeFlowGroup.scale.set(1, safeFactor, 1);
    measureOverlayGroup.scale.set(1, safeFactor, 1);
    importedAssemblyGroup.scale.set(1, safeFactor, 1);
    diffOverlayGroup.scale.set(1, safeFactor, 1);
    reflectiveWaterContainer.scale.set(1, safeFactor, 1);
    instancedForestContainer.scale.set(1, safeFactor, 1);
    return safeFactor;
  }

  function parseColorHex(hex: string, fallback: number): number {
    const cleaned = hex.replace(/^#/, '');
    const parsed = Number.parseInt(cleaned, 16);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  function renderImportedAssemblyInto3d(assembly: Imported3dSceneAssembly): void {
    const visibleLayers = new Set(
      assembly.layers.filter((l) => l.visible).map((l) => l.layerName),
    );
    const layerOk = (name: string): boolean => visibleLayers.size === 0 || visibleLayers.has(name);

    for (const box of assembly.boxes) {
      if (!layerOk(box.layer)) continue;
      const geo = new THREE.BoxGeometry(
        Math.max(0.25, box.dimensions.width),
        Math.max(0.25, box.dimensions.height),
        Math.max(0.25, box.dimensions.depth),
      );
      const mat = new THREE.MeshStandardMaterial({
        color: parseColorHex(box.colorHex, 0x38bdf8),
        roughness: 0.55,
        metalness: 0.15,
        transparent: true,
        opacity: 0.84,
      });
      const mesh = new THREE.Mesh(geo, mat);
      const baseY = sampleActiveTerrain(box.center[0], box.center[1]);
      mesh.position.set(
        box.center[0],
        baseY + box.center[2] + box.dimensions.height * 0.5,
        -box.center[1],
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      importedAssemblyGroup.add(mesh);
    }

    for (const poly of assembly.polylines) {
      if (!layerOk(poly.layer) || poly.points.length < 2) continue;
      const pts = poly.points.map(
        (p) => new THREE.Vector3(p[0], sampleActiveTerrain(p[0], p[1]) + p[2] + 0.15, -p[1]),
      );
      if (poly.closed && pts[0]) pts.push(pts[0].clone());
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({ color: parseColorHex(poly.colorHex, 0x22d3ee) });
      importedAssemblyGroup.add(new THREE.Line(geo, mat));
    }

    for (const pg of assembly.polygons) {
      if (!layerOk(pg.layer) || pg.outerRing.length < 3) continue;
      const pts = pg.outerRing.map(
        (p) => new THREE.Vector3(p[0], sampleActiveTerrain(p[0], p[1]) + p[2] + 0.2, -p[1]),
      );
      if (pts[0]) pts.push(pts[0].clone());
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({ color: parseColorHex(pg.colorHex, 0x34d399) });
      importedAssemblyGroup.add(new THREE.Line(geo, mat));
    }

    for (const m of assembly.meshes) {
      if (!layerOk(m.layer) || m.vertices.length === 0 || m.triangles.length === 0) continue;
      const posArr = new Float32Array(m.triangles.length * 9);
      let idx = 0;
      for (const tri of m.triangles) {
        for (let k = 0; k < 3; k += 1) {
          const v = m.vertices[tri[k] ?? 0];
          if (v) {
            posArr[idx++] = v[0];
            posArr[idx++] = v[2];
            posArr[idx++] = -v[1];
          } else {
            idx += 3;
          }
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      geo.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({
        color: parseColorHex(m.colorHex, 0x60a5fa),
        roughness: 0.6,
        metalness: 0.15,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      importedAssemblyGroup.add(mesh);
    }

    for (const well of assembly.wellBoreholes) {
      if (!layerOk(well.layer)) continue;
      const collarElev = sampleActiveTerrain(well.collarPosition[0], well.collarPosition[1]);
      for (const iv of well.intervals) {
        const h = Math.max(0.2, iv.thicknessM);
        const geo = new THREE.CylinderGeometry(
          Math.max(0.35, well.radiusM),
          Math.max(0.35, well.radiusM),
          h,
          12,
        );
        const mat = new THREE.MeshStandardMaterial({
          color: parseColorHex(iv.colorHex, 0xd97706),
          roughness: 0.7,
        });
        const cyl = new THREE.Mesh(geo, mat);
        const midDepth = (iv.topDepthM + iv.bottomDepthM) * 0.5;
        cyl.position.set(
          well.collarPosition[0],
          collarElev - midDepth,
          -well.collarPosition[1],
        );
        importedAssemblyGroup.add(cyl);
      }
    }

    for (const mk of assembly.markers) {
      if (!layerOk(mk.layer)) continue;
      const geo = new THREE.SphereGeometry(0.65, 10, 10);
      const mat = new THREE.MeshStandardMaterial({
        color: parseColorHex(mk.colorHex, 0xfbbf24),
        emissive: parseColorHex(mk.colorHex, 0xfbbf24),
        emissiveIntensity: 0.35,
      });
      const sphere = new THREE.Mesh(geo, mat);
      const elev = sampleActiveTerrain(mk.position[0], mk.position[1]);
      sphere.position.set(mk.position[0], elev + mk.position[2] + 0.7, -mk.position[1]);
      importedAssemblyGroup.add(sphere);
    }
  }

  function render3dDiffOverlay(diff: Scene3dDiffOverlayResult): void {
    for (const marker of diff.markers) {
      const colorHex =
        marker.kind === 'added'
          ? DIFF_OVERLAY_COLORS.added
          : marker.kind === 'removed'
            ? DIFF_OVERLAY_COLORS.removed
            : marker.kind === 'moved'
              ? DIFF_OVERLAY_COLORS.moved
              : DIFF_OVERLAY_COLORS.attributeChanged;
      const color = parseColorHex(colorHex, 0xf59e0b);
      const elev = sampleActiveTerrain(marker.position.x, marker.position.y);
      const ringGeo = new THREE.RingGeometry(1.6, 2.25, 24);
      const ringMat = new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(marker.position.x, elev + 0.25, -marker.position.y);
      diffOverlayGroup.add(ring);
    }
  }

  function clearGroup(target: THREE.Group): void {
    while (target.children.length > 0) {
      const child = target.children[0];
      if (!child) break;
      target.remove(child);
      disposeObjectTree(child);
    }
  }

  function clearReflectiveLakes(): void {
    while (activeLakes.length > 0) {
      const lake = activeLakes.pop();
      if (!lake) break;
      reflectiveWaterContainer.remove(lake.mesh);
      lake.dispose();
    }
    reflectiveWaterContainer.clear();
  }

  function disposeInstancedForest(): void {
    if (instancedForestHandle !== null) {
      instancedForestContainer.remove(instancedForestHandle.group);
      instancedForestHandle.dispose();
      instancedForestHandle = null;
    }
    instancedForestContainer.clear();
  }

  function syncGridVisibility(): void {
    // ZERO GridHelper over Foto Aérea, Luz Dourada, Liso, Floresta ou Mineração; subtle grid only in Cartográfico
    grid.visible =
      currentAtmosphere === 'cartographic' &&
      currentTerrainStyle !== 'urban_forest' &&
      currentTerrainStyle !== 'mine_relief';
  }

  let activeShadowCenterX = 0;
  let activeShadowCenterZ = 0;
  let activeShadowHalfExtent = 62;

  function syncSunFromSky(sunDir: THREE.Vector3): void {
    const dist = 115;
    sun.target.position.set(activeShadowCenterX, 0, activeShadowCenterZ);
    sun.target.updateMatrixWorld();
    sun.position.set(
      activeShadowCenterX + sunDir.x * dist,
      Math.max(16, sunDir.y * dist),
      activeShadowCenterZ + sunDir.z * dist,
    );
    sun.shadow.mapSize.set(activeProfile.shadowMapSize, activeProfile.shadowMapSize);
    sun.shadow.camera.left = -activeShadowHalfExtent;
    sun.shadow.camera.right = activeShadowHalfExtent;
    sun.shadow.camera.top = activeShadowHalfExtent;
    sun.shadow.camera.bottom = -activeShadowHalfExtent;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 260;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.025;
    sun.shadow.radius = 2.5;
    sun.shadow.camera.updateProjectionMatrix();
    const skyState = physicalSkyHandle.getState();
    for (const lake of activeLakes) {
      lake.setSunLighting(sunDir, skyState.sunColorHex);
    }
  }

  function fitSunShadowFrustum(elements: readonly TwinElement[]): void {
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minZ = Number.POSITIVE_INFINITY;
    let maxZ = Number.NEGATIVE_INFINITY;
    let surfaceCount = 0;

    for (const el of elements) {
      if (el.family === 'soil_stratum') continue;
      const hw = Math.max(2, el.dimensions.width * 0.5);
      const hd = Math.max(2, el.dimensions.depth * 0.5);
      const wx = el.position.x;
      const wz = -el.position.y;
      if (wx - hw < minX) minX = wx - hw;
      if (wx + hw > maxX) maxX = wx + hw;
      if (wz - hd < minZ) minZ = wz - hd;
      if (wz + hd > maxZ) maxZ = wz + hd;
      surfaceCount += 1;
    }

    if (surfaceCount > 0) {
      activeShadowCenterX = Math.max(-45, Math.min(45, (minX + maxX) * 0.5));
      activeShadowCenterZ = Math.max(-45, Math.min(45, (minZ + maxZ) * 0.5));
      const span = Math.max(maxX - minX, maxZ - minZ) * 0.5 + 22;
      activeShadowHalfExtent = Math.max(46, Math.min(72, span));
    } else {
      activeShadowCenterX = 0;
      activeShadowCenterZ = 0;
      activeShadowHalfExtent = 60;
    }
    syncSunFromSky(physicalSkyHandle.sunDirection);
  }

  syncSunFromSky(physicalSkyHandle.sunDirection);

  // Exclusion zones matching the west asphalt road & SE natural river in /assets/aerial-ortho-base.jpg
  const AERIAL_ORTHO_CORRIDOR_EXCLUSIONS: readonly ForestExclusionZone[] = Object.freeze([
    { x: -94, y: 66, halfWidth: 14, halfDepth: 22 },
    { x: -78, y: 24, halfWidth: 13, halfDepth: 24 },
    { x: -67, y: -20, halfWidth: 13, halfDepth: 24 },
    { x: -55, y: -62, halfWidth: 14, halfDepth: 24 },
    { x: -48, y: -96, halfWidth: 14, halfDepth: 20 },
    { x: 96, y: -22, halfWidth: 18, halfDepth: 18 },
    { x: 74, y: -46, halfWidth: 20, halfDepth: 20 },
    { x: 52, y: -70, halfWidth: 20, halfDepth: 20 },
    { x: 28, y: -96, halfWidth: 22, halfDepth: 20 },
  ]);

  // Exclusion zones matching the paved commercial lot, west avenue, south avenue & driveway in /assets/aerial-ortho-urban.jpg
  const URBAN_LOT_AND_AVENUES_EXCLUSIONS: readonly ForestExclusionZone[] = Object.freeze([
    { x: 4, y: 6, halfWidth: 64, halfDepth: 60 },
    { x: -96, y: 0, halfWidth: 18, halfDepth: 120 },
    { x: 0, y: -86, halfWidth: 120, halfDepth: 18 },
    { x: 0, y: -60, halfWidth: 18, halfDepth: 14 },
  ]);

  // Urban sidewalk & neighboring perimeter garden arborization bands around /assets/aerial-ortho-urban.jpg
  const URBAN_PERIMETER_ARBORIZATION_ZONES: readonly ForestExclusionZone[] = Object.freeze([
    { x: -72, y: 12, halfWidth: 5, halfDepth: 48 },
    { x: -34, y: -63, halfWidth: 18, halfDepth: 5 },
    { x: 42, y: -63, halfWidth: 22, halfDepth: 5 },
    { x: 86, y: 10, halfWidth: 14, halfDepth: 52 },
    { x: 18, y: 82, halfWidth: 58, halfDepth: 12 },
  ]);

  // Authentic Cerrado dry olive-savanna palette for outer corners of /assets/aerial-ortho-mine.jpg
  const MINE_CERRADO_CANOPY_HEX: readonly number[] = Object.freeze([
    0x3e5928,
    0x4d6630,
    0x5b6f36,
    0x364f25,
    0x64723c,
  ]);

  const FOREST_FRAGMENT_PATTERN =
    /(mata|floresta|bosque|dossel|fragmento|viveiro|habitat|reserva|arboriz|reflorest)/i;

  function isForestFragmentElement(el: TwinElement): boolean {
    const normalized = `${el.label} ${el.id}`
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    return FOREST_FRAGMENT_PATTERN.test(normalized);
  }

  function rebuildInstancedForest(
    style: TerrainBaseStyle,
    elements: readonly TwinElement[],
  ): void {
    const zones: ForestExclusionZone[] = [];
    const groveZones: ForestExclusionZone[] = [];
    let activeAssetMaxR = 0;

    for (const el of elements) {
      if (el.family === 'contaminant_plume') {
        continue;
      }
      // Exclude giant deep subsurface soil_stratum (>= 60m) from tree blocking, but KEEP compact excavation benches!
      if (el.family === 'soil_stratum' && (el.dimensions.width >= 60 || el.dimensions.depth >= 60)) {
        continue;
      }
      if (el.family === 'engineered_structure' && isForestFragmentElement(el)) {
        groveZones.push({
          x: el.position.x,
          y: el.position.y,
          halfWidth: Math.max(4, el.dimensions.width * 0.5),
          halfDepth: Math.max(4, el.dimensions.depth * 0.5),
        });
        continue;
      }

      const margin =
        el.family === 'water_body'
          ? 4.6
          : el.family === 'monitoring_well' || el.family === 'iot_sensor'
            ? 4.2
            : 4.0;
      const halfW = Math.max(4.5, el.dimensions.width * 0.5 + margin);
      const halfD = Math.max(4.5, el.dimensions.depth * 0.5 + margin);
      zones.push({
        x: el.position.x,
        y: el.position.y,
        halfWidth: halfW,
        halfDepth: halfD,
      });

      const farCornerR = Math.hypot(
        Math.abs(el.position.x) + halfW,
        Math.abs(el.position.y) + halfD,
      );
      if (farCornerR > activeAssetMaxR) {
        activeAssetMaxR = farCornerR;
      }
    }

    let innerClearRadiusM = 48;
    let outerRadiusM = 118;
    let treeCount = activeProfile.instancedTreeCount;
    let groveFraction = 0.28;
    let canopyPaletteHex: readonly number[] | undefined;
    let scaleMultiplier = 1.0;

    if (style === 'sanitation_aerial' || style === 'datacenter_aerial') {
      for (const corr of AERIAL_ORTHO_CORRIDOR_EXCLUSIONS) {
        zones.push(corr);
      }
      innerClearRadiusM = Math.max(50, Math.min(68, activeAssetMaxR + 4));
      outerRadiusM = 118;
    } else if (style === 'industrial_site') {
      for (const urbanExcl of URBAN_LOT_AND_AVENUES_EXCLUSIONS) {
        zones.push(urbanExcl);
      }
      for (const strip of URBAN_PERIMETER_ARBORIZATION_ZONES) {
        groveZones.push(strip);
      }
      innerClearRadiusM = Math.max(66, Math.min(82, activeAssetMaxR + 6));
      outerRadiusM = 116;
      treeCount = Math.min(activeProfile.instancedTreeCount, 180);
      groveFraction = 0.45;
      scaleMultiplier = 0.84;
    } else if (style === 'mine_relief') {
      // Keep the entire red-ochre pit & stepped benches clean; Cerrado scrub trees only in outer corners
      zones.push({ x: 4, y: -2, halfWidth: 74, halfDepth: 72 });
      innerClearRadiusM = Math.max(76, Math.min(92, activeAssetMaxR + 10));
      outerRadiusM = 122;
      treeCount = Math.min(activeProfile.instancedTreeCount, 220);
      canopyPaletteHex = MINE_CERRADO_CANOPY_HEX;
      scaleMultiplier = 0.78;
    } else if (style === 'urban_forest') {
      // Populate lush canopies inside explicit Fragmento de Mata elements + surrounding Atlantic Forest perimeter
      innerClearRadiusM = 34;
      outerRadiusM = 118;
      groveFraction = groveZones.length > 0 ? 0.3 : 0;
    }

    const sig = `${style}:${currentAtmosphere}:${currentQualityTier}:${zones.length}:${groveZones.length}:${zones
      .slice(0, 14)
      .map((z) => `${Math.round(z.x)},${Math.round(z.y)}`)
      .join('|')}`;
    if (sig === lastForestSignature && instancedForestHandle !== null) {
      return;
    }
    lastForestSignature = sig;

    disposeInstancedForest();
    instancedForestHandle = createInstancedOrganicForest({
      treeCount,
      innerClearRadiusM,
      outerRadiusM,
      seed: 10500 + style.length * 131 + treeCount,
      terrainElevationFn: (sx, sy) => computeTerrainElevationMeters(sx, sy, style),
      exclusionZones: zones,
      ...(groveZones.length > 0 ? { groveZones, groveFraction } : {}),
      ...(canopyPaletteHex !== undefined ? { canopyPaletteHex } : {}),
      scaleMultiplier,
      avoidStreamChannel: false,
    });
    instancedForestContainer.add(instancedForestHandle.group);
  }

  function clearSubsurfaceGeology(): void {
    if (activeSubsurfaceHandle !== null) {
      subsurfaceGeologyGroup.remove(activeSubsurfaceHandle.group);
      activeSubsurfaceHandle.dispose();
      activeSubsurfaceHandle = null;
    }
    subsurfaceGeologyGroup.clear();
  }

  function applyTerrainOpacity(opacity: number): void {
    const safeOpacity = Math.max(0.08, Math.min(1.0, Number.isFinite(opacity) ? opacity : 1.0));
    currentTerrainOpacity = safeOpacity;
    const isXray = safeOpacity < 0.99;

    terrainContainer.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
      for (const m of mats) {
        if (
          m instanceof THREE.MeshStandardMaterial ||
          m instanceof THREE.MeshPhysicalMaterial ||
          m instanceof THREE.MeshLambertMaterial ||
          m instanceof THREE.MeshBasicMaterial
        ) {
          m.transparent = isXray;
          m.opacity = safeOpacity;
          m.depthWrite = !isXray;
          m.side = isXray ? THREE.DoubleSide : THREE.FrontSide;
          m.needsUpdate = true;
        }
      }
    });

    // Keep underground underside clear when X-ray subsurface mode is active
    horizonBackdropContainer.visible = safeOpacity > 0.72;
  }

  function buildOuterHorizonGroundRing(
    style: TerrainBaseStyle,
    preset: AtmospherePresetId,
  ): THREE.Mesh {
    const innerR = 100;
    const outerR = 760;
    const ringGeo = new THREE.RingGeometry(innerR, outerR, 64, 6);
    ringGeo.rotateX(-Math.PI / 2);

    const pos = ringGeo.getAttribute('position');
    const colors = new Float32Array(pos.count * 3);
    const innerColor = new THREE.Color(style === 'mine_relief' ? 0x7d583e : 0x264b27);
    const midColor = new THREE.Color(style === 'mine_relief' ? 0x8d725e : 0x3b6346);
    const fogColor = new THREE.Color(ATMOSPHERE_PRESETS[preset].fogHex);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i += 1) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const dist = Math.hypot(vx, vz);
      const t = Math.max(0, Math.min(1, (dist - innerR) / (outerR - innerR)));
      if (t < 0.35) {
        tmp.copy(innerColor).lerp(midColor, t / 0.35);
      } else {
        tmp.copy(midColor).lerp(fogColor, Math.pow((t - 0.35) / 0.65, 0.75));
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    ringGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const ringMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.name = 'horizon_outer_atmospheric_skirt';
    ringMesh.position.y = -0.62;
    ringMesh.receiveShadow = false;
    ringMesh.castShadow = false;
    return ringMesh;
  }

  function extractTerrainFootprints(
    elements: readonly TwinElement[],
  ): readonly TerrainSiteElementFootprint[] {
    return elements.map((el) => ({
      id: el.id,
      family: el.family,
      label: el.label,
      x: el.position.x,
      y: el.position.y,
      width: el.dimensions.width,
      depth: el.dimensions.depth,
    }));
  }

  function computeTerrainFootprintSignature(
    style: TerrainBaseStyle,
    preset: AtmospherePresetId,
    elements: readonly TwinElement[],
  ): string {
    const parts = elements.map(
      (el) =>
        `${el.id}:${el.family}:${Math.round(el.position.x * 10)}:${Math.round(
          el.position.y * 10,
        )}:${Math.round(el.dimensions.width * 10)}:${Math.round(el.dimensions.depth * 10)}:${el.label}`,
    );
    return `${style}|${preset}|${parts.join(';')}`;
  }

  let lastTerrainFootprintSignature = '';

  function rebuildTerrainAndHorizon(
    style: TerrainBaseStyle,
    elements: readonly TwinElement[] = [],
  ): void {
    while (terrainContainer.children.length > 0) {
      const child = terrainContainer.children[0];
      if (!child) break;
      terrainContainer.remove(child);
      if (child instanceof THREE.Group) {
        disposeTerrainBaseGroup(child);
      } else {
        disposeObjectTree(child);
      }
    }
    const maxAnisotropy = Math.min(
      16,
      typeof renderer.capabilities?.getMaxAnisotropy === 'function'
        ? renderer.capabilities.getMaxAnisotropy()
        : 8,
    );
    const baseTerrain = buildContextualTerrainAndAerialBase({
      style,
      maxAnisotropy,
      useRealAerialPhoto: true,
      siteElements: extractTerrainFootprints(elements),
    });
    terrainContainer.add(baseTerrain);

    clearGroup(horizonBackdropContainer);
    const horizonBackdrop = buildHorizonPerimeterBackdrop(style);
    horizonBackdropContainer.add(horizonBackdrop);
    horizonBackdropContainer.add(buildOuterHorizonGroundRing(style, currentAtmosphere));

    lastTerrainFootprintSignature = computeTerrainFootprintSignature(
      style,
      currentAtmosphere,
      elements,
    );
    syncGridVisibility();
    applyTerrainOpacity(currentTerrainOpacity);
  }

  rebuildTerrainAndHorizon(currentTerrainStyle, []);
  rebuildInstancedForest(currentTerrainStyle, []);

  const pickableMeshes: THREE.Object3D[] = [];
  const elementObjectMap = new Map<string, { readonly obj: THREE.Object3D; readonly baseLocalY: number; readonly element: TwinElement }>();
  let showProjectedLabels = false;
  let hideProjectedPins = false;
  interface ProjectedLabelEntry {
    readonly elementId: string;
    readonly btn: HTMLElement;
    readonly anchorWorld: THREE.Vector3;
    readonly baseObjY: number;
  }
  const projectedLabels: ProjectedLabelEntry[] = [];
  const labelProjScratch = new THREE.Vector3();
  const pinAnchorScratchBox = new THREE.Box3();
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const groundFallbackPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const groundHitScratch = new THREE.Vector3();

  // Official Three.js OrbitControls — unrestricted 3D orbit, screen-space pan, multiplicative zoom,
  // and full underground polar tilt (-79° below ground plane) with smooth damping.
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.screenSpacePanning = true;
  controls.enableRotate = true;
  controls.enablePan = true;
  controls.enableZoom = true;
  controls.zoomSpeed = 1.15;
  controls.panSpeed = 1.0;
  controls.rotateSpeed = 0.85;
  controls.minDistance = 2.0;
  controls.maxDistance = 5000.0;
  controls.minPolarAngle = 0.02;
  controls.maxPolarAngle = Math.PI * 0.94;
  controls.mouseButtons = {
    LEFT: THREE.MOUSE.ROTATE,
    MIDDLE: THREE.MOUSE.DOLLY,
    RIGHT: THREE.MOUSE.PAN,
  };
  controls.touches = {
    ONE: THREE.TOUCH.ROTATE,
    TWO: THREE.TOUCH.DOLLY_PAN,
  };

  interface OrbitTransitionTarget {
    readonly cameraPos: THREE.Vector3;
    readonly targetPos: THREE.Vector3;
  }
  let activeOrbitTransition: OrbitTransitionTarget | null = null;
  const onControlsStart = (): void => {
    activeOrbitTransition = null;
  };
  controls.addEventListener('start', onControlsStart);

  // First-person walk state (using localViewController.ts)
  let isFirstPerson = false;
  let walkObstacles: AabbObstacle[] = [];
  let fpPose: LocalCameraPose = createDefaultCameraPose({
    x: 0,
    y: -26,
    z: FIRST_PERSON_EYE_HEIGHT_M,
    yawRad: 0,
    pitchRad: 0,
    eyeHeightM: FIRST_PERSON_EYE_HEIGHT_M,
  });
  const pressedKeys = new Set<string>();

  // Interactive CAD editor state
  let activeCadToolMode: 'select' | 'move_snap' | 'measure' = 'select';
  let activeCadCreateMode: CadCreateMode = 'none';
  let draggingElementId: string | null = null;
  let draggingOriginalPos: SpatialPoint3D | null = null;
  let lastSnappedDragPos: SpatialPoint3D | null = null;
  let measurePointA: { x: number; y: number; z: number } | null = null;
  let sectionDrawStartPt: { x: number; y: number; z: number } | null = null;

  // Pointer gesture tracking (clean non-blocking tracking alongside OrbitControls)
  let pointerMode: 'none' | 'fp_look' | 'move_element' = 'none';
  let prevX = 0;
  let prevY = 0;
  let leftPointerDown = false;
  let leftDownX = 0;
  let leftDownY = 0;
  let leftMaxTravelPx = 0;

  // Render loop & flow animation
  let updateFlowAnimationFn: ((elapsedSec: number) => void) | null = null;
  let animFrameId = 0;
  let disposed = false;
  let lastFrameTimeMs = performance.now();
  const startTimeMs = lastFrameTimeMs;

  function sampleActiveTerrain(siteX: number, siteY: number): number {
    return computeTerrainElevationMeters(siteX, siteY, currentTerrainStyle);
  }

  function extractLiveOrbitPose(): OrbitCameraPose {
    const ox = camera.position.x - controls.target.x;
    const oy = camera.position.y - controls.target.y;
    const oz = camera.position.z - controls.target.z;
    const dist = Math.max(2.0, Math.hypot(ox, oy, oz));
    const sinEl = Math.max(-1, Math.min(1, oy / dist));
    return {
      azimuth: Math.atan2(ox, oz),
      elevation: Math.asin(sinEl),
      radius: dist,
      targetX: controls.target.x,
      targetZ: controls.target.z,
      targetY: controls.target.y,
    };
  }

  function computeOrbitVectorsForPose(pose: OrbitCameraPose): OrbitTransitionTarget {
    const safe = clampSubsurfaceOrbitPose(pose);
    const defaultY = sampleActiveTerrain(safe.targetX, -safe.targetZ) + 1.0;
    const ty = Math.max(
      MIN_ORBIT_TARGET_Y_M,
      Math.min(MAX_ORBIT_TARGET_Y_M, safe.targetY !== undefined ? safe.targetY : defaultY),
    );
    const cosEl = Math.cos(safe.elevation);
    const cx = safe.targetX + safe.radius * cosEl * Math.sin(safe.azimuth);
    const cy = ty + safe.radius * Math.sin(safe.elevation);
    const cz = safe.targetZ + safe.radius * cosEl * Math.cos(safe.azimuth);
    return {
      cameraPos: new THREE.Vector3(cx, cy, cz),
      targetPos: new THREE.Vector3(safe.targetX, ty, safe.targetZ),
    };
  }

  function applyOrbitPoseImmediate(pose: OrbitCameraPose): void {
    activeOrbitTransition = null;
    const vecs = computeOrbitVectorsForPose(pose);
    controls.target.copy(vecs.targetPos);
    camera.position.copy(vecs.cameraPos);
    controls.update();
  }

  function startOrbitTransition(pose: OrbitCameraPose): void {
    activeOrbitTransition = computeOrbitVectorsForPose(pose);
  }

  function clampOrbitTargetBounds(): void {
    controls.target.x = Math.max(
      MIN_ORBIT_TARGET_XZ_M,
      Math.min(MAX_ORBIT_TARGET_XZ_M, controls.target.x),
    );
    controls.target.y = Math.max(
      MIN_ORBIT_TARGET_Y_M,
      Math.min(MAX_ORBIT_TARGET_Y_M, controls.target.y),
    );
    controls.target.z = Math.max(
      MIN_ORBIT_TARGET_XZ_M,
      Math.min(MAX_ORBIT_TARGET_XZ_M, controls.target.z),
    );
  }

  function applyFirstPersonCameraTransform(): void {
    const renderPos = mapEnuToRenderYUp({ x: fpPose.x, y: fpPose.y, z: fpPose.z });
    const lookEnu = computeLookDirection(fpPose.yawRad, fpPose.pitchRad);
    const lookRender = mapEnuToRenderYUp(lookEnu);
    camera.position.set(renderPos.x, renderPos.y, renderPos.z);
    camera.lookAt(
      renderPos.x + lookRender.x * 10,
      renderPos.y + lookRender.y * 10,
      renderPos.z + lookRender.z * 10,
    );
  }

  applyOrbitPoseImmediate({
    azimuth: DEFAULT_ORBIT_AZIMUTH,
    elevation: DEFAULT_ORBIT_ELEVATION,
    radius: DEFAULT_ORBIT_RADIUS,
    targetX: 0,
    targetZ: 0,
  });
  let lastReportedPose: OrbitCameraPose = extractLiveOrbitPose();

  function setSolarHour(hourBrt: number): void {
    const clamped = Math.max(6, Math.min(18, hourBrt));
    const utcHour = Math.floor(clamped + 3) % 24;
    const utcMin = Math.round((clamped - Math.floor(clamped)) * 60);
    const utcIso = `2026-11-23T${String(utcHour).padStart(2, '0')}:${String(utcMin).padStart(2, '0')}:00Z`;
    const solar = computeSolarDirection(-23.5505, -46.6333, utcIso);
    const elevDeg = Math.max(6.5, Math.min(78, solar.elevationDeg));
    const azDeg = THREE.MathUtils.radToDeg(solar.azimuthRad);
    const sunDir = physicalSkyHandle.updateSun(elevDeg, azDeg);
    sun.intensity = elevDeg > 14 ? 1.88 : 2.08;
    syncSunFromSky(sunDir);
  }

  function renderLogicalShadowOverlay(
    elements: readonly TwinElement[],
    verdicts: readonly ObservationVerdict[],
  ): void {
    clearGroup(shadowOverlayGroup);
    const sampledIds = new Set(verdicts.map((v) => v.elementId));
    const sampledPts = elements
      .filter((e) => sampledIds.has(e.id) || e.family === 'monitoring_well')
      .map((e) => e.position);

    // Subtle organic circular contour rings for unsampled blind spots (ZERO checkered gray squares)
    const ringGeo = new THREE.RingGeometry(5.15, 5.55, 36);
    ringGeo.rotateX(-Math.PI / 2);

    for (let gx = -30; gx <= 30; gx += 15) {
      for (let gy = -30; gy <= 30; gy += 15) {
        let minDist = Number.POSITIVE_INFINITY;
        for (const p of sampledPts) {
          const d = Math.hypot(p.x - gx, p.y - gy);
          if (d < minDist) minDist = d;
        }
        if (minDist > 28) {
          const mat = new THREE.MeshBasicMaterial({
            color: 0x94a3b8,
            transparent: true,
            opacity: 0.14,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          const ring = new THREE.Mesh(ringGeo.clone(), mat);
          const elev = sampleActiveTerrain(gx, gy);
          ring.position.set(gx, elev + 0.08, -gy);
          shadowOverlayGroup.add(ring);
        }
      }
    }
    ringGeo.dispose();
  }

  function rebuildWalkObstacles(elements: readonly TwinElement[]): void {
    const nextObstacles: AabbObstacle[] = [];
    for (const el of elements) {
      if (el.family === 'contaminant_plume' || el.family === 'soil_stratum') {
        continue;
      }
      if (
        !Number.isFinite(el.dimensions.width) ||
        !Number.isFinite(el.dimensions.depth) ||
        !Number.isFinite(el.dimensions.height) ||
        el.dimensions.width <= 0 ||
        el.dimensions.depth <= 0 ||
        el.dimensions.height <= 0
      ) {
        continue;
      }
      const rawObs = buildAabbFromTwinElement(el);
      const localTerrain = sampleActiveTerrain(el.position.x, el.position.y);
      const minZ = el.family === 'monitoring_well' ? localTerrain : localTerrain + Math.max(0, el.position.z);
      const maxZ = minZ + Math.max(1.2, el.dimensions.height);
      nextObstacles.push({
        ...rawObs,
        minZ,
        maxZ,
      });
    }
    walkObstacles = nextObstacles;
  }

  function renderMeasureMarker(pt: { x: number; y: number; z: number }): void {
    const markerGeo = new THREE.SphereGeometry(0.45, 16, 12);
    const markerMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.1,
    });
    const marker = new THREE.Mesh(markerGeo, markerMat);
    marker.name = 'cad_measure_anchor';
    marker.position.set(pt.x, pt.z + 0.35, -pt.y);
    measureOverlayGroup.add(marker);
  }

  function renderMeasureRuler(
    ptA: { x: number; y: number; z: number },
    ptB: { x: number; y: number; z: number },
  ): void {
    clearGroup(measureOverlayGroup);
    renderMeasureMarker(ptA);
    renderMeasureMarker(ptB);

    const vecA = new THREE.Vector3(ptA.x, ptA.z + 0.35, -ptA.y);
    const vecB = new THREE.Vector3(ptB.x, ptB.z + 0.35, -ptB.y);

    // Crisp bright cyan Line + slender glowing cylinder beam for cross-GPU visibility
    const lineGeo = new THREE.BufferGeometry().setFromPoints([vecA, vecB]);
    const lineMat = new THREE.LineBasicMaterial({ color: 0x22d3ee });
    const line = new THREE.Line(lineGeo, lineMat);
    line.name = 'cad_measure_ruler_line';
    measureOverlayGroup.add(line);

    const dist = vecA.distanceTo(vecB);
    if (dist > 0.05) {
      const beamGeo = new THREE.CylinderGeometry(0.09, 0.09, dist, 10);
      const beamMat = new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x22d3ee,
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.15,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.name = 'cad_measure_ruler_beam';
      beam.position.copy(vecA).add(vecB).multiplyScalar(0.5);
      beam.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        vecB.clone().sub(vecA).normalize(),
      );
      measureOverlayGroup.add(beam);
    }
  }

  function updateScene(
    elements: readonly TwinElement[],
    verdicts: readonly ObservationVerdict[],
    selectedId: string | null,
    options?: TwinViewportOptions,
  ): void {
    const nextQualityTier = options?.qualityTier ?? currentQualityTier;
    if (nextQualityTier !== currentQualityTier) {
      currentQualityTier = nextQualityTier;
      activeProfile = CINEMA_QUALITY_PROFILES[currentQualityTier];
      const nextDpr = resolveEffectiveDpr(currentQualityTier);
      renderer.setPixelRatio(nextDpr);
      cinemaComposer.setPixelRatio(nextDpr);
      cinemaComposer.setBloomEnabled(activeProfile.enableBloom);
      sun.shadow.mapSize.set(activeProfile.shadowMapSize, activeProfile.shadowMapSize);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      lastForestSignature = '';
    }

    const nextAtmosphere = options?.atmospherePreset;
    let atmosphereChanged = false;
    if (nextAtmosphere && nextAtmosphere !== currentAtmosphere) {
      currentAtmosphere = nextAtmosphere;
      atmosphereChanged = true;
      applyAtmospherePreset(scene, { sun, hemi, ambient }, currentAtmosphere, renderer);
      const sunDir = physicalSkyHandle.applyPreset(currentAtmosphere);
      syncSunFromSky(sunDir);
    }

    if (options?.solarHourBrt !== undefined) {
      setSolarHour(options.solarHourBrt);
    }

    const nextTerrainStyle = options?.terrainStyle;
    let terrainStyleChanged = false;
    if (nextTerrainStyle && nextTerrainStyle !== currentTerrainStyle) {
      currentTerrainStyle = nextTerrainStyle;
      terrainStyleChanged = true;
    }

    const nextTerrainSig = computeTerrainFootprintSignature(
      currentTerrainStyle,
      currentAtmosphere,
      elements,
    );
    if (terrainStyleChanged || atmosphereChanged || nextTerrainSig !== lastTerrainFootprintSignature) {
      rebuildTerrainAndHorizon(currentTerrainStyle, elements);
      lastForestSignature = '';
    }

    // Update CAD tool mode & interactive create mode
    const nextCadMode = options?.cadToolMode ?? 'select';
    if (nextCadMode !== activeCadToolMode) {
      activeCadToolMode = nextCadMode;
      draggingElementId = null;
      draggingOriginalPos = null;
      lastSnappedDragPos = null;
      if (pointerMode === 'move_element') {
        pointerMode = 'none';
        controls.enabled = !isFirstPerson;
      }
      if (activeCadToolMode !== 'measure') {
        measurePointA = null;
        clearGroup(measureOverlayGroup);
      }
    }

    const nextCreateMode: CadCreateMode = options?.cadCreateMode ?? 'none';
    if (nextCreateMode !== activeCadCreateMode) {
      activeCadCreateMode = nextCreateMode;
      if (activeCadCreateMode !== 'draw_section') {
        sectionDrawStartPt = null;
      }
    }

    syncGridVisibility();
    fitSunShadowFrustum(elements);

    // Rebuild 3D element assemblies + real planar-reflective Water surfaces
    // Reset elementGroup scale to 1 before measuring pin anchors so vExag is never applied twice (vExag^2)
    elementGroup.scale.set(1, 1, 1);
    elementGroup.updateMatrixWorld(true);
    pickableMeshes.length = 0;
    elementObjectMap.clear();
    clearGroup(elementGroup);
    clearReflectiveLakes();

    const useHighLod = options?.highLodEnabled !== false;
    const skyState = physicalSkyHandle.getState();
    const subsurfaceTransport = options?.transportFields?.find(
      (layer) =>
        layer.enabled !== false &&
        (layer.aspectId === 'groundwater_flow' ||
          layer.aspectId === 'multiphase_dnapl_vapor' ||
          layer.aspectId === 'geotechnical_kinematics'),
    );

    for (const el of elements) {
      const status = worstElementStatus(el.id, verdicts);
      const statusHex = STATUS_HEX[status];
      const isSelected = el.id === selectedId;
      const terrainElev = sampleActiveTerrain(el.position.x, el.position.y);

      let objGroup: THREE.Group;
      if (el.family === 'contaminant_plume') {
        objGroup = buildVolumetricPlumeIsoshells(
          el,
          isSelected,
          pickableMeshes,
          true,
          subsurfaceTransport,
        );
        objGroup.position.set(el.position.x, terrainElev + el.position.z, -el.position.y);
      } else if (el.family === 'water_body' && useHighLod && isNaturalWaterBodyElement(el)) {
        // Natural lake / polishing lagoon / riparian corridor: mossy shoreline banks + real Water.js planar reflection
        const waterSurfaceY =
          currentTerrainStyle === 'urban_forest'
            ? Math.min(terrainElev, -0.32)
            : terrainElev + 0.16;
        objGroup = buildNaturalShorelineBankGroup(el, waterSurfaceY, isSelected, pickableMeshes);

        const lakeHandle = createPhotorealReflectiveLake(
          Math.max(4, el.dimensions.width),
          Math.max(4, el.dimensions.depth),
          physicalSkyHandle.sunDirection,
          currentAtmosphere === 'golden_hour' ? 0x11495c : 0x134e63,
          {
            renderer,
            textureSize: activeProfile.waterReflectionSize,
            sunColorHex: skyState.sunColorHex,
            distortionScale: currentTerrainStyle === 'urban_forest' ? 1.8 : 2.6,
            waveScale: 2.5,
            alpha: 0.9,
            roughness: 0.24,
            metalness: 0.16,
            envMapIntensity: 0.52,
            clearcoat: 0.24,
            clearcoatRoughness: 0.26,
            normalScale: 0.44,
            forceFallback: true,
            elementId: el.id,
          },
        );
        lakeHandle.mesh.position.set(el.position.x, waterSurfaceY + 0.02, -el.position.y);
        reflectiveWaterContainer.add(lakeHandle.mesh);
        pickableMeshes.push(lakeHandle.mesh);
        activeLakes.push(lakeHandle);
      } else if (useHighLod) {
        objGroup = buildRichAssemblyForElement(el, statusHex, isSelected, pickableMeshes);
        if (el.family === 'soil_stratum') {
          // Anchor subsurface soil strata strictly beneath the lowest terrain elevation across footprint
          const hw = el.dimensions.width * 0.5;
          const hd = el.dimensions.depth * 0.5;
          const minElev = Math.min(
            terrainElev,
            sampleActiveTerrain(el.position.x - hw, el.position.y - hd),
            sampleActiveTerrain(el.position.x + hw, el.position.y - hd),
            sampleActiveTerrain(el.position.x - hw, el.position.y + hd),
            sampleActiveTerrain(el.position.x + hw, el.position.y + hd),
          );
          objGroup.position.y = minElev - el.dimensions.height * 0.5 - 0.2;
        } else {
          objGroup.position.y += terrainElev;
        }
        enhanceSpecularWaterMaterials(objGroup, el.family === 'water_body');

        // Overlay animated reflective water shimmer inside engineered rectangular basins
        if (el.family === 'water_body') {
          const basinWaterY = terrainElev + Math.max(1.2, el.dimensions.height - 0.3);
          const basinLake = createPhotorealReflectiveLake(
            Math.max(3, el.dimensions.width - 1.1),
            Math.max(3, el.dimensions.depth - 1.1),
            physicalSkyHandle.sunDirection,
            0x134e63,
            {
              renderer,
              textureSize: Math.min(256, activeProfile.waterReflectionSize),
              sunColorHex: skyState.sunColorHex,
              distortionScale: 1.4,
              waveScale: 3.2,
              alpha: 0.9,
              roughness: 0.24,
              metalness: 0.16,
              envMapIntensity: 0.52,
              clearcoat: 0.24,
              clearcoatRoughness: 0.26,
              normalScale: 0.4,
              forceFallback: true,
              elementId: el.id,
            },
          );
          basinLake.mesh.position.set(el.position.x, basinWaterY, -el.position.y);
          reflectiveWaterContainer.add(basinLake.mesh);
          activeLakes.push(basinLake);
        }
      } else {
        objGroup = buildLowLodFallbackElement(el, statusHex, isSelected, pickableMeshes);
        objGroup.position.y += terrainElev;
      }

      const rotDeg = Number(el.attributes?.['rotationDeg'] ?? 0);
      if (Number.isFinite(rotDeg) && rotDeg !== 0) {
        objGroup.rotation.y = THREE.MathUtils.degToRad(rotDeg);
      }

      const baseLocalY = objGroup.position.y - terrainElev;
      elementObjectMap.set(el.id, { obj: objGroup, baseLocalY, element: el });
      elementGroup.add(objGroup);
    }

    // Rebuild 3D screen-space grounded pin markers (skipping subsurface soil_stratum blocks).
    // Default mode ('compact'): discreet grounded pin dot + tiny stem touching the real 3D mesh top;
    // full anchored label + stem expands on hover/focus/selection, or for all pins when showLabels=true.
    hideProjectedPins = options?.hidePinsCompletely === true;
    showProjectedLabels = options?.showLabels === true;
    projectedLabels.length = 0;
    if (labelsLayer) {
      labelsLayer.replaceChildren();
      labelsLayer.hidden = hideProjectedPins;
      labelsLayer.setAttribute('data-labels-mode', showProjectedLabels ? 'all' : 'compact');
      if (!hideProjectedPins) {
        for (const el of elements) {
          if (el.family === 'soil_stratum') continue;
          const status = worstElementStatus(el.id, verdicts);
          const terrainElev = sampleActiveTerrain(el.position.x, el.position.y);
          const builtObj = elementObjectMap.get(el.id)?.obj;
          let anchorY: number;
          if (el.family === 'water_body') {
            if (useHighLod && isNaturalWaterBodyElement(el)) {
              const waterSurfaceY =
                currentTerrainStyle === 'urban_forest'
                  ? Math.min(terrainElev, -0.32)
                  : terrainElev + 0.16;
              anchorY = waterSurfaceY + 0.08;
            } else {
              anchorY = terrainElev + Math.max(0.85, el.dimensions.height - 0.15);
            }
          } else if (el.family === 'contaminant_plume') {
            anchorY = terrainElev + 0.12;
          } else {
            let meshTopY = Number.NaN;
            if (builtObj) {
              builtObj.updateMatrixWorld(true);
              pinAnchorScratchBox.setFromObject(builtObj);
              if (!pinAnchorScratchBox.isEmpty() && Number.isFinite(pinAnchorScratchBox.max.y)) {
                meshTopY = pinAnchorScratchBox.max.y;
              }
            }
            const fallbackTopY =
              terrainElev +
              (el.family === 'monitoring_well' ? 0.65 : Math.max(0.5, el.dimensions.height));
            const rawTopY = Number.isFinite(meshTopY) ? meshTopY + 0.06 : fallbackTopY;
            const maxAllowedY =
              el.family === 'monitoring_well'
                ? terrainElev + 1.25
                : terrainElev + Math.max(1.2, el.dimensions.height + 0.35);
            anchorY = Math.min(maxAllowedY, Math.max(terrainElev + 0.15, rawTopY));
          }
          const btn = document.createElement('div');
          btn.tabIndex = 0;
          btn.className = 'viewport-3d-pin';
          btn.title = el.label;
          btn.setAttribute('aria-label', el.label);
          btn.setAttribute('data-ecbyts-pin-id', el.id);
          btn.setAttribute('data-status', status);
          btn.setAttribute('data-selected', el.id === selectedId ? 'true' : 'false');
          const card = document.createElement('span');
          card.className = 'viewport-3d-pin-card';
          const dot = document.createElement('span');
          dot.className = 'viewport-3d-pin-dot';
          const text = document.createElement('span');
          text.className = 'viewport-3d-pin-text';
          const compactLabel = el.label.split('—')[0]?.trim() || el.label;
          text.textContent =
            compactLabel.length > 22 ? `${compactLabel.slice(0, 21).trimEnd()}…` : compactLabel;
          card.append(dot, text);
          const stem = document.createElement('span');
          stem.className = 'viewport-3d-pin-stem';
          stem.setAttribute('aria-hidden', 'true');
          btn.append(card, stem);
          btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            onSelectElement(el.id);
          });
          btn.addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter' || ev.key === ' ') {
              ev.preventDefault();
              ev.stopPropagation();
              onSelectElement(el.id);
            }
          });
          labelsLayer.appendChild(btn);
          projectedLabels.push({
            elementId: el.id,
            btn,
            anchorWorld: new THREE.Vector3(el.position.x, anchorY, -el.position.y),
            baseObjY: builtObj ? builtObj.position.y : terrainElev,
          });
        }
      }
    }

    // Rebuild dense 2-draw-call instanced organic forest respecting all building/tank/water footprints
    rebuildInstancedForest(currentTerrainStyle, elements);

    // Shadow-receiving terrain-draped scientific concentration heatmap (trees, buildings & tanks cast shadows on top!)
    clearGroup(terrainHeatmapGroup);
    const heatmapOverlay = buildTerrainHeatmapPlumeOverlay(elements, verdicts, {
      terrainElevationFn: sampleActiveTerrain,
      receiveShadows: true,
    });
    if (heatmapOverlay.children.length > 0) {
      terrainHeatmapGroup.add(heatmapOverlay);
    }

    // Logical Shadow Zone overlay
    if (options?.showShadowZone !== false) {
      renderLogicalShadowOverlay(elements, verdicts);
    } else {
      clearGroup(shadowOverlayGroup);
    }

    // Subsurface Voxel Cubage overlay
    clearGroup(voxelOverlayGroup);
    if (options?.showVoxels === true) {
      const voxels = buildVoxelOverlayGroup(elements, verdicts, {
        terrainElevationFn: sampleActiveTerrain,
      });
      voxelOverlayGroup.add(voxels);
    }

    // Unified Global Vertical Exaggeration (DP-22: 0.5..10x synced across terrain, geology, wells & plumes)
    const nextElementSetSignature = `${currentTerrainStyle}::${elements.map((e) => e.id).join('|')}`;
    const elementSetChanged =
      lastElementSetSignature.length > 0 && nextElementSetSignature !== lastElementSetSignature;
    lastElementSetSignature = nextElementSetSignature;
    latestSceneElements = elements;
    cachedModelBounds = elements.length > 0 ? computeModelBoundsFromElements(elements) : null;
    boundsRevision += 1;
    const vExag = applyUnifiedVerticalExaggeration(options?.verticalExaggeration ?? currentVerticalExaggeration);

    const subsurfaceActive =
      options?.subsurfaceVisible === true ||
      options?.showCrossSection === true ||
      options?.customSectionLine != null;

    const effectiveTerrainOpacity =
      options?.terrainOpacity !== undefined && Number.isFinite(options.terrainOpacity)
        ? Math.max(0.08, Math.min(1.0, options.terrainOpacity))
        : subsurfaceActive
          ? 0.38
          : 1.0;
    applyTerrainOpacity(effectiveTerrainOpacity);

    // Complex 3D Subsurface Geology (stratigraphic solids, lenses, faults, water table, 3D boreholes, A-A' fence)
    clearGroup(crossSectionGroup);
    clearSubsurfaceGeology();
    if (subsurfaceActive) {
      const geologyModel =
        options?.subsurfaceGeology ??
        buildDefaultComplexSubsurfaceGeology(elements, currentTerrainStyle);
      activeSubsurfaceHandle = buildCompleteSubsurfaceGeology3D(geologyModel, {
        clipPlaneX: options?.clipPlaneX ?? null,
        clipPlaneY: options?.clipPlaneY ?? null,
        clipPlaneZ: options?.clipPlaneZ ?? null,
        showFaults: options?.showFaults !== false,
        showWaterTable: options?.showWaterTable !== false,
        showBoreholes3d: options?.showBoreholes3d !== false,
        customSectionLine: options?.customSectionLine ?? null,
        includeDefaultSectionFence:
          options?.showCrossSection === true && !options?.customSectionLine,
        verticalExaggeration: 1,
        terrainElevationFn: sampleActiveTerrain,
      });
      subsurfaceGeologyGroup.add(activeSubsurfaceHandle.group);
      subsurfaceGeologyGroup.scale.set(1, vExag, 1);
    }

    // Animated Directional Route Flow Conduits
    clearGroup(routeFlowGroup);
    updateFlowAnimationFn = null;
    if (options?.routeFlows && options.routeFlows.length > 0) {
      const builtFlows = buildAnimatedRouteFlowPipes(elements, options.routeFlows, {
        terrainElevationFn: sampleActiveTerrain,
      });
      routeFlowGroup.add(builtFlows.group);
      updateFlowAnimationFn = builtFlows.updateFlowAnimation;
    }

    clearGroup(importedAssemblyGroup);
    if (options?.importedAssembly) {
      renderImportedAssemblyInto3d(options.importedAssembly);
    }

    clearGroup(diffOverlayGroup);
    if (options?.diffOverlay) {
      render3dDiffOverlay(options.diffOverlay);
    }

    // Rebuild walk collision obstacles and handle First-Person mode transitions
    rebuildWalkObstacles(elements);
    const nextFirstPerson = options?.firstPersonMode === true;
    if (nextFirstPerson && !isFirstPerson) {
      const spawnX = controls.target.x;
      const spawnY = -controls.target.z - 20;
      const spawnTerrain = sampleActiveTerrain(spawnX, spawnY);
      const rawSpawn = createDefaultCameraPose({
        x: spawnX,
        y: spawnY,
        z: spawnTerrain + FIRST_PERSON_EYE_HEIGHT_M,
        yawRad: 0,
        pitchRad: 0,
        eyeHeightM: FIRST_PERSON_EYE_HEIGHT_M,
      });
      const settled = stepLocalViewPose(
        rawSpawn,
        { mode: 'walk', forward: 0, strafe: 0 },
        walkObstacles,
        sampleActiveTerrain,
        0,
      );
      fpPose = settled.pose;
      isFirstPerson = true;
      activeOrbitTransition = null;
      controls.enabled = false;
      applyFirstPersonCameraTransform();
    } else if (!nextFirstPerson && isFirstPerson) {
      isFirstPerson = false;
      pressedKeys.clear();
      const renderPos = mapEnuToRenderYUp({ x: fpPose.x, y: fpPose.y, z: fpPose.z });
      const lookEnu = computeLookDirection(fpPose.yawRad, fpPose.pitchRad);
      const lookRender = mapEnuToRenderYUp(lookEnu);
      camera.position.set(renderPos.x, renderPos.y, renderPos.z);
      controls.target.set(
        renderPos.x + lookRender.x * 16,
        renderPos.y + lookRender.y * 16,
        renderPos.z + lookRender.z * 16,
      );
      clampOrbitTargetBounds();
      controls.enabled = true;
      controls.update();
    }

    if (!isFirstPerson && !subsurfaceActive) {
      const camGroundY = sampleActiveTerrain(camera.position.x, -camera.position.z);
      const tgtGroundY = sampleActiveTerrain(controls.target.x, -controls.target.z);
      const liveElevation = extractLiveOrbitPose().elevation;
      const cameraUnderground =
        camera.position.y < 1.5 || camera.position.y < camGroundY + 1.5;
      const staleUndergroundOnSwitch =
        elementSetChanged && (liveElevation < 0.08 || controls.target.y < tgtGroundY - 0.5);
      if (cameraUnderground || staleUndergroundOnSwitch) {
        let sumX = 0;
        let sumY = 0;
        for (const el of elements) {
          sumX += el.position.x;
          sumY += el.position.y;
        }
        const count = elements.length;
        const cx = count > 0 ? Math.max(-36, Math.min(36, sumX / count)) : 0;
        const cy = count > 0 ? Math.max(-36, Math.min(36, sumY / count)) : 0;
        const resetGroundY = sampleActiveTerrain(cx, cy);
        applyOrbitPoseImmediate({
          azimuth: DEFAULT_ORBIT_AZIMUTH,
          elevation: DEFAULT_ORBIT_ELEVATION,
          radius: DEFAULT_ORBIT_RADIUS,
          targetX: cx,
          targetZ: -cy,
          targetY: resetGroundY + 1.0,
        });
        lastReportedPose = extractLiveOrbitPose();
      }
    }
    syncOutOfViewportNotification(true);
  }

  function updatePointerNdc(ev: PointerEvent): boolean {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    return true;
  }

  function raycastGroundPoint(ev: PointerEvent): { x: number; y: number; z: number } | null {
    if (!updatePointerNdc(ev)) return null;
    raycaster.setFromCamera(pointerNdc, camera);

    const terrainHits = raycaster.intersectObjects(terrainContainer.children, true);
    const firstTerrainHit = terrainHits[0];
    if (firstTerrainHit) {
      const sx = Math.round(firstTerrainHit.point.x * 100) / 100;
      const sy = Math.round(-firstTerrainHit.point.z * 100) / 100;
      const sz = Math.round(sampleActiveTerrain(sx, sy) * 100) / 100;
      return { x: sx, y: sy, z: sz };
    }

    const hit = raycaster.ray.intersectPlane(groundFallbackPlane, groundHitScratch);
    if (!hit) return null;
    const sx = Math.round(hit.x * 100) / 100;
    const sy = Math.round(-hit.z * 100) / 100;
    const sz = Math.round(sampleActiveTerrain(sx, sy) * 100) / 100;
    return { x: sx, y: sy, z: sz };
  }

  function raycastPickableElementId(ev: PointerEvent): string | null {
    if (!updatePointerNdc(ev)) return null;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(pickableMeshes, false);
    const hitId = hits[0]?.object.userData?.['elementId'];
    return typeof hitId === 'string' ? hitId : null;
  }

  let rightDownX = 0;
  let rightDownY = 0;
  let rightDownAtMs = 0;
  let rightMaxTravelPx = 0;
  let trackingRightGesture = false;
  let hadRecentRightPress = false;

  function onPointerDown(ev: PointerEvent): void {
    prevX = ev.clientX;
    prevY = ev.clientY;

    if (ev.button === 2) {
      // Never block OrbitControls right-drag pan; just measure travel for contextmenu disambiguation
      trackingRightGesture = true;
      hadRecentRightPress = true;
      rightDownX = ev.clientX;
      rightDownY = ev.clientY;
      rightDownAtMs = performance.now();
      rightMaxTravelPx = 0;
      return;
    }

    if (isFirstPerson) {
      pointerMode = 'fp_look';
      return;
    }

    if (ev.button === 0) {
      leftPointerDown = true;
      leftDownX = ev.clientX;
      leftDownY = ev.clientY;
      leftMaxTravelPx = 0;

      if (activeCadToolMode === 'move_snap') {
        const hitId = raycastPickableElementId(ev);
        if (hitId !== null) {
          const entry = elementObjectMap.get(hitId);
          if (entry) {
            onSelectElement(hitId);
            draggingElementId = hitId;
            draggingOriginalPos = entry.element.position;
            lastSnappedDragPos = null;
            pointerMode = 'move_element';
            controls.enabled = false;
            return;
          }
        }
      }
    }
  }

  let lastHoverEmitMs = 0;
  let lastHoverEmitKey = '';

  function onPointerMove(ev: PointerEvent): void {
    // Live ground-plane raycast hover coordinates ONLY when pointer targets the 3D canvas
    // (avoids forced reflow on unrelated window mouse moves and throttles React state updates)
    if (callbacks?.onHoverCoords && ev.target === renderer.domElement) {
      const nowMs = Date.now();
      if (nowMs - lastHoverEmitMs >= 180) {
        const groundCoords = raycastGroundPoint(ev);
        const qx = groundCoords ? Math.round(groundCoords.x * 2) / 2 : Number.NaN;
        const qy = groundCoords ? Math.round(groundCoords.y * 2) / 2 : Number.NaN;
        const qz = groundCoords ? Math.round(groundCoords.z * 2) / 2 : Number.NaN;
        const nextKey = groundCoords ? `${qx},${qy},${qz}` : 'null';
        if (nextKey !== lastHoverEmitKey) {
          lastHoverEmitMs = nowMs;
          lastHoverEmitKey = nextKey;
          callbacks.onHoverCoords(groundCoords ? { x: qx, y: qy, z: qz } : null);
        }
      }
    }

    if (trackingRightGesture) {
      const dist = Math.hypot(ev.clientX - rightDownX, ev.clientY - rightDownY);
      if (dist > rightMaxTravelPx) rightMaxTravelPx = dist;
    }

    if (leftPointerDown) {
      const lDist = Math.hypot(ev.clientX - leftDownX, ev.clientY - leftDownY);
      if (lDist > leftMaxTravelPx) leftMaxTravelPx = lDist;
    }

    if (pointerMode === 'none') return;

    const dx = ev.clientX - prevX;
    const dy = ev.clientY - prevY;
    prevX = ev.clientX;
    prevY = ev.clientY;

    if (pointerMode === 'fp_look') {
      const res = stepLocalViewPose(
        fpPose,
        {
          mode: 'walk',
          deltaYawRad: dx * 0.0045,
          deltaPitchRad: -dy * 0.004,
        },
        walkObstacles,
        sampleActiveTerrain,
        0,
      );
      fpPose = res.pose;
      applyFirstPersonCameraTransform();
      return;
    }

    if (pointerMode === 'move_element' && draggingElementId !== null && draggingOriginalPos !== null) {
      const groundPt = raycastGroundPoint(ev);
      if (groundPt) {
        const snapped = snapPositionToGrid(
          { x: groundPt.x, y: groundPt.y, z: draggingOriginalPos.z },
          2,
        );
        lastSnappedDragPos = snapped;
        const entry = elementObjectMap.get(draggingElementId);
        if (entry) {
          const elev = sampleActiveTerrain(snapped.x, snapped.y);
          entry.obj.position.set(snapped.x, elev + entry.baseLocalY, -snapped.y);
        }
      }
    }
  }

  function onPointerUp(ev: PointerEvent): void {
    if (ev.button === 2) {
      if (trackingRightGesture) {
        const dist = Math.hypot(ev.clientX - rightDownX, ev.clientY - rightDownY);
        if (dist > rightMaxTravelPx) rightMaxTravelPx = dist;
      }
      trackingRightGesture = false;
      return;
    }

    const endedMode = pointerMode;
    const wasLeftShortClick = ev.button === 0 && leftPointerDown && leftMaxTravelPx <= 5;
    leftPointerDown = false;
    pointerMode = 'none';

    if (endedMode === 'move_element') {
      controls.enabled = !isFirstPerson;
      if (
        draggingElementId !== null &&
        lastSnappedDragPos !== null &&
        draggingOriginalPos !== null &&
        (lastSnappedDragPos.x !== draggingOriginalPos.x ||
          lastSnappedDragPos.y !== draggingOriginalPos.y)
      ) {
        callbacks?.onMoveElement?.(draggingElementId, lastSnappedDragPos);
      }
      draggingElementId = null;
      draggingOriginalPos = null;
      lastSnappedDragPos = null;
      return;
    }

    if (!wasLeftShortClick || isFirstPerson) return;

    // Interactive CAD creation & A-A' section drawing tools
    if (activeCadCreateMode !== 'none') {
      const pt = raycastGroundPoint(ev);
      if (!pt) return;
      if (activeCadCreateMode === 'draw_section') {
        if (sectionDrawStartPt === null) {
          sectionDrawStartPt = { x: pt.x, y: pt.y, z: pt.z };
          clearGroup(measureOverlayGroup);
          renderMeasureMarker(sectionDrawStartPt);
        } else {
          const startPt = sectionDrawStartPt;
          const endPt = { x: pt.x, y: pt.y, z: pt.z };
          sectionDrawStartPt = null;
          renderMeasureRuler(startPt, endPt);
          callbacks?.onSectionLineDrawn?.({
            ax: startPt.x,
            ay: startPt.y,
            bx: endPt.x,
            by: endPt.y,
          });
        }
        return;
      }
      callbacks?.onCanvasCreateClick?.(activeCadCreateMode, pt);
      return;
    }

    if (activeCadToolMode === 'measure') {
      const pt = raycastGroundPoint(ev);
      if (!pt) return;
      if (measurePointA === null) {
        measurePointA = { x: pt.x, y: pt.y, z: pt.z };
        clearGroup(measureOverlayGroup);
        renderMeasureMarker(measurePointA);
      } else {
        const pointA = measurePointA;
        const pointB = { x: pt.x, y: pt.y, z: pt.z };
        const distanceM = Math.round(computeDistance3DMeters(pointA, pointB) * 100) / 100;
        renderMeasureRuler(pointA, pointB);
        callbacks?.onMeasureDistance?.({ distanceM, pointA, pointB });
        measurePointA = null;
      }
      return;
    }

    const hitId = raycastPickableElementId(ev);
    if (hitId !== null) {
      onSelectElement(hitId);
    }
  }

  function onPointerLeave(): void {
    callbacks?.onHoverCoords?.(null);
  }

  function onContextMenu(ev: MouseEvent): void {
    const startX = hadRecentRightPress ? rightDownX : ev.clientX;
    const startY = hadRecentRightPress ? rightDownY : ev.clientY;
    const measuredTravel = hadRecentRightPress
      ? Math.max(rightMaxTravelPx, Math.hypot(ev.clientX - rightDownX, ev.clientY - rightDownY))
      : 0;
    const durationMs = hadRecentRightPress ? performance.now() - rightDownAtMs : 80;
    trackingRightGesture = false;
    hadRecentRightPress = false;
    rightMaxTravelPx = 0;

    const intent = resolveRightClickGestureIntent({
      startX,
      startY,
      endX: ev.clientX,
      endY: ev.clientY,
      maxTravelPx: measuredTravel,
      durationMs,
      ctrlKey: ev.ctrlKey,
      metaKey: ev.metaKey,
      hasSelectedText: (globalThis.getSelection?.()?.toString().length ?? 0) > 0,
    });

    if (intent === 'browser_native_menu') {
      return;
    }
    ev.preventDefault();
    ev.stopPropagation();

    // Right-drag (> 5 px) was an OrbitControls camera pan — silently suppress menu
    if (measuredTravel > 5 || intent === 'camera_pan') {
      return;
    }

    if (callbacks?.onContextMenuRequest) {
      const hitId = raycastPickableElementId(ev as unknown as PointerEvent);
      if (hitId !== null) {
        onSelectElement(hitId);
      }
      callbacks.onContextMenuRequest({
        clientX: ev.clientX,
        clientY: ev.clientY,
        targetKind: hitId !== null ? '3d_element' : '3d_canvas',
        elementId: hitId,
      });
    }
  }

  function onKeyDown(ev: KeyboardEvent): void {
    if (!isFirstPerson) return;
    if (isEditableKeyboardTarget(ev.target)) return;
    if (
      ev.code === 'KeyW' ||
      ev.code === 'KeyA' ||
      ev.code === 'KeyS' ||
      ev.code === 'KeyD' ||
      ev.code === 'ArrowUp' ||
      ev.code === 'ArrowDown' ||
      ev.code === 'ArrowLeft' ||
      ev.code === 'ArrowRight' ||
      ev.code === 'ShiftLeft' ||
      ev.code === 'ShiftRight'
    ) {
      pressedKeys.add(ev.code);
      if (ev.code.startsWith('Arrow')) {
        ev.preventDefault();
      }
    }
  }

  function onKeyUp(ev: KeyboardEvent): void {
    pressedKeys.delete(ev.code);
  }

  let currentHost = host;
  let webglContextLost = false;

  let resizeRafId = 0;
  let lastObservedWidth = 0;
  let lastObservedHeight = 0;

  function syncHostDimensions(targetHost: HTMLElement, forceRender = false): void {
    if (disposed) return;
    const rawW = targetHost.clientWidth;
    const rawH = targetHost.clientHeight;
    if (rawW <= 0 || rawH <= 0) {
      return;
    }
    const w = Math.max(220, Math.round(rawW));
    const h = Math.max(220, Math.round(rawH));
    const changed = w !== lastObservedWidth || h !== lastObservedHeight;
    if (changed) {
      lastObservedWidth = w;
      lastObservedHeight = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      cinemaComposer.setSize(w, h);
    }
    if ((changed || forceRender) && !webglContextLost) {
      cinemaComposer.render(0.016);
    }
  }

  function handleResize(): void {
    if (disposed) return;
    if (resizeRafId !== 0) {
      globalThis.cancelAnimationFrame(resizeRafId);
    }
    resizeRafId = globalThis.requestAnimationFrame(() => {
      resizeRafId = 0;
      if (disposed) return;
      syncHostDimensions(currentHost, true);
    });
  }

  const resizeObserver = new ResizeObserver(() => {
    handleResize();
  });
  resizeObserver.observe(currentHost);

  const dom = renderer.domElement;
  function onWebGlContextLost(ev: Event): void {
    ev.preventDefault();
    webglContextLost = true;
  }
  function onWebGlContextRestored(): void {
    if (disposed) return;
    webglContextLost = false;
    sun.shadow.map = null;
    syncHostDimensions(currentHost, true);
  }

  dom.addEventListener('pointerdown', onPointerDown, true);
  dom.addEventListener('pointerleave', onPointerLeave);
  dom.addEventListener('contextmenu', onContextMenu);
  dom.addEventListener('webglcontextlost', onWebGlContextLost, false);
  dom.addEventListener('webglcontextrestored', onWebGlContextRestored, false);
  globalThis.addEventListener('resize', handleResize);
  globalThis.addEventListener('pointermove', onPointerMove);
  globalThis.addEventListener('pointerup', onPointerUp);
  globalThis.addEventListener('keydown', onKeyDown);
  globalThis.addEventListener('keyup', onKeyUp);

  function evaluateCurrentOutOfViewport(): OutOfViewportEvaluation {
    if (latestSceneElements.length === 0 || cachedModelBounds === null) {
      return Object.freeze({
        isOutOfViewport: false,
        distanceMeters: 0,
        suggestedActionLabel: OUT_OF_VIEWPORT_ACTION_LABEL,
      });
    }
    const liveDist = Math.max(2, camera.position.distanceTo(controls.target));
    const fovRad = THREE.MathUtils.degToRad(camera.fov);
    const vSpan = 2 * liveDist * Math.tan(fovRad * 0.5);
    const hSpan = vSpan * Math.max(1, camera.aspect);
    const viewportSpanMeters = Math.max(vSpan, hSpan);
    return evaluateModelOutOfViewport(
      {
        x: controls.target.x,
        y: -controls.target.z,
        z: controls.target.y / Math.max(0.5, currentVerticalExaggeration),
      },
      cachedModelBounds,
      viewportSpanMeters,
    );
  }

  function syncOutOfViewportNotification(forceCheck = false): void {
    if (callbacks?.onOutOfViewportChange === undefined) return;
    const changed =
      forceCheck ||
      Math.abs(camera.position.x - lastOovCamX) > 1e-3 ||
      Math.abs(camera.position.y - lastOovCamY) > 1e-3 ||
      Math.abs(camera.position.z - lastOovCamZ) > 1e-3 ||
      Math.abs(controls.target.x - lastOovTgtX) > 1e-3 ||
      Math.abs(controls.target.y - lastOovTgtY) > 1e-3 ||
      Math.abs(controls.target.z - lastOovTgtZ) > 1e-3 ||
      Math.abs(camera.aspect - lastOovAspect) > 1e-4 ||
      Math.abs(currentVerticalExaggeration - lastOovVExag) > 1e-4 ||
      boundsRevision !== lastOovBoundsRev;
    if (!changed) return;

    lastOovCamX = camera.position.x;
    lastOovCamY = camera.position.y;
    lastOovCamZ = camera.position.z;
    lastOovTgtX = controls.target.x;
    lastOovTgtY = controls.target.y;
    lastOovTgtZ = controls.target.z;
    lastOovAspect = camera.aspect;
    lastOovVExag = currentVerticalExaggeration;
    lastOovBoundsRev = boundsRevision;

    const oov = evaluateCurrentOutOfViewport();
    if (oov.isOutOfViewport !== lastReportedOutOfViewport) {
      lastReportedOutOfViewport = oov.isOutOfViewport;
      callbacks.onOutOfViewportChange(oov);
    }
  }

  function renderLoop(nowMs: number): void {
    if (disposed) return;

    const dtSec = Math.min(0.1, Math.max(0.001, (nowMs - lastFrameTimeMs) / 1000));
    lastFrameTimeMs = nowMs;
    const elapsedSec = (nowMs - startTimeMs) / 1000;

    if (isFirstPerson) {
      const fwd =
        (pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp') ? 1 : 0) -
        (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown') ? 1 : 0);
      const str =
        (pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight') ? 1 : 0) -
        (pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft') ? 1 : 0);
      if (fwd !== 0 || str !== 0) {
        const isSprint = pressedKeys.has('ShiftLeft') || pressedKeys.has('ShiftRight');
        const step = stepLocalViewPose(
          fpPose,
          {
            mode: 'walk',
            forward: fwd,
            strafe: str,
            speedMps: FIRST_PERSON_WALK_SPEED_MPS,
            speedMultiplier: isSprint ? 1.8 : 1.0,
          },
          walkObstacles,
          sampleActiveTerrain,
          dtSec,
        );
        fpPose = step.pose;
      }
      applyFirstPersonCameraTransform();
    } else {
      if (activeOrbitTransition !== null) {
        const damp = 1 - Math.exp(-10 * dtSec);
        camera.position.lerp(activeOrbitTransition.cameraPos, damp);
        controls.target.lerp(activeOrbitTransition.targetPos, damp);
        if (
          camera.position.distanceTo(activeOrbitTransition.cameraPos) < 0.05 &&
          controls.target.distanceTo(activeOrbitTransition.targetPos) < 0.05
        ) {
          camera.position.copy(activeOrbitTransition.cameraPos);
          controls.target.copy(activeOrbitTransition.targetPos);
          activeOrbitTransition = null;
        }
      }
      controls.update();
      clampOrbitTargetBounds();

      if (callbacks?.onOrbitPoseChange !== undefined) {
        const livePose = extractLiveOrbitPose();
        if (
          Math.abs(livePose.azimuth - lastReportedPose.azimuth) > 1e-4 ||
          Math.abs(livePose.elevation - lastReportedPose.elevation) > 1e-4 ||
          Math.abs(livePose.radius - lastReportedPose.radius) > 1e-3 ||
          Math.abs(livePose.targetX - lastReportedPose.targetX) > 1e-3 ||
          Math.abs(livePose.targetZ - lastReportedPose.targetZ) > 1e-3 ||
          Math.abs((livePose.targetY ?? 0) - (lastReportedPose.targetY ?? 0)) > 1e-3
        ) {
          lastReportedPose = livePose;
          callbacks.onOrbitPoseChange(livePose);
        }
      }

      syncOutOfViewportNotification(false);
    }

    if (updateFlowAnimationFn !== null) {
      updateFlowAnimationFn(elapsedSec);
    }

    for (const lake of activeLakes) {
      lake.updateTime(elapsedSec);
    }

    if (!webglContextLost) {
      const liveW = currentHost.clientWidth;
      const liveH = currentHost.clientHeight;
      if (liveW > 0 && liveH > 0) {
        const targetW = Math.max(220, Math.round(liveW));
        const targetH = Math.max(220, Math.round(liveH));
        if (targetW !== lastObservedWidth || targetH !== lastObservedHeight) {
          lastObservedWidth = targetW;
          lastObservedHeight = targetH;
          camera.aspect = targetW / targetH;
          camera.updateProjectionMatrix();
          renderer.setSize(targetW, targetH, false);
          cinemaComposer.setSize(targetW, targetH);
        }
      }
      cinemaComposer.render(dtSec);
    }

    if (labelsLayer && !hideProjectedPins && projectedLabels.length > 0) {
      const vw = currentHost.clientWidth || renderer.domElement.clientWidth || 640;
      const vh = currentHost.clientHeight || renderer.domElement.clientHeight || 480;
      // Fast screen-space anti-collision (selected pin first, avoid HUD top 52px & bottom 78px)
      const placedBoxes: { x1: number; y1: number; x2: number; y2: number }[] = [];
      const ordered = [...projectedLabels].sort((a, b) => {
        const selA = a.btn.getAttribute('data-selected') === 'true' ? 1 : 0;
        const selB = b.btn.getAttribute('data-selected') === 'true' ? 1 : 0;
        return selB - selA;
      });
      for (let i = 0; i < ordered.length; i += 1) {
        const entry = ordered[i]!;
        const liveObj = elementObjectMap.get(entry.elementId);
        if (liveObj) {
          const dy = liveObj.obj.position.y - entry.baseObjY;
          labelProjScratch.set(
            liveObj.obj.position.x,
            (entry.anchorWorld.y + dy) * currentVerticalExaggeration,
            liveObj.obj.position.z,
          );
        } else {
          labelProjScratch.set(
            entry.anchorWorld.x,
            entry.anchorWorld.y * currentVerticalExaggeration,
            entry.anchorWorld.z,
          );
        }
        labelProjScratch.project(camera);
        const sx = Math.round((labelProjScratch.x * 0.5 + 0.5) * vw);
        const sy = Math.round((-labelProjScratch.y * 0.5 + 0.5) * vh);
        const isSelectedPin = entry.btn.getAttribute('data-selected') === 'true';
        const expandedFootprint = showProjectedLabels || isSelectedPin;
        const inBounds =
          labelProjScratch.z >= -1 &&
          labelProjScratch.z <= 1 &&
          sx >= (expandedFootprint ? 56 : 18) &&
          sx <= vw - (expandedFootprint ? 56 : 18) &&
          sy >= 58 &&
          sy <= vh - 76;
        if (!inBounds) {
          entry.btn.hidden = true;
          continue;
        }
        const halfW = expandedFootprint ? 74 : 11;
        const boxH = expandedFootprint ? 38 : 22;
        const box = { x1: sx - halfW, y1: sy - boxH, x2: sx + halfW, y2: sy + 4 };
        let overlaps = false;
        for (let p = 0; p < placedBoxes.length; p += 1) {
          const prev = placedBoxes[p]!;
          if (box.x1 < prev.x2 && box.x2 > prev.x1 && box.y1 < prev.y2 && box.y2 > prev.y1) {
            overlaps = true;
            break;
          }
        }
        if (overlaps) {
          entry.btn.hidden = true;
        } else {
          placedBoxes.push(box);
          entry.btn.hidden = false;
          entry.btn.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
        }
      }
    }

    animFrameId = globalThis.requestAnimationFrame(renderLoop);
  }
  animFrameId = globalThis.requestAnimationFrame(renderLoop);

  return {
    updateScene,
    setSolarHour,
    setVerticalExaggeration(factor: number) {
      if (disposed) return currentVerticalExaggeration;
      const applied = applyUnifiedVerticalExaggeration(factor);
      syncOutOfViewportNotification(true);
      return applied;
    },
    getVerticalExaggeration() {
      return currentVerticalExaggeration;
    },
    isModelOutOfViewport() {
      return evaluateCurrentOutOfViewport();
    },
    attachHost(nextHost: HTMLElement) {
      if (disposed) return;
      if (nextHost !== currentHost || renderer.domElement.parentElement !== nextHost) {
        resizeObserver.disconnect();
        currentHost = nextHost;
        nextHost.replaceChildren(renderer.domElement, ...(labelsLayer ? [labelsLayer] : []));
        resizeObserver.observe(nextHost);
      }
      syncHostDimensions(currentHost);
      globalThis.requestAnimationFrame(() => {
        if (disposed) return;
        syncHostDimensions(currentHost);
        if (!webglContextLost) {
          cinemaComposer.render(0.016);
        }
      });
    },
    focusElement(elementId: string) {
      if (disposed) return;
      const entry = elementObjectMap.get(elementId);
      if (!entry) return;
      isFirstPerson = false;
      controls.enabled = true;
      const livePose = extractLiveOrbitPose();
      const focusRadius = Math.max(
        18,
        Math.min(
          64,
          Math.max(entry.element.dimensions.width, entry.element.dimensions.depth) * 2.8 + 20,
        ),
      );
      startOrbitTransition({
        azimuth: livePose.azimuth,
        elevation: 0.54,
        radius: focusRadius,
        targetX: entry.obj.position.x,
        targetZ: entry.obj.position.z,
        targetY: entry.obj.position.y * currentVerticalExaggeration,
      });
    },
    captureCleanPngDataUrl() {
      if (disposed) return null;
      try {
        cinemaComposer.render(0.016);
        return renderer.domElement.toDataURL('image/png');
      } catch {
        return null;
      }
    },
    getOrbitPose() {
      return extractLiveOrbitPose();
    },
    setOrbitPose(pose: OrbitCameraPose) {
      if (disposed) return;
      isFirstPerson = false;
      controls.enabled = true;
      applyOrbitPoseImmediate(pose);
      lastReportedPose = extractLiveOrbitPose();
      syncOutOfViewportNotification(true);
    },
    resetCamera() {
      if (disposed) return;
      const centerX =
        cachedModelBounds !== null ? (cachedModelBounds.minX + cachedModelBounds.maxX) * 0.5 : 0;
      const centerY =
        cachedModelBounds !== null ? (cachedModelBounds.minY + cachedModelBounds.maxY) * 0.5 : 0;
      const spanDiag =
        cachedModelBounds !== null
          ? Math.hypot(
              Math.max(4, cachedModelBounds.maxX - cachedModelBounds.minX),
              Math.max(4, cachedModelBounds.maxY - cachedModelBounds.minY),
            )
          : 0;
      const fitRadius = Math.max(
        DEFAULT_ORBIT_RADIUS,
        Math.min(1800, spanDiag > 0 ? spanDiag * 1.15 : DEFAULT_ORBIT_RADIUS),
      );
      if (isFirstPerson) {
        const spawnY = centerY - 26;
        const elev = sampleActiveTerrain(centerX, spawnY);
        fpPose = createDefaultCameraPose({
          x: centerX,
          y: spawnY,
          z: elev + FIRST_PERSON_EYE_HEIGHT_M,
          yawRad: 0,
          pitchRad: 0,
          eyeHeightM: FIRST_PERSON_EYE_HEIGHT_M,
        });
        applyFirstPersonCameraTransform();
      } else {
        controls.enabled = true;
        applyOrbitPoseImmediate({
          azimuth: DEFAULT_ORBIT_AZIMUTH,
          elevation: DEFAULT_ORBIT_ELEVATION,
          radius: fitRadius,
          targetX: centerX,
          targetZ: -centerY,
        });
        lastReportedPose = extractLiveOrbitPose();
        syncOutOfViewportNotification(true);
      }
    },
    applyCameraPreset(presetId: CameraPresetId) {
      if (disposed) return;
      isFirstPerson = false;
      controls.enabled = true;
      const bounds = computeSceneBoundingBoxFromElements(latestSceneElements);
      const pose = computeCameraPresetPose(presetId, bounds);
      startOrbitTransition(pose);
    },
    dispose() {
      disposed = true;
      globalThis.cancelAnimationFrame(animFrameId);
      if (resizeRafId !== 0) {
        globalThis.cancelAnimationFrame(resizeRafId);
        resizeRafId = 0;
      }
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.dispose();
      dom.removeEventListener('pointerdown', onPointerDown, true);
      dom.removeEventListener('pointerleave', onPointerLeave);
      dom.removeEventListener('contextmenu', onContextMenu);
      dom.removeEventListener('webglcontextlost', onWebGlContextLost, false);
      dom.removeEventListener('webglcontextrestored', onWebGlContextRestored, false);
      globalThis.removeEventListener('resize', handleResize);
      globalThis.removeEventListener('pointermove', onPointerMove);
      globalThis.removeEventListener('pointerup', onPointerUp);
      globalThis.removeEventListener('keydown', onKeyDown);
      globalThis.removeEventListener('keyup', onKeyUp);
      pressedKeys.clear();
      updateFlowAnimationFn = null;
      pickableMeshes.length = 0;
      elementObjectMap.clear();
      projectedLabels.length = 0;
      labelsLayer?.remove();

      clearReflectiveLakes();
      disposeInstancedForest();
      clearSubsurfaceGeology();
      scene.remove(physicalSkyHandle.sky);
      physicalSkyHandle.dispose();
      cinemaComposer.dispose();

      clearGroup(elementGroup);
      clearGroup(terrainHeatmapGroup);
      clearGroup(shadowOverlayGroup);
      clearGroup(voxelOverlayGroup);
      clearGroup(crossSectionGroup);
      clearGroup(routeFlowGroup);
      clearGroup(measureOverlayGroup);
      clearGroup(importedAssemblyGroup);
      clearGroup(diffOverlayGroup);
      clearGroup(horizonBackdropContainer);

      while (terrainContainer.children.length > 0) {
        const child = terrainContainer.children[0];
        if (!child) break;
        terrainContainer.remove(child);
        if (child instanceof THREE.Group) {
          disposeTerrainBaseGroup(child);
        } else {
          disposeObjectTree(child);
        }
      }

      grid.geometry.dispose();
      for (const gm of gridMats) {
        gm.dispose();
      }

      if (scene.background instanceof THREE.Texture) {
        disposeManagedSceneTexture(scene.background);
        scene.background = null;
      }
      if (scene.environment instanceof THREE.Texture) {
        disposeManagedSceneTexture(scene.environment);
        scene.environment = null;
      }

      renderer.dispose();
    },
  };
}
