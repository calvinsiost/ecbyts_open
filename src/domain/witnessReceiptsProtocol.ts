// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-055).

/**
 * Multi-party chained witness receipt protocol over `.ecbt` v2 envelopes,
 * with WebCrypto ECDSA P-256 / SHA-256 signatures, k-of-n role/organization
 * quorum enforcement, and RFC 3161 timestamp anchor verification.
 *
 * Compatible with both browser (Vite) and Node.js 22+ runtimes using only
 * standard Web Crypto API (`globalThis.crypto.subtle`).
 */

export const WITNESS_PROTOCOL_VERSION = 'ecbt-witness-receipt/2.0.0' as const;
export const WITNESS_SIGNATURE_ALGORITHM = 'ECDSA-P256-SHA256' as const;
export const WITNESS_RAW_SIGNATURE_BYTES = 64 as const;
export const WITNESS_MIN_SIGNATURE_B64URL_LENGTH = 86 as const;
export const RFC3161_CONTENT_TYPE_QUERY = 'application/timestamp-query' as const;
export const RFC3161_CONTENT_TYPE_REPLY = 'application/timestamp-reply' as const;
export const RFC3161_SHA256_OID = '2.16.840.1.101.3.4.2.1' as const;

export const WITNESS_ROLES = [
  'laboratory',
  'technical_responsible',
  'client_owner',
  'ma_buyer_auditor',
  'neutral_registry',
  'environmental_agency',
] as const;

export type WitnessRole = (typeof WITNESS_ROLES)[number];

export const WITNESS_STATEMENT_SCOPES = [
  'full_envelope',
  'lab_partition',
  'model_partition',
  'legal_partition',
] as const;

export type WitnessStatementScope = (typeof WITNESS_STATEMENT_SCOPES)[number];

export interface WitnessPublicKeyJwk {
  readonly kty: 'EC';
  readonly crv: 'P-256';
  readonly x: string;
  readonly y: string;
}

export interface WitnessIdentityKeyPair {
  readonly keyId: string;
  readonly witnessRole: WitnessRole;
  readonly witnessOrgId: string;
  readonly algorithm: typeof WITNESS_SIGNATURE_ALGORITHM;
  readonly publicKeyJwk: WitnessPublicKeyJwk;
  readonly publicKey: CryptoKey;
  readonly privateKey: CryptoKey;
  readonly createdAtIso: string;
}

export interface Rfc3161TimestampRequest {
  readonly version: 1;
  readonly contentType: typeof RFC3161_CONTENT_TYPE_QUERY;
  readonly hashAlgorithm: 'SHA-256';
  readonly hashAlgorithmOid: typeof RFC3161_SHA256_OID;
  readonly messageImprintSha256: string;
  readonly nonceHex: string;
  readonly policyOid?: string;
  readonly includeTsaChain: true;
  readonly derPayloadBase64: string;
  readonly canonicalRequestJson: string;
}

export interface Rfc3161TimestampAnchor {
  readonly tsaUrl: string;
  readonly policyOid: string;
  readonly serialNumberHex: string;
  readonly hashAlgorithm: 'SHA-256';
  readonly messageImprintSha256: string;
  readonly genTimeIso: string;
  readonly tokenDerBase64: string;
  readonly nonceHex?: string;
}

export interface TsaTokenVerificationOutcome {
  readonly valid: boolean;
  readonly reason?: string;
}

export interface TsaVerifierPort {
  readonly verifierName: string;
  verifyToken(
    anchor: Rfc3161TimestampAnchor,
    expectedImprintSha256: string,
  ): Promise<TsaTokenVerificationOutcome>;
}

export type Rfc3161ViolationCode =
  | 'RFC3161_INVALID_TSA_URL'
  | 'RFC3161_INVALID_POLICY_OID'
  | 'RFC3161_INVALID_SERIAL_NUMBER'
  | 'RFC3161_UNSUPPORTED_HASH_ALGORITHM'
  | 'RFC3161_INVALID_EXPECTED_IMPRINT'
  | 'RFC3161_INVALID_MESSAGE_IMPRINT'
  | 'RFC3161_IMPRINT_MISMATCH'
  | 'RFC3161_INVALID_GEN_TIME'
  | 'RFC3161_INVALID_TOKEN_BASE64'
  | 'RFC3161_INVALID_NONCE_HEX'
  | 'RFC3161_EXTERNAL_VERIFIER_REJECTED'
  | 'RFC3161_EXTERNAL_VERIFIER_ERROR';

export interface Rfc3161VerificationViolation {
  readonly code: Rfc3161ViolationCode;
  readonly message: string;
}

export interface Rfc3161VerificationResult {
  readonly valid: boolean;
  readonly structuralValid: boolean;
  readonly imprintMatches: boolean;
  readonly externalVerified: boolean | null;
  readonly externalVerifierName?: string;
  readonly tokenByteLength: number;
  readonly violations: readonly Rfc3161VerificationViolation[];
}

export interface WitnessReceiptPayload {
  readonly protocolVersion: typeof WITNESS_PROTOCOL_VERSION;
  readonly chainIndex: number;
  readonly envelopeDigestSha256: string;
  readonly prevReceiptSha256: string | null;
  readonly keyId: string;
  readonly witnessRole: WitnessRole;
  readonly witnessOrgId: string;
  readonly publicKeyJwk: WitnessPublicKeyJwk;
  readonly statementScope: WitnessStatementScope;
  readonly issuedAtIso: string;
  readonly statementNote?: string;
}

export interface WitnessReceipt extends WitnessReceiptPayload {
  readonly payloadDigestSha256: string;
  readonly signatureAlgorithm: typeof WITNESS_SIGNATURE_ALGORITHM;
  readonly signatureB64Url: string;
  readonly rfc3161Anchor?: Rfc3161TimestampAnchor;
  readonly receiptSha256: string;
}

export interface IssueWitnessReceiptInput {
  readonly identity: WitnessIdentityKeyPair;
  readonly envelopeDigestSha256: string;
  readonly previousReceipt?: WitnessReceipt | null;
  readonly statementScope: WitnessStatementScope;
  readonly issuedAtIso: string;
  readonly statementNote?: string;
  readonly rfc3161Anchor?: Rfc3161TimestampAnchor;
}

export interface PreparedWitnessPayload {
  readonly payload: WitnessReceiptPayload;
  readonly canonicalPayloadJson: string;
  readonly payloadDigestSha256: string;
}

export interface WitnessQuorumPolicy {
  readonly minValidWitnesses: number;
  readonly requiredRoles: readonly WitnessRole[];
  readonly requireUniqueOrganizations: boolean;
  readonly requireRfc3161Anchor: boolean;
  readonly enforceMonotonicTimestamps?: boolean;
  readonly revokedKeyIds?: readonly string[];
}

export type WitnessChainViolationCode =
  | 'INVALID_EXPECTED_ENVELOPE_DIGEST'
  | 'INVALID_QUORUM_POLICY'
  | 'EMPTY_RECEIPT_CHAIN'
  | 'INVALID_PROTOCOL_VERSION'
  | 'CHAIN_INDEX_MISMATCH'
  | 'CHAIN_LINK_MISMATCH'
  | 'ENVELOPE_DIGEST_MISMATCH'
  | 'INVALID_WITNESS_ROLE'
  | 'INVALID_STATEMENT_SCOPE'
  | 'INVALID_KEY_ID'
  | 'INVALID_WITNESS_ORG'
  | 'INVALID_TIMESTAMP'
  | 'INVALID_STATEMENT_NOTE'
  | 'TIMESTAMP_NON_MONOTONIC'
  | 'UNSUPPORTED_SIGNATURE_ALGORITHM'
  | 'INVALID_PUBLIC_KEY_JWK'
  | 'PAYLOAD_DIGEST_MISMATCH'
  | 'RECEIPT_DIGEST_MISMATCH'
  | 'TRUNCATED_SIGNATURE'
  | 'INVALID_SIGNATURE_FORMAT'
  | 'INVALID_SIGNATURE'
  | 'KEY_REVOKED'
  | 'RFC3161_ANCHOR_MISSING'
  | 'RFC3161_ANCHOR_INVALID'
  | 'DUPLICATE_WITNESS_KEY_NOT_COUNTED'
  | 'DUPLICATE_ORGANIZATION_NOT_COUNTED'
  | 'REQUIRED_ROLE_MISSING'
  | 'QUORUM_THRESHOLD_NOT_MET';

