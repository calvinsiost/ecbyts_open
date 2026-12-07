// AGPL-3.0-only - Clean-room Universal Declarative Solver Cartridge Host Engine (Etapa 0 R0).
// Pure deterministic TypeScript: zero node:* imports, zero host globals, zero any, browser + Node 22 safe.

import type { TwinProjectSnapshot } from '../contracts/types.ts';
import { canonicalizeJsonDeterministic } from './cryptoCanonicalCore.ts';
import { jcsCanonicalize, sha3_256Hex } from './custodyV2.ts';
import {
  Q2Q_CV_MAP,
  runLhsScenarioFanAndTornado,
  type DataQualityTierQ2Q,
  type LhsDistributionKind,
  type LhsScenarioResult,
  type LhsVariableSpec,
  type TornadoSensitivityBar,
} from './decisionAnalyticsWorkbenchEngine.ts';
import { OFFICIAL_PILOT_SOLVER_PACKS, getPilotSolverBySlug } from './pilotSolverSpecsCatalog.ts';
import {
  ECBT_CARTRIDGE_SCHEMA_V2,
  hasSyntheticDemoContamination,
  validateCartridgeStructureV2,
  type DeclarativeSolverDescriptor,
  type SignedEcbtCartridgeV2,
  type SolverPackPayload,
} from './universalCartridgeRuntime.ts';
import {
  areSiDimensionsEqual,
  convertQuantityValue,
  resolveUniversalUnit,
  type PhysicalQuantityKind,
} from './universalDimensionalAndCartridgeCore.ts';

export { OFFICIAL_PILOT_SOLVER_PACKS, getPilotSolverBySlug };

export const SOLVER_HOST_RECEIPT_SCHEMA = 'ecbt.solver-receipt/1.0.0' as const;
export const MAX_CENSORED_HYPERCUBE_INPUTS = 8 as const;

// ---------------------------------------------------------------------------
// Literal NIST FIPS PUB 180-4 Section 4.2.2 & 5.3.3 SHA-256 Constants
// ---------------------------------------------------------------------------

function decodeFipsUint32Hex(packedHex: string): Uint32Array {
  const wordCount = packedHex.length >>> 3;
  const words = new Uint32Array(wordCount);
  for (let i = 0; i < wordCount; i += 1) {
    words[i] = Number.parseInt(packedHex.slice(i * 8, i * 8 + 8), 16) >>> 0;
  }
  return words;
}

const FIPS_SHA256_H0: Uint32Array = decodeFipsUint32Hex(
  '6a09e667bb67ae853c6ef372a54ff53a510e527f9b05688c1f83d9ab5be0cd19',
);

const FIPS_SHA256_K: Uint32Array = decodeFipsUint32Hex(
  '428a2f9871374491b5c0fbcf' +
    'e9b5dba53956c25b59f111f1' +
    '923f82a4ab1c5ed5d807aa98' +
    '12835b01243185be550c7dc3' +
    '72be5d7480deb1fe9bdc06a7' +
    'c19bf174e49b69c1efbe4786' +
    '0fc19dc6240ca1cc2de92c6f' +
    '4a7484aa5cb0a9dc76f988da' +
    '983e5152a831c66db00327c8' +
    'bf597fc7c6e00bf3d5a79147' +
    '06ca63511429296727b70a85' +
    '2e1b21384d2c6dfc53380d13' +
    '650a7354766a0abb81c2c92e' +
    '92722c85a2bfe8a1a81a664b' +
    'c24b8b70c76c51a3d192e819' +
    'd6990624f40e3585106aa070' +
    '19a4c1161e376c082748774c' +
    '34b0bcb5391c0cb34ed8aa4a' +
    '5b9cca4f682e6ff3748f82ee' +
    '78a5636f84c878148cc70208' +
    '90befffaa4506cebbef9a3f7' +
    'c67178f2',
);

const UTF8_ENCODER = new TextEncoder();

function rotr32(word: number, shift: number): number {
  return ((word >>> shift) | (word << (32 - shift))) >>> 0;
}

export function computeSha256HexSync(utf8Text: string): string {
  const rawBytes = UTF8_ENCODER.encode(utf8Text);
  const paddedLen = Math.ceil((rawBytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(rawBytes);
  padded[rawBytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const bitLen = BigInt(rawBytes.length) * 8n;
  view.setUint32(paddedLen - 8, Number((bitLen >> 32n) & 0xffffffffn), false);
  view.setUint32(paddedLen - 4, Number(bitLen & 0xffffffffn), false);

  let h0 = FIPS_SHA256_H0[0] ?? 0;
  let h1 = FIPS_SHA256_H0[1] ?? 0;
  let h2 = FIPS_SHA256_H0[2] ?? 0;
  let h3 = FIPS_SHA256_H0[3] ?? 0;
  let h4 = FIPS_SHA256_H0[4] ?? 0;
  let h5 = FIPS_SHA256_H0[5] ?? 0;
  let h6 = FIPS_SHA256_H0[6] ?? 0;
  let h7 = FIPS_SHA256_H0[7] ?? 0;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const w15 = w[i - 15] ?? 0;
      const w2 = w[i - 2] ?? 0;
      const s0 = (rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >>> 3)) >>> 0;
      const s1 = (rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >>> 10)) >>> 0;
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
      const s1 = (rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25)) >>> 0;
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const temp1 = (h + s1 + ch + (FIPS_SHA256_K[i] ?? 0) + (w[i] ?? 0)) >>> 0;
      const s0 = (rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22)) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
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

export function computeSolverCanonicalSha256Sync(payload: unknown): string {
  return computeSha256HexSync(canonicalizeJsonDeterministic(payload));
}

// ---------------------------------------------------------------------------
// Complete SI Reference Base Unit Map across all 22 PhysicalQuantityKinds
// ---------------------------------------------------------------------------

const SI_BASE_UNIT_BY_KIND: Readonly<Record<PhysicalQuantityKind, string>> = Object.freeze({
  mass_concentration: 'kg/m3',
  mass_fraction: 'kg/kg',
  molar_concentration: 'mol/m3',
  volumetric_activity: 'Bq/m3',
  massic_activity: 'Bq/kg',
  velocity: 'm/s',
  volumetric_flow: 'm3/s',
  pressure_stress: 'Pa',
  temperature: 'K',
  ph_activity: 'pH',
  acoustic_level: 'dB(A)',
  electrical_conductivity: 'S/m',
  redox_potential: 'V',
  safety_factor: 'FS',
  length: 'm',
  dimensionless_ratio: 'adim',
  mass: 'kg',
  time_duration: 's',
  first_order_rate: '1/s',
  partition_coefficient: 'm3/kg',
  chronic_daily_dose: 'mg/(kg*d)',
  cancer_slope_factor: '(mg/(kg*d))^-1',
});

// ---------------------------------------------------------------------------
// Declarative Solver Contracts
// ---------------------------------------------------------------------------

export type SolverInputQualifier = '=' | '<LQ' | '<LD';

export interface SolverHydrationHint {
  readonly substanceKeys?: readonly string[];
  readonly attributeKeys?: readonly string[];
  readonly matrix?: string;
}

export interface SolverInputFieldSpec {
  readonly key: string;
  readonly labelPtBr: string;
  readonly quantityKind: PhysicalQuantityKind;
  readonly canonicalUnit: string;
  readonly allowedUnits: readonly string[];
  readonly minPhysicalValue?: number;
  readonly maxPhysicalValue?: number;
  readonly allowLeftCensoredQualifier?: boolean;
  readonly defaultCensoredThresholdLimit?: number;
  readonly uncertaintyDefaultCvPct?: number;
  readonly demoValue: number;
  readonly demoUnit: string;
  readonly hydrationHint?: SolverHydrationHint;
}

export interface SolverOutputFieldSpec {
  readonly key: string;
  readonly labelPtBr: string;
  readonly unit: string;
  readonly normativeLimitMax?: number;
  readonly normativeLimitMin?: number;
  readonly precisionDecimals?: number;
}

export interface SolverInputValueEntry {
  readonly value: number;
  readonly unit: string;
  readonly qualifier?: SolverInputQualifier;
}

export interface SolverGoldenBenchmarkCase {
  readonly caseId: string;
  readonly sourceRef: string;
  readonly inputs: Readonly<Record<string, SolverInputValueEntry | number>>;
  readonly expectedOutputs: Readonly<Record<string, number>>;
  readonly relativeTolerance: number;
}

export interface SolverInvariantCheck {
  readonly id: string;
  readonly descriptionPtBr: string;
  readonly passed: boolean;
}

export interface SolverKernelResult {
  readonly outputs: Readonly<Record<string, number>>;
  readonly equationStepsPtBr: readonly string[];
  readonly invariantChecks: readonly SolverInvariantCheck[];
  readonly domainClassificationPtBr?: string;
}

export interface DeclarativeSolverSpec extends DeclarativeSolverDescriptor {
  readonly inputs: readonly SolverInputFieldSpec[];
  readonly outputs: readonly SolverOutputFieldSpec[];
  readonly goldenBenchmarks: readonly SolverGoldenBenchmarkCase[];
  readonly computeCanonical: (canonicalValues: Readonly<Record<string, number>>) => SolverKernelResult;
}

