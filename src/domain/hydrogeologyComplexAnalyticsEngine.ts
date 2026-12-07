// AGPL-3.0-only — Clean-room universal hydrogeology & complex environmental analytics engine.
// Pure deterministic TypeScript (browser + Node, zero Node built-ins, zero Three.js imports).
// Jurisdiction-agnostic SI physics with pluggable profiles, presets, and frozen outputs.

// ============================================================================
// Shared Validation & Pure Deterministic Utilities
// ============================================================================

const GRAVITY_M_S2 = 9.80665;
const GAS_CONSTANT_L_ATM_PER_MOL_K = 0.082057366;
const SHA256_HEX_REGEX = /^[0-9a-fA-F]{64}$/;
const ISO_DATETIME_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;
const IMAGE_MIME_REGEX = /^image\/[a-z0-9.+-]+$/i;

function assertFinite(value: number, name: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new RangeError(`${name} must be a finite number`);
  }
  return value;
}

function assertRange(value: number, min: number, max: number, name: string): number {
  assertFinite(value, name);
  if (value < min || value > max) {
    throw new RangeError(`${name} must be within [${min}, ${max}], received ${value}`);
  }
  return value;
}

function assertPositive(value: number, name: string): number {
  assertFinite(value, name);
  if (value <= 0) {
    throw new RangeError(`${name} must be strictly positive, received ${value}`);
  }
  return value;
}

function assertNonNegative(value: number, name: string): number {
  assertFinite(value, name);
  if (value < 0) {
    throw new RangeError(`${name} must be non-negative, received ${value}`);
  }
  return value;
}

function assertNonEmptyString(value: string, name: string): string {
  if (typeof value !== 'string') {
    throw new TypeError(`${name} must be a string`);
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new RangeError(`${name} must be a non-empty string`);
  }
  return trimmed;
}

function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function readNumberAt(values: readonly number[], index: number): number {
  const item = values[index];
  if (item === undefined) {
    throw new RangeError(`Array index ${index} out of bounds`);
  }
  return item;
}

