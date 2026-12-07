// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-011).

export interface Point2D {
  readonly eastingM: number;
  readonly northingM: number;
}

export interface Point3D {
  readonly eastingM: number;
  readonly northingM: number;
  readonly elevationM: number;
}

export type TerrainDomainErrorCode =
  | 'INVALID_TERRAIN_GRID'
  | 'INVALID_COORDINATES'
  | 'INVALID_STRATIGRAPHIC_STACK'
  | 'INVALID_SAMPLE_COUNT'
  | 'DEGENERATE_SECTION_LINE'
  | 'INVALID_QUERY_PARAMETERS';

export class TerrainDomainError extends Error {
  public readonly code: TerrainDomainErrorCode;

  constructor(code: TerrainDomainErrorCode, message: string) {
    super(message);
    this.name = 'TerrainDomainError';
    this.code = code;
  }
}

export interface TerrainGridMdt {
  readonly originEastingM: number;
  readonly originNorthingM: number;
  readonly cellSizeM: number;
  readonly cellSizeNorthingM?: number;
  readonly cols: number;
  readonly rows: number;
  /** Row-major elevation nodes (length = rows * cols), index = row * cols + col. */
  readonly elevationsM: readonly number[];
  readonly crsEpsg?: number;
  readonly gridId?: string;
}

export interface TerrainElevationSample {
  readonly elevationM: number;
  readonly insideBounds: boolean;
}

export interface TerrainSlopeAspect {
  readonly slopeDeg: number;
  readonly aspectDeg: number;
  readonly dzDx: number;
  readonly dzDy: number;
  readonly insideBounds: boolean;
}

export interface StratigraphicHorizon {
  readonly id: string;
  readonly name: string;
  readonly lithologyCode: string;
  /** Top-to-bottom stratigraphic order (0 = shallowest layer, strictly increasing downward). */
  readonly orderIndex: number;
  readonly topSurface: TerrainGridMdt;
  readonly baseSurface: TerrainGridMdt;
  readonly colorHex?: string;
  readonly hydraulicConductivityMPerS?: number;
}

export type StratigraphicViolationCode =
  | 'EMPTY_STACK'
  | 'INVALID_HORIZON_ID'
  | 'DUPLICATE_HORIZON_ID'
  | 'INVALID_GRID'
  | 'GRID_GEOMETRY_MISMATCH'
  | 'NON_MONOTONIC_ORDER'
  | 'INTRA_LAYER_INVERSION'
  | 'INTER_LAYER_CROSSING';

export interface StratigraphicViolation {
  readonly code: StratigraphicViolationCode;
  readonly horizonId: string;
  readonly relatedHorizonId?: string;
  readonly col?: number;
  readonly row?: number;
  readonly eastingM?: number;
  readonly northingM?: number;
  readonly upperElevationM?: number;
  readonly lowerElevationM?: number;
  readonly inversionDepthM?: number;
  readonly message: string;
}

export interface StratigraphicStackValidation {
  readonly valid: boolean;
  readonly horizonCount: number;
  readonly checkedNodeCount: number;
  readonly pinchOutNodeCount: number;
  readonly violations: readonly StratigraphicViolation[];
}

export interface ClippingPlane3D {
  readonly normalX: number;
  readonly normalY: number;
  readonly normalZ: number;
  readonly constant: number;
}

export interface CrossSectionLayerSlice {
  readonly horizonId: string;
  readonly name: string;
  readonly lithologyCode: string;
  readonly orderIndex: number;
  readonly topElevationM: number;
  readonly baseElevationM: number;
  readonly thicknessM: number;
  readonly insideBounds: boolean;
}

export interface CrossSectionStation {
  readonly stationIndex: number;
  readonly fraction: number;
  readonly distanceM: number;
  readonly eastingM: number;
  readonly northingM: number;
  readonly insideBounds: boolean;
  readonly layers: readonly CrossSectionLayerSlice[];
}

export interface CrossSectionLayerPoint {
  readonly stationIndex: number;
  readonly distanceM: number;
  readonly eastingM: number;
  readonly northingM: number;
  readonly topElevationM: number;
  readonly baseElevationM: number;
  readonly thicknessM: number;
  readonly insideBounds: boolean;
}

export interface CrossSectionLayerProfile {
  readonly horizonId: string;
  readonly name: string;
  readonly lithologyCode: string;
  readonly orderIndex: number;
  readonly colorHex?: string;
  readonly minThicknessM: number;
  readonly maxThicknessM: number;
  readonly meanThicknessM: number;
  readonly crossSectionAreaM2: number;
  readonly samples: readonly CrossSectionLayerPoint[];
}

export interface CrossSectionProfile {
  readonly startXY: Point2D;
  readonly endXY: Point2D;
  readonly totalLengthM: number;
  readonly azimuthDeg: number;
  readonly sampleCount: number;
  readonly clippingPlane: ClippingPlane3D;
  readonly minElevationM: number;
  readonly maxElevationM: number;
  readonly stations: readonly CrossSectionStation[];
  readonly layers: readonly CrossSectionLayerProfile[];
}

