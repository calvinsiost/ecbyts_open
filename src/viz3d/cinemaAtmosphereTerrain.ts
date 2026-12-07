// AGPL-3.0-only — Clean-room cinema-grade 3D PBR lighting, sky IBL/atmosphere presets & contextual terrain/aerial base (AT-105 & AT-105B).

import * as THREE from 'three';
import { createArchitecturalPbrTextureSet } from './photorealWaterForestSky.ts';

/**
 * Supported atmospheric lighting & sky-grading presets for the 3D environmental twin.
 */
export type AtmospherePresetId = 'aerial' | 'cartographic' | 'flat' | 'golden_hour';

/**
 * Supported contextual DEM relief & procedural orthophoto base styles.
 */
export type TerrainBaseStyle =
  | 'sanitation_aerial'
  | 'mine_relief'
  | 'datacenter_aerial'
  | 'urban_forest'
  | 'industrial_site';

/**
 * Complete physical & visual grading specification for an atmosphere preset.
 * Coordinate convention matches TwinViewport3D (Y-up, ground plane y = 0, +X = East, -Z = North).
 */
export interface AtmospherePresetSpec {
  readonly id: AtmospherePresetId;
  readonly labelPtBr: string;
  readonly descriptionPtBr: string;
  readonly skyTopHex: number;
  readonly skyHorizonHex: number;
  readonly skyGroundHex: number;
  readonly fogHex: number;
  readonly fogDensity: number;
  readonly sunColorHex: number;
  readonly sunIntensity: number;
  readonly sunPositionM: readonly [number, number, number];
  readonly hemiSkyHex: number;
  readonly hemiGroundHex: number;
  readonly hemiIntensity: number;
  readonly ambientColorHex: number;
  readonly ambientIntensity: number;
  readonly toneMappingExposure: number;
}

export interface CinemaRendererConfigSummary {
  readonly shadowsEnabled: boolean;
  readonly toneMapping: THREE.ToneMapping;
  readonly exposure: number;
}

export interface AtmosphereLightRig {
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly ambient: THREE.AmbientLight;
}

export interface TerrainSiteElementFootprint {
  readonly id: string;
  readonly family: string;
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly depth: number;
}

export interface ContextualTerrainBaseOptions {
  readonly style: TerrainBaseStyle;
  readonly sizeM?: number;
  readonly customAerialDataUrl?: string;
  readonly maxAnisotropy?: number;
  readonly useRealAerialPhoto?: boolean;
  readonly siteElements?: readonly TerrainSiteElementFootprint[];
}

export const DEFAULT_AERIAL_ORTHO_URL = '/assets/aerial-ortho-base.jpg';

export const BIOME_AERIAL_ORTHO_URLS: Readonly<Record<TerrainBaseStyle, string>> = Object.freeze({
  sanitation_aerial: '/assets/aerial-ortho-base.jpg',
  datacenter_aerial: '/assets/aerial-ortho-base.jpg',
  industrial_site: '/assets/aerial-ortho-urban.jpg',
  mine_relief: '/assets/aerial-ortho-mine.jpg',
  urban_forest: '/assets/aerial-ortho-forest.jpg',
});

export function resolveAerialOrthoUrlForStyle(style: TerrainBaseStyle): string {
  return BIOME_AERIAL_ORTHO_URLS[style];
}

const SKY_GRADIENT_ROWS = 64;
const DEFAULT_TERRAIN_SIZE_M = 220;
const TERRAIN_SEGMENTS = 48;
const AERIAL_TEXTURE_PX = 1024;
const DEFAULT_EXPOSURE = 0.94;
const SHADOW_MAP_SIZE = 2048;
const SHADOW_FRUSTUM_HALF_EXTENT = 85;
const SHADOW_BIAS = -0.0004;
const SHADOW_NORMAL_BIAS = 0.025;

const MANAGED_RESOURCE_KEY = '__cinemaAtmosphereManaged';
const PMREM_TARGET_KEY = '__cinemaPmremRenderTarget';

export const ATMOSPHERE_PRESETS: Readonly<Record<AtmospherePresetId, AtmospherePresetSpec>> =
  Object.freeze({
    aerial: Object.freeze({
      id: 'aerial',
      labelPtBr: 'Aéreo',
      descriptionPtBr: 'Luz diurna nítida com horizonte atmosférico azul-esverdeado suave e rebote natural da mata.',
      skyTopHex: 0x2266b0,
      skyHorizonHex: 0xbce0f2,
      skyGroundHex: 0x445942,
      fogHex: 0xc2dfec,
      fogDensity: 0.00075,
      sunColorHex: 0xfff5e4,
      sunIntensity: 1.9,
      sunPositionM: Object.freeze([62, 82, 46] as const),
      hemiSkyHex: 0xaad6f5,
      hemiGroundHex: 0x4a5e42,
      hemiIntensity: 0.72,
      ambientColorHex: 0xdcebf7,
      ambientIntensity: 0.24,
      toneMappingExposure: 0.96,
    }),
    cartographic: Object.freeze({
      id: 'cartographic',
      labelPtBr: 'Cartográfico',
      descriptionPtBr: 'Iluminação técnica de alta legibilidade com neblina mínima para leitura planialtimétrica.',
      skyTopHex: 0x6089b4,
      skyHorizonHex: 0xd4e4f2,
      skyGroundHex: 0x8996a2,
      fogHex: 0xd6e4f0,
      fogDensity: 0.00045,
      sunColorHex: 0xffffff,
      sunIntensity: 1.45,
      sunPositionM: Object.freeze([45, 95, 38] as const),
      hemiSkyHex: 0xcce0f0,
      hemiGroundHex: 0x737e89,
      hemiIntensity: 0.64,
      ambientColorHex: 0xeaf0f6,
      ambientIntensity: 0.34,
      toneMappingExposure: 1.06,
    }),
    flat: Object.freeze({
      id: 'flat',
      labelPtBr: 'Liso',
      descriptionPtBr: 'Estúdio neutro e suave com horizonte discreto e sombras controladas para revisão técnica.',
      skyTopHex: 0x99aec2,
      skyHorizonHex: 0xd0dce6,
      skyGroundHex: 0x83909c,
      fogHex: 0xd2dce6,
      fogDensity: 0.0003,
      sunColorHex: 0xfcfdff,
      sunIntensity: 1.22,
      sunPositionM: Object.freeze([35, 90, 35] as const),
      hemiSkyHex: 0xdce6ee,
      hemiGroundHex: 0x808a94,
      hemiIntensity: 0.68,
      ambientColorHex: 0xf0f4f8,
      ambientIntensity: 0.42,
      toneMappingExposure: 1.02,
    }),
    golden_hour: Object.freeze({
      id: 'golden_hour',
      labelPtBr: 'Luz Dourada',
      descriptionPtBr: 'Sol rasante de fim de tarde com horizonte âmbar, sombras longas e reflexos quentes.',
      skyTopHex: 0x1d3a68,
      skyHorizonHex: 0xf2ad68,
      skyGroundHex: 0x6b472f,
      fogHex: 0xdda978,
      fogDensity: 0.0022,
      sunColorHex: 0xffc67c,
      sunIntensity: 2.1,
      sunPositionM: Object.freeze([-104, 17, -68] as const),
      hemiSkyHex: 0xf2c595,
      hemiGroundHex: 0x4b3b2a,
      hemiIntensity: 0.6,
      ambientColorHex: 0xfadcb8,
      ambientIntensity: 0.22,
      toneMappingExposure: 1.1,
    }),
  });

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 === edge0) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function wrapAngleRad(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function unpackRgbBytes(hex: number): readonly [number, number, number] {
  return [(hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff];
}

function createSeededPrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getGlobalDocument(): Document | null {
  const g = globalThis as { document?: Document };
  return g.document ?? null;
}

function isAllowedAerialUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.length === 0) return false;
  if (/^data:image\/(?:png|jpeg|jpg|webp|avif);base64,/i.test(trimmed)) return true;
  if (/^blob:/i.test(trimmed)) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  return false;
}

/**
 * Configures a Three.js WebGLRenderer for cinema-grade PBR output:
 * soft PCF shadows, ACES Filmic tone mapping, balanced exposure, and sRGB output color space.
 */
export function configureCinemaRenderer(
  renderer: THREE.WebGLRenderer,
): CinemaRendererConfigSummary {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = DEFAULT_EXPOSURE;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  return {
    shadowsEnabled: renderer.shadowMap.enabled,
    toneMapping: renderer.toneMapping,
    exposure: renderer.toneMappingExposure,
  };
}

/**
 * Builds a 1x64 vertical sRGB gradient DataTexture representing nadir/ground bounce,
 * luminous atmospheric horizon band, and zenith sky depth (never a flat uniform void).
 */
export function createSkyGradientTexture(preset: AtmospherePresetId): THREE.DataTexture {
  const spec = ATMOSPHERE_PRESETS[preset];
  const data = new Uint8Array(SKY_GRADIENT_ROWS * 4);

  const [groundR, groundG, groundB] = unpackRgbBytes(spec.skyGroundHex);
  const [horizonR, horizonG, horizonB] = unpackRgbBytes(spec.skyHorizonHex);
  const [topR, topG, topB] = unpackRgbBytes(spec.skyTopHex);

  const horizonT = 0.44;

  for (let row = 0; row < SKY_GRADIENT_ROWS; row += 1) {
    // DataTexture has flipY = false by default: row 0 = bottom (ground), row 63 = top (zenith).
    const t = row / (SKY_GRADIENT_ROWS - 1);
    let r: number;
    let g: number;
    let b: number;

    if (t <= horizonT) {
      const localT = smoothstep(0, horizonT, t);
      r = lerp(groundR, horizonR, localT);
      g = lerp(groundG, horizonG, localT);
      b = lerp(groundB, horizonB, localT);
    } else {
      const skyFrac = clamp01((t - horizonT) / (1 - horizonT));
      const rayleighT = Math.pow(skyFrac, 0.72);
      r = lerp(horizonR, topR, rayleighT);
      g = lerp(horizonG, topG, rayleighT);
      b = lerp(horizonB, topB, rayleighT);
    }

    const offset = row * 4;
    data[offset] = Math.round(Math.max(0, Math.min(255, r)));
    data[offset + 1] = Math.round(Math.max(0, Math.min(255, g)));
    data[offset + 2] = Math.round(Math.max(0, Math.min(255, b)));
    data[offset + 3] = 255;
  }

  const texture = new THREE.DataTexture(
    data,
    1,
    SKY_GRADIENT_ROWS,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  );
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.userData = { [MANAGED_RESOURCE_KEY]: true, preset };
  texture.needsUpdate = true;

  return texture;
}

