// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-013).

import type { TwinElement } from '../contracts/types.ts';

/**
 * Operating locomotion modes for first-person local site inspection.
 * - `'walk'`: Ground-locked pedestrian inspection (elevation = terrain + eyeHeightM).
 * - `'drone'`: Free 3D aerial inspection bounded by terrain clearance and altitude ceiling.
 */
export type LocalViewMode = 'walk' | 'drone';

/**
 * Optional on-demand plugins preserved at 0 B boot cost (EX-04).
 */
export type LocalViewPluginId = 'drone' | 'solar' | 'pointer_lock';

export type LocalViewErrorCode =
  | 'INVALID_POSE'
  | 'INVALID_COMMAND'
  | 'INVALID_OBSTACLE'
  | 'INVALID_DELTA_TIME'
  | 'INVALID_SOLAR_INPUT'
  | 'PLUGIN_NOT_ENABLED'
  | 'POINTER_LOCK_UNAVAILABLE';

export class LocalViewError extends Error {
  public readonly code: LocalViewErrorCode;

  constructor(code: LocalViewErrorCode, message: string) {
    super(message);
    this.name = 'LocalViewError';
    this.code = code;
  }
}

export interface Vec3D {
  /** Easting component (+X = East, meters or unit direction). */
  readonly x: number;
  /** Northing component (+Y = North, meters or unit direction). */
  readonly y: number;
  /** Elevation / vertical component (+Z = Up, meters or unit direction). */
  readonly z: number;
}

/**
 * Axis-aligned bounding box obstacle in ENU coordinates (x = East, y = North, z = Elevation).
 */
export interface AabbObstacle {
  readonly id: string;
  readonly label?: string;
  readonly category?: 'wall' | 'tank' | 'dam' | 'building' | 'equipment' | 'generic';
  readonly minX: number;
  readonly minY: number;
  readonly minZ: number;
  readonly maxX: number;
  readonly maxY: number;
  readonly maxZ: number;
}

/**
 * First-person camera pose in ENU meters (x = East, y = North, z = Elevation).
 * - `yawRad = 0` faces True North (+Y); `+PI/2` faces East (+X) (clockwise azimuth).
 * - `pitchRad` is clamped to `[-1.48, +1.48]` rad to prevent gimbal lock.
 */
export interface LocalCameraPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yawRad: number;
  readonly pitchRad: number;
  readonly eyeHeightM: number;
}

export interface MovementCommand {
  readonly mode: LocalViewMode;
  /** Forward/backward scalar in [-1, 1] (+ = forward, - = backward). */
  readonly forward?: number;
  /** Lateral strafe scalar in [-1, 1] (+ = right, - = left). */
  readonly strafe?: number;
  /** Vertical throttle in [-1, 1] for drone mode (+ = ascend, - = descend). */
  readonly vertical?: number;
  /** Convenience boolean flag to ascend in drone mode when `vertical` is omitted. */
  readonly ascend?: boolean;
  /** Convenience boolean flag to descend in drone mode when `vertical` is omitted. */
  readonly descend?: boolean;
  /** Incremental yaw delta in radians (+ = turn right / clockwise). */
  readonly deltaYawRad?: number;
  /** Incremental pitch delta in radians (+ = look upward). */
  readonly deltaPitchRad?: number;
  /** Horizontal speed in m/s (defaults: 4.5 walk, 14.0 drone). */
  readonly speedMps?: number;
  /** Vertical speed in m/s for drone mode (default: 8.0). */
  readonly verticalSpeedMps?: number;
  /** Speed multiplier (default: 1.0, must be positive). */
  readonly speedMultiplier?: number;
  /** Maximum drone altitude above terrain in meters (default: 250.0). */
  readonly maxAltitudeM?: number;
  /** Minimum clearance from terrain and obstacles in drone mode in meters (default: 0.5). */
  readonly minClearanceM?: number;
  /** Observer horizontal collision radius in walk mode in meters (default: 0.35). */
  readonly observerRadiusM?: number;
  /** When true in drone mode, forward thrust aligns with 3D pitch instead of staying level. */
  readonly pitchAlignedFlight?: boolean;
}

export type TerrainElevationFn = (x: number, y: number) => number;

export interface LocalViewStepResult {
  readonly pose: LocalCameraPose;
  readonly mode: LocalViewMode;
  readonly terrainElevationM: number;
  readonly altitudeAboveTerrainM: number;
  readonly collided: boolean;
  readonly collidedObstacleIds: readonly string[];
  readonly slidAxes: readonly ('x' | 'y' | 'z')[];
  readonly clampedToCeiling: boolean;
  readonly clampedToFloor: boolean;
  readonly pitchClamped: boolean;
  readonly displacementM: number;
}

export interface SunPositionResult {
  readonly latitudeDeg: number;
  readonly longitudeDeg: number;
  readonly utcIso: string;
  /** Solar elevation angle above horizon in degrees ([-90, +90]; > 0 = daylight). */
  readonly elevationDeg: number;
  /** Solar elevation angle above horizon in radians ([-PI/2, +PI/2]). */
  readonly elevationRad: number;
  /** Solar azimuth clockwise from True North in degrees ([0, 360)). */
  readonly azimuthDeg: number;
  /** Solar azimuth clockwise from True North in radians ([0, 2*PI)). */
  readonly azimuthRad: number;
  /** Unit direction vector pointing toward the Sun in ENU coordinates (dx = East, dy = North, dz = Up). */
  readonly dx: number;
  readonly dy: number;
  readonly dz: number;
  /** Solar declination angle in degrees (approx [-23.44, +23.44]). */
  readonly declinationDeg: number;
  /** Local solar hour angle in degrees ([-180, +180]; 0 at solar noon). */
  readonly hourAngleDeg: number;
  /** True when the solar disk center is above the horizon (elevationDeg > 0). */
  readonly isDaylight: boolean;
  /** Coarse sky phase for lighting and shadow scheduling. */
  readonly lightingPhase: 'day' | 'twilight' | 'night';
}

export interface LocalViewPluginCapabilities {
  readonly drone: {
    readonly loaded: boolean;
    readonly active: boolean;
    readonly maxAltitudeM: number;
    readonly minClearanceM: number;
  };
  readonly solar: {
    readonly loaded: boolean;
    readonly active: boolean;
    readonly lastComputedUtcIso: string | null;
  };
  readonly pointerLock: {
    readonly loaded: boolean;
    readonly active: boolean;
    readonly locked: boolean;
    readonly sensitivityRadPerPx: number;
    readonly invertY: boolean;
  };
}

export interface PointerLockOptions {
  readonly sensitivityRadPerPx?: number;
  readonly invertY?: boolean;
}

export interface PointerLockState {
  readonly locked: boolean;
  readonly sensitivityRadPerPx: number;
  readonly invertY: boolean;
  readonly totalEventsProcessed: number;
}

/**
 * Pure adapter contract for integrating Pointer Lock without coupling the math core to DOM/WebGL.
 */
export interface PointerLockHostAdapter {
  readonly isSupported: () => boolean;
  readonly requestLock: () => boolean | Promise<boolean>;
  readonly releaseLock: () => void;
}

export interface PointerLockDeltaResult {
  readonly pose: LocalCameraPose;
  readonly pitchClamped: boolean;
}

export interface PointerLockPlugin {
  readonly id: 'pointer_lock';
  lock(adapter?: PointerLockHostAdapter): Promise<boolean>;
  unlock(adapter?: PointerLockHostAdapter): void;
  applyDelta(pose: LocalCameraPose, deltaX: number, deltaY: number): PointerLockDeltaResult;
  configure(options: PointerLockOptions): PointerLockState;
  getState(): PointerLockState;
}

export interface DronePluginOptions {
  readonly maxAltitudeM?: number;
  readonly minClearanceM?: number;
  readonly speedMps?: number;
  readonly verticalSpeedMps?: number;
}

export interface DronePlugin {
  readonly id: 'drone';
  readonly maxAltitudeM: number;
  readonly minClearanceM: number;
  readonly speedMps: number;
  readonly verticalSpeedMps: number;
  step(
    pose: LocalCameraPose,
    cmd: Omit<MovementCommand, 'mode'>,
    obstacles: readonly AabbObstacle[],
    terrainElevationFn?: TerrainElevationFn,
    dtSec?: number,
  ): LocalViewStepResult;
}

export interface SolarPluginOptions {
  readonly latitudeDeg?: number;
  readonly longitudeDeg?: number;
}

export interface SolarPlugin {
  readonly id: 'solar';
  compute(latitudeDeg: number, longitudeDeg: number, utcIso: string): SunPositionResult;
  computeAtSite(utcIso: string): SunPositionResult;
  getLastResult(): SunPositionResult | null;
}