function utf8ToBytes(text: string): Uint8Array {
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    let codePoint = text.charCodeAt(i);
    if (codePoint >= 0xd800 && codePoint <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        codePoint = ((codePoint - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
        i += 1;
      }
    }
    if (codePoint < 0x80) {
      bytes.push(codePoint);
    } else if (codePoint < 0x800) {
      bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
    } else if (codePoint < 0x10000) {
      bytes.push(
        0xe0 | (codePoint >> 12),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    } else {
      bytes.push(
        0xf0 | (codePoint >> 18),
        0x80 | ((codePoint >> 12) & 0x3f),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    }
  }
  return Uint8Array.from(bytes);
}

const SHA256_K: readonly number[] = (() => {
  const primes: number[] = [];
  let candidate = 2;
  while (primes.length < 64) {
    let primeFlag = true;
    for (let divisor = 2; divisor * divisor <= candidate; divisor += 1) {
      if (candidate % divisor === 0) {
        primeFlag = false;
        break;
      }
    }
    if (primeFlag) primes.push(candidate);
    candidate += 1;
  }
  return Object.freeze(
    primes.map((p) => Math.floor((Math.cbrt(p) - Math.floor(Math.cbrt(p))) * 4294967296) >>> 0),
  );
})();

const SHA256_IV: readonly number[] = Object.freeze(
  [2, 3, 5, 7, 11, 13, 17, 19].map(
    (p) => Math.floor((Math.sqrt(p) - Math.floor(Math.sqrt(p))) * 4294967296) >>> 0,
  ),
);

function rotr32(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

function sha256PureHex(message: string): string {
  const input = utf8ToBytes(message);
  const bitLen = input.length * 8;
  const paddedLen = Math.ceil((input.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(input);
  padded[input.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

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
      const kVal = SHA256_K[i] ?? 0;
      const wVal = w[i] ?? 0;
      const temp1 = (h + s1 + ch + kVal + wVal) >>> 0;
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

// ============================================================================
// 1. Aquifer Vulnerability Engine (DRASTIC + GOD)
// ============================================================================

export type DrasticWeightProfileId =
  | 'standard'
  | 'agricultural_pesticide'
  | 'industrial_urban'
  | 'fractured_karst';

export type DrasticFactorKey =
  | 'depthToWater'
  | 'netRecharge'
  | 'aquiferMedia'
  | 'soilMedia'
  | 'topography'
  | 'impactVadose'
  | 'hydraulicConductivity';

export type DrasticVulnerabilityClass =
  | 'very_low'
  | 'low'
  | 'moderate'
  | 'high'
  | 'very_high';

export type GodVulnerabilityClass =
  | 'negligible'
  | 'low'
  | 'moderate'
  | 'high'
  | 'extreme';

export interface DrasticWeights {
  readonly depthToWater: number;
  readonly netRecharge: number;
  readonly aquiferMedia: number;
  readonly soilMedia: number;
  readonly topography: number;
  readonly impactVadose: number;
  readonly hydraulicConductivity: number;
}

export const DRASTIC_WEIGHT_PROFILES: Readonly<Record<DrasticWeightProfileId, DrasticWeights>> =
  Object.freeze({
    standard: Object.freeze({
      depthToWater: 5,
      netRecharge: 4,
      aquiferMedia: 3,
      soilMedia: 2,
      topography: 1,
      impactVadose: 5,
      hydraulicConductivity: 3,
    }),
    agricultural_pesticide: Object.freeze({
      depthToWater: 5,
      netRecharge: 4,
      aquiferMedia: 3,
      soilMedia: 5,
      topography: 3,
      impactVadose: 4,
      hydraulicConductivity: 2,
    }),
    industrial_urban: Object.freeze({
      depthToWater: 5,
      netRecharge: 3,
      aquiferMedia: 3,
      soilMedia: 2,
      topography: 1,
      impactVadose: 5,
      hydraulicConductivity: 4,
    }),
    fractured_karst: Object.freeze({
      depthToWater: 4,
      netRecharge: 4,
      aquiferMedia: 5,
      soilMedia: 1,
      topography: 1,
      impactVadose: 4,
      hydraulicConductivity: 4,
    }),
  });

export interface DrasticInput {
  readonly depthToWaterRating: number;
  readonly netRechargeRating: number;
  readonly aquiferMediaRating: number;
  readonly soilMediaRating: number;
  readonly topographyRating: number;
  readonly impactVadoseRating: number;
  readonly hydraulicConductivityRating: number;
  readonly weightProfile?: DrasticWeightProfileId;
  readonly customWeights?: DrasticWeights;
}

export interface DrasticFactorContribution {
  readonly factor: DrasticFactorKey;
  readonly rating: number;
  readonly weight: number;
  readonly weightedScore: number;
  readonly shareFraction: number;
}

export interface DrasticResult {
  readonly profile: DrasticWeightProfileId | 'custom';
  readonly weights: DrasticWeights;
  readonly weightSum: number;
  readonly minPossibleScore: number;
  readonly maxPossibleScore: number;
  readonly exactScore: number;
  readonly normalizedScore: number;
  readonly vulnerabilityClass: DrasticVulnerabilityClass;
  readonly dominantDriverFactor: DrasticFactorKey;
  readonly factorContributions: readonly DrasticFactorContribution[];
}

export interface GodInput {
  readonly groundwaterOccurrence: number;
  readonly overallLithology: number;
  readonly depthToGroundwater: number;
}

export interface GodResult {
  readonly groundwaterOccurrence: number;
  readonly overallLithology: number;
  readonly depthToGroundwater: number;
  readonly exactProduct: number;
  readonly normalizedScore: number;
  readonly vulnerabilityClass: GodVulnerabilityClass;
}

export interface AquiferVulnerabilityInput {
  readonly drastic?: DrasticInput;
  readonly god?: GodInput;
}

export interface AquiferVulnerabilityResult {
  readonly drastic: DrasticResult | null;
  readonly god: GodResult | null;
  readonly consensusNormalizedScore: number;
  readonly methodAgreementDelta: number | null;
}

function classifyDrasticNormalized(normalizedScore: number): DrasticVulnerabilityClass {
  if (normalizedScore < 25) return 'very_low';
  if (normalizedScore < 45) return 'low';
  if (normalizedScore < 65) return 'moderate';
  if (normalizedScore < 85) return 'high';
  return 'very_high';
}

function classifyGodProduct(product: number): GodVulnerabilityClass {
  if (product < 0.1) return 'negligible';
  if (product < 0.3) return 'low';
  if (product < 0.5) return 'moderate';
  if (product < 0.7) return 'high';
  return 'extreme';
}

export function evaluateDrasticVulnerability(input: DrasticInput): DrasticResult {
  const ratings: Record<DrasticFactorKey, number> = {
    depthToWater: assertRange(input.depthToWaterRating, 1, 10, 'depthToWaterRating'),
    netRecharge: assertRange(input.netRechargeRating, 1, 10, 'netRechargeRating'),
    aquiferMedia: assertRange(input.aquiferMediaRating, 1, 10, 'aquiferMediaRating'),
    soilMedia: assertRange(input.soilMediaRating, 1, 10, 'soilMediaRating'),
    topography: assertRange(input.topographyRating, 1, 10, 'topographyRating'),
    impactVadose: assertRange(input.impactVadoseRating, 1, 10, 'impactVadoseRating'),
    hydraulicConductivity: assertRange(
      input.hydraulicConductivityRating,
      1,
      10,
      'hydraulicConductivityRating',
    ),
  };

  let resolvedProfile: DrasticWeightProfileId | 'custom';
  let resolvedWeights: DrasticWeights;

  if (input.customWeights !== undefined) {
    resolvedProfile = 'custom';
    resolvedWeights = Object.freeze({
      depthToWater: assertPositive(input.customWeights.depthToWater, 'customWeights.depthToWater'),
      netRecharge: assertPositive(input.customWeights.netRecharge, 'customWeights.netRecharge'),
      aquiferMedia: assertPositive(input.customWeights.aquiferMedia, 'customWeights.aquiferMedia'),
      soilMedia: assertPositive(input.customWeights.soilMedia, 'customWeights.soilMedia'),
      topography: assertPositive(input.customWeights.topography, 'customWeights.topography'),
      impactVadose: assertPositive(input.customWeights.impactVadose, 'customWeights.impactVadose'),
      hydraulicConductivity: assertPositive(
        input.customWeights.hydraulicConductivity,
        'customWeights.hydraulicConductivity',
      ),
    });
  } else {
    resolvedProfile = input.weightProfile ?? 'standard';
    resolvedWeights = DRASTIC_WEIGHT_PROFILES[resolvedProfile];
  }

  const orderedFactors: readonly DrasticFactorKey[] = [
    'depthToWater',
    'netRecharge',
    'aquiferMedia',
    'soilMedia',
    'topography',
    'impactVadose',
    'hydraulicConductivity',
  ];

  let weightSum = 0;
  let exactScore = 0;
  for (const factor of orderedFactors) {
    const w = resolvedWeights[factor];
    const r = ratings[factor];
    weightSum += w;
    exactScore += r * w;
  }

  const minPossibleScore = weightSum;
  const maxPossibleScore = 10 * weightSum;
  const normalizedScore = clamp(
    ((exactScore - minPossibleScore) / (maxPossibleScore - minPossibleScore)) * 100,
    0,
    100,
  );

  let dominantDriverFactor: DrasticFactorKey = 'depthToWater';
  let maxWeightedScore = -Infinity;
  const contributions: DrasticFactorContribution[] = [];

  for (const factor of orderedFactors) {
    const rating = ratings[factor];
    const weight = resolvedWeights[factor];
    const weightedScore = rating * weight;
    if (weightedScore > maxWeightedScore) {
      maxWeightedScore = weightedScore;
      dominantDriverFactor = factor;
    }
    contributions.push(
      Object.freeze({
        factor,
        rating,
        weight,
        weightedScore,
        shareFraction: exactScore > 0 ? weightedScore / exactScore : 0,
      }),
    );
  }

  return Object.freeze({
    profile: resolvedProfile,
    weights: resolvedWeights,
    weightSum,
    minPossibleScore,
    maxPossibleScore,
    exactScore,
    normalizedScore,
    vulnerabilityClass: classifyDrasticNormalized(normalizedScore),
    dominantDriverFactor,
    factorContributions: Object.freeze(contributions),
  });
}

export function evaluateGodVulnerability(input: GodInput): GodResult {
  const g = assertRange(input.groundwaterOccurrence, 0, 1, 'groundwaterOccurrence');
  const o = assertRange(input.overallLithology, 0.4, 1, 'overallLithology');
  const d = assertRange(input.depthToGroundwater, 0.4, 1, 'depthToGroundwater');

  const exactProduct = clamp(g * o * d, 0, 1);

  return Object.freeze({
    groundwaterOccurrence: g,
    overallLithology: o,
    depthToGroundwater: d,
    exactProduct,
    normalizedScore: exactProduct * 100,
    vulnerabilityClass: classifyGodProduct(exactProduct),
  });
}

export function evaluateAquiferVulnerability(
  input: AquiferVulnerabilityInput,
): AquiferVulnerabilityResult {
  if (input.drastic === undefined && input.god === undefined) {
    throw new RangeError('At least one of drastic or god parameters must be provided');
  }

  const drasticResult =
    input.drastic !== undefined ? evaluateDrasticVulnerability(input.drastic) : null;
  const godResult = input.god !== undefined ? evaluateGodVulnerability(input.god) : null;

  let consensusNormalizedScore: number;
  let methodAgreementDelta: number | null;

  if (drasticResult !== null && godResult !== null) {
    consensusNormalizedScore = (drasticResult.normalizedScore + godResult.normalizedScore) / 2;
    methodAgreementDelta = Math.abs(drasticResult.normalizedScore - godResult.normalizedScore);
  } else if (drasticResult !== null) {
    consensusNormalizedScore = drasticResult.normalizedScore;
    methodAgreementDelta = null;
  } else {
    consensusNormalizedScore = godResult!.normalizedScore;
    methodAgreementDelta = null;
  }

  return Object.freeze({
    drastic: drasticResult,
    god: godResult,
    consensusNormalizedScore,
    methodAgreementDelta,
  });
}

// ============================================================================
// 2. Aquifer Water Balance & Net Recharge Engine
// ============================================================================

export type RunoffCalculationMethod = 'rational_coefficient' | 'scs_cn';

export interface AquiferRechargeBalanceInput {
  readonly precipitationMm: number;
  readonly potentialEvapotranspirationMm: number;
  readonly runoffCoefficient?: number;
  readonly curveNumberScs?: number;
  readonly soilFieldCapacityRatio: number;
  readonly catchmentAreaM2: number;
  readonly imperviousFraction: number;
  readonly periodDays?: number;
}

export interface AquiferRechargeBalanceResult {
  readonly runoffMethod: RunoffCalculationMethod;
  readonly periodDays: number;
  readonly precipitationMm: number;
  readonly runoffMm: number;
  readonly actualEvapotranspirationMm: number;
  readonly netRechargeMm: number;
  readonly netRechargeMmPerYear: number;
  readonly netRechargeM3PerPeriod: number;
  readonly netRechargeM3PerDay: number;
  readonly rechargeRatio: number;
  readonly runoffRatio: number;
  readonly evapotranspirationRatio: number;
  readonly scsPotentialRetentionMm: number | null;
  readonly massConservationResidualMm: number;
}

export function computeAquiferRechargeBalance(
  input: AquiferRechargeBalanceInput,
): AquiferRechargeBalanceResult {
  const pMm = assertNonNegative(input.precipitationMm, 'precipitationMm');
  const petMm = assertNonNegative(
    input.potentialEvapotranspirationMm,
    'potentialEvapotranspirationMm',
  );
  const fc = assertRange(input.soilFieldCapacityRatio, 0, 1, 'soilFieldCapacityRatio');
  const areaM2 = assertPositive(input.catchmentAreaM2, 'catchmentAreaM2');
  const fImp = assertRange(input.imperviousFraction, 0, 1, 'imperviousFraction');
  const periodDays =
    input.periodDays !== undefined ? assertPositive(input.periodDays, 'periodDays') : 365;

  if (input.curveNumberScs === undefined && input.runoffCoefficient === undefined) {
    throw new RangeError('Either runoffCoefficient or curveNumberScs must be provided');
  }

  let runoffMethod: RunoffCalculationMethod;
  let runoffPerviousMm = 0;
  let scsRetentionMm: number | null = null;

  if (input.curveNumberScs !== undefined) {
    runoffMethod = 'scs_cn';
    const cn = assertRange(input.curveNumberScs, 30, 98, 'curveNumberScs');
    const sMm = 25400 / cn - 254;
    const initialAbstractionMm = 0.2 * sMm;
    scsRetentionMm = sMm;
    if (pMm > initialAbstractionMm) {
      const effectiveP = pMm - initialAbstractionMm;
      runoffPerviousMm = clamp((effectiveP * effectiveP) / (effectiveP + sMm), 0, pMm);
    } else {
      runoffPerviousMm = 0;
    }
  } else {
    runoffMethod = 'rational_coefficient';
    const c = assertRange(input.runoffCoefficient!, 0, 0.95, 'runoffCoefficient');
    runoffPerviousMm = pMm * c;
  }

  // Impervious surface partition: max 5% depression wetting available to ET; remainder runs off, zero recharge.
  const imperviousWettingCapMm = 0.05 * pMm;
  const etImperviousMm = Math.min(imperviousWettingCapMm, petMm);
  const runoffImperviousMm = pMm - etImperviousMm;

  // Pervious surface partition: infiltrated water splits between soil-moisture-limited ET and deep recharge.
  const infiltrationPerviousMm = Math.max(0, pMm - runoffPerviousMm);
  const soilEtAvailabilityFraction = 0.35 + 0.65 * fc;
  const maxSoilEtMm = infiltrationPerviousMm * soilEtAvailabilityFraction;
  const etPerviousMm = Math.min(petMm, maxSoilEtMm);
  const rechargePerviousMm = Math.max(0, infiltrationPerviousMm - etPerviousMm);

  const fPerv = 1 - fImp;
  const runoffMm = fImp * runoffImperviousMm + fPerv * runoffPerviousMm;
  const actualEvapotranspirationMm = fImp * etImperviousMm + fPerv * etPerviousMm;
  const netRechargeMm = fPerv * rechargePerviousMm;

  const netRechargeMmPerYear = netRechargeMm * (365 / periodDays);
  const netRechargeM3PerPeriod = (netRechargeMm / 1000) * areaM2;
  const netRechargeM3PerDay = netRechargeM3PerPeriod / periodDays;

  const rechargeRatio = pMm > 0 ? netRechargeMm / pMm : 0;
  const runoffRatio = pMm > 0 ? runoffMm / pMm : 0;
  const evapotranspirationRatio = pMm > 0 ? actualEvapotranspirationMm / pMm : 0;
  const massConservationResidualMm = Math.abs(
    pMm - (runoffMm + actualEvapotranspirationMm + netRechargeMm),
  );

  return Object.freeze({
    runoffMethod,
    periodDays,
    precipitationMm: pMm,
    runoffMm,
    actualEvapotranspirationMm,
    netRechargeMm,
    netRechargeMmPerYear,
    netRechargeM3PerPeriod,
    netRechargeM3PerDay,
    rechargeRatio,
    runoffRatio,
    evapotranspirationRatio,
    scsPotentialRetentionMm: scsRetentionMm,
    massConservationResidualMm,
  });
}

// ============================================================================
// 3. Stochastic Geologic & Hydraulic Uncertainty Engine (Seeded Monte Carlo)
// ============================================================================

export interface StochasticHydrogeologyInput {
  readonly samples: number;
  readonly seed: number;
  readonly meanLog10K: number;
  readonly stdLog10K: number;
  readonly hydraulicGradient: number;
  readonly effectivePorosityMean: number;
  readonly effectivePorosityStd: number;
  readonly distanceToReceptorM: number;
  readonly horizonDepthMeanM: number;
  readonly horizonDepthStdM: number;
  readonly retardationFactor: number;
  readonly regulatoryArrivalThresholdDays: number;
}

export interface DistributionSummary {
  readonly p5: number;
  readonly p50: number;
  readonly p95: number;
  readonly mean: number;
  readonly std: number;
  readonly min: number;
  readonly max: number;
}

export interface StochasticHydrogeologyResult {
  readonly samples: number;
  readonly seed: number;
  readonly regulatoryArrivalThresholdDays: number;
  readonly earlyArrivalCount: number;
  readonly probabilityEarlyArrival: number;
  readonly darcyFluxMPerDay: DistributionSummary;
  readonly linearSeepageVelocityMPerDay: DistributionSummary;
  readonly soluteArrivalTimeDays: DistributionSummary;
  readonly horizonDepthM: DistributionSummary;
}

function createMulberry32Prng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createBoxMullerNormalSampler(uniform: () => number): () => number {
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const value = spare;
      spare = null;
      return value;
    }
    let u1 = uniform();
    while (u1 <= 1e-12) {
      u1 = uniform();
    }
    const u2 = uniform();
    const radius = Math.sqrt(-2 * Math.log(u1));
    const angle = 2 * Math.PI * u2;
    spare = radius * Math.sin(angle);
    return radius * Math.cos(angle);
  };
}

function percentileFromSorted(sorted: readonly number[], p: number): number {
  const n = sorted.length;
  if (n === 0) return 0;
  if (n === 1) return readNumberAt(sorted, 0);
  const pos = (p / 100) * (n - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const loVal = readNumberAt(sorted, lo);
  if (lo === hi) return loVal;
  const hiVal = readNumberAt(sorted, hi);
  return loVal + (hiVal - loVal) * (pos - lo);
}

function summarizeDistribution(values: readonly number[]): DistributionSummary {
  const n = values.length;
  if (n === 0) {
    throw new RangeError('Cannot summarize an empty sample array');
  }
  const sorted = [...values].sort((a, b) => a - b);
  let sum = 0;
  for (let i = 0; i < n; i += 1) {
    sum += readNumberAt(sorted, i);
  }
  const mean = sum / n;
  let varianceSum = 0;
  for (let i = 0; i < n; i += 1) {
    const diff = readNumberAt(sorted, i) - mean;
    varianceSum += diff * diff;
  }
  const std = Math.sqrt(varianceSum / n);

  return Object.freeze({
    p5: percentileFromSorted(sorted, 5),
    p50: percentileFromSorted(sorted, 50),
    p95: percentileFromSorted(sorted, 95),
    mean,
    std,
    min: readNumberAt(sorted, 0),
    max: readNumberAt(sorted, n - 1),
  });
}

export function runStochasticHydrogeologyMonteCarlo(
  input: StochasticHydrogeologyInput,
): StochasticHydrogeologyResult {
  const samples = Math.trunc(assertRange(input.samples, 50, 5000, 'samples'));
  if (samples !== input.samples) {
    throw new RangeError(`samples must be an integer within [50, 5000], received ${input.samples}`);
  }
  const seed = assertFinite(input.seed, 'seed') >>> 0;
  const meanLog10K = assertRange(input.meanLog10K, -12, 6, 'meanLog10K');
  const stdLog10K = assertRange(input.stdLog10K, 0, 4, 'stdLog10K');
  const gradient = assertPositive(input.hydraulicGradient, 'hydraulicGradient');
  const porosityMean = assertRange(
    input.effectivePorosityMean,
    0.005,
    0.75,
    'effectivePorosityMean',
  );
  const porosityStd = assertRange(input.effectivePorosityStd, 0, 0.3, 'effectivePorosityStd');
  const distanceM = assertPositive(input.distanceToReceptorM, 'distanceToReceptorM');
  const horizonMeanM = assertPositive(input.horizonDepthMeanM, 'horizonDepthMeanM');
  const horizonStdM = assertNonNegative(input.horizonDepthStdM, 'horizonDepthStdM');
  const retardation = assertRange(input.retardationFactor, 1, 10000, 'retardationFactor');
  const thresholdDays = assertPositive(
    input.regulatoryArrivalThresholdDays,
    'regulatoryArrivalThresholdDays',
  );

  const uniform = createMulberry32Prng(seed);
  const normal = createBoxMullerNormalSampler(uniform);

  const darcyFluxes: number[] = new Array<number>(samples);
  const seepageVelocities: number[] = new Array<number>(samples);
  const arrivalTimes: number[] = new Array<number>(samples);
  const horizonDepths: number[] = new Array<number>(samples);

  let earlyArrivalCount = 0;

  for (let i = 0; i < samples; i += 1) {
    const zK = normal();
    const zPor = normal();
    const zDepth = normal();

    const kMPerDay = 10 ** (meanLog10K + stdLog10K * zK);
    const porosity = clamp(porosityMean + porosityStd * zPor, 0.005, 0.75);
    const horizonDepthM = Math.max(0.05, horizonMeanM + horizonStdM * zDepth);

    const darcyFlux = kMPerDay * gradient;
    const seepageVelocity = darcyFlux / porosity;
    const soluteVelocity = seepageVelocity / retardation;
    const arrivalDays = distanceM / soluteVelocity;

    if (arrivalDays <= thresholdDays) {
      earlyArrivalCount += 1;
    }

    darcyFluxes[i] = darcyFlux;
    seepageVelocities[i] = seepageVelocity;
    arrivalTimes[i] = arrivalDays;
    horizonDepths[i] = horizonDepthM;
  }

  return Object.freeze({
    samples,
    seed,
    regulatoryArrivalThresholdDays: thresholdDays,
    earlyArrivalCount,
    probabilityEarlyArrival: earlyArrivalCount / samples,
    darcyFluxMPerDay: summarizeDistribution(darcyFluxes),
    linearSeepageVelocityMPerDay: summarizeDistribution(seepageVelocities),
    soluteArrivalTimeDays: summarizeDistribution(arrivalTimes),
    horizonDepthM: summarizeDistribution(horizonDepths),
  });
}

// ============================================================================
// 4. Mine Pit Hydrogeological Risk & Dewatering Engine
// ============================================================================

export type HydrogeologicalRiskTier = 'low' | 'moderate' | 'high' | 'critical';

export interface MinePitHydrogeologyInput {
  readonly pitRadiusM: number;
  readonly pitDepthBelowWaterTableM: number;
  readonly aquiferThicknessM: number;
  readonly hydraulicConductivityMPerDay: number;
  readonly radiusOfInfluenceM?: number;
  readonly slopeAngleDeg: number;
  readonly cohesionKpa: number;
  readonly frictionAngleDeg: number;
  readonly unitWeightKnM3: number;
  readonly porePressureRatioRu: number;
  readonly pumpCapacityM3PerDay: number;
  readonly representativeFailureDepthM?: number;
}

export interface MinePitHydrogeologyResult {
  readonly dupuitThiemInflowM3PerDay: number;
  readonly sichardtRadiusOfInfluenceM: number;
  readonly effectiveRadiusOfInfluenceM: number;
  readonly effectiveDrawdownM: number;
  readonly pumpCapacityM3PerDay: number;
  readonly dewateringBalanceM3PerDay: number;
  readonly dewateringDeficitM3PerDay: number;
  readonly dewateringSurplusM3PerDay: number;
  readonly totalNormalStressKpa: number;
  readonly poreWaterPressureKpa: number;
  readonly effectiveNormalStressDryKpa: number;
  readonly effectiveNormalStressWetKpa: number;
  readonly effectiveNormalStressReductionKpa: number;
  readonly effectiveNormalStressReductionFraction: number;
  readonly factorOfSafetyDry: number;
  readonly factorOfSafetyWet: number;
  readonly factorOfSafetyReductionFraction: number;
  readonly riskTier: HydrogeologicalRiskTier;
}

export function evaluateMinePitHydrogeology(
  input: MinePitHydrogeologyInput,
): MinePitHydrogeologyResult {
  const pitRadiusM = assertPositive(input.pitRadiusM, 'pitRadiusM');
  const pitDepthBelowWT = assertNonNegative(
    input.pitDepthBelowWaterTableM,
    'pitDepthBelowWaterTableM',
  );
  const aquiferThicknessM = assertPositive(input.aquiferThicknessM, 'aquiferThicknessM');
  const kMPerDay = assertPositive(input.hydraulicConductivityMPerDay, 'hydraulicConductivityMPerDay');
  const slopeAngleDeg = assertRange(input.slopeAngleDeg, 1, 88, 'slopeAngleDeg');
  const cohesionKpa = assertNonNegative(input.cohesionKpa, 'cohesionKpa');
  const frictionAngleDeg = assertRange(input.frictionAngleDeg, 0, 65, 'frictionAngleDeg');
  const unitWeightKnM3 = assertPositive(input.unitWeightKnM3, 'unitWeightKnM3');
  const ru = assertRange(input.porePressureRatioRu, 0, 0.9, 'porePressureRatioRu');
  const pumpCapacityM3PerDay = assertNonNegative(input.pumpCapacityM3PerDay, 'pumpCapacityM3PerDay');

  const effectiveDrawdownM = Math.min(pitDepthBelowWT, aquiferThicknessM);
  const kMPerSec = kMPerDay / 86400;
  const sichardtIncrementM = 3000 * effectiveDrawdownM * Math.sqrt(kMPerSec);
  const sichardtRadiusOfInfluenceM = Math.max(pitRadiusM * 1.1, pitRadiusM + sichardtIncrementM);

  let effectiveRadiusOfInfluenceM: number;
  if (input.radiusOfInfluenceM !== undefined) {
    effectiveRadiusOfInfluenceM = assertPositive(input.radiusOfInfluenceM, 'radiusOfInfluenceM');
    if (effectiveRadiusOfInfluenceM <= pitRadiusM) {
      throw new RangeError(
        `radiusOfInfluenceM (${effectiveRadiusOfInfluenceM}) must exceed pitRadiusM (${pitRadiusM})`,
      );
    }
  } else {
    effectiveRadiusOfInfluenceM = sichardtRadiusOfInfluenceM;
  }

  const residualHeadM = Math.max(0, aquiferThicknessM - effectiveDrawdownM);
  const headSqDiff = aquiferThicknessM * aquiferThicknessM - residualHeadM * residualHeadM;
  const dupuitThiemInflowM3PerDay =
    effectiveDrawdownM === 0
      ? 0
      : (Math.PI * kMPerDay * headSqDiff) / Math.log(effectiveRadiusOfInfluenceM / pitRadiusM);

  const dewateringBalanceM3PerDay = pumpCapacityM3PerDay - dupuitThiemInflowM3PerDay;
  const dewateringDeficitM3PerDay = Math.max(0, -dewateringBalanceM3PerDay);
  const dewateringSurplusM3PerDay = Math.max(0, dewateringBalanceM3PerDay);

  const failureDepthM =
    input.representativeFailureDepthM !== undefined
      ? assertPositive(input.representativeFailureDepthM, 'representativeFailureDepthM')
      : Math.max(5, pitDepthBelowWT > 0 ? pitDepthBelowWT : aquiferThicknessM * 0.5);

  const betaRad = degToRad(slopeAngleDeg);
  const phiRad = degToRad(frictionAngleDeg);
  const sinBeta = Math.sin(betaRad);
  const cosBeta = Math.cos(betaRad);
  const cosSqBeta = cosBeta * cosBeta;
  const tanPhi = Math.tan(phiRad);

  const overburdenKpa = unitWeightKnM3 * failureDepthM;
  const totalNormalStressKpa = overburdenKpa * cosSqBeta;
  const poreWaterPressureKpa = ru * overburdenKpa;
  const effectiveNormalStressDryKpa = totalNormalStressKpa;
  const effectiveNormalStressWetKpa = Math.max(0, totalNormalStressKpa - poreWaterPressureKpa);
  const effectiveNormalStressReductionKpa =
    effectiveNormalStressDryKpa - effectiveNormalStressWetKpa;
  const effectiveNormalStressReductionFraction =
    effectiveNormalStressDryKpa > 0
      ? effectiveNormalStressReductionKpa / effectiveNormalStressDryKpa
      : 0;

  const drivingShearStressKpa = overburdenKpa * sinBeta * cosBeta;
  const resistingShearDryKpa = cohesionKpa + effectiveNormalStressDryKpa * tanPhi;
  const resistingShearWetKpa = cohesionKpa + effectiveNormalStressWetKpa * tanPhi;

  const factorOfSafetyDry = resistingShearDryKpa / drivingShearStressKpa;
  const factorOfSafetyWet = resistingShearWetKpa / drivingShearStressKpa;
  const factorOfSafetyReductionFraction =
    factorOfSafetyDry > 0 ? (factorOfSafetyDry - factorOfSafetyWet) / factorOfSafetyDry : 0;

  let riskTier: HydrogeologicalRiskTier;
  if (
    factorOfSafetyWet < 1.05 ||
    (factorOfSafetyWet < 1.2 && dewateringDeficitM3PerDay > 0) ||
    (dupuitThiemInflowM3PerDay > 0 && dewateringDeficitM3PerDay > 0.5 * dupuitThiemInflowM3PerDay)
  ) {
    riskTier = 'critical';
  } else if (factorOfSafetyWet < 1.3 || dewateringDeficitM3PerDay > 0) {
    riskTier = 'high';
  } else if (
    factorOfSafetyWet < 1.5 ||
    (dupuitThiemInflowM3PerDay > 0 && pumpCapacityM3PerDay < 1.2 * dupuitThiemInflowM3PerDay)
  ) {
    riskTier = 'moderate';
  } else {
    riskTier = 'low';
  }

  return Object.freeze({
    dupuitThiemInflowM3PerDay,
    sichardtRadiusOfInfluenceM,
    effectiveRadiusOfInfluenceM,
    effectiveDrawdownM,
    pumpCapacityM3PerDay,
    dewateringBalanceM3PerDay,
    dewateringDeficitM3PerDay,
    dewateringSurplusM3PerDay,
    totalNormalStressKpa,
    poreWaterPressureKpa,
    effectiveNormalStressDryKpa,
    effectiveNormalStressWetKpa,
    effectiveNormalStressReductionKpa,
    effectiveNormalStressReductionFraction,
    factorOfSafetyDry,
    factorOfSafetyWet,
    factorOfSafetyReductionFraction,
    riskTier,
  });
}

// ============================================================================
// 5A. Subsurface Gas Migration Engine
// ============================================================================

export type SubsurfaceGasPresetId = 'CH4' | 'CO2' | 'H2S' | 'Benzene' | 'TCE';
export type SubsurfaceGasSpeciesId = SubsurfaceGasPresetId | 'custom';

export type SubsurfaceGasAlertTier =
  | 'safe'
  | 'elevated'
  | 'vapor_intrusion_alert'
  | 'asphyxiation_alert'
  | 'explosive_alert';

export interface SubsurfaceGasPresetSpec {
  readonly id: SubsurfaceGasPresetId;
  readonly name: string;
  readonly molarMassGPerMol: number;
  readonly molecularDiffusionM2PerDay: number;
  readonly lelPercentVol: number | null;
  readonly healthCeilingPpmVol: number;
}

export const SUBSURFACE_GAS_PRESETS: Readonly<
  Record<SubsurfaceGasPresetId, SubsurfaceGasPresetSpec>
> = Object.freeze({
  CH4: Object.freeze({
    id: 'CH4',
    name: 'Methane',
    molarMassGPerMol: 16.04,
    molecularDiffusionM2PerDay: 1.81,
    lelPercentVol: 5.0,
    healthCeilingPpmVol: 1000,
  }),
  CO2: Object.freeze({
    id: 'CO2',
    name: 'Carbon Dioxide',
    molarMassGPerMol: 44.01,
    molecularDiffusionM2PerDay: 1.38,
    lelPercentVol: null,
    healthCeilingPpmVol: 5000,
  }),
  H2S: Object.freeze({
    id: 'H2S',
    name: 'Hydrogen Sulfide',
    molarMassGPerMol: 34.08,
    molecularDiffusionM2PerDay: 1.52,
    lelPercentVol: 4.0,
    healthCeilingPpmVol: 10,
  }),
  Benzene: Object.freeze({
    id: 'Benzene',
    name: 'Benzene',
    molarMassGPerMol: 78.11,
    molecularDiffusionM2PerDay: 0.76,
    lelPercentVol: 1.2,
    healthCeilingPpmVol: 1,
  }),
  TCE: Object.freeze({
    id: 'TCE',
    name: 'Trichloroethene',
    molarMassGPerMol: 131.39,
    molecularDiffusionM2PerDay: 0.68,
    lelPercentVol: 8.0,
    healthCeilingPpmVol: 10,
  }),
});

export interface SubsurfaceGasMigrationInput {
  readonly species: SubsurfaceGasSpeciesId;
  readonly customSpeciesName?: string;
  readonly molarMassGPerMol?: number;
  readonly molecularDiffusionM2PerDay?: number;
  readonly lelPercentVol?: number | null;
  readonly healthCeilingPpmVol?: number | null;
  readonly sourceConcentrationGM3: number;
  readonly depthToSourceM: number;
  readonly totalSoilPorosity: number;
  readonly waterFilledPorosity: number;
  readonly advectiveVelocityMPerDay?: number;
  readonly slabAreaM2?: number;
  readonly enclosureHeightM?: number;
  readonly airExchangeRatePerDay?: number;
  readonly slabAttenuationFactor?: number;
  readonly temperatureC?: number;
}

export interface SubsurfaceGasMigrationResult {
  readonly species: SubsurfaceGasSpeciesId;
  readonly speciesName: string;
  readonly airFilledPorosity: number;
  readonly effectiveDiffusivityM2PerDay: number;
  readonly diffusiveFluxGPerM2Day: number;
  readonly advectiveFluxGPerM2Day: number;
  readonly totalFluxGPerM2Day: number;
  readonly massEntryRateGPerDay: number;
  readonly indoorConcentrationGM3: number;
  readonly indoorConcentrationMgM3: number;
  readonly indoorConcentrationPercentVol: number;
  readonly indoorConcentrationPpmVol: number;
  readonly lelPercentVol: number | null;
  readonly percentOfLel: number | null;
  readonly isExplosiveHazard: boolean;
  readonly isAsphyxiationHazard: boolean;
  readonly isVaporIntrusionHazard: boolean;
  readonly alertTier: SubsurfaceGasAlertTier;
  readonly severity: HydrogeologicalRiskTier;
}

export function evaluateSubsurfaceGasMigration(
  input: SubsurfaceGasMigrationInput,
): SubsurfaceGasMigrationResult {
  let speciesName: string;
  let molarMassGPerMol: number;
  let molecularDiffusionM2PerDay: number;
  let lelPercentVol: number | null;
  let healthCeilingPpmVol: number | null;

  if (input.species === 'custom') {
    speciesName = assertNonEmptyString(input.customSpeciesName ?? 'Custom Gas', 'customSpeciesName');
    if (input.molarMassGPerMol === undefined) {
      throw new RangeError('molarMassGPerMol is required for custom gas species');
    }
    if (input.molecularDiffusionM2PerDay === undefined) {
      throw new RangeError('molecularDiffusionM2PerDay is required for custom gas species');
    }
    molarMassGPerMol = assertPositive(input.molarMassGPerMol, 'molarMassGPerMol');
    molecularDiffusionM2PerDay = assertPositive(
      input.molecularDiffusionM2PerDay,
      'molecularDiffusionM2PerDay',
    );
    lelPercentVol =
      input.lelPercentVol === undefined || input.lelPercentVol === null
        ? null
        : assertPositive(input.lelPercentVol, 'lelPercentVol');
    healthCeilingPpmVol =
      input.healthCeilingPpmVol === undefined || input.healthCeilingPpmVol === null
        ? null
        : assertPositive(input.healthCeilingPpmVol, 'healthCeilingPpmVol');
  } else {
    const preset = SUBSURFACE_GAS_PRESETS[input.species];
    speciesName = preset.name;
    molarMassGPerMol =
      input.molarMassGPerMol !== undefined
        ? assertPositive(input.molarMassGPerMol, 'molarMassGPerMol')
        : preset.molarMassGPerMol;
    molecularDiffusionM2PerDay =
      input.molecularDiffusionM2PerDay !== undefined
        ? assertPositive(input.molecularDiffusionM2PerDay, 'molecularDiffusionM2PerDay')
        : preset.molecularDiffusionM2PerDay;
    lelPercentVol =
      input.lelPercentVol !== undefined
        ? input.lelPercentVol === null
          ? null
          : assertPositive(input.lelPercentVol, 'lelPercentVol')
        : preset.lelPercentVol;
    healthCeilingPpmVol =
      input.healthCeilingPpmVol !== undefined
        ? input.healthCeilingPpmVol === null
          ? null
          : assertPositive(input.healthCeilingPpmVol, 'healthCeilingPpmVol')
        : preset.healthCeilingPpmVol;
  }

  const sourceConcGM3 = assertNonNegative(input.sourceConcentrationGM3, 'sourceConcentrationGM3');
  const depthM = assertPositive(input.depthToSourceM, 'depthToSourceM');
  const totalPorosity = assertRange(input.totalSoilPorosity, 0.05, 0.75, 'totalSoilPorosity');
  const waterPorosity = assertRange(
    input.waterFilledPorosity,
    0,
    totalPorosity - 0.005,
    'waterFilledPorosity',
  );
  const advectiveVelocity = assertNonNegative(
    input.advectiveVelocityMPerDay ?? 0,
    'advectiveVelocityMPerDay',
  );
  const slabAreaM2 = assertPositive(input.slabAreaM2 ?? 100, 'slabAreaM2');
  const enclosureHeightM = assertPositive(input.enclosureHeightM ?? 2.5, 'enclosureHeightM');
  const airExchangeRatePerDay = assertPositive(
    input.airExchangeRatePerDay ?? 12,
    'airExchangeRatePerDay',
  );
  const slabAttenuationFactor = assertRange(
    input.slabAttenuationFactor ?? 1.0,
    0,
    1,
    'slabAttenuationFactor',
  );
  const temperatureC = assertRange(input.temperatureC ?? 20, -40, 80, 'temperatureC');

  const airFilledPorosity = totalPorosity - waterPorosity;
  const effectiveDiffusivityM2PerDay =
    (molecularDiffusionM2PerDay * Math.pow(airFilledPorosity, 10 / 3)) /
    (totalPorosity * totalPorosity);

  const diffusiveFluxGPerM2Day = (effectiveDiffusivityM2PerDay * sourceConcGM3) / depthM;
  const advectiveFluxGPerM2Day = advectiveVelocity * sourceConcGM3;
  const totalFluxGPerM2Day = diffusiveFluxGPerM2Day + advectiveFluxGPerM2Day;

  const massEntryRateGPerDay = totalFluxGPerM2Day * slabAttenuationFactor * slabAreaM2;
  const ventilationM3PerDay = slabAreaM2 * enclosureHeightM * airExchangeRatePerDay;
  const indoorConcentrationGM3 = massEntryRateGPerDay / ventilationM3PerDay;
  const indoorConcentrationMgM3 = indoorConcentrationGM3 * 1000;

  const molarVolumeLPerMol = GAS_CONSTANT_L_ATM_PER_MOL_K * (temperatureC + 273.15);
  const volumeFraction = (indoorConcentrationGM3 / molarMassGPerMol) * (molarVolumeLPerMol / 1000);
  const indoorConcentrationPercentVol = volumeFraction * 100;
  const indoorConcentrationPpmVol = volumeFraction * 1_000_000;

  const percentOfLel =
    lelPercentVol !== null ? (indoorConcentrationPercentVol / lelPercentVol) * 100 : null;

  const isExplosiveHazard = percentOfLel !== null && percentOfLel >= 10;
  const isAsphyxiationHazard =
    (input.species === 'CO2' && indoorConcentrationPpmVol >= 5000) ||
    indoorConcentrationPercentVol >= 2.0;
  const isVaporIntrusionHazard =
    healthCeilingPpmVol !== null && indoorConcentrationPpmVol >= healthCeilingPpmVol;

  let alertTier: SubsurfaceGasAlertTier;
  let severity: HydrogeologicalRiskTier;

  if (isExplosiveHazard) {
    alertTier = 'explosive_alert';
    severity = percentOfLel! >= 25 ? 'critical' : 'high';
  } else if (isAsphyxiationHazard) {
    alertTier = 'asphyxiation_alert';
    severity = indoorConcentrationPercentVol >= 3.0 ? 'critical' : 'high';
  } else if (isVaporIntrusionHazard) {
    alertTier = 'vapor_intrusion_alert';
    severity =
      healthCeilingPpmVol !== null && indoorConcentrationPpmVol >= healthCeilingPpmVol * 10
        ? 'critical'
        : 'high';
  } else if (
    (percentOfLel !== null && percentOfLel >= 2) ||
    (healthCeilingPpmVol !== null && indoorConcentrationPpmVol >= healthCeilingPpmVol * 0.25)
  ) {
    alertTier = 'elevated';
    severity = 'moderate';
  } else {
    alertTier = 'safe';
    severity = 'low';
  }

  return Object.freeze({
    species: input.species,
    speciesName,
    airFilledPorosity,
    effectiveDiffusivityM2PerDay,
    diffusiveFluxGPerM2Day,
    advectiveFluxGPerM2Day,
    totalFluxGPerM2Day,
    massEntryRateGPerDay,
    indoorConcentrationGM3,
    indoorConcentrationMgM3,
    indoorConcentrationPercentVol,
    indoorConcentrationPpmVol,
    lelPercentVol,
    percentOfLel,
    isExplosiveHazard,
    isAsphyxiationHazard,
    isVaporIntrusionHazard,
    alertTier,
    severity,
  });
}

// ============================================================================
// 5B. Lake Thermal Stratification Engine
// ============================================================================

export type LakeTurnoverRisk = 'low' | 'moderate' | 'high' | 'imminent';

export interface LakeProfileLayerInput {
  readonly depthM: number;
  readonly tempC: number;
  readonly dissolvedOxygenMgL: number;
}

export interface LakeProfileLayerComputed extends LakeProfileLayerInput {
  readonly densityKgM3: number;
}

export interface LakeVerticalGradientSegment {
  readonly topDepthM: number;
  readonly bottomDepthM: number;
  readonly midpointDepthM: number;
  readonly dRhoDzKgPerM4: number;
  readonly dTempDzCPerM: number;
}

export interface LakeDepthZoneBounds {
  readonly topDepthM: number;
  readonly bottomDepthM: number;
  readonly thicknessM: number;
}

export interface LakeThermalStratificationResult {
  readonly layers: readonly LakeProfileLayerComputed[];
  readonly gradients: readonly LakeVerticalGradientSegment[];
  readonly isStratified: boolean;
  readonly hasDensityInversion: boolean;
  readonly thermoclineDepthM: number | null;
  readonly maxDensityGradientKgPerM4: number;
  readonly surfaceToBottomDeltaRhoKgM3: number;
  readonly surfaceToBottomDeltaTempC: number;
  readonly epilimnionBounds: LakeDepthZoneBounds;
  readonly metalimnionBounds: LakeDepthZoneBounds | null;
  readonly hypolimnionBounds: LakeDepthZoneBounds | null;
  readonly schmidtStabilityProxyJM2: number;
  readonly minHypolimneticDoMgL: number;
  readonly meanHypolimneticDoMgL: number;
  readonly hypolimneticAnoxiaFlag: boolean;
  readonly anoxicDepthTopM: number | null;
  readonly turnoverRisk: LakeTurnoverRisk;
  readonly anoxicTurnoverHazard: boolean;
}

/**
 * Kell (1975) / UNESCO (1981) pure freshwater density polynomial at 1 atm (kg/m^3).
 */
export function computeFreshwaterDensityKgM3(tempC: number): number {
  const t = assertRange(tempC, 0, 50, 'tempC');
  return (
    999.842594 +
    6.793952e-2 * t -
    9.09529e-3 * t * t +
    1.001685e-4 * t * t * t -
    1.120083e-6 * t * t * t * t +
    6.536332e-9 * t * t * t * t * t
  );
}

export function evaluateLakeThermalStratification(
  layersInput: readonly LakeProfileLayerInput[],
): LakeThermalStratificationResult {
  if (layersInput.length < 3) {
    throw new RangeError('At least 3 depth-temperature-DO profile layers are required');
  }

  const normalized = layersInput
    .map((layer, idx) => {
      const depthM = assertNonNegative(layer.depthM, `layers[${idx}].depthM`);
      const tempC = assertRange(layer.tempC, 0, 50, `layers[${idx}].tempC`);
      const dissolvedOxygenMgL = assertRange(
        layer.dissolvedOxygenMgL,
        0,
        30,
        `layers[${idx}].dissolvedOxygenMgL`,
      );
      return Object.freeze({
        depthM,
        tempC,
        dissolvedOxygenMgL,
        densityKgM3: computeFreshwaterDensityKgM3(tempC),
      });
    })
    .sort((a, b) => a.depthM - b.depthM);

  for (let i = 1; i < normalized.length; i += 1) {
    const prev = normalized[i - 1]!;
    const curr = normalized[i]!;
    if (curr.depthM <= prev.depthM) {
      throw new RangeError(`Duplicate depthM detected at ${curr.depthM} m`);
    }
  }

  const gradients: LakeVerticalGradientSegment[] = [];
  let maxDensityGradient = -Infinity;
  let maxGradientIdx = -1;
  let hasDensityInversion = false;

  for (let i = 0; i < normalized.length - 1; i += 1) {
    const upper = normalized[i]!;
    const lower = normalized[i + 1]!;
    const dz = lower.depthM - upper.depthM;
    const dRhoDz = (lower.densityKgM3 - upper.densityKgM3) / dz;
    const dTempDz = (lower.tempC - upper.tempC) / dz;

    if (dRhoDz < -0.01) {
      hasDensityInversion = true;
    }
    if (dRhoDz > maxDensityGradient) {
      maxDensityGradient = dRhoDz;
      maxGradientIdx = i;
    }

    gradients.push(
      Object.freeze({
        topDepthM: upper.depthM,
        bottomDepthM: lower.depthM,
        midpointDepthM: (upper.depthM + lower.depthM) / 2,
        dRhoDzKgPerM4: dRhoDz,
        dTempDzCPerM: dTempDz,
      }),
    );
  }

  const surface = normalized[0]!;
  const bottom = normalized[normalized.length - 1]!;
  const totalDepthSpan = bottom.depthM - surface.depthM;
  const surfaceToBottomDeltaRhoKgM3 = bottom.densityKgM3 - surface.densityKgM3;
  const surfaceToBottomDeltaTempC = surface.tempC - bottom.tempC;

  // Exact trapezoidal depth-weighted mean density & piecewise-linear 1D Schmidt stability proxy (J/m^2).
  let densityIntegral = 0;
  for (let i = 0; i < normalized.length - 1; i += 1) {
    const upper = normalized[i]!;
    const lower = normalized[i + 1]!;
    const dz = lower.depthM - upper.depthM;
    densityIntegral += 0.5 * (upper.densityKgM3 + lower.densityKgM3) * dz;
  }
  const meanDensityKgM3 = densityIntegral / totalDepthSpan;
  const centerOfVolumeDepthM = (surface.depthM + bottom.depthM) / 2;

  let schmidtMoment = 0;
  for (let i = 0; i < normalized.length - 1; i += 1) {
    const upper = normalized[i]!;
    const lower = normalized[i + 1]!;
    const dz = lower.depthM - upper.depthM;
    const a0 = upper.depthM - centerOfVolumeDepthM;
    const b0 = upper.densityKgM3 - meanDensityKgM3;
    const b1 = (lower.densityKgM3 - upper.densityKgM3) / dz;
    schmidtMoment += a0 * b0 * dz + (a0 * b1 + b0) * ((dz * dz) / 2) + b1 * ((dz * dz * dz) / 3);
  }
  const schmidtStabilityProxyJM2 = GRAVITY_M_S2 * schmidtMoment;

  const isStratified =
    !hasDensityInversion &&
    surfaceToBottomDeltaRhoKgM3 >= 0.1 &&
    maxDensityGradient >= 0.05 &&
    maxGradientIdx >= 0;

  let thermoclineDepthM: number | null = null;
  let epilimnionBounds: LakeDepthZoneBounds;
  let metalimnionBounds: LakeDepthZoneBounds | null = null;
  let hypolimnionBounds: LakeDepthZoneBounds | null = null;

  if (isStratified) {
    const peakSegment = gradients[maxGradientIdx]!;
    thermoclineDepthM = peakSegment.midpointDepthM;
    const metaThreshold = Math.max(0.05, 0.25 * maxDensityGradient);

    let metaStartIdx = maxGradientIdx;
    while (metaStartIdx > 0 && gradients[metaStartIdx - 1]!.dRhoDzKgPerM4 >= metaThreshold) {
      metaStartIdx -= 1;
    }
    let metaEndIdx = maxGradientIdx;
    while (
      metaEndIdx < gradients.length - 1 &&
      gradients[metaEndIdx + 1]!.dRhoDzKgPerM4 >= metaThreshold
    ) {
      metaEndIdx += 1;
    }

    const metaTopM = gradients[metaStartIdx]!.topDepthM;
    const metaBottomM = gradients[metaEndIdx]!.bottomDepthM;

    epilimnionBounds = Object.freeze({
      topDepthM: surface.depthM,
      bottomDepthM: metaTopM,
      thicknessM: Math.max(0, metaTopM - surface.depthM),
    });
    metalimnionBounds = Object.freeze({
      topDepthM: metaTopM,
      bottomDepthM: metaBottomM,
      thicknessM: Math.max(0, metaBottomM - metaTopM),
    });
    hypolimnionBounds = Object.freeze({
      topDepthM: metaBottomM,
      bottomDepthM: bottom.depthM,
      thicknessM: Math.max(0, bottom.depthM - metaBottomM),
    });
  } else {
    epilimnionBounds = Object.freeze({
      topDepthM: surface.depthM,
      bottomDepthM: bottom.depthM,
      thicknessM: totalDepthSpan,
    });
  }

  // Hypolimnetic DO assessment (hypolimnion layers when stratified, else bottom third of column).
  const hypolimnionThresholdDepthM =
    hypolimnionBounds !== null
      ? hypolimnionBounds.topDepthM
      : surface.depthM + (2 / 3) * totalDepthSpan;
  const hypolimneticLayers = normalized.filter((l) => l.depthM >= hypolimnionThresholdDepthM);
  const doEvalLayers = hypolimneticLayers.length > 0 ? hypolimneticLayers : [bottom];

  let minHypolimneticDoMgL = Infinity;
  let doSum = 0;
  for (const layer of doEvalLayers) {
    if (layer.dissolvedOxygenMgL < minHypolimneticDoMgL) {
      minHypolimneticDoMgL = layer.dissolvedOxygenMgL;
    }
    doSum += layer.dissolvedOxygenMgL;
  }
  const meanHypolimneticDoMgL = doSum / doEvalLayers.length;
  const hypolimneticAnoxiaFlag = minHypolimneticDoMgL < 2.0;

  let anoxicDepthTopM: number | null = null;
  for (const layer of normalized) {
    if (layer.dissolvedOxygenMgL < 2.0) {
      anoxicDepthTopM = layer.depthM;
      break;
    }
  }

  let turnoverRisk: LakeTurnoverRisk;
  if (hasDensityInversion || schmidtStabilityProxyJM2 <= 5) {
    turnoverRisk = 'imminent';
  } else if (
    schmidtStabilityProxyJM2 < 25 ||
    (schmidtStabilityProxyJM2 < 50 && hypolimneticAnoxiaFlag)
  ) {
    turnoverRisk = 'high';
  } else if (
    schmidtStabilityProxyJM2 < 150 ||
    (hypolimneticAnoxiaFlag && schmidtStabilityProxyJM2 < 300)
  ) {
    turnoverRisk = 'moderate';
  } else {
    turnoverRisk = 'low';
  }

  const anoxicTurnoverHazard =
    hypolimneticAnoxiaFlag && (turnoverRisk === 'high' || turnoverRisk === 'imminent');

  return Object.freeze({
    layers: Object.freeze(normalized),
    gradients: Object.freeze(gradients),
    isStratified,
    hasDensityInversion,
    thermoclineDepthM,
    maxDensityGradientKgPerM4: maxDensityGradient,
    surfaceToBottomDeltaRhoKgM3,
    surfaceToBottomDeltaTempC,
    epilimnionBounds,
    metalimnionBounds,
    hypolimnionBounds,
    schmidtStabilityProxyJM2,
    minHypolimneticDoMgL,
    meanHypolimneticDoMgL,
    hypolimneticAnoxiaFlag,
    anoxicDepthTopM,
    turnoverRisk,
    anoxicTurnoverHazard,
  });
}

// ============================================================================
// 6. Coupled Geochemical Reaction-Transport Chain (Co-Solvency + pH/Eh Redox)
// ============================================================================

export type RedoxMobilizationMode =
  | 'none'
  | 'acid_leach_cation'
  | 'reductive_dissolution_oxyanion'
  | 'oxidative_mobilization';

export type GeochemicalSynergyDriver =
  | 'cosolvency_retardation_collapse'
  | 'sequential_daughter_accumulation'
  | 'acid_cation_leaching'
  | 'reductive_oxyanion_release'
  | 'oxidative_metal_mobilization';

export interface GeochemicalChainSpeciesInput {
  readonly id: string;
  readonly name: string;
  readonly initialConcMgL: number;
  readonly decayRatePerDay: number;
  readonly baseRetardation: number;
  readonly stoichiometricYieldFromPrev: number;
  readonly cosolvencyPowerSigma?: number;
  readonly solubilityLimitMgL?: number;
  readonly redoxMobilizationMode?: RedoxMobilizationMode;
}

export interface RedoxSensitiveMetalInput {
  readonly id: string;
  readonly name: string;
  readonly mode: Exclude<RedoxMobilizationMode, 'none'>;
  readonly baselineConcMgL: number;
}

export interface CoupledGeochemicalChainInput {
  readonly species: readonly GeochemicalChainSpeciesInput[];
  readonly tDays: number;
  readonly cosolventFraction: number;
  readonly defaultCosolvencySigma?: number;
  readonly groundwaterSeepageVelocityMPerDay?: number;
  readonly pH: number;
  readonly ehMv: number;
  readonly redoxSensitiveSpecies?: readonly RedoxSensitiveMetalInput[];
}

export interface GeochemicalChainSpeciesResult {
  readonly id: string;
  readonly name: string;
  readonly initialConcMgL: number;
  readonly finalConcMgL: number;
  readonly peakConcMgL: number;
  readonly timeOfPeakDays: number;
  readonly baseRetardation: number;
  readonly effectiveRetardation: number;
  readonly baseVelocityMPerDay: number;
  readonly effectiveVelocityMPerDay: number;
  readonly velocityAccelerationFactor: number;
  readonly solubilityEnhancementFactor: number;
  readonly effectiveSolubilityLimitMgL: number | null;
  readonly basePlumeDistanceM: number;
  readonly effectivePlumeDistanceM: number;
  readonly redoxMobilizationMode: RedoxMobilizationMode;
  readonly mobilizationMultiplier: number;
  readonly mobilizedConcMgL: number;
}

export interface RedoxMetalMobilizationResult {
  readonly id: string;
  readonly name: string;
  readonly mode: Exclude<RedoxMobilizationMode, 'none'>;
  readonly baselineConcMgL: number;
  readonly mobilizationMultiplier: number;
  readonly mobilizedConcMgL: number;
  readonly elevatedMobilizationFlag: boolean;
}

export interface CoupledGeochemicalChainResult {
  readonly tDays: number;
  readonly cosolventFraction: number;
  readonly pH: number;
  readonly ehMv: number;
  readonly rk4Steps: number;
  readonly speciesResults: readonly GeochemicalChainSpeciesResult[];
  readonly redoxMetalResults: readonly RedoxMetalMobilizationResult[];
  readonly maxVelocityAccelerationFactor: number;
  readonly maxMobilizationMultiplier: number;
  readonly hasCosolvencyAcceleration: boolean;
  readonly hasDaughterAccumulation: boolean;
  readonly hasRedoxOrPhMobilization: boolean;
  readonly nonLinearSynergyFlag: boolean;
  readonly synergisticRiskScore: number;
  readonly synergyDrivers: readonly GeochemicalSynergyDriver[];
  readonly riskTier: HydrogeologicalRiskTier;
}

export function computeEffectiveCosolventRetardation(
  baseRetardation: number,
  cosolventFraction: number,
  cosolvencyPowerSigma: number,
): number {
  const rBase = assertRange(baseRetardation, 1, 100000, 'baseRetardation');
  const fc = assertRange(cosolventFraction, 0, 0.5, 'cosolventFraction');
  const sigma = assertRange(cosolvencyPowerSigma, 0, 20, 'cosolvencyPowerSigma');
  return 1 + (rBase - 1) * Math.exp(-sigma * fc);
}

export function computeRedoxPhMobilizationMultiplier(
  mode: RedoxMobilizationMode,
  pH: number,
  ehMv: number,
): number {
  const safePh = assertRange(pH, 0, 14, 'pH');
  const safeEh = assertRange(ehMv, -800, 1200, 'ehMv');

  if (mode === 'none') {
    return 1.0;
  }
  if (mode === 'acid_leach_cation') {
    if (safePh >= 6.5) return 1.0;
    const acidStress = clamp((6.5 - safePh) / 4.0, 0, 1);
    return clamp(1.0 + 11.0 * Math.pow(acidStress, 1.35), 1.0, 12.0);
  }
  if (mode === 'reductive_dissolution_oxyanion') {
    const redoxStress = clamp((150 - safeEh) / 450, 0, 1);
    const alkalineBoost = safePh > 8.0 ? clamp((safePh - 8.0) / 3.0, 0, 0.35) : 0;
    const combined = clamp(redoxStress + alkalineBoost * (1 - 0.5 * redoxStress), 0, 1);
    return clamp(1.0 + 11.0 * Math.pow(combined, 1.25), 1.0, 12.0);
  }
  // oxidative_mobilization
  const oxStress = clamp((safeEh - 250) / 450, 0, 1);
  const carbonateBoost = safePh >= 7.5 ? clamp((safePh - 7.5) / 3.0, 0, 0.25) : 0;
  const combined = clamp(oxStress * (1 + carbonateBoost), 0, 1);
  return clamp(1.0 + 11.0 * Math.pow(combined, 1.25), 1.0, 12.0);
}

function evaluateChainDerivatives(
  conc: readonly number[],
  decayRates: readonly number[],
  yields: readonly number[],
): number[] {
  const n = conc.length;
  const deriv = new Array<number>(n);
  for (let i = 0; i < n; i += 1) {
    const cCurr = readNumberAt(conc, i);
    const kCurr = readNumberAt(decayRates, i);
    let rate = -kCurr * cCurr;
    if (i > 0) {
      const cPrev = readNumberAt(conc, i - 1);
      const kPrev = readNumberAt(decayRates, i - 1);
      const yCurr = readNumberAt(yields, i);
      rate += yCurr * kPrev * cPrev;
    }
    deriv[i] = rate;
  }
  return deriv;
}

export function simulateCoupledGeochemicalChain(
  input: CoupledGeochemicalChainInput,
): CoupledGeochemicalChainResult {
  if (input.species.length === 0) {
    throw new RangeError('species array must contain at least one chemical species');
  }

  const tDays = assertNonNegative(input.tDays, 'tDays');
  const cosolventFraction = assertRange(input.cosolventFraction, 0, 0.5, 'cosolventFraction');
  const defaultSigma = assertRange(
    input.defaultCosolvencySigma ?? 4.0,
    0,
    20,
    'defaultCosolvencySigma',
  );
  const seepageVelocityMPerDay = assertPositive(
    input.groundwaterSeepageVelocityMPerDay ?? 0.2,
    'groundwaterSeepageVelocityMPerDay',
  );
  const pH = assertRange(input.pH, 0, 14, 'pH');
  const ehMv = assertRange(input.ehMv, -800, 1200, 'ehMv');

  const n = input.species.length;
  const conc = new Array<number>(n);
  const peakConc = new Array<number>(n);
  const peakTime = new Array<number>(n);
  const decayRates = new Array<number>(n);
  const yields = new Array<number>(n);

  let maxK = 0;
  for (let i = 0; i < n; i += 1) {
    const sp = input.species[i]!;
    assertNonEmptyString(sp.id, `species[${i}].id`);
    assertNonEmptyString(sp.name, `species[${i}].name`);
    const c0 = assertNonNegative(sp.initialConcMgL, `species[${i}].initialConcMgL`);
    const k = assertNonNegative(sp.decayRatePerDay, `species[${i}].decayRatePerDay`);
    assertRange(sp.baseRetardation, 1, 100000, `species[${i}].baseRetardation`);
    const y = assertNonNegative(
      sp.stoichiometricYieldFromPrev,
      `species[${i}].stoichiometricYieldFromPrev`,
    );
    if (k > maxK) maxK = k;
    conc[i] = c0;
    peakConc[i] = c0;
    peakTime[i] = 0;
    decayRates[i] = k;
    yields[i] = i === 0 ? 0 : y;
  }

  const rk4Steps =
    tDays === 0
      ? 0
      : Math.max(100, Math.min(20000, Math.ceil(tDays * Math.max(1, maxK * 20))));

  if (rk4Steps > 0) {
    const dt = tDays / rk4Steps;
    for (let step = 1; step <= rk4Steps; step += 1) {
      const k1 = evaluateChainDerivatives(conc, decayRates, yields);
      const mid1 = conc.map((c, idx) => c + 0.5 * dt * readNumberAt(k1, idx));
      const k2 = evaluateChainDerivatives(mid1, decayRates, yields);
      const mid2 = conc.map((c, idx) => c + 0.5 * dt * readNumberAt(k2, idx));
      const k3 = evaluateChainDerivatives(mid2, decayRates, yields);
      const end3 = conc.map((c, idx) => c + dt * readNumberAt(k3, idx));
      const k4 = evaluateChainDerivatives(end3, decayRates, yields);

      const currentTime = step * dt;
      for (let i = 0; i < n; i += 1) {
        const nextVal = Math.max(
          0,
          readNumberAt(conc, i) +
            (dt / 6) *
              (readNumberAt(k1, i) +
                2 * readNumberAt(k2, i) +
                2 * readNumberAt(k3, i) +
                readNumberAt(k4, i)),
        );
        conc[i] = nextVal;
        if (nextVal > readNumberAt(peakConc, i)) {
          peakConc[i] = nextVal;
          peakTime[i] = currentTime;
        }
      }
    }
  }

  let maxVelocityAccelerationFactor = 1.0;
  let maxMobilizationMultiplier = 1.0;
  let hasDaughterAccumulation = false;
  const driverSet = new Set<GeochemicalSynergyDriver>();

  const speciesResults: GeochemicalChainSpeciesResult[] = [];
  for (let i = 0; i < n; i += 1) {
    const sp = input.species[i]!;
    const sigma =
      sp.cosolvencyPowerSigma !== undefined
        ? assertRange(sp.cosolvencyPowerSigma, 0, 20, `species[${i}].cosolvencyPowerSigma`)
        : defaultSigma;
    const rEff = computeEffectiveCosolventRetardation(sp.baseRetardation, cosolventFraction, sigma);
    const baseVel = seepageVelocityMPerDay / sp.baseRetardation;
    const effVel = seepageVelocityMPerDay / rEff;
    const accel = sp.baseRetardation / rEff;
    const solubilityEnhancement = Math.exp(sigma * cosolventFraction);
    const effectiveSolubilityLimitMgL =
      sp.solubilityLimitMgL !== undefined
        ? assertPositive(sp.solubilityLimitMgL, `species[${i}].solubilityLimitMgL`) *
          solubilityEnhancement
        : null;

    if (accel > maxVelocityAccelerationFactor) {
      maxVelocityAccelerationFactor = accel;
    }

    const mode: RedoxMobilizationMode = sp.redoxMobilizationMode ?? 'none';
    const mobMult = computeRedoxPhMobilizationMultiplier(mode, pH, ehMv);
    if (mobMult > maxMobilizationMultiplier) {
      maxMobilizationMultiplier = mobMult;
    }
    if (mobMult >= 2.0) {
      if (mode === 'acid_leach_cation') driverSet.add('acid_cation_leaching');
      if (mode === 'reductive_dissolution_oxyanion') driverSet.add('reductive_oxyanion_release');
      if (mode === 'oxidative_mobilization') driverSet.add('oxidative_metal_mobilization');
    }

    const finalC = readNumberAt(conc, i);
    const peakC = readNumberAt(peakConc, i);
    if (i > 0 && peakC > sp.initialConcMgL + 1e-9) {
      hasDaughterAccumulation = true;
    }

    speciesResults.push(
      Object.freeze({
        id: sp.id.trim(),
        name: sp.name.trim(),
        initialConcMgL: sp.initialConcMgL,
        finalConcMgL: finalC,
        peakConcMgL: peakC,
        timeOfPeakDays: readNumberAt(peakTime, i),
        baseRetardation: sp.baseRetardation,
        effectiveRetardation: rEff,
        baseVelocityMPerDay: baseVel,
        effectiveVelocityMPerDay: effVel,
        velocityAccelerationFactor: accel,
        solubilityEnhancementFactor: solubilityEnhancement,
        effectiveSolubilityLimitMgL,
        basePlumeDistanceM: baseVel * tDays,
        effectivePlumeDistanceM: effVel * tDays,
        redoxMobilizationMode: mode,
        mobilizationMultiplier: mobMult,
        mobilizedConcMgL: finalC * mobMult,
      }),
    );
  }

  const redoxMetalResults: RedoxMetalMobilizationResult[] = [];
  for (let i = 0; i < (input.redoxSensitiveSpecies?.length ?? 0); i += 1) {
    const metal = input.redoxSensitiveSpecies![i]!;
    const id = assertNonEmptyString(metal.id, `redoxSensitiveSpecies[${i}].id`);
    const name = assertNonEmptyString(metal.name, `redoxSensitiveSpecies[${i}].name`);
    const baseline = assertNonNegative(
      metal.baselineConcMgL,
      `redoxSensitiveSpecies[${i}].baselineConcMgL`,
    );
    const mult = computeRedoxPhMobilizationMultiplier(metal.mode, pH, ehMv);
    if (mult > maxMobilizationMultiplier) {
      maxMobilizationMultiplier = mult;
    }
    const elevated = mult >= 2.0;
    if (elevated) {
      if (metal.mode === 'acid_leach_cation') driverSet.add('acid_cation_leaching');
      if (metal.mode === 'reductive_dissolution_oxyanion') {
        driverSet.add('reductive_oxyanion_release');
      }
      if (metal.mode === 'oxidative_mobilization') driverSet.add('oxidative_metal_mobilization');
    }
    redoxMetalResults.push(
      Object.freeze({
        id,
        name,
        mode: metal.mode,
        baselineConcMgL: baseline,
        mobilizationMultiplier: mult,
        mobilizedConcMgL: baseline * mult,
        elevatedMobilizationFlag: elevated,
      }),
    );
  }

  const hasCosolvencyAcceleration = cosolventFraction > 0 && maxVelocityAccelerationFactor > 1.15;
  const hasRedoxOrPhMobilization = maxMobilizationMultiplier >= 2.0;

  if (hasCosolvencyAcceleration) {
    driverSet.add('cosolvency_retardation_collapse');
  }
  if (hasDaughterAccumulation) {
    driverSet.add('sequential_daughter_accumulation');
  }

  const activeStressorCount =
    (hasCosolvencyAcceleration ? 1 : 0) +
    (hasDaughterAccumulation ? 1 : 0) +
    (hasRedoxOrPhMobilization ? 1 : 0);

  const nonLinearSynergyFlag = activeStressorCount >= 2;

  const cosolventComponent = clamp((maxVelocityAccelerationFactor - 1) * 18, 0, 35);
  const mobilizationComponent = clamp((maxMobilizationMultiplier - 1) * 4.5, 0, 40);
  const daughterComponent = hasDaughterAccumulation ? 15 : 0;
  const interactionBonus = nonLinearSynergyFlag ? 10 * (activeStressorCount - 1) : 0;
  const synergisticRiskScore = clamp(
    cosolventComponent + mobilizationComponent + daughterComponent + interactionBonus,
    0,
    100,
  );

  let riskTier: HydrogeologicalRiskTier;
  if (synergisticRiskScore >= 70 || (nonLinearSynergyFlag && maxMobilizationMultiplier >= 6.0)) {
    riskTier = 'critical';
  } else if (synergisticRiskScore >= 45 || nonLinearSynergyFlag) {
    riskTier = 'high';
  } else if (synergisticRiskScore >= 20) {
    riskTier = 'moderate';
  } else {
    riskTier = 'low';
  }

  const orderedDrivers = [...driverSet].sort();

  return Object.freeze({
    tDays,
    cosolventFraction,
    pH,
    ehMv,
    rk4Steps,
    speciesResults: Object.freeze(speciesResults),
    redoxMetalResults: Object.freeze(redoxMetalResults),
    maxVelocityAccelerationFactor,
    maxMobilizationMultiplier,
    hasCosolvencyAcceleration,
    hasDaughterAccumulation,
    hasRedoxOrPhMobilization,
    nonLinearSynergyFlag,
    synergisticRiskScore,
    synergyDrivers: Object.freeze(orderedDrivers),
    riskTier,
  });
}

// ============================================================================
// 7. 3D Georeferenced Field Photolog Custody Engine
// ============================================================================

export interface Point3D {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface FieldPhotologEntryInput {
  readonly id: string;
  readonly coordinates: Point3D;
  readonly elementId?: string | null;
  readonly boreholeDepthM?: number | null;
  readonly cameraAzimuthDeg: number;
  readonly capturedAtIso: string;
  readonly sha256Hex: string;
  readonly caption: string;
  readonly tags: readonly string[];
  readonly observerName: string;
  readonly mimeType: string;
}

export interface FieldPhotologEntry {
  readonly id: string;
  readonly coordinates: Point3D;
  readonly elementId: string | null;
  readonly boreholeDepthM: number | null;
  readonly cameraAzimuthDeg: number;
  readonly capturedAtIso: string;
  readonly sha256Hex: string;
  readonly caption: string;
  readonly tags: readonly string[];
  readonly observerName: string;
  readonly mimeType: string;
}

export interface FieldPhotologSpatialFilter {
  readonly center: Point3D;
  readonly radiusM: number;
  readonly minBoreholeDepthM?: number;
  readonly maxBoreholeDepthM?: number;
  readonly elementId?: string;
  readonly requiredTags?: readonly string[];
  readonly use2DHorizontalDistance?: boolean;
}

export interface FieldPhotologSpatialMatch {
  readonly entry: FieldPhotologEntry;
  readonly distanceM: number;
}

export interface PhotologBoundingBox3D {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface PhotologCustodyManifestOptions {
  readonly snapshotId?: string;
  readonly schemaVersion?: string;
}

export interface PhotologCustodyManifest {
  readonly schemaVersion: string;
  readonly snapshotId: string | null;
  readonly entryCount: number;
  readonly uniqueSha256Count: number;
  readonly earliestCapturedAtIso: string | null;
  readonly latestCapturedAtIso: string | null;
  readonly boundingBox: PhotologBoundingBox3D | null;
  readonly entries: readonly FieldPhotologEntry[];
  readonly canonicalDigestInput: string;
  readonly manifestSha256Hex: string;
}

export function isValidSha256Hex(value: string): boolean {
  return typeof value === 'string' && SHA256_HEX_REGEX.test(value);
}

function normalizeIsoTimestamp(raw: string, fieldName: string): string {
  const trimmed = assertNonEmptyString(raw, fieldName);
  if (!ISO_DATETIME_REGEX.test(trimmed)) {
    throw new RangeError(`${fieldName} must be a valid ISO-8601 timestamp with timezone`);
  }
  const parsedMs = Date.parse(trimmed);
  if (!Number.isFinite(parsedMs)) {
    throw new RangeError(`${fieldName} is not a parseable date-time: ${trimmed}`);
  }
  return new Date(parsedMs).toISOString();
}

export function createFieldPhotologEntry(input: FieldPhotologEntryInput): FieldPhotologEntry {
  const id = assertNonEmptyString(input.id, 'id');
  const x = assertFinite(input.coordinates.x, 'coordinates.x');
  const y = assertFinite(input.coordinates.y, 'coordinates.y');
  const z = assertFinite(input.coordinates.z, 'coordinates.z');

  const elementId =
    input.elementId === undefined || input.elementId === null
      ? null
      : assertNonEmptyString(input.elementId, 'elementId');

  const boreholeDepthM =
    input.boreholeDepthM === undefined || input.boreholeDepthM === null
      ? null
      : assertNonNegative(input.boreholeDepthM, 'boreholeDepthM');

  const rawAzimuth = assertRange(input.cameraAzimuthDeg, 0, 360, 'cameraAzimuthDeg');
  const cameraAzimuthDeg = rawAzimuth === 360 ? 0 : rawAzimuth;

  const capturedAtIso = normalizeIsoTimestamp(input.capturedAtIso, 'capturedAtIso');

  if (!isValidSha256Hex(input.sha256Hex)) {
    throw new RangeError('sha256Hex must be an exact 64-character hexadecimal SHA-256 digest');
  }
  const sha256Hex = input.sha256Hex.toLowerCase();

  const caption = assertNonEmptyString(input.caption, 'caption');
  const observerName = assertNonEmptyString(input.observerName, 'observerName');
  const mimeTypeRaw = assertNonEmptyString(input.mimeType, 'mimeType').toLowerCase();
  if (!IMAGE_MIME_REGEX.test(mimeTypeRaw)) {
    throw new RangeError(`mimeType must be a valid image/* MIME type, received ${mimeTypeRaw}`);
  }

  const normalizedTagSet = new Set<string>();
  for (let i = 0; i < input.tags.length; i += 1) {
    const tag = assertNonEmptyString(input.tags[i]!, `tags[${i}]`);
    normalizedTagSet.add(tag);
  }
  const tags = Object.freeze([...normalizedTagSet].sort());

  return Object.freeze({
    id,
    coordinates: Object.freeze({ x, y, z }),
    elementId,
    boreholeDepthM,
    cameraAzimuthDeg,
    capturedAtIso,
    sha256Hex,
    caption,
    tags,
    observerName,
    mimeType: mimeTypeRaw,
  });
}

export function filterFieldPhotologByRadius(
  entries: readonly FieldPhotologEntry[],
  filter: FieldPhotologSpatialFilter,
): readonly FieldPhotologSpatialMatch[] {
  const cx = assertFinite(filter.center.x, 'center.x');
  const cy = assertFinite(filter.center.y, 'center.y');
  const cz = assertFinite(filter.center.z, 'center.z');
  const radiusM = assertNonNegative(filter.radiusM, 'radiusM');

  const minDepth =
    filter.minBoreholeDepthM !== undefined
      ? assertNonNegative(filter.minBoreholeDepthM, 'minBoreholeDepthM')
      : undefined;
  const maxDepth =
    filter.maxBoreholeDepthM !== undefined
      ? assertNonNegative(filter.maxBoreholeDepthM, 'maxBoreholeDepthM')
      : undefined;
  if (minDepth !== undefined && maxDepth !== undefined && minDepth > maxDepth) {
    throw new RangeError('minBoreholeDepthM must be less than or equal to maxBoreholeDepthM');
  }

  const requiredTags =
    filter.requiredTags !== undefined
      ? filter.requiredTags.map((tag, idx) => assertNonEmptyString(tag, `requiredTags[${idx}]`))
      : undefined;
  const elementFilter =
    filter.elementId !== undefined ? assertNonEmptyString(filter.elementId, 'elementId') : undefined;
  const horizontalOnly = filter.use2DHorizontalDistance === true;

  const matches: FieldPhotologSpatialMatch[] = [];
  for (const entry of entries) {
    const dx = entry.coordinates.x - cx;
    const dy = entry.coordinates.y - cy;
    const dz = horizontalOnly ? 0 : entry.coordinates.z - cz;
    const distanceM = Math.sqrt(dx * dx + dy * dy + dz * dz);

    if (distanceM > radiusM + 1e-12) {
      continue;
    }
    if (elementFilter !== undefined && entry.elementId !== elementFilter) {
      continue;
    }
    if (minDepth !== undefined || maxDepth !== undefined) {
      if (entry.boreholeDepthM === null) {
        continue;
      }
      if (minDepth !== undefined && entry.boreholeDepthM < minDepth) {
        continue;
      }
      if (maxDepth !== undefined && entry.boreholeDepthM > maxDepth) {
        continue;
      }
    }
    if (requiredTags !== undefined) {
      const hasAll = requiredTags.every((tag) => entry.tags.includes(tag));
      if (!hasAll) {
        continue;
      }
    }

    matches.push(Object.freeze({ entry, distanceM }));
  }

  matches.sort((a, b) => {
    if (a.distanceM !== b.distanceM) return a.distanceM - b.distanceM;
    if (a.entry.capturedAtIso !== b.entry.capturedAtIso) {
      return a.entry.capturedAtIso < b.entry.capturedAtIso ? -1 : 1;
    }
    return a.entry.id < b.entry.id ? -1 : a.entry.id > b.entry.id ? 1 : 0;
  });

  return Object.freeze(matches);
}

export function buildPhotologCustodyManifest(
  entries: readonly FieldPhotologEntry[],
  options?: PhotologCustodyManifestOptions,
): PhotologCustodyManifest {
  const schemaVersion =
    options?.schemaVersion !== undefined
      ? assertNonEmptyString(options.schemaVersion, 'schemaVersion')
      : 'ecbt-photolog-custody/v1';
  const snapshotId =
    options?.snapshotId !== undefined ? assertNonEmptyString(options.snapshotId, 'snapshotId') : null;

  const seenIds = new Set<string>();
  const shaSet = new Set<string>();

  for (const entry of entries) {
    if (seenIds.has(entry.id)) {
      throw new RangeError(`Duplicate photolog entry id in custody manifest: ${entry.id}`);
    }
    if (!isValidSha256Hex(entry.sha256Hex)) {
      throw new RangeError(`Invalid sha256Hex on entry ${entry.id}`);
    }
    seenIds.add(entry.id);
    shaSet.add(entry.sha256Hex.toLowerCase());
  }

  const sorted = [...entries].sort((a, b) => {
    if (a.capturedAtIso !== b.capturedAtIso) {
      return a.capturedAtIso < b.capturedAtIso ? -1 : 1;
    }
    if (a.id !== b.id) {
      return a.id < b.id ? -1 : 1;
    }
    return a.sha256Hex < b.sha256Hex ? -1 : a.sha256Hex > b.sha256Hex ? 1 : 0;
  });

  let boundingBox: PhotologBoundingBox3D | null = null;
  if (sorted.length > 0) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const entry of sorted) {
      const pt = entry.coordinates;
      minX = Math.min(minX, pt.x);
      maxX = Math.max(maxX, pt.x);
      minY = Math.min(minY, pt.y);
      maxY = Math.max(maxY, pt.y);
      minZ = Math.min(minZ, pt.z);
      maxZ = Math.max(maxZ, pt.z);
    }
    boundingBox = Object.freeze({ minX, maxX, minY, maxY, minZ, maxZ });
  }

  const lines = sorted.map(
    (entry) =>
      `${entry.id}|${entry.capturedAtIso}|${entry.sha256Hex}|${entry.coordinates.x}|${entry.coordinates.y}|${entry.coordinates.z}|${entry.elementId ?? ''}|${entry.boreholeDepthM ?? ''}`,
  );
  const headerLine = `${schemaVersion}|${snapshotId ?? ''}|${sorted.length}`;
  const canonicalDigestInput = [headerLine, ...lines].join('\n');
  const manifestSha256Hex = sha256PureHex(canonicalDigestInput);

  const first = sorted[0];
  const last = sorted[sorted.length - 1];

  return Object.freeze({
    schemaVersion,
    snapshotId,
    entryCount: sorted.length,
    uniqueSha256Count: shaSet.size,
    earliestCapturedAtIso: first !== undefined ? first.capturedAtIso : null,
    latestCapturedAtIso: last !== undefined ? last.capturedAtIso : null,
    boundingBox,
    entries: Object.freeze(sorted),
    canonicalDigestInput,
    manifestSha256Hex,
  });
}
