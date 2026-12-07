// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-050).

export const LEAN4_AUDITOR_ID = 'LEAN-AUDITOR-001' as const;
export const LEAN4_SPEC_SCHEMA_VERSION = 'ecbt.lean4.normative-spec/1.0.0' as const;
export const LEAN4_DEFAULT_NAMESPACE = 'EcbytsZero.NormativeSpec' as const;
export const LEAN4_DEFAULT_TOOLCHAIN = 'leanprover/lean4:v4.36.0' as const;
export const ISO14021_CLAIM_STANDARD = 'ISO-14021-Self-Declared' as const;

export type Lean4NormativeSpecErrorCode =
  | 'INVALID_RATIONAL_DENOMINATOR'
  | 'INVALID_THRESHOLD_ORDER'
  | 'INVALID_NEGATIVE_CONCENTRATION'
  | 'INVALID_INTEGER_INPUT'
  | 'INVALID_EIS_AXIS_RANGE'
  | 'INVALID_SHADOW_TILE_COUNT'
  | 'INVALID_NAMESPACE_IDENTIFIER'
  | 'KERNEL_SOUNDNESS_VIOLATION'
  | 'LEAN_CHECKER_FAILED';

export class Lean4NormativeSpecError extends Error {
  readonly code: Lean4NormativeSpecErrorCode;
  readonly details: Readonly<Record<string, unknown>> | undefined;

  constructor(
    code: Lean4NormativeSpecErrorCode,
    message: string,
    details?: Readonly<Record<string, unknown>>,
  ) {
    super(message);
    this.name = 'Lean4NormativeSpecError';
    this.code = code;
    this.details = details;
  }
}

export type Lean4TheoremFamilyId =
  | 'conama_cetesb_tier_monotone'
  | 'ecbt_score_double_materiality_exact'
  | 'eis_non_compensatory_veto'
  | 'shadow_blocks_full_compliance_claim';

export type Lean4ProofStatus =
  | 'KERNEL_VERIFIED'
  | 'SPEC_EMITTED_UNCHECKED'
  | 'SOUNDNESS_REJECTED';

export interface ExactRationalInput {
  readonly num: bigint | number;
  readonly den: bigint | number;
}

export interface ExactRational {
  readonly num: bigint;
  readonly den: bigint;
}

export type ConamaCetesbTier =
  | 'CLEAN'
  | 'PREVENTION'
  | 'INVESTIGATION'
  | 'INTERVENTION';

export const CONAMA_CETESB_TIER_RANK: Readonly<Record<ConamaCetesbTier, 0 | 1 | 2 | 3>> = {
  CLEAN: 0,
  PREVENTION: 1,
  INVESTIGATION: 2,
  INTERVENTION: 3,
} as const;

export interface ConamaCetesbThresholds {
  readonly vp: ExactRationalInput;
  readonly vi: ExactRationalInput;
  readonly cma: ExactRationalInput;
}

export interface NormalizedConamaThresholds {
  readonly vp: ExactRational;
  readonly vi: ExactRational;
  readonly cma: ExactRational;
}

export type BilateralNormativeTier =
  | 'BELOW_LOWER_LIMIT'
  | 'LOWER_ALERT'
  | 'COMPLIANT_INTERVAL'
  | 'UPPER_ALERT'
  | 'ABOVE_UPPER_LIMIT';

export interface BilateralNormativeBoundsInput {
  readonly lowerBound?: ExactRationalInput | number | null;
  readonly upperBound?: ExactRationalInput | number | null;
  readonly alertLowerBound?: ExactRationalInput | number | null;
  readonly alertUpperBound?: ExactRationalInput | number | null;
}

export interface BilateralNormativeClassificationResult {
  readonly value: ExactRational;
  readonly lowerBound: ExactRational | null;
  readonly upperBound: ExactRational | null;
  readonly alertLowerBound: ExactRational | null;
  readonly alertUpperBound: ExactRational | null;
  readonly tier: BilateralNormativeTier;
  readonly status: 'compliant' | 'alert_vp' | 'exceeded_vi';
  readonly withinInterval: boolean;
}

export interface ConamaTierClassificationResult {
  readonly tier: ConamaCetesbTier;
  readonly rank: 0 | 1 | 2 | 3;
  readonly concentration: ExactRational;
  readonly vp: ExactRational;
  readonly vi: ExactRational;
  readonly cma: ExactRational;
}

export interface ConamaMonotonicityCaseInput {
  readonly caseId: string;
  readonly substanceKey?: string;
  readonly thresholds: ConamaCetesbThresholds;
  readonly concentrationLow: ExactRationalInput;
  readonly concentrationHigh: ExactRationalInput;
}

export interface ConamaMonotonicityMirrorResult {
  readonly caseId: string;
  readonly substanceKey: string;
  readonly valid: boolean;
  readonly errorCode: Lean4NormativeSpecErrorCode | null;
  readonly reason: string;
  readonly tierLow: ConamaCetesbTier | null;
  readonly tierHigh: ConamaCetesbTier | null;
  readonly rankLow: number | null;
  readonly rankHigh: number | null;
  readonly monotoneHolds: boolean;
}

export interface EcbtPartitionCentsInput {
  readonly partitionId: string;
  readonly assetsCents: bigint;
  readonly liabilitiesCents: bigint;
  readonly finesCents: bigint;
  readonly shadowContingencyCents: bigint;
}

export interface EcbtDoubleMaterialityCaseInput {
  readonly caseId: string;
  readonly partitions: readonly EcbtPartitionCentsInput[];
}

export interface EcbtDoubleMaterialityMirrorResult {
  readonly caseId: string;
  readonly partitionCount: number;
  readonly sumOfPartitionNetsCents: bigint;
  readonly aggregatedNetCents: bigint;
  readonly totalAssetsCents: bigint;
  readonly totalLiabilitiesCents: bigint;
  readonly totalFinesCents: bigint;
  readonly totalShadowContingencyCents: bigint;
  readonly baseNetWithoutFinesOrShadowCents: bigint;
  readonly additivityExactHolds: boolean;
  readonly nonNegativeDeductionsAllValid: boolean;
  readonly monotoneUnderNonNegativeDeductionsHolds: boolean;
  readonly negativeSignPreservedHolds: boolean;
  readonly valid: boolean;
}

export interface EisNonCompensatoryVetoCaseInput {
  readonly caseId: string;
  readonly tAxis: number;
  readonly aAxis: number;
  readonly rawGeometricScaled: number;
  readonly otherAxes?: readonly number[];
}

export interface EisNonCompensatoryVetoMirrorResult {
  readonly caseId: string;
  readonly tAxis: number;
  readonly aAxis: number;
  readonly rawGeometricScaled: number;
  readonly vetoTriggered: boolean;
  readonly effectiveScore: number;
  readonly theoremHolds: boolean;
  readonly valid: boolean;
}

export interface ShadowComplianceCaseInput {
  readonly caseId: string;
  readonly partitionId: string;
  readonly shadowTiles: number;
}

export interface ShadowComplianceMirrorEvaluation {
  readonly shadowTiles: number;
  readonly canClaimFullCompliance: boolean;
  readonly disclosureRequired: boolean;
  readonly fullComplianceBlocked: boolean;
}

export interface ShadowComplianceMirrorResult {
  readonly caseId: string;
  readonly partitionId: string;
  readonly shadowTiles: number;
  readonly canClaimFullCompliance: boolean;
  readonly disclosureRequired: boolean;
  readonly fullComplianceBlocked: boolean;
  readonly claimStandard: typeof ISO14021_CLAIM_STANDARD;
  readonly theoremHolds: boolean;
  readonly valid: boolean;
}

export type Lean4IntegrityFindingCode =
  | 'KERNEL_SOUNDNESS_VIOLATION'
  | 'EMPTY_LEAN_SOURCE'
  | 'UNCLOSED_BLOCK_COMMENT'
  | 'MISSING_NAMESPACE'
  | 'MISSING_NAMESPACE_END'
  | 'UNMATCHED_NAMESPACE_END'
  | 'MISSING_DEFINITION'
  | 'MISSING_THEOREM';

export type ForbiddenSoundnessToken =
  | 'sorry'
  | 'sorryAx'
  | 'admit'
  | 'axiom'
  | 'unsafe'
  | 'implemented_by'
  | 'native_decide'
  | 'macro'
  | 'elab'
  | 'syntax'
  | 'extern'
  | 'partial'
  | 'import'
  | 'set_option'
  | 'include_str'
  | 'Lean.';

export interface Lean4IntegrityFinding {
  readonly code: Lean4IntegrityFindingCode;
  readonly severity: 'error';
  readonly token?: ForbiddenSoundnessToken;
  readonly line: number;
  readonly message: string;
}

export interface Lean4SourceIntegrityReport {
  readonly ok: boolean;
  readonly soundnessOk: boolean;
  readonly structureOk: boolean;
  readonly namespaces: readonly string[];
  readonly definitions: readonly string[];
  readonly theorems: readonly string[];
  readonly forbiddenTokensDetected: readonly ForbiddenSoundnessToken[];
  readonly findings: readonly Lean4IntegrityFinding[];
}

export interface Lean4CheckExecutionResult {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
  readonly elapsedMs: number;
}

export interface Lean4CheckerPort {
  readonly toolchainVersion: string;
  checkModule(leanSource: string): Promise<Lean4CheckExecutionResult>;
}

export interface Lean4CheckerExecutionSummary {
  readonly toolchainVersion: string;
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
  readonly elapsedMs: number;
}

export interface Lean4ModuleEmitOptions {
  readonly namespaceName?: string;
  readonly projectId?: string;
  readonly partitionId?: string;
}

export interface Lean4TheoremInventoryItem {
  readonly theoremId: string;
  readonly family: Lean4TheoremFamilyId;
  readonly normativeBasis: string;
  readonly status: Lean4ProofStatus;
  readonly presentInSource: boolean;
  readonly mirrorCaseCount: number;
  readonly mirrorPassed: boolean;
}

