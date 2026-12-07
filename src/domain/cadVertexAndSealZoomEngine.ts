// AGPL-3.0-only - Clean-room unified 3D vertical exaggeration (DP-22), pure CAD vertex math,
// out-of-viewport detector, expandable ISO 14021 self-declaration model (DP-35/36, INV-ORIG-008)
// and AGPL-3.0 §13 / Cookies / LGPD compliance utilities for ecbyts-zero.
// Pure browser + Node 22 TypeScript: zero Node built-ins, zero Three.js, zero DOM globals, zero any.

import type { TwinElement, TwinProjectSnapshot } from '../contracts/types.ts';

// ---------------------------------------------------------------------------
// 1. Unified Global Vertical Exaggeration (DP-22)
// ---------------------------------------------------------------------------

export const GLOBAL_VERTICAL_EXAGGERATION_MIN = 0.5 as const;
export const GLOBAL_VERTICAL_EXAGGERATION_MAX = 10 as const;
export const GLOBAL_VERTICAL_EXAGGERATION_DEFAULT = 1 as const;
export const GLOBAL_VERTICAL_EXAGGERATION_PRESETS = Object.freeze([1, 2, 3, 5] as const);

export type GlobalVerticalExaggerationPreset =
  (typeof GLOBAL_VERTICAL_EXAGGERATION_PRESETS)[number];

export type VerticalScaleTargetLayer = 'terrain' | 'geology' | 'wells' | 'plumes';

export interface UnifiedVerticalScaleSummary {
  readonly factor: number;
  readonly label: string;
  readonly targets: readonly ['terrain', 'geology', 'wells', 'plumes'];
  readonly terrainScaleY: number;
  readonly geologyScaleY: number;
  readonly wellsScaleY: number;
  readonly plumesScaleY: number;
  readonly summaryPtBr: string;
}

function roundDecimal(value: number, decimals = 6): number {
  if (!Number.isFinite(value)) return 0;
  const mul = 10 ** decimals;
  const rounded = Math.round(value * mul) / mul;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function clampGlobalVerticalExaggeration(value: number): number {
  if (!Number.isFinite(value)) {
    return GLOBAL_VERTICAL_EXAGGERATION_DEFAULT;
  }
  const clamped = Math.max(
    GLOBAL_VERTICAL_EXAGGERATION_MIN,
    Math.min(GLOBAL_VERTICAL_EXAGGERATION_MAX, value),
  );
  return roundDecimal(clamped, 3);
}

export function cycleGlobalVerticalExaggerationPreset(
  current: number,
): GlobalVerticalExaggerationPreset {
  const safe = clampGlobalVerticalExaggeration(current);
  for (const preset of GLOBAL_VERTICAL_EXAGGERATION_PRESETS) {
    if (preset > safe + 0.01) {
      return preset;
    }
  }
  return GLOBAL_VERTICAL_EXAGGERATION_PRESETS[0];
}

export function buildUnifiedVerticalScaleSummary(factor: number): UnifiedVerticalScaleSummary {
  const safeFactor = clampGlobalVerticalExaggeration(factor);
  const formatted = Number.isInteger(safeFactor)
    ? `${String(safeFactor)}x`
    : `${safeFactor.toFixed(1).replace(/\.0$/, '')}x`;
  return Object.freeze({
    factor: safeFactor,
    label: formatted,
    targets: Object.freeze(['terrain', 'geology', 'wells', 'plumes'] as const),
    terrainScaleY: safeFactor,
    geologyScaleY: safeFactor,
    wellsScaleY: safeFactor,
    plumesScaleY: safeFactor,
    summaryPtBr: `Exageração vertical única ${formatted} sincronizada em terreno, camadas geológicas, poços e plumas.`,
  });
}

// ---------------------------------------------------------------------------
// 2. Pure CAD Vertex / XYZ / Snap / Global-Local / Lock / Mirror Math
// ---------------------------------------------------------------------------

export interface CadVertex3D {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export const CAD_SNAP_STEPS_METERS = Object.freeze([0.1, 0.25, 0.5, 1, 2, 5, 10] as const);

export type CadSnapStepMeters = (typeof CAD_SNAP_STEPS_METERS)[number];

export type CadCoordinateFrame = 'global' | 'local';

export type CadVertexBlockedReason =
  | 'ELEMENT_LOCKED'
  | 'MIN_VERTICES_REACHED'
  | 'INVALID_VERTEX_INDEX'
  | 'INVALID_COORDINATE';

export interface CadVertexEditState {
  readonly elementId: string;
  readonly vertices: readonly CadVertex3D[];
  readonly baselineVertices: readonly CadVertex3D[];
  readonly selectedIndex: number;
  readonly snapEnabled: boolean;
  readonly snapStepMeters: CadSnapStepMeters;
  readonly coordinateFrame: CadCoordinateFrame;
  readonly originOffset: CadVertex3D;
  readonly locked: boolean;
  readonly blockedReason: CadVertexBlockedReason | null;
}

export interface CadVertexOperationOptions {
  readonly snapEnabled?: boolean;
  readonly snapStepMeters?: CadSnapStepMeters;
  readonly coordinateFrame?: CadCoordinateFrame;
  readonly originOffset?: CadVertex3D;
  readonly locked?: boolean;
}

export interface CadVertexOperationResult {
  readonly vertices: readonly CadVertex3D[];
  readonly changed: boolean;
  readonly selectedIndex: number;
  readonly blockedReason: CadVertexBlockedReason | null;
}

function freezeVertex(v: CadVertex3D): CadVertex3D {
  return Object.freeze({
    x: roundDecimal(v.x, 4),
    y: roundDecimal(v.y, 4),
    z: roundDecimal(v.z, 4),
  });
}

export function snapCoordinate(v: number, stepM: number): number {
  if (!Number.isFinite(v)) {
    return 0;
  }
  if (!Number.isFinite(stepM) || stepM <= 0) {
    return roundDecimal(v, 4);
  }
  const snapped = Math.round(v / stepM) * stepM;
  return roundDecimal(snapped, 4);
}

export function toFrameVertex(
  globalVertex: CadVertex3D,
  frame: CadCoordinateFrame,
  origin: CadVertex3D,
): CadVertex3D {
  if (frame === 'local') {
    return freezeVertex({
      x: globalVertex.x - origin.x,
      y: globalVertex.y - origin.y,
      z: globalVertex.z - origin.z,
    });
  }
  return freezeVertex(globalVertex);
}

export function fromFrameVertex(
  frameVertex: CadVertex3D,
  frame: CadCoordinateFrame,
  origin: CadVertex3D,
): CadVertex3D {
  if (frame === 'local') {
    return freezeVertex({
      x: frameVertex.x + origin.x,
      y: frameVertex.y + origin.y,
      z: frameVertex.z + origin.z,
    });
  }
  return freezeVertex(frameVertex);
}

function parseSavedVerticesJson(raw: unknown): readonly CadVertex3D[] | null {
  if (typeof raw !== 'string' || raw.trim().length < 2) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length < 3) {
      return null;
    }
    const out: CadVertex3D[] = [];
    for (const item of parsed) {
      if (typeof item !== 'object' || item === null) return null;
      const rec = item as Record<string, unknown>;
      const x = Number(rec['x']);
      const y = Number(rec['y']);
      const z = Number(rec['z']);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
        return null;
      }
      out.push(freezeVertex({ x, y, z }));
    }
    return Object.freeze(out);
  } catch {
    return null;
  }
}

