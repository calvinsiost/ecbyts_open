// AGPL-3.0-only — Clean-room photoreal physical sky, bloom post-processing, planar-reflective water, instanced organic forest & procedural PBR textures (AT-105B).

import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { Water } from 'three/examples/jsm/objects/Water.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { AtmospherePresetId } from './cinemaAtmosphereTerrain.ts';

// ---------------------------------------------------------------------------
// 1. Quality Profiles & Post-Processing Constants
// ---------------------------------------------------------------------------

export type CinemaQualityTier = 'light' | 'cinema' | 'ultra';

export interface CinemaQualityProfile {
  readonly tier: CinemaQualityTier;
  readonly instancedTreeCount: number;
  readonly maxDpr: number;
  readonly enableBloom: boolean;
  readonly shadowMapSize: number;
  readonly waterReflectionSize: number;
}

export const CINEMA_QUALITY_PROFILES: Readonly<Record<CinemaQualityTier, CinemaQualityProfile>> =
  Object.freeze({
    light: Object.freeze({
      tier: 'light',
      instancedTreeCount: 220,
      maxDpr: 1,
      enableBloom: false,
      shadowMapSize: 1024,
      waterReflectionSize: 256,
    }),
    cinema: Object.freeze({
      tier: 'cinema',
      instancedTreeCount: 550,
      maxDpr: 1.5,
      enableBloom: true,
      shadowMapSize: 2048,
      waterReflectionSize: 512,
    }),
    ultra: Object.freeze({
      tier: 'ultra',
      instancedTreeCount: 850,
      maxDpr: 2,
      enableBloom: true,
      shadowMapSize: 2048,
      waterReflectionSize: 1024,
    }),
  });

export const CINEMA_BLOOM_CONFIG = Object.freeze({
  threshold: 1.05,
  strength: 0.16,
  radius: 0.35,
});

// ---------------------------------------------------------------------------
// 2. Deterministic Math, Noise & Pure Browser/Node Helpers
// ---------------------------------------------------------------------------

function clamp(value: number, minVal: number, maxVal: number): number {
  if (!Number.isFinite(value)) return minVal;
  return Math.min(maxVal, Math.max(minVal, value));
}