export interface FieldPhotoEntry {
  readonly photoId: string;
  readonly elementId: string;
  readonly capturedAtIso: string;
  readonly sha256Hex: string;
  readonly eastingM: number;
  readonly northingM: number;
  readonly elevationM: number;
  /** Compass azimuth in degrees [0, 360] clockwise from Geographic North. */
  readonly azimuthDeg: number;
  /** Vertical pitch in degrees [-90, 90] (0 = horizon, -90 = nadir, +90 = zenith). */
  readonly pitchDeg: number;
  readonly rollDeg?: number;
  readonly caption?: string;
  readonly photographerName?: string;
  readonly mimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
}

export type FieldPhotoValidationErrorCode =
  | 'INVALID_PHOTO_ID'
  | 'INVALID_ELEMENT_ID'
  | 'INVALID_COORDINATES'
  | 'INVALID_TIMESTAMP'
  | 'INVALID_SHA256_HEX'
  | 'INVALID_AZIMUTH'
  | 'INVALID_PITCH'
  | 'INVALID_ROLL';

export interface FieldPhotoValidationIssue {
  readonly code: FieldPhotoValidationErrorCode;
  readonly field: string;
  readonly message: string;
}

export interface CameraUnitVector3D {
  readonly east: number;
  readonly north: number;
  readonly up: number;
}

export type FieldPhotoRegistrationResult =
  | {
      readonly ok: true;
      readonly photo: FieldPhotoEntry;
      readonly capturedAtEpochMs: number;
      readonly cameraUnitVector3D: CameraUnitVector3D;
    }
  | {
      readonly ok: false;
      readonly issues: readonly FieldPhotoValidationIssue[];
    };

export interface FieldPhotoProximityMatch {
  readonly photo: FieldPhotoEntry;
  readonly distanceM: number;
  readonly bearingFromTargetDeg: number;
}

const GEOMETRY_TOLERANCE_M = 1e-9;
const ELEVATION_TOLERANCE_M = 1e-9;
const GRADIENT_FLAT_EPSILON = 1e-12;
const RAD_TO_DEG = 180 / Math.PI;
const DEG_TO_RAD = Math.PI / 180;
const SHA256_HEX_PATTERN = /^[0-9a-fA-F]{64}$/;
const STRICT_ISO8601_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|[+-]\d{2}:\d{2})$/;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) || Math.abs(value) === 0 ? 0 : value;
}

function cleanTrigComponent(value: number): number {
  return Math.abs(value) < 1e-15 ? 0 : value;
}

function normalizeAzimuth360(degrees: number): number {
  const wrapped = ((degrees % 360) + 360) % 360;
  if (wrapped >= 360 || Math.abs(wrapped - 360) < 1e-12) {
    return 0;
  }
  return normalizeZero(wrapped);
}

function resolveGridSpacing(mdt: TerrainGridMdt): { readonly dx: number; readonly dy: number } {
  return {
    dx: mdt.cellSizeM,
    dy: mdt.cellSizeNorthingM ?? mdt.cellSizeM,
  };
}

function inspectTerrainGridError(mdt: TerrainGridMdt): string | null {
  if (!Number.isFinite(mdt.originEastingM) || !Number.isFinite(mdt.originNorthingM)) {
    return 'MDT origin coordinates must be finite numbers.';
  }
  if (!Number.isFinite(mdt.cellSizeM) || mdt.cellSizeM <= 0) {
    return 'MDT cellSizeM must be a strictly positive finite number.';
  }
  if (
    mdt.cellSizeNorthingM !== undefined &&
    (!Number.isFinite(mdt.cellSizeNorthingM) || mdt.cellSizeNorthingM <= 0)
  ) {
    return 'MDT cellSizeNorthingM must be a strictly positive finite number when provided.';
  }
  if (!Number.isInteger(mdt.cols) || mdt.cols < 1 || !Number.isInteger(mdt.rows) || mdt.rows < 1) {
    return 'MDT dimensions cols and rows must be positive integers.';
  }
  const expectedLength = mdt.cols * mdt.rows;
  if (mdt.elevationsM.length !== expectedLength) {
    return `MDT elevationsM length (${mdt.elevationsM.length}) does not match cols * rows (${expectedLength}).`;
  }
  for (let i = 0; i < expectedLength; i += 1) {
    const z = mdt.elevationsM[i];
    if (z === undefined || !Number.isFinite(z)) {
      return `MDT elevation at flat index ${i} must be a finite number.`;
    }
  }
  return null;
}

export function validateTerrainGrid(mdt: TerrainGridMdt): void {
  const errorMessage = inspectTerrainGridError(mdt);
  if (errorMessage !== null) {
    throw new TerrainDomainError('INVALID_TERRAIN_GRID', errorMessage);
  }
}

function readNodeElevation(mdt: TerrainGridMdt, row: number, col: number): number {
  const idx = row * mdt.cols + col;
  const value = mdt.elevationsM[idx];
  if (value === undefined || !Number.isFinite(value)) {
    throw new TerrainDomainError(
      'INVALID_TERRAIN_GRID',
      `Missing or non-finite elevation at grid node (row=${row}, col=${col}).`,
    );
  }
  return value;
}