/**
 * Safely generates a lightweight procedural PMREM IBL environment texture from an offscreen
 * miniature sky-hemisphere scene so PBR metals, concrete, and water reflect realistic sky/ground
 * bounce without downloading external HDRI files. Returns `null` cleanly if WebGL PMREM is unavailable.
 */
export function createProceduralSkyEnvironment(
  renderer: THREE.WebGLRenderer,
  preset: AtmospherePresetId,
): THREE.Texture | null {
  if (!renderer || typeof renderer.getContext !== 'function') {
    return null;
  }

  let glContext: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  try {
    glContext = renderer.getContext();
  } catch {
    return null;
  }
  if (!glContext) {
    return null;
  }

  const spec = ATMOSPHERE_PRESETS[preset];
  const envScene = new THREE.Scene();
  const disposablesGeo: THREE.BufferGeometry[] = [];
  const disposablesMat: THREE.Material[] = [];

  try {
    // 1. Inward-facing atmospheric sky dome with zenith/horizon/ground vertex color gradient.
    const domeGeo = new THREE.SphereGeometry(24, 24, 16);
    const pos = domeGeo.getAttribute('position');
    const vertexColors = new Float32Array(pos.count * 3);
    const topColor = new THREE.Color(spec.skyTopHex);
    const horizonColor = new THREE.Color(spec.skyHorizonHex);
    const groundColor = new THREE.Color(spec.skyGroundHex);
    const tmpColor = new THREE.Color();

    for (let i = 0; i < pos.count; i += 1) {
      const ny = pos.getY(i) / 24;
      if (ny >= 0) {
        tmpColor.copy(horizonColor).lerp(topColor, Math.pow(clamp01(ny), 0.65));
      } else {
        tmpColor.copy(horizonColor).lerp(groundColor, Math.pow(clamp01(-ny), 0.6));
      }
      vertexColors[i * 3] = tmpColor.r;
      vertexColors[i * 3 + 1] = tmpColor.g;
      vertexColors[i * 3 + 2] = tmpColor.b;
    }
    domeGeo.setAttribute('color', new THREE.BufferAttribute(vertexColors, 3));
    const domeMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
    });
    envScene.add(new THREE.Mesh(domeGeo, domeMat));
    disposablesGeo.push(domeGeo);
    disposablesMat.push(domeMat);

    // 2. Solar specular key emitter + warm horizon specular band for crisp water, glass & steel IBL reflections.
    const sunDir = new THREE.Vector3(
      spec.sunPositionM[0],
      spec.sunPositionM[1],
      spec.sunPositionM[2],
    ).normalize();
    const sunDiskGeo = new THREE.SphereGeometry(2.4, 16, 16);
    const sunDiskColor = new THREE.Color(spec.sunColorHex).multiplyScalar(2.45);
    const sunDiskMat = new THREE.MeshBasicMaterial({ color: sunDiskColor });
    const sunDisk = new THREE.Mesh(sunDiskGeo, sunDiskMat);
    sunDisk.position.copy(sunDir).multiplyScalar(16);
    envScene.add(sunDisk);
    disposablesGeo.push(sunDiskGeo);
    disposablesMat.push(sunDiskMat);

    // Subtle soft sky-fill emitter opposite the sun so glass facades and brushed steel stay luminous on shadow sides
    const fillDiskGeo = new THREE.SphereGeometry(5.2, 12, 12);
    const fillDiskColor = new THREE.Color(spec.skyHorizonHex).multiplyScalar(1.25);
    const fillDiskMat = new THREE.MeshBasicMaterial({ color: fillDiskColor });
    const fillDisk = new THREE.Mesh(fillDiskGeo, fillDiskMat);
    fillDisk.position.set(-sunDir.x * 15, 7.5, -sunDir.z * 15);
    envScene.add(fillDisk);
    disposablesGeo.push(fillDiskGeo);
    disposablesMat.push(fillDiskMat);

    // 3. Soft ground bounce disc for metallic under-reflections.
    const bounceGeo = new THREE.CircleGeometry(18, 20);
    bounceGeo.rotateX(-Math.PI / 2);
    const bounceMat = new THREE.MeshBasicMaterial({
      color: spec.hemiGroundHex,
      side: THREE.DoubleSide,
    });
    const bounceDisc = new THREE.Mesh(bounceGeo, bounceMat);
    bounceDisc.position.set(0, -7, 0);
    envScene.add(bounceDisc);
    disposablesGeo.push(bounceGeo);
    disposablesMat.push(bounceMat);

    const pmrem = new THREE.PMREMGenerator(renderer);
    try {
      const renderTarget = pmrem.fromScene(envScene, 0.04, 0.1, 100);
      const envTexture = renderTarget.texture;
      envTexture.userData = {
        [MANAGED_RESOURCE_KEY]: true,
        [PMREM_TARGET_KEY]: renderTarget,
        preset,
      };
      return envTexture;
    } finally {
      pmrem.dispose();
    }
  } catch {
    return null;
  } finally {
    for (const g of disposablesGeo) g.dispose();
    for (const m of disposablesMat) m.dispose();
  }
}

function disposeManagedSceneTexture(texture: THREE.Texture | null): void {
  if (!texture) return;
  const meta = texture.userData as Record<string, unknown> | undefined;
  if (!meta || meta[MANAGED_RESOURCE_KEY] !== true) return;
  const target = meta[PMREM_TARGET_KEY] as { dispose?: () => void } | undefined;
  if (target && typeof target.dispose === 'function') {
    target.dispose();
  } else {
    texture.dispose();
  }
}

/**
 * Applies a complete cinema atmosphere preset to a Three.js scene and light rig:
 * sky gradient backdrop, exponential aerial fog, 2048x2048 soft directional shadows,
 * hemisphere & ambient bounce lights, and optional PMREM PBR environment map.
 */
export function applyAtmospherePreset(
  scene: THREE.Scene,
  lights: AtmosphereLightRig,
  preset: AtmospherePresetId,
  renderer?: THREE.WebGLRenderer,
): void {
  const spec = ATMOSPHERE_PRESETS[preset];

  if (scene.background instanceof THREE.Texture) {
    disposeManagedSceneTexture(scene.background);
  }
  scene.background = createSkyGradientTexture(preset);
  scene.fog = new THREE.FogExp2(spec.fogHex, spec.fogDensity);

  const { sun, hemi, ambient } = lights;
  sun.color.setHex(spec.sunColorHex);
  sun.intensity = spec.sunIntensity;
  sun.position.set(spec.sunPositionM[0], spec.sunPositionM[1], spec.sunPositionM[2]);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  sun.shadow.camera.left = -SHADOW_FRUSTUM_HALF_EXTENT;
  sun.shadow.camera.right = SHADOW_FRUSTUM_HALF_EXTENT;
  sun.shadow.camera.top = SHADOW_FRUSTUM_HALF_EXTENT;
  sun.shadow.camera.bottom = -SHADOW_FRUSTUM_HALF_EXTENT;
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 280;
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = SHADOW_BIAS;
  sun.shadow.normalBias = SHADOW_NORMAL_BIAS;

  hemi.color.setHex(spec.hemiSkyHex);
  hemi.groundColor.setHex(spec.hemiGroundHex);
  hemi.intensity = spec.hemiIntensity;

  ambient.color.setHex(spec.ambientColorHex);
  ambient.intensity = spec.ambientIntensity;

  if (renderer) {
    renderer.toneMappingExposure = spec.toneMappingExposure;
    const envTexture = createProceduralSkyEnvironment(renderer, preset);
    if (envTexture) {
      disposeManagedSceneTexture(scene.environment);
      scene.environment = envTexture;
    }
  }
}

/**
 * Pure deterministic DEM elevation solver in site coordinates:
 * `x` = Easting (m), `y` = Northing (m), matching TwinViewport3D (`worldX = x`, `worldZ = -y`).
 */
export function computeTerrainElevationMeters(
  x: number,
  y: number,
  style: TerrainBaseStyle,
): number {
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return 0;
  }

  switch (style) {
    case 'sanitation_aerial': {
      // Flat graded treatment-plant pad near origin, transitioning gently into landscaped peripheral berms.
      const radial = Math.hypot(x, y);
      if (radial <= 34) {
        return 0;
      }
      const perimeterBlend = smoothstep(34, 72, radial);
      const gentleBerm =
        1.55 +
        0.75 * Math.sin(x * 0.052 + 0.3) * Math.cos(y * 0.048 - 0.2) +
        0.4 * Math.sin((x + y) * 0.036);
      const drainageSwale =
        -0.55 * Math.exp(-Math.pow((x - 42) / 14, 2) - Math.pow((y + 34) / 18, 2));
      return perimeterBlend * gentleBerm + drainageSwale;
    }

    case 'datacenter_aerial': {
      // Engineered level campus platform inside perimeter road, soft acoustic berms beyond fence line.
      const boxDist = Math.max(Math.abs(x), Math.abs(y));
      if (boxDist <= 38) {
        return 0;
      }
      const outerBlend = smoothstep(38, 76, boxDist);
      const berm =
        1.4 +
        0.55 * Math.cos(x * 0.045) * Math.sin(y * 0.045 + 0.5) +
        0.3 * Math.cos((x - y) * 0.038);
      return outerBlend * berm;
    }

    case 'industrial_site': {
      // Flat compacted industrial yard near origin with subtle peripheral containment ditch and embankment.
      const yardRadius = Math.hypot(x * 0.92, y);
      if (yardRadius <= 36) {
        return 0;
      }
      const ditch = -0.45 * Math.exp(-Math.pow((yardRadius - 42) / 5.5, 2));
      const outerSlope =
        smoothstep(44, 80, yardRadius) *
        (1.65 + 0.6 * Math.sin(x * 0.048) * Math.cos(y * 0.042));
      return ditch + outerSlope;
    }

    case 'mine_relief': {
      // Open-pit mine terraced benches with a continuous spiral haul ramp and outer spoil ridge.
      const dx = x - 6;
      const dy = y + 4;
      const pitRadius = Math.hypot(dx / 1.18, dy / 0.92);
      const pitNorm = clamp01((pitRadius - 11) / 42);

      // Four crisp terraced benches with level treads and sloped batter walls.
      const benchCount = 4;
      const scaled = pitNorm * benchCount;
      const benchIndex = Math.min(benchCount - 1, Math.floor(scaled));
      const benchFrac = scaled - benchIndex;
      const shapedBench = smoothstep(0.2, 0.56, benchFrac);
      const steppedNorm = pitNorm >= 1 ? 1 : (benchIndex + shapedBench) / benchCount;

      // Spiral haul ramp smoothly bridging the terraced benches from pit floor to outer rim.
      const azimuth = Math.atan2(dy, dx);
      const targetRampAngle = -Math.PI + pitNorm * 2.15 * Math.PI;
      const angularDelta = wrapAngleRad(azimuth - targetRampAngle);
      const rampEnvelope =
        Math.exp(-Math.pow(angularDelta / 0.34, 2)) *
        smoothstep(0.05, 0.16, pitNorm) *
        (1 - smoothstep(0.86, 0.98, pitNorm));
      const blendedNorm = lerp(steppedNorm, pitNorm, 0.78 * rampEnvelope);

      const pitElevation = -6.6 + blendedNorm * 11.4;
      const outerFactor = smoothstep(48, 82, pitRadius);
      const outerRidge =
        outerFactor *
        (2.1 * Math.sin(x * 0.042 + 0.65) * Math.cos(y * 0.039 - 0.35) +
          1.25 * Math.cos((x - y) * 0.031));
      const rockMicro = 0.18 * Math.sin(x * 0.15) * Math.cos(y * 0.14);

      return pitElevation + outerRidge + rockMicro;
    }

    case 'urban_forest': {
      // Undulating park hillocks dissected by a gently meandering riparian stream corridor.
      const streamCenterX = 14 * Math.sin(y * 0.038) - 8;
      const distFromStream = Math.abs(x - streamCenterX);
      const streamValley = -1.45 * Math.exp(-Math.pow(distFromStream / 10.5, 2));

      const hillocks =
        1.9 * Math.sin(x * 0.048 + 0.45) * Math.cos(y * 0.044 - 0.52) +
        1.15 * Math.cos(x * 0.034 + y * 0.051 + 1.1) +
        0.48 * Math.sin(x * 0.105 - y * 0.088);

      return hillocks + streamValley;
    }
  }
}

