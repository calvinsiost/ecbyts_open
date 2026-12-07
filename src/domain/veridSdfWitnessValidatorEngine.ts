// AGPL-3.0-only — Hardened VERID Dry-Run, 1-Lipschitz SDF Sphere-Tracing, Boundary Witness Compression,
// Fused-Witness Permutation Calibration, Subadditive Prophet Dispatch & Minimax Duality-Gap Engine (AT-176).
// Pure Web + Node 22 TypeScript (ZERO node:* imports, ZERO runtime three imports, deterministic math).

import type {
  SpatialPoint3D,
  TwinElement,
  TwinElementFamily,
  TwinProjectSnapshot,
} from '../contracts/types.ts';

export const VERID_VALIDATOR_SCHEMA_VERSION = 'ecbt.validator.verid-sdf-witness/1.0.0' as const;
export const MAX_VERID_I128_BOUND = (1n << 126n) - 1n;
export const DEFAULT_SDF_MAX_STEPS = 256 as const;
export const DEFAULT_MIN_CLEARANCE_M = 1.5 as const;
export const DEFAULT_FUSED_PERMUTATIONS = 128 as const;
export const DEFAULT_FUSED_PRNG_SEED = 0xec872026 as const;

export type VeridValidatorErrorCode =
  | 'NEGATIVE_OR_INVALID_MASS'
  | 'NEGATIVE_OR_INVALID_CAPACITY'
  | 'NEGATIVE_OR_INVALID_VOLUME'
  | 'VOLUME_EXCEEDS_CAPACITY'
  | 'ARITHMETIC_OVERFLOW'
  | 'NON_FINITE_COORDINATE'
  | 'INVALID_SDF_OBSTACLE'
  | 'INVALID_SDF_TRACE_PARAMS'
  | 'EMPTY_WITNESS_DATASET'
  | 'DIMENSION_MISMATCH'
  | 'INVALID_LOGSUMEXP_TEMP'
  | 'NO_VALID_BANDWIDTHS'
  | 'INVALID_PROPHET_CONFIG'
  | 'INVALID_PROPHET_TASK'
  | 'EMPTY_OR_JAGGED_LOSS_MATRIX'
  | 'NON_FINITE_LOSS_ENTRY'
  | 'INVALID_ITERATION_COUNT';

export class VeridValidatorError extends Error {
  readonly code: VeridValidatorErrorCode;

