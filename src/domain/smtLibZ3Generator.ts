// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-049).

// ---------------------------------------------------------------------------
// 1. Error Codes & Core Types
// ---------------------------------------------------------------------------

export type SmtFormalErrorCode =
  | 'SMT_INVALID_RATIONAL'
  | 'SMT_ZERO_DENOMINATOR'
  | 'SMT_EXPONENT_OUT_OF_RANGE'
  | 'SMT_INVALID_ARGUMENT'
  | 'SMT_INVALID_SPEC'
  | 'SMT_DUPLICATE_ID'
  | 'SMT_UNKNOWN_NODE_REF'
  | 'SMT_ARTIFACT_DIGEST_MISMATCH'
  | 'SMT_CRYPTO_UNAVAILABLE';

export class SmtFormalError extends Error {
  public readonly code: SmtFormalErrorCode;

  constructor(code: SmtFormalErrorCode, message: string) {
    super(message);
    this.name = 'SmtFormalError';
    this.code = code;
  }
}

export interface ExactRational {
  readonly num: bigint;
  readonly den: bigint;
}

export type RationalInput = string | number | ExactRational;

export const RATIONAL_ZERO: ExactRational = Object.freeze({ num: 0n, den: 1n });
export const RATIONAL_ONE: ExactRational = Object.freeze({ num: 1n, den: 1n });

export type SmtFormalDomain = 'mass_balance' | 'hydraulic_network' | 'normative_boundary';

export type GroundConstraintKind = 'abs_diff_le' | 'le' | 'ge' | 'eq';

export interface GroundConstraint {
  readonly id: string;
  readonly description: string;
  readonly kind: GroundConstraintKind;
  readonly lhs: ExactRational;
  readonly rhs: ExactRational;
  readonly tolerance?: ExactRational;
  readonly unit?: string;
}

export interface SmtGroundCheck {
  readonly domain: SmtFormalDomain;
  readonly constraints: readonly GroundConstraint[];
}

export interface SmtScriptArtifact {
  readonly artifactId: string;
  readonly domain: SmtFormalDomain;
  readonly logic: 'QF_LRA';
  readonly smtLibVersion: '2.6';
  readonly encodingMode: 'refutation';
  readonly smtScript: string;
  readonly scriptSha256: string;
  readonly fileNameHint: string;
  readonly reproducibleCliCommand: string;
  readonly groundCheck: SmtGroundCheck;
}

export interface MassBalanceFlow {
  readonly id: string;
  readonly label?: string;
  readonly amount: RationalInput;
  readonly unit?: string;
}

export interface MassBalanceSmtSpec {
  readonly artifactId: string;
  readonly title?: string;
  readonly unit?: string;
  readonly inputs: readonly MassBalanceFlow[];
  readonly outputs: readonly MassBalanceFlow[];
  readonly deltaStorage: RationalInput;
  readonly maxImbalance: RationalInput;
}

export interface HydraulicNodeSpec {
  readonly id: string;
  readonly head: RationalInput;
  readonly minHead: RationalInput;
  readonly maxHead: RationalInput;
  readonly externalDemand: RationalInput;
  readonly balanceTolerance?: RationalInput;
}

export interface HydraulicEdgeSpec {
  readonly id: string;
  readonly fromNodeId: string;
  readonly toNodeId: string;
  readonly flow: RationalInput;
  readonly minFlow?: RationalInput;
  readonly maxFlow?: RationalInput;
}

export interface HydraulicNetworkSmtSpec {
  readonly artifactId: string;
  readonly title?: string;
  readonly flowUnit?: string;
  readonly headUnit?: string;
  readonly nodes: readonly HydraulicNodeSpec[];
  readonly edges: readonly HydraulicEdgeSpec[];
  readonly defaultBalanceTolerance?: RationalInput;
}

export interface NormativeSubstanceReading {
  readonly id: string;
  readonly substanceName: string;
  readonly measuredConcentration: RationalInput;
  readonly normativeLimit: RationalInput;
  readonly unit?: string;
  readonly includeInAdditiveMixture?: boolean;
}

export interface NormativeBoundarySmtSpec {
  readonly artifactId: string;
  readonly framework: string;
  readonly matrixOrMedia?: string;
  readonly title?: string;
  readonly readings: readonly NormativeSubstanceReading[];
  readonly evaluateAdditiveMixture?: boolean;
  readonly maxMixtureIndex?: RationalInput;
}

export interface Z3RunResult {
  readonly rawStdout: string;
  readonly elapsedMs: number;
}

export interface Z3RunnerPort {
  readonly engineName: string;
  runSmtLib(smtScript: string): Promise<Z3RunResult>;
}

export type Z3ParsedStatus = 'unsat' | 'sat' | 'unknown' | 'error';

export interface ParsedZ3Output {
  readonly status: Z3ParsedStatus;
  readonly modelText?: string;
  readonly errorDetail?: string;
}

export type FormalVerdictL2 =
  | 'PROVED_UNSAT'
  | 'COUNTEREXAMPLE_SAT'
  | 'UNKNOWN'
  | 'SOLVER_ERROR';

export type VerificationEngineMode = 'external_z3_runner' | 'builtin_exact_rational';

export type SmtVerificationMode = 'external_smt_solver' | 'builtin_bigint_arithmetic';

export interface GroundConstraintDiagnostic {
  readonly id: string;
  readonly description: string;
  readonly kind: GroundConstraintKind;
  readonly satisfied: boolean;
  readonly lhsFraction: string;
  readonly lhsDecimal: string;
  readonly rhsFraction: string;
  readonly rhsDecimal: string;
  readonly toleranceFraction?: string;
  readonly residualFraction: string;
  readonly residualDecimal: string;
  readonly violationMagnitude?: ExactRational;
  readonly violationFraction?: string;
  readonly violationDecimal?: string;
  readonly unit?: string;
}

export interface FormalAttestationL2 {
  readonly attestationVersion: 'L2-QF_LRA-1.0';
  readonly artifactId: string;
  readonly domain: SmtFormalDomain;
  readonly logic: 'QF_LRA';
  readonly status: FormalVerdictL2;
  readonly verified: boolean;
  readonly engineMode: VerificationEngineMode;
  readonly verificationMode: SmtVerificationMode;
  readonly verificationModeLabelPtBr: string;
  readonly engineName: string;
  readonly issuedAtIso: string;
  readonly elapsedMs: number;
  readonly scriptSha256: string;
  readonly attestationSha256: string;
  readonly reproducibleCliCommand: string;
  readonly diagnostics: readonly GroundConstraintDiagnostic[];
  readonly violations: readonly GroundConstraintDiagnostic[];
  readonly solverModelText?: string;
  readonly solverErrorDetail?: string;
  readonly summary: string;
}