// ---------------------------------------------------------------------------
// Session & Origin Guard (INV-ORIG-008)
// ---------------------------------------------------------------------------

export type SolverDataOrigin =
  | 'blank_unfilled'
  | 'user_entered'
  | 'snapshot_hydrated'
  | 'synthetic_demo';

export interface SolverSessionFieldState {
  readonly rawText: string;
  readonly unit: string;
  readonly qualifier: SolverInputQualifier;
}

export interface DeclarativeSolverSession {
  readonly solverId: string;
  readonly slug: string;
  readonly dataOrigin: SolverDataOrigin;
  readonly blocksOfficialSeal: boolean;
  readonly originNoticePtBr: string;
  readonly hydratedFieldKeys: readonly string[];
  readonly fields: Readonly<Record<string, SolverSessionFieldState>>;
}

const FORBIDDEN_PROTO_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

const VALID_INPUT_QUALIFIERS: ReadonlySet<string> = new Set(['=', '<LQ', '<LD']);

function createNullProtoRecord<T>(): Record<string, T> {
  return Object.create(null) as Record<string, T>;
}

function hasObjectPrototypePollution(candidate: unknown, depth = 0): boolean {
  if (depth > 8 || candidate === null || typeof candidate !== 'object') {
    return false;
  }
  if (Array.isArray(candidate)) {
    for (const item of candidate) {
      if (hasObjectPrototypePollution(item, depth + 1)) return true;
    }
    return false;
  }
  for (const key of Object.getOwnPropertyNames(candidate)) {
    if (FORBIDDEN_PROTO_KEYS.has(key)) {
      return true;
    }
    if (hasObjectPrototypePollution((candidate as Record<string, unknown>)[key], depth + 1)) {
      return true;
    }
  }
  return false;
}

export function createBlankSolverSession(spec: DeclarativeSolverSpec): DeclarativeSolverSession {
  const fields = createNullProtoRecord<SolverSessionFieldState>();
  for (const input of spec.inputs) {
    fields[input.key] = Object.freeze({
      rawText: '',
      unit: input.canonicalUnit,
      qualifier: '=',
    });
  }
  return Object.freeze({
    solverId: spec.solverId,
    slug: spec.slug,
    dataOrigin: 'blank_unfilled',
    blocksOfficialSeal: false,
    originNoticePtBr:
      'Sessão iniciada 100% em branco (INV-ORIG-008): informe medições reais, hidrate do Projeto 3D ou carregue exemplo demonstrativo explícito.',
    hydratedFieldKeys: Object.freeze([]),
    fields: Object.freeze(fields),
  });
}

export function loadExplicitDemoSolverSession(spec: DeclarativeSolverSpec): DeclarativeSolverSession {
  const fields = createNullProtoRecord<SolverSessionFieldState>();
  for (const input of spec.inputs) {
    fields[input.key] = Object.freeze({
      rawText: String(input.demoValue),
      unit: input.demoUnit,
      qualifier: '=',
    });
  }
  return Object.freeze({
    solverId: spec.solverId,
    slug: spec.slug,
    dataOrigin: 'synthetic_demo',
    blocksOfficialSeal: true,
    originNoticePtBr:
      'MODO DEMONSTRATIVO SINTÉTICO (INV-ORIG-008): valores ilustrativos carregados sob ação explícita; vedada a emissão de Selo de Autodeclaração Ambiental ISO 14021.',
    hydratedFieldKeys: Object.freeze([]),
    fields: Object.freeze(fields),
  });
}

export function updateSolverSessionField(
  session: DeclarativeSolverSession,
  fieldKey: string,
  patch: Partial<SolverSessionFieldState>,
): DeclarativeSolverSession {
  if (
    FORBIDDEN_PROTO_KEYS.has(fieldKey) ||
    hasObjectPrototypePollution(patch) ||
    !Object.hasOwn(session.fields, fieldKey)
  ) {
    return session;
  }
  const current = session.fields[fieldKey];
  if (current === undefined) {
    return session;
  }
  const nextFields = createNullProtoRecord<SolverSessionFieldState>();
  for (const key of Object.keys(session.fields)) {
    const existing = session.fields[key];
    if (existing !== undefined) {
      nextFields[key] =
        key === fieldKey
          ? Object.freeze({
              rawText: patch.rawText !== undefined ? patch.rawText : existing.rawText,
              unit: patch.unit !== undefined ? patch.unit : existing.unit,
              qualifier: patch.qualifier !== undefined ? patch.qualifier : existing.qualifier,
            })
          : existing;
    }
  }
  const nextOrigin: SolverDataOrigin =
    session.dataOrigin === 'synthetic_demo'
      ? 'synthetic_demo'
      : session.dataOrigin === 'snapshot_hydrated'
        ? 'snapshot_hydrated'
        : 'user_entered';
  const blocksOfficialSeal = nextOrigin === 'synthetic_demo';

  return Object.freeze({
    ...session,
    dataOrigin: nextOrigin,
    blocksOfficialSeal,
    originNoticePtBr: blocksOfficialSeal
      ? session.originNoticePtBr
      : nextOrigin === 'snapshot_hydrated'
        ? 'Dados hidratados do Projeto 3D aberto e editados pelo usuário (aptos à custódia após verificação L1).'
        : 'Dados inseridos manualmente pelo responsável (aptos à custódia após verificação física L1).',
    fields: Object.freeze(nextFields),
  });
}

export function hydrateSolverSessionFromSnapshot(
  spec: DeclarativeSolverSpec,
  snapshot: TwinProjectSnapshot,
): DeclarativeSolverSession {
  const contam = hasSyntheticDemoContamination(snapshot);
  const fields = createNullProtoRecord<SolverSessionFieldState>();
  const hydratedKeys: string[] = [];

  for (const input of spec.inputs) {
    let matchedRaw = '';
    let matchedUnit = input.canonicalUnit;
    let matchedQualifier: SolverInputQualifier = '=';
    const canonicalDef = resolveUniversalUnit(input.canonicalUnit);

    // 1. Match ONLY explicit substanceKeys declared in hydrationHint (zero cross-substance fallback!)
    const hintSubstances = input.hydrationHint?.substanceKeys ?? [];
    if (hintSubstances.length > 0 && canonicalDef !== null) {
      const loweredSet = new Set(hintSubstances.map((s) => s.toLowerCase()));
      const matchingObs = snapshot.observations.find((obs) => {
        if (!loweredSet.has(obs.substanceKey.toLowerCase())) return false;
        if (input.hydrationHint?.matrix && obs.matrix !== input.hydrationHint.matrix) return false;
        // Never hydrate a <LQ/<LD observation into an input that does not accept censored qualifiers!
        if (obs.belowDetectionLimit === true && input.allowLeftCensoredQualifier !== true) {
          return false;
        }
        const obsDef = resolveUniversalUnit(obs.unit);
        return (
          obsDef !== null &&
          obsDef.quantityKind === canonicalDef.quantityKind &&
          areSiDimensionsEqual(obsDef.siExponents, canonicalDef.siExponents)
        );
      });
      if (matchingObs !== undefined) {
        const isObsCensored = matchingObs.belowDetectionLimit === true;
        const valNum = isObsCensored
          ? (matchingObs.loq ?? matchingObs.lod ?? matchingObs.concentration)
          : matchingObs.concentration;
        if (Number.isFinite(valNum) && (isObsCensored ? valNum > 0 : valNum >= 0)) {
          matchedRaw = String(valNum);
          matchedUnit = matchingObs.unit;
          matchedQualifier = isObsCensored ? '<LQ' : '=';
          hydratedKeys.push(input.key);
        }
      }
    }

    // 2. Match explicit element attribute declared in hydrationHint.attributeKeys (Object.hasOwn safe)
    if (matchedRaw === '' && input.hydrationHint?.attributeKeys) {
      const attrKeys = input.hydrationHint.attributeKeys;
      for (const el of snapshot.elements) {
        if (hasObjectPrototypePollution(el.attributes)) continue;
        let found = false;
        for (const ak of attrKeys) {
          if (!FORBIDDEN_PROTO_KEYS.has(ak) && Object.hasOwn(el.attributes, ak)) {
            const val = el.attributes[ak];
            if (typeof val === 'number' && Number.isFinite(val)) {
              matchedRaw = String(val);
              matchedUnit = input.canonicalUnit;
              hydratedKeys.push(input.key);
              found = true;
              break;
            }
          }
        }
        if (found) break;
      }
    }

    fields[input.key] = Object.freeze({
      rawText: matchedRaw,
      unit: matchedUnit,
      qualifier: matchedQualifier,
    });
  }

  const dataOrigin: SolverDataOrigin = contam.contaminated ? 'synthetic_demo' : 'snapshot_hydrated';
  const blocksOfficialSeal = contam.contaminated;
  const originNoticePtBr = contam.contaminated
    ? `Snapshot "${snapshot.title}" contém marcação sintética (${contam.reasons[0] ?? 'SANDBOX_DEMO'}): sessão marcada como synthetic_demo (bloqueia Selo ISO 14021).`
    : hydratedKeys.length > 0
      ? `${hydratedKeys.length} variável(is) hidratada(s) com dados reais do Projeto "${snapshot.title}"; preencha os parâmetros complementares em branco.`
      : `Projeto "${snapshot.title}" verificado sem contaminação sintética; preencha os campos numéricos para calcular.`;

  return Object.freeze({
    solverId: spec.solverId,
    slug: spec.slug,
    dataOrigin,
    blocksOfficialSeal,
    originNoticePtBr,
    hydratedFieldKeys: Object.freeze(hydratedKeys),
    fields: Object.freeze(fields),
  });
}

