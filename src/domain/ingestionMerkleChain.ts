// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-004).

import { jcsCanonicalize, sha3_256Hex } from './custodyV2.ts';

export type IngestionSourceKind =
  | 'lims_edd_direct'
  | 'iot_sensor_telemetry'
  | 'field_tablet_sync'
  | 'manual_spreadsheet_import';

export const INGESTION_SOURCE_KINDS: readonly IngestionSourceKind[] = [
  'lims_edd_direct',
  'iot_sensor_telemetry',
  'field_tablet_sync',
  'manual_spreadsheet_import',
];

export type StrictDateFormat =
  | 'ISO_8601_STRICT'
  | 'YYYY-MM-DD'
  | 'DD/MM/YYYY'
  | 'MM/DD/YYYY';

export const STRICT_DATE_FORMATS: readonly StrictDateFormat[] = [
  'ISO_8601_STRICT',
  'YYYY-MM-DD',
  'DD/MM/YYYY',
  'MM/DD/YYYY',
];

// RFC 6962 Section 2.1 empty tree digest: SHA-256("")
export const EMPTY_MERKLE_ROOT_SHA256 =
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

// FIPS 202 empty digest: SHA3-256("")
export const EMPTY_MERKLE_ROOT_SHA3_256 =
  'a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a';

export interface MultiHashDigest256 {
  readonly 'sha-256': string;
  readonly 'sha3-256': string;
}

export type RawSha3EncodingMode = 'utf8-bytes' | 'binary-hex-domain';

export interface RawArtifactInput {
  readonly artifactId: string;
  readonly sourceKind: IngestionSourceKind;
  readonly capturedAtIso: string;
  readonly content: Uint8Array | string;
  readonly mediaType?: string;
  readonly filename?: string;
}

export interface RawArtifactDigest {
  readonly schemaVersion: 'ecbt.ingestion.raw-artifact/1.0.0';
  readonly artifactId: string;
  readonly sourceKind: IngestionSourceKind;
  readonly capturedAtIso: string;
  readonly byteLength: number;
  readonly sha3Encoding: RawSha3EncodingMode;
  readonly digests: MultiHashDigest256;
  readonly mediaType?: string;
  readonly filename?: string;
}

export type ColumnValueTransform =
  | 'identity'
  | 'trim'
  | 'uppercase'
  | 'lowercase'
  | 'decimal_comma_to_dot'
  | 'si_unit_convert';

const ALLOWED_VALUE_TRANSFORMS: readonly ColumnValueTransform[] = [
  'identity',
  'trim',
  'uppercase',
  'lowercase',
  'decimal_comma_to_dot',
  'si_unit_convert',
];

export interface ColumnFieldMappingRule {
  readonly sourceArtifactId: string;
  readonly sourceColumn: string;
  readonly targetField: string;
  readonly valueTransform?: ColumnValueTransform;
  readonly sourceUnit?: string;
  readonly targetUnit?: string;
  readonly conversionFactor?: number;
  readonly required?: boolean;
}

export interface CrsAndUnitsPolicy {
  readonly sourceCrsEpsg: number;
  readonly targetCrsEpsg: number;
  readonly verticalDatum?: string;
  readonly matrixUnitMap: Readonly<Record<string, string>>;
}

export interface DateParsingPolicy {
  readonly declaredFormat: StrictDateFormat;
  readonly timezone: string;
  readonly allowAmbiguousDateGuessing: false;
  readonly rejectMissingTimezoneForTimestamps: boolean;
}

export type DateValidationResult =
  | {
      readonly ok: true;
      readonly normalizedIsoDate: string;
    }
  | {
      readonly ok: false;
      readonly code:
        | 'MAPPING_AMBIGUOUS_DATE_POLICY_FORBIDDEN'
        | 'DATE_FORMAT_MISMATCH'
        | 'DATE_INVALID_CALENDAR';
      readonly message: string;
    };

export interface MappingPlanInput {
  readonly planId: string;
  readonly planVersion: string;
  readonly createdAtIso: string;
  readonly rawArtifactDigests: readonly RawArtifactDigest[];
  readonly columnMappings: readonly ColumnFieldMappingRule[];
  readonly crsAndUnits: CrsAndUnitsPolicy;
  readonly datePolicy: DateParsingPolicy;
}

export interface MappingPlanPayload {
  readonly schemaVersion: 'ecbt.ingestion.mapping-plan/1.0.0';
  readonly planId: string;
  readonly planVersion: string;
  readonly createdAtIso: string;
  readonly rawArtifactDigests: readonly RawArtifactDigest[];
  readonly columnMappings: readonly ColumnFieldMappingRule[];
  readonly crsAndUnits: CrsAndUnitsPolicy;
  readonly datePolicy: DateParsingPolicy;
}

export interface MappingPlanCommitment extends MappingPlanPayload {
  readonly canonicalization: 'rfc8785-jcs';
  readonly mappingDigestSha256: string;
  readonly mappingDigestSha3_256: string;
}

export type MerkleSiblingPosition = 'left' | 'right';

export interface MerkleProofStep {
  readonly position: MerkleSiblingPosition;
  readonly hashHex: string;
}

export interface MerkleInclusionProof {
  readonly schemaVersion: 'ecbt.merkle.inclusion-proof/1.0.0';
  readonly domainSeparation: 'rfc6962-0x00-leaf-0x01-node';
  readonly leafIndex: number;
  readonly leafCount: number;
  readonly leafHashSha256: string;
  readonly steps: readonly MerkleProofStep[];
  readonly rootSha256: string;
}

export interface ObservationMerkleTree {
  readonly schemaVersion: 'ecbt.merkle.observation-tree/1.0.0';
  readonly canonicalization: 'rfc8785-jcs';
  readonly domainSeparation: 'rfc6962-0x00-leaf-0x01-node';
  readonly leafCount: number;
  readonly rootSha256: string;
  readonly secondaryRootSha3_256: string;
  readonly leafHashesSha256: readonly string[];
  readonly levelsSha256: readonly (readonly string[])[];
}

export type CustodyLinkStage =
  | 'raw_artifact'
  | 'mapping_plan'
  | 'observation_merkle'
  | 'triple_chain';

export type CustodyErrorCode =
  | 'RAW_ARTIFACT_SCHEMA_INVALID'
  | 'RAW_ARTIFACT_ID_INVALID'
  | 'RAW_ARTIFACT_ID_DUPLICATE'
  | 'RAW_ARTIFACT_SOURCE_KIND_INVALID'
  | 'RAW_ARTIFACT_TIMESTAMP_INVALID'
  | 'RAW_ARTIFACT_DIGEST_FORMAT_INVALID'
  | 'RAW_ARTIFACT_CONTENT_MISSING'
  | 'RAW_ARTIFACT_UNCOMMITTED'
  | 'RAW_ARTIFACT_BYTE_LENGTH_MISMATCH'
  | 'RAW_ARTIFACT_ENCODING_MISMATCH'
  | 'RAW_ARTIFACT_SHA256_MISMATCH'
  | 'RAW_ARTIFACT_SHA3_256_MISMATCH'
  | 'MAPPING_SCHEMA_INVALID'
  | 'MAPPING_METADATA_INVALID'
  | 'MAPPING_RAW_ARTIFACTS_EMPTY'
  | 'MAPPING_RAW_ARTIFACTS_DIVERGED'
  | 'MAPPING_RULES_INVALID'
  | 'MAPPING_CRS_UNITS_INVALID'
  | 'MAPPING_AMBIGUOUS_DATE_POLICY_FORBIDDEN'
  | 'MAPPING_DATE_POLICY_INVALID'
  | 'MAPPING_DIGEST_FORMAT_INVALID'
  | 'MAPPING_DIGEST_SHA256_MISMATCH'
  | 'MAPPING_DIGEST_SHA3_256_MISMATCH'
  | 'OBSERVATION_TREE_SCHEMA_INVALID'
  | 'OBSERVATION_ROOT_FORMAT_INVALID'
  | 'OBSERVATION_LEAF_COUNT_MISMATCH'
  | 'OBSERVATION_LEAF_HASH_INVALID'
  | 'OBSERVATION_LEVELS_CORRUPTED'
  | 'OBSERVATION_LEAF_MISMATCH'
  | 'OBSERVATION_ROOT_SHA256_MISMATCH'
  | 'OBSERVATION_SECONDARY_ROOT_SHA3_MISMATCH'
  | 'OBSERVATION_INCLUSION_PROOF_INVALID'
  | 'TRIPLE_CHAIN_SCHEMA_INVALID'
  | 'TRIPLE_CHAIN_METADATA_INVALID'
  | 'TRIPLE_CHAIN_SEAL_SHA256_MISMATCH'
  | 'TRIPLE_CHAIN_SEAL_SHA3_256_MISMATCH';