// ---------------------------------------------------------------------------
// 2. Exact Rational Arithmetic Kernel (BigInt, Zero IEEE-754 Rounding Drift)
// ---------------------------------------------------------------------------

const MAX_DECIMAL_EXPONENT = 10_000;
const MAX_FORMAT_DECIMALS = 2_000;
const DECIMAL_SCI_PATTERN = /^([+-])?(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;

function absBigInt(value: bigint): bigint {
  return value < 0n ? -value : value;
}

function gcdBigInt(a: bigint, b: bigint): bigint {
  let x = absBigInt(a);
  let y = absBigInt(b);
  while (y !== 0n) {
    const remainder = x % y;
    x = y;
    y = remainder;
  }
  return x;
}

export function makeExactRational(num: bigint, den: bigint = 1n): ExactRational {
  if (den === 0n) {
    throw new SmtFormalError('SMT_ZERO_DENOMINATOR', 'ExactRational denominator cannot be zero.');
  }
  if (num === 0n) {
    return RATIONAL_ZERO;
  }
  const normalizedNum = den < 0n ? -num : num;
  const normalizedDen = den < 0n ? -den : den;
  const divisor = gcdBigInt(normalizedNum, normalizedDen);
  return {
    num: normalizedNum / divisor,
    den: normalizedDen / divisor,
  };
}

function normalizeRational(r: ExactRational): ExactRational {
  if (typeof r !== 'object' || r === null || typeof r.num !== 'bigint' || typeof r.den !== 'bigint') {
    throw new SmtFormalError(
      'SMT_INVALID_RATIONAL',
      'ExactRational value must provide bigint num and den properties.',
    );
  }
  return makeExactRational(r.num, r.den);
}

function parseDecimalOrScientificString(raw: string): ExactRational {
  const match = DECIMAL_SCI_PATTERN.exec(raw);
  if (match === null) {
    throw new SmtFormalError(
      'SMT_INVALID_RATIONAL',
      `Invalid rational literal "${raw}": expected decimal, scientific notation, or fraction.`,
    );
  }

  const sign = match[1];
  const intDigits = match[2] ?? '';
  const fracAfterInt = match[3];
  const fracOnly = match[4];
  const expText = match[5];

  const fracDigits = fracAfterInt ?? fracOnly ?? '';
  let exponent = 0;
  if (expText !== undefined) {
    exponent = Number(expText);
    if (!Number.isSafeInteger(exponent) || Math.abs(exponent) > MAX_DECIMAL_EXPONENT) {
      throw new SmtFormalError(
        'SMT_EXPONENT_OUT_OF_RANGE',
        `Scientific exponent in "${raw}" exceeds safe exact limit (+/-${MAX_DECIMAL_EXPONENT}).`,
      );
    }
  }

  const netExponent = exponent - fracDigits.length;
  if (Math.abs(netExponent) > MAX_DECIMAL_EXPONENT) {
    throw new SmtFormalError(
      'SMT_EXPONENT_OUT_OF_RANGE',
      `Combined decimal scale in "${raw}" exceeds safe exact limit (+/-${MAX_DECIMAL_EXPONENT}).`,
    );
  }

  const significantDigits = `${intDigits}${fracDigits}`.replace(/^0+/, '');
  if (significantDigits.length === 0) {
    return RATIONAL_ZERO;
  }

  const magnitude = BigInt(significantDigits);
  const signedNum = sign === '-' ? -magnitude : magnitude;

  if (netExponent >= 0) {
    return makeExactRational(signedNum * (10n ** BigInt(netExponent)), 1n);
  }
  return makeExactRational(signedNum, 10n ** BigInt(-netExponent));
}

export function parseExactRational(input: RationalInput): ExactRational {
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) {
      throw new SmtFormalError(
        'SMT_INVALID_RATIONAL',
        `Non-finite numeric value (${String(input)}) cannot be represented as an exact rational.`,
      );
    }
    if (input === 0) {
      return RATIONAL_ZERO;
    }
    if (Number.isSafeInteger(input)) {
      return { num: BigInt(input), den: 1n };
    }
    return parseDecimalOrScientificString(input.toString(10));
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (trimmed.length === 0) {
      throw new SmtFormalError('SMT_INVALID_RATIONAL', 'Empty string cannot be parsed as ExactRational.');
    }

    if (trimmed.includes('/')) {
      const parts = trimmed.split('/');
      if (parts.length !== 2) {
        throw new SmtFormalError(
          'SMT_INVALID_RATIONAL',
          `Invalid fraction literal "${input}": expected exactly one "/".`,
        );
      }
      const leftRaw = (parts[0] ?? '').trim();
      const rightRaw = (parts[1] ?? '').trim();
      if (leftRaw.length === 0 || rightRaw.length === 0) {
        throw new SmtFormalError(
          'SMT_INVALID_RATIONAL',
          `Incomplete fraction literal "${input}": both numerator and denominator are required.`,
        );
      }
      const leftRat = parseDecimalOrScientificString(leftRaw);
      const rightRat = parseDecimalOrScientificString(rightRaw);
      if (rightRat.num === 0n) {
        throw new SmtFormalError(
          'SMT_ZERO_DENOMINATOR',
          `Zero denominator in rational literal "${input}".`,
        );
      }
      return divRational(leftRat, rightRat);
    }

    return parseDecimalOrScientificString(trimmed);
  }

  return normalizeRational(input);
}

export function addRational(a: ExactRational, b: ExactRational): ExactRational {
  const na = normalizeRational(a);
  const nb = normalizeRational(b);
  return makeExactRational(na.num * nb.den + nb.num * na.den, na.den * nb.den);
}

export function subRational(a: ExactRational, b: ExactRational): ExactRational {
  const na = normalizeRational(a);
  const nb = normalizeRational(b);
  return makeExactRational(na.num * nb.den - nb.num * na.den, na.den * nb.den);
}

export function mulRational(a: ExactRational, b: ExactRational): ExactRational {
  const na = normalizeRational(a);
  const nb = normalizeRational(b);
  return makeExactRational(na.num * nb.num, na.den * nb.den);
}

export function divRational(a: ExactRational, b: ExactRational): ExactRational {
  const na = normalizeRational(a);
  const nb = normalizeRational(b);
  if (nb.num === 0n) {
    throw new SmtFormalError('SMT_ZERO_DENOMINATOR', 'Cannot divide ExactRational by zero.');
  }
  return makeExactRational(na.num * nb.den, na.den * nb.num);
}

export function absRational(a: ExactRational): ExactRational {
  const na = normalizeRational(a);
  return na.num < 0n ? { num: -na.num, den: na.den } : na;
}