  constructor(code: VeridValidatorErrorCode, message: string) {
    super(`${code}: ${message}`);
    this.name = 'VeridValidatorError';
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// 1. VERID Dry-Run Compartment Protocol (Exact Femtogram Solute Conservation)
// ---------------------------------------------------------------------------

export interface VeridDryRunInput {
  readonly srcVolumeUnits: bigint | number;
  readonly srcCapacityUnits: bigint | number;
  readonly srcSoluteMassFg: bigint | number;
  readonly dstVolumeUnits: bigint | number;
  readonly dstCapacityUnits: bigint | number;
  readonly dstSoluteMassFg: bigint | number;
  readonly requestedTransferVolumeUnits: bigint | number;
}

export interface VeridDryRunResult {
  readonly srcVolumeAfterUnits: bigint;
  readonly dstVolumeAfterUnits: bigint;
  readonly actualTransferVolumeUnits: bigint;
  readonly srcSoluteMassAfterFg: bigint;
  readonly dstSoluteMassAfterFg: bigint;
  readonly transferredSoluteMassFg: bigint;
  readonly roundingRemainderFg: bigint;
  readonly volumeConservedExact: true;
  readonly massConservedExact: true;
  readonly withinCapacities: true;
}

function toValidatedNonNegBigInt(
  raw: bigint | number,
  fieldName: string,
  errCode: VeridValidatorErrorCode,
): bigint {
  if (typeof raw === 'bigint') {
    if (raw < 0n) {
      throw new VeridValidatorError(errCode, `${fieldName} must be >= 0 (got ${raw.toString(10)}).`);
    }
    if (raw > MAX_VERID_I128_BOUND) {
      throw new VeridValidatorError(
        'ARITHMETIC_OVERFLOW',
        `${fieldName} exceeds maximum exact i128-compatible bound.`,
      );
    }
    return raw;
  }
  if (typeof raw !== 'number' || !Number.isFinite(raw) || !Number.isSafeInteger(raw) || raw < 0) {
    throw new VeridValidatorError(
      errCode,
      `${fieldName} must be a non-negative safe integer or bigint (got ${String(raw)}).`,
    );
  }
  return BigInt(raw);
}

function gcdBigIntNonNeg(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const r = x % y;
    x = y;
    y = r;
  }
  return x === 0n ? 1n : x;
}

export function veridDryRunProtocol(input: VeridDryRunInput): VeridDryRunResult {
  if (input === null || typeof input !== 'object') {
    throw new VeridValidatorError('NEGATIVE_OR_INVALID_VOLUME', 'Input must be a non-null object.');
  }

  const srcCap = toValidatedNonNegBigInt(
    input.srcCapacityUnits,
    'srcCapacityUnits',
    'NEGATIVE_OR_INVALID_CAPACITY',
  );
  const dstCap = toValidatedNonNegBigInt(
    input.dstCapacityUnits,
    'dstCapacityUnits',
    'NEGATIVE_OR_INVALID_CAPACITY',
  );
  const srcVol = toValidatedNonNegBigInt(
    input.srcVolumeUnits,
    'srcVolumeUnits',
    'NEGATIVE_OR_INVALID_VOLUME',
  );
  const dstVol = toValidatedNonNegBigInt(
    input.dstVolumeUnits,
    'dstVolumeUnits',
    'NEGATIVE_OR_INVALID_VOLUME',
  );
  const reqVol = toValidatedNonNegBigInt(
    input.requestedTransferVolumeUnits,
    'requestedTransferVolumeUnits',
    'NEGATIVE_OR_INVALID_VOLUME',
  );
  const srcMass = toValidatedNonNegBigInt(
    input.srcSoluteMassFg,
    'srcSoluteMassFg',
    'NEGATIVE_OR_INVALID_MASS',
  );
  const dstMass = toValidatedNonNegBigInt(
    input.dstSoluteMassFg,
    'dstSoluteMassFg',
    'NEGATIVE_OR_INVALID_MASS',
  );

  if (srcVol > srcCap) {
    throw new VeridValidatorError(
      'VOLUME_EXCEEDS_CAPACITY',
      `srcVolumeUnits (${srcVol.toString(10)}) exceeds srcCapacityUnits (${srcCap.toString(10)}).`,
    );
  }
  if (dstVol > dstCap) {
    throw new VeridValidatorError(
      'VOLUME_EXCEEDS_CAPACITY',
      `dstVolumeUnits (${dstVol.toString(10)}) exceeds dstCapacityUnits (${dstCap.toString(10)}).`,
    );
  }
  if (srcMass + dstMass > MAX_VERID_I128_BOUND || srcVol + dstVol > MAX_VERID_I128_BOUND) {
    throw new VeridValidatorError(
      'ARITHMETIC_OVERFLOW',
      'Combined compartment solute mass or volume exceeds exact bound.',
    );
  }

  const dstHeadroom = dstCap - dstVol;
  let actualTransfer = reqVol;
  if (srcVol < actualTransfer) actualTransfer = srcVol;
  if (dstHeadroom < actualTransfer) actualTransfer = dstHeadroom;

  let transferredMass = 0n;
  let roundingRemainder = 0n;

  if (actualTransfer > 0n && srcVol > 0n && srcMass > 0n) {
    if (actualTransfer === srcVol) {
      transferredMass = srcMass;
      roundingRemainder = 0n;
    } else {
      // Reduce fraction actualTransfer / srcVol via GCD first to avoid intermediate multiplication overflow
      const g = gcdBigIntNonNeg(actualTransfer, srcVol);
      const reducedTransfer = actualTransfer / g;
      const reducedSrcVol = srcVol / g;
      const numerator = srcMass * reducedTransfer;
      transferredMass = numerator / reducedSrcVol;
      roundingRemainder = (srcMass * actualTransfer) % srcVol;
    }
  }

  const srcVolAfter = srcVol - actualTransfer;
  const dstVolAfter = dstVol + actualTransfer;
  const srcMassAfter = srcMass - transferredMass;
  const dstMassAfter = dstMass + transferredMass;

  return Object.freeze({
    srcVolumeAfterUnits: srcVolAfter,
    dstVolumeAfterUnits: dstVolAfter,
    actualTransferVolumeUnits: actualTransfer,
    srcSoluteMassAfterFg: srcMassAfter,
    dstSoluteMassAfterFg: dstMassAfter,
    transferredSoluteMassFg: transferredMass,
    roundingRemainderFg: roundingRemainder,
    volumeConservedExact: true,
    massConservedExact: true,
    withinCapacities: true,
  });
}

// ---------------------------------------------------------------------------
// 2. Boundary Witness Compression (Zero Infinite-Loop, Conservative Duplicates)
// ---------------------------------------------------------------------------

export interface LabeledSpatialWitnessInput {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly exceeded: boolean;
  readonly label?: string;
}

export interface BoundaryWitnessCompressionResult {
  readonly witnessIndices: readonly number[];
  readonly effectiveLabels: readonly boolean[];
  readonly uniqueSiteCount: number;
  readonly duplicateConflictsResolved: number;
  readonly iterationsUsed: number;
  readonly maxIterations: number;
  readonly compressionRatio: number;
}

interface UniqueWitnessSite {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly effectiveLabel: boolean;
  readonly repIndex: number;
  readonly memberIndices: readonly number[];
}

function assertFinitePoint3D(pt: { readonly x: number; readonly y: number; readonly z: number }, context: string): void {
  if (
    pt === null ||
    typeof pt !== 'object' ||
    typeof pt.x !== 'number' ||
    typeof pt.y !== 'number' ||
    typeof pt.z !== 'number' ||
    !Number.isFinite(pt.x) ||
    !Number.isFinite(pt.y) ||
    !Number.isFinite(pt.z)
  ) {
    throw new VeridValidatorError(
      'NON_FINITE_COORDINATE',
      `Non-finite or malformed 3D coordinate in ${context}.`,
    );
  }
}

function canonicalCoordKey(x: number, y: number, z: number): string {
  const nx = Object.is(x, -0) ? 0 : x;
  const ny = Object.is(y, -0) ? 0 : y;
  const nz = Object.is(z, -0) ? 0 : z;
  return `${nx},${ny},${nz}`;
}

function squaredDist3D(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): number {
  const dx = ax - bx;
  const dy = ay - by;
  const dz = az - bz;
  return dx * dx + dy * dy + dz * dz;
}

function classifyByWitnessSites(
  qx: number,
  qy: number,
  qz: number,
  sitesByRepIndex: ReadonlyMap<number, UniqueWitnessSite>,
  activeWitnessReps: readonly number[],
): boolean {
  let bestDistSq = Number.POSITIVE_INFINITY;
  let bestLabel = false;
  let bestRep = Number.MAX_SAFE_INTEGER;

  for (const repIdx of activeWitnessReps) {
    const w = sitesByRepIndex.get(repIdx);
    if (w === undefined) continue;
    const dSq = squaredDist3D(qx, qy, qz, w.x, w.y, w.z);
    if (dSq < bestDistSq - 1e-18) {
      bestDistSq = dSq;
      bestLabel = w.effectiveLabel;
      bestRep = repIdx;
    } else if (Math.abs(dSq - bestDistSq) <= 1e-18) {
      // Conservative tie-break: exceedance (true) prevails, then lowest index
      if (w.effectiveLabel !== bestLabel) {
        if (w.effectiveLabel) {
          bestLabel = true;
          bestRep = repIdx;
        }
      } else if (repIdx < bestRep) {
        bestRep = repIdx;
      }
    }
  }
  return bestLabel;
}

export function compressBoundaryWitnesses(
  points: readonly LabeledSpatialWitnessInput[],
): BoundaryWitnessCompressionResult {
  if (!Array.isArray(points)) {
    throw new VeridValidatorError('NON_FINITE_COORDINATE', 'points must be an array.');
  }
  const n = points.length;
  if (n === 0) {
    return Object.freeze({
      witnessIndices: Object.freeze([]),
      effectiveLabels: Object.freeze([]),
      uniqueSiteCount: 0,
      duplicateConflictsResolved: 0,
      iterationsUsed: 0,
      maxIterations: 0,
      compressionRatio: 1,
    });
  }

  // 1. Validate EVERY coordinate upfront before any unanimous-label shortcut
  for (let i = 0; i < n; i += 1) {
    const pt = points[i];
    if (pt === undefined || typeof pt.exceeded !== 'boolean') {
      throw new VeridValidatorError(
        'NON_FINITE_COORDINATE',
        `Point at index ${i} is missing a boolean exceeded flag.`,
      );
    }
    assertFinitePoint3D(pt, `points[${i}]`);
  }

  // 2. Group identical (x, y, z) coordinates & resolve opposite-label collisions conservatively (true prevails)
  interface MutableSiteBucket {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    hasTrue: boolean;
    hasFalse: boolean;
    firstTrueIndex: number;
    firstFalseIndex: number;
    readonly memberIndices: number[];
  }

  const bucketMap = new Map<string, MutableSiteBucket>();
  for (let i = 0; i < n; i += 1) {
    const pt = points[i]!;
    const nx = Object.is(pt.x, -0) ? 0 : pt.x;
    const ny = Object.is(pt.y, -0) ? 0 : pt.y;
    const nz = Object.is(pt.z, -0) ? 0 : pt.z;
    const key = canonicalCoordKey(nx, ny, nz);
    let bucket = bucketMap.get(key);
    if (bucket === undefined) {
      bucket = {
        x: nx,
        y: ny,
        z: nz,
        hasTrue: false,
        hasFalse: false,
        firstTrueIndex: -1,
        firstFalseIndex: -1,
        memberIndices: [],
      };
      bucketMap.set(key, bucket);
    }
    bucket.memberIndices.push(i);
    if (pt.exceeded) {
      if (!bucket.hasTrue) bucket.firstTrueIndex = i;
      bucket.hasTrue = true;
    } else {
      if (!bucket.hasFalse) bucket.firstFalseIndex = i;
      bucket.hasFalse = true;
    }
  }

  const effectiveLabels = new Array<boolean>(n).fill(false);
  const uniqueSites: UniqueWitnessSite[] = [];
  const sitesByRep = new Map<number, UniqueWitnessSite>();
  let duplicateConflictsResolved = 0;

  for (const bucket of bucketMap.values()) {
    if (bucket.hasTrue && bucket.hasFalse) {
      duplicateConflictsResolved += 1;
    }
    const effectiveLabel = bucket.hasTrue;
    const repIndex = effectiveLabel ? bucket.firstTrueIndex : bucket.firstFalseIndex;
    for (const memberIdx of bucket.memberIndices) {
      effectiveLabels[memberIdx] = effectiveLabel;
    }
    const site: UniqueWitnessSite = Object.freeze({
      x: bucket.x,
      y: bucket.y,
      z: bucket.z,
      effectiveLabel,
      repIndex,
      memberIndices: Object.freeze([...bucket.memberIndices]),
    });
    uniqueSites.push(site);
    sitesByRep.set(repIndex, site);
  }

  // 3. Unanimous effective labels -> single validated representative witness ([0] when no conflict at index 0)
  const anyTrue = uniqueSites.some((s) => s.effectiveLabel);
  const anyFalse = uniqueSites.some((s) => !s.effectiveLabel);
  if (!anyTrue || !anyFalse) {
    const singleRep = uniqueSites[0]!.repIndex;
    return Object.freeze({
      witnessIndices: Object.freeze([singleRep]),
      effectiveLabels: Object.freeze(effectiveLabels),
      uniqueSiteCount: uniqueSites.length,
      duplicateConflictsResolved,
      iterationsUsed: 1,
      maxIterations: n,
      compressionRatio: Math.round((1 / n) * 1_000_000) / 1_000_000,
    });
  }

  // 4. Seed with the closest opposite-label boundary pair
  let seedTrueRep = uniqueSites.find((s) => s.effectiveLabel)!.repIndex;
  let seedFalseRep = uniqueSites.find((s) => !s.effectiveLabel)!.repIndex;
  let closestCrossDistSq = Number.POSITIVE_INFINITY;

  for (const sTrue of uniqueSites) {
    if (!sTrue.effectiveLabel) continue;
    for (const sFalse of uniqueSites) {
      if (sFalse.effectiveLabel) continue;
      const dSq = squaredDist3D(sTrue.x, sTrue.y, sTrue.z, sFalse.x, sFalse.y, sFalse.z);
      if (dSq < closestCrossDistSq) {
        closestCrossDistSq = dSq;
        seedTrueRep = sTrue.repIndex;
        seedFalseRep = sFalse.repIndex;
      }
    }
  }

  const activeWitnessSet = new Set<number>([seedTrueRep, seedFalseRep]);
  let activeWitnessList = [...activeWitnessSet].sort((a, b) => a - b);
  const maxIterations = n;
  let iterationsUsed = 0;

  // 5. Condensed 1-NN refinement with hard deterministic ceiling maxIterations = n
  for (let iter = 0; iter < maxIterations; iter += 1) {
    iterationsUsed += 1;
    let addedInPass = false;

    for (const site of uniqueSites) {
      if (activeWitnessSet.has(site.repIndex)) continue;
      const predicted = classifyByWitnessSites(
        site.x,
        site.y,
        site.z,
        sitesByRep,
        activeWitnessList,
      );
      if (predicted !== site.effectiveLabel) {
        activeWitnessSet.add(site.repIndex);
        activeWitnessList = [...activeWitnessSet].sort((a, b) => a - b);
        addedInPass = true;
      }
    }

    if (!addedInPass) {
      break;
    }
  }

  // 6. Safe deterministic reverse pruning: remove redundant interior witnesses if 100% consistent
  const candidatesForPrune = [...activeWitnessList].reverse();
  for (const candidateRep of candidatesForPrune) {
    if (activeWitnessList.length <= 2) break;
    const reduced = activeWitnessList.filter((idx) => idx !== candidateRep);
    let allConsistent = true;
    for (const site of uniqueSites) {
      if (
        classifyByWitnessSites(site.x, site.y, site.z, sitesByRep, reduced) !== site.effectiveLabel
      ) {
        allConsistent = false;
        break;
      }
    }
    if (allConsistent) {
      activeWitnessList = reduced;
    }
  }

  return Object.freeze({
    witnessIndices: Object.freeze(activeWitnessList),
    effectiveLabels: Object.freeze(effectiveLabels),
    uniqueSiteCount: uniqueSites.length,
    duplicateConflictsResolved,
    iterationsUsed,
    maxIterations,
    compressionRatio: Math.round((activeWitnessList.length / n) * 1_000_000) / 1_000_000,
  });
}

export function predictWitness1Nn(
  query: SpatialPoint3D,
  points: readonly LabeledSpatialWitnessInput[],
  witnessIndices: readonly number[],
  effectiveLabelsOverride?: readonly boolean[],
): boolean {
  assertFinitePoint3D(query, 'query');
  if (witnessIndices.length === 0) {
    return false;
  }
  let bestDistSq = Number.POSITIVE_INFINITY;
  let bestLabel = false;
  let bestIdx = Number.MAX_SAFE_INTEGER;

  for (const idx of witnessIndices) {
    const pt = points[idx];
    if (pt === undefined) continue;
    assertFinitePoint3D(pt, `points[${idx}]`);
    const label =
      effectiveLabelsOverride !== undefined && effectiveLabelsOverride[idx] !== undefined
        ? effectiveLabelsOverride[idx]!
        : pt.exceeded;
    const dSq = squaredDist3D(query.x, query.y, query.z, pt.x, pt.y, pt.z);
    if (dSq < bestDistSq - 1e-18) {
      bestDistSq = dSq;
      bestLabel = label;
      bestIdx = idx;
    } else if (Math.abs(dSq - bestDistSq) <= 1e-18) {
      if (label !== bestLabel) {
        if (label) {
          bestLabel = true;
          bestIdx = idx;
        }
      } else if (idx < bestIdx) {
        bestIdx = idx;
      }
    }
  }
  return bestLabel;
}

// ---------------------------------------------------------------------------
// 3. 1-Lipschitz SDF Scene, Sphere-Tracing & TwinProjectSnapshot Converter
// ---------------------------------------------------------------------------

export type SdfObstaclePrimitive =
  | {
      readonly kind: 'AxisBox';
      readonly id: string;
      readonly label: string;
      readonly center: SpatialPoint3D;
      readonly halfExtents: SpatialPoint3D;
    }
  | {
      readonly kind: 'VerticalCylinder';
      readonly id: string;
      readonly label: string;
      readonly center: SpatialPoint3D;
      readonly radius: number;
      readonly halfHeight: number;
    }
  | {
      readonly kind: 'HorizontalPlane';
      readonly id: string;
      readonly label: string;
      readonly elevationZ: number;
      readonly halfThickness?: number;
      readonly solidBelow?: boolean;
    }
  | {
      readonly kind: 'Capsule3D';
      readonly id: string;
      readonly label: string;
      readonly start: SpatialPoint3D;
      readonly end: SpatialPoint3D;
      readonly radius: number;
    };

export interface SdfObstacleScene {
  readonly obstacles: readonly SdfObstaclePrimitive[];
}

export interface SdfPointEvaluation {
  readonly signedDistanceM: number;
  readonly nearestObstacleId: string | null;
  readonly nearestObstacleLabel: string | null;
}

export type SdfSegmentTraceStatus =
  | 'confirmed_clear'
  | 'clearance_violation'
  | 'grazing_unconfirmed_max_steps';

export interface SdfSegmentTraceOptions {
  readonly minClearanceM?: number;
  readonly maxSteps?: number;
}

export interface SdfSegmentTraceResult {
  readonly safe: boolean;
  readonly status: SdfSegmentTraceStatus;
  readonly minObservedClearanceM: number;
  readonly requiredClearanceM: number;
  readonly stepsUsed: number;
  readonly maxSteps: number;
  readonly nearestObstacleId: string | null;
  readonly nearestObstacleLabel: string | null;
}

function validateSdfObstacle(obs: SdfObstaclePrimitive): void {
  if (obs === null || typeof obs !== 'object' || typeof obs.kind !== 'string') {
    throw new VeridValidatorError('INVALID_SDF_OBSTACLE', 'Malformed SDF obstacle object.');
  }
  switch (obs.kind) {
    case 'AxisBox': {
      assertFinitePoint3D(obs.center, `AxisBox(${obs.id}).center`);
      assertFinitePoint3D(obs.halfExtents, `AxisBox(${obs.id}).halfExtents`);
      if (obs.halfExtents.x < 0 || obs.halfExtents.y < 0 || obs.halfExtents.z < 0) {
        throw new VeridValidatorError(
          'INVALID_SDF_OBSTACLE',
          `AxisBox(${obs.id}) halfExtents must be >= 0.`,
        );
      }
      return;
    }
    case 'VerticalCylinder': {
      assertFinitePoint3D(obs.center, `VerticalCylinder(${obs.id}).center`);
      if (
        !Number.isFinite(obs.radius) ||
        obs.radius < 0 ||
        !Number.isFinite(obs.halfHeight) ||
        obs.halfHeight < 0
      ) {
        throw new VeridValidatorError(
          'INVALID_SDF_OBSTACLE',
          `VerticalCylinder(${obs.id}) radius and halfHeight must be finite >= 0.`,
        );
      }
      return;
    }
    case 'HorizontalPlane': {
      const ht = obs.halfThickness ?? 0;
      if (!Number.isFinite(obs.elevationZ) || !Number.isFinite(ht) || ht < 0) {
        throw new VeridValidatorError(
          'INVALID_SDF_OBSTACLE',
          `HorizontalPlane(${obs.id}) elevationZ and halfThickness must be finite.`,
        );
      }
      return;
    }
    case 'Capsule3D': {
      assertFinitePoint3D(obs.start, `Capsule3D(${obs.id}).start`);
      assertFinitePoint3D(obs.end, `Capsule3D(${obs.id}).end`);
      if (!Number.isFinite(obs.radius) || obs.radius < 0) {
        throw new VeridValidatorError(
          'INVALID_SDF_OBSTACLE',
          `Capsule3D(${obs.id}) radius must be finite >= 0.`,
        );
      }
      return;
    }
  }
}

export function evaluatePrimitiveSdf(obs: SdfObstaclePrimitive, p: SpatialPoint3D): number {
  validateSdfObstacle(obs);
  assertFinitePoint3D(p, 'point');

  switch (obs.kind) {
    case 'AxisBox': {
      const qx = Math.abs(p.x - obs.center.x) - obs.halfExtents.x;
      const qy = Math.abs(p.y - obs.center.y) - obs.halfExtents.y;
      const qz = Math.abs(p.z - obs.center.z) - obs.halfExtents.z;
      const outX = Math.max(qx, 0);
      const outY = Math.max(qy, 0);
      const outZ = Math.max(qz, 0);
      const outside = Math.hypot(outX, outY, outZ);
      const inside = Math.min(Math.max(qx, qy, qz), 0);
      return outside + inside;
    }
    case 'VerticalCylinder': {
      const dr = Math.hypot(p.x - obs.center.x, p.y - obs.center.y) - obs.radius;
      const dz = Math.abs(p.z - obs.center.z) - obs.halfHeight;
      const outside = Math.hypot(Math.max(dr, 0), Math.max(dz, 0));
      const inside = Math.min(Math.max(dr, dz), 0);
      return outside + inside;
    }
    case 'HorizontalPlane': {
      const ht = obs.halfThickness ?? 0;
      if (obs.solidBelow === true) {
        return p.z - (obs.elevationZ + ht);
      }
      return Math.abs(p.z - obs.elevationZ) - ht;
    }
    case 'Capsule3D': {
      const pax = p.x - obs.start.x;
      const pay = p.y - obs.start.y;
      const paz = p.z - obs.start.z;
      const bax = obs.end.x - obs.start.x;
      const bay = obs.end.y - obs.start.y;
      const baz = obs.end.z - obs.start.z;
      const lenSq = bax * bax + bay * bay + baz * baz;
      if (lenSq <= 1e-24) {
        return Math.hypot(pax, pay, paz) - obs.radius;
      }
      const rawH = (pax * bax + pay * bay + paz * baz) / lenSq;
      const h = Math.min(1, Math.max(0, rawH));
      return Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - obs.radius;
    }
  }
}

export function evaluateSceneSdf(
  scene: SdfObstacleScene,
  p: SpatialPoint3D,
): SdfPointEvaluation {
  assertFinitePoint3D(p, 'point');
  if (scene === null || typeof scene !== 'object' || !Array.isArray(scene.obstacles)) {
    throw new VeridValidatorError('INVALID_SDF_OBSTACLE', 'scene.obstacles must be an array.');
  }
  for (const obs of scene.obstacles) {
    validateSdfObstacle(obs);
  }
  if (scene.obstacles.length === 0) {
    return Object.freeze({
      signedDistanceM: Number.POSITIVE_INFINITY,
      nearestObstacleId: null,
      nearestObstacleLabel: null,
    });
  }

  let minD = Number.POSITIVE_INFINITY;
  let nearestId: string | null = null;
  let nearestLabel: string | null = null;

  for (const obs of scene.obstacles) {
    const d = evaluatePrimitiveSdf(obs, p);
    if (d < minD) {
      minD = d;
      nearestId = obs.id;
      nearestLabel = obs.label;
    }
  }

  return Object.freeze({
    signedDistanceM: minD,
    nearestObstacleId: nearestId,
    nearestObstacleLabel: nearestLabel,
  });
}

export function traceSegmentClearanceSdf(
  scene: SdfObstacleScene,
  start: SpatialPoint3D,
  end: SpatialPoint3D,
  options?: SdfSegmentTraceOptions,
): SdfSegmentTraceResult {
  assertFinitePoint3D(start, 'start');
  assertFinitePoint3D(end, 'end');

  const minClearanceM = options?.minClearanceM ?? DEFAULT_MIN_CLEARANCE_M;
  if (!Number.isFinite(minClearanceM) || minClearanceM < 0) {
    throw new VeridValidatorError(
      'INVALID_SDF_TRACE_PARAMS',
      `minClearanceM must be finite >= 0 (got ${String(minClearanceM)}).`,
    );
  }

  const rawMaxSteps = options?.maxSteps ?? DEFAULT_SDF_MAX_STEPS;
  if (!Number.isSafeInteger(rawMaxSteps) || rawMaxSteps < 1 || rawMaxSteps > DEFAULT_SDF_MAX_STEPS) {
    throw new VeridValidatorError(
      'INVALID_SDF_TRACE_PARAMS',
      `maxSteps must be an integer in 1..${DEFAULT_SDF_MAX_STEPS} (got ${String(rawMaxSteps)}).`,
    );
  }
  const maxSteps = rawMaxSteps;

  if (scene === null || typeof scene !== 'object' || !Array.isArray(scene.obstacles)) {
    throw new VeridValidatorError('INVALID_SDF_OBSTACLE', 'scene.obstacles must be an array.');
  }
  for (const obs of scene.obstacles) {
    validateSdfObstacle(obs);
  }

  if (scene.obstacles.length === 0) {
    return Object.freeze({
      safe: true,
      status: 'confirmed_clear',
      minObservedClearanceM: Number.POSITIVE_INFINITY,
      requiredClearanceM: minClearanceM,
      stepsUsed: 1,
      maxSteps,
      nearestObstacleId: null,
      nearestObstacleLabel: null,
    });
  }

  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dz = end.z - start.z;
  const totalLength = Math.hypot(dx, dy, dz);

  if (totalLength <= 1e-12) {
    const evalStart = evaluateSceneSdf(scene, start);
    const safe = evalStart.signedDistanceM >= minClearanceM;
    return Object.freeze({
      safe,
      status: safe ? 'confirmed_clear' : 'clearance_violation',
      minObservedClearanceM: evalStart.signedDistanceM,
      requiredClearanceM: minClearanceM,
      stepsUsed: 1,
      maxSteps,
      nearestObstacleId: evalStart.nearestObstacleId,
      nearestObstacleLabel: evalStart.nearestObstacleLabel,
    });
  }

  const ux = dx / totalLength;
  const uy = dy / totalLength;
  const uz = dz / totalLength;

  let t = 0;
  let minObserved = Number.POSITIVE_INFINITY;
  let nearestId: string | null = null;
  let nearestLabel: string | null = null;
  let stepsUsed = 0;

  while (stepsUsed < maxSteps) {
    stepsUsed += 1;
    const probe: SpatialPoint3D = {
      x: start.x + ux * t,
      y: start.y + uy * t,
      z: start.z + uz * t,
    };
    const current = evaluateSceneSdf(scene, probe);
    if (current.signedDistanceM < minObserved) {
      minObserved = current.signedDistanceM;
      nearestId = current.nearestObstacleId;
      nearestLabel = current.nearestObstacleLabel;
    }

    if (current.signedDistanceM < minClearanceM) {
      return Object.freeze({
        safe: false,
        status: 'clearance_violation',
        minObservedClearanceM: minObserved,
        requiredClearanceM: minClearanceM,
        stepsUsed,
        maxSteps,
        nearestObstacleId: nearestId,
        nearestObstacleLabel: nearestLabel,
      });
    }

    // 1-Lipschitz verified excess step: guarantees sdf(q) >= minClearanceM across [t, t + excessStep]
    const excessStep = current.signedDistanceM - minClearanceM;
    if (t + excessStep >= totalLength) {
      const evalEnd = evaluateSceneSdf(scene, end);
      if (evalEnd.signedDistanceM < minObserved) {
        minObserved = evalEnd.signedDistanceM;
        nearestId = evalEnd.nearestObstacleId;
        nearestLabel = evalEnd.nearestObstacleLabel;
      }
      if (evalEnd.signedDistanceM < minClearanceM) {
        return Object.freeze({
          safe: false,
          status: 'clearance_violation',
          minObservedClearanceM: minObserved,
          requiredClearanceM: minClearanceM,
          stepsUsed,
          maxSteps,
          nearestObstacleId: nearestId,
          nearestObstacleLabel: nearestLabel,
        });
      }
      return Object.freeze({
        safe: true,
        status: 'confirmed_clear',
        minObservedClearanceM: minObserved,
        requiredClearanceM: minClearanceM,
        stepsUsed,
        maxSteps,
        nearestObstacleId: nearestId,
        nearestObstacleLabel: nearestLabel,
      });
    }

    // Grazing tangent trajectory with zero excess clearance cannot advance safely
    if (excessStep <= 1e-9) {
      return Object.freeze({
        safe: false,
        status: 'grazing_unconfirmed_max_steps',
        minObservedClearanceM: minObserved,
        requiredClearanceM: minClearanceM,
        stepsUsed,
        maxSteps,
        nearestObstacleId: nearestId,
        nearestObstacleLabel: nearestLabel,
      });
    }

    t += excessStep;
  }

  // Reached maxSteps = 256 without covering totalLength -> fail-closed conservative rejection
  return Object.freeze({
    safe: false,
    status: 'grazing_unconfirmed_max_steps',
    minObservedClearanceM: minObserved,
    requiredClearanceM: minClearanceM,
    stepsUsed,
    maxSteps,
    nearestObstacleId: nearestId,
    nearestObstacleLabel: nearestLabel,
  });
}

export interface BuildTwinSdfSceneOptions {
  readonly excludeElementIds?: readonly string[];
  readonly includeGeologicalStrata?: boolean;
  readonly waterTablePlaneZ?: number;
}

const DEFAULT_SOLID_OBSTACLE_FAMILIES: ReadonlySet<TwinElementFamily> = new Set<TwinElementFamily>([
  'engineered_structure',
  'water_body',
  'emission_source',
  'monitoring_well',
  'iot_sensor',
  'sensitive_receptor',
]);

function isCylindricalTwinElement(el: TwinElement): boolean {
  if (el.family === 'monitoring_well' || el.family === 'emission_source') {
    return true;
  }
  const assetFamily = typeof el.attributes['assetFamily'] === 'string' ? el.attributes['assetFamily'] : '';
  const assemblyKind = typeof el.attributes['assemblyKind'] === 'string' ? el.attributes['assemblyKind'] : '';
  return (
    assetFamily === 'tank' ||
    assemblyKind === 'cylindrical_tank_uasb' ||
    assemblyKind === 'circular_clarifier'
  );
}

export function twinElementToSdfObstacle(el: TwinElement): SdfObstaclePrimitive {
  assertFinitePoint3D(el.position, `TwinElement(${el.id}).position`);
  const safeW = Number.isFinite(el.dimensions.width) && el.dimensions.width > 0 ? el.dimensions.width : 1;
  const safeD = Number.isFinite(el.dimensions.depth) && el.dimensions.depth > 0 ? el.dimensions.depth : 1;
  const safeH = Number.isFinite(el.dimensions.height) && el.dimensions.height > 0 ? el.dimensions.height : 1;

  // Support buried pipelines and directional boreholes via Capsule3D attributes
  const endX = el.attributes['endX'];
  const endY = el.attributes['endY'];
  const endZ = el.attributes['endZ'];
  if (
    typeof endX === 'number' &&
    Number.isFinite(endX) &&
    typeof endY === 'number' &&
    Number.isFinite(endY) &&
    typeof endZ === 'number' &&
    Number.isFinite(endZ)
  ) {
    const rawPipeRadius = el.attributes['pipeRadiusM'];
    const radius =
      typeof rawPipeRadius === 'number' && Number.isFinite(rawPipeRadius) && rawPipeRadius >= 0
        ? rawPipeRadius
        : Math.min(safeW, safeD) * 0.5;
    return Object.freeze({
      kind: 'Capsule3D',
      id: el.id,
      label: el.label,
      start: Object.freeze({ x: el.position.x, y: el.position.y, z: el.position.z }),
      end: Object.freeze({ x: endX, y: endY, z: endZ }),
      radius,
    });
  }

  if (el.family === 'monitoring_well') {
    // Physical sanitary protection pad / borehole casing cylinder from ground z = 0 down to bottom
    const bottomZ = Math.min(el.position.z, -safeH);
    const topZ = Math.max(0.5, el.position.z > 0 ? el.position.z + safeH * 0.5 : 0.5);
    const centerZ = (topZ + bottomZ) * 0.5;
    const halfHeight = Math.abs(topZ - bottomZ) * 0.5;
    const padRadius = Math.min(0.5, Math.min(safeW, safeD) * 0.5);
    return Object.freeze({
      kind: 'VerticalCylinder',
      id: el.id,
      label: el.label,
      center: Object.freeze({ x: el.position.x, y: el.position.y, z: centerZ }),
      radius: padRadius,
      halfHeight,
    });
  }

  if (isCylindricalTwinElement(el)) {
    const centerZ = el.position.z === 0 ? safeH * 0.5 : el.position.z;
    return Object.freeze({
      kind: 'VerticalCylinder',
      id: el.id,
      label: el.label,
      center: Object.freeze({ x: el.position.x, y: el.position.y, z: centerZ }),
      radius: Math.min(safeW, safeD) * 0.5,
      halfHeight: safeH * 0.5,
    });
  }

  const centerZ = el.position.z === 0 && el.family !== 'soil_stratum' ? safeH * 0.5 : el.position.z;
  return Object.freeze({
    kind: 'AxisBox',
    id: el.id,
    label: el.label,
    center: Object.freeze({ x: el.position.x, y: el.position.y, z: centerZ }),
    halfExtents: Object.freeze({ x: safeW * 0.5, y: safeD * 0.5, z: safeH * 0.5 }),
  });
}

export function buildSdfSceneFromTwinSnapshot(
  snapshot: TwinProjectSnapshot,
  options?: BuildTwinSdfSceneOptions,
): SdfObstacleScene {
  if (snapshot === null || typeof snapshot !== 'object' || !Array.isArray(snapshot.elements)) {
    throw new VeridValidatorError('INVALID_SDF_OBSTACLE', 'Invalid TwinProjectSnapshot.');
  }
  const excluded = new Set(options?.excludeElementIds ?? []);
  const includeStrata = options?.includeGeologicalStrata === true;
  const obstacles: SdfObstaclePrimitive[] = [];

  for (const el of snapshot.elements) {
    if (excluded.has(el.id)) continue;
    const isSolidObstacle =
      DEFAULT_SOLID_OBSTACLE_FAMILIES.has(el.family) ||
      (includeStrata && el.family === 'soil_stratum') ||
      typeof el.attributes['endX'] === 'number';
    if (!isSolidObstacle) continue;
    obstacles.push(twinElementToSdfObstacle(el));
  }

  if (options?.waterTablePlaneZ !== undefined) {
    if (!Number.isFinite(options.waterTablePlaneZ)) {
      throw new VeridValidatorError('INVALID_SDF_OBSTACLE', 'waterTablePlaneZ must be finite.');
    }
    obstacles.push(
      Object.freeze({
        kind: 'HorizontalPlane',
        id: 'plane-water-table',
        label: 'Nível de Água Subterrânea',
        elevationZ: options.waterTablePlaneZ,
        halfThickness: 0.05,
      }),
    );
  }

  return Object.freeze({
    obstacles: Object.freeze(obstacles),
  });
}

export type TwinPreflightRejectionReason =
  | 'approved'
  | 'invalid_coordinates_or_mass'
  | 'collision_or_insufficient_clearance';

export interface TwinElementPreflightResult {
  readonly allowed: boolean;
  readonly reasonCode: TwinPreflightRejectionReason;
  readonly measuredClearanceM: number;
  readonly requiredClearanceM: number;
  readonly nearestObstacleId: string | null;
  readonly nearestObstacleLabel: string | null;
  readonly humanExplanationPtBr: string;
}

export function validateTwinElementPlacementPreflight(
  snapshot: TwinProjectSnapshot,
  candidateElement: TwinElement,
  options?: { readonly minClearanceM?: number },
): TwinElementPreflightResult {
  const minClearanceM = options?.minClearanceM ?? DEFAULT_MIN_CLEARANCE_M;

  try {
    assertFinitePoint3D(candidateElement.position, 'candidateElement.position');
    if (
      !Number.isFinite(candidateElement.dimensions.width) ||
      candidateElement.dimensions.width <= 0 ||
      !Number.isFinite(candidateElement.dimensions.depth) ||
      candidateElement.dimensions.depth <= 0 ||
      !Number.isFinite(candidateElement.dimensions.height) ||
      candidateElement.dimensions.height <= 0 ||
      !Number.isFinite(minClearanceM) ||
      minClearanceM < 0
    ) {
      throw new VeridValidatorError(
        'INVALID_SDF_OBSTACLE',
        'Candidate dimensions and minClearanceM must be positive finite numbers.',
      );
    }

    // Optional VERID compartment dry-run validation if fluid/solute attributes are provided
    const rawCap = candidateElement.attributes['capacityLiters'];
    const rawVol = candidateElement.attributes['initialVolumeLiters'];
    const rawMassFg = candidateElement.attributes['soluteMassFg'];
    if (rawCap !== undefined || rawVol !== undefined || rawMassFg !== undefined) {
      const cap = typeof rawCap === 'number' ? Math.round(rawCap) : 1_000_000;
      const vol = typeof rawVol === 'number' ? Math.round(rawVol) : 0;
      const mass = typeof rawMassFg === 'number' ? Math.round(rawMassFg) : 0;
      veridDryRunProtocol({
        srcVolumeUnits: vol,
        srcCapacityUnits: cap,
        srcSoluteMassFg: mass,
        dstVolumeUnits: 0,
        dstCapacityUnits: cap > 0 ? cap : 0,
        dstSoluteMassFg: 0,
        requestedTransferVolumeUnits: 0,
      });
    }
  } catch {
    return Object.freeze({
      allowed: false,
      reasonCode: 'invalid_coordinates_or_mass',
      measuredClearanceM: Number.NaN,
      requiredClearanceM: minClearanceM,
      nearestObstacleId: null,
      nearestObstacleLabel: null,
      humanExplanationPtBr: `Inserção bloqueada por segurança física: os valores de coordenadas, dimensões, volume ou massa informados para "${candidateElement.label}" são inválidos ou negativos. Nenhum dado do modelo foi alterado.`,
    });
  }

  // Conceptual envelopes (soil strata & contaminant plumes) are non-destructive domains, not rigid works
  if (
    candidateElement.family === 'soil_stratum' ||
    candidateElement.family === 'contaminant_plume'
  ) {
    return Object.freeze({
      allowed: true,
      reasonCode: 'approved',
      measuredClearanceM: Number.POSITIVE_INFINITY,
      requiredClearanceM: minClearanceM,
      nearestObstacleId: null,
      nearestObstacleLabel: null,
      humanExplanationPtBr: `Camada ou volume conceitual "${candidateElement.label}" validado sem interferência física.`,
    });
  }

  const scene = buildSdfSceneFromTwinSnapshot(snapshot, {
    excludeElementIds: [candidateElement.id],
  });

  if (scene.obstacles.length === 0) {
    return Object.freeze({
      allowed: true,
      reasonCode: 'approved',
      measuredClearanceM: Number.POSITIVE_INFINITY,
      requiredClearanceM: minClearanceM,
      nearestObstacleId: null,
      nearestObstacleLabel: null,
      humanExplanationPtBr: `Posição de "${candidateElement.label}" aprovada com folga livre.`,
    });
  }

  let segStart: SpatialPoint3D;
  let segEnd: SpatialPoint3D;
  let candidateOwnRadiusM = 0;

  const endX = candidateElement.attributes['endX'];
  const endY = candidateElement.attributes['endY'];
  const endZ = candidateElement.attributes['endZ'];

  if (
    typeof endX === 'number' &&
    Number.isFinite(endX) &&
    typeof endY === 'number' &&
    Number.isFinite(endY) &&
    typeof endZ === 'number' &&
    Number.isFinite(endZ)
  ) {
    segStart = candidateElement.position;
    segEnd = { x: endX, y: endY, z: endZ };
    const rawR = candidateElement.attributes['pipeRadiusM'];
    candidateOwnRadiusM =
      typeof rawR === 'number' && Number.isFinite(rawR) && rawR >= 0
        ? rawR
        : Math.min(candidateElement.dimensions.width, candidateElement.dimensions.depth) * 0.5;
  } else if (candidateElement.family === 'monitoring_well') {
    const bottomZ = Math.min(candidateElement.position.z, -candidateElement.dimensions.height);
    segStart = { x: candidateElement.position.x, y: candidateElement.position.y, z: 0.25 };
    segEnd = { x: candidateElement.position.x, y: candidateElement.position.y, z: bottomZ };
    candidateOwnRadiusM = 0.15; // Borehole drilling radius
  } else {
    const h = candidateElement.dimensions.height;
    const zLow = candidateElement.position.z === 0 ? 0 : candidateElement.position.z - h * 0.5;
    const zHigh = candidateElement.position.z === 0 ? h : candidateElement.position.z + h * 0.5;
    segStart = { x: candidateElement.position.x, y: candidateElement.position.y, z: zLow };
    segEnd = { x: candidateElement.position.x, y: candidateElement.position.y, z: zHigh };
    candidateOwnRadiusM =
      Math.min(candidateElement.dimensions.width, candidateElement.dimensions.depth) * 0.5;
  }

  const effectiveRequiredFromCenterline = minClearanceM + candidateOwnRadiusM;
  const trace = traceSegmentClearanceSdf(scene, segStart, segEnd, {
    minClearanceM: effectiveRequiredFromCenterline,
    maxSteps: DEFAULT_SDF_MAX_STEPS,
  });

  const netSurfaceClearanceM =
    Math.round((trace.minObservedClearanceM - candidateOwnRadiusM) * 100) / 100;

  if (!trace.safe) {
    const obstacleName = trace.nearestObstacleLabel ?? 'estrutura existente';
    const measuredLabel =
      netSurfaceClearanceM <= 0
        ? `sobreposição direta (${netSurfaceClearanceM.toFixed(2)} m)`
        : `${netSurfaceClearanceM.toFixed(2)} m`;
    return Object.freeze({
      allowed: false,
      reasonCode: 'collision_or_insufficient_clearance',
      measuredClearanceM: netSurfaceClearanceM,
      requiredClearanceM: minClearanceM,
      nearestObstacleId: trace.nearestObstacleId,
      nearestObstacleLabel: trace.nearestObstacleLabel,
      humanExplanationPtBr: `Inserção bloqueada por segurança de campo: "${candidateElement.label}" em X=${candidateElement.position.x} m, Y=${candidateElement.position.y} m ficaria muito próximo ou sobreposto a "${obstacleName}" (folga livre medida: ${measuredLabel}; distância mínima segura exigida: ${minClearanceM.toFixed(2)} m). Escolha uma posição mais afastada de tanques, estruturas, poços e corpos d'água existentes; o modelo permaneceu intacto.`,
    });
  }

  return Object.freeze({
    allowed: true,
    reasonCode: 'approved',
    measuredClearanceM: netSurfaceClearanceM,
    requiredClearanceM: minClearanceM,
    nearestObstacleId: trace.nearestObstacleId,
    nearestObstacleLabel: trace.nearestObstacleLabel,
    humanExplanationPtBr: `Posição de "${candidateElement.label}" validada com folga livre de ${netSurfaceClearanceM.toFixed(2)} m (mínimo exigido: ${minClearanceM.toFixed(2)} m).`,
  });
}

// ---------------------------------------------------------------------------
// 4. Fused-Witness Divergence Scores + Deterministic xorshift32 Permutation
// ---------------------------------------------------------------------------

export interface FusedWitnessInput {
  readonly twinReference: readonly (readonly number[])[];
  readonly fieldTelemetry: readonly (readonly number[])[];
  readonly queryPoints: readonly (readonly number[])[];
  readonly bandwidths: readonly number[];
  readonly logsumexpTemp: number;
  readonly queryLabels?: readonly string[];
  readonly seed?: number;
  readonly numPermutations?: number;
}

export interface FusedWitnessResult {
  readonly scores: readonly number[];
  readonly maxDivergenceScore: number;
  readonly maxDivergenceIndex: number;
  readonly mostDivergentPointLabel: string;
  readonly calibratedPValue: number;
  readonly validBandwidths: readonly number[];
  readonly numPermutations: number;
  readonly significantDivergence: boolean;
  readonly humanSummaryPtBr: string;
}

function validateMatrixRowsFinite(
  rows: readonly (readonly number[])[],
  expectedDim: number,
  name: string,
): void {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new VeridValidatorError(
      'EMPTY_WITNESS_DATASET',
      `${name} must be a non-empty array of numeric vectors.`,
    );
  }
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (!Array.isArray(row) || row.length !== expectedDim) {
      throw new VeridValidatorError(
        'DIMENSION_MISMATCH',
        `${name}[${i}] has dimension ${Array.isArray(row) ? row.length : -1}, expected ${expectedDim}.`,
      );
    }
    for (let c = 0; c < expectedDim; c += 1) {
      const val = row[c];
      if (typeof val !== 'number' || !Number.isFinite(val)) {
        throw new VeridValidatorError(
          'NON_FINITE_COORDINATE',
          `${name}[${i}][${c}] must be a finite number.`,
        );
      }
    }
  }
}