export interface WitnessChainViolation {
  readonly code: WitnessChainViolationCode;
  readonly message: string;
  readonly receiptIndex?: number;
  readonly keyId?: string;
}

export interface WitnessReceiptAuditItem {
  readonly index: number;
  readonly keyId: string;
  readonly witnessRole: WitnessRole | string;
  readonly witnessOrgId: string;
  readonly statementScope: WitnessStatementScope | string;
  readonly issuedAtIso: string;
  readonly computedReceiptSha256: string;
  readonly signatureValid: boolean;
  readonly payloadDigestValid: boolean;
  readonly receiptDigestValid: boolean;
  readonly chainLinkValid: boolean;
  readonly envelopeMatches: boolean;
  readonly timestampMonotonicValid: boolean;
  readonly keyRevoked: boolean;
  readonly rfc3161Result?: Rfc3161VerificationResult;
  readonly validForQuorum: boolean;
  readonly countedForQuorum: boolean;
  readonly violations: readonly WitnessChainViolation[];
}

export interface WitnessChainAuditReport {
  readonly expectedEnvelopeDigestSha256: string;
  readonly chainIntact: boolean;
  readonly quorumSatisfied: boolean;
  readonly validWitnessCount: number;
  readonly uniqueOrgCount: number;
  readonly effectiveQuorumCount: number;
  readonly minValidWitnesses: number;
  readonly verifiedRoles: readonly WitnessRole[];
  readonly missingRequiredRoles: readonly WitnessRole[];
  readonly receiptResults: readonly WitnessReceiptAuditItem[];
  readonly violations: readonly WitnessChainViolation[];
  readonly chainHeadSha256: string | null;
}

const SHA256_HEX_REGEX = /^[0-9a-f]{64}$/;
const HEX_TOKEN_REGEX = /^[0-9a-fA-F]{2,64}$/;
const OID_SYNTAX_REGEX = /^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*))+$/;
const ISO_8601_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(Z|[+-](\d{2}):(\d{2}))$/;

const B64_STD_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_URL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const B64_STD_DECODE: Readonly<Record<string, number>> = buildAlphabetDecodeTable(B64_STD_ALPHABET);
const B64_URL_DECODE: Readonly<Record<string, number>> = buildAlphabetDecodeTable(B64_URL_ALPHABET);

function buildAlphabetDecodeTable(alphabet: string): Readonly<Record<string, number>> {
  const table: Record<string, number> = {};
  for (let i = 0; i < alphabet.length; i += 1) {
    const ch = alphabet[i];
    if (ch !== undefined) {
      table[ch] = i;
    }
  }
  return table;
}

function getSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('WebCrypto SubtleCrypto API is unavailable in this runtime.');
  }
  return subtle;
}

function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(new ArrayBuffer(bytes.byteLength));
  copy.set(bytes);
  return copy.buffer;
}

function formatUnknownError(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  return String(err);
}

function constantTimeEqualAscii(left: string, right: string): boolean {
  const maxLen = Math.max(left.length, right.length);
  let diff = left.length ^ right.length;
  for (let i = 0; i < maxLen; i += 1) {
    const lc = i < left.length ? left.charCodeAt(i) : 0;
    const rc = i < right.length ? right.charCodeAt(i) : 0;
    diff |= lc ^ rc;
  }
  return diff === 0;
}

function bytesToLowerHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += (bytes[i] ?? 0).toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const normalized = hex.length % 2 === 1 ? `0${hex}` : hex;
  const out = new Uint8Array(new ArrayBuffer(normalized.length / 2));
  for (let i = 0; i < out.length; i += 1) {
    const slice = normalized.slice(i * 2, i * 2 + 2);
    out[i] = Number.parseInt(slice, 16);
  }
  return out;
}

function encodeBase64Standard(bytes: Uint8Array): string {
  let out = '';
  const len = bytes.length;
  let i = 0;

  while (i + 3 <= len) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1] ?? 0;
    const b2 = bytes[i + 2] ?? 0;
    out +=
      (B64_STD_ALPHABET[b0 >> 2] ?? '') +
      (B64_STD_ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)] ?? '') +
      (B64_STD_ALPHABET[((b1 & 0x0f) << 2) | (b2 >> 6)] ?? '') +
      (B64_STD_ALPHABET[b2 & 0x3f] ?? '');
    i += 3;
  }

  const remaining = len - i;
  if (remaining === 1) {
    const b0 = bytes[i] ?? 0;
    out += `${B64_STD_ALPHABET[b0 >> 2] ?? ''}${B64_STD_ALPHABET[(b0 & 0x03) << 4] ?? ''}==`;
  } else if (remaining === 2) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1] ?? 0;
    out +=
      `${B64_STD_ALPHABET[b0 >> 2] ?? ''}` +
      `${B64_STD_ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)] ?? ''}` +
      `${B64_STD_ALPHABET[(b1 & 0x0f) << 2] ?? ''}=`;
  }

  return out;
}

function decodeBase64StandardStrict(encoded: string): Uint8Array<ArrayBuffer> | null {
  const len = encoded.length;
  if (len === 0 || len % 4 !== 0) {
    return null;
  }

  let padCount = 0;
  if (encoded.endsWith('==')) {
    padCount = 2;
  } else if (encoded.endsWith('=')) {
    padCount = 1;
  }

  const fullGroups = padCount === 0 ? len / 4 : len / 4 - 1;
  const extraBytes = padCount === 2 ? 1 : padCount === 1 ? 2 : 0;
  const out = new Uint8Array(new ArrayBuffer(fullGroups * 3 + extraBytes));

  let inPos = 0;
  let outPos = 0;

  for (let g = 0; g < fullGroups; g += 1) {
    const c0 = B64_STD_DECODE[encoded[inPos] ?? ''];
    const c1 = B64_STD_DECODE[encoded[inPos + 1] ?? ''];
    const c2 = B64_STD_DECODE[encoded[inPos + 2] ?? ''];
    const c3 = B64_STD_DECODE[encoded[inPos + 3] ?? ''];
    if (c0 === undefined || c1 === undefined || c2 === undefined || c3 === undefined) {
      return null;
    }
    out[outPos] = (c0 << 2) | (c1 >> 4);
    out[outPos + 1] = ((c1 & 0x0f) << 4) | (c2 >> 2);
    out[outPos + 2] = ((c2 & 0x03) << 6) | c3;
    inPos += 4;
    outPos += 3;
  }

  if (padCount === 2) {
    const c0 = B64_STD_DECODE[encoded[inPos] ?? ''];
    const c1 = B64_STD_DECODE[encoded[inPos + 1] ?? ''];
    if (c0 === undefined || c1 === undefined || (c1 & 0x0f) !== 0) {
      return null;
    }
    out[outPos] = (c0 << 2) | (c1 >> 4);
  } else if (padCount === 1) {
    const c0 = B64_STD_DECODE[encoded[inPos] ?? ''];
    const c1 = B64_STD_DECODE[encoded[inPos + 1] ?? ''];
    const c2 = B64_STD_DECODE[encoded[inPos + 2] ?? ''];
    if (c0 === undefined || c1 === undefined || c2 === undefined || (c2 & 0x03) !== 0) {
      return null;
    }
    out[outPos] = (c0 << 2) | (c1 >> 4);
    out[outPos + 1] = ((c1 & 0x0f) << 4) | (c2 >> 2);
  }

  return out;
}

function encodeBase64UrlUnpadded(bytes: Uint8Array): string {
  let out = '';
  const len = bytes.length;
  let i = 0;

  while (i + 3 <= len) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1] ?? 0;
    const b2 = bytes[i + 2] ?? 0;
    out +=
      (B64_URL_ALPHABET[b0 >> 2] ?? '') +
      (B64_URL_ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)] ?? '') +
      (B64_URL_ALPHABET[((b1 & 0x0f) << 2) | (b2 >> 6)] ?? '') +
      (B64_URL_ALPHABET[b2 & 0x3f] ?? '');
    i += 3;
  }

  const remaining = len - i;
  if (remaining === 1) {
    const b0 = bytes[i] ?? 0;
    out += `${B64_URL_ALPHABET[b0 >> 2] ?? ''}${B64_URL_ALPHABET[(b0 & 0x03) << 4] ?? ''}`;
  } else if (remaining === 2) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1] ?? 0;
    out +=
      `${B64_URL_ALPHABET[b0 >> 2] ?? ''}` +
      `${B64_URL_ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)] ?? ''}` +
      `${B64_URL_ALPHABET[(b1 & 0x0f) << 2] ?? ''}`;
  }

  return out;
}