export function negateRational(a: ExactRational): ExactRational {
  const na = normalizeRational(a);
  return na.num === 0n ? RATIONAL_ZERO : { num: -na.num, den: na.den };
}

export function compareRational(a: ExactRational, b: ExactRational): -1 | 0 | 1 {
  const na = normalizeRational(a);
  const nb = normalizeRational(b);
  const lhs = na.num * nb.den;
  const rhs = nb.num * na.den;
  if (lhs < rhs) return -1;
  if (lhs > rhs) return 1;
  return 0;
}

export function equalsRational(a: ExactRational, b: ExactRational): boolean {
  return compareRational(a, b) === 0;
}

export function formatExactFraction(r: ExactRational): string {
  const nr = normalizeRational(r);
  if (nr.den === 1n) {
    return nr.num.toString();
  }
  return `${nr.num.toString()}/${nr.den.toString()}`;
}

export function rationalToDecimalString(r: ExactRational, maxDecimals = 12): string {
  if (!Number.isInteger(maxDecimals) || maxDecimals < 0 || maxDecimals > MAX_FORMAT_DECIMALS) {
    throw new SmtFormalError(
      'SMT_INVALID_ARGUMENT',
      `maxDecimals must be an integer between 0 and ${MAX_FORMAT_DECIMALS}; received ${String(maxDecimals)}.`,
    );
  }
  const nr = normalizeRational(r);
  if (nr.num === 0n) {
    return '0';
  }

  const negative = nr.num < 0n;
  const absNum = negative ? -nr.num : nr.num;
  const scaleFactor = 10n ** BigInt(maxDecimals);
  const scaled = absNum * scaleFactor;
  let quotient = scaled / nr.den;
  const remainder = scaled % nr.den;

  if (remainder * 2n >= nr.den) {
    quotient += 1n;
  }
  if (quotient === 0n) {
    return '0';
  }

  const prefix = negative ? '-' : '';
  if (maxDecimals === 0) {
    return `${prefix}${quotient.toString()}`;
  }

  const padded = quotient.toString().padStart(maxDecimals + 1, '0');
  const splitIdx = padded.length - maxDecimals;
  const wholePart = padded.slice(0, splitIdx);
  const fracPart = padded.slice(splitIdx).replace(/0+$/, '');
  return fracPart.length > 0 ? `${prefix}${wholePart}.${fracPart}` : `${prefix}${wholePart}`;
}

export function formatSmtRational(r: ExactRational): string {
  const nr = normalizeRational(r);
  if (nr.num === 0n) {
    return '0';
  }
  const negative = nr.num < 0n;
  const absNum = negative ? -nr.num : nr.num;
  if (nr.den === 1n) {
    return negative ? `(- ${absNum.toString()})` : absNum.toString();
  }
  const positiveFraction = `(/ ${absNum.toString()} ${nr.den.toString()})`;
  return negative ? `(- ${positiveFraction})` : positiveFraction;
}

// ---------------------------------------------------------------------------
// 3. Canonical Hashing (WebCrypto SHA-256) & SMT-LIB 2.6 Helpers
// ---------------------------------------------------------------------------

function canonicalizeValue(value: unknown): string {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'bigint') {
    return JSON.stringify(value.toString());
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return 'null';
    }
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((entry) => canonicalizeValue(entry)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const record = value as Readonly<Record<string, unknown>>;
    const keys = Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort();
    const entries = keys.map((key) => `${JSON.stringify(key)}:${canonicalizeValue(record[key])}`);
    return `{${entries.join(',')}}`;
  }
  return 'null';
}

async function sha256HexUtf8(payload: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle === undefined) {
    throw new SmtFormalError(
      'SMT_CRYPTO_UNAVAILABLE',
      'WebCrypto globalThis.crypto.subtle is unavailable in this runtime.',
    );
  }
  const bytes = new TextEncoder().encode(payload);
  const digest = await subtle.digest('SHA-256', bytes);
  const view = new Uint8Array(digest);
  let hex = '';
  for (const byte of view) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

function nowMs(): number {
  if (typeof globalThis.performance?.now === 'function') {
    return globalThis.performance.now();
  }
  return Date.now();
}

function sanitizeSmtComment(text: string): string {
  return text.replace(/[\r\n]+/g, ' ').trim();
}

function sanitizeSmtSymbol(prefix: string, rawId: string, index: number): string {
  const cleaned = rawId
    .trim()
    .replace(/[^A-Za-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  const body = cleaned.length > 0 ? cleaned : 'item';
  return `${prefix}_${index}_${body}`;
}

function sanitizeFileStem(rawArtifactId: string): string {
  const cleaned = rawArtifactId
    .trim()
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/^[._-]+/, '')
    .replace(/[._-]+$/, '')
    .slice(0, 64);
  return cleaned.length > 0 ? cleaned : 'artifact';
}

function requireNonEmptyString(value: string, fieldName: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new SmtFormalError('SMT_INVALID_SPEC', `Field "${fieldName}" must be a non-empty string.`);
  }
  return trimmed;
}

function smtSum(terms: readonly string[]): string {
  if (terms.length === 0) {
    return '0';
  }
  if (terms.length === 1) {
    return terms[0] ?? '0';
  }
  return `(+ ${terms.join(' ')})`;
}

function smtOr(clauses: readonly string[]): string {
  if (clauses.length === 0) {
    return 'false';
  }
  if (clauses.length === 1) {
    return clauses[0] ?? 'false';
  }
  return `(or\n  ${clauses.join('\n  ')}\n)`;
}

async function finalizeSmtArtifact(params: {
  artifactId: string;
  domain: SmtFormalDomain;
  lines: readonly string[];
  groundCheck: SmtGroundCheck;
}): Promise<SmtScriptArtifact> {
  const smtScript = `${params.lines.join('\n')}\n`;
  const scriptSha256 = await sha256HexUtf8(smtScript);
  const fileNameHint = `${sanitizeFileStem(params.artifactId)}.smt2`;
  const reproducibleCliCommand = `z3 -smt2 ${fileNameHint}`;
  return {
    artifactId: params.artifactId,
    domain: params.domain,
    logic: 'QF_LRA',
    smtLibVersion: '2.6',
    encodingMode: 'refutation',
    smtScript,
    scriptSha256,
    fileNameHint,
    reproducibleCliCommand,
    groundCheck: params.groundCheck,
  };
}

// ---------------------------------------------------------------------------
// 4. SMT-LIB 2.6 (QF_LRA) Refutation Emitters
// ---------------------------------------------------------------------------