export interface CustodyVerificationIssue {
  readonly code: CustodyErrorCode;
  readonly link: CustodyLinkStage;
  readonly message: string;
  readonly artifactId?: string;
  readonly leafIndex?: number;
}

export interface BuildTripleIngestionCustodyLinkInput {
  readonly linkId: string;
  readonly sealedAtIso: string;
  readonly rawArtifacts: readonly RawArtifactInput[];
  readonly mappingPlan: Omit<MappingPlanInput, 'rawArtifactDigests'>;
  readonly observations: readonly Record<string, unknown>[];
}

export interface TripleIngestionCustodyLink {
  readonly schemaVersion: 'ecbt.ingestion.triple-custody/1.0.0';
  readonly canonicalization: 'rfc8785-jcs';
  readonly linkId: string;
  readonly sealedAtIso: string;
  readonly rawArtifacts: readonly RawArtifactDigest[];
  readonly mappingPlan: MappingPlanCommitment;
  readonly observationTree: ObservationMerkleTree;
  readonly chainDigests: MultiHashDigest256;
}

export interface VerifyTripleIngestionCustodyOptions {
  readonly rawArtifactContents?: Readonly<Record<string, Uint8Array | string>>;
  readonly observations?: readonly Record<string, unknown>[];
  readonly inclusionSpotChecks?: readonly {
    readonly record: Record<string, unknown>;
    readonly proof: MerkleInclusionProof;
  }[];
}

export interface TripleCustodyVerificationSummary {
  readonly linkId: string;
  readonly rawArtifactsChecked: number;
  readonly rawBytesVerified: number;
  readonly mappingPlanVerified: boolean;
  readonly observationLeafCount: number;
  readonly observationsTreeVerified: boolean;
  readonly spotChecksVerified: number;
  readonly chainSealVerified: boolean;
  readonly errorCount: number;
}

export interface TripleCustodyVerificationResult {
  readonly ok: boolean;
  readonly errors: readonly CustodyVerificationIssue[];
  readonly summary: TripleCustodyVerificationSummary;
}

const HEX_256_RE = /^[0-9a-f]{64}$/;
const STRICT_ISO_TIMESTAMP_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|([+-])(\d{2}):(\d{2}))$/;
const ISO_DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const SLASH_DATE_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/;

const LEAF_DOMAIN_PREFIX = new Uint8Array([0x00]);
const NODE_DOMAIN_PREFIX = new Uint8Array([0x01]);
const BINARY_SHA3_DOMAIN_PREFIX = 'ecbt.raw.binary-hex.v1:';

export function isValidHex256(value: string): boolean {
  return HEX_256_RE.test(value);
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1000 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const probe = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

export function isValidStrictIsoTimestamp(value: string): boolean {
  const match = STRICT_ISO_TIMESTAMP_RE.exec(value);
  if (match === null) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  if (!isValidCalendarDate(year, month, day)) return false;
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || !Number.isInteger(second)) {
    return false;
  }
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
    return false;
  }
  if (match[8] !== 'Z') {
    const tzHour = Number(match[10]);
    const tzMinute = Number(match[11]);
    if (!Number.isInteger(tzHour) || !Number.isInteger(tzMinute)) return false;
    if (tzHour < 0 || tzHour > 23 || tzMinute < 0 || tzMinute > 59) return false;
  }
  return true;
}

export function validateDateValueAgainstPolicy(
  rawDate: string,
  policy: DateParsingPolicy,
): DateValidationResult {
  if ((policy.allowAmbiguousDateGuessing as boolean) !== false) {
    return {
      ok: false,
      code: 'MAPPING_AMBIGUOUS_DATE_POLICY_FORBIDDEN',
      message: 'Ambiguous date guessing is forbidden in ingestion custody mapping plans.',
    };
  }

  const trimmed = rawDate.trim();
  if (policy.declaredFormat === 'ISO_8601_STRICT') {
    if (isValidStrictIsoTimestamp(trimmed)) {
      return { ok: true, normalizedIsoDate: trimmed };
    }
    if (!policy.rejectMissingTimezoneForTimestamps) {
      const dateOnlyMatch = ISO_DATE_ONLY_RE.exec(trimmed);
      if (dateOnlyMatch !== null) {
        const y = Number(dateOnlyMatch[1]);
        const m = Number(dateOnlyMatch[2]);
        const d = Number(dateOnlyMatch[3]);
        if (!isValidCalendarDate(y, m, d)) {
          return {
            ok: false,
            code: 'DATE_INVALID_CALENDAR',
            message: `Invalid calendar date "${trimmed}" under ISO_8601_STRICT.`,
          };
        }
        return { ok: true, normalizedIsoDate: trimmed };
      }
    }
    return {
      ok: false,
      code: 'DATE_FORMAT_MISMATCH',
      message: `Date "${trimmed}" does not match strict ISO-8601 policy (guessing disabled).`,
    };
  }

  if (policy.declaredFormat === 'YYYY-MM-DD') {
    const match = ISO_DATE_ONLY_RE.exec(trimmed);
    if (match === null) {
      return {
        ok: false,
        code: 'DATE_FORMAT_MISMATCH',
        message: `Date "${trimmed}" does not match declared YYYY-MM-DD format.`,
      };
    }
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    if (!isValidCalendarDate(y, m, d)) {
      return {
        ok: false,
        code: 'DATE_INVALID_CALENDAR',
        message: `Invalid calendar date "${trimmed}" under YYYY-MM-DD.`,
      };
    }
    return { ok: true, normalizedIsoDate: trimmed };
  }

  const slashMatch = SLASH_DATE_RE.exec(trimmed);
  if (slashMatch === null) {
    return {
      ok: false,
      code: 'DATE_FORMAT_MISMATCH',
      message: `Date "${trimmed}" does not match declared ${policy.declaredFormat} format.`,
    };
  }
  const partA = Number(slashMatch[1]);
  const partB = Number(slashMatch[2]);
  const year = Number(slashMatch[3]);
  const day = policy.declaredFormat === 'DD/MM/YYYY' ? partA : partB;
  const month = policy.declaredFormat === 'DD/MM/YYYY' ? partB : partA;

  if (!isValidCalendarDate(year, month, day)) {
    return {
      ok: false,
      code: 'DATE_INVALID_CALENDAR',
      message: `Invalid calendar date "${trimmed}" under declared ${policy.declaredFormat}.`,
    };
  }
  const isoDay = String(day).padStart(2, '0');
  const isoMonth = String(month).padStart(2, '0');
  const isoYear = String(year).padStart(4, '0');
  return { ok: true, normalizedIsoDate: `${isoYear}-${isoMonth}-${isoDay}` };
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    const byte = bytes[i];
    if (byte !== undefined) {
      hex += byte.toString(16).padStart(2, '0');
    }
  }
  return hex;
}