export function buildDefaultFootprintVerticesForElement(
  element: TwinElement,
): readonly CadVertex3D[] {
  const saved = parseSavedVerticesJson(element.attributes['cadVerticesJson']);
  if (saved !== null) {
    return saved;
  }
  const halfW = Math.max(0.5, Math.abs(element.dimensions.width) * 0.5);
  const halfD = Math.max(0.5, Math.abs(element.dimensions.depth) * 0.5);
  const cx = Number.isFinite(element.position.x) ? element.position.x : 0;
  const cy = Number.isFinite(element.position.y) ? element.position.y : 0;
  const cz = Number.isFinite(element.position.z) ? element.position.z : 0;

  return Object.freeze([
    freezeVertex({ x: cx - halfW, y: cy - halfD, z: cz }),
    freezeVertex({ x: cx + halfW, y: cy - halfD, z: cz }),
    freezeVertex({ x: cx + halfW, y: cy + halfD, z: cz }),
    freezeVertex({ x: cx - halfW, y: cy + halfD, z: cz }),
  ]);
}

export function createCadVertexEditStateFromElement(
  element: TwinElement,
  options?: {
    readonly snapEnabled?: boolean;
    readonly snapStepMeters?: CadSnapStepMeters;
    readonly coordinateFrame?: CadCoordinateFrame;
  },
): CadVertexEditState {
  const vertices = buildDefaultFootprintVerticesForElement(element);
  const locked = element.attributes['cadLocked'] === true;
  return Object.freeze({
    elementId: element.id,
    vertices,
    baselineVertices: vertices,
    selectedIndex: 0,
    snapEnabled: options?.snapEnabled ?? true,
    snapStepMeters: options?.snapStepMeters ?? 0.5,
    coordinateFrame: options?.coordinateFrame ?? 'global',
    originOffset: freezeVertex({
      x: element.position.x,
      y: element.position.y,
      z: element.position.z,
    }),
    locked,
    blockedReason: null,
  });
}

export function setVertexCoordinates(
  vertices: readonly CadVertex3D[],
  index: number,
  xyz: Partial<CadVertex3D>,
  options?: CadVertexOperationOptions,
): CadVertexOperationResult {
  const maxIndex = Math.max(0, vertices.length - 1);
  if (!Number.isFinite(index)) {
    return Object.freeze({
      vertices,
      changed: false,
      selectedIndex: 0,
      blockedReason: options?.locked === true ? 'ELEMENT_LOCKED' : 'INVALID_VERTEX_INDEX',
    });
  }
  const safeIndex = Math.trunc(index);
  if (options?.locked === true) {
    return Object.freeze({
      vertices,
      changed: false,
      selectedIndex: Math.max(0, Math.min(maxIndex, safeIndex)),
      blockedReason: 'ELEMENT_LOCKED',
    });
  }
  if (safeIndex < 0 || safeIndex >= vertices.length) {
    return Object.freeze({
      vertices,
      changed: false,
      selectedIndex: maxIndex,
      blockedReason: 'INVALID_VERTEX_INDEX',
    });
  }

  const currentGlobal = vertices[safeIndex]!;
  const frame: CadCoordinateFrame = options?.coordinateFrame ?? 'global';
  const origin: CadVertex3D = options?.originOffset ?? { x: 0, y: 0, z: 0 };
  const currentInFrame = toFrameVertex(currentGlobal, frame, origin);

  const rawX = xyz.x !== undefined ? xyz.x : currentInFrame.x;
  const rawY = xyz.y !== undefined ? xyz.y : currentInFrame.y;
  const rawZ = xyz.z !== undefined ? xyz.z : currentInFrame.z;

  if (!Number.isFinite(rawX) || !Number.isFinite(rawY) || !Number.isFinite(rawZ)) {
    return Object.freeze({
      vertices,
      changed: false,
      selectedIndex: safeIndex,
      blockedReason: 'INVALID_COORDINATE',
    });
  }

  const shouldSnap = options?.snapEnabled ?? options?.snapStepMeters !== undefined;
  const snapStep = options?.snapStepMeters ?? 0.5;
  const snappedFrame: CadVertex3D = shouldSnap
    ? freezeVertex({
        x: snapCoordinate(rawX, snapStep),
        y: snapCoordinate(rawY, snapStep),
        z: snapCoordinate(rawZ, snapStep),
      })
    : freezeVertex({ x: rawX, y: rawY, z: rawZ });

  const nextGlobal = fromFrameVertex(snappedFrame, frame, origin);
  const nextList = vertices.map((v, i) => (i === safeIndex ? nextGlobal : freezeVertex(v)));

  return Object.freeze({
    vertices: Object.freeze(nextList),
    changed: true,
    selectedIndex: safeIndex,
    blockedReason: null,
  });
}

