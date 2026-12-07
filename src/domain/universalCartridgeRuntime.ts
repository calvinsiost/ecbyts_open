// AGPL-3.0-only - Clean-room Universal Cartridge Runtime v2 (PLN-66A / DEC-48).
// Pure deterministic TypeScript: zero node:* imports, zero host globals, browser + server safe.

import type {
  CartridgeAttachment,
  CartridgeEnvelopeSignatureV2,
  CartridgeScopeLevel,
  ElementTypedPortSpec,
  EntityDataOrigin,
  EpistemicProvenanceTier,
  Iso4217Code,
  LicensePhase,
  NormativeCriterion,
  SnapshotEpistemicClass,
  ThresholdDirection,
  TwinElementFamily,
  TwinProjectSnapshot,
} from '../contracts/types.ts';
import type {
  EcbtDependencyRef,
  EcbtDependencySourceChannel,
  EcbtOpenSourceLicense,
} from './ecbtGitVcsEngine.ts';
import { canonicalizeSubstanceKey } from './normativeCatalog.ts';
import {
  CARTRIDGE_SCOPE_PRECEDENCE,
  areSiDimensionsEqual,
  convertQuantityValue,
  resolveActiveCartridgeStack,
  resolveUniversalUnit,
  type CartridgeStackResolution,
  type PhysicalQuantityKind,
} from './universalDimensionalAndCartridgeCore.ts';

export const ECBT_CARTRIDGE_SCHEMA_V2 = 'ecbt.cartridge/2.0.0' as const;

export const ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2 = Object.freeze({
  kid: 'ecbyts-open-core-2026-v2',
  alg: 'ES256',
  kty: 'EC',
  crv: 'P-256',
  x: '7Y-UlnUL7UD4ZKwHlKn98Wpu2uXTq4M1OibATt8X4vc',
  y: 'gf6_ggyfIGdijkXxFP98R0H12YLGuT8OywpSgMLAz0A',
  spkiBase64:
    'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE7Y+UlnUL7UD4ZKwHlKn98Wpu2uXTq4M1OibATt8X4veB/r+CDJ8gZ2KORfEU/3xHQfXZgsa5Pw7LClKAwsDPQA==',
  spkiPem:
    '-----BEGIN PUBLIC KEY-----\nMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE7Y+UlnUL7UD4ZKwHlKn98Wpu2uXT\nq4M1OibATt8X4veB/r+CDJ8gZ2KORfEU/3xHQfXZgsa5Pw7LClKAwsDPQA==\n-----END PUBLIC KEY-----\n',
  spkiSha256: '695739487f610988c62089f5ba2857ce7d9caa199ec641a5935f1813cd9aff56',
  jwkThumbprintSha256: 'c0bfa83a12e9a7ec74a2cb8a9247ebba0aaf256caadc5184426bd32e44988afd',
} as const);

export const TRUSTED_OFFICIAL_CARTRIDGE_ISSUER_KEYS = Object.freeze([
  ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2,
] as const);

export type CartridgeKind =
  | 'rule_pack'
  | 'domain_blueprint'
  | 'valuation_schedule'
  | 'demo_world'
  | 'solver_pack';

export type CartridgeTrustTier =
  | 'official_authority'
  | 'peer_reviewed_rt'
  | 'curated_core'
  | 'community_unverified';

export type CartridgeLicense = EcbtOpenSourceLicense | 'PROPRIETARY_TENANT';

export interface CartridgeManifestV2 extends CartridgeAttachment {
  readonly kind: CartridgeKind;
  readonly titleI18nKey: string;
  readonly fallbackTitle: string;
  readonly trustTier: CartridgeTrustTier;
  readonly license: CartridgeLicense;
  readonly originatorAccountId: string;
  readonly verifiedAtUtc?: string | null;
  readonly stalenessHorizonUtc?: string | null;
  readonly officialGazetteRef?: string | null;
  readonly supersedesSha256?: string | null;
  readonly conflictGroup?: string | null;
  readonly allowedPrincipals?: readonly string[];
  readonly tags: readonly string[];
}

export interface RulePackTriggerSpec {
  readonly triggerId: string;
  readonly parameterKey: string;
  readonly parameterLabel: string;
  readonly operator: '>' | '>=' | '<' | '<=' | '==';
  readonly threshold: number;
  readonly unit: string;
  readonly actionText: string;
  readonly responsibleRole: string;
  readonly slaHours: number;
  readonly escalationChannel?: string;
}

export interface RulePackPayload {
  readonly kind: 'rule_pack';
  readonly jurisdictionIso3166: string;
  readonly authorityCode: string;
  readonly criteria: readonly NormativeCriterion[];
  readonly triggers: readonly RulePackTriggerSpec[];
}

export interface BlueprintLayerSpec {
  readonly layerKey: string;
  readonly label: string;
  readonly colorHex: string;
  readonly defaultVisible: boolean;
  readonly category: string;
}

export interface BlueprintArchetypeSpec {
  readonly archetypeId: string;
  readonly label: string;
  readonly family: TwinElementFamily;
  readonly defaultDimensions?: {
    readonly width: number;
    readonly depth: number;
    readonly height: number;
  };
  readonly requiredAttributes?: readonly string[];
  readonly defaultAttributes?: Readonly<Record<string, string | number | boolean>>;
  readonly defaultPorts?: readonly Omit<ElementTypedPortSpec, 'value' | 'state'>[];
  readonly symbology2d?: string;
  readonly pidSymbol?: string;
  readonly wellProfileSupported?: boolean;
  readonly isContainerDefault?: boolean;
}

export interface BlueprintConditionTemplate {
  readonly templateId: string;
  readonly codePrefix: string;
  readonly phase: LicensePhase;
  readonly descriptionTemplate: string;
  readonly defaultGravity: 1 | 2 | 3 | 4 | 5;
  readonly defaultUrgency: 1 | 2 | 3 | 4 | 5;
  readonly defaultTendency: 1 | 2 | 3 | 4 | 5;
}

export interface DomainBlueprintPayload {
  readonly kind: 'domain_blueprint';
  readonly sectorCode: string;
  readonly macroGroup: string;
  readonly defaultTerrainStyle: string;
  readonly defaultAtmosphere: string;
  readonly layers: readonly BlueprintLayerSpec[];
  readonly archetypes: readonly BlueprintArchetypeSpec[];
  readonly recommendedRulePackNamespaces: readonly string[];
  readonly conditionTemplates: readonly BlueprintConditionTemplate[];
}

export interface ValuationSchedulePayload {
  readonly kind: 'valuation_schedule';
  readonly currencyCode: Iso4217Code;
  readonly unitCosts: Readonly<Record<string, number>>;
  readonly exceedancePenalties: Readonly<Record<string, number>>;
  readonly shadowVetoPct: number;
  readonly carryingCapacityCeilingRatio: number;
}

export interface CartridgeRouteFlowSpec {
  readonly id: string;
  readonly fromElementId: string;
  readonly toElementId: string;
  readonly streamKind: string;
  readonly label: string;
}

export interface DemoWorldPayload {
  readonly kind: 'demo_world';
  readonly baseBlueprintCartridgeId: string;
  readonly attachedRulePackIds: readonly string[];
  readonly valuationScheduleId?: string | null;
  readonly snapshot: TwinProjectSnapshot;
  readonly routeFlows: readonly CartridgeRouteFlowSpec[];
}

export interface DeclarativeSolverDescriptor {
  readonly solverId: string;
  readonly slug: string;
  readonly version: string;
  readonly sectorCode: string;
  readonly categoryPtBr: string;
  readonly titlePtBr: string;
  readonly summaryPtBr: string;
  readonly primaryNormCitation: string;
  readonly provenanceTier: 'CHECKED' | 'GROUNDED';
  readonly formulaPlainText: string;
}

export interface SolverPackPayload {
  readonly kind: 'solver_pack';
  readonly packId?: string;
  readonly sectorCode?: string;
  readonly solvers: readonly DeclarativeSolverDescriptor[];
}

export type CartridgePayloadV2 =
  | RulePackPayload
  | DomainBlueprintPayload
  | ValuationSchedulePayload
  | DemoWorldPayload
  | SolverPackPayload;

export interface LegacyCartridgeSignatureV2 {
  readonly algorithm: 'ECDSA-P256' | 'Ed25519';
  readonly keyId: string;
  readonly signatureHex: string;
  readonly publicKeyHex: string;
}

export type CartridgeAuthorshipStatus =
  | 'official_ecbyts_signed'
  | 'unverified_signature_claim'
  | 'integrity_hash_only';

export interface CartridgeAuthorshipClassificationOptions {
  readonly cryptographicVerificationPassed?: boolean;
  readonly verifiedOfficialIssuerKid?: string | null;
}

