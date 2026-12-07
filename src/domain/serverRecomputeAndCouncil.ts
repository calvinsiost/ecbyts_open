// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-056).

export const PUBLIC_VISIBILITY_MODE = 'PUBLIC_VISIBLE' as const;

export type SealRecomputeVisibilityMode = typeof PUBLIC_VISIBILITY_MODE;

export type SealRecomputeVerdictStatus =
  | 'VERIFIED_MATCH'
  | 'MISMATCH_TAMPERED'
  | 'UNVERIFIABLE_INCOMPLETE';

export type PublicBadgeTone = 'green' | 'red' | 'amber';

export type RecomputeFieldName =
  | 'snapshotDigestSha256'
  | 'ecbtScoreBrl'
  | 'eisVetoed'
  | 'eisScore'
  | 'shadowFraction'
  | 'exceedanceCount';

export type RecomputeFieldSeverity = 'MATCH' | 'CRITICAL_MISMATCH';

export interface RecomputeTolerances {
  readonly brlTolerance: number;
  readonly eisTolerance: number;
  readonly shadowTolerance: number;
  readonly exceedanceTolerance: number;
}

export const DEFAULT_RECOMPUTE_TOLERANCES: RecomputeTolerances = {
  brlTolerance: 0.01,
  eisTolerance: 0.01,
  shadowTolerance: 1e-6,
  exceedanceTolerance: 0,
};

export interface SubmittedSealClaim {
  readonly sealId: string;
  readonly snapshotDigestSha256: string;
  readonly claimedEcbtScoreBrl: number;
  readonly claimedEisScore: number;
  readonly claimedEisVetoed: boolean;
  readonly claimedShadowFraction: number;
  readonly claimedExceedanceCount: number;
  readonly claimedAtIso: string;
}

export interface RecomputeObservationInput {
  readonly parameter: string;
  readonly value: number;
  readonly limit: number;
  readonly isCensored?: boolean;
}

export interface EisAxisRecomputeInput {
  readonly tAxis: number;
  readonly aAxis: number;
  readonly weightedGeometricScore: number;
}

export interface IndependentRecomputeInputs {
  readonly canonicalSnapshotText: string;
  readonly assetsBrl: number;
  readonly liabilitiesBrl: number;
  readonly finesBrl: number;
  readonly shadowContingencyBrl: number;
  readonly eisAxes: EisAxisRecomputeInput;
  readonly totalSpatialTiles: number;
  readonly shadowSpatialTiles: number;
  readonly observations: readonly RecomputeObservationInput[];
  readonly recomputedAtIso: string;
}

export interface RecomputeFieldDiff {
  readonly field: RecomputeFieldName;
  readonly claimed: string | number | boolean;
  readonly recomputed: string | number | boolean;
  readonly delta: number | null;
  readonly tolerance: number | null;
  readonly severity: RecomputeFieldSeverity;
}

export interface RecomputedSealMetrics {
  readonly snapshotDigestSha256: string;
  readonly ecbtScoreBrl: number;
  readonly eisScore: number;
  readonly eisVetoed: boolean;
  readonly shadowFraction: number;
  readonly exceedanceCount: number;
  readonly censoredObservationCount: number;
  readonly evaluatedObservationCount: number;
}

export interface PublicSealRecomputeVerdict {
  readonly sealId: string;
  readonly verdict: SealRecomputeVerdictStatus;
  readonly visibilityMode: SealRecomputeVisibilityMode;
  readonly publicBadgeTone: PublicBadgeTone;
  readonly claimedAtIso: string;
  readonly recomputedAtIso: string;
  readonly mismatchCount: number;
  readonly incompletenessReasons: readonly string[];
  readonly fieldDiffs: readonly RecomputeFieldDiff[];
  readonly recomputedMetrics: RecomputedSealMetrics;
  readonly verdictSummary: string;
  readonly verdictDigestSha256: string;
}

export const BRAZILIAN_UF_CODES = [
  'AC',
  'AL',
  'AM',
  'AP',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MG',
  'MS',
  'MT',
  'PA',
  'PB',
  'PE',
  'PI',
  'PR',
  'RJ',
  'RN',
  'RO',
  'RR',
  'RS',
  'SC',
  'SE',
  'SP',
  'TO',
] as const;

export type BrazilianUfCode = (typeof BRAZILIAN_UF_CODES)[number];

export const PROFESSIONAL_COUNCIL_CODES = [
  'CREA',
  'CRQ',
  'CRBio',
  'CAU',
  'CFT',
  'CRMV',
] as const;

export type ProfessionalCouncilCode = (typeof PROFESSIONAL_COUNCIL_CODES)[number];

export const RESPONSIBILITY_DOCUMENT_KINDS = [
  'ART',
  'TRT',
  'RRT',
  'AFT',
  'CRQ_AT',
] as const;

export type ResponsibilityDocumentKind = (typeof RESPONSIBILITY_DOCUMENT_KINDS)[number];

export type CouncilRegistrationStatus = 'ACTIVE' | 'SUSPENDED' | 'CANCELLED' | 'EXPIRED';

export const TECHNICAL_PROJECT_DOMAINS = [
  'gac_hydrogeology',
  'chemical_lab',
  'forestry_ecology',
  'architecture_urban',
  'mining_geotech',
  'ohs_safety',
  'ghg_lca',
] as const;

export type TechnicalProjectDomain = (typeof TECHNICAL_PROJECT_DOMAINS)[number];