export function addVertexMidpointOrPoint(
  vertices: readonly CadVertex3D[],
  afterIndex?: number,
  point?: CadVertex3D,
  options?: {
    readonly locked?: boolean;
    readonly snapEnabled?: boolean;
    readonly snapStepMeters?: CadSnapStepMeters;
  },
): CadVertexOperationResult {
  const baseIdx =
    afterIndex !== undefined && Number.isFinite(afterIndex)
      ? Math.max(0, Math.min(Math.max(0, vertices.length - 1), Math.trunc(afterIndex)))
      : Math.max(0, vertices.length - 1);

  if (options?.locked === true) {
    return Object.freeze({
      vertices,
      changed: false,
      selectedIndex: baseIdx,
      blockedReason: 'ELEMENT_LOCKED',
    });
  }

  let candidate: CadVertex3D;
  if (point !== undefined) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y) || !Number.isFinite(point.z)) {
      return Object.freeze({
        vertices,
        changed: false,
        selectedIndex: baseIdx,
        blockedReason: 'INVALID_COORDINATE',
      });
    }
    candidate = point;
  } else if (vertices.length >= 2) {
    const a = vertices[baseIdx]!;
    const b = vertices[(baseIdx + 1) % vertices.length]!;
    candidate = {
      x: (a.x + b.x) * 0.5,
      y: (a.y + b.y) * 0.5,
      z: (a.z + b.z) * 0.5,
    };
  } else if (vertices.length === 1) {
    const a = vertices[0]!;
    candidate = { x: a.x + 1, y: a.y, z: a.z };
  } else {
    candidate = { x: 0, y: 0, z: 0 };
  }

  const shouldSnap = options?.snapEnabled === true && options.snapStepMeters !== undefined;
  const finalPoint = shouldSnap
    ? freezeVertex({
        x: snapCoordinate(candidate.x, options.snapStepMeters!),
        y: snapCoordinate(candidate.y, options.snapStepMeters!),
        z: snapCoordinate(candidate.z, options.snapStepMeters!),
      })
    : freezeVertex(candidate);

  const insertAt = vertices.length === 0 ? 0 : baseIdx + 1;
  const next = [
    ...vertices.slice(0, insertAt).map(freezeVertex),
    finalPoint,
    ...vertices.slice(insertAt).map(freezeVertex),
  ];

  return Object.freeze({
    vertices: Object.freeze(next),
    changed: true,
    selectedIndex: insertAt,
    blockedReason: null,
  });
}

export function deleteVertexSafe(
  vertices: readonly CadVertex3D[],
  index: number,
  minVertices = 3,
  options?: { readonly locked?: boolean },
): CadVertexOperationResult {
  const maxIndex = Math.max(0, vertices.length - 1);
  if (!Number.isFinite(index)) {
    return Object.freeze({
      vertices,
      changed: false,
      selectedIndex: 0,
      blockedReason: options?.locked === true ? 'ELEMENT_LOCKED' : 'INVALID_VERTEX_INDEX',
    });
  }
  const safeIndex = Math.trunc(index);
  if (options?.locked === true) {
    return Object.freeze({
      vertices,
      changed: false,
      selectedIndex: Math.max(0, Math.min(maxIndex, safeIndex)),
      blockedReason: 'ELEMENT_LOCKED',
    });
  }
  const safeMin = Math.max(1, Math.trunc(Number.isFinite(minVertices) ? minVertices : 3));
  if (vertices.length <= safeMin) {
    return Object.freeze({
      vertices,
      changed: false,
      selectedIndex: Math.max(0, Math.min(maxIndex, safeIndex)),
      blockedReason: 'MIN_VERTICES_REACHED',
    });
  }
  if (safeIndex < 0 || safeIndex >= vertices.length) {
    return Object.freeze({
      vertices,
      changed: false,
      selectedIndex: maxIndex,
      blockedReason: 'INVALID_VERTEX_INDEX',
    });
  }

  const next = vertices.filter((_, i) => i !== safeIndex).map(freezeVertex);
  const nextSelected = Math.max(0, Math.min(next.length - 1, safeIndex));

  return Object.freeze({
    vertices: Object.freeze(next),
    changed: true,
    selectedIndex: nextSelected,
    blockedReason: null,
  });
}

export function resetVerticesToBaseline(
  baseline: readonly CadVertex3D[],
  options?: {
    readonly locked?: boolean;
    readonly currentVertices?: readonly CadVertex3D[];
  },
): CadVertexOperationResult {
  if (options?.locked === true) {
    const preserved = options.currentVertices ?? baseline;
    return Object.freeze({
      vertices: preserved,
      changed: false,
      selectedIndex: 0,
      blockedReason: 'ELEMENT_LOCKED',
    });
  }
  const cloned = Object.freeze(baseline.map(freezeVertex));
  return Object.freeze({
    vertices: cloned,
    changed: true,
    selectedIndex: 0,
    blockedReason: null,
  });
}