export async function emitMassBalanceSmtScript(
  spec: MassBalanceSmtSpec,
): Promise<SmtScriptArtifact> {
  const artifactId = requireNonEmptyString(spec.artifactId, 'artifactId');
  const deltaStorage = parseExactRational(spec.deltaStorage);
  const maxImbalance = parseExactRational(spec.maxImbalance);

  if (compareRational(maxImbalance, RATIONAL_ZERO) < 0) {
    throw new SmtFormalError(
      'SMT_INVALID_SPEC',
      'MassBalanceSmtSpec.maxImbalance must be non-negative (>= 0).',
    );
  }

  const lines: string[] = [
    '; ecbyts-zero L2 Formal Verification Script (SMT-LIB 2.6 / QF_LRA)',
    `; Domain: mass_balance | Artifact: ${sanitizeSmtComment(artifactId)}${
      spec.title !== undefined && spec.title.trim().length > 0
        ? ` | Title: ${sanitizeSmtComment(spec.title)}`
        : ''
    }`,
    '; Refutation encoding: unsat = PROVED_UNSAT, sat = COUNTEREXAMPLE_SAT',
    '(set-logic QF_LRA)',
  ];

  const seenInputIds = new Set<string>();
  const inputSymbols: string[] = [];
  let sumIn = RATIONAL_ZERO;

  for (let i = 0; i < spec.inputs.length; i += 1) {
    const flow = spec.inputs[i];
    if (flow === undefined) continue;
    const flowId = requireNonEmptyString(flow.id, `inputs[${i}].id`);
    if (seenInputIds.has(flowId)) {
      throw new SmtFormalError('SMT_DUPLICATE_ID', `Duplicate input flow id "${flowId}".`);
    }
    seenInputIds.add(flowId);
    const amount = parseExactRational(flow.amount);
    sumIn = addRational(sumIn, amount);
    const sym = sanitizeSmtSymbol('in', flowId, i);
    inputSymbols.push(sym);
    lines.push(`(declare-const ${sym} Real)`);
    lines.push(`(assert (= ${sym} ${formatSmtRational(amount)}))`);
  }

  const seenOutputIds = new Set<string>();
  const outputSymbols: string[] = [];
  let sumOut = RATIONAL_ZERO;

  for (let i = 0; i < spec.outputs.length; i += 1) {
    const flow = spec.outputs[i];
    if (flow === undefined) continue;
    const flowId = requireNonEmptyString(flow.id, `outputs[${i}].id`);
    if (seenOutputIds.has(flowId)) {
      throw new SmtFormalError('SMT_DUPLICATE_ID', `Duplicate output flow id "${flowId}".`);
    }
    seenOutputIds.add(flowId);
    const amount = parseExactRational(flow.amount);
    sumOut = addRational(sumOut, amount);
    const sym = sanitizeSmtSymbol('out', flowId, i);
    outputSymbols.push(sym);
    lines.push(`(declare-const ${sym} Real)`);
    lines.push(`(assert (= ${sym} ${formatSmtRational(amount)}))`);
  }

  lines.push('(declare-const sum_in Real)');
  lines.push(`(assert (= sum_in ${smtSum(inputSymbols)}))`);
  lines.push('(declare-const sum_out Real)');
  lines.push(`(assert (= sum_out ${smtSum(outputSymbols)}))`);
  lines.push('(declare-const delta_storage Real)');
  lines.push(`(assert (= delta_storage ${formatSmtRational(deltaStorage)}))`);
  lines.push('(declare-const max_imbalance Real)');
  lines.push(`(assert (= max_imbalance ${formatSmtRational(maxImbalance)}))`);
  lines.push('(declare-const mass_imbalance Real)');
  lines.push('(assert (= mass_imbalance (- (- sum_in sum_out) delta_storage)))');
  lines.push('; Refutation of |(- (- sum_in sum_out) delta_storage)| <= max_imbalance');
  lines.push('(assert (or (> mass_imbalance max_imbalance) (< mass_imbalance (- max_imbalance))))');
  lines.push('(check-sat)');
  lines.push('(exit)');

  const netFlux = subRational(sumIn, sumOut);
  const constraint: GroundConstraint = {
    id: 'mass_balance_conservation',
    description: 'Conservation of mass: |(sumIn - sumOut) - deltaStorage| <= maxImbalance',
    kind: 'abs_diff_le',
    lhs: netFlux,
    rhs: deltaStorage,
    tolerance: maxImbalance,
    ...(spec.unit !== undefined ? { unit: spec.unit } : {}),
  };

  return finalizeSmtArtifact({
    artifactId,
    domain: 'mass_balance',
    lines,
    groundCheck: {
      domain: 'mass_balance',
      constraints: [constraint],
    },
  });
}