export interface Lean4MirrorVerificationReport {
  readonly allPassed: boolean;
  readonly totalCases: number;
  readonly passedCount: number;
  readonly failedCount: number;
  readonly conamaResults: readonly ConamaMonotonicityMirrorResult[];
  readonly ecbtResults: readonly EcbtDoubleMaterialityMirrorResult[];
  readonly eisResults: readonly EisNonCompensatoryVetoMirrorResult[];
  readonly shadowResults: readonly ShadowComplianceMirrorResult[];
}

export interface Lean4BundleRequest {
  readonly projectId: string;
  readonly partitionId: string;
  readonly namespaceName?: string;
  readonly toolchainVersion?: string;
  readonly conamaCases?: readonly ConamaMonotonicityCaseInput[];
  readonly ecbtCases?: readonly EcbtDoubleMaterialityCaseInput[];
  readonly eisCases?: readonly EisNonCompensatoryVetoCaseInput[];
  readonly shadowCases?: readonly ShadowComplianceCaseInput[];
  readonly leanSourceOverride?: string;
}

export interface Lean4ProofBundle {
  readonly schemaVersion: typeof LEAN4_SPEC_SCHEMA_VERSION;
  readonly auditorId: typeof LEAN4_AUDITOR_ID;
  readonly claimStandard: typeof ISO14021_CLAIM_STANDARD;
  readonly projectId: string;
  readonly partitionId: string;
  readonly moduleNamespace: string;
  readonly toolchainVersion: string;
  readonly overallStatus: Lean4ProofStatus;
  readonly soundnessBlocked: boolean;
  readonly errorCode: Lean4NormativeSpecErrorCode | null;
  readonly verifiedByLeanKernel: boolean;
  readonly leanSource: string;
  readonly leanSourceSha256: string;
  readonly bundleSha256: string;
  readonly integrityAudit: Lean4SourceIntegrityReport;
  readonly checkerExecution: Lean4CheckerExecutionSummary | null;
  readonly mirrorVerification: Lean4MirrorVerificationReport;
  readonly theoremInventory: readonly Lean4TheoremInventoryItem[];
}

interface CanonicalTheoremCatalogEntry {
  readonly theoremId: string;
  readonly family: Lean4TheoremFamilyId;
  readonly normativeBasis: string;
}

const CANONICAL_THEOREM_CATALOG: readonly CanonicalTheoremCatalogEntry[] = [
  {
    theoremId: 'ExactRat.le_trans',
    family: 'conama_cetesb_tier_monotone',
    normativeBasis: 'CONAMA 420/2009 + CETESB DD 125/2021 (Exact Rational Order)',
  },
  {
    theoremId: 'conama_cetesb_tier_monotone',
    family: 'conama_cetesb_tier_monotone',
    normativeBasis: 'CONAMA 420/2009 + CETESB DD 125/2021 (4-Tier Monotonicity)',
  },
  {
    theoremId: 'conama_cetesb_tier_interval_sound',
    family: 'conama_cetesb_tier_monotone',
    normativeBasis: 'CONAMA 420/2009 + CETESB DD 125/2021 (4-Tier Exact Interval Characterization)',
  },
  {
    theoremId: 'ecbt_score_double_materiality_exact',
    family: 'ecbt_score_double_materiality_exact',
    normativeBasis: 'ECBT Score Double Materiality Exact Integer-Cent Additivity',
  },
  {
    theoremId: 'ecbt_sumPartitions_append',
    family: 'ecbt_score_double_materiality_exact',
    normativeBasis: 'ECBT Score Partition Rollup Concatenation Additivity',
  },
  {
    theoremId: 'ecbt_nonneg_fines_and_shadow_monotone',
    family: 'ecbt_score_double_materiality_exact',
    normativeBasis: 'ECBT Score Non-Negative Fines & Shadow Contingency Reduction',
  },
  {
    theoremId: 'ecbt_negative_net_preserved_under_fines',
    family: 'ecbt_score_double_materiality_exact',
    normativeBasis: 'ECBT Score Negative Sign Preservation Under Deductions',
  },
  {
    theoremId: 'eis_veto_forces_zero',
    family: 'eis_non_compensatory_veto',
    normativeBasis: 'EIS 3CTA+T Non-Compensatory Governance Veto (T <= 2 or A <= 2)',
  },
  {
    theoremId: 'eis_non_compensatory_veto',
    family: 'eis_non_compensatory_veto',
    normativeBasis: 'EIS 3CTA+T Non-Compensatory Axis Invariance',
  },
  {
    theoremId: 'eis_pass_without_veto',
    family: 'eis_non_compensatory_veto',
    normativeBasis: 'EIS 3CTA+T Pass-Through Score Preservation (T > 2 and A > 2)',
  },
  {
    theoremId: 'shadow_blocks_full_compliance_claim',
    family: 'shadow_blocks_full_compliance_claim',
    normativeBasis: 'ISO 14021 First-Party Self-Declaration & Logical Shadow Gate',
  },
  {
    theoremId: 'zero_shadow_permits_full_compliance_claim',
    family: 'shadow_blocks_full_compliance_claim',
    normativeBasis: 'ISO 14021 First-Party Self-Declaration Zero-Shadow Boundary',
  },
] as const;

interface ForbiddenTokenRule {
  readonly token: ForbiddenSoundnessToken;
  readonly pattern: RegExp;
  readonly reason: string;
}

const FORBIDDEN_SOUNDNESS_RULES: readonly ForbiddenTokenRule[] = [
  {
    token: 'sorry',
    pattern: /\bsorry\b/,
    reason: 'Incomplete proof placeholder bypasses kernel proof checking.',
  },
  {
    token: 'sorryAx',
    pattern: /\bsorryAx\b/,
    reason: 'Direct reference to unchecked sorry kernel term is prohibited.',
  },
  {
    token: 'admit',
    pattern: /\badmit\b/,
    reason: 'Unproven goal admission breaks logical soundness of proof obligations.',
  },
  {
    token: 'axiom',
    pattern: /\baxiom\b/,
    reason: 'Clandestine postulated declarations invalidate formal verification guarantees.',
  },
  {
    token: 'unsafe',
    pattern: /\bunsafe\b/,
    reason: 'Unsafe definitions circumvent Lean 4 kernel termination and type soundness.',
  },
  {
    token: 'implemented_by',
    pattern: /\bimplemented_by\b/,
    reason: 'Runtime replacement attribute diverges execution semantics from verified logic.',
  },
  {
    token: 'native_decide',
    pattern: /\bnative_decide\b/,
    reason: 'Compiled native decision trusts compiler codegen outside the Lean 4 kernel.',
  },
  {
    token: 'macro',
    pattern: /\bmacro(?:_rules)?\b/,
    reason: 'Custom macro expansion can synthesize unchecked metaprograms in the sandbox.',
  },
  {
    token: 'elab',
    pattern: /\belab(?:_rules)?\b/,
    reason: 'Custom elaborators bypass pure kernel-only proof verification.',
  },
  {
    token: 'syntax',
    pattern: /\b(?:declare_)?syntax(?:_cat)?\b/,
    reason: 'Arbitrary syntax extensions are prohibited in pure Lean 4 core specifications.',
  },
  {
    token: 'extern',
    pattern: /\bextern\b/,
    reason: 'External FFI bindings break self-contained kernel verification.',
  },
  {
    token: 'partial',
    pattern: /\bpartial\b/,
    reason: 'Partial definitions bypass structural termination checking in Lean 4.',
  },
  {
    token: 'import',
    pattern: /\bimport\b/,
    reason: 'External imports are prohibited; specifications must compile strictly with Lean 4 Init.',
  },
  {
    token: 'set_option',
    pattern: /\bset_option\b/,
    reason: 'Arbitrary compiler/kernel option overrides are prohibited in formal proofs.',
  },
  {
    token: 'include_str',
    pattern: /\binclude_str\b/,
    reason: 'Compile-time filesystem reads via include_str are prohibited.',
  },
  {
    token: 'Lean.',
    pattern: /\bLean\./,
    reason: 'Direct Lean metaprogramming namespace access is prohibited.',
  },
] as const;

const LEAN4_NAMESPACE_REGEX = /^[A-Z][A-Za-z0-9_]*(?:\.[A-Z][A-Za-z0-9_]*)*$/;

function sanitizeCommentField(raw: string): string {
  let clean = raw.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ');
  let prev = '';
  while (clean !== prev) {
    prev = clean;
    clean = clean.replace(/\/-/g, ' ').replace(/-\//g, ' ').replace(/--/g, ' ');
  }
  return clean.trim();
}

function absBigInt(value: bigint): bigint {
  return value < 0n ? -value : value;
}

function gcdBigInt(a: bigint, b: bigint): bigint {
  let x = absBigInt(a);
  let y = absBigInt(b);
  while (y !== 0n) {
    const rem = x % y;
    x = y;
    y = rem;
  }
  return x === 0n ? 1n : x;
}

function toExactBigInt(value: bigint | number, fieldName: string): bigint {
  if (typeof value === 'bigint') {
    return value;
  }
  if (!Number.isSafeInteger(value)) {
    throw new Lean4NormativeSpecError(
      'INVALID_INTEGER_INPUT',
      `Field "${fieldName}" must be a safe integer or bigint; received ${String(value)}.`,
      { fieldName, received: value },
    );
  }
  return BigInt(value);
}

export function normalizeExactRational(
  input: ExactRationalInput,
  fieldName = 'rational',
): ExactRational {
  const rawNum = toExactBigInt(input.num, `${fieldName}.num`);
  const rawDen = toExactBigInt(input.den, `${fieldName}.den`);
  if (rawDen <= 0n) {
    throw new Lean4NormativeSpecError(
      'INVALID_RATIONAL_DENOMINATOR',
      `Exact rational "${fieldName}" requires a strictly positive denominator; received ${rawDen.toString(10)}.`,
      { fieldName, denominator: rawDen.toString(10) },
    );
  }
  if (rawNum === 0n) {
    return { num: 0n, den: 1n };
  }
  const divisor = gcdBigInt(rawNum, rawDen);
  return {
    num: rawNum / divisor,
    den: rawDen / divisor,
  };
}

export function compareExactRationals(a: ExactRational, b: ExactRational): -1 | 0 | 1 {
  const lhs = a.num * b.den;
  const rhs = b.num * a.den;
  if (lhs < rhs) {
    return -1;
  }
  if (lhs > rhs) {
    return 1;
  }
  return 0;
}

function exactRationalLe(a: ExactRational, b: ExactRational): boolean {
  return a.num * b.den <= b.num * a.den;
}

function coerceExactRationalInput(
  raw: ExactRationalInput | number,
  fieldName: string,
): ExactRational {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) {
      throw new Lean4NormativeSpecError(
        'INVALID_INTEGER_INPUT',
        `Field "${fieldName}" must be a finite number or ExactRationalInput; received ${String(raw)}.`,
        { fieldName, received: raw },
      );
    }
    if (Number.isSafeInteger(raw)) {
      return normalizeExactRational({ num: BigInt(raw), den: 1n }, fieldName);
    }
    const scale = 1_000_000;
    const scaledNum = Math.round(raw * scale);
    if (!Number.isSafeInteger(scaledNum)) {
      throw new Lean4NormativeSpecError(
        'INVALID_INTEGER_INPUT',
        `Field "${fieldName}" scaled rational numerator exceeds MAX_SAFE_INTEGER.`,
        { fieldName, received: raw },
      );
    }
    return normalizeExactRational({ num: BigInt(scaledNum), den: BigInt(scale) }, fieldName);
  }
  return normalizeExactRational(raw, fieldName);
}