export interface NearestObstacleSummary {
  readonly obstacleId: string;
  readonly label: string | null;
  readonly category: string | null;
  readonly distanceM: number;
  readonly horizontalDistanceM: number;
}

export interface DescribeLocalViewStateInput {
  readonly mode: LocalViewMode;
  readonly pose: LocalCameraPose;
  readonly obstacles: readonly AabbObstacle[];
  readonly capabilities?: LocalViewPluginCapabilities;
  readonly terrainElevationFn?: TerrainElevationFn;
  readonly solar?: SunPositionResult | null;
}

export type CompassOctant = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export interface LocalViewAgentStateDescriptor {
  readonly schemaVersion: 'ecbt.local-view-state/1.0';
  readonly mode: LocalViewMode;
  readonly coordinates: {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly terrainElevationM: number;
    readonly altitudeAboveTerrainM: number;
    readonly eyeHeightM: number;
  };
  readonly orientation: {
    readonly yawRad: number;
    readonly yawDeg: number;
    readonly pitchRad: number;
    readonly pitchDeg: number;
    readonly compassHeading: CompassOctant;
    readonly lookVector: Vec3D;
  };
  readonly obstacleCount: number;
  readonly nearestObstacle: NearestObstacleSummary | null;
  readonly activePlugins: readonly LocalViewPluginId[];
  readonly capabilities: LocalViewPluginCapabilities;
  readonly solar: SunPositionResult | null;
  readonly summaryText: string;
}

export interface LocalViewSessionOptions {
  readonly initialPose?: Partial<LocalCameraPose>;
  readonly droneOptions?: DronePluginOptions;
  readonly solarOptions?: SolarPluginOptions;
  readonly pointerLockOptions?: PointerLockOptions;
}

export interface LocalViewSession {
  getMode(): LocalViewMode;
  setMode(mode: LocalViewMode): void;
  getPose(): LocalCameraPose;
  setPose(pose: LocalCameraPose): void;
  enablePlugin(pluginId: LocalViewPluginId): LocalViewPluginCapabilities;
  disablePlugin(pluginId: LocalViewPluginId): LocalViewPluginCapabilities;
  getCapabilities(): LocalViewPluginCapabilities;
  step(
    cmd: Omit<MovementCommand, 'mode'> & { readonly mode?: LocalViewMode },
    obstacles: readonly AabbObstacle[],
    terrainElevationFn?: TerrainElevationFn,
    dtSec?: number,
  ): LocalViewStepResult;
  lockPointer(adapter?: PointerLockHostAdapter): Promise<boolean>;
  unlockPointer(adapter?: PointerLockHostAdapter): void;
  applyPointerDelta(deltaX: number, deltaY: number): PointerLockDeltaResult;
  computeSolar(latitudeDeg: number, longitudeDeg: number, utcIso: string): SunPositionResult;
  describe(
    obstacles: readonly AabbObstacle[],
    terrainElevationFn?: TerrainElevationFn,
  ): LocalViewAgentStateDescriptor;
}

export const DEFAULT_EYE_HEIGHT_M = 1.65;
export const DEFAULT_OBSERVER_RADIUS_M = 0.35;
export const DEFAULT_WALK_SPEED_MPS = 4.5;
export const DEFAULT_DRONE_SPEED_MPS = 14.0;
export const DEFAULT_DRONE_VERTICAL_SPEED_MPS = 8.0;
export const DEFAULT_DRONE_MAX_ALTITUDE_M = 250.0;
export const DEFAULT_DRONE_MIN_CLEARANCE_M = 0.5;
export const MAX_PITCH_RAD = 1.48;
export const MIN_PITCH_RAD = -1.48;
export const DEFAULT_POINTER_SENSITIVITY_RAD_PER_PX = 0.0022;

const TWO_PI = 2 * Math.PI;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const CONTACT_EPSILON_M = 1e-7;
const WALK_HEAD_CLEARANCE_M = 0.15;
const MAX_SUBSTEPS = 2048;
const DEPENETRATION_ITERATIONS = 4;
const COMPASS_OCTANTS: readonly CompassOctant[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function assertFinite(value: number, code: LocalViewErrorCode, label: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new LocalViewError(code, `${label} must be a finite number, received ${String(value)}`);
  }
}

function assertPoseValid(pose: LocalCameraPose): void {
  assertFinite(pose.x, 'INVALID_POSE', 'pose.x');
  assertFinite(pose.y, 'INVALID_POSE', 'pose.y');
  assertFinite(pose.z, 'INVALID_POSE', 'pose.z');
  assertFinite(pose.yawRad, 'INVALID_POSE', 'pose.yawRad');
  assertFinite(pose.pitchRad, 'INVALID_POSE', 'pose.pitchRad');
  assertFinite(pose.eyeHeightM, 'INVALID_POSE', 'pose.eyeHeightM');
  if (pose.eyeHeightM <= 0) {
    throw new LocalViewError(
      'INVALID_POSE',
      `pose.eyeHeightM must be positive, received ${String(pose.eyeHeightM)}`,
    );
  }
}

function assertObstacleValid(obs: AabbObstacle): void {
  if (typeof obs.id !== 'string' || obs.id.trim().length === 0) {
    throw new LocalViewError('INVALID_OBSTACLE', 'obstacle.id must be a non-empty string');
  }
  assertFinite(obs.minX, 'INVALID_OBSTACLE', `obstacle(${obs.id}).minX`);
  assertFinite(obs.minY, 'INVALID_OBSTACLE', `obstacle(${obs.id}).minY`);
  assertFinite(obs.minZ, 'INVALID_OBSTACLE', `obstacle(${obs.id}).minZ`);
  assertFinite(obs.maxX, 'INVALID_OBSTACLE', `obstacle(${obs.id}).maxX`);
  assertFinite(obs.maxY, 'INVALID_OBSTACLE', `obstacle(${obs.id}).maxY`);
  assertFinite(obs.maxZ, 'INVALID_OBSTACLE', `obstacle(${obs.id}).maxZ`);
  if (obs.minX > obs.maxX || obs.minY > obs.maxY || obs.minZ > obs.maxZ) {
    throw new LocalViewError(
      'INVALID_OBSTACLE',
      `obstacle(${obs.id}) has inverted bounds (min must be <= max on all axes)`,
    );
  }
}

function sampleTerrain(terrainElevationFn: TerrainElevationFn | undefined, x: number, y: number): number {
  if (terrainElevationFn === undefined) {
    return 0;
  }
  const elevation = terrainElevationFn(x, y);
  assertFinite(elevation, 'INVALID_POSE', 'terrainElevationFn(x, y)');
  return elevation;
}

/**
 * Clamps vertical pitch angle strictly to `[-1.48, +1.48]` radians to prevent gimbal lock.
 */
export function clampPitchRad(pitchRad: number): number {
  assertFinite(pitchRad, 'INVALID_POSE', 'pitchRad');
  return clamp(pitchRad, MIN_PITCH_RAD, MAX_PITCH_RAD);
}

/**
 * Normalizes yaw angle into `[0, 2*PI)` radians without negative zero.
 */
export function normalizeYawRad(yawRad: number): number {
  assertFinite(yawRad, 'INVALID_POSE', 'yawRad');
  const wrapped = ((yawRad % TWO_PI) + TWO_PI) % TWO_PI;
  return wrapped === 0 ? 0 : wrapped;
}

/**
 * Computes the unit 3D view direction vector in ENU coordinates (x = East, y = North, z = Up).
 */
export function computeLookDirection(yawRad: number, pitchRad: number): Vec3D {
  const yaw = normalizeYawRad(yawRad);
  const pitch = clampPitchRad(pitchRad);
  const cosPitch = Math.cos(pitch);
  return {
    x: cosPitch * Math.sin(yaw),
    y: cosPitch * Math.cos(yaw),
    z: Math.sin(pitch),
  };
}

/**
 * Maps an ENU vector/position (x = East, y = North, z = Up) into Three.js Y-up render space
 * `(x, zElevation -> y, -yNorth -> z)`, matching TwinViewport3D.
 */
export function mapEnuToRenderYUp(v: Vec3D): Vec3D {
  return {
    x: v.x,
    y: v.z,
    z: v.y === 0 ? 0 : -v.y,
  };
}

/**
 * Creates a validated default first-person camera pose at eye height 1.65m above z = 0.
 */