function nextXorshift32(state: number): number {
  let x = state >>> 0;
  if (x === 0) x = 0x9e3779b9;
  x = (x ^ (x << 13)) >>> 0;
  x = (x ^ (x >>> 17)) >>> 0;
  x = (x ^ (x << 5)) >>> 0;
  return x >>> 0;
}

function fusedSmoothMaxFromKernelTensor(
  kernelTensor: readonly (readonly Float64Array[])[],
  groupIndices: Int32Array,
  nRef: number,
  nTotal: number,
  temp: number,
): { readonly scores: number[]; readonly maxScore: number; readonly maxIndex: number } {
  const numBw = kernelTensor.length;
  const numQueries = kernelTensor[0]!.length;
  const nTel = nTotal - nRef;
  const invRef = 1 / nRef;
  const invTel = 1 / nTel;
  const scores = new Array<number>(numQueries).fill(0);
  const scaledScratch = new Float64Array(numBw);

  let maxScore = -1;
  let maxIndex = 0;

  for (let q = 0; q < numQueries; q += 1) {
    let maxScaled = Number.NEGATIVE_INFINITY;
    for (let m = 0; m < numBw; m += 1) {
      const kRow = kernelTensor[m]![q]!;
      let sumRef = 0;
      for (let i = 0; i < nRef; i += 1) {
        sumRef += kRow[groupIndices[i]!]!;
      }
      let sumTel = 0;
      for (let i = nRef; i < nTotal; i += 1) {
        sumTel += kRow[groupIndices[i]!]!;
      }
      const discrepancy = Math.abs(sumRef * invRef - sumTel * invTel);
      const scaled = discrepancy / temp;
      scaledScratch[m] = scaled;
      if (scaled > maxScaled) maxScaled = scaled;
    }

    let expSum = 0;
    for (let m = 0; m < numBw; m += 1) {
      expSum += Math.exp(scaledScratch[m]! - maxScaled);
    }
    // Mean-normalized LogSumExp: exact 0 when all discrepancies are 0, bounded in [mean(w), max(w)]
    const rawFused = temp * (maxScaled + Math.log(expSum / numBw));
    const safeFused = rawFused > 0 ? rawFused : 0;
    scores[q] = safeFused;
    if (safeFused > maxScore) {
      maxScore = safeFused;
      maxIndex = q;
    }
  }

  return { scores, maxScore, maxIndex };
}