function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0 || !/^[0-9a-f]*$/i.test(hex)) {
    throw new Error('[AT004_INVALID_HEX] Expected even-length hexadecimal digest.');
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.byteLength; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function concatBytes(...chunks: readonly Uint8Array[]): Uint8Array {
  let totalLength = 0;
  for (const chunk of chunks) {
    totalLength += chunk.byteLength;
  }
  const combined = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return combined;
}

async function sha256BytesHex(bytes: Uint8Array): Promise<string> {
  const digestBuffer = await globalThis.crypto.subtle.digest(
    'SHA-256',
    toExactArrayBuffer(bytes),
  );
  return bytesToHex(new Uint8Array(digestBuffer));
}

function toBytes(content: Uint8Array | string): Uint8Array {
  if (typeof content === 'string') {
    return new TextEncoder().encode(content);
  }
  const copy = new Uint8Array(content.byteLength);
  copy.set(content);
  return copy;
}

function computeRawSha3Digest(
  content: Uint8Array | string,
  bytes: Uint8Array,
): { readonly digestHex: string; readonly sha3Encoding: RawSha3EncodingMode } {
  if (typeof content === 'string') {
    return {
      digestHex: sha3_256Hex(content),
      sha3Encoding: 'utf8-bytes',
    };
  }
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
    const decoded = decoder.decode(bytes);
    return {
      digestHex: sha3_256Hex(decoded),
      sha3Encoding: 'utf8-bytes',
    };
  } catch (err: unknown) {
    if (!(err instanceof TypeError)) {
      throw err;
    }
    return {
      digestHex: sha3_256Hex(`${BINARY_SHA3_DOMAIN_PREFIX}${bytesToHex(bytes)}`),
      sha3Encoding: 'binary-hex-domain',
    };
  }
}

function isIngestionSourceKind(value: string): value is IngestionSourceKind {
  return (INGESTION_SOURCE_KINDS as readonly string[]).includes(value);
}

function isStrictDateFormat(value: string): value is StrictDateFormat {
  return (STRICT_DATE_FORMATS as readonly string[]).includes(value);
}

function isAllowedValueTransform(value: string): value is ColumnValueTransform {
  return (ALLOWED_VALUE_TRANSFORMS as readonly string[]).includes(value);
}

function makeIssue(
  code: CustodyErrorCode,
  link: CustodyLinkStage,
  message: string,
  extra?: { readonly artifactId?: string; readonly leafIndex?: number },
): CustodyVerificationIssue {
  return {
    code,
    link,
    message,
    ...(extra?.artifactId !== undefined ? { artifactId: extra.artifactId } : {}),
    ...(extra?.leafIndex !== undefined ? { leafIndex: extra.leafIndex } : {}),
  };
}

// ============================================================================
// ELO 1 — ARTEFATO BRUTO (RawArtifactDigest)
// ============================================================================

export async function computeRawArtifactDigest(
  input: RawArtifactInput,
): Promise<RawArtifactDigest> {
  const artifactId = input.artifactId.trim();
  if (artifactId.length === 0) {
    throw new Error('[AT004_INVALID_ARTIFACT_ID] artifactId must be a non-empty string.');
  }
  if (!isIngestionSourceKind(input.sourceKind)) {
    throw new Error(
      `[AT004_INVALID_SOURCE_KIND] Unsupported sourceKind "${String(input.sourceKind)}".`,
    );
  }
  if (!isValidStrictIsoTimestamp(input.capturedAtIso)) {
    throw new Error(
      `[AT004_INVALID_CAPTURED_AT] capturedAtIso "${input.capturedAtIso}" must be a strict ISO-8601 timestamp with timezone.`,
    );
  }

  const bytes = toBytes(input.content);
  const sha256Hex = await sha256BytesHex(bytes);
  const { digestHex: sha3Hex, sha3Encoding } = computeRawSha3Digest(input.content, bytes);

  return {
    schemaVersion: 'ecbt.ingestion.raw-artifact/1.0.0',
    artifactId,
    sourceKind: input.sourceKind,
    capturedAtIso: input.capturedAtIso,
    byteLength: bytes.byteLength,
    sha3Encoding,
    digests: {
      'sha-256': sha256Hex,
      'sha3-256': sha3Hex,
    },
    ...(input.mediaType !== undefined ? { mediaType: input.mediaType } : {}),
    ...(input.filename !== undefined ? { filename: input.filename } : {}),
  };
}

function validateRawArtifactMetadata(
  digest: RawArtifactDigest,
): readonly CustodyVerificationIssue[] {
  const issues: CustodyVerificationIssue[] = [];
  const artId = typeof digest.artifactId === 'string' ? digest.artifactId : '';
  const extra = artId.length > 0 ? { artifactId: artId } : undefined;

  if (digest.schemaVersion !== 'ecbt.ingestion.raw-artifact/1.0.0') {
    issues.push(
      makeIssue(
        'RAW_ARTIFACT_SCHEMA_INVALID',
        'raw_artifact',
        `Unexpected raw artifact schemaVersion "${String(digest.schemaVersion)}".`,
        extra,
      ),
    );
  }
  if (artId.trim().length === 0) {
    issues.push(
      makeIssue(
        'RAW_ARTIFACT_ID_INVALID',
        'raw_artifact',
        'Raw artifact digest has empty artifactId.',
      ),
    );
  }
  if (!isIngestionSourceKind(digest.sourceKind)) {
    issues.push(
      makeIssue(
        'RAW_ARTIFACT_SOURCE_KIND_INVALID',
        'raw_artifact',
        `Unsupported raw artifact sourceKind "${String(digest.sourceKind)}".`,
        extra,
      ),
    );
  }
  if (!isValidStrictIsoTimestamp(digest.capturedAtIso)) {
    issues.push(
      makeIssue(
        'RAW_ARTIFACT_TIMESTAMP_INVALID',
        'raw_artifact',
        `Invalid capturedAtIso "${String(digest.capturedAtIso)}".`,
        extra,
      ),
    );
  }
  if (!Number.isInteger(digest.byteLength) || digest.byteLength < 0) {
    issues.push(
      makeIssue(
        'RAW_ARTIFACT_BYTE_LENGTH_MISMATCH',
        'raw_artifact',
        `Invalid raw artifact byteLength "${String(digest.byteLength)}".`,
        extra,
      ),
    );
  }
  if (digest.sha3Encoding !== 'utf8-bytes' && digest.sha3Encoding !== 'binary-hex-domain') {
    issues.push(
      makeIssue(
        'RAW_ARTIFACT_ENCODING_MISMATCH',
        'raw_artifact',
        `Unsupported sha3Encoding "${String(digest.sha3Encoding)}".`,
        extra,
      ),
    );
  }
  if (!isValidHex256(digest.digests['sha-256']) || !isValidHex256(digest.digests['sha3-256'])) {
    issues.push(
      makeIssue(
        'RAW_ARTIFACT_DIGEST_FORMAT_INVALID',
        'raw_artifact',
        'Raw artifact digests must be full 64-character lowercase hexadecimal 256-bit hashes.',
        extra,
      ),
    );
  }
  return issues;
}