// ---------------------------------------------------------------------------
// Evaluation Output & Fail-Closed Error Contracts
// ---------------------------------------------------------------------------

export type SolverEvaluationErrorCode =
  | 'PROTOTYPE_POLLUTION_BLOCKED'
  | 'PROSE_PROVENANCE_FORBIDDEN'
  | 'MISSING_REQUIRED_INPUTS'
  | 'INVALID_NUMERIC_INPUT'
  | 'UNIT_QUARANTINED_FAIL_CLOSED'
  | 'CENSORED_QUALIFIER_NOT_ALLOWED'
  | 'PROHIBITED_ZERO_CENSORED_LIMIT'
  | 'NUMERIC_OVERFLOW_OR_EVAL_ERROR'
  | 'INVARIANT_VIOLATION_BLOCKED';

export type SolverEvaluationStatus =
  | 'compliant'
  | 'exceeded'
  | 'inconclusive_loq_above_limit'
  | 'invariant_violation_blocked'
  | 'unit_quarantined_fail_closed'
  | 'blocked_prose_provenance'
  | 'incomplete_inputs';

export type SolverOutputNormativeStatus =
  | 'compliant'
  | 'exceeded'
  | 'inconclusive_loq_above_limit'
  | 'computed';

export interface NormalizedSolverInputItem {
  readonly key: string;
  readonly labelPtBr: string;
  readonly rawValue: number;
  readonly rawUnit: string;
  readonly canonicalValue: number;
  readonly canonicalUnit: string;
  readonly siBaseValue: number;
  readonly qualifier: SolverInputQualifier;
  readonly isLeftCensored: boolean;
  readonly lowerPhysicalBoundCanonical: number;
  readonly upperConservativeCanonical: number;
}

export interface EvaluatedSolverOutputItem {
  readonly key: string;
  readonly labelPtBr: string;
  readonly unit: string;
  readonly value: number;
  readonly roundedValue: number;
  readonly lowerBoundValue: number;
  readonly upperConservativeValue: number;
  readonly hasCensoredSpread: boolean;
  readonly censoredBoundDirection: '=' | '<=' | '>=';
  readonly normativeLimitMax?: number;
  readonly normativeLimitMin?: number;
  readonly status: SolverOutputNormativeStatus;
}

export interface DeclarativeSolverEvaluationResult {
  readonly ok: boolean;
  readonly solverId: string;
  readonly slug: string;
  readonly status: SolverEvaluationStatus;
  readonly errorCode: SolverEvaluationErrorCode | null;
  readonly errorMessagePtBr: string | null;
  readonly quarantinedFieldKey?: string;
  readonly missingInputKeys?: readonly string[];
  readonly dataOrigin: SolverDataOrigin;
  readonly blocksOfficialSeal: boolean;
  readonly hasLeftCensoredInputs: boolean;
  readonly leftCensoredInputKeys: readonly string[];
  readonly domainClassificationPtBr?: string;
  readonly normalizedInputs: Readonly<Record<string, NormalizedSolverInputItem>>;
  readonly outputs: Readonly<Record<string, EvaluatedSolverOutputItem>>;
  readonly calculationSteps: readonly string[];
  readonly invariantChecks: readonly SolverInvariantCheck[];
  readonly receiptSha256: string;
}

export type SolverRawInputsMap = Readonly<Record<string, SolverInputValueEntry | number>>;

export interface EvaluateDeclarativeSolverOptions {
  readonly dataOrigin?: SolverDataOrigin;
}

function isDeclarativeSolverSession(
  input: DeclarativeSolverSession | SolverRawInputsMap,
): input is DeclarativeSolverSession {
  return (
    typeof input === 'object' &&
    input !== null &&
    Object.hasOwn(input, 'fields') &&
    Object.hasOwn(input, 'dataOrigin') &&
    Object.hasOwn(input, 'solverId')
  );
}

function parseLocaleDecimalStrict(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return Number.NaN;
  const normalized =
    trimmed.includes(',') && !trimmed.includes('.')
      ? trimmed.replace(',', '.')
      : trimmed;
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(normalized)) {
    return Number.NaN;
  }
  return Number(normalized);
}