export type CartridgeSignatureV2 = CartridgeEnvelopeSignatureV2 | LegacyCartridgeSignatureV2;

export interface SignedEcbtCartridgeV2<
  TPayload extends CartridgePayloadV2 = CartridgePayloadV2,
> {
  readonly schemaVersion: typeof ECBT_CARTRIDGE_SCHEMA_V2;
  readonly canonicalization: 'rfc8785-jcs';
  readonly signatureStatus?: 'official_ecbyts_signed' | 'unsigned_integrity_only';
  readonly digests: {
    readonly 'sha-256': string;
    readonly 'sha3-256': string;
  };
  readonly signature?: CartridgeSignatureV2 | null;
  readonly manifest: CartridgeManifestV2;
  readonly payload: TPayload;
}

export type RulePackEnvelopeStrategy = 'strictest_pareto' | 'precedence_lattice';

export interface RulePackCriterionCandidateTrail {
  readonly cartridgeId: string;
  readonly cartridgeSha256: string;
  readonly namespace: string;
  readonly scope: CartridgeScopeLevel;
  readonly priority: number;
  readonly officialGazetteRef: string | null;
  readonly normativeSource: string;
  readonly originalUnit: string;
  readonly siUnit: string;
  readonly direction: ThresholdDirection;
  readonly viOriginal: number;
  readonly viSi: number;
  readonly lowerBoundSi: number | null;
  readonly upperBoundSi: number | null;
  readonly isWinner: boolean;
}

export interface ResolvedEnvelopeCriterion {
  readonly semanticKey: string;
  readonly criterion: NormativeCriterion;
  readonly siUnit: string;
  readonly effectiveViSi: number;
  readonly effectiveLowerSi: number | null;
  readonly effectiveUpperSi: number | null;
  readonly winningCartridgeId: string;
  readonly winningCartridgeSha256: string;
  readonly winningCitation: string;
  readonly winningOfficialGazetteRef: string | null;
  readonly lowerBoundWinningCartridgeSha256?: string;
  readonly upperBoundWinningCartridgeSha256?: string;
  readonly comparisonTrail: readonly RulePackCriterionCandidateTrail[];
}

export interface ParetoIntervalConflict {
  readonly semanticKey: string;
  readonly reason: 'EMPTY_BILATERAL_INTERSECTION' | 'DIMENSIONAL_UNIT_CONFLICT';
  readonly details: string;
  readonly conflictingCartridgeIds: readonly string[];
}

export interface MergedRulePackTrigger extends RulePackTriggerSpec {
  readonly sourceCartridgeId: string;
  readonly sourceCartridgeSha256: string;
}

export interface RulePackEnvelopeResult {
  readonly ok: boolean;
  readonly strategy: RulePackEnvelopeStrategy;
  readonly asOfUtc: string;
  readonly failClosedAbstain: boolean;
  readonly stackResolution: CartridgeStackResolution;
  readonly paretoConflicts: readonly ParetoIntervalConflict[];
  readonly resolvedCriteria: readonly ResolvedEnvelopeCriterion[];
  readonly effectiveNormativeCriteria: readonly NormativeCriterion[];
  readonly mergedTriggers: readonly MergedRulePackTrigger[];
  readonly activeCartridgeIds: readonly string[];
  readonly excludedExpiredOrFutureIds: readonly string[];
}

export interface StripDemoBlueprintOptions {
  readonly newProjectId?: string;
  readonly newTitle?: string;
  readonly updatedAtIso?: string;
}

export interface SyntheticContaminationReport {
  readonly contaminated: boolean;
  readonly syntheticCount: number;
  readonly reasons: readonly string[];
}

export interface CartridgeValidationResult {
  readonly ok: boolean;
  readonly errors: readonly string[];
  readonly authorshipStatus?: CartridgeAuthorshipStatus;
  readonly cartridge?: SignedEcbtCartridgeV2;
}

export function classifyCartridgeAuthorshipStatus(
  cartridge: Pick<SignedEcbtCartridgeV2, 'signature' | 'signatureStatus'>,
  options?: CartridgeAuthorshipClassificationOptions,
): CartridgeAuthorshipStatus {
  const sig = cartridge.signature;
  if (sig === undefined || sig === null) {
    return 'integrity_hash_only';
  }
  const hasEs256OfficialV2Shape =
    'alg' in sig &&
    sig.alg === 'ES256' &&
    typeof sig.kid === 'string' &&
    sig.kid.trim() === ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2.kid &&
    typeof sig.sig === 'string' &&
    sig.sig.trim().length > 0;
  if (
    hasEs256OfficialV2Shape &&
    options?.cryptographicVerificationPassed === true &&
    options.verifiedOfficialIssuerKid === ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2.kid
  ) {
    return 'official_ecbyts_signed';
  }
  return 'unverified_signature_claim';
}

const SHA256_HEX_64_RE = /^[0-9a-f]{64}$/i;
const HEX_EVEN_RE = /^[0-9a-f]+$/i;
const ISO4217_RE = /^[A-Z]{3}$/;

const VALID_CARTRIDGE_KINDS: ReadonlySet<CartridgeKind> = new Set<CartridgeKind>([
  'rule_pack',
  'domain_blueprint',
  'valuation_schedule',
  'demo_world',
  'solver_pack',
]);

const VALID_TRUST_TIERS: ReadonlySet<CartridgeTrustTier> = new Set<CartridgeTrustTier>([
  'official_authority',
  'peer_reviewed_rt',
  'curated_core',
  'community_unverified',
]);

const VALID_PROVENANCE_TIERS: ReadonlySet<EpistemicProvenanceTier> = new Set<EpistemicProvenanceTier>([
  'CHECKED',
  'GROUNDED',
  'PROSE',
]);

const VALID_SCOPES: ReadonlySet<CartridgeScopeLevel> = new Set<CartridgeScopeLevel>([
  'base',
  'domain',
  'jurisdiction',
  'tenant',
  'user',
  'session',
]);

const OPEN_SOURCE_LICENSES: ReadonlySet<EcbtOpenSourceLicense> = new Set<EcbtOpenSourceLicense>([
  'AGPL-3.0-only',
  'CC-BY-4.0',
  'CC0-1.0',
  'MIT',
]);

const VALID_LICENSES: ReadonlySet<CartridgeLicense> = new Set<CartridgeLicense>([
  'AGPL-3.0-only',
  'CC-BY-4.0',
  'CC0-1.0',
  'MIT',
  'PROPRIETARY_TENANT',
]);

const FORBIDDEN_BLUEPRINT_MEASUREMENT_KEYS: readonly string[] = [
  'observations',
  'measurements',
  'analyticalObservations',
  'conditions',
  'ghgInputs',
  'lcaInputs',
];

const FORBIDDEN_PROTOTYPE_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