export function computeFusedWitnessScores(input: FusedWitnessInput): FusedWitnessResult {
  if (input === null || typeof input !== 'object') {
    throw new VeridValidatorError('EMPTY_WITNESS_DATASET', 'FusedWitnessInput must be an object.');
  }
  if (!Array.isArray(input.twinReference) || input.twinReference.length === 0) {
    throw new VeridValidatorError('EMPTY_WITNESS_DATASET', 'twinReference must be non-empty.');
  }
  const firstRef = input.twinReference[0];
  if (!Array.isArray(firstRef) || firstRef.length === 0) {
    throw new VeridValidatorError(
      'DIMENSION_MISMATCH',
      'twinReference[0] must be a non-empty vector (dimension >= 1).',
    );
  }
  const dim = firstRef.length;

  validateMatrixRowsFinite(input.twinReference, dim, 'twinReference');
  validateMatrixRowsFinite(input.fieldTelemetry, dim, 'fieldTelemetry');
  validateMatrixRowsFinite(input.queryPoints, dim, 'queryPoints');

  if (
    typeof input.logsumexpTemp !== 'number' ||
    !Number.isFinite(input.logsumexpTemp) ||
    input.logsumexpTemp <= 0
  ) {
    throw new VeridValidatorError(
      'INVALID_LOGSUMEXP_TEMP',
      `logsumexpTemp must be a strictly positive finite number (got ${String(input.logsumexpTemp)}).`,
    );
  }

  if (!Array.isArray(input.bandwidths)) {
    throw new VeridValidatorError('NO_VALID_BANDWIDTHS', 'bandwidths must be an array.');
  }
  const validBandwidths = input.bandwidths.filter(
    (bw) => typeof bw === 'number' && Number.isFinite(bw) && bw > 1e-12,
  );
  if (validBandwidths.length === 0) {
    throw new VeridValidatorError(
      'NO_VALID_BANDWIDTHS',
      'At least one finite bandwidth > 1e-12 is required after filtering invalid values.',
    );
  }

  if (
    input.queryLabels !== undefined &&
    input.queryLabels.length > 0 &&
    input.queryLabels.length !== input.queryPoints.length
  ) {
    throw new VeridValidatorError(
      'DIMENSION_MISMATCH',
      'queryLabels length must match queryPoints length when provided.',
    );
  }

  const numPermutations = input.numPermutations ?? DEFAULT_FUSED_PERMUTATIONS;
  if (!Number.isSafeInteger(numPermutations) || numPermutations < 1 || numPermutations > 4096) {
    throw new VeridValidatorError(
      'INVALID_ITERATION_COUNT',
      'numPermutations must be an integer between 1 and 4096.',
    );
  }

  const nRef = input.twinReference.length;
  const nTel = input.fieldTelemetry.length;
  const nTotal = nRef + nTel;
  const pooled: readonly (readonly number[])[] = [...input.twinReference, ...input.fieldTelemetry];
  const numQueries = input.queryPoints.length;

  // Precompute Gaussian RBF kernel tensor K[m][q][i] once for fast B=128 permutation calibration
  const kernelTensor: Float64Array[][] = validBandwidths.map((sigma) => {
    const invTwoSigmaSq = 1 / (2 * sigma * sigma);
    const perQuery: Float64Array[] = [];
    for (let q = 0; q < numQueries; q += 1) {
      const qVec = input.queryPoints[q]!;
      const row = new Float64Array(nTotal);
      for (let i = 0; i < nTotal; i += 1) {
        const pVec = pooled[i]!;
        let distSq = 0;
        for (let c = 0; c < dim; c += 1) {
          const diff = qVec[c]! - pVec[c]!;
          distSq += diff * diff;
        }
        row[i] = Math.exp(-distSq * invTwoSigmaSq);
      }
      perQuery.push(row);
    }
    return perQuery;
  });

  const identityOrder = new Int32Array(nTotal);
  for (let i = 0; i < nTotal; i += 1) {
    identityOrder[i] = i;
  }

  const observed = fusedSmoothMaxFromKernelTensor(
    kernelTensor,
    identityOrder,
    nRef,
    nTotal,
    input.logsumexpTemp,
  );

  // Deterministic xorshift32 Fisher-Yates permutation calibration
  let prngState = ((input.seed ?? DEFAULT_FUSED_PRNG_SEED) >>> 0) || DEFAULT_FUSED_PRNG_SEED;
  const permIndices = new Int32Array(identityOrder);
  let exceedCount = 0;

  for (let b = 0; b < numPermutations; b += 1) {
    for (let i = nTotal - 1; i > 0; i -= 1) {
      prngState = nextXorshift32(prngState);
      const j = prngState % (i + 1);
      const tmp = permIndices[i]!;
      permIndices[i] = permIndices[j]!;
      permIndices[j] = tmp;
    }
    const permEval = fusedSmoothMaxFromKernelTensor(
      kernelTensor,
      permIndices,
      nRef,
      nTotal,
      input.logsumexpTemp,
    );
    if (permEval.maxScore + 1e-12 >= observed.maxScore) {
      exceedCount += 1;
    }
  }

  const calibratedPValue = Math.round(((1 + exceedCount) / (1 + numPermutations)) * 1_000_000) / 1_000_000;
  const topLabel =
    input.queryLabels?.[observed.maxIndex]?.trim() || `Ponto #${observed.maxIndex + 1}`;
  const significantDivergence = calibratedPValue <= 0.05 && observed.maxScore >= 0.05;

  const humanSummaryPtBr = significantDivergence
    ? `Alerta de descolamento entre modelo e campo: o ponto "${topLabel}" apresentou a maior diferença frente às medições reais de campo (desvio relativo ${(observed.maxScore * 100).toFixed(1)}%, probabilidade de simples oscilação casual de ${(calibratedPValue * 100).toFixed(1)}%). Recomenda-se priorizar vistoria e recalibração local nesse ponto.`
    : `Modelo alinhado às medições de campo: nenhuma divergência atípica relevante foi detectada; a maior variação ocorreu em "${topLabel}" (desvio ${(observed.maxScore * 100).toFixed(1)}%, compatível com oscilação natural de ${(calibratedPValue * 100).toFixed(1)}%).`;

  return Object.freeze({
    scores: Object.freeze(observed.scores.map((s) => Math.round(s * 1_000_000) / 1_000_000)),
    maxDivergenceScore: Math.round(observed.maxScore * 1_000_000) / 1_000_000,
    maxDivergenceIndex: observed.maxIndex,
    mostDivergentPointLabel: topLabel,
    calibratedPValue,
    validBandwidths: Object.freeze([...validBandwidths]),
    numPermutations,
    significantDivergence,
    humanSummaryPtBr,
  });
}