export function mirrorVerticesAcrossAxis(
  vertices: readonly CadVertex3D[],
  axis: 'x' | 'y',
  frame: CadCoordinateFrame = 'local',
  options?: {
    readonly locked?: boolean;
    readonly pivot?: CadVertex3D;
  },
): CadVertexOperationResult {
  if (options?.locked === true) {
    return Object.freeze({
      vertices,
      changed: false,
      selectedIndex: 0,
      blockedReason: 'ELEMENT_LOCKED',
    });
  }
  if (vertices.length === 0) {
    return Object.freeze({
      vertices,
      changed: false,
      selectedIndex: 0,
      blockedReason: null,
    });
  }

  for (const v of vertices) {
    if (!Number.isFinite(v.x) || !Number.isFinite(v.y) || !Number.isFinite(v.z)) {
      return Object.freeze({
        vertices,
        changed: false,
        selectedIndex: 0,
        blockedReason: 'INVALID_COORDINATE',
      });
    }
  }

  let pivotX = 0;
  let pivotY = 0;
  if (frame === 'local') {
    if (options?.pivot !== undefined) {
      if (!Number.isFinite(options.pivot.x) || !Number.isFinite(options.pivot.y)) {
        return Object.freeze({
          vertices,
          changed: false,
          selectedIndex: 0,
          blockedReason: 'INVALID_COORDINATE',
        });
      }
      pivotX = options.pivot.x;
      pivotY = options.pivot.y;
    } else {
      let sumX = 0;
      let sumY = 0;
      for (const v of vertices) {
        sumX += v.x;
        sumY += v.y;
      }
      pivotX = sumX / vertices.length;
      pivotY = sumY / vertices.length;
    }
  }

  const mirrored = vertices.map((v) =>
    freezeVertex({
      x: axis === 'x' ? 2 * pivotX - v.x : v.x,
      y: axis === 'y' ? 2 * pivotY - v.y : v.y,
      z: v.z,
    }),
  );

  return Object.freeze({
    vertices: Object.freeze(mirrored),
    changed: true,
    selectedIndex: 0,
    blockedReason: null,
  });
}

export function toggleVertexEditLock(state: CadVertexEditState): CadVertexEditState {
  return Object.freeze({
    ...state,
    locked: !state.locked,
    blockedReason: null,
  });
}

export function applyCadVerticesToElement(
  element: TwinElement,
  vertices: readonly CadVertex3D[],
  locked: boolean,
): TwinElement {
  if (vertices.length === 0) {
    return element;
  }
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let sumZ = 0;

  for (const v of vertices) {
    if (!Number.isFinite(v.x) || !Number.isFinite(v.y) || !Number.isFinite(v.z)) {
      return element;
    }
    if (v.x < minX) minX = v.x;
    if (v.x > maxX) maxX = v.x;
    if (v.y < minY) minY = v.y;
    if (v.y > maxY) maxY = v.y;
    sumZ += v.z;
  }

  const centerX = roundDecimal((minX + maxX) * 0.5, 3);
  const centerY = roundDecimal((minY + maxY) * 0.5, 3);
  const meanZ = roundDecimal(sumZ / vertices.length, 3);
  const width = Math.max(0.5, roundDecimal(maxX - minX, 3));
  const depth = Math.max(0.5, roundDecimal(maxY - minY, 3));

  const nextAttrs: Record<string, string | number | boolean> = Object.create(null) as Record<
    string,
    string | number | boolean
  >;
  for (const key of Object.keys(element.attributes)) {
    if (Object.hasOwn(element.attributes, key)) {
      const val = element.attributes[key];
      if (val !== undefined) {
        nextAttrs[key] = val;
      }
    }
  }
  nextAttrs['cadVerticesJson'] = JSON.stringify(vertices);
  nextAttrs['cadVertexCount'] = vertices.length;
  nextAttrs['cadLocked'] = locked;

  return Object.freeze({
    ...element,
    position: Object.freeze({ x: centerX, y: centerY, z: meanZ }),
    dimensions: Object.freeze({
      width,
      depth,
      height: element.dimensions.height,
    }),
    attributes: Object.freeze({ ...nextAttrs }),
  });
}

// ---------------------------------------------------------------------------
// 3. Direct 3D Creation Builders for add_fault & add_lens
// ---------------------------------------------------------------------------

export function computeSnapshotCentroid(snapshot: TwinProjectSnapshot): CadVertex3D {
  if (snapshot.elements.length === 0) {
    return Object.freeze({ x: 0, y: 0, z: 0 });
  }
  let sx = 0;
  let sy = 0;
  let count = 0;
  for (const el of snapshot.elements) {
    if (Number.isFinite(el.position.x) && Number.isFinite(el.position.y)) {
      sx += el.position.x;
      sy += el.position.y;
      count += 1;
    }
  }
  if (count === 0) {
    return Object.freeze({ x: 0, y: 0, z: 0 });
  }
  return freezeVertex({ x: sx / count, y: sy / count, z: 0 });
}

function allocateUniqueElementSequence(
  snapshot: TwinProjectSnapshot,
  prefix: string,
): number {
  const existingIds = new Set(snapshot.elements.map((el) => el.id));
  let seq = 1;
  while (existingIds.has(`${prefix}${seq}`)) {
    seq += 1;
  }
  return seq;
}