function decodeBase64UrlStrict(encoded: string): Uint8Array<ArrayBuffer> | null {
  const len = encoded.length;
  if (len === 0) {
    return new Uint8Array(new ArrayBuffer(0));
  }
  const rem = len % 4;
  if (rem === 1) {
    return null;
  }

  const fullGroups = Math.floor(len / 4);
  const extraBytes = rem === 0 ? 0 : rem - 1;
  const out = new Uint8Array(new ArrayBuffer(fullGroups * 3 + extraBytes));

  let inPos = 0;
  let outPos = 0;

  for (let g = 0; g < fullGroups; g += 1) {
    const c0 = B64_URL_DECODE[encoded[inPos] ?? ''];
    const c1 = B64_URL_DECODE[encoded[inPos + 1] ?? ''];
    const c2 = B64_URL_DECODE[encoded[inPos + 2] ?? ''];
    const c3 = B64_URL_DECODE[encoded[inPos + 3] ?? ''];
    if (c0 === undefined || c1 === undefined || c2 === undefined || c3 === undefined) {
      return null;
    }
    out[outPos] = (c0 << 2) | (c1 >> 4);
    out[outPos + 1] = ((c1 & 0x0f) << 4) | (c2 >> 2);
    out[outPos + 2] = ((c2 & 0x03) << 6) | c3;
    inPos += 4;
    outPos += 3;
  }

  if (rem === 2) {
    const c0 = B64_URL_DECODE[encoded[inPos] ?? ''];
    const c1 = B64_URL_DECODE[encoded[inPos + 1] ?? ''];
    if (c0 === undefined || c1 === undefined || (c1 & 0x0f) !== 0) {
      return null;
    }
    out[outPos] = (c0 << 2) | (c1 >> 4);
  } else if (rem === 3) {
    const c0 = B64_URL_DECODE[encoded[inPos] ?? ''];
    const c1 = B64_URL_DECODE[encoded[inPos + 1] ?? ''];
    const c2 = B64_URL_DECODE[encoded[inPos + 2] ?? ''];
    if (c0 === undefined || c1 === undefined || c2 === undefined || (c2 & 0x03) !== 0) {
      return null;
    }
    out[outPos] = (c0 << 2) | (c1 >> 4);
    out[outPos + 1] = ((c1 & 0x0f) << 4) | (c2 >> 2);
  }

  return out;
}

function isWitnessRole(value: unknown): value is WitnessRole {
  if (typeof value !== 'string') {
    return false;
  }
  for (const role of WITNESS_ROLES) {
    if (role === value) {
      return true;
    }
  }
  return false;
}

function isWitnessStatementScope(value: unknown): value is WitnessStatementScope {
  if (typeof value !== 'string') {
    return false;
  }
  for (const scope of WITNESS_STATEMENT_SCOPES) {
    if (scope === value) {
      return true;
    }
  }
  return false;
}

function isSha256Hex(value: unknown): value is string {
  return typeof value === 'string' && SHA256_HEX_REGEX.test(value);
}

function isValidOid(value: unknown): value is string {
  if (typeof value !== 'string' || !OID_SYNTAX_REGEX.test(value)) {
    return false;
  }
  const parts = value.split('.');
  if (parts.length < 2) {
    return false;
  }
  const firstRaw = parts[0];
  const secondRaw = parts[1];
  if (firstRaw === undefined || secondRaw === undefined) {
    return false;
  }
  const first = BigInt(firstRaw);
  const second = BigInt(secondRaw);
  if (first > 2n) {
    return false;
  }
  if (first < 2n && second > 39n) {
    return false;
  }
  return true;
}

function isValidTsaUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return false;
  }
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') && parsed.hostname.length > 0
    );
  } catch (err) {
    void err;
    return false;
  }
}

function parseStrictIsoTimestampMs(value: unknown): number | null {
  if (typeof value !== 'string') {
    return null;
  }
  const match = ISO_8601_REGEX.exec(value);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const tzSignPart = match[7];
  const tzHour = match[8] !== undefined ? Number(match[8]) : 0;
  const tzMinute = match[9] !== undefined ? Number(match[9]) : 0;

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59 ||
    second > 59 ||
    (tzSignPart !== 'Z' && (tzHour > 23 || tzMinute > 59))
  ) {
    return null;
  }

  const checkDate = new Date(Date.UTC(year, month - 1, day));
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    return null;
  }

  const parsedMs = Date.parse(value);
  return Number.isFinite(parsedMs) ? parsedMs : null;
}

function isValidPublicKeyJwk(value: unknown): value is WitnessPublicKeyJwk {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const rec = value as Readonly<Record<string, unknown>>;
  if (rec['d'] !== undefined) {
    return false;
  }
  if (rec['kty'] !== 'EC' || rec['crv'] !== 'P-256') {
    return false;
  }
  if (typeof rec['x'] !== 'string' || typeof rec['y'] !== 'string') {
    return false;
  }
  const xBytes = decodeBase64UrlStrict(rec['x']);
  const yBytes = decodeBase64UrlStrict(rec['y']);
  return xBytes !== null && xBytes.byteLength === 32 && yBytes !== null && yBytes.byteLength === 32;
}

function isCryptoKeyPair(value: CryptoKey | CryptoKeyPair): value is CryptoKeyPair {
  return 'publicKey' in value && 'privateKey' in value;
}

async function sha256HexBytes(bytes: Uint8Array): Promise<string> {
  const subtle = getSubtleCrypto();
  const digestBuffer = await subtle.digest('SHA-256', toExactArrayBuffer(bytes));
  return bytesToLowerHex(new Uint8Array(digestBuffer));
}

async function sha256HexUtf8(text: string): Promise<string> {
  return sha256HexBytes(new TextEncoder().encode(text));
}

function canonicalizeJsonValue(value: unknown): string {
  if (value === null) {
    return 'null';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new TypeError(`Non-finite number cannot be canonically serialized: ${String(value)}`);
    }
    return JSON.stringify(Object.is(value, -0) ? 0 : value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const items: string[] = [];
    for (let i = 0; i < value.length; i += 1) {
      const item = value[i];
      items.push(item === undefined ? 'null' : canonicalizeJsonValue(item));
    }
    return `[${items.join(',')}]`;
  }
  if (typeof value === 'object') {
    const record = value as Readonly<Record<string, unknown>>;
    const keys = Object.keys(record).sort();
    const pairs: string[] = [];
    for (const key of keys) {
      const entryValue = record[key];
      if (entryValue === undefined) {
        continue;
      }
      pairs.push(`${JSON.stringify(key)}:${canonicalizeJsonValue(entryValue)}`);
    }
    return `{${pairs.join(',')}}`;
  }
  throw new TypeError(`Unsupported value type for canonical JSON serialization: ${typeof value}`);
}

function extractCanonicalPayloadObject(payload: WitnessReceiptPayload): Record<string, unknown> {
  const out: Record<string, unknown> = {
    protocolVersion: payload.protocolVersion,
    chainIndex: payload.chainIndex,
    envelopeDigestSha256: payload.envelopeDigestSha256,
    prevReceiptSha256: payload.prevReceiptSha256,
    keyId: payload.keyId,
    witnessRole: payload.witnessRole,
    witnessOrgId: payload.witnessOrgId,
    publicKeyJwk: {
      crv: payload.publicKeyJwk.crv,
      kty: payload.publicKeyJwk.kty,
      x: payload.publicKeyJwk.x,
      y: payload.publicKeyJwk.y,
    },
    statementScope: payload.statementScope,
    issuedAtIso: payload.issuedAtIso,
  };
  if (payload.statementNote !== undefined) {
    out['statementNote'] = payload.statementNote;
  }
  return out;
}

function normalizeAnchorForCanonicalJson(anchor: Rfc3161TimestampAnchor): Record<string, unknown> {
  const out: Record<string, unknown> = {
    tsaUrl: anchor.tsaUrl,
    policyOid: anchor.policyOid,
    serialNumberHex: anchor.serialNumberHex,
    hashAlgorithm: anchor.hashAlgorithm,
    messageImprintSha256: anchor.messageImprintSha256,
    genTimeIso: anchor.genTimeIso,
    tokenDerBase64: anchor.tokenDerBase64,
  };
  if (anchor.nonceHex !== undefined) {
    out['nonceHex'] = anchor.nonceHex;
  }
  return out;
}