function roundDecimals(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return value;
  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON * Math.sign(value)) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function evaluateDeclarativeSolver(
  spec: DeclarativeSolverSpec,
  sessionOrInputs: DeclarativeSolverSession | SolverRawInputsMap,
  options?: EvaluateDeclarativeSolverOptions,
): DeclarativeSolverEvaluationResult {
  const dataOrigin: SolverDataOrigin = isDeclarativeSolverSession(sessionOrInputs)
    ? sessionOrInputs.dataOrigin
    : (options?.dataOrigin ?? 'user_entered');
  const blocksOfficialSeal = dataOrigin === 'synthetic_demo' || dataOrigin === 'blank_unfilled';

  const makeFailureResult = (
    status: SolverEvaluationStatus,
    errorCode: SolverEvaluationErrorCode,
    errorMessagePtBr: string,
    extras?: {
      readonly quarantinedFieldKey?: string;
      readonly missingInputKeys?: readonly string[];
      readonly calculationSteps?: readonly string[];
      readonly invariantChecks?: readonly SolverInvariantCheck[];
      readonly normalizedInputs?: Readonly<Record<string, NormalizedSolverInputItem>>;
      readonly leftCensoredInputKeys?: readonly string[];
    },
  ): DeclarativeSolverEvaluationResult => {
    const steps = Object.freeze(extras?.calculationSteps ?? [errorMessagePtBr]);
    const invariants = Object.freeze(extras?.invariantChecks ?? []);
    const normInputs = Object.freeze(
      extras?.normalizedInputs ?? createNullProtoRecord<NormalizedSolverInputItem>(),
    );
    const censoredKeys = Object.freeze(extras?.leftCensoredInputKeys ?? []);
    const emptyOutputs = Object.freeze(createNullProtoRecord<EvaluatedSolverOutputItem>());
    const receiptSha256 = computeSolverCanonicalSha256Sync({
      schema: SOLVER_HOST_RECEIPT_SCHEMA,
      ok: false,
      solverId: spec.solverId,
      version: spec.version,
      status,
      errorCode,
      dataOrigin,
      blocksOfficialSeal,
      invariantChecks: invariants,
    });
    return Object.freeze({
      ok: false,
      solverId: spec.solverId,
      slug: spec.slug,
      status,
      errorCode,
      errorMessagePtBr,
      ...(extras?.quarantinedFieldKey !== undefined
        ? { quarantinedFieldKey: extras.quarantinedFieldKey }
        : {}),
      ...(extras?.missingInputKeys !== undefined
        ? { missingInputKeys: Object.freeze([...extras.missingInputKeys]) }
        : {}),
      dataOrigin,
      blocksOfficialSeal,
      hasLeftCensoredInputs: censoredKeys.length > 0,
      leftCensoredInputKeys: censoredKeys,
      normalizedInputs: normInputs,
      outputs: emptyOutputs,
      calculationSteps: steps,
      invariantChecks: invariants,
      receiptSha256,
    });
  };

  if (
    hasObjectPrototypePollution(sessionOrInputs) ||
    hasObjectPrototypePollution(options)
  ) {
    return makeFailureResult(
      'invariant_violation_blocked',
      'PROTOTYPE_POLLUTION_BLOCKED',
      'Chave proibida (__proto__, constructor ou prototype) bloqueada fail-closed.',
    );
  }

  // Fail-closed Provenance Tier Guard: numeric calculation strictly rejects PROSE
  const tierRaw = spec.provenanceTier as unknown as string;
  if (tierRaw !== 'CHECKED' && tierRaw !== 'GROUNDED') {
    return makeFailureResult(
      'blocked_prose_provenance',
      'PROSE_PROVENANCE_FORBIDDEN',
      `Execução numérica bloqueada fail-closed: provenanceTier "${tierRaw}" não é permitido para cálculos quantitativos (exige CHECKED ou GROUNDED).`,
    );
  }

  const missingKeys: string[] = [];
  const rawExtracted = createNullProtoRecord<{
    readonly numValue: number;
    readonly unit: string;
    readonly qualifier: SolverInputQualifier;
  }>();

  for (const inputSpec of spec.inputs) {
    if (isDeclarativeSolverSession(sessionOrInputs)) {
      if (!Object.hasOwn(sessionOrInputs.fields, inputSpec.key)) {
        missingKeys.push(inputSpec.key);
        continue;
      }
      const fState = sessionOrInputs.fields[inputSpec.key];
      if (fState === undefined || typeof fState.rawText !== 'string' || fState.rawText.trim().length === 0) {
        missingKeys.push(inputSpec.key);
        continue;
      }
      if (hasObjectPrototypePollution(fState)) {
        return makeFailureResult(
          'invariant_violation_blocked',
          'PROTOTYPE_POLLUTION_BLOCKED',
          `Estado contaminado detectado no campo "${inputSpec.key}".`,
        );
      }
      const parsed = parseLocaleDecimalStrict(fState.rawText);
      if (!Number.isFinite(parsed)) {
        return makeFailureResult(
          'incomplete_inputs',
          'INVALID_NUMERIC_INPUT',
          `Valor numérico inválido para "${inputSpec.labelPtBr}": "${fState.rawText}".`,
          { missingInputKeys: [inputSpec.key] },
        );
      }
      if (typeof fState.qualifier !== 'string' || !VALID_INPUT_QUALIFIERS.has(fState.qualifier)) {
        return makeFailureResult(
          'invariant_violation_blocked',
          'CENSORED_QUALIFIER_NOT_ALLOWED',
          `Qualificador desconhecido "${String(fState.qualifier)}" em "${inputSpec.labelPtBr}".`,
        );
      }
      rawExtracted[inputSpec.key] = {
        numValue: parsed,
        unit: fState.unit,
        qualifier: fState.qualifier,
      };
    } else {
      if (!Object.hasOwn(sessionOrInputs, inputSpec.key)) {
        missingKeys.push(inputSpec.key);
        continue;
      }
      const entry = sessionOrInputs[inputSpec.key];
      if (entry === undefined) {
        missingKeys.push(inputSpec.key);
        continue;
      }
      if (typeof entry === 'number') {
        if (!Number.isFinite(entry)) {
          return makeFailureResult(
            'incomplete_inputs',
            'INVALID_NUMERIC_INPUT',
            `Valor não finito informado em "${inputSpec.key}".`,
            { missingInputKeys: [inputSpec.key] },
          );
        }
        rawExtracted[inputSpec.key] = {
          numValue: entry,
          unit: inputSpec.canonicalUnit,
          qualifier: '=',
        };
      } else {
        if (hasObjectPrototypePollution(entry)) {
          return makeFailureResult(
            'invariant_violation_blocked',
            'PROTOTYPE_POLLUTION_BLOCKED',
            `Objeto de entrada contaminado em "${inputSpec.key}".`,
          );
        }
        if (typeof entry.value !== 'number' || !Number.isFinite(entry.value)) {
          return makeFailureResult(
            'incomplete_inputs',
            'INVALID_NUMERIC_INPUT',
            `Valor não finito informado em "${inputSpec.key}".`,
            { missingInputKeys: [inputSpec.key] },
          );
        }
        const qual = entry.qualifier ?? '=';
        if (typeof qual !== 'string' || !VALID_INPUT_QUALIFIERS.has(qual)) {
          return makeFailureResult(
            'invariant_violation_blocked',
            'CENSORED_QUALIFIER_NOT_ALLOWED',
            `Qualificador desconhecido "${String(qual)}" em "${inputSpec.labelPtBr}".`,
          );
        }
        rawExtracted[inputSpec.key] = {
          numValue: entry.value,
          unit: entry.unit,
          qualifier: qual,
        };
      }
    }
  }

  if (missingKeys.length > 0) {
    return makeFailureResult(
      'incomplete_inputs',
      'MISSING_REQUIRED_INPUTS',
      `Preencha todos os campos obrigatórios antes de calcular (${missingKeys.join(', ')}).`,
      { missingInputKeys: missingKeys },
    );
  }

  const normalizedInputs = createNullProtoRecord<NormalizedSolverInputItem>();
  const upperInputs = createNullProtoRecord<number>();
  const lowerInputs = createNullProtoRecord<number>();
  const conversionSteps: string[] = [];
  const rangeInvariantChecks: SolverInvariantCheck[] = [];
  const leftCensoredKeys: string[] = [];

  for (const inputSpec of spec.inputs) {
    const rawItem = rawExtracted[inputSpec.key]!;

    // Fail-closed guard: <LQ / <LD is strictly forbidden on inputs without allowLeftCensoredQualifier: true
    if (rawItem.qualifier !== '=' && inputSpec.allowLeftCensoredQualifier !== true) {
      return makeFailureResult(
        'invariant_violation_blocked',
        'CENSORED_QUALIFIER_NOT_ALLOWED',
        `Qualificador censurado (${rawItem.qualifier}) não é permitido na variável "${inputSpec.labelPtBr}".`,
      );
    }

    const canonicalDef = resolveUniversalUnit(inputSpec.canonicalUnit);
    const givenDef = resolveUniversalUnit(rawItem.unit);

    if (
      canonicalDef === null ||
      givenDef === null ||
      !areSiDimensionsEqual(givenDef.siExponents, canonicalDef.siExponents) ||
      givenDef.quantityKind !== canonicalDef.quantityKind ||
      givenDef.quantityKind !== inputSpec.quantityKind
    ) {
      return makeFailureResult(
        'unit_quarantined_fail_closed',
        'UNIT_QUARANTINED_FAIL_CLOSED',
        `Unidade "${rawItem.unit}" em "${inputSpec.labelPtBr}" é inexistente ou dimensionalmente incompatível com "${inputSpec.canonicalUnit}" (${inputSpec.quantityKind}).`,
        { quarantinedFieldKey: inputSpec.key },
      );
    }

    let canonicalVal: number;
    let siBaseVal: number;
    try {
      canonicalVal = convertQuantityValue(rawItem.numValue, rawItem.unit, inputSpec.canonicalUnit);
      const siRefUnit = SI_BASE_UNIT_BY_KIND[canonicalDef.quantityKind] ?? inputSpec.canonicalUnit;
      siBaseVal =
        canonicalDef.scaleKind === 'logarithmic_ph' || canonicalDef.scaleKind === 'logarithmic_db'
          ? canonicalVal
          : convertQuantityValue(canonicalVal, inputSpec.canonicalUnit, siRefUnit);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return makeFailureResult(
        'invariant_violation_blocked',
        'NUMERIC_OVERFLOW_OR_EVAL_ERROR',
        `Estouro ou falha na conversão dimensional SI em "${inputSpec.labelPtBr}": ${msg}`,
        { quarantinedFieldKey: inputSpec.key },
      );
    }

    if (!Number.isFinite(canonicalVal) || !Number.isFinite(siBaseVal)) {
      return makeFailureResult(
        'invariant_violation_blocked',
        'NUMERIC_OVERFLOW_OR_EVAL_ERROR',
        `Conversão dimensional SI gerou valor fora da faixa finita IEEE-754 em "${inputSpec.labelPtBr}".`,
        { quarantinedFieldKey: inputSpec.key },
      );
    }

    const isCensored = rawItem.qualifier === '<LQ' || rawItem.qualifier === '<LD';

    if (isCensored) {
      if (canonicalVal <= 0) {
        return makeFailureResult(
          'invariant_violation_blocked',
          'PROHIBITED_ZERO_CENSORED_LIMIT',
          `Entrada censurada (${rawItem.qualifier}) em "${inputSpec.labelPtBr}" exige limite de quantificação/detecção estritamente positivo (> 0); substituição por zero é proibida.`,
          { leftCensoredInputKeys: [inputSpec.key] },
        );
      }
      leftCensoredKeys.push(inputSpec.key);
    }

    const lowerFloor = isCensored
      ? Math.max(0, inputSpec.minPhysicalValue ?? 0)
      : canonicalVal;
    const upperConservative = canonicalVal;

    if (inputSpec.minPhysicalValue !== undefined) {
      const passedMin = canonicalVal >= inputSpec.minPhysicalValue;
      rangeInvariantChecks.push(
        Object.freeze({
          id: `INV-MIN-${inputSpec.key}`,
          descriptionPtBr: `${inputSpec.labelPtBr} >= ${inputSpec.minPhysicalValue} ${inputSpec.canonicalUnit} (informado: ${canonicalVal} ${inputSpec.canonicalUnit})`,
          passed: passedMin,
        }),
      );
    }
    if (inputSpec.maxPhysicalValue !== undefined) {
      const passedMax = canonicalVal <= inputSpec.maxPhysicalValue;
      rangeInvariantChecks.push(
        Object.freeze({
          id: `INV-MAX-${inputSpec.key}`,
          descriptionPtBr: `${inputSpec.labelPtBr} <= ${inputSpec.maxPhysicalValue} ${inputSpec.canonicalUnit} (informado: ${canonicalVal} ${inputSpec.canonicalUnit})`,
          passed: passedMax,
        }),
      );
    }

    upperInputs[inputSpec.key] = upperConservative;
    lowerInputs[inputSpec.key] = lowerFloor;

    normalizedInputs[inputSpec.key] = Object.freeze({
      key: inputSpec.key,
      labelPtBr: inputSpec.labelPtBr,
      rawValue: rawItem.numValue,
      rawUnit: rawItem.unit,
      canonicalValue: canonicalVal,
      canonicalUnit: inputSpec.canonicalUnit,
      siBaseValue: Object.is(siBaseVal, -0) ? 0 : siBaseVal,
      qualifier: rawItem.qualifier,
      isLeftCensored: isCensored,
      lowerPhysicalBoundCanonical: lowerFloor,
      upperConservativeCanonical: upperConservative,
    });

    const qualPrefix = isCensored ? `${rawItem.qualifier} ` : '';
    if (givenDef.symbol === canonicalDef.symbol) {
      conversionSteps.push(
        `[SI] ${inputSpec.key}: ${qualPrefix}${rawItem.numValue} ${rawItem.unit} -> ${canonicalVal} ${inputSpec.canonicalUnit} (base SI = ${siBaseVal.toExponential(6)})`,
      );
    } else {
      conversionSteps.push(
        `[SI] ${inputSpec.key}: ${qualPrefix}${rawItem.numValue} ${rawItem.unit} convertido exato -> ${canonicalVal} ${inputSpec.canonicalUnit} (base SI = ${siBaseVal.toExponential(6)})`,
      );
    }
    if (isCensored) {
      conversionSteps.push(
        `[CENSURA ${rawItem.qualifier}] ${inputSpec.key}: preservado intervalo honesto [${lowerFloor}, ${upperConservative}] ${inputSpec.canonicalUnit} (zero substituição silenciosa).`,
      );
    }
  }

  if (leftCensoredKeys.length > MAX_CENSORED_HYPERCUBE_INPUTS) {
    return makeFailureResult(
      'invariant_violation_blocked',
      'CENSORED_QUALIFIER_NOT_ALLOWED',
      `Quantidade de entradas censuradas simultâneas (${leftCensoredKeys.length}) excede o teto exato do hipercubo (${MAX_CENSORED_HYPERCUBE_INPUTS}).`,
      { leftCensoredInputKeys: leftCensoredKeys },
    );
  }

  const hasRangeFailure = rangeInvariantChecks.some((chk) => !chk.passed);
  if (hasRangeFailure) {
    return makeFailureResult(
      'invariant_violation_blocked',
      'INVARIANT_VIOLATION_BLOCKED',
      'Violação de domínio físico nos dados de entrada: cálculo bloqueado pelo portão de invariantes.',
      {
        calculationSteps: conversionSteps,
        invariantChecks: rangeInvariantChecks,
        normalizedInputs,
        leftCensoredInputKeys: leftCensoredKeys,
      },
    );
  }

  // Exact 2^m hypercube enumeration across [lowerFloor_i, upperConservative_i] for all m censored inputs
  const hasLeftCensoredInputs = leftCensoredKeys.length > 0;
  const vertexCount = hasLeftCensoredInputs ? 1 << leftCensoredKeys.length : 1;
  const minByOutput = createNullProtoRecord<number>();
  const maxByOutput = createNullProtoRecord<number>();
  for (const outSpec of spec.outputs) {
    minByOutput[outSpec.key] = Number.POSITIVE_INFINITY;
    maxByOutput[outSpec.key] = Number.NEGATIVE_INFINITY;
  }

  let primaryUpperKernel: SolverKernelResult | null = null;
  const mergedKernelInvariants = new Map<string, SolverInvariantCheck>();
  let hasNonFiniteOutput = false;

  for (let mask = 0; mask < vertexCount; mask += 1) {
    const vertexInputs = createNullProtoRecord<number>();
    for (const inSpec of spec.inputs) {
      vertexInputs[inSpec.key] = upperInputs[inSpec.key]!;
    }
    for (let b = 0; b < leftCensoredKeys.length; b += 1) {
      const cKey = leftCensoredKeys[b]!;
      vertexInputs[cKey] =
        (mask & (1 << b)) !== 0 ? upperInputs[cKey]! : lowerInputs[cKey]!;
    }

    let vKernel: SolverKernelResult;
    try {
      vKernel = spec.computeCanonical(vertexInputs);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return makeFailureResult(
        'invariant_violation_blocked',
        'NUMERIC_OVERFLOW_OR_EVAL_ERROR',
        `Erro durante a avaliação determinística da equação: ${msg}`,
        {
          calculationSteps: conversionSteps,
          invariantChecks: rangeInvariantChecks,
          normalizedInputs,
          leftCensoredInputKeys: leftCensoredKeys,
        },
      );
    }

    if (mask === vertexCount - 1) {
      primaryUpperKernel = vKernel;
    }

    for (const chk of vKernel.invariantChecks) {
      const prev = mergedKernelInvariants.get(chk.id);
      if (prev === undefined) {
        mergedKernelInvariants.set(chk.id, Object.freeze({ ...chk }));
      } else if (!chk.passed && prev.passed) {
        mergedKernelInvariants.set(chk.id, Object.freeze({ ...chk }));
      }
    }

    for (const outSpec of spec.outputs) {
      const val = vKernel.outputs[outSpec.key];
      if (typeof val !== 'number' || !Number.isFinite(val)) {
        hasNonFiniteOutput = true;
        mergedKernelInvariants.set(
          `INV-FINITE-${outSpec.key}`,
          Object.freeze({
            id: `INV-FINITE-${outSpec.key}`,
            descriptionPtBr: `Saída "${outSpec.labelPtBr}" deve ser um número real finito em todos os vértices.`,
            passed: false,
          }),
        );
      } else {
        if (val < minByOutput[outSpec.key]!) minByOutput[outSpec.key] = val;
        if (val > maxByOutput[outSpec.key]!) maxByOutput[outSpec.key] = val;
      }
    }
  }

  const upperKernel = primaryUpperKernel!;
  const allInvariants: SolverInvariantCheck[] = [
    ...rangeInvariantChecks,
    ...mergedKernelInvariants.values(),
  ];
  const allSteps: string[] = [
    `[NORMA] ${spec.titlePtBr} · ${spec.primaryNormCitation}`,
    ...conversionSteps,
    ...(hasLeftCensoredInputs
      ? [
          `[HIPERCUBO 2^${leftCensoredKeys.length}] Enumerados ${vertexCount} vértices exatos para [${leftCensoredKeys.join(', ')}].`,
        ]
      : []),
    ...upperKernel.equationStepsPtBr,
  ];

  if (hasNonFiniteOutput || allInvariants.some((chk) => !chk.passed)) {
    return makeFailureResult(
      'invariant_violation_blocked',
      'INVARIANT_VIOLATION_BLOCKED',
      'Violação de invariante físico detectada na equação: resultado bloqueado fail-closed.',
      {
        calculationSteps: allSteps,
        invariantChecks: allInvariants,
        normalizedInputs,
        leftCensoredInputKeys: leftCensoredKeys,
      },
    );
  }

  const evaluatedOutputs = createNullProtoRecord<EvaluatedSolverOutputItem>();
  let anyExceeded = false;
  let anyInconclusiveLoq = false;

  for (const outSpec of spec.outputs) {
    const lowerBoundValue = minByOutput[outSpec.key] ?? 0;
    const upperConservativeValue = maxByOutput[outSpec.key] ?? 0;
    const isLowerMinOnly =
      outSpec.normativeLimitMin !== undefined && outSpec.normativeLimitMax === undefined;

    // Worst-case conservative point value respects threshold direction:
    // lower_min (e.g. OD >= 5 mg/L, NPR >= 2) uses lowerBoundValue; upper_max/computed uses upperConservativeValue.
    const pointValue = isLowerMinOnly ? lowerBoundValue : upperConservativeValue;
    const hasCensoredSpread =
      hasLeftCensoredInputs && Math.abs(upperConservativeValue - lowerBoundValue) > 1e-12;
    const censoredBoundDirection: '=' | '<=' | '>=' = !hasCensoredSpread
      ? '='
      : pointValue === lowerBoundValue
        ? '>='
        : '<=';

    const decimals = outSpec.precisionDecimals ?? 4;
    const roundedValue = roundDecimals(pointValue, decimals);
    const hasLimit =
      outSpec.normativeLimitMax !== undefined || outSpec.normativeLimitMin !== undefined;

    let outStatus: SolverOutputNormativeStatus = 'computed';
    if (hasLimit) {
      if (!hasLeftCensoredInputs) {
        const overMax =
          outSpec.normativeLimitMax !== undefined && pointValue > outSpec.normativeLimitMax;
        const underMin =
          outSpec.normativeLimitMin !== undefined && pointValue < outSpec.normativeLimitMin;
        outStatus = overMax || underMin ? 'exceeded' : 'compliant';
      } else {
        const alwaysOverMax =
          outSpec.normativeLimitMax !== undefined && lowerBoundValue > outSpec.normativeLimitMax;
        const loqOverMax =
          outSpec.normativeLimitMax !== undefined &&
          lowerBoundValue <= outSpec.normativeLimitMax &&
          upperConservativeValue > outSpec.normativeLimitMax;

        const alwaysUnderMin =
          outSpec.normativeLimitMin !== undefined &&
          upperConservativeValue < outSpec.normativeLimitMin;
        const loqUnderMin =
          outSpec.normativeLimitMin !== undefined &&
          lowerBoundValue < outSpec.normativeLimitMin &&
          upperConservativeValue >= outSpec.normativeLimitMin;

        if (alwaysOverMax || alwaysUnderMin) {
          outStatus = 'exceeded';
        } else if (loqOverMax || loqUnderMin) {
          outStatus = 'inconclusive_loq_above_limit';
        } else {
          outStatus = 'compliant';
        }
      }
    }

    if (outStatus === 'exceeded') anyExceeded = true;
    if (outStatus === 'inconclusive_loq_above_limit') anyInconclusiveLoq = true;

    if (outStatus === 'inconclusive_loq_above_limit') {
      allSteps.push(
        `[GUARDA ANTI-FALSO-POSITIVO <LQ] ${outSpec.key}: intervalo [${roundDecimals(lowerBoundValue, decimals)}, ${roundDecimals(upperConservativeValue, decimals)}] ${outSpec.unit} cruza o limite normativo exclusivamente pela sensibilidade analítica (LQ acima do limiar) -> status = inconclusive_loq_above_limit.`,
      );
    }

    evaluatedOutputs[outSpec.key] = Object.freeze({
      key: outSpec.key,
      labelPtBr: outSpec.labelPtBr,
      unit: outSpec.unit,
      value: Object.is(pointValue, -0) ? 0 : pointValue,
      roundedValue,
      lowerBoundValue: Object.is(lowerBoundValue, -0) ? 0 : lowerBoundValue,
      upperConservativeValue: Object.is(upperConservativeValue, -0) ? 0 : upperConservativeValue,
      hasCensoredSpread,
      censoredBoundDirection,
      ...(outSpec.normativeLimitMax !== undefined
        ? { normativeLimitMax: outSpec.normativeLimitMax }
        : {}),
      ...(outSpec.normativeLimitMin !== undefined
        ? { normativeLimitMin: outSpec.normativeLimitMin }
        : {}),
      status: outStatus,
    });
  }

  const overallStatus: SolverEvaluationStatus = anyExceeded
    ? 'exceeded'
    : anyInconclusiveLoq
      ? 'inconclusive_loq_above_limit'
      : 'compliant';

  const canonicalInputsForReceipt = createNullProtoRecord<unknown>();
  for (const inSpec of spec.inputs) {
    const ni = normalizedInputs[inSpec.key];
    if (ni !== undefined) {
      canonicalInputsForReceipt[inSpec.key] = {
        canonicalValue: ni.canonicalValue,
        canonicalUnit: ni.canonicalUnit,
        siBaseValue: ni.siBaseValue,
        qualifier: ni.qualifier,
        isLeftCensored: ni.isLeftCensored,
      };
    }
  }

  const receiptPayload = {
    schema: SOLVER_HOST_RECEIPT_SCHEMA,
    ok: true,
    solverId: spec.solverId,
    slug: spec.slug,
    version: spec.version,
    provenanceTier: spec.provenanceTier,
    dataOrigin,
    blocksOfficialSeal,
    hasLeftCensoredInputs,
    status: overallStatus,
    canonicalInputs: canonicalInputsForReceipt,
    outputs: evaluatedOutputs,
    invariantChecks: allInvariants,
  };
  const receiptSha256 = computeSolverCanonicalSha256Sync(receiptPayload);

  return Object.freeze({
    ok: true,
    solverId: spec.solverId,
    slug: spec.slug,
    status: overallStatus,
    errorCode: null,
    errorMessagePtBr: null,
    dataOrigin,
    blocksOfficialSeal,
    hasLeftCensoredInputs,
    leftCensoredInputKeys: Object.freeze(leftCensoredKeys),
    ...(upperKernel.domainClassificationPtBr !== undefined
      ? { domainClassificationPtBr: upperKernel.domainClassificationPtBr }
      : {}),
    normalizedInputs: Object.freeze(normalizedInputs),
    outputs: Object.freeze(evaluatedOutputs),
    calculationSteps: Object.freeze(allSteps),
    invariantChecks: Object.freeze(allInvariants),
    receiptSha256,
  });
}