function sampleVertexColorForTerrain(
  style: TerrainBaseStyle,
  siteX: number,
  siteY: number,
  elevationM: number,
  normalY: number,
  target: THREE.Color,
): void {
  const slopeFactor = clamp01((1 - clamp01(normalY)) * 4.5);

  switch (style) {
    case 'sanitation_aerial': {
      const radial = Math.hypot(siteX, siteY);
      if (radial < 34) {
        target.setHex(0x5b626a); // Compacted dark basalt gravel & graded earth clearing
      } else {
        target.setHex(0x2c562c).lerp(new THREE.Color(0x1f4321), clamp01((elevationM + 0.5) / 3));
      }
      break;
    }
    case 'mine_relief': {
      const elevT = clamp01((elevationM + 6.8) / 14);
      const pitFloor = new THREE.Color(0x6b533b);
      const ochreBench = new THREE.Color(0xb28352);
      const lateriteRim = new THREE.Color(0x8f5d3b);
      const rockFace = new THREE.Color(0x624632);
      target.copy(pitFloor).lerp(ochreBench, smoothstep(0, 0.65, elevT));
      target.lerp(lateriteRim, smoothstep(0.6, 1, elevT));
      target.lerp(rockFace, slopeFactor * 0.55);
      break;
    }
    case 'datacenter_aerial': {
      const boxDist = Math.max(Math.abs(siteX), Math.abs(siteY));
      if (boxDist < 36) {
        target.setHex(0x5c646d);
      } else {
        target.setHex(0x2a522b);
      }
      break;
    }
    case 'urban_forest': {
      const streamCenterX = 14 * Math.sin(siteY * 0.038) - 8;
      const distStream = Math.abs(siteX - streamCenterX);
      if (distStream < 5.5) {
        target.setHex(0x2c586b);
      } else {
        const lushLow = new THREE.Color(0x244e27);
        const sunlitHigh = new THREE.Color(0x467434);
        target.copy(lushLow).lerp(sunlitHigh, clamp01((elevationM + 2.5) / 5.5));
      }
      break;
    }
    case 'industrial_site': {
      const radial = Math.hypot(siteX * 0.92, siteY);
      if (radial < 36) {
        target.setHex(0x5c636b);
      } else {
        target.setHex(0x2e542e);
      }
      break;
    }
  }
}