async function verifyRawArtifactContentBytes(
  content: Uint8Array | string,
  expected: RawArtifactDigest,
): Promise<readonly CustodyVerificationIssue[]> {
  const errors: CustodyVerificationIssue[] = [];
  const extra = expected.artifactId.length > 0 ? { artifactId: expected.artifactId } : undefined;

  const bytes = toBytes(content);
  if (bytes.byteLength !== expected.byteLength) {
    errors.push(
      makeIssue(
        'RAW_ARTIFACT_BYTE_LENGTH_MISMATCH',
        'raw_artifact',
        `Byte length mismatch for "${expected.artifactId}": expected ${expected.byteLength}, got ${bytes.byteLength}.`,
        extra,
      ),
    );
  }

  const actualSha256 = await sha256BytesHex(bytes);
  const { digestHex: actualSha3, sha3Encoding: actualEncoding } = computeRawSha3Digest(
    content,
    bytes,
  );

  if (actualEncoding !== expected.sha3Encoding) {
    errors.push(
      makeIssue(
        'RAW_ARTIFACT_ENCODING_MISMATCH',
        'raw_artifact',
        `SHA3 encoding mode mismatch for "${expected.artifactId}": expected "${expected.sha3Encoding}", got "${actualEncoding}".`,
        extra,
      ),
    );
  }
  if (!constantTimeHexEqual(actualSha256, expected.digests['sha-256'])) {
    errors.push(
      makeIssue(
        'RAW_ARTIFACT_SHA256_MISMATCH',
        'raw_artifact',
        `SHA-256 mismatch for raw artifact "${expected.artifactId}" (raw bytes altered).`,
        extra,
      ),
    );
  }
  if (!constantTimeHexEqual(actualSha3, expected.digests['sha3-256'])) {
    errors.push(
      makeIssue(
        'RAW_ARTIFACT_SHA3_256_MISMATCH',
        'raw_artifact',
        `SHA3-256 mismatch for raw artifact "${expected.artifactId}" (raw bytes altered).`,
        extra,
      ),
    );
  }

  return errors;
}

export async function verifyRawArtifactDigest(
  content: Uint8Array | string,
  expected: RawArtifactDigest,
): Promise<{
  readonly ok: boolean;
  readonly errors: readonly CustodyVerificationIssue[];
}> {
  const metadataErrors = validateRawArtifactMetadata(expected);
  const contentErrors = await verifyRawArtifactContentBytes(content, expected);
  const errors: readonly CustodyVerificationIssue[] = [...metadataErrors, ...contentErrors];
  return { ok: errors.length === 0, errors };
}

// ============================================================================
// ELO 2 — PLANO DE MAPEAMENTO CANÔNICO (MappingPlanCommitment)
// ============================================================================

function toCanonicalMappingPlanPayload(plan: MappingPlanPayload): MappingPlanPayload {
  return {
    schemaVersion: 'ecbt.ingestion.mapping-plan/1.0.0',
    planId: plan.planId,
    planVersion: plan.planVersion,
    createdAtIso: plan.createdAtIso,
    rawArtifactDigests: plan.rawArtifactDigests,
    columnMappings: plan.columnMappings,
    crsAndUnits: plan.crsAndUnits,
    datePolicy: plan.datePolicy,
  };
}

function validateMappingPlanStructure(
  plan: MappingPlanPayload,
): readonly CustodyVerificationIssue[] {
  const issues: CustodyVerificationIssue[] = [];

  if (plan.schemaVersion !== 'ecbt.ingestion.mapping-plan/1.0.0') {
    issues.push(
      makeIssue(
        'MAPPING_SCHEMA_INVALID',
        'mapping_plan',
        `Unexpected mapping plan schemaVersion "${String(plan.schemaVersion)}".`,
      ),
    );
  }
  if (plan.planId.trim().length === 0 || plan.planVersion.trim().length === 0) {
    issues.push(
      makeIssue(
        'MAPPING_METADATA_INVALID',
        'mapping_plan',
        'Mapping plan planId and planVersion must be non-empty strings.',
      ),
    );
  }
  if (!isValidStrictIsoTimestamp(plan.createdAtIso)) {
    issues.push(
      makeIssue(
        'MAPPING_METADATA_INVALID',
        'mapping_plan',
        `Mapping plan createdAtIso "${String(plan.createdAtIso)}" must be a strict ISO-8601 timestamp.`,
      ),
    );
  }

  const rawArtifactIds = new Set<string>();
  if (plan.rawArtifactDigests.length === 0) {
    issues.push(
      makeIssue(
        'MAPPING_RAW_ARTIFACTS_EMPTY',
        'mapping_plan',
        'Mapping plan must bind at least one raw artifact digest.',
      ),
    );
  } else {
    for (const rawDigest of plan.rawArtifactDigests) {
      issues.push(...validateRawArtifactMetadata(rawDigest));
      if (rawArtifactIds.has(rawDigest.artifactId)) {
        issues.push(
          makeIssue(
            'RAW_ARTIFACT_ID_DUPLICATE',
            'mapping_plan',
            `Duplicate raw artifactId "${rawDigest.artifactId}" in mapping plan.`,
            { artifactId: rawDigest.artifactId },
          ),
        );
      }
      rawArtifactIds.add(rawDigest.artifactId);
    }
  }

  if (plan.columnMappings.length === 0) {
    issues.push(
      makeIssue(
        'MAPPING_RULES_INVALID',
        'mapping_plan',
        'Mapping plan must declare at least one column-to-field mapping rule.',
      ),
    );
  } else {
    for (let i = 0; i < plan.columnMappings.length; i += 1) {
      const rule = plan.columnMappings[i];
      if (rule === undefined) continue;
      if (rule.sourceColumn.trim().length === 0 || rule.targetField.trim().length === 0) {
        issues.push(
          makeIssue(
            'MAPPING_RULES_INVALID',
            'mapping_plan',
            `Column mapping rule #${i} must declare non-empty sourceColumn and targetField.`,
          ),
        );
      }
      if (!rawArtifactIds.has(rule.sourceArtifactId)) {
        issues.push(
          makeIssue(
            'MAPPING_RULES_INVALID',
            'mapping_plan',
            `Column mapping rule #${i} references uncommitted artifactId "${rule.sourceArtifactId}".`,
            { artifactId: rule.sourceArtifactId },
          ),
        );
      }
      if (rule.valueTransform !== undefined && !isAllowedValueTransform(rule.valueTransform)) {
        issues.push(
          makeIssue(
            'MAPPING_RULES_INVALID',
            'mapping_plan',
            `Column mapping rule #${i} has unsupported valueTransform "${String(rule.valueTransform)}".`,
          ),
        );
      }
      if (
        rule.conversionFactor !== undefined &&
        (!Number.isFinite(rule.conversionFactor) || rule.conversionFactor <= 0)
      ) {
        issues.push(
          makeIssue(
            'MAPPING_RULES_INVALID',
            'mapping_plan',
            `Column mapping rule #${i} conversionFactor must be a finite positive number.`,
          ),
        );
      }
    }
  }

  const { sourceCrsEpsg, targetCrsEpsg, matrixUnitMap } = plan.crsAndUnits;
  if (
    !Number.isInteger(sourceCrsEpsg) ||
    sourceCrsEpsg < 1000 ||
    sourceCrsEpsg > 99999 ||
    !Number.isInteger(targetCrsEpsg) ||
    targetCrsEpsg < 1000 ||
    targetCrsEpsg > 99999
  ) {
    issues.push(
      makeIssue(
        'MAPPING_CRS_UNITS_INVALID',
        'mapping_plan',
        `Invalid CRS EPSG codes (source=${String(sourceCrsEpsg)}, target=${String(targetCrsEpsg)}).`,
      ),
    );
  }
  const matrixKeys = Object.keys(matrixUnitMap);
  if (matrixKeys.length === 0) {
    issues.push(
      makeIssue(
        'MAPPING_CRS_UNITS_INVALID',
        'mapping_plan',
        'crsAndUnits.matrixUnitMap must declare at least one matrix-to-SI unit mapping.',
      ),
    );
  } else {
    for (const key of matrixKeys) {
      const unit = matrixUnitMap[key];
      if (key.trim().length === 0 || typeof unit !== 'string' || unit.trim().length === 0) {
        issues.push(
          makeIssue(
            'MAPPING_CRS_UNITS_INVALID',
            'mapping_plan',
            `Invalid matrixUnitMap entry for matrix "${key}".`,
          ),
        );
      }
    }
  }

  if ((plan.datePolicy.allowAmbiguousDateGuessing as boolean) !== false) {
    issues.push(
      makeIssue(
        'MAPPING_AMBIGUOUS_DATE_POLICY_FORBIDDEN',
        'mapping_plan',
        'datePolicy.allowAmbiguousDateGuessing MUST be strictly false (ambiguous date guessing is prohibited).',
      ),
    );
  }
  if (!isStrictDateFormat(plan.datePolicy.declaredFormat)) {
    issues.push(
      makeIssue(
        'MAPPING_DATE_POLICY_INVALID',
        'mapping_plan',
        `Unsupported datePolicy.declaredFormat "${String(plan.datePolicy.declaredFormat)}".`,
      ),
    );
  }
  if (plan.datePolicy.timezone.trim().length === 0) {
    issues.push(
      makeIssue(
        'MAPPING_DATE_POLICY_INVALID',
        'mapping_plan',
        'datePolicy.timezone must be a non-empty IANA timezone or UTC offset.',
      ),
    );
  }

  return issues;
}