// ---------------------------------------------------------------------------
// Universal Uncertainty Button (LHS + P10/P50/P90 + Spearman Tornado + Q2Q)
// ---------------------------------------------------------------------------

export interface SolverUncertaintyOptions {
  readonly outputKey?: string;
  readonly seed?: number;
  readonly iterations?: number;
  readonly q2qQuality?: DataQualityTierQ2Q;
  readonly cvOverridesPct?: Readonly<Record<string, number>>;
  readonly distributionOverrides?: Readonly<Record<string, LhsDistributionKind>>;
  readonly thresholdOverride?: number;
}

export interface DeclarativeSolverUncertaintyResult {
  readonly ok: boolean;
  readonly solverId: string;
  readonly slug: string;
  readonly outputKey: string;
  readonly outputLabelPtBr: string;
  readonly outputUnit: string;
  readonly q2qQuality: DataQualityTierQ2Q;
  readonly q2qBaseCvPct: number;
  readonly seed: number;
  readonly iterations: number;
  readonly threshold: number;
  readonly mean: number;
  readonly stdDev: number;
  readonly p5: number;
  readonly p10: number;
  readonly p25: number;
  readonly p50: number;
  readonly p75: number;
  readonly p90: number;
  readonly p95: number;
  readonly q2qInterdecileBandWidth: number;
  readonly probExceedThreshold: number;
  readonly tornadoSensitivity: readonly TornadoSensitivityBar[];
  readonly lhsResult: LhsScenarioResult;
  readonly receiptSha256: string;
}