function isBilateralBoundsObject(
  arg: unknown,
): arg is BilateralNormativeBoundsInput {
  if (arg === null || typeof arg !== 'object') return false;
  return (
    'lowerBound' in arg ||
    'upperBound' in arg ||
    'alertLowerBound' in arg ||
    'alertUpperBound' in arg
  );
}

export function classifyBilateralNormativeRational(
  valueInput: ExactRationalInput | number,
  lowerOrBounds?: ExactRationalInput | number | null | BilateralNormativeBoundsInput,
  upperBoundInput?: ExactRationalInput | number | null,
  alertLowerInput?: ExactRationalInput | number | null,
  alertUpperInput?: ExactRationalInput | number | null,
): BilateralNormativeClassificationResult {
  const value = coerceExactRationalInput(valueInput, 'value');

  let rawLower: ExactRationalInput | number | null | undefined;
  let rawUpper: ExactRationalInput | number | null | undefined;
  let rawAlertLower: ExactRationalInput | number | null | undefined;
  let rawAlertUpper: ExactRationalInput | number | null | undefined;

  if (isBilateralBoundsObject(lowerOrBounds)) {
    rawLower = lowerOrBounds.lowerBound;
    rawUpper = lowerOrBounds.upperBound;
    rawAlertLower = lowerOrBounds.alertLowerBound;
    rawAlertUpper = lowerOrBounds.alertUpperBound;
  } else {
    rawLower = lowerOrBounds;
    rawUpper = upperBoundInput;
    rawAlertLower = alertLowerInput;
    rawAlertUpper = alertUpperInput;
  }

  const lowerBound =
    rawLower !== null && rawLower !== undefined
      ? coerceExactRationalInput(rawLower, 'lowerBound')
      : null;
  const upperBound =
    rawUpper !== null && rawUpper !== undefined
      ? coerceExactRationalInput(rawUpper, 'upperBound')
      : null;
  const alertLowerBound =
    rawAlertLower !== null && rawAlertLower !== undefined
      ? coerceExactRationalInput(rawAlertLower, 'alertLowerBound')
      : null;
  const alertUpperBound =
    rawAlertUpper !== null && rawAlertUpper !== undefined
      ? coerceExactRationalInput(rawAlertUpper, 'alertUpperBound')
      : null;

  if (lowerBound !== null && upperBound !== null && !exactRationalLe(lowerBound, upperBound)) {
    throw new Lean4NormativeSpecError(
      'INVALID_THRESHOLD_ORDER',
      'Bilateral interval requires lowerBound <= upperBound.',
      {
        lowerBound: `${lowerBound.num.toString(10)}/${lowerBound.den.toString(10)}`,
        upperBound: `${upperBound.num.toString(10)}/${upperBound.den.toString(10)}`,
      },
    );
  }

  if (
    lowerBound !== null &&
    alertLowerBound !== null &&
    !exactRationalLe(lowerBound, alertLowerBound)
  ) {
    throw new Lean4NormativeSpecError(
      'INVALID_THRESHOLD_ORDER',
      'Bilateral interval requires lowerBound <= alertLowerBound.',
    );
  }
  if (
    upperBound !== null &&
    alertUpperBound !== null &&
    !exactRationalLe(alertUpperBound, upperBound)
  ) {
    throw new Lean4NormativeSpecError(
      'INVALID_THRESHOLD_ORDER',
      'Bilateral interval requires alertUpperBound <= upperBound.',
    );
  }
  if (
    alertLowerBound !== null &&
    alertUpperBound !== null &&
    !exactRationalLe(alertLowerBound, alertUpperBound)
  ) {
    throw new Lean4NormativeSpecError(
      'INVALID_THRESHOLD_ORDER',
      'Bilateral interval requires alertLowerBound <= alertUpperBound.',
    );
  }

  if (lowerBound !== null && compareExactRationals(value, lowerBound) < 0) {
    return Object.freeze({
      value,
      lowerBound,
      upperBound,
      alertLowerBound,
      alertUpperBound,
      tier: 'BELOW_LOWER_LIMIT',
      status: 'exceeded_vi',
      withinInterval: false,
    });
  }

  if (upperBound !== null && compareExactRationals(value, upperBound) > 0) {
    return Object.freeze({
      value,
      lowerBound,
      upperBound,
      alertLowerBound,
      alertUpperBound,
      tier: 'ABOVE_UPPER_LIMIT',
      status: 'exceeded_vi',
      withinInterval: false,
    });
  }

  if (alertLowerBound !== null && compareExactRationals(value, alertLowerBound) < 0) {
    return Object.freeze({
      value,
      lowerBound,
      upperBound,
      alertLowerBound,
      alertUpperBound,
      tier: 'LOWER_ALERT',
      status: 'alert_vp',
      withinInterval: true,
    });
  }

  if (alertUpperBound !== null && compareExactRationals(value, alertUpperBound) > 0) {
    return Object.freeze({
      value,
      lowerBound,
      upperBound,
      alertLowerBound,
      alertUpperBound,
      tier: 'UPPER_ALERT',
      status: 'alert_vp',
      withinInterval: true,
    });
  }

  return Object.freeze({
    value,
    lowerBound,
    upperBound,
    alertLowerBound,
    alertUpperBound,
    tier: 'COMPLIANT_INTERVAL',
    status: 'compliant',
    withinInterval: true,
  });
}

export function validateConamaThresholds(
  thresholds: ConamaCetesbThresholds,
): NormalizedConamaThresholds {
  const vp = normalizeExactRational(thresholds.vp, 'thresholds.vp');
  const vi = normalizeExactRational(thresholds.vi, 'thresholds.vi');
  const cma = normalizeExactRational(thresholds.cma, 'thresholds.cma');

  if (vp.num < 0n) {
    throw new Lean4NormativeSpecError(
      'INVALID_THRESHOLD_ORDER',
      'CONAMA 420 / CETESB DD 125 requires 0 <= vp <= vi <= cma, but vp is negative.',
      { vp: `${vp.num.toString(10)}/${vp.den.toString(10)}` },
    );
  }
  if (!exactRationalLe(vp, vi)) {
    throw new Lean4NormativeSpecError(
      'INVALID_THRESHOLD_ORDER',
      'CONAMA 420 / CETESB DD 125 requires 0 <= vp <= vi <= cma, but vp > vi.',
      {
        vp: `${vp.num.toString(10)}/${vp.den.toString(10)}`,
        vi: `${vi.num.toString(10)}/${vi.den.toString(10)}`,
      },
    );
  }
  if (!exactRationalLe(vi, cma)) {
    throw new Lean4NormativeSpecError(
      'INVALID_THRESHOLD_ORDER',
      'CONAMA 420 / CETESB DD 125 requires 0 <= vp <= vi <= cma, but vi > cma.',
      {
        vi: `${vi.num.toString(10)}/${vi.den.toString(10)}`,
        cma: `${cma.num.toString(10)}/${cma.den.toString(10)}`,
      },
    );
  }

  return { vp, vi, cma };
}

export function classifyConamaCetesbTier(
  concentrationInput: ExactRationalInput,
  thresholdsInput: ConamaCetesbThresholds,
): ConamaTierClassificationResult {
  const { vp, vi, cma } = validateConamaThresholds(thresholdsInput);
  const concentration = normalizeExactRational(concentrationInput, 'concentration');
  if (concentration.num < 0n) {
    throw new Lean4NormativeSpecError(
      'INVALID_NEGATIVE_CONCENTRATION',
      'Analytical concentration cannot be negative.',
      { concentration: `${concentration.num.toString(10)}/${concentration.den.toString(10)}` },
    );
  }

  let tier: ConamaCetesbTier;
  if (exactRationalLe(concentration, vp)) {
    tier = 'CLEAN';
  } else if (exactRationalLe(concentration, vi)) {
    tier = 'PREVENTION';
  } else if (exactRationalLe(concentration, cma)) {
    tier = 'INVESTIGATION';
  } else {
    tier = 'INTERVENTION';
  }

  return {
    tier,
    rank: CONAMA_CETESB_TIER_RANK[tier],
    concentration,
    vp,
    vi,
    cma,
  };
}