// ---------------------------------------------------------------------------
// 5. Subadditive Prophet Dispatcher (Samuel-Cahn Threshold + Zone Synergy)
// ---------------------------------------------------------------------------

export interface ProphetDispatcherConfig {
  readonly totalBudgetCents: number;
  readonly maxExpectedNetSurplusCents: number;
}

export interface ProphetCandidateTask {
  readonly taskId: string;
  readonly zoneId: string;
  readonly grossValueCents: number;
  readonly standaloneExecutionCostCents: number;
  readonly baseMobilizationCostCents: number;
  readonly synergyDiscountBps: number;
}

export interface ProphetTaskDecision {
  readonly taskId: string;
  readonly zoneId: string;
  readonly accepted: boolean;
  readonly zoneAlreadyMobilized: boolean;
  readonly mobilizationDiscountCents: number;
  readonly effectiveCostCents: number;
  readonly netSurplusCents: number;
  readonly thresholdTauCents: number;
  readonly remainingBudgetAfterCents: number;
  readonly reasonCode: 'accepted' | 'insufficient_budget' | 'below_samuel_cahn_threshold';
}

export class SubadditiveProphetDispatcher {
  readonly totalBudgetCents: number;
  readonly maxExpectedNetSurplusCents: number;
  private spentCentsInternal = 0;
  private readonly mobilizedZones = new Set<string>();
  private readonly history: ProphetTaskDecision[] = [];