export const COUNCIL_ALLOWED_DOCUMENTS: Readonly<
  Record<ProfessionalCouncilCode, readonly ResponsibilityDocumentKind[]>
> = {
  CREA: ['ART'],
  CRQ: ['ART', 'CRQ_AT'],
  CRBio: ['ART'],
  CAU: ['RRT'],
  CFT: ['TRT'],
  CRMV: ['ART'],
};

export const COUNCIL_EXPECTED_DOMAINS: Readonly<
  Record<ProfessionalCouncilCode, readonly TechnicalProjectDomain[]>
> = {
  CREA: [
    'gac_hydrogeology',
    'mining_geotech',
    'ohs_safety',
    'ghg_lca',
    'forestry_ecology',
    'chemical_lab',
  ],
  CRQ: ['chemical_lab', 'gac_hydrogeology', 'ghg_lca'],
  CRBio: ['forestry_ecology', 'gac_hydrogeology', 'ghg_lca'],
  CAU: ['architecture_urban'],
  CFT: ['ohs_safety', 'chemical_lab', 'mining_geotech'],
  CRMV: ['forestry_ecology'],
};

export type CouncilVerificationLevel =
  | 'EXTERNAL_REGISTRY_CONFIRMED'
  | 'LOCAL_STRUCTURAL_ONLY'
  | 'REJECTED';

export type ExternalLookupStatus =
  | 'CONFIRMED_ACTIVE'
  | 'NOT_FOUND'
  | 'REVOKED_OR_INACTIVE'
  | 'UNAVAILABLE';

export type ExternalConfirmationStatus =
  | 'NOT_CONSULTED'
  | ExternalLookupStatus
  | 'LOOKUP_ERROR';

export interface CouncilRegistryLookupResponse {
  readonly status: ExternalLookupStatus;
  readonly registrySource: string;
  readonly checkedAtIso: string;
  readonly externalReferenceId?: string;
  readonly details?: string;
}

export interface CouncilRegistryLookupPort {
  lookupCredential(
    council: ProfessionalCouncilCode,
    uf: BrazilianUfCode,
    registrationNumber: string,
    documentNumber: string,
  ): Promise<CouncilRegistryLookupResponse> | CouncilRegistryLookupResponse;
}

export interface ProfessionalCouncilCredentialInput {
  readonly professionalName: string;
  readonly council: ProfessionalCouncilCode;
  readonly uf: string;
  readonly registrationNumber: string;
  readonly registrationStatus: CouncilRegistrationStatus;
  readonly documentKind: ResponsibilityDocumentKind;
  readonly documentNumber: string;
  readonly issuedAtIso: string;
  readonly validUntilIso?: string;
  readonly projectDomain: TechnicalProjectDomain;
}

export interface CouncilValidationIssue {
  readonly code: string;
  readonly severity: 'BLOCKING' | 'ADVISORY';
  readonly field: string;
  readonly message: string;
}

export interface CouncilCredentialValidationResult {
  readonly isValid: boolean;
  readonly verificationLevel: CouncilVerificationLevel;
  readonly externalConfirmationStatus: ExternalConfirmationStatus;
  readonly council: ProfessionalCouncilCode;
  readonly normalizedUf: BrazilianUfCode | null;
  readonly normalizedRegistrationNumber: string;
  readonly documentKind: ResponsibilityDocumentKind;
  readonly normalizedDocumentNumber: string;
  readonly projectDomain: TechnicalProjectDomain;
  readonly blockingIssues: readonly CouncilValidationIssue[];
  readonly advisories: readonly CouncilValidationIssue[];
  readonly externalLookup?: CouncilRegistryLookupResponse;
  readonly honestyDisclosure: string;
}

export interface SealLinkTargetClaim {
  readonly sealId: string;
  readonly snapshotDigestSha256: string;
  readonly claimedAtIso: string;
}

export interface TechnicalResponsibilityAuditResult {
  readonly eligibleForSealEndorsement: boolean;
  readonly verificationLevel: CouncilVerificationLevel;
  readonly claimStandard: 'ISO-14021-Self-Declared';
  readonly sealId: string;
  readonly snapshotDigestSha256: string;
  readonly claimedAtIso: string;
  readonly referenceDateIso: string;
  readonly blockingIssues: readonly CouncilValidationIssue[];
  readonly advisories: readonly CouncilValidationIssue[];
  readonly credentialValidation: CouncilCredentialValidationResult;
  readonly auditDigestSha256: string;
}

const BRAZILIAN_UF_SET: ReadonlySet<string> = new Set<string>(BRAZILIAN_UF_CODES);
const PROFESSIONAL_COUNCIL_SET: ReadonlySet<string> = new Set<string>(PROFESSIONAL_COUNCIL_CODES);
const RESPONSIBILITY_DOCUMENT_SET: ReadonlySet<string> = new Set<string>(
  RESPONSIBILITY_DOCUMENT_KINDS,
);
const SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/;
const PLAUSIBLE_CODE_CHARS_PATTERN = /^[A-Za-z0-9./\-\s]+$/;
const ZERO_ONLY_PATTERN = /^0+$/;

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

function parseIsoTimestampMs(iso: string): number | null {
  if (iso.trim().length === 0) {
    return null;
  }
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? null : parsed;
}

function resolveNonNegativeTolerance(candidate: number | undefined, fallback: number): number {
  if (candidate === undefined || !Number.isFinite(candidate) || candidate < 0) {
    return fallback;
  }
  return candidate;
}