export function createDefaultCameraPose(partial?: Partial<LocalCameraPose>): LocalCameraPose {
  const eyeHeightM = partial?.eyeHeightM ?? DEFAULT_EYE_HEIGHT_M;
  const pose: LocalCameraPose = {
    x: partial?.x ?? 0,
    y: partial?.y ?? 0,
    z: partial?.z ?? eyeHeightM,
    yawRad: normalizeYawRad(partial?.yawRad ?? 0),
    pitchRad: clampPitchRad(partial?.pitchRad ?? 0),
    eyeHeightM,
  };
  assertPoseValid(pose);
  return pose;
}

/**
 * Returns default EX-04 zero-boot plugin capabilities (all 3 optional plugins unloaded and inactive).
 */
export function createDefaultPluginCapabilities(): LocalViewPluginCapabilities {
  return {
    drone: {
      loaded: false,
      active: false,
      maxAltitudeM: DEFAULT_DRONE_MAX_ALTITUDE_M,
      minClearanceM: DEFAULT_DRONE_MIN_CLEARANCE_M,
    },
    solar: {
      loaded: false,
      active: false,
      lastComputedUtcIso: null,
    },
    pointerLock: {
      loaded: false,
      active: false,
      locked: false,
      sensitivityRadPerPx: DEFAULT_POINTER_SENSITIVITY_RAD_PER_PX,
      invertY: false,
    },
  };
}

/**
 * Builds an axis-aligned collision box in ENU meters from a canonical `TwinElement`.
 */
export function buildAabbFromTwinElement(element: TwinElement): AabbObstacle {
  const halfW = element.dimensions.width * 0.5;
  const halfD = element.dimensions.depth * 0.5;
  const halfH = element.dimensions.height * 0.5;
  const category: AabbObstacle['category'] =
    element.family === 'engineered_structure'
      ? 'building'
      : element.family === 'emission_source'
        ? 'equipment'
        : 'generic';
  const obstacle: AabbObstacle = {
    id: element.id,
    label: element.label,
    category,
    minX: element.position.x - halfW,
    maxX: element.position.x + halfW,
    minY: element.position.y - halfD,
    maxY: element.position.y + halfD,
    minZ: element.position.z - halfH,
    maxZ: element.position.z + halfH,
  };
  assertObstacleValid(obstacle);
  return obstacle;
}

/**
 * Computes exact Euclidean 3D and horizontal surface distances from a point to an AABB obstacle.
 */
export function pointToAabbDistance(
  point: Vec3D,
  obstacle: AabbObstacle,
): { readonly distanceM: number; readonly horizontalDistanceM: number; readonly inside: boolean } {
  assertObstacleValid(obstacle);
  const clampedX = clamp(point.x, obstacle.minX, obstacle.maxX);
  const clampedY = clamp(point.y, obstacle.minY, obstacle.maxY);
  const clampedZ = clamp(point.z, obstacle.minZ, obstacle.maxZ);
  const dx = point.x - clampedX;
  const dy = point.y - clampedY;
  const dz = point.z - clampedZ;
  const distanceM = Math.hypot(dx, dy, dz);
  const horizontalDistanceM = Math.hypot(dx, dy);
  const inside =
    point.x >= obstacle.minX &&
    point.x <= obstacle.maxX &&
    point.y >= obstacle.minY &&
    point.y <= obstacle.maxY &&
    point.z >= obstacle.minZ &&
    point.z <= obstacle.maxZ;
  return { distanceM, horizontalDistanceM, inside };
}

interface AxisSweepResult {
  readonly position: number;
  readonly blocked: boolean;
  readonly hitIds: readonly string[];
}

function resolveAxisSweep1D(
  prev: number,
  delta: number,
  candidates: readonly { readonly id: string; readonly exMin: number; readonly exMax: number }[],
): AxisSweepResult {
  if (delta === 0 || candidates.length === 0) {
    return { position: prev + delta, blocked: false, hitIds: [] };
  }

  const target = prev + delta;
  let bestPos = target;
  let blocked = false;
  let hitIds: string[] = [];

  if (delta > 0) {
    for (const c of candidates) {
      if (prev <= c.exMin + CONTACT_EPSILON_M && target > c.exMin - CONTACT_EPSILON_M && prev < c.exMax) {
        const stopPos = c.exMin - CONTACT_EPSILON_M;
        if (!blocked || stopPos < bestPos - 1e-12) {
          bestPos = stopPos;
          blocked = true;
          hitIds = [c.id];
        } else if (Math.abs(stopPos - bestPos) <= 1e-12) {
          hitIds.push(c.id);
        }
      }
    }
  } else {
    for (const c of candidates) {
      if (prev >= c.exMax - CONTACT_EPSILON_M && target < c.exMax + CONTACT_EPSILON_M && prev > c.exMin) {
        const stopPos = c.exMax + CONTACT_EPSILON_M;
        if (!blocked || stopPos > bestPos + 1e-12) {
          bestPos = stopPos;
          blocked = true;
          hitIds = [c.id];
        } else if (Math.abs(stopPos - bestPos) <= 1e-12) {
          hitIds.push(c.id);
        }
      }
    }
  }

  return { position: bestPos, blocked, hitIds };
}

function depenetrateWalkXY(
  x: number,
  y: number,
  footZ: number,
  headTopZ: number,
  radius: number,
  obstacles: readonly AabbObstacle[],
  collidedIds: Set<string>,
): { readonly x: number; readonly y: number } {
  let curX = x;
  let curY = y;

  for (let iter = 0; iter < DEPENETRATION_ITERATIONS; iter += 1) {
    let moved = false;
    for (const obs of obstacles) {
      if (!(headTopZ > obs.minZ && footZ < obs.maxZ)) continue;
      const exMinX = obs.minX - radius;
      const exMaxX = obs.maxX + radius;
      const exMinY = obs.minY - radius;
      const exMaxY = obs.maxY + radius;
      if (curX > exMinX && curX < exMaxX && curY > exMinY && curY < exMaxY) {
        const penNegX = curX - exMinX;
        const penPosX = exMaxX - curX;
        const penNegY = curY - exMinY;
        const penPosY = exMaxY - curY;
        const minPen = Math.min(penNegX, penPosX, penNegY, penPosY);
        if (minPen === penNegX) {
          curX = exMinX - CONTACT_EPSILON_M;
        } else if (minPen === penPosX) {
          curX = exMaxX + CONTACT_EPSILON_M;
        } else if (minPen === penNegY) {
          curY = exMinY - CONTACT_EPSILON_M;
        } else {
          curY = exMaxY + CONTACT_EPSILON_M;
        }
        collidedIds.add(obs.id);
        moved = true;
      }
    }
    if (!moved) break;
  }

  return { x: curX, y: curY };
}

function depenetrateDroneXYZ(
  x: number,
  y: number,
  z: number,
  clearance: number,
  obstacles: readonly AabbObstacle[],
  collidedIds: Set<string>,
): Vec3D {
  let curX = x;
  let curY = y;
  let curZ = z;

  for (let iter = 0; iter < DEPENETRATION_ITERATIONS; iter += 1) {
    let moved = false;
    for (const obs of obstacles) {
      const exMinX = obs.minX - clearance;
      const exMaxX = obs.maxX + clearance;
      const exMinY = obs.minY - clearance;
      const exMaxY = obs.maxY + clearance;
      const exMinZ = obs.minZ - clearance;
      const exMaxZ = obs.maxZ + clearance;
      if (
        curX > exMinX &&
        curX < exMaxX &&
        curY > exMinY &&
        curY < exMaxY &&
        curZ > exMinZ &&
        curZ < exMaxZ
      ) {
        const penNegX = curX - exMinX;
        const penPosX = exMaxX - curX;
        const penNegY = curY - exMinY;
        const penPosY = exMaxY - curY;
        const penNegZ = curZ - exMinZ;
        const penPosZ = exMaxZ - curZ;
        const minPen = Math.min(penNegX, penPosX, penNegY, penPosY, penNegZ, penPosZ);
        if (minPen === penNegX) {
          curX = exMinX - CONTACT_EPSILON_M;
        } else if (minPen === penPosX) {
          curX = exMaxX + CONTACT_EPSILON_M;
        } else if (minPen === penNegY) {
          curY = exMinY - CONTACT_EPSILON_M;
        } else if (minPen === penPosY) {
          curY = exMaxY + CONTACT_EPSILON_M;
        } else if (minPen === penNegZ) {
          curZ = exMinZ - CONTACT_EPSILON_M;
        } else {
          curZ = exMaxZ + CONTACT_EPSILON_M;
        }
        collidedIds.add(obs.id);
        moved = true;
      }
    }
    if (!moved) break;
  }

  return { x: curX, y: curY, z: curZ };
}