export async function emitHydraulicNetworkSmtScript(
  spec: HydraulicNetworkSmtSpec,
): Promise<SmtScriptArtifact> {
  const artifactId = requireNonEmptyString(spec.artifactId, 'artifactId');
  if (spec.nodes.length === 0) {
    throw new SmtFormalError(
      'SMT_INVALID_SPEC',
      'HydraulicNetworkSmtSpec.nodes must contain at least one hydraulic node.',
    );
  }

  const defaultTol =
    spec.defaultBalanceTolerance !== undefined
      ? parseExactRational(spec.defaultBalanceTolerance)
      : RATIONAL_ZERO;
  if (compareRational(defaultTol, RATIONAL_ZERO) < 0) {
    throw new SmtFormalError(
      'SMT_INVALID_SPEC',
      'HydraulicNetworkSmtSpec.defaultBalanceTolerance must be non-negative (>= 0).',
    );
  }

  interface ParsedNode {
    readonly id: string;
    readonly index: number;
    readonly head: ExactRational;
    readonly minHead: ExactRational;
    readonly maxHead: ExactRational;
    readonly externalDemand: ExactRational;
    readonly tolerance: ExactRational;
    readonly incomingSymbols: string[];
    readonly outgoingSymbols: string[];
    sumIn: ExactRational;
    sumOut: ExactRational;
  }

  const parsedNodes: ParsedNode[] = [];
  const nodeMap = new Map<string, ParsedNode>();

  for (let i = 0; i < spec.nodes.length; i += 1) {
    const raw = spec.nodes[i];
    if (raw === undefined) continue;
    const nodeId = requireNonEmptyString(raw.id, `nodes[${i}].id`);
    if (nodeMap.has(nodeId)) {
      throw new SmtFormalError('SMT_DUPLICATE_ID', `Duplicate hydraulic node id "${nodeId}".`);
    }
    const head = parseExactRational(raw.head);
    const minHead = parseExactRational(raw.minHead);
    const maxHead = parseExactRational(raw.maxHead);
    if (compareRational(minHead, maxHead) > 0) {
      throw new SmtFormalError(
        'SMT_INVALID_SPEC',
        `Hydraulic node "${nodeId}" has minHead > maxHead.`,
      );
    }
    const externalDemand = parseExactRational(raw.externalDemand);
    const tolerance =
      raw.balanceTolerance !== undefined ? parseExactRational(raw.balanceTolerance) : defaultTol;
    if (compareRational(tolerance, RATIONAL_ZERO) < 0) {
      throw new SmtFormalError(
        'SMT_INVALID_SPEC',
        `Hydraulic node "${nodeId}" balanceTolerance must be non-negative (>= 0).`,
      );
    }

    const entry: ParsedNode = {
      id: nodeId,
      index: i,
      head,
      minHead,
      maxHead,
      externalDemand,
      tolerance,
      incomingSymbols: [],
      outgoingSymbols: [],
      sumIn: RATIONAL_ZERO,
      sumOut: RATIONAL_ZERO,
    };
    parsedNodes.push(entry);
    nodeMap.set(nodeId, entry);
  }

  const lines: string[] = [
    '; ecbyts-zero L2 Formal Verification Script (SMT-LIB 2.6 / QF_LRA)',
    `; Domain: hydraulic_network | Artifact: ${sanitizeSmtComment(artifactId)}${
      spec.title !== undefined && spec.title.trim().length > 0
        ? ` | Title: ${sanitizeSmtComment(spec.title)}`
        : ''
    }`,
    '; Refutation encoding: unsat = PROVED_UNSAT, sat = COUNTEREXAMPLE_SAT',
    '(set-logic QF_LRA)',
  ];

  const violationClauses: string[] = [];
  const constraints: GroundConstraint[] = [];
  const seenEdgeIds = new Set<string>();

  if (spec.edges.length > 0) {
    lines.push('; Hydraulic conduit flows and capacity bounds');
  }

  for (let i = 0; i < spec.edges.length; i += 1) {
    const edge = spec.edges[i];
    if (edge === undefined) continue;
    const edgeId = requireNonEmptyString(edge.id, `edges[${i}].id`);
    if (seenEdgeIds.has(edgeId)) {
      throw new SmtFormalError('SMT_DUPLICATE_ID', `Duplicate hydraulic edge id "${edgeId}".`);
    }
    seenEdgeIds.add(edgeId);

    const fromNode = nodeMap.get(edge.fromNodeId.trim());
    if (fromNode === undefined) {
      throw new SmtFormalError(
        'SMT_UNKNOWN_NODE_REF',
        `Hydraulic edge "${edgeId}" references unknown fromNodeId "${edge.fromNodeId}".`,
      );
    }
    const toNode = nodeMap.get(edge.toNodeId.trim());
    if (toNode === undefined) {
      throw new SmtFormalError(
        'SMT_UNKNOWN_NODE_REF',
        `Hydraulic edge "${edgeId}" references unknown toNodeId "${edge.toNodeId}".`,
      );
    }

    const flow = parseExactRational(edge.flow);
    const minFlow = edge.minFlow !== undefined ? parseExactRational(edge.minFlow) : undefined;
    const maxFlow = edge.maxFlow !== undefined ? parseExactRational(edge.maxFlow) : undefined;
    if (minFlow !== undefined && maxFlow !== undefined && compareRational(minFlow, maxFlow) > 0) {
      throw new SmtFormalError(
        'SMT_INVALID_SPEC',
        `Hydraulic edge "${edgeId}" has minFlow > maxFlow.`,
      );
    }

    const flowSym = sanitizeSmtSymbol('flow', edgeId, i);
    lines.push(`(declare-const ${flowSym} Real)`);
    lines.push(`(assert (= ${flowSym} ${formatSmtRational(flow)}))`);

    fromNode.outgoingSymbols.push(flowSym);
    fromNode.sumOut = addRational(fromNode.sumOut, flow);
    toNode.incomingSymbols.push(flowSym);
    toNode.sumIn = addRational(toNode.sumIn, flow);

    if (minFlow !== undefined) {
      const minSym = sanitizeSmtSymbol('min_flow', edgeId, i);
      lines.push(`(declare-const ${minSym} Real)`);
      lines.push(`(assert (= ${minSym} ${formatSmtRational(minFlow)}))`);
      violationClauses.push(`(< ${flowSym} ${minSym})`);
      constraints.push({
        id: `edge_${edgeId}_min_flow`,
        description: `Conduit ${edgeId} lower flow bound: flow >= minFlow`,
        kind: 'ge',
        lhs: flow,
        rhs: minFlow,
        ...(spec.flowUnit !== undefined ? { unit: spec.flowUnit } : {}),
      });
    }

    if (maxFlow !== undefined) {
      const maxSym = sanitizeSmtSymbol('max_flow', edgeId, i);
      lines.push(`(declare-const ${maxSym} Real)`);
      lines.push(`(assert (= ${maxSym} ${formatSmtRational(maxFlow)}))`);
      violationClauses.push(`(> ${flowSym} ${maxSym})`);
      constraints.push({
        id: `edge_${edgeId}_max_flow`,
        description: `Conduit ${edgeId} upper flow bound: flow <= maxFlow`,
        kind: 'le',
        lhs: flow,
        rhs: maxFlow,
        ...(spec.flowUnit !== undefined ? { unit: spec.flowUnit } : {}),
      });
    }
  }

  lines.push('; Nodal Kirchhoff continuity and hydraulic head limits');

  for (const node of parsedNodes) {
    const headSym = sanitizeSmtSymbol('head', node.id, node.index);
    const minHeadSym = sanitizeSmtSymbol('min_head', node.id, node.index);
    const maxHeadSym = sanitizeSmtSymbol('max_head', node.id, node.index);
    const demandSym = sanitizeSmtSymbol('demand', node.id, node.index);
    const tolSym = sanitizeSmtSymbol('tol', node.id, node.index);
    const sumInSym = sanitizeSmtSymbol('sum_in', node.id, node.index);
    const sumOutSym = sanitizeSmtSymbol('sum_out', node.id, node.index);
    const residualSym = sanitizeSmtSymbol('kirchhoff', node.id, node.index);

    lines.push(`(declare-const ${headSym} Real)`);
    lines.push(`(assert (= ${headSym} ${formatSmtRational(node.head)}))`);
    lines.push(`(declare-const ${minHeadSym} Real)`);
    lines.push(`(assert (= ${minHeadSym} ${formatSmtRational(node.minHead)}))`);
    lines.push(`(declare-const ${maxHeadSym} Real)`);
    lines.push(`(assert (= ${maxHeadSym} ${formatSmtRational(node.maxHead)}))`);
    lines.push(`(declare-const ${demandSym} Real)`);
    lines.push(`(assert (= ${demandSym} ${formatSmtRational(node.externalDemand)}))`);
    lines.push(`(declare-const ${tolSym} Real)`);
    lines.push(`(assert (= ${tolSym} ${formatSmtRational(node.tolerance)}))`);
    lines.push(`(declare-const ${sumInSym} Real)`);
    lines.push(`(assert (= ${sumInSym} ${smtSum(node.incomingSymbols)}))`);
    lines.push(`(declare-const ${sumOutSym} Real)`);
    lines.push(`(assert (= ${sumOutSym} ${smtSum(node.outgoingSymbols)}))`);
    lines.push(`(declare-const ${residualSym} Real)`);
    lines.push(`(assert (= ${residualSym} (- (- ${sumInSym} ${sumOutSym}) ${demandSym})))`);

    violationClauses.push(`(> ${residualSym} ${tolSym})`);
    violationClauses.push(`(< ${residualSym} (- ${tolSym}))`);
    violationClauses.push(`(< ${headSym} ${minHeadSym})`);
    violationClauses.push(`(> ${headSym} ${maxHeadSym})`);

    constraints.push({
      id: `node_${node.id}_kirchhoff_balance`,
      description: `Node ${node.id} Kirchhoff flow balance: |(sumIn - sumOut) - externalDemand| <= tolerance`,
      kind: 'abs_diff_le',
      lhs: subRational(node.sumIn, node.sumOut),
      rhs: node.externalDemand,
      tolerance: node.tolerance,
      ...(spec.flowUnit !== undefined ? { unit: spec.flowUnit } : {}),
    });

    constraints.push({
      id: `node_${node.id}_min_head`,
      description: `Node ${node.id} minimum hydraulic head: head >= minHead`,
      kind: 'ge',
      lhs: node.head,
      rhs: node.minHead,
      ...(spec.headUnit !== undefined ? { unit: spec.headUnit } : {}),
    });

    constraints.push({
      id: `node_${node.id}_max_head`,
      description: `Node ${node.id} maximum hydraulic head: head <= maxHead`,
      kind: 'le',
      lhs: node.head,
      rhs: node.maxHead,
      ...(spec.headUnit !== undefined ? { unit: spec.headUnit } : {}),
    });
  }

  lines.push('; Refutation of hydraulic Kirchhoff continuity, head bounds, and conduit flow limits');
  lines.push(`(assert ${smtOr(violationClauses)})`);
  lines.push('(check-sat)');
  lines.push('(exit)');

  return finalizeSmtArtifact({
    artifactId,
    domain: 'hydraulic_network',
    lines,
    groundCheck: {
      domain: 'hydraulic_network',
      constraints,
    },
  });
}