export function canonicalizeJsonForDigest(value: unknown): string {
  if (value === null) {
    return 'null';
  }
  if (typeof value === 'boolean' || typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return 'null';
    }
    return JSON.stringify(normalizeZero(value));
  }
  if (Array.isArray(value)) {
    const serializedItems: string[] = [];
    for (const item of value) {
      serializedItems.push(item === undefined ? 'null' : canonicalizeJsonForDigest(item));
    }
    return `[${serializedItems.join(',')}]`;
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const sortedKeys = Object.keys(record).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const serializedEntries: string[] = [];
    for (const key of sortedKeys) {
      const entryValue = record[key];
      if (entryValue === undefined) {
        continue;
      }
      serializedEntries.push(`${JSON.stringify(key)}:${canonicalizeJsonForDigest(entryValue)}`);
    }
    return `{${serializedEntries.join(',')}}`;
  }
  return 'null';
}

export async function computeSha256Hex(payload: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle === undefined) {
    throw new Error('WEBCRYPTO_SUBTLE_UNAVAILABLE: globalThis.crypto.subtle is required for SHA-256.');
  }
  const encoded = new TextEncoder().encode(payload);
  const concreteBuffer = new ArrayBuffer(encoded.byteLength);
  new Uint8Array(concreteBuffer).set(encoded);
  const digestBuffer = await subtle.digest('SHA-256', concreteBuffer);
  const digestBytes = new Uint8Array(digestBuffer);
  let hex = '';
  for (const byte of digestBytes) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