function concatBytes(chunks: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  let total = 0;
  for (const chunk of chunks) {
    total += chunk.byteLength;
  }
  const out = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

function encodeDerLength(length: number): Uint8Array<ArrayBuffer> {
  if (length < 0x80) {
    const single = new Uint8Array(new ArrayBuffer(1));
    single[0] = length;
    return single;
  }
  const bytes: number[] = [];
  let remaining = length;
  while (remaining > 0) {
    bytes.unshift(remaining & 0xff);
    remaining >>= 8;
  }
  const out = new Uint8Array(new ArrayBuffer(1 + bytes.length));
  out[0] = 0x80 | bytes.length;
  for (let i = 0; i < bytes.length; i += 1) {
    out[i + 1] = bytes[i] ?? 0;
  }
  return out;
}

function encodeDerTag(tag: number, content: Uint8Array): Uint8Array<ArrayBuffer> {
  const tagByte = new Uint8Array(new ArrayBuffer(1));
  tagByte[0] = tag;
  return concatBytes([tagByte, encodeDerLength(content.byteLength), content]);
}

function encodeDerSequence(items: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  return encodeDerTag(0x30, concatBytes(items));
}

function encodeDerVlqArc(value: bigint): number[] {
  if (value === 0n) {
    return [0];
  }
  const rev: number[] = [];
  let current = value;
  while (current > 0n) {
    rev.push(Number(current & 0x7fn));
    current >>= 7n;
  }
  const out: number[] = [];
  for (let i = rev.length - 1; i >= 0; i -= 1) {
    const chunk = rev[i] ?? 0;
    out.push(i === 0 ? chunk : chunk | 0x80);
  }
  return out;
}

function encodeDerOid(oid: string): Uint8Array<ArrayBuffer> {
  if (!isValidOid(oid)) {
    throw new Error(`Invalid ASN.1 OID format: ${oid}`);
  }
  const arcs = oid.split('.').map((segment) => BigInt(segment));
  const arc0 = arcs[0] ?? 0n;
  const arc1 = arcs[1] ?? 0n;
  const body: number[] = [...encodeDerVlqArc(arc0 * 40n + arc1)];
  for (let i = 2; i < arcs.length; i += 1) {
    const arc = arcs[i];
    if (arc !== undefined) {
      body.push(...encodeDerVlqArc(arc));
    }
  }
  const content = new Uint8Array(new ArrayBuffer(body.length));
  for (let i = 0; i < body.length; i += 1) {
    content[i] = body[i] ?? 0;
  }
  return encodeDerTag(0x06, content);
}

function encodeDerPositiveIntegerFromHex(hex: string): Uint8Array<ArrayBuffer> {
  const raw = hexToBytes(hex);
  let start = 0;
  while (start < raw.length - 1 && (raw[start] ?? 0) === 0) {
    start += 1;
  }
  const trimmed = raw.subarray(start);
  const firstByte = trimmed[0] ?? 0;
  if ((firstByte & 0x80) !== 0) {
    const padded = new Uint8Array(new ArrayBuffer(trimmed.byteLength + 1));
    padded[0] = 0x00;
    padded.set(trimmed, 1);
    return encodeDerTag(0x02, padded);
  }
  return encodeDerTag(0x02, trimmed);
}

function encodeRfc3161TimeStampReqDer(
  messageImprintSha256: string,
  nonceHex: string,
  policyOid?: string,
): Uint8Array<ArrayBuffer> {
  const versionOne = encodeDerTag(0x02, new Uint8Array([0x01]));
  const sha256Oid = encodeDerOid(RFC3161_SHA256_OID);
  const asn1Null = new Uint8Array([0x05, 0x00]);
  const algorithmIdentifier = encodeDerSequence([sha256Oid, asn1Null]);
  const hashedMessage = encodeDerTag(0x04, hexToBytes(messageImprintSha256));
  const messageImprint = encodeDerSequence([algorithmIdentifier, hashedMessage]);

  const seqItems: Uint8Array[] = [versionOne, messageImprint];
  if (policyOid !== undefined) {
    seqItems.push(encodeDerOid(policyOid));
  }
  seqItems.push(encodeDerPositiveIntegerFromHex(nonceHex));
  seqItems.push(encodeDerTag(0x01, new Uint8Array([0xff])));

  return encodeDerSequence(seqItems);
}

/**
 * Generates an active ECDSA P-256 WebCrypto identity key pair for a witness party.
 * The private key is kept non-extractable while the public key is exported as a
 * canonical minimal P-256 JWK (`{ kty, crv, x, y }`).
 */
export async function generateWitnessKeyPair(
  keyId: string,
  witnessRole: WitnessRole,
  witnessOrgId: string,
): Promise<WitnessIdentityKeyPair> {
  if (typeof keyId !== 'string' || keyId.trim().length === 0) {
    throw new Error('Witness keyId must be a non-empty string.');
  }
  if (!isWitnessRole(witnessRole)) {
    throw new Error(`Invalid witnessRole: ${String(witnessRole)}`);
  }
  if (typeof witnessOrgId !== 'string' || witnessOrgId.trim().length === 0) {
    throw new Error('Witness witnessOrgId must be a non-empty string.');
  }

  const subtle = getSubtleCrypto();
  const generated = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, [
    'sign',
    'verify',
  ]);
  if (!isCryptoKeyPair(generated)) {
    throw new Error('WebCrypto generateKey did not return an ECDSA P-256 key pair.');
  }

  const exportedJwk = await subtle.exportKey('jwk', generated.publicKey);
  if (
    exportedJwk.kty !== 'EC' ||
    exportedJwk.crv !== 'P-256' ||
    typeof exportedJwk.x !== 'string' ||
    typeof exportedJwk.y !== 'string'
  ) {
    throw new Error('Exported ECDSA P-256 public key JWK is missing required coordinates.');
  }

  const publicKeyJwk: WitnessPublicKeyJwk = {
    kty: 'EC',
    crv: 'P-256',
    x: exportedJwk.x,
    y: exportedJwk.y,
  };

  return {
    keyId: keyId.trim(),
    witnessRole,
    witnessOrgId: witnessOrgId.trim(),
    algorithm: WITNESS_SIGNATURE_ALGORITHM,
    publicKeyJwk,
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    createdAtIso: new Date().toISOString(),
  };
}

/**
 * Deterministically serializes a `WitnessReceiptPayload` into canonical JSON
 * with recursively sorted object keys.
 */
export function canonicalizeWitnessPayload(payload: WitnessReceiptPayload): string {
  return canonicalizeJsonValue(extractCanonicalPayloadObject(payload));
}

/**
 * Computes the deterministic 64-character lowercase hex SHA-256 digest of a
 * `WitnessReceiptPayload`.
 */
export async function computeWitnessPayloadDigestSha256(
  payload: WitnessReceiptPayload,
): Promise<string> {
  return sha256HexUtf8(canonicalizeWitnessPayload(payload));
}

/**
 * Computes the deterministic 64-character lowercase hex SHA-256 digest of a
 * `WitnessReceipt` (over all signed and anchored fields, excluding `receiptSha256`).
 * Used as `prevReceiptSha256` by the subsequent witness in the chain.
 */
export async function computeReceiptCanonicalDigestSha256(
  receipt: WitnessReceipt,
): Promise<string> {
  const canonicalReceiptObject: Record<string, unknown> = {
    ...extractCanonicalPayloadObject(receipt),
    payloadDigestSha256: receipt.payloadDigestSha256,
    signatureAlgorithm: receipt.signatureAlgorithm,
    signatureB64Url: receipt.signatureB64Url,
  };
  if (receipt.rfc3161Anchor !== undefined) {
    canonicalReceiptObject['rfc3161Anchor'] = normalizeAnchorForCanonicalJson(
      receipt.rfc3161Anchor,
    );
  }
  return sha256HexUtf8(canonicalizeJsonValue(canonicalReceiptObject));
}

/**
 * Validates inputs and builds a deterministic RFC 3161 `TimeStampReq` structure
 * including ASN.1 DER Base64 payload ready for HTTP `application/timestamp-query`
 * transport and canonical JSON summary.
 */