  constructor(config: ProphetDispatcherConfig) {
    if (
      config === null ||
      typeof config !== 'object' ||
      !Number.isSafeInteger(config.totalBudgetCents) ||
      config.totalBudgetCents < 0 ||
      !Number.isSafeInteger(config.maxExpectedNetSurplusCents) ||
      config.maxExpectedNetSurplusCents < 0
    ) {
      throw new VeridValidatorError(
        'INVALID_PROPHET_CONFIG',
        'totalBudgetCents and maxExpectedNetSurplusCents must be non-negative safe integers.',
      );
    }
    this.totalBudgetCents = config.totalBudgetCents;
    this.maxExpectedNetSurplusCents = config.maxExpectedNetSurplusCents;
  }

  get spentCents(): number {
    return this.spentCentsInternal;
  }

  get remainingBudgetCents(): number {
    return this.totalBudgetCents - this.spentCentsInternal;
  }

  get activeZones(): readonly string[] {
    return Object.freeze([...this.mobilizedZones].sort());
  }

  get decisions(): readonly ProphetTaskDecision[] {
    return Object.freeze([...this.history]);
  }

  /**
   * Real Samuel-Cahn competitive stopping threshold:
   *  - At initial full budget (remainingFraction = 1.0): tau = round(0.5 * maxExpectedNetSurplusCents).
   *  - As budget is spent (remainingFraction -> 0): scales smoothly via (2 - remainingFraction)
   *    using exact integer BigInt arithmetic (zero floating-point drift).
   */
  computeCurrentThresholdTauCents(): number {
    const mBig = BigInt(this.maxExpectedNetSurplusCents);
    if (this.totalBudgetCents === 0) {
      return Number((mBig + 1n) / 2n);
    }
    const bTotal = BigInt(this.totalBudgetCents);
    const spent = BigInt(this.spentCentsInternal);
    // round(0.5 * M * (2 - B_rem / B_total)) = round((M * (B_total + spent)) / (2 * B_total))
    const denom = 2n * bTotal;
    const numer = mBig * (bTotal + spent) + bTotal; // + denom/2 (= bTotal) for exact half-up rounding
    return Number(numer / denom);
  }