export async function recomputeSealIntegrityPublic(
  claim: SubmittedSealClaim,
  rawInputs: IndependentRecomputeInputs,
  tolerances?: Partial<RecomputeTolerances>,
): Promise<PublicSealRecomputeVerdict> {
  const resolvedTolerances: RecomputeTolerances = {
    brlTolerance: resolveNonNegativeTolerance(
      tolerances?.brlTolerance,
      DEFAULT_RECOMPUTE_TOLERANCES.brlTolerance,
    ),
    eisTolerance: resolveNonNegativeTolerance(
      tolerances?.eisTolerance,
      DEFAULT_RECOMPUTE_TOLERANCES.eisTolerance,
    ),
    shadowTolerance: resolveNonNegativeTolerance(
      tolerances?.shadowTolerance,
      DEFAULT_RECOMPUTE_TOLERANCES.shadowTolerance,
    ),
    exceedanceTolerance: resolveNonNegativeTolerance(
      tolerances?.exceedanceTolerance,
      DEFAULT_RECOMPUTE_TOLERANCES.exceedanceTolerance,
    ),
  };

  const incompletenessReasons: string[] = [];

  if (claim.sealId.trim().length === 0) {
    incompletenessReasons.push('MISSING_SEAL_ID');
  }
  if (claim.snapshotDigestSha256.trim().length === 0) {
    incompletenessReasons.push('MISSING_CLAIMED_SNAPSHOT_DIGEST');
  }
  if (rawInputs.canonicalSnapshotText.trim().length === 0) {
    incompletenessReasons.push('EMPTY_CANONICAL_SNAPSHOT');
  }
  if (parseIsoTimestampMs(claim.claimedAtIso) === null) {
    incompletenessReasons.push('INVALID_CLAIMED_AT_ISO');
  }
  if (parseIsoTimestampMs(rawInputs.recomputedAtIso) === null) {
    incompletenessReasons.push('INVALID_RECOMPUTED_AT_ISO');
  }
  if (!Number.isFinite(rawInputs.totalSpatialTiles) || rawInputs.totalSpatialTiles <= 0) {
    incompletenessReasons.push('INVALID_SPATIAL_TILE_COUNT');
  }
  if (!Number.isFinite(rawInputs.shadowSpatialTiles) || rawInputs.shadowSpatialTiles < 0) {
    incompletenessReasons.push('INVALID_SHADOW_TILE_COUNT');
  } else if (
    Number.isFinite(rawInputs.totalSpatialTiles) &&
    rawInputs.totalSpatialTiles > 0 &&
    rawInputs.shadowSpatialTiles > rawInputs.totalSpatialTiles
  ) {
    incompletenessReasons.push('SHADOW_TILES_EXCEED_TOTAL');
  }

  const numericInputs: readonly number[] = [
    claim.claimedEcbtScoreBrl,
    claim.claimedEisScore,
    claim.claimedShadowFraction,
    claim.claimedExceedanceCount,
    rawInputs.assetsBrl,
    rawInputs.liabilitiesBrl,
    rawInputs.finesBrl,
    rawInputs.shadowContingencyBrl,
    rawInputs.eisAxes.tAxis,
    rawInputs.eisAxes.aAxis,
    rawInputs.eisAxes.weightedGeometricScore,
  ];
  if (numericInputs.some((value) => !Number.isFinite(value))) {
    incompletenessReasons.push('NON_FINITE_NUMERIC_INPUT');
  }

  let hasInvalidObservation = false;
  for (const obs of rawInputs.observations) {
    if (!Number.isFinite(obs.value) || !Number.isFinite(obs.limit)) {
      hasInvalidObservation = true;
      break;
    }
  }
  if (hasInvalidObservation) {
    incompletenessReasons.push('NON_FINITE_OBSERVATION_VALUE');
  }

  const recomputedEcbtScoreBrl = Number.isFinite(
    rawInputs.assetsBrl -
      rawInputs.liabilitiesBrl -
      rawInputs.finesBrl -
      rawInputs.shadowContingencyBrl,
  )
    ? normalizeZero(
        rawInputs.assetsBrl -
          rawInputs.liabilitiesBrl -
          rawInputs.finesBrl -
          rawInputs.shadowContingencyBrl,
      )
    : 0;

  const recomputedEisVetoed = rawInputs.eisAxes.tAxis <= 2 || rawInputs.eisAxes.aAxis <= 2;
  const recomputedEisScore = recomputedEisVetoed
    ? 0
    : Number.isFinite(rawInputs.eisAxes.weightedGeometricScore)
      ? normalizeZero(rawInputs.eisAxes.weightedGeometricScore)
      : 0;

  const recomputedShadowFraction =
    Number.isFinite(rawInputs.totalSpatialTiles) &&
    rawInputs.totalSpatialTiles > 0 &&
    Number.isFinite(rawInputs.shadowSpatialTiles) &&
    rawInputs.shadowSpatialTiles >= 0
      ? normalizeZero(rawInputs.shadowSpatialTiles / rawInputs.totalSpatialTiles)
      : 0;

  let recomputedExceedanceCount = 0;
  let censoredObservationCount = 0;
  let evaluatedObservationCount = 0;

  for (const obs of rawInputs.observations) {
    if (!Number.isFinite(obs.value) || !Number.isFinite(obs.limit)) {
      continue;
    }
    if (obs.isCensored === true) {
      censoredObservationCount += 1;
      continue;
    }
    evaluatedObservationCount += 1;
    if (obs.value > obs.limit) {
      recomputedExceedanceCount += 1;
    }
  }

  if (incompletenessReasons.length > 0) {
    const partialDigest =
      rawInputs.canonicalSnapshotText.trim().length > 0
        ? await computeSha256Hex(rawInputs.canonicalSnapshotText)
        : '';

    const recomputedMetrics: RecomputedSealMetrics = {
      snapshotDigestSha256: partialDigest,
      ecbtScoreBrl: recomputedEcbtScoreBrl,
      eisScore: recomputedEisScore,
      eisVetoed: recomputedEisVetoed,
      shadowFraction: recomputedShadowFraction,
      exceedanceCount: recomputedExceedanceCount,
      censoredObservationCount,
      evaluatedObservationCount,
    };

    const verdictBody = {
      sealId: claim.sealId.trim(),
      verdict: 'UNVERIFIABLE_INCOMPLETE' as const,
      visibilityMode: PUBLIC_VISIBILITY_MODE,
      publicBadgeTone: 'amber' as const,
      claimedAtIso: claim.claimedAtIso,
      recomputedAtIso: rawInputs.recomputedAtIso,
      mismatchCount: 0,
      incompletenessReasons,
      fieldDiffs: [] as readonly RecomputeFieldDiff[],
      recomputedMetrics,
      verdictSummary: `Public independent recomputation incomplete for ISO 14021 self-declaration (${incompletenessReasons.join(', ')}).`,
    };

    const verdictDigestSha256 = await computeSha256Hex(canonicalizeJsonForDigest(verdictBody));
    return {
      ...verdictBody,
      verdictDigestSha256,
    };
  }

  const recomputedSnapshotDigestSha256 = await computeSha256Hex(rawInputs.canonicalSnapshotText);
  const normalizedClaimedDigest = claim.snapshotDigestSha256.trim().toLowerCase();

  const digestMatches =
    SHA256_HEX_PATTERN.test(normalizedClaimedDigest) &&
    normalizedClaimedDigest === recomputedSnapshotDigestSha256;

  const ecbtDelta = normalizeZero(claim.claimedEcbtScoreBrl - recomputedEcbtScoreBrl);
  const ecbtMatches = Math.abs(ecbtDelta) <= resolvedTolerances.brlTolerance + 1e-9;

  const eisVetoMatches = claim.claimedEisVetoed === recomputedEisVetoed;

  const eisScoreDelta = normalizeZero(claim.claimedEisScore - recomputedEisScore);
  const eisScoreMatches = Math.abs(eisScoreDelta) <= resolvedTolerances.eisTolerance + 1e-9;

  const shadowDelta = normalizeZero(claim.claimedShadowFraction - recomputedShadowFraction);
  const shadowMatches = Math.abs(shadowDelta) <= resolvedTolerances.shadowTolerance + 1e-12;

  const exceedanceDelta = normalizeZero(claim.claimedExceedanceCount - recomputedExceedanceCount);
  const exceedanceMatches =
    Math.abs(exceedanceDelta) <= resolvedTolerances.exceedanceTolerance;

  const fieldDiffs: readonly RecomputeFieldDiff[] = [
    {
      field: 'snapshotDigestSha256',
      claimed: normalizedClaimedDigest,
      recomputed: recomputedSnapshotDigestSha256,
      delta: null,
      tolerance: null,
      severity: digestMatches ? 'MATCH' : 'CRITICAL_MISMATCH',
    },
    {
      field: 'ecbtScoreBrl',
      claimed: claim.claimedEcbtScoreBrl,
      recomputed: recomputedEcbtScoreBrl,
      delta: ecbtDelta,
      tolerance: resolvedTolerances.brlTolerance,
      severity: ecbtMatches ? 'MATCH' : 'CRITICAL_MISMATCH',
    },
    {
      field: 'eisVetoed',
      claimed: claim.claimedEisVetoed,
      recomputed: recomputedEisVetoed,
      delta: null,
      tolerance: null,
      severity: eisVetoMatches ? 'MATCH' : 'CRITICAL_MISMATCH',
    },
    {
      field: 'eisScore',
      claimed: claim.claimedEisScore,
      recomputed: recomputedEisScore,
      delta: eisScoreDelta,
      tolerance: resolvedTolerances.eisTolerance,
      severity: eisScoreMatches ? 'MATCH' : 'CRITICAL_MISMATCH',
    },
    {
      field: 'shadowFraction',
      claimed: claim.claimedShadowFraction,
      recomputed: recomputedShadowFraction,
      delta: shadowDelta,
      tolerance: resolvedTolerances.shadowTolerance,
      severity: shadowMatches ? 'MATCH' : 'CRITICAL_MISMATCH',
    },
    {
      field: 'exceedanceCount',
      claimed: claim.claimedExceedanceCount,
      recomputed: recomputedExceedanceCount,
      delta: exceedanceDelta,
      tolerance: resolvedTolerances.exceedanceTolerance,
      severity: exceedanceMatches ? 'MATCH' : 'CRITICAL_MISMATCH',
    },
  ];

  const mismatchedFields = fieldDiffs
    .filter((diff) => diff.severity === 'CRITICAL_MISMATCH')
    .map((diff) => diff.field);

  const mismatchCount = mismatchedFields.length;
  const verdict: SealRecomputeVerdictStatus =
    mismatchCount === 0 ? 'VERIFIED_MATCH' : 'MISMATCH_TAMPERED';
  const publicBadgeTone: PublicBadgeTone = mismatchCount === 0 ? 'green' : 'red';

  const recomputedMetrics: RecomputedSealMetrics = {
    snapshotDigestSha256: recomputedSnapshotDigestSha256,
    ecbtScoreBrl: recomputedEcbtScoreBrl,
    eisScore: recomputedEisScore,
    eisVetoed: recomputedEisVetoed,
    shadowFraction: recomputedShadowFraction,
    exceedanceCount: recomputedExceedanceCount,
    censoredObservationCount,
    evaluatedObservationCount,
  };

  const verdictSummary =
    mismatchCount === 0
      ? `Public independent recomputation matched all 6 integrity fields for ISO 14021 self-declaration seal ${claim.sealId.trim()}.`
      : `Public independent recomputation detected ${mismatchCount} critical discrepancy(ies) on [${mismatchedFields.join(', ')}] for seal ${claim.sealId.trim()}.`;

  const verdictBody = {
    sealId: claim.sealId.trim(),
    verdict,
    visibilityMode: PUBLIC_VISIBILITY_MODE,
    publicBadgeTone,
    claimedAtIso: claim.claimedAtIso,
    recomputedAtIso: rawInputs.recomputedAtIso,
    mismatchCount,
    incompletenessReasons: [] as readonly string[],
    fieldDiffs,
    recomputedMetrics,
    verdictSummary,
  };

  const verdictDigestSha256 = await computeSha256Hex(canonicalizeJsonForDigest(verdictBody));

  return {
    ...verdictBody,
    verdictDigestSha256,
  };
}