export function buildRfc3161TimestampRequest(
  messageImprintSha256: string,
  nonceHex: string,
  policyOid?: string,
): Rfc3161TimestampRequest {
  if (!isSha256Hex(messageImprintSha256)) {
    throw new Error(
      'RFC 3161 messageImprintSha256 must be a 64-character lowercase hexadecimal SHA-256 digest.',
    );
  }
  if (typeof nonceHex !== 'string' || !HEX_TOKEN_REGEX.test(nonceHex)) {
    throw new Error('RFC 3161 nonceHex must be a hexadecimal string between 2 and 64 characters.');
  }
  if (policyOid !== undefined && !isValidOid(policyOid)) {
    throw new Error(`RFC 3161 policyOid is not a valid ASN.1 OID: ${String(policyOid)}`);
  }

  const normalizedNonceHex = nonceHex.toLowerCase();
  const derBytes = encodeRfc3161TimeStampReqDer(
    messageImprintSha256,
    normalizedNonceHex,
    policyOid,
  );
  const derPayloadBase64 = encodeBase64Standard(derBytes);

  const canonicalObj: Record<string, unknown> = {
    version: 1,
    contentType: RFC3161_CONTENT_TYPE_QUERY,
    hashAlgorithm: 'SHA-256',
    hashAlgorithmOid: RFC3161_SHA256_OID,
    messageImprintSha256,
    nonceHex: normalizedNonceHex,
    includeTsaChain: true,
    derPayloadBase64,
  };
  if (policyOid !== undefined) {
    canonicalObj['policyOid'] = policyOid;
  }
  const canonicalRequestJson = canonicalizeJsonValue(canonicalObj);

  return {
    version: 1,
    contentType: RFC3161_CONTENT_TYPE_QUERY,
    hashAlgorithm: 'SHA-256',
    hashAlgorithmOid: RFC3161_SHA256_OID,
    messageImprintSha256,
    nonceHex: normalizedNonceHex,
    ...(policyOid !== undefined ? { policyOid } : {}),
    includeTsaChain: true,
    derPayloadBase64,
    canonicalRequestJson,
  };
}

/**
 * Verifies an RFC 3161 timestamp anchor against an expected SHA-256 imprint.
 * Performs strict structural and imprint validation locally and delegates
 * cryptographic TSA token verification to `externalVerifier` when supplied.
 */
export async function verifyRfc3161Anchor(
  anchor: Rfc3161TimestampAnchor,
  expectedImprintSha256: string,
  externalVerifier?: TsaVerifierPort,
): Promise<Rfc3161VerificationResult> {
  const violations: Rfc3161VerificationViolation[] = [];

  if (!isValidTsaUrl(anchor.tsaUrl)) {
    violations.push({
      code: 'RFC3161_INVALID_TSA_URL',
      message: `Invalid RFC 3161 TSA URL: ${String(anchor.tsaUrl)}`,
    });
  }

  if (!isValidOid(anchor.policyOid)) {
    violations.push({
      code: 'RFC3161_INVALID_POLICY_OID',
      message: `Invalid RFC 3161 policyOid: ${String(anchor.policyOid)}`,
    });
  }

  if (typeof anchor.serialNumberHex !== 'string' || !HEX_TOKEN_REGEX.test(anchor.serialNumberHex)) {
    violations.push({
      code: 'RFC3161_INVALID_SERIAL_NUMBER',
      message: `Invalid RFC 3161 serialNumberHex: ${String(anchor.serialNumberHex)}`,
    });
  }

  if (anchor.hashAlgorithm !== 'SHA-256') {
    violations.push({
      code: 'RFC3161_UNSUPPORTED_HASH_ALGORITHM',
      message: `Unsupported RFC 3161 hashAlgorithm: ${String(anchor.hashAlgorithm)}; expected SHA-256.`,
    });
  }

  const expectedValid = isSha256Hex(expectedImprintSha256);
  if (!expectedValid) {
    violations.push({
      code: 'RFC3161_INVALID_EXPECTED_IMPRINT',
      message: 'Expected imprint must be a 64-character lowercase hexadecimal SHA-256 digest.',
    });
  }

  const anchorImprintValid = isSha256Hex(anchor.messageImprintSha256);
  if (!anchorImprintValid) {
    violations.push({
      code: 'RFC3161_INVALID_MESSAGE_IMPRINT',
      message: 'Anchor messageImprintSha256 must be a 64-character lowercase hexadecimal SHA-256 digest.',
    });
  }

  let imprintMatches = false;
  if (expectedValid && anchorImprintValid) {
    imprintMatches = constantTimeEqualAscii(anchor.messageImprintSha256, expectedImprintSha256);
    if (!imprintMatches) {
      violations.push({
        code: 'RFC3161_IMPRINT_MISMATCH',
        message: 'Anchor messageImprintSha256 does not match the expected SHA-256 payload digest.',
      });
    }
  }

  if (parseStrictIsoTimestampMs(anchor.genTimeIso) === null) {
    violations.push({
      code: 'RFC3161_INVALID_GEN_TIME',
      message: `Invalid ISO-8601 genTimeIso: ${String(anchor.genTimeIso)}`,
    });
  }

  let tokenByteLength = 0;
  if (typeof anchor.tokenDerBase64 !== 'string') {
    violations.push({
      code: 'RFC3161_INVALID_TOKEN_BASE64',
      message: 'tokenDerBase64 must be a non-empty valid Base64 string.',
    });
  } else {
    const decodedToken = decodeBase64StandardStrict(anchor.tokenDerBase64);
    if (decodedToken === null || decodedToken.byteLength === 0) {
      violations.push({
        code: 'RFC3161_INVALID_TOKEN_BASE64',
        message: 'tokenDerBase64 is not valid canonical RFC 4648 Base64.',
      });
    } else {
      tokenByteLength = decodedToken.byteLength;
    }
  }

  if (
    anchor.nonceHex !== undefined &&
    (typeof anchor.nonceHex !== 'string' || !HEX_TOKEN_REGEX.test(anchor.nonceHex))
  ) {
    violations.push({
      code: 'RFC3161_INVALID_NONCE_HEX',
      message: `Invalid optional RFC 3161 nonceHex: ${String(anchor.nonceHex)}`,
    });
  }

  const structuralValid = violations.length === 0;
  let externalVerified: boolean | null = null;

  if (externalVerifier !== undefined && structuralValid && imprintMatches) {
    try {
      const outcome = await externalVerifier.verifyToken(anchor, expectedImprintSha256);
      if (outcome.valid === true) {
        externalVerified = true;
      } else {
        externalVerified = false;
        violations.push({
          code: 'RFC3161_EXTERNAL_VERIFIER_REJECTED',
          message:
            outcome.reason !== undefined && outcome.reason.trim().length > 0
              ? `External TSA verifier (${externalVerifier.verifierName}) rejected token: ${outcome.reason}`
              : `External TSA verifier (${externalVerifier.verifierName}) rejected the RFC 3161 token.`,
        });
      }
    } catch (err) {
      externalVerified = false;
      violations.push({
        code: 'RFC3161_EXTERNAL_VERIFIER_ERROR',
        message: `External TSA verifier (${externalVerifier.verifierName}) threw an error: ${formatUnknownError(err)}`,
      });
    }
  }

  const valid =
    structuralValid &&
    imprintMatches &&
    (externalVerifier === undefined || externalVerified === true);

  return {
    valid,
    structuralValid,
    imprintMatches,
    externalVerified,
    ...(externalVerifier !== undefined ? { externalVerifierName: externalVerifier.verifierName } : {}),
    tokenByteLength,
    violations,
  };
}

/**
 * Prepares the canonical `WitnessReceiptPayload` and its SHA-256 digest before
 * signing so callers can request an RFC 3161 timestamp anchor bound directly to
 * `payloadDigestSha256` prior to invoking `issueWitnessReceipt`.
 */
