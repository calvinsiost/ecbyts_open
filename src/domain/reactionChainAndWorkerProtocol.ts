// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-018).

/**
 * First-order sequential chemical reaction / biodegradation kinetics engine
 * (Bateman stoichiometric decay in molar coordinates) and deterministic,
 * structuredClone-safe Compute / Offscreen Worker protocol.
 */

export const MOLAR_CONSERVATION_TOLERANCE_PCT = 1e-4 as const;
export const DEFAULT_REACTION_CHAIN_STEP_COUNT = 200 as const;
export const MAX_REACTION_CHAIN_STEP_COUNT = 100_000 as const;

export const WORKER_PROTOCOL_VERSION = 'ecbt.compute-worker/1.0.0' as const;
export const REACTION_CHAIN_JOB_KIND = 'reaction_chain.first_order_decay' as const;
export const DEFAULT_WORKER_TIMEOUT_MS = 10_000 as const;
export const DEFAULT_INITIAL_EPOCH_ID = 'epoch-1' as const;

const LN2 = Math.LN2;
const UNIFORMIZATION_MAX_STEP_NORM = 0.5;
const UNIFORMIZATION_MAX_TAYLOR_TERMS = 28;
const UNIFORMIZATION_CONVERGENCE_EPS = 1e-18;
const MAX_SCALING_SQUARINGS = 1020;
const RK4_RTOL = 1e-10;
const RK4_MAX_SUBSTEPS_PER_INTERVAL = 50_000;

const KNOWN_ELEVATED_TOXICITY_METABOLITE_IDS: ReadonlySet<string> = new Set([
  'VC',
  'VINYL_CHLORIDE',
  'VINYL-CHLORIDE',
  'CLORETO_DE_VINILA',
  'CLORETO-DE-VINILA',
]);

const KNOWN_ELEVATED_TOXICITY_CAS: ReadonlySet<string> = new Set(['75-01-4']);

// ---------------------------------------------------------------------------
// Part 1: First-Order Sequential Reaction / Biodegradation Chain Engine
// ---------------------------------------------------------------------------

export type ReactionChainErrorCode =
  | 'EMPTY_SPECIES_CHAIN'
  | 'INVALID_SPECIES_ID'
  | 'DUPLICATE_SPECIES_ID'
  | 'INVALID_MOLAR_MASS'
  | 'NEGATIVE_INITIAL_CONCENTRATION'
  | 'NEGATIVE_DECAY_RATE'
  | 'INVALID_YIELD_FRACTION'
  | 'INVALID_TARGET_LIMIT'
  | 'INVALID_DURATION'
  | 'INVALID_STEP_COUNT'
  | 'UNSUPPORTED_INTEGRATION_METHOD';

export interface ReactionChainValidationIssue {
  readonly code: ReactionChainErrorCode;
  readonly field: string;
  readonly speciesId?: string;
  readonly message: string;
}

export interface ReactionChainValidationResult {
  readonly valid: boolean;
  readonly issues: readonly ReactionChainValidationIssue[];
}

export class ReactionChainValidationError extends Error {
  readonly code: ReactionChainErrorCode;
  readonly issues: readonly ReactionChainValidationIssue[];

  constructor(issues: readonly ReactionChainValidationIssue[]) {
    const primary = issues[0];
    const code: ReactionChainErrorCode = primary?.code ?? 'EMPTY_SPECIES_CHAIN';
    const summary = issues.map((issue) => `[${issue.code}] ${issue.message}`).join('; ');
    super(`Invalid reaction chain specification: ${summary}`);
    this.name = 'ReactionChainValidationError';
    this.code = code;
    this.issues = issues;
  }
}

export interface ReactionSpeciesSpec {
  readonly id: string;
  readonly name?: string;
  readonly casNumber?: string;
  readonly molarMassGPerMol: number;
  readonly initialConcMgL: number;
  readonly decayRatePerDay: number;
  readonly yieldFractionFromParent?: number;
  readonly targetLimitMgL?: number;
  readonly elevatedToxicityMetabolite?: boolean;
}

export interface ReactionChainPreset {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly referenceNote: string;
  readonly defaultDurationDays: number;
  readonly defaultStepCount: number;
  readonly species: readonly ReactionSpeciesSpec[];
}

export type ReactionChainIntegrationMethod = 'matrix_exponential' | 'adaptive_rk4';

export interface ReactionChainSimulationInput {
  readonly species: readonly ReactionSpeciesSpec[];
  readonly durationDays: number;
  readonly stepCount?: number;
  readonly targetLimitsMgL?: Readonly<Record<string, number>>;
  readonly method?: ReactionChainIntegrationMethod;
}

export interface ChlorinatedEthenesOverrides {
  readonly initialPceMgL?: number;
  readonly durationDays?: number;
  readonly stepCount?: number;
  readonly decayRatesPerDay?: Readonly<Partial<Record<string, number>>>;
  readonly targetLimitsMgL?: Readonly<Record<string, number>>;
  readonly method?: ReactionChainIntegrationMethod;
}

export type ReactionAlertCode =
  | 'TOXIC_METABOLITE_LIMIT_EXCEEDED'
  | 'SPECIES_TARGET_LIMIT_EXCEEDED';

export type ReactionAlertSeverity = 'critical' | 'warning';

export interface ReactionChainAlert {
  readonly code: ReactionAlertCode;
  readonly severity: ReactionAlertSeverity;
  readonly speciesId: string;
  readonly speciesName: string;
  readonly chainIndex: number;
  readonly isIntermediateMetabolite: boolean;
  readonly isElevatedToxicityMetabolite: boolean;
  readonly targetLimitMgL: number;
  readonly peakConcMgL: number;
  readonly timeOfPeakDays: number;
  readonly exceedanceRatio: number;
  readonly firstExceedanceDay: number;
  readonly lastExceedanceDay: number;
  readonly message: string;
}

export interface ReactionSpeciesTimeSeries {
  readonly id: string;
  readonly name: string;
  readonly casNumber?: string;
  readonly chainIndex: number;
  readonly molarMassGPerMol: number;
  readonly decayRatePerDay: number;
  readonly halfLifeDays: number | null;
  readonly yieldFractionFromParent: number;
  readonly initialConcMgL: number;
  readonly initialConcMmolL: number;
  readonly finalConcMgL: number;
  readonly finalConcMmolL: number;
  readonly peakConcMgL: number;
  readonly peakConcMmolL: number;
  readonly timeOfPeakDays: number;
  readonly peakIndex: number;
  readonly targetLimitMgL: number | null;
  readonly exceedsTargetLimit: boolean;
  readonly concentrationsMgL: readonly number[];
  readonly concentrationsMmolL: readonly number[];
}

export interface ReactionChainSimulationResult {
  readonly method: ReactionChainIntegrationMethod;
  readonly durationDays: number;
  readonly stepCount: number;
  readonly dtDays: number;
  readonly timesDays: readonly number[];
  readonly species: readonly ReactionSpeciesTimeSeries[];
  readonly speciesById: Readonly<Record<string, ReactionSpeciesTimeSeries>>;
  readonly isClosedMolarChain: boolean;
  readonly initialTotalMolarMmolL: number;
  readonly finalTrackedMolarMmolL: number;
  readonly finalSinkMolarMmolL: number;
  readonly trackedMolarSumSeriesMmolL: readonly number[];
  readonly unmodeledSinkSeriesMmolL: readonly number[];
  readonly maxAbsMolarDriftMmolL: number;
  readonly molarConservationErrorPct: number;
  readonly molarConservationPassed: boolean;
  readonly alerts: readonly ReactionChainAlert[];
  readonly hasToxicMetaboliteAlert: boolean;
}

/**
 * Anaerobic reductive dechlorination preset for chlorinated ethenes:
 *   PCE (165.83) -> TCE (131.39) -> cis-1,2-DCE (96.94) -> Vinyl Chloride (62.50) -> Ethene (28.05)
 * Molar masses follow IUPAC standard atomic weights (g/mol = mg/mmol).
 * Target groundwater reference limits reflect CONAMA 420 / CETESB DD 125/2021 & USEPA MCL thresholds (mg/L).
 */
export const CHLORINATED_ETHENES_CHAIN_PRESET: ReactionChainPreset = Object.freeze({
  id: 'chlorinated-ethenes-reductive-dechlorination',
  name: 'Chlorinated Ethenes Anaerobic Reductive Dechlorination (PCE -> Ethene)',
  description:
    'Sequential first-order biodegradation chain converting Tetrachloroethene (PCE) through Trichloroethene (TCE), cis-1,2-Dichloroethene (cis-1,2-DCE), and carcinogenic Vinyl Chloride (VC) to benign Ethene under anaerobic aquifer conditions.',
  referenceNote:
    'IUPAC molar masses (g/mol); first-order anaerobic attenuation kinetics (USEPA EPA/600/R-98/128); target limits in mg/L (CONAMA 420 / CETESB DD 125/2021).',
  defaultDurationDays: 1200,
  defaultStepCount: 240,
  species: Object.freeze([
    Object.freeze({
      id: 'PCE',
      name: 'Tetrachloroethene (PCE)',
      casNumber: '127-18-4',
      molarMassGPerMol: 165.83,
      initialConcMgL: 10.0,
      decayRatePerDay: 0.015,
      targetLimitMgL: 0.04,
      elevatedToxicityMetabolite: false,
    }),
    Object.freeze({
      id: 'TCE',
      name: 'Trichloroethene (TCE)',
      casNumber: '79-01-6',
      molarMassGPerMol: 131.39,
      initialConcMgL: 0,
      decayRatePerDay: 0.012,
      yieldFractionFromParent: 1,
      targetLimitMgL: 0.02,
      elevatedToxicityMetabolite: false,
    }),
    Object.freeze({
      id: 'cis-1,2-DCE',
      name: 'cis-1,2-Dichloroethene (cis-1,2-DCE)',
      casNumber: '156-59-2',
      molarMassGPerMol: 96.94,
      initialConcMgL: 0,
      decayRatePerDay: 0.008,
      yieldFractionFromParent: 1,
      targetLimitMgL: 0.05,
      elevatedToxicityMetabolite: false,
    }),
    Object.freeze({
      id: 'VC',
      name: 'Vinyl Chloride (VC)',
      casNumber: '75-01-4',
      molarMassGPerMol: 62.5,
      initialConcMgL: 0,
      decayRatePerDay: 0.005,
      yieldFractionFromParent: 1,
      targetLimitMgL: 0.002,
      elevatedToxicityMetabolite: true,
    }),
    Object.freeze({
      id: 'ETHENE',
      name: 'Ethene',
      casNumber: '74-85-1',
      molarMassGPerMol: 28.05,
      initialConcMgL: 0,
      decayRatePerDay: 0,
      yieldFractionFromParent: 1,
      elevatedToxicityMetabolite: false,
    }),
  ]),
});