function quantileFromSorted(sorted: readonly number[], p: number): number {
  const n = sorted.length;
  if (n === 0) return 0;
  if (n === 1 || p <= 0) return sorted[0] ?? 0;
  if (p >= 1) return sorted[n - 1] ?? 0;
  const pos = p * (n - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const vLo = sorted[lo] ?? 0;
  const vHi = sorted[hi] ?? vLo;
  return vLo + (pos - lo) * (vHi - vLo);
}

export function runDeclarativeSolverUncertainty(
  spec: DeclarativeSolverSpec,
  sessionOrInputs: DeclarativeSolverSession | SolverRawInputsMap,
  options?: SolverUncertaintyOptions,
): DeclarativeSolverUncertaintyResult {
  if (hasObjectPrototypePollution(options)) {
    throw new Error(
      'SOLVER_UNCERTAINTY_PROTOTYPE_POLLUTION: options contains forbidden prototype keys.',
    );
  }
  const baseEval = evaluateDeclarativeSolver(spec, sessionOrInputs);
  if (!baseEval.ok) {
    throw new Error(
      `SOLVER_UNCERTAINTY_PRECONDITION_FAILED [${baseEval.errorCode ?? baseEval.status}]: ${baseEval.errorMessagePtBr ?? 'Avaliação base inválida.'}`,
    );
  }

  const targetOutSpec =
    (options?.outputKey !== undefined
      ? spec.outputs.find((o) => o.key === options.outputKey)
      : undefined) ??
    spec.outputs.find(
      (o) => o.normativeLimitMax !== undefined || o.normativeLimitMin !== undefined,
    ) ??
    spec.outputs[0];

  if (targetOutSpec === undefined) {
    throw new Error(`SOLVER_NO_OUTPUTS: solver "${spec.solverId}" has no declared outputs.`);
  }

  const q2qQuality: DataQualityTierQ2Q = options?.q2qQuality ?? 'medium';
  const q2qCvFraction = Q2Q_CV_MAP[q2qQuality];
  const seed = options?.seed ?? 20261206;
  const iterations = options?.iterations ?? 500;

  const baseOutItem = baseEval.outputs[targetOutSpec.key];
  const threshold =
    options?.thresholdOverride ??
    targetOutSpec.normativeLimitMax ??
    targetOutSpec.normativeLimitMin ??
    (baseOutItem !== undefined ? baseOutItem.value * 1.25 : 1);

  const cvMap = options?.cvOverridesPct;
  const distMap = options?.distributionOverrides;

  const lhsVariables: LhsVariableSpec[] = spec.inputs.map((inSpec) => {
    const normIn = baseEval.normalizedInputs[inSpec.key]!;
    const minClamp = inSpec.minPhysicalValue ?? 0;
    const maxClamp = inSpec.maxPhysicalValue;

    if (normIn.isLeftCensored) {
      return {
        id: inSpec.key,
        label: inSpec.labelPtBr,
        unit: inSpec.canonicalUnit,
        distribution: 'uniform',
        min: normIn.lowerPhysicalBoundCanonical,
        max: normIn.upperConservativeCanonical,
        q2qQuality,
        clampMin: minClamp,
        ...(maxClamp !== undefined ? { clampMax: maxClamp } : {}),
      };
    }

    const customCvPct =
      cvMap !== undefined && Object.hasOwn(cvMap, inSpec.key) ? cvMap[inSpec.key] : undefined;
    const defaultCvFraction =
      customCvPct !== undefined
        ? Math.max(0, customCvPct / 100)
        : inSpec.uncertaintyDefaultCvPct !== undefined
          ? Math.max(0, (inSpec.uncertaintyDefaultCvPct / 100) * (q2qCvFraction / 0.15))
          : q2qCvFraction;

    const nominal = normIn.canonicalValue;
    if (nominal === 0 || defaultCvFraction === 0) {
      return {
        id: inSpec.key,
        label: inSpec.labelPtBr,
        unit: inSpec.canonicalUnit,
        distribution: 'normal',
        mean: nominal,
        stdDev: 0,
        q2qQuality,
        clampMin: minClamp,
        ...(maxClamp !== undefined ? { clampMax: maxClamp } : {}),
      };
    }

    const distOverride =
      distMap !== undefined && Object.hasOwn(distMap, inSpec.key)
        ? distMap[inSpec.key]
        : undefined;
    const chosenDist: LhsDistributionKind =
      distOverride ??
      (nominal > 0 && minClamp >= 0 && maxClamp === undefined ? 'lognormal' : 'normal');

    return {
      id: inSpec.key,
      label: inSpec.labelPtBr,
      unit: inSpec.canonicalUnit,
      distribution: chosenDist,
      nominal,
      mean: nominal,
      stdDev: Math.abs(nominal) * defaultCvFraction,
      q2qQuality,
      clampMin: minClamp,
      ...(maxClamp !== undefined ? { clampMax: maxClamp } : {}),
    };
  });

  const collectedOutputs: number[] = [];
  const lhsResult = runLhsScenarioFanAndTornado({
    seed,
    iterations,
    threshold,
    years: [2026],
    variables: lhsVariables,
    evaluate: (sample) => {
      const clampedSample = createNullProtoRecord<number>();
      for (const inSpec of spec.inputs) {
        let v = sample[inSpec.key] ?? 0;
        if (inSpec.minPhysicalValue !== undefined && v < inSpec.minPhysicalValue) {
          v = inSpec.minPhysicalValue;
        }
        if (inSpec.maxPhysicalValue !== undefined && v > inSpec.maxPhysicalValue) {
          v = inSpec.maxPhysicalValue;
        }
        clampedSample[inSpec.key] = v;
      }
      const res = spec.computeCanonical(clampedSample);
      const outVal = res.outputs[targetOutSpec.key];
      if (typeof outVal !== 'number' || !Number.isFinite(outVal)) {
        throw new Error(
          `SOLVER_UNCERTAINTY_NONFINITE_OUTPUT: realization for "${targetOutSpec.key}" yielded non-finite value (${String(outVal)}).`,
        );
      }
      collectedOutputs.push(outVal);
      return outVal;
    },
  });

  const sortedRealizations = [...collectedOutputs].sort((a, b) => a - b);
  const p10 = roundDecimals(quantileFromSorted(sortedRealizations, 0.1), 6);
  const p90 = roundDecimals(quantileFromSorted(sortedRealizations, 0.9), 6);
  const q2qInterdecileBandWidth = roundDecimals(Math.max(0, p90 - p10), 6);

  let probExceedThreshold = lhsResult.probExceedThreshold;
  if (
    targetOutSpec.normativeLimitMin !== undefined &&
    targetOutSpec.normativeLimitMax === undefined &&
    options?.thresholdOverride === undefined &&
    sortedRealizations.length > 0
  ) {
    const belowCount = sortedRealizations.filter(
      (v) => v < targetOutSpec.normativeLimitMin!,
    ).length;
    probExceedThreshold = roundDecimals(belowCount / sortedRealizations.length, 6);
  }

  const receiptSha256 = computeSolverCanonicalSha256Sync({
    schema: 'ecbt.solver-uncertainty/1.0.0',
    solverId: spec.solverId,
    outputKey: targetOutSpec.key,
    seed,
    iterations,
    q2qQuality,
    p10,
    p50: lhsResult.p50,
    p90,
    probExceedThreshold,
  });

  return Object.freeze({
    ok: true,
    solverId: spec.solverId,
    slug: spec.slug,
    outputKey: targetOutSpec.key,
    outputLabelPtBr: targetOutSpec.labelPtBr,
    outputUnit: targetOutSpec.unit,
    q2qQuality,
    q2qBaseCvPct: roundDecimals(q2qCvFraction * 100, 2),
    seed,
    iterations,
    threshold,
    mean: lhsResult.mean,
    stdDev: lhsResult.stdDev,
    p5: lhsResult.p5,
    p10,
    p25: lhsResult.p25,
    p50: lhsResult.p50,
    p75: lhsResult.p75,
    p90,
    p95: lhsResult.p95,
    q2qInterdecileBandWidth,
    probExceedThreshold,
    tornadoSensitivity: lhsResult.tornadoSensitivity,
    lhsResult,
    receiptSha256,
  });
}

// ---------------------------------------------------------------------------
// 1 Registration -> 4 Surfaces Manifest (Studio · WebMCP · SEO · Spreadsheet)
// ---------------------------------------------------------------------------

export interface SolverWebMcpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly privilegeScope: 'simulate_pure';
  readonly inputSchema: Readonly<Record<string, unknown>>;
}