export async function buildMappingPlanCommitment(
  input: MappingPlanInput,
): Promise<MappingPlanCommitment> {
  const payload: MappingPlanPayload = {
    schemaVersion: 'ecbt.ingestion.mapping-plan/1.0.0',
    planId: input.planId.trim(),
    planVersion: input.planVersion.trim(),
    createdAtIso: input.createdAtIso,
    rawArtifactDigests: input.rawArtifactDigests,
    columnMappings: input.columnMappings,
    crsAndUnits: input.crsAndUnits,
    datePolicy: input.datePolicy,
  };

  const validationIssues = validateMappingPlanStructure(payload);
  const firstIssue = validationIssues[0];
  if (firstIssue !== undefined) {
    throw new Error(`[${firstIssue.code}] ${firstIssue.message}`);
  }

  const canonicalJson = jcsCanonicalize(toCanonicalMappingPlanPayload(payload));
  const canonicalBytes = new TextEncoder().encode(canonicalJson);
  const mappingDigestSha256 = await sha256BytesHex(canonicalBytes);
  const mappingDigestSha3_256 = sha3_256Hex(canonicalJson);

  return {
    ...payload,
    canonicalization: 'rfc8785-jcs',
    mappingDigestSha256,
    mappingDigestSha3_256,
  };
}

export async function verifyMappingPlanCommitment(
  commitment: MappingPlanCommitment,
): Promise<{
  readonly ok: boolean;
  readonly errors: readonly CustodyVerificationIssue[];
}> {
  const errors: CustodyVerificationIssue[] = [...validateMappingPlanStructure(commitment)];

  if (commitment.canonicalization !== 'rfc8785-jcs') {
    errors.push(
      makeIssue(
        'MAPPING_SCHEMA_INVALID',
        'mapping_plan',
        `Unexpected canonicalization "${String(commitment.canonicalization)}".`,
      ),
    );
  }
  if (
    !isValidHex256(commitment.mappingDigestSha256) ||
    !isValidHex256(commitment.mappingDigestSha3_256)
  ) {
    errors.push(
      makeIssue(
        'MAPPING_DIGEST_FORMAT_INVALID',
        'mapping_plan',
        'Mapping commitment digests must be full 64-character lowercase hexadecimal 256-bit hashes.',
      ),
    );
  }

  const canonicalJson = jcsCanonicalize(toCanonicalMappingPlanPayload(commitment));
  const expectedSha256 = await sha256BytesHex(new TextEncoder().encode(canonicalJson));
  const expectedSha3_256 = sha3_256Hex(canonicalJson);

  if (!constantTimeHexEqual(expectedSha256, commitment.mappingDigestSha256)) {
    errors.push(
      makeIssue(
        'MAPPING_DIGEST_SHA256_MISMATCH',
        'mapping_plan',
        'Mapping plan SHA-256 digest mismatch (mapping rules, CRS/units, date policy, or linked raw digests altered).',
      ),
    );
  }
  if (!constantTimeHexEqual(expectedSha3_256, commitment.mappingDigestSha3_256)) {
    errors.push(
      makeIssue(
        'MAPPING_DIGEST_SHA3_256_MISMATCH',
        'mapping_plan',
        'Mapping plan SHA3-256 digest mismatch (mapping rules, CRS/units, date policy, or linked raw digests altered).',
      ),
    );
  }

  return { ok: errors.length === 0, errors };
}

// ============================================================================
// ELO 3 — ÁRVORE BINÁRIA DE MERKLE DE OBSERVAÇÕES (RFC 6962 Domain Separation)
// ============================================================================

async function hashMerkleLeafSha256(canonicalRecordJson: string): Promise<string> {
  const recordBytes = new TextEncoder().encode(canonicalRecordJson);
  return sha256BytesHex(concatBytes(LEAF_DOMAIN_PREFIX, recordBytes));
}

async function hashMerkleInternalSha256(
  leftHex: string,
  rightHex: string,
): Promise<string> {
  const leftBytes = hexToBytes(leftHex);
  const rightBytes = hexToBytes(rightHex);
  return sha256BytesHex(concatBytes(NODE_DOMAIN_PREFIX, leftBytes, rightBytes));
}

async function buildSha256LevelsFromLeaves(
  leafHashesSha256: readonly string[],
): Promise<{
  readonly rootSha256: string;
  readonly levelsSha256: readonly (readonly string[])[];
}> {
  if (leafHashesSha256.length === 0) {
    const emptyRoot = await sha256BytesHex(new Uint8Array(0));
    return {
      rootSha256: emptyRoot,
      levelsSha256: [],
    };
  }

  const levels: string[][] = [[...leafHashesSha256]];
  let currentLevel: readonly string[] = leafHashesSha256;

  while (currentLevel.length > 1) {
    const nextLevel: string[] = [];
    for (let i = 0; i < currentLevel.length; i += 2) {
      const left = currentLevel[i];
      if (left === undefined) {
        throw new Error('[AT004_MERKLE_INTERNAL] Missing left node during Merkle construction.');
      }
      const right = currentLevel[i + 1];
      if (right === undefined) {
        // RFC 6962 odd rightmost promotion (prevents leaf-duplication malleability)
        nextLevel.push(left);
      } else {
        const parentHash = await hashMerkleInternalSha256(left, right);
        nextLevel.push(parentHash);
      }
    }
    levels.push(nextLevel);
    currentLevel = nextLevel;
  }

  const rootSha256 = currentLevel[0];
  if (rootSha256 === undefined) {
    throw new Error('[AT004_MERKLE_INTERNAL] Merkle root unexpectedly missing.');
  }

  return {
    rootSha256,
    levelsSha256: levels,
  };
}