/**
 * Pure first-person movement and AABB sliding-collision integrator.
 *
 * - `'walk'` mode: locks camera Z to `terrainElevationFn(x, y) + pose.eyeHeightM` (default 1.65m)
 *   and applies smooth axis-separated sliding collision against `obstacles` so the observer never
 *   penetrates walls, tanks, dams, or equipment.
 * - `'drone'` mode: supports free 3D flight (`vertical` / `ascend` / `descend`) bounded by terrain
 *   clearance (`minClearanceM`, default 0.5m), obstacle clearance, and altitude ceiling
 *   (`maxAltitudeM`, default 250m above terrain).
 * - Clamps `pitchRad` strictly to `[-1.48, +1.48]` radians to avoid gimbal lock.
 */
export function stepLocalViewPose(
  pose: LocalCameraPose,
  cmd: MovementCommand,
  obstacles: readonly AabbObstacle[],
  terrainElevationFn: TerrainElevationFn | undefined = undefined,
  dtSec = 1 / 60,
): LocalViewStepResult {
  assertPoseValid(pose);

  if (cmd.mode !== 'walk' && cmd.mode !== 'drone') {
    throw new LocalViewError('INVALID_COMMAND', `Unsupported mode: ${String(cmd.mode)}`);
  }
  assertFinite(dtSec, 'INVALID_DELTA_TIME', 'dtSec');
  if (dtSec < 0) {
    throw new LocalViewError('INVALID_DELTA_TIME', `dtSec must be >= 0, received ${String(dtSec)}`);
  }

  if (cmd.forward !== undefined) assertFinite(cmd.forward, 'INVALID_COMMAND', 'cmd.forward');
  if (cmd.strafe !== undefined) assertFinite(cmd.strafe, 'INVALID_COMMAND', 'cmd.strafe');
  if (cmd.vertical !== undefined) assertFinite(cmd.vertical, 'INVALID_COMMAND', 'cmd.vertical');
  if (cmd.deltaYawRad !== undefined) assertFinite(cmd.deltaYawRad, 'INVALID_COMMAND', 'cmd.deltaYawRad');
  if (cmd.deltaPitchRad !== undefined) {
    assertFinite(cmd.deltaPitchRad, 'INVALID_COMMAND', 'cmd.deltaPitchRad');
  }
  if (cmd.speedMps !== undefined) {
    assertFinite(cmd.speedMps, 'INVALID_COMMAND', 'cmd.speedMps');
    if (cmd.speedMps < 0) {
      throw new LocalViewError('INVALID_COMMAND', 'cmd.speedMps must be >= 0');
    }
  }
  if (cmd.verticalSpeedMps !== undefined) {
    assertFinite(cmd.verticalSpeedMps, 'INVALID_COMMAND', 'cmd.verticalSpeedMps');
    if (cmd.verticalSpeedMps < 0) {
      throw new LocalViewError('INVALID_COMMAND', 'cmd.verticalSpeedMps must be >= 0');
    }
  }
  const speedMultiplier = cmd.speedMultiplier ?? 1.0;
  assertFinite(speedMultiplier, 'INVALID_COMMAND', 'cmd.speedMultiplier');
  if (speedMultiplier <= 0) {
    throw new LocalViewError('INVALID_COMMAND', 'cmd.speedMultiplier must be > 0');
  }

  const observerRadiusM = cmd.observerRadiusM ?? DEFAULT_OBSERVER_RADIUS_M;
  assertFinite(observerRadiusM, 'INVALID_COMMAND', 'cmd.observerRadiusM');
  if (observerRadiusM <= 0) {
    throw new LocalViewError('INVALID_COMMAND', 'cmd.observerRadiusM must be > 0');
  }

  const minClearanceM = cmd.minClearanceM ?? DEFAULT_DRONE_MIN_CLEARANCE_M;
  assertFinite(minClearanceM, 'INVALID_COMMAND', 'cmd.minClearanceM');
  if (minClearanceM < 0) {
    throw new LocalViewError('INVALID_COMMAND', 'cmd.minClearanceM must be >= 0');
  }

  const maxAltitudeM = cmd.maxAltitudeM ?? DEFAULT_DRONE_MAX_ALTITUDE_M;
  assertFinite(maxAltitudeM, 'INVALID_COMMAND', 'cmd.maxAltitudeM');
  if (maxAltitudeM <= 0 || maxAltitudeM < minClearanceM) {
    throw new LocalViewError(
      'INVALID_COMMAND',
      `cmd.maxAltitudeM (${String(maxAltitudeM)}) must be positive and >= minClearanceM (${String(minClearanceM)})`,
    );
  }

  for (const obs of obstacles) {
    assertObstacleValid(obs);
  }

  const rawYaw = pose.yawRad + (cmd.deltaYawRad ?? 0);
  const nextYawRad = normalizeYawRad(rawYaw);
  const rawPitch = pose.pitchRad + (cmd.deltaPitchRad ?? 0);
  const nextPitchRad = clampPitchRad(rawPitch);
  const pitchClamped = Math.abs(rawPitch - nextPitchRad) > 1e-12;

  const fwdIn = clamp(cmd.forward ?? 0, -1, 1);
  const strIn = clamp(cmd.strafe ?? 0, -1, 1);
  const horizInputMag = Math.hypot(fwdIn, strIn);
  const normFwd = horizInputMag > 1 ? fwdIn / horizInputMag : fwdIn;
  const normStr = horizInputMag > 1 ? strIn / horizInputMag : strIn;

  const fwdX = Math.sin(nextYawRad);
  const fwdY = Math.cos(nextYawRad);
  const rightX = Math.cos(nextYawRad);
  const rightY = -Math.sin(nextYawRad);

  let intendedDx = 0;
  let intendedDy = 0;
  let intendedDz = 0;

  if (cmd.mode === 'walk') {
    const walkSpeed = (cmd.speedMps ?? DEFAULT_WALK_SPEED_MPS) * speedMultiplier;
    intendedDx = (fwdX * normFwd + rightX * normStr) * walkSpeed * dtSec;
    intendedDy = (fwdY * normFwd + rightY * normStr) * walkSpeed * dtSec;
  } else {
    const horizSpeed = (cmd.speedMps ?? DEFAULT_DRONE_SPEED_MPS) * speedMultiplier;
    const vertSpeed = (cmd.verticalSpeedMps ?? DEFAULT_DRONE_VERTICAL_SPEED_MPS) * speedMultiplier;
    const vertIn =
      cmd.vertical !== undefined
        ? clamp(cmd.vertical, -1, 1)
        : (cmd.ascend ? 1 : 0) - (cmd.descend ? 1 : 0);

    if (cmd.pitchAlignedFlight === true) {
      const cosPitch = Math.cos(nextPitchRad);
      intendedDx = (cosPitch * fwdX * normFwd + rightX * normStr) * horizSpeed * dtSec;
      intendedDy = (cosPitch * fwdY * normFwd + rightY * normStr) * horizSpeed * dtSec;
      intendedDz = Math.sin(nextPitchRad) * normFwd * horizSpeed * dtSec + vertIn * vertSpeed * dtSec;
    } else {
      intendedDx = (fwdX * normFwd + rightX * normStr) * horizSpeed * dtSec;
      intendedDy = (fwdY * normFwd + rightY * normStr) * horizSpeed * dtSec;
      intendedDz = vertIn * vertSpeed * dtSec;
    }
  }

  let curX = pose.x;
  let curY = pose.y;
  let curZ = pose.z;

  const collidedIds = new Set<string>();
  let blockedX = false;
  let blockedY = false;
  let blockedZ = false;
  let clampedToCeiling = false;
  let clampedToFloor = false;

  const totalIntendedDist = Math.hypot(intendedDx, intendedDy, intendedDz);
  const pad = cmd.mode === 'walk' ? observerRadiusM : minClearanceM;

  // Broadphase filter along swept movement volume to eliminate irrelevant obstacles
  const sweepMinX = Math.min(curX, curX + intendedDx) - pad - 1;
  const sweepMaxX = Math.max(curX, curX + intendedDx) + pad + 1;
  const sweepMinY = Math.min(curY, curY + intendedDy) - pad - 1;
  const sweepMaxY = Math.max(curY, curY + intendedDy) + pad + 1;

  const activeObstacles: AabbObstacle[] = [];
  for (const obs of obstacles) {
    if (
      obs.maxX >= sweepMinX &&
      obs.minX <= sweepMaxX &&
      obs.maxY >= sweepMinY &&
      obs.minY <= sweepMaxY
    ) {
      activeObstacles.push(obs);
    }
  }

  const maxStepSize = Math.max(0.05, Math.max(pad, 0.25) * 0.5);
  const needsSubsteps =
    totalIntendedDist > maxStepSize &&
    (activeObstacles.length > 0 || (cmd.mode === 'drone' && terrainElevationFn !== undefined));
  const substeps = needsSubsteps
    ? Math.min(MAX_SUBSTEPS, Math.max(1, Math.ceil(totalIntendedDist / maxStepSize)))
    : 1;

  const subDx = intendedDx / substeps;
  const subDy = intendedDy / substeps;
  const subDz = intendedDz / substeps;

  if (cmd.mode === 'walk') {
    const startTerrain = sampleTerrain(terrainElevationFn, curX, curY);
    curZ = startTerrain + pose.eyeHeightM;

    if (activeObstacles.length > 0) {
      const depen = depenetrateWalkXY(
        curX,
        curY,
        startTerrain,
        curZ + WALK_HEAD_CLEARANCE_M,
        observerRadiusM,
        activeObstacles,
        collidedIds,
      );
      curX = depen.x;
      curY = depen.y;
    }

    for (let s = 0; s < substeps; s += 1) {
      const stepTerrain = sampleTerrain(terrainElevationFn, curX, curY);
      const footZ = stepTerrain;
      const headTopZ = stepTerrain + pose.eyeHeightM + WALK_HEAD_CLEARANCE_M;

      // Axis-separated X pass
      if (subDx !== 0) {
        const xCandidates: { readonly id: string; readonly exMin: number; readonly exMax: number }[] = [];
        for (const obs of activeObstacles) {
          if (
            headTopZ > obs.minZ &&
            footZ < obs.maxZ &&
            curY > obs.minY - observerRadiusM &&
            curY < obs.maxY + observerRadiusM
          ) {
            xCandidates.push({
              id: obs.id,
              exMin: obs.minX - observerRadiusM,
              exMax: obs.maxX + observerRadiusM,
            });
          }
        }
        const xRes = resolveAxisSweep1D(curX, subDx, xCandidates);
        curX = xRes.position;
        if (xRes.blocked) {
          blockedX = true;
          for (const id of xRes.hitIds) collidedIds.add(id);
        }
      }

      // Axis-separated Y pass (allows smooth tangential sliding along X-blocking walls)
      if (subDy !== 0) {
        const yCandidates: { readonly id: string; readonly exMin: number; readonly exMax: number }[] = [];
        for (const obs of activeObstacles) {
          if (
            headTopZ > obs.minZ &&
            footZ < obs.maxZ &&
            curX > obs.minX - observerRadiusM &&
            curX < obs.maxX + observerRadiusM
          ) {
            yCandidates.push({
              id: obs.id,
              exMin: obs.minY - observerRadiusM,
              exMax: obs.maxY + observerRadiusM,
            });
          }
        }
        const yRes = resolveAxisSweep1D(curY, subDy, yCandidates);
        curY = yRes.position;
        if (yRes.blocked) {
          blockedY = true;
          for (const id of yRes.hitIds) collidedIds.add(id);
        }
      }

      const nextTerrain = sampleTerrain(terrainElevationFn, curX, curY);
      curZ = nextTerrain + pose.eyeHeightM;
    }
  } else {
    // Drone mode: 3D free flight with obstacle clearance, terrain floor, and ceiling enforcement
    if (activeObstacles.length > 0) {
      const depen = depenetrateDroneXYZ(curX, curY, curZ, minClearanceM, activeObstacles, collidedIds);
      curX = depen.x;
      curY = depen.y;
      curZ = depen.z;
    }

    for (let s = 0; s < substeps; s += 1) {
      if (subDx !== 0) {
        const xCandidates: { readonly id: string; readonly exMin: number; readonly exMax: number }[] = [];
        for (const obs of activeObstacles) {
          if (
            curY > obs.minY - minClearanceM &&
            curY < obs.maxY + minClearanceM &&
            curZ > obs.minZ - minClearanceM &&
            curZ < obs.maxZ + minClearanceM
          ) {
            xCandidates.push({
              id: obs.id,
              exMin: obs.minX - minClearanceM,
              exMax: obs.maxX + minClearanceM,
            });
          }
        }
        const xRes = resolveAxisSweep1D(curX, subDx, xCandidates);
        curX = xRes.position;
        if (xRes.blocked) {
          blockedX = true;
          for (const id of xRes.hitIds) collidedIds.add(id);
        }
      }

      if (subDy !== 0) {
        const yCandidates: { readonly id: string; readonly exMin: number; readonly exMax: number }[] = [];
        for (const obs of activeObstacles) {
          if (
            curX > obs.minX - minClearanceM &&
            curX < obs.maxX + minClearanceM &&
            curZ > obs.minZ - minClearanceM &&
            curZ < obs.maxZ + minClearanceM
          ) {
            yCandidates.push({
              id: obs.id,
              exMin: obs.minY - minClearanceM,
              exMax: obs.maxY + minClearanceM,
            });
          }
        }
        const yRes = resolveAxisSweep1D(curY, subDy, yCandidates);
        curY = yRes.position;
        if (yRes.blocked) {
          blockedY = true;
          for (const id of yRes.hitIds) collidedIds.add(id);
        }
      }

      if (subDz !== 0) {
        const zCandidates: { readonly id: string; readonly exMin: number; readonly exMax: number }[] = [];
        for (const obs of activeObstacles) {
          if (
            curX > obs.minX - minClearanceM &&
            curX < obs.maxX + minClearanceM &&
            curY > obs.minY - minClearanceM &&
            curY < obs.maxY + minClearanceM
          ) {
            zCandidates.push({
              id: obs.id,
              exMin: obs.minZ - minClearanceM,
              exMax: obs.maxZ + minClearanceM,
            });
          }
        }
        const zRes = resolveAxisSweep1D(curZ, subDz, zCandidates);
        curZ = zRes.position;
        if (zRes.blocked) {
          blockedZ = true;
          for (const id of zRes.hitIds) collidedIds.add(id);
        }
      }

      const stepTerrain = sampleTerrain(terrainElevationFn, curX, curY);
      const minZ = stepTerrain + minClearanceM;
      const maxZ = stepTerrain + maxAltitudeM;
      if (curZ < minZ) {
        curZ = minZ;
        clampedToFloor = true;
      } else if (curZ > maxZ) {
        curZ = maxZ;
        clampedToCeiling = true;
      }
    }

    // Also enforce floor/ceiling when dtSec === 0 and pose started out of bounds
    const endTerrain = sampleTerrain(terrainElevationFn, curX, curY);
    const floorZ = endTerrain + minClearanceM;
    const ceilingZ = endTerrain + maxAltitudeM;
    if (curZ < floorZ) {
      curZ = floorZ;
      clampedToFloor = true;
    } else if (curZ > ceilingZ) {
      curZ = ceilingZ;
      clampedToCeiling = true;
    }
  }

  const finalTerrainM = sampleTerrain(terrainElevationFn, curX, curY);
  const actualDx = curX - pose.x;
  const actualDy = curY - pose.y;
  const actualDz = curZ - pose.z;
  const displacementM = Math.hypot(actualDx, actualDy, actualDz);

  const anyBlocked = blockedX || blockedY || blockedZ;
  const slidAxes: ('x' | 'y' | 'z')[] = [];
  if (anyBlocked) {
    if (!blockedX && Math.abs(intendedDx) > 1e-9 && Math.abs(actualDx) > 1e-9) {
      slidAxes.push('x');
    }
    if (!blockedY && Math.abs(intendedDy) > 1e-9 && Math.abs(actualDy) > 1e-9) {
      slidAxes.push('y');
    }
    if (!blockedZ && Math.abs(intendedDz) > 1e-9 && Math.abs(actualDz) > 1e-9) {
      slidAxes.push('z');
    }
  }

  const sortedCollidedIds = Array.from(collidedIds).sort();
  const nextPose: LocalCameraPose = {
    x: curX,
    y: curY,
    z: curZ,
    yawRad: nextYawRad,
    pitchRad: nextPitchRad,
    eyeHeightM: pose.eyeHeightM,
  };

  return {
    pose: nextPose,
    mode: cmd.mode,
    terrainElevationM: finalTerrainM,
    altitudeAboveTerrainM: curZ - finalTerrainM,
    collided: sortedCollidedIds.length > 0,
    collidedObstacleIds: sortedCollidedIds,
    slidAxes,
    clampedToCeiling,
    clampedToFloor,
    pitchClamped,
    displacementM,
  };
}