export function buildGeologicalFaultElement(
  snapshot: TwinProjectSnapshot,
  point?: { readonly x: number; readonly y: number; readonly z?: number },
): TwinElement {
  const centroid = computeSnapshotCentroid(snapshot);
  const seq = allocateUniqueElementSequence(snapshot, 'fault-3d-');
  const rawX = point?.x !== undefined && Number.isFinite(point.x) ? point.x : centroid.x + seq * 4;
  const rawY = point?.y !== undefined && Number.isFinite(point.y) ? point.y : centroid.y;
  const rawZ = point?.z !== undefined && Number.isFinite(point.z) ? point.z : -8;
  const px = roundDecimal(rawX, 2);
  const py = roundDecimal(rawY, 2);
  const pz = roundDecimal(rawZ, 2);

  return Object.freeze({
    id: `fault-3d-${seq}`,
    partitionId: snapshot.elements[0]?.partitionId ?? 'part-default',
    family: 'soil_stratum',
    label: `Falha Geológica 3D #${seq}`,
    position: Object.freeze({ x: px, y: py, z: pz }),
    dimensions: Object.freeze({ width: 28, depth: 2.4, height: 14 }),
    attributes: Object.freeze({
      subsurfaceFeatureKind: 'geological_fault',
      assetFamily: 'fault',
      assetFamily33: 'fault',
      faultType: 'normal',
      hydraulicBehavior: 'conduit',
      dipDeg: 68,
      strikeAzimuthDeg: 35,
      throwM: 2.4,
      createdBy: 'direct_3d_click',
    }),
  });
}

export function buildStratigraphicLensElement(
  snapshot: TwinProjectSnapshot,
  point?: { readonly x: number; readonly y: number; readonly z?: number },
): TwinElement {
  const centroid = computeSnapshotCentroid(snapshot);
  const seq = allocateUniqueElementSequence(snapshot, 'lens-3d-');
  const rawX = point?.x !== undefined && Number.isFinite(point.x) ? point.x : centroid.x - seq * 3;
  const rawY = point?.y !== undefined && Number.isFinite(point.y) ? point.y : centroid.y + seq * 3;
  const rawZ = point?.z !== undefined && Number.isFinite(point.z) ? point.z : -5.5;
  const px = roundDecimal(rawX, 2);
  const py = roundDecimal(rawY, 2);
  const pz = roundDecimal(rawZ, 2);

  return Object.freeze({
    id: `lens-3d-${seq}`,
    partitionId: snapshot.elements[0]?.partitionId ?? 'part-default',
    family: 'soil_stratum',
    label: `Lente Estratigráfica 3D #${seq}`,
    position: Object.freeze({ x: px, y: py, z: pz }),
    dimensions: Object.freeze({ width: 16, depth: 12, height: 2.6 }),
    attributes: Object.freeze({
      subsurfaceFeatureKind: 'stratigraphic_lens',
      assetFamily: 'stratum',
      assetFamily33: 'stratum',
      lithologyCode: 'STIFF_CLAY_AQUITARD',
      aquiferRole: 'aquitard',
      createdBy: 'direct_3d_click',
    }),
  });
}

// ---------------------------------------------------------------------------
// 4. Model Out-of-Viewport Detector (#outOfViewportBanner)
// ---------------------------------------------------------------------------

export interface ModelBounds3D {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ?: number;
  readonly maxZ?: number;
}

export interface OutOfViewportEvaluation {
  readonly isOutOfViewport: boolean;
  readonly distanceMeters: number;
  readonly suggestedActionLabel: string;
}

export const OUT_OF_VIEWPORT_ACTION_LABEL = 'Centralizar modelo (R)' as const;

export function computeModelBoundsFromElements(
  elements: readonly TwinElement[],
): ModelBounds3D {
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
    const hw = Number.isFinite(el.dimensions.width) ? Math.abs(el.dimensions.width) * 0.5 : 0;
    const hd = Number.isFinite(el.dimensions.depth) ? Math.abs(el.dimensions.depth) * 0.5 : 0;
    const h = Number.isFinite(el.dimensions.height) ? Math.abs(el.dimensions.height) : 0;
    if (px - hw < minX) minX = px - hw;
    if (px + hw > maxX) maxX = px + hw;
    if (py - hd < minY) minY = py - hd;
    if (py + hd > maxY) maxY = py + hd;
    if (el.family === 'monitoring_well') {
      if (pz - h < minZ) minZ = pz - h;
      if (pz > maxZ) maxZ = pz;
    } else {
      if (pz < minZ) minZ = pz;
      if (pz + h > maxZ) maxZ = pz + h;
    }
  }

  if (!Number.isFinite(minX) || !Number.isFinite(maxX)) {
    return Object.freeze({ minX: -25, maxX: 25, minY: -25, maxY: 25, minZ: -10, maxZ: 10 });
  }

  return Object.freeze({
    minX: roundDecimal(minX, 3),
    maxX: roundDecimal(maxX, 3),
    minY: roundDecimal(minY, 3),
    maxY: roundDecimal(maxY, 3),
    minZ: roundDecimal(minZ, 3),
    maxZ: roundDecimal(maxZ, 3),
  });
}