/**
 * Converts mass concentration (mg/L) to molar concentration (mmol/L).
 * Because 1 g/mol === 1 mg/mmol, dividing mg/L by molarMassGPerMol yields exact mmol/L.
 */
export function mgLToMmolL(concMgL: number, molarMassGPerMol: number): number {
  if (!Number.isFinite(concMgL) || !Number.isFinite(molarMassGPerMol) || molarMassGPerMol <= 0) {
    throw new ReactionChainValidationError([
      {
        code: 'INVALID_MOLAR_MASS',
        field: 'molarMassGPerMol',
        message: 'Conversion mg/L -> mmol/L requires finite concentration and molarMassGPerMol > 0.',
      },
    ]);
  }
  return concMgL / molarMassGPerMol;
}

/**
 * Converts molar concentration (mmol/L) back to mass concentration (mg/L).
 */
export function mmolLToMgL(concMmolL: number, molarMassGPerMol: number): number {
  if (!Number.isFinite(concMmolL) || !Number.isFinite(molarMassGPerMol) || molarMassGPerMol <= 0) {
    throw new ReactionChainValidationError([
      {
        code: 'INVALID_MOLAR_MASS',
        field: 'molarMassGPerMol',
        message: 'Conversion mmol/L -> mg/L requires finite molar concentration and molarMassGPerMol > 0.',
      },
    ]);
  }
  return concMmolL * molarMassGPerMol;
}

/**
 * Builds a ready-to-run simulation input based on `CHLORINATED_ETHENES_CHAIN_PRESET`
 * with optional overrides for initial PCE concentration, horizon, decay rates, and limits.
 */
export function createChlorinatedEthenesChainInput(
  overrides?: ChlorinatedEthenesOverrides,
): ReactionChainSimulationInput {
  const species = CHLORINATED_ETHENES_CHAIN_PRESET.species.map((spec, idx): ReactionSpeciesSpec => {
    const rateOverride = overrides?.decayRatesPerDay?.[spec.id];
    const initialConcMgL =
      idx === 0 && overrides?.initialPceMgL !== undefined
        ? overrides.initialPceMgL
        : spec.initialConcMgL;
    const decayRatePerDay = rateOverride !== undefined ? rateOverride : spec.decayRatePerDay;
    return {
      ...spec,
      initialConcMgL,
      decayRatePerDay,
    };
  });

  return {
    species,
    durationDays: overrides?.durationDays ?? CHLORINATED_ETHENES_CHAIN_PRESET.defaultDurationDays,
    stepCount: overrides?.stepCount ?? CHLORINATED_ETHENES_CHAIN_PRESET.defaultStepCount,
    ...(overrides?.targetLimitsMgL !== undefined
      ? { targetLimitsMgL: overrides.targetLimitsMgL }
      : {}),
    ...(overrides?.method !== undefined ? { method: overrides.method } : {}),
  };
}

/**
 * Validates a reaction chain simulation input without throwing, returning
 * machine-readable validation issues for preflight checks and UI/agent diagnostics.
 */