/**
 * Astronomical solar position engine (NOAA / Spencer 1971 Fourier series for declination and
 * equation of time + celestial-to-ENU horizontal transform).
 *
 * Returns solar elevation, azimuth (clockwise from True North), and unit direction vector
 * `(dx = East, dy = North, dz = Up)` pointing toward the Sun for accurate directional shadows.
 */
export function computeSolarDirection(
  latitudeDeg: number,
  longitudeDeg: number,
  utcIso: string,
): SunPositionResult {
  assertFinite(latitudeDeg, 'INVALID_SOLAR_INPUT', 'latitudeDeg');
  assertFinite(longitudeDeg, 'INVALID_SOLAR_INPUT', 'longitudeDeg');
  if (latitudeDeg < -90 || latitudeDeg > 90) {
    throw new LocalViewError(
      'INVALID_SOLAR_INPUT',
      `latitudeDeg must be within [-90, 90], received ${String(latitudeDeg)}`,
    );
  }
  if (longitudeDeg < -180 || longitudeDeg > 180) {
    throw new LocalViewError(
      'INVALID_SOLAR_INPUT',
      `longitudeDeg must be within [-180, 180], received ${String(longitudeDeg)}`,
    );
  }
  if (typeof utcIso !== 'string' || utcIso.trim().length === 0) {
    throw new LocalViewError('INVALID_SOLAR_INPUT', 'utcIso must be a non-empty ISO-8601 UTC string');
  }

  const timestampMs = Date.parse(utcIso);
  if (!Number.isFinite(timestampMs)) {
    throw new LocalViewError('INVALID_SOLAR_INPUT', `Invalid ISO-8601 timestamp: ${utcIso}`);
  }

  const date = new Date(timestampMs);
  const year = date.getUTCFullYear();
  const yearStartMs = Date.UTC(year, 0, 1, 0, 0, 0, 0);
  const nextYearStartMs = Date.UTC(year + 1, 0, 1, 0, 0, 0, 0);
  const daysInYear = (nextYearStartMs - yearStartMs) / 86_400_000;
  const fractionalDayZeroBased = (timestampMs - yearStartMs) / 86_400_000;

  // Fractional year angle gamma (radians)
  const gamma = (TWO_PI / daysInYear) * (fractionalDayZeroBased - 0.5);
  const cosG = Math.cos(gamma);
  const sinG = Math.sin(gamma);
  const cos2G = Math.cos(2 * gamma);
  const sin2G = Math.sin(2 * gamma);
  const cos3G = Math.cos(3 * gamma);
  const sin3G = Math.sin(3 * gamma);

  // Equation of time in minutes (Spencer 1971)
  const eqTimeMin =
    229.18 *
    (0.000075 + 0.001868 * cosG - 0.032077 * sinG - 0.014615 * cos2G - 0.040849 * sin2G);

  // Solar declination in radians (Spencer 1971)
  const declinationRad =
    0.006918 -
    0.399912 * cosG +
    0.070257 * sinG -
    0.006758 * cos2G +
    0.000907 * sin2G -
    0.002697 * cos3G +
    0.00148 * sin3G;

  // True solar time in minutes normalized to [0, 1440)
  const utcMinutes =
    date.getUTCHours() * 60 +
    date.getUTCMinutes() +
    date.getUTCSeconds() / 60 +
    date.getUTCMilliseconds() / 60_000;
  const rawSolarTimeMin = utcMinutes + 4 * longitudeDeg + eqTimeMin;
  const trueSolarTimeMin = ((rawSolarTimeMin % 1440) + 1440) % 1440;

  // Hour angle in degrees [-180, +180] (0 at local solar noon, negative morning, positive afternoon)
  const hourAngleDeg = trueSolarTimeMin / 4 - 180;
  const hourAngleRad = hourAngleDeg * DEG_TO_RAD;
  const latRad = latitudeDeg * DEG_TO_RAD;

  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const sinDecl = Math.sin(declinationRad);
  const cosDecl = Math.cos(declinationRad);
  const cosHour = Math.cos(hourAngleRad);
  const sinHour = Math.sin(hourAngleRad);

  // Celestial-to-horizontal ENU unit vector (East, North, Up)
  const east = -cosDecl * sinHour;
  const north = cosLat * sinDecl - sinLat * cosDecl * cosHour;
  const up = clamp(sinLat * sinDecl + cosLat * cosDecl * cosHour, -1, 1);

  const norm = Math.hypot(east, north, up);
  const dx = norm > 0 ? east / norm : 0;
  const dy = norm > 0 ? north / norm : 0;
  const dz = norm > 0 ? up / norm : 0;

  const elevationRad = Math.asin(clamp(dz, -1, 1));
  const elevationDeg = elevationRad * RAD_TO_DEG;

  const horizontalMag = Math.hypot(dx, dy);
  const rawAzimuthRad = horizontalMag < 1e-12 ? 0 : Math.atan2(dx, dy);
  const azimuthRad = normalizeYawRad(rawAzimuthRad);
  const azimuthDeg = azimuthRad * RAD_TO_DEG;

  const isDaylight = elevationDeg > 0;
  const lightingPhase: SunPositionResult['lightingPhase'] =
    elevationDeg > 0 ? 'day' : elevationDeg >= -6 ? 'twilight' : 'night';

  return {
    latitudeDeg,
    longitudeDeg,
    utcIso: date.toISOString(),
    elevationDeg,
    elevationRad,
    azimuthDeg,
    azimuthRad,
    dx,
    dy,
    dz,
    declinationDeg: declinationRad * RAD_TO_DEG,
    hourAngleDeg,
    isDaylight,
    lightingPhase,
  };
}