export interface SolverSeoLandingMetadata {
  readonly path: string;
  readonly title: string;
  readonly description: string;
  readonly jsonLdSoftwareApplication: Readonly<Record<string, unknown>>;
}

export interface SolverSpreadsheetFormulaSurface {
  readonly functionName: 'ECBYTS.SOLVER';
  readonly signature: string;
  readonly demoInvocation: string;
}

export interface SolverFourSurfaceManifest {
  readonly solverId: string;
  readonly slug: string;
  readonly studioRoute: string;
  readonly webMcpTool: SolverWebMcpToolDescriptor;
  readonly seoLandingMeta: SolverSeoLandingMetadata;
  readonly spreadsheetFormula: SolverSpreadsheetFormulaSurface;
}

export function buildSolverFourSurfaceManifest(
  spec: DeclarativeSolverSpec,
): SolverFourSurfaceManifest {
  const slugUnderscored = spec.slug.replace(/[^a-z0-9]+/gi, '_').toLowerCase();
  const mcpToolName = `ecbyts_solver_${slugUnderscored}`;
  const studioRoute = `/?tab=decisionAnalytics&subtool=solver_host&solver=${encodeURIComponent(spec.slug)}`;
  const seoPath = `/ferramentas/${spec.slug}`;

  const schemaProps = createNullProtoRecord<unknown>();
  for (const input of spec.inputs) {
    schemaProps[input.key] = Object.freeze({
      type: 'object',
      description: `${input.labelPtBr} (unidade canônica: ${input.canonicalUnit})`,
      required: Object.freeze(['value', 'unit']),
      additionalProperties: false,
      properties: Object.freeze({
        value: Object.freeze({ type: 'number' }),
        unit: Object.freeze({ type: 'string', enum: Object.freeze([...input.allowedUnits]) }),
        ...(input.allowLeftCensoredQualifier
          ? {
              qualifier: Object.freeze({
                type: 'string',
                enum: Object.freeze(['=', '<LQ', '<LD']),
              }),
            }
          : {}),
      }),
    });
  }

  return Object.freeze({
    solverId: spec.solverId,
    slug: spec.slug,
    studioRoute,
    webMcpTool: Object.freeze({
      name: mcpToolName,
      description: `${spec.titlePtBr} (${spec.primaryNormCitation}) · Conversão SI fail-closed, guarda <LQ e recibo SHA-256.`,
      privilegeScope: 'simulate_pure',
      inputSchema: Object.freeze({
        $schema: 'https://json-schema.org/draft/2020-12/schema',
        type: 'object',
        additionalProperties: false,
        required: Object.freeze(spec.inputs.map((i) => i.key)),
        properties: Object.freeze(schemaProps),
      }),
    }),
    seoLandingMeta: Object.freeze({
      path: seoPath,
      title: `${spec.titlePtBr} · Calculadora Técnica Auditável | Ecbyts`,
      description: `${spec.summaryPtBr} Referência normativa: ${spec.primaryNormCitation}.`,
      jsonLdSoftwareApplication: Object.freeze({
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: spec.titlePtBr,
        applicationCategory: 'EngineeringApplication',
        operatingSystem: 'Web',
        softwareVersion: spec.version,
        url: `https://ecbyts.com${seoPath}`,
        license: 'https://spdx.org/licenses/AGPL-3.0-only.html',
        citation: spec.primaryNormCitation,
        offers: Object.freeze({
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'BRL',
        }),
      }),
    }),
    spreadsheetFormula: Object.freeze({
      functionName: 'ECBYTS.SOLVER',
      signature: `ECBYTS.SOLVER("${spec.slug}", ${spec.inputs.map((i) => `${i.key}_${i.canonicalUnit}`).join(', ')})`,
      demoInvocation: `=ECBYTS.SOLVER("${spec.slug}", ${spec.inputs.map((i) => String(i.demoValue)).join(', ')})`,
    }),
  });
}

// ---------------------------------------------------------------------------
// CSV & JSON Safe Export (OWASP Formula Guard on Strings, Negative Numbers Intact)
// ---------------------------------------------------------------------------

const OWASP_CSV_FORMULA_RE = /^(?:[\t\r\n]|\s*[=+\-@|])/;