export async function emitNormativeBoundarySmtScript(
  spec: NormativeBoundarySmtSpec,
): Promise<SmtScriptArtifact> {
  const artifactId = requireNonEmptyString(spec.artifactId, 'artifactId');
  const framework = requireNonEmptyString(spec.framework, 'framework');
  if (spec.readings.length === 0) {
    throw new SmtFormalError(
      'SMT_INVALID_SPEC',
      'NormativeBoundarySmtSpec.readings must contain at least one substance reading.',
    );
  }

  const maxMixtureIndex =
    spec.maxMixtureIndex !== undefined ? parseExactRational(spec.maxMixtureIndex) : RATIONAL_ONE;
  if (compareRational(maxMixtureIndex, RATIONAL_ZERO) <= 0) {
    throw new SmtFormalError(
      'SMT_INVALID_SPEC',
      'NormativeBoundarySmtSpec.maxMixtureIndex must be strictly positive (> 0).',
    );
  }

  const hasExplicitMixtureMember = spec.readings.some((r) => r.includeInAdditiveMixture === true);
  const runMixtureCheck =
    spec.evaluateAdditiveMixture === true ||
    (spec.evaluateAdditiveMixture === undefined && hasExplicitMixtureMember);

  const lines: string[] = [
    '; ecbyts-zero L2 Formal Verification Script (SMT-LIB 2.6 / QF_LRA)',
    `; Domain: normative_boundary | Artifact: ${sanitizeSmtComment(artifactId)} | Framework: ${sanitizeSmtComment(framework)}${
      spec.matrixOrMedia !== undefined && spec.matrixOrMedia.trim().length > 0
        ? ` | Matrix: ${sanitizeSmtComment(spec.matrixOrMedia)}`
        : ''
    }`,
    '; Refutation encoding: unsat = PROVED_UNSAT, sat = COUNTEREXAMPLE_SAT',
    '(set-logic QF_LRA)',
  ];

  const seenReadingIds = new Set<string>();
  const violationClauses: string[] = [];
  const constraints: GroundConstraint[] = [];
  const mixtureRatioSymbols: string[] = [];
  let mixtureSum = RATIONAL_ZERO;

  for (let i = 0; i < spec.readings.length; i += 1) {
    const reading = spec.readings[i];
    if (reading === undefined) continue;
    const readingId = requireNonEmptyString(reading.id, `readings[${i}].id`);
    const substanceName = requireNonEmptyString(
      reading.substanceName,
      `readings[${i}].substanceName`,
    );
    if (seenReadingIds.has(readingId)) {
      throw new SmtFormalError(
        'SMT_DUPLICATE_ID',
        `Duplicate normative reading id "${readingId}".`,
      );
    }
    seenReadingIds.add(readingId);

    const measured = parseExactRational(reading.measuredConcentration);
    const limit = parseExactRational(reading.normativeLimit);
    if (compareRational(measured, RATIONAL_ZERO) < 0) {
      throw new SmtFormalError(
        'SMT_INVALID_SPEC',
        `Measured concentration for "${readingId}" cannot be negative.`,
      );
    }
    if (compareRational(limit, RATIONAL_ZERO) <= 0) {
      throw new SmtFormalError(
        'SMT_INVALID_SPEC',
        `Normative limit for "${readingId}" must be strictly positive (> 0).`,
      );
    }

    const concSym = sanitizeSmtSymbol('conc', readingId, i);
    const limitSym = sanitizeSmtSymbol('limit', readingId, i);
    lines.push(`(declare-const ${concSym} Real)`);
    lines.push(`(assert (= ${concSym} ${formatSmtRational(measured)}))`);
    lines.push(`(declare-const ${limitSym} Real)`);
    lines.push(`(assert (= ${limitSym} ${formatSmtRational(limit)}))`);

    violationClauses.push(`(> ${concSym} ${limitSym})`);
    constraints.push({
      id: `substance_${readingId}_limit`,
      description: `${framework} individual bound for ${substanceName}: measured <= limit`,
      kind: 'le',
      lhs: measured,
      rhs: limit,
      ...(reading.unit !== undefined ? { unit: reading.unit } : {}),
    });

    const participateInMixture =
      runMixtureCheck &&
      (spec.evaluateAdditiveMixture === true
        ? reading.includeInAdditiveMixture !== false
        : reading.includeInAdditiveMixture === true);

    if (participateInMixture) {
      // Strictly linear QF_LRA encoding: ratio_i = (1 / limit_i) * conc_i with exact rational constant reciprocal.
      const inverseLimit = divRational(RATIONAL_ONE, limit);
      const ratioSym = sanitizeSmtSymbol('ratio', readingId, i);
      lines.push(`(declare-const ${ratioSym} Real)`);
      lines.push(`(assert (= ${ratioSym} (* ${formatSmtRational(inverseLimit)} ${concSym})))`);
      mixtureRatioSymbols.push(ratioSym);
      mixtureSum = addRational(mixtureSum, divRational(measured, limit));
    }
  }

  if (runMixtureCheck) {
    lines.push('(declare-const mixture_index Real)');
    lines.push(`(assert (= mixture_index ${smtSum(mixtureRatioSymbols)}))`);
    lines.push('(declare-const max_mixture_index Real)');
    lines.push(`(assert (= max_mixture_index ${formatSmtRational(maxMixtureIndex)}))`);
    violationClauses.push('(> mixture_index max_mixture_index)');
    constraints.push({
      id: 'normative_additive_mixture_index',
      description: `${framework} additive mixture index: sum(c_i / limit_i) <= maxMixtureIndex`,
      kind: 'le',
      lhs: mixtureSum,
      rhs: maxMixtureIndex,
      unit: 'dimensionless_index',
    });
  }

  lines.push('; Refutation of normative boundary compliance');
  lines.push(`(assert ${smtOr(violationClauses)})`);
  lines.push('(check-sat)');
  lines.push('(exit)');

  return finalizeSmtArtifact({
    artifactId,
    domain: 'normative_boundary',
    lines,
    groundCheck: {
      domain: 'normative_boundary',
      constraints,
    },
  });
}

