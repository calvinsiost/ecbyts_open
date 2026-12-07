// AGPL-3.0-only — Clean-room interactive CAD editor state engine & volumetric 3D environmental geometry builders (AT-107, AT-108 & AT-105B).

import { PROCESS_STREAMS, isProcessStreamKind, type RouteStreamKind } from '../contracts/physicalRouteStreams.ts';

import * as THREE from 'three';
import type {
  ObservationVerdict,
  SpatialPoint3D,
  ThresholdStatus,
  TransportFieldLayerSpec,
  TwinElement,
  TwinProjectSnapshot,
} from '../contracts/types.ts';
import type { TerrainBaseStyle } from './cinemaAtmosphereTerrain.ts';
import {
  createArchitecturalPbrTextureSet,
  createOrganicCanopyGeometry,
} from './photorealWaterForestSky.ts';

export type RouteFlowStreamKind = RouteStreamKind;

export interface TwinViewportRouteFlow {
  readonly id: string;
  readonly fromElementId: string;
  readonly toElementId: string;
  readonly streamKind: RouteFlowStreamKind;
  readonly label: string;
}

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export interface CadHistoryState<T> {
  readonly past: readonly T[];
  readonly present: T;
  readonly future: readonly T[];
  readonly maxEntries: number;
}

export interface MoveElementOptions {
  readonly snapStepM?: number;
  readonly updatedAtIso?: string;
}

export interface TerrainSamplingOptions {
  readonly terrainElevationFn?: (x: number, y: number) => number;
}

export interface TerrainHeatmapOverlayOptions extends TerrainSamplingOptions {
  /**
   * When true, renders the draped scientific heatmap with a shadow-receiving PBR
   * `MeshStandardMaterial` (`roughness: 0.72, metalness: 0.0, opacity: 0.80, polygonOffsetFactor: -2`)
   * so trees, tanks, and buildings cast real shadows directly onto the heatmap.
   */
  readonly receiveShadows?: boolean;
}

export interface VoxelOverlayOptions extends TerrainSamplingOptions {
  readonly voxelSizeM?: number;
  readonly maxVoxels?: number;
}

export interface AnimatedRouteFlowResult {
  readonly group: THREE.Group;
  readonly updateFlowAnimation: (elapsedSec: number) => void;
}

export const MAX_CAD_HISTORY_ENTRIES = 30;

export const ROUTE_FLOW_STREAM_HEX: Readonly<Record<RouteFlowStreamKind, number>> = Object.freeze({
  process_solid: Number.parseInt(PROCESS_STREAMS.process_solid.colorHex.slice(1), 16),
  process_liquor: Number.parseInt(PROCESS_STREAMS.process_liquor.colorHex.slice(1), 16),
  process_slurry: Number.parseInt(PROCESS_STREAMS.process_slurry.colorHex.slice(1), 16),
  process_water: Number.parseInt(PROCESS_STREAMS.process_water.colorHex.slice(1), 16),
  monitoring_link: Number.parseInt(PROCESS_STREAMS.monitoring_link.colorHex.slice(1), 16),
  electricity: 0xf59e0b,
  water_cooling: 0x06b6d4,
  gases_plume: 0xeab308,
  pfas_metals_runoff: 0xef4444,
});

interface GeologicalHorizonSpec {
  readonly id: 'fill_vadose' | 'sandy_aquifer' | 'clay_aquitard';
  readonly labelPtBr: string;
  readonly topDepthM: number;
  readonly bottomDepthM: number;
  readonly colorHex: number;
  readonly opacity: number;
  readonly roughness: number;
}

const GEOLOGICAL_HORIZONS: readonly GeologicalHorizonSpec[] = Object.freeze([
  Object.freeze({
    id: 'fill_vadose',
    labelPtBr: 'Aterro / Zona Vadosa',
    topDepthM: 0,
    bottomDepthM: -3.5,
    colorHex: 0xb48a60,
    opacity: 0.44,
    roughness: 0.88,
  }),
  Object.freeze({
    id: 'sandy_aquifer',
    labelPtBr: 'Aquífero Arenoso',
    topDepthM: -3.5,
    bottomDepthM: -9.5,
    colorHex: 0x38bdf8,
    opacity: 0.42,
    roughness: 0.68,
  }),
  Object.freeze({
    id: 'clay_aquitard',
    labelPtBr: 'Aquitarde Argiloso',
    topDepthM: -9.5,
    bottomDepthM: -16.0,
    colorHex: 0x475569,
    opacity: 0.54,
    roughness: 0.92,
  }),
]);

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

function roundMetric(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return normalizeZero(Math.round(value * 1_000_000) / 1_000_000);
}

function clampDim(value: number, minVal: number, maxVal: number, fallback: number): number {
  if (!Number.isFinite(value) || value <= 0) return fallback;
  return Math.min(maxVal, Math.max(minVal, value));
}

function sampleTerrainSafe(
  terrainElevationFn: ((x: number, y: number) => number) | undefined,
  x: number,
  y: number,
): number {
  if (!terrainElevationFn) return 0;
  const val = terrainElevationFn(x, y);
  return Number.isFinite(val) ? val : 0;
}

// ---------------------------------------------------------------------------
// 1. Planimetric Snapping, 3D Distance & Polygon Area Math
// ---------------------------------------------------------------------------

/**
 * Snaps planimetric `(x, y)` coordinates onto a regular metric grid (`stepM`, default 2 m),
 * preserving vertical elevation/depth `z` (unless `snapZ` is explicitly enabled).
 */
export function snapPositionToGrid(
  pos: SpatialPoint3D,
  stepM = 2,
  snapZ = false,
): SpatialPoint3D {
  const safeStep = Number.isFinite(stepM) && stepM > 0 ? stepM : 2;
  const safeX = Number.isFinite(pos.x) ? pos.x : 0;
  const safeY = Number.isFinite(pos.y) ? pos.y : 0;
  const safeZ = Number.isFinite(pos.z) ? pos.z : 0;

  const snappedX = roundMetric(Math.round(safeX / safeStep) * safeStep);
  const snappedY = roundMetric(Math.round(safeY / safeStep) * safeStep);
  const snappedZ = snapZ
    ? roundMetric(Math.round(safeZ / safeStep) * safeStep)
    : roundMetric(safeZ);

  return { x: snappedX, y: snappedY, z: snappedZ };
}

/**
 * Computes exact Euclidean 3D distance in meters between two spatial points.
 */
export function computeDistance3DMeters(a: SpatialPoint3D, b: SpatialPoint3D): number {
  if (
    !Number.isFinite(a.x) ||
    !Number.isFinite(a.y) ||
    !Number.isFinite(a.z) ||
    !Number.isFinite(b.x) ||
    !Number.isFinite(b.y) ||
    !Number.isFinite(b.z)
  ) {
    return 0;
  }
  return Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
}

/**
 * Computes planimetric polygon area in square meters using the Gauss shoelace formula in XY.
 */
export function computePolygonAreaM2(points: readonly Point2D[]): number {
  const n = points.length;
  if (n < 3) return 0;

  let doubleArea = 0;
  for (let i = 0; i < n; i += 1) {
    const curr = points[i];
    const next = points[(i + 1) % n];
    if (!curr || !next) continue;
    if (
      !Number.isFinite(curr.x) ||
      !Number.isFinite(curr.y) ||
      !Number.isFinite(next.x) ||
      !Number.isFinite(next.y)
    ) {
      return 0;
    }
    doubleArea += curr.x * next.y - next.x * curr.y;
  }
  return Math.abs(doubleArea) * 0.5;
}

// ---------------------------------------------------------------------------
// 2. Immutable CAD Undo/Redo Stack (max 30 entries)
// ---------------------------------------------------------------------------

export function createCadHistory<T>(
  initialPresent: T,
  maxEntries = MAX_CAD_HISTORY_ENTRIES,
): CadHistoryState<T> {
  const clampedMax =
    Number.isFinite(maxEntries) && maxEntries >= 1
      ? Math.min(MAX_CAD_HISTORY_ENTRIES, Math.floor(maxEntries))
      : MAX_CAD_HISTORY_ENTRIES;

  return Object.freeze({
    past: Object.freeze([] as readonly T[]),
    present: initialPresent,
    future: Object.freeze([] as readonly T[]),
    maxEntries: clampedMax,
  });
}

export function pushCadState<T>(
  history: CadHistoryState<T>,
  nextPresent: T,
): CadHistoryState<T> {
  const cap = Math.max(1, Math.min(MAX_CAD_HISTORY_ENTRIES, history.maxEntries));
  const combinedPast = [...history.past, history.present];
  const trimmedPast =
    combinedPast.length > cap ? combinedPast.slice(combinedPast.length - cap) : combinedPast;

  return Object.freeze({
    past: Object.freeze(trimmedPast),
    present: nextPresent,
    future: Object.freeze([] as readonly T[]),
    maxEntries: cap,
  });
}