export function sanitizeSolverCsvCell(
  cell: string | number | boolean | null | undefined,
): string {
  if (cell === null || cell === undefined) return '';
  if (typeof cell === 'number') {
    return Number.isFinite(cell) ? String(cell) : '';
  }
  if (typeof cell === 'boolean') {
    return cell ? 'true' : 'false';
  }
  let safe = cell;
  if (OWASP_CSV_FORMULA_RE.test(safe)) {
    safe = `'${safe}`;
  }
  if (safe.includes(',') || safe.includes('"') || safe.includes('\n') || safe.includes('\r')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportSolverEvaluationToCsv(
  spec: DeclarativeSolverSpec,
  result: DeclarativeSolverEvaluationResult,
): string {
  const headers = [
    'secao',
    'chave',
    'rotulo_pt_br',
    'qualificador',
    'valor',
    'unidade',
    'limite_min',
    'limite_max',
    'status',
    'origem_dados',
    'recibo_sha256',
  ];
  const rows: (readonly (string | number | boolean | null | undefined)[])[] = [];

  for (const inSpec of spec.inputs) {
    const item = result.normalizedInputs[inSpec.key];
    if (item !== undefined) {
      rows.push([
        'entrada',
        item.key,
        item.labelPtBr,
        item.qualifier,
        item.canonicalValue,
        item.canonicalUnit,
        inSpec.minPhysicalValue ?? null,
        inSpec.maxPhysicalValue ?? null,
        item.isLeftCensored ? 'censurado_limite_superior' : 'medido',
        result.dataOrigin,
        result.receiptSha256,
      ]);
    }
  }

  for (const outSpec of spec.outputs) {
    const out = result.outputs[outSpec.key];
    if (out !== undefined) {
      const outQualifier = !out.hasCensoredSpread
        ? '='
        : out.censoredBoundDirection === '>='
          ? '>=LQ'
          : '<=LQ';
      rows.push([
        'saida',
        out.key,
        out.labelPtBr,
        outQualifier,
        out.roundedValue,
        out.unit,
        out.normativeLimitMin ?? null,
        out.normativeLimitMax ?? null,
        out.status,
        result.dataOrigin,
        result.receiptSha256,
      ]);
    }
  }

  const lines: string[] = [headers.map((h) => sanitizeSolverCsvCell(h)).join(',')];
  for (const row of rows) {
    lines.push(row.map((cell) => sanitizeSolverCsvCell(cell)).join(','));
  }
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Official Signed solver_pack v2 Cartridge + Golden Benchmark Ratchet Verifier
// ---------------------------------------------------------------------------

function toSolverDescriptor(spec: DeclarativeSolverSpec): DeclarativeSolverDescriptor {
  return Object.freeze({
    solverId: spec.solverId,
    slug: spec.slug,
    version: spec.version,
    sectorCode: spec.sectorCode,
    categoryPtBr: spec.categoryPtBr,
    titlePtBr: spec.titlePtBr,
    summaryPtBr: spec.summaryPtBr,
    primaryNormCitation: spec.primaryNormCitation,
    provenanceTier: spec.provenanceTier,
    formulaPlainText: spec.formulaPlainText,
  });
}

function buildSignedPilotSolverPackCartridge(): SignedEcbtCartridgeV2<SolverPackPayload> {
  const manifest = Object.freeze({
    cartridgeId: 'ecbt-official-pilot-solvers-v1',
    namespace: 'solvers.core.pilot',
    version: '1.0.0',
    scope: 'domain' as const,
    priority: 100,
    validFromUtc: '2026-01-01T00:00:00Z',
    validToUtc: null,
    provenanceTier: 'CHECKED' as const,
    kind: 'solver_pack' as const,
    titleI18nKey: 'cartridge.solvers.pilot.title',
    fallbackTitle: 'Pacote Oficial de Calculadoras Declarativas SI (Etapa 0)',
    trustTier: 'curated_core' as const,
    license: 'AGPL-3.0-only' as const,
    originatorAccountId: 'ecbyts-clean-room-core',
    verifiedAtUtc: '2026-12-06T00:00:00Z',
    stalenessHorizonUtc: '2030-12-31T23:59:59Z',
    officialGazetteRef:
      'CONAMA 357/2005 · CONAMA 420/2009 · CETESB DD 038/2017 · US EPA RAGS / Sobek',
    supersedesSha256: null,
    conflictGroup: null,
    allowedPrincipals: Object.freeze(['*']),
    tags: Object.freeze([
      'solver_pack',
      'si_units',
      'streeter-phelps',
      'aba',
      'mna',
      'rags',
      'reuso',
    ]),
  });

  const payload: SolverPackPayload = Object.freeze({
    kind: 'solver_pack',
    packId: 'pilot-solvers-etapa0',
    sectorCode: 'multi_sector',
    solvers: Object.freeze(OFFICIAL_PILOT_SOLVER_PACKS.map(toSolverDescriptor)),
  });

  const canonical = jcsCanonicalize({
    schemaVersion: ECBT_CARTRIDGE_SCHEMA_V2,
    canonicalization: 'rfc8785-jcs',
    manifest,
    payload,
  });
  const sha256 = computeSha256HexSync(canonical);
  const sha3 = sha3_256Hex(canonical);

  const signed: SignedEcbtCartridgeV2<SolverPackPayload> = Object.freeze({
    schemaVersion: ECBT_CARTRIDGE_SCHEMA_V2,
    canonicalization: 'rfc8785-jcs',
    digests: Object.freeze({
      'sha-256': sha256,
      'sha3-256': sha3,
    }),
    manifest,
    payload,
  });

  const check = validateCartridgeStructureV2(signed);
  if (!check.ok) {
    throw new Error(`INVALID_PILOT_SOLVER_PACK_CARTRIDGE: ${check.errors.join('; ')}`);
  }
  return signed;
}

export const OFFICIAL_SOLVER_PACK_CARTRIDGE: SignedEcbtCartridgeV2<SolverPackPayload> =
  buildSignedPilotSolverPackCartridge();

export interface SolverGoldenCaseAudit {
  readonly solverId: string;
  readonly slug: string;
  readonly caseId: string;
  readonly passed: boolean;
  readonly maxObservedRelError: number;
  readonly relativeTolerance: number;
  readonly details: readonly string[];
}

export interface AllSolverGoldenBenchmarksReport {
  readonly allPassed: boolean;
  readonly totalSolvers: number;
  readonly passedSolvers: number;
  readonly totalCases: number;
  readonly passedCases: number;
  readonly cartridgeValid: boolean;
  readonly caseAudits: readonly SolverGoldenCaseAudit[];
  readonly receiptSha256: string;
}

export function verifyAllSolverGoldenBenchmarks(
  solvers: readonly DeclarativeSolverSpec[] = OFFICIAL_PILOT_SOLVER_PACKS,
): AllSolverGoldenBenchmarksReport {
  const caseAudits: SolverGoldenCaseAudit[] = [];
  let passedSolvers = 0;

  for (const spec of solvers) {
    let solverAllOk = spec.goldenBenchmarks.length > 0;
    for (const bench of spec.goldenBenchmarks) {
      const evalRes = evaluateDeclarativeSolver(spec, bench.inputs, {
        dataOrigin: 'user_entered',
      });
      const details: string[] = [];
      let casePassed = evalRes.ok;
      let maxRelErr = 0;

      if (!evalRes.ok) {
        details.push(
          `Eval falhou inesperadamente: ${evalRes.errorCode ?? evalRes.status} (${evalRes.errorMessagePtBr ?? ''})`,
        );
      } else {
        for (const [outKey, expectedVal] of Object.entries(bench.expectedOutputs)) {
          const actualItem = evalRes.outputs[outKey];
          if (actualItem === undefined) {
            casePassed = false;
            details.push(`Saída esperada "${outKey}" ausente.`);
            continue;
          }
          const absDiff = Math.abs(actualItem.value - expectedVal);
          const denom = Math.max(1e-12, Math.abs(expectedVal));
          const relErr = expectedVal === 0 ? absDiff : absDiff / denom;
          if (relErr > maxRelErr) maxRelErr = relErr;
          if (relErr > bench.relativeTolerance) {
            casePassed = false;
            details.push(
              `${outKey}: obtido ${actualItem.value}, esperado ${expectedVal} (erro rel = ${relErr.toExponential(3)} > tol ${bench.relativeTolerance})`,
            );
          } else {
            details.push(`${outKey}: OK (${actualItem.value} ~= ${expectedVal})`);
          }
        }
      }

      if (!casePassed) solverAllOk = false;
      caseAudits.push(
        Object.freeze({
          solverId: spec.solverId,
          slug: spec.slug,
          caseId: bench.caseId,
          passed: casePassed,
          maxObservedRelError: maxRelErr,
          relativeTolerance: bench.relativeTolerance,
          details: Object.freeze(details),
        }),
      );
    }
    if (solverAllOk) passedSolvers += 1;
  }

  const cartridgeValid = validateCartridgeStructureV2(OFFICIAL_SOLVER_PACK_CARTRIDGE).ok;
  const passedCases = caseAudits.filter((c) => c.passed).length;
  const allPassed =
    cartridgeValid && passedSolvers === solvers.length && passedCases === caseAudits.length;

  const receiptSha256 = computeSolverCanonicalSha256Sync({
    schema: 'ecbt.solver-golden-ratchet/1.0.0',
    allPassed,
    totalSolvers: solvers.length,
    passedSolvers,
    totalCases: caseAudits.length,
    passedCases,
    cartridgeSha256: OFFICIAL_SOLVER_PACK_CARTRIDGE.digests['sha-256'],
  });

  return Object.freeze({
    allPassed,
    totalSolvers: solvers.length,
    passedSolvers,
    totalCases: caseAudits.length,
    passedCases,
    cartridgeValid,
    caseAudits: Object.freeze(caseAudits),
    receiptSha256,
  });
}
