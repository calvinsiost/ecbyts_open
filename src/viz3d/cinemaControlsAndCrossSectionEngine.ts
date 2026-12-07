// AGPL-3.0-only — Clean-room Cinema 3D Pro Controls (AT-133) & Hydrogeological Well Cross-Section SVG Exporter (AT-134).
// Pure browser + Node 22 TypeScript: zero Node built-in imports, zero global DOM assumptions, zero eager Three.js imports.

import type {
  AnalyticalObservation,
  ObservationVerdict,
  RegulatoryMatrix,
  SpatialPoint3D,
  ThresholdStatus,
  TwinElement,
  TwinProjectSnapshot,
  UniversalUnitSymbol,
} from '../contracts/types.ts';
import { ECBYTS_BRAND_FONTS } from '../domain/brandIdentity.ts';

// ---------------------------------------------------------------------------
// 1. Camera Presets (AT-133)
// ---------------------------------------------------------------------------

export type CameraPresetId =
  | 'isometric'
  | 'plan_top'
  | 'front_south'
  | 'side_east'
  | 'north_overview';

export interface OrbitCameraPose {
  readonly azimuth: number;
  readonly elevation: number;
  readonly radius: number;
  readonly targetX: number;
  readonly targetZ: number;
  readonly targetY?: number;
}