// ---------------------------------------------------------------------------
// 5. Z3 Output Parser & Deterministic L2 Verifier
// ---------------------------------------------------------------------------

function extractSmtErrorDetail(rawText: string): string {
  const errorExprMatch = /\(error\s+"([\s\S]*?)"\)/.exec(rawText);
  if (errorExprMatch !== null) {
    const detail = (errorExprMatch[1] ?? '').trim();
    if (detail.length > 0) {
      return detail;
    }
  }
  return rawText.trim();
}

export function parseZ3Output(rawStdout: string): ParsedZ3Output {
  const normalized = rawStdout.replace(/\r\n/g, '\n').trim();
  if (normalized.length === 0) {
    return {
      status: 'error',
      errorDetail: 'Empty solver output',
    };
  }

  const lines = normalized.split('\n');
  let firstContentIdx = -1;
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = (lines[i] ?? '').trim();
    if (trimmed.length > 0 && !trimmed.startsWith(';')) {
      firstContentIdx = i;
      break;
    }
  }

  if (firstContentIdx === -1) {
    return {
      status: 'error',
      errorDetail: 'Solver output contained only comments or whitespace',
    };
  }

  const firstLine = (lines[firstContentIdx] ?? '').trim();
  const trailingText = lines
    .slice(firstContentIdx + 1)
    .join('\n')
    .trim();

  if (firstLine === 'unsat') {
    if (trailingText.includes('(error')) {
      return {
        status: 'error',
        errorDetail: extractSmtErrorDetail(trailingText),
      };
    }
    return { status: 'unsat' };
  }

  if (firstLine === 'sat') {
    if (trailingText.length > 0) {
      return {
        status: 'sat',
        modelText: trailingText,
      };
    }
    return { status: 'sat' };
  }

  const inlineSatMatch = /^sat\s+([\s\S]+)$/.exec(firstLine);
  if (inlineSatMatch !== null) {
    const inlineTail = (inlineSatMatch[1] ?? '').trim();
    const combined = trailingText.length > 0 ? `${inlineTail}\n${trailingText}` : inlineTail;
    return {
      status: 'sat',
      modelText: combined,
    };
  }

  if (firstLine === 'unknown') {
    if (trailingText.length > 0) {
      return {
        status: 'unknown',
        errorDetail: trailingText,
      };
    }
    return { status: 'unknown' };
  }

  return {
    status: 'error',
    errorDetail: extractSmtErrorDetail(normalized),
  };
}

export function evaluateGroundCheckExact(groundCheck: SmtGroundCheck): {
  readonly status: 'PROVED_UNSAT' | 'COUNTEREXAMPLE_SAT';
  readonly diagnostics: readonly GroundConstraintDiagnostic[];
  readonly violations: readonly GroundConstraintDiagnostic[];
} {
  const diagnostics: GroundConstraintDiagnostic[] = [];
  const violations: GroundConstraintDiagnostic[] = [];

  for (const constraint of groundCheck.constraints) {
    const lhs = normalizeRational(constraint.lhs);
    const rhs = normalizeRational(constraint.rhs);
    const residual = subRational(lhs, rhs);
    let satisfied = true;
    let violationMagnitude: ExactRational | undefined;
    let toleranceFraction: string | undefined;

    if (constraint.kind === 'abs_diff_le') {
      const tolerance =
        constraint.tolerance !== undefined
          ? normalizeRational(constraint.tolerance)
          : RATIONAL_ZERO;
      toleranceFraction = formatExactFraction(tolerance);
      const absResidual = absRational(residual);
      satisfied = compareRational(absResidual, tolerance) <= 0;
      if (!satisfied) {
        violationMagnitude = subRational(absResidual, tolerance);
      }
    } else if (constraint.kind === 'le') {
      satisfied = compareRational(lhs, rhs) <= 0;
      if (!satisfied) {
        violationMagnitude = residual;
      }
    } else if (constraint.kind === 'ge') {
      satisfied = compareRational(lhs, rhs) >= 0;
      if (!satisfied) {
        violationMagnitude = subRational(rhs, lhs);
      }
    } else {
      satisfied = compareRational(lhs, rhs) === 0;
      if (!satisfied) {
        violationMagnitude = absRational(residual);
      }
    }

    const diagnostic: GroundConstraintDiagnostic = {
      id: constraint.id,
      description: constraint.description,
      kind: constraint.kind,
      satisfied,
      lhsFraction: formatExactFraction(lhs),
      lhsDecimal: rationalToDecimalString(lhs),
      rhsFraction: formatExactFraction(rhs),
      rhsDecimal: rationalToDecimalString(rhs),
      ...(toleranceFraction !== undefined ? { toleranceFraction } : {}),
      residualFraction: formatExactFraction(residual),
      residualDecimal: rationalToDecimalString(residual),
      ...(violationMagnitude !== undefined
        ? {
            violationMagnitude,
            violationFraction: formatExactFraction(violationMagnitude),
            violationDecimal: rationalToDecimalString(violationMagnitude),
          }
        : {}),
      ...(constraint.unit !== undefined ? { unit: constraint.unit } : {}),
    };

    diagnostics.push(diagnostic);
    if (!satisfied) {
      violations.push(diagnostic);
    }
  }

  return {
    status: violations.length === 0 ? 'PROVED_UNSAT' : 'COUNTEREXAMPLE_SAT',
    diagnostics,
    violations,
  };
}