export function undoCadState<T>(history: CadHistoryState<T>): CadHistoryState<T> {
  if (history.past.length === 0) {
    return history;
  }
  const previous = history.past[history.past.length - 1];
  if (previous === undefined) {
    return history;
  }
  const cap = Math.max(1, Math.min(MAX_CAD_HISTORY_ENTRIES, history.maxEntries));
  const nextPast = history.past.slice(0, history.past.length - 1);
  const combinedFuture = [history.present, ...history.future];
  const trimmedFuture =
    combinedFuture.length > cap ? combinedFuture.slice(0, cap) : combinedFuture;

  return Object.freeze({
    past: Object.freeze(nextPast),
    present: previous,
    future: Object.freeze(trimmedFuture),
    maxEntries: cap,
  });
}

export function redoCadState<T>(history: CadHistoryState<T>): CadHistoryState<T> {
  if (history.future.length === 0) {
    return history;
  }
  const nextPresent = history.future[0];
  if (nextPresent === undefined) {
    return history;
  }
  const cap = Math.max(1, Math.min(MAX_CAD_HISTORY_ENTRIES, history.maxEntries));
  const nextFuture = history.future.slice(1);
  const combinedPast = [...history.past, history.present];
  const trimmedPast =
    combinedPast.length > cap ? combinedPast.slice(combinedPast.length - cap) : combinedPast;

  return Object.freeze({
    past: Object.freeze(trimmedPast),
    present: nextPresent,
    future: Object.freeze(nextFuture),
    maxEntries: cap,
  });
}

export function canUndoCadState<T>(history: CadHistoryState<T>): boolean {
  return history.past.length > 0;
}

export function canRedoCadState<T>(history: CadHistoryState<T>): boolean {
  return history.future.length > 0;
}

// ---------------------------------------------------------------------------
// 3. Immutable Snapshot Element Commands
// ---------------------------------------------------------------------------

function cloneTwinElement(element: TwinElement): TwinElement {
  return {
    id: element.id,
    partitionId: element.partitionId,
    family: element.family,
    label: element.label,
    position: {
      x: roundMetric(element.position.x),
      y: roundMetric(element.position.y),
      z: roundMetric(element.position.z),
    },
    dimensions: {
      width: element.dimensions.width,
      depth: element.dimensions.depth,
      height: element.dimensions.height,
    },
    attributes: { ...element.attributes },
  };
}

export function addElementToSnapshot(
  snapshot: TwinProjectSnapshot,
  element: TwinElement,
  updatedAtIso?: string,
): TwinProjectSnapshot {
  const cloned = cloneTwinElement(element);
  const existingIndex = snapshot.elements.findIndex((el) => el.id === cloned.id);
  const nextElements =
    existingIndex >= 0
      ? snapshot.elements.map((el, idx) => (idx === existingIndex ? cloned : el))
      : [...snapshot.elements, cloned];

  return {
    ...snapshot,
    updatedAtIso: updatedAtIso ?? snapshot.updatedAtIso,
    elements: nextElements,
  };
}

export function moveElementInSnapshot(
  snapshot: TwinProjectSnapshot,
  elementId: string,
  nextPos: SpatialPoint3D,
  options?: MoveElementOptions,
): TwinProjectSnapshot {
  let found = false;
  const resolvedPos: SpatialPoint3D =
    options?.snapStepM !== undefined && options.snapStepM > 0
      ? snapPositionToGrid(nextPos, options.snapStepM)
      : {
          x: roundMetric(nextPos.x),
          y: roundMetric(nextPos.y),
          z: roundMetric(nextPos.z),
        };

  const nextElements = snapshot.elements.map((el) => {
    if (el.id !== elementId) return el;
    found = true;
    return {
      ...el,
      position: resolvedPos,
    };
  });

  if (!found) {
    return snapshot;
  }

  return {
    ...snapshot,
    updatedAtIso: options?.updatedAtIso ?? snapshot.updatedAtIso,
    elements: nextElements,
  };
}

export function deleteElementFromSnapshot(
  snapshot: TwinProjectSnapshot,
  elementId: string,
  updatedAtIso?: string,
): TwinProjectSnapshot {
  const nextElements = snapshot.elements.filter((el) => el.id !== elementId);
  if (nextElements.length === snapshot.elements.length) {
    return snapshot;
  }

  return {
    ...snapshot,
    updatedAtIso: updatedAtIso ?? snapshot.updatedAtIso,
    elements: nextElements,
  };
}

// ---------------------------------------------------------------------------
// 4. Volumetric Concentric Plume Isoshells Builder
// ---------------------------------------------------------------------------

function directionVector3FromAzimuthDip(azimuthDeg: number, dipDeg: number): THREE.Vector3 {
  const safeAz = Number.isFinite(azimuthDeg) ? ((azimuthDeg % 360) + 360) % 360 : 0;
  const safeDip = Number.isFinite(dipDeg) ? Math.max(-90, Math.min(90, dipDeg)) : 0;
  const theta = (safeAz * Math.PI) / 180;
  const delta = (safeDip * Math.PI) / 180;
  const cosD = Math.cos(delta);
  const vec = new THREE.Vector3(
    cosD * Math.sin(theta),
    Math.sin(delta),
    -cosD * Math.cos(theta),
  );
  if (vec.lengthSq() <= 1e-12) {
    return new THREE.Vector3(1, 0, 0);
  }
  return vec.normalize();
}

/**
 * Builds 3 nested concentric translucent concentration isoshells (outer VP amber shell,
 * mid alert shell, dense VI coral core) plus perimeter isolines and optional subsurface voxel blocks.
 * When `transportLayer` is supplied, aligns local +X via quaternion (gimbal-lock free), scales axes
 * by the 3D dispersivity tensor, shifts outer shells downgradient, and adds `plume_isoshell_p95_tail`.
 */