/**
 * Pure pointer-lock look integrator: converts pixel deltas `(deltaX, deltaY)` into clamped
 * camera orientation without any DOM dependency.
 */
export function applyPointerLockDelta(
  pose: LocalCameraPose,
  deltaX: number,
  deltaY: number,
  options?: PointerLockOptions,
): PointerLockDeltaResult {
  assertPoseValid(pose);
  assertFinite(deltaX, 'INVALID_COMMAND', 'deltaX');
  assertFinite(deltaY, 'INVALID_COMMAND', 'deltaY');

  const sensitivity = options?.sensitivityRadPerPx ?? DEFAULT_POINTER_SENSITIVITY_RAD_PER_PX;
  assertFinite(sensitivity, 'INVALID_COMMAND', 'sensitivityRadPerPx');
  if (sensitivity <= 0) {
    throw new LocalViewError('INVALID_COMMAND', 'sensitivityRadPerPx must be > 0');
  }
  const invertY = options?.invertY ?? false;

  const nextYawRad = normalizeYawRad(pose.yawRad + deltaX * sensitivity);
  const rawPitch = pose.pitchRad + (invertY ? 1 : -1) * deltaY * sensitivity;
  const nextPitchRad = clampPitchRad(rawPitch);
  const pitchClamped = Math.abs(rawPitch - nextPitchRad) > 1e-12;

  return {
    pose: {
      x: pose.x,
      y: pose.y,
      z: pose.z,
      yawRad: nextYawRad,
      pitchRad: nextPitchRad,
      eyeHeightM: pose.eyeHeightM,
    },
    pitchClamped,
  };
}

/**
 * On-demand Drone flight plugin factory (EX-04).
 */
export function createDronePlugin(options?: DronePluginOptions): DronePlugin {
  const maxAltitudeM = options?.maxAltitudeM ?? DEFAULT_DRONE_MAX_ALTITUDE_M;
  const minClearanceM = options?.minClearanceM ?? DEFAULT_DRONE_MIN_CLEARANCE_M;
  const speedMps = options?.speedMps ?? DEFAULT_DRONE_SPEED_MPS;
  const verticalSpeedMps = options?.verticalSpeedMps ?? DEFAULT_DRONE_VERTICAL_SPEED_MPS;

  assertFinite(maxAltitudeM, 'INVALID_COMMAND', 'droneOptions.maxAltitudeM');
  assertFinite(minClearanceM, 'INVALID_COMMAND', 'droneOptions.minClearanceM');
  assertFinite(speedMps, 'INVALID_COMMAND', 'droneOptions.speedMps');
  assertFinite(verticalSpeedMps, 'INVALID_COMMAND', 'droneOptions.verticalSpeedMps');
  if (minClearanceM < 0 || maxAltitudeM <= 0 || maxAltitudeM < minClearanceM) {
    throw new LocalViewError(
      'INVALID_COMMAND',
      'Invalid drone clearance/ceiling bounds in createDronePlugin',
    );
  }
  if (speedMps < 0 || verticalSpeedMps < 0) {
    throw new LocalViewError('INVALID_COMMAND', 'Drone speeds must be >= 0');
  }

  return {
    id: 'drone',
    maxAltitudeM,
    minClearanceM,
    speedMps,
    verticalSpeedMps,
    step(pose, cmd, obstacles, terrainElevationFn, dtSec = 1 / 60): LocalViewStepResult {
      const fullCmd: MovementCommand = {
        ...cmd,
        mode: 'drone',
        maxAltitudeM: cmd.maxAltitudeM ?? maxAltitudeM,
        minClearanceM: cmd.minClearanceM ?? minClearanceM,
        speedMps: cmd.speedMps ?? speedMps,
        verticalSpeedMps: cmd.verticalSpeedMps ?? verticalSpeedMps,
      };
      return stepLocalViewPose(pose, fullCmd, obstacles, terrainElevationFn, dtSec);
    },
  };
}