function evaluateBilinearClamped(
  mdt: TerrainGridMdt,
  eastingM: number,
  northingM: number,
  dx: number,
  dy: number,
): number {
  const u = (eastingM - mdt.originEastingM) / dx;
  const v = (northingM - mdt.originNorthingM) / dy;

  const uClamped = clamp(u, 0, mdt.cols - 1);
  const vClamped = clamp(v, 0, mdt.rows - 1);

  const c0 = Math.min(Math.floor(uClamped), Math.max(0, mdt.cols - 2));
  const c1 = Math.min(c0 + 1, mdt.cols - 1);
  const r0 = Math.min(Math.floor(vClamped), Math.max(0, mdt.rows - 2));
  const r1 = Math.min(r0 + 1, mdt.rows - 1);

  const tx = mdt.cols > 1 ? clamp(uClamped - c0, 0, 1) : 0;
  const ty = mdt.rows > 1 ? clamp(vClamped - r0, 0, 1) : 0;

  const z00 = readNodeElevation(mdt, r0, c0);
  const z10 = readNodeElevation(mdt, r0, c1);
  const z01 = readNodeElevation(mdt, r1, c0);
  const z11 = readNodeElevation(mdt, r1, c1);

  const zSouth = z00 * (1 - tx) + z10 * tx;
  const zNorth = z01 * (1 - tx) + z11 * tx;
  return normalizeZero(zSouth * (1 - ty) + zNorth * ty);
}

export function sampleTerrainElevation(
  mdt: TerrainGridMdt,
  eastingM: number,
  northingM: number,
): TerrainElevationSample {
  validateTerrainGrid(mdt);
  if (!Number.isFinite(eastingM) || !Number.isFinite(northingM)) {
    throw new TerrainDomainError(
      'INVALID_COORDINATES',
      'Query coordinates eastingM and northingM must be finite numbers.',
    );
  }

  const { dx, dy } = resolveGridSpacing(mdt);
  const minX = mdt.originEastingM;
  const maxX = minX + (mdt.cols - 1) * dx;
  const minY = mdt.originNorthingM;
  const maxY = minY + (mdt.rows - 1) * dy;

  const tolX = 1e-12 * Math.max(1, Math.abs(maxX - minX));
  const tolY = 1e-12 * Math.max(1, Math.abs(maxY - minY));
  const insideBounds =
    eastingM >= minX - tolX &&
    eastingM <= maxX + tolX &&
    northingM >= minY - tolY &&
    northingM <= maxY + tolY;

  const elevationM = evaluateBilinearClamped(mdt, eastingM, northingM, dx, dy);
  return { elevationM, insideBounds };
}

export function computeTerrainSlopeAndAspect(
  mdt: TerrainGridMdt,
  eastingM: number,
  northingM: number,
): TerrainSlopeAspect {
  validateTerrainGrid(mdt);
  if (!Number.isFinite(eastingM) || !Number.isFinite(northingM)) {
    throw new TerrainDomainError(
      'INVALID_COORDINATES',
      'Query coordinates eastingM and northingM must be finite numbers.',
    );
  }

  const { dx, dy } = resolveGridSpacing(mdt);
  const minX = mdt.originEastingM;
  const maxX = minX + (mdt.cols - 1) * dx;
  const minY = mdt.originNorthingM;
  const maxY = minY + (mdt.rows - 1) * dy;

  const tolX = 1e-12 * Math.max(1, Math.abs(maxX - minX));
  const tolY = 1e-12 * Math.max(1, Math.abs(maxY - minY));
  const insideBounds =
    eastingM >= minX - tolX &&
    eastingM <= maxX + tolX &&
    northingM >= minY - tolY &&
    northingM <= maxY + tolY;

  const cx = clamp(eastingM, minX, maxX);
  const cy = clamp(northingM, minY, maxY);

  let dzDx = 0;
  if (mdt.cols > 1) {
    const distWest = cx - minX;
    const distEast = maxX - cx;
    const symmetricStepX = Math.min(dx, distWest, distEast);
    if (symmetricStepX >= dx * 1e-6) {
      const zEast = evaluateBilinearClamped(mdt, cx + symmetricStepX, cy, dx, dy);
      const zWest = evaluateBilinearClamped(mdt, cx - symmetricStepX, cy, dx, dy);
      dzDx = (zEast - zWest) / (2 * symmetricStepX);
    } else if (distWest < distEast) {
      const stepX = Math.min(dx, distEast);
      const zEast = evaluateBilinearClamped(mdt, cx + stepX, cy, dx, dy);
      const zCurr = evaluateBilinearClamped(mdt, cx, cy, dx, dy);
      dzDx = stepX > 0 ? (zEast - zCurr) / stepX : 0;
    } else {
      const stepX = Math.min(dx, distWest);
      const zCurr = evaluateBilinearClamped(mdt, cx, cy, dx, dy);
      const zWest = evaluateBilinearClamped(mdt, cx - stepX, cy, dx, dy);
      dzDx = stepX > 0 ? (zCurr - zWest) / stepX : 0;
    }
  }

  let dzDy = 0;
  if (mdt.rows > 1) {
    const distSouth = cy - minY;
    const distNorth = maxY - cy;
    const symmetricStepY = Math.min(dy, distSouth, distNorth);
    if (symmetricStepY >= dy * 1e-6) {
      const zNorth = evaluateBilinearClamped(mdt, cx, cy + symmetricStepY, dx, dy);
      const zSouth = evaluateBilinearClamped(mdt, cx, cy - symmetricStepY, dx, dy);
      dzDy = (zNorth - zSouth) / (2 * symmetricStepY);
    } else if (distSouth < distNorth) {
      const stepY = Math.min(dy, distNorth);
      const zNorth = evaluateBilinearClamped(mdt, cx, cy + stepY, dx, dy);
      const zCurr = evaluateBilinearClamped(mdt, cx, cy, dx, dy);
      dzDy = stepY > 0 ? (zNorth - zCurr) / stepY : 0;
    } else {
      const stepY = Math.min(dy, distSouth);
      const zCurr = evaluateBilinearClamped(mdt, cx, cy, dx, dy);
      const zSouth = evaluateBilinearClamped(mdt, cx, cy - stepY, dx, dy);
      dzDy = stepY > 0 ? (zCurr - zSouth) / stepY : 0;
    }
  }

  const gradientMag = Math.hypot(dzDx, dzDy);
  if (gradientMag <= GRADIENT_FLAT_EPSILON) {
    return {
      slopeDeg: 0,
      aspectDeg: 0,
      dzDx: 0,
      dzDy: 0,
      insideBounds,
    };
  }

  const slopeDeg = normalizeZero(Math.atan(gradientMag) * RAD_TO_DEG);
  // Aspect = compass azimuth (clockwise from North +Y) of steepest downslope vector (-dzDx, -dzDy).
  const aspectDeg = normalizeAzimuth360(Math.atan2(-dzDx, -dzDy) * RAD_TO_DEG);

  return {
    slopeDeg,
    aspectDeg,
    dzDx: normalizeZero(dzDx),
    dzDy: normalizeZero(dzDy),
    insideBounds,
  };
}