function createSeededPrng(seed: number): () => number {
  let state = (seed >>> 0) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2i(ix: number, iy: number, seed: number): number {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

/**
 * Tileable periodic 2D value noise on period `(periodX, periodY)` so procedural textures
 * wrap cleanly across edges with zero seams.
 */
function periodicValueNoise2D(
  x: number,
  y: number,
  periodX: number,
  periodY: number,
  seed: number,
): number {
  const px = Math.max(1, Math.floor(periodX));
  const py = Math.max(1, Math.floor(periodY));
  const fx = Math.floor(x);
  const fy = Math.floor(y);
  const tx = x - fx;
  const ty = y - fy;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);

  const x0 = ((fx % px) + px) % px;
  const x1 = (x0 + 1) % px;
  const y0 = ((fy % py) + py) % py;
  const y1 = (y0 + 1) % py;

  const v00 = hash2i(x0, y0, seed);
  const v10 = hash2i(x1, y0, seed);
  const v01 = hash2i(x0, y1, seed);
  const v11 = hash2i(x1, y1, seed);

  const nx0 = v00 + (v10 - v00) * sx;
  const nx1 = v01 + (v11 - v01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function periodicFbm2D(
  u: number,
  v: number,
  baseFreq: number,
  octaves: number,
  seed: number,
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let o = 0; o < octaves; o += 1) {
    sum += amp * periodicValueNoise2D(u * freq, v * freq, freq, freq, seed + o * 101);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return norm > 0 ? sum / norm : 0.5;
}

function setShaderUniform(
  uniforms: Record<string, THREE.IUniform<unknown>>,
  key: string,
  value: unknown,
): void {
  const entry = uniforms[key];
  if (entry !== undefined) {
    entry.value = value;
  }
}

function hasActiveWebGlContext(renderer: THREE.WebGLRenderer | null | undefined): boolean {
  if (!renderer || typeof renderer.getContext !== 'function') {
    return false;
  }
  try {
    return renderer.getContext() !== null;
  } catch {
    return false;
  }
}

function getSafeGlobalDocument(): Document | null {
  const g = globalThis as { document?: Document };
  return g.document ?? null;
}

// ---------------------------------------------------------------------------
// 3. Physical Atmospheric Sky (Preetham Rayleigh/Mie Model + Sun Position)
// ---------------------------------------------------------------------------

export interface PhysicalSkyPresetSpec {
  readonly preset: AtmospherePresetId;
  readonly turbidity: number;
  readonly rayleigh: number;
  readonly mieCoefficient: number;
  readonly mieDirectionalG: number;
  readonly defaultElevationDeg: number;
  readonly defaultAzimuthDeg: number;
  readonly sunColorHex: number;
}

export const PHYSICAL_SKY_PRESETS: Readonly<Record<AtmospherePresetId, PhysicalSkyPresetSpec>> =
  Object.freeze({
    golden_hour: Object.freeze({
      preset: 'golden_hour',
      turbidity: 9.2,
      rayleigh: 2.85,
      mieCoefficient: 0.0065,
      mieDirectionalG: 0.86,
      defaultElevationDeg: 7.5,
      defaultAzimuthDeg: 218,
      sunColorHex: 0xffc67c,
    }),
    aerial: Object.freeze({
      preset: 'aerial',
      turbidity: 2.8,
      rayleigh: 1.55,
      mieCoefficient: 0.0032,
      mieDirectionalG: 0.78,
      defaultElevationDeg: 38,
      defaultAzimuthDeg: 142,
      sunColorHex: 0xfff5e4,
    }),
    cartographic: Object.freeze({
      preset: 'cartographic',
      turbidity: 1.8,
      rayleigh: 0.75,
      mieCoefficient: 0.0025,
      mieDirectionalG: 0.72,
      defaultElevationDeg: 58,
      defaultAzimuthDeg: 135,
      sunColorHex: 0xffffff,
    }),
    flat: Object.freeze({
      preset: 'flat',
      turbidity: 1.2,
      rayleigh: 0.45,
      mieCoefficient: 0.0018,
      mieDirectionalG: 0.65,
      defaultElevationDeg: 64,
      defaultAzimuthDeg: 130,
      sunColorHex: 0xfcfdff,
    }),
  });

export interface PhysicalAtmosphereSkyHandle {
  readonly sky: Sky;
  readonly sunDirection: THREE.Vector3;
  readonly getState: () => {
    readonly preset: AtmospherePresetId;
    readonly elevationDeg: number;
    readonly azimuthDeg: number;
    readonly sunColorHex: number;
  };
  readonly updateSun: (elevationDeg: number, azimuthDeg: number) => THREE.Vector3;
  readonly applyPreset: (
    nextPreset: AtmospherePresetId,
    solarElevationDeg?: number,
    solarAzimuthDeg?: number,
  ) => THREE.Vector3;
  readonly dispose: () => void;
}

/**
 * Converts solar elevation (degrees above horizon) and compass azimuth (degrees) into a
 * normalized Three.js Y-up direction vector (`+X = East`, `-Z = North`).
 */
export function computeSunVectorFromAngles(
  elevationDeg: number,
  azimuthDeg: number,
  distance = 1,
): THREE.Vector3 {
  const safeElev = clamp(elevationDeg, 1.5, 88);
  const safeAz = Number.isFinite(azimuthDeg) ? azimuthDeg : 180;
  const phi = THREE.MathUtils.degToRad(90 - safeElev);
  const theta = THREE.MathUtils.degToRad(safeAz);
  return new THREE.Vector3().setFromSphericalCoords(distance, phi, theta);
}

/**
 * Creates a physical Preetham atmospheric `Sky` dome configured for Golden Hour (warm low sun
 * at 6°–10° elevation with glowing Mie horizon haze), Aerial Daylight, Cartographic, or Flat.
 */
export function createPhysicalAtmosphereSky(
  preset: AtmospherePresetId,
  solarElevationDeg?: number,
  solarAzimuthDeg?: number,
): PhysicalAtmosphereSkyHandle {
  const sky = new Sky();
  sky.name = 'photoreal-physical-sky';
  sky.scale.setScalar(1800);
  sky.frustumCulled = false;

  const sunDirection = new THREE.Vector3(0, 1, 0);
  let activePreset: AtmospherePresetId = preset;
  let activeElevDeg = PHYSICAL_SKY_PRESETS[preset].defaultElevationDeg;
  let activeAzDeg = PHYSICAL_SKY_PRESETS[preset].defaultAzimuthDeg;

  function applySunAngles(elevDeg: number, azDeg: number): THREE.Vector3 {
    activeElevDeg = clamp(elevDeg, 1.5, 88);
    activeAzDeg = Number.isFinite(azDeg) ? azDeg : activeAzDeg;
    const vec = computeSunVectorFromAngles(activeElevDeg, activeAzDeg, 1);
    sunDirection.copy(vec);

    const uniforms = sky.material.uniforms as Record<string, THREE.IUniform<unknown>>;
    const existingSun = uniforms['sunPosition']?.value;
    if (existingSun instanceof THREE.Vector3) {
      existingSun.copy(sunDirection);
    } else {
      setShaderUniform(uniforms, 'sunPosition', sunDirection.clone());
    }
    sky.userData = {
      kind: 'physical_atmosphere_sky',
      preset: activePreset,
      elevationDeg: activeElevDeg,
      azimuthDeg: activeAzDeg,
    };
    return sunDirection.clone();
  }

  function applyPreset(
    nextPreset: AtmospherePresetId,
    elevOverrideDeg?: number,
    azOverrideDeg?: number,
  ): THREE.Vector3 {
    activePreset = nextPreset;
    const spec = PHYSICAL_SKY_PRESETS[nextPreset];
    const uniforms = sky.material.uniforms as Record<string, THREE.IUniform<unknown>>;
    setShaderUniform(uniforms, 'turbidity', spec.turbidity);
    setShaderUniform(uniforms, 'rayleigh', spec.rayleigh);
    setShaderUniform(uniforms, 'mieCoefficient', spec.mieCoefficient);
    setShaderUniform(uniforms, 'mieDirectionalG', spec.mieDirectionalG);

    const resolvedElev =
      elevOverrideDeg !== undefined && Number.isFinite(elevOverrideDeg)
        ? elevOverrideDeg
        : spec.defaultElevationDeg;
    const resolvedAz =
      azOverrideDeg !== undefined && Number.isFinite(azOverrideDeg)
        ? azOverrideDeg
        : spec.defaultAzimuthDeg;
    return applySunAngles(resolvedElev, resolvedAz);
  }

  applyPreset(preset, solarElevationDeg, solarAzimuthDeg);

  return {
    sky,
    sunDirection,
    getState() {
      return {
        preset: activePreset,
        elevationDeg: activeElevDeg,
        azimuthDeg: activeAzDeg,
        sunColorHex: PHYSICAL_SKY_PRESETS[activePreset].sunColorHex,
      };
    },
    updateSun: applySunAngles,
    applyPreset,
    dispose() {
      sky.geometry.dispose();
      sky.material.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// 4. Safe Cinema Post-Processing Composer (RenderPass + UnrealBloomPass + OutputPass)
// ---------------------------------------------------------------------------

export interface SafeCinemaComposerHandle {
  readonly usesPostProcessing: boolean;
  readonly bloomEnabled: boolean;
  readonly composer: EffectComposer | null;
  readonly bloomPass: UnrealBloomPass | null;
  readonly render: (deltaSec?: number) => void;
  readonly setSize: (width: number, height: number) => void;
  readonly setPixelRatio: (pixelRatio: number) => void;
  readonly setBloomEnabled: (enabled: boolean) => void;
  readonly dispose: () => void;
}

/**
 * Builds an `EffectComposer` with `RenderPass`, subtle `UnrealBloomPass` (threshold 0.82,
 * strength 0.38, radius 0.55), and `OutputPass`. Fails soft cleanly to direct
 * `renderer.render(scene, camera)` in headless/stub or bloom-disabled modes without throwing.
 */
export function createSafeCinemaComposer(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  width: number,
  height: number,
  enableBloom: boolean,
): SafeCinemaComposerHandle {
  const safeW = Math.max(64, Math.floor(Number.isFinite(width) ? width : 640));
  const safeH = Math.max(64, Math.floor(Number.isFinite(height) ? height : 480));

  let composer: EffectComposer | null = null;
  let renderPass: RenderPass | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  let outputPass: OutputPass | null = null;
  let bloomActive = enableBloom === true;
  let postProcessingReady = false;

  const canInitComposer =
    hasActiveWebGlContext(renderer) &&
    typeof renderer.getPixelRatio === 'function' &&
    typeof renderer.getSize === 'function';

  if (canInitComposer) {
    try {
      let nextComposer: EffectComposer;
      const isWebGL2 = Boolean(renderer.capabilities?.isWebGL2);
      if (isWebGL2) {
        try {
          const msaaTarget = new THREE.WebGLRenderTarget(safeW, safeH, {
            type: THREE.HalfFloatType,
            samples: 4,
          });
          nextComposer = new EffectComposer(renderer, msaaTarget);
        } catch {
          nextComposer = new EffectComposer(renderer);
        }
      } else {
        nextComposer = new EffectComposer(renderer);
      }
      nextComposer.setPixelRatio(renderer.getPixelRatio());
      nextComposer.setSize(safeW, safeH);

      const nextRenderPass = new RenderPass(scene, camera);
      const nextBloomPass = new UnrealBloomPass(
        new THREE.Vector2(safeW, safeH),
        CINEMA_BLOOM_CONFIG.strength,
        CINEMA_BLOOM_CONFIG.radius,
        CINEMA_BLOOM_CONFIG.threshold,
      );
      nextBloomPass.enabled = bloomActive;
      const nextOutputPass = new OutputPass();

      nextComposer.addPass(nextRenderPass);
      nextComposer.addPass(nextBloomPass);
      nextComposer.addPass(nextOutputPass);

      composer = nextComposer;
      renderPass = nextRenderPass;
      bloomPass = nextBloomPass;
      outputPass = nextOutputPass;
      postProcessingReady = true;
    } catch {
      composer = null;
      renderPass = null;
      bloomPass = null;
      outputPass = null;
      postProcessingReady = false;
    }
  }

  function renderDirect(): void {
    if (renderer && typeof renderer.render === 'function') {
      renderer.render(scene, camera);
    }
  }

  return {
    get usesPostProcessing(): boolean {
      return postProcessingReady && bloomActive && composer !== null;
    },
    get bloomEnabled(): boolean {
      return bloomActive;
    },
    get composer(): EffectComposer | null {
      return composer;
    },
    get bloomPass(): UnrealBloomPass | null {
      return bloomPass;
    },
    render(deltaSec?: number) {
      if (postProcessingReady && bloomActive && composer !== null) {
        try {
          composer.render(deltaSec);
          return;
        } catch {
          postProcessingReady = false;
        }
      }
      renderDirect();
    },
    setSize(nextWidth: number, nextHeight: number) {
      const w = Math.max(64, Math.floor(Number.isFinite(nextWidth) ? nextWidth : safeW));
      const h = Math.max(64, Math.floor(Number.isFinite(nextHeight) ? nextHeight : safeH));
      if (composer !== null) {
        try {
          composer.setSize(w, h);
        } catch {
          postProcessingReady = false;
        }
      }
    },
    setPixelRatio(pixelRatio: number) {
      const dpr = clamp(pixelRatio, 0.5, 2.5);
      if (composer !== null) {
        try {
          composer.setPixelRatio(dpr);
        } catch {
          postProcessingReady = false;
        }
      }
    },
    setBloomEnabled(enabled: boolean) {
      bloomActive = enabled === true;
      if (bloomPass !== null) {
        bloomPass.enabled = bloomActive;
      }
    },
    dispose() {
      postProcessingReady = false;
      if (bloomPass !== null) {
        bloomPass.dispose();
        bloomPass = null;
      }
      if (outputPass !== null && typeof outputPass.dispose === 'function') {
        outputPass.dispose();
        outputPass = null;
      }
      if (renderPass !== null && typeof renderPass.dispose === 'function') {
        renderPass.dispose();
        renderPass = null;
      }
      if (composer !== null) {
        composer.dispose();
        composer = null;
      }
    },
  };
}

// ---------------------------------------------------------------------------
// 5. Seamless Procedural Water Normal Map & Real Planar-Reflective Lake
// ---------------------------------------------------------------------------

interface WaterWaveComponent {
  readonly kx: number;
  readonly ky: number;
  readonly amp: number;
  readonly phase: number;
}

const WATER_WAVE_COMPONENTS: readonly WaterWaveComponent[] = Object.freeze([
  { kx: 1, ky: 2, amp: 0.28, phase: 0.4 },
  { kx: -2, ky: 1, amp: 0.24, phase: 1.9 },
  { kx: 3, ky: -1, amp: 0.17, phase: 3.1 },
  { kx: -1, ky: 4, amp: 0.14, phase: 0.8 },
  { kx: 4, ky: 3, amp: 0.11, phase: 2.5 },
  { kx: -5, ky: 2, amp: 0.085, phase: 4.2 },
  { kx: 3, ky: 6, amp: 0.068, phase: 1.3 },
  { kx: -6, ky: -4, amp: 0.056, phase: 5.1 },
  { kx: 8, ky: -3, amp: 0.044, phase: 2.8 },
  { kx: -7, ky: 7, amp: 0.036, phase: 0.6 },
  { kx: 11, ky: 5, amp: 0.028, phase: 3.9 },
  { kx: -10, ky: -9, amp: 0.022, phase: 1.7 },
  { kx: 14, ky: -8, amp: 0.017, phase: 4.7 },
  { kx: -15, ky: 11, amp: 0.014, phase: 2.2 },
]);

/**
 * Generates a mathematically seamless tileable tangent-space normal map (`THREE.DataTexture`,
 * RGBA) using integer-frequency multi-octave ripple waves. Works in both browser and Node
 * without external PNG requests.
 */
export function createProceduralWaterNormalTexture(size = 256): THREE.DataTexture {
  const safeSize = Math.max(32, Math.min(512, Math.floor(Number.isFinite(size) ? size : 256)));
  const data = new Uint8Array(safeSize * safeSize * 4);
  const twoPi = Math.PI * 2;
  const slopeGain = 0.095;

  for (let py = 0; py < safeSize; py += 1) {
    const v = py / safeSize;
    for (let px = 0; px < safeSize; px += 1) {
      const u = px / safeSize;
      let dHdu = 0;
      let dHdv = 0;

      for (const wave of WATER_WAVE_COMPONENTS) {
        const arg = twoPi * (wave.kx * u + wave.ky * v) + wave.phase;
        const cosArg = Math.cos(arg);
        dHdu += wave.amp * wave.kx * cosArg;
        dHdv += wave.amp * wave.ky * cosArg;
      }

      const rawNx = -dHdu * slopeGain;
      const rawNy = -dHdv * slopeGain;
      const rawNz = 1.0;
      const invLen = 1 / Math.hypot(rawNx, rawNy, rawNz);

      const nx = rawNx * invLen;
      const ny = rawNy * invLen;
      const nz = rawNz * invLen;

      const offset = (py * safeSize + px) * 4;
      data[offset] = Math.round(clamp(nx * 0.5 + 0.5, 0, 1) * 255);
      data[offset + 1] = Math.round(clamp(ny * 0.5 + 0.5, 0, 1) * 255);
      data[offset + 2] = Math.round(clamp(nz * 0.5 + 0.5, 0, 1) * 255);
      data[offset + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(
    data,
    safeSize,
    safeSize,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  );
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export interface ReflectiveLakeOptions {
  readonly renderer?: THREE.WebGLRenderer | null;
  readonly textureSize?: number;
  readonly sunColorHex?: number;
  readonly distortionScale?: number;
  readonly waveScale?: number;
  readonly alpha?: number;
  readonly roughness?: number;
  readonly metalness?: number;
  readonly envMapIntensity?: number;
  readonly clearcoat?: number;
  readonly clearcoatRoughness?: number;
  readonly normalScale?: number;
  readonly normalTextureSize?: number;
  readonly forceFallback?: boolean;
  readonly elementId?: string;
}

export interface PhotorealReflectiveLakeHandle {
  readonly mesh: THREE.Mesh;
  readonly usesPlanarReflection: boolean;
  readonly waterNormals: THREE.DataTexture;
  readonly updateTime: (elapsedSec: number) => void;
  readonly setSunLighting: (sunDirection: THREE.Vector3, sunColorHex?: number) => void;
  readonly dispose: () => void;
}

/**
 * Builds a real `Water.js` planar-reflective shimmering lake surface reflecting the physical sky,
 * golden sun, and surrounding trees with animated waves. Falls back cleanly to a high-specular
 * `MeshPhysicalMaterial` (`clearcoat: 1.0`, `roughness: 0.05`) if WebGL render targets are
 * unavailable in headless tests.
 */
export function createPhotorealReflectiveLake(
  width: number,
  depth: number,
  sunDirection: THREE.Vector3,
  waterColorHex = 0x11495c,
  options?: ReflectiveLakeOptions,
): PhotorealReflectiveLakeHandle {
  const safeW = clamp(width, 2, 420);
  const safeD = clamp(depth, 2, 420);
  const normSun =
    sunDirection.lengthSq() > 1e-6
      ? sunDirection.clone().normalize()
      : new THREE.Vector3(0.6, 0.35, 0.7).normalize();
  const sunColorHex = options?.sunColorHex ?? 0xffdfa8;
  const alpha = clamp(options?.alpha ?? 0.94, 0.35, 1.0);
  const reflectionSize = Math.max(
    128,
    Math.min(1024, Math.floor(options?.textureSize ?? 512)),
  );
  const distortionScale = clamp(options?.distortionScale ?? 2.6, 0.3, 12.0);
  const waveScale = clamp(options?.waveScale ?? 2.4, 0.4, 10.0);
  const waterNormals = createProceduralWaterNormalTexture(options?.normalTextureSize ?? 256);

  const shouldTryPlanar =
    options?.forceFallback !== true &&
    (options?.renderer === undefined || hasActiveWebGlContext(options.renderer));

  if (shouldTryPlanar) {
    try {
      // Water.js reflects around its local +Z normal; rotating the mesh -PI/2 around X points +Z to +Y.
      const waterGeo = new THREE.PlaneGeometry(safeW, safeD, 1, 1);
      const water = new Water(waterGeo, {
        textureWidth: reflectionSize,
        textureHeight: reflectionSize,
        waterNormals,
        sunDirection: normSun,
        sunColor: sunColorHex,
        waterColor: waterColorHex,
        distortionScale,
        alpha,
        fog: true,
      });
      water.rotation.x = -Math.PI / 2;
      water.name = options?.elementId
        ? `photoreal-reflective-water:${options.elementId}`
        : 'photoreal-reflective-water';
      water.receiveShadow = true;
      water.castShadow = false;
      water.userData = {
        kind: 'photoreal_reflective_lake',
        usesPlanarReflection: true,
        ...(options?.elementId !== undefined ? { elementId: options.elementId } : {}),
      };

      const uniforms = water.material.uniforms as Record<string, THREE.IUniform<unknown>>;
      setShaderUniform(uniforms, 'size', waveScale);
      if (alpha < 0.999) {
        water.material.transparent = true;
      }
      if (typeof water.material.fragmentShader === 'string') {
        water.material.fragmentShader = water.material.fragmentShader
          .replace('float rf0 = 0.3;', 'float rf0 = 0.08;')
          .replace(
            'float reflectance = rf0 + ( 1.0 - rf0 ) * pow( ( 1.0 - theta ), 5.0 );',
            'float reflectance = min( 0.38, rf0 + ( 1.0 - rf0 ) * pow( ( 1.0 - theta ), 4.0 ) * 0.42 );',
          )
          .replace(
            'vec3 scatter = max( 0.0, dot( surfaceNormal, eyeDirection ) ) * waterColor;',
            'vec3 scatter = ( 0.62 + 0.38 * max( 0.0, dot( surfaceNormal, eyeDirection ) ) ) * waterColor * 1.45;',
          )
          .replace(
            'vec3 albedo = mix( ( sunColor * diffuseLight * 0.3 + scatter ) * getShadowMask(), ( vec3( 0.1 ) + reflectionSample * 0.9 + reflectionSample * specularLight ), reflectance);',
            'vec3 dampedReflection = mix( waterColor * 1.15, clamp( reflectionSample, 0.0, 0.58 ), 0.42 );\nvec3 albedo = mix( ( sunColor * diffuseLight * 0.07 + scatter ) * getShadowMask(), ( dampedReflection + specularLight * 0.28 ), reflectance);',
          );
        water.material.needsUpdate = true;
      }

      return {
        mesh: water,
        usesPlanarReflection: true,
        waterNormals,
        updateTime(elapsedSec: number) {
          const safeTime = Number.isFinite(elapsedSec) ? elapsedSec : 0;
          setShaderUniform(uniforms, 'time', safeTime * 0.42);
        },
        setSunLighting(nextDir: THREE.Vector3, nextSunColorHex?: number) {
          if (nextDir.lengthSq() > 1e-6) {
            const targetVec = uniforms['sunDirection']?.value;
            if (targetVec instanceof THREE.Vector3) {
              targetVec.copy(nextDir).normalize();
            } else {
              setShaderUniform(uniforms, 'sunDirection', nextDir.clone().normalize());
            }
          }
          if (nextSunColorHex !== undefined) {
            const targetColor = uniforms['sunColor']?.value;
            if (targetColor instanceof THREE.Color) {
              targetColor.setHex(nextSunColorHex);
            } else {
              setShaderUniform(uniforms, 'sunColor', new THREE.Color(nextSunColorHex));
            }
          }
        },
        dispose() {
          water.onBeforeRender = () => {};
          const mirrorTex = uniforms['mirrorSampler']?.value;
          if (mirrorTex instanceof THREE.Texture) {
            mirrorTex.dispose();
          }
          waterNormals.dispose();
          water.geometry.dispose();
          water.material.dispose();
        },
      };
    } catch {
      // Fall through cleanly to high-specular MeshPhysicalMaterial fallback.
    }
  }

  // Fallback high-specular physical water material (works cleanly in headless Node & stub WebGL)
  waterNormals.repeat.set(Math.max(2, safeW / 12), Math.max(2, safeD / 12));
  const fallbackGeo = new THREE.PlaneGeometry(safeW, safeD, 1, 1);
  fallbackGeo.rotateX(-Math.PI / 2);
  const normalStrength = options?.normalScale ?? 0.42;
  const fallbackMat = new THREE.MeshPhysicalMaterial({
    color: waterColorHex,
    clearcoat: options?.clearcoat ?? 1.0,
    clearcoatRoughness: options?.clearcoatRoughness ?? 0.04,
    roughness: options?.roughness ?? 0.05,
    metalness: options?.metalness ?? 0.16,
    envMapIntensity: options?.envMapIntensity ?? 0.52,
    reflectivity: 0.72,
    normalMap: waterNormals,
    normalScale: new THREE.Vector2(normalStrength, normalStrength),
    transparent: true,
    opacity: alpha,
  });

  const fallbackMesh = new THREE.Mesh(fallbackGeo, fallbackMat);
  fallbackMesh.name = options?.elementId
    ? `photoreal-reflective-water-fallback:${options.elementId}`
    : 'photoreal-reflective-water-fallback';
  fallbackMesh.receiveShadow = true;
  fallbackMesh.castShadow = false;
  fallbackMesh.userData = {
    kind: 'photoreal_reflective_lake',
    usesPlanarReflection: false,
    ...(options?.elementId !== undefined ? { elementId: options.elementId } : {}),
  };

  return {
    mesh: fallbackMesh,
    usesPlanarReflection: false,
    waterNormals,
    updateTime(elapsedSec: number) {
      const safeTime = Number.isFinite(elapsedSec) ? elapsedSec : 0;
      waterNormals.offset.set((safeTime * 0.018) % 1, (safeTime * 0.011) % 1);
    },
    setSunLighting(_nextDir: THREE.Vector3, _nextSunColorHex?: number) {
      // MeshPhysicalMaterial reacts automatically to scene DirectionalLight & environment.
    },
    dispose() {
      waterNormals.dispose();
      fallbackGeo.dispose();
      fallbackMat.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// 6. High-Detail Procedural PBR Texture Set (CanvasTexture + DataTexture Fallback)
// ---------------------------------------------------------------------------

export type ArchitecturalPbrKind =
  | 'corrugated_metal'
  | 'gable_roof_metal'
  | 'weathered_concrete'
  | 'asphalt_road'
  | 'welded_tank_steel'
  | 'meadow_grass_soil'
  | 'bark_wood'
  | 'leaf_foliage';

export interface ArchitecturalPbrTextureOptions {
  readonly size?: number;
  readonly repeatX?: number;
  readonly repeatY?: number;
  readonly preferCanvas?: boolean;
}

export interface ArchitecturalPbrTextureSet {
  readonly kind: ArchitecturalPbrKind;
  readonly map: THREE.Texture;
  readonly bumpMap: THREE.Texture;
  readonly roughnessMap: THREE.Texture;
  readonly bumpScale: number;
  readonly dispose: () => void;
}

interface CachedPbrBuffers {
  readonly size: number;
  readonly albedo: Uint8Array;
  readonly bump: Uint8Array;
  readonly roughness: Uint8Array;
  readonly bumpScale: number;
}

const PBR_BUFFER_CACHE = new Map<string, CachedPbrBuffers>();

function synthesizePbrBuffers(kind: ArchitecturalPbrKind, size: number): CachedPbrBuffers {
  const cacheKey = `${kind}:${size}`;
  const cached = PBR_BUFFER_CACHE.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  const count = size * size * 4;
  const albedo = new Uint8Array(count);
  const bump = new Uint8Array(count);
  const roughness = new Uint8Array(count);
  let bumpScale = 0.08;

  const twoPi = Math.PI * 2;

  for (let py = 0; py < size; py += 1) {
    const v = py / size;
    for (let px = 0; px < size; px += 1) {
      const u = px / size;
      const idx = (py * size + px) * 4;

      let r = 180;
      let g = 185;
      let b = 190;
      let hVal = 0.5;
      let roughVal = 0.65;

      switch (kind) {
        case 'corrugated_metal': {
          // Architectural insulated steel cladding panels with crisp vertical ribs, fine brushed grain & subtle seams
          const ribWave = Math.sin(u * twoPi * 24);
          const trapRib = clamp(ribWave * 1.55, -1, 1) * 0.5 + 0.5;
          const panelSeam = Math.abs(((v * 2) % 1) - 0.5) > 0.492 ? -0.18 : 0;
          const brushed = (periodicValueNoise2D(u * 6, v * 48, 6, 48, 2117) - 0.5) * 8;
          const weather = (periodicFbm2D(u, v, 8, 3, 2101) - 0.5) * 14;
          const baseTone = 212 + (trapRib - 0.5) * 26 + panelSeam * 42 + weather + brushed;
          r = baseTone * 0.985;
          g = baseTone * 1.0;
          b = baseTone * 1.025;
          hVal = clamp(0.2 + trapRib * 0.72 + panelSeam * 0.18, 0, 1);
          roughVal = clamp(0.32 + (1 - trapRib) * 0.18 + (weather / 14) * 0.06, 0.22, 0.64);
          bumpScale = 0.12;
          break;
        }
        case 'gable_roof_metal': {
          // Architectural standing-seam zinc/slate metal roof sheets with clean micro-brushed pans
          const seamPos = (u * 14) % 1;
          const isStandingSeam = seamPos < 0.075 || seamPos > 0.925;
          const fineNoise = (periodicFbm2D(u, v, 10, 3, 2207) - 0.5) * 16;
          const brush = (hash2i(px, py, 2221) - 0.5) * 7;
          const shade = isStandingSeam ? 76 : 108;
          r = shade * 0.96 + fineNoise + brush;
          g = shade * 1.01 + fineNoise + brush;
          b = shade * 1.09 + fineNoise + brush;
          hVal = isStandingSeam ? 0.94 : 0.26 + (fineNoise / 16) * 0.08;
          roughVal = isStandingSeam ? 0.32 : 0.44 + (fineNoise / 16) * 0.06;
          bumpScale = 0.14;
          break;
        }
        case 'weathered_concrete': {
          // Crisp poured architectural concrete with fine mineral micro-grain, subtle formwork seams & tie-rod dimples
          const fbm = periodicFbm2D(u, v, 6, 4, 2309);
          const fineFbm = periodicFbm2D(u, v, 20, 3, 2333);
          const grain = (hash2i(px, py, 2311) - 0.5) * 14;
          const jointX = Math.min((u * 2) % 1, 1 - ((u * 2) % 1));
          const jointY = Math.min((v * 2) % 1, 1 - ((v * 2) % 1));
          const isJoint = jointX < 0.008 || jointY < 0.008;
          // Subtle architectural formwork tie-hole dimples at quarter centers
          const tieDx = ((u * 2) % 1) - 0.5;
          const tieDy = ((v * 2) % 1) - 0.5;
          const isTieDimple = Math.hypot(tieDx, tieDy) < 0.022;
          const seamShade = isJoint ? -18 : isTieDimple ? -22 : 0;
          const base = 166 + (fbm - 0.5) * 26 + (fineFbm - 0.5) * 14 + grain + seamShade;
          r = base * 1.01;
          g = base * 1.0;
          b = base * 0.975;
          hVal = isJoint ? 0.22 : isTieDimple ? 0.16 : clamp(0.5 + (fineFbm - 0.5) * 0.36 + grain * 0.009, 0, 1);
          roughVal = isJoint ? 0.94 : clamp(0.8 + (fbm - 0.5) * 0.14, 0.7, 0.96);
          bumpScale = 0.085;
          break;
        }
        case 'asphalt_road': {
          // Mineral aggregate asphalt with subtle wheel-track polish
          const macro = periodicFbm2D(u, v, 8, 3, 2403);
          const pebble = (hash2i(px, py, 2417) - 0.5) * 32;
          const base = 58 + (macro - 0.5) * 18 + pebble;
          r = base * 0.98;
          g = base * 1.0;
          b = base * 1.04;
          hVal = clamp(0.5 + pebble * 0.014 + (macro - 0.5) * 0.25, 0, 1);
          roughVal = clamp(0.84 + (macro - 0.5) * 0.14, 0.7, 0.96);
          bumpScale = 0.09;
          break;
        }
        case 'welded_tank_steel': {
          // Brushed galvanized / coated industrial steel tank plates with fine anisotropic grain & crisp weld courses
          const courseFrac = (v * 5) % 1;
          const isHorizontalWeld = courseFrac < 0.02 || courseFrac > 0.98;
          const vertWeldFrac = (u * 6 + Math.floor(v * 5) * 0.5) % 1;
          const isVerticalWeld = vertWeldFrac < 0.015 || vertWeldFrac > 0.985;
          const brushed = (periodicValueNoise2D(u * 4, v * 56, 4, 56, 2531) - 0.5) * 12;
          const streak = (periodicFbm2D(u * 2, v * 0.5, 8, 3, 2501) - 0.5) * 11;
          const panelJitter = (hash2i(Math.floor(u * 6), Math.floor(v * 5), 2513) - 0.5) * 7;
          const weldDark = isHorizontalWeld ? -22 : isVerticalWeld ? -14 : 0;
          const base = 226 + streak + brushed + panelJitter + weldDark;
          r = base * 0.995;
          g = base * 1.005;
          b = base * 1.018;
          hVal = isHorizontalWeld ? 0.86 : isVerticalWeld ? 0.74 : clamp(0.48 + brushed * 0.014, 0, 1);
          roughVal = isHorizontalWeld ? 0.54 : clamp(0.32 + (streak / 11) * 0.08 + (brushed / 12) * 0.05, 0.22, 0.52);
          bumpScale = 0.075;
          break;
        }
        case 'meadow_grass_soil': {
          // Natural multi-octave organic meadow/grass & forest floor mottling (ZERO polka dots)
          const macro = periodicFbm2D(u, v, 4, 4, 2601);
          const micro = periodicFbm2D(u, v, 16, 3, 2617);
          const blade = (hash2i(px, py, 2629) - 0.5) * 20;
          const dryMix = clamp((macro - 0.56) * 2.4, 0, 1);
          r = 72 + (macro - 0.5) * 34 + dryMix * 36 + (micro - 0.5) * 18 + blade * 0.6;
          g = 104 + (macro - 0.5) * 42 + dryMix * 12 + (micro - 0.5) * 24 + blade * 0.7;
          b = 54 + (macro - 0.5) * 22 + dryMix * 4 + (micro - 0.5) * 14 + blade * 0.4;
          hVal = clamp(0.5 + (micro - 0.5) * 0.55 + blade * 0.012, 0, 1);
          roughVal = clamp(0.84 + (macro - 0.5) * 0.14, 0.74, 0.98);
          bumpScale = 0.12;
          break;
        }
        case 'bark_wood': {
          // Deeply fissured natural Atlantic hardwood bark with subtle olive-lichen flecks
          const warp = periodicFbm2D(u, v, 6, 3, 2701);
          const ridge = Math.sin(u * twoPi * 16 + warp * 6.0);
          const fineRidge = Math.sin(u * twoPi * 36 - warp * 4.2) * 0.35;
          const detail = (periodicFbm2D(u, v, 16, 3, 2713) - 0.5) * 26;
          const mossPatch = clamp((periodicFbm2D(u, v, 5, 3, 2741) - 0.66) * 3.2, 0, 1);
          const fissure = clamp((ridge + fineRidge) * 0.42 + 0.5, 0, 1);
          r = 70 + fissure * 38 + detail * 0.55 - mossPatch * 16;
          g = 52 + fissure * 28 + detail * 0.48 + mossPatch * 18;
          b = 38 + fissure * 20 + detail * 0.36 - mossPatch * 8;
          hVal = clamp(0.1 + fissure * 0.82 + detail * 0.008, 0, 1);
          roughVal = clamp(0.86 + (1 - fissure) * 0.12, 0.76, 0.98);
          bumpScale = 0.2;
          break;
        }
        case 'leaf_foliage': {
          // Sunlit dappled micro-foliage leaf-cluster texture: organic cellular leaf rosettes, dark inner shadow pockets & sunlit tips
          const macroClump = periodicFbm2D(u, v, 6, 3, 2801);
          const leafCluster = periodicFbm2D(u, v, 18, 3, 2819);
          const fineLeaf = periodicFbm2D(u, v, 42, 2, 2857);
          // Cellular micro-leaf rosette modulation (organic non-grid leaf overlap feel)
          const cellWaveA = Math.sin((u * 26 + macroClump * 2.1) * twoPi) * Math.cos((v * 26 - leafCluster * 2.3) * twoPi);
          const cellWaveB = Math.cos((u * 38 - v * 22 + fineLeaf * 1.8) * twoPi);
          const leafShape = clamp(0.5 + cellWaveA * 0.34 + cellWaveB * 0.22, 0, 1);
          const sparkle = (hash2i(px, py, 2833) - 0.5) * 24;
          const shadowPocket = clamp((macroClump * 0.5 + leafCluster * 0.5 - 0.22) * 1.45, 0.18, 1.0);
          const lit = clamp(shadowPocket * 0.62 + leafShape * 0.26 + fineLeaf * 0.12, 0, 1);
          // Balanced luminous foliage base tinted cleanly by per-instance Mata Atlântica colors & crown AO
          r = 128 + lit * 108 + sparkle * 0.55;
          g = 148 + lit * 104 + sparkle * 0.65;
          b = 114 + lit * 92 + sparkle * 0.45;
          hVal = clamp(0.08 + leafShape * 0.46 + fineLeaf * 0.34 + shadowPocket * 0.12, 0, 1);
          roughVal = clamp(0.62 + (1 - lit) * 0.3, 0.56, 0.94);
          bumpScale = 0.28;
          break;
        }
      }

      albedo[idx] = Math.round(clamp(r, 0, 255));
      albedo[idx + 1] = Math.round(clamp(g, 0, 255));
      albedo[idx + 2] = Math.round(clamp(b, 0, 255));
      albedo[idx + 3] = 255;

      const bumpByte = Math.round(clamp(hVal, 0, 1) * 255);
      bump[idx] = bumpByte;
      bump[idx + 1] = bumpByte;
      bump[idx + 2] = bumpByte;
      bump[idx + 3] = 255;

      const roughByte = Math.round(clamp(roughVal, 0, 1) * 255);
      roughness[idx] = roughByte;
      roughness[idx + 1] = roughByte;
      roughness[idx + 2] = roughByte;
      roughness[idx + 3] = 255;
    }
  }

  const result: CachedPbrBuffers = { size, albedo, bump, roughness, bumpScale };
  PBR_BUFFER_CACHE.set(cacheKey, result);
  return result;
}

function buildTextureFromRgba(
  rgba: Uint8Array,
  size: number,
  colorSpace: THREE.ColorSpace,
  repeatX: number,
  repeatY: number,
  preferCanvas: boolean,
): THREE.Texture {
  if (preferCanvas) {
    const doc = getSafeGlobalDocument();
    if (doc && typeof doc.createElement === 'function') {
      try {
        const canvas = doc.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (ctx && typeof ctx.createImageData === 'function' && typeof ctx.putImageData === 'function') {
          const img = ctx.createImageData(size, size);
          img.data.set(rgba);
          ctx.putImageData(img, 0, 0);
          const tex = new THREE.CanvasTexture(canvas);
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(repeatX, repeatY);
          tex.colorSpace = colorSpace;
          tex.anisotropy = 8;
          tex.needsUpdate = true;
          return tex;
        }
      } catch {
        // Fall back seamlessly to DataTexture.
      }
    }
  }

  const tex = new THREE.DataTexture(
    new Uint8Array(rgba),
    size,
    size,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  );
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.colorSpace = colorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a procedural PBR texture triad (`map`, `bumpMap`, `roughnessMap`) for corrugated
 * industrial metal, standing-seam gable roofs, weathered concrete, asphalt, welded storage
 * tanks, natural meadow/soil, tree bark, or leaf foliage. Uses `CanvasTexture` in browser
 * environments (when `preferCanvas` is enabled) with seamless `DataTexture` fallback.
 */
export function createArchitecturalPbrTextureSet(
  kind: ArchitecturalPbrKind,
  options?: ArchitecturalPbrTextureOptions,
): ArchitecturalPbrTextureSet {
  const size = Math.max(32, Math.min(512, Math.floor(options?.size ?? 128)));
  const repeatX = clamp(options?.repeatX ?? 2, 0.25, 32);
  const repeatY = clamp(options?.repeatY ?? 2, 0.25, 32);
  const preferCanvas = options?.preferCanvas ?? false;

  const buffers = synthesizePbrBuffers(kind, size);
  const map = buildTextureFromRgba(
    buffers.albedo,
    buffers.size,
    THREE.SRGBColorSpace,
    repeatX,
    repeatY,
    preferCanvas,
  );
  const bumpMap = buildTextureFromRgba(
    buffers.bump,
    buffers.size,
    THREE.NoColorSpace,
    repeatX,
    repeatY,
    false,
  );
  const roughnessMap = buildTextureFromRgba(
    buffers.roughness,
    buffers.size,
    THREE.NoColorSpace,
    repeatX,
    repeatY,
    false,
  );

  return {
    kind,
    map,
    bumpMap,
    roughnessMap,
    bumpScale: buffers.bumpScale,
    dispose() {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// 7. Smooth High-Subdivision Organic Multi-Lobe Foliage Canopy Geometry (ZERO Cones, ZERO Origami Facets)
// ---------------------------------------------------------------------------

function mergeIndexedSmoothGeometries(
  geometries: readonly THREE.BufferGeometry[],
  includeVertexColors: boolean,
): THREE.BufferGeometry {
  let totalVertices = 0;
  let totalIndices = 0;

  for (const geo of geometries) {
    const pos = geo.getAttribute('position');
    if (!pos || pos.count === 0) continue;
    totalVertices += pos.count;
    const idx = geo.getIndex();
    totalIndices += idx !== null ? idx.count : pos.count;
  }

  const positions = new Float32Array(totalVertices * 3);
  const normals = new Float32Array(totalVertices * 3);
  const uvs = new Float32Array(totalVertices * 2);
  const colors = includeVertexColors ? new Float32Array(totalVertices * 3) : null;
  const indices = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;

  for (const geo of geometries) {
    const pos = geo.getAttribute('position');
    if (!pos || pos.count === 0) continue;
    if (!geo.getAttribute('normal')) {
      geo.computeVertexNormals();
    }
    const norm = geo.getAttribute('normal');
    const uv = geo.getAttribute('uv');
    const col = includeVertexColors ? geo.getAttribute('color') : null;
    const count = pos.count;

    for (let i = 0; i < count; i += 1) {
      const p3 = (vOffset + i) * 3;
      const p2 = (vOffset + i) * 2;
      positions[p3] = pos.getX(i);
      positions[p3 + 1] = pos.getY(i);
      positions[p3 + 2] = pos.getZ(i);

      if (norm) {
        const nx = norm.getX(i);
        const ny = norm.getY(i);
        const nz = norm.getZ(i);
        const len = Math.hypot(nx, ny, nz);
        if (Number.isFinite(len) && len > 1e-5) {
          normals[p3] = nx / len;
          normals[p3 + 1] = ny / len;
          normals[p3 + 2] = nz / len;
        } else {
          normals[p3] = 0;
          normals[p3 + 1] = 1;
          normals[p3 + 2] = 0;
        }
      } else {
        normals[p3] = 0;
        normals[p3 + 1] = 1;
        normals[p3 + 2] = 0;
      }

      if (uv) {
        uvs[p2] = uv.getX(i);
        uvs[p2 + 1] = uv.getY(i);
      } else {
        uvs[p2] = (pos.getX(i) + 1) * 0.5;
        uvs[p2 + 1] = (pos.getZ(i) + 1) * 0.5;
      }

      if (colors !== null) {
        if (col) {
          colors[p3] = col.getX(i);
          colors[p3 + 1] = col.getY(i);
          colors[p3 + 2] = col.getZ(i);
        } else {
          colors[p3] = 1;
          colors[p3 + 1] = 1;
          colors[p3 + 2] = 1;
        }
      }
    }

    const idx = geo.getIndex();
    if (idx !== null) {
      for (let k = 0; k < idx.count; k += 1) {
        indices[iOffset + k] = idx.getX(k) + vOffset;
      }
      iOffset += idx.count;
    } else {
      for (let k = 0; k < count; k += 1) {
        indices[iOffset + k] = vOffset + k;
      }
      iOffset += count;
    }

    vOffset += count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (colors !== null) {
    merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

function buildSmoothOrganicLobe(
  radius: number,
  seed: number,
  offsetX: number,
  offsetY: number,
  offsetZ: number,
  flattenY: number,
  crownCenterY: number,
  crownSpanR: number,
): THREE.BufferGeometry {
  const widthSegs = 16;
  const heightSegs = 12;
  // Indexed high-subdivision sphere preserves smooth shared vertex normals (ZERO origami flat facets)
  const geo = new THREE.SphereGeometry(radius, widthSegs, heightSegs);
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  const s1 = (seed % 97) * 0.17;
  const s2 = ((seed * 31) % 89) * 0.21;
  const s3 = ((seed * 17) % 73) * 0.19;

  for (let i = 0; i < pos.count; i += 1) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const len = Math.hypot(vx, vy, vz) || 1;
    const dx = vx / len;
    const dy = vy / len;
    const dz = vz / len;

    // Smooth continuous 3D harmonic organic displacement (depends strictly on 3D direction so UV seam stays watertight)
    const n1 = Math.sin(dx * 3.1 + dy * 2.4 + s1) * Math.cos(dz * 2.8 - s2);
    const n2 = Math.cos(dz * 4.7 - dx * 3.5 + s2) * Math.sin(dy * 4.1 + s3);
    const n3 = Math.sin((dx + dy - dz) * 5.6 + s1 * 1.4);
    const organicScale = 0.89 + 0.12 * n1 + 0.08 * n2 + 0.045 * n3;

    // Natural broad crown underside flattening
    const yScale = dy < 0 ? flattenY * 0.78 : flattenY;
    pos.setXYZ(
      i,
      vx * organicScale + offsetX,
      vy * organicScale * yScale + offsetY,
      vz * organicScale + offsetZ,
    );

    if (uv) {
      uv.setXY(i, uv.getX(i) * 2.4, uv.getY(i) * 1.8);
    }
  }
  pos.needsUpdate = true;
  if (uv) uv.needsUpdate = true;

  // Compute smooth interpolated vertex normals WITHOUT toNonIndexed()
  geo.computeVertexNormals();

  // Weld normal continuity across the SphereGeometry u=0 / u=1 seam so zero vertical shading line appears
  const norm = geo.getAttribute('normal');
  const ringStride = widthSegs + 1;
  for (let iy = 0; iy <= heightSegs; iy += 1) {
    const i0 = iy * ringStride;
    const i1 = i0 + widthSegs;
    if (i1 < norm.count) {
      const avgX = (norm.getX(i0) + norm.getX(i1)) * 0.5;
      const avgY = (norm.getY(i0) + norm.getY(i1)) * 0.5;
      const avgZ = (norm.getZ(i0) + norm.getZ(i1)) * 0.5;
      const mag = Math.hypot(avgX, avgY, avgZ);
      if (Number.isFinite(mag) && mag > 1e-4) {
        norm.setXYZ(i0, avgX / mag, avgY / mag, avgZ / mag);
        norm.setXYZ(i1, avgX / mag, avgY / mag, avgZ / mag);
      }
    }
  }

  // Soft canopy normal transfer + baked crown self-shadowing AO vertex colors
  const colors = new Float32Array(pos.count * 3);
  const safeSpan = Math.max(0.25, crownSpanR);
  for (let i = 0; i < pos.count; i += 1) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);

    const outX = px;
    const outY = py - crownCenterY;
    const outZ = pz;
    const outLen = Math.hypot(outX, outY, outZ) || 1;
    const odx = outX / outLen;
    const ody = outY / outLen;
    const odz = outZ / outLen;

    const nx = norm.getX(i) * 0.78 + odx * 0.22;
    const ny = norm.getY(i) * 0.78 + ody * 0.22;
    const nz = norm.getZ(i) * 0.78 + odz * 0.22;
    const mag = Math.hypot(nx, ny, nz);
    if (!Number.isFinite(mag) || mag < 1e-4) {
      norm.setXYZ(i, 0, 1, 0);
    } else {
      norm.setXYZ(i, nx / mag, ny / mag, nz / mag);
    }

    // Subtle natural canopy ambient occlusion: rich shaded underside -> sunlit upper leaf tips
    const heightFrac = clamp((py - (crownCenterY - safeSpan)) / (safeSpan * 2.1), 0, 1);
    const radialFrac = clamp(outLen / (safeSpan * 1.28), 0, 1);
    const ao = clamp(0.62 + heightFrac * 0.3 + radialFrac * 0.13, 0.58, 1.05);
    // Slightly warmer sunlit upper highlight, cooler shaded lower canopy
    colors[i * 3] = clamp(ao * (0.96 + heightFrac * 0.06), 0.5, 1.08);
    colors[i * 3 + 1] = clamp(ao * (0.99 + heightFrac * 0.03), 0.52, 1.08);
    colors[i * 3 + 2] = clamp(ao * (0.95 - heightFrac * 0.03), 0.48, 1.04);
  }
  norm.needsUpdate = true;
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/**
 * Builds an asymmetric 6-lobe smooth high-subdivision organic tree canopy geometry (NEVER a cone,
 * NEVER a smooth lollipop ball, and NEVER flat-shaded origami triangles). Centered near local
 * `y = 0`, spanning roughly `[-0.35r, +1.55r]` vertically so it sits cleanly atop a branched trunk.
 */
export function createOrganicCanopyGeometry(seed = 105, baseRadius = 1.0): THREE.BufferGeometry {
  const r = clamp(baseRadius, 0.25, 25);
  const rand = createSeededPrng(seed * 7919 + 41);
  const crownCenterY = r * 0.52;

  const lobes: THREE.BufferGeometry[] = [];
  // 1. Broad central crown core
  lobes.push(
    buildSmoothOrganicLobe(r * 0.84, seed + 1, 0, r * 0.58, 0, 0.8, crownCenterY, r),
  );

  // 2–5. Four asymmetric mid/outer foliage bough clusters for lush Mata Atlântica broadleaf silhouette
  for (let b = 0; b < 4; b += 1) {
    const angle = (b * Math.PI * 2) / 4 + (rand() - 0.5) * 0.48;
    const dist = r * (0.44 + rand() * 0.22);
    const lobeR = r * (0.56 + rand() * 0.16);
    const ly = r * (0.24 + (b % 2) * 0.16 + rand() * 0.18);
    lobes.push(
      buildSmoothOrganicLobe(
        lobeR,
        seed + 19 + b * 31,
        Math.cos(angle) * dist,
        ly,
        Math.sin(angle) * dist,
        0.74 + rand() * 0.1,
        crownCenterY,
        r,
      ),
    );
  }

  // 6. Sunlit offset emergent upper crown tuft
  const topAngle = rand() * Math.PI * 2;
  lobes.push(
    buildSmoothOrganicLobe(
      r * 0.56,
      seed + 137,
      Math.cos(topAngle) * r * 0.2,
      r * 0.96,
      Math.sin(topAngle) * r * 0.2,
      0.84,
      crownCenterY,
      r,
    ),
  );

  const merged = mergeIndexedSmoothGeometries(lobes, true);
  for (const lobe of lobes) {
    lobe.dispose();
  }
  merged.userData = { kind: 'organic_smooth_canopy', coneFree: true, lobeCount: 6 };
  return merged;
}

function buildBranchedTrunkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Tapered main trunk with subtle natural root buttress flare at base (rooted below y=0 so trunks never float)
  const mainTrunk = new THREE.CylinderGeometry(0.125, 0.29, 1.24, 12, 4);
  mainTrunk.translate(0, 0.4, 0);
  const pos = mainTrunk.getAttribute('position');
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Subtle root flare near base + gentle natural trunk organic curve
    const baseFlare = y < 0.16 ? 1 + (0.16 - y) * 1.15 : 1;
    const bendX = Math.sin(y * 2.4) * 0.035;
    const bendZ = Math.cos(y * 1.9) * 0.025;
    pos.setXYZ(i, x * baseFlare + bendX, y, z * baseFlare + bendZ);
  }
  pos.needsUpdate = true;
  mainTrunk.computeVertexNormals();
  parts.push(mainTrunk);

  // 3 visible primary scaffold branches forking outward into the lower canopy
  const branchSpecs: readonly {
    readonly yaw: number;
    readonly tilt: number;
    readonly startY: number;
    readonly length: number;
    readonly topR: number;
    readonly botR: number;
  }[] = [
    { yaw: 0.4, tilt: 0.58, startY: 0.68, length: 0.56, topR: 0.048, botR: 0.095 },
    { yaw: 2.52, tilt: 0.64, startY: 0.74, length: 0.52, topR: 0.045, botR: 0.09 },
    { yaw: 4.55, tilt: 0.54, startY: 0.79, length: 0.48, topR: 0.042, botR: 0.082 },
  ];

  for (const b of branchSpecs) {
    const branch = new THREE.CylinderGeometry(b.topR, b.botR, b.length, 8, 1);
    branch.translate(0, b.length * 0.5, 0);
    branch.rotateZ(b.tilt);
    branch.rotateY(b.yaw);
    branch.translate(0, b.startY, 0);
    branch.computeVertexNormals();
    parts.push(branch);
  }

  const merged = mergeIndexedSmoothGeometries(parts, false);
  for (const p of parts) {
    p.dispose();
  }
  return merged;
}

// ---------------------------------------------------------------------------
// 8. Dense 2-Draw-Call Instanced Organic Forest (500–850 Realistic Trees, ZERO Cones)
// ---------------------------------------------------------------------------

export interface ForestExclusionZone {
  readonly x: number;
  readonly y: number;
  readonly halfWidth: number;
  readonly halfDepth: number;
}

export interface InstancedOrganicForestOptions {
  readonly treeCount?: number;
  readonly innerClearRadiusM?: number;
  readonly outerRadiusM?: number;
  readonly seed?: number;
  readonly terrainElevationFn?: (siteX: number, siteY: number) => number;
  readonly exclusionZones?: readonly ForestExclusionZone[];
  readonly groveZones?: readonly ForestExclusionZone[];
  readonly groveFraction?: number;
  readonly canopyPaletteHex?: readonly number[];
  readonly scaleMultiplier?: number;
  readonly avoidStreamChannel?: boolean;
}

export interface InstancedOrganicForestHandle {
  readonly group: THREE.Group;
  readonly trunksMesh: THREE.InstancedMesh;
  readonly canopiesMesh: THREE.InstancedMesh;
  readonly treeCount: number;
  readonly drawCallCount: 2;
  readonly dispose: () => void;
}

const NATURAL_FOREST_CANOPY_HEX: readonly number[] = Object.freeze([
  0x1a4020, // Deep Atlantic Forest shadow emerald
  0x265729, // Lush mature broadleaf green
  0x346b2f, // Sunlit Atlantic mid-canopy
  0x447834, // Bright sunlit crown olive-green
  0x2d5a2e, // Dense riparian forest green
  0x214a24, // Shaded understory green
  0x3b6e32, // Warm subtropical canopy green
]);

const NATURAL_BARK_HEX: readonly number[] = Object.freeze([
  0x4d3828,
  0x5c4432,
  0x3f2e21,
  0x654c38,
]);

function isExcludedPoint(
  siteX: number,
  siteY: number,
  zones: readonly ForestExclusionZone[],
  avoidStreamChannel: boolean,
): boolean {
  if (avoidStreamChannel) {
    const streamCenterX = 14 * Math.sin(siteY * 0.038) - 8;
    if (Math.abs(siteX - streamCenterX) < 10.5) {
      return true;
    }
  }
  for (const z of zones) {
    if (
      Math.abs(siteX - z.x) <= z.halfWidth &&
      Math.abs(siteY - z.y) <= z.halfDepth
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Constructs a dense photoreal organic forest encircling the site pad and lakeshore using
 * strictly **2 `THREE.InstancedMesh` draw calls** (1 instanced branched trunk mesh + 1 instanced
 * smooth multi-lobe organic foliage canopy mesh with baked crown AO, per-instance Atlantic Forest
 * color variation, `castShadow = true`, `receiveShadow = true`, and ZERO green cones).
 */
export function createInstancedOrganicForest(
  options?: InstancedOrganicForestOptions,
): InstancedOrganicForestHandle {
  const requestedCount = Math.max(
    24,
    Math.min(1200, Math.floor(options?.treeCount ?? CINEMA_QUALITY_PROFILES.cinema.instancedTreeCount)),
  );
  const innerClearR = clamp(options?.innerClearRadiusM ?? 44, 6, 120);
  const outerR = Math.max(innerClearR + 24, clamp(options?.outerRadiusM ?? 118, 40, 260));
  const seed = options?.seed ?? 1052026;
  const terrainFn = options?.terrainElevationFn;
  const exclusionZones = options?.exclusionZones ?? [];
  const groveZones = options?.groveZones ?? [];
  const groveTargetCount =
    groveZones.length > 0
      ? Math.round(requestedCount * clamp(options?.groveFraction ?? 0.28, 0.05, 0.75))
      : 0;
  const canopyPalette =
    options?.canopyPaletteHex && options.canopyPaletteHex.length > 0
      ? options.canopyPaletteHex
      : NATURAL_FOREST_CANOPY_HEX;
  const scaleMult = clamp(options?.scaleMultiplier ?? 1.0, 0.55, 1.45);
  const avoidStream = options?.avoidStreamChannel === true;

  const rand = createSeededPrng(seed);

  // Tapered organic trunk + 3 main structural scaffold branches (single GPU buffer)
  const trunkGeo = buildBranchedTrunkGeometry();

  // Smooth high-subdivision 6-lobe organic canopy geometry with baked crown AO
  const canopyGeo = createOrganicCanopyGeometry(seed + 7, 1.0);

  const isBrowser = getSafeGlobalDocument() !== null;
  const barkTex = createArchitecturalPbrTextureSet('bark_wood', {
    size: isBrowser ? 256 : 64,
    repeatX: 1,
    repeatY: 3,
  });
  const leafTex = createArchitecturalPbrTextureSet('leaf_foliage', {
    size: isBrowser ? 512 : 128,
    repeatX: 2,
    repeatY: 2,
  });

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: barkTex.map,
    bumpMap: barkTex.bumpMap,
    bumpScale: barkTex.bumpScale,
    roughnessMap: barkTex.roughnessMap,
    roughness: 0.92,
    metalness: 0.02,
    envMapIntensity: 0.65,
  });

  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: leafTex.map,
    bumpMap: leafTex.bumpMap,
    bumpScale: leafTex.bumpScale,
    roughnessMap: leafTex.roughnessMap,
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.02,
    envMapIntensity: 0.72,
  });

  interface TreePlacement {
    readonly worldX: number;
    readonly worldY: number;
    readonly worldZ: number;
    readonly trunkH: number;
    readonly trunkRadiusScale: number;
    readonly canopyScaleX: number;
    readonly canopyScaleY: number;
    readonly canopyScaleZ: number;
    readonly yaw: number;
    readonly leanX: number;
    readonly leanZ: number;
    readonly canopyColorHex: number;
    readonly barkColorHex: number;
  }

  const placements: TreePlacement[] = [];
  const maxAttempts = requestedCount * 36;
  let attempts = 0;

  // Natural woodland groves (8 organic cluster centers framing the site edge seamlessly)
  const groveCenters: readonly { readonly angle: number; readonly spread: number; readonly rFrac: number }[] = [
    { angle: 0.35, spread: 0.44, rFrac: 0.36 },
    { angle: 1.15, spread: 0.42, rFrac: 0.46 },
    { angle: 1.92, spread: 0.46, rFrac: 0.42 },
    { angle: 2.68, spread: 0.4, rFrac: 0.56 },
    { angle: 3.42, spread: 0.44, rFrac: 0.48 },
    { angle: 4.18, spread: 0.46, rFrac: 0.44 },
    { angle: 4.95, spread: 0.42, rFrac: 0.52 },
    { angle: 5.72, spread: 0.38, rFrac: 0.62 },
  ];

  const pushTreeAt = (siteX: number, siteY: number): boolean => {
    if (isExcludedPoint(siteX, siteY, exclusionZones, avoidStream)) {
      return false;
    }

    const groundElev = terrainFn ? terrainFn(siteX, siteY) : 0;
    const safeGround = Number.isFinite(groundElev) ? groundElev : 0;

    // 3 natural botanical silhouette strata: understory edge, broad mature broadleaf, and tall emergent canopy
    const stratumRoll = rand();
    const stature =
      stratumRoll < 0.26
        ? 0.48 + rand() * 0.3
        : stratumRoll < 0.78
          ? 0.8 + rand() * 0.44
          : 1.18 + rand() * 0.44;
    const totalH = (5.6 + stature * 6.6) * scaleMult;
    const trunkH = totalH * (0.34 + rand() * 0.13);
    const trunkRadiusScale = (0.72 + stature * 0.56) * scaleMult;

    const canopyBaseR = (1.95 + stature * 1.8) * (0.88 + rand() * 0.26) * scaleMult;
    const broadFactor = stratumRoll < 0.26 ? 1.18 : stratumRoll < 0.78 ? 1.08 : 0.9;
    const tallFactor = stratumRoll < 0.26 ? 0.78 : stratumRoll < 0.78 ? 0.98 : 1.2;
    const canopyScaleX = canopyBaseR * broadFactor * (0.88 + rand() * 0.24);
    const canopyScaleY = canopyBaseR * tallFactor * (0.88 + rand() * 0.24);
    const canopyScaleZ = canopyBaseR * broadFactor * (0.88 + rand() * 0.24);

    const canopyColorHex =
      canopyPalette[Math.floor(rand() * canopyPalette.length)] ?? 0x265729;
    const barkColorHex =
      NATURAL_BARK_HEX[Math.floor(rand() * NATURAL_BARK_HEX.length)] ?? 0x4d3828;

    placements.push({
      worldX: siteX,
      worldY: safeGround - 0.35, // Rooted cleanly into terrain slope
      worldZ: -siteY,
      trunkH,
      trunkRadiusScale,
      canopyScaleX,
      canopyScaleY,
      canopyScaleZ,
      yaw: rand() * Math.PI * 2,
      leanX: (rand() - 0.5) * 0.07,
      leanZ: (rand() - 0.5) * 0.07,
      canopyColorHex,
      barkColorHex,
    });
    return true;
  };

  // Phase 1: Populate explicit ecological forest fragments / sidewalk arborization zones (if supplied)
  let groveAttempts = 0;
  const maxGroveAttempts = groveTargetCount * 16;
  while (placements.length < groveTargetCount && groveAttempts < maxGroveAttempts) {
    groveAttempts += 1;
    const gz = groveZones[Math.floor(rand() * groveZones.length)]!;
    // Elliptical organic distribution inside the fragment box
    const ang = rand() * Math.PI * 2;
    const rNorm = Math.sqrt(rand()) * 0.92;
    const siteX = gz.x + Math.cos(ang) * rNorm * gz.halfWidth;
    const siteY = gz.y + Math.sin(ang) * rNorm * gz.halfDepth;
    pushTreeAt(siteX, siteY);
  }

  // Phase 2: Populate surrounding woodland perimeter respecting all asset/road/river exclusions
  while (placements.length < requestedCount && attempts < maxAttempts) {
    attempts += 1;
    let angle: number;
    let radialBias: number;
    if (rand() < 0.72) {
      const grove = groveCenters[Math.floor(rand() * groveCenters.length)]!;
      const gaussAngle = (rand() + rand() + rand() - 1.5) * grove.spread;
      angle = grove.angle + gaussAngle;
      radialBias = clamp(grove.rFrac + (rand() - 0.5) * 0.62, 0.03, 0.99);
    } else {
      angle = rand() * Math.PI * 2;
      radialBias = Math.pow(rand(), 0.76);
    }
    const radius = innerClearR + radialBias * (outerR - innerClearR);
    const siteX = Math.cos(angle) * radius;
    const siteY = Math.sin(angle) * radius;
    pushTreeAt(siteX, siteY);
  }

  const finalCount = Math.max(1, placements.length);
  const trunksMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, finalCount);
  trunksMesh.name = 'instanced_organic_forest_trunks';
  trunksMesh.castShadow = true;
  trunksMesh.receiveShadow = true;
  trunksMesh.userData = {
    kind: 'instanced_organic_forest_trunks',
    treeCount: placements.length,
    coneFree: true,
  };

  const canopiesMesh = new THREE.InstancedMesh(canopyGeo, canopyMat, finalCount);
  canopiesMesh.name = 'instanced_organic_forest_canopies';
  canopiesMesh.castShadow = true;
  canopiesMesh.receiveShadow = true;
  canopiesMesh.userData = {
    kind: 'instanced_organic_forest_canopies',
    treeCount: placements.length,
    coneFree: true,
  };

  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();

  for (let i = 0; i < placements.length; i += 1) {
    const p = placements[i]!;

    // Branched trunk instance matrix
    dummy.position.set(p.worldX, p.worldY, p.worldZ);
    dummy.rotation.set(p.leanX, p.yaw, p.leanZ);
    dummy.scale.set(p.trunkRadiusScale, p.trunkH, p.trunkRadiusScale);
    dummy.updateMatrix();
    trunksMesh.setMatrixAt(i, dummy.matrix);
    tintColor.setHex(p.barkColorHex);
    trunksMesh.setColorAt(i, tintColor);

    // Smooth 6-lobe organic canopy matrix seated atop scaffold branches
    dummy.position.set(
      p.worldX + Math.sin(p.leanZ) * p.trunkH * 0.4,
      p.worldY + p.trunkH * 0.86,
      p.worldZ + Math.sin(p.leanX) * p.trunkH * 0.4,
    );
    dummy.rotation.set(p.leanX * 0.45, p.yaw * 1.37, p.leanZ * 0.45);
    dummy.scale.set(p.canopyScaleX, p.canopyScaleY, p.canopyScaleZ);
    dummy.updateMatrix();
    canopiesMesh.setMatrixAt(i, dummy.matrix);

    // Per-instance rich Mata Atlântica color variation with subtle organic sunlit shift
    tintColor.setHex(p.canopyColorHex);
    const hslShift = (rand() - 0.5) * 0.055;
    tintColor.offsetHSL(hslShift * 0.35, hslShift * 0.45, hslShift);
    canopiesMesh.setColorAt(i, tintColor);
  }

  trunksMesh.instanceMatrix.needsUpdate = true;
  canopiesMesh.instanceMatrix.needsUpdate = true;
  if (trunksMesh.instanceColor) trunksMesh.instanceColor.needsUpdate = true;
  if (canopiesMesh.instanceColor) canopiesMesh.instanceColor.needsUpdate = true;
  trunksMesh.computeBoundingSphere();
  canopiesMesh.computeBoundingSphere();

  const group = new THREE.Group();
  group.name = 'photoreal-instanced-organic-forest';
  group.userData = {
    kind: 'instanced_organic_forest',
    treeCount: placements.length,
    drawCallCount: 2,
    coneFree: true,
  };
  group.add(trunksMesh);
  group.add(canopiesMesh);

  return {
    group,
    trunksMesh,
    canopiesMesh,
    treeCount: placements.length,
    drawCallCount: 2,
    dispose() {
      group.clear();
      trunkGeo.dispose();
      canopyGeo.dispose();
      barkTex.dispose();
      leafTex.dispose();
      trunkMat.dispose();
      canopyMat.dispose();
      trunksMesh.dispose();
      canopiesMesh.dispose();
    },
  };
}