export function verifyConamaTierMonotonicity(
  input: ConamaMonotonicityCaseInput,
): ConamaMonotonicityMirrorResult {
  const substanceKey = input.substanceKey ?? 'unspecified_substance';
  try {
    const low = classifyConamaCetesbTier(input.concentrationLow, input.thresholds);
    const high = classifyConamaCetesbTier(input.concentrationHigh, input.thresholds);

    if (!exactRationalLe(low.concentration, high.concentration)) {
      return {
        caseId: input.caseId,
        substanceKey,
        valid: false,
        errorCode: 'INVALID_THRESHOLD_ORDER',
        reason: 'Monotonicity precondition requires concentrationLow <= concentrationHigh.',
        tierLow: low.tier,
        tierHigh: high.tier,
        rankLow: low.rank,
        rankHigh: high.rank,
        monotoneHolds: false,
      };
    }

    const monotoneHolds = low.rank <= high.rank;
    return {
      caseId: input.caseId,
      substanceKey,
      valid: monotoneHolds,
      errorCode: monotoneHolds ? null : 'INVALID_THRESHOLD_ORDER',
      reason: monotoneHolds
        ? `Monotonicity verified: ${low.tier} (${low.rank}) <= ${high.tier} (${high.rank}).`
        : `Monotonicity failed: ${low.tier} (${low.rank}) > ${high.tier} (${high.rank}).`,
      tierLow: low.tier,
      tierHigh: high.tier,
      rankLow: low.rank,
      rankHigh: high.rank,
      monotoneHolds,
    };
  } catch (err: unknown) {
    if (err instanceof Lean4NormativeSpecError) {
      return {
        caseId: input.caseId,
        substanceKey,
        valid: false,
        errorCode: err.code,
        reason: err.message,
        tierLow: null,
        tierHigh: null,
        rankLow: null,
        rankHigh: null,
        monotoneHolds: false,
      };
    }
    throw err;
  }
}

export function computeEcbtNetCents(
  assetsCents: bigint,
  liabilitiesCents: bigint,
  finesCents: bigint,
  shadowContingencyCents: bigint,
): bigint {
  return assetsCents - liabilitiesCents - finesCents - shadowContingencyCents;
}

export function sumEcbtPartitionNetsCents(
  partitions: readonly EcbtPartitionCentsInput[],
): bigint {
  let sum = 0n;
  for (const partition of partitions) {
    sum += computeEcbtNetCents(
      partition.assetsCents,
      partition.liabilitiesCents,
      partition.finesCents,
      partition.shadowContingencyCents,
    );
  }
  return sum;
}

export function verifyEcbtDoubleMateriality(
  input: EcbtDoubleMaterialityCaseInput,
): EcbtDoubleMaterialityMirrorResult {
  let totalAssetsCents = 0n;
  let totalLiabilitiesCents = 0n;
  let totalFinesCents = 0n;
  let totalShadowContingencyCents = 0n;
  let nonNegativeDeductionsAllValid = true;

  for (const partition of input.partitions) {
    totalAssetsCents += partition.assetsCents;
    totalLiabilitiesCents += partition.liabilitiesCents;
    totalFinesCents += partition.finesCents;
    totalShadowContingencyCents += partition.shadowContingencyCents;
    if (partition.finesCents < 0n || partition.shadowContingencyCents < 0n) {
      nonNegativeDeductionsAllValid = false;
    }
  }

  const sumOfPartitionNetsCents = sumEcbtPartitionNetsCents(input.partitions);
  const aggregatedNetCents = computeEcbtNetCents(
    totalAssetsCents,
    totalLiabilitiesCents,
    totalFinesCents,
    totalShadowContingencyCents,
  );
  const baseNetWithoutFinesOrShadowCents = computeEcbtNetCents(
    totalAssetsCents,
    totalLiabilitiesCents,
    0n,
    0n,
  );

  const additivityExactHolds = sumOfPartitionNetsCents === aggregatedNetCents;
  const monotoneUnderNonNegativeDeductionsHolds =
    nonNegativeDeductionsAllValid && aggregatedNetCents <= baseNetWithoutFinesOrShadowCents;
  const negativeSignPreservedHolds =
    nonNegativeDeductionsAllValid &&
    (baseNetWithoutFinesOrShadowCents > 0n || aggregatedNetCents <= 0n);

  const valid =
    additivityExactHolds &&
    nonNegativeDeductionsAllValid &&
    monotoneUnderNonNegativeDeductionsHolds &&
    negativeSignPreservedHolds;

  return {
    caseId: input.caseId,
    partitionCount: input.partitions.length,
    sumOfPartitionNetsCents,
    aggregatedNetCents,
    totalAssetsCents,
    totalLiabilitiesCents,
    totalFinesCents,
    totalShadowContingencyCents,
    baseNetWithoutFinesOrShadowCents,
    additivityExactHolds,
    nonNegativeDeductionsAllValid,
    monotoneUnderNonNegativeDeductionsHolds,
    negativeSignPreservedHolds,
    valid,
  };
}

function assertNonNegativeSafeInteger(
  value: number,
  fieldName: string,
  errorCode: Lean4NormativeSpecErrorCode,
): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Lean4NormativeSpecError(
      errorCode,
      `Field "${fieldName}" must be a non-negative safe integer; received ${String(value)}.`,
      { fieldName, received: value },
    );
  }
  return value;
}

export function computeEisEffectiveScore(
  tAxis: number,
  aAxis: number,
  rawGeometricScaled: number,
): number {
  assertNonNegativeSafeInteger(tAxis, 'tAxis', 'INVALID_EIS_AXIS_RANGE');
  assertNonNegativeSafeInteger(aAxis, 'aAxis', 'INVALID_EIS_AXIS_RANGE');
  assertNonNegativeSafeInteger(rawGeometricScaled, 'rawGeometricScaled', 'INVALID_EIS_AXIS_RANGE');

  if (tAxis <= 2 || aAxis <= 2) {
    return 0;
  }
  return rawGeometricScaled;
}

export function verifyEisNonCompensatoryVeto(
  input: EisNonCompensatoryVetoCaseInput,
): EisNonCompensatoryVetoMirrorResult {
  assertNonNegativeSafeInteger(input.tAxis, 'tAxis', 'INVALID_EIS_AXIS_RANGE');
  assertNonNegativeSafeInteger(input.aAxis, 'aAxis', 'INVALID_EIS_AXIS_RANGE');
  assertNonNegativeSafeInteger(
    input.rawGeometricScaled,
    'rawGeometricScaled',
    'INVALID_EIS_AXIS_RANGE',
  );
  if (input.otherAxes !== undefined) {
    for (let i = 0; i < input.otherAxes.length; i += 1) {
      const axisValue = input.otherAxes[i];
      if (axisValue === undefined || !Number.isFinite(axisValue) || axisValue < 0) {
        throw new Lean4NormativeSpecError(
          'INVALID_EIS_AXIS_RANGE',
          `Supporting EIS axis at index ${i} must be a finite non-negative number.`,
          { index: i, received: axisValue },
        );
      }
    }
  }

  const vetoTriggered = input.tAxis <= 2 || input.aAxis <= 2;
  const effectiveScore = computeEisEffectiveScore(
    input.tAxis,
    input.aAxis,
    input.rawGeometricScaled,
  );
  const boostedCheckScore = computeEisEffectiveScore(
    input.tAxis,
    input.aAxis,
    Math.max(input.rawGeometricScaled, 10_000),
  );
  const theoremHolds = vetoTriggered
    ? effectiveScore === 0 && boostedCheckScore === 0
    : effectiveScore === input.rawGeometricScaled;

  return {
    caseId: input.caseId,
    tAxis: input.tAxis,
    aAxis: input.aAxis,
    rawGeometricScaled: input.rawGeometricScaled,
    vetoTriggered,
    effectiveScore,
    theoremHolds,
    valid: theoremHolds,
  };
}

export function evaluateShadowComplianceMirror(
  shadowTiles: number,
): ShadowComplianceMirrorEvaluation {
  assertNonNegativeSafeInteger(shadowTiles, 'shadowTiles', 'INVALID_SHADOW_TILE_COUNT');
  const canClaimFullCompliance = shadowTiles === 0;
  const disclosureRequired = shadowTiles > 0;
  const fullComplianceBlocked = !canClaimFullCompliance;

  return {
    shadowTiles,
    canClaimFullCompliance,
    disclosureRequired,
    fullComplianceBlocked,
  };
}

export function verifyShadowBlocksFullCompliance(
  input: ShadowComplianceCaseInput,
): ShadowComplianceMirrorResult {
  const evaluation = evaluateShadowComplianceMirror(input.shadowTiles);
  const theoremHolds =
    input.shadowTiles > 0
      ? !evaluation.canClaimFullCompliance &&
        evaluation.disclosureRequired &&
        evaluation.fullComplianceBlocked
      : evaluation.canClaimFullCompliance &&
        !evaluation.disclosureRequired &&
        !evaluation.fullComplianceBlocked;

  return {
    caseId: input.caseId,
    partitionId: input.partitionId,
    shadowTiles: evaluation.shadowTiles,
    canClaimFullCompliance: evaluation.canClaimFullCompliance,
    disclosureRequired: evaluation.disclosureRequired,
    fullComplianceBlocked: evaluation.fullComplianceBlocked,
    claimStandard: ISO14021_CLAIM_STANDARD,
    theoremHolds,
    valid: theoremHolds,
  };
}