function gridsHaveMatchingGeometry(a: TerrainGridMdt, b: TerrainGridMdt): boolean {
  const spaceA = resolveGridSpacing(a);
  const spaceB = resolveGridSpacing(b);
  return (
    a.cols === b.cols &&
    a.rows === b.rows &&
    Math.abs(a.originEastingM - b.originEastingM) <= GEOMETRY_TOLERANCE_M &&
    Math.abs(a.originNorthingM - b.originNorthingM) <= GEOMETRY_TOLERANCE_M &&
    Math.abs(spaceA.dx - spaceB.dx) <= GEOMETRY_TOLERANCE_M &&
    Math.abs(spaceA.dy - spaceB.dy) <= GEOMETRY_TOLERANCE_M
  );
}

export function validateStratigraphicStack(
  horizons: readonly StratigraphicHorizon[],
): StratigraphicStackValidation {
  if (horizons.length === 0) {
    return {
      valid: false,
      horizonCount: 0,
      checkedNodeCount: 0,
      pinchOutNodeCount: 0,
      violations: [
        {
          code: 'EMPTY_STACK',
          horizonId: '',
          message: 'Stratigraphic stack must contain at least one horizon.',
        },
      ],
    };
  }

  const violations: StratigraphicViolation[] = [];
  const seenIds = new Set<string>();
  const alignedValidHorizons: boolean[] = new Array<boolean>(horizons.length).fill(false);

  let referenceGrid: TerrainGridMdt | null = null;
  let checkedNodeCount = 0;
  let pinchOutNodeCount = 0;

  for (let i = 0; i < horizons.length; i += 1) {
    const horizon = horizons[i];
    if (horizon === undefined) continue;

    const trimmedId = horizon.id.trim();
    if (trimmedId.length === 0) {
      violations.push({
        code: 'INVALID_HORIZON_ID',
        horizonId: horizon.id,
        message: `Horizon at position ${i} has an empty identifier.`,
      });
    } else if (seenIds.has(trimmedId)) {
      violations.push({
        code: 'DUPLICATE_HORIZON_ID',
        horizonId: trimmedId,
        message: `Duplicate horizon identifier "${trimmedId}" found in stratigraphic stack.`,
      });
    } else {
      seenIds.add(trimmedId);
    }

    if (!Number.isFinite(horizon.orderIndex)) {
      violations.push({
        code: 'NON_MONOTONIC_ORDER',
        horizonId: trimmedId || `#${i}`,
        message: `Horizon "${trimmedId || i}" has a non-finite orderIndex.`,
      });
    } else if (i > 0) {
      const prevHorizon = horizons[i - 1];
      if (
        prevHorizon !== undefined &&
        Number.isFinite(prevHorizon.orderIndex) &&
        horizon.orderIndex <= prevHorizon.orderIndex
      ) {
        violations.push({
          code: 'NON_MONOTONIC_ORDER',
          horizonId: trimmedId || `#${i}`,
          relatedHorizonId: prevHorizon.id,
          message: `Horizon "${trimmedId || i}" orderIndex (${horizon.orderIndex}) must be strictly greater than upper horizon "${prevHorizon.id}" (${prevHorizon.orderIndex}).`,
        });
      }
    }

    const topErr = inspectTerrainGridError(horizon.topSurface);
    if (topErr !== null) {
      violations.push({
        code: 'INVALID_GRID',
        horizonId: trimmedId || `#${i}`,
        message: `Invalid topSurface on horizon "${trimmedId || i}": ${topErr}`,
      });
    }

    const baseErr = inspectTerrainGridError(horizon.baseSurface);
    if (baseErr !== null) {
      violations.push({
        code: 'INVALID_GRID',
        horizonId: trimmedId || `#${i}`,
        message: `Invalid baseSurface on horizon "${trimmedId || i}": ${baseErr}`,
      });
    }

    if (topErr !== null || baseErr !== null) {
      continue;
    }

    if (referenceGrid === null) {
      referenceGrid = horizon.topSurface;
    }

    const topAligned = gridsHaveMatchingGeometry(referenceGrid, horizon.topSurface);
    const baseAligned = gridsHaveMatchingGeometry(referenceGrid, horizon.baseSurface);
    if (!topAligned || !baseAligned) {
      violations.push({
        code: 'GRID_GEOMETRY_MISMATCH',
        horizonId: trimmedId || `#${i}`,
        message: `Top/base grid geometry on horizon "${trimmedId || i}" does not match the stack reference grid.`,
      });
      continue;
    }

    alignedValidHorizons[i] = true;

    const { dx, dy } = resolveGridSpacing(horizon.topSurface);
    for (let row = 0; row < horizon.topSurface.rows; row += 1) {
      for (let col = 0; col < horizon.topSurface.cols; col += 1) {
        const zTop = readNodeElevation(horizon.topSurface, row, col);
        const zBase = readNodeElevation(horizon.baseSurface, row, col);
        checkedNodeCount += 1;

        if (zBase > zTop + ELEVATION_TOLERANCE_M) {
          violations.push({
            code: 'INTRA_LAYER_INVERSION',
            horizonId: trimmedId || `#${i}`,
            col,
            row,
            eastingM: horizon.topSurface.originEastingM + col * dx,
            northingM: horizon.topSurface.originNorthingM + row * dy,
            upperElevationM: zTop,
            lowerElevationM: zBase,
            inversionDepthM: zBase - zTop,
            message: `Intra-layer topological inversion in "${trimmedId || i}" at node (row=${row}, col=${col}): base (${zBase} m) exceeds top (${zTop} m).`,
          });
        } else if (Math.abs(zTop - zBase) <= ELEVATION_TOLERANCE_M) {
          pinchOutNodeCount += 1;
        }
      }
    }
  }

  for (let i = 0; i < horizons.length - 1; i += 1) {
    if (alignedValidHorizons[i] !== true || alignedValidHorizons[i + 1] !== true) {
      continue;
    }
    const upper = horizons[i];
    const lower = horizons[i + 1];
    if (upper === undefined || lower === undefined) continue;

    const { dx, dy } = resolveGridSpacing(upper.baseSurface);
    for (let row = 0; row < upper.baseSurface.rows; row += 1) {
      for (let col = 0; col < upper.baseSurface.cols; col += 1) {
        const upperBase = readNodeElevation(upper.baseSurface, row, col);
        const lowerTop = readNodeElevation(lower.topSurface, row, col);

        if (lowerTop > upperBase + ELEVATION_TOLERANCE_M) {
          violations.push({
            code: 'INTER_LAYER_CROSSING',
            horizonId: lower.id,
            relatedHorizonId: upper.id,
            col,
            row,
            eastingM: upper.baseSurface.originEastingM + col * dx,
            northingM: upper.baseSurface.originNorthingM + row * dy,
            upperElevationM: upperBase,
            lowerElevationM: lowerTop,
            inversionDepthM: lowerTop - upperBase,
            message: `Topological crossing at node (row=${row}, col=${col}): lower horizon "${lower.id}" top (${lowerTop} m) rises above upper horizon "${upper.id}" base (${upperBase} m).`,
          });
        }
      }
    }
  }

  return {
    valid: violations.length === 0,
    horizonCount: horizons.length,
    checkedNodeCount,
    pinchOutNodeCount,
    violations,
  };
}