function buildSecondaryRootSha3_256(canonicalRecords: readonly string[]): string {
  if (canonicalRecords.length === 0) {
    return sha3_256Hex('');
  }

  let currentLevel: string[] = canonicalRecords.map((canonical) =>
    sha3_256Hex(`\u0000${canonical}`),
  );

  while (currentLevel.length > 1) {
    const nextLevel: string[] = [];
    for (let i = 0; i < currentLevel.length; i += 2) {
      const left = currentLevel[i];
      if (left === undefined) {
        throw new Error('[AT004_MERKLE_INTERNAL] Missing left node during SHA3-256 Merkle fold.');
      }
      const right = currentLevel[i + 1];
      if (right === undefined) {
        nextLevel.push(left);
      } else {
        nextLevel.push(sha3_256Hex(`\u0001${left}${right}`));
      }
    }
    currentLevel = nextLevel;
  }

  const secondaryRoot = currentLevel[0];
  if (secondaryRoot === undefined) {
    throw new Error('[AT004_MERKLE_INTERNAL] Secondary SHA3-256 Merkle root missing.');
  }
  return secondaryRoot;
}

export async function buildObservationMerkleTree(
  records: readonly Record<string, unknown>[],
): Promise<ObservationMerkleTree> {
  const canonicalRecords = records.map((record) => jcsCanonicalize(record));
  const leafHashesSha256: string[] = [];
  for (const canonical of canonicalRecords) {
    leafHashesSha256.push(await hashMerkleLeafSha256(canonical));
  }

  const { rootSha256, levelsSha256 } = await buildSha256LevelsFromLeaves(leafHashesSha256);
  const secondaryRootSha3_256 = buildSecondaryRootSha3_256(canonicalRecords);

  return {
    schemaVersion: 'ecbt.merkle.observation-tree/1.0.0',
    canonicalization: 'rfc8785-jcs',
    domainSeparation: 'rfc6962-0x00-leaf-0x01-node',
    leafCount: records.length,
    rootSha256,
    secondaryRootSha3_256,
    leafHashesSha256,
    levelsSha256,
  };
}

function expectedProofStepPositions(
  leafIndex: number,
  leafCount: number,
): readonly MerkleSiblingPosition[] {
  const positions: MerkleSiblingPosition[] = [];
  let idx = leafIndex;
  let width = leafCount;
  while (width > 1) {
    if (idx % 2 === 0) {
      if (idx + 1 < width) {
        positions.push('right');
      }
    } else {
      positions.push('left');
    }
    idx = Math.floor(idx / 2);
    width = Math.ceil(width / 2);
  }
  return positions;
}

export function generateMerkleInclusionProof(
  tree: ObservationMerkleTree,
  leafIndex: number,
): MerkleInclusionProof {
  if (tree.leafCount === 0) {
    throw new RangeError(
      '[AT004_EMPTY_MERKLE_TREE] Cannot generate an inclusion proof for an empty Merkle tree (0 leaves).',
    );
  }
  if (!Number.isInteger(leafIndex) || leafIndex < 0 || leafIndex >= tree.leafCount) {
    throw new RangeError(
      `[AT004_LEAF_INDEX_OUT_OF_RANGE] leafIndex ${String(leafIndex)} is out of bounds for leafCount ${tree.leafCount}.`,
    );
  }

  const leafHashSha256 = tree.leafHashesSha256[leafIndex];
  if (leafHashSha256 === undefined) {
    throw new Error('[AT004_MERKLE_CORRUPTED] Missing leaf hash at requested leafIndex.');
  }

  const steps: MerkleProofStep[] = [];
  let idx = leafIndex;

  for (let levelIdx = 0; levelIdx < tree.levelsSha256.length - 1; levelIdx += 1) {
    const level = tree.levelsSha256[levelIdx];
    if (level === undefined) {
      throw new Error(`[AT004_MERKLE_CORRUPTED] Missing Merkle level ${levelIdx}.`);
    }
    if (idx % 2 === 0) {
      const siblingIdx = idx + 1;
      if (siblingIdx < level.length) {
        const siblingHash = level[siblingIdx];
        if (siblingHash === undefined) {
          throw new Error(
            `[AT004_MERKLE_CORRUPTED] Missing right sibling at level ${levelIdx}, index ${siblingIdx}.`,
          );
        }
        steps.push({ position: 'right', hashHex: siblingHash });
      }
    } else {
      const siblingIdx = idx - 1;
      const siblingHash = level[siblingIdx];
      if (siblingHash === undefined) {
        throw new Error(
          `[AT004_MERKLE_CORRUPTED] Missing left sibling at level ${levelIdx}, index ${siblingIdx}.`,
        );
      }
      steps.push({ position: 'left', hashHex: siblingHash });
    }
    idx = Math.floor(idx / 2);
  }

  return {
    schemaVersion: 'ecbt.merkle.inclusion-proof/1.0.0',
    domainSeparation: 'rfc6962-0x00-leaf-0x01-node',
    leafIndex,
    leafCount: tree.leafCount,
    leafHashSha256,
    steps,
    rootSha256: tree.rootSha256,
  };
}

export async function verifyMerkleInclusionProof(
  record: Record<string, unknown>,
  proof: MerkleInclusionProof,
  expectedRootSha256: string,
): Promise<boolean> {
  if (record === null || typeof record !== 'object' || Array.isArray(record)) {
    return false;
  }
  if (proof.schemaVersion !== 'ecbt.merkle.inclusion-proof/1.0.0') {
    return false;
  }
  if (proof.domainSeparation !== 'rfc6962-0x00-leaf-0x01-node') {
    return false;
  }
  if (!isValidHex256(expectedRootSha256)) {
    return false;
  }
  if (!isValidHex256(proof.leafHashSha256) || !isValidHex256(proof.rootSha256)) {
    return false;
  }
  if (!constantTimeHexEqual(proof.rootSha256, expectedRootSha256)) {
    return false;
  }
  if (
    !Number.isInteger(proof.leafCount) ||
    proof.leafCount < 1 ||
    !Number.isInteger(proof.leafIndex) ||
    proof.leafIndex < 0 ||
    proof.leafIndex >= proof.leafCount
  ) {
    return false;
  }

  const expectedPositions = expectedProofStepPositions(proof.leafIndex, proof.leafCount);
  if (proof.steps.length !== expectedPositions.length) {
    return false;
  }

  const canonicalRecord = jcsCanonicalize(record);
  let currentHash = await hashMerkleLeafSha256(canonicalRecord);
  if (!constantTimeHexEqual(currentHash, proof.leafHashSha256)) {
    return false;
  }

  for (let i = 0; i < proof.steps.length; i += 1) {
    const step = proof.steps[i];
    const expectedPos = expectedPositions[i];
    if (step === undefined || expectedPos === undefined) {
      return false;
    }
    if (step.position !== expectedPos || !isValidHex256(step.hashHex)) {
      return false;
    }
    currentHash =
      step.position === 'left'
        ? await hashMerkleInternalSha256(step.hashHex, currentHash)
        : await hashMerkleInternalSha256(currentHash, step.hashHex);
  }

  return constantTimeHexEqual(currentHash, expectedRootSha256);
}

// ============================================================================
// ELO TRIPLO DE PROVENIÊNCIA (Raw Bytes -> Mapping Plan -> Merkle Root)
// ============================================================================