export async function prepareWitnessPayload(
  input: Omit<IssueWitnessReceiptInput, 'rfc3161Anchor'>,
): Promise<PreparedWitnessPayload> {
  if (typeof input.identity.keyId !== 'string' || input.identity.keyId.trim().length === 0) {
    throw new Error('Witness identity keyId must be a non-empty string.');
  }
  if (!isWitnessRole(input.identity.witnessRole)) {
    throw new Error(`Invalid witness identity role: ${String(input.identity.witnessRole)}`);
  }
  if (
    typeof input.identity.witnessOrgId !== 'string' ||
    input.identity.witnessOrgId.trim().length === 0
  ) {
    throw new Error('Witness identity witnessOrgId must be a non-empty string.');
  }
  if (!isValidPublicKeyJwk(input.identity.publicKeyJwk)) {
    throw new Error('Witness identity publicKeyJwk must be a valid EC P-256 public JWK.');
  }
  if (!isSha256Hex(input.envelopeDigestSha256)) {
    throw new Error(
      'envelopeDigestSha256 must be a 64-character lowercase hexadecimal SHA-256 digest.',
    );
  }
  if (!isWitnessStatementScope(input.statementScope)) {
    throw new Error(`Invalid witness statementScope: ${String(input.statementScope)}`);
  }
  if (parseStrictIsoTimestampMs(input.issuedAtIso) === null) {
    throw new Error(`Invalid ISO-8601 issuedAtIso timestamp: ${String(input.issuedAtIso)}`);
  }
  if (
    input.statementNote !== undefined &&
    (typeof input.statementNote !== 'string' || input.statementNote.trim().length === 0)
  ) {
    throw new Error('Optional statementNote must be a non-empty string when provided.');
  }

  let prevReceiptSha256: string | null = null;
  let chainIndex = 0;

  if (input.previousReceipt !== undefined && input.previousReceipt !== null) {
    prevReceiptSha256 = await computeReceiptCanonicalDigestSha256(input.previousReceipt);
    chainIndex = input.previousReceipt.chainIndex + 1;
  }

  const payload: WitnessReceiptPayload = {
    protocolVersion: WITNESS_PROTOCOL_VERSION,
    chainIndex,
    envelopeDigestSha256: input.envelopeDigestSha256,
    prevReceiptSha256,
    keyId: input.identity.keyId.trim(),
    witnessRole: input.identity.witnessRole,
    witnessOrgId: input.identity.witnessOrgId.trim(),
    publicKeyJwk: {
      kty: 'EC',
      crv: 'P-256',
      x: input.identity.publicKeyJwk.x,
      y: input.identity.publicKeyJwk.y,
    },
    statementScope: input.statementScope,
    issuedAtIso: input.issuedAtIso,
    ...(input.statementNote !== undefined ? { statementNote: input.statementNote } : {}),
  };

  const canonicalPayloadJson = canonicalizeWitnessPayload(payload);
  const payloadDigestSha256 = await sha256HexUtf8(canonicalPayloadJson);

  return {
    payload,
    canonicalPayloadJson,
    payloadDigestSha256,
  };
}

/**
 * Issues a cryptographically signed chained witness receipt using ECDSA P-256
 * with SHA-256 (integral 64-byte raw signature without truncation) and computes
 * its canonical `receiptSha256`.
 */
export async function issueWitnessReceipt(
  input: IssueWitnessReceiptInput,
): Promise<WitnessReceipt> {
  const prepared = await prepareWitnessPayload(input);
  const payloadBytes = new TextEncoder().encode(prepared.canonicalPayloadJson);

  const subtle = getSubtleCrypto();
  const sigBuffer = await subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    input.identity.privateKey,
    toExactArrayBuffer(payloadBytes),
  );
  const sigBytes = new Uint8Array(sigBuffer);
  if (sigBytes.byteLength !== WITNESS_RAW_SIGNATURE_BYTES) {
    throw new Error(
      `Unexpected ECDSA P-256 signature byte length (${sigBytes.byteLength}); expected ${WITNESS_RAW_SIGNATURE_BYTES}.`,
    );
  }

  const signatureB64Url = encodeBase64UrlUnpadded(sigBytes);
  if (signatureB64Url.length < WITNESS_MIN_SIGNATURE_B64URL_LENGTH) {
    throw new Error(
      `Refusing to emit truncated signature (${signatureB64Url.length} < ${WITNESS_MIN_SIGNATURE_B64URL_LENGTH} chars).`,
    );
  }

  const cleanAnchor: Rfc3161TimestampAnchor | undefined =
    input.rfc3161Anchor !== undefined
      ? {
          tsaUrl: input.rfc3161Anchor.tsaUrl,
          policyOid: input.rfc3161Anchor.policyOid,
          serialNumberHex: input.rfc3161Anchor.serialNumberHex,
          hashAlgorithm: input.rfc3161Anchor.hashAlgorithm,
          messageImprintSha256: input.rfc3161Anchor.messageImprintSha256,
          genTimeIso: input.rfc3161Anchor.genTimeIso,
          tokenDerBase64: input.rfc3161Anchor.tokenDerBase64,
          ...(input.rfc3161Anchor.nonceHex !== undefined
            ? { nonceHex: input.rfc3161Anchor.nonceHex }
            : {}),
        }
      : undefined;

  const unsignedReceipt: WitnessReceipt = {
    ...prepared.payload,
    payloadDigestSha256: prepared.payloadDigestSha256,
    signatureAlgorithm: WITNESS_SIGNATURE_ALGORITHM,
    signatureB64Url,
    ...(cleanAnchor !== undefined ? { rfc3161Anchor: cleanAnchor } : {}),
    receiptSha256: '',
  };

  const receiptSha256 = await computeReceiptCanonicalDigestSha256(unsignedReceipt);

  return {
    ...unsignedReceipt,
    receiptSha256,
  };
}

/**
 * Audits an ordered chain of witness receipts against an expected `.ecbt` v2
 * envelope digest and a k-of-n quorum policy, enforcing ECDSA P-256 signatures,
 * strict `prevReceiptSha256` hash linkage, revocation lists, anti-Sybil unique
 * organization rules, required roles, optional monotonic timestamps, and
 * RFC 3161 timestamp anchors.
 */