export function evaluateModelOutOfViewport(
  cameraCenter: { readonly x: number; readonly y: number; readonly z?: number },
  modelBounds: ModelBounds3D,
  viewportSpanMeters: number,
): OutOfViewportEvaluation {
  if (!Number.isFinite(cameraCenter.x) || !Number.isFinite(cameraCenter.y)) {
    return Object.freeze({
      isOutOfViewport: true,
      distanceMeters: 0,
      suggestedActionLabel: OUT_OF_VIEWPORT_ACTION_LABEL,
    });
  }
  if (
    !Number.isFinite(modelBounds.minX) ||
    !Number.isFinite(modelBounds.maxX) ||
    !Number.isFinite(modelBounds.minY) ||
    !Number.isFinite(modelBounds.maxY)
  ) {
    return Object.freeze({
      isOutOfViewport: false,
      distanceMeters: 0,
      suggestedActionLabel: OUT_OF_VIEWPORT_ACTION_LABEL,
    });
  }

  const minX = Math.min(modelBounds.minX, modelBounds.maxX);
  const maxX = Math.max(modelBounds.minX, modelBounds.maxX);
  const minY = Math.min(modelBounds.minY, modelBounds.maxY);
  const maxY = Math.max(modelBounds.minY, modelBounds.maxY);

  const dx = Math.max(minX - cameraCenter.x, 0, cameraCenter.x - maxX);
  const dy = Math.max(minY - cameraCenter.y, 0, cameraCenter.y - maxY);

  let dz = 0;
  if (
    cameraCenter.z !== undefined &&
    Number.isFinite(cameraCenter.z) &&
    modelBounds.minZ !== undefined &&
    modelBounds.maxZ !== undefined &&
    Number.isFinite(modelBounds.minZ) &&
    Number.isFinite(modelBounds.maxZ)
  ) {
    const minZ = Math.min(modelBounds.minZ, modelBounds.maxZ);
    const maxZ = Math.max(modelBounds.minZ, modelBounds.maxZ);
    dz = Math.max(minZ - cameraCenter.z, 0, cameraCenter.z - maxZ);
  }

  const distanceMeters = roundDecimal(Math.hypot(dx, dy, dz), 2);
  const safeSpan = Math.max(4, Number.isFinite(viewportSpanMeters) ? viewportSpanMeters : 40);
  const halfSpan = safeSpan * 0.5;
  const isOutOfViewport = distanceMeters > halfSpan;

  return Object.freeze({
    isOutOfViewport,
    distanceMeters,
    suggestedActionLabel: OUT_OF_VIEWPORT_ACTION_LABEL,
  });
}

// ---------------------------------------------------------------------------
// 5. Expandable ISO 14021 Seal Declaration View-Model (DP-35/36 + INV-ORIG-008)
// ---------------------------------------------------------------------------

export const ISO14021_DECLARATION_TITLE = 'Declaração ECBYTS (ISO 14021)' as const;
export const ISO14021_TOTAL_FREE_QUOTA = 20 as const;

export type Iso14021StudyMode = 'academic' | 'professional';

export interface Iso14021DeclarationRolesInput {
  readonly rt?: string;
  readonly auditor?: string;
  readonly rl?: string;
  readonly dataManager?: string;
}

export interface Iso14021ExpandableDeclarationInput {
  readonly snapshot: TwinProjectSnapshot;
  readonly studyMode: Iso14021StudyMode;
  readonly functionalDenominator?: string;
  readonly roles?: Iso14021DeclarationRolesInput;
  readonly freeSealsUsed?: number;
  readonly verificationHash?: string;
}

export interface Iso14021RoleSummaryEntry {
  readonly roleCode: 'RT' | 'Auditor' | 'RL' | 'Gestor de Dados';
  readonly roleLabelPtBr: string;
  readonly assignedName: string;
  readonly assigned: boolean;
}

export interface Iso14021ExpandableDeclarationModel {
  readonly title: typeof ISO14021_DECLARATION_TITLE;
  readonly standardLabel: 'ABNT NBR ISO 14021 (Autodeclaração de 1ª Parte)';
  readonly canIssueRealSeal: boolean;
  readonly blockReasons: readonly string[];
  readonly freeQuotaUsed: number;
  readonly freeQuotaRemaining: number;
  readonly totalFreeQuota: typeof ISO14021_TOTAL_FREE_QUOTA;
  readonly modelerExemptNote: string;
  readonly studyMode: Iso14021StudyMode;
  readonly studyModeLabel: 'Estudo Acadêmico' | 'Profissional';
  readonly functionalDenominator: string;
  readonly roleSummary: readonly Iso14021RoleSummaryEntry[];
  readonly verificationHashPrefix: string;
  readonly epistemicClass: string;
  readonly syntheticDemoCount: number;
  readonly unverifiedLegacyCount: number;
}