export function isValidBrazilianUf(uf: string): uf is BrazilianUfCode {
  return BRAZILIAN_UF_SET.has(uf);
}

export function isCouncilDocumentCompatible(
  council: ProfessionalCouncilCode,
  documentKind: ResponsibilityDocumentKind,
): boolean {
  const allowedDocuments = COUNCIL_ALLOWED_DOCUMENTS[council];
  return allowedDocuments.includes(documentKind);
}

export function normalizeRegistryCodeDigits(rawCode: string): string {
  return rawCode.replace(/\D/g, '');
}

function isSupportedCouncil(value: string): value is ProfessionalCouncilCode {
  return PROFESSIONAL_COUNCIL_SET.has(value);
}

function isSupportedDocumentKind(value: string): value is ResponsibilityDocumentKind {
  return RESPONSIBILITY_DOCUMENT_SET.has(value);
}

export async function validateProfessionalCouncilCredential(
  credential: ProfessionalCouncilCredentialInput,
  referenceDateIso: string,
  externalLookup?: CouncilRegistryLookupPort,
): Promise<CouncilCredentialValidationResult> {
  const blockingIssues: CouncilValidationIssue[] = [];
  const advisories: CouncilValidationIssue[] = [];

  if (credential.professionalName.trim().length === 0) {
    blockingIssues.push({
      code: 'MISSING_PROFESSIONAL_NAME',
      severity: 'BLOCKING',
      field: 'professionalName',
      message: 'Responsible technical professional name is required.',
    });
  }

  const councilSupported = isSupportedCouncil(credential.council);
  if (!councilSupported) {
    blockingIssues.push({
      code: 'UNSUPPORTED_COUNCIL',
      severity: 'BLOCKING',
      field: 'council',
      message: `Council "${String(credential.council)}" is not in the supported registry matrix.`,
    });
  }

  const documentSupported = isSupportedDocumentKind(credential.documentKind);
  if (!documentSupported) {
    blockingIssues.push({
      code: 'UNSUPPORTED_DOCUMENT_KIND',
      severity: 'BLOCKING',
      field: 'documentKind',
      message: `Technical responsibility document kind "${String(credential.documentKind)}" is unsupported.`,
    });
  }

  const upperUf = credential.uf.trim().toUpperCase();
  const normalizedUf: BrazilianUfCode | null = isValidBrazilianUf(upperUf) ? upperUf : null;
  if (normalizedUf === null) {
    blockingIssues.push({
      code: 'INVALID_UF_CODE',
      severity: 'BLOCKING',
      field: 'uf',
      message: `Federative unit "${credential.uf}" is not a valid Brazilian UF code.`,
    });
  }

  const trimmedRegistration = credential.registrationNumber.trim();
  const normalizedRegistrationNumber = normalizeRegistryCodeDigits(trimmedRegistration);
  if (
    trimmedRegistration.length === 0 ||
    !PLAUSIBLE_CODE_CHARS_PATTERN.test(trimmedRegistration) ||
    normalizedRegistrationNumber.length < 4 ||
    normalizedRegistrationNumber.length > 16 ||
    ZERO_ONLY_PATTERN.test(normalizedRegistrationNumber)
  ) {
    blockingIssues.push({
      code: 'INVALID_REGISTRATION_NUMBER',
      severity: 'BLOCKING',
      field: 'registrationNumber',
      message:
        'Council registration number must have plausible alphanumeric formatting and at least 4 non-zero numeric digits.',
    });
  }

  const trimmedDocumentNumber = credential.documentNumber.trim();
  const normalizedDocumentNumber = normalizeRegistryCodeDigits(trimmedDocumentNumber);
  if (
    trimmedDocumentNumber.length === 0 ||
    !PLAUSIBLE_CODE_CHARS_PATTERN.test(trimmedDocumentNumber) ||
    normalizedDocumentNumber.length < 4 ||
    normalizedDocumentNumber.length > 24 ||
    ZERO_ONLY_PATTERN.test(normalizedDocumentNumber)
  ) {
    blockingIssues.push({
      code: 'INVALID_DOCUMENT_NUMBER',
      severity: 'BLOCKING',
      field: 'documentNumber',
      message:
        'Technical responsibility document number must have plausible formatting and at least 4 non-zero numeric digits.',
    });
  }

  if (
    councilSupported &&
    documentSupported &&
    !isCouncilDocumentCompatible(credential.council, credential.documentKind)
  ) {
    const allowed = COUNCIL_ALLOWED_DOCUMENTS[credential.council].join(', ');
    blockingIssues.push({
      code: 'COUNCIL_DOCUMENT_MISMATCH',
      severity: 'BLOCKING',
      field: 'documentKind',
      message: `Council ${credential.council} does not issue ${credential.documentKind}; allowed document(s): ${allowed}.`,
    });
  }

  if (credential.registrationStatus === 'SUSPENDED') {
    blockingIssues.push({
      code: 'REGISTRATION_SUSPENDED',
      severity: 'BLOCKING',
      field: 'registrationStatus',
      message: 'Professional council registration is suspended.',
    });
  } else if (credential.registrationStatus === 'CANCELLED') {
    blockingIssues.push({
      code: 'REGISTRATION_CANCELLED',
      severity: 'BLOCKING',
      field: 'registrationStatus',
      message: 'Professional council registration is cancelled.',
    });
  } else if (credential.registrationStatus === 'EXPIRED') {
    blockingIssues.push({
      code: 'REGISTRATION_EXPIRED',
      severity: 'BLOCKING',
      field: 'registrationStatus',
      message: 'Professional council registration is expired.',
    });
  } else if (credential.registrationStatus !== 'ACTIVE') {
    blockingIssues.push({
      code: 'INVALID_REGISTRATION_STATUS',
      severity: 'BLOCKING',
      field: 'registrationStatus',
      message: `Unrecognized registration status "${String(credential.registrationStatus)}".`,
    });
  }

  const referenceMs = parseIsoTimestampMs(referenceDateIso);
  if (referenceMs === null) {
    blockingIssues.push({
      code: 'INVALID_REFERENCE_DATE',
      severity: 'BLOCKING',
      field: 'referenceDateIso',
      message: `Reference date "${referenceDateIso}" is not a valid ISO-8601 timestamp.`,
    });
  }

  const issuedMs = parseIsoTimestampMs(credential.issuedAtIso);
  if (issuedMs === null) {
    blockingIssues.push({
      code: 'INVALID_DOCUMENT_ISSUE_DATE',
      severity: 'BLOCKING',
      field: 'issuedAtIso',
      message: `Document issue date "${credential.issuedAtIso}" is not a valid ISO-8601 timestamp.`,
    });
  } else if (referenceMs !== null && issuedMs > referenceMs) {
    blockingIssues.push({
      code: 'DOCUMENT_NOT_YET_ISSUED',
      severity: 'BLOCKING',
      field: 'issuedAtIso',
      message: `Technical responsibility document issue date (${credential.issuedAtIso}) is after reference date (${referenceDateIso}).`,
    });
  }

  if (credential.validUntilIso !== undefined && credential.validUntilIso.trim().length > 0) {
    const validUntilMs = parseIsoTimestampMs(credential.validUntilIso);
    if (validUntilMs === null) {
      blockingIssues.push({
        code: 'INVALID_DOCUMENT_EXPIRY_DATE',
        severity: 'BLOCKING',
        field: 'validUntilIso',
        message: `Document expiry date "${credential.validUntilIso}" is not a valid ISO-8601 timestamp.`,
      });
    } else {
      if (issuedMs !== null && validUntilMs < issuedMs) {
        blockingIssues.push({
          code: 'INVALID_DOCUMENT_VALIDITY_WINDOW',
          severity: 'BLOCKING',
          field: 'validUntilIso',
          message: 'Document validUntilIso precedes issuedAtIso.',
        });
      }
      if (referenceMs !== null && referenceMs > validUntilMs) {
        blockingIssues.push({
          code: 'DOCUMENT_EXPIRED',
          severity: 'BLOCKING',
          field: 'validUntilIso',
          message: `Technical responsibility document expired on ${credential.validUntilIso} before reference date ${referenceDateIso}.`,
        });
      }
    }
  }

  if (councilSupported) {
    const expectedDomains = COUNCIL_EXPECTED_DOMAINS[credential.council];
    if (!expectedDomains.includes(credential.projectDomain)) {
      advisories.push({
        code: 'SCOPE_ADVISORY',
        severity: 'ADVISORY',
        field: 'projectDomain',
        message: `Council ${credential.council} is outside the primary attribution map for domain "${credential.projectDomain}"; verify individual professional attribution scope.`,
      });
    }
  }

  if (blockingIssues.length > 0 || normalizedUf === null || !councilSupported) {
    return {
      isValid: false,
      verificationLevel: 'REJECTED',
      externalConfirmationStatus: 'NOT_CONSULTED',
      council: credential.council,
      normalizedUf,
      normalizedRegistrationNumber,
      documentKind: credential.documentKind,
      normalizedDocumentNumber,
      projectDomain: credential.projectDomain,
      blockingIssues,
      advisories,
      honestyDisclosure:
        'Credential rejected during local structural and normative validation; external council registry lookup was not asserted.',
    };
  }

  if (externalLookup === undefined) {
    return {
      isValid: true,
      verificationLevel: 'LOCAL_STRUCTURAL_ONLY',
      externalConfirmationStatus: 'NOT_CONSULTED',
      council: credential.council,
      normalizedUf,
      normalizedRegistrationNumber,
      documentKind: credential.documentKind,
      normalizedDocumentNumber,
      projectDomain: credential.projectDomain,
      blockingIssues,
      advisories,
      honestyDisclosure:
        'Structural format, council-document matrix, active status, and validity window passed locally. No external council registry adapter confirmed this record.',
    };
  }

  let lookupResponse: CouncilRegistryLookupResponse;
  try {
    lookupResponse = await externalLookup.lookupCredential(
      credential.council,
      normalizedUf,
      normalizedRegistrationNumber,
      normalizedDocumentNumber,
    );
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    advisories.push({
      code: 'EXTERNAL_REGISTRY_LOOKUP_FAILED',
      severity: 'ADVISORY',
      field: 'externalLookup',
      message: `External council registry lookup failed (${errorMessage}); result remains LOCAL_STRUCTURAL_ONLY.`,
    });
    return {
      isValid: true,
      verificationLevel: 'LOCAL_STRUCTURAL_ONLY',
      externalConfirmationStatus: 'LOOKUP_ERROR',
      council: credential.council,
      normalizedUf,
      normalizedRegistrationNumber,
      documentKind: credential.documentKind,
      normalizedDocumentNumber,
      projectDomain: credential.projectDomain,
      blockingIssues,
      advisories,
      honestyDisclosure:
        'External council registry adapter threw an error; external confirmation is NOT claimed and status remains LOCAL_STRUCTURAL_ONLY.',
    };
  }

  if (lookupResponse.status === 'CONFIRMED_ACTIVE') {
    return {
      isValid: true,
      verificationLevel: 'EXTERNAL_REGISTRY_CONFIRMED',
      externalConfirmationStatus: 'CONFIRMED_ACTIVE',
      council: credential.council,
      normalizedUf,
      normalizedRegistrationNumber,
      documentKind: credential.documentKind,
      normalizedDocumentNumber,
      projectDomain: credential.projectDomain,
      blockingIssues,
      advisories,
      externalLookup: lookupResponse,
      honestyDisclosure: `Confirmed active via external council registry adapter (${lookupResponse.registrySource}) at ${lookupResponse.checkedAtIso}.`,
    };
  }

  if (lookupResponse.status === 'NOT_FOUND') {
    blockingIssues.push({
      code: 'EXTERNAL_REGISTRY_NOT_FOUND',
      severity: 'BLOCKING',
      field: 'externalLookup',
      message: `External registry (${lookupResponse.registrySource}) reported no matching registration/document record.`,
    });
    return {
      isValid: false,
      verificationLevel: 'REJECTED',
      externalConfirmationStatus: 'NOT_FOUND',
      council: credential.council,
      normalizedUf,
      normalizedRegistrationNumber,
      documentKind: credential.documentKind,
      normalizedDocumentNumber,
      projectDomain: credential.projectDomain,
      blockingIssues,
      advisories,
      externalLookup: lookupResponse,
      honestyDisclosure: `Rejected: external council registry (${lookupResponse.registrySource}) did not find the submitted registration or technical responsibility document.`,
    };
  }

  if (lookupResponse.status === 'REVOKED_OR_INACTIVE') {
    blockingIssues.push({
      code: 'EXTERNAL_REGISTRY_REVOKED_OR_INACTIVE',
      severity: 'BLOCKING',
      field: 'externalLookup',
      message: `External registry (${lookupResponse.registrySource}) reported the registration or document as revoked/inactive.`,
    });
    return {
      isValid: false,
      verificationLevel: 'REJECTED',
      externalConfirmationStatus: 'REVOKED_OR_INACTIVE',
      council: credential.council,
      normalizedUf,
      normalizedRegistrationNumber,
      documentKind: credential.documentKind,
      normalizedDocumentNumber,
      projectDomain: credential.projectDomain,
      blockingIssues,
      advisories,
      externalLookup: lookupResponse,
      honestyDisclosure: `Rejected: external council registry (${lookupResponse.registrySource}) reported revoked or inactive standing.`,
    };
  }

  advisories.push({
    code: 'EXTERNAL_REGISTRY_UNAVAILABLE',
    severity: 'ADVISORY',
    field: 'externalLookup',
    message: `External registry (${lookupResponse.registrySource}) was unavailable; result remains LOCAL_STRUCTURAL_ONLY.`,
  });

  return {
    isValid: true,
    verificationLevel: 'LOCAL_STRUCTURAL_ONLY',
    externalConfirmationStatus: 'UNAVAILABLE',
    council: credential.council,
    normalizedUf,
    normalizedRegistrationNumber,
    documentKind: credential.documentKind,
    normalizedDocumentNumber,
    projectDomain: credential.projectDomain,
    blockingIssues,
    advisories,
    externalLookup: lookupResponse,
    honestyDisclosure: `External registry (${lookupResponse.registrySource}) was unavailable; no external confirmation is claimed.`,
  };
}