export function validateReactionChainInput(
  input: ReactionChainSimulationInput,
): ReactionChainValidationResult {
  const issues: ReactionChainValidationIssue[] = [];

  if (!Array.isArray(input.species) || input.species.length === 0) {
    issues.push({
      code: 'EMPTY_SPECIES_CHAIN',
      field: 'species',
      message: 'Reaction chain must contain at least one chemical species.',
    });
  }

  if (!Number.isFinite(input.durationDays) || input.durationDays <= 0) {
    issues.push({
      code: 'INVALID_DURATION',
      field: 'durationDays',
      message: `durationDays must be a finite number > 0; received ${String(input.durationDays)}.`,
    });
  }

  if (input.stepCount !== undefined) {
    if (
      !Number.isInteger(input.stepCount) ||
      input.stepCount < 1 ||
      input.stepCount > MAX_REACTION_CHAIN_STEP_COUNT
    ) {
      issues.push({
        code: 'INVALID_STEP_COUNT',
        field: 'stepCount',
        message: `stepCount must be an integer between 1 and ${MAX_REACTION_CHAIN_STEP_COUNT}; received ${String(input.stepCount)}.`,
      });
    }
  }

  if (
    input.method !== undefined &&
    input.method !== 'matrix_exponential' &&
    input.method !== 'adaptive_rk4'
  ) {
    issues.push({
      code: 'UNSUPPORTED_INTEGRATION_METHOD',
      field: 'method',
      message: `Unsupported integration method "${String(input.method)}".`,
    });
  }

  const seenIds = new Set<string>();
  for (let i = 0; i < input.species.length; i += 1) {
    const spec = input.species[i];
    if (spec === undefined) {
      continue;
    }
    const trimmedId = typeof spec.id === 'string' ? spec.id.trim() : '';
    if (trimmedId.length === 0) {
      issues.push({
        code: 'INVALID_SPECIES_ID',
        field: `species[${i}].id`,
        message: `Species at index ${i} must have a non-empty id.`,
      });
    } else if (seenIds.has(trimmedId)) {
      issues.push({
        code: 'DUPLICATE_SPECIES_ID',
        field: `species[${i}].id`,
        speciesId: trimmedId,
        message: `Duplicate species id "${trimmedId}" at index ${i}.`,
      });
    } else {
      seenIds.add(trimmedId);
    }

    const speciesTag = trimmedId.length > 0 ? trimmedId : `#${i}`;

    if (!Number.isFinite(spec.molarMassGPerMol) || spec.molarMassGPerMol <= 0) {
      issues.push({
        code: 'INVALID_MOLAR_MASS',
        field: `species[${i}].molarMassGPerMol`,
        speciesId: speciesTag,
        message: `Species "${speciesTag}" requires finite molarMassGPerMol > 0; received ${String(spec.molarMassGPerMol)}.`,
      });
    }

    if (!Number.isFinite(spec.initialConcMgL) || spec.initialConcMgL < 0) {
      issues.push({
        code: 'NEGATIVE_INITIAL_CONCENTRATION',
        field: `species[${i}].initialConcMgL`,
        speciesId: speciesTag,
        message: `Species "${speciesTag}" requires finite initialConcMgL >= 0; received ${String(spec.initialConcMgL)}.`,
      });
    }

    if (!Number.isFinite(spec.decayRatePerDay) || spec.decayRatePerDay < 0) {
      issues.push({
        code: 'NEGATIVE_DECAY_RATE',
        field: `species[${i}].decayRatePerDay`,
        speciesId: speciesTag,
        message: `Species "${speciesTag}" requires finite non-negative decayRatePerDay >= 0; received ${String(spec.decayRatePerDay)}.`,
      });
    }

    if (spec.yieldFractionFromParent !== undefined) {
      if (
        !Number.isFinite(spec.yieldFractionFromParent) ||
        spec.yieldFractionFromParent < 0 ||
        spec.yieldFractionFromParent > 1
      ) {
        issues.push({
          code: 'INVALID_YIELD_FRACTION',
          field: `species[${i}].yieldFractionFromParent`,
          speciesId: speciesTag,
          message: `Species "${speciesTag}" yieldFractionFromParent must be within [0, 1]; received ${String(spec.yieldFractionFromParent)}.`,
        });
      }
    }

    if (spec.targetLimitMgL !== undefined) {
      if (!Number.isFinite(spec.targetLimitMgL) || spec.targetLimitMgL < 0) {
        issues.push({
          code: 'INVALID_TARGET_LIMIT',
          field: `species[${i}].targetLimitMgL`,
          speciesId: speciesTag,
          message: `Species "${speciesTag}" targetLimitMgL must be finite and >= 0; received ${String(spec.targetLimitMgL)}.`,
        });
      }
    }
  }

  if (input.targetLimitsMgL !== undefined) {
    for (const [speciesId, limit] of Object.entries(input.targetLimitsMgL)) {
      if (!Number.isFinite(limit) || limit < 0) {
        issues.push({
          code: 'INVALID_TARGET_LIMIT',
          field: `targetLimitsMgL.${speciesId}`,
          speciesId,
          message: `targetLimitsMgL["${speciesId}"] must be finite and >= 0; received ${String(limit)}.`,
        });
      }
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

function createIdentityMatrix(dim: number): Float64Array {
  const mat = new Float64Array(dim * dim);
  for (let i = 0; i < dim; i += 1) {
    mat[i * dim + i] = 1;
  }
  return mat;
}

function multiplyLowerTriangular(
  a: Float64Array,
  b: Float64Array,
  dim: number,
): Float64Array {
  const out = new Float64Array(dim * dim);
  for (let r = 0; r < dim; r += 1) {
    const rowOffset = r * dim;
    for (let c = 0; c <= r; c += 1) {
      let sum = 0;
      for (let p = c; p <= r; p += 1) {
        sum += (a[rowOffset + p] ?? 0) * (b[p * dim + c] ?? 0);
      }
      out[rowOffset + c] = sum;
    }
  }
  return out;
}

function multiplyLowerTriangularVector(
  matrix: Float64Array,
  vec: Float64Array,
  dim: number,
): Float64Array {
  const out = new Float64Array(dim);
  for (let r = 0; r < dim; r += 1) {
    const rowOffset = r * dim;
    let sum = 0;
    for (let c = 0; c <= r; c += 1) {
      sum += (matrix[rowOffset + c] ?? 0) * (vec[c] ?? 0);
    }
    out[r] = sum;
  }
  return out;
}

/**
 * Computes the exact matrix exponential exp(dt * A_aug) of the augmented
 * lower-triangular Bateman generator via uniformization (Jensen shift P = A + lambda*I)
 * combined with scaling-and-squaring.
 *
 * All matrix entries remain strictly non-negative, avoiding subtraction cancellation,
 * division by (k_i - k_j) singularities for equal/near-equal rates, and overflow on
 * stiff reaction chains while conserving column sums to IEEE-754 machine precision.
 */
function computeUniformizedChainPropagator(
  rates: readonly number[],
  yields: readonly number[],
  dtDays: number,
): Float64Array {
  const n = rates.length;
  const dim = n + 1; // index n is the cumulative unmodeled/terminal sink

  let maxRate = 0;
  for (let i = 0; i < n; i += 1) {
    const rate = rates[i] ?? 0;
    if (rate > maxRate) {
      maxRate = rate;
    }
  }

  if (maxRate === 0 || dtDays === 0) {
    return createIdentityMatrix(dim);
  }

  let squarings = 0;
  let tau = dtDays;
  while (maxRate * tau > UNIFORMIZATION_MAX_STEP_NORM && squarings < MAX_SCALING_SQUARINGS) {
    tau *= 0.5;
    squarings += 1;
  }
  const mu = maxRate * tau;

  // Build M = tau * (A_aug + maxRate * I); every entry is >= 0 and every column sums to mu.
  const shifted = new Float64Array(dim * dim);
  const sinkRowOffset = n * dim;
  for (let i = 0; i < n; i += 1) {
    const ki = rates[i] ?? 0;
    shifted[i * dim + i] = tau * (maxRate - ki);
    if (i + 1 < n) {
      const childYield = yields[i + 1] ?? 1;
      shifted[(i + 1) * dim + i] = tau * childYield * ki;
      shifted[sinkRowOffset + i] = tau * (1 - childYield) * ki;
    } else {
      shifted[sinkRowOffset + i] = tau * ki;
    }
  }
  shifted[sinkRowOffset + n] = tau * maxRate;

  const seriesSum = createIdentityMatrix(dim);
  let term = createIdentityMatrix(dim);
  for (let m = 1; m <= UNIFORMIZATION_MAX_TAYLOR_TERMS; m += 1) {
    const nextTerm = multiplyLowerTriangular(term, shifted, dim);
    const invM = 1 / m;
    let maxEntry = 0;
    for (let r = 0; r < dim; r += 1) {
      const rowOffset = r * dim;
      for (let c = 0; c <= r; c += 1) {
        const idx = rowOffset + c;
        const val = (nextTerm[idx] ?? 0) * invM;
        nextTerm[idx] = val;
        seriesSum[idx] = (seriesSum[idx] ?? 0) + val;
        if (val > maxEntry) {
          maxEntry = val;
        }
      }
    }
    term = nextTerm;
    if (maxEntry <= UNIFORMIZATION_CONVERGENCE_EPS) {
      break;
    }
  }

  const shiftScale = Math.exp(-mu);
  for (let r = 0; r < dim; r += 1) {
    const rowOffset = r * dim;
    for (let c = 0; c <= r; c += 1) {
      const idx = rowOffset + c;
      seriesSum[idx] = (seriesSum[idx] ?? 0) * shiftScale;
    }
  }

  let propagator = seriesSum;
  for (let s = 0; s < squarings; s += 1) {
    propagator = multiplyLowerTriangular(propagator, propagator, dim);
  }
  return propagator;
}

function evaluateChainDerivative(
  rates: readonly number[],
  yields: readonly number[],
  state: Float64Array,
  out: Float64Array,
): void {
  const n = rates.length;
  let sinkRate = 0;
  for (let i = 0; i < n; i += 1) {
    const ki = rates[i] ?? 0;
    const ni = state[i] ?? 0;
    const inflow =
      i === 0 ? 0 : (yields[i] ?? 1) * (rates[i - 1] ?? 0) * (state[i - 1] ?? 0);
    out[i] = inflow - ki * ni;
    if (i + 1 < n) {
      sinkRate += (1 - (yields[i + 1] ?? 1)) * ki * ni;
    } else {
      sinkRate += ki * ni;
    }
  }
  out[n] = sinkRate;
}

function rk4SingleStep(
  rates: readonly number[],
  yields: readonly number[],
  state: Float64Array,
  h: number,
  dim: number,
): Float64Array {
  const k1 = new Float64Array(dim);
  const k2 = new Float64Array(dim);
  const k3 = new Float64Array(dim);
  const k4 = new Float64Array(dim);
  const tmp = new Float64Array(dim);

  evaluateChainDerivative(rates, yields, state, k1);

  for (let i = 0; i < dim; i += 1) {
    tmp[i] = (state[i] ?? 0) + 0.5 * h * (k1[i] ?? 0);
  }
  evaluateChainDerivative(rates, yields, tmp, k2);

  for (let i = 0; i < dim; i += 1) {
    tmp[i] = (state[i] ?? 0) + 0.5 * h * (k2[i] ?? 0);
  }
  evaluateChainDerivative(rates, yields, tmp, k3);

  for (let i = 0; i < dim; i += 1) {
    tmp[i] = (state[i] ?? 0) + h * (k3[i] ?? 0);
  }
  evaluateChainDerivative(rates, yields, tmp, k4);

  const next = new Float64Array(dim);
  const hOver6 = h / 6;
  for (let i = 0; i < dim; i += 1) {
    next[i] =
      (state[i] ?? 0) +
      hOver6 * ((k1[i] ?? 0) + 2 * (k2[i] ?? 0) + 2 * (k3[i] ?? 0) + (k4[i] ?? 0));
  }
  return next;
}

function advanceIntervalAdaptiveRk4(
  rates: readonly number[],
  yields: readonly number[],
  initialState: Float64Array,
  intervalDays: number,
  initialTotalMolar: number,
): Float64Array {
  const dim = initialState.length;
  let maxRate = 0;
  for (const rate of rates) {
    if (rate > maxRate) {
      maxRate = rate;
    }
  }
  if (maxRate === 0 || intervalDays === 0) {
    return new Float64Array(initialState);
  }

  const maxStableStep = Math.min(intervalDays, 0.5 / maxRate);
  const minStep = intervalDays * 1e-12;
  const atol = 1e-14 * Math.max(initialTotalMolar, 1);

  let state = new Float64Array(initialState);
  let t = 0;
  let h = maxStableStep;
  let iterations = 0;

  while (t < intervalDays - minStep && iterations < RK4_MAX_SUBSTEPS_PER_INTERVAL) {
    iterations += 1;
    const stepH = Math.min(h, intervalDays - t);
    const fullStep = rk4SingleStep(rates, yields, state, stepH, dim);
    const half1 = rk4SingleStep(rates, yields, state, stepH * 0.5, dim);
    const half2 = rk4SingleStep(rates, yields, half1, stepH * 0.5, dim);

    let errNorm = 0;
    for (let i = 0; i < dim; i += 1) {
      const a = fullStep[i] ?? 0;
      const b = half2[i] ?? 0;
      const scale = atol + RK4_RTOL * Math.max(Math.abs(a), Math.abs(b));
      const ratio = Math.abs(b - a) / (15 * scale);
      if (ratio > errNorm) {
        errNorm = ratio;
      }
    }

    if (errNorm <= 1 || stepH <= minStep) {
      const accepted = new Float64Array(dim);
      for (let i = 0; i < dim; i += 1) {
        const a = fullStep[i] ?? 0;
        const b = half2[i] ?? 0;
        const extrapolated = b + (b - a) / 15;
        accepted[i] = extrapolated < 0 ? 0 : extrapolated;
      }
      state = accepted;
      t += stepH;
      const growth =
        errNorm === 0 ? 2 : Math.min(2, Math.max(0.5, 0.9 * errNorm ** -0.2));
      h = Math.min(maxStableStep, stepH * growth);
    } else {
      const shrink = Math.max(0.2, Math.min(0.8, 0.9 * errNorm ** -0.25));
      h = Math.max(minStep, stepH * shrink);
    }
  }

  return state;
}

function isSpeciesArray(
  value: ReactionChainSimulationInput | readonly ReactionSpeciesSpec[],
): value is readonly ReactionSpeciesSpec[] {
  return Array.isArray(value);
}

function resolveElevatedToxicityFlag(
  spec: ReactionSpeciesSpec,
  chainIndex: number,
  effectiveLimitMgL: number | null,
  parentEffectiveLimitMgL: number | null,
): boolean {
  if (spec.elevatedToxicityMetabolite === true) {
    return true;
  }
  if (spec.elevatedToxicityMetabolite === false) {
    return false;
  }
  if (chainIndex === 0) {
    return false;
  }
  const normalizedId = spec.id.trim().toUpperCase();
  if (KNOWN_ELEVATED_TOXICITY_METABOLITE_IDS.has(normalizedId)) {
    return true;
  }
  if (spec.casNumber !== undefined && KNOWN_ELEVATED_TOXICITY_CAS.has(spec.casNumber.trim())) {
    return true;
  }
  if (
    effectiveLimitMgL !== null &&
    parentEffectiveLimitMgL !== null &&
    effectiveLimitMgL < parentEffectiveLimitMgL
  ) {
    return true;
  }
  return false;
}

/**
 * Solves a sequential first-order chemical decay / biodegradation chain in exact molar
 * coordinates (mg/L -> mmol/L -> mg/L), returning time series per species, metabolite
 * peaks, molar conservation verification, and automatic alerts when elevated-toxicity
 * intermediate metabolites (e.g., Vinyl Chloride) exceed target limits.
 */
export function solveSequentialFirstOrderDecayChain(
  input: ReactionChainSimulationInput,
): ReactionChainSimulationResult;
export function solveSequentialFirstOrderDecayChain(
  species: readonly ReactionSpeciesSpec[],
  durationDays: number,
  stepCount?: number,
): ReactionChainSimulationResult;
export function solveSequentialFirstOrderDecayChain(
  inputOrSpecies: ReactionChainSimulationInput | readonly ReactionSpeciesSpec[],
  durationDays?: number,
  stepCount?: number,
): ReactionChainSimulationResult {
  const input: ReactionChainSimulationInput = isSpeciesArray(inputOrSpecies)
    ? {
        species: inputOrSpecies,
        durationDays: durationDays ?? Number.NaN,
        ...(stepCount !== undefined ? { stepCount } : {}),
      }
    : inputOrSpecies;

  const validation = validateReactionChainInput(input);
  if (!validation.valid) {
    throw new ReactionChainValidationError(validation.issues);
  }

  const resolvedStepCount = input.stepCount ?? DEFAULT_REACTION_CHAIN_STEP_COUNT;
  const method: ReactionChainIntegrationMethod = input.method ?? 'matrix_exponential';
  const n = input.species.length;
  const dim = n + 1;
  const dtDays = input.durationDays / resolvedStepCount;

  const rates: number[] = [];
  const yields: number[] = [];
  const molarMasses: number[] = [];
  const initialState = new Float64Array(dim);

  let initialTotalMolarMmolL = 0;
  let allYieldsUnity = true;

  for (let i = 0; i < n; i += 1) {
    const spec = input.species[i];
    if (spec === undefined) {
      continue;
    }
    const yieldFrac = i === 0 ? 0 : (spec.yieldFractionFromParent ?? 1);
    if (i > 0 && Math.abs(yieldFrac - 1) > 1e-12) {
      allYieldsUnity = false;
    }
    rates.push(spec.decayRatePerDay);
    yields.push(yieldFrac);
    molarMasses.push(spec.molarMassGPerMol);

    const initialMmolL = mgLToMmolL(spec.initialConcMgL, spec.molarMassGPerMol);
    initialState[i] = initialMmolL;
    initialTotalMolarMmolL += initialMmolL;
  }
  initialState[n] = 0;

  const terminalRate = rates[n - 1] ?? 0;
  const isClosedMolarChain = terminalRate === 0 && allYieldsUnity;

  const propagator =
    method === 'matrix_exponential'
      ? computeUniformizedChainPropagator(rates, yields, dtDays)
      : null;

  const timesDays: number[] = [];
  const speciesMmolBuffers: number[][] = Array.from({ length: n }, () => []);
  const speciesMgLBuffers: number[][] = Array.from({ length: n }, () => []);
  const trackedMolarSumSeriesMmolL: number[] = [];
  const unmodeledSinkSeriesMmolL: number[] = [];

  let currentState: Float64Array<ArrayBufferLike> = new Float64Array(initialState);
  let maxAbsMolarDriftMmolL = 0;

  for (let step = 0; step <= resolvedStepCount; step += 1) {
    const tDays = step === resolvedStepCount ? input.durationDays : step * dtDays;
    timesDays.push(tDays);

    let trackedSum = 0;
    for (let i = 0; i < n; i += 1) {
      const mmolVal = currentState[i] ?? 0;
      const molarMass = molarMasses[i] ?? 1;
      trackedSum += mmolVal;
      speciesMmolBuffers[i]?.push(mmolVal);
      speciesMgLBuffers[i]?.push(mmolLToMgL(mmolVal, molarMass));
    }

    const sinkVal = currentState[n] ?? 0;
    trackedMolarSumSeriesMmolL.push(trackedSum);
    unmodeledSinkSeriesMmolL.push(sinkVal);

    const accountedTotal = isClosedMolarChain ? trackedSum : trackedSum + sinkVal;
    const drift = Math.abs(accountedTotal - initialTotalMolarMmolL);
    if (drift > maxAbsMolarDriftMmolL) {
      maxAbsMolarDriftMmolL = drift;
    }

    if (step < resolvedStepCount) {
      if (propagator !== null) {
        currentState = multiplyLowerTriangularVector(propagator, currentState, dim);
      } else {
        currentState = advanceIntervalAdaptiveRk4(
          rates,
          yields,
          currentState,
          dtDays,
          initialTotalMolarMmolL,
        );
      }
    }
  }

  const molarConservationErrorPct =
    initialTotalMolarMmolL > 0
      ? (maxAbsMolarDriftMmolL / initialTotalMolarMmolL) * 100
      : 0;
  const molarConservationPassed =
    molarConservationErrorPct <= MOLAR_CONSERVATION_TOLERANCE_PCT;

  const parentSpec = input.species[0];
  const parentEffectiveLimitMgL =
    parentSpec !== undefined
      ? (input.targetLimitsMgL?.[parentSpec.id] ?? parentSpec.targetLimitMgL ?? null)
      : null;

  const speciesSeries: ReactionSpeciesTimeSeries[] = [];
  const speciesById: Record<string, ReactionSpeciesTimeSeries> = {};
  const alerts: ReactionChainAlert[] = [];

  for (let i = 0; i < n; i += 1) {
    const spec = input.species[i];
    if (spec === undefined) {
      continue;
    }
    const mmolSeries = speciesMmolBuffers[i] ?? [];
    const mgLSeries = speciesMgLBuffers[i] ?? [];

    let peakIndex = 0;
    let peakConcMgL = mgLSeries[0] ?? 0;
    let peakConcMmolL = mmolSeries[0] ?? 0;
    for (let k = 1; k < mgLSeries.length; k += 1) {
      const conc = mgLSeries[k] ?? 0;
      if (conc > peakConcMgL) {
        peakConcMgL = conc;
        peakConcMmolL = mmolSeries[k] ?? 0;
        peakIndex = k;
      }
    }

    const timeOfPeakDays = timesDays[peakIndex] ?? 0;
    const effectiveLimitMgL =
      input.targetLimitsMgL?.[spec.id] ?? spec.targetLimitMgL ?? null;
    const exceedsTargetLimit =
      effectiveLimitMgL !== null && peakConcMgL > effectiveLimitMgL;

    const speciesName = spec.name ?? spec.id;
    const halfLifeDays = spec.decayRatePerDay > 0 ? LN2 / spec.decayRatePerDay : null;

    const entry: ReactionSpeciesTimeSeries = {
      id: spec.id,
      name: speciesName,
      ...(spec.casNumber !== undefined ? { casNumber: spec.casNumber } : {}),
      chainIndex: i,
      molarMassGPerMol: spec.molarMassGPerMol,
      decayRatePerDay: spec.decayRatePerDay,
      halfLifeDays,
      yieldFractionFromParent: i === 0 ? 0 : (spec.yieldFractionFromParent ?? 1),
      initialConcMgL: mgLSeries[0] ?? 0,
      initialConcMmolL: mmolSeries[0] ?? 0,
      finalConcMgL: mgLSeries[mgLSeries.length - 1] ?? 0,
      finalConcMmolL: mmolSeries[mmolSeries.length - 1] ?? 0,
      peakConcMgL,
      peakConcMmolL,
      timeOfPeakDays,
      peakIndex,
      targetLimitMgL: effectiveLimitMgL,
      exceedsTargetLimit,
      concentrationsMgL: mgLSeries,
      concentrationsMmolL: mmolSeries,
    };

    speciesSeries.push(entry);
    speciesById[spec.id] = entry;

    if (exceedsTargetLimit && effectiveLimitMgL !== null) {
      let firstExceedanceDay = timeOfPeakDays;
      let lastExceedanceDay = timeOfPeakDays;
      let foundFirst = false;

      for (let k = 0; k < mgLSeries.length; k += 1) {
        const conc = mgLSeries[k] ?? 0;
        if (conc > effectiveLimitMgL) {
          const tVal = timesDays[k] ?? 0;
          if (!foundFirst) {
            firstExceedanceDay = tVal;
            foundFirst = true;
          }
          lastExceedanceDay = tVal;
        }
      }

      const isIntermediateMetabolite = i > 0 && (i < n - 1 || spec.decayRatePerDay > 0);
      const isElevatedToxicityMetabolite = resolveElevatedToxicityFlag(
        spec,
        i,
        effectiveLimitMgL,
        parentEffectiveLimitMgL,
      );
      const isCriticalToxicMetabolite =
        isIntermediateMetabolite && isElevatedToxicityMetabolite;

      const exceedanceRatio =
        effectiveLimitMgL > 0 ? peakConcMgL / effectiveLimitMgL : Number.POSITIVE_INFINITY;

      alerts.push({
        code: isCriticalToxicMetabolite
          ? 'TOXIC_METABOLITE_LIMIT_EXCEEDED'
          : 'SPECIES_TARGET_LIMIT_EXCEEDED',
        severity: isCriticalToxicMetabolite ? 'critical' : 'warning',
        speciesId: spec.id,
        speciesName,
        chainIndex: i,
        isIntermediateMetabolite,
        isElevatedToxicityMetabolite,
        targetLimitMgL: effectiveLimitMgL,
        peakConcMgL,
        timeOfPeakDays,
        exceedanceRatio,
        firstExceedanceDay,
        lastExceedanceDay,
        message: isCriticalToxicMetabolite
          ? `Elevated-toxicity intermediate metabolite "${speciesName}" (${spec.id}) peaks at ${peakConcMgL.toFixed(6)} mg/L on day ${timeOfPeakDays.toFixed(2)}, exceeding target limit ${effectiveLimitMgL} mg/L (${exceedanceRatio.toFixed(2)}x).`
          : `Species "${speciesName}" (${spec.id}) peaks at ${peakConcMgL.toFixed(6)} mg/L on day ${timeOfPeakDays.toFixed(2)}, exceeding target limit ${effectiveLimitMgL} mg/L (${exceedanceRatio.toFixed(2)}x).`,
      });
    }
  }

  alerts.sort((a, b) => {
    if (a.severity !== b.severity) {
      return a.severity === 'critical' ? -1 : 1;
    }
    if (b.exceedanceRatio !== a.exceedanceRatio) {
      return b.exceedanceRatio - a.exceedanceRatio;
    }
    return a.chainIndex - b.chainIndex;
  });

  const finalTrackedMolarMmolL =
    trackedMolarSumSeriesMmolL[trackedMolarSumSeriesMmolL.length - 1] ?? 0;
  const finalSinkMolarMmolL =
    unmodeledSinkSeriesMmolL[unmodeledSinkSeriesMmolL.length - 1] ?? 0;

  return {
    method,
    durationDays: input.durationDays,
    stepCount: resolvedStepCount,
    dtDays,
    timesDays,
    species: speciesSeries,
    speciesById,
    isClosedMolarChain,
    initialTotalMolarMmolL,
    finalTrackedMolarMmolL,
    finalSinkMolarMmolL,
    trackedMolarSumSeriesMmolL,
    unmodeledSinkSeriesMmolL,
    maxAbsMolarDriftMmolL,
    molarConservationErrorPct,
    molarConservationPassed,
    alerts,
    hasToxicMetaboliteAlert: alerts.some(
      (alert) => alert.code === 'TOXIC_METABOLITE_LIMIT_EXCEEDED',
    ),
  };
}

// ---------------------------------------------------------------------------
// Part 2: Deterministic Typed Compute / Offscreen Worker Protocol
// ---------------------------------------------------------------------------

export type ComputeExecutionEnvironment =
  | 'web_worker'
  | 'offscreen_worker'
  | 'sync_fallback';

export type ComputeJobStatus =
  | 'completed'
  | 'cancelled_stale_epoch'
  | 'timed_out'
  | 'failed';

export type ComputeJobErrorCode =
  | 'JOB_TIMED_OUT'
  | 'JOB_CANCELLED_STALE_EPOCH'
  | 'UNKNOWN_JOB_KIND'
  | 'NON_CLONEABLE_PAYLOAD'
  | 'WORKER_EXECUTION_FAILED'
  | 'WORKER_TRANSPORT_ERROR'
  | 'DISPATCHER_DISPOSED'
  | 'INVALID_DISPATCH_OPTIONS';

export interface WorkerJobEnvelope<
  TKind extends string = string,
  TPayload = unknown,
> {
  readonly protocolVersion: typeof WORKER_PROTOCOL_VERSION;
  readonly jobId: string;
  readonly epochId: string;
  readonly kind: TKind;
  readonly payload: TPayload;
  readonly timeoutMs: number;
  readonly issuedAtIso: string;
  readonly offscreenSurfaceId?: string;
  readonly metadata?: Readonly<Record<string, string | number | boolean>>;
}

export interface WorkerJobErrorDetail {
  readonly code: ComputeJobErrorCode;
  readonly message: string;
  readonly causeName?: string;
  readonly domainErrorCode?: string;
}

export interface WorkerJobProvenance {
  readonly jobId: string;
  readonly epochId: string;
  readonly activeEpochId: string;
  readonly executedIn: ComputeExecutionEnvironment;
  readonly durationMs: number;
  readonly startedAtIso: string;
  readonly finishedAtIso: string;
  readonly discardedAsStale: boolean;
}

export interface WorkerResultEnvelope<TResult = unknown> {
  readonly protocolVersion: typeof WORKER_PROTOCOL_VERSION;
  readonly jobId: string;
  readonly epochId: string;
  readonly kind: string;
  readonly status: ComputeJobStatus;
  readonly ok: boolean;
  readonly result: TResult | null;
  readonly error: WorkerJobErrorDetail | null;
  readonly durationMs: number;
  readonly executedIn: ComputeExecutionEnvironment;
  readonly provenance: WorkerJobProvenance;
}

export interface ComputeJobExecutionContext {
  readonly jobId: string;
  readonly epochId: string;
  readonly kind: string;
  readonly signal: AbortSignal;
  readonly offscreenSurfaceId?: string;
  readonly isStale: () => boolean;
}

export type ComputeJobHandler<TPayload = unknown, TResult = unknown> = (
  payload: TPayload,
  context: ComputeJobExecutionContext,
) => Promise<TResult> | TResult;

export type ErasedComputeHandler = (
  payload: never,
  context: ComputeJobExecutionContext,
) => unknown;

export type ComputeHandlerRegistry = Readonly<Record<string, ErasedComputeHandler>>;

export interface ComputeWorkerMessageEvent<TData = unknown> {
  readonly data: TData;
}

export interface ComputeWorkerErrorEvent {
  readonly message?: string;
}

/**
 * Minimal transport interface compatible with browser `Worker`, `MessagePort`,
 * `OffscreenCanvas`-backed workers, and deterministic in-memory Node test doubles.
 */
export interface ComputeWorkerPort {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  addEventListener(
    type: 'message',
    listener: (event: ComputeWorkerMessageEvent) => void,
  ): void;
  addEventListener(
    type: 'error',
    listener: (event: ComputeWorkerErrorEvent) => void,
  ): void;
  removeEventListener(
    type: 'message',
    listener: (event: ComputeWorkerMessageEvent) => void,
  ): void;
  removeEventListener(
    type: 'error',
    listener: (event: ComputeWorkerErrorEvent) => void,
  ): void;
  terminate?(): void;
}

export interface EpochTransitionReceipt {
  readonly previousEpochId: string;
  readonly currentEpochId: string;
  readonly cancelledJobIds: readonly string[];
  readonly cancelledCount: number;
  readonly transitionedAtIso: string;
}

export interface DispatchJobRequest<
  TKind extends string = string,
  TPayload = unknown,
> {
  readonly kind: TKind;
  readonly payload: TPayload;
  readonly jobId?: string;
  readonly epochId?: string;
  readonly timeoutMs?: number;
  readonly offscreenSurfaceId?: string;
  readonly transfer?: readonly Transferable[];
  readonly metadata?: Readonly<Record<string, string | number | boolean>>;
}

export interface ComputeJobDispatcherOptions {
  readonly worker?: ComputeWorkerPort;
  readonly executionEnvironment?: 'web_worker' | 'offscreen_worker';
  readonly handlers?: ComputeHandlerRegistry;
  readonly includeBuiltInReactionChainHandler?: boolean;
  readonly initialEpochId?: string;
  readonly defaultTimeoutMs?: number;
  readonly enforceStructuredClone?: boolean;
  readonly terminateWorkerOnDispose?: boolean;
  readonly clockNowMs?: () => number;
  readonly clockNowIso?: () => string;
}

export interface ComputeJobDispatcher {
  readonly executionEnvironment: ComputeExecutionEnvironment;
  getCurrentEpochId(): string;
  setEpoch(nextEpochId: string): EpochTransitionReceipt;
  advanceEpoch(prefix?: string): EpochTransitionReceipt;
  getInFlightCount(): number;
  getInFlightJobIds(): readonly string[];
  createEnvelope<TKind extends string, TPayload>(
    request: DispatchJobRequest<TKind, TPayload>,
  ): WorkerJobEnvelope<TKind, TPayload>;
  dispatch<TResult = unknown, TPayload = unknown>(
    request: DispatchJobRequest<string, TPayload>,
  ): Promise<WorkerResultEnvelope<TResult>>;
  dispatchReactionChain(
    input: ReactionChainSimulationInput,
    options?: Omit<
      DispatchJobRequest<typeof REACTION_CHAIN_JOB_KIND, ReactionChainSimulationInput>,
      'kind' | 'payload'
    >,
  ): Promise<WorkerResultEnvelope<ReactionChainSimulationResult>>;
  cancelAll(reason?: string): number;
  dispose(): void;
}

export interface BindComputeWorkerHostOptions {
  readonly executionEnvironment?: 'web_worker' | 'offscreen_worker';
  readonly clockNowMs?: () => number;
  readonly clockNowIso?: () => string;
}

export interface InMemoryWorkerPortPairOptions {
  readonly delayMs?: number;
}

export interface InMemoryWorkerPortPair {
  readonly mainPort: ComputeWorkerPort;
  readonly workerPort: ComputeWorkerPort;
  terminate(): void;
}

type TimerHandle = ReturnType<typeof globalThis.setTimeout>;

type RuntimeComputeHandler = (
  payload: unknown,
  context: ComputeJobExecutionContext,
) => unknown;

function invokeComputeHandler(
  handler: ErasedComputeHandler,
  payload: unknown,
  context: ComputeJobExecutionContext,
): unknown {
  return (handler as unknown as RuntimeComputeHandler)(payload, context);
}

function defaultNowMs(): number {
  if (
    typeof globalThis.performance !== 'undefined' &&
    typeof globalThis.performance.now === 'function'
  ) {
    return globalThis.performance.now();
  }
  return Date.now();
}

function defaultNowIso(): string {
  return new Date().toISOString();
}

function roundDurationMs(rawMs: number): number {
  const clamped = Math.max(0, rawMs);
  return Math.round(clamped * 1000) / 1000;
}

function extractErrorMeta(err: unknown): {
  readonly message: string;
  readonly causeName?: string;
  readonly domainErrorCode?: string;
} {
  if (err instanceof ReactionChainValidationError) {
    return {
      message: err.message,
      causeName: err.name,
      domainErrorCode: err.code,
    };
  }
  if (err instanceof Error) {
    return {
      message: err.message,
      causeName: err.name,
    };
  }
  return {
    message: String(err),
  };
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Runtime type guard validating that an unknown wire message conforms to `WorkerJobEnvelope`.
 */
export function isWorkerJobEnvelope(value: unknown): value is WorkerJobEnvelope {
  if (!isPlainRecord(value)) {
    return false;
  }
  return (
    value['protocolVersion'] === WORKER_PROTOCOL_VERSION &&
    typeof value['jobId'] === 'string' &&
    value['jobId'].length > 0 &&
    typeof value['epochId'] === 'string' &&
    value['epochId'].length > 0 &&
    typeof value['kind'] === 'string' &&
    value['kind'].length > 0 &&
    typeof value['timeoutMs'] === 'number' &&
    Number.isFinite(value['timeoutMs']) &&
    value['timeoutMs'] > 0 &&
    typeof value['issuedAtIso'] === 'string'
  );
}

/**
 * Runtime type guard validating that an unknown wire message conforms to `WorkerResultEnvelope`.
 */
export function isWorkerResultEnvelope(value: unknown): value is WorkerResultEnvelope {
  if (!isPlainRecord(value)) {
    return false;
  }
  const status = value['status'];
  const executedIn = value['executedIn'];
  return (
    value['protocolVersion'] === WORKER_PROTOCOL_VERSION &&
    typeof value['jobId'] === 'string' &&
    typeof value['epochId'] === 'string' &&
    typeof value['kind'] === 'string' &&
    (status === 'completed' ||
      status === 'cancelled_stale_epoch' ||
      status === 'timed_out' ||
      status === 'failed') &&
    typeof value['ok'] === 'boolean' &&
    typeof value['durationMs'] === 'number' &&
    Number.isFinite(value['durationMs']) &&
    (executedIn === 'web_worker' ||
      executedIn === 'offscreen_worker' ||
      executedIn === 'sync_fallback') &&
    isPlainRecord(value['provenance'])
  );
}

/**
 * Verifies and returns a deep `structuredClone` copy of `value`, ensuring full
 * Web Worker / `OffscreenCanvas` wire serializability.
 */
export function assertStructuredCloneable<T>(value: T): T {
  return globalThis.structuredClone(value);
}

/**
 * Returns the default built-in handler registry containing the AT-018 first-order
 * reaction chain solver.
 */
export function createDefaultReactionChainHandlers(): ComputeHandlerRegistry {
  return {
    [REACTION_CHAIN_JOB_KIND]: (payload: ReactionChainSimulationInput) =>
      solveSequentialFirstOrderDecayChain(payload),
  };
}

function buildResultEnvelope<TResult>(params: {
  readonly jobId: string;
  readonly epochId: string;
  readonly activeEpochId: string;
  readonly kind: string;
  readonly status: ComputeJobStatus;
  readonly result: TResult | null;
  readonly error: WorkerJobErrorDetail | null;
  readonly executedIn: ComputeExecutionEnvironment;
  readonly durationMs: number;
  readonly startedAtIso: string;
  readonly finishedAtIso: string;
  readonly discardedAsStale: boolean;
}): WorkerResultEnvelope<TResult> {
  const safeDuration = roundDurationMs(params.durationMs);
  return {
    protocolVersion: WORKER_PROTOCOL_VERSION,
    jobId: params.jobId,
    epochId: params.epochId,
    kind: params.kind,
    status: params.status,
    ok: params.status === 'completed',
    result: params.status === 'completed' ? params.result : null,
    error: params.status === 'completed' ? null : params.error,
    durationMs: safeDuration,
    executedIn: params.executedIn,
    provenance: {
      jobId: params.jobId,
      epochId: params.epochId,
      activeEpochId: params.activeEpochId,
      executedIn: params.executedIn,
      durationMs: safeDuration,
      startedAtIso: params.startedAtIso,
      finishedAtIso: params.finishedAtIso,
      discardedAsStale: params.discardedAsStale,
    },
  };
}

interface PendingJobEntry {
  readonly jobId: string;
  readonly epochId: string;
  readonly kind: string;
  readonly startedPerfMs: number;
  readonly startedAtIso: string;
  readonly abortController: AbortController;
  settled: boolean;
  timeoutHandle: TimerHandle | null;
  readonly settle: (envelope: WorkerResultEnvelope<unknown>) => void;
}

/**
 * Creates a deterministic, `structuredClone`-safe compute job dispatcher supporting:
 * - Web Worker & `OffscreenCanvas` worker transports (`web_worker` / `offscreen_worker`)
 * - Synchronous/async local fallback (`sync_fallback`) for Node and unit tests
 * - Epoch-based cancellation (`epochId`) that immediately invalidates in-flight jobs
 *   and discards stale results when the user switches models/scenarios
 * - Per-job timeout enforcement (`timeoutMs`) with automatic timer cleanup
 * - Full execution provenance (`durationMs`, `executedIn`, timestamps, staleness)
 */
export function createComputeJobDispatcher(
  options?: ComputeJobDispatcherOptions,
): ComputeJobDispatcher {
  const initialEpochId = options?.initialEpochId?.trim() || DEFAULT_INITIAL_EPOCH_ID;
  const defaultTimeoutMs = options?.defaultTimeoutMs ?? DEFAULT_WORKER_TIMEOUT_MS;
  if (!Number.isFinite(defaultTimeoutMs) || defaultTimeoutMs <= 0) {
    throw new Error(
      `ComputeJobDispatcher requires finite defaultTimeoutMs > 0; received ${String(defaultTimeoutMs)}.`,
    );
  }

  const worker = options?.worker;
  const executionEnvironment: ComputeExecutionEnvironment =
    worker !== undefined
      ? (options?.executionEnvironment ?? 'web_worker')
      : 'sync_fallback';

  const includeBuiltIns = options?.includeBuiltInReactionChainHandler ?? true;
  const handlers: Record<string, ErasedComputeHandler> = {
    ...(includeBuiltIns ? createDefaultReactionChainHandlers() : {}),
    ...(options?.handlers ?? {}),
  };

  const enforceStructuredClone = options?.enforceStructuredClone ?? true;
  const terminateWorkerOnDispose = options?.terminateWorkerOnDispose ?? false;
  const clockNowMs = options?.clockNowMs ?? defaultNowMs;
  const clockNowIso = options?.clockNowIso ?? defaultNowIso;

  let currentEpochId = initialEpochId;
  let epochCounter = 1;
  let jobCounter = 0;
  let disposed = false;

  const inFlightJobs = new Map<string, PendingJobEntry>();

  function finalizeEntry(
    entry: PendingJobEntry,
    envelope: WorkerResultEnvelope<unknown>,
  ): void {
    if (entry.settled) {
      return;
    }
    entry.settled = true;
    if (entry.timeoutHandle !== null) {
      globalThis.clearTimeout(entry.timeoutHandle);
      entry.timeoutHandle = null;
    }
    inFlightJobs.delete(entry.jobId);
    entry.settle(envelope);
  }

  function cancelEntryAsStale(entry: PendingJobEntry, nextEpochId: string): void {
    if (entry.settled) {
      return;
    }
    entry.abortController.abort('stale_epoch');
    finalizeEntry(
      entry,
      buildResultEnvelope({
        jobId: entry.jobId,
        epochId: entry.epochId,
        activeEpochId: nextEpochId,
        kind: entry.kind,
        status: 'cancelled_stale_epoch',
        result: null,
        error: {
          code: 'JOB_CANCELLED_STALE_EPOCH',
          message: `Job "${entry.jobId}" from epoch "${entry.epochId}" was discarded because active epoch changed to "${nextEpochId}".`,
        },
        executedIn: executionEnvironment,
        durationMs: clockNowMs() - entry.startedPerfMs,
        startedAtIso: entry.startedAtIso,
        finishedAtIso: clockNowIso(),
        discardedAsStale: true,
      }),
    );
  }

  function handleWorkerMessage(event: ComputeWorkerMessageEvent): void {
    const raw = event.data;
    if (!isWorkerResultEnvelope(raw)) {
      return;
    }
    const entry = inFlightJobs.get(raw.jobId);
    if (entry === undefined || entry.settled) {
      // Late result for a timed-out or already-cancelled job: discard deterministically.
      return;
    }

    if (raw.epochId !== currentEpochId || entry.epochId !== currentEpochId) {
      cancelEntryAsStale(entry, currentEpochId);
      return;
    }

    const elapsedMs = clockNowMs() - entry.startedPerfMs;
    const resolvedEnv = raw.executedIn === 'sync_fallback' ? executionEnvironment : raw.executedIn;
    finalizeEntry(
      entry,
      buildResultEnvelope({
        jobId: entry.jobId,
        epochId: entry.epochId,
        activeEpochId: currentEpochId,
        kind: entry.kind,
        status: raw.status,
        result: raw.status === 'completed' ? raw.result : null,
        error: raw.status === 'completed' ? null : raw.error,
        executedIn: resolvedEnv,
        durationMs: elapsedMs,
        startedAtIso: entry.startedAtIso,
        finishedAtIso: clockNowIso(),
        discardedAsStale: false,
      }),
    );
  }

  function handleWorkerError(event: ComputeWorkerErrorEvent): void {
    const message =
      typeof event.message === 'string' && event.message.trim().length > 0
        ? event.message.trim()
        : 'Unhandled compute worker transport error.';
    const activeEntries = Array.from(inFlightJobs.values());
    for (const entry of activeEntries) {
      entry.abortController.abort('worker_error');
      finalizeEntry(
        entry,
        buildResultEnvelope({
          jobId: entry.jobId,
          epochId: entry.epochId,
          activeEpochId: currentEpochId,
          kind: entry.kind,
          status: 'failed',
          result: null,
          error: {
            code: 'WORKER_TRANSPORT_ERROR',
            message,
          },
          executedIn: executionEnvironment,
          durationMs: clockNowMs() - entry.startedPerfMs,
          startedAtIso: entry.startedAtIso,
          finishedAtIso: clockNowIso(),
          discardedAsStale: false,
        }),
      );
    }
  }

  if (worker !== undefined) {
    worker.addEventListener('message', handleWorkerMessage);
    worker.addEventListener('error', handleWorkerError);
  }

  function setEpoch(nextEpochId: string): EpochTransitionReceipt {
    const trimmed = nextEpochId.trim();
    if (trimmed.length === 0) {
      throw new Error('setEpoch requires a non-empty epochId.');
    }
    const previousEpochId = currentEpochId;
    currentEpochId = trimmed;
    const cancelledJobIds: string[] = [];

    if (previousEpochId !== currentEpochId) {
      const snapshot = Array.from(inFlightJobs.values());
      for (const entry of snapshot) {
        if (entry.epochId !== currentEpochId) {
          cancelledJobIds.push(entry.jobId);
          cancelEntryAsStale(entry, currentEpochId);
        }
      }
    }

    return {
      previousEpochId,
      currentEpochId,
      cancelledJobIds,
      cancelledCount: cancelledJobIds.length,
      transitionedAtIso: clockNowIso(),
    };
  }

  function advanceEpoch(prefix = 'epoch'): EpochTransitionReceipt {
    const cleanPrefix = prefix.trim().length > 0 ? prefix.trim() : 'epoch';
    epochCounter += 1;
    let candidate = `${cleanPrefix}-${epochCounter}`;
    while (candidate === currentEpochId) {
      epochCounter += 1;
      candidate = `${cleanPrefix}-${epochCounter}`;
    }
    return setEpoch(candidate);
  }

  function createEnvelope<TKind extends string, TPayload>(
    request: DispatchJobRequest<TKind, TPayload>,
  ): WorkerJobEnvelope<TKind, TPayload> {
    jobCounter += 1;
    const jobId =
      request.jobId !== undefined && request.jobId.trim().length > 0
        ? request.jobId.trim()
        : `job-${jobCounter}`;
    const epochId =
      request.epochId !== undefined && request.epochId.trim().length > 0
        ? request.epochId.trim()
        : currentEpochId;
    const timeoutMs = request.timeoutMs ?? defaultTimeoutMs;

    return {
      protocolVersion: WORKER_PROTOCOL_VERSION,
      jobId,
      epochId,
      kind: request.kind,
      payload: request.payload,
      timeoutMs,
      issuedAtIso: clockNowIso(),
      ...(request.offscreenSurfaceId !== undefined
        ? { offscreenSurfaceId: request.offscreenSurfaceId }
        : {}),
      ...(request.metadata !== undefined ? { metadata: request.metadata } : {}),
    };
  }

  async function dispatch<TResult = unknown, TPayload = unknown>(
    request: DispatchJobRequest<string, TPayload>,
  ): Promise<WorkerResultEnvelope<TResult>> {
    const startedPerfMs = clockNowMs();
    const startedAtIso = clockNowIso();

    if (disposed) {
      const fallbackJobId = request.jobId?.trim() || `job-disposed-${jobCounter + 1}`;
      const fallbackEpochId = request.epochId?.trim() || currentEpochId;
      return buildResultEnvelope<TResult>({
        jobId: fallbackJobId,
        epochId: fallbackEpochId,
        activeEpochId: currentEpochId,
        kind: request.kind,
        status: 'failed',
        result: null,
        error: {
          code: 'DISPATCHER_DISPOSED',
          message: 'Cannot dispatch job: compute job dispatcher has been disposed.',
        },
        executedIn: executionEnvironment,
        durationMs: 0,
        startedAtIso,
        finishedAtIso: clockNowIso(),
        discardedAsStale: false,
      });
    }

    const envelope = createEnvelope(request);

    if (typeof envelope.kind !== 'string' || envelope.kind.trim().length === 0) {
      return buildResultEnvelope<TResult>({
        jobId: envelope.jobId,
        epochId: envelope.epochId,
        activeEpochId: currentEpochId,
        kind: String(envelope.kind),
        status: 'failed',
        result: null,
        error: {
          code: 'INVALID_DISPATCH_OPTIONS',
          message: 'Job kind must be a non-empty string.',
        },
        executedIn: executionEnvironment,
        durationMs: 0,
        startedAtIso,
        finishedAtIso: clockNowIso(),
        discardedAsStale: false,
      });
    }

    if (!Number.isFinite(envelope.timeoutMs) || envelope.timeoutMs <= 0) {
      return buildResultEnvelope<TResult>({
        jobId: envelope.jobId,
        epochId: envelope.epochId,
        activeEpochId: currentEpochId,
        kind: envelope.kind,
        status: 'failed',
        result: null,
        error: {
          code: 'INVALID_DISPATCH_OPTIONS',
          message: `Job timeoutMs must be a finite number > 0; received ${String(envelope.timeoutMs)}.`,
        },
        executedIn: executionEnvironment,
        durationMs: 0,
        startedAtIso,
        finishedAtIso: clockNowIso(),
        discardedAsStale: false,
      });
    }

    if (envelope.epochId !== currentEpochId) {
      return buildResultEnvelope<TResult>({
        jobId: envelope.jobId,
        epochId: envelope.epochId,
        activeEpochId: currentEpochId,
        kind: envelope.kind,
        status: 'cancelled_stale_epoch',
        result: null,
        error: {
          code: 'JOB_CANCELLED_STALE_EPOCH',
          message: `Job "${envelope.jobId}" rejected before start: epoch "${envelope.epochId}" does not match active epoch "${currentEpochId}".`,
        },
        executedIn: executionEnvironment,
        durationMs: 0,
        startedAtIso,
        finishedAtIso: clockNowIso(),
        discardedAsStale: true,
      });
    }

    const transferList =
      request.transfer !== undefined && request.transfer.length > 0
        ? Array.from(request.transfer)
        : undefined;

    let wireEnvelope: WorkerJobEnvelope<string, TPayload> = envelope;
    if (enforceStructuredClone && transferList === undefined) {
      try {
        wireEnvelope = assertStructuredCloneable(envelope);
      } catch (err: unknown) {
        const meta = extractErrorMeta(err);
        return buildResultEnvelope<TResult>({
          jobId: envelope.jobId,
          epochId: envelope.epochId,
          activeEpochId: currentEpochId,
          kind: envelope.kind,
          status: 'failed',
          result: null,
          error: {
            code: 'NON_CLONEABLE_PAYLOAD',
            message: `Job payload/envelope is not structuredClone-serializable: ${meta.message}`,
            ...(meta.causeName !== undefined ? { causeName: meta.causeName } : {}),
          },
          executedIn: executionEnvironment,
          durationMs: clockNowMs() - startedPerfMs,
          startedAtIso,
          finishedAtIso: clockNowIso(),
          discardedAsStale: false,
        });
      }
    }

    return new Promise<WorkerResultEnvelope<TResult>>((resolve) => {
      const abortController = new AbortController();
      const entry: PendingJobEntry = {
        jobId: wireEnvelope.jobId,
        epochId: wireEnvelope.epochId,
        kind: wireEnvelope.kind,
        startedPerfMs,
        startedAtIso,
        abortController,
        settled: false,
        timeoutHandle: null,
        settle: (resultEnv) => {
          resolve(resultEnv as WorkerResultEnvelope<TResult>);
        },
      };

      inFlightJobs.set(entry.jobId, entry);

      entry.timeoutHandle = globalThis.setTimeout(() => {
        if (entry.settled) {
          return;
        }
        entry.abortController.abort('timeout');
        finalizeEntry(
          entry,
          buildResultEnvelope({
            jobId: entry.jobId,
            epochId: entry.epochId,
            activeEpochId: currentEpochId,
            kind: entry.kind,
            status: 'timed_out',
            result: null,
            error: {
              code: 'JOB_TIMED_OUT',
              message: `Job "${entry.jobId}" ("${entry.kind}") timed out after ${wireEnvelope.timeoutMs} ms.`,
            },
            executedIn: executionEnvironment,
            durationMs: clockNowMs() - entry.startedPerfMs,
            startedAtIso: entry.startedAtIso,
            finishedAtIso: clockNowIso(),
            discardedAsStale: false,
          }),
        );
      }, wireEnvelope.timeoutMs);

      if (worker !== undefined) {
        try {
          if (transferList !== undefined) {
            worker.postMessage(wireEnvelope, transferList);
          } else {
            worker.postMessage(wireEnvelope);
          }
        } catch (err: unknown) {
          const meta = extractErrorMeta(err);
          const isCloneError = meta.causeName === 'DataCloneError';
          finalizeEntry(
            entry,
            buildResultEnvelope({
              jobId: entry.jobId,
              epochId: entry.epochId,
              activeEpochId: currentEpochId,
              kind: entry.kind,
              status: 'failed',
              result: null,
              error: {
                code: isCloneError ? 'NON_CLONEABLE_PAYLOAD' : 'WORKER_TRANSPORT_ERROR',
                message: `Failed to post job "${entry.jobId}" to worker: ${meta.message}`,
                ...(meta.causeName !== undefined ? { causeName: meta.causeName } : {}),
              },
              executedIn: executionEnvironment,
              durationMs: clockNowMs() - entry.startedPerfMs,
              startedAtIso: entry.startedAtIso,
              finishedAtIso: clockNowIso(),
              discardedAsStale: false,
            }),
          );
        }
        return;
      }

      // Sync/async local fallback execution (Node, unit tests, or environments without Web Workers)
      const handler = handlers[wireEnvelope.kind];
      if (handler === undefined) {
        finalizeEntry(
          entry,
          buildResultEnvelope({
            jobId: entry.jobId,
            epochId: entry.epochId,
            activeEpochId: currentEpochId,
            kind: entry.kind,
            status: 'failed',
            result: null,
            error: {
              code: 'UNKNOWN_JOB_KIND',
              message: `No compute handler registered for job kind "${wireEnvelope.kind}".`,
            },
            executedIn: 'sync_fallback',
            durationMs: clockNowMs() - entry.startedPerfMs,
            startedAtIso: entry.startedAtIso,
            finishedAtIso: clockNowIso(),
            discardedAsStale: false,
          }),
        );
        return;
      }

      const context: ComputeJobExecutionContext = {
        jobId: entry.jobId,
        epochId: entry.epochId,
        kind: entry.kind,
        signal: abortController.signal,
        ...(wireEnvelope.offscreenSurfaceId !== undefined
          ? { offscreenSurfaceId: wireEnvelope.offscreenSurfaceId }
          : {}),
        isStale: () => entry.settled || entry.epochId !== currentEpochId,
      };

      void Promise.resolve()
        .then(() => {
          if (entry.settled || entry.epochId !== currentEpochId) {
            return undefined;
          }
          return invokeComputeHandler(handler, wireEnvelope.payload, context);
        })
        .then((rawOutput) => {
          if (entry.settled) {
            return;
          }
          if (entry.epochId !== currentEpochId) {
            cancelEntryAsStale(entry, currentEpochId);
            return;
          }

          let clonedOutput: unknown = rawOutput;
          if (enforceStructuredClone) {
            try {
              clonedOutput = assertStructuredCloneable(rawOutput);
            } catch (cloneErr: unknown) {
              const meta = extractErrorMeta(cloneErr);
              finalizeEntry(
                entry,
                buildResultEnvelope({
                  jobId: entry.jobId,
                  epochId: entry.epochId,
                  activeEpochId: currentEpochId,
                  kind: entry.kind,
                  status: 'failed',
                  result: null,
                  error: {
                    code: 'NON_CLONEABLE_PAYLOAD',
                    message: `Handler result for "${entry.kind}" is not structuredClone-serializable: ${meta.message}`,
                    ...(meta.causeName !== undefined ? { causeName: meta.causeName } : {}),
                  },
                  executedIn: 'sync_fallback',
                  durationMs: clockNowMs() - entry.startedPerfMs,
                  startedAtIso: entry.startedAtIso,
                  finishedAtIso: clockNowIso(),
                  discardedAsStale: false,
                }),
              );
              return;
            }
          }

          finalizeEntry(
            entry,
            buildResultEnvelope({
              jobId: entry.jobId,
              epochId: entry.epochId,
              activeEpochId: currentEpochId,
              kind: entry.kind,
              status: 'completed',
              result: clonedOutput,
              error: null,
              executedIn: 'sync_fallback',
              durationMs: clockNowMs() - entry.startedPerfMs,
              startedAtIso: entry.startedAtIso,
              finishedAtIso: clockNowIso(),
              discardedAsStale: false,
            }),
          );
        })
        .catch((err: unknown) => {
          if (entry.settled) {
            return;
          }
          if (entry.epochId !== currentEpochId) {
            cancelEntryAsStale(entry, currentEpochId);
            return;
          }
          const meta = extractErrorMeta(err);
          finalizeEntry(
            entry,
            buildResultEnvelope({
              jobId: entry.jobId,
              epochId: entry.epochId,
              activeEpochId: currentEpochId,
              kind: entry.kind,
              status: 'failed',
              result: null,
              error: {
                code: 'WORKER_EXECUTION_FAILED',
                message: meta.message,
                ...(meta.causeName !== undefined ? { causeName: meta.causeName } : {}),
                ...(meta.domainErrorCode !== undefined
                  ? { domainErrorCode: meta.domainErrorCode }
                  : {}),
              },
              executedIn: 'sync_fallback',
              durationMs: clockNowMs() - entry.startedPerfMs,
              startedAtIso: entry.startedAtIso,
              finishedAtIso: clockNowIso(),
              discardedAsStale: false,
            }),
          );
        });
    });
  }

  function dispatchReactionChain(
    input: ReactionChainSimulationInput,
    reqOptions?: Omit<
      DispatchJobRequest<typeof REACTION_CHAIN_JOB_KIND, ReactionChainSimulationInput>,
      'kind' | 'payload'
    >,
  ): Promise<WorkerResultEnvelope<ReactionChainSimulationResult>> {
    return dispatch<ReactionChainSimulationResult, ReactionChainSimulationInput>({
      kind: REACTION_CHAIN_JOB_KIND,
      payload: input,
      ...(reqOptions ?? {}),
    });
  }

  function cancelAll(reason = 'manual_cancel'): number {
    const entries = Array.from(inFlightJobs.values());
    for (const entry of entries) {
      entry.abortController.abort(reason);
      finalizeEntry(
        entry,
        buildResultEnvelope({
          jobId: entry.jobId,
          epochId: entry.epochId,
          activeEpochId: currentEpochId,
          kind: entry.kind,
          status: 'cancelled_stale_epoch',
          result: null,
          error: {
            code: 'JOB_CANCELLED_STALE_EPOCH',
            message: `Job "${entry.jobId}" cancelled (${reason}).`,
          },
          executedIn: executionEnvironment,
          durationMs: clockNowMs() - entry.startedPerfMs,
          startedAtIso: entry.startedAtIso,
          finishedAtIso: clockNowIso(),
          discardedAsStale: true,
        }),
      );
    }
    return entries.length;
  }

  function dispose(): void {
    if (disposed) {
      return;
    }
    disposed = true;
    const entries = Array.from(inFlightJobs.values());
    for (const entry of entries) {
      entry.abortController.abort('disposed');
      finalizeEntry(
        entry,
        buildResultEnvelope({
          jobId: entry.jobId,
          epochId: entry.epochId,
          activeEpochId: currentEpochId,
          kind: entry.kind,
          status: 'failed',
          result: null,
          error: {
            code: 'DISPATCHER_DISPOSED',
            message: `Job "${entry.jobId}" aborted because dispatcher was disposed.`,
          },
          executedIn: executionEnvironment,
          durationMs: clockNowMs() - entry.startedPerfMs,
          startedAtIso: entry.startedAtIso,
          finishedAtIso: clockNowIso(),
          discardedAsStale: false,
        }),
      );
    }
    if (worker !== undefined) {
      worker.removeEventListener('message', handleWorkerMessage);
      worker.removeEventListener('error', handleWorkerError);
      if (terminateWorkerOnDispose && typeof worker.terminate === 'function') {
        worker.terminate();
      }
    }
  }

  return {
    executionEnvironment,
    getCurrentEpochId: () => currentEpochId,
    setEpoch,
    advanceEpoch,
    getInFlightCount: () => inFlightJobs.size,
    getInFlightJobIds: () => Array.from(inFlightJobs.keys()),
    createEnvelope,
    dispatch,
    dispatchReactionChain,
    cancelAll,
    dispose,
  };
}

/**
 * Binds a handler registry to the worker side of a `ComputeWorkerPort` (either a real
 * Web Worker / OffscreenCanvas worker global scope or an in-memory test port).
 * Returns a disposer function that unregisters the listener.
 */
export function bindComputeWorkerHost(
  port: ComputeWorkerPort,
  handlers: ComputeHandlerRegistry,
  options?: BindComputeWorkerHostOptions,
): () => void {
  const executedIn: 'web_worker' | 'offscreen_worker' =
    options?.executionEnvironment ?? 'web_worker';
  const clockNowMs = options?.clockNowMs ?? defaultNowMs;
  const clockNowIso = options?.clockNowIso ?? defaultNowIso;

  function postSafe(envelope: WorkerResultEnvelope<unknown>): void {
    try {
      port.postMessage(envelope);
    } catch (postErr: unknown) {
      const meta = extractErrorMeta(postErr);
      port.postMessage(
        buildResultEnvelope({
          jobId: envelope.jobId,
          epochId: envelope.epochId,
          activeEpochId: envelope.epochId,
          kind: envelope.kind,
          status: 'failed',
          result: null,
          error: {
            code: 'NON_CLONEABLE_PAYLOAD',
            message: `Worker failed to serialize result envelope: ${meta.message}`,
            ...(meta.causeName !== undefined ? { causeName: meta.causeName } : {}),
          },
          executedIn,
          durationMs: envelope.durationMs,
          startedAtIso: envelope.provenance.startedAtIso,
          finishedAtIso: clockNowIso(),
          discardedAsStale: false,
        }),
      );
    }
  }

  const onMessage = (event: ComputeWorkerMessageEvent): void => {
    if (!isWorkerJobEnvelope(event.data)) {
      return;
    }
    const job = event.data;
    const startedPerfMs = clockNowMs();
    const startedAtIso = clockNowIso();

    const handler = handlers[job.kind];
    if (handler === undefined) {
      postSafe(
        buildResultEnvelope({
          jobId: job.jobId,
          epochId: job.epochId,
          activeEpochId: job.epochId,
          kind: job.kind,
          status: 'failed',
          result: null,
          error: {
            code: 'UNKNOWN_JOB_KIND',
            message: `Worker has no registered handler for job kind "${job.kind}".`,
          },
          executedIn,
          durationMs: clockNowMs() - startedPerfMs,
          startedAtIso,
          finishedAtIso: clockNowIso(),
          discardedAsStale: false,
        }),
      );
      return;
    }

    const abortController = new AbortController();
    const context: ComputeJobExecutionContext = {
      jobId: job.jobId,
      epochId: job.epochId,
      kind: job.kind,
      signal: abortController.signal,
      ...(job.offscreenSurfaceId !== undefined
        ? { offscreenSurfaceId: job.offscreenSurfaceId }
        : {}),
      isStale: () => abortController.signal.aborted,
    };

    void Promise.resolve()
      .then(() => invokeComputeHandler(handler, job.payload, context))
      .then((output) => {
        postSafe(
          buildResultEnvelope({
            jobId: job.jobId,
            epochId: job.epochId,
            activeEpochId: job.epochId,
            kind: job.kind,
            status: 'completed',
            result: output,
            error: null,
            executedIn,
            durationMs: clockNowMs() - startedPerfMs,
            startedAtIso,
            finishedAtIso: clockNowIso(),
            discardedAsStale: false,
          }),
        );
      })
      .catch((err: unknown) => {
        const meta = extractErrorMeta(err);
        postSafe(
          buildResultEnvelope({
            jobId: job.jobId,
            epochId: job.epochId,
            activeEpochId: job.epochId,
            kind: job.kind,
            status: 'failed',
            result: null,
            error: {
              code: 'WORKER_EXECUTION_FAILED',
              message: meta.message,
              ...(meta.causeName !== undefined ? { causeName: meta.causeName } : {}),
              ...(meta.domainErrorCode !== undefined
                ? { domainErrorCode: meta.domainErrorCode }
                : {}),
            },
            executedIn,
            durationMs: clockNowMs() - startedPerfMs,
            startedAtIso,
            finishedAtIso: clockNowIso(),
            discardedAsStale: false,
          }),
        );
      });
  };

  port.addEventListener('message', onMessage);
  return (): void => {
    port.removeEventListener('message', onMessage);
  };
}

/**
 * Creates a bidirectional in-memory `ComputeWorkerPort` pair that enforces real
 * `structuredClone` boundaries on every `postMessage` call, enabling deterministic
 * Node tests of Web Worker / OffscreenCanvas worker protocols without browser globals.
 */
export function createInMemoryWorkerPortPair(
  options?: InMemoryWorkerPortPairOptions,
): InMemoryWorkerPortPair {
  const delayMs = options?.delayMs ?? 0;
  if (!Number.isFinite(delayMs) || delayMs < 0) {
    throw new Error(`In-memory worker port delayMs must be finite and >= 0; received ${String(delayMs)}.`);
  }

  let terminated = false;
  const activeTimers = new Set<TimerHandle>();

  const mainMessageListeners = new Set<(event: ComputeWorkerMessageEvent) => void>();
  const mainErrorListeners = new Set<(event: ComputeWorkerErrorEvent) => void>();
  const workerMessageListeners = new Set<(event: ComputeWorkerMessageEvent) => void>();
  const workerErrorListeners = new Set<(event: ComputeWorkerErrorEvent) => void>();

  function scheduleDelivery(
    targetListeners: ReadonlySet<(event: ComputeWorkerMessageEvent) => void>,
    clonedData: unknown,
  ): void {
    const deliver = (): void => {
      if (terminated) {
        return;
      }
      const event: ComputeWorkerMessageEvent = { data: clonedData };
      for (const listener of Array.from(targetListeners)) {
        listener(event);
      }
    };

    if (delayMs === 0) {
      queueMicrotask(deliver);
    } else {
      const handle = globalThis.setTimeout(() => {
        activeTimers.delete(handle);
        deliver();
      }, delayMs);
      activeTimers.add(handle);
    }
  }

  function cloneWireMessage(message: unknown, transfer?: Transferable[]): unknown {
    if (transfer !== undefined && transfer.length > 0) {
      return globalThis.structuredClone(message, { transfer });
    }
    return globalThis.structuredClone(message);
  }

  function terminate(): void {
    terminated = true;
    for (const handle of activeTimers) {
      globalThis.clearTimeout(handle);
    }
    activeTimers.clear();
    mainMessageListeners.clear();
    mainErrorListeners.clear();
    workerMessageListeners.clear();
    workerErrorListeners.clear();
  }

  function makePort(
    ownMessageListeners: Set<(event: ComputeWorkerMessageEvent) => void>,
    ownErrorListeners: Set<(event: ComputeWorkerErrorEvent) => void>,
    peerMessageListeners: Set<(event: ComputeWorkerMessageEvent) => void>,
  ): ComputeWorkerPort {
    const port: ComputeWorkerPort = {
      postMessage(message: unknown, transfer?: Transferable[]): void {
        if (terminated) {
          return;
        }
        const cloned = cloneWireMessage(message, transfer);
        scheduleDelivery(peerMessageListeners, cloned);
      },
      addEventListener(
        type: 'message' | 'error',
        listener:
          | ((event: ComputeWorkerMessageEvent) => void)
          | ((event: ComputeWorkerErrorEvent) => void),
      ): void {
        if (type === 'message') {
          ownMessageListeners.add(
            listener as (event: ComputeWorkerMessageEvent) => void,
          );
        } else {
          ownErrorListeners.add(listener as (event: ComputeWorkerErrorEvent) => void);
        }
      },
      removeEventListener(
        type: 'message' | 'error',
        listener:
          | ((event: ComputeWorkerMessageEvent) => void)
          | ((event: ComputeWorkerErrorEvent) => void),
      ): void {
        if (type === 'message') {
          ownMessageListeners.delete(
            listener as (event: ComputeWorkerMessageEvent) => void,
          );
        } else {
          ownErrorListeners.delete(listener as (event: ComputeWorkerErrorEvent) => void);
        }
      },
      terminate,
    };
    return port;
  }

  const mainPort = makePort(mainMessageListeners, mainErrorListeners, workerMessageListeners);
  const workerPort = makePort(workerMessageListeners, workerErrorListeners, mainMessageListeners);

  return {
    mainPort,
    workerPort,
    terminate,
  };
}