const SI_CANONICAL_UNIT_BY_KIND: Readonly<Record<PhysicalQuantityKind, string>> = Object.freeze({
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

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasPrototypePollutionKeys(value: unknown, depth = 0): boolean {
  if (depth > 24 || value === null || typeof value !== 'object') {
    return false;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      if (hasPrototypePollutionKeys(item, depth + 1)) return true;
    }
    return false;
  }
  const rec = value as Record<string, unknown>;
  for (const key of Object.getOwnPropertyNames(rec)) {
    if (FORBIDDEN_PROTOTYPE_KEYS.has(key)) return true;
    if (hasPrototypePollutionKeys(rec[key], depth + 1)) return true;
  }
  return false;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidIsoTimestamp(value: unknown): value is string {
  return isNonEmptyString(value) && Number.isFinite(Date.parse(value));
}

function roundClean(value: number): number {
  if (!Number.isFinite(value)) return value;
  const rounded = Number(value.toPrecision(12));
  return Object.is(rounded, -0) ? 0 : rounded;
}

function resolveSiTargetUnit(unitSymbol: string): {
  readonly registered: boolean;
  readonly siUnit: string;
  readonly quantityKind: PhysicalQuantityKind | null;
} {
  const def = resolveUniversalUnit(unitSymbol);
  if (def === null) {
    return {
      registered: false,
      siUnit: unitSymbol.trim(),
      quantityKind: null,
    };
  }
  if (def.scaleKind === 'logarithmic_ph' || def.scaleKind === 'logarithmic_db') {
    return {
      registered: true,
      siUnit: def.symbol,
      quantityKind: def.quantityKind,
    };
  }
  return {
    registered: true,
    siUnit: SI_CANONICAL_UNIT_BY_KIND[def.quantityKind] ?? def.symbol,
    quantityKind: def.quantityKind,
  };
}

function toSiNumeric(value: number, fromUnit: string, targetSiUnit: string, registered: boolean): number {
  if (!registered || fromUnit.trim() === targetSiUnit) {
    return Object.is(value, -0) ? 0 : value;
  }
  return convertQuantityValue(value, fromUnit, targetSiUnit);
}

function fromSiNumeric(valueSi: number, targetSiUnit: string, displayUnit: string, registered: boolean): number {
  if (!registered || targetSiUnit === displayUnit.trim()) {
    return roundClean(valueSi);
  }
  return roundClean(convertQuantityValue(valueSi, targetSiUnit, displayUnit));
}

function comparePrecedenceDesc(a: CartridgeManifestV2, b: CartridgeManifestV2): number {
  const rankDiff = CARTRIDGE_SCOPE_PRECEDENCE[b.scope] - CARTRIDGE_SCOPE_PRECEDENCE[a.scope];
  if (rankDiff !== 0) return rankDiff;
  if (b.priority !== a.priority) return b.priority - a.priority;
  return a.cartridgeId.localeCompare(b.cartridgeId);
}

function formatCitation(criterion: NormativeCriterion, manifest: CartridgeManifestV2): string {
  const gazette = manifest.officialGazetteRef?.trim();
  if (gazette && !criterion.normativeSource.includes(gazette)) {
    return `${criterion.normativeSource} (${gazette})`;
  }
  return criterion.normativeSource;
}

export function composeRulePackEnvelope(
  rulePacks: readonly SignedEcbtCartridgeV2<RulePackPayload>[],
  asOfUtc = '2026-12-03T00:00:00Z',
  strategy: RulePackEnvelopeStrategy = 'strictest_pareto',
): RulePackEnvelopeResult {
  const manifests = rulePacks.map((rp) => rp.manifest);
  const stackResolution = resolveActiveCartridgeStack(manifests, asOfUtc);

  if (stackResolution.failClosedAbstain || stackResolution.conflictDetected) {
    return Object.freeze({
      ok: false,
      strategy,
      asOfUtc,
      failClosedAbstain: true,
      stackResolution,
      paretoConflicts: Object.freeze([]),
      resolvedCriteria: Object.freeze([]),
      effectiveNormativeCriteria: Object.freeze([]),
      mergedTriggers: Object.freeze([]),
      activeCartridgeIds: Object.freeze([]),
      excludedExpiredOrFutureIds: stackResolution.excludedExpiredOrFutureIds,
    });
  }

  const packById = new Map<string, SignedEcbtCartridgeV2<RulePackPayload>>();
  for (const rp of rulePacks) {
    packById.set(rp.manifest.cartridgeId, rp);
  }

  const effectivePacks: SignedEcbtCartridgeV2<RulePackPayload>[] = [];
  for (const activeManifest of stackResolution.effectiveCartridges) {
    const pack = packById.get(activeManifest.cartridgeId);
    if (pack !== undefined) {
      effectivePacks.push(pack);
    }
  }

  interface CandidateEntry {
    readonly pack: SignedEcbtCartridgeV2<RulePackPayload>;
    readonly criterion: NormativeCriterion;
    readonly direction: ThresholdDirection;
    readonly registeredUnit: boolean;
    readonly siUnit: string;
    readonly quantityKind: PhysicalQuantityKind | null;
    readonly viSi: number;
    readonly vpSi: number | null;
    readonly lowerSi: number | null;
    readonly upperSi: number | null;
    readonly alertLowerSi: number | null;
    readonly alertUpperSi: number | null;
  }

  const buckets = new Map<string, CandidateEntry[]>();
  const paretoConflicts: ParetoIntervalConflict[] = [];

  for (const pack of effectivePacks) {
    for (const criterion of pack.payload.criteria) {
      if (!Number.isFinite(criterion.vi)) {
        continue;
      }
      const canonicalSubstance = canonicalizeSubstanceKey(criterion.substanceKey);
      const semanticKey = `${canonicalSubstance}::${criterion.matrix.trim().toLowerCase()}`;
      const direction: ThresholdDirection = criterion.thresholdDirection ?? 'upper_max';
      const unitInfo = resolveSiTargetUnit(criterion.unit);

      const viSi = toSiNumeric(criterion.vi, criterion.unit, unitInfo.siUnit, unitInfo.registered);
      const vpSi =
        criterion.vp !== null && criterion.vp !== undefined && Number.isFinite(criterion.vp)
          ? toSiNumeric(criterion.vp, criterion.unit, unitInfo.siUnit, unitInfo.registered)
          : null;

      let lowerSi: number | null = null;
      let upperSi: number | null = null;
      let alertLowerSi: number | null = null;
      let alertUpperSi: number | null = null;

      if (direction === 'upper_max') {
        const rawUpper = criterion.upperBound ?? criterion.vi;
        upperSi = toSiNumeric(rawUpper, criterion.unit, unitInfo.siUnit, unitInfo.registered);
        const rawAlertUpper = criterion.alertUpperBound ?? criterion.vp;
        if (rawAlertUpper !== null && rawAlertUpper !== undefined && Number.isFinite(rawAlertUpper)) {
          alertUpperSi = toSiNumeric(rawAlertUpper, criterion.unit, unitInfo.siUnit, unitInfo.registered);
        }
      } else if (direction === 'lower_min') {
        const rawLower = criterion.lowerBound ?? criterion.vi;
        lowerSi = toSiNumeric(rawLower, criterion.unit, unitInfo.siUnit, unitInfo.registered);
        const rawAlertLower = criterion.alertLowerBound ?? criterion.vp;
        if (rawAlertLower !== null && rawAlertLower !== undefined && Number.isFinite(rawAlertLower)) {
          alertLowerSi = toSiNumeric(rawAlertLower, criterion.unit, unitInfo.siUnit, unitInfo.registered);
        }
      } else {
        if (criterion.lowerBound !== null && criterion.lowerBound !== undefined && Number.isFinite(criterion.lowerBound)) {
          lowerSi = toSiNumeric(criterion.lowerBound, criterion.unit, unitInfo.siUnit, unitInfo.registered);
        }
        const rawUpper = criterion.upperBound ?? criterion.vi;
        if (Number.isFinite(rawUpper)) {
          upperSi = toSiNumeric(rawUpper, criterion.unit, unitInfo.siUnit, unitInfo.registered);
        }
        if (
          criterion.alertLowerBound !== null &&
          criterion.alertLowerBound !== undefined &&
          Number.isFinite(criterion.alertLowerBound)
        ) {
          alertLowerSi = toSiNumeric(criterion.alertLowerBound, criterion.unit, unitInfo.siUnit, unitInfo.registered);
        }
        const rawAlertUpper = criterion.alertUpperBound ?? criterion.vp;
        if (rawAlertUpper !== null && rawAlertUpper !== undefined && Number.isFinite(rawAlertUpper)) {
          alertUpperSi = toSiNumeric(rawAlertUpper, criterion.unit, unitInfo.siUnit, unitInfo.registered);
        }
      }

      const entry: CandidateEntry = {
        pack,
        criterion,
        direction,
        registeredUnit: unitInfo.registered,
        siUnit: unitInfo.siUnit,
        quantityKind: unitInfo.quantityKind,
        viSi,
        vpSi,
        lowerSi,
        upperSi,
        alertLowerSi,
        alertUpperSi,
      };

      const bucket = buckets.get(semanticKey);
      if (bucket !== undefined) {
        bucket.push(entry);
      } else {
        buckets.set(semanticKey, [entry]);
      }
    }
  }

  const resolvedCriteria: ResolvedEnvelopeCriterion[] = [];
  const sortedKeys = [...buckets.keys()].sort((a, b) => a.localeCompare(b));

  for (const semanticKey of sortedKeys) {
    const candidates = buckets.get(semanticKey) ?? [];
    if (candidates.length === 0) continue;

    // Validate dimensional homogeneity across all candidates in bucket
    const first = candidates[0]!;
    const firstDef = resolveUniversalUnit(first.criterion.unit);
    let unitConflict = false;
    for (let i = 1; i < candidates.length; i += 1) {
      const cand = candidates[i]!;
      const candDef = resolveUniversalUnit(cand.criterion.unit);
      if (firstDef !== null && candDef !== null) {
        if (
          !areSiDimensionsEqual(firstDef.siExponents, candDef.siExponents) ||
          firstDef.quantityKind !== candDef.quantityKind ||
          ((firstDef.scaleKind === 'logarithmic_ph' || firstDef.scaleKind === 'logarithmic_db') &&
            firstDef.symbol !== candDef.symbol)
        ) {
          unitConflict = true;
          break;
        }
      } else if (first.criterion.unit.trim() !== cand.criterion.unit.trim()) {
        unitConflict = true;
        break;
      }
    }

    if (unitConflict) {
      paretoConflicts.push(
        Object.freeze({
          semanticKey,
          reason: 'DIMENSIONAL_UNIT_CONFLICT',
          details: `Unidades dimensionalmente incompatíveis para "${semanticKey}": ${candidates.map((c) => `${c.pack.manifest.cartridgeId}(${c.criterion.unit})`).join(', ')}.`,
          conflictingCartridgeIds: Object.freeze(
            candidates.map((c) => c.pack.manifest.cartridgeId).sort((a, b) => a.localeCompare(b)),
          ),
        }),
      );
      continue;
    }

    if (strategy === 'precedence_lattice') {
      const sortedByPrecedence = [...candidates].sort((a, b) =>
        comparePrecedenceDesc(a.pack.manifest, b.pack.manifest),
      );
      const winner = sortedByPrecedence[0]!;
      const trail: RulePackCriterionCandidateTrail[] = sortedByPrecedence.map((cand) =>
        Object.freeze({
          cartridgeId: cand.pack.manifest.cartridgeId,
          cartridgeSha256: cand.pack.digests['sha-256'],
          namespace: cand.pack.manifest.namespace,
          scope: cand.pack.manifest.scope,
          priority: cand.pack.manifest.priority,
          officialGazetteRef: cand.pack.manifest.officialGazetteRef ?? null,
          normativeSource: cand.criterion.normativeSource,
          originalUnit: cand.criterion.unit,
          siUnit: cand.siUnit,
          direction: cand.direction,
          viOriginal: cand.criterion.vi,
          viSi: roundClean(cand.viSi),
          lowerBoundSi: cand.lowerSi !== null ? roundClean(cand.lowerSi) : null,
          upperBoundSi: cand.upperSi !== null ? roundClean(cand.upperSi) : null,
          isWinner: cand.pack.manifest.cartridgeId === winner.pack.manifest.cartridgeId,
        }),
      );

      resolvedCriteria.push(
        Object.freeze({
          semanticKey,
          criterion: Object.freeze({ ...winner.criterion }),
          siUnit: winner.siUnit,
          effectiveViSi: roundClean(winner.viSi),
          effectiveLowerSi: winner.lowerSi !== null ? roundClean(winner.lowerSi) : null,
          effectiveUpperSi: winner.upperSi !== null ? roundClean(winner.upperSi) : null,
          winningCartridgeId: winner.pack.manifest.cartridgeId,
          winningCartridgeSha256: winner.pack.digests['sha-256'],
          winningCitation: formatCitation(winner.criterion, winner.pack.manifest),
          winningOfficialGazetteRef: winner.pack.manifest.officialGazetteRef ?? null,
          comparisonTrail: Object.freeze(trail),
        }),
      );
      continue;
    }

    // Strategy: 'strictest_pareto' (Dynamic Pareto Mundial)
    const hasLower = candidates.some((c) => c.direction === 'lower_min' || c.direction === 'bilateral_interval');
    const hasUpper = candidates.some((c) => c.direction === 'upper_max' || c.direction === 'bilateral_interval');
    const isBilateral =
      candidates.some((c) => c.direction === 'bilateral_interval') || (hasLower && hasUpper);

    if (isBilateral) {
      let lowerWinner: CandidateEntry | null = null;
      let upperWinner: CandidateEntry | null = null;
      let maxLowerSi = Number.NEGATIVE_INFINITY;
      let minUpperSi = Number.POSITIVE_INFINITY;
      let maxAlertLowerSi = Number.NEGATIVE_INFINITY;
      let minAlertUpperSi = Number.POSITIVE_INFINITY;

      for (const cand of candidates) {
        if (cand.lowerSi !== null) {
          if (
            lowerWinner === null ||
            cand.lowerSi > maxLowerSi ||
            (cand.lowerSi === maxLowerSi && comparePrecedenceDesc(cand.pack.manifest, lowerWinner.pack.manifest) < 0)
          ) {
            maxLowerSi = cand.lowerSi;
            lowerWinner = cand;
          }
        }
        if (cand.upperSi !== null) {
          if (
            upperWinner === null ||
            cand.upperSi < minUpperSi ||
            (cand.upperSi === minUpperSi && comparePrecedenceDesc(cand.pack.manifest, upperWinner.pack.manifest) < 0)
          ) {
            minUpperSi = cand.upperSi;
            upperWinner = cand;
          }
        }
        if (cand.alertLowerSi !== null && cand.alertLowerSi > maxAlertLowerSi) {
          maxAlertLowerSi = cand.alertLowerSi;
        }
        if (cand.alertUpperSi !== null && cand.alertUpperSi < minAlertUpperSi) {
          minAlertUpperSi = cand.alertUpperSi;
        }
      }

      if (lowerWinner !== null && upperWinner !== null && maxLowerSi > minUpperSi) {
        paretoConflicts.push(
          Object.freeze({
            semanticKey,
            reason: 'EMPTY_BILATERAL_INTERSECTION',
            details: `Interseção Pareto vazia para "${semanticKey}": limite inferior ${roundClean(maxLowerSi)} ${first.siUnit} (${lowerWinner.pack.manifest.cartridgeId}) > limite superior ${roundClean(minUpperSi)} ${first.siUnit} (${upperWinner.pack.manifest.cartridgeId}).`,
            conflictingCartridgeIds: Object.freeze(
              [...new Set([lowerWinner.pack.manifest.cartridgeId, upperWinner.pack.manifest.cartridgeId])].sort((a, b) =>
                a.localeCompare(b),
              ),
            ),
          }),
        );
        continue;
      }

      const primaryWinner = upperWinner ?? lowerWinner ?? first;
      const displayUnit = primaryWinner.criterion.unit;
      const effLowerDisplay =
        lowerWinner !== null
          ? fromSiNumeric(maxLowerSi, first.siUnit, displayUnit, first.registeredUnit)
          : null;
      const effUpperDisplay =
        upperWinner !== null
          ? fromSiNumeric(minUpperSi, first.siUnit, displayUnit, first.registeredUnit)
          : null;
      const effAlertLowerDisplay = Number.isFinite(maxAlertLowerSi)
        ? fromSiNumeric(maxAlertLowerSi, first.siUnit, displayUnit, first.registeredUnit)
        : null;
      const effAlertUpperDisplay = Number.isFinite(minAlertUpperSi)
        ? fromSiNumeric(minAlertUpperSi, first.siUnit, displayUnit, first.registeredUnit)
        : null;

      const combinedCitation =
        lowerWinner !== null &&
        upperWinner !== null &&
        lowerWinner.pack.manifest.cartridgeId !== upperWinner.pack.manifest.cartridgeId
          ? `Pareto Bilateral: [${formatCitation(lowerWinner.criterion, lowerWinner.pack.manifest)} .. ${formatCitation(upperWinner.criterion, upperWinner.pack.manifest)}]`
          : formatCitation(primaryWinner.criterion, primaryWinner.pack.manifest);

      const effectiveCriterion: NormativeCriterion = Object.freeze({
        substanceKey: primaryWinner.criterion.substanceKey,
        substanceName: primaryWinner.criterion.substanceName,
        casNumber: primaryWinner.criterion.casNumber,
        matrix: primaryWinner.criterion.matrix,
        unit: displayUnit,
        vr: primaryWinner.criterion.vr,
        vp: effAlertUpperDisplay,
        vi: effUpperDisplay ?? effLowerDisplay ?? primaryWinner.criterion.vi,
        thresholdDirection: 'bilateral_interval',
        lowerBound: effLowerDisplay,
        upperBound: effUpperDisplay,
        ...(effAlertLowerDisplay !== null ? { alertLowerBound: effAlertLowerDisplay } : {}),
        ...(effAlertUpperDisplay !== null ? { alertUpperBound: effAlertUpperDisplay } : {}),
        normativeSource: combinedCitation,
      });

      const lowerWinnerId = lowerWinner?.pack.manifest.cartridgeId ?? null;
      const upperWinnerId = upperWinner?.pack.manifest.cartridgeId ?? null;
      const trail: RulePackCriterionCandidateTrail[] = candidates.map((cand) =>
        Object.freeze({
          cartridgeId: cand.pack.manifest.cartridgeId,
          cartridgeSha256: cand.pack.digests['sha-256'],
          namespace: cand.pack.manifest.namespace,
          scope: cand.pack.manifest.scope,
          priority: cand.pack.manifest.priority,
          officialGazetteRef: cand.pack.manifest.officialGazetteRef ?? null,
          normativeSource: cand.criterion.normativeSource,
          originalUnit: cand.criterion.unit,
          siUnit: cand.siUnit,
          direction: cand.direction,
          viOriginal: cand.criterion.vi,
          viSi: roundClean(cand.viSi),
          lowerBoundSi: cand.lowerSi !== null ? roundClean(cand.lowerSi) : null,
          upperBoundSi: cand.upperSi !== null ? roundClean(cand.upperSi) : null,
          isWinner:
            cand.pack.manifest.cartridgeId === lowerWinnerId ||
            cand.pack.manifest.cartridgeId === upperWinnerId,
        }),
      );

      resolvedCriteria.push(
        Object.freeze({
          semanticKey,
          criterion: effectiveCriterion,
          siUnit: first.siUnit,
          effectiveViSi: roundClean(upperWinner !== null ? minUpperSi : maxLowerSi),
          effectiveLowerSi: lowerWinner !== null ? roundClean(maxLowerSi) : null,
          effectiveUpperSi: upperWinner !== null ? roundClean(minUpperSi) : null,
          winningCartridgeId: primaryWinner.pack.manifest.cartridgeId,
          winningCartridgeSha256: primaryWinner.pack.digests['sha-256'],
          winningCitation: combinedCitation,
          winningOfficialGazetteRef: primaryWinner.pack.manifest.officialGazetteRef ?? null,
          ...(lowerWinner !== null
            ? { lowerBoundWinningCartridgeSha256: lowerWinner.pack.digests['sha-256'] }
            : {}),
          ...(upperWinner !== null
            ? { upperBoundWinningCartridgeSha256: upperWinner.pack.digests['sha-256'] }
            : {}),
          comparisonTrail: Object.freeze(trail),
        }),
      );
      continue;
    }

    if (hasLower) {
      // lower_min: strictest = MAX(lower_si)
      let winner = first;
      let bestLowerSi = first.lowerSi ?? first.viSi;
      let bestAlertLowerSi: number | null = first.alertLowerSi ?? first.vpSi;

      for (let i = 1; i < candidates.length; i += 1) {
        const cand = candidates[i]!;
        const candLower = cand.lowerSi ?? cand.viSi;
        if (
          candLower > bestLowerSi ||
          (candLower === bestLowerSi && comparePrecedenceDesc(cand.pack.manifest, winner.pack.manifest) < 0)
        ) {
          bestLowerSi = candLower;
          winner = cand;
        }
        const candAlert = cand.alertLowerSi ?? cand.vpSi;
        if (candAlert !== null && (bestAlertLowerSi === null || candAlert > bestAlertLowerSi)) {
          bestAlertLowerSi = candAlert;
        }
      }

      const displayUnit = winner.criterion.unit;
      const effLowerDisplay = fromSiNumeric(bestLowerSi, first.siUnit, displayUnit, first.registeredUnit);
      const effAlertDisplay =
        bestAlertLowerSi !== null
          ? fromSiNumeric(bestAlertLowerSi, first.siUnit, displayUnit, first.registeredUnit)
          : null;
      const citation = formatCitation(winner.criterion, winner.pack.manifest);

      const effectiveCriterion: NormativeCriterion = Object.freeze({
        substanceKey: winner.criterion.substanceKey,
        substanceName: winner.criterion.substanceName,
        casNumber: winner.criterion.casNumber,
        matrix: winner.criterion.matrix,
        unit: displayUnit,
        vr: winner.criterion.vr,
        vp: effAlertDisplay,
        vi: effLowerDisplay,
        thresholdDirection: 'lower_min',
        lowerBound: effLowerDisplay,
        ...(effAlertDisplay !== null ? { alertLowerBound: effAlertDisplay } : {}),
        normativeSource: citation,
      });

      const trail: RulePackCriterionCandidateTrail[] = candidates.map((cand) =>
        Object.freeze({
          cartridgeId: cand.pack.manifest.cartridgeId,
          cartridgeSha256: cand.pack.digests['sha-256'],
          namespace: cand.pack.manifest.namespace,
          scope: cand.pack.manifest.scope,
          priority: cand.pack.manifest.priority,
          officialGazetteRef: cand.pack.manifest.officialGazetteRef ?? null,
          normativeSource: cand.criterion.normativeSource,
          originalUnit: cand.criterion.unit,
          siUnit: cand.siUnit,
          direction: cand.direction,
          viOriginal: cand.criterion.vi,
          viSi: roundClean(cand.viSi),
          lowerBoundSi: cand.lowerSi !== null ? roundClean(cand.lowerSi) : null,
          upperBoundSi: cand.upperSi !== null ? roundClean(cand.upperSi) : null,
          isWinner: cand.pack.manifest.cartridgeId === winner.pack.manifest.cartridgeId,
        }),
      );

      resolvedCriteria.push(
        Object.freeze({
          semanticKey,
          criterion: effectiveCriterion,
          siUnit: first.siUnit,
          effectiveViSi: roundClean(bestLowerSi),
          effectiveLowerSi: roundClean(bestLowerSi),
          effectiveUpperSi: null,
          winningCartridgeId: winner.pack.manifest.cartridgeId,
          winningCartridgeSha256: winner.pack.digests['sha-256'],
          winningCitation: citation,
          winningOfficialGazetteRef: winner.pack.manifest.officialGazetteRef ?? null,
          lowerBoundWinningCartridgeSha256: winner.pack.digests['sha-256'],
          comparisonTrail: Object.freeze(trail),
        }),
      );
      continue;
    }

    // upper_max: strictest = MIN(upper_si)
    let winner = first;
    let bestUpperSi = first.upperSi ?? first.viSi;
    let bestAlertUpperSi: number | null = first.alertUpperSi ?? first.vpSi;

    for (let i = 1; i < candidates.length; i += 1) {
      const cand = candidates[i]!;
      const candUpper = cand.upperSi ?? cand.viSi;
      if (
        candUpper < bestUpperSi ||
        (candUpper === bestUpperSi && comparePrecedenceDesc(cand.pack.manifest, winner.pack.manifest) < 0)
      ) {
        bestUpperSi = candUpper;
        winner = cand;
      }
      const candAlert = cand.alertUpperSi ?? cand.vpSi;
      if (candAlert !== null && (bestAlertUpperSi === null || candAlert < bestAlertUpperSi)) {
        bestAlertUpperSi = candAlert;
      }
    }

    const displayUnit = winner.criterion.unit;
    const effUpperDisplay = fromSiNumeric(bestUpperSi, first.siUnit, displayUnit, first.registeredUnit);
    const effVpDisplay =
      bestAlertUpperSi !== null
        ? fromSiNumeric(bestAlertUpperSi, first.siUnit, displayUnit, first.registeredUnit)
        : null;
    const citation = formatCitation(winner.criterion, winner.pack.manifest);

    const effectiveCriterion: NormativeCriterion = Object.freeze({
      substanceKey: winner.criterion.substanceKey,
      substanceName: winner.criterion.substanceName,
      casNumber: winner.criterion.casNumber,
      matrix: winner.criterion.matrix,
      unit: displayUnit,
      vr: winner.criterion.vr,
      vp: effVpDisplay,
      vi: effUpperDisplay,
      thresholdDirection: 'upper_max',
      upperBound: effUpperDisplay,
      ...(effVpDisplay !== null ? { alertUpperBound: effVpDisplay } : {}),
      normativeSource: citation,
    });

    const trail: RulePackCriterionCandidateTrail[] = candidates.map((cand) =>
      Object.freeze({
        cartridgeId: cand.pack.manifest.cartridgeId,
        cartridgeSha256: cand.pack.digests['sha-256'],
        namespace: cand.pack.manifest.namespace,
        scope: cand.pack.manifest.scope,
        priority: cand.pack.manifest.priority,
        officialGazetteRef: cand.pack.manifest.officialGazetteRef ?? null,
        normativeSource: cand.criterion.normativeSource,
        originalUnit: cand.criterion.unit,
        siUnit: cand.siUnit,
        direction: cand.direction,
        viOriginal: cand.criterion.vi,
        viSi: roundClean(cand.viSi),
        lowerBoundSi: cand.lowerSi !== null ? roundClean(cand.lowerSi) : null,
        upperBoundSi: cand.upperSi !== null ? roundClean(cand.upperSi) : null,
        isWinner: cand.pack.manifest.cartridgeId === winner.pack.manifest.cartridgeId,
      }),
    );

    resolvedCriteria.push(
      Object.freeze({
        semanticKey,
        criterion: effectiveCriterion,
        siUnit: first.siUnit,
        effectiveViSi: roundClean(bestUpperSi),
        effectiveLowerSi: null,
        effectiveUpperSi: roundClean(bestUpperSi),
        winningCartridgeId: winner.pack.manifest.cartridgeId,
        winningCartridgeSha256: winner.pack.digests['sha-256'],
        winningCitation: citation,
        winningOfficialGazetteRef: winner.pack.manifest.officialGazetteRef ?? null,
        upperBoundWinningCartridgeSha256: winner.pack.digests['sha-256'],
        comparisonTrail: Object.freeze(trail),
      }),
    );
  }

  // Merge triggers additively (deduplicated by triggerId + parameterKey + threshold + unit)
  const triggerMap = new Map<string, MergedRulePackTrigger>();
  for (const pack of effectivePacks) {
    for (const trg of pack.payload.triggers) {
      const key = `${trg.triggerId.trim().toLowerCase()}::${trg.parameterKey.trim().toLowerCase()}::${trg.operator}::${String(trg.threshold)}::${trg.unit.trim().toLowerCase()}`;
      if (!triggerMap.has(key)) {
        triggerMap.set(
          key,
          Object.freeze({
            ...trg,
            sourceCartridgeId: pack.manifest.cartridgeId,
            sourceCartridgeSha256: pack.digests['sha-256'],
          }),
        );
      }
    }
  }

  const failClosed = paretoConflicts.length > 0;
  const finalResolved = failClosed
    ? Object.freeze([] as readonly ResolvedEnvelopeCriterion[])
    : Object.freeze(resolvedCriteria);
  const effectiveNormativeCriteria = failClosed
    ? Object.freeze([] as readonly NormativeCriterion[])
    : Object.freeze(resolvedCriteria.map((entry) => entry.criterion));

  return Object.freeze({
    ok: !failClosed,
    strategy,
    asOfUtc,
    failClosedAbstain: failClosed,
    stackResolution,
    paretoConflicts: Object.freeze(paretoConflicts),
    resolvedCriteria: finalResolved,
    effectiveNormativeCriteria,
    mergedTriggers: Object.freeze([...triggerMap.values()]),
    activeCartridgeIds: Object.freeze(effectivePacks.map((p) => p.manifest.cartridgeId)),
    excludedExpiredOrFutureIds: stackResolution.excludedExpiredOrFutureIds,
  });
}

export function hasSyntheticDemoContamination(
  snapshot: TwinProjectSnapshot,
): SyntheticContaminationReport {
  const reasons: string[] = [];
  let syntheticCount = 0;

  if (snapshot.epistemicClass === 'SANDBOX_DEMO') {
    reasons.push(
      'SNAPSHOT_EPIS_CLASS_SANDBOX_DEMO: Snapshot classificado como SANDBOX_DEMO (demonstração fictícia; converta em projeto real limpo antes de selar).',
    );
  }

  const syntheticElements = snapshot.elements.filter((el) => el.dataOrigin === 'synthetic_demo').length;
  if (syntheticElements > 0) {
    syntheticCount += syntheticElements;
    reasons.push(`SYNTHETIC_DEMO_ELEMENTS(${syntheticElements}): ${syntheticElements} elemento(s) 3D marcado(s) como synthetic_demo.`);
  }

  const syntheticObs = snapshot.observations.filter((obs) => obs.dataOrigin === 'synthetic_demo').length;
  if (syntheticObs > 0) {
    syntheticCount += syntheticObs;
    reasons.push(`SYNTHETIC_DEMO_OBSERVATIONS(${syntheticObs}): ${syntheticObs} observação(ões) analítica(s) marcada(s) como synthetic_demo.`);
  }

  const syntheticCond = snapshot.conditions.filter((cond) => cond.dataOrigin === 'synthetic_demo').length;
  if (syntheticCond > 0) {
    syntheticCount += syntheticCond;
    reasons.push(`SYNTHETIC_DEMO_CONDITIONS(${syntheticCond}): ${syntheticCond} condicionante(s) marcada(s) como synthetic_demo.`);
  }

  const syntheticGhg = snapshot.ghgInputs.filter((ghg) => ghg.dataOrigin === 'synthetic_demo').length;
  if (syntheticGhg > 0) {
    syntheticCount += syntheticGhg;
    reasons.push(`SYNTHETIC_DEMO_GHG_INPUTS(${syntheticGhg}): ${syntheticGhg} entrada(s) GEE marcada(s) como synthetic_demo.`);
  }

  const syntheticLca = snapshot.lcaInputs.filter((lca) => lca.dataOrigin === 'synthetic_demo').length;
  if (syntheticLca > 0) {
    syntheticCount += syntheticLca;
    reasons.push(`SYNTHETIC_DEMO_LCA_INPUTS(${syntheticLca}): ${syntheticLca} etapa(s) ACV marcada(s) como synthetic_demo.`);
  }

  const unverifiedLegacyEntities =
    snapshot.elements.filter((el) => el.dataOrigin === 'unverified_legacy').length +
    snapshot.conditions.filter((cond) => cond.dataOrigin === 'unverified_legacy').length +
    snapshot.ghgInputs.filter((ghg) => ghg.dataOrigin === 'unverified_legacy').length +
    snapshot.lcaInputs.filter((lca) => lca.dataOrigin === 'unverified_legacy').length;
  if (unverifiedLegacyEntities > 0) {
    syntheticCount += unverifiedLegacyEntities;
    reasons.push(
      `UNVERIFIED_LEGACY_ENTITIES(${unverifiedLegacyEntities}): ${unverifiedLegacyEntities} entidade(s) sem proveniência verificada (unverified_legacy).`,
    );
  }

  const unverifiedObs = snapshot.observations.filter(
    (obs) => obs.dataOrigin !== 'synthetic_demo' && !isVerifiedRealOrigin(obs.dataOrigin),
  ).length;
  if (unverifiedObs > 0) {
    syntheticCount += unverifiedObs;
    reasons.push(
      `UNVERIFIED_OBSERVATION_ORIGIN(${unverifiedObs}): ${unverifiedObs} observação(ões) analítica(s) sem proveniência empírica verificada (field_measured | lab_edd_merkle).`,
    );
  }

  return Object.freeze({
    contaminated: snapshot.epistemicClass === 'SANDBOX_DEMO' || syntheticCount > 0,
    syntheticCount,
    reasons: Object.freeze(reasons),
  });
}

function isVerifiedRealOrigin(origin: EntityDataOrigin | undefined): boolean {
  return origin === 'field_measured' || origin === 'lab_edd_merkle';
}

export function stripDemoToCleanBlueprint(
  snapshot: TwinProjectSnapshot,
  options?: StripDemoBlueprintOptions,
): TwinProjectSnapshot {
  const fromSandbox = snapshot.epistemicClass === 'SANDBOX_DEMO';
  const nextProjectId =
    options?.newProjectId?.trim() ||
    (snapshot.projectId.startsWith('real-') ? snapshot.projectId : `real-${snapshot.projectId}`);
  const nextTitle = options?.newTitle?.trim() || snapshot.title;
  const nextUpdatedAtIso = options?.updatedAtIso?.trim() || snapshot.updatedAtIso;

  const cleanElements = Object.freeze(
    snapshot.elements.map((el) =>
      Object.freeze({
        ...el,
        position: Object.freeze({ ...el.position }),
        dimensions: Object.freeze({ ...el.dimensions }),
        attributes: Object.freeze({ ...el.attributes }),
        dataOrigin: (isVerifiedRealOrigin(el.dataOrigin)
          ? el.dataOrigin
          : 'blueprint_scaffold') as EntityDataOrigin,
      }),
    ),
  );

  const shouldKeepRecord = (origin: EntityDataOrigin | undefined): boolean => {
    if (origin === 'synthetic_demo') return false;
    if (fromSandbox) return isVerifiedRealOrigin(origin);
    return true;
  };

  const cleanObservations = Object.freeze(
    snapshot.observations
      .filter((obs) => shouldKeepRecord(obs.dataOrigin))
      .map((obs) => Object.freeze({ ...obs })),
  );
  const cleanConditions = Object.freeze(
    snapshot.conditions
      .filter((cond) => shouldKeepRecord(cond.dataOrigin))
      .map((cond) => Object.freeze({ ...cond })),
  );
  const cleanGhgInputs = Object.freeze(
    snapshot.ghgInputs
      .filter((ghg) => shouldKeepRecord(ghg.dataOrigin))
      .map((ghg) => Object.freeze({ ...ghg })),
  );
  const cleanLcaInputs = Object.freeze(
    snapshot.lcaInputs
      .filter((lca) => shouldKeepRecord(lca.dataOrigin))
      .map((lca) => Object.freeze({ ...lca })),
  );

  return Object.freeze({
    ...snapshot,
    projectId: nextProjectId,
    title: nextTitle,
    updatedAtIso: nextUpdatedAtIso,
    epistemicClass: 'REAL_PROJECT_DRAFT' as SnapshotEpistemicClass,
    promotedFromDemoId: snapshot.promotedFromDemoId ?? snapshot.projectId,
    elements: cleanElements,
    observations: cleanObservations,
    conditions: cleanConditions,
    ghgInputs: cleanGhgInputs,
    lcaInputs: cleanLcaInputs,
  });
}

export function cartridgeToEcbtDependencyRef(
  cartridge: SignedEcbtCartridgeV2,
  adoptedCount: number,
  options?: {
    readonly sourceChannel?: EcbtDependencySourceChannel;
    readonly importedAtIso?: string;
  },
): EcbtDependencyRef | null {
  if (cartridge.manifest.license === 'PROPRIETARY_TENANT') {
    return null;
  }
  if (!OPEN_SOURCE_LICENSES.has(cartridge.manifest.license)) {
    return null;
  }
  const sha = cartridge.digests['sha-256']?.trim().toLowerCase() ?? '';
  if (!SHA256_HEX_64_RE.test(sha)) {
    return null;
  }
  const originator = cartridge.manifest.originatorAccountId?.trim() ?? '';
  if (originator.length === 0) {
    return null;
  }
  if (!Number.isFinite(adoptedCount) || adoptedCount < 1) {
    return null;
  }

  const ref: EcbtDependencyRef = Object.freeze({
    keySha256: sha,
    originatorAccountId: originator,
    title: cartridge.manifest.fallbackTitle,
    license: cartridge.manifest.license,
    sourceChannel: options?.sourceChannel ?? 'library_free',
    elementsAdoptedCount: Math.floor(adoptedCount),
    verifiedFreeOpenSource: true,
    upstreamTag: `${cartridge.manifest.cartridgeId}@${cartridge.manifest.version}`,
    ...(options?.importedAtIso !== undefined ? { importedAtIso: options.importedAtIso } : {}),
  });

  return ref;
}

export function validateCartridgeStructureV2(
  raw: unknown,
  options?: CartridgeAuthorshipClassificationOptions,
): CartridgeValidationResult {
  const errors: string[] = [];

  if (!isPlainRecord(raw)) {
    return Object.freeze({
      ok: false,
      errors: Object.freeze(['CARTRIDGE_ROOT_INVALID: raiz do cartucho deve ser um objeto JSON.']),
    });
  }

  if (hasPrototypePollutionKeys(raw)) {
    return Object.freeze({
      ok: false,
      errors: Object.freeze([
        'CARTRIDGE_PROTOTYPE_POLLUTION: chaves proibidas (__proto__, constructor ou prototype) detectadas.',
      ]),
    });
  }

  if (raw['schemaVersion'] !== ECBT_CARTRIDGE_SCHEMA_V2) {
    errors.push(`CARTRIDGE_SCHEMA_INVALID: esperado schemaVersion "${ECBT_CARTRIDGE_SCHEMA_V2}".`);
  }

  if (raw['canonicalization'] !== 'rfc8785-jcs') {
    errors.push('CARTRIDGE_CANONICALIZATION_INVALID: esperado canonicalization "rfc8785-jcs".');
  }

  const digests = raw['digests'];
  if (!isPlainRecord(digests)) {
    errors.push('CARTRIDGE_DIGESTS_MISSING: bloco digests obrigatório.');
  } else {
    const sha256 = digests['sha-256'];
    const sha3 = digests['sha3-256'];
    if (typeof sha256 !== 'string' || !SHA256_HEX_64_RE.test(sha256)) {
      errors.push('CARTRIDGE_SHA256_INVALID: digests["sha-256"] deve ser 64 caracteres hexadecimais.');
    }
    if (typeof sha3 !== 'string' || !SHA256_HEX_64_RE.test(sha3)) {
      errors.push('CARTRIDGE_SHA3_256_INVALID: digests["sha3-256"] deve ser 64 caracteres hexadecimais.');
    }
  }

  const sig = raw['signature'];
  const sigStatus = raw['signatureStatus'];
  let authorshipStatus: CartridgeAuthorshipStatus = 'integrity_hash_only';
  if (sig === null) {
    if (sigStatus !== 'unsigned_integrity_only') {
      errors.push(
        'CARTRIDGE_SIGNATURE_NULL_WITHOUT_STATUS: signature=null exige signatureStatus="unsigned_integrity_only".',
      );
    }
  } else if (sig !== undefined) {
    if (!isPlainRecord(sig)) {
      errors.push('CARTRIDGE_SIGNATURE_INVALID: signature deve ser um objeto.');
    } else if ('alg' in sig || 'kid' in sig || 'sig' in sig) {
      if (sig['alg'] !== 'ES256') {
        errors.push('CARTRIDGE_SIGNATURE_ALG_INVALID: alg deve ser ES256.');
      }
      if (!isNonEmptyString(sig['kid'])) {
        errors.push('CARTRIDGE_SIGNATURE_KEYID_MISSING: kid obrigatório na assinatura ES256.');
      }
      if (
        !isNonEmptyString(sig['sig']) ||
        !/^[A-Za-z0-9_-]{80,100}$/.test(sig['sig'])
      ) {
        errors.push('CARTRIDGE_SIGNATURE_B64URL_INVALID: sig base64url P-256 inválido.');
      } else if (
        sig['alg'] === 'ES256' &&
        isNonEmptyString(sig['kid'])
      ) {
        const verifiedOfficial =
          options?.cryptographicVerificationPassed === true &&
          options.verifiedOfficialIssuerKid === ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2.kid &&
          sig['kid'].trim() === ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2.kid;
        authorshipStatus = verifiedOfficial
          ? 'official_ecbyts_signed'
          : 'unverified_signature_claim';
      }
    } else {
      if (sig['algorithm'] !== 'ECDSA-P256' && sig['algorithm'] !== 'Ed25519') {
        errors.push('CARTRIDGE_SIGNATURE_ALG_INVALID: algoritmo deve ser ECDSA-P256 ou Ed25519.');
      }
      if (!isNonEmptyString(sig['keyId'])) {
        errors.push('CARTRIDGE_SIGNATURE_KEYID_MISSING: keyId obrigatório na assinatura.');
      }
      if (!isNonEmptyString(sig['signatureHex']) || !HEX_EVEN_RE.test(sig['signatureHex'])) {
        errors.push('CARTRIDGE_SIGNATURE_HEX_INVALID: signatureHex inválido.');
      }
      if (!isNonEmptyString(sig['publicKeyHex']) || !HEX_EVEN_RE.test(sig['publicKeyHex'])) {
        errors.push('CARTRIDGE_SIGNATURE_PUBKEY_INVALID: publicKeyHex inválido.');
      }
      authorshipStatus = 'unverified_signature_claim';
    }
  }

  const manifest = raw['manifest'];
  const payload = raw['payload'];

  if (!isPlainRecord(manifest)) {
    errors.push('CARTRIDGE_MANIFEST_MISSING: bloco manifest obrigatório.');
  }
  if (!isPlainRecord(payload)) {
    errors.push('CARTRIDGE_PAYLOAD_MISSING: bloco payload obrigatório.');
  }

  if (isPlainRecord(manifest) && isPlainRecord(payload)) {
    if (!isNonEmptyString(manifest['cartridgeId'])) errors.push('MANIFEST_CARTRIDGE_ID_MISSING');
    if (!isNonEmptyString(manifest['namespace'])) errors.push('MANIFEST_NAMESPACE_MISSING');
    if (!isNonEmptyString(manifest['version'])) errors.push('MANIFEST_VERSION_MISSING');
    if (
      typeof manifest['scope'] !== 'string' ||
      !VALID_SCOPES.has(manifest['scope'] as CartridgeScopeLevel)
    ) {
      errors.push('MANIFEST_SCOPE_INVALID');
    }
    if (typeof manifest['priority'] !== 'number' || !Number.isFinite(manifest['priority'])) {
      errors.push('MANIFEST_PRIORITY_INVALID');
    }
    if (!isValidIsoTimestamp(manifest['validFromUtc'])) {
      errors.push('MANIFEST_VALID_FROM_UTC_INVALID');
    }
    if (
      manifest['validToUtc'] !== undefined &&
      manifest['validToUtc'] !== null &&
      !isValidIsoTimestamp(manifest['validToUtc'])
    ) {
      errors.push('MANIFEST_VALID_TO_UTC_INVALID');
    }
    if (
      typeof manifest['provenanceTier'] !== 'string' ||
      !VALID_PROVENANCE_TIERS.has(manifest['provenanceTier'] as EpistemicProvenanceTier)
    ) {
      errors.push('MANIFEST_PROVENANCE_TIER_INVALID');
    }
    const kind = manifest['kind'];
    if (typeof kind !== 'string' || !VALID_CARTRIDGE_KINDS.has(kind as CartridgeKind)) {
      errors.push('MANIFEST_KIND_INVALID');
    }
    if (!isNonEmptyString(manifest['titleI18nKey'])) errors.push('MANIFEST_TITLE_I18N_KEY_MISSING');
    if (!isNonEmptyString(manifest['fallbackTitle'])) errors.push('MANIFEST_FALLBACK_TITLE_MISSING');
    if (
      typeof manifest['trustTier'] !== 'string' ||
      !VALID_TRUST_TIERS.has(manifest['trustTier'] as CartridgeTrustTier)
    ) {
      errors.push('MANIFEST_TRUST_TIER_INVALID');
    }
    if (
      typeof manifest['license'] !== 'string' ||
      !VALID_LICENSES.has(manifest['license'] as CartridgeLicense)
    ) {
      errors.push('MANIFEST_LICENSE_INVALID');
    }
    if (!isNonEmptyString(manifest['originatorAccountId'])) {
      errors.push('MANIFEST_ORIGINATOR_ACCOUNT_ID_MISSING');
    }
    if (!Array.isArray(manifest['tags'])) {
      errors.push('MANIFEST_TAGS_INVALID');
    }

    if (payload['kind'] !== kind) {
      errors.push('CARTRIDGE_KIND_MISMATCH: payload.kind deve coincidir com manifest.kind.');
    }

    if (kind === 'domain_blueprint') {
      for (const forbiddenKey of FORBIDDEN_BLUEPRINT_MEASUREMENT_KEYS) {
        if (Object.prototype.hasOwnProperty.call(payload, forbiddenKey)) {
          errors.push(
            `BLUEPRINT_MEASUREMENT_FORBIDDEN: DomainBlueprint jamais pode conter "${forbiddenKey}" (medições/laudos sintéticos são proibidos em blueprints).`,
          );
        }
      }
      if (!isNonEmptyString(payload['sectorCode'])) errors.push('BLUEPRINT_SECTOR_CODE_MISSING');
      if (!isNonEmptyString(payload['macroGroup'])) errors.push('BLUEPRINT_MACRO_GROUP_MISSING');
      if (!isNonEmptyString(payload['defaultTerrainStyle'])) errors.push('BLUEPRINT_TERRAIN_STYLE_MISSING');
      if (!isNonEmptyString(payload['defaultAtmosphere'])) errors.push('BLUEPRINT_ATMOSPHERE_MISSING');
      if (!Array.isArray(payload['layers'])) errors.push('BLUEPRINT_LAYERS_INVALID');
      if (!Array.isArray(payload['archetypes'])) errors.push('BLUEPRINT_ARCHETYPES_INVALID');
      if (!Array.isArray(payload['recommendedRulePackNamespaces'])) {
        errors.push('BLUEPRINT_RECOMMENDED_RULE_PACKS_INVALID');
      }
      if (!Array.isArray(payload['conditionTemplates'])) {
        errors.push('BLUEPRINT_CONDITION_TEMPLATES_INVALID');
      }
    } else if (kind === 'rule_pack') {
      if (!isNonEmptyString(manifest['officialGazetteRef'])) {
        errors.push(
          'RULE_PACK_GAZETTE_REF_REQUIRED: RulePack exige manifest.officialGazetteRef não vazio.',
        );
      }
      if (!isNonEmptyString(payload['jurisdictionIso3166'])) {
        errors.push('RULE_PACK_JURISDICTION_ISO3166_MISSING');
      }
      if (!isNonEmptyString(payload['authorityCode'])) {
        errors.push('RULE_PACK_AUTHORITY_CODE_MISSING');
      }
      if (!Array.isArray(payload['criteria']) || payload['criteria'].length === 0) {
        errors.push('RULE_PACK_CRITERIA_EMPTY: RulePack exige ao menos 1 critério normativo.');
      } else {
        for (let i = 0; i < payload['criteria'].length; i += 1) {
          const item = payload['criteria'][i];
          if (
            !isPlainRecord(item) ||
            !isNonEmptyString(item['substanceKey']) ||
            !isNonEmptyString(item['matrix']) ||
            !isNonEmptyString(item['unit']) ||
            typeof item['vi'] !== 'number' ||
            !Number.isFinite(item['vi']) ||
            !isNonEmptyString(item['normativeSource'])
          ) {
            errors.push(`RULE_PACK_CRITERION_INVALID[${i}]`);
          }
        }
      }
      if (!Array.isArray(payload['triggers'])) {
        errors.push('RULE_PACK_TRIGGERS_INVALID');
      }
    } else if (kind === 'valuation_schedule') {
      if (
        typeof payload['currencyCode'] !== 'string' ||
        !ISO4217_RE.test(payload['currencyCode'].trim())
      ) {
        errors.push('VALUATION_CURRENCY_CODE_INVALID');
      }
      if (!isPlainRecord(payload['unitCosts'])) errors.push('VALUATION_UNIT_COSTS_INVALID');
      if (!isPlainRecord(payload['exceedancePenalties'])) {
        errors.push('VALUATION_EXCEEDANCE_PENALTIES_INVALID');
      }
      if (
        typeof payload['shadowVetoPct'] !== 'number' ||
        !Number.isFinite(payload['shadowVetoPct']) ||
        payload['shadowVetoPct'] < 0 ||
        payload['shadowVetoPct'] > 100
      ) {
        errors.push('VALUATION_SHADOW_VETO_PCT_INVALID');
      }
      if (
        typeof payload['carryingCapacityCeilingRatio'] !== 'number' ||
        !Number.isFinite(payload['carryingCapacityCeilingRatio']) ||
        payload['carryingCapacityCeilingRatio'] <= 0
      ) {
        errors.push('VALUATION_CAPACITY_CEILING_INVALID');
      }
    } else if (kind === 'demo_world') {
      if (!isNonEmptyString(payload['baseBlueprintCartridgeId'])) {
        errors.push('DEMO_WORLD_BLUEPRINT_ID_MISSING');
      }
      if (!Array.isArray(payload['attachedRulePackIds'])) {
        errors.push('DEMO_WORLD_RULE_PACK_IDS_INVALID');
      }
      if (!Array.isArray(payload['routeFlows'])) {
        errors.push('DEMO_WORLD_ROUTE_FLOWS_INVALID');
      }
      const snap = payload['snapshot'];
      if (!isPlainRecord(snap)) {
        errors.push('DEMO_WORLD_SNAPSHOT_MISSING');
      } else {
        if (snap['epistemicClass'] !== 'SANDBOX_DEMO') {
          errors.push(
            'DEMO_WORLD_MUST_BE_SANDBOX_DEMO: payload.snapshot.epistemicClass deve ser obrigatoriamente "SANDBOX_DEMO".',
          );
        }
        if (!isNonEmptyString(snap['projectId'])) errors.push('DEMO_WORLD_SNAPSHOT_PROJECT_ID_MISSING');
        if (!Array.isArray(snap['elements'])) errors.push('DEMO_WORLD_SNAPSHOT_ELEMENTS_INVALID');
      }
    } else if (kind === 'solver_pack') {
      if (manifest['provenanceTier'] === 'PROSE') {
        errors.push(
          'SOLVER_PACK_PROSE_FORBIDDEN: SolverPack numérico rejeita provenanceTier "PROSE" (exige CHECKED ou GROUNDED).',
        );
      }
      if (!Array.isArray(payload['solvers']) || payload['solvers'].length === 0) {
        errors.push('SOLVER_PACK_SOLVERS_EMPTY: SolverPack exige ao menos 1 solver declarativo.');
      } else {
        for (let i = 0; i < payload['solvers'].length; i += 1) {
          const item = payload['solvers'][i];
          if (
            !isPlainRecord(item) ||
            !isNonEmptyString(item['solverId']) ||
            !isNonEmptyString(item['slug']) ||
            !isNonEmptyString(item['version']) ||
            !isNonEmptyString(item['sectorCode']) ||
            !isNonEmptyString(item['titlePtBr']) ||
            !isNonEmptyString(item['primaryNormCitation']) ||
            !isNonEmptyString(item['formulaPlainText'])
          ) {
            errors.push(`SOLVER_PACK_DESCRIPTOR_INVALID[${i}]`);
          } else if (item['provenanceTier'] !== 'CHECKED' && item['provenanceTier'] !== 'GROUNDED') {
            errors.push(`SOLVER_PACK_PROSE_FORBIDDEN[${i}]`);
          }
        }
      }
    }
  }

  if (errors.length > 0) {
    return Object.freeze({
      ok: false,
      errors: Object.freeze(errors),
    });
  }

  return Object.freeze({
    ok: true,
    errors: Object.freeze([]),
    authorshipStatus,
    cartridge: raw as unknown as SignedEcbtCartridgeV2,
  });
}