  evaluateAndDispatch(task: ProphetCandidateTask): ProphetTaskDecision {
    if (
      task === null ||
      typeof task !== 'object' ||
      typeof task.taskId !== 'string' ||
      task.taskId.trim().length === 0 ||
      typeof task.zoneId !== 'string' ||
      task.zoneId.trim().length === 0 ||
      !Number.isSafeInteger(task.grossValueCents) ||
      task.grossValueCents < 0 ||
      !Number.isSafeInteger(task.standaloneExecutionCostCents) ||
      task.standaloneExecutionCostCents < 0 ||
      !Number.isSafeInteger(task.baseMobilizationCostCents) ||
      task.baseMobilizationCostCents < 0 ||
      !Number.isSafeInteger(task.synergyDiscountBps) ||
      task.synergyDiscountBps < 0 ||
      task.synergyDiscountBps > 10_000
    ) {
      throw new VeridValidatorError(
        'INVALID_PROPHET_TASK',
        'ProphetCandidateTask fields must be valid non-negative integer cents and bps in 0..10000.',
      );
    }

    const cleanZone = task.zoneId.trim();
    const zoneAlreadyMobilized = this.mobilizedZones.has(cleanZone);
    const mobilizationDiscountCents = zoneAlreadyMobilized
      ? Number((BigInt(task.baseMobilizationCostCents) * BigInt(task.synergyDiscountBps)) / 10_000n)
      : 0;
    const effectiveMobCents = task.baseMobilizationCostCents - mobilizationDiscountCents;
    const effectiveCostCents = task.standaloneExecutionCostCents + effectiveMobCents;
    const netSurplusCents = task.grossValueCents - effectiveCostCents;
    const thresholdTauCents = this.computeCurrentThresholdTauCents();

    if (effectiveCostCents > this.remainingBudgetCents) {
      const rejectedBudget: ProphetTaskDecision = Object.freeze({
        taskId: task.taskId.trim(),
        zoneId: cleanZone,
        accepted: false,
        zoneAlreadyMobilized,
        mobilizationDiscountCents,
        effectiveCostCents,
        netSurplusCents,
        thresholdTauCents,
        remainingBudgetAfterCents: this.remainingBudgetCents,
        reasonCode: 'insufficient_budget',
      });
      this.history.push(rejectedBudget);
      return rejectedBudget;
    }

    if (netSurplusCents < thresholdTauCents || netSurplusCents < 0) {
      const rejectedTau: ProphetTaskDecision = Object.freeze({
        taskId: task.taskId.trim(),
        zoneId: cleanZone,
        accepted: false,
        zoneAlreadyMobilized,
        mobilizationDiscountCents,
        effectiveCostCents,
        netSurplusCents,
        thresholdTauCents,
        remainingBudgetAfterCents: this.remainingBudgetCents,
        reasonCode: 'below_samuel_cahn_threshold',
      });
      this.history.push(rejectedTau);
      return rejectedTau;
    }

    this.spentCentsInternal += effectiveCostCents;
    this.mobilizedZones.add(cleanZone);

    const acceptedDecision: ProphetTaskDecision = Object.freeze({
      taskId: task.taskId.trim(),
      zoneId: cleanZone,
      accepted: true,
      zoneAlreadyMobilized,
      mobilizationDiscountCents,
      effectiveCostCents,
      netSurplusCents,
      thresholdTauCents,
      remainingBudgetAfterCents: this.remainingBudgetCents,
      reasonCode: 'accepted',
    });
    this.history.push(acceptedDecision);
    return acceptedDecision;
  }
}