export function emitLean4NormativeModule(options: Lean4ModuleEmitOptions = {}): string {
  const namespaceName = options.namespaceName ?? LEAN4_DEFAULT_NAMESPACE;
  if (!LEAN4_NAMESPACE_REGEX.test(namespaceName)) {
    throw new Lean4NormativeSpecError(
      'INVALID_NAMESPACE_IDENTIFIER',
      `Invalid Lean 4 namespace identifier: "${namespaceName}".`,
      { namespaceName },
    );
  }

  const projectMeta =
    options.projectId !== undefined ? sanitizeCommentField(options.projectId) : 'ecbyts-zero-core';
  const partitionMeta =
    options.partitionId !== undefined ? sanitizeCommentField(options.partitionId) : 'default';

  const lines: readonly string[] = [
    '/-',
    `  AGPL-3.0-only -- Executable Normative Specification & Constructive Proofs (${LEAN4_AUDITOR_ID})`,
    `  Toolchain: ${LEAN4_DEFAULT_TOOLCHAIN} (Pure Lean 4 Core, zero external dependencies, zero sorry)`,
    `  Schema: ${LEAN4_SPEC_SCHEMA_VERSION}`,
    `  Standard: ${ISO14021_CLAIM_STANDARD} (first-party environmental self-declaration)`,
    `  Project: ${projectMeta} | Partition: ${partitionMeta}`,
    '  Scope: CONAMA 420 / CETESB DD 125, ECBT Score Double Materiality, EIS 3CTA+T Veto, Logical Shadow Seal',
    '-/',
    '',
    `namespace ${namespaceName}`,
    '',
    '/-! ## Family 1: CONAMA 420 / CETESB DD 125 Exact Rational Tier Classification -/',
    '',
    '/-- Exact rational number represented as `num / (denPos + 1)` with strictly positive denominator. -/',
    'structure ExactRat where',
    '  num : Int',
    '  denPos : Nat',
    '  deriving Repr, DecidableEq',
    '',
    '/-- Positive integer denominator `den = denPos + 1 >= 1`. -/',
    'def ExactRat.den (q : ExactRat) : Int :=',
    '  Int.ofNat (q.denPos + 1)',
    '',
    '/-- Exact zero rational `0 / 1`. -/',
    'def ExactRat.zero : ExactRat :=',
    '  { num := 0, denPos := 0 }',
    '',
    '/-- Exact non-strict order `a <= b` iff `a.num * b.den <= b.num * a.den`. -/',
    'def ExactRat.le (a b : ExactRat) : Prop :=',
    '  a.num * b.den <= b.num * a.den',
    '',
    '/-- Exact strict order `a < b` iff `a.num * b.den < b.num * a.den`. -/',
    'def ExactRat.lt (a b : ExactRat) : Prop :=',
    '  a.num * b.den < b.num * a.den',
    '',
    'instance : DecidableRel ExactRat.le :=',
    '  fun a b => inferInstanceAs (Decidable (a.num * b.den <= b.num * a.den))',
    '',
    'instance : DecidableRel ExactRat.lt :=',
    '  fun a b => inferInstanceAs (Decidable (a.num * b.den < b.num * a.den))',
    '',
    'theorem ExactRat.not_le_iff_lt {a b : ExactRat} : (¬ ExactRat.le a b) ↔ ExactRat.lt b a := by',
    '  unfold ExactRat.le ExactRat.lt',
    '  omega',
    '',
    'theorem ExactRat.le_trans {a b c : ExactRat}',
    '    (hab : ExactRat.le a b)',
    '    (hbc : ExactRat.le b c) :',
    '    ExactRat.le a c := by',
    '  unfold ExactRat.le at hab hbc ⊢',
    '  have haNonneg : (0 : Int) <= a.den := by',
    '    unfold ExactRat.den',
    '    simp',
    '    omega',
    '  have hbPos : (0 : Int) < b.den := by',
    '    unfold ExactRat.den',
    '    simp',
    '  have hcNonneg : (0 : Int) <= c.den := by',
    '    unfold ExactRat.den',
    '    simp',
    '    omega',
    '  have h1 : a.num * b.den * c.den <= b.num * a.den * c.den :=',
    '    Int.mul_le_mul_of_nonneg_right hab hcNonneg',
    '  have h2 : b.num * c.den * a.den <= c.num * b.den * a.den :=',
    '    Int.mul_le_mul_of_nonneg_right hbc haNonneg',
    '  have hMid : b.num * a.den * c.den = b.num * c.den * a.den := by',
    '    rw [Int.mul_assoc, Int.mul_comm a.den c.den, ← Int.mul_assoc]',
    '  have h2Aligned : b.num * a.den * c.den <= c.num * b.den * a.den := by',
    '    rw [hMid]',
    '    exact h2',
    '  have hLeft : a.num * c.den * b.den = a.num * b.den * c.den := by',
    '    rw [Int.mul_assoc, Int.mul_comm c.den b.den, ← Int.mul_assoc]',
    '  have hRight : c.num * a.den * b.den = c.num * b.den * a.den := by',
    '    rw [Int.mul_assoc, Int.mul_comm a.den b.den, ← Int.mul_assoc]',
    '  have hCombined : a.num * c.den * b.den <= c.num * a.den * b.den := by',
    '    rw [hLeft, hRight]',
    '    exact Int.le_trans h1 h2Aligned',
    '  exact Int.le_of_mul_le_mul_right hCombined hbPos',
    '',
    '/-- Four-level normative classification under CONAMA 420 / CETESB DD 125. -/',
    'inductive ConamaCetesbTier where',
    '  | CLEAN',
    '  | PREVENTION',
    '  | INVESTIGATION',
    '  | INTERVENTION',
    '  deriving Repr, DecidableEq',
    '',
    '/-- Ordinal severity rank of each CONAMA 420 / CETESB DD 125 tier. -/',
    'def tierRank : ConamaCetesbTier -> Nat',
    '  | ConamaCetesbTier.CLEAN => 0',
    '  | ConamaCetesbTier.PREVENTION => 1',
    '  | ConamaCetesbTier.INVESTIGATION => 2',
    '  | ConamaCetesbTier.INTERVENTION => 3',
    '',
    '/-- Executable tier classifier over exact rationals with `0 <= vp <= vi <= cma`. -/',
    'def classifyTier (concentration vp vi cma : ExactRat) : ConamaCetesbTier :=',
    '  if ExactRat.le concentration vp then',
    '    ConamaCetesbTier.CLEAN',
    '  else if ExactRat.le concentration vi then',
    '    ConamaCetesbTier.PREVENTION',
    '  else if ExactRat.le concentration cma then',
    '    ConamaCetesbTier.INVESTIGATION',
    '  else',
    '    ConamaCetesbTier.INTERVENTION',
    '',
    '/-- Monotonicity theorem: higher concentration never lowers normative severity rank. -/',
    'theorem conama_cetesb_tier_monotone',
    '    (vp vi cma c1 c2 : ExactRat)',
    '    (_hZeroVp : ExactRat.le ExactRat.zero vp)',
    '    (_hVpVi : ExactRat.le vp vi)',
    '    (_hViCma : ExactRat.le vi cma)',
    '    (hLe : ExactRat.le c1 c2) :',
    '    tierRank (classifyTier c1 vp vi cma) <= tierRank (classifyTier c2 vp vi cma) := by',
    '  unfold classifyTier',
    '  by_cases h1p : ExactRat.le c1 vp',
    '  · simp only [h1p, ↓reduceIte, tierRank]',
    '    exact Nat.zero_le _',
    '  · have h2p : ¬ ExactRat.le c2 vp := fun h2 => h1p (ExactRat.le_trans hLe h2)',
    '    by_cases h1i : ExactRat.le c1 vi',
    '    · simp only [h1p, h1i, h2p, ↓reduceIte]',
    '      repeat (first | split | (simp only [tierRank]; decide))',
    '    · have h2i : ¬ ExactRat.le c2 vi := fun h2 => h1i (ExactRat.le_trans hLe h2)',
    '      by_cases h1m : ExactRat.le c1 cma',
    '      · simp only [h1p, h1i, h1m, h2p, h2i, ↓reduceIte]',
    '        repeat (first | split | (simp only [tierRank]; decide))',
    '      · have h2m : ¬ ExactRat.le c2 cma := fun h2 => h1m (ExactRat.le_trans hLe h2)',
    '        simp only [h1p, h1i, h1m, h2p, h2i, h2m, ↓reduceIte, tierRank]',
    '        decide',
    '',
    '/-- Exact 4-tier interval characterization genuinely using `hVpVi : vp <= vi` and `hViCma : vi <= cma`. -/',
    'theorem conama_cetesb_tier_interval_sound',
    '    (vp vi cma c : ExactRat)',
    '    (hVpVi : ExactRat.le vp vi)',
    '    (hViCma : ExactRat.le vi cma) :',
    '    (classifyTier c vp vi cma = ConamaCetesbTier.CLEAN ↔ ExactRat.le c vp) ∧',
    '      (classifyTier c vp vi cma = ConamaCetesbTier.PREVENTION ↔ (ExactRat.lt vp c ∧ ExactRat.le c vi)) ∧',
    '      (classifyTier c vp vi cma = ConamaCetesbTier.INVESTIGATION ↔ (ExactRat.lt vi c ∧ ExactRat.le c cma)) ∧',
    '      (classifyTier c vp vi cma = ConamaCetesbTier.INTERVENTION ↔ ExactRat.lt cma c) := by',
    '  unfold classifyTier',
    '  refine ⟨?_, ?_, ?_, ?_⟩',
    '  · by_cases hp : ExactRat.le c vp',
    '    · simp [hp]',
    '    · simp only [hp, ↓reduceIte, iff_false]',
    '      split',
    '      · decide',
    '      · split <;> decide',
    '  · by_cases hp : ExactRat.le c vp',
    '    · have hNotLt : ¬ ExactRat.lt vp c := fun h => (ExactRat.not_le_iff_lt.mpr h) hp',
    '      simp [hp, hNotLt]',
    '    · have hLtVp : ExactRat.lt vp c := ExactRat.not_le_iff_lt.mp hp',
    '      by_cases hi : ExactRat.le c vi',
    '      · simp [hp, hi, hLtVp]',
    '      · simp only [hp, hi, ↓reduceIte, hLtVp, true_and]',
    '        constructor',
    '        · intro hEq; split at hEq <;> cases hEq',
    '        · intro hCont; exact False.elim hCont',
    '  · constructor',
    '    · intro hEq',
    '      by_cases hp : ExactRat.le c vp',
    '      · simp [hp] at hEq',
    '      · by_cases hi : ExactRat.le c vi',
    '        · simp [hp, hi] at hEq',
    '        · by_cases hm : ExactRat.le c cma',
    '          · exact ⟨ExactRat.not_le_iff_lt.mp hi, hm⟩',
    '          · simp [hp, hi, hm] at hEq',
    '    · intro ⟨hViLt, hCmaLe⟩',
    '      have hNotVi : ¬ ExactRat.le c vi := ExactRat.not_le_iff_lt.mpr hViLt',
    '      have hNotVp : ¬ ExactRat.le c vp := fun hVp => hNotVi (ExactRat.le_trans hVp hVpVi)',
    '      simp [hNotVp, hNotVi, hCmaLe]',
    '  · constructor',
    '    · intro hEq',
    '      by_cases hp : ExactRat.le c vp',
    '      · simp [hp] at hEq',
    '      · by_cases hi : ExactRat.le c vi',
    '        · simp [hp, hi] at hEq',
    '        · by_cases hm : ExactRat.le c cma',
    '          · simp [hp, hi, hm] at hEq',
    '          · exact ExactRat.not_le_iff_lt.mp hm',
    '    · intro hCmaLt',
    '      have hNotCma : ¬ ExactRat.le c cma := ExactRat.not_le_iff_lt.mpr hCmaLt',
    '      have hNotVi : ¬ ExactRat.le c vi := fun hVi => hNotCma (ExactRat.le_trans hVi hViCma)',
    '      have hNotVp : ¬ ExactRat.le c vp := fun hVp => hNotVi (ExactRat.le_trans hVp hVpVi)',
    '      simp [hNotVp, hNotVi, hNotCma]',
    '',
    '/-! ## Family 2: ECBT Score Double Materiality Exact Aggregation (Integer Cents) -/',
    '',
    '/-- Exact integer-cent accounting record for one spatial partition. -/',
    'structure EcbtPartitionCents where',
    '  assetsCents : Int',
    '  liabilitiesCents : Int',
    '  finesCents : Int',
    '  shadowContingencyCents : Int',
    '  deriving Repr, DecidableEq',
    '',
    '/-- Exact net ECBT Score in integer cents without floating-point rounding drift. -/',
    'def ecbtNetCents (assetsCents liabilitiesCents finesCents shadowContingencyCents : Int) : Int :=',
    '  assetsCents - liabilitiesCents - finesCents - shadowContingencyCents',
    '',
    '/-- Net ECBT Score for a single partition record. -/',
    'def partitionNetCents (p : EcbtPartitionCents) : Int :=',
    '  ecbtNetCents p.assetsCents p.liabilitiesCents p.finesCents p.shadowContingencyCents',
    '',
    '/-- Sum of net ECBT Scores across a list of partitions. -/',
    'def sumPartitions : List EcbtPartitionCents -> Int',
    '  | [] => 0',
    '  | p :: rest => partitionNetCents p + sumPartitions rest',
    '',
    'def sumAssetsCents : List EcbtPartitionCents -> Int',
    '  | [] => 0',
    '  | p :: rest => p.assetsCents + sumAssetsCents rest',
    '',
    'def sumLiabilitiesCents : List EcbtPartitionCents -> Int',
    '  | [] => 0',
    '  | p :: rest => p.liabilitiesCents + sumLiabilitiesCents rest',
    '',
    'def sumFinesCents : List EcbtPartitionCents -> Int',
    '  | [] => 0',
    '  | p :: rest => p.finesCents + sumFinesCents rest',
    '',
    'def sumShadowContingencyCents : List EcbtPartitionCents -> Int',
    '  | [] => 0',
    '  | p :: rest => p.shadowContingencyCents + sumShadowContingencyCents rest',
    '',
    '/-- Exact partition additivity: summing partition nets equals netting component sums. -/',
    'theorem ecbt_score_double_materiality_exact (ps : List EcbtPartitionCents) :',
    '    sumPartitions ps =',
    '      ecbtNetCents',
    '        (sumAssetsCents ps)',
    '        (sumLiabilitiesCents ps)',
    '        (sumFinesCents ps)',
    '        (sumShadowContingencyCents ps) := by',
    '  induction ps with',
    '  | nil =>',
    '    simp [sumPartitions, sumAssetsCents, sumLiabilitiesCents, sumFinesCents,',
    '      sumShadowContingencyCents, ecbtNetCents]',
    '  | cons p rest ih =>',
    '    simp only [sumPartitions, sumAssetsCents, sumLiabilitiesCents, sumFinesCents,',
    '      sumShadowContingencyCents, partitionNetCents, ecbtNetCents] at ih ⊢',
    '    omega',
    '',
    '/-- Partition concatenation additivity for multi-site portfolio rollups. -/',
    'theorem ecbt_sumPartitions_append (ps qs : List EcbtPartitionCents) :',
    '    sumPartitions (ps ++ qs) = sumPartitions ps + sumPartitions qs := by',
    '  induction ps with',
    '  | nil =>',
    '    simp [sumPartitions]',
    '  | cons p rest ih =>',
    '    simp only [List.cons_append, sumPartitions] at ih ⊢',
    '    omega',
    '',
    '/-- Non-negative fines and logical-shadow contingencies never inflate net ECBT Score. -/',
    'theorem ecbt_nonneg_fines_and_shadow_monotone',
    '    (assetsCents liabilitiesCents finesCents shadowContingencyCents : Int)',
    '    (hFines : 0 <= finesCents)',
    '    (hShadow : 0 <= shadowContingencyCents) :',
    '    ecbtNetCents assetsCents liabilitiesCents finesCents shadowContingencyCents <=',
    '      ecbtNetCents assetsCents liabilitiesCents 0 0 := by',
    '  unfold ecbtNetCents',
    '  omega',
    '',
    '/-- Negative base balance remains non-positive under non-negative fines and contingencies. -/',
    'theorem ecbt_negative_net_preserved_under_fines',
    '    (assetsCents liabilitiesCents finesCents shadowContingencyCents : Int)',
    '    (hBaseNeg : ecbtNetCents assetsCents liabilitiesCents 0 0 <= 0)',
    '    (hFines : 0 <= finesCents)',
    '    (hShadow : 0 <= shadowContingencyCents) :',
    '    ecbtNetCents assetsCents liabilitiesCents finesCents shadowContingencyCents <= 0 := by',
    '  unfold ecbtNetCents at hBaseNeg ⊢',
    '  omega',
    '',
    '/-! ## Family 3: EIS 3CTA+T Non-Compensatory Governance Veto -/',
    '',
    '/-- Effective EIS score: veto forces zero whenever Transparency (T) <= 2 or Auditability (A) <= 2. -/',
    'def eisEffectiveScore (tAxis aAxis rawGeometricScaled : Nat) : Nat :=',
    '  if decide (tAxis <= 2) || decide (aAxis <= 2) then 0 else rawGeometricScaled',
    '',
    '/-- Formal veto theorem: T <= 2 or A <= 2 forces effective EIS to zero regardless of other axes. -/',
    'theorem eis_veto_forces_zero',
    '    (tAxis aAxis rawGeometricScaled : Nat)',
    '    (hVeto : tAxis <= 2 ∨ aAxis <= 2) :',
    '    eisEffectiveScore tAxis aAxis rawGeometricScaled = 0 := by',
    '  unfold eisEffectiveScore',
    '  cases hVeto with',
    '  | inl hT =>',
    '    have hDec : decide (tAxis <= 2) = true := decide_eq_true hT',
    '    simp [hDec]',
    '  | inr hA =>',
    '    have hDec : decide (aAxis <= 2) = true := decide_eq_true hA',
    '    simp [hDec]',
    '',
    '/-- Non-compensatory invariance: no increase in remaining axes can overcome an active veto. -/',
    'theorem eis_non_compensatory_veto',
    '    (tAxis aAxis rawScoreA rawScoreB : Nat)',
    '    (hVeto : tAxis <= 2 ∨ aAxis <= 2) :',
    '    eisEffectiveScore tAxis aAxis rawScoreA = 0 ∧',
    '      eisEffectiveScore tAxis aAxis rawScoreB = 0 := by',
    '  exact ⟨eis_veto_forces_zero tAxis aAxis rawScoreA hVeto,',
    '    eis_veto_forces_zero tAxis aAxis rawScoreB hVeto⟩',
    '',
    '/-- Pass-through preservation when both veto gates exceed threshold 2. -/',
    'theorem eis_pass_without_veto',
    '    (tAxis aAxis rawGeometricScaled : Nat)',
    '    (hT : 2 < tAxis)',
    '    (hA : 2 < aAxis) :',
    '    eisEffectiveScore tAxis aAxis rawGeometricScaled = rawGeometricScaled := by',
    '  unfold eisEffectiveScore',
    '  have hNotT : ¬ (tAxis <= 2) := by omega',
    '  have hNotA : ¬ (aAxis <= 2) := by omega',
    '  have hDecT : decide (tAxis <= 2) = false := decide_eq_false hNotT',
    '  have hDecA : decide (aAxis <= 2) = false := decide_eq_false hNotA',
    '  simp [hDecT, hDecA]',
    '',
    '/-! ## Family 4: Logical Shadow Rule and ISO 14021 First-Party Self-Declaration Seal -/',
    '',
    '/-- ISO 14021 first-party self-declaration seal state derived from logical shadow tile count. -/',
    'structure Iso14021PartitionSealState where',
    '  shadowTiles : Nat',
    '  canClaimFullCompliance : Bool',
    '  disclosureRequired : Bool',
    '  fullComplianceBlocked : Bool',
    '  deriving Repr, DecidableEq',
    '',
    '/-- Full compliance claim is permissible only when zero logical shadow tiles remain. -/',
    'def canClaimFullCompliance (shadowTiles : Nat) : Bool :=',
    '  decide (shadowTiles = 0)',
    '',
    '/-- Any positive logical shadow tile count mandates explicit disclosure. -/',
    'def disclosureRequired (shadowTiles : Nat) : Bool :=',
    '  decide (0 < shadowTiles)',
    '',
    '/-- Evaluates seal gating flags for a partition under ISO 14021 self-declaration rules. -/',
    'def evaluateShadowComplianceSeal (shadowTiles : Nat) : Iso14021PartitionSealState :=',
    '  { shadowTiles := shadowTiles',
    '    canClaimFullCompliance := canClaimFullCompliance shadowTiles',
    '    disclosureRequired := disclosureRequired shadowTiles',
    '    fullComplianceBlocked := !(canClaimFullCompliance shadowTiles) }',
    '',
    '/-- Formal shadow rule: any positive shadow tile count blocks full compliance claims and requires disclosure. -/',
    'theorem shadow_blocks_full_compliance_claim',
    '    (shadowTiles : Nat)',
    '    (hShadow : 0 < shadowTiles) :',
    '    canClaimFullCompliance shadowTiles = false ∧',
    '      (evaluateShadowComplianceSeal shadowTiles).disclosureRequired = true ∧',
    '      (evaluateShadowComplianceSeal shadowTiles).fullComplianceBlocked = true := by',
    '  have hNeZero : ¬ (shadowTiles = 0) := by omega',
    '  have hCanFalse : decide (shadowTiles = 0) = false := decide_eq_false hNeZero',
    '  have hDiscTrue : decide (0 < shadowTiles) = true := decide_eq_true hShadow',
    '  simp [canClaimFullCompliance, disclosureRequired, evaluateShadowComplianceSeal,',
    '    hCanFalse, hDiscTrue]',
    '',
    '/-- Boundary verification when zero logical shadow tiles exist. -/',
    'theorem zero_shadow_permits_full_compliance_claim :',
    '    canClaimFullCompliance 0 = true ∧',
    '      (evaluateShadowComplianceSeal 0).disclosureRequired = false ∧',
    '      (evaluateShadowComplianceSeal 0).fullComplianceBlocked = false := by',
    '  decide',
    '',
    `end ${namespaceName}`,
    '',
  ];

  return lines.join('\n');
}