async function computeTripleChainSeal(params: {
  readonly linkId: string;
  readonly sealedAtIso: string;
  readonly rawArtifacts: readonly RawArtifactDigest[];
  readonly mappingPlan: MappingPlanCommitment;
  readonly observationTree: ObservationMerkleTree;
}): Promise<MultiHashDigest256> {
  const sealPayload = {
    schemaVersion: 'ecbt.ingestion.triple-custody/1.0.0',
    linkId: params.linkId,
    sealedAtIso: params.sealedAtIso,
    rawArtifacts: params.rawArtifacts,
    mappingDigestSha256: params.mappingPlan.mappingDigestSha256,
    mappingDigestSha3_256: params.mappingPlan.mappingDigestSha3_256,
    observationLeafCount: params.observationTree.leafCount,
    observationRootSha256: params.observationTree.rootSha256,
    observationSecondaryRootSha3_256: params.observationTree.secondaryRootSha3_256,
  };
  const canonicalSeal = jcsCanonicalize(sealPayload);
  const sha256Hex = await sha256BytesHex(new TextEncoder().encode(canonicalSeal));
  const sha3Hex = sha3_256Hex(canonicalSeal);
  return {
    'sha-256': sha256Hex,
    'sha3-256': sha3Hex,
  };
}

export async function buildTripleIngestionCustodyLink(
  input: BuildTripleIngestionCustodyLinkInput,
): Promise<TripleIngestionCustodyLink> {
  const linkId = input.linkId.trim();
  if (linkId.length === 0) {
    throw new Error('[AT004_INVALID_LINK_ID] linkId must be a non-empty string.');
  }
  if (!isValidStrictIsoTimestamp(input.sealedAtIso)) {
    throw new Error(
      `[AT004_INVALID_SEALED_AT] sealedAtIso "${input.sealedAtIso}" must be a strict ISO-8601 timestamp.`,
    );
  }
  if (input.rawArtifacts.length === 0) {
    throw new Error('[AT004_EMPTY_RAW_ARTIFACTS] At least one raw artifact is required.');
  }

  const rawArtifacts: RawArtifactDigest[] = [];
  const seenIds = new Set<string>();
  for (const rawInput of input.rawArtifacts) {
    const digest = await computeRawArtifactDigest(rawInput);
    if (seenIds.has(digest.artifactId)) {
      throw new Error(
        `[AT004_DUPLICATE_ARTIFACT_ID] Duplicate raw artifactId "${digest.artifactId}".`,
      );
    }
    seenIds.add(digest.artifactId);
    rawArtifacts.push(digest);
  }

  const mappingPlan = await buildMappingPlanCommitment({
    ...input.mappingPlan,
    rawArtifactDigests: rawArtifacts,
  });

  const observationTree = await buildObservationMerkleTree(input.observations);

  const chainDigests = await computeTripleChainSeal({
    linkId,
    sealedAtIso: input.sealedAtIso,
    rawArtifacts,
    mappingPlan,
    observationTree,
  });

  return {
    schemaVersion: 'ecbt.ingestion.triple-custody/1.0.0',
    canonicalization: 'rfc8785-jcs',
    linkId,
    sealedAtIso: input.sealedAtIso,
    rawArtifacts,
    mappingPlan,
    observationTree,
    chainDigests,
  };
}