export function runSubadditiveProphetBatch(
  config: ProphetDispatcherConfig,
  tasks: readonly ProphetCandidateTask[],
): {
  readonly decisions: readonly ProphetTaskDecision[];
  readonly totalSpentCents: number;
  readonly remainingBudgetCents: number;
  readonly totalNetSurplusCents: number;
  readonly totalSynergySavedCents: number;
  readonly mobilizedZones: readonly string[];
} {
  const dispatcher = new SubadditiveProphetDispatcher(config);
  let totalNetSurplusCents = 0;
  let totalSynergySavedCents = 0;

  for (const task of tasks) {
    const d = dispatcher.evaluateAndDispatch(task);
    if (d.accepted) {
      totalNetSurplusCents += d.netSurplusCents;
      totalSynergySavedCents += d.mobilizationDiscountCents;
    }
  }

  return Object.freeze({
    decisions: dispatcher.decisions,
    totalSpentCents: dispatcher.spentCents,
    remainingBudgetCents: dispatcher.remainingBudgetCents,
    totalNetSurplusCents,
    totalSynergySavedCents,
    mobilizedZones: dispatcher.activeZones,
  });
}

// ---------------------------------------------------------------------------
// 6. Minimax Fictitious Play Saddle-Point Solver with Exact Duality Gap
// ---------------------------------------------------------------------------

export interface FictitiousPlayMinimaxOptions {
  readonly iterations?: number;
}

export interface FictitiousPlayMinimaxResult {
  readonly actionWeights: readonly number[];
  readonly scenarioWeights: readonly number[];
  readonly upperBoundLoss: number;
  readonly lowerBoundLoss: number;
  readonly dualityGap: number;
  readonly iterations: number;
}

function evaluateSaddleBounds(
  lossMatrix: readonly (readonly number[])[],
  actionWeights: readonly number[],
  scenarioWeights: readonly number[],
): { readonly upperBoundLoss: number; readonly lowerBoundLoss: number; readonly dualityGap: number } {
  const m = lossMatrix.length;
  const k = lossMatrix[0]!.length;

  let upperBoundLoss = Number.NEGATIVE_INFINITY;
  for (let j = 0; j < k; j += 1) {
    let colExpected = 0;
    for (let i = 0; i < m; i += 1) {
      colExpected += actionWeights[i]! * lossMatrix[i]![j]!;
    }
    if (colExpected > upperBoundLoss) {
      upperBoundLoss = colExpected;
    }
  }

  let lowerBoundLoss = Number.POSITIVE_INFINITY;
  for (let i = 0; i < m; i += 1) {
    const row = lossMatrix[i]!;
    let rowExpected = 0;
    for (let j = 0; j < k; j += 1) {
      rowExpected += row[j]! * scenarioWeights[j]!;
    }
    if (rowExpected < lowerBoundLoss) {
      lowerBoundLoss = rowExpected;
    }
  }

  const rawGap = upperBoundLoss - lowerBoundLoss;
  const dualityGap = rawGap <= 0 ? 0 : rawGap;
  return { upperBoundLoss, lowerBoundLoss, dualityGap };
}

export function fictitiousPlayMinimax(
  lossMatrix: readonly (readonly number[])[],
  options?: FictitiousPlayMinimaxOptions,
): FictitiousPlayMinimaxResult {
  if (!Array.isArray(lossMatrix) || lossMatrix.length === 0) {
    throw new VeridValidatorError(
      'EMPTY_OR_JAGGED_LOSS_MATRIX',
      'lossMatrix must be a non-empty 2D matrix.',
    );
  }
  const m = lossMatrix.length;
  const firstRow = lossMatrix[0];
  if (!Array.isArray(firstRow) || firstRow.length === 0) {
    throw new VeridValidatorError(
      'EMPTY_OR_JAGGED_LOSS_MATRIX',
      'lossMatrix[0] must be a non-empty row.',
    );
  }
  const k = firstRow.length;

  for (let i = 0; i < m; i += 1) {
    const row = lossMatrix[i];
    if (!Array.isArray(row) || row.length !== k) {
      throw new VeridValidatorError(
        'EMPTY_OR_JAGGED_LOSS_MATRIX',
        `lossMatrix row ${i} has length ${Array.isArray(row) ? row.length : -1}, expected ${k}.`,
      );
    }
    for (let j = 0; j < k; j += 1) {
      const val = row[j];
      if (typeof val !== 'number' || !Number.isFinite(val)) {
        throw new VeridValidatorError(
          'NON_FINITE_LOSS_ENTRY',
          `lossMatrix[${i}][${j}] must be finite (got ${String(val)}).`,
        );
      }
    }
  }

  const iterations = options?.iterations ?? 500;
  if (!Number.isSafeInteger(iterations) || iterations < 1 || iterations > 100_000) {
    throw new VeridValidatorError(
      'INVALID_ITERATION_COUNT',
      'iterations must be an integer between 1 and 100000.',
    );
  }

  // Deterministic initialization: minimax pure row i0 and worst-case column j0 against i0
  let initAction = 0;
  let bestPureWorstLoss = Number.POSITIVE_INFINITY;
  for (let i = 0; i < m; i += 1) {
    const row = lossMatrix[i]!;
    let rowMax = Number.NEGATIVE_INFINITY;
    for (let j = 0; j < k; j += 1) {
      if (row[j]! > rowMax) rowMax = row[j]!;
    }
    if (rowMax < bestPureWorstLoss) {
      bestPureWorstLoss = rowMax;
      initAction = i;
    }
  }

  let initScenario = 0;
  let initWorstVal = Number.NEGATIVE_INFINITY;
  for (let j = 0; j < k; j += 1) {
    const v = lossMatrix[initAction]![j]!;
    if (v > initWorstVal) {
      initWorstVal = v;
      initScenario = j;
    }
  }

  const actionCounts = new Float64Array(m);
  const scenarioCounts = new Float64Array(k);
  const cumRowLoss = new Float64Array(m);
  const cumColLoss = new Float64Array(k);

  actionCounts[initAction] = 1;
  scenarioCounts[initScenario] = 1;
  for (let j = 0; j < k; j += 1) {
    cumColLoss[j] = lossMatrix[initAction]![j]!;
  }
  for (let i = 0; i < m; i += 1) {
    cumRowLoss[i] = lossMatrix[i]![initScenario]!;
  }

  let bestActionWeights = Array.from(actionCounts);
  let bestScenarioWeights = Array.from(scenarioCounts);
  let bestBounds = evaluateSaddleBounds(lossMatrix, bestActionWeights, bestScenarioWeights);

  const curActionWeights = new Array<number>(m).fill(0);
  const curScenarioWeights = new Array<number>(k).fill(0);

  for (let step = 2; step <= iterations; step += 1) {
    // Minimizer best-responds to empirical scenario history
    let nextAction = 0;
    let minCumLoss = cumRowLoss[0]!;
    for (let i = 1; i < m; i += 1) {
      if (cumRowLoss[i]! < minCumLoss) {
        minCumLoss = cumRowLoss[i]!;
        nextAction = i;
      }
    }
    actionCounts[nextAction] = (actionCounts[nextAction] ?? 0) + 1;
    const chosenRow = lossMatrix[nextAction]!;
    for (let j = 0; j < k; j += 1) {
      cumColLoss[j] = (cumColLoss[j] ?? 0) + chosenRow[j]!;
    }

    // Maximizer best-responds to updated empirical action history (alternating Brown-Robinson step)
    let nextScenario = 0;
    let maxCumLoss = cumColLoss[0]!;
    for (let j = 1; j < k; j += 1) {
      if (cumColLoss[j]! > maxCumLoss) {
        maxCumLoss = cumColLoss[j]!;
        nextScenario = j;
      }
    }
    scenarioCounts[nextScenario] = (scenarioCounts[nextScenario] ?? 0) + 1;
    for (let i = 0; i < m; i += 1) {
      cumRowLoss[i] = (cumRowLoss[i] ?? 0) + lossMatrix[i]![nextScenario]!;
    }

    const invStep = 1 / step;
    let maxColAvg = Number.NEGATIVE_INFINITY;
    for (let j = 0; j < k; j += 1) {
      const avg = cumColLoss[j]! * invStep;
      if (avg > maxColAvg) maxColAvg = avg;
    }
    let minRowAvg = Number.POSITIVE_INFINITY;
    for (let i = 0; i < m; i += 1) {
      const avg = cumRowLoss[i]! * invStep;
      if (avg < minRowAvg) minRowAvg = avg;
    }
    const approxGap = Math.max(0, maxColAvg - minRowAvg);

    if (approxGap + 1e-15 < bestBounds.dualityGap) {
      for (let i = 0; i < m; i += 1) {
        curActionWeights[i] = actionCounts[i]! * invStep;
      }
      for (let j = 0; j < k; j += 1) {
        curScenarioWeights[j] = scenarioCounts[j]! * invStep;
      }
      const exactCandidate = evaluateSaddleBounds(
        lossMatrix,
        curActionWeights,
        curScenarioWeights,
      );
      if (exactCandidate.dualityGap <= bestBounds.dualityGap) {
        bestActionWeights = [...curActionWeights];
        bestScenarioWeights = [...curScenarioWeights];
        bestBounds = exactCandidate;
      }
    }
  }

  return Object.freeze({
    actionWeights: Object.freeze(bestActionWeights),
    scenarioWeights: Object.freeze(bestScenarioWeights),
    upperBoundLoss: bestBounds.upperBoundLoss,
    lowerBoundLoss: bestBounds.lowerBoundLoss,
    dualityGap: bestBounds.dualityGap,
    iterations,
  });
}
