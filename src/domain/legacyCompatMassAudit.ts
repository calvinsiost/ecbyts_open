// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-081).

import type {
  AnalyticalObservation,
  GhgActivityInput,
  LcaStageInput,
  LicenseConditionItem,
  MultiDigestEnvelopeV2,
  RegulatoryMatrix,
  TwinElement,
  TwinProjectSnapshot,
  VerticalDomainId,
} from '../contracts/types.ts';
import {
  buildMultiDigestEnvelopeV2,
  jcsCanonicalize,
  sha3_256Hex,
} from './custodyV2.ts';
import {
  inspectPortableKey,
  isLegacyKeySupported,
  type LegacyFormatFamily,
  type LegacyFormatType,
  type LegacyKeyInspection,
  type LegacyKeyMetadata,
  type LegacyTrustTier,
} from './legacyKeyCodec.ts';

export const HISTORIC_GENERATION_FORMATS = [
  'ECO1',
  'ECO2',
  'ECO3',
  'ECO4',
  'ECBT.A',
  'ECBT.B',
  'ECBT.C',
  'ECBT.D',
] as const;

export type HistoricGenerationFormat = (typeof HISTORIC_GENERATION_FORMATS)[number];

export const DEFAULT_TYPE_D_KDF_ITERATIONS = 10_000;
const MIN_TYPE_D_KDF_ITERATIONS = 10_000;
const MAX_TYPE_D_KDF_ITERATIONS = 5_000_000;
const TYPE_D_SALT_BYTES = 16;
const TYPE_D_IV_BYTES = 12;
const TYPE_D_TAG_BYTES = 16;
const TYPE_D_TAG_BITS = 128;

export type LegacyExtraFieldValue = string | number | boolean | null;

export interface HistoricPayloadData {
  readonly schemaGeneration: HistoricGenerationFormat;
  readonly projectId: string;
  readonly title: string;
  readonly vertical: VerticalDomainId;
  readonly crsEpsg: number;
  readonly locale: string;
  readonly emittedAtIso: string;
  readonly declarantName: string;
  readonly partitions: readonly string[];
  readonly elements: readonly TwinElement[];
  readonly observations: readonly AnalyticalObservation[];
  readonly conditions: readonly LicenseConditionItem[];
  readonly ghgInputs: readonly GhgActivityInput[];
  readonly lcaInputs: readonly LcaStageInput[];
  readonly legacySealRef: string | null;
  readonly notes: string;
  readonly extraLegacyFields: Readonly<Record<string, LegacyExtraFieldValue>>;
}

export interface HistoricCompatFixture {
  readonly fixtureId: string;
  readonly format: HistoricGenerationFormat;
  readonly description: string;
  readonly rawKey: string;
  readonly expectedPayload: HistoricPayloadData;
  readonly tags: readonly string[];
  readonly passphrase?: string;
  readonly wrongPassphrase?: string;
}

export interface CorruptedCompatFixture {
  readonly fixtureId: string;
  readonly description: string;
  readonly rawKey: string;
  readonly expectedRejectionCodes: readonly LegacyUpgradeErrorCode[];
  readonly passphrase?: string;
}

export interface HistoricCompatibilityCorpus {
  readonly corpusVersion: '1.0.0';
  readonly generatedDeterministic: true;
  readonly supportedFormats: readonly HistoricGenerationFormat[];
  readonly validFixtures: readonly HistoricCompatFixture[];
  readonly corruptedFixtures: readonly CorruptedCompatFixture[];
}

export interface TransportNormalizationResult {
  readonly normalizedKey: string;
  readonly transportWhitespaceNormalized: boolean;
  readonly strippedCharCount: number;
}

export type LegacyUpgradeErrorCode =
  | 'ERR_INSPECTION_FAILED'
  | 'ERR_UNSUPPORTED_FORMAT_FOR_UPGRADE'
  | 'ERR_INVALID_SEGMENT_COUNT_FOR_FORMAT'
  | 'ERR_INVALID_PAYLOAD_ENCODING'
  | 'ERR_INVALID_UTF8_PAYLOAD'
  | 'ERR_CORRUPTED_JSON_PAYLOAD'
  | 'ERR_PAYLOAD_SCHEMA_MISMATCH'
  | 'ERR_CHECKSUM_MISMATCH'
  | 'ERR_CRC32_MISMATCH'
  | 'ERR_ECO4_DIGEST_MISMATCH'
  | 'ERR_ECBT_D_PASSPHRASE_REQUIRED'
  | 'ERR_ECBT_D_INVALID_KDF_ITERATIONS'
  | 'ERR_ECBT_D_MALFORMED_CRYPTO_PARAMS'
  | 'ERR_ECBT_D_WRONG_PASSPHRASE_OR_TAMPERED'
  | 'ERR_ROUND_TRIP_INTEGRITY_FAILED';

export interface LegacyOriginRecord {
  readonly originalFormat: HistoricGenerationFormat;
  readonly originalFormatFamily: LegacyFormatFamily;
  readonly originalVersion: string | null;
  readonly originalTrustTier: LegacyTrustTier;
  readonly cryptographicSignatureVerifiable: boolean;
  readonly originalKeySha256: string;
  readonly originalPayloadSha256: string;
  readonly originalPayloadSha3_256: string;
  readonly preservedFieldsCount: number;
  readonly transportWhitespaceNormalized: boolean;
  readonly inspectionMetadata: LegacyKeyMetadata;
  readonly inspectionMachineCodes: readonly string[];
  readonly originalPayload: HistoricPayloadData;
  readonly upgradedAtIso: string;
}

export interface UpgradedEcbtV2Artifact extends MultiDigestEnvelopeV2 {
  readonly snapshot: TwinProjectSnapshot;
  readonly legacyOriginRecord: LegacyOriginRecord;
  readonly envelopeDigests: {
    readonly 'sha-256': string;
    readonly 'sha3-256': string;
  };
  readonly migrationMode: 'additive_zero_loss_v2';
}

export interface RoundTripLosslessVerification {
  readonly verified: boolean;
  readonly reinspectedAsNativeV2: boolean;
  readonly dualDigestsVerified: boolean;
  readonly payloadDigestMatched: boolean;
  readonly envelopeDigestMatched: boolean;
  readonly preservedFieldsBefore: number;
  readonly preservedFieldsAfter: number;
  readonly mismatchedChecks: readonly string[];
}

export interface UpgradeLegacyOptions {
  readonly passphrase?: string;
  readonly upgradedAtIso?: string;
  readonly kdfIterations?: number;
}

export interface UpgradeLegacyToEcbtV2Result {
  readonly ok: boolean;
  readonly errorCode: LegacyUpgradeErrorCode | null;
  readonly humanDiagnostic: string;
  readonly inspection: LegacyKeyInspection;
  readonly transportWhitespaceNormalized: boolean;
  readonly originalFormat: HistoricGenerationFormat | null;
  readonly decryptedTypeD: boolean;
  readonly zeroDataLossVerified: boolean;
  readonly roundTripCheck: RoundTripLosslessVerification | null;
  readonly upgradedArtifact: UpgradedEcbtV2Artifact | null;
  readonly serializedV2Json: string | null;
}

export type FormatCoverageMap = Readonly<Record<HistoricGenerationFormat, number>>;

export interface LegacyCompatFixtureAuditResult {
  readonly fixtureId: string;
  readonly kind: 'valid' | 'corrupted';
  readonly declaredFormat: HistoricGenerationFormat | 'corrupted';
  readonly passed: boolean;
  readonly openedIntact: boolean;
  readonly zeroDataLossVerified: boolean;
  readonly rejectedProperly: boolean;
  readonly transportWhitespaceNormalized: boolean;
  readonly errorCode: LegacyUpgradeErrorCode | null;
  readonly sha256: string | null;
  readonly sha3_256: string | null;
  readonly typeDDetectionVerified: boolean | null;
  readonly typeDWrongPassphraseBlocked: boolean | null;
  readonly diagnostic: string;
}

export interface LegacyCompatMassReport {
  readonly suiteVersion: '1.0.0';
  readonly totalValidFixtures: number;
  readonly openedIntactCount: number;
  readonly openRatePct: number;
  readonly zeroDataLossCount: number;
  readonly totalCorruptedFixtures: number;
  readonly corruptedProperlyRejectedCount: number;
  readonly coverageByFormat: FormatCoverageMap;
  readonly allEightGenerationsCovered: boolean;
  readonly allPassed: boolean;
  readonly results: readonly LegacyCompatFixtureAuditResult[];
}

export interface DecryptTypeDKeyResult {
  readonly ok: boolean;
  readonly plaintextUtf8: string | null;
  readonly errorCode: LegacyUpgradeErrorCode | null;
  readonly diagnostic: string;
}

const HYPHEN_SAFE_B64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789~_';

const FLEX_B64_DECODE_TABLE: Readonly<Int16Array> = (() => {
  const table = new Int16Array(128).fill(-1);
  for (let i = 0; i < 26; i += 1) {
    table[65 + i] = i;
    table[97 + i] = 26 + i;
  }
  for (let i = 0; i < 10; i += 1) {
    table[48 + i] = 52 + i;
  }
  table[43] = 62; // '+'
  table[45] = 62; // '-'
  table[126] = 62; // '~'
  table[47] = 63; // '/'
  table[95] = 63; // '_'
  return table;
})();

const CRC32_TABLE: Readonly<Uint32Array> = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let crc = i;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 1) !== 0 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
    table[i] = crc >>> 0;
  }
  return table;
})();

const VALID_VERTICALS: ReadonlySet<string> = new Set<VerticalDomainId>([
  'contaminated_sites',
  'geotech_dams',
  'agro_carbon_mrv',
  'mining_aggregates',
  'occupational_ohs',
  'atmospheric_emissions',
  'water_sanitation',
]);

const VALID_MATRICES: ReadonlySet<string> = new Set<RegulatoryMatrix>([
  'soil_residential',
  'soil_industrial',
  'soil_agricultural',
  'groundwater',
]);

const VALID_GENERATIONS: ReadonlySet<string> = new Set<HistoricGenerationFormat>(
  HISTORIC_GENERATION_FORMATS,
);

const ECO2_EPSG_SEGMENT_RE = /^EPSG(\d{4,5})$/;
const INVISIBLE_TRANSPORT_CHARS_RE = /[\uFEFF\u200B\u200C\u200D\u2060]/g;
const COMPACT_WHITESPACE_RE = /[\r\n\t \u00A0]+/g;
const HEX_64_RE = /^[0-9a-f]{64}$/;

function getSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('WebCrypto SubtleCrypto indisponível neste runtime.');
  }
  return subtle;
}

function utf8ToBytes(text: string): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(text);
  const buffer = new ArrayBuffer(encoded.byteLength);
  const out = new Uint8Array(buffer);
  out.set(encoded);
  return out;
}

function toOwnedBytes(source: Uint8Array): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(source.byteLength);
  const out = new Uint8Array(buffer);
  out.set(source);
  return out;
}

function concatBytes(
  a: Uint8Array<ArrayBuffer>,
  b: Uint8Array<ArrayBuffer>,
): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(a.byteLength + b.byteLength);
  const out = new Uint8Array(buffer);
  out.set(a, 0);
  out.set(b, a.byteLength);
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    const byte = bytes[i];
    if (byte !== undefined) {
      hex += byte.toString(16).padStart(2, '0');
    }
  }
  return hex;
}

async function sha256Bytes(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const digest = await getSubtleCrypto().digest('SHA-256', bytes);
  return toOwnedBytes(new Uint8Array(digest));
}

async function sha256Hex(utf8Text: string): Promise<string> {
  const digest = await sha256Bytes(utf8ToBytes(utf8Text));
  return bytesToHex(digest);
}

function crc32Hex8(utf8Text: string): string {
  const bytes = new TextEncoder().encode(utf8Text);
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    const byte = bytes[i] ?? 0;
    const lookup = CRC32_TABLE[(crc ^ byte) & 0xff] ?? 0;
    crc = (crc >>> 8) ^ lookup;
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}

function fnv1aHex8(utf8Text: string): string {
  const bytes = new TextEncoder().encode(utf8Text);
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i += 1) {
    hash ^= bytes[i] ?? 0;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function encodeHyphenSafeBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? (bytes[i + 1] ?? 0) : 0;
    const b2 = has2 ? (bytes[i + 2] ?? 0) : 0;
    const triple = (b0 << 16) | (b1 << 8) | b2;

    out += HYPHEN_SAFE_B64_ALPHABET[(triple >>> 18) & 0x3f] ?? '';
    out += HYPHEN_SAFE_B64_ALPHABET[(triple >>> 12) & 0x3f] ?? '';
    if (has1) {
      out += HYPHEN_SAFE_B64_ALPHABET[(triple >>> 6) & 0x3f] ?? '';
    }
    if (has2) {
      out += HYPHEN_SAFE_B64_ALPHABET[triple & 0x3f] ?? '';
    }
  }
  return out;
}