export function buildVolumetricPlumeIsoshells(
  el: TwinElement,
  isSelected: boolean,
  pickableOut: THREE.Object3D[],
  includeSubsurfaceVoxels = true,
  transportLayer?: TransportFieldLayerSpec,
): THREE.Group {
  const w = clampDim(el.dimensions.width, 3, 140, 18);
  const d = clampDim(el.dimensions.depth, 3, 140, 12);
  const h = clampDim(el.dimensions.height, 1.4, 45, 4.5);

  const group = new THREE.Group();
  group.name = `volumetric-plume:${el.id}`;
  group.position.set(el.position.x, el.position.z, -el.position.y);

  const shellSpecs: readonly {
    readonly name: string;
    readonly tier: 'outer_vp' | 'mid_alert' | 'core_vi';
    readonly scale: number;
    readonly colorHex: number;
    readonly emissiveHex: number;
    readonly opacity: number;
    readonly emissiveIntensity: number;
    readonly renderOrder: number;
  }[] = [
    {
      name: 'plume_isoshell_core_vi',
      tier: 'core_vi',
      scale: 0.38,
      colorHex: 0xf43f5e,
      emissiveHex: isSelected ? 0x38bdf8 : 0xe11d48,
      opacity: isSelected ? 0.72 : 0.62,
      emissiveIntensity: isSelected ? 0.45 : 0.28,
      renderOrder: 1,
    },
    {
      name: 'plume_isoshell_mid_alert',
      tier: 'mid_alert',
      scale: 0.68,
      colorHex: 0xf97316,
      emissiveHex: isSelected ? 0x38bdf8 : 0xc2410c,
      opacity: isSelected ? 0.44 : 0.34,
      emissiveIntensity: isSelected ? 0.3 : 0.14,
      renderOrder: 2,
    },
    {
      name: 'plume_isoshell_outer_vp',
      tier: 'outer_vp',
      scale: 1.0,
      colorHex: 0xf59e0b,
      emissiveHex: isSelected ? 0x38bdf8 : 0xb45309,
      opacity: isSelected ? 0.3 : 0.2,
      emissiveIntensity: isSelected ? 0.24 : 0.08,
      renderOrder: 3,
    },
  ];

  if (transportLayer === undefined) {
    group.userData = {
      elementId: el.id,
      family: el.family,
      kind: 'volumetric_plume_isoshells',
      shellCount: 3,
    };

    for (const spec of shellSpecs) {
      const geo = new THREE.SphereGeometry(0.5, 28, 20);
      geo.scale(w * spec.scale, h * spec.scale, d * spec.scale);
      const mat = new THREE.MeshStandardMaterial({
        color: spec.colorHex,
        emissive: spec.emissiveHex,
        emissiveIntensity: spec.emissiveIntensity,
        roughness: 0.38,
        metalness: 0.06,
        transparent: true,
        opacity: spec.opacity,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = spec.name;
      mesh.renderOrder = spec.renderOrder;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.userData = {
        elementId: el.id,
        kind: 'plume_isoshell',
        shellTier: spec.tier,
        scaleRatio: spec.scale,
      };
      group.add(mesh);
      pickableOut.push(mesh);
    }

    const ringR = Math.max(1.4, Math.min(w, d) * 0.46);
    const isolineSpecs = [
      { name: 'plume_isoline_vp', radius: ringR, yOffset: h * 0.22, color: 0xf59e0b },
      { name: 'plume_isoline_vi', radius: ringR * 0.56, yOffset: -h * 0.14, color: 0xf43f5e },
    ] as const;

    for (const ring of isolineSpecs) {
      const ringGeo = new THREE.TorusGeometry(ring.radius, 0.085, 8, 36);
      ringGeo.rotateX(Math.PI / 2);
      const ringMat = new THREE.MeshStandardMaterial({
        color: ring.color,
        emissive: isSelected ? 0x38bdf8 : ring.color,
        emissiveIntensity: isSelected ? 0.55 : 0.32,
        roughness: 0.35,
        metalness: 0.2,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.name = ring.name;
      ringMesh.position.set(0, ring.yOffset, 0);
      ringMesh.userData = { elementId: el.id, kind: 'plume_isoline' };
      group.add(ringMesh);
    }

    if (includeSubsurfaceVoxels) {
      const nx = 3;
      const ny = 2;
      const nz = 2;
      const cellW = (w * 0.58) / nx;
      const cellH = (h * 0.56) / ny;
      const cellD = (d * 0.58) / nz;

      for (let ix = 0; ix < nx; ix += 1) {
        for (let iy = 0; iy < ny; iy += 1) {
          for (let iz = 0; iz < nz; iz += 1) {
            const ux = (ix + 0.5) / nx - 0.5;
            const uy = (iy + 0.5) / ny - 0.5;
            const uz = (iz + 0.5) / nz - 0.5;
            const radialNorm = Math.hypot(ux * 2, uy * 2, uz * 2);
            const isCore = radialNorm < 0.75;

            const boxGeo = new THREE.BoxGeometry(cellW * 0.78, cellH * 0.74, cellD * 0.78);
            const boxMat = new THREE.MeshStandardMaterial({
              color: isCore ? 0xf43f5e : 0xf59e0b,
              emissive: isCore ? 0xe11d48 : 0xd97706,
              emissiveIntensity: 0.16,
              roughness: 0.48,
              metalness: 0.04,
              transparent: true,
              opacity: isCore ? 0.32 : 0.18,
              depthWrite: false,
            });
            const voxel = new THREE.Mesh(boxGeo, boxMat);
            voxel.name = `plume_subsurface_voxel_${ix}_${iy}_${iz}`;
            voxel.position.set(ux * w * 0.58, uy * h * 0.56, uz * d * 0.58);
            voxel.renderOrder = 1;
            voxel.userData = {
              elementId: el.id,
              kind: 'plume_subsurface_voxel',
              tier: isCore ? 'core_vi' : 'outer_vp',
            };
            group.add(voxel);
          }
        }
      }
    }

    return group;
  }

  // Oriented 3D dispersivity + P95 extreme tail path when `transportLayer` is active:
  const alphaL = Math.max(0.05, transportLayer.dispersivity.longitudinalAlphaM);
  const alphaTH = Math.max(0.02, transportLayer.dispersivity.transverseHorizontalAlphaM);
  const alphaTV = Math.max(0.01, transportLayer.dispersivity.transverseVerticalAlphaM);
  const alphaGeom = Math.cbrt(alphaL * alphaTH * alphaTV);

  const sL = Math.min(2.2, Math.max(0.7, Math.sqrt(alphaL / alphaGeom)));
  const sTH = Math.min(1.5, Math.max(0.45, Math.sqrt(alphaTH / alphaGeom)));
  const sTV = Math.min(1.4, Math.max(0.35, Math.sqrt(alphaTV / alphaGeom)));

  const unitX = new THREE.Vector3(1, 0, 0);
  const prefDirVec3 = directionVector3FromAzimuthDip(
    transportLayer.preferential.azimuthDeg,
    transportLayer.preferential.dipDeg,
  );

  const orientedPlumeFrame = new THREE.Group();
  orientedPlumeFrame.name = 'oriented_plume_transport_frame';
  orientedPlumeFrame.quaternion.setFromUnitVectors(unitX, prefDirVec3);
  orientedPlumeFrame.userData = {
    elementId: el.id,
    kind: 'oriented_plume_frame',
    layerId: transportLayer.layerId,
    azimuthDeg: transportLayer.preferential.azimuthDeg,
    dipDeg: transportLayer.preferential.dipDeg,
  };

  for (const spec of shellSpecs) {
    const geo = new THREE.SphereGeometry(0.5, 28, 20);
    geo.scale(w * spec.scale * sL, h * spec.scale * sTV, d * spec.scale * sTH);
    const mat = new THREE.MeshStandardMaterial({
      color: spec.colorHex,
      emissive: spec.emissiveHex,
      emissiveIntensity: spec.emissiveIntensity,
      roughness: 0.38,
      metalness: 0.06,
      transparent: true,
      opacity: spec.opacity,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = spec.name;
    const advOffset =
      spec.tier === 'outer_vp' ? 0.18 * w : spec.tier === 'mid_alert' ? 0.08 * w : 0;
    mesh.position.set(advOffset, 0, 0);
    mesh.renderOrder = spec.renderOrder;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.userData = {
      elementId: el.id,
      kind: 'plume_isoshell',
      shellTier: spec.tier,
      scaleRatio: spec.scale,
      advectiveOffsetM: roundMetric(advOffset),
    };
    orientedPlumeFrame.add(mesh);
    pickableOut.push(mesh);
  }

  const ringR = Math.max(1.4, Math.min(w * sL, d * sTH) * 0.46);
  const isolineSpecs = [
    { name: 'plume_isoline_vp', radius: ringR, yOffset: h * sTV * 0.22, color: 0xf59e0b },
    { name: 'plume_isoline_vi', radius: ringR * 0.56, yOffset: -h * sTV * 0.14, color: 0xf43f5e },
  ] as const;

  for (const ring of isolineSpecs) {
    const ringGeo = new THREE.TorusGeometry(ring.radius, 0.085, 8, 36);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color: ring.color,
      emissive: isSelected ? 0x38bdf8 : ring.color,
      emissiveIntensity: isSelected ? 0.55 : 0.32,
      roughness: 0.35,
      metalness: 0.2,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.name = ring.name;
    ringMesh.position.set(0.06 * w, ring.yOffset, 0);
    ringMesh.userData = { elementId: el.id, kind: 'plume_isoline' };
    orientedPlumeFrame.add(ringMesh);
  }

  if (includeSubsurfaceVoxels) {
    const nx = 3;
    const ny = 2;
    const nz = 2;
    const cellW = (w * sL * 0.58) / nx;
    const cellH = (h * sTV * 0.56) / ny;
    const cellD = (d * sTH * 0.58) / nz;

    for (let ix = 0; ix < nx; ix += 1) {
      for (let iy = 0; iy < ny; iy += 1) {
        for (let iz = 0; iz < nz; iz += 1) {
          const ux = (ix + 0.5) / nx - 0.5;
          const uy = (iy + 0.5) / ny - 0.5;
          const uz = (iz + 0.5) / nz - 0.5;
          const radialNorm = Math.hypot(ux * 2, uy * 2, uz * 2);
          const isCore = radialNorm < 0.75;

          const boxGeo = new THREE.BoxGeometry(cellW * 0.78, cellH * 0.74, cellD * 0.78);
          const boxMat = new THREE.MeshStandardMaterial({
            color: isCore ? 0xf43f5e : 0xf59e0b,
            emissive: isCore ? 0xe11d48 : 0xd97706,
            emissiveIntensity: 0.16,
            roughness: 0.48,
            metalness: 0.04,
            transparent: true,
            opacity: isCore ? 0.32 : 0.18,
            depthWrite: false,
          });
          const voxel = new THREE.Mesh(boxGeo, boxMat);
          voxel.name = `plume_subsurface_voxel_${ix}_${iy}_${iz}`;
          voxel.position.set(ux * w * sL * 0.58 + 0.05 * w, uy * h * sTV * 0.56, uz * d * sTH * 0.58);
          voxel.renderOrder = 1;
          voxel.userData = {
            elementId: el.id,
            kind: 'plume_subsurface_voxel',
            tier: isCore ? 'core_vi' : 'outer_vp',
          };
          orientedPlumeFrame.add(voxel);
        }
      }
    }
  }

  group.add(orientedPlumeFrame);

  // Decoupled extreme tail envelope wireframe (`plume_isoshell_p95_tail`):
  const tailDirVec3 = directionVector3FromAzimuthDip(
    transportLayer.extremeTail.azimuthDeg,
    transportLayer.extremeTail.dipDeg,
  );
  const fanRatio = Math.max(
    0.85,
    Math.min(1.65, 1 + (Math.max(5, Math.min(90, transportLayer.extremeTail.fanHalfAngleDeg)) - 20) / 100),
  );
  const tailGeo = new THREE.SphereGeometry(0.5, 22, 16);
  tailGeo.scale(w * 1.24 * sL, h * 1.1 * sTV, d * 1.16 * sTH * fanRatio);
  const tailMat = new THREE.MeshBasicMaterial({
    color: 0xe8c46a,
    wireframe: true,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const tailMesh = new THREE.Mesh(tailGeo, tailMat);
  tailMesh.name = 'plume_isoshell_p95_tail';
  tailMesh.quaternion.setFromUnitVectors(unitX, tailDirVec3);
  tailMesh.position.copy(tailDirVec3).multiplyScalar(0.24 * w);
  tailMesh.renderOrder = 4;
  tailMesh.castShadow = false;
  tailMesh.receiveShadow = false;
  tailMesh.userData = {
    elementId: el.id,
    kind: 'plume_isoshell',
    shellTier: 'p95_extreme',
    quantileLabel: transportLayer.extremeTail.quantileLabel,
  };
  group.add(tailMesh);

  group.userData = {
    elementId: el.id,
    family: el.family,
    kind: 'volumetric_plume_isoshells',
    shellCount: 4,
    orientedByLayerId: transportLayer.layerId,
    dispersivityScale: {
      sL: roundMetric(sL),
      sTH: roundMetric(sTH),
      sTV: roundMetric(sTV),
    },
  };

  return group;
}

// ---------------------------------------------------------------------------
// 5. Subsurface Voxel Cubage Overlay Builder
// ---------------------------------------------------------------------------

function worstVerdictStatusForElement(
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

/**
 * Builds a clean semi-transparent 3D subsurface voxel cubage grid around contaminant plumes
 * and wells with VP/VI regulatory exceedances.
 */
export function buildVoxelOverlayGroup(
  elements: readonly TwinElement[],
  verdicts: readonly ObservationVerdict[],
  options?: VoxelOverlayOptions,
): THREE.Group {
  const voxelSizeM = clampDim(options?.voxelSizeM ?? 2.5, 1, 10, 2.5);
  const maxVoxels = Math.max(24, Math.min(400, Math.floor(options?.maxVoxels ?? 220)));

  const group = new THREE.Group();
  group.name = 'cinema-voxel-cubage-overlay';

  interface VoxelHotspot {
    readonly elementId: string;
    readonly centerX: number;
    readonly centerY: number;
    readonly centerZ: number;
    readonly rx: number;
    readonly ry: number;
    readonly rz: number;
    readonly severity: 'alert_vp' | 'exceeded_vi';
  }

  const hotspots: VoxelHotspot[] = [];
  for (const el of elements) {
    const status = worstVerdictStatusForElement(el.id, verdicts);
    if (el.family === 'contaminant_plume') {
      const rx = Math.max(voxelSizeM * 1.2, el.dimensions.width * 0.52);
      const ry = Math.max(voxelSizeM * 1.2, el.dimensions.depth * 0.52);
      const rz = Math.max(voxelSizeM * 0.9, el.dimensions.height * 0.52);
      const centerZ = el.position.z < -0.5 ? el.position.z : -rz - 0.8;
      hotspots.push({
        elementId: el.id,
        centerX: el.position.x,
        centerY: el.position.y,
        centerZ,
        rx,
        ry,
        rz,
        severity: status === 'alert_vp' ? 'alert_vp' : 'exceeded_vi',
      });
    } else if (status === 'exceeded_vi' || status === 'alert_vp') {
      const horizR = status === 'exceeded_vi' ? 6.5 : 4.5;
      const depthSpan = Math.max(4, Math.min(10, el.dimensions.height * 0.65));
      hotspots.push({
        elementId: el.id,
        centerX: el.position.x,
        centerY: el.position.y,
        centerZ: -depthSpan * 0.5 - 1.0,
        rx: horizR,
        ry: horizR,
        rz: depthSpan * 0.5,
        severity: status,
      });
    }
  }

  interface VoxelCellRecord {
    readonly ix: number;
    readonly iy: number;
    readonly iz: number;
    readonly normDist: number;
    readonly severity: 'alert_vp' | 'exceeded_vi';
    readonly sourceElementId: string;
  }

  const cellMap = new Map<string, VoxelCellRecord>();

  for (const hs of hotspots) {
    const minIx = Math.floor((hs.centerX - hs.rx) / voxelSizeM);
    const maxIx = Math.ceil((hs.centerX + hs.rx) / voxelSizeM);
    const minIy = Math.floor((hs.centerY - hs.ry) / voxelSizeM);
    const maxIy = Math.ceil((hs.centerY + hs.ry) / voxelSizeM);
    const minIz = Math.floor((hs.centerZ - hs.rz) / voxelSizeM);
    const maxIz = Math.ceil((hs.centerZ + hs.rz) / voxelSizeM);

    for (let ix = minIx; ix <= maxIx; ix += 1) {
      for (let iy = minIy; iy <= maxIy; iy += 1) {
        for (let iz = minIz; iz <= maxIz; iz += 1) {
          const cx = (ix + 0.5) * voxelSizeM;
          const cy = (iy + 0.5) * voxelSizeM;
          const cz = (iz + 0.5) * voxelSizeM;
          if (cz > -0.2) continue;

          const normDist = Math.hypot(
            (cx - hs.centerX) / hs.rx,
            (cy - hs.centerY) / hs.ry,
            (cz - hs.centerZ) / hs.rz,
          );
          if (normDist > 1.0) continue;

          const key = `${ix}:${iy}:${iz}`;
          const prev = cellMap.get(key);
          const nextSeverity: 'alert_vp' | 'exceeded_vi' =
            prev?.severity === 'exceeded_vi' || hs.severity === 'exceeded_vi'
              ? 'exceeded_vi'
              : 'alert_vp';

          if (!prev || normDist < prev.normDist || nextSeverity !== prev.severity) {
            cellMap.set(key, {
              ix,
              iy,
              iz,
              normDist: prev ? Math.min(prev.normDist, normDist) : normDist,
              severity: nextSeverity,
              sourceElementId: hs.elementId,
            });
          }
        }
      }
    }
  }

  // Deterministic ordering by proximity to hotspot core, then spatial index
  const sortedCells = Array.from(cellMap.values())
    .sort((a, b) => {
      if (a.normDist !== b.normDist) return a.normDist - b.normDist;
      if (a.ix !== b.ix) return a.ix - b.ix;
      if (a.iy !== b.iy) return a.iy - b.iy;
      return a.iz - b.iz;
    })
    .slice(0, maxVoxels);

  const cellVolumeM3 = voxelSizeM * voxelSizeM * voxelSizeM;
  for (const cell of sortedCells) {
    const cx = (cell.ix + 0.5) * voxelSizeM;
    const cy = (cell.iy + 0.5) * voxelSizeM;
    const cz = (cell.iz + 0.5) * voxelSizeM;
    const terrainElev = sampleTerrainSafe(options?.terrainElevationFn, cx, cy);

    let colorHex: number;
    let opacity: number;
    if (cell.severity === 'exceeded_vi' && cell.normDist < 0.52) {
      colorHex = 0xef4444;
      opacity = 0.44;
    } else if (cell.severity === 'exceeded_vi' && cell.normDist < 0.8) {
      colorHex = 0xf97316;
      opacity = 0.32;
    } else {
      colorHex = 0xf59e0b;
      opacity = 0.24;
    }

    const geo = new THREE.BoxGeometry(voxelSizeM * 0.86, voxelSizeM * 0.8, voxelSizeM * 0.86);
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.14,
      roughness: 0.42,
      metalness: 0.05,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `voxel_cell_${cell.ix}_${cell.iy}_${cell.iz}`;
    mesh.position.set(cx, terrainElev + cz, -cy);
    mesh.renderOrder = 2;
    mesh.userData = {
      kind: 'voxel_cell',
      sourceElementId: cell.sourceElementId,
      severity: cell.severity,
      voxelVolumeM3: cellVolumeM3,
    };
    group.add(mesh);
  }

  group.userData = {
    kind: 'voxel_overlay',
    voxelCount: sortedCells.length,
    voxelSizeM,
    totalVolumeM3: roundMetric(sortedCells.length * cellVolumeM3),
  };

  return group;
}

// ---------------------------------------------------------------------------
// 6. Animated Directional Route Flow Conduits & Pulsing Flow Beads
// ---------------------------------------------------------------------------

interface TrackedFlowBead {
  readonly curve: THREE.CatmullRomCurve3;
  readonly mesh: THREE.Mesh;
  readonly material: THREE.MeshStandardMaterial;
  readonly phaseOffset: number;
  readonly cyclesPerSec: number;
}

const STREAM_SPEED_CPS = Object.freeze({
  electricity: 0.48,
  water_cooling: 0.34,
  gases_plume: 0.28,
  pfas_metals_runoff: 0.22,
});

/**
 * Builds raised directional cylindrical conduits (`TubeGeometry`) connecting source and target
 * elements colored by stream kind, with animated pulsing flow beads traveling along each conduit.
 */
export function buildAnimatedRouteFlowPipes(
  elements: readonly TwinElement[],
  routeFlows: readonly TwinViewportRouteFlow[],
  options?: TerrainSamplingOptions,
): AnimatedRouteFlowResult {
  const group = new THREE.Group();
  group.name = 'cinema-animated-route-flows';

  const byId = new Map<string, TwinElement>();
  for (const el of elements) {
    byId.set(el.id, el);
  }

  const trackedBeads: TrackedFlowBead[] = [];
  let builtRouteCount = 0;

  for (const flow of routeFlows) {
    const fromEl = byId.get(flow.fromElementId);
    const toEl = byId.get(flow.toElementId);
    if (!fromEl || !toEl) continue;

    const horizDist = Math.hypot(
      toEl.position.x - fromEl.position.x,
      toEl.position.y - fromEl.position.y,
    );
    if (horizDist < 0.05) continue;

    const fromGround = sampleTerrainSafe(options?.terrainElevationFn, fromEl.position.x, fromEl.position.y);
    const toGround = sampleTerrainSafe(options?.terrainElevationFn, toEl.position.x, toEl.position.y);

    const fromAnchorH =
      fromEl.position.z < 0 ? 0.85 : Math.max(1.1, Math.min(4.2, fromEl.dimensions.height * 0.45));
    const toAnchorH =
      toEl.position.z < 0 ? 0.85 : Math.max(1.1, Math.min(4.2, toEl.dimensions.height * 0.45));

    const startVec = new THREE.Vector3(
      fromEl.position.x,
      fromGround + fromAnchorH,
      -fromEl.position.y,
    );
    const endVec = new THREE.Vector3(toEl.position.x, toGround + toAnchorH, -toEl.position.y);

    const mid1X = fromEl.position.x + (toEl.position.x - fromEl.position.x) * 0.28;
    const mid1Y = fromEl.position.y + (toEl.position.y - fromEl.position.y) * 0.28;
    const mid2X = fromEl.position.x + (toEl.position.x - fromEl.position.x) * 0.72;
    const mid2Y = fromEl.position.y + (toEl.position.y - fromEl.position.y) * 0.72;

    const mid1Ground = sampleTerrainSafe(options?.terrainElevationFn, mid1X, mid1Y);
    const mid2Ground = sampleTerrainSafe(options?.terrainElevationFn, mid2X, mid2Y);
    const archClearance = Math.max(2.0, Math.min(8.0, horizDist * 0.14));

    const ctrl1 = new THREE.Vector3(
      mid1X,
      Math.max(startVec.y, mid1Ground) + archClearance,
      -mid1Y,
    );
    const ctrl2 = new THREE.Vector3(
      mid2X,
      Math.max(endVec.y, mid2Ground) + archClearance,
      -mid2Y,
    );

    const curve = new THREE.CatmullRomCurve3([startVec, ctrl1, ctrl2, endVec]);
    const colorHex = ROUTE_FLOW_STREAM_HEX[flow.streamKind];
    const pipeRadius = flow.streamKind === 'electricity' ? 0.17 : 0.23;

    const routeGroup = new THREE.Group();
    routeGroup.name = `route_flow:${flow.id}`;
    routeGroup.userData = {
      kind: 'route_flow',
      routeId: flow.id,
      fromElementId: flow.fromElementId,
      toElementId: flow.toElementId,
      streamKind: flow.streamKind,
      label: flow.label,
      colorHex,
    };

    // Map solids as a directional path rather than a fluid pipe. Monitoring has no transfer.
    if (flow.streamKind === 'monitoring_link' || flow.streamKind === 'process_solid') {
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(curve.getPoints(32)),
        new THREE.LineDashedMaterial({ color: colorHex, dashSize: 0.6, gapSize: 0.4 }),
      );
      line.computeLineDistances();
      line.name = `${flow.streamKind}_${flow.id}`;
      if (flow.streamKind === 'process_solid') {
        const arrow = new THREE.ArrowHelper(curve.getTangentAt(0.85), curve.getPointAt(0.85), 1.2, colorHex, 0.8, 0.5);
        arrow.name = `route_direction_${flow.id}`;
        routeGroup.add(arrow);
      }
      routeGroup.add(line);
      group.add(routeGroup);
      continue;
    }

    // Main directional conduit tube
    const tubeGeo = new THREE.TubeGeometry(curve, 32, pipeRadius, 12, false);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.2,
      roughness: 0.32,
      metalness: 0.42,
      transparent: true,
      opacity: 0.82,
    });
    const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
    tubeMesh.name = `route_conduit_${flow.id}`;
    tubeMesh.castShadow = true;
    tubeMesh.receiveShadow = false;
    tubeMesh.userData = {
      kind: 'route_flow_pipe',
      routeId: flow.id,
      streamKind: flow.streamKind,
      colorHex,
    };
    routeGroup.add(tubeMesh);

    // End anchor collars at source and target
    const anchorPositions: readonly [string, THREE.Vector3][] = [
      ['start', startVec],
      ['end', endVec],
    ];
    for (const [endTag, anchor] of anchorPositions) {
      const collarGeo = new THREE.CylinderGeometry(pipeRadius * 1.85, pipeRadius * 2.1, 0.36, 14);
      const collarMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        emissive: colorHex,
        emissiveIntensity: 0.15,
        roughness: 0.45,
        metalness: 0.65,
      });
      const collar = new THREE.Mesh(collarGeo, collarMat);
      collar.name = `route_flange_${flow.id}_${endTag}`;
      collar.position.copy(anchor);
      collar.userData = { kind: 'route_flow_flange', routeId: flow.id };
      routeGroup.add(collar);
    }

    // Animated pulsing flow beads distributed evenly along the conduit
    const beadCount = 4;
    const speedCps = isProcessStreamKind(flow.streamKind) ? PROCESS_STREAMS[flow.streamKind].animationCps : STREAM_SPEED_CPS[flow.streamKind];
    for (let b = 0; b < beadCount; b += 1) {
      const phaseOffset = b / beadCount;
      const beadGeo = new THREE.SphereGeometry(pipeRadius * 1.75, 12, 10);
      const beadMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: colorHex,
        emissiveIntensity: 0.9,
        roughness: 0.18,
        metalness: 0.12,
      });
      const beadMesh = new THREE.Mesh(beadGeo, beadMat);
      beadMesh.name = `route_flow_bead_${flow.id}_${b}`;
      const initialPt = curve.getPointAt(phaseOffset);
      beadMesh.position.copy(initialPt);
      beadMesh.userData = {
        kind: 'route_flow_bead',
        routeId: flow.id,
        streamKind: flow.streamKind,
        phaseOffset,
      };
      routeGroup.add(beadMesh);

      trackedBeads.push({
        curve,
        mesh: beadMesh,
        material: beadMat,
        phaseOffset,
        cyclesPerSec: speedCps,
      });
    }

    group.add(routeGroup);
    builtRouteCount += 1;
  }

  group.userData = {
    kind: 'animated_route_flows',
    routeCount: builtRouteCount,
    beadCount: trackedBeads.length,
  };

  const scratchPos = new THREE.Vector3();

  function updateFlowAnimation(elapsedSec: number): void {
    const safeElapsed = Number.isFinite(elapsedSec) ? elapsedSec : 0;
    for (const item of trackedBeads) {
      const rawT = safeElapsed * item.cyclesPerSec + item.phaseOffset;
      const t = ((rawT % 1) + 1) % 1;
      item.curve.getPointAt(t, scratchPos);
      item.mesh.position.copy(scratchPos);

      const pulse = 0.88 + 0.24 * Math.sin(safeElapsed * 5.0 + item.phaseOffset * Math.PI * 2);
      item.mesh.scale.setScalar(pulse);
      item.material.emissiveIntensity = 0.72 + 0.35 * Math.sin(safeElapsed * 5.0 + item.phaseOffset * Math.PI * 2);
    }
  }

  return { group, updateFlowAnimation };
}

// ---------------------------------------------------------------------------
// 7. Stratigraphic Geological Fence Cross-Section Builder
// ---------------------------------------------------------------------------

/**
 * Builds a vertical semi-transparent stratigraphic cross-section fence plane cutting through
 * monitoring wells, showing 3 distinct subsurface geological horizons:
 * 1) fill/vadose (0 to -3.5 m), 2) sandy aquifer (-3.5 to -9.5 m), 3) clay aquitard (-9.5 to -16 m).
 */
export function buildGeologicalFencePlane(
  elements: readonly TwinElement[],
  options?: TerrainSamplingOptions,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'geological-fence-cross-section';

  const wells = elements.filter((el) => el.family === 'monitoring_well');
  const anchorSource = wells.length > 0 ? wells : elements;

  // Compute principal axis so fence connects monitoring wells in natural transect order
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const el of anchorSource) {
    if (el.position.x < minX) minX = el.position.x;
    if (el.position.x > maxX) maxX = el.position.x;
    if (el.position.y < minY) minY = el.position.y;
    if (el.position.y > maxY) maxY = el.position.y;
  }
  const sortByX = maxX - minX >= maxY - minY;

  const sortedAnchors = [...anchorSource].sort((a, b) =>
    sortByX
      ? a.position.x - b.position.x || a.position.y - b.position.y
      : a.position.y - b.position.y || a.position.x - b.position.x,
  );

  // Deduplicate closely spaced horizontal points
  const uniquePts: Point2D[] = [];
  for (const el of sortedAnchors) {
    const prev = uniquePts[uniquePts.length - 1];
    if (!prev || Math.hypot(el.position.x - prev.x, el.position.y - prev.y) >= 0.75) {
      uniquePts.push({ x: el.position.x, y: el.position.y });
    }
  }

  let transectPts: Point2D[];
  if (uniquePts.length >= 2) {
    // Extend start and end slightly past outer wells for framing
    const first = uniquePts[0]!;
    const second = uniquePts[1]!;
    const startDx = first.x - second.x;
    const startDy = first.y - second.y;
    const startLen = Math.hypot(startDx, startDy) || 1;
    const extStart: Point2D = {
      x: first.x + (startDx / startLen) * 6,
      y: first.y + (startDy / startLen) * 6,
    };

    const last = uniquePts[uniquePts.length - 1]!;
    const prevLast = uniquePts[uniquePts.length - 2]!;
    const endDx = last.x - prevLast.x;
    const endDy = last.y - prevLast.y;
    const endLen = Math.hypot(endDx, endDy) || 1;
    const extEnd: Point2D = {
      x: last.x + (endDx / endLen) * 6,
      y: last.y + (endDy / endLen) * 6,
    };

    transectPts = [extStart, ...uniquePts, extEnd];
  } else if (uniquePts.length === 1) {
    const solo = uniquePts[0]!;
    transectPts = [
      { x: solo.x - 28, y: solo.y },
      { x: solo.x + 28, y: solo.y },
    ];
  } else {
    transectPts = [
      { x: -32, y: 0 },
      { x: 32, y: 0 },
    ];
  }

  let segmentCount = 0;

  for (let s = 0; s < transectPts.length - 1; s += 1) {
    const a = transectPts[s];
    const b = transectPts[s + 1];
    if (!a || !b) continue;
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (segLen < 0.25) continue;

    const midX = (a.x + b.x) * 0.5;
    const midY = (a.y + b.y) * 0.5;
    const midTerrainElev = sampleTerrainSafe(options?.terrainElevationFn, midX, midY);
    const rotY = Math.atan2(b.y - a.y, b.x - a.x);

    for (const horizon of GEOLOGICAL_HORIZONS) {
      const thicknessM = Math.abs(horizon.topDepthM - horizon.bottomDepthM);
      const centerDepthM = (horizon.topDepthM + horizon.bottomDepthM) * 0.5;

      const planeGeo = new THREE.PlaneGeometry(segLen, thicknessM);
      const planeMat = new THREE.MeshStandardMaterial({
        color: horizon.colorHex,
        roughness: horizon.roughness,
        metalness: 0.04,
        transparent: true,
        opacity: horizon.opacity,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

      const sliceMesh = new THREE.Mesh(planeGeo, planeMat);
      sliceMesh.name = `geological_horizon_${horizon.id}_${s}`;
      sliceMesh.position.set(midX, midTerrainElev + centerDepthM, -midY);
      sliceMesh.rotation.set(0, rotY, 0);
      sliceMesh.renderOrder = 2;
      sliceMesh.userData = {
        kind: 'geological_horizon',
        horizonId: horizon.id,
        labelPtBr: horizon.labelPtBr,
        topDepthM: horizon.topDepthM,
        bottomDepthM: horizon.bottomDepthM,
        segmentIndex: s,
      };
      group.add(sliceMesh);
    }

    // Crisp contact ribs marking water table (-3.5 m) and basal aquitard boundary (-9.5 m)
    const contactRibs = [
      { name: `water_table_contact_${s}`, depthM: -3.5, colorHex: 0x06b6d4 },
      { name: `aquitard_contact_${s}`, depthM: -9.5, colorHex: 0x94a3b8 },
    ] as const;

    for (const rib of contactRibs) {
      const ribGeo = new THREE.BoxGeometry(segLen, 0.14, 0.16);
      const ribMat = new THREE.MeshStandardMaterial({
        color: rib.colorHex,
        emissive: rib.colorHex,
        emissiveIntensity: 0.35,
        roughness: 0.35,
        metalness: 0.2,
      });
      const ribMesh = new THREE.Mesh(ribGeo, ribMat);
      ribMesh.name = rib.name;
      ribMesh.position.set(midX, midTerrainElev + rib.depthM, -midY);
      ribMesh.rotation.set(0, rotY, 0);
      ribMesh.userData = { kind: 'geological_contact_line', depthM: rib.depthM };
      group.add(ribMesh);
    }

    segmentCount += 1;
  }

  // Borehole intersection vertical pins along the fence where monitoring wells intersect the slice
  for (const well of wells) {
    const wellElev = sampleTerrainSafe(options?.terrainElevationFn, well.position.x, well.position.y);
    const pinGeo = new THREE.CylinderGeometry(0.14, 0.14, 16, 10);
    const pinMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.22,
      roughness: 0.4,
      metalness: 0.5,
      transparent: true,
      opacity: 0.72,
    });
    const pinMesh = new THREE.Mesh(pinGeo, pinMat);
    pinMesh.name = `fence_well_intersection_${well.id}`;
    pinMesh.position.set(well.position.x, wellElev - 8, -well.position.y);
    pinMesh.userData = { kind: 'fence_well_pin', elementId: well.id };
    group.add(pinMesh);
  }

  group.userData = {
    kind: 'geological_fence_plane',
    horizonCount: GEOLOGICAL_HORIZONS.length,
    horizonIds: GEOLOGICAL_HORIZONS.map((h) => h.id),
    wellCount: wells.length,
    segmentCount,
  };

  return group;
}

// ---------------------------------------------------------------------------
// 8. Terrain-Draped Scientific Heatmap Overlay (Blue -> Cyan -> Emerald -> Yellow -> Orange -> Red)
// ---------------------------------------------------------------------------

const HEATMAP_STOPS: readonly { readonly t: number; readonly r: number; readonly g: number; readonly b: number }[] =
  Object.freeze([
    Object.freeze({ t: 0.0, r: 37, g: 99, b: 235 }),    // Blue (#2563eb)
    Object.freeze({ t: 0.22, r: 6, g: 182, b: 212 }),   // Cyan (#06b6d4)
    Object.freeze({ t: 0.44, r: 16, g: 185, b: 129 }),  // Emerald (#10b981)
    Object.freeze({ t: 0.66, r: 234, g: 179, b: 8 }),   // Yellow (#eab308)
    Object.freeze({ t: 0.84, r: 249, g: 115, b: 22 }),  // Orange (#f97316)
    Object.freeze({ t: 1.0, r: 239, g: 68, b: 68 }),    // Red (#ef4444)
  ]);

/**
 * Samples the 6-stop scientific thermal/concentration color ramp
 * (`blue -> cyan -> emerald -> yellow -> orange -> red`) for normalized intensity `t in [0, 1]`.
 */
export function sampleScientificHeatmapRgb(
  t: number,
): readonly [number, number, number] {
  const clamped = Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0;
  for (let i = 0; i < HEATMAP_STOPS.length - 1; i += 1) {
    const a = HEATMAP_STOPS[i]!;
    const b = HEATMAP_STOPS[i + 1]!;
    if (clamped >= a.t && clamped <= b.t) {
      const span = b.t - a.t || 1;
      const u = (clamped - a.t) / span;
      return [
        Math.round(a.r + (b.r - a.r) * u),
        Math.round(a.g + (b.g - a.g) * u),
        Math.round(a.b + (b.b - a.b) * u),
      ];
    }
  }
  const last = HEATMAP_STOPS[HEATMAP_STOPS.length - 1]!;
  return [last.r, last.g, last.b];
}

function getSafeGlobalDocument(): Document | null {
  const g = globalThis as { document?: Document };
  return g.document ?? null;
}

function smoothstep01(edge0: number, edge1: number, x: number): number {
  if (edge1 === edge0) return x < edge0 ? 0 : 1;
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

interface HeatmapGaussianSource {
  readonly x: number;
  readonly y: number;
  readonly sigmaX: number;
  readonly sigmaY: number;
  readonly weight: number;
}

function evaluateHeatmapIntensity(
  siteX: number,
  siteY: number,
  sources: readonly HeatmapGaussianSource[],
): number {
  let combined = 0;
  for (const s of sources) {
    const dx = (siteX - s.x) / s.sigmaX;
    const dy = (siteY - s.y) / s.sigmaY;
    const g = s.weight * Math.exp(-0.5 * (dx * dx + dy * dy));
    // Probabilistic union preserves smooth peak transitions without flat-topping
    combined = 1 - (1 - combined) * (1 - Math.min(0.999, g));
  }
  return Math.max(0, Math.min(1, combined));
}

function createHeatmapCanvasTexture(
  centerX: number,
  centerY: number,
  spanX: number,
  spanY: number,
  sources: readonly HeatmapGaussianSource[],
): THREE.CanvasTexture | null {
  const doc = getSafeGlobalDocument();
  if (!doc || typeof doc.createElement !== 'function') {
    return null;
  }

  const sizePx = 256;
  const canvas = doc.createElement('canvas');
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof ctx.createImageData !== 'function') {
    return null;
  }

  const imgData = ctx.createImageData(sizePx, sizePx);
  const pixels = imgData.data;

  for (let py = 0; py < sizePx; py += 1) {
    // Canvas row 0 corresponds to UV v=1 (+North -> max siteY) after PlaneGeometry rotateX(-PI/2)
    const vFrac = 0.5 - (py + 0.5) / sizePx;
    const siteY = centerY + vFrac * spanY;
    for (let px = 0; px < sizePx; px += 1) {
      const uFrac = (px + 0.5) / sizePx - 0.5;
      const siteX = centerX + uFrac * spanX;
      const intensity = evaluateHeatmapIntensity(siteX, siteY, sources);

      const offset = (py * sizePx + px) * 4;
      if (intensity < 0.03) {
        pixels[offset] = 0;
        pixels[offset + 1] = 0;
        pixels[offset + 2] = 0;
        pixels[offset + 3] = 0;
        continue;
      }

      const [r, g, b] = sampleScientificHeatmapRgb(intensity);
      // Subtle iso-contour brightness accent at 0.25, 0.50, 0.75 concentration thresholds
      const contourDist = Math.min(
        Math.abs(intensity - 0.25),
        Math.abs(intensity - 0.5),
        Math.abs(intensity - 0.75),
      );
      const contourBoost = contourDist < 0.012 ? 32 : 0;

      const alphaMask = smoothstep01(0.03, 0.22, intensity) * (0.68 + 0.32 * intensity);
      pixels[offset] = Math.min(255, r + contourBoost);
      pixels[offset + 1] = Math.min(255, g + contourBoost);
      pixels[offset + 2] = Math.min(255, b + contourBoost);
      pixels[offset + 3] = Math.round(Math.max(0, Math.min(255, alphaMask * 255)));
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Builds a smooth radial/Gaussian scientific heatmap (`blue -> cyan -> emerald -> yellow -> orange -> red`)
 * draped accurately over terrain relief at `y = terrainH + 0.14` around contaminant plumes and exceeded wells.
 * Pass `{ receiveShadows: true }` to render with a PBR `MeshStandardMaterial` so trees, buildings,
 * and tanks cast real shadows directly onto the heatmap surface.
 */
export function buildTerrainHeatmapPlumeOverlay(
  elements: readonly TwinElement[],
  verdicts: readonly ObservationVerdict[],
  options?: TerrainHeatmapOverlayOptions,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'cinema-terrain-heatmap-overlay';

  const sources: HeatmapGaussianSource[] = [];
  for (const el of elements) {
    const status = worstVerdictStatusForElement(el.id, verdicts);
    if (el.family === 'contaminant_plume') {
      sources.push({
        x: el.position.x,
        y: el.position.y,
        sigmaX: Math.max(5.5, el.dimensions.width * 0.48),
        sigmaY: Math.max(5.5, el.dimensions.depth * 0.48),
        weight: 0.98,
      });
    } else if (status === 'exceeded_vi') {
      sources.push({
        x: el.position.x,
        y: el.position.y,
        sigmaX: 7.5,
        sigmaY: 7.5,
        weight: 0.92,
      });
    } else if (status === 'alert_vp') {
      sources.push({
        x: el.position.x,
        y: el.position.y,
        sigmaX: 5.5,
        sigmaY: 5.5,
        weight: 0.58,
      });
    }
  }

  if (sources.length === 0) {
    group.userData = {
      kind: 'terrain_heatmap_overlay',
      sourceCount: 0,
      drapeOffsetM: 0.14,
    };
    return group;
  }

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const s of sources) {
    const padX = s.sigmaX * 2.8;
    const padY = s.sigmaY * 2.8;
    if (s.x - padX < minX) minX = s.x - padX;
    if (s.x + padX > maxX) maxX = s.x + padX;
    if (s.y - padY < minY) minY = s.y - padY;
    if (s.y + padY > maxY) maxY = s.y + padY;
  }

  minX = Math.max(-104, minX);
  maxX = Math.min(104, maxX);
  minY = Math.max(-104, minY);
  maxY = Math.min(104, maxY);

  const spanX = Math.max(18, maxX - minX);
  const spanY = Math.max(18, maxY - minY);
  const centerX = (minX + maxX) * 0.5;
  const centerY = (minY + maxY) * 0.5;

  const segments = 40;
  const drapeOffsetM = 0.14;
  const geometry = new THREE.PlaneGeometry(spanX, spanY, segments, segments);
  geometry.rotateX(-Math.PI / 2);

  const posAttr = geometry.getAttribute('position');
  const vertexColors = new Float32Array(posAttr.count * 3);

  for (let i = 0; i < posAttr.count; i += 1) {
    const localX = posAttr.getX(i);
    const localZ = posAttr.getZ(i);
    const siteX = centerX + localX;
    const siteY = centerY - localZ;
    const terrainH = sampleTerrainSafe(options?.terrainElevationFn, siteX, siteY);
    posAttr.setY(i, terrainH + drapeOffsetM);

    const intensity = evaluateHeatmapIntensity(siteX, siteY, sources);
    const [r, g, b] = sampleScientificHeatmapRgb(intensity);
    vertexColors[i * 3] = r / 255;
    vertexColors[i * 3 + 1] = g / 255;
    vertexColors[i * 3 + 2] = b / 255;
  }
  posAttr.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.setAttribute('color', new THREE.BufferAttribute(vertexColors, 3));

  const heatmapTex = createHeatmapCanvasTexture(centerX, centerY, spanX, spanY, sources);
  const receiveShadows = options?.receiveShadows === true;

  const material: THREE.Material = receiveShadows
    ? new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: heatmapTex,
        vertexColors: heatmapTex === null,
        roughness: 0.72,
        metalness: 0.0,
        transparent: true,
        opacity: 0.8,
        blending: THREE.NormalBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    : new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: heatmapTex,
        vertexColors: heatmapTex === null,
        transparent: true,
        opacity: 0.78,
        blending: THREE.NormalBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'terrain_heatmap_draped_surface';
  mesh.position.set(centerX, 0, -centerY);
  mesh.renderOrder = 4;
  mesh.castShadow = false;
  mesh.receiveShadow = receiveShadows;
  mesh.userData = {
    kind: 'terrain_heatmap_surface',
    sourceCount: sources.length,
    drapeOffsetM,
    hasCanvasTexture: heatmapTex !== null,
    receivesShadows: receiveShadows,
  };
  group.add(mesh);

  group.userData = {
    kind: 'terrain_heatmap_overlay',
    sourceCount: sources.length,
    drapeOffsetM,
    hasCanvasTexture: heatmapTex !== null,
    receivesShadows: receiveShadows,
  };

  return group;
}

// ---------------------------------------------------------------------------
// 9. Horizon Hills & Perimeter Forest Backdrop (Eliminates Abrupt Floating Edge)
// ---------------------------------------------------------------------------

interface HorizonPalette {
  readonly innerHex: number;
  readonly ridgeHex: number;
  readonly farMistHex: number;
  readonly canopyDarkHex: number;
  readonly canopyLightHex: number;
  readonly ridgeAmplitudeM: number;
}

const HORIZON_PALETTES: Readonly<Record<TerrainBaseStyle, HorizonPalette>> = Object.freeze({
  sanitation_aerial: Object.freeze({
    innerHex: 0x4f7848,
    ridgeHex: 0x3e6243,
    farMistHex: 0x5c7c73,
    canopyDarkHex: 0x2d5434,
    canopyLightHex: 0x4a7b49,
    ridgeAmplitudeM: 17,
  }),
  mine_relief: Object.freeze({
    innerHex: 0x8a6142,
    ridgeHex: 0x74503a,
    farMistHex: 0x8d7668,
    canopyDarkHex: 0x586642,
    canopyLightHex: 0x708053,
    ridgeAmplitudeM: 24,
  }),
  datacenter_aerial: Object.freeze({
    innerHex: 0x4f6e49,
    ridgeHex: 0x435e4a,
    farMistHex: 0x627a78,
    canopyDarkHex: 0x2e5236,
    canopyLightHex: 0x47734b,
    ridgeAmplitudeM: 15,
  }),
  urban_forest: Object.freeze({
    innerHex: 0x3d6a3d,
    ridgeHex: 0x2f5938,
    farMistHex: 0x4e7468,
    canopyDarkHex: 0x24492b,
    canopyLightHex: 0x457945,
    ridgeAmplitudeM: 21,
  }),
  industrial_site: Object.freeze({
    innerHex: 0x56704e,
    ridgeHex: 0x495f4d,
    farMistHex: 0x677976,
    canopyDarkHex: 0x345939,
    canopyLightHex: 0x507950,
    ridgeAmplitudeM: 16,
  }),
});

/**
 * Builds a continuous rolling horizon hill skirt and distant treeline ring around the
 * contextual terrain pad so the 3D world dissolves naturally into atmospheric fog with
 * no abrupt floating square edge.
 */
export function buildHorizonPerimeterBackdrop(
  style: TerrainBaseStyle,
  innerRadiusM = 104,
  outerRadiusM = 340,
): THREE.Group {
  const palette = HORIZON_PALETTES[style];
  const innerR = clampDim(innerRadiusM, 60, 220, 104);
  const outerR = Math.max(innerR + 80, clampDim(outerRadiusM, 180, 520, 340));

  const group = new THREE.Group();
  group.name = `cinema-horizon-backdrop:${style}`;

  const radialRings = 6;
  const thetaSegments = 64;
  const vertexCount = (radialRings + 1) * (thetaSegments + 1);
  const positions = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);
  const indices: number[] = [];

  const innerColor = new THREE.Color(palette.innerHex);
  const ridgeColor = new THREE.Color(palette.ridgeHex);
  const farMistColor = new THREE.Color(palette.farMistHex);
  const tmpColor = new THREE.Color();

  let ptr = 0;
  for (let rIdx = 0; rIdx <= radialRings; rIdx += 1) {
    const radialT = rIdx / radialRings;
    const radius = innerR + (outerR - innerR) * Math.pow(radialT, 1.18);

    for (let tIdx = 0; tIdx <= thetaSegments; tIdx += 1) {
      const theta = (tIdx / thetaSegments) * Math.PI * 2;
      const wx = Math.cos(theta) * radius;
      const wz = Math.sin(theta) * radius;

      // Stay tucked cleanly beneath the 220x220 terrain pad, then rise smoothly outside its perimeter
      const outsideSquareM = Math.max(Math.abs(wx), Math.abs(wz)) - (innerR + 4);
      const perimeterBlend = smoothstep01(0, 42, outsideSquareM);
      const hillEnvelope = Math.sin(radialT * Math.PI * 0.85) * perimeterBlend;

      const hillWave =
        0.52 +
        0.26 * Math.sin(theta * 3 + 0.6) +
        0.18 * Math.cos(theta * 5 - 1.1) +
        0.12 * Math.sin(theta * 9 + radialT * 3.1);

      const wy =
        rIdx === 0 || outsideSquareM <= 0
          ? -0.35
          : -0.25 + hillEnvelope * palette.ridgeAmplitudeM * Math.max(0.15, hillWave);

      positions[ptr * 3] = wx;
      positions[ptr * 3 + 1] = wy;
      positions[ptr * 3 + 2] = wz;

      tmpColor.copy(innerColor);
      if (radialT < 0.55) {
        tmpColor.lerp(ridgeColor, radialT / 0.55);
      } else {
        tmpColor.copy(ridgeColor).lerp(farMistColor, (radialT - 0.55) / 0.45);
      }
      colors[ptr * 3] = tmpColor.r;
      colors[ptr * 3 + 1] = tmpColor.g;
      colors[ptr * 3 + 2] = tmpColor.b;
      ptr += 1;
    }
  }

  const ringStride = thetaSegments + 1;
  for (let rIdx = 0; rIdx < radialRings; rIdx += 1) {
    for (let tIdx = 0; tIdx < thetaSegments; tIdx += 1) {
      const a = rIdx * ringStride + tIdx;
      const b = a + ringStride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, d, b);
      indices.push(d, c, b);
    }
  }

  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  skirtGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  skirtGeo.setIndex(indices);
  skirtGeo.computeVertexNormals();

  const skirtMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.name = 'horizon_rolling_hills_skirt';
  skirtMesh.receiveShadow = false;
  skirtMesh.castShadow = false;
  skirtMesh.userData = { kind: 'horizon_hills', style };
  group.add(skirtMesh);

  // Perimeter silhouetted organic multi-lobe woodland copses blending the site edge into surrounding hills (ZERO cones)
  const canopyCount = style === 'mine_relief' ? 24 : 44;
  const leafPbr = createArchitecturalPbrTextureSet('leaf_foliage', {
    size: 128,
    repeatX: 2,
    repeatY: 2,
    preferCanvas: false,
  });
  const darkCanopyMat = new THREE.MeshStandardMaterial({
    color: palette.canopyDarkHex,
    map: leafPbr.map,
    bumpMap: leafPbr.bumpMap,
    bumpScale: leafPbr.bumpScale,
    roughnessMap: leafPbr.roughnessMap,
    roughness: 0.9,
    metalness: 0.02,
  });
  const lightCanopyMat = new THREE.MeshStandardMaterial({
    color: palette.canopyLightHex,
    map: leafPbr.map,
    bumpMap: leafPbr.bumpMap,
    bumpScale: leafPbr.bumpScale,
    roughnessMap: leafPbr.roughnessMap,
    roughness: 0.88,
    metalness: 0.02,
  });
  const sharedOrganicClusterGeoA = createOrganicCanopyGeometry(701, 1.0);
  const sharedOrganicClusterGeoB = createOrganicCanopyGeometry(919, 1.0);

  for (let i = 0; i < canopyCount; i += 1) {
    const theta = (i / canopyCount) * Math.PI * 2 + (i % 3) * 0.04;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const squareEdgeR = (innerR + 12) / Math.max(0.25, Math.max(Math.abs(cosT), Math.abs(sinT)));
    const radialOffset = squareEdgeR + ((i * 19) % 28);
    const tx = cosT * radialOffset;
    const tz = sinT * radialOffset;
    const crownRadius = 3.8 + ((i * 7) % 5) * 0.95;
    const crownHeightScale = crownRadius * (style === 'mine_relief' ? 0.92 : 1.18);

    const crownMesh = new THREE.Mesh(
      i % 2 === 0 ? sharedOrganicClusterGeoA : sharedOrganicClusterGeoB,
      i % 2 === 0 ? darkCanopyMat : lightCanopyMat,
    );
    crownMesh.name = `horizon_treeline_cluster_${i}`;
    crownMesh.position.set(tx, -0.4, tz);
    crownMesh.scale.set(crownRadius * 1.25, crownHeightScale, crownRadius * 1.15);
    crownMesh.rotation.y = (i * 1.17) % (Math.PI * 2);
    crownMesh.castShadow = false;
    crownMesh.receiveShadow = true;
    crownMesh.userData = { kind: 'horizon_treeline', style, coneFree: true };
    group.add(crownMesh);
  }

  group.userData = {
    kind: 'horizon_perimeter_backdrop',
    style,
    innerRadiusM: innerR,
    outerRadiusM: outerR,
    treelineCount: canopyCount,
    coneFree: true,
  };

  return group;
}