function deterministicFallbackHash16(seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < seed.length; i += 1) {
    const code = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (code + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export interface SealEpistemicEligibilityResult {
  readonly canIssueRealSeal: boolean;
  readonly epistemicClass: string;
  readonly syntheticDemoCount: number;
  readonly unverifiedLegacyCount: number;
  readonly blockReasons: readonly string[];
}

export function evaluateSealEpistemicEligibility(
  snapshot: TwinProjectSnapshot,
): SealEpistemicEligibilityResult {
  const blockReasons: string[] = [];
  const epistemicClass = snapshot.epistemicClass ?? 'REAL_PROJECT_DRAFT';

  if (epistemicClass === 'SANDBOX_DEMO') {
    blockReasons.push(
      'INV-ORIG-008: Snapshot marcado como SANDBOX_DEMO (demonstração). Limpe os dados fictícios para projeto real antes de emitir o selo.',
    );
  }

  let syntheticDemoCount = 0;
  let unverifiedLegacyCount = 0;

  const inspectOrigin = (origin: string | undefined): void => {
    if (origin === 'synthetic_demo') syntheticDemoCount += 1;
    if (origin === 'unverified_legacy') unverifiedLegacyCount += 1;
  };

  for (const el of snapshot.elements) {
    inspectOrigin(el.dataOrigin);
  }
  for (const obs of snapshot.observations) {
    inspectOrigin(obs.dataOrigin);
  }
  for (const cond of snapshot.conditions) {
    inspectOrigin(cond.dataOrigin);
  }
  for (const ghg of snapshot.ghgInputs) {
    inspectOrigin(ghg.dataOrigin);
  }
  for (const lca of snapshot.lcaInputs) {
    inspectOrigin(lca.dataOrigin);
  }

  if (syntheticDemoCount > 0) {
    blockReasons.push(
      `INV-ORIG-008: ${syntheticDemoCount} registro(s) com origem synthetic_demo detectado(s). Dados sintéticos de demonstração impedem a emissão real.`,
    );
  }
  if (unverifiedLegacyCount > 0) {
    blockReasons.push(
      `INV-ORIG-008: ${unverifiedLegacyCount} registro(s) com origem unverified_legacy detectado(s). Valide os dados antes de emitir.`,
    );
  }

  return Object.freeze({
    canIssueRealSeal: blockReasons.length === 0,
    epistemicClass,
    syntheticDemoCount,
    unverifiedLegacyCount,
    blockReasons: Object.freeze(blockReasons),
  });
}

export function buildIso14021ExpandableDeclarationModel(
  input: Iso14021ExpandableDeclarationInput,
): Iso14021ExpandableDeclarationModel {
  const { snapshot } = input;
  const epistemic = evaluateSealEpistemicEligibility(snapshot);
  const { epistemicClass, syntheticDemoCount, unverifiedLegacyCount, blockReasons } = epistemic;

  const rawUsed =
    input.freeSealsUsed !== undefined && Number.isFinite(input.freeSealsUsed)
      ? Math.max(0, Math.floor(input.freeSealsUsed))
      : 0;
  const freeQuotaUsed = Math.min(ISO14021_TOTAL_FREE_QUOTA, rawUsed);
  const freeQuotaRemaining = Math.max(0, ISO14021_TOTAL_FREE_QUOTA - freeQuotaUsed);

  const studyMode: Iso14021StudyMode =
    input.studyMode === 'academic' ? 'academic' : 'professional';
  const studyModeLabel: 'Estudo Acadêmico' | 'Profissional' =
    studyMode === 'academic' ? 'Estudo Acadêmico' : 'Profissional';

  const functionalDenominator =
    typeof input.functionalDenominator === 'string' && input.functionalDenominator.trim().length > 0
      ? input.functionalDenominator.trim()
      : '1 unidade funcional declarada (ex.: 1 m3 tratado ou 1 ha monitorado)';

  const roles = input.roles ?? {};
  const roleEntries: readonly Iso14021RoleSummaryEntry[] = Object.freeze([
    Object.freeze({
      roleCode: 'RT' as const,
      roleLabelPtBr: 'Responsável Técnico (RT)',
      assignedName: (roles.rt ?? '').trim() || 'Não atribuído',
      assigned: (roles.rt ?? '').trim().length > 0,
    }),
    Object.freeze({
      roleCode: 'Auditor' as const,
      roleLabelPtBr: 'Auditor Independente',
      assignedName: (roles.auditor ?? '').trim() || 'Opcional / Não atribuído',
      assigned: (roles.auditor ?? '').trim().length > 0,
    }),
    Object.freeze({
      roleCode: 'RL' as const,
      roleLabelPtBr: 'Responsável Legal (RL)',
      assignedName: (roles.rl ?? '').trim() || 'Não atribuído',
      assigned: (roles.rl ?? '').trim().length > 0,
    }),
    Object.freeze({
      roleCode: 'Gestor de Dados' as const,
      roleLabelPtBr: 'Gestor de Dados / Modelador',
      assignedName: (roles.dataManager ?? '').trim() || 'Isento de cobrança',
      assigned: (roles.dataManager ?? '').trim().length > 0,
    }),
  ]);

  const rawHash = (input.verificationHash ?? '').trim().toLowerCase();
  const verificationHashPrefix = /^[0-9a-f]{16,}$/.test(rawHash)
    ? rawHash.slice(0, 16)
    : deterministicFallbackHash16(`${snapshot.projectId}|${snapshot.updatedAtIso}|${studyMode}`);

  return Object.freeze({
    title: ISO14021_DECLARATION_TITLE,
    standardLabel: 'ABNT NBR ISO 14021 (Autodeclaração de 1ª Parte)',
    canIssueRealSeal: blockReasons.length === 0,
    blockReasons: Object.freeze(blockReasons),
    freeQuotaUsed,
    freeQuotaRemaining,
    totalFreeQuota: ISO14021_TOTAL_FREE_QUOTA,
    modelerExemptNote:
      'Franquia de 20 selos públicos gratuitos na conta Free (ilimitados no Pro/Enterprise). Modelador, RL convidado e Auditor convidado pagam R$ 0,00 para modelar, revisar ou assinar; selo avulso fixo (R$ 25,00) só após a cota gratuita por quem publica o projeto.',
    studyMode,
    studyModeLabel,
    functionalDenominator,
    roleSummary: roleEntries,
    verificationHashPrefix,
    epistemicClass,
    syntheticDemoCount,
    unverifiedLegacyCount,
  });
}

// ---------------------------------------------------------------------------
// 6. Mandatory Legal Compliance Catalog (AGPL-3.0 §13, Cookies & LGPD)
// ---------------------------------------------------------------------------

export const LEGAL_COMPLIANCE_LINKS = Object.freeze({
  agplLicenseId: 'AGPL-3.0-only',
  agplSectionRef: 'AGPL-3.0 §13',
  agplSourceLabelPtBr: 'Código-fonte (AGPL-3.0 §13)',
  agplSourceUrl: 'https://github.com/calvinsiost/ecbyts_open',
  termsLicenseMatrixUrl: '/terms#licenciamento',
  agplNetworkNoticePtBr:
    'Conforme a GNU AGPL-3.0 §13 (Interação Remota em Rede), o código-fonte correspondente da casca cliente, calculadoras públicas, formato .ecbt v2 e especificações Lean 4 permanece acessível aos usuários de rede sem custo adicional, enquanto os dados do seu projeto permanecem 100% privados (zero copyleft).',
  cookiesPolicyUrl: '/privacy',
  cookiesPolicySummaryPtBr:
    'Cookies e armazenamento local estritamente necessários para sessão, preferências de tema/idioma e salvamento offline do projeto. Nenhum rastreador publicitário de terceiros é ativado por padrão.',
  lgpdPolicyUrl: '/privacy',
  termsUrl: '/terms',
  lgpdLegalBasisPtBr:
    'LGPD (Lei 13.709/2018, Art. 18): você pode exportar seus dados locais em JSON estruturado ou executar a limpeza de chaves locais do navegador a qualquer momento.',
});

const SENSITIVE_STORAGE_KEY_PATTERN =
  /(^sb[-_.]|token|secret|password|passwd|csrf|auth|session|jwt|cookie|credential|bearer|key)/i;
const SAFE_APP_STORAGE_PREFIX_PATTERN = /^(?:ecbyts|ecbt)[._-]/i;
const SENSITIVE_JWT_VALUE_PATTERN =
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
const SENSITIVE_BEARER_VALUE_PATTERN = /\bBearer\s+[A-Za-z0-9._~+/-]{8,}=*\b/gi;

function sanitizeExportedStorageValue(rawVal: string): string | null {
  const trimmed = rawVal.trim();
  if (/^eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}$/.test(trimmed)) {
    return null;
  }
  if (/^Bearer\s+[A-Za-z0-9._~+/-]{8,}=*$/i.test(trimmed)) {
    return null;
  }
  const scrubbed = rawVal
    .replace(SENSITIVE_BEARER_VALUE_PATTERN, '[REDACTED_BEARER]')
    .replace(SENSITIVE_JWT_VALUE_PATTERN, '[REDACTED_JWT]');
  return scrubbed.length > 16_000 ? `${scrubbed.slice(0, 16_000)}...[truncated]` : scrubbed;
}

export interface LocalLgpdExportPayload {
  readonly schemaVersion: 'ecbyts.lgpd-local-export/1.0.0';
  readonly exportedAtIso: string;
  readonly projectId: string;
  readonly projectTitle: string;
  readonly localStorageKeyCount: number;
  readonly localStorageKeys: readonly string[];
  readonly snapshotSummary: {
    readonly elementCount: number;
    readonly observationCount: number;
    readonly epistemicClass: string;
  };
  readonly sanitizedEntries: Readonly<Record<string, string>>;
  readonly jsonText: string;
}

export function exportLocalDataPayload(input: {
  readonly snapshot: TwinProjectSnapshot;
  readonly storageEntries: Readonly<Record<string, string>>;
  readonly exportedAtIso?: string;
}): LocalLgpdExportPayload {
  const exportedAtIso = input.exportedAtIso ?? new Date().toISOString();
  const sanitizedMap: Record<string, string> = Object.create(null) as Record<string, string>;
  const includedKeys: string[] = [];

  for (const key of Object.keys(input.storageEntries).sort()) {
    if (!Object.hasOwn(input.storageEntries, key)) continue;
    if (!SAFE_APP_STORAGE_PREFIX_PATTERN.test(key)) continue;
    if (SENSITIVE_STORAGE_KEY_PATTERN.test(key)) continue;
    const rawVal = input.storageEntries[key];
    if (typeof rawVal !== 'string') continue;
    const safeVal = sanitizeExportedStorageValue(rawVal);
    if (safeVal === null) continue;
    sanitizedMap[key] = safeVal;
    includedKeys.push(key);
  }

  const frozenEntries = Object.freeze({ ...sanitizedMap });
  const snapshotSummary = Object.freeze({
    elementCount: input.snapshot.elements.length,
    observationCount: input.snapshot.observations.length,
    epistemicClass: input.snapshot.epistemicClass ?? 'REAL_PROJECT_DRAFT',
  });

  const serializable = {
    schemaVersion: 'ecbyts.lgpd-local-export/1.0.0' as const,
    exportedAtIso,
    projectId: input.snapshot.projectId,
    projectTitle: input.snapshot.title,
    localStorageKeyCount: includedKeys.length,
    localStorageKeys: includedKeys,
    snapshotSummary,
    sanitizedEntries: frozenEntries,
  };

  return Object.freeze({
    ...serializable,
    localStorageKeys: Object.freeze(includedKeys),
    jsonText: JSON.stringify(serializable, null, 2),
  });
}

export interface LgpdLocalDeletionSummary {
  readonly executedAtIso: string;
  readonly clearedKeys: readonly string[];
  readonly preservedSessionKeys: readonly string[];
  readonly clearedCount: number;
  readonly summaryPtBr: string;
}

export function classifyLocalStorageKeysForLgpdCleanup(
  allKeys: readonly string[],
): {
  readonly erasableAppKeys: readonly string[];
  readonly preservedSessionKeys: readonly string[];
} {
  const erasable: string[] = [];
  const preserved: string[] = [];
  for (const key of [...allKeys].sort()) {
    if (!SAFE_APP_STORAGE_PREFIX_PATTERN.test(key)) {
      continue;
    }
    if (SENSITIVE_STORAGE_KEY_PATTERN.test(key)) {
      preserved.push(key);
    } else {
      erasable.push(key);
    }
  }
  return Object.freeze({
    erasableAppKeys: Object.freeze(erasable),
    preservedSessionKeys: Object.freeze(preserved),
  });
}

export function buildLgpdDeletionSummary(
  clearedKeys: readonly string[],
  preservedSessionKeys: readonly string[],
  executedAtIso?: string,
): LgpdLocalDeletionSummary {
  const ts = executedAtIso ?? new Date().toISOString();
  const safeCleared = Object.freeze([...clearedKeys]);
  const safePreserved = Object.freeze([...preservedSessionKeys]);
  return Object.freeze({
    executedAtIso: ts,
    clearedKeys: safeCleared,
    preservedSessionKeys: safePreserved,
    clearedCount: safeCleared.length,
    summaryPtBr:
      safeCleared.length > 0
        ? `Limpeza local LGPD concluída: ${safeCleared.length} chave(s) local(is) removida(s) sem encerrar a sessão ativa (${safePreserved.length} chave(s) de sessão preservada(s)).`
        : `Nenhuma chave local de projeto encontrada para remoção (${safePreserved.length} chave(s) de sessão preservada(s)).`,
  });
}