function decodeFlexibleBase64(raw: string): Uint8Array<ArrayBuffer> | null {
  if (typeof raw !== 'string' || raw.length === 0) {
    return null;
  }

  let end = raw.length;
  let padCount = 0;
  while (end > 0 && raw.charCodeAt(end - 1) === 61 && padCount < 2) {
    end -= 1;
    padCount += 1;
  }
  if (padCount > 0 && raw.length % 4 !== 0) {
    return null;
  }

  const cleanLen = end;
  const rem = cleanLen % 4;
  if (cleanLen === 0 || rem === 1) {
    return null;
  }

  const fullGroups = Math.floor(cleanLen / 4);
  const outLen = fullGroups * 3 + (rem === 2 ? 1 : rem === 3 ? 2 : 0);
  const buffer = new ArrayBuffer(outLen);
  const out = new Uint8Array(buffer);

  let outIdx = 0;
  for (let i = 0; i < fullGroups * 4; i += 4) {
    const ch0 = raw.charCodeAt(i);
    const ch1 = raw.charCodeAt(i + 1);
    const ch2 = raw.charCodeAt(i + 2);
    const ch3 = raw.charCodeAt(i + 3);
    if (ch0 >= 128 || ch1 >= 128 || ch2 >= 128 || ch3 >= 128) {
      return null;
    }
    const c0 = FLEX_B64_DECODE_TABLE[ch0] ?? -1;
    const c1 = FLEX_B64_DECODE_TABLE[ch1] ?? -1;
    const c2 = FLEX_B64_DECODE_TABLE[ch2] ?? -1;
    const c3 = FLEX_B64_DECODE_TABLE[ch3] ?? -1;
    if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) {
      return null;
    }
    const triple = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    out[outIdx] = (triple >>> 16) & 0xff;
    out[outIdx + 1] = (triple >>> 8) & 0xff;
    out[outIdx + 2] = triple & 0xff;
    outIdx += 3;
  }

  const tailOffset = fullGroups * 4;
  if (rem === 2) {
    const ch0 = raw.charCodeAt(tailOffset);
    const ch1 = raw.charCodeAt(tailOffset + 1);
    if (ch0 >= 128 || ch1 >= 128) {
      return null;
    }
    const c0 = FLEX_B64_DECODE_TABLE[ch0] ?? -1;
    const c1 = FLEX_B64_DECODE_TABLE[ch1] ?? -1;
    if (c0 < 0 || c1 < 0 || (c1 & 0x0f) !== 0) {
      return null;
    }
    out[outIdx] = (c0 << 2) | (c1 >>> 4);
  } else if (rem === 3) {
    const ch0 = raw.charCodeAt(tailOffset);
    const ch1 = raw.charCodeAt(tailOffset + 1);
    const ch2 = raw.charCodeAt(tailOffset + 2);
    if (ch0 >= 128 || ch1 >= 128 || ch2 >= 128) {
      return null;
    }
    const c0 = FLEX_B64_DECODE_TABLE[ch0] ?? -1;
    const c1 = FLEX_B64_DECODE_TABLE[ch1] ?? -1;
    const c2 = FLEX_B64_DECODE_TABLE[ch2] ?? -1;
    if (c0 < 0 || c1 < 0 || c2 < 0 || (c2 & 0x03) !== 0) {
      return null;
    }
    const combined = (c0 << 12) | (c1 << 6) | c2;
    out[outIdx] = (combined >>> 10) & 0xff;
    out[outIdx + 1] = (combined >>> 2) & 0xff;
  }

  return out;
}

function isPlainRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function countLeafFields(value: unknown): number {
  if (value === null || value === undefined || typeof value !== 'object') {
    return 1;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return 1;
    }
    let total = 0;
    for (const item of value) {
      total += countLeafFields(item);
    }
    return total;
  }
  const rec = value as Readonly<Record<string, unknown>>;
  const keys = Object.keys(rec).filter((k) => rec[k] !== undefined);
  if (keys.length === 0) {
    return 1;
  }
  let total = 0;
  for (const key of keys) {
    total += countLeafFields(rec[key]);
  }
  return total;
}

function mapFormatTypeToGeneration(formatType: LegacyFormatType): HistoricGenerationFormat | null {
  switch (formatType) {
    case 'ECO1':
    case 'ECO2':
    case 'ECO3':
    case 'ECO4':
      return formatType;
    case 'A':
      return 'ECBT.A';
    case 'B':
      return 'ECBT.B';
    case 'C':
      return 'ECBT.C';
    case 'D':
      return 'ECBT.D';
    default:
      return null;
  }
}

export function normalizePortableKeyTransport(rawInput: string): TransportNormalizationResult {
  if (typeof rawInput !== 'string') {
    return {
      normalizedKey: '',
      transportWhitespaceNormalized: false,
      strippedCharCount: 0,
    };
  }

  const withoutInvisible = rawInput.replace(INVISIBLE_TRANSPORT_CHARS_RE, '');
  const trimmed = withoutInvisible.trim();

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const stripped = rawInput.length - trimmed.length;
    return {
      normalizedKey: trimmed,
      transportWhitespaceNormalized: stripped > 0,
      strippedCharCount: stripped,
    };
  }

  const compacted = trimmed.replace(COMPACT_WHITESPACE_RE, '');
  const stripped = rawInput.length - compacted.length;
  return {
    normalizedKey: compacted,
    transportWhitespaceNormalized: stripped > 0,
    strippedCharCount: stripped,
  };
}

async function deriveTypeDKdfMaterial(
  serialHexLower: string,
  family: string,
  keyId: string,
): Promise<{
  readonly salt: Uint8Array<ArrayBuffer>;
  readonly deterministicIv: Uint8Array<ArrayBuffer>;
  readonly aad: Uint8Array<ArrayBuffer>;
}> {
  const saltFull = await sha256Bytes(
    utf8ToBytes(`ecbt.d.kdf.salt.v1|${serialHexLower}|${family}|${keyId}`),
  );
  const ivFull = await sha256Bytes(
    utf8ToBytes(`ecbt.d.gcm.iv.v1|${serialHexLower}|${family}|${keyId}`),
  );
  const aad = utf8ToBytes(`ECBT.D|${serialHexLower}|${family}|${keyId}`);

  return {
    salt: toOwnedBytes(saltFull.subarray(0, TYPE_D_SALT_BYTES)),
    deterministicIv: toOwnedBytes(ivFull.subarray(0, TYPE_D_IV_BYTES)),
    aad,
  };
}