export async function verifyTechnicalResponsibilityLink(
  credential: ProfessionalCouncilCredentialInput,
  sealClaim: SealLinkTargetClaim,
  referenceDateIso: string,
  externalLookup?: CouncilRegistryLookupPort,
): Promise<TechnicalResponsibilityAuditResult> {
  const credentialValidation = await validateProfessionalCouncilCredential(
    credential,
    referenceDateIso,
    externalLookup,
  );

  const blockingIssues: CouncilValidationIssue[] = [...credentialValidation.blockingIssues];
  const advisories: CouncilValidationIssue[] = [...credentialValidation.advisories];

  const trimmedSealId = sealClaim.sealId.trim();
  if (trimmedSealId.length === 0) {
    blockingIssues.push({
      code: 'MISSING_SEAL_ID',
      severity: 'BLOCKING',
      field: 'sealClaim.sealId',
      message: 'Target self-declaration sealId is required for technical responsibility linkage.',
    });
  }

  const normalizedSnapshotDigest = sealClaim.snapshotDigestSha256.trim().toLowerCase();
  if (!SHA256_HEX_PATTERN.test(normalizedSnapshotDigest)) {
    blockingIssues.push({
      code: 'INVALID_SEAL_SNAPSHOT_DIGEST',
      severity: 'BLOCKING',
      field: 'sealClaim.snapshotDigestSha256',
      message: 'Target self-declaration snapshotDigestSha256 must be a valid 64-character lowercase SHA-256 hex digest.',
    });
  }

  const claimedAtMs = parseIsoTimestampMs(sealClaim.claimedAtIso);
  if (claimedAtMs === null) {
    blockingIssues.push({
      code: 'INVALID_SEAL_CLAIMED_AT',
      severity: 'BLOCKING',
      field: 'sealClaim.claimedAtIso',
      message: `Target seal claimedAtIso "${sealClaim.claimedAtIso}" is not a valid ISO-8601 timestamp.`,
    });
  } else {
    const validUntilMs =
      credential.validUntilIso !== undefined && credential.validUntilIso.trim().length > 0
        ? parseIsoTimestampMs(credential.validUntilIso)
        : null;
    if (validUntilMs !== null && claimedAtMs > validUntilMs) {
      blockingIssues.push({
        code: 'DOCUMENT_EXPIRED_BEFORE_SEAL_CLAIM',
        severity: 'BLOCKING',
        field: 'validUntilIso',
        message: `Technical responsibility document expired (${credential.validUntilIso}) before seal claim timestamp (${sealClaim.claimedAtIso}).`,
      });
    }

    const issuedMs = parseIsoTimestampMs(credential.issuedAtIso);
    if (issuedMs !== null && issuedMs > claimedAtMs) {
      advisories.push({
        code: 'DOCUMENT_ISSUED_AFTER_SEAL_CLAIM',
        severity: 'ADVISORY',
        field: 'issuedAtIso',
        message: `Technical responsibility document was issued (${credential.issuedAtIso}) after the seal claim timestamp (${sealClaim.claimedAtIso}).`,
      });
    }
  }

  const eligibleForSealEndorsement = blockingIssues.length === 0;
  const verificationLevel: CouncilVerificationLevel = eligibleForSealEndorsement
    ? credentialValidation.verificationLevel
    : 'REJECTED';

  const auditPayload = {
    claimStandard: 'ISO-14021-Self-Declared' as const,
    sealId: trimmedSealId,
    snapshotDigestSha256: normalizedSnapshotDigest,
    claimedAtIso: sealClaim.claimedAtIso,
    referenceDateIso,
    eligibleForSealEndorsement,
    verificationLevel,
    council: credentialValidation.council,
    normalizedUf: credentialValidation.normalizedUf,
    normalizedRegistrationNumber: credentialValidation.normalizedRegistrationNumber,
    documentKind: credentialValidation.documentKind,
    normalizedDocumentNumber: credentialValidation.normalizedDocumentNumber,
    projectDomain: credentialValidation.projectDomain,
    externalConfirmationStatus: credentialValidation.externalConfirmationStatus,
    blockingIssueCodes: blockingIssues.map((issue) => issue.code),
    advisoryCodes: advisories.map((issue) => issue.code),
  };

  const auditDigestSha256 = await computeSha256Hex(canonicalizeJsonForDigest(auditPayload));

  return {
    eligibleForSealEndorsement,
    verificationLevel,
    claimStandard: 'ISO-14021-Self-Declared',
    sealId: trimmedSealId,
    snapshotDigestSha256: normalizedSnapshotDigest,
    claimedAtIso: sealClaim.claimedAtIso,
    referenceDateIso,
    blockingIssues,
    advisories,
    credentialValidation,
    auditDigestSha256,
  };
}