interface StrippedLeanCode {
  readonly code: string;
  readonly unclosedBlockComment: boolean;
  readonly unclosedCommentStartLine: number;
}

function stripLeanCommentsAndStrings(source: string): StrippedLeanCode {
  const out: string[] = [];
  let blockDepth = 0;
  let unclosedCommentStartLine = 1;
  let inLineComment = false;
  let inString = false;
  let currentLine = 1;

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i] ?? '';
    const next = source[i + 1] ?? '';

    if (inLineComment) {
      if (ch === '\n') {
        inLineComment = false;
        currentLine += 1;
        out.push('\n');
      } else {
        out.push(' ');
      }
      continue;
    }

    if (blockDepth > 0) {
      if (ch === '/' && next === '-') {
        blockDepth += 1;
        out.push('  ');
        i += 1;
      } else if (ch === '-' && next === '/') {
        blockDepth -= 1;
        out.push('  ');
        i += 1;
      } else if (ch === '\n') {
        currentLine += 1;
        out.push('\n');
      } else {
        out.push(' ');
      }
      continue;
    }

    if (inString) {
      if (ch === '\\' && i + 1 < source.length) {
        if (next === '\n') {
          currentLine += 1;
          out.push(' \n');
        } else {
          out.push('  ');
        }
        i += 1;
      } else if (ch === '"') {
        inString = false;
        out.push(' ');
      } else if (ch === '\n') {
        currentLine += 1;
        out.push('\n');
      } else {
        out.push(' ');
      }
      continue;
    }

    if (ch === '-' && next === '-') {
      inLineComment = true;
      out.push('  ');
      i += 1;
    } else if (ch === '/' && next === '-') {
      blockDepth = 1;
      unclosedCommentStartLine = currentLine;
      out.push('  ');
      i += 1;
    } else if (ch === '"') {
      inString = true;
      out.push(' ');
    } else {
      if (ch === '\n') {
        currentLine += 1;
      }
      out.push(ch);
    }
  }

  return {
    code: out.join(''),
    unclosedBlockComment: blockDepth > 0,
    unclosedCommentStartLine,
  };
}

