// AGPL-3.0-only — Clean-room AT-169 Enterprise P1+P2 Universal Pro Suite Engines (100% Web-standard, zero external deps).

import type {
  AnalyticalObservation,
  GhgActivityInput,
  LcaStageInput,
  SpatialPoint3D,
  TwinElement,
  TwinElementFamily,
  TwinProjectSnapshot,
  VerticalDomainId,
} from '../contracts/types.ts';

// ============================================================================
// Shared Pure-Web Cryptographic & Formatting Primitives (Zero node:*, Zero deps)
// ============================================================================

function computeFirstNPrimes(count: number): readonly number[] {
  const primes: number[] = [];
  let candidate = 2;
  while (primes.length < count) {
    let isPrime = true;
    for (let i = 0; i < primes.length; i += 1) {
      const p = primes[i] ?? 2;
      if (p * p > candidate) break;
      if (candidate % p === 0) {
        isPrime = false;
        break;
      }
    }
    if (isPrime) primes.push(candidate);
    candidate += 1;
  }
  return primes;
}

const FIRST_64_PRIMES = computeFirstNPrimes(64);
const SHA256_IV = Uint32Array.from(
  FIRST_64_PRIMES.slice(0, 8).map((p) => Math.floor((Math.sqrt(p) % 1) * 4294967296) >>> 0),
);
const SHA256_K = Uint32Array.from(
  FIRST_64_PRIMES.map((p) => Math.floor((Math.cbrt(p) % 1) * 4294967296) >>> 0),
);

function rotr32(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

export function sha256HexSync(inputUtf8: string): string {
  const bytes = new TextEncoder().encode(inputUtf8);
  const bitLenHi = Math.floor((bytes.length * 8) / 0x100000000);
  const bitLenLo = (bytes.length * 8) >>> 0;

  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, bitLenHi, false);
  view.setUint32(paddedLen - 4, bitLenLo, false);

  let h0 = SHA256_IV[0] ?? 0;
  let h1 = SHA256_IV[1] ?? 0;
  let h2 = SHA256_IV[2] ?? 0;
  let h3 = SHA256_IV[3] ?? 0;
  let h4 = SHA256_IV[4] ?? 0;
  let h5 = SHA256_IV[5] ?? 0;
  let h6 = SHA256_IV[6] ?? 0;
  let h7 = SHA256_IV[7] ?? 0;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const w15 = w[i - 15] ?? 0;
      const w2 = w[i - 2] ?? 0;
      const s0 = rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >>> 3);
      const s1 = rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >>> 10);
      w[i] = ((w[i - 16] ?? 0) + s0 + (w[i - 7] ?? 0) + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const s1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + s1 + ch + (SHA256_K[i] ?? 0) + (w[i] ?? 0)) >>> 0;
      const s0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
}

function canonicalizeValue(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'bigint') return JSON.stringify(value.toString());
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 'null';
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeValue(item)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const rec = value as Readonly<Record<string, unknown>>;
    const keys = Object.keys(rec)
      .filter((k) => rec[k] !== undefined)
      .sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalizeValue(rec[k])}`).join(',')}}`;
  }
  return 'null';
}

function isIso4217Code(code: string): boolean {
  return /^[A-Z]{3}$/.test(code);
}

export function formatBigIntCents(cents: bigint, currencyCode: string): string {
  const normalizedCode = isIso4217Code(currencyCode) ? currencyCode : 'USD';
  const isNegative = cents < 0n;
  const absVal = isNegative ? -cents : cents;
  const whole = absVal / 100n;
  const frac = absVal % 100n;
  const wholeStr = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const fracStr = frac.toString().padStart(2, '0');
  return `${isNegative ? '-' : ''}${normalizedCode} ${wholeStr}.${fracStr}`;
}

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function encodeUtf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const hasB1 = i + 1 < bytes.length;
    const hasB2 = i + 2 < bytes.length;
    const b1 = hasB1 ? (bytes[i + 1] ?? 0) : 0;
    const b2 = hasB2 ? (bytes[i + 2] ?? 0) : 0;

    const triplet = (b0 << 16) | (b1 << 8) | b2;
    out += BASE64_ALPHABET[(triplet >>> 18) & 0x3f] ?? '';
    out += BASE64_ALPHABET[(triplet >>> 12) & 0x3f] ?? '';
    out += hasB1 ? (BASE64_ALPHABET[(triplet >>> 6) & 0x3f] ?? '') : '=';
    out += hasB2 ? (BASE64_ALPHABET[triplet & 0x3f] ?? '') : '=';
  }
  return out;
}