export async function verifyFormalArtifactL2(
  artifact: SmtScriptArtifact,
  runner?: Z3RunnerPort,
  issuedAtIso?: string,
): Promise<FormalAttestationL2> {
  const recomputedScriptSha256 = await sha256HexUtf8(artifact.smtScript);
  if (recomputedScriptSha256 !== artifact.scriptSha256) {
    throw new SmtFormalError(
      'SMT_ARTIFACT_DIGEST_MISMATCH',
      `Artifact "${artifact.artifactId}" scriptSha256 mismatch: expected ${artifact.scriptSha256}, computed ${recomputedScriptSha256}.`,
    );
  }

  const effectiveIssuedAt =
    issuedAtIso !== undefined
      ? requireNonEmptyString(issuedAtIso, 'issuedAtIso')
      : new Date().toISOString();

  let status: FormalVerdictL2;
  let engineMode: VerificationEngineMode;
  let verificationMode: SmtVerificationMode;
  let verificationModeLabelPtBr: string;
  let engineName: string;
  let elapsedMs: number;
  let diagnostics: readonly GroundConstraintDiagnostic[] = [];
  let violations: readonly GroundConstraintDiagnostic[] = [];
  let solverModelText: string | undefined;
  let solverErrorDetail: string | undefined;
  let summary: string;

  if (runner !== undefined) {
    engineMode = 'external_z3_runner';
    verificationMode = 'external_smt_solver';
    engineName = requireNonEmptyString(runner.engineName, 'runner.engineName');
    verificationModeLabelPtBr = `Solver SMT externo (${engineName})`;
    const started = nowMs();
    try {
      const runOutput = await runner.runSmtLib(artifact.smtScript);
      elapsedMs =
        Number.isFinite(runOutput.elapsedMs) && runOutput.elapsedMs >= 0
          ? runOutput.elapsedMs
          : Math.max(0, nowMs() - started);
      const parsed = parseZ3Output(runOutput.rawStdout);
      if (parsed.status === 'unsat') {
        status = 'PROVED_UNSAT';
        summary = `External SMT solver (${engineName}) proved QF_LRA refutation unsatisfiable (PROVED_UNSAT).`;
      } else if (parsed.status === 'sat') {
        status = 'COUNTEREXAMPLE_SAT';
        solverModelText = parsed.modelText;
        summary = `External SMT solver (${engineName}) found a QF_LRA counterexample (COUNTEREXAMPLE_SAT).`;
      } else if (parsed.status === 'unknown') {
        status = 'UNKNOWN';
        solverErrorDetail = parsed.errorDetail;
        summary = `External SMT solver (${engineName}) returned unknown verdict (UNKNOWN).`;
      } else {
        status = 'SOLVER_ERROR';
        solverErrorDetail = parsed.errorDetail;
        summary = `External SMT solver (${engineName}) returned an error: ${parsed.errorDetail ?? 'unknown error'}.`;
      }
    } catch (err) {
      elapsedMs = Math.max(0, nowMs() - started);
      status = 'SOLVER_ERROR';
      solverErrorDetail = err instanceof Error ? err.message : String(err);
      summary = `External SMT solver (${engineName}) invocation failed: ${solverErrorDetail}`;
    }
  } else {
    engineMode = 'builtin_exact_rational';
    verificationMode = 'builtin_bigint_arithmetic';
    verificationModeLabelPtBr = 'Checagem aritmética BigInt local (SMT-LIB exportável para Z3)';
    engineName = 'ecbyts-zero-exact-qflra-evaluator';
    const started = nowMs();
    const evaluation = evaluateGroundCheckExact(artifact.groundCheck);
    elapsedMs = Math.max(0, nowMs() - started);
    status = evaluation.status;
    diagnostics = evaluation.diagnostics;
    violations = evaluation.violations;
    if (status === 'PROVED_UNSAT') {
      summary = `Checagem aritmética BigInt local (SMT-LIB exportável para Z3): todas as ${diagnostics.length} restrição(ões) racionais exatas QF_LRA satisfeitas (PROVED_UNSAT; reproduzível externamente via "${artifact.reproducibleCliCommand}").`;
    } else {
      const firstViolation = violations[0];
      const detail =
        firstViolation !== undefined
          ? `${firstViolation.id} violated by ${firstViolation.violationFraction ?? 'unknown'} (${firstViolation.violationDecimal ?? 'unknown'})`
          : 'ground constraint violated';
      summary = `Checagem aritmética BigInt local (SMT-LIB exportável para Z3): ${violations.length} violação(ões) detectada(s) (COUNTEREXAMPLE_SAT): ${detail}.`;
    }
  }

  const verified = status === 'PROVED_UNSAT';
  const attestationVersion: 'L2-QF_LRA-1.0' = 'L2-QF_LRA-1.0';

  // Deterministic canonical attestation payload (intentionally excludes wall-clock elapsedMs).
  const attestationPreimage = canonicalizeValue({
    attestationVersion,
    artifactId: artifact.artifactId,
    domain: artifact.domain,
    logic: artifact.logic,
    status,
    verified,
    engineMode,
    verificationMode,
    engineName,
    issuedAtIso: effectiveIssuedAt,
    scriptSha256: artifact.scriptSha256,
    reproducibleCliCommand: artifact.reproducibleCliCommand,
    diagnostics,
    ...(solverModelText !== undefined ? { solverModelText } : {}),
    ...(solverErrorDetail !== undefined ? { solverErrorDetail } : {}),
  });
  const attestationSha256 = await sha256HexUtf8(attestationPreimage);

  return {
    attestationVersion,
    artifactId: artifact.artifactId,
    domain: artifact.domain,
    logic: artifact.logic,
    status,
    verified,
    engineMode,
    verificationMode,
    verificationModeLabelPtBr,
    engineName,
    issuedAtIso: effectiveIssuedAt,
    elapsedMs,
    scriptSha256: artifact.scriptSha256,
    attestationSha256,
    reproducibleCliCommand: artifact.reproducibleCliCommand,
    diagnostics,
    violations,
    ...(solverModelText !== undefined ? { solverModelText } : {}),
    ...(solverErrorDetail !== undefined ? { solverErrorDetail } : {}),
    summary,
  };
}