interface ScopeStackFrame {
  readonly kind: 'namespace' | 'section';
  readonly name: string | null;
  readonly line: number;
}

const NAMESPACE_DECL_REGEX = /^\s*namespace\s+([A-Za-z_][A-Za-z0-9_.]*)\b/;
const SECTION_DECL_REGEX = /^\s*section(?:\s+([A-Za-z_][A-Za-z0-9_.]*))?\b/;
const END_DECL_REGEX = /^\s*end(?:\s+([A-Za-z_][A-Za-z0-9_.]*))?(?:\s|$)/;
const DEF_DECL_REGEX =
  /^\s*(?:(?:private|protected|noncomputable|abbrev)\s+)*def\s+([A-Za-z_][A-Za-z0-9_.']*)\b/;
const THEOREM_DECL_REGEX =
  /^\s*(?:(?:private|protected)\s+)*theorem\s+([A-Za-z_][A-Za-z0-9_.']*)\b/;

export function auditLean4SourceIntegrity(leanSource: string): Lean4SourceIntegrityReport {
  const findings: Lean4IntegrityFinding[] = [];
  const namespaces: string[] = [];
  const definitions: string[] = [];
  const theorems: string[] = [];
  const detectedTokensSet = new Set<ForbiddenSoundnessToken>();

  if (leanSource.trim().length === 0) {
    findings.push({
      code: 'EMPTY_LEAN_SOURCE',
      severity: 'error',
      line: 1,
      message: 'Lean 4 module source is empty.',
    });
    return {
      ok: false,
      soundnessOk: true,
      structureOk: false,
      namespaces,
      definitions,
      theorems,
      forbiddenTokensDetected: [],
      findings,
    };
  }

  const stripped = stripLeanCommentsAndStrings(leanSource);
  if (stripped.unclosedBlockComment) {
    findings.push({
      code: 'UNCLOSED_BLOCK_COMMENT',
      severity: 'error',
      line: stripped.unclosedCommentStartLine,
      message: `Unclosed Lean 4 block comment starting at line ${stripped.unclosedCommentStartLine}.`,
    });
  }

  const lines = stripped.code.split(/\r?\n/);
  const scopeStack: ScopeStackFrame[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line === undefined) {
      continue;
    }
    const lineNumber = i + 1;

    for (const rule of FORBIDDEN_SOUNDNESS_RULES) {
      if (rule.pattern.test(line)) {
        detectedTokensSet.add(rule.token);
        findings.push({
          code: 'KERNEL_SOUNDNESS_VIOLATION',
          severity: 'error',
          token: rule.token,
          line: lineNumber,
          message: `Forbidden Lean 4 kernel soundness token "${rule.token}" at line ${lineNumber}: ${rule.reason}`,
        });
      }
    }

    const nsMatch = NAMESPACE_DECL_REGEX.exec(line);
    if (nsMatch !== null) {
      const nsName = nsMatch[1];
      if (nsName !== undefined) {
        namespaces.push(nsName);
        scopeStack.push({ kind: 'namespace', name: nsName, line: lineNumber });
      }
      continue;
    }

    const secMatch = SECTION_DECL_REGEX.exec(line);
    if (secMatch !== null) {
      const secName = secMatch[1] ?? null;
      scopeStack.push({ kind: 'section', name: secName, line: lineNumber });
      continue;
    }

    const endMatch = END_DECL_REGEX.exec(line);
    if (endMatch !== null) {
      const endName = endMatch[1] ?? null;
      const top = scopeStack.pop();
      if (top === undefined) {
        findings.push({
          code: 'UNMATCHED_NAMESPACE_END',
          severity: 'error',
          line: lineNumber,
          message: `Unexpected "end${endName !== null ? ` ${endName}` : ''}" at line ${lineNumber} without matching open scope.`,
        });
      } else if (endName !== null && top.name !== endName) {
        findings.push({
          code: 'UNMATCHED_NAMESPACE_END',
          severity: 'error',
          line: lineNumber,
          message: `Mismatched "end ${endName}" at line ${lineNumber}; expected closing "${top.name ?? top.kind}" opened at line ${top.line}.`,
        });
      }
      continue;
    }

    const defMatch = DEF_DECL_REGEX.exec(line);
    if (defMatch !== null) {
      const defName = defMatch[1];
      if (defName !== undefined) {
        definitions.push(defName);
      }
      continue;
    }

    const thmMatch = THEOREM_DECL_REGEX.exec(line);
    if (thmMatch !== null) {
      const thmName = thmMatch[1];
      if (thmName !== undefined) {
        theorems.push(thmName);
      }
    }
  }

  for (const unclosed of scopeStack) {
    if (unclosed.kind === 'namespace') {
      findings.push({
        code: 'MISSING_NAMESPACE_END',
        severity: 'error',
        line: unclosed.line,
        message: `Namespace "${unclosed.name ?? 'anonymous'}" opened at line ${unclosed.line} is missing a closing "end".`,
      });
    }
  }

  if (namespaces.length === 0) {
    findings.push({
      code: 'MISSING_NAMESPACE',
      severity: 'error',
      line: 1,
      message: 'Lean 4 module must declare at least one "namespace" block.',
    });
  }

  if (definitions.length === 0) {
    findings.push({
      code: 'MISSING_DEFINITION',
      severity: 'error',
      line: 1,
      message: 'Lean 4 module must declare at least one executable "def".',
    });
  }

  if (theorems.length === 0) {
    findings.push({
      code: 'MISSING_THEOREM',
      severity: 'error',
      line: 1,
      message: 'Lean 4 module must declare at least one formal "theorem".',
    });
  }

  const forbiddenTokensDetected = Array.from(detectedTokensSet);
  const soundnessOk = forbiddenTokensDetected.length === 0;
  const structureOk = findings.every((f) => f.code === 'KERNEL_SOUNDNESS_VIOLATION');

  return {
    ok: findings.length === 0,
    soundnessOk,
    structureOk,
    namespaces,
    definitions,
    theorems,
    forbiddenTokensDetected,
    findings,
  };
}

function canonicalizeForDigest(value: unknown): string {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'bigint') {
    return JSON.stringify(`${value.toString(10)}n`);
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
    return `[${value.map((entry) => canonicalizeForDigest(entry)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const rec = value as Readonly<Record<string, unknown>>;
    const sortedKeys = Object.keys(rec)
      .filter((key) => rec[key] !== undefined)
      .sort();
    return `{${sortedKeys
      .map((key) => `${JSON.stringify(key)}:${canonicalizeForDigest(rec[key])}`)
      .join(',')}}`;
  }
  return 'null';
}

export async function sha256HexUtf8(inputUtf8: string): Promise<string> {
  const bytes = new TextEncoder().encode(inputUtf8);
  const digestBuffer = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  const hashBytes = new Uint8Array(digestBuffer);
  let hex = '';
  for (const byte of hashBytes) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

function runMirrorVerification(request: Lean4BundleRequest): Lean4MirrorVerificationReport {
  const conamaResults = (request.conamaCases ?? []).map((c) => verifyConamaTierMonotonicity(c));
  const ecbtResults = (request.ecbtCases ?? []).map((c) => verifyEcbtDoubleMateriality(c));
  const eisResults = (request.eisCases ?? []).map((c) => verifyEisNonCompensatoryVeto(c));
  const shadowResults = (request.shadowCases ?? []).map((c) =>
    verifyShadowBlocksFullCompliance(c),
  );

  const totalCases =
    conamaResults.length + ecbtResults.length + eisResults.length + shadowResults.length;
  const passedCount =
    conamaResults.filter((r) => r.valid).length +
    ecbtResults.filter((r) => r.valid).length +
    eisResults.filter((r) => r.valid).length +
    shadowResults.filter((r) => r.valid).length;
  const failedCount = totalCases - passedCount;

  return {
    allPassed: failedCount === 0,
    totalCases,
    passedCount,
    failedCount,
    conamaResults,
    ecbtResults,
    eisResults,
    shadowResults,
  };
}

function buildTheoremInventory(
  status: Lean4ProofStatus,
  integrityAudit: Lean4SourceIntegrityReport,
  mirrorVerification: Lean4MirrorVerificationReport,
): readonly Lean4TheoremInventoryItem[] {
  const presentTheoremSet = new Set<string>(integrityAudit.theorems);

  const familyStats: Readonly<
    Record<Lean4TheoremFamilyId, { readonly count: number; readonly passed: boolean }>
  > = {
    conama_cetesb_tier_monotone: {
      count: mirrorVerification.conamaResults.length,
      passed: mirrorVerification.conamaResults.every((r) => r.valid),
    },
    ecbt_score_double_materiality_exact: {
      count: mirrorVerification.ecbtResults.length,
      passed: mirrorVerification.ecbtResults.every((r) => r.valid),
    },
    eis_non_compensatory_veto: {
      count: mirrorVerification.eisResults.length,
      passed: mirrorVerification.eisResults.every((r) => r.valid),
    },
    shadow_blocks_full_compliance_claim: {
      count: mirrorVerification.shadowResults.length,
      passed: mirrorVerification.shadowResults.every((r) => r.valid),
    },
  };

  return CANONICAL_THEOREM_CATALOG.map((entry): Lean4TheoremInventoryItem => {
    const stat = familyStats[entry.family];
    const presentInSource = presentTheoremSet.has(entry.theoremId);
    const itemStatus: Lean4ProofStatus =
      !presentInSource || !stat.passed ? 'SOUNDNESS_REJECTED' : status;
    return {
      theoremId: entry.theoremId,
      family: entry.family,
      normativeBasis: entry.normativeBasis,
      status: itemStatus,
      presentInSource,
      mirrorCaseCount: stat.count,
      mirrorPassed: stat.passed,
    };
  });
}

export async function buildLean4ProofBundle(
  request: Lean4BundleRequest,
  checker?: Lean4CheckerPort,
): Promise<Lean4ProofBundle> {
  const moduleNamespace = request.namespaceName ?? LEAN4_DEFAULT_NAMESPACE;
  if (!LEAN4_NAMESPACE_REGEX.test(moduleNamespace)) {
    throw new Lean4NormativeSpecError(
      'INVALID_NAMESPACE_IDENTIFIER',
      `Invalid Lean 4 namespace identifier: "${moduleNamespace}".`,
      { moduleNamespace },
    );
  }

  const leanSource =
    request.leanSourceOverride !== undefined
      ? request.leanSourceOverride
      : emitLean4NormativeModule({
          namespaceName: moduleNamespace,
          projectId: request.projectId,
          partitionId: request.partitionId,
        });

  const leanSourceSha256 = await sha256HexUtf8(leanSource);
  const integrityAudit = auditLean4SourceIntegrity(leanSource);
  const mirrorVerification = runMirrorVerification(request);

  const presentTheoremSet = new Set<string>(integrityAudit.theorems);
  const allCanonicalTheoremsPresent = CANONICAL_THEOREM_CATALOG.every((entry) =>
    presentTheoremSet.has(entry.theoremId),
  );

  const anyMirrorArrayProvided =
    request.conamaCases !== undefined ||
    request.ecbtCases !== undefined ||
    request.eisCases !== undefined ||
    request.shadowCases !== undefined;
  const anyProvidedMirrorArrayEmpty =
    (request.conamaCases !== undefined && request.conamaCases.length === 0) ||
    (request.ecbtCases !== undefined && request.ecbtCases.length === 0) ||
    (request.eisCases !== undefined && request.eisCases.length === 0) ||
    (request.shadowCases !== undefined && request.shadowCases.length === 0);
  const mirrorSoundnessFailed =
    !mirrorVerification.allPassed ||
    (anyMirrorArrayProvided &&
      (mirrorVerification.totalCases === 0 || anyProvidedMirrorArrayEmpty));

  const resolvedToolchainVersion =
    checker?.toolchainVersion ?? request.toolchainVersion ?? LEAN4_DEFAULT_TOOLCHAIN;

  let overallStatus: Lean4ProofStatus;
  let verifiedByLeanKernel = false;
  let soundnessBlocked = false;
  let errorCode: Lean4NormativeSpecErrorCode | null = null;
  let checkerExecution: Lean4CheckerExecutionSummary | null = null;

  if (!integrityAudit.ok || !allCanonicalTheoremsPresent) {
    overallStatus = 'SOUNDNESS_REJECTED';
    soundnessBlocked = true;
    errorCode = 'KERNEL_SOUNDNESS_VIOLATION';
  } else if (checker !== undefined) {
    let checkResult: Lean4CheckExecutionResult;
    try {
      checkResult = await checker.checkModule(leanSource);
    } catch (err: unknown) {
      const causeMessage = err instanceof Error ? err.message : String(err);
      throw new Lean4NormativeSpecError(
        'LEAN_CHECKER_FAILED',
        `Lean 4 checker invocation threw an exception: ${causeMessage}`,
        {
          toolchainVersion: checker.toolchainVersion,
          leanSourceSha256,
          causeMessage,
        },
      );
    }

    if (checkResult.exitCode !== 0) {
      throw new Lean4NormativeSpecError(
        'LEAN_CHECKER_FAILED',
        `Lean 4 kernel check failed with exit code ${checkResult.exitCode}: ${checkResult.stderr.trim() || 'non-zero exit code'}.`,
        {
          exitCode: checkResult.exitCode,
          stdout: checkResult.stdout,
          stderr: checkResult.stderr,
          elapsedMs: checkResult.elapsedMs,
          toolchainVersion: checker.toolchainVersion,
          leanSourceSha256,
        },
      );
    }

    checkerExecution = {
      toolchainVersion: checker.toolchainVersion,
      exitCode: checkResult.exitCode,
      stdout: checkResult.stdout,
      stderr: checkResult.stderr,
      elapsedMs: checkResult.elapsedMs,
    };

    const checkerReportedSorry = /\bdeclaration uses\s+'sorry'|\bsorryAx\b/i.test(
      `${checkResult.stdout}\n${checkResult.stderr}`,
    );

    if (checkerReportedSorry || mirrorSoundnessFailed) {
      overallStatus = 'SOUNDNESS_REJECTED';
      soundnessBlocked = true;
      verifiedByLeanKernel = false;
      errorCode = 'KERNEL_SOUNDNESS_VIOLATION';
    } else {
      overallStatus = 'KERNEL_VERIFIED';
      verifiedByLeanKernel = true;
    }
  } else if (mirrorSoundnessFailed) {
    overallStatus = 'SOUNDNESS_REJECTED';
    soundnessBlocked = true;
    errorCode = 'KERNEL_SOUNDNESS_VIOLATION';
  } else {
    overallStatus = 'SPEC_EMITTED_UNCHECKED';
  }

  const theoremInventory = buildTheoremInventory(
    overallStatus,
    integrityAudit,
    mirrorVerification,
  );

  const canonicalBundlePreimage = canonicalizeForDigest({
    schemaVersion: LEAN4_SPEC_SCHEMA_VERSION,
    auditorId: LEAN4_AUDITOR_ID,
    claimStandard: ISO14021_CLAIM_STANDARD,
    projectId: request.projectId,
    partitionId: request.partitionId,
    moduleNamespace,
    toolchainVersion: resolvedToolchainVersion,
    overallStatus,
    soundnessBlocked,
    errorCode,
    verifiedByLeanKernel,
    leanSourceSha256,
    integrityAudit,
    checkerDeterministicVerdict:
      checkerExecution !== null
        ? {
            toolchainVersion: checkerExecution.toolchainVersion,
            exitCode: checkerExecution.exitCode,
          }
        : null,
    mirrorVerification,
    theoremInventory,
  });

  const bundleSha256 = await sha256HexUtf8(canonicalBundlePreimage);

  return {
    schemaVersion: LEAN4_SPEC_SCHEMA_VERSION,
    auditorId: LEAN4_AUDITOR_ID,
    claimStandard: ISO14021_CLAIM_STANDARD,
    projectId: request.projectId,
    partitionId: request.partitionId,
    moduleNamespace,
    toolchainVersion: resolvedToolchainVersion,
    overallStatus,
    soundnessBlocked,
    errorCode,
    verifiedByLeanKernel,
    leanSource,
    leanSourceSha256,
    bundleSha256,
    integrityAudit,
    checkerExecution,
    mirrorVerification,
    theoremInventory,
  };
}