/**
 * On-demand Solar simulation plugin factory (EX-04).
 */
export function createSolarPlugin(options?: SolarPluginOptions): SolarPlugin {
  const defaultLat = options?.latitudeDeg ?? -23.5505;
  const defaultLon = options?.longitudeDeg ?? -46.6333;
  assertFinite(defaultLat, 'INVALID_SOLAR_INPUT', 'solarOptions.latitudeDeg');
  assertFinite(defaultLon, 'INVALID_SOLAR_INPUT', 'solarOptions.longitudeDeg');
  if (defaultLat < -90 || defaultLat > 90 || defaultLon < -180 || defaultLon > 180) {
    throw new LocalViewError('INVALID_SOLAR_INPUT', 'Default site latitude/longitude out of range');
  }

  let lastResult: SunPositionResult | null = null;

  return {
    id: 'solar',
    compute(latitudeDeg: number, longitudeDeg: number, utcIso: string): SunPositionResult {
      const result = computeSolarDirection(latitudeDeg, longitudeDeg, utcIso);
      lastResult = result;
      return result;
    },
    computeAtSite(utcIso: string): SunPositionResult {
      const result = computeSolarDirection(defaultLat, defaultLon, utcIso);
      lastResult = result;
      return result;
    },
    getLastResult(): SunPositionResult | null {
      return lastResult;
    },
  };
}

/**
 * On-demand headless Pointer-Lock plugin factory (EX-04, zero DOM coupling).
 */
export function createPointerLockPlugin(options?: PointerLockOptions): PointerLockPlugin {
  let sensitivityRadPerPx = options?.sensitivityRadPerPx ?? DEFAULT_POINTER_SENSITIVITY_RAD_PER_PX;
  let invertY = options?.invertY ?? false;
  assertFinite(sensitivityRadPerPx, 'INVALID_COMMAND', 'pointerLockOptions.sensitivityRadPerPx');
  if (sensitivityRadPerPx <= 0) {
    throw new LocalViewError('INVALID_COMMAND', 'sensitivityRadPerPx must be > 0');
  }

  let locked = false;
  let totalEventsProcessed = 0;

  return {
    id: 'pointer_lock',
    async lock(adapter?: PointerLockHostAdapter): Promise<boolean> {
      if (adapter === undefined) {
        locked = true;
        return true;
      }
      if (!adapter.isSupported()) {
        locked = false;
        throw new LocalViewError(
          'POINTER_LOCK_UNAVAILABLE',
          'Pointer lock host adapter reports pointer lock is unsupported',
        );
      }
      try {
        const granted = await adapter.requestLock();
        locked = Boolean(granted);
        return locked;
      } catch (err: unknown) {
        locked = false;
        const detail = err instanceof Error ? err.message : String(err);
        throw new LocalViewError(
          'POINTER_LOCK_UNAVAILABLE',
          `Pointer lock acquisition failed: ${detail}`,
        );
      }
    },
    unlock(adapter?: PointerLockHostAdapter): void {
      if (adapter !== undefined) {
        try {
          adapter.releaseLock();
        } catch (err: unknown) {
          const detail = err instanceof Error ? err.message : String(err);
          throw new LocalViewError(
            'POINTER_LOCK_UNAVAILABLE',
            `Pointer lock release failed: ${detail}`,
          );
        }
      }
      locked = false;
    },
    applyDelta(pose: LocalCameraPose, deltaX: number, deltaY: number): PointerLockDeltaResult {
      if (!locked) {
        return { pose, pitchClamped: false };
      }
      totalEventsProcessed += 1;
      return applyPointerLockDelta(pose, deltaX, deltaY, {
        sensitivityRadPerPx,
        invertY,
      });
    },
    configure(nextOptions: PointerLockOptions): PointerLockState {
      if (nextOptions.sensitivityRadPerPx !== undefined) {
        assertFinite(
          nextOptions.sensitivityRadPerPx,
          'INVALID_COMMAND',
          'sensitivityRadPerPx',
        );
        if (nextOptions.sensitivityRadPerPx <= 0) {
          throw new LocalViewError('INVALID_COMMAND', 'sensitivityRadPerPx must be > 0');
        }
        sensitivityRadPerPx = nextOptions.sensitivityRadPerPx;
      }
      if (nextOptions.invertY !== undefined) {
        invertY = nextOptions.invertY;
      }
      return {
        locked,
        sensitivityRadPerPx,
        invertY,
        totalEventsProcessed,
      };
    },
    getState(): PointerLockState {
      return {
        locked,
        sensitivityRadPerPx,
        invertY,
        totalEventsProcessed,
      };
    },
  };
}

function yawDegToCompassOctant(yawDeg: number): CompassOctant {
  const index = Math.floor(((yawDeg + 22.5) % 360) / 45);
  return COMPASS_OCTANTS[index] ?? 'N';
}

function listActivePlugins(capabilities: LocalViewPluginCapabilities): readonly LocalViewPluginId[] {
  const active: LocalViewPluginId[] = [];
  if (capabilities.drone.active) active.push('drone');
  if (capabilities.solar.active) active.push('solar');
  if (capabilities.pointerLock.active) active.push('pointer_lock');
  return active;
}

/**
 * Produces a deterministic, machine-readable state descriptor for AI agents and diagnostics
 * summarizing mode, ENU coordinates, orientation, nearest obstacle distance, active plugins,
 * and optional solar state.
 */
export function describeLocalViewState(
  input: DescribeLocalViewStateInput,
): LocalViewAgentStateDescriptor {
  assertPoseValid(input.pose);
  if (input.mode !== 'walk' && input.mode !== 'drone') {
    throw new LocalViewError('INVALID_COMMAND', `Unsupported mode: ${String(input.mode)}`);
  }

  const terrainElevationM = sampleTerrain(input.terrainElevationFn, input.pose.x, input.pose.y);
  const yawRad = normalizeYawRad(input.pose.yawRad);
  const pitchRad = clampPitchRad(input.pose.pitchRad);
  const yawDeg = yawRad * RAD_TO_DEG;
  const pitchDeg = pitchRad * RAD_TO_DEG;
  const compassHeading = yawDegToCompassOctant(yawDeg);
  const lookVector = computeLookDirection(yawRad, pitchRad);

  let nearestObstacle: NearestObstacleSummary | null = null;
  for (const obs of input.obstacles) {
    assertObstacleValid(obs);
    const dist = pointToAabbDistance(
      { x: input.pose.x, y: input.pose.y, z: input.pose.z },
      obs,
    );
    const isCloser =
      nearestObstacle === null ||
      dist.distanceM < nearestObstacle.distanceM - 1e-12 ||
      (Math.abs(dist.distanceM - nearestObstacle.distanceM) <= 1e-12 &&
        obs.id < nearestObstacle.obstacleId);
    if (isCloser) {
      nearestObstacle = {
        obstacleId: obs.id,
        label: obs.label ?? null,
        category: obs.category ?? null,
        distanceM: dist.distanceM,
        horizontalDistanceM: dist.horizontalDistanceM,
      };
    }
  }

  const solar = input.solar ?? null;
  const capabilities: LocalViewPluginCapabilities =
    input.capabilities ?? {
      drone: {
        loaded: input.mode === 'drone',
        active: input.mode === 'drone',
        maxAltitudeM: DEFAULT_DRONE_MAX_ALTITUDE_M,
        minClearanceM: DEFAULT_DRONE_MIN_CLEARANCE_M,
      },
      solar: {
        loaded: solar !== null,
        active: solar !== null,
        lastComputedUtcIso: solar !== null ? solar.utcIso : null,
      },
      pointerLock: {
        loaded: false,
        active: false,
        locked: false,
        sensitivityRadPerPx: DEFAULT_POINTER_SENSITIVITY_RAD_PER_PX,
        invertY: false,
      },
    };

  const activePlugins = listActivePlugins(capabilities);
  const altitudeAboveTerrainM = input.pose.z - terrainElevationM;
  const nearestText =
    nearestObstacle !== null
      ? `nearestObstacle=${nearestObstacle.obstacleId}@${nearestObstacle.distanceM.toFixed(2)}m`
      : 'nearestObstacle=none';
  const pluginsText = activePlugins.length > 0 ? activePlugins.join(',') : 'none';
  const summaryText =
    `mode=${input.mode} pos=(${input.pose.x.toFixed(2)},${input.pose.y.toFixed(2)},${input.pose.z.toFixed(2)})m ` +
    `agl=${altitudeAboveTerrainM.toFixed(2)}m heading=${compassHeading}(${yawDeg.toFixed(1)}deg) ` +
    `pitch=${pitchDeg.toFixed(1)}deg ${nearestText} plugins=[${pluginsText}]`;

  return {
    schemaVersion: 'ecbt.local-view-state/1.0',
    mode: input.mode,
    coordinates: {
      x: input.pose.x,
      y: input.pose.y,
      z: input.pose.z,
      terrainElevationM,
      altitudeAboveTerrainM,
      eyeHeightM: input.pose.eyeHeightM,
    },
    orientation: {
      yawRad,
      yawDeg,
      pitchRad,
      pitchDeg,
      compassHeading,
      lookVector,
    },
    obstacleCount: input.obstacles.length,
    nearestObstacle,
    activePlugins,
    capabilities,
    solar,
    summaryText,
  };
}