export interface SceneBoundingBox3D {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface CameraPresetMetadata {
  readonly id: CameraPresetId;
  readonly labelPtBr: string;
  readonly shortCode: string;
  readonly azimuthRad: number;
  readonly elevationRad: number;
  readonly distanceScale: number;
}

export interface CameraPresetFrameOptions {
  readonly fovDeg?: number;
  readonly paddingFactor?: number;
  readonly minRadiusM?: number;
  readonly maxRadiusM?: number;
}

const MIN_ORBIT_ELEVATION_RAD = 0.08;
const MAX_ORBIT_ELEVATION_RAD = 1.48;
export const MIN_SUBSURFACE_ORBIT_ELEVATION_RAD = -1.35 as const;
export const MAX_SUBSURFACE_ORBIT_ELEVATION_RAD = 1.55 as const;
export const MIN_ORBIT_CAMERA_RADIUS_M = 2 as const;
export const MAX_ORBIT_CAMERA_RADIUS_M = 5000 as const;
export const MIN_ORBIT_TARGET_XZ_M = -3000 as const;
export const MAX_ORBIT_TARGET_XZ_M = 3000 as const;
export const MIN_ORBIT_TARGET_Y_M = -500 as const;
export const MAX_ORBIT_TARGET_Y_M = 800 as const;
const DEFAULT_FOV_DEG = 45;
const DEFAULT_PADDING_FACTOR = 1.35;
const DEFAULT_MIN_RADIUS_M = 14;
const DEFAULT_MAX_RADIUS_M = 1800;

export const CAMERA_PRESETS_CATALOG: readonly CameraPresetMetadata[] = Object.freeze([
  Object.freeze({
    id: 'isometric',
    labelPtBr: 'Isométrica 3/4',
    shortCode: 'ISO',
    azimuthRad: Number((Math.PI / 4).toFixed(6)),
    elevationRad: Number(Math.atan(1 / Math.SQRT2).toFixed(6)),
    distanceScale: 1.05,
  }),
  Object.freeze({
    id: 'plan_top',
    labelPtBr: 'Planta (Norte Acima)',
    shortCode: 'TOP',
    azimuthRad: 0,
    elevationRad: MAX_ORBIT_ELEVATION_RAD,
    distanceScale: 1.18,
  }),
  Object.freeze({
    id: 'front_south',
    labelPtBr: 'Elevação Sul → Norte',
    shortCode: 'SUL',
    azimuthRad: 0,
    elevationRad: 0.24,
    distanceScale: 1.05,
  }),
  Object.freeze({
    id: 'side_east',
    labelPtBr: 'Perfil Leste → Oeste',
    shortCode: 'LES',
    azimuthRad: Number((Math.PI / 2).toFixed(6)),
    elevationRad: 0.24,
    distanceScale: 1.05,
  }),
  Object.freeze({
    id: 'north_overview',
    labelPtBr: 'Panorâmica Norte → Sul',
    shortCode: 'NOR',
    azimuthRad: Number(Math.PI.toFixed(6)),
    elevationRad: 0.62,
    distanceScale: 1.12,
  }),
]);

const CAMERA_PRESET_MAP: ReadonlyMap<CameraPresetId, CameraPresetMetadata> = new Map(
  CAMERA_PRESETS_CATALOG.map((item) => [item.id, item]),
);

const DEFAULT_SCENE_BOUNDS: SceneBoundingBox3D = Object.freeze({
  minX: -25,
  maxX: 25,
  minY: -25,
  maxY: 25,
  minZ: -10,
  maxZ: 10,
});

function round6(value: number): number {
  const rounded = Math.round(value * 1_000_000) / 1_000_000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function isBoundingBox3D(
  input: SceneBoundingBox3D | readonly TwinElement[],
): input is SceneBoundingBox3D {
  return !Array.isArray(input);
}

export function computeSceneBoundingBoxFromElements(
  elements: readonly TwinElement[],
): SceneBoundingBox3D {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  for (const el of elements) {
    const px = el.position.x;
    const py = el.position.y;
    const pz = el.position.z;
    if (!Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz)) {
      continue;
    }
    const halfW = Number.isFinite(el.dimensions.width) ? Math.abs(el.dimensions.width) * 0.5 : 0;
    const halfD = Number.isFinite(el.dimensions.depth) ? Math.abs(el.dimensions.depth) * 0.5 : 0;
    const height = Number.isFinite(el.dimensions.height) ? Math.abs(el.dimensions.height) : 0;

    minX = Math.min(minX, px - halfW);
    maxX = Math.max(maxX, px + halfW);
    minY = Math.min(minY, py - halfD);
    maxY = Math.max(maxY, py + halfD);

    if (el.family === 'monitoring_well') {
      minZ = Math.min(minZ, pz - height);
      maxZ = Math.max(maxZ, pz);
    } else {
      minZ = Math.min(minZ, pz);
      maxZ = Math.max(maxZ, pz + height);
    }
  }

  if (!Number.isFinite(minX) || !Number.isFinite(maxX)) {
    return DEFAULT_SCENE_BOUNDS;
  }

  return Object.freeze({
    minX: round6(minX),
    maxX: round6(maxX),
    minY: round6(minY),
    maxY: round6(maxY),
    minZ: round6(minZ),
    maxZ: round6(maxZ),
  });
}

export function computeCameraPresetPose(
  preset: CameraPresetId,
  boundsOrElements: SceneBoundingBox3D | readonly TwinElement[],
  options?: CameraPresetFrameOptions,
): OrbitCameraPose {
  const meta = CAMERA_PRESET_MAP.get(preset) ?? CAMERA_PRESETS_CATALOG[0]!;
  const rawBounds = isBoundingBox3D(boundsOrElements)
    ? boundsOrElements
    : computeSceneBoundingBoxFromElements(boundsOrElements);

  const minX = Number.isFinite(rawBounds.minX) ? rawBounds.minX : DEFAULT_SCENE_BOUNDS.minX;
  const maxX = Number.isFinite(rawBounds.maxX) ? rawBounds.maxX : DEFAULT_SCENE_BOUNDS.maxX;
  const minY = Number.isFinite(rawBounds.minY) ? rawBounds.minY : DEFAULT_SCENE_BOUNDS.minY;
  const maxY = Number.isFinite(rawBounds.maxY) ? rawBounds.maxY : DEFAULT_SCENE_BOUNDS.maxY;
  const minZ = Number.isFinite(rawBounds.minZ) ? rawBounds.minZ : DEFAULT_SCENE_BOUNDS.minZ;
  const maxZ = Number.isFinite(rawBounds.maxZ) ? rawBounds.maxZ : DEFAULT_SCENE_BOUNDS.maxZ;

  const spanX = Math.max(4, Math.abs(maxX - minX));
  const spanY = Math.max(4, Math.abs(maxY - minY));
  const spanZ = Math.max(2, Math.abs(maxZ - minZ));

  const centerX = (minX + maxX) * 0.5;
  const centerY = (minY + maxY) * 0.5;

  const fovDeg = clamp(options?.fovDeg ?? DEFAULT_FOV_DEG, 15, 110);
  const paddingFactor = clamp(options?.paddingFactor ?? DEFAULT_PADDING_FACTOR, 0.8, 4.0);
  const minRadiusM = Math.max(2, options?.minRadiusM ?? DEFAULT_MIN_RADIUS_M);
  const maxRadiusM = Math.max(minRadiusM, options?.maxRadiusM ?? DEFAULT_MAX_RADIUS_M);

  const halfFovRad = ((fovDeg * Math.PI) / 180) * 0.5;
  const boundingSphereRadius = Math.hypot(spanX * 0.5, spanY * 0.5, spanZ * 0.5);
  const idealRadius =
    (boundingSphereRadius / Math.max(0.15, Math.sin(halfFovRad))) *
    paddingFactor *
    meta.distanceScale;

  // ENU -> Three.js render coordinates: X = East (+X), Z = -North (-Y)
  return Object.freeze({
    azimuth: round6(meta.azimuthRad),
    elevation: round6(clamp(meta.elevationRad, MIN_ORBIT_ELEVATION_RAD, MAX_ORBIT_ELEVATION_RAD)),
    radius: round6(clamp(idealRadius, minRadiusM, maxRadiusM)),
    targetX: round6(centerX),
    targetZ: round6(-centerY),
  });
}

/**
 * Clamps a 3D orbit elevation angle (radians) to the full subsurface inspection range
 * [-1.35 rad (-77.3° below ground plane) .. +1.55 rad (+88.8° zenith plan view)] with NaN protection.
 */
export function clampSubsurfaceOrbitElevation(elevationRad: number): number {
  if (!Number.isFinite(elevationRad)) return 0.52;
  return round6(
    clamp(elevationRad, MIN_SUBSURFACE_ORBIT_ELEVATION_RAD, MAX_SUBSURFACE_ORBIT_ELEVATION_RAD),
  );
}

/**
 * Sanitizes and clamps an OrbitCameraPose for unrestricted surface + subsurface 3D navigation
 * (negative underground angles, 2 m..5000 m zoom radius, +-3000 m X/Z pan, optional targetY in [-500, 800] m).
 */
export function clampSubsurfaceOrbitPose(pose: OrbitCameraPose): OrbitCameraPose {
  const azimuth = Number.isFinite(pose.azimuth) ? round6(pose.azimuth) : 0;
  const elevation = clampSubsurfaceOrbitElevation(pose.elevation);
  const radius = Number.isFinite(pose.radius)
    ? round6(clamp(pose.radius, MIN_ORBIT_CAMERA_RADIUS_M, MAX_ORBIT_CAMERA_RADIUS_M))
    : 84;
  const targetX = Number.isFinite(pose.targetX)
    ? round6(clamp(pose.targetX, MIN_ORBIT_TARGET_XZ_M, MAX_ORBIT_TARGET_XZ_M))
    : 0;
  const targetZ = Number.isFinite(pose.targetZ)
    ? round6(clamp(pose.targetZ, MIN_ORBIT_TARGET_XZ_M, MAX_ORBIT_TARGET_XZ_M))
    : 0;

  if (pose.targetY !== undefined) {
    const targetY = Number.isFinite(pose.targetY)
      ? round6(clamp(pose.targetY, MIN_ORBIT_TARGET_Y_M, MAX_ORBIT_TARGET_Y_M))
      : 0;
    return Object.freeze({ azimuth, elevation, radius, targetX, targetZ, targetY });
  }

  return Object.freeze({ azimuth, elevation, radius, targetX, targetZ });
}

// ---------------------------------------------------------------------------
// 2. 4D Timeline Playback Controller (AT-133)
// ---------------------------------------------------------------------------

export type Timeline4dPlaybackSpeed = 0.5 | 1 | 2 | 4;

export const TIMELINE_4D_PLAYBACK_SPEEDS: readonly Timeline4dPlaybackSpeed[] = Object.freeze([
  0.5, 1, 2, 4,
]);

export interface Timeline4dInterpolatedObservation {
  readonly elementId: string;
  readonly substanceKey: string;
  readonly unit: UniversalUnitSymbol;
  readonly matrix: RegulatoryMatrix;
  readonly concentration: number;
  readonly interpolated: boolean;
  readonly belowDetectionLimit: boolean;
  readonly sourceObservationIds: readonly string[];
}

export interface Timeline4dFrame {
  readonly frameIndex: number;
  readonly timestampIso: string;
  readonly timestampMs: number;
  readonly campaignCode: string;
  readonly label: string;
  readonly observations: readonly AnalyticalObservation[];
  readonly interpolatedObservations: readonly Timeline4dInterpolatedObservation[];
  readonly maxConcentration: number;
  readonly observationCount: number;
}

export interface Timeline4dCursorState {
  readonly frameCount: number;
  readonly cursor: number;
  readonly playing: boolean;
  readonly speed: Timeline4dPlaybackSpeed;
  readonly loop: boolean;
}

export interface Timeline4dStepResult {
  readonly state: Timeline4dCursorState;
  readonly lowerFrameIndex: number;
  readonly upperFrameIndex: number;
  readonly alpha: number;
  readonly timestampIso: string;
  readonly interpolatedObservations: readonly Timeline4dInterpolatedObservation[];
}

function seriesKeyOf(
  elementId: string,
  substanceKey: string,
  unit: UniversalUnitSymbol,
  matrix: RegulatoryMatrix,
): string {
  return `${elementId}\u001f${substanceKey}\u001f${unit}\u001f${matrix}`;
}

export function normalizeTimeline4dSpeed(speed: number): Timeline4dPlaybackSpeed {
  if (!Number.isFinite(speed)) return 1;
  let best: Timeline4dPlaybackSpeed = 1;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const candidate of TIMELINE_4D_PLAYBACK_SPEEDS) {
    const dist = Math.abs(candidate - speed);
    if (dist < bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }
  return best;
}

interface SeriesMeasuredPoint {
  readonly frameIndex: number;
  readonly timestampMs: number;
  readonly concentration: number;
  readonly belowDetectionLimit: boolean;
  readonly sourceObservationIds: readonly string[];
  readonly elementId: string;
  readonly substanceKey: string;
  readonly unit: UniversalUnitSymbol;
  readonly matrix: RegulatoryMatrix;
}

export function buildTimeline4dFrames(
  observations: readonly AnalyticalObservation[],
): readonly Timeline4dFrame[] {
  const buckets = new Map<number, AnalyticalObservation[]>();

  for (const obs of observations) {
    if (!Number.isFinite(obs.concentration) || obs.concentration < 0) continue;
    const ms = Date.parse(obs.sampledAtIso);
    if (!Number.isFinite(ms)) continue;
    const existing = buckets.get(ms);
    if (existing !== undefined) {
      existing.push(obs);
    } else {
      buckets.set(ms, [obs]);
    }
  }

  const sortedTimes = [...buckets.keys()].sort((a, b) => a - b);
  if (sortedTimes.length === 0) {
    return Object.freeze([]);
  }

  // First pass: collect measured series points per frame
  const seriesPoints = new Map<string, SeriesMeasuredPoint[]>();
  const rawFrames: {
    readonly frameIndex: number;
    readonly timestampMs: number;
    readonly timestampIso: string;
    readonly campaignCode: string;
    readonly observations: readonly AnalyticalObservation[];
  }[] = [];

  for (let frameIndex = 0; frameIndex < sortedTimes.length; frameIndex += 1) {
    const tsMs = sortedTimes[frameIndex]!;
    const obsList = (buckets.get(tsMs) ?? []).slice().sort((a, b) => {
      if (a.elementId !== b.elementId) return a.elementId.localeCompare(b.elementId);
      if (a.substanceKey !== b.substanceKey) return a.substanceKey.localeCompare(b.substanceKey);
      return a.id.localeCompare(b.id);
    });

    const timestampIso = new Date(tsMs).toISOString();
    const campaignCode = obsList[0]?.campaignCode || `T${frameIndex + 1}`;
    rawFrames.push({
      frameIndex,
      timestampMs: tsMs,
      timestampIso,
      campaignCode,
      observations: Object.freeze(obsList),
    });

    // Aggregate same-frame duplicate series deterministically via arithmetic mean
    const perFrameSeries = new Map<string, AnalyticalObservation[]>();
    for (const obs of obsList) {
      const key = seriesKeyOf(obs.elementId, obs.substanceKey, obs.unit, obs.matrix);
      const list = perFrameSeries.get(key);
      if (list !== undefined) {
        list.push(obs);
      } else {
        perFrameSeries.set(key, [obs]);
      }
    }

    for (const [key, list] of perFrameSeries.entries()) {
      const first = list[0]!;
      const meanConc =
        list.reduce((sum, item) => sum + item.concentration, 0) / Math.max(1, list.length);
      const allBelowLd = list.every((item) => item.belowDetectionLimit === true);
      const point: SeriesMeasuredPoint = {
        frameIndex,
        timestampMs: tsMs,
        concentration: round6(meanConc),
        belowDetectionLimit: allBelowLd,
        sourceObservationIds: Object.freeze(list.map((item) => item.id)),
        elementId: first.elementId,
        substanceKey: first.substanceKey,
        unit: first.unit,
        matrix: first.matrix,
      };
      const arr = seriesPoints.get(key);
      if (arr !== undefined) {
        arr.push(point);
      } else {
        seriesPoints.set(key, [point]);
      }
    }
  }

  // Second pass: populate each frame with measured values + linearly interpolated values strictly between adjacent dates
  const result: Timeline4dFrame[] = [];
  for (const rf of rawFrames) {
    const entries: Timeline4dInterpolatedObservation[] = [];

    for (const points of seriesPoints.values()) {
      const exact = points.find((p) => p.frameIndex === rf.frameIndex);
      if (exact !== undefined) {
        entries.push(
          Object.freeze({
            elementId: exact.elementId,
            substanceKey: exact.substanceKey,
            unit: exact.unit,
            matrix: exact.matrix,
            concentration: exact.concentration,
            interpolated: false,
            belowDetectionLimit: exact.belowDetectionLimit,
            sourceObservationIds: exact.sourceObservationIds,
          }),
        );
        continue;
      }

      // Find tightest bracketing pair (prev < rf.timestampMs < next) — never extrapolate outside measured range
      let prev: SeriesMeasuredPoint | undefined;
      let next: SeriesMeasuredPoint | undefined;
      for (const p of points) {
        if (p.timestampMs < rf.timestampMs) {
          prev = p;
        } else if (p.timestampMs > rf.timestampMs) {
          next = p;
          break;
        }
      }

      if (prev !== undefined && next !== undefined && next.timestampMs > prev.timestampMs) {
        const ratio = (rf.timestampMs - prev.timestampMs) / (next.timestampMs - prev.timestampMs);
        const interpConc = prev.concentration + ratio * (next.concentration - prev.concentration);
        entries.push(
          Object.freeze({
            elementId: prev.elementId,
            substanceKey: prev.substanceKey,
            unit: prev.unit,
            matrix: prev.matrix,
            concentration: round6(interpConc),
            interpolated: true,
            belowDetectionLimit: prev.belowDetectionLimit && next.belowDetectionLimit,
            sourceObservationIds: Object.freeze([
              ...prev.sourceObservationIds,
              ...next.sourceObservationIds,
            ]),
          }),
        );
      }
    }

    entries.sort((a, b) => {
      if (a.elementId !== b.elementId) return a.elementId.localeCompare(b.elementId);
      if (a.substanceKey !== b.substanceKey) return a.substanceKey.localeCompare(b.substanceKey);
      return a.matrix.localeCompare(b.matrix);
    });

    let maxConcentration = 0;
    for (const item of entries) {
      if (item.concentration > maxConcentration) {
        maxConcentration = item.concentration;
      }
    }

    result.push(
      Object.freeze({
        frameIndex: rf.frameIndex,
        timestampIso: rf.timestampIso,
        timestampMs: rf.timestampMs,
        campaignCode: rf.campaignCode,
        label: `${rf.campaignCode} (${rf.timestampIso.slice(0, 10)})`,
        observations: rf.observations,
        interpolatedObservations: Object.freeze(entries),
        maxConcentration: round6(maxConcentration),
        observationCount: rf.observations.length,
      }),
    );
  }

  return Object.freeze(result);
}

export function createTimeline4dCursorState(
  frames: readonly Timeline4dFrame[],
  options?: {
    readonly playing?: boolean;
    readonly speed?: Timeline4dPlaybackSpeed;
    readonly loop?: boolean;
    readonly initialCursor?: number;
  },
): Timeline4dCursorState {
  const frameCount = frames.length;
  const maxCursor = Math.max(0, frameCount - 1);
  return Object.freeze({
    frameCount,
    cursor: round6(clamp(options?.initialCursor ?? 0, 0, maxCursor)),
    playing: options?.playing === true && frameCount > 1,
    speed: normalizeTimeline4dSpeed(options?.speed ?? 1),
    loop: options?.loop !== false,
  });
}

function interpolateBetweenFrames(
  lower: Timeline4dFrame,
  upper: Timeline4dFrame,
  alpha: number,
): {
  readonly timestampIso: string;
  readonly interpolatedObservations: readonly Timeline4dInterpolatedObservation[];
} {
  const t = clamp(alpha, 0, 1);
  if (lower.frameIndex === upper.frameIndex || t === 0) {
    return {
      timestampIso: lower.timestampIso,
      interpolatedObservations: lower.interpolatedObservations,
    };
  }
  if (t === 1) {
    return {
      timestampIso: upper.timestampIso,
      interpolatedObservations: upper.interpolatedObservations,
    };
  }

  const interpMs = Math.round(lower.timestampMs + t * (upper.timestampMs - lower.timestampMs));
  const lowerMap = new Map<string, Timeline4dInterpolatedObservation>();
  for (const item of lower.interpolatedObservations) {
    lowerMap.set(seriesKeyOf(item.elementId, item.substanceKey, item.unit, item.matrix), item);
  }
  const upperMap = new Map<string, Timeline4dInterpolatedObservation>();
  for (const item of upper.interpolatedObservations) {
    upperMap.set(seriesKeyOf(item.elementId, item.substanceKey, item.unit, item.matrix), item);
  }

  const combined: Timeline4dInterpolatedObservation[] = [];
  for (const [key, lowObs] of lowerMap.entries()) {
    const highObs = upperMap.get(key);
    if (highObs === undefined) continue;
    const conc = lowObs.concentration + t * (highObs.concentration - lowObs.concentration);
    const idSet = new Set<string>([
      ...lowObs.sourceObservationIds,
      ...highObs.sourceObservationIds,
    ]);
    combined.push(
      Object.freeze({
        elementId: lowObs.elementId,
        substanceKey: lowObs.substanceKey,
        unit: lowObs.unit,
        matrix: lowObs.matrix,
        concentration: round6(conc),
        interpolated: true,
        belowDetectionLimit: lowObs.belowDetectionLimit && highObs.belowDetectionLimit,
        sourceObservationIds: Object.freeze([...idSet]),
      }),
    );
  }

  combined.sort((a, b) => {
    if (a.elementId !== b.elementId) return a.elementId.localeCompare(b.elementId);
    if (a.substanceKey !== b.substanceKey) return a.substanceKey.localeCompare(b.substanceKey);
    return a.matrix.localeCompare(b.matrix);
  });

  return {
    timestampIso: new Date(interpMs).toISOString(),
    interpolatedObservations: Object.freeze(combined),
  };
}

export function stepTimeline4dCursor(
  state: Timeline4dCursorState,
  frames: readonly Timeline4dFrame[],
  deltaSeconds: number,
  framesPerSecondAt1x = 1,
): Timeline4dStepResult {
  if (frames.length === 0) {
    const emptyState = Object.freeze({
      frameCount: 0,
      cursor: 0,
      playing: false,
      speed: normalizeTimeline4dSpeed(state.speed),
      loop: state.loop,
    });
    return Object.freeze({
      state: emptyState,
      lowerFrameIndex: 0,
      upperFrameIndex: 0,
      alpha: 0,
      timestampIso: '',
      interpolatedObservations: Object.freeze([]),
    });
  }

  const maxCursor = Math.max(0, frames.length - 1);
  const speed = normalizeTimeline4dSpeed(state.speed);
  const baseRate = Number.isFinite(framesPerSecondAt1x) && framesPerSecondAt1x > 0
    ? framesPerSecondAt1x
    : 1;
  const safeDt = Number.isFinite(deltaSeconds) && deltaSeconds > 0 ? deltaSeconds : 0;

  let nextCursor = clamp(state.cursor, 0, maxCursor);
  let nextPlaying = state.playing && maxCursor > 0;

  if (nextPlaying && safeDt > 0 && maxCursor > 0) {
    const advance = safeDt * baseRate * speed;
    if (nextCursor >= maxCursor && state.loop) {
      nextCursor = advance % maxCursor;
    } else {
      const candidate = nextCursor + advance;
      if (candidate > maxCursor) {
        if (state.loop) {
          nextCursor = candidate % maxCursor;
        } else {
          nextCursor = maxCursor;
          nextPlaying = false;
        }
      } else {
        nextCursor = candidate;
      }
    }
  }

  nextCursor = round6(clamp(nextCursor, 0, maxCursor));
  const lowerIdx = Math.min(maxCursor, Math.floor(nextCursor));
  const upperIdx = Math.min(maxCursor, Math.ceil(nextCursor));
  const alpha = lowerIdx === upperIdx ? 0 : round6(nextCursor - lowerIdx);

  const lowerFrame = frames[lowerIdx]!;
  const upperFrame = frames[upperIdx]!;
  const interpolated = interpolateBetweenFrames(lowerFrame, upperFrame, alpha);

  const nextState: Timeline4dCursorState = Object.freeze({
    frameCount: frames.length,
    cursor: nextCursor,
    playing: nextPlaying,
    speed,
    loop: state.loop,
  });

  return Object.freeze({
    state: nextState,
    lowerFrameIndex: lowerIdx,
    upperFrameIndex: upperIdx,
    alpha,
    timestampIso: interpolated.timestampIso,
    interpolatedObservations: interpolated.interpolatedObservations,
  });
}

// ---------------------------------------------------------------------------
// 3. Vertical Exaggeration Helper (AT-133)
// ---------------------------------------------------------------------------

export const MIN_VERTICAL_EXAGGERATION = 1 as const;
export const MAX_VERTICAL_EXAGGERATION = 10 as const;
export const DEFAULT_VERTICAL_EXAGGERATION = 1 as const;

export function clampVerticalExaggeration(factor: number): number {
  if (!Number.isFinite(factor)) {
    return DEFAULT_VERTICAL_EXAGGERATION;
  }
  return round6(Math.max(MIN_VERTICAL_EXAGGERATION, Math.min(MAX_VERTICAL_EXAGGERATION, factor)));
}

export function applyVerticalExaggerationZ(
  point: SpatialPoint3D,
  factor: number,
  referenceElevationM = 0,
): SpatialPoint3D {
  const safeFactor = clampVerticalExaggeration(factor);
  const safeRef = Number.isFinite(referenceElevationM) ? referenceElevationM : 0;
  const scaledZ = safeRef + (point.z - safeRef) * safeFactor;
  return Object.freeze({
    x: point.x,
    y: point.y,
    z: round6(scaledZ),
  });
}

export function applyVerticalExaggerationToElement(
  element: TwinElement,
  factor: number,
  referenceElevationM = 0,
): TwinElement {
  const safeFactor = clampVerticalExaggeration(factor);
  return Object.freeze({
    ...element,
    position: applyVerticalExaggerationZ(element.position, safeFactor, referenceElevationM),
    dimensions: Object.freeze({
      width: element.dimensions.width,
      depth: element.dimensions.depth,
      height: round6(element.dimensions.height * safeFactor),
    }),
  });
}

// ---------------------------------------------------------------------------
// 4. North Compass Widget Model (AT-133)
// ---------------------------------------------------------------------------

export type CompassCardinalPtBr = 'N' | 'NE' | 'L' | 'SE' | 'S' | 'SO' | 'O' | 'NO';

export interface CompassHeadingModel {
  readonly azimuthRad: number;
  readonly bearingDeg: number;
  readonly bearingExactDeg: number;
  readonly needleRotationDeg: number;
  readonly cardinalPtBr: CompassCardinalPtBr;
  readonly cardinalLabelPtBr: string;
  readonly formattedBearing: string;
}

const COMPASS_SECTORS_PT_BR: readonly Readonly<{
  readonly code: CompassCardinalPtBr;
  readonly label: string;
}>[] = Object.freeze([
  Object.freeze({ code: 'N', label: 'Norte' }),
  Object.freeze({ code: 'NE', label: 'Nordeste' }),
  Object.freeze({ code: 'L', label: 'Leste' }),
  Object.freeze({ code: 'SE', label: 'Sudeste' }),
  Object.freeze({ code: 'S', label: 'Sul' }),
  Object.freeze({ code: 'SO', label: 'Sudoeste' }),
  Object.freeze({ code: 'O', label: 'Oeste' }),
  Object.freeze({ code: 'NO', label: 'Noroeste' }),
]);

/**
 * Converts TwinViewport3D orbit azimuth (radians) into compass heading:
 * - azimuth = 0 -> camera on South (+Z) looking North (-Z): bearing = 0° (N), needleRotationDeg = 0°
 * - azimuth = -PI/2 -> camera on West (-X) looking East (+X): bearing = 90° (L), needleRotationDeg = 270°
 * - azimuth = PI -> camera on North (-Z) looking South (+Z): bearing = 180° (S), needleRotationDeg = 180°
 * - azimuth = +PI/2 -> camera on East (+X) looking West (-X): bearing = 270° (O), needleRotationDeg = 90°
 */
export function computeCompassHeadingFromAzimuth(azimuthRad: number): CompassHeadingModel {
  const safeAzimuth = Number.isFinite(azimuthRad) ? azimuthRad : 0;
  const rawBearing = (((-safeAzimuth * 180) / Math.PI) % 360 + 360) % 360;
  const bearingExactDeg = round6(rawBearing >= 360 ? 0 : rawBearing);
  const bearingDeg = Math.round(bearingExactDeg) % 360;

  const rawNeedle = (360 - bearingExactDeg) % 360;
  const needleRotationDeg = round6(rawNeedle >= 360 ? 0 : rawNeedle);

  const sectorIndex = Math.floor(((bearingExactDeg + 22.5) % 360) / 45);
  const sector = COMPASS_SECTORS_PT_BR[sectorIndex] ?? COMPASS_SECTORS_PT_BR[0]!;

  return Object.freeze({
    azimuthRad: round6(safeAzimuth),
    bearingDeg,
    bearingExactDeg,
    needleRotationDeg,
    cardinalPtBr: sector.code,
    cardinalLabelPtBr: sector.label,
    formattedBearing: `${String(bearingDeg).padStart(3, '0')}° ${sector.code}`,
  });
}

// ---------------------------------------------------------------------------
// 5. 3D Visual Diff Overlay (AT-133)
// ---------------------------------------------------------------------------

export type DiffOverlayColorHex = '#10b981' | '#ef4444' | '#f59e0b';

export const DIFF_OVERLAY_COLORS = Object.freeze({
  added: '#10b981' as const,
  removed: '#ef4444' as const,
  moved: '#f59e0b' as const,
  attributeChanged: '#f59e0b' as const,
});

export interface MovedElementDelta3D {
  readonly elementId: string;
  readonly label: string;
  readonly from: SpatialPoint3D;
  readonly to: SpatialPoint3D;
  readonly dx: number;
  readonly dy: number;
  readonly dz: number;
  readonly distanceM: number;
  readonly overlayHex: '#f59e0b';
}

export interface SceneDiffOverlayMarker {
  readonly elementId: string;
  readonly kind: 'added' | 'removed' | 'moved' | 'attribute_changed';
  readonly colorHex: DiffOverlayColorHex;
  readonly position: SpatialPoint3D;
  readonly label: string;
}

export interface Scene3dDiffOverlaySummary {
  readonly baselineElementCount: number;
  readonly candidateElementCount: number;
  readonly addedCount: number;
  readonly removedCount: number;
  readonly movedCount: number;
  readonly attributeChangedCount: number;
  readonly unchangedCount: number;
  readonly maxDisplacementM: number;
  readonly crsMismatch: boolean;
  readonly hasChanges: boolean;
}

export interface Scene3dDiffOverlayResult {
  readonly baselineProjectId: string;
  readonly candidateProjectId: string;
  readonly addedElementIds: readonly string[];
  readonly removedElementIds: readonly string[];
  readonly movedElements: readonly MovedElementDelta3D[];
  readonly attributeChangedIds: readonly string[];
  readonly unchangedElementIds: readonly string[];
  readonly markers: readonly SceneDiffOverlayMarker[];
  readonly summary: Scene3dDiffOverlaySummary;
}

export interface Scene3dDiffOverlayOptions {
  readonly positionToleranceM?: number;
}

function areElementAttributesEqual(
  base: TwinElement,
  cand: TwinElement,
  tol: number,
): boolean {
  if (
    base.label !== cand.label ||
    base.partitionId !== cand.partitionId ||
    base.family !== cand.family
  ) {
    return false;
  }
  if (
    Math.abs(base.dimensions.width - cand.dimensions.width) > tol ||
    Math.abs(base.dimensions.depth - cand.dimensions.depth) > tol ||
    Math.abs(base.dimensions.height - cand.dimensions.height) > tol
  ) {
    return false;
  }
  const baseKeys = Object.keys(base.attributes);
  const candKeys = Object.keys(cand.attributes);
  if (baseKeys.length !== candKeys.length) {
    return false;
  }
  for (const key of baseKeys) {
    if (!Object.prototype.hasOwnProperty.call(cand.attributes, key)) {
      return false;
    }
    if (base.attributes[key] !== cand.attributes[key]) {
      return false;
    }
  }
  return true;
}

export function compute3dSceneDiffOverlay(
  baseline: TwinProjectSnapshot,
  candidate: TwinProjectSnapshot,
  options?: Scene3dDiffOverlayOptions,
): Scene3dDiffOverlayResult {
  const tol =
    options?.positionToleranceM !== undefined &&
    Number.isFinite(options.positionToleranceM) &&
    options.positionToleranceM >= 0
      ? options.positionToleranceM
      : 1e-4;

  const baseMap = new Map<string, TwinElement>();
  for (const el of baseline.elements) {
    baseMap.set(el.id, el);
  }
  const candMap = new Map<string, TwinElement>();
  for (const el of candidate.elements) {
    candMap.set(el.id, el);
  }

  const allIds = [...new Set<string>([...baseMap.keys(), ...candMap.keys()])].sort((a, b) =>
    a.localeCompare(b),
  );

  const addedElementIds: string[] = [];
  const removedElementIds: string[] = [];
  const movedElements: MovedElementDelta3D[] = [];
  const attributeChangedIds: string[] = [];
  const unchangedElementIds: string[] = [];
  const markers: SceneDiffOverlayMarker[] = [];
  let maxDisplacementM = 0;

  for (const id of allIds) {
    const baseEl = baseMap.get(id);
    const candEl = candMap.get(id);

    if (baseEl === undefined && candEl !== undefined) {
      addedElementIds.push(id);
      markers.push(
        Object.freeze({
          elementId: id,
          kind: 'added',
          colorHex: DIFF_OVERLAY_COLORS.added,
          position: Object.freeze({ ...candEl.position }),
          label: candEl.label,
        }),
      );
      continue;
    }

    if (baseEl !== undefined && candEl === undefined) {
      removedElementIds.push(id);
      markers.push(
        Object.freeze({
          elementId: id,
          kind: 'removed',
          colorHex: DIFF_OVERLAY_COLORS.removed,
          position: Object.freeze({ ...baseEl.position }),
          label: baseEl.label,
        }),
      );
      continue;
    }

    if (baseEl !== undefined && candEl !== undefined) {
      const dx = round6(candEl.position.x - baseEl.position.x);
      const dy = round6(candEl.position.y - baseEl.position.y);
      const dz = round6(candEl.position.z - baseEl.position.z);
      const distanceM = round6(Math.hypot(dx, dy, dz));
      const wasMoved = distanceM > tol;
      const attrChanged = !areElementAttributesEqual(baseEl, candEl, tol);

      if (wasMoved) {
        if (distanceM > maxDisplacementM) {
          maxDisplacementM = distanceM;
        }
        movedElements.push(
          Object.freeze({
            elementId: id,
            label: candEl.label,
            from: Object.freeze({ ...baseEl.position }),
            to: Object.freeze({ ...candEl.position }),
            dx,
            dy,
            dz,
            distanceM,
            overlayHex: DIFF_OVERLAY_COLORS.moved,
          }),
        );
        markers.push(
          Object.freeze({
            elementId: id,
            kind: 'moved',
            colorHex: DIFF_OVERLAY_COLORS.moved,
            position: Object.freeze({ ...candEl.position }),
            label: candEl.label,
          }),
        );
      }

      if (attrChanged) {
        attributeChangedIds.push(id);
        if (!wasMoved) {
          markers.push(
            Object.freeze({
              elementId: id,
              kind: 'attribute_changed',
              colorHex: DIFF_OVERLAY_COLORS.attributeChanged,
              position: Object.freeze({ ...candEl.position }),
              label: candEl.label,
            }),
          );
        }
      }

      if (!wasMoved && !attrChanged) {
        unchangedElementIds.push(id);
      }
    }
  }

  const crsMismatch = baseline.crsEpsg !== candidate.crsEpsg;
  const hasChanges =
    addedElementIds.length > 0 ||
    removedElementIds.length > 0 ||
    movedElements.length > 0 ||
    attributeChangedIds.length > 0 ||
    crsMismatch;

  return Object.freeze({
    baselineProjectId: baseline.projectId,
    candidateProjectId: candidate.projectId,
    addedElementIds: Object.freeze(addedElementIds),
    removedElementIds: Object.freeze(removedElementIds),
    movedElements: Object.freeze(movedElements),
    attributeChangedIds: Object.freeze(attributeChangedIds),
    unchangedElementIds: Object.freeze(unchangedElementIds),
    markers: Object.freeze(markers),
    summary: Object.freeze({
      baselineElementCount: baseline.elements.length,
      candidateElementCount: candidate.elements.length,
      addedCount: addedElementIds.length,
      removedCount: removedElementIds.length,
      movedCount: movedElements.length,
      attributeChangedCount: attributeChangedIds.length,
      unchangedCount: unchangedElementIds.length,
      maxDisplacementM: round6(maxDisplacementM),
      crsMismatch,
      hasChanges,
    }),
  });
}

// ---------------------------------------------------------------------------
// 6. Hydrogeological Well Cross-Section & Technical Figure SVG Exporter (AT-134)
// ---------------------------------------------------------------------------

export type LithologyUnitKind =
  | 'argila'
  | 'areia'
  | 'silte'
  | 'cascalho'
  | 'rocha'
  | 'aterro'
  | 'turfa';

export interface CrossSectionLithologyLayer {
  readonly fromDepthM: number;
  readonly toDepthM: number;
  readonly lithology: LithologyUnitKind;
  readonly label?: string;
}

export interface CrossSectionScreenInterval {
  readonly fromDepthM: number;
  readonly toDepthM: number;
}

export interface CrossSectionAnalyticalCallout {
  readonly substanceLabel: string;
  readonly concentration: number;
  readonly unit: UniversalUnitSymbol;
  readonly status: ThresholdStatus;
  readonly depthM?: number;
  readonly belowDetectionLimit?: boolean;
}

export interface CrossSectionWellColumn {
  readonly wellId: string;
  readonly label: string;
  readonly distanceAlongSectionM: number;
  readonly groundElevationM: number;
  readonly totalDepthM: number;
  readonly waterTableDepthM?: number;
  readonly lithologyLayers: readonly CrossSectionLithologyLayer[];
  readonly screenIntervals?: readonly CrossSectionScreenInterval[];
  readonly callouts?: readonly CrossSectionAnalyticalCallout[];
}

export interface HydrogeologicalCrossSectionOptions {
  readonly projectTitle: string;
  readonly figureCode?: string;
  readonly sectionCode?: string;
  readonly sectionAzimuthDeg?: number;
  readonly crsEpsg?: number;
  readonly crsLabel?: string;
  readonly dateIso?: string;
  readonly payloadSha256?: string;
  readonly verticalExaggeration?: number;
  readonly widthPx?: number;
  readonly heightPx?: number;
  readonly technicalResponsibleNote?: string;
}

interface LithologyStyleSpec {
  readonly labelPtBr: string;
  readonly patternId: string;
  readonly baseHex: string;
  readonly strokeHex: string;
}

const LITHOLOGY_STYLES: Readonly<Record<LithologyUnitKind, LithologyStyleSpec>> = Object.freeze({
  argila: Object.freeze({
    labelPtBr: 'Argila',
    patternId: 'lith-argila',
    baseHex: '#d4a373',
    strokeHex: '#7f5539',
  }),
  areia: Object.freeze({
    labelPtBr: 'Areia',
    patternId: 'lith-areia',
    baseHex: '#f4d35e',
    strokeHex: '#a16207',
  }),
  silte: Object.freeze({
    labelPtBr: 'Silte',
    patternId: 'lith-silte',
    baseHex: '#cbd5e1',
    strokeHex: '#475569',
  }),
  cascalho: Object.freeze({
    labelPtBr: 'Cascalho',
    patternId: 'lith-cascalho',
    baseHex: '#e2c290',
    strokeHex: '#78350f',
  }),
  rocha: Object.freeze({
    labelPtBr: 'Rocha',
    patternId: 'lith-rocha',
    baseHex: '#94a3b8',
    strokeHex: '#334155',
  }),
  aterro: Object.freeze({
    labelPtBr: 'Aterro',
    patternId: 'lith-aterro',
    baseHex: '#d6ccc2',
    strokeHex: '#57534e',
  }),
  turfa: Object.freeze({
    labelPtBr: 'Turfa',
    patternId: 'lith-turfa',
    baseHex: '#8d6e63',
    strokeHex: '#3e2723',
  }),
});

const CALLOUT_STATUS_STYLE: Readonly<
  Record<ThresholdStatus, { readonly bg: string; readonly border: string; readonly text: string; readonly labelPtBr: string }>
> = Object.freeze({
  compliant: Object.freeze({
    bg: '#ecfdf5',
    border: '#10b981',
    text: '#065f46',
    labelPtBr: 'Conforme',
  }),
  alert_vp: Object.freeze({
    bg: '#fffbeb',
    border: '#f59e0b',
    text: '#92400e',
    labelPtBr: 'Alerta (VP)',
  }),
  exceeded_vi: Object.freeze({
    bg: '#fef2f2',
    border: '#ef4444',
    text: '#991b1b',
    labelPtBr: 'Superação (VI)',
  }),
});

function sanitizeText(raw: string, maxLen = 180): string {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (code === 0x09 || code === 0x0a || code === 0x0d || (code >= 0x20 && code !== 0x7f)) {
      out += raw.charAt(i);
    }
  }
  return out.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function escapeXmlSafe(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function safeXml(raw: string, maxLen = 180): string {
  return escapeXmlSafe(sanitizeText(raw, maxLen));
}

function chooseNiceStep(span: number, targetTicks = 5): number {
  if (!Number.isFinite(span) || span <= 0) return 10;
  const rough = span / Math.max(2, targetTicks);
  const magnitude = Math.pow(10, Math.floor(Math.log10(rough)));
  const fraction = rough / magnitude;
  if (fraction <= 1) return magnitude;
  if (fraction <= 2) return 2 * magnitude;
  if (fraction <= 5) return 5 * magnitude;
  return 10 * magnitude;
}

function formatMeterValue(val: number): string {
  if (Math.abs(val - Math.round(val)) < 1e-6) {
    return `${Math.round(val)}`;
  }
  return val.toFixed(1);
}

function formatShortDigest(rawSha256: string | undefined): string {
  if (typeof rawSha256 !== 'string') return 'não selado';
  const cleaned = rawSha256.trim().replace(/[^a-fA-F0-9]/g, '').toLowerCase();
  if (cleaned.length < 8) return 'não selado';
  return cleaned.slice(0, 12);
}

function buildLithologyPatternDefs(): string {
  return [
    '  <defs>',
    `    <pattern id="${LITHOLOGY_STYLES.argila.patternId}" width="14" height="8" patternUnits="userSpaceOnUse">`,
    `      <rect width="14" height="8" fill="${LITHOLOGY_STYLES.argila.baseHex}" />`,
    `      <line x1="1" y1="3" x2="7" y2="3" stroke="${LITHOLOGY_STYLES.argila.strokeHex}" stroke-width="1" />`,
    `      <line x1="8" y1="7" x2="13" y2="7" stroke="${LITHOLOGY_STYLES.argila.strokeHex}" stroke-width="1" />`,
    '    </pattern>',
    `    <pattern id="${LITHOLOGY_STYLES.areia.patternId}" width="10" height="10" patternUnits="userSpaceOnUse">`,
    `      <rect width="10" height="10" fill="${LITHOLOGY_STYLES.areia.baseHex}" />`,
    `      <circle cx="2" cy="2" r="0.9" fill="${LITHOLOGY_STYLES.areia.strokeHex}" />`,
    `      <circle cx="7" cy="5" r="0.9" fill="${LITHOLOGY_STYLES.areia.strokeHex}" />`,
    `      <circle cx="3" cy="8" r="0.9" fill="${LITHOLOGY_STYLES.areia.strokeHex}" />`,
    '    </pattern>',
    `    <pattern id="${LITHOLOGY_STYLES.silte.patternId}" width="12" height="8" patternUnits="userSpaceOnUse">`,
    `      <rect width="12" height="8" fill="${LITHOLOGY_STYLES.silte.baseHex}" />`,
    `      <line x1="1" y1="4" x2="5" y2="4" stroke="${LITHOLOGY_STYLES.silte.strokeHex}" stroke-width="0.9" />`,
    `      <circle cx="9" cy="4" r="0.85" fill="${LITHOLOGY_STYLES.silte.strokeHex}" />`,
    '    </pattern>',
    `    <pattern id="${LITHOLOGY_STYLES.cascalho.patternId}" width="14" height="12" patternUnits="userSpaceOnUse">`,
    `      <rect width="14" height="12" fill="${LITHOLOGY_STYLES.cascalho.baseHex}" />`,
    `      <ellipse cx="4" cy="4" rx="2.4" ry="1.6" fill="none" stroke="${LITHOLOGY_STYLES.cascalho.strokeHex}" stroke-width="0.9" />`,
    `      <ellipse cx="10" cy="9" rx="2.2" ry="1.5" fill="none" stroke="${LITHOLOGY_STYLES.cascalho.strokeHex}" stroke-width="0.9" />`,
    '    </pattern>',
    `    <pattern id="${LITHOLOGY_STYLES.rocha.patternId}" width="16" height="12" patternUnits="userSpaceOnUse">`,
    `      <rect width="16" height="12" fill="${LITHOLOGY_STYLES.rocha.baseHex}" />`,
    `      <path d="M0 6 H16 M8 0 V6 M0 6 V12 M16 6 V12" fill="none" stroke="${LITHOLOGY_STYLES.rocha.strokeHex}" stroke-width="0.9" />`,
    '    </pattern>',
    `    <pattern id="${LITHOLOGY_STYLES.aterro.patternId}" width="12" height="12" patternUnits="userSpaceOnUse">`,
    `      <rect width="12" height="12" fill="${LITHOLOGY_STYLES.aterro.baseHex}" />`,
    `      <path d="M0 12 L12 0 M-3 3 L3 -3 M9 15 L15 9" stroke="${LITHOLOGY_STYLES.aterro.strokeHex}" stroke-width="0.8" />`,
    '    </pattern>',
    `    <pattern id="${LITHOLOGY_STYLES.turfa.patternId}" width="14" height="10" patternUnits="userSpaceOnUse">`,
    `      <rect width="14" height="10" fill="${LITHOLOGY_STYLES.turfa.baseHex}" />`,
    `      <path d="M1 4 Q4 2 7 4 T13 4 M2 8 Q5 6 8 8" fill="none" stroke="${LITHOLOGY_STYLES.turfa.strokeHex}" stroke-width="0.9" />`,
    '    </pattern>',
    '    <pattern id="pat-well-screen" width="8" height="4" patternUnits="userSpaceOnUse">',
    '      <rect width="8" height="4" fill="#ffffff" fill-opacity="0.72" />',
    '      <line x1="0" y1="2" x2="8" y2="2" stroke="#0f172a" stroke-width="1.3" />',
    '    </pattern>',
    '  </defs>',
  ].join('\n');
}

export function renderHydrogeologicalCrossSectionSvg(
  wells: readonly CrossSectionWellColumn[],
  options: HydrogeologicalCrossSectionOptions,
): string {
  const width = Math.round(clamp(options.widthPx ?? 1200, 800, 2400));
  const height = Math.round(clamp(options.heightPx ?? 760, 560, 1600));
  const vertExag = clampVerticalExaggeration(options.verticalExaggeration ?? 1);

  const projectTitle = sanitizeText(options.projectTitle || 'Seção Hidrogeológica', 120);
  const figureCode = sanitizeText(options.figureCode ?? 'FIG-HIDRO-01', 36);
  const sectionCode = sanitizeText(options.sectionCode ?? "Seção A → A'", 48);
  const sectionAzimuthDeg = Math.round(
    (((Number.isFinite(options.sectionAzimuthDeg) ? options.sectionAzimuthDeg! : 90) % 360) + 360) %
      360,
  );
  const epsg = Number.isFinite(options.crsEpsg) ? Math.round(options.crsEpsg!) : 4674;
  const crsLabel = sanitizeText(
    options.crsLabel ?? `SIRGAS 2000 (EPSG:${epsg})`,
    72,
  );
  const ensuredCrsLabel = crsLabel.toUpperCase().includes('SIRGAS')
    ? crsLabel
    : `SIRGAS 2000 · ${crsLabel}`;
  const dateLabel = sanitizeText(options.dateIso ?? '2026-11-24', 32).slice(0, 10) || '2026-11-24';
  const shortDigest = formatShortDigest(options.payloadSha256);
  const isoNotice = sanitizeText(
    options.technicalResponsibleNote ??
      'Autodeclaração Ambiental de 1ª Parte (ISO 14021) · Evidência rastreável · Não substitui ART/TRT/RRT.',
    140,
  );

  // Sort wells strictly along horizontal section distance
  const sortedWells = wells
    .filter(
      (w) =>
        Number.isFinite(w.distanceAlongSectionM) &&
        Number.isFinite(w.groundElevationM) &&
        Number.isFinite(w.totalDepthM) &&
        w.totalDepthM > 0,
    )
    .slice()
    .sort((a, b) => {
      if (a.distanceAlongSectionM !== b.distanceAlongSectionM) {
        return a.distanceAlongSectionM - b.distanceAlongSectionM;
      }
      return a.wellId.localeCompare(b.wellId);
    });

  // Layout coordinates
  const marginLeft = 86;
  const marginRight = 72;
  const headerHeight = 66;
  const footerHeight = 166;
  const plotX = marginLeft;
  const plotY = headerHeight + 36;
  const plotW = width - marginLeft - marginRight;
  const plotH = height - plotY - footerHeight - 46;

  // Domain ranges
  let minDist = 0;
  let maxDist = 100;
  let maxElev = 100;
  let minElev = 80;

  if (sortedWells.length > 0) {
    const firstDist = sortedWells[0]!.distanceAlongSectionM;
    const lastDist = sortedWells[sortedWells.length - 1]!.distanceAlongSectionM;
    const rawSpan = Math.max(10, lastDist - firstDist);
    const padDist = rawSpan * 0.14;
    minDist = Math.max(0, firstDist - padDist);
    maxDist = lastDist + padDist;

    let hi = Number.NEGATIVE_INFINITY;
    let lo = Number.POSITIVE_INFINITY;
    for (const w of sortedWells) {
      hi = Math.max(hi, w.groundElevationM);
      lo = Math.min(lo, w.groundElevationM - w.totalDepthM);
    }
    const elevSpan = Math.max(4, hi - lo);
    maxElev = hi + elevSpan * 0.18;
    minElev = lo - elevSpan * 0.12;
  }

  const distSpan = Math.max(1, maxDist - minDist);
  const elevSpan = Math.max(1, maxElev - minElev);

  const mapX = (distM: number): number =>
    round6(plotX + ((distM - minDist) / distSpan) * plotW);
  const mapY = (elevM: number): number =>
    round6(plotY + ((maxElev - elevM) / elevSpan) * plotH);

  // Horizontal & vertical gridlines
  const xStep = chooseNiceStep(distSpan, 6);
  const yStep = chooseNiceStep(elevSpan, 5);
  const gridParts: string[] = [];

  const firstXTick = Math.ceil(minDist / xStep) * xStep;
  for (let d = firstXTick; d <= maxDist + 1e-6; d += xStep) {
    const px = mapX(d);
    gridParts.push(
      `    <line x1="${px}" y1="${plotY}" x2="${px}" y2="${plotY + plotH}" stroke="#e2e8f0" stroke-width="1" />`,
      `    <line x1="${px}" y1="${plotY + plotH}" x2="${px}" y2="${plotY + plotH + 6}" stroke="#334155" stroke-width="1.2" />`,
      `    <text x="${px}" y="${plotY + plotH + 20}" text-anchor="middle" fill="#334155" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="11">${escapeXmlSafe(formatMeterValue(d))} m</text>`,
    );
  }

  const topGroundRef =
    sortedWells.length > 0
      ? sortedWells.reduce((acc, w) => Math.max(acc, w.groundElevationM), Number.NEGATIVE_INFINITY)
      : maxElev;

  const firstYTick = Math.ceil(minElev / yStep) * yStep;
  for (let z = firstYTick; z <= maxElev + 1e-6; z += yStep) {
    const py = mapY(z);
    const relDepth = Math.max(0, topGroundRef - z);
    gridParts.push(
      `    <line x1="${plotX}" y1="${py}" x2="${plotX + plotW}" y2="${py}" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="4 3" />`,
      `    <line x1="${plotX - 6}" y1="${py}" x2="${plotX}" y2="${py}" stroke="#334155" stroke-width="1.2" />`,
      `    <text x="${plotX - 10}" y="${round6(py + 4)}" text-anchor="end" fill="#334155" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="11">${escapeXmlSafe(formatMeterValue(z))}</text>`,
      `    <text x="${plotX + plotW + 10}" y="${round6(py + 4)}" text-anchor="start" fill="#64748b" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10">-${escapeXmlSafe(formatMeterValue(relDepth))} m</text>`,
    );
  }

  // Topographic surface profile & subsurface polygon
  const surfaceParts: string[] = [];
  const waterTableParts: string[] = [];
  const boreholeParts: string[] = [];
  const calloutParts: string[] = [];
  const usedLithologies = new Set<LithologyUnitKind>();

  if (sortedWells.length > 0) {
    const surfacePts = sortedWells.map((w) => ({
      x: mapX(w.distanceAlongSectionM),
      y: mapY(w.groundElevationM),
    }));
    const firstPt = surfacePts[0]!;
    const lastPt = surfacePts[surfacePts.length - 1]!;
    const extendedSurface = [
      { x: plotX, y: firstPt.y },
      ...surfacePts,
      { x: plotX + plotW, y: lastPt.y },
    ];
    const polyPts = [
      ...extendedSurface.map((p) => `${p.x},${p.y}`),
      `${plotX + plotW},${plotY + plotH}`,
      `${plotX},${plotY + plotH}`,
    ].join(' ');
    const linePts = extendedSurface.map((p) => `${p.x},${p.y}`).join(' ');

    surfaceParts.push(
      `    <polygon points="${polyPts}" fill="#f8fafc" fill-opacity="0.92" />`,
      `    <polyline points="${linePts}" fill="none" stroke="#1e293b" stroke-width="2.4" stroke-linejoin="round" data-ecbyts-layer="topographic-profile" />`,
    );

    // Water table / potentiometric surface line
    const wtPts: { readonly x: number; readonly y: number; readonly elevM: number }[] = [];
    for (const w of sortedWells) {
      if (w.waterTableDepthM !== undefined && Number.isFinite(w.waterTableDepthM) && w.waterTableDepthM >= 0) {
        const wtElev = w.groundElevationM - w.waterTableDepthM;
        wtPts.push({
          x: mapX(w.distanceAlongSectionM),
          y: mapY(wtElev),
          elevM: wtElev,
        });
      }
    }

    if (wtPts.length >= 2) {
      const wtPolyline = wtPts.map((p) => `${p.x},${p.y}`).join(' ');
      waterTableParts.push(
        `    <polyline points="${wtPolyline}" fill="none" stroke="#0284c7" stroke-width="2.2" stroke-dasharray="8 4" data-ecbyts-layer="water-table-line" />`,
      );
    } else if (wtPts.length === 1) {
      const p = wtPts[0]!;
      waterTableParts.push(
        `    <line x1="${round6(p.x - 32)}" y1="${p.y}" x2="${round6(p.x + 32)}" y2="${p.y}" stroke="#0284c7" stroke-width="2.2" stroke-dasharray="8 4" data-ecbyts-layer="water-table-line" />`,
      );
    }

    for (const p of wtPts) {
      waterTableParts.push(
        `    <polygon points="${round6(p.x - 6)},${round6(p.y - 7)} ${round6(p.x + 6)},${round6(p.y - 7)} ${p.x},${p.y}" fill="#0284c7" />`,
      );
    }

    // Borehole columns with stratigraphic lithology fills, screened intervals, and concentration callouts
    const colWidth = Math.max(22, Math.min(34, Math.floor(plotW / Math.max(6, sortedWells.length * 4))));
    const halfCol = colWidth * 0.5;

    for (const w of sortedWells) {
      const cx = mapX(w.distanceAlongSectionM);
      const topY = mapY(w.groundElevationM);
      const botY = mapY(w.groundElevationM - w.totalDepthM);
      const colH = Math.max(4, botY - topY);

      boreholeParts.push(
        `    <g data-ecbyts-well-id="${safeXml(w.wellId, 48)}">`,
        `      <rect x="${round6(cx - halfCol)}" y="${topY}" width="${colWidth}" height="${round6(colH)}" fill="#ffffff" stroke="#0f172a" stroke-width="1.5" />`,
      );

      for (const layer of w.lithologyLayers) {
        if (
          !Number.isFinite(layer.fromDepthM) ||
          !Number.isFinite(layer.toDepthM) ||
          layer.toDepthM <= layer.fromDepthM
        ) {
          continue;
        }
        const fromD = clamp(layer.fromDepthM, 0, w.totalDepthM);
        const toD = clamp(layer.toDepthM, fromD, w.totalDepthM);
        if (toD <= fromD) continue;
        const style = LITHOLOGY_STYLES[layer.lithology] ?? LITHOLOGY_STYLES.silte;
        usedLithologies.add(layer.lithology);
        const lyTop = mapY(w.groundElevationM - fromD);
        const lyBot = mapY(w.groundElevationM - toD);
        const lyH = Math.max(1, lyBot - lyTop);
        boreholeParts.push(
          `      <rect x="${round6(cx - halfCol + 0.8)}" y="${lyTop}" width="${round6(colWidth - 1.6)}" height="${round6(lyH)}" fill="url(#${style.patternId})" stroke="#334155" stroke-width="0.6" data-ecbyts-lithology="${escapeXmlSafe(layer.lithology)}" />`,
        );
      }

      // Screened intervals (intervalo filtrante)
      if (w.screenIntervals !== undefined) {
        for (const scr of w.screenIntervals) {
          if (
            !Number.isFinite(scr.fromDepthM) ||
            !Number.isFinite(scr.toDepthM) ||
            scr.toDepthM <= scr.fromDepthM
          ) {
            continue;
          }
          const fromD = clamp(scr.fromDepthM, 0, w.totalDepthM);
          const toD = clamp(scr.toDepthM, fromD, w.totalDepthM);
          if (toD <= fromD) continue;
          const syTop = mapY(w.groundElevationM - fromD);
          const syBot = mapY(w.groundElevationM - toD);
          const syH = Math.max(2, syBot - syTop);
          boreholeParts.push(
            `      <rect x="${round6(cx - halfCol - 3)}" y="${syTop}" width="5" height="${round6(syH)}" fill="url(#pat-well-screen)" stroke="#0f172a" stroke-width="0.9" data-ecbyts-screen-interval="true" />`,
            `      <rect x="${round6(cx + halfCol - 2)}" y="${syTop}" width="5" height="${round6(syH)}" fill="url(#pat-well-screen)" stroke="#0f172a" stroke-width="0.9" data-ecbyts-screen-interval="true" />`,
          );
        }
      }

      // Wellhead cap & label
      boreholeParts.push(
        `      <rect x="${round6(cx - halfCol - 4)}" y="${round6(topY - 5)}" width="${round6(colWidth + 8)}" height="5" rx="1.5" fill="#0f172a" />`,
        `      <text x="${cx}" y="${round6(topY - 12)}" text-anchor="middle" fill="#0f172a" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="12" font-weight="700">${safeXml(w.label || w.wellId, 28)}</text>`,
        `      <text x="${cx}" y="${round6(botY + 13)}" text-anchor="middle" fill="#475569" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10">Prof. ${escapeXmlSafe(formatMeterValue(w.totalDepthM))} m</text>`,
        '    </g>',
      );

      // Analytical concentration callouts color-coded by status
      if (w.callouts !== undefined && w.callouts.length > 0) {
        const placeRight = cx < plotX + plotW * 0.72;
        for (let idx = 0; idx < w.callouts.length; idx += 1) {
          const callout = w.callouts[idx]!;
          if (!Number.isFinite(callout.concentration)) continue;
          const st = CALLOUT_STATUS_STYLE[callout.status] ?? CALLOUT_STATUS_STYLE.compliant;
          const anchorDepth =
            callout.depthM !== undefined && Number.isFinite(callout.depthM)
              ? clamp(callout.depthM, 0, w.totalDepthM)
              : Math.min(w.totalDepthM * 0.5, (w.waterTableDepthM ?? w.totalDepthM * 0.4) + idx * 1.4);
          const ay = round6(mapY(w.groundElevationM - anchorDepth) + idx * 24);
          const clampedY = clamp(ay, plotY + 18, plotY + plotH - 22);
          const prefix = callout.belowDetectionLimit === true ? '<LD ' : '';
          const valueStr = `${sanitizeText(callout.substanceLabel, 18)}: ${prefix}${callout.concentration} ${callout.unit}`;
          const badgeW = Math.min(188, Math.max(96, valueStr.length * 6.5 + 18));
          const bx = placeRight ? round6(cx + halfCol + 14) : round6(cx - halfCol - 14 - badgeW);
          const lineX2 = placeRight ? bx : round6(bx + badgeW);

          calloutParts.push(
            `    <g data-ecbyts-callout-status="${escapeXmlSafe(callout.status)}">`,
            `      <line x1="${round6(placeRight ? cx + halfCol : cx - halfCol)}" y1="${clampedY}" x2="${lineX2}" y2="${clampedY}" stroke="${st.border}" stroke-width="1.3" />`,
            `      <rect x="${bx}" y="${round6(clampedY - 10)}" width="${round6(badgeW)}" height="20" rx="4" fill="${st.bg}" stroke="${st.border}" stroke-width="1.4" />`,
            `      <text x="${round6(bx + 7)}" y="${round6(clampedY + 4)}" fill="${st.text}" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10.5" font-weight="600">${escapeXmlSafe(valueStr)}</text>`,
            '    </g>',
          );
        }
      }
    }
  } else {
    boreholeParts.push(
      `    <text x="${round6(plotX + plotW * 0.5)}" y="${round6(plotY + plotH * 0.5)}" text-anchor="middle" fill="#64748b" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="14">Nenhum poço com coluna estratigráfica informado para esta seção.</text>`,
    );
  }

  // Ensure default legend entries appear even when empty
  if (usedLithologies.size === 0) {
    usedLithologies.add('argila');
    usedLithologies.add('areia');
    usedLithologies.add('silte');
    usedLithologies.add('rocha');
  }

  // Footer: Graphical Scale Bar + Legend + Engineering Title Block (SIRGAS 2000)
  const footerY = height - footerHeight;
  const legendX = 24;
  const legendW = Math.round((width - 48) * 0.56);
  const titleBlockX = legendX + legendW + 14;
  const titleBlockW = width - 24 - titleBlockX;

  // Graphical scale bar (nice rounded horizontal meters)
  const scaleStepM = chooseNiceStep(distSpan * 0.22, 2);
  const scaleTotalM = scaleStepM * 2;
  const scaleBarPx = Math.max(80, Math.min(200, Math.round((scaleTotalM / distSpan) * plotW)));
  const halfScalePx = round6(scaleBarPx * 0.5);
  const scaleX = legendX + 16;
  const scaleY = footerY + 26;

  // Build legend items
  const legendItems: string[] = [];
  const lithList = [...usedLithologies];
  let lx = legendX + 16;
  let ly = footerY + 72;
  for (let i = 0; i < lithList.length; i += 1) {
    const kind = lithList[i]!;
    const st = LITHOLOGY_STYLES[kind];
    if (lx + 115 > legendX + legendW - 12) {
      lx = legendX + 16;
      ly += 22;
    }
    legendItems.push(
      `    <rect x="${lx}" y="${ly - 10}" width="18" height="12" fill="url(#${st.patternId})" stroke="#334155" stroke-width="0.8" />`,
      `    <text x="${lx + 24}" y="${ly}" fill="#1e293b" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="11">${escapeXmlSafe(st.labelPtBr)}</text>`,
    );
    lx += 96;
  }

  // Status & hydro legend row
  const statusRowY = footerY + 124;
  const hydroLegend = [
    `    <rect x="${legendX + 16}" y="${statusRowY - 10}" width="18" height="12" fill="url(#pat-well-screen)" stroke="#0f172a" stroke-width="0.9" />`,
    `    <text x="${legendX + 40}" y="${statusRowY}" fill="#1e293b" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="10.5">Filtro</text>`,
    `    <line x1="${legendX + 94}" y1="${statusRowY - 4}" x2="${legendX + 118}" y2="${statusRowY - 4}" stroke="#0284c7" stroke-width="2.2" stroke-dasharray="6 3" />`,
    `    <text x="${legendX + 124}" y="${statusRowY}" fill="#0369a1" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="10.5">Nível d&apos;Água (NA)</text>`,
    `    <circle cx="${legendX + 248}" cy="${statusRowY - 4}" r="5" fill="#10b981" />`,
    `    <text x="${legendX + 258}" y="${statusRowY}" fill="#065f46" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="10.5">Conforme</text>`,
    `    <circle cx="${legendX + 332}" cy="${statusRowY - 4}" r="5" fill="#f59e0b" />`,
    `    <text x="${legendX + 342}" y="${statusRowY}" fill="#92400e" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="10.5">Alerta (VP)</text>`,
    `    <circle cx="${legendX + 422}" cy="${statusRowY - 4}" r="5" fill="#ef4444" />`,
    `    <text x="${legendX + 432}" y="${statusRowY}" fill="#991b1b" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="10.5">Superação (VI)</text>`,
  ].join('\n');

  // North Arrow widget in header right
  const northCx = width - 64;
  const northCy = 42;
  const northRot = round6(-sectionAzimuthDeg);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${safeXml(`${projectTitle} — ${sectionCode}`, 140)}">`,
    `  <title>${safeXml(`${projectTitle} (${sectionCode})`, 140)}</title>`,
    `  <desc>${safeXml(`Perfil hidrogeológico técnico ${sectionCode} em ${ensuredCrsLabel}`, 160)}</desc>`,
    buildLithologyPatternDefs(),
    `  <rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff" />`,
    `  <rect x="12" y="12" width="${width - 24}" height="${height - 24}" fill="none" stroke="#0f172a" stroke-width="2" />`,
    `  <rect x="14" y="14" width="${width - 28}" height="${headerHeight - 6}" fill="#f8fafc" />`,
    `  <line x1="12" y1="${headerHeight + 8}" x2="${width - 12}" y2="${headerHeight + 8}" stroke="#cbd5e1" stroke-width="1.2" />`,
    // Header text
    `  <text x="28" y="39" fill="#0f172a" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="19" font-weight="700">${safeXml(projectTitle, 92)}</text>`,
    `  <text x="28" y="59" fill="#475569" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="12.5">${safeXml(`${figureCode} · ${sectionCode} · Azimute ${sectionAzimuthDeg}° · Exagero Vertical ${vertExag}x`, 120)}</text>`,
    // North Orientation Indicator (North Arrow)
    `  <g data-ecbyts-north-arrow="true" transform="translate(${northCx}, ${northCy})">`,
    '    <circle cx="0" cy="0" r="22" fill="#ffffff" stroke="#0f172a" stroke-width="1.3" />',
    `    <g transform="rotate(${northRot})">`,
    '      <polygon points="0,-16 5,4 0,0 -5,4" fill="#0f172a" />',
    '      <polygon points="0,16 4,4 0,0 -4,4" fill="#cbd5e1" stroke="#334155" stroke-width="0.6" />',
    '    </g>',
    `    <text x="0" y="-24" text-anchor="middle" fill="#0f172a" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="10" font-weight="700">N</text>`,
    `    <text x="-38" y="4" text-anchor="end" fill="#334155" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10.5" font-weight="700">A → A&apos;</text>`,
    '  </g>',
    // Section end markers A and A'
    `  <rect x="${plotX - 14}" y="${plotY - 24}" width="24" height="18" rx="3" fill="#0f172a" />`,
    `  <text x="${plotX - 2}" y="${plotY - 11}" text-anchor="middle" fill="#ffffff" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="11" font-weight="700">A</text>`,
    `  <rect x="${plotX + plotW - 10}" y="${plotY - 24}" width="26" height="18" rx="3" fill="#0f172a" />`,
    `  <text x="${plotX + plotW + 3}" y="${plotY - 11}" text-anchor="middle" fill="#ffffff" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="11" font-weight="700">A&apos;</text>`,
    // Main plot frame & grid
    `  <rect x="${plotX}" y="${plotY}" width="${plotW}" height="${plotH}" fill="#ffffff" stroke="#334155" stroke-width="1.5" />`,
    '  <g data-ecbyts-layer="grid-and-axes">',
    ...gridParts,
    `    <text x="${round6(plotX + plotW * 0.5)}" y="${plotY + plotH + 38}" text-anchor="middle" fill="#0f172a" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="12" font-weight="600">Distância Horizontal ao Longo da Seção A → A&apos; (m)</text>`,
    `    <text x="26" y="${round6(plotY + plotH * 0.5)}" text-anchor="middle" fill="#0f172a" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="12" font-weight="600" transform="rotate(-90 26 ${round6(plotY + plotH * 0.5)})">Elevação (m)</text>`,
    `    <text x="${width - 20}" y="${round6(plotY + plotH * 0.5)}" text-anchor="middle" fill="#64748b" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="11" transform="rotate(90 ${width - 20} ${round6(plotY + plotH * 0.5)})">Profundidade Relativa (m)</text>`,
    '  </g>',
    // Profile, water table, boreholes, callouts
    '  <g data-ecbyts-layer="stratigraphy-and-wells">',
    ...surfaceParts,
    ...waterTableParts,
    ...boreholeParts,
    ...calloutParts,
    '  </g>',
    // Footer Left: Scale Bar + Legend
    `  <g data-ecbyts-legend="true">`,
    `    <rect x="${legendX}" y="${footerY}" width="${legendW}" height="${footerHeight - 18}" rx="6" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.2" />`,
    `    <text x="${scaleX}" y="${footerY + 18}" fill="#0f172a" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="11.5" font-weight="700">Escala Gráfica Horizontal &amp; Legenda</text>`,
    `    <g data-ecbyts-scale-bar="true">`,
    `      <rect x="${scaleX}" y="${scaleY}" width="${halfScalePx}" height="7" fill="#0f172a" stroke="#0f172a" stroke-width="1" />`,
    `      <rect x="${round6(scaleX + halfScalePx)}" y="${scaleY}" width="${halfScalePx}" height="7" fill="#ffffff" stroke="#0f172a" stroke-width="1" />`,
    `      <text x="${scaleX}" y="${scaleY + 19}" fill="#334155" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10">0</text>`,
    `      <text x="${round6(scaleX + halfScalePx)}" y="${scaleY + 19}" text-anchor="middle" fill="#334155" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10">${escapeXmlSafe(formatMeterValue(scaleStepM))} m</text>`,
    `      <text x="${round6(scaleX + scaleBarPx)}" y="${scaleY + 19}" text-anchor="end" fill="#334155" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10">${escapeXmlSafe(formatMeterValue(scaleTotalM))} m</text>`,
    `      <text x="${round6(scaleX + scaleBarPx + 14)}" y="${scaleY + 8}" fill="#475569" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10">EV: ${vertExag}x</text>`,
    '    </g>',
    ...legendItems,
    hydroLegend,
    '  </g>',
    // Footer Right: Engineering Title Block (SIRGAS 2000 + ISO 14021)
    `  <g data-ecbyts-title-block="true">`,
    `    <rect x="${titleBlockX}" y="${footerY}" width="${titleBlockW}" height="${footerHeight - 18}" rx="6" fill="#f8fafc" stroke="#0f172a" stroke-width="1.4" />`,
    `    <rect x="${titleBlockX}" y="${footerY}" width="${titleBlockW}" height="24" rx="5" fill="#0f172a" />`,
    `    <text x="${titleBlockX + 12}" y="${footerY + 16}" fill="#ffffff" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="11.5" font-weight="700">CARIMBO TÉCNICO · ${safeXml(figureCode, 24)}</text>`,
    `    <text x="${titleBlockX + 12}" y="${footerY + 42}" fill="#0f172a" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="12" font-weight="700">${safeXml(projectTitle, 52)}</text>`,
    `    <text x="${titleBlockX + 12}" y="${footerY + 62}" fill="#334155" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10.5">Datum / CRS: ${safeXml(ensuredCrsLabel, 48)}</text>`,
    `    <text x="${titleBlockX + 12}" y="${footerY + 80}" fill="#334155" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10.5">Data: ${safeXml(dateLabel, 16)} · Digest SHA-256: ${safeXml(shortDigest, 16)}</text>`,
    `    <line x1="${titleBlockX + 10}" y1="${footerY + 92}" x2="${titleBlockX + titleBlockW - 10}" y2="${footerY + 92}" stroke="#cbd5e1" stroke-width="1" />`,
    `    <text x="${titleBlockX + 12}" y="${footerY + 110}" fill="#0f766e" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="10" font-weight="600">${safeXml(isoNotice, 92)}</text>`,
    `    <text x="${titleBlockX + 12}" y="${footerY + 128}" fill="#64748b" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="9.5">ecbyts · ISO 14021 (1ª parte) · AGPL-3.0-only</text>`,
    '  </g>',
    '</svg>',
  ].join('\n');
}

/**
 * Convenience adapter projecting monitoring wells from a TwinProjectSnapshot into ordered
 * CrossSectionWellColumn records ready for renderHydrogeologicalCrossSectionSvg.
 */
export function buildCrossSectionWellColumnsFromSnapshot(
  snapshot: TwinProjectSnapshot,
  verdicts: readonly ObservationVerdict[] = [],
): readonly CrossSectionWellColumn[] {
  const wells = snapshot.elements
    .filter((el) => el.family === 'monitoring_well')
    .slice()
    .sort((a, b) => {
      if (a.position.x !== b.position.x) return a.position.x - b.position.x;
      return a.id.localeCompare(b.id);
    });

  if (wells.length === 0) return Object.freeze([]);

  const origin = wells[0]!.position;
  const verdictByObs = new Map<string, ObservationVerdict>();
  for (const v of verdicts) {
    verdictByObs.set(v.observationId, v);
  }

  return Object.freeze(
    wells.map((well) => {
      const distM = round6(
        Math.hypot(well.position.x - origin.x, well.position.y - origin.y),
      );
      const totalDepthM = Math.max(4, Math.abs(well.dimensions.height) || 12);
      const rawWaterDepth = well.attributes['waterTableDepthM'];
      const waterTableDepthM =
        typeof rawWaterDepth === 'number' && Number.isFinite(rawWaterDepth) && rawWaterDepth >= 0
          ? rawWaterDepth
          : round6(totalDepthM * 0.35);

      const obsForWell = snapshot.observations.filter((o) => o.elementId === well.id);
      const callouts: CrossSectionAnalyticalCallout[] = obsForWell.slice(0, 3).map((obs) => {
        const verdict = verdictByObs.get(obs.id);
        return Object.freeze({
          substanceLabel: verdict?.substanceName ?? obs.substanceKey,
          concentration: obs.concentration,
          unit: obs.unit,
          status: verdict?.status ?? 'compliant',
          belowDetectionLimit: obs.belowDetectionLimit === true,
        });
      });

      const lithLayers: CrossSectionLithologyLayer[] = [
        Object.freeze({ fromDepthM: 0, toDepthM: round6(totalDepthM * 0.28), lithology: 'argila' }),
        Object.freeze({
          fromDepthM: round6(totalDepthM * 0.28),
          toDepthM: round6(totalDepthM * 0.72),
          lithology: 'areia',
        }),
        Object.freeze({
          fromDepthM: round6(totalDepthM * 0.72),
          toDepthM: round6(totalDepthM),
          lithology: 'silte',
        }),
      ];

      return Object.freeze({
        wellId: well.id,
        label: well.label,
        distanceAlongSectionM: distM,
        groundElevationM: round6(well.position.z),
        totalDepthM: round6(totalDepthM),
        waterTableDepthM,
        lithologyLayers: Object.freeze(lithLayers),
        screenIntervals: Object.freeze([
          Object.freeze({
            fromDepthM: round6(totalDepthM * 0.45),
            toDepthM: round6(totalDepthM * 0.85),
          }),
        ]),
        callouts: Object.freeze(callouts),
      });
    }),
  );
}