async function deriveTypeDAesKey(
  passphrase: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
  usage: 'encrypt' | 'decrypt',
): Promise<CryptoKey> {
  const subtle = getSubtleCrypto();
  const baseKey = await subtle.importKey(
    'raw',
    utf8ToBytes(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const pbkdf2Params: Pbkdf2Params = {
    name: 'PBKDF2',
    salt,
    iterations,
    hash: 'SHA-256',
  };
  const aesKeyParams: AesKeyGenParams = {
    name: 'AES-GCM',
    length: 256,
  };
  return subtle.deriveKey(pbkdf2Params, baseKey, aesKeyParams, false, [usage]);
}

export async function encodeEcbtTypeDKey(params: {
  readonly serialHex: string;
  readonly family: string;
  readonly keyId: string;
  readonly plaintextUtf8: string;
  readonly passphrase: string;
  readonly useColonNotation?: boolean;
  readonly kdfIterations?: number;
}): Promise<string> {
  const iterations = params.kdfIterations ?? DEFAULT_TYPE_D_KDF_ITERATIONS;
  if (
    !Number.isInteger(iterations) ||
    iterations < MIN_TYPE_D_KDF_ITERATIONS ||
    iterations > MAX_TYPE_D_KDF_ITERATIONS
  ) {
    throw new Error('Iterações PBKDF2 fora dos limites permitidos para ECBT.D.');
  }
  if (params.passphrase.length === 0 || params.plaintextUtf8.length === 0) {
    throw new Error('ECBT.D exige senha e payload UTF-8 não vazios.');
  }
  const serialLower = params.serialHex.toLowerCase();
  const { salt, deterministicIv, aad } = await deriveTypeDKdfMaterial(
    serialLower,
    params.family,
    params.keyId,
  );
  const aesKey = await deriveTypeDAesKey(params.passphrase, salt, iterations, 'encrypt');
  const gcmParams: AesGcmParams = {
    name: 'AES-GCM',
    iv: deterministicIv,
    additionalData: aad,
    tagLength: TYPE_D_TAG_BITS,
  };
  const cipherBuffer = await getSubtleCrypto().encrypt(
    gcmParams,
    aesKey,
    utf8ToBytes(params.plaintextUtf8),
  );
  const fullCipherBytes = toOwnedBytes(new Uint8Array(cipherBuffer));
  const ctBody = toOwnedBytes(
    fullCipherBytes.subarray(0, fullCipherBytes.byteLength - TYPE_D_TAG_BYTES),
  );
  const tagBytes = toOwnedBytes(
    fullCipherBytes.subarray(fullCipherBytes.byteLength - TYPE_D_TAG_BYTES),
  );

  const prefix =
    params.useColonNotation === true
      ? `ECBT.D:${params.serialHex}`
      : `ECBT.D${params.serialHex}`;
  const ivSeg = encodeHyphenSafeBase64(deterministicIv);
  const tagSeg = encodeHyphenSafeBase64(tagBytes);
  const ctSeg = encodeHyphenSafeBase64(ctBody);

  return [prefix, params.family, params.keyId, ivSeg, tagSeg, ctSeg, 'D.TBCE'].join('-');
}

export async function decryptEcbtTypeDKey(
  rawKeyInput: string,
  passphrase: string | undefined,
  kdfIterations: number = DEFAULT_TYPE_D_KDF_ITERATIONS,
): Promise<DecryptTypeDKeyResult> {
  const { normalizedKey } = normalizePortableKeyTransport(rawKeyInput);
  const inspection = inspectPortableKey(normalizedKey);
  if (!inspection.ok || inspection.formatType !== 'D') {
    return {
      ok: false,
      plaintextUtf8: null,
      errorCode: 'ERR_INSPECTION_FAILED',
      diagnostic: `Chave não corresponde a um contêiner ECBT.D válido (${inspection.machineCodes.join(', ')}).`,
    };
  }

  if (typeof passphrase !== 'string' || passphrase.length === 0) {
    return {
      ok: false,
      plaintextUtf8: null,
      errorCode: 'ERR_ECBT_D_PASSPHRASE_REQUIRED',
      diagnostic:
        'Contêiner cifrado ECBT.D detectado com segurança; informe a senha para decifragem AES-256-GCM.',
    };
  }

  if (
    !Number.isInteger(kdfIterations) ||
    kdfIterations < MIN_TYPE_D_KDF_ITERATIONS ||
    kdfIterations > MAX_TYPE_D_KDF_ITERATIONS
  ) {
    return {
      ok: false,
      plaintextUtf8: null,
      errorCode: 'ERR_ECBT_D_INVALID_KDF_ITERATIONS',
      diagnostic: 'Parâmetro de iterações PBKDF2-SHA256 fora da faixa segura permitida.',
    };
  }

  const segments = normalizedKey.split('-');
  const family = segments[1] ?? '';
  const keyId = segments[2] ?? '';
  const ivSeg = segments[3] ?? '';
  const tagSeg = segments[4] ?? '';
  const ctSeg = segments[5] ?? '';
  const serialHexMeta = inspection.metadata['serialHex'];
  const serialHexLower =
    typeof serialHexMeta === 'string' ? serialHexMeta.toLowerCase() : '';

  const ivBytes = decodeFlexibleBase64(ivSeg);
  const tagBytes = decodeFlexibleBase64(tagSeg);
  const ctBytes = decodeFlexibleBase64(ctSeg);

  if (
    serialHexLower.length !== 7 ||
    ivBytes === null ||
    ivBytes.byteLength !== TYPE_D_IV_BYTES ||
    tagBytes === null ||
    tagBytes.byteLength !== TYPE_D_TAG_BYTES ||
    ctBytes === null ||
    ctBytes.byteLength === 0
  ) {
    return {
      ok: false,
      plaintextUtf8: null,
      errorCode: 'ERR_ECBT_D_MALFORMED_CRYPTO_PARAMS',
      diagnostic:
        'Parâmetros criptográficos do cofre ECBT.D (IV 96-bit, tag GCM 128-bit ou ciphertext) estão malformados.',
    };
  }

  try {
    const { salt, aad } = await deriveTypeDKdfMaterial(serialHexLower, family, keyId);
    const aesKey = await deriveTypeDAesKey(passphrase, salt, kdfIterations, 'decrypt');
    const combined = concatBytes(ctBytes, tagBytes);
    const gcmParams: AesGcmParams = {
      name: 'AES-GCM',
      iv: ivBytes,
      additionalData: aad,
      tagLength: TYPE_D_TAG_BITS,
    };
    const plainBuffer = await getSubtleCrypto().decrypt(gcmParams, aesKey, combined);
    const plaintextUtf8 = new TextDecoder('utf-8', { fatal: true }).decode(plainBuffer);
    return {
      ok: true,
      plaintextUtf8,
      errorCode: null,
      diagnostic: 'Cofre criptografado ECBT.D decifrado e autenticado com integridade AES-256-GCM.',
    };
  } catch (err: unknown) {
    const errTag = err instanceof Error ? err.name : 'AuthError';
    return {
      ok: false,
      plaintextUtf8: null,
      errorCode: 'ERR_ECBT_D_WRONG_PASSPHRASE_OR_TAMPERED',
      diagnostic: `Bloqueio seguro do cofre ECBT.D (${errTag}): senha incorreta, ciphertext adulterado ou metadados AAD divergentes.`,
    };
  }
}

function validateTwinElement(raw: unknown): raw is TwinElement {
  if (!isPlainRecord(raw)) return false;
  if (
    typeof raw['id'] !== 'string' ||
    raw['id'].length === 0 ||
    typeof raw['partitionId'] !== 'string' ||
    typeof raw['family'] !== 'string' ||
    typeof raw['label'] !== 'string'
  ) {
    return false;
  }
  const pos = raw['position'];
  const dim = raw['dimensions'];
  const attrs = raw['attributes'];
  if (!isPlainRecord(pos) || !isPlainRecord(dim) || !isPlainRecord(attrs)) {
    return false;
  }
  if (
    typeof pos['x'] !== 'number' ||
    !Number.isFinite(pos['x']) ||
    typeof pos['y'] !== 'number' ||
    !Number.isFinite(pos['y']) ||
    typeof pos['z'] !== 'number' ||
    !Number.isFinite(pos['z'])
  ) {
    return false;
  }
  if (
    typeof dim['width'] !== 'number' ||
    dim['width'] <= 0 ||
    typeof dim['depth'] !== 'number' ||
    dim['depth'] <= 0 ||
    typeof dim['height'] !== 'number' ||
    dim['height'] <= 0
  ) {
    return false;
  }
  return true;
}

function validateObservation(raw: unknown): raw is AnalyticalObservation {
  if (!isPlainRecord(raw)) return false;
  const matrix = raw['matrix'];
  const unit = raw['unit'];
  const conc = raw['concentration'];
  if (
    typeof raw['id'] !== 'string' ||
    typeof raw['elementId'] !== 'string' ||
    typeof raw['campaignCode'] !== 'string' ||
    typeof raw['sampledAtIso'] !== 'string' ||
    typeof raw['substanceKey'] !== 'string' ||
    typeof matrix !== 'string' ||
    !VALID_MATRICES.has(matrix) ||
    (unit !== 'ug/L' && unit !== 'mg/kg') ||
    typeof conc !== 'number' ||
    !Number.isFinite(conc) ||
    conc < 0
  ) {
    return false;
  }
  if (raw['belowDetectionLimit'] !== undefined && typeof raw['belowDetectionLimit'] !== 'boolean') {
    return false;
  }
  return true;
}

function validateHistoricPayload(
  raw: unknown,
  expectedFormat: HistoricGenerationFormat,
): { readonly ok: true; readonly payload: HistoricPayloadData } | { readonly ok: false; readonly code: LegacyUpgradeErrorCode; readonly reason: string } {
  if (!isPlainRecord(raw)) {
    return {
      ok: false,
      code: 'ERR_CORRUPTED_JSON_PAYLOAD',
      reason: 'Payload JSON decodificado não é um objeto válido.',
    };
  }

  const gen = raw['schemaGeneration'];
  if (typeof gen !== 'string' || !VALID_GENERATIONS.has(gen) || gen !== expectedFormat) {
    return {
      ok: false,
      code: 'ERR_PAYLOAD_SCHEMA_MISMATCH',
      reason: `Geração declarada no payload ("${String(gen)}") diverge do formato da chave ("${expectedFormat}").`,
    };
  }

  const vertical = raw['vertical'];
  const crsEpsg = raw['crsEpsg'];
  if (
    typeof raw['projectId'] !== 'string' ||
    raw['projectId'].trim().length === 0 ||
    typeof raw['title'] !== 'string' ||
    raw['title'].trim().length === 0 ||
    typeof vertical !== 'string' ||
    !VALID_VERTICALS.has(vertical) ||
    typeof crsEpsg !== 'number' ||
    !Number.isInteger(crsEpsg) ||
    crsEpsg < 1000 ||
    crsEpsg > 99999 ||
    typeof raw['locale'] !== 'string' ||
    typeof raw['emittedAtIso'] !== 'string' ||
    typeof raw['declarantName'] !== 'string' ||
    typeof raw['notes'] !== 'string' ||
    (raw['legacySealRef'] !== null && typeof raw['legacySealRef'] !== 'string') ||
    !Array.isArray(raw['partitions']) ||
    !Array.isArray(raw['elements']) ||
    !Array.isArray(raw['observations']) ||
    !Array.isArray(raw['conditions']) ||
    !Array.isArray(raw['ghgInputs']) ||
    !Array.isArray(raw['lcaInputs']) ||
    !isPlainRecord(raw['extraLegacyFields'])
  ) {
    return {
      ok: false,
      code: 'ERR_CORRUPTED_JSON_PAYLOAD',
      reason: 'Campos estruturais obrigatórios do payload histórico ausentes ou inválidos.',
    };
  }

  for (const el of raw['elements']) {
    if (!validateTwinElement(el)) {
      return {
        ok: false,
        code: 'ERR_CORRUPTED_JSON_PAYLOAD',
        reason: 'Elemento espacial inválido encontrado no payload legado.',
      };
    }
  }

  for (const obs of raw['observations']) {
    if (!validateObservation(obs)) {
      return {
        ok: false,
        code: 'ERR_CORRUPTED_JSON_PAYLOAD',
        reason: 'Observação analítica inválida encontrada no payload legado.',
      };
    }
  }

  return {
    ok: true,
    payload: raw as unknown as HistoricPayloadData,
  };
}

function decodePayloadSegmentToJson(
  payloadSeg: string,
  expectedFormat: HistoricGenerationFormat,
):
  | { readonly ok: true; readonly payload: HistoricPayloadData }
  | { readonly ok: false; readonly code: LegacyUpgradeErrorCode; readonly reason: string } {
  const bytes = decodeFlexibleBase64(payloadSeg);
  if (bytes === null) {
    return {
      ok: false,
      code: 'ERR_INVALID_PAYLOAD_ENCODING',
      reason: `Segmento de carga útil da geração ${expectedFormat} possui codificação base64 inválida ou truncada.`,
    };
  }

  let utf8: string;
  try {
    utf8 = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      code: 'ERR_INVALID_UTF8_PAYLOAD',
      reason: `Carga útil decodificada não é UTF-8 íntegro (${detail}).`,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(utf8);
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      code: 'ERR_CORRUPTED_JSON_PAYLOAD',
      reason: `Payload JSON corrompido ou truncado (${detail}).`,
    };
  }

  return validateHistoricPayload(parsed, expectedFormat);
}

function toTwinProjectSnapshot(payload: HistoricPayloadData): TwinProjectSnapshot {
  return {
    projectId: payload.projectId,
    title: payload.title,
    vertical: payload.vertical,
    crsEpsg: payload.crsEpsg,
    updatedAtIso: payload.emittedAtIso,
    elements: payload.elements,
    observations: payload.observations,
    conditions: payload.conditions,
    ghgInputs: payload.ghgInputs,
    lcaInputs: payload.lcaInputs,
  };
}

function buildUpgradeFailure(params: {
  readonly errorCode: LegacyUpgradeErrorCode;
  readonly humanDiagnostic: string;
  readonly inspection: LegacyKeyInspection;
  readonly transportWhitespaceNormalized: boolean;
  readonly originalFormat: HistoricGenerationFormat | null;
}): UpgradeLegacyToEcbtV2Result {
  return {
    ok: false,
    errorCode: params.errorCode,
    humanDiagnostic: params.humanDiagnostic,
    inspection: params.inspection,
    transportWhitespaceNormalized: params.transportWhitespaceNormalized,
    originalFormat: params.originalFormat,
    decryptedTypeD: false,
    zeroDataLossVerified: false,
    roundTripCheck: null,
    upgradedArtifact: null,
    serializedV2Json: null,
  };
}

export async function upgradeLegacyArtifactToEcbtV2(
  rawKeyInput: string,
  options?: UpgradeLegacyOptions,
): Promise<UpgradeLegacyToEcbtV2Result> {
  const { normalizedKey, transportWhitespaceNormalized } =
    normalizePortableKeyTransport(rawKeyInput);
  const inspection = inspectPortableKey(normalizedKey);
  const supported = isLegacyKeySupported(normalizedKey);
  const format = mapFormatTypeToGeneration(inspection.formatType);

  if (!inspection.ok || !supported) {
    return buildUpgradeFailure({
      errorCode: 'ERR_INSPECTION_FAILED',
      humanDiagnostic: `Chave rejeitada na inspeção estrutural: ${inspection.humanExplanation}`,
      inspection,
      transportWhitespaceNormalized,
      originalFormat: format,
    });
  }

  if (format === null) {
    return buildUpgradeFailure({
      errorCode: 'ERR_UNSUPPORTED_FORMAT_FOR_UPGRADE',
      humanDiagnostic: `Formato "${String(inspection.formatType)}" não requer migração legada ou não pertence a ECO1..4 / ECBT.A..D.`,
      inspection,
      transportWhitespaceNormalized,
      originalFormat: null,
    });
  }

  const segments = normalizedKey.split('-');
  let decodedPayload: HistoricPayloadData | null = null;
  let decryptedTypeD = false;

  if (format === 'ECO1') {
    if (segments.length !== 3) {
      return buildUpgradeFailure({
        errorCode: 'ERR_INVALID_SEGMENT_COUNT_FOR_FORMAT',
        humanDiagnostic: `Chave ECO1 esperada com 3 segmentos, recebido ${segments.length}.`,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    const decoded = decodePayloadSegmentToJson(segments[2] ?? '', 'ECO1');
    if (!decoded.ok) {
      return buildUpgradeFailure({
        errorCode: decoded.code,
        humanDiagnostic: decoded.reason,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    decodedPayload = decoded.payload;
  } else if (format === 'ECO2') {
    if (segments.length !== 4) {
      return buildUpgradeFailure({
        errorCode: 'ERR_INVALID_SEGMENT_COUNT_FOR_FORMAT',
        humanDiagnostic: `Chave ECO2 esperada com 4 segmentos, recebido ${segments.length}.`,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    const epsgSeg = segments[2] ?? '';
    const epsgMatch = ECO2_EPSG_SEGMENT_RE.exec(epsgSeg);
    if (epsgMatch === null) {
      return buildUpgradeFailure({
        errorCode: 'ERR_CORRUPTED_JSON_PAYLOAD',
        humanDiagnostic: `Segmento CRS "${epsgSeg}" inválido para ECO2 (esperado EPSG<código>).`,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    const decoded = decodePayloadSegmentToJson(segments[3] ?? '', 'ECO2');
    if (!decoded.ok) {
      return buildUpgradeFailure({
        errorCode: decoded.code,
        humanDiagnostic: decoded.reason,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    if (Number(epsgMatch[1]) !== decoded.payload.crsEpsg) {
      return buildUpgradeFailure({
        errorCode: 'ERR_PAYLOAD_SCHEMA_MISMATCH',
        humanDiagnostic: `Código CRS do cabeçalho ECO2 (${epsgSeg}) diverge do payload (EPSG:${decoded.payload.crsEpsg}).`,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    decodedPayload = decoded.payload;
  } else if (format === 'ECO3') {
    if (segments.length !== 5) {
      return buildUpgradeFailure({
        errorCode: 'ERR_INVALID_SEGMENT_COUNT_FOR_FORMAT',
        humanDiagnostic: `Chave ECO3 esperada com 5 segmentos, recebido ${segments.length}.`,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    const family = segments[1] ?? '';
    const payloadSeg = segments[3] ?? '';
    const declaredCrc = (segments[4] ?? '').toLowerCase();
    const computedCrc = crc32Hex8(`ECO3:${family}:${payloadSeg}`);
    if (computedCrc !== declaredCrc) {
      return buildUpgradeFailure({
        errorCode: 'ERR_CRC32_MISMATCH',
        humanDiagnostic: `CRC-32 da chave ECO3 divergente (esperado ${declaredCrc}, calculado ${computedCrc}).`,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    const decoded = decodePayloadSegmentToJson(payloadSeg, 'ECO3');
    if (!decoded.ok) {
      return buildUpgradeFailure({
        errorCode: decoded.code,
        humanDiagnostic: decoded.reason,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    decodedPayload = decoded.payload;
  } else if (format === 'ECO4') {
    if (segments.length !== 6) {
      return buildUpgradeFailure({
        errorCode: 'ERR_INVALID_SEGMENT_COUNT_FOR_FORMAT',
        humanDiagnostic: `Chave ECO4 esperada com 6 segmentos, recebido ${segments.length}.`,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    const family = segments[1] ?? '';
    const payloadSeg = segments[4] ?? '';
    const declaredDigest16 = (segments[5] ?? '').toLowerCase();
    const computedDigest16 = (await sha256Hex(`ECO4:${family}:${payloadSeg}`)).slice(0, 16);
    if (computedDigest16 !== declaredDigest16) {
      return buildUpgradeFailure({
        errorCode: 'ERR_ECO4_DIGEST_MISMATCH',
        humanDiagnostic: `Digest SHA-256 parcial de ECO4 divergente (esperado ${declaredDigest16}, calculado ${computedDigest16}).`,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    const decoded = decodePayloadSegmentToJson(payloadSeg, 'ECO4');
    if (!decoded.ok) {
      return buildUpgradeFailure({
        errorCode: decoded.code,
        humanDiagnostic: decoded.reason,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    decodedPayload = decoded.payload;
  } else if (format === 'ECBT.A') {
    const salt = segments[2] ?? '';
    const declaredCheck = (segments[3] ?? '').toLowerCase();
    const payloadSeg = segments[4] ?? '';
    const computedCheck = fnv1aHex8(`${salt}:${payloadSeg}`);
    if (computedCheck !== declaredCheck) {
      return buildUpgradeFailure({
        errorCode: 'ERR_CHECKSUM_MISMATCH',
        humanDiagnostic: `Checksum do contêiner ECBT.A divergente (esperado ${declaredCheck}, calculado ${computedCheck}).`,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    const decoded = decodePayloadSegmentToJson(payloadSeg, 'ECBT.A');
    if (!decoded.ok) {
      return buildUpgradeFailure({
        errorCode: decoded.code,
        humanDiagnostic: decoded.reason,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    decodedPayload = decoded.payload;
  } else if (format === 'ECBT.B') {
    const salt = segments[6] ?? '';
    const declaredCheck = (segments[7] ?? '').toLowerCase();
    const payloadSeg = segments[8] ?? '';
    const computedCheck = fnv1aHex8(`${salt}:${payloadSeg}`);
    if (computedCheck !== declaredCheck) {
      return buildUpgradeFailure({
        errorCode: 'ERR_CHECKSUM_MISMATCH',
        humanDiagnostic: `Checksum do contêiner ECBT.B divergente (esperado ${declaredCheck}, calculado ${computedCheck}).`,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    const decoded = decodePayloadSegmentToJson(payloadSeg, 'ECBT.B');
    if (!decoded.ok) {
      return buildUpgradeFailure({
        errorCode: decoded.code,
        humanDiagnostic: decoded.reason,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    decodedPayload = decoded.payload;
  } else if (format === 'ECBT.C') {
    const salt = segments[2] ?? '';
    const declaredCrc = (segments[3] ?? '').toLowerCase();
    const payloadSeg = segments[4] ?? '';
    const computedCrc = crc32Hex8(`${salt}:${payloadSeg}`);
    if (computedCrc !== declaredCrc) {
      return buildUpgradeFailure({
        errorCode: 'ERR_CRC32_MISMATCH',
        humanDiagnostic: `CRC-32 do contêiner ECBT.C divergente (esperado ${declaredCrc}, calculado ${computedCrc}).`,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    const decoded = decodePayloadSegmentToJson(payloadSeg, 'ECBT.C');
    if (!decoded.ok) {
      return buildUpgradeFailure({
        errorCode: decoded.code,
        humanDiagnostic: decoded.reason,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    decodedPayload = decoded.payload;
  } else {
    // ECBT.D encrypted AES-256-GCM PBKDF2 vault
    const decryptResult = await decryptEcbtTypeDKey(
      normalizedKey,
      options?.passphrase,
      options?.kdfIterations ?? DEFAULT_TYPE_D_KDF_ITERATIONS,
    );
    if (!decryptResult.ok || decryptResult.plaintextUtf8 === null) {
      return buildUpgradeFailure({
        errorCode: decryptResult.errorCode ?? 'ERR_ECBT_D_WRONG_PASSPHRASE_OR_TAMPERED',
        humanDiagnostic: decryptResult.diagnostic,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(decryptResult.plaintextUtf8);
    } catch (err: unknown) {
      const detail = err instanceof Error ? err.message : String(err);
      return buildUpgradeFailure({
        errorCode: 'ERR_CORRUPTED_JSON_PAYLOAD',
        humanDiagnostic: `Payload JSON decifrado do cofre ECBT.D está corrompido (${detail}).`,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    const validated = validateHistoricPayload(parsed, 'ECBT.D');
    if (!validated.ok) {
      return buildUpgradeFailure({
        errorCode: validated.code,
        humanDiagnostic: validated.reason,
        inspection,
        transportWhitespaceNormalized,
        originalFormat: format,
      });
    }
    decodedPayload = validated.payload;
    decryptedTypeD = true;
  }

  const snapshot = toTwinProjectSnapshot(decodedPayload);
  const envelopeV2 = await buildMultiDigestEnvelopeV2(snapshot);

  const canonicalOriginalPayload = jcsCanonicalize(decodedPayload);
  const originalKeySha256 = await sha256Hex(normalizedKey);
  const originalPayloadSha256 = await sha256Hex(canonicalOriginalPayload);
  const originalPayloadSha3_256 = sha3_256Hex(canonicalOriginalPayload);
  const preservedFieldsCount =
    countLeafFields(inspection.metadata) + countLeafFields(decodedPayload);

  const legacyOriginRecord: LegacyOriginRecord = {
    originalFormat: format,
    originalFormatFamily: inspection.formatFamily,
    originalVersion: inspection.version,
    originalTrustTier: inspection.trustTier,
    cryptographicSignatureVerifiable: inspection.cryptographicSignatureVerifiable,
    originalKeySha256,
    originalPayloadSha256,
    originalPayloadSha3_256,
    preservedFieldsCount,
    transportWhitespaceNormalized,
    inspectionMetadata: inspection.metadata,
    inspectionMachineCodes: inspection.machineCodes,
    originalPayload: decodedPayload,
    upgradedAtIso: options?.upgradedAtIso ?? decodedPayload.emittedAtIso,
  };

  const combinedCanonical = jcsCanonicalize({ snapshot, legacyOriginRecord });
  const envelopeDigests = {
    'sha-256': await sha256Hex(combinedCanonical),
    'sha3-256': sha3_256Hex(combinedCanonical),
  };

  const upgradedArtifact: UpgradedEcbtV2Artifact = {
    containerSchema: envelopeV2.containerSchema,
    canonicalization: envelopeV2.canonicalization,
    digests: envelopeV2.digests,
    invariantsL1: envelopeV2.invariantsL1,
    logicalShadowCells: envelopeV2.logicalShadowCells,
    snapshot,
    legacyOriginRecord,
    envelopeDigests,
    migrationMode: 'additive_zero_loss_v2',
  };

  // Round-trip lossless verification
  const serializedV2Json = jcsCanonicalize(upgradedArtifact);
  const reinspection = inspectPortableKey(serializedV2Json);
  const mismatchedChecks: string[] = [];

  const reinspectedAsNativeV2 =
    reinspection.ok &&
    reinspection.formatFamily === 'native_ecbt_v2' &&
    reinspection.formatType === 'ecbt.container/2.0.0' &&
    reinspection.metadata['hasDualDigests'] === true;

  if (!reinspectedAsNativeV2) {
    mismatchedChecks.push('reinspection_native_v2_failed');
  }

  let roundTripped: UpgradedEcbtV2Artifact | null = null;
  try {
    roundTripped = JSON.parse(serializedV2Json) as UpgradedEcbtV2Artifact;
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : String(err);
    mismatchedChecks.push(`roundtrip_json_parse_failed:${detail}`);
  }

  let dualDigestsVerified = false;
  let payloadDigestMatched = false;
  let envelopeDigestMatched = false;
  let preservedFieldsAfter = 0;

  if (roundTripped !== null) {
    const rtSnapshotCanonical = jcsCanonicalize(roundTripped.snapshot);
    const rtSnapshotSha256 = await sha256Hex(rtSnapshotCanonical);
    const rtSnapshotSha3 = sha3_256Hex(rtSnapshotCanonical);
    dualDigestsVerified =
      HEX_64_RE.test(rtSnapshotSha256) &&
      HEX_64_RE.test(rtSnapshotSha3) &&
      rtSnapshotSha256 === upgradedArtifact.digests['sha-256'] &&
      rtSnapshotSha3 === upgradedArtifact.digests['sha3-256'];
    if (!dualDigestsVerified) {
      mismatchedChecks.push('snapshot_multihash_mismatch');
    }

    const rtPayloadCanonical = jcsCanonicalize(roundTripped.legacyOriginRecord.originalPayload);
    const rtPayloadSha256 = await sha256Hex(rtPayloadCanonical);
    const rtPayloadSha3 = sha3_256Hex(rtPayloadCanonical);
    payloadDigestMatched =
      rtPayloadCanonical === canonicalOriginalPayload &&
      rtPayloadSha256 === originalPayloadSha256 &&
      rtPayloadSha3 === originalPayloadSha3_256;
    if (!payloadDigestMatched) {
      mismatchedChecks.push('legacy_payload_digest_mismatch');
    }

    const rtCombinedCanonical = jcsCanonicalize({
      snapshot: roundTripped.snapshot,
      legacyOriginRecord: roundTripped.legacyOriginRecord,
    });
    const rtEnvSha256 = await sha256Hex(rtCombinedCanonical);
    const rtEnvSha3 = sha3_256Hex(rtCombinedCanonical);
    envelopeDigestMatched =
      rtEnvSha256 === envelopeDigests['sha-256'] &&
      rtEnvSha3 === envelopeDigests['sha3-256'];
    if (!envelopeDigestMatched) {
      mismatchedChecks.push('envelope_multihash_mismatch');
    }

    preservedFieldsAfter =
      countLeafFields(roundTripped.legacyOriginRecord.inspectionMetadata) +
      countLeafFields(roundTripped.legacyOriginRecord.originalPayload);
    if (preservedFieldsAfter !== preservedFieldsCount) {
      mismatchedChecks.push('preserved_fields_count_mismatch');
    }
  }

  const zeroDataLossVerified = mismatchedChecks.length === 0;
  const roundTripCheck: RoundTripLosslessVerification = {
    verified: zeroDataLossVerified,
    reinspectedAsNativeV2,
    dualDigestsVerified,
    payloadDigestMatched,
    envelopeDigestMatched,
    preservedFieldsBefore: preservedFieldsCount,
    preservedFieldsAfter,
    mismatchedChecks,
  };

  if (!zeroDataLossVerified) {
    return {
      ok: false,
      errorCode: 'ERR_ROUND_TRIP_INTEGRITY_FAILED',
      humanDiagnostic: `Falha na verificação de ida e volta sem perda: ${mismatchedChecks.join(', ')}.`,
      inspection,
      transportWhitespaceNormalized,
      originalFormat: format,
      decryptedTypeD,
      zeroDataLossVerified: false,
      roundTripCheck,
      upgradedArtifact: null,
      serializedV2Json: null,
    };
  }

  return {
    ok: true,
    errorCode: null,
    humanDiagnostic: `Artefato legado ${format} migrado de forma aditiva para .ecbt v2 com multihash SHA-256 + SHA3-256 e zero perda de dados verificada (${preservedFieldsCount} campos preservados).`,
    inspection,
    transportWhitespaceNormalized,
    originalFormat: format,
    decryptedTypeD,
    zeroDataLossVerified: true,
    roundTripCheck,
    upgradedArtifact,
    serializedV2Json,
  };
}

function wrapAsEmailWhatsApp(cleanKey: string): string {
  const chunkSize = 44;
  const lines: string[] = [];
  for (let i = 0; i < cleanKey.length; i += chunkSize) {
    lines.push(cleanKey.slice(i, i + chunkSize));
  }
  return `  \uFEFF${lines.join('\r\n  \u200B')}\n  `;
}

function tamperSegmentChar(segment: string, index: number): string {
  const pos = Math.max(0, Math.min(segment.length - 1, index));
  const current = segment.charAt(pos);
  const replacement = current === 'A' ? 'B' : 'A';
  return `${segment.slice(0, pos)}${replacement}${segment.slice(pos + 1)}`;
}

async function encodeLegacyFixtureKey(params: {
  readonly payload: HistoricPayloadData;
  readonly familyCode: string;
  readonly serialHex?: string;
  readonly salt?: string;
  readonly keyId?: string;
  readonly useColon?: boolean;
  readonly truncatedSignature?: boolean;
  readonly sealTag?: string;
  readonly passphrase?: string;
  readonly wrapTransport?: boolean;
}): Promise<string> {
  const payloadSeg = encodeHyphenSafeBase64(utf8ToBytes(jcsCanonicalize(params.payload)));
  const format = params.payload.schemaGeneration;
  let cleanKey: string;

  if (format === 'ECO1') {
    cleanKey = ['ECO1', params.familyCode, payloadSeg].join('-');
  } else if (format === 'ECO2') {
    cleanKey = ['ECO2', params.familyCode, `EPSG${params.payload.crsEpsg}`, payloadSeg].join('-');
  } else if (format === 'ECO3') {
    const crc = crc32Hex8(`ECO3:${params.familyCode}:${payloadSeg}`);
    cleanKey = [
      'ECO3',
      params.familyCode,
      `P${params.payload.partitions.length}`,
      payloadSeg,
      crc,
    ].join('-');
  } else if (format === 'ECO4') {
    const sealTag = params.sealTag ?? 'ISO14021DECL';
    const digest16 = (await sha256Hex(`ECO4:${params.familyCode}:${payloadSeg}`)).slice(0, 16);
    cleanKey = [
      'ECO4',
      params.familyCode,
      `SEAL${sealTag}`,
      `GUT${params.payload.conditions.length}`,
      payloadSeg,
      digest16,
    ].join('-');
  } else if (format === 'ECBT.A') {
    const serial = params.serialHex ?? '0000001';
    const salt = params.salt ?? 'saltA01';
    const check = fnv1aHex8(`${salt}:${payloadSeg}`);
    const prefix = params.useColon === true ? `ECBT.A:${serial}` : `ECBT.A${serial}`;
    cleanKey = [prefix, params.familyCode, salt, check, payloadSeg, 'A.TBCE'].join('-');
  } else if (format === 'ECBT.B') {
    const serial = params.serialHex ?? '0000002';
    const salt = params.salt ?? 'saltB01';
    const keyId = params.keyId ?? 'kid2026b01';
    const check = fnv1aHex8(`${salt}:${payloadSeg}`);
    const prevHash = (await sha256Hex(`prev:${serial}:${params.familyCode}`)).slice(0, 16);
    const merkleRoot = (await sha256Hex(`merkle:${payloadSeg}`)).slice(0, 16);
    const sigPart1 = await sha256Bytes(
      utf8ToBytes(`sig1:${keyId}:${merkleRoot}:${payloadSeg}`),
    );
    const sigPart2 = await sha256Bytes(
      utf8ToBytes(`sig2:${keyId}:${merkleRoot}:${payloadSeg}`),
    );
    const fullSig86 = encodeHyphenSafeBase64(concatBytes(sigPart1, sigPart2));
    const signature = params.truncatedSignature === true ? fullSig86.slice(0, 64) : fullSig86;
    const prefix = params.useColon === true ? `ECBT.B:${serial}` : `ECBT.B${serial}`;
    cleanKey = [
      prefix,
      params.familyCode,
      keyId,
      prevHash,
      merkleRoot,
      signature,
      salt,
      check,
      payloadSeg,
      'B.TBCE',
    ].join('-');
  } else if (format === 'ECBT.C') {
    const serial = params.serialHex ?? '0000003';
    const salt = params.salt ?? 'saltC01';
    const crc = crc32Hex8(`${salt}:${payloadSeg}`);
    const prefix = params.useColon === true ? `ECBT.C:${serial}` : `ECBT.C${serial}`;
    cleanKey = [prefix, params.familyCode, salt, crc, payloadSeg, 'C.TBCE'].join('-');
  } else {
    cleanKey = await encodeEcbtTypeDKey({
      serialHex: params.serialHex ?? '0000004',
      family: params.familyCode,
      keyId: params.keyId ?? 'vault2026d01',
      plaintextUtf8: jcsCanonicalize(params.payload),
      passphrase: params.passphrase ?? 'ecbt-d-default-passphrase-2026!',
      ...(params.useColon === true ? { useColonNotation: true } : {}),
    });
  }

  return params.wrapTransport === true ? wrapAsEmailWhatsApp(cleanKey) : cleanKey;
}

export async function buildHistoricCompatibilityCorpus(): Promise<HistoricCompatibilityCorpus> {
  interface FixtureSeed {
    readonly fixtureId: string;
    readonly description: string;
    readonly familyCode: string;
    readonly serialHex?: string;
    readonly salt?: string;
    readonly keyId?: string;
    readonly useColon?: boolean;
    readonly truncatedSignature?: boolean;
    readonly sealTag?: string;
    readonly passphrase?: string;
    readonly wrongPassphrase?: string;
    readonly wrapTransport?: boolean;
    readonly tags: readonly string[];
    readonly payload: HistoricPayloadData;
  }

  const seeds: readonly FixtureSeed[] = [
    // 1. ECO1 — GAC Cubatão (fev/2026, pt-BR accents, SIRGAS 2000 EPSG:31983)
    {
      fixtureId: 'hist-01-eco1-gac-cubatao',
      description: 'ECO1 legado fev/2026 — GAC Cubatão com acentuação pt-BR e SIRGAS 2000 EPSG:31983',
      familyCode: 'GAC',
      tags: ['eco1', 'gac', 'pt-br', 'epsg-31983'],
      payload: {
        schemaGeneration: 'ECO1',
        projectId: 'gac-cubatao-2026-01',
        title: 'Área Contaminada — Refinaria Cubatão (Investigação Confirmatória)',
        vertical: 'contaminated_sites',
        crsEpsg: 31983,
        locale: 'pt-BR',
        emittedAtIso: '2026-02-05T11:20:00Z',
        declarantName: 'Eng. Helena Álvares — Autodeclaração ISO 14021',
        partitions: ['part-principal'],
        elements: [
          {
            id: 'pm-01',
            partitionId: 'part-principal',
            family: 'monitoring_well',
            label: 'Poço de Monitoramento PM-01 (Área de Tancagem)',
            position: { x: 356120.4, y: 7359480.8, z: 0 },
            dimensions: { width: 0.15, depth: 0.15, height: 12 },
            attributes: { screenTopM: -3.0, screenBottomM: -9.5, waterLevelM: -4.1 },
          },
        ],
        observations: [
          {
            id: 'obs-01-benz',
            elementId: 'pm-01',
            campaignCode: 'CAMP-2026-02',
            sampledAtIso: '2026-02-04T09:15:00Z',
            substanceKey: 'benzene',
            matrix: 'groundwater',
            concentration: 14.8,
            unit: 'ug/L',
          },
        ],
        conditions: [],
        ghgInputs: [],
        lcaInputs: [],
        legacySealRef: null,
        notes: 'Primeiro lote histórico ECO1 emitido em fevereiro/2026 — concentração 14,8 µg/L.',
        extraLegacyFields: {
          legacyBuild: 'eco1-feb2026',
          sirgasDatum: 'SIRGAS2000_UTM23S',
          conamaRef: 'CONAMA-420-2009',
        },
      },
    },
    // 2. ECO1 — Barragens (fev/2026)
    {
      fixtureId: 'hist-02-eco1-dam-quadrilatero',
      description: 'ECO1 legado fev/2026 — Barragem de Rejeitos São Vicente com piezometria',
      familyCode: 'DAM',
      tags: ['eco1', 'geotech_dams', 'pt-br', 'epsg-31983'],
      payload: {
        schemaGeneration: 'ECO1',
        projectId: 'dam-sv-2026-02',
        title: 'Barragem de Rejeitos São Vicente — Monitoramento Piezométrico',
        vertical: 'geotech_dams',
        crsEpsg: 31983,
        locale: 'pt-BR',
        emittedAtIso: '2026-02-14T14:40:00Z',
        declarantName: 'Geol. Márcio Conceição — Autodeclaração ISO 14021',
        partitions: ['part-macico-sul'],
        elements: [
          {
            id: 'pz-sul-01',
            partitionId: 'part-macico-sul',
            family: 'monitoring_well',
            label: 'Piezômetro de Casagrande PZ-01 — Ombreira Direita',
            position: { x: 618420.0, y: 7782110.5, z: 0 },
            dimensions: { width: 0.12, depth: 0.12, height: 18 },
            attributes: { screenTopM: -5.0, screenBottomM: -14.0, waterLevelM: -6.8 },
          },
        ],
        observations: [
          {
            id: 'obs-02-as',
            elementId: 'pz-sul-01',
            campaignCode: 'DAM-2026-Q1',
            sampledAtIso: '2026-02-13T16:00:00Z',
            substanceKey: 'arsenic',
            matrix: 'groundwater',
            concentration: 4.2,
            unit: 'ug/L',
          },
        ],
        conditions: [],
        ghgInputs: [],
        lcaInputs: [],
        legacySealRef: null,
        notes: 'Fator de segurança estável; inspeção visual de crista sem surgência.',
        extraLegacyFields: {
          legacyBuild: 'eco1-dam-r2',
          damClass: 'PNSB-Alto-DPA',
          factorOfSafety: 1.62,
        },
      },
    },
    // 3. ECO1 — Mineração (mar/2026)
    {
      fixtureId: 'hist-03-eco1-mining-carajas',
      description: 'ECO1 legado mar/2026 — Mineração e agregados com solo industrial',
      familyCode: 'MIN',
      tags: ['eco1', 'mining_aggregates', 'pt-br'],
      payload: {
        schemaGeneration: 'ECO1',
        projectId: 'min-carajas-2026-03',
        title: 'Complexo Minerário Serra Norte — Pilha de Estéril Oeste',
        vertical: 'mining_aggregates',
        crsEpsg: 31982,
        locale: 'pt-BR',
        emittedAtIso: '2026-03-02T08:30:00Z',
        declarantName: 'Eng. Renata Paixão — Autodeclaração ISO 14021',
        partitions: ['part-cava-oeste'],
        elements: [
          {
            id: 'est-01',
            partitionId: 'part-cava-oeste',
            family: 'soil_stratum',
            label: 'Estrato Laterítico — Bancada 420m',
            position: { x: 584100.0, y: 9328540.0, z: -2 },
            dimensions: { width: 45, depth: 30, height: 6 },
            attributes: { lithology: 'laterita_ferruginosa', densityKgM3: 2450 },
          },
        ],
        observations: [
          {
            id: 'obs-03-pb',
            elementId: 'est-01',
            campaignCode: 'MIN-2026-03',
            sampledAtIso: '2026-03-01T13:10:00Z',
            substanceKey: 'lead',
            matrix: 'soil_industrial',
            concentration: 118.5,
            unit: 'mg/kg',
          },
        ],
        conditions: [],
        ghgInputs: [],
        lcaInputs: [],
        legacySealRef: null,
        notes: 'Amostragem composta em malha sistemática para drenagem ácida de rocha.',
        extraLegacyFields: {
          legacyBuild: 'eco1-min-r3',
          benchElevationM: 420,
          acidMineDrainageRisk: false,
        },
      },
    },
    // 4. ECO2 — CRS EPSG:31983 + Censored <LD observations
    {
      fixtureId: 'hist-04-eco2-gac-sirgas-ld',
      description: 'ECO2 com SIRGAS 2000 EPSG:31983 e concentrações censuradas <LD sem zero silencioso',
      familyCode: 'GAC',
      tags: ['eco2', 'epsg-31983', 'censored-ld', 'pt-br'],
      payload: {
        schemaGeneration: 'ECO2',
        projectId: 'gac-paulista-2026-04',
        title: 'Pluma Clorada — Distrito Industrial de Paulínia (<LD Preservado)',
        vertical: 'contaminated_sites',
        crsEpsg: 31983,
        locale: 'pt-BR',
        emittedAtIso: '2026-03-19T10:05:00Z',
        declarantName: 'Dr. Tiago Siqueira — Autodeclaração ISO 14021',
        partitions: ['part-aquifero-raso'],
        elements: [
          {
            id: 'pm-04a',
            partitionId: 'part-aquifero-raso',
            family: 'monitoring_well',
            label: 'Poço PM-04A (Jusante Hidráulica)',
            position: { x: 279310.25, y: 7479820.75, z: 0 },
            dimensions: { width: 0.15, depth: 0.15, height: 14 },
            attributes: { screenTopM: -4.0, screenBottomM: -11.0, waterLevelM: -5.2 },
          },
        ],
        observations: [
          {
            id: 'obs-04-tce-ld',
            elementId: 'pm-04a',
            campaignCode: 'CAMP-2026-03',
            sampledAtIso: '2026-03-18T11:45:00Z',
            substanceKey: 'trichloroethene',
            matrix: 'groundwater',
            concentration: 0.5,
            unit: 'ug/L',
            belowDetectionLimit: true,
          },
          {
            id: 'obs-04-vc-ld',
            elementId: 'pm-04a',
            campaignCode: 'CAMP-2026-03',
            sampledAtIso: '2026-03-18T11:50:00Z',
            substanceKey: 'vinyl_chloride',
            matrix: 'groundwater',
            concentration: 0.25,
            unit: 'ug/L',
            belowDetectionLimit: true,
          },
        ],
        conditions: [],
        ghgInputs: [],
        lcaInputs: [],
        legacySealRef: null,
        notes: 'Resultados reportados como <LD (<0,5 µg/L e <0,25 µg/L) preservados sem substituição por zero.',
        extraLegacyFields: {
          censoredDisplayToken: '<LD',
          epsgAuthority: 'EPSG:31983',
          labMethod: 'EPA-8260D',
        },
      },
    },
    // 5. ECO2 — Arabic RTL (ar-SA) Unicode edge case
    {
      fixtureId: 'hist-05-eco2-arabic-rtl-site',
      description: 'ECO2 com Unicode Árabe RTL (ar-SA), coordenadas UTM e amostra <LD em solo',
      familyCode: 'GAC',
      tags: ['eco2', 'arabic-rtl', 'unicode', 'censored-ld'],
      payload: {
        schemaGeneration: 'ECO2',
        projectId: 'gac-riyadh-2026-05',
        title: 'موقع المعالجة البيئية — الرياض — القطاع الشمالي',
        vertical: 'contaminated_sites',
        crsEpsg: 32638,
        locale: 'ar-SA',
        emittedAtIso: '2026-03-27T07:15:00Z',
        declarantName: 'م. طارق المنصور — إعلان ذاتي ISO 14021',
        partitions: ['part-north-rtl'],
        elements: [
          {
            id: 'sb-rtl-01',
            partitionId: 'part-north-rtl',
            family: 'soil_stratum',
            label: 'عينة التربة السطحية — نقطة المراقبة الأولى',
            position: { x: 672410.5, y: 2731980.2, z: -1 },
            dimensions: { width: 10, depth: 10, height: 3 },
            attributes: { direction: 'rtl', horizonCode: 'A1' },
          },
        ],
        observations: [
          {
            id: 'obs-05-pah-ld',
            elementId: 'sb-rtl-01',
            campaignCode: 'RIY-2026-01',
            sampledAtIso: '2026-03-26T06:40:00Z',
            substanceKey: 'benzo_a_pyrene',
            matrix: 'soil_residential',
            concentration: 0.05,
            unit: 'mg/kg',
            belowDetectionLimit: true,
          },
        ],
        conditions: [],
        ghgInputs: [],
        lcaInputs: [],
        legacySealRef: null,
        notes: 'تقرير فني ثنائي اللغة: <LD (<0.05 mg/kg) — preservação integral de caracteres árabes RTL.',
        extraLegacyFields: {
          rtlLocale: 'ar-SA',
          arabicNote: 'نتائج التحليل دون حد الكشف',
          censoredFlag: '<LD',
        },
      },
    },
    // 6. ECO2 — Email / WhatsApp line-wrap & whitespace transport edge case
    {
      fixtureId: 'hist-06-eco2-whatsapp-wrapped',
      description: 'ECO2 colada com quebras de linha CRLF, espaços e ZWSP de e-mail/WhatsApp',
      familyCode: 'ATM',
      wrapTransport: true,
      tags: ['eco2', 'whatsapp-wrap', 'email-wrap', 'epsg-31983'],
      payload: {
        schemaGeneration: 'ECO2',
        projectId: 'atm-abc-2026-06',
        title: 'Inventário de Emissões Atmosféricas — Polo Petroquímico do ABC',
        vertical: 'atmospheric_emissions',
        crsEpsg: 31983,
        locale: 'pt-BR',
        emittedAtIso: '2026-04-03T15:10:00Z',
        declarantName: 'Eng. Patrícia Nogueira — Autodeclaração ISO 14021',
        partitions: ['part-chamine-01'],
        elements: [
          {
            id: 'src-ch-01',
            partitionId: 'part-chamine-01',
            family: 'emission_source',
            label: 'Chaminé Caldeira Auxiliar nº 01',
            position: { x: 348900.0, y: 7384120.0, z: 24 },
            dimensions: { width: 2.2, depth: 2.2, height: 28 },
            attributes: { stackTempC: 165, flowRateNm3h: 18500 },
          },
        ],
        observations: [],
        conditions: [],
        ghgInputs: [
          {
            id: 'ghg-06-natgas',
            scope: 1,
            category: 'stationary_combustion_iso14064',
            quantity: 12000,
            unit: 'm3',
            emissionFactorKgCo2ePerUnit: 2.02,
          },
        ],
        lcaInputs: [],
        legacySealRef: null,
        notes: 'Chave compartilhada via mensagem de e-mail/WhatsApp com quebras automáticas de linha.',
        extraLegacyFields: {
          transportChannel: 'email_whatsapp_multiline',
          inventoryStandard: 'ISO-14064-1',
        },
      },
    },
    // 7. ECO3 — Multi-partition GAC envelope with CRC-32
    {
      fixtureId: 'hist-07-eco3-multipart-gac',
      description: 'ECO3 envelope base64url com múltiplas partições, metadados e CRC-32 verificado',
      familyCode: 'GAC',
      tags: ['eco3', 'multipartition', 'epsg-31983', 'pt-br'],
      payload: {
        schemaGeneration: 'ECO3',
        projectId: 'gac-sorocaba-2026-07',
        title: 'Planta Industrial Sorocaba — Remediação por Bombeamento e Tratamento',
        vertical: 'contaminated_sites',
        crsEpsg: 31983,
        locale: 'pt-BR',
        emittedAtIso: '2026-04-18T13:00:00Z',
        declarantName: 'Eng. Felipe Mendonça — Autodeclaração ISO 14021',
        partitions: ['part-fonte-norte', 'part-pluma-central', 'part-receptor-sul'],
        elements: [
          {
            id: 'pm-07-norte',
            partitionId: 'part-fonte-norte',
            family: 'monitoring_well',
            label: 'Poço PM-07N (Zona Fonte)',
            position: { x: 249100.0, y: 7400500.0, z: 0 },
            dimensions: { width: 0.15, depth: 0.15, height: 15 },
            attributes: { screenTopM: -3.5, screenBottomM: -12.0, waterLevelM: -4.9 },
          },
          {
            id: 'rec-07-sul',
            partitionId: 'part-receptor-sul',
            family: 'sensitive_receptor',
            label: 'Córrego Lajeado — Margem Esquerda',
            position: { x: 249280.0, y: 7400210.0, z: -1 },
            dimensions: { width: 12, depth: 60, height: 2 },
            attributes: { receptorClass: 'surface_water' },
          },
        ],
        observations: [
          {
            id: 'obs-07-pce',
            elementId: 'pm-07-norte',
            campaignCode: 'REM-2026-04',
            sampledAtIso: '2026-04-17T08:45:00Z',
            substanceKey: 'tetrachloroethene',
            matrix: 'groundwater',
            concentration: 82.4,
            unit: 'ug/L',
          },
        ],
        conditions: [],
        ghgInputs: [],
        lcaInputs: [],
        legacySealRef: null,
        notes: 'Envelope ECO3 com 3 partições segregadas para governança técnica.',
        extraLegacyFields: {
          partitionCount: 3,
          remediationSystem: 'pump_and_treat_gac',
          crcProtection: 'ieee8023-crc32',
        },
      },
    },
    // 8. ECO3 — Agro Carbon MRV with ISO 14064 inputs
    {
      fixtureId: 'hist-08-eco3-agro-carbon-mrv',
      description: 'ECO3 Agro-Carbono MRV com partições florestais, ISO 14064 e acentuação pt-BR',
      familyCode: 'AGRO',
      tags: ['eco3', 'agro_carbon_mrv', 'pt-br'],
      payload: {
        schemaGeneration: 'ECO3',
        projectId: 'mrv-ipe-2026-08',
        title: 'Fazenda Ipê-Amarelo — Talhão Águas Claras (MRV Solo e Biomassa)',
        vertical: 'agro_carbon_mrv',
        crsEpsg: 31982,
        locale: 'pt-BR',
        emittedAtIso: '2026-05-04T17:20:00Z',
        declarantName: 'Eng. Agr. Camila Furtado — Autodeclaração ISO 14021',
        partitions: ['part-talhao-01', 'part-app-riparian'],
        elements: [
          {
            id: 'soil-08-t1',
            partitionId: 'part-talhao-01',
            family: 'soil_stratum',
            label: 'Perfil de Solo Latossolo Vermelho — 0 a 30 cm',
            position: { x: 412500.0, y: 7854200.0, z: -0.3 },
            dimensions: { width: 100, depth: 100, height: 0.3 },
            attributes: { organicCarbonPct: 2.85, bulkDensityGcm3: 1.24 },
          },
        ],
        observations: [
          {
            id: 'obs-08-cd',
            elementId: 'soil-08-t1',
            campaignCode: 'MRV-2026-05',
            sampledAtIso: '2026-05-03T10:30:00Z',
            substanceKey: 'cadmium',
            matrix: 'soil_agricultural',
            concentration: 0.4,
            unit: 'mg/kg',
            belowDetectionLimit: true,
          },
        ],
        conditions: [],
        ghgInputs: [
          {
            id: 'ghg-08-diesel',
            scope: 1,
            category: 'agricultural_machinery_iso14064',
            quantity: 4500,
            unit: 'L',
            emissionFactorKgCo2ePerUnit: 2.68,
          },
        ],
        lcaInputs: [],
        legacySealRef: null,
        notes: 'Inventário de carbono no solo em plantio direto com integração lavoura-pecuária.',
        extraLegacyFields: {
          biome: 'Cerrado',
          hectares: 480.5,
          methodology: 'ISO-14064-2-MRV',
        },
      },
    },
    // 9. ECO4 — Seal + GUT license conditions
    {
      fixtureId: 'hist-09-eco4-seal-gut-gac',
      description: 'ECO4 com selo de Autodeclaração ISO 14021 e condicionantes de licença GUT',
      familyCode: 'GAC',
      sealTag: 'ISO14021S09',
      tags: ['eco4', 'gut', 'iso-14021', 'epsg-31983'],
      payload: {
        schemaGeneration: 'ECO4',
        projectId: 'gac-santos-2026-09',
        title: 'Terminal Portuário Alemoa — Condicionantes LO e Selo ISO 14021',
        vertical: 'contaminated_sites',
        crsEpsg: 31983,
        locale: 'pt-BR',
        emittedAtIso: '2026-05-22T12:00:00Z',
        declarantName: 'Eng. Gustavo Peixoto — Autodeclaração ISO 14021',
        partitions: ['part-berco-02', 'part-tancagem-norte'],
        elements: [
          {
            id: 'pm-09-berco',
            partitionId: 'part-berco-02',
            family: 'monitoring_well',
            label: 'Poço PM-09B — Limite Estuarino',
            position: { x: 360210.0, y: 7352890.0, z: 0 },
            dimensions: { width: 0.15, depth: 0.15, height: 11 },
            attributes: { screenTopM: -1.5, screenBottomM: -8.5, waterLevelM: -2.4 },
          },
        ],
        observations: [
          {
            id: 'obs-09-naphth',
            elementId: 'pm-09-berco',
            campaignCode: 'LO-2026-S1',
            sampledAtIso: '2026-05-21T07:50:00Z',
            substanceKey: 'naphthalene',
            matrix: 'groundwater',
            concentration: 21.5,
            unit: 'ug/L',
          },
        ],
        conditions: [
          {
            id: 'cond-09-01',
            code: 'LO-CETESB-18.1',
            phase: 'LO',
            description: 'Apresentar relatório semestral de monitoramento hidrogeológico com cadeia de custódia',
            dueAtIso: '2026-09-30T23:59:59Z',
            completedRatio: 0.75,
            evidenceHash: 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90',
            gravity: 5,
            urgency: 4,
            tendency: 4,
          },
          {
            id: 'cond-09-02',
            code: 'LI-CETESB-04.3',
            phase: 'LI',
            description: 'Manter barreira hidráulica operacional em regime contínuo',
            dueAtIso: '2026-12-15T23:59:59Z',
            completedRatio: 1.0,
            gravity: 4,
            urgency: 3,
            tendency: 3,
          },
        ],
        ghgInputs: [],
        lcaInputs: [],
        legacySealRef: 'ISO-14021-SELF-DECL-2026-009',
        notes: 'Envelope ECO4 com matriz GUT de condicionantes e selo de autodeclaração ambiental de primeira parte.',
        extraLegacyFields: {
          claimStandard: 'ISO-14021-Self-Declared',
          gutMaxScore: 80,
          agencyCode: 'CETESB-SP',
        },
      },
    },
    // 10. ECO4 — OHS + GUT + Arabic RTL + <LD
    {
      fixtureId: 'hist-10-eco4-ohs-gut-rtl',
      description: 'ECO4 Saúde Ocupacional com condicionantes GUT, <LD e Unicode Árabe RTL',
      familyCode: 'OHS',
      sealTag: 'ISO14021S10',
      tags: ['eco4', 'occupational_ohs', 'arabic-rtl', 'censored-ld', 'gut'],
      payload: {
        schemaGeneration: 'ECO4',
        projectId: 'ohs-jeddah-2026-10',
        title: 'تقييم التعرض المهني — محطة جدة الصناعية (ISO 45001)',
        vertical: 'occupational_ohs',
        crsEpsg: 32637,
        locale: 'ar-SA',
        emittedAtIso: '2026-06-08T09:45:00Z',
        declarantName: 'م. سلمى الحربي — إعلان ذاتي ISO 14021',
        partitions: ['part-workshop-rtl'],
        elements: [
          {
            id: 'iot-10-voc',
            partitionId: 'part-workshop-rtl',
            family: 'iot_sensor',
            label: 'مستشعر المركبات العضوية المتطايرة — القاعة ب',
            position: { x: 521800.0, y: 2376400.0, z: 1.8 },
            dimensions: { width: 0.3, depth: 0.3, height: 0.4 },
            attributes: { sensorModel: 'PID-10.6eV', calibrationOk: true },
          },
        ],
        observations: [
          {
            id: 'obs-10-tol-ld',
            elementId: 'iot-10-voc',
            campaignCode: 'OHS-2026-Q2',
            sampledAtIso: '2026-06-07T14:20:00Z',
            substanceKey: 'toluene',
            matrix: 'soil_industrial',
            concentration: 0.1,
            unit: 'mg/kg',
            belowDetectionLimit: true,
          },
        ],
        conditions: [
          {
            id: 'cond-10-01',
            code: 'OHS-LP-02',
            phase: 'LP',
            description: 'التحقق الربع سنوي من تهوية العادم المحلي — Verificação trimestral de exaustão',
            dueAtIso: '2026-08-31T23:59:59Z',
            completedRatio: 0.9,
            gravity: 4,
            urgency: 4,
            tendency: 3,
          },
        ],
        ghgInputs: [],
        lcaInputs: [],
        legacySealRef: 'ISO-14021-SELF-DECL-2026-010',
        notes: 'Amostra abaixo do limite de detecção (<LD) combinada com condicionante GUT bilíngue.',
        extraLegacyFields: {
          ohsFramework: 'ISO-45001',
          rtlVerified: true,
          censoredNotation: '<LD',
        },
      },
    },
    // 11. ECBT.A — Open compact container v1 (standard bookend)
    {
      fixtureId: 'hist-11-ecbt-a-open-v1',
      description: 'ECBT.A contêiner aberto v1 (6 segmentos) com checksum verificado e <LD',
      familyCode: 'GAC',
      serialHex: '0000011',
      salt: 'salt11a',
      tags: ['ecbt.a', 'epsg-31983', 'censored-ld', 'pt-br'],
      payload: {
        schemaGeneration: 'ECBT.A',
        projectId: 'gac-guarulhos-2026-11',
        title: 'Galpão Logístico Guarulhos — Monitoramento de Encerramento GAC',
        vertical: 'contaminated_sites',
        crsEpsg: 31983,
        locale: 'pt-BR',
        emittedAtIso: '2026-06-21T16:10:00Z',
        declarantName: 'Eng. Daniel Cavalcanti — Autodeclaração ISO 14021',
        partitions: ['part-galpao-01'],
        elements: [
          {
            id: 'pm-11-01',
            partitionId: 'part-galpao-01',
            family: 'monitoring_well',
            label: 'Poço PM-11 (Controle de Encerramento)',
            position: { x: 344710.0, y: 7406150.0, z: 0 },
            dimensions: { width: 0.15, depth: 0.15, height: 13 },
            attributes: { screenTopM: -2.5, screenBottomM: -10.5, waterLevelM: -3.9 },
          },
        ],
        observations: [
          {
            id: 'obs-11-bz-ld',
            elementId: 'pm-11-01',
            campaignCode: 'ENC-2026-C2',
            sampledAtIso: '2026-06-20T10:00:00Z',
            substanceKey: 'benzene',
            matrix: 'groundwater',
            concentration: 1.0,
            unit: 'ug/L',
            belowDetectionLimit: true,
          },
        ],
        conditions: [],
        ghgInputs: [],
        lcaInputs: [],
        legacySealRef: null,
        notes: 'Segunda campanha consecutiva de monitoramento para encerramento com leitura <LD.',
        extraLegacyFields: {
          containerFormat: 'ECBT.A',
          closureCampaignIndex: 2,
          censoredTag: '<LD',
        },
      },
    },
    // 12. ECBT.A — Colon notation + Email/WhatsApp multiline wrapping
    {
      fixtureId: 'hist-12-ecbt-a-colon-email-wrap',
      description: 'ECBT.A com notação ECBT.A:0000012 e quebras de linha de e-mail/WhatsApp',
      familyCode: 'DAM',
      serialHex: '0000012',
      salt: 'salt12a',
      useColon: true,
      wrapTransport: true,
      tags: ['ecbt.a', 'colon-notation', 'whatsapp-wrap', 'epsg-31983'],
      payload: {
        schemaGeneration: 'ECBT.A',
        projectId: 'dam-itabirito-2026-12',
        title: 'Dique de Contenção Itabirito — Inspeção de Segurança Estrutural',
        vertical: 'geotech_dams',
        crsEpsg: 31983,
        locale: 'pt-BR',
        emittedAtIso: '2026-07-04T11:35:00Z',
        declarantName: 'Eng. Beatriz Lacerda — Autodeclaração ISO 14021',
        partitions: ['part-dique-norte'],
        elements: [
          {
            id: 'str-12-dique',
            partitionId: 'part-dique-norte',
            family: 'engineered_structure',
            label: 'Maciço Compactado — Seção S-04',
            position: { x: 625900.0, y: 7760400.0, z: 0 },
            dimensions: { width: 120, depth: 38, height: 19 },
            attributes: { slopeRatio: '1V:2.5H', crestWidthM: 8 },
          },
        ],
        observations: [],
        conditions: [],
        ghgInputs: [],
        lcaInputs: [],
        legacySealRef: null,
        notes: 'Transmitida via e-mail corporativo com quebra de linha automática a cada 44 colunas.',
        extraLegacyFields: {
          colonBookend: true,
          wrappedViaEmail: true,
        },
      },
    },
    // 13. ECBT.B — First-party signed container (full 86-char verifiable signature)
    {
      fixtureId: 'hist-13-ecbt-b-signed-firstparty',
      description: 'ECBT.B assinado de primeira parte (10 segmentos, assinatura íntegra 86 chars)',
      familyCode: 'GAC',
      serialHex: '0000013',
      salt: 'salt13b',
      keyId: 'kid2026b13',
      truncatedSignature: false,
      tags: ['ecbt.b', 'signed-86', 'iso-14021', 'gut', 'epsg-31983'],
      payload: {
        schemaGeneration: 'ECBT.B',
        projectId: 'gac-campinas-2026-13',
        title: 'Parque Tecnológico Campinas — Autodeclaração ISO 14021 Assinada',
        vertical: 'contaminated_sites',
        crsEpsg: 31983,
        locale: 'pt-BR',
        emittedAtIso: '2026-07-19T14:00:00Z',
        declarantName: 'Eng. Rodrigo Vasconcelos — Autodeclaração ISO 14021',
        partitions: ['part-setor-leste'],
        elements: [
          {
            id: 'pm-13-leste',
            partitionId: 'part-setor-leste',
            family: 'monitoring_well',
            label: 'Poço PM-13L — Pluma Residual',
            position: { x: 288450.0, y: 7471230.0, z: 0 },
            dimensions: { width: 0.15, depth: 0.15, height: 16 },
            attributes: { screenTopM: -4.0, screenBottomM: -13.0, waterLevelM: -5.6 },
          },
        ],
        observations: [
          {
            id: 'obs-13-xyl',
            elementId: 'pm-13-leste',
            campaignCode: 'CAMP-2026-07',
            sampledAtIso: '2026-07-18T09:30:00Z',
            substanceKey: 'xylene',
            matrix: 'groundwater',
            concentration: 46.2,
            unit: 'ug/L',
          },
        ],
        conditions: [
          {
            id: 'cond-13-01',
            code: 'LO-CAMP-09',
            phase: 'LO',
            description: 'Atualizar modelo conceitual hidrogeológico anual com selo de primeira parte',
            dueAtIso: '2026-11-30T23:59:59Z',
            completedRatio: 0.85,
            gravity: 4,
            urgency: 3,
            tendency: 2,
          },
        ],
        ghgInputs: [],
        lcaInputs: [],
        legacySealRef: 'ISO-14021-FIRST-PARTY-2026-013',
        notes: 'Contêiner ECBT.B com assinatura íntegra de 86 caracteres elegível para verificação pública.',
        extraLegacyFields: {
          signatureMode: 'first_party_ed25519_86',
          technicalRegistry: 'CREA-SP-5061982210',
        },
      },
    },
    // 14. ECBT.B — Legacy truncated 64-char signature (honest trustTier preservation)
    {
      fixtureId: 'hist-14-ecbt-b-truncated-legacy-sig',
      description: 'ECBT.B histórico com assinatura truncada de 64 chars (abertura íntegra sem falso veredito)',
      familyCode: 'MIN',
      serialHex: '0000014',
      salt: 'salt14b',
      keyId: 'kid2026b14',
      useColon: true,
      truncatedSignature: true,
      tags: ['ecbt.b', 'truncated-sig', 'mining_aggregates'],
      payload: {
        schemaGeneration: 'ECBT.B',
        projectId: 'min-mariana-2026-14',
        title: 'Unidade de Beneficiamento Alegria — Registro Histórico ECBT.B',
        vertical: 'mining_aggregates',
        crsEpsg: 31983,
        locale: 'pt-BR',
        emittedAtIso: '2026-08-03T10:15:00Z',
        declarantName: 'Geol. Eduardo Pinheiro — Autodeclaração ISO 14021',
        partitions: ['part-planta-01'],
        elements: [
          {
            id: 'wb-14-01',
            partitionId: 'part-planta-01',
            family: 'water_body',
            label: 'Bacia de Decantação BD-02',
            position: { x: 658200.0, y: 7772900.0, z: -3 },
            dimensions: { width: 85, depth: 45, height: 5 },
            attributes: { turbidityNtu: 14.2, pH: 7.1 },
          },
        ],
        observations: [
          {
            id: 'obs-14-mn',
            elementId: 'wb-14-01',
            campaignCode: 'MIN-2026-08',
            sampledAtIso: '2026-08-02T15:00:00Z',
            substanceKey: 'manganese',
            matrix: 'groundwater',
            concentration: 92.0,
            unit: 'ug/L',
          },
        ],
        conditions: [],
        ghgInputs: [],
        lcaInputs: [],
        legacySealRef: 'ISO-14021-HIST-2026-014',
        notes: 'Emitido em revisão legada com assinatura truncada em 64 caracteres; migrado preservando status honesto.',
        extraLegacyFields: {
          legacySignatureNotice: 'truncated_64_chars_historical',
          basinVolumeM3: 19125,
        },
      },
    },
    // 15. ECBT.C — Institutional multi-partition container with CRC-32 + LCA + GHG + <LD
    {
      fixtureId: 'hist-15-ecbt-c-institutional-multi',
      description: 'ECBT.C institucional multi-partição com CRC-32 IEEE-802.3, LCA, ISO 14064 e <LD',
      familyCode: 'INST',
      serialHex: '0000015',
      salt: 'salt15c',
      tags: ['ecbt.c', 'multipartition', 'lca', 'censored-ld', 'epsg-31983'],
      payload: {
        schemaGeneration: 'ECBT.C',
        projectId: 'inst-abc-2026-15',
        title: 'Consórcio Industrial ABC — Dossiê Institucional Multi-Partição',
        vertical: 'contaminated_sites',
        crsEpsg: 31983,
        locale: 'pt-BR',
        emittedAtIso: '2026-08-22T18:05:00Z',
        declarantName: 'Comitê Técnico Consórcio ABC — Autodeclaração ISO 14021',
        partitions: ['part-industrial-a', 'part-industrial-b', 'part-bacia-leste'],
        elements: [
          {
            id: 'pm-15-a',
            partitionId: 'part-industrial-a',
            family: 'monitoring_well',
            label: 'Poço Institucional PM-15A',
            position: { x: 342100.0, y: 7381500.0, z: 0 },
            dimensions: { width: 0.15, depth: 0.15, height: 15 },
            attributes: { screenTopM: -3.0, screenBottomM: -11.5, waterLevelM: -4.4 },
          },
          {
            id: 'plume-15-b',
            partitionId: 'part-industrial-b',
            family: 'contaminant_plume',
            label: 'Pluma Dissolvida BTEX — Horizonte Raso',
            position: { x: 342140.0, y: 7381460.0, z: -6 },
            dimensions: { width: 42, depth: 28, height: 4 },
            attributes: { confidenceLevel: 0.95, shadowChecked: true },
          },
        ],
        observations: [
          {
            id: 'obs-15-ebz-ld',
            elementId: 'pm-15-a',
            campaignCode: 'INST-2026-08',
            sampledAtIso: '2026-08-21T11:15:00Z',
            substanceKey: 'ethylbenzene',
            matrix: 'groundwater',
            concentration: 0.8,
            unit: 'ug/L',
            belowDetectionLimit: true,
          },
        ],
        conditions: [],
        ghgInputs: [
          {
            id: 'ghg-15-elec',
            scope: 2,
            category: 'purchased_electricity_sin_br',
            quantity: 35000,
            unit: 'kWh',
            emissionFactorKgCo2ePerUnit: 0.081,
          },
        ],
        lcaInputs: [
          {
            stageName: 'Extração e Tratamento (GAC)',
            massKg: 1200,
            gwpKgCo2ePerKg: 1.45,
            waterLitersPerKg: 18.0,
            energyMjPerKg: 12.6,
          },
        ],
        legacySealRef: 'ISO-14021-INST-2026-015',
        notes: 'Contêiner institucional ECBT.C integrando 3 partições, inventário ISO 14064 e triagem ACV ISO 14040.',
        extraLegacyFields: {
          institutionalTier: 'multi_partition_consortium',
          crc32Verified: true,
          censoredSampleIncluded: true,
        },
      },
    },
    // 16. ECBT.C — WhatsApp wrapped + Arabic RTL + SIRGAS 2000 EPSG:31983
    {
      fixtureId: 'hist-16-ecbt-c-whatsapp-rtl-sirgas',
      description: 'ECBT.C com quebras de WhatsApp/e-mail, Árabe RTL e coordenadas SIRGAS 2000 EPSG:31983',
      familyCode: 'AGRO',
      serialHex: '0000016',
      salt: 'salt16c',
      useColon: true,
      wrapTransport: true,
      tags: ['ecbt.c', 'whatsapp-wrap', 'arabic-rtl', 'epsg-31983'],
      payload: {
        schemaGeneration: 'ECBT.C',
        projectId: 'agro-export-2026-16',
        title: 'مشروع الكربون الزراعي — Fazenda Esperança (Exportação Arábia Saudita)',
        vertical: 'agro_carbon_mrv',
        crsEpsg: 31983,
        locale: 'ar-SA',
        emittedAtIso: '2026-09-09T13:50:00Z',
        declarantName: 'Eng. Lucas Oliveira / م. عمر الشريف — Autodeclaração ISO 14021',
        partitions: ['part-fazenda-norte', 'part-reserva-legal'],
        elements: [
          {
            id: 'soil-16-rl',
            partitionId: 'part-reserva-legal',
            family: 'soil_stratum',
            label: 'الاحتياطي القانوني — Mata Atlântica Preservada',
            position: { x: 315800.0, y: 7498200.0, z: -0.5 },
            dimensions: { width: 200, depth: 150, height: 1.0 },
            attributes: { carbonStockTCha: 142.3, rtlBilingual: true },
          },
        ],
        observations: [],
        conditions: [],
        ghgInputs: [],
        lcaInputs: [
          {
            stageName: 'Cultivo Sustentável — الزراعة المستدامة',
            massKg: 5000,
            gwpKgCo2ePerKg: 0.32,
            waterLitersPerKg: 42.0,
            energyMjPerKg: 3.1,
          },
        ],
        legacySealRef: 'ISO-14021-MRV-2026-016',
        notes: 'Contêiner ECBT.C compartilhado por WhatsApp com texto bilíngue pt-BR e ar-SA.',
        extraLegacyFields: {
          bilingualExport: 'pt-BR+ar-SA',
          sirgasEpsg: 31983,
          transportWrapped: true,
        },
      },
    },
    // 17. ECBT.D — Encrypted AES-256-GCM PBKDF2 Vault (GAC, <LD, pt-BR, EPSG:31983)
    {
      fixtureId: 'hist-17-ecbt-d-vault-gac',
      description: 'ECBT.D cofre criptografado AES-256-GCM PBKDF2 — GAC sigiloso com <LD e SIRGAS 2000',
      familyCode: 'GAC',
      serialHex: '0000017',
      keyId: 'vault2026d17',
      passphrase: 'ecbt-d-vault-gac-2026!',
      wrongPassphrase: 'ecbt-d-vault-gac-2026?',
      tags: ['ecbt.d', 'aes-256-gcm', 'pbkdf2', 'censored-ld', 'epsg-31983', 'pt-br'],
      payload: {
        schemaGeneration: 'ECBT.D',
        projectId: 'gac-vault-sp-2026-17',
        title: 'Due Diligence Confidencial — Área Industrial Santo André (Cofre ECBT.D)',
        vertical: 'contaminated_sites',
        crsEpsg: 31983,
        locale: 'pt-BR',
        emittedAtIso: '2026-10-01T19:00:00Z',
        declarantName: 'Dra. Juliana Guimarães — Autodeclaração ISO 14021',
        partitions: ['part-sigilo-due-diligence'],
        elements: [
          {
            id: 'pm-17-dd',
            partitionId: 'part-sigilo-due-diligence',
            family: 'monitoring_well',
            label: 'Poço PM-17DD — Investigação Confidencial M&A',
            position: { x: 345920.0, y: 7382770.0, z: 0 },
            dimensions: { width: 0.15, depth: 0.15, height: 14 },
            attributes: { screenTopM: -3.0, screenBottomM: -10.0, waterLevelM: -4.6 },
          },
        ],
        observations: [
          {
            id: 'obs-17-cr6',
            elementId: 'pm-17-dd',
            campaignCode: 'DD-2026-10',
            sampledAtIso: '2026-09-30T14:15:00Z',
            substanceKey: 'chromium_vi',
            matrix: 'groundwater',
            concentration: 68.5,
            unit: 'ug/L',
          },
          {
            id: 'obs-17-bz-ld',
            elementId: 'pm-17-dd',
            campaignCode: 'DD-2026-10',
            sampledAtIso: '2026-09-30T14:20:00Z',
            substanceKey: 'benzene',
            matrix: 'groundwater',
            concentration: 0.5,
            unit: 'ug/L',
            belowDetectionLimit: true,
          },
        ],
        conditions: [],
        ghgInputs: [],
        lcaInputs: [],
        legacySealRef: 'ISO-14021-VAULT-2026-017',
        notes: 'Cofre cifrado em AES-256-GCM com derivação PBKDF2-SHA256; preserva <LD e acentuação íntegra após abertura.',
        extraLegacyFields: {
          cipherSpec: 'AES-256-GCM+PBKDF2-SHA256',
          ndaClause: 'confidencial-due-diligence',
          censoredToken: '<LD',
        },
      },
    },
    // 18. ECBT.D — Encrypted AES-256-GCM PBKDF2 + Colon + Email Wrap + Arabic RTL + GUT
    {
      fixtureId: 'hist-18-ecbt-d-vault-dam-rtl-wrap',
      description: 'ECBT.D cifrado com notação :, quebra de e-mail, Árabe RTL, GUT e SIRGAS 2000',
      familyCode: 'DAM',
      serialHex: '0000018',
      keyId: 'vault2026d18',
      useColon: true,
      wrapTransport: true,
      passphrase: 'ecbt-d-vault-dam-rtl-2026#',
      wrongPassphrase: 'senha-incorreta-bloqueio-seguro',
      tags: ['ecbt.d', 'aes-256-gcm', 'pbkdf2', 'arabic-rtl', 'whatsapp-wrap', 'gut', 'epsg-31983'],
      payload: {
        schemaGeneration: 'ECBT.D',
        projectId: 'dam-vault-2026-18',
        title: 'سد التعدين — التقرير السري — Barragem Ouro Preto (Cofre ECBT.D)',
        vertical: 'geotech_dams',
        crsEpsg: 31983,
        locale: 'ar-SA',
        emittedAtIso: '2026-10-18T21:15:00Z',
        declarantName: 'Eng. Henrique Bastos / م. نورة العتيبي — Autodeclaração ISO 14021',
        partitions: ['part-dam-confidencial'],
        elements: [
          {
            id: 'pz-18-conf',
            partitionId: 'part-dam-confidencial',
            family: 'monitoring_well',
            label: 'مقياس الضغط الجوفي PZ-18 — Crista Principal',
            position: { x: 649320.0, y: 7746810.0, z: 0 },
            dimensions: { width: 0.14, depth: 0.14, height: 22 },
            attributes: { screenTopM: -6.0, screenBottomM: -18.0, waterLevelM: -8.5 },
          },
        ],
        observations: [
          {
            id: 'obs-18-fe',
            elementId: 'pz-18-conf',
            campaignCode: 'DAM-CONF-2026',
            sampledAtIso: '2026-10-17T08:00:00Z',
            substanceKey: 'iron',
            matrix: 'groundwater',
            concentration: 185.0,
            unit: 'ug/L',
          },
        ],
        conditions: [
          {
            id: 'cond-18-01',
            code: 'PNSB-LO-11',
            phase: 'LO',
            description: 'Auditoria técnica semestral de estabilidade — مراجعة الاستقرار النصف سنوية',
            dueAtIso: '2026-12-20T23:59:59Z',
            completedRatio: 0.95,
            gravity: 5,
            urgency: 5,
            tendency: 3,
          },
        ],
        ghgInputs: [],
        lcaInputs: [],
        legacySealRef: 'ISO-14021-VAULT-2026-018',
        notes: 'Cofre ECBT.D com quebra de e-mail, texto Árabe RTL e condicionante GUT crítica.',
        extraLegacyFields: {
          rtlEncrypted: true,
          emailWrappedCipher: true,
          sirgasZone: 'EPSG:31983',
        },
      },
    },
  ];

  const validFixtures: HistoricCompatFixture[] = [];
  for (const seed of seeds) {
    const rawKey = await encodeLegacyFixtureKey({
      payload: seed.payload,
      familyCode: seed.familyCode,
      ...(seed.serialHex !== undefined ? { serialHex: seed.serialHex } : {}),
      ...(seed.salt !== undefined ? { salt: seed.salt } : {}),
      ...(seed.keyId !== undefined ? { keyId: seed.keyId } : {}),
      ...(seed.useColon !== undefined ? { useColon: seed.useColon } : {}),
      ...(seed.truncatedSignature !== undefined
        ? { truncatedSignature: seed.truncatedSignature }
        : {}),
      ...(seed.sealTag !== undefined ? { sealTag: seed.sealTag } : {}),
      ...(seed.passphrase !== undefined ? { passphrase: seed.passphrase } : {}),
      ...(seed.wrapTransport !== undefined ? { wrapTransport: seed.wrapTransport } : {}),
    });

    validFixtures.push({
      fixtureId: seed.fixtureId,
      format: seed.payload.schemaGeneration,
      description: seed.description,
      rawKey,
      expectedPayload: seed.payload,
      tags: seed.tags,
      ...(seed.passphrase !== undefined ? { passphrase: seed.passphrase } : {}),
      ...(seed.wrongPassphrase !== undefined ? { wrongPassphrase: seed.wrongPassphrase } : {}),
    });
  }

  // Build deterministic corrupted / negative fixtures derived from real structures
  const validEcbtC = validFixtures.find((f) => f.fixtureId === 'hist-15-ecbt-c-institutional-multi');
  const validEcbtD = validFixtures.find((f) => f.fixtureId === 'hist-17-ecbt-d-vault-gac');

  let tamperedEcbtCKey = 'ECBT.C0000015-INST-salt15c-00000000-tamperedPayload-C.TBCE';
  if (validEcbtC !== undefined) {
    const partsC = validEcbtC.rawKey.split('-');
    const originalPayloadSeg = partsC[4] ?? '';
    const mutatedPartsC = [
      partsC[0] ?? '',
      partsC[1] ?? '',
      partsC[2] ?? '',
      partsC[3] ?? '',
      tamperSegmentChar(originalPayloadSeg, 6),
      partsC[5] ?? '',
    ];
    tamperedEcbtCKey = mutatedPartsC.join('-');
  }

  let tamperedEcbtDKey =
    'ECBT.D0000017-GAC-vault2026d17-AAAAAAAAAAAAAAAA-AAAAAAAAAAAAAAAAAAAAAA-AAAAAAAAAAAAAAAA-D.TBCE';
  if (validEcbtD !== undefined) {
    const partsD = validEcbtD.rawKey.split('-');
    const originalCtSeg = partsD[5] ?? '';
    const mutatedPartsD = [
      partsD[0] ?? '',
      partsD[1] ?? '',
      partsD[2] ?? '',
      partsD[3] ?? '',
      partsD[4] ?? '',
      tamperSegmentChar(originalCtSeg, 5),
      partsD[6] ?? '',
    ];
    tamperedEcbtDKey = mutatedPartsD.join('-');
  }

  const corruptedFixtures: readonly CorruptedCompatFixture[] = [
    {
      fixtureId: 'corrupt-01-empty-whitespace',
      description: 'Entrada vazia contendo apenas espaços e quebras de linha',
      rawKey: '   \r\n\t   ',
      expectedRejectionCodes: ['ERR_INSPECTION_FAILED'],
    },
    {
      fixtureId: 'corrupt-02-unknown-format',
      description: 'Prefixo desconhecido fora da família ECO/ECBT',
      rawKey: 'LEGACY99-GAC-UNKNOWNPAYLOAD',
      expectedRejectionCodes: ['ERR_INSPECTION_FAILED'],
    },
    {
      fixtureId: 'corrupt-03-unsupported-eco5',
      description: 'Versão ECO5 não emitida e fora da faixa retrocompatível ECO1..ECO4',
      rawKey: 'ECO5-GAC-eyJ2IjoxfQ',
      expectedRejectionCodes: ['ERR_INSPECTION_FAILED'],
    },
    {
      fixtureId: 'corrupt-04-truncated-eco1-payload',
      description: 'Chave ECO1 com carga útil truncada e JSON incompleto',
      rawKey: 'ECO1-GAC-eyJzY2hlbWFHZW5lcmF0aW9uIjoiRUNPMSIsInByb2plY3RJZCI6',
      expectedRejectionCodes: ['ERR_CORRUPTED_JSON_PAYLOAD', 'ERR_INVALID_PAYLOAD_ENCODING'],
    },
    {
      fixtureId: 'corrupt-05-ecbt-a-bookend-mismatch',
      description: 'Chave ECBT.A com bookend final divergente (B.TBCE)',
      rawKey: 'ECBT.A0000099-GAC-salt99-deadbeef-eyJ4IjoxfQ-B.TBCE',
      expectedRejectionCodes: ['ERR_INSPECTION_FAILED'],
    },
    {
      fixtureId: 'corrupt-06-ecbt-c-crc32-tampered',
      description: 'Contêiner ECBT.C com 1 caractere adulterado no payload (falha CRC-32)',
      rawKey: tamperedEcbtCKey,
      expectedRejectionCodes: ['ERR_CRC32_MISMATCH'],
    },
    {
      fixtureId: 'corrupt-07-ecbt-d-wrong-passphrase',
      description: 'Cofre ECBT.D íntegro rejeitado com bloqueio seguro ao informar senha incorreta',
      rawKey: validEcbtD?.rawKey ?? tamperedEcbtDKey,
      passphrase: 'senha-completamente-errada-999!',
      expectedRejectionCodes: ['ERR_ECBT_D_WRONG_PASSPHRASE_OR_TAMPERED'],
    },
    {
      fixtureId: 'corrupt-08-ecbt-d-tampered-ciphertext',
      description: 'Cofre ECBT.D com ciphertext adulterado rejeitado pela tag GCM mesmo com senha correta',
      rawKey: tamperedEcbtDKey,
      passphrase: validEcbtD?.passphrase ?? 'ecbt-d-vault-gac-2026!',
      expectedRejectionCodes: ['ERR_ECBT_D_WRONG_PASSPHRASE_OR_TAMPERED'],
    },
  ];

  return {
    corpusVersion: '1.0.0',
    generatedDeterministic: true,
    supportedFormats: HISTORIC_GENERATION_FORMATS,
    validFixtures,
    corruptedFixtures,
  };
}

export async function runLegacyCompatMassSuite(
  corpusInput?: HistoricCompatibilityCorpus,
): Promise<LegacyCompatMassReport> {
  const corpus = corpusInput ?? (await buildHistoricCompatibilityCorpus());

  const coverageMutable: Record<HistoricGenerationFormat, number> = {
    ECO1: 0,
    ECO2: 0,
    ECO3: 0,
    ECO4: 0,
    'ECBT.A': 0,
    'ECBT.B': 0,
    'ECBT.C': 0,
    'ECBT.D': 0,
  };

  const results: LegacyCompatFixtureAuditResult[] = [];
  let openedIntactCount = 0;
  let zeroDataLossCount = 0;
  let corruptedProperlyRejectedCount = 0;

  for (const fixture of corpus.validFixtures) {
    const upgradeOptions: UpgradeLegacyOptions =
      fixture.passphrase !== undefined ? { passphrase: fixture.passphrase } : {};
    const upgradeResult = await upgradeLegacyArtifactToEcbtV2(fixture.rawKey, upgradeOptions);

    let typeDDetectionVerified: boolean | null = null;
    let typeDWrongPassphraseBlocked: boolean | null = null;

    if (fixture.format === 'ECBT.D') {
      const noPassAttempt = await upgradeLegacyArtifactToEcbtV2(fixture.rawKey);
      typeDDetectionVerified =
        !noPassAttempt.ok &&
        noPassAttempt.errorCode === 'ERR_ECBT_D_PASSPHRASE_REQUIRED' &&
        noPassAttempt.inspection.ok &&
        noPassAttempt.inspection.trustTier === 'legacy_encrypted_type_d';

      const wrongPassAttempt = await upgradeLegacyArtifactToEcbtV2(fixture.rawKey, {
        passphrase: fixture.wrongPassphrase ?? 'wrong-passphrase-audit-probe',
      });
      typeDWrongPassphraseBlocked =
        !wrongPassAttempt.ok &&
        wrongPassAttempt.errorCode === 'ERR_ECBT_D_WRONG_PASSPHRASE_OR_TAMPERED' &&
        wrongPassAttempt.upgradedArtifact === null;
    }

    const payloadMatchesExpected =
      upgradeResult.upgradedArtifact !== null &&
      jcsCanonicalize(upgradeResult.upgradedArtifact.legacyOriginRecord.originalPayload) ===
        jcsCanonicalize(fixture.expectedPayload);

    const typeDSafetyOk =
      fixture.format !== 'ECBT.D' ||
      (typeDDetectionVerified === true && typeDWrongPassphraseBlocked === true);

    const openedIntact =
      upgradeResult.ok &&
      upgradeResult.originalFormat === fixture.format &&
      upgradeResult.upgradedArtifact !== null &&
      payloadMatchesExpected &&
      typeDSafetyOk;

    const zeroLossOk = openedIntact && upgradeResult.zeroDataLossVerified;

    if (openedIntact) {
      openedIntactCount += 1;
      coverageMutable[fixture.format] += 1;
    }
    if (zeroLossOk) {
      zeroDataLossCount += 1;
    }

    results.push({
      fixtureId: fixture.fixtureId,
      kind: 'valid',
      declaredFormat: fixture.format,
      passed: openedIntact && zeroLossOk,
      openedIntact,
      zeroDataLossVerified: zeroLossOk,
      rejectedProperly: false,
      transportWhitespaceNormalized: upgradeResult.transportWhitespaceNormalized,
      errorCode: upgradeResult.errorCode,
      sha256: upgradeResult.upgradedArtifact?.digests['sha-256'] ?? null,
      sha3_256: upgradeResult.upgradedArtifact?.digests['sha3-256'] ?? null,
      typeDDetectionVerified,
      typeDWrongPassphraseBlocked,
      diagnostic: upgradeResult.humanDiagnostic,
    });
  }

  for (const corrupted of corpus.corruptedFixtures) {
    const upgradeOptions: UpgradeLegacyOptions =
      corrupted.passphrase !== undefined ? { passphrase: corrupted.passphrase } : {};
    const attempt = await upgradeLegacyArtifactToEcbtV2(corrupted.rawKey, upgradeOptions);

    const rejectedProperly =
      !attempt.ok &&
      attempt.upgradedArtifact === null &&
      !attempt.zeroDataLossVerified &&
      attempt.errorCode !== null &&
      corrupted.expectedRejectionCodes.includes(attempt.errorCode) &&
      attempt.humanDiagnostic.trim().length > 0;

    if (rejectedProperly) {
      corruptedProperlyRejectedCount += 1;
    }

    results.push({
      fixtureId: corrupted.fixtureId,
      kind: 'corrupted',
      declaredFormat: 'corrupted',
      passed: rejectedProperly,
      openedIntact: false,
      zeroDataLossVerified: false,
      rejectedProperly,
      transportWhitespaceNormalized: attempt.transportWhitespaceNormalized,
      errorCode: attempt.errorCode,
      sha256: null,
      sha3_256: null,
      typeDDetectionVerified: null,
      typeDWrongPassphraseBlocked: null,
      diagnostic: attempt.humanDiagnostic,
    });
  }

  const totalValidFixtures = corpus.validFixtures.length;
  const totalCorruptedFixtures = corpus.corruptedFixtures.length;
  const openRatePct =
    totalValidFixtures === 0
      ? 0
      : Math.round((openedIntactCount / totalValidFixtures) * 10_000) / 100;

  const allEightGenerationsCovered = HISTORIC_GENERATION_FORMATS.every(
    (fmt) => coverageMutable[fmt] > 0,
  );

  const allPassed =
    totalValidFixtures >= 16 &&
    openedIntactCount === totalValidFixtures &&
    openRatePct === 100 &&
    zeroDataLossCount === totalValidFixtures &&
    totalCorruptedFixtures > 0 &&
    corruptedProperlyRejectedCount === totalCorruptedFixtures &&
    allEightGenerationsCovered;

  return {
    suiteVersion: '1.0.0',
    totalValidFixtures,
    openedIntactCount,
    openRatePct,
    zeroDataLossCount,
    totalCorruptedFixtures,
    corruptedProperlyRejectedCount,
    coverageByFormat: coverageMutable,
    allEightGenerationsCovered,
    allPassed,
    results,
  };
}