export function extractGeologicalCrossSection(
  horizons: readonly StratigraphicHorizon[],
  startXY: Point2D,
  endXY: Point2D,
  sampleCount: number,
): CrossSectionProfile {
  if (
    !Number.isFinite(startXY.eastingM) ||
    !Number.isFinite(startXY.northingM) ||
    !Number.isFinite(endXY.eastingM) ||
    !Number.isFinite(endXY.northingM)
  ) {
    throw new TerrainDomainError(
      'INVALID_COORDINATES',
      'Cross-section endpoints startXY and endXY must have finite eastingM and northingM values.',
    );
  }

  if (!Number.isInteger(sampleCount) || sampleCount < 2) {
    throw new TerrainDomainError(
      'INVALID_SAMPLE_COUNT',
      'Cross-section sampleCount must be an integer greater than or equal to 2.',
    );
  }

  const deltaX = endXY.eastingM - startXY.eastingM;
  const deltaY = endXY.northingM - startXY.northingM;
  const totalLengthM = Math.hypot(deltaX, deltaY);
  if (totalLengthM <= GEOMETRY_TOLERANCE_M) {
    throw new TerrainDomainError(
      'DEGENERATE_SECTION_LINE',
      'Cross-section startXY and endXY must be distinct points with non-zero separation.',
    );
  }

  const stackValidation = validateStratigraphicStack(horizons);
  if (!stackValidation.valid) {
    const firstViolation = stackValidation.violations[0];
    throw new TerrainDomainError(
      'INVALID_STRATIGRAPHIC_STACK',
      firstViolation !== undefined
        ? `${firstViolation.code}: ${firstViolation.message}`
        : 'Cannot extract geological cross-section from an invalid stratigraphic stack.',
    );
  }

  const unitTangentX = deltaX / totalLengthM;
  const unitTangentY = deltaY / totalLengthM;
  const normalX = normalizeZero(-unitTangentY);
  const normalY = normalizeZero(unitTangentX);
  const constant = normalizeZero(-(normalX * startXY.eastingM + normalY * startXY.northingM));
  const clippingPlane: ClippingPlane3D = {
    normalX,
    normalY,
    normalZ: 0,
    constant,
  };
  const azimuthDeg = normalizeAzimuth360(Math.atan2(deltaX, deltaY) * RAD_TO_DEG);

  const layerPointsAccumulator: CrossSectionLayerPoint[][] = horizons.map(() => []);
  const stations: CrossSectionStation[] = [];
  let minElevationM = Number.POSITIVE_INFINITY;
  let maxElevationM = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < sampleCount; i += 1) {
    const fraction = i / (sampleCount - 1);
    const distanceM = normalizeZero(fraction * totalLengthM);
    const eastingM = startXY.eastingM + fraction * deltaX;
    const northingM = startXY.northingM + fraction * deltaY;

    const slices: CrossSectionLayerSlice[] = [];
    let stationInsideBounds = true;

    for (let hIdx = 0; hIdx < horizons.length; hIdx += 1) {
      const horizon = horizons[hIdx];
      const pointBucket = layerPointsAccumulator[hIdx];
      if (horizon === undefined || pointBucket === undefined) continue;

      const topSample = sampleTerrainElevation(horizon.topSurface, eastingM, northingM);
      const baseSample = sampleTerrainElevation(horizon.baseSurface, eastingM, northingM);
      const topElevationM = topSample.elevationM;
      const baseElevationM = baseSample.elevationM;
      const thicknessM = normalizeZero(Math.max(0, topElevationM - baseElevationM));
      const layerInsideBounds = topSample.insideBounds && baseSample.insideBounds;

      if (!layerInsideBounds) {
        stationInsideBounds = false;
      }

      if (baseElevationM < minElevationM) minElevationM = baseElevationM;
      if (topElevationM > maxElevationM) maxElevationM = topElevationM;

      slices.push({
        horizonId: horizon.id,
        name: horizon.name,
        lithologyCode: horizon.lithologyCode,
        orderIndex: horizon.orderIndex,
        topElevationM,
        baseElevationM,
        thicknessM,
        insideBounds: layerInsideBounds,
      });

      pointBucket.push({
        stationIndex: i,
        distanceM,
        eastingM,
        northingM,
        topElevationM,
        baseElevationM,
        thicknessM,
        insideBounds: layerInsideBounds,
      });
    }

    stations.push({
      stationIndex: i,
      fraction,
      distanceM,
      eastingM,
      northingM,
      insideBounds: stationInsideBounds,
      layers: slices,
    });
  }

  const layers: CrossSectionLayerProfile[] = [];
  for (let hIdx = 0; hIdx < horizons.length; hIdx += 1) {
    const horizon = horizons[hIdx];
    const samples = layerPointsAccumulator[hIdx];
    if (horizon === undefined || samples === undefined) continue;

    let minThicknessM = Number.POSITIVE_INFINITY;
    let maxThicknessM = Number.NEGATIVE_INFINITY;
    let thicknessSum = 0;
    let crossSectionAreaM2 = 0;

    for (let i = 0; i < samples.length; i += 1) {
      const pt = samples[i];
      if (pt === undefined) continue;
      if (pt.thicknessM < minThicknessM) minThicknessM = pt.thicknessM;
      if (pt.thicknessM > maxThicknessM) maxThicknessM = pt.thicknessM;
      thicknessSum += pt.thicknessM;

      if (i > 0) {
        const prev = samples[i - 1];
        if (prev !== undefined) {
          const segmentDs = pt.distanceM - prev.distanceM;
          crossSectionAreaM2 += 0.5 * (prev.thicknessM + pt.thicknessM) * segmentDs;
        }
      }
    }

    layers.push({
      horizonId: horizon.id,
      name: horizon.name,
      lithologyCode: horizon.lithologyCode,
      orderIndex: horizon.orderIndex,
      ...(horizon.colorHex !== undefined ? { colorHex: horizon.colorHex } : {}),
      minThicknessM: Number.isFinite(minThicknessM) ? minThicknessM : 0,
      maxThicknessM: Number.isFinite(maxThicknessM) ? maxThicknessM : 0,
      meanThicknessM: samples.length > 0 ? thicknessSum / samples.length : 0,
      crossSectionAreaM2: normalizeZero(crossSectionAreaM2),
      samples,
    });
  }

  return {
    startXY: { eastingM: startXY.eastingM, northingM: startXY.northingM },
    endXY: { eastingM: endXY.eastingM, northingM: endXY.northingM },
    totalLengthM,
    azimuthDeg,
    sampleCount,
    clippingPlane,
    minElevationM: Number.isFinite(minElevationM) ? minElevationM : 0,
    maxElevationM: Number.isFinite(maxElevationM) ? maxElevationM : 0,
    stations,
    layers,
  };
}