/**
 * Stateful local-view session manager that instantiates the 3 optional plugins (drone, solar,
 * pointer_lock) strictly on demand, preserving 0 B overhead at boot (EX-04).
 */
export function createLocalViewSession(options?: LocalViewSessionOptions): LocalViewSession {
  let mode: LocalViewMode = 'walk';
  let pose: LocalCameraPose = createDefaultCameraPose(options?.initialPose);

  let dronePlugin: DronePlugin | null = null;
  let droneActive = false;

  let solarPlugin: SolarPlugin | null = null;
  let solarActive = false;

  let pointerLockPlugin: PointerLockPlugin | null = null;
  let pointerLockActive = false;

  function buildCapabilities(): LocalViewPluginCapabilities {
    const pointerState = pointerLockPlugin !== null ? pointerLockPlugin.getState() : null;
    const lastSolar = solarPlugin !== null ? solarPlugin.getLastResult() : null;
    return {
      drone: {
        loaded: dronePlugin !== null,
        active: droneActive,
        maxAltitudeM:
          dronePlugin?.maxAltitudeM ??
          options?.droneOptions?.maxAltitudeM ??
          DEFAULT_DRONE_MAX_ALTITUDE_M,
        minClearanceM:
          dronePlugin?.minClearanceM ??
          options?.droneOptions?.minClearanceM ??
          DEFAULT_DRONE_MIN_CLEARANCE_M,
      },
      solar: {
        loaded: solarPlugin !== null,
        active: solarActive,
        lastComputedUtcIso: lastSolar !== null ? lastSolar.utcIso : null,
      },
      pointerLock: {
        loaded: pointerLockPlugin !== null,
        active: pointerLockActive,
        locked: pointerState !== null ? pointerState.locked : false,
        sensitivityRadPerPx:
          pointerState?.sensitivityRadPerPx ??
          options?.pointerLockOptions?.sensitivityRadPerPx ??
          DEFAULT_POINTER_SENSITIVITY_RAD_PER_PX,
        invertY: pointerState?.invertY ?? options?.pointerLockOptions?.invertY ?? false,
      },
    };
  }

  return {
    getMode(): LocalViewMode {
      return mode;
    },
    setMode(nextMode: LocalViewMode): void {
      if (nextMode !== 'walk' && nextMode !== 'drone') {
        throw new LocalViewError('INVALID_COMMAND', `Unsupported mode: ${String(nextMode)}`);
      }
      if (nextMode === 'drone' && !droneActive) {
        throw new LocalViewError(
          'PLUGIN_NOT_ENABLED',
          'Enable the "drone" plugin before switching to drone mode',
        );
      }
      mode = nextMode;
    },
    getPose(): LocalCameraPose {
      return pose;
    },
    setPose(nextPose: LocalCameraPose): void {
      assertPoseValid(nextPose);
      pose = {
        ...nextPose,
        yawRad: normalizeYawRad(nextPose.yawRad),
        pitchRad: clampPitchRad(nextPose.pitchRad),
      };
    },
    enablePlugin(pluginId: LocalViewPluginId): LocalViewPluginCapabilities {
      if (pluginId === 'drone') {
        if (dronePlugin === null) {
          dronePlugin = createDronePlugin(options?.droneOptions);
        }
        droneActive = true;
      } else if (pluginId === 'solar') {
        if (solarPlugin === null) {
          solarPlugin = createSolarPlugin(options?.solarOptions);
        }
        solarActive = true;
      } else if (pluginId === 'pointer_lock') {
        if (pointerLockPlugin === null) {
          pointerLockPlugin = createPointerLockPlugin(options?.pointerLockOptions);
        }
        pointerLockActive = true;
      } else {
        throw new LocalViewError('INVALID_COMMAND', `Unknown plugin id: ${String(pluginId)}`);
      }
      return buildCapabilities();
    },
    disablePlugin(pluginId: LocalViewPluginId): LocalViewPluginCapabilities {
      if (pluginId === 'drone') {
        droneActive = false;
        if (mode === 'drone') {
          mode = 'walk';
        }
      } else if (pluginId === 'solar') {
        solarActive = false;
      } else if (pluginId === 'pointer_lock') {
        pointerLockActive = false;
        if (pointerLockPlugin !== null) {
          pointerLockPlugin.unlock();
        }
      } else {
        throw new LocalViewError('INVALID_COMMAND', `Unknown plugin id: ${String(pluginId)}`);
      }
      return buildCapabilities();
    },
    getCapabilities(): LocalViewPluginCapabilities {
      return buildCapabilities();
    },
    step(cmd, obstacles, terrainElevationFn, dtSec = 1 / 60): LocalViewStepResult {
      const { mode: requestedMode, ...motionInputs } = cmd;
      const targetMode = requestedMode ?? mode;
      if (targetMode === 'drone') {
        if (!droneActive || dronePlugin === null) {
          throw new LocalViewError(
            'PLUGIN_NOT_ENABLED',
            'Drone plugin must be enabled on demand before stepping in drone mode',
          );
        }
        const result = dronePlugin.step(pose, motionInputs, obstacles, terrainElevationFn, dtSec);
        pose = result.pose;
        mode = 'drone';
        return result;
      }
      const walkCmd: MovementCommand = { ...motionInputs, mode: 'walk' };
      const result = stepLocalViewPose(pose, walkCmd, obstacles, terrainElevationFn, dtSec);
      pose = result.pose;
      mode = 'walk';
      return result;
    },
    async lockPointer(adapter?: PointerLockHostAdapter): Promise<boolean> {
      if (!pointerLockActive || pointerLockPlugin === null) {
        throw new LocalViewError(
          'PLUGIN_NOT_ENABLED',
          'Pointer-lock plugin must be enabled on demand before locking pointer',
        );
      }
      return pointerLockPlugin.lock(adapter);
    },
    unlockPointer(adapter?: PointerLockHostAdapter): void {
      if (pointerLockPlugin !== null) {
        pointerLockPlugin.unlock(adapter);
      }
    },
    applyPointerDelta(deltaX: number, deltaY: number): PointerLockDeltaResult {
      if (!pointerLockActive || pointerLockPlugin === null) {
        throw new LocalViewError(
          'PLUGIN_NOT_ENABLED',
          'Pointer-lock plugin must be enabled on demand before applying pointer deltas',
        );
      }
      const result = pointerLockPlugin.applyDelta(pose, deltaX, deltaY);
      pose = result.pose;
      return result;
    },
    computeSolar(latitudeDeg: number, longitudeDeg: number, utcIso: string): SunPositionResult {
      if (!solarActive || solarPlugin === null) {
        throw new LocalViewError(
          'PLUGIN_NOT_ENABLED',
          'Solar plugin must be enabled on demand before computing solar position',
        );
      }
      return solarPlugin.compute(latitudeDeg, longitudeDeg, utcIso);
    },
    describe(
      obstacles: readonly AabbObstacle[],
      terrainElevationFn?: TerrainElevationFn,
    ): LocalViewAgentStateDescriptor {
      const solarResult = solarActive && solarPlugin !== null ? solarPlugin.getLastResult() : null;
      const input: DescribeLocalViewStateInput =
        terrainElevationFn !== undefined
          ? {
              mode,
              pose,
              obstacles,
              capabilities: buildCapabilities(),
              terrainElevationFn,
              solar: solarResult,
            }
          : {
              mode,
              pose,
              obstacles,
              capabilities: buildCapabilities(),
              solar: solarResult,
            };
      return describeLocalViewState(input);
    },
  };
}