export async function verifyTripleIngestionCustodyLink(
  custodyLink: TripleIngestionCustodyLink,
  options: VerifyTripleIngestionCustodyOptions = {},
): Promise<TripleCustodyVerificationResult> {
  const errors: CustodyVerificationIssue[] = [];

  // 0. Top-level envelope metadata
  if (
    custodyLink.schemaVersion !== 'ecbt.ingestion.triple-custody/1.0.0' ||
    custodyLink.canonicalization !== 'rfc8785-jcs'
  ) {
    errors.push(
      makeIssue(
        'TRIPLE_CHAIN_SCHEMA_INVALID',
        'triple_chain',
        `Unexpected triple custody schemaVersion "${String(custodyLink.schemaVersion)}" or canonicalization "${String(custodyLink.canonicalization)}".`,
      ),
    );
  }
  if (custodyLink.linkId.trim().length === 0) {
    errors.push(
      makeIssue(
        'TRIPLE_CHAIN_METADATA_INVALID',
        'triple_chain',
        'Triple custody linkId must be a non-empty string.',
      ),
    );
  }
  if (!isValidStrictIsoTimestamp(custodyLink.sealedAtIso)) {
    errors.push(
      makeIssue(
        'TRIPLE_CHAIN_METADATA_INVALID',
        'triple_chain',
        `Triple custody sealedAtIso "${String(custodyLink.sealedAtIso)}" must be a strict ISO-8601 timestamp.`,
      ),
    );
  }

  // 1. Elo 1 — Raw Artifacts
  let rawBytesVerified = 0;
  const committedIds = new Set<string>();
  if (custodyLink.rawArtifacts.length === 0) {
    errors.push(
      makeIssue(
        'MAPPING_RAW_ARTIFACTS_EMPTY',
        'raw_artifact',
        'Triple custody link contains zero raw artifacts.',
      ),
    );
  } else {
    for (const rawDigest of custodyLink.rawArtifacts) {
      const metadataErrors = validateRawArtifactMetadata(rawDigest);
      errors.push(...metadataErrors);
      if (committedIds.has(rawDigest.artifactId)) {
        errors.push(
          makeIssue(
            'RAW_ARTIFACT_ID_DUPLICATE',
            'raw_artifact',
            `Duplicate raw artifactId "${rawDigest.artifactId}" in triple custody link.`,
            { artifactId: rawDigest.artifactId },
          ),
        );
      }
      committedIds.add(rawDigest.artifactId);

      if (options.rawArtifactContents !== undefined) {
        const provided = options.rawArtifactContents[rawDigest.artifactId];
        if (provided === undefined) {
          errors.push(
            makeIssue(
              'RAW_ARTIFACT_CONTENT_MISSING',
              'raw_artifact',
              `Missing raw content for committed artifact "${rawDigest.artifactId}".`,
              { artifactId: rawDigest.artifactId },
            ),
          );
        } else {
          const contentErrors = await verifyRawArtifactContentBytes(provided, rawDigest);
          if (metadataErrors.length === 0 && contentErrors.length === 0) {
            rawBytesVerified += 1;
          } else {
            errors.push(...contentErrors);
          }
        }
      }
    }
  }

  if (options.rawArtifactContents !== undefined) {
    for (const suppliedId of Object.keys(options.rawArtifactContents)) {
      if (!committedIds.has(suppliedId)) {
        errors.push(
          makeIssue(
            'RAW_ARTIFACT_UNCOMMITTED',
            'raw_artifact',
            `Supplied raw content for uncommitted artifactId "${suppliedId}".`,
            { artifactId: suppliedId },
          ),
        );
      }
    }
  }

  // 2. Elo 2 — Mapping Plan Commitment + Elo 1 binding
  const mappingCheck = await verifyMappingPlanCommitment(custodyLink.mappingPlan);
  let mappingPlanVerified = mappingCheck.ok;
  if (!mappingCheck.ok) {
    errors.push(...mappingCheck.errors);
  }
  const elo1Canonical = jcsCanonicalize(custodyLink.rawArtifacts);
  const elo2RawCanonical = jcsCanonicalize(custodyLink.mappingPlan.rawArtifactDigests);
  if (elo1Canonical !== elo2RawCanonical) {
    mappingPlanVerified = false;
    errors.push(
      makeIssue(
        'MAPPING_RAW_ARTIFACTS_DIVERGED',
        'mapping_plan',
        'Mapping plan rawArtifactDigests diverged from Elo 1 rawArtifacts.',
      ),
    );
  }

  // 3. Elo 3 — Observation Merkle Tree
  const tree = custodyLink.observationTree;
  const errorCountBeforeTree = errors.length;

  if (
    tree.schemaVersion !== 'ecbt.merkle.observation-tree/1.0.0' ||
    tree.canonicalization !== 'rfc8785-jcs' ||
    tree.domainSeparation !== 'rfc6962-0x00-leaf-0x01-node'
  ) {
    errors.push(
      makeIssue(
        'OBSERVATION_TREE_SCHEMA_INVALID',
        'observation_merkle',
        'Unexpected observation Merkle tree schemaVersion, canonicalization, or domainSeparation.',
      ),
    );
  }
  if (!isValidHex256(tree.rootSha256) || !isValidHex256(tree.secondaryRootSha3_256)) {
    errors.push(
      makeIssue(
        'OBSERVATION_ROOT_FORMAT_INVALID',
        'observation_merkle',
        'Merkle rootSha256 and secondaryRootSha3_256 must be full 64-character lowercase hexadecimal 256-bit hashes.',
      ),
    );
  }
  if (
    !Number.isInteger(tree.leafCount) ||
    tree.leafCount < 0 ||
    tree.leafHashesSha256.length !== tree.leafCount
  ) {
    errors.push(
      makeIssue(
        'OBSERVATION_LEAF_COUNT_MISMATCH',
        'observation_merkle',
        `Declared leafCount (${String(tree.leafCount)}) does not match leafHashesSha256 length (${tree.leafHashesSha256.length}).`,
      ),
    );
  }

  let allLeafHashesValidHex = true;
  for (let i = 0; i < tree.leafHashesSha256.length; i += 1) {
    const leafHash = tree.leafHashesSha256[i];
    if (leafHash === undefined || !isValidHex256(leafHash)) {
      allLeafHashesValidHex = false;
      errors.push(
        makeIssue(
          'OBSERVATION_LEAF_HASH_INVALID',
          'observation_merkle',
          `Leaf hash at index ${i} is not a valid 64-character hexadecimal SHA-256 hash.`,
          { leafIndex: i },
        ),
      );
    }
  }

  if (allLeafHashesValidHex && tree.leafHashesSha256.length === tree.leafCount) {
    const recomputed = await buildSha256LevelsFromLeaves(tree.leafHashesSha256);
    if (!constantTimeHexEqual(recomputed.rootSha256, tree.rootSha256)) {
      errors.push(
        makeIssue(
          'OBSERVATION_ROOT_SHA256_MISMATCH',
          'observation_merkle',
          'Observation Merkle rootSha256 does not match recomputed root from leafHashesSha256.',
        ),
      );
    }
    if (tree.leafCount === 0 && !constantTimeHexEqual(EMPTY_MERKLE_ROOT_SHA3_256, tree.secondaryRootSha3_256)) {
      errors.push(
        makeIssue(
          'OBSERVATION_SECONDARY_ROOT_SHA3_MISMATCH',
          'observation_merkle',
          'Empty Merkle tree secondaryRootSha3_256 does not match FIPS 202 SHA3-256("").',
        ),
      );
    }
    if (jcsCanonicalize(recomputed.levelsSha256) !== jcsCanonicalize(tree.levelsSha256)) {
      errors.push(
        makeIssue(
          'OBSERVATION_LEVELS_CORRUPTED',
          'observation_merkle',
          'Stored Merkle tree internal levelsSha256 do not match recomputed levels.',
        ),
      );
    }
  }

  if (options.observations !== undefined) {
    const rebuiltTree = await buildObservationMerkleTree(options.observations);
    if (rebuiltTree.leafCount !== tree.leafCount) {
      errors.push(
        makeIssue(
          'OBSERVATION_LEAF_COUNT_MISMATCH',
          'observation_merkle',
          `Provided observations count (${rebuiltTree.leafCount}) does not match committed leafCount (${tree.leafCount}).`,
        ),
      );
    } else {
      for (let i = 0; i < rebuiltTree.leafCount; i += 1) {
        const expectedLeaf = tree.leafHashesSha256[i];
        const actualLeaf = rebuiltTree.leafHashesSha256[i];
        if (
          expectedLeaf === undefined ||
          actualLeaf === undefined ||
          !constantTimeHexEqual(expectedLeaf, actualLeaf)
        ) {
          errors.push(
            makeIssue(
              'OBSERVATION_LEAF_MISMATCH',
              'observation_merkle',
              `Observation at leafIndex ${i} does not match committed Merkle leaf hash.`,
              { leafIndex: i },
            ),
          );
        }
      }
    }
    if (!constantTimeHexEqual(rebuiltTree.rootSha256, tree.rootSha256)) {
      errors.push(
        makeIssue(
          'OBSERVATION_ROOT_SHA256_MISMATCH',
          'observation_merkle',
          'Rebuilt observation Merkle rootSha256 does not match committed root.',
        ),
      );
    }
    if (!constantTimeHexEqual(rebuiltTree.secondaryRootSha3_256, tree.secondaryRootSha3_256)) {
      errors.push(
        makeIssue(
          'OBSERVATION_SECONDARY_ROOT_SHA3_MISMATCH',
          'observation_merkle',
          'Rebuilt observation Merkle secondaryRootSha3_256 does not match committed secondary root.',
        ),
      );
    }
  }

  let spotChecksVerified = 0;
  if (options.inclusionSpotChecks !== undefined) {
    for (const check of options.inclusionSpotChecks) {
      const validCount = check.proof.leafCount === tree.leafCount;
      const validProof =
        validCount && (await verifyMerkleInclusionProof(check.record, check.proof, tree.rootSha256));
      if (validProof) {
        spotChecksVerified += 1;
      } else {
        errors.push(
          makeIssue(
            'OBSERVATION_INCLUSION_PROOF_INVALID',
            'observation_merkle',
            `Merkle inclusion proof verification failed for leafIndex ${String(check.proof.leafIndex)}.`,
            Number.isInteger(check.proof.leafIndex) ? { leafIndex: check.proof.leafIndex } : undefined,
          ),
        );
      }
    }
  }

  const observationsTreeVerified = errors.length === errorCountBeforeTree;

  // 4. Top-level Triple Chain Seal
  const expectedSeal = await computeTripleChainSeal({
    linkId: custodyLink.linkId,
    sealedAtIso: custodyLink.sealedAtIso,
    rawArtifacts: custodyLink.rawArtifacts,
    mappingPlan: custodyLink.mappingPlan,
    observationTree: custodyLink.observationTree,
  });

  let chainSealVerified = true;
  if (!constantTimeHexEqual(expectedSeal['sha-256'], custodyLink.chainDigests['sha-256'])) {
    chainSealVerified = false;
    errors.push(
      makeIssue(
        'TRIPLE_CHAIN_SEAL_SHA256_MISMATCH',
        'triple_chain',
        'Triple custody chain SHA-256 seal mismatch.',
      ),
    );
  }
  if (!constantTimeHexEqual(expectedSeal['sha3-256'], custodyLink.chainDigests['sha3-256'])) {
    chainSealVerified = false;
    errors.push(
      makeIssue(
        'TRIPLE_CHAIN_SEAL_SHA3_256_MISMATCH',
        'triple_chain',
        'Triple custody chain SHA3-256 seal mismatch.',
      ),
    );
  }

  return {
    ok: errors.length === 0,
    errors,
    summary: {
      linkId: custodyLink.linkId,
      rawArtifactsChecked: custodyLink.rawArtifacts.length,
      rawBytesVerified,
      mappingPlanVerified,
      observationLeafCount: tree.leafCount,
      observationsTreeVerified,
      spotChecksVerified,
      chainSealVerified,
      errorCount: errors.length,
    },
  };
}