function hashGrid2D(ix: number, iy: number, seed: number): number {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

function valueNoise2D(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const v00 = hashGrid2D(ix, iy, seed);
  const v10 = hashGrid2D(ix + 1, iy, seed);
  const v01 = hashGrid2D(ix, iy + 1, seed);
  const v11 = hashGrid2D(ix + 1, iy + 1, seed);
  return lerp(lerp(v00, v10, sx), lerp(v01, v11, sx), sy);
}

function fbmNoise2D(x: number, y: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = 1;
  for (let o = 0; o < octaves; o += 1) {
    sum += amp * valueNoise2D(x * freq, y * freq, seed + o * 97);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return norm > 0 ? sum / norm : 0.5;
}

interface NaturalGroundPalette {
  readonly shadowRgb: readonly [number, number, number];
  readonly baseRgb: readonly [number, number, number];
  readonly sunlitRgb: readonly [number, number, number];
  readonly soilRgb: readonly [number, number, number];
  readonly seed: number;
  readonly macroScale: number;
  readonly detailScale: number;
  readonly grainAmplitude: number;
  readonly soilThreshold: number;
}

/**
 * Paints realistic multi-octave fBm organic meadow/grass/soil/moss ground noise directly onto
 * the aerial orthophoto canvas — completely eliminating flat solid greens and 2D cartoon circles.
 */
function paintNaturalFbmGroundBase(
  ctx: CanvasRenderingContext2D,
  size: number,
  palette: NaturalGroundPalette,
): void {
  if (typeof ctx.createImageData === 'function' && typeof ctx.putImageData === 'function') {
    const fieldRes = 256;
    const stride = fieldRes + 1;
    const macroField = new Float32Array(stride * stride);
    const detailField = new Float32Array(stride * stride);
    const soilField = new Float32Array(stride * stride);

    for (let gy = 0; gy <= fieldRes; gy += 1) {
      const ny = gy / fieldRes;
      for (let gx = 0; gx <= fieldRes; gx += 1) {
        const nx = gx / fieldRes;
        const idx = gy * stride + gx;
        macroField[idx] = fbmNoise2D(nx * palette.macroScale, ny * palette.macroScale, 4, palette.seed);
        detailField[idx] = fbmNoise2D(
          nx * palette.detailScale + 17.3,
          ny * palette.detailScale - 9.1,
          3,
          palette.seed + 413,
        );
        soilField[idx] = fbmNoise2D(
          nx * (palette.macroScale * 1.45) - 4.7,
          ny * (palette.macroScale * 1.45) + 11.2,
          3,
          palette.seed + 827,
        );
      }
    }

    const imgData = ctx.createImageData(size, size);
    const pixels = imgData.data;
    const scaleToField = fieldRes / size;
    const [shR, shG, shB] = palette.shadowRgb;
    const [baR, baG, baB] = palette.baseRgb;
    const [suR, suG, suB] = palette.sunlitRgb;
    const [soR, soG, soB] = palette.soilRgb;

    for (let py = 0; py < size; py += 1) {
      const fy = py * scaleToField;
      const iy = Math.min(fieldRes - 1, Math.floor(fy));
      const ty = fy - iy;
      const row0 = iy * stride;
      const row1 = (iy + 1) * stride;

      for (let px = 0; px < size; px += 1) {
        const fx = px * scaleToField;
        const ix = Math.min(fieldRes - 1, Math.floor(fx));
        const tx = fx - ix;

        const i00 = row0 + ix;
        const i10 = i00 + 1;
        const i01 = row1 + ix;
        const i11 = i01 + 1;

        const m0 = (macroField[i00] ?? 0.5) + ((macroField[i10] ?? 0.5) - (macroField[i00] ?? 0.5)) * tx;
        const m1 = (macroField[i01] ?? 0.5) + ((macroField[i11] ?? 0.5) - (macroField[i01] ?? 0.5)) * tx;
        const macro = m0 + (m1 - m0) * ty;

        const d0 = (detailField[i00] ?? 0.5) + ((detailField[i10] ?? 0.5) - (detailField[i00] ?? 0.5)) * tx;
        const d1 = (detailField[i01] ?? 0.5) + ((detailField[i11] ?? 0.5) - (detailField[i01] ?? 0.5)) * tx;
        const detail = d0 + (d1 - d0) * ty;

        const s0 = (soilField[i00] ?? 0.5) + ((soilField[i10] ?? 0.5) - (soilField[i00] ?? 0.5)) * tx;
        const s1 = (soilField[i01] ?? 0.5) + ((soilField[i11] ?? 0.5) - (soilField[i01] ?? 0.5)) * tx;
        const soilVal = s0 + (s1 - s0) * ty;

        const tone = clamp01(macro * 0.68 + detail * 0.32);
        let r: number;
        let g: number;
        let b: number;
        if (tone < 0.5) {
          const u = tone * 2;
          r = lerp(shR, baR, u);
          g = lerp(shG, baG, u);
          b = lerp(shB, baB, u);
        } else {
          const u = (tone - 0.5) * 2;
          r = lerp(baR, suR, u);
          g = lerp(baG, suG, u);
          b = lerp(baB, suB, u);
        }

        const soilMix = smoothstep(palette.soilThreshold, palette.soilThreshold + 0.22, soilVal) * 0.52;
        r = lerp(r, soR, soilMix);
        g = lerp(g, soG, soilMix);
        b = lerp(b, soB, soilMix);

        // Crisp high-frequency micro-grain grass/loam speckle
        const micro = (hashGrid2D(px, py, palette.seed + 1301) - 0.5) * palette.grainAmplitude;
        const offset = (py * size + px) * 4;
        pixels[offset] = Math.round(Math.max(0, Math.min(255, r + micro)));
        pixels[offset + 1] = Math.round(Math.max(0, Math.min(255, g + micro * 1.08)));
        pixels[offset + 2] = Math.round(Math.max(0, Math.min(255, b + micro * 0.8)));
        pixels[offset + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
    return;
  }

  // Minimal 2D canvas fallback (e.g. headless stub without ImageData) using fBm rect cells
  const grid = 32;
  const step = size / grid;
  const [shR, shG, shB] = palette.shadowRgb;
  const [suR, suG, suB] = palette.sunlitRgb;
  for (let gy = 0; gy < grid; gy += 1) {
    for (let gx = 0; gx < grid; gx += 1) {
      const t = fbmNoise2D((gx / grid) * palette.macroScale, (gy / grid) * palette.macroScale, 3, palette.seed);
      const r = Math.round(lerp(shR, suR, t));
      const g = Math.round(lerp(shG, suG, t));
      const b = Math.round(lerp(shB, suB, t));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(gx * step, gy * step, Math.ceil(step) + 0.5, Math.ceil(step) + 0.5);
    }
  }
}

/**
 * Paints a natural, grid-free organic orthophoto fallback matching `/assets/aerial-ortho-base.jpg`:
 * dense Atlantic Forest woodland perimeter, organic compacted dark-basalt gravel & warm-earth
 * operational clearing (NEVER a gray checkered pad), curved west asphalt road, and natural SE river.
 */
function paintNaturalAerialSiteClearing(
  ctx: CanvasRenderingContext2D,
  size: number,
  seed: number,
  clearingTintRgb: readonly [number, number, number],
): void {
  const rand = createSeededPrng(seed);

  // 1. Full-canvas lush multi-octave fBm Atlantic Forest perimeter canopy base
  paintNaturalFbmGroundBase(ctx, size, {
    shadowRgb: [26, 56, 28],
    baseRgb: [46, 86, 40],
    sunlitRgb: [78, 122, 54],
    soilRgb: [68, 58, 42],
    seed,
    macroScale: 8.5,
    detailScale: 28,
    grainAmplitude: 20,
    soilThreshold: 0.72,
  });

  // 2. Organic central operational clearing (warm earth fringe + dark compacted crushed basalt gravel)
  const s = size / 1024;
  ctx.save();
  ctx.fillStyle = 'rgba(128, 99, 68, 0.86)';
  ctx.beginPath();
  ctx.moveTo(225 * s, 238 * s);
  ctx.bezierCurveTo(380 * s, 195 * s, 645 * s, 195 * s, 775 * s, 245 * s);
  ctx.bezierCurveTo(815 * s, 395 * s, 770 * s, 605 * s, 675 * s, 735 * s);
  ctx.bezierCurveTo(560 * s, 815 * s, 390 * s, 845 * s, 305 * s, 865 * s);
  ctx.bezierCurveTo(255 * s, 710 * s, 200 * s, 455 * s, 225 * s, 238 * s);
  ctx.fill();

  const [cr, cg, cb] = clearingTintRgb;
  const gravelGrad = ctx.createLinearGradient(250 * s, 240 * s, 720 * s, 760 * s);
  gravelGrad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, 0.92)`);
  gravelGrad.addColorStop(0.55, `rgba(${Math.max(40, cr - 14)}, ${Math.max(45, cg - 12)}, ${Math.max(50, cb - 8)}, 0.94)`);
  gravelGrad.addColorStop(1, `rgba(${Math.min(180, cr + 20)}, ${Math.min(165, cg + 8)}, ${Math.max(45, cb - 18)}, 0.86)`);
  ctx.fillStyle = gravelGrad;
  ctx.beginPath();
  ctx.moveTo(265 * s, 275 * s);
  ctx.bezierCurveTo(420 * s, 235 * s, 630 * s, 235 * s, 735 * s, 285 * s);
  ctx.bezierCurveTo(758 * s, 420 * s, 705 * s, 585 * s, 610 * s, 695 * s);
  ctx.bezierCurveTo(500 * s, 765 * s, 380 * s, 790 * s, 318 * s, 815 * s);
  ctx.bezierCurveTo(278 * s, 665 * s, 240 * s, 460 * s, 265 * s, 275 * s);
  ctx.fill();
  ctx.restore();

  // Organic crushed gravel & earth mottling across clearing (ZERO rectangular tiles or grid joints)
  for (let i = 0; i < 2400; i += 1) {
    const px = (225 + rand() * 545) * s;
    const py = (215 + rand() * 610) * s;
    const w = (1.5 + rand() * 6.5) * s;
    const h = (1.5 + rand() * 5.5) * s;
    const roll = rand();
    ctx.fillStyle =
      roll < 0.38
        ? 'rgba(72, 80, 90, 0.24)'
        : roll < 0.7
          ? 'rgba(138, 112, 80, 0.18)'
          : 'rgba(110, 122, 130, 0.16)';
    ctx.fillRect(px, py, w, h);
  }

  // Subtle curved access tracks inside the compacted clearing
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(130, 108, 82, 0.34)';
  ctx.lineWidth = 18 * s;
  ctx.beginPath();
  ctx.moveTo(315 * s, 825 * s);
  ctx.bezierCurveTo(410 * s, 710 * s, 515 * s, 610 * s, 560 * s, 470 * s);
  ctx.stroke();
  ctx.restore();

  // 3. Natural winding dark-teal/slate river channel in SE corner with riparian banks
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(116, 98, 74, 0.72)';
  ctx.lineWidth = 94 * s;
  ctx.beginPath();
  ctx.moveTo(1040 * s, 545 * s);
  ctx.bezierCurveTo(920 * s, 650 * s, 780 * s, 815 * s, 585 * s, 1040 * s);
  ctx.stroke();

  const riverGrad = ctx.createLinearGradient(600 * s, 1020 * s, 1020 * s, 560 * s);
  riverGrad.addColorStop(0, '#2a4654');
  riverGrad.addColorStop(0.5, '#355868');
  riverGrad.addColorStop(1, '#243f4e');
  ctx.strokeStyle = riverGrad;
  ctx.lineWidth = 62 * s;
  ctx.stroke();
  ctx.restore();

  // 4. Curved west asphalt access road with realistic shoulder & subtle centerline
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(118, 104, 84, 0.62)';
  ctx.lineWidth = 54 * s;
  ctx.beginPath();
  ctx.moveTo(-10 * s, 185 * s);
  ctx.bezierCurveTo(145 * s, 240 * s, 178 * s, 415 * s, 198 * s, 595 * s);
  ctx.bezierCurveTo(215 * s, 735 * s, 295 * s, 860 * s, 286 * s, 1038 * s);
  ctx.stroke();

  ctx.strokeStyle = '#474e57';
  ctx.lineWidth = 36 * s;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(218, 224, 232, 0.34)';
  ctx.lineWidth = 2 * s;
  ctx.setLineDash([16 * s, 18 * s]);
  ctx.stroke();
  ctx.restore();

  // 5. Deep shaded woodland canopy depth along outer borders for seamless horizon fusion
  ctx.fillStyle = 'rgba(20, 42, 22, 0.24)';
  ctx.fillRect(0, 0, size, 88 * s);
  ctx.fillRect(0, size - 78 * s, 480 * s, 78 * s);
  ctx.fillRect(0, 88 * s, 74 * s, size - 166 * s);
  ctx.fillRect(size - 82 * s, 88 * s, 82 * s, 420 * s);
}

function paintSanitationAerial(ctx: CanvasRenderingContext2D, size: number): void {
  paintNaturalAerialSiteClearing(ctx, size, 10501, [82, 92, 102]);
}

function paintMineReliefAerial(
  ctx: CanvasRenderingContext2D,
  size: number,
  sizeM: number,
): void {
  const rand = createSeededPrng(10502);
  const gridRes = 128;
  const cellPx = size / gridRes;

  // 1. Stratified ochre / umber / compacted-earth relief cells synced with DEM elevation
  for (let gy = 0; gy < gridRes; gy += 1) {
    const v = 1 - (gy + 0.5) / gridRes;
    const siteY = (v - 0.5) * sizeM;
    for (let gx = 0; gx < gridRes; gx += 1) {
      const u = (gx + 0.5) / gridRes;
      const siteX = (u - 0.5) * sizeM;

      const elev = computeTerrainElevationMeters(siteX, siteY, 'mine_relief');
      const elevDx = computeTerrainElevationMeters(siteX + 1.5, siteY, 'mine_relief') - elev;
      const elevDy = computeTerrainElevationMeters(siteX, siteY + 1.5, 'mine_relief') - elev;
      const slope = Math.hypot(elevDx, elevDy) / 1.5;

      // Stratified mineral bands based on elevation
      const strataBand = Math.sin(elev * 2.15) * 0.5 + 0.5;
      const elevT = clamp01((elev + 6.8) / 14);
      const grain = (rand() - 0.5) * 14;

      let r = lerp(112, 186, elevT) + strataBand * 16 - slope * 28 + grain;
      let g = lerp(84, 142, elevT) + strataBand * 10 - slope * 26 + grain * 0.85;
      let b = lerp(58, 94, elevT) + strataBand * 5 - slope * 18 + grain * 0.7;

      // Highlight spiral haul-road compacted light-tan gravel tracks
      const dx = siteX - 6;
      const dy = siteY + 4;
      const pitRadius = Math.hypot(dx / 1.18, dy / 0.92);
      const pitNorm = clamp01((pitRadius - 11) / 42);
      const azimuth = Math.atan2(dy, dx);
      const targetRampAngle = -Math.PI + pitNorm * 2.15 * Math.PI;
      const angularDelta = Math.abs(wrapAngleRad(azimuth - targetRampAngle));
      if (angularDelta < 0.24 && pitNorm > 0.06 && pitNorm < 0.95) {
        const trackMix = smoothstep(0.24, 0.06, angularDelta);
        r = lerp(r, 178 + grain * 0.6, trackMix * 0.65);
        g = lerp(g, 152 + grain * 0.5, trackMix * 0.65);
        b = lerp(b, 118 + grain * 0.4, trackMix * 0.65);
      }

      // Subtle bench contour line shading every ~2.4 m
      const contourFrac = Math.abs(((elev + 10) % 2.4) / 2.4 - 0.5);
      if (contourFrac < 0.035) {
        r *= 0.84;
        g *= 0.84;
        b *= 0.84;
      }

      ctx.fillStyle = `rgb(${Math.round(Math.max(25, Math.min(235, r)))},${Math.round(
        Math.max(20, Math.min(220, g)),
      )},${Math.round(Math.max(15, Math.min(195, b)))})`;
      ctx.fillRect(gx * cellPx, gy * cellPx, Math.ceil(cellPx) + 0.5, Math.ceil(cellPx) + 0.5);
    }
  }

  // 2. Fine gravel speckle & compacted rock texture
  for (let i = 0; i < 2400; i += 1) {
    const px = rand() * size;
    const py = rand() * size;
    const rad = 0.8 + rand() * 2.4;
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(232, 210, 178, 0.18)' : 'rgba(64, 44, 28, 0.22)';
    ctx.fillRect(px, py, rad, rad);
  }

  // 3. Outer arid soil-scrub mottling along upper perimeter rim (ZERO cartoon circles)
  for (let i = 0; i < 240; i += 1) {
    const angle = rand() * Math.PI * 2;
    const distPx = size * (0.4 + rand() * 0.09);
    const tx = size * 0.5 + Math.cos(angle) * distPx;
    const ty = size * 0.5 + Math.sin(angle) * distPx;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(84, 96, 62, 0.22)' : 'rgba(116, 102, 74, 0.18)';
    ctx.fillRect(tx, ty, 3 + rand() * 9, 3 + rand() * 8);
  }
}

function paintDatacenterAerial(ctx: CanvasRenderingContext2D, size: number): void {
  paintNaturalAerialSiteClearing(ctx, size, 10503, [86, 94, 104]);
}

function paintUrbanForestAerial(
  ctx: CanvasRenderingContext2D,
  size: number,
  sizeM: number,
): void {
  const rand = createSeededPrng(10504);

  // 1. Photoreal multi-octave fBm natural forest floor, mossy olive meadow & organic humus (ZERO polka-dot circles)
  paintNaturalFbmGroundBase(ctx, size, {
    shadowRgb: [36, 60, 32],
    baseRgb: [58, 90, 44],
    sunlitRgb: [94, 120, 60],
    soilRgb: [90, 74, 52],
    seed: 10504,
    macroScale: 6.5,
    detailScale: 26,
    grainAmplitude: 20,
    soilThreshold: 0.58,
  });

  // Natural leaf-litter & gravel speckle across woodland clearings
  for (let i = 0; i < 1400; i += 1) {
    const px = rand() * size;
    const py = rand() * size;
    const w = 1.5 + rand() * 4.5;
    ctx.fillStyle =
      rand() > 0.55
        ? 'rgba(118, 96, 68, 0.14)'
        : rand() > 0.25
          ? 'rgba(54, 84, 42, 0.14)'
          : 'rgba(138, 152, 88, 0.12)';
    ctx.fillRect(px, py, w, w);
  }

  // 2. Natural rocky/sandy riparian riverbed matching DEM valley centerline (real 3D Water.js reflects above it)
  const streamPoints: Array<[number, number]> = [];
  for (let step = 0; step <= 64; step += 1) {
    const cy = (step / 64) * size;
    const siteY = (0.5 - step / 64) * sizeM;
    const siteX = 14 * Math.sin(siteY * 0.038) - 8;
    const cx = (siteX / sizeM + 0.5) * size;
    streamPoints.push([cx, cy]);
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(126, 114, 92, 0.72)';
  ctx.lineWidth = 52;
  ctx.beginPath();
  streamPoints.forEach(([px, py], idx) => {
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  ctx.strokeStyle = 'rgba(72, 82, 70, 0.78)';
  ctx.lineWidth = 34;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(32, 58, 70, 0.88)';
  ctx.lineWidth = 22;
  ctx.stroke();

  // 3. Winding compacted-earth gravel pedestrian trails
  ctx.strokeStyle = 'rgba(162, 144, 116, 0.72)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(75, 220);
  ctx.bezierCurveTo(320, 260, 440, 480, 740, 460);
  ctx.bezierCurveTo(840, 455, 880, 620, 945, 760);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(220, 945);
  ctx.bezierCurveTo(260, 720, 450, 650, 560, 480);
  ctx.stroke();
}

function paintIndustrialSiteAerial(ctx: CanvasRenderingContext2D, size: number): void {
  const rand = createSeededPrng(10505);
  const s = size / 1024;

  // 1. Natural urban lot & neighboring green yards base (matches /assets/aerial-ortho-urban.jpg)
  paintNaturalFbmGroundBase(ctx, size, {
    shadowRgb: [62, 86, 44],
    baseRgb: [86, 112, 58],
    sunlitRgb: [112, 134, 72],
    soilRgb: [122, 98, 72],
    seed: 10505,
    macroScale: 7.5,
    detailScale: 24,
    grainAmplitude: 16,
    soilThreshold: 0.62,
  });

  // 2. Commercial lot asphalt paving interior (u in [0.21, 0.87], v in [0.12, 0.74], ZERO checkered joints)
  const lotGrad = ctx.createLinearGradient(210 * s, 120 * s, 880 * s, 760 * s);
  lotGrad.addColorStop(0, '#6a6764');
  lotGrad.addColorStop(0.5, '#787572');
  lotGrad.addColorStop(1, '#666360');
  ctx.fillStyle = lotGrad;
  ctx.fillRect(212 * s, 122 * s, 668 * s, 632 * s);

  for (let i = 0; i < 1600; i += 1) {
    const px = (216 + rand() * 660) * s;
    const py = (126 + rand() * 624) * s;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(42, 40, 38, 0.14)' : 'rgba(170, 165, 158, 0.12)';
    ctx.fillRect(px, py, (2 + rand() * 6) * s, (2 + rand() * 5) * s);
  }

  // 3. Concrete sidewalks & driveway apron framing west and south boundaries
  ctx.fillStyle = '#cfc9be';
  ctx.fillRect(136 * s, 0, 76 * s, 818 * s);
  ctx.fillRect(136 * s, 754 * s, 888 * s, 64 * s);
  ctx.fillRect(450 * s, 694 * s, 116 * s, 124 * s);

  // 4. West & South urban asphalt avenues with dashed centerlines
  ctx.fillStyle = '#4a4e54';
  ctx.fillRect(0, 0, 136 * s, size);
  ctx.fillRect(0, 818 * s, size, 152 * s);

  ctx.save();
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.65)';
  ctx.lineWidth = 3 * s;
  ctx.setLineDash([22 * s, 20 * s]);
  ctx.beginPath();
  ctx.moveTo(68 * s, 0);
  ctx.lineTo(68 * s, 885 * s);
  ctx.moveTo(140 * s, 894 * s);
  ctx.lineTo(size, 894 * s);
  ctx.stroke();
  ctx.restore();
}

const FOREST_FRAGMENT_LABEL_RE =
  /(mata|floresta|bosque|dossel|fragmento|viveiro|habitat|reserva|arboriz|reflorest)/i;
const CIRCULAR_STRUCTURE_LABEL_RE =
  /(clarificador|decantador|clarifier|decanter|uasb|reator|digestor|silo|queimador|flare|tanque\s+cilindrico)/i;
const RIPARIAN_RECEPTOR_LABEL_RE =
  /(rio|igarape|corpo\s*receptor|riacho|corrego|stream|river)/i;

function normalizeFootprintText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function isForestFragmentFootprint(el: TerrainSiteElementFootprint): boolean {
  return FOREST_FRAGMENT_LABEL_RE.test(normalizeFootprintText(`${el.label} ${el.id}`));
}

function isCircularFootprint(el: TerrainSiteElementFootprint): boolean {
  const maxDim = Math.max(el.width, el.depth);
  if (maxDim <= 0) return false;
  const nearSquare = Math.abs(el.width - el.depth) <= maxDim * 0.25;
  return nearSquare && CIRCULAR_STRUCTURE_LABEL_RE.test(normalizeFootprintText(`${el.label} ${el.id}`));
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, w * 0.45, h * 0.45));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.bezierCurveTo(x + w, y, x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.bezierCurveTo(x + w, y + h, x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.bezierCurveTo(x, y + h, x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.bezierCurveTo(x, y, x, y, x + r, y);
}

function fillSoftRadialDisc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  innerColor: string,
  outerColor: string,
): void {
  const safeOuter = Math.max(2, outerR);
  const safeInner = Math.max(0, Math.min(innerR, safeOuter - 1));
  if (typeof ctx.createRadialGradient === 'function') {
    const grad = ctx.createRadialGradient(cx, cy, safeInner, cx, cy, safeOuter);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(1, outerColor);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = innerColor;
  }
  ctx.beginPath();
  ctx.arc(cx, cy, safeOuter, 0, Math.PI * 2);
  ctx.fill();
}

interface OrthoSourceCropRect {
  readonly sx: number;
  readonly sy: number;
  readonly sw: number;
  readonly sh: number;
}

interface BiomeOperationalZone {
  readonly centerU: number;
  readonly centerVTop: number;
  readonly spanU: number;
  readonly spanV: number;
  readonly baseCropFrac: number;
}

const BIOME_OPERATIONAL_ZONES: Readonly<Record<TerrainBaseStyle, BiomeOperationalZone>> =
  Object.freeze({
    sanitation_aerial: Object.freeze({
      centerU: 0.5,
      centerVTop: 0.5,
      spanU: 0.56,
      spanV: 0.56,
      baseCropFrac: 0.94,
    }),
    datacenter_aerial: Object.freeze({
      centerU: 0.5,
      centerVTop: 0.5,
      spanU: 0.56,
      spanV: 0.56,
      baseCropFrac: 0.94,
    }),
    industrial_site: Object.freeze({
      centerU: 0.535,
      centerVTop: 0.43,
      spanU: 0.65,
      spanV: 0.6,
      baseCropFrac: 0.92,
    }),
    mine_relief: Object.freeze({
      centerU: 0.525,
      centerVTop: 0.52,
      spanU: 0.72,
      spanV: 0.7,
      baseCropFrac: 0.92,
    }),
    urban_forest: Object.freeze({
      centerU: 0.51,
      centerVTop: 0.51,
      spanU: 0.54,
      spanV: 0.52,
      baseCropFrac: 0.94,
    }),
  });

/**
 * Computes an aspect-preserving source crop rect on the real biome orthophoto JPEG so the photo's
 * usable operational zone (urban paved lot, sanitation clearing, open-pit mine, or forest clearing)
 * aligns directly under the bounding box of active `siteElements`.
 */
function computeOrthoSourceCropRect(
  style: TerrainBaseStyle,
  sizeM: number,
  siteElements: readonly TerrainSiteElementFootprint[] | undefined,
  imgW: number,
  imgH: number,
): OrthoSourceCropRect {
  const zone = BIOME_OPERATIONAL_ZONES[style];
  const primaryAssets: TerrainSiteElementFootprint[] = [];
  const fallbackAssets: TerrainSiteElementFootprint[] = [];

  if (siteElements && siteElements.length > 0) {
    for (const el of siteElements) {
      if (
        !Number.isFinite(el.x) ||
        !Number.isFinite(el.y) ||
        !Number.isFinite(el.width) ||
        !Number.isFinite(el.depth)
      ) {
        continue;
      }
      // Exclude full-site background subsurface strata (>= 60m) and plumes from framing bounds
      if (el.family === 'soil_stratum' && (el.width >= 60 || el.depth >= 60)) {
        continue;
      }
      if (el.family === 'contaminant_plume') {
        continue;
      }
      fallbackAssets.push(el);
      // Keep distant external neighbor receptors from dragging the main lot/pit center off-target
      if (el.family !== 'sensitive_receptor') {
        primaryAssets.push(el);
      }
    }
  }

  const framingSet = primaryAssets.length > 0 ? primaryAssets : fallbackAssets;
  if (framingSet.length === 0) {
    const cropFrac = zone.baseCropFrac;
    const cropX = clamp01(Math.min(1 - cropFrac, Math.max(0, zone.centerU - 0.5 * cropFrac)));
    const cropY = clamp01(Math.min(1 - cropFrac, Math.max(0, zone.centerVTop - 0.5 * cropFrac)));
    return {
      sx: cropX * imgW,
      sy: cropY * imgH,
      sw: cropFrac * imgW,
      sh: cropFrac * imgH,
    };
  }

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const el of framingSet) {
    const hw = Math.max(1.5, el.width * 0.5);
    const hd = Math.max(1.5, el.depth * 0.5);
    if (el.x - hw < minX) minX = el.x - hw;
    if (el.x + hw > maxX) maxX = el.x + hw;
    if (el.y - hd < minY) minY = el.y - hd;
    if (el.y + hd > maxY) maxY = el.y + hd;
  }

  const assetCxU = clamp01(((minX + maxX) * 0.5 + sizeM * 0.5) / sizeM);
  const assetCyV = clamp01((sizeM * 0.5 - (minY + maxY) * 0.5) / sizeM);
  const assetSpanU = Math.max(0.08, (maxX - minX) / sizeM);
  const assetSpanV = Math.max(0.08, (maxY - minY) / sizeM);

  // If assets occupy a wider span than the zone at base crop, zoom cleanly so they remain inside the zone
  const spanRatio = Math.max(assetSpanU / (zone.spanU * 0.88), assetSpanV / (zone.spanV * 0.88));
  const cropFrac = Math.max(0.76, Math.min(0.96, spanRatio > 1 ? zone.baseCropFrac / spanRatio : zone.baseCropFrac));

  const maxOffset = Math.max(0, 1 - cropFrac);
  const cropX = Math.max(0, Math.min(maxOffset, zone.centerU - assetCxU * cropFrac));
  const cropY = Math.max(0, Math.min(maxOffset, zone.centerVTop - assetCyV * cropFrac));

  return {
    sx: cropX * imgW,
    sy: cropY * imgH,
    sw: cropFrac * imgW,
    sh: cropFrac * imgH,
  };
}

/**
 * Composites photorealistic, biome-matched asset footprints (contact AO shadows, compacted pads,
 * internal access tracks, natural riparian water beds, well collars, and excavation benches)
 * directly onto the 1024x1024 orthophoto canvas at exact 1:1 world-to-pixel coordinates.
 */
function compositeAssetFootprintsOnOrthoCanvas(
  ctx: CanvasRenderingContext2D,
  size: number,
  sizeM: number,
  style: TerrainBaseStyle,
  siteElements: readonly TerrainSiteElementFootprint[] | undefined,
  isOverRealPhoto: boolean,
): void {
  if (!siteElements || siteElements.length === 0) {
    return;
  }

  const pxPerM = size / sizeM;
  const worldToCanvasX = (x: number): number => ((x + sizeM * 0.5) / sizeM) * size;
  const worldToCanvasY = (y: number): number => ((sizeM * 0.5 - y) / sizeM) * size;
  const alphaScale = isOverRealPhoto ? 0.92 : 1.0;

  // Separate footprints into clean deterministic draw passes (roads -> strata -> water -> receptors -> civil/forest -> wells)
  const civilNodes: Array<{ readonly px: number; readonly py: number; readonly el: TerrainSiteElementFootprint }> = [];
  const forestNodes: TerrainSiteElementFootprint[] = [];
  const waterNodes: TerrainSiteElementFootprint[] = [];
  const strataNodes: TerrainSiteElementFootprint[] = [];
  const receptorNodes: TerrainSiteElementFootprint[] = [];
  const wellSensorNodes: TerrainSiteElementFootprint[] = [];

  for (const el of siteElements) {
    if (
      !Number.isFinite(el.x) ||
      !Number.isFinite(el.y) ||
      !Number.isFinite(el.width) ||
      !Number.isFinite(el.depth)
    ) {
      continue;
    }
    if (el.family === 'contaminant_plume') {
      continue;
    }
    if (el.family === 'soil_stratum') {
      if (el.width < 60 && el.depth < 60) {
        strataNodes.push(el);
      }
      continue;
    }
    if (el.family === 'water_body') {
      waterNodes.push(el);
      continue;
    }
    if (el.family === 'monitoring_well' || el.family === 'iot_sensor') {
      wellSensorNodes.push(el);
      continue;
    }
    if (el.family === 'sensitive_receptor') {
      receptorNodes.push(el);
      continue;
    }
    if (el.family === 'engineered_structure' || el.family === 'emission_source') {
      if (isForestFragmentFootprint(el)) {
        forestNodes.push(el);
      } else {
        civilNodes.push({
          px: worldToCanvasX(el.x),
          py: worldToCanvasY(el.y),
          el,
        });
      }
    }
  }

  // Pass 1: Subtle internal site access lanes linking civil structures & biome entry road
  if (civilNodes.length >= 1) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const laneWidthPx = Math.max(
      10,
      (style === 'urban_forest' ? 2.4 : style === 'mine_relief' ? 4.8 : 3.8) * pxPerM,
    );
    const roadFill =
      style === 'mine_relief'
        ? `rgba(154, 110, 74, ${(0.42 * alphaScale).toFixed(2)})`
        : style === 'urban_forest'
          ? `rgba(138, 118, 88, ${(0.46 * alphaScale).toFixed(2)})`
          : `rgba(54, 60, 68, ${(0.4 * alphaScale).toFixed(2)})`;
    const shoulderFill =
      style === 'mine_relief'
        ? `rgba(110, 72, 44, ${(0.24 * alphaScale).toFixed(2)})`
        : `rgba(28, 34, 40, ${(0.2 * alphaScale).toFixed(2)})`;

    // Connect civil nodes with a clean greedy minimum-spanning-tree so paths never look messy
    const edges: Array<readonly [number, number, number, number]> = [];
    if (civilNodes.length >= 2) {
      const visited = new Set<number>([0]);
      while (visited.size < civilNodes.length) {
        let bestDist = Number.POSITIVE_INFINITY;
        let bestFrom = 0;
        let bestTo = 0;
        for (const fromIdx of visited) {
          const a = civilNodes[fromIdx]!;
          for (let toIdx = 0; toIdx < civilNodes.length; toIdx += 1) {
            if (visited.has(toIdx)) continue;
            const b = civilNodes[toIdx]!;
            const dist = Math.hypot(a.px - b.px, a.py - b.py);
            if (dist < bestDist) {
              bestDist = dist;
              bestFrom = fromIdx;
              bestTo = toIdx;
            }
          }
        }
        visited.add(bestTo);
        const a = civilNodes[bestFrom]!;
        const b = civilNodes[bestTo]!;
        edges.push([a.px, a.py, b.px, b.py]);
      }
    }

    // Connect site to the biome's natural road entrance
    if (style === 'industrial_site') {
      let southMost = civilNodes[0]!;
      for (const n of civilNodes) {
        if (n.py > southMost.py) southMost = n;
      }
      edges.push([southMost.px, southMost.py, size * 0.5, size * 0.78]);
    } else if (style === 'sanitation_aerial' || style === 'datacenter_aerial') {
      let westMost = civilNodes[0]!;
      for (const n of civilNodes) {
        if (n.px < westMost.px) westMost = n;
      }
      edges.push([westMost.px, westMost.py, size * 0.21, Math.min(size * 0.78, Math.max(size * 0.24, westMost.py))]);
    }

    ctx.strokeStyle = shoulderFill;
    ctx.lineWidth = laneWidthPx + 4;
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of edges) {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    ctx.stroke();

    ctx.strokeStyle = roadFill;
    ctx.lineWidth = laneWidthPx;
    ctx.stroke();
    ctx.restore();
  }

  // Pass 2: Compact excavated soil_stratum benches (e.g. Bancada de Lavra / Área de Lavra Degradada)
  for (const el of strataNodes) {
    const px = worldToCanvasX(el.x);
    const py = worldToCanvasY(el.y);
    const pw = Math.max(12, el.width * pxPerM);
    const ph = Math.max(12, el.depth * pxPerM);
    const rx = px - pw * 0.5;
    const ry = py - ph * 0.5;

    ctx.save();
    // Excavated outer slope shadow
    drawRoundedRectPath(ctx, rx - 3 * pxPerM, ry - 3 * pxPerM, pw + 6 * pxPerM, ph + 6 * pxPerM, 14);
    ctx.fillStyle = `rgba(96, 52, 28, ${(0.34 * alphaScale).toFixed(2)})`;
    ctx.fill();

    // Terraced ochre/laterite bench top
    drawRoundedRectPath(ctx, rx, ry, pw, ph, 10);
    ctx.fillStyle = `rgba(176, 112, 68, ${(0.32 * alphaScale).toFixed(2)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(92, 48, 24, ${(0.42 * alphaScale).toFixed(2)})`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  // Pass 3: Water bodies (Lagoa de Polimento, Corredor Hídrico (0,0), Bacia de Contenção, Bacia de Decantação)
  for (const el of waterNodes) {
    const px = worldToCanvasX(el.x);
    const py = worldToCanvasY(el.y);
    const pw = Math.max(14, el.width * pxPerM);
    const ph = Math.max(14, el.depth * pxPerM);
    const isElongatedStream =
      ph > pw * 2.0 ||
      pw > ph * 2.0 ||
      /(corredor|corrego|rio|riacho|stream|river)/i.test(normalizeFootprintText(`${el.label} ${el.id}`));
    const rx = px - pw * 0.5;
    const ry = py - ph * 0.5;
    const bankPad = (isElongatedStream ? 4.4 : 3.2) * pxPerM;
    const wetPad = (isElongatedStream ? 1.8 : 1.4) * pxPerM;
    const cornerR = isElongatedStream ? Math.min(pw, ph) * 0.48 : Math.min(pw, ph) * 0.24;

    ctx.save();
    // Outer vegetated/earthen moist riparian berm
    drawRoundedRectPath(ctx, rx - bankPad, ry - bankPad, pw + bankPad * 2, ph + bankPad * 2, cornerR + bankPad * 0.5);
    ctx.fillStyle =
      style === 'mine_relief'
        ? `rgba(104, 76, 54, ${(0.56 * alphaScale).toFixed(2)})`
        : `rgba(38, 64, 36, ${(0.54 * alphaScale).toFixed(2)})`;
    ctx.fill();

    // Wet dark shoreline cobble / damp margin
    drawRoundedRectPath(ctx, rx - wetPad, ry - wetPad, pw + wetPad * 2, ph + wetPad * 2, cornerR + wetPad * 0.4);
    ctx.fillStyle = `rgba(44, 54, 52, ${(0.7 * alphaScale).toFixed(2)})`;
    ctx.fill();

    // Deep mineral blue-teal aquatic bed aligned 1:1 beneath 3D Water.js reflection surface
    const bedGrad = ctx.createLinearGradient(rx, ry, rx + pw, ry + ph);
    bedGrad.addColorStop(0, `rgba(16, 62, 78, ${(0.9 * alphaScale).toFixed(2)})`);
    bedGrad.addColorStop(0.5, `rgba(24, 86, 104, ${(0.88 * alphaScale).toFixed(2)})`);
    bedGrad.addColorStop(1, `rgba(12, 48, 64, ${(0.92 * alphaScale).toFixed(2)})`);
    drawRoundedRectPath(ctx, rx, ry, pw, ph, cornerR);
    ctx.fillStyle = bedGrad;
    ctx.fill();
    ctx.restore();
  }

  // Pass 4: Forest fragments (rich dark organic woodland soil & dappled canopy under-shadow — ZERO concrete!)
  for (const el of forestNodes) {
    const px = worldToCanvasX(el.x);
    const py = worldToCanvasY(el.y);
    const pw = Math.max(16, el.width * pxPerM);
    const ph = Math.max(16, el.depth * pxPerM);
    const shadowR = Math.max(pw, ph) * 0.62 + 2.5 * pxPerM;

    ctx.save();
    fillSoftRadialDisc(
      ctx,
      px,
      py,
      shadowR * 0.25,
      shadowR,
      `rgba(16, 36, 18, ${(0.52 * alphaScale).toFixed(2)})`,
      'rgba(16, 36, 18, 0)',
    );
    fillSoftRadialDisc(
      ctx,
      px,
      py,
      shadowR * 0.12,
      shadowR * 0.72,
      `rgba(42, 34, 24, ${(0.34 * alphaScale).toFixed(2)})`,
      'rgba(42, 34, 24, 0)',
    );
    ctx.restore();
  }

  // Pass 5: Sensitive receptors (schools, residences, communities, or riparian receiving streams)
  for (const el of receptorNodes) {
    const px = worldToCanvasX(el.x);
    const py = worldToCanvasY(el.y);
    const pw = Math.max(12, el.width * pxPerM);
    const ph = Math.max(12, el.depth * pxPerM);
    const isRiparian = RIPARIAN_RECEPTOR_LABEL_RE.test(normalizeFootprintText(`${el.label} ${el.id}`));

    ctx.save();
    if (isRiparian) {
      const rOuter = Math.max(pw, ph) * 0.78 + 3 * pxPerM;
      fillSoftRadialDisc(
        ctx,
        px,
        py,
        rOuter * 0.2,
        rOuter,
        `rgba(22, 74, 88, ${(0.62 * alphaScale).toFixed(2)})`,
        'rgba(32, 62, 46, 0)',
      );
    } else {
      const yardPad = 2.8 * pxPerM;
      const rx = px - pw * 0.5;
      const ry = py - ph * 0.5;
      // Soft bordering yard / landscaped perimeter apron
      drawRoundedRectPath(ctx, rx - yardPad, ry - yardPad, pw + yardPad * 2, ph + yardPad * 2, 10);
      ctx.fillStyle = `rgba(74, 86, 68, ${(0.34 * alphaScale).toFixed(2)})`;
      ctx.fill();
      // Soft contact AO shadow directly under receptor structure
      const aoPad = 1.6 * pxPerM;
      drawRoundedRectPath(ctx, rx - aoPad, ry - aoPad, pw + aoPad * 2, ph + aoPad * 2, 7);
      ctx.fillStyle = `rgba(12, 18, 22, ${(0.38 * alphaScale).toFixed(2)})`;
      ctx.fill();
    }
    ctx.restore();
  }

  // Pass 6: Civil & industrial structures — feathered contact AO shadow + biome-matched compacted pad (ZERO checkered grid!)
  for (const { px, py, el } of civilNodes) {
    const pw = Math.max(10, el.width * pxPerM);
    const ph = Math.max(10, el.depth * pxPerM);
    const padMargin = 1.3 * pxPerM; // width + 2.6m total
    const aoOuter = 2.4 * pxPerM;
    const padFill =
      style === 'mine_relief'
        ? `rgba(116, 94, 74, ${(0.48 * alphaScale).toFixed(2)})`
        : style === 'industrial_site'
          ? `rgba(72, 76, 82, ${(0.44 * alphaScale).toFixed(2)})`
          : `rgba(78, 86, 94, ${(0.52 * alphaScale).toFixed(2)})`;
    const padCurb =
      style === 'mine_relief'
        ? `rgba(76, 54, 38, ${(0.32 * alphaScale).toFixed(2)})`
        : `rgba(34, 40, 48, ${(0.3 * alphaScale).toFixed(2)})`;

    ctx.save();
    if (isCircularFootprint(el)) {
      const rBase = Math.max(pw, ph) * 0.5;
      // Feathered circular contact AO shadow
      fillSoftRadialDisc(
        ctx,
        px,
        py,
        rBase * 0.85,
        rBase + aoOuter,
        `rgba(10, 16, 20, ${(0.46 * alphaScale).toFixed(2)})`,
        'rgba(10, 16, 20, 0)',
      );
      // Compacted circular concrete/gravel apron
      ctx.beginPath();
      ctx.arc(px, py, rBase + padMargin, 0, Math.PI * 2);
      ctx.fillStyle = padFill;
      ctx.fill();
      ctx.strokeStyle = padCurb;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Tight contact shadow rim right under cylinder wall
      fillSoftRadialDisc(
        ctx,
        px,
        py,
        rBase * 0.6,
        rBase + 0.6 * pxPerM,
        `rgba(8, 14, 18, ${(0.34 * alphaScale).toFixed(2)})`,
        'rgba(8, 14, 18, 0)',
      );
    } else {
      const rx = px - pw * 0.5;
      const ry = py - ph * 0.5;
      // Two-layer feathered contact AO shadow (soft photographic falloff)
      drawRoundedRectPath(
        ctx,
        rx - aoOuter,
        ry - aoOuter,
        pw + aoOuter * 2,
        ph + aoOuter * 2,
        10,
      );
      ctx.fillStyle = `rgba(10, 16, 20, ${(0.22 * alphaScale).toFixed(2)})`;
      ctx.fill();

      drawRoundedRectPath(
        ctx,
        rx - padMargin,
        ry - padMargin,
        pw + padMargin * 2,
        ph + padMargin * 2,
        6,
      );
      ctx.fillStyle = padFill;
      ctx.fill();
      ctx.strokeStyle = padCurb;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Tight under-building occlusion core
      drawRoundedRectPath(ctx, rx - 0.5 * pxPerM, ry - 0.5 * pxPerM, pw + pxPerM, ph + pxPerM, 4);
      ctx.fillStyle = `rgba(10, 16, 20, ${(0.34 * alphaScale).toFixed(2)})`;
      ctx.fill();
    }
    ctx.restore();
  }

  // Pass 7: Monitoring wells & IoT telemetry stations — crisp circular gravel/concrete collar + contact AO
  for (const el of wellSensorNodes) {
    const px = worldToCanvasX(el.x);
    const py = worldToCanvasY(el.y);
    const collarR = Math.max(4.5, 1.7 * pxPerM);

    ctx.save();
    fillSoftRadialDisc(
      ctx,
      px,
      py,
      collarR * 0.5,
      collarR * 1.9,
      `rgba(10, 16, 20, ${(0.42 * alphaScale).toFixed(2)})`,
      'rgba(10, 16, 20, 0)',
    );
    ctx.beginPath();
    ctx.arc(px, py, collarR, 0, Math.PI * 2);
    ctx.fillStyle =
      style === 'mine_relief'
        ? `rgba(148, 126, 102, ${(0.64 * alphaScale).toFixed(2)})`
        : `rgba(116, 122, 128, ${(0.62 * alphaScale).toFixed(2)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(42, 48, 56, ${(0.48 * alphaScale).toFixed(2)})`;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }
}

function styleSupportsRealAerialPhoto(_style: TerrainBaseStyle): boolean {
  return true;
}

function configureAerialOrthoTexture(texture: THREE.Texture, anisotropy: number): void {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = Math.max(1, Math.min(16, Math.floor(anisotropy)));
  texture.needsUpdate = true;
}

const BIOME_AERIAL_IMAGE_CACHE = new Map<string, HTMLImageElement>();

function paintProceduralBiomeFallback(
  ctx: CanvasRenderingContext2D,
  style: TerrainBaseStyle,
  size: number,
  sizeM: number,
): void {
  switch (style) {
    case 'sanitation_aerial':
      paintSanitationAerial(ctx, size);
      break;
    case 'mine_relief':
      paintMineReliefAerial(ctx, size, sizeM);
      break;
    case 'datacenter_aerial':
      paintDatacenterAerial(ctx, size);
      break;
    case 'urban_forest':
      paintUrbanForestAerial(ctx, size, sizeM);
      break;
    case 'industrial_site':
      paintIndustrialSiteAerial(ctx, size);
      break;
  }
}

interface ProceduralAerialSurface {
  readonly texture: THREE.CanvasTexture;
  readonly ctx: CanvasRenderingContext2D;
  readonly usedCachedPhoto: boolean;
}

function createCompositedAerialSurface(
  style: TerrainBaseStyle,
  sizeM: number,
  anisotropy: number,
  siteElements: readonly TerrainSiteElementFootprint[] | undefined,
  cachedPhotoImg: HTMLImageElement | null,
): ProceduralAerialSurface | null {
  const doc = getGlobalDocument();
  if (!doc || typeof doc.createElement !== 'function') {
    return null;
  }

  const canvas = doc.createElement('canvas');
  canvas.width = AERIAL_TEXTURE_PX;
  canvas.height = AERIAL_TEXTURE_PX;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }

  let usedCachedPhoto = false;
  if (
    cachedPhotoImg !== null &&
    cachedPhotoImg.complete &&
    cachedPhotoImg.naturalWidth > 0 &&
    cachedPhotoImg.naturalHeight > 0 &&
    typeof ctx.drawImage === 'function'
  ) {
    const crop = computeOrthoSourceCropRect(
      style,
      sizeM,
      siteElements,
      cachedPhotoImg.naturalWidth,
      cachedPhotoImg.naturalHeight,
    );
    ctx.drawImage(
      cachedPhotoImg,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      0,
      0,
      AERIAL_TEXTURE_PX,
      AERIAL_TEXTURE_PX,
    );
    compositeAssetFootprintsOnOrthoCanvas(ctx, AERIAL_TEXTURE_PX, sizeM, style, siteElements, true);
    usedCachedPhoto = true;
  } else {
    paintProceduralBiomeFallback(ctx, style, AERIAL_TEXTURE_PX, sizeM);
    compositeAssetFootprintsOnOrthoCanvas(ctx, AERIAL_TEXTURE_PX, sizeM, style, siteElements, false);
  }

  const texture = new THREE.CanvasTexture(canvas);
  configureAerialOrthoTexture(texture, anisotropy);
  return { texture, ctx, usedCachedPhoto };
}

/**
 * Builds a contoured 3D contextual terrain & aerial orthophoto base aligned 1:1 to TwinViewport3D
 * coordinates (`X = East`, `Y = Elevation`, `Z = -North`) and active `siteElements` footprints.
 *
 * - In browser WebGL: immediately paints a biome-matched 1024x1024 `CanvasTexture` (reusing a cached
 *   biome nadir JPEG synchronously when available, or painting a grid-free procedural fallback and
 *   upgrading in-place when the biome `Image` finishes loading) with photorealistic asset footprint
 *   compositing (AO shadows, compacted pads, riparian water beds, well collars, and access lanes).
 * - In headless Node environments (no DOM): falls back seamlessly to elevation-shaded vertex-colored
 *   PBR `MeshStandardMaterial` with `receiveShadow = true`, `roughness = 0.86`, `metalness = 0.04`.
 */
export function buildContextualTerrainAndAerialBase(
  options: ContextualTerrainBaseOptions,
): THREE.Group {
  const style = options.style;
  const rawSize = options.sizeM ?? DEFAULT_TERRAIN_SIZE_M;
  const sizeM = Number.isFinite(rawSize) ? Math.max(40, Math.min(2000, rawSize)) : DEFAULT_TERRAIN_SIZE_M;
  const resolvedAnisotropy = Math.max(
    1,
    Math.min(16, Math.floor(Number.isFinite(options.maxAnisotropy ?? 16) ? (options.maxAnisotropy ?? 16) : 16)),
  );
  const siteElements = options.siteElements;

  const geometry = new THREE.PlaneGeometry(sizeM, sizeM, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS);
  geometry.rotateX(-Math.PI / 2);

  const posAttr = geometry.getAttribute('position');
  for (let i = 0; i < posAttr.count; i += 1) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    // TwinViewport3D coordinate mapping: siteX = worldX, siteY = -worldZ.
    const elevationM = computeTerrainElevationMeters(vx, -vz, style);
    posAttr.setY(i, elevationM);
  }
  posAttr.needsUpdate = true;
  geometry.computeVertexNormals();

  const normAttr = geometry.getAttribute('normal');
  const vertexColors = new Float32Array(posAttr.count * 3);
  const sampleColor = new THREE.Color();
  for (let i = 0; i < posAttr.count; i += 1) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const ny = normAttr.getY(i);
    sampleVertexColorForTerrain(style, vx, -vz, vy, ny, sampleColor);
    vertexColors[i * 3] = sampleColor.r;
    vertexColors[i * 3 + 1] = sampleColor.g;
    vertexColors[i * 3 + 2] = sampleColor.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(vertexColors, 3));

  const doc = getGlobalDocument();
  const hasBrowserImage = typeof (globalThis as { Image?: unknown }).Image === 'function';
  const biomeOrthoUrl = resolveAerialOrthoUrlForStyle(style);
  const wantRealOrtho =
    doc !== null &&
    hasBrowserImage &&
    (options.useRealAerialPhoto ?? styleSupportsRealAerialPhoto(style));

  let aerialMap: THREE.Texture | null = null;
  let canvasSurface: ProceduralAerialSurface | null = null;
  let hasCustomAerial = false;
  let hasProceduralAerial = false;
  let hasRealAerialPhoto = false;

  const customUrl = options.customAerialDataUrl?.trim();
  if (customUrl && isAllowedAerialUrl(customUrl) && doc !== null) {
    try {
      const loader = new THREE.TextureLoader();
      const loadedTex = loader.load(customUrl);
      configureAerialOrthoTexture(loadedTex, resolvedAnisotropy);
      aerialMap = loadedTex;
      hasCustomAerial = true;
    } catch {
      aerialMap = null;
    }
  }

  if (!aerialMap) {
    const cachedImg = wantRealOrtho ? (BIOME_AERIAL_IMAGE_CACHE.get(biomeOrthoUrl) ?? null) : null;
    canvasSurface = createCompositedAerialSurface(
      style,
      sizeM,
      resolvedAnisotropy,
      siteElements,
      cachedImg,
    );
    if (canvasSurface !== null) {
      aerialMap = canvasSurface.texture;
      hasProceduralAerial = !canvasSurface.usedCachedPhoto;
      hasRealAerialPhoto = canvasSurface.usedCachedPhoto;
    }
  }

  // Attach DataTexture micro-relief bumpMap & roughnessMap (never creates extra HTMLCanvas elements)
  const terrainDetailPbr = createArchitecturalPbrTextureSet(
    style === 'mine_relief' ? 'weathered_concrete' : 'meadow_grass_soil',
    {
      size: 128,
      repeatX: 16,
      repeatY: 16,
      preferCanvas: false,
    },
  );
  terrainDetailPbr.map.dispose();

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: aerialMap,
    bumpMap: terrainDetailPbr.bumpMap,
    bumpScale: hasRealAerialPhoto ? 0.045 : 0.1,
    roughnessMap: terrainDetailPbr.roughnessMap,
    vertexColors: aerialMap === null,
    roughness: 0.86,
    metalness: 0.04,
  });

  const terrainMesh = new THREE.Mesh(geometry, material);
  terrainMesh.name = 'cinema-terrain-mesh';
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = style === 'mine_relief';
  terrainMesh.userData = {
    style,
    sizeM,
    biomeOrthoUrl,
    hasProceduralAerial,
    hasCustomAerial,
    hasRealAerialPhoto,
  };

  const group = new THREE.Group();
  group.name = 'cinema-contextual-terrain-base';
  group.userData = {
    style,
    sizeM,
    biomeOrthoUrl,
    hasProceduralAerial,
    hasCustomAerial,
    hasRealAerialPhoto,
    __terrainDisposed: false,
  };
  group.add(terrainMesh);

  // Asynchronously load the biome nadir JPEG and composite active asset footprints directly onto the same CanvasTexture
  if (!hasCustomAerial && !hasRealAerialPhoto && wantRealOrtho && canvasSurface !== null) {
    try {
      const ImageCtor = (globalThis as { Image?: new () => HTMLImageElement }).Image;
      if (typeof ImageCtor === 'function') {
        const img = new ImageCtor();
        img.crossOrigin = 'anonymous';
        const targetCtx = canvasSurface.ctx;
        const targetTex = canvasSurface.texture;

        const cancelPendingLoad = (): void => {
          img.onload = null;
          img.onerror = null;
        };
        group.userData['__cancelAerialLoad'] = cancelPendingLoad;

        img.onload = () => {
          img.onload = null;
          img.onerror = null;
          if (group.userData['__terrainDisposed'] === true) {
            return;
          }
          if (img.naturalWidth <= 0 || img.naturalHeight <= 0 || typeof targetCtx.drawImage !== 'function') {
            return;
          }
          BIOME_AERIAL_IMAGE_CACHE.set(biomeOrthoUrl, img);
          const crop = computeOrthoSourceCropRect(
            style,
            sizeM,
            siteElements,
            img.naturalWidth,
            img.naturalHeight,
          );
          targetCtx.drawImage(
            img,
            crop.sx,
            crop.sy,
            crop.sw,
            crop.sh,
            0,
            0,
            AERIAL_TEXTURE_PX,
            AERIAL_TEXTURE_PX,
          );
          compositeAssetFootprintsOnOrthoCanvas(
            targetCtx,
            AERIAL_TEXTURE_PX,
            sizeM,
            style,
            siteElements,
            true,
          );
          targetTex.needsUpdate = true;
          material.bumpScale = 0.045;
          material.vertexColors = false;
          material.needsUpdate = true;
          terrainMesh.userData['hasRealAerialPhoto'] = true;
          group.userData['hasRealAerialPhoto'] = true;
        };

        img.onerror = () => {
          img.onload = null;
          img.onerror = null;
        };

        img.src = biomeOrthoUrl;
      }
    } catch {
      // Keep biome procedural fallback cleanly on loader error.
    }
  }

  return group;
}

function disposeMaterialAndTextures(material: THREE.Material): void {
  const matRecord = material as unknown as Record<string, unknown>;
  const textureSlots = [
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

  for (const slot of textureSlots) {
    const candidate = matRecord[slot];
    if (candidate instanceof THREE.Texture) {
      candidate.dispose();
    }
  }
  material.dispose();
}

/**
 * Cleanly cancels any pending aerial image decode, disposes all geometries, materials, and textures
 * owned by a terrain base group, and removes all children from the group.
 */
export function disposeTerrainBaseGroup(group: THREE.Group): void {
  group.userData['__terrainDisposed'] = true;
  const cancelLoad = group.userData['__cancelAerialLoad'];
  if (typeof cancelLoad === 'function') {
    (cancelLoad as () => void)();
    delete group.userData['__cancelAerialLoad'];
  }
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        for (const mat of obj.material) {
          disposeMaterialAndTextures(mat);
        }
      } else if (obj.material) {
        disposeMaterialAndTextures(obj.material);
      }
    }
  });
  group.clear();
}