function decodeBase64ToUtf8(base64: string): string | null {
  if (base64.length === 0 || base64.length % 4 !== 0) return null;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return null;

  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  const byteLen = (base64.length / 4) * 3 - padding;
  const bytes = new Uint8Array(byteLen);

  let byteIdx = 0;
  for (let i = 0; i < base64.length; i += 4) {
    const c0 = BASE64_ALPHABET.indexOf(base64[i] ?? '');
    const c1 = BASE64_ALPHABET.indexOf(base64[i + 1] ?? '');
    const ch2 = base64[i + 2] ?? '=';
    const ch3 = base64[i + 3] ?? '=';
    const c2 = ch2 === '=' ? 0 : BASE64_ALPHABET.indexOf(ch2);
    const c3 = ch3 === '=' ? 0 : BASE64_ALPHABET.indexOf(ch3);
    if (c0 < 0 || c1 < 0 || (ch2 !== '=' && c2 < 0) || (ch3 !== '=' && c3 < 0)) {
      return null;
    }

    const triplet = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    if (byteIdx < byteLen) {
      bytes[byteIdx] = (triplet >>> 16) & 0xff;
      byteIdx += 1;
    }
    if (byteIdx < byteLen) {
      bytes[byteIdx] = (triplet >>> 8) & 0xff;
      byteIdx += 1;
    }
    if (byteIdx < byteLen) {
      bytes[byteIdx] = triplet & 0xff;
      byteIdx += 1;
    }
  }

  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

// ============================================================================
// ENGINE 1 — Voxel Provenance Tagging, Air-Block Clipping & LOO-CV Quality
// ============================================================================

export const VOXEL_PROVENANCE_CODE = {
  MEASURED: 0,
  INTERPOLATED_HIGH: 1,
  INTERPOLATED_LOW: 2,
  EXTRAPOLATED: 3,
  NO_DATA: 4,
  ABOVE_TERRAIN_AIR_BLOCK: 5,
  BELOW_BASE: 6,
} as const;

export type VoxelProvenanceCode =
  (typeof VOXEL_PROVENANCE_CODE)[keyof typeof VOXEL_PROVENANCE_CODE];

export interface VoxelSamplePoint3D {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly value: number;
}

export interface PolygonVertex2D {
  readonly x: number;
  readonly y: number;
}

export interface VoxelProvenanceGridInput {
  readonly origin: SpatialPoint3D;
  readonly counts: { readonly nx: number; readonly ny: number; readonly nz: number };
  readonly cellSize: { readonly dx: number; readonly dy: number; readonly dz: number };
  readonly samples: readonly VoxelSamplePoint3D[];
  readonly surfaceElevationM?: number;
  readonly surfaceElevationAt?: (x: number, y: number) => number;
  readonly baseElevationM?: number;
  readonly baseElevationAt?: (x: number, y: number) => number;
  readonly boundaryPolygon2D?: readonly PolygonVertex2D[];
  readonly measuredRadiusM?: number;
  readonly highConfidenceRadiusM?: number;
  readonly lowConfidenceRadiusM?: number;
  readonly idwPower?: number;
  readonly exceedanceThreshold?: number;
}

export interface VoxelLooCvMetrics {
  readonly evaluated: boolean;
  readonly sampleCount: number;
  readonly mae: number;
  readonly rmse: number;
  readonly r2: number;
}

export interface VoxelProvenanceGridResult {
  readonly totalVoxels: number;
  readonly activeVoxelCount: number;
  readonly airBlocksClippedCount: number;
  readonly belowBaseClippedCount: number;
  readonly outsideBoundaryClippedCount: number;
  readonly voxelVolumeM3: number;
  readonly grossGridVolumeM3: number;
  readonly netValidVolumeM3: number;
  readonly exceedancePlumeVolumeM3: number;
  readonly provenanceCodes: Uint8Array;
  readonly interpolatedValues: Float64Array;
  readonly countsByCode: Readonly<Record<VoxelProvenanceCode, number>>;
  readonly looCv: VoxelLooCvMetrics;
}

function isPointInPolygon2D(x: number, y: number, polygon: readonly PolygonVertex2D[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const pi = polygon[i];
    const pj = polygon[j];
    if (!pi || !pj) continue;
    const xi = pi.x;
    const yi = pi.y;
    const xj = pj.x;
    const yj = pj.y;
    const intersects =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi === 0 ? 1e-12 : yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function predictIdw3D(
  x: number,
  y: number,
  z: number,
  samples: readonly VoxelSamplePoint3D[],
  power: number,
  skipIndex: number,
): { readonly estimate: number; readonly minDist: number } {
  let weightSum = 0;
  let weightedValueSum = 0;
  let minDist = Number.POSITIVE_INFINITY;

  for (let i = 0; i < samples.length; i += 1) {
    if (i === skipIndex) continue;
    const s = samples[i];
    if (!s || !Number.isFinite(s.value)) continue;
    const dist = Math.hypot(x - s.x, y - s.y, z - s.z);
    if (dist < minDist) minDist = dist;
    if (dist < 1e-9) {
      return { estimate: s.value, minDist: 0 };
    }
    const w = 1 / Math.pow(dist, power);
    weightSum += w;
    weightedValueSum += w * s.value;
  }

  if (weightSum <= 0) {
    return { estimate: Number.NaN, minDist: Number.POSITIVE_INFINITY };
  }
  return { estimate: weightedValueSum / weightSum, minDist };
}

export function annotateVoxelProvenanceAndClipAirBlocks(
  input: VoxelProvenanceGridInput,
): VoxelProvenanceGridResult {
  const nx = Math.max(1, Math.floor(input.counts.nx));
  const ny = Math.max(1, Math.floor(input.counts.ny));
  const nz = Math.max(1, Math.floor(input.counts.nz));
  const dx = Math.max(1e-4, Number.isFinite(input.cellSize.dx) ? input.cellSize.dx : 1);
  const dy = Math.max(1e-4, Number.isFinite(input.cellSize.dy) ? input.cellSize.dy : 1);
  const dz = Math.max(1e-4, Number.isFinite(input.cellSize.dz) ? input.cellSize.dz : 1);

  const validSamples = input.samples.filter(
    (s) =>
      Number.isFinite(s.x) && Number.isFinite(s.y) && Number.isFinite(s.z) && Number.isFinite(s.value),
  );

  const totalVoxels = nx * ny * nz;
  const provenanceCodes = new Uint8Array(totalVoxels);
  const interpolatedValues = new Float64Array(totalVoxels);
  interpolatedValues.fill(Number.NaN);

  const measuredRadius =
    input.measuredRadiusM ?? Math.hypot(dx, dy, dz) * 0.75;
  const highRadius = input.highConfidenceRadiusM ?? Math.max(measuredRadius * 2, 15);
  const lowRadius = input.lowConfidenceRadiusM ?? Math.max(highRadius * 2, 30);
  const power = input.idwPower && input.idwPower > 0 ? input.idwPower : 2;
  const polygon =
    input.boundaryPolygon2D && input.boundaryPolygon2D.length >= 3
      ? input.boundaryPolygon2D
      : null;

  const defaultSurfaceZ = input.surfaceElevationM ?? 0;
  const defaultBaseZ = input.baseElevationM ?? input.origin.z;

  const counts: Record<VoxelProvenanceCode, number> = {
    0: 0,
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
    6: 0,
  };

  let airBlocksClippedCount = 0;
  let belowBaseClippedCount = 0;
  let outsideBoundaryClippedCount = 0;
  let activeVoxelCount = 0;
  let exceedanceVoxelCount = 0;

  let idx = 0;
  for (let iz = 0; iz < nz; iz += 1) {
    const cz = input.origin.z + (iz + 0.5) * dz;
    for (let iy = 0; iy < ny; iy += 1) {
      const cy = input.origin.y + (iy + 0.5) * dy;
      for (let ix = 0; ix < nx; ix += 1) {
        const cx = input.origin.x + (ix + 0.5) * dx;
        const surfZ = input.surfaceElevationAt ? input.surfaceElevationAt(cx, cy) : defaultSurfaceZ;
        const baseZ = input.baseElevationAt ? input.baseElevationAt(cx, cy) : defaultBaseZ;

        let code: VoxelProvenanceCode;
        if (cz > surfZ) {
          code = VOXEL_PROVENANCE_CODE.ABOVE_TERRAIN_AIR_BLOCK;
          airBlocksClippedCount += 1;
        } else if (cz < baseZ) {
          code = VOXEL_PROVENANCE_CODE.BELOW_BASE;
          belowBaseClippedCount += 1;
        } else if (polygon !== null && !isPointInPolygon2D(cx, cy, polygon)) {
          code = VOXEL_PROVENANCE_CODE.NO_DATA;
          outsideBoundaryClippedCount += 1;
        } else if (validSamples.length === 0) {
          code = VOXEL_PROVENANCE_CODE.NO_DATA;
        } else {
          const { estimate, minDist } = predictIdw3D(cx, cy, cz, validSamples, power, -1);
          interpolatedValues[idx] = estimate;
          let neighborsHigh = 0;
          for (const s of validSamples) {
            if (Math.hypot(cx - s.x, cy - s.y, cz - s.z) <= highRadius) {
              neighborsHigh += 1;
            }
          }
          if (minDist <= measuredRadius) {
            code = VOXEL_PROVENANCE_CODE.MEASURED;
          } else if (minDist <= highRadius && (neighborsHigh >= 2 || validSamples.length === 1)) {
            code = VOXEL_PROVENANCE_CODE.INTERPOLATED_HIGH;
          } else if (minDist <= lowRadius) {
            code = VOXEL_PROVENANCE_CODE.INTERPOLATED_LOW;
          } else {
            code = VOXEL_PROVENANCE_CODE.EXTRAPOLATED;
          }
          activeVoxelCount += 1;
          if (
            input.exceedanceThreshold === undefined ||
            (Number.isFinite(estimate) && estimate >= input.exceedanceThreshold)
          ) {
            exceedanceVoxelCount += 1;
          }
        }

        provenanceCodes[idx] = code;
        counts[code] += 1;
        idx += 1;
      }
    }
  }

  // Leave-One-Out Cross-Validation (LOO-CV)
  let looCv: VoxelLooCvMetrics;
  if (validSamples.length < 2) {
    looCv = { evaluated: false, sampleCount: validSamples.length, mae: 0, rmse: 0, r2: 0 };
  } else {
    let absErrSum = 0;
    let sqErrSum = 0;
    let meanY = 0;
    for (const s of validSamples) {
      meanY += s.value;
    }
    meanY /= validSamples.length;

    let ssTot = 0;
    for (let i = 0; i < validSamples.length; i += 1) {
      const s = validSamples[i];
      if (!s) continue;
      const { estimate } = predictIdw3D(s.x, s.y, s.z, validSamples, power, i);
      const err = s.value - estimate;
      absErrSum += Math.abs(err);
      sqErrSum += err * err;
      const diffMean = s.value - meanY;
      ssTot += diffMean * diffMean;
    }

    const n = validSamples.length;
    const mae = absErrSum / n;
    const rmse = Math.sqrt(sqErrSum / n);
    const r2 = ssTot > 1e-12 ? 1 - sqErrSum / ssTot : sqErrSum < 1e-12 ? 1 : 0;
    looCv = {
      evaluated: true,
      sampleCount: n,
      mae: Number(mae.toFixed(6)),
      rmse: Number(rmse.toFixed(6)),
      r2: Number(r2.toFixed(6)),
    };
  }

  const voxelVolumeM3 = dx * dy * dz;
  return {
    totalVoxels,
    activeVoxelCount,
    airBlocksClippedCount,
    belowBaseClippedCount,
    outsideBoundaryClippedCount,
    voxelVolumeM3,
    grossGridVolumeM3: Number((totalVoxels * voxelVolumeM3).toFixed(4)),
    netValidVolumeM3: Number((activeVoxelCount * voxelVolumeM3).toFixed(4)),
    exceedancePlumeVolumeM3: Number((exceedanceVoxelCount * voxelVolumeM3).toFixed(4)),
    provenanceCodes,
    interpolatedValues,
    countsByCode: counts,
    looCv,
  };
}

// ============================================================================
// ENGINE 2 — Asset Lifecycle Integrity (ISO 16530-1 / NORSOK D-010 Universal)
// ============================================================================

export type AssetLifecycleStage =
  | 'design'
  | 'construction'
  | 'operation'
  | 'maintenance'
  | 'decommissioned';

export type PhysicalBarrierKind =
  | 'cement_seal'
  | 'bentonite_annulus'
  | 'casing'
  | 'screen_valve'
  | 'secondary_containment';

export type BarrierConditionStatus = 'intact' | 'degraded' | 'breached' | 'not_verified';

export type BarrierSemaphoreColor = 'green' | 'amber' | 'red';

export type SampleQualityFlag = 'OK' | 'INTEGRITY_ALERT' | 'COMPROMISED_DO_NOT_TRUST';

export interface AssetBarrierRecord {
  readonly barrierId: string;
  readonly kind: PhysicalBarrierKind;
  readonly label: string;
  readonly status: BarrierConditionStatus;
  readonly inspectedAtIso?: string;
  readonly notes?: string;
}

export interface AssetReadingItem {
  readonly readingId: string;
  readonly analyteKey: string;
  readonly value: number;
  readonly unit: string;
  readonly sampledAtIso: string;
}

export interface AssetLifecycleIntegrityInput {
  readonly assetId: string;
  readonly assetLabel: string;
  readonly stage: AssetLifecycleStage;
  readonly spansMultipleAquifers?: boolean;
  readonly barriers: readonly AssetBarrierRecord[];
  readonly readings: readonly AssetReadingItem[];
}

export interface AnnotatedAssetReading extends AssetReadingItem {
  readonly assetId: string;
  readonly assetStage: AssetLifecycleStage;
  readonly sampleQualityFlag: SampleQualityFlag;
  readonly crossAquiferPathwayRisk: boolean;
  readonly trustableForCompliance: boolean;
}

export interface AssetLifecycleIntegrityResult {
  readonly assetId: string;
  readonly assetLabel: string;
  readonly stage: AssetLifecycleStage;
  readonly normativeReference: 'ISO 16530-1 / NORSOK D-010 (Universalized)';
  readonly overallSemaphore: BarrierSemaphoreColor;
  readonly worstBarrierId: string | null;
  readonly worstBarrierStatus: BarrierConditionStatus;
  readonly breachedBarrierCount: number;
  readonly degradedOrUnverifiedCount: number;
  readonly crossAquiferPathwayRisk: boolean;
  readonly csmPathwayNotice: string;
  readonly sampleQualityFlag: SampleQualityFlag;
  readonly annotatedReadings: readonly AnnotatedAssetReading[];
}

const BARRIER_SEVERITY: Readonly<Record<BarrierConditionStatus, number>> = {
  intact: 0,
  not_verified: 1,
  degraded: 2,
  breached: 3,
};

export function evaluateAssetLifecycleIntegrity(
  input: AssetLifecycleIntegrityInput,
): AssetLifecycleIntegrityResult {
  const barriers = input.barriers;

  let worstStatus: BarrierConditionStatus = barriers.length === 0 ? 'not_verified' : 'intact';
  let worstBarrierId: string | null = null;
  let breachedBarrierCount = 0;
  let degradedOrUnverifiedCount = 0;

  let annularBreach = false;
  let annularDegradedOrUnverified = false;
  let casingBreach = false;

  for (const b of barriers) {
    if (b.status === 'breached') {
      breachedBarrierCount += 1;
    } else if (b.status === 'degraded' || b.status === 'not_verified') {
      degradedOrUnverifiedCount += 1;
    }

    if (BARRIER_SEVERITY[b.status] >= BARRIER_SEVERITY[worstStatus]) {
      if (BARRIER_SEVERITY[b.status] > BARRIER_SEVERITY[worstStatus] || worstBarrierId === null) {
        worstStatus = b.status;
        worstBarrierId = b.barrierId;
      }
    }

    if (b.kind === 'cement_seal' || b.kind === 'bentonite_annulus') {
      if (b.status === 'breached') annularBreach = true;
      if (b.status === 'degraded' || b.status === 'not_verified') {
        annularDegradedOrUnverified = true;
      }
    }
    if (b.kind === 'casing' && b.status === 'breached') {
      casingBreach = true;
    }
  }

  const decommissionedUnsealed =
    input.stage === 'decommissioned' && (annularBreach || annularDegradedOrUnverified);

  const crossAquiferPathwayRisk =
    annularBreach ||
    casingBreach ||
    decommissionedUnsealed ||
    (input.spansMultipleAquifers === true && annularDegradedOrUnverified);

  // Non-compensatory barrier semaphore: worst barrier dictates overall status
  let overallSemaphore: BarrierSemaphoreColor;
  let sampleQualityFlag: SampleQualityFlag;

  if (worstStatus === 'breached' || decommissionedUnsealed) {
    overallSemaphore = 'red';
    sampleQualityFlag = 'COMPROMISED_DO_NOT_TRUST';
  } else if (worstStatus === 'degraded' || worstStatus === 'not_verified' || barriers.length === 0) {
    overallSemaphore = 'amber';
    sampleQualityFlag = 'INTEGRITY_ALERT';
  } else {
    overallSemaphore = 'green';
    sampleQualityFlag = 'OK';
  }

  const csmPathwayNotice = crossAquiferPathwayRisk
    ? `ALERTA CSM: risco de curto-circuito hidráulico interaquífero no ativo ${input.assetLabel} (estágio ${input.stage}); leituras marcadas como ${sampleQualityFlag}.`
    : overallSemaphore === 'amber'
      ? `ATENÇÃO: barreira física degradada ou não verificada no ativo ${input.assetLabel}; programar inspeção antes de uso decisório.`
      : `Barreiras físicas íntegras no ativo ${input.assetLabel} (${barriers.length} barreira(s) conformes).`;

  const annotatedReadings: readonly AnnotatedAssetReading[] = input.readings.map((r) => ({
    ...r,
    assetId: input.assetId,
    assetStage: input.stage,
    sampleQualityFlag,
    crossAquiferPathwayRisk,
    trustableForCompliance: sampleQualityFlag === 'OK',
  }));

  return {
    assetId: input.assetId,
    assetLabel: input.assetLabel,
    stage: input.stage,
    normativeReference: 'ISO 16530-1 / NORSOK D-010 (Universalized)',
    overallSemaphore,
    worstBarrierId,
    worstBarrierStatus: worstStatus,
    breachedBarrierCount,
    degradedOrUnverifiedCount,
    crossAquiferPathwayRisk,
    csmPathwayNotice,
    sampleQualityFlag,
    annotatedReadings,
  };
}

// ============================================================================
// ENGINE 3 — Auditable Single-Tab Excel XML (ICAEW/FAST) + Power BI M Star Schema
// ============================================================================

export interface AuditableResultRowInput {
  readonly resultId: string;
  readonly pointId: string;
  readonly pointLabel: string;
  readonly matrix: string;
  readonly analyteKey: string;
  readonly analyteLabel: string;
  readonly methodCode: string;
  readonly sampledAtIso: string;
  readonly rawValue: number;
  readonly unit: string;
  readonly belowDetectionLimit: boolean;
  readonly detectionLimit: number;
  readonly regulatoryLimit: number;
  readonly limitSource: string;
}

export interface AuditableExcelAndPowerBiInput {
  readonly projectTitle: string;
  readonly projectCode: string;
  readonly worksheetName?: string;
  readonly generatedAtIso: string;
  readonly rows: readonly AuditableResultRowInput[];
}

export interface AuditableExcelAndPowerBiResult {
  readonly excelXml: string;
  readonly suggestedFilename: string;
  readonly worksheetName: string;
  readonly worksheetCount: 1;
  readonly hasMacros: false;
  readonly rowCount: number;
  readonly formulaCellCount: number;
  readonly neutralizedFormulaCellCount: number;
  readonly censoredRowsPreservedAsNull: number;
  readonly starSchemaTables: readonly [
    'fato_resultado',
    'dim_ponto',
    'dim_analito',
    'dim_metodo',
    'dim_limite',
  ];
  readonly powerBiMCode: string;
}

const FORMULA_INJECTION_LEADING_PATTERN = /^[\s\u0000-\u001f]*[=+\-@]/;

export function neutralizeSpreadsheetFormulaText(rawText: string): {
  readonly safeText: string;
  readonly wasNeutralized: boolean;
} {
  const cleaned = rawText.replace(/[\r\n\t]+/g, ' ');
  if (FORMULA_INJECTION_LEADING_PATTERN.test(cleaned)) {
    return { safeText: `'${cleaned}`, wasNeutralized: true };
  }
  return { safeText: cleaned, wasNeutralized: false };
}

function escapeXmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapePowerQueryString(text: string): string {
  return text.replace(/"/g, '""').replace(/[\r\n]+/g, ' ');
}

export function buildAuditableSingleTabExcelXmlAndPowerBiM(
  input: AuditableExcelAndPowerBiInput,
): AuditableExcelAndPowerBiResult {
  const worksheetNameRaw = (input.worksheetName ?? 'Auditoria_FAST')
    .replace(/[\\/*?:[\]]/g, '_')
    .slice(0, 31) || 'Auditoria_FAST';

  let neutralizedFormulaCellCount = 0;
  let formulaCellCount = 0;
  let censoredRowsPreservedAsNull = 0;

  const sanitizeText = (raw: string): string => {
    const res = neutralizeSpreadsheetFormulaText(raw);
    if (res.wasNeutralized) neutralizedFormulaCellCount += 1;
    return escapeXmlText(res.safeText);
  };

  const xmlLines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<?mso-application progid="Excel.Sheet"?>',
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"',
    ' xmlns:o="urn:schemas-microsoft-com:office:office"',
    ' xmlns:x="urn:schemas-microsoft-com:office:excel"',
    ' xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">',
    ' <Styles>',
    '  <Style ss:ID="Default" ss:Name="Normal">',
    '   <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#1C2127"/>',
    '  </Style>',
    '  <Style ss:ID="Header">',
    '   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>',
    '   <Interior ss:Color="#2E6FB7" ss:Pattern="Solid"/>',
    '   <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#184791"/></Borders>',
    '  </Style>',
    '  <Style ss:ID="InputCell">',
    '   <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#0000CC"/>',
    '   <Interior ss:Color="#EEF5FC" ss:Pattern="Solid"/>',
    '  </Style>',
    '  <Style ss:ID="FormulaCell">',
    '   <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#000000"/>',
    '   <NumberFormat ss:Format="0.000"/>',
    '  </Style>',
    '  <Style ss:ID="FormulaText">',
    '   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#000000"/>',
    '  </Style>',
    '  <Style ss:ID="OutputCell">',
    '   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#0E6B47"/>',
    '   <Interior ss:Color="#EAF7F1" ss:Pattern="Solid"/>',
    '   <NumberFormat ss:Format="0.000"/>',
    '  </Style>',
    '  <Style ss:ID="MetaLabel">',
    '   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#184791"/>',
    '  </Style>',
    ' </Styles>',
    ` <Worksheet ss:Name="${escapeXmlText(worksheetNameRaw)}">`,
    '  <Table>',
    `   <Row><Cell ss:StyleID="Header"><Data ss:Type="String">ecbyts-zero — Planilha Auditável Single-Tab (Padrão ICAEW / FAST · Zero Macros)</Data></Cell></Row>`,
    `   <Row><Cell ss:StyleID="MetaLabel"><Data ss:Type="String">Projeto</Data></Cell><Cell ss:StyleID="InputCell"><Data ss:Type="String">${sanitizeText(input.projectTitle)}</Data></Cell><Cell ss:StyleID="MetaLabel"><Data ss:Type="String">Código</Data></Cell><Cell ss:StyleID="InputCell"><Data ss:Type="String">${sanitizeText(input.projectCode)}</Data></Cell><Cell ss:StyleID="MetaLabel"><Data ss:Type="String">Gerado em (UTC)</Data></Cell><Cell ss:StyleID="InputCell"><Data ss:Type="String">${sanitizeText(input.generatedAtIso)}</Data></Cell></Row>`,
    `   <Row><Cell ss:StyleID="MetaLabel"><Data ss:Type="String">Legenda FAST</Data></Cell><Cell ss:StyleID="InputCell"><Data ss:Type="String">Azul = Entrada</Data></Cell><Cell ss:StyleID="FormulaText"><Data ss:Type="String">Preto = Fórmula Viva</Data></Cell><Cell ss:StyleID="OutputCell"><Data ss:Type="String">Verde = Saída Auditável</Data></Cell></Row>`,
    '   <Row/>',
    '   <Row>',
    '    <Cell ss:StyleID="Header"><Data ss:Type="String">ID Resultado</Data></Cell>',
    '    <Cell ss:StyleID="Header"><Data ss:Type="String">Ponto</Data></Cell>',
    '    <Cell ss:StyleID="Header"><Data ss:Type="String">Matriz</Data></Cell>',
    '    <Cell ss:StyleID="Header"><Data ss:Type="String">Analito</Data></Cell>',
    '    <Cell ss:StyleID="Header"><Data ss:Type="String">Método</Data></Cell>',
    '    <Cell ss:StyleID="Header"><Data ss:Type="String">Unidade</Data></Cell>',
    '    <Cell ss:StyleID="Header"><Data ss:Type="String">Censurado (&lt;LQ)</Data></Cell>',
    '    <Cell ss:StyleID="Header"><Data ss:Type="String">Valor Medido</Data></Cell>',
    '    <Cell ss:StyleID="Header"><Data ss:Type="String">LQ (Detecção)</Data></Cell>',
    '    <Cell ss:StyleID="Header"><Data ss:Type="String">Limite Normativo</Data></Cell>',
    '    <Cell ss:StyleID="Header"><Data ss:Type="String">Razão C/Limite (Fórmula)</Data></Cell>',
    '    <Cell ss:StyleID="Header"><Data ss:Type="String">Veredito (Fórmula)</Data></Cell>',
    '   </Row>',
  ];

  const dataRowCount = input.rows.length;

  for (const row of input.rows) {
    if (row.belowDetectionLimit) {
      censoredRowsPreservedAsNull += 1;
    }
    const safeVal = Number.isFinite(row.rawValue) ? row.rawValue : 0;
    const safeLq = Number.isFinite(row.detectionLimit) ? row.detectionLimit : 0;
    const safeLim = Number.isFinite(row.regulatoryLimit) ? row.regulatoryLimit : 0;
    const censoredFlag = row.belowDetectionLimit ? 'SIM' : 'NAO';

    // Col 7 = Censurado, Col 8 = Valor Medido (empty if <LQ), Col 9 = LQ, Col 10 = Limite, Col 11 = Ratio, Col 12 = Verdict
    const valueCellXml = row.belowDetectionLimit
      ? '<Cell ss:StyleID="InputCell"><Data ss:Type="String">&lt;LQ</Data></Cell>'
      : `<Cell ss:StyleID="InputCell"><Data ss:Type="Number">${safeVal}</Data></Cell>`;

    const ratioFormula = '=IF(RC[-4]="SIM",0,IF(RC[-1]>0,RC[-3]/RC[-1],0))';
    const verdictFormula = '=IF(RC[-5]="SIM","CENSURADO_LQ",IF(RC[-1]>=1,"EXCEDIDO","CONFORME"))';
    formulaCellCount += 2;

    xmlLines.push(
      '   <Row>',
      `    <Cell ss:StyleID="InputCell"><Data ss:Type="String">${sanitizeText(row.resultId)}</Data></Cell>`,
      `    <Cell ss:StyleID="InputCell"><Data ss:Type="String">${sanitizeText(row.pointLabel)}</Data></Cell>`,
      `    <Cell ss:StyleID="InputCell"><Data ss:Type="String">${sanitizeText(row.matrix)}</Data></Cell>`,
      `    <Cell ss:StyleID="InputCell"><Data ss:Type="String">${sanitizeText(row.analyteLabel)}</Data></Cell>`,
      `    <Cell ss:StyleID="InputCell"><Data ss:Type="String">${sanitizeText(row.methodCode)}</Data></Cell>`,
      `    <Cell ss:StyleID="InputCell"><Data ss:Type="String">${sanitizeText(row.unit)}</Data></Cell>`,
      `    <Cell ss:StyleID="InputCell"><Data ss:Type="String">${censoredFlag}</Data></Cell>`,
      `    ${valueCellXml}`,
      `    <Cell ss:StyleID="InputCell"><Data ss:Type="Number">${safeLq}</Data></Cell>`,
      `    <Cell ss:StyleID="InputCell"><Data ss:Type="Number">${safeLim}</Data></Cell>`,
      `    <Cell ss:StyleID="FormulaCell" ss:Formula="${escapeXmlText(ratioFormula)}"><Data ss:Type="Number">0</Data></Cell>`,
      `    <Cell ss:StyleID="FormulaText" ss:Formula="${escapeXmlText(verdictFormula)}"><Data ss:Type="String">CONFORME</Data></Cell>`,
      '   </Row>',
    );
  }

  // Output summary block with live =SUM / =COUNTIF / =IF formulas (Green Output styling)
  const rangeTop = dataRowCount > 0 ? dataRowCount + 1 : 1;
  const sumValuesFormula =
    dataRowCount > 0 ? `=SUM(R[-${rangeTop}]C:R[-2]C)` : '=SUM(0)';
  const sumLimitsFormula =
    dataRowCount > 0 ? `=SUM(R[-${rangeTop}]C:R[-2]C)` : '=SUM(0)';
  const exceededCountFormula =
    dataRowCount > 0 ? `=COUNTIF(R[-${rangeTop}]C[1]:R[-2]C[1],"EXCEDIDO")` : '=IF(0=0,0,0)';
  const overallFlagFormula = '=IF(RC[-1]>0,"REQUER_INTERVENCAO","CONFORME")';
  formulaCellCount += 4;

  xmlLines.push(
    '   <Row/>',
    '   <Row>',
    '    <Cell ss:StyleID="OutputCell"><Data ss:Type="String">RESUMO AUDITÁVEL (SAÍDAS)</Data></Cell>',
    '    <Cell ss:StyleID="OutputCell"><Data ss:Type="String">Total Linhas</Data></Cell>',
    `    <Cell ss:StyleID="OutputCell"><Data ss:Type="Number">${dataRowCount}</Data></Cell>`,
    '    <Cell ss:StyleID="OutputCell"><Data ss:Type="String">Linhas &lt;LQ (Nulas no BI)</Data></Cell>',
    `    <Cell ss:StyleID="OutputCell"><Data ss:Type="Number">${censoredRowsPreservedAsNull}</Data></Cell>`,
    '    <Cell ss:StyleID="OutputCell"><Data ss:Type="String">Soma Medições</Data></Cell>',
    '    <Cell ss:StyleID="OutputCell"><Data ss:Type="String">--</Data></Cell>',
    `    <Cell ss:StyleID="OutputCell" ss:Formula="${escapeXmlText(sumValuesFormula)}"><Data ss:Type="Number">0</Data></Cell>`,
    '    <Cell ss:StyleID="OutputCell"><Data ss:Type="String">Soma Limites</Data></Cell>',
    `    <Cell ss:StyleID="OutputCell" ss:Formula="${escapeXmlText(sumLimitsFormula)}"><Data ss:Type="Number">0</Data></Cell>`,
    `    <Cell ss:StyleID="OutputCell" ss:Formula="${escapeXmlText(exceededCountFormula)}"><Data ss:Type="Number">0</Data></Cell>`,
    `    <Cell ss:StyleID="OutputCell" ss:Formula="${escapeXmlText(overallFlagFormula)}"><Data ss:Type="String">CONFORME</Data></Cell>`,
    '   </Row>',
    '  </Table>',
    ' </Worksheet>',
    '</Workbook>',
  );

  // Power Query M Star-Schema Script (fato_resultado + 4 dimensions, <LQ strictly null!)
  const factRowsM = input.rows.map((r) => {
    const mVal = r.belowDetectionLimit ? 'null' : String(Number.isFinite(r.rawValue) ? r.rawValue : 0);
    const mLq = String(Number.isFinite(r.detectionLimit) ? r.detectionLimit : 0);
    const mLim = String(Number.isFinite(r.regulatoryLimit) ? r.regulatoryLimit : 0);
    const mCensored = r.belowDetectionLimit ? 'true' : 'false';
    return `        {"${escapePowerQueryString(r.resultId)}", "${escapePowerQueryString(r.pointId)}", "${escapePowerQueryString(r.analyteKey)}", "${escapePowerQueryString(r.methodCode)}", "${escapePowerQueryString(r.matrix)}", "${escapePowerQueryString(r.sampledAtIso)}", ${mVal}, ${mLq}, ${mCensored}, ${mLim}, "${escapePowerQueryString(r.unit)}"}`;
  });

  const uniquePoints = new Map<string, { label: string; matrix: string }>();
  const uniqueAnalytes = new Map<string, { label: string; unit: string }>();
  const uniqueMethods = new Map<string, string>();
  const uniqueLimits = new Map<string, { matrix: string; analyteKey: string; limit: number; source: string }>();

  for (const r of input.rows) {
    if (!uniquePoints.has(r.pointId)) {
      uniquePoints.set(r.pointId, { label: r.pointLabel, matrix: r.matrix });
    }
    if (!uniqueAnalytes.has(r.analyteKey)) {
      uniqueAnalytes.set(r.analyteKey, { label: r.analyteLabel, unit: r.unit });
    }
    if (!uniqueMethods.has(r.methodCode)) {
      uniqueMethods.set(r.methodCode, r.methodCode);
    }
    const limKey = `${r.analyteKey}::${r.matrix}`;
    if (!uniqueLimits.has(limKey)) {
      uniqueLimits.set(limKey, {
        matrix: r.matrix,
        analyteKey: r.analyteKey,
        limit: r.regulatoryLimit,
        source: r.limitSource,
      });
    }
  }

  const dimPontoRows = [...uniquePoints.entries()].map(
    ([id, p]) =>
      `        {"${escapePowerQueryString(id)}", "${escapePowerQueryString(p.label)}", "${escapePowerQueryString(p.matrix)}"}`,
  );
  const dimAnalitoRows = [...uniqueAnalytes.entries()].map(
    ([k, a]) =>
      `        {"${escapePowerQueryString(k)}", "${escapePowerQueryString(a.label)}", "${escapePowerQueryString(a.unit)}"}`,
  );
  const dimMetodoRows = [...uniqueMethods.keys()].map(
    (m) => `        {"${escapePowerQueryString(m)}", "${escapePowerQueryString(m)}"}`,
  );
  const dimLimiteRows = [...uniqueLimits.entries()].map(
    ([k, l]) =>
      `        {"${escapePowerQueryString(k)}", "${escapePowerQueryString(l.analyteKey)}", "${escapePowerQueryString(l.matrix)}", ${l.limit}, "${escapePowerQueryString(l.source)}"}`,
  );

  const powerBiMCode = [
    `// ecbyts-zero Power Query M Star Schema — ${escapePowerQueryString(input.projectTitle)}`,
    '// REGRA ANTI-ZERO SILENCIOSO: linhas censuradas (<LQ) preservam value = null e detection_limit = N (nunca 0 em médias DAX).',
    'let',
    '    fato_resultado = #table(',
    '        type table [result_id=text, point_id=text, analyte_key=text, method_code=text, matrix=text, sampled_at_iso=text, value=nullable number, detection_limit=number, is_censored=logical, regulatory_limit=number, unit=text],',
    '        {',
    factRowsM.join(',\n'),
    '        }',
    '    ),',
    '    dim_ponto = #table(',
    '        type table [point_id=text, point_label=text, matrix=text],',
    '        {',
    dimPontoRows.join(',\n'),
    '        }',
    '    ),',
    '    dim_analito = #table(',
    '        type table [analyte_key=text, analyte_label=text, default_unit=text],',
    '        {',
    dimAnalitoRows.join(',\n'),
    '        }',
    '    ),',
    '    dim_metodo = #table(',
    '        type table [method_code=text, method_label=text],',
    '        {',
    dimMetodoRows.join(',\n'),
    '        }',
    '    ),',
    '    dim_limite = #table(',
    '        type table [limit_key=text, analyte_key=text, matrix=text, regulatory_limit=number, normative_source=text],',
    '        {',
    dimLimiteRows.join(',\n'),
    '        }',
    '    ),',
    '    StarSchema = [',
    '        fato_resultado = fato_resultado,',
    '        dim_ponto = dim_ponto,',
    '        dim_analito = dim_analito,',
    '        dim_metodo = dim_metodo,',
    '        dim_limite = dim_limite',
    '    ]',
    'in',
    '    StarSchema',
  ].join('\n');

  const safeSlug = input.projectCode.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 48) || 'ecbyts_audit';

  return {
    excelXml: xmlLines.join('\n'),
    suggestedFilename: `${safeSlug}_single_tab_auditable.xml`,
    worksheetName: worksheetNameRaw,
    worksheetCount: 1,
    hasMacros: false,
    rowCount: dataRowCount,
    formulaCellCount,
    neutralizedFormulaCellCount,
    censoredRowsPreservedAsNull,
    starSchemaTables: ['fato_resultado', 'dim_ponto', 'dim_analito', 'dim_metodo', 'dim_limite'],
    powerBiMCode,
  };
}

// ============================================================================
// ENGINE 4 — Accounting Provision Rollforward (IAS 37 / CPC 25 + IAS 16 / IFRIC 1 ARO)
// ============================================================================

export type AccountingProvisionClassification = 'ias37_provision' | 'ias16_ifric1_aro';

export interface ScheduledDisbursementItem {
  readonly year: number;
  readonly nominalCents: bigint;
  readonly description?: string;
}

export interface AccountingProvisionRollforwardInput {
  readonly entityName: string;
  readonly currencyCode: string;
  readonly classification: AccountingProvisionClassification;
  readonly baseDateIso: string;
  readonly openingCents: bigint;
  readonly additionsCents: bigint;
  readonly utilizedCents: bigint;
  readonly reversedCents: bigint;
  readonly discountRateBps: number; // e.g., 850 = 8.50% p.a.
  readonly periodDays?: number; // default 365
  readonly discountUnwindingCentsOverride?: bigint;
  readonly scheduledOutflows?: readonly ScheduledDisbursementItem[];
  readonly assumptionsNotes?: string;
}

export interface DiscountedDisbursementRow {
  readonly year: number;
  readonly description: string;
  readonly nominalCents: bigint;
  readonly presentValueCents: bigint;
  readonly implicitDiscountCents: bigint;
  readonly formattedNominal: string;
  readonly formattedPresentValue: string;
}

export interface NormativeDisclosureFooter {
  readonly accountingStandard: 'IAS 37 / CPC 25 §84-85' | 'IAS 16 / IFRIC 1 (ARO) + IAS 37';
  readonly baseDateIso: string;
  readonly discountRateBps: number;
  readonly currencyCode: string;
  readonly assumptionsSha256: string;
  readonly mandatoryNotice: string;
}

export type AccountingProvisionRollforwardResult =
  | {
      readonly ok: true;
      readonly entityName: string;
      readonly currencyCode: string;
      readonly classification: AccountingProvisionClassification;
      readonly openingCents: bigint;
      readonly additionsCents: bigint;
      readonly utilizedCents: bigint;
      readonly reversedCents: bigint;
      readonly discountUnwindingCents: bigint;
      readonly closingCents: bigint;
      readonly rollforwardBalanced: true;
      readonly pnlOperatingExpenseCents: bigint;
      readonly pnlFinanceCostCents: bigint;
      readonly capitalizedAssetDeltaCents: bigint;
      readonly formattedClosing: string;
      readonly disbursementSchedule: readonly DiscountedDisbursementRow[];
      readonly totalScheduledNominalCents: bigint;
      readonly totalScheduledPvCents: bigint;
      readonly disclosureFooter: NormativeDisclosureFooter;
    }
  | {
      readonly ok: false;
      readonly errorCode:
        | 'INVALID_CURRENCY_CODE'
        | 'INVALID_DISCOUNT_RATE'
        | 'NEGATIVE_MOVEMENT'
        | 'NEGATIVE_CLOSING_BALANCE';
      readonly message: string;
    };

const DISCOUNT_SCALE = 1_000_000_000n;

function computePresentValueBigInt(
  nominalCents: bigint,
  discountRateBps: number,
  yearsAhead: number,
): bigint {
  if (yearsAhead <= 0 || discountRateBps <= 0) return nominalCents;
  const rateFactorNumerator = 10_000n + BigInt(discountRateBps);
  let compoundScaled = DISCOUNT_SCALE;
  for (let y = 0; y < yearsAhead; y += 1) {
    compoundScaled = (compoundScaled * rateFactorNumerator + 5_000n) / 10_000n;
  }
  const half = compoundScaled / 2n;
  return (nominalCents * DISCOUNT_SCALE + half) / compoundScaled;
}

export function buildAccountingProvisionRollforward(
  input: AccountingProvisionRollforwardInput,
): AccountingProvisionRollforwardResult {
  const currency = input.currencyCode.trim().toUpperCase();
  if (!isIso4217Code(currency)) {
    return {
      ok: false,
      errorCode: 'INVALID_CURRENCY_CODE',
      message: `Código de moeda ISO 4217 inválido: "${input.currencyCode}".`,
    };
  }
  if (!Number.isInteger(input.discountRateBps) || input.discountRateBps < 0 || input.discountRateBps > 50_000) {
    return {
      ok: false,
      errorCode: 'INVALID_DISCOUNT_RATE',
      message: 'Taxa de desconto (bps) deve ser inteiro entre 0 e 50000.',
    };
  }
  if (
    input.openingCents < 0n ||
    input.additionsCents < 0n ||
    input.utilizedCents < 0n ||
    input.reversedCents < 0n
  ) {
    return {
      ok: false,
      errorCode: 'NEGATIVE_MOVEMENT',
      message: 'Movimentações de provisão (saldo inicial, adições, utilizações e reversões) devem ser >= 0.',
    };
  }

  const periodDays = Math.max(1, Math.min(366, Math.floor(input.periodDays ?? 365)));
  const discountUnwindingCents =
    input.discountUnwindingCentsOverride !== undefined
      ? input.discountUnwindingCentsOverride
      : (input.openingCents * BigInt(input.discountRateBps) * BigInt(periodDays) + 1_825_000n) /
        3_650_000n;

  const closingCents =
    input.openingCents +
    input.additionsCents -
    input.utilizedCents -
    input.reversedCents +
    discountUnwindingCents;

  if (closingCents < 0n) {
    return {
      ok: false,
      errorCode: 'NEGATIVE_CLOSING_BALANCE',
      message: 'Utilizações e reversões excedem o saldo disponível da provisão (saldo final negativo).',
    };
  }

  const isAro = input.classification === 'ias16_ifric1_aro';
  const netAdditions = input.additionsCents - input.reversedCents;
  const pnlOperatingExpenseCents = isAro ? 0n : netAdditions;
  const capitalizedAssetDeltaCents = isAro ? netAdditions : 0n;
  const pnlFinanceCostCents = discountUnwindingCents;

  const baseYearMatch = /^(\d{4})/.exec(input.baseDateIso);
  const baseYear = baseYearMatch ? Number(baseYearMatch[1]) : 2026;

  const rawSchedule: readonly ScheduledDisbursementItem[] =
    input.scheduledOutflows && input.scheduledOutflows.length > 0
      ? input.scheduledOutflows
      : [
          {
            year: baseYear + 1,
            nominalCents: (closingCents * 30n) / 100n,
            description: 'Ano 1 — Contenção, sondagens e engenharia básica',
          },
          {
            year: baseYear + 2,
            nominalCents: (closingCents * 35n) / 100n,
            description: 'Ano 2 — Execução de remediação / desmobilização principal',
          },
          {
            year: baseYear + 3,
            nominalCents: closingCents - (closingCents * 30n) / 100n - (closingCents * 35n) / 100n,
            description: 'Ano 3 — Monitoramento pós-intervenção e encerramento',
          },
        ];

  let totalScheduledNominalCents = 0n;
  let totalScheduledPvCents = 0n;

  const disbursementSchedule: readonly DiscountedDisbursementRow[] = rawSchedule.map((item) => {
    const yearsAhead = Math.max(0, item.year - baseYear);
    const pv = computePresentValueBigInt(item.nominalCents, input.discountRateBps, yearsAhead);
    totalScheduledNominalCents += item.nominalCents;
    totalScheduledPvCents += pv;
    return {
      year: item.year,
      description: item.description ?? `Desembolso projetado ${item.year}`,
      nominalCents: item.nominalCents,
      presentValueCents: pv,
      implicitDiscountCents: item.nominalCents - pv,
      formattedNominal: formatBigIntCents(item.nominalCents, currency),
      formattedPresentValue: formatBigIntCents(pv, currency),
    };
  });

  const accountingStandard: NormativeDisclosureFooter['accountingStandard'] = isAro
    ? 'IAS 16 / IFRIC 1 (ARO) + IAS 37'
    : 'IAS 37 / CPC 25 §84-85';

  const assumptionsSha256 = sha256HexSync(
    canonicalizeValue({
      entityName: input.entityName,
      accountingStandard,
      currencyCode: currency,
      baseDateIso: input.baseDateIso,
      discountRateBps: input.discountRateBps,
      periodDays,
      openingCents: input.openingCents.toString(),
      additionsCents: input.additionsCents.toString(),
      utilizedCents: input.utilizedCents.toString(),
      reversedCents: input.reversedCents.toString(),
      discountUnwindingCents: discountUnwindingCents.toString(),
      closingCents: closingCents.toString(),
      assumptionsNotes: input.assumptionsNotes ?? '',
    }),
  );

  return {
    ok: true,
    entityName: input.entityName,
    currencyCode: currency,
    classification: input.classification,
    openingCents: input.openingCents,
    additionsCents: input.additionsCents,
    utilizedCents: input.utilizedCents,
    reversedCents: input.reversedCents,
    discountUnwindingCents,
    closingCents,
    rollforwardBalanced: true,
    pnlOperatingExpenseCents,
    pnlFinanceCostCents,
    capitalizedAssetDeltaCents,
    formattedClosing: formatBigIntCents(closingCents, currency),
    disbursementSchedule,
    totalScheduledNominalCents,
    totalScheduledPvCents,
    disclosureFooter: {
      accountingStandard,
      baseDateIso: input.baseDateIso,
      discountRateBps: input.discountRateBps,
      currencyCode: currency,
      assumptionsSha256,
      mandatoryNotice:
        'Estimativa de ferramenta técnica; não substitui parecer contábil ou técnico emitido por profissional habilitado (CRC/CPA/RT). Tool estimate only; does not replace certified accounting or technical opinion.',
    },
  };
}

// ============================================================================
// ENGINE 5 — W3C PROV-O 5-Stage ETL Lineage + EPA Criticality Ratio + Lay Q2Q
// ============================================================================

export type EtlLineageStage =
  | 'source_file'
  | 'extraction_cell'
  | 'variable_kind'
  | 'table'
  | 'tuplax_record';

export type Q2qConfidenceLevel = 'very_low' | 'low' | 'medium' | 'high' | 'very_high';

export type UncertaintySourceKind = 'lab_declared' | 'q2q_wizard' | 'inherited_default';

export const Q2Q_RELATIVE_UNCERTAINTY_PCT: Readonly<Record<Q2qConfidenceLevel, number>> = {
  very_high: 5,
  high: 10,
  medium: 20,
  low: 35,
  very_low: 50,
};

export interface EtlLineageHop {
  readonly stage: EtlLineageStage;
  readonly provEntity: string;
  readonly provActivity: string;
  readonly provWasDerivedFrom: string | null;
  readonly recordedAtIso: string;
  readonly actorId: string;
  readonly prevHopSha256: string | null;
  readonly hopSha256: string;
}

export interface EtlLineageAndCriticalityInput {
  readonly sourceFileName: string;
  readonly sourceFileSha256: string;
  readonly extractionCellRef: string;
  readonly rawExtractedToken: string;
  readonly variableKindCanonical: string;
  readonly stagingTableName: string;
  readonly tuplaxRecordId: string;
  readonly actorId: string;
  readonly recordedAtIso: string;
  readonly value: number;
  readonly limit: number;
  readonly unit: string;
  readonly declaredExpandedUncertainty?: number;
  readonly declaredRelativeUncertaintyPct?: number;
  readonly q2qWizardLevel?: Q2qConfidenceLevel;
}

export interface EtlLineageAndCriticalityResult {
  readonly provenanceStandard: 'W3C-PROV-O';
  readonly hops: readonly [EtlLineageHop, EtlLineageHop, EtlLineageHop, EtlLineageHop, EtlLineageHop];
  readonly lineageHeadSha256: string;
  readonly value: number;
  readonly limit: number;
  readonly unit: string;
  readonly expandedUncertainty: number;
  readonly relativeUncertaintyPct: number;
  readonly uncertaintySource: UncertaintySourceKind;
  readonly uncertaintySourceLabelPtBr: string;
  readonly nominalRatio: number;
  readonly criticalityRatio: number;
  readonly upperBoundValue: number;
  readonly lowerBoundValue: number;
  readonly uncertaintyCrossesLimit: boolean;
  readonly verdict: 'below_limit_verified' | 'guard_zone_uncertainty_crosses_limit' | 'exceeded';
}

const LEGACY_INHERITED_UNCERTAINTY_PCT = 25;

export function buildEtlLineageAndCriticalityRatio(
  input: EtlLineageAndCriticalityInput,
): EtlLineageAndCriticalityResult {
  const stageDescriptors: readonly {
    readonly stage: EtlLineageStage;
    readonly entity: string;
    readonly activity: string;
  }[] = [
    {
      stage: 'source_file',
      entity: `file:${input.sourceFileName}#sha256=${input.sourceFileSha256}`,
      activity: 'ingest_raw_source_file',
    },
    {
      stage: 'extraction_cell',
      entity: `cell:${input.extractionCellRef}=${input.rawExtractedToken}`,
      activity: 'extract_atomic_cell_value',
    },
    {
      stage: 'variable_kind',
      entity: `var:${input.variableKindCanonical}[${input.unit}]`,
      activity: 'normalize_canonical_variable_and_unit',
    },
    {
      stage: 'table',
      entity: `table:${input.stagingTableName}`,
      activity: 'materialize_staging_table_row',
    },
    {
      stage: 'tuplax_record',
      entity: `tuplax:${input.tuplaxRecordId}`,
      activity: 'seal_verified_tuplax_record',
    },
  ];

  const builtHops: EtlLineageHop[] = [];
  let prevHash: string | null = null;
  let prevEntity: string | null = null;

  for (const desc of stageDescriptors) {
    const hopSha256 = sha256HexSync(
      canonicalizeValue({
        stage: desc.stage,
        provEntity: desc.entity,
        provActivity: desc.activity,
        provWasDerivedFrom: prevEntity,
        recordedAtIso: input.recordedAtIso,
        actorId: input.actorId,
        prevHopSha256: prevHash,
      }),
    );
    builtHops.push({
      stage: desc.stage,
      provEntity: desc.entity,
      provActivity: desc.activity,
      provWasDerivedFrom: prevEntity,
      recordedAtIso: input.recordedAtIso,
      actorId: input.actorId,
      prevHopSha256: prevHash,
      hopSha256,
    });
    prevHash = hopSha256;
    prevEntity = desc.entity;
  }

  const hopsTuple = builtHops as unknown as readonly [
    EtlLineageHop,
    EtlLineageHop,
    EtlLineageHop,
    EtlLineageHop,
    EtlLineageHop,
  ];

  const safeValue = Number.isFinite(input.value) && input.value >= 0 ? input.value : 0;
  const safeLimit = Number.isFinite(input.limit) && input.limit > 0 ? input.limit : 0;

  let uncertaintySource: UncertaintySourceKind;
  let relativeUncertaintyPct: number;
  let expandedUncertainty: number;
  let uncertaintySourceLabelPtBr: string;

  if (
    typeof input.declaredExpandedUncertainty === 'number' &&
    Number.isFinite(input.declaredExpandedUncertainty) &&
    input.declaredExpandedUncertainty >= 0
  ) {
    uncertaintySource = 'lab_declared';
    expandedUncertainty = input.declaredExpandedUncertainty;
    relativeUncertaintyPct = safeValue > 0 ? (expandedUncertainty / safeValue) * 100 : 0;
    uncertaintySourceLabelPtBr = 'U declarada pelo laboratório (absoluta)';
  } else if (
    typeof input.declaredRelativeUncertaintyPct === 'number' &&
    Number.isFinite(input.declaredRelativeUncertaintyPct) &&
    input.declaredRelativeUncertaintyPct >= 0
  ) {
    uncertaintySource = 'lab_declared';
    relativeUncertaintyPct = input.declaredRelativeUncertaintyPct;
    expandedUncertainty = (safeValue * relativeUncertaintyPct) / 100;
    uncertaintySourceLabelPtBr = 'U declarada pelo laboratório (relativa %)';
  } else if (input.q2qWizardLevel !== undefined) {
    uncertaintySource = 'q2q_wizard';
    relativeUncertaintyPct = Q2Q_RELATIVE_UNCERTAINTY_PCT[input.q2qWizardLevel];
    expandedUncertainty = (safeValue * relativeUncertaintyPct) / 100;
    uncertaintySourceLabelPtBr = `Assistente Q2Q leigo (${input.q2qWizardLevel} → ±${relativeUncertaintyPct}%)`;
  } else {
    uncertaintySource = 'inherited_default';
    relativeUncertaintyPct = LEGACY_INHERITED_UNCERTAINTY_PCT;
    expandedUncertainty = (safeValue * LEGACY_INHERITED_UNCERTAINTY_PCT) / 100;
    uncertaintySourceLabelPtBr = `U herdada (dado legado sem incerteza declarada → ±${LEGACY_INHERITED_UNCERTAINTY_PCT}%)`;
  }

  const upperBoundValue = safeValue + expandedUncertainty;
  const lowerBoundValue = Math.max(0, safeValue - expandedUncertainty);
  const nominalRatio = safeLimit > 0 ? safeValue / safeLimit : Number.POSITIVE_INFINITY;
  const criticalityRatio = safeLimit > 0 ? upperBoundValue / safeLimit : Number.POSITIVE_INFINITY;
  const uncertaintyCrossesLimit = safeLimit > 0 && safeValue < safeLimit && upperBoundValue >= safeLimit;

  const verdict: EtlLineageAndCriticalityResult['verdict'] =
    safeLimit > 0 && safeValue >= safeLimit
      ? 'exceeded'
      : uncertaintyCrossesLimit
        ? 'guard_zone_uncertainty_crosses_limit'
        : 'below_limit_verified';

  return {
    provenanceStandard: 'W3C-PROV-O',
    hops: hopsTuple,
    lineageHeadSha256: hopsTuple[4].hopSha256,
    value: safeValue,
    limit: safeLimit,
    unit: input.unit,
    expandedUncertainty: Number(expandedUncertainty.toFixed(6)),
    relativeUncertaintyPct: Number(relativeUncertaintyPct.toFixed(3)),
    uncertaintySource,
    uncertaintySourceLabelPtBr,
    nominalRatio: Number.isFinite(nominalRatio) ? Number(nominalRatio.toFixed(6)) : nominalRatio,
    criticalityRatio: Number.isFinite(criticalityRatio)
      ? Number(criticalityRatio.toFixed(6))
      : criticalityRatio,
    upperBoundValue: Number(upperBoundValue.toFixed(6)),
    lowerBoundValue: Number(lowerBoundValue.toFixed(6)),
    uncertaintyCrossesLimit,
    verdict,
  };
}

// ============================================================================
// ENGINE 6 — Zero-Click GIS World File (.tfw/.jgw/.pgw) & Binary TIFF/GeoTIFF Header
// ============================================================================

export interface AffineGeotransform {
  readonly pixelScaleX: number; // A
  readonly rotationY: number;   // D
  readonly rotationX: number;   // B
  readonly pixelScaleY: number; // E (usually negative)
  readonly originX: number;     // C (center of upper-left pixel)
  readonly originY: number;     // F (center of upper-left pixel)
}

export interface BoundingBox2D {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly widthUnits: number;
  readonly heightUnits: number;
}

export type WorldFileParseResult =
  | {
      readonly ok: true;
      readonly widthPx: number;
      readonly heightPx: number;
      readonly transform: AffineGeotransform;
      readonly boundingBox: BoundingBox2D;
    }
  | {
      readonly ok: false;
      readonly errorCode:
        | 'INVALID_WORLD_FILE_LINES'
        | 'INVALID_IMAGE_DIMENSIONS'
        | 'DEGENERATE_AFFINE_TRANSFORM';
      readonly message: string;
    };

export type GeotiffHeaderParseResult =
  | {
      readonly ok: true;
      readonly byteOrder: 'II' | 'MM';
      readonly littleEndian: boolean;
      readonly magic: 42 | 43;
      readonly format: 'TIFF_CLASSIC' | 'BIGTIFF';
      readonly isBigTiff: boolean;
      readonly firstIfdOffset: bigint;
      readonly ifdEntryCount: number;
      readonly imageWidth: number | null;
      readonly imageLength: number | null;
      readonly modelPixelScale: readonly [number, number, number] | null;
      readonly modelTiepoint: readonly number[] | null;
      readonly geoKeyDirectory: readonly number[] | null;
      readonly detectedEpsgCode: number | null;
      readonly derivedBoundingBox: BoundingBox2D | null;
    }
  | {
      readonly ok: false;
      readonly errorCode:
        | 'BUFFER_TOO_SHORT'
        | 'INVALID_TIFF_BYTE_ORDER'
        | 'INVALID_TIFF_MAGIC'
        | 'INVALID_IFD_OFFSET';
      readonly message: string;
    };

export interface WorldFileAndGeotiffCombinedInput {
  readonly worldFileText?: string;
  readonly widthPx?: number;
  readonly heightPx?: number;
  readonly tiffBytes?: Uint8Array;
}

export interface WorldFileAndGeotiffCombinedResult {
  readonly worldFile: WorldFileParseResult | null;
  readonly geotiff: GeotiffHeaderParseResult | null;
  readonly resolvedBoundingBox: BoundingBox2D | null;
  readonly resolvedEpsgCode: number | null;
}

function computeBoundingBoxFromAffine(
  t: AffineGeotransform,
  widthPx: number,
  heightPx: number,
): BoundingBox2D {
  // Outer raster edge corners relative to center of pixel (0, 0)
  const cornerPixels: readonly [number, number][] = [
    [-0.5, -0.5],
    [widthPx - 0.5, -0.5],
    [widthPx - 0.5, heightPx - 0.5],
    [-0.5, heightPx - 0.5],
  ];

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const [col, row] of cornerPixels) {
    const wx = t.originX + col * t.pixelScaleX + row * t.rotationX;
    const wy = t.originY + col * t.rotationY + row * t.pixelScaleY;
    if (wx < minX) minX = wx;
    if (wx > maxX) maxX = wx;
    if (wy < minY) minY = wy;
    if (wy > maxY) maxY = wy;
  }

  return {
    minX: Number(minX.toFixed(6)),
    maxX: Number(maxX.toFixed(6)),
    minY: Number(minY.toFixed(6)),
    maxY: Number(maxY.toFixed(6)),
    widthUnits: Number((maxX - minX).toFixed(6)),
    heightUnits: Number((maxY - minY).toFixed(6)),
  };
}

export function parseWorldFileText(
  worldFileText: string,
  widthPx: number,
  heightPx: number,
): WorldFileParseResult {
  if (!Number.isFinite(widthPx) || !Number.isFinite(heightPx) || widthPx <= 0 || heightPx <= 0) {
    return {
      ok: false,
      errorCode: 'INVALID_IMAGE_DIMENSIONS',
      message: 'Dimensões da imagem (widthPx, heightPx) devem ser números positivos.',
    };
  }

  const lines = worldFileText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length < 6) {
    return {
      ok: false,
      errorCode: 'INVALID_WORLD_FILE_LINES',
      message: `World File requer 6 linhas numéricas (A, D, B, E, C, F); encontradas ${lines.length}.`,
    };
  }

  const nums = lines.slice(0, 6).map((line) => Number(line.replace(',', '.')));
  if (nums.some((n) => !Number.isFinite(n))) {
    return {
      ok: false,
      errorCode: 'INVALID_WORLD_FILE_LINES',
      message: 'World File contém valores não numéricos.',
    };
  }

  const transform: AffineGeotransform = {
    pixelScaleX: nums[0] ?? 0,
    rotationY: nums[1] ?? 0,
    rotationX: nums[2] ?? 0,
    pixelScaleY: nums[3] ?? 0,
    originX: nums[4] ?? 0,
    originY: nums[5] ?? 0,
  };

  const det =
    transform.pixelScaleX * transform.pixelScaleY - transform.rotationX * transform.rotationY;
  if (Math.abs(det) < 1e-18) {
    return {
      ok: false,
      errorCode: 'DEGENERATE_AFFINE_TRANSFORM',
      message: 'Transformação afim degenerada (determinante nulo).',
    };
  }

  const boundingBox = computeBoundingBoxFromAffine(transform, widthPx, heightPx);
  return { ok: true, widthPx, heightPx, transform, boundingBox };
}

function tiffTypeByteSize(fieldType: number): number {
  switch (fieldType) {
    case 1: // BYTE
    case 2: // ASCII
    case 6: // SBYTE
    case 7: // UNDEFINED
      return 1;
    case 3: // SHORT
    case 8: // SSHORT
      return 2;
    case 4: // LONG
    case 9: // SLONG
    case 11: // FLOAT
      return 4;
    case 5: // RATIONAL
    case 10: // SRATIONAL
    case 12: // DOUBLE
    case 16: // LONG8 (BigTIFF)
    case 17: // SLONG8 (BigTIFF)
    case 18: // IFD8 (BigTIFF)
      return 8;
    default:
      return 1;
  }
}

function readSingleScalarTag(
  view: DataView,
  fieldType: number,
  valueOffsetPos: number,
  littleEndian: boolean,
): number | null {
  if (fieldType === 3 && valueOffsetPos + 2 <= view.byteLength) {
    return view.getUint16(valueOffsetPos, littleEndian);
  }
  if (fieldType === 4 && valueOffsetPos + 4 <= view.byteLength) {
    return view.getUint32(valueOffsetPos, littleEndian);
  }
  if (fieldType === 16 && valueOffsetPos + 8 <= view.byteLength) {
    return Number(view.getBigUint64(valueOffsetPos, littleEndian));
  }
  return null;
}

function readDoubleArrayTag(
  view: DataView,
  count: number,
  dataOffset: number,
  littleEndian: boolean,
): readonly number[] | null {
  if (count <= 0 || dataOffset < 0 || dataOffset + count * 8 > view.byteLength) return null;
  const out: number[] = [];
  for (let i = 0; i < count; i += 1) {
    out.push(view.getFloat64(dataOffset + i * 8, littleEndian));
  }
  return out;
}

function readShortArrayTag(
  view: DataView,
  count: number,
  dataOffset: number,
  littleEndian: boolean,
): readonly number[] | null {
  if (count <= 0 || dataOffset < 0 || dataOffset + count * 2 > view.byteLength) return null;
  const out: number[] = [];
  for (let i = 0; i < count; i += 1) {
    out.push(view.getUint16(dataOffset + i * 2, littleEndian));
  }
  return out;
}

function extractEpsgFromGeoKeyDirectory(geoKeys: readonly number[]): number | null {
  if (geoKeys.length < 4) return null;
  const numKeys = geoKeys[3] ?? 0;
  let geographicEpsg: number | null = null;
  for (let k = 0; k < numKeys; k += 1) {
    const base = 4 + k * 4;
    if (base + 3 >= geoKeys.length) break;
    const keyId = geoKeys[base] ?? 0;
    const tiffTagLocation = geoKeys[base + 1] ?? 0;
    const valOffset = geoKeys[base + 3] ?? 0;
    if (tiffTagLocation === 0) {
      if (keyId === 3072 && valOffset > 0 && valOffset < 32767) {
        return valOffset; // ProjectedCSTypeGeoKey (preferred)
      }
      if (keyId === 2048 && valOffset > 0 && valOffset < 32767) {
        geographicEpsg = valOffset; // GeographicTypeGeoKey
      }
    }
  }
  return geographicEpsg;
}

export function parseGeotiffBinaryHeader(bytes: Uint8Array): GeotiffHeaderParseResult {
  if (bytes.byteLength < 8) {
    return {
      ok: false,
      errorCode: 'BUFFER_TOO_SHORT',
      message: 'Buffer TIFF/GeoTIFF muito curto (< 8 bytes).',
    };
  }

  const b0 = bytes[0] ?? 0;
  const b1 = bytes[1] ?? 0;
  let byteOrder: 'II' | 'MM';
  let littleEndian: boolean;

  if (b0 === 0x49 && b1 === 0x49) {
    byteOrder = 'II';
    littleEndian = true;
  } else if (b0 === 0x4d && b1 === 0x4d) {
    byteOrder = 'MM';
    littleEndian = false;
  } else {
    return {
      ok: false,
      errorCode: 'INVALID_TIFF_BYTE_ORDER',
      message: 'Cabeçalho TIFF inválido: ordem de bytes esperada "II" (LE) ou "MM" (BE).',
    };
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magicRaw = view.getUint16(2, littleEndian);

  if (magicRaw !== 42 && magicRaw !== 43) {
    return {
      ok: false,
      errorCode: 'INVALID_TIFF_MAGIC',
      message: `Magic number TIFF inválido: ${magicRaw} (esperado 42 Classic TIFF ou 43 BigTIFF).`,
    };
  }

  const isBigTiff = magicRaw === 43;
  let firstIfdOffset: bigint;

  if (isBigTiff) {
    if (bytes.byteLength < 16) {
      return {
        ok: false,
        errorCode: 'BUFFER_TOO_SHORT',
        message: 'Cabeçalho BigTIFF requer ao menos 16 bytes.',
      };
    }
    const offsetByteSize = view.getUint16(4, littleEndian);
    const reservedZero = view.getUint16(6, littleEndian);
    if (offsetByteSize !== 8 || reservedZero !== 0) {
      return {
        ok: false,
        errorCode: 'INVALID_TIFF_MAGIC',
        message: 'Cabeçalho BigTIFF malformado (offsetByteSize != 8 ou reserved != 0).',
      };
    }
    firstIfdOffset = view.getBigUint64(8, littleEndian);
  } else {
    firstIfdOffset = BigInt(view.getUint32(4, littleEndian));
  }

  const ifdPos = Number(firstIfdOffset);
  let ifdEntryCount = 0;
  let imageWidth: number | null = null;
  let imageLength: number | null = null;
  let modelPixelScale: readonly [number, number, number] | null = null;
  let modelTiepoint: readonly number[] | null = null;
  let geoKeyDirectory: readonly number[] | null = null;

  if (firstIfdOffset > 0n) {
    const countSize = isBigTiff ? 8 : 2;
    const entrySize = isBigTiff ? 20 : 12;
    if (!Number.isSafeInteger(ifdPos) || ifdPos < 8 || ifdPos + countSize > bytes.byteLength) {
      return {
        ok: false,
        errorCode: 'INVALID_IFD_OFFSET',
        message: `Offset de IFD fora dos limites do buffer (${firstIfdOffset.toString()}).`,
      };
    }

    ifdEntryCount = isBigTiff
      ? Number(view.getBigUint64(ifdPos, littleEndian))
      : view.getUint16(ifdPos, littleEndian);

    const entriesStart = ifdPos + countSize;
    const maxReadableEntries = Math.min(
      ifdEntryCount,
      Math.floor((bytes.byteLength - entriesStart) / entrySize),
    );

    for (let i = 0; i < maxReadableEntries; i += 1) {
      const entryOffset = entriesStart + i * entrySize;
      const tag = view.getUint16(entryOffset, littleEndian);
      const fieldType = view.getUint16(entryOffset + 2, littleEndian);
      const count = isBigTiff
        ? Number(view.getBigUint64(entryOffset + 4, littleEndian))
        : view.getUint32(entryOffset + 4, littleEndian);

      const inlineLimit = isBigTiff ? 8 : 4;
      const valueFieldPos = isBigTiff ? entryOffset + 12 : entryOffset + 8;
      const totalBytes = count * tiffTypeByteSize(fieldType);
      const dataOffset =
        totalBytes <= inlineLimit
          ? valueFieldPos
          : isBigTiff
            ? Number(view.getBigUint64(valueFieldPos, littleEndian))
            : view.getUint32(valueFieldPos, littleEndian);

      if (tag === 256) {
        imageWidth = readSingleScalarTag(view, fieldType, valueFieldPos, littleEndian);
      } else if (tag === 257) {
        imageLength = readSingleScalarTag(view, fieldType, valueFieldPos, littleEndian);
      } else if (tag === 33550 && fieldType === 12 && count >= 3) {
        const arr = readDoubleArrayTag(view, 3, dataOffset, littleEndian);
        if (arr && arr.length === 3) {
          modelPixelScale = [arr[0] ?? 0, arr[1] ?? 0, arr[2] ?? 0];
        }
      } else if (tag === 33922 && fieldType === 12 && count >= 6) {
        modelTiepoint = readDoubleArrayTag(view, Math.min(count, 24), dataOffset, littleEndian);
      } else if (tag === 34735 && fieldType === 3 && count >= 4) {
        geoKeyDirectory = readShortArrayTag(view, Math.min(count, 256), dataOffset, littleEndian);
      }
    }
  }

  const detectedEpsgCode = geoKeyDirectory ? extractEpsgFromGeoKeyDirectory(geoKeyDirectory) : null;

  let derivedBoundingBox: BoundingBox2D | null = null;
  if (
    imageWidth !== null &&
    imageLength !== null &&
    imageWidth > 0 &&
    imageLength > 0 &&
    modelPixelScale !== null &&
    modelTiepoint !== null &&
    modelTiepoint.length >= 6
  ) {
    const sx = modelPixelScale[0];
    const sy = modelPixelScale[1];
    const tieI = modelTiepoint[0] ?? 0;
    const tieJ = modelTiepoint[1] ?? 0;
    const tieX = modelTiepoint[3] ?? 0;
    const tieY = modelTiepoint[4] ?? 0;
    if (sx > 0 && sy > 0) {
      const originX = tieX - tieI * sx + 0.5 * sx;
      const originY = tieY + tieJ * sy - 0.5 * sy;
      derivedBoundingBox = computeBoundingBoxFromAffine(
        {
          pixelScaleX: sx,
          rotationY: 0,
          rotationX: 0,
          pixelScaleY: -sy,
          originX,
          originY,
        },
        imageWidth,
        imageLength,
      );
    }
  }

  return {
    ok: true,
    byteOrder,
    littleEndian,
    magic: isBigTiff ? 43 : 42,
    format: isBigTiff ? 'BIGTIFF' : 'TIFF_CLASSIC',
    isBigTiff,
    firstIfdOffset,
    ifdEntryCount,
    imageWidth,
    imageLength,
    modelPixelScale,
    modelTiepoint,
    geoKeyDirectory,
    detectedEpsgCode,
    derivedBoundingBox,
  };
}

export function parseWorldFileAndGeotiffHeader(
  input: WorldFileAndGeotiffCombinedInput,
): WorldFileAndGeotiffCombinedResult {
  const geotiff = input.tiffBytes ? parseGeotiffBinaryHeader(input.tiffBytes) : null;
  const resolvedWidth =
    input.widthPx ?? (geotiff && geotiff.ok && geotiff.imageWidth ? geotiff.imageWidth : 0);
  const resolvedHeight =
    input.heightPx ?? (geotiff && geotiff.ok && geotiff.imageLength ? geotiff.imageLength : 0);

  const worldFile =
    input.worldFileText !== undefined
      ? parseWorldFileText(input.worldFileText, resolvedWidth, resolvedHeight)
      : null;

  const resolvedBoundingBox =
    worldFile && worldFile.ok
      ? worldFile.boundingBox
      : geotiff && geotiff.ok
        ? geotiff.derivedBoundingBox
        : null;

  const resolvedEpsgCode = geotiff && geotiff.ok ? geotiff.detectedEpsgCode : null;

  return {
    worldFile,
    geotiff,
    resolvedBoundingBox,
    resolvedEpsgCode,
  };
}

// ============================================================================
// ENGINE 7 — EU AI Act Art. 50 Provenance Mask & Evidence Dossier
// ============================================================================

export type SectionAuthorshipKind = 'human' | 'ai' | 'mixed_human_reviewed';

export interface SectionAuthorshipInput {
  readonly entryId: string;
  readonly sectionId: string;
  readonly sectionTitle: string;
  readonly authorship: SectionAuthorshipKind;
  readonly characterCount: number;
  readonly recordedAtIso: string;
  readonly authorOrReviewerId: string;
  readonly modelIdentifier?: string;
  readonly rawPrompt?: string; // ALWAYS stripped before persistence/emission!
}

export interface SanitizedAuthorshipLogEntry {
  readonly entryId: string;
  readonly sectionId: string;
  readonly sectionTitle: string;
  readonly authorship: SectionAuthorshipKind;
  readonly characterCount: number;
  readonly recordedAtIso: string;
  readonly authorOrReviewerId: string;
  readonly modelIdentifier: string | null;
  readonly promptStripped: boolean;
  readonly prevEntrySha256: string | null;
  readonly entrySha256: string;
}

export interface EvidenceClaimInput {
  readonly claimId: string;
  readonly claimStatement: string;
  readonly requirementRef?: string;
  readonly calculationRef?: string;
  readonly evidenceHash?: string;
  readonly rtSignatureRef?: string;
}

export type EvidenceMissingLinkKind = 'requirement' | 'calculation' | 'evidence' | 'rt_signature';

export interface CompiledEvidenceClaimRow {
  readonly claimId: string;
  readonly claimStatement: string;
  readonly requirementRef: string | null;
  readonly calculationRef: string | null;
  readonly evidenceHash: string | null;
  readonly rtSignatureRef: string | null;
  readonly status: 'verified_complete' | 'gap';
  readonly missingLinks: readonly EvidenceMissingLinkKind[];
}

export interface EuAiActArt50Metadata {
  readonly schema: 'ecbyts.c2pa.eu-ai-act-art50/1.0';
  readonly documentId: string;
  readonly compiledAtIso: string;
  readonly disclosureRequired: boolean;
  readonly machineReadableLabel: string;
  readonly humanPct: number;
  readonly reviewedPct: number;
  readonly aiOnlyPct: number;
  readonly modelsDisclosed: readonly string[];
  readonly promptsStrippedCount: number;
  readonly rawPromptRetained: false;
  readonly logChainHeadSha256: string;
}

export interface AiHumanProvenanceAndDossierInput {
  readonly documentId: string;
  readonly compiledAtIso: string;
  readonly authorshipLog: readonly SectionAuthorshipInput[];
  readonly claims: readonly EvidenceClaimInput[];
}

export interface AiHumanProvenanceAndDossierResult {
  readonly sanitizedLog: readonly SanitizedAuthorshipLogEntry[];
  readonly humanPct: number;
  readonly reviewedPct: number;
  readonly aiOnlyPct: number;
  readonly totalCharacters: number;
  readonly promptsStrippedCount: number;
  readonly euAiActArt50Metadata: EuAiActArt50Metadata;
  readonly euAiActArt50Json: string;
  readonly evidenceDossier: {
    readonly items: readonly CompiledEvidenceClaimRow[];
    readonly totalClaims: number;
    readonly completeClaims: number;
    readonly gapClaims: number;
    readonly completenessPct: number;
    readonly dossierReadyForSubmission: boolean;
  };
}

export function compileAiHumanProvenanceMaskAndDossier(
  input: AiHumanProvenanceAndDossierInput,
): AiHumanProvenanceAndDossierResult {
  const sanitizedLog: SanitizedAuthorshipLogEntry[] = [];
  const modelsSet = new Set<string>();
  let promptsStrippedCount = 0;
  let humanChars = 0;
  let reviewedChars = 0;
  let aiOnlyChars = 0;
  let prevHash: string | null = null;

  for (const entry of input.authorshipLog) {
    const chars = Math.max(0, Math.floor(Number.isFinite(entry.characterCount) ? entry.characterCount : 0));
    const hadPrompt = typeof entry.rawPrompt === 'string' && entry.rawPrompt.length > 0;
    if (hadPrompt) promptsStrippedCount += 1;

    const modelId =
      typeof entry.modelIdentifier === 'string' && entry.modelIdentifier.trim().length > 0
        ? entry.modelIdentifier.trim()
        : null;
    if (modelId !== null) modelsSet.add(modelId);

    if (entry.authorship === 'human') humanChars += chars;
    else if (entry.authorship === 'mixed_human_reviewed') reviewedChars += chars;
    else aiOnlyChars += chars;

    const entrySha256 = sha256HexSync(
      canonicalizeValue({
        entryId: entry.entryId,
        sectionId: entry.sectionId,
        sectionTitle: entry.sectionTitle,
        authorship: entry.authorship,
        characterCount: chars,
        recordedAtIso: entry.recordedAtIso,
        authorOrReviewerId: entry.authorOrReviewerId,
        modelIdentifier: modelId,
        promptStripped: hadPrompt,
        prevEntrySha256: prevHash,
      }),
    );

    sanitizedLog.push({
      entryId: entry.entryId,
      sectionId: entry.sectionId,
      sectionTitle: entry.sectionTitle,
      authorship: entry.authorship,
      characterCount: chars,
      recordedAtIso: entry.recordedAtIso,
      authorOrReviewerId: entry.authorOrReviewerId,
      modelIdentifier: modelId,
      promptStripped: hadPrompt,
      prevEntrySha256: prevHash,
      entrySha256,
    });
    prevHash = entrySha256;
  }

  const totalCharacters = humanChars + reviewedChars + aiOnlyChars;
  let humanPct = 0;
  let reviewedPct = 0;
  let aiOnlyPct = 0;

  if (totalCharacters > 0) {
    humanPct = Number(((humanChars / totalCharacters) * 100).toFixed(2));
    reviewedPct = Number(((reviewedChars / totalCharacters) * 100).toFixed(2));
    aiOnlyPct = Number((100 - humanPct - reviewedPct).toFixed(2));
    if (aiOnlyPct < 0) aiOnlyPct = 0;
  }

  const disclosureRequired = aiOnlyChars > 0 || reviewedChars > 0;
  const logChainHeadSha256 = prevHash ?? sha256HexSync('empty-authorship-log');

  const euAiActArt50Metadata: EuAiActArt50Metadata = {
    schema: 'ecbyts.c2pa.eu-ai-act-art50/1.0',
    documentId: input.documentId,
    compiledAtIso: input.compiledAtIso,
    disclosureRequired,
    machineReadableLabel: disclosureRequired
      ? 'AI-assisted technical content — EU AI Act Art. 50 transparency disclosure'
      : 'Human-authored technical content — zero AI generation',
    humanPct,
    reviewedPct,
    aiOnlyPct,
    modelsDisclosed: [...modelsSet].sort(),
    promptsStrippedCount,
    rawPromptRetained: false,
    logChainHeadSha256,
  };

  const compiledClaims: CompiledEvidenceClaimRow[] = [];
  let completeClaims = 0;
  let gapClaims = 0;

  for (const c of input.claims) {
    const req = c.requirementRef?.trim() || null;
    const calc = c.calculationRef?.trim() || null;
    const ev = c.evidenceHash?.trim() || null;
    const rt = c.rtSignatureRef?.trim() || null;

    const missingLinks: EvidenceMissingLinkKind[] = [];
    if (!req) missingLinks.push('requirement');
    if (!calc) missingLinks.push('calculation');
    if (!ev) missingLinks.push('evidence');
    if (!rt) missingLinks.push('rt_signature');

    const status: 'verified_complete' | 'gap' = missingLinks.length === 0 ? 'verified_complete' : 'gap';
    if (status === 'verified_complete') completeClaims += 1;
    else gapClaims += 1;

    compiledClaims.push({
      claimId: c.claimId,
      claimStatement: c.claimStatement,
      requirementRef: req,
      calculationRef: calc,
      evidenceHash: ev,
      rtSignatureRef: rt,
      status,
      missingLinks,
    });
  }

  const totalClaims = compiledClaims.length;
  const completenessPct =
    totalClaims > 0 ? Number(((completeClaims / totalClaims) * 100).toFixed(2)) : 0;

  return {
    sanitizedLog,
    humanPct,
    reviewedPct,
    aiOnlyPct,
    totalCharacters,
    promptsStrippedCount,
    euAiActArt50Metadata,
    euAiActArt50Json: JSON.stringify(euAiActArt50Metadata, null, 2),
    evidenceDossier: {
      items: compiledClaims,
      totalClaims,
      completeClaims,
      gapClaims,
      completenessPct,
      dossierReadyForSubmission: totalClaims > 0 && gapClaims === 0,
    },
  };
}

// ============================================================================
// ENGINE 8 — Declarative ProcessRecipe Compiler (ProcessRecipe -> TwinProjectSnapshot)
// ============================================================================

export type ProductionBasis = 'per_t_rom' | 'per_t_product' | 'per_mwh' | 'per_unit';

export interface DatedFxRate {
  readonly fromCurrency: string;
  readonly toCurrency: string;
  readonly rate: number;
  readonly datedIso: string;
}

export interface RecipeStreamItem {
  readonly name: string;
  readonly quantity: number;
  readonly unit: string;
  readonly productionBasis?: ProductionBasis;
  readonly costCents?: bigint;
  readonly currencyCode?: string;
}

export interface RecipeEmissionItem {
  readonly id: string;
  readonly scope: 1 | 2 | 3;
  readonly category: string;
  readonly quantity: number;
  readonly unit: string;
  readonly emissionFactorKgCo2ePerUnit: number;
  readonly productionBasis?: ProductionBasis;
}

export interface RecipeUnitOperation {
  readonly unitId: string;
  readonly name: string;
  readonly family: TwinElementFamily;
  readonly partitionId?: string;
  readonly position: SpatialPoint3D;
  readonly dimensions: { readonly width: number; readonly depth: number; readonly height: number };
  readonly productionBasis: ProductionBasis;
  readonly throughput: number;
  readonly inputs: readonly RecipeStreamItem[];
  readonly outputs: readonly RecipeStreamItem[];
  readonly emissions: readonly RecipeEmissionItem[];
  readonly lcaStage?: LcaStageInput & { readonly productionBasis?: ProductionBasis };
}

export interface ProcessRecipe {
  readonly recipeId: string;
  readonly title: string;
  readonly vertical: VerticalDomainId;
  readonly crsEpsg: number;
  readonly updatedAtIso: string;
  readonly productionBasis: ProductionBasis;
  readonly reportingCurrency: string;
  readonly fxRates?: readonly DatedFxRate[];
  readonly units: readonly RecipeUnitOperation[];
  readonly observations?: readonly AnalyticalObservation[];
}

export type ProcessRecipeCompileResult =
  | {
      readonly ok: true;
      readonly snapshot: TwinProjectSnapshot;
      readonly productionBasis: ProductionBasis;
      readonly reportingCurrency: string;
      readonly totalInputCostCents: bigint;
      readonly formattedTotalInputCost: string;
      readonly totalInputMassUnits: number;
      readonly totalOutputMassUnits: number;
      readonly recipeDigestSha256: string;
    }
  | {
      readonly ok: false;
      readonly errorCode:
        | 'EMPTY_RECIPE_UNITS'
        | 'INVALID_CRS_OR_CURRENCY'
        | 'INVALID_UNIT_GEOMETRY'
        | 'PRODUCTION_BASIS_MISMATCH'
        | 'MISSING_DATED_FX_RATE';
      readonly violations: readonly string[];
    };

function convertCentsWithDatedFx(
  amountCents: bigint,
  fromCurrency: string,
  toCurrency: string,
  fxRates: readonly DatedFxRate[],
): { readonly ok: true; readonly convertedCents: bigint } | { readonly ok: false; readonly reason: string } {
  const from = fromCurrency.trim().toUpperCase();
  const to = toCurrency.trim().toUpperCase();
  if (from === to) {
    return { ok: true, convertedCents: amountCents };
  }
  const match = fxRates.find(
    (fx) =>
      fx.fromCurrency.trim().toUpperCase() === from &&
      fx.toCurrency.trim().toUpperCase() === to &&
      Number.isFinite(fx.rate) &&
      fx.rate > 0 &&
      /^\d{4}-\d{2}-\d{2}/.test(fx.datedIso),
  );
  if (!match) {
    return {
      ok: false,
      reason: `Taxa de câmbio datada ausente para conversão ${from} -> ${to}.`,
    };
  }
  const rateScaled = BigInt(Math.round(match.rate * 1_000_000));
  const converted = (amountCents * rateScaled + 500_000n) / 1_000_000n;
  return { ok: true, convertedCents: converted };
}

export function compileDeclarativeProcessRecipe(recipe: ProcessRecipe): ProcessRecipeCompileResult {
  if (recipe.units.length === 0) {
    return {
      ok: false,
      errorCode: 'EMPTY_RECIPE_UNITS',
      violations: ['Receita de processo requer ao menos uma operação unitária.'],
    };
  }

  const reportingCurrency = recipe.reportingCurrency.trim().toUpperCase();
  if (!isIso4217Code(reportingCurrency) || recipe.crsEpsg < 1000 || recipe.crsEpsg > 99999) {
    return {
      ok: false,
      errorCode: 'INVALID_CRS_OR_CURRENCY',
      violations: [
        `Moeda ISO 4217 (${recipe.reportingCurrency}) ou CRS EPSG (${recipe.crsEpsg}) inválido.`,
      ],
    };
  }

  const basisViolations: string[] = [];
  const fxViolations: string[] = [];
  const geometryViolations: string[] = [];
  const fxRates = recipe.fxRates ?? [];

  const elements: TwinElement[] = [];
  const ghgInputs: GhgActivityInput[] = [];
  const lcaInputs: LcaStageInput[] = [];

  let totalInputCostCents = 0n;
  let totalInputMassUnits = 0;
  let totalOutputMassUnits = 0;

  for (const u of recipe.units) {
    if (
      u.dimensions.width <= 0 ||
      u.dimensions.depth <= 0 ||
      u.dimensions.height <= 0 ||
      !Number.isFinite(u.throughput) ||
      u.throughput <= 0
    ) {
      geometryViolations.push(`Unidade "${u.unitId}" possui dimensões ou vazão não positivas.`);
    }

    if (u.productionBasis !== recipe.productionBasis) {
      basisViolations.push(
        `Unidade "${u.unitId}" declara base "${u.productionBasis}", incompatível com a base da receita "${recipe.productionBasis}".`,
      );
    }

    for (const inp of u.inputs) {
      if (inp.productionBasis !== undefined && inp.productionBasis !== recipe.productionBasis) {
        basisViolations.push(
          `Insumo "${inp.name}" em "${u.unitId}" mistura base "${inp.productionBasis}" com "${recipe.productionBasis}".`,
        );
      }
      if (Number.isFinite(inp.quantity) && inp.quantity > 0) {
        totalInputMassUnits += inp.quantity;
      }
      if (inp.costCents !== undefined && inp.costCents > 0n) {
        const streamCurrency = inp.currencyCode ?? reportingCurrency;
        const conv = convertCentsWithDatedFx(inp.costCents, streamCurrency, reportingCurrency, fxRates);
        if (!conv.ok) {
          fxViolations.push(`Insumo "${inp.name}" em "${u.unitId}": ${conv.reason}`);
        } else {
          totalInputCostCents += conv.convertedCents;
        }
      }
    }

    for (const out of u.outputs) {
      if (out.productionBasis !== undefined && out.productionBasis !== recipe.productionBasis) {
        basisViolations.push(
          `Saída "${out.name}" em "${u.unitId}" mistura base "${out.productionBasis}" com "${recipe.productionBasis}".`,
        );
      }
      if (Number.isFinite(out.quantity) && out.quantity > 0) {
        totalOutputMassUnits += out.quantity;
      }
    }

    for (const em of u.emissions) {
      if (em.productionBasis !== undefined && em.productionBasis !== recipe.productionBasis) {
        basisViolations.push(
          `Emissão "${em.id}" em "${u.unitId}" mistura base "${em.productionBasis}" com "${recipe.productionBasis}".`,
        );
      }
      ghgInputs.push({
        id: em.id,
        scope: em.scope,
        category: em.category,
        quantity: em.quantity,
        unit: em.unit,
        emissionFactorKgCo2ePerUnit: em.emissionFactorKgCo2ePerUnit,
      });
    }

    if (u.lcaStage) {
      if (
        u.lcaStage.productionBasis !== undefined &&
        u.lcaStage.productionBasis !== recipe.productionBasis
      ) {
        basisViolations.push(
          `Etapa ACV "${u.lcaStage.stageName}" em "${u.unitId}" mistura base "${u.lcaStage.productionBasis}" com "${recipe.productionBasis}".`,
        );
      }
      lcaInputs.push({
        stageName: u.lcaStage.stageName,
        massKg: u.lcaStage.massKg,
        gwpKgCo2ePerKg: u.lcaStage.gwpKgCo2ePerKg,
        waterLitersPerKg: u.lcaStage.waterLitersPerKg,
        energyMjPerKg: u.lcaStage.energyMjPerKg,
      });
    }

    elements.push({
      id: u.unitId,
      partitionId: u.partitionId ?? `part-${recipe.recipeId}`,
      family: u.family,
      label: u.name,
      position: { ...u.position },
      dimensions: { ...u.dimensions },
      attributes: {
        productionBasis: u.productionBasis,
        throughput: u.throughput,
        inputStreamCount: u.inputs.length,
        outputStreamCount: u.outputs.length,
        recipeId: recipe.recipeId,
      },
    });
  }

  if (basisViolations.length > 0) {
    return { ok: false, errorCode: 'PRODUCTION_BASIS_MISMATCH', violations: basisViolations };
  }
  if (fxViolations.length > 0) {
    return { ok: false, errorCode: 'MISSING_DATED_FX_RATE', violations: fxViolations };
  }
  if (geometryViolations.length > 0) {
    return { ok: false, errorCode: 'INVALID_UNIT_GEOMETRY', violations: geometryViolations };
  }

  const snapshot: TwinProjectSnapshot = {
    projectId: `recipe-${recipe.recipeId}`,
    title: recipe.title,
    vertical: recipe.vertical,
    crsEpsg: recipe.crsEpsg,
    updatedAtIso: recipe.updatedAtIso,
    elements,
    observations: recipe.observations ? [...recipe.observations] : [],
    conditions: [],
    ghgInputs,
    lcaInputs,
  };

  return {
    ok: true,
    snapshot,
    productionBasis: recipe.productionBasis,
    reportingCurrency,
    totalInputCostCents,
    formattedTotalInputCost: formatBigIntCents(totalInputCostCents, reportingCurrency),
    totalInputMassUnits: Number(totalInputMassUnits.toFixed(4)),
    totalOutputMassUnits: Number(totalOutputMassUnits.toFixed(4)),
    recipeDigestSha256: sha256HexSync(canonicalizeValue(snapshot)),
  };
}

// ============================================================================
// ENGINE 9 — Inverted Openness Pricing & Multi-Hop ForkedFrom Royalty Cascade
// ============================================================================

export interface InvertedOpennessInput {
  readonly restrictedSlicesCount: number;
  readonly restrictedDateWindowsCount: number;
  readonly restrictedSectionsCount: number;
  readonly currencyCode?: string;
  readonly baseRestrictedTierCents?: bigint;
  readonly perRestrictionUnitCents?: bigint;
}

export interface InvertedOpennessVerdict {
  readonly isFullyOpen: boolean;
  readonly tier: 'open_public_free' | 'pro_restricted' | 'enterprise_restricted';
  readonly totalRestrictedItems: number;
  readonly feeCents: bigint;
  readonly formattedFee: string;
  readonly eisTransparencyBoost: number; // 0.00..1.00 (1.00 = max boost for 100% open)
  readonly rationalePtBr: string;
}

export interface RoyaltyLineageNode {
  readonly nodeId: string;
  readonly ownerId: string;
  readonly forkedFromNodeId: string | null;
  readonly upstreamShareBps?: number; // default 2500 (25% passed upstream to parent)
}

export interface LineageRoyaltyCascadeInput {
  readonly grossAmountCents: bigint;
  readonly currencyCode: string;
  readonly platformFeeBps: number; // e.g., 1500 = 15%
  readonly leafNodeId: string;
  readonly nodes: readonly RoyaltyLineageNode[];
}

export interface RoyaltyPayoutItem {
  readonly recipientId: string;
  readonly role: 'platform' | 'leaf_creator' | 'ancestor_creator';
  readonly hopDepth: number;
  readonly amountCents: bigint;
  readonly formattedAmount: string;
}

export type LineageRoyaltyCascadeResult =
  | {
      readonly ok: true;
      readonly currencyCode: string;
      readonly grossAmountCents: bigint;
      readonly platformFeeCents: bigint;
      readonly creatorPoolCents: bigint;
      readonly lineagePath: readonly string[];
      readonly payouts: readonly RoyaltyPayoutItem[];
      readonly exactConservationVerified: true;
    }
  | {
      readonly ok: false;
      readonly errorCode:
        | 'ROYALTY_LINEAGE_CYCLE_DETECTED'
        | 'LINEAGE_NODE_NOT_FOUND'
        | 'INVALID_ROYALTY_PARAMETERS';
      readonly message: string;
      readonly cyclePath?: readonly string[];
    };

export interface InvertedOpennessAndRoyaltiesInput {
  readonly openness: InvertedOpennessInput;
  readonly royalties: LineageRoyaltyCascadeInput;
}

export interface InvertedOpennessAndRoyaltiesResult {
  readonly openness: InvertedOpennessVerdict;
  readonly royalties: LineageRoyaltyCascadeResult;
}

export function evaluateInvertedOpennessAndLineageRoyalties(
  input: InvertedOpennessAndRoyaltiesInput,
): InvertedOpennessAndRoyaltiesResult {
  // Part A: Inverted Openness Classifier
  const slices = Math.max(0, Math.floor(input.openness.restrictedSlicesCount));
  const dates = Math.max(0, Math.floor(input.openness.restrictedDateWindowsCount));
  const sections = Math.max(0, Math.floor(input.openness.restrictedSectionsCount));
  const totalRestrictedItems = slices + dates + sections;
  const openCurrency = (input.openness.currencyCode ?? 'USD').trim().toUpperCase();
  const baseFee = input.openness.baseRestrictedTierCents ?? 4_900n;
  const perUnitFee = input.openness.perRestrictionUnitCents ?? 1_500n;

  let openness: InvertedOpennessVerdict;
  if (totalRestrictedItems === 0) {
    openness = {
      isFullyOpen: true,
      tier: 'open_public_free',
      totalRestrictedItems: 0,
      feeCents: 0n,
      formattedFee: formatBigIntCents(0n, openCurrency),
      eisTransparencyBoost: 1,
      rationalePtBr:
        'Publicação 100% aberta: custo $0 gratuito + bônus máximo de transparência EIS (+1.00).',
    };
  } else {
    const feeCents = baseFee + perUnitFee * BigInt(totalRestrictedItems);
    const tier: InvertedOpennessVerdict['tier'] =
      totalRestrictedItems >= 5 ? 'enterprise_restricted' : 'pro_restricted';
    const eisTransparencyBoost = Number(Math.max(0, 1 - totalRestrictedItems * 0.2).toFixed(2));
    openness = {
      isFullyOpen: false,
      tier,
      totalRestrictedItems,
      feeCents,
      formattedFee: formatBigIntCents(feeCents, openCurrency),
      eisTransparencyBoost,
      rationalePtBr: `Faixa paga (${tier}) aplicada por ${totalRestrictedItems} restrição(ões) de camadas/datas/seções.`,
    };
  }

  // Part B: Multi-Hop ForkedFrom Royalty Cascade with Fail-Closed Cycle Detection
  const r = input.royalties;
  const rCurrency = r.currencyCode.trim().toUpperCase();
  if (
    !isIso4217Code(rCurrency) ||
    r.grossAmountCents < 0n ||
    !Number.isInteger(r.platformFeeBps) ||
    r.platformFeeBps < 0 ||
    r.platformFeeBps > 5_000
  ) {
    return {
      openness,
      royalties: {
        ok: false,
        errorCode: 'INVALID_ROYALTY_PARAMETERS',
        message: 'Parâmetros de royalty inválidos (moeda ISO 4217, valor >= 0 ou taxa plataforma 0..5000 bps).',
      },
    };
  }

  const nodeMap = new Map<string, RoyaltyLineageNode>();
  for (const n of r.nodes) {
    nodeMap.set(n.nodeId, n);
  }

  const chain: RoyaltyLineageNode[] = [];
  const visited = new Set<string>();
  const pathIds: string[] = [];
  let cursorId: string | null = r.leafNodeId;

  while (cursorId !== null) {
    if (visited.has(cursorId)) {
      return {
        openness,
        royalties: {
          ok: false,
          errorCode: 'ROYALTY_LINEAGE_CYCLE_DETECTED',
          message: `Ciclo detectado na linhagem forkedFrom envolvendo nó "${cursorId}".`,
          cyclePath: [...pathIds, cursorId],
        },
      };
    }
    const node = nodeMap.get(cursorId);
    if (!node) {
      return {
        openness,
        royalties: {
          ok: false,
          errorCode: 'LINEAGE_NODE_NOT_FOUND',
          message: `Nó de linhagem "${cursorId}" não encontrado no grafo.`,
        },
      };
    }
    visited.add(cursorId);
    pathIds.push(cursorId);
    chain.push(node);
    cursorId = node.forkedFromNodeId;
  }

  const platformFeeCents = (r.grossAmountCents * BigInt(r.platformFeeBps)) / 10_000n;
  const creatorPoolCents = r.grossAmountCents - platformFeeCents;

  const payouts: RoyaltyPayoutItem[] = [
    {
      recipientId: 'platform:ecbyts',
      role: 'platform',
      hopDepth: -1,
      amountCents: platformFeeCents,
      formattedAmount: formatBigIntCents(platformFeeCents, rCurrency),
    },
  ];

  let remainingPool = creatorPoolCents;
  for (let i = 0; i < chain.length; i += 1) {
    const node = chain[i];
    if (!node) continue;
    const isRoot = i === chain.length - 1;
    let keepCents: bigint;
    if (isRoot) {
      keepCents = remainingPool;
      remainingPool = 0n;
    } else {
      const shareBps = Math.max(0, Math.min(5_000, Math.floor(node.upstreamShareBps ?? 2_500)));
      const passUpstream = (remainingPool * BigInt(shareBps)) / 10_000n;
      keepCents = remainingPool - passUpstream;
      remainingPool = passUpstream;
    }

    payouts.push({
      recipientId: node.ownerId,
      role: i === 0 ? 'leaf_creator' : 'ancestor_creator',
      hopDepth: i,
      amountCents: keepCents,
      formattedAmount: formatBigIntCents(keepCents, rCurrency),
    });
  }

  return {
    openness,
    royalties: {
      ok: true,
      currencyCode: rCurrency,
      grossAmountCents: r.grossAmountCents,
      platformFeeCents,
      creatorPoolCents,
      lineagePath: pathIds,
      payouts,
      exactConservationVerified: true,
    },
  };
}

// ============================================================================
// ENGINE 10A — Distribution-Free Split Conformal Prediction Interval
// ============================================================================

export interface SplitConformalInput {
  readonly pointPrediction: number;
  readonly calibrationResiduals: readonly number[];
  readonly alpha?: number; // default 0.10 => 90% coverage guarantee
  readonly lowerFloor?: number; // e.g., 0 for non-negative physical concentrations
}

export type SplitConformalResult =
  | {
      readonly ok: true;
      readonly pointPrediction: number;
      readonly alpha: number;
      readonly targetCoverage: number;
      readonly calibrationCount: number;
      readonly quantileRankIndex: number;
      readonly finiteSampleAchievable: boolean;
      readonly qHat: number;
      readonly lowerBound: number;
      readonly upperBound: number;
    }
  | {
      readonly ok: false;
      readonly errorCode: 'EMPTY_CALIBRATION_SET' | 'INVALID_ALPHA_OR_PREDICTION';
      readonly message: string;
    };

export function computeSplitConformalInterval(input: SplitConformalInput): SplitConformalResult {
  const alpha = input.alpha ?? 0.1;
  if (
    !Number.isFinite(input.pointPrediction) ||
    !Number.isFinite(alpha) ||
    alpha <= 0 ||
    alpha >= 1
  ) {
    return {
      ok: false,
      errorCode: 'INVALID_ALPHA_OR_PREDICTION',
      message: 'Predição pontual finita e alpha estritamente em (0, 1) são obrigatórios.',
    };
  }

  const absResiduals = input.calibrationResiduals
    .filter((v) => Number.isFinite(v))
    .map((v) => Math.abs(v))
    .sort((a, b) => a - b);

  const n = absResiduals.length;
  if (n === 0) {
    return {
      ok: false,
      errorCode: 'EMPTY_CALIBRATION_SET',
      message: 'Conjunto de calibração vazio; impossível computar intervalo conformal.',
    };
  }

  const rankK = Math.ceil((n + 1) * (1 - alpha));
  const finiteSampleAchievable = rankK <= n;

  if (!finiteSampleAchievable) {
    return {
      ok: true,
      pointPrediction: input.pointPrediction,
      alpha,
      targetCoverage: Number((1 - alpha).toFixed(6)),
      calibrationCount: n,
      quantileRankIndex: rankK,
      finiteSampleAchievable: false,
      qHat: Number.POSITIVE_INFINITY,
      lowerBound: input.lowerFloor ?? Number.NEGATIVE_INFINITY,
      upperBound: Number.POSITIVE_INFINITY,
    };
  }

  const qHat = absResiduals[Math.max(0, rankK - 1)] ?? 0;
  const rawLower = input.pointPrediction - qHat;
  const lowerBound =
    input.lowerFloor !== undefined ? Math.max(input.lowerFloor, rawLower) : rawLower;
  const upperBound = input.pointPrediction + qHat;

  return {
    ok: true,
    pointPrediction: input.pointPrediction,
    alpha,
    targetCoverage: Number((1 - alpha).toFixed(6)),
    calibrationCount: n,
    quantileRankIndex: rankK,
    finiteSampleAchievable: true,
    qHat: Number(qHat.toFixed(6)),
    lowerBound: Number(lowerBound.toFixed(6)),
    upperBound: Number(upperBound.toFixed(6)),
  };
}

// ============================================================================
// ENGINE 10B — 3-Step CES/ROC Monitoring Frequency Recommendation
// ============================================================================

export type MonitoringFrequencyTier = 'quarterly' | 'semiannual' | 'annual';

export interface CesRocMonitoringInput {
  readonly concentrationRatioToLimit: number;
  readonly trendSlopePctPerYear: number;
  readonly consecutiveCompliantCampaigns: number;
  readonly receptorProximityHigh?: boolean;
}

export interface CesRocMonitoringResult {
  readonly frequency: MonitoringFrequencyTier;
  readonly intervalMonths: 3 | 6 | 12;
  readonly stepsTrace: readonly [string, string, string];
  readonly rationalePtBr: string;
}

export function recommendMonitoringFrequencyCesRoc(
  input: CesRocMonitoringInput,
): CesRocMonitoringResult {
  const ratio = Number.isFinite(input.concentrationRatioToLimit)
    ? Math.max(0, input.concentrationRatioToLimit)
    : 0;
  const slope = Number.isFinite(input.trendSlopePctPerYear) ? input.trendSlopePctPerYear : 0;
  const streak = Math.max(0, Math.floor(input.consecutiveCompliantCampaigns));
  const nearReceptor = input.receptorProximityHigh === true;

  const step1 = `Passo 1 (Magnitude C/Limite): razão=${ratio.toFixed(2)} ${ratio >= 1 ? '>= 1.0 (crítico)' : ratio >= 0.5 ? 'em [0.5, 1.0) (alerta)' : '< 0.5 (baixo)'}`;
  const step2 = `Passo 2 (Taxa de Mudança ROC): tendência=${slope >= 0 ? '+' : ''}${slope.toFixed(1)}%/ano`;
  const step3 = `Passo 3 (Estabilidade Histórica & Receptor): ${streak} campanha(s) conforme(s) consecutiva(s), receptor sensível=${nearReceptor ? 'ALTO' : 'normal'}`;

  if (ratio >= 1 || slope > 10 || (nearReceptor && ratio >= 0.5)) {
    return {
      frequency: 'quarterly',
      intervalMonths: 3,
      stepsTrace: [step1, step2, step3],
      rationalePtBr:
        'Frequência TRIMESTRAL recomendada por excedência ativa, tendência ascendente acelerada (> +10%/ano) ou proximidade de receptor sensível.',
    };
  }

  if (ratio >= 0.5 || Math.abs(slope) > 5 || streak < 4 || nearReceptor) {
    return {
      frequency: 'semiannual',
      intervalMonths: 6,
      stepsTrace: [step1, step2, step3],
      rationalePtBr:
        'Frequência SEMESTRAL recomendada em regime de transição/alerta moderado até consolidar ao menos 4 campanhas conformes estáveis.',
    };
  }

  return {
    frequency: 'annual',
    intervalMonths: 12,
    stepsTrace: [step1, step2, step3],
    rationalePtBr:
      'Frequência ANUAL (otimização CES/ROC) suportada por baixa razão (< 0,5), tendência controlada e histórico estável (>= 4 campanhas conformes).',
  };
}

// ============================================================================
// ENGINE 10C — Marginal Abatement Cost (MAC) Curve (Cheapest-First)
// ============================================================================

export interface MacMeasureInput {
  readonly measureId: string;
  readonly name: string;
  readonly annualAbatementUnits: number;
  readonly annualNetCostCents: bigint;
}

export interface MacCurveInput {
  readonly currencyCode: string;
  readonly abatementUnitLabel: string;
  readonly measures: readonly MacMeasureInput[];
  readonly budgetCapCents?: bigint;
}

export interface MacCurvePoint {
  readonly rank: number;
  readonly measureId: string;
  readonly name: string;
  readonly annualAbatementUnits: number;
  readonly annualNetCostCents: bigint;
  readonly costPerUnitAbatedMajor: number;
  readonly cumulativeAbatementStart: number;
  readonly cumulativeAbatementEnd: number;
  readonly cumulativeCostCents: bigint;
  readonly withinBudget: boolean;
}

export interface MacCurveResult {
  readonly currencyCode: string;
  readonly abatementUnitLabel: string;
  readonly curve: readonly MacCurvePoint[];
  readonly rejectedMeasureIds: readonly string[];
  readonly totalAbatementUnits: number;
  readonly totalNetCostCents: bigint;
  readonly formattedTotalNetCost: string;
  readonly negativeCostWinWinCount: number;
}

export function buildMacAbatementCurve(input: MacCurveInput): MacCurveResult {
  const currency = isIso4217Code(input.currencyCode.trim().toUpperCase())
    ? input.currencyCode.trim().toUpperCase()
    : 'USD';

  const rejectedMeasureIds: string[] = [];
  const validWithUnitCost: {
    readonly item: MacMeasureInput;
    readonly costPerUnitMajor: number;
  }[] = [];

  for (const m of input.measures) {
    if (!Number.isFinite(m.annualAbatementUnits) || m.annualAbatementUnits <= 0) {
      rejectedMeasureIds.push(m.measureId);
      continue;
    }
    const costPerUnitMajor = Number(m.annualNetCostCents) / 100 / m.annualAbatementUnits;
    validWithUnitCost.push({ item: m, costPerUnitMajor });
  }

  validWithUnitCost.sort((a, b) => {
    if (a.costPerUnitMajor !== b.costPerUnitMajor) {
      return a.costPerUnitMajor - b.costPerUnitMajor;
    }
    return a.item.measureId.localeCompare(b.item.measureId);
  });

  let cumulativeAbatement = 0;
  let cumulativeCostCents = 0n;
  let negativeCostWinWinCount = 0;

  const curve: readonly MacCurvePoint[] = validWithUnitCost.map((entry, idx) => {
    const startAb = cumulativeAbatement;
    cumulativeAbatement += entry.item.annualAbatementUnits;
    cumulativeCostCents += entry.item.annualNetCostCents;
    if (entry.costPerUnitMajor < 0) negativeCostWinWinCount += 1;

    const withinBudget =
      input.budgetCapCents === undefined || cumulativeCostCents <= input.budgetCapCents;

    return {
      rank: idx + 1,
      measureId: entry.item.measureId,
      name: entry.item.name,
      annualAbatementUnits: entry.item.annualAbatementUnits,
      annualNetCostCents: entry.item.annualNetCostCents,
      costPerUnitAbatedMajor: Number(entry.costPerUnitMajor.toFixed(4)),
      cumulativeAbatementStart: Number(startAb.toFixed(4)),
      cumulativeAbatementEnd: Number(cumulativeAbatement.toFixed(4)),
      cumulativeCostCents,
      withinBudget,
    };
  });

  return {
    currencyCode: currency,
    abatementUnitLabel: input.abatementUnitLabel,
    curve,
    rejectedMeasureIds,
    totalAbatementUnits: Number(cumulativeAbatement.toFixed(4)),
    totalNetCostCents: cumulativeCostCents,
    formattedTotalNetCost: formatBigIntCents(cumulativeCostCents, currency),
    negativeCostWinWinCount,
  };
}

// ============================================================================
// ENGINE 10D — Portable Element Clipboard Codec (ECBT-ELEMENT//v1//<base64>)
// ============================================================================

export const PORTABLE_ELEMENT_PREFIX = 'ECBT-ELEMENT//v1//';

const ALLOWED_ELEMENT_FAMILIES = new Set<TwinElementFamily>([
  'monitoring_well',
  'soil_stratum',
  'contaminant_plume',
  'engineered_structure',
  'emission_source',
  'iot_sensor',
  'sensitive_receptor',
  'water_body',
]);

const FORBIDDEN_OBJECT_KEYS = new Set<string>(['__proto__', 'constructor', 'prototype']);

export interface PortableElementMetadata {
  readonly sourceProjectId?: string;
  readonly crsEpsg?: number;
  readonly exportedAtIso?: string;
}

export type PortableElementDecodeResult =
  | {
      readonly ok: true;
      readonly element: TwinElement;
      readonly metadata: PortableElementMetadata;
      readonly checksumSha256: string;
    }
  | {
      readonly ok: false;
      readonly errorCode:
        | 'INVALID_PREFIX'
        | 'INVALID_BASE64'
        | 'INVALID_JSON_ENVELOPE'
        | 'CHECKSUM_MISMATCH'
        | 'INVALID_ELEMENT_SCHEMA';
      readonly message: string;
    };

export function encodePortableElementTransfer(
  element: TwinElement,
  metadata: PortableElementMetadata = {},
): string {
  const payloadBody = {
    element,
    metadata,
  };
  const checksumSha256 = sha256HexSync(canonicalizeValue(payloadBody));
  const envelope = {
    schema: 'ecbt.portable-element/1.0',
    checksumSha256,
    element,
    metadata,
  };
  const b64 = encodeUtf8ToBase64(JSON.stringify(envelope));
  return `${PORTABLE_ELEMENT_PREFIX}${b64}`;
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function decodePortableElementTransfer(encoded: string): PortableElementDecodeResult {
  const trimmed = encoded.trim();
  if (!trimmed.startsWith(PORTABLE_ELEMENT_PREFIX)) {
    return {
      ok: false,
      errorCode: 'INVALID_PREFIX',
      message: `Prefixo obrigatório "${PORTABLE_ELEMENT_PREFIX}" ausente.`,
    };
  }

  const b64 = trimmed.slice(PORTABLE_ELEMENT_PREFIX.length);
  const decodedJson = decodeBase64ToUtf8(b64);
  if (decodedJson === null) {
    return {
      ok: false,
      errorCode: 'INVALID_BASE64',
      message: 'Carga Base64 inválida ou corrompida no código portátil.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(decodedJson);
  } catch {
    return {
      ok: false,
      errorCode: 'INVALID_JSON_ENVELOPE',
      message: 'JSON interno do elemento portátil inválido.',
    };
  }

  if (!isPlainRecord(parsed) || parsed['schema'] !== 'ecbt.portable-element/1.0') {
    return {
      ok: false,
      errorCode: 'INVALID_JSON_ENVELOPE',
      message: 'Versão de schema do elemento portátil não suportada.',
    };
  }

  const declaredHash = parsed['checksumSha256'];
  const rawEl = parsed['element'];
  const rawMeta = parsed['metadata'];

  if (typeof declaredHash !== 'string' || !/^[a-f0-9]{64}$/.test(declaredHash)) {
    return {
      ok: false,
      errorCode: 'CHECKSUM_MISMATCH',
      message: 'Checksum SHA-256 ausente ou malformado.',
    };
  }

  if (!isPlainRecord(rawEl) || !isPlainRecord(rawMeta)) {
    return {
      ok: false,
      errorCode: 'INVALID_ELEMENT_SCHEMA',
      message: 'Estrutura interna element/metadata inválida.',
    };
  }

  const expectedHash = sha256HexSync(
    canonicalizeValue({
      element: rawEl,
      metadata: rawMeta,
    }),
  );
  if (expectedHash !== declaredHash) {
    return {
      ok: false,
      errorCode: 'CHECKSUM_MISMATCH',
      message: 'Falha de integridade SHA-256: elemento portátil foi adulterado.',
    };
  }

  const id = rawEl['id'];
  const partitionId = rawEl['partitionId'];
  const family = rawEl['family'];
  const label = rawEl['label'];
  const pos = rawEl['position'];
  const dim = rawEl['dimensions'];
  const attrs = rawEl['attributes'];

  if (
    typeof id !== 'string' ||
    id.trim().length === 0 ||
    typeof partitionId !== 'string' ||
    partitionId.trim().length === 0 ||
    typeof family !== 'string' ||
    !ALLOWED_ELEMENT_FAMILIES.has(family as TwinElementFamily) ||
    typeof label !== 'string' ||
    label.trim().length === 0 ||
    !isPlainRecord(pos) ||
    !isPlainRecord(dim) ||
    !isPlainRecord(attrs)
  ) {
    return {
      ok: false,
      errorCode: 'INVALID_ELEMENT_SCHEMA',
      message: 'Campos obrigatórios de TwinElement ausentes ou família não reconhecida.',
    };
  }

  const px = pos['x'];
  const py = pos['y'];
  const pz = pos['z'];
  const dw = dim['width'];
  const dd = dim['depth'];
  const dh = dim['height'];

  if (
    typeof px !== 'number' ||
    typeof py !== 'number' ||
    typeof pz !== 'number' ||
    !Number.isFinite(px) ||
    !Number.isFinite(py) ||
    !Number.isFinite(pz) ||
    typeof dw !== 'number' ||
    typeof dd !== 'number' ||
    typeof dh !== 'number' ||
    !Number.isFinite(dw) ||
    !Number.isFinite(dd) ||
    !Number.isFinite(dh) ||
    dw <= 0 ||
    dd <= 0 ||
    dh <= 0
  ) {
    return {
      ok: false,
      errorCode: 'INVALID_ELEMENT_SCHEMA',
      message: 'Coordenadas 3D finitas e dimensões estritamente positivas são obrigatórias.',
    };
  }

  const safeAttributes: Record<string, string | number | boolean> = {};
  for (const [key, val] of Object.entries(attrs)) {
    if (FORBIDDEN_OBJECT_KEYS.has(key)) {
      return {
        ok: false,
        errorCode: 'INVALID_ELEMENT_SCHEMA',
        message: `Chave de atributo proibida detectada: "${key}".`,
      };
    }
    if (
      typeof val !== 'string' &&
      typeof val !== 'boolean' &&
      !(typeof val === 'number' && Number.isFinite(val))
    ) {
      return {
        ok: false,
        errorCode: 'INVALID_ELEMENT_SCHEMA',
        message: `Atributo "${key}" possui tipo não primitivo ou número não finito.`,
      };
    }
    safeAttributes[key] = val;
  }

  const safeMeta: PortableElementMetadata = {
    ...(typeof rawMeta['sourceProjectId'] === 'string'
      ? { sourceProjectId: rawMeta['sourceProjectId'] }
      : {}),
    ...(typeof rawMeta['crsEpsg'] === 'number' && Number.isFinite(rawMeta['crsEpsg'])
      ? { crsEpsg: rawMeta['crsEpsg'] }
      : {}),
    ...(typeof rawMeta['exportedAtIso'] === 'string'
      ? { exportedAtIso: rawMeta['exportedAtIso'] }
      : {}),
  };

  return {
    ok: true,
    element: {
      id,
      partitionId,
      family: family as TwinElementFamily,
      label,
      position: { x: px, y: py, z: pz },
      dimensions: { width: dw, depth: dd, height: dh },
      attributes: safeAttributes,
    },
    metadata: safeMeta,
    checksumSha256: declaredHash,
  };
}