function daysInCalendarMonth(year: number, month: number): number {
  switch (month) {
    case 2: {
      const isLeapYear = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
      return isLeapYear ? 29 : 28;
    }
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

function parseStrictIsoTimestampMs(rawIso: string): number | null {
  const trimmed = rawIso.trim();
  const match = STRICT_ISO8601_PATTERN.exec(trimmed);
  if (match === null) {
    return null;
  }

  const [, yearStr, monthStr, dayStr, hourStr, minuteStr, secondStr, , tzStr] = match;
  if (
    yearStr === undefined ||
    monthStr === undefined ||
    dayStr === undefined ||
    hourStr === undefined ||
    minuteStr === undefined ||
    secondStr === undefined ||
    tzStr === undefined
  ) {
    return null;
  }

  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const hour = Number(hourStr);
  const minute = Number(minuteStr);
  const second = Number(secondStr);

  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInCalendarMonth(year, month)) return null;
  if (hour > 23 || minute > 59 || second > 59) return null;

  if (tzStr !== 'Z') {
    const tzHour = Number(tzStr.slice(1, 3));
    const tzMinute = Number(tzStr.slice(4, 6));
    if (tzHour > 23 || tzMinute > 59) {
      return null;
    }
  }

  const epochMs = Date.parse(trimmed);
  return Number.isFinite(epochMs) ? epochMs : null;
}

function computeCameraUnitVector3D(azimuthDeg: number, pitchDeg: number): CameraUnitVector3D {
  const azRad = azimuthDeg * DEG_TO_RAD;
  const pitchRad = pitchDeg * DEG_TO_RAD;
  const cosPitch = Math.cos(pitchRad);

  return {
    east: cleanTrigComponent(cosPitch * Math.sin(azRad)),
    north: cleanTrigComponent(cosPitch * Math.cos(azRad)),
    up: cleanTrigComponent(Math.sin(pitchRad)),
  };
}

export function registerFieldPhoto(entry: FieldPhotoEntry): FieldPhotoRegistrationResult {
  const issues: FieldPhotoValidationIssue[] = [];

  const trimmedPhotoId = typeof entry.photoId === 'string' ? entry.photoId.trim() : '';
  if (trimmedPhotoId.length === 0) {
    issues.push({
      code: 'INVALID_PHOTO_ID',
      field: 'photoId',
      message: 'Field photo requires a non-empty photoId.',
    });
  }

  const trimmedElementId = typeof entry.elementId === 'string' ? entry.elementId.trim() : '';
  if (trimmedElementId.length === 0) {
    issues.push({
      code: 'INVALID_ELEMENT_ID',
      field: 'elementId',
      message: 'Field photo requires a non-empty elementId linking it to a digital twin element.',
    });
  }

  if (!Number.isFinite(entry.eastingM)) {
    issues.push({
      code: 'INVALID_COORDINATES',
      field: 'eastingM',
      message: 'Field photo eastingM must be a finite number.',
    });
  }
  if (!Number.isFinite(entry.northingM)) {
    issues.push({
      code: 'INVALID_COORDINATES',
      field: 'northingM',
      message: 'Field photo northingM must be a finite number.',
    });
  }
  if (!Number.isFinite(entry.elevationM)) {
    issues.push({
      code: 'INVALID_COORDINATES',
      field: 'elevationM',
      message: 'Field photo elevationM must be a finite number.',
    });
  }

  const trimmedTimestamp = typeof entry.capturedAtIso === 'string' ? entry.capturedAtIso.trim() : '';
  const capturedAtEpochMs = parseStrictIsoTimestampMs(trimmedTimestamp);
  if (capturedAtEpochMs === null) {
    issues.push({
      code: 'INVALID_TIMESTAMP',
      field: 'capturedAtIso',
      message:
        'Field photo capturedAtIso must be a valid ISO-8601 timestamp with timezone (e.g. 2026-11-24T12:00:00Z).',
    });
  }

  const trimmedHash = typeof entry.sha256Hex === 'string' ? entry.sha256Hex.trim() : '';
  if (!SHA256_HEX_PATTERN.test(trimmedHash)) {
    issues.push({
      code: 'INVALID_SHA256_HEX',
      field: 'sha256Hex',
      message: 'Field photo sha256Hex must be an exact 64-character hexadecimal SHA-256 digest.',
    });
  }

  if (!Number.isFinite(entry.azimuthDeg) || entry.azimuthDeg < 0 || entry.azimuthDeg > 360) {
    issues.push({
      code: 'INVALID_AZIMUTH',
      field: 'azimuthDeg',
      message: 'Camera azimuthDeg must be a finite angle within [0, 360] degrees.',
    });
  }

  if (!Number.isFinite(entry.pitchDeg) || entry.pitchDeg < -90 || entry.pitchDeg > 90) {
    issues.push({
      code: 'INVALID_PITCH',
      field: 'pitchDeg',
      message: 'Camera pitchDeg must be a finite angle within [-90, 90] degrees.',
    });
  }

  if (
    entry.rollDeg !== undefined &&
    (!Number.isFinite(entry.rollDeg) || entry.rollDeg < -180 || entry.rollDeg > 180)
  ) {
    issues.push({
      code: 'INVALID_ROLL',
      field: 'rollDeg',
      message: 'Camera rollDeg must be a finite angle within [-180, 180] degrees when provided.',
    });
  }

  if (issues.length > 0 || capturedAtEpochMs === null) {
    return { ok: false, issues };
  }

  const trimmedCaption = entry.caption?.trim();
  const trimmedPhotographer = entry.photographerName?.trim();

  const normalizedPhoto: FieldPhotoEntry = {
    photoId: trimmedPhotoId,
    elementId: trimmedElementId,
    capturedAtIso: trimmedTimestamp,
    sha256Hex: trimmedHash.toLowerCase(),
    eastingM: normalizeZero(entry.eastingM),
    northingM: normalizeZero(entry.northingM),
    elevationM: normalizeZero(entry.elevationM),
    azimuthDeg: normalizeZero(entry.azimuthDeg),
    pitchDeg: normalizeZero(entry.pitchDeg),
    ...(entry.rollDeg !== undefined ? { rollDeg: normalizeZero(entry.rollDeg) } : {}),
    ...(trimmedCaption !== undefined && trimmedCaption.length > 0 ? { caption: trimmedCaption } : {}),
    ...(trimmedPhotographer !== undefined && trimmedPhotographer.length > 0
      ? { photographerName: trimmedPhotographer }
      : {}),
    ...(entry.mimeType !== undefined ? { mimeType: entry.mimeType } : {}),
  };

  return {
    ok: true,
    photo: normalizedPhoto,
    capturedAtEpochMs,
    cameraUnitVector3D: computeCameraUnitVector3D(normalizedPhoto.azimuthDeg, normalizedPhoto.pitchDeg),
  };
}

export function queryPhotosNearPoint(
  photos: readonly FieldPhotoEntry[],
  targetXY: Point2D,
  radiusM: number,
): readonly FieldPhotoProximityMatch[] {
  if (!Number.isFinite(targetXY.eastingM) || !Number.isFinite(targetXY.northingM)) {
    throw new TerrainDomainError(
      'INVALID_QUERY_PARAMETERS',
      'Proximity query targetXY must have finite eastingM and northingM coordinates.',
    );
  }
  if (!Number.isFinite(radiusM) || radiusM < 0) {
    throw new TerrainDomainError(
      'INVALID_QUERY_PARAMETERS',
      'Proximity query radiusM must be a non-negative finite number.',
    );
  }

  const matches: FieldPhotoProximityMatch[] = [];

  for (const photo of photos) {
    if (!Number.isFinite(photo.eastingM) || !Number.isFinite(photo.northingM)) {
      throw new TerrainDomainError(
        'INVALID_COORDINATES',
        `Field photo "${photo.photoId}" contains non-finite horizontal coordinates.`,
      );
    }

    const dx = photo.eastingM - targetXY.eastingM;
    const dy = photo.northingM - targetXY.northingM;
    const distanceM = normalizeZero(Math.hypot(dx, dy));

    if (distanceM <= radiusM + 1e-12) {
      const bearingFromTargetDeg =
        distanceM <= 1e-12 ? 0 : normalizeAzimuth360(Math.atan2(dx, dy) * RAD_TO_DEG);
      matches.push({
        photo,
        distanceM,
        bearingFromTargetDeg,
      });
    }
  }

  matches.sort((a, b) => {
    const distDiff = a.distanceM - b.distanceM;
    if (Math.abs(distDiff) > 1e-12) {
      return distDiff;
    }
    if (a.photo.capturedAtIso !== b.photo.capturedAtIso) {
      return a.photo.capturedAtIso < b.photo.capturedAtIso ? -1 : 1;
    }
    if (a.photo.photoId !== b.photo.photoId) {
      return a.photo.photoId < b.photo.photoId ? -1 : 1;
    }
    return 0;
  });

  return matches;
}