export async function verifyWitnessReceiptChain(
  receipts: readonly WitnessReceipt[],
  expectedEnvelopeDigestSha256: string,
  policy: WitnessQuorumPolicy,
  externalTsaVerifier?: TsaVerifierPort,
): Promise<WitnessChainAuditReport> {
  const globalViolations: WitnessChainViolation[] = [];

  const expectedDigestValid = isSha256Hex(expectedEnvelopeDigestSha256);
  if (!expectedDigestValid) {
    globalViolations.push({
      code: 'INVALID_EXPECTED_ENVELOPE_DIGEST',
      message:
        'expectedEnvelopeDigestSha256 must be a 64-character lowercase hexadecimal SHA-256 digest.',
    });
  }

  let policyValid = true;
  if (!Number.isInteger(policy.minValidWitnesses) || policy.minValidWitnesses < 1) {
    policyValid = false;
    globalViolations.push({
      code: 'INVALID_QUORUM_POLICY',
      message: `policy.minValidWitnesses must be an integer >= 1; received ${String(policy.minValidWitnesses)}.`,
    });
  }

  const normalizedRequiredRoles: WitnessRole[] = [];
  const seenRequiredRoles = new Set<WitnessRole>();
  for (const role of policy.requiredRoles) {
    if (!isWitnessRole(role)) {
      policyValid = false;
      globalViolations.push({
        code: 'INVALID_QUORUM_POLICY',
        message: `policy.requiredRoles contains an invalid witness role: ${String(role)}.`,
      });
    } else if (!seenRequiredRoles.has(role)) {
      seenRequiredRoles.add(role);
      normalizedRequiredRoles.push(role);
    }
  }

  if (receipts.length === 0) {
    globalViolations.push({
      code: 'EMPTY_RECEIPT_CHAIN',
      message: 'Witness receipt chain is empty; at least one genesis receipt is required.',
    });
    return {
      expectedEnvelopeDigestSha256,
      chainIntact: false,
      quorumSatisfied: false,
      validWitnessCount: 0,
      uniqueOrgCount: 0,
      effectiveQuorumCount: 0,
      minValidWitnesses: policy.minValidWitnesses,
      verifiedRoles: [],
      missingRequiredRoles: normalizedRequiredRoles,
      receiptResults: [],
      violations: globalViolations,
      chainHeadSha256: null,
    };
  }

  const revokedKeySet = new Set<string>();
  if (policy.revokedKeyIds !== undefined) {
    for (const revokedKeyId of policy.revokedKeyIds) {
      revokedKeySet.add(revokedKeyId);
    }
  }

  const receiptResults: WitnessReceiptAuditItem[] = [];
  const allViolations: WitnessChainViolation[] = [...globalViolations];
  const seenValidKeyIds = new Set<string>();
  const seenValidOrgIds = new Set<string>();
  const verifiedRoleSet = new Set<WitnessRole>();

  let chainIntact = expectedDigestValid;
  let validWitnessCount = 0;
  let previousComputedReceiptSha256: string | null = null;
  let previousTimestampMs: number | null = null;

  const subtle = getSubtleCrypto();

  for (let i = 0; i < receipts.length; i += 1) {
    const receipt = receipts[i];
    if (receipt === undefined) {
      continue;
    }

    const receiptViolations: WitnessChainViolation[] = [];
    const safeKeyId = typeof receipt.keyId === 'string' ? receipt.keyId : '';
    const safeOrgId = typeof receipt.witnessOrgId === 'string' ? receipt.witnessOrgId : '';
    const safeRole = typeof receipt.witnessRole === 'string' ? receipt.witnessRole : 'unknown';
    const safeScope =
      typeof receipt.statementScope === 'string' ? receipt.statementScope : 'unknown';
    const safeIssuedAtIso = typeof receipt.issuedAtIso === 'string' ? receipt.issuedAtIso : '';

    const pushReceiptViolation = (code: WitnessChainViolationCode, message: string): void => {
      const violation: WitnessChainViolation = {
        code,
        message,
        receiptIndex: i,
        ...(safeKeyId.length > 0 ? { keyId: safeKeyId } : {}),
      };
      receiptViolations.push(violation);
      allViolations.push(violation);
    };

    let structuralFieldsOk = true;

    if (receipt.protocolVersion !== WITNESS_PROTOCOL_VERSION) {
      structuralFieldsOk = false;
      pushReceiptViolation(
        'INVALID_PROTOCOL_VERSION',
        `Unsupported witness receipt protocolVersion: ${String(receipt.protocolVersion)}.`,
      );
    }

    if (receipt.chainIndex !== i) {
      structuralFieldsOk = false;
      pushReceiptViolation(
        'CHAIN_INDEX_MISMATCH',
        `Receipt at position ${i} declares chainIndex=${String(receipt.chainIndex)}.`,
      );
    }

    if (!isWitnessRole(receipt.witnessRole)) {
      structuralFieldsOk = false;
      pushReceiptViolation(
        'INVALID_WITNESS_ROLE',
        `Invalid witnessRole at receipt ${i}: ${String(receipt.witnessRole)}.`,
      );
    }

    if (!isWitnessStatementScope(receipt.statementScope)) {
      structuralFieldsOk = false;
      pushReceiptViolation(
        'INVALID_STATEMENT_SCOPE',
        `Invalid statementScope at receipt ${i}: ${String(receipt.statementScope)}.`,
      );
    }

    if (typeof receipt.keyId !== 'string' || receipt.keyId.trim().length === 0) {
      structuralFieldsOk = false;
      pushReceiptViolation('INVALID_KEY_ID', `Receipt ${i} has an empty or invalid keyId.`);
    }

    if (typeof receipt.witnessOrgId !== 'string' || receipt.witnessOrgId.trim().length === 0) {
      structuralFieldsOk = false;
      pushReceiptViolation(
        'INVALID_WITNESS_ORG',
        `Receipt ${i} has an empty or invalid witnessOrgId.`,
      );
    }

    const currentTimestampMs = parseStrictIsoTimestampMs(receipt.issuedAtIso);
    if (currentTimestampMs === null) {
      structuralFieldsOk = false;
      pushReceiptViolation(
        'INVALID_TIMESTAMP',
        `Receipt ${i} has an invalid ISO-8601 issuedAtIso: ${String(receipt.issuedAtIso)}.`,
      );
    }

    if (
      receipt.statementNote !== undefined &&
      (typeof receipt.statementNote !== 'string' || receipt.statementNote.trim().length === 0)
    ) {
      structuralFieldsOk = false;
      pushReceiptViolation(
        'INVALID_STATEMENT_NOTE',
        `Receipt ${i} has an empty optional statementNote.`,
      );
    }

    if (receipt.signatureAlgorithm !== WITNESS_SIGNATURE_ALGORITHM) {
      structuralFieldsOk = false;
      pushReceiptViolation(
        'UNSUPPORTED_SIGNATURE_ALGORITHM',
        `Receipt ${i} uses unsupported signatureAlgorithm: ${String(receipt.signatureAlgorithm)}.`,
      );
    }

    const jwkValid = isValidPublicKeyJwk(receipt.publicKeyJwk);
    if (!jwkValid) {
      structuralFieldsOk = false;
      pushReceiptViolation(
        'INVALID_PUBLIC_KEY_JWK',
        `Receipt ${i} contains a malformed or unsafe EC P-256 publicKeyJwk.`,
      );
    }

    // Envelope binding verification
    let envelopeMatches = false;
    if (expectedDigestValid && isSha256Hex(receipt.envelopeDigestSha256)) {
      envelopeMatches = constantTimeEqualAscii(
        receipt.envelopeDigestSha256,
        expectedEnvelopeDigestSha256,
      );
    }
    if (!envelopeMatches) {
      pushReceiptViolation(
        'ENVELOPE_DIGEST_MISMATCH',
        `Receipt ${i} envelopeDigestSha256 does not match expected envelope digest.`,
      );
    }

    // Strict prevReceiptSha256 hash-chain linkage
    let chainLinkValid = false;
    if (i === 0) {
      chainLinkValid = receipt.prevReceiptSha256 === null;
      if (!chainLinkValid) {
        pushReceiptViolation(
          'CHAIN_LINK_MISMATCH',
          `Genesis receipt at index 0 must have prevReceiptSha256 === null; found ${String(receipt.prevReceiptSha256)}.`,
        );
      }
    } else if (
      previousComputedReceiptSha256 !== null &&
      isSha256Hex(receipt.prevReceiptSha256) &&
      constantTimeEqualAscii(receipt.prevReceiptSha256, previousComputedReceiptSha256)
    ) {
      chainLinkValid = true;
    } else {
      pushReceiptViolation(
        'CHAIN_LINK_MISMATCH',
        `Receipt ${i} prevReceiptSha256 does not match canonical SHA-256 digest of receipt ${i - 1}.`,
      );
    }

    // Optional temporal monotonicity check
    let timestampMonotonicValid = true;
    if (
      policy.enforceMonotonicTimestamps === true &&
      i > 0 &&
      previousTimestampMs !== null &&
      currentTimestampMs !== null &&
      currentTimestampMs < previousTimestampMs
    ) {
      timestampMonotonicValid = false;
      pushReceiptViolation(
        'TIMESTAMP_NON_MONOTONIC',
        `Receipt ${i} issuedAtIso (${safeIssuedAtIso}) precedes previous receipt timestamp.`,
      );
    }

    // Canonical payload digest & canonical receipt digest
    let canonicalPayloadJson = '';
    let recomputedPayloadDigest = '';
    let payloadDigestValid = false;
    let computedReceiptSha256 = '';
    let receiptDigestValid = false;

    try {
      canonicalPayloadJson = canonicalizeWitnessPayload(receipt);
      recomputedPayloadDigest = await sha256HexUtf8(canonicalPayloadJson);
      payloadDigestValid =
        isSha256Hex(receipt.payloadDigestSha256) &&
        constantTimeEqualAscii(recomputedPayloadDigest, receipt.payloadDigestSha256);
      if (!payloadDigestValid) {
        pushReceiptViolation(
          'PAYLOAD_DIGEST_MISMATCH',
          `Receipt ${i} payloadDigestSha256 does not match canonical payload SHA-256 digest.`,
        );
      }
    } catch (err) {
      payloadDigestValid = false;
      pushReceiptViolation(
        'PAYLOAD_DIGEST_MISMATCH',
        `Receipt ${i} payload canonicalization failed: ${formatUnknownError(err)}`,
      );
    }

    try {
      computedReceiptSha256 = await computeReceiptCanonicalDigestSha256(receipt);
      receiptDigestValid =
        isSha256Hex(receipt.receiptSha256) &&
        constantTimeEqualAscii(computedReceiptSha256, receipt.receiptSha256);
      if (!receiptDigestValid) {
        pushReceiptViolation(
          'RECEIPT_DIGEST_MISMATCH',
          `Receipt ${i} receiptSha256 does not match recomputed canonical receipt digest.`,
        );
      }
    } catch (err) {
      receiptDigestValid = false;
      pushReceiptViolation(
        'RECEIPT_DIGEST_MISMATCH',
        `Receipt ${i} canonical digest calculation failed: ${formatUnknownError(err)}`,
      );
    }

    // Cryptographic ECDSA P-256 / SHA-256 signature verification
    let signatureValid = false;
    if (
      typeof receipt.signatureB64Url !== 'string' ||
      receipt.signatureB64Url.length < WITNESS_MIN_SIGNATURE_B64URL_LENGTH
    ) {
      pushReceiptViolation(
        'TRUNCATED_SIGNATURE',
        `Receipt ${i} signature length is below mandatory ${WITNESS_MIN_SIGNATURE_B64URL_LENGTH}-char Base64URL minimum.`,
      );
    } else {
      const signatureBytes = decodeBase64UrlStrict(receipt.signatureB64Url);
      if (signatureBytes === null || signatureBytes.byteLength !== WITNESS_RAW_SIGNATURE_BYTES) {
        pushReceiptViolation(
          'INVALID_SIGNATURE_FORMAT',
          `Receipt ${i} signatureB64Url must decode to exact ${WITNESS_RAW_SIGNATURE_BYTES}-byte raw ECDSA P-256 signature.`,
        );
      } else if (jwkValid && canonicalPayloadJson.length > 0) {
        try {
          const importJwk: JsonWebKey = {
            kty: 'EC',
            crv: 'P-256',
            x: receipt.publicKeyJwk.x,
            y: receipt.publicKeyJwk.y,
            ext: true,
            key_ops: ['verify'],
          };
          const importedPublicKey = await subtle.importKey(
            'jwk',
            importJwk,
            { name: 'ECDSA', namedCurve: 'P-256' },
            true,
            ['verify'],
          );
          const verified = await subtle.verify(
            { name: 'ECDSA', hash: 'SHA-256' },
            importedPublicKey,
            toExactArrayBuffer(signatureBytes),
            toExactArrayBuffer(new TextEncoder().encode(canonicalPayloadJson)),
          );
          if (verified) {
            signatureValid = true;
          } else {
            pushReceiptViolation(
              'INVALID_SIGNATURE',
              `Receipt ${i} ECDSA P-256 signature verification failed against canonical payload.`,
            );
          }
        } catch (err) {
          pushReceiptViolation(
            'INVALID_SIGNATURE',
            `Receipt ${i} ECDSA P-256 verification error: ${formatUnknownError(err)}`,
          );
        }
      } else {
        pushReceiptViolation(
          'INVALID_SIGNATURE',
          `Receipt ${i} signature cannot be verified due to invalid public key or payload.`,
        );
      }
    }

    // Key revocation enforcement
    const keyRevoked = safeKeyId.length > 0 && revokedKeySet.has(safeKeyId);
    if (keyRevoked) {
      pushReceiptViolation(
        'KEY_REVOKED',
        `Receipt ${i} signing key '${safeKeyId}' is listed in policy.revokedKeyIds.`,
      );
    }

    // RFC 3161 timestamp anchor verification
    let rfc3161Result: Rfc3161VerificationResult | undefined;
    let rfc3161Satisfied = true;

    if (receipt.rfc3161Anchor !== undefined) {
      rfc3161Result = await verifyRfc3161Anchor(
        receipt.rfc3161Anchor,
        recomputedPayloadDigest,
        externalTsaVerifier,
      );
      if (!rfc3161Result.valid) {
        rfc3161Satisfied = false;
        const details = rfc3161Result.violations.map((v) => v.code).join(', ');
        pushReceiptViolation(
          'RFC3161_ANCHOR_INVALID',
          `Receipt ${i} RFC 3161 timestamp anchor failed verification (${details}).`,
        );
      }
    } else if (policy.requireRfc3161Anchor) {
      rfc3161Satisfied = false;
      pushReceiptViolation(
        'RFC3161_ANCHOR_MISSING',
        `Receipt ${i} is missing a required RFC 3161 timestamp anchor.`,
      );
    }

    const receiptChainIntegrityOk =
      structuralFieldsOk &&
      envelopeMatches &&
      chainLinkValid &&
      timestampMonotonicValid &&
      payloadDigestValid &&
      receiptDigestValid &&
      signatureValid;

    if (!receiptChainIntegrityOk) {
      chainIntact = false;
    }

    const validForQuorum = receiptChainIntegrityOk && !keyRevoked && rfc3161Satisfied;
    let countedForQuorum = false;

    if (validForQuorum && isWitnessRole(receipt.witnessRole)) {
      if (seenValidKeyIds.has(receipt.keyId)) {
        pushReceiptViolation(
          'DUPLICATE_WITNESS_KEY_NOT_COUNTED',
          `Receipt ${i} reuses witness keyId '${receipt.keyId}', which is already counted in quorum.`,
        );
      } else {
        seenValidKeyIds.add(receipt.keyId);
        validWitnessCount += 1;

        const orgAlreadyCounted = seenValidOrgIds.has(receipt.witnessOrgId);
        if (!orgAlreadyCounted) {
          seenValidOrgIds.add(receipt.witnessOrgId);
          countedForQuorum = true;
          verifiedRoleSet.add(receipt.witnessRole);
        } else if (policy.requireUniqueOrganizations) {
          countedForQuorum = false;
          pushReceiptViolation(
            'DUPLICATE_ORGANIZATION_NOT_COUNTED',
            `Receipt ${i} from witnessOrgId '${receipt.witnessOrgId}' does not add an independent quorum vote under requireUniqueOrganizations.`,
          );
        } else {
          countedForQuorum = true;
          verifiedRoleSet.add(receipt.witnessRole);
        }
      }
    }

    receiptResults.push({
      index: i,
      keyId: safeKeyId,
      witnessRole: safeRole,
      witnessOrgId: safeOrgId,
      statementScope: safeScope,
      issuedAtIso: safeIssuedAtIso,
      computedReceiptSha256,
      signatureValid,
      payloadDigestValid,
      receiptDigestValid,
      chainLinkValid,
      envelopeMatches,
      timestampMonotonicValid,
      keyRevoked,
      ...(rfc3161Result !== undefined ? { rfc3161Result } : {}),
      validForQuorum,
      countedForQuorum,
      violations: receiptViolations,
    });

    previousComputedReceiptSha256 = computedReceiptSha256.length === 64 ? computedReceiptSha256 : null;
    if (currentTimestampMs !== null) {
      previousTimestampMs = currentTimestampMs;
    }
  }

  const uniqueOrgCount = seenValidOrgIds.size;
  const effectiveQuorumCount = policy.requireUniqueOrganizations
    ? uniqueOrgCount
    : validWitnessCount;

  const verifiedRoles: WitnessRole[] = [];
  for (const role of WITNESS_ROLES) {
    if (verifiedRoleSet.has(role)) {
      verifiedRoles.push(role);
    }
  }

  const missingRequiredRoles: WitnessRole[] = [];
  for (const requiredRole of normalizedRequiredRoles) {
    if (!verifiedRoleSet.has(requiredRole)) {
      missingRequiredRoles.push(requiredRole);
      allViolations.push({
        code: 'REQUIRED_ROLE_MISSING',
        message: `Required witness role '${requiredRole}' was not satisfied by any valid quorum witness.`,
      });
    }
  }

  if (policyValid && effectiveQuorumCount < policy.minValidWitnesses) {
    allViolations.push({
      code: 'QUORUM_THRESHOLD_NOT_MET',
      message: `Effective witness votes (${effectiveQuorumCount}) is below required quorum threshold (${policy.minValidWitnesses}).`,
    });
  }

  const quorumSatisfied =
    policyValid &&
    chainIntact &&
    effectiveQuorumCount >= policy.minValidWitnesses &&
    missingRequiredRoles.length === 0;

  const lastResult = receiptResults[receiptResults.length - 1];
  const chainHeadSha256 =
    chainIntact && lastResult !== undefined && isSha256Hex(lastResult.computedReceiptSha256)
      ? lastResult.computedReceiptSha256
      : null;

  return {
    expectedEnvelopeDigestSha256,
    chainIntact,
    quorumSatisfied,
    validWitnessCount,
    uniqueOrgCount,
    effectiveQuorumCount,
    minValidWitnesses: policy.minValidWitnesses,
    verifiedRoles,
    missingRequiredRoles,
    receiptResults,
    violations: allViolations,
    chainHeadSha256,
  };
}
